/**
 * Arknights / Hypergryph AE Camera Rig & 4-Stage Node Lifecycle Engine.
 *
 * Implements:
 * - C²-continuous 1D Cubic-Bezier easing solver + analytical velocity derivative
 * - 6 AE Camera Transitions (T1 Horizontal Whip / T2 Vertical Slide / T3 90° Wing Rotation /
 *   T4 Portal Through-Letter Z-Dive / T5 Diagonal Slash Dash / T6 Tactical Eagle-Eye Pull-Out)
 * - Logarithmic zoom interpolation + Pull-Out Arc dip so long pans reveal the infinite poster
 * - Inertial directional skew proportional to lateral camera velocity
 * - Anti-vertigo guardrails (short-line damping, reduced-motion calm glide)
 * - 4-stage node lifecycle: Pre-arrival -> Pre-lock [tStart-0.24s, tStart) -> Active Dwell -> Post-departure
 */

import type { ArkCanvasNode, ArkTransitionKind, ArkWorldPlan } from "./arknightsPlanner";
import { clamp, lerp, resolveArkArtStyle, smoothstep } from "./arknightsTheme";

export type ArkNodePhase = "pre-arrival" | "pre-lock" | "active" | "post-departure";

export interface ArkNodeLifecycle {
  phase: ArkNodePhase;
  /** 0..1 progress within the current phase. */
  phaseProgress: number;
  /** 0..1 lyric reveal progress during active phase (1 in post-departure, 0 before). */
  revealProgress: number;
  /** Overall opacity multiplier for the node. */
  opacity: number;
  /** Seconds elapsed since `node.tStart` (negative before arrival). */
  elapsed: number;
}

export interface ArkCameraState {
  x: number;
  y: number;
  zoom: number;
  rotation: number;
  /** Horizontal / vertical inertial skew (tangent radians, small & clamped). */
  skewX: number;
  skewY: number;
  /** World-space velocity (units/sec). */
  vx: number;
  vy: number;
  /** Normalized speed [0..1] for motion blur, chromatic aberration & HUD telemetry. */
  speedNorm: number;
  /** Screen-space motion direction unit vector for directional shutter blur. */
  dirX: number;
  dirY: number;
  activeNodeIndex: number;
  activeTransition: ArkTransitionKind;
  transitionProgress: number;
}

export const PRE_LOCK_LEAD_SEC = 0.24;
/** Psychoacoustic visual anticipation lead (~0.24s) so AE camera lock-on hits vocal onset dead-on. */
export const CAMERA_VISUAL_LEAD_SEC = 0.24;

/**
 * Compute shifted evaluation time fusing `useLyricSettingsStore.lyricOffset` and psychoacoustic
 * visual lead (`visualLeadSec`), clamped safely within `[0, duration]`.
 * Note: positive `lyricOffset` delays lyrics, so effective lyric timeline time is `musicTime - lyricOffset`.
 */
export function computeCameraEvalTime(
  musicTime: number,
  lyricOffset = 0,
  visualLeadSec = CAMERA_VISUAL_LEAD_SEC,
  duration = Number.POSITIVE_INFINITY
): number {
  const safeT = Number.isFinite(musicTime) ? musicTime : 0;
  const safeOff = Number.isFinite(lyricOffset) ? clamp(lyricOffset, -10, 10) : 0;
  const safeLead = Number.isFinite(visualLeadSec) ? clamp(visualLeadSec, 0, 0.35) : 0;
  const shifted = Math.max(0, safeT - safeOff + safeLead);
  return Number.isFinite(duration) && duration > 0 ? Math.min(duration, shifted) : shifted;
}

// ---------------------------------------------------------------------------
// 1D Cubic-Bezier Solver (Newton-Raphson + Bisection Fallback)
// ---------------------------------------------------------------------------

function sampleBezier(u: number, p1: number, p2: number): number {
  const inv = 1 - u;
  return 3 * inv * inv * u * p1 + 3 * inv * u * u * p2 + u * u * u;
}

function sampleBezierDeriv(u: number, p1: number, p2: number): number {
  const inv = 1 - u;
  return 3 * inv * inv * p1 + 6 * inv * u * (p2 - p1) + 3 * u * u * (1 - p2);
}

/**
 * Evaluates a standard AE 1D cubic-bezier timing curve `(0,0) -> (x1,y1) -> (x2,y2) -> (1,1)`
 * returning both eased value `y` and exact normalized speed derivative `dy/dt`.
 */
export function evaluateCubicBezier(
  t: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { value: number; velocity: number } {
  const tc = clamp(t, 0, 1);
  if (tc <= 0) return { value: 0, velocity: 0 };
  if (tc >= 1) return { value: 1, velocity: 0 };

  let u = tc;
  // Newton-Raphson iterations
  for (let i = 0; i < 6; i += 1) {
    const xErr = sampleBezier(u, x1, x2) - tc;
    if (Math.abs(xErr) < 1e-6) break;
    const dx = sampleBezierDeriv(u, x1, x2);
    if (Math.abs(dx) < 1e-6) break;
    u = clamp(u - xErr / dx, 0, 1);
  }

  // Bisection safeguard for steep AE snap curves
  if (Math.abs(sampleBezier(u, x1, x2) - tc) > 1e-4) {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 12; i += 1) {
      const mid = (lo + hi) * 0.5;
      if (sampleBezier(mid, x1, x2) < tc) lo = mid;
      else hi = mid;
    }
    u = (lo + hi) * 0.5;
  }

  const value = sampleBezier(u, y1, y2);
  const dx = Math.max(1e-4, sampleBezierDeriv(u, x1, x2));
  const dy = sampleBezierDeriv(u, y1, y2);
  return { value, velocity: dy / dx };
}

/** Per-transition AE Speed Graph curves: crisp snap-in, silky decelerating lock-on. */
const TRANSITION_BEZIER: Record<ArkTransitionKind, readonly [number, number, number, number]> = {
  T1: [0.84, 0.0, 0.16, 1.0], // Horizontal whip pan: razor-sharp mid-peak velocity
  T2: [0.76, 0.0, 0.22, 1.0], // Vertical slide rail: architectural precision
  T3: [0.72, 0.0, 0.2, 1.0], // 90° wing rotation: mechanical gimbal lock
  T4: [0.82, 0.0, 0.14, 1.0], // Portal Z-dive: aggressive depth punch
  T5: [0.8, 0.0, 0.18, 1.0], // Diagonal slash dash
  T6: [0.64, 0.0, 0.28, 1.0], // Tactical eagle-eye wide sweep
};

// ---------------------------------------------------------------------------
// 4-Stage Node Lifecycle State Machine
// ---------------------------------------------------------------------------

export function resolveNodeLifecycle(node: ArkCanvasNode, musicTime: number): ArkNodeLifecycle {
  const elapsed = musicTime - node.tStart;

  if (musicTime < node.tStart - PRE_LOCK_LEAD_SEC) {
    return {
      phase: "pre-arrival",
      phaseProgress: 0,
      revealProgress: 0,
      opacity: 0.18,
      elapsed,
    };
  }

  if (musicTime < node.tStart) {
    const p = clamp((musicTime - (node.tStart - PRE_LOCK_LEAD_SEC)) / PRE_LOCK_LEAD_SEC, 0, 1);
    return {
      phase: "pre-lock",
      phaseProgress: p,
      revealProgress: 0,
      opacity: lerp(0.28, 0.82, p),
      elapsed,
    };
  }

  if (musicTime < node.tEnd) {
    const dur = Math.max(0.1, node.tEnd - node.tStart);
    const revDur = Math.max(0.12, node.tRevealEnd - node.tStart);
    return {
      phase: "active",
      phaseProgress: clamp(elapsed / dur, 0, 1),
      revealProgress: clamp(elapsed / revDur, 0, 1),
      opacity: 1,
      elapsed,
    };
  }

  const sinceDepart = musicTime - node.tEnd;
  const settle = clamp(sinceDepart / 0.55, 0, 1);
  return {
    phase: "post-departure",
    phaseProgress: settle,
    revealProgress: 1,
    opacity: lerp(0.86, 0.28, settle),
    elapsed,
  };
}

// ---------------------------------------------------------------------------
// Active Node Index Binary Search
// ---------------------------------------------------------------------------

export function findActiveNodeIndex(nodes: readonly ArkCanvasNode[], musicTime: number): number {
  if (nodes.length === 0) return -1;
  if (!Number.isFinite(musicTime) || musicTime <= nodes[0]!.tStart) return 0;

  let lo = 0;
  let hi = nodes.length - 1;
  let result = 0;
  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (nodes[mid]!.tStart <= musicTime) {
      result = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// AE Camera Evaluator (Deterministic & Seekable from `musicTime`)
// ---------------------------------------------------------------------------

export interface ArkCameraEvalOptions {
  cameraEnergy: number;
  beatPulse: number;
  subBass?: number;
  reducedMotion: boolean;
}

interface BaseCameraPose {
  x: number;
  y: number;
  logZoom: number;
  rotation: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  transDur: number;
  rawElapsed: number;
  rawU: number;
  speedCurve: number;
  transKind: ArkTransitionKind;
}

function resolveTransitionDuration(node: ArkCanvasNode, energy: number): number {
  return Math.max(0.18, node.transitionDuration / clamp(0.75 + energy * 0.25, 0.7, 1.35));
}

/**
 * Evaluates the deterministic base transition pose `(x, y, logZoom, rotation)` for `nodeIdx` at `time`.
 * Guarantees exact C⁰ continuity at `node.tStart` even when a rapid `<0.75s` predecessor was cut short
 * before finishing its own transition (bounded depth <= 4 so evaluation stays O(1)).
 */
function evaluateTransitionBasePose(
  plan: ArkWorldPlan,
  nodeIdx: number,
  musicTime: number,
  energy: number,
  reduced: boolean,
  depth = 0
): BaseCameraPose {
  const target = plan.nodes[nodeIdx]!;
  const targetStyle = resolveArkArtStyle(target.styleId);
  const prev = nodeIdx > 0 ? plan.nodes[nodeIdx - 1]! : null;
  const transKind = target.transitionIn;
  const transDur = resolveTransitionDuration(target, energy);
  const rawElapsed = musicTime - target.tStart;
  const rawU = clamp(rawElapsed / transDur, 0, 1);

  const baseCurve = TRANSITION_BEZIER[transKind];
  const tension = clamp(targetStyle.cameraProfile.easeTension, 0.35, 1.2);
  const bx1 = reduced ? 0.42 : lerp(0.42, baseCurve[0], tension);
  const by1 = reduced ? 0 : baseCurve[1];
  const bx2 = reduced ? 0.58 : lerp(0.58, baseCurve[2], tension);
  const by2 = reduced ? 1 : baseCurve[3];
  const { value: eased, velocity: speedCurve } = evaluateCubicBezier(rawU, bx1, by1, bx2, by2);

  let startX = prev ? prev.x : plan.bounds.centerX;
  let startY = prev ? prev.y : plan.bounds.centerY;
  // Keep initial frame above 0.35 LOD so paused-at-0 displays crisp opening typography while still pushing in
  let startLogZoom = prev ? Math.log(Math.max(0.14, prev.targetZoom)) : Math.log(0.56);
  let startRot = prev ? (reduced ? 0 : prev.rot) : 0;

  // If predecessor did not finish its transition before target.tStart, inherit its exact mid-flight pose
  if (prev && depth < 4) {
    const prevTransDur = resolveTransitionDuration(prev, energy);
    if (target.tStart - prev.tStart < prevTransDur - 1e-4) {
      const prevPose = evaluateTransitionBasePose(
        plan,
        nodeIdx - 1,
        target.tStart,
        energy,
        reduced,
        depth + 1
      );
      startX = prevPose.x;
      startY = prevPose.y;
      startLogZoom = prevPose.logZoom;
      startRot = prevPose.rotation;
    }
  }

  const endX = target.x;
  const endY = target.y;
  const endLogZoom = Math.log(Math.max(0.14, target.targetZoom));
  const endRot = reduced ? 0 : target.rot;

  let x = lerp(startX, endX, eased);
  let y = lerp(startY, endY, eased);

  const arcBell = Math.sin(Math.PI * rawU);
  if (!reduced && rawU > 0 && rawU < 1) {
    if (transKind === "T6") {
      const pullBias = 0.26 * Math.pow(arcBell, 1.25) * clamp(energy, 0.5, 1.4);
      x = lerp(x, plan.bounds.centerX, pullBias);
      y = lerp(y, plan.bounds.centerY, pullBias);
    } else if (transKind === "T5" && !target.isShortLine) {
      const dx = endX - startX;
      const dy = endY - startY;
      const dist = Math.hypot(dx, dy) || 1;
      const perpX = -dy / dist;
      const perpY = dx / dist;
      const swing = Math.sin(Math.PI * 2 * rawU) * 42 * energy;
      x += perpX * swing;
      y += perpY * swing;
    }
  }

  let logZoom = lerp(startLogZoom, endLogZoom, eased);

  if (!reduced && rawU > 0 && rawU < 1 && !target.isShortLine) {
    const travelDist = Math.hypot(endX - startX, endY - startY);
    const distFactor = clamp(travelDist / 2400, 0.2, 1.2);
    if (transKind === "T6") {
      // Tactical Eagle-Eye pulls far back (< 0.35 triggers crisp macro poster LOD!)
      const eagleZoom = clamp(
        Math.min(
          1480 / Math.max(1920, plan.bounds.width),
          820 / Math.max(1080, plan.bounds.height)
        ),
        0.16,
        0.32
      );
      const dipWeight = Math.pow(arcBell, 1.15);
      logZoom = lerp(logZoom, Math.log(eagleZoom), dipWeight * clamp(0.85 * energy, 0.45, 0.96));
    } else if (transKind === "T4") {
      // C-infinity smooth Portal Through-Letter Z-Dive peaking early over the portal glyph
      // so effFontPx smoothly crosses [260,380] solid->stroke and [380,560] fadeout even at 720p
      const diveWave = Math.sin(Math.PI * rawU) * Math.pow(1 - rawU, 1.15);
      logZoom += diveWave * 2.25 * clamp(energy, 0.72, 1.35);
    } else {
      // Standard Pull-Out Arc proportional to travel distance
      const arcDepth = (transKind === "T3" ? 0.36 : 0.26) * distFactor * clamp(energy, 0.5, 1.35);
      logZoom -= arcDepth * Math.pow(arcBell, 1.35);
    }
  }

  const rotation = reduced ? 0 : lerp(startRot, endRot, eased);

  return {
    x,
    y,
    logZoom,
    rotation,
    startX,
    startY,
    endX,
    endY,
    transDur,
    rawElapsed,
    rawU,
    speedCurve,
    transKind,
  };
}

/**
 * Evaluates exact AE camera pose `(x, y, zoom, rotation, skew, velocity)` at `musicTime`.
 * Completely deterministic, seek-safe, and C⁰-continuous across every node boundary.
 */
export function evaluateArknightsCamera(
  plan: ArkWorldPlan,
  musicTime: number,
  options: ArkCameraEvalOptions
): ArkCameraState {
  const { nodes } = plan;
  if (nodes.length === 0) {
    return {
      x: 0,
      y: 0,
      zoom: 1,
      rotation: 0,
      skewX: 0,
      skewY: 0,
      vx: 0,
      vy: 0,
      speedNorm: 0,
      dirX: 1,
      dirY: 0,
      activeNodeIndex: -1,
      activeTransition: "T1",
      transitionProgress: 1,
    };
  }

  const energy = clamp(options.cameraEnergy, 0.25, 2.0);
  const reduced = options.reducedMotion;
  const activeIdx = findActiveNodeIndex(nodes, musicTime);
  const target = nodes[activeIdx]!;
  const camProfile = resolveArkArtStyle(target.styleId).cameraProfile;
  const isLastNode = activeIdx === nodes.length - 1;

  const base = evaluateTransitionBasePose(plan, activeIdx, musicTime, energy, reduced);
  let { x, y, logZoom, rotation } = base;
  const { startX, startY, endX, endY, transDur, rawElapsed, rawU, speedCurve, transKind } = base;

  // Independent damped mechanical arrival micro-overshoot scaled by style cameraProfile.
  // Strictly zero at rawU <= 0.62 and strictly tapered to zero before target.tEnd -> 100% C⁰ continuous!
  const nodeSpan = Math.max(0.25, target.tEnd - target.tStart);
  const taperOutSec = Math.min(0.28, nodeSpan * 0.28);
  const exitTaper = isLastNode
    ? 1
    : 1 - smoothstep(target.tEnd - taperOutSec, target.tEnd, musicTime);
  const overshootMul = clamp(camProfile.overshootMul, 0, 1.5);

  const settleTension = clamp(camProfile.easeTension, 0.45, 1.0);
  const tensionNorm = (settleTension - 0.45) / 0.55;

  if (
    !reduced &&
    !target.isShortLine &&
    activeIdx > 0 &&
    overshootMul > 0.0001 &&
    rawElapsed > transDur * 0.62 &&
    exitTaper > 0.0001
  ) {
    const maxSettleWindow = lerp(0.54, 0.42, tensionNorm);
    const dampingRate = lerp(2.85, 3.45, tensionNorm);
    const settleElapsed = rawElapsed - transDur * 0.62;
    const settleWindow = Math.min(
      maxSettleWindow,
      Math.max(0.18, nodeSpan - transDur * 0.62 - taperOutSec * 0.5)
    );
    if (settleWindow > 0.08 && settleElapsed < settleWindow) {
      const sU = clamp(settleElapsed / settleWindow, 0, 1);
      // Smoothly rises from 0, rings 1 damped half-cycle (profile-tuned settle), returns cleanly to 0
      const env = Math.sin(Math.PI * sU) * Math.exp(-sU * dampingRate) * exitTaper;
      const dxTravel = endX - startX;
      const dyTravel = endY - startY;
      const travelMag = Math.hypot(dxTravel, dyTravel);
      if (travelMag > 40) {
        const overshootPx =
          Math.min(32, travelMag * 0.02) * clamp(energy, 0.5, 1.35) * overshootMul * env;
        x += (dxTravel / travelMag) * overshootPx;
        y += (dyTravel / travelMag) * overshootPx;
        // Style-native arrival micro-tilt settle (strictly 0 when skewMul === 0 and at boundaries)
        const tiltMul = clamp(camProfile.skewMul, 0, 1);
        if (tiltMul > 0.0001) {
          const travelSign = dxTravel >= 0 ? 1 : -1;
          rotation += travelSign * 0.0085 * tiltMul * clamp(energy, 0.5, 1.35) * env;
        }
      }
      logZoom += 0.016 * clamp(energy, 0.5, 1.35) * overshootMul * env;
    }
  }

  // Anti-stiffness Dwell micro-drift scaled by style cameraProfile.driftMul & easeTension cadence
  // with smooth C¹ exit taper before node.tEnd so every node transition leaves from exact zero drift!
  const dwellElapsed = Math.max(0, rawElapsed - transDur * 0.72);
  const enterTaper = smoothstep(0, 0.42, dwellElapsed);
  const dwellEnvelope = enterTaper * exitTaper;
  const driftMul = clamp(camProfile.driftMul, 0, 1.5);

  // V27 Smart music-adaptive pacing: restrained elegance on intro/verse/outro, expressive kinetic punch on chorus/bridge
  const sectionDynamics =
    target.section === "chorus"
      ? 1.18
      : target.section === "bridge"
        ? 1.06
        : target.section === "verse"
          ? 0.86
          : 0.72;

  if (dwellEnvelope > 0.0001 && driftMul > 0.0001 && !reduced) {
    const hoverSpeed = lerp(0.48, 0.74, tensionNorm);
    const phase = musicTime * hoverSpeed + target.index * 1.37;
    const clampedEnergy = clamp(energy, 0.4, 1.4);
    const driftAmp =
      lerp(12.5, 16.0, tensionNorm) * clampedEnergy * dwellEnvelope * driftMul * sectionDynamics;
    // Silk-smooth Lissajous cinema crane figure-8 sway (strictly 0 at node boundaries via dwellEnvelope)
    x += Math.sin(phase) * driftAmp + Math.cos(phase * 0.47) * driftAmp * 0.46;
    y += Math.sin(phase * 1.66) * driftAmp * 0.34 + Math.cos(phase * 0.83) * driftAmp * 0.48;
    // Gentle cinematic slow creep-in + slow harmonic breathing rhythm (tapers cleanly to 0 at boundary)
    const dwellFrac = clamp(dwellElapsed / Math.max(0.5, nodeSpan), 0, 1);
    const breathWave = Math.sin(phase * 0.44) * 0.0055;
    logZoom +=
      (dwellFrac * 0.048 * sectionDynamics + breathWave) * dwellEnvelope * clampedEnergy * driftMul;
    rotation += Math.sin(phase * 0.56) * 0.0075 * dwellEnvelope * clampedEnergy * driftMul;
  }

  // V27 Smart sub-bass + smoothed beat micro-bounce (restrained on ballad/verse, lively damped kick on chorus;
  // strictly tapered to 0 at node boundaries for exact C⁰ continuity).
  const beatBreathIn = smoothstep(0, Math.min(0.28, nodeSpan * 0.28), rawElapsed);
  const beatBreathEnv = beatBreathIn * exitTaper;
  if (beatBreathEnv > 0.0001 && overshootMul > 0.0001 && !reduced) {
    const subNorm = clamp(options.subBass ?? 0, 0, 1);
    const rawBeat = clamp(options.beatPulse ?? 0, 0, 1);
    // Smooth S-curve on beatPulse so kicks feel like damped hydraulic cushions, never jagged spikes
    const smoothBeat = rawBeat * rawBeat * (3 - 2 * rawBeat);
    const beatScale = target.section === "chorus" ? 1.0 : target.section === "bridge" ? 0.75 : 0.42;
    const kickScale = overshootMul * clamp(energy, 0.4, 1.35) * beatBreathEnv;
    logZoom += (0.0075 * subNorm + 0.0065 * smoothBeat * beatScale) * kickScale;
    y -= smoothBeat * 3.8 * beatScale * kickScale;
  }

  // Outro slow eagle-eye pull-back during the final seconds of the outro node
  if (target.section === "outro" && isLastNode && !reduced) {
    const outroFrac = clamp(
      (musicTime - target.tStart) / Math.max(1, target.tEnd - target.tStart),
      0,
      1
    );
    const pull = smoothstep(0.45, 1.0, outroFrac);
    if (pull > 0) {
      const eagleZoom = clamp(
        Math.min(
          1480 / Math.max(1920, plan.bounds.width),
          820 / Math.max(1080, plan.bounds.height)
        ),
        0.18,
        0.34
      );
      logZoom = lerp(logZoom, Math.log(eagleZoom), pull * 0.78);
      x = lerp(x, plan.bounds.centerX, pull * 0.65);
      y = lerp(y, plan.bounds.centerY, pull * 0.65);
    }
  }

  const zoom = clamp(Math.exp(logZoom), 0.14, 4.2);

  // Analytical camera velocity & inertial skew
  const dxTotal = endX - startX;
  const dyTotal = endY - startY;
  const invDur = 1 / Math.max(0.18, transDur);
  const vx = rawU < 1 ? dxTotal * speedCurve * invDur : 0;
  const vy = rawU < 1 ? dyTotal * speedCurve * invDur : 0;
  const speedWorld = Math.hypot(vx, vy);
  const speedNorm = reduced ? 0 : clamp((speedWorld / 3800) * energy, 0, 1);

  // Rotate velocity vector into screen space (camera rotates world by -rotation)
  const cosR = Math.cos(-rotation);
  const sinR = Math.sin(-rotation);
  const svx = vx * cosR - vy * sinR;
  const svy = vx * sinR + vy * cosR;
  const sMag = Math.hypot(svx, svy);
  const dirX = sMag > 1 ? svx / sMag : 1;
  const dirY = sMag > 1 ? svy / sMag : 0;

  // Inertial skew proportional to lateral screen velocity scaled by style cameraProfile.skewMul
  const skewMul = clamp(camProfile.skewMul, 0, 1.5);
  const maxSkew =
    reduced || target.isShortLine || skewMul <= 0.0001
      ? 0
      : 0.095 * clamp(energy, 0.4, 1.4) * skewMul;
  const rawSkewX = maxSkew > 0 ? clamp((-svx / 6500) * energy * skewMul, -maxSkew, maxSkew) : 0;
  const rawSkewY =
    maxSkew > 0 ? clamp((-svy / 9500) * energy * skewMul, -maxSkew * 0.65, maxSkew * 0.65) : 0;
  const skewX = Math.abs(rawSkewX) < 1e-6 ? 0 : rawSkewX;
  const skewY = Math.abs(rawSkewY) < 1e-6 ? 0 : rawSkewY;

  return {
    x,
    y,
    zoom,
    rotation,
    skewX,
    skewY,
    vx,
    vy,
    speedNorm,
    dirX,
    dirY,
    activeNodeIndex: activeIdx,
    activeTransition: transKind,
    transitionProgress: rawU,
  };
}

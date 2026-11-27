/**
 * 「泰拉无限画布」— Arknights / Hypergryph Kinetic Infinite Canvas (Canvas 2D).
 *
 * Full-fidelity replication of Hypergryph / Arknights graphic design & AE infinite-canvas
 * camera cinematography:
 * - 4 dark/light-safe industrial palettes (PRTS, Lone Trail, Babel paper-white, Endfield)
 * - 2.5D Pinhole 4-plane projection (`f = 900`, near clip `zL - Zc > 90`, shared `-cam.rotation`)
 * - Permanent infinite architectural poster with datum axes, Chorus Originium Hub, T0 sector
 *   watermarks, OBB anti-overlap nodes, and 0°/90°/45° welded routing traces (G9)
 * - 8 Arknights typography prototypes + `< 0.35` macro LOD + 12fps local micro-boil / 60fps camera
 * - `advanceLyricPlaybackClock` 60fps continuous `projectedMusicTime` & instance-level `dt`-normalized audio
 * - Dark/light-safe optical Post-FX & Screen-Space PRTS Viewfinder HUD with Real-Time Minimap
 */

import type { EffectContext } from "./types";
import { useAudioStore } from "@/store/audioStore";
import { usePlayerStore } from "@/store/playerStore";
import { useVisualizationStore } from "@/store/visualizationStore";
import {
  advanceLyricPlaybackClock,
  createLyricPlaybackClock,
  type LyricPlaybackClockState,
} from "./lyricPlaybackClock";
import { ArkAudioTelemetry } from "./arknightsAudio";
import {
  evaluateArknightsCamera,
  resolveNodeLifecycle,
  type ArkCameraState,
} from "./arknightsCamera";
import {
  drawAdaptiveBlueprintGrid,
  drawOriginiumOctahedron3D,
  drawOriginiumRhombus,
  drawRegistrationCross,
  drawWeldedTrace,
  projectPinholePlane,
} from "./arknightsGraphics";
import {
  applyArknightsPostFx,
  createArkPostFxBuffers,
  drawPrtsViewfinderHud,
  type ArkPostFxBuffers,
} from "./arknightsHudAndPostFx";
import { buildArknightsWorldPlan, type ArkWorldPlan } from "./arknightsPlanner";
import {
  createArkTextMeasureCache,
  isPolarityFlashActive,
  POLARITY_FLASH_COOLDOWN_SEC,
  renderArknightsNode,
  type ArkTextMeasureCache,
} from "./arknightsPrototypes";
import {
  ARK_GRID,
  ARK_THEME_NAMES,
  ARK_TYPE_SCALE,
  type ArkPalette,
  buildArkFont,
  clamp,
  getArkFontEpoch,
  hash2D,
  hashString,
  hexToRgba,
  quantizeStepTime,
  resolveArkPalette,
} from "./arknightsTheme";

export { ARK_THEME_NAMES };

export interface ArknightsCanvasSettings {
  colorScheme: number;
  cameraEnergy: number;
  parallaxDepth: number;
  blueprintDensity: number;
  hudDetail: number;
  motionFx: number;
  boilFps: number;
}

interface ArknightsRuntimeState {
  clock: LyricPlaybackClockState;
  audio: ArkAudioTelemetry;
  postFxBuffers: ArkPostFxBuffers;
  measureCache: ArkTextMeasureCache;
  songKey: string | null;
  plan: ArkWorldPlan | null;
  lastFrameTimeMs: number;
  ambientTimeSec: number;
  /** Precomputed polarity-flash allow-list indices respecting >=1.5s cooldown. */
  allowedPolarityNodeIndices: Set<number>;
}

const runtimeCache = new WeakMap<CanvasRenderingContext2D, ArknightsRuntimeState>();
let reducedMotionQuery: MediaQueryList | null | undefined;

function getReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  if (reducedMotionQuery === undefined) {
    try {
      reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    } catch {
      reducedMotionQuery = null;
    }
  }
  return reducedMotionQuery?.matches === true;
}

function readNum(
  source: Partial<Record<string, number>> | undefined,
  key: string,
  fallback: number,
  min: number,
  max: number
): number {
  const value = Number(source?.[key]);
  return clamp(Number.isFinite(value) ? value : fallback, min, max);
}

function resolveSettings(params: EffectContext["params"]): ArknightsCanvasSettings {
  const src = params as Partial<Record<string, number>> | undefined;
  return {
    colorScheme: readNum(src, "colorScheme", 0, 0, 3),
    cameraEnergy: readNum(src, "cameraEnergy", 1.0, 0.3, 1.8),
    parallaxDepth: readNum(src, "parallaxDepth", 1.0, 0.0, 1.8),
    blueprintDensity: readNum(src, "blueprintDensity", 1.0, 0.2, 1.8),
    hudDetail: readNum(src, "hudDetail", 1.0, 0.0, 1.5),
    motionFx: readNum(src, "motionFx", 1.0, 0.0, 1.5),
    boilFps: readNum(src, "boilFps", 12, 0, 60),
  };
}

function getRuntimeState(ctx: CanvasRenderingContext2D): ArknightsRuntimeState {
  const existing = runtimeCache.get(ctx);
  if (existing) return existing;
  const created: ArknightsRuntimeState = {
    clock: createLyricPlaybackClock(),
    audio: new ArkAudioTelemetry(),
    postFxBuffers: createArkPostFxBuffers(),
    measureCache: createArkTextMeasureCache(getArkFontEpoch()),
    songKey: null,
    plan: null,
    lastFrameTimeMs: 0,
    ambientTimeSec: 0,
    allowedPolarityNodeIndices: new Set(),
  };
  runtimeCache.set(ctx, created);
  return created;
}

function resolveDuration(
  songDuration: number | undefined,
  audioDuration: number | undefined,
  playerDuration: number | undefined
): number {
  for (const candidate of [audioDuration, playerDuration, songDuration]) {
    if (typeof candidate === "number" && Number.isFinite(candidate) && candidate > 0) {
      return candidate;
    }
  }
  return 180;
}

function computeAllowedPolarityNodes(plan: ArkWorldPlan): Set<number> {
  const allowed = new Set<number>();
  let lastTrigger = -Infinity;
  for (const node of plan.nodes) {
    if (node.prototype !== "POLARITY_SLAM") continue;
    if (node.tStart - lastTrigger >= POLARITY_FLASH_COOLDOWN_SEC) {
      allowed.add(node.index);
      lastTrigger = node.tStart;
    }
  }
  return allowed;
}

/**
 * Apply shared 2.5D pinhole plane transform onto `ctx`.
 * All 4 planes share `-cam.rotation`, inertial skew (scaled by parallax), and center origin.
 */
function applyPlaneTransform(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  worldBaseScale: number,
  cam: ArkCameraState,
  planeScale: number,
  skewWeight = 1
): number {
  const totalScale = worldBaseScale * planeScale;
  ctx.translate(width * 0.5, height * 0.5);
  if (Math.abs(cam.skewX) > 0.0002 || Math.abs(cam.skewY) > 0.0002) {
    ctx.transform(1, cam.skewY * skewWeight, cam.skewX * skewWeight, 1, 0, 0);
  }
  if (cam.rotation !== 0) {
    ctx.rotate(-cam.rotation);
  }
  ctx.scale(totalScale, totalScale);
  ctx.translate(-cam.x, -cam.y);
  return totalScale;
}

// ---------------------------------------------------------------------------
// Depth Plane Renderers (Far -> Mid -> Main -> Foreground)
// ---------------------------------------------------------------------------

function renderFarPlane(
  ctx: CanvasRenderingContext2D,
  plan: ArkWorldPlan,
  palette: ArkPalette,
  t60: number,
  beatPulse: number,
  clipAlpha: number
): void {
  ctx.save();
  ctx.globalAlpha = clipAlpha;

  // Deep orbital arcs centered on poster
  const { centerX, centerY, width: bw, height: bh } = plan.bounds;
  const maxR = Math.max(bw, bh) * 0.55;
  ctx.strokeStyle = hexToRgba(palette.muted, palette.isLight ? 0.14 : 0.11);
  ctx.lineWidth = 1.6;
  ctx.setLineDash([18, 14]);
  ctx.beginPath();
  ctx.arc(centerX, centerY, maxR * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(centerX, centerY, maxR * 0.9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 3D wireframe Originium octahedrons (`proj3D`) distributed across the far architectural field
  const crystalAnchors = [
    { x: plan.chorusHub.x, y: plan.chorusHub.y, r: 420, speed: 0.24 },
    { x: centerX - bw * 0.32, y: centerY - bh * 0.24, r: 280, speed: -0.19 },
    { x: centerX + bw * 0.34, y: centerY + bh * 0.22, r: 310, speed: 0.17 },
  ];

  const wireColor = hexToRgba(palette.muted, palette.isLight ? 0.38 : 0.28);
  const accentColor = hexToRgba(palette.accent2, palette.isLight ? 0.42 : 0.34);

  crystalAnchors.forEach((c, idx) => {
    drawOriginiumOctahedron3D(
      ctx,
      c.x,
      c.y,
      c.r * (1 + beatPulse * 0.05),
      t60 * c.speed + idx * 0.8,
      t60 * (c.speed * 1.4) + idx * 1.3,
      idx * 0.5,
      wireColor,
      accentColor,
      0.85
    );
  });

  ctx.restore();
}

function renderMidPlane(
  ctx: CanvasRenderingContext2D,
  plan: ArkWorldPlan,
  cam: ArkCameraState,
  effectiveScale: number,
  width: number,
  height: number,
  palette: ArkPalette,
  blueprintDensity: number,
  clipAlpha: number
): void {
  ctx.save();
  ctx.globalAlpha = clipAlpha;

  // Multi-Octave adaptive zero-moiré blueprint grid
  drawAdaptiveBlueprintGrid(
    ctx,
    cam.x,
    cam.y,
    effectiveScale,
    width,
    height,
    palette,
    blueprintDensity
  );

  // Giant T0 architectural sector watermarks anchored in the mid-ground
  ctx.font = buildArkFont("LATIN_COND", ARK_TYPE_SCALE.T0, 800);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  for (const wm of plan.watermarks) {
    ctx.fillStyle = hexToRgba(palette.ink, palette.isLight ? 0.055 : 0.042);
    ctx.fillText(wm.text, wm.x, wm.y);
    ctx.fillStyle = hexToRgba(palette.muted, palette.isLight ? 0.2 : 0.15);
    ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T4, 600);
    ctx.fillText(wm.subtext, wm.x + 8, wm.y + ARK_TYPE_SCALE.T0 * 0.94);
    ctx.font = buildArkFont("LATIN_COND", ARK_TYPE_SCALE.T0, 800);
  }

  ctx.restore();
}

function renderMacroPosterSkeleton(
  ctx: CanvasRenderingContext2D,
  plan: ArkWorldPlan,
  palette: ArkPalette,
  musicTime: number,
  t60: number,
  blueprintDensity: number
): void {
  const { bounds, chorusHub, edges } = plan;

  // 1. Primary world datum axes (x = 0, y = 0) & perimeter border
  ctx.save();
  ctx.strokeStyle = hexToRgba(
    palette.muted,
    (palette.isLight ? 0.28 : 0.22) * clamp(blueprintDensity, 0.2, 1.5)
  );
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(bounds.minX - 600, 0);
  ctx.lineTo(bounds.maxX + 600, 0);
  ctx.moveTo(0, bounds.minY - 600);
  ctx.lineTo(0, bounds.maxY + 600);
  ctx.stroke();

  // Origin datum crosshair
  drawRegistrationCross(ctx, 0, 0, 38, 10, hexToRgba(palette.accent, 0.7), 2);

  // 2. Chorus Hub giant Originium Rhombus + concentric radar arcs
  drawOriginiumRhombus(ctx, chorusHub.x, chorusHub.y, chorusHub.radius, {
    stroke: hexToRgba(palette.accent, palette.isLight ? 0.34 : 0.24),
    innerStroke: hexToRgba(palette.accent2, palette.isLight ? 0.26 : 0.18),
    lineWidth: 2.2,
    hollowCore: true,
    radarSweepRad: t60 * 0.32,
  });

  ctx.strokeStyle = hexToRgba(palette.muted, palette.isLight ? 0.22 : 0.16);
  ctx.lineWidth = 1.4;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(chorusHub.x, chorusHub.y, chorusHub.radius * 1.38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 3. Global G9 0°/90°/45° Welded Traces physically soldered onto z = 0
  for (const edge of edges) {
    const isLit = musicTime >= edge.tActivate - 0.24;
    const pulseP = clamp((musicTime - (edge.tActivate - 0.24)) / 0.55, 0, 1);
    drawWeldedTrace(ctx, edge.points, {
      stroke: isLit
        ? hexToRgba(palette.ink, palette.isLight ? 0.45 : 0.38)
        : hexToRgba(palette.muted, palette.isLight ? 0.24 : 0.18),
      lineWidth: isLit ? 2.2 : 1.4,
      nodeRadius: isLit ? 4.5 : 3,
      pulseProgress: pulseP > 0 && pulseP < 1 ? pulseP : undefined,
      pulseColor: palette.accent,
      dashed: !isLit,
    });
  }

  ctx.restore();
}

function renderForegroundPlane(
  ctx: CanvasRenderingContext2D,
  cam: ArkCameraState,
  palette: ArkPalette,
  t60: number,
  clipAlpha: number,
  reducedMotion: boolean
): void {
  if (reducedMotion || clipAlpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = clipAlpha * 0.42;

  // Deterministic tiled foreground lens slices & tactical dust zipping across the foreground plane
  const cell = 640;
  const cxIdx = Math.floor(cam.x / cell);
  const cyIdx = Math.floor(cam.y / cell);

  for (let gx = cxIdx - 2; gx <= cxIdx + 2; gx += 1) {
    for (let gy = cyIdx - 2; gy <= cyIdx + 2; gy += 1) {
      const h1 = hash2D(gx * 73 + 11, gy * 139 + 7);
      const h2 = hash2D(gx * 41 + 29, gy * 89 + 53);
      const px = gx * cell + h1 * cell + Math.sin(t60 * 0.45 + gx) * 18;
      const py = gy * cell + h2 * cell + Math.cos(t60 * 0.38 + gy) * 18;

      if (h1 > 0.62) {
        drawOriginiumRhombus(ctx, px, py, 8 + h2 * 14, {
          stroke: h2 > 0.5 ? palette.accent : palette.muted,
          lineWidth: 1.2,
        });
      } else {
        drawRegistrationCross(ctx, px, py, 9, 3, palette.muted, 1.1);
      }
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Main Effect Entry Point
// ---------------------------------------------------------------------------

export function drawArknightsKineticCanvas(effectCtx: EffectContext): void {
  const { ctx, width, height, data, time, musicTime: fallbackMusicTime, params } = effectCtx;
  if (!ctx || width <= 0 || height <= 0) return;

  const settings = resolveSettings(params);
  const palette = resolveArkPalette(settings.colorScheme);
  const reducedMotion = getReducedMotion();

  // FIRST LINE: Opaque full-screen background fill completely overriding VisualizationView L502's 0.15 black smear!
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  const state = getRuntimeState(ctx);
  const frameTimeMs = Number.isFinite(time) ? time : 0;
  const dtSec =
    state.lastFrameTimeMs > 0
      ? clamp((frameTimeMs - state.lastFrameTimeMs) / 1000, 0.001, 0.12)
      : 1 / 60;
  state.lastFrameTimeMs = frameTimeMs;
  state.ambientTimeSec += dtSec;

  // Read live store state (song metadata, lyrics, playback clock, reactToMusic)
  const audioStore = useAudioStore.getState();
  const playerStore = usePlayerStore.getState();
  const vizStore = useVisualizationStore.getState();

  const currentSong = audioStore.currentSong ?? playerStore.currentSong ?? null;
  const isPlaying = Boolean(audioStore.isPlaying ?? playerStore.isPlaying ?? false);
  const playbackRate = Number(
    (audioStore as unknown as { playbackRate?: number }).playbackRate ??
      (playerStore as unknown as { playbackRate?: number }).playbackRate ??
      1
  );
  const reportedMusicTime = Number.isFinite(audioStore.currentTime)
    ? audioStore.currentTime
    : Number.isFinite(fallbackMusicTime)
      ? fallbackMusicTime
      : 0;
  const duration = resolveDuration(
    currentSong?.duration,
    audioStore.duration,
    playerStore.duration
  );

  const lyricsText = currentSong?.lyrics ?? "";
  const translationLyricsText = currentSong?.translationLyrics ?? "";
  const songTitle = currentSong?.title ?? "TERRA INFINITE CANVAS";
  const songArtist = currentSong?.artist ?? "RHODES ISLAND // PRTS";
  const songAlbum = currentSong?.album ?? "";
  const songKey = [
    currentSong?.id ?? "standby",
    songTitle,
    songArtist,
    Math.round(duration),
    lyricsText.length,
    hashString(lyricsText),
    translationLyricsText.length,
    hashString(translationLyricsText),
  ].join("|");

  // Rebuild world plan deterministically only when song/lyrics/duration change
  if (state.songKey !== songKey || !state.plan) {
    state.songKey = songKey;
    state.clock = createLyricPlaybackClock();
    state.audio.reset();
    state.plan = buildArknightsWorldPlan({
      songId: currentSong?.id ?? null,
      title: songTitle,
      artist: songArtist,
      album: songAlbum,
      lyricsText,
      translationLyricsText,
      duration,
    });
    state.allowedPolarityNodeIndices = computeAllowedPolarityNodes(state.plan);
    state.measureCache = createArkTextMeasureCache(getArkFontEpoch());
  }

  // Auto-invalidate text measurement cache when Google Fonts finish loading
  const currentFontEpoch = getArkFontEpoch();
  if (state.measureCache.fontEpoch !== currentFontEpoch) {
    state.measureCache = createArkTextMeasureCache(currentFontEpoch);
  }

  // Advance 60fps continuous projectedMusicTime (avoids 250ms store jump!)
  const tick = advanceLyricPlaybackClock(state.clock, {
    reportedMusicTime,
    frameTimeMs,
    isPlaying,
    playbackRate,
    duration,
  });
  state.clock = tick.state;
  const plan = state.plan;
  // In pure standby (no song loaded), gently patrol the infinite acoustic survey poster so preview is alive
  const effectiveMusicTime =
    !currentSong && !isPlaying && !reducedMotion
      ? (state.ambientTimeSec * 0.85) % Math.max(1, plan.duration)
      : tick.musicTime;

  // Update instance-level dt-normalized audio telemetry
  const reactToMusic = vizStore?.reactToMusic ?? true;
  const audioFrame = state.audio.update(data, dtSec, state.ambientTimeSec, reactToMusic);

  const t60 = isPlaying ? effectiveMusicTime : state.ambientTimeSec;
  const t12 = quantizeStepTime(t60, settings.boilFps);

  // Evaluate deterministic AE camera rig
  const cam = evaluateArknightsCamera(plan, effectiveMusicTime, {
    cameraEnergy: settings.cameraEnergy,
    beatPulse: audioFrame.beatPulse,
    reducedMotion,
  });

  const worldBaseScale = Math.min(width / ARK_GRID.refWidth, height / ARK_GRID.refHeight);
  const depthStrength = reducedMotion ? 0 : settings.parallaxDepth;

  // -------------------------------------------------------------------------
  // 4-Plane True 2.5D Pinhole Rendering (Far -> Mid -> Main -> Foreground)
  // -------------------------------------------------------------------------

  // Plane 0: Far Background (z = +1100 * depthStrength)
  const farProj = projectPinholePlane(cam.zoom, 1100 * depthStrength);
  if (farProj) {
    ctx.save();
    applyPlaneTransform(ctx, width, height, worldBaseScale, cam, farProj.scale, 0.25);
    renderFarPlane(ctx, plan, palette, t60, audioFrame.beatPulse, farProj.clipAlpha);
    ctx.restore();
  }

  // Plane 1: Midground Blueprint Grid & T0 Sector Watermarks (z = +420 * depthStrength)
  const midProj = projectPinholePlane(cam.zoom, 420 * depthStrength);
  if (midProj) {
    ctx.save();
    const midEffScale = applyPlaneTransform(
      ctx,
      width,
      height,
      worldBaseScale,
      cam,
      midProj.scale,
      0.55
    );
    renderMidPlane(
      ctx,
      plan,
      cam,
      midEffScale,
      width,
      height,
      palette,
      settings.blueprintDensity,
      midProj.clipAlpha
    );
    ctx.restore();
  }

  // Plane 2: Main Infinite Poster Plane (z = 0 — physically welded traces + all visible nodes)
  const mainProj = projectPinholePlane(cam.zoom, 0);
  if (mainProj) {
    ctx.save();
    const mainEffScale = applyPlaneTransform(
      ctx,
      width,
      height,
      worldBaseScale,
      cam,
      mainProj.scale,
      1.0
    );

    renderMacroPosterSkeleton(
      ctx,
      plan,
      palette,
      effectiveMusicTime,
      t60,
      settings.blueprintDensity
    );

    // Frustum culling radius in world space (generous margin for rotated nodes & T6 eagle-eye)
    const cullRadius = (Math.hypot(width, height) * 0.65) / Math.max(0.05, mainEffScale);

    // Draw inactive nodes first, active node last on top
    for (const node of plan.nodes) {
      if (node.index === cam.activeNodeIndex) continue;
      const dist = Math.hypot(node.x - cam.x, node.y - cam.y);
      if (dist > cullRadius + Math.max(node.w, node.h) * 0.85) continue;

      const lifecycle = resolveNodeLifecycle(node, effectiveMusicTime);
      renderArknightsNode({
        ctx,
        node,
        lifecycle,
        palette,
        audio: audioFrame,
        t60,
        t12,
        boilFps: settings.boilFps,
        camZoom: cam.zoom,
        worldToScreenScale: mainEffScale,
        measureCache: state.measureCache,
        reducedMotion,
        polarityFlashAllowed: false,
      });
    }

    const activeNode = cam.activeNodeIndex >= 0 ? plan.nodes[cam.activeNodeIndex] : undefined;
    if (activeNode) {
      const lifecycle = resolveNodeLifecycle(activeNode, effectiveMusicTime);
      const polarityFlashAllowed =
        activeNode.prototype === "POLARITY_SLAM" &&
        state.allowedPolarityNodeIndices.has(activeNode.index) &&
        isPolarityFlashActive(activeNode, effectiveMusicTime, -Infinity, reducedMotion);

      renderArknightsNode({
        ctx,
        node: activeNode,
        lifecycle,
        palette,
        audio: audioFrame,
        t60,
        t12,
        boilFps: settings.boilFps,
        camZoom: cam.zoom,
        worldToScreenScale: mainEffScale,
        measureCache: state.measureCache,
        reducedMotion,
        polarityFlashAllowed,
      });
    }

    ctx.restore();
  }

  // Plane 3: Foreground Parallax Slices (z = -240 * depthStrength, auto near-clipped if zL - Zc <= 90)
  if (depthStrength > 0.05) {
    const fgProj = projectPinholePlane(cam.zoom, -240 * depthStrength);
    if (fgProj) {
      ctx.save();
      applyPlaneTransform(ctx, width, height, worldBaseScale, cam, fgProj.scale, 1.25);
      renderForegroundPlane(ctx, cam, palette, t60, fgProj.clipAlpha, reducedMotion);
      ctx.restore();
    }
  }

  // -------------------------------------------------------------------------
  // Dark/Light-Safe Optical Post-FX & Screen-Space PRTS Viewfinder HUD
  // -------------------------------------------------------------------------
  applyArknightsPostFx(
    ctx,
    width,
    height,
    palette,
    cam,
    audioFrame,
    settings.motionFx,
    reducedMotion,
    state.postFxBuffers
  );

  drawPrtsViewfinderHud(
    ctx,
    width,
    height,
    palette,
    plan,
    cam,
    audioFrame,
    effectiveMusicTime,
    settings.hudDetail,
    isPlaying
  );
}

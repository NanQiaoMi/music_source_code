import type { EffectContext } from "./types";
import { useAudioStore } from "@/store/audioStore";

// ============================================================================
// KIRO Motion Studio — Shared Real-Time Visual Engine Core
// High-FPS, zero-stutter 2D canvas motion engine for:
//   - kiroHoloLyricMV (全息恋人 MV)
//   - kiroSignalMotion (AE 动力矩阵)
//   - kiroCinemaShowcase (影院展映台)
// ============================================================================

export const KIRO_INK = "#07070c";
export const KIRO_PAPER = "#f1f0fa";
export const KIRO_BLUE = "#2626e6";
export const KIRO_LAV = "#b6b2f6";
export const KIRO_WHITE = "#ffffff";
export const KIRO_DEEP = "#15157e";
export const KIRO_LIME = "#c6ff00";
export const KIRO_CY = "#7ff3ff";
export const KIRO_PK = "#ff8ad8";
export const KIRO_VI = "#a98bff";

// ---------- Math & Easing ----------

export const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;
export const pr = (t: number, a: number, b: number): number =>
  b === a ? (t >= b ? 1 : 0) : clamp((t - a) / (b - a));

export const eout = (u: number): number => 1 - Math.pow(1 - clamp(u), 3);
export const oC = eout;
export const ein = (u: number): number => Math.pow(clamp(u), 3);
export const iC = ein;
export const eio = (u: number): number => {
  const c = clamp(u);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};
export const ioC = eio;
export const expo = (u: number): number => {
  const c = clamp(u);
  return c >= 1 ? 1 : 1 - Math.pow(2, -10 * c);
};
export const oE = expo;
export const oB = (u: number, c1 = 1.70158): number => {
  const c = clamp(u);
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
};
export const back = (u: number): number => oB(u, 2.2);

export const dec = (t: number, a: number, k = 8): number => (t < a ? 0 : Math.exp(-(t - a) * k));

export const hash = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Frame-rate independent exponential smoothing factor (reference: 60fps). */
export function dtSmoothFactor(baseRetention60fps: number, dtSec: number): number {
  const safeDt = clamp(dtSec, 1 / 240, 1 / 15);
  return Math.pow(clamp(baseRetention60fps, 0.001, 0.999), safeDt * 60);
}

const hexRgbCache = new Map<string, [number, number, number]>();

export function hexToRgb(hex: string): [number, number, number] {
  const hit = hexRgbCache.get(hex);
  if (hit) return hit;
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0");
  const rgb: [number, number, number] = [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
  if (hexRgbCache.size > 128) hexRgbCache.clear();
  hexRgbCache.set(hex, rgb);
  return rgb;
}

export function mixHex(a: string, b: string, u: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const t = clamp(u);
  return `rgb(${Math.round(lerp(ar, br, t))},${Math.round(lerp(ag, bg, t))},${Math.round(
    lerp(ab, bb, t)
  )})`;
}

export function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 100) / 100;
  const lig = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toByte = (v: number) =>
    Math.round(clamp(v + m, 0, 1) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

// ---------- Safe Offscreen Canvas Pool & Cached Masks ----------

export function isUsable2DContext(
  ctx: CanvasRenderingContext2D | null
): ctx is CanvasRenderingContext2D {
  return Boolean(
    ctx &&
    typeof ctx.beginPath === "function" &&
    typeof ctx.createLinearGradient === "function" &&
    typeof ctx.createRadialGradient === "function"
  );
}

export function createOffscreenCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  const ctx = c.getContext("2d");
  if (!isUsable2DContext(ctx)) return null;
  return c;
}

export function ensureOffscreen(
  existing: HTMLCanvasElement | null,
  w: number,
  h: number
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === "undefined") return null;
  const cw = Math.max(1, Math.ceil(w));
  const ch = Math.max(1, Math.ceil(h));
  const canvas = existing ?? document.createElement("canvas");
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }
  const ctx = canvas.getContext("2d");
  if (!isUsable2DContext(ctx)) return null;
  return { canvas, ctx };
}

// Cap total offscreen pixel budget (~3.68M pixels = 2560x1440) so 4K/2x displays stay locked at 60fps
const MAX_STAGE_PIXELS = 2560 * 1440;

/**
 * DPR-aware offscreen buffer that matches the active target canvas's device pixel scaling
 * while enforcing a smooth pixel-fill budget so Retina/4K displays stay stutter-free.
 */
export function ensureHiDpiOffscreen(
  existing: HTMLCanvasElement | null,
  cssW: number,
  cssH: number,
  targetCtx: CanvasRenderingContext2D,
  maxDpr = 2
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; dpr: number } | null {
  let dpr = 1;
  try {
    if (typeof targetCtx.getTransform === "function") {
      const m = targetCtx.getTransform();
      if (m && Number.isFinite(m.a) && m.a > 0) {
        dpr = clamp(m.a, 1, maxDpr);
      }
    }
  } catch {
    dpr = 1;
  }
  const basePixels = Math.max(1, cssW * cssH);
  const budgetDpr = Math.sqrt(MAX_STAGE_PIXELS / basePixels);
  dpr = clamp(Math.min(dpr, budgetDpr), 1, maxDpr);

  const off = ensureOffscreen(existing, cssW * dpr, cssH * dpr);
  if (!off) return null;
  off.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  off.ctx.globalAlpha = 1;
  off.ctx.globalCompositeOperation = "source-over";
  return { canvas: off.canvas, ctx: off.ctx, dpr };
}

let cachedGrainTiles: HTMLCanvasElement[] | null = null;
const grainPatternCache = new WeakMap<CanvasRenderingContext2D, (CanvasPattern | null)[]>();

/**
 * Pre-baked subtle alpha film grain tiles (256×256 seamless square tiles) designed for
 * crisp 1:1 `CanvasPattern` tiling in `source-over` mode (eliminates both expensive
 * `overlay` blend stalls and blurry stretched-bitmap grain artifacts).
 */
export function getGrainTile(frameIdx: number): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (!cachedGrainTiles) {
    cachedGrainTiles = [];
    for (let g = 0; g < 4; g++) {
      const c = createOffscreenCanvas(256, 256);
      if (!c) return null;
      const x = c.getContext("2d");
      if (!x || typeof x.createImageData !== "function") return null;
      const id = x.createImageData(256, 256);
      const r = createRng(901 + g * 97);
      for (let i = 0; i < id.data.length; i += 4) {
        const n = r();
        const bright = n > 0.5;
        const lum = bright ? 255 : 0;
        const intensity = Math.abs(n - 0.5) * 2; // 0..1
        id.data[i] = lum;
        id.data[i + 1] = lum;
        id.data[i + 2] = lum;
        id.data[i + 3] = Math.round(intensity * 155);
      }
      x.putImageData(id, 0, 0);
      cachedGrainTiles.push(c);
    }
  }
  return cachedGrainTiles[Math.abs(frameIdx) % cachedGrainTiles.length] ?? null;
}

function getGrainPattern(ctx: CanvasRenderingContext2D, frameIdx: number): CanvasPattern | null {
  if (typeof ctx.createPattern !== "function") return null;
  const tile = getGrainTile(frameIdx);
  if (!tile) return null;
  const idx = Math.abs(frameIdx) % 4;
  let arr = grainPatternCache.get(ctx);
  if (!arr) {
    arr = [null, null, null, null];
    grainPatternCache.set(ctx, arr);
  }
  if (!arr[idx]) {
    arr[idx] = ctx.createPattern(tile, "repeat");
  }
  return arr[idx];
}

let cachedVignetteMask: HTMLCanvasElement | null = null;

/** Pre-baked 256×256 smooth radial vignette mask (zero per-frame radial gradient allocations). */
function getVignetteMask(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (cachedVignetteMask) return cachedVignetteMask;
  const c = createOffscreenCanvas(256, 256);
  if (!c) return null;
  const x = c.getContext("2d");
  if (!isUsable2DContext(x)) return null;
  const vg = x.createRadialGradient(128, 128, 56, 128, 128, 178);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(0.55, "rgba(0,0,0,0.28)");
  vg.addColorStop(1, "rgba(0,0,0,1)");
  x.fillStyle = vg;
  x.fillRect(0, 0, 256, 256);
  cachedVignetteMask = c;
  return c;
}

let cachedGlintSprite: HTMLCanvasElement | null = null;

function getGlintSprite(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (cachedGlintSprite) return cachedGlintSprite;
  const S = 128;
  const c = createOffscreenCanvas(S, S);
  if (!c) return null;
  const x = c.getContext("2d");
  if (!isUsable2DContext(x)) return null;
  const half = S / 2;

  // Soft core halo
  const cg = x.createRadialGradient(half, half, 0, half, half, half * 0.42);
  cg.addColorStop(0, "rgba(255,255,255,1)");
  cg.addColorStop(0.28, "rgba(210,235,255,0.65)");
  cg.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = cg;
  x.beginPath();
  x.arc(half, half, half * 0.42, 0, Math.PI * 2);
  x.fill();

  const arms: [number, number, number][] = [
    [0, 0.96, 1.0],
    [Math.PI / 2, 0.96, 1.0],
    [Math.PI / 4, 0.46, 0.55],
    [-Math.PI / 4, 0.46, 0.55],
  ];
  for (const [a, L, wd] of arms) {
    x.save();
    x.translate(half, half);
    x.rotate(a);
    const len = half * L;
    const thick = Math.max(1.2, half * 0.042 * wd);
    const lg = x.createLinearGradient(-len, 0, len, 0);
    lg.addColorStop(0, "rgba(255,255,255,0)");
    lg.addColorStop(0.5, "rgba(255,255,255,0.96)");
    lg.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = lg;
    x.beginPath();
    x.moveTo(-len, 0);
    x.lineTo(0, -thick);
    x.lineTo(len, 0);
    x.lineTo(0, thick);
    x.closePath();
    x.fill();
    x.restore();
  }
  cachedGlintSprite = c;
  return c;
}

let cachedBokehOrbSprite: HTMLCanvasElement | null = null;

/** Pre-baked 128×128 smooth Gaussian out-of-focus bokeh orb sprite. */
function getBokehOrbSprite(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (cachedBokehOrbSprite) return cachedBokehOrbSprite;
  const S = 128;
  const c = createOffscreenCanvas(S, S);
  if (!c) return null;
  const x = c.getContext("2d");
  if (!isUsable2DContext(x)) return null;
  const half = S / 2;
  const g = x.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, "rgba(255,255,255,0.95)");
  g.addColorStop(0.28, "rgba(255,255,255,0.42)");
  g.addColorStop(0.6, "rgba(255,255,255,0.12)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.beginPath();
  x.arc(half, half, half, 0, Math.PI * 2);
  x.fill();
  cachedBokehOrbSprite = c;
  return c;
}

/**
 * Draw a dreamy soft out-of-focus bokeh orb using additive blending.
 * Reuses the cached 128×128 sprite for untinted orbs, or a soft radial orb when colorRgb is given.
 */
export function drawBokehOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  alpha: number,
  colorRgb?: string
): void {
  if (radius < 2 || alpha <= 0.005) return;
  const a = clamp(alpha);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  if (!colorRgb) {
    const sprite = getBokehOrbSprite();
    if (sprite) {
      ctx.globalAlpha = a;
      ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
      ctx.restore();
      return;
    }
  }
  const rgb = colorRgb ?? "255,255,255";
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, `rgba(${rgb},${0.95 * a})`);
  g.addColorStop(0.28, `rgba(${rgb},${0.42 * a})`);
  g.addColorStop(0.6, `rgba(${rgb},${0.12 * a})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Dimensional atmospheric stage backdrop that replaces flat solid backgrounds with
 * velvety nocturnal keylights ("ink"), luminous gallery silk-print sheen ("paper"),
 * or sculptural studio sweeps ("accent").
 */
export function drawAtmosphericBg(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  baseHex: string,
  mood: "ink" | "paper" | "accent",
  accentRgb: string,
  secondaryRgb: string,
  t: number,
  bass = 0
): void {
  const ox = -40;
  const oy = -40;
  const ow = W + 80;
  const oh = H + 80;

  if (mood === "ink") {
    const bg = ctx.createLinearGradient(0, oy, 0, H + 40);
    bg.addColorStop(0, mixHex(baseHex, "#111428", 0.35));
    bg.addColorStop(0.55, baseHex);
    bg.addColorStop(1, "#03040a");
    ctx.fillStyle = bg;
    ctx.fillRect(ox, oy, ow, oh);

    const k1x = W * (0.28 + Math.sin(t * 0.22) * 0.08);
    const k1y = H * (0.26 + Math.cos(t * 0.17) * 0.06);
    const r1 = Math.max(W, H) * 0.72;
    const g1 = ctx.createRadialGradient(k1x, k1y, 0, k1x, k1y, r1);
    g1.addColorStop(0, `rgba(${accentRgb},${clamp(0.13 + bass * 0.09, 0.04, 0.32)})`);
    g1.addColorStop(1, `rgba(${accentRgb},0)`);
    ctx.fillStyle = g1;
    ctx.fillRect(ox, oy, ow, oh);

    const k2x = W * (0.76 + Math.cos(t * 0.19) * 0.07);
    const k2y = H * (0.78 + Math.sin(t * 0.21) * 0.05);
    const r2 = Math.max(W, H) * 0.65;
    const g2 = ctx.createRadialGradient(k2x, k2y, 0, k2x, k2y, r2);
    g2.addColorStop(0, `rgba(${secondaryRgb},${clamp(0.07 + bass * 0.05, 0.02, 0.2)})`);
    g2.addColorStop(1, `rgba(${secondaryRgb},0)`);
    ctx.fillStyle = g2;
    ctx.fillRect(ox, oy, ow, oh);
    return;
  }

  if (mood === "paper") {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#faf9ff");
    bg.addColorStop(0.52, baseHex);
    bg.addColorStop(1, mixHex(baseHex, "#e2dff5", 0.45));
    ctx.fillStyle = bg;
    ctx.fillRect(ox, oy, ow, oh);

    const sx = W * (0.22 + Math.sin(t * 0.18) * 0.05);
    const sy = H * 0.18;
    const sr = Math.max(W, H) * 0.72;
    const sheen = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
    sheen.addColorStop(0, "rgba(255,255,255,0.45)");
    sheen.addColorStop(0.65, "rgba(255,255,255,0.1)");
    sheen.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(ox, oy, ow, oh);
    return;
  }

  // "accent": sculptural studio center keylight falling off toward rich corners
  const rAcc = Math.max(W, H) * 0.85;
  const cx = W * (0.5 + Math.sin(t * 0.2) * 0.05);
  const cy = H * (0.44 + Math.cos(t * 0.16) * 0.04);
  const ag = ctx.createRadialGradient(cx, cy, 0, cx, cy, rAcc);
  ag.addColorStop(0, mixHex(baseHex, "#ffffff", 0.14));
  ag.addColorStop(0.48, baseHex);
  ag.addColorStop(1, mixHex(baseHex, "#05060f", 0.34));
  ctx.fillStyle = ag;
  ctx.fillRect(ox, oy, ow, oh);
}

// ---------- Real-Time Audio + Beat Pulse Analyzer (dt-Normalized) ----------

export interface KiroAudioFrame {
  t: number;
  dt: number;
  bpm: number;
  bp: number;
  beatIdx: number;
  barIdx: number;
  beatInBar: number;
  beatPhase: number;
  beatPulse: number;
  snarePulse: number;
  hit: number;
  bass: number;
  mid: number;
  treble: number;
  rms: number;
  spec: Float32Array;
  specPeaks: Float32Array;
  wave: Float32Array;
  songTitle: string;
  songArtist: string;
  shortTag: string;
  duration: number;
  musicTime: number;
  lyricTime: number;
  isPlaying: boolean;
}

const sharedSpec = new Float32Array(48);
const sharedSpecPeaks = new Float32Array(48);
const sharedWave = new Float32Array(160);
let prevAudioBass = 0;
let prevAudioMid = 0;
let liveBeatEnergy = 0;
let liveSnareEnergy = 0;
let lastAudioClockSec = -1;

export function analyzeKiroAudio(effectCtx: EffectContext, bpm = 120): KiroAudioFrame {
  const { data, time, musicTime, refs } = effectCtx;
  const safeBpm = clamp(Number.isFinite(bpm) ? bpm : 120, 60, 200);
  const bp = 60 / safeBpm;
  const t = Number.isFinite(time) ? time * 0.001 : 0;

  // Compute safe delta-time so smoothing & decay feel identical across 60Hz/120Hz/144Hz monitors
  const rawDt = lastAudioClockSec >= 0 ? t - lastAudioClockSec : 1 / 60;
  const dt = rawDt > 0 && rawDt < 0.25 ? clamp(rawDt, 1 / 240, 1 / 15) : 1 / 60;
  lastAudioClockSec = t;

  let rawBass = 0;
  let rawMid = 0;
  let rawTreble = 0;
  let rawSum = 0;
  const len = data?.length ?? 0;

  if (len > 0) {
    const bEnd = Math.max(1, Math.min(len, 10));
    const mStart = bEnd;
    const mEnd = Math.max(mStart + 1, Math.min(len, Math.floor(len * 0.45)));
    for (let i = 0; i < len; i++) {
      const v = (data[i] || 0) / 255;
      rawSum += v * v;
      if (i < bEnd) rawBass += v;
      else if (i < mEnd) rawMid += v;
      else rawTreble += v;
    }
    rawBass /= bEnd;
    rawMid /= Math.max(1, mEnd - mStart);
    rawTreble /= Math.max(1, len - mEnd);
  }

  const rmsRaw = len > 0 ? Math.sqrt(rawSum / len) : 0;
  const hasLiveSignal = rmsRaw > 0.015;

  // Frame-rate independent onset flux: combines envelope-relative rise (invariant across 60/120/144Hz)
  // with sharp single-frame step flux so kick/snare transients punch identically on any refresh rate.
  const prevSmoothBass = refs.smoothBass.current || 0;
  const prevSmoothSnare =
    (refs.smoothMid.current || 0) * 0.6 + (refs.smoothTreble.current || 0) * 0.4;
  const rawSnare = rawMid * 0.6 + rawTreble * 0.4;
  const bassFlux = Math.max(0, rawBass - prevAudioBass, (rawBass - prevSmoothBass) * 0.85);
  const snareFlux = Math.max(0, rawSnare - prevAudioMid, (rawSnare - prevSmoothSnare) * 0.85);
  prevAudioBass = rawBass;
  prevAudioMid = rawSnare;

  // Frame-rate independent smooth audio bands onto shared refs
  const kBass = dtSmoothFactor(0.76, dt);
  const kMid = dtSmoothFactor(0.8, dt);
  const kTreble = dtSmoothFactor(0.84, dt);
  refs.smoothBass.current = prevSmoothBass * kBass + rawBass * (1 - kBass);
  refs.smoothMid.current = (refs.smoothMid.current || 0) * kMid + rawMid * (1 - kMid);
  refs.smoothTreble.current =
    (refs.smoothTreble.current || 0) * kTreble + rawTreble * (1 - kTreble);

  const beatDecay = dtSmoothFactor(0.84, dt);
  const snareDecay = dtSmoothFactor(0.82, dt);
  liveBeatEnergy = Math.max(
    liveBeatEnergy * beatDecay,
    bassFlux > 0.075 ? clamp(bassFlux * 4.5) : 0
  );
  liveSnareEnergy = Math.max(
    liveSnareEnergy * snareDecay,
    snareFlux > 0.055 ? clamp(snareFlux * 5.2) : 0
  );

  let songTitle = "KIRO MOTION";
  let songArtist = "CANTO STUDIO";
  let duration = 180;
  let isPlaying = false;
  try {
    const storeState = useAudioStore.getState();
    if (storeState.currentSong?.title) {
      songTitle = storeState.currentSong.title;
    }
    if (storeState.currentSong?.artist) {
      songArtist = storeState.currentSong.artist;
    }
    if (Number.isFinite(storeState.duration) && storeState.duration > 0) {
      duration = storeState.duration;
    }
    isPlaying = Boolean(storeState.isPlaying);
  } catch {
    // Store unavailable in isolated unit test
  }

  // Exact song timestamp for lyrics & progress bar (stays parked accurately when paused)
  const lyricTime = Number.isFinite(musicTime) && musicTime > 0 ? musicTime : 0;

  // Beat grid clock: follows song timeline while playing; gently idles on wall-clock `t`
  // when paused so beats/shake/chromatic aberration never freeze stuck at peak flash.
  const gridTime = isPlaying && lyricTime > 0.01 ? lyricTime : t;
  const beatFloat = gridTime / bp;
  const beatIdx = Math.max(0, Math.floor(beatFloat));
  const beatPhase = ((beatFloat % 1) + 1) % 1;
  const barIdx = Math.floor(beatIdx / 4);
  const beatInBar = beatIdx % 4;

  const gridBeatPulse = Math.exp(-beatPhase * bp * 7.5);
  const gridSnarePulse = beatInBar === 1 || beatInBar === 3 ? Math.exp(-beatPhase * bp * 8.5) : 0;

  const beatPulse = hasLiveSignal
    ? clamp(Math.max(liveBeatEnergy, gridBeatPulse * (0.35 + refs.smoothBass.current * 0.9)))
    : gridBeatPulse * (isPlaying ? 0.85 : 0.48);
  const snarePulse = hasLiveSignal
    ? clamp(Math.max(liveSnareEnergy, gridSnarePulse * (0.3 + refs.smoothMid.current * 0.9)))
    : gridSnarePulse * (isPlaying ? 0.75 : 0.36);
  const hit = clamp(Math.max(beatPulse, snarePulse * 0.92));

  // Populate 48-band spectrum + smooth falling peak-hold caps
  const kSpec = dtSmoothFactor(0.55, dt);
  const peakFall = 0.52 * dt;
  for (let i = 0; i < 48; i++) {
    let val: number;
    if (hasLiveSignal && len > 0) {
      const idx = Math.min(len - 1, Math.floor((i / 48) * (len * 0.8)));
      val = sharedSpec[i] * kSpec + ((data[idx] || 0) / 255) * (1 - kSpec);
    } else {
      val = clamp(
        (0.18 + 0.32 * beatPulse) *
          Math.pow(1 - i / 56, 1.3) *
          (0.6 + 0.4 * Math.sin(t * 5.2 + i * 0.45))
      );
    }
    sharedSpec[i] = val;
    sharedSpecPeaks[i] =
      val >= sharedSpecPeaks[i] ? val : Math.max(val, sharedSpecPeaks[i] - peakFall);
  }

  const waveAmp = hasLiveSignal ? 0.25 + rmsRaw * 1.1 : 0.2 + beatPulse * 0.55;
  for (let i = 0; i < 160; i++) {
    const u = i / 159;
    const bin = Math.min(47, Math.floor(u * 48));
    const harmonic =
      Math.sin(u * Math.PI * 6 + t * 8.5) * 0.5 +
      Math.sin(u * Math.PI * 15 - t * 13.0) * 0.3 +
      Math.cos(u * Math.PI * 29 + t * 19.0) * 0.2;
    sharedWave[i] = harmonic * (waveAmp * 0.55 + sharedSpec[bin] * 0.65);
  }

  const cleaned = songTitle.replace(/[(（【[].*?[)）】\]]/g, "").trim() || "KIRO";
  const shortTag = cleaned.length > 10 ? cleaned.slice(0, 10) : cleaned;

  return {
    t,
    dt,
    bpm: safeBpm,
    bp,
    beatIdx,
    barIdx,
    beatInBar,
    beatPhase,
    beatPulse,
    snarePulse,
    hit,
    bass: hasLiveSignal ? refs.smoothBass.current : 0.18 + beatPulse * 0.45,
    mid: hasLiveSignal ? refs.smoothMid.current : 0.16 + snarePulse * 0.4,
    treble: hasLiveSignal ? refs.smoothTreble.current : 0.15 + Math.abs(Math.sin(t * 3.1)) * 0.25,
    rms: hasLiveSignal ? rmsRaw : 0.22 + beatPulse * 0.35,
    spec: sharedSpec,
    specPeaks: sharedSpecPeaks,
    wave: sharedWave,
    songTitle,
    songArtist,
    shortTag,
    duration,
    musicTime: gridTime,
    lyricTime,
    isPlaying,
  };
}

// ---------- Typography, Caching & Layout Helpers ----------

export const fontDisplay = (weight: number, size: number): string =>
  `${weight} ${Math.max(8, Math.round(size))}px "Space Grotesk", "Inter", "PingFang SC", "Microsoft YaHei", sans-serif`;

export const fontMono = (size: number, weight = 500): string =>
  `${weight} ${Math.max(8, Math.round(size))}px "JetBrains Mono", "Space Mono", "Consolas", monospace`;

export const fontCJK = (weight: number, size: number): string =>
  `${weight} ${Math.max(8, Math.round(size))}px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif`;

const textWidthCache = new Map<string, number>();

export function measureCachedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: string
): number {
  const key = `${font}\0${text}`;
  const cached = textWidthCache.get(key);
  if (cached !== undefined) return cached;
  const prevFont = ctx.font;
  if (prevFont !== font) ctx.font = font;
  const w = ctx.measureText(text).width;
  if (prevFont && prevFont !== font) ctx.font = prevFont;
  if (textWidthCache.size > 2048) {
    textWidthCache.clear();
  }
  textWidthCache.set(key, w);
  return w;
}

const ASCII_GLITCH = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#/%<>*+=";
const CJK_GLITCH = "数据模型声浪律动光谱星海全息信号共振执行节拍";

export function decodeGlitchText(str: string, u: number, nowSec: number, seed = 0): string {
  const chars = Array.from(str);
  const n = chars.length;
  const k = Math.floor(clamp(u) * n);
  let out = "";
  const tick = Math.floor(nowSec * 30);
  for (let i = 0; i < n; i++) {
    const ch = chars[i];
    if (ch === " ") {
      out += " ";
      continue;
    }
    if (i < k) {
      out += ch;
    } else if (i < k + 5 && u > 0) {
      const hh = hash(i * 31 + seed + tick);
      out +=
        ch.charCodeAt(0) > 0x2e80
          ? CJK_GLITCH[Math.floor(hh * CJK_GLITCH.length)]
          : ASCII_GLITCH[Math.floor(hh * ASCII_GLITCH.length)];
    }
  }
  return out;
}

export function drawDecodeLabel(
  ctx: CanvasRenderingContext2D,
  str: string,
  px: number,
  py: number,
  u: number,
  nowSec: number,
  col: string,
  size = 15,
  align: CanvasTextAlign = "left",
  seed = 0
): void {
  if (u <= 0) return;
  ctx.save();
  ctx.font = fontMono(size);
  ctx.fillStyle = col;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(u >= 1 ? str : decodeGlitchText(str, u, nowSec, seed), px, py);
  ctx.restore();
}

export interface WordOptions {
  align?: CanvasTextAlign;
  track?: number;
  stroke?: boolean;
  lw?: number;
  col?: string | CanvasGradient;
  reveal?: ((idx: number) => number) | null;
  scale?: number;
  dy?: ((idx: number) => number) | null;
}

export function measureWordChars(
  ctx: CanvasRenderingContext2D,
  str: string,
  font: string,
  track: number
): { chars: string[]; ws: number[]; total: number } {
  const chars = Array.from(str);
  const ws = new Array<number>(chars.length);
  let sum = 0;
  for (let i = 0; i < chars.length; i++) {
    const w = measureCachedText(ctx, chars[i], font);
    ws[i] = w;
    sum += w;
  }
  const total = sum + track * Math.max(0, chars.length - 1);
  return { chars, ws, total };
}

export function drawWord(
  ctx: CanvasRenderingContext2D,
  str: string,
  px: number,
  cy: number,
  font: string,
  size: number,
  opts: WordOptions = {}
): { x: number; w: number }[] {
  const {
    align = "center",
    track = 0,
    stroke = false,
    lw = 3,
    col = KIRO_WHITE,
    reveal = null,
    scale = 1,
    dy = null,
  } = opts;
  const { chars, ws, total } = measureWordChars(ctx, str, font, track);
  let sx0 = align === "center" ? px - total / 2 : align === "right" ? px - total : px;
  const base = cy + size * 0.36;

  ctx.save();
  if (scale !== 1) {
    ctx.translate(px, cy);
    ctx.scale(scale, scale);
    ctx.translate(-px, -cy);
  }
  ctx.font = font;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  if (stroke) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
  } else {
    ctx.fillStyle = col;
  }

  const pos: { x: number; w: number }[] = new Array(chars.length);

  // Fast single-call path when no per-character reveal, dy, or extra tracking is active
  if (!reveal && !dy && Math.abs(track) < 0.01) {
    let cur = sx0;
    for (let i = 0; i < chars.length; i++) {
      pos[i] = { x: cur, w: ws[i] };
      cur += ws[i];
    }
    if (stroke) ctx.strokeText(str, sx0, base);
    else ctx.fillText(str, sx0, base);
    ctx.restore();
    return pos;
  }

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const u = reveal ? reveal(i) : 1;
    pos[i] = { x: sx0, w: ws[i] };
    if (u > 0) {
      const yy = dy ? dy(i) : 0;
      if (u < 1) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(sx0 - 20, cy - size * 0.65, ws[i] + 40, size * 1.3);
        ctx.clip();
        const ty = base + yy + (1 - u) * size * 1.15;
        if (stroke) ctx.strokeText(ch, sx0, ty);
        else ctx.fillText(ch, sx0, ty);
        ctx.restore();
      } else {
        if (stroke) ctx.strokeText(ch, sx0, base + yy);
        else ctx.fillText(ch, sx0, base + yy);
      }
    }
    sx0 += ws[i] + track;
  }
  ctx.restore();
  return pos;
}

/**
 * High-performance 3D extruded typography: measures glyph metrics ONCE instead of
 * per-extrusion-layer, cutting drawExtrudedWord overhead by >90%.
 */
export function drawExtrudedWord(
  ctx: CanvasRenderingContext2D,
  str: string,
  px: number,
  py: number,
  font: string,
  size: number,
  depth: number,
  ang: number,
  front: string,
  backCol: string,
  midCol: string,
  track = 10,
  scale = 1
): void {
  const steps = Math.max(1, Math.min(20, Math.round(depth)));
  const { chars, ws, total } = measureWordChars(ctx, str, font, track);
  const startX = px - total / 2;
  const base = py + size * 0.36;
  const cosA = Math.cos(ang) * 2.2 * scale;
  const sinA = Math.sin(ang) * 2.2 * scale;

  // Precompute character offsets once
  const charX = new Float32Array(chars.length);
  let cur = startX;
  for (let i = 0; i < chars.length; i++) {
    charX[i] = cur;
    cur += ws[i] + track;
  }

  ctx.save();
  if (scale !== 1) {
    ctx.translate(px, py);
    ctx.scale(scale, scale);
    ctx.translate(-px, -py);
  }
  ctx.font = font;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  const invScale = scale !== 0 ? 1 / scale : 1;
  const dxStep = cosA * invScale;
  const dyStep = sinA * invScale;
  const useSingle = Math.abs(track) < 0.01;

  for (let k = steps; k >= 1; k--) {
    ctx.fillStyle = mixHex(backCol, midCol, 1 - k / steps);
    const ox = dxStep * k;
    const oy = dyStep * k;
    if (useSingle) {
      ctx.fillText(str, startX + ox, base + oy);
    } else {
      for (let i = 0; i < chars.length; i++) {
        ctx.fillText(chars[i], charX[i] + ox, base + oy);
      }
    }
  }

  ctx.fillStyle = front;
  if (useSingle) {
    ctx.fillText(str, startX, base);
  } else {
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], charX[i], base);
    }
  }
  ctx.restore();
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

// ---------- Geometric & Spirograph Primitives (Precomputed LUT) ----------

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}

export function rosetteMetrics(R: number, r: number): { period: number; k: number } {
  return { period: (2 * Math.PI * r) / gcd(R, r), k: (R - r) / r };
}

const ROSETTE_STEPS = 420;
const rosetteTableCache = new Map<string, Float32Array>();

function getRosetteUnitPoints(R: number, r: number, d: number): Float32Array {
  const key = `${R}_${r}_${d}`;
  const cached = rosetteTableCache.get(key);
  if (cached) return cached;
  const { period, k } = rosetteMetrics(R, r);
  const invNorm = 1 / Math.max(0.001, R - r + d);
  const pts = new Float32Array((ROSETTE_STEPS + 1) * 2);
  for (let i = 0; i <= ROSETTE_STEPS; i++) {
    const th = (i / ROSETTE_STEPS) * period;
    pts[i * 2] = ((R - r) * Math.cos(th) + d * Math.cos(k * th)) * invNorm;
    pts[i * 2 + 1] = ((R - r) * Math.sin(th) - d * Math.sin(k * th)) * invNorm;
  }
  if (rosetteTableCache.size > 64) rosetteTableCache.clear();
  rosetteTableCache.set(key, pts);
  return pts;
}

export function drawRosette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  R: number,
  r: number,
  d: number,
  scale: number,
  rot: number,
  prog: number,
  col: string,
  lw: number,
  alpha = 1
): void {
  const n = Math.floor(ROSETTE_STEPS * clamp(prog));
  if (n < 2 || scale <= 0.5 || alpha <= 0.005) return;
  const pts = getRosetteUnitPoints(R, r, d);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(pts[0] * scale, pts[1] * scale);
  for (let i = 1; i <= n; i++) {
    ctx.lineTo(pts[i * 2] * scale, pts[i * 2 + 1] * scale);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawSpiroRig(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  R: number,
  r: number,
  d: number,
  scale: number,
  rot: number,
  prog: number,
  col: string,
  alpha = 1
): void {
  if (prog <= 0.005 || prog >= 0.995 || alpha <= 0) return;
  const { period, k } = rosetteMetrics(R, r);
  const s = scale / (R - r + d);
  const th = prog * period;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, R * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  const cX = (R - r) * Math.cos(th) * s;
  const cY = (R - r) * Math.sin(th) * s;
  const pX = ((R - r) * Math.cos(th) + d * Math.cos(k * th)) * s;
  const pY = ((R - r) * Math.sin(th) - d * Math.sin(k * th)) * s;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(cX, cY, r * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(cX, cY);
  ctx.lineTo(pX, pY);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cX, cY, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(pX, pY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(pX, pY, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(-rot);
  ctx.font = fontMono(12);
  const rpX = pX * Math.cos(rot) - pY * Math.sin(rot);
  const rpY = pX * Math.sin(rot) + pY * Math.cos(rot);
  ctx.fillText(
    `θ ${((th * 57.3) % 360).toFixed(1)}°  ${rpX.toFixed(0)},${rpY.toFixed(0)}`,
    rpX + 18,
    rpY - 10
  );
  ctx.restore();
}

export function drawCircularText(
  ctx: CanvasRenderingContext2D,
  str: string,
  cx: number,
  cy: number,
  rad: number,
  a0: number,
  font: string,
  col: string,
  alpha = 1
): void {
  if (rad < 16 || alpha <= 0.025) return;
  const unit = Math.max(8, measureCachedText(ctx, str, font));
  const circ = 2 * Math.PI * rad;
  const baseChars = Array.from(str);
  if (baseChars.length === 0) return;

  const maxRepsByGlyphCap = Math.max(1, Math.floor(84 / baseChars.length));
  const reps = clamp(Math.floor(circ / unit), 1, Math.min(12, maxRepsByGlyphCap));
  const charWidths = new Float32Array(baseChars.length);
  let unitSum = 0;
  for (let i = 0; i < baseChars.length; i++) {
    const w = measureCachedText(ctx, baseChars[i], font);
    charWidths[i] = w;
    unitSum += w;
  }
  const totalWidth = Math.max(1, unitSum * reps);
  const spread = circ / totalWidth;

  ctx.save();
  ctx.font = font;
  ctx.fillStyle = col;
  ctx.globalAlpha = alpha;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  let a = a0;
  const invRad = 1 / rad;
  for (let rep = 0; rep < reps; rep++) {
    for (let i = 0; i < baseChars.length; i++) {
      const cw = charWidths[i];
      const halfStep = cw * spread * 0.5 * invRad;
      a += halfStep;
      const ch = baseChars[i];
      if (ch !== " ") {
        ctx.save();
        ctx.translate(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillText(ch, -cw * 0.5, 0);
        ctx.restore();
      }
      a += halfStep;
    }
  }
  ctx.restore();
}

export function drawTicks(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  n: number,
  len: number,
  rot: number,
  col: string,
  alpha = 1,
  lw = 1.2,
  every = 5
): void {
  if (r <= 1 || alpha <= 0.01) return;
  ctx.save();
  ctx.strokeStyle = col;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = lw;
  ctx.beginPath();
  const step = (Math.PI * 2) / n;
  for (let i = 0; i < n; i++) {
    const a = rot + i * step;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const l = i % every === 0 ? len * 2 : len;
    ctx.moveTo(cx + ca * r, cy + sa * r);
    ctx.lineTo(cx + ca * (r + l), cy + sa * (r + l));
  }
  ctx.stroke();
  ctx.restore();
}

/** Single-path native dashed ring (replaces 24-42 individual arc draw calls). */
export function drawDashedRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  rot: number,
  col: string,
  alpha: number,
  lw = 1.2,
  seg = 24,
  fill = 0.55
): void {
  if (r <= 1 || alpha <= 0.01) return;
  const segLen = (Math.PI * 2 * r) / Math.max(1, seg);
  const dash = Math.max(1, segLen * clamp(fill, 0.05, 0.95));
  const gap = Math.max(1, segLen - dash);
  ctx.save();
  ctx.strokeStyle = col;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = lw;
  ctx.setLineDash([dash, gap]);
  ctx.beginPath();
  ctx.arc(cx, cy, r, rot, rot + Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawMarkSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  t: number,
  col: string,
  u = 1,
  opts: { disc?: string | null; spin?: number; label?: string } = {}
): void {
  const { disc = null, spin = 0, label = "KIRO • " } = opts;
  if (r < 4 || u <= 0) return;
  ctx.save();
  if (disc) {
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.04, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = Math.max(1.5, r * 0.035);
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * oE(u));
  ctx.stroke();
  ctx.lineWidth = Math.max(1, r * 0.014);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.66, Math.PI / 2, Math.PI / 2 + 2 * Math.PI * oE(clamp(u * 1.3 - 0.2)));
  ctx.stroke();
  if (u > 0.2 && r >= 22) {
    const quantizedSize = Math.max(8, Math.round((r * 0.13) / 2) * 2);
    drawCircularText(
      ctx,
      label,
      cx,
      cy,
      r * 0.83,
      t * 0.6 + spin,
      fontMono(quantizedSize),
      col,
      clamp((u - 0.2) * 2)
    );
  }
  for (let i = 0; i < 8; i++) {
    const ui = oB(clamp(u * 1.6 - i * 0.07));
    if (ui <= 0) continue;
    const a = (i * Math.PI) / 4 + t * 0.35 + spin;
    const len = (i % 2 ? 0.36 : 0.5) * r * ui;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(
      len * 0.55,
      0,
      Math.max(0.5, len * 0.5),
      Math.max(0.5, r * 0.055 * (i % 2 ? 0.8 : 1.2)),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(1, r * 0.07 * oE(u)), 0, Math.PI * 2);
  ctx.fill();
  const oa = t * 2.2 + spin;
  ctx.beginPath();
  ctx.arc(
    cx + Math.cos(oa) * r,
    cy + Math.sin(oa) * r,
    Math.max(1, r * 0.045 * oE(u)),
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();
}

export function drawBrackets(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  L: number,
  col: string,
  alpha = 1,
  lw = 2
): void {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(bx + L, by);
  ctx.lineTo(bx, by);
  ctx.lineTo(bx, by + L);
  ctx.moveTo(bx + bw - L, by);
  ctx.lineTo(bx + bw, by);
  ctx.lineTo(bx + bw, by + L);
  ctx.moveTo(bx + L, by + bh);
  ctx.lineTo(bx, by + bh);
  ctx.lineTo(bx, by + bh - L);
  ctx.moveTo(bx + bw - L, by + bh);
  ctx.lineTo(bx + bw, by + bh);
  ctx.lineTo(bx + bw, by + bh - L);
  ctx.stroke();
  ctx.restore();
}

export function drawMeasure(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
  col: string,
  txt: string,
  alpha = 1
): void {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.moveTo(x1, y - 6);
  ctx.lineTo(x1, y + 6);
  ctx.moveTo(x2, y - 6);
  ctx.lineTo(x2, y + 6);
  ctx.stroke();
  ctx.font = fontMono(11);
  ctx.textAlign = "center";
  ctx.fillText(txt, (x1 + x2) / 2, y - 8);
  ctx.restore();
}

export function drawGrid(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  step: number,
  col: string,
  alpha: number,
  off = 0
): void {
  const safeStep = Math.max(12, step);
  ctx.save();
  ctx.strokeStyle = col;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const o = ((off % safeStep) + safeStep) % safeStep;
  for (let i = -safeStep + o; i <= W; i += safeStep) {
    ctx.moveTo(i + 0.5, 0);
    ctx.lineTo(i + 0.5, H);
  }
  for (let j = 0; j <= H; j += safeStep) {
    ctx.moveTo(0, j + 0.5);
    ctx.lineTo(W, j + 0.5);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawWedge(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  tint = "160,154,240"
): void {
  const g = ctx.createLinearGradient(W, 0, W * 0.45, H);
  g.addColorStop(0, `rgba(${tint},0.92)`);
  g.addColorStop(1, "rgba(241,240,250,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(W * 0.52, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, H);
  ctx.lineTo(W * 0.78, H);
  ctx.closePath();
  ctx.fill();
}

/** 3-bucket batched plexus network (3 stroke calls instead of O(N²) individual strokes). */
export function drawPlexus(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  maxd: number,
  col: string,
  alpha: number
): void {
  const n = pts.length;
  if (n < 2 || alpha <= 0.01 || maxd <= 0) return;
  const maxdSq = maxd * maxd;
  const b1 = maxdSq * 0.16; // close (high opacity)
  const b2 = maxdSq * 0.52; // medium

  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 0.85;

  // Bucket 0: strong close links; Bucket 1: mid links; Bucket 2: distant gossamer links
  const buckets: [number, number, number, number][][] = [[], [], []];
  for (let i = 0; i < n; i++) {
    const x1 = pts[i][0];
    const y1 = pts[i][1];
    for (let j = i + 1; j < n; j++) {
      const x2 = pts[j][0];
      const y2 = pts[j][1];
      const dx = x1 - x2;
      const dy = y1 - y2;
      const dSq = dx * dx + dy * dy;
      if (dSq < maxdSq) {
        const bi = dSq < b1 ? 0 : dSq < b2 ? 1 : 2;
        buckets[bi].push([x1, y1, x2, y2]);
      }
    }
  }

  const bucketAlphas = [alpha * 0.82, alpha * 0.46, alpha * 0.2];
  for (let b = 0; b < 3; b++) {
    const segs = buckets[b];
    if (segs.length === 0) continue;
    ctx.globalAlpha = bucketAlphas[b];
    ctx.beginPath();
    for (let k = 0; k < segs.length; k++) {
      const s = segs[k];
      ctx.moveTo(s[0], s[1]);
      ctx.lineTo(s[2], s[3]);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function drawShutterTransition(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  lt: number,
  col: string
): void {
  if (lt < 0 || lt > 0.24) return;
  ctx.save();
  ctx.fillStyle = col;
  const bh = H / 7;
  for (let i = 0; i < 7; i++) {
    const u = oE(clamp((lt - i * 0.014) / 0.16));
    const x0 = lerp(0, W * 1.05, u);
    const w = W * (1 - u);
    ctx.fillRect(i % 2 ? x0 : W - x0 - w, i * bh, w, bh + 1.5);
  }
  ctx.restore();
}

/** Fast cached additive 4-point specular anamorphic lens glint sprite. */
export function drawStarGlint(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  radius: number,
  rot = 0,
  alpha = 1
): void {
  if (radius < 2 || alpha <= 0.01) return;
  const sprite = getGlintSprite();
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = clamp(alpha);
  ctx.translate(px, py);
  if (rot !== 0) ctx.rotate(rot);
  if (sprite) {
    ctx.drawImage(sprite, -radius, -radius, radius * 2, radius * 2);
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- 3D & 4D Math + Polyhedra ----------

export type Vec3 = [number, number, number];
export type Vec4 = [number, number, number, number];

export const rotY = (p: Vec3, a: number): Vec3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
};

export const rotX = (p: Vec3, a: number): Vec3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
};

export const rotZ = (p: Vec3, a: number): Vec3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];
};

export const proj3D = (p: Vec3, f: number, ox: number, oy: number): [number, number] => {
  const z = Math.max(10, p[2]);
  return [ox + (f * p[0]) / z, oy + (f * p[1]) / z];
};

export const ICO: { v: Vec3[]; e: [number, number][] } = (() => {
  const phi = (1 + Math.sqrt(5)) / 2;
  const v: Vec3[] = [];
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      v.push([0, a, b * phi], [a, b * phi, 0], [b * phi, 0, a]);
    }
  }
  const e: [number, number][] = [];
  for (let i = 0; i < v.length; i++) {
    for (let j = i + 1; j < v.length; j++) {
      const d = Math.hypot(v[i][0] - v[j][0], v[i][1] - v[j][1], v[i][2] - v[j][2]);
      if (Math.abs(d - 2) < 0.01) e.push([i, j]);
    }
  }
  return { v, e };
})();

export const OCT: { v: Vec3[]; e: [number, number][] } = (() => {
  const v: Vec3[] = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  const e: [number, number][] = [];
  for (let i = 0; i < 6; i++) {
    for (let j = i + 1; j < 6; j++) {
      if (Math.floor(i / 2) !== Math.floor(j / 2)) e.push([i, j]);
    }
  }
  return { v, e };
})();

export const TESS: { v: Vec4[]; e: [number, number][] } = (() => {
  const v: Vec4[] = [];
  for (let i = 0; i < 16; i++) {
    v.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
  }
  const e: [number, number][] = [];
  for (let i = 0; i < 16; i++) {
    for (let j = i + 1; j < 16; j++) {
      const d = i ^ j;
      if ((d & (d - 1)) === 0) e.push([i, j]);
    }
  }
  return { v, e };
})();

const CUBE_VERTS: Vec3[] = [
  [-1, -1, -1],
  [-1, -1, 1],
  [-1, 1, -1],
  [-1, 1, 1],
  [1, -1, -1],
  [1, -1, 1],
  [1, 1, -1],
  [1, 1, 1],
];

const CUBE_EDGES: [number, number][] = [
  [0, 1],
  [0, 2],
  [0, 4],
  [1, 3],
  [1, 5],
  [2, 3],
  [2, 6],
  [3, 7],
  [4, 5],
  [4, 6],
  [5, 7],
  [6, 7],
];

export function drawWirePoly(
  ctx: CanvasRenderingContext2D,
  projected: [number, number][],
  edges: [number, number][],
  col: string,
  lw: number,
  alpha: number
): void {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  for (let k = 0; k < edges.length; k++) {
    const [i, j] = edges[k];
    ctx.moveTo(projected[i][0], projected[i][1]);
    ctx.lineTo(projected[j][0], projected[j][1]);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawWireCube(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  ry: number,
  rx: number,
  col: string,
  alpha = 1
): void {
  const P: [number, number][] = CUBE_VERTS.map((p) => {
    const q = rotX(rotY(p, ry), rx);
    return proj3D([q[0] * s, q[1] * s, q[2] * s + s * 6], s * 6, cx, cy);
  });
  drawWirePoly(ctx, P, CUBE_EDGES, col, 1.2, alpha);
}

const HEART_LUT = (() => {
  const pts = new Float32Array(61 * 2);
  for (let i = 0; i <= 60; i++) {
    const u = (i / 60) * Math.PI * 2;
    const su = Math.sin(u);
    pts[i * 2] = su * su * su;
    pts[i * 2 + 1] =
      -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) / 16;
  }
  return pts;
})();

export function heartPt(u: number): [number, number] {
  const su = Math.sin(u);
  return [
    su * su * su,
    -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) / 16,
  ];
}

export function drawHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  col: string,
  fill = true
): void {
  if (s <= 0.5) return;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx + HEART_LUT[0] * s, cy + HEART_LUT[1] * s);
  for (let i = 1; i <= 60; i++) {
    ctx.lineTo(cx + HEART_LUT[i * 2] * s, cy + HEART_LUT[i * 2 + 1] * s);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = col;
    ctx.fill();
  } else {
    ctx.strokeStyle = col;
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- Shared AE Tech HUD Overlay ----------

export interface TechHudTarget {
  x: number;
  y: number;
  r: number;
}

/**
 * Compute comfortable top safe inset for corner HUD typography so the VisualizationView
 * top header controls never obscure key HUD labels while the pointer is active.
 */
export function getKiroHudTopInset(H: number, sc: number, compactFallback = 28): number {
  if (H < 520) return compactFallback * sc;
  return Math.max(88, Math.round(92 * sc));
}

let hudReticleX = 0;
let hudReticleY = 0;
let hudReticleR = 180;
let hudReticleInit = false;

export function drawKiroTechHUD(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  audio: KiroAudioFrame,
  fg: string,
  tgt: TechHudTarget | null,
  sceneLabel: string,
  dark: boolean,
  hudDetail = 1,
  showTopRuler = true,
  letterboxInset = 0
): void {
  if (hudDetail <= 0.05) return;
  const sc = clamp(Math.min(W / 1920, H / 1080), 0.55, 1.25);
  const m = 34 * sc;
  const lbPad = Math.max(0, letterboxInset);
  const topY = Math.max(getKiroHudTopInset(H, sc, 34), lbPad > 0 ? lbPad + 16 * sc : 0);
  const botM = lbPad > 0 ? lbPad + 18 * sc : m;
  const hd = clamp(hudDetail);
  const [fgR, fgG, fgB] = hexToRgb(fg);

  ctx.save();
  ctx.fillStyle = fg;
  ctx.strokeStyle = fg;

  // Top-left title & top-right timecode (respects top UI safe zone & letterbox)
  ctx.globalAlpha = 0.84 * hd;
  ctx.font = fontMono(14 * sc, 600);
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText(`KIRO // ${audio.shortTag.toUpperCase()}`, m, topY);

  const fr = Math.floor(audio.musicTime * 60);
  const mm2 = String(Math.floor(audio.musicTime / 60)).padStart(2, "0");
  const ss = String(Math.floor(audio.musicTime % 60)).padStart(2, "0");
  const ff = String(fr % 60).padStart(2, "0");
  ctx.textAlign = "right";
  ctx.fillText(`TC 00:${mm2}:${ss}:${ff}`, W - m, topY);

  ctx.font = fontMono(11 * sc);
  ctx.globalAlpha = 0.56 * hd;
  ctx.fillText(
    `RMS ${audio.rms.toFixed(3)}  /  BAR ${String(audio.barIdx + 1).padStart(2, "0")}.${audio.beatInBar + 1}`,
    W - m,
    topY + 20 * sc
  );

  // Bottom labels + 4-beat step sequencer (positioned cleanly above letterbox bars)
  ctx.font = fontMono(14 * sc, 600);
  ctx.globalAlpha = 0.84 * hd;
  ctx.textBaseline = "bottom";
  ctx.fillText(sceneLabel, W - m, H - botM);
  ctx.textAlign = "left";
  ctx.fillText(`${Math.round(audio.bpm)} BPM  —  4/4`, m, H - botM);
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 4; i++) {
    const bx = m + 190 * sc + i * 16 * sc;
    const by = H - botM - 12 * sc;
    ctx.strokeRect(bx, by, 9 * sc, 9 * sc);
    if (i === audio.beatInBar) ctx.fillRect(bx, by, 9 * sc, 9 * sc);
  }

  // Batched corner viewfinder brackets (single stroke call, framed inside active cinema aperture)
  ctx.lineWidth = 1.5;
  const L = 20 * sc;
  const mm = 20 * sc;
  const mmY = lbPad > 0 ? lbPad + 10 * sc : mm;
  ctx.beginPath();
  ctx.moveTo(mm + L, mmY);
  ctx.lineTo(mm, mmY);
  ctx.lineTo(mm, mmY + L);
  ctx.moveTo(W - mm - L, mmY);
  ctx.lineTo(W - mm, mmY);
  ctx.lineTo(W - mm, mmY + L);
  ctx.moveTo(mm + L, H - mmY);
  ctx.lineTo(mm, H - mmY);
  ctx.lineTo(mm, H - mmY - L);
  ctx.moveTo(W - mm - L, H - mmY);
  ctx.lineTo(W - mm, H - mmY);
  ctx.lineTo(W - mm, H - mmY - L);
  ctx.stroke();

  // 48-bar live spectrum with vertical gradient fade + luminous floating peak-hold caps (bottom-right)
  const barStep = 5.5 * sc;
  const barW = Math.max(2, 3.4 * sc);
  const sx0 = W - m - 48 * barStep;
  const sy0 = H - botM - 28 * sc;
  ctx.globalAlpha = 0.24 * hd;
  ctx.fillRect(sx0, sy0 + 1, 48 * barStep - 2 * sc, 1);

  const specTopY = sy0 - 44 * sc;
  const barGrad = ctx.createLinearGradient(0, specTopY, 0, sy0);
  barGrad.addColorStop(0, `rgba(${fgR},${fgG},${fgB},0.92)`);
  barGrad.addColorStop(1, `rgba(${fgR},${fgG},${fgB},0.22)`);
  ctx.fillStyle = barGrad;
  ctx.globalAlpha = hd;
  for (let i = 0; i < 48; i++) {
    const bh = (2 + audio.spec[i] * 38) * sc;
    ctx.fillRect(sx0 + i * barStep, sy0 - bh, barW, bh);
  }
  ctx.fillStyle = fg;
  ctx.globalAlpha = 0.92 * hd;
  for (let i = 0; i < 48; i++) {
    const pkH = (4 + audio.specPeaks[i] * 38) * sc;
    ctx.fillRect(sx0 + i * barStep, sy0 - pkH - 2 * sc, barW, Math.max(1.5, 1.8 * sc));
  }

  // Silky quadratic-smoothed live oscilloscope + translucent wash (bottom-left)
  const waveW = 240 * sc;
  const waveY = H - botM - 44 * sc;
  const traceWave = () => {
    ctx.beginPath();
    let prevX = m;
    let prevY = waveY + audio.wave[0] * 18 * sc;
    ctx.moveTo(prevX, prevY);
    for (let i = 2; i < 160; i += 2) {
      const px = m + (i / 159) * waveW;
      const py = waveY + audio.wave[i] * 18 * sc;
      const mx = (prevX + px) * 0.5;
      const my = (prevY + py) * 0.5;
      ctx.quadraticCurveTo(prevX, prevY, mx, my);
      prevX = px;
      prevY = py;
    }
    ctx.lineTo(m + waveW, waveY + audio.wave[159] * 18 * sc);
  };
  traceWave();
  ctx.save();
  ctx.lineTo(m + waveW, waveY);
  ctx.lineTo(m, waveY);
  ctx.closePath();
  ctx.globalAlpha = 0.12 * hd;
  ctx.fill();
  ctx.restore();

  ctx.globalAlpha = 0.78 * hd;
  ctx.lineWidth = 1.3;
  traceWave();
  ctx.stroke();
  ctx.globalAlpha = 0.28 * hd;
  ctx.fillRect(m, waveY, waveW, 1);

  if (hudDetail >= 0.7) {
    if (showTopRuler) {
      ctx.globalAlpha = 0.32;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const step = 22 * sc;
      const ro = (audio.t * 54) % step;
      for (let px = W * 0.2 - ro; px < W * 0.8; px += step) {
        const idx = Math.round((px + ro) / step);
        const l = idx % 5 === 0 ? 10 * sc : 5 * sc;
        ctx.moveTo(px, topY + 4 * sc);
        ctx.lineTo(px, topY + 4 * sc + l);
      }
      ctx.stroke();
    }

    // Whisper-soft hex data stream column (right margin)
    ctx.globalAlpha = 0.17;
    ctx.font = fontMono(10 * sc);
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    const rowStep = 20 * sc;
    const scroll = (audio.t * 36) % rowStep;
    const baseIdx = Math.floor((audio.t * 36) / rowStep);
    for (let i = 0; i < 10; i++) {
      const n = baseIdx + i;
      const hex = Math.floor(hash(n) * 0xffffff)
        .toString(16)
        .padStart(6, "0")
        .toUpperCase();
      ctx.fillText(
        `${hex}  ${String(n % 1000).padStart(3, "0")}`,
        W - m,
        H * 0.32 + i * rowStep - scroll
      );
    }

    // Per-bar delicate feathered scanlight ribbon + 1px hairline core
    const sp = ((audio.beatIdx % 4) + audio.beatPhase) / 4;
    const sy = sp * H;
    const ribHalf = 8 * sc;
    const ribG = ctx.createLinearGradient(0, sy - ribHalf, 0, sy + ribHalf);
    ribG.addColorStop(0, `rgba(${fgR},${fgG},${fgB},0)`);
    ribG.addColorStop(0.5, `rgba(${fgR},${fgG},${fgB},${dark ? 0.14 : 0.11})`);
    ribG.addColorStop(1, `rgba(${fgR},${fgG},${fgB},0)`);
    ctx.globalAlpha = 1;
    ctx.fillStyle = ribG;
    ctx.fillRect(0, sy - ribHalf, W, ribHalf * 2);
    ctx.fillStyle = fg;
    ctx.globalAlpha = dark ? 0.16 : 0.12;
    ctx.fillRect(0, sy, W, 1);
    ctx.textAlign = "left";
    ctx.font = fontMono(10 * sc);
    ctx.globalAlpha = 0.42;
    ctx.fillText(`SCAN ${sp.toFixed(2)}`, m, sy - 4);
  }
  ctx.restore();

  // Smooth damped beat-locking tracking reticle (glides gently between targets)
  if (tgt && hudDetail >= 0.5) {
    const dist = Math.hypot(tgt.x - hudReticleX, tgt.y - hudReticleY);
    if (!hudReticleInit || dist > Math.max(W, H) * 0.9) {
      hudReticleX = tgt.x;
      hudReticleY = tgt.y;
      hudReticleR = tgt.r;
      hudReticleInit = true;
    } else {
      const kRet = dtSmoothFactor(0.84, audio.dt);
      hudReticleX = hudReticleX * kRet + tgt.x * (1 - kRet);
      hudReticleY = hudReticleY * kRet + tgt.y * (1 - kRet);
      hudReticleR = hudReticleR * kRet + tgt.r * (1 - kRet);
    }

    const lock = oE(clamp(audio.beatPhase / 0.35));
    const r = hudReticleR * lerp(1.26, 1, lock);
    drawBrackets(
      ctx,
      hudReticleX - r,
      hudReticleY - r * 0.62,
      r * 2,
      r * 1.24,
      16 * sc,
      fg,
      0.46,
      1.2
    );
    drawDashedRing(
      ctx,
      hudReticleX + r + 22 * sc,
      hudReticleY - r * 0.62 - 8 * sc,
      8 * sc,
      audio.t * 3,
      fg,
      0.52,
      1.1,
      6
    );
    ctx.save();
    ctx.globalAlpha = 0.62;
    drawDecodeLabel(
      ctx,
      `TRK ${String(Math.round(hudReticleX)).padStart(4, "0")}.${String(Math.round(hudReticleY)).padStart(4, "0")}`,
      hudReticleX - r,
      hudReticleY - r * 0.62 - 10 * sc,
      1,
      audio.t,
      fg,
      11 * sc
    );
    drawDecodeLabel(
      ctx,
      lock > 0.92 ? "LOCK ●" : "ACQ ○",
      hudReticleX + r,
      hudReticleY + r * 0.62 + 18 * sc,
      1,
      audio.t,
      fg,
      11 * sc,
      "right"
    );
    ctx.restore();
  }
}

// ---------- High-Performance 2D Glitch & Post-Processing Pipeline ----------

export function applySliceShift(
  ctx: CanvasRenderingContext2D,
  snap: HTMLCanvasElement,
  W: number,
  H: number,
  amt: number,
  seed: number,
  n = 12,
  withDiffFlash = false
): void {
  if (amt <= 1 || W <= 0 || H <= 0) return;
  const r = createRng(seed);
  const sy = snap.height / H;
  const count = Math.min(10, Math.max(1, Math.round(n)));
  for (let i = 0; i < count; i++) {
    const y = r() * H;
    const hh = 5 + r() * (H * 0.06);
    const dx = (r() - 0.5) * amt;
    ctx.drawImage(snap, 0, y * sy, snap.width, Math.max(1, hh * sy), dx, y, W, hh);
    if (withDiffFlash && r() > 0.74) {
      ctx.save();
      ctx.globalCompositeOperation = "difference";
      ctx.fillStyle = KIRO_WHITE;
      ctx.globalAlpha = 0.78;
      ctx.fillRect(dx * 0.5, y, W, hh * 0.28);
      ctx.restore();
    }
  }
}

export interface KiroPostFXOptions {
  chromaPx?: number;
  zoomBlur?: number;
  shakePx?: number;
  zoomKick?: number;
  glitchSlices?: number;
  glitchAmt?: number;
  glitchDiff?: boolean;
  flash?: number;
  flashColor?: string;
  grain?: number;
  vignette?: number;
  bloomAlpha?: number;
  frameIdx?: number;
}

let cachedBloomBuf: HTMLCanvasElement | null = null;
let cachedChromaBuf: HTMLCanvasElement | null = null;
let cachedStageDownBuf: HTMLCanvasElement | null = null;

export function applyKiroPostFX(
  targetCtx: CanvasRenderingContext2D,
  stageCanvas: HTMLCanvasElement,
  W: number,
  H: number,
  opts: KiroPostFXOptions
): void {
  const {
    chromaPx = 1.5,
    zoomBlur = 0,
    shakePx = 0,
    zoomKick = 1,
    glitchSlices = 0,
    glitchAmt = 0,
    glitchDiff = false,
    flash = 0,
    flashColor = "#ffffff",
    grain = 0.06,
    vignette = 0.34,
    bloomAlpha = 0,
    frameIdx = 0,
  } = opts;

  // Smooth harmonic impact shake (cinematic damped camera tremor rather than jarring white-noise jump)
  const ft = frameIdx * (1 / 60);
  const clampedShake = Math.min(18, shakePx);
  const ox =
    clampedShake > 0.15
      ? (Math.sin(ft * 47.3) * 0.65 + Math.cos(ft * 83.1) * 0.35) * clampedShake
      : 0;
  const oy =
    clampedShake > 0.15
      ? (Math.cos(ft * 53.7) * 0.65 + Math.sin(ft * 71.9) * 0.35) * clampedShake
      : 0;

  // Guarantee full-bleed overscan so camera shake NEVER exposes stale edge trails
  const maxShakeAxis = Math.max(Math.abs(ox), Math.abs(oy));
  const minOverscan =
    maxShakeAxis > 0.1 ? 1 + (maxShakeAxis * 2 + 2) / Math.max(1, Math.min(W, H)) : 1;
  const effectiveZoom = Math.max(zoomKick, minOverscan);

  // Base image with camera shake + seamless overscan zoom kick
  targetCtx.save();
  targetCtx.translate(W / 2 + ox, H / 2 + oy);
  targetCtx.scale(effectiveZoom, effectiveZoom);
  targetCtx.drawImage(stageCanvas, -W / 2, -H / 2, W, H);

  // Radial zoom blur taps (fast 3-tap approximation)
  if (zoomBlur > 0.015) {
    targetCtx.globalCompositeOperation = "screen";
    const taps = 3;
    for (let i = 1; i <= taps; i++) {
      const f = i / taps;
      const sc = 1 + zoomBlur * f * 0.16;
      targetCtx.globalAlpha = (1 - f * 0.75) * 0.18 * clamp(zoomBlur * 2.2);
      targetCtx.save();
      targetCtx.scale(sc, sc);
      targetCtx.drawImage(stageCanvas, -W / 2, -H / 2, W, H);
      targetCtx.restore();
    }
    targetCtx.globalCompositeOperation = "source-over";
    targetCtx.globalAlpha = 1;
  }

  const doBloom = bloomAlpha > 0.02;
  const chromaAlpha = clamp((Math.min(12, chromaPx) - 2.2) / 22, 0, 0.28);
  const doChroma = chromaAlpha > 0.008;

  // Single shared downsampled stage copy feeds both bloom & chromatic aberration (cuts GPU blits in half)
  let sharedDown: HTMLCanvasElement | null = null;
  if (doBloom || doChroma) {
    const dw = Math.max(64, Math.min(480, Math.round(W * 0.35)));
    const dh = Math.max(36, Math.min(270, Math.round(H * 0.35)));
    const downOff = ensureOffscreen(cachedStageDownBuf, dw, dh);
    if (downOff) {
      cachedStageDownBuf = downOff.canvas;
      const dx = downOff.ctx;
      dx.setTransform(1, 0, 0, 1, 0, 0);
      dx.globalCompositeOperation = "source-over";
      dx.globalAlpha = 1;
      dx.drawImage(stageCanvas, 0, 0, dw, dh);
      sharedDown = downOff.canvas;
    }
  }

  // Soft downsampled highlight bloom (uses shared downsampled stage -> quarter-res glow)
  if (doBloom && sharedDown) {
    const bw = Math.max(32, Math.min(240, Math.round(W * 0.16)));
    const bh = Math.max(18, Math.min(135, Math.round(H * 0.16)));
    const bloomOff = ensureOffscreen(cachedBloomBuf, bw, bh);
    if (bloomOff) {
      cachedBloomBuf = bloomOff.canvas;
      const bx = bloomOff.ctx;
      bx.setTransform(1, 0, 0, 1, 0, 0);
      bx.globalCompositeOperation = "source-over";
      bx.globalAlpha = 1;
      bx.drawImage(sharedDown, 0, 0, bw, bh);
      // Dark-crush pass so only luminous highlights bloom cleanly
      bx.globalCompositeOperation = "multiply";
      bx.drawImage(bloomOff.canvas, 0, 0, bw, bh);
      bx.globalCompositeOperation = "source-over";

      targetCtx.save();
      targetCtx.globalCompositeOperation = "screen";
      targetCtx.globalAlpha = clamp(bloomAlpha * 0.85, 0, 0.38);
      targetCtx.drawImage(bloomOff.canvas, -W / 2, -H / 2, W, H);
      targetCtx.restore();
    }
  }

  // Smooth, pop-free Red / Cyan RGB chromatic aberration split on beat peaks (reuses sharedDown)
  if (doChroma && sharedDown) {
    const d = Math.min(12, chromaPx);
    const cw = sharedDown.width;
    const ch = sharedDown.height;
    const chromaOff = ensureOffscreen(cachedChromaBuf, cw, ch);
    if (chromaOff) {
      cachedChromaBuf = chromaOff.canvas;
      const cx2 = chromaOff.ctx;
      const tintComposite = (tintHex: string, dx: number) => {
        cx2.setTransform(1, 0, 0, 1, 0, 0);
        cx2.globalCompositeOperation = "source-over";
        cx2.globalAlpha = 1;
        cx2.drawImage(sharedDown!, 0, 0, cw, ch);
        cx2.globalCompositeOperation = "multiply";
        cx2.fillStyle = tintHex;
        cx2.fillRect(0, 0, cw, ch);
        cx2.globalCompositeOperation = "source-over";

        targetCtx.drawImage(chromaOff.canvas, -W / 2 + dx, -H / 2, W, H);
      };

      targetCtx.save();
      targetCtx.globalCompositeOperation = "screen";
      targetCtx.globalAlpha = chromaAlpha;
      tintComposite("#ff2442", d);
      tintComposite("#00e5ff", -d);
      targetCtx.restore();
    }
  }
  targetCtx.restore();

  // Glitch slice shift
  if (glitchSlices > 0 && glitchAmt > 2) {
    applySliceShift(
      targetCtx,
      stageCanvas,
      W,
      H,
      glitchAmt,
      19 + frameIdx * 7,
      Math.round(glitchSlices),
      glitchDiff
    );
  }

  // Crisp 1:1 tiled 35mm film grain via GPU CanvasPattern (safe drawImage fallback)
  if (grain > 0.005) {
    const gp = getGrainPattern(targetCtx, frameIdx);
    if (gp) {
      const gx = (frameIdx * 73) & 255;
      const gy = (frameIdx * 41) & 255;
      targetCtx.save();
      targetCtx.globalAlpha = clamp(grain * 0.72, 0, 0.14);
      targetCtx.translate(-gx, -gy);
      targetCtx.fillStyle = gp;
      targetCtx.fillRect(gx, gy, W, H);
      targetCtx.restore();
    } else {
      const gt = getGrainTile(frameIdx);
      if (gt) {
        targetCtx.save();
        targetCtx.globalAlpha = clamp(grain * 0.72, 0, 0.14);
        targetCtx.drawImage(gt, 0, 0, W, H);
        targetCtx.restore();
      }
    }
  }

  // Pre-baked radial vignette mask (zero per-frame radial gradient allocation)
  if (vignette > 0.01) {
    const vm = getVignetteMask();
    if (vm) {
      targetCtx.save();
      targetCtx.globalAlpha = clamp(vignette, 0, 0.85);
      targetCtx.drawImage(vm, 0, 0, W, H);
      targetCtx.restore();
    } else {
      const vg = targetCtx.createRadialGradient(
        W / 2,
        H / 2,
        Math.min(W, H) * 0.42,
        W / 2,
        H / 2,
        Math.max(W, H) * 0.78
      );
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, `rgba(0,0,0,${clamp(vignette, 0, 0.85)})`);
      targetCtx.fillStyle = vg;
      targetCtx.fillRect(0, 0, W, H);
    }
  }

  // Beat flash
  if (flash > 0.01) {
    targetCtx.save();
    targetCtx.fillStyle = flashColor;
    targetCtx.globalAlpha = clamp(flash, 0, 0.85);
    targetCtx.fillRect(0, 0, W, H);
    targetCtx.restore();
  }
}

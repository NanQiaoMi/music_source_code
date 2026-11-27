import type { EffectContext } from "./types";
import { useAudioStore } from "@/store/audioStore";

// ============================================================================
// KIRO Motion Studio — Shared Real-Time Visual Engine Core
// Migrated faithfully from kiro-motion-studio (2d-canvas, kjstar, baifu, mv, 3d-logo)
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

export const hash2 = (a: number, b = 0): number => {
  let h = Math.imul(a * 374761393 + b * 668265263, 1274126177);
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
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

// Value noise + FBM (seeded)
const NOISE_PERM = (() => {
  const p = new Uint8Array(512);
  const r = createRng(7);
  const base = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [base[i], base[j]] = [base[j], base[i]];
  }
  for (let i = 0; i < 512; i++) p[i] = base[i & 255];
  return p;
})();

const smoothFade = (t: number): number => t * t * (3 - 2 * t);

export function vnoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const h = (i: number, j: number) => NOISE_PERM[(NOISE_PERM[(xi + i) & 255] + yi + j) & 255] / 255;
  const u = smoothFade(xf);
  const v = smoothFade(yf);
  return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v;
}

export function fbm(x: number, y: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * vnoise(x * freq, y * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

/** Stop-motion frame index for 12fps boil contrasting with 60fps camera. */
export const sm = (t: number, fps = 12): number => Math.floor(t * Math.max(1, fps));

/** Deterministic stop-motion jitter [dx, dy, drot]. */
export function jit(id: number, t: number, amp = 3, fps = 12): [number, number, number] {
  const f = sm(t, fps);
  return [
    (hash2(id, f) - 0.5) * amp * 2,
    (hash2(id + 77, f) - 0.5) * amp * 2,
    (hash2(id + 131, f) - 0.5) * amp * 0.012,
  ];
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0");
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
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

// ---------- Safe Offscreen Canvas Pool ----------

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

/**
 * DPR-aware offscreen buffer that matches the active target canvas's device pixel scaling
 * so text, HUD hairlines, and vector strokes stay Retina-crisp while effects draw in CSS coords.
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
  const off = ensureOffscreen(existing, cssW * dpr, cssH * dpr);
  if (!off) return null;
  off.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  off.ctx.globalAlpha = 1;
  off.ctx.globalCompositeOperation = "source-over";
  return { canvas: off.canvas, ctx: off.ctx, dpr };
}

let cachedGrainTiles: HTMLCanvasElement[] | null = null;

export function getGrainTile(frameIdx: number): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (!cachedGrainTiles) {
    cachedGrainTiles = [];
    for (let g = 0; g < 4; g++) {
      const c = createOffscreenCanvas(320, 180);
      if (!c) return null;
      const x = c.getContext("2d");
      if (!x || typeof x.createImageData !== "function") return null;
      const id = x.createImageData(320, 180);
      const r = createRng(901 + g * 97);
      for (let i = 0; i < id.data.length; i += 4) {
        const v = Math.floor(r() * 255);
        id.data[i] = v;
        id.data[i + 1] = v;
        id.data[i + 2] = v;
        id.data[i + 3] = 255;
      }
      x.putImageData(id, 0, 0);
      cachedGrainTiles.push(c);
    }
  }
  return cachedGrainTiles[Math.abs(frameIdx) % cachedGrainTiles.length] ?? null;
}

// ---------- Real-Time Audio + Beat Pulse Analyzer ----------

export interface KiroAudioFrame {
  t: number;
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
const sharedWave = new Float32Array(160);
let prevAudioBass = 0;
let prevAudioMid = 0;
let liveBeatEnergy = 0;
let liveSnareEnergy = 0;

export function analyzeKiroAudio(effectCtx: EffectContext, bpm = 120): KiroAudioFrame {
  const { data, time, musicTime, refs } = effectCtx;
  const safeBpm = clamp(Number.isFinite(bpm) ? bpm : 120, 60, 200);
  const bp = 60 / safeBpm;
  const t = Number.isFinite(time) ? time * 0.001 : 0;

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

  // Smooth audio bands onto shared refs
  refs.smoothBass.current = (refs.smoothBass.current || 0) * 0.78 + rawBass * 0.22;
  refs.smoothMid.current = (refs.smoothMid.current || 0) * 0.82 + rawMid * 0.18;
  refs.smoothTreble.current = (refs.smoothTreble.current || 0) * 0.85 + rawTreble * 0.15;

  // Onset flux detection for real beats & snares
  const bassFlux = Math.max(0, rawBass - prevAudioBass);
  const snareFlux = Math.max(0, rawMid * 0.6 + rawTreble * 0.4 - prevAudioMid);
  prevAudioBass = rawBass;
  prevAudioMid = rawMid * 0.6 + rawTreble * 0.4;

  liveBeatEnergy = Math.max(liveBeatEnergy * 0.84, bassFlux > 0.08 ? clamp(bassFlux * 4.5) : 0);
  liveSnareEnergy = Math.max(liveSnareEnergy * 0.82, snareFlux > 0.06 ? clamp(snareFlux * 5.2) : 0);

  let songTitle = "KIRO MOTION";
  let songArtist = "MIMI STUDIO";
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

  // Populate 48-band spectrum and 160-sample waveform
  for (let i = 0; i < 48; i++) {
    if (hasLiveSignal && len > 0) {
      const idx = Math.min(len - 1, Math.floor((i / 48) * (len * 0.8)));
      sharedSpec[i] = sharedSpec[i] * 0.55 + ((data[idx] || 0) / 255) * 0.45;
    } else {
      const synthetic =
        (0.18 + 0.32 * beatPulse) *
        Math.pow(1 - i / 56, 1.3) *
        (0.6 + 0.4 * Math.sin(t * 5.2 + i * 0.45));
      sharedSpec[i] = clamp(synthetic);
    }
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

// ---------- Typography & Layout Helpers ----------

export const fontDisplay = (weight: number, size: number): string =>
  `${weight} ${Math.max(8, Math.round(size))}px "Space Grotesk", "Inter", "PingFang SC", "Microsoft YaHei", sans-serif`;

export const fontMono = (size: number, weight = 500): string =>
  `${weight} ${Math.max(8, Math.round(size))}px "JetBrains Mono", "Space Mono", "Consolas", monospace`;

export const fontCJK = (weight: number, size: number): string =>
  `${weight} ${Math.max(8, Math.round(size))}px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif`;

export const fontSerif = (size: number, weight = 600): string =>
  `${weight} ${Math.max(8, Math.round(size))}px "Playfair Display", "Times New Roman", "Songti SC", Georgia, serif`;

export const fontHand = (size: number): string =>
  `italic 700 ${Math.max(10, Math.round(size))}px "Comic Sans MS", "Bradley Hand", "STKaiti", "KaiTi", cursive`;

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
  ctx.fillText(decodeGlitchText(str, u, nowSec, seed), px, py);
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
  ctx.font = font;
  const chars = Array.from(str);
  const ws = chars.map((ch) => ctx.measureText(ch).width);
  const total = ws.reduce((a, b) => a + b, 0) + track * Math.max(0, ws.length - 1);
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
  const pos: { x: number; w: number }[] = [];
  chars.forEach((ch, i) => {
    const u = reveal ? reveal(i) : 1;
    pos.push({ x: sx0, w: ws[i] });
    if (u > 0) {
      ctx.save();
      if (u < 1) {
        ctx.beginPath();
        ctx.rect(sx0 - 20, cy - size * 0.65, ws[i] + 40, size * 1.3);
        ctx.clip();
        ctx.translate(0, (1 - u) * size * 1.15);
      }
      const yy = dy ? dy(i) : 0;
      if (stroke) {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.strokeText(ch, sx0, base + yy);
      } else {
        ctx.fillStyle = col;
        ctx.fillText(ch, sx0, base + yy);
      }
      ctx.restore();
    }
    sx0 += ws[i] + track;
  });
  ctx.restore();
  return pos;
}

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
  const steps = Math.max(1, Math.min(24, Math.round(depth)));
  for (let k = steps; k >= 1; k--) {
    drawWord(
      ctx,
      str,
      px + Math.cos(ang) * k * 2.2 * scale,
      py + Math.sin(ang) * k * 2.2 * scale,
      font,
      size,
      { col: mixHex(backCol, midCol, 1 - k / steps), track, scale }
    );
  }
  drawWord(ctx, str, px, py, font, size, { col: front, track, scale });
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

// ---------- Geometric & Spirograph Primitives ----------

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}

export function rosetteMetrics(R: number, r: number): { period: number; k: number } {
  return { period: (2 * Math.PI * r) / gcd(R, r), k: (R - r) / r };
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
  const { period, k } = rosetteMetrics(R, r);
  const steps = 900;
  const s = scale / (R - r + d);
  const n = Math.floor(steps * clamp(prog));
  if (n < 2) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const th = (i / steps) * period;
    const px = ((R - r) * Math.cos(th) + d * Math.cos(k * th)) * s;
    const py = ((R - r) * Math.sin(th) - d * Math.sin(k * th)) * s;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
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
  if (rad < 12 || alpha <= 0.01) return;
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = col;
  ctx.globalAlpha = alpha;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const circ = 2 * Math.PI * rad;
  const unit = Math.max(8, ctx.measureText(str).width);
  const reps = clamp(Math.floor(circ / unit), 1, 16);
  const full = str.repeat(reps);
  const chars = Array.from(full);
  const fullWidth = Math.max(1, ctx.measureText(full).width);
  const spread = circ / fullWidth;
  let a = a0;
  for (const ch of chars) {
    const cw = ctx.measureText(ch).width;
    const w = cw * spread;
    a += w / 2 / rad;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(ch, -cw / 2, 0);
    ctx.restore();
    a += w / 2 / rad;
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
  ctx.save();
  ctx.strokeStyle = col;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = lw;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    const l = i % every === 0 ? len * 2 : len;
    ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.lineTo(cx + Math.cos(a) * (r + l), cy + Math.sin(a) * (r + l));
  }
  ctx.stroke();
  ctx.restore();
}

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
  if (r <= 1) return;
  ctx.save();
  ctx.strokeStyle = col;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = lw;
  for (let i = 0; i < seg; i++) {
    const a = rot + (i / seg) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, a, a + ((Math.PI * 2) / seg) * fill);
    ctx.stroke();
  }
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
    drawCircularText(
      ctx,
      label,
      cx,
      cy,
      r * 0.83,
      t * 0.6 + spin,
      fontMono(Math.max(8, r * 0.13)),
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
  for (const [px, py, dx, dy] of [
    [bx, by, 1, 1],
    [bx + bw, by, -1, 1],
    [bx, by + bh, 1, -1],
    [bx + bw, by + bh, -1, -1],
  ]) {
    ctx.moveTo(px + dx * L, py);
    ctx.lineTo(px, py);
    ctx.lineTo(px, py + dy * L);
  }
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
  ctx.save();
  ctx.strokeStyle = col;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const o = ((off % step) + step) % step;
  for (let i = -step + o; i <= W; i += step) {
    ctx.moveTo(i + 0.5, 0);
    ctx.lineTo(i + 0.5, H);
  }
  for (let j = 0; j <= H; j += step) {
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

export function drawPlexus(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  maxd: number,
  col: string,
  alpha: number
): void {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 0.85;
  const maxdSq = maxd * maxd;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    for (let j = i + 1; j < pts.length; j++) {
      const dx = x1 - pts[j][0];
      const dy = y1 - pts[j][1];
      const dSq = dx * dx + dy * dy;
      if (dSq < maxdSq) {
        const d = Math.sqrt(dSq);
        ctx.globalAlpha = alpha * (1 - d / maxd);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(pts[j][0], pts[j][1]);
        ctx.stroke();
      }
    }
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

// ---------- 3D & 4D Math + Polyhedra ----------

export type Vec3 = [number, number, number];
export type Vec4 = [number, number, number, number];

export const rotY = (p: Vec3, a: number): Vec3 => [
  p[0] * Math.cos(a) + p[2] * Math.sin(a),
  p[1],
  -p[0] * Math.sin(a) + p[2] * Math.cos(a),
];

export const rotX = (p: Vec3, a: number): Vec3 => [
  p[0],
  p[1] * Math.cos(a) - p[2] * Math.sin(a),
  p[1] * Math.sin(a) + p[2] * Math.cos(a),
];

export const rotZ = (p: Vec3, a: number): Vec3 => [
  p[0] * Math.cos(a) - p[1] * Math.sin(a),
  p[0] * Math.sin(a) + p[1] * Math.cos(a),
  p[2],
];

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
  for (const [i, j] of edges) {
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
  const v: Vec3[] = [];
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      for (const c of [-1, 1]) v.push([a, b, c]);
    }
  }
  const P = v.map((p) => {
    const q = rotX(rotY(p, ry), rx);
    return proj3D([q[0] * s, q[1] * s, q[2] * s + s * 6], s * 6, cx, cy);
  });
  ctx.save();
  ctx.strokeStyle = col;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    for (let j = i + 1; j < 8; j++) {
      let diff = 0;
      if (v[i][0] !== v[j][0]) diff++;
      if (v[i][1] !== v[j][1]) diff++;
      if (v[i][2] !== v[j][2]) diff++;
      if (diff === 1) {
        ctx.moveTo(P[i][0], P[i][1]);
        ctx.lineTo(P[j][0], P[j][1]);
      }
    }
  }
  ctx.stroke();
  ctx.restore();
}

export function heartPt(u: number): [number, number] {
  return [
    (16 * Math.pow(Math.sin(u), 3)) / 16,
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
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const [hx, hy] = heartPt((i / 60) * Math.PI * 2);
    if (i === 0) ctx.moveTo(cx + hx * s, cy + hy * s);
    else ctx.lineTo(cx + hx * s, cy + hy * s);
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

// ---------- Shared AE Tech HUD Overlay (render5.js tech()) ----------

export interface TechHudTarget {
  x: number;
  y: number;
  r: number;
}

/**
 * Compute comfortable top safe inset for corner HUD typography so the VisualizationView
 * top header controls (close button, effect pill switcher, settings/record/fullscreen buttons)
 * never obscure key HUD labels while the pointer is active.
 */
export function getKiroHudTopInset(H: number, sc: number, compactFallback = 28): number {
  if (H < 520) return compactFallback * sc;
  return Math.max(88, Math.round(92 * sc));
}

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
  showTopRuler = true
): void {
  if (hudDetail <= 0.05) return;
  const sc = clamp(Math.min(W / 1920, H / 1080), 0.55, 1.25);
  const m = 34 * sc;
  const topY = getKiroHudTopInset(H, sc, 34);
  ctx.save();
  ctx.fillStyle = fg;
  ctx.strokeStyle = fg;

  // Top-left title & top-right timecode (respects top UI safe zone)
  ctx.globalAlpha = 0.82 * clamp(hudDetail);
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
  ctx.globalAlpha = 0.55 * clamp(hudDetail);
  ctx.fillText(
    `RMS ${audio.rms.toFixed(3)}  /  BAR ${String(audio.barIdx + 1).padStart(2, "0")}.${audio.beatInBar + 1}`,
    W - m,
    topY + 20 * sc
  );

  // Bottom labels + 4-beat step sequencer
  ctx.font = fontMono(14 * sc, 600);
  ctx.globalAlpha = 0.82 * clamp(hudDetail);
  ctx.textBaseline = "bottom";
  ctx.fillText(sceneLabel, W - m, H - m);
  ctx.textAlign = "left";
  ctx.fillText(`${Math.round(audio.bpm)} BPM  —  4/4`, m, H - m);
  for (let i = 0; i < 4; i++) {
    ctx.lineWidth = 1.2;
    const bx = m + 190 * sc + i * 16 * sc;
    const by = H - m - 12 * sc;
    ctx.strokeRect(bx, by, 9 * sc, 9 * sc);
    if (i === audio.beatInBar) ctx.fillRect(bx, by, 9 * sc, 9 * sc);
  }

  // Corner viewfinder brackets
  ctx.lineWidth = 1.5;
  const L = 20 * sc;
  const mm = 20 * sc;
  for (const [px, py, dx, dy] of [
    [mm, mm, 1, 1],
    [W - mm, mm, -1, 1],
    [mm, H - mm, 1, -1],
    [W - mm, H - mm, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(px + dx * L, py);
    ctx.lineTo(px, py);
    ctx.lineTo(px, py + dy * L);
    ctx.stroke();
  }

  // 48-bar live spectrum (bottom-right)
  ctx.globalAlpha = 0.78 * clamp(hudDetail);
  const barStep = 5.5 * sc;
  const sx0 = W - m - 48 * barStep;
  const sy0 = H - m - 28 * sc;
  for (let i = 0; i < 48; i++) {
    const bh = (2 + audio.spec[i] * 38) * sc;
    ctx.fillRect(sx0 + i * barStep, sy0 - bh, Math.max(2, 3.5 * sc), bh);
  }

  // Live oscilloscope (bottom-left)
  ctx.globalAlpha = 0.7 * clamp(hudDetail);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  const waveW = 240 * sc;
  const waveY = H - m - 44 * sc;
  for (let i = 0; i < 160; i++) {
    const px = m + (i / 159) * waveW;
    const py = waveY + audio.wave[i] * 18 * sc;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.globalAlpha = 0.28 * clamp(hudDetail);
  ctx.fillRect(m, waveY, waveW, 1);

  if (hudDetail >= 0.7) {
    // Top scrolling ruler (skipped when a top chapter strip occupies the center header band)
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

    // Hex data stream column (right margin)
    ctx.globalAlpha = 0.36;
    ctx.font = fontMono(10 * sc);
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    const rowStep = 20 * sc;
    const scroll = (audio.t * 36) % rowStep;
    const baseIdx = Math.floor((audio.t * 36) / rowStep);
    for (let i = 0; i < 12; i++) {
      const n = baseIdx + i;
      const hex = Math.floor(hash(n) * 0xffffff)
        .toString(16)
        .padStart(6, "0")
        .toUpperCase();
      ctx.fillText(
        `${hex}  ${String(n % 1000).padStart(3, "0")}`,
        W - m,
        H * 0.3 + i * rowStep - scroll
      );
    }

    // Per-bar horizontal scanline
    const sp = ((audio.beatIdx % 4) + audio.beatPhase) / 4;
    const sy = sp * H;
    ctx.globalAlpha = dark ? 0.2 : 0.16;
    ctx.fillRect(0, sy, W, 1);
    ctx.textAlign = "left";
    ctx.font = fontMono(10 * sc);
    ctx.globalAlpha = 0.48;
    ctx.fillText(`SCAN ${sp.toFixed(2)}`, m, sy - 4);
  }
  ctx.restore();

  // Dynamic beat-locking tracking reticle
  if (tgt && hudDetail >= 0.5) {
    const lock = oE(clamp(audio.beatPhase / 0.35));
    const r = tgt.r * lerp(1.38, 1, lock);
    drawBrackets(ctx, tgt.x - r, tgt.y - r * 0.62, r * 2, r * 1.24, 16 * sc, fg, 0.72, 1.5);
    drawDashedRing(
      ctx,
      tgt.x + r + 22 * sc,
      tgt.y - r * 0.62 - 8 * sc,
      8 * sc,
      audio.t * 3,
      fg,
      0.68,
      1.2,
      6
    );
    drawDecodeLabel(
      ctx,
      `TRK ${String(Math.round(tgt.x)).padStart(4, "0")}.${String(Math.round(tgt.y)).padStart(4, "0")}`,
      tgt.x - r,
      tgt.y - r * 0.62 - 10 * sc,
      1,
      audio.t,
      fg,
      11 * sc
    );
    drawDecodeLabel(
      ctx,
      lock > 0.92 ? "LOCK ●" : "ACQ ○",
      tgt.x + r,
      tgt.y + r * 0.62 + 18 * sc,
      1,
      audio.t,
      fg,
      11 * sc,
      "right"
    );
  }
}

// ---------- 2D Glitch & Post-Processing Pipeline ----------

export function applyPixelDrag(
  ctx: CanvasRenderingContext2D,
  snap: HTMLCanvasElement,
  W: number,
  H: number,
  amt: number,
  seed: number,
  opt: { y0?: number; y1?: number; dir?: number; th?: number; cx?: number; spread?: number } = {}
): void {
  if (amt <= 0.01 || W <= 0 || H <= 0) return;
  const r = createRng(seed);
  const y0 = opt.y0 ?? 0;
  const y1 = opt.y1 ?? H;
  const dir = opt.dir ?? 1;
  const th = opt.th ?? 0.42;
  const cx = opt.cx ?? W / 2;
  const spread = opt.spread ?? W * 0.48;
  const sx = snap.width / W;
  const sy = snap.height / H;
  for (let y = y0; y < y1; ) {
    const bh = 2 + Math.floor(r() * 7);
    const n = fbm(y * 0.006 + seed, seed * 0.3, 3);
    if (n > th) {
      const x0 = clamp(cx + (fbm(y * 0.01, seed + 4, 3) - 0.5) * spread, 2, W - 4);
      const len = amt * W * (0.15 + 0.85 * r());
      const srcX = x0 * sx;
      const srcY = y * sy;
      const srcW = Math.max(1, 2 * sx);
      const srcH = Math.max(1, bh * sy);
      if (dir > 0) {
        ctx.drawImage(snap, srcX, srcY, srcW, srcH, x0, y, len, bh);
      } else {
        ctx.drawImage(snap, srcX, srcY, srcW, srcH, x0 - len, y, len, bh);
      }
    }
    y += bh;
  }
}

export function applyVerticalDrag(
  ctx: CanvasRenderingContext2D,
  snap: HTMLCanvasElement,
  W: number,
  H: number,
  amt: number,
  seed: number,
  x0: number,
  x1: number,
  ys: number
): void {
  if (amt <= 0.01 || W <= 0 || H <= 0) return;
  const r = createRng(seed);
  const sx = snap.width / W;
  const sy = snap.height / H;
  for (let x = Math.max(0, x0); x < Math.min(W - 2, x1); ) {
    const bw = 2 + Math.floor(r() * 6);
    const y = clamp(ys + (fbm(x * 0.01, seed, 3) - 0.5) * (H * 0.16), 2, H - 4);
    if (r() < 0.7) {
      ctx.drawImage(
        snap,
        x * sx,
        y * sy,
        Math.max(1, bw * sx),
        Math.max(1, 2 * sy),
        x,
        y,
        bw,
        amt * H * 0.48 * (0.2 + r())
      );
    }
    x += bw;
  }
}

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
  for (let i = 0; i < n; i++) {
    const y = r() * H;
    const hh = 5 + r() * (H * 0.065);
    const dx = (r() - 0.5) * amt;
    ctx.drawImage(snap, 0, y * sy, snap.width, Math.max(1, hh * sy), dx, y, W, hh);
    if (withDiffFlash && r() > 0.72) {
      ctx.save();
      ctx.globalCompositeOperation = "difference";
      ctx.fillStyle = KIRO_WHITE;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(dx * 0.5, y, W, hh * 0.3);
      ctx.restore();
    }
  }
}

export function applyDuotone(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  col = "#1838ff",
  alpha = 1
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha);
  ctx.globalCompositeOperation = "saturation";
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "color";
  ctx.fillStyle = col;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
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

  const ox = shakePx > 0.1 ? (hash(frameIdx * 1.73) - 0.5) * shakePx * 2 : 0;
  const oy = shakePx > 0.1 ? (hash(frameIdx * 2.31 + 5) - 0.5) * shakePx * 2 : 0;

  // Base image with camera shake + zoom kick
  targetCtx.save();
  targetCtx.translate(W / 2 + ox, H / 2 + oy);
  targetCtx.scale(zoomKick, zoomKick);
  targetCtx.drawImage(stageCanvas, -W / 2, -H / 2, W, H);

  // Radial zoom blur taps (fast 5-tap approximation of 14-tap shader)
  if (zoomBlur > 0.01) {
    targetCtx.globalCompositeOperation = "screen";
    const taps = 5;
    for (let i = 1; i <= taps; i++) {
      const f = i / taps;
      const sc = 1 + zoomBlur * f * 0.18;
      targetCtx.globalAlpha = (1 - f) * 0.2 * clamp(zoomBlur * 2.4);
      targetCtx.save();
      targetCtx.scale(sc, sc);
      targetCtx.drawImage(stageCanvas, -W / 2, -H / 2, W, H);
      targetCtx.restore();
    }
    targetCtx.globalCompositeOperation = "source-over";
    targetCtx.globalAlpha = 1;
  }

  // Soft downsampled highlight bloom (quarter-res GPU-bilinear blur avoids harsh line doubling)
  if (bloomAlpha > 0.01) {
    const bw = Math.max(32, Math.round(W * 0.22));
    const bh = Math.max(18, Math.round(H * 0.22));
    const bloomOff = ensureOffscreen(cachedBloomBuf, bw, bh);
    if (bloomOff) {
      cachedBloomBuf = bloomOff.canvas;
      const bx = bloomOff.ctx;
      bx.setTransform(1, 0, 0, 1, 0, 0);
      bx.globalCompositeOperation = "source-over";
      bx.globalAlpha = 1;
      bx.clearRect(0, 0, bw, bh);
      bx.drawImage(stageCanvas, 0, 0, bw, bh);
      // Dark-crush pass so only bright highlights bloom (prevents washing out bright skies)
      bx.globalCompositeOperation = "multiply";
      bx.drawImage(bloomOff.canvas, 0, 0, bw, bh);
      bx.globalCompositeOperation = "source-over";

      targetCtx.save();
      targetCtx.globalCompositeOperation = "screen";
      targetCtx.globalAlpha = clamp(bloomAlpha * 0.85, 0, 0.42);
      targetCtx.drawImage(bloomOff.canvas, -W / 2, -H / 2, W, H);
      targetCtx.restore();
    }
  }

  // True Red / Cyan RGB chromatic aberration split (half-res tinted channel buffer)
  if (chromaPx > 1.2) {
    const d = Math.min(14, chromaPx);
    const cw = Math.max(64, Math.round(W * 0.5));
    const ch = Math.max(36, Math.round(H * 0.5));
    const chromaOff = ensureOffscreen(cachedChromaBuf, cw, ch);
    if (chromaOff) {
      cachedChromaBuf = chromaOff.canvas;
      const cx2 = chromaOff.ctx;
      const tintComposite = (tintHex: string, dx: number) => {
        cx2.setTransform(1, 0, 0, 1, 0, 0);
        cx2.globalCompositeOperation = "source-over";
        cx2.globalAlpha = 1;
        cx2.clearRect(0, 0, cw, ch);
        cx2.drawImage(stageCanvas, 0, 0, cw, ch);
        cx2.globalCompositeOperation = "multiply";
        cx2.fillStyle = tintHex;
        cx2.fillRect(0, 0, cw, ch);
        cx2.globalCompositeOperation = "source-over";

        targetCtx.drawImage(chromaOff.canvas, -W / 2 + dx, -H / 2, W, H);
      };

      targetCtx.save();
      targetCtx.globalCompositeOperation = "screen";
      targetCtx.globalAlpha = clamp(d / 24, 0.12, 0.36);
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

  // Film grain
  if (grain > 0.005) {
    const gt = getGrainTile(frameIdx);
    if (gt) {
      targetCtx.save();
      targetCtx.globalCompositeOperation = "overlay";
      targetCtx.globalAlpha = clamp(grain, 0, 0.25);
      targetCtx.drawImage(gt, 0, 0, W, H);
      targetCtx.restore();
    }
  }

  // Cinematic vignette
  if (vignette > 0.01) {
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

  // Beat flash
  if (flash > 0.01) {
    targetCtx.save();
    targetCtx.fillStyle = flashColor;
    targetCtx.globalAlpha = clamp(flash, 0, 0.92);
    targetCtx.fillRect(0, 0, W, H);
    targetCtx.restore();
  }
}

// ---------- Tapered Tribal Chrome Blade Engine (kiro-3d-logo + kjstar-cosmic-vj) ----------

export interface BladeDef {
  p: [[number, number], [number, number], [number, number], [number, number]];
  w: number;
  a: number;
  b: number;
}

const SKEW = 0.28;

function bezier2D(p: BladeDef["p"], s: number): [number, number] {
  const u = 1 - s;
  return [
    u * u * u * p[0][0] + 3 * u * u * s * p[1][0] + 3 * u * s * s * p[2][0] + s * s * s * p[3][0],
    u * u * u * p[0][1] + 3 * u * u * s * p[1][1] + 3 * u * s * s * p[2][1] + s * s * s * p[3][1],
  ];
}

export function skewBladePt(q: [number, number]): [number, number] {
  return [q[0] + SKEW * (0.5 - q[1]), q[1]];
}

export function buildBladePolygon(bl: BladeDef, n = 36): [number, number][] {
  const L: [number, number][] = [];
  const R: [number, number][] = [];
  const mx = Math.pow(bl.a / (bl.a + bl.b), bl.a) * Math.pow(bl.b / (bl.a + bl.b), bl.b);
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const q = bezier2D(bl.p, s);
    const q2 = bezier2D(bl.p, Math.min(1, s + 1e-3));
    const q1 = bezier2D(bl.p, Math.max(0, s - 1e-3));
    let tx = q2[0] - q1[0];
    let ty = q2[1] - q1[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    const w = (bl.w * Math.pow(s, bl.a) * Math.pow(1 - s, bl.b)) / mx / 2;
    L.push(skewBladePt([q[0] - ty * w, q[1] + tx * w]));
    R.push(skewBladePt([q[0] + ty * w, q[1] - tx * w]));
  }
  return L.concat(R.reverse());
}

export function buildStarPolygon(
  c: [number, number],
  r: number,
  k = 4,
  ratio = 0.15
): [number, number][] {
  const P: [number, number][] = [];
  for (let i = 0; i < k * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / k;
    const rr = i % 2 ? r * ratio : r * (i % 4 === 0 ? 1.28 : 0.66);
    P.push(skewBladePt([c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr]));
  }
  return P;
}

// Authentic KIRO tribal blades from kiro-3d-logo/logo.js
export const KIRO_TRIBAL_BLADES: BladeDef[] = [
  // K
  {
    p: [
      [0.3, -0.24],
      [0.2, 0.3],
      [0.12, 0.74],
      [-0.04, 1.18],
    ],
    w: 0.31,
    a: 0.9,
    b: 0.9,
  },
  {
    p: [
      [0.12, 0.7],
      [0.4, 0.52],
      [0.66, 0.3],
      [0.98, -0.32],
    ],
    w: 0.25,
    a: 0.7,
    b: 1.2,
  },
  {
    p: [
      [0.2, 0.48],
      [0.44, 0.62],
      [0.58, 1.0],
      [1.04, 1.1],
    ],
    w: 0.26,
    a: 0.7,
    b: 1.0,
  },
  {
    p: [
      [0.22, 0.12],
      [0.05, 0.02],
      [-0.1, -0.02],
      [-0.32, 0.08],
    ],
    w: 0.12,
    a: 0.6,
    b: 1.4,
  },
  {
    p: [
      [0.54, 0.4],
      [0.64, 0.22],
      [0.7, 0.06],
      [0.68, -0.14],
    ],
    w: 0.1,
    a: 0.6,
    b: 1.4,
  },
  {
    p: [
      [0.3, 0.86],
      [0.16, 0.96],
      [0.02, 1.02],
      [-0.18, 1.0],
    ],
    w: 0.08,
    a: 0.6,
    b: 1.4,
  },
  // I
  {
    p: [
      [1.24, 0.1],
      [1.15, 0.48],
      [1.08, 0.82],
      [0.96, 1.18],
    ],
    w: 0.28,
    a: 0.85,
    b: 0.9,
  },
  // R
  {
    p: [
      [1.7, -0.16],
      [1.61, 0.4],
      [1.54, 0.78],
      [1.4, 1.18],
    ],
    w: 0.29,
    a: 0.85,
    b: 0.9,
  },
  {
    p: [
      [1.6, 0.08],
      [2.22, -0.2],
      [2.34, 0.5],
      [1.62, 0.6],
    ],
    w: 0.27,
    a: 0.6,
    b: 0.6,
  },
  {
    p: [
      [1.7, 0.52],
      [1.94, 0.66],
      [2.02, 1.1],
      [2.6, 1.1],
    ],
    w: 0.25,
    a: 0.7,
    b: 0.9,
  },
  {
    p: [
      [2.28, 1.1],
      [2.9, 1.12],
      [3.4, 1.02],
      [4.02, 0.76],
    ],
    w: 0.14,
    a: 0.5,
    b: 1.3,
  },
  {
    p: [
      [1.92, 0.0],
      [2.04, -0.1],
      [2.16, -0.24],
      [2.26, -0.46],
    ],
    w: 0.1,
    a: 0.6,
    b: 1.4,
  },
  // O
  {
    p: [
      [3.22, 0.02],
      [2.48, -0.1],
      [2.34, 1.1],
      [3.0, 1.05],
    ],
    w: 0.31,
    a: 0.6,
    b: 0.6,
  },
  {
    p: [
      [2.78, 1.06],
      [3.54, 1.08],
      [3.58, -0.05],
      [3.0, -0.03],
    ],
    w: 0.21,
    a: 0.6,
    b: 0.6,
  },
  {
    p: [
      [3.24, 0.14],
      [3.5, -0.06],
      [3.66, -0.26],
      [3.98, -0.46],
    ],
    w: 0.18,
    a: 0.5,
    b: 1.3,
  },
  {
    p: [
      [3.38, 0.4],
      [3.64, 0.32],
      [3.82, 0.18],
      [4.08, -0.04],
    ],
    w: 0.13,
    a: 0.5,
    b: 1.3,
  },
  {
    p: [
      [2.58, 0.9],
      [2.46, 1.0],
      [2.36, 1.1],
      [2.2, 1.3],
    ],
    w: 0.1,
    a: 0.6,
    b: 1.4,
  },
];

// Authentic KJSTAR cosmic blades from kjstar-cosmic-vj/logo.js
function shiftBlades(list: BladeDef[], dx: number): BladeDef[] {
  return list.map((b) => ({
    ...b,
    p: b.p.map(([x, y]) => [x + dx, y] as [number, number]) as BladeDef["p"],
  }));
}

export const COSMIC_TRIBAL_BLADES: BladeDef[] = [
  ...KIRO_TRIBAL_BLADES.slice(0, 5),
  // J
  {
    p: [
      [1.8, -0.22],
      [1.72, 0.3],
      [1.66, 0.7],
      [1.52, 1.0],
    ],
    w: 0.29,
    a: 0.85,
    b: 0.45,
  },
  {
    p: [
      [1.6, 0.82],
      [1.48, 1.3],
      [1.0, 1.3],
      [0.96, 0.84],
    ],
    w: 0.25,
    a: 0.45,
    b: 1.25,
  },
  {
    p: [
      [1.48, 0.04],
      [1.66, -0.02],
      [1.86, -0.06],
      [2.12, -0.02],
    ],
    w: 0.1,
    a: 0.6,
    b: 1.4,
  },
  // S
  {
    p: [
      [2.78, -0.1],
      [2.16, -0.2],
      [1.98, 0.4],
      [2.38, 0.52],
    ],
    w: 0.26,
    a: 1.3,
    b: 0.6,
  },
  {
    p: [
      [2.26, 0.46],
      [2.88, 0.6],
      [2.74, 1.24],
      [1.9, 1.1],
    ],
    w: 0.27,
    a: 0.6,
    b: 1.2,
  },
  {
    p: [
      [2.7, -0.06],
      [2.84, -0.12],
      [2.96, -0.22],
      [3.06, -0.4],
    ],
    w: 0.09,
    a: 0.6,
    b: 1.4,
  },
  // T
  {
    p: [
      [2.92, 0.1],
      [3.3, -0.02],
      [3.7, -0.08],
      [4.1, -0.2],
    ],
    w: 0.2,
    a: 0.6,
    b: 1.2,
  },
  {
    p: [
      [3.5, -0.12],
      [3.42, 0.4],
      [3.36, 0.8],
      [3.2, 1.18],
    ],
    w: 0.28,
    a: 0.8,
    b: 0.9,
  },
  // A
  {
    p: [
      [3.7, 1.18],
      [3.98, 0.7],
      [4.22, 0.25],
      [4.46, -0.14],
    ],
    w: 0.28,
    a: 0.9,
    b: 0.9,
  },
  {
    p: [
      [4.42, -0.1],
      [4.62, 0.4],
      [4.8, 0.82],
      [5.06, 1.18],
    ],
    w: 0.25,
    a: 0.7,
    b: 0.9,
  },
  {
    p: [
      [3.88, 0.7],
      [4.2, 0.66],
      [4.56, 0.6],
      [5.04, 0.46],
    ],
    w: 0.14,
    a: 0.6,
    b: 1.2,
  },
  // R
  ...shiftBlades(KIRO_TRIBAL_BLADES.slice(7, 12), 3.74),
  // Under-slash
  {
    p: [
      [-0.36, 1.24],
      [1.4, 1.02],
      [3.0, 1.32],
      [4.9, 1.16],
    ],
    w: 0.13,
    a: 0.6,
    b: 0.7,
  },
];

export interface TribalLogoMesh {
  polys: [number, number][][];
  tips: [number, number][];
  starCenter: [number, number];
}

export function buildTribalMesh(
  blades: BladeDef[],
  star: { c: [number, number]; r: number },
  targetWidth = 3.2
): TribalLogoMesh {
  const rawPolys = blades.map((b) => buildBladePolygon(b, 32));
  rawPolys.push(buildStarPolygon(star.c, star.r, 4, 0.14));
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (const P of rawPolys) {
    for (const [x, y] of P) {
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    }
  }
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const sc = targetWidth / Math.max(0.001, x1 - x0);
  const toNorm = ([x, y]: [number, number]): [number, number] => [(x - cx) * sc, (y - cy) * sc];
  const polys = rawPolys.map((P) => P.map(toNorm));
  const tips = blades
    .map((b) => b.p[3])
    .concat(blades.map((b) => b.p[0]))
    .concat([star.c])
    .map((q) => toNorm(skewBladePt(q)));
  return {
    polys,
    tips,
    starCenter: toNorm(skewBladePt(star.c)),
  };
}

export interface ChromeRenderOptions {
  cx: number;
  cy: number;
  scale: number;
  rx?: number;
  ry?: number;
  rz?: number;
  depth?: number;
  silhouette?: boolean;
  silhouetteColor?: string;
  accentColor?: string;
  envStyle?: "studioLime" | "cosmic" | "sunnyIridescent";
  sheenPhase?: number;
  contrast?: number;
  alpha?: number;
}

export function projectTribalPoint(
  pt: [number, number],
  z: number,
  rx: number,
  ry: number,
  rz: number,
  cx: number,
  cy: number,
  scale: number
): [number, number] {
  const r = rotZ(rotX(rotY([pt[0], pt[1], z], ry), rx), rz);
  const camDist = 6.2;
  const pz = Math.max(1.2, camDist - r[2]);
  const persp = camDist / pz;
  return [cx + r[0] * scale * persp, cy + r[1] * scale * persp];
}

export function renderChromeBlades3D(
  ctx: CanvasRenderingContext2D,
  mesh: TribalLogoMesh,
  opts: ChromeRenderOptions
): { projectedTips: [number, number][]; projectedStar: [number, number] } {
  const {
    cx,
    cy,
    scale,
    rx = 0,
    ry = 0,
    rz = 0,
    depth = 7,
    silhouette = false,
    silhouetteColor = "#050507",
    accentColor = KIRO_LIME,
    envStyle = "studioLime",
    sheenPhase = 0,
    contrast = 1.1,
    alpha = 1,
  } = opts;

  ctx.save();
  ctx.globalAlpha = alpha;

  const tracePoly = (poly: [number, number][], zOff: number) => {
    ctx.beginPath();
    for (let i = 0; i < poly.length; i++) {
      const [sx, sy] = projectTribalPoint(poly[i], zOff, rx, ry, rz, cx, cy, scale);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
  };

  // Back extruded depth layers (creates genuine 3D metallic bevel thickness)
  const layers = silhouette ? 2 : Math.max(3, Math.min(10, Math.round(depth)));
  for (let l = layers; l >= 1; l--) {
    const zOff = -0.14 * (l / layers);
    const k = l / layers;
    if (silhouette) {
      ctx.fillStyle = silhouetteColor;
    } else if (envStyle === "studioLime") {
      ctx.fillStyle =
        l === layers
          ? "#0e1114"
          : l % 2 === 0
            ? "#383d44"
            : mixHex("#181c22", accentColor, (1 - k) * 0.32);
    } else if (envStyle === "cosmic") {
      ctx.fillStyle = mixHex("#0a0e28", "#7e96ff", (1 - k) * 0.55);
    } else {
      ctx.fillStyle = mixHex("#2040a8", "#ffd0e8", (1 - k) * 0.65);
    }
    for (const poly of mesh.polys) {
      tracePoly(poly, zOff);
      ctx.fill();
    }
  }

  // Front chrome face with studio softbox / cosmic / iridescent reflection gradient
  const gradShift = Math.sin(ry * 2.1 + sheenPhase) * scale * 0.7;
  const fg = ctx.createLinearGradient(
    cx - scale * 1.4 + gradShift,
    cy - scale * 0.85,
    cx + scale * 1.4 + gradShift,
    cy + scale * 0.85
  );
  if (silhouette) {
    ctx.fillStyle = silhouetteColor;
  } else if (envStyle === "studioLime") {
    fg.addColorStop(0, "#191c22");
    fg.addColorStop(0.18, "#ffffff");
    fg.addColorStop(0.32, "#6a707c");
    fg.addColorStop(0.46, "#0c0e12");
    fg.addColorStop(0.52, "#f6f8ff");
    fg.addColorStop(0.62, accentColor);
    fg.addColorStop(0.74, "#1e2228");
    fg.addColorStop(0.88, "#eef3ff");
    fg.addColorStop(1, "#2a2f38");
    ctx.fillStyle = fg;
  } else if (envStyle === "cosmic") {
    fg.addColorStop(0, "#10163a");
    fg.addColorStop(0.2, "#e8f0ff");
    fg.addColorStop(0.36, "#607cff");
    fg.addColorStop(0.48, "#0d0a26");
    fg.addColorStop(0.55, "#ffffff");
    fg.addColorStop(0.68, "#ffd290");
    fg.addColorStop(0.82, "#3c2e9c");
    fg.addColorStop(0.94, "#eef4ff");
    fg.addColorStop(1, "#12183a");
    ctx.fillStyle = fg;
  } else {
    fg.addColorStop(0, "#ffffff");
    fg.addColorStop(0.22, "#9ed4ff");
    fg.addColorStop(0.42, "#f8fbff");
    fg.addColorStop(0.58, "#88d87a");
    fg.addColorStop(0.76, "#e6d8ff");
    fg.addColorStop(0.9, "#ffd6ea");
    fg.addColorStop(1, "#ffffff");
    ctx.fillStyle = fg;
  }

  for (const poly of mesh.polys) {
    tracePoly(poly, 0.04);
    ctx.fill();
    if (!silhouette) {
      ctx.strokeStyle =
        envStyle === "studioLime"
          ? `rgba(255,255,255,${clamp(0.72 * contrast)})`
          : envStyle === "cosmic"
            ? `rgba(220,234,255,${clamp(0.78 * contrast)})`
            : "rgba(255,255,255,0.9)";
      ctx.lineWidth = Math.max(1.1, scale * 0.008);
      ctx.stroke();
    }
  }

  // Specular highlight sweep across front blades
  if (!silhouette && contrast > 0.5) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const sweepX = cx + Math.sin(ry * 2.5 + sheenPhase * 1.4) * scale * 1.25;
    const sg = ctx.createLinearGradient(
      sweepX - scale * 0.35,
      cy - scale * 0.6,
      sweepX + scale * 0.35,
      cy + scale * 0.6
    );
    sg.addColorStop(0, "rgba(255,255,255,0)");
    sg.addColorStop(0.5, `rgba(255,255,255,${clamp(0.32 * contrast, 0, 0.55)})`);
    sg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sg;
    for (const poly of mesh.polys) {
      tracePoly(poly, 0.045);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();

  const projectedTips = mesh.tips.map((pt) =>
    projectTribalPoint(pt, 0.08, rx, ry, rz, cx, cy, scale)
  );
  const projectedStar = projectTribalPoint(mesh.starCenter, 0.1, rx, ry, rz, cx, cy, scale);
  return { projectedTips, projectedStar };
}

/** 4-point specular lens glint sprite (exact match to kiro-3d-logo / kjstar-cosmic-vj starTex). */
export function drawStarGlint(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  radius: number,
  rot = 0,
  alpha = 1,
  tint = "#ffffff"
): void {
  if (radius < 2 || alpha <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = clamp(alpha);

  const cg = ctx.createRadialGradient(px, py, 0, px, py, radius * 0.32);
  cg.addColorStop(0, "rgba(255,255,255,1)");
  cg.addColorStop(0.35, tint);
  cg.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(px, py, radius * 0.32, 0, Math.PI * 2);
  ctx.fill();

  const arms: [number, number, number][] = [
    [rot, 1, 1],
    [rot + Math.PI / 2, 1, 1],
    [rot + Math.PI / 4, 0.48, 0.55],
    [rot - Math.PI / 4, 0.48, 0.55],
  ];
  for (const [a, L, wd] of arms) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a);
    const len = radius * L;
    const thick = Math.max(1.2, radius * 0.032 * wd);
    const lg = ctx.createLinearGradient(-len, 0, len, 0);
    lg.addColorStop(0, "rgba(255,255,255,0)");
    lg.addColorStop(0.5, "#ffffff");
    lg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.lineTo(0, -thick);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, thick);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

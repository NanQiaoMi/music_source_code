import type { EffectContext } from "./types";
import { useAudioStore } from "@/store/audioStore";
import { usePlayerStore } from "@/store/playerStore";
import { groupLyricsByStart, parseTimedLyrics, type LyricLineGroup } from "./lyricTimeline";
import {
  analyzeKiroAudio,
  applyKiroPostFX,
  clamp,
  dec,
  drawBrackets,
  drawBokehOrb,
  drawCircularText,
  drawDashedRing,
  drawDecodeLabel,
  drawHeart,
  drawMarkSeal,
  drawRosette,
  drawRoundedRect,
  drawSpiroRig,
  drawStarGlint,
  drawTicks,
  drawWord,
  ensureHiDpiOffscreen,
  fontCJK,
  fontDisplay,
  fontMono,
  getKiroHudTopInset,
  hash,
  heartPt,
  ioC,
  KIRO_CY,
  KIRO_LAV,
  KIRO_PK,
  KIRO_VI,
  KIRO_WHITE,
  lerp,
  measureCachedText,
  measureWordChars,
  mixHex,
  oB,
  oC,
  oE,
  pr,
  proj3D,
  rotX,
  rotY,
  TESS,
  type KiroAudioFrame,
  type Vec3,
} from "./kiroMotionCore";

// ============================================================================
// KIRO Holographic Lyric MV — 「全息恋人 MV」
// Full replication of kiro-motion-studio/examples/mv-lyrics/mv_body.js
// Wired to live LRC lyrics, translations, song metadata & real-time Web Audio!
// ============================================================================

export const HOLO_SCENE_NAMES = [
  "随歌词自动分镜 AUTO",
  "01 全息投影 INTRO",
  "02 环绕光屏 SCREENS",
  "03 浮空讯息 CHAT",
  "04 剪影心跳 PROFILES",
  "05 深海沉浮 DEEP SEA",
  "06 浪潮网格 FLOOD",
  "07 罗盘四维 4D TESSERACT",
  "08 无限双纽 INFINITY ∞",
  "09 双轨心电 PULSE SYNC",
  "10 流光梦隧 FLOW & TUNNEL",
  "11 千层口袋 LAYERS POCKET",
  "12 第一笔善后 START & SORT",
  "13 封锁退路 SEALED EXIT",
  "14 全息提琴 CELLO",
  "15 催眠爱神 CUPID REPEL",
  "16 牵手跃障 HANDS & SKIP",
  "17 永不凋落 FLOWERS",
  "18 拉勾奔赴 PROMISE REAL",
] as const;

interface HoloPalette {
  cy: string;
  pk: string;
  vi: string;
  lav: string;
  white: string;
  cyRgb: string;
  pkRgb: string;
  viRgb: string;
}

function resolveHoloPalette(scheme: number): HoloPalette {
  const mode = Math.round(scheme || 0);
  if (mode === 1) {
    // Ice Silver / No-Pink mode (per SKILL.md §2.4: silver-white #e4eaff + cool violet + starlight gold)
    return {
      cy: "#7ff3ff",
      pk: "#e4eaff",
      vi: "#9b8cff",
      lav: "#c8d6ff",
      white: KIRO_WHITE,
      cyRgb: "127,243,255",
      pkRgb: "228,234,255",
      viRgb: "155,140,255",
    };
  }
  if (mode === 2) {
    // Neon Violet & Starlight Gold
    return {
      cy: "#88d8ff",
      pk: "#ffd27d",
      vi: "#b488ff",
      lav: "#d6c8ff",
      white: KIRO_WHITE,
      cyRgb: "136,216,255",
      pkRgb: "255,210,125",
      viRgb: "180,136,255",
    };
  }
  // 0: Authentic Holographic Lover Cyan / Pink / Violet
  return {
    cy: KIRO_CY,
    pk: KIRO_PK,
    vi: KIRO_VI,
    lav: KIRO_LAV,
    white: KIRO_WHITE,
    cyRgb: "127,243,255",
    pkRgb: "255,138,216",
    viRgb: "169,139,255",
  };
}

// Cached LRC parse state
interface LyricCache {
  songId: string | null;
  rawLyrics: string;
  rawTrans: string;
  lines: LyricLineGroup[];
  transLines: LyricLineGroup[];
}

const lyricCache: LyricCache = {
  songId: null,
  rawLyrics: "",
  rawTrans: "",
  lines: [],
  transLines: [],
};

interface ActiveLyricSlice {
  index: number;
  start: number;
  end: number;
  text: string;
  translation: string;
}

function resolveCurrentLyric(musicTime: number, duration: number): ActiveLyricSlice | null {
  let songId: string | null = null;
  let rawLyrics = "";
  let rawTrans = "";
  try {
    const aSong = useAudioStore.getState().currentSong;
    const pSong = usePlayerStore.getState().currentSong;
    const song = aSong ?? pSong;
    if (song) {
      songId = song.id;
      rawLyrics = song.lyrics ?? "";
      rawTrans = song.translationLyrics ?? "";
    }
  } catch {
    return null;
  }

  if (
    lyricCache.songId !== songId ||
    lyricCache.rawLyrics !== rawLyrics ||
    lyricCache.rawTrans !== rawTrans
  ) {
    lyricCache.songId = songId;
    lyricCache.rawLyrics = rawLyrics;
    lyricCache.rawTrans = rawTrans;
    lyricCache.lines = rawLyrics ? groupLyricsByStart(parseTimedLyrics(rawLyrics)) : [];
    lyricCache.transLines = rawTrans ? groupLyricsByStart(parseTimedLyrics(rawTrans)) : [];
  }

  const lines = lyricCache.lines;
  if (!lines.length) return null;

  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (musicTime >= lines[i].start - 0.15) idx = i;
    else break;
  }
  if (idx < 0) return null;

  const cur = lines[idx];
  const next = lines[idx + 1];
  const start = cur.start;
  const end = next ? Math.min(next.start - 0.08, start + 6.5) : Math.min(duration, start + 5.5);
  const text = cur.lines[0]?.text ?? "";
  if (!text) return null;

  let translation = cur.lines[1]?.text ?? "";
  if (!translation && lyricCache.transLines.length) {
    const match = lyricCache.transLines.find((tg) => Math.abs(tg.start - start) < 0.6);
    if (match) translation = match.lines[0]?.text ?? "";
  }

  return { index: idx, start, end: Math.max(start + 0.6, end), text, translation };
}

// ---------- Holographic Helpers ----------

function makeHoloGrad(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  t: number,
  pal: HoloPalette
): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  const cols = [pal.cy, pal.vi, pal.pk];
  const phase = ((((t * 0.22) % 1) + 1) % 1) * 3;
  const idx = Math.floor(phase);
  const frac = phase - idx;
  for (let i = 0; i < 4; i++) {
    const cA = cols[(idx + i) % 3];
    const cB = cols[(idx + i + 1) % 3];
    g.addColorStop(i / 3, mixHex(cA, cB, frac));
  }
  return g;
}

function drawHoloText(
  ctx: CanvasRenderingContext2D,
  str: string,
  px: number,
  py: number,
  font: string,
  size: number,
  t: number,
  pal: HoloPalette,
  opts: {
    align?: CanvasTextAlign;
    alpha?: number;
    glow?: number;
    scale?: number;
    track?: number;
    solid?: number;
  } = {}
): void {
  const { align = "center", alpha = 1, glow = 0.65, scale = 1, track = 0, solid = 0 } = opts;
  if (alpha <= 0.01) return;
  const jitter = (Math.sin(t * 29.3) * 0.6 + Math.cos(t * 53.7) * 0.4) * 1.6 * (1 - solid);
  const grad =
    solid > 0.99
      ? pal.white
      : makeHoloGrad(ctx, px - size * 3, py - size, px + size * 3, py + size, t, pal);

  ctx.save();
  // Fast zero-shadowBlur prismatic holographic glow (chromatic offset ghosts + soft core bloom)
  if (glow > 0.05) {
    const split = Math.max(1.5, size * 0.022) * (1 - solid * 0.65);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = alpha * glow * 0.24;
    drawWord(ctx, str, px + jitter - split, py, font, size, { align, col: pal.cy, track, scale });
    ctx.globalAlpha = alpha * glow * 0.2;
    drawWord(ctx, str, px + jitter + split, py, font, size, { align, col: pal.pk, track, scale });
    ctx.globalAlpha = alpha * glow * 0.22;
    drawWord(ctx, str, px + jitter, py, font, size, {
      align,
      col: pal.cy,
      stroke: true,
      lw: Math.max(2.5, size * 0.045),
      track,
      scale,
    });
    ctx.restore();
  }

  ctx.globalAlpha = alpha;
  drawWord(ctx, str, px + jitter, py, font, size, { align, col: grad, track, scale });

  // Sleek feathered holographic laser shimmer sweep + specular core rim (zero hard rectangular stripe box)
  if (solid < 0.95) {
    const { total } = measureWordChars(ctx, str, font, track);
    const spanW = total * scale + size * 0.4;
    const x0 = align === "center" ? px - spanW / 2 : align === "right" ? px - spanW : px;
    const hBand = size * scale * 0.9;
    const sweepPhase = (t * 0.65) % 1;
    const beamY = py - hBand * 0.45 + sweepPhase * hBand * 0.9;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const bg = ctx.createLinearGradient(x0, 0, x0 + spanW, 0);
    const beamA = 0.28 * alpha * (1 - solid) * Math.sin(sweepPhase * Math.PI);
    bg.addColorStop(0, `rgba(${pal.cyRgb},0)`);
    bg.addColorStop(0.25, `rgba(${pal.cyRgb},${beamA * 0.7})`);
    bg.addColorStop(0.5, `rgba(255,255,255,${beamA})`);
    bg.addColorStop(0.75, `rgba(${pal.pkRgb},${beamA * 0.7})`);
    bg.addColorStop(1, `rgba(${pal.pkRgb},0)`);
    ctx.fillStyle = bg;
    ctx.fillRect(x0, beamY - 1.2, spanW, 2.4);
    ctx.restore();
  }
  ctx.restore();
}

function drawSoftBg(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  top: string,
  bot: string
): void {
  const mid = mixHex(top, bot, 0.42);
  const g = ctx.createLinearGradient(0, -40, 0, H + 40);
  g.addColorStop(0, top);
  g.addColorStop(0.54, mid);
  g.addColorStop(1, bot);
  ctx.fillStyle = g;
  ctx.fillRect(-40, -40, W + 80, H + 80);
}

function drawHoloAtmosphere(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  pal: HoloPalette,
  glowMul: number,
  bass: number
): void {
  const a1 = clamp((0.075 + bass * 0.05) * glowMul, 0.02, 0.22);
  const a2 = clamp((0.065 + bass * 0.04) * glowMul, 0.02, 0.2);
  const x1 = W * (0.24 + Math.sin(t * 0.24) * 0.08);
  const y1 = H * (0.25 + Math.cos(t * 0.19) * 0.06);
  const x2 = W * (0.78 + Math.cos(t * 0.21) * 0.07);
  const y2 = H * (0.74 + Math.sin(t * 0.17) * 0.06);
  drawVignetteGlow(ctx, W, H, x1, y1, Math.max(W, H) * 0.52, pal.cyRgb, a1);
  drawVignetteGlow(ctx, W, H, x2, y2, Math.max(W, H) * 0.48, pal.pkRgb, a2);
}

function drawHoloBokeh(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  t: number,
  pal: HoloPalette,
  glowMul: number,
  bass: number
): void {
  const rgbs = [pal.cyRgb, pal.pkRgb, pal.viRgb];
  for (let i = 0; i < 7; i++) {
    const h1 = hash(i * 11.3 + 7);
    const h2 = hash(i * 19.7 + 3);
    const px = ((((h1 * W + t * (14 + i * 3.5)) % (W + 160)) + (W + 160)) % (W + 160)) - 80;
    const py =
      ((((h2 * H - t * (9 + i * 2.2) + Math.sin(t * 0.7 + i) * 32 * sc) % (H + 140)) + (H + 140)) %
        (H + 140)) -
      70;
    const rad = (48 + hash(i * 5.9) * 76) * sc * (1 + bass * 0.12);
    const breathe = 0.45 + 0.55 * Math.sin(t * 0.8 + i * 1.4);
    const alpha = clamp((0.055 + breathe * 0.045) * glowMul, 0.02, 0.16);
    drawBokehOrb(ctx, px, py, rad, alpha, rgbs[i % 3]);
  }
}

function drawVignetteGlow(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  cx: number,
  cy: number,
  r: number,
  rgb: string,
  a: number
): void {
  if (a <= 0.005 || r <= 2) return;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function drawDust(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  n: number,
  col: string,
  seed = 0,
  a = 0.45
): void {
  // Soft circular starlight motes batched into 3 alpha bands + tiny specular star glints
  ctx.save();
  ctx.fillStyle = col;
  const alphas = [a * 0.34, a * 0.62, a * 0.94];
  for (let band = 0; band < 3; band++) {
    ctx.globalAlpha = alphas[band];
    ctx.beginPath();
    for (let i = band; i < n; i += 3) {
      const h1 = hash(i + seed);
      const h2 = hash(i * 5 + seed);
      const px = (h1 * W + t * (10 + hash(i * 2) * 28)) % W;
      const py = (((h2 * H - t * (6 + hash(i * 3) * 18)) % H) + H) % H;
      const tw = 0.65 + 0.35 * Math.sin(t * (1.8 + hash(i * 9) * 2.5) + i);
      const r = (0.9 + hash(i * 7) * 1.6) * tw;
      ctx.moveTo(px + r, py);
      ctx.arc(px, py, r, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.restore();

  // Subtle 4-point glints on up to 6 brightest starlight motes
  const glintCount = Math.min(6, Math.floor(n / 10));
  for (let i = 0; i < glintCount; i++) {
    const idx = i * 9 + 2;
    const h1 = hash(idx + seed);
    const h2 = hash(idx * 5 + seed);
    const px = (h1 * W + t * (10 + hash(idx * 2) * 28)) % W;
    const py = (((h2 * H - t * (6 + hash(idx * 3) * 18)) % H) + H) % H;
    const tw = Math.max(0, Math.sin(t * 1.6 + i * 1.9));
    if (tw > 0.25) {
      drawStarGlint(ctx, px, py, (7 + tw * 7) * clamp(W / 1920, 0.55, 1.25), t * 0.4 + i, a * tw);
    }
  }
}

function drawBubbles(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  n: number,
  col: string,
  speed: number,
  seed = 0,
  area: [number, number, number, number] = [0, 0, W, H]
): void {
  // Batched into 2 paths (2 stroke() calls instead of N individual arc strokes)
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.35;
  for (let layer = 0; layer < 2; layer++) {
    ctx.globalAlpha = layer === 0 ? 0.32 : 0.62;
    ctx.beginPath();
    for (let i = layer; i < n; i += 2) {
      const r = 3 + hash(i + seed) * 11;
      const yy =
        area[1] +
        area[3] -
        ((hash(i * 3 + seed) * area[3] + t * speed * (0.6 + hash(i + 5) * 0.8)) % (area[3] + 60));
      const xx = area[0] + hash(i * 7 + seed) * area[2] + Math.sin(t * 2 + i) * 12;
      ctx.moveTo(xx + r, yy);
      ctx.arc(xx, yy, r, 0, Math.PI * 2);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawSmoothPath(ctx: CanvasRenderingContext2D, P: [number, number][], closed = true): void {
  ctx.beginPath();
  const n = P.length;
  const mid = (a: [number, number], b: [number, number]): [number, number] => [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
  ];
  const m0 = mid(P[n - 1], P[0]);
  ctx.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const p = P[i];
    const m = mid(p, P[(i + 1) % n]);
    ctx.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  }
  if (closed) ctx.closePath();
}

function drawGlowStroke(
  ctx: CanvasRenderingContext2D,
  fn: () => void,
  col: string,
  lw: number,
  blur = 12,
  a = 0.8
): void {
  // Fast 3-pass concentric alpha glow (avoids software shadowBlur stalls on high-DPI canvases)
  const spread = Math.max(1.5, blur * 0.25);
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.globalAlpha = a * 0.16;
  ctx.lineWidth = lw + spread * 2.4;
  fn();
  ctx.stroke();
  ctx.globalAlpha = a * 0.34;
  ctx.lineWidth = lw + spread;
  fn();
  ctx.stroke();
  ctx.globalAlpha = a;
  ctx.lineWidth = lw;
  fn();
  ctx.stroke();
  ctx.restore();
}

const PROFILE_PTS: [number, number][] = [
  [-0.6, -1.05],
  [-0.1, -1.12],
  [0.25, -0.98],
  [0.38, -0.72],
  [0.41, -0.42],
  [0.43, -0.3],
  [0.58, -0.1],
  [0.45, -0.03],
  [0.47, 0.06],
  [0.53, 0.11],
  [0.45, 0.16],
  [0.5, 0.22],
  [0.41, 0.3],
  [0.33, 0.42],
  [0.14, 0.47],
  [0.12, 0.78],
  [0.3, 1.15],
  [-0.75, 1.15],
  [-0.62, 0.62],
  [-0.78, 0.1],
  [-0.82, -0.5],
];

function drawHoloProfile(
  ctx: CanvasRenderingContext2D,
  cxp: number,
  cyp: number,
  s: number,
  dir: number,
  col: string,
  vi: string,
  t: number,
  alpha = 1
): void {
  const P: [number, number][] = PROFILE_PTS.map((p) => [cxp + p[0] * s * dir, cyp + p[1] * s]);
  ctx.save();
  ctx.globalAlpha = alpha;
  // Echo silhouettes render crisp contour + soft wash without expensive per-scanline clipping
  if (alpha < 0.5) {
    drawSmoothPath(ctx, P);
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = alpha * 0.78;
    ctx.stroke();
    ctx.restore();
    return;
  }

  drawSmoothPath(ctx, P);
  ctx.save();
  ctx.clip();
  const g = ctx.createLinearGradient(cxp - s, cyp - s, cxp + s, cyp + s);
  g.addColorStop(0, col);
  g.addColorStop(1, vi);
  ctx.fillStyle = g;
  ctx.globalAlpha = alpha * 0.14;
  ctx.fillRect(cxp - s, cyp - s * 1.2, s * 2, s * 2.4);
  const off = (t * 40) % 8;
  ctx.globalAlpha = alpha * 0.46;
  for (let y = cyp - s * 1.2; y < cyp + s * 1.2; y += 8) {
    ctx.fillRect(cxp - s, y + off, s * 2, 2.4);
  }
  ctx.restore();
  drawGlowStroke(ctx, () => drawSmoothPath(ctx, P), col, 2.2, 14, alpha * 0.92);
  ctx.fillStyle = KIRO_WHITE;
  ctx.globalAlpha = alpha * 0.75;
  for (let i = 0; i < 16; i++) {
    const p = P[Math.floor(hash(i) * P.length)];
    ctx.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3);
  }
  ctx.restore();
}

function drawSeaGrid(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  t: number,
  amp: number,
  cols: [string, string],
  yoff = 250,
  speed = 420
): void {
  const f = 800 * sc;
  const rows = 22;
  const colsN = 34;
  const hgt = (X: number, Z: number) =>
    amp *
    (Math.sin(X * 0.004 + t * 1.6) * 0.6 +
      Math.sin(Z * 0.006 - t * 2.2) * 0.8 +
      Math.sin((X + Z) * 0.003 + t) * 0.5);
  ctx.save();
  ctx.lineWidth = 1.2;
  for (let r = 0; r < rows; r++) {
    const Z = 120 + r * 160 - ((t * speed) % 160);
    ctx.strokeStyle = cols[r % 2];
    ctx.globalAlpha = clamp(1 - Z / 3800) * 0.78;
    ctx.beginPath();
    for (let c = 0; c <= colsN; c++) {
      const X = -2700 + c * 160;
      const q = proj3D([X, yoff - hgt(X, Z), Z], f, W / 2, H / 2);
      if (c === 0) ctx.moveTo(q[0], q[1]);
      else ctx.lineTo(q[0], q[1]);
    }
    ctx.stroke();
  }
  for (let c = 0; c <= colsN; c += 2) {
    const X = -2700 + c * 160;
    ctx.strokeStyle = cols[0];
    ctx.globalAlpha = 0.24;
    ctx.beginPath();
    for (let r = 0; r < rows; r++) {
      const Z = 120 + r * 160 - ((t * speed) % 160);
      const q = proj3D([X, yoff - hgt(X, Z), Z], f, W / 2, H / 2);
      if (r === 0) ctx.moveTo(q[0], q[1]);
      else ctx.lineTo(q[0], q[1]);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function lemniscate(u: number, a: number): [number, number] {
  const s = Math.sin(u);
  const d = 1 + s * s;
  return [(a * Math.cos(u)) / d, (a * s * Math.cos(u)) / d];
}

// Precomputed projector title particle cloud (clean geometric diamond/orbit cloud around title)
const INTRO_PARTICLES = Array.from({ length: 320 }, (_, i) => ({
  h1: hash(i * 1.3),
  h2: hash(i * 2.7),
  h3: hash(i * 4.1),
}));

const CHAT_WORDS = [
  "在吗",
  "晚安",
  "想你",
  "听见了吗",
  "光在流动",
  "别紧张",
  "梦境同步",
  "星海共振",
  "永远",
  "拉勾",
];

const FLOWER_GARDEN: [number, number, number, number, number, number, number][] = [
  [0.18, 0.48, 8, 3, 5, 130, 0],
  [0.36, 0.36, 11, 4, 7, 165, 1],
  [0.54, 0.52, 9, 2, 6, 145, 2],
  [0.72, 0.35, 13, 5, 8, 170, 0],
  [0.85, 0.54, 10, 3, 6, 125, 1],
  [0.44, 0.66, 7, 2, 4, 100, 3],
  [0.66, 0.68, 12, 5, 7, 110, 2],
];

const CELLO_FULL: [number, number][] = (() => {
  const half: [number, number][] = [
    [0, -1.0],
    [0.42, -0.96],
    [0.6, -0.72],
    [0.58, -0.45],
    [0.38, -0.27],
    [0.36, -0.05],
    [0.6, 0.18],
    [0.74, 0.5],
    [0.66, 0.86],
    [0.38, 1.05],
    [0, 1.1],
  ];
  return half.concat(
    half
      .slice(1, -1)
      .reverse()
      .map((p): [number, number] => [-p[0], p[1]])
  );
})();

// ---------- 18 Holographic MV Scenes ----------

function renderHoloScene(
  ctx: CanvasRenderingContext2D,
  sceneIdx: number,
  W: number,
  H: number,
  sc: number,
  lt: number,
  dur: number,
  audio: KiroAudioFrame,
  pal: HoloPalette,
  glowMul: number
): void {
  const u = clamp(lt / dur);
  const t = audio.t;
  const title = audio.shortTag;
  const isCJK = /[\u4e00-\u9fa5]/.test(title);

  switch (sceneIdx) {
    case 0: {
      // 1. Hologram Projector Intro
      drawSoftBg(ctx, W, H, "#05060f", "#02030a");
      const p = oE(pr(u, 0, 0.55));
      const cyp = H * 0.43;
      drawVignetteGlow(ctx, W, H, W / 2, H * 0.78, 620 * sc, pal.viRgb, 0.25 * p * glowMul);
      const cg = ctx.createLinearGradient(0, H * 0.78, 0, H * 0.14);
      cg.addColorStop(0, `rgba(${pal.cyRgb},${0.22 * glowMul})`);
      cg.addColorStop(1, `rgba(${pal.cyRgb},0)`);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 55 * sc, H * 0.78);
      ctx.lineTo(W / 2 + 55 * sc, H * 0.78);
      ctx.lineTo(W / 2 + 620 * sc * p, H * 0.14);
      ctx.lineTo(W / 2 - 620 * sc * p, H * 0.14);
      ctx.closePath();
      ctx.fill();

      drawGlowStroke(
        ctx,
        () => {
          ctx.beginPath();
          ctx.ellipse(W / 2, H * 0.78, 240 * sc * p, 30 * sc * p, 0, 0, Math.PI * 2);
        },
        pal.cy,
        2,
        14
      );
      drawDashedRing(ctx, W / 2, H * 0.78, 300 * sc * p, t * 0.6, pal.lav, 0.5, 1.2, 36, 0.5);
      drawStarGlint(
        ctx,
        W / 2,
        H * 0.78,
        (42 + audio.beatPulse * 24) * sc * p,
        t * 0.35,
        0.72 * glowMul * p
      );

      for (let colorPass = 0; colorPass < 2; colorPass++) {
        ctx.fillStyle = colorPass === 0 ? pal.cy : pal.pk;
        ctx.globalAlpha = colorPass === 0 ? 0.74 : 0.82;
        for (let i = 0; i < INTRO_PARTICLES.length; i++) {
          if ((i % 3 === 0 ? 1 : 0) !== colorPass) continue;
          const pt = INTRO_PARTICLES[i];
          const sx0 = W / 2 + (pt.h1 - 0.5) * W * 1.1;
          const sy0 = H * 0.78 + (pt.h2 - 0.2) * 240 * sc;
          const tx = W / 2 + (pt.h3 - 0.5) * 680 * sc;
          const ty = cyp + (pt.h2 - 0.5) * 165 * sc;
          const pu = oE(clamp((u * 1.4 - pt.h1 * 0.45) / 0.55));
          const px = lerp(sx0, tx, pu) + Math.sin(t * 3 + i) * 2 * (1 - pu);
          const py = lerp(sy0, ty, pu);
          ctx.fillRect(px - 1.2, py - 1.2, 2.5, 2.5);
        }
      }
      ctx.globalAlpha = 1;

      const fSize = (isCJK ? 150 : 140) * sc;
      const titleFont = isCJK ? fontCJK(900, fSize) : fontDisplay(900, fSize);
      const titleW = measureCachedText(ctx, title, titleFont);
      const titleFit = titleW > W * 0.84 ? (W * 0.84) / titleW : 1;
      drawHoloText(ctx, title, W / 2, cyp, titleFont, fSize, t, pal, {
        alpha: pr(u, 0.22, 0.5),
        glow: 0.75 * glowMul,
        scale: titleFit * (1 + 0.04 * audio.beatPulse),
      });
      drawWord(
        ctx,
        "HOLOGRAPHIC  VISUAL",
        W / 2,
        cyp + 135 * sc,
        fontDisplay(300, 32 * sc),
        32 * sc,
        {
          col: pal.lav,
          track: 8 * sc,
          reveal: (i) => oE(pr(u, 0.2 + i * 0.015, 0.4 + i * 0.015)),
        }
      );
      drawDecodeLabel(
        ctx,
        `${audio.songArtist}  ::  PROJECTION ONLINE`,
        W / 2,
        H * 0.78 + 56 * sc,
        pr(u, 0.1, 0.5),
        t,
        pal.lav,
        14 * sc,
        "center"
      );
      break;
    }

    case 1: {
      // 2. 10 Orbiting 3D Hologram Glass Screens
      drawSoftBg(ctx, W, H, "#070818", "#020309");
      drawDust(ctx, W, H, t, 75, pal.lav, 3, 0.4);
      const rot = lt * 0.38;
      const N = 10;
      const f = 1000 * sc;
      const R = 820;
      const items = Array.from({ length: N }, (_, k) => {
        const a = rot + (k / N) * Math.PI * 2;
        return {
          k,
          a,
          px: Math.sin(a) * R,
          pz: Math.cos(a) * R + 1250,
          py: (k % 2 ? -145 : 130) + Math.sin(t + k) * 20,
        };
      }).sort((a, b) => b.pz - a.pz);

      for (const it of items) {
        const hl = audio.beatPulse > 0.45 && it.k === audio.beatIdx % N;
        const w = 390;
        const h = 230;
        const C4 = [
          [-w / 2, -h / 2],
          [w / 2, -h / 2],
          [w / 2, h / 2],
          [-w / 2, h / 2],
        ].map(([ax, ay]) => {
          const r = rotY([ax, ay, 0], -it.a);
          return proj3D([r[0] + it.px, r[1] + it.py, r[2] + it.pz], f, W / 2, H / 2);
        });
        const L = (uu: number, vv: number): [number, number] => [
          lerp(lerp(C4[0][0], C4[1][0], uu), lerp(C4[3][0], C4[2][0], uu), vv),
          lerp(lerp(C4[0][1], C4[1][1], uu), lerp(C4[3][1], C4[2][1], uu), vv),
        ];

        ctx.save();
        ctx.beginPath();
        C4.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath();
        ctx.fillStyle = hl ? `rgba(${pal.cyRgb},0.16)` : `rgba(${pal.viRgb},0.08)`;
        ctx.fill();
        ctx.strokeStyle = hl ? pal.cy : pal.lav;
        ctx.lineWidth = hl ? 2 : 1.1;
        ctx.stroke();
        ctx.clip();

        const mode = it.k % 3;
        if (mode === 0) {
          ctx.lineWidth = 2;
          ctx.globalAlpha = 0.7;
          for (let pass = 0; pass < 2; pass++) {
            ctx.strokeStyle = pass === 0 ? pal.cy : pal.lav;
            ctx.beginPath();
            for (let i = 0; i < 8; i++) {
              if ((i === 0 ? 0 : 1) !== pass) continue;
              const a = L(0.08, 0.16 + i * 0.09);
              const b = L(
                0.08 + 0.84 * (0.25 + 0.75 * hash(i + it.k * 9 + Math.floor(t * 2))),
                0.16 + i * 0.09
              );
              ctx.moveTo(a[0], a[1]);
              ctx.lineTo(b[0], b[1]);
            }
            ctx.stroke();
          }
        } else if (mode === 1) {
          ctx.lineWidth = 2.6;
          ctx.globalAlpha = 0.82;
          for (let pass = 0; pass < 2; pass++) {
            ctx.strokeStyle = pass === 0 ? pal.pk : pal.cy;
            ctx.beginPath();
            for (let i = 0; i < 20; i++) {
              if ((i % 4 === 0 ? 0 : 1) !== pass) continue;
              const v = audio.spec[(i * 2 + it.k) % 48];
              const a = L(0.08 + i * 0.044, 0.9);
              const b = L(0.08 + i * 0.044, 0.9 - v * 0.74);
              ctx.moveTo(a[0], a[1]);
              ctx.lineTo(b[0], b[1]);
            }
            ctx.stroke();
          }
        } else {
          const midPt = L(0.5, 0.5);
          ctx.fillStyle = pal.cy;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.moveTo(midPt[0] - 12 * sc, midPt[1] - 16 * sc);
          ctx.lineTo(midPt[0] + 18 * sc, midPt[1]);
          ctx.lineTo(midPt[0] - 12 * sc, midPt[1] + 16 * sc);
          ctx.fill();
        }
        ctx.restore();
      }
      drawVignetteGlow(ctx, W, H, W / 2, H / 2, 460 * sc, pal.cyRgb, 0.14 * glowMul);
      drawGlowStroke(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(W / 2 - 48 * sc, H / 2 - 72 * sc);
          ctx.lineTo(W / 2 + 72 * sc, H / 2);
          ctx.lineTo(W / 2 - 48 * sc, H / 2 + 72 * sc);
          ctx.closePath();
        },
        pal.cy,
        3.5,
        14
      );
      break;
    }

    case 2: {
      // 3. Rising Neon Chat Bubbles & Bandwidth Meter
      drawSoftBg(ctx, W, H, "#06071a", "#020309");
      const spd = 290 + audio.bass * 180;
      for (let i = 0; i < 34; i++) {
        const side = i % 2;
        const y0 = H + 70 - ((i * 110 + lt * spd + hash(i) * 55) % (H + 340));
        const bSc = lerp(0.55, 1.08, clamp(y0 / H)) * sc;
        const txt = CHAT_WORDS[i % CHAT_WORDS.length];
        const qFontSize = Math.max(10, Math.round((21 * bSc) / 2) * 2);
        const bubbleFont = fontCJK(500, qFontSize);
        ctx.save();
        ctx.font = bubbleFont;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        const tw = measureCachedText(ctx, txt, bubbleFont);
        const bw = Math.max((150 + hash(i * 3) * 180) * bSc, tw + 44 * bSc);
        const bh = 54 * bSc;
        const xx = side
          ? W / 2 + 54 * sc + hash(i * 5) * 300 * sc
          : W / 2 - 54 * sc - bw - hash(i * 5) * 300 * sc;
        ctx.globalAlpha = clamp(y0 / 260) * clamp((H - y0 + 260) / 360) * 0.88;
        drawRoundedRect(ctx, xx, y0, bw, bh, bh / 2);
        if (side) {
          ctx.fillStyle = `rgba(${pal.viRgb},0.32)`;
          ctx.fill();
        } else {
          ctx.strokeStyle = pal.cy;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        ctx.fillStyle = pal.white;
        ctx.fillText(txt, xx + 22 * bSc, y0 + bh * 0.52);
        ctx.restore();
      }
      const n = Math.floor(lerp(0, 999, oC(u)));
      drawWord(
        ctx,
        String(n).padStart(3, "0"),
        W / 2,
        H / 2 - 32 * sc,
        fontDisplay(900, 240 * sc),
        240 * sc,
        {
          col: pal.white,
          stroke: true,
          lw: 2,
        }
      );
      drawDecodeLabel(
        ctx,
        `SIGNALS  ×  ${n}`,
        W / 2,
        H / 2 + 95 * sc,
        1,
        t,
        pal.lav,
        16 * sc,
        "center"
      );
      ctx.fillStyle = `rgba(${pal.cyRgb},0.22)`;
      ctx.fillRect(W / 2 - 260 * sc, H / 2 + 130 * sc, 520 * sc, 8 * sc);
      ctx.fillStyle = pal.cy;
      ctx.fillRect(W / 2 - 260 * sc, H / 2 + 130 * sc, 520 * sc * oE(u), 8 * sc);
      break;
    }

    case 3: {
      // 4. Dual Holographic Scanline Profiles + Heart Burst + ECG
      drawSoftBg(ctx, W, H, "#0b0716", "#020309");
      drawDust(ctx, W, H, t, 55, pal.pk, 7, 0.35);
      const pSc = 240 * sc;
      const kissU = 0.45;
      const dist =
        lerp(240 * sc, 0, ioC(pr(u, 0, kissU))) +
        (u > kissU ? Math.sin((u - kissU) * 8) * 5 * sc : 0);
      const cyp = H * 0.48;
      drawVignetteGlow(
        ctx,
        W,
        H,
        W / 2,
        cyp,
        620 * sc,
        pal.pkRgb,
        (0.14 + 0.35 * dec(u, kissU, 4)) * glowMul
      );

      for (let e = 2; e >= 0; e--) {
        const ae = e ? 0.22 : 1;
        const de = dist + e * 22 * sc;
        drawHoloProfile(
          ctx,
          W / 2 - 0.5 * pSc - de / 2,
          cyp,
          pSc,
          1,
          pal.cy,
          pal.vi,
          t - e * 0.1,
          ae
        );
        drawHoloProfile(
          ctx,
          W / 2 + 0.5 * pSc + de / 2,
          cyp,
          pSc,
          -1,
          pal.pk,
          pal.vi,
          t - e * 0.1,
          ae
        );
      }

      const lpX = W / 2;
      const lpY = cyp + 0.15 * pSc;
      if (u >= kissU) {
        const l = (u - kissU) / (1 - kissU);
        const burstAlpha = clamp(1.4 - l * 1.2);
        const burstScale = oE(clamp(l * 1.4)) * 310;
        const liftY = l * 28 * sc;
        ctx.globalAlpha = burstAlpha;
        for (let pass = 0; pass < 2; pass++) {
          ctx.fillStyle = pass === 0 ? pal.white : pal.pk;
          for (let i = pass; i < 120; i += 2) {
            const ang = (i / 120) * Math.PI * 2;
            const hp = heartPt(ang);
            const r = (36 + burstScale * (0.7 + hash(i) * 0.5)) * sc;
            ctx.fillRect(lpX + hp[0] * r - 2, lpY + hp[1] * r - 2 - liftY, 3.6, 3.6);
          }
        }
        ctx.globalAlpha = 1;
        drawHeart(
          ctx,
          lpX,
          lpY - 205 * sc,
          30 * sc * oB(clamp(l * 3)) * (1 + 0.12 * audio.beatPulse),
          pal.pk
        );
      }

      // Live glowing ECG heartbeat trace below
      const X0 = W * 0.18;
      const X1 = W * 0.82;
      const Y = H * 0.76;
      drawGlowStroke(
        ctx,
        () => {
          ctx.beginPath();
          for (let i = 0; i <= 220; i++) {
            const px = lerp(X0, X1, i / 220);
            const tt = t - (1 - i / 220) * 2.4;
            const ph = (((tt / audio.bp) % 1) + 1) % 1;
            const y =
              ph < 0.12 ? -Math.sin((ph / 0.12) * Math.PI) * (58 + 25 * audio.bass) * sc : 0;
            if (i === 0) ctx.moveTo(px, Y + y);
            else ctx.lineTo(px, Y + y);
          }
        },
        pal.pk,
        2.1,
        10,
        0.92
      );
      break;
    }

    case 4: {
      // 5. Deep Sea Volumetric Light Shafts + Depth Gauge + Sinking Orbs
      drawSoftBg(ctx, W, H, mixHex("#123a8a", "#05081c", u), mixHex("#050a24", "#010206", u));
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 7; i++) {
        const bx = W * (0.14 + i * 0.12) + Math.sin(t * 0.7 + i) * 55 * sc;
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, `rgba(${pal.cyRgb},${0.16 * (1 - u * 0.6) * glowMul})`);
        g.addColorStop(1, `rgba(${pal.cyRgb},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(bx - 28 * sc, 0);
        ctx.lineTo(bx + 28 * sc, 0);
        ctx.lineTo(bx + (200 + i * 18) * sc, H);
        ctx.lineTo(bx + 70 * sc, H);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      drawDust(ctx, W, H, t * 2.5, 110, pal.lav, 11, 0.42);
      drawBubbles(ctx, W, H, t, 60, pal.cy, 130 * sc, 3);
      drawSeaGrid(ctx, W, H, sc, t * 0.4, 48 + audio.bass * 45, [pal.vi, pal.lav], 290, 140);

      // Right-hand depth gauge ruler
      const depth = Math.floor(lerp(0, 420, ioC(u)));
      const rx = W - 125 * sc;
      ctx.save();
      ctx.strokeStyle = pal.lav;
      ctx.fillStyle = pal.lav;
      ctx.globalAlpha = 0.68;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rx, H * 0.14);
      ctx.lineTo(rx, H * 0.86);
      ctx.stroke();
      for (let k = -8; k < 22; k++) {
        const v = Math.floor(depth / 20) * 20 + k * 20;
        const yy = H / 2 + (v - depth) * 3.5 * sc;
        if (yy < H * 0.14 || yy > H * 0.86) continue;
        ctx.beginPath();
        ctx.moveTo(rx, yy);
        ctx.lineTo(rx + (v % 100 ? 9 : 20) * sc, yy);
        ctx.stroke();
        if (v % 100 === 0) {
          ctx.font = fontMono(11 * sc);
          ctx.fillText(`${v}m`, rx + 24 * sc, yy + 4);
        }
      }
      ctx.restore();
      drawDecodeLabel(
        ctx,
        `DEPTH ${String(depth).padStart(4, "0")} m`,
        rx - 18 * sc,
        H / 2 + 5,
        1,
        t,
        pal.cy,
        14 * sc,
        "right"
      );

      // Twin tethered sinking orbs
      const yy = lerp(H * 0.3, H * 0.58, oC(u));
      const sway = Math.sin(t * 1.4) * 38 * sc;
      for (const [dx, col] of [
        [-52 * sc, pal.cy],
        [52 * sc, pal.pk],
      ] as [number, string][]) {
        for (let k = 6; k >= 0; k--) {
          ctx.fillStyle = col;
          ctx.globalAlpha = k ? 0.13 : 1;
          ctx.beginPath();
          ctx.arc(
            W / 2 + dx + sway,
            yy - k * 15 * sc,
            (k ? 19 - k * 1.8 : 16) * sc,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = pal.white;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 36 * sc + sway, yy);
      ctx.lineTo(W / 2 + 36 * sc + sway, yy);
      ctx.stroke();
      break;
    }

    case 5: {
      // 6. 3D Perspective Wave Flood Grid + Rising Clip-Fill Typography
      drawSoftBg(ctx, W, H, "#060a22", "#010205");
      drawSeaGrid(
        ctx,
        W,
        H,
        sc,
        t,
        65 + 45 * audio.bass + 25 * audio.beatPulse,
        [pal.cy, pal.lav],
        220,
        560
      );
      const fSize = 115 * sc;
      const font = fontDisplay(900, fSize);
      const labelTxt = "BACK IN YOUR FLOOD";
      drawWord(ctx, labelTxt, W / 2, H * 0.38, font, fSize, {
        col: pal.white,
        stroke: true,
        lw: 2,
      });
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, H * 0.38 + 65 * sc - 145 * sc * oE(u), W, 320 * sc);
      ctx.clip();
      drawWord(ctx, labelTxt, W / 2, H * 0.38, font, fSize, {
        col: makeHoloGrad(ctx, 0, H * 0.3, W, H * 0.5, t, pal),
      });
      ctx.restore();
      drawDecodeLabel(
        ctx,
        `FLOOD LEVEL  ${Math.floor(oE(u) * 100)}%`,
        W / 2,
        H * 0.38 + 100 * sc,
        1,
        t,
        pal.cy,
        15 * sc,
        "center"
      );
      break;
    }

    case 6: {
      // 7. Neon Compass Rose -> 4D Rotating Tesseract Hypercube
      drawSoftBg(ctx, W, H, "#070818", "#020309");
      drawDust(ctx, W, H, t, 65, pal.lav, 13, 0.35);
      const cxp = W / 2;
      const cyp = H * 0.48;
      if (u < 0.45) {
        const R = 280 * sc;
        drawTicks(ctx, cxp, cyp, R, 110, 9 * sc, t * 0.2, pal.lav, 0.7);
        drawDashedRing(ctx, cxp, cyp, R + 52 * sc, -t * 0.4, pal.cy, 0.6, 2, 42, 0.4);
        drawGlowStroke(
          ctx,
          () => {
            ctx.beginPath();
            ctx.arc(cxp, cyp, R - 18 * sc, 0, Math.PI * 2);
          },
          pal.cy,
          2,
          12
        );
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.translate(cxp, cyp);
          ctx.rotate((i * Math.PI) / 2);
          ctx.fillStyle = i % 2 ? `rgba(${pal.viRgb},0.5)` : `rgba(${pal.cyRgb},0.5)`;
          ctx.beginPath();
          ctx.moveTo(0, -R + 34 * sc);
          ctx.lineTo(20 * sc, 0);
          ctx.lineTo(-20 * sc, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        const snapAngles = [-Math.PI / 2, Math.PI / 2, Math.PI, 0];
        const na = snapAngles[audio.beatInBar % 4];
        ctx.save();
        ctx.translate(cxp, cyp);
        ctx.rotate(na + Math.PI / 2 + Math.sin(t * 20) * 0.04 * audio.beatPulse);
        ctx.fillStyle = pal.pk;
        ctx.beginPath();
        ctx.moveTo(0, -R + 60 * sc);
        ctx.lineTo(12 * sc, 0);
        ctx.lineTo(-12 * sc, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        drawMarkSeal(ctx, cxp, cyp, 58 * sc, t, pal.white, 1, { disc: "#05060f" });
      } else {
        // Genuine 4D-to-3D-to-2D Tesseract rotating in XW & YZ planes
        const a1 = t * 1.1;
        const a2 = t * 0.72;
        const tessSc = 195 * sc * (1 + 0.08 * audio.beatPulse + 0.08 * audio.bass);
        drawWord(ctx, "4D", cxp, cyp, fontDisplay(900, 400 * sc), 400 * sc, {
          col: pal.vi,
          stroke: true,
          lw: 2,
          scale: 1 + 0.03 * Math.sin(t * 3),
        });
        const P: [[number, number], number][] = TESS.v.map(([a0, b0, c0, d0]) => {
          const a = a0 * Math.cos(a1) - d0 * Math.sin(a1);
          const d = a0 * Math.sin(a1) + d0 * Math.cos(a1);
          const b = b0 * Math.cos(a2) - c0 * Math.sin(a2);
          const c = b0 * Math.sin(a2) + c0 * Math.cos(a2);
          const k = 2.4 / (3 - d);
          const p3: Vec3 = rotX(rotY([a * k, b * k, c * k], t * 0.42), 0.42);
          return [
            proj3D([p3[0] * tessSc, p3[1] * tessSc, p3[2] * tessSc + 1100], 1100 * sc, cxp, cyp),
            d,
          ];
        });
        // Batched outer/inner 4D Tesseract edges (2 draw calls instead of 32)
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.strokeStyle = pal.cy;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (const [i, j] of TESS.e) {
          if (P[i][1] < 0 && P[j][1] < 0) continue;
          ctx.moveTo(P[i][0][0], P[i][0][1]);
          ctx.lineTo(P[j][0][0], P[j][0][1]);
        }
        ctx.stroke();

        ctx.strokeStyle = pal.pk;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (const [i, j] of TESS.e) {
          if (!(P[i][1] < 0 && P[j][1] < 0)) continue;
          ctx.moveTo(P[i][0][0], P[i][0][1]);
          ctx.lineTo(P[j][0][0], P[j][0][1]);
        }
        ctx.stroke();
        ctx.restore();

        // Glowing holographic vertex nodes
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = pal.cy;
        ctx.globalAlpha = 0.45 * glowMul;
        ctx.beginPath();
        for (const [q] of P) {
          ctx.moveTo(q[0] + 6 * sc, q[1]);
          ctx.arc(q[0], q[1], 6 * sc, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();

        ctx.globalAlpha = 1;
        ctx.fillStyle = pal.white;
        for (const [q] of P) ctx.fillRect(q[0] - 2.5, q[1] - 2.5, 5, 5);
        drawDecodeLabel(
          ctx,
          "TESSERACT  ::  x · y · z · w",
          cxp,
          cyp + 280 * sc,
          1,
          t,
          pal.lav,
          15 * sc,
          "center"
        );
      }
      break;
    }

    case 7: {
      // 8. Infinity Bernoulli Lemniscate Neon Silk Ribbon + Particle Stream
      drawSoftBg(ctx, W, H, "#090717", "#020309");
      const a = 540 * sc;
      const cyp = H * 0.48;
      drawVignetteGlow(ctx, W, H, W / 2, cyp, 540 * sc, pal.viRgb, 0.16 * glowMul);

      // Luminous silk ribbon underlay beneath particle stream
      drawGlowStroke(
        ctx,
        () => {
          ctx.beginPath();
          for (let i = 0; i <= 140; i++) {
            const p = lemniscate((i / 140) * Math.PI * 2, a);
            if (i === 0) ctx.moveTo(W / 2 + p[0], cyp + p[1]);
            else ctx.lineTo(W / 2 + p[0], cyp + p[1]);
          }
          ctx.closePath();
        },
        pal.cy,
        1.8 * sc,
        12,
        0.55
      );

      const cols = [pal.cy, pal.vi, pal.pk];
      for (let cIdx = 0; cIdx < 3; cIdx++) {
        ctx.fillStyle = cols[cIdx];
        ctx.globalAlpha = 0.72;
        for (let i = cIdx; i < 300; i += 3) {
          const ang = (i / 300) * Math.PI * 2 + t * 1.15;
          const p = lemniscate(ang, a + (hash(i) - 0.5) * 28 * sc);
          const hd = (i % 50) / 50;
          const s = (1.5 + hd * 2.8) * sc;
          ctx.fillRect(W / 2 + p[0] - s / 2, cyp + p[1] - s / 2, s, s);
        }
      }
      ctx.globalAlpha = 1;
      drawHoloText(ctx, "FOREVER ∞", W / 2, cyp, fontDisplay(900, 130 * sc), 130 * sc, t, pal, {
        alpha: 0.92,
        glow: 0.7 * glowMul,
        scale: 1 + 0.05 * audio.beatPulse,
        track: 6 * sc,
      });
      drawDecodeLabel(
        ctx,
        `LOOP ${String(Math.floor(t * 37)).padStart(4, "0")}  ::  ∞`,
        W / 2,
        cyp + 140 * sc,
        1,
        t,
        pal.lav,
        15 * sc,
        "center"
      );
      break;
    }

    case 8: {
      // 9. Dual-Trace ECG Heartbeat Sync + Circular O2 Gauge
      drawSoftBg(ctx, W, H, "#080716", "#020309");
      const X0 = W * 0.08;
      const X1 = W * 0.92;
      const sync = oE(pr(u, 0, 0.55));
      const merge = oE(pr(u, 0.45, 0.75));
      const beatWave = (tt: number, off: number) => {
        const ph = ((((tt - off) / audio.bp) % 1) + 1) % 1;
        return ph < 0.1
          ? -Math.sin((ph / 0.1) * Math.PI)
          : ph < 0.16
            ? Math.sin(((ph - 0.1) / 0.06) * Math.PI) * 0.3
            : 0;
      };
      const traces: [string, number, number][] = [
        [pal.pk, -1, 0],
        [pal.cy, 1, lerp(0.35, 0, sync) * audio.bp],
      ];
      traces.forEach(([col, side, off]) => {
        const yb = H * 0.48 + side * 125 * sc * (1 - merge);
        const amp = (115 + 35 * audio.bass) * sc;
        drawGlowStroke(
          ctx,
          () => {
            ctx.beginPath();
            for (let i = 0; i <= 220; i++) {
              const px = lerp(X0, X1, i / 220);
              const tt = t - (1 - i / 220) * 2.8;
              const y = yb + beatWave(tt, off) * amp;
              if (i === 0) ctx.moveTo(px, y);
              else ctx.lineTo(px, y);
            }
          },
          col,
          2.6,
          12,
          0.92
        );
        const endY = yb + beatWave(t, off) * amp;
        drawStarGlint(ctx, X1, endY, (18 + audio.beatPulse * 14) * sc, t, 0.85 * glowMul);
      });

      drawHeart(ctx, W / 2, H * 0.22, 26 * sc * (1 + 0.24 * audio.beatPulse), pal.pk);
      drawDecodeLabel(
        ctx,
        `SYNC  ${Math.round(lerp(37, 100, sync))}%`,
        W / 2,
        H * 0.22 + 52 * sc,
        1,
        t,
        pal.white,
        16 * sc,
        "center"
      );

      // Circular O2 gauge
      const o2 = Math.round(lerp(100, 68, u));
      const ox = W * 0.84;
      const oy = H * 0.68;
      const oR = 72 * sc;
      ctx.save();
      ctx.strokeStyle = `rgba(${pal.viRgb},0.3)`;
      ctx.lineWidth = 8 * sc;
      ctx.beginPath();
      ctx.arc(ox, oy, oR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = pal.cy;
      ctx.beginPath();
      ctx.arc(ox, oy, oR, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * o2) / 100);
      ctx.stroke();
      ctx.restore();
      drawWord(ctx, `${o2}%`, ox, oy - 4 * sc, fontDisplay(900, 34 * sc), 34 * sc, {
        col: pal.white,
      });
      drawDecodeLabel(ctx, "O2", ox, oy + 34 * sc, 1, t, pal.cy, 13 * sc, "center");
      drawWord(ctx, "SYNC", W / 2, H * 0.48, fontDisplay(900, 320 * sc), 320 * sc, {
        col: pal.lav,
        stroke: true,
        lw: 1.2,
        scale: 1 + 0.03 * audio.beatPulse,
      });
      break;
    }

    case 9: {
      // 10. mFlow: Part 1 giant holographic「流」dissolving into particle river -> Part 2 Dream's End Ring Tunnel
      drawSoftBg(ctx, W, H, "#070818", "#020309");
      if (u < 0.36) {
        const dis = pr(u, 0.14, 0.36);
        if (dis < 1) {
          drawHoloText(ctx, "流", W / 2, H / 2, fontCJK(900, 380 * sc), 380 * sc, t, pal, {
            alpha: (1 - dis) * oE(pr(u, 0, 0.1)),
            scale: 1 + 0.08 * u,
            glow: 0.7 * glowMul,
          });
        }
        if (dis > 0) {
          const ps = 3 * sc;
          for (let pass = 0; pass < 2; pass++) {
            ctx.fillStyle = pass === 0 ? pal.pk : pal.cy;
            for (let i = 0; i < 240; i++) {
              if ((i % 3 === 0 ? 0 : 1) !== pass) continue;
              const h1 = hash(i * 1.7);
              const h2 = hash(i * 3.1 + 7);
              const h3 = hash(i * 5.3 + 19);
              const qx = W / 2 + (h1 - 0.5) * 320 * sc;
              const qy = H / 2 + (h2 - 0.5) * 320 * sc;
              const l = Math.max(0, dis * 1.35 - h3 * 0.4);
              const px = qx + l * l * 920 * sc * (0.6 + h3) + Math.sin(qy * 0.02 + t * 4) * 20 * l;
              const py = qy + Math.sin(qx * 0.01 + t * 3) * 42 * l;
              ctx.globalAlpha = 0.85 * (1 - clamp(l * 0.85));
              ctx.fillRect(px, py, ps, ps);
            }
          }
          ctx.globalAlpha = 1;
        }
      } else {
        const lt2 = (u - 0.36) * dur;
        const f = 800 * sc;
        const R = 540;
        const N = 12;
        const sp = 290;
        const travel = lt2 * (980 + audio.bass * 420);
        drawVignetteGlow(
          ctx,
          W,
          H,
          W / 2,
          H / 2,
          (320 + lt2 * 90) * sc,
          "255,255,255",
          0.16 * glowMul
        );

        const rings = Array.from({ length: N }, (_, i) => ({
          i,
          z: ((((i * sp - travel) % (N * sp)) + N * sp) % (N * sp)) + 90,
        })).sort((a, b) => b.z - a.z);

        const cols = [pal.cy, pal.vi, pal.pk];
        const ringTxt = `${title} · DREAM’S END · `;
        let textRingsDrawn = 0;
        for (let ri = 0; ri < rings.length; ri++) {
          const { i, z } = rings[ri];
          const r = (f * R) / z;
          if (r > Math.max(W, H) * 0.95) continue;
          const a =
            clamp((N * sp - z) / (N * sp * 0.6)) * clamp((Math.max(W, H) * 0.95 - r) / (320 * sc));
          if (a <= 0.02) continue;
          const col = cols[i % 3];
          ctx.strokeStyle = col;
          ctx.globalAlpha = a;
          ctx.lineWidth = Math.max(1, (f * 3) / z);
          ctx.beginPath();
          ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2);
          ctx.stroke();
          // Render circular typography only on the frontmost readable rings with quantized font sizes
          const fs = Math.round((f * 30) / z / 2) * 2;
          if (ri >= rings.length - 6 && textRingsDrawn < 5 && fs >= 10 && r > 65 * sc && a > 0.14) {
            textRingsDrawn++;
            drawCircularText(
              ctx,
              ringTxt,
              W / 2,
              H / 2,
              r * 0.88,
              (i % 2 ? 1 : -1) * lt2 * 0.6 + i,
              fontCJK(500, fs),
              col,
              a * 0.88
            );
          }
        }
        ctx.globalAlpha = 1;
        const starCols = [pal.cy, pal.pk, pal.white];
        for (let ci = 0; ci < 3; ci++) {
          ctx.fillStyle = starCols[ci];
          ctx.globalAlpha = 0.68;
          for (let i = ci; i < 180; i += 3) {
            const a = hash(i) * Math.PI * 2;
            const ph = (hash(i * 3) + lt2 * 0.55) % 1;
            const r = 820 * sc * (1 - ph) * (1 - ph);
            ctx.fillRect(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r * 0.7, 2.6, 2.6);
          }
        }
        ctx.globalAlpha = 1;
      }
      break;
    }

    case 10: {
      // 11. mLayers: Stacked 3D Memory Layer Cards Collecting into Neon Pocket (千层口袋)
      drawSoftBg(ctx, W, H, "#080716", "#020309");
      drawDust(ctx, W, H, t, 60, pal.lav, 21, 0.35);
      const into = u >= 0.52;
      if (into) {
        const pu = oE(pr(u, 0.52, 0.64));
        ctx.save();
        ctx.globalAlpha = pu;
        ctx.strokeStyle = pal.cy;
        ctx.lineWidth = 2.6;
        drawRoundedRect(ctx, W / 2 - 220 * sc, H * 0.6, 440 * sc, 195 * sc, 34 * sc);
        ctx.stroke();
        ctx.setLineDash([8 * sc, 8 * sc]);
        drawRoundedRect(ctx, W / 2 - 202 * sc, H * 0.62, 404 * sc, 160 * sc, 26 * sc);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(W / 2 - 220 * sc, H * 0.64);
        ctx.quadraticCurveTo(W / 2, H * 0.71, W / 2 + 220 * sc, H * 0.64);
        ctx.stroke();
        ctx.restore();
        drawDecodeLabel(
          ctx,
          "POCKET  ::  COLLECTED",
          W / 2,
          H * 0.6 - 16 * sc,
          pu,
          t,
          pal.cy,
          14 * sc,
          "center"
        );
      }

      const N = 6;
      const layerNum = Math.floor(lerp(1, 1000, oC(pr(u, 0, 0.52))));
      for (let k = N - 1; k >= 0; k--) {
        const z = k * 125 - ((lt * 70) % 125);
        const s = 880 / (880 + z);
        const cw = 460 * sc * s;
        const ch = 258 * sc * s;
        let cxp = W / 2 + 100 * sc + k * 58 * sc * s;
        let cyp = H * 0.4 - k * 34 * sc * s;
        let sc2 = 1;
        let a = clamp(1 - k * 0.13);
        if (into) {
          const ku = ioC(pr(u, 0.52 + (N - 1 - k) * 0.06, 0.68 + (N - 1 - k) * 0.06));
          cxp = lerp(cxp, W / 2, ku);
          cyp = lerp(cyp, H * 0.72, ku);
          sc2 = lerp(1, 0.26, ku);
          a *= 1 - ku * 0.88;
        }
        if (a <= 0.02) continue;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(cxp, cyp);
        ctx.scale(sc2, sc2);
        ctx.rotate(-0.06);
        ctx.fillStyle = k === 0 ? `rgba(${pal.cyRgb},0.14)` : `rgba(${pal.viRgb},0.12)`;
        ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
        ctx.strokeStyle = k === 0 ? pal.cy : pal.lav;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(-cw / 2, -ch / 2, cw, ch);
        // Inner stylized memory waveform / rings
        ctx.strokeStyle = k % 2 ? pal.pk : pal.cy;
        ctx.globalAlpha = a * 0.65;
        ctx.beginPath();
        for (let i = 0; i <= 36; i++) {
          const px = -cw * 0.42 + (i / 36) * cw * 0.84;
          const py = Math.sin(i * 0.45 + t * 3 + k) * ch * 0.22 * (0.4 + audio.rms);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        drawDecodeLabel(
          ctx,
          `LAYER ${String(Math.max(1, layerNum - k)).padStart(4, "0")}`,
          -cw / 2 + 12 * sc,
          -ch / 2 - 10 * sc,
          1,
          t,
          pal.lav,
          11 * sc
        );
        ctx.restore();
      }

      drawWord(ctx, "千层", W * 0.2, H * 0.38, fontCJK(900, 150 * sc), 150 * sc, {
        col: pal.white,
        stroke: true,
        lw: 1.6,
      });
      drawDecodeLabel(
        ctx,
        `LAYERS  ${layerNum} / 1000`,
        W * 0.2,
        H * 0.38 + 106 * sc,
        1,
        t,
        pal.lav,
        15 * sc,
        "center"
      );
      break;
    }

    case 11: {
      // 12. mStart: 300 Scattered Squares Snapping to Grid + Rosette/SpiroRig + Play -> Checkmark (第一笔 / 善后)
      drawSoftBg(ctx, W, H, "#070818", "#020309");
      const cu = oE(pr(u, 0.5, 0.88));
      const sqCols = [pal.cy, pal.vi, pal.pk, pal.white];
      const halfSq = 3.5 * sc;
      const fullSq = 7 * sc;
      ctx.save();
      ctx.globalAlpha = 0.82;
      for (let cIdx = 0; cIdx < 4; cIdx++) {
        ctx.fillStyle = sqCols[cIdx];
        if (cu > 0.96) {
          for (let i = cIdx; i < 220; i += 4) {
            const sx = hash(i) * W;
            const sy = H * 0.14 + hash(i + 300) * H * 0.72;
            const a = hash(i + 600) * Math.PI * 2;
            const gx = W * 0.62 + ((i % 20) - 10) * 26 * sc;
            const gy = H * 0.28 + Math.floor(i / 20) * 26 * sc;
            const px = lerp(sx + Math.sin(t * 2 + a) * 26 * sc, gx, cu);
            const py = lerp(sy + Math.cos(t * 2 + a) * 26 * sc, gy, cu);
            ctx.fillRect(px - halfSq, py - halfSq, fullSq, fullSq);
          }
        } else {
          // Single batched polygon path per color (4 fills total instead of 220 save/rotate/restore calls)
          ctx.beginPath();
          for (let i = cIdx; i < 220; i += 4) {
            const sx = hash(i) * W;
            const sy = H * 0.14 + hash(i + 300) * H * 0.72;
            const a = hash(i + 600) * Math.PI * 2;
            const gx = W * 0.62 + ((i % 20) - 10) * 26 * sc;
            const gy = H * 0.28 + Math.floor(i / 20) * 26 * sc;
            const px = lerp(sx + Math.sin(t * 2 + a) * 26 * sc, gx, cu);
            const py = lerp(sy + Math.cos(t * 2 + a) * 26 * sc, gy, cu);
            const rotA = (a + t) * (1 - cu);
            const cR = Math.cos(rotA) * halfSq;
            const sR = Math.sin(rotA) * halfSq;
            const ux = cR - sR;
            const uy = sR + cR;
            const vx = -cR - sR;
            const vy = -sR + cR;
            ctx.moveTo(px + ux, py + uy);
            ctx.lineTo(px + vx, py + vy);
            ctx.lineTo(px - ux, py - uy);
            ctx.lineTo(px - vx, py - vy);
            ctx.closePath();
          }
          ctx.fill();
        }
      }
      ctx.restore();

      const rp = ioC(pr(u, 0, 0.86));
      drawRosette(ctx, W * 0.29, H / 2, 9, 4, 6, 255 * sc, lt * 0.3, rp, pal.cy, 1.5, 0.9);
      drawSpiroRig(ctx, W * 0.29, H / 2, 9, 4, 6, 255 * sc, lt * 0.3, rp, pal.white, 0.88);

      if (u < 0.52) {
        const pu = oE(pr(u, 0, 0.16));
        ctx.save();
        ctx.globalAlpha = pu;
        drawGlowStroke(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(W * 0.29 - 34 * sc, H / 2 - 48 * sc);
            ctx.lineTo(W * 0.29 + 52 * sc, H / 2);
            ctx.lineTo(W * 0.29 - 34 * sc, H / 2 + 48 * sc);
            ctx.closePath();
          },
          pal.white,
          3.6,
          12
        );
        ctx.restore();
        drawDecodeLabel(
          ctx,
          "START  ::  第一笔",
          W * 0.29,
          H / 2 + 295 * sc,
          pu,
          t,
          pal.cy,
          15 * sc,
          "center"
        );
      } else {
        const ckU = pr(u, 0.68, 0.88);
        const ckX = W * 0.62;
        const ckY = H * 0.72;
        const ckS = 72 * sc;
        ctx.save();
        ctx.strokeStyle = pal.cy;
        ctx.lineWidth = 10 * sc;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        const p1 = clamp(ckU * 2.4);
        const p2 = clamp((ckU - 0.42) / 0.58);
        ctx.moveTo(ckX - ckS * 0.5, ckY);
        ctx.lineTo(lerp(ckX - ckS * 0.5, ckX - ckS * 0.1, p1), lerp(ckY, ckY + ckS * 0.42, p1));
        if (p2 > 0) {
          ctx.lineTo(
            lerp(ckX - ckS * 0.1, ckX + ckS * 0.62, p2),
            lerp(ckY + ckS * 0.42, ckY - ckS * 0.44, p2)
          );
        }
        ctx.stroke();
        ctx.restore();
        drawDecodeLabel(
          ctx,
          "CLEANUP  ::  ALL SORTED",
          W * 0.62,
          ckY + 86 * sc,
          pr(u, 0.72, 0.9),
          t,
          pal.cy,
          15 * sc,
          "center"
        );
      }
      break;
    }

    case 12: {
      // 13. mSeal: 8 Perspective Neon Exit Gates Slamming Shut + Crossed-Out Return Arrow (封掉进出口 / NO RETURN)
      drawSoftBg(ctx, W, H, "#08081a", "#020309");
      const f = 900 * sc;
      const push = (u > 0.55 ? (u - 0.55) * dur * 780 : 0) + lt * 115;
      for (let k = 7; k >= 0; k--) {
        const z = 300 + k * 500 - push;
        if (z < 60) continue;
        const dw = 720;
        const dh = 920;
        const a = proj3D([-dw / 2, -dh / 2 + 50, z], f, W / 2, H / 2);
        const b = proj3D([dw / 2, dh / 2 + 50, z], f, W / 2, H / 2);
        const sealStart = k * 0.065;
        const su = oE(pr(u, sealStart, sealStart + 0.08));
        const depthA = clamp(1 - z / 4200);

        ctx.save();
        ctx.globalAlpha = depthA;
        if (su > 0) {
          ctx.fillStyle = `rgba(10,6,22,${0.92 * su})`;
          ctx.fillRect(a[0], a[1], b[0] - a[0], (b[1] - a[1]) * su);
          ctx.strokeStyle = pal.pk;
          ctx.lineWidth = 2;
          ctx.globalAlpha = depthA * su;
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(b[0], b[1]);
          ctx.moveTo(b[0], a[1]);
          ctx.lineTo(a[0], b[1]);
          ctx.stroke();
        }
        ctx.globalAlpha = depthA;
        ctx.strokeStyle = su > 0.5 ? pal.pk : pal.cy;
        ctx.lineWidth = Math.max(1, (900 / z) * 2);
        ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
        const lsz = Math.max(8, ((b[0] - a[0]) / 720) * 26);
        ctx.font = fontMono(lsz, 600);
        ctx.fillStyle = su > 0.5 ? pal.pk : pal.cy;
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        ctx.fillText(
          su > 0.5
            ? `SEALED ${String(k + 1).padStart(2, "0")}`
            : `EXIT ${String(k + 1).padStart(2, "0")}`,
          a[0] + 12 * (lsz / 26),
          a[1] + 34 * (lsz / 26)
        );
        ctx.restore();
      }
      if (u > 0.55) {
        const ru = oE(pr(u, 0.55, 0.68));
        ctx.save();
        ctx.globalAlpha = ru;
        ctx.translate(W / 2, H / 2);
        ctx.strokeStyle = pal.white;
        ctx.lineWidth = 5 * sc;
        ctx.beginPath();
        ctx.arc(0, 0, 96 * sc, 0.6, 5.6);
        ctx.stroke();
        ctx.fillStyle = pal.white;
        ctx.beginPath();
        ctx.moveTo(78 * sc, -88 * sc);
        ctx.lineTo(130 * sc, -52 * sc);
        ctx.lineTo(70 * sc, -34 * sc);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = pal.pk;
        ctx.lineWidth = 8.5 * sc;
        ctx.beginPath();
        ctx.moveTo(-132 * sc, 132 * sc);
        ctx.lineTo(132 * sc, -132 * sc);
        ctx.stroke();
        ctx.restore();
        drawDecodeLabel(
          ctx,
          "NO  RETURN",
          W / 2,
          H / 2 + 178 * sc,
          ru,
          t,
          pal.pk,
          18 * sc,
          "center"
        );
      }
      break;
    }

    case 13: {
      // 14. mCello: Holographic Acoustic Cello with 4 Live RMS-Vibrating Strings & Anatomy Callouts
      drawSoftBg(ctx, W, H, "#0a0816", "#020309");
      drawDust(ctx, W, H, t, 80, pal.lav, 31, 0.42);
      const cxp = W * 0.64;
      const cyp = H * 0.56;
      const s = 210 * sc;
      const rot = -0.12;
      drawVignetteGlow(ctx, W, H, cxp, cyp, 520 * sc, pal.viRgb, 0.2 * glowMul);

      const celloScaled: [number, number][] = CELLO_FULL.map((p) => [p[0] * s, p[1] * s]);

      ctx.save();
      ctx.translate(cxp, cyp);
      ctx.rotate(rot);
      drawGlowStroke(ctx, () => drawSmoothPath(ctx, celloScaled), pal.cy, 2.5, 14);
      ctx.strokeStyle = pal.lav;
      ctx.lineWidth = 2;
      ctx.strokeRect(-0.07 * s, -1.95 * s, 0.14 * s, 1.0 * s);
      ctx.beginPath();
      ctx.arc(0, -2.05 * s, 0.09 * s, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 4; i++) {
        const x0 = lerp(-0.045, 0.045, i / 3) * s;
        const x1 = lerp(-0.09, 0.09, i / 3) * s;
        ctx.strokeStyle = i % 2 ? pal.pk : pal.white;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let k = 0; k <= 50; k++) {
          const ku = k / 50;
          const y = lerp(-1.92 * s, 0.84 * s, ku);
          const amp = Math.sin(ku * Math.PI) * (3.5 + 18 * audio.rms) * Math.sin(t * 42 + i * 1.4);
          const xx = lerp(x0, x1, ku) + amp;
          if (k === 0) ctx.moveTo(xx, y);
          else ctx.lineTo(xx, y);
        }
        ctx.stroke();
      }

      ctx.strokeStyle = pal.white;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-0.16 * s, 0.24 * s);
      ctx.quadraticCurveTo(0, 0.18 * s, 0.16 * s, 0.24 * s);
      ctx.stroke();
      for (const sg of [-1, 1]) {
        ctx.strokeStyle = pal.cy;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(sg * 0.24 * s, -0.12 * s);
        ctx.bezierCurveTo(sg * 0.34 * s, 0, sg * 0.14 * s, 0.2 * s, sg * 0.24 * s, 0.38 * s);
        ctx.stroke();
      }
      for (let k = 0; k < 3; k++) {
        const ru = (t * 0.8 + k / 3) % 1;
        ctx.strokeStyle = pal.vi;
        ctx.globalAlpha = (1 - ru) * 0.58;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0.1 * s, (55 + ru * 360) * sc, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      const callouts: [string, [number, number]][] = [
        ["SCROLL", [0, -2.05]],
        ["STRINGS × 4", [0.03, -1.35]],
        ["F-HOLE", [0.26, 0.1]],
        ["BRIDGE", [0.16, 0.24]],
      ];
      callouts.forEach(([lab, [ca, cb]], i) => {
        const px = cxp + (ca * Math.cos(rot) - cb * Math.sin(rot)) * s;
        const py = cyp + (ca * Math.sin(rot) + cb * Math.cos(rot)) * s;
        const cu = pr(u, 0.22 + i * 0.1, 0.34 + i * 0.1);
        if (cu <= 0) return;
        ctx.save();
        ctx.strokeStyle = pal.lav;
        ctx.globalAlpha = cu;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + 100 * sc, py - 38 * sc);
        ctx.lineTo(px + 205 * sc, py - 38 * sc);
        ctx.stroke();
        ctx.restore();
        drawDecodeLabel(ctx, lab, px + 106 * sc, py - 45 * sc, cu, t, pal.lav, 12 * sc, "left", i);
      });

      if (u < 0.45) {
        drawHoloText(
          ctx,
          "waking love",
          W * 0.26,
          H * 0.43,
          fontDisplay(300, 82 * sc),
          82 * sc,
          t,
          pal,
          {
            alpha: oE(pr(u, 0, 0.16)),
            glow: 0.55 * glowMul,
            scale: 1 + 0.03 * Math.sin(t * 2.5),
          }
        );
        drawDecodeLabel(
          ctx,
          "唤醒爱 · 靠近你",
          W * 0.26,
          H * 0.43 + 82 * sc,
          1,
          t,
          pal.lav,
          16 * sc,
          "center"
        );
      } else {
        drawHoloText(ctx, "大提琴", W * 0.26, H * 0.43, fontCJK(900, 125 * sc), 125 * sc, t, pal, {
          alpha: oE(pr(u, 0.45, 0.58)),
          glow: 0.55 * glowMul,
        });
        drawDecodeLabel(
          ctx,
          "VIOLONCELLO  ::  A WISH INSIDE",
          W * 0.26,
          H * 0.43 + 96 * sc,
          pr(u, 0.48, 0.64),
          t,
          pal.lav,
          14 * sc,
          "center"
        );
      }
      break;
    }

    case 14: {
      // 15. mCupid: Hypnotic Dual Spiral + Drooping Cupid Arrow -> Repelled Shockwave Burst (催眠丘比特 / 排挤)
      drawSoftBg(ctx, W, H, "#0b0718", "#020309");
      if (u < 0.5) {
        ctx.save();
        ctx.translate(W / 2, H / 2);
        ctx.rotate(-lt * 1.5);
        for (let arm = 0; arm < 2; arm++) {
          ctx.strokeStyle = arm ? pal.pk : pal.cy;
          ctx.lineWidth = 8 * sc;
          ctx.globalAlpha = 0.52;
          ctx.beginPath();
          for (let i = 0; i <= 220; i++) {
            const a = (i / 220) * Math.PI * 10;
            const r = (i / 220) * 620 * sc;
            const px = Math.cos(a + arm * Math.PI) * r;
            const py = Math.sin(a + arm * Math.PI) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();

        const droop = oC(pr(u, 0.1, 0.48)) * 0.9;
        const aLen = 440 * sc;
        ctx.save();
        ctx.translate(W / 2, H / 2 - 36 * sc + droop * 105 * sc);
        ctx.rotate(droop);
        ctx.strokeStyle = pal.white;
        ctx.fillStyle = pal.white;
        ctx.lineWidth = 3.5 * sc;
        ctx.beginPath();
        ctx.moveTo(-aLen / 2, 0);
        ctx.lineTo(aLen / 2, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(aLen / 2 + 26 * sc, 0);
        ctx.lineTo(aLen / 2 - 10 * sc, -14 * sc);
        ctx.lineTo(aLen / 2 - 10 * sc, 14 * sc);
        ctx.closePath();
        ctx.fill();
        for (const o of [0, 16 * sc, 32 * sc]) {
          ctx.beginPath();
          ctx.moveTo(-aLen / 2 + o, 0);
          ctx.lineTo(-aLen / 2 + o - 18 * sc, -16 * sc);
          ctx.moveTo(-aLen / 2 + o, 0);
          ctx.lineTo(-aLen / 2 + o - 18 * sc, 16 * sc);
          ctx.stroke();
        }
        ctx.restore();
        drawDecodeLabel(
          ctx,
          droop > 0.5
            ? "CUPID  ::  SLEEP MODE  z z z"
            : `CUPID  ::  HYPNOSIS ${Math.floor(pr(u, 0, 0.42) * 100)}%`,
          W / 2,
          H / 2 + 205 * sc,
          1,
          t,
          pal.pk,
          16 * sc,
          "center"
        );
      } else {
        const ru = pr(u, 0.5, 1.0);
        const rCols = [pal.lav, pal.vi, pal.white];
        const repelE = oE(ru) * (0.65 + audio.beatPulse * 0.35);
        const pSz = 3.5 * sc;
        ctx.globalAlpha = 0.72;
        for (let ci = 0; ci < 3; ci++) {
          ctx.fillStyle = rCols[ci];
          for (let i = ci; i < 240; i += 3) {
            const a = hash(i) * Math.PI * 2;
            const r0 = (120 + hash(i + 7) * 200) * sc;
            const r = r0 + repelE * (260 + hash(i * 3) * 580) * sc;
            ctx.fillRect(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r * 0.75, pSz, pSz);
          }
        }
        for (const k of [0, 1, 2]) {
          const wu = (ru * 1.8 + k / 3) % 1;
          ctx.strokeStyle = pal.pk;
          ctx.globalAlpha = (1 - wu) * 0.7;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(W / 2, H / 2, (90 + wu * 580) * sc, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        for (const [dx, c] of [
          [-40 * sc, pal.cy],
          [40 * sc, pal.pk],
        ] as [number, string][]) {
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.arc(W / 2 + dx, H / 2, 28 * sc, 0, Math.PI * 2);
          ctx.fill();
        }
        const tags: [string, number, number][] = [
          ["REPELLED", -420, -195],
          ["REJECTED", 390, -100],
          ["BLOCKED", -250, 210],
        ];
        tags.forEach(([s, dx, dy], i) => {
          drawDecodeLabel(
            ctx,
            s,
            W / 2 + dx * sc,
            H / 2 + dy * sc,
            pr(ru, 0.08 + i * 0.14, 0.22 + i * 0.14),
            t,
            pal.pk,
            16 * sc,
            "center"
          );
        });
        drawHoloText(ctx, "排挤", W / 2, H * 0.25, fontCJK(900, 110 * sc), 110 * sc, t, pal, {
          alpha: oE(pr(ru, 0.14, 0.32)),
          glow: 0.45 * glowMul,
        });
      }
      break;
    }

    case 15: {
      // 16. mHands: Warp Starlight Locking Hands -> Hurdle Runner Leaping BLOCK Barriers (握紧双手 / 跳过它)
      drawSoftBg(ctx, W, H, "#070818", "#020309");
      if (u < 0.5) {
        const hu = pr(u, 0, 0.5);
        const lock = oE(pr(hu, 0, 0.3));
        const spd = 1 + oC(pr(hu, 0.25, 1)) * 7;
        const travel = lt * 880 * spd;
        const stCols = [pal.white, pal.cy, pal.pk];
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.74;
        for (let ci = 0; ci < 3; ci++) {
          ctx.strokeStyle = stCols[ci];
          ctx.beginPath();
          for (let i = ci; i < 150; i += 3) {
            const sx = (hash(i * 1.3) - 0.5) * 3000;
            const sy = (hash(i * 2.9 + 11) - 0.5) * 1900;
            const sz = ((((hash(i * 5.7 + 23) * 4000 - travel * 1.6) % 4000) + 4000) % 4000) + 30;
            const p1 = proj3D([sx, sy, sz], 780 * sc, W / 2, H / 2);
            const p2 = proj3D([sx, sy, sz + 60 + spd * 55], 780 * sc, W / 2, H / 2);
            ctx.moveTo(p1[0], p1[1]);
            ctx.lineTo(p2[0], p2[1]);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        const sep = lerp(230, 46, lock) * sc;
        for (const [dx, c] of [
          [-sep, pal.cy],
          [sep, pal.pk],
        ] as [number, string][]) {
          drawGlowStroke(
            ctx,
            () => {
              ctx.beginPath();
              ctx.arc(W / 2 + dx, H / 2, 70 * sc, 0, Math.PI * 2);
            },
            c,
            5 * sc,
            14
          );
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.arc(W / 2 + dx, H / 2, 20 * sc, 0, Math.PI * 2);
          ctx.fill();
        }
        if (lock >= 0.98) {
          const ringU = pr(hu, 0.28, 0.56);
          ctx.strokeStyle = pal.white;
          ctx.globalAlpha = 1 - ringU;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(W / 2, H / 2, (90 + ringU * 340) * sc, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        drawDecodeLabel(
          ctx,
          lock >= 0.98 ? `HANDS  LOCKED   ::   SPEED  ×${spd.toFixed(1)}` : "REACHING …",
          W / 2,
          H / 2 + 150 * sc,
          1,
          t,
          pal.white,
          16 * sc,
          "center"
        );
      } else {
        const lt2 = (u - 0.5) * dur;
        const gy = H * 0.66;
        const sp = 820 * sc;
        ctx.strokeStyle = pal.lav;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
        ctx.fillStyle = pal.lav;
        ctx.globalAlpha = 0.5;
        for (let k = 0; k < 36; k++) {
          const px = (((k * 80 * sc - lt2 * sp) % W) + W) % W;
          ctx.fillRect(px, gy + 10 * sc, 28 * sc, 2);
        }
        ctx.globalAlpha = 1;

        const hx = W * 0.32;
        const jumps = [0.45, 1.05, 1.65, 2.25];
        jumps.forEach((jt) => {
          const bx = hx + (jt - lt2) * sp;
          if (bx < -60 || bx > W + 60) return;
          const passed = lt2 > jt;
          ctx.fillStyle = passed ? `rgba(${pal.pkRgb},0.35)` : pal.pk;
          ctx.fillRect(bx - 11 * sc, gy - 140 * sc, 22 * sc, 140 * sc);
          drawDecodeLabel(ctx, "BLOCK", bx, gy - 154 * sc, 1, t, pal.pk, 12 * sc, "center");
          if (passed && lt2 < jt + 0.5) {
            drawDecodeLabel(ctx, "SKIP ✓", bx, gy + 36 * sc, 1, t, pal.cy, 13 * sc, "center");
          }
        });

        for (let k = 8; k >= 0; k--) {
          const tt = lt2 - k * 0.03;
          let yy = 0;
          jumps.forEach((jt) => {
            const ju = (tt - (jt - 0.22)) / 0.44;
            if (ju > 0 && ju < 1) yy = Math.sin(ju * Math.PI) * 225 * sc;
          });
          for (const [dx, c] of [
            [-22 * sc, pal.cy],
            [22 * sc, pal.pk],
          ] as [number, string][]) {
            ctx.fillStyle = c;
            ctx.globalAlpha = k ? 0.12 : 1;
            ctx.beginPath();
            ctx.arc(hx + dx - k * 12 * sc, gy - 36 * sc - yy, 20 * sc, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
        drawHoloText(ctx, "跳过它", W * 0.72, H * 0.32, fontCJK(900, 118 * sc), 118 * sc, t, pal, {
          alpha: oE(pr(u, 0.62, 0.76)),
          glow: 0.45 * glowMul,
        });
      }
      break;
    }

    case 16: {
      // 17. mFlowers: Blooming Spirograph Rosette Garden + Drifting Petals (永不凋落)
      drawSoftBg(ctx, W, H, "#0a0818", "#020309");
      const flowerCols = [pal.cy, pal.pk, pal.vi, pal.white];
      FLOWER_GARDEN.forEach(([fx, fy, R, r, d, sz, ci], i) => {
        const fu = oE(pr(u, i * 0.07, i * 0.07 + 0.35));
        if (fu <= 0) return;
        const px = W * fx;
        const py = H * fy;
        ctx.save();
        ctx.strokeStyle = pal.lav;
        ctx.globalAlpha = 0.48 * fu;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(px, H * 0.92);
        ctx.quadraticCurveTo(px + Math.sin(i) * 70 * sc, (py + H) / 2, px, py + sz * sc * 0.2);
        ctx.stroke();
        ctx.restore();
        drawRosette(
          ctx,
          px,
          py,
          R,
          r,
          d,
          sz * sc * fu * (1 + 0.06 * audio.beatPulse),
          t * 0.22 * (i % 2 ? 1 : -1),
          fu,
          flowerCols[ci],
          1.5,
          0.92
        );
        ctx.fillStyle = pal.white;
        ctx.beginPath();
        ctx.arc(px, py, 4.5 * sc * fu, 0, Math.PI * 2);
        ctx.fill();
        drawStarGlint(
          ctx,
          px,
          py,
          (22 + audio.beatPulse * 12) * sc * fu,
          t * 0.4 + i,
          0.55 * glowMul * fu
        );
      });

      ctx.globalAlpha = 0.58;
      const petalRx = 4.5 * sc;
      const petalRy = 2.2 * sc;
      for (let ci = 0; ci < 3; ci++) {
        ctx.fillStyle = flowerCols[ci];
        ctx.beginPath();
        for (let i = ci; i < 64; i += 3) {
          const px = hash(i) * W + Math.sin(t + i) * 28 * sc;
          const py = H - ((hash(i * 3) * H + t * 75 * sc) % H);
          ctx.moveTo(px + Math.cos(i) * petalRx, py + Math.sin(i) * petalRx);
          ctx.ellipse(px, py, petalRx, petalRy, i, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      drawDecodeLabel(
        ctx,
        "NEVER  FADE  ::  永不凋落",
        W / 2,
        H * 0.16,
        1,
        t,
        pal.white,
        16 * sc,
        "center"
      );
      break;
    }

    case 17:
    default: {
      // 18. mPromise: THAT IS REAL + Interlocking Pinky Hooks (拉勾 / PROMISE LOCKED) -> Exponential Warp 走！
      const real = oE(pr(u, 0, 0.28));
      drawSoftBg(ctx, W, H, mixHex("#070818", "#0d0d18", real), "#020309");
      const drawHook = (cxp: number, cyp: number, s: number, dir: number, col: string) => {
        drawGlowStroke(
          ctx,
          () => {
            ctx.save();
            ctx.translate(cxp, cyp);
            ctx.scale(dir, 1);
            ctx.beginPath();
            ctx.moveTo(-s * 2.2, s * 0.5);
            ctx.lineTo(-s * 0.3, s * 0.5);
            ctx.arc(-s * 0.3, 0, s * 0.5, Math.PI / 2, -Math.PI / 2, true);
            ctx.lineTo(-s * 0.7, -s * 0.5);
            ctx.restore();
          },
          col,
          s * 0.26,
          14
        );
      };

      if (u < 0.78) {
        if (u < 0.28) {
          drawHoloText(
            ctx,
            "THAT IS REAL",
            W / 2,
            H * 0.42,
            fontDisplay(900, 128 * sc),
            128 * sc,
            t,
            pal,
            {
              solid: real,
              glow: 0.55 * (1 - real) * glowMul,
              track: 6 * sc,
            }
          );
        } else {
          drawWord(ctx, "THAT IS REAL", W / 2, H * 0.26, fontDisplay(900, 62 * sc), 62 * sc, {
            col: pal.white,
            track: 6 * sc,
          });
          drawDecodeLabel(
            ctx,
            "我答应你",
            W / 2,
            H * 0.36,
            pr(u, 0.28, 0.42),
            t,
            pal.white,
            34 * sc,
            "center"
          );
          const hu = ioC(pr(u, 0.3, 0.62));
          const cyp = H * 0.6;
          const s = 60 * sc;
          const gap = lerp(420 * sc, 0, hu);
          drawHook(W / 2 - gap - s * 0.05, cyp - s * 0.25, s, 1, pal.cy);
          drawHook(W / 2 + gap + s * 0.05, cyp + s * 0.25, s, -1, pal.pk);
          if (u >= 0.62) {
            const lu = pr(u, 0.62, 0.78);
            ctx.strokeStyle = pal.white;
            ctx.globalAlpha = clamp(1 - lu);
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(W / 2, cyp, (55 + lu * 680) * sc, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
            drawHeart(ctx, W / 2, cyp - 145 * sc, 24 * sc * oB(pr(u, 0.62, 0.74)), pal.pk);
            drawDecodeLabel(
              ctx,
              "PROMISE  LOCKED",
              W / 2,
              cyp + 135 * sc,
              1,
              t,
              pal.white,
              16 * sc,
              "center"
            );
          } else {
            drawDecodeLabel(ctx, "拉勾", W / 2, cyp + 135 * sc, 1, t, pal.white, 16 * sc, "center");
          }
        }
      } else {
        const wu = pr(u, 0.78, 1.0);
        const z = Math.exp(wu * 3.8);
        ctx.save();
        ctx.translate(W / 2, H / 2);
        ctx.scale(z, z);
        ctx.translate(-W / 2, -H / 2);
        drawWord(ctx, "走！", W / 2, H / 2, fontCJK(900, 320 * sc), 320 * sc, { col: pal.white });
        ctx.restore();
        ctx.strokeStyle = pal.white;
        ctx.globalAlpha = 0.8;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let i = 0; i < 140; i++) {
          const sx = (hash(i * 1.7) - 0.5) * 3200;
          const sy = (hash(i * 3.1 + 7) - 0.5) * 2000;
          const sz = ((((hash(i * 4.3 + 17) * 4000 - wu * 7000) % 4000) + 4000) % 4000) + 30;
          const p1 = proj3D([sx, sy, sz], 780 * sc, W / 2, H / 2);
          const p2 = proj3D([sx, sy, sz + 520], 780 * sc, W / 2, H / 2);
          ctx.moveTo(p1[0], p1[1]);
          ctx.lineTo(p2[0], p2[1]);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      break;
    }
  }
}

// ---------- Karaoke Subtitle Bar + 2.39:1 Cinema Letterbox MV HUD ----------

function drawHoloSubtitle(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lb: number,
  audio: KiroAudioFrame,
  pal: HoloPalette,
  slice: ActiveLyricSlice | null
): void {
  const txt = slice?.text || `${audio.songTitle} — ${audio.songArtist}`;
  const tr = slice?.translation || "";
  const t = slice ? audio.lyricTime : audio.musicTime;
  const start = slice?.start ?? Math.floor(t / 4) * 4;
  const end = slice?.end ?? start + 4;

  const isEn = !/[\u4e00-\u9fa5]/.test(txt);
  const fSize = (isEn ? 38 : 42) * sc;
  const font = isEn ? fontDisplay(600, fSize) : fontCJK(700, fSize);
  // Ensure subtitles clear the bottom HUD bar even when letterbox === 0
  const bottomSafe = Math.max(lb, 46 * sc);
  const y = H - bottomSafe - (tr ? 86 : 58) * sc;

  // Sleek cinema scrim strip ensures crystal legibility over bright scenes with ZERO shadowBlur cost
  const scrimH = (tr ? 156 : 114) * sc;
  const scrimTop = H - bottomSafe - scrimH;
  const sg = ctx.createLinearGradient(0, scrimTop, 0, H - lb);
  sg.addColorStop(0, "rgba(2,3,10,0)");
  sg.addColorStop(0.55, "rgba(2,3,10,0.52)");
  sg.addColorStop(1, "rgba(2,3,10,0.72)");
  ctx.fillStyle = sg;
  ctx.fillRect(0, scrimTop, W, H - lb - scrimTop);

  ctx.save();
  ctx.font = font;
  const { chars, ws, total: tot } = measureWordChars(ctx, txt, font, 0);
  const maxW = W * 0.82;
  const fitScale = tot > maxW ? maxW / tot : 1;

  // Isolate fitScale strictly to the main karaoke line + progress bar so long lines
  // never shrink the translation subtitle or line-number badge into illegible micro-text
  ctx.save();
  ctx.translate(W / 2, y);
  ctx.scale(fitScale, fitScale);
  ctx.translate(-W / 2, -y);

  let px = W / 2 - tot / 2;
  const n = Math.max(1, chars.length);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const cw = ws[i];
    const ci = start + ((end - start) * i) / n;
    const ain = oE(pr(t, start - 0.15 + i * 0.012, start + 0.1 + i * 0.012));
    const sung = t >= ci;
    const pop = sung ? 1 + 0.16 * dec(t, ci, 12) : 1;
    const charAlpha = clamp(ain, 0.15, 1);
    const dy = (1 - ain) * 14 * sc;

    ctx.save();
    ctx.translate(px + cw / 2, y + dy);
    if (pop !== 1) ctx.scale(pop, pop);

    // Crisp dark ink drop-offset (10x faster & sharper than software shadowBlur)
    ctx.globalAlpha = charAlpha * 0.72;
    ctx.fillStyle = "rgba(2,3,10,0.9)";
    ctx.fillText(c, -cw / 2, 2.2 * sc);

    // Subtle additive cyan bloom lift on newly sung characters
    if (pop > 1.03) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = charAlpha * clamp((pop - 1) * 3.6, 0, 0.45);
      ctx.fillStyle = pal.cy;
      ctx.fillText(c, -cw / 2 - 1, -1);
      ctx.fillText(c, -cw / 2 + 1, 1);
      ctx.globalCompositeOperation = "source-over";
    }

    ctx.globalAlpha = charAlpha;
    ctx.fillStyle = sung ? pal.white : "rgba(210,205,255,0.44)";
    ctx.fillText(c, -cw / 2, 0);
    ctx.restore();
    px += cw;
  }

  const lp = pr(t, start, end);
  const barX0 = W / 2 - tot / 2;
  const barY = y + 14 * sc;
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fillRect(barX0, barY, tot, 2);
  ctx.fillStyle = makeHoloGrad(ctx, barX0, 0, barX0 + tot, 0, audio.t, pal);
  ctx.fillRect(barX0, barY, tot * lp, 2);
  if (lp > 0.01 && lp < 0.995) {
    drawStarGlint(ctx, barX0 + tot * lp, barY + 1, 12 * sc, audio.t * 1.4, 0.85);
  }
  ctx.restore();

  const visibleSpanW = Math.min(tot, maxW);
  if (slice) {
    ctx.font = fontMono(11 * sc);
    ctx.fillStyle = pal.lav;
    ctx.globalAlpha = 0.72;
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(
      `L${String(slice.index + 1).padStart(2, "0")}  ${start.toFixed(1)}`,
      W / 2 - visibleSpanW / 2 - 14 * sc,
      y - 4 * sc
    );
  }

  if (tr) {
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = fontCJK(400, 22 * sc);
    ctx.fillStyle = "rgba(2,3,10,0.8)";
    ctx.globalAlpha = 0.72;
    ctx.fillText(tr, W / 2, y + 48 * sc, maxW);
    ctx.fillStyle = pal.lav;
    ctx.globalAlpha = 0.9;
    ctx.fillText(tr, W / 2, y + 46 * sc, maxW);
  }
  ctx.restore();
}

function drawHoloMvHud(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lb: number,
  audio: KiroAudioFrame,
  pal: HoloPalette
): void {
  if (lb > 1) {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, W, lb);
    ctx.fillRect(0, H - lb, W, lb);

    // Delicate 1px holographic silk hairline along letterbox inner edges
    ctx.save();
    ctx.globalAlpha = 0.38;
    ctx.fillStyle = makeHoloGrad(ctx, 0, 0, W, 0, audio.t, pal);
    ctx.fillRect(0, lb, W, 1);
    ctx.fillRect(0, H - lb - 1, W, 1);
    ctx.restore();
  }

  const barMidTop =
    lb >= 24 * sc ? lb / 2 : Math.max(getKiroHudTopInset(H, sc, 24), Math.max(22 * sc, lb / 2));
  const barMidBot = H - Math.max(22 * sc, lb / 2);

  ctx.save();
  ctx.fillStyle = pal.white;
  ctx.globalAlpha = 0.84;
  ctx.font = fontMono(13 * sc, 500);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText("KIRO  /  MV  ·  HOLOGRAPHIC LOVER", 38 * sc, barMidTop);

  ctx.font = fontCJK(500, 14 * sc);
  ctx.fillText(`${audio.songTitle} — ${audio.songArtist}`, 38 * sc, barMidBot);

  const cur = Math.max(0, audio.lyricTime > 0 ? audio.lyricTime : audio.musicTime);
  const dur = Math.max(1, audio.duration);
  const fmt = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
  ctx.font = fontMono(12 * sc);
  ctx.textAlign = "right";
  ctx.fillText(`${fmt(cur)}  /  ${fmt(dur)}`, W - 38 * sc, barMidBot);

  // Center holographic progress track + comet tip star glint
  const progW = Math.min(W * 0.32, 480 * sc);
  const progX0 = W / 2 - progW / 2;
  const progFrac = clamp(cur / dur);
  ctx.globalAlpha = 0.25;
  ctx.fillRect(progX0, barMidBot, progW, 2);
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = makeHoloGrad(ctx, progX0, 0, progX0 + progW, 0, audio.t, pal);
  ctx.fillRect(progX0, barMidBot, progW * progFrac, 2);
  if (progFrac > 0.01 && progFrac < 0.995) {
    drawStarGlint(ctx, progX0 + progW * progFrac, barMidBot + 1, 10 * sc, audio.t * 1.1, 0.78);
  }

  // 32-bar smooth rounded holographic pill mini spectrum in bottom bar
  const specStep = 4.5 * sc;
  const specW = Math.max(2, 2.6 * sc);
  const specX0 = W - 175 * sc - 32 * specStep;
  ctx.fillStyle = makeHoloGrad(ctx, specX0, 0, specX0 + 32 * specStep, 0, audio.t, pal);
  ctx.globalAlpha = 0.76;
  for (let i = 0; i < 32; i++) {
    const bh = (2.4 + audio.spec[i] * 18) * sc;
    drawRoundedRect(ctx, specX0 + i * specStep, barMidBot - bh / 2, specW, bh, specW * 0.5);
    ctx.fill();
  }
  ctx.restore();

  // Top-right rotating KIRO seal
  ctx.save();
  drawMarkSeal(ctx, W - 54 * sc, barMidTop, 17 * sc, audio.t, pal.white, 1);
  ctx.font = fontDisplay(900, 19 * sc);
  ctx.fillStyle = pal.white;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText("KIRO", W - 82 * sc, barMidTop + 1);
  ctx.restore();

  // Cinema frame viewfinder brackets
  drawBrackets(
    ctx,
    26 * sc,
    lb + 14 * sc,
    W - 52 * sc,
    H - 2 * lb - 28 * sc,
    20 * sc,
    pal.white,
    0.3,
    1.3
  );
}

// ---------- Main Exported Effect ----------

let holoStage: HTMLCanvasElement | null = null;
let lastHoloSceneIdx = -1;
let holoSceneStartClock = 0;

export function drawKiroHoloLyricMV(effectCtx: EffectContext): void {
  const { ctx, width: W, height: H, params } = effectCtx;
  if (W <= 0 || H <= 0) return;

  const sceneMode = Math.round(params?.sceneMode ?? 0);
  const colorScheme = Number(params?.colorScheme ?? 0);
  const showLyrics = (params?.showLyrics ?? 1) >= 0.5;
  const letterboxMul = clamp(Number(params?.letterbox ?? 1.0), 0, 1.5);
  const glowIntensity = clamp(Number(params?.glowIntensity ?? 1.0), 0.3, 2.0);
  const glitchIntensity = clamp(Number(params?.glitchIntensity ?? 0.8), 0, 2.0);

  const audio = analyzeKiroAudio(effectCtx, 75);
  const pal = resolveHoloPalette(colorScheme);
  const sc = clamp(Math.min(W / 1920, H / 1080), 0.45, 1.3);
  const lb = Math.round(H * 0.082 * letterboxMul);

  const lyricSlice = resolveCurrentLyric(audio.lyricTime, audio.duration);

  const totalScenes = 18;
  const sceneDur = audio.bp * 8;
  const sceneIdx =
    sceneMode >= 1 && sceneMode <= totalScenes
      ? sceneMode - 1
      : lyricSlice
        ? Math.floor(lyricSlice.index / 2) % totalScenes
        : Math.floor(audio.musicTime / sceneDur) % totalScenes;

  // Track exact elapsed time inside the current scene so lyric-driven transitions
  // always start cleanly at lt = 0 without mid-scene black flashes or wrap resets.
  const clockSec = audio.t;
  if (sceneIdx !== lastHoloSceneIdx || clockSec < holoSceneStartClock) {
    lastHoloSceneIdx = sceneIdx;
    holoSceneStartClock = clockSec;
  }
  const lt =
    sceneMode >= 1
      ? audio.t % sceneDur
      : lyricSlice
        ? Math.max(0, clockSec - holoSceneStartClock)
        : audio.musicTime % sceneDur;

  const off = ensureHiDpiOffscreen(holoStage, W, H, ctx);
  const g = off ? off.ctx : ctx;
  if (off) {
    holoStage = off.canvas;
  }

  renderHoloScene(g, sceneIdx, W, H, sc, lt, sceneDur, audio, pal, glowIntensity);
  drawHoloAtmosphere(g, W, H, audio.t, pal, glowIntensity, audio.bass);
  drawHoloBokeh(g, W, H, sc, audio.t, pal, glowIntensity, audio.bass);

  // Poetic iridescent midnight-indigo cross-veil dissolve on scene entry
  if (sceneMode === 0 && lt < 0.32) {
    const veilAlpha = 1 - oC(lt / 0.32);
    g.save();
    g.fillStyle = "#040614";
    g.globalAlpha = 0.48 * veilAlpha;
    g.fillRect(0, 0, W, H);
    drawVignetteGlow(g, W, H, W / 2, H / 2, Math.max(W, H) * 0.6, pal.cyRgb, 0.22 * veilAlpha);
    g.restore();
  }

  if (showLyrics) {
    drawHoloSubtitle(g, W, H, sc, lb, audio, pal, lyricSlice);
  }
  drawHoloMvHud(g, W, H, sc, lb, audio, pal);

  if (off) {
    const h = audio.hit;
    applyKiroPostFX(ctx, off.canvas, W, H, {
      chromaPx: (0.65 + h * 5.2) * glitchIntensity,
      shakePx: h * h * 3.8 * glitchIntensity,
      zoomKick: 1 + 0.014 * h,
      glitchSlices: h > 0.72 && glitchIntensity > 0.1 ? 2 + h * 3.5 * glitchIntensity : 0,
      glitchAmt: 105 * h * glitchIntensity,
      bloomAlpha: 0.22 * glowIntensity,
      grain: 0.044,
      vignette: 0.28,
      frameIdx: Math.floor(audio.t * 60),
    });
  }
}

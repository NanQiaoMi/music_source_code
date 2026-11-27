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
  drawCircularText,
  drawDashedRing,
  drawDecodeLabel,
  drawHeart,
  drawMarkSeal,
  drawRosette,
  drawRoundedRect,
  drawTicks,
  drawWord,
  ensureOffscreen,
  fontCJK,
  fontDisplay,
  fontMono,
  hash,
  heartPt,
  ioC,
  KIRO_CY,
  KIRO_LAV,
  KIRO_PK,
  KIRO_VI,
  KIRO_WHITE,
  lerp,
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
  "10 梦境隧道 TUNNEL",
  "11 全息提琴 CELLO",
  "12 繁花螺旋 FLOWERS",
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
  const sh = (t * 0.25) % 1;
  const cols = [pal.cy, pal.vi, pal.pk, pal.cy, pal.vi];
  const base = Math.floor(sh * 3);
  for (let i = 0; i < 4; i++) {
    g.addColorStop(i / 3, cols[(i + base) % 4]);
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
  const jitter = (hash(Math.floor(t * 24)) - 0.5) * 4 * (1 - solid);
  const grad =
    solid > 0.99
      ? pal.white
      : makeHoloGrad(ctx, px - size * 3, py - size, px + size * 3, py + size, t, pal);

  ctx.save();
  if (glow > 0.05) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = alpha * glow * 0.45;
    ctx.shadowColor = pal.cy;
    ctx.shadowBlur = 18;
    drawWord(ctx, str, px + jitter, py, font, size, { align, col: grad, track, scale });
    ctx.restore();
  }
  ctx.globalAlpha = alpha;
  drawWord(ctx, str, px + jitter, py, font, size, { align, col: grad, track, scale });

  // Signature holographic scanline slits across text
  if (solid < 0.95) {
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = `rgba(3,5,15,${0.36 * (1 - solid)})`;
    const off = (t * 28) % 5;
    const hBand = size * scale * 1.25;
    for (let y = py - hBand * 0.6; y < py + hBand * 0.6; y += 5) {
      ctx.fillRect(0, y + off, ctx.canvas.width, 1.8);
    }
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
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top);
  g.addColorStop(1, bot);
  ctx.fillStyle = g;
  ctx.fillRect(-40, -40, W + 80, H + 80);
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
  ctx.save();
  ctx.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const px = (hash(i + seed) * W + t * (10 + hash(i * 2) * 28)) % W;
    const py = (((hash(i * 5 + seed) * H - t * (6 + hash(i * 3) * 18)) % H) + H) % H;
    ctx.globalAlpha = a * (0.3 + 0.7 * Math.abs(Math.sin(t * (0.5 + hash(i)) + i)));
    const s = 1 + hash(i * 7) * 2.4;
    ctx.fillRect(px, py, s, s);
  }
  ctx.restore();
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
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.4;
  for (let i = 0; i < n; i++) {
    const r = 3 + hash(i + seed) * 12;
    const yy =
      area[1] +
      area[3] -
      ((hash(i * 3 + seed) * area[3] + t * speed * (0.6 + hash(i + 5) * 0.8)) % (area[3] + 60));
    const xx = area[0] + hash(i * 7 + seed) * area[2] + Math.sin(t * 2 + i) * 12;
    ctx.globalAlpha = 0.25 + 0.48 * hash(i + 9);
    ctx.beginPath();
    ctx.arc(xx, yy, r, 0, Math.PI * 2);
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
  ctx.save();
  ctx.strokeStyle = col;
  ctx.shadowColor = col;
  ctx.shadowBlur = blur;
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
  drawSmoothPath(ctx, P);
  ctx.save();
  ctx.clip();
  const g = ctx.createLinearGradient(cxp - s, cyp - s, cxp + s, cyp + s);
  g.addColorStop(0, col);
  g.addColorStop(1, vi);
  ctx.fillStyle = g;
  const off = (t * 40) % 6;
  for (let y = cyp - s * 1.2; y < cyp + s * 1.2; y += 6) {
    ctx.globalAlpha = alpha * (0.34 + 0.34 * Math.sin(y * 0.05 + t * 4));
    ctx.fillRect(cxp - s, y + off, s * 2, 2.2);
  }
  ctx.restore();
  drawGlowStroke(ctx, () => drawSmoothPath(ctx, P), col, 2.2, 14, alpha * 0.92);
  for (let i = 0; i < 18; i++) {
    const p = P[Math.floor(hash(i) * P.length)];
    ctx.fillStyle = KIRO_WHITE;
    ctx.globalAlpha = alpha * (0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i)));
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

// ---------- 12 Holographic MV Scenes ----------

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

      for (let i = 0; i < INTRO_PARTICLES.length; i++) {
        const pt = INTRO_PARTICLES[i];
        const sx0 = W / 2 + (pt.h1 - 0.5) * W * 1.1;
        const sy0 = H * 0.78 + (pt.h2 - 0.2) * 240 * sc;
        const tx = W / 2 + (pt.h3 - 0.5) * 680 * sc;
        const ty = cyp + (pt.h2 - 0.5) * 165 * sc;
        const pu = oE(clamp((u * 1.4 - pt.h1 * 0.45) / 0.55));
        const px = lerp(sx0, tx, pu) + Math.sin(t * 3 + i) * 2 * (1 - pu);
        const py = lerp(sy0, ty, pu);
        ctx.fillStyle = i % 3 ? pal.cy : pal.pk;
        ctx.globalAlpha = 0.28 + 0.68 * pu;
        ctx.fillRect(px - 1.2, py - 1.2, 2.5, 2.5);
      }
      ctx.globalAlpha = 1;

      const fSize = (isCJK ? 150 : 140) * sc;
      drawHoloText(
        ctx,
        title,
        W / 2,
        cyp,
        isCJK ? fontCJK(900, fSize) : fontDisplay(900, fSize),
        fSize,
        t,
        pal,
        {
          alpha: pr(u, 0.22, 0.5),
          glow: 0.75 * glowMul,
          scale: 1 + 0.04 * audio.beatPulse,
        }
      );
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
          for (let i = 0; i < 8; i++) {
            const a = L(0.08, 0.16 + i * 0.09);
            const b = L(
              0.08 + 0.84 * (0.25 + 0.75 * hash(i + it.k * 9 + Math.floor(t * 2))),
              0.16 + i * 0.09
            );
            ctx.strokeStyle = i ? pal.lav : pal.cy;
            ctx.lineWidth = 2;
            ctx.globalAlpha = 0.7;
            ctx.beginPath();
            ctx.moveTo(a[0], a[1]);
            ctx.lineTo(b[0], b[1]);
            ctx.stroke();
          }
        } else if (mode === 1) {
          for (let i = 0; i < 20; i++) {
            const v = audio.spec[(i * 2 + it.k) % 48];
            const a = L(0.08 + i * 0.044, 0.9);
            const b = L(0.08 + i * 0.044, 0.9 - v * 0.74);
            ctx.strokeStyle = i % 4 ? pal.cy : pal.pk;
            ctx.lineWidth = 2.6;
            ctx.globalAlpha = 0.82;
            ctx.beginPath();
            ctx.moveTo(a[0], a[1]);
            ctx.lineTo(b[0], b[1]);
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
        const bw = (150 + hash(i * 3) * 180) * bSc;
        const bh = 56 * bSc;
        const xx = side
          ? W / 2 + 50 * sc + hash(i * 5) * 320 * sc
          : W / 2 - 50 * sc - bw - hash(i * 5) * 320 * sc;
        ctx.save();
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
        ctx.font = fontCJK(500, 21 * bSc);
        ctx.fillStyle = pal.white;
        ctx.fillText(CHAT_WORDS[i % CHAT_WORDS.length], xx + 20 * bSc, y0 + bh * 0.64);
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
        for (let i = 0; i < 120; i++) {
          const ang = (i / 120) * Math.PI * 2;
          const hp = heartPt(ang);
          const r = (36 + oE(clamp(l * 1.4)) * 310 * (0.7 + hash(i) * 0.5)) * sc;
          ctx.fillStyle = i % 2 ? pal.pk : pal.white;
          ctx.globalAlpha = clamp(1.4 - l * 1.2);
          ctx.fillRect(lpX + hp[0] * r - 2, lpY + hp[1] * r - 2 - l * 28 * sc, 3.6, 3.6);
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

      // Live ECG heartbeat trace below
      const X0 = W * 0.18;
      const X1 = W * 0.82;
      const Y = H * 0.76;
      ctx.save();
      ctx.strokeStyle = pal.pk;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 220; i++) {
        const px = lerp(X0, X1, i / 220);
        const tt = t - (1 - i / 220) * 2.4;
        const ph = (((tt / audio.bp) % 1) + 1) % 1;
        const y = ph < 0.12 ? -Math.sin((ph / 0.12) * Math.PI) * (58 + 25 * audio.bass) * sc : 0;
        if (i === 0) ctx.moveTo(px, Y + y);
        else ctx.lineTo(px, Y + y);
      }
      ctx.stroke();
      ctx.restore();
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
        for (const [i, j] of TESS.e) {
          const inner = P[i][1] < 0 && P[j][1] < 0;
          ctx.strokeStyle = inner ? pal.pk : pal.cy;
          ctx.globalAlpha = 0.88;
          ctx.lineWidth = inner ? 1.6 : 2.4;
          ctx.beginPath();
          ctx.moveTo(P[i][0][0], P[i][0][1]);
          ctx.lineTo(P[j][0][0], P[j][0][1]);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = pal.white;
        for (const [q] of P) ctx.fillRect(q[0] - 3, q[1] - 3, 6, 6);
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
      // 8. Infinity Bernoulli Lemniscate Particle Stream
      drawSoftBg(ctx, W, H, "#090717", "#020309");
      const a = 540 * sc;
      const cyp = H * 0.48;
      ctx.save();
      ctx.strokeStyle = pal.lav;
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const p = lemniscate((i / 180) * Math.PI * 2, a);
        if (i === 0) ctx.moveTo(W / 2 + p[0], cyp + p[1]);
        else ctx.lineTo(W / 2 + p[0], cyp + p[1]);
      }
      ctx.stroke();
      ctx.restore();

      const cols = [pal.cy, pal.vi, pal.pk];
      for (let i = 0; i < 360; i++) {
        const ang = (i / 360) * Math.PI * 2 + t * 1.15;
        const p = lemniscate(ang, a + (hash(i) - 0.5) * 28 * sc);
        const hd = (i % 50) / 50;
        ctx.fillStyle = cols[i % 3];
        ctx.globalAlpha = 0.24 + 0.76 * hd;
        const s = (1.5 + hd * 3) * sc;
        ctx.fillRect(W / 2 + p[0] - s / 2, cyp + p[1] - s / 2, s, s);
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
        ctx.save();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.8;
        ctx.shadowColor = col;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        for (let i = 0; i <= 300; i++) {
          const px = lerp(X0, X1, i / 300);
          const tt = t - (1 - i / 300) * 2.8;
          const y = yb + beatWave(tt, off) * (115 + 35 * audio.bass) * sc;
          if (i === 0) ctx.moveTo(px, y);
          else ctx.lineTo(px, y);
        }
        ctx.stroke();
        ctx.restore();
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
      // 10. Dream's End Ring Tunnel with Circular Text + Inward Particles
      drawSoftBg(ctx, W, H, "#070818", "#020309");
      const f = 800 * sc;
      const R = 540;
      const N = 12;
      const sp = 290;
      const travel = t * (950 + audio.bass * 400);
      drawVignetteGlow(ctx, W, H, W / 2, H / 2, 340 * sc, "255,255,255", 0.16 * glowMul);

      const rings = Array.from({ length: N }, (_, i) => ({
        i,
        z: ((((i * sp - travel) % (N * sp)) + N * sp) % (N * sp)) + 90,
      })).sort((a, b) => b.z - a.z);

      const cols = [pal.cy, pal.vi, pal.pk];
      const ringTxt = `${title} · DREAM’S END · `;
      for (const { i, z } of rings) {
        const r = (f * R) / z;
        if (r > Math.max(W, H) * 0.95) continue;
        const a =
          clamp((N * sp - z) / (N * sp * 0.6)) * clamp((Math.max(W, H) * 0.95 - r) / (320 * sc));
        const col = cols[i % 3];
        ctx.strokeStyle = col;
        ctx.globalAlpha = a;
        ctx.lineWidth = Math.max(1, (f * 3) / z);
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2);
        ctx.stroke();
        const fs = (f * 30) / z;
        if (fs > 7 && r > 45 * sc) {
          drawCircularText(
            ctx,
            ringTxt,
            W / 2,
            H / 2,
            r * 0.88,
            (i % 2 ? 1 : -1) * t * 0.6 + i,
            fontCJK(500, fs),
            col,
            a * 0.88
          );
        }
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 200; i++) {
        const a = hash(i) * Math.PI * 2;
        const ph = (hash(i * 3) + t * 0.55) % 1;
        const r = 820 * sc * Math.pow(1 - ph, 2);
        ctx.fillStyle = [pal.cy, pal.pk, pal.white][i % 3];
        ctx.globalAlpha = ph;
        ctx.fillRect(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r * 0.7, 2.8, 2.8);
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 10: {
      // 11. Holographic Acoustic Cello with 4 Live RMS-Vibrating Strings
      drawSoftBg(ctx, W, H, "#0a0816", "#020309");
      drawDust(ctx, W, H, t, 80, pal.lav, 31, 0.42);
      const cxp = W * 0.66;
      const cyp = H * 0.56;
      const s = 210 * sc;
      const rot = -0.12;
      drawVignetteGlow(ctx, W, H, cxp, cyp, 520 * sc, pal.viRgb, 0.2 * glowMul);

      const celloHalf: [number, number][] = [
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
      const celloFull = celloHalf.concat(
        celloHalf
          .slice(1, -1)
          .reverse()
          .map((p) => [-p[0], p[1]] as [number, number])
      );

      ctx.save();
      ctx.translate(cxp, cyp);
      ctx.rotate(rot);
      drawGlowStroke(
        ctx,
        () =>
          drawSmoothPath(
            ctx,
            celloFull.map((p) => [p[0] * s, p[1] * s])
          ),
        pal.cy,
        2.5,
        14
      );
      ctx.strokeStyle = pal.lav;
      ctx.lineWidth = 2;
      ctx.strokeRect(-0.07 * s, -1.95 * s, 0.14 * s, 1.0 * s);
      ctx.beginPath();
      ctx.arc(0, -2.05 * s, 0.09 * s, 0, Math.PI * 2);
      ctx.stroke();

      // 4 Audio-vibrating cello strings!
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

      // Bridge & F-holes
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
      // Expanding acoustic sound rings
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

      drawHoloText(
        ctx,
        "ACOUSTIC RESONANCE",
        W * 0.28,
        H * 0.44,
        fontDisplay(300, 64 * sc),
        64 * sc,
        t,
        pal,
        {
          alpha: 0.92,
          glow: 0.55 * glowMul,
          scale: 1 + 0.03 * Math.sin(t * 2.5),
        }
      );
      drawDecodeLabel(
        ctx,
        "VIOLONCELLO  ::  STRINGS × 4",
        W * 0.28,
        H * 0.44 + 78 * sc,
        1,
        t,
        pal.lav,
        15 * sc,
        "center"
      );
      break;
    }

    case 11:
    default: {
      // 12. Dual Hypnotic Spiral & Blooming Spirograph Rosette Garden
      drawSoftBg(ctx, W, H, "#0a0818", "#020309");
      // Subtle spinning dual-arm hypnotic spiral behind the garden
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(-t * 0.6);
      for (let arm = 0; arm < 2; arm++) {
        ctx.strokeStyle = arm ? pal.pk : pal.cy;
        ctx.lineWidth = 5 * sc;
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        for (let i = 0; i <= 180; i++) {
          const a = (i / 180) * Math.PI * 8;
          const r = (i / 180) * 620 * sc;
          const px = Math.cos(a + arm * Math.PI) * r;
          const py = Math.sin(a + arm * Math.PI) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();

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
      });

      // Rising holographic petals
      for (let i = 0; i < 64; i++) {
        const px = hash(i) * W + Math.sin(t + i) * 28 * sc;
        const py = H - ((hash(i * 3) * H + t * 75 * sc) % H);
        ctx.fillStyle = flowerCols[i % 3];
        ctx.globalAlpha = 0.58;
        ctx.beginPath();
        ctx.ellipse(px, py, 4.5 * sc, 2.2 * sc, i, 0, Math.PI * 2);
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
  const start = slice?.start ?? Math.floor(audio.musicTime / 4) * 4;
  const end = slice?.end ?? start + 4;
  const t = audio.musicTime;

  const isEn = !/[\u4e00-\u9fa5]/.test(txt);
  const fSize = (isEn ? 38 : 42) * sc;
  const font = isEn ? fontDisplay(600, fSize) : fontCJK(700, fSize);
  const y = H - lb - (tr ? 86 : 62) * sc;

  ctx.save();
  ctx.font = font;
  const chars = Array.from(txt);
  const ws = chars.map((c) => ctx.measureText(c).width);
  const tot = ws.reduce((a, b) => a + b, 0);
  const maxW = W * 0.82;
  const fitScale = tot > maxW ? maxW / tot : 1;

  ctx.translate(W / 2, y);
  ctx.scale(fitScale, fitScale);
  ctx.translate(-W / 2, -y);

  let px = W / 2 - tot / 2;
  const n = Math.max(1, chars.length);
  ctx.shadowColor = "rgba(0,0,0,0.78)";
  ctx.shadowBlur = 12;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  chars.forEach((c, i) => {
    const ci = start + ((end - start) * i) / n;
    const ain = oE(pr(t, start - 0.15 + i * 0.012, start + 0.1 + i * 0.012));
    const sung = t >= ci;
    const pop = sung ? 1 + 0.16 * dec(t, ci, 12) : 1;
    ctx.save();
    ctx.globalAlpha = clamp(ain, 0.15, 1);
    ctx.translate(px + ws[i] / 2, y + (1 - ain) * 14 * sc);
    ctx.scale(pop, pop);
    ctx.fillStyle = sung ? pal.white : "rgba(210,205,255,0.44)";
    ctx.fillText(c, -ws[i] / 2, 0);
    ctx.restore();
    px += ws[i];
  });

  ctx.shadowBlur = 0;
  const lp = pr(t, start, end);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(W / 2 - tot / 2, y + 14 * sc, tot, 2);
  ctx.fillStyle = makeHoloGrad(ctx, W / 2 - tot / 2, 0, W / 2 + tot / 2, 0, audio.t, pal);
  ctx.fillRect(W / 2 - tot / 2, y + 14 * sc, tot * lp, 2);

  if (slice) {
    ctx.font = fontMono(11 * sc);
    ctx.fillStyle = pal.lav;
    ctx.globalAlpha = 0.72;
    ctx.textAlign = "right";
    ctx.fillText(
      `L${String(slice.index + 1).padStart(2, "0")}  ${start.toFixed(1)}`,
      W / 2 - tot / 2 - 14 * sc,
      y - 4 * sc
    );
  }

  if (tr) {
    ctx.textAlign = "center";
    ctx.font = fontCJK(400, 22 * sc);
    ctx.fillStyle = pal.lav;
    ctx.globalAlpha = 0.88;
    ctx.shadowColor = "rgba(0,0,0,0.75)";
    ctx.shadowBlur = 8;
    ctx.fillText(tr, W / 2, y + 46 * sc);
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
  }

  const barMidTop = Math.max(22 * sc, lb / 2);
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

  const cur = Math.max(0, audio.musicTime);
  const dur = Math.max(1, audio.duration);
  const fmt = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
  ctx.font = fontMono(12 * sc);
  ctx.textAlign = "right";
  ctx.fillText(`${fmt(cur)}  /  ${fmt(dur)}`, W - 38 * sc, barMidBot);

  // Center holographic progress track
  const progW = Math.min(W * 0.32, 480 * sc);
  ctx.globalAlpha = 0.25;
  ctx.fillRect(W / 2 - progW / 2, barMidBot, progW, 2);
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = makeHoloGrad(ctx, W / 2 - progW / 2, 0, W / 2 + progW / 2, 0, audio.t, pal);
  ctx.fillRect(W / 2 - progW / 2, barMidBot, progW * clamp(cur / dur), 2);

  // 32-bar live mini spectrum in bottom bar
  ctx.fillStyle = pal.white;
  ctx.globalAlpha = 0.62;
  const specStep = 4.5 * sc;
  const specX0 = W - 175 * sc - 32 * specStep;
  for (let i = 0; i < 32; i++) {
    const bh = (2 + audio.spec[i] * 18) * sc;
    ctx.fillRect(specX0 + i * specStep, barMidBot - bh / 2, Math.max(2, 2.6 * sc), bh);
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
    0.34,
    1.4
  );
}

// ---------- Main Exported Effect ----------

let holoStage: HTMLCanvasElement | null = null;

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

  const lyricSlice = resolveCurrentLyric(audio.musicTime, audio.duration);

  const totalScenes = 12;
  const sceneDur = audio.bp * 8;
  const sceneIdx =
    sceneMode >= 1 && sceneMode <= totalScenes
      ? sceneMode - 1
      : lyricSlice
        ? Math.floor(lyricSlice.index / 2) % totalScenes
        : Math.floor(audio.musicTime / sceneDur) % totalScenes;
  const lt = sceneMode >= 1 ? audio.t % sceneDur : audio.musicTime % sceneDur;

  const off = ensureOffscreen(holoStage, W, H);
  const g = off ? off.ctx : ctx;
  if (off) {
    holoStage = off.canvas;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  renderHoloScene(g, sceneIdx, W, H, sc, lt, sceneDur, audio, pal, glowIntensity);

  // Brief scene entry dark fade-in
  if (sceneMode === 0 && lt < 0.2) {
    g.fillStyle = "#000000";
    g.globalAlpha = 0.55 * (1 - lt / 0.2);
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
  }

  if (showLyrics) {
    drawHoloSubtitle(g, W, H, sc, lb, audio, pal, lyricSlice);
  }
  drawHoloMvHud(g, W, H, sc, lb, audio, pal);

  if (off) {
    const h = audio.hit;
    applyKiroPostFX(ctx, off.canvas, W, H, {
      chromaPx: 1.2 + h * 6.5 * glitchIntensity,
      shakePx: h * h * 7 * glitchIntensity,
      zoomKick: 1 + 0.018 * h,
      glitchSlices: h > 0.58 && glitchIntensity > 0.1 ? 2 + h * 4 * glitchIntensity : 0,
      glitchAmt: 120 * h * glitchIntensity,
      bloomAlpha: 0.16 * glowIntensity,
      grain: 0.06,
      vignette: 0.32,
      frameIdx: Math.floor(audio.t * 60),
    });
  }
}

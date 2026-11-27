import type { EffectContext } from "./types";
import {
  analyzeKiroAudio,
  applyKiroPostFX,
  clamp,
  dec,
  drawAtmosphericBg,
  drawDashedRing,
  drawDecodeLabel,
  drawExtrudedWord,
  drawGrid,
  drawKiroTechHUD,
  drawMarkSeal,
  drawRosette,
  drawRoundedRect,
  drawShutterTransition,
  drawStarGlint,
  drawTicks,
  drawWedge,
  drawWirePoly,
  drawWord,
  dtSmoothFactor,
  ensureHiDpiOffscreen,
  ensureOffscreen,
  fontCJK,
  fontDisplay,
  fontMono,
  getKiroHudTopInset,
  hash,
  hexToRgb,
  hslToHex,
  ICO,
  ioC,
  KIRO_BLUE,
  KIRO_DEEP,
  KIRO_INK,
  KIRO_LAV,
  KIRO_LIME,
  KIRO_PAPER,
  KIRO_PK,
  KIRO_WHITE,
  lerp,
  measureCachedText,
  oB,
  oC,
  oE,
  pr,
  proj3D,
  rotX,
  rotY,
  type KiroAudioFrame,
  type TechHudTarget,
  type Vec3,
} from "./kiroMotionCore";

// ============================================================================
// KIRO Cinema Showcase — 「影院展映台」
// Complete migration of kiro-motion-studio/examples/2d-canvas/show_body.js
// & k3_body.js — adapted to be live music / audio / song-metadata reactive.
// 14 choreographed scenes across 4 chapters + 4-chapter progress strip +
// 35mm filmstrip + NLE timeline + 3x3 live storyboard + 3D scanner + tachometer
// ============================================================================

export const CINEMA_SCENE_NAMES = [
  "全章展映巡航 SHOWCASE",
  "01 终端工作流 TERMINAL",
  "02 轨道轮盘 CAROUSEL",
  "03 双屏对撞 SPLIT SCREEN",
  "04 等距叠块 ISO STACK",
  "05 影院主标 PREMIERE",
  "06 剪辑轨道 NLE TIMELINE",
  "07 胶片齿孔 FILMSTRIP",
  "08 九宫分镜 STORYBOARD",
  "09 翻转矩阵 FLIP MATRIX",
  "10 机械翻页 FLIP CLOCK",
  "11 激光建模 3D SCANNER",
  "12 超速仪表 SPEEDOMETER",
  "13 解锁爆裂 UNLOCK BURST",
  "14 竞速遥测 BAR RACE",
] as const;

interface ShowcasePalette {
  ink: string;
  paper: string;
  accent: string;
  paperAccent: string;
  secondary: string;
  deep: string;
  white: string;
  accentRgb: string;
  secondaryRgb: string;
  wedgeRgb: string;
}

function resolveShowcasePalette(colorScheme: number, themeHue: number): ShowcasePalette {
  const mode = Math.round(colorScheme || 0);
  if (mode === 1) {
    return {
      ink: "#050712",
      paper: "#eef7ff",
      accent: "#00b8ff",
      paperAccent: "#0066b2",
      secondary: KIRO_PK,
      deep: "#0e2260",
      white: KIRO_WHITE,
      accentRgb: "0,184,255",
      secondaryRgb: "255,138,216",
      wedgeRgb: "120,210,255",
    };
  }
  if (mode === 2) {
    return {
      ink: "#060806",
      paper: "#f3f5ec",
      accent: KIRO_LIME,
      paperAccent: "#182400",
      secondary: "#a8e030",
      deep: "#2a3b00",
      white: KIRO_WHITE,
      accentRgb: "198,255,0",
      secondaryRgb: "168,224,48",
      wedgeRgb: "198,255,0",
    };
  }
  if (mode === 3) {
    const accent = hslToHex(themeHue, 84, 54);
    const paperAccent = hslToHex(themeHue, 80, 36);
    const secondary = hslToHex((themeHue + 36) % 360, 74, 76);
    const deep = hslToHex(themeHue, 72, 24);
    return {
      ink: "#07070d",
      paper: "#f2f1fa",
      accent,
      paperAccent,
      secondary,
      deep,
      white: KIRO_WHITE,
      accentRgb: hexToRgb(accent).join(","),
      secondaryRgb: hexToRgb(secondary).join(","),
      wedgeRgb: "170,165,245",
    };
  }
  // 0: Authentic KIRO Klein Blue Classic (show_body.js / k3_body.js)
  return {
    ink: KIRO_INK,
    paper: KIRO_PAPER,
    accent: KIRO_BLUE,
    paperAccent: KIRO_BLUE,
    secondary: KIRO_LAV,
    deep: KIRO_DEEP,
    white: KIRO_WHITE,
    accentRgb: "38,38,230",
    secondaryRgb: "182,178,246",
    wedgeRgb: "160,154,240",
  };
}

interface SceneResult {
  fg: string;
  label: string;
  tgt: TechHudTarget | null;
  dark: boolean;
  flash?: number;
  suppressGlobalLetterbox?: boolean;
}

// Precomputed deterministic starfield & shards matching show_body.js / k3_body.js
const WARP_STARS: Vec3[] = Array.from({ length: 180 }, (_, i) => [
  (hash(i) - 0.5) * 3400,
  (hash(i + 400) - 0.5) * 2100,
  hash(i + 800) * 4000,
]);

const TITLE_SHARDS = Array.from({ length: 76 }, (_, i) => ({
  a: hash(i) * Math.PI * 2,
  sp: 440 + hash(i + 99) * 1650,
  sz: 14 + hash(i + 7) * 62,
  rs: (hash(i + 3) - 0.5) * 9,
  colIdx: i % 3,
}));

const AUDIO_DOMAINS: [string, string][] = [
  ["混音", "MIXING"],
  ["节拍", "RHYTHM"],
  ["低频", "SUB-BASS"],
  ["人声", "VOCAL"],
  ["合成", "SYNTH"],
  ["空间", "SPACE"],
  ["编曲", "ARRANGE"],
  ["母带", "MASTER"],
];

const ENGINE_ROLES: [string, string][] = [
  ["编曲", "ARRANGE"],
  ["节拍", "RHYTHM"],
  ["低音", "SUB-BASS"],
  ["和声", "CHORDS"],
  ["人声", "VOCAL"],
  ["混音", "MIXER"],
  ["空间", "REVERB"],
  ["母带", "MASTER"],
];

const NLE_STAGES: [string, string, number][] = [
  ["采样", "SAMPLE", 0],
  ["律动", "GROOVE", 1],
  ["织体", "TEXTURE", 2],
  ["混音", "MIXDOWN", 3],
  ["母带", "MASTER", 4],
];

const STORYBOARD_NOTES = [
  "WS 全景",
  "CU 特写",
  "PAN →",
  "DOLLY IN",
  "OTS 过肩",
  "TOP 俯拍",
  "ECU 大特写",
  "TRACK ←",
  "FADE 淡出",
];

// ---------- Shared Showcase Primitives ----------

const typedText = (s: string, u: number): string => {
  const chars = Array.from(s);
  return chars.slice(0, Math.floor(clamp(u) * chars.length)).join("");
};

const stepEase = (lt: number, bp: number, k = 2.5): number => {
  const s = lt / Math.max(0.15, bp);
  const f = Math.floor(s);
  return f + oE(clamp((s - f) * k));
};

let activeShowcasePal: ShowcasePalette | null = null;
let activeShowcaseTime = 0;
let activeShowcaseBass = 0;

function fillBg(ctx: CanvasRenderingContext2D, W: number, H: number, col: string): void {
  if (!activeShowcasePal) {
    ctx.fillStyle = col;
    ctx.fillRect(-40, -40, W + 80, H + 80);
    return;
  }
  const mood =
    col === activeShowcasePal.paper || col === activeShowcasePal.white
      ? "paper"
      : col === activeShowcasePal.accent
        ? "accent"
        : "ink";
  drawAtmosphericBg(
    ctx,
    W,
    H,
    col,
    mood,
    activeShowcasePal.accentRgb,
    activeShowcasePal.secondaryRgb,
    activeShowcaseTime,
    activeShowcaseBass
  );
}

/** 12-beam rotating stage sunburst rays (single shared gradient across all 12 beams). */
function drawSunburstRays(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  lt: number,
  pal: ShowcasePalette,
  alpha = 0.35
): void {
  const reach = Math.hypot(W, H) * 0.65;
  const halfBeam = reach * 0.085;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(lt * 0.4);
  const g = ctx.createLinearGradient(0, 0, reach, 0);
  g.addColorStop(0, `rgba(${pal.accentRgb},${alpha})`);
  g.addColorStop(1, `rgba(${pal.accentRgb},0)`);
  ctx.fillStyle = g;
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(reach, -halfBeam);
    ctx.lineTo(reach, halfBeam);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** 3D perspective floor + optional ceiling cyber grid (batched into minimal stroke calls). */
function drawFloorGrid(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  pal: ShowcasePalette,
  ceiling = true,
  speed = 1100
): void {
  const f = 850 * sc;
  const travel = lt * speed;
  const hg = ctx.createLinearGradient(0, H * 0.32, 0, H * 0.62);
  hg.addColorStop(0, `rgba(${pal.accentRgb},0)`);
  hg.addColorStop(0.5, `rgba(${pal.accentRgb},0.32)`);
  hg.addColorStop(1, `rgba(${pal.accentRgb},0)`);
  ctx.fillStyle = hg;
  ctx.fillRect(-80, H * 0.32, W + 160, H * 0.3);

  const planes = ceiling ? [300, -300] : [300];
  for (const fy of planes) {
    ctx.save();
    ctx.strokeStyle = fy > 0 ? pal.secondary : pal.accent;
    ctx.lineWidth = Math.max(1, 1.2 * sc);
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    for (let g = -3500; g <= 3500; g += 250) {
      const p1 = proj3D([g, fy, 60], f, W / 2, H / 2);
      const p2 = proj3D([g, fy, 7000], f, W / 2, H / 2);
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
    }
    ctx.stroke();

    for (let band = 0; band < 3; band++) {
      ctx.globalAlpha = band === 0 ? 0.68 : band === 1 ? 0.42 : 0.18;
      ctx.beginPath();
      for (let k = 0; k < 28; k++) {
        const z = k * 250 - (travel % 250) + 60;
        if (z < 60) continue;
        const bi = z < 2200 ? 0 : z < 4600 ? 1 : 2;
        if (bi !== band) continue;
        const p1 = proj3D([-3500, fy, z], f, W / 2, H / 2);
        const p2 = proj3D([3500, fy, z], f, W / 2, H / 2);
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** Horizontal anamorphic cinema lens flare (show_body.js flare()). */
function drawAnamorphicFlare(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  sc: number,
  alpha: number,
  pal: ShowcasePalette
): void {
  if (alpha <= 0.01 || w <= 2) return;
  ctx.save();
  const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  g.addColorStop(0, `rgba(${pal.secondaryRgb},0)`);
  g.addColorStop(0.5, `rgba(220,226,255,${clamp(alpha)})`);
  g.addColorStop(1, `rgba(${pal.secondaryRgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(cx - w / 2, cy - 3 * sc, w, 6 * sc);
  ctx.globalAlpha = clamp(alpha * 0.45);
  ctx.fillRect(cx - w / 2, cy - 14 * sc, w, 28 * sc);
  ctx.restore();
}

/** 2.39:1 cinema letterbox bars with subtle luminous inner aperture hairlines (show_body.js letterbox()). */
function drawLetterbox(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  u: number,
  strength = 1,
  col = "#000000",
  edgeRgb = "182,178,246"
): void {
  if (u <= 0.01 || strength <= 0.01) return;
  const h = H * 0.128 * oE(clamp(u)) * clamp(strength, 0, 1.5);
  if (h < 1) return;
  ctx.fillStyle = col;
  ctx.fillRect(0, 0, W, h);
  ctx.fillRect(0, H - h, W, h);

  const eg = ctx.createLinearGradient(0, 0, W, 0);
  eg.addColorStop(0, `rgba(${edgeRgb},0)`);
  eg.addColorStop(0.5, `rgba(${edgeRgb},0.26)`);
  eg.addColorStop(1, `rgba(${edgeRgb},0)`);
  ctx.fillStyle = eg;
  ctx.fillRect(0, h, W, 1);
  ctx.fillRect(0, H - h - 1, W, 1);
}

/** 35mm cinema filmstrip sprocket perforations (show_body.js perfs()). */
function drawSprocketPerfs(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y: number,
  spanW: number,
  h: number,
  sc: number,
  off: number,
  stripCol: string,
  holeCol: string
): void {
  ctx.fillStyle = stripCol;
  ctx.fillRect(x0, y, spanW, h);
  ctx.fillStyle = holeCol;
  const step = 46 * sc;
  const hw = 24 * sc;
  const hh = Math.min(h * 0.56, 14 * sc);
  const o = ((off % step) + step) % step;
  for (let px = x0 - step + o; px < x0 + spanW + step; px += step) {
    ctx.fillRect(px, y + (h - hh) / 2, hw, hh);
  }
}

/** Progressive vector checkmark (show_body.js check()). */
function drawCheckmark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  u: number,
  col: string,
  lw = 12
): void {
  if (u <= 0.01) return;
  const P: [number, number][] = [
    [-0.5, 0],
    [-0.15, 0.35],
    [0.55, -0.4],
  ];
  const L1 = Math.hypot(0.35, 0.35);
  const L2 = Math.hypot(0.7, 0.75);
  const tot = L1 + L2;
  const d = clamp(u) * tot;
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(cx + P[0][0] * s, cy + P[0][1] * s);
  if (d <= L1) {
    const k = d / L1;
    ctx.lineTo(cx + lerp(P[0][0], P[1][0], k) * s, cy + lerp(P[0][1], P[1][1], k) * s);
  } else {
    ctx.lineTo(cx + P[1][0] * s, cy + P[1][1] * s);
    const k = (d - L1) / L2;
    ctx.lineTo(cx + lerp(P[1][0], P[2][0], k) * s, cy + lerp(P[1][1], P[2][1], k) * s);
  }
  ctx.stroke();
  ctx.restore();
}

/** Isometric 3-face 3D cube (show_body.js iso()). */
function drawIsoCube(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  top: string,
  left: string,
  right: string
): void {
  const k = 0.866;
  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.moveTo(cx, cy - s);
  ctx.lineTo(cx + s * k, cy - s / 2);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx - s * k, cy - s / 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = left;
  ctx.beginPath();
  ctx.moveTo(cx - s * k, cy - s / 2);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx, cy + s);
  ctx.lineTo(cx - s * k, cy + s / 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = right;
  ctx.beginPath();
  ctx.moveTo(cx + s * k, cy - s / 2);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx, cy + s);
  ctx.lineTo(cx + s * k, cy + s / 2);
  ctx.closePath();
  ctx.fill();
}

/** Mechanical padlock icon with spring-opening shackle (k3_body.js padlock()). */
function drawPadlock(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  open: number,
  col: string,
  keyholeCol: string
): void {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = Math.max(3, s * 0.14);
  ctx.lineCap = "round";

  ctx.save();
  ctx.translate(cx + s * 0.35, cy - s * 0.55 - open * s * 0.45);
  ctx.rotate(-open * 0.5);
  ctx.beginPath();
  ctx.arc(-s * 0.35, 0, s * 0.35, Math.PI, 0);
  ctx.lineTo(0, s * 0.25);
  ctx.moveTo(-s * 0.7, 0);
  ctx.lineTo(-s * 0.7, s * 0.2 + open * s * 0.1);
  ctx.stroke();
  ctx.restore();

  drawRoundedRect(ctx, cx - s * 0.6, cy - s * 0.45, s * 1.2, s * 0.95, s * 0.12);
  ctx.fill();

  ctx.fillStyle = keyholeCol;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - s * 0.04, cy, s * 0.08, s * 0.25);
  ctx.restore();
}

/** Pill badge chip (k3_body.js chip()). */
function drawPillChip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  txt: string,
  u: number,
  fg: string,
  bgCol: string,
  filled: boolean,
  size: number
): number {
  if (u <= 0.01) return 0;
  ctx.save();
  ctx.font = fontCJK(700, size);
  const w = ctx.measureText(txt).width + size * 1.4;
  const h = size * 1.95;
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(u, u);
  ctx.translate(-x - w / 2, -y - h / 2);
  drawRoundedRect(ctx, x, y, w, h, h / 2);
  if (filled) {
    ctx.fillStyle = fg;
    ctx.fill();
  } else {
    ctx.strokeStyle = fg;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = filled ? bgCol : fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(txt, x + w / 2, y + h * 0.52);
  ctx.restore();
  return w;
}

/** Live terminal panel (k3_body.js termPanel() + show_body.js s1Prompt). */
function drawTermPanel(
  ctx: CanvasRenderingContext2D,
  X: number,
  Y: number,
  w: number,
  h: number,
  sc: number,
  lines: [string, string][],
  lt: number,
  title: string,
  stepSec: number,
  progress: number,
  pal: ShowcasePalette
): void {
  const open = oE(pr(lt, 0, 0.28));
  if (open <= 0.01) return;
  ctx.save();
  ctx.translate(X + w / 2, Y + h / 2);
  ctx.scale(1, open);
  ctx.translate(-(X + w / 2), -(Y + h / 2));

  ctx.fillStyle = "rgba(7,7,14,0.88)";
  drawRoundedRect(ctx, X, Y, w, h, 14 * sc);
  ctx.fill();
  ctx.strokeStyle = pal.secondary;
  ctx.lineWidth = Math.max(1, 1.5 * sc);
  ctx.stroke();

  // Frosted-glass top edge specular highlight
  const specG = ctx.createLinearGradient(X + 18 * sc, 0, X + w - 18 * sc, 0);
  specG.addColorStop(0, "rgba(255,255,255,0)");
  specG.addColorStop(0.5, "rgba(255,255,255,0.2)");
  specG.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = specG;
  ctx.fillRect(X + 18 * sc, Y + 1, w - 36 * sc, 1);

  ctx.fillStyle = `rgba(${pal.secondaryRgb},0.12)`;
  ctx.fillRect(X, Y, w, 42 * sc);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i ? pal.secondary : pal.accent;
    ctx.beginPath();
    ctx.arc(X + (26 + i * 22) * sc, Y + 21 * sc, 5.5 * sc, 0, Math.PI * 2);
    ctx.fill();
  }
  drawDecodeLabel(ctx, title, X + w / 2, Y + 26 * sc, 1, lt, pal.secondary, 13 * sc, "center");

  const rowStep = (h - 110 * sc) / Math.max(1, lines.length);
  lines.forEach(([tag, body], i) => {
    const ts = i * stepSec;
    const u = pr(lt, ts, ts + Math.max(0.22, stepSec * 0.72));
    if (u <= 0) return;
    const y = Y + 92 * sc + i * rowStep;
    const ok = tag.startsWith("[ OK ]");
    if (ok) {
      ctx.fillStyle = pal.accent;
      ctx.fillRect(X + 26 * sc, y - 34 * sc, w - 52 * sc, 50 * sc);
    }
    ctx.font = fontMono(19 * sc, 600);
    ctx.fillStyle = ok ? pal.white : pal.secondary;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(tag, X + 44 * sc, y);

    ctx.font = fontCJK(ok ? 900 : 600, 28 * sc);
    ctx.fillStyle = pal.white;
    const shown = typedText(body, u);
    const bodyX = X + Math.min(w * 0.3, 280 * sc);
    ctx.fillText(shown, bodyX, y + 2 * sc);
    if (u < 1 || (ok && Math.floor(lt * 4) % 2 === 0)) {
      const cw = ctx.measureText(shown).width;
      ctx.fillRect(bodyX + cw + 4 * sc, y - 22 * sc, 12 * sc, 28 * sc);
    }
  });

  // Bottom pipeline progress bar
  const barY = Y + h - 32 * sc;
  ctx.fillStyle = pal.secondary;
  ctx.globalAlpha = 0.25;
  ctx.fillRect(X + 26 * sc, barY, w - 52 * sc, 4 * sc);
  ctx.globalAlpha = 1;
  ctx.fillStyle = pal.white;
  ctx.fillRect(X + 26 * sc, barY, (w - 52 * sc) * clamp(progress), 4 * sc);
  drawDecodeLabel(
    ctx,
    `SIGNAL ${String(Math.round(clamp(progress) * 100)).padStart(3, "0")}%`,
    X + w - 26 * sc,
    barY - 10 * sc,
    1,
    lt,
    pal.secondary,
    12 * sc,
    "right"
  );
  ctx.restore();
}

// ---------- Cached 9-Slot Mini-Scene Tile Pool (eliminates 9x full-frame render stutter) ----------

interface MiniTileSlot {
  canvas: HTMLCanvasElement | null;
  lastRenderedAt: number;
  lastPalKey: string;
}

const MINI_POOL: MiniTileSlot[] = Array.from({ length: 9 }, () => ({
  canvas: null,
  lastRenderedAt: -999,
  lastPalKey: "",
}));

function drawProceduralMiniContent(
  m: CanvasRenderingContext2D,
  MW: number,
  MH: number,
  variant: number,
  tt: number,
  audio: KiroAudioFrame,
  pal: ShowcasePalette
): void {
  const sc = MW / 960;
  m.fillStyle = pal.ink;
  m.fillRect(0, 0, MW, MH);

  const kind = ((variant % 9) + 9) % 9;
  const cx = MW / 2;
  const cy = MH / 2;

  if (kind === 0) {
    // Warp ring tunnel
    const rg = m.createRadialGradient(cx, cy, 0, cx, cy, MW * 0.55);
    rg.addColorStop(0, `rgba(${pal.accentRgb},0.55)`);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    m.fillStyle = rg;
    m.fillRect(0, 0, MW, MH);
    for (let i = 0; i < 10; i++) {
      const z = ((((i * 220 - tt * 650) % 2200) + 2200) % 2200) + 90;
      const r = (420 * 400 * sc) / z;
      if (r > MW) continue;
      m.strokeStyle = i % 2 ? pal.white : pal.secondary;
      m.globalAlpha = clamp(1 - z / 2200);
      m.lineWidth = Math.max(1, (260 * sc) / z);
      m.beginPath();
      m.arc(cx, cy, r, 0, Math.PI * 2);
      m.stroke();
    }
    m.globalAlpha = 1;
  } else if (kind === 1) {
    // Rotating 3D wireframe sphere
    m.strokeStyle = pal.secondary;
    m.lineWidth = 1.2 * sc;
    for (let i = 0; i < 9; i++) {
      const a = tt * 0.9 + (i / 9) * Math.PI;
      m.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(a));
      m.beginPath();
      m.ellipse(cx, cy, Math.max(6, Math.abs(Math.cos(a)) * 170 * sc), 170 * sc, 0, 0, Math.PI * 2);
      m.stroke();
    }
    m.globalAlpha = 1;
    drawRosette(m, cx, cy, 9, 2, 6, 150 * sc, tt * 0.8, 1, pal.white, 1.2 * sc, 0.85);
  } else if (kind === 2) {
    // Rosette bloom
    drawSunburstRays(m, MW, MH, tt, pal, 0.35);
    drawRosette(m, cx, cy, 11, 4, 7, 210 * sc, tt * 0.7, 1, pal.white, 1.4 * sc, 0.9);
    drawRosette(m, cx, cy, 8, 3, 5, 160 * sc, -tt * 0.9, 1, pal.secondary, 1.1 * sc, 0.75);
  } else if (kind === 3) {
    // Perspective grid + spectrum horizon
    drawFloorGrid(m, MW, MH, sc * 0.9, tt, pal, false, 900);
    m.fillStyle = pal.white;
    for (let i = 0; i < 32; i++) {
      const h = (14 + audio.spec[i] * 140) * sc;
      m.fillRect(MW * 0.1 + i * ((MW * 0.8) / 32), cy + 20 * sc - h, (MW * 0.8) / 32 - 3 * sc, h);
    }
  } else if (kind === 4) {
    // Kinetic extruded impact
    drawSunburstRays(m, MW, MH, tt * 1.4, pal, 0.4);
    drawExtrudedWord(
      m,
      audio.shortTag.slice(0, 6).toUpperCase(),
      cx,
      cy,
      fontDisplay(900, 118 * sc),
      118 * sc,
      8,
      0.5 + Math.sin(tt * 2) * 0.4,
      pal.white,
      pal.deep,
      pal.accent,
      4 * sc,
      1 + 0.08 * audio.beatPulse
    );
  } else if (kind === 5) {
    // Diagonal typography marquee
    m.fillStyle = pal.accent;
    m.fillRect(0, 0, MW, MH);
    m.save();
    m.translate(cx, cy);
    m.rotate(-0.14);
    const mFont = fontDisplay(900, 74 * sc);
    m.font = mFont;
    m.fillStyle = pal.white;
    const tag = `${audio.shortTag.toUpperCase()}  //  LIVE  //  `;
    const unit = Math.max(80, measureCachedText(m, tag, mFont));
    for (let row = -3; row <= 3; row++) {
      const dir = row % 2 ? 1 : -1;
      const off = (((dir * tt * 260 + row * 90) % unit) + unit) % unit;
      m.globalAlpha = row === 0 ? 0.95 : 0.25;
      for (let x = -MW + off; x < MW; x += unit) {
        m.fillText(tag, x, row * 72 * sc);
      }
    }
    m.restore();
  } else if (kind === 6) {
    // Paper blueprint rosette
    m.fillStyle = pal.paper;
    m.fillRect(0, 0, MW, MH);
    drawGrid(m, MW, MH, 40 * sc, pal.secondary, 0.35, tt * 30);
    drawRosette(m, cx, cy, 10, 3, 6, 185 * sc, tt * 0.5, 1, pal.accent, 1.5 * sc, 0.85);
    drawMarkSeal(m, cx, cy, 62 * sc, tt, pal.accent, 1, { disc: pal.paper });
  } else if (kind === 7) {
    // Oscilloscope symmetry mirror
    drawGrid(m, MW, MH, 44 * sc, pal.accent, 0.2, -tt * 40);
    m.strokeStyle = pal.white;
    m.lineWidth = 2.4 * sc;
    for (const sgn of [-1, 1]) {
      m.beginPath();
      for (let i = 0; i < 80; i++) {
        const px = (i / 79) * MW;
        const py = cy + sgn * (40 * sc + audio.wave[i * 2] * 115 * sc);
        if (i === 0) m.moveTo(px, py);
        else m.lineTo(px, py);
      }
      m.stroke();
    }
  } else {
    // Radar rings & live ticks
    drawTicks(m, cx, cy, 185 * sc, 72, 8 * sc, tt * 0.7, pal.secondary, 0.75);
    drawDashedRing(m, cx, cy, 145 * sc, -tt * 1.1, pal.white, 0.8, 2 * sc, 18);
    drawDashedRing(m, cx, cy, 95 * sc, tt * 1.5, pal.accent, 0.9, 3 * sc, 12);
    const sweep = (tt * 2.2) % (Math.PI * 2);
    m.fillStyle = `rgba(${pal.accentRgb},0.35)`;
    m.beginPath();
    m.moveTo(cx, cy);
    m.arc(cx, cy, 180 * sc, sweep - 0.6, sweep);
    m.closePath();
    m.fill();
  }
}

function drawMiniFrame(
  ctx: CanvasRenderingContext2D,
  variant: number,
  tt: number,
  X: number,
  Y: number,
  w: number,
  h: number,
  borderCol: string,
  lw: number,
  audio: KiroAudioFrame,
  pal: ShowcasePalette,
  isPriority = true
): void {
  const MW = 320;
  const MH = 180;
  const slotIdx = ((variant % MINI_POOL.length) + MINI_POOL.length) % MINI_POOL.length;
  const slot = MINI_POOL[slotIdx];
  const palKey = `${pal.accent}:${pal.secondary}:${audio.shortTag}`;
  const off = ensureOffscreen(slot.canvas, MW, MH);

  if (off) {
    slot.canvas = off.canvas;
    const elapsed = Math.abs(tt - slot.lastRenderedAt);
    const needsRedraw =
      isPriority || slot.lastPalKey !== palKey || slot.lastRenderedAt < -900 || elapsed >= 0.042;
    if (needsRedraw) {
      off.ctx.setTransform(1, 0, 0, 1, 0, 0);
      off.ctx.globalAlpha = 1;
      off.ctx.globalCompositeOperation = "source-over";
      drawProceduralMiniContent(off.ctx, MW, MH, variant, tt, audio, pal);
      slot.lastRenderedAt = tt;
      slot.lastPalKey = palKey;
    }

    const a = w / Math.max(1, h);
    let sw = MW;
    let sh = MW / a;
    if (sh > MH) {
      sh = MH;
      sw = MH * a;
    }
    ctx.drawImage(off.canvas, (MW - sw) / 2, (MH - sh) / 2, sw, sh, X, Y, w, h);

    // Subtle top-left cinema monitor glass sheen
    ctx.save();
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(X, Y);
    ctx.lineTo(X + w * 0.42, Y);
    ctx.lineTo(X + w * 0.16, Y + h);
    ctx.lineTo(X, Y + h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else {
    // Direct clipped fallback when offscreen canvas isn't available (e.g. headless jsdom)
    ctx.save();
    ctx.beginPath();
    ctx.rect(X, Y, w, h);
    ctx.clip();
    ctx.translate(X, Y);
    drawProceduralMiniContent(ctx, Math.max(16, w), Math.max(16, h), variant, tt, audio, pal);
    ctx.restore();
  }

  if (lw > 0) {
    ctx.save();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = lw;
    ctx.strokeRect(X, Y, w, h);
    ctx.restore();
  }
}

// ---------- 14 Choreographed Showcase Scenes ----------

/** 01. Perspective Floor+Ceiling Cyber Grid + Rotating ICO + Live Audio Terminal (s1Prompt / termPanel). */
function sceneTerminal(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  dur: number,
  audio: KiroAudioFrame,
  pal: ShowcasePalette
): SceneResult {
  fillBg(ctx, W, H, pal.ink);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(Math.sin(lt * 1.4) * 0.03);
  ctx.translate(-W / 2, -H / 2);
  drawFloorGrid(ctx, W, H, sc, lt, pal, true, 1100);
  ctx.restore();

  // Floating wireframe icosahedron
  const icoSc = 215 * sc;
  const P = ICO.v.map((v) => {
    const p = rotX(rotY(v, lt * 0.9), lt * 0.5);
    return proj3D(
      [(p[0] * icoSc) / 1.9, (p[1] * icoSc) / 1.9, (p[2] * icoSc) / 1.9 + 900 * sc],
      900 * sc,
      W * 0.84,
      H * 0.3
    );
  });
  drawWirePoly(ctx, P, ICO.e, pal.secondary, 1.2 * sc, 0.72);

  const pw = Math.min(W * 0.82, 1100 * sc);
  const ph = Math.min(H * 0.52, 440 * sc);
  const lines: [string, string][] = [
    ["> TRACK   INPUT ", `${audio.songTitle.slice(0, 22)}  /  ${audio.songArtist.slice(0, 14)}`],
    [
      "> AUDIO   MATRIX",
      `BASS ${Math.round(audio.bass * 100)}% · MID ${Math.round(audio.mid * 100)}% · HIGH ${Math.round(audio.treble * 100)}%`,
    ],
    [
      "> CLOCK   SYNC  ",
      `${Math.round(audio.bpm)} BPM  ·  BAR ${String(audio.barIdx + 1).padStart(2, "0")}.${audio.beatInBar + 1}`,
    ],
    ["[ OK ]  LIVE    ", "音频共振 · 全景展映引擎已锁定"],
  ];

  drawTermPanel(
    ctx,
    W / 2 - pw / 2,
    H / 2 - ph / 2,
    pw,
    ph,
    sc,
    lines,
    lt,
    `kiro@audio  ~/${audio.shortTag.toLowerCase()}`,
    audio.bp,
    pr(lt, 0, Math.max(0.5, dur - 0.2)),
    pal
  );

  return {
    fg: pal.white,
    label: "CH.01 — AUDIO TERMINAL",
    tgt: { x: W / 2, y: H / 2, r: Math.min(W * 0.36, 560 * sc) },
    dark: true,
  };
}

/** 02. 3D Tilted Orbital Carousel Ring around Echo Kinetic Typography (s1Pan). */
function sceneCarousel(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  audio: KiroAudioFrame,
  pal: ShowcasePalette
): SceneResult {
  fillBg(ctx, W, H, pal.ink);
  const rg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 780 * sc);
  rg.addColorStop(0, `rgba(${pal.accentRgb},0.52)`);
  rg.addColorStop(1, "rgba(7,7,12,0)");
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);

  const rot = lt * 0.5 + stepEase(lt, audio.bp) * (Math.PI / 4);
  const tilt = 0.32;
  const f = 1000 * sc;
  const R = 640 * sc;
  const zOffset = 1400 * sc;

  const items = AUDIO_DOMAINS.map((d, i) => {
    const a = rot + (i / AUDIO_DOMAINS.length) * Math.PI * 2;
    const p = rotX([Math.cos(a) * R, 0, Math.sin(a) * R], tilt);
    return { d, i, p: [p[0], p[1] + 30 * sc, p[2] + zOffset] as Vec3 };
  });

  // Orbital ring wire
  ctx.save();
  ctx.strokeStyle = pal.secondary;
  ctx.lineWidth = Math.max(1, 1.3 * sc);
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const p = rotX([Math.cos(a) * R, 0, Math.sin(a) * R], tilt);
    const q = proj3D([p[0], p[1] + 30 * sc, p[2] + zOffset], f, W / 2, H / 2);
    if (i === 0) ctx.moveTo(q[0], q[1]);
    else ctx.lineTo(q[0], q[1]);
  }
  ctx.stroke();
  ctx.restore();

  const drawItem = (it: (typeof items)[number]) => {
    const q = proj3D(it.p, f, W / 2, H / 2);
    const s = f / Math.max(60, it.p[2]);
    const front = it.p[2] < 920 * sc;
    ctx.save();
    ctx.globalAlpha = clamp(1.6 - it.p[2] / (1400 * sc));
    ctx.translate(q[0], q[1]);
    ctx.scale(s, s);
    ctx.font = fontCJK(900, 56 * sc);
    const w = ctx.measureText(it.d[0]).width;
    if (front) {
      const rx = -w / 2 - 24 * sc;
      const ry = -50 * sc;
      const rw = w + 48 * sc;
      const rh = 74 * sc;
      drawRoundedRect(ctx, rx, ry, rw, rh, 14 * sc);
      const cg = ctx.createLinearGradient(rx, ry, rx + rw, ry + rh);
      cg.addColorStop(0, pal.accent);
      cg.addColorStop(1, pal.deep);
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 1.2 * sc;
      ctx.stroke();
    }
    ctx.fillStyle = pal.white;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(it.d[0], -w / 2, 6 * sc);
    ctx.font = fontMono(16 * sc);
    ctx.fillStyle = front ? pal.white : pal.secondary;
    ctx.textAlign = "center";
    ctx.fillText(it.d[1], 0, 48 * sc);
    ctx.restore();
  };

  // Back orbital items
  items
    .filter((i) => i.p[2] >= zOffset)
    .sort((a, b) => b.p[2] - a.p[2])
    .forEach(drawItem);

  // Central echo kinetic typography
  const pulse = audio.beatPulse;
  const hero = audio.shortTag.toUpperCase();
  const isCJK = /[\u4e00-\u9fa5]/.test(hero);
  const sz = (hero.length > 6 ? 132 : 184) * sc;
  const font = isCJK ? fontCJK(900, sz) : fontDisplay(900, sz);

  for (let e = 3; e >= 1; e--) {
    drawWord(ctx, hero, W / 2, H / 2 - 20 * sc, font, sz, {
      col: pal.secondary,
      stroke: true,
      lw: 1.2 * sc,
      scale: 1 + e * 0.07 * pulse + 0.01,
    });
  }
  drawWord(ctx, hero, W / 2, H / 2 - 20 * sc, font, sz, {
    col: pal.white,
    scale: 1 + 0.05 * pulse,
    reveal: (i) => oE(pr(lt, i * 0.05, 0.3 + i * 0.05)),
  });
  drawDecodeLabel(
    ctx,
    `SONIC  ORBIT  ·  ${audio.songArtist.slice(0, 18).toUpperCase()}`,
    W / 2,
    H / 2 + 108 * sc,
    pr(lt, 0.15, 0.55),
    audio.t,
    pal.secondary,
    21 * sc,
    "center"
  );

  // Front orbital items
  items
    .filter((i) => i.p[2] < zOffset)
    .sort((a, b) => b.p[2] - a.p[2])
    .forEach(drawItem);

  const activeIdx = ((Math.floor(stepEase(lt, audio.bp)) % 8) + 8) % 8;
  drawDecodeLabel(
    ctx,
    `CHANNELS 08  ::  ACTIVE ${AUDIO_DOMAINS[activeIdx][1]}`,
    90 * sc,
    H - 125 * sc,
    1,
    audio.t,
    pal.secondary,
    14 * sc
  );

  return {
    fg: pal.white,
    label: "CH.01 — ORBITAL CAROUSEL",
    tgt: { x: W / 2, y: H / 2 - 20 * sc, r: 410 * sc },
    dark: true,
  };
}

/** 03. 50/50 High-Contrast Split-Screen + Diagonal Slash + Animated Checkmark + Beat-Strobe Invert (s1Ship). */
function sceneSplitScreen(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  audio: KiroAudioFrame,
  pal: ShowcasePalette
): SceneResult {
  const bp = audio.bp;
  const fl = lt >= bp * 3 && lt < bp * 3 + 0.14;

  // Left half: Paper / Accent
  const leftInk = pal.paperAccent;
  const onAccentInk = pal.accent === KIRO_LIME ? pal.ink : pal.white;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W / 2, H);
  ctx.clip();
  fillBg(ctx, W, H, fl ? pal.accent : pal.paper);
  drawGrid(ctx, W, H, 60 * sc, pal.secondary, 0.3, lt * 40);
  drawRosette(ctx, W / 2, H / 2, 12, 5, 8, 460 * sc, lt * 0.5, 1, leftInk, 1.2 * sc, 0.35);
  drawWord(ctx, "原始信号", W * 0.25, H / 2, fontCJK(900, 128 * sc), 128 * sc, {
    col: fl ? onAccentInk : leftInk,
    reveal: (i) => oE(pr(lt, i * 0.05, 0.3 + i * 0.05)),
  });
  const su = oE(pr(lt, bp, bp + 0.26));
  if (su > 0) {
    ctx.fillStyle = fl ? onAccentInk : leftInk;
    ctx.save();
    ctx.translate(W * 0.25, H / 2);
    ctx.rotate(-0.055);
    ctx.fillRect(-290 * sc, -8 * sc, 580 * sc * su, 16 * sc);
    ctx.restore();
  }
  drawDecodeLabel(
    ctx,
    "RAW  SIGNAL",
    W * 0.25,
    H / 2 + 132 * sc,
    pr(lt, bp, bp + 0.38),
    audio.t,
    fl ? onAccentInk : leftInk,
    24 * sc,
    "center"
  );
  ctx.restore();

  // Right half: Ink / White
  ctx.save();
  ctx.beginPath();
  ctx.rect(W / 2, 0, W / 2, H);
  ctx.clip();
  fillBg(ctx, W, H, fl ? pal.white : pal.ink);
  drawGrid(ctx, W, H, 60 * sc, pal.accent, 0.25, -lt * 40);
  drawRosette(ctx, W / 2, H / 2, 12, 5, 8, 460 * sc, -lt * 0.5, 1, pal.secondary, 1.2 * sc, 0.35);
  if (lt < bp * 2) {
    ctx.save();
    ctx.strokeStyle = pal.secondary;
    ctx.setLineDash([8 * sc, 8 * sc]);
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.5 * sc;
    ctx.strokeRect(W * 0.75 - 300 * sc, H / 2 - 84 * sc, 600 * sc, 168 * sc);
    ctx.restore();
    drawDecodeLabel(
      ctx,
      "SYNCING  MASTER …",
      W * 0.75,
      H / 2 + 8 * sc,
      1,
      audio.t,
      pal.secondary,
      19 * sc,
      "center"
    );
  } else {
    drawWord(ctx, "现场母带", W * 0.75, H / 2, fontCJK(900, 128 * sc), 128 * sc, {
      col: fl ? pal.ink : pal.white,
      reveal: (i) => oE(pr(lt, bp * 2 + i * 0.05, bp * 2 + 0.3 + i * 0.05)),
    });
  }
  drawCheckmark(
    ctx,
    W * 0.75 + 290 * sc,
    H / 2 - 140 * sc,
    84 * sc,
    pr(lt, bp * 3, bp * 3 + 0.25),
    pal.accent,
    13 * sc
  );
  drawDecodeLabel(
    ctx,
    "LIVE  MASTER",
    W * 0.75,
    H / 2 + 132 * sc,
    pr(lt, bp * 2 + 0.15, bp * 2 + 0.45),
    audio.t,
    fl ? pal.ink : pal.white,
    24 * sc,
    "center"
  );
  ctx.restore();

  // Center split divider
  ctx.fillStyle = pal.secondary;
  ctx.fillRect(W / 2 - 1, 0, 2, H);

  return {
    fg: pal.secondary,
    label: "CH.01 — SPLIT CONTRAST",
    tgt:
      lt < bp * 2 ? { x: W * 0.25, y: H / 2, r: 300 * sc } : { x: W * 0.75, y: H / 2, r: 300 * sc },
    dark: true,
    flash: fl ? 0.32 : 0,
  };
}

/** 04. Isometric 3D Stacked Cube Pyramid + Elastic Drop-In + Dashed Ring (visBlocks / s2Tool). */
function sceneIsoStack(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  audio: KiroAudioFrame,
  pal: ShowcasePalette
): SceneResult {
  const inkFg = pal.paperAccent;
  fillBg(ctx, W, H, pal.paper);
  drawWedge(ctx, W, H, pal.wedgeRgb);
  drawGrid(ctx, W, H, 60 * sc, pal.secondary, 0.3, -lt * 40);

  const vx = W * 0.72;
  const vy = H * 0.52;
  drawWord(ctx, "STACK", vx, vy, fontDisplay(900, 270 * sc), 270 * sc, {
    col: inkFg,
    stroke: true,
    lw: 1.2 * sc,
    scale: 1 + lt * 0.025,
  });

  // 14-cube 3-tier isometric pyramid with elastic bounce
  const cubeS = 58 * sc;
  const k = 0.866;
  const cubes: [number, number, number][] = [];
  for (let lv = 0; lv < 3; lv++) {
    for (let i = 0; i < 3 - lv; i++) {
      for (let j = 0; j < 3 - lv; j++) {
        cubes.push([i + lv * 0.5, j + lv * 0.5, lv]);
      }
    }
  }
  cubes.sort((a, b) => a[2] - b[2] || a[0] + a[1] - (b[0] + b[1]));
  cubes.forEach((c, n) => {
    const u = oB(clamp((lt - (n * audio.bp) / 4.5) / 0.24));
    if (u <= 0) return;
    const bounce = audio.spec[(n * 3) % 48] * 18 * sc;
    const px = vx + (c[0] - c[1]) * cubeS * k;
    const py =
      vy + 58 * sc + ((c[0] + c[1]) * cubeS) / 2 - c[2] * cubeS - (1 - u) * 280 * sc - bounce;
    ctx.save();
    ctx.globalAlpha = clamp(u * 2);
    drawIsoCube(
      ctx,
      px,
      py,
      cubeS,
      n === cubes.length - 1 ? pal.white : pal.secondary,
      pal.accent,
      pal.deep
    );
    ctx.restore();
  });

  drawDecodeLabel(
    ctx,
    "HARMONIC.STACK",
    vx,
    vy - 220 * sc,
    pr(lt, 0.5, 0.9),
    audio.t,
    inkFg,
    20 * sc,
    "center"
  );
  drawDashedRing(ctx, vx, vy + 20 * sc, 310 * sc, lt * 0.6, inkFg, 0.52, 1.6 * sc, 28, 0.5);
  drawDecodeLabel(
    ctx,
    `LAYERS  ×${Math.max(1, Math.floor(14 + audio.rms * 64))}`,
    vx + 220 * sc,
    vy + 245 * sc,
    1,
    audio.t,
    inkFg,
    15 * sc,
    "center"
  );

  // Left editorial column
  const pop = 1 + 0.16 * dec(lt, 0, 10);
  drawDecodeLabel(
    ctx,
    "04 / 14   ·   MODULE: HARMONIC",
    105 * sc,
    H * 0.26,
    pr(lt, 0, 0.3),
    audio.t,
    inkFg,
    17 * sc
  );
  drawWord(
    ctx,
    audio.shortTag.slice(0, 7).toUpperCase(),
    105 * sc,
    H * 0.38,
    fontDisplay(900, 118 * sc),
    118 * sc,
    {
      align: "left",
      col: inkFg,
      reveal: (i) => oE(pr(lt, i * 0.03, 0.24 + i * 0.03)),
    }
  );
  if (pop > 1.01) {
    ctx.save();
    ctx.globalAlpha = (pop - 1) * 3;
    drawWord(
      ctx,
      audio.shortTag.slice(0, 7).toUpperCase(),
      105 * sc,
      H * 0.38,
      fontDisplay(900, 118 * sc),
      118 * sc,
      {
        align: "left",
        col: inkFg,
        stroke: true,
        lw: 2 * sc,
        scale: pop,
      }
    );
    ctx.restore();
  }
  ctx.save();
  ctx.font = fontCJK(700, 40 * sc);
  ctx.fillStyle = inkFg;
  ctx.textAlign = "left";
  ctx.fillText("声部堆叠 · 等距空间律动", 108 * sc, H * 0.52);
  ctx.restore();

  const chips = ["低频基底", "中频织体", "高频泛音"];
  let cxp = 108 * sc;
  const activeChip = Math.min(2, Math.floor(lt / Math.max(0.25, audio.bp)));
  chips.forEach((c, idx) => {
    const u = oB(pr(lt, idx * audio.bp * 0.55, idx * audio.bp * 0.55 + 0.3));
    const w = drawPillChip(ctx, cxp, H * 0.6, c, u, inkFg, pal.paper, idx === activeChip, 26 * sc);
    cxp += (w || 180 * sc) + 18 * sc;
  });

  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = inkFg;
    ctx.globalAlpha = i === audio.beatInBar ? 1 : 0.25;
    ctx.fillRect(108 * sc + i * 34 * sc, H * 0.76, 24 * sc, 6 * sc);
  }
  ctx.globalAlpha = 1;

  return {
    fg: inkFg,
    label: "CH.01 — ISOMETRIC STACK",
    tgt: { x: vx, y: vy, r: 310 * sc },
    dark: false,
  };
}

/** 05. Cinema Premiere Title: 12-Beam Sunburst Rays + Shards + Anamorphic Flare + 2.39:1 Letterbox (s3Title). */
function scenePremiereTitle(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  audio: KiroAudioFrame,
  pal: ShowcasePalette,
  letterboxStrength: number
): SceneResult {
  fillBg(ctx, W, H, pal.ink);
  drawSunburstRays(ctx, W, H, lt, pal, 0.42);

  // Beat-triggered expanding shockwave rings
  for (let k = 0; k < 4; k++) {
    const u = pr(lt, k * audio.bp, k * audio.bp + 0.6);
    if (u > 0 && u < 1) {
      ctx.strokeStyle = k % 2 ? pal.secondary : pal.white;
      ctx.globalAlpha = 1 - u;
      ctx.lineWidth = (2 + 8 * (1 - u)) * sc;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, (90 + oE(u) * 1100) * sc, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // Exploding geometric shards
  const shardColors = [pal.white, pal.secondary, pal.accent];
  for (const s of TITLE_SHARDS) {
    const d = (s.sp * lt * (1 - 0.22 * Math.min(lt, 2)) + 55) * sc;
    const alpha = clamp(1 - lt * 0.48);
    if (alpha <= 0.02) continue;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(W / 2 + Math.cos(s.a) * d, H / 2 + Math.sin(s.a) * d);
    ctx.rotate(s.rs * lt + s.a);
    ctx.fillStyle = shardColors[s.colIdx];
    const sz = s.sz * sc;
    ctx.beginPath();
    ctx.moveTo(0, -sz);
    ctx.lineTo(sz * 0.3, sz * 0.6);
    ctx.lineTo(-sz * 0.25, sz * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const title = audio.shortTag.toUpperCase();
  const isCJK = /[\u4e00-\u9fa5]/.test(title);
  const sz = (title.length > 6 ? 148 : 196) * sc;
  const font = isCJK ? fontCJK(900, sz) : fontDisplay(900, sz);
  const scale = 1 + 0.14 * audio.beatPulse;
  drawExtrudedWord(
    ctx,
    title,
    W / 2,
    H / 2 - 18 * sc,
    font,
    sz,
    16,
    Math.PI * 0.32 + Math.sin(lt * 1.8) * 0.4,
    pal.white,
    pal.deep,
    pal.accent,
    8 * sc,
    scale
  );

  // Horizontal anamorphic cinema lens flare + central beat glint
  drawAnamorphicFlare(
    ctx,
    W / 2,
    H / 2 - 18 * sc,
    W * (0.58 + 0.42 * audio.beatPulse),
    sc,
    0.88,
    pal
  );
  if (audio.beatPulse > 0.2) {
    drawStarGlint(
      ctx,
      W / 2,
      H / 2 - 18 * sc,
      (44 + audio.beatPulse * 46) * sc,
      lt * 0.35,
      audio.beatPulse * 0.78
    );
  }

  drawWord(
    ctx,
    `NOW  PLAYING  ·  ${audio.songArtist.slice(0, 18).toUpperCase()}`,
    W / 2,
    H / 2 + 132 * sc,
    fontDisplay(300, 30 * sc),
    30 * sc,
    {
      col: pal.secondary,
      track: 5 * sc,
      reveal: (i) => oE(pr(lt, 0.25 + i * 0.015, 0.55 + i * 0.015)),
    }
  );

  drawLetterbox(
    ctx,
    W,
    H,
    pr(lt, 0, 0.3),
    Math.max(0.85, letterboxStrength),
    "#000000",
    pal.secondaryRgb
  );
  const activeLb =
    H * 0.128 * oE(pr(lt, 0, 0.3)) * clamp(Math.max(0.85, letterboxStrength), 0, 1.5);
  const topY = Math.max(getKiroHudTopInset(H, sc, 28), activeLb + 14 * sc);
  drawDecodeLabel(
    ctx,
    `EP.01   SC.05   TK.${String(audio.barIdx + 1).padStart(2, "0")}`,
    105 * sc,
    topY + 46 * sc,
    1,
    audio.t,
    pal.secondary,
    15 * sc
  );
  drawDecodeLabel(
    ctx,
    "KIRO  CINEMA  ::  2.39 : 1",
    W - 105 * sc,
    H - activeLb - 24 * sc,
    1,
    audio.t,
    pal.secondary,
    15 * sc,
    "right"
  );

  return {
    fg: pal.white,
    label: "CH.02 — CINEMA PREMIERE",
    tgt: { x: W / 2, y: H / 2 - 18 * sc, r: 520 * sc },
    dark: true,
    flash: dec(lt, 0, 10) * 0.65,
    suppressGlobalLetterbox: true,
  };
}

/** 06. Multi-Track NLE Video/Audio Timeline Editor (s3Pipe). */
function sceneNleTimeline(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  dur: number,
  audio: KiroAudioFrame,
  pal: ShowcasePalette
): SceneResult {
  fillBg(ctx, W, H, pal.ink);
  drawGrid(ctx, W, H, 40 * sc, pal.accent, 0.12);

  const u = pr(lt, 0, Math.max(0.5, dur - 0.05));
  const si = clamp(Math.floor(u * 5), 0, 4);
  const st = NLE_STAGES[si];
  const topSafe = getKiroHudTopInset(H, sc, 36);

  // Live preview monitor
  const Mw = Math.min(W * 0.62, 860 * sc);
  const Mh = Math.min(H * 0.36, 360 * sc);
  const MX = W / 2 - Mw / 2;
  const MY = Math.max(topSafe + 42 * sc, H * 0.14);
  drawMiniFrame(ctx, st[2], audio.t + si * 2, MX, MY, Mw, Mh, pal.secondary, 1.5 * sc, audio, pal);

  ctx.fillStyle = "rgba(0,0,0,0.62)";
  ctx.fillRect(MX, MY + Mh - 56 * sc, Mw, 56 * sc);
  ctx.save();
  ctx.font = fontCJK(900, 34 * sc);
  ctx.fillStyle = pal.white;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(st[0], MX + 22 * sc, MY + Mh - 16 * sc);
  ctx.restore();
  drawDecodeLabel(
    ctx,
    `${st[1]}  ::  ${String(si + 1).padStart(2, "0")}/05`,
    MX + 108 * sc,
    MY + Mh - 22 * sc,
    1,
    audio.t,
    pal.secondary,
    15 * sc
  );
  drawDecodeLabel(
    ctx,
    `REC ●  TC 00:00:${String(Math.floor(lt * 24)).padStart(2, "0")}:${String(Math.floor(lt * 600) % 24).padStart(2, "0")}`,
    MX + Mw - 18 * sc,
    MY + 28 * sc,
    1,
    audio.t,
    pal.white,
    13 * sc,
    "right"
  );

  // Multi-track NLE timeline (V2 / V1 / A1 / A2)
  const TX = Math.max(120 * sc, W * 0.11);
  const TW = W - Math.max(85 * sc, W * 0.06) - TX;
  const TY = Math.max(MY + Mh + 54 * sc, H * 0.59);
  const trackH = Math.min(52 * sc, (H - TY - 95 * sc) / 4.4);
  const trackGap = trackH + 10 * sc;
  const tracks = ["V2", "V1", "A1", "A2"];

  // Ruler ticks
  ctx.save();
  ctx.strokeStyle = pal.secondary;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 100; i++) {
    const px = TX + (i / 100) * TW;
    ctx.moveTo(px, TY - 10 * sc);
    ctx.lineTo(px, TY - (i % 10 ? 14 : 24) * sc);
  }
  ctx.stroke();
  ctx.restore();

  const playX = TX + u * TW;
  tracks.forEach((tr, j) => {
    const y = TY + 8 * sc + j * trackGap;
    drawDecodeLabel(ctx, tr, TX - 54 * sc, y + trackH * 0.65, 1, audio.t, pal.secondary, 15 * sc);
    ctx.fillStyle = `rgba(${pal.secondaryRgb},0.06)`;
    ctx.fillRect(TX, y, TW, trackH);

    for (let s = 0; s < 5; s++) {
      const segs: [number, number][] =
        j === 0
          ? [[0.1, 0.55]]
          : j === 1
            ? [
                [0.02, 0.48],
                [0.52, 0.98],
              ]
            : j === 2
              ? [[0.0, 0.92]]
              : [[0.28, 0.74]];
      for (const [a, b] of segs) {
        const cx0 = TX + ((s + a) / 5) * TW;
        const cw0 = ((b - a) / 5) * TW;
        const vis = clamp(playX - cx0, 0, cw0);
        if (vis <= 1) continue;

        ctx.save();
        drawRoundedRect(ctx, cx0, y + 3 * sc, vis, trackH - 6 * sc, 6 * sc);
        if (j < 2) {
          ctx.fillStyle = j === 1 ? pal.accent : pal.secondary;
          ctx.fill();
          if (vis > 75 * sc) {
            ctx.font = fontCJK(700, 14 * sc);
            ctx.fillStyle = j === 1 ? pal.white : pal.ink;
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillText(
              `${NLE_STAGES[s][0]} ${j === 1 ? "A" : "B"}${s + 1}`,
              cx0 + 10 * sc,
              y + trackH / 2
            );
          }
        } else {
          ctx.strokeStyle = pal.secondary;
          ctx.lineWidth = 1.4 * sc;
          ctx.stroke();
          ctx.beginPath();
          ctx.rect(cx0, y + 3 * sc, vis, trackH - 6 * sc);
          ctx.clip();
          ctx.beginPath();
          ctx.strokeStyle = pal.white;
          ctx.lineWidth = 1.3 * sc;
          for (let q = 0; q < 54; q++) {
            const px = cx0 + (q / 53) * cw0;
            const py = y + trackH / 2 + audio.wave[(q * 2 + s * 13) % 160] * (trackH * 0.36);
            if (q === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  });

  // Stage headers
  NLE_STAGES.forEach((s, i) => {
    const on = si >= i;
    ctx.save();
    ctx.font = fontCJK(on ? 900 : 500, 20 * sc);
    ctx.fillStyle = on ? pal.white : pal.secondary;
    ctx.textAlign = "center";
    ctx.fillText(s[0], TX + ((i + 0.5) / 5) * TW, TY - 32 * sc);
    ctx.restore();
  });

  // Sweeping playhead
  const lineH = tracks.length * trackGap + 24 * sc;
  ctx.fillStyle = pal.white;
  ctx.fillRect(playX - 1, TY - 28 * sc, 2.5, lineH);
  ctx.beginPath();
  ctx.moveTo(playX - 9 * sc, TY - 28 * sc);
  ctx.lineTo(playX + 10 * sc, TY - 28 * sc);
  ctx.lineTo(playX + 0.5, TY - 14 * sc);
  ctx.closePath();
  ctx.fill();

  return {
    fg: pal.white,
    label: "CH.02 — NLE TIMELINE",
    tgt: { x: playX, y: TY + lineH * 0.45, r: 58 * sc },
    dark: true,
  };
}

/** 07. Tilted 35mm Cinema Filmstrip Reel + Scrolling Sprocket Perfs + Embedded Mini-Frames (s3Strip). */
function sceneFilmstrip(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  audio: KiroAudioFrame,
  pal: ShowcasePalette
): SceneResult {
  fillBg(ctx, W, H, pal.ink);
  drawGrid(ctx, W, H, 60 * sc, pal.accent, 0.15, lt * 80);

  ctx.save();
  ctx.translate(W / 2, H * 0.58);
  ctx.rotate(-0.07);
  ctx.translate(-W / 2, -H * 0.58);

  const sh = 410 * sc;
  const sy = H * 0.58 - sh / 2;
  const fw = 560 * sc;
  const fh = 315 * sc;
  const gap = 46 * sc;
  const unit = fw + gap;
  const off = lt * 400 * sc + stepEase(lt, audio.bp) * 150 * sc;

  ctx.fillStyle = "#0d0d16";
  ctx.fillRect(-320 * sc, sy, W + 640 * sc, sh);
  drawSprocketPerfs(
    ctx,
    -320 * sc,
    sy + 6 * sc,
    W + 640 * sc,
    30 * sc,
    sc,
    -off,
    "#0d0d16",
    pal.secondary
  );
  drawSprocketPerfs(
    ctx,
    -320 * sc,
    sy + sh - 36 * sc,
    W + 640 * sc,
    30 * sc,
    sc,
    -off,
    "#0d0d16",
    pal.secondary
  );

  for (let k = -1; k < 5; k++) {
    const idx = Math.floor(off / unit) + k;
    const px = -260 * sc + idx * unit - off + 90 * sc;
    const n = ((idx % 9) + 9) % 9;
    if (px > W + 320 * sc || px + fw < -320 * sc) continue;
    drawMiniFrame(
      ctx,
      n,
      audio.t + n * 0.7,
      px,
      sy + 46 * sc,
      fw,
      fh,
      pal.secondary,
      1.2 * sc,
      audio,
      pal,
      k === 1
    );
    drawDecodeLabel(
      ctx,
      `SHOT ${String(n + 1).padStart(2, "0")}  //  ${STORYBOARD_NOTES[n]}`,
      px + 12 * sc,
      sy + 46 * sc + 24 * sc,
      1,
      audio.t,
      pal.white,
      13 * sc
    );
  }
  ctx.restore();

  const topSafe = getKiroHudTopInset(H, sc, 36);
  drawWord(
    ctx,
    "每一帧，随声律动",
    105 * sc,
    Math.max(topSafe + 68 * sc, H * 0.2),
    fontCJK(900, 76 * sc),
    76 * sc,
    {
      align: "left",
      col: pal.white,
      reveal: (i) => oE(pr(lt, i * 0.04, 0.3 + i * 0.04)),
    }
  );
  drawDecodeLabel(
    ctx,
    `EVERY  FRAME,  AUDIO-DRIVEN  ::  35MM  ::  ${Math.round(audio.bpm)} BPM`,
    108 * sc,
    Math.max(topSafe + 126 * sc, H * 0.2 + 62 * sc),
    pr(lt, 0.2, 0.6),
    audio.t,
    pal.secondary,
    17 * sc
  );

  return {
    fg: pal.white,
    label: "CH.02 — 35MM FILMSTRIP",
    tgt: { x: W / 2, y: H * 0.58, r: 310 * sc },
    dark: true,
  };
}

/** 08. 3×3 Live Animated 9-Shot Storyboard Contact Sheet + Zooming Active Frame Highlight (s3Board). */
function sceneStoryboard(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  dur: number,
  audio: KiroAudioFrame,
  pal: ShowcasePalette
): SceneResult {
  fillBg(ctx, W, H, pal.ink);
  drawGrid(ctx, W, H, 60 * sc, pal.accent, 0.12);

  const fw = 360 * sc;
  const fh = 202 * sc;
  const g = 24 * sc;
  const tw = 3 * fw + 2 * g;
  const th = 3 * fh + 2 * g;
  const n = clamp(Math.floor(lt / (audio.bp / 2.6)) + 1, 1, 9);
  const z = 1 + 0.08 * (lt / Math.max(0.5, dur));
  const centerY = H / 2 + 26 * sc;

  ctx.save();
  ctx.translate(W / 2, centerY);
  ctx.scale(z, z);
  ctx.rotate(-0.014 + lt * 0.005);
  ctx.translate(-W / 2, -centerY);

  const ox = W / 2 - tw / 2;
  const oy = centerY - th / 2;
  for (let i = 0; i < 9; i++) {
    const px = ox + (i % 3) * (fw + g);
    const py = oy + Math.floor(i / 3) * (fh + g);
    if (i >= n) {
      ctx.save();
      ctx.strokeStyle = pal.secondary;
      ctx.globalAlpha = 0.35;
      ctx.setLineDash([6 * sc, 6 * sc]);
      ctx.strokeRect(px, py, fw, fh);
      ctx.restore();
      drawDecodeLabel(
        ctx,
        String(i + 1).padStart(2, "0"),
        px + fw / 2,
        py + fh / 2 + 6 * sc,
        1,
        audio.t,
        pal.secondary,
        18 * sc,
        "center"
      );
      continue;
    }
    const cur = i === n - 1;
    drawMiniFrame(
      ctx,
      i,
      audio.t + i * 0.9,
      px,
      py,
      fw,
      fh,
      cur ? pal.white : pal.secondary,
      cur ? 3.5 * sc : 1.1 * sc,
      audio,
      pal,
      cur
    );
    ctx.fillStyle = "rgba(0,0,0,0.62)";
    ctx.fillRect(px, py + fh - 28 * sc, fw, 28 * sc);
    drawDecodeLabel(
      ctx,
      String(i + 1).padStart(2, "0"),
      px + 10 * sc,
      py + fh - 8 * sc,
      1,
      audio.t,
      pal.white,
      13 * sc
    );
    ctx.save();
    ctx.font = fontCJK(600, 14 * sc);
    ctx.fillStyle = pal.white;
    ctx.textAlign = "right";
    ctx.fillText(STORYBOARD_NOTES[i], px + fw - 10 * sc, py + fh - 8 * sc);
    ctx.restore();
  }
  ctx.restore();

  const ci = n - 1;
  const cpx = ox + (ci % 3) * (fw + g) + fw / 2;
  const cpy = oy + Math.floor(ci / 3) * (fh + g) + fh / 2;

  return {
    fg: pal.white,
    label: "CH.02 — 9-SHOT STORYBOARD",
    tgt: {
      x: W / 2 + (cpx - W / 2) * z,
      y: centerY + (cpy - centerY) * z,
      r: 205 * sc * z,
    },
    dark: true,
  };
}

/** 09. 2×4 3D Y-Flipping Card Matrix (s3Crew). */
function sceneFlipMatrix(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  audio: KiroAudioFrame,
  pal: ShowcasePalette
): SceneResult {
  fillBg(ctx, W, H, pal.ink);
  drawGrid(ctx, W, H, 60 * sc, pal.accent, 0.15);

  const pulse = audio.beatPulse;
  const topSafe = getKiroHudTopInset(H, sc, 36);
  const headY = Math.max(topSafe + 74 * sc, H * 0.22);

  drawWord(ctx, "八维声场矩阵", W / 2, headY, fontCJK(900, 96 * sc), 96 * sc, {
    col: pal.white,
    scale: 1 + 0.03 * pulse,
    reveal: (i) => oE(pr(lt, i * 0.04, 0.3 + i * 0.04)),
  });
  drawWord(
    ctx,
    "8-CHANNEL  AUDIO  ENGINE",
    W / 2,
    headY + 82 * sc,
    fontDisplay(300, 26 * sc),
    26 * sc,
    {
      col: pal.secondary,
      track: 6 * sc,
    }
  );

  const cw = 285 * sc;
  const ch = 160 * sc;
  const gap = 26 * sc;
  const gx0 = W / 2 - (4 * cw + 3 * gap) / 2;
  const gy0 = Math.max(headY + 132 * sc, H * 0.43);

  ENGINE_ROLES.forEach(([zh, en], i) => {
    const cx0 = gx0 + (i % 4) * (cw + gap);
    const cy0 = gy0 + Math.floor(i / 4) * (ch + gap);
    const tf = 0.08 + (i * audio.bp) / 2.2;
    const u = pr(lt, tf, tf + 0.18);
    const active = u >= 0.5;
    const bandEnergy = audio.spec[(i * 5) % 48];

    ctx.save();
    ctx.translate(cx0 + cw / 2, cy0 + ch / 2);
    ctx.scale(1, Math.max(0.02, Math.abs(Math.cos(u * Math.PI))));
    drawRoundedRect(ctx, -cw / 2, -ch / 2, cw, ch, 14 * sc);
    ctx.fillStyle = active ? pal.accent : `rgba(${pal.secondaryRgb},0.06)`;
    ctx.fill();
    ctx.strokeStyle = active ? pal.white : pal.secondary;
    ctx.lineWidth = 1.5 * sc;
    ctx.stroke();

    // Top-edge frosted glass highlight inside card
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(-cw / 2 + 16 * sc, -ch / 2 + 1, cw - 32 * sc, 1);

    ctx.textAlign = "center";
    if (!active) {
      ctx.font = fontCJK(900, 48 * sc);
      ctx.fillStyle = pal.white;
      ctx.fillText(zh, 0, 10 * sc);
      ctx.font = fontMono(14 * sc);
      ctx.fillStyle = pal.secondary;
      ctx.fillText(en, 0, 48 * sc);
    } else {
      ctx.font = fontDisplay(900, 52 * sc);
      ctx.fillStyle = pal.white;
      ctx.fillText("ON", -44 * sc, 18 * sc);
      ctx.font = fontCJK(700, 26 * sc);
      ctx.fillText(zh, 58 * sc, 14 * sc);
      ctx.font = fontMono(12 * sc);
      ctx.fillText(`${en} :: ${Math.round(bandEnergy * 100)}%`, 0, 56 * sc);
    }
    ctx.restore();
  });

  const flipped = clamp(Math.floor((lt - 0.08) / (audio.bp / 2.2)) + 1, 0, 8);
  drawDecodeLabel(
    ctx,
    `MATRIX  ${flipped}/8  →  ACTIVE`,
    W / 2,
    gy0 + 2 * (ch + gap) + 26 * sc,
    1,
    audio.t,
    pal.secondary,
    17 * sc,
    "center"
  );
  drawMarkSeal(ctx, W - 155 * sc, headY, 54 * sc, audio.t, pal.white, 1);

  return {
    fg: pal.white,
    label: "CH.03 — FLIP MATRIX",
    tgt: { x: W / 2, y: gy0 + ch + gap * 0.5, r: Math.min(W * 0.42, 620 * sc) },
    dark: true,
  };
}

/** 10. Mechanical Split-Flap Flip-Clock Card (kWeights). */
function sceneFlipClock(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  audio: KiroAudioFrame,
  pal: ShowcasePalette
): SceneResult {
  const inkFg = pal.paperAccent;
  fillBg(ctx, W, H, pal.paper);
  drawWedge(ctx, W, H, pal.wedgeRgb);
  drawGrid(ctx, W, H, 60 * sc, pal.secondary, 0.28, -lt * 20);

  const flip = pr(lt, audio.bp * 1.4, audio.bp * 1.4 + 0.36);
  const cxp = W * 0.31;
  const cyp = H * 0.52;
  const mm = String(Math.floor(audio.musicTime / 60)).padStart(2, "0");
  const ss = String(Math.floor(audio.musicTime % 60)).padStart(2, "0");
  const beforeStr = `${Math.round(audio.bpm)}`;
  const afterStr = `${mm}:${ss}`;

  drawTicks(ctx, cxp, cyp, 350 * sc, 120, 6 * sc, lt * 0.3, inkFg, 0.42);

  // Split-flap mechanical clock card
  ctx.save();
  ctx.translate(cxp, cyp);
  ctx.scale(1, Math.max(0.02, Math.abs(Math.cos(flip * Math.PI))));
  drawRoundedRect(ctx, -280 * sc, -185 * sc, 560 * sc, 370 * sc, 24 * sc);
  ctx.fillStyle = inkFg;
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.fillRect(-252 * sc, -184 * sc, 504 * sc, 1.5);
  // Mechanical center split seam & hinge notches
  ctx.fillStyle = pal.paper;
  ctx.fillRect(-280 * sc, -4 * sc, 560 * sc, 6 * sc);
  drawWord(
    ctx,
    flip < 0.5 ? beforeStr : afterStr,
    0,
    -6 * sc,
    fontDisplay(900, 152 * sc),
    152 * sc,
    { col: pal.white }
  );
  ctx.restore();

  drawDecodeLabel(
    ctx,
    flip < 0.5 ? "TEMPO  BPM" : "TIMECODE",
    cxp,
    cyp + 235 * sc,
    1,
    audio.t,
    inkFg,
    20 * sc,
    "center"
  );

  // Right kinetic editorial stack
  drawWord(ctx, "节拍锁定", W * 0.56, H * 0.36, fontCJK(900, 108 * sc), 108 * sc, {
    align: "left",
    col: inkFg,
    reveal: (i) => oE(pr(lt, i * 0.05, 0.3 + i * 0.05)),
  });
  drawWord(ctx, "机械翻页时码", W * 0.56, H * 0.36 + 128 * sc, fontCJK(900, 96 * sc), 96 * sc, {
    align: "left",
    col: inkFg,
    reveal: (i) => oE(pr(lt, audio.bp + i * 0.05, audio.bp + 0.3 + i * 0.05)),
  });

  ctx.save();
  ctx.font = fontCJK(700, 28 * sc);
  ctx.fillStyle = inkFg;
  ctx.textAlign = "left";
  ctx.fillText(
    `${audio.songTitle.slice(0, 18)}  ·  BAR ${String(audio.barIdx + 1).padStart(2, "0")}.${audio.beatInBar + 1}`,
    W * 0.56,
    H * 0.36 + 238 * sc
  );
  ctx.restore();

  drawDecodeLabel(
    ctx,
    `PHASE  ::  ${Math.round(audio.beatPhase * 100)}%  ::  SYNC LOCK`,
    W * 0.56,
    H * 0.36 + 288 * sc,
    pr(lt, 0.4, 0.8),
    audio.t,
    inkFg,
    17 * sc
  );

  return {
    fg: inkFg,
    label: "CH.03 — SPLIT-FLAP CLOCK",
    tgt: { x: cxp, y: cyp, r: 300 * sc },
    dark: false,
  };
}

/** 11. 3D Wireframe Latitude/Longitude Sphere + Laser Layer-by-Layer 3D-Print Scan Ring (kThreeD). */
function sceneLaserScanner(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  dur: number,
  audio: KiroAudioFrame,
  pal: ShowcasePalette
): SceneResult {
  fillBg(ctx, W, H, pal.ink);
  drawGrid(ctx, W, H, 60 * sc, pal.accent, 0.2);

  const cxp = W * 0.68;
  const cyp = H * 0.54;
  const sl = lerp(1.05, -1.05, ioC(pr(lt, 0.2, Math.max(0.8, dur - 0.3))));
  const R = 265 * sc * (1 + 0.05 * audio.beatPulse);
  const ry = lt * 0.65;
  const f = 1100 * sc;

  const cosRy = Math.cos(ry);
  const sinRy = Math.sin(ry);
  const cosRx = Math.cos(0.35);
  const sinRx = Math.sin(0.35);

  const projectSphere = (a: number, b: number): [number, number, number] => {
    const cb = Math.cos(b);
    const lx = cb * Math.cos(a);
    const ly = Math.sin(b);
    const lz = cb * Math.sin(a);
    const rx1 = lx * cosRy + lz * sinRy;
    const rz1 = -lx * sinRy + lz * cosRy;
    const ry2 = ly * cosRx - rz1 * sinRx;
    const rz2 = ly * sinRx + rz1 * cosRx;
    const pz = Math.max(10, rz2 * R + 1200 * sc);
    const invZ = f / pz;
    return [cxp + rx1 * R * invZ, cyp + ry2 * R * invZ, ly];
  };

  // Batch all 800 sphere wireframe segments into 2 draw calls (built vs unbuilt)
  const builtSegs: number[] = [];
  const rawSegs: number[] = [];
  const pushSeg = (A: [number, number, number], B: [number, number, number]) => {
    const target = A[2] > sl && B[2] > sl ? builtSegs : rawSegs;
    target.push(A[0], A[1], B[0], B[1]);
  };

  // 12 latitude parallels
  for (let i = 1; i < 12; i++) {
    const b = -Math.PI / 2 + (i * Math.PI) / 12;
    let prev = projectSphere(0, b);
    for (let k = 1; k <= 36; k++) {
      const cur = projectSphere((k / 36) * Math.PI * 2, b);
      pushSeg(prev, cur);
      prev = cur;
    }
  }
  // 16 longitude meridians
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    let prev = projectSphere(a, -Math.PI / 2);
    for (let i = 1; i <= 18; i++) {
      const cur = projectSphere(a, -Math.PI / 2 + (i * Math.PI) / 18);
      pushSeg(prev, cur);
      prev = cur;
    }
  }

  ctx.save();
  ctx.strokeStyle = pal.secondary;
  ctx.globalAlpha = 0.18;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < rawSegs.length; i += 4) {
    ctx.moveTo(rawSegs[i], rawSegs[i + 1]);
    ctx.lineTo(rawSegs[i + 2], rawSegs[i + 3]);
  }
  ctx.stroke();

  ctx.strokeStyle = pal.white;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 1.5 * sc;
  ctx.beginPath();
  for (let i = 0; i < builtSegs.length; i += 4) {
    ctx.moveTo(builtSegs[i], builtSegs[i + 1]);
    ctx.lineTo(builtSegs[i + 2], builtSegs[i + 3]);
  }
  ctx.stroke();
  ctx.restore();

  // Glowing laser scan ring + traveling laser head spark
  const rs = Math.sqrt(Math.max(0, 1 - sl * sl));
  const traceLaserRing = () => {
    ctx.beginPath();
    for (let k = 0; k <= 56; k++) {
      const ang = (k / 56) * Math.PI * 2;
      let p: Vec3 = [Math.cos(ang) * rs * 1.24, sl, Math.sin(ang) * rs * 1.24];
      p = rotX(rotY(p, ry), 0.35);
      const q = proj3D([p[0] * R, p[1] * R, p[2] * R + 1200 * sc], f, cxp, cyp);
      if (k === 0) ctx.moveTo(q[0], q[1]);
      else ctx.lineTo(q[0], q[1]);
    }
  };
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = pal.accent;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = Math.max(6, 9 * sc);
  traceLaserRing();
  ctx.stroke();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 0.96;
  ctx.lineWidth = Math.max(2.4, 3 * sc);
  traceLaserRing();
  ctx.stroke();
  ctx.restore();

  if (rs > 0.08) {
    const sparkAng = lt * 4.2;
    let sp3: Vec3 = [Math.cos(sparkAng) * rs * 1.24, sl, Math.sin(sparkAng) * rs * 1.24];
    sp3 = rotX(rotY(sp3, ry), 0.35);
    const spQ = proj3D([sp3[0] * R, sp3[1] * R, sp3[2] * R + 1200 * sc], f, cxp, cyp);
    drawStarGlint(ctx, spQ[0], spQ[1], (20 + audio.beatPulse * 14) * sc, lt * 1.2, 0.9);
  }

  const layer = clamp(Math.floor(((1.05 - sl) / 2.1) * 240), 0, 240);
  drawDecodeLabel(
    ctx,
    `LAYER ${String(layer).padStart(3, "0")} / 240`,
    Math.min(W - 140 * sc, cxp + 295 * sc),
    cyp - sl * R * 0.88,
    1,
    audio.t,
    pal.white,
    14 * sc
  );

  // Left technical spec typography
  drawDecodeLabel(
    ctx,
    "CH.03 / 3D FIELD  ::  激光声场建模",
    105 * sc,
    H * 0.24,
    1,
    audio.t,
    pal.secondary,
    17 * sc
  );
  drawWord(ctx, "立体声场重建", 105 * sc, H * 0.36, fontCJK(900, 96 * sc), 96 * sc, {
    align: "left",
    col: pal.white,
    reveal: (i) => oE(pr(lt, i * 0.05, 0.3 + i * 0.05)),
  });

  let px = 105 * sc;
  ["低频", "中频", "高频"].forEach((tag, idx) => {
    const w = drawPillChip(
      ctx,
      px,
      H * 0.45,
      tag,
      oB(pr(lt, 0.2 + idx * 0.2, 0.5 + idx * 0.2)),
      pal.white,
      pal.ink,
      false,
      24 * sc
    );
    px += (w || 110 * sc) + 12 * sc;
  });
  drawPillChip(
    ctx,
    px + 18 * sc,
    H * 0.45,
    "→ 3D 球体",
    oB(pr(lt, 0.8, 1.1)),
    pal.white,
    pal.ink,
    true,
    24 * sc
  );

  ctx.save();
  ctx.font = fontCJK(700, 30 * sc);
  ctx.fillStyle = pal.white;
  ctx.textAlign = "left";
  ctx.fillText(`实时频谱逐层扫描 · RMS ${audio.rms.toFixed(2)}`, 108 * sc, H * 0.65);
  ctx.font = fontCJK(500, 24 * sc);
  ctx.fillStyle = pal.secondary;
  ctx.fillText("12 纬线 × 16 经线 · 激光同步成型", 108 * sc, H * 0.72);
  ctx.restore();

  return {
    fg: pal.white,
    label: "CH.03 — 3D LASER SCANNER",
    tgt: { x: cxp, y: cyp, r: 300 * sc },
    dark: true,
  };
}

let smoothedSpeedVal = 0;

/** 12. Hyperspace Star-Streak Speedometer / Tachometer Dial Gauge Driven by Audio Energy & BPM (kSpeed). */
function sceneSpeedometer(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  audio: KiroAudioFrame,
  pal: ShowcasePalette
): SceneResult {
  fillBg(ctx, W, H, pal.ink);

  // Batched hyperspace star-streak field (2 depth strokes instead of 180)
  const travel = lt * (2600 + audio.rms * 1800);
  const f = 800 * sc;
  ctx.save();
  ctx.strokeStyle = pal.white;
  ctx.lineWidth = Math.max(1.2, 1.8 * sc);
  for (let band = 0; band < 2; band++) {
    ctx.globalAlpha = band === 0 ? 0.85 : 0.32;
    ctx.beginPath();
    for (let i = 0; i < WARP_STARS.length; i++) {
      const s = WARP_STARS[i];
      const z = ((((s[2] - travel) % 4000) + 4000) % 4000) + 30;
      if ((z < 2000 ? 0 : 1) !== band) continue;
      const p1 = proj3D([s[0], s[1], z], f, W / 2, H / 2);
      const p2 = proj3D([s[0], s[1], z + 480], f, W / 2, H / 2);
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
    }
    ctx.stroke();
  }
  ctx.restore();

  const gx0 = W / 2;
  const gy0 = H * 0.62;
  const R = Math.min(W * 0.28, H * 0.32, 315 * sc);
  const a0 = Math.PI * 0.8;
  const a1 = Math.PI * 2.2;

  // Audio-energy & BPM-driven speed multiplier (0.0x .. 3.0x) with dt-smoothed mechanical inertia
  const ramp = oE(pr(lt, 0, audio.bp * 2));
  const bpmNorm = clamp((audio.bpm - 60) / 120, 0.25, 1.0);
  const energyBoost = 0.55 + audio.rms * 0.45 + audio.beatPulse * 0.28;
  const targetVal = clamp(
    ramp *
      3.0 *
      clamp(bpmNorm * 0.55 + energyBoost * 0.52, 0.2, 1.0) *
      (1 + 0.025 * Math.sin(lt * 18)),
    0,
    3.0
  );
  const kNeedle = dtSmoothFactor(0.8, audio.dt);
  smoothedSpeedVal = lt < 0.05 ? targetVal : smoothedSpeedVal * kNeedle + targetVal * (1 - kNeedle);
  const val = clamp(smoothedSpeedVal, 0, 3.0);

  // Radial smoked-glass tachometer dial + metallic inner bezel ring
  const dialG = ctx.createRadialGradient(gx0, gy0 - R * 0.25, 0, gx0, gy0, R + 18 * sc);
  dialG.addColorStop(0, `rgba(${pal.accentRgb},0.22)`);
  dialG.addColorStop(0.65, "rgba(10,12,24,0.88)");
  dialG.addColorStop(1, "rgba(4,5,10,0.94)");
  ctx.fillStyle = dialG;
  ctx.beginPath();
  ctx.arc(gx0, gy0, R + 18 * sc, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 1.5 * sc;
  ctx.stroke();

  ctx.strokeStyle = pal.secondary;
  ctx.lineWidth = 4 * sc;
  ctx.beginPath();
  ctx.arc(gx0, gy0, R, a0, a1);
  ctx.stroke();

  // Soft additive glow beneath active tachometer arc + luminous gradient stroke
  const activeEnd = a0 + ((a1 - a0) * val) / 3;
  const arcGrad = ctx.createLinearGradient(gx0 - R, gy0, gx0 + R, gy0);
  arcGrad.addColorStop(0, pal.secondary);
  arcGrad.addColorStop(0.6, pal.accent);
  arcGrad.addColorStop(1, pal.white);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = arcGrad;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 24 * sc;
  ctx.beginPath();
  ctx.arc(gx0, gy0, R - 18 * sc, a0, activeEnd);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = arcGrad;
  ctx.lineWidth = 15 * sc;
  ctx.beginPath();
  ctx.arc(gx0, gy0, R - 18 * sc, a0, activeEnd);
  ctx.stroke();

  // Batched dial tick marks (1 stroke instead of 31)
  ctx.save();
  ctx.strokeStyle = pal.white;
  ctx.lineWidth = 2 * sc;
  ctx.beginPath();
  for (let i = 0; i <= 30; i++) {
    const a = a0 + ((a1 - a0) * i) / 30;
    const len = (i % 10 ? 13 : 28) * sc;
    ctx.moveTo(gx0 + Math.cos(a) * (R - 38 * sc), gy0 + Math.sin(a) * (R - 38 * sc));
    ctx.lineTo(gx0 + Math.cos(a) * (R - 38 * sc - len), gy0 + Math.sin(a) * (R - 38 * sc - len));
  }
  ctx.stroke();
  ctx.restore();
  for (let i = 0; i <= 30; i += 10) {
    const a = a0 + ((a1 - a0) * i) / 30;
    drawDecodeLabel(
      ctx,
      `${i / 10}×`,
      gx0 + Math.cos(a) * (R - 92 * sc),
      gy0 + Math.sin(a) * (R - 92 * sc) + 6 * sc,
      1,
      audio.t,
      pal.white,
      17 * sc,
      "center"
    );
  }

  // Needle + pivot & needle-tip specular glints
  const na = a0 + ((a1 - a0) * val) / 3;
  const nTipX = gx0 + Math.cos(na) * (R - 56 * sc);
  const nTipY = gy0 + Math.sin(na) * (R - 56 * sc);
  ctx.strokeStyle = pal.white;
  ctx.lineWidth = 5.5 * sc;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(gx0, gy0);
  ctx.lineTo(nTipX, nTipY);
  ctx.stroke();
  drawStarGlint(ctx, gx0, gy0, (22 + audio.beatPulse * 14) * sc, lt * 0.6, 0.72);
  drawStarGlint(ctx, nTipX, nTipY, (16 + audio.beatPulse * 12) * sc, lt * 1.1, 0.82);

  drawWord(ctx, `${val.toFixed(1)}×`, gx0, gy0 + 135 * sc, fontDisplay(900, 82 * sc), 82 * sc, {
    col: pal.white,
  });

  const topSafe = getKiroHudTopInset(H, sc, 36);
  const headY = Math.max(topSafe + 60 * sc, H * 0.16);
  drawWord(ctx, "SONIC  OVERDRIVE", W / 2, headY, fontDisplay(900, 62 * sc), 62 * sc, {
    col: pal.white,
  });
  ctx.save();
  ctx.font = fontCJK(700, 32 * sc);
  ctx.fillStyle = pal.secondary;
  ctx.textAlign = "center";
  ctx.fillText(`${Math.round(audio.bpm)} BPM  ·  实时能量超频驱动`, W / 2, headY + 68 * sc);
  ctx.restore();

  return {
    fg: pal.white,
    label: "CH.04 — SPEEDOMETER",
    tgt: { x: gx0, y: gy0, r: R + 24 * sc },
    dark: true,
  };
}

/** 13. Mechanical Padlock Unlock Burst + 70-Particle Explosion (kOpen / padlock). */
function scenePadlockUnlock(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  audio: KiroAudioFrame,
  pal: ShowcasePalette
): SceneResult {
  fillBg(ctx, W, H, pal.ink);
  ctx.save();
  ctx.translate(0, 75 * sc);
  drawFloorGrid(ctx, W, H, sc, lt, pal, false, 950);
  ctx.restore();

  const unlockAt = audio.bp * 1.5;
  const op = oB(pr(lt, unlockAt, unlockAt + 0.35));
  const lx = W * 0.3;
  const ly = H * 0.48;

  // Radial star-streak spark burst + expanding unlock shockwave upon unlock
  if (lt > unlockAt) {
    const l = lt - unlockAt;
    const burstA = clamp(1 - l * 0.85);
    if (burstA > 0.02) {
      ctx.save();
      ctx.lineCap = "round";
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass === 0 ? pal.white : pal.secondary;
        ctx.lineWidth = (pass === 0 ? 2.4 : 1.6) * sc;
        ctx.globalAlpha = burstA * (pass === 0 ? 0.92 : 0.72);
        ctx.beginPath();
        for (let i = pass; i < 64; i += 2) {
          const a = hash(i) * Math.PI * 2;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const d = (240 + hash(i + 9) * 800) * sc * oC(clamp(l * 1.25));
          const tail = (18 + hash(i + 17) * 26) * sc;
          ctx.moveTo(lx + ca * Math.max(0, d - tail), ly + sa * Math.max(0, d - tail));
          ctx.lineTo(lx + ca * d, ly + sa * d);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = pal.accent;
      ctx.globalAlpha = burstA * 0.75;
      ctx.lineWidth = (3 + 7 * burstA) * sc;
      ctx.beginPath();
      ctx.arc(lx, ly, (90 + oE(clamp(l * 1.4)) * 780) * sc, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawTicks(ctx, lx, ly, 215 * sc, 90, 6 * sc, lt, pal.secondary, 0.62);
  drawPadlock(ctx, lx, ly + 14 * sc, 190 * sc, op, op > 0.5 ? pal.white : pal.secondary, pal.ink);

  drawWord(ctx, "全景声场解锁", W * 0.52, H * 0.38, fontCJK(900, 112 * sc), 112 * sc, {
    align: "left",
    col: pal.white,
    reveal: (i) => oE(pr(lt, i * 0.05, 0.3 + i * 0.05)),
  });
  drawWord(
    ctx,
    "OPEN  SPECTRUM",
    W * 0.52,
    H * 0.38 + 108 * sc,
    fontDisplay(900, 50 * sc),
    50 * sc,
    {
      align: "left",
      col: pal.secondary,
      track: 4 * sc,
    }
  );

  ctx.save();
  ctx.font = fontCJK(700, 36 * sc);
  ctx.fillStyle = pal.white;
  ctx.textAlign = "left";
  ctx.fillText(
    op > 0.5 ? `${audio.songTitle.slice(0, 16)} · 全频段释放` : "等待重拍触发解锁 …",
    W * 0.52,
    H * 0.38 + 196 * sc
  );
  ctx.restore();

  drawDecodeLabel(
    ctx,
    `STATUS  ::  ${op > 0.5 ? "UNLOCKED" : "LOCKED"}  ::  PEAK ${Math.round(audio.hit * 100)}%`,
    W * 0.52 + 2,
    H * 0.38 + 244 * sc,
    1,
    audio.t,
    pal.secondary,
    16 * sc
  );

  return {
    fg: pal.white,
    label: "CH.04 — UNLOCK BURST",
    tgt: { x: lx, y: ly, r: 245 * sc },
    dark: true,
    flash: dec(lt, unlockAt, 12) * 0.55,
  };
}

const smoothedBarVals = [32, 28, 24, 36];

/** 14. Audio-Reactive Racing Bar Spectrum / Telemetry (barRace / kAgent). */
function sceneBarRace(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  audio: KiroAudioFrame,
  pal: ShowcasePalette
): SceneResult {
  fillBg(ctx, W, H, pal.ink);
  drawSunburstRays(ctx, W, H, lt, pal, 0.25);
  drawGrid(ctx, W, H, 60 * sc, pal.accent, 0.16, lt * 60);

  const topSafe = getKiroHudTopInset(H, sc, 36);
  const titleY = Math.max(topSafe + 68 * sc, H * 0.22);
  drawWord(ctx, "LIVE  AUDIO  TELEMETRY", 105 * sc, titleY, fontDisplay(900, 64 * sc), 64 * sc, {
    align: "left",
    col: pal.white,
    reveal: (i) => oE(pr(lt, i * 0.015, 0.25 + i * 0.015)),
  });

  const rawTargets = [
    clamp(audio.bass * 100 + audio.beatPulse * 22, 12, 99),
    clamp(audio.mid * 100 + audio.snarePulse * 18, 12, 99),
    clamp(audio.treble * 100 + 18, 10, 99),
    clamp(audio.rms * 115 + audio.hit * 25, 16, 99),
  ];
  const kBar = dtSmoothFactor(0.78, audio.dt);
  for (let i = 0; i < 4; i++) {
    smoothedBarVals[i] = smoothedBarVals[i] * kBar + rawTargets[i] * (1 - kBar);
  }

  const rows: [string, number][] = [
    ["SUB BASS 低频", smoothedBarVals[0]],
    ["VOCAL MID 中频", smoothedBarVals[1]],
    ["AIR HIGH 高频", smoothedBarVals[2]],
    ["RMS PEAK 能量", smoothedBarVals[3]],
  ];
  let maxVal = -1;
  let leaderIdx = 0;
  rows.forEach(([, v], idx) => {
    if (v > maxVal) {
      maxVal = v;
      leaderIdx = idx;
    }
  });

  const barX = Math.max(430 * sc, W * 0.28);
  const barMaxW = Math.max(180 * sc, W - barX - 240 * sc);
  const rowStartY = Math.max(titleY + 86 * sc, H * 0.36);
  const rowStep = Math.min(126 * sc, (H - rowStartY - 110 * sc) / 4);

  rows.forEach(([name, val], i) => {
    const y = rowStartY + i * rowStep;
    const u = oE(pr(lt, i * audio.bp * 0.4, i * audio.bp * 0.4 + 0.55));
    const hl = i === leaderIdx;
    if (hl) {
      ctx.save();
      drawRoundedRect(ctx, 76 * sc, y - 14 * sc, W - 152 * sc, rowStep - 12 * sc, 12 * sc);
      ctx.fillStyle = `rgba(${pal.accentRgb},0.26)`;
      ctx.fill();
      ctx.strokeStyle = `rgba(${pal.secondaryRgb},0.35)`;
      ctx.lineWidth = 1.2 * sc;
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.font = fontCJK(hl ? 900 : 600, 30 * sc);
    ctx.fillStyle = hl ? pal.white : pal.secondary;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(name, 105 * sc, y + 34 * sc);
    ctx.restore();

    const fillW = Math.max(12 * sc, barMaxW * (val / 100) * u);
    const barY = y + 8 * sc;
    const barH = 54 * sc;
    ctx.save();
    const bg = ctx.createLinearGradient(barX, 0, barX + fillW, 0);
    if (hl) {
      bg.addColorStop(0, pal.accent);
      bg.addColorStop(0.65, pal.secondary);
      bg.addColorStop(1, pal.white);
    } else {
      bg.addColorStop(0, `rgba(${pal.accentRgb},0.48)`);
      bg.addColorStop(1, pal.secondary);
    }
    ctx.fillStyle = bg;
    ctx.globalAlpha = hl ? 0.98 : 0.7;
    drawRoundedRect(ctx, barX, barY, fillW, barH, 10 * sc);
    ctx.fill();
    ctx.restore();
    if (hl && fillW > 24 * sc) {
      drawStarGlint(
        ctx,
        barX + fillW - 6 * sc,
        barY + barH / 2,
        (22 + audio.beatPulse * 14) * sc,
        lt * 0.6,
        0.78
      );
    }

    drawWord(
      ctx,
      `${(val * u).toFixed(1)}%`,
      barX + fillW + 22 * sc,
      y + 34 * sc,
      fontDisplay(900, 48 * sc),
      48 * sc,
      {
        align: "left",
        col: hl ? pal.white : pal.secondary,
      }
    );
  });

  // Popped peak badge (kAA style)
  const badgeU = oB(pr(lt, audio.bp * 1.5, audio.bp * 1.5 + 0.35));
  if (badgeU > 0.01) {
    ctx.save();
    ctx.translate(W - 225 * sc, titleY);
    ctx.scale(badgeU, badgeU);
    ctx.fillStyle = pal.accent;
    drawRoundedRect(ctx, -140 * sc, -48 * sc, 280 * sc, 96 * sc, 18 * sc);
    ctx.fill();
    ctx.font = fontCJK(900, 44 * sc);
    ctx.fillStyle = pal.white;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`PEAK ${Math.round(maxVal)}%`, 0, 2 * sc);
    ctx.restore();
  }

  return {
    fg: pal.white,
    label: "CH.04 — BAR RACE TELEMETRY",
    tgt: { x: barX + barMaxW * 0.45, y: rowStartY + leaderIdx * rowStep + 34 * sc, r: 210 * sc },
    dark: true,
  };
}

// ---------- 4-Chapter Top Progress Strip (show_body.js chapters() / k3_body.js kChapters()) ----------

const SHOWCASE_CHAPTERS: [string, string, string, number, number][] = [
  ["01", "STAGE", "舞台", 0, 4],
  ["02", "CINEMA", "影院", 4, 8],
  ["03", "MATRIX", "矩阵", 8, 11],
  ["04", "TELEMETRY", "遥测", 11, 14],
];

function drawChaptersStrip(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  sceneFloat: number,
  fg: string,
  hudDetail: number,
  letterboxInset = 0
): void {
  if (hudDetail <= 0.1 || W < 540) return;
  const sw = Math.min(180 * sc, (W * 0.56) / 4);
  const gap = 14 * sc;
  const x0 = W / 2 - (4 * sw + 3 * gap) / 2;
  const y = Math.max(getKiroHudTopInset(H, sc, 34), letterboxInset + 16 * sc) + 14 * sc;

  ctx.save();
  ctx.fillStyle = fg;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  SHOWCASE_CHAPTERS.forEach(([num, en, zh, a, b], i) => {
    const p = pr(sceneFloat, a, b);
    const on = sceneFloat >= a && sceneFloat < b;
    const px = x0 + i * (sw + gap);
    ctx.globalAlpha = (on ? 0.96 : 0.42) * clamp(hudDetail);
    ctx.font = fontMono(11.5 * sc, 600);
    ctx.fillText(`${num} ${en}`, px, y);
    ctx.font = fontCJK(on ? 900 : 500, 12.5 * sc);
    ctx.fillText(zh, px + sw - 30 * sc, y);

    ctx.globalAlpha = 0.25 * clamp(hudDetail);
    ctx.fillRect(px, y + 8 * sc, sw, 2.2 * sc);
    ctx.globalAlpha = (on ? 1 : 0.62) * clamp(hudDetail);
    ctx.fillRect(px, y + 8 * sc, sw * p, 2.2 * sc);
  });
  ctx.restore();
}

// ---------- Main Exported Effect ----------

let showcaseStage: HTMLCanvasElement | null = null;

export function drawKiroCinemaShowcase(effectCtx: EffectContext): void {
  const { ctx, width: W, height: H, params, theme } = effectCtx;
  if (W <= 0 || H <= 0) return;

  const sceneMode = Math.round(params?.sceneMode ?? 0);
  const bpm = Number(params?.bpm ?? 120);
  const colorScheme = Number(params?.colorScheme ?? 0);
  const letterboxStrength = clamp(Number(params?.letterbox ?? 0.7), 0, 1.5);
  const glitchIntensity = clamp(Number(params?.glitchIntensity ?? 1.0), 0, 2.0);
  const hudDetail = clamp(Number(params?.hudDetail ?? 1.0), 0, 1.5);

  const audio = analyzeKiroAudio(effectCtx, bpm);
  const pal = resolveShowcasePalette(colorScheme, theme?.primary ?? 235);
  activeShowcasePal = pal;
  activeShowcaseTime = audio.t;
  activeShowcaseBass = audio.bass;
  const sc = clamp(Math.min(W / 1920, H / 1080), 0.45, 1.3);

  const totalScenes = 14;
  const sceneDur = audio.bp * 8; // 2 bars per scene
  const cyclePos = (audio.musicTime / sceneDur) % totalScenes;
  const sceneIdx =
    sceneMode >= 1 && sceneMode <= totalScenes
      ? sceneMode - 1
      : Math.floor(((cyclePos % totalScenes) + totalScenes) % totalScenes);
  const lt =
    sceneMode >= 1 ? audio.t % sceneDur : ((audio.musicTime % sceneDur) + sceneDur) % sceneDur;
  const chapterFloat =
    sceneMode >= 1
      ? sceneIdx + lt / sceneDur
      : ((cyclePos % totalScenes) + totalScenes) % totalScenes;

  const off = ensureHiDpiOffscreen(showcaseStage, W, H, ctx);
  const g = off ? off.ctx : ctx;
  if (off) {
    showcaseStage = off.canvas;
  }

  let res: SceneResult;
  switch (sceneIdx) {
    case 0:
      res = sceneTerminal(g, W, H, sc, lt, sceneDur, audio, pal);
      break;
    case 1:
      res = sceneCarousel(g, W, H, sc, lt, audio, pal);
      break;
    case 2:
      res = sceneSplitScreen(g, W, H, sc, lt, audio, pal);
      break;
    case 3:
      res = sceneIsoStack(g, W, H, sc, lt, audio, pal);
      break;
    case 4:
      res = scenePremiereTitle(g, W, H, sc, lt, audio, pal, letterboxStrength);
      break;
    case 5:
      res = sceneNleTimeline(g, W, H, sc, lt, sceneDur, audio, pal);
      break;
    case 6:
      res = sceneFilmstrip(g, W, H, sc, lt, audio, pal);
      break;
    case 7:
      res = sceneStoryboard(g, W, H, sc, lt, sceneDur, audio, pal);
      break;
    case 8:
      res = sceneFlipMatrix(g, W, H, sc, lt, audio, pal);
      break;
    case 9:
      res = sceneFlipClock(g, W, H, sc, lt, audio, pal);
      break;
    case 10:
      res = sceneLaserScanner(g, W, H, sc, lt, sceneDur, audio, pal);
      break;
    case 11:
      res = sceneSpeedometer(g, W, H, sc, lt, audio, pal);
      break;
    case 12:
      res = scenePadlockUnlock(g, W, H, sc, lt, audio, pal);
      break;
    default:
      res = sceneBarRace(g, W, H, sc, lt, audio, pal);
      break;
  }

  // Shutter wipe transition on scene entry
  if (sceneMode === 0 && lt < 0.24) {
    const shutterCols = [pal.ink, pal.accent, pal.secondary, pal.white];
    drawShutterTransition(g, W, H, lt, shutterCols[sceneIdx % shutterCols.length]);
  }

  // Subtle global 2.39:1 cinema letterbox framing (when enabled & not already drawn by premiere scene)
  const activeLetterboxH = res.suppressGlobalLetterbox
    ? H * 0.128 * oE(pr(lt, 0, 0.3)) * clamp(Math.max(0.85, letterboxStrength), 0, 1.5)
    : letterboxStrength > 0.05
      ? H * 0.128 * clamp(letterboxStrength * 0.45, 0, 1.5)
      : 0;
  if (!res.suppressGlobalLetterbox && letterboxStrength > 0.05) {
    drawLetterbox(g, W, H, 1, letterboxStrength * 0.45, "rgba(0,0,0,0.88)", pal.secondaryRgb);
  }

  // Persistent AE Tech HUD + 4-chapter progress strip (respects top UI safe zone & letterbox aperture)
  if (hudDetail > 0.05) {
    drawKiroTechHUD(
      g,
      W,
      H,
      audio,
      res.fg,
      res.tgt,
      res.label,
      res.dark,
      hudDetail,
      false,
      activeLetterboxH
    );
    drawChaptersStrip(g, W, H, sc, chapterFloat, res.fg, hudDetail, activeLetterboxH);
  }

  // Post-FX: beat shake, RGB CA, glitch slices, film grain, vignette
  const h = audio.hit;
  if (off) {
    applyKiroPostFX(ctx, off.canvas, W, H, {
      chromaPx: (0.8 + h * 6.2) * glitchIntensity,
      shakePx: h * 6.0 * glitchIntensity,
      zoomKick: 1 + 0.015 * audio.beatPulse,
      glitchSlices: h > 0.6 && glitchIntensity > 0.15 ? 3 + h * 3.5 * glitchIntensity : 0,
      glitchAmt: 120 * h * glitchIntensity,
      glitchDiff: true,
      flash: res.flash ?? 0,
      grain: 0.046,
      vignette: res.dark ? 0.32 : 0.14,
      bloomAlpha: res.dark ? 0.18 + 0.1 * audio.beatPulse : 0.04,
      frameIdx: Math.floor(audio.t * 60),
    });
  }
}

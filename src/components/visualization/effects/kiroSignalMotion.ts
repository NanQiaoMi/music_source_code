import type { EffectContext } from "./types";
import {
  analyzeKiroAudio,
  applyKiroPostFX,
  clamp,
  dec,
  drawAtmosphericBg,
  drawBrackets,
  drawCircularText,
  drawDashedRing,
  drawDecodeLabel,
  drawExtrudedWord,
  drawGrid,
  drawKiroTechHUD,
  drawMarkSeal,
  drawMeasure,
  drawPlexus,
  drawRosette,
  drawShutterTransition,
  drawSpiroRig,
  drawStarGlint,
  drawTicks,
  drawWedge,
  drawWireCube,
  drawWirePoly,
  drawWord,
  ensureHiDpiOffscreen,
  fontCJK,
  fontDisplay,
  fontMono,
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
  measureWordChars,
  oC,
  oE,
  OCT,
  pr,
  proj3D,
  rotX,
  rotY,
  rotZ,
  type KiroAudioFrame,
  type TechHudTarget,
  type Vec3,
} from "./kiroMotionCore";

// ============================================================================
// KIRO Signal Motion — 「AE 动力矩阵」
// Full replication of kiro-motion-studio/examples/2d-canvas (KIRO v3 / render5)
// All 13 choreographed AE motion-graphics scenes + shutter wipes + Tech HUD + PostFX
// ============================================================================

interface SignalPalette {
  ink: string;
  paper: string;
  accent: string;
  paperAccent: string;
  secondary: string;
  deep: string;
  white: string;
  wedgeRgb: string;
  rayRgb: string;
  secondaryRgb: string;
}

function resolvePalette(colorScheme: number, themePrimaryHue: number): SignalPalette {
  const mode = Math.round(colorScheme || 0);
  if (mode === 1) {
    // Cyber Holo
    return {
      ink: "#040612",
      paper: "#eef9ff",
      accent: "#00c8ff",
      paperAccent: "#0068b8",
      secondary: KIRO_PK,
      deep: "#0f205a",
      white: KIRO_WHITE,
      wedgeRgb: "127,243,255",
      rayRgb: "0,200,255",
      secondaryRgb: hexToRgb(KIRO_PK).join(","),
    };
  }
  if (mode === 2) {
    // Acid Lime Industrial (deep tactical olive ink on light paper for razor readability)
    return {
      ink: "#060806",
      paper: "#f3f5ec",
      accent: KIRO_LIME,
      paperAccent: "#182400",
      secondary: "#a8d820",
      deep: "#2a3b00",
      white: KIRO_WHITE,
      wedgeRgb: "198,255,0",
      rayRgb: "198,255,0",
      secondaryRgb: "168,216,32",
    };
  }
  if (mode === 3) {
    // Theme Adaptive
    const accent = hslToHex(themePrimaryHue, 82, 54);
    const paperAccent = hslToHex(themePrimaryHue, 80, 36);
    const secondary = hslToHex((themePrimaryHue + 38) % 360, 74, 76);
    const deep = hslToHex(themePrimaryHue, 72, 24);
    return {
      ink: "#07070d",
      paper: "#f2f1fa",
      accent,
      paperAccent,
      secondary,
      deep,
      white: KIRO_WHITE,
      wedgeRgb: "170,165,245",
      rayRgb: hexToRgb(accent).join(","),
      secondaryRgb: hexToRgb(secondary).join(","),
    };
  }
  // 0: Authentic KIRO Klein Blue Classic
  return {
    ink: KIRO_INK,
    paper: KIRO_PAPER,
    accent: KIRO_BLUE,
    paperAccent: KIRO_BLUE,
    secondary: KIRO_LAV,
    deep: KIRO_DEEP,
    white: KIRO_WHITE,
    wedgeRgb: "160,154,240",
    rayRgb: "38,38,230",
    secondaryRgb: hexToRgb(KIRO_LAV).join(","),
  };
}

// Precomputed deterministic point clouds & shards
const STAR_POINTS: Vec3[] = Array.from({ length: 220 }, (_, i) => [
  (hash(i) - 0.5) * 3600,
  (hash(i + 400) - 0.5) * 2200,
  hash(i + 800) * 4000,
]);

const CLOUD_NP = 900;
const SPHERE_PTS: Vec3[] = [];
const TORUS_PTS: Vec3[] = [];
for (let i = 0; i < CLOUD_NP; i++) {
  const y = 1 - (2 * (i + 0.5)) / CLOUD_NP;
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const th = i * 2.39996;
  SPHERE_PTS.push([Math.cos(th) * r, y, Math.sin(th) * r]);
  const u = ((i * 0.618034) % 1) * Math.PI * 2;
  const v = (i / CLOUD_NP) * Math.PI * 2 * 23;
  TORUS_PTS.push([
    (1 + 0.36 * Math.cos(v)) * Math.cos(u) * 0.85,
    0.36 * Math.sin(v) * 0.85,
    (1 + 0.36 * Math.cos(v)) * Math.sin(u) * 0.85,
  ]);
}

const IMPACT_SHARDS = Array.from({ length: 90 }, (_, i) => ({
  a: hash(i) * Math.PI * 2,
  sp: 480 + hash(i + 99) * 1900,
  sz: 16 + hash(i + 7) * 72,
  rs: (hash(i + 3) - 0.5) * 10,
  colorIdx: i % 3,
  halfBeat: i % 3 === 0 ? 1 : 0,
}));

const BLOOM_RATIOS: [number, number, number][] = [
  [8, 3, 5],
  [11, 4, 7],
  [9, 2, 6],
  [13, 5, 8],
];

const BLOOM_PLEXUS = Array.from({ length: 96 }, (_, i) => ({
  r: 210 + hash(i) * 480,
  a: hash(i + 50) * Math.PI * 2,
  s: (0.2 + hash(i + 9) * 0.6) * (i % 2 ? 1 : -1),
}));

export const SIGNAL_SCENE_NAMES = [
  "全镜自动巡航",
  "01 启动锁帧 BOOT",
  "02 万花规制 FORM",
  "03 倾斜跑马 MARQUEE",
  "04 透视深空 DEPTH",
  "05 点云蜕变 CLOUD",
  "06 极速攀升 RISE",
  "07 碎片冲击 IMPACT",
  "08 曲速隧道 TUNNEL",
  "09 轴向镜像 MIRROR",
  "10 字体瀑布 WALL",
  "11 繁花绽放 BLOOM",
  "12 闪回快切 RECALL",
  "13 黄金蓝图 KIRO",
] as const;

interface SceneMeta {
  fg: string;
  label: string;
  tgt: TechHudTarget | null;
  dark: boolean;
  flash?: number;
}

function getHeroGlyphs(title: string): string[] {
  const clean = title.replace(/[^A-Za-z0-9\u4e00-\u9fa5]/g, "").toUpperCase();
  if (clean.length >= 4) return Array.from(clean).slice(0, 4);
  return ["K", "I", "R", "O"];
}

let activeBgPal: SignalPalette | null = null;
let activeBgTime = 0;
let activeBgBass = 0;

function fillBg(ctx: CanvasRenderingContext2D, W: number, H: number, col: string): void {
  if (!activeBgPal) {
    ctx.fillStyle = col;
    ctx.fillRect(-40, -40, W + 80, H + 80);
    return;
  }
  const mood =
    col === activeBgPal.paper || col === activeBgPal.white
      ? "paper"
      : col === activeBgPal.accent
        ? "accent"
        : "ink";
  drawAtmosphericBg(
    ctx,
    W,
    H,
    col,
    mood,
    activeBgPal.rayRgb,
    activeBgPal.secondaryRgb,
    activeBgTime,
    activeBgBass
  );
}

/** Lightweight batched circular ambient motes + tiny specular star glints for architectural depth. */
function drawAmbientMotes(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  t: number,
  col: string,
  count: number,
  alpha = 0.45
): void {
  ctx.save();
  ctx.fillStyle = col;
  for (let band = 0; band < 2; band++) {
    ctx.globalAlpha = band === 0 ? alpha * 0.45 : alpha;
    ctx.beginPath();
    for (let i = band; i < count; i += 2) {
      const px = (hash(i * 3.1 + 11) * W + t * (14 + hash(i * 2.3) * 26)) % W;
      const py = (((hash(i * 5.7 + 7) * H - t * (8 + hash(i * 4.1) * 18)) % H) + H) % H;
      const r = (1.0 + hash(i * 7.9) * 1.6) * sc;
      ctx.moveTo(px + r, py);
      ctx.arc(px, py, r, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.restore();

  for (let i = 0; i < 3; i++) {
    const idx = i * 11 + 3;
    const px = (hash(idx * 3.1 + 11) * W + t * (14 + hash(idx * 2.3) * 26)) % W;
    const py = (((hash(idx * 5.7 + 7) * H - t * (8 + hash(idx * 4.1) * 18)) % H) + H) % H;
    const tw = Math.max(0, Math.sin(t * 1.9 + i * 2.1));
    if (tw > 0.25) {
      drawStarGlint(ctx, px, py, (9 + tw * 8) * sc, t * 0.4 + i, alpha * tw);
    }
  }
}

// ---------- Scene 1: sBoot ----------
function sceneBoot(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  dur: number,
  audio: KiroAudioFrame,
  pal: SignalPalette
): SceneMeta {
  fillBg(ctx, W, H, pal.ink);
  const pg = oC(pr(lt, 0, Math.min(1.6, dur * 0.45)));
  const bootDome = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 540 * sc);
  bootDome.addColorStop(0, `rgba(${pal.rayRgb},${0.22 + audio.bass * 0.14})`);
  bootDome.addColorStop(1, "rgba(7,7,12,0)");
  ctx.fillStyle = bootDome;
  ctx.fillRect(0, 0, W, H);
  drawAmbientMotes(ctx, W, H, sc, audio.t, pal.secondary, 36, 0.38);

  ctx.save();
  ctx.strokeStyle = pal.secondary;
  ctx.globalAlpha = 0.11;
  ctx.lineWidth = 1;
  for (let i = 1; i <= 8; i++) {
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, i * 72 * sc * pg, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + audio.t * 0.05;
    ctx.beginPath();
    ctx.moveTo(W / 2, H / 2);
    ctx.lineTo(W / 2 + Math.cos(a) * 620 * sc * pg, H / 2 + Math.sin(a) * 620 * sc * pg);
    ctx.stroke();
  }
  ctx.restore();

  drawTicks(ctx, W / 2, H / 2, 450 * sc, 160, 6 * sc, -audio.t * 0.08, pal.secondary, 0.35 * pg);
  drawRosette(
    ctx,
    W / 2,
    H / 2,
    8,
    3,
    5,
    450 * sc,
    audio.t * 0.2,
    oC(pr(lt, 0, dur * 0.7)),
    pal.secondary,
    1,
    0.15
  );

  // Live audio waveform sweep with soft additive bloom underlay
  const lw = oE(pr(lt, 0, 0.55)) * W;
  ctx.save();
  ctx.beginPath();
  ctx.rect(W / 2 - lw / 2, 0, lw, H);
  ctx.clip();
  const traceSweep = () => {
    ctx.beginPath();
    for (let i = 0; i < 160; i++) {
      const px = (i / 159) * W;
      const py = H / 2 + 168 * sc + audio.wave[i] * 34 * sc * Math.sin((i / 159) * Math.PI);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  };
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = pal.accent;
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = 4.2 * sc;
  traceSweep();
  ctx.stroke();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = pal.white;
  ctx.globalAlpha = 0.52;
  ctx.lineWidth = 1.4;
  traceSweep();
  ctx.stroke();
  ctx.restore();

  const letters = getHeroGlyphs(audio.shortTag);
  const wordStr = letters.join("");
  const inflate = ioC(pr(lt, dur * 0.58, dur * 0.92));
  const wgt = Math.round(lerp(300, 900, inflate));
  const size = 250 * sc;
  const track = lerp(56 * sc, 14 * sc, inflate);
  const isCJK = /[\u4e00-\u9fa5]/.test(wordStr);
  const font = isCJK ? fontCJK(wgt, size) : fontDisplay(wgt, size);
  const { ws, total } = measureWordChars(ctx, wordStr, font, track);
  let px = W / 2 - total / 2;
  const x0 = px;
  const stepDur = dur * 0.14;

  letters.forEach((ch, i) => {
    const tOn = i * stepDur;
    const on = lt >= tOn;
    if (!on) {
      ctx.save();
      ctx.strokeStyle = pal.white;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(px, H / 2 - 140 * sc, ws[i], 280 * sc);
      ctx.restore();
    }
    drawDecodeLabel(
      ctx,
      `[ 0${i + 1} ] GLYPH_${ch}`,
      px,
      H / 2 - 178 * sc,
      on ? pr(lt, tOn, tOn + 0.25) : 1,
      audio.t,
      pal.white,
      13 * sc,
      "left",
      i * 7
    );
    if (on) {
      const s = 1 + 0.3 * dec(lt, tOn, 12) + 0.05 * audio.beatPulse;
      ctx.save();
      ctx.translate(px + ws[i] / 2, H / 2);
      ctx.scale(s, s);
      ctx.font = font;
      ctx.fillStyle = pal.white;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(ch, -ws[i] / 2, size * 0.36);
      const fl = dec(lt, tOn, 16);
      if (fl > 0.02) {
        ctx.globalCompositeOperation = "difference";
        ctx.globalAlpha = fl;
        ctx.fillStyle = pal.white;
        ctx.fillRect(-ws[i] / 2 - 16 * sc, -145 * sc, ws[i] + 32 * sc, 290 * sc);
      }
      ctx.restore();

      const lk = oE(pr(lt, tOn, tOn + 0.25));
      const g = lerp(75 * sc, 12 * sc, lk);
      drawBrackets(
        ctx,
        px - g,
        H / 2 - 132 * sc - g,
        ws[i] + 2 * g,
        264 * sc + 2 * g,
        18 * sc,
        pal.secondary,
        0.88 * (1 - pr(lt, tOn + 0.4, tOn + 0.7) * 0.55),
        1.8
      );
      drawMeasure(
        ctx,
        px,
        px + ws[i],
        H / 2 + 138 * sc,
        pal.secondary,
        `${ws[i].toFixed(0)}px`,
        0.7 * pr(lt, tOn + 0.05, tOn + 0.22)
      );
    }
    px += ws[i] + track;
  });

  // Weight slider telemetry
  const sxp = W / 2 - 260 * sc;
  const syp = H / 2 + 230 * sc;
  ctx.save();
  ctx.fillStyle = pal.secondary;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(sxp, syp, 520 * sc, 2);
  ctx.globalAlpha = 1;
  ctx.fillRect(sxp, syp, 520 * sc * inflate, 2);
  ctx.fillRect(sxp + 520 * sc * inflate - 4 * sc, syp - 6 * sc, 8 * sc, 14 * sc);
  ctx.restore();
  drawDecodeLabel(
    ctx,
    `WGHT ${wgt}`,
    sxp + 520 * sc * inflate,
    syp - 12 * sc,
    1,
    audio.t,
    pal.white,
    12 * sc,
    "center"
  );
  drawDecodeLabel(
    ctx,
    `${audio.songArtist.toUpperCase()}  /  SYSTEM ONLINE`,
    W / 2,
    H / 2 + 202 * sc,
    pr(lt, dur * 0.45, dur * 0.7),
    audio.t,
    pal.secondary,
    17 * sc,
    "center",
    3
  );

  return {
    fg: pal.white,
    label: "SCENE 01 — BOOT",
    tgt: { x: x0 + total / 2, y: H / 2, r: total / 2 + 48 * sc },
    dark: true,
  };
}

// ---------- Scene 2: sLight / Form (Paper + Spirograph Rig) ----------
function sceneForm(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  dur: number,
  audio: KiroAudioFrame,
  pal: SignalPalette
): SceneMeta {
  fillBg(ctx, W, H, pal.paper);
  drawWedge(ctx, W, H, pal.wedgeRgb);
  drawGrid(ctx, W, H, Math.max(24, 56 * sc), pal.secondary, 0.28, -lt * 30);

  const cxm = W * 0.32;
  const fg = pal.paperAccent;
  const g = oE(pr(lt, 0, 0.5));
  ctx.save();
  ctx.strokeStyle = fg;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cxm, H / 2 - (g * H) / 2);
  ctx.lineTo(cxm, H / 2 + (g * H) / 2);
  ctx.moveTo(cxm - g * W, H / 2);
  ctx.lineTo(cxm + g * W, H / 2);
  ctx.stroke();
  ctx.restore();

  const rp = ioC(pr(lt, 0, dur * 0.88));
  const rot = lt * 0.25;
  drawRosette(ctx, cxm, H / 2, 10, 3, 6, 330 * sc, rot, rp, fg, 1.35, 0.9);
  drawSpiroRig(ctx, cxm, H / 2, 10, 3, 6, 330 * sc, rot, rp, fg, 0.88);
  drawTicks(ctx, cxm, H / 2, 360 * sc, 120, 5 * sc, -lt * 0.2, fg, 0.48);
  drawDashedRing(ctx, cxm, H / 2, 396 * sc, lt * 0.15, fg, 0.35, 1, 40, 0.3);
  drawMarkSeal(
    ctx,
    cxm,
    H / 2,
    118 * sc * (1 + 0.04 * audio.beatPulse),
    audio.t,
    fg,
    pr(lt, 0.05, 0.85),
    {
      disc: pal.paper,
      spin: audio.barIdx * (Math.PI / 4),
      label: `${audio.shortTag.slice(0, 6).toUpperCase()} • `,
    }
  );

  const title = audio.shortTag.slice(0, 6).toUpperCase();
  const isCJK = /[\u4e00-\u9fa5]/.test(title);
  const fSize = (isCJK ? 155 : 175) * sc;
  const font = isCJK ? fontCJK(900, fSize) : fontDisplay(900, fSize);
  const pos = drawWord(ctx, title, W * 0.48, H / 2, font, fSize, {
    align: "left",
    col: fg,
    track: 6 * sc,
    reveal: (i) => oE(pr(lt, 0.08 + i * 0.08, 0.42 + i * 0.08)),
  });
  const ww = pos.length > 0 ? pos[pos.length - 1].x + pos[pos.length - 1].w - pos[0].x : 300 * sc;
  ctx.fillStyle = fg;
  ctx.fillRect(W * 0.48, H / 2 + 112 * sc, ww * oE(pr(lt, 0.4, 0.9)), 9 * sc);
  drawDecodeLabel(
    ctx,
    "signal  /  form  /  noise",
    W * 0.48,
    H / 2 + 162 * sc,
    pr(lt, 0.3, 0.9),
    audio.t,
    fg,
    20 * sc
  );

  const gu = oE(pr(lt, 0.25, 0.7));
  ctx.save();
  ctx.strokeStyle = fg;
  ctx.globalAlpha = 0.48;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  for (const gy of [H / 2 - 76 * sc, H / 2 + 74 * sc]) {
    ctx.beginPath();
    ctx.moveTo(W * 0.46, gy);
    ctx.lineTo(W * 0.46 + (ww + 70 * sc) * gu, gy);
    ctx.stroke();
  }
  ctx.restore();
  drawDecodeLabel(
    ctx,
    "CAP 166",
    W * 0.46 + ww + 76 * sc,
    H / 2 - 70 * sc,
    gu,
    audio.t,
    fg,
    11 * sc
  );
  drawDecodeLabel(
    ctx,
    "BASE 0",
    W * 0.46 + ww + 76 * sc,
    H / 2 + 78 * sc,
    gu,
    audio.t,
    fg,
    11 * sc
  );

  // Callout leader line
  const cu = oE(pr(lt, 0.3, 0.7));
  ctx.save();
  ctx.strokeStyle = fg;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.78;
  ctx.beginPath();
  ctx.moveTo(cxm + 84 * sc, H / 2 - 84 * sc);
  ctx.lineTo(cxm + 84 * sc + 95 * sc * cu, H / 2 - 180 * sc * cu);
  ctx.lineTo(cxm + 84 * sc + 200 * sc * cu, H / 2 - 180 * sc * cu);
  ctx.stroke();
  ctx.restore();
  drawDecodeLabel(
    ctx,
    "SEAL  Ø236  /  8 PETALS",
    cxm + 186 * sc,
    H / 2 - 188 * sc,
    cu,
    audio.t,
    fg,
    12 * sc
  );

  drawWireCube(ctx, W * 0.87, H * 0.24, 42 * sc, lt * 1.3, 0.5 + lt * 0.7, fg, 0.85);
  drawDecodeLabel(
    ctx,
    `OBJ.CUBE rotY ${((lt * 74.5) % 360).toFixed(1)}`,
    W * 0.87,
    H * 0.24 + 80 * sc,
    1,
    audio.t,
    fg,
    11 * sc,
    "center"
  );

  return {
    fg,
    label: "SCENE 02 — FORM",
    tgt: { x: W * 0.48 + ww / 2, y: H / 2, r: Math.min(W * 0.28, ww / 2 + 34 * sc) },
    dark: false,
  };
}

// ---------- Scene 3: sMarquee (Tilted Kinetic Typography) ----------
function sceneMarquee(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  audio: KiroAudioFrame,
  pal: SignalPalette
): SceneMeta {
  const inv = audio.beatInBar >= 2;
  const bgc = inv ? pal.ink : pal.accent;
  const col = inv ? pal.white : pal.accent === KIRO_LIME ? pal.ink : pal.white;
  const hl = inv ? pal.accent : pal.secondary;
  fillBg(ctx, W, H, bgc);

  const steps = lt / audio.bp;
  const fb = Math.floor(steps);
  const stepE = fb + oE(clamp((steps - fb) * 2.5));
  const wordText = audio.shortTag.slice(0, 8).toUpperCase();
  const isCJK = /[\u4e00-\u9fa5]/.test(wordText);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate((inv ? 1 : -1) * (0.09 + 0.03 * Math.sin(lt * 3)));
  ctx.scale(1.16, 1.16);
  ctx.translate(-W / 2, -H / 2);

  const rowH = 142 * sc;
  const fSize = 122 * sc;
  const font = isCJK ? fontCJK(900, fSize) : fontDisplay(900, fSize);
  const unit = Math.max(220 * sc, measureCachedText(ctx, `${wordText}  `, font));
  const { chars, ws: charWs } = measureWordChars(ctx, wordText, font, 0);

  for (let j = 0; j < 9; j++) {
    const y = H / 2 + (j - 4) * rowH;
    const dir = j % 2 ? 1 : -1;
    const off = dir * (lt * 340 * sc + stepE * 200 * sc) + j * 137 * sc;
    let px = (((off % unit) + unit) % unit) - unit * 2;
    const flash = hash(j * 13 + fb) > 0.76;
    ctx.save();
    ctx.font = font;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    if (j === 4) {
      ctx.fillStyle = hl;
      ctx.fillRect(-350 * sc, y - rowH / 2 + 5 * sc, W + 700 * sc, rowH - 10 * sc);
    }
    for (; px < W + unit; px += unit) {
      if (j === 4) {
        let cxp = px;
        ctx.fillStyle = inv ? pal.white : pal.ink;
        for (let ci = 0; ci < chars.length; ci++) {
          const yy = Math.sin(lt * 9 + cxp * 0.012) * (12 + 12 * audio.bass) * sc;
          ctx.fillText(chars[ci], cxp, y + 44 * sc + yy);
          cxp += charWs[ci];
        }
      } else if (flash) {
        ctx.fillStyle = col;
        ctx.fillText(wordText, px, y + 44 * sc);
      } else {
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.52;
        ctx.lineWidth = 2;
        ctx.strokeText(wordText, px, y + 44 * sc);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }

  // Sweeping light band across center row
  const sw = ((lt / audio.bp) % 1) * (W + 700 * sc) - 350 * sc;
  const lg = ctx.createLinearGradient(sw - 180 * sc, 0, sw + 180 * sc, 0);
  lg.addColorStop(0, "rgba(255,255,255,0)");
  lg.addColorStop(0.5, "rgba(255,255,255,0.35)");
  lg.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = lg;
  ctx.fillRect(sw - 180 * sc, H / 2 - rowH / 2, 360 * sc, rowH);
  ctx.restore();

  // Floating seal
  drawMarkSeal(ctx, W * 0.82, H * 0.25, 74 * sc, audio.t, col, 1, { disc: bgc });
  drawDashedRing(ctx, W * 0.82, H * 0.25, 96 * sc, -audio.t, col, 0.6, 1.2, 18);
  drawDecodeLabel(
    ctx,
    `LOOP ${String(fb + 1).padStart(2, "0")} / OFFSET ${(stepE * 200).toFixed(0)}px`,
    W * 0.82,
    H * 0.25 + 128 * sc,
    1,
    audio.t,
    col,
    12 * sc,
    "center"
  );

  return {
    fg: col,
    label: "SCENE 03 — REPEAT",
    tgt: { x: W * 0.82, y: H * 0.25, r: 108 * sc },
    dark: inv || pal.accent !== KIRO_LIME,
  };
}

// ---------- Scene 4: sGrid (Synthwave Dual Grid + 3D Icosahedron/Octahedron) ----------
function sceneDepthGrid(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  audio: KiroAudioFrame,
  pal: SignalPalette
): SceneMeta {
  fillBg(ctx, W, H, pal.ink);
  drawAmbientMotes(ctx, W, H, sc, audio.t, pal.secondary, 28, 0.32);
  const f = 850 * sc;
  const pulse = audio.beatPulse;

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(Math.sin(lt * 1.6) * 0.05);
  ctx.translate(-W / 2, -H / 2);

  // Horizon slit sun
  const sunR = 240 * sc;
  const sy = H / 2 - 8 * sc;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, sy + 4);
  ctx.clip();
  const sg = ctx.createLinearGradient(0, sy - sunR, 0, sy);
  sg.addColorStop(0, pal.secondary);
  sg.addColorStop(1, pal.accent);
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(W / 2, sy, sunR, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = pal.ink;
  for (let i = 0; i < 9; i++) {
    const yy = sy - i * 24 * sc - ((lt * 38 * sc) % (24 * sc));
    ctx.fillRect(W / 2 - sunR, yy, sunR * 2, (2 + (9 - i) * 0.85) * sc);
  }
  ctx.restore();

  // Horizon glow band
  const hg = ctx.createLinearGradient(0, H * 0.32, 0, H * 0.62);
  hg.addColorStop(0, `rgba(${pal.rayRgb},0)`);
  hg.addColorStop(0.5, `rgba(${pal.rayRgb},0.35)`);
  hg.addColorStop(1, `rgba(${pal.rayRgb},0)`);
  ctx.fillStyle = hg;
  ctx.fillRect(-100, H * 0.32, W + 200, H * 0.3);

  const travel = lt * (1050 + audio.bass * 450);
  for (const fy of [300, -300]) {
    ctx.strokeStyle = fy > 0 ? pal.secondary : pal.accent;
    ctx.lineWidth = 1.2;
    // Batched longitudinal lines (1 stroke per plane instead of 29)
    ctx.globalAlpha = 0.48;
    ctx.beginPath();
    for (let gx = -3500; gx <= 3500; gx += 250) {
      const p1 = proj3D([gx, fy, 60], f, W / 2, H / 2);
      const p2 = proj3D([gx, fy, 6800], f, W / 2, H / 2);
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
    }
    ctx.stroke();

    // Depth-batched horizontal rails (3 alpha bands instead of 28 strokes)
    for (let band = 0; band < 3; band++) {
      ctx.globalAlpha = band === 0 ? 0.72 : band === 1 ? 0.44 : 0.2;
      ctx.beginPath();
      for (let k = 0; k < 28; k++) {
        const z = k * 250 - (travel % 250) + 60;
        if (z < 60) continue;
        const bi = z < 2100 ? 0 : z < 4400 ? 1 : 2;
        if (bi !== band) continue;
        const p1 = proj3D([-3500, fy, z], f, W / 2, H / 2);
        const p2 = proj3D([3500, fy, z], f, W / 2, H / 2);
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
      }
      ctx.stroke();
    }
  }

  // Batched warp particles (2 depth buckets instead of 220 individual strokes)
  ctx.strokeStyle = pal.white;
  ctx.lineWidth = 1.2;
  for (let band = 0; band < 2; band++) {
    ctx.globalAlpha = band === 0 ? 0.68 : 0.28;
    ctx.beginPath();
    for (let i = 0; i < STAR_POINTS.length; i++) {
      const s = STAR_POINTS[i];
      if (Math.abs(s[1]) > 280) continue;
      const z = ((((s[2] - travel * 1.6) % 4000) + 4000) % 4000) + 40;
      if ((z < 2000 ? 0 : 1) !== band) continue;
      const p1 = proj3D([s[0], s[1], z], f, W / 2, H / 2);
      const p2 = proj3D([s[0], s[1], z + 90], f, W / 2, H / 2);
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Nested 3D Icosahedron + Octahedron with dashed laser drops to floor
  const polySc = 230 * (1 + 0.14 * pulse + 0.1 * audio.bass);
  const ry = lt * 0.9;
  const rx = lt * 0.55;
  const Pw: Vec3[] = ICO.v.map((v) => {
    const p = rotX(rotY(v, ry), rx);
    return [(p[0] * polySc) / 1.9, (p[1] * polySc) / 1.9 - 20, (p[2] * polySc) / 1.9 + 900];
  });
  const P = Pw.map((p) => proj3D(p, 900 * sc, W / 2, H / 2));
  const Q = OCT.v.map((v) => {
    const p = rotZ(rotX(rotY(v, -ry * 1.7), -rx * 1.3), lt);
    return proj3D(
      [p[0] * polySc * 0.5, p[1] * polySc * 0.5 - 20, p[2] * polySc * 0.5 + 900],
      900 * sc,
      W / 2,
      H / 2
    );
  });

  ctx.save();
  ctx.strokeStyle = pal.secondary;
  ctx.lineWidth = 1;
  for (let i = 0; i < Pw.length; i += 2) {
    const pw = Pw[i];
    const flp = proj3D([(pw[0] * 850) / 900, 300, pw[2]], f, W / 2, H / 2);
    ctx.globalAlpha = 0.45;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.moveTo(P[i][0], P[i][1]);
    ctx.lineTo(flp[0], flp[1]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.ellipse(flp[0], flp[1], 13 * sc, 4 * sc, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  drawWirePoly(ctx, P, ICO.e, pal.white, 1.6, 0.92);
  drawWirePoly(ctx, Q, OCT.e, pal.secondary, 1.3, 0.65 + 0.35 * audio.rms);
  ctx.fillStyle = pal.white;
  for (const p of P) ctx.fillRect(p[0] - 3, p[1] - 3, 6, 6);

  // Vertex coordinate callouts
  const tags = getHeroGlyphs(audio.shortTag);
  ctx.save();
  ctx.font = fontMono(12 * sc);
  ctx.fillStyle = pal.secondary;
  ctx.strokeStyle = pal.secondary;
  ctx.lineWidth = 1;
  [0, 3, 7, 10].forEach((vi, n) => {
    const p = P[vi];
    const wv = Pw[vi];
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(p[0] + 52 * sc, p[1] - 34 * sc);
    ctx.lineTo(p[0] + 172 * sc, p[1] - 34 * sc);
    ctx.stroke();
    ctx.fillText(
      `${tags[n]}.0${n + 1} ${wv[0].toFixed(0)},${wv[1].toFixed(0)},${wv[2].toFixed(0)}`,
      p[0] + 58 * sc,
      p[1] - 40 * sc
    );
  });
  ctx.restore();

  drawWord(ctx, "DIMENSION", 90 * sc, H * 0.78, fontDisplay(300, 44 * sc), 44 * sc, {
    align: "left",
    col: pal.white,
    track: 7 * sc,
    reveal: (i) => oE(pr(lt, 0.05 + i * 0.03, 0.4 + i * 0.03)),
  });
  drawWord(ctx, "03", 90 * sc, H * 0.78 + 56 * sc, fontDisplay(900, 44 * sc), 44 * sc, {
    align: "left",
    col: pal.secondary,
  });
  drawDecodeLabel(
    ctx,
    `VEL ${(1100 + 300 * pulse).toFixed(0)} u/s   FOV 58.4`,
    90 * sc,
    H * 0.78 - 48 * sc,
    pr(lt, 0, 0.5),
    audio.t,
    pal.secondary,
    12 * sc
  );

  return {
    fg: pal.white,
    label: "SCENE 04 — DEPTH",
    tgt: { x: W / 2, y: H / 2 - 18 * sc, r: 210 * sc },
    dark: true,
  };
}

// ---------- Scene 5: sSphere (Fibonacci Sphere <-> Torus Point Cloud + Scan Slice + Plexus) ----------
function scenePointCloud(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  dur: number,
  audio: KiroAudioFrame,
  pal: SignalPalette
): SceneMeta {
  fillBg(ctx, W, H, pal.ink);
  drawAmbientMotes(ctx, W, H, sc, audio.t, pal.secondary, 32, 0.34);
  const m = 0.5 - 0.5 * Math.cos(clamp(lt / dur) * Math.PI * 2);
  const pulse = audio.beatPulse;
  const cloudSc = 320 * (1 + 0.1 * pulse + 0.08 * audio.bass);
  const scanY = Math.sin(lt * 2.5) * 0.88;
  const tilt = 0.35 + m * 0.75;
  const scr: [number, number][] = [];

  // Volumetric studio depth glow behind the morphing 3D point cloud
  const coreGlow = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 460 * sc);
  coreGlow.addColorStop(0, `rgba(${pal.rayRgb},${0.32 + 0.16 * pulse})`);
  coreGlow.addColorStop(1, "rgba(7,7,12,0)");
  ctx.fillStyle = coreGlow;
  ctx.fillRect(0, 0, W, H);

  // 2 tilted comet orbit rings
  for (let o = 0; o < 2; o++) {
    const tl = o ? 1.1 : -0.5;
    const rr = o ? 1.45 : 1.3;
    ctx.save();
    ctx.strokeStyle = o ? pal.secondary : pal.accent;
    ctx.lineWidth = 1.3;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const a = (i / 100) * Math.PI * 2;
      const p = rotZ(rotX([Math.cos(a) * rr, 0, Math.sin(a) * rr], 1.2), tl);
      const q = proj3D(
        [p[0] * cloudSc, p[1] * cloudSc, p[2] * cloudSc + 1100],
        1100 * sc,
        W / 2,
        H / 2
      );
      if (i === 0) ctx.moveTo(q[0], q[1]);
      else ctx.lineTo(q[0], q[1]);
    }
    ctx.stroke();
    for (let k = 0; k < 8; k++) {
      const a = lt * (o ? 1.6 : -1.2) - k * 0.05;
      const p = rotZ(rotX([Math.cos(a) * rr, 0, Math.sin(a) * rr], 1.2), tl);
      const q = proj3D(
        [p[0] * cloudSc, p[1] * cloudSc, p[2] * cloudSc + 1100],
        1100 * sc,
        W / 2,
        H / 2
      );
      ctx.fillStyle = pal.white;
      ctx.globalAlpha = 1 - k / 8;
      ctx.beginPath();
      ctx.arc(q[0], q[1], Math.max(1, (5.5 - k * 0.55) * sc), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Zero-allocation scalar 3D projection + 3-bucket fill batching for 900 points
  const cosRy = Math.cos(lt * 0.7);
  const sinRy = Math.sin(lt * 0.7);
  const cosTx = Math.cos(tilt);
  const sinTx = Math.sin(tilt);
  const focal = 1100 * sc;
  const halfW = W / 2;
  const halfH = H / 2;

  const backPts: number[] = [];
  const frontPts: number[] = [];
  const bandPts: number[] = [];

  for (let i = 0; i < CLOUD_NP; i++) {
    const sp = SPHERE_PTS[i];
    const tp = TORUS_PTS[i];
    const lx = sp[0] + (tp[0] - sp[0]) * m;
    const ly = sp[1] + (tp[1] - sp[1]) * m;
    const lz = sp[2] + (tp[2] - sp[2]) * m;
    const inBand = Math.abs(ly - scanY) < 0.065;

    // Inline rotY then rotX
    const rx1 = lx * cosRy + lz * sinRy;
    const rz1 = -lx * sinRy + lz * cosRy;
    const ry2 = ly * cosTx - rz1 * sinTx;
    const rz2 = ly * sinTx + rz1 * cosTx;

    const pz = Math.max(10, rz2 * cloudSc + 1100);
    const invZ = focal / pz;
    const qx = halfW + rx1 * cloudSc * invZ;
    const qy = halfH + ry2 * cloudSc * invZ;
    const dpt = clamp((1 - rz2) * 0.5);

    if (inBand) {
      bandPts.push(qx, qy);
    } else if (dpt > 0.5) {
      frontPts.push(qx, qy, (1.4 + 2.1 * dpt) * sc);
      if (i % 10 === 0 && dpt > 0.55) scr.push([qx, qy]);
    } else {
      backPts.push(qx, qy, (1.2 + 1.8 * dpt) * sc);
    }
  }

  ctx.fillStyle = pal.secondary;
  ctx.globalAlpha = 0.42;
  for (let k = 0; k < backPts.length; k += 3) {
    const s = backPts[k + 2];
    ctx.fillRect(backPts[k] - s * 0.5, backPts[k + 1] - s * 0.5, s, s);
  }

  ctx.fillStyle = pal.white;
  ctx.globalAlpha = 0.84;
  for (let k = 0; k < frontPts.length; k += 3) {
    const s = frontPts[k + 2];
    ctx.fillRect(frontPts[k] - s * 0.5, frontPts[k + 1] - s * 0.5, s, s);
  }

  ctx.globalAlpha = 1;
  const bs = 4.6 * sc;
  for (let k = 0; k < bandPts.length; k += 2) {
    ctx.fillRect(bandPts[k] - bs * 0.5, bandPts[k + 1] - bs * 0.5, bs, bs);
  }
  drawPlexus(ctx, scr, 92 * sc, pal.secondary, 0.52);

  // Horizontal scan slice ring
  const sliceR = Math.sqrt(Math.max(0, 1 - scanY * scanY)) * (1 - m * 0.2);
  ctx.save();
  ctx.strokeStyle = pal.white;
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i <= 80; i++) {
    const a = (i / 80) * Math.PI * 2;
    const p = rotX(
      rotY([Math.cos(a) * sliceR * 1.05, scanY, Math.sin(a) * sliceR * 1.05], lt * 0.7),
      tilt
    );
    const q = proj3D(
      [p[0] * cloudSc, p[1] * cloudSc, p[2] * cloudSc + 1100],
      1100 * sc,
      W / 2,
      H / 2
    );
    if (i === 0) ctx.moveTo(q[0], q[1]);
    else ctx.lineTo(q[0], q[1]);
  }
  ctx.stroke();
  ctx.restore();
  drawDecodeLabel(
    ctx,
    `SLICE y=${scanY.toFixed(3)}`,
    W / 2 + cloudSc * 0.95 * sc,
    H / 2 + scanY * cloudSc * 0.85 * sc,
    1,
    audio.t,
    pal.white,
    12 * sc
  );

  const labelStr = audio.shortTag.slice(0, 6).toUpperCase();
  const isCJK = /[\u4e00-\u9fa5]/.test(labelStr);
  ctx.save();
  ctx.globalCompositeOperation = "difference";
  drawWord(
    ctx,
    labelStr,
    W / 2,
    H / 2,
    isCJK ? fontCJK(900, 185 * sc) : fontDisplay(900, 200 * sc),
    200 * sc,
    { col: pal.white, track: 8 * sc, scale: 1 + 0.06 * pulse }
  );
  ctx.restore();

  drawDecodeLabel(
    ctx,
    m < 0.5
      ? `POINTS ${CLOUD_NP}  /  SPHERE → TORUS`
      : `POINTS ${CLOUD_NP}  /  TORUS ${(m * 100).toFixed(0)}%`,
    W / 2,
    H / 2 + 275 * sc,
    1,
    audio.t,
    pal.secondary,
    14 * sc,
    "center"
  );

  return {
    fg: pal.white,
    label: "SCENE 05 — CLOUD",
    tgt: { x: W / 2, y: H / 2, r: 270 * sc },
    dark: true,
  };
}

// ---------- Scene 6: sImpact (Rays + Speed Lines + Shockwaves + 90 Shards + Extruded 3D Title) ----------
function sceneImpact(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  audio: KiroAudioFrame,
  pal: SignalPalette
): SceneMeta {
  fillBg(ctx, W, H, pal.ink);
  const bHalf = audio.beatInBar >= 2 ? 1 : 0;

  // Rotating volumetric light rays (single shared gradient across all 12 rotated beams)
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(lt * 0.45);
  const rayGrad = ctx.createLinearGradient(0, 0, 1050 * sc, 0);
  rayGrad.addColorStop(0, `rgba(${pal.rayRgb},${0.32 + audio.bass * 0.2})`);
  rayGrad.addColorStop(1, `rgba(${pal.rayRgb},0)`);
  ctx.fillStyle = rayGrad;
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(1050 * sc, -85 * sc);
    ctx.lineTo(1050 * sc, 85 * sc);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Batched radial speed streaks (1 stroke call instead of 84)
  ctx.save();
  ctx.strokeStyle = pal.white;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.28 + audio.beatPulse * 0.2;
  ctx.beginPath();
  for (let i = 0; i < 84; i++) {
    const a = hash(i * 3.3) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const r1 = (((hash(i) * 1300 + lt * 2600) % 1300) + 80) * sc;
    ctx.moveTo(W / 2 + ca * r1, H / 2 + sa * r1);
    ctx.lineTo(W / 2 + ca * (r1 + 130 * sc), H / 2 + sa * (r1 + 130 * sc));
  }
  ctx.stroke();
  ctx.restore();

  // Expanding beat shockwaves
  const waveU = clamp(audio.beatPhase * 1.15);
  for (const [dl, col] of [
    [0, bHalf ? pal.secondary : pal.white],
    [0.12, pal.accent],
  ] as [number, string][]) {
    const u = clamp(waveU - dl);
    if (u <= 0 || u >= 1) continue;
    ctx.save();
    ctx.strokeStyle = col;
    ctx.globalAlpha = (1 - u) * 0.85;
    ctx.lineWidth = (2 + 9 * (1 - u)) * sc;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, (70 + oE(u) * 1100) * sc, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 90 flying angular shards (re-launched every 2 beats)
  const shardCycle = (lt % (audio.bp * 2)) / (audio.bp * 2);
  const shardCols = [pal.white, pal.accent, pal.secondary];
  for (const s of IMPACT_SHARDS) {
    const l = shardCycle * 1.15 - s.halfBeat * 0.12;
    if (l < 0 || l > 1.1) continue;
    const d = (s.sp * l * (1 - 0.3 * l) + 55) * sc;
    ctx.save();
    ctx.globalAlpha = clamp(1 - l * 0.9);
    ctx.translate(W / 2 + Math.cos(s.a) * d, H / 2 + Math.sin(s.a) * d);
    ctx.rotate(s.rs * l + s.a);
    ctx.fillStyle = shardCols[s.colorIdx];
    const sz = s.sz * sc;
    ctx.beginPath();
    ctx.moveTo(0, -sz);
    ctx.lineTo(sz * 0.3, sz * 0.6);
    ctx.lineTo(-sz * 0.25, sz * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Deep 3D extruded kinetic title
  const punch = 1 + 0.18 * audio.beatPulse;
  const depth = Math.round(lerp(6, 20, oE(pr(lt, 0, 0.5))));
  const ang = Math.PI * 0.25 + Math.sin(lt * 2.2) * 0.85;
  const titleStr = audio.shortTag.slice(0, 6).toUpperCase();
  const isCJK = /[\u4e00-\u9fa5]/.test(titleStr);
  const fSize = (isCJK ? 230 : 280) * sc;
  const font = isCJK ? fontCJK(900, fSize) : fontDisplay(900, fSize);

  if (bHalf === 0) {
    drawExtrudedWord(
      ctx,
      titleStr,
      W / 2,
      H / 2,
      font,
      fSize,
      depth,
      ang,
      pal.white,
      pal.deep,
      pal.accent,
      8 * sc,
      punch
    );
  } else {
    drawExtrudedWord(
      ctx,
      titleStr,
      W / 2,
      H / 2,
      font,
      fSize,
      depth,
      ang + Math.PI,
      pal.accent,
      pal.ink,
      pal.deep,
      8 * sc,
      punch
    );
    drawWord(ctx, titleStr, W / 2, H / 2, font, fSize, {
      col: pal.white,
      track: 8 * sc,
      scale: punch,
      stroke: true,
      lw: 4 * sc,
    });
  }

  // Anamorphic lens flare bar + beat peak star glint
  const flareW = W * (0.55 + 0.35 * audio.beatPulse);
  const fg = ctx.createLinearGradient(W / 2 - flareW / 2, 0, W / 2 + flareW / 2, 0);
  fg.addColorStop(0, "rgba(120,140,255,0)");
  fg.addColorStop(0.5, `rgba(210,220,255,${0.55 + 0.3 * audio.beatPulse})`);
  fg.addColorStop(1, "rgba(120,140,255,0)");
  ctx.fillStyle = fg;
  ctx.fillRect(W / 2 - flareW / 2, H / 2 - 2 * sc, flareW, 4 * sc);
  if (audio.beatPulse > 0.25) {
    drawStarGlint(
      ctx,
      W / 2,
      H / 2,
      (48 + audio.beatPulse * 42) * sc,
      lt * 0.4,
      audio.beatPulse * 0.72
    );
  }

  drawDecodeLabel(
    ctx,
    `IMPACT  ::  FORCE ${(audio.rms * 100).toFixed(1)}  ::  DEPTH ${depth}`,
    W / 2,
    H / 2 + 230 * sc,
    1,
    audio.t,
    pal.secondary,
    14 * sc,
    "center"
  );

  return {
    fg: pal.white,
    label: "SCENE 06 — IMPACT",
    tgt: { x: W / 2, y: H / 2, r: 440 * sc },
    dark: true,
    flash: dec(lt, 0, 9) * 0.55,
  };
}

// ---------- Scene 7: sTunnel (3D Perspective Ring Tunnel + Circular Text + Warp Stars) ----------
function sceneTunnel(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  audio: KiroAudioFrame,
  pal: SignalPalette
): SceneMeta {
  fillBg(ctx, W, H, pal.ink);
  drawAmbientMotes(ctx, W, H, sc, audio.t, pal.white, 28, 0.3);
  const rg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 650 * sc);
  rg.addColorStop(0, `rgba(${pal.rayRgb},0.55)`);
  rg.addColorStop(1, "rgba(7,7,12,0)");
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);

  const steps = lt / audio.bp;
  const fb = Math.floor(steps);
  const travel = lt * 1350 + (fb + oE(clamp((steps - fb) * 2.5))) * 300;
  const N = 13;
  const sp = 260;
  const f = 800 * sc;
  const R = 520;
  const ringText = `${audio.shortTag.slice(0, 6).toUpperCase()} • `;

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(lt * 0.35);
  ctx.translate(-W / 2, -H / 2);

  // Batched warp star streaks (2 depth buckets instead of 220 individual strokes)
  ctx.strokeStyle = pal.white;
  ctx.lineWidth = 1.5;
  for (let band = 0; band < 2; band++) {
    ctx.globalAlpha = band === 0 ? 0.76 : 0.32;
    ctx.beginPath();
    for (let si = 0; si < STAR_POINTS.length; si++) {
      const s = STAR_POINTS[si];
      const z = ((((s[2] - travel * 2.2) % 4000) + 4000) % 4000) + 30;
      if ((z < 2000 ? 0 : 1) !== band) continue;
      const p1 = proj3D([s[0] * 0.6, s[1] * 0.6, z], f, W / 2, H / 2);
      const p2 = proj3D([s[0] * 0.6, s[1] * 0.6, z + 220], f, W / 2, H / 2);
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
    }
    ctx.stroke();
  }

  const rings: { i: number; z: number }[] = [];
  for (let i = 0; i < N; i++) {
    rings.push({ i, z: ((((i * sp - travel) % (N * sp)) + N * sp) % (N * sp)) + 75 });
  }
  rings.sort((a, b) => b.z - a.z);

  let textRingsDrawn = 0;
  for (let ri = 0; ri < rings.length; ri++) {
    const { i, z } = rings[ri];
    const r = (f * R) / z;
    if (r > Math.max(W, H) * 0.95) continue;
    const a =
      clamp((N * sp - z) / (N * sp * 0.6)) * clamp((Math.max(W, H) * 0.95 - r) / (300 * sc));
    if (a <= 0.02) continue;
    const col = i % 2 ? pal.white : pal.secondary;
    ctx.strokeStyle = col;
    ctx.globalAlpha = a;
    ctx.lineWidth = Math.max(1, (f * 4.5) / z);
    if (i % 3 === 0) {
      drawDashedRing(ctx, W / 2, H / 2, r, i + lt, col, a, Math.max(1, (f * 7) / z), 16, 0.6);
    } else {
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    const cFontSize = Math.round((f * 36) / z / 2) * 2;
    if (
      ri >= rings.length - 6 &&
      textRingsDrawn < 5 &&
      cFontSize >= 10 &&
      r > 65 * sc &&
      a > 0.14
    ) {
      textRingsDrawn++;
      drawCircularText(
        ctx,
        ringText,
        W / 2,
        H / 2,
        r * 0.9,
        (i % 2 ? 1 : -1) * lt * 0.9 + i * 0.4,
        fontMono(cFontSize),
        col,
        a * 0.9
      );
    }
  }
  ctx.restore();

  drawTicks(ctx, W / 2, H / 2, 142 * sc, 72, 7 * sc, lt * 1.5, pal.white, 0.8);
  drawTicks(ctx, W / 2, H / 2, 166 * sc, 36, 5 * sc, -lt * 2, pal.secondary, 0.7, 2, 3);
  drawMarkSeal(ctx, W / 2, H / 2, (66 + 38 * audio.beatPulse) * sc, audio.t, pal.white, 1, {
    disc: pal.ink,
  });
  drawDecodeLabel(
    ctx,
    `WARP ${(1.4 + fb * 0.28 + audio.bass * 0.8).toFixed(2)}c  ::  RING ${String(N).padStart(2, "0")}`,
    W / 2,
    H / 2 + 215 * sc,
    1,
    audio.t,
    pal.white,
    14 * sc,
    "center"
  );

  return {
    fg: pal.white,
    label: "SCENE 07 — TUNNEL",
    tgt: { x: W / 2, y: H / 2, r: 190 * sc },
    dark: true,
  };
}

// ---------- Scene 8: sMirror (High-Contrast Axis Symmetry + Central Rosette + Scan Beam) ----------
function sceneMirror(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  dur: number,
  audio: KiroAudioFrame,
  pal: SignalPalette
): SceneMeta {
  const bHalf = audio.beatInBar >= 2 ? 1 : 0;
  const Ac = bHalf ? pal.ink : pal.paper;
  const Bc = bHalf ? pal.paper : pal.ink;
  const darkAccent = pal.paperAccent;
  const ca = bHalf ? pal.white : darkAccent;
  const cb = bHalf ? darkAccent : pal.white;
  const slide = (1 - oE(clamp(audio.beatPhase * 2.2))) * 75 * sc;
  const rp = ioC(pr(lt, 0, dur * 0.92));
  const titleStr = audio.shortTag.slice(0, 5).toUpperCase();
  const isCJK = /[\u4e00-\u9fa5]/.test(titleStr);
  const fSize = (isCJK ? 140 : 155) * sc;
  const font = isCJK ? fontCJK(900, fSize) : fontDisplay(900, fSize);

  const drawHalf = (col: string) => {
    drawRosette(ctx, W / 2, H / 2, 12, 5, 8, 390 * sc, lt * 0.6, rp, col, 1.3, 0.85);
    drawSpiroRig(ctx, W / 2, H / 2, 12, 5, 8, 390 * sc, lt * 0.6, rp, col, 0.8);
    drawWord(ctx, titleStr, W * 0.255, H / 2 + slide, font, fSize, { col, track: 8 * sc });
    drawDecodeLabel(
      ctx,
      "infinite  /  extension",
      W * 0.09,
      H / 2 + 165 * sc - slide,
      pr(lt, 0.05, 0.45),
      audio.t,
      col,
      16 * sc
    );
    ctx.fillStyle = col;
    for (let i = 0; i < 6; i++)
      ctx.fillRect(W * 0.09 + i * 18 * sc, H / 2 - 168 * sc, 6 * sc, 6 * sc);
    const bx = (lt * 760 * sc) % (W / 2);
    ctx.save();
    const beamW = 68 * sc;
    const beamRgb = hexToRgb(col).join(",");
    const bg = ctx.createLinearGradient(bx - beamW, 0, bx, 0);
    bg.addColorStop(0, `rgba(${beamRgb},0)`);
    bg.addColorStop(1, `rgba(${beamRgb},0.22)`);
    ctx.fillStyle = bg;
    ctx.fillRect(bx - beamW, 0, beamW, H);
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.6;
    ctx.fillRect(bx - 1, 0, 2, H);
    ctx.restore();
    ctx.save();
    ctx.translate(92 * sc, H / 2 + 230 * sc);
    ctx.rotate(-Math.PI / 2);
    ctx.font = fontMono(13 * sc);
    ctx.fillStyle = col;
    ctx.fillText("K I R O  —  AXIS  SYMMETRY", 0, 0);
    ctx.restore();
  };

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W / 2, H);
  ctx.clip();
  fillBg(ctx, W, H, Ac);
  drawHalf(ca);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(W / 2, 0, W / 2, H);
  ctx.clip();
  ctx.translate(W, 0);
  ctx.scale(-1, 1);
  fillBg(ctx, W, H, Bc);
  drawHalf(cb);
  ctx.restore();

  const axisH = H * oE(pr(lt, 0, 0.3));
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = pal.secondary;
  ctx.globalAlpha = 0.25;
  ctx.fillRect(W / 2 - 4 * sc, 0, 8 * sc, axisH);
  ctx.restore();
  ctx.fillStyle = pal.secondary;
  ctx.fillRect(W / 2 - 1, 0, 2, axisH);

  return {
    fg: pal.secondary,
    label: "SCENE 08 — MIRROR",
    tgt: { x: W * 0.255, y: H / 2, r: 235 * sc },
    dark: true,
  };
}

// ---------- Scene 9: sWall (Sheared 12-Row Mixed-Font Wall + Scanner Magnifier) ----------
function sceneWall(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  audio: KiroAudioFrame,
  pal: SignalPalette
): SceneMeta {
  const inv = audio.beatInBar === 3 && Math.floor(audio.beatPhase * 4) % 2 === 1;
  const bgc = inv ? pal.white : pal.ink;
  const col = inv ? pal.ink : pal.white;
  fillBg(ctx, W, H, bgc);

  const tag = audio.shortTag.slice(0, 6).toUpperCase();
  const wallFonts = [
    fontDisplay(900, 92 * sc),
    fontDisplay(700, 102 * sc),
    fontMono(86 * sc, 700),
    fontDisplay(300, 94 * sc),
    fontCJK(900, 88 * sc),
  ];

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.transform(1, -0.11 + 0.05 * Math.sin(lt * 4), 0.16, 1, 0, 0);
  ctx.scale(1.14, 1.14);
  ctx.translate(-W / 2, -H / 2);

  const rowH = 112 * sc;
  const hlRow = 1 + (Math.floor(lt / (audio.bp * 0.5)) % 9);
  for (let j = -1; j < 11; j++) {
    const y = H / 2 + (j - 4.5) * rowH;
    const dir = j % 2 ? 1 : -1;
    const font = wallFonts[((j % wallFonts.length) + wallFonts.length) % wallFonts.length];
    const txt =
      j % 3 === 0 ? `${tag}  SIGNAL  ` : j % 3 === 1 ? `${tag}  FORM  ` : `${tag}  NOISE  `;
    ctx.font = font;
    const unit = Math.max(200 * sc, measureCachedText(ctx, txt, font));
    const off = dir * lt * (780 + hash(j + 3) * 1100) * sc + hash(j + 5) * unit;
    let px = (((off % unit) + unit) % unit) - unit * 2;
    if (j === hlRow) {
      ctx.fillStyle = pal.accent;
      ctx.fillRect(-450 * sc, y - rowH / 2 + 4 * sc, W + 900 * sc, rowH - 8 * sc);
    }
    ctx.fillStyle = j === hlRow ? (pal.accent === KIRO_LIME ? pal.ink : pal.white) : col;
    ctx.globalAlpha = j === hlRow ? 1 : 0.78;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    for (; px < W + unit; px += unit) ctx.fillText(txt, px, y + 36 * sc);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Vertical blue scanner + magnifier seal ring
  const sxp = W * (0.16 + 0.68 * ((lt / (audio.bp * 4)) % 1));
  ctx.fillStyle = pal.accent;
  ctx.fillRect(sxp - 1.5, 0, 3, H);
  ctx.save();
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 3;
  ctx.fillStyle = bgc;
  ctx.beginPath();
  ctx.arc(sxp, H / 2, 108 * sc, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawMarkSeal(ctx, sxp, H / 2, 76 * sc, audio.t, pal.accent, 1);
  ctx.restore();
  drawDecodeLabel(
    ctx,
    `X ${sxp.toFixed(0)}  ::  ROWS 12  ::  FONTS 5`,
    sxp + 126 * sc,
    H / 2 - 90 * sc,
    1,
    audio.t,
    pal.accent,
    12 * sc
  );

  return {
    fg: inv ? pal.ink : pal.white,
    label: "SCENE 09 — WALL",
    tgt: { x: sxp, y: H / 2, r: 136 * sc },
    dark: !inv,
  };
}

// ---------- Scene 10: sBloom (Glowing Layered Hypotrochoid Bloom + Plexus Orbit) ----------
function sceneBloom(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  audio: KiroAudioFrame,
  pal: SignalPalette
): SceneMeta {
  fillBg(ctx, W, H, pal.ink);
  const bi = audio.beatInBar % BLOOM_RATIOS.length;
  const [R, r, d] = BLOOM_RATIOS[bi];
  const p = oE(clamp(audio.beatPhase * 1.45 + 0.15));
  const pop = 1 + 0.08 * audio.beatPulse + 0.06 * audio.bass;

  // Soft studio bloom aura behind hypotrochoid flower
  const bgGlow = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 540 * sc);
  bgGlow.addColorStop(0, `rgba(${pal.rayRgb},${0.3 + 0.18 * audio.beatPulse})`);
  bgGlow.addColorStop(1, "rgba(7,7,12,0)");
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, W, H);

  const layers: [string, number, number, number][] = [
    [pal.accent, 460 * sc, lt * 0.5, 2.4],
    [pal.secondary, 385 * sc, -lt * 0.7, 1.5],
    [pal.white, 310 * sc, lt * 0.9, 1.15],
  ];

  // Soft additive glow pass
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const [c, sz, rot, lw] of layers) {
    drawRosette(ctx, W / 2, H / 2, R, r, d, sz * pop, rot, p, c, lw * 3.5, 0.2);
  }
  ctx.restore();

  // Sharp primary curves
  for (const [c, sz, rot, lw] of layers) {
    drawRosette(ctx, W / 2, H / 2, R, r, d, sz * pop, rot, p, c, lw, 1);
  }
  drawSpiroRig(ctx, W / 2, H / 2, R, r, d, 310 * sc * pop, lt * 0.9, p, pal.white, 0.9);

  // Orbiting plexus constellation with soft circular nodes + central flower star glint
  const pts: [number, number][] = BLOOM_PLEXUS.map((q) => {
    const a = q.a + lt * q.s;
    return [W / 2 + Math.cos(a) * q.r * sc, H / 2 + Math.sin(a) * q.r * 0.9 * sc];
  });
  drawPlexus(ctx, pts, 112 * sc, pal.secondary, 0.48);
  ctx.save();
  ctx.fillStyle = pal.white;
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  const nr = Math.max(1.4, 2.0 * sc);
  for (let i = 0; i < pts.length; i++) {
    const q = pts[i];
    ctx.moveTo(q[0] + nr, q[1]);
    ctx.arc(q[0], q[1], nr, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
  drawStarGlint(ctx, W / 2, H / 2, (36 + audio.beatPulse * 24) * sc, lt * 0.4, 0.65);

  // Expanding beat shockwave ring
  const uWave = clamp(audio.beatPhase);
  ctx.save();
  ctx.strokeStyle = pal.white;
  ctx.globalAlpha = (1 - uWave) * 0.75;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, (160 + uWave * 640) * sc, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  drawTicks(ctx, W / 2, H / 2, 175 * sc, 90, 6 * sc, lt, pal.white, 0.7);
  drawMarkSeal(ctx, W / 2, H / 2, 138 * sc * pop, audio.t, pal.white, 1, { disc: pal.ink });
  drawDecodeLabel(
    ctx,
    `HYPOTROCHOID  R${R} r${r} d${d}  ::  k=${((R - r) / r).toFixed(3)}`,
    90 * sc,
    H - 115 * sc,
    1,
    audio.t,
    pal.secondary,
    15 * sc,
    "left",
    bi
  );

  return {
    fg: pal.white,
    label: "SCENE 11 — BLOOM",
    tgt: { x: W / 2, y: H / 2, r: 185 * sc },
    dark: true,
  };
}

// ---------- Scene 6: sBuild (SCENE 06 — RISE) ----------
const RISE_CUTS: [number, number, number][] = [
  [0, 0.25, 0],
  [0.25, 0.5, 1],
  [0.5, 0.625, 2],
  [0.625, 0.75, 3],
  [0.75, 0.8125, 4],
  [0.8125, 0.875, 5],
  [0.875, 0.9375, 6],
  [0.9375, 1.0, 7],
];

function sceneRise(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  sceneDur: number,
  audio: KiroAudioFrame,
  pal: SignalPalette
): SceneMeta {
  const p = clamp(lt / Math.max(0.01, sceneDur));
  const cut = RISE_CUTS.find((c) => p >= c[0] && p < c[1]) ?? RISE_CUTS[RISE_CUTS.length - 1];
  const v = cut[2];
  const clt = (p - cut[0]) * sceneDur;
  const cdur = Math.max(0.05, (cut[1] - cut[0]) * sceneDur);
  const cu = clamp(clt / cdur);
  const glyphs = getHeroGlyphs(audio.shortTag);
  const heroWord = audio.shortTag.toUpperCase().slice(0, 8) || "KIRO";
  const isCjkHero = /[\u4e00-\u9fa5]/.test(heroWord);

  let fg = pal.white;
  let bgc = pal.ink;
  let tgt: TechHudTarget | null = { x: W / 2, y: H / 2, r: 260 * sc };

  if (v === 0) {
    // DISORDER split-clip typography + 4 echo strokes + laser tear + glitch bars
    fillBg(ctx, W, H, pal.ink);
    drawGrid(ctx, W, H, 76 * sc, pal.accent, 0.25, clt * 180 * sc);
    const off = (24 + 46 * (1 - oE(cu * 2.2))) * sc;
    const fSize = 172 * sc;
    const fnt = fontDisplay(900, fSize);
    for (let e = 4; e >= 1; e--) {
      drawWord(ctx, "DISORDER", W / 2 - e * 30 * sc * (1 - oE(cu * 1.8) * 0.5), H / 2, fnt, fSize, {
        col: pal.secondary,
        track: 4 * sc,
        stroke: true,
        lw: 1.5,
      });
    }
    for (const [top, dx] of [
      [true, -off],
      [false, off],
    ] as [boolean, number][]) {
      ctx.save();
      ctx.beginPath();
      if (top) ctx.rect(0, 0, W, H / 2 + 3);
      else ctx.rect(0, H / 2 + 3, W, H);
      ctx.clip();
      drawWord(ctx, "DISORDER", W / 2 + dx, H / 2, fnt, fSize, { col: pal.white, track: 4 * sc });
      ctx.restore();
    }
    ctx.fillStyle = pal.accent;
    ctx.fillRect(0, H / 2 + 1, W * oE(cu * 2.8), 5 * sc);
    const tick = Math.floor(clt * 12);
    for (let i = 0; i < 6; i++) {
      const yy = hash(i + tick) * H;
      const ww = (60 + hash(i * 3 + tick) * 280) * sc;
      ctx.fillStyle = i % 2 ? pal.accent : pal.white;
      ctx.globalAlpha = 0.8;
      ctx.fillRect(hash(i * 7 + tick) * W, yy, ww, 5 * sc);
    }
    ctx.globalAlpha = 1;
    drawDecodeLabel(
      ctx,
      `01 / dis—order  ::  entropy ${cu.toFixed(3)}`,
      W / 2 - 420 * sc,
      H / 2 - 135 * sc,
      pr(cu, 0, 0.35),
      audio.t,
      pal.secondary,
      16 * sc
    );
    tgt = { x: W / 2, y: H / 2, r: 460 * sc };
  } else if (v === 1) {
    // PAPER light contrast + Klein wedge + spinning mark + orbiting dot + wavy "endless"
    bgc = pal.paper;
    fg = pal.paperAccent;
    fillBg(ctx, W, H, pal.paper);
    drawWedge(ctx, W, H, pal.wedgeRgb);
    drawGrid(ctx, W, H, 58 * sc, pal.secondary, 0.3, -clt * 95 * sc);
    drawMarkSeal(ctx, W * 0.24, H / 2, 95 * sc, audio.t, fg, oE(cu * 2.5));
    ctx.save();
    ctx.strokeStyle = fg;
    ctx.lineWidth = 2;
    const la = clt * 6.5;
    ctx.beginPath();
    ctx.arc(W * 0.24, H / 2, 128 * sc, la, la + 4.6);
    ctx.stroke();
    const ex = W * 0.24 + Math.cos(la + 4.6) * 128 * sc;
    const ey = H / 2 + Math.sin(la + 4.6) * 128 * sc;
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(ex, ey, 6 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawTicks(ctx, W * 0.24, H / 2, 146 * sc, 60, 5 * sc, -clt, fg, 0.6);
    ctx.save();
    ctx.beginPath();
    ctx.rect(W * 0.34, 0, W, H);
    ctx.clip();
    drawWord(
      ctx,
      "endless",
      W * 0.34 + (1 - oE(cu * 2.1)) * -420 * sc,
      H / 2,
      fontDisplay(800, 185 * sc),
      185 * sc,
      {
        align: "left",
        col: fg,
        dy: (i) => Math.sin(clt * 10 + i * 0.8) * 10 * sc,
      }
    );
    ctx.restore();
    drawDecodeLabel(
      ctx,
      `02 / kiro—loop  ∞  iter ${Math.floor(clt * 240)}`,
      W * 0.345,
      H / 2 + 135 * sc,
      pr(cu, 0, 0.35),
      audio.t,
      fg,
      16 * sc
    );
    tgt = { x: W * 0.24, y: H / 2, r: 160 * sc };
  } else if (v >= 2 && v <= 5) {
    // 4 rapid giant glyph flash cuts alternating BLUE / INK / PAPER / BLUE + Unicode hex telemetry
    const bgs = [pal.accent, pal.ink, pal.paper, pal.accent];
    const onAccentFg = pal.accent === KIRO_LIME ? pal.ink : pal.white;
    const fgs = [onAccentFg, pal.white, pal.paperAccent, onAccentFg];
    bgc = bgs[v - 2];
    fg = fgs[v - 2];
    fillBg(ctx, W, H, bgc);
    const s = lerp(1.14, 1, oE(cu));
    drawTicks(ctx, W / 2, H / 2, 410 * sc, 120, 7 * sc, clt * (v % 2 ? 1.5 : -1.5), fg, 0.7);
    drawDashedRing(ctx, W / 2, H / 2, 455 * sc, -clt * 2, fg, 0.5, 2, 36, 0.4);
    const ch = glyphs[v - 2] ?? "K";
    if (v === 5) {
      drawMarkSeal(ctx, W / 2, H / 2, 340 * sc * s, audio.t, fg, 1, { spin: clt * 2.2 });
      drawDashedRing(ctx, W / 2, H / 2, 260 * sc, clt * 4, fg, 0.6, 1.5, 12);
    } else {
      const gSize = 680 * sc;
      const gFont = /[\u4e00-\u9fa5]/.test(ch) ? fontCJK(900, gSize) : fontDisplay(900, gSize);
      drawWord(ctx, ch, W / 2, H / 2 + 18 * sc, gFont, gSize, {
        col: fg,
        stroke: true,
        lw: 2,
        scale: s * 1.12,
      });
      drawWord(ctx, ch, W / 2, H / 2 + 18 * sc, gFont, gSize, { col: fg, scale: s });
    }
    ctx.save();
    ctx.font = fontMono(20 * sc, 600);
    ctx.fillStyle = fg;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(`${ch}  /  0${v - 1}`, 76 * sc, 118 * sc);
    ctx.restore();
    const codePt = ch.charCodeAt(0);
    drawDecodeLabel(
      ctx,
      `U+${codePt.toString(16).toUpperCase().padStart(4, "0")}  ::  0x${(
        (codePt * 2654435761) >>>
        0
      )
        .toString(16)
        .toUpperCase()}`,
      76 * sc,
      146 * sc,
      pr(cu, 0, 0.8),
      audio.t,
      fg,
      13 * sc
    );
    tgt = { x: W / 2, y: H / 2, r: 360 * sc };
  } else if (v === 6) {
    // 5-layer expanding echo rings
    fillBg(ctx, W, H, pal.ink);
    const fSize = (isCjkHero ? 190 : 230) * sc;
    const fnt = isCjkHero ? fontCJK(900, fSize) : fontDisplay(900, fSize);
    for (let e = 5; e >= 1; e--) {
      drawWord(ctx, heroWord, W / 2, H / 2, fnt, fSize, {
        col: pal.secondary,
        track: 8 * sc,
        stroke: true,
        lw: 1.2,
        scale: 1 + e * 0.12 * oC(cu),
      });
    }
    drawWord(ctx, heroWord, W / 2, H / 2, fnt, fSize, {
      col: pal.white,
      track: 8 * sc,
      scale: 1 + 0.12 * oC(cu),
    });
  } else {
    // Exponential zoom-through final glyph
    fillBg(ctx, W, H, pal.ink);
    const fSize = (isCjkHero ? 190 : 230) * sc;
    const fnt = isCjkHero ? fontCJK(900, fSize) : fontDisplay(900, fSize);
    const z = Math.exp(Math.log(32) * Math.pow(cu, 2.1));
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(z, z);
    ctx.translate(-W / 2, -H / 2);
    drawWord(ctx, heroWord, W / 2, H / 2, fnt, fSize, { col: pal.white, track: 8 * sc });
    ctx.restore();
    tgt = null;
  }

  const bc = bgc === pal.paper ? pal.paperAccent : fg;
  if (v !== 7) {
    ctx.save();
    ctx.fillStyle = bc;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(76 * sc, H - 112 * sc, W - 152 * sc, 3);
    ctx.globalAlpha = 1;
    ctx.fillRect(76 * sc, H - 112 * sc, (W - 152 * sc) * p, 3);
    ctx.font = fontMono(14 * sc, 600);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(
      `LOADING ${heroWord}  ${String(Math.floor(p * 100)).padStart(3, "0")}%`,
      76 * sc,
      H - 128 * sc
    );
    // 24-segment vertical intensity meter
    for (let i = 0; i < 24; i++) {
      ctx.globalAlpha = i / 24 < p ? 0.9 : 0.2;
      ctx.fillRect(W - 102 * sc, H * 0.74 - i * 14 * sc, 22 * sc, 8 * sc);
    }
    ctx.restore();
  }

  return {
    fg: bc,
    label: "SCENE 06 — RISE",
    tgt,
    dark: bgc !== pal.paper,
    flash: v >= 2 && v <= 5 ? dec(clt, 0, 12) * 0.45 : 0,
  };
}

// ---------- Scene 12: sMontage (SCENE 12 — RECALL) ----------
function sceneRecall(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  sceneDur: number,
  audio: KiroAudioFrame,
  pal: SignalPalette
): SceneMeta {
  const halfBeat = Math.max(0.18, audio.bp * 0.5);
  const idx = Math.floor(lt / halfBeat) % 8;
  const subLt = lt - Math.floor(lt / halfBeat) * halfBeat;
  const z = 1.08 - 0.08 * oE(subLt / 0.24);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(z, z);
  ctx.translate(-W / 2, -H / 2);

  let meta: SceneMeta;
  switch (idx) {
    case 0:
      meta = sceneBoot(ctx, W, H, sc, 1.4 + subLt, sceneDur, audio, pal);
      break;
    case 1:
      meta = sceneForm(ctx, W, H, sc, 1.8 + subLt, sceneDur, audio, pal);
      break;
    case 2:
      meta = sceneMarquee(ctx, W, H, sc, 1.1 + subLt, audio, pal);
      break;
    case 3:
      meta = sceneDepthGrid(ctx, W, H, sc, 1.5 + subLt, audio, pal);
      break;
    case 4:
      meta = scenePointCloud(ctx, W, H, sc, 2.2 + subLt, sceneDur, audio, pal);
      break;
    case 5:
      meta = sceneImpact(ctx, W, H, sc, 0.35 + subLt, audio, pal);
      break;
    case 6:
      meta = sceneTunnel(ctx, W, H, sc, 2.0 + subLt, audio, pal);
      break;
    default:
      meta = sceneBloom(ctx, W, H, sc, 1.6 + subLt, audio, pal);
      break;
  }
  ctx.restore();

  drawDecodeLabel(
    ctx,
    `RECALL ${String(idx + 1).padStart(2, "0")} / 08`,
    W / 2,
    98 * sc,
    1,
    audio.t,
    meta.fg,
    15 * sc,
    "center"
  );

  return {
    ...meta,
    label: "SCENE 12 — RECALL",
    flash: dec(subLt, 0, 14) * 0.42,
  };
}

// ---------- Scene 13: sOutro (SCENE 13 — KIRO Golden-Ratio Blueprint Lockup) ----------
function sceneOutro(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  lt: number,
  sceneDur: number,
  audio: KiroAudioFrame,
  pal: SignalPalette
): SceneMeta {
  const u = clamp(lt / Math.max(0.01, sceneDur));
  const inkFg = pal.paperAccent;
  fillBg(ctx, W, H, pal.paper);
  drawWedge(ctx, W, H, pal.wedgeRgb);
  drawGrid(ctx, W, H, 56 * sc, pal.secondary, 0.25);

  const mx = W * 0.29;
  const gA = pr(u, 0.04, 0.22) * (1 - pr(u, 0.84, 0.98) * 0.45);
  const sealR = 148 * sc;

  drawRosette(ctx, mx, H / 2, 8, 3, 5, 295 * sc, lt * 0.16, oC(pr(u, 0, 0.65)), inkFg, 1, 0.32);

  // Golden-ratio construction circles & diagonal guides
  ctx.save();
  ctx.strokeStyle = inkFg;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.58 * gA;
  ctx.setLineDash([4, 6]);
  for (const k of [1.25, 1.618, 2.0]) {
    ctx.beginPath();
    ctx.arc(mx, H / 2, sealR * k * oE(pr(u, 0, 0.45)), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(mx, 0);
  ctx.lineTo(mx, H);
  ctx.moveTo(0, H / 2);
  ctx.lineTo(W, H / 2);
  ctx.moveTo(mx - 340 * sc, H / 2 - 340 * sc);
  ctx.lineTo(mx + 340 * sc, H / 2 + 340 * sc);
  ctx.moveTo(mx - 340 * sc, H / 2 + 340 * sc);
  ctx.lineTo(mx + 340 * sc, H / 2 - 340 * sc);
  ctx.stroke();
  ctx.restore();

  if (gA > 0.02) {
    drawDecodeLabel(
      ctx,
      "φ 1.618",
      mx + sealR * 1.618 * 0.71 + 8 * sc,
      H / 2 - sealR * 1.618 * 0.71,
      gA,
      audio.t,
      inkFg,
      12 * sc
    );
    drawDecodeLabel(ctx, "r 165", mx + sealR + 8 * sc, H / 2 - 8 * sc, gA, audio.t, inkFg, 12 * sc);
  }

  drawMarkSeal(
    ctx,
    mx,
    H / 2,
    sealR * (1 + 0.03 * audio.beatPulse),
    audio.t,
    inkFg,
    pr(u, 0, 0.48),
    {
      disc: pal.paper,
    }
  );

  const brandWord = audio.shortTag.toUpperCase().slice(0, 6) || "KIRO";
  const isCjk = /[\u4e00-\u9fa5]/.test(brandWord);
  const fSize = (isCjk ? 155 : 196) * sc;
  const fnt = isCjk ? fontCJK(900, fSize) : fontDisplay(900, fSize);
  const track = lerp(4, 24, oC(u)) * sc;
  const wordX = W * 0.43;
  const pos = drawWord(ctx, brandWord, wordX, H / 2 - 10 * sc, fnt, fSize, {
    align: "left",
    col: inkFg,
    track,
    reveal: (i) => oE(pr(u, 0.05 + i * 0.05, 0.25 + i * 0.05)),
  });

  const lastPos = pos[pos.length - 1];
  const firstPos = pos[0];
  const ww = lastPos && firstPos ? lastPos.x + lastPos.w - firstPos.x : 380 * sc;

  // Vertical letter bounding guides + cap-height / baseline hairlines
  ctx.save();
  ctx.strokeStyle = inkFg;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.52 * gA;
  for (const bp of pos) {
    ctx.beginPath();
    ctx.moveTo(bp.x, H / 2 - 185 * sc);
    ctx.lineTo(bp.x, H / 2 + 105 * sc);
    ctx.moveTo(bp.x + bp.w, H / 2 - 185 * sc);
    ctx.lineTo(bp.x + bp.w, H / 2 + 105 * sc);
    ctx.stroke();
  }
  for (const gy of [H / 2 - 84 * sc, H / 2 + 66 * sc]) {
    ctx.beginPath();
    ctx.moveTo(W * 0.41, gy);
    ctx.lineTo(wordX + ww + 48 * sc, gy);
    ctx.stroke();
  }
  ctx.restore();

  if (gA > 0.02 && pos.length > 1) {
    for (let i = 0; i < Math.min(pos.length - 1, 4); i++) {
      drawMeasure(
        ctx,
        pos[i].x + pos[i].w,
        pos[i + 1].x,
        H / 2 - 138 * sc,
        inkFg,
        `${Math.round(track)}`,
        gA * 0.9
      );
    }
    drawDecodeLabel(
      ctx,
      "CAP HEIGHT 174",
      wordX + ww + 56 * sc,
      H / 2 - 80 * sc,
      gA,
      audio.t,
      inkFg,
      11 * sc
    );
    drawDecodeLabel(
      ctx,
      "BASELINE",
      wordX + ww + 56 * sc,
      H / 2 + 70 * sc,
      gA,
      audio.t,
      inkFg,
      11 * sc
    );
  }

  ctx.fillStyle = inkFg;
  ctx.fillRect(wordX, H / 2 + 116 * sc, ww * oE(pr(u, 0.3, 0.58)), 3);
  drawDecodeLabel(
    ctx,
    "VISUAL SIGNAL  —  2026",
    wordX,
    H / 2 + 156 * sc,
    pr(u, 0.34, 0.62),
    audio.t,
    inkFg,
    19 * sc,
    "left",
    9
  );

  return {
    fg: inkFg,
    label: "SCENE 13 — KIRO",
    tgt: gA > 0.05 ? { x: mx, y: H / 2, r: 190 * sc } : null,
    dark: false,
  };
}

// ---------- Main Exported Effect ----------

let stageBuffer: HTMLCanvasElement | null = null;

export function drawKiroSignalMotion(effectCtx: EffectContext): void {
  const { ctx, width: W, height: H, params, theme } = effectCtx;
  if (W <= 0 || H <= 0) return;

  const sceneMode = Math.round(params?.sceneMode ?? 0);
  const bpm = Number(params?.bpm ?? 120);
  const colorScheme = Number(params?.colorScheme ?? 0);
  const glitchIntensity = clamp(Number(params?.glitchIntensity ?? 1.0), 0, 2);
  const hudDetail = clamp(Number(params?.hudDetail ?? 1.0), 0, 1.5);
  const chromaAmount = clamp(Number(params?.chromaAmount ?? 1.0), 0, 2);

  const audio = analyzeKiroAudio(effectCtx, bpm);
  const pal = resolvePalette(colorScheme, theme.primary);
  activeBgPal = pal;
  activeBgTime = audio.t;
  activeBgBass = audio.bass;
  const sc = clamp(Math.min(W / 1920, H / 1080), 0.45, 1.3);

  // 8 beats (2 bars) per scene in auto-cycle mode across all 13 render5 scenes
  const sceneDur = audio.bp * 8;
  const totalScenes = 13;
  const sceneIdx =
    sceneMode >= 1 && sceneMode <= totalScenes
      ? sceneMode - 1
      : Math.floor(audio.musicTime / sceneDur) % totalScenes;
  const lt = sceneMode >= 1 ? audio.t % sceneDur : audio.musicTime % sceneDur;

  const off = ensureHiDpiOffscreen(stageBuffer, W, H, ctx);
  const drawCtx = off ? off.ctx : ctx;
  if (off) {
    stageBuffer = off.canvas;
  }

  let meta: SceneMeta;
  switch (sceneIdx) {
    case 0:
      meta = sceneBoot(drawCtx, W, H, sc, lt, sceneDur, audio, pal);
      break;
    case 1:
      meta = sceneForm(drawCtx, W, H, sc, lt, sceneDur, audio, pal);
      break;
    case 2:
      meta = sceneMarquee(drawCtx, W, H, sc, lt, audio, pal);
      break;
    case 3:
      meta = sceneDepthGrid(drawCtx, W, H, sc, lt, audio, pal);
      break;
    case 4:
      meta = scenePointCloud(drawCtx, W, H, sc, lt, sceneDur, audio, pal);
      break;
    case 5:
      meta = sceneRise(drawCtx, W, H, sc, lt, sceneDur, audio, pal);
      break;
    case 6:
      meta = sceneImpact(drawCtx, W, H, sc, lt, audio, pal);
      break;
    case 7:
      meta = sceneTunnel(drawCtx, W, H, sc, lt, audio, pal);
      break;
    case 8:
      meta = sceneMirror(drawCtx, W, H, sc, lt, sceneDur, audio, pal);
      break;
    case 9:
      meta = sceneWall(drawCtx, W, H, sc, lt, audio, pal);
      break;
    case 10:
      meta = sceneBloom(drawCtx, W, H, sc, lt, audio, pal);
      break;
    case 11:
      meta = sceneRecall(drawCtx, W, H, sc, lt, sceneDur, audio, pal);
      break;
    case 12:
    default:
      meta = sceneOutro(drawCtx, W, H, sc, lt, sceneDur, audio, pal);
      break;
  }

  // 7-bar alternating shutter wipe on scene entry
  if (sceneMode === 0 && lt < 0.24) {
    const shutterCol =
      sceneIdx % 3 === 0 ? pal.accent : sceneIdx % 3 === 1 ? pal.ink : pal.secondary;
    drawShutterTransition(drawCtx, W, H, lt, shutterCol);
  }

  // Shared AE Tech HUD
  drawKiroTechHUD(drawCtx, W, H, audio, meta.fg, meta.tgt, meta.label, meta.dark, hudDetail);

  // Post-Processing Pipeline (camera shake, zoom kick, RGB CA, glitch slices, grain, vignette, flash)
  if (off) {
    const h = audio.hit;
    const frameIdx = Math.floor(audio.t * 60);
    applyKiroPostFX(ctx, off.canvas, W, H, {
      chromaPx: (0.8 + h * 7.2) * chromaAmount,
      shakePx: h * 6.8 * glitchIntensity,
      zoomKick: 1 + 0.018 * h,
      glitchSlices: h > 0.5 && glitchIntensity > 0.05 ? 3 + h * 4.5 * glitchIntensity : 0,
      glitchAmt: 130 * h * glitchIntensity,
      glitchDiff: true,
      flash: meta.flash ?? 0,
      bloomAlpha: meta.dark ? 0.18 + 0.1 * audio.beatPulse : 0.04,
      grain: 0.046,
      vignette: meta.dark ? 0.34 : 0.14,
      frameIdx,
    });
  }
}

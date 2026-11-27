import type { EffectContext } from "./types";
import {
  analyzeKiroAudio,
  applyDuotone,
  applyKiroPostFX,
  applyPixelDrag,
  applySliceShift,
  applyVerticalDrag,
  back,
  clamp,
  createRng,
  ein,
  eio,
  ensureHiDpiOffscreen,
  ensureOffscreen,
  eout,
  expo,
  fontCJK,
  fontDisplay,
  fontMono,
  getKiroHudTopInset,
  hash2,
  jit,
  lerp,
  sm,
  type KiroAudioFrame,
} from "./kiroMotionCore";
import {
  createDoodler,
  drawSkyGradient,
  getCollageAssetBank,
  getCollageBakeVersion,
  type CollageAssetBank,
  type KiroDoodler,
} from "./kiroCollageAssets";

// ============================================================================
// KIRO Sunny Collage Loop — 「阳光拼贴」
// Full replication of kiro-motion-studio/examples/baifu-collage-vj
// 8 seamless VJ scenes: Foliage Window -> Meadow Collage + Halo Blast
// -> 4-Beat Klein-Blue Cold Glitch Break -> 4 Horizontal Split Strips
// -> Space Sheep w/ Scissors -> Scrapbook 12-Tile Mosaic -> Hero Sunny Meadow
// -> Torn Paper Strip Transition
// ============================================================================

export const COLLAGE_SCENE_NAMES = [
  "30s 无缝循环 LOOP",
  "01 花丛画框 FRAME",
  "02 草地贴纸 MEADOW",
  "03 克莱因蓝故障 GLITCH",
  "04 四条横幅 STRIPS",
  "05 太空数羊 SHEEP",
  "06 剪报马赛克 MOSAIC",
  "07 阳光主景 HERO",
  "08 撕纸转场 TEAR",
] as const;

const BEAT = 0.5;
const LOOP_DUR = 30;

function putSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  x: number,
  y: number,
  s = 1,
  rot = 0,
  alpha = 1
): void {
  if (s <= 0.005 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  ctx.restore();
}

function drawSunGlow(ctx: CanvasRenderingContext2D, x: number, y: number, R: number, a = 1): void {
  const gr = ctx.createRadialGradient(x, y, 0, x, y, R);
  gr.addColorStop(0, `rgba(255,253,240,${a})`);
  gr.addColorStop(0.09, `rgba(255,248,215,${0.9 * a})`);
  gr.addColorStop(0.35, `rgba(255,236,190,${0.25 * a})`);
  gr.addColorStop(1, "rgba(255,230,180,0)");
  ctx.fillStyle = gr;
  ctx.fillRect(x - R, y - R, R * 2, R * 2);
}

function drawSunRays(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  R: number,
  a = 0.1
): void {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 14; i++) {
    const an = 0.25 + i * 0.11 + Math.sin(t * 0.4 + i) * 0.02;
    const w = 0.025 + hash2(i, 3) * 0.04;
    ctx.fillStyle = `rgba(255,245,200,${a * (0.5 + hash2(i, 9))})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(an - w) * R, y + Math.sin(an - w) * R);
    ctx.lineTo(x + Math.cos(an + w) * R, y + Math.sin(an + w) * R);
    ctx.fill();
  }
  ctx.restore();
}

function drawLogoShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  a = 0.32
): void {
  if (a <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.12);
  const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, w);
  gr.addColorStop(0, `rgba(10,30,10,${a})`);
  gr.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.arc(0, 0, w, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawIridescentTitle(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  rotY: number,
  rotZ: number,
  scale = 1,
  opts: { silhouette?: boolean; stickerBorder?: boolean; alpha?: number } = {}
): void {
  const { silhouette = false, stickerBorder = false, alpha = 1 } = opts;
  if (scale <= 0.01 || alpha <= 0.01) return;
  const display = text.slice(0, 8).toUpperCase();
  const isCJK = /[\u4e00-\u9fa5]/.test(display);
  const font = isCJK ? fontCJK(900, size) : `italic ${fontDisplay(900, size)}`;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rotZ);
  ctx.scale(scale * Math.max(0.25, Math.cos(rotY * 0.55)), scale);
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";

  if (stickerBorder) {
    ctx.save();
    ctx.shadowColor = "rgba(20,30,20,0.34)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 8;
    ctx.strokeStyle = "#fbfaf4";
    ctx.lineWidth = Math.max(12, size * 0.18);
    ctx.strokeText(display, 0, 0);
    ctx.restore();
  }

  if (silhouette) {
    ctx.fillStyle = "#050812";
    ctx.fillText(display, 0, 0);
    ctx.restore();
    return;
  }

  // 3D beveled chrome extrusion depth
  const depthOffset = Math.sin(rotY) * size * 0.08;
  for (let k = 6; k >= 1; k--) {
    ctx.fillStyle = k === 6 ? "#182872" : k % 2 === 0 ? "#4a6cd8" : "#96b8ff";
    ctx.fillText(display, depthOffset * (k / 6), k * (size * 0.014));
  }

  // Iridescent sunlit sky + meadow chrome reflection face
  const lg = ctx.createLinearGradient(0, -size * 0.52, 0, size * 0.52);
  lg.addColorStop(0, "#ffffff");
  lg.addColorStop(0.28, "#b8dcff");
  lg.addColorStop(0.5, "#74a4ff");
  lg.addColorStop(0.54, "#ffffff");
  lg.addColorStop(0.7, "#b6e68a");
  lg.addColorStop(0.86, "#e6dcff");
  lg.addColorStop(1, "#ffd9ea");

  ctx.strokeStyle = "#1d2f8a";
  ctx.lineWidth = Math.max(4, size * 0.055);
  ctx.strokeText(display, 0, 0);
  ctx.fillStyle = lg;
  ctx.fillText(display, 0, 0);

  // Specular rim gleam
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = Math.max(1.5, size * 0.014);
  ctx.strokeText(display, 0, -size * 0.01);
  ctx.restore();
}

function drawPetals(
  ctx: CanvasRenderingContext2D,
  bank: CollageAssetBank,
  W: number,
  H: number,
  sc: number,
  u: number,
  n: number,
  seed: number,
  big = 1
): void {
  if (!bank.petals.length) return;
  for (let i = 0; i < n; i++) {
    const r0 = hash2(i, seed);
    const r1 = hash2(i, seed + 1);
    const r2 = hash2(i, seed + 2);
    const sp = (150 + r1 * 210) * sc;
    const spanW = W + 400 * sc;
    const spanH = H + 280 * sc;
    const x = ((r0 * spanW + u * sp) % spanW) - 200 * sc;
    const y = ((r2 * spanH + u * sp * 0.45 + Math.sin(u * 1.3 + i) * 50 * sc) % spanH) - 140 * sc;
    const s = (0.65 + r1 * 1.25) * big * sc;
    putSprite(ctx, bank.petals[i % bank.petals.length], x, y, s, u * (0.6 + r2) + i, 0.78);
  }
}

function drawWaterCausticsBand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number
): void {
  const lg = ctx.createLinearGradient(0, y, 0, y + h);
  lg.addColorStop(0, "#052d8c");
  lg.addColorStop(1, "#0d59cc");
  ctx.fillStyle = lg;
  ctx.fillRect(x, y, w, h);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = "rgba(120,215,255,0.42)";
  ctx.lineWidth = 2.4;
  for (let row = 0; row < 6; row++) {
    ctx.beginPath();
    const ry = y + ((row + 0.5) / 6) * h;
    for (let px = x; px <= x + w; px += 20) {
      const wave =
        Math.sin(px * 0.02 + t * 2.4 + row * 1.3) * 14 + Math.cos(px * 0.037 - t * 1.9 + row) * 9;
      if (px === x) ctx.moveTo(px, ry + wave);
      else ctx.lineTo(px, ry + wave);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawPsychedelicSpiralBand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number
): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const cols = ["#faeb73", "#73c7b8", "#9e85c7", "#fadba0"];
  ctx.fillStyle = cols[0];
  ctx.fillRect(x, y, w, h);
  const maxR = Math.hypot(w, h) * 0.55;
  for (let r = maxR; r > 12; r -= 26) {
    const k = Math.floor((((r / 26 + t * 2.2) % cols.length) + cols.length) % cols.length);
    ctx.fillStyle = cols[k];
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function popScale(t: number, t0: number, d = 0.22): number {
  return t < t0 ? 0 : back((t - t0) / d);
}

// ---------- Shots A - H ----------

function drawShotA(
  ctx: CanvasRenderingContext2D,
  bank: CollageAssetBank,
  D: KiroDoodler,
  W: number,
  H: number,
  sc: number,
  u: number,
  audio: KiroAudioFrame,
  doodleDensity: number,
  opts: { frameIn?: number; drop?: number } = {}
): number {
  const fin = opts.frameIn ?? 1;
  const drop = opts.drop ?? 1;
  drawSkyGradient(ctx, W, H, "#3a8ae6", "#7cc0f7", "#e3f4ff");
  drawSunGlow(ctx, W * 0.76, H * 0.2, 460 * sc, 0.95);

  putSprite(ctx, bank.clouds[0], W * 0.22 + u * 16 * sc, H * 0.28, 1.45 * sc);
  putSprite(ctx, bank.clouds[1], W * 0.7 + u * 11 * sc, H * 0.39, 1.15 * sc);
  putSprite(ctx, bank.clouds[2], W * 0.47 - u * 9 * sc, H * 0.19, 1.0 * sc, 0, 0.95);
  putSprite(ctx, bank.clouds[5], W * 0.91 + u * 14 * sc, H * 0.24, 1.3 * sc);

  ctx.drawImage(bank.hFar, -W * 0.15 - u * 6 * sc, H * 0.48, W * 1.45, H * 0.48);
  ctx.drawImage(bank.hMid, -W * 0.25 - u * 12 * sc, H * 0.59, W * 1.45, H * 0.55);

  putSprite(
    ctx,
    bank.balloons[0],
    W * 0.27 + Math.sin(u * 0.7) * 18 * sc,
    H * 0.44 - u * 20 * sc,
    0.75 * sc,
    Math.sin(u * 2) * 0.05
  );

  const zW = u > 5 ? ein((u - 5) / 1) : 0;
  const pl = audio.beatPulse * 0.055;
  const dropY = -(1 - drop) * H * 0.55;
  drawLogoShadow(ctx, W / 2, H * 0.74, 340 * sc * (1 + zW * 2.5), 0.28 * drop * (1 - zW));
  drawIridescentTitle(
    ctx,
    audio.shortTag,
    W / 2,
    H * 0.48 + Math.sin(u * 1.4) * 16 * sc + dropY,
    185 * sc,
    Math.sin(u * 0.9) * 0.45 - zW * 0.4,
    (1 - drop) * 0.2,
    (1 + pl) * (1 + zW * 3.8)
  );

  if (fin > 0.99 && doodleDensity > 0.1) {
    D.setTarget(ctx);
    D.seed(sm(u, 8) + 900);
    D.sparkle(W * 0.29, H * 0.33, 24 * sc);
    D.sparkle(W * 0.72, H * 0.31, 19 * sc);
    D.star(W * 0.75, H * 0.64, 22 * sc, 4 * sc);
  }

  // Overhanging Foliage Window Frame
  if (fin > 0) {
    const zf = 0.92 * (1 + 0.035 * u) * (1 + zW * 5.2);
    const fw = W * 1.22;
    const fh = H * 1.22;
    const drawQuad = (clipFn: () => void, dx: number, dy: number) => {
      ctx.save();
      ctx.beginPath();
      clipFn();
      ctx.clip();
      ctx.translate(W / 2 + dx, H / 2 + dy);
      ctx.scale(zf, zf);
      ctx.drawImage(bank.frame, -fw / 2, -fh / 2, fw, fh);
      ctx.restore();
    };
    if (fin >= 1) {
      drawQuad(() => ctx.rect(0, 0, W, H), 0, 0);
    } else {
      const st = (k: number) => Math.floor(eout(clamp((fin - k * 0.18) / 0.46)) * 8) / 8;
      drawQuad(() => ctx.rect(0, 0, W, H * 0.5), 0, -(1 - st(0)) * H * 0.65);
      drawQuad(() => ctx.rect(0, H * 0.5, W, H * 0.5), 0, (1 - st(1)) * H * 0.65);
      drawQuad(
        () => {
          ctx.moveTo(0, 0);
          ctx.lineTo(W * 0.3, H * 0.5);
          ctx.lineTo(0, H);
        },
        -(1 - st(2)) * W * 0.48,
        0
      );
      drawQuad(
        () => {
          ctx.moveTo(W, 0);
          ctx.lineTo(W * 0.7, H * 0.5);
          ctx.lineTo(W, H);
        },
        (1 - st(3)) * W * 0.48,
        0
      );
    }
  }

  drawPetals(ctx, bank, W, H, sc, u + 10, 8, 5, 0.7);
  return zW;
}

interface MeadowStickerSpec {
  t: number;
  kind:
    | "cloudSt"
    | "sheep"
    | "rainbow"
    | "earth"
    | "balloon"
    | "moon"
    | "daisy"
    | "cosmos"
    | "bfly";
  idx?: number;
  x: number;
  y: number;
  s: number;
  d: number;
}

const MEADOW_ITEMS: MeadowStickerSpec[] = [
  { t: 0.0, kind: "cloudSt", idx: 0, x: 0.7, y: 0.23, s: 1.05, d: 0.3 },
  { t: 0.5, kind: "sheep", idx: 0, x: 0.22, y: 0.72, s: 1.05, d: 0.8 },
  { t: 1.0, kind: "rainbow", x: 0.78, y: 0.52, s: 1.0, d: 0.5 },
  { t: 1.5, kind: "earth", x: 0.14, y: 0.22, s: 0.82, d: 0.2 },
  { t: 2.5, kind: "balloon", idx: 1, x: 0.86, y: 0.28, s: 0.88, d: 0.35 },
  { t: 3.0, kind: "sheep", idx: 2, x: 0.78, y: 0.8, s: 0.96, d: 0.9 },
  { t: 3.0, kind: "moon", x: 0.4, y: 0.14, s: 0.95, d: 0.2 },
  { t: 3.5, kind: "daisy", x: 0.1, y: 0.86, s: 1.0, d: 1.1 },
  { t: 3.5, kind: "cosmos", x: 0.92, y: 0.88, s: 0.95, d: 1.1 },
  { t: 4.0, kind: "bfly", idx: 0, x: 0.36, y: 0.3, s: 0.85, d: 0.7 },
  { t: 4.0, kind: "bfly", idx: 1, x: 0.64, y: 0.28, s: 0.75, d: 0.7 },
  { t: 4.0, kind: "sheep", idx: 3, x: 0.51, y: 0.83, s: 0.8, d: 0.9 },
];

function drawShotB(
  ctx: CanvasRenderingContext2D,
  bank: CollageAssetBank,
  D: KiroDoodler,
  W: number,
  H: number,
  sc: number,
  v: number,
  audio: KiroAudioFrame,
  stopFps: number,
  doodleDensity: number
): number {
  const pan = v * 32 * sc;
  drawSkyGradient(ctx, W, H, "#3a8ae6", "#7cc0f7", "#e3f4ff");
  drawSunGlow(ctx, W * 0.83, H * 0.15, 520 * sc, 0.9);
  putSprite(ctx, bank.clouds[3], W * 0.31 - pan * 0.2, H * 0.3, 1.5 * sc);
  putSprite(ctx, bank.clouds[5], W * 0.62 - pan * 0.25, H * 0.17, 1.0 * sc);
  ctx.drawImage(bank.hFar, -W * 0.1 - pan * 0.3, H * 0.44, W * 1.45, H * 0.48);

  const halo = clamp((v - 4.0) / 1.4);
  const blast = clamp((v - 5.5) / 0.5);
  const activeItems = MEADOW_ITEMS.filter((it) => v >= it.t);

  const resolveSprite = (it: MeadowStickerSpec): HTMLCanvasElement => {
    if (it.kind === "cloudSt") return bank.cloudSt[it.idx ?? 0];
    if (it.kind === "sheep") return bank.sheep[it.idx ?? 0];
    if (it.kind === "balloon") return bank.balloons[it.idx ?? 0];
    if (it.kind === "bfly") return bank.bfly[it.idx ?? 0];
    return bank[it.kind];
  };

  const drawItem = (it: MeadowStickerSpec, j: number) => {
    let x = it.x * W - pan * it.d;
    let y = it.y * H;
    let s = it.s * sc * popScale(v, it.t);
    let rot = 0;
    const [jx, jy, jr] = jit(j * 13 + 5, v, 3 * sc, stopFps);
    x += jx;
    y += jy;
    rot += jr * 5;
    if (halo > 0) {
      const a = (j / Math.max(1, activeItems.length)) * Math.PI * 2 + v * 1.4;
      const R = (340 + 55 * Math.sin(j * 2.1)) * sc;
      const hx = W / 2 + Math.cos(a) * R * 1.32;
      const hy = H * 0.44 + Math.sin(a) * R * 0.72;
      const e = eio(halo);
      x = lerp(x, hx, e);
      y = lerp(y, hy, e);
      s *= lerp(1, 0.56, e);
      rot += e * Math.sin(a) * 0.5;
    }
    if (blast > 0) {
      const k = 1 + ein(blast) * 3.8;
      x = W / 2 + (x - W / 2) * k;
      y = H * 0.44 + (y - H * 0.44) * k;
      s *= 1 + ein(blast) * 2.2;
    }
    putSprite(ctx, resolveSprite(it), x, y, s, rot);
  };

  activeItems.forEach((it, j) => {
    if (it.d < 0.55 && halo === 0) drawItem(it, j);
  });
  ctx.drawImage(bank.hMid, -W * 0.2 - pan * 0.55, H * 0.56, W * 1.45, H * 0.55);
  ctx.drawImage(bank.hNear, -W * 0.15 - pan * 0.8, H * 0.7, W * 1.45, H * 0.52);

  // Orbiting glass orbs cluster
  if (v >= 2.0) {
    bank.orbs.forEach((o, i) => {
      const a = (i / bank.orbs.length) * Math.PI * 2 + v * (0.65 + halo);
      const R = (360 + 100 * Math.sin(i * 1.7)) * sc;
      let x = W / 2 + Math.cos(a) * R * (1.1 + halo * 0.2);
      let y = H * 0.44 + Math.sin(a) * R * 0.55;
      const s = popScale(v, 2.0 + i * 0.04) * (1 + blast * 3.5) * sc * 1.3;
      if (blast > 0) {
        x = W / 2 + (x - W / 2) * (1 + ein(blast) * 3.8);
        y = H * 0.44 + (y - H * 0.44) * (1 + ein(blast) * 3.8);
      }
      putSprite(ctx, o, x, y, s);
    });
  }

  activeItems.forEach((it, j) => {
    if (!(it.d < 0.55 && halo === 0)) drawItem(it, j);
  });

  // Sticker title slam
  if (v >= 1.8) {
    const s = popScale(v, 1.8, 0.26) * (1 + audio.beatPulse * 0.06) * (1 + ein(blast) * 2.8);
    const [jx, jy, jr] = jit(3, v, 2.5 * sc, stopFps);
    drawIridescentTitle(
      ctx,
      audio.shortTag,
      W / 2 + jx,
      H * 0.44 + jy,
      195 * sc,
      0,
      -0.04 + jr * 3 + Math.sin(v * 2) * 0.02,
      s,
      { stickerBorder: true }
    );
  }

  ctx.drawImage(bank.bed, -W * 0.1 - pan * 1.1, H * 0.76, W * 1.45, H * 0.38);

  if (doodleDensity > 0.1) {
    D.setTarget(ctx);
    D.seed(sm(v, 8) + 31);
    if (v > 0.8) D.sun(W * 0.83, H * 0.17, 82 * sc * popScale(v, 0.8), v * 0.4);
    if (v > 2.4 && blast === 0) {
      D.text("HELLO SUNSHINE", W * 0.27, H * 0.91, 38 * sc, "#fff", -0.05);
      D.arrow(W * 0.43, H * 0.9, W * 0.4, H * 0.77);
    }
    if (v > 2.0 && blast === 0) {
      D.sparkle(W / 2 - 410 * sc, H * 0.31, 24 * sc);
      D.sparkle(W / 2 + 420 * sc, H * 0.35, 20 * sc);
      D.zig(W / 2 - 260 * sc, H * 0.6, 520 * sc);
    }
  }
  return blast;
}

function drawShotC(
  ctx: CanvasRenderingContext2D,
  snapCanvas: HTMLCanvasElement,
  snapCtx: CanvasRenderingContext2D,
  srcCanvas: HTMLCanvasElement,
  W: number,
  H: number,
  sc: number,
  w: number,
  audio: KiroAudioFrame,
  glitchContrast: number,
  snapB: HTMLCanvasElement | null
): void {
  const b = Math.floor(w / BEAT) % 4;
  const p = w - Math.floor(w / BEAT) * BEAT;

  const snapshotCurrent = () => {
    snapCtx.save();
    snapCtx.setTransform(1, 0, 0, 1, 0, 0);
    snapCtx.clearRect(0, 0, snapCanvas.width, snapCanvas.height);
    snapCtx.drawImage(srcCanvas, 0, 0, snapCanvas.width, snapCanvas.height);
    snapCtx.restore();
  };

  if (b === 0) {
    ctx.fillStyle = "#04060f";
    ctx.fillRect(0, 0, W, H);
    drawIridescentTitle(ctx, audio.shortTag, W / 2, H / 2, 220 * sc, -0.25 + p * 0.35, 0.04, 1.15);
    applyDuotone(ctx, W, H, "#2448ff", 0.85 * clamp(glitchContrast, 0.2, 1.2));
    snapshotCurrent();
    applyPixelDrag(
      ctx,
      snapCanvas,
      W,
      H,
      lerp(0.95, 0.35, eout(p / BEAT)) * glitchContrast,
      11 + sm(w, 24),
      {
        th: 0.42,
        spread: W * 0.38,
      }
    );
  } else if (b === 1) {
    ctx.fillStyle = "#eceef3";
    ctx.fillRect(0, 0, W, H);
    for (let i = 6; i >= 0; i--) {
      drawIridescentTitle(
        ctx,
        audio.shortTag,
        W / 2 - (i * 54 + p * 120) * sc,
        H / 2,
        210 * sc,
        -0.1,
        0,
        1.08,
        { silhouette: i % 2 === 0, alpha: i === 0 ? 1 : 0.16 + (6 - i) * 0.05 }
      );
    }
    applyDuotone(ctx, W, H, "#1430e0", 0.55 * clamp(glitchContrast, 0.2, 1.2));
    snapshotCurrent();
    applySliceShift(ctx, snapCanvas, W, H, 120 * glitchContrast, 7 + sm(w, 24), 10);
  } else if (b === 2) {
    // Exact baifu-collage-vj/scene.js line 300: slice real cached Shot B across 16 collage tiles
    ctx.fillStyle = "#efece4";
    ctx.fillRect(0, 0, W, H);
    const r = createRng(500 + sm(w, 12));
    const scaleX = snapB ? snapB.width / Math.max(1, W) : 1;
    const scaleY = snapB ? snapB.height / Math.max(1, H) : 1;
    for (let i = 0; i < 16; i++) {
      const tw = (160 + r() * 420) * sc;
      const th = (120 + r() * 300) * sc;
      const x = r() * Math.max(1, W - tw);
      const y = r() * Math.max(1, H - th);
      const sx = r() * Math.max(1, W - tw);
      const sy = r() * Math.max(1, H - th);
      if (snapB) {
        ctx.drawImage(
          snapB,
          sx * scaleX,
          sy * scaleY,
          Math.max(1, tw * scaleX),
          Math.max(1, th * scaleY),
          x,
          y,
          tw,
          th
        );
      } else {
        ctx.fillStyle = i % 3 === 0 ? "#2448ff" : i % 3 === 1 ? "#0b1236" : "#80b8ff";
        ctx.fillRect(x, y, tw, th);
      }
      if (r() < 0.3) {
        ctx.fillStyle = "#05070f";
        ctx.fillRect(x + tw * 0.6, y - 20 * sc, tw * 0.3, th * 0.6);
      }
    }
    applyDuotone(ctx, W, H, "#1d3cff", 0.9 * clamp(glitchContrast, 0.2, 1.2));
    drawIridescentTitle(ctx, audio.shortTag, W / 2, H / 2, 210 * sc, 0.2, 0, 1.05 + p * 0.22);
  } else {
    ctx.fillStyle = "#04060f";
    ctx.fillRect(0, 0, W, H);
    drawIridescentTitle(ctx, audio.shortTag, W / 2, H * 0.45, 210 * sc, 0.3 - p * 0.4, 0, 1.1);
    applyDuotone(ctx, W, H, "#3a5cff", 0.7 * clamp(glitchContrast, 0.2, 1.2));
    snapshotCurrent();
    applyVerticalDrag(
      ctx,
      snapCanvas,
      W,
      H,
      eout(p / BEAT) * 1.25 * glitchContrast,
      77,
      W * 0.16,
      W * 0.84,
      H * 0.5
    );
    snapshotCurrent();
    applyPixelDrag(ctx, snapCanvas, W, H, 0.24 * glitchContrast, 99 + sm(w, 24), { th: 0.62 });
  }
}

function drawShotD(
  ctx: CanvasRenderingContext2D,
  bank: CollageAssetBank,
  D: KiroDoodler,
  W: number,
  H: number,
  sc: number,
  d: number,
  audio: KiroAudioFrame,
  snapA: HTMLCanvasElement | null
): void {
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, W, H);
  const X0 = W * 0.11;
  const SW = W - X0 * 2;
  const GAP = 10 * sc;
  const SH = (H - GAP * 3) / 4;
  const squeeze = eio(clamp((d - 3.55) / 0.45));
  const align = d >= 3 ? eout(clamp((d - 3) / 0.45)) : -1;
  const swap = d >= 2 ? 1 : 0;
  const order = swap ? [2, 0, 3, 1] : [0, 1, 2, 3];

  for (let i = 0; i < 4; i++) {
    const enter = expo(clamp((d - i * BEAT) / 0.32));
    if (enter <= 0) continue;
    const side = i % 2 ? 1 : -1;
    const off = (1 - enter) * SW * 1.05 * side;
    const cy = i * (SH + GAP) + SH / 2;
    const hh = SH * (1 - squeeze);
    const y = cy - hh / 2;

    ctx.save();
    ctx.beginPath();
    ctx.rect(X0 + off, y, SW, Math.max(1, hh));
    ctx.clip();
    ctx.translate(off, 0);

    if (align >= 0 && snapA) {
      // Unify all 4 horizontal strips into a single aligned Shot A frame before hairline squeeze
      const ox = (1 - align) * (i % 2 ? 1 : -1) * (170 + i * 55) * sc;
      ctx.translate(ox, 0);
      ctx.drawImage(snapA, 0, 0, W, H);
      ctx.restore();
      continue;
    }

    const k = order[i];
    const sy = i * (SH + GAP);
    if (k === 0) {
      drawWaterCausticsBand(ctx, X0, sy, SW, SH, d + 3);
      D.setTarget(ctx);
      D.seed(sm(d, 8) + 50);
      ctx.save();
      ctx.translate(X0, sy);
      D.rain(SW, SH, 65, d);
      ctx.restore();
      D.text("WISH WE COULD STAY", X0 + SW / 2, sy + SH * 0.36, 42 * sc);
      D.text("'TIL THE SUN GOES DOWN", X0 + SW / 2, sy + SH * 0.72, 34 * sc);
    } else if (k === 1) {
      ctx.drawImage(bank.bed, -200 * sc - d * 80 * sc, sy - 60 * sc, W * 1.5, SH * 1.65);
      drawSunGlow(ctx, X0 + SW * 0.8, sy + 10, 340 * sc, 0.8);
      D.setTarget(ctx);
      D.seed(sm(d, 8) + 70);
      D.sparkle(X0 + SW * 0.2, sy + SH * 0.35, 22 * sc);
      D.sparkle(X0 + SW * 0.65, sy + SH * 0.55, 16 * sc);
    } else if (k === 2) {
      const lg = ctx.createLinearGradient(X0, 0, X0 + SW, 0);
      lg.addColorStop(0, "#b9c8ff");
      lg.addColorStop(0.5, "#e9ddff");
      lg.addColorStop(1, "#ffd9c4");
      ctx.fillStyle = lg;
      ctx.fillRect(X0, sy, SW, SH);
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.92)";
      ctx.lineWidth = 5 * sc;
      for (const cx of [X0 + 115 * sc, X0 + SW - 115 * sc]) {
        ctx.beginPath();
        ctx.arc(cx, sy + SH / 2, 54 * sc, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - 75 * sc, sy + SH / 2 + 38 * sc);
        ctx.lineTo(cx + 75 * sc, sy + SH / 2 - 38 * sc);
        ctx.stroke();
      }
      ctx.fillStyle = "#ffffff";
      ctx.font = fontCJK(900, 68 * sc);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ["晴", "空", "漫", "游"].forEach((ch, ci) =>
        ctx.fillText(ch, X0 + SW * (0.22 + ci * 0.19), sy + SH / 2)
      );
      ctx.restore();
      drawIridescentTitle(
        ctx,
        audio.shortTag,
        X0 + SW / 2,
        sy + SH / 2,
        108 * sc,
        d * 1.6,
        0,
        0.85
      );
    } else {
      drawPsychedelicSpiralBand(ctx, X0, sy, SW, SH, d * 1.4);
      const bl = Math.max(0, 1 - Math.abs(((d * 1.7) % 1.6) - 0.1) * 9);
      D.setTarget(ctx);
      D.seed(sm(d, 8) + 90);
      D.eye(X0 + SW * 0.33, sy + SH / 2, 105 * sc, bl, "#fff", 5.5 * sc);
      D.eye(X0 + SW * 0.67, sy + SH / 2, 105 * sc, bl, "#fff", 5.5 * sc);
    }
    ctx.restore();
  }

  // Vertical side monospace labels
  const sideTag = audio.shortTag.slice(0, 5).toUpperCase().split("").join("-");
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.font = fontMono(26 * sc, 700);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < 4; i++) {
    const cy = i * (SH + GAP) + SH / 2;
    for (const [sx, lab] of [
      [X0 * 0.5, sideTag],
      [W - X0 * 0.5, i === 2 ? "SUNNY-LOOP" : sideTag],
    ] as [number, string][]) {
      ctx.save();
      ctx.translate(sx, cy);
      ctx.rotate(-Math.PI / 2);
      ctx.globalAlpha = d > i * BEAT ? 1 : 0.25;
      ctx.fillText(lab, 0, 0);
      ctx.restore();
    }
  }
  ctx.restore();
}

const SPACE_SHEEP: [number, number, number][] = [
  [0.16, 1.06, 0.66],
  [0.32, 1.22, 0.56],
  [0.46, 1.0, 0.5],
  [0.6, 1.16, 0.6],
  [0.76, 1.04, 0.54],
  [0.88, 1.2, 0.48],
  [0.24, 0.9, 0.44],
];

function drawShotE(
  ctx: CanvasRenderingContext2D,
  bank: CollageAssetBank,
  D: KiroDoodler,
  W: number,
  H: number,
  sc: number,
  e: number,
  audio: KiroAudioFrame,
  stopFps: number
): void {
  const tilt = eio(e / 4) * H * 0.42;
  ctx.save();
  ctx.translate(0, tilt - H * 0.46);
  ctx.drawImage(bank.stars, -W * 0.1, -H * 0.35, W * 1.25, H * 1.55);

  putSprite(ctx, bank.earth, W * 0.81, H * 0.83 - e * 24 * sc, 1.35 * sc, e * 0.03);
  putSprite(ctx, bank.moon, W * 0.16, H * 0.28, 0.95 * sc);

  // Cloud + animated snipping white doodle scissors
  putSprite(ctx, bank.cloudSt[1], W * 0.27, H * 0.3, 1.15 * sc, -0.05);
  D.setTarget(ctx);
  D.seed(sm(e, 8) + 120);
  const so = Math.abs(Math.sin(e * 9));
  D.scissors(W * 0.36 + e * 35 * sc, H * 0.35, 58 * sc, so, 0.2);
  D.line(
    [
      [W * 0.2, H * 0.37],
      [W * 0.36 + e * 35 * sc, H * 0.35],
    ],
    3 * sc,
    "#fff",
    2
  );

  // Valley floor + turquoise pool + grazing sheep
  ctx.drawImage(bank.hFar, -W * 0.15, H * 1.18, W * 1.45, H * 0.48);
  ctx.drawImage(bank.hMid, -W * 0.25, H * 1.26, W * 1.45, H * 0.55);
  putSprite(ctx, bank.pool, W * 0.4, H * 1.44, 1.35 * sc);
  putSprite(ctx, bank.sheep[3], W * 0.62, H * 1.41, 0.72 * sc);
  putSprite(ctx, bank.sheep[1], W * 0.21, H * 1.46, 0.76 * sc);
  ctx.drawImage(bank.hNear, -W * 0.1, H * 1.4, W * 1.45, H * 0.52);

  // 7 stop-motion sheep floating into space
  SPACE_SHEEP.forEach(([fx, fy, s], i) => {
    const ee = sm(e + i * 0.3, 8) / 8;
    const [jx, jy, jr] = jit(i + 400, e, 2 * sc, stopFps);
    putSprite(
      ctx,
      bank.sheep[i % bank.sheep.length],
      fx * W + jx + Math.sin(ee + i) * 26 * sc,
      fy * H - ee * (95 + i * 22) * sc + jy,
      s * sc,
      Math.sin(ee * 2 + i) * 0.3 + jr * 4
    );
  });
  ctx.restore();

  drawIridescentTitle(
    ctx,
    audio.shortTag,
    W / 2,
    H * 0.44 + Math.sin(e * 1.3) * 14 * sc,
    180 * sc,
    lerp(-0.55, 0.55, eio(e / 4)),
    0.04,
    0.96 + audio.beatPulse * 0.05
  );

  D.setTarget(ctx);
  D.seed(sm(e, 8) + 140);
  for (let i = 0; i < 5; i++) {
    if (e > i * 0.5) {
      const sx = W * (0.1 + hash2(i, 1) * 0.8);
      const sy = H * (0.08 + hash2(i, 2) * 0.28);
      D.sparkle(sx, sy, (14 + 14 * audio.beatPulse) * sc);
    }
  }
  D.text("COUNTING SHEEP IN SPACE", W * 0.72, H * 0.92, 32 * sc, "#fff", -0.03);
}

const MOSAIC_RECTS: [number, number, number, number][] = [
  [0.06, 0.08, 0.27, 0.28],
  [0.32, 0.05, 0.2, 0.39],
  [0.5, 0.13, 0.29, 0.24],
  [0.77, 0.07, 0.17, 0.33],
  [0.08, 0.39, 0.22, 0.3],
  [0.29, 0.43, 0.31, 0.26],
  [0.59, 0.35, 0.23, 0.28],
  [0.79, 0.43, 0.16, 0.35],
  [0.12, 0.7, 0.27, 0.22],
  [0.38, 0.67, 0.22, 0.28],
  [0.61, 0.65, 0.2, 0.25],
  [0.78, 0.76, 0.16, 0.18],
];

function drawShotF(
  ctx: CanvasRenderingContext2D,
  bank: CollageAssetBank,
  D: KiroDoodler,
  W: number,
  H: number,
  sc: number,
  f: number,
  audio: KiroAudioFrame,
  stopFps: number,
  activeSnap: HTMLCanvasElement | null
): void {
  // Scrapbook cream paper background + tiled paper-grain overlay (scene.js line 383)
  ctx.fillStyle = "#efebe1";
  ctx.fillRect(0, 0, W, H);
  if (bank.paper) {
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.globalCompositeOperation = "multiply";
    const pw = Math.max(64, bank.paper.width);
    const ph = Math.max(64, bank.paper.height);
    for (let px = 0; px < W; px += pw) {
      for (let py = 0; py < H; py += ph) {
        ctx.drawImage(bank.paper, px, py, pw, ph);
      }
    }
    ctx.restore();
  }

  const b = Math.floor(f / BEAT) % 4;
  const al = b === 3 ? eout(clamp((f - 1.5) / 0.3)) : 0;
  const fr = sm(f, stopFps);

  MOSAIC_RECTS.forEach(([rx, ry, rw, rh], i) => {
    const x = rx * W;
    const y = ry * H;
    const w = rw * W;
    const h = rh * H;
    const jx = (hash2(i, fr) - 0.5) * 10 * sc;
    const jy = (hash2(i + 9, fr) - 0.5) * 10 * sc;
    // Exact shuffled source offsets on beats 0..2, aligning smoothly into Shot G on beat 3
    const ox =
      b === 3 ? (1 - al) * (hash2(i, 3) - 0.5) * 260 * sc : (hash2(i, b + 7) - 0.5) * 160 * sc;
    const oy =
      b === 3 ? (1 - al) * (hash2(i, 4) - 0.5) * 160 * sc : (hash2(i, b + 3) - 0.5) * 120 * sc;
    const pop = popScale(f, (i % 6) * 0.04, 0.2);

    ctx.save();
    ctx.translate(x + w / 2 + jx, y + h / 2 + jy);
    ctx.scale(pop, pop);
    ctx.translate(-w / 2, -h / 2);

    // White scrapbook border + fast paper backing offset shadow
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(-2 * sc, 2 * sc, w + 10 * sc, h + 10 * sc);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-5 * sc, -5 * sc, w + 10 * sc, h + 10 * sc);

    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();

    // Slice real cached shot snapshots (Shot E -> Shot B -> Shot A -> Shot G base)
    if (activeSnap) {
      ctx.drawImage(activeSnap, -(x + ox), -(y + oy), W, H);
    } else if (b === 0) {
      ctx.drawImage(bank.stars, -(x + ox) * 0.4, -(y + oy) * 0.4, W, H);
      if (i % 3 === 0) putSprite(ctx, bank.sheep[i % bank.sheep.length], w / 2, h / 2, 0.55 * sc);
    } else {
      drawSkyGradient(ctx, w, h, "#3a8ae6", "#7cc0f7", "#e3f4ff");
      ctx.drawImage(bank.bed, -(x + ox) * 0.6, h * 0.45, W, H * 0.5);
    }

    if (b < 3 && hash2(i, b) < 0.3) {
      applyDuotone(ctx, w, h, "#2040ff", 0.9);
    }
    ctx.restore();
  });

  // Beat 3 bridge into Shot G: tile-clipped iridescent hero title aligning into place (scene.js line 398)
  if (b === 3) {
    MOSAIC_RECTS.forEach(([rx, ry, rw, rh], i) => {
      const x = rx * W;
      const y = ry * H;
      const w = rw * W;
      const h = rh * H;
      const jx = (hash2(i, fr) - 0.5) * 10 * sc;
      const jy = (hash2(i + 9, fr) - 0.5) * 10 * sc;
      const ox = (1 - al) * (hash2(i, 3) - 0.5) * 260 * sc;
      const oy = (1 - al) * (hash2(i, 4) - 0.5) * 160 * sc;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + jx, y + jy, w, h);
      ctx.clip();
      drawIridescentTitle(ctx, audio.shortTag, W / 2 + ox, H * 0.45 + oy, 220 * sc, 0.1, 0, 1.08);
      ctx.restore();
    });
  }

  D.setTarget(ctx);
  D.seed(sm(f, 8) + 300);
  D.text("cut · paste · repeat", W * 0.78, H * 0.94, 28 * sc, "#1a1a1a", -0.04);
}

function drawShotGbase(
  ctx: CanvasRenderingContext2D,
  bank: CollageAssetBank,
  W: number,
  H: number,
  sc: number,
  h: number
): void {
  const pan = h * 22 * sc;
  drawSkyGradient(ctx, W, H, "#3584e4", "#78bdf6", "#e8f6ff");
  drawSunGlow(ctx, W * 0.17, H * 0.11, 580 * sc, 1);
  drawSunRays(ctx, W * 0.17, H * 0.11, h, Math.max(W, H) * 1.4, 0.08);

  putSprite(ctx, bank.clouds[2], W * 0.78 - pan * 0.3, H * 0.2, 1.55 * sc);
  putSprite(ctx, bank.clouds[4], W * 0.42 - pan * 0.2, H * 0.12, 1.05 * sc, 0, 0.95);
  putSprite(ctx, bank.clouds[5], W * 0.08 - pan * 0.25, H * 0.35, 1.2 * sc);

  ctx.drawImage(bank.hFar, -W * 0.08 - pan * 0.3, H * 0.48, W * 1.45, H * 0.48);
  ctx.drawImage(bank.hMid, -W * 0.18 - pan * 0.55, H * 0.6, W * 1.45, H * 0.55);
}

function drawShotG(
  ctx: CanvasRenderingContext2D,
  bank: CollageAssetBank,
  D: KiroDoodler,
  W: number,
  H: number,
  sc: number,
  h: number,
  audio: KiroAudioFrame,
  stopFps: number,
  doodleDensity: number
): void {
  const pan = h * 22 * sc;
  drawShotGbase(ctx, bank, W, H, sc, h);

  drawLogoShadow(ctx, W / 2, H * 0.74, 460 * sc, 0.3);
  drawIridescentTitle(
    ctx,
    audio.shortTag,
    W / 2,
    H * 0.45 + Math.sin(h * 1.2) * 12 * sc,
    225 * sc,
    lerp(-0.38, 0.38, eio(h / 4.5)),
    0,
    1.12 * (1 + audio.beatPulse * 0.05)
  );

  ctx.drawImage(bank.bed, -W * 0.12 - pan * 0.9, H * 0.7, W * 1.45, H * 0.38);
  ctx.drawImage(bank.bedFront, -W * 0.2 - pan * 1.4, H * 0.72, W * 1.65, H * 0.52);

  // Flapping butterflies
  for (let i = 0; i < 2; i++) {
    const bx = W * (0.2 + i * 0.6) + Math.sin(h * 1.1 + i) * 65 * sc;
    const by = H * (0.3 + i * 0.06) + Math.sin(h * 2.3 + i) * 42 * sc;
    const flap = 0.55 + 0.45 * Math.abs(Math.sin(sm(h, stopFps) * 1.3 + i));
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(flap, 1);
    putSprite(ctx, bank.bfly[i + 1], 0, 0, 0.78 * sc, Math.sin(h + i) * 0.2);
    ctx.restore();
  }

  if (doodleDensity > 0.1) {
    D.setTarget(ctx);
    D.seed(sm(h, 8) + 600);
    if (h > 0.4) D.loop(W / 2, H * 0.44, 520 * sc, 195 * sc, 5 * sc);
    if (h > 0.8) {
      D.sparkle(W * 0.2, H * 0.52, 26 * sc);
      D.sparkle(W * 0.81, H * 0.28, 22 * sc);
      D.star(W * 0.86, H * 0.59, 26 * sc);
    }
    if (h > 1.2) D.text("SUNNY DAYS ONLY", W * 0.74, H * 0.92, 40 * sc, "#fff", -0.05);
    if (h > 1.6) D.arrow(W * 0.67, H * 0.89, W * 0.65, H * 0.72);
  }
  drawPetals(ctx, bank, W, H, sc, h, 7, 21, 0.82);
}

// ---------- Main Exported Effect ----------

let collageStage: HTMLCanvasElement | null = null;
let collageSnap: HTMLCanvasElement | null = null;
let tearBufferA: HTMLCanvasElement | null = null;
let tearBufferG: HTMLCanvasElement | null = null;

interface CachedShotSnaps {
  key: string;
  a: HTMLCanvasElement | null;
  b: HTMLCanvasElement | null;
  e: HTMLCanvasElement | null;
  gBase: HTMLCanvasElement | null;
}
let cachedShotSnaps: CachedShotSnaps = { key: "", a: null, b: null, e: null, gBase: null };

function ensureShotSnap(
  kind: "a" | "b" | "e" | "gBase",
  bank: CollageAssetBank,
  W: number,
  H: number,
  sc: number,
  audio: KiroAudioFrame,
  stopFps: number,
  doodleDensity: number
): HTMLCanvasElement | null {
  const key = `${Math.round(W)}x${Math.round(H)}:${audio.shortTag}:v${getCollageBakeVersion()}`;
  if (cachedShotSnaps.key !== key) {
    cachedShotSnaps = { key, a: null, b: null, e: null, gBase: null };
  }
  if (cachedShotSnaps[kind]) return cachedShotSnaps[kind];

  const sw = Math.max(320, Math.round(W * 0.75));
  const sh = Math.max(180, Math.round(H * 0.75));
  const off = ensureOffscreen(null, sw, sh);
  if (!off) return null;
  const rx = sw / W;
  const ry = sh / H;
  off.ctx.setTransform(rx, 0, 0, ry, 0, 0);
  const d2 = createDoodler(off.ctx);
  if (kind === "a") {
    drawShotA(off.ctx, bank, d2, W, H, sc, 2.5, audio, doodleDensity);
  } else if (kind === "b") {
    drawShotB(off.ctx, bank, d2, W, H, sc, 3.4, audio, stopFps, doodleDensity);
  } else if (kind === "e") {
    drawShotE(off.ctx, bank, d2, W, H, sc, 3.2, audio, stopFps);
  } else {
    drawShotGbase(off.ctx, bank, W, H, sc, 0);
  }
  cachedShotSnaps[kind] = off.canvas;
  return off.canvas;
}

export function drawKiroSunnyCollage(effectCtx: EffectContext): void {
  const { ctx, width: W, height: H, params } = effectCtx;
  if (W <= 0 || H <= 0) return;

  const sceneMode = Math.round(params?.sceneMode ?? 0);
  const stopFps = Math.round(params?.stopMotionFps ?? 12);
  const glitchContrast = clamp(Number(params?.glitchContrast ?? 1.0), 0, 2);
  const doodleDensity = clamp(Number(params?.doodleDensity ?? 1.0), 0, 1.5);
  const warmBloom = clamp(Number(params?.warmBloom ?? 1.0), 0, 2);

  const audio = analyzeKiroAudio(effectCtx, 120);
  const bank = getCollageAssetBank();
  const sc = clamp(Math.min(W / 1920, H / 1080), 0.45, 1.3);

  // Fallback for headless test environments where canvas baking isn't available
  if (!bank) {
    drawSkyGradient(ctx, W, H, "#3a8ae6", "#7cc0f7", "#e3f4ff");
    drawIridescentTitle(ctx, audio.shortTag, W / 2, H / 2, 180 * sc, Math.sin(audio.t), 0, 1);
    return;
  }

  const off = ensureHiDpiOffscreen(collageStage, W, H, ctx);
  const snapOff = ensureHiDpiOffscreen(collageSnap, W, H, ctx);
  const g = off ? off.ctx : ctx;
  if (off) {
    collageStage = off.canvas;
  }
  if (snapOff) collageSnap = snapOff.canvas;

  const D = createDoodler(g);

  // Map 30s seamless VJ timeline or user-locked shot
  let T = ((audio.musicTime % LOOP_DUR) + LOOP_DUR) % LOOP_DUR;
  if (sceneMode >= 1 && sceneMode <= 8) {
    const ranges: [number, number][] = [
      [0, 4],
      [4, 10],
      [10, 12],
      [12, 16],
      [16, 20],
      [20, 22],
      [22, 26],
      [26, 28],
    ];
    const [a, b] = ranges[sceneMode - 1];
    T = a + (audio.t % Math.max(0.5, b - a));
  }

  let chroma = 1.2;
  let zoomBlur = 0;
  let flash = 0;

  if (T >= 28 || T < 4) {
    // Shot A: Foliage Frame Window (crosses loop seam cleanly!)
    const u = T >= 28 ? T - 28 : T + 2;
    const zW = drawShotA(g, bank, D, W, H, sc, u, audio, doodleDensity);
    zoomBlur = zW * 0.35;
    chroma += zW * 8 + audio.beatPulse * 1.4;
    flash = Math.max(0, (u - 5.8) / 0.2) * 0.7;
  } else if (T < 10) {
    // Shot B: Meadow Sticker Collage + Halo Blast
    const v = T - 4;
    const blast = drawShotB(g, bank, D, W, H, sc, v, audio, stopFps, doodleDensity);
    zoomBlur = blast * 0.48;
    chroma += blast * 10 + audio.beatPulse * 2;
    flash = Math.max(0, (v - 5.85) / 0.15) * 0.78;
  } else if (T < 12) {
    // Shot C: 4-Beat Cold Klein-Blue Glitch Break (beat 2 slices real cached Shot B)
    const w = T - 10;
    const beatC = Math.floor(w / BEAT) % 4;
    const snapB =
      beatC === 2 ? ensureShotSnap("b", bank, W, H, sc, audio, stopFps, doodleDensity) : null;
    if (off && snapOff) {
      drawShotC(
        g,
        snapOff.canvas,
        snapOff.ctx,
        off.canvas,
        W,
        H,
        sc,
        w,
        audio,
        glitchContrast,
        snapB
      );
    } else {
      g.fillStyle = "#08123a";
      g.fillRect(0, 0, W, H);
      drawIridescentTitle(g, audio.shortTag, W / 2, H / 2, 210 * sc, 0.2, 0, 1.1);
    }
    chroma = 4 + audio.beatPulse * 10 * glitchContrast;
    flash = audio.beatPulse * 0.42;
  } else if (T < 16) {
    // Shot D: 4 Horizontal Split Strips -> Unified Alignment -> Hairline Squeeze
    const d = T - 12;
    const snapA =
      d >= 3 ? ensureShotSnap("a", bank, W, H, sc, audio, stopFps, doodleDensity) : null;
    drawShotD(g, bank, D, W, H, sc, d, audio, snapA);
    chroma = 1.6 + audio.beatPulse * 3.8;
  } else if (T < 20) {
    // Shot E: Counting Sheep in Space
    const e = T - 16;
    drawShotE(g, bank, D, W, H, sc, e, audio, stopFps);
    chroma = 1.4 + audio.beatPulse * 2.5;
  } else if (T < 22) {
    // Shot F: Scrapbook 12-Tile Mosaic (lazily caches only the beat's active snapshot: E / B / A / G-base)
    const f = T - 20;
    const beatF = Math.floor(f / BEAT) % 4;
    const snapKind = beatF === 0 ? "e" : beatF === 1 ? "b" : beatF === 2 ? "a" : "gBase";
    const activeSnap = ensureShotSnap(snapKind, bank, W, H, sc, audio, stopFps, doodleDensity);
    drawShotF(g, bank, D, W, H, sc, f, audio, stopFps, activeSnap);
    chroma = 1.6 + audio.beatPulse * 5.5;
    flash = Math.max(0, (f - 1.85) / 0.15) * 0.75;
  } else if (T < 26) {
    // Shot G: Hero Sunny Meadow + 0.25s Cold Klein-Blue Bar-Hit Sweeps
    const h = T - 22;
    drawShotG(g, bank, D, W, H, sc, h, audio, stopFps, doodleDensity);
    chroma = 1.3 + audio.beatPulse * 2.0;
    if (glitchContrast > 0.1 && off && snapOff) {
      for (const tb of [1.0, 3.0]) {
        const p = h - tb;
        if (p >= 0 && p < 0.28) {
          applyDuotone(g, W, H, "#2850ff", 0.75 * (1 - p / 0.28) * clamp(glitchContrast));
          snapOff.ctx.save();
          snapOff.ctx.setTransform(1, 0, 0, 1, 0, 0);
          snapOff.ctx.drawImage(off.canvas, 0, 0, snapOff.canvas.width, snapOff.canvas.height);
          snapOff.ctx.restore();
          applyPixelDrag(
            g,
            snapOff.canvas,
            W,
            H,
            0.58 * (1 - p / 0.28) * glitchContrast,
            300 + sm(h, 24),
            {
              th: 0.46,
              spread: W * 0.62,
            }
          );
          chroma += 7 * glitchContrast;
        }
      }
      const pMid = h - 2.0;
      if (pMid >= 0 && pMid < 0.24) {
        snapOff.ctx.save();
        snapOff.ctx.setTransform(1, 0, 0, 1, 0, 0);
        snapOff.ctx.drawImage(off.canvas, 0, 0, snapOff.canvas.width, snapOff.canvas.height);
        snapOff.ctx.restore();
        applySliceShift(
          g,
          snapOff.canvas,
          W,
          H,
          200 * (1 - pMid / 0.24) * glitchContrast,
          40 + sm(h, 24),
          14
        );
        chroma += 6 * glitchContrast;
      }
    }
  } else {
    // Shot H: Torn Paper Strip Transition -> 4-Quadrant Stop-Motion Foliage Frame Slam
    const k = T - 26;
    if (k < 1) {
      const bufA = ensureHiDpiOffscreen(tearBufferA, W, H, ctx);
      const bufG = ensureHiDpiOffscreen(tearBufferG, W, H, ctx);
      if (bufA && bufG) {
        tearBufferA = bufA.canvas;
        tearBufferG = bufG.canvas;
        drawShotA(bufA.ctx, bank, createDoodler(bufA.ctx), W, H, sc, k - 2, audio, doodleDensity, {
          frameIn: 0,
          drop: 0,
        });
        drawShotG(
          bufG.ctx,
          bank,
          createDoodler(bufG.ctx),
          W,
          H,
          sc,
          4 + k,
          audio,
          stopFps,
          doodleDensity
        );
        g.drawImage(bufA.canvas, 0, 0, W, H);
        const N = 8;
        const sw = W / N;
        const srcSw = bufG.canvas.width / N;
        const srcH = bufG.canvas.height;
        for (let i = 0; i < N; i++) {
          const p = ein(clamp((k - i * 0.05) / 0.7));
          const dy = (i % 2 ? -1 : 1) * p * (H * 1.28);
          const rot = (i % 2 ? 1 : -1) * p * 0.24;
          g.save();
          g.translate(i * sw + sw / 2, H / 2 + dy);
          g.rotate(rot);
          g.fillStyle = "rgba(0,0,0,0.24)";
          g.fillRect(-sw / 2 - 2 * sc, -H / 2 + 2 * sc, sw + 10 * sc, H + 10 * sc);
          g.fillStyle = "#fbfaf4";
          g.fillRect(-sw / 2 - 5 * sc, -H / 2 - 5 * sc, sw + 10 * sc, H + 10 * sc);
          g.drawImage(bufG.canvas, i * srcSw, 0, srcSw, srcH, -sw / 2, -H / 2, sw, H);
          g.restore();
        }
      }
      chroma = 2 + audio.beatPulse * 4;
    } else {
      const fin = k - 1;
      const drop = eout(clamp((k - 1.25) / 0.6));
      drawShotA(g, bank, D, W, H, sc, k - 2, audio, doodleDensity, {
        frameIn: fin,
        drop: drop >= 1 ? 1 : drop,
      });
      chroma = 1.6 + audio.beatPulse * 3.5;
    }
  }

  // Restrained Sunny HUD (hidden during Shot D strips; respects top UI safe zone)
  if (!(T >= 12 && T < 16)) {
    const topY = getKiroHudTopInset(H, sc, 26);
    g.save();
    g.font = fontMono(16 * sc, 600);
    g.fillStyle = "rgba(255,255,255,0.78)";
    g.textBaseline = "top";
    g.textAlign = "left";
    g.fillText(`${audio.shortTag.toUpperCase()} ✿ SUNNY LOOP`, 32 * sc, topY);
    g.textAlign = "right";
    g.fillText(
      `${Math.round(audio.bpm)} BPM // ${String(Math.floor(T / 2) + 1).padStart(2, "0")}/15`,
      W - 32 * sc,
      topY
    );
    g.restore();
  }

  if (off) {
    applyKiroPostFX(ctx, off.canvas, W, H, {
      chromaPx: chroma,
      zoomBlur,
      flash,
      bloomAlpha: 0.14 * warmBloom,
      grain: 0.05,
      vignette: 0.3,
      frameIdx: Math.floor(audio.t * 60),
    });
  }
}

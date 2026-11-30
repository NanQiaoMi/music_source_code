/**
 * Arknights / Hypergryph Graphic Primitives (G1–G9), 2.5D Pinhole Projection,
 * 3D Wireframe Originium Octahedron (`proj3D`), Pre-Baked 45° Halftone Tile,
 * and Multi-Octave Zero-Moiré Blueprint Grid.
 */

import type { ArkAudioFrame } from "./arknightsAudio";
import {
  type ArkArtStyleSpec,
  type ArkMaterialTextureKind,
  type ArkPalette,
  buildArkFont,
  clamp,
  hash2D,
  hexToRgba,
  smoothstep,
} from "./arknightsTheme";

/** Focal length of the 2.5D pinhole camera (world units). */
export const ARK_FOCAL_LENGTH = 900;
/** Minimum camera-to-plane distance before near-plane clipping triggers. */
export const ARK_NEAR_CLIP_DIST = 90;

export interface PlaneProjection {
  /** Effective scale multiplier for a plane at depth `zLayer` (positive = farther, negative = nearer). */
  scale: number;
  /** Distance from camera Zc to the plane (`zLayer - Zc`). */
  depth: number;
  /** Smooth fade factor near the clip plane [0..1] to avoid sudden pop-out. */
  clipAlpha: number;
}

/**
 * Exact 2.5D pinhole projection for a depth plane `zLayer`:
 *   Zc = -f / zoom
 *   depth = zLayer - Zc = zLayer + f / zoom
 *   s(zL) = f / depth = zoom / (1 + (zL / f) * zoom)
 * Returns `null` when clipped (`depth <= ARK_NEAR_CLIP_DIST`).
 */
export function projectPinholePlane(zoom: number, zLayer: number): PlaneProjection | null {
  const safeZoom = Math.max(0.05, Number.isFinite(zoom) ? zoom : 1);
  const camZ = -ARK_FOCAL_LENGTH / safeZoom;
  const depth = zLayer - camZ;
  if (depth <= ARK_NEAR_CLIP_DIST) return null;

  const denom = 1 + (zLayer / ARK_FOCAL_LENGTH) * safeZoom;
  if (denom <= 0.001) return null;

  const scale = safeZoom / denom;
  const clipAlpha = smoothstep(ARK_NEAR_CLIP_DIST, ARK_NEAR_CLIP_DIST + 140, depth);
  return { scale, depth, clipAlpha };
}

/**
 * G1: Trace a 45° asymmetric chamfered rectangle path.
 * `chamfers = [topLeft, topRight, bottomRight, bottomLeft]` in world units.
 */
export function traceChamferPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  chamfers: readonly [number, number, number, number] = [24, 0, 24, 0]
): void {
  const maxC = Math.max(0, Math.min(w, h) * 0.45);
  const tl = clamp(chamfers[0], 0, maxC);
  const tr = clamp(chamfers[1], 0, maxC);
  const br = clamp(chamfers[2], 0, maxC);
  const bl = clamp(chamfers[3], 0, maxC);

  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  if (tr > 0) ctx.lineTo(x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  if (br > 0) ctx.lineTo(x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  if (bl > 0) ctx.lineTo(x, y + h - bl);
  ctx.lineTo(x, y + tl);
  ctx.closePath();
}

export function drawChamferRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  options: {
    chamfers?: readonly [number, number, number, number];
    fill?: string;
    stroke?: string;
    lineWidth?: number;
    accentTab?: string;
  } = {}
): void {
  const chamfers = options.chamfers ?? [24, 0, 24, 0];
  traceChamferPath(ctx, x, y, w, h, chamfers);
  if (options.fill) {
    ctx.fillStyle = options.fill;
    ctx.fill();
  }
  if (options.stroke) {
    ctx.strokeStyle = options.stroke;
    ctx.lineWidth = options.lineWidth ?? 1.5;
    ctx.stroke();
  }
  if (options.accentTab && chamfers[0] > 4) {
    ctx.fillStyle = options.accentTab;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + chamfers[0] * 0.72, y);
    ctx.lineTo(x, y + chamfers[0] * 0.72);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * G2: Hollow registration crosshair (open center so underlying ink stays crisp).
 */
export function drawRegistrationCross(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  arm = 12,
  gap = 4,
  color = "#FFFFFF",
  lineWidth = 1.25
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(cx - arm, cy);
  ctx.lineTo(cx - gap, cy);
  ctx.moveTo(cx + gap, cy);
  ctx.lineTo(cx + arm, cy);
  ctx.moveTo(cx, cy - arm);
  ctx.lineTo(cx, cy - gap);
  ctx.moveTo(cx, cy + gap);
  ctx.lineTo(cx, cy + arm);
  ctx.stroke();
  ctx.restore();
}

/** G2b: Four L-corner registration brackets around a rectangle. */
export function drawCornerBrackets(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  leg = 16,
  color = "#FFFFFF",
  lineWidth = 1.5
): void {
  const l = Math.min(leg, w * 0.35, h * 0.35);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  // TL
  ctx.moveTo(x, y + l);
  ctx.lineTo(x, y);
  ctx.lineTo(x + l, y);
  // TR
  ctx.moveTo(x + w - l, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + l);
  // BR
  ctx.moveTo(x + w, y + h - l);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w - l, y + h);
  // BL
  ctx.moveTo(x + l, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + h - l);
  ctx.stroke();
  ctx.restore();
}

/** G3: 6-swatch print calibration strip + trim crop marks. */
export function drawColorCalibrationStrip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  swatchW: number,
  swatchH: number,
  palette: ArkPalette
): void {
  const swatches = [
    palette.ink,
    palette.muted,
    palette.accent,
    palette.accent2,
    palette.danger,
    palette.surface,
  ];
  const gap = Math.max(2, swatchW * 0.18);
  ctx.save();
  for (let i = 0; i < swatches.length; i += 1) {
    const sx = x + i * (swatchW + gap);
    ctx.fillStyle = swatches[i]!;
    ctx.fillRect(sx, y, swatchW, swatchH);
    ctx.strokeStyle = hexToRgba(palette.ink, 0.35);
    ctx.lineWidth = 0.75;
    ctx.strokeRect(sx, y, swatchW, swatchH);
  }
  ctx.restore();
}

/** G3b: Print crop marks extending outward from a frame. */
export function drawCropMarks(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  offset = 8,
  length = 14,
  color = "#8C939E",
  lineWidth = 1
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  // TL
  ctx.moveTo(x - offset - length, y);
  ctx.lineTo(x - offset, y);
  ctx.moveTo(x, y - offset - length);
  ctx.lineTo(x, y - offset);
  // TR
  ctx.moveTo(x + w + offset, y);
  ctx.lineTo(x + w + offset + length, y);
  ctx.moveTo(x + w, y - offset - length);
  ctx.lineTo(x + w, y - offset);
  // BR
  ctx.moveTo(x + w + offset, y + h);
  ctx.lineTo(x + w + offset + length, y + h);
  ctx.moveTo(x + w, y + h + offset);
  ctx.lineTo(x + w, y + h + offset + length);
  // BL
  ctx.moveTo(x - offset - length, y + h);
  ctx.lineTo(x - offset, y + h);
  ctx.moveTo(x, y + h + offset);
  ctx.lineTo(x, y + h + offset + length);
  ctx.stroke();
  ctx.restore();
}

/** G4: Deterministic industrial barcode generated from seed. */
export function drawDeterministicBarcode(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
  color: string
): void {
  ctx.save();
  ctx.fillStyle = color;
  let cursor = 0;
  let idx = 0;
  while (cursor < w - 1) {
    const r = hash2D(seed + idx * 17, 913);
    const barW = r > 0.72 ? 4 : r > 0.36 ? 2 : 1;
    const gapW = hash2D(seed + idx * 29, 317) > 0.55 ? 3 : 1.5;
    if (cursor + barW <= w) {
      const barH = idx % 7 === 0 ? h : h * 0.84;
      ctx.fillRect(x + cursor, y, barW, barH);
    }
    cursor += barW + gapW;
    idx += 1;
  }
  ctx.restore();
}

/** G4b: Tactical micro dot-matrix block. */
export function drawDotMatrix(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cols: number,
  rows: number,
  spacing: number,
  radius: number,
  seed: number,
  color: string,
  accentColor?: string
): void {
  ctx.save();
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const v = hash2D(seed + c * 13, r * 37);
      if (v < 0.25) continue;
      ctx.fillStyle = accentColor && v > 0.9 ? accentColor : color;
      ctx.fillRect(x + c * spacing - radius, y + r * spacing - radius, radius * 2, radius * 2);
    }
  }
  ctx.restore();
}

/**
 * G5: Pre-baked 256×256 45° halftone dot tile cached in an offscreen canvas (zero per-frame GC).
 */
const halftoneTileCache = new Map<string, HTMLCanvasElement>();
const halftonePatternCache = new WeakMap<
  CanvasRenderingContext2D,
  Map<string, CanvasPattern | null>
>();

export function getHalftoneTile(
  color: string,
  spacing = 12,
  dotRadius = 2.4
): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const key = `${color}|${spacing}|${dotRadius}`;
  const cached = halftoneTileCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const tctx = canvas.getContext("2d");
  if (!tctx || typeof tctx.beginPath !== "function" || typeof tctx.arc !== "function") {
    return null;
  }

  tctx.clearRect(0, 0, size, size);
  tctx.fillStyle = color;

  // 45° diagonal lattice with exact floating divisor so 256×256 tiles seamlessly with zero seams
  const count = Math.max(4, Math.round(size / Math.max(4, spacing)));
  const step = size / count;
  const half = step * 0.5;
  tctx.beginPath();
  for (let iy = 0; iy <= count; iy += 1) {
    const py = iy * step;
    for (let ix = 0; ix <= count; ix += 1) {
      const px = ix * step;
      tctx.moveTo(px + dotRadius, py);
      tctx.arc(px, py, dotRadius, 0, Math.PI * 2);
      if (ix < count && iy < count) {
        const hx = px + half;
        const hy = py + half;
        tctx.moveTo(hx + dotRadius, hy);
        tctx.arc(hx, hy, dotRadius, 0, Math.PI * 2);
      }
    }
  }
  tctx.fill();

  if (halftoneTileCache.size > 32) {
    halftoneTileCache.clear();
  }
  halftoneTileCache.set(key, canvas);
  return canvas;
}

export function fillHalftoneBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  spacing = 12,
  dotRadius = 2.2
): void {
  const key = `${color}|${spacing}|${dotRadius}`;
  let ctxMap = halftonePatternCache.get(ctx);
  if (!ctxMap) {
    ctxMap = new Map();
    halftonePatternCache.set(ctx, ctxMap);
  }

  let pattern = ctxMap.get(key);
  if (pattern === undefined) {
    const tile = getHalftoneTile(color, spacing, dotRadius);
    if (tile && typeof ctx.createPattern === "function") {
      try {
        pattern = ctx.createPattern(tile, "repeat");
      } catch {
        pattern = null;
      }
    } else {
      pattern = null;
    }
    ctxMap.set(key, pattern);
  }

  ctx.save();
  if (pattern) {
    ctx.fillStyle = pattern;
    ctx.fillRect(x, y, w, h);
  } else {
    // Lightweight fallback in headless/jsdom tests where createPattern is absent
    ctx.fillStyle = color;
    const step = Math.max(12, spacing * 1.6);
    for (let py = y + step * 0.5; py < y + h; py += step) {
      for (let px = x + step * 0.5; px < x + w; px += step) {
        ctx.fillRect(px - dotRadius * 0.5, py - dotRadius * 0.5, dotRadius, dotRadius);
      }
    }
  }
  ctx.restore();
}

/** G6: 45° Originium Rhombus emblem (double-framed / crystal faceted / radar arc). */
export function drawOriginiumRhombus(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  options: {
    fill?: string;
    stroke?: string;
    innerStroke?: string;
    lineWidth?: number;
    hollowCore?: boolean;
    radarSweepRad?: number;
  } = {}
): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - radius);
  ctx.lineTo(cx + radius, cy);
  ctx.lineTo(cx, cy + radius);
  ctx.lineTo(cx - radius, cy);
  ctx.closePath();

  if (options.fill) {
    ctx.fillStyle = options.fill;
    ctx.fill();
  }
  if (options.stroke) {
    ctx.strokeStyle = options.stroke;
    ctx.lineWidth = options.lineWidth ?? 1.8;
    ctx.stroke();
  }

  if (options.innerStroke) {
    const r2 = radius * 0.64;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r2);
    ctx.lineTo(cx + r2, cy);
    ctx.lineTo(cx, cy + r2);
    ctx.lineTo(cx - r2, cy);
    ctx.closePath();
    ctx.strokeStyle = options.innerStroke;
    ctx.lineWidth = Math.max(1, (options.lineWidth ?? 1.8) * 0.72);
    ctx.stroke();

    if (!options.hollowCore) {
      ctx.beginPath();
      ctx.moveTo(cx - r2 * 0.45, cy);
      ctx.lineTo(cx + r2 * 0.45, cy);
      ctx.moveTo(cx, cy - r2 * 0.45);
      ctx.lineTo(cx, cy + r2 * 0.45);
      ctx.stroke();
    }
  }

  if (typeof options.radarSweepRad === "number" && options.stroke) {
    ctx.strokeStyle = options.stroke;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.18, options.radarSweepRad, options.radarSweepRad + Math.PI * 0.42);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(
      cx,
      cy,
      radius * 1.18,
      options.radarSweepRad + Math.PI,
      options.radarSweepRad + Math.PI * 1.42
    );
    ctx.stroke();
  }

  ctx.restore();
}

/** G7: 45° Diagonal industrial caution hazard stripe band. */
export function drawHazardStripeBand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  primaryColor: string,
  secondaryColor: string,
  stripeWidth = 14,
  scrollOffset = 0
): void {
  if (w <= 0 || h <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  ctx.fillStyle = secondaryColor;
  ctx.fillRect(x, y, w, h);

  ctx.fillStyle = primaryColor;
  const period = stripeWidth * 2;
  const shift = ((scrollOffset % period) + period) % period;
  const startX = x - h - period + shift;
  const endX = x + w + h + period;

  ctx.beginPath();
  for (let sx = startX; sx < endX; sx += period) {
    ctx.moveTo(sx, y + h);
    ctx.lineTo(sx + stripeWidth, y + h);
    ctx.lineTo(sx + stripeWidth + h, y);
    ctx.lineTo(sx + h, y);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

/** G8: Precision ruler scale with major/minor ticks and moving Vernier cursor. */
export function drawRulerScale(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  options: {
    vertical?: boolean;
    tickStep?: number;
    majorEvery?: number;
    color: string;
    accentColor: string;
    cursorNorm?: number;
    labelPrefix?: string;
    showLabels?: boolean;
  }
): void {
  const vertical = options.vertical ?? false;
  const step = Math.max(8, options.tickStep ?? 16);
  const majorEvery = Math.max(2, options.majorEvery ?? 4);
  const count = Math.floor(length / step);

  ctx.save();
  ctx.strokeStyle = options.color;
  ctx.fillStyle = options.color;
  ctx.lineWidth = 1;
  ctx.beginPath();

  if (vertical) {
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + length);
  } else {
    ctx.moveTo(x, y);
    ctx.lineTo(x + length, y);
  }

  for (let i = 0; i <= count; i += 1) {
    const pos = i * step;
    const isMajor = i % majorEvery === 0;
    const tickLen = isMajor ? 10 : 5;
    if (vertical) {
      ctx.moveTo(x, y + pos);
      ctx.lineTo(x + tickLen, y + pos);
    } else {
      ctx.moveTo(x + pos, y);
      ctx.lineTo(x + pos, y + tickLen);
    }
  }
  ctx.stroke();

  if (options.showLabels) {
    ctx.font = buildArkFont("MONO_DATA", 10, 500);
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    for (let i = 0; i <= count; i += majorEvery * 2) {
      const pos = i * step;
      const label = `${options.labelPrefix ?? ""}${String(i * 10).padStart(3, "0")}`;
      if (vertical) {
        ctx.fillText(label, x + 13, y + pos - 4);
      } else {
        ctx.fillText(label, x + pos + 2, y + 12);
      }
    }
  }

  if (typeof options.cursorNorm === "number") {
    const cPos = clamp(options.cursorNorm, 0, 1) * length;
    ctx.fillStyle = options.accentColor;
    ctx.beginPath();
    if (vertical) {
      ctx.moveTo(x - 1, y + cPos);
      ctx.lineTo(x - 9, y + cPos - 4);
      ctx.lineTo(x - 9, y + cPos + 4);
    } else {
      ctx.moveTo(x + cPos, y - 1);
      ctx.lineTo(x + cPos - 4, y - 9);
      ctx.lineTo(x + cPos + 4, y - 9);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * G9: Build strict 0°/90°/45° PCB-style welded routing polyline between two world coordinates.
 * Guarantees every segment angle is a multiple of 45°.
 */
export function buildWeldedTracePoints(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  preferHorizontalFirst = true
): [number, number][] {
  const dx = bx - ax;
  const dy = by - ay;
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);

  if (adx < 0.01 || ady < 0.01 || Math.abs(adx - ady) < 0.01) {
    return [
      [ax, ay],
      [bx, by],
    ];
  }

  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  const diag = Math.min(adx, ady);

  if (adx > ady) {
    const straight = adx - diag;
    if (preferHorizontalFirst) {
      const lead = straight * 0.55;
      const p1: [number, number] = [ax + sx * lead, ay];
      const p2: [number, number] = [p1[0] + sx * diag, ay + sy * diag];
      return [[ax, ay], p1, p2, [bx, by]];
    }
    const p1: [number, number] = [ax + sx * diag, ay + sy * diag];
    return [[ax, ay], p1, [bx, by]];
  }

  const straight = ady - diag;
  const lead = straight * 0.55;
  const p1: [number, number] = [ax, ay + sy * lead];
  const p2: [number, number] = [ax + sx * diag, p1[1] + sy * diag];
  return [[ax, ay], p1, p2, [bx, by]];
}

export function drawWeldedTrace(
  ctx: CanvasRenderingContext2D,
  points: readonly [number, number][],
  options: {
    stroke: string;
    lineWidth?: number;
    nodeRadius?: number;
    pulseProgress?: number;
    pulseColor?: string;
    dashed?: boolean;
  }
): void {
  if (points.length < 2) return;
  ctx.save();
  ctx.strokeStyle = options.stroke;
  ctx.lineWidth = options.lineWidth ?? 1.6;
  ctx.lineJoin = "miter";
  if (options.dashed) ctx.setLineDash([8, 6]);

  ctx.beginPath();
  ctx.moveTo(points[0]![0], points[0]![1]);
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i]![0], points[i]![1]);
  }
  ctx.stroke();

  if (options.dashed) ctx.setLineDash([]);

  // Solder pads at bend vertices
  const r = options.nodeRadius ?? 3.5;
  if (r > 0) {
    ctx.fillStyle = options.stroke;
    for (let i = 1; i < points.length - 1; i += 1) {
      const [px, py] = points[i]!;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    }
  }

  // Optional live signal pulse travelling along the welded trace
  if (
    typeof options.pulseProgress === "number" &&
    options.pulseProgress > 0 &&
    options.pulseProgress < 1 &&
    options.pulseColor
  ) {
    let totalLen = 0;
    const segLens: number[] = [];
    for (let i = 0; i < points.length - 1; i += 1) {
      const len = Math.hypot(points[i + 1]![0] - points[i]![0], points[i + 1]![1] - points[i]![1]);
      segLens.push(len);
      totalLen += len;
    }

    if (totalLen > 1) {
      const headDist = clamp(options.pulseProgress, 0, 1) * totalLen;
      const tailDist = Math.max(0, headDist - Math.min(220, totalLen * 0.28));
      ctx.strokeStyle = options.pulseColor;
      ctx.lineWidth = (options.lineWidth ?? 1.6) * 2.1;

      let accum = 0;
      for (let i = 0; i < segLens.length; i += 1) {
        const segLen = segLens[i]!;
        const segStart = accum;
        const segEnd = accum + segLen;
        accum = segEnd;

        if (segEnd <= tailDist || segStart >= headDist || segLen <= 0.001) continue;
        const t0 = clamp((tailDist - segStart) / segLen, 0, 1);
        const t1 = clamp((headDist - segStart) / segLen, 0, 1);
        const [x0, y0] = points[i]!;
        const [x1, y1] = points[i + 1]!;
        ctx.beginPath();
        ctx.moveTo(x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0);
        ctx.lineTo(x0 + (x1 - x0) * t1, y0 + (y1 - y0) * t1);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 3D Wireframe Originium Octahedron (`proj3D`) — Far Background Plane
// ---------------------------------------------------------------------------

const OCTA_VERTS: readonly [number, number, number][] = [
  [0, -1.35, 0], // top apex
  [1, 0, 0],
  [0, 0, 1],
  [-1, 0, 0],
  [0, 0, -1],
  [0, 1.35, 0], // bottom apex
];

const OCTA_EDGES: readonly [number, number][] = [
  [0, 1],
  [0, 2],
  [0, 3],
  [0, 4],
  [5, 1],
  [5, 2],
  [5, 3],
  [5, 4],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 1],
];

export interface ProjectedPoint3D {
  x: number;
  y: number;
  z: number;
  scale: number;
}

/** 3D perspective projection helper (`proj3D`) for Originium crystal wireframes. */
export function proj3D(
  x: number,
  y: number,
  z: number,
  rotX: number,
  rotY: number,
  rotZ: number,
  radius: number,
  focal = 720
): ProjectedPoint3D {
  const cx = Math.cos(rotX);
  const sx = Math.sin(rotX);
  const cy = Math.cos(rotY);
  const sy = Math.sin(rotY);
  const cz = Math.cos(rotZ);
  const sz = Math.sin(rotZ);

  // Rotate Y -> X -> Z
  const x1 = x * cy + z * sy;
  const z1 = -x * sy + z * cy;
  const y2 = y * cx - z1 * sx;
  const z2 = y * sx + z1 * cx;
  const x3 = x1 * cz - y2 * sz;
  const y3 = x1 * sz + y2 * cz;

  const camDist = focal * 2.15;
  const denom = Math.max(120, camDist + z2 * radius);
  const scale = focal / denom;
  return {
    x: x3 * radius * scale,
    y: y3 * radius * scale,
    z: z2,
    scale,
  };
}

export function drawOriginiumOctahedron3D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rotX: number,
  rotY: number,
  rotZ: number,
  wireColor: string,
  accentColor: string,
  alpha: number
): void {
  if (alpha <= 0.01) return;
  const pts = OCTA_VERTS.map(([vx, vy, vz]) => proj3D(vx, vy, vz, rotX, rotY, rotZ, radius));
  const innerPts = OCTA_VERTS.map(([vx, vy, vz]) =>
    proj3D(vx, vy, vz, -rotX * 0.8, rotY * 1.35 + 0.6, rotZ, radius * 0.48)
  );

  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Outer octahedral cage
  ctx.strokeStyle = wireColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const [a, b] of OCTA_EDGES) {
    ctx.moveTo(pts[a]!.x, pts[a]!.y);
    ctx.lineTo(pts[b]!.x, pts[b]!.y);
  }
  ctx.stroke();

  // Inner counter-rotating Originium crystal core
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (const [a, b] of OCTA_EDGES) {
    ctx.moveTo(innerPts[a]!.x, innerPts[a]!.y);
    ctx.lineTo(innerPts[b]!.x, innerPts[b]!.y);
  }
  ctx.stroke();

  // Vertex registration dots
  ctx.fillStyle = accentColor;
  for (const p of pts) {
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Multi-Octave Adaptive Blueprint Grid (Zero Moiré Across Any Zoom)
// ---------------------------------------------------------------------------

/**
 * Draws a multi-octave architectural blueprint grid in world coordinates on the active
 * transformed canvas context. Automatically blends power-of-two grid octaves based on
 * effective screen pixel spacing so lines never clump or shimmer at any zoom level.
 */
export function drawAdaptiveBlueprintGrid(
  ctx: CanvasRenderingContext2D,
  camX: number,
  camY: number,
  effectiveScale: number,
  viewportW: number,
  viewportH: number,
  palette: ArkPalette,
  density = 1
): void {
  if (effectiveScale <= 0.01 || density <= 0.02) return;

  // World-space bounding circle covering rotated viewport
  const halfDiagWorld = (Math.hypot(viewportW, viewportH) * 0.56) / effectiveScale;
  const minX = camX - halfDiagWorld;
  const maxX = camX + halfDiagWorld;
  const minY = camY - halfDiagWorld;
  const maxY = camY + halfDiagWorld;

  const targetScreenStep = clamp(88 / Math.max(0.3, density), 44, 150);
  const idealWorldStep = targetScreenStep / effectiveScale;
  const baseUnit = 64;
  const rawOctave = Math.log2(Math.max(0.25, idealWorldStep / baseUnit));
  const octave0 = Math.floor(rawOctave);
  const frac = rawOctave - octave0;

  const lineWidthWorld = 1 / effectiveScale;
  const baseAlpha = (palette.isLight ? 0.14 : 0.12) * clamp(density, 0.2, 1.8);

  const drawOctave = (stepWorld: number, alphaFactor: number, drawCrosses: boolean) => {
    if (alphaFactor <= 0.01 || stepWorld <= 0) return;
    const screenStep = stepWorld * effectiveScale;
    if (screenStep < 14) return; // hard moiré guard

    const startX = Math.floor(minX / stepWorld) * stepWorld;
    const startY = Math.floor(minY / stepWorld) * stepWorld;
    const countX = Math.min(80, Math.ceil((maxX - startX) / stepWorld));
    const countY = Math.min(80, Math.ceil((maxY - startY) / stepWorld));

    ctx.save();
    ctx.strokeStyle = hexToRgba(palette.muted, clamp(baseAlpha * alphaFactor, 0, 0.45));
    ctx.lineWidth = lineWidthWorld;
    ctx.beginPath();

    for (let ix = 0; ix <= countX; ix += 1) {
      const gx = startX + ix * stepWorld;
      ctx.moveTo(gx, minY);
      ctx.lineTo(gx, maxY);
    }
    for (let iy = 0; iy <= countY; iy += 1) {
      const gy = startY + iy * stepWorld;
      ctx.moveTo(minX, gy);
      ctx.lineTo(maxX, gy);
    }
    ctx.stroke();

    // Intersection micro-crosses on major octave
    if (drawCrosses && screenStep >= 64) {
      const crossArm = 4.5 / effectiveScale;
      ctx.strokeStyle = hexToRgba(palette.ink, clamp(baseAlpha * alphaFactor * 1.45, 0, 0.48));
      ctx.lineWidth = lineWidthWorld * 1.15;
      ctx.beginPath();
      for (let ix = 0; ix <= countX; ix += 2) {
        const gx = startX + ix * stepWorld;
        for (let iy = 0; iy <= countY; iy += 2) {
          const gy = startY + iy * stepWorld;
          ctx.moveTo(gx - crossArm, gy);
          ctx.lineTo(gx + crossArm, gy);
          ctx.moveTo(gx, gy - crossArm);
          ctx.lineTo(gx, gy + crossArm);
        }
      }
      ctx.stroke();
    }

    ctx.restore();
  };

  const stepFine = baseUnit * Math.pow(2, octave0);
  const stepCoarse = stepFine * 2;
  const stepMacro = stepFine * 4;

  drawOctave(stepFine, (1 - frac) * 0.65, false);
  drawOctave(stepCoarse, 0.85, true);
  drawOctave(stepMacro, 0.45 + frac * 0.55, true);
}

// ---------------------------------------------------------------------------
// Pre-Baked 256×256 Material Texture Tiles (All 5 Kinds, Zero-GC Look Dev)
// ---------------------------------------------------------------------------

let filmGrainDarkTile: HTMLCanvasElement | null = null;
let filmGrainLightTile: HTMLCanvasElement | null = null;
let cottonPaperTile: HTMLCanvasElement | null = null;
let xuanPaperTile: HTMLCanvasElement | null = null;
let gildedVellumTile: HTMLCanvasElement | null = null;
let causticEtchTile: HTMLCanvasElement | null = null;

const texturePatternCache = new WeakMap<
  CanvasRenderingContext2D,
  Map<string, CanvasPattern | null>
>();

function getOrCreateFilmGrainTile(isLight: boolean): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (isLight && filmGrainLightTile) return filmGrainLightTile;
  if (!isLight && filmGrainDarkTile) return filmGrainDarkTile;

  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const tctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!tctx || typeof tctx.fillRect !== "function") return null;

  tctx.clearRect(0, 0, size, size);
  // Continuous 35mm Gaussian micro-grain via ImageData when supported (with jsdom fillRect fallback)
  if (typeof tctx.createImageData === "function" && typeof tctx.putImageData === "function") {
    try {
      const imgData = tctx.createImageData(size, size);
      const data = imgData.data;
      for (let idx = 0; idx < size * size; idx += 1) {
        const u1 = Math.max(0.0001, hash2D(idx * 13 + 5, isLight ? 71 : 17));
        const u2 = hash2D(idx * 29 + 11, isLight ? 97 : 31);
        const gauss = Math.sqrt(-2 * Math.log(u1)) * Math.cos(Math.PI * 2 * u2);
        const norm = clamp(gauss * 0.34, -1, 1);
        const p = idx * 4;
        if (isLight) {
          data[p] = 42;
          data[p + 1] = 36;
          data[p + 2] = 27;
          data[p + 3] = Math.round(clamp(Math.abs(norm) * 105, 0, 115));
        } else {
          const bright = norm >= 0;
          data[p] = bright ? 255 : 0;
          data[p + 1] = bright ? 255 : 0;
          data[p + 2] = bright ? 255 : 0;
          data[p + 3] = Math.round(clamp(Math.abs(norm) * 95, 0, 110));
        }
      }
      tctx.putImageData(imgData, 0, 0);
      if (isLight) filmGrainLightTile = canvas;
      else filmGrainDarkTile = canvas;
      return canvas;
    } catch {
      // Fall through to fillRect grain fallback
    }
  }

  for (let i = 0; i < 2400; i += 1) {
    const x = Math.floor(hash2D(i * 19 + 3, isLight ? 71 : 13) * size);
    const y = Math.floor(hash2D(i * 31 + 7, isLight ? 97 : 29) * size);
    const v = hash2D(i * 47 + 11, 53);
    const alpha = (0.14 + v * 0.36).toFixed(2);
    tctx.fillStyle = isLight
      ? `rgba(42, 36, 27, ${alpha})`
      : v > 0.5
        ? `rgba(255, 255, 255, ${alpha})`
        : `rgba(0, 0, 0, ${alpha})`;
    const s = v > 0.86 ? 2 : 1;
    tctx.fillRect(x, y, s, s);
  }

  if (isLight) filmGrainLightTile = canvas;
  else filmGrainDarkTile = canvas;
  return canvas;
}

function getOrCreateCottonPaperTile(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (cottonPaperTile) return cottonPaperTile;

  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const tctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!tctx || typeof tctx.beginPath !== "function") return null;

  tctx.clearRect(0, 0, size, size);
  // Subtle organic cotton rag fibers & archival paper flecks
  tctx.lineWidth = 0.7;
  for (let i = 0; i < 220; i += 1) {
    const x = hash2D(i * 23 + 5, 19) * size;
    const y = hash2D(i * 41 + 9, 67) * size;
    const angle = hash2D(i * 17, 103) * Math.PI * 2;
    const len = 6 + hash2D(i * 59, 43) * 18;
    const warm = i % 3 === 0;
    tctx.strokeStyle = warm ? "rgba(128, 108, 82, 0.24)" : "rgba(48, 42, 34, 0.16)";
    tctx.beginPath();
    tctx.moveTo(x, y);
    tctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    tctx.stroke();
  }
  for (let i = 0; i < 420; i += 1) {
    const x = Math.floor(hash2D(i * 73, 211) * size);
    const y = Math.floor(hash2D(i * 89, 157) * size);
    tctx.fillStyle = "rgba(60, 52, 40, 0.18)";
    tctx.fillRect(x, y, 1.2, 1.2);
  }

  cottonPaperTile = canvas;
  return canvas;
}

function getOrCreateXuanPaperTile(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (xuanPaperTile) return xuanPaperTile;

  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const tctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!tctx || typeof tctx.fillRect !== "function") return null;

  tctx.clearRect(0, 0, size, size);
  if (typeof tctx.createImageData === "function" && typeof tctx.putImageData === "function") {
    try {
      const imgData = tctx.createImageData(size, size);
      const data = imgData.data;
      const twoPiOverSize = (Math.PI * 2) / size;
      for (let y = 0; y < size; y += 1) {
        const ny = y * twoPiOverSize;
        for (let x = 0; x < size; x += 1) {
          const nx = x * twoPiOverSize;
          // Seamless periodic mottled Xuan ink cloud + fine bamboo fiber grain
          const cloud =
            Math.sin(nx * 2 + Math.cos(ny * 2)) * 0.5 + Math.cos(ny * 3 - Math.sin(nx * 2)) * 0.5;
          const fiber = hash2D((x >> 1) * 19 + 7, (y >> 0) * 37 + 13);
          const p = (y * size + x) * 4;
          const isWarmFiber = fiber > 0.72;
          data[p] = isWarmFiber ? 232 : 112;
          data[p + 1] = isWarmFiber ? 226 : 148;
          data[p + 2] = isWarmFiber ? 210 : 136;
          data[p + 3] = Math.round(clamp(Math.abs(cloud) * 26 + (isWarmFiber ? 24 : 8), 0, 72));
        }
      }
      tctx.putImageData(imgData, 0, 0);
    } catch {
      // Safe fallback below
    }
  }

  // Long horizontal Xuan bamboo paper fibers
  if (typeof tctx.beginPath === "function") {
    tctx.lineWidth = 0.75;
    for (let i = 0; i < 180; i += 1) {
      const x = hash2D(i * 31 + 3, 41) * size;
      const y = hash2D(i * 47 + 11, 83) * size;
      const angle = (hash2D(i * 19, 107) - 0.5) * 0.36;
      const len = 10 + hash2D(i * 61, 29) * 24;
      tctx.strokeStyle = i % 3 === 0 ? "rgba(236, 231, 218, 0.22)" : "rgba(103, 183, 158, 0.14)";
      tctx.beginPath();
      tctx.moveTo(x, y);
      tctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      tctx.stroke();
    }
  }

  xuanPaperTile = canvas;
  return canvas;
}

function getOrCreateGildedVellumTile(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (gildedVellumTile) return gildedVellumTile;

  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const tctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!tctx || typeof tctx.fillRect !== "function") return null;

  tctx.clearRect(0, 0, size, size);
  if (typeof tctx.createImageData === "function" && typeof tctx.putImageData === "function") {
    try {
      const imgData = tctx.createImageData(size, size);
      const data = imgData.data;
      const twoPiOverSize = (Math.PI * 2) / size;
      for (let y = 0; y < size; y += 1) {
        const ny = y * twoPiOverSize;
        for (let x = 0; x < size; x += 1) {
          const nx = x * twoPiOverSize;
          const vellumWave = Math.sin(nx * 3 + ny * 2) * 0.5 + Math.cos(nx * 2 - ny * 4) * 0.5;
          const speck = hash2D(x * 17 + 11, y * 43 + 5);
          const p = (y * size + x) * 4;
          const goldLeaf = speck > 0.965;
          data[p] = goldLeaf ? 212 : 118;
          data[p + 1] = goldLeaf ? 155 : 96;
          data[p + 2] = goldLeaf ? 42 : 68;
          data[p + 3] = goldLeaf
            ? 84
            : Math.round(clamp((vellumWave * 0.5 + 0.5) * 24 + speck * 16, 0, 48));
        }
      }
      tctx.putImageData(imgData, 0, 0);
      gildedVellumTile = canvas;
      return canvas;
    } catch {
      // Safe jsdom fallback below
    }
  }

  for (let i = 0; i < 600; i += 1) {
    const x = Math.floor(hash2D(i * 29 + 3, 59) * size);
    const y = Math.floor(hash2D(i * 53 + 7, 97) * size);
    tctx.fillStyle = i % 15 === 0 ? "rgba(212, 155, 42, 0.34)" : "rgba(110, 94, 68, 0.14)";
    tctx.fillRect(x, y, 1.5, 1.5);
  }

  gildedVellumTile = canvas;
  return canvas;
}

function getOrCreateCausticEtchTile(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (causticEtchTile) return causticEtchTile;

  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const tctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!tctx || typeof tctx.fillRect !== "function") return null;

  tctx.clearRect(0, 0, size, size);
  if (typeof tctx.createImageData === "function" && typeof tctx.putImageData === "function") {
    try {
      const imgData = tctx.createImageData(size, size);
      const data = imgData.data;
      const twoPiOverSize = (Math.PI * 2) / size;
      for (let y = 0; y < size; y += 1) {
        const ny = y * twoPiOverSize;
        for (let x = 0; x < size; x += 1) {
          const nx = x * twoPiOverSize;
          // Seamless periodic underwater caustic web + diagonal copperplate burin etch
          const wave = Math.abs(
            Math.sin(nx * 2 + Math.cos(ny * 3)) + Math.cos(ny * 2 - Math.sin(nx * 2))
          );
          const ridge = Math.pow(clamp(1 - wave * 0.56, 0, 1), 3.0);
          const etch = Math.abs(Math.sin((nx + ny) * 18)) > 0.94 ? 0.18 : 0;
          const p = (y * size + x) * 4;
          data[p] = 0;
          data[p + 1] = 229;
          data[p + 2] = 204;
          data[p + 3] = Math.round(clamp(ridge * 78 + etch * 54, 0, 96));
        }
      }
      tctx.putImageData(imgData, 0, 0);
      causticEtchTile = canvas;
      return canvas;
    } catch {
      // Safe jsdom fallback below
    }
  }

  if (typeof tctx.beginPath === "function") {
    tctx.strokeStyle = "rgba(0, 229, 204, 0.2)";
    tctx.lineWidth = 0.8;
    tctx.beginPath();
    for (let i = -size; i < size * 2; i += 16) {
      tctx.moveTo(i, 0);
      tctx.lineTo(i + size, size);
    }
    tctx.stroke();
  }

  causticEtchTile = canvas;
  return canvas;
}

function getCachedTexturePattern(
  ctx: CanvasRenderingContext2D,
  key: string,
  tileFactory: () => HTMLCanvasElement | null
): CanvasPattern | null {
  let map = texturePatternCache.get(ctx);
  if (!map) {
    map = new Map();
    texturePatternCache.set(ctx, map);
  }
  const existing = map.get(key);
  if (existing !== undefined) return existing;
  const tile = tileFactory();
  let pattern: CanvasPattern | null = null;
  if (tile && typeof ctx.createPattern === "function") {
    try {
      pattern = ctx.createPattern(tile, "repeat");
    } catch {
      pattern = null;
    }
  }
  map.set(key, pattern);
  return pattern;
}

export function fillFilmGrainOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  isLight: boolean,
  alpha: number,
  stepIdx: number
): void {
  const safeAlpha = clamp(alpha, 0, 0.35);
  if (safeAlpha <= 0.004) return;

  const pattern = getCachedTexturePattern(ctx, isLight ? "grain-light" : "grain-dark", () =>
    getOrCreateFilmGrainTile(isLight)
  );
  if (!pattern) return;

  const ox = Math.floor(hash2D(stepIdx * 17, 3) * 128);
  const oy = Math.floor(hash2D(stepIdx * 29, 11) * 128);

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = safeAlpha;
  ctx.translate(-ox, -oy);
  ctx.fillStyle = pattern;
  ctx.fillRect(ox, oy, width + 128, height + 128);
  ctx.restore();
}

export function fillCottonPaperTexture(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  alpha: number
): void {
  const safeAlpha = clamp(alpha, 0, 0.4);
  if (safeAlpha <= 0.004) return;
  const pattern = getCachedTexturePattern(ctx, "cotton-paper", getOrCreateCottonPaperTile);
  if (!pattern) return;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = safeAlpha;
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

export function fillMaterialTextureOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  kind: ArkMaterialTextureKind,
  alpha: number,
  stepIdx: number,
  isLight: boolean
): void {
  if (kind === "film-grain") {
    fillFilmGrainOverlay(ctx, width, height, isLight, alpha, stepIdx);
    return;
  }
  if (kind === "cotton-paper") {
    fillCottonPaperTexture(ctx, width, height, alpha);
    return;
  }

  const safeAlpha = clamp(alpha, 0, 0.42);
  if (safeAlpha <= 0.004) return;

  const factory =
    kind === "xuan-paper"
      ? getOrCreateXuanPaperTile
      : kind === "gilded-vellum"
        ? getOrCreateGildedVellumTile
        : getOrCreateCausticEtchTile;
  const pattern = getCachedTexturePattern(ctx, kind, factory);
  if (!pattern) return;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = safeAlpha;
  if (kind === "caustic-etch") {
    const ox = Math.floor((stepIdx * 2) % 256);
    const oy = Math.floor((stepIdx * 1) % 256);
    ctx.translate(-ox, -oy);
    ctx.fillStyle = pattern;
    ctx.fillRect(ox, oy, width + 256, height + 256);
  } else {
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 8-Style Native Trace Grammar Renderer
// ---------------------------------------------------------------------------

function drawStarFinial4(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? radius : radius * 0.28;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawParametricCurvePulse(
  ctx: CanvasRenderingContext2D,
  pulseProgress: number | undefined,
  pulseColor: string,
  baseLineWidth: number,
  evalPoint: (t: number) => readonly [number, number]
): void {
  if (typeof pulseProgress !== "number" || pulseProgress <= 0 || pulseProgress >= 1) return;
  const head = clamp(pulseProgress, 0, 1);
  const tail = Math.max(0, head - 0.26);
  const steps = 12;
  ctx.strokeStyle = pulseColor;
  ctx.lineWidth = baseLineWidth * 2.05;
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const t = tail + ((head - tail) * i) / steps;
    const [px, py] = evalPoint(t);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

export function drawStyledTrace(
  ctx: CanvasRenderingContext2D,
  points: readonly [number, number][],
  style: ArkArtStyleSpec,
  isLit: boolean,
  pulseProgress: number | undefined
): void {
  if (points.length < 2) return;

  const [ax, ay] = points[0]!;
  const [bx, by] = points[points.length - 1]!;
  const dx = bx - ax;
  const dy = by - ay;
  const chordLen = Math.hypot(dx, dy);
  if (chordLen < 0.5) return;
  const nx = -dy / chordLen;
  const ny = dx / chordLen;

  // Industrial PCB & Hazard-Bus strictly preserve 0°/45°/90° welded routing segments
  const traceStyle: string = style.traceStyle;
  if (traceStyle === "pcb-welded" || traceStyle === "hazard-bus") {
    const isBus = traceStyle === "hazard-bus";
    const stroke = isBus
      ? isLit
        ? hexToRgba(style.accent, 0.52)
        : hexToRgba(style.muted, 0.22)
      : isLit
        ? hexToRgba(style.ink, style.isLight ? 0.45 : 0.36)
        : hexToRgba(style.muted, style.isLight ? 0.22 : 0.15);
    const lineWidth = isBus ? (isLit ? 2.6 : 1.4) : isLit ? 2.0 : 1.3;
    const nodeRadius = isBus ? (isLit ? 5.0 : 3.0) : isLit ? 4.0 : 2.5;
    const pulseColor = isBus ? style.accent2 : style.accent;
    drawWeldedTrace(ctx, points, {
      stroke,
      lineWidth,
      nodeRadius,
      pulseProgress,
      pulseColor,
      dashed: !isLit,
    });
    return;
  }

  ctx.save();
  switch (traceStyle) {
    case "orbital-arc": {
      // True quadratic Bezier orbital arc + apsis dots
      const sign = (Math.round(ax + ay) & 1) === 0 ? 1 : -1;
      const bulge = Math.min(260, chordLen * 0.22) * sign;
      const cx = (ax + bx) * 0.5 + nx * bulge;
      const cy = (ay + by) * 0.5 + ny * bulge;
      const stroke = isLit ? hexToRgba(style.accent, 0.48) : hexToRgba(style.muted, 0.22);
      const lineWidth = isLit ? 1.55 : 1.05;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      if (!isLit) ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(cx, cy, bx, by);
      ctx.stroke();
      if (!isLit) ctx.setLineDash([]);

      // Apsis dots at arc midpoint & endpoints
      const apexX = 0.25 * ax + 0.5 * cx + 0.25 * bx;
      const apexY = 0.25 * ay + 0.5 * cy + 0.25 * by;
      ctx.fillStyle = isLit ? style.accent2 : hexToRgba(style.muted, 0.45);
      ctx.beginPath();
      ctx.arc(apexX, apexY, isLit ? 4.2 : 2.6, 0, Math.PI * 2);
      ctx.fill();
      if (isLit) {
        ctx.strokeStyle = hexToRgba(style.accent, 0.65);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(apexX, apexY, 8.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      drawParametricCurvePulse(ctx, pulseProgress, style.accent2, lineWidth, (t) => {
        const omt = 1 - t;
        return [
          omt * omt * ax + 2 * omt * t * cx + t * t * bx,
          omt * omt * ay + 2 * omt * t * cy + t * t * by,
        ];
      });
      break;
    }

    case "survey-elevation": {
      // Smooth cubic S-spline hydrological survey curve
      const horizMajor = Math.abs(dx) >= Math.abs(dy);
      const c1x = horizMajor ? ax + dx * 0.45 : ax + dx * 0.08;
      const c1y = horizMajor ? ay + dy * 0.08 : ay + dy * 0.45;
      const c2x = horizMajor ? ax + dx * 0.55 : bx - dx * 0.08;
      const c2y = horizMajor ? by - dy * 0.08 : ay + dy * 0.55;
      const stroke = isLit ? hexToRgba(style.accent2, 0.5) : hexToRgba(style.muted, 0.22);
      const lineWidth = isLit ? 1.6 : 1.0;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      if (!isLit) ctx.setLineDash([10, 5]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.bezierCurveTo(c1x, c1y, c2x, c2y, bx, by);
      ctx.stroke();
      if (!isLit) ctx.setLineDash([]);

      drawParametricCurvePulse(ctx, pulseProgress, style.accent, lineWidth, (t) => {
        const omt = 1 - t;
        const omt2 = omt * omt;
        const t2 = t * t;
        return [
          omt2 * omt * ax + 3 * omt2 * t * c1x + 3 * omt * t2 * c2x + t2 * t * bx,
          omt2 * omt * ay + 3 * omt2 * t * c1y + 3 * omt * t2 * c2y + t2 * t * by,
        ];
      });
      break;
    }

    case "gilded-ray": {
      // Double fine gold rules + 4-point star finials
      const offset = 3.2;
      const lineWidth = isLit ? 1.35 : 0.85;
      ctx.strokeStyle = isLit ? hexToRgba(style.accent, 0.55) : hexToRgba(style.muted, 0.24);
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      ctx.moveTo(ax + nx * offset, ay + ny * offset);
      ctx.lineTo(bx + nx * offset, by + ny * offset);
      ctx.stroke();

      ctx.strokeStyle = isLit ? hexToRgba(style.accent2, 0.36) : hexToRgba(style.accent, 0.18);
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(ax - nx * offset, ay - ny * offset);
      ctx.lineTo(bx - nx * offset, by - ny * offset);
      ctx.stroke();

      const starColor = isLit ? style.accent : hexToRgba(style.accent, 0.5);
      const starR = isLit ? 6.5 : 4.2;
      drawStarFinial4(ctx, ax, ay, starR, starColor);
      drawStarFinial4(ctx, bx, by, starR, starColor);
      if (isLit) {
        drawStarFinial4(ctx, (ax + bx) * 0.5, (ay + by) * 0.5, 4.5, style.accent2);
      }
      drawParametricCurvePulse(ctx, pulseProgress, style.accent2, lineWidth, (t) => [
        ax + dx * t,
        ay + dy * t,
      ]);
      break;
    }

    case "bathymetry-line": {
      // Undulating ocean contour wave tapered smoothly to endpoints
      const amp = Math.min(44, chordLen * 0.085) * ((Math.round(ax) & 1) === 0 ? 1 : -1);
      const segments = 24;
      const lineWidth = isLit ? 1.45 : 0.95;
      ctx.strokeStyle = isLit ? hexToRgba(style.accent, 0.46) : hexToRgba(style.muted, 0.2);
      ctx.lineWidth = lineWidth;
      if (!isLit) ctx.setLineDash([7, 5]);
      ctx.beginPath();
      for (let i = 0; i <= segments; i += 1) {
        const t = i / segments;
        const disp = Math.sin(t * Math.PI * 3) * Math.sin(t * Math.PI) * amp;
        const px = ax + dx * t + nx * disp;
        const py = ay + dy * t + ny * disp;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      if (!isLit) ctx.setLineDash([]);

      drawParametricCurvePulse(ctx, pulseProgress, style.accent2, lineWidth, (t) => {
        const disp = Math.sin(t * Math.PI * 3) * Math.sin(t * Math.PI) * amp;
        return [ax + dx * t + nx * disp, ay + dy * t + ny * disp];
      });
      break;
    }

    case "noir-hairline": {
      // Crisp bare 0.8px hairline — strictly NO terminal dot or bend pad
      const lineWidth = 0.8;
      ctx.strokeStyle = isLit ? hexToRgba(style.ink, 0.36) : hexToRgba(style.muted, 0.16);
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();

      drawParametricCurvePulse(ctx, pulseProgress, style.accent, 0.95, (t) => [
        ax + dx * t,
        ay + dy * t,
      ]);
      break;
    }

    case "red-ink-rule":
    default: {
      // Right-angle crimson archive leader
      const horizFirst = Math.abs(dx) >= Math.abs(dy);
      const cornerX = horizFirst ? bx : ax;
      const cornerY = horizFirst ? ay : by;
      const lineWidth = isLit ? 1.65 : 1.0;
      ctx.strokeStyle = isLit ? hexToRgba(style.accent, 0.58) : hexToRgba(style.muted, 0.26);
      ctx.lineWidth = lineWidth;
      if (!isLit) ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(cornerX, cornerY);
      ctx.lineTo(bx, by);
      ctx.stroke();
      if (!isLit) ctx.setLineDash([]);

      // Tiny right-angle crimson corner tick instead of PCB solder pad
      if (isLit) {
        const tick = 6;
        ctx.strokeStyle = style.accent;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cornerX - Math.sign(dx || 1) * tick, cornerY);
        ctx.lineTo(cornerX, cornerY);
        ctx.lineTo(cornerX, cornerY + Math.sign(dy || 1) * tick);
        ctx.stroke();
      }

      if (typeof pulseProgress === "number" && pulseProgress > 0 && pulseProgress < 1) {
        const seg1 = Math.hypot(cornerX - ax, cornerY - ay);
        const seg2 = Math.hypot(bx - cornerX, by - cornerY);
        const total = Math.max(1, seg1 + seg2);
        const splitT = seg1 / total;
        drawParametricCurvePulse(ctx, pulseProgress, style.accent, lineWidth, (t) => {
          if (t <= splitT && splitT > 0.001) {
            const u = t / splitT;
            return [ax + (cornerX - ax) * u, ay + (cornerY - ay) * u];
          }
          const u = (t - splitT) / Math.max(0.001, 1 - splitT);
          return [cornerX + (bx - cornerX) * u, cornerY + (by - cornerY) * u];
        });
      }
      break;
    }

    case "alpine-contour": {
      // KJR-08: Crisp woodcut glacier ridge contour line with perpendicular survey elevation ticks
      const segments = 18;
      const amp = Math.min(28, chordLen * 0.055);
      const lineWidth = isLit ? 1.5 : 0.95;
      ctx.strokeStyle = isLit ? hexToRgba(style.accent, 0.54) : hexToRgba(style.muted, 0.24);
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      for (let i = 0; i <= segments; i += 1) {
        const t = i / segments;
        const ridge = Math.sin(t * Math.PI * 2.5) * Math.sin(t * Math.PI) * amp;
        const px = ax + dx * t + nx * ridge;
        const py = ay + dy * t + ny * ridge;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      if (isLit) {
        ctx.strokeStyle = hexToRgba(style.accent2, 0.6);
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        for (const t of [0.25, 0.5, 0.75]) {
          const ridge = Math.sin(t * Math.PI * 2.5) * Math.sin(t * Math.PI) * amp;
          const px = ax + dx * t + nx * ridge;
          const py = ay + dy * t + ny * ridge;
          ctx.moveTo(px - nx * 4, py - ny * 4);
          ctx.lineTo(px + nx * 4, py + ny * 4);
        }
        ctx.stroke();
      }
      drawParametricCurvePulse(ctx, pulseProgress, style.accent2, lineWidth, (t) => {
        const ridge = Math.sin(t * Math.PI * 2.5) * Math.sin(t * Math.PI) * amp;
        return [ax + dx * t + nx * ridge, ay + dy * t + ny * ridge];
      });
      break;
    }

    case "brass-filigree": {
      // VIC-09: Twin brass opera rules + central escapement rivet ring + diamond finials
      const offset = 3.0;
      const lineWidth = isLit ? 1.45 : 0.9;
      ctx.strokeStyle = isLit ? hexToRgba(style.accent, 0.58) : hexToRgba(style.muted, 0.24);
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      ctx.moveTo(ax + nx * offset, ay + ny * offset);
      ctx.lineTo(bx + nx * offset, by + ny * offset);
      ctx.moveTo(ax - nx * offset, ay - ny * offset);
      ctx.lineTo(bx - nx * offset, by - ny * offset);
      ctx.stroke();

      if (isLit) {
        const mx = (ax + bx) * 0.5;
        const my = (ay + by) * 0.5;
        ctx.strokeStyle = style.accent;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(mx, my, 6.5, 0, Math.PI * 2);
        ctx.stroke();
        drawStarFinial4(ctx, ax, ay, 5.2, style.accent2);
        drawStarFinial4(ctx, bx, by, 5.2, style.accent2);
      }
      drawParametricCurvePulse(ctx, pulseProgress, style.accent2, lineWidth, (t) => [
        ax + dx * t,
        ay + dy * t,
      ]);
      break;
    }

    case "aurora-ribbon": {
      // SAM-10: Dual-strand undulating boreal aurora ribbon (#36F2A2 + #A87CFF)
      const amp = Math.min(48, chordLen * 0.09);
      const segments = 24;
      const lineWidth = isLit ? 1.7 : 1.0;
      ctx.strokeStyle = isLit ? hexToRgba(style.accent, 0.54) : hexToRgba(style.muted, 0.22);
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      for (let i = 0; i <= segments; i += 1) {
        const t = i / segments;
        const disp = Math.sin(t * Math.PI * 2.0) * Math.sin(t * Math.PI) * amp;
        const px = ax + dx * t + nx * disp;
        const py = ay + dy * t + ny * disp;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      if (isLit) {
        ctx.strokeStyle = hexToRgba(style.accent2, 0.36);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let i = 0; i <= segments; i += 1) {
          const t = i / segments;
          const disp = Math.cos(t * Math.PI * 2.0) * Math.sin(t * Math.PI) * (amp * 0.72);
          const px = ax + dx * t + nx * disp;
          const py = ay + dy * t + ny * disp;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      drawParametricCurvePulse(ctx, pulseProgress, style.accent2, lineWidth, (t) => {
        const disp = Math.sin(t * Math.PI * 2.0) * Math.sin(t * Math.PI) * amp;
        return [ax + dx * t + nx * disp, ay + dy * t + ny * disp];
      });
      break;
    }

    case "knight-chevron": {
      // KZM-11: High-energy arena neon lance trace with directional knight chevrons
      const lineWidth = isLit ? 1.9 : 1.05;
      ctx.strokeStyle = isLit ? hexToRgba(style.accent, 0.58) : hexToRgba(style.muted, 0.22);
      ctx.lineWidth = lineWidth;
      if (!isLit) ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      if (!isLit) ctx.setLineDash([]);

      if (isLit && chordLen > 60) {
        const ux = dx / chordLen;
        const uy = dy / chordLen;
        ctx.strokeStyle = style.accent2;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (const t of [0.35, 0.5, 0.65]) {
          const cx = ax + dx * t;
          const cy = ay + dy * t;
          ctx.moveTo(cx - ux * 8 + nx * 6, cy - uy * 8 + ny * 6);
          ctx.lineTo(cx + ux * 4, cy + uy * 4);
          ctx.lineTo(cx - ux * 8 - nx * 6, cy - uy * 8 - ny * 6);
        }
        ctx.stroke();
      }
      drawParametricCurvePulse(ctx, pulseProgress, style.accent2, lineWidth, (t) => [
        ax + dx * t,
        ay + dy * t,
      ]);
      break;
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// W1 & W2 Real-Time 60fps Dual-Clip Transition Path Builders (Zero Artifacts)
// ---------------------------------------------------------------------------

/**
 * W1: Trace expanding Originium Rhombus aperture path centered on screen.
 * Used with `ctx.clip()` for the incoming act and `ctx.clip("evenodd")` (after `ctx.rect`)
 * for the outgoing act — zero static screenshots, native DPR crispness!
 */
export function traceW1RhombusAperturePath(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  includeOuterRectForEvenOdd = false
): void {
  const eased = smoothstep(0, 1, clamp(progress, 0, 1));
  // Radius expands from 0 to full half-Manhattan diagonal (width/2 + height/2) + margin
  const maxRadius = (width + height) * 0.56;
  const r = Math.max(0.5, eased * maxRadius);
  const cx = width * 0.5;
  const cy = height * 0.5;

  ctx.beginPath();
  if (includeOuterRectForEvenOdd) {
    ctx.rect(0, 0, width, height);
  }
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
}

export function strokeW1LaserSeam(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  accentColor: string,
  inkColor: string
): void {
  if (progress <= 0.01 || progress >= 0.99) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  traceW1RhombusAperturePath(ctx, width, height, progress, false);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Secondary crisp inner registration hairline
  const innerP = Math.max(0.01, progress - 0.035);
  traceW1RhombusAperturePath(ctx, width, height, innerP, false);
  ctx.strokeStyle = hexToRgba(inkColor, 0.55);
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
}

/**
 * W2: Trace 4 staggered 45° industrial diagonal shutter strips revealing the incoming act.
 */
export function traceW2DiagonalCurtainPath(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number
): void {
  const bands = 4;
  const diagSpan = width + height;
  const bandW = diagSpan / bands;

  ctx.beginPath();
  for (let i = 0; i < bands; i += 1) {
    const stagger = i * 0.11;
    const localP = smoothstep(stagger, Math.min(1, stagger + 0.67), clamp(progress, 0, 1));
    if (localP <= 0.002) continue;

    const x0 = -height + i * bandW;
    const curW = (bandW + 2) * localP;
    ctx.moveTo(x0, height);
    ctx.lineTo(x0 + curW, height);
    ctx.lineTo(x0 + curW + height, 0);
    ctx.lineTo(x0 + height, 0);
    ctx.closePath();
  }
}

export function strokeW2ShutterEdges(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  accentColor: string
): void {
  if (progress <= 0.01 || progress >= 0.99) return;
  const bands = 4;
  const diagSpan = width + height;
  const bandW = diagSpan / bands;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let i = 0; i < bands; i += 1) {
    const stagger = i * 0.11;
    const localP = smoothstep(stagger, Math.min(1, stagger + 0.67), clamp(progress, 0, 1));
    if (localP <= 0.01 || localP >= 0.99) continue;
    const xEdge = -height + i * bandW + bandW * localP;
    ctx.moveTo(xEdge, height);
    ctx.lineTo(xEdge + height, 0);
  }
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// W5–W8 Bespoke Signature Real-Time Dual-Clip Transition Path Builders
// ---------------------------------------------------------------------------

/** W5: Circular Optical / Sonar Iris Aperture (RL-02 Lone Trail & AEG-07 Aegir). */
export function traceW5IrisAperturePath(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  includeOuterRectForEvenOdd = false
): void {
  const eased = smoothstep(0, 1, clamp(progress, 0, 1));
  const maxR = Math.hypot(width * 0.5, height * 0.5) + 16;
  const r = Math.max(0.5, eased * maxR);
  ctx.beginPath();
  if (includeOuterRectForEvenOdd) {
    ctx.rect(0, 0, width, height);
  }
  ctx.arc(width * 0.5, height * 0.5, r, 0, Math.PI * 2);
}

export function strokeW5IrisRing(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  accentColor: string,
  accent2Color: string
): void {
  if (progress <= 0.01 || progress >= 0.99) return;
  const eased = smoothstep(0, 1, clamp(progress, 0, 1));
  const maxR = Math.hypot(width * 0.5, height * 0.5) + 16;
  const r = Math.max(2, eased * maxR);
  const cx = width * 0.5;
  const cy = height * 0.5;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating orbital degree ticks along iris rim
  const spin = progress * Math.PI * 0.6;
  ctx.strokeStyle = hexToRgba(accent2Color, 0.72);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 24; i += 1) {
    const a = spin + (i / 24) * Math.PI * 2;
    const len = i % 3 === 0 ? 16 : 7;
    ctx.moveTo(cx + Math.cos(a) * (r - len), cy + Math.sin(a) * (r - len));
    ctx.lineTo(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4));
  }
  ctx.stroke();
  ctx.restore();
}

/** W6: Archival Page Slide + Redaction Sweep (BBL-03 Babel Cotton Folio). */
export function traceW6ArchiveSlidePath(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  includeOuterRectForEvenOdd = false
): void {
  const eased = smoothstep(0, 1, clamp(progress, 0, 1));
  const splitX = width * eased;
  ctx.beginPath();
  if (includeOuterRectForEvenOdd) {
    ctx.rect(splitX, 0, Math.max(0, width - splitX), height);
  } else {
    ctx.rect(0, 0, splitX, height);
  }
}

export function strokeW6RedactionSeam(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  inkColor: string,
  accentColor: string
): void {
  if (progress <= 0.01 || progress >= 0.99) return;
  const eased = smoothstep(0, 1, clamp(progress, 0, 1));
  const splitX = width * eased;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  // Redaction bar leading edge + crimson folio index line
  ctx.fillStyle = inkColor;
  ctx.fillRect(splitX - 18, 0, 18, height);
  ctx.fillStyle = accentColor;
  ctx.fillRect(splitX, 0, 3, height);
  ctx.restore();
}

/** W7: 8-Blade 45° Venetian Cinema Shutter Curtain (SRC-04 Siracusa Noir). */
export function traceW7VenetianBladesPath(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number
): void {
  const bands = 8;
  const diagSpan = width + height;
  const bandW = diagSpan / bands;
  ctx.beginPath();
  for (let i = 0; i < bands; i += 1) {
    const stagger = (i % 2 === 0 ? i : bands - 1 - i) * 0.045;
    const localP = smoothstep(stagger, Math.min(1, stagger + 0.62), clamp(progress, 0, 1));
    if (localP <= 0.002) continue;
    const x0 = -height + i * bandW;
    const curW = (bandW + 2) * localP;
    ctx.moveTo(x0, height);
    ctx.lineTo(x0 + curW, height);
    ctx.lineTo(x0 + curW + height, 0);
    ctx.lineTo(x0 + height, 0);
    ctx.closePath();
  }
}

export function strokeW7VenetianEdges(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  accentColor: string
): void {
  if (progress <= 0.01 || progress >= 0.99) return;
  const bands = 8;
  const diagSpan = width + height;
  const bandW = diagSpan / bands;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = hexToRgba(accentColor, 0.85);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 0; i < bands; i += 1) {
    const stagger = (i % 2 === 0 ? i : bands - 1 - i) * 0.045;
    const localP = smoothstep(stagger, Math.min(1, stagger + 0.62), clamp(progress, 0, 1));
    if (localP <= 0.01 || localP >= 0.99) continue;
    const xEdge = -height + i * bandW + bandW * localP;
    ctx.moveTo(xEdge, height);
    ctx.lineTo(xEdge + height, 0);
  }
  ctx.stroke();
  ctx.restore();
}

/** W8: Oriental Ink Scroll Unroll with Organic Brush Edge (YAN-05 Yan Cartography). */
export function traceW8ScrollUnrollPath(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  includeOuterRectForEvenOdd = false
): void {
  const eased = smoothstep(0, 1, clamp(progress, 0, 1));
  const halfSpan = width * 0.5 * eased;
  const cx = width * 0.5;
  const steps = 16;

  ctx.beginPath();
  if (includeOuterRectForEvenOdd) {
    ctx.rect(0, 0, width, height);
  }
  // Right ragged ink edge (top -> bottom)
  for (let i = 0; i <= steps; i += 1) {
    const py = (i / steps) * height;
    const wave =
      progress > 0.02 && progress < 0.98
        ? Math.sin(i * 1.45 + progress * 4) * 14 + Math.cos(i * 2.7) * 7
        : 0;
    const px = clamp(cx + halfSpan + wave, 0, width);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  // Left ragged ink edge (bottom -> top)
  for (let i = steps; i >= 0; i -= 1) {
    const py = (i / steps) * height;
    const wave =
      progress > 0.02 && progress < 0.98
        ? Math.sin(i * 1.65 - progress * 4) * 14 + Math.cos(i * 2.3) * 7
        : 0;
    const px = clamp(cx - halfSpan - wave, 0, width);
    ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function strokeW8ScrollRule(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  accentColor: string,
  accent2Color: string
): void {
  if (progress <= 0.01 || progress >= 0.99) return;
  const eased = smoothstep(0, 1, clamp(progress, 0, 1));
  const halfSpan = width * 0.5 * eased;
  const cx = width * 0.5;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - halfSpan, 0);
  ctx.lineTo(cx - halfSpan, height);
  ctx.moveTo(cx + halfSpan, 0);
  ctx.lineTo(cx + halfSpan, height);
  ctx.stroke();

  ctx.strokeStyle = hexToRgba(accent2Color, 0.72);
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(cx - halfSpan + 6, 0);
  ctx.lineTo(cx - halfSpan + 6, height);
  ctx.moveTo(cx + halfSpan - 6, 0);
  ctx.lineTo(cx + halfSpan - 6, height);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// V6 Official MV Decorative Primitives (Ticker, Telemetry, Hatch, Lissajous, Beat Accent)
// ---------------------------------------------------------------------------

/**
 * Clipped infinite scrolling editorial ticker ribbon.
 */
export function drawScrollingTickerBand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  color: string,
  bgColor: string,
  t60: number,
  speedPxPerSec = 42,
  fontSize = 10
): void {
  if (w <= 8 || h <= 6) return;
  const label = (text || "ARKNIGHTS // KINETIC ARCHIVE").trim();
  const unitText = `${label}   ·   `;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (bgColor && bgColor !== "transparent") {
    ctx.fillStyle = bgColor;
    ctx.fillRect(x, y, w, h);
  }

  ctx.font = buildArkFont("MONO_DATA", fontSize, 600);
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  const measured = typeof ctx.measureText === "function" ? ctx.measureText(unitText).width : 0;
  const unitW = Math.max(
    48,
    Number.isFinite(measured) && measured > 4 ? measured : unitText.length * fontSize * 0.62
  );
  const rawShift = (Math.max(0, t60) * speedPxPerSec) % unitW;
  const shift = Number.isFinite(rawShift) ? rawShift : 0;
  const cy = y + h * 0.5 + 0.5;

  for (let px = x - shift; px < x + w + unitW; px += unitW) {
    ctx.fillText(unitText, px, cy);
  }

  ctx.restore();
}

/**
 * Crisp 9–10px coordinate/index micro-telemetry block with accent pip.
 */
export function drawMicroTelemetryCluster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  lines: readonly string[],
  accentColor: string,
  mutedColor: string,
  align: "left" | "right" = "left"
): void {
  if (lines.length === 0) return;
  ctx.save();
  ctx.fillStyle = accentColor;
  const pipSize = 4;
  if (align === "right") {
    ctx.fillRect(x - pipSize, y, pipSize, pipSize);
    ctx.strokeStyle = hexToRgba(mutedColor, 0.42);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x - 68, y + 2);
    ctx.lineTo(x - 8, y + 2);
    ctx.stroke();
  } else {
    ctx.fillRect(x, y, pipSize, pipSize);
    ctx.strokeStyle = hexToRgba(mutedColor, 0.42);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 2);
    ctx.lineTo(x + 68, y + 2);
    ctx.stroke();
  }

  ctx.font = buildArkFont("MONO_DATA", 9.5, 600);
  ctx.textAlign = align;
  ctx.textBaseline = "top";
  for (let i = 0; i < lines.length; i += 1) {
    ctx.fillStyle = i === 0 ? accentColor : mutedColor;
    ctx.fillText(lines[i]!, x, y + 8 + i * 12.5);
  }
  ctx.restore();
}

/**
 * Clipped 45° Swiss editorial diagonal hatching strip.
 */
export function drawDiagonalHatchBand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  step = 10,
  lineWidth = 1.1
): void {
  if (w <= 2 || h <= 2) return;
  const safeStep = Math.max(4, step);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  for (let sx = x - h - safeStep; sx < x + w + safeStep; sx += safeStep) {
    ctx.moveTo(sx, y + h);
    ctx.lineTo(sx + h, y);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Animated oscilloscope / orbital Lissajous phase curve.
 */
export function drawLissajousScope(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  t60: number,
  audioEnergy: number,
  color: string,
  accentColor: string
): void {
  const safeRx = Math.max(6, rx);
  const safeRy = Math.max(6, ry);
  const energy = clamp(audioEnergy, 0, 1.2);
  ctx.save();

  ctx.strokeStyle = hexToRgba(color, 0.34);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(cx, cy, safeRx, safeRy, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - safeRx * 1.08, cy);
  ctx.lineTo(cx + safeRx * 1.08, cy);
  ctx.moveTo(cx, cy - safeRy * 1.08);
  ctx.lineTo(cx, cy + safeRy * 1.08);
  ctx.stroke();

  const scale = 0.78 + energy * 0.16;
  const phaseA = t60 * 1.45;
  const phaseB = t60 * 0.95;
  const steps = 48;
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const u = (i / steps) * Math.PI * 2;
    const px = cx + Math.sin(3 * u + phaseA) * safeRx * scale;
    const py = cy + Math.sin(2 * u + phaseB) * safeRy * scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  const headX = cx + Math.sin(phaseA) * safeRx * scale;
  const headY = cy + Math.sin(phaseB) * safeRy * scale;
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(headX, headY, 2.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Style-native snare/kick visual motion-graphics accent (strictly light-safe: ZERO screen/lighter).
 */
export function drawBeatImpactAccent(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: ArkArtStyleSpec,
  audio: ArkAudioFrame,
  t60: number,
  topInset: number
): void {
  const impact = clamp(audio.beatPulse * 0.75 + audio.snarePulse * 0.55, 0, 1);
  if (impact <= 0.04) return;

  const safeTop = clamp(topInset, 12, height * 0.25);
  const safeBottom = height - safeTop;
  const midY = (safeTop + safeBottom) * 0.5;
  const cx = width * 0.5;
  const cy = height * 0.5;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";

  const frameKind: string = style.frameKind;
  if (frameKind === "siracusa-noir") {
    // 45° crimson razor glint on transient
    ctx.strokeStyle = hexToRgba(style.accent, impact * 0.44);
    ctx.lineWidth = 1.6 + impact * 1.4;
    const span = 120 + impact * 160;
    ctx.beginPath();
    ctx.moveTo(cx - span, cy + span * 0.55);
    ctx.lineTo(cx + span, cy - span * 0.55);
    ctx.stroke();
  } else if (
    frameKind === "apollo-orbital" ||
    frameKind === "aegir-abyssal" ||
    frameKind === "sami-aurora"
  ) {
    // Expanding optical/sonar horizon pulse ring
    const ringR = Math.min(width, height) * (0.28 + impact * 0.14);
    ctx.strokeStyle = hexToRgba(style.accent, impact * 0.34);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, -0.45 + Math.sin(t60) * 0.15, 0.45 + Math.sin(t60) * 0.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, Math.PI - 0.45, Math.PI + 0.45);
    ctx.stroke();
  } else if (
    frameKind === "babel-folio" ||
    frameKind === "laterano-liturgical" ||
    frameKind === "kjerag-glacier"
  ) {
    // Light-safe crisp margin hairline pulse ticks (no dark wash)
    const tick = 14 + impact * 12;
    ctx.strokeStyle = hexToRgba(style.accent, impact * 0.42);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(22, midY - tick);
    ctx.lineTo(22, midY + tick);
    ctx.moveTo(width - 22, midY - tick);
    ctx.lineTo(width - 22, midY + tick);
    ctx.stroke();
  } else {
    // PRTS / Endfield / Yan / Victoria / Kazimierz corner transient brackets
    const insetX = 28 + (1 - impact) * 10;
    const insetY = safeTop + 12 + (1 - impact) * 8;
    const leg = 18 + impact * 14;
    ctx.strokeStyle = hexToRgba(style.accent, impact * 0.5);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(insetX, insetY + leg);
    ctx.lineTo(insetX, insetY);
    ctx.lineTo(insetX + leg, insetY);
    ctx.moveTo(width - insetX - leg, insetY);
    ctx.lineTo(width - insetX, insetY);
    ctx.lineTo(width - insetX, insetY + leg);
    ctx.moveTo(insetX, safeBottom - 12 - leg);
    ctx.lineTo(insetX, safeBottom - 12);
    ctx.lineTo(insetX + leg, safeBottom - 12);
    ctx.moveTo(width - insetX - leg, safeBottom - 12);
    ctx.lineTo(width - insetX, safeBottom - 12);
    ctx.lineTo(width - insetX, safeBottom - 12 - leg);
    ctx.stroke();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// V7 Reusable AE Animation Micro-Widgets (Strictly Light-Safe)
// ---------------------------------------------------------------------------

/**
 * Animated AE corner lock brackets that slide inward and snap on `enterP` with beat flare.
 */
export function drawAnimatedCornerLockBrackets(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cornerLen: number,
  enterP: number,
  beatPulse: number,
  color: string,
  lineWidth = 1.6
): void {
  if (w <= 8 || h <= 8) return;
  const p = smoothstep(0, 1, clamp(enterP, 0, 1));
  if (p <= 0.01) return;

  const slideOut = (1 - p) * Math.min(26, Math.min(w, h) * 0.16);
  const flare = clamp(beatPulse, 0, 1) * 2.4;
  const off = slideOut - flare * 0.35;
  const leg = Math.min(Math.max(4, cornerLen) * (0.45 + 0.55 * p), w * 0.38, h * 0.38);

  const lx = x - off;
  const rx = x + w + off;
  const ty = y - off;
  const by = y + h + off;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= p;
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  // TL
  ctx.moveTo(lx, ty + leg);
  ctx.lineTo(lx, ty);
  ctx.lineTo(lx + leg, ty);
  // TR
  ctx.moveTo(rx - leg, ty);
  ctx.lineTo(rx, ty);
  ctx.lineTo(rx, ty + leg);
  // BR
  ctx.moveTo(rx, by - leg);
  ctx.lineTo(rx, by);
  ctx.lineTo(rx - leg, by);
  // BL
  ctx.moveTo(lx + leg, by);
  ctx.lineTo(lx, by);
  ctx.lineTo(lx, by - leg);
  ctx.stroke();
  ctx.restore();
}

/**
 * Breathing live status indicator dot + halo ring + crisp monospace label.
 */
export function drawLiveStatusBeacon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  accentColor: string,
  inkColor: string,
  t60: number,
  audioEnergy: number
): void {
  const safeEnergy = clamp(Number.isFinite(audioEnergy) ? audioEnergy : 0, 0, 1.2);
  const pulse = 0.5 + 0.5 * Math.sin(t60 * 3.8);
  const dotR = 2.8 + safeEnergy * 1.1;
  const haloR = dotR + 2.5 + pulse * 3.2;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";

  ctx.strokeStyle = hexToRgba(accentColor, 0.25 + 0.45 * (1 - pulse));
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(x, y, haloR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(x, y, dotR, 0, Math.PI * 2);
  ctx.fill();

  if (label && label.trim().length > 0) {
    ctx.font = buildArkFont("MONO_DATA", 9.5, 600);
    ctx.fillStyle = inkColor;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label.trim(), x + 10, y + 0.5);
  }

  ctx.restore();
}

/**
 * Miniature audio-reactive spectrum equalizer strip (strictly light-safe).
 */
export function drawMicroEqualizer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bars: readonly number[] | Float32Array,
  accentColor: string,
  accent2Color: string,
  mutedColor: string,
  count = 14
): void {
  if (w <= 10 || h <= 4) return;
  const n = Math.max(4, Math.min(32, Math.round(count)));
  const gap = 2;
  const barW = Math.max(1.5, (w - gap * (n - 1)) / n);

  ctx.save();
  ctx.globalCompositeOperation = "source-over";

  // Baseline rail
  ctx.fillStyle = hexToRgba(mutedColor, 0.32);
  ctx.fillRect(x, y + h - 1, w, 1);

  for (let i = 0; i < n; i += 1) {
    const srcIdx = bars.length > 0 ? Math.floor((i / n) * bars.length) : 0;
    const raw = bars.length > 0 ? (bars[srcIdx] ?? 0) : 0;
    const val = clamp(Number.isFinite(raw) ? raw : 0, 0.08, 1);
    const barH = Math.max(2, val * (h - 2));
    const bx = x + i * (barW + gap);
    const by = y + h - 1 - barH;
    ctx.fillStyle = val > 0.72 ? accent2Color : accentColor;
    ctx.fillRect(bx, by, barW, barH);
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// V8 Official-MV Graphic & Ornamental Primitives (Strictly Light-Safe)
// ---------------------------------------------------------------------------

/**
 * Deterministic 8×8 2D DataMatrix barcode with L-finder border and subtle live accent cells.
 */
export function drawDataMatrix2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  seed: number,
  inkColor: string,
  accentColor: string,
  stepIdx = 0
): void {
  if (size <= 4) return;
  const cells = 8;
  const cell = size / cells;
  const safeStep = Math.trunc(Number.isFinite(stepIdx) ? stepIdx : 0);

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  for (let r = 0; r < cells; r += 1) {
    for (let c = 0; c < cells; c += 1) {
      const isLeftFinder = c === 0;
      const isBottomFinder = r === cells - 1;
      const isTopClock = r === 0 && c % 2 === 0;
      const isRightClock = c === cells - 1 && r % 2 === 1;

      if (isLeftFinder || isBottomFinder || isTopClock || isRightClock) {
        ctx.fillStyle = inkColor;
        ctx.fillRect(x + c * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
        continue;
      }
      if (r === 0 || c === cells - 1) continue;

      const h = hash2D(seed + c * 31 + r * 7, r * 53 + c * 19);
      const liveFlip = hash2D(seed + safeStep * 13 + c * 17, r * 29);
      if (h > 0.88 && liveFlip > 0.45) {
        ctx.fillStyle = accentColor;
        ctx.fillRect(x + c * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
      } else if (h > 0.42) {
        ctx.fillStyle = inkColor;
        ctx.fillRect(x + c * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }
  }
  ctx.restore();
}

/**
 * Style-native horizontal ornamental divider expanding smoothly with `rev ∈ [0..1]`.
 */
export function drawStyleOrnamentDivider(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  style: ArkArtStyleSpec,
  rev: number,
  t60: number
): void {
  const p = smoothstep(0, 1, clamp(rev, 0, 1));
  const effW = width * p;
  if (effW <= 4) return;

  const midX = x + effW * 0.5;
  const frameKind: string = style.frameKind;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";

  if (frameKind === "siracusa-noir") {
    ctx.strokeStyle = hexToRgba(style.ink, 0.36);
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + effW, y);
    ctx.stroke();
    ctx.strokeStyle = style.accent;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(midX - 7, y + 5);
    ctx.lineTo(midX + 7, y - 5);
    ctx.stroke();
  } else if (frameKind === "yan-cartography") {
    ctx.strokeStyle = hexToRgba(style.accent2, 0.55);
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(x, y - 2);
    ctx.lineTo(midX - 10, y - 2);
    ctx.moveTo(x, y + 2);
    ctx.lineTo(midX - 10, y + 2);
    ctx.moveTo(midX + 10, y - 2);
    ctx.lineTo(x + effW, y - 2);
    ctx.moveTo(midX + 10, y + 2);
    ctx.lineTo(x + effW, y + 2);
    ctx.stroke();
    // Central square 回纹 medallion
    ctx.strokeStyle = style.accent;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(midX - 5, y - 5, 10, 10);
    ctx.strokeRect(midX - 2.2, y - 2.2, 4.4, 4.4);
  } else if (frameKind === "laterano-liturgical" || frameKind === "victoria-brass") {
    ctx.strokeStyle = hexToRgba(style.accent, 0.62);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y - 1.6);
    ctx.lineTo(midX - 11, y - 1.6);
    ctx.moveTo(midX + 11, y - 1.6);
    ctx.lineTo(x + effW, y - 1.6);
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(style.accent2, 0.36);
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 1.8);
    ctx.lineTo(midX - 11, y + 1.8);
    ctx.moveTo(midX + 11, y + 1.8);
    ctx.lineTo(x + effW - 8, y + 1.8);
    ctx.stroke();
    drawStarFinial4(ctx, midX, y, 6.2, style.accent);
  } else if (frameKind === "babel-folio" || frameKind === "kjerag-glacier") {
    ctx.strokeStyle = hexToRgba(style.ink, 0.35);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y - 1.5);
    ctx.lineTo(x + effW, y - 1.5);
    ctx.moveTo(x, y + 1.5);
    ctx.lineTo(x + effW, y + 1.5);
    ctx.stroke();
    ctx.fillStyle = style.accent;
    ctx.beginPath();
    ctx.moveTo(midX, y - 4.5);
    ctx.lineTo(midX + 4.5, y);
    ctx.lineTo(midX, y + 4.5);
    ctx.lineTo(midX - 4.5, y);
    ctx.closePath();
    ctx.fill();
  } else if (frameKind === "sami-aurora") {
    ctx.strokeStyle = hexToRgba(style.accent, 0.58);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    const segs = 16;
    for (let i = 0; i <= segs; i += 1) {
      const t = i / segs;
      const px = x + effW * t;
      const py = y + Math.sin(t * Math.PI * 3 + t60 * 1.6) * 2.8;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else if (frameKind === "apollo-orbital" || frameKind === "aegir-abyssal") {
    ctx.strokeStyle = hexToRgba(style.accent, 0.48);
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(midX - 9, y);
    ctx.moveTo(midX + 9, y);
    ctx.lineTo(x + effW, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(midX, y, 5.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = style.accent2;
    ctx.beginPath();
    ctx.arc(midX, y, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // PRTS / Endfield / Kazimierz stepped tactical rule + diamond node
    ctx.strokeStyle = hexToRgba(style.accent, 0.56);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(midX - 10, y);
    ctx.moveTo(midX + 10, y);
    ctx.lineTo(x + effW, y);
    ctx.stroke();
    drawOriginiumRhombus(ctx, midX, y, 4.8, { fill: style.accent });
  }

  ctx.restore();
}

/**
 * Animated 2-segment engineering / editorial callout leader line with progressive label reveal.
 */
export function drawAnimatedCalloutLeader(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  elbowX: number,
  elbowY: number,
  endX: number,
  label: string,
  accentColor: string,
  inkColor: string,
  enterP: number
): void {
  const p = smoothstep(0, 1, clamp(enterP, 0, 1));
  if (p <= 0.02) return;

  const p1 = clamp(p / 0.55, 0, 1);
  const p2 = clamp((p - 0.45) / 0.45, 0, 1);
  const labelAlpha = clamp((p - 0.58) / 0.42, 0, 1);

  ctx.save();
  ctx.globalCompositeOperation = "source-over";

  // Anchor pip + target ring
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(anchorX, anchorY, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hexToRgba(accentColor, 0.52);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(anchorX, anchorY, 5.2, 0, Math.PI * 2);
  ctx.stroke();

  // Segment 1: anchor -> elbow
  const curElbowX = anchorX + (elbowX - anchorX) * p1;
  const curElbowY = anchorY + (elbowY - anchorY) * p1;
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY);
  ctx.lineTo(curElbowX, curElbowY);
  if (p2 > 0.01) {
    const curEndX = elbowX + (endX - elbowX) * p2;
    ctx.lineTo(curEndX, elbowY);
  }
  ctx.stroke();

  if (label && labelAlpha > 0.02) {
    ctx.globalAlpha *= labelAlpha;
    ctx.font = buildArkFont("MONO_DATA", 9.5, 600);
    ctx.fillStyle = inkColor;
    ctx.textAlign = endX >= elbowX ? "right" : "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(label, endX, elbowY - 3);
  }

  ctx.restore();
}

/**
 * Precision graduated orbital / azimuth dial widget reactive to `t60` & `audio`.
 */
export function drawOrbitalDialWidget(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  t60: number,
  audio: ArkAudioFrame,
  accentColor: string,
  accent2Color: string,
  mutedColor: string
): void {
  const r = Math.max(8, radius);
  const spin = t60 * 0.42;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";

  // Outer graduated ring + 24 ticks
  ctx.strokeStyle = hexToRgba(mutedColor, 0.48);
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    const inner = r - (isMajor ? 5.5 : 2.8);
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.stroke();

  // Counter-rotating dashed inner ephemeris ring
  ctx.strokeStyle = hexToRgba(accentColor, 0.62);
  ctx.lineWidth = 1.1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.68, -spin, -spin + Math.PI * 1.5);
  ctx.stroke();
  ctx.setLineDash([]);

  // Sweeping pointer + apsis marker
  const pointerAng = spin * 1.35 + audio.bass * 0.45;
  const px = cx + Math.cos(pointerAng) * (r * 0.82);
  const py = cy + Math.sin(pointerAng) * (r * 0.82);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(px, py);
  ctx.stroke();

  ctx.fillStyle = accent2Color;
  ctx.beginPath();
  ctx.arc(px, py, 2.5 + audio.beatPulse * 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(cx, cy, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Embossed scalloped wax-seal / editorial crimson seal stamp.
 */
export function drawWaxSealStamp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  glyph: string,
  accentColor: string,
  bgColor: string,
  rot = -0.16
): void {
  const r = Math.max(8, radius);
  const verts = 20;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.translate(cx, cy);
  ctx.rotate(rot);

  // Scalloped organic wax perimeter
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  for (let i = 0; i <= verts; i += 1) {
    const a = (i / verts) * Math.PI * 2;
    const rad = r * (0.94 + 0.07 * Math.sin(a * 6 + 0.5) + 0.04 * Math.cos(a * 9));
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Inner debossed double seal rim
  ctx.strokeStyle = hexToRgba(bgColor, 0.78);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2);
  ctx.stroke();

  const ch = (glyph || "封").slice(0, 2);
  ctx.fillStyle = bgColor;
  ctx.font = buildArkFont("CJK_SERIF", Math.max(8, r * (ch.length > 1 ? 0.54 : 0.72)), 700);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(ch, 0, 0.5);

  ctx.restore();
}

/**
 * Clipped repeating traditional / architectural ornamental trim band.
 */
export function drawTraditionalPatternBand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  kind: "huiwen" | "quatrefoil" | "chevron-stream" | "rune-knot",
  color: string,
  accentColor: string,
  t60: number
): void {
  if (w <= 8 || h <= 4) return;
  const cell = Math.max(10, Math.min(24, h * 1.35));
  const midY = y + h * 0.5;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Subtle top/bottom border hairlines
  ctx.strokeStyle = hexToRgba(color, 0.38);
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(x, y + 0.5);
  ctx.lineTo(x + w, y + 0.5);
  ctx.moveTo(x, y + h - 0.5);
  ctx.lineTo(x + w, y + h - 0.5);
  ctx.stroke();

  if (kind === "huiwen") {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.0;
    const pad = Math.max(2, h * 0.16);
    const boxH = Math.max(4, h - pad * 2);
    for (let px = x + 2; px < x + w; px += cell) {
      ctx.strokeRect(px, y + pad, cell - 4, boxH);
      ctx.strokeStyle = accentColor;
      ctx.strokeRect(px + 2.5, y + pad + 2, Math.max(2, cell - 9), Math.max(2, boxH - 4));
      ctx.strokeStyle = color;
    }
  } else if (kind === "quatrefoil") {
    const r = Math.max(2.5, h * 0.28);
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.95;
    for (let px = x + cell * 0.5; px < x + w + cell * 0.5; px += cell) {
      ctx.beginPath();
      ctx.arc(px, midY, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = accentColor;
      ctx.fillRect(px - 1.2, midY - 1.2, 2.4, 2.4);
    }
  } else if (kind === "chevron-stream") {
    const shift = (((t60 * 28) % cell) + cell) % cell;
    const halfH = Math.max(2.5, h * 0.32);
    ctx.lineWidth = 1.25;
    let idx = 0;
    for (let px = x - cell + shift; px < x + w + cell; px += cell * 0.75) {
      ctx.strokeStyle = idx % 3 === 0 ? accentColor : color;
      ctx.beginPath();
      ctx.moveTo(px - 4, midY - halfH);
      ctx.lineTo(px + 3, midY);
      ctx.lineTo(px - 4, midY + halfH);
      ctx.stroke();
      idx += 1;
    }
  } else {
    // rune-knot: interlaced Nordic diamond chain
    const halfH = Math.max(2.5, h * 0.34);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.0;
    for (let px = x; px < x + w + cell; px += cell) {
      ctx.beginPath();
      ctx.moveTo(px, midY);
      ctx.lineTo(px + cell * 0.5, midY - halfH);
      ctx.lineTo(px + cell, midY);
      ctx.lineTo(px + cell * 0.5, midY + halfH);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = accentColor;
      ctx.fillRect(px + cell * 0.5 - 1, midY - 1, 2, 2);
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// V10 Official-MV Bespoke Ornamental & Atmospheric Primitives (Zero shadowBlur, Zero Gradients)
// ---------------------------------------------------------------------------

function traceGearWheel(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  pitchR: number,
  teeth: number,
  rot: number
): void {
  const outerR = pitchR * 1.12;
  const rootR = pitchR * 0.88;
  const step = (Math.PI * 2) / Math.max(6, teeth);
  ctx.beginPath();
  for (let i = 0; i < teeth; i += 1) {
    const a0 = rot + i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.5;
    const a3 = a0 + step * 0.72;
    const p0x = gx + Math.cos(a0) * rootR;
    const p0y = gy + Math.sin(a0) * rootR;
    if (i === 0) ctx.moveTo(p0x, p0y);
    else ctx.lineTo(p0x, p0y);
    ctx.lineTo(gx + Math.cos(a1) * outerR, gy + Math.sin(a1) * outerR);
    ctx.lineTo(gx + Math.cos(a2) * outerR, gy + Math.sin(a2) * outerR);
    ctx.lineTo(gx + Math.cos(a3) * rootR, gy + Math.sin(a3) * rootR);
  }
  ctx.closePath();
}

/**
 * Meshed counter-rotating toothed brass clockwork gear train (`VIC-09` & industrial bays).
 */
export function drawPrecisionGearTrain(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  baseRadius: number,
  color: string,
  accentColor: string,
  t60: number,
  alpha = 0.85
): void {
  const r1 = Math.max(12, baseRadius);
  const safeAlpha = clamp(alpha, 0, 1);
  if (safeAlpha <= 0.01) return;

  const teeth1 = 16;
  const teeth2 = 10;
  const teeth3 = 8;
  const r2 = r1 * (teeth2 / teeth1);
  const r3 = r1 * (teeth3 / teeth1);
  const spin1 = t60 * 0.26;
  const spin2 = -spin1 * (teeth1 / teeth2) + Math.PI / teeth2;
  const spin3 = spin1 * (teeth1 / teeth3);

  const ang2 = -0.52;
  const g2x = cx + Math.cos(ang2) * (r1 + r2);
  const g2y = cy + Math.sin(ang2) * (r1 + r2);
  const ang3 = 0.78;
  const g3x = cx + Math.cos(ang3) * (r1 + r3);
  const g3y = cy + Math.sin(ang3) * (r1 + r3);

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= safeAlpha;

  const drawSingleGear = (
    gx: number,
    gy: number,
    r: number,
    teeth: number,
    rot: number,
    strokeCol: string,
    hubCol: string
  ) => {
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.3;
    traceGearWheel(ctx, gx, gy, r, teeth, rot);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(gx, gy, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    // 4 spokes
    ctx.beginPath();
    for (let s = 0; s < 4; s += 1) {
      const a = rot + (s / 4) * Math.PI * 2;
      ctx.moveTo(gx + Math.cos(a) * r * 0.26, gy + Math.sin(a) * r * 0.26);
      ctx.lineTo(gx + Math.cos(a) * r * 0.72, gy + Math.sin(a) * r * 0.72);
    }
    ctx.stroke();

    ctx.strokeStyle = hubCol;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(gx, gy, r * 0.26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = hubCol;
    ctx.beginPath();
    ctx.arc(gx, gy, Math.max(2, r * 0.09), 0, Math.PI * 2);
    ctx.fill();
  };

  drawSingleGear(cx, cy, r1, teeth1, spin1, color, accentColor);
  drawSingleGear(g2x, g2y, r2, teeth2, spin2, hexToRgba(color, 0.82), accentColor);
  drawSingleGear(g3x, g3y, r3, teeth3, spin3, accentColor, color);

  ctx.restore();
}

/**
 * 12-petal Gothic cathedral rose window & Sankta halo tracery (strictly light-safe `source-over`).
 */
export function drawGothicRoseTracery(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  primaryColor: string,
  accentColor: string,
  accent2Color: string,
  t60: number,
  alpha = 0.85
): void {
  const r = Math.max(16, radius);
  const safeAlpha = clamp(alpha, 0, 1);
  if (safeAlpha <= 0.01) return;

  const spin = t60 * 0.032;
  const counterSpin = -t60 * 0.022;
  const petals = 12;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= safeAlpha;

  // Outer celestial astrolabe ring & 12-hour tick graduations
  ctx.strokeStyle = hexToRgba(accentColor, 0.42);
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.07, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 48; i += 1) {
    const a = counterSpin + (i / 48) * Math.PI * 2;
    const isMajor = i % 4 === 0;
    const r0 = r * (isMajor ? 0.99 : 1.025);
    const r1 = r * 1.07;
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
  }
  ctx.stroke();

  // 4 cardinal diamond stars along the outer halo orbital
  for (let c = 0; c < 4; c += 1) {
    const a = counterSpin + (c / 4) * Math.PI * 2;
    drawStarFinial4(
      ctx,
      cx + Math.cos(a) * (r * 1.07),
      cy + Math.sin(a) * (r * 1.07),
      r * 0.055,
      accentColor
    );
  }

  // 12 pointed Gothic petal arches with delicate champagne-gold & slate-lapis washes
  for (let i = 0; i < petals; i += 1) {
    const aMid = spin + ((i + 0.5) / petals) * Math.PI * 2;
    const a0 = spin + (i / petals) * Math.PI * 2;
    const a1 = spin + ((i + 1) / petals) * Math.PI * 2;
    const col = i % 2 === 0 ? accentColor : accent2Color;
    const tipX = cx + Math.cos(aMid) * (r * 0.9);
    const tipY = cy + Math.sin(aMid) * (r * 0.9);
    const ctrl0X = cx + Math.cos(a0) * (r * 0.62);
    const ctrl0Y = cy + Math.sin(a0) * (r * 0.62);
    const ctrl1X = cx + Math.cos(a1) * (r * 0.62);
    const ctrl1Y = cy + Math.sin(a1) * (r * 0.62);
    const base0X = cx + Math.cos(a0) * (r * 0.22);
    const base0Y = cy + Math.sin(a0) * (r * 0.22);
    const base1X = cx + Math.cos(a1) * (r * 0.22);
    const base1Y = cy + Math.sin(a1) * (r * 0.22);

    ctx.fillStyle = hexToRgba(col, i % 2 === 0 ? 0.08 : 0.055);
    ctx.beginPath();
    ctx.moveTo(base0X, base0Y);
    ctx.quadraticCurveTo(ctrl0X, ctrl0Y, tipX, tipY);
    ctx.quadraticCurveTo(ctrl1X, ctrl1Y, base1X, base1Y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = hexToRgba(primaryColor, 0.34);
    ctx.lineWidth = 0.85;
    ctx.stroke();
  }

  // 24 scalloped outer Gothic trefoil cusps around the perimeter molding
  ctx.strokeStyle = hexToRgba(primaryColor, 0.44);
  ctx.lineWidth = 0.95;
  for (let i = 0; i < 24; i += 1) {
    const a = spin + (i / 24) * Math.PI * 2;
    const qx = cx + Math.cos(a) * (r * 0.86);
    const qy = cy + Math.sin(a) * (r * 0.86);
    ctx.beginPath();
    ctx.arc(qx, qy, r * 0.085, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 12 primary & 12 secondary fine cathedral stone tracery ribs
  ctx.strokeStyle = hexToRgba(primaryColor, 0.38);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let i = 0; i < 24; i += 1) {
    const a = spin + (i / 24) * Math.PI * 2;
    const inner = i % 2 === 0 ? r * 0.2 : r * 0.54;
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.stroke();

  // Concentric burnished-gold & hairline rings
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.45;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(accentColor, 0.68);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.945, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.54, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(accent2Color, 0.58);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2);
  ctx.stroke();

  // Central 8-point Sankta radiant angel-star boss
  ctx.strokeStyle = hexToRgba(accentColor, 0.72);
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    ctx.moveTo(cx + Math.cos(a) * (r * 0.08), cy + Math.sin(a) * (r * 0.08));
    ctx.lineTo(cx + Math.cos(a) * (r * 0.2), cy + Math.sin(a) * (r * 0.2));
  }
  ctx.stroke();
  drawStarFinial4(ctx, cx, cy, r * 0.17, accentColor);
  drawStarFinial4(ctx, cx, cy, r * 0.09, primaryColor);

  ctx.restore();
}

/**
 * Rhine Lab / Lone Trail celestial constellation ephemeris chart.
 */
export function drawConstellationEphemeris(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  inkColor: string,
  accentColor: string,
  accent2Color: string,
  t60: number,
  alpha = 0.85
): void {
  const r = Math.max(18, radius);
  const safeAlpha = clamp(alpha, 0, 1);
  if (safeAlpha <= 0.01) return;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= safeAlpha;

  // Graduated outer azimuth circle (36 ticks)
  ctx.strokeStyle = hexToRgba(accentColor, 0.54);
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = hexToRgba(inkColor, 0.44);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * Math.PI * 2;
    const tick = i % 3 === 0 ? 7 : 3.2;
    ctx.moveTo(cx + Math.cos(a) * (r - tick), cy + Math.sin(a) * (r - tick));
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.stroke();

  // Twin inclined Kepler transfer ellipses
  ctx.strokeStyle = hexToRgba(accentColor, 0.42);
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.86, r * 0.36, -0.35 + t60 * 0.06, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(accent2Color, 0.45);
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.68, r * 0.28, 0.55 - t60 * 0.04, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Linked 6-star deterministic constellation graph
  const starPts: readonly [number, number][] = [
    [cx - r * 0.56, cy - r * 0.22],
    [cx - r * 0.24, cy - r * 0.44],
    [cx + r * 0.14, cy - r * 0.18],
    [cx + r * 0.48, cy - r * 0.34],
    [cx + r * 0.32, cy + r * 0.24],
    [cx - r * 0.18, cy + r * 0.38],
  ];
  ctx.strokeStyle = hexToRgba(inkColor, 0.38);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let i = 0; i < starPts.length; i += 1) {
    const [sx, sy] = starPts[i]!;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();

  for (let i = 0; i < starPts.length; i += 1) {
    const [sx, sy] = starPts[i]!;
    ctx.fillStyle = i % 2 === 0 ? accentColor : inkColor;
    ctx.beginPath();
    ctx.arc(sx, sy, i === 2 ? 3.2 : 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Orbiting probe beacon
  const orbAng = t60 * 0.65;
  const px =
    cx +
    Math.cos(orbAng) * r * 0.86 * Math.cos(-0.35) -
    Math.sin(orbAng) * r * 0.36 * Math.sin(-0.35);
  const py =
    cy +
    Math.cos(orbAng) * r * 0.86 * Math.sin(-0.35) +
    Math.sin(orbAng) * r * 0.36 * Math.cos(-0.35);
  ctx.fillStyle = accent2Color;
  ctx.beginPath();
  ctx.arc(px, py, 3.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Traditional Yan auspicious cloud scroll (`祥云`), horizontally mirrorable via `flipX`.
 */
export function drawChineseCloudScroll(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  color: string,
  alpha = 0.65,
  flipX = false
): void {
  const s = Math.max(0.15, scale);
  const safeAlpha = clamp(alpha, 0, 1);
  if (safeAlpha <= 0.01) return;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= safeAlpha;
  ctx.translate(x, y);
  ctx.scale(flipX ? -s : s, s);

  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Ruyi cloud head + trailing S-ribbon
  ctx.beginPath();
  ctx.moveTo(-48, 8);
  ctx.bezierCurveTo(-30, 8, -22, -16, -4, -14);
  ctx.bezierCurveTo(10, -12, 16, -24, 28, -18);
  ctx.bezierCurveTo(40, -12, 42, 4, 28, 8);
  ctx.bezierCurveTo(16, 12, 6, 4, -8, 12);
  ctx.bezierCurveTo(-18, 18, -32, 16, -42, 14);
  ctx.stroke();

  // Inner spiral curl
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(24, -6, 6.5, -Math.PI * 0.85, Math.PI * 0.8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-4, -3, 5.2, Math.PI * 0.15, Math.PI * 1.55);
  ctx.stroke();

  ctx.restore();
}

/**
 * Authentic 6-fold Kjerag dendritic snow crystal with twin branch tiers.
 */
export function drawDendriticSnowCrystal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  rotationRad = 0,
  alpha = 0.72
): void {
  const r = Math.max(5, radius);
  const safeAlpha = clamp(alpha, 0, 1);
  if (safeAlpha <= 0.01) return;

  // V23 Micro-mote fast LOD (r <= 12px): 2 crisp draw calls instead of 32+ sub-millimeter paths!
  // Hero/midground snowflakes (r > 12) keep 100% of the V19 3-tier jewel filigree craft.
  if (r <= 12) {
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha *= safeAlpha;
    ctx.translate(cx, cy);
    ctx.rotate(rotationRad);
    ctx.strokeStyle = hexToRgba(color, 0.82);
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      ctx.moveTo(0, 0);
      ctx.lineTo(ca * r, sa * r);
      const bx = ca * r * 0.56;
      const by = sa * r * 0.56;
      const twig = r * 0.28;
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a + 0.72) * twig, by + Math.sin(a + 0.72) * twig);
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a - 0.72) * twig, by + Math.sin(a - 0.72) * twig);
    }
    ctx.stroke();
    ctx.fillStyle = hexToRgba(color, 0.9);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1, r * 0.14), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // V19 Jewel-grade razor-fine crystalline ice filigree (strict stroke cap — NEVER thick cartoon sticks!)
  const primaryW = clamp(r * 0.011, 0.7, 2.2);
  const fineW = clamp(r * 0.0065, 0.45, 1.25);

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= safeAlpha;
  ctx.translate(cx, cy);
  ctx.rotate(rotationRad);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // 1. Translucent frosted hexagonal crystal core plate + dual engraved hexagonal rings
  const traceHex = (rad: number, rotOffset = 0) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + rotOffset;
      const hx = Math.cos(a) * rad;
      const hy = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
  };

  traceHex(r * 0.16);
  ctx.fillStyle = hexToRgba(color, 0.12);
  ctx.fill();
  ctx.strokeStyle = hexToRgba(color, 0.85);
  ctx.lineWidth = primaryW * 0.85;
  ctx.stroke();

  if (r >= 24) {
    traceHex(r * 0.3, Math.PI / 6);
    ctx.strokeStyle = hexToRgba(color, 0.52);
    ctx.lineWidth = fineW;
    ctx.stroke();

    // Inner 6-point crystalline prism star connecting core vertices
    ctx.strokeStyle = hexToRgba(color, 0.42);
    ctx.lineWidth = fineW * 0.85;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a0 = (i / 6) * Math.PI * 2;
      const a2 = ((i + 2) / 6) * Math.PI * 2;
      ctx.moveTo(Math.cos(a0) * r * 0.24, Math.sin(a0) * r * 0.24);
      ctx.lineTo(Math.cos(a2) * r * 0.24, Math.sin(a2) * r * 0.24);
    }
    ctx.stroke();
  }

  // 2. 6 primary crystalline spines + diamond arrow tips
  ctx.strokeStyle = hexToRgba(color, 0.9);
  ctx.lineWidth = primaryW;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    ctx.moveTo(ca * r * 0.08, sa * r * 0.08);
    ctx.lineTo(ca * r, sa * r);
  }
  ctx.stroke();

  // 3. 3-tier delicate 60° dendritic ice fern branches + tertiary micro-spurs on large crystals
  ctx.strokeStyle = hexToRgba(color, 0.72);
  ctx.lineWidth = fineW;
  ctx.beginPath();
  const tiers: readonly (readonly [number, number])[] =
    r >= 36
      ? [
          [0.38, r * 0.22],
          [0.6, r * 0.29],
          [0.8, r * 0.16],
        ]
      : [
          [0.46, r * 0.26],
          [0.74, r * 0.18],
        ];

  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const aL = a + Math.PI / 3;
    const aR = a - Math.PI / 3;

    for (let t = 0; t < tiers.length; t += 1) {
      const [frac, bLen] = tiers[t]!;
      const bx = ca * r * frac;
      const by = sa * r * frac;
      const lx = bx + Math.cos(aL) * bLen;
      const ly = by + Math.sin(aL) * bLen;
      const rx = bx + Math.cos(aR) * bLen;
      const ry = by + Math.sin(aR) * bLen;
      ctx.moveTo(bx, by);
      ctx.lineTo(lx, ly);
      ctx.moveTo(bx, by);
      ctx.lineTo(rx, ry);

      // Tertiary feathery ice micro-spurs on the longest middle branch for macro crystals
      if (r >= 44 && t === 1) {
        const subLen = bLen * 0.36;
        for (const [sx, sy, baseAng] of [
          [bx + (lx - bx) * 0.52, by + (ly - by) * 0.52, aL],
          [bx + (rx - bx) * 0.52, by + (ry - by) * 0.52, aR],
        ] as const) {
          ctx.moveTo(sx, sy);
          ctx.lineTo(
            sx + Math.cos(baseAng + Math.PI / 3) * subLen,
            sy + Math.sin(baseAng + Math.PI / 3) * subLen
          );
          ctx.moveTo(sx, sy);
          ctx.lineTo(
            sx + Math.cos(baseAng - Math.PI / 3) * subLen,
            sy + Math.sin(baseAng - Math.PI / 3) * subLen
          );
        }
      }
    }
  }
  ctx.stroke();

  // 4. Faceted diamond ice-crystal tips & mid-arm frost jewels (gives true luxury jewelry crispness)
  if (r >= 22) {
    const tipR = clamp(r * 0.045, 2.0, 10.5);
    ctx.fillStyle = hexToRgba(color, 0.24);
    ctx.strokeStyle = hexToRgba(color, 0.78);
    ctx.lineWidth = fineW * 0.9;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const nx = -sa;
      const ny = ca;
      const tipX = ca * r;
      const tipY = sa * r;
      ctx.beginPath();
      ctx.moveTo(tipX + ca * tipR * 0.4, tipY + sa * tipR * 0.4);
      ctx.lineTo(
        tipX - ca * tipR * 0.45 + nx * tipR * 0.48,
        tipY - sa * tipR * 0.45 + ny * tipR * 0.48
      );
      ctx.lineTo(tipX - ca * tipR * 1.15, tipY - sa * tipR * 1.15);
      ctx.lineTo(
        tipX - ca * tipR * 0.45 - nx * tipR * 0.48,
        tipY - sa * tipR * 0.45 - ny * tipR * 0.48
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Aegir abyssal bathymetric rotating sonar sweep overlay (gradient-free, 3-step wake + blips).
 */
export function drawSonarSweepOverlay(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  accentColor: string,
  inkColor: string,
  t60: number,
  alpha = 0.65
): void {
  const r = Math.max(16, radius);
  const safeAlpha = clamp(alpha, 0, 1);
  if (safeAlpha <= 0.01) return;

  const sweepAng = (t60 * 0.85) % (Math.PI * 2);

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= safeAlpha;

  // 4 concentric bathymetric range rings
  ctx.strokeStyle = hexToRgba(accentColor, 0.34);
  ctx.lineWidth = 0.95;
  for (let k = 1; k <= 4; k += 1) {
    ctx.beginPath();
    ctx.arc(cx, cy, (r * k) / 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cardinal crosshair ticks
  ctx.strokeStyle = hexToRgba(inkColor, 0.26);
  ctx.beginPath();
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx, cy + r);
  ctx.stroke();

  // 3-step gradient-free translucent sonar sweep wake
  for (let w = 0; w < 3; w += 1) {
    const startA = sweepAng - (w + 1) * 0.24;
    const endA = sweepAng - w * 0.24;
    ctx.fillStyle = hexToRgba(accentColor, 0.16 - w * 0.045);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, startA, endA);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp leading sweep needle
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(sweepAng) * r, cy + Math.sin(sweepAng) * r);
  ctx.stroke();

  // 3 deterministic abyssal contact blips pulsing as sweep passes
  const contacts: readonly [number, number][] = [
    [0.58, 0.9],
    [0.74, 2.7],
    [0.42, 4.8],
  ];
  for (const [rf, ang] of contacts) {
    const diff = (((sweepAng - ang) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const ping = clamp(1 - diff / 2.2, 0.18, 1);
    const bx = cx + Math.cos(ang) * r * rf;
    const by = cy + Math.sin(ang) * r * rf;
    ctx.fillStyle = hexToRgba(accentColor, ping * 0.9);
    ctx.beginPath();
    ctx.arc(bx, by, 2.2 + ping * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Babel museum-grade archival masking tape, photo-mount corners & broken postmark cancellation stamp.
 */
export function drawArchivalStampAndTape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  accentColor: string,
  inkColor: string,
  label: string,
  seed: number,
  alpha = 0.85
): void {
  if (w <= 20 || h <= 20) return;
  const safeAlpha = clamp(alpha, 0, 1);
  if (safeAlpha <= 0.01) return;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= safeAlpha;

  // 4 photo-mount corner triangles (◤◥◣◢)
  const cm = Math.min(14, Math.min(w, h) * 0.12);
  ctx.fillStyle = hexToRgba(inkColor, 0.56);
  // TL
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + cm, y);
  ctx.lineTo(x, y + cm);
  ctx.closePath();
  ctx.fill();
  // TR
  ctx.beginPath();
  ctx.moveTo(x + w, y);
  ctx.lineTo(x + w - cm, y);
  ctx.lineTo(x + w, y + cm);
  ctx.closePath();
  ctx.fill();
  // BR
  ctx.beginPath();
  ctx.moveTo(x + w, y + h);
  ctx.lineTo(x + w - cm, y + h);
  ctx.lineTo(x + w, y + h - cm);
  ctx.closePath();
  ctx.fill();
  // BL
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x + cm, y + h);
  ctx.lineTo(x, y + h - cm);
  ctx.closePath();
  ctx.fill();

  // Top-right translucent 45° archival masking tape strip
  ctx.save();
  ctx.translate(x + w - 16, y + 6);
  ctx.rotate(0.56 + (hash2D(seed, 19) - 0.5) * 0.14);
  ctx.fillStyle = hexToRgba(inkColor, 0.12);
  ctx.fillRect(-26, -6, 52, 13);
  ctx.fillStyle = "rgba(232, 224, 206, 0.72)";
  ctx.fillRect(-26, -7, 52, 12);
  ctx.restore();

  // Lower-right broken double-circle postmark stamp + wavy cancellation lines
  const stampR = Math.min(24, Math.min(w, h) * 0.18);
  const sx = x + w - stampR - 14;
  const sy = y + h - stampR - 10;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-0.18 + (hash2D(seed, 43) - 0.5) * 0.12);
  ctx.strokeStyle = hexToRgba(accentColor, 0.72);
  ctx.lineWidth = 1.4;
  for (const [a0, a1] of [
    [0.12, 1.45],
    [1.68, 3.0],
    [3.22, 4.55],
    [4.78, 6.08],
  ] as const) {
    ctx.beginPath();
    ctx.arc(0, 0, stampR, a0, a1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, stampR * 0.74, a0 + 0.08, a1 - 0.08);
    ctx.stroke();
  }
  // Wavy postal cancellation lines extending left of stamp
  ctx.strokeStyle = hexToRgba(inkColor, 0.34);
  ctx.lineWidth = 0.85;
  for (let l = -1; l <= 1; l += 1) {
    ctx.beginPath();
    ctx.moveTo(-stampR - 32, l * 5);
    ctx.quadraticCurveTo(-stampR - 20, l * 5 - 3, -stampR - 6, l * 5);
    ctx.stroke();
  }
  ctx.fillStyle = hexToRgba(accentColor, 0.85);
  ctx.font = buildArkFont("MONO_DATA", Math.max(7, stampR * 0.34), 700);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText((label || "ARCHIVE").slice(0, 10), 0, 0.5);
  ctx.restore();

  ctx.restore();
}

/**
 * Lightweight screen-space ambient drifting motes tailored per styleId (0..11).
 * Strictly gradient-free, zero `shadowBlur`, zero `setTransform`, 100% light-safe.
 */
export function drawAmbientDriftMotes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  styleId: number,
  inkColor: string,
  accentColor: string,
  accent2Color: string,
  t60: number,
  energy: number,
  isLight: boolean,
  reducedMotion: boolean
): void {
  if (reducedMotion || width <= 32 || height <= 32) return;
  const safeEnergy = clamp(Number.isFinite(energy) ? energy : 0, 0, 1.2);
  const count = 20;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";

  for (let i = 0; i < count; i += 1) {
    const h1 = hash2D(i * 37 + styleId * 13, 19);
    const h2 = hash2D(i * 59 + 7, styleId * 29 + 41);
    const h3 = hash2D(i * 83 + 11, 97);
    const speed = 14 + h3 * 22 + safeEnergy * 12;

    let x = (((h1 * width + Math.sin(t60 * 0.4 + i) * 28) % width) + width) % width;
    let y =
      (((h2 * height + t60 * speed * (styleId === 7 || styleId === 10 ? -0.7 : 0.6)) % height) +
        height) %
      height;
    const baseAlpha = (isLight ? 0.22 : 0.28) * (0.45 + 0.55 * Math.sin(t60 * 1.3 + i * 1.7));

    if (styleId === 4) {
      // SRC-04: fine 45° cinema rain needles
      x = (((h1 * width - t60 * speed * 1.8) % width) + width) % width;
      y = (((h2 * height + t60 * speed * 2.2) % height) + height) % height;
      ctx.strokeStyle = hexToRgba(h3 > 0.8 ? accentColor : inkColor, baseAlpha * 1.1);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 10, y + 14);
      ctx.stroke();
    } else if (styleId === 8) {
      // KJR-08: falling 6-point snow crystal specks (light-safe)
      drawDendriticSnowCrystal(
        ctx,
        x,
        y,
        4.5 + h3 * 4.5,
        h3 > 0.7 ? accent2Color : accentColor,
        t60 * 0.3 + i,
        baseAlpha * 1.25
      );
    } else if (styleId === 7) {
      // AEG-07: rising abyssal bubble rings
      ctx.strokeStyle = hexToRgba(h3 > 0.5 ? accentColor : accent2Color, baseAlpha * 1.2);
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(x, y, 2.2 + h3 * 4.2, 0, Math.PI * 2);
      ctx.stroke();
    } else if (styleId === 6 || styleId === 9) {
      // LTR-06 / VIC-09: floating 4-point gilded halo sparks (light-safe)
      drawStarFinial4(
        ctx,
        x,
        y,
        3.2 + h3 * 3.5,
        hexToRgba(h3 > 0.5 ? accentColor : accent2Color, baseAlpha * 1.2)
      );
    } else if (styleId === 5) {
      // YAN-05: drifting ink / celadon leaf motes
      ctx.fillStyle = hexToRgba(h3 > 0.7 ? accentColor : accent2Color, baseAlpha * 1.15);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t60 * 0.4 + h1 * Math.PI);
      ctx.fillRect(-4.5, -1, 9, 2);
      ctx.restore();
    } else if (styleId === 11) {
      // KZM-11: sharp neon arena speed sparks
      ctx.strokeStyle = hexToRgba(h3 > 0.5 ? accentColor : accent2Color, baseAlpha * 1.3);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(x - 5, y + 3);
      ctx.lineTo(x, y - 3);
      ctx.lineTo(x + 5, y + 3);
      ctx.stroke();
    } else {
      // PRTS / RL / BBL / EF / SAM: crisp atmospheric dust / optical glints
      ctx.fillStyle = hexToRgba(
        h3 > 0.6 ? accentColor : isLight ? inkColor : accent2Color,
        baseAlpha
      );
      const sz = 1.8 + h3 * 2.4;
      ctx.fillRect(x - sz * 0.5, y - sz * 0.5, sz, sz);
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// V11 Signature Architectural & Illustrated Craft Primitives (Zero shadowBlur, Light-Safe)
// ---------------------------------------------------------------------------

/**
 * Victorian royal velvet opera proscenium drape with scalloped pelmet swags,
 * vertical velvet pleat folds, braided gold tie-back cords & swaying tassels.
 */
export function drawVelvetProsceniumDrape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  primaryColor: string,
  accentColor: string,
  t60: number,
  alpha = 1
): void {
  if (w <= 4 || h <= 4 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= alpha;

  const sway = Math.sin(t60 * 0.85) * Math.min(8, w * 0.018);
  const drapeW = w * 0.28;
  const waistY = y + h * 0.56;
  const pelmetH = Math.min(h * 0.16, Math.max(14, w * 0.065));

  // Left & right swept velvet curtains with layered pleat folds
  for (const side of [-1, 1] as const) {
    const edgeX = side === -1 ? x : x + w;
    const innerTopX = edgeX - side * drapeW * 1.18;
    const waistX = edgeX - side * (drapeW * 0.42 + sway * side * 0.5);
    const hemInnerX = edgeX - side * (drapeW * 0.78 - sway * side * 0.4);

    // Base velvet body
    ctx.fillStyle = hexToRgba(primaryColor, 0.34);
    ctx.beginPath();
    ctx.moveTo(edgeX, y);
    ctx.lineTo(innerTopX, y);
    ctx.bezierCurveTo(
      innerTopX + side * drapeW * 0.18,
      y + h * 0.24,
      waistX - side * drapeW * 0.08,
      waistY - h * 0.12,
      waistX,
      waistY
    );
    ctx.quadraticCurveTo(waistX - side * drapeW * 0.22, y + h * 0.78, hemInnerX, y + h);
    ctx.lineTo(edgeX, y + h);
    ctx.closePath();
    ctx.fill();

    // Vertical sculpted velvet pleat ribs
    ctx.strokeStyle = hexToRgba(primaryColor, 0.42);
    ctx.lineWidth = 1.2;
    for (let f = 1; f <= 3; f += 1) {
      const frac = f / 4;
      const topFx = edgeX - side * drapeW * (1.08 - frac * 0.78);
      const midFx = edgeX - side * drapeW * (0.4 - frac * 0.26) + sway * 0.35;
      const botFx = edgeX - side * drapeW * (0.7 - frac * 0.48) - sway * 0.25;
      ctx.beginPath();
      ctx.moveTo(topFx, y + pelmetH * 0.45);
      ctx.quadraticCurveTo(midFx, waistY, botFx, y + h);
      ctx.stroke();
    }

    // Gold inner edge piping trim
    ctx.strokeStyle = hexToRgba(accentColor, 0.68);
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(innerTopX, y);
    ctx.bezierCurveTo(
      innerTopX + side * drapeW * 0.18,
      y + h * 0.24,
      waistX - side * drapeW * 0.08,
      waistY - h * 0.12,
      waistX,
      waistY
    );
    ctx.quadraticCurveTo(waistX - side * drapeW * 0.22, y + h * 0.78, hemInnerX, y + h);
    ctx.stroke();

    // Braided gold tie-back sash & pendant tassel at curtain waist
    const tieOuterX = edgeX;
    ctx.strokeStyle = hexToRgba(accentColor, 0.85);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(tieOuterX, waistY - h * 0.03);
    ctx.quadraticCurveTo((tieOuterX + waistX) * 0.5, waistY + h * 0.045, waistX, waistY);
    ctx.stroke();

    const tasselLen = Math.min(22, Math.max(8, h * 0.075));
    const tasselSwing = sway * 0.65;
    ctx.fillStyle = hexToRgba(accentColor, 0.85);
    ctx.beginPath();
    ctx.arc(waistX, waistY + 2, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(waistX, waistY + 4);
    ctx.lineTo(waistX - 3.2 + tasselSwing, waistY + 4 + tasselLen);
    ctx.lineTo(waistX + 3.2 + tasselSwing, waistY + 4 + tasselLen);
    ctx.closePath();
    ctx.fill();
  }

  // Scalloped upper proscenium pelmet / valance swags with gold bullion fringe
  const swagCount = 4;
  const swagW = w / swagCount;
  ctx.fillStyle = hexToRgba(primaryColor, 0.44);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  for (let s = swagCount - 1; s >= 0; s -= 1) {
    const sx1 = x + (s + 1) * swagW;
    const sx0 = x + s * swagW;
    const smx = (sx0 + sx1) * 0.5;
    ctx.quadraticCurveTo(smx, y + pelmetH * 1.45, sx0, y + pelmetH * 0.52);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = hexToRgba(accentColor, 0.72);
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  for (let s = 0; s < swagCount; s += 1) {
    const sx0 = x + s * swagW;
    const sx1 = sx0 + swagW;
    const smx = (sx0 + sx1) * 0.5;
    if (s === 0) ctx.moveTo(sx0, y + pelmetH * 0.52);
    ctx.quadraticCurveTo(smx, y + pelmetH * 1.45, sx1, y + pelmetH * 0.52);
  }
  ctx.stroke();

  ctx.restore();
}

/**
 * Kjerag Karlan catenary prayer-flag garland stretching from `(x1, y1)` to `(x2, y2)`
 * with sagging rope, evenly hung triangular/rectangular pennants & alpine wind flutter.
 */
export function drawPrayerFlagGarland(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  sag: number,
  colors: readonly string[],
  t60: number,
  alpha = 1
): void {
  if (alpha <= 0.005) return;
  const dist = Math.hypot(x2 - x1, y2 - y1);
  if (dist < 16) return;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= alpha;

  const palette = colors.length > 0 ? colors : ["#2A5F8A", "#B84A39", "#4A647A"];
  const mx = (x1 + x2) * 0.5;
  const my = (y1 + y2) * 0.5 + sag + Math.sin(t60 * 1.25) * Math.min(8, Math.abs(sag) * 0.14 + 3);

  // Prayer rope chord
  ctx.strokeStyle = hexToRgba(palette[0]!, 0.68);
  ctx.lineWidth = Math.max(1.1, Math.min(2.2, dist * 0.0022));
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(mx, my, x2, y2);
  ctx.stroke();

  // Evenly suspended swaying pennants along the quadratic catenary
  const count = Math.max(5, Math.min(18, Math.round(dist / 36)));
  const flagW = Math.max(6, Math.min(24, (dist / (count + 1)) * 0.62));
  const flagH = flagW * 1.38;

  for (let i = 1; i <= count; i += 1) {
    const t = i / (count + 1);
    const inv = 1 - t;
    const fx = inv * inv * x1 + 2 * inv * t * mx + t * t * x2;
    const fy = inv * inv * y1 + 2 * inv * t * my + t * t * y2;
    const dtx = 2 * inv * (mx - x1) + 2 * t * (x2 - mx);
    const dty = 2 * inv * (my - y1) + 2 * t * (y2 - my);
    const ropeAng = Math.atan2(dty, dtx);
    const flutter = Math.sin(t60 * 2.4 + i * 0.95) * 0.14;
    const col = palette[(i - 1) % palette.length]!;

    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(ropeAng * 0.45 + flutter);

    ctx.fillStyle = hexToRgba(col, 0.78);
    ctx.beginPath();
    if (i % 3 === 0) {
      // Pointed Karlan swallowtail pennant
      ctx.moveTo(-flagW * 0.5, 0);
      ctx.lineTo(flagW * 0.5, 0);
      ctx.lineTo(flagW * 0.45, flagH);
      ctx.lineTo(0, flagH * 0.76);
      ctx.lineTo(-flagW * 0.45, flagH);
    } else {
      // Classic rectangular woodblock prayer flag
      ctx.moveTo(-flagW * 0.5, 0);
      ctx.lineTo(flagW * 0.5, 0);
      ctx.lineTo(flagW * 0.44, flagH);
      ctx.lineTo(-flagW * 0.44, flagH);
    }
    ctx.closePath();
    ctx.fill();

    // Subtle inner hairline woodblock glyph bar
    ctx.strokeStyle = hexToRgba("#FFFFFF", 0.46);
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-flagW * 0.24, flagH * 0.34);
    ctx.lineTo(flagW * 0.24, flagH * 0.34);
    ctx.moveTo(-flagW * 0.16, flagH * 0.56);
    ctx.lineTo(flagW * 0.16, flagH * 0.56);
    ctx.stroke();

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Kazimierz Knight-Arena heraldic escutcheon crest with crossed jousting lances,
 * nested kinetic chevrons, 3-point crown finial & subtle telemetry ticks.
 */
export function drawHeraldicKnightCrest(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  accentColor: string,
  accent2Color: string,
  inkColor: string,
  t60: number,
  alpha = 1
): void {
  if (radius <= 6 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);

  const w = radius * 0.84;
  const topY = -radius * 0.78;
  const shoulderY = -radius * 0.22;
  const tipY = radius * 0.96;

  // Crossed ceremonial jousting lances behind escutcheon
  ctx.strokeStyle = hexToRgba(inkColor, 0.48);
  ctx.lineWidth = Math.max(1.2, radius * 0.028);
  ctx.beginPath();
  ctx.moveTo(-radius * 1.12, radius * 0.82);
  ctx.lineTo(radius * 1.12, -radius * 0.92);
  ctx.moveTo(radius * 1.12, radius * 0.82);
  ctx.lineTo(-radius * 1.12, -radius * 0.92);
  ctx.stroke();

  // Lance pennant tips
  ctx.fillStyle = hexToRgba(accent2Color, 0.72);
  for (const side of [-1, 1] as const) {
    ctx.beginPath();
    ctx.moveTo(side * radius * 1.12, -radius * 0.92);
    ctx.lineTo(side * radius * 0.92, -radius * 0.86);
    ctx.lineTo(side * radius * 1.02, -radius * 0.68);
    ctx.closePath();
    ctx.fill();
  }

  // Outer heraldic shield escutcheon silhouette
  ctx.fillStyle = hexToRgba(inkColor, 0.08);
  ctx.strokeStyle = hexToRgba(accentColor, 0.88);
  ctx.lineWidth = Math.max(1.5, radius * 0.036);
  ctx.beginPath();
  ctx.moveTo(0, topY - radius * 0.1);
  ctx.lineTo(w, topY + radius * 0.08);
  ctx.lineTo(w * 0.96, shoulderY);
  ctx.quadraticCurveTo(w * 0.84, radius * 0.56, 0, tipY);
  ctx.quadraticCurveTo(-w * 0.84, radius * 0.56, -w * 0.96, shoulderY);
  ctx.lineTo(-w, topY + radius * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner double-bevel escutcheon rule
  const inset = 0.82;
  ctx.strokeStyle = hexToRgba(accent2Color, 0.55);
  ctx.lineWidth = Math.max(0.9, radius * 0.018);
  ctx.beginPath();
  ctx.moveTo(0, (topY - radius * 0.1) * inset);
  ctx.lineTo(w * inset, (topY + radius * 0.08) * inset);
  ctx.lineTo(w * 0.96 * inset, shoulderY * inset);
  ctx.quadraticCurveTo(w * 0.84 * inset, radius * 0.56 * inset, 0, tipY * inset);
  ctx.quadraticCurveTo(
    -w * 0.84 * inset,
    radius * 0.56 * inset,
    -w * 0.96 * inset,
    shoulderY * inset
  );
  ctx.lineTo(-w * inset, (topY + radius * 0.08) * inset);
  ctx.closePath();
  ctx.stroke();

  // Triple nested neon knight chevrons inside shield
  const pulse = 0.72 + 0.28 * Math.sin(t60 * 3.2);
  for (let c = 0; c < 3; c += 1) {
    const cyOff = -radius * 0.24 + c * radius * 0.34;
    const span = w * (0.64 - c * 0.08);
    ctx.strokeStyle = hexToRgba(c === 1 ? accent2Color : accentColor, c === 1 ? 0.9 * pulse : 0.86);
    ctx.lineWidth = Math.max(1.5, radius * (0.046 - c * 0.008));
    ctx.beginPath();
    ctx.moveTo(-span, cyOff + radius * 0.24);
    ctx.lineTo(0, cyOff - radius * 0.16);
    ctx.lineTo(span, cyOff + radius * 0.24);
    ctx.stroke();
  }

  // 3-spike heraldic crown finial above shield
  const crownBaseY = topY - radius * 0.18;
  ctx.strokeStyle = hexToRgba(accentColor, 0.82);
  ctx.lineWidth = Math.max(1.1, radius * 0.024);
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, crownBaseY);
  ctx.lineTo(-w * 0.48, crownBaseY - radius * 0.22);
  ctx.lineTo(-w * 0.18, crownBaseY - radius * 0.09);
  ctx.lineTo(0, crownBaseY - radius * 0.32);
  ctx.lineTo(w * 0.18, crownBaseY - radius * 0.09);
  ctx.lineTo(w * 0.48, crownBaseY - radius * 0.22);
  ctx.lineTo(w * 0.42, crownBaseY);
  ctx.closePath();
  ctx.stroke();

  // Subtle side kinetic wing ticks
  ctx.strokeStyle = hexToRgba(inkColor, 0.42);
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  for (let k = -1; k <= 1; k += 1) {
    const ty = k * radius * 0.22;
    const len = radius * (k === 0 ? 0.26 : 0.16);
    ctx.moveTo(-w * 1.12, ty);
    ctx.lineTo(-w * 1.12 - len, ty);
    ctx.moveTo(w * 1.12, ty);
    ctx.lineTo(w * 1.12 + len, ty);
  }
  ctx.stroke();

  ctx.restore();
}

/**
 * Delicate copperplate botanical etching vignette (curved stem, alternating veined leaves,
 * tiny accent blossom pods & fine folio framing arc) — strictly light-safe & zero shadowBlur.
 */
export function drawBotanicalEtchingVignette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  inkColor: string,
  accentColor: string,
  seed: number,
  alpha = 1
): void {
  if (radius <= 6 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);

  const bend = (hash2D(seed * 17 + 3, 19) - 0.5) * radius * 0.55;
  const stemStartY = radius * 0.92;
  const stemEndY = -radius * 0.88;
  const stemEndX = bend * 0.55;

  // Fine oval botanical specimen plate hairline arc
  ctx.strokeStyle = hexToRgba(inkColor, 0.22);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.78, radius * 0.98, 0, -Math.PI * 0.78, Math.PI * 0.72);
  ctx.stroke();

  // Graceful curved main botanical stem
  ctx.strokeStyle = hexToRgba(inkColor, 0.62);
  ctx.lineWidth = Math.max(1.0, radius * 0.022);
  ctx.beginPath();
  ctx.moveTo(-bend * 0.25, stemStartY);
  ctx.quadraticCurveTo(bend, 0, stemEndX, stemEndY);
  ctx.stroke();

  // Alternating fine-veined copperplate leaves along the stem
  const leafPairs = 5;
  for (let i = 1; i <= leafPairs; i += 1) {
    const t = i / (leafPairs + 1);
    const inv = 1 - t;
    const sx = inv * inv * (-bend * 0.25) + 2 * inv * t * bend + t * t * stemEndX;
    const sy = inv * inv * stemStartY + t * t * stemEndY;
    const side = i % 2 === 0 ? 1 : -1;
    const leafLen = radius * (0.44 - Math.abs(t - 0.45) * 0.32);
    const leafW = leafLen * 0.34;
    const leafAng =
      (side === 1 ? -0.58 : Math.PI + 0.58) + (hash2D(seed + i * 23, 41) - 0.5) * 0.24;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(leafAng);

    // Leaf silhouette
    ctx.fillStyle = hexToRgba(inkColor, 0.06);
    ctx.strokeStyle = hexToRgba(inkColor, 0.56);
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(leafLen * 0.48, -leafW, leafLen, 0);
    ctx.quadraticCurveTo(leafLen * 0.48, leafW, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Central midrib & delicate copperplate lateral veins
    ctx.strokeStyle = hexToRgba(inkColor, 0.36);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(leafLen * 0.88, 0);
    for (let v = 1; v <= 3; v += 1) {
      const vx = leafLen * (v * 0.22);
      ctx.moveTo(vx, 0);
      ctx.lineTo(vx + leafLen * 0.12, -leafW * 0.45);
      ctx.moveTo(vx, 0);
      ctx.lineTo(vx + leafLen * 0.12, leafW * 0.45);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Delicate accent blossom buds / archival seed pods at apex & upper nodes
  const budPoints: readonly [number, number, number][] = [
    [stemEndX, stemEndY, 3.2],
    [stemEndX + radius * 0.16, stemEndY + radius * 0.18, 2.5],
    [stemEndX - radius * 0.15, stemEndY + radius * 0.26, 2.3],
  ];
  for (const [bx, by, br] of budPoints) {
    const scaledR = Math.max(1.8, (br / 40) * radius);
    ctx.strokeStyle = hexToRgba(inkColor, 0.44);
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(stemEndX, stemEndY + radius * 0.22);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.fillStyle = hexToRgba(accentColor, 0.76);
    ctx.beginPath();
    ctx.arc(bx, by, scaledR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// V12 Precision Architectural Ornaments (Zero shadowBlur, Zero setTransform, Light-Safe)
// ---------------------------------------------------------------------------

/**
 * Bank-note / horological guilloché spirograph rosette with counter-rotating interlaced
 * epitrochoid filigree petals, double bezel hairlines & center jewel.
 */
export function drawGuillocheRosette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  primaryColor: string,
  accentColor: string,
  t60: number,
  alpha = 1
): void {
  if (radius <= 4 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);

  const spin = t60 * 0.06;

  // Outer fine double bezel rings
  ctx.strokeStyle = hexToRgba(primaryColor, 0.42);
  ctx.lineWidth = Math.max(0.75, radius * 0.02);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = hexToRgba(accentColor, 0.34);
  ctx.lineWidth = Math.max(0.55, radius * 0.014);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.88, 0, Math.PI * 2);
  ctx.stroke();

  // Outer interlaced spirograph wave (12-lobe guilloché ribbon)
  const steps = 96;
  ctx.strokeStyle = hexToRgba(primaryColor, 0.52);
  ctx.lineWidth = Math.max(0.7, radius * 0.018);
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const theta = (i / steps) * Math.PI * 2;
    const rWave = radius * (0.72 + 0.14 * Math.cos(theta * 12 + spin));
    const px = Math.cos(theta) * rWave;
    const py = Math.sin(theta) * rWave;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Counter-rotating inner ellipse petal lattice
  ctx.strokeStyle = hexToRgba(accentColor, 0.48);
  ctx.lineWidth = Math.max(0.65, radius * 0.016);
  const petals = 8;
  for (let p = 0; p < petals; p += 1) {
    const ang = (p / petals) * Math.PI - spin * 0.7;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.76, radius * 0.24, ang, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Inner concentric compass ring & center jewel pip
  ctx.strokeStyle = hexToRgba(primaryColor, 0.48);
  ctx.lineWidth = Math.max(0.65, radius * 0.016);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = hexToRgba(accentColor, 0.78);
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.5, radius * 0.09), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Precision machined vernier caliber rail (horizontal or vertical) with graduated
 * major/minor ticks, animated sliding vernier carriage & diamond datum index.
 */
export function drawVernierCaliberRail(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  vertical: boolean,
  accentColor: string,
  inkColor: string,
  t60: number,
  alpha = 1
): void {
  if (length <= 16 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (vertical) {
    ctx.rotate(Math.PI * 0.5);
  }

  // Main datum spine hairline
  ctx.strokeStyle = hexToRgba(inkColor, 0.48);
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(length, 0);
  ctx.stroke();

  // Graduated 1mm / 5mm / 10mm ticks
  const tickStep = Math.max(5, Math.min(10, length / 24));
  const tickCount = Math.floor(length / tickStep);
  ctx.strokeStyle = hexToRgba(inkColor, 0.42);
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  for (let i = 0; i <= tickCount; i += 1) {
    const tx = i * tickStep;
    const h = i % 10 === 0 ? 9.5 : i % 5 === 0 ? 6.5 : 3.5;
    ctx.moveTo(tx, 0);
    ctx.lineTo(tx, h);
  }
  ctx.stroke();

  // Animated sliding vernier carriage & sub-scale
  const cursorNorm = 0.5 + Math.sin(t60 * 0.48) * 0.3;
  const cx = cursorNorm * length;
  const jawHalf = Math.min(18, length * 0.11);

  ctx.strokeStyle = hexToRgba(accentColor, 0.85);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(cx - jawHalf, -7, jawHalf * 2, 6.5);

  ctx.strokeStyle = hexToRgba(accentColor, 0.62);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let s = -2; s <= 2; s += 1) {
    const sx = cx + s * (jawHalf * 0.4);
    ctx.moveTo(sx, -7);
    ctx.lineTo(sx, -2.5);
  }
  ctx.stroke();

  // Crisp diamond pointer index on datum rail
  ctx.fillStyle = hexToRgba(accentColor, 0.92);
  ctx.beginPath();
  ctx.moveTo(cx, -1.5);
  ctx.lineTo(cx + 3.2, 2);
  ctx.lineTo(cx, 5.5);
  ctx.lineTo(cx - 3.2, 2);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Astronomical 5-phase lunar / eclipse progression strip centered at `(cx, cy)` spanning `width`,
 * with meridian spine, flanking ticks, waxing/full/waning silhouettes & delicate eclipse halo.
 */
export function drawCelestialPhaseStrip(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  inkColor: string,
  accentColor: string,
  t60: number,
  alpha = 1
): void {
  if (width <= 24 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= alpha;

  const halfW = width * 0.5;
  const orbR = Math.max(3.4, Math.min(8.5, width * 0.048));
  const step = (width * 0.72) / 4;

  // Fine meridian connecting rule & end ticks
  ctx.strokeStyle = hexToRgba(inkColor, 0.34);
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, cy);
  ctx.lineTo(cx + halfW, cy);
  ctx.moveTo(cx - halfW, cy - orbR * 0.65);
  ctx.lineTo(cx - halfW, cy + orbR * 0.65);
  ctx.moveTo(cx + halfW, cy - orbR * 0.65);
  ctx.lineTo(cx + halfW, cy + orbR * 0.65);
  ctx.stroke();

  // 5 celestial phase orbs
  for (let m = 0; m < 5; m += 1) {
    const ox = cx + (m - 2) * step;
    const isCenter = m === 2;
    const r = isCenter ? orbR * 1.18 : orbR;

    ctx.strokeStyle = hexToRgba(isCenter ? accentColor : inkColor, isCenter ? 0.82 : 0.56);
    ctx.lineWidth = isCenter ? 1.2 : 0.95;
    ctx.beginPath();
    ctx.arc(ox, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    if (isCenter) {
      // Full lunar / eclipse core + animated concentric orbital halo glint
      ctx.fillStyle = hexToRgba(accentColor, 0.82);
      ctx.beginPath();
      ctx.arc(ox, cy, r * 0.72, 0, Math.PI * 2);
      ctx.fill();

      const haloR = r * 1.52;
      ctx.strokeStyle = hexToRgba(accentColor, 0.42);
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.arc(ox, cy, haloR, 0, Math.PI * 2);
      ctx.stroke();

      const glintA = t60 * 0.55;
      ctx.fillStyle = hexToRgba(accentColor, 0.88);
      ctx.beginPath();
      ctx.arc(ox + Math.cos(glintA) * haloR, cy + Math.sin(glintA) * haloR, 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (m === 1 || m === 3) {
      // Half / gibbous phase fill
      ctx.fillStyle = hexToRgba(inkColor, 0.62);
      ctx.beginPath();
      ctx.arc(
        ox,
        cy,
        r * 0.92,
        m === 1 ? Math.PI * 0.5 : -Math.PI * 0.5,
        m === 1 ? Math.PI * 1.5 : Math.PI * 0.5
      );
      ctx.closePath();
      ctx.fill();
    } else {
      // Thin crescent / new-moon rim highlight
      ctx.strokeStyle = hexToRgba(accentColor, 0.54);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(
        ox,
        cy,
        r * 0.76,
        m === 0 ? Math.PI * 0.68 : -Math.PI * 0.32,
        m === 0 ? Math.PI * 1.32 : Math.PI * 0.32
      );
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Broadcast / anime kinetic radial focus speed-lines radiating between `innerR` and `outerR`,
 * alternating tapered needles and fine velocity streaks driven by `t60` and `energy`.
 */
export function drawKineticSpeedBurst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  accentColor: string,
  accent2Color: string,
  t60: number,
  energy: number,
  alpha = 1
): void {
  if (outerR <= innerR + 4 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= alpha;

  const clampedEnergy = Math.max(0, Math.min(1, Number.isFinite(energy) ? energy : 0));
  const span = outerR - innerR;
  const rays = 28;
  const spin = t60 * 0.09;

  for (let i = 0; i < rays; i += 1) {
    const h1 = hash2D(i * 19 + 7, 31);
    const h2 = hash2D(i * 43 + 13, 67);
    const ang = (i / rays) * Math.PI * 2 + (h1 - 0.5) * 0.08 + spin;
    const pulse = 0.72 + 0.28 * Math.sin(t60 * 3.4 + i * 1.7);
    const r0 = innerR + span * (0.04 + h2 * 0.28) * (1 - clampedEnergy * 0.18);
    const r1 = innerR + span * (0.58 + h1 * 0.42) * (0.88 + clampedEnergy * 0.16);
    const col = i % 3 === 0 ? accent2Color : accentColor;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);

    if (i % 4 === 0) {
      // Tapered broadcast speed wedge needle
      const halfSpread = 0.016 + h2 * 0.012;
      ctx.fillStyle = hexToRgba(col, 0.34 * pulse);
      ctx.beginPath();
      ctx.moveTo(cx + ca * r0, cy + sa * r0);
      ctx.lineTo(cx + Math.cos(ang - halfSpread) * r1, cy + Math.sin(ang - halfSpread) * r1);
      ctx.lineTo(cx + Math.cos(ang + halfSpread) * r1, cy + Math.sin(ang + halfSpread) * r1);
      ctx.closePath();
      ctx.fill();
    } else {
      // Crisp radial velocity hairline
      ctx.strokeStyle = hexToRgba(col, (0.28 + h1 * 0.24) * pulse);
      ctx.lineWidth = i % 2 === 0 ? 1.3 : 0.85;
      ctx.beginPath();
      ctx.moveTo(cx + ca * r0, cy + sa * r0);
      ctx.lineTo(cx + ca * r1, cy + sa * r1);
      ctx.stroke();
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// V13 Sculptural & Organic Anti-Box Primitives (Zero shadowBlur, Zero setTransform, Light-Safe)
// ---------------------------------------------------------------------------

/**
 * Flowing multi-strand calligraphic silk ribbon curving organically from `(x1, y1)` to `(x2, y2)`
 * with tapered translucent veil body, primary & counter-phased accent silk filaments, and pearl ends.
 */
export function drawFlowingSilkRibbon(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  amplitude: number,
  color: string,
  accentColor: string,
  t60: number,
  alpha = 1
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 12 || alpha <= 0.005) return;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= alpha;

  const nx = -dy / dist;
  const ny = dx / dist;
  const steps = 28;
  const phase = t60 * 0.72;
  const amp = Number.isFinite(amplitude) ? amplitude : 24;

  // Tapered translucent silk veil polygon between upper & lower wave envelopes
  const upperPts: Array<[number, number]> = [];
  const lowerPts: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const env = Math.sin(t * Math.PI);
    const bx = x1 + dx * t;
    const by = y1 + dy * t;
    const wave =
      (Math.sin(t * Math.PI * 2 + phase) * 0.72 +
        Math.cos(t * Math.PI * 3.5 - phase * 0.6) * 0.28) *
      amp *
      env;
    const thickness = (3.5 + Math.abs(amp) * 0.16) * env;
    upperPts.push([bx + nx * (wave + thickness), by + ny * (wave + thickness)]);
    lowerPts.push([bx + nx * (wave - thickness), by + ny * (wave - thickness)]);
  }

  ctx.fillStyle = hexToRgba(color, 0.14);
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const [px, py] = upperPts[i]!;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  for (let i = steps; i >= 0; i -= 1) {
    const [px, py] = lowerPts[i]!;
    ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Primary sweeping silk spine
  ctx.strokeStyle = hexToRgba(color, 0.62);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const [px, py] = upperPts[i]!;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Counter-phased gilded / accent silk filament
  ctx.strokeStyle = hexToRgba(accentColor, 0.56);
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const env = Math.sin(t * Math.PI);
    const bx = x1 + dx * t;
    const by = y1 + dy * t;
    const wave2 = Math.sin(t * Math.PI * 2.4 - phase * 0.85 + 0.9) * amp * 0.82 * env;
    const px = bx + nx * wave2;
    const py = by + ny * wave2;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Delicate terminal pearl beads at ribbon anchors
  ctx.fillStyle = hexToRgba(accentColor, 0.72);
  ctx.beginPath();
  ctx.arc(x1, y1, 2.2, 0, Math.PI * 2);
  ctx.moveTo(x2 + 2.2, y2);
  ctx.arc(x2, y2, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Art-Nouveau / Baroque sculptural scroll arch centered at `(cx, cy)` spanning `w x h`,
 * featuring double-ribbed ogee crown curves, symmetric shoulder S-volutes & diamond keystone.
 */
export function drawBaroqueScrollArch(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  primaryColor: string,
  accentColor: string,
  t60: number,
  alpha = 1
): void {
  if (w <= 16 || h <= 16 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);

  const hw = w * 0.5;
  const hh = h * 0.5;
  const springY = -hh * 0.16;
  const pulse = 0.84 + 0.16 * Math.sin(t60 * 1.1);

  // Outer sculpted ogee / pointed Art-Nouveau arch silhouette (open bottom, no rigid box!)
  ctx.strokeStyle = hexToRgba(primaryColor, 0.62);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-hw, hh * 0.88);
  ctx.bezierCurveTo(-hw, springY, -hw * 0.68, -hh * 0.82, 0, -hh);
  ctx.bezierCurveTo(hw * 0.68, -hh * 0.82, hw, springY, hw, hh * 0.88);
  ctx.stroke();

  // Inner concentric filigree arch rib
  const iw = hw * 0.89;
  const ih = hh * 0.89;
  ctx.strokeStyle = hexToRgba(accentColor, 0.44);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-iw, ih * 0.82);
  ctx.bezierCurveTo(-iw, springY * 0.9, -iw * 0.62, -ih * 0.78, 0, -ih);
  ctx.bezierCurveTo(iw * 0.62, -ih * 0.78, iw, springY * 0.9, iw, ih * 0.82);
  ctx.stroke();

  // Symmetric upper shoulder S-scroll volutes & lower capital curls
  const voluteR = Math.max(5, Math.min(26, Math.min(hw, hh) * 0.19));
  for (const side of [-1, 1] as const) {
    const sx = side * hw * 0.78;
    const sy = -hh * 0.54;

    // Sweeping shoulder scroll curl
    ctx.strokeStyle = hexToRgba(accentColor, 0.66);
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(side * hw * 0.96, springY);
    ctx.bezierCurveTo(
      side * hw * 1.06,
      sy + voluteR * 0.4,
      sx + side * voluteR * 0.7,
      sy - voluteR * 0.85,
      sx,
      sy
    );
    ctx.quadraticCurveTo(
      sx - side * voluteR * 0.55,
      sy + voluteR * 0.55,
      sx + side * voluteR * 0.22,
      sy + voluteR * 0.28
    );
    ctx.stroke();

    // Lower base flourish scroll
    const bx = side * hw;
    const by = hh * 0.88;
    ctx.strokeStyle = hexToRgba(primaryColor, 0.52);
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(
      bx - side * voluteR * 0.9,
      by + voluteR * 0.35,
      bx - side * voluteR * 1.35,
      by - voluteR * 0.28
    );
    ctx.stroke();
  }

  // Crown diamond keystone & delicate floral finial rays
  const keyR = Math.max(4, Math.min(12, Math.min(hw, hh) * 0.095));
  ctx.fillStyle = hexToRgba(accentColor, 0.82 * pulse);
  ctx.beginPath();
  ctx.moveTo(0, -hh - keyR * 1.15);
  ctx.lineTo(keyR * 0.62, -hh);
  ctx.lineTo(0, -hh + keyR * 1.15);
  ctx.lineTo(-keyR * 0.62, -hh);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = hexToRgba(primaryColor, 0.48);
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-keyR * 2.2, -hh + keyR * 0.3);
  ctx.quadraticCurveTo(0, -hh - keyR * 0.6, keyR * 2.2, -hh + keyR * 0.3);
  ctx.stroke();

  ctx.restore();
}

/**
 * Handmade cotton-rag paper silhouette with organic deckled perimeter (zero sharp fillRect/strokeRect).
 */
export function drawOrganicDeckleSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fillColor: string,
  strokeColor: string,
  seed: number,
  alpha = 1
): void {
  if (w <= 8 || h <= 8 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= alpha;

  const segsX = Math.max(8, Math.min(20, Math.round(w / 24)));
  const segsY = Math.max(8, Math.min(20, Math.round(h / 24)));
  const jitter = Math.min(4.2, Math.max(1.2, Math.min(w, h) * 0.012));

  const pts: Array<[number, number]> = [];
  // Top edge (left -> right)
  for (let i = 0; i < segsX; i += 1) {
    const t = i / segsX;
    const n = (hash2D(seed * 13 + i * 17, 7) - 0.5) * 2 * jitter;
    const edgeDamp = Math.sin(t * Math.PI) * 0.7 + 0.3;
    pts.push([x + t * w, y + n * edgeDamp]);
  }
  // Right edge (top -> bottom)
  for (let i = 0; i < segsY; i += 1) {
    const t = i / segsY;
    const n = (hash2D(seed * 29 + 11, i * 23 + 3) - 0.5) * 2 * jitter;
    const edgeDamp = Math.sin(t * Math.PI) * 0.7 + 0.3;
    pts.push([x + w + n * edgeDamp, y + t * h]);
  }
  // Bottom edge (right -> left)
  for (let i = 0; i < segsX; i += 1) {
    const t = i / segsX;
    const n = (hash2D(seed * 41 + i * 19, 31) - 0.5) * 2 * jitter;
    const edgeDamp = Math.sin(t * Math.PI) * 0.7 + 0.3;
    pts.push([x + (1 - t) * w, y + h + n * edgeDamp]);
  }
  // Left edge (bottom -> top)
  for (let i = 0; i < segsY; i += 1) {
    const t = i / segsY;
    const n = (hash2D(seed * 53 + 19, i * 37 + 13) - 0.5) * 2 * jitter;
    const edgeDamp = Math.sin(t * Math.PI) * 0.7 + 0.3;
    pts.push([x + n * edgeDamp, y + (1 - t) * h]);
  }

  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 1) {
    const [px, py] = pts[i]!;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  if (fillColor) {
    ctx.fillStyle = fillColor;
    ctx.fill();
  }
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 0.95;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Sweeping tilted astronomical astrolabe elliptical orbit with outer vernier degree ticks,
 * ascending/descending node pips & smoothly gliding orbital satellite beacon.
 */
export function drawOrbitalAstrolabeArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  tiltRad: number,
  primaryColor: string,
  accentColor: string,
  t60: number,
  alpha = 1
): void {
  if (rx <= 8 || ry <= 4 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  ctx.rotate(tiltRad);

  // Main elliptical orbital ring
  ctx.strokeStyle = hexToRgba(primaryColor, 0.54);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Outer broken calibration arcs (two opposing quadrants)
  ctx.strokeStyle = hexToRgba(accentColor, 0.44);
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 1.07, ry * 1.07, 0, -0.55, 0.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 1.07, ry * 1.07, 0, Math.PI - 0.55, Math.PI + 0.85);
  ctx.stroke();

  // Graduated radial astrolabe degree ticks along outer quadrants
  ctx.strokeStyle = hexToRgba(primaryColor, 0.46);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let i = -3; i <= 4; i += 1) {
    for (const baseA of [0.15, Math.PI + 0.15] as const) {
      const a = baseA + i * 0.16;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const innerScale = i % 2 === 0 ? 0.96 : 1.0;
      ctx.moveTo(ca * rx * innerScale, sa * ry * innerScale);
      ctx.lineTo(ca * rx * 1.08, sa * ry * 1.08);
    }
  }
  ctx.stroke();

  // Ascending & descending node rings at major axis apsides
  ctx.strokeStyle = hexToRgba(accentColor, 0.72);
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.arc(-rx, 0, 3.2, 0, Math.PI * 2);
  ctx.moveTo(rx + 3.2, 0);
  ctx.arc(rx, 0, 3.2, 0, Math.PI * 2);
  ctx.stroke();

  // Gliding luminous satellite beacon & trailing short arc
  const satA = t60 * 0.38;
  const sx = Math.cos(satA) * rx;
  const sy = Math.sin(satA) * ry;
  ctx.strokeStyle = hexToRgba(accentColor, 0.78);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, satA - 0.34, satA);
  ctx.stroke();

  ctx.fillStyle = hexToRgba(accentColor, 0.92);
  ctx.beginPath();
  ctx.arc(sx, sy, 3.0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// ===========================================================================
// V14 CINEMATIC SCULPTURAL, ORGANIC & ATMOSPHERIC PRIMITIVES
// ===========================================================================

/**
 * V14 Gothic Pointed Arch (Ogive) with pierced quatrefoil apex tracery,
 * twin lancet cusp ribs, and glowing keystone starburst. Zero boxy corners.
 */
export function drawGothicPointedArchTracery(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  width: number,
  height: number,
  primaryColor: string,
  accentColor: string,
  t60: number,
  alpha = 1
): void {
  if (width <= 16 || height <= 16 || alpha <= 0.005) return;
  const hw = width * 0.5;
  const springY = topY + Math.min(height * 0.42, hw * 0.92);
  const botY = topY + height;

  ctx.save();
  ctx.globalAlpha *= alpha;

  // Outer pointed ogive silhouette
  ctx.strokeStyle = hexToRgba(primaryColor, 0.56);
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(cx - hw, botY);
  ctx.lineTo(cx - hw, springY);
  ctx.quadraticCurveTo(cx - hw * 0.92, topY + (springY - topY) * 0.22, cx, topY);
  ctx.quadraticCurveTo(cx + hw * 0.92, topY + (springY - topY) * 0.22, cx + hw, springY);
  ctx.lineTo(cx + hw, botY);
  ctx.stroke();

  // Inner concentric filigree molding
  const inset = Math.min(11, hw * 0.085);
  const ihw = Math.max(8, hw - inset);
  ctx.strokeStyle = hexToRgba(accentColor, 0.44);
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(cx - ihw, botY);
  ctx.lineTo(cx - ihw, springY + inset * 0.3);
  ctx.quadraticCurveTo(
    cx - ihw * 0.9,
    topY + inset * 1.15 + (springY - topY) * 0.24,
    cx,
    topY + inset * 1.25
  );
  ctx.quadraticCurveTo(
    cx + ihw * 0.9,
    topY + inset * 1.15 + (springY - topY) * 0.24,
    cx + ihw,
    springY + inset * 0.3
  );
  ctx.lineTo(cx + ihw, botY);
  ctx.stroke();

  // Pierced quatrefoil oculus nestled beneath the apex
  const oculusR = Math.min(hw * 0.22, (springY - topY) * 0.34, 24);
  const oculusY = topY + oculusR * 1.65 + inset;
  if (oculusR >= 6) {
    ctx.strokeStyle = hexToRgba(accentColor, 0.58);
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.arc(cx, oculusY, oculusR, 0, Math.PI * 2);
    ctx.stroke();

    const rot = t60 * 0.14;
    for (let i = 0; i < 4; i += 1) {
      const a = rot + (i * Math.PI) / 2;
      const lx = cx + Math.cos(a) * (oculusR * 0.44);
      const ly = oculusY + Math.sin(a) * (oculusR * 0.44);
      ctx.beginPath();
      ctx.arc(lx, ly, oculusR * 0.36, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Keystone 4-point starburst finial at apex
  const pulse = 0.85 + Math.sin(t60 * 1.8) * 0.15;
  drawStarFinial4(ctx, cx, topY, Math.min(9, hw * 0.06) * pulse, accentColor);

  // Subtle curved springer capitals
  ctx.strokeStyle = hexToRgba(accentColor, 0.5);
  ctx.lineWidth = 1.0;
  for (const side of [-1, 1] as const) {
    const sx = cx + side * hw;
    ctx.beginPath();
    ctx.moveTo(sx - side * 7, springY);
    ctx.quadraticCurveTo(sx, springY - 5, sx + side * 5, springY + 3);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * V14 Organic Sumi-e / Celadon Ink-Wash Cloud & Mountain Mist Ribbon.
 * Multi-layered smooth cubic-Bezier crests with luminous gilded contour highlights.
 */
export function drawInkWashCloudRibbon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  inkColor: string,
  goldEdgeColor: string,
  t60: number,
  seed = 1,
  alpha = 1
): void {
  if (width <= 20 || height <= 8 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha *= alpha;

  const layers = 3;
  for (let layer = 0; layer < layers; layer += 1) {
    const layerFrac = layer / layers;
    const baseY = y + layerFrac * height * 0.42;
    const amp = height * (0.36 - layerFrac * 0.08);
    const drift = t60 * (0.28 + layer * 0.11) + seed * 1.7 + layer * 2.1;

    ctx.beginPath();
    ctx.moveTo(x, baseY + amp * 1.1);
    const lobes = 5;
    const segW = width / lobes;
    for (let i = 0; i < lobes; i += 1) {
      const x0 = x + i * segW;
      const x1 = x0 + segW;
      const crestH =
        amp *
        (0.55 + 0.45 * Math.sin(drift + i * 1.35 + layer * 0.9)) *
        Math.sin(((i + 0.5) / lobes) * Math.PI);
      const cp1x = x0 + segW * 0.28;
      const cp1y = baseY - crestH;
      const cp2x = x0 + segW * 0.72;
      const cp2y = baseY - crestH * 0.88;
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x1, baseY + amp * 0.35);
    }
    ctx.lineTo(x + width, y + height);
    ctx.lineTo(x, y + height);
    ctx.closePath();

    const grad = ctx.createLinearGradient(x, baseY - amp, x, y + height);
    grad.addColorStop(0, hexToRgba(inkColor, 0.24 - layer * 0.05));
    grad.addColorStop(0.55, hexToRgba(inkColor, 0.11 - layer * 0.02));
    grad.addColorStop(1, hexToRgba(inkColor, 0));
    ctx.fillStyle = grad;
    ctx.fill();

    // Fine gilded contour along the topmost mist crest
    if (layer === 0) {
      ctx.strokeStyle = hexToRgba(goldEdgeColor, 0.42);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x, baseY + amp * 0.4);
      for (let i = 0; i < lobes; i += 1) {
        const x0 = x + i * segW;
        const x1 = x0 + segW;
        const crestH =
          amp *
          (0.55 + 0.45 * Math.sin(drift + i * 1.35)) *
          Math.sin(((i + 0.5) / lobes) * Math.PI);
        ctx.bezierCurveTo(
          x0 + segW * 0.28,
          baseY - crestH,
          x0 + segW * 0.72,
          baseY - crestH * 0.88,
          x1,
          baseY + amp * 0.35
        );
      }
      ctx.stroke();
    }
  }

  ctx.restore();
}

export type SculptedCornerVariant =
  | "gothic-scroll"
  | "celestial-arc"
  | "calligraphy-wave"
  | "crystalline-facet";

/**
 * V14 Sculpted Organic Corner Flourish — replaces boxy L-brackets & square frame corners
 * with bespoke volute scrolls, astrolabe arcs, tapered ink waves, or crystalline facet needles.
 */
export function drawSculptedCornerFlourish(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  flipX: 1 | -1,
  flipY: 1 | -1,
  variant: SculptedCornerVariant,
  primaryColor: string,
  accentColor: string,
  t60: number,
  alpha = 1
): void {
  if (size <= 4 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(flipX, flipY);

  const breathe = 1 + Math.sin(t60 * 1.2) * 0.03;
  const s = size * breathe;

  if (variant === "gothic-scroll") {
    // Sweeping Baroque/Gothic volute S-scroll along both axes + trefoil jewel
    ctx.strokeStyle = hexToRgba(primaryColor, 0.72);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, s);
    ctx.bezierCurveTo(0, s * 0.35, s * 0.12, s * 0.12, s * 0.35, s * 0.08);
    ctx.bezierCurveTo(s * 0.65, 0, s * 0.88, s * 0.05, s, 0);
    ctx.stroke();

    // Inner counter-scroll
    ctx.strokeStyle = hexToRgba(accentColor, 0.56);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(s * 0.14, s * 0.68);
    ctx.quadraticCurveTo(s * 0.16, s * 0.18, s * 0.68, s * 0.14);
    ctx.stroke();

    // Spiral curl terminals
    ctx.beginPath();
    ctx.arc(s * 0.24, s * 0.24, s * 0.09, 0, Math.PI * 1.65);
    ctx.stroke();
    drawStarFinial4(ctx, s * 0.08, s * 0.08, Math.max(3.5, s * 0.12), accentColor);
  } else if (variant === "celestial-arc") {
    // Astrolabe quarter-ring with radial vernier ticks & orbiting node
    ctx.strokeStyle = hexToRgba(primaryColor, 0.64);
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(s * 0.85, s * 0.85, s * 0.85, Math.PI, Math.PI * 1.5);
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(accentColor, 0.48);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(s * 0.85, s * 0.85, s * 0.68, Math.PI + 0.1, Math.PI * 1.5 - 0.1);
    ctx.stroke();

    for (let i = 0; i <= 4; i += 1) {
      const a = Math.PI + (i / 4) * (Math.PI * 0.5);
      const r0 = s * 0.78;
      const r1 = s * (i % 2 === 0 ? 0.93 : 0.89);
      ctx.beginPath();
      ctx.moveTo(s * 0.85 + Math.cos(a) * r0, s * 0.85 + Math.sin(a) * r0);
      ctx.lineTo(s * 0.85 + Math.cos(a) * r1, s * 0.85 + Math.sin(a) * r1);
      ctx.stroke();
    }
    const dotA = Math.PI + (Math.sin(t60 * 0.9) * 0.5 + 0.5) * Math.PI * 0.5;
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.arc(
      s * 0.85 + Math.cos(dotA) * s * 0.68,
      s * 0.85 + Math.sin(dotA) * s * 0.68,
      2.4,
      0,
      Math.PI * 2
    );
    ctx.fill();
  } else if (variant === "calligraphy-wave") {
    // Organic brush-tapered ink-cloud corner sweep
    ctx.fillStyle = hexToRgba(primaryColor, 0.62);
    ctx.beginPath();
    ctx.moveTo(0, s);
    ctx.quadraticCurveTo(s * 0.04, s * 0.18, s * 0.22, s * 0.08);
    ctx.quadraticCurveTo(s * 0.56, 0, s, 0);
    ctx.quadraticCurveTo(s * 0.52, s * 0.08, s * 0.25, s * 0.17);
    ctx.quadraticCurveTo(s * 0.12, s * 0.34, 0, s);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = hexToRgba(accentColor, 0.68);
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(s * 0.18, s * 0.54);
    ctx.bezierCurveTo(s * 0.22, s * 0.26, s * 0.36, s * 0.2, s * 0.58, s * 0.16);
    ctx.stroke();

    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.arc(s * 0.14, s * 0.14, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // "crystalline-facet": Razor-beveled diamond needles & prismatic refraction edge
    ctx.strokeStyle = hexToRgba(primaryColor, 0.72);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, s);
    ctx.lineTo(s * 0.06, s * 0.24);
    ctx.lineTo(s * 0.24, s * 0.06);
    ctx.lineTo(s, 0);
    ctx.stroke();

    // Inner faceted shard diamond
    ctx.fillStyle = hexToRgba(accentColor, 0.26);
    ctx.strokeStyle = hexToRgba(accentColor, 0.78);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(s * 0.15, s * 0.06);
    ctx.lineTo(s * 0.28, s * 0.15);
    ctx.lineTo(s * 0.15, s * 0.28);
    ctx.lineTo(s * 0.06, s * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * V14 Shattered Prism & Crystal Shards — floating faceted polygonal shards with
 * dual-tone refraction highlights and subtle beat-reactive specular glint.
 */
export function drawShatteredPrismShards(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radiusX: number,
  radiusY: number,
  primaryColor: string,
  accentColor: string,
  t60: number,
  beatEnergy: number,
  count = 9,
  seed = 17,
  alpha = 1
): void {
  if (radiusX <= 12 || radiusY <= 12 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha *= alpha;

  const safeCount = Math.max(3, Math.min(18, Math.round(count)));
  for (let i = 0; i < safeCount; i += 1) {
    const u = hash2D(seed * 31 + i * 7, 13);
    const v = hash2D(seed * 19 + i * 11, 29);
    const angle = (i / safeCount) * Math.PI * 2 + u * 0.55 + t60 * (0.04 + (i % 3) * 0.015);
    const dist = 0.72 + v * 0.34;
    const sx = cx + Math.cos(angle) * radiusX * dist;
    const sy = cy + Math.sin(angle) * radiusY * dist + Math.sin(t60 * 1.1 + i * 1.7) * 5;
    const shardLen = (10 + u * 16) * (1 + beatEnergy * 0.16);
    const shardW = shardLen * (0.28 + v * 0.16);
    const rot = angle + Math.PI * 0.25 + Math.sin(t60 * 0.7 + i) * 0.14;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);

    // Split two-facet diamond prism
    ctx.beginPath();
    ctx.moveTo(0, -shardLen);
    ctx.lineTo(shardW, 0);
    ctx.lineTo(0, shardLen * 0.68);
    ctx.lineTo(-shardW, 0);
    ctx.closePath();
    ctx.fillStyle = hexToRgba(i % 2 === 0 ? primaryColor : accentColor, 0.14 + beatEnergy * 0.08);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(i % 2 === 0 ? accentColor : primaryColor, 0.56);
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Central specular ridge facet
    ctx.beginPath();
    ctx.moveTo(0, -shardLen);
    ctx.lineTo(0, shardLen * 0.68);
    ctx.strokeStyle = hexToRgba(accentColor, 0.38 + beatEnergy * 0.22);
    ctx.lineWidth = 0.65;
    ctx.stroke();

    ctx.restore();
  }

  ctx.restore();
}

/**
 * V14 Tapered Calligraphic & Filigree Horizontal Divider — replaces flat straight fillRect rules
 * with gracefully tapered brush/foil strokes, curved twin tendrils, and a central jewel finial.
 */
export function drawCalligraphicBrushDivider(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  primaryColor: string,
  accentColor: string,
  t60: number,
  alpha = 1
): void {
  if (width <= 16 || alpha <= 0.005) return;
  const hw = width * 0.5;
  ctx.save();
  ctx.globalAlpha *= alpha;

  // Tapered needle body (thick at center, razor-thin at ends)
  const midThick = Math.min(2.6, Math.max(1.2, width * 0.0045));
  ctx.fillStyle = hexToRgba(primaryColor, 0.72);
  ctx.beginPath();
  ctx.moveTo(cx - hw, cy);
  ctx.quadraticCurveTo(cx - hw * 0.35, cy - midThick, cx, cy - midThick * 0.45);
  ctx.quadraticCurveTo(cx + hw * 0.35, cy - midThick, cx + hw, cy);
  ctx.quadraticCurveTo(cx + hw * 0.35, cy + midThick, cx, cy + midThick * 0.45);
  ctx.quadraticCurveTo(cx - hw * 0.35, cy + midThick, cx - hw, cy);
  ctx.closePath();
  ctx.fill();

  // Delicate curved filigree wings flanking center
  const wingSpan = Math.min(48, hw * 0.34);
  ctx.strokeStyle = hexToRgba(accentColor, 0.58);
  ctx.lineWidth = 0.9;
  for (const side of [-1, 1] as const) {
    ctx.beginPath();
    ctx.moveTo(cx + side * 9, cy);
    ctx.bezierCurveTo(
      cx + side * (wingSpan * 0.45),
      cy - 7,
      cx + side * (wingSpan * 0.78),
      cy + 6,
      cx + side * wingSpan,
      cy - 1.5
    );
    ctx.stroke();
  }

  // Central breathing 4-point diamond jewel
  const r = 4.8 + Math.sin(t60 * 2.2) * 0.7;
  drawStarFinial4(ctx, cx, cy, r, accentColor);

  ctx.restore();
}

/**
 * V14 Cinematic Depth-of-Field Bokeh Motes & Floating Embers — adds subtle 35mm movie
 * atmospheric depth and organic living particles without expensive shadowBlur.
 */
export function drawCinematicBokehMotes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  primaryColor: string,
  accentColor: string,
  t60: number,
  beatEnergy: number,
  count = 16,
  seed = 41,
  alpha = 0.65
): void {
  if (width <= 16 || height <= 16 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha *= alpha;

  const safeCount = Math.max(4, Math.min(28, Math.round(count)));
  for (let i = 0; i < safeCount; i += 1) {
    const ux = hash2D(seed + i * 17, 5);
    const uy = hash2D(seed + i * 23, 19);
    const ur = hash2D(seed + i * 31, 47);

    const speedY = 6 + ur * 14;
    const driftX = Math.sin(t60 * (0.35 + ur * 0.4) + i * 2.1) * (16 + ur * 26);
    const px = (((ux * width + driftX) % width) + width) % width;
    const py = (((uy * height - t60 * speedY) % height) + height) % height;

    const twinkle = 0.45 + 0.55 * Math.sin(t60 * (1.2 + ur * 1.8) + i * 3.1);
    const radius = (2.2 + ur * 8.5) * (1 + beatEnergy * 0.14);
    const color = i % 3 === 0 ? accentColor : primaryColor;

    // Soft outer bokeh halo ring
    ctx.fillStyle = hexToRgba(color, (0.07 + beatEnergy * 0.04) * twinkle);
    ctx.beginPath();
    ctx.arc(px, py, radius * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Crisp luminous core mote
    ctx.fillStyle = hexToRgba(color, (0.34 + beatEnergy * 0.16) * twinkle);
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1.1, radius * 0.42), 0, Math.PI * 2);
    ctx.fill();

    // Occasional 4-point cinema glint on brightest motes
    if (i % 5 === 0 && twinkle > 0.72) {
      drawStarFinial4(ctx, px, py, radius * 0.95, accentColor);
    }
  }

  ctx.restore();
}

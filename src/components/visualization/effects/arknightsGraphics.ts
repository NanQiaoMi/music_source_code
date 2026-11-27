/**
 * Arknights / Hypergryph Graphic Primitives (G1–G9), 2.5D Pinhole Projection,
 * 3D Wireframe Originium Octahedron (`proj3D`), Pre-Baked 45° Halftone Tile,
 * and Multi-Octave Zero-Moiré Blueprint Grid.
 */

import {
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

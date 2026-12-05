import {
  CANTO_CRESCENT_PATH,
  CANTO_EMBLEM_CENTER,
  CANTO_ORBIT_NODES,
  CANTO_SPEARS,
  type CantoSpear,
} from "./cantoEmblemPaths";

/**
 * Derived geometry for Canto's G2-A emblem (viewBox 0 0 100 100, center O = (56, 50)).
 * Everything here is computed from the single source of truth in cantoEmblemPaths.ts,
 * so Logo.tsx, public/logo.svg and the splash final frame cannot drift apart.
 */

export interface Point2D {
  x: number;
  y: number;
}

export interface SpearAnatomy {
  id: string;
  tier: CantoSpear["tier"];
  delayOrder: number;
  d: string;
  /** Midpoint of the two base anchors — the pivot the spear grows out of. */
  base: Point2D;
  tip: Point2D;
  angleDeg: number;
}

const DEG_TO_RAD = Math.PI / 180;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function polarFromCenter(radius: number, angleDeg: number): Point2D {
  const rad = angleDeg * DEG_TO_RAD;
  return {
    x: round2(CANTO_EMBLEM_CENTER.x + radius * Math.cos(rad)),
    y: round2(CANTO_EMBLEM_CENTER.y + radius * Math.sin(rad)),
  };
}

/**
 * Parses a spear path of form `M a1x a1y Q c1x c1y tx ty Q c2x c2y a2x a2y Z`.
 */
export function parseQuadraticSpearPath(d: string): {
  anchor1: Point2D;
  control1: Point2D;
  tip: Point2D;
  control2: Point2D;
  anchor2: Point2D;
} {
  const match = d.match(
    /^M\s+([-\d.]+)\s+([-\d.]+)\s+Q\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+Q\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+Z$/
  );
  if (!match) {
    throw new Error(`Unexpected Canto spear path format: ${d}`);
  }
  return {
    anchor1: { x: Number(match[1]), y: Number(match[2]) },
    control1: { x: Number(match[3]), y: Number(match[4]) },
    tip: { x: Number(match[5]), y: Number(match[6]) },
    control2: { x: Number(match[7]), y: Number(match[8]) },
    anchor2: { x: Number(match[9]), y: Number(match[10]) },
  };
}

/** Extracts the inner sanctuary radius & cusp endpoints from CANTO_CRESCENT_PATH. */
function parseCrescentInnerArc(d: string): {
  innerRadius: number;
  upperCusp: Point2D;
  lowerCusp: Point2D;
  apertureHalfAngleDeg: number;
} {
  const arcMatch = d.match(
    /([-\d.]+)\s+([-\d.]+)\s+A\s+([-\d.]+)\s+([-\d.]+)\s+0\s+1\s+0\s+([-\d.]+)\s+([-\d.]+)\s+Z$/
  );
  if (!arcMatch) {
    throw new Error("Unexpected Canto crescent inner arc format");
  }
  const upperCusp: Point2D = { x: Number(arcMatch[1]), y: Number(arcMatch[2]) };
  const innerRadius = Number(arcMatch[3]);
  const lowerCusp: Point2D = { x: Number(arcMatch[5]), y: Number(arcMatch[6]) };
  const halfAngle =
    Math.atan2(Math.abs(upperCusp.y - CANTO_EMBLEM_CENTER.y), upperCusp.x - CANTO_EMBLEM_CENTER.x) /
    DEG_TO_RAD;

  return { innerRadius, upperCusp, lowerCusp, apertureHalfAngleDeg: round2(halfAngle) };
}

const CRESCENT_INNER = parseCrescentInnerArc(CANTO_CRESCENT_PATH);

export const CANTO_CONCENTRIC_RADII = {
  innerSanctuary: CRESCENT_INNER.innerRadius, // 16.80
  innerOrbit: 27.2, // R2 / R1 ≈ φ
  outerOrbit: 33.0, // star-nodes sit on R = 33.0 at ±54°
} as const;

/** West-most x of the crescent's outer contour (thickest point of the spine). */
const CRESCENT_OUTER_WEST_X = 32.0;

export const CANTO_CRESCENT_GEOMETRY = {
  upperCusp: CRESCENT_INNER.upperCusp,
  lowerCusp: CRESCENT_INNER.lowerCusp,
  apertureHalfAngleDeg: CRESCENT_INNER.apertureHalfAngleDeg, // 42.0°
  outerWestX: CRESCENT_OUTER_WEST_X,
} as const;

/**
 * Two-circle "lune" that approximates the sculpted crescent: a disc whose west edge
 * touches x = 32 and which passes through both cusps, minus the R16.8 sanctuary circle.
 * Solving |(cx - d) - cusp| = R and (cx - d) - R = 32 gives the disc below; the splash
 * uses it for the boolean-subtraction beat before swapping in the real path.
 */
function solveLuneDisc(): { cx: number; cy: number; r: number } {
  const o = CANTO_EMBLEM_CENTER;
  const reach = o.x - CRESCENT_OUTER_WEST_X; // d + R = 24
  const dx = CRESCENT_INNER.upperCusp.x - o.x;
  const dy = CRESCENT_INNER.upperCusp.y - o.y;
  // (dx + d)^2 + dy^2 = (reach - d)^2  →  d = (reach^2 - dx^2 - dy^2) / (2 * (dx + reach))
  const d = (reach * reach - dx * dx - dy * dy) / (2 * (dx + reach));
  return { cx: round2(o.x - d), cy: o.y, r: round2(reach - d) };
}

export const CANTO_LUNE = {
  disc: solveLuneDisc(),
  hole: { cx: CANTO_EMBLEM_CENTER.x, cy: CANTO_EMBLEM_CENTER.y, r: CRESCENT_INNER.innerRadius },
} as const;

export const CANTO_SPEAR_ANATOMY: readonly SpearAnatomy[] = CANTO_SPEARS.map((spear) => {
  const parsed = parseQuadraticSpearPath(spear.d);
  const dx = parsed.tip.x - CANTO_EMBLEM_CENTER.x;
  const dy = parsed.tip.y - CANTO_EMBLEM_CENTER.y;
  return {
    id: spear.id,
    tier: spear.tier,
    delayOrder: spear.delayOrder,
    d: spear.d,
    base: {
      x: round2((parsed.anchor1.x + parsed.anchor2.x) / 2),
      y: round2((parsed.anchor1.y + parsed.anchor2.y) / 2),
    },
    tip: parsed.tip,
    angleDeg: round2(Math.atan2(dy, dx) / DEG_TO_RAD),
  };
});

/**
 * Closed calligraphic arc whose thickness tapers to needle tips at both ends,
 * matching the sculpted hairline arcs in `scripts/make-icon.py`.
 */
export function buildTaperedOrbitArcPath(
  radius: number,
  halfWidth: number,
  startAngleDeg: number,
  endAngleDeg: number,
  steps = 96
): string {
  const outerPts: Point2D[] = [];
  const innerPts: Point2D[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const rad = (startAngleDeg + (endAngleDeg - startAngleDeg) * t) * DEG_TO_RAD;
    const taper = Math.min(1, Math.pow(Math.sin(Math.PI * t) * 4.2, 1.15));
    const hw = halfWidth * taper;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    outerPts.push({
      x: round2(CANTO_EMBLEM_CENTER.x + cos * (radius + hw)),
      y: round2(CANTO_EMBLEM_CENTER.y + sin * (radius + hw)),
    });
    innerPts.push({
      x: round2(CANTO_EMBLEM_CENTER.x + cos * (radius - hw)),
      y: round2(CANTO_EMBLEM_CENTER.y + sin * (radius - hw)),
    });
  }

  const commands: string[] = [`M ${outerPts[0].x.toFixed(2)} ${outerPts[0].y.toFixed(2)}`];
  for (let i = 1; i < outerPts.length; i++) {
    commands.push(`L ${outerPts[i].x.toFixed(2)} ${outerPts[i].y.toFixed(2)}`);
  }
  for (let i = innerPts.length - 2; i >= 1; i--) {
    commands.push(`L ${innerPts[i].x.toFixed(2)} ${innerPts[i].y.toFixed(2)}`);
  }
  commands.push("Z");
  return commands.join(" ");
}

/** Sculpted 4-pointed concave star (`✦`) built from quadratic Beziers. */
export function describeConcaveStarPath(
  cx: number,
  cy: number,
  radiusX: number,
  radiusY: number,
  waistRatio = 0.19
): string {
  const wx = radiusX * waistRatio;
  const wy = radiusY * waistRatio;
  const top = `${cx.toFixed(2)} ${(cy - radiusY).toFixed(2)}`;
  const right = `${(cx + radiusX).toFixed(2)} ${cy.toFixed(2)}`;
  const bottom = `${cx.toFixed(2)} ${(cy + radiusY).toFixed(2)}`;
  const left = `${(cx - radiusX).toFixed(2)} ${cy.toFixed(2)}`;

  const qNE = `${(cx + wx).toFixed(2)} ${(cy - wy).toFixed(2)}`;
  const qSE = `${(cx + wx).toFixed(2)} ${(cy + wy).toFixed(2)}`;
  const qSW = `${(cx - wx).toFixed(2)} ${(cy + wy).toFixed(2)}`;
  const qNW = `${(cx - wx).toFixed(2)} ${(cy - wy).toFixed(2)}`;

  return `M ${top} Q ${qNE} ${right} Q ${qSE} ${bottom} Q ${qSW} ${left} Q ${qNW} ${top} Z`;
}

export const CANTO_TAPERED_ORBIT_PATHS = {
  outer: buildTaperedOrbitArcPath(CANTO_CONCENTRIC_RADII.outerOrbit, 1.05, 59.0, 301.0, 96),
  inner: buildTaperedOrbitArcPath(CANTO_CONCENTRIC_RADII.innerOrbit, 0.6, 72.0, 288.0, 84),
} as const;

export const CANTO_STAR_NODE_RADIUS = 2.95;

export const CANTO_STAR_NODE_PATHS = CANTO_ORBIT_NODES.map((node) => ({
  id: node.id,
  cx: node.cx,
  cy: node.cy,
  d: describeConcaveStarPath(
    node.cx,
    node.cy,
    CANTO_STAR_NODE_RADIUS,
    CANTO_STAR_NODE_RADIUS,
    0.19
  ),
}));

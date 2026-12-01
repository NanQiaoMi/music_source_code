import {
  CANTO_CRESCENT_PATH,
  CANTO_EMBLEM_CENTER,
  CANTO_ORBIT_NODES,
  CANTO_SPEARS,
  type CantoSpear,
} from "./cantoEmblemPaths";

export interface Point2D {
  x: number;
  y: number;
}

export interface QuadraticSpearAnatomy {
  id: string;
  tier: CantoSpear["tier"];
  delayOrder: number;
  anchor1: Point2D;
  control1: Point2D;
  tip: Point2D;
  control2: Point2D;
  anchor2: Point2D;
  angleDeg: number;
  tipRadius: number;
  rayStart: Point2D;
  rayEnd: Point2D;
  tickInner: Point2D;
  tickOuter: Point2D;
}

export interface PrecisionCallout {
  id: string;
  label: string;
  anchor: Point2D;
  leaderPoints: string;
  textX: number;
  textY: number;
  textAnchor: "start" | "end";
  accent: "terracotta" | "ink";
  delaySec: number;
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

export function describeCircularArc(
  radius: number,
  startAngleDeg: number,
  endAngleDeg: number,
  sweepFlag: 0 | 1,
  largeArcFlag: 0 | 1 = 0
): string {
  const start = polarFromCenter(radius, startAngleDeg);
  const end = polarFromCenter(radius, endAngleDeg);
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 ${largeArcFlag} ${sweepFlag} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

/**
 * Symmetrical upper/lower semicircle pair sweeping from West (180°) to East (0°),
 * matching the exact origin and symmetry of CANTO_ORBIT_ARCS.
 */
export function describeSymmetricCircleHalves(radius: number): { upper: string; lower: string } {
  const cx = CANTO_EMBLEM_CENTER.x;
  const cy = CANTO_EMBLEM_CENTER.y;
  const westX = round2(cx - radius).toFixed(2);
  const eastX = round2(cx + radius).toFixed(2);
  const r = radius.toFixed(2);
  const y = cy.toFixed(2);
  return {
    upper: `M ${westX} ${y} A ${r} ${r} 0 0 1 ${eastX} ${y}`,
    lower: `M ${westX} ${y} A ${r} ${r} 0 0 0 ${eastX} ${y}`,
  };
}

/**
 * Parses a spear path of form `M a1x a1y Q c1x c1y tx ty Q c2x c2y a2x a2y Z`
 * directly from the single source of truth in cantoEmblemPaths.ts.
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

/**
 * Extracts exact inner sanctuary radius & cusp endpoints from CANTO_CRESCENT_PATH.
 */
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

  return {
    innerRadius,
    upperCusp,
    lowerCusp,
    apertureHalfAngleDeg: round2(halfAngle),
  };
}

/**
 * Unified golden-ratio-proportioned SVG viewBox centered strictly on the emblem's
 * optical center (50, 50) in 0..100 badge space:
 * centerX = (-54 + 154) / 2 = 50, centerY = (-14 + 114) / 2 = 50.
 */
export const CANTO_STAGE_VIEWBOX = {
  minX: -54,
  minY: -14,
  width: 208,
  height: 128,
  value: "-54 -14 208 128",
} as const;

const CRESCENT_INNER = parseCrescentInnerArc(CANTO_CRESCENT_PATH);

export const CANTO_CONCENTRIC_RADII = {
  innerSanctuary: CRESCENT_INNER.innerRadius, // 16.80
  crescentWestSpine: 24.0, // 56.00 - 32.00
  innerOrbit: 27.2, // R2 / R1 = 1.619 ≈ φ
  outerOrbit: 33.0, // Dual star-nodes sit strictly on R = 33.0 at ±54°
  cardinalEnvelope: 47.5, // North & South cardinal spear tips
  westSovereignReach: 51.0, // West sovereign spear tip (56 - 5 = 51)
  vernierDial: 54.0, // Outer western hemisphere angle vernier arc
  goldenRatio: round2(27.2 / CRESCENT_INNER.innerRadius),
} as const;

export const CANTO_CRESCENT_GEOMETRY = {
  upperCusp: CRESCENT_INNER.upperCusp,
  lowerCusp: CRESCENT_INNER.lowerCusp,
  apertureHalfAngleDeg: CRESCENT_INNER.apertureHalfAngleDeg, // 42.0°
  apertureTotalDeg: Math.round(CRESCENT_INNER.apertureHalfAngleDeg * 2), // 84°
  outerWestX: 32.0,
  innerWestX: round2(CANTO_EMBLEM_CENTER.x - CRESCENT_INNER.innerRadius), // 39.20
  spineThickness: round2(CANTO_EMBLEM_CENTER.x - CRESCENT_INNER.innerRadius - 32.0), // 7.20
  apertureArcRadius: 22.0,
  apertureArcPath: describeCircularArc(
    22.0,
    -CRESCENT_INNER.apertureHalfAngleDeg,
    CRESCENT_INNER.apertureHalfAngleDeg,
    1
  ),
  apertureMidpoint: polarFromCenter(22.0, 0),
  upperCuspRayEnd: polarFromCenter(25.2, -CRESCENT_INNER.apertureHalfAngleDeg),
  lowerCuspRayEnd: polarFromCenter(25.2, CRESCENT_INNER.apertureHalfAngleDeg),
} as const;

export const CANTO_CONSTRUCTION_CIRCLES = {
  innerSanctuary: describeSymmetricCircleHalves(CANTO_CONCENTRIC_RADII.innerSanctuary),
  innerOrbit: describeSymmetricCircleHalves(CANTO_CONCENTRIC_RADII.innerOrbit),
  outerOrbit: describeSymmetricCircleHalves(CANTO_CONCENTRIC_RADII.outerOrbit),
  cardinalEnvelopeWest: describeCircularArc(CANTO_CONCENTRIC_RADII.cardinalEnvelope, -90, 90, 0),
  vernierDialWest: describeCircularArc(CANTO_CONCENTRIC_RADII.vernierDial, -90, 90, 0),
} as const;

export const CANTO_SPEAR_ANATOMY: readonly QuadraticSpearAnatomy[] = CANTO_SPEARS.map((spear) => {
  const parsed = parseQuadraticSpearPath(spear.d);
  const dx = parsed.tip.x - CANTO_EMBLEM_CENTER.x;
  const dy = parsed.tip.y - CANTO_EMBLEM_CENTER.y;
  const angleDeg = round2(Math.atan2(dy, dx) / DEG_TO_RAD);
  const tipRadius = round2(Math.hypot(dx, dy));

  const startRadius =
    spear.tier === "cardinal"
      ? CANTO_CONCENTRIC_RADII.innerSanctuary
      : spear.tier === "diagonal"
        ? CANTO_CONCENTRIC_RADII.innerSanctuary
        : CANTO_CONCENTRIC_RADII.innerOrbit;

  const tickInnerRadius =
    spear.tier === "cardinal"
      ? CANTO_CONCENTRIC_RADII.vernierDial - 2.4
      : spear.tier === "diagonal"
        ? CANTO_CONCENTRIC_RADII.vernierDial - 1.9
        : CANTO_CONCENTRIC_RADII.vernierDial - 1.3;

  const tickOuterRadius =
    spear.tier === "cardinal"
      ? CANTO_CONCENTRIC_RADII.vernierDial + 1.4
      : CANTO_CONCENTRIC_RADII.vernierDial + 0.5;

  return {
    id: spear.id,
    tier: spear.tier,
    delayOrder: spear.delayOrder,
    ...parsed,
    angleDeg,
    tipRadius,
    rayStart: polarFromCenter(startRadius, angleDeg),
    rayEnd: polarFromCenter(CANTO_CONCENTRIC_RADII.vernierDial, angleDeg),
    tickInner: polarFromCenter(tickInnerRadius, angleDeg),
    tickOuter: polarFromCenter(tickOuterRadius, angleDeg),
  };
});

export const CANTO_WEST_SPEAR_BEZIER = CANTO_SPEAR_ANATOMY.find((s) => s.id === "west")!;

/**
 * Real golden-ratio radial dimension span along +72° (terminating directly at the
 * exact lower endpoint of CANTO_ORBIT_ARCS.innerDown: R27.2 at +72°).
 */
const GOLDEN_RAY_ANGLE_DEG = 72;
const goldenInnerPoint = polarFromCenter(
  CANTO_CONCENTRIC_RADII.innerSanctuary,
  GOLDEN_RAY_ANGLE_DEG
);
const goldenOuterPoint = polarFromCenter(CANTO_CONCENTRIC_RADII.innerOrbit, GOLDEN_RAY_ANGLE_DEG);
const goldenElbowPoint = polarFromCenter(43.2, GOLDEN_RAY_ANGLE_DEG);

function perpendicularTick(point: Point2D, rayAngleDeg: number, halfLength: number): string {
  const perpRad = (rayAngleDeg + 90) * DEG_TO_RAD;
  const dx = Math.cos(perpRad) * halfLength;
  const dy = Math.sin(perpRad) * halfLength;
  return `M ${round2(point.x - dx).toFixed(2)} ${round2(point.y - dy).toFixed(2)} L ${round2(point.x + dx).toFixed(2)} ${round2(point.y + dy).toFixed(2)}`;
}

export const CANTO_GOLDEN_SPAN = {
  angleDeg: GOLDEN_RAY_ANGLE_DEG,
  innerPoint: goldenInnerPoint,
  outerPoint: goldenOuterPoint,
  elbowPoint: goldenElbowPoint,
  innerTickPath: perpendicularTick(goldenInnerPoint, GOLDEN_RAY_ANGLE_DEG, 1.8),
  outerTickPath: perpendicularTick(goldenOuterPoint, GOLDEN_RAY_ANGLE_DEG, 1.8),
} as const;

const upperNode = CANTO_ORBIT_NODES[0];
const lowerNode = CANTO_ORBIT_NODES[1];
const upperNodeAngleDeg = round2(
  Math.atan2(upperNode.cy - CANTO_EMBLEM_CENTER.y, upperNode.cx - CANTO_EMBLEM_CENTER.x) /
    DEG_TO_RAD
);
const lowerNodeAngleDeg = round2(
  Math.atan2(lowerNode.cy - CANTO_EMBLEM_CENTER.y, lowerNode.cx - CANTO_EMBLEM_CENTER.x) /
    DEG_TO_RAD
);

export const CANTO_NODE_CONSTRUCTION = {
  upper: {
    center: { x: upperNode.cx, y: upperNode.cy },
    angleDeg: upperNodeAngleDeg, // -54.0°
    radius: round2(
      Math.hypot(upperNode.cx - CANTO_EMBLEM_CENTER.x, upperNode.cy - CANTO_EMBLEM_CENTER.y)
    ),
    haloRadius: 4.1,
    rayStart: polarFromCenter(CANTO_CONCENTRIC_RADII.innerOrbit, upperNodeAngleDeg),
    rayEnd: polarFromCenter(CANTO_CONCENTRIC_RADII.outerOrbit, upperNodeAngleDeg),
  },
  lower: {
    center: { x: lowerNode.cx, y: lowerNode.cy },
    angleDeg: lowerNodeAngleDeg, // +54.0°
    radius: round2(
      Math.hypot(lowerNode.cx - CANTO_EMBLEM_CENTER.x, lowerNode.cy - CANTO_EMBLEM_CENTER.y)
    ),
    haloRadius: 4.1,
    rayStart: polarFromCenter(CANTO_CONCENTRIC_RADII.innerOrbit, lowerNodeAngleDeg),
    rayEnd: polarFromCenter(CANTO_CONCENTRIC_RADII.outerOrbit, lowerNodeAngleDeg),
  },
} as const;

const nwVernierAnchor = polarFromCenter(CANTO_CONCENTRIC_RADII.vernierDial, -135);
const upperNodeHaloEdge: Point2D = {
  x: round2(upperNode.cx + CANTO_NODE_CONSTRUCTION.upper.haloRadius * Math.cos(-45 * DEG_TO_RAD)),
  y: round2(upperNode.cy + CANTO_NODE_CONSTRUCTION.upper.haloRadius * Math.sin(-45 * DEG_TO_RAD)),
};

/**
 * Strictly 4 mathematically grounded Swiss-grid callouts, flush-aligned at
 * x = -48 (left) and x = 148 (right), with zero overlap against emblem paths.
 */
export const CANTO_PRECISION_CALLOUTS: readonly PrecisionCallout[] = [
  {
    id: "spear-fan",
    label: "9 RAYS · 90°—270°",
    anchor: nwVernierAnchor,
    leaderPoints: `${nwVernierAnchor.x.toFixed(2)},${nwVernierAnchor.y.toFixed(2)} 7.50,1.50 -48.00,1.50`,
    textX: -48,
    textY: -1.4,
    textAnchor: "start",
    accent: "ink",
    delaySec: 1.22,
  },
  {
    id: "outer-orbit-node",
    label: "R33.0 · ±54°",
    anchor: upperNodeHaloEdge,
    leaderPoints: `${upperNodeHaloEdge.x.toFixed(2)},${upperNodeHaloEdge.y.toFixed(2)} 88.70,10.00 148.00,10.00`,
    textX: 148,
    textY: 7.2,
    textAnchor: "end",
    accent: "terracotta",
    delaySec: 1.34,
  },
  {
    id: "vocal-aperture",
    label: `84° · ±${Math.round(CANTO_CRESCENT_GEOMETRY.apertureHalfAngleDeg)}°`,
    anchor: CANTO_CRESCENT_GEOMETRY.apertureMidpoint,
    leaderPoints: `${CANTO_CRESCENT_GEOMETRY.apertureMidpoint.x.toFixed(2)},${CANTO_CRESCENT_GEOMETRY.apertureMidpoint.y.toFixed(2)} 148.00,50.00`,
    textX: 148,
    textY: 47.0,
    textAnchor: "end",
    accent: "ink",
    delaySec: 1.46,
  },
  {
    id: "golden-ratio",
    label: "R27.2 / R16.8 ≈ φ",
    anchor: CANTO_GOLDEN_SPAN.outerPoint,
    leaderPoints: `${CANTO_GOLDEN_SPAN.outerPoint.x.toFixed(2)},${CANTO_GOLDEN_SPAN.outerPoint.y.toFixed(2)} ${CANTO_GOLDEN_SPAN.elbowPoint.x.toFixed(2)},${CANTO_GOLDEN_SPAN.elbowPoint.y.toFixed(2)} 148.00,${CANTO_GOLDEN_SPAN.elbowPoint.y.toFixed(2)}`,
    textX: 148,
    textY: round2(CANTO_GOLDEN_SPAN.elbowPoint.y - 2.8),
    textAnchor: "end",
    accent: "terracotta",
    delaySec: 1.58,
  },
] as const;

/**
 * Generates a closed calligraphic arc path whose thickness tapers smoothly to
 * zero-width razor needle tips at both endpoints (`startAngleDeg` and `endAngleDeg`),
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

/**
 * Generates a sculpted 4-pointed concave astrolabe star (`✦`) using quadratic Beziers,
 * echoing the concave taper language of the 9 cathedral spears.
 */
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

export const CANTO_STAR_NODE_PATHS = CANTO_ORBIT_NODES.map((node) => ({
  id: node.id,
  cx: node.cx,
  cy: node.cy,
  d: describeConcaveStarPath(node.cx, node.cy, 2.95, 2.95, 0.19),
}));

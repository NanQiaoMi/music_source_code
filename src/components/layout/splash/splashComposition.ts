import {
  CANTO_CRESCENT_GEOMETRY,
  CANTO_LUNE,
  CANTO_STAR_NODE_PATHS,
  CANTO_STAR_NODE_RADIUS,
  type Point2D,
} from "../cantoEmblemGeometry";
import { CANTO_EMBLEM_CENTER } from "../cantoEmblemPaths";
import { SPLASH_BPM, SPLASH_CUES } from "./splashTimeline";

/**
 * Canto 开屏构图 —— 12 栏模数网格 + 徽标基本形的起止位置。
 *
 * 坐标约定：
 * - 版面层用 vw / vh（网格、原点 O、字标起点），由组件写成 CSS 变量；
 * - 徽标层用徽标自身的 0..100 单位（与 Logo.tsx 同一坐标系），位移在 CSS 里乘以
 *   徽标边长 --s / 100 换算成像素，所以构图在任何尺寸下都按比例成立。
 */

export const SPLASH_LAYOUT = {
  columns: 12,
  marginVw: 6,
  /** 竖向基准轴（徽标中心 O）落在第 4 条栏线上 */
  originColumn: 4,
  /** 字标左对齐于第 6 条栏线（即版心中线） */
  wordmarkColumn: 6,
  /** 宽屏下徽标边长 = clamp(minPx, min(maxVw, maxVh), maxPx) */
  emblem: { maxVw: 34, maxVh: 46, minPx: 180, maxPx: 420 },
  /** 小于该宽度时回退为上下居中构图 */
  narrowMaxWidthPx: 767,
} as const;

export function columnEdgeVw(index: number): number {
  const { columns, marginVw } = SPLASH_LAYOUT;
  const colWidth = (100 - marginVw * 2) / columns;
  return Math.round((marginVw + index * colWidth) * 1000) / 1000;
}

export const SPLASH_COLUMN_EDGES_VW: readonly number[] = Array.from(
  { length: SPLASH_LAYOUT.columns + 1 },
  (_, i) => columnEdgeVw(i)
);

/** 徽标（0..100 单位）在水平方向上的最远伸展：西光矛尖 x=5，四角星东端 */
export const EMBLEM_EXTENT_X = {
  min: 5,
  max: Math.max(...CANTO_STAR_NODE_PATHS.map((s) => s.cx + CANTO_STAR_NODE_RADIUS)),
} as const;

const O = CANTO_EMBLEM_CENTER;

/** 斜杠角度直接取月牙开口半角：构图里唯一的斜线与徽标同源 */
export const SPLASH_BAR_ANGLE_DEG = -CANTO_CRESCENT_GEOMETRY.apertureHalfAngleDeg;

export const SPLASH_PRIMITIVES = {
  /** 赤陶实心圆：从下方升入 */
  disc: { ...CANTO_LUNE.disc, enterDy: 60 },
  /** 纸色小圆（月牙内孔）：从上方落下，先停在开口外侧，再左移嵌入 */
  hole: { ...CANTO_LUNE.hole, enterDy: -70, parkDx: 30 },
  /** 未来的四角星：先以 45° 方块形态沿竖直方向滑入 */
  squares: CANTO_STAR_NODE_PATHS.map((star) => ({
    id: star.id,
    cx: star.cx,
    cy: star.cy,
    half: Math.round(CANTO_STAR_NODE_RADIUS * 0.72 * 100) / 100,
    enterDy: star.cy < O.y ? -40 : 40,
  })),
  /** 斜杠落位：中心在 O 东侧 36 单位，长 50 单位，厚 2.6 单位 */
  bar: { landedDx: 36, length: 50, thickness: 2.6 },
} as const;

export interface LockMark {
  id: string;
  at: Point2D;
  /** 闪现的起点（半拍）= 对应基本形落位的时刻 */
  cueAt: number;
}

const landed = (c: { at: number; len: number }) => c.at + c.len;

export const SPLASH_LOCK_MARKS: readonly LockMark[] = [
  {
    id: "disc",
    at: { x: SPLASH_PRIMITIVES.disc.cx, y: SPLASH_PRIMITIVES.disc.cy },
    cueAt: landed(SPLASH_CUES.disc),
  },
  {
    id: "hole",
    at: { x: SPLASH_PRIMITIVES.hole.cx + SPLASH_PRIMITIVES.hole.parkDx, y: O.y },
    cueAt: landed(SPLASH_CUES.hole),
  },
  ...SPLASH_PRIMITIVES.squares.map((sq) => ({
    id: sq.id,
    at: { x: sq.cx, y: sq.cy },
    cueAt: landed(SPLASH_CUES.squares),
  })),
];

/** 唯一一条尺寸标注：内孔半径 */
export const SPLASH_HOLE_LABEL = {
  text: `R ${CANTO_LUNE.hole.r.toFixed(1)}`,
  x: SPLASH_PRIMITIVES.hole.cx + SPLASH_PRIMITIVES.hole.parkDx,
  y: O.y - CANTO_LUNE.hole.r - 3,
} as const;

export const SPLASH_CAPTION = "WHERE SOUND BECOMES LIGHT — Nº 01";
export const SPLASH_META = `${SPLASH_BPM} BPM — 4/4`;

const BAR_RAD = (CANTO_CRESCENT_GEOMETRY.apertureHalfAngleDeg * Math.PI) / 180;
const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * 斜杠的两种姿态。元素本身按「终态」排版（下划线：左端在字标起点、压在基准线上、
 * 长度 underlineLength），斜向姿态写成相对终态的位移 + 旋转，供 barMorph 关键帧插值。
 * 位移以徽标单位给出（左端 = 斜杠中心沿 -42° 轴回退半个长度），版面差 (ox - wm-x,
 * oy - rule-y) 由 CSS 补上。
 */
export const SPLASH_BAR_POSE = {
  length: SPLASH_PRIMITIVES.bar.length,
  thickness: SPLASH_PRIMITIVES.bar.thickness,
  underlineLength: 42,
  finalScale: r2(42 / SPLASH_PRIMITIVES.bar.length),
  /** 斜向姿态下左端相对 O 的偏移（徽标单位） */
  diagonalLeftEnd: {
    dx: r2(SPLASH_PRIMITIVES.bar.landedDx - (SPLASH_PRIMITIVES.bar.length / 2) * Math.cos(BAR_RAD)),
    dy: r2((SPLASH_PRIMITIVES.bar.length / 2) * Math.sin(BAR_RAD)),
  },
} as const;

function arcPath(radius: number, fromDeg: number, toDeg: number): string {
  const p = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return `${r2(O.x + radius * Math.cos(rad))} ${r2(O.y + radius * Math.sin(rad))}`;
  };
  const large = Math.abs(toDeg - fromDeg) > 180 ? 1 : 0;
  return `M ${p(fromDeg)} A ${radius} ${radius} 0 ${large} 1 ${p(toDeg)}`;
}

/** 轨道描线用的遮罩笔画：与锥形轨道同圆心、同起止角，沿顺时针方向画出 */
export const SPLASH_ORBIT_REVEAL = {
  outer: { d: arcPath(33, 59, 301), width: 5 },
  inner: { d: arcPath(27.2, 72, 288), width: 3.5 },
} as const;

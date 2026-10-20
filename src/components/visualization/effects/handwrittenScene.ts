/**
 * 手书歌词 MV 的「分镜底稿」：每个镜头把字写在纸面哪里、倾斜多少、
 * 页边配哪几笔涂鸦、哪些字被重点标注、镜头怎么缓慢推近。
 *
 * 这些结果只由歌曲身份、镜头 seed 和文本决定：同一音乐时刻无论重绘、
 * 暂停、seek 还是切歌回来，都要得到同一版式，否则手写 MV 会「跳字」。
 * 因此全部使用哈希派生的稳定随机数，不依赖 Math.random。
 */

import type { LyricFilmProfile, LyricFilmShotKind } from "./lyricFilmProgram";

export type HandwrittenLayoutKind =
  | "center"
  | "left"
  | "right"
  | "low"
  | "high"
  | "stagger"
  | "diagonal"
  | "postcard"
  | "margin";

export type HandwrittenDoodleKind =
  | "sun"
  | "cloud"
  | "star"
  | "spark"
  | "note"
  | "heart"
  | "leaf"
  | "sprig"
  | "arrow"
  | "wave"
  | "tape"
  | "paperclip"
  | "flower"
  | "dots"
  | "moon"
  | "wheat"
  | "ripple"
  | "rays"
  | "window"
  | "postageStamp"
  | "paperplane"
  | "coffeeRing"
  | "rain"
  | "mountain"
  | "radio"
  | "cassette"
  | "starCluster"
  | "ribbon"
  | "bracket"
  | "quote";

export type HandwrittenColorRole = "ink" | "pencil" | "accent" | "highlight";

export interface HandwrittenDoodleSpec {
  kind: HandwrittenDoodleKind;
  /** 视口归一化坐标（0–1），指涂鸦的锚点中心 */
  x: number;
  y: number;
  /** 相对 min(视口宽, 视口高) 的缩放系数 */
  scale: number;
  rotation: number;
  /** 镜头开始后多久开始画（秒） */
  delay: number;
  /** 画完需要多久（秒） */
  duration: number;
  color: HandwrittenColorRole;
  /** 画在文字后面还是前面，用于制造轻微遮挡与景深 */
  layer: "back" | "front";
  flip: boolean;
}

export interface HandwrittenIllustrationSpec {
  kind: HandwrittenDoodleKind;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  color: HandwrittenColorRole;
  delay: number;
  duration: number;
  layer: "back";
  flip: boolean;
}

export type HandwrittenDecorationKind =
  | "tape"
  | "paperclip"
  | "postageStamp"
  | "fold"
  | "seal"
  | "scrap"
  | "polaroid";

export interface HandwrittenDecorationSpec {
  kind: HandwrittenDecorationKind;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  flip: boolean;
  /** 印章文字（仅 seal 使用） */
  label?: string;
  /** 杂物上的手写小字（scrap / polaroid 用） */
  caption?: string;
}

/** 页边小字：日期、页码、天气、批注。真实手账靠这些"非歌词信息"获得生活感。 */
export type HandwrittenNoteKind = "date" | "page" | "caption" | "symbol";

export interface HandwrittenNoteSpec {
  kind: HandwrittenNoteKind;
  /** 视口归一化坐标，指文字块中心 */
  x: number;
  y: number;
  text: string;
  /** 相对主句字号的倍率（很小，0.14–0.22） */
  scale: number;
  rotation: number;
  /** 用墨还是铅笔 */
  tone: "ink" | "pencil";
}

export interface HandwrittenEmphasisSpec {
  /** 主句排版单元起始索引 */
  unitIndex: number;
  /** 一起被标注的单元数量（2–3 个，标一词而不是单个标点） */
  unitCount: number;
  style: "underline" | "circle" | "highlight";
  tone: "warm" | "seal";
}

export interface HandwrittenCameraSpec {
  startZoom: number;
  endZoom: number;
  driftX: number;
  driftY: number;
  rotation: number;
  direction: number;
}

export interface HandwrittenSceneConfig {
  seed: string;
  layout: HandwrittenLayoutKind;
  /** 主句文字块中心（归一化） */
  anchorX: number;
  anchorY: number;
  /** 主句最大宽度占视口比例 */
  maxWidthRatio: number;
  /** 主句整体倾斜（弧度），模仿手写时的自然斜度 */
  tilt: number;
  /** 行间距相对主句字号的倍率 */
  rowGapRatio: number;
  /** 主句字号相对设置字号的倍率 */
  activeScale: number;
  /** 每行额外横向错位（占视口比例，可正可负） */
  rowShift: number;
  /** 行的对齐方式 */
  rowAlign: "center" | "left" | "right";
  /** 光源位置（归一化） */
  lightX: number;
  lightY: number;
  /** 纸面整体的极轻微旋转 */
  paperRotation: number;
  /** 墨色密度（0.85–1.05），制造字迹浓淡变化 */
  inkDensity: number;
  doodles: HandwrittenDoodleSpec[];
  /** 大幅铅笔线稿，给留白一侧提供主体 */
  illustrations: HandwrittenIllustrationSpec[];
  /** 贴在纸页上的实物装饰：胶带、回形针、邮票、折角、小印章、纸片、拍立得 */
  decorations: HandwrittenDecorationSpec[];
  /** 页边小字（日期 / 页码 / 批注 / 符号） */
  notes: HandwrittenNoteSpec[];
  emphasis: HandwrittenEmphasisSpec | null;
  /** 片尾排版变体 */
  creditsVariant: "signature" | "postcard" | "vertical";
  camera: HandwrittenCameraSpec;
}

export interface HandwrittenCameraFrame {
  zoom: number;
  x: number;
  y: number;
  rotation: number;
}

const PROFILE_LAYOUT: Record<
  LyricFilmProfile,
  { layout: HandwrittenLayoutKind; x: number; y: number }
> = {
  spotlight: { layout: "center", x: 0.5, y: 0.49 },
  prism: { layout: "left", x: 0.36, y: 0.47 },
  window: { layout: "right", x: 0.64, y: 0.5 },
  caustic: { layout: "low", x: 0.48, y: 0.6 },
  botanical: { layout: "high", x: 0.4, y: 0.42 },
  astral: { layout: "high", x: 0.5, y: 0.42 },
  motes: { layout: "center", x: 0.54, y: 0.52 },
};

/** 歌词镜头可用的版式池：既按 profile 取，也在少数镜头里换成更有构图感的形式。 */
const LAYOUT_POOL: readonly HandwrittenLayoutKind[] = [
  "center",
  "left",
  "right",
  "low",
  "high",
  "stagger",
  "diagonal",
  "postcard",
  "margin",
];

const PROFILE_DOODLES: Record<LyricFilmProfile, readonly HandwrittenDoodleKind[]> = {
  spotlight: ["spark", "note", "star", "wave", "heart", "starCluster", "ribbon"],
  prism: ["star", "wave", "spark", "note", "moon", "ribbon", "paperplane"],
  window: ["cloud", "sun", "note", "rain", "star", "paperplane", "leaf"],
  caustic: ["wave", "sun", "leaf", "sprig", "moon", "coffeeRing", "rain"],
  botanical: ["leaf", "sprig", "flower", "sun", "cloud", "wheat", "mountain"],
  astral: ["star", "spark", "note", "cloud", "heart", "moon", "starCluster"],
  motes: ["sun", "spark", "note", "cloud", "moon", "coffeeRing", "paperplane"],
};

const PROFILE_ILLUSTRATIONS: Record<LyricFilmProfile, readonly HandwrittenDoodleKind[]> = {
  spotlight: ["rays", "starCluster"],
  prism: ["rays", "window"],
  window: ["window", "leaf"],
  caustic: ["ripple", "rain"],
  botanical: ["wheat", "sprig"],
  astral: ["moon", "starCluster"],
  motes: ["ripple", "paperplane"],
};

const LAYOUT_MAX_WIDTH: Record<HandwrittenLayoutKind, number> = {
  center: 0.74,
  left: 0.6,
  right: 0.6,
  low: 0.7,
  high: 0.74,
  stagger: 0.68,
  diagonal: 0.7,
  postcard: 0.58,
  margin: 0.5,
};

const LAYOUT_TILT: Record<HandwrittenLayoutKind, number> = {
  center: 0.004,
  left: 0.014,
  right: -0.012,
  low: 0.009,
  high: -0.007,
  stagger: 0.018,
  diagonal: 0.022,
  postcard: 0.012,
  margin: -0.016,
};

/** FNV-1a；与其它歌词模块保持同一套哈希，方便跨模块比较 seed。 */
export function hashHandwrittenSeed(value: string | number): number {
  const text = String(value);
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** 稳定随机数，范围 [0, 1)。 */
export function stableRandom(seed: string | number, salt: string): number {
  return hashHandwrittenSeed(`${String(seed)}|${salt}`) / 0x100000000;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function pickStable<T>(options: readonly T[], seed: string | number, salt: string): T {
  const index = Math.floor(stableRandom(seed, salt) * options.length) % options.length;
  return options[index]!;
}

/** 稳定洗牌：同一镜头里的涂鸦种类不重复，同时保持可复现。 */
function shuffleStable<T>(options: readonly T[], seed: string | number, salt: string): T[] {
  const decorated = options.map((value, index) => ({
    value,
    rank: stableRandom(seed, `${salt}-${index}`),
  }));
  decorated.sort((left, right) => left.rank - right.rank);
  return decorated.map((item) => item.value);
}

function resolveEmphasis(
  units: readonly string[],
  seed: string | number
): HandwrittenEmphasisSpec | null {
  if (units.length === 0) return null;

  const preferred = units
    .map((text, index) => ({ text: text.replace(/\s+/gu, ""), index }))
    .filter((item) => item.text.length > 0);
  if (preferred.length === 0) return null;

  // 优先标注内容完整的词/字组；标注 2–3 个连续单元，让它像圈住一个词。
  const substantial = preferred.filter((item) => item.text.length >= 2);
  const pool = substantial.length > 0 ? substantial : preferred;
  const maxStart = Math.max(0, units.length - 2);
  const candidates = pool.filter((item) => item.index <= maxStart);
  const target =
    candidates[
      Math.floor(stableRandom(seed, "emphasis-unit") * candidates.length) % candidates.length
    ] ?? pool[0]!;
  const countRoll = stableRandom(seed, "emphasis-count");
  const unitCount = Math.min(countRoll < 0.5 ? 2 : 3, Math.max(1, units.length - target.index));
  const roll = stableRandom(seed, "emphasis-style");
  const style = roll < 0.42 ? "underline" : roll < 0.72 ? "highlight" : "circle";
  const tone = stableRandom(seed, "emphasis-tone") < 0.7 ? "warm" : "seal";

  return { unitIndex: target.index, unitCount, style, tone };
}

interface DoodlePlacement {
  x: number;
  y: number;
  scale: number;
}

/**
 * 涂鸦位置：单页最多 2 个（器乐页 3 个），第一个贴着文字块外侧形成"焦点簇"，
 * 其余放页边。真实手账的涂鸦不是均匀撒点，而是贴着文字形成一坨。
 */
function resolveDoodlePlacement(
  index: number,
  seed: string | number,
  anchorX: number,
  anchorY: number,
  maxWidthRatio: number
): DoodlePlacement {
  if (index === 0) {
    const side = stableRandom(seed, "cluster-side") > 0.5 ? 1 : -1;
    const outside = maxWidthRatio * 0.5 + 0.05;
    return {
      x: clamp(anchorX + side * outside, 0.1, 0.9),
      y: clamp(anchorY + (stableRandom(seed, "cluster-y") - 0.5) * 0.14, 0.12, 0.88),
      scale: 0.4 + stableRandom(seed, "cluster-scale") * 0.2,
    };
  }

  const farSpots: ReadonlyArray<{ x: number; y: number }> = [
    { x: 0.1, y: 0.2 },
    { x: 0.9, y: 0.18 },
    { x: 0.1, y: 0.82 },
    { x: 0.9, y: 0.8 },
  ];
  const far =
    farSpots[Math.floor(stableRandom(seed, `far-${index}`) * farSpots.length) % farSpots.length]!;
  return {
    x: clamp(far.x + (stableRandom(seed, `fx-${index}`) - 0.5) * 0.05, 0.05, 0.95),
    y: clamp(far.y + (stableRandom(seed, `fy-${index}`) - 0.5) * 0.05, 0.06, 0.94),
    scale: 0.36 + stableRandom(seed, `fs-${index}`) * 0.2,
  };
}

function resolveDoodles(
  profile: LyricFilmProfile,
  shotKind: LyricFilmShotKind,
  seed: string | number,
  reducedMotion: boolean,
  anchorX: number,
  anchorY: number,
  maxWidthRatio: number
): HandwrittenDoodleSpec[] {
  const pool = (PROFILE_DOODLES[profile] ?? PROFILE_DOODLES.spotlight).filter(
    (kind) => kind !== "tape" && kind !== "postageStamp"
  );
  const ordered = shuffleStable(pool, seed, "doodle-order");
  const desired = shotKind === "lyrics" ? (stableRandom(seed, "doodle-count") < 0.4 ? 3 : 2) : 3;
  const doodles: HandwrittenDoodleSpec[] = [];
  const clusterSide = stableRandom(seed, "cluster-side") > 0.5 ? 1 : -1;

  for (let index = 0; index < desired; index += 1) {
    // 第一笔涂鸦承担"指向文字"的职责：箭头/圈/引线类优先，且靠近字块。
    const pointAtText = index === 0 && stableRandom(seed, "doodle-point") < 0.6;
    const kind: HandwrittenDoodleKind = pointAtText
      ? "arrow"
      : (ordered[index % Math.max(1, ordered.length)] ?? "spark");
    const placement = resolveDoodlePlacement(index, seed, anchorX, anchorY, maxWidthRatio);
    const colorRoll = stableRandom(seed, `doodle-color-${index}`);
    const color: HandwrittenColorRole =
      colorRoll < 0.56
        ? "ink"
        : colorRoll < 0.78
          ? "pencil"
          : colorRoll < 0.94
            ? "accent"
            : "highlight";
    const rotation = (stableRandom(seed, `doodle-rotate-${index}`) - 0.5) * 0.34;

    doodles.push({
      kind,
      x: placement.x,
      y: placement.y,
      scale: placement.scale,
      rotation,
      delay: reducedMotion ? 0 : 0.18 + stableRandom(seed, `doodle-delay-${index}`) * 0.9,
      duration: reducedMotion ? 0.001 : 0.5 + stableRandom(seed, `doodle-duration-${index}`) * 0.6,
      color,
      layer: "back",
      // 指向文字的箭头翻转到朝向文字的一侧。
      flip: pointAtText ? clusterSide > 0 : stableRandom(seed, `doodle-flip-${index}`) > 0.5,
    });
  }

  return doodles;
}

/** 大幅线稿放在文字相反的一侧，像手账页面另一边随手画下的插画。 */
function resolveIllustrations(
  profile: LyricFilmProfile,
  shotKind: LyricFilmShotKind,
  seed: string | number,
  anchorX: number,
  anchorY: number,
  reducedMotion: boolean
): HandwrittenIllustrationSpec[] {
  const pool = PROFILE_ILLUSTRATIONS[profile] ?? PROFILE_ILLUSTRATIONS.spotlight;
  const kind = pickStable(pool, seed, "illustration-kind");
  const onLeft = anchorX > 0.5;
  const baseX = onLeft ? 0.19 : 0.81;
  const baseY = clamp(anchorY + (stableRandom(seed, "ill-y") - 0.5) * 0.16, 0.24, 0.78);
  const isQuiet = shotKind !== "lyrics";
  const scale = (isQuiet ? 1.7 : 0.92) + stableRandom(seed, "ill-scale") * (isQuiet ? 0.8 : 0.5);

  return [
    {
      kind,
      x: clamp(baseX + (stableRandom(seed, "ill-x") - 0.5) * 0.08, 0.08, 0.92),
      y: baseY,
      scale,
      rotation: (stableRandom(seed, "ill-rot") - 0.5) * 0.24,
      color: stableRandom(seed, "ill-color") < 0.5 ? "pencil" : "ink",
      delay: reducedMotion ? 0 : 0.1 + stableRandom(seed, "ill-delay") * 0.4,
      duration: reducedMotion ? 0.001 : 1.9 + stableRandom(seed, "ill-dur") * 0.8,
      layer: "back",
      flip: stableRandom(seed, "ill-flip") > 0.5,
    },
  ];
}

/** 每页的实物装饰：胶带必须压住内容或纸边，再加 1 件其他实物；单页 ≤2 件。 */
function resolveDecorations(
  seed: string | number,
  shotKind: LyricFilmShotKind,
  anchorX: number,
  anchorY: number,
  reducedMotion: boolean
): HandwrittenDecorationSpec[] {
  const decorations: HandwrittenDecorationSpec[] = [];
  const tapeOnText = shotKind === "lyrics" && stableRandom(seed, "tape-on-text") < 0.58;

  decorations.push({
    kind: "tape",
    x: tapeOnText
      ? clamp(anchorX + (stableRandom(seed, "tape-x") - 0.5) * 0.16, 0.16, 0.84)
      : 0.2 + stableRandom(seed, "tape-x") * 0.6,
    y: tapeOnText
      ? clamp(anchorY - (0.04 + stableRandom(seed, "tape-y") * 0.035), 0.12, 0.86)
      : 0.045 + stableRandom(seed, "tape-y") * 0.012,
    scale: 0.5 + stableRandom(seed, "tape-scale") * 0.22,
    rotation: (stableRandom(seed, "tape-rot") - 0.5) * 0.16,
    flip: stableRandom(seed, "tape-flip") > 0.5,
  });

  // 第二件实物：在页边选一种，同类不重复；不再固定"胶带 + 印章"模板。
  const roll = stableRandom(seed, "decoration-kind");
  const side = anchorX > 0.5 ? 0.12 : 0.88;
  const secondY = clamp(0.24 + stableRandom(seed, "decoration-y") * 0.56, 0.18, 0.82);
  const captionPool = ["10.20", "夜航", "第 3 次听", "慢一点", "晴", "听完这句"];

  if (roll < 0.2) {
    decorations.push({
      kind: "seal",
      x: side > 0.5 ? 0.86 : 0.09,
      y: 0.85 + stableRandom(seed, "seal-y") * 0.05,
      scale: 0.44 + stableRandom(seed, "seal-scale") * 0.12,
      rotation: -0.06 + stableRandom(seed, "seal-rot") * 0.08,
      flip: false,
      label: pickStable(["温光", "手书", "夜航", "浮字"], seed, "seal-label"),
    });
  } else if (roll < 0.4) {
    decorations.push({
      kind: "postageStamp",
      x: side,
      y: secondY,
      scale: 0.85 + stableRandom(seed, "stamp-scale") * 0.2,
      rotation: (stableRandom(seed, "stamp-rot") - 0.5) * 0.16,
      flip: false,
    });
  } else if (roll < 0.56) {
    decorations.push({
      kind: "paperclip",
      x: side > 0.5 ? 0.94 : 0.06,
      y: secondY,
      scale: 0.5 + stableRandom(seed, "clip-scale") * 0.2,
      rotation: 0.3,
      flip: false,
    });
  } else if (roll < 0.72) {
    decorations.push({
      kind: "fold",
      x: 0.985,
      y: 0.015,
      scale: 0.9 + stableRandom(seed, "fold-scale") * 0.3,
      rotation: 0,
      flip: false,
    });
  } else if (roll < 0.88) {
    decorations.push({
      kind: "scrap",
      x: clamp(side + (stableRandom(seed, "scrap-x") - 0.5) * 0.08, 0.1, 0.9),
      y: clamp(secondY + (stableRandom(seed, "scrap-y") - 0.5) * 0.1, 0.16, 0.84),
      scale: 0.72 + stableRandom(seed, "scrap-scale") * 0.3,
      rotation: (stableRandom(seed, "scrap-rot") - 0.5) * 0.24,
      flip: false,
      caption: pickStable(captionPool, seed, "scrap-caption"),
    });
  } else {
    decorations.push({
      kind: "polaroid",
      x: clamp(side + (stableRandom(seed, "pol-x") - 0.5) * 0.08, 0.12, 0.88),
      y: clamp(secondY + (stableRandom(seed, "pol-y") - 0.5) * 0.08, 0.18, 0.8),
      scale: 0.78 + stableRandom(seed, "pol-scale") * 0.26,
      rotation: (stableRandom(seed, "pol-rot") - 0.5) * 0.2,
      flip: false,
      caption: pickStable(captionPool, seed, "pol-caption"),
    });
  }

  void reducedMotion;
  return decorations;
}

/** 页边小字：日期 / 页码 / 批注 / 符号，单页 2–3 条，全部由 seed 稳定决定。 */
function resolveNotes(
  seed: string | number,
  shotKind: LyricFilmShotKind,
  layout: HandwrittenLayoutKind,
  anchorX: number,
  anchorY: number,
  reducedMotion: boolean
): HandwrittenNoteSpec[] {
  const notes: HandwrittenNoteSpec[] = [];
  const dateText = `2026.${String(1 + Math.floor(stableRandom(seed, "note-month") * 12)).padStart(2, "0")}.${String(
    1 + Math.floor(stableRandom(seed, "note-day") * 28)
  ).padStart(2, "0")}`;
  const captions = ["夜航手记", "循环播放", "听完再走", "雨停之后", "慢一点"];
  const symbols = ["♪", "→", "☾", "✎"];

  notes.push({
    kind: "date",
    x: 0.845 + stableRandom(seed, "note-date-x") * 0.05,
    y: 0.1 + stableRandom(seed, "note-date-y") * 0.03,
    text: dateText,
    scale: 0.17 + stableRandom(seed, "note-date-scale") * 0.03,
    rotation: -0.05 + stableRandom(seed, "note-date-rot") * 0.04,
    tone: "pencil",
  });

  if (shotKind === "lyrics") {
    notes.push({
      kind: "caption",
      x: clamp(anchorX + (layout === "right" ? -0.32 : 0.3), 0.1, 0.9),
      y: clamp(anchorY + (stableRandom(seed, "note-cap-y") - 0.5) * 0.36, 0.14, 0.86),
      text: pickStable(captions, seed, "note-caption"),
      scale: 0.16 + stableRandom(seed, "note-cap-scale") * 0.03,
      rotation: (stableRandom(seed, "note-cap-rot") - 0.5) * 0.12,
      tone: stableRandom(seed, "note-cap-tone") < 0.6 ? "pencil" : "ink",
    });
  }

  if (!reducedMotion) {
    notes.push({
      kind: "symbol",
      x: 0.09 + stableRandom(seed, "note-symbol-x") * 0.05,
      y: 0.2 + stableRandom(seed, "note-symbol-y") * 0.24,
      text: pickStable(symbols, seed, "note-symbol"),
      scale: 0.2 + stableRandom(seed, "note-symbol-scale") * 0.04,
      rotation: (stableRandom(seed, "note-symbol-rot") - 0.5) * 0.14,
      tone: "pencil",
    });
  }

  return notes;
}

function resolveLayout(
  profile: LyricFilmProfile,
  shotKind: LyricFilmShotKind,
  seed: string | number
): HandwrittenLayoutKind {
  if (shotKind !== "lyrics") {
    return pickStable(["center", "high", "low"] as const, seed, "quiet-layout");
  }
  const roll = stableRandom(seed, "layout");
  // 65% 用 profile 的默认版式，其余从版式池里选一个更有构图感的变体
  if (roll < 0.65) return PROFILE_LAYOUT[profile]?.layout ?? "center";
  return pickStable(LAYOUT_POOL, seed, "layout-pool");
}

function rowArrangement(layout: HandwrittenLayoutKind): {
  rowShift: number;
  rowAlign: "center" | "left" | "right";
} {
  switch (layout) {
    case "stagger":
      return { rowShift: 0.024, rowAlign: "center" };
    case "diagonal":
      return { rowShift: 0.03, rowAlign: "left" };
    case "postcard":
      return { rowShift: 0.012, rowAlign: "center" };
    case "margin":
      return { rowShift: 0, rowAlign: "left" };
    case "left":
      return { rowShift: 0, rowAlign: "left" };
    case "right":
      return { rowShift: 0, rowAlign: "right" };
    default:
      return { rowShift: 0.006, rowAlign: "center" };
  }
}

/**
 * 解析一个镜头的版式。`units` 是主句排版后的文字单元，用于决定重点标注对象。
 */
export function resolveHandwrittenScene(input: {
  seed: string | number;
  profile: LyricFilmProfile;
  shotKind: LyricFilmShotKind;
  width: number;
  height: number;
  units: readonly string[];
  reducedMotion: boolean;
}): HandwrittenSceneConfig {
  const safeWidth = Number.isFinite(input.width) && input.width > 0 ? input.width : 1;
  const safeHeight = Number.isFinite(input.height) && input.height > 0 ? input.height : 1;
  const seed = String(input.seed);
  const base = PROFILE_LAYOUT[input.profile] ?? PROFILE_LAYOUT.spotlight;
  const layout = resolveLayout(input.profile, input.shotKind, seed);
  const arrangement = rowArrangement(layout);
  const jitterX = (stableRandom(seed, "anchor-x") - 0.5) * 0.03;
  const jitterY = (stableRandom(seed, "anchor-y") - 0.5) * 0.03;
  const lightRoll = stableRandom(seed, "light-corner");
  const light =
    lightRoll < 0.48
      ? { x: 0.18, y: 0.14 }
      : lightRoll < 0.82
        ? { x: 0.84, y: 0.12 }
        : { x: 0.22, y: 0.86 };
  const anchorX = clamp(base.x + jitterX, 0.24, 0.76);
  const anchorY =
    layout === "postcard"
      ? clamp(0.68 + jitterY, 0.6, 0.76)
      : layout === "margin"
        ? clamp(0.3 + jitterY, 0.24, 0.4)
        : // 横排主句略低于画面中线，给页眉与上方留白留出呼吸，避免"上重下空"
          clamp(base.y + 0.035 + jitterY, 0.3, 0.72);
  const maxWidthRatio = LAYOUT_MAX_WIDTH[layout];

  return {
    seed,
    layout,
    anchorX,
    anchorY,
    maxWidthRatio,
    tilt: input.reducedMotion
      ? 0
      : LAYOUT_TILT[layout] + (stableRandom(seed, "tilt") - 0.5) * 0.014,
    rowGapRatio: 1.42,
    rowShift: arrangement.rowShift,
    rowAlign: arrangement.rowAlign,
    activeScale: 0.98 + stableRandom(seed, "active-scale") * 0.14,
    inkDensity: 0.86 + stableRandom(seed, "ink-density") * 0.18,
    lightX: light.x + (stableRandom(seed, "light-x") - 0.5) * 0.06,
    lightY: light.y + (stableRandom(seed, "light-y") - 0.5) * 0.05,
    paperRotation: input.reducedMotion ? 0 : (stableRandom(seed, "paper-rotate") - 0.5) * 0.005,
    doodles: resolveDoodles(
      input.profile,
      input.shotKind,
      seed,
      input.reducedMotion,
      anchorX,
      anchorY,
      maxWidthRatio
    ),
    illustrations: resolveIllustrations(
      input.profile,
      input.shotKind,
      seed,
      anchorX,
      anchorY,
      input.reducedMotion
    ),
    decorations: resolveDecorations(seed, input.shotKind, anchorX, anchorY, input.reducedMotion),
    notes: resolveNotes(seed, input.shotKind, layout, anchorX, anchorY, input.reducedMotion),
    emphasis: input.shotKind === "lyrics" ? resolveEmphasis(input.units, seed) : null,
    creditsVariant: pickStable(
      ["signature", "postcard", "vertical"] as const,
      seed,
      "credits-variant"
    ),
    camera: {
      startZoom: 1.004 + stableRandom(seed, "zoom-start") * 0.008,
      endZoom:
        1.016 + stableRandom(seed, "zoom-end") * 0.018 + (safeWidth > safeHeight ? 0.003 : 0),
      driftX: input.reducedMotion ? 0 : 0.9 + stableRandom(seed, "drift-x") * 1.8,
      driftY: input.reducedMotion ? 0 : 0.7 + stableRandom(seed, "drift-y") * 1.3,
      rotation: input.reducedMotion ? 0 : (stableRandom(seed, "camera-rt") - 0.5) * 0.0022,
      direction: stableRandom(seed, "camera-dir") > 0.5 ? 1 : -1,
    },
  };
}

function easeInOutSine(value: number): number {
  return -(Math.cos(Math.PI * value) - 1) / 2;
}

/** 平滑的一维 value noise，用于替代正弦叠加的手持感。 */
function valueNoise(time: number, seed: string, salt: string): number {
  const t = time;
  const i = Math.floor(t);
  const f = t - i;
  const a = stableRandom(seed, `${salt}-${i}`) * 2 - 1;
  const b = stableRandom(seed, `${salt}-${i + 1}`) * 2 - 1;
  const smooth = f * f * (3 - 2 * f);
  return a + (b - a) * smooth;
}

/**
 * 镜头帧：音乐时间决定唯一结果。
 * 用两层 value noise 代替纯正弦，得到不循环的手持漂移；镜头内持续缓动，
 * 不在末段停死。
 */
export function resolveHandwrittenCameraFrame(
  scene: HandwrittenSceneConfig,
  musicTime: number,
  shotStartTime: number,
  shotEndTime: number,
  reducedMotion: boolean,
  motionSpeed: number
): HandwrittenCameraFrame {
  if (reducedMotion) {
    return { zoom: 1, x: 0, y: 0, rotation: 0 };
  }

  const duration = Math.max(0.001, shotEndTime - shotStartTime);
  const progress = clamp((musicTime - shotStartTime) / duration, 0, 1);
  const entry = easeInOutSine(clamp(progress / 0.16, 0, 1));
  const exit = easeInOutSine(clamp((1 - progress) / 0.12, 0, 1));
  const envelope = Math.min(entry, exit);
  const speed = clamp(motionSpeed, 0.15, 2.5);
  const time = musicTime * speed * 0.55;
  const phase = stableRandom(scene.seed, "camera-phase") * 100;

  const driftX =
    (valueNoise(time * 0.32 + phase, scene.seed, "cam-x-a") * 0.7 +
      valueNoise(time * 0.93 + phase * 1.3, scene.seed, "cam-x-b") * 0.3) *
    scene.camera.driftX;
  const driftY =
    (valueNoise(time * 0.27 + phase * 0.7, scene.seed, "cam-y-a") * 0.7 +
      valueNoise(time * 0.81 + phase * 0.4, scene.seed, "cam-y-b") * 0.3) *
    scene.camera.driftY;
  const zoomProgress = easeInOutSine(progress);
  const zoom =
    scene.camera.startZoom + (scene.camera.endZoom - scene.camera.startZoom) * zoomProgress;
  const rotation =
    valueNoise(time * 0.4 + phase * 1.7, scene.seed, "cam-rot") * scene.camera.rotation;

  const microEntry = 1 - entry;
  return {
    zoom: zoom - microEntry * 0.006,
    x: driftX * (0.4 + envelope * 0.6),
    y: driftY * (0.4 + envelope * 0.6),
    rotation: rotation * (0.3 + envelope * 0.7),
  };
}

/** 涂鸦的落笔进度：延迟开始、持续时间内画完，结果稳定可复现。 */
export function resolveDoodleProgress(
  doodle: HandwrittenDoodleSpec,
  musicTime: number,
  shotStartTime: number
): number {
  if (doodle.duration <= 0.0001) return musicTime >= shotStartTime + doodle.delay ? 1 : 0;
  const elapsed = musicTime - shotStartTime - doodle.delay;
  return clamp(elapsed / doodle.duration, 0, 1);
}

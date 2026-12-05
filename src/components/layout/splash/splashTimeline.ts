import type { CSSProperties } from "react";

/**
 * Canto 开屏时间轴 —— 整条编排按 112 BPM 对齐。
 *
 * 单位是「半拍」（HALF_BEAT_MS ≈ 268ms）：所有 cue 的起点都落在 1/4 半拍格上
 * （即 1/8 拍），这样画面上每一次落位、伸出、拧紧都踩在节拍上。
 * 改节奏只改这里；组件把 cue 换算成 CSS 变量 --t / --len，关键帧本身不写时间。
 */

export const SPLASH_BPM = 112;
export const BEAT_MS = 60000 / SPLASH_BPM;
export const HALF_BEAT_MS = BEAT_MS / 2;

export interface SplashCue {
  /** 起点（半拍） */
  at: number;
  /** 时长（半拍） */
  len: number;
}

const cue = (at: number, len: number): SplashCue => ({ at, len });

/** 节拍 0–1：纸、网格、基准轴 */
const ACT_AXIS = {
  frame: cue(0, 1.5),
  grid: cue(0.25, 2),
  axisH: cue(0.5, 2.5),
  axisV: cue(1, 2),
  reticle: cue(1.5, 1),
} as const;

/** 节拍 1½–2：斜杠切入 + 三组基本形滑入落位 */
const ACT_FORM = {
  bar: cue(2, 2),
  disc: cue(2, 2),
  /** 内孔落下后停在开口外侧（第 4 半拍），等切削开始 */
  hole: cue(2.5, 1.5),
  squares: cue(3, 2),
  /** 尺寸标注在内孔停稳时出现，切削进行中淡出 */
  holeLabel: cue(4, 1.5),
} as const;

/** 节拍 3：布尔相减出月牙、光矛伸出、轨道描出 */
const ACT_CUT = {
  carve: cue(4.5, 1.5),
  crescent: cue(6, 0.5),
  /** 真月牙盖上之后，用来切削的两枚圆退场 */
  lunaOut: cue(6.5, 0.5),
  /** 第一根光矛的起点；之后按 delayOrder 每级晚 SPEAR_STEP 半拍 */
  spears: cue(5, 1.5),
  orbits: cue(5, 2),
} as const;

/** 节拍 4：拧紧、网格退为盲印、斜杠变下划线 */
const ACT_LOCK = {
  stars: cue(7, 1.5),
  ghost: cue(7, 2),
  barMorph: cue(7, 2),
  transientOut: cue(7, 1),
} as const;

/** 节拍 5：字标与说明 */
const ACT_TYPE = {
  /** 第一个字母的起点；之后每个字母晚 LETTER_STEP 半拍 */
  letters: cue(8, 2),
  caption: cue(9.5, 1.5),
} as const;

export const SPLASH_CUES = {
  ...ACT_AXIS,
  ...ACT_FORM,
  ...ACT_CUT,
  ...ACT_LOCK,
  ...ACT_TYPE,
} as const;

export type SplashCueName = keyof typeof SPLASH_CUES;

export const SPEAR_STEP = 0.5;
export const LETTER_STEP = 0.25;
export const WORDMARK = "CANTO";

/** 每个基本形落位时在网格交点闪一次的「+」定位记号 */
export const LOCK_MARK_LEN = 1;

/** 角落步骤索引：每一步在对应 cue 亮起 */
export const SPLASH_STEPS = [
  { id: "axis", label: "AXIS", at: ACT_AXIS.axisH.at },
  { id: "form", label: "FORM", at: ACT_FORM.disc.at },
  { id: "cut", label: "CUT", at: ACT_CUT.carve.at },
  { id: "lock", label: "LOCK", at: ACT_LOCK.stars.at },
  { id: "type", label: "TYPE", at: ACT_TYPE.letters.at },
] as const;

/** 完整构图出现后再静止半拍；退场从这里开始 */
export const SPLASH_TOTAL_HALF_BEATS = 12;

/** 同会话重复刷新的短版：直接从「锁定」开始 */
export const SPLASH_SHORT_SKIP_HALF_BEATS = ACT_LOCK.stars.at;

/** 月牙成形之前跳过 → 用淡出而非裂开，避免看到半成品被劈开 */
export const SPLASH_SPLIT_READY_HALF_BEATS = ACT_CUT.crescent.at + ACT_CUT.crescent.len;

export const toMs = (halfBeats: number): number => Math.round(halfBeats * HALF_BEAT_MS);

export const SPLASH_TIMING = {
  fullMs: toMs(SPLASH_TOTAL_HALF_BEATS),
  shortSkipMs: toMs(SPLASH_SHORT_SKIP_HALF_BEATS),
  splitReadyMs: toMs(SPLASH_SPLIT_READY_HALF_BEATS),
  /** reduced-motion：静态构图停留时长 */
  reducedHoldMs: 1200,
  /** 沿横向基准线上下裂开 */
  splitExitMs: 700,
  /** 早期跳过 / reduced-motion 的淡出 */
  fadeExitMs: 320,
} as const;

/** 一个元素在第 index 个错拍上的 cue（光矛、字母等逐个出现的序列） */
export function staggerCue(base: SplashCue, index: number, step: number): SplashCue {
  return { at: base.at + index * step, len: base.len };
}

type CueVars = CSSProperties & { "--t": string; "--len": string };

/** 把 cue 写成 CSS 变量；关键帧时序全部由 --t / --len 驱动 */
export function cueVars(c: SplashCue): CueVars {
  return { "--t": `${toMs(c.at)}ms`, "--len": `${toMs(c.len)}ms` };
}

/** 所有 cue（含展开后的错拍序列）的结束点，供测试与时长校验使用 */
export function listAllCueEnds(spearOrders: readonly number[]): number[] {
  const ends = Object.values(SPLASH_CUES).map((c) => c.at + c.len);
  spearOrders.forEach((order) => {
    const c = staggerCue(SPLASH_CUES.spears, order, SPEAR_STEP);
    ends.push(c.at + c.len);
  });
  for (let i = 0; i < WORDMARK.length; i++) {
    const c = staggerCue(SPLASH_CUES.letters, i, LETTER_STEP);
    ends.push(c.at + c.len);
  }
  return ends;
}

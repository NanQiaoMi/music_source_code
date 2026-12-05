/** 单首歌的节拍检测结果（持久化在 crossfadeStore 的 bpmDatabase 里）。 */
export interface BPMInfo {
  songId: string;
  bpm: number;
  key?: string;
  confidence: number;
  timestamp: number;
  /**
   * 产生这条结果的检测器版本。旧版本的「分析」按钮写入的是随机数且没有这个字段，
   * 界面只信任带检测器版本的记录；旧记录保留不删（不破坏持久化格式），等真实检测重算覆盖。
   */
  detector?: string;
}

/** 只有真实检测器写入的 BPM 才可信。 */
export function isDetectedBPM(info: BPMInfo | undefined): info is BPMInfo & { detector: string } {
  return !!info && typeof info.detector === "string" && info.detector.length > 0;
}

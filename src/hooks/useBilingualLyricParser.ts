import { useCallback, useMemo } from "react";

export interface BilingualLyricLine {
  time: number;
  original: string;
  translation?: string;
  transliteration?: string;
}

export interface BilingualLyrics {
  original: BilingualLyricLine[];
  translation: BilingualLyricLine[];
  transliteration: BilingualLyricLine[];
  merged: BilingualLyricLine[];
}

/**
 * 听觉与视觉的心理声学物理对齐：
 * 人类视觉反应比听觉有微小延迟，业内标准（Apple Music / Spotify）
 * 通常在音节真正发声前 150ms ~ 200ms 发起高亮平移动画，
 * 使得当声音响起的瞬间，文字刚好抵达视线焦点。
 */
export const LYRIC_LEAD_TIME_SECONDS = 0.18;

/**
 * 检查某文本是否为 LRC 头部的纯元数据标签（作词、作曲、专辑等信息行非纯歌词行）
 */
export const isMetadataLine = (text: string): boolean => {
  return /^(?:ti|ar|al|by|offset|re|ve|length):/i.test(text);
};

/**
 * 解析 LRC 字符串并转换为结构化歌词数组（支持 [offset:xxx] 及多种时间戳）
 */
export const parseLRC = (lrc: string): BilingualLyricLine[] => {
  if (!lrc || typeof lrc !== "string") return [];

  // 1. 优先提取 LRC 规范标准中的 [offset: +/-xxx] 全局偏移标签 (毫秒)
  let globalOffsetSec = 0;
  const offsetMatch = lrc.match(/\[offset:\s*([+-]?\d+)\s*\]/i);
  if (offsetMatch && offsetMatch[1]) {
    const offsetMs = parseInt(offsetMatch[1], 10);
    if (Number.isFinite(offsetMs)) {
      // 在标准 LRC 规范中，正数 offset 表示推迟显示，负数表示提前显示
      globalOffsetSec = offsetMs / 1000;
    }
  }

  const lines = lrc.split(/\r?\n/);
  const result: BilingualLyricLine[] = [];

  // 兼容多种标准及变种 LRC 时间戳格式：
  // [mm:ss.xx] - 百分秒
  // [mm:ss.xxx] - 毫秒
  // [mm:ss:xx] - 冒号替代点号
  // [mm:ss] - 纯整秒
  const timeRegex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

  lines.forEach((line) => {
    const trimmedLine = line.trim();
    if (!trimmedLine) return;

    // 跳过纯标签行（如 [offset:0]）
    if (/^\[(offset|ti|ar|al|by|re|ve):.*\]$/i.test(trimmedLine)) return;

    const matches = Array.from(trimmedLine.matchAll(timeRegex));

    if (matches.length > 0) {
      const lastMatch = matches[matches.length - 1];
      const textStartIndex = lastMatch.index! + lastMatch[0].length;
      let text = trimmedLine.substring(textStartIndex).trim();

      // 移除多余的空字符和残留标签
      text = text.replace(/<[^>]+>/g, "").trim();

      if (text && !isMetadataLine(text)) {
        matches.forEach((match) => {
          const minutes = parseInt(match[1], 10);
          const seconds = parseInt(match[2], 10);
          const msStr = match[3] || "0";
          // 归一化为 3 位毫秒数
          const milliseconds = parseInt(msStr.padEnd(3, "0").substring(0, 3), 10);

          // 应用 globalOffsetSec 补偿并保证非负
          const rawTime = minutes * 60 + seconds + milliseconds / 1000;
          const time = Math.max(0, Math.round((rawTime + globalOffsetSec) * 1000) / 1000);

          result.push({ time, original: text });
        });
      }
    }
  });

  // 去重并按精确时间升序排序
  const uniqueLyrics = result.filter(
    (lyric, index, self) =>
      index ===
      self.findIndex((l) => Math.abs(l.time - lyric.time) < 0.01 && l.original === lyric.original)
  );

  return uniqueLyrics.sort((a, b) => a.time - b.time);
};

/**
 * 采用时间窗口模糊容差算法（Fuzzy Time Window Merge）合并多音轨/双语歌词：
 * 避免由于原文与翻译打轴存在 10ms~300ms 细微偏差而造成分裂错位、空行翻倍。
 */
export const mergeLyrics = (
  original: BilingualLyricLine[],
  translation: BilingualLyricLine[],
  transliteration: BilingualLyricLine[]
): BilingualLyricLine[] => {
  if (original.length === 0 && translation.length === 0 && transliteration.length === 0) {
    return [];
  }

  // 如果只有原文，快速返回
  if (translation.length === 0 && transliteration.length === 0) {
    return original.map((l) => ({ ...l }));
  }

  // 深度克隆原文作为基准骨架
  const merged: BilingualLyricLine[] = original.map((line) => ({
    time: line.time,
    original: line.original,
  }));

  const FUZZY_WINDOW_SECONDS = 0.4; // 400ms 容差窗口

  // 双阶段一对一模糊配对：优先 <= 80ms 精确对齐，再在 400ms 内单调消耗未占用行，杜绝相邻两行翻译重复/覆盖
  const attachTrackOneToOne = (
    secondary: BilingualLyricLine[],
    field: "translation" | "transliteration"
  ) => {
    if (secondary.length === 0) return;
    if (original.length === 0) {
      secondary.forEach((item) => {
        if (!item.original.trim()) return;
        merged.push({
          time: item.time,
          original: "",
          [field]: item.original,
        });
      });
      return;
    }

    const usedMerged = new Uint8Array(merged.length);
    const usedSec = new Uint8Array(secondary.length);

    // Pass 1: 精确时间锁 (<= 80ms)
    for (let j = 0; j < secondary.length; j += 1) {
      const text = secondary[j].original.trim();
      if (!text) continue;
      let bestIdx = -1;
      let minDiff = 0.08;
      for (let i = 0; i < merged.length; i += 1) {
        if (usedMerged[i]) continue;
        const diff = Math.abs(merged[i].time - secondary[j].time);
        if (diff <= minDiff) {
          minDiff = diff;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        usedMerged[bestIdx] = 1;
        usedSec[j] = 1;
        merged[bestIdx][field] = text;
      }
    }

    // Pass 2: 400ms 容差窗口一对一未占用匹配
    for (let j = 0; j < secondary.length; j += 1) {
      if (usedSec[j]) continue;
      const text = secondary[j].original.trim();
      if (!text) continue;
      let bestIdx = -1;
      let minDiff = FUZZY_WINDOW_SECONDS;
      for (let i = 0; i < merged.length; i += 1) {
        if (usedMerged[i]) continue;
        const diff = Math.abs(merged[i].time - secondary[j].time);
        if (diff <= minDiff) {
          minDiff = diff;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        usedMerged[bestIdx] = 1;
        usedSec[j] = 1;
        merged[bestIdx][field] = text;
      }
    }
  };

  attachTrackOneToOne(translation, "translation");
  attachTrackOneToOne(transliteration, "transliteration");

  return merged.sort((a, b) => a.time - b.time);
};

/**
 * 毫秒级定位当前歌词索引：
 * 支持附加用户微调偏移量（userOffset）以及心理声学提前量（LYRIC_LEAD_TIME_SECONDS）
 */
export const resolveActiveLyricIndex = (
  lines: BilingualLyricLine[],
  currentTime: number,
  userOffset: number = 0
): number => {
  if (lines.length === 0) return -1;

  // effectiveTime = 真实播放时间 + 用户自定义补偿 + 默认视觉提前量
  const effectiveTime = currentTime + userOffset + LYRIC_LEAD_TIME_SECONDS;

  // 如果当前播放时间还未到达第一句
  if (effectiveTime < lines[0].time) {
    return -1;
  }

  // 二分查找满足 line.time <= effectiveTime 的最后一行
  let left = 0;
  let right = lines.length - 1;

  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    if (lines[mid].time <= effectiveTime) {
      left = mid + 1;
    } else {
      right = mid - 1;
    }
  }

  return right;
};

export const useBilingualLyricParser = (
  originalLrc?: string,
  translationLrc?: string,
  transliterationLrc?: string
) => {
  const lyrics = useMemo<BilingualLyrics>(() => {
    const parsedOriginal = originalLrc ? parseLRC(originalLrc) : [];
    const parsedTranslation = translationLrc ? parseLRC(translationLrc) : [];
    const parsedTransliteration = transliterationLrc ? parseLRC(transliterationLrc) : [];

    const merged = mergeLyrics(parsedOriginal, parsedTranslation, parsedTransliteration);

    return {
      original: parsedOriginal,
      translation: parsedTranslation,
      transliteration: parsedTransliteration,
      merged,
    };
  }, [originalLrc, translationLrc, transliterationLrc]);

  const getCurrentLyricIndex = useCallback(
    (currentTime: number, userOffset: number = 0): number => {
      return resolveActiveLyricIndex(lyrics.merged, currentTime, userOffset);
    },
    [lyrics.merged]
  );

  const getCurrentLyric = useCallback(
    (
      currentTime: number,
      userOffset: number = 0
    ): { current: BilingualLyricLine | null; index: number } => {
      const index = getCurrentLyricIndex(currentTime, userOffset);
      return {
        current: index >= 0 ? lyrics.merged[index] : null,
        index,
      };
    },
    [getCurrentLyricIndex, lyrics.merged]
  );

  const getLyricsAround = useCallback(
    (currentTime: number, range: number = 2, userOffset: number = 0): BilingualLyricLine[] => {
      const index = getCurrentLyricIndex(currentTime, userOffset);
      if (index < 0) return lyrics.merged.slice(0, Math.min(range * 2 + 1, lyrics.merged.length));

      const start = Math.max(0, index - range);
      const end = Math.min(lyrics.merged.length, index + range + 1);
      return lyrics.merged.slice(start, end);
    },
    [getCurrentLyricIndex, lyrics.merged]
  );

  const hasTranslation = lyrics.translation.length > 0;
  const hasTransliteration = lyrics.transliteration.length > 0;
  const hasLyrics = lyrics.original.length > 0;

  return {
    lyrics,
    getCurrentLyricIndex,
    getCurrentLyric,
    getLyricsAround,
    hasTranslation,
    hasTransliteration,
    hasLyrics,
  };
};

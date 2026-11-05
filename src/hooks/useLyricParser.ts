import { useCallback, useMemo } from "react";

export interface LyricLine {
  time: number;
  text: string;
}

export const LYRIC_LEAD_TIME_SECONDS = 0.18;

const isMetadataLine = (text: string): boolean => {
  return /^(?:ti|ar|al|by|offset|re|ve|length):/i.test(text);
};

export const useLyricParser = (lrcContent?: string) => {
  const parseLRC = useCallback((lrc: string): LyricLine[] => {
    if (!lrc || typeof lrc !== "string") return [];

    let globalOffsetSec = 0;
    const offsetMatch = lrc.match(/\[offset:\s*([+-]?\d+)\s*\]/i);
    if (offsetMatch && offsetMatch[1]) {
      const offsetMs = parseInt(offsetMatch[1], 10);
      if (Number.isFinite(offsetMs)) {
        globalOffsetSec = offsetMs / 1000;
      }
    }

    const lines = lrc.split(/\r?\n/);
    const result: LyricLine[] = [];

    const timeRegex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

    lines.forEach((line) => {
      const trimmedLine = line.trim();
      if (!trimmedLine) return;
      if (/^\[(offset|ti|ar|al|by|re|ve):.*\]$/i.test(trimmedLine)) return;

      const matches = Array.from(trimmedLine.matchAll(timeRegex));

      if (matches.length > 0) {
        const lastMatch = matches[matches.length - 1];
        const textStartIndex = lastMatch.index! + lastMatch[0].length;
        let text = trimmedLine.substring(textStartIndex).trim();
        text = text.replace(/<[^>]+>/g, "").trim();

        if (text && !isMetadataLine(text)) {
          matches.forEach((match) => {
            const minutes = parseInt(match[1], 10);
            const seconds = parseInt(match[2], 10);
            const msStr = match[3] || "0";
            const milliseconds = parseInt(msStr.padEnd(3, "0").substring(0, 3), 10);

            const rawTime = minutes * 60 + seconds + milliseconds / 1000;
            const time = Math.max(0, Math.round((rawTime + globalOffsetSec) * 1000) / 1000);

            result.push({ time, text });
          });
        }
      }
    });

    const uniqueLyrics = result.filter(
      (lyric, index, self) =>
        index ===
        self.findIndex((l) => Math.abs(l.time - lyric.time) < 0.01 && l.text === lyric.text)
    );

    return uniqueLyrics.sort((a, b) => a.time - b.time);
  }, []);

  const lyrics = useMemo(() => (lrcContent ? parseLRC(lrcContent) : []), [lrcContent, parseLRC]);

  const getCurrentLyricIndex = useCallback(
    (currentTime: number, userOffset: number = 0): number => {
      if (lyrics.length === 0) return -1;

      const effectiveTime = currentTime + userOffset + LYRIC_LEAD_TIME_SECONDS;
      if (effectiveTime < lyrics[0].time) return -1;

      let left = 0;
      let right = lyrics.length - 1;

      while (left <= right) {
        const mid = Math.floor((left + right) / 2);
        if (lyrics[mid].time <= effectiveTime) {
          left = mid + 1;
        } else {
          right = mid - 1;
        }
      }

      return right;
    },
    [lyrics]
  );

  const getCurrentLyric = useCallback(
    (currentTime: number, userOffset: number = 0): { current: LyricLine | null; index: number } => {
      const index = getCurrentLyricIndex(currentTime, userOffset);
      return {
        current: index >= 0 ? lyrics[index] : null,
        index,
      };
    },
    [getCurrentLyricIndex, lyrics]
  );

  const getLyricsAround = useCallback(
    (currentTime: number, range: number = 2, userOffset: number = 0): LyricLine[] => {
      const index = getCurrentLyricIndex(currentTime, userOffset);
      if (index < 0) return lyrics.slice(0, Math.min(range * 2 + 1, lyrics.length));

      const start = Math.max(0, index - range);
      const end = Math.min(lyrics.length, index + range + 1);
      return lyrics.slice(start, end);
    },
    [getCurrentLyricIndex, lyrics]
  );

  return {
    lyrics,
    getCurrentLyricIndex,
    getCurrentLyric,
    getLyricsAround,
    parseLRC,
    hasLyrics: lyrics.length > 0,
  };
};

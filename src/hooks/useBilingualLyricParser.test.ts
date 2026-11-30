import { describe, it, expect } from "vitest";
import {
  parseLRC,
  mergeLyrics,
  resolveActiveLyricIndex,
  LYRIC_LEAD_TIME_SECONDS,
} from "./useBilingualLyricParser";

describe("useBilingualLyricParser pure algorithms", () => {
  it("should accurately parse standard LRC millisecond timestamps", () => {
    const lrc = `
[00:00.00] 前奏
[00:10.50] 第一句歌词
[00:20.75] 第二句歌词
[01:05.123] 第三句歌词
`;
    const parsed = parseLRC(lrc);

    expect(parsed.length).toBe(4);
    expect(parsed[0]).toEqual({ time: 0, original: "前奏" });
    expect(parsed[1]).toEqual({ time: 10.5, original: "第一句歌词" });
    expect(parsed[2]).toEqual({ time: 20.75, original: "第二句歌词" });
    expect(parsed[3]).toEqual({ time: 65.123, original: "第三句歌词" });

    // 提前量验证：当 currentTime 为 10.5 - LYRIC_LEAD_TIME_SECONDS (即 10.32) 时，提前命中第一句歌词
    const leadTimeHit = resolveActiveLyricIndex(parsed, 10.5 - LYRIC_LEAD_TIME_SECONDS);
    expect(leadTimeHit).toBe(1);

    // 还没到提前量时（例如 10.0s），仍为第 0 句
    const beforeLeadTime = resolveActiveLyricIndex(parsed, 10.0);
    expect(beforeLeadTime).toBe(0);
  });

  it("should parse [offset:xxx] tags and compensate each line timestamp", () => {
    // 延迟 500ms
    const lrcWithPositiveOffset = `
[ti:测试歌曲]
[ar:歌手]
[offset:500]
[00:10.00] 延迟半秒的歌词
`;
    const parsedPos = parseLRC(lrcWithPositiveOffset);
    expect(parsedPos.length).toBe(1);
    // 10.00s + 0.5s = 10.5s
    expect(parsedPos[0].time).toBe(10.5);

    // 提前 300ms
    const lrcWithNegativeOffset = `
[offset:-300]
[00:10.00] 提前0.3秒的歌词
`;
    const parsedNeg = parseLRC(lrcWithNegativeOffset);
    expect(parsedNeg.length).toBe(1);
    // 10.00s - 0.3s = 9.7s
    expect(parsedNeg[0].time).toBe(9.7);
  });

  it("should perform fuzzy time window merge between original and translation lyrics", () => {
    // 原文与翻译打轴有 80ms 细微偏差
    const originalLrc = `
[00:51.59] 你的特别让我着迷
[00:56.71] 我喜欢你不只是任性
[01:02.65] 当你说你向往自由
`;
    const translationLrc = `
[00:51.65] Your uniqueness fascinates me
[00:56.70] I like you not just because of willfulness
[01:02.72] When you say you yearn for freedom
`;

    const parsedOrig = parseLRC(originalLrc);
    const parsedTrans = parseLRC(translationLrc);
    const merged = mergeLyrics(parsedOrig, parsedTrans, []);

    // 必须精准合并为 3 行，绝不能因为 80ms 偏差分裂成 6 行重复空行
    expect(merged.length).toBe(3);

    expect(merged[0]).toEqual({
      time: 51.59,
      original: "你的特别让我着迷",
      translation: "Your uniqueness fascinates me",
    });
    expect(merged[1]).toEqual({
      time: 56.71,
      original: "我喜欢你不只是任性",
      translation: "I like you not just because of willfulness",
    });
    expect(merged[2]).toEqual({
      time: 62.65,
      original: "当你说你向往自由",
      translation: "When you say you yearn for freedom",
    });
  });

  it("should support dynamic userOffset calibration", () => {
    const lrc = `
[00:10.00] 歌词行A
[00:20.00] 歌词行B
`;
    const lines = parseLRC(lrc);

    // 当前时间 9.0s，无偏移时不会提前到 10.0s (9.0 + 0.18 = 9.18 < 10)
    expect(resolveActiveLyricIndex(lines, 9.0, 0)).toBe(-1);

    // 用户设置了提前 +1.0s 偏移：有效时间 9.0 + 1.0 + 0.18 = 10.18 >= 10.0，成功命中第 0 行
    expect(resolveActiveLyricIndex(lines, 9.0, 1.0)).toBe(0);

    // 用户设置了延后 -1.5s 偏移：有效时间 10.5 - 1.5 + 0.18 = 9.18 < 10.0，判定未达该行
    expect(resolveActiveLyricIndex(lines, 10.5, -1.5)).toBe(-1);
  });

  it("enforces one-to-one bilingual alignment so adjacent lines never duplicate or overwrite each other", () => {
    const originalLrc = `
[00:10.00] First fast line
[00:10.30] Second fast line
`;
    const translationLrc = `
[00:10.02] 第一句快速译文
[00:10.34] 第二句快速译文
`;
    const merged = mergeLyrics(parseLRC(originalLrc), parseLRC(translationLrc), []);
    expect(merged).toHaveLength(2);
    expect(merged[0]?.translation).toBe("第一句快速译文");
    expect(merged[1]?.translation).toBe("第二句快速译文");
  });
});

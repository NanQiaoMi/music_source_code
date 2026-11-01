import { describe, it, expect } from "vitest";
import {
  updateSubtitleCache,
  getCurrentSubtitleLines,
  renderCompositeOverlay,
} from "./subtitlesRenderer";
import type { Song } from "@/types/song";

describe("subtitlesRenderer", () => {
  const mockSong: Song = {
    id: "song-test-1",
    title: "稻香",
    artist: "周杰伦",
    album: "魔杰座",
    duration: 210,
    source: "local",
    audioUrl: "/test.mp3",
    lyrics: `[00:00.00]对这个世界如果你有太多的抱怨\n[00:05.00]跌倒了就不敢继续往前走\n[00:10.00]为什么人要这么的脆弱堕落`,
    translationLyrics: `[00:00.00]If you complain too much about this world\n[00:05.00]Afraid to move forward after falling down`,
  };

  it("extracts matched primary and translation lines correctly", () => {
    updateSubtitleCache(mockSong);

    const line0 = getCurrentSubtitleLines(2);
    expect(line0.primary).toBe("对这个世界如果你有太多的抱怨");
    expect(line0.secondary).toBe("If you complain too much about this world");

    const line1 = getCurrentSubtitleLines(6);
    expect(line1.primary).toBe("跌倒了就不敢继续往前走");
    expect(line1.secondary).toBe("Afraid to move forward after falling down");

    const line2 = getCurrentSubtitleLines(12);
    expect(line2.primary).toBe("为什么人要这么的脆弱堕落");
  });

  it("returns empty lines if no song or lyrics provided", () => {
    updateSubtitleCache(null);
    const line = getCurrentSubtitleLines(5);
    expect(line.primary).toBe("");
    expect(line.secondary).toBe("");
  });

  it("executes renderCompositeOverlay safely on 2D context", () => {
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      roundRect: () => {},
      fill: () => {},
      stroke: () => {},
      arc: () => {},
      fillText: () => {},
      fillRect: () => {},
      createLinearGradient: () => ({
        addColorStop: () => {},
      }),
      measureText: (text: string) => ({ width: text.length * 10 }),
    } as unknown as CanvasRenderingContext2D;

    expect(() => {
      renderCompositeOverlay(mockCtx, 1920, 1080, {
        includeLyrics: true,
        includeWatermark: true,
        currentTime: 2,
        currentSong: mockSong,
        effectName: "温光浮字",
      });
    }).not.toThrow();
  });
});

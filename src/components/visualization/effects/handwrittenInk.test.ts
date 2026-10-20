import { describe, expect, it } from "vitest";
import { resolveWritingProgress } from "./handwrittenInk";

describe("handwrittenInk.resolveWritingProgress", () => {
  it("开始前是 0，写完后是 1", () => {
    expect(resolveWritingProgress(10, 11, 9.99)).toBe(0);
    expect(resolveWritingProgress(10, 11, 11)).toBe(1);
    expect(resolveWritingProgress(10, 11, 20)).toBe(1);
  });

  it("在书写区间内单调递增", () => {
    const samples = [10, 10.25, 10.5, 10.75, 11].map((time) =>
      resolveWritingProgress(10, 11, time)
    );
    for (let index = 1; index < samples.length; index += 1) {
      expect(samples[index]!).toBeGreaterThanOrEqual(samples[index - 1]!);
    }
    expect(samples[2]!).toBeGreaterThan(0);
    expect(samples[2]!).toBeLessThan(1);
  });

  it("零时长单元只在结束后算写完", () => {
    expect(resolveWritingProgress(10, 10, 9.9)).toBe(0);
    expect(resolveWritingProgress(10, 10, 10)).toBe(1);
  });

  it("非法时间不抛错并退回 0", () => {
    expect(resolveWritingProgress(Number.NaN, 10, 10)).toBe(0);
    expect(resolveWritingProgress(10, Number.NaN, 10)).toBe(0);
  });
});

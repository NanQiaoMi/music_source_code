import { describe, expect, it } from "vitest";
import { createPlaceholderCover, isPlaceholderCover } from "./placeholderCover";

function decode(cover: string) {
  return decodeURIComponent(cover.replace(/^data:image\/svg\+xml;charset=utf-8,/, ""));
}

describe("placeholderCover", () => {
  it("is deterministic for the same song and offline (data URI only)", () => {
    const a = createPlaceholderCover("晴天", "周杰伦");
    expect(a).toBe(createPlaceholderCover("晴天", "周杰伦"));
    expect(a.startsWith("data:image/svg+xml")).toBe(true);
    // 唯一允许出现的 URL 是 SVG 命名空间；不能引用任何外部图片。
    expect(decode(a).replace("http://www.w3.org/2000/svg", "")).not.toMatch(/https?:/);
  });

  it("uses the first character of the title, upper-casing latin letters", () => {
    expect(decode(createPlaceholderCover("晴天"))).toContain(">晴</text>");
    expect(decode(createPlaceholderCover("  midnight city"))).toContain(">M</text>");
    expect(decode(createPlaceholderCover(""))).toContain(">♪</text>");
  });

  it("escapes XML-sensitive characters", () => {
    expect(decode(createPlaceholderCover("<script>"))).toContain(">&lt;</text>");
    expect(decode(createPlaceholderCover("&more"))).toContain(">&amp;</text>");
  });

  it("can be recognised so health checks still count it as a missing cover", () => {
    expect(isPlaceholderCover(createPlaceholderCover("x"))).toBe(true);
    expect(isPlaceholderCover("data:image/png;base64,AAAA")).toBe(false);
    expect(isPlaceholderCover(undefined)).toBe(false);
  });
});

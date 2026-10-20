import { describe, expect, it } from "vitest";
import type { LyricFilmProfile } from "./lyricFilmProgram";
import {
  resolveDoodleProgress,
  resolveHandwrittenCameraFrame,
  resolveHandwrittenScene,
  stableRandom,
} from "./handwrittenScene";

const BASE_INPUT = {
  seed: "song-1:shot:3",
  profile: "spotlight" as LyricFilmProfile,
  shotKind: "lyrics" as const,
  width: 1920,
  height: 1080,
  units: ["跌倒了", "就不敢", "继续", "往前走"],
  reducedMotion: false,
};

describe("handwrittenScene", () => {
  describe("稳定随机", () => {
    it("同一个 seed + salt 永远返回同一个值", () => {
      expect(stableRandom("seed-a", "salt")).toBe(stableRandom("seed-a", "salt"));
      expect(stableRandom("seed-a", "salt")).not.toBe(stableRandom("seed-b", "salt"));
    });
  });

  describe("镜头版式", () => {
    it("同输入得到完全一致的版式（seek / 重绘可复现）", () => {
      expect(resolveHandwrittenScene(BASE_INPUT)).toEqual(resolveHandwrittenScene(BASE_INPUT));
    });

    it("主句锚点与最大宽度都落在安全范围内", () => {
      const scene = resolveHandwrittenScene(BASE_INPUT);
      expect(scene.anchorX).toBeGreaterThanOrEqual(0.26);
      expect(scene.anchorX).toBeLessThanOrEqual(0.74);
      expect(scene.anchorY).toBeGreaterThanOrEqual(0.28);
      expect(scene.anchorY).toBeLessThanOrEqual(0.7);
      expect(scene.maxWidthRatio).toBeGreaterThan(0.5);
      expect(scene.maxWidthRatio).toBeLessThanOrEqual(0.82);
      expect(Math.abs(scene.tilt)).toBeLessThan(0.05);
    });

    it("歌词镜头的涂鸦不会重复同一种图案", () => {
      const scene = resolveHandwrittenScene(BASE_INPUT);
      const kinds = scene.doodles.map((doodle) => doodle.kind);
      expect(new Set(kinds).size).toBe(kinds.length);
      expect(scene.doodles.length).toBeGreaterThanOrEqual(2);
    });

    it("重点标注覆盖 2–3 个连续单元且不越界", () => {
      const scene = resolveHandwrittenScene(BASE_INPUT);
      expect(scene.emphasis).not.toBeNull();
      const emphasis = scene.emphasis!;
      expect(emphasis.unitCount).toBeGreaterThanOrEqual(2);
      expect(emphasis.unitCount).toBeLessThanOrEqual(3);
      expect(emphasis.unitIndex).toBeGreaterThanOrEqual(0);
      expect(emphasis.unitIndex + emphasis.unitCount).toBeLessThanOrEqual(BASE_INPUT.units.length);
      expect(["underline", "circle", "highlight"]).toContain(emphasis.style);
    });

    it("非歌词镜头不产生重点标注", () => {
      const scene = resolveHandwrittenScene({ ...BASE_INPUT, shotKind: "interlude" });
      expect(scene.emphasis).toBeNull();
    });

    it("减少动态时不倾斜、不推镜，涂鸦立即出现", () => {
      const scene = resolveHandwrittenScene({ ...BASE_INPUT, reducedMotion: true });
      expect(scene.tilt).toBe(0);
      expect(scene.paperRotation).toBe(0);
      expect(scene.camera.driftX).toBe(0);
      expect(scene.camera.rotation).toBe(0);
      expect(scene.doodles.every((doodle) => doodle.delay === 0)).toBe(true);
    });
  });

  describe("镜头帧与涂鸦进度", () => {
    it("镜头随时间推进缓慢推近，暂停时由音乐时间冻结", () => {
      const scene = resolveHandwrittenScene(BASE_INPUT);
      const early = resolveHandwrittenCameraFrame(scene, 10, 10, 20, false, 1);
      const late = resolveHandwrittenCameraFrame(scene, 19, 10, 20, false, 1);
      expect(late.zoom).toBeGreaterThan(early.zoom);
      expect(resolveHandwrittenCameraFrame(scene, 10, 10, 20, false, 1)).toEqual(early);
    });

    it("减少动态时镜头完全静止", () => {
      const scene = resolveHandwrittenScene({ ...BASE_INPUT, reducedMotion: true });
      expect(resolveHandwrittenCameraFrame(scene, 15, 10, 20, true, 1)).toEqual({
        zoom: 1,
        x: 0,
        y: 0,
        rotation: 0,
      });
    });

    it("涂鸦在延迟前为 0，画完后为 1", () => {
      const scene = resolveHandwrittenScene(BASE_INPUT);
      const doodle = scene.doodles[0]!;
      const start = 10;
      expect(resolveDoodleProgress(doodle, start, start)).toBe(0);
      expect(
        resolveDoodleProgress(doodle, start + doodle.delay + doodle.duration + 0.01, start)
      ).toBe(1);
    });

    it("镜头漂移是确定的数值噪声，不会出现 NaN 或跳变", () => {
      const scene = resolveHandwrittenScene(BASE_INPUT);
      const first = resolveHandwrittenCameraFrame(scene, 24.5, 20, 30, false, 1);
      const second = resolveHandwrittenCameraFrame(scene, 24.5, 20, 30, false, 1);
      expect(first).toEqual(second);
      expect(Number.isFinite(first.x)).toBe(true);
      expect(Number.isFinite(first.y)).toBe(true);
      expect(Number.isFinite(first.rotation)).toBe(true);
      expect(Math.abs(first.x)).toBeLessThan(6);
      expect(Math.abs(first.y)).toBeLessThan(6);
      expect(first.zoom).toBeGreaterThan(0.99);
      expect(first.zoom).toBeLessThan(1.08);
    });
  });

  describe("页面装饰与大幅线稿", () => {
    it("每个镜头都有贴纸/胶带类实物装饰，坐标落在页面内且单页 ≤2 件", () => {
      for (let index = 0; index < 12; index += 1) {
        const scene = resolveHandwrittenScene({
          ...BASE_INPUT,
          seed: `song-1:shot:${index}`,
        });
        expect(scene.decorations.length).toBeGreaterThanOrEqual(1);
        expect(scene.decorations.length).toBeLessThanOrEqual(2);
        for (const decoration of scene.decorations) {
          expect(decoration.x).toBeGreaterThanOrEqual(0);
          expect(decoration.x).toBeLessThanOrEqual(1);
          expect(decoration.y).toBeGreaterThanOrEqual(0);
          expect(decoration.y).toBeLessThanOrEqual(1);
          expect(decoration.scale).toBeGreaterThan(0);
          expect([
            "tape",
            "paperclip",
            "postageStamp",
            "fold",
            "seal",
            "scrap",
            "polaroid",
          ]).toContain(decoration.kind);
        }
      }
    });

    it("涂鸦预算：歌词页 2–3 个，且第一笔是靠近文字、可指向文字的涂鸦", () => {
      for (let index = 0; index < 12; index += 1) {
        const scene = resolveHandwrittenScene({
          ...BASE_INPUT,
          seed: `song-1:shot:${index}`,
        });
        expect(scene.doodles.length).toBeGreaterThanOrEqual(2);
        expect(scene.doodles.length).toBeLessThanOrEqual(3);
        const cluster = scene.doodles[0]!;
        expect(Math.abs(cluster.x - scene.anchorX)).toBeLessThan(0.45);
        expect(Math.abs(cluster.y - scene.anchorY)).toBeLessThan(0.2);
      }
    });

    it("页边小字有 2–3 条、含日期且落在页面内", () => {
      for (let index = 0; index < 8; index += 1) {
        const scene = resolveHandwrittenScene({
          ...BASE_INPUT,
          seed: `song-1:shot:${index}`,
        });
        expect(scene.notes.length).toBeGreaterThanOrEqual(2);
        expect(scene.notes.length).toBeLessThanOrEqual(3);
        expect(scene.notes.some((note) => note.kind === "date")).toBe(true);
        for (const note of scene.notes) {
          expect(note.text.length).toBeGreaterThan(0);
          expect(note.x).toBeGreaterThanOrEqual(0);
          expect(note.x).toBeLessThanOrEqual(1);
          expect(note.y).toBeGreaterThanOrEqual(0);
          expect(note.y).toBeLessThanOrEqual(1);
          expect(note.scale).toBeGreaterThan(0.1);
          expect(Math.abs(note.rotation)).toBeLessThan(0.2);
        }
      }
    });

    it("大幅线稿只有一张、放在文字相反一侧", () => {
      for (let index = 0; index < 12; index += 1) {
        const scene = resolveHandwrittenScene({
          ...BASE_INPUT,
          seed: `song-1:shot:${index}`,
        });
        expect(scene.illustrations.length).toBe(1);
        const illustration = scene.illustrations[0]!;
        expect(illustration.scale).toBeGreaterThan(0.5);
        expect(illustration.scale).toBeLessThan(3);
        expect(illustration.layer).toBe("back");
        if (scene.anchorX > 0.5) expect(illustration.x).toBeLessThan(0.5);
        else expect(illustration.x).toBeGreaterThan(0.5);
      }
    });

    it("版式池包含多种形式（居中/左右/错落/倾斜/明信片/页边）", () => {
      const layouts = new Set<string>();
      for (let index = 0; index < 60; index += 1) {
        layouts.add(
          resolveHandwrittenScene({ ...BASE_INPUT, seed: `layout-probe:${index}` }).layout
        );
      }
      expect(layouts.size).toBeGreaterThanOrEqual(5);
      expect(["diagonal", "postcard", "margin", "stagger"].some((kind) => layouts.has(kind))).toBe(
        true
      );
    });

    it("片尾排版变体在三种形式之间切换", () => {
      const variants = new Set<string>();
      for (let index = 0; index < 40; index += 1) {
        variants.add(
          resolveHandwrittenScene({ ...BASE_INPUT, seed: `credits-probe:${index}` }).creditsVariant
        );
      }
      expect(variants.size).toBe(3);
    });
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { computeAspectCoverCrop, createOffscreenCompositeStream } from "./offscreenRenderer";

describe("offscreenRenderer aspect-cover crop & composite stream", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("computes exact center-aligned object-fit: cover crops across non-16:9 windows", () => {
    // 1920x920 (browser with address bar + taskbar) -> 1920x1080 (too wide relative to 16:9)
    const wideCrop = computeAspectCoverCrop(1920, 920, 1920, 1080);
    expect(wideCrop.sh).toBe(920);
    expect(wideCrop.sy).toBe(0);
    expect(Math.abs(wideCrop.sw / wideCrop.sh - 16 / 9)).toBeLessThan(1e-5);
    expect(wideCrop.sx).toBeGreaterThan(0);
    expect(wideCrop.sx + wideCrop.sw).toBeLessThanOrEqual(1920);

    // 1440x900 (16:10 tall screen) -> 1920x1080 (too tall relative to 16:9)
    const tallCrop = computeAspectCoverCrop(1440, 900, 1920, 1080);
    expect(tallCrop.sw).toBe(1440);
    expect(tallCrop.sx).toBe(0);
    expect(Math.abs(tallCrop.sw / tallCrop.sh - 16 / 9)).toBeLessThan(1e-5);
    expect(tallCrop.sy).toBeGreaterThan(0);
    expect(tallCrop.sy + tallCrop.sh).toBeLessThanOrEqual(900);

    // 2560x1440 (exact 16:9 2K) -> 1920x1080
    const exactCrop = computeAspectCoverCrop(2560, 1440, 1920, 1080);
    expect(exactCrop).toEqual({ sx: 0, sy: 0, sw: 2560, sh: 1440 });
  });

  it("draws 9-argument aspect-cropped frames and cancels RAF on stop()", () => {
    const drawImage = vi.fn();
    const fillRect = vi.fn();
    const save = vi.fn();
    const restore = vi.fn();
    const mockCtx = {
      drawImage,
      fillRect,
      save,
      restore,
      fillStyle: "#000",
      font: "16px sans-serif",
      textAlign: "left",
      textBaseline: "top",
      globalAlpha: 1,
      imageSmoothingEnabled: false,
      imageSmoothingQuality: "low",
    } as unknown as CanvasRenderingContext2D;

    const fakeCompositeCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => mockCtx),
      captureStream: vi.fn(() => ({ getVideoTracks: () => [] }) as unknown as MediaStream),
    } as unknown as HTMLCanvasElement;

    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation(((tagName: string) => {
      if (tagName.toLowerCase() === "canvas") {
        return fakeCompositeCanvas;
      }
      return origCreateElement(tagName);
    }) as typeof document.createElement);

    let scheduledCallback: FrameRequestCallback | null = null;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb: FrameRequestCallback) => {
      scheduledCallback = cb;
      return 101;
    });
    const cancelSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    const sourceCanvas = { width: 1920, height: 920 } as unknown as HTMLCanvasElement;
    const controller = createOffscreenCompositeStream({
      sourceCanvas,
      width: 1920,
      height: 1080,
      fps: 60,
      includeLyrics: false,
      includeWatermark: false,
      initialSong: null,
      initialTime: 0,
      effectName: "泰拉无限画布",
    });

    expect(scheduledCallback).not.toBeNull();
    scheduledCallback!(16.7);

    expect(drawImage).toHaveBeenCalledTimes(1);
    const args = drawImage.mock.calls[0]!;
    expect(args).toHaveLength(9);
    expect(args[0]).toBe(sourceCanvas);
    const [, sx, sy, sw, sh, dx, dy, dw, dh] = args as [
      unknown,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    expect(Math.abs(sw / sh - 16 / 9)).toBeLessThan(1e-5);
    expect(sx).toBeGreaterThan(0);
    expect(sy).toBe(0);
    expect([dx, dy, dw, dh]).toEqual([0, 0, 1920, 1080]);

    controller.stop();
    expect(cancelSpy).toHaveBeenCalledWith(101);
  });
});

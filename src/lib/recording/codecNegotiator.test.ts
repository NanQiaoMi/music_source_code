import { describe, it, expect, vi, beforeEach } from "vitest";
import { getOptimalCodec } from "./codecNegotiator";

describe("codecNegotiator", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns VP9 webm codec when supported", () => {
    window.MediaRecorder = {
      isTypeSupported: vi.fn((type: string) => type === "video/webm;codecs=vp9,opus"),
    } as unknown as typeof MediaRecorder;

    const codec = getOptimalCodec();
    expect(codec.mimeType).toBe("video/webm;codecs=vp9,opus");
    expect(codec.container).toBe("webm");
    expect(codec.videoCodec).toBe("vp9");
  });

  it("falls back to VP8 when VP9 is not supported", () => {
    window.MediaRecorder = {
      isTypeSupported: vi.fn((type: string) => type === "video/webm;codecs=vp8,opus"),
    } as unknown as typeof MediaRecorder;

    const codec = getOptimalCodec();
    expect(codec.mimeType).toBe("video/webm;codecs=vp8,opus");
    expect(codec.container).toBe("webm");
  });

  it("falls back to MP4 when webm is not supported", () => {
    window.MediaRecorder = {
      isTypeSupported: vi.fn((type: string) => type.includes("video/mp4")),
    } as unknown as typeof MediaRecorder;

    const codec = getOptimalCodec();
    expect(codec.container).toBe("mp4");
  });

  it("returns fallback default if no codec is explicitly supported", () => {
    window.MediaRecorder = {
      isTypeSupported: vi.fn(() => false),
    } as unknown as typeof MediaRecorder;

    const codec = getOptimalCodec();
    expect(codec.mimeType).toBe("video/webm");
  });
});

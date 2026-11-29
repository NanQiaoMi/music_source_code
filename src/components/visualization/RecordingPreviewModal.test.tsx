/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { RecordingPreviewModal } from "./RecordingPreviewModal";
import { useRecordingStore } from "@/store/recordingStore";

vi.mock("framer-motion", () => ({
  motion: new Proxy(
    {},
    {
      get: (_, prop: string) => {
        return ({ children, ...props }: any) => React.createElement(prop, props, children);
      },
    }
  ),
  AnimatePresence: ({ children }: any) => <>{children}</>,
}));

describe("RecordingPreviewModal", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    useRecordingStore.getState().clearRecording();
    useRecordingStore.getState().setExportFormat("mp4");
    if (!URL.createObjectURL) {
      Object.defineProperty(URL, "createObjectURL", {
        configurable: true,
        writable: true,
        value: vi.fn(() => "blob:mock-url"),
      });
    } else {
      vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:mock-url");
    }
    if (!URL.revokeObjectURL) {
      Object.defineProperty(URL, "revokeObjectURL", {
        configurable: true,
        writable: true,
        value: vi.fn(),
      });
    } else {
      vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    }
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("does not render when isOpen is false or status is not ready", () => {
    act(() => {
      root.render(<RecordingPreviewModal isOpen={false} onClose={vi.fn()} />);
    });
    expect(container.textContent).toBe("");
  });

  it("renders preview player, 4 format options, and defaults to .mp4 extension", () => {
    act(() => {
      const fakeBlob = new Blob(["fake video content"], { type: "video/webm" });
      useRecordingStore.getState().setVideoBlob(fakeBlob, "video/webm");
      useRecordingStore.getState().setRecordingTime(125);
    });

    const onClose = vi.fn();
    act(() => {
      root.render(
        <RecordingPreviewModal
          isOpen={true}
          onClose={onClose}
          defaultTitle="稻香"
          artist="周杰伦"
          effectName="温光浮字"
        />
      );
    });

    expect(container.textContent).toContain("可视化录制成果");
    expect(container.textContent).toContain("2:05");
    expect(container.textContent).toContain("MP4");
    expect(container.textContent).toContain("MOV");
    expect(container.textContent).toContain("MKV");
    expect(container.textContent).toContain("WebM");
    expect(container.textContent).toContain("保存视频到本地");
    expect(container.textContent).toContain("舍弃并重录");

    const input = container.querySelector("input");
    expect(input?.value).toMatch(/稻香 - 周杰伦.*\.mp4$/);
  });

  it("switches extension to .webm and downloads natively without hitting /api/recording/export", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    act(() => {
      const fakeBlob = new Blob(["fake webm content"], { type: "video/webm" });
      useRecordingStore.getState().setVideoBlob(fakeBlob, "video/webm");
    });

    act(() => {
      root.render(
        <RecordingPreviewModal
          isOpen={true}
          onClose={vi.fn()}
          defaultTitle="Solo"
          artist="MSR"
          effectName="泰拉无限画布"
        />
      );
    });

    const webmBtn = container.querySelector(
      'button[data-export-format="webm"]'
    ) as HTMLButtonElement;
    expect(webmBtn).not.toBeNull();
    act(() => {
      webmBtn.click();
    });

    const input = container.querySelector("input");
    expect(input?.value).toMatch(/\.webm$/);

    const saveBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("保存视频到本地")
    );
    await act(async () => {
      saveBtn?.click();
    });

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it("exports non-native MP4 via /api/recording/export and surfaces error with WebM recovery", async () => {
    const mp4Blob = new Blob(["mp4-binary"], { type: "video/mp4" });
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "FFmpeg 转码失败", detail: "test-err" }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(mp4Blob, {
          status: 200,
          headers: { "Content-Type": "video/mp4" },
        })
      );
    vi.stubGlobal("fetch", fetchSpy);
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    act(() => {
      const fakeBlob = new Blob(["fake webm content"], { type: "video/webm" });
      useRecordingStore.getState().setVideoBlob(fakeBlob, "video/webm");
    });

    act(() => {
      root.render(<RecordingPreviewModal isOpen={true} onClose={vi.fn()} />);
    });

    const getSaveBtn = () =>
      Array.from(container.querySelectorAll("button")).find((btn) =>
        btn.textContent?.includes("保存视频到本地")
      );

    // First attempt fails -> shows error & WebM fallback button
    await act(async () => {
      getSaveBtn()?.click();
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/recording/export?format=mp4&fps=60",
      expect.objectContaining({ method: "POST" })
    );
    expect(container.textContent).toContain("FFmpeg 转码失败");
    expect(container.textContent).toContain("切换 WebM 直出");

    // Second attempt succeeds -> triggers MP4 download
    await act(async () => {
      getSaveBtn()?.click();
    });
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it("clears recording when discard button is clicked", () => {
    act(() => {
      const fakeBlob = new Blob(["video"], { type: "video/webm" });
      useRecordingStore.getState().setVideoBlob(fakeBlob, "video/webm");
    });

    const onClose = vi.fn();
    act(() => {
      root.render(<RecordingPreviewModal isOpen={true} onClose={onClose} />);
    });

    const discardBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("舍弃并重录")
    );
    expect(discardBtn).toBeDefined();

    act(() => {
      discardBtn?.click();
    });

    expect(useRecordingStore.getState().status).toBe("idle");
    expect(onClose).toHaveBeenCalled();
  });
});

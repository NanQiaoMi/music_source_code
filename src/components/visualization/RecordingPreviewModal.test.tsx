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
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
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

  it("renders preview player and controls when status is ready", () => {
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
    expect(container.textContent).toContain("保存视频到本地");
    expect(container.textContent).toContain("舍弃并重录");

    const input = container.querySelector("input");
    expect(input?.value).toMatch(/稻香 - 周杰伦/);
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

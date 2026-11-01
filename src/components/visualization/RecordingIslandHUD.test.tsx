/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { RecordingIslandHUD } from "./RecordingIslandHUD";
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

describe("RecordingIslandHUD", () => {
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

  it("renders nothing when status is idle", () => {
    act(() => {
      root.render(<RecordingIslandHUD onStop={vi.fn()} />);
    });
    expect(container.textContent).toBe("");
  });

  it("renders recording capsule HUD with timer when recording", () => {
    act(() => {
      useRecordingStore.getState().startRecording();
      useRecordingStore.getState().setRecordingTime(75); // 01:15
      useRecordingStore.getState().setLiveStats(1024 * 1024 * 4.2, 60);
    });

    const onStop = vi.fn();
    const onTogglePause = vi.fn();

    act(() => {
      root.render(<RecordingIslandHUD onStop={onStop} onTogglePause={onTogglePause} />);
    });

    expect(container.textContent).toContain("REC");
    expect(container.textContent).toContain("01:15");
    expect(container.textContent).toContain("4.2 MB");

    const stopButton = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("完成")
    );
    expect(stopButton).toBeDefined();

    act(() => {
      stopButton?.click();
    });
    expect(onStop).toHaveBeenCalled();
  });

  it("displays paused badge when recording is paused", () => {
    act(() => {
      useRecordingStore.getState().startRecording();
      useRecordingStore.getState().pauseRecording();
    });

    act(() => {
      root.render(<RecordingIslandHUD onStop={vi.fn()} onTogglePause={vi.fn()} />);
    });

    expect(container.textContent).toContain("已暂停");
  });
});

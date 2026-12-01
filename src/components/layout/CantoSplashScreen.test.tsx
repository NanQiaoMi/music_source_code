// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CANTO_SPLASH_TIMING, CantoSplashScreen } from "./CantoSplashScreen";

describe("CantoSplashScreen", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    window.history.replaceState({}, "", "/");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
  });

  it("renders full-screen splash with native SVG pathLength animations and unmounts after full sequence", () => {
    act(() => {
      root.render(<CantoSplashScreen />);
    });

    const splash = container.querySelector('[data-testid="canto-splash-screen"]');
    expect(splash).not.toBeNull();
    expect(splash?.getAttribute("data-phase")).toBe("playing");
    expect(container.textContent).toContain("Canto");
    expect(container.textContent).toContain("Where sound becomes light.");
    expect(container.querySelectorAll('path[pathLength="100"]').length).toBeGreaterThanOrEqual(4);

    // Still playing right before fullSequenceMs elapses
    act(() => {
      vi.advanceTimersByTime(CANTO_SPLASH_TIMING.fullSequenceMs - 50);
    });
    expect(
      container.querySelector('[data-testid="canto-splash-screen"]')?.getAttribute("data-phase")
    ).toBe("playing");

    // Transitions to exiting once fullSequenceMs completes
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(
      container.querySelector('[data-testid="canto-splash-screen"]')?.getAttribute("data-phase")
    ).toBe("exiting");

    // Cleanly unmounts after exitDurationMs
    act(() => {
      vi.advanceTimersByTime(CANTO_SPLASH_TIMING.exitDurationMs);
    });
    expect(container.querySelector('[data-testid="canto-splash-screen"]')).toBeNull();
  });

  it("allows skipping early via click or Escape key and replays on fresh mount", () => {
    act(() => {
      root.render(<CantoSplashScreen />);
    });

    const splash = container.querySelector('[data-testid="canto-splash-screen"]') as HTMLElement;
    expect(splash.getAttribute("data-phase")).toBe("playing");

    act(() => {
      splash.click();
    });
    expect(splash.getAttribute("data-phase")).toBe("exiting");

    act(() => {
      vi.advanceTimersByTime(CANTO_SPLASH_TIMING.exitDurationMs);
    });
    expect(container.querySelector('[data-testid="canto-splash-screen"]')).toBeNull();

    // Fresh mount (simulating page refresh) replays and supports Escape skip
    act(() => {
      root.render(<CantoSplashScreen key="refresh-2" />);
    });
    expect(
      container.querySelector('[data-testid="canto-splash-screen"]')?.getAttribute("data-phase")
    ).toBe("playing");

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(
      container.querySelector('[data-testid="canto-splash-screen"]')?.getAttribute("data-phase")
    ).toBe("exiting");
  });

  it("bypasses splash on Electron transparent desktop-lyrics window", () => {
    window.history.replaceState({}, "", "/?desktop-lyrics=true");

    act(() => {
      root.render(<CantoSplashScreen />);
    });

    act(() => {
      vi.advanceTimersByTime(0);
    });

    expect(container.querySelector('[data-testid="canto-splash-screen"]')).toBeNull();
  });
});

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
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
    );
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("renders full-screen splash immediately and unmounts only after full sequence + exit", () => {
    act(() => {
      root.render(<CantoSplashScreen />);
    });

    const splash = container.querySelector('[data-testid="canto-splash-screen"]');
    expect(splash).not.toBeNull();
    expect(splash?.getAttribute("data-phase")).toBe("playing");
    expect(container.textContent).toContain("CANTO");
    expect(container.textContent).toContain("WHERE SOUND BECOMES LIGHT");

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

  it("allows skipping early via click or Escape key", () => {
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

    // Fresh mount (simulating page refresh) plays again and skips on Escape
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

    expect(container.querySelector('[data-testid="canto-splash-screen"]')).toBeNull();
  });

  it("uses shortened calm timing when prefers-reduced-motion is enabled", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: query === "(prefers-reduced-motion: reduce)",
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
    );

    act(() => {
      root.render(<CantoSplashScreen />);
    });

    act(() => {
      vi.advanceTimersByTime(CANTO_SPLASH_TIMING.reducedMotionMs);
    });
    expect(
      container.querySelector('[data-testid="canto-splash-screen"]')?.getAttribute("data-phase")
    ).toBe("exiting");
  });
});

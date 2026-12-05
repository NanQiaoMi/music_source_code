import React, { act } from "react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Logo } from "../Logo";
import { CANTO_STAR_NODE_PATHS, CANTO_TAPERED_ORBIT_PATHS } from "../cantoEmblemGeometry";
import { CANTO_CRESCENT_PATH, CANTO_SPEARS } from "../cantoEmblemPaths";
import { CantoSplashScreen } from "./CantoSplashScreen";
import {
  CantoSplashBootScript,
  SPLASH_BOOT_SCRIPT,
  SPLASH_MODE_ATTR,
  SPLASH_SEEN_KEY,
  SPLASH_SKIP_VAR,
  SPLASH_T0_ATTR,
  isSplashBypassed,
} from "./splashBoot";
import { SPLASH_TIMING } from "./splashTimeline";

const EMBLEM_PATHS = [
  CANTO_TAPERED_ORBIT_PATHS.outer,
  CANTO_TAPERED_ORBIT_PATHS.inner,
  CANTO_CRESCENT_PATH,
  ...CANTO_SPEARS.map((s) => s.d),
  ...CANTO_STAR_NODE_PATHS.map((s) => s.d),
];

function pathsIn(markup: string): string[] {
  return Array.from(markup.matchAll(/<path[^>]*\sd="([^"]+)"/g), (m) => m[1]);
}

function runBootScript() {
  new Function(SPLASH_BOOT_SCRIPT)();
}

function resetRoot() {
  const html = document.documentElement;
  html.removeAttribute(SPLASH_MODE_ATTR);
  html.removeAttribute(SPLASH_T0_ATTR);
  html.style.removeProperty(SPLASH_SKIP_VAR);
}

function stubReducedMotion(reduced: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduced && query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

describe("CantoSplashScreen", () => {
  let container: HTMLDivElement;
  let root: Root;

  const splash = () => container.querySelector<HTMLElement>('[data-testid="canto-splash-screen"]');
  const mount = () => {
    act(() => {
      root.render(<CantoSplashScreen />);
    });
  };
  const advance = (ms: number) => {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    stubReducedMotion(false);
    resetRoot();
    sessionStorage.clear();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    resetRoot();
    sessionStorage.clear();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("plays the full composition, then splits along the datum and unmounts", () => {
    mount();
    expect(splash()?.dataset.phase).toBe("playing");
    expect(splash()?.textContent).toContain("CANTO");

    advance(SPLASH_TIMING.fullMs - 1);
    expect(splash()?.dataset.phase).toBe("playing");

    advance(1);
    expect(splash()?.dataset.phase).toBe("split");
    const halves = container.querySelectorAll('[data-testid="canto-splash-half"]');
    expect(halves).toHaveLength(2);
    // 两半是同一张静态终态，不含过渡元素（方块、布尔圆）
    halves.forEach((half) => {
      expect(half.querySelectorAll("circle")).toHaveLength(0);
    });

    advance(SPLASH_TIMING.splitExitMs);
    expect(splash()).toBeNull();
  });

  it("fades instead of splitting when skipped before the crescent has formed", () => {
    mount();
    advance(SPLASH_TIMING.splitReadyMs - 100);
    act(() => {
      splash()?.click();
    });
    expect(splash()?.dataset.phase).toBe("fade");
    advance(SPLASH_TIMING.fadeExitMs);
    expect(splash()).toBeNull();
  });

  it("splits when a key is pressed after the crescent has formed", () => {
    mount();
    advance(SPLASH_TIMING.splitReadyMs + 10);
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(splash()?.dataset.phase).toBe("split");
  });

  it("ignores repeated skips once the exit has started", () => {
    mount();
    advance(SPLASH_TIMING.splitReadyMs + 10);
    act(() => splash()?.click());
    act(() => splash()?.click());
    advance(SPLASH_TIMING.splitExitMs);
    expect(splash()).toBeNull();
  });

  it("does not play in the desktop-lyrics window", () => {
    document.documentElement.setAttribute(SPLASH_MODE_ATTR, "off");
    mount();
    advance(0);
    expect(splash()).toBeNull();
  });

  it("plays the short replay and measures remaining time from the boot timestamp", () => {
    document.documentElement.setAttribute(SPLASH_MODE_ATTR, "short");
    document.documentElement.setAttribute(SPLASH_T0_ATTR, String(Math.round(performance.now())));
    advance(200); // 水合前已经过去 200ms
    mount();
    const remaining = SPLASH_TIMING.fullMs - SPLASH_TIMING.shortSkipMs - 200;
    advance(remaining - 1);
    expect(splash()?.dataset.phase).toBe("playing");
    advance(1);
    // 短版从「锁定」开始，月牙早已成形 → 裂开退场
    expect(splash()?.dataset.phase).toBe("split");
  });

  it("holds a static frame and fades under reduced motion", () => {
    stubReducedMotion(true);
    mount();
    advance(SPLASH_TIMING.reducedHoldMs);
    expect(splash()?.dataset.phase).toBe("fade");
  });

  it("draws the final emblem with exactly the Logo geometry", () => {
    const markup = renderToStaticMarkup(<CantoSplashScreen />);
    const drawn = pathsIn(markup);
    EMBLEM_PATHS.forEach((d) => expect(drawn).toContain(d));
  });
});

describe("splash boot script", () => {
  beforeEach(() => {
    resetRoot();
    sessionStorage.clear();
  });

  afterEach(() => {
    resetRoot();
    sessionStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("renders as an inline <head> script", () => {
    const html = renderToStaticMarkup(<CantoSplashBootScript />);
    expect(html).toContain('id="canto-splash-boot"');
    expect(html).toContain(SPLASH_SEEN_KEY);
  });

  it("plays the full splash first, then the short replay within the same session", () => {
    runBootScript();
    const html = document.documentElement;
    expect(html.getAttribute(SPLASH_MODE_ATTR)).toBe("full");
    expect(html.getAttribute(SPLASH_T0_ATTR)).toMatch(/^\d+$/);
    expect(html.style.getPropertyValue(SPLASH_SKIP_VAR)).toBe("");

    runBootScript();
    expect(html.getAttribute(SPLASH_MODE_ATTR)).toBe("short");
    expect(html.style.getPropertyValue(SPLASH_SKIP_VAR)).toBe(`${SPLASH_TIMING.shortSkipMs}ms`);
  });

  it("turns the splash off for tool windows", () => {
    window.history.replaceState(null, "", "/?desktop-lyrics=true");
    runBootScript();
    expect(document.documentElement.getAttribute(SPLASH_MODE_ATTR)).toBe("off");
    expect(isSplashBypassed("", "/data-manager/tracks")).toBe(true);
    expect(isSplashBypassed("?desktop-lyrics=false", "/")).toBe(false);
  });
});

describe("brand asset parity", () => {
  const logoSvg = readFileSync(path.resolve(__dirname, "../../../../public/logo.svg"), "utf8");

  it("keeps public/logo.svg in sync with the shared emblem paths", () => {
    expect(pathsIn(logoSvg)).toEqual(EMBLEM_PATHS);
  });

  it("renders the same paths in Logo mark and tile variants", () => {
    const mark = renderToStaticMarkup(<Logo variant="mark" />);
    const tile = renderToStaticMarkup(<Logo variant="tile" />);
    expect(pathsIn(mark)).toEqual(EMBLEM_PATHS);
    expect(pathsIn(tile)).toEqual(EMBLEM_PATHS);
    expect(tile).toContain('transform="translate(14 14) scale(0.72)"');
  });
});

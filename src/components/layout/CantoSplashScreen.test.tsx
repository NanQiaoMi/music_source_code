// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Logo } from "./Logo";
import {
  CANTO_CONCENTRIC_RADII,
  CANTO_CRESCENT_GEOMETRY,
  CANTO_GOLDEN_SPAN,
  CANTO_NODE_CONSTRUCTION,
  CANTO_PRECISION_CALLOUTS,
  CANTO_SPEAR_ANATOMY,
  CANTO_STAGE_VIEWBOX,
  CANTO_STAR_NODE_PATHS,
  CANTO_TAPERED_ORBIT_PATHS,
  CANTO_WEST_SPEAR_BEZIER,
  parseQuadraticSpearPath,
  polarFromCenter,
} from "./cantoEmblemGeometry";
import { CANTO_EMBLEM_CENTER, CANTO_ORBIT_NODES, CANTO_SPEARS } from "./cantoEmblemPaths";
import { CANTO_SPLASH_TIMING, CantoSplashScreen } from "./CantoSplashScreen";

describe("cantoEmblemGeometry (100% geometric fidelity)", () => {
  it("centers the unified stage viewBox strictly on optical center (50, 50)", () => {
    const centerX = CANTO_STAGE_VIEWBOX.minX + CANTO_STAGE_VIEWBOX.width / 2;
    const centerY = CANTO_STAGE_VIEWBOX.minY + CANTO_STAGE_VIEWBOX.height / 2;
    expect(centerX).toBe(50);
    expect(centerY).toBe(50);
  });

  it("derives concentric radii and golden ratio directly from real emblem dimensions", () => {
    expect(CANTO_CONCENTRIC_RADII.innerSanctuary).toBeCloseTo(16.8, 2);
    expect(CANTO_CONCENTRIC_RADII.innerOrbit).toBeCloseTo(27.2, 2);
    expect(CANTO_CONCENTRIC_RADII.outerOrbit).toBeCloseTo(33.0, 2);
    // Real golden-ratio relationship: 27.2 / 16.8 = 1.619 ≈ φ (1.618)
    expect(CANTO_CONCENTRIC_RADII.goldenRatio).toBeCloseTo(1.62, 2);
    expect(CANTO_CRESCENT_GEOMETRY.apertureTotalDeg).toBe(84);
    expect(CANTO_CRESCENT_GEOMETRY.spineThickness).toBeCloseTo(7.2, 2);
  });

  it("aligns every spear construction ray directly through its exact vector tip", () => {
    expect(CANTO_SPEAR_ANATOMY).toHaveLength(CANTO_SPEARS.length);

    CANTO_SPEAR_ANATOMY.forEach((anatomy, idx) => {
      const parsed = parseQuadraticSpearPath(CANTO_SPEARS[idx].d);
      expect(anatomy.tip.x).toBeCloseTo(parsed.tip.x, 2);
      expect(anatomy.tip.y).toBeCloseTo(parsed.tip.y, 2);

      // Verify ray direction from O(56, 50) to rayEnd passes collinearly through the tip (< 0.1u)
      const vx = anatomy.rayEnd.x - CANTO_EMBLEM_CENTER.x;
      const vy = anatomy.rayEnd.y - CANTO_EMBLEM_CENTER.y;
      const tx = anatomy.tip.x - CANTO_EMBLEM_CENTER.x;
      const ty = anatomy.tip.y - CANTO_EMBLEM_CENTER.y;
      const rayLength = Math.hypot(vx, vy);
      const perpError = Math.abs(vx * ty - vy * tx) / rayLength;
      expect(perpError).toBeLessThan(0.1);
    });
  });

  it("aligns twin star-node construction and golden span strictly to real orbit endpoints", () => {
    // Twin nodes lie on R = 33.0 at ±54°
    expect(CANTO_NODE_CONSTRUCTION.upper.center.x).toBeCloseTo(CANTO_ORBIT_NODES[0].cx, 2);
    expect(CANTO_NODE_CONSTRUCTION.upper.center.y).toBeCloseTo(CANTO_ORBIT_NODES[0].cy, 2);
    expect(CANTO_NODE_CONSTRUCTION.upper.radius).toBeCloseTo(33.0, 1);
    expect(CANTO_NODE_CONSTRUCTION.upper.angleDeg).toBeCloseTo(-54.0, 1);
    expect(CANTO_NODE_CONSTRUCTION.lower.angleDeg).toBeCloseTo(54.0, 1);

    // Golden-ratio span along +72° terminates at innerDown arc endpoint (64.41, 75.87)
    expect(CANTO_GOLDEN_SPAN.outerPoint.x).toBeCloseTo(64.41, 1);
    expect(CANTO_GOLDEN_SPAN.outerPoint.y).toBeCloseTo(75.87, 1);

    // West cardinal spear Bezier handles match exact SVG Q control points
    expect(CANTO_WEST_SPEAR_BEZIER.tip).toEqual({ x: 5, y: 50 });
    expect(CANTO_WEST_SPEAR_BEZIER.control1).toEqual({ x: 27.26, y: 49.22 });
    expect(CANTO_WEST_SPEAR_BEZIER.control2).toEqual({ x: 27.26, y: 50.78 });

    // Strictly 4 focused callouts
    expect(CANTO_PRECISION_CALLOUTS).toHaveLength(4);
  });

  it("sculpts tapered needle-tip orbits and concave 4-pointed astrolabe stars", () => {
    // Tapered outer orbit starts at +59° on R33.0 and closes to a single needle vertex
    const outerLowerTip = polarFromCenter(CANTO_CONCENTRIC_RADII.outerOrbit, 59.0);
    expect(CANTO_TAPERED_ORBIT_PATHS.outer.startsWith("M ")).toBe(true);
    expect(CANTO_TAPERED_ORBIT_PATHS.outer.endsWith(" Z")).toBe(true);
    expect(CANTO_TAPERED_ORBIT_PATHS.outer).toContain(
      `M ${outerLowerTip.x.toFixed(2)} ${outerLowerTip.y.toFixed(2)}`
    );

    // Tapered inner orbit starts at +72° on R27.2
    const innerLowerTip = polarFromCenter(CANTO_CONCENTRIC_RADII.innerOrbit, 72.0);
    expect(CANTO_TAPERED_ORBIT_PATHS.inner).toContain(
      `M ${innerLowerTip.x.toFixed(2)} ${innerLowerTip.y.toFixed(2)}`
    );

    // Twin star nodes use quadratic Beziers (Q) for concave 4-pointed craft at exact centers
    expect(CANTO_STAR_NODE_PATHS).toHaveLength(2);
    CANTO_STAR_NODE_PATHS.forEach((star, index) => {
      expect(star.cx).toBeCloseTo(CANTO_ORBIT_NODES[index].cx, 2);
      expect(star.cy).toBeCloseTo(CANTO_ORBIT_NODES[index].cy, 2);
      expect(star.d).toContain("Q ");
      expect(star.d).not.toContain("L ");
    });
  });
});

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
    vi.restoreAllMocks();
  });

  it("renders unified geometric drafting stage without unrelated cinema/monochord clutter and unmounts cleanly", () => {
    act(() => {
      root.render(<CantoSplashScreen />);
    });

    const splash = container.querySelector('[data-testid="canto-splash-screen"]');
    expect(splash).not.toBeNull();
    expect(splash?.getAttribute("data-phase")).toBe("playing");
    expect(container.textContent).toContain("Canto");
    expect(container.textContent).toContain("Where sound becomes light.");

    // Zero unrelated legacy artifacts
    expect(container.textContent).not.toContain("CANTUS");
    expect(container.textContent).not.toContain("HARMONIA");
    expect(container.textContent).not.toContain("MONOCHORD");
    expect(container.textContent).not.toContain("SPEAR AXIS");

    // Unified single SVG stage contains drafting, wireframe, annotation, and solid emblem layers
    expect(container.querySelector('[data-testid="canto-construction-svg"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="canto-draft-layer"]')).not.toBeNull();
    const wireframeLayer = container.querySelector('[data-testid="canto-wireframe-layer"]');
    expect(wireframeLayer).not.toBeNull();
    expect(wireframeLayer?.querySelectorAll("rect")).toHaveLength(0);
    expect(container.querySelector('[data-testid="canto-annotations-layer"]')).not.toBeNull();
    const emblemLayer = container.querySelector('[data-testid="canto-emblem-layer"]');
    expect(emblemLayer).not.toBeNull();
    expect(container.querySelectorAll('path[pathLength="100"]').length).toBeGreaterThanOrEqual(12);

    // Pure #D97757 sculpted emblem with tapered needle-tip orbits & concave 4-pointed stars
    const taperedOrbits = emblemLayer?.querySelector('[data-testid="canto-tapered-orbits"]');
    expect(taperedOrbits).not.toBeNull();
    expect(taperedOrbits?.querySelector('path[data-orbit="outer"][fill="#D97757"]')).not.toBeNull();
    expect(
      taperedOrbits?.querySelector('path[data-orbit="inner"][fill="#D97757"][opacity="0.88"]')
    ).not.toBeNull();

    const starNodes = emblemLayer?.querySelectorAll('path[data-star-node][fill="#D97757"]');
    expect(starNodes).toHaveLength(2);
    starNodes?.forEach((node) => {
      expect(node.getAttribute("d")).toContain("Q ");
    });

    const filledEmblemPaths = emblemLayer?.querySelectorAll('path[fill="#D97757"]');
    expect(filledEmblemPaths).toHaveLength(14); // 2 tapered orbits + 1 crescent + 9 spears + 2 concave stars
    expect(emblemLayer?.querySelectorAll('path[fill="#191715"]')).toHaveLength(0);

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

  it("respects prefers-reduced-motion with calm static lockup and shortened duration", () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    try {
      act(() => {
        root.render(<CantoSplashScreen />);
      });

      const splash = container.querySelector('[data-testid="canto-splash-screen"]');
      expect(splash?.getAttribute("data-reduced-motion")).toBe("true");
      expect(container.querySelector('[data-testid="canto-wireframe-layer"]')).toBeNull();

      act(() => {
        vi.advanceTimersByTime(CANTO_SPLASH_TIMING.reducedSequenceMs);
      });
      expect(
        container.querySelector('[data-testid="canto-splash-screen"]')?.getAttribute("data-phase")
      ).toBe("exiting");
    } finally {
      window.matchMedia = originalMatchMedia;
    }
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

describe("Logo & global SVG parity", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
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

  it("renders tapered orbits and concave 4-point stars in Logo mark and tile variants", () => {
    act(() => {
      root.render(
        <div>
          <Logo variant="mark" />
          <Logo variant="tile" />
        </div>
      );
    });

    const svgs = container.querySelectorAll("svg");
    expect(svgs).toHaveLength(2);

    svgs.forEach((svg) => {
      expect(svg.querySelector('path[stroke-width="2.1"]')).toBeNull();
      const paths = Array.from(svg.querySelectorAll("path")).map(
        (el) => el.getAttribute("d") || ""
      );
      expect(paths).toContain(CANTO_TAPERED_ORBIT_PATHS.outer);
      expect(paths).toContain(CANTO_TAPERED_ORBIT_PATHS.inner);
      expect(svg.querySelector('path[opacity="0.88"]')?.getAttribute("d")).toBe(
        CANTO_TAPERED_ORBIT_PATHS.inner
      );
      CANTO_STAR_NODE_PATHS.forEach((star) => {
        expect(paths).toContain(star.d);
      });
    });
  });

  it("keeps public/logo.svg synchronized with tapered orbits and concave 4-point stars", () => {
    const svgContent = fs.readFileSync(path.join(process.cwd(), "public/logo.svg"), "utf8");
    expect(svgContent).toContain(CANTO_TAPERED_ORBIT_PATHS.outer);
    expect(svgContent).toContain(CANTO_TAPERED_ORBIT_PATHS.inner);
    expect(svgContent).toContain('opacity="0.88"');
    CANTO_STAR_NODE_PATHS.forEach((star) => {
      expect(svgContent).toContain(star.d);
    });
    expect(svgContent).not.toContain('stroke-width="2.1"');
  });
});

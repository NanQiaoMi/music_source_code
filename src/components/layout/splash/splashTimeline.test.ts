import { describe, expect, it } from "vitest";
import { CANTO_SPEARS } from "../cantoEmblemPaths";
import { CANTO_LUNE } from "../cantoEmblemGeometry";
import {
  EMBLEM_EXTENT_X,
  SPLASH_BAR_ANGLE_DEG,
  SPLASH_COLUMN_EDGES_VW,
  SPLASH_LAYOUT,
  SPLASH_LOCK_MARKS,
  columnEdgeVw,
} from "./splashComposition";
import {
  HALF_BEAT_MS,
  SPLASH_CUES,
  SPLASH_SHORT_SKIP_HALF_BEATS,
  SPLASH_SPLIT_READY_HALF_BEATS,
  SPLASH_STEPS,
  SPLASH_TIMING,
  SPLASH_TOTAL_HALF_BEATS,
  cueVars,
  listAllCueEnds,
  staggerCue,
  toMs,
} from "./splashTimeline";

const onGrid = (value: number, grid: number) =>
  Math.abs(value / grid - Math.round(value / grid)) < 1e-9;

describe("splashTimeline", () => {
  it("runs at 112 BPM", () => {
    expect(HALF_BEAT_MS).toBeCloseTo(267.857, 2);
  });

  it("puts every cue start on the 1/8-beat grid", () => {
    Object.values(SPLASH_CUES).forEach((c) => {
      expect(onGrid(c.at, 0.25)).toBe(true);
      expect(c.len).toBeGreaterThan(0);
    });
  });

  it("finishes every cue (including staggered spears and letters) before the hold ends", () => {
    const ends = listAllCueEnds(CANTO_SPEARS.map((s) => s.delayOrder));
    expect(Math.max(...ends)).toBeLessThanOrEqual(SPLASH_TOTAL_HALF_BEATS);
  });

  it("keeps the five acts in order", () => {
    const c = SPLASH_CUES;
    expect(c.axisH.at).toBeLessThan(c.disc.at);
    expect(c.disc.at).toBeLessThan(c.carve.at);
    expect(c.carve.at).toBeLessThan(c.stars.at);
    expect(c.stars.at).toBeLessThan(c.letters.at);
    const stepStarts = SPLASH_STEPS.map((s) => s.at);
    expect([...stepStarts].sort((a, b) => a - b)).toEqual(stepStarts);
  });

  it("lands the carve before the crescent swap and the swap before the lock", () => {
    const c = SPLASH_CUES;
    expect(c.carve.at + c.carve.len).toBeLessThanOrEqual(c.crescent.at);
    expect(c.crescent.at + c.crescent.len).toBeLessThanOrEqual(c.stars.at);
    expect(c.hole.at + c.hole.len).toBeLessThanOrEqual(c.carve.at);
  });

  it("keeps the full run around 3.2s and the short replay under 1.5s", () => {
    expect(SPLASH_TIMING.fullMs).toBe(toMs(12));
    expect(SPLASH_TIMING.fullMs).toBeGreaterThan(3000);
    expect(SPLASH_TIMING.fullMs).toBeLessThan(3400);
    expect(SPLASH_TIMING.fullMs - SPLASH_TIMING.shortSkipMs).toBeLessThan(1500);
    expect(SPLASH_SHORT_SKIP_HALF_BEATS).toBeGreaterThanOrEqual(SPLASH_SPLIT_READY_HALF_BEATS);
  });

  it("serialises cues as CSS custom properties", () => {
    expect(cueVars({ at: 2, len: 1 })).toEqual({ "--t": "536ms", "--len": "268ms" });
    expect(staggerCue({ at: 5, len: 1.5 }, 2, 0.5)).toEqual({ at: 6, len: 1.5 });
  });
});

describe("splashComposition", () => {
  it("builds a 12-column grid inside 6vw margins", () => {
    expect(SPLASH_COLUMN_EDGES_VW).toHaveLength(13);
    expect(SPLASH_COLUMN_EDGES_VW[0]).toBe(6);
    expect(SPLASH_COLUMN_EDGES_VW[12]).toBe(94);
    expect(columnEdgeVw(SPLASH_LAYOUT.wordmarkColumn)).toBe(50);
  });

  it("keeps the wide-layout emblem clear of the margin and the wordmark column", () => {
    const ox = columnEdgeVw(SPLASH_LAYOUT.originColumn);
    const s = SPLASH_LAYOUT.emblem.maxVw;
    const unit = s / 100;
    const left = ox - (56 - EMBLEM_EXTENT_X.min) * unit;
    const right = ox + (EMBLEM_EXTENT_X.max - 56) * unit;
    expect(left).toBeGreaterThan(SPLASH_LAYOUT.marginVw);
    expect(right).toBeLessThan(columnEdgeVw(SPLASH_LAYOUT.wordmarkColumn) - 2);
  });

  it("derives the lune so that it reproduces the crescent spine and cusps", () => {
    const { disc, hole } = CANTO_LUNE;
    expect(disc.cx - disc.r).toBeCloseTo(32, 1);
    const cusp = { x: 68.48, y: 38.76 };
    expect(Math.hypot(cusp.x - disc.cx, cusp.y - disc.cy)).toBeCloseTo(disc.r, 1);
    expect(Math.hypot(cusp.x - hole.cx, cusp.y - hole.cy)).toBeCloseTo(hole.r, 1);
  });

  it("aligns the diagonal bar with the crescent aperture", () => {
    expect(SPLASH_BAR_ANGLE_DEG).toBeCloseTo(-42, 0);
  });

  it("flashes one lock mark per primitive, each right when it lands", () => {
    expect(SPLASH_LOCK_MARKS.map((m) => m.id)).toEqual(["disc", "hole", "node-up", "node-down"]);
    SPLASH_LOCK_MARKS.forEach((m) => {
      expect(m.cueAt).toBeLessThanOrEqual(SPLASH_CUES.carve.at + SPLASH_CUES.carve.len);
    });
  });
});

describe("splash bar & orbit reveal", () => {
  it("morphs the 50-unit diagonal bar into a 42-unit underline", async () => {
    const { SPLASH_BAR_POSE } = await import("./splashComposition");
    expect(SPLASH_BAR_POSE.finalScale).toBeCloseTo(0.84, 2);
    // 斜杠中心应落在 O 东侧 36 单位：左端 + 半长沿 -42° 轴
    const rad = (42 * Math.PI) / 180;
    const cx = SPLASH_BAR_POSE.diagonalLeftEnd.dx + 25 * Math.cos(rad);
    const cy = SPLASH_BAR_POSE.diagonalLeftEnd.dy - 25 * Math.sin(rad);
    expect(cx).toBeCloseTo(36, 1);
    expect(cy).toBeCloseTo(0, 1);
  });

  it("starts each orbit reveal stroke at the orbit's own start angle", async () => {
    const { SPLASH_ORBIT_REVEAL } = await import("./splashComposition");
    expect(SPLASH_ORBIT_REVEAL.outer.d).toMatch(
      /^M 73(\.\d+)? 78\.\d+ A 33 33 0 1 1 73(\.\d+)? 21\.\d+$/
    );
    expect(SPLASH_ORBIT_REVEAL.inner.d).toMatch(/ A 27\.2 27\.2 0 1 1 /);
  });
});

import { describe, expect, it, vi, beforeEach } from "vitest";
import type { EffectContext } from "./types";
import {
  analyzeKiroAudio,
  decodeGlitchText,
  drawAtmosphericBg,
  drawBokehOrb,
  drawKiroTechHUD,
  dtSmoothFactor,
  ensureHiDpiOffscreen,
  getKiroHudTopInset,
  measureCachedText,
  rosetteMetrics,
} from "./kiroMotionCore";
import { drawKiroSignalMotion, SIGNAL_SCENE_NAMES } from "./kiroSignalMotion";
import { drawKiroHoloLyricMV, HOLO_SCENE_NAMES } from "./kiroHoloLyricMV";
import { drawKiroCinemaShowcase, CINEMA_SCENE_NAMES } from "./kiroCinemaShowcase";
import { useVisualizationStore } from "@/store/visualizationStore";
import { executeTool } from "@/services/aiAgentTools";

const mockSongState = vi.hoisted(() => ({
  currentSong: {
    id: "test-kiro-song",
    title: "全息恋人",
    artist: "KIRO Studio",
    album: "Motion Vol.1",
    cover: "",
    audioUrl: "",
    duration: 64,
    source: "local",
    lyrics:
      "[00:01.00]喧哗的影像片\n[00:05.00]swimming in my dream\n[00:09.00]上北下南左西右东\n[00:13.00]那里所有的花都不凋落",
    translationLyrics: "[00:05.00]游弋在我梦里\n[00:13.00]never fade away",
  },
  isPlaying: true,
  duration: 64,
  currentTime: 5.5,
}));

vi.mock("@/store/audioStore", () => ({
  useAudioStore: { getState: () => mockSongState },
}));
vi.mock("@/store/playerStore", () => ({
  usePlayerStore: { getState: () => mockSongState },
}));

function createMockCtx(width = 1280, height = 720) {
  const calls: string[] = [];
  const props = new Map<PropertyKey, unknown>();
  let maxShadowBlur = 0;
  const measureTextSpy = vi.fn((text: string) => ({
    width:
      Array.from(text).length *
      Number(String(props.get("font") || "24px").match(/([\d.]+)px/)?.[1] ?? 24) *
      0.6,
  }));

  const ctx = new Proxy(
    {
      canvas: { width, height },
      measureText: measureTextSpy,
      createRadialGradient: () => ({ addColorStop: vi.fn() }),
      createLinearGradient: () => ({ addColorStop: vi.fn() }),
      createImageData: (w: number, h: number) => ({
        width: w,
        height: h,
        data: new Uint8ClampedArray(Math.max(1, Math.ceil(w) * Math.ceil(h) * 4)),
      }),
    },
    {
      get(target, prop, receiver) {
        if (Reflect.has(target, prop)) return Reflect.get(target, prop, receiver);
        if (!props.has(prop)) {
          const fn = vi.fn(() => {
            calls.push(String(prop));
          });
          props.set(prop, fn);
        }
        return props.get(prop);
      },
      set(_target, prop, val) {
        if (prop === "shadowBlur" && typeof val === "number" && val > maxShadowBlur) {
          maxShadowBlur = val;
        }
        props.set(prop, val);
        return true;
      },
    }
  ) as unknown as CanvasRenderingContext2D;

  return {
    ctx,
    calls,
    measureTextSpy,
    getMaxShadowBlur: () => maxShadowBlur,
  };
}

function createEffectContext(
  overrides: Partial<EffectContext> = {},
  audioLevel = 160
): {
  effectCtx: EffectContext;
  calls: string[];
  getMaxShadowBlur: () => number;
} {
  const width = overrides.width ?? 1280;
  const height = overrides.height ?? 720;
  const { ctx, calls, getMaxShadowBlur } = createMockCtx(width, height);
  const data = new Uint8Array(128);
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.max(0, Math.min(255, Math.round(audioLevel * (1 - i / 160))));
  }

  const effectCtx: EffectContext = {
    ctx,
    width,
    height,
    data,
    params: {},
    time: 4250,
    musicTime: 5.5,
    refs: {
      particles: { current: [] },
      nebulaStars: { current: [] },
      spectrumStars: { current: [] },
      matrixDrops: { current: [] },
      smoothBass: { current: 0.4 },
      smoothMid: { current: 0.3 },
      smoothTreble: { current: 0.25 },
      bokeh: { current: [] },
      shockwaves: { current: [] },
    },
    theme: { primary: 230, secondary: 280, accent: 170 },
    utils: { getThemeBaseHue: () => 230 },
    ...overrides,
  };

  return { effectCtx, calls, getMaxShadowBlur };
}

describe("KIRO Motion Studio core primitives & performance invariants", () => {
  it("computes frame-rate independent exponential smoothing via dtSmoothFactor", () => {
    const k60 = dtSmoothFactor(0.8, 1 / 60);
    const k120 = dtSmoothFactor(0.8, 1 / 120);
    expect(k60).toBeCloseTo(0.8, 6);
    // Two 120fps frames should match one 60fps frame
    expect(k120 * k120).toBeCloseTo(k60, 6);
    // Clamps pathological dt spikes safely
    expect(dtSmoothFactor(0.8, 0)).toBeGreaterThan(0.9);
    expect(dtSmoothFactor(0.8, 10)).toBeGreaterThan(0.1);
  });

  it("caches text width measurements cleanly via measureCachedText", () => {
    const { ctx, measureTextSpy } = createMockCtx();
    const font = '900 42px "Space Grotesk", sans-serif';
    const w1 = measureCachedText(ctx, "CACHE_TOKEN_A", font);
    const w2 = measureCachedText(ctx, "CACHE_TOKEN_A", font);
    expect(w1).toBe(w2);
    expect(w1).toBeGreaterThan(0);
    expect(measureTextSpy).toHaveBeenCalledTimes(1);
  });

  it("handles CJK & ASCII glitch-decode text and hypotrochoid metrics accurately", () => {
    expect(decodeGlitchText("KIRO 视觉", 1, 2.0)).toBe("KIRO 视觉");
    expect(decodeGlitchText("KIRO 视觉", 0, 2.0)).toBe(" ");
    const partial = decodeGlitchText("全息恋人", 0.5, 1.2);
    expect(partial.startsWith("全息")).toBe(true);

    const { period, k } = rosetteMetrics(10, 3);
    expect(period).toBeCloseTo(Math.PI * 6, 4);
    expect(k).toBeCloseTo(7 / 3, 4);
  });

  it("analyzes real audio & idle zero-signal frames with dt & specPeaks without NaN", () => {
    const { effectCtx: loud } = createEffectContext({ time: 5000 }, 210);
    const frameLoud = analyzeKiroAudio(loud, 120);
    expect(frameLoud.rms).toBeGreaterThan(0.1);
    expect(frameLoud.dt).toBeGreaterThan(0);
    expect(Number.isFinite(frameLoud.beatPulse)).toBe(true);
    expect(frameLoud.spec.length).toBe(48);
    expect(frameLoud.specPeaks.length).toBe(48);
    expect(frameLoud.wave.length).toBe(160);
    for (let i = 0; i < 48; i++) {
      expect(frameLoud.specPeaks[i]).toBeGreaterThanOrEqual(frameLoud.spec[i] - 1e-6);
    }

    const { effectCtx: silent } = createEffectContext(
      { data: new Uint8Array(128), musicTime: 0, time: 5016 },
      0
    );
    const frameSilent = analyzeKiroAudio(silent, Number.NaN);
    expect(frameSilent.bpm).toBe(120);
    expect(Number.isFinite(frameSilent.beatPulse)).toBe(true);
    expect(frameSilent.hit).toBeGreaterThanOrEqual(0);

    // HUD top safe inset stays clear of top header controls on desktop viewports
    expect(getKiroHudTopInset(1080, 1.0)).toBeGreaterThanOrEqual(88);
    expect(getKiroHudTopInset(720, 0.7)).toBeGreaterThanOrEqual(88);
    expect(getKiroHudTopInset(360, 0.5, 28)).toBeLessThan(30);
  });

  it("caps HiDPI offscreen stage pixel budget on large 4K/2x viewports", () => {
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockImplementation(function (this: HTMLCanvasElement, contextId: string) {
        if (contextId !== "2d") return null;
        return createMockCtx(this.width || 640, this.height || 360).ctx;
      } as unknown as typeof HTMLCanvasElement.prototype.getContext);

    try {
      const { ctx } = createMockCtx(3840, 2160);
      (ctx as unknown as { getTransform: () => { a: number; d: number } }).getTransform = () => ({
        a: 2,
        d: 2,
      });
      const off = ensureHiDpiOffscreen(null, 2560, 1440, ctx, 2);
      expect(off).not.toBeNull();
      if (off) {
        // Must not explode to 5120x2880 (14.7M pixels); stays within ~3.68M pixel budget
        expect(off.canvas.width * off.canvas.height).toBeLessThanOrEqual(2560 * 1440 + 4096);
      }
    } finally {
      getContextSpy.mockRestore();
    }
  });
});

describe("KIRO Motion Studio 3 visualizers — full scene coverage, smoothness & removals", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders all 13 scenes (including RISE sub-cuts, RECALL montage, and OUTRO blueprint) and 4 color schemes of kiroSignalMotion", () => {
    expect(SIGNAL_SCENE_NAMES.length).toBe(14);
    for (let sceneMode = 0; sceneMode < SIGNAL_SCENE_NAMES.length; sceneMode++) {
      for (let colorScheme = 0; colorScheme <= 3; colorScheme++) {
        const { effectCtx, calls, getMaxShadowBlur } = createEffectContext({
          params: {
            sceneMode,
            colorScheme,
            bpm: 120,
            glitchIntensity: 1.2,
            hudDetail: 1.0,
            chromaAmount: 1.0,
          },
          time: 1000 + sceneMode * 1700,
          musicTime: 0.2 + sceneMode * 4.1,
        });
        expect(() => drawKiroSignalMotion(effectCtx)).not.toThrow();
        expect(calls.length).toBeGreaterThan(0);
        expect(getMaxShadowBlur()).toBe(0);
      }
    }
    // Sweep all 8 sub-cuts of SCENE 06 — RISE (sceneMode = 6)
    for (let k = 0; k < 8; k++) {
      const { effectCtx, calls } = createEffectContext({
        params: { sceneMode: 6, colorScheme: 2, bpm: 120 },
        time: Math.round((k + 0.5) * 500),
        musicTime: (k + 0.5) * 0.5,
      });
      expect(() => drawKiroSignalMotion(effectCtx)).not.toThrow();
      expect(calls.length).toBeGreaterThan(0);
    }
  });

  it("renders all 18 holographic scenes and all 3 palettes of kiroHoloLyricMV with zero software shadowBlur", () => {
    expect(HOLO_SCENE_NAMES.length).toBe(19);
    for (let sceneMode = 0; sceneMode < HOLO_SCENE_NAMES.length; sceneMode++) {
      for (const phaseTime of [900, 4600]) {
        const { effectCtx, calls, getMaxShadowBlur } = createEffectContext({
          params: {
            sceneMode,
            colorScheme: sceneMode % 3,
            showLyrics: sceneMode % 2,
            letterbox: 1.0,
            glowIntensity: 1.0,
            glitchIntensity: 0.9,
          },
          time: phaseTime,
          musicTime: 5.5,
        });
        expect(() => drawKiroHoloLyricMV(effectCtx)).not.toThrow();
        expect(calls.length).toBeGreaterThan(0);
        expect(getMaxShadowBlur()).toBe(0);
      }
    }
  });

  it("handles paused playback, instrumental songs, long lyric lines, and backward seek without locking", () => {
    const prevPlaying = mockSongState.isPlaying;
    const prevLyrics = mockSongState.currentSong.lyrics;
    const prevTrans = mockSongState.currentSong.translationLyrics;
    try {
      mockSongState.isPlaying = false;
      const { effectCtx: paused1 } = createEffectContext({ time: 1000, musicTime: 42.5 }, 0);
      const { effectCtx: paused2 } = createEffectContext({ time: 2500, musicTime: 42.5 }, 0);
      const a1 = analyzeKiroAudio(paused1, 120);
      const a2 = analyzeKiroAudio(paused2, 120);
      expect(a1.lyricTime).toBeCloseTo(42.5, 4);
      expect(a2.lyricTime).toBeCloseTo(42.5, 4);
      expect(a2.musicTime).toBeGreaterThan(a1.musicTime);

      mockSongState.isPlaying = true;
      mockSongState.currentSong.lyrics =
        "[00:02.00]这是一句非常非常长超过五十个字符的全息恋人测试歌词用来验证自适应缩放与渲染稳定性不会溢出画布边界\n[00:08.00]Short line";
      mockSongState.currentSong.translationLyrics =
        "[00:02.00]An extra long English subtitle translation line that must fit comfortably inside the cinema viewport without clipping";
      const { effectCtx: longCtx, calls: longCalls } = createEffectContext({
        params: { sceneMode: 0, showLyrics: 1 },
        time: 9000,
        musicTime: 3.5,
      });
      expect(() => drawKiroHoloLyricMV(longCtx)).not.toThrow();
      expect(longCalls.length).toBeGreaterThan(0);

      // Backward seek reset check
      const { effectCtx: seekCtx } = createEffectContext({
        params: { sceneMode: 0, showLyrics: 1 },
        time: 1200,
        musicTime: 1.0,
      });
      expect(() => drawKiroHoloLyricMV(seekCtx)).not.toThrow();

      // Instrumental track (empty lyrics)
      mockSongState.currentSong.lyrics = "";
      mockSongState.currentSong.translationLyrics = "";
      const { effectCtx: instCtx, calls: instCalls } = createEffectContext({
        params: { sceneMode: 0, showLyrics: 1 },
        time: 5000,
        musicTime: 12.0,
      });
      expect(() => drawKiroHoloLyricMV(instCtx)).not.toThrow();
      expect(instCalls.length).toBeGreaterThan(0);
    } finally {
      mockSongState.isPlaying = prevPlaying;
      mockSongState.currentSong.lyrics = prevLyrics;
      mockSongState.currentSong.translationLyrics = prevTrans;
    }
  });

  it("renders all 14 showcase scenes, auto-montage, and 4 color schemes of kiroCinemaShowcase cleanly", () => {
    expect(CINEMA_SCENE_NAMES.length).toBe(15);
    for (let sceneMode = 0; sceneMode < CINEMA_SCENE_NAMES.length; sceneMode++) {
      for (let colorScheme = 0; colorScheme <= 3; colorScheme++) {
        const { effectCtx, calls, getMaxShadowBlur } = createEffectContext({
          params: {
            sceneMode,
            colorScheme,
            bpm: 120,
            letterbox: 0.7,
            glitchIntensity: 1.0,
            hudDetail: 1.0,
          },
          time: 1200 + sceneMode * 1650,
          musicTime: 0.4 + sceneMode * 4.1,
        });
        expect(() => drawKiroCinemaShowcase(effectCtx)).not.toThrow();
        expect(calls.length).toBeGreaterThan(0);
        expect(getMaxShadowBlur()).toBe(0);
      }
    }
    // Verify split-screen strobe, padlock unlock, speedometer inertia & bar race smoothing
    for (const sceneMode of [3, 10, 12, 13, 14]) {
      for (const tMs of [200, 216, 1800, 1816]) {
        const { effectCtx, calls } = createEffectContext({
          params: { sceneMode, colorScheme: 2, bpm: 120 },
          time: tMs,
          musicTime: tMs / 1000,
        });
        expect(() => drawKiroCinemaShowcase(effectCtx)).not.toThrow();
        expect(calls.length).toBeGreaterThan(0);
      }
    }
  });

  it("safely no-ops on zero or negative viewport dimensions and empty audio arrays", () => {
    const fns = [drawKiroSignalMotion, drawKiroHoloLyricMV, drawKiroCinemaShowcase];
    for (const fn of fns) {
      const { effectCtx: zeroCtx } = createEffectContext({
        width: 0,
        height: 0,
        data: new Uint8Array(0),
      });
      expect(() => fn(zeroCtx)).not.toThrow();

      const { effectCtx: emptyDataCtx } = createEffectContext({
        width: 320,
        height: 180,
        data: new Uint8Array(0),
      });
      expect(() => fn(emptyDataCtx)).not.toThrow();
    }
  });

  it("registers only the 3 active KIRO effects and excludes the 3 removed effects in store, presets & AI tools", async () => {
    const store = useVisualizationStore.getState();
    const activeKiroIds = ["kiroSignalMotion", "kiroHoloLyricMV", "kiroCinemaShowcase"] as const;
    const removedKiroIds = ["kiroCosmicVoyage", "kiroSunnyCollage", "kiroChromeTribal"] as const;

    for (const id of activeKiroIds) {
      expect(store.effectSettings[id]).toBeDefined();
      expect(store.presets.some((p) => p.effect === id)).toBe(true);
    }

    const settingsRecord = store.effectSettings as Record<string, unknown>;
    const presetEffects = store.presets.map((p) => String(p.effect));
    for (const id of removedKiroIds) {
      expect(settingsRecord[id]).toBeUndefined();
      expect(presetEffects).not.toContain(id);
    }

    // Verify AI tool alias mapping resolves every active KIRO visualizer
    const aliasPairs: [string, string][] = [
      ["全息恋人MV", "kiroHoloLyricMV"],
      ["AE动力矩阵", "kiroSignalMotion"],
      ["影院展映台", "kiroCinemaShowcase"],
      ["cinema showcase", "kiroCinemaShowcase"],
    ];
    for (const [alias, expected] of aliasPairs) {
      const res = await executeTool("switch_visualizer", { effect: alias });
      expect(res.success).toBe(true);
      expect(useVisualizationStore.getState().currentEffect).toBe(expected);
    }
  });

  it("exercises full offscreen post-FX, cached mini-frame pool, and HiDPI rendering when 2D canvas is available", () => {
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockImplementation(function (this: HTMLCanvasElement, contextId: string) {
        if (contextId !== "2d") return null;
        return createMockCtx(this.width || 640, this.height || 360).ctx;
      } as unknown as typeof HTMLCanvasElement.prototype.getContext);

    try {
      const activeFns = [drawKiroSignalMotion, drawKiroHoloLyricMV, drawKiroCinemaShowcase];
      for (const fn of activeFns) {
        for (const smMode of [5, 7, 8, 10, 11]) {
          // Run 2 consecutive 60fps frames to exercise mini-tile cache hits & post-FX buffer reuse
          for (const frameTime of [8500, 8516]) {
            const { effectCtx, calls } = createEffectContext({
              params: {
                sceneMode: smMode,
                glitchIntensity: 1.5,
                chromaAmount: 1.5,
                letterbox: smMode % 2 === 0 ? 0 : 1.5,
              },
              time: frameTime,
              musicTime: frameTime / 1000,
            });
            (
              effectCtx.ctx as unknown as { getTransform: () => { a: number; d: number } }
            ).getTransform = () => ({ a: 2, d: 2 });
            expect(() => fn(effectCtx)).not.toThrow();
            expect(calls.length).toBeGreaterThan(0);
          }
        }
      }

      // Exercise dimensional atmospheric backdrops, bokeh orbs, and smoothed HUD reticle + letterbox clearance
      const { effectCtx: hudCtx, calls: hudCalls } = createEffectContext({ time: 1000 });
      const audio = analyzeKiroAudio(hudCtx, 120);
      for (const mood of ["ink", "paper", "accent"] as const) {
        drawAtmosphericBg(
          hudCtx.ctx,
          1280,
          720,
          "#07070c",
          mood,
          "38,38,230",
          "182,178,246",
          2.4,
          0.5
        );
      }
      drawBokehOrb(hudCtx.ctx, 320, 240, 64, 0.14);
      drawBokehOrb(hudCtx.ctx, 640, 360, 80, 0.12, "127,243,255");
      drawKiroTechHUD(
        hudCtx.ctx,
        1280,
        720,
        audio,
        "#ffffff",
        { x: 400, y: 300, r: 160 },
        "TEST",
        true,
        1,
        true,
        92
      );
      drawKiroTechHUD(
        hudCtx.ctx,
        1280,
        720,
        audio,
        "#ffffff",
        { x: 820, y: 420, r: 220 },
        "TEST",
        true,
        1,
        true,
        0
      );
      expect(hudCalls.length).toBeGreaterThan(10);
    } finally {
      getContextSpy.mockRestore();
    }
  });
});

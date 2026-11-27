import { describe, expect, it, vi, beforeEach } from "vitest";
import type { EffectContext } from "./types";
import {
  analyzeKiroAudio,
  buildTribalMesh,
  COSMIC_TRIBAL_BLADES,
  decodeGlitchText,
  fbm,
  getKiroHudTopInset,
  jit,
  KIRO_TRIBAL_BLADES,
  rosetteMetrics,
  sm,
} from "./kiroMotionCore";
import { drawKiroSignalMotion, SIGNAL_SCENE_NAMES } from "./kiroSignalMotion";
import { drawKiroCosmicVoyage, COSMIC_SCENE_NAMES } from "./kiroCosmicVoyage";
import { drawKiroSunnyCollage, COLLAGE_SCENE_NAMES } from "./kiroSunnyCollage";
import { drawKiroHoloLyricMV, HOLO_SCENE_NAMES } from "./kiroHoloLyricMV";
import { drawKiroChromeTribal, CHROME_SCENE_NAMES } from "./kiroChromeTribal";
import { drawKiroCinemaShowcase, CINEMA_SCENE_NAMES } from "./kiroCinemaShowcase";
import { getCollageBakeVersion } from "./kiroCollageAssets";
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
  const ctx = new Proxy(
    {
      canvas: { width, height },
      measureText: (text: string) => ({
        width:
          Array.from(text).length *
          Number(String(props.get("font") || "24px").match(/([\d.]+)px/)?.[1] ?? 24) *
          0.6,
      }),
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
        props.set(prop, val);
        return true;
      },
    }
  ) as unknown as CanvasRenderingContext2D;

  return { ctx, calls };
}

function createEffectContext(
  overrides: Partial<EffectContext> = {},
  audioLevel = 160
): { effectCtx: EffectContext; calls: string[] } {
  const width = overrides.width ?? 1280;
  const height = overrides.height ?? 720;
  const { ctx, calls } = createMockCtx(width, height);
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

  return { effectCtx, calls };
}

describe("KIRO Motion Studio core primitives", () => {
  it("generates valid normalized tribal chrome blade meshes for KIRO and Cosmic VJ", () => {
    const kiroMesh = buildTribalMesh(KIRO_TRIBAL_BLADES, { c: [1.3, -0.16], r: 0.24 }, 3.2);
    const cosmicMesh = buildTribalMesh(COSMIC_TRIBAL_BLADES, { c: [4.44, -0.34], r: 0.62 }, 3.4);

    expect(kiroMesh.polys.length).toBe(KIRO_TRIBAL_BLADES.length + 1);
    expect(kiroMesh.tips.length).toBeGreaterThan(10);
    expect(cosmicMesh.polys.length).toBe(COSMIC_TRIBAL_BLADES.length + 1);

    for (const poly of kiroMesh.polys) {
      expect(poly.length).toBeGreaterThanOrEqual(8);
      for (const [x, y] of poly) {
        expect(Number.isFinite(x)).toBe(true);
        expect(Number.isFinite(y)).toBe(true);
      }
    }
  });

  it("produces deterministic stop-motion boil jitter and FBM noise", () => {
    expect(sm(1.0, 12)).toBe(12);
    expect(sm(1.04, 12)).toBe(12);
    expect(jit(42, 1.0, 3, 12)).toEqual(jit(42, 1.04, 3, 12));

    const n1 = fbm(2.5, 4.1, 4);
    const n2 = fbm(2.5, 4.1, 4);
    expect(n1).toBe(n2);
    expect(n1).toBeGreaterThanOrEqual(0);
    expect(n1).toBeLessThanOrEqual(1);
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

  it("analyzes real audio & idle zero-signal frames without NaN", () => {
    const { effectCtx: loud } = createEffectContext({}, 210);
    const frameLoud = analyzeKiroAudio(loud, 120);
    expect(frameLoud.rms).toBeGreaterThan(0.1);
    expect(Number.isFinite(frameLoud.beatPulse)).toBe(true);
    expect(frameLoud.spec.length).toBe(48);
    expect(frameLoud.wave.length).toBe(160);

    const { effectCtx: silent } = createEffectContext(
      { data: new Uint8Array(128), musicTime: 0 },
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
});

describe("KIRO Motion Studio 6 visualizers — full scene coverage & edge cases", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders all 13 scenes (including RISE sub-cuts, RECALL montage, and OUTRO blueprint) and 4 color schemes of kiroSignalMotion", () => {
    expect(SIGNAL_SCENE_NAMES.length).toBe(14);
    for (let sceneMode = 0; sceneMode < SIGNAL_SCENE_NAMES.length; sceneMode++) {
      for (let colorScheme = 0; colorScheme <= 3; colorScheme++) {
        const { effectCtx, calls } = createEffectContext({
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
      }
    }
    // Sweep all 8 sub-cuts of SCENE 06 — RISE (sceneMode = 6)
    for (let k = 0; k < 8; k++) {
      const { effectCtx, calls } = createEffectContext({
        params: { sceneMode: 6, colorScheme: 0, bpm: 120 },
        time: Math.round((k + 0.5) * 500),
        musicTime: (k + 0.5) * 0.5,
      });
      expect(() => drawKiroSignalMotion(effectCtx)).not.toThrow();
      expect(calls.length).toBeGreaterThan(0);
    }
  });

  it("renders all 11 cosmic shots (including WARP AWAY and OUTRO) of kiroCosmicVoyage cleanly", () => {
    expect(COSMIC_SCENE_NAMES.length).toBe(12);
    for (let sceneMode = 0; sceneMode < COSMIC_SCENE_NAMES.length; sceneMode++) {
      const { effectCtx, calls } = createEffectContext({
        params: {
          sceneMode,
          starDensity: 0.8,
          chromeSheen: 1.2,
          warpSpeed: 1.1,
          glitchIntensity: 1.0,
          hudDetail: 1.0,
        },
        time: 2000 + sceneMode * 2500,
        musicTime: 1.0 + sceneMode * 5.2,
      });
      expect(() => drawKiroCosmicVoyage(effectCtx)).not.toThrow();
      expect(calls.length).toBeGreaterThan(0);
    }
  });

  it("renders all 8 collage shots of kiroSunnyCollage including loop seam & glitch sweeps", () => {
    for (let sceneMode = 0; sceneMode < COLLAGE_SCENE_NAMES.length; sceneMode++) {
      const { effectCtx, calls } = createEffectContext({
        params: {
          sceneMode,
          stopMotionFps: 12,
          glitchContrast: 1.2,
          doodleDensity: 1.0,
          warmBloom: 1.0,
        },
        time: 1500 + sceneMode * 1200,
        musicTime: sceneMode === 0 ? 29.1 : 1.5,
      });
      expect(() => drawKiroSunnyCollage(effectCtx)).not.toThrow();
      expect(calls.length).toBeGreaterThan(0);
    }
  });

  it("renders all 18 holographic scenes and all 3 palettes of kiroHoloLyricMV with & without lyrics", () => {
    expect(HOLO_SCENE_NAMES.length).toBe(19);
    for (let sceneMode = 0; sceneMode < HOLO_SCENE_NAMES.length; sceneMode++) {
      // Test both early phase (u ~ 0.15) and late phase (u ~ 0.72) of each 2-part scene
      for (const phaseTime of [900, 4600]) {
        const { effectCtx, calls } = createEffectContext({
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
      }
    }
  });

  it("handles paused playback, instrumental songs, long lyric lines, and backward seek without locking", () => {
    const prevPlaying = mockSongState.isPlaying;
    const prevLyrics = mockSongState.currentSong.lyrics;
    const prevTrans = mockSongState.currentSong.translationLyrics;
    try {
      // 1. Paused mid-song: lyricTime stays parked at 42.5 while motion clock advances on wall time
      mockSongState.isPlaying = false;
      const { effectCtx: paused1 } = createEffectContext({ time: 1000, musicTime: 42.5 }, 0);
      const { effectCtx: paused2 } = createEffectContext({ time: 2500, musicTime: 42.5 }, 0);
      const a1 = analyzeKiroAudio(paused1, 120);
      const a2 = analyzeKiroAudio(paused2, 120);
      expect(a1.lyricTime).toBeCloseTo(42.5, 4);
      expect(a2.lyricTime).toBeCloseTo(42.5, 4);
      expect(a2.musicTime).toBeGreaterThan(a1.musicTime);

      // 2. Very long lyric line + long translation + backward seek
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

      // 3. Instrumental track (empty lyrics)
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

  it("renders all 7 studio phases (including tension break [5.25..5.78] and progressive blueprint guides) and 4 accent themes of kiroChromeTribal", () => {
    expect(CHROME_SCENE_NAMES.length).toBe(8);
    for (let sceneMode = 0; sceneMode < CHROME_SCENE_NAMES.length; sceneMode++) {
      const { effectCtx, calls } = createEffectContext({
        params: {
          sceneMode,
          accentTheme: sceneMode % 4,
          glintIntensity: 1.3,
          cameraEnergy: 1.0,
          chromeContrast: 1.2,
        },
        time: 2200 + sceneMode * 1400,
        musicTime: 2.0 + sceneMode * 2.4,
      });
      expect(() => drawKiroChromeTribal(effectCtx)).not.toThrow();
      expect(calls.length).toBeGreaterThan(0);
    }

    // Explicitly hit the restored [5.25..5.78] tensionBreak window and early blueprint interpolation
    for (const mt of [0.35, 1.4, 5.45, 7.2, 12.5]) {
      const { effectCtx, calls } = createEffectContext({
        params: { sceneMode: 0, accentTheme: 0 },
        time: mt * 1000,
        musicTime: mt,
      });
      expect(() => drawKiroChromeTribal(effectCtx)).not.toThrow();
      expect(calls.length).toBeGreaterThan(0);
    }

    // Verify progressive 2-point blueprint guide line interpolation: early u draws shorter guide spans than late u
    const measureMaxGuideSegment = (timeMs: number) => {
      const { effectCtx } = createEffectContext({
        params: { sceneMode: 1, accentTheme: 0, cameraEnergy: 0 },
        time: timeMs,
        musicTime: 0,
      });
      const segments: number[] = [];
      let lastX = 0;
      let lastY = 0;
      const origMoveTo = effectCtx.ctx.moveTo;
      const origLineTo = effectCtx.ctx.lineTo;
      effectCtx.ctx.moveTo = vi.fn((x: number, y: number) => {
        lastX = x;
        lastY = y;
        origMoveTo(x, y);
      });
      effectCtx.ctx.lineTo = vi.fn((x: number, y: number) => {
        segments.push(Math.hypot(x - lastX, y - lastY));
        lastX = x;
        lastY = y;
        origLineTo(x, y);
      });
      drawKiroChromeTribal(effectCtx);
      return Math.max(0, ...segments);
    };
    // At t=640ms (u=0.16), the horizontal 2-point line (idx=2, starts at 0.14) is only partially drawn
    // whereas at t=3600ms (u=0.90), it is drawn full-length across the studio.
    expect(measureMaxGuideSegment(640)).toBeLessThan(measureMaxGuideSegment(3600) * 0.8);
  });

  it("renders all 14 showcase scenes, auto-montage, and 4 color schemes of kiroCinemaShowcase cleanly", () => {
    expect(CINEMA_SCENE_NAMES.length).toBe(15);
    for (let sceneMode = 0; sceneMode < CINEMA_SCENE_NAMES.length; sceneMode++) {
      for (let colorScheme = 0; colorScheme <= 3; colorScheme++) {
        const { effectCtx, calls } = createEffectContext({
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
      }
    }
    // Verify split-screen strobe + padlock unlock post-trigger timing
    for (const sceneMode of [3, 10, 13]) {
      for (const tMs of [200, 1800]) {
        const { effectCtx, calls } = createEffectContext({
          params: { sceneMode, colorScheme: 0, bpm: 120 },
          time: tMs,
          musicTime: tMs / 1000,
        });
        expect(() => drawKiroCinemaShowcase(effectCtx)).not.toThrow();
        expect(calls.length).toBeGreaterThan(0);
      }
    }
  });

  it("safely no-ops on zero or negative viewport dimensions and empty audio arrays", () => {
    const fns = [
      drawKiroSignalMotion,
      drawKiroCosmicVoyage,
      drawKiroSunnyCollage,
      drawKiroHoloLyricMV,
      drawKiroChromeTribal,
      drawKiroCinemaShowcase,
    ];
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

  it("registers all 6 KIRO effects in visualizationStore defaults, presets, and AI agent tools", async () => {
    const store = useVisualizationStore.getState();
    const kiroIds = [
      "kiroSignalMotion",
      "kiroCosmicVoyage",
      "kiroSunnyCollage",
      "kiroHoloLyricMV",
      "kiroChromeTribal",
      "kiroCinemaShowcase",
    ] as const;

    for (const id of kiroIds) {
      expect(store.effectSettings[id]).toBeDefined();
      expect(store.presets.some((p) => p.effect === id)).toBe(true);
    }

    // Verify AI tool alias mapping resolves every KIRO visualizer
    const aliasPairs: [string, string][] = [
      ["全息恋人MV", "kiroHoloLyricMV"],
      ["AE动力矩阵", "kiroSignalMotion"],
      ["星海铬金", "kiroCosmicVoyage"],
      ["阳光拼贴", "kiroSunnyCollage"],
      ["部落铬金", "kiroChromeTribal"],
      ["影院展映台", "kiroCinemaShowcase"],
      ["cinema showcase", "kiroCinemaShowcase"],
    ];
    for (const [alias, expected] of aliasPairs) {
      const res = await executeTool("switch_visualizer", { effect: alias });
      expect(res.success).toBe(true);
      expect(useVisualizationStore.getState().currentEffect).toBe(expected);
    }
  });

  it("exercises full offscreen baking, post-FX, and all 8 sunny collage shots + cinema mini-frames when 2D canvas is available", () => {
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockImplementation(function (this: HTMLCanvasElement, contextId: string) {
        if (contextId !== "2d") return null;
        return createMockCtx(this.width || 640, this.height || 360).ctx;
      } as unknown as typeof HTMLCanvasElement.prototype.getContext);

    try {
      // Exercise all 8 shots of kiroSunnyCollage including Shot C beat 2 real snapB, Shot D strips + alignment (15.2s), Shot E space sheep, Shot F paper grain + cached E/B/A/gBase mosaic (20.2-21.7s), Shot G cold sweeps, Shot H torn paper strips
      const sunnyTimes = [
        1.5, 6.2, 10.1, 10.6, 11.1, 11.6, 13.4, 15.2, 17.5, 20.2, 20.8, 21.3, 21.7, 23.1, 24.1,
        26.5, 27.5, 29.0,
      ];
      for (const mt of sunnyTimes) {
        const { effectCtx, calls } = createEffectContext({
          params: {
            sceneMode: 0,
            stopMotionFps: 12,
            glitchContrast: 1.2,
            doodleDensity: 1.0,
            warmBloom: 1.0,
          },
          time: mt * 1000,
          musicTime: mt,
        });
        // Simulate DPR=2 transform on main canvas to test HiDPI offscreen + DPR-safe glitch rects
        (
          effectCtx.ctx as unknown as { getTransform: () => { a: number; d: number } }
        ).getTransform = () => ({ a: 2, d: 2 });
        expect(() => drawKiroSunnyCollage(effectCtx)).not.toThrow();
        expect(calls.length).toBeGreaterThan(0);
      }
      expect(getCollageBakeVersion()).toBeGreaterThanOrEqual(1);

      // Exercise offscreen post-FX + baked sprites + mini-frames for the other 5 KIRO effects
      const others = [
        drawKiroSignalMotion,
        drawKiroCosmicVoyage,
        drawKiroHoloLyricMV,
        drawKiroChromeTribal,
        drawKiroCinemaShowcase,
      ];
      for (const fn of others) {
        for (const smMode of [5, 7, 8, 10, 11]) {
          const { effectCtx, calls } = createEffectContext({
            params: { sceneMode: smMode, glitchIntensity: 1.5, chromaAmount: 1.5 },
            time: 8500,
            musicTime: 8.5,
          });
          expect(() => fn(effectCtx)).not.toThrow();
          expect(calls.length).toBeGreaterThan(0);
        }
      }
    } finally {
      getContextSpy.mockRestore();
    }
  });
});

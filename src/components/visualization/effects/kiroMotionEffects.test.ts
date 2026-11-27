import { describe, expect, it, vi, beforeEach } from "vitest";
import type { EffectContext } from "./types";
import {
  analyzeKiroAudio,
  buildTribalMesh,
  COSMIC_TRIBAL_BLADES,
  decodeGlitchText,
  fbm,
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
  });
});

describe("KIRO Motion Studio 5 visualizers — full scene coverage & edge cases", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders all 10 scenes and 4 color schemes of kiroSignalMotion cleanly", () => {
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
  });

  it("renders all 9 cosmic scenes of kiroCosmicVoyage cleanly", () => {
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

  it("renders all 12 holographic scenes and all 3 palettes of kiroHoloLyricMV with & without lyrics", () => {
    for (let sceneMode = 0; sceneMode < HOLO_SCENE_NAMES.length; sceneMode++) {
      const { effectCtx, calls } = createEffectContext({
        params: {
          sceneMode,
          colorScheme: sceneMode % 3,
          showLyrics: sceneMode % 2,
          letterbox: 1.0,
          glowIntensity: 1.0,
          glitchIntensity: 0.9,
        },
        time: 3000 + sceneMode * 1600,
        musicTime: 5.5,
      });
      expect(() => drawKiroHoloLyricMV(effectCtx)).not.toThrow();
      expect(calls.length).toBeGreaterThan(0);
    }
  });

  it("renders all 6 studio phases and all 4 accent themes of kiroChromeTribal cleanly", () => {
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
  });

  it("safely no-ops on zero or negative viewport dimensions and empty audio arrays", () => {
    const fns = [
      drawKiroSignalMotion,
      drawKiroCosmicVoyage,
      drawKiroSunnyCollage,
      drawKiroHoloLyricMV,
      drawKiroChromeTribal,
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

  it("registers all 5 KIRO effects in visualizationStore defaults, presets, and AI agent tools", async () => {
    const store = useVisualizationStore.getState();
    const kiroIds = [
      "kiroSignalMotion",
      "kiroCosmicVoyage",
      "kiroSunnyCollage",
      "kiroHoloLyricMV",
      "kiroChromeTribal",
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
    ];
    for (const [alias, expected] of aliasPairs) {
      const res = await executeTool("switch_visualizer", { effect: alias });
      expect(res.success).toBe(true);
      expect(useVisualizationStore.getState().currentEffect).toBe(expected);
    }
  });

  it("exercises full offscreen baking, post-FX, and all 8 sunny collage shots when 2D canvas is available", () => {
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockImplementation(function (this: HTMLCanvasElement, contextId: string) {
        if (contextId !== "2d") return null;
        return createMockCtx(this.width || 640, this.height || 360).ctx;
      } as unknown as typeof HTMLCanvasElement.prototype.getContext);

    try {
      // Exercise all 8 shots of kiroSunnyCollage including Shot C Klein-blue glitch, Shot D strips, Shot E space sheep, Shot F mosaic, Shot G cold sweeps, Shot H torn paper strips
      const sunnyTimes = [
        1.5, 6.2, 10.1, 10.6, 11.1, 11.6, 13.4, 17.5, 20.8, 21.7, 23.1, 24.1, 26.5, 27.5, 29.0,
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
        expect(() => drawKiroSunnyCollage(effectCtx)).not.toThrow();
        expect(calls.length).toBeGreaterThan(0);
      }

      // Exercise offscreen post-FX + baked sprites for the other 4 KIRO effects
      const others = [
        drawKiroSignalMotion,
        drawKiroCosmicVoyage,
        drawKiroHoloLyricMV,
        drawKiroChromeTribal,
      ];
      for (const fn of others) {
        const { effectCtx, calls } = createEffectContext({
          params: { sceneMode: 5, glitchIntensity: 1.5, chromaAmount: 1.5 },
          time: 8500,
          musicTime: 8.5,
        });
        expect(() => fn(effectCtx)).not.toThrow();
        expect(calls.length).toBeGreaterThan(0);
      }
    } finally {
      getContextSpy.mockRestore();
    }
  });
});

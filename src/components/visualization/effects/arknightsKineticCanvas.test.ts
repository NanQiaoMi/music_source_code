import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Song } from "@/types/song";
import type { EffectContext } from "./types";
import { ArkAudioTelemetry } from "./arknightsAudio";
import {
  evaluateArknightsCamera,
  evaluateCubicBezier,
  PRE_LOCK_LEAD_SEC,
  resolveNodeLifecycle,
} from "./arknightsCamera";
import {
  ARK_NEAR_CLIP_DIST,
  buildWeldedTracePoints,
  proj3D,
  projectPinholePlane,
} from "./arknightsGraphics";
import { drawArknightsKineticCanvas, ARK_THEME_NAMES } from "./arknightsKineticCanvas";
import {
  ALL_ARK_PROTOTYPES,
  buildArknightsWorldPlan,
  buildTextBigrams,
  computeJaccardSimilarity,
  obbIntersects,
  type ArkCanvasNode,
} from "./arknightsPlanner";
import {
  createArkTextMeasureCache,
  isPolarityFlashActive,
  LOD_SIMPLIFY_ZOOM_THRESHOLD,
  POLARITY_FLASH_COOLDOWN_SEC,
  POLARITY_FLASH_MAX_SEC,
  renderArknightsNode,
  resolvePortalLetterRenderState,
} from "./arknightsPrototypes";
import {
  ARK_PALETTES,
  ARK_TYPE_SCALE,
  bumpArkFontEpochForTest,
  decodeArkStreamText,
  getArkFontEpoch,
  quantizeStepTime,
  resolveArkPalette,
} from "./arknightsTheme";
import { useVisualizationStore } from "@/store/visualizationStore";
import { executeTool } from "@/services/aiAgentTools";

const mockAudioState = vi.hoisted(() => ({
  currentSong: null as Song | null,
  isPlaying: true,
  currentTime: 0,
  duration: 120,
  playbackRate: 1,
}));

vi.mock("@/store/audioStore", () => ({
  useAudioStore: { getState: () => mockAudioState },
}));
vi.mock("@/store/playerStore", () => ({
  usePlayerStore: { getState: () => mockAudioState },
}));

const SAMPLE_LRC = [
  "[00:04.00]在灰暗的天幕之下启动神经连接",
  "[00:08.50]尘埃掠过罗德岛甲板的钢铁边缘",
  "[00:13.00]信号正在逼近临界阈值",
  "[00:17.20]我们穿过源石风暴寻找黎明",
  "[00:21.50]我们穿过源石风暴寻找黎明",
  "[00:26.00]黑夜尽头亮起金色坐标",
  "[00:34.00]静默的频道在轨道上方回响",
  "[00:38.40]穿过孤星的穹顶与失重尘埃",
  "[00:42.80]我们穿过源石风暴寻找黎明",
  "[00:47.20]黑夜尽头亮起金色坐标",
  "[00:52.00]终末的档案在此刻封存",
].join("\n");

const SAMPLE_TRANS_LRC = [
  "[00:04.00]Initiate neural link beneath the ash sky",
  "[00:17.20]Through the Originium storm we seek the dawn",
  "[00:42.80]Through the Originium storm we seek the dawn",
].join("\n");

interface RecordedCtxOps {
  ctx: CanvasRenderingContext2D;
  compositeOps: string[];
  fillStyles: string[];
  fillRects: Array<[number, number, number, number]>;
  fillTexts: string[];
  fillTextCalls: Array<{ text: string; x: number; y: number }>;
  setTransformCalls: Array<unknown[]>;
}

function createRecordedMockCtx(width = 1280, height = 720): RecordedCtxOps {
  const compositeOps: string[] = [];
  const fillStyles: string[] = [];
  const fillRects: Array<[number, number, number, number]> = [];
  const fillTexts: string[] = [];
  const fillTextCalls: Array<{ text: string; x: number; y: number }> = [];
  const setTransformCalls: Array<unknown[]> = [];
  const props = new Map<PropertyKey, unknown>();

  const ctx = new Proxy(
    {
      canvas: { width, height },
      measureText: (text: string) => {
        const fontPx = Number(String(props.get("font") || "24px").match(/([\d.]+)px/)?.[1] ?? 24);
        return { width: Array.from(text).length * fontPx * 0.62 };
      },
      createRadialGradient: () => ({ addColorStop: vi.fn() }),
      createLinearGradient: () => ({ addColorStop: vi.fn() }),
      createPattern: () => null,
      setTransform: vi.fn((...args: unknown[]) => {
        setTransformCalls.push(args);
      }),
      fillRect: vi.fn((x: number, y: number, w: number, h: number) => {
        fillRects.push([x, y, w, h]);
      }),
      fillText: vi.fn((text: string, x = 0, y = 0) => {
        const str = String(text);
        fillTexts.push(str);
        fillTextCalls.push({ text: str, x, y });
      }),
    },
    {
      get(target, prop, receiver) {
        if (Reflect.has(target, prop)) return Reflect.get(target, prop, receiver);
        if (!props.has(prop)) {
          props.set(prop, vi.fn());
        }
        return props.get(prop);
      },
      set(_target, prop, val) {
        props.set(prop, val);
        if (prop === "globalCompositeOperation") compositeOps.push(String(val));
        if (prop === "fillStyle" && typeof val === "string") fillStyles.push(val);
        return true;
      },
    }
  ) as unknown as CanvasRenderingContext2D;

  return {
    ctx,
    compositeOps,
    fillStyles,
    fillRects,
    fillTexts,
    fillTextCalls,
    setTransformCalls,
  };
}

function createEffectCtx(
  overrides: Partial<EffectContext> = {},
  audioLevel = 140
): { effectCtx: EffectContext; recorded: RecordedCtxOps } {
  const width = overrides.width ?? 1280;
  const height = overrides.height ?? 720;
  const recorded = createRecordedMockCtx(width, height);
  const data = new Uint8Array(128);
  for (let i = 0; i < data.length; i += 1) {
    data[i] = Math.max(0, Math.min(255, Math.round(audioLevel * (1 - i / 150))));
  }

  const effectCtx: EffectContext = {
    ctx: recorded.ctx,
    width,
    height,
    data,
    params: {
      colorScheme: 0,
      cameraEnergy: 1.0,
      parallaxDepth: 1.0,
      blueprintDensity: 1.0,
      hudDetail: 1.0,
      motionFx: 1.0,
      boilFps: 12,
    },
    time: 1000,
    musicTime: 17.5,
    refs: {
      particles: { current: [] },
      nebulaStars: { current: [] },
      spectrumStars: { current: [] },
      matrixDrops: { current: [] },
      smoothBass: { current: 0 },
      smoothMid: { current: 0 },
      smoothTreble: { current: 0 },
      bokeh: { current: [] },
      shockwaves: { current: [] },
    },
    theme: { primary: 45, secondary: 205, accent: 18 },
    utils: { getThemeBaseHue: () => 45 },
    ...overrides,
  };

  return { effectCtx, recorded };
}

beforeEach(() => {
  mockAudioState.currentSong = {
    id: "ark-test-song",
    title: "源石风暴 // ORIGINIUM",
    artist: "Monster Siren Records",
    album: "Lone Trail OST",
    source: "local",
    duration: 72,
    lyrics: SAMPLE_LRC,
    translationLyrics: SAMPLE_TRANS_LRC,
  };
  mockAudioState.isPlaying = true;
  mockAudioState.currentTime = 17.5;
  mockAudioState.duration = 72;
  mockAudioState.playbackRate = 1;
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false }))
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Arknights theme, typography & font epoch", () => {
  it("defines 4 dark/light-safe themes with exact palette specifications and 8:1 T1:T6 ratio", () => {
    expect(ARK_PALETTES).toHaveLength(4);
    expect(ARK_THEME_NAMES).toHaveLength(4);
    expect(resolveArkPalette(0)).toMatchObject({
      isLight: false,
      bg: "#111315",
      accent: "#F1C644",
    });
    expect(resolveArkPalette(1)).toMatchObject({
      isLight: false,
      bg: "#09111E",
      accent: "#38B6FF",
    });
    expect(resolveArkPalette(2)).toMatchObject({ isLight: true, bg: "#E8E4DA", accent: "#B8292F" });
    expect(resolveArkPalette(3)).toMatchObject({
      isLight: false,
      bg: "#15171A",
      accent: "#FFE600",
    });
    expect(ARK_TYPE_SCALE.T1 / ARK_TYPE_SCALE.T6).toBe(8);
  });

  it("quantizes 12fps local step time and increments fontEpoch for cache invalidation", () => {
    expect(quantizeStepTime(1.01, 12)).toBeCloseTo(1.0, 5);
    expect(quantizeStepTime(1.07, 12)).toBeCloseTo(1.0, 5);
    expect(quantizeStepTime(1.09, 12)).toBeCloseTo(13 / 12, 5);
    expect(quantizeStepTime(1.07, 60)).toBeCloseTo(1.07, 5);

    const before = getArkFontEpoch();
    const after = bumpArkFontEpochForTest();
    expect(after).toBe(before + 1);
    expect(getArkFontEpoch()).toBe(after);

    const decodedFull = decodeArkStreamText(["泰", "拉", "终", "端"], 1, 7, 12);
    expect(decodedFull).toBe("泰拉终端");
    const decodedMid = decodeArkStreamText(["泰", "拉", "终", "端"], 0.5, 7, 12);
    expect(decodedMid.startsWith("泰拉")).toBe(true);
  });
});

describe("2.5D Pinhole projection, 3D octahedron & G9 welded traces", () => {
  it("computes exact pinhole scale s(zL) = zoom / (1 + (zL/900)*zoom) and clips near planes", () => {
    const main = projectPinholePlane(1.2, 0);
    const far = projectPinholePlane(1.2, 1100);
    const near = projectPinholePlane(1.2, -240);

    expect(main).not.toBeNull();
    expect(far).not.toBeNull();
    expect(near).not.toBeNull();
    expect(main!.scale).toBeCloseTo(1.2, 6);
    expect(far!.scale).toBeCloseTo(1.2 / (1 + (1100 / 900) * 1.2), 6);
    expect(near!.scale).toBeGreaterThan(main!.scale);
    expect(far!.scale).toBeLessThan(main!.scale);

    // Near clip guard: zoom = 3.6 -> Zc = -250 -> zL = -240 -> depth = 10 <= 90 -> clipped!
    const clipped = projectPinholePlane(3.6, -240);
    expect(clipped).toBeNull();
    // Just beyond near clip distance
    const justVisible = projectPinholePlane(1.0, -900 + ARK_NEAR_CLIP_DIST + 1);
    expect(justVisible).not.toBeNull();
  });

  it("builds strict 0°/90°/45° welded traces and finite 3D projections", () => {
    const cases: Array<[number, number, number, number]> = [
      [0, 0, 1200, 480],
      [0, 0, 320, 1100],
      [500, -200, -400, 620],
      [100, 100, 100, 900],
    ];
    for (const [ax, ay, bx, by] of cases) {
      const pts = buildWeldedTracePoints(ax, ay, bx, by);
      expect(pts[0]).toEqual([ax, ay]);
      expect(pts[pts.length - 1]).toEqual([bx, by]);
      for (let i = 0; i < pts.length - 1; i += 1) {
        const dx = Math.abs(pts[i + 1]![0] - pts[i]![0]);
        const dy = Math.abs(pts[i + 1]![1] - pts[i]![1]);
        const isAxisAligned = dx < 0.01 || dy < 0.01;
        const isDiagonal45 = Math.abs(dx - dy) < 0.01;
        expect(isAxisAligned || isDiagonal45).toBe(true);
      }
    }

    const p = proj3D(1, -1.35, 0.5, 0.4, 0.9, 0.2, 300);
    expect(Number.isFinite(p.x)).toBe(true);
    expect(Number.isFinite(p.y)).toBe(true);
    expect(p.scale).toBeGreaterThan(0);
  });
});

describe("Two-layer deterministic world planner & OBB anti-overlap", () => {
  it("detects repeated chorus lines via 2-gram Jaccard >= 0.55 and spawns >=4s interludes", () => {
    const a = buildTextBigrams("我们穿过源石风暴寻找黎明");
    const b = buildTextBigrams("我们穿过源石风暴寻找黎明!");
    expect(computeJaccardSimilarity(a, b)).toBeGreaterThanOrEqual(0.55);

    const plan = buildArknightsWorldPlan({
      songId: "ark-test",
      title: "源石风暴",
      artist: "MSR",
      album: "Lone Trail",
      lyricsText: SAMPLE_LRC,
      translationLyricsText: SAMPLE_TRANS_LRC,
      duration: 72,
    });

    expect(plan.instrumental).toBe(false);
    expect(plan.nodes.some((n) => n.section === "intro")).toBe(true);
    expect(plan.nodes.some((n) => n.section === "chorus")).toBe(true);
    expect(plan.nodes.some((n) => n.section === "interlude")).toBe(true);
    expect(plan.nodes.some((n) => n.section === "outro")).toBe(true);
    expect(plan.edges.length).toBe(plan.nodes.length - 1);
  });

  it("guarantees zero OBB overlaps across all placed nodes and deterministic compilation", () => {
    const longLrc = Array.from(
      { length: 28 },
      (_, i) => `[00:${String(i * 2).padStart(2, "0")}.00]测试泰拉无限画布节点第${i + 1}行`
    ).join("\n");

    const planA = buildArknightsWorldPlan({
      songId: "overlap-test",
      title: "Long Track",
      artist: "PRTS",
      album: "",
      lyricsText: longLrc,
      translationLyricsText: "",
      duration: 64,
    });
    const planB = buildArknightsWorldPlan({
      songId: "overlap-test",
      title: "Long Track",
      artist: "PRTS",
      album: "",
      lyricsText: longLrc,
      translationLyricsText: "",
      duration: 64,
    });

    expect(planA.nodes.map((n) => [n.x, n.y, n.rot, n.prototype])).toEqual(
      planB.nodes.map((n) => [n.x, n.y, n.rot, n.prototype])
    );

    for (let i = 0; i < planA.nodes.length; i += 1) {
      for (let j = i + 1; j < planA.nodes.length; j += 1) {
        const na = planA.nodes[i]!;
        const nb = planA.nodes[j]!;
        const intersects = obbIntersects(
          { x: na.x, y: na.y, hw: na.w * 0.5, hh: na.h * 0.5, rot: na.rot },
          { x: nb.x, y: nb.y, hw: nb.w * 0.5, hh: nb.h * 0.5, rot: nb.rot },
          80
        );
        expect(intersects).toBe(false);
      }
    }
  });

  it("builds a full 12–18 node acoustic survey map for instrumental tracks", () => {
    const plan = buildArknightsWorldPlan({
      songId: "inst-track",
      title: "Operation Pyrite",
      artist: "MSR",
      album: "CC#2",
      lyricsText: "",
      translationLyricsText: "",
      duration: 210,
    });

    expect(plan.instrumental).toBe(true);
    expect(plan.nodes.length).toBeGreaterThanOrEqual(12);
    expect(plan.nodes.length).toBeLessThanOrEqual(18);
    expect(plan.nodes[0]!.section).toBe("intro");
    expect(plan.nodes[plan.nodes.length - 1]!.section).toBe("outro");
  });

  it("enforces anti-vertigo hard limits: T3 interval >= 12s, bounded rotation, and short-line damping", () => {
    const rapidLrc = [
      "[00:01.00]短句一",
      "[00:01.40]短句二",
      "[00:01.85]短句三",
      "[00:02.30]短句四",
      ...Array.from(
        { length: 24 },
        (_, i) => `[00:${String(5 + i * 2).padStart(2, "0")}.00]泰拉档案记录段落${i + 1}`
      ),
    ].join("\n");

    const plan = buildArknightsWorldPlan({
      songId: "anti-vertigo",
      title: "Guardrail",
      artist: "PRTS",
      album: "",
      lyricsText: rapidLrc,
      translationLyricsText: "",
      duration: 62,
    });

    let prevT3Time = -Infinity;
    for (const node of plan.nodes) {
      expect(Math.abs(node.rot)).toBeLessThanOrEqual(Math.PI / 2 + 1e-6);
      if (node.isShortLine) {
        expect(node.transitionIn).not.toBe("T3");
        expect(node.transitionIn).not.toBe("T4");
      }
      if (node.transitionIn === "T3") {
        expect(node.tStart - prevT3Time).toBeGreaterThanOrEqual(12.0 - 1e-6);
        prevT3Time = node.tStart;
      }
    }
  });
});

describe("AE camera rig, 4-stage lifecycle, portal threshold & polarity flash", () => {
  it("evaluates C² cubic-bezier curves monotonically and produces seekable camera poses", () => {
    let prevVal = -1;
    for (let i = 0; i <= 20; i += 1) {
      const { value, velocity } = evaluateCubicBezier(i / 20, 0.84, 0, 0.16, 1);
      expect(value).toBeGreaterThanOrEqual(prevVal - 1e-6);
      expect(velocity).toBeGreaterThanOrEqual(0);
      prevVal = value;
    }

    const plan = buildArknightsWorldPlan({
      songId: "cam-test",
      title: "Cam Test",
      artist: "PRTS",
      album: "",
      lyricsText: SAMPLE_LRC,
      translationLyricsText: "",
      duration: 72,
    });

    const cam1 = evaluateArknightsCamera(plan, 17.5, {
      cameraEnergy: 1.0,
      beatPulse: 0.4,
      reducedMotion: false,
    });
    const cam2 = evaluateArknightsCamera(plan, 17.5, {
      cameraEnergy: 1.0,
      beatPulse: 0.4,
      reducedMotion: false,
    });
    expect(cam1).toEqual(cam2);

    const camReduced = evaluateArknightsCamera(plan, 17.5, {
      cameraEnergy: 1.5,
      beatPulse: 1.0,
      reducedMotion: true,
    });
    expect(camReduced.rotation).toBe(0);
    expect(camReduced.skewX).toBe(0);
    expect(camReduced.skewY).toBe(0);
    expect(camReduced.speedNorm).toBe(0);
  });

  it("transitions node lifecycle across pre-arrival -> pre-lock -> active -> post-departure", () => {
    const node = {
      tStart: 10,
      tEnd: 14,
      tRevealEnd: 12,
    } as ArkCanvasNode;

    expect(resolveNodeLifecycle(node, 9.0).phase).toBe("pre-arrival");
    expect(resolveNodeLifecycle(node, 10 - PRE_LOCK_LEAD_SEC * 0.5).phase).toBe("pre-lock");
    expect(resolveNodeLifecycle(node, 11.0).phase).toBe("active");
    expect(resolveNodeLifecycle(node, 11.0).revealProgress).toBeCloseTo(0.5, 4);
    expect(resolveNodeLifecycle(node, 15.0).phase).toBe("post-departure");
    expect(resolveNodeLifecycle(node, 15.0).revealProgress).toBe(1);
  });

  it("enforces PORTAL_THROUGH_LETTER [260,380] solid->stroke and [380,560] fadeout & <=36ms polarity flash", () => {
    const small = resolvePortalLetterRenderState(200);
    expect(small.fillAlpha).toBe(1);
    expect(small.strokeAlpha).toBe(0);
    expect(small.visible).toBe(true);

    const midTransition = resolvePortalLetterRenderState(320);
    expect(midTransition.fillAlpha).toBeGreaterThan(0);
    expect(midTransition.fillAlpha).toBeLessThan(1);
    expect(midTransition.strokeAlpha).toBeGreaterThan(0);
    expect(midTransition.strokeWidthWorld).toBe(2.0);

    const pureStroke = resolvePortalLetterRenderState(380);
    expect(pureStroke.fillAlpha).toBeCloseTo(0, 5);
    expect(pureStroke.strokeAlpha).toBeCloseTo(1, 5);

    const fading = resolvePortalLetterRenderState(470);
    expect(fading.fillAlpha).toBe(0);
    expect(fading.strokeAlpha).toBeGreaterThan(0);
    expect(fading.strokeAlpha).toBeLessThan(1);

    const hidden = resolvePortalLetterRenderState(560);
    expect(hidden.visible).toBe(false);
    expect(hidden.strokeAlpha).toBe(0);

    const slamNode = { tStart: 20 } as ArkCanvasNode;
    expect(isPolarityFlashActive(slamNode, 20.02, 10, false)).toBe(true);
    expect(isPolarityFlashActive(slamNode, 20 + POLARITY_FLASH_MAX_SEC + 0.005, 10, false)).toBe(
      false
    );
    expect(
      isPolarityFlashActive(slamNode, 20.01, 20 - POLARITY_FLASH_COOLDOWN_SEC + 0.2, false)
    ).toBe(false);
    expect(isPolarityFlashActive(slamNode, 20.01, 10, true)).toBe(false);
  });

  it("renders all 8 prototypes across active & macro LOD (<0.35 zoom) without throwing", () => {
    const { ctx } = createRecordedMockCtx(1280, 720);
    const audio = new ArkAudioTelemetry().update(new Uint8Array(128).fill(120), 1 / 60, 1.5, true);
    const cache = createArkTextMeasureCache(getArkFontEpoch());
    const palette = resolveArkPalette(0);

    for (const prototype of ALL_ARK_PROTOTYPES) {
      const node: ArkCanvasNode = {
        id: `proto-${prototype}`,
        index: 0,
        seed: 12345,
        section: "chorus",
        prototype,
        tStart: 10,
        tEnd: 15,
        tRevealEnd: 12.5,
        text: "穿过源石风暴寻找黎明",
        translation: "Seek the dawn",
        codeTag: "PRTS-001 // CHORUS",
        subLabel: "TEST",
        x: 0,
        y: 0,
        w: 1080,
        h: 520,
        rot: 0,
        targetZoom: 1,
        transitionIn: "T1",
        transitionDuration: 0.5,
        isShortLine: false,
      };

      expect(() =>
        renderArknightsNode({
          ctx,
          node,
          lifecycle: resolveNodeLifecycle(node, 11.2),
          palette,
          audio,
          t60: 11.2,
          t12: quantizeStepTime(11.2, 12),
          camZoom: 1.0,
          worldToScreenScale: 0.7,
          measureCache: cache,
          reducedMotion: false,
          polarityFlashAllowed: prototype === "POLARITY_SLAM",
        })
      ).not.toThrow();

      // Macro LOD (< 0.35 zoom)
      expect(() =>
        renderArknightsNode({
          ctx,
          node,
          lifecycle: resolveNodeLifecycle(node, 11.2),
          palette,
          audio,
          t60: 11.2,
          t12: quantizeStepTime(11.2, 12),
          camZoom: LOD_SIMPLIFY_ZOOM_THRESHOLD - 0.12,
          worldToScreenScale: 0.16,
          measureCache: cache,
          reducedMotion: false,
          polarityFlashAllowed: false,
        })
      ).not.toThrow();
    }
  });
});

describe("Instance-level dt-normalized ArkAudioTelemetry", () => {
  it("isolates instances, avoids false beats on silence, and detects real low-band onsets", () => {
    const a = new ArkAudioTelemetry();
    const b = new ArkAudioTelemetry();
    const silent = new Uint8Array(128);
    const loud = new Uint8Array(128);
    for (let i = 0; i < 14; i += 1) loud[i] = 240;

    // Warm up silence
    for (let i = 0; i < 10; i += 1) {
      const frame = a.update(silent, 1 / 60, i / 60, true);
      expect(frame.beatHit).toBe(false);
      expect(frame.hasSignal).toBe(false);
    }

    // Sudden real onset on instance A must not leak into instance B
    const hitFrame = a.update(loud, 1 / 60, 1.0, true);
    const silentB = b.update(silent, 1 / 60, 1.0, true);
    expect(hitFrame.hasSignal).toBe(true);
    expect(hitFrame.beatHit).toBe(true);
    expect(silentB.hasSignal).toBe(false);
    expect(silentB.beatHit).toBe(false);
    expect(hitFrame.bars32.length).toBe(32);
    expect(hitFrame.synthWave.length).toBe(64);
  });
});

describe("End-to-end drawArknightsKineticCanvas, dark/light safety & store/AI wiring", () => {
  it("clears opaque background on first rect and never uses screen/lighter on Babel light theme", () => {
    const { effectCtx, recorded } = createEffectCtx({
      params: {
        colorScheme: 2, // Babel paper-white #E8E4DA
        cameraEnergy: 1.5,
        parallaxDepth: 1.2,
        blueprintDensity: 1.0,
        hudDetail: 1.0,
        motionFx: 1.5,
        boilFps: 12,
      },
      time: 1000,
    });

    // Advance several frames right through a high-speed camera transition
    mockAudioState.currentTime = 17.25;
    for (let f = 0; f < 8; f += 1) {
      effectCtx.time = 1000 + f * 16.67;
      drawArknightsKineticCanvas(effectCtx);
    }

    expect(recorded.fillStyles[0]).toBe("#E8E4DA");
    expect(recorded.fillRects[0]).toEqual([0, 0, 1280, 720]);
    expect(recorded.compositeOps).not.toContain("screen");
    expect(recorded.compositeOps).not.toContain("lighter");
  });

  it("handles standby (no song), tiny viewport, and all 4 themes cleanly", () => {
    mockAudioState.currentSong = null;
    mockAudioState.isPlaying = false;
    mockAudioState.currentTime = 0;

    for (let scheme = 0; scheme < 4; scheme += 1) {
      const { effectCtx } = createEffectCtx({
        width: 320,
        height: 240,
        params: { colorScheme: scheme },
      });
      expect(() => drawArknightsKineticCanvas(effectCtx)).not.toThrow();
    }
  });

  it("registers 7 params, 2 presets in visualizationStore and AI agent aliases", async () => {
    const store = useVisualizationStore.getState();
    const params = store.effectSettings.arknightsKineticCanvas;
    expect(params).toBeDefined();
    expect(Object.keys(params)).toHaveLength(7);

    const arkPresets = store.presets.filter((p) => p.effect === "arknightsKineticCanvas");
    expect(arkPresets).toHaveLength(2);

    const res1 = await executeTool("switch_visualizer", { effect: "泰拉无限画布" });
    expect(res1.success).toBe(true);
    expect(useVisualizationStore.getState().currentEffect).toBe("arknightsKineticCanvas");

    const res2 = await executeTool("switch_visualizer", { effect: "明日方舟鹰角拉镜" });
    expect(res2.success).toBe(true);
    expect(useVisualizationStore.getState().currentEffect).toBe("arknightsKineticCanvas");
  });

  it("projects 60fps continuous music time between 250ms store ticks and invalidates cache on font load", () => {
    mockAudioState.isPlaying = true;
    mockAudioState.currentTime = 17.2;
    const { effectCtx, recorded } = createEffectCtx({ time: 2000 });

    drawArknightsKineticCanvas(effectCtx);
    const firstHudTimecodes = recorded.fillTexts.filter((t) => /^\d{2}:\d{2}:\d{2}\s\//.test(t));
    expect(firstHudTimecodes.length).toBeGreaterThan(0);

    // Advance 6 frames (100ms) while audioStore.currentTime stays frozen at 17.2 (simulating 250ms store ticks)
    recorded.fillTexts.length = 0;
    effectCtx.time = 2100;
    bumpArkFontEpochForTest();
    drawArknightsKineticCanvas(effectCtx);

    const laterHudTimecodes = recorded.fillTexts.filter((t) => /^\d{2}:\d{2}:\d{2}\s\//.test(t));
    expect(laterHudTimecodes.length).toBeGreaterThan(0);
    // At 17.20 -> 00:17:12; after +0.10s projected -> 17.30 -> 00:17:18
    expect(laterHudTimecodes[0]).not.toBe(firstHudTimecodes[0]);
  });

  it("maintains C0 camera continuity across every node boundary including rapid <0.75s cut-short lines", () => {
    const rapidAndNormalLrc = [
      "[00:04.00]开场信号确认",
      "[00:07.50]快句一",
      "[00:07.80]快句二",
      "[00:08.05]快句三",
      "[00:08.35]快句四",
      "[00:12.00]我们穿过源石风暴寻找黎明",
      "[00:16.50]黑夜尽头亮起金色坐标",
      "[00:25.00]我们穿过源石风暴寻找黎明",
      "[00:29.50]终末档案封存",
    ].join("\n");

    const plan = buildArknightsWorldPlan({
      songId: "continuity-check",
      title: "Continuity",
      artist: "PRTS",
      album: "",
      lyricsText: rapidAndNormalLrc,
      translationLyricsText: "",
      duration: 42,
    });

    for (let i = 1; i < plan.nodes.length; i += 1) {
      const boundary = plan.nodes[i]!.tStart;
      const before = evaluateArknightsCamera(plan, boundary - 1e-4, {
        cameraEnergy: 1.1,
        beatPulse: 0.6,
        reducedMotion: false,
      });
      const at = evaluateArknightsCamera(plan, boundary, {
        cameraEnergy: 1.1,
        beatPulse: 0.6,
        reducedMotion: false,
      });

      expect(Math.abs(before.x - at.x)).toBeLessThan(2.5);
      expect(Math.abs(before.y - at.y)).toBeLessThan(2.5);
      expect(Math.abs(before.zoom - at.zoom)).toBeLessThan(0.05);
      expect(Math.abs(before.rotation - at.rotation)).toBeLessThan(0.02);
    }
  });

  it("enforces VERTICAL_STELE A/B rot alignment, single-T4 portal exit sweep >560px at 720p, and 12s roll guard", () => {
    const richLrc = Array.from({ length: 48 }, (_, i) => {
      const sec = 5 + i * 2.4;
      const mm = String(Math.floor(sec / 60)).padStart(2, "0");
      const ss = (sec % 60).toFixed(2).padStart(5, "0");
      // Repeat chorus lines at indices 8..11 and 24..27 to trigger chorus prototypes including PORTAL
      const text =
        (i >= 8 && i <= 11) || (i >= 24 && i <= 27)
          ? `源石风暴穿过黑夜坐标${i % 4}`
          : `泰拉战术记录编号${i + 1}正在运行`;
      return `[${mm}:${ss}]${text}`;
    }).join("\n");

    const plan = buildArknightsWorldPlan({
      songId: "stele-portal-guard",
      title: "Guard Suite",
      artist: "PRTS",
      album: "Test",
      lyricsText: richLrc,
      translationLyricsText: "",
      duration: 130,
    });

    let lastRollTime = -Infinity;
    for (let i = 0; i < plan.nodes.length; i += 1) {
      const node = plan.nodes[i]!;
      const prev = i > 0 ? plan.nodes[i - 1]! : null;

      if (node.prototype === "VERTICAL_STELE") {
        if (node.steleMode === "A") expect(Math.abs(node.rot)).toBeLessThan(1e-6);
        if (node.steleMode === "B")
          expect(Math.abs(Math.abs(node.rot) - Math.PI / 2)).toBeLessThan(1e-6);
      }

      if (prev && Math.abs(node.rot - prev.rot) > 0.1 && node.section !== "outro") {
        expect(node.tStart - lastRollTime).toBeGreaterThanOrEqual(12.0 - 1e-6);
        lastRollTime = node.tStart;
      }

      // Arrival at PORTAL_THROUGH_LETTER must not be T4; departure into next non-short/non-T6 node is T4
      if (node.prototype === "PORTAL_THROUGH_LETTER") {
        expect(node.transitionIn).not.toBe("T4");
        const next = plan.nodes[i + 1];
        if (next && !next.isShortLine && next.transitionIn === "T4") {
          // Verify T4 peak zoom on 1280x720 (worldBaseScale = 2/3) sweeps hero glyph effFontPx > 560px
          let maxEffFontPx = 0;
          const worldBaseScale = Math.min(1280 / 1920, 720 / 1080);
          for (let s = 0; s <= 20; s += 1) {
            const t = next.tStart + (next.transitionDuration * s) / 20;
            const cam = evaluateArknightsCamera(plan, t, {
              cameraEnergy: 1.0,
              beatPulse: 0,
              reducedMotion: false,
            });
            const eff = ARK_TYPE_SCALE.T0 * 1.15 * worldBaseScale * cam.zoom;
            if (eff > maxEffFontPx) maxEffFontPx = eff;
          }
          expect(maxEffFontPx).toBeGreaterThan(560);
        }
      }
    }
  });

  it("formats LONE_TRAIL_TELEMETRY azimuth within [0,360), keeps short traces 0/45/90 deg, and handles backward audio seeks", () => {
    // 1. Short diagonal welded trace strictness
    const shortPts = buildWeldedTracePoints(0, 0, 2, 1.1);
    for (let i = 0; i < shortPts.length - 1; i += 1) {
      const dx = Math.abs(shortPts[i + 1]![0] - shortPts[i]![0]);
      const dy = Math.abs(shortPts[i + 1]![1] - shortPts[i]![1]);
      expect(dx < 0.01 || dy < 0.01 || Math.abs(dx - dy) < 0.01).toBe(true);
    }

    // 2. LONE_TRAIL_TELEMETRY azimuth readout strictly in [0, 360)
    const { ctx, fillTexts } = createRecordedMockCtx(1280, 720);
    const audio = new ArkAudioTelemetry().update(new Uint8Array(128).fill(110), 1 / 60, 2.0, true);
    const node: ArkCanvasNode = {
      id: "az-test",
      index: 3,
      seed: 99,
      section: "verse",
      prototype: "LONE_TRAIL_TELEMETRY",
      tStart: 0,
      tEnd: 5,
      tRevealEnd: 2,
      text: "轨道遥测信号",
      translation: null,
      codeTag: "PRTS-004 // VERSE",
      subLabel: "VERSE",
      x: 100,
      y: -200,
      w: 1180,
      h: 520,
      rot: 0,
      targetZoom: 1,
      transitionIn: "T1",
      transitionDuration: 0.5,
      isShortLine: false,
    };
    renderArknightsNode({
      ctx,
      node,
      lifecycle: resolveNodeLifecycle(node, 1.5),
      palette: resolveArkPalette(1),
      audio,
      t60: 12.5,
      t12: 12.5,
      boilFps: 12,
      camZoom: 1,
      worldToScreenScale: 0.67,
      measureCache: createArkTextMeasureCache(getArkFontEpoch()),
      reducedMotion: false,
      polarityFlashAllowed: false,
    });
    const azText = fillTexts.find((t) => t.startsWith("AZ:"));
    expect(azText).toBeDefined();
    const azVal = Number.parseFloat(azText!.replace("AZ:", "").replace("°", "").trim());
    expect(azVal).toBeGreaterThanOrEqual(0);
    expect(azVal).toBeLessThan(360);

    // 3. Backward timeSec seek in ArkAudioTelemetry does not lock out beat detection
    const tel = new ArkAudioTelemetry();
    const silent = new Uint8Array(128);
    const kick = new Uint8Array(128);
    for (let i = 0; i < 12; i += 1) kick[i] = 245;
    tel.update(silent, 1 / 60, 50.0, true);
    expect(tel.update(kick, 1 / 60, 50.1, true).beatHit).toBe(true);
    // Seek backward to t = 5.0
    tel.update(silent, 1 / 60, 5.0, true);
    expect(tel.update(kick, 1 / 60, 5.3, true).beatHit).toBe(true);
  });

  it("stress-tests 110 rapid LRC lines with zero OBB overlaps and preserves caller DPR transform in Post-FX", () => {
    const stressLrc = Array.from({ length: 110 }, (_, i) => {
      const sec = 1 + i * 0.62;
      const mm = String(Math.floor(sec / 60)).padStart(2, "0");
      const ss = (sec % 60).toFixed(2).padStart(5, "0");
      return `[${mm}:${ss}]高速弹幕歌词测试第${i + 1}段`;
    }).join("\n");

    const plan = buildArknightsWorldPlan({
      songId: "stress-110",
      title: "Rapid Stress",
      artist: "MSR",
      album: "",
      lyricsText: stressLrc,
      translationLyricsText: "",
      duration: 75,
    });
    expect(plan.nodes.length).toBeGreaterThanOrEqual(100);

    for (let i = 0; i < plan.nodes.length; i += 1) {
      for (let j = i + 1; j < plan.nodes.length; j += 1) {
        const na = plan.nodes[i]!;
        const nb = plan.nodes[j]!;
        expect(
          obbIntersects(
            { x: na.x, y: na.y, hw: na.w * 0.5, hh: na.h * 0.5, rot: na.rot },
            { x: nb.x, y: nb.y, hw: nb.w * 0.5, hh: nb.h * 0.5, rot: nb.rot },
            64
          )
        ).toBe(false);
      }
    }

    // Verify drawArknightsKineticCanvas never overwrites caller's DPR setTransform on main ctx
    const { effectCtx, recorded } = createEffectCtx({ time: 3000 });
    drawArknightsKineticCanvas(effectCtx);
    expect(recorded.setTransformCalls).toHaveLength(0);
  });

  it("docks the trajectory minimap in the upper-right on <1150px narrow viewports without overlapping the bottom bar", () => {
    const narrow = createEffectCtx({ width: 1024, height: 720, time: 1800 });
    expect(() => drawArknightsKineticCanvas(narrow.effectCtx)).not.toThrow();
    const narrowMapHeader = narrow.recorded.fillTextCalls.find(
      (c) => c.text === "MAP // TRAJECTORY"
    );
    expect(narrowMapHeader).toBeDefined();
    expect(narrowMapHeader!.x).toBeGreaterThan(700);
    expect(narrowMapHeader!.x).toBeLessThan(1024);
    expect(narrowMapHeader!.y).toBeGreaterThan(80);
    expect(narrowMapHeader!.y).toBeLessThan(360);

    const wide = createEffectCtx({ width: 1280, height: 720, time: 1800 });
    expect(() => drawArknightsKineticCanvas(wide.effectCtx)).not.toThrow();
    const wideMapHeader = wide.recorded.fillTextCalls.find((c) => c.text === "MAP // TRAJECTORY");
    expect(wideMapHeader).toBeDefined();
    expect(wideMapHeader!.y).toBeGreaterThan(500);
    expect(wideMapHeader!.y).toBeLessThan(720);
  });
});

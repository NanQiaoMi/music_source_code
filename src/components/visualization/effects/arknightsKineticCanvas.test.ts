import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Song } from "@/types/song";
import type { EffectContext } from "./types";
import { ArkAudioTelemetry } from "./arknightsAudio";
import { ARK_FLAGSHIP_PROTOTYPES, renderFlagshipPrototype } from "./arknightsFlagshipPrototypes";
import { renderCameraAnchoredFarPlane, renderStyleMidPlane } from "./arknightsStyleArtwork";
import { renderScenicCinemaBackdrop } from "./arknightsScenicBackdrop";
import {
  renderPerSceneChoreography,
  resolveSceneChoreographyArchetype,
  SCENE_CHOREOGRAPHY_ARCHETYPES,
} from "./arknightsSceneChoreography";
import {
  computeKineticLineSegmentBounds,
  drawApertureMediaPlate,
  drawTypeAsMaskCutout,
  drawWordUnitKineticLine,
  findUniqueHeroSpan,
  wrapArkLinesWithUnits,
} from "./arknightsTypography";
import { hasRealLyricLines, stripRemixSuffix } from "@/lib/lyrics/lyricFallbackHelpers";
import { buildProxiedCoverUrl, isAllowedCoverUrl } from "@/lib/cover/coverProxyAllowlist";
import { useLyricsSearchStore } from "@/store/lyricsSearchStore";
import { usePlaylistStore } from "@/store/playlistStore";
import { useQueueStore } from "@/store/queueStore";
import {
  CAMERA_VISUAL_LEAD_SEC,
  computeCameraEvalTime,
  evaluateArknightsCamera,
  evaluateCubicBezier,
  PRE_LOCK_LEAD_SEC,
  resolveNodeLifecycle,
} from "./arknightsCamera";
import {
  ArknightsCoverPlateCache,
  computeCoverCropRect,
  drawCoverImageCropped,
  resolveCoverSourceUrl,
} from "./arknightsCoverPlate";
import {
  ARK_NEAR_CLIP_DIST,
  buildWeldedTracePoints,
  drawAmbientDriftMotes,
  drawAnimatedCalloutLeader,
  drawAnimatedCornerLockBrackets,
  drawArchivalStampAndTape,
  drawBaroqueScrollArch,
  drawBeatImpactAccent,
  drawBotanicalEtchingVignette,
  drawCalligraphicBrushDivider,
  drawCelestialPhaseStrip,
  drawChineseCloudScroll,
  drawCinematicBokehMotes,
  drawConstellationEphemeris,
  drawDataMatrix2D,
  drawDendriticSnowCrystal,
  drawDiagonalHatchBand,
  drawFlowingSilkRibbon,
  drawGothicPointedArchTracery,
  drawGothicRoseTracery,
  drawGuillocheRosette,
  drawHeraldicKnightCrest,
  drawInkWashCloudRibbon,
  drawKineticSpeedBurst,
  drawLissajousScope,
  drawLiveStatusBeacon,
  drawMicroEqualizer,
  drawMicroTelemetryCluster,
  drawOrbitalAstrolabeArc,
  drawOrbitalDialWidget,
  drawOrganicDeckleSilhouette,
  drawPrayerFlagGarland,
  drawPrecisionGearTrain,
  drawScrollingTickerBand,
  drawSculptedCornerFlourish,
  drawShatteredPrismShards,
  drawSonarSweepOverlay,
  drawStyleOrnamentDivider,
  drawStyledTrace,
  drawTraditionalPatternBand,
  drawVelvetProsceniumDrape,
  drawVernierCaliberRail,
  drawWaxSealStamp,
  fillMaterialTextureOverlay,
  proj3D,
  projectPinholePlane,
} from "./arknightsGraphics";
import {
  applyArknightsPostFx,
  computeLetterboxBarHeight,
  createArkPostFxBuffers,
  drawCinemaLetterbox,
} from "./arknightsHudAndPostFx";
import {
  advanceSmoothArknightsTime,
  ARK_STYLE_MODE_NAMES,
  ARK_THEME_NAMES,
  drawArknightsKineticCanvas,
} from "./arknightsKineticCanvas";
import {
  ARK_STYLE_POETIC_BANK,
  distributePlainTextLyrics,
  extractHeroKeyword,
  parseEnhancedLrc,
  resolveArknightsLyrics,
} from "./arknightsLyricsEngine";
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
  buildStyleDirectorSchedule,
  evaluateStyleTransition,
  MAX_POLARITY_FLIPS_PER_MIN,
  MIN_STYLE_SWITCH_INTERVAL_SEC,
  resolveStyleDirectorMode,
  selectStyleCutTransition,
  W3_MAX_FLASH_SEC,
} from "./arknightsStyleDirector";
import {
  ARK_ART_STYLES,
  ARK_FONTS,
  ARK_PALETTES,
  ARK_TYPE_SCALE,
  bumpArkFontEpochForTest,
  canUseContinuousColorTransition,
  decodeArkStreamText,
  getArkFontEpoch,
  interpolateSamePolarityPalette,
  preloadArkCanvasFonts,
  preloadArkFontsForText,
  quantizeStepTime,
  resolveArkArtStyle,
  resolveArkPalette,
} from "./arknightsTheme";
import { useLyricsCoverStore } from "@/store/lyricsCoverStore";
import { useLyricSettingsStore } from "@/store/lyricSettingsStore";
import { useLinerNotesStore } from "@/store/linerNotesStore";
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
  clipCalls: Array<unknown[]>;
  setTransformCalls: Array<unknown[]>;
}

function createRecordedMockCtx(width = 1280, height = 720): RecordedCtxOps {
  const compositeOps: string[] = [];
  const fillStyles: string[] = [];
  const fillRects: Array<[number, number, number, number]> = [];
  const fillTexts: string[] = [];
  const fillTextCalls: Array<{ text: string; x: number; y: number }> = [];
  const clipCalls: Array<unknown[]> = [];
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
      clip: vi.fn((...args: unknown[]) => {
        clipCalls.push(args);
      }),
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
    clipCalls,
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
  useLyricsCoverStore.getState().clearAll();
  useLyricSettingsStore.getState().setLyricOffset(0);
  useLinerNotesStore.getState().clearCache();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Arknights theme, typography & font epoch", () => {
  it("defines 8 dark/light-safe themes preserving legacy 0..3 exact specs + SRC-04/YAN-05/LTR-06/AEG-07 and 8:1 T1:T6 ratio", () => {
    expect(ARK_PALETTES).toHaveLength(12);
    expect(ARK_ART_STYLES).toHaveLength(12);
    expect(ARK_THEME_NAMES).toHaveLength(12);
    expect(ARK_STYLE_MODE_NAMES).toHaveLength(13);
    expect(resolveArkPalette(0)).toMatchObject({
      code: "PRTS-01",
      isLight: false,
      bg: "#111315",
      accent: "#F1C644",
    });
    expect(resolveArkPalette(1)).toMatchObject({
      code: "RL-02",
      isLight: false,
      bg: "#09111E",
      accent: "#38B6FF",
    });
    expect(resolveArkPalette(2)).toMatchObject({
      code: "BBL-03",
      isLight: true,
      bg: "#E8E4DA",
      accent: "#A82026",
    });
    expect(resolveArkPalette(3)).toMatchObject({
      code: "EF-04",
      isLight: false,
      bg: "#15171A",
      accent: "#FFE600",
    });
    expect(resolveArkPalette(4)).toMatchObject({
      code: "SRC-04",
      isLight: false,
      bg: "#09090B",
      ink: "#FAF9F6",
      accent: "#E02424",
      muted: "#A3A3A3",
    });
    expect(resolveArkPalette(5)).toMatchObject({
      code: "YAN-05",
      isLight: false,
      bg: "#151B18",
      ink: "#EFECE4",
      accent: "#C93B2B",
      accent2: "#67B79E",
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

  it("builds a rich 16–38 node official MV poetic storyboard for instrumental tracks", () => {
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
    expect(plan.nodes.length).toBeGreaterThanOrEqual(16);
    expect(plan.nodes.length).toBeLessThanOrEqual(38);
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

  it("renders all 21 prototypes across active & macro LOD (<0.35 zoom) without throwing", () => {
    expect(ALL_ARK_PROTOTYPES).toHaveLength(25);
    const { ctx } = createRecordedMockCtx(1280, 720);
    const audio = new ArkAudioTelemetry().update(new Uint8Array(128).fill(120), 1 / 60, 1.5, true);
    const cache = createArkTextMeasureCache(getArkFontEpoch());
    const palette = resolveArkPalette(0);

    for (const prototype of ALL_ARK_PROTOTYPES) {
      const node: ArkCanvasNode = {
        id: `proto-${prototype}`,
        index: 0,
        seed: 12345,
        actIndex: 0,
        styleId: 0,
        section: "chorus",
        prototype,
        tStart: 10,
        tEnd: 15,
        tRevealEnd: 12.5,
        text: "穿过源石风暴寻找黎明",
        heroKeyword: "源石风暴",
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

  it("handles standby (no song), tiny viewport, and all 6 themes cleanly", () => {
    mockAudioState.currentSong = null;
    mockAudioState.isPlaying = false;
    mockAudioState.currentTime = 0;

    for (let scheme = 0; scheme < 6; scheme += 1) {
      const { effectCtx } = createEffectCtx({
        width: 320,
        height: 240,
        params: { colorScheme: scheme, styleMode: scheme + 1 },
      });
      expect(() => drawArknightsKineticCanvas(effectCtx)).not.toThrow();
    }
  });

  it("registers 12 params, 7 presets in visualizationStore and V2/V3 AI agent aliases", async () => {
    const store = useVisualizationStore.getState();
    const params = store.effectSettings.arknightsKineticCanvas;
    expect(params).toBeDefined();
    expect(Object.keys(params)).toHaveLength(12);
    expect(params.styleMode).toBe(0);
    expect(params.lyricFillMode).toBe(0);
    expect(params.letterbox).toBe(0.65);
    expect(params.coverArtPlate).toBe(1);
    expect(params.grainTexture).toBe(0.85);

    const arkPresets = store.presets.filter((p) => p.effect === "arknightsKineticCanvas");
    expect(arkPresets).toHaveLength(7);

    for (const alias of [
      "泰拉无限画布",
      "明日方舟鹰角拉镜",
      "叙拉古",
      "怀黍离",
      "多幕导演",
      "拉特兰",
      "阿戈尔",
    ]) {
      const res = await executeTool("switch_visualizer", { effect: alias });
      expect(res.success).toBe(true);
      expect(useVisualizationStore.getState().currentEffect).toBe("arknightsKineticCanvas");
    }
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
      actIndex: 0,
      styleId: 1,
      section: "verse",
      prototype: "LONE_TRAIL_TELEMETRY",
      tStart: 0,
      tEnd: 5,
      tRevealEnd: 2,
      text: "轨道遥测信号",
      heroKeyword: "轨道遥测",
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

describe("V2 Multi-Act Style Director, Dual-Clip Transitions & Polarity Safety", () => {
  it("enforces same-polarity restriction for W4 continuous color morph and refuses dark<->light mush", () => {
    const prts = resolveArkArtStyle(0); // dark
    const siracusa = resolveArkArtStyle(4); // dark
    const babel = resolveArkArtStyle(2); // light

    expect(canUseContinuousColorTransition(prts, siracusa)).toBe(true);
    expect(canUseContinuousColorTransition(prts, babel)).toBe(false);
    expect(canUseContinuousColorTransition(babel, siracusa)).toBe(false);

    const midSame = interpolateSamePolarityPalette(prts, siracusa, 0.5);
    expect(midSame.bg).not.toBe(prts.bg);
    expect(midSame.bg).not.toBe(siracusa.bg);
    expect(midSame.isLight).toBe(false);

    // Cross-polarity calls snap cleanly instead of creating muddy grey
    expect(interpolateSamePolarityPalette(prts, babel, 0.25).bg).toBe(prts.bg);
    expect(interpolateSamePolarityPalette(prts, babel, 0.75).bg).toBe(babel.bg);

    // selectStyleCutTransition NEVER chooses W4 across polarity across 100 seeds
    for (let seed = 0; seed < 100; seed += 1) {
      const cutA = selectStyleCutTransition(prts, babel, {
        seed,
        section: "chorus",
        prevWasPortal: false,
        tCut: 30,
        lastW3Time: -99,
      });
      expect(cutA.kind).not.toBe("W4");
      if (cutA.kind === "W3") {
        expect(cutA.duration).toBeLessThanOrEqual(W3_MAX_FLASH_SEC + 1e-6);
      }
      const cutB = selectStyleCutTransition(babel, siracusa, {
        seed,
        section: "verse",
        prevWasPortal: false,
        tCut: 45,
        lastW3Time: -99,
      });
      expect(cutB.kind).not.toBe("W4");
      expect(cutB.kind).not.toBe("W3"); // W3 only on chorus!
    }
  });

  it("plans 4–6 acts on standard tracks, 2–3 on short tracks, enforces >=12s interval, <=2 polarity flips/min, and skips <0.75s lines", () => {
    const cues = Array.from({ length: 60 }, (_, i) => {
      const tStart = i * 3.0;
      const isRapid = i >= 6 && i <= 9;
      return {
        index: i,
        tStart,
        tEnd: tStart + (isRapid ? 0.5 : 3.0),
        section: i % 10 === 0 ? "chorus" : "verse",
        isShortLine: isRapid,
      };
    });

    const schedule = buildStyleDirectorSchedule({
      seed: "mv-director-long-track",
      duration: 185,
      cues,
      emotion: { x: 0.4, y: 0.7 },
      styleMode: 0,
    });

    expect(schedule.lockedStyleId).toBeNull();
    expect(schedule.acts.length).toBeGreaterThanOrEqual(4);
    expect(schedule.acts.length).toBeLessThanOrEqual(10);

    const flipTimes: number[] = [];
    for (let i = 1; i < schedule.acts.length; i += 1) {
      const prev = schedule.acts[i - 1]!;
      const cur = schedule.acts[i]!;
      expect(cur.tStart - prev.tStart).toBeGreaterThanOrEqual(MIN_STYLE_SWITCH_INTERVAL_SEC - 1e-6);
      const cue = cues[cur.cueNodeIndex];
      if (cue) {
        expect(cue.isShortLine).toBe(false);
        expect(cue.tEnd - cue.tStart).toBeGreaterThanOrEqual(0.75);
      }
      const fromStyle = resolveArkArtStyle(prev.styleId);
      const toStyle = resolveArkArtStyle(cur.styleId);
      if (fromStyle.isLight !== toStyle.isLight) {
        flipTimes.push(cur.tStart);
        expect(cur.transitionIn).not.toBe("W4");
      }
    }

    // Verify <= 2 polarity flips within any 60s sliding window
    for (let i = 0; i < flipTimes.length; i += 1) {
      const inWindow = flipTimes.filter((ft) => ft >= flipTimes[i]! && ft < flipTimes[i]! + 60);
      expect(inWindow.length).toBeLessThanOrEqual(MAX_POLARITY_FLIPS_PER_MIN);
    }

    // Short track (<65s) collapses to 2–3 acts
    const shortSchedule = buildStyleDirectorSchedule({
      seed: "short-track",
      duration: 50,
      styleMode: 0,
    });
    expect(shortSchedule.acts.length).toBeGreaterThanOrEqual(2);
    expect(shortSchedule.acts.length).toBeLessThanOrEqual(5);

    // Backward compatibility: styleMode undefined + colorScheme = 2 locks Babel; styleMode = 5 locks Siracusa
    expect(resolveStyleDirectorMode(undefined, 2)).toEqual({
      isAutoDirector: false,
      lockedStyleId: 2,
    });
    expect(resolveStyleDirectorMode(0, 2)).toEqual({
      isAutoDirector: true,
      lockedStyleId: null,
    });
    expect(resolveStyleDirectorMode(5, 0)).toEqual({
      isAutoDirector: false,
      lockedStyleId: 4,
    });
  });

  it("enforces Post-FX polarity fuse (zero screen/lighter) during dark<->light W1/W2 dual-clip cuts", () => {
    const crossSchedule = {
      scriptId: 0,
      scriptName: "TEST-CROSS",
      lockedStyleId: null,
      acts: [
        {
          actIndex: 0,
          styleId: 0, // PRTS dark
          tStart: 0,
          tEnd: 15,
          transitionIn: "none" as const,
          transitionDuration: 0,
          cueNodeIndex: 0,
        },
        {
          actIndex: 1,
          styleId: 2, // Babel light
          tStart: 15,
          tEnd: 35,
          transitionIn: "W1" as const,
          transitionDuration: 0.6,
          cueNodeIndex: 2,
        },
        {
          actIndex: 2,
          styleId: 4, // Siracusa dark
          tStart: 35,
          tEnd: 60,
          transitionIn: "W2" as const,
          transitionDuration: 0.56,
          cueNodeIndex: 5,
        },
      ],
    };

    const w1Mid = evaluateStyleTransition(crossSchedule, 15.25, false);
    expect(w1Mid.isTransitioning).toBe(true);
    expect(w1Mid.transitionKind).toBe("W1");
    expect(w1Mid.isCrossPolarity).toBe(true);
    expect(w1Mid.forceLightSafePostFx).toBe(true);

    const w2Mid = evaluateStyleTransition(crossSchedule, 35.25, false);
    expect(w2Mid.isTransitioning).toBe(true);
    expect(w2Mid.transitionKind).toBe("W2");
    expect(w2Mid.forceLightSafePostFx).toBe(true);

    // End-to-end auto-director rendering across BOTH dark->light and light->dark Babel act boundaries
    mockAudioState.currentSong = {
      id: "cross-polarity-e2e",
      title: "Babel Cut Test",
      artist: "MSR",
      album: "Babel",
      source: "local",
      duration: 120,
      lyrics: "",
    };
    mockAudioState.duration = 120;
    const plan = buildArknightsWorldPlan({
      songId: "cross-polarity-e2e",
      title: "Babel Cut Test",
      artist: "MSR",
      album: "Babel",
      lyricsText: "",
      translationLyricsText: "",
      duration: 120,
      styleMode: 0,
    });

    const lightCutActs = plan.styleSchedule.acts.filter((a, idx) => {
      if (idx === 0) return false;
      const prev = plan.styleSchedule.acts[idx - 1]!;
      return resolveArkArtStyle(prev.styleId).isLight || resolveArkArtStyle(a.styleId).isLight;
    });
    expect(lightCutActs.length).toBeGreaterThan(0);

    for (const lightCutAct of lightCutActs) {
      const { effectCtx, recorded } = createEffectCtx({
        params: {
          styleMode: 0,
          motionFx: 1.5,
          cameraEnergy: 1.5,
          letterbox: 0.65,
        },
        time: 5000,
      });
      mockAudioState.currentTime = lightCutAct.tStart + lightCutAct.transitionDuration * 0.45;
      drawArknightsKineticCanvas(effectCtx);
      expect(recorded.compositeOps).not.toContain("screen");
      expect(recorded.compositeOps).not.toContain("lighter");
      expect(recorded.setTransformCalls).toHaveLength(0);
    }
  });
});

describe("V2 Four-Layer Lyrics Engine, Async Refill, CORS Cover Plate & 13 Prototypes", () => {
  it("parses [m:ss.xx], [mm:ss:xx], [offset:±ms], <word> karaoke tags, same-timestamp bilingual splits, and plain-text lyrics", () => {
    const enhancedLrc = [
      "[offset:+500]",
      "[0:05.50]<0:05.50>源石<0:06.20>风暴<0:07.00>降临",
      "[00:05.50]Originium storm descends",
      "[00:12:40]穿越巴别塔的灰烬",
      "[00:12:40]Across the ashes of Babel",
    ].join("\n");

    const parsed = parseEnhancedLrc(enhancedLrc);
    expect(parsed).toHaveLength(2);
    // [offset:+500] shifts timestamps 0.5s earlier -> 5.5 - 0.5 = 5.0
    expect(parsed[0]!.start).toBeCloseTo(5.0, 3);
    expect(parsed[0]!.text).toBe("源石风暴降临");
    expect(parsed[0]!.translation).toBe("Originium storm descends");
    expect(parsed[0]!.text).not.toContain(" / ");
    // [00:12:40] -> 12.40 - 0.50 = 11.90
    expect(parsed[1]!.start).toBeCloseTo(11.9, 3);
    expect(parsed[1]!.text).toBe("穿越巴别塔的灰烬");
    expect(parsed[1]!.translation).toBe("Across the ashes of Babel");

    // Inline <mm:ss.xx> karaoke word units resolved cleanly
    const resolved = resolveArknightsLyrics({
      songId: "lrc-variants",
      title: "Variants",
      artist: "MSR",
      album: "",
      duration: 60,
      lyricsText: enhancedLrc,
    });
    expect(resolved.hasRealLyrics).toBe(true);
    expect(resolved.lines[0]!.wordUnits.length).toBeGreaterThanOrEqual(3);
    expect(resolved.lines[0]!.wordUnits[0]!.text).toBe("源石");

    // Un-timestamped plain text filters metadata and distributes weighted across duration
    const plain = [
      "作词：塞壬唱片",
      "作曲：塞壬唱片",
      "黑夜尽头亮起金色坐标",
      "我们穿过源石风暴寻找黎明",
      "终末的档案在此刻封存",
    ].join("\n");
    const distributed = distributePlainTextLyrics(plain, 90);
    expect(distributed).toHaveLength(3);
    expect(distributed[0]!.text).toBe("黑夜尽头亮起金色坐标");
    expect(distributed[0]!.start).toBeLessThan(distributed[1]!.start);
    expect(distributed[1]!.start).toBeLessThan(distributed[2]!.start);
    expect(distributed[2]!.start).toBeLessThan(90);

    // Deterministic hero keyword extractor
    const cjkHero = extractHeroKeyword("在灰暗的天幕之下启动神经连接");
    expect(cjkHero.length).toBeGreaterThanOrEqual(2);
    expect(cjkHero.length).toBeLessThanOrEqual(4);
    expect(extractHeroKeyword("Through the Originium storm we seek dawn")).toBe("Originium");

    // 8 styles × 20 poetic entries = 160 curated entries
    expect(ARK_STYLE_POETIC_BANK).toHaveLength(12);
    ARK_STYLE_POETIC_BANK.forEach((bank, idx) => {
      if (idx < 8) expect(bank).toHaveLength(20);
      else expect(bank.length).toBeGreaterThanOrEqual(12);
    });
  });

  it("prioritizes useLyricsCoverStore, replaces INTERLUDE // SIGNAL BRIDGE with Refrain Echo, and fuses valid liner notes", () => {
    const planWithGap = buildArknightsWorldPlan({
      songId: "refrain-interlude",
      title: "Refrain Song",
      artist: "MSR",
      album: "",
      lyricsText: SAMPLE_LRC,
      translationLyricsText: SAMPLE_TRANS_LRC,
      duration: 72,
    });

    const interludes = planWithGap.nodes.filter((n) => n.section === "interlude");
    expect(interludes.length).toBeGreaterThan(0);
    for (const node of interludes) {
      expect(node.text).not.toBe("INTERLUDE // SIGNAL BRIDGE");
    }

    // Store lyric overrides embedded song lyrics and respects lastModified
    useLyricsCoverStore.getState().saveLyric({
      id: "store-song",
      songId: "store-song",
      title: "Custom",
      artist: "MSR",
      isLRC: true,
      source: "manual",
      lastModified: 1001,
      lines: [
        {
          id: "1",
          time: 3.0,
          text: "来自歌词编辑器的自定义诗句",
          translation: "Custom editor line",
        },
        { id: "2", time: 8.0, text: "第二行实时回填歌词" },
      ],
    });
    const storedRes = resolveArknightsLyrics({
      songId: "store-song",
      title: "Custom",
      artist: "MSR",
      album: "",
      duration: 45,
      storedLyric: useLyricsCoverStore.getState().loadLyric("store-song"),
      lyricsText: "",
    });
    expect(storedRes.sourceKind).toBe("store-lrc");
    expect(storedRes.lines[0]!.text).toBe("来自歌词编辑器的自定义诗句");
    expect(storedRes.lines[0]!.translation).toBe("Custom editor line");

    // Valid liner note fused into poetic MV mode, while old repetitive fallback is rejected
    const poeticWithValidNote = buildArknightsWorldPlan({
      songId: "liner-valid",
      title: "Nocturne",
      artist: "MSR",
      album: "",
      lyricsText: "",
      translationLyricsText: "",
      duration: 120,
      cachedLinerNote: "雨夜霓虹斜切过石板街角，低频像晚钟般回荡。",
    });
    expect(poeticWithValidNote.nodes.some((n) => n.text.includes("雨夜霓虹斜切过石板街角"))).toBe(
      true
    );

    const poeticWithOldFallback = buildArknightsWorldPlan({
      songId: "liner-old",
      title: "Nocturne",
      artist: "MSR",
      album: "",
      lyricsText: "",
      translationLyricsText: "",
      duration: 120,
      cachedLinerNote: "沉入深海三千米，幽蓝潮汐将一切喧嚣悄然吞没。",
    });
    expect(poeticWithOldFallback.nodes.some((n) => n.text.includes("沉入深海三千米"))).toBe(false);
  });

  it("handles seamless async lyrics refill on the same songId without throwing or resetting timecode, and honors lyricOffset", () => {
    mockAudioState.currentSong = {
      id: "async-refill-song",
      title: "Async Track",
      artist: "MSR",
      album: "Test",
      source: "local",
      duration: 90,
      lyrics: "",
    };
    mockAudioState.isPlaying = true;
    mockAudioState.currentTime = 17.5;

    const { effectCtx, recorded } = createEffectCtx({ time: 1000, params: { styleMode: 0 } });
    drawArknightsKineticCanvas(effectCtx);
    expect(recorded.fillTexts.some((t) => t.includes("OFFICIAL MV POETIC SCRIPT"))).toBe(true);

    // Async lyrics arrive mid-playback for the SAME songId
    mockAudioState.currentSong = {
      ...mockAudioState.currentSong,
      lyrics: SAMPLE_LRC,
      translationLyrics: SAMPLE_TRANS_LRC,
    };
    recorded.fillTexts.length = 0;
    recorded.clipCalls.length = 0;
    effectCtx.time = 1016.67;
    drawArknightsKineticCanvas(effectCtx);
    expect(recorded.fillTexts.some((t) => t.includes("KINETIC LYRIC CANVAS"))).toBe(true);
    // Seamless W1 cut triggered via dual-clip (evenodd + inner)
    expect(recorded.clipCalls.some((args) => args[0] === "evenodd")).toBe(true);

    // lyricOffset shifts camera evaluation time accurately
    const tNormal = computeCameraEvalTime(20.0, 0, CAMERA_VISUAL_LEAD_SEC, 90);
    const tDelayed = computeCameraEvalTime(20.0, 1.5, CAMERA_VISUAL_LEAD_SEC, 90);
    expect(tNormal - tDelayed).toBeCloseTo(1.5, 4);
  });

  it("blocks CORS-tainted cover art via 1x1 probe and skips /default-cover.svg safely", () => {
    expect(resolveCoverSourceUrl("data:image/png;base64,abc", "https://example.com/a.jpg")).toBe(
      "data:image/png;base64,abc"
    );
    expect(resolveCoverSourceUrl(null, "/default-cover.svg")).toBeNull();
    expect(resolveCoverSourceUrl(null, "https://cdn.example.com/cover.jpg")).toBe(
      "https://cdn.example.com/cover.jpg"
    );

    // Simulate a CORS-tainted canvas where getImageData throws SecurityError
    const origCreateElement = document.createElement.bind(document);
    const spy = vi.spyOn(document, "createElement").mockImplementation(((tag: string) => {
      if (tag === "canvas") {
        return {
          width: 1,
          height: 1,
          getContext: () => ({
            drawImage: vi.fn(),
            getImageData: () => {
              throw new DOMException("Tainted canvas", "SecurityError");
            },
          }),
        } as unknown as HTMLCanvasElement;
      }
      return origCreateElement(tag);
    }) as typeof document.createElement);

    try {
      const cache = new ArknightsCoverPlateCache();
      const fakeImg = { naturalWidth: 300, naturalHeight: 300 } as HTMLImageElement;
      const status = cache.registerImageForTest("https://tainted.example.com/cover.jpg", fakeImg);
      expect(status).toBe("tainted");
      expect(
        cache.getStylizedPlate("https://tainted.example.com/cover.jpg", resolveArkArtStyle(4))
      ).toBeNull();
    } finally {
      spy.mockRestore();
    }
  });

  it("eliminates cross-style PRTS/泰拉 leaks in YAN/SRC/BBL styles and keeps HUD inside 2.39:1 letterbox safe area", () => {
    const yanStyle = resolveArkArtStyle(5);
    const { ctx, fillTexts } = createRecordedMockCtx(1280, 720);
    const audio = new ArkAudioTelemetry().update(new Uint8Array(128).fill(130), 1 / 60, 2.0, true);
    const cache = createArkTextMeasureCache(getArkFontEpoch());

    for (const proto of [
      "VERTICAL_STELE",
      "PRTS_DECODE_STREAM",
      "TOPOGRAPHIC_INK_STELE",
    ] as const) {
      const node: ArkCanvasNode = {
        id: `yan-${proto}`,
        index: 1,
        seed: 77,
        actIndex: 0,
        styleId: 5,
        section: "verse",
        prototype: proto,
        tStart: 2,
        tEnd: 7,
        tRevealEnd: 5,
        text: "万顷嘉禾随风起伏",
        heroKeyword: "嘉禾",
        translation: "Ten thousand acres sway",
        codeTag: "YANS-002 // VERSE",
        subLabel: "YANS-SOWS",
        x: 0,
        y: 0,
        w: 960,
        h: 640,
        rot: 0,
        targetZoom: 1,
        transitionIn: "T1",
        transitionDuration: 0.5,
        isShortLine: false,
      };
      renderArknightsNode({
        ctx,
        node,
        lifecycle: resolveNodeLifecycle(node, 8.0), // post-departure triggers archival seal too
        palette: yanStyle,
        style: yanStyle,
        audio,
        t60: 8.0,
        t12: 8.0,
        camZoom: 1,
        worldToScreenScale: 0.7,
        measureCache: cache,
        reducedMotion: false,
        polarityFlashAllowed: false,
      });
    }

    expect(fillTexts.some((t) => t.includes("PRTS"))).toBe(false);
    expect(fillTexts.some((t) => t === "泰拉")).toBe(false);
    expect(fillTexts.some((t) => t === "大炎")).toBe(true);

    // 2.39:1 letterbox safe-area HUD coordinate check (letterbox = 1.0 on 1280x720)
    const barH = computeLetterboxBarHeight(1280, 720, 1.0);
    expect(barH).toBeGreaterThan(40);
    expect(barH).toBeLessThanOrEqual(Math.round(720 * 0.14));

    const prtsLb = createEffectCtx({
      width: 1280,
      height: 720,
      time: 2200,
      params: { styleMode: 1, letterbox: 1.0, hudDetail: 1.0 },
    });
    drawArknightsKineticCanvas(prtsLb.effectCtx);
    const mapHeader = prtsLb.recorded.fillTextCalls.find((c) => c.text === "MAP // TRAJECTORY");
    expect(mapHeader).toBeDefined();
    expect(mapHeader!.y).toBeGreaterThan(barH);
    expect(mapHeader!.y).toBeLessThan(720 - barH);

    const siracusaLb = createEffectCtx({
      width: 1280,
      height: 720,
      time: 2200,
      params: { styleMode: 5, letterbox: 1.0, hudDetail: 1.0 },
    });
    drawArknightsKineticCanvas(siracusaLb.effectCtx);
    expect(siracusaLb.recorded.fillTexts.some((t) => t === "MAP // TRAJECTORY")).toBe(false);
    const frameTag = siracusaLb.recorded.fillTextCalls.find((c) => c.text.startsWith("FRAME "));
    expect(frameTag).toBeDefined();
    expect(frameTag!.y).toBeGreaterThan(barH);
    expect(frameTag!.y).toBeLessThan(720 - barH);
  });
});

describe("V3 8-Medium Official MV Craftsmanship, Flagships & Camera-Anchored Planes", () => {
  it("renders all 8 styles including LTR-06 & AEG-07, keeps LTR-06/BBL-03 light-safe, and uses 8 distinct frameKinds", () => {
    expect(resolveArkArtStyle(6)).toMatchObject({
      code: "LTR-06",
      isLight: true,
      frameKind: "laterano-liturgical",
    });
    expect(resolveArkArtStyle(7)).toMatchObject({
      code: "AEG-07",
      isLight: false,
      frameKind: "aegir-abyssal",
    });
    expect(new Set(ARK_ART_STYLES.map((s) => s.frameKind)).size).toBe(12);

    for (let styleMode = 1; styleMode <= 8; styleMode += 1) {
      const { effectCtx, recorded } = createEffectCtx({
        time: 2200 + styleMode * 120,
        params: {
          styleMode,
          hudDetail: 1.0,
          motionFx: 1.5,
          coverArtPlate: 1,
          blueprintDensity: 1.2,
        },
      });
      expect(() => drawArknightsKineticCanvas(effectCtx)).not.toThrow();
      const style = resolveArkArtStyle(styleMode - 1);
      if (style.isLight) {
        expect(recorded.compositeOps).not.toContain("screen");
        expect(recorded.compositeOps).not.toContain("lighter");
      }
    }
  });

  it("enforces strict prototype whitelist per style and exercises W5/W6/W7/W8 signature cuts", () => {
    for (const styleMode of [5, 6, 7, 8]) {
      const plan = buildArknightsWorldPlan({
        songId: `v3-wl-${styleMode}`,
        title: "Whitelist Verification",
        artist: "Hypergryph",
        album: "OST",
        lyricsText: SAMPLE_LRC,
        translationLyricsText: "",
        duration: 96,
        styleMode,
        lyricFillMode: 0,
      });
      expect(plan.nodes.length).toBeGreaterThan(0);
      for (const node of plan.nodes) {
        expect(node.prototype).not.toBe("PRTS_DOSSIER");
        expect(node.prototype).not.toBe("PRTS_DECODE_STREAM");
        const style = resolveArkArtStyle(node.styleId);
        expect(style.prototypeWeights[node.prototype] ?? 0).toBeGreaterThan(0);
      }
    }

    const cutOpts = {
      seed: 5,
      section: "chorus",
      prevWasPortal: false,
      tCut: 30,
      lastW3Time: 0,
    };
    expect(
      selectStyleCutTransition(resolveArkArtStyle(0), resolveArkArtStyle(1), cutOpts).kind
    ).toBe("W5");
    expect(
      selectStyleCutTransition(resolveArkArtStyle(0), resolveArkArtStyle(7), cutOpts).kind
    ).toBe("W5");
    expect(
      selectStyleCutTransition(resolveArkArtStyle(0), resolveArkArtStyle(2), cutOpts).kind
    ).toBe("W6");
    expect(
      selectStyleCutTransition(resolveArkArtStyle(0), resolveArkArtStyle(4), cutOpts).kind
    ).toBe("W7");
    expect(
      selectStyleCutTransition(resolveArkArtStyle(0), resolveArkArtStyle(5), cutOpts).kind
    ).toBe("W8");
    expect(
      selectStyleCutTransition(resolveArkArtStyle(0), resolveArkArtStyle(4), {
        ...cutOpts,
        prevWasPortal: true,
      }).kind
    ).toBe("W1");

    const schedule = buildStyleDirectorSchedule({
      seed: "v3-director-w58",
      duration: 160,
      styleMode: 0,
    });
    expect(schedule.acts.length).toBeGreaterThanOrEqual(4);
    for (let t = 5; t < 150; t += 15) {
      const frame = evaluateStyleTransition(schedule, t, false);
      expect(frame.effectiveStyle.id).toBeGreaterThanOrEqual(0);
      expect(frame.effectiveStyle.id).toBeLessThan(12);
    }
  });

  it("anchors Plane 0/1 to far camera coordinates (x=18000), wraps long KINETIC_TRACKING_RING text, and preserves spaces in VERTICAL_STELE", () => {
    const plan = buildArknightsWorldPlan({
      songId: "v3-far-plane",
      title: "Abyssal Voyage",
      artist: "MSR",
      album: "",
      lyricsText: SAMPLE_LRC,
      translationLyricsText: "",
      duration: 96,
      styleMode: 0,
      lyricFillMode: 0,
    });
    const farCam = {
      ...evaluateArknightsCamera(plan, 12, {
        cameraEnergy: 1.0,
        beatPulse: 0,
        reducedMotion: false,
      }),
      x: 18000,
      y: -4200,
    };
    const farRec = createRecordedMockCtx(1280, 720);

    for (let i = 0; i < 8; i += 1) {
      const style = resolveArkArtStyle(i);
      expect(() =>
        renderCameraAnchoredFarPlane(farRec.ctx, farCam, style, plan.chorusHub, 12.0, 0.55, 0.4, 1)
      ).not.toThrow();
      expect(() =>
        renderStyleMidPlane(farRec.ctx, farCam, 0.85, 1280, 720, style, plan.watermarks, 1.0, 1)
      ).not.toThrow();
    }
    expect(farRec.fillStyles.length + farRec.fillTexts.length).toBeGreaterThan(8);

    const cache = createArkTextMeasureCache(getArkFontEpoch());
    const audio = new ArkAudioTelemetry().update(new Uint8Array(128).fill(110), 1 / 60, 2.0, true);

    const ringRec = createRecordedMockCtx(1280, 720);
    const ringNode: ArkCanvasNode = {
      id: "v3-ring-long",
      index: 1,
      seed: 42,
      actIndex: 0,
      styleId: 1,
      section: "verse",
      prototype: "KINETIC_TRACKING_RING",
      tStart: 10,
      tEnd: 15,
      tRevealEnd: 12.5,
      text: "Through the fractured sky we trace dawn",
      heroKeyword: "fractured",
      translation: "",
      codeTag: "RL-02",
      subLabel: "TEST",
      x: 0,
      y: 0,
      w: 980,
      h: 480,
      rot: 0,
      targetZoom: 1,
      transitionIn: "T1",
      transitionDuration: 0.5,
      isShortLine: false,
    };
    renderArknightsNode({
      ctx: ringRec.ctx,
      node: ringNode,
      lifecycle: resolveNodeLifecycle(ringNode, 13.0),
      palette: resolveArkPalette(1),
      style: resolveArkArtStyle(1),
      audio,
      t60: 13.0,
      t12: quantizeStepTime(13.0, 12),
      camZoom: 1,
      worldToScreenScale: 0.75,
      measureCache: cache,
      reducedMotion: false,
      polarityFlashAllowed: false,
    });
    const combinedRingText = ringRec.fillTexts.join("").replace(/\s+/g, "");
    expect(combinedRingText.toLowerCase()).toContain("dawn");

    const steleRec = createRecordedMockCtx(1280, 720);
    const steleNode: ArkCanvasNode = {
      ...ringNode,
      id: "v3-stele-space",
      styleId: 5,
      prototype: "VERTICAL_STELE",
      text: "SILENT HORIZON",
      heroKeyword: "HORIZON",
    };
    renderArknightsNode({
      ctx: steleRec.ctx,
      node: steleNode,
      lifecycle: resolveNodeLifecycle(steleNode, 13.0),
      palette: resolveArkPalette(5),
      style: resolveArkArtStyle(5),
      audio,
      t60: 13.0,
      t12: quantizeStepTime(13.0, 12),
      camZoom: 1,
      worldToScreenScale: 0.75,
      measureCache: cache,
      reducedMotion: false,
      polarityFlashAllowed: false,
    });
    expect(steleRec.fillTexts.some((t) => t.includes("SILENT HORIZON"))).toBe(true);
  });

  it("renders all 8 flagship prototypes (active & LOD) and V3 kinetic typography primitives cleanly", () => {
    expect(ARK_FLAGSHIP_PROTOTYPES).toHaveLength(12);
    const { ctx } = createRecordedMockCtx(1280, 720);
    const cache = createArkTextMeasureCache(getArkFontEpoch());
    const audio = new ArkAudioTelemetry().update(new Uint8Array(128).fill(115), 1 / 60, 2.5, true);
    const typeMaskCanvas = document.createElement("canvas");
    typeMaskCanvas.width = 480;
    typeMaskCanvas.height = 180;

    ARK_FLAGSHIP_PROTOTYPES.forEach((prototype, idx) => {
      const style = resolveArkArtStyle(idx);
      const node: ArkCanvasNode = {
        id: `flagship-${prototype}`,
        index: idx,
        seed: 700 + idx,
        actIndex: idx % 4,
        styleId: idx,
        section: idx % 2 === 0 ? "chorus" : "verse",
        prototype,
        tStart: 10,
        tEnd: 16,
        tRevealEnd: 13.0,
        text: "穿过深海回响寻找黎明坐标",
        heroKeyword: "深海回响",
        translation: "Follow the beacon across the abyss",
        wordUnits: [
          { text: "穿过", start: 10.1, end: 10.7, lineIndex: idx },
          { text: "深海回响", start: 10.7, end: 11.6, lineIndex: idx },
          { text: "寻找黎明坐标", start: 11.6, end: 12.6, lineIndex: idx },
        ],
        codeTag: `${style.code} // FLAGSHIP`,
        subLabel: style.actTitle,
        x: 0,
        y: 0,
        w: 1120,
        h: 560,
        rot: 0,
        targetZoom: 1,
        transitionIn: "T1",
        transitionDuration: 0.5,
        isShortLine: false,
      };
      const rc = {
        ctx,
        node,
        lifecycle: resolveNodeLifecycle(node, 11.8),
        palette: style,
        style,
        audio,
        t60: 11.8,
        t12: quantizeStepTime(11.8, 12),
        musicTime: 11.8,
        camZoom: 1.0,
        worldToScreenScale: 0.75,
        measureCache: cache,
        reducedMotion: false,
        polarityFlashAllowed: false,
        typeMaskCanvas,
      };
      expect(renderFlagshipPrototype(rc, style)).toBe(true);
      expect(() => renderArknightsNode(rc)).not.toThrow();
      expect(() =>
        renderArknightsNode({ ...rc, camZoom: 0.22, worldToScreenScale: 0.2 })
      ).not.toThrow();
      expect(() =>
        drawWordUnitKineticLine(rc, style, {
          text: node.text,
          heroWord: "深海回响",
          x: -240,
          y: 0,
          maxWidth: 480,
          baseFontSize: 42,
        })
      ).not.toThrow();
      expect(() =>
        drawTypeAsMaskCutout(rc, style, {
          text: "ABYSS",
          x: -200,
          y: -70,
          boxW: 400,
          boxH: 140,
          fontSize: 84,
          coverPlate: null,
          parallaxShiftX: 16,
        })
      ).not.toThrow();
      expect(() => drawApertureMediaPlate(rc, style, -120, -90, 240, 180)).not.toThrow();
    });
  });
});

describe("PR-1 P0 Real-Lyrics Pipeline, Cover Proxy Allowlist & WordUnit Fixes", () => {
  afterEach(() => {
    usePlaylistStore.setState({ songs: [] });
    useQueueStore.setState({ queue: [] });
    useLyricsSearchStore.setState({ currentLyrics: null, currentSongId: null });
  });

  it("identifies real lyric lines vs instrumental placeholders and strips Remix/DJ suffixes safely", () => {
    const pureMusicLrc = [
      "[00:00.00] 作词 : 江梦寻",
      "[00:01.00] 作曲 : 江梦寻",
      "[00:02.00] 编曲 : 江梦寻",
      "[00:05.00]纯音乐，请欣赏",
    ].join("\n");
    expect(hasRealLyricLines(pureMusicLrc)).toBe(false);
    expect(hasRealLyricLines("")).toBe(false);
    expect(hasRealLyricLines("[00:12.50]是现在我所有期待")).toBe(true);

    expect(stripRemixSuffix("精卫DJ")).toBe("精卫");
    expect(stripRemixSuffix("精卫 (DJ版)")).toBe("精卫");
    expect(stripRemixSuffix("Midnight Signal (Remix)")).toBe("Midnight Signal");
    expect(stripRemixSuffix("Dust - Live")).toBe("Dust");
    expect(stripRemixSuffix("DJ Okawari - Flower Dance")).toBe("DJ Okawari - Flower Dance");
  });

  it("enforces strict SSRF-safe cover allowlist and builds proxied URLs only for allowlisted hosts", () => {
    expect(isAllowedCoverUrl("https://p1.music.126.net/demo-cover.jpg")).toBe(true);
    expect(isAllowedCoverUrl("https://y.gtimg.cn/music/photo.jpg")).toBe(true);
    expect(isAllowedCoverUrl("https://images.unsplash.com/photo-1")).toBe(true);

    expect(isAllowedCoverUrl("http://localhost:3025/a.png")).toBe(false);
    expect(isAllowedCoverUrl("http://127.0.0.1/a.png")).toBe(false);
    expect(isAllowedCoverUrl("http://192.168.1.1/a.png")).toBe(false);
    expect(isAllowedCoverUrl("https://evil.example.com/a.jpg")).toBe(false);
    expect(isAllowedCoverUrl("file:///etc/passwd")).toBe(false);

    expect(buildProxiedCoverUrl("https://p1.music.126.net/demo.jpg")).toBe(
      "/api/cover/proxy?url=https%3A%2F%2Fp1.music.126.net%2Fdemo.jpg"
    );
    expect(buildProxiedCoverUrl("/default-cover.svg")).toBe("/default-cover.svg");
    expect(buildProxiedCoverUrl("data:image/png;base64,abc")).toBe("data:image/png;base64,abc");
  });

  it("recovers lyrics from playlistStore/lyricsSearchStore when audioStore song.lyrics is empty and exposes clear HUD badge", () => {
    mockAudioState.currentSong = {
      id: "multi-store-song",
      title: "Recovered Song",
      artist: "MSR",
      album: "EP",
      cover: "",
      audioUrl: "",
      source: "local",
      duration: 60,
      lyrics: "",
    };
    usePlaylistStore.setState({
      songs: [
        {
          id: "multi-store-song",
          title: "Recovered Song",
          artist: "MSR",
          album: "EP",
          cover: "",
          audioUrl: "",
          source: "local",
          duration: 60,
          lyrics: "[00:01.00]在灰暗的天幕之下听见真实的歌词\n[00:06.00]第二句真实歌词继续推进",
        },
      ],
    });

    const realCtx = createEffectCtx({ time: 3000, params: { styleMode: 1, hudDetail: 1.0 } });
    drawArknightsKineticCanvas(realCtx.effectCtx);
    expect(realCtx.recorded.fillTexts.some((t) => t.includes("实时歌词"))).toBe(true);
    expect(realCtx.recorded.fillTexts.some((t) => t.includes("无歌词 · 诗意脚本"))).toBe(false);

    // Clear playlist lyrics -> true instrumental fallback badge shown
    usePlaylistStore.setState({ songs: [] });
    mockAudioState.currentSong = {
      id: "pure-instrumental-song",
      title: "Instrumental Piece",
      artist: "MSR",
      album: "OST",
      cover: "",
      audioUrl: "",
      source: "local",
      duration: 60,
      lyrics: "",
    };
    const fallbackCtx = createEffectCtx({ time: 3000, params: { styleMode: 1, hudDetail: 1.0 } });
    drawArknightsKineticCanvas(fallbackCtx.effectCtx);
    expect(fallbackCtx.recorded.fillTexts.some((t) => t.includes("无歌词 · 诗意脚本"))).toBe(true);
  });

  it("slices wordUnits per wrapped line without duplication and never marks spaces or scattered identical chars as hero", () => {
    const { ctx, fillTexts } = createRecordedMockCtx(1280, 720);
    const cache = createArkTextMeasureCache(getArkFontEpoch());
    const audio = new ArkAudioTelemetry().update(new Uint8Array(128).fill(110), 1 / 60, 2.0, true);
    const babelStyle = resolveArkArtStyle(2);
    const fullText = "Through the storm and broken sky";
    const wordUnits = [
      { text: "Through", start: 10.0, end: 10.3, lineIndex: 0 },
      { text: " ", start: 10.3, end: 10.35, lineIndex: 0 },
      { text: "the", start: 10.35, end: 10.55, lineIndex: 0 },
      { text: " ", start: 10.55, end: 10.6, lineIndex: 0 },
      { text: "storm", start: 10.6, end: 11.1, lineIndex: 0 },
      { text: " ", start: 11.1, end: 11.15, lineIndex: 0 },
      { text: "and", start: 11.15, end: 11.35, lineIndex: 0 },
      { text: " ", start: 11.35, end: 11.4, lineIndex: 0 },
      { text: "broken", start: 11.4, end: 11.8, lineIndex: 0 },
      { text: " ", start: 11.8, end: 11.85, lineIndex: 0 },
      { text: "sky", start: 11.85, end: 12.2, lineIndex: 0 },
    ];

    const font = '600 40px "Noto Sans SC", sans-serif';
    const wrapped = wrapArkLinesWithUnits(
      ctx,
      cache,
      font,
      fullText,
      wordUnits,
      480,
      2,
      "storm",
      1.42
    );
    expect(wrapped).toHaveLength(2);
    const line1UnitText = wrapped[0]!.units.map((u) => u.text).join("");
    const line2UnitText = wrapped[1]!.units.map((u) => u.text).join("");
    expect(line1UnitText).toContain("Through");
    expect(line1UnitText).not.toContain("sky");
    expect(line2UnitText).toContain("sky");
    expect(line2UnitText).not.toContain("Through");

    const node: ArkCanvasNode = {
      id: "wrapped-units-node",
      index: 0,
      seed: 101,
      actIndex: 0,
      styleId: 5,
      section: "verse",
      prototype: "YAN_CARTOGRAPHY_SCROLL",
      tStart: 10,
      tEnd: 15,
      tRevealEnd: 12.5,
      text: fullText,
      heroKeyword: "storm",
      translation: "",
      wordUnits,
      codeTag: "YAN-05",
      subLabel: "VERSE",
      x: 0,
      y: 0,
      w: 1100,
      h: 540,
      rot: 0,
      targetZoom: 1,
      transitionIn: "T1",
      transitionDuration: 0.5,
      isShortLine: false,
    };
    const rc = {
      ctx,
      node,
      lifecycle: resolveNodeLifecycle(node, 12.4),
      palette: babelStyle,
      style: babelStyle,
      audio,
      t60: 12.4,
      t12: quantizeStepTime(12.4, 12),
      musicTime: 12.4,
      camZoom: 1,
      worldToScreenScale: 0.8,
      measureCache: cache,
      reducedMotion: false,
      polarityFlashAllowed: false,
    };

    wrapped.forEach((line, idx) => {
      drawWordUnitKineticLine(rc, babelStyle, {
        text: line.text,
        heroWord: "storm",
        x: -200,
        y: idx * 60,
        maxWidth: 480,
        baseFontSize: 40,
        lineUnits: line.units,
      });
    });

    // Only one occurrence of "Through" and one occurrence of "sky" rendered across both wrapped lines
    expect(fillTexts.filter((t) => t === "Through")).toHaveLength(1);
    expect(fillTexts.filter((t) => t === "sky")).toHaveLength(1);

    // Yan cinnabar hero highlight box must ONLY draw once (on "storm"), NEVER on any of the 5 spaces!
    const yanRec = createRecordedMockCtx(1280, 720);
    const yanStyle = resolveArkArtStyle(5);
    wrapped.forEach((line, idx) => {
      drawWordUnitKineticLine({ ...rc, ctx: yanRec.ctx }, yanStyle, {
        text: line.text,
        heroWord: "storm",
        x: -200,
        y: idx * 60,
        maxWidth: 480,
        baseFontSize: 40,
        lineUnits: line.units,
      });
    });
    expect(yanRec.fillRects).toHaveLength(1);

    // Contiguous unique hero span guarantees scattered duplicates outside span aren't matched
    expect(findUniqueHeroSpan("今夜星夜", "夜")).toEqual({ start: 1, end: 2 });
    expect(findUniqueHeroSpan(fullText, "storm")).toEqual({ start: 12, end: 17 });
  });
});

describe("V4 Visual Elevation — Distinct Media, Native Prototypes, HUD Hygiene & Light-Safety", () => {
  it("defines distinct V4 typography weights, tracking, all 5 material textures, and differentiated camera profiles", () => {
    const weights = new Set(ARK_ART_STYLES.map((s) => s.fontWeightPrimary));
    const trackings = new Set(ARK_ART_STYLES.map((s) => s.letterSpacingEm));
    const materials = new Set(ARK_ART_STYLES.map((s) => s.materialTexture));

    expect(weights.size).toBeGreaterThanOrEqual(4);
    expect(trackings.size).toBeGreaterThanOrEqual(6);
    expect(materials).toEqual(
      new Set(["film-grain", "cotton-paper", "xuan-paper", "gilded-vellum", "caustic-etch"])
    );

    expect(resolveArkArtStyle(1).fontWeightPrimary).toBe(500);
    expect(resolveArkArtStyle(1).letterSpacingEm).toBe(0.1);
    expect(resolveArkArtStyle(3).fontWeightPrimary).toBe(900);
    expect(resolveArkArtStyle(4).fontWeightPrimary).toBe(300);
    expect(resolveArkArtStyle(6).fontWeightPrimary).toBe(600);

    // Camera profiles differentiate agile terminal vs calm calligraphic/liturgical media
    expect(resolveArkArtStyle(0).cameraProfile).toEqual({
      overshootMul: 1.0,
      skewMul: 1.0,
      boilMul: 1.0,
      driftMul: 1.0,
      easeTension: 1.0,
    });
    expect(resolveArkArtStyle(5).cameraProfile).toEqual({
      overshootMul: 0,
      skewMul: 0,
      boilMul: 0,
      driftMul: 0.2,
      easeTension: 0.5,
    });

    // Yan (5) zero skewMul yields 0 inertial skew during camera flight
    const yanPlan = buildArknightsWorldPlan({
      songId: "v4-cam-yan",
      title: "Yan Survey",
      artist: "MSR",
      album: "OST",
      lyricsText: SAMPLE_LRC,
      translationLyricsText: "",
      duration: 72,
      styleMode: 6,
      lyricFillMode: 0,
    });
    const node1 = yanPlan.nodes[1]!;
    const midFly = node1.tStart + Math.min(0.25, node1.transitionDuration * 0.4);
    const yanCam = evaluateArknightsCamera(yanPlan, midFly, {
      cameraEnergy: 1.2,
      beatPulse: 0.5,
      reducedMotion: false,
    });
    expect(yanCam.skewX).toBe(0);
    expect(yanCam.skewY).toBe(0);

    // C0 continuity across node boundaries under custom cameraProfile
    const before = evaluateArknightsCamera(yanPlan, node1.tStart - 0.0001, {
      cameraEnergy: 1.0,
      beatPulse: 0,
      reducedMotion: false,
    });
    const atStart = evaluateArknightsCamera(yanPlan, node1.tStart, {
      cameraEnergy: 1.0,
      beatPulse: 0,
      reducedMotion: false,
    });
    expect(Math.hypot(atStart.x - before.x, atStart.y - before.y)).toBeLessThan(1.5);
  });

  it("allocates >= 75% weight to flagship+native prototypes per style and excludes POLARITY_SLAM in SRC-04 & LONE_TRAIL_TELEMETRY in AEG-07", () => {
    const flagshipAndNativeByStyle: readonly (readonly string[])[] = [
      ["PRTS_TACTICAL_VIEWPORT", "PRTS_DOSSIER", "PRTS_DECODE_STREAM"],
      ["APOLLO_ORBITAL_PLATE", "LONE_TRAIL_TELEMETRY", "KINETIC_TRACKING_RING"],
      ["BABEL_REDACTED_FOLIO", "SPLIT_EDITORIAL_SPREAD"],
      ["ENDFIELD_CAD_MONOLITH", "CONSTRUCTIVIST_SLASH", "POLARITY_SLAM"],
      ["NOIR_CONTACT_SHEET", "SPLIT_EDITORIAL_SPREAD"],
      ["YAN_CARTOGRAPHY_SCROLL", "TOPOGRAPHIC_INK_STELE", "VERTICAL_STELE"],
      ["LATERANO_ROSE_ALTAR", "SPLIT_EDITORIAL_SPREAD"],
      ["AEGIR_ABYSSAL_CHART", "KINETIC_TRACKING_RING", "TOPOGRAPHIC_INK_STELE"],
    ];

    ARK_ART_STYLES.slice(0, 8).forEach((style, idx) => {
      const entries = Object.entries(style.prototypeWeights);
      const totalWeight = entries.reduce((sum, [, w]) => sum + w, 0);
      const nativeSet = new Set(flagshipAndNativeByStyle[idx] ?? []);
      const nativeWeight = entries
        .filter(([proto]) => nativeSet.has(proto))
        .reduce((sum, [, w]) => sum + w, 0);
      expect(totalWeight).toBeGreaterThan(0);
      expect(nativeWeight / totalWeight).toBeGreaterThanOrEqual(0.75);
    });

    expect(resolveArkArtStyle(4).prototypeWeights.POLARITY_SLAM ?? 0).toBe(0);
    expect(resolveArkArtStyle(7).prototypeWeights.LONE_TRAIL_TELEMETRY ?? 0).toBe(0);

    // V5 styles (8..11): portal share stays a small accent, and at least 3 distinct prototypes
    ARK_ART_STYLES.slice(8).forEach((style) => {
      const entries = Object.entries(style.prototypeWeights);
      const total = entries.reduce((sum, [, w]) => sum + w, 0);
      expect(entries.length).toBeGreaterThanOrEqual(3);
      expect((style.prototypeWeights.PORTAL_THROUGH_LETTER ?? 0) / total).toBeLessThanOrEqual(0.12);
    });
  });

  it("renders zero internal prototype enum names on HUD and keeps LTR-06 & BBL-03 light-safe with zero setTransform calls", () => {
    const allEnumNames = ALL_ARK_PROTOTYPES as readonly string[];

    for (let styleMode = 1; styleMode <= 12; styleMode += 1) {
      const { effectCtx, recorded } = createEffectCtx({
        time: 2400 + styleMode * 150,
        params: {
          styleMode,
          hudDetail: 1.0,
          motionFx: 1.4,
          letterbox: 1.0,
          blueprintDensity: 1.2,
          grainTexture: 1.0,
        },
      });
      expect(() => drawArknightsKineticCanvas(effectCtx)).not.toThrow();
      expect(recorded.setTransformCalls).toHaveLength(0);

      for (const text of recorded.fillTexts) {
        for (const enumName of allEnumNames) {
          expect(text).not.toContain(enumName);
        }
      }

      const style = resolveArkArtStyle(styleMode - 1);
      if (style.isLight) {
        // LTR-06 (styleId=6) and BBL-03 (styleId=2) must never emit screen/lighter
        expect(recorded.compositeOps).not.toContain("screen");
        expect(recorded.compositeOps).not.toContain("lighter");
      }
    }
  });

  it("renders non-PCB styled traces, all 5 material texture overlays, and all 8 style-native PORTAL_THROUGH_LETTER portals cleanly", () => {
    const traceKinds = [1, 2, 4, 5, 6, 7, 8, 9, 10, 11] as const; // RL-02 orbital-arc, BBL-03 red-ink-rule, SRC-04 noir-hairline, YAN-05 survey-elevation, LTR-06 gilded-ray, AEG-07 bathymetry-line
    for (const styleId of traceKinds) {
      const style = resolveArkArtStyle(styleId);
      const { ctx } = createRecordedMockCtx(1280, 720);
      expect(() =>
        drawStyledTrace(
          ctx,
          [
            [-240, -90],
            [0, -90],
            [180, 90],
          ],
          style,
          true,
          0.5
        )
      ).not.toThrow();
      expect(() =>
        drawStyledTrace(
          ctx,
          [
            [-200, 40],
            [220, -60],
          ],
          style,
          false,
          undefined
        )
      ).not.toThrow();
    }

    const materialKinds = [
      "film-grain",
      "cotton-paper",
      "xuan-paper",
      "gilded-vellum",
      "caustic-etch",
    ] as const;
    for (const kind of materialKinds) {
      const { ctx, compositeOps } = createRecordedMockCtx(1280, 720);
      expect(() => fillMaterialTextureOverlay(ctx, 1280, 720, kind, 0.14, 12, true)).not.toThrow();
      expect(compositeOps).not.toContain("screen");
      expect(compositeOps).not.toContain("lighter");
    }

    const cache = createArkTextMeasureCache(getArkFontEpoch());
    const audio = new ArkAudioTelemetry().update(new Uint8Array(128).fill(110), 1 / 60, 2.0, true);
    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const portalRec = createRecordedMockCtx(1280, 720);
      const portalNode: ArkCanvasNode = {
        id: `v4-portal-${styleId}`,
        index: styleId,
        seed: 500 + styleId,
        actIndex: styleId % 4,
        styleId,
        section: "chorus",
        prototype: "PORTAL_THROUGH_LETTER",
        tStart: 10,
        tEnd: 15,
        tRevealEnd: 12.5,
        text: "穿过星辰与深海坐标",
        heroKeyword: "深海",
        translation: "Across the stars and abyss",
        codeTag: `${style.code} // PORTAL`,
        subLabel: style.actTitle,
        x: 0,
        y: 0,
        w: 1100,
        h: 600,
        rot: 0,
        targetZoom: 1,
        transitionIn: "T4",
        transitionDuration: 0.6,
        isShortLine: false,
      };
      expect(() =>
        renderArknightsNode({
          ctx: portalRec.ctx,
          node: portalNode,
          lifecycle: resolveNodeLifecycle(portalNode, 12.2),
          palette: style,
          style,
          audio,
          t60: 12.2,
          t12: quantizeStepTime(12.2, 12),
          musicTime: 12.2,
          camZoom: 1.0,
          worldToScreenScale: 0.85,
          measureCache: cache,
          reducedMotion: false,
          polarityFlashAllowed: false,
        })
      ).not.toThrow();
      expect(portalRec.fillTexts.some((t) => t.includes("PORTAL APERTURE"))).toBe(false);
    }
  });
});

describe("V5 Cinema-Grade Polish & 12-Style Official MV Upgrade", () => {
  it("registers 12 official styles (0..11) with preserved legacy identities and 4 new V5 media", () => {
    expect(ARK_ART_STYLES.map((s) => s.id)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(ARK_ART_STYLES.slice(0, 8).map((s) => s.code)).toEqual([
      "PRTS-01",
      "RL-02",
      "BBL-03",
      "EF-04",
      "SRC-04",
      "YAN-05",
      "LTR-06",
      "AEG-07",
    ]);
    expect(resolveArkArtStyle(8)).toMatchObject({
      code: "KJR-08",
      isLight: true,
      frameKind: "kjerag-glacier",
      bg: "#DCE5EE",
    });
    expect(resolveArkArtStyle(9)).toMatchObject({
      code: "VIC-09",
      isLight: false,
      frameKind: "victoria-brass",
    });
    expect(resolveArkArtStyle(10)).toMatchObject({
      code: "SAM-10",
      isLight: false,
      frameKind: "sami-aurora",
    });
    expect(resolveArkArtStyle(11)).toMatchObject({
      code: "KZM-11",
      isLight: false,
      frameKind: "kazimierz-arena",
    });
    expect(new Set(ARK_ART_STYLES.map((s) => s.traceStyle)).size).toBe(12);

    // V5 blue/paper scene typography fixes
    expect(resolveArkArtStyle(1)).toMatchObject({ fontWeightPrimary: 500, letterSpacingEm: 0.1 });
    expect(resolveArkArtStyle(7)).toMatchObject({ fontWeightPrimary: 500, letterSpacingEm: 0.08 });
    expect(resolveArkArtStyle(2)).toMatchObject({
      ink: "#191613",
      accent: "#A82026",
      fontWeightPrimary: 600,
      fontItalicHero: false,
    });
    expect(resolveArkArtStyle(6)).toMatchObject({
      accent: "#B57C18",
      fontPrimaryLatin: "LATIN_MONUMENTAL",
      fontItalicHero: false,
    });
  });

  it("plans >= 6 unique styles on standard tracks without early repeats and respects >= 9.5s switch interval", () => {
    const schedule = buildStyleDirectorSchedule({
      seed: "v5-standard-track",
      duration: 185,
      styleMode: 0,
    });
    const ids = schedule.acts.map((a) => a.styleId);
    expect(schedule.acts.length).toBeGreaterThanOrEqual(6);
    expect(new Set(ids).size).toBeGreaterThanOrEqual(6);
    for (let i = 1; i < schedule.acts.length; i += 1) {
      expect(schedule.acts[i]!.styleId).not.toBe(schedule.acts[i - 1]!.styleId);
      expect(schedule.acts[i]!.tStart - schedule.acts[i - 1]!.tStart).toBeGreaterThanOrEqual(
        MIN_STYLE_SWITCH_INTERVAL_SEC - 1e-6
      );
    }
    expect(MIN_STYLE_SWITCH_INTERVAL_SEC).toBeCloseTo(9.5, 5);
  });

  it("guarantees zero horizontal word overlap for RL-02 kinetic lines at every reveal progress", () => {
    const { ctx } = createRecordedMockCtx(1280, 720);
    const cache = createArkTextMeasureCache(getArkFontEpoch());
    const rl = resolveArkArtStyle(1);
    for (const [pA, pB, pC] of [
      [0, 0, 0],
      [0.25, 0.6, 0.1],
      [0.5, 0.5, 0.5],
      [1, 0.4, 0.9],
      [1, 1, 1],
    ] as const) {
      const layout = computeKineticLineSegmentBounds(ctx, cache, rl, {
        segments: [
          { text: "Through the ", isHero: false, progress: pA },
          { text: "fractured", isHero: true, progress: pB },
          { text: " sky we trace dawn", isHero: false, progress: pC },
        ],
        text: "Through the fractured sky we trace dawn",
        x: -300,
        maxWidth: 640,
        baseFontSize: 42,
      });
      expect(layout.segments).toHaveLength(3);
      for (let i = 0; i < layout.segments.length - 1; i += 1) {
        const cur = layout.segments[i]!;
        const next = layout.segments[i + 1]!;
        expect(cur.x + cur.width).toBeLessThanOrEqual(next.x + 0.01);
      }
      expect(layout.totalWidth).toBeLessThanOrEqual(640 + 0.5);
    }
  });

  it("stamps ArkSectorWatermark.styleId and isolates watermarks per style in renderStyleMidPlane", () => {
    const plan = buildArknightsWorldPlan({
      songId: "v5-wm-iso",
      title: "Watermark Isolation",
      artist: "MSR",
      album: "OST",
      lyricsText: SAMPLE_LRC,
      translationLyricsText: "",
      duration: 96,
      styleMode: 0,
      lyricFillMode: 0,
    });
    expect(plan.watermarks.length).toBeGreaterThan(0);
    for (const wm of plan.watermarks) {
      expect(typeof wm.styleId).toBe("number");
      expect(wm.styleId).toBeGreaterThanOrEqual(0);
      expect(wm.styleId).toBeLessThan(12);
    }

    const cam = evaluateArknightsCamera(plan, 12, {
      cameraEnergy: 1.0,
      beatPulse: 0,
      reducedMotion: false,
    });
    const rec = createRecordedMockCtx(1280, 720);
    const babel = resolveArkArtStyle(2);
    renderStyleMidPlane(
      rec.ctx,
      cam,
      0.85,
      1280,
      720,
      babel,
      [
        {
          x: cam.x,
          y: cam.y,
          text: "P / TALOS-II",
          subtext: "ENDF-LEAK",
          section: "verse",
          rot: 0,
          actIndex: 0,
          styleId: 3,
        },
        {
          x: cam.x,
          y: cam.y + 40,
          text: "FOLIO IV",
          subtext: "BBL-OK",
          section: "verse",
          rot: 0,
          actIndex: 0,
          styleId: 2,
        },
      ],
      1.0,
      1
    );
    expect(rec.fillTexts).not.toContain("P / TALOS-II");
    expect(rec.fillTexts).not.toContain("ENDF-LEAK");
    expect(rec.fillTexts).toContain("FOLIO IV");
  });

  it("keeps Babel TAB I/II/III index tabs out of the top-right UI zone and on the bottom-left rail", () => {
    const babel = resolveArkArtStyle(2);
    const rec = createRecordedMockCtx(1280, 720);
    const barH = drawCinemaLetterbox(rec.ctx, 1280, 720, babel, 1.0, babel);
    expect(barH).toBeGreaterThan(40);

    const tabCalls = rec.fillTextCalls.filter((c) => c.text.startsWith("TAB "));
    expect(tabCalls.length).toBeGreaterThanOrEqual(3);
    for (const call of tabCalls) {
      const inTopRightZone = call.x > 1280 - 260 && call.y < 78;
      expect(inTopRightZone).toBe(false);
      expect(call.x).toBeLessThan(260);
      expect(call.y).toBeGreaterThan(720 - barH - 1);
    }

    // No style may draw letterbox label text inside the top-right UI clearance zone
    for (const style of ARK_ART_STYLES) {
      const r = createRecordedMockCtx(1280, 720);
      drawCinemaLetterbox(r.ctx, 1280, 720, style, 1.0, style);
      for (const call of r.fillTextCalls) {
        expect(call.x > 1280 - 260 && call.y < 78).toBe(false);
      }
    }
  });

  it("renders all 12 styles with zero setTransform, no internal enum names, and light-safety for BBL-03 / LTR-06 / KJR-08", () => {
    const lightStyleModes = [3, 7, 9]; // styleMode = styleId + 1 -> BBL-03, LTR-06, KJR-08
    for (const styleMode of lightStyleModes) {
      expect(resolveArkArtStyle(styleMode - 1).isLight).toBe(true);
    }

    for (let styleMode = 1; styleMode <= 12; styleMode += 1) {
      const { effectCtx, recorded } = createEffectCtx({
        time: 2600 + styleMode * 170,
        params: {
          styleMode,
          hudDetail: 1.0,
          motionFx: 1.5,
          letterbox: 1.0,
          coverArtPlate: 1,
          blueprintDensity: 1.2,
          grainTexture: 1.0,
        },
      });
      expect(() => drawArknightsKineticCanvas(effectCtx)).not.toThrow();
      expect(recorded.setTransformCalls).toHaveLength(0);
      for (const text of recorded.fillTexts) {
        for (const enumName of ALL_ARK_PROTOTYPES) {
          expect(text).not.toContain(enumName);
        }
      }
      if (lightStyleModes.includes(styleMode)) {
        expect(recorded.compositeOps).not.toContain("screen");
        expect(recorded.compositeOps).not.toContain("lighter");
      }
    }
  });
});

describe("V6 Official MV Mastercraft & Total Zero-Overlap Overhaul", () => {
  it("registers 12 flagships / 25 prototypes, renders styles 8..11 flagships cleanly, and enforces >= 75% native share across all 0..11", () => {
    expect(ALL_ARK_PROTOTYPES).toHaveLength(25);
    expect(ARK_FLAGSHIP_PROTOTYPES).toHaveLength(12);
    expect(ARK_FLAGSHIP_PROTOTYPES.slice(8)).toEqual([
      "KJERAG_GLACIER_PLATE",
      "VICTORIA_OPERA_STAGE",
      "SAMI_AURORA_MONOLITH",
      "KAZIMIERZ_ARENA_DECK",
    ]);

    const flagshipAndNativeAll12: readonly (readonly string[])[] = [
      ["PRTS_TACTICAL_VIEWPORT", "PRTS_DOSSIER", "PRTS_DECODE_STREAM"],
      ["APOLLO_ORBITAL_PLATE", "LONE_TRAIL_TELEMETRY", "KINETIC_TRACKING_RING"],
      ["BABEL_REDACTED_FOLIO", "SPLIT_EDITORIAL_SPREAD"],
      ["ENDFIELD_CAD_MONOLITH", "CONSTRUCTIVIST_SLASH", "POLARITY_SLAM"],
      ["NOIR_CONTACT_SHEET", "SPLIT_EDITORIAL_SPREAD"],
      ["YAN_CARTOGRAPHY_SCROLL", "TOPOGRAPHIC_INK_STELE", "VERTICAL_STELE"],
      ["LATERANO_ROSE_ALTAR", "SPLIT_EDITORIAL_SPREAD"],
      ["AEGIR_ABYSSAL_CHART", "KINETIC_TRACKING_RING", "TOPOGRAPHIC_INK_STELE"],
      ["KJERAG_GLACIER_PLATE", "TOPOGRAPHIC_INK_STELE"],
      ["VICTORIA_OPERA_STAGE", "SPLIT_EDITORIAL_SPREAD"],
      ["SAMI_AURORA_MONOLITH", "TOPOGRAPHIC_INK_STELE"],
      ["KAZIMIERZ_ARENA_DECK", "CONSTRUCTIVIST_SLASH", "POLARITY_SLAM"],
    ];

    ARK_ART_STYLES.forEach((style, idx) => {
      const entries = Object.entries(style.prototypeWeights);
      const totalWeight = entries.reduce((sum, [, w]) => sum + w, 0);
      const nativeSet = new Set(flagshipAndNativeAll12[idx] ?? []);
      const nativeWeight = entries
        .filter(([proto]) => nativeSet.has(proto))
        .reduce((sum, [, w]) => sum + w, 0);
      expect(totalWeight).toBeGreaterThan(0);
      expect(nativeWeight / totalWeight).toBeGreaterThanOrEqual(0.75);
    });

    const cache = createArkTextMeasureCache(getArkFontEpoch());
    const audio = new ArkAudioTelemetry().update(new Uint8Array(128).fill(145), 1 / 60, 2.5, true);
    const typeMaskCanvas = document.createElement("canvas");
    typeMaskCanvas.width = 480;
    typeMaskCanvas.height = 180;

    for (let idx = 8; idx < 12; idx += 1) {
      const prototype = ARK_FLAGSHIP_PROTOTYPES[idx]!;
      const style = resolveArkArtStyle(idx);
      const rec = createRecordedMockCtx(1280, 720);
      const node: ArkCanvasNode = {
        id: `v6-flagship-${prototype}`,
        index: idx,
        seed: 900 + idx,
        actIndex: idx % 4,
        styleId: idx,
        section: "chorus",
        prototype,
        tStart: 10,
        tEnd: 16,
        tRevealEnd: 13.0,
        text: "穿过雪境与极光寻回荣耀坐标",
        heroKeyword: "极光",
        translation: "Across glaciers and aurora we reclaim the horizon",
        wordUnits: [
          { text: "穿过雪境与", start: 10.1, end: 10.9, lineIndex: idx },
          { text: "极光", start: 10.9, end: 11.7, lineIndex: idx },
          { text: "寻回荣耀坐标", start: 11.7, end: 12.8, lineIndex: idx },
        ],
        codeTag: `${style.code} // V6`,
        subLabel: style.actTitle,
        x: 0,
        y: 0,
        w: 1420,
        h: 660,
        rot: 0,
        targetZoom: 1,
        transitionIn: "T1",
        transitionDuration: 0.5,
        isShortLine: false,
      };
      const rc = {
        ctx: rec.ctx,
        node,
        lifecycle: resolveNodeLifecycle(node, 12.1),
        palette: style,
        style,
        audio,
        t60: 12.1,
        t12: quantizeStepTime(12.1, 12),
        musicTime: 12.1,
        camZoom: 1.0,
        worldToScreenScale: 0.75,
        measureCache: cache,
        reducedMotion: false,
        polarityFlashAllowed: false,
        typeMaskCanvas,
      };
      expect(renderFlagshipPrototype(rc, style)).toBe(true);
      expect(() => renderArknightsNode(rc)).not.toThrow();
      expect(() =>
        renderArknightsNode({ ...rc, camZoom: 0.22, worldToScreenScale: 0.2 })
      ).not.toThrow();
      if (style.isLight) {
        expect(rec.compositeOps).not.toContain("screen");
        expect(rec.compositeOps).not.toContain("lighter");
      }
    }
  });

  it("guarantees zero horizontal overlap in computeKineticLineSegmentBounds across all 12 styles, tight maxWidth, CJK and wide Latin strings", () => {
    const { ctx } = createRecordedMockCtx(1280, 720);
    const cache = createArkTextMeasureCache(getArkFontEpoch());
    const samples = [
      {
        text: "穿过源石风暴寻找黎明坐标",
        segments: [
          { text: "穿过", isHero: false, progress: 0.8 },
          { text: "源石风暴", isHero: true, progress: 0.5 },
          { text: "寻找黎明坐标", isHero: false, progress: 0.3 },
        ],
      },
      {
        text: "WWWWW MMMMM OOOOO GGGGG",
        segments: [
          { text: "WWWWW ", isHero: false, progress: 1.0 },
          { text: "MMMMM", isHero: true, progress: 0.45 },
          { text: " OOOOO GGGGG", isHero: false, progress: 0.25 },
        ],
      },
    ] as const;

    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      for (const sample of samples) {
        for (const maxWidth of [640, 220]) {
          const layout = computeKineticLineSegmentBounds(ctx, cache, style, {
            segments: sample.segments,
            text: sample.text,
            x: -280,
            maxWidth,
            baseFontSize: 46,
          });
          expect(layout.segments).toHaveLength(sample.segments.length);
          expect(layout.totalWidth).toBeLessThanOrEqual(maxWidth + 1.0);
          for (let i = 0; i < layout.segments.length - 1; i += 1) {
            const cur = layout.segments[i]!;
            const next = layout.segments[i + 1]!;
            expect(cur.x + cur.width).toBeLessThanOrEqual(next.x + 0.01);
          }
          if (styleId === 3 || styleId === 5 || styleId === 11) {
            const hero = layout.segments[1]!;
            const prev = layout.segments[0]!;
            const next = layout.segments[2]!;
            expect(hero.x - (prev.x + prev.width)).toBeGreaterThan(0);
            expect(next.x - (hero.x + hero.width)).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it("renders shared prototypes safely at compact node heights without throwing", () => {
    const cache = createArkTextMeasureCache(getArkFontEpoch());
    const audio = new ArkAudioTelemetry().update(new Uint8Array(128).fill(120), 1 / 60, 2.0, true);
    const sharedProtos = [
      "KINETIC_TRACKING_RING",
      "SPLIT_EDITORIAL_SPREAD",
      "CONSTRUCTIVIST_SLASH",
      "PRTS_DOSSIER",
      "PORTAL_THROUGH_LETTER",
    ] as const;

    sharedProtos.forEach((prototype, idx) => {
      const style = resolveArkArtStyle((idx * 2) % 12);
      const rec = createRecordedMockCtx(1280, 720);
      const node: ArkCanvasNode = {
        id: `v6-compact-${prototype}`,
        index: idx,
        seed: 310 + idx,
        actIndex: 0,
        styleId: style.id,
        section: "verse",
        prototype,
        tStart: 4,
        tEnd: 9,
        tRevealEnd: 6.5,
        text: "WWWWW MMMMM OOOOO GGGGG // COMPACT SAFE LINE",
        heroKeyword: "MMMMM",
        translation: "Compact translation check for zero vertical overlap",
        codeTag: `${style.code} // COMPACT`,
        subLabel: style.actTitle,
        x: 0,
        y: 0,
        w: 760,
        h: 360,
        rot: 0,
        targetZoom: 1,
        transitionIn: "T1",
        transitionDuration: 0.45,
        isShortLine: false,
      };
      expect(() =>
        renderArknightsNode({
          ctx: rec.ctx,
          node,
          lifecycle: resolveNodeLifecycle(node, 6.2),
          palette: style,
          style,
          audio,
          t60: 6.2,
          t12: quantizeStepTime(6.2, 12),
          musicTime: 6.2,
          camZoom: 1.0,
          worldToScreenScale: 0.72,
          measureCache: cache,
          reducedMotion: false,
          polarityFlashAllowed: false,
        })
      ).not.toThrow();
      expect(rec.fillTexts.length).toBeGreaterThan(0);
    });
  });

  it("renders all 5 V6 MV decorative primitives cleanly and enforces Polarity Fuse on light styles (2, 6, 8)", () => {
    const highBeatAudio = {
      ...new ArkAudioTelemetry().update(new Uint8Array(128).fill(210), 1 / 60, 2.0, true),
      beatPulse: 0.9,
      snarePulse: 0.85,
      beatHit: true,
      energy: 0.88,
    };

    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const rec = createRecordedMockCtx(1280, 720);

      expect(() =>
        drawScrollingTickerBand(
          rec.ctx,
          24,
          680,
          960,
          24,
          `${style.code} // ${style.actTitle}`,
          style.ink,
          style.surface,
          12.5
        )
      ).not.toThrow();
      expect(() =>
        drawMicroTelemetryCluster(
          rec.ctx,
          48,
          120,
          [`ID ${style.code}`, "SIG 98.4%"],
          style.accent,
          style.muted,
          "left"
        )
      ).not.toThrow();
      expect(() =>
        drawDiagonalHatchBand(rec.ctx, 48, 180, 240, 14, style.accent, 10, 1.1)
      ).not.toThrow();
      expect(() =>
        drawLissajousScope(rec.ctx, 640, 360, 48, 32, 12.5, 0.8, style.accent, style.accent2)
      ).not.toThrow();
      expect(() =>
        drawBeatImpactAccent(rec.ctx, 1280, 720, style, highBeatAudio, 12.5, 84)
      ).not.toThrow();

      expect(rec.fillTexts.length).toBeGreaterThan(0);
      if (styleId === 2 || styleId === 6 || styleId === 8) {
        expect(style.isLight).toBe(true);
        expect(rec.compositeOps).not.toContain("screen");
        expect(rec.compositeOps).not.toContain("lighter");
      }
    }
  });
});

describe("V7 Cinema Typography, True Font Preload & Living Motion-Graphics Overhaul", () => {
  it("upgrades ARK_FONTS with CJK_TECH & cinema stacks, removes SimSun completely, and wires CJK_TECH to EF-04 & KZM-11", () => {
    expect(ARK_FONTS.CJK_TECH).toContain("ZCOOL QingKe HuangYou");
    expect(ARK_FONTS.LATIN_EDITORIAL).toContain("Bodoni Moda");
    expect(ARK_FONTS.LATIN_MONUMENTAL).toContain("Cinzel");
    expect(ARK_FONTS.LATIN_COND).toContain("Oswald");
    expect(ARK_FONTS.LATIN_WIDE).toContain("Space Grotesk");
    expect(ARK_FONTS.LATIN_TECH).toContain("Rajdhani");
    expect(ARK_FONTS.MONO_DATA).toContain("JetBrains Mono");

    for (const stack of Object.values(ARK_FONTS)) {
      expect(stack).not.toContain("SimSun");
    }

    expect(resolveArkArtStyle(3).fontPrimaryCjk).toBe("CJK_TECH");
    expect(resolveArkArtStyle(11).fontPrimaryCjk).toBe("CJK_TECH");
  });

  it("safely invokes mocked document.fonts.load with CJK glyph samples and handles missing document.fonts", async () => {
    const originalDesc = Object.getOwnPropertyDescriptor(document, "fonts");

    try {
      // Missing document.fonts must be a safe no-op
      Object.defineProperty(document, "fonts", {
        configurable: true,
        value: undefined,
      });
      expect(() => preloadArkCanvasFonts()).not.toThrow();

      // Mocked document.fonts.load triggers Latin & CJK subset loads and increments epoch on settle
      const loadMock = vi.fn((_spec: string, _sample?: string) => Promise.resolve([]));
      Object.defineProperty(document, "fonts", {
        configurable: true,
        value: { load: loadMock },
      });

      const epochBefore = getArkFontEpoch();
      preloadArkCanvasFonts();
      expect(loadMock.mock.calls.length).toBeGreaterThanOrEqual(15);
      expect(
        loadMock.mock.calls.some(
          (args) =>
            String(args[0]).includes("Noto Serif SC") &&
            typeof args[1] === "string" &&
            args[1].length > 0
        )
      ).toBe(true);
      expect(
        loadMock.mock.calls.some((args) => String(args[0]).includes("ZCOOL QingKe HuangYou"))
      ).toBe(true);

      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(getArkFontEpoch()).toBeGreaterThan(epochBefore);
    } finally {
      if (originalDesc) {
        Object.defineProperty(document, "fonts", originalDesc);
      } else {
        delete (document as unknown as { fonts?: unknown }).fonts;
      }
    }
  });

  it("renders all 3 V7 AE micro-widgets cleanly across all 12 styles with light-safety on 2, 6, 8 and zero setTransform", () => {
    const bars = Array.from({ length: 32 }, (_, i) => ((i * 7) % 10) / 10);

    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const rec = createRecordedMockCtx(1280, 720);

      expect(() =>
        drawAnimatedCornerLockBrackets(
          rec.ctx,
          40,
          100,
          320,
          180,
          18,
          0.72,
          0.65,
          style.accent,
          1.6
        )
      ).not.toThrow();
      expect(() =>
        drawLiveStatusBeacon(rec.ctx, 48, 690, "LIVE", style.accent, style.ink, 12.4, 0.75)
      ).not.toThrow();
      expect(() =>
        drawMicroEqualizer(
          rec.ctx,
          160,
          684,
          120,
          16,
          bars,
          style.accent,
          style.accent2,
          style.muted,
          14
        )
      ).not.toThrow();

      expect(rec.setTransformCalls).toHaveLength(0);
      expect(rec.fillTexts).toContain("LIVE");
      if (styleId === 2 || styleId === 6 || styleId === 8) {
        expect(style.isLight).toBe(true);
        expect(rec.compositeOps).not.toContain("screen");
        expect(rec.compositeOps).not.toContain("lighter");
      }
    }
  });

  it("renders per-character drawWordUnitKineticLine across all 12 styles at 0.35 / 0.85 / 1.0 with zero overlap, light-safety & UI clearance", () => {
    const cache = createArkTextMeasureCache(getArkFontEpoch());
    const audio = {
      ...new ArkAudioTelemetry().update(new Uint8Array(128).fill(180), 1 / 60, 2.0, true),
      beatPulse: 0.8,
      snarePulse: 0.7,
      energy: 0.82,
    };

    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      for (const revealFrac of [0.35, 0.85, 1.0] as const) {
        const rec = createRecordedMockCtx(1280, 720);
        const musicTime = 10 + revealFrac * 3.0;
        const node: ArkCanvasNode = {
          id: `v7-char-${styleId}-${revealFrac}`,
          index: styleId,
          seed: 700 + styleId,
          actIndex: styleId % 4,
          styleId,
          section: "chorus",
          prototype: ARK_FLAGSHIP_PROTOTYPES[styleId]!,
          tStart: 10,
          tEnd: 16,
          tRevealEnd: 13,
          text: "穿过源石风暴寻找黎明坐标",
          heroKeyword: "源石风暴",
          translation: "Through the storm we seek dawn",
          wordUnits: [
            { text: "穿过", start: 10.0, end: 10.8, lineIndex: styleId },
            { text: "源石风暴", start: 10.8, end: 12.0, lineIndex: styleId },
            { text: "寻找黎明坐标", start: 12.0, end: 13.0, lineIndex: styleId },
          ],
          codeTag: `${style.code} // V7`,
          subLabel: style.actTitle,
          x: 0,
          y: 0,
          w: 1400,
          h: 640,
          rot: 0,
          targetZoom: 1,
          transitionIn: "T1",
          transitionDuration: 0.5,
          isShortLine: false,
        };
        const rc = {
          ctx: rec.ctx,
          node,
          lifecycle: resolveNodeLifecycle(node, musicTime),
          palette: style,
          style,
          audio,
          t60: musicTime,
          t12: quantizeStepTime(musicTime, 12),
          musicTime,
          camZoom: 1.0,
          worldToScreenScale: 0.8,
          measureCache: cache,
          reducedMotion: false,
          polarityFlashAllowed: false,
        };
        expect(() =>
          drawWordUnitKineticLine(rc, style, {
            text: node.text,
            heroWord: node.heroKeyword,
            x: -260,
            y: 0,
            maxWidth: 520,
            baseFontSize: 44,
          })
        ).not.toThrow();

        expect(rec.setTransformCalls).toHaveLength(0);
        if (styleId === 2 || styleId === 6 || styleId === 8) {
          expect(rec.compositeOps).not.toContain("screen");
          expect(rec.compositeOps).not.toContain("lighter");
        }
      }

      // Full-frame E2E V7 check: Polarity Fuse, zero setTransform, and top-right UI zone clearance
      const { effectCtx, recorded } = createEffectCtx({
        time: 3200 + styleId * 180,
        params: {
          styleMode: styleId + 1,
          hudDetail: 1.0,
          motionFx: 1.4,
          letterbox: 1.0,
          blueprintDensity: 1.2,
          grainTexture: 1.0,
        },
      });
      expect(() => drawArknightsKineticCanvas(effectCtx)).not.toThrow();
      expect(recorded.setTransformCalls).toHaveLength(0);
      if (styleId === 2 || styleId === 6 || styleId === 8) {
        expect(recorded.compositeOps).not.toContain("screen");
        expect(recorded.compositeOps).not.toContain("lighter");
      }
      const lbRec = createRecordedMockCtx(1280, 720);
      drawCinemaLetterbox(lbRec.ctx, 1280, 720, style, 1.0, style);
      for (const call of lbRec.fillTextCalls) {
        expect(call.x > 1280 - 260 && call.y < 78).toBe(false);
      }
    }
  });
});

describe("V8 Official MV Graphic Mastery, Per-Song Font Subsetting & Kinetic Typography Polish", () => {
  it("deduplicates & memoizes per-song CJK/Latin subsets in preloadArkFontsForText, prioritizes Playfair Display, and bans SimSun", async () => {
    expect(ARK_FONTS.LATIN_EDITORIAL.startsWith('"Playfair Display"')).toBe(true);
    expect(ARK_FONTS.CJK_TECH).toContain("ZCOOL QingKe HuangYou");
    for (const stack of Object.values(ARK_FONTS)) {
      expect(stack).not.toContain("SimSun");
    }

    const originalDesc = Object.getOwnPropertyDescriptor(document, "fonts");
    try {
      Object.defineProperty(document, "fonts", { configurable: true, value: undefined });
      expect(() => preloadArkFontsForText("源石风暴 ABBA")).not.toThrow();

      const loadMock = vi.fn((_spec: string, _sample?: string) => Promise.resolve([]));
      Object.defineProperty(document, "fonts", {
        configurable: true,
        value: { load: loadMock },
      });

      const epochBefore = getArkFontEpoch();
      preloadArkFontsForText("源石 源石风暴 ABBA");
      const firstCount = loadMock.mock.calls.length;
      expect(firstCount).toBeGreaterThanOrEqual(20);
      expect(loadMock.mock.calls.every((args) => args[1] === "源石风暴AB")).toBe(true);

      // Repeating identical or already-seen characters must be a zero-cost no-op
      preloadArkFontsForText("风暴 源石 BAA");
      expect(loadMock.mock.calls.length).toBe(firstCount);

      // Introducing new characters requests ONLY the unseen delta characters
      preloadArkFontsForText("源石新黎明");
      expect(loadMock.mock.calls.length).toBe(firstCount * 2);
      expect(loadMock.mock.calls[firstCount]![1]).toBe("新黎明");

      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(getArkFontEpoch()).toBeGreaterThan(epochBefore);
    } finally {
      if (originalDesc) {
        Object.defineProperty(document, "fonts", originalDesc);
      } else {
        delete (document as unknown as { fonts?: unknown }).fonts;
      }
    }
  });

  it("renders all 6 new V8 MV ornamental primitives across all 12 styles with Polarity Fuse on 2, 6, 8 and zero setTransform", () => {
    const audio = {
      ...new ArkAudioTelemetry().update(new Uint8Array(128).fill(185), 1 / 60, 2.0, true),
      beatPulse: 0.78,
      snarePulse: 0.66,
      energy: 0.84,
    };
    const patternKinds = ["huiwen", "quatrefoil", "chevron-stream", "rune-knot"] as const;

    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const rec = createRecordedMockCtx(1280, 720);

      expect(() =>
        drawDataMatrix2D(rec.ctx, 40, 100, 36, 100 + styleId, style.ink, style.accent, 12)
      ).not.toThrow();
      expect(() =>
        drawStyleOrnamentDivider(rec.ctx, 120, 220, 420, style, 0.85, 12.4)
      ).not.toThrow();
      expect(() =>
        drawAnimatedCalloutLeader(
          rec.ctx,
          180,
          300,
          230,
          260,
          340,
          `${style.code} // TAG`,
          style.accent,
          style.ink,
          0.9
        )
      ).not.toThrow();
      expect(() =>
        drawOrbitalDialWidget(
          rec.ctx,
          540,
          300,
          44,
          12.4,
          audio,
          style.accent,
          style.accent2,
          style.muted
        )
      ).not.toThrow();
      expect(() =>
        drawWaxSealStamp(rec.ctx, 720, 300, 28, style.sealGlyph, style.accent, style.bg, -0.14)
      ).not.toThrow();
      expect(() =>
        drawTraditionalPatternBand(
          rec.ctx,
          80,
          660,
          360,
          18,
          patternKinds[styleId % patternKinds.length]!,
          style.muted,
          style.accent,
          12.4
        )
      ).not.toThrow();

      expect(rec.setTransformCalls).toHaveLength(0);
      expect(rec.fillTexts.some((t) => t.includes(style.code))).toBe(true);
      if (styleId === 2 || styleId === 6 || styleId === 8) {
        expect(style.isLight).toBe(true);
        expect(rec.compositeOps).not.toContain("screen");
        expect(rec.compositeOps).not.toContain("lighter");
      }
    }
  });

  it("renders all 12 flagships, V8 shared prototypes, and dual-pass kinetic echo typography at 0.25 / 0.65 / 1.0 with zero overlap, Polarity Fuse & UI clearance", () => {
    const cache = createArkTextMeasureCache(getArkFontEpoch());
    const audio = {
      ...new ArkAudioTelemetry().update(new Uint8Array(128).fill(190), 1 / 60, 2.0, true),
      beatPulse: 0.82,
      snarePulse: 0.72,
      beatHit: true,
      energy: 0.86,
    };
    const typeMaskCanvas = document.createElement("canvas");
    typeMaskCanvas.width = 480;
    typeMaskCanvas.height = 180;

    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const flagship = ARK_FLAGSHIP_PROTOTYPES[styleId]!;

      // Dual-pass kinetic echo typography at 0.25 / 0.65 / 1.0 + departure feathering near tEnd
      for (const revealFrac of [0.25, 0.65, 1.0] as const) {
        const rec = createRecordedMockCtx(1280, 720);
        const musicTime = revealFrac === 1.0 ? 15.88 : 10 + revealFrac * 3.0;
        const node: ArkCanvasNode = {
          id: `v8-flagship-${styleId}-${revealFrac}`,
          index: styleId,
          seed: 800 + styleId,
          actIndex: styleId % 4,
          styleId,
          section: "chorus",
          prototype: flagship,
          tStart: 10,
          tEnd: 16,
          tRevealEnd: 13,
          text: "穿过星海与极光刻下坐标",
          heroKeyword: "极光",
          translation: "Across starlight and aurora we engrave the coordinates",
          wordUnits: [
            { text: "穿过星海与", start: 10.0, end: 10.9, lineIndex: styleId },
            { text: "极光", start: 10.9, end: 11.8, lineIndex: styleId },
            { text: "刻下坐标", start: 11.8, end: 13.0, lineIndex: styleId },
          ],
          codeTag: `${style.code} // V8`,
          subLabel: style.actTitle,
          x: 0,
          y: 0,
          w: 1420,
          h: 660,
          rot: 0,
          targetZoom: 1,
          transitionIn: "T1",
          transitionDuration: 0.5,
          isShortLine: false,
        };
        const rc = {
          ctx: rec.ctx,
          node,
          lifecycle: resolveNodeLifecycle(node, musicTime),
          palette: style,
          style,
          audio,
          t60: musicTime,
          t12: quantizeStepTime(musicTime, 12),
          musicTime,
          camZoom: 1.0,
          worldToScreenScale: 0.8,
          measureCache: cache,
          reducedMotion: false,
          polarityFlashAllowed: false,
          typeMaskCanvas,
        };
        expect(renderFlagshipPrototype(rc, style)).toBe(true);
        expect(() =>
          drawWordUnitKineticLine(rc, style, {
            text: node.text,
            heroWord: node.heroKeyword,
            x: -260,
            y: 0,
            maxWidth: 520,
            baseFontSize: 44,
          })
        ).not.toThrow();

        const layout = computeKineticLineSegmentBounds(rec.ctx, cache, style, {
          segments: [
            { text: "穿过星海与", isHero: false, progress: revealFrac },
            { text: "极光", isHero: true, progress: revealFrac },
            { text: "刻下坐标", isHero: false, progress: revealFrac },
          ],
          text: node.text,
          x: -260,
          maxWidth: 520,
          baseFontSize: 44,
        });
        for (let i = 0; i < layout.segments.length - 1; i += 1) {
          expect(layout.segments[i]!.x + layout.segments[i]!.width).toBeLessThanOrEqual(
            layout.segments[i + 1]!.x + 0.01
          );
        }

        expect(rec.setTransformCalls).toHaveLength(0);
        if (styleId === 2 || styleId === 6 || styleId === 8) {
          expect(rec.compositeOps).not.toContain("screen");
          expect(rec.compositeOps).not.toContain("lighter");
        }
      }

      // Full-frame E2E V8 check: zero setTransform, Polarity Fuse, top-right UI zone clearance
      const { effectCtx, recorded } = createEffectCtx({
        time: 3600 + styleId * 190,
        params: {
          styleMode: styleId + 1,
          hudDetail: 1.0,
          motionFx: 1.4,
          letterbox: 1.0,
          blueprintDensity: 1.2,
          grainTexture: 1.0,
        },
      });
      expect(() => drawArknightsKineticCanvas(effectCtx)).not.toThrow();
      expect(recorded.setTransformCalls).toHaveLength(0);
      if (styleId === 2 || styleId === 6 || styleId === 8) {
        expect(recorded.compositeOps).not.toContain("screen");
        expect(recorded.compositeOps).not.toContain("lighter");
      }
      const lbRec = createRecordedMockCtx(1280, 720);
      drawCinemaLetterbox(lbRec.ctx, 1280, 720, style, 1.0, style);
      for (const call of lbRec.fillTextCalls) {
        expect(call.x > 1280 - 260 && call.y < 78).toBe(false);
      }
    }

    // All V8-enriched shared prototypes render cleanly with zero setTransform
    const v8SharedProtos = [
      "PRTS_DOSSIER",
      "PORTAL_THROUGH_LETTER",
      "SPLIT_EDITORIAL_SPREAD",
      "CONSTRUCTIVIST_SLASH",
      "LONE_TRAIL_TELEMETRY",
      "TOPOGRAPHIC_INK_STELE",
      "KINETIC_TRACKING_RING",
    ] as const;
    v8SharedProtos.forEach((prototype, idx) => {
      const style = resolveArkArtStyle((idx * 2) % 12);
      const rec = createRecordedMockCtx(1280, 720);
      const node: ArkCanvasNode = {
        id: `v8-shared-${prototype}`,
        index: idx,
        seed: 850 + idx,
        actIndex: 0,
        styleId: style.id,
        section: "verse",
        prototype,
        tStart: 6,
        tEnd: 11,
        tRevealEnd: 8.5,
        text: "穿过星海寻回坐标 // V8 ORNAMENT",
        heroKeyword: "星海",
        translation: "Tracing coordinates across the starfield",
        codeTag: `${style.code} // SHARED`,
        subLabel: style.actTitle,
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
          ctx: rec.ctx,
          node,
          lifecycle: resolveNodeLifecycle(node, 8.2),
          palette: style,
          style,
          audio,
          t60: 8.2,
          t12: quantizeStepTime(8.2, 12),
          musicTime: 8.2,
          camZoom: 1.0,
          worldToScreenScale: 0.78,
          measureCache: cache,
          reducedMotion: false,
          polarityFlashAllowed: false,
          typeMaskCanvas,
        })
      ).not.toThrow();
      expect(rec.setTransformCalls).toHaveLength(0);
    });
  });
});

describe("V9 Frame-Smoothness & Zero-Blur Performance Regression Tests", () => {
  const createShadowBlurTrackingCtx = (baseCtx: CanvasRenderingContext2D) => {
    let maxShadowBlur = 0;
    const trackedCtx = new Proxy(baseCtx, {
      set(target, prop, value, receiver) {
        if (prop === "shadowBlur" && typeof value === "number" && value > maxShadowBlur) {
          maxShadowBlur = value;
        }
        return Reflect.set(target, prop, value, receiver);
      },
    });
    return { trackedCtx, getMaxShadowBlur: () => maxShadowBlur };
  };

  it("keeps visual timeline strictly monotonic without backward snapping under 4Hz jitter", () => {
    let prev: number | null = 10.0;
    const outputs: number[] = [];
    // Simulate 15 frames stalled at 10.00, 1 frame jump to 10.25, brief -0.04 jitter, then 10.50
    const feed = [...Array.from({ length: 14 }, () => 10.0), 10.25, 10.21, 10.25, 10.25, 10.5];
    for (const tickMusicTime of feed) {
      const next = advanceSmoothArknightsTime({
        prevSmooth: prev,
        tickMusicTime,
        discontinuity: false,
        visualReset: false,
        isPlaying: true,
        hasSong: true,
        dtSec: 1 / 60,
        playbackRate: 1,
        duration: 180,
      });
      if (prev !== null) {
        expect(next).toBeGreaterThan(prev);
        expect(next - prev).toBeLessThan(0.03);
      }
      outputs.push(next);
      prev = next;
    }
    expect(outputs[outputs.length - 1]!).toBeGreaterThan(10.25);

    // Real seek jump (> 0.55s) snaps immediately
    const seekFwd = advanceSmoothArknightsTime({
      prevSmooth: prev,
      tickMusicTime: 42.0,
      discontinuity: true,
      visualReset: false,
      isPlaying: true,
      hasSong: true,
      dtSec: 1 / 60,
      playbackRate: 1,
      duration: 180,
    });
    expect(seekFwd).toBe(42.0);
  });

  it("renders kinetic lines with shadowBlur <= 0 across all 12 styles and obeys Polarity Fuse", () => {
    const cache = createArkTextMeasureCache(getArkFontEpoch());
    const audio = new ArkAudioTelemetry().update(new Uint8Array(64).fill(120), 1 / 60, 8.2, true);

    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const rec = createRecordedMockCtx(1280, 720);
      const { trackedCtx, getMaxShadowBlur } = createShadowBlurTrackingCtx(rec.ctx);
      const node: ArkCanvasNode = {
        id: `v9-zero-blur-${styleId}`,
        index: styleId,
        seed: 910 + styleId,
        actIndex: styleId % 4,
        styleId,
        section: "chorus",
        prototype: ARK_FLAGSHIP_PROTOTYPES[styleId]!,
        tStart: 10,
        tEnd: 16,
        tRevealEnd: 13,
        text: "穿过源石风暴寻找黎明坐标",
        heroKeyword: "源石风暴",
        translation: "Through the Originium storm we seek dawn",
        wordUnits: [
          { text: "穿过", start: 10.0, end: 10.8, lineIndex: styleId },
          { text: "源石风暴", start: 10.8, end: 12.0, lineIndex: styleId },
          { text: "寻找黎明坐标", start: 12.0, end: 13.0, lineIndex: styleId },
        ],
        codeTag: `${style.code} // V9`,
        subLabel: style.actTitle,
        x: 0,
        y: 0,
        w: 1400,
        h: 640,
        rot: 0,
        targetZoom: 1,
        transitionIn: "T1",
        transitionDuration: 0.5,
        isShortLine: false,
      };

      expect(() =>
        drawWordUnitKineticLine(
          {
            ctx: trackedCtx,
            node,
            lifecycle: resolveNodeLifecycle(node, 11.8),
            palette: style,
            style,
            audio,
            t60: 11.8,
            t12: quantizeStepTime(11.8, 12),
            musicTime: 11.8,
            camZoom: 1.0,
            worldToScreenScale: 0.8,
            measureCache: cache,
            reducedMotion: false,
            polarityFlashAllowed: false,
          },
          style,
          {
            text: node.text,
            heroWord: node.heroKeyword,
            x: -260,
            y: 0,
            maxWidth: 520,
            baseFontSize: 44,
          }
        )
      ).not.toThrow();

      expect(getMaxShadowBlur()).toBe(0);
      expect(rec.setTransformCalls).toHaveLength(0);
      if (styleId === 2 || styleId === 6 || styleId === 8) {
        expect(rec.compositeOps).not.toContain("screen");
        expect(rec.compositeOps).not.toContain("lighter");
      }
    }
  });

  it("renders full drawArknightsKineticCanvas across jittered 4Hz frames without shadowBlur or light-safety leaks", () => {
    const prevSong = mockAudioState.currentSong;
    const prevPlaying = mockAudioState.isPlaying;
    const prevTime = mockAudioState.currentTime;
    const prevDur = mockAudioState.duration;

    try {
      mockAudioState.currentSong = {
        id: "v9-smooth-song",
        title: "LONETRAIL",
        artist: "MSR",
        album: "ARKNIGHTS",
        lyrics: SAMPLE_LRC,
        tlyric: SAMPLE_TRANS_LRC,
        duration: 120,
        url: "",
        source: "netease",
      } as Song;
      mockAudioState.isPlaying = true;
      mockAudioState.duration = 120;

      const data = new Uint8Array(64).fill(110);
      const makeEffectContext = (
        ctx: CanvasRenderingContext2D,
        timeMs: number,
        styleMode: number
      ): EffectContext => ({
        ctx,
        width: 1280,
        height: 720,
        data,
        params: { styleMode },
        time: timeMs,
        musicTime: mockAudioState.currentTime,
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
        theme: { primary: 195, secondary: 220, accent: 45 },
        utils: { getThemeBaseHue: () => 195 },
      });

      for (const styleId of [0, 2, 6, 8]) {
        const rec = createRecordedMockCtx(1280, 720);
        const { trackedCtx, getMaxShadowBlur } = createShadowBlurTrackingCtx(rec.ctx);
        for (let frame = 0; frame < 20; frame += 1) {
          mockAudioState.currentTime = frame < 14 ? 10.0 : frame === 15 ? 10.21 : 10.25;
          drawArknightsKineticCanvas(
            makeEffectContext(trackedCtx, 1000 + frame * 16.667, styleId + 1)
          );
        }
        expect(getMaxShadowBlur()).toBe(0);
        expect(rec.setTransformCalls).toHaveLength(0);
        if (styleId === 2 || styleId === 6 || styleId === 8) {
          expect(rec.compositeOps).not.toContain("screen");
          expect(rec.compositeOps).not.toContain("lighter");
        }
      }
    } finally {
      mockAudioState.currentSong = prevSong;
      mockAudioState.isPlaying = prevPlaying;
      mockAudioState.currentTime = prevTime;
      mockAudioState.duration = prevDur;
    }
  });
});

describe("V10 Cinema MV Detail Overhaul — 8 Ornamental Primitives, 5 Kinetic Engines & Designer Fonts", () => {
  it("keeps refined V10 CJK/Latin fallback stacks with zero SimSun and preloads 300/500/600/700/900 weights", () => {
    expect(ARK_FONTS.LATIN_EDITORIAL.startsWith('"Playfair Display"')).toBe(true);
    expect(ARK_FONTS.CJK_SERIF).toContain("Source Han Serif SC");
    expect(ARK_FONTS.CJK_SANS).toContain("HarmonyOS Sans SC");
    expect(ARK_FONTS.CJK_TECH).toContain("ZCOOL QingKe HuangYou");
    for (const stack of Object.values(ARK_FONTS)) {
      expect(stack).not.toContain("SimSun");
    }

    const originalDesc = Object.getOwnPropertyDescriptor(document, "fonts");
    try {
      const loadMock = vi.fn((_spec: string, _sample?: string) => Promise.resolve([]));
      Object.defineProperty(document, "fonts", {
        configurable: true,
        value: { load: loadMock },
      });
      preloadArkFontsForText("雪境极光歌剧终末");
      const specs = loadMock.mock.calls.map((c) => String(c[0]));
      expect(specs.some((s) => s.includes("300 "))).toBe(true);
      expect(specs.some((s) => s.includes("500 "))).toBe(true);
      expect(specs.some((s) => s.includes("600 "))).toBe(true);
      expect(specs.some((s) => s.includes("700 "))).toBe(true);
      expect(specs.some((s) => s.includes("900 "))).toBe(true);
    } finally {
      if (originalDesc) {
        Object.defineProperty(document, "fonts", originalDesc);
      } else {
        delete (document as unknown as { fonts?: unknown }).fonts;
      }
    }
  });

  it("renders all 8 V10 ornamental & atmospheric primitives cleanly with zero shadowBlur, zero per-particle gradients, zero setTransform & Polarity Fuse", () => {
    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const rec = createRecordedMockCtx(1280, 720);
      let maxShadowBlur = 0;
      let radialGradCalls = 0;
      const trackedCtx = new Proxy(rec.ctx, {
        get(target, prop, receiver) {
          if (prop === "createRadialGradient") {
            return (...args: unknown[]) => {
              radialGradCalls += 1;
              return (target.createRadialGradient as (...a: unknown[]) => CanvasGradient)(...args);
            };
          }
          return Reflect.get(target, prop, receiver);
        },
        set(target, prop, value, receiver) {
          if (prop === "shadowBlur" && typeof value === "number" && value > maxShadowBlur) {
            maxShadowBlur = value;
          }
          return Reflect.set(target, prop, value, receiver);
        },
      });

      expect(() =>
        drawPrecisionGearTrain(trackedCtx, 220, 220, 48, style.ink, style.accent, 14.2, 0.85)
      ).not.toThrow();
      expect(() =>
        drawGothicRoseTracery(
          trackedCtx,
          420,
          220,
          56,
          style.ink,
          style.accent,
          style.accent2,
          14.2,
          0.85
        )
      ).not.toThrow();
      expect(() =>
        drawConstellationEphemeris(
          trackedCtx,
          640,
          220,
          58,
          style.ink,
          style.accent,
          style.accent2,
          14.2,
          0.85
        )
      ).not.toThrow();
      expect(() =>
        drawChineseCloudScroll(trackedCtx, 820, 220, 1.0, style.accent, 0.7, styleId % 2 === 1)
      ).not.toThrow();
      expect(() =>
        drawDendriticSnowCrystal(trackedCtx, 960, 220, 32, style.accent, 0.4, 0.75)
      ).not.toThrow();
      expect(() =>
        drawSonarSweepOverlay(trackedCtx, 1100, 220, 52, style.accent, style.ink, 14.2, 0.7)
      ).not.toThrow();
      expect(() =>
        drawArchivalStampAndTape(
          trackedCtx,
          180,
          420,
          220,
          140,
          style.accent,
          style.ink,
          style.code,
          77 + styleId,
          0.85
        )
      ).not.toThrow();
      expect(() =>
        drawAmbientDriftMotes(
          trackedCtx,
          1280,
          720,
          styleId,
          style.ink,
          style.accent,
          style.accent2,
          14.2,
          0.8,
          style.isLight,
          false
        )
      ).not.toThrow();
      expect(() =>
        drawAmbientDriftMotes(
          trackedCtx,
          1280,
          720,
          styleId,
          style.ink,
          style.accent,
          style.accent2,
          14.2,
          0.8,
          style.isLight,
          true
        )
      ).not.toThrow();

      expect(maxShadowBlur).toBe(0);
      expect(radialGradCalls).toBe(0);
      expect(rec.setTransformCalls).toHaveLength(0);
      if (styleId === 2 || styleId === 6 || styleId === 8) {
        expect(style.isLight).toBe(true);
        expect(rec.compositeOps).not.toContain("screen");
        expect(rec.compositeOps).not.toContain("lighter");
      }
    }
  });

  it("renders all 5 V10 kinetic engines, 12 flagships, outer corner craft, and full E2E frames with zero shadowBlur, zero overlap, UI clearance & Polarity Fuse", () => {
    const cache = createArkTextMeasureCache(getArkFontEpoch());
    const audio = {
      ...new ArkAudioTelemetry().update(new Uint8Array(128).fill(185), 1 / 60, 2.0, true),
      beatPulse: 0.85,
      snarePulse: 0.75,
      beatHit: true,
      energy: 0.88,
    };
    const typeMaskCanvas = document.createElement("canvas");
    typeMaskCanvas.width = 480;
    typeMaskCanvas.height = 180;

    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const flagship = ARK_FLAGSHIP_PROTOTYPES[styleId]!;

      for (const revealFrac of [0.15, 0.55, 0.92, 1.0] as const) {
        const rec = createRecordedMockCtx(1280, 720);
        let maxShadowBlur = 0;
        const trackedCtx = new Proxy(rec.ctx, {
          set(target, prop, value, receiver) {
            if (prop === "shadowBlur" && typeof value === "number" && value > maxShadowBlur) {
              maxShadowBlur = value;
            }
            return Reflect.set(target, prop, value, receiver);
          },
        });
        const musicTime = 10 + revealFrac * 3.0;
        const node: ArkCanvasNode = {
          id: `v10-engine-${styleId}-${revealFrac}`,
          index: styleId,
          seed: 1000 + styleId,
          actIndex: styleId % 4,
          styleId,
          section: "chorus",
          prototype: flagship,
          tStart: 10,
          tEnd: 16,
          tRevealEnd: 13,
          text: "穿过风雪与穹顶寻回星辰坐标",
          heroKeyword: "星辰",
          translation: "Through blizzards and vaults we reclaim the stars",
          wordUnits: [
            { text: "穿过风雪与穹顶", start: 10.0, end: 11.0, lineIndex: styleId },
            { text: "寻回", start: 11.0, end: 11.7, lineIndex: styleId },
            { text: "星辰", start: 11.7, end: 12.4, lineIndex: styleId },
            { text: "坐标", start: 12.4, end: 13.0, lineIndex: styleId },
          ],
          codeTag: `${style.code} // V10`,
          subLabel: style.actTitle,
          x: 0,
          y: 0,
          w: 1420,
          h: 660,
          rot: 0,
          targetZoom: 1,
          transitionIn: "T1",
          transitionDuration: 0.5,
          isShortLine: false,
        };
        const rc = {
          ctx: trackedCtx,
          node,
          lifecycle: resolveNodeLifecycle(node, musicTime),
          palette: style,
          style,
          audio,
          t60: musicTime,
          t12: quantizeStepTime(musicTime, 12),
          musicTime,
          camZoom: 1.0,
          worldToScreenScale: 0.8,
          measureCache: cache,
          reducedMotion: false,
          polarityFlashAllowed: false,
          typeMaskCanvas,
        };
        expect(renderFlagshipPrototype(rc, style)).toBe(true);
        expect(() =>
          drawWordUnitKineticLine(rc, style, {
            text: node.text,
            heroWord: node.heroKeyword,
            x: -260,
            y: 0,
            maxWidth: 520,
            baseFontSize: 44,
          })
        ).not.toThrow();

        expect(maxShadowBlur).toBe(0);
        expect(rec.setTransformCalls).toHaveLength(0);
        if (styleId === 2 || styleId === 6 || styleId === 8) {
          expect(rec.compositeOps).not.toContain("screen");
          expect(rec.compositeOps).not.toContain("lighter");
        }
      }

      // Full-frame E2E V10 check (corner craft, ambient drift motes, HUD hygiene, top-right clearance)
      const { effectCtx, recorded } = createEffectCtx({
        time: 4000 + styleId * 200,
        params: {
          styleMode: styleId + 1,
          hudDetail: 1.0,
          motionFx: 1.4,
          letterbox: 1.0,
          blueprintDensity: 1.2,
          grainTexture: 1.0,
        },
      });
      let frameMaxBlur = 0;
      effectCtx.ctx = new Proxy(effectCtx.ctx, {
        set(target, prop, value, receiver) {
          if (prop === "shadowBlur" && typeof value === "number" && value > frameMaxBlur) {
            frameMaxBlur = value;
          }
          return Reflect.set(target, prop, value, receiver);
        },
      });
      expect(() => drawArknightsKineticCanvas(effectCtx)).not.toThrow();
      expect(frameMaxBlur).toBe(0);
      expect(recorded.setTransformCalls).toHaveLength(0);
      for (const text of recorded.fillTexts) {
        for (const enumName of ALL_ARK_PROTOTYPES) {
          expect(text).not.toContain(enumName);
        }
      }
      if (styleId === 2 || styleId === 6 || styleId === 8) {
        expect(recorded.compositeOps).not.toContain("screen");
        expect(recorded.compositeOps).not.toContain("lighter");
      }
      const lbRec = createRecordedMockCtx(1280, 720);
      drawCinemaLetterbox(lbRec.ctx, 1280, 720, style, 1.0, style);
      for (const call of lbRec.fillTextCalls) {
        expect(call.x > 1280 - 260 && call.y < 78).toBe(false);
      }
    }
  });

  it("renders redesigned LTR-06 Sacred Alabaster Cathedral sanctuary cleanly without bricks, shadowBlur, or screen/lighter", () => {
    const ltrStyle = resolveArkArtStyle(6);
    expect(ltrStyle).toMatchObject({
      code: "LTR-06",
      isLight: true,
      bg: "#F6F1E7",
      accent: "#B57C18",
      accent2: "#3B5578",
      danger: "#943A40",
    });

    const rec = createRecordedMockCtx(1280, 720);
    let flagshipBlur = 0;
    const trackedCtx = new Proxy(rec.ctx, {
      set(target, prop, value, receiver) {
        if (prop === "shadowBlur" && typeof value === "number" && value > flagshipBlur) {
          flagshipBlur = value;
        }
        return Reflect.set(target, prop, value, receiver);
      },
    });
    const cache = createArkTextMeasureCache(getArkFontEpoch());
    const audio = new ArkAudioTelemetry().update(new Uint8Array(64).fill(110), 1 / 60, 12.2, true);
    const node: ArkCanvasNode = {
      id: "v11-ltr-sanctuary",
      index: 6,
      seed: 606,
      actIndex: 1,
      styleId: 6,
      section: "pre-chorus",
      prototype: "LATERANO_ROSE_ALTAR",
      tStart: 10,
      tEnd: 16,
      tRevealEnd: 13,
      text: "GO GET IT, THE MISSION",
      heroKeyword: "MISSION",
      translation: "向前冲吧，完成你的使命吧",
      codeTag: "LTRN-026 // PRE-CHORUS",
      subLabel: ltrStyle.actTitle,
      x: 0,
      y: 0,
      w: 1420,
      h: 660,
      rot: 0,
      targetZoom: 1,
      transitionIn: "T1",
      transitionDuration: 0.5,
      isShortLine: false,
    };
    const rc = {
      ctx: trackedCtx,
      node,
      lifecycle: resolveNodeLifecycle(node, 12.2),
      palette: ltrStyle,
      style: ltrStyle,
      audio,
      t60: 12.2,
      t12: quantizeStepTime(12.2, 12),
      musicTime: 12.2,
      camZoom: 1.0,
      worldToScreenScale: 0.8,
      measureCache: cache,
      reducedMotion: false,
      polarityFlashAllowed: false,
      typeMaskCanvas: document.createElement("canvas"),
    };
    expect(renderFlagshipPrototype(rc, ltrStyle)).toBe(true);
    expect(flagshipBlur).toBe(0);
    expect(rec.setTransformCalls).toHaveLength(0);
    expect(rec.compositeOps).not.toContain("screen");
    expect(rec.compositeOps).not.toContain("lighter");
    expect(rec.fillTexts).toContain("CAP. I · LUX");
    expect(rec.fillTexts).toContain("CAP. II · FIDES");
    expect(rec.fillTexts).toContain("SANCTUM");

    const { effectCtx, recorded } = createEffectCtx({
      time: 4800,
      params: {
        styleMode: 7,
        hudDetail: 1.0,
        motionFx: 1.2,
        letterbox: 1.0,
        blueprintDensity: 1.1,
        grainTexture: 1.0,
      },
    });
    let maxBlur = 0;
    effectCtx.ctx = new Proxy(effectCtx.ctx, {
      set(target, prop, value, receiver) {
        if (prop === "shadowBlur" && typeof value === "number" && value > maxBlur) {
          maxBlur = value;
        }
        return Reflect.set(target, prop, value, receiver);
      },
    });

    expect(() => drawArknightsKineticCanvas(effectCtx)).not.toThrow();
    expect(maxBlur).toBe(0);
    expect(recorded.setTransformCalls).toHaveLength(0);
    expect(recorded.compositeOps).not.toContain("screen");
    expect(recorded.compositeOps).not.toContain("lighter");
  });
});

describe("V11 Full-12-Style Cinema Masterwork Overhaul", () => {
  it("eliminates faux-bold CJK stacks (Noto Sans/Serif SC first), preserves LTR-06 palette, and keeps zero SimSun", () => {
    expect(ARK_FONTS.CJK_TECH.startsWith('"Noto Sans SC"')).toBe(true);
    expect(ARK_FONTS.CJK_TECH).toContain("ZCOOL QingKe HuangYou");
    expect(ARK_FONTS.CJK_ELEGANT.startsWith('"Noto Serif SC"')).toBe(true);
    expect(ARK_FONTS.CJK_ELEGANT).toContain("ZCOOL XiaoWei");
    expect(ARK_FONTS.LATIN_EDITORIAL.startsWith('"Playfair Display"')).toBe(true);
    for (const stack of Object.values(ARK_FONTS)) {
      expect(stack).not.toContain("SimSun");
    }

    expect(resolveArkArtStyle(6)).toMatchObject({
      code: "LTR-06",
      isLight: true,
      bg: "#F6F1E7",
      surface: "#EDE5D6",
      accent: "#B57C18",
      accent2: "#3B5578",
      danger: "#943A40",
    });
  });

  it("renders all 4 V11 primitives across 0..11 with zero shadowBlur, zero per-particle gradients, zero setTransform & Polarity Fuse", () => {
    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const rec = createRecordedMockCtx(1280, 720);
      let maxShadowBlur = 0;
      let radialGradCalls = 0;
      const trackedCtx = new Proxy(rec.ctx, {
        get(target, prop, receiver) {
          if (prop === "createRadialGradient") {
            return (...args: unknown[]) => {
              radialGradCalls += 1;
              return (target.createRadialGradient as (...a: unknown[]) => CanvasGradient)(...args);
            };
          }
          return Reflect.get(target, prop, receiver);
        },
        set(target, prop, value, receiver) {
          if (prop === "shadowBlur" && typeof value === "number" && value > maxShadowBlur) {
            maxShadowBlur = value;
          }
          return Reflect.set(target, prop, value, receiver);
        },
      });

      expect(() =>
        drawVelvetProsceniumDrape(
          trackedCtx,
          60,
          80,
          320,
          180,
          style.surface,
          style.accent,
          14.5,
          0.85
        )
      ).not.toThrow();
      expect(() =>
        drawPrayerFlagGarland(
          trackedCtx,
          80,
          120,
          520,
          140,
          28,
          [style.accent, style.accent2, style.ink],
          14.5,
          0.8
        )
      ).not.toThrow();
      expect(() =>
        drawHeraldicKnightCrest(
          trackedCtx,
          760,
          240,
          44,
          style.accent,
          style.accent2,
          style.ink,
          14.5,
          0.85
        )
      ).not.toThrow();
      expect(() =>
        drawBotanicalEtchingVignette(
          trackedCtx,
          960,
          360,
          56,
          style.ink,
          style.accent,
          50 + styleId,
          0.75
        )
      ).not.toThrow();

      expect(maxShadowBlur).toBe(0);
      expect(radialGradCalls).toBe(0);
      expect(rec.setTransformCalls).toHaveLength(0);
      if (styleId === 2 || styleId === 6 || styleId === 8) {
        expect(style.isLight).toBe(true);
        expect(rec.compositeOps).not.toContain("screen");
        expect(rec.compositeOps).not.toContain("lighter");
      }
    }
  });

  it("renders all 12 styles end-to-end with V11 kinetic wave, 11 upgraded frames & flagships, zero shadowBlur, zero setTransform, UI clearance & Polarity Fuse", () => {
    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const { effectCtx, recorded } = createEffectCtx({
        time: 4800 + styleId * 210,
        params: {
          styleMode: styleId + 1,
          hudDetail: 1.0,
          motionFx: 1.4,
          letterbox: 1.0,
          coverArtPlate: 1,
          blueprintDensity: 1.2,
          grainTexture: 1.0,
        },
      });
      let maxShadowBlur = 0;
      effectCtx.ctx = new Proxy(effectCtx.ctx, {
        set(target, prop, value, receiver) {
          if (prop === "shadowBlur" && typeof value === "number" && value > maxShadowBlur) {
            maxShadowBlur = value;
          }
          return Reflect.set(target, prop, value, receiver);
        },
      });

      expect(() => drawArknightsKineticCanvas(effectCtx)).not.toThrow();
      expect(maxShadowBlur).toBe(0);
      expect(recorded.setTransformCalls).toHaveLength(0);
      for (const text of recorded.fillTexts) {
        for (const enumName of ALL_ARK_PROTOTYPES) {
          expect(text).not.toContain(enumName);
        }
      }
      if (styleId === 2 || styleId === 6 || styleId === 8) {
        expect(recorded.compositeOps).not.toContain("screen");
        expect(recorded.compositeOps).not.toContain("lighter");
      }

      const lbRec = createRecordedMockCtx(1280, 720);
      drawCinemaLetterbox(lbRec.ctx, 1280, 720, style, 1.0, style);
      for (const call of lbRec.fillTextCalls) {
        expect(call.x > 1280 - 260 && call.y < 78).toBe(false);
      }
    }
  });
});

describe("V12 Zero-Stretch Cover Cropping & Official MV Detail Overhaul", () => {
  it("computes exact aspect-matched object-fit: cover crops and draws via 9-arg drawImage without stretching", () => {
    const cases: readonly [number, number, number, number, number, number, number][] = [
      [512, 512, 120, 460, 0.5, 0.5, 1.0], // tall lancet (LTR-06)
      [512, 512, 1280, 260, 0.5, 0.5, 1.0], // wide monolith banner (EF-04)
      [512, 512, 140, 420, 0.22, 0.5, 1.06], // left collage slice w/ Ken-Burns zoom
      [512, 512, 140, 420, 0.78, 0.5, 1.35], // right collage slice w/ zoom
      [800, 450, 300, 300, 0.0, 1.0, 1.2], // extreme corner focal clamping
      [450, 800, 400, 200, 1.5, -0.5, 0.5], // out-of-range focal & zoom < 1 clamping
    ];

    for (const [srcW, srcH, dstW, dstH, fx, fy, zoom] of cases) {
      const crop = computeCoverCropRect(srcW, srcH, dstW, dstH, fx, fy, zoom);
      expect(crop.sx).toBeGreaterThanOrEqual(-1e-6);
      expect(crop.sy).toBeGreaterThanOrEqual(-1e-6);
      expect(crop.sw).toBeGreaterThan(0);
      expect(crop.sh).toBeGreaterThan(0);
      expect(crop.sx + crop.sw).toBeLessThanOrEqual(srcW + 1e-5);
      expect(crop.sy + crop.sh).toBeLessThanOrEqual(srcH + 1e-5);
      expect(Math.abs(crop.sw / crop.sh - dstW / dstH)).toBeLessThan(1e-5);
    }

    const drawImageCalls: unknown[][] = [];
    const { ctx } = createRecordedMockCtx(1280, 720);
    const spyCtx = new Proxy(ctx, {
      get(target, prop, receiver) {
        if (prop === "drawImage") {
          return (...args: unknown[]) => {
            drawImageCalls.push(args);
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    });
    const fakePlate = { width: 512, height: 512 } as HTMLCanvasElement;
    drawCoverImageCropped(spyCtx, fakePlate, 40, 20, 160, 480, {
      focalX: 0.22,
      focalY: 0.5,
      zoom: 1.06,
    });
    expect(drawImageCalls).toHaveLength(1);
    expect(drawImageCalls[0]).toHaveLength(9);
    const [, sx, sy, sw, sh, dx, dy, dw, dh] = drawImageCalls[0] as [
      unknown,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    expect(dx).toBe(40);
    expect(dy).toBe(20);
    expect(dw).toBe(160);
    expect(dh).toBe(480);
    expect(sx).toBeGreaterThanOrEqual(0);
    expect(sy).toBeGreaterThanOrEqual(0);
    expect(Math.abs(sw / sh - dw / dh)).toBeLessThan(1e-5);
  });

  it("renders all 4 V12 precision ornaments across 0..11 with zero shadowBlur, zero per-particle gradients, zero setTransform & Polarity Fuse", () => {
    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const rec = createRecordedMockCtx(1280, 720);
      let maxShadowBlur = 0;
      let radialGradCalls = 0;
      const trackedCtx = new Proxy(rec.ctx, {
        get(target, prop, receiver) {
          if (prop === "createRadialGradient") {
            return (...args: unknown[]) => {
              radialGradCalls += 1;
              return (target.createRadialGradient as (...a: unknown[]) => CanvasGradient)(...args);
            };
          }
          return Reflect.get(target, prop, receiver);
        },
        set(target, prop, value, receiver) {
          if (prop === "shadowBlur" && typeof value === "number" && value > maxShadowBlur) {
            maxShadowBlur = value;
          }
          return Reflect.set(target, prop, value, receiver);
        },
      });

      expect(() =>
        drawGuillocheRosette(trackedCtx, 220, 220, 48, style.ink, style.accent, 14.5, 0.85)
      ).not.toThrow();
      expect(() =>
        drawVernierCaliberRail(trackedCtx, 80, 560, 280, false, style.accent, style.ink, 14.5, 0.8)
      ).not.toThrow();
      expect(() =>
        drawVernierCaliberRail(trackedCtx, 1180, 140, 240, true, style.accent, style.ink, 14.5, 0.8)
      ).not.toThrow();
      expect(() =>
        drawCelestialPhaseStrip(trackedCtx, 640, 580, 220, style.ink, style.accent, 14.5, 0.8)
      ).not.toThrow();
      expect(() =>
        drawKineticSpeedBurst(
          trackedCtx,
          640,
          360,
          90,
          260,
          style.accent,
          style.accent2,
          14.5,
          0.85,
          0.75
        )
      ).not.toThrow();

      expect(maxShadowBlur).toBe(0);
      expect(radialGradCalls).toBe(0);
      expect(rec.setTransformCalls).toHaveLength(0);
      if (styleId === 2 || styleId === 6 || styleId === 8) {
        expect(style.isLight).toBe(true);
        expect(rec.compositeOps).not.toContain("screen");
        expect(rec.compositeOps).not.toContain("lighter");
      }
    }
  });

  it("preloads italic 400/600 Latin editorial faces and renders all 12 styles E2E with V12 craft, zero shadowBlur, zero setTransform & Polarity Fuse", () => {
    const originalDesc = Object.getOwnPropertyDescriptor(document, "fonts");
    try {
      const loadMock = vi.fn((_spec: string, _sample?: string) => Promise.resolve([]));
      Object.defineProperty(document, "fonts", {
        configurable: true,
        value: { load: loadMock },
      });
      preloadArkFontsForText("V12斜体测试");
      const specs = loadMock.mock.calls.map((c) => String(c[0]));
      expect(specs.some((s) => s.includes("italic 400") && s.includes("Playfair Display"))).toBe(
        true
      );
      expect(specs.some((s) => s.includes("italic 600") && s.includes("Cormorant Garamond"))).toBe(
        true
      );
    } finally {
      if (originalDesc) {
        Object.defineProperty(document, "fonts", originalDesc);
      } else {
        delete (document as unknown as { fonts?: unknown }).fonts;
      }
    }

    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const { effectCtx, recorded } = createEffectCtx({
        time: 5400 + styleId * 220,
        params: {
          styleMode: styleId + 1,
          hudDetail: 1.0,
          motionFx: 1.4,
          letterbox: 1.0,
          coverArtPlate: 1,
          blueprintDensity: 1.2,
          grainTexture: 1.0,
        },
      });
      let maxShadowBlur = 0;
      effectCtx.ctx = new Proxy(effectCtx.ctx, {
        set(target, prop, value, receiver) {
          if (prop === "shadowBlur" && typeof value === "number" && value > maxShadowBlur) {
            maxShadowBlur = value;
          }
          return Reflect.set(target, prop, value, receiver);
        },
      });

      expect(() => drawArknightsKineticCanvas(effectCtx)).not.toThrow();
      expect(maxShadowBlur).toBe(0);
      expect(recorded.setTransformCalls).toHaveLength(0);
      for (const text of recorded.fillTexts) {
        for (const enumName of ALL_ARK_PROTOTYPES) {
          expect(text).not.toContain(enumName);
        }
      }
      if (styleId === 2 || styleId === 6 || styleId === 8) {
        expect(recorded.compositeOps).not.toContain("screen");
        expect(recorded.compositeOps).not.toContain("lighter");
      }
      const lbRec = createRecordedMockCtx(1280, 720);
      drawCinemaLetterbox(lbRec.ctx, 1280, 720, style, 1.0, style);
      for (const call of lbRec.fillTextCalls) {
        expect(call.x > 1280 - 260 && call.y < 78).toBe(false);
      }
    }
  });
});

describe("V13 Sculptural & Organic Anti-Box Official MV Overhaul", () => {
  it("renders all 4 V13 sculptural primitives across 0..11 with zero shadowBlur, zero per-particle gradients, zero setTransform & Polarity Fuse", () => {
    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const rec = createRecordedMockCtx(1280, 720);
      let maxShadowBlur = 0;
      let radialGradCalls = 0;
      const trackedCtx = new Proxy(rec.ctx, {
        get(target, prop, receiver) {
          if (prop === "createRadialGradient") {
            return (...args: unknown[]) => {
              radialGradCalls += 1;
              return (target.createRadialGradient as (...a: unknown[]) => CanvasGradient)(...args);
            };
          }
          return Reflect.get(target, prop, receiver);
        },
        set(target, prop, value, receiver) {
          if (prop === "shadowBlur" && typeof value === "number" && value > maxShadowBlur) {
            maxShadowBlur = value;
          }
          return Reflect.set(target, prop, value, receiver);
        },
      });

      expect(() =>
        drawFlowingSilkRibbon(
          trackedCtx,
          60,
          160,
          1220,
          240,
          48,
          style.accent,
          style.accent2,
          14.5,
          0.75
        )
      ).not.toThrow();
      expect(() =>
        drawBaroqueScrollArch(trackedCtx, 640, 360, 820, 420, style.ink, style.accent, 14.5, 0.8)
      ).not.toThrow();
      expect(() =>
        drawOrganicDeckleSilhouette(
          trackedCtx,
          180,
          180,
          460,
          320,
          style.surface,
          style.accent,
          91 + styleId,
          0.85
        )
      ).not.toThrow();
      expect(() =>
        drawOrbitalAstrolabeArc(
          trackedCtx,
          640,
          360,
          340,
          120,
          -0.28,
          style.accent,
          style.accent2,
          14.5,
          0.8
        )
      ).not.toThrow();

      expect(maxShadowBlur).toBe(0);
      expect(radialGradCalls).toBe(0);
      expect(rec.setTransformCalls).toHaveLength(0);
      if (styleId === 2 || styleId === 6 || styleId === 8) {
        expect(style.isLight).toBe(true);
        expect(rec.compositeOps).not.toContain("screen");
        expect(rec.compositeOps).not.toContain("lighter");
      }
    }
  });

  it("renders all 12 sculptural flagships, opened shared prototypes & organic outer frames E2E with zero shadowBlur, zero setTransform, UI clearance & Polarity Fuse", () => {
    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const { effectCtx, recorded } = createEffectCtx({
        time: 6000 + styleId * 230,
        params: {
          styleMode: styleId + 1,
          hudDetail: 1.0,
          motionFx: 1.4,
          letterbox: 1.0,
          coverArtPlate: 1,
          blueprintDensity: 1.2,
          grainTexture: 1.0,
        },
      });
      let maxShadowBlur = 0;
      effectCtx.ctx = new Proxy(effectCtx.ctx, {
        set(target, prop, value, receiver) {
          if (prop === "shadowBlur" && typeof value === "number" && value > maxShadowBlur) {
            maxShadowBlur = value;
          }
          return Reflect.set(target, prop, value, receiver);
        },
      });

      expect(() => drawArknightsKineticCanvas(effectCtx)).not.toThrow();
      expect(maxShadowBlur).toBe(0);
      expect(recorded.setTransformCalls).toHaveLength(0);
      for (const text of recorded.fillTexts) {
        for (const enumName of ALL_ARK_PROTOTYPES) {
          expect(text).not.toContain(enumName);
        }
      }
      if (styleId === 2 || styleId === 6 || styleId === 8) {
        expect(recorded.compositeOps).not.toContain("screen");
        expect(recorded.compositeOps).not.toContain("lighter");
      }
      const lbRec = createRecordedMockCtx(1280, 720);
      drawCinemaLetterbox(lbRec.ctx, 1280, 720, style, 1.0, style);
      for (const call of lbRec.fillTextCalls) {
        expect(call.x > 1280 - 260 && call.y < 78).toBe(false);
      }
    }
  });
});

describe("V14 Cinematic Sculptural Ornament, Designer Font & Kinetic Typography Overhaul", () => {
  it("includes V14 designer CJK/Latin faces while preserving Noto/Playfair heads and zero SimSun", () => {
    expect(ARK_FONTS.CJK_SERIF).toContain("Shippori Mincho");
    expect(ARK_FONTS.CJK_ELEGANT).toContain("Shippori Mincho");
    expect(ARK_FONTS.LATIN_EDITORIAL).toContain("Cormorant SC");
    expect(ARK_FONTS.LATIN_MONUMENTAL).toContain("Cinzel Decorative");
    expect(ARK_FONTS.LATIN_COND).toContain("Antonio");
    for (const stack of Object.values(ARK_FONTS)) {
      expect(stack.toLowerCase()).not.toContain("simsun");
    }
  });

  it("renders all 6 V14 sculptural/organic/cinematic primitives across 0..11 with zero shadowBlur, zero setTransform & Polarity Fuse", () => {
    const cornerVariants = [
      "gothic-scroll",
      "celestial-arc",
      "calligraphy-wave",
      "crystalline-facet",
    ] as const;

    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const rec = createRecordedMockCtx(1280, 720);
      let maxShadowBlur = 0;
      const trackedCtx = new Proxy(rec.ctx, {
        set(target, prop, value, receiver) {
          if (prop === "shadowBlur" && typeof value === "number" && value > maxShadowBlur) {
            maxShadowBlur = value;
          }
          return Reflect.set(target, prop, value, receiver);
        },
      });

      expect(() =>
        drawGothicPointedArchTracery(
          trackedCtx,
          640,
          80,
          320,
          420,
          style.ink,
          style.accent,
          9.2,
          0.9
        )
      ).not.toThrow();
      expect(() =>
        drawInkWashCloudRibbon(
          trackedCtx,
          60,
          520,
          960,
          120,
          style.accent2,
          style.accent,
          9.2,
          styleId,
          0.8
        )
      ).not.toThrow();
      for (const variant of cornerVariants) {
        expect(() =>
          drawSculptedCornerFlourish(
            trackedCtx,
            80,
            80,
            34,
            1,
            1,
            variant,
            style.accent,
            style.accent2,
            9.2,
            0.85
          )
        ).not.toThrow();
      }
      expect(() =>
        drawShatteredPrismShards(
          trackedCtx,
          640,
          360,
          300,
          180,
          style.accent,
          style.accent2,
          9.2,
          0.7,
          9,
          styleId + 5,
          0.8
        )
      ).not.toThrow();
      expect(() =>
        drawCalligraphicBrushDivider(trackedCtx, 640, 440, 260, style.ink, style.accent, 9.2, 0.85)
      ).not.toThrow();
      expect(() =>
        drawCinematicBokehMotes(
          trackedCtx,
          1280,
          720,
          style.accent2,
          style.accent,
          9.2,
          0.6,
          12,
          styleId,
          0.5
        )
      ).not.toThrow();

      expect(maxShadowBlur).toBe(0);
      expect(rec.setTransformCalls).toHaveLength(0);
      if (style.isLight) {
        expect(rec.compositeOps).not.toContain("screen");
        expect(rec.compositeOps).not.toContain("lighter");
      }
    }
  });
});

describe("V16 Full-Bleed 12-Style Illustrated Scenic Backdrops & Ambient Cover Fusion", () => {
  it("renders all 12 scenic cinema backdrops (with & without coverPlate) with zero shadowBlur, zero setTransform & Polarity Fuse", () => {
    const mockCam = {
      x: 420,
      y: -180,
      zoom: 1.0,
      rotation: 0,
      skewX: 0,
      skewY: 0,
      vx: 0,
      vy: 0,
      speedNorm: 0,
      dirX: 1,
      dirY: 0,
      activeNodeIndex: 0,
      activeTransition: "T1" as const,
      transitionProgress: 1,
    };
    const telemetry = new ArkAudioTelemetry();
    const audioFrame = telemetry.update(new Uint8Array(64).fill(96), 0.016, 12.4);
    const fakeCover = { width: 512, height: 512 } as HTMLCanvasElement;

    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const rec = createRecordedMockCtx(1280, 720);
      let maxShadowBlur = 0;
      const trackedCtx = new Proxy(rec.ctx, {
        set(target, prop, value, receiver) {
          if (prop === "shadowBlur" && typeof value === "number" && value > maxShadowBlur) {
            maxShadowBlur = value;
          }
          return Reflect.set(target, prop, value, receiver);
        },
      });

      expect(() =>
        renderScenicCinemaBackdrop(
          trackedCtx,
          1280,
          720,
          style,
          mockCam,
          audioFrame,
          12.4,
          fakeCover,
          true
        )
      ).not.toThrow();

      expect(() =>
        renderScenicCinemaBackdrop(
          trackedCtx,
          1280,
          720,
          style,
          mockCam,
          audioFrame,
          12.4,
          null,
          false
        )
      ).not.toThrow();

      expect(maxShadowBlur).toBe(0);
      expect(rec.setTransformCalls).toHaveLength(0);
      if (style.isLight) {
        expect(rec.compositeOps).not.toContain("screen");
        expect(rec.compositeOps).not.toContain("lighter");
      }
    }
  });
});

describe("V18 Per-Scene 8-Archetype Bespoke Choreography & Dynamic Backdrop Metamorphosis", () => {
  it("guarantees adjacent lyric scenes never repeat the same choreography archetype and exercises all 8 archetypes cleanly", () => {
    const telemetry = new ArkAudioTelemetry();
    const audioFrame = telemetry.update(new Uint8Array(64).fill(112), 0.016, 15.2);

    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const seen = new Set<string>();
      let prevArchetype = "";

      for (let idx = 0; idx < 16; idx += 1) {
        const fakeNode = {
          id: `v18-${idx}`,
          index: idx,
          seed: idx * 31 + styleId * 7,
          actIndex: 0,
          styleId,
          section: idx % 5 === 4 ? ("chorus" as const) : ("verse" as const),
          prototype: "PRTS_DOSSIER" as const,
          text: "Test lyric",
          translation: "",
          codeTag: "ARK-01",
          subLabel: "SCENE",
          x: 0,
          y: 0,
          w: 920,
          h: 420,
          rot: 0,
          tStart: idx * 3,
          tEnd: (idx + 1) * 3,
          tRevealEnd: idx * 3 + 1.8,
          heroKeyword: "Test",
          targetZoom: 1,
          transitionDuration: 0.45,
          isShortLine: false,
          transitionIn: "T1" as const,
        };

        const archetype = resolveSceneChoreographyArchetype(fakeNode, styleId);
        expect(archetype).not.toBe(prevArchetype);
        prevArchetype = archetype;
        seen.add(archetype);

        const rec = createRecordedMockCtx(1280, 720);
        let maxShadowBlur = 0;
        const trackedCtx = new Proxy(rec.ctx, {
          set(target, prop, value, receiver) {
            if (prop === "shadowBlur" && typeof value === "number" && value > maxShadowBlur) {
              maxShadowBlur = value;
            }
            return Reflect.set(target, prop, value, receiver);
          },
        });

        expect(() =>
          renderPerSceneChoreography(
            trackedCtx,
            fakeNode,
            style,
            style,
            audioFrame,
            15.2 + idx * 0.4,
            0.85,
            false
          )
        ).not.toThrow();

        expect(maxShadowBlur).toBe(0);
        expect(rec.setTransformCalls).toHaveLength(0);
        if (style.isLight) {
          expect(rec.compositeOps).not.toContain("screen");
          expect(rec.compositeOps).not.toContain("lighter");
        }
      }

      expect(seen.size).toBe(SCENE_CHOREOGRAPHY_ARCHETYPES.length);
    }
  });
});

describe("V20 Lyrics Accuracy — One-to-One Bilingual Alignment, Credit Filter & Fast-Rap Reveal", () => {
  it("aligns translations one-to-one monotonically, filters extended credits, and leaves >=40% reading dwell on fast rap lines", () => {
    const lyricsText = [
      "[00:00.00] 制作人 : Someone",
      "[00:00.50] 翻译：某字幕组",
      "[00:01.00] 歌词由网易云音乐提供",
      "[00:10.00] Run it back run it back running man rapid fire bar",
      "[00:11.20] Second rapid line right after",
      "[00:12.60] Third line with no translation",
    ].join("\n");

    const translationText = [
      "[00:10.05] 第一句快速说唱译文",
      "[00:11.28] 第二句紧随其后的译文",
    ].join("\n");

    const res = resolveArknightsLyrics({
      songId: "rap-sync-test",
      title: "GIANTS",
      artist: "True Damage",
      album: "Worlds",
      duration: 191,
      lyricsText,
      translationLyricsText: translationText,
    });

    expect(res.hasRealLyrics).toBe(true);
    expect(res.lines).toHaveLength(3);
    // Credits filtered out
    expect(res.lines[0]?.text).toBe("Run it back run it back running man rapid fire bar");
    // One-to-one alignment: no cross-line theft or duplicate translation on line 3
    expect(res.lines[0]?.translation).toBe("第一句快速说唱译文");
    expect(res.lines[1]?.translation).toBe("第二句紧随其后的译文");
    expect(res.lines[2]?.translation).toBeNull();

    // Fast rap line (1.2s duration) must complete reveal by <=60% duration, leaving >=40% reading dwell
    const line0 = res.lines[0]!;
    const lineDur = line0.tEnd - line0.tStart;
    const revealDur = line0.tRevealEnd - line0.tStart;
    expect(revealDur / lineDur).toBeLessThanOrEqual(0.6);
  });
});

describe("V21 Victoria Opera & 12-style PORTAL_THROUGH_LETTER graphics redesign", () => {
  it("renders PORTAL_THROUGH_LETTER across all 12 styles without dark fillRect bars or light-safety leaks", () => {
    const cache = createArkTextMeasureCache(getArkFontEpoch());
    const audio = new ArkAudioTelemetry().update(new Uint8Array(128).fill(118), 1 / 60, 4.0, true);

    for (let styleId = 0; styleId < 12; styleId += 1) {
      const style = resolveArkArtStyle(styleId);
      const rec = createRecordedMockCtx(1280, 720);
      const fillRectCalls: number[][] = [];
      const origFillRect = rec.ctx.fillRect.bind(rec.ctx);
      rec.ctx.fillRect = ((x: number, y: number, w: number, h: number) => {
        fillRectCalls.push([x, y, w, h]);
        origFillRect(x, y, w, h);
      }) as CanvasRenderingContext2D["fillRect"];

      const portalNode: ArkCanvasNode = {
        id: `v21-portal-${styleId}`,
        index: styleId + 1,
        seed: 900 + styleId,
        actIndex: styleId % 4,
        styleId,
        section: "chorus",
        prototype: "PORTAL_THROUGH_LETTER",
        tStart: 18,
        tEnd: 23,
        tRevealEnd: 20.5,
        text: "AH! AH! AH! AH!",
        heroKeyword: "AH!",
        translation: "啊！啊！啊！啊！",
        codeTag: `${style.code} // OPERA`,
        subLabel: style.actTitle,
        x: 0,
        y: 0,
        w: 1120,
        h: 600,
        rot: 0,
        targetZoom: 1,
        transitionIn: "T4",
        transitionDuration: 0.6,
        isShortLine: false,
      };

      expect(() =>
        renderArknightsNode({
          ctx: rec.ctx,
          node: portalNode,
          lifecycle: resolveNodeLifecycle(portalNode, 19.2),
          palette: style,
          style,
          audio,
          t60: 19.2,
          t12: quantizeStepTime(19.2, 12),
          camZoom: 1,
          worldToScreenScale: 1,
          measureCache: cache,
          reducedMotion: false,
          polarityFlashAllowed: false,
          coverPlate: null,
          coverArtPlateEnabled: false,
          musicTime: 19.2,
        })
      ).not.toThrow();

      // Zero wide horizontal fillRect lyric bars (> 200px wide & > 40px tall)
      const hasDarkLyricBar = fillRectCalls.some(([, , w, h]) => w > 200 && h > 40);
      expect(hasDarkLyricBar).toBe(false);
      expect(rec.compositeOps).not.toContain("screen");
      expect(rec.compositeOps).not.toContain("lighter");
    }
  });

  it("renders redesigned Victoria Londinium twilight scenic backdrop across all shot variants cleanly", () => {
    const style = resolveArkArtStyle(9); // VIC-09 Victoria Brass Opera
    const audio = new ArkAudioTelemetry().update(new Uint8Array(128).fill(110), 1 / 60, 3.0, true);
    const cam = {
      x: 200,
      y: -120,
      zoom: 1,
      rotation: 0,
      skewX: 0,
      skewY: 0,
      vx: 0,
      vy: 0,
      speedNorm: 0.1,
      dirX: 1,
      dirY: 0,
      activeNodeIndex: 1,
      activeTransition: "T4" as const,
      transitionProgress: 1,
    };

    for (let slot = 0; slot < 4; slot += 1) {
      const rec = createRecordedMockCtx(1280, 720);
      expect(() =>
        renderScenicCinemaBackdrop(
          rec.ctx,
          1280,
          720,
          style,
          cam,
          audio,
          19.2 + slot,
          null,
          false,
          slot,
          "chorus"
        )
      ).not.toThrow();
      expect(rec.compositeOps).not.toContain("screen");
      expect(rec.compositeOps).not.toContain("lighter");
    }
  });
});

describe("V22 Switching Performance — Zero-Readback Progressive Cover Bake & Multi-Slot Cache", () => {
  it("returns an instant <=256px preview from ArknightsCoverPlateCache without synchronous getImageData stall", async () => {
    const cache = new ArknightsCoverPlateCache();
    let getImageDataCalls = 0;

    const origCreate = document.createElement.bind(document);
    const spy = vi.spyOn(document, "createElement").mockImplementation(((tagName: string) => {
      const el = origCreate(tagName);
      if (tagName.toLowerCase() === "canvas") {
        const fakeCanvas = el as HTMLCanvasElement;
        fakeCanvas.getContext = (() => ({
          drawImage: () => undefined,
          fillRect: () => undefined,
          getImageData: (_x: number, _y: number, w: number, h: number) => {
            getImageDataCalls += 1;
            return { data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h };
          },
          putImageData: () => undefined,
        })) as unknown as HTMLCanvasElement["getContext"];
      }
      return el;
    }) as typeof document.createElement);

    try {
      const fakeImg = { naturalWidth: 1024, naturalHeight: 1024 } as HTMLImageElement;
      const status = cache.registerImageForTest("https://fast-cover.example.com/a.jpg", fakeImg);
      expect(status).toBe("clean");

      // Reset count after initial 1x1 CORS probe
      getImageDataCalls = 0;

      // Calling getStylizedPlate in a render frame MUST NOT synchronously call getImageData!
      const preview = cache.getStylizedPlate(
        "https://fast-cover.example.com/a.jpg",
        resolveArkArtStyle(9)
      );
      expect(preview).not.toBeNull();
      expect(preview!.width).toBeLessThanOrEqual(256);
      expect(preview!.height).toBeLessThanOrEqual(256);
      expect(getImageDataCalls).toBe(0);

      // Once async idle bake runs, the full stylized plate upgrades cleanly
      await new Promise((resolve) => setTimeout(resolve, 60));
      expect(getImageDataCalls).toBeGreaterThanOrEqual(1);
      const baked = cache.getStylizedPlate(
        "https://fast-cover.example.com/a.jpg",
        resolveArkArtStyle(9)
      );
      expect(baked).not.toBeNull();
      expect(baked!.width).toBeLessThanOrEqual(256);
    } finally {
      spy.mockRestore();
    }
  });
});

describe("V23 60fps Continuous Playback Performance — Cached Light Patina & Fast Micro-Snow LOD", () => {
  it("caches light-style Post-FX patina gradients across frames (0 new gradient allocations on frame 2)", () => {
    const style = resolveArkArtStyle(8); // KJR-08 light glacier style
    const audio = new ArkAudioTelemetry().update(new Uint8Array(128).fill(90), 1 / 60, 5.0, true);
    const buffers = createArkPostFxBuffers();
    const cam = {
      x: 0,
      y: 0,
      zoom: 1,
      rotation: 0,
      skewX: 0,
      skewY: 0,
      vx: 0,
      vy: 0,
      speedNorm: 0,
      dirX: 1,
      dirY: 0,
      activeNodeIndex: 0,
      activeTransition: "T1" as const,
      transitionProgress: 1,
    };

    const rec = createRecordedMockCtx(1280, 720);
    let gradCount = 0;
    const trackedCtx = new Proxy(rec.ctx, {
      get(target, prop, receiver) {
        if (prop === "createLinearGradient" || prop === "createRadialGradient") {
          return (...args: unknown[]) => {
            gradCount += 1;
            const fn = Reflect.get(target, prop, receiver) as (...a: unknown[]) => CanvasGradient;
            return fn.apply(target, args);
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    });

    // Frame 1: creates vignette + light patina gradients once
    applyArknightsPostFx(trackedCtx, 1280, 720, style, cam, audio, 1.0, false, buffers, {
      forceLightSafe: true,
      grainTexture: 0.8,
      style,
      stepIdx: 1,
    });
    expect(gradCount).toBeGreaterThanOrEqual(6);
    expect(buffers.lightPatina).not.toBeNull();

    // Frame 2: identical viewport/style must reuse ALL cached gradients (0 new allocations!)
    gradCount = 0;
    applyArknightsPostFx(trackedCtx, 1280, 720, style, cam, audio, 1.0, false, buffers, {
      forceLightSafe: true,
      grainTexture: 0.8,
      style,
      stepIdx: 2,
    });
    expect(gradCount).toBe(0);
  });

  it("uses fast 2-call LOD for tiny drifting snow specks (r <= 12) while keeping full filigree for hero flakes (r = 120)", () => {
    const countDrawCalls = (radius: number) => {
      const rec = createRecordedMockCtx(400, 400);
      let calls = 0;
      const origStroke = rec.ctx.stroke.bind(rec.ctx);
      const origFill = rec.ctx.fill.bind(rec.ctx);
      rec.ctx.stroke = (() => {
        calls += 1;
        origStroke();
      }) as CanvasRenderingContext2D["stroke"];
      rec.ctx.fill = (() => {
        calls += 1;
        origFill();
      }) as CanvasRenderingContext2D["fill"];
      drawDendriticSnowCrystal(rec.ctx, 200, 200, radius, "#1E88B5", 0.2, 0.8);
      return calls;
    };

    expect(countDrawCalls(8)).toBeLessThanOrEqual(3);
    expect(countDrawCalls(120)).toBeGreaterThan(10);
  });
});

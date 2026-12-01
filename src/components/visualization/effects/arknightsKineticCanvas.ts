/**
 * 「泰拉无限画布 V2 · 官方 MV 导演版」— Arknights / Hypergryph Kinetic Infinite Canvas (Canvas 2D).
 *
 * Full-fidelity Official MV Replication:
 * - Pillar 1: 6 Official Art Styles (PRTS-01 / RL-02 / BBL-03 / EF-04 / SRC-04 / YAN-05) +
 *             Multi-Act Official MV Director (`styleMode = 0` auto, `1..6` lock) +
 *             Real-Time 60fps Native-DPR Dual-Clip Transitions (W1 Rhombus / W2 45° Shutter /
 *             W3 <=33ms Optical Negative Cut / W4 Same-Polarity Continuous Morph) + Post-FX Polarity Fuse
 * - Pillar 2: Four-Layer Zero-Drop Lyrics Engine (`lyricsCoverStore` + `song.lyrics` + enhanced LRC
 *             `[m:ss.xx]`/`[mm:ss:xx]`/`[offset]`/`<word>`/bilingual split + plain-text distribution) +
 *             Seamless async lyric refill preserving playback clock + 4.8s–7.2s/shot poetic MV bank
 * - Pillar 3: 13 Borderless & Tactical Typography Prototypes + CORS-Safe Stylized Cover Art Plates +
 *             Pre-baked 256×256 Film Grain & Cotton Paper Look Dev + Active Snare/SubBass/High Audio
 * - Pillar 4: Psychoacoustic Anticipation Camera (`lyricOffset` + 0.24s lead + C⁰ damped settle) +
 *             Act Island Poster Layout + Dynamic 2.39:1 Cinema Letterbox + Safe-Area Dual-Persona HUD
 */

import type { EffectContext } from "./types";
import { useAudioStore } from "@/store/audioStore";
import { useEmotionStore } from "@/store/emotionStore";
import { useLinerNotesStore } from "@/store/linerNotesStore";
import { useLyricsCoverStore } from "@/store/lyricsCoverStore";
import { useLyricSettingsStore } from "@/store/lyricSettingsStore";
import { useLyricsSearchStore } from "@/store/lyricsSearchStore";
import { usePlayerStore } from "@/store/playerStore";
import { usePlaylistStore } from "@/store/playlistStore";
import { useQueueStore } from "@/store/queueStore";
import { useVisualizationStore } from "@/store/visualizationStore";
import { getCoverFromCache } from "@/services/coverCache";
import { getCachedAudio } from "@/services/networkAudioCache";
import { getOfflineAudio, getStoredMusic } from "@/services/localMusicStorage";
import { multiSourceResolver } from "@/services/MultiSourceResolver";
import { playbackClock } from "@/lib/audio/PlaybackClock";
import {
  advanceLyricPlaybackClock,
  createLyricPlaybackClock,
  type LyricPlaybackClockState,
} from "./lyricPlaybackClock";
import { ArkAudioTelemetry, type ArkAudioFrame } from "./arknightsAudio";
import {
  CAMERA_VISUAL_LEAD_SEC,
  computeCameraEvalTime,
  evaluateArknightsCamera,
  resolveNodeLifecycle,
  type ArkCameraState,
} from "./arknightsCamera";
import { ArknightsCoverPlateCache, resolveCoverSourceUrl } from "./arknightsCoverPlate";
import {
  drawAmbientDriftMotes,
  drawBeatImpactAccent,
  drawFlowingSilkRibbon,
  drawOriginiumRhombus,
  drawRegistrationCross,
  drawStyledTrace,
  projectPinholePlane,
  strokeW1LaserSeam,
  strokeW2ShutterEdges,
  strokeW5IrisRing,
  strokeW6RedactionSeam,
  strokeW7VenetianEdges,
  strokeW8ScrollRule,
  traceW1RhombusAperturePath,
  traceW2DiagonalCurtainPath,
  traceW5IrisAperturePath,
  traceW6ArchiveSlidePath,
  traceW7VenetianBladesPath,
  traceW8ScrollUnrollPath,
} from "./arknightsGraphics";
import {
  renderCameraAnchoredFarPlane,
  renderStyleForegroundPlane,
  renderStyleMidPlane,
} from "./arknightsStyleArtwork";
import { renderScenicCinemaBackdrop } from "./arknightsScenicBackdrop";
import {
  applyArknightsPostFx,
  createArkPostFxBuffers,
  drawCinemaLetterbox,
  drawPrtsViewfinderHud,
  type ArkLyricSourceMode,
  type ArkPostFxBuffers,
} from "./arknightsHudAndPostFx";
import { buildArknightsWorldPlan, type ArkWorldPlan } from "./arknightsPlanner";
import {
  createArkTextMeasureCache,
  isPolarityFlashActive,
  POLARITY_FLASH_COOLDOWN_SEC,
  renderArknightsNode,
  type ArkTextMeasureCache,
} from "./arknightsPrototypes";
import {
  evaluateStyleTransition,
  type ArkEmotionHint,
  type ArkStyleTransitionKind,
} from "./arknightsStyleDirector";
import {
  ARK_ART_STYLES,
  ARK_GRID,
  ARK_STYLE_MODE_NAMES,
  ARK_THEME_NAMES,
  type ArkArtStyleSpec,
  clamp,
  getArkFontEpoch,
  hashString,
  hexToRgba,
  preloadArkCanvasFonts,
  preloadArkFontsForText,
  quantizeStepTime,
  smoothstep,
} from "./arknightsTheme";

export { ARK_STYLE_MODE_NAMES, ARK_THEME_NAMES };

export interface ArknightsCanvasSettings {
  colorScheme: number;
  styleMode: number | undefined;
  lyricFillMode: number;
  letterbox: number;
  coverArtPlate: number;
  grainTexture: number;
  cameraEnergy: number;
  parallaxDepth: number;
  blueprintDensity: number;
  hudDetail: number;
  motionFx: number;
  boilFps: number;
}

interface SeamlessRefillCutState {
  fromStyleId: number;
  toStyleId: number;
  elapsedSec: number;
  durationSec: number;
  kind: ArkStyleTransitionKind;
}

interface LyricHydrationAttempt {
  count: number;
  lastAttemptMs: number;
}

interface CompositedBackdropCacheEntry {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  shotSlot: number;
  section: string;
  coverRef: HTMLCanvasElement | null;
  coverEnabled: boolean;
  lastFrame: number;
}

interface ArknightsRuntimeState {
  clock: LyricPlaybackClockState;
  smoothMusicTime: number | null;
  audio: ArkAudioTelemetry;
  postFxBuffers: ArkPostFxBuffers;
  /** Multi-slot atmosphere cache keyed by style.id so dual-clip transitions never thrash. */
  atmosphereCaches: Map<string, HTMLCanvasElement>;
  /** V23 Half-res composited backdrop cache (bg + atmosphere + cover glaze + scenic skyline), refreshed ~20fps or immediately on shot/style/cover change. */
  backdropCaches: Map<string, CompositedBackdropCacheEntry>;
  frameCounter: number;
  smoothedFps: number;
  measureCache: ArkTextMeasureCache;
  coverPlates: ArknightsCoverPlateCache;
  typeMaskCanvas: HTMLCanvasElement | null;
  songIdentity: string | null;
  songKey: string | null;
  lastFontPreloadedTextKey: string | null;
  plan: ArkWorldPlan | null;
  lastFrameTimeMs: number;
  ambientTimeSec: number;
  lastActiveStyleId: number;
  refillCut: SeamlessRefillCutState | null;
  /** Precomputed polarity-flash allow-list indices respecting >=1.5s cooldown. */
  allowedPolarityNodeIndices: Set<number>;
  /** Bounded lazy hydrator attempt tracking per songId (max 3 tries, >=3.5s gap). */
  hydratedLyricsAttempt: Map<string, LyricHydrationAttempt>;
}

const runtimeCache = new WeakMap<CanvasRenderingContext2D, ArknightsRuntimeState>();
let reducedMotionQuery: MediaQueryList | null | undefined;

function getReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  if (reducedMotionQuery === undefined) {
    try {
      reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    } catch {
      reducedMotionQuery = null;
    }
  }
  return reducedMotionQuery?.matches === true;
}

function readNum(
  source: Partial<Record<string, number>> | undefined,
  key: string,
  fallback: number,
  min: number,
  max: number
): number {
  const value = Number(source?.[key]);
  return clamp(Number.isFinite(value) ? value : fallback, min, max);
}

function resolveSettings(params: EffectContext["params"]): ArknightsCanvasSettings {
  const src = params as Partial<Record<string, number>> | undefined;
  const rawStyleMode = src?.styleMode;
  const styleMode =
    rawStyleMode !== undefined && Number.isFinite(Number(rawStyleMode))
      ? clamp(Math.round(Number(rawStyleMode)), 0, ARK_ART_STYLES.length)
      : undefined;

  return {
    colorScheme: readNum(src, "colorScheme", 0, 0, ARK_ART_STYLES.length - 1),
    styleMode,
    lyricFillMode: Math.round(readNum(src, "lyricFillMode", 0, 0, 2)),
    letterbox: readNum(src, "letterbox", 0.65, 0.0, 1.0),
    coverArtPlate: readNum(src, "coverArtPlate", 1.0, 0.0, 1.0),
    grainTexture: readNum(src, "grainTexture", 0.85, 0.0, 1.5),
    cameraEnergy: readNum(src, "cameraEnergy", 1.0, 0.3, 1.8),
    parallaxDepth: readNum(src, "parallaxDepth", 1.0, 0.0, 1.8),
    blueprintDensity: readNum(src, "blueprintDensity", 1.0, 0.2, 1.8),
    hudDetail: readNum(src, "hudDetail", 1.0, 0.0, 1.5),
    motionFx: readNum(src, "motionFx", 1.0, 0.0, 1.5),
    boilFps: readNum(src, "boilFps", 12, 0, 60),
  };
}

function getRuntimeState(ctx: CanvasRenderingContext2D): ArknightsRuntimeState {
  const existing = runtimeCache.get(ctx);
  if (existing) return existing;
  let typeMaskCanvas: HTMLCanvasElement | null = null;
  if (typeof document !== "undefined") {
    try {
      typeMaskCanvas = document.createElement("canvas");
    } catch {
      typeMaskCanvas = null;
    }
  }
  const created: ArknightsRuntimeState = {
    clock: createLyricPlaybackClock(),
    smoothMusicTime: null,
    audio: new ArkAudioTelemetry(),
    postFxBuffers: createArkPostFxBuffers(),
    atmosphereCaches: new Map(),
    backdropCaches: new Map(),
    frameCounter: 0,
    smoothedFps: 60,
    measureCache: createArkTextMeasureCache(getArkFontEpoch()),
    coverPlates: new ArknightsCoverPlateCache(),
    typeMaskCanvas,
    songIdentity: null,
    songKey: null,
    lastFontPreloadedTextKey: null,
    plan: null,
    lastFrameTimeMs: 0,
    ambientTimeSec: 0,
    lastActiveStyleId: 0,
    refillCut: null,
    allowedPolarityNodeIndices: new Set(),
    hydratedLyricsAttempt: new Map(),
  };
  runtimeCache.set(ctx, created);
  return created;
}

function triggerLazyLyricsAndCoverHydration(
  state: ArknightsRuntimeState,
  song: {
    id: string;
    title: string;
    artist: string;
    album: string;
    source: string;
    cover?: string;
    duration?: number;
  },
  needsLyrics: boolean,
  needsCover: boolean
): void {
  if (typeof window === "undefined" || !song.id || (!needsLyrics && !needsCover)) return;
  const nowMs = Date.now();
  const prev = state.hydratedLyricsAttempt.get(song.id);
  if (prev && (prev.count >= 3 || nowMs - prev.lastAttemptMs < 3500)) return;

  if (state.hydratedLyricsAttempt.size > 40) {
    const oldest = state.hydratedLyricsAttempt.keys().next().value;
    if (oldest !== undefined) state.hydratedLyricsAttempt.delete(oldest);
  }
  state.hydratedLyricsAttempt.set(song.id, {
    count: (prev?.count ?? 0) + 1,
    lastAttemptMs: nowMs,
  });

  void (async () => {
    let foundLyrics = "";
    let foundTrans = "";
    let foundCover = "";

    // 1. Offline Audio IndexedDB
    if (typeof indexedDB !== "undefined") {
      try {
        const offlineRec = await getOfflineAudio(String(song.id));
        if (offlineRec) {
          if (needsLyrics && offlineRec.lyrics) {
            foundLyrics = offlineRec.lyrics;
            foundTrans = offlineRec.translationLyrics || "";
          }
          if (needsCover && offlineRec.cover && !offlineRec.cover.includes("default-cover")) {
            foundCover = offlineRec.cover;
          }
        }
      } catch {
        // ignore IDB failures
      }

      // 2. Local StoredMusic IndexedDB
      if ((!foundLyrics && needsLyrics) || (!foundCover && needsCover)) {
        try {
          const stored = await getStoredMusic(String(song.id));
          if (stored) {
            if (needsLyrics && !foundLyrics && stored.lyrics) {
              foundLyrics = stored.lyrics;
            }
            if (
              needsCover &&
              !foundCover &&
              stored.coverData &&
              !stored.coverData.includes("default-cover")
            ) {
              foundCover = stored.coverData;
            }
          }
        } catch {
          // ignore IDB failures
        }
      }

      // 3. Cached Streaming Audio IndexedDB
      if ((!foundLyrics && needsLyrics) || (!foundCover && needsCover)) {
        try {
          const cached = await getCachedAudio(song.id, song.source);
          if (cached) {
            if (needsLyrics && !foundLyrics && cached.lyrics) {
              foundLyrics = cached.lyrics;
              foundTrans = cached.translationLyrics || "";
            }
            if (
              needsCover &&
              !foundCover &&
              cached.cover &&
              !cached.cover.includes("default-cover")
            ) {
              foundCover = cached.cover;
            }
          }
        } catch {
          // ignore cache failures
        }
      }

      // 4. Dedicated Cover Cache IndexedDB
      if (needsCover && !foundCover) {
        try {
          const cachedCover = await getCoverFromCache(String(song.id));
          if (cachedCover && !cachedCover.includes("default-cover")) {
            foundCover = cachedCover;
          }
        } catch {
          // ignore cover cache failures
        }
      }
    }

    // 5. Online Lyric API fallback (with Remix/DJ suffix stripping on server)
    if (needsLyrics && !foundLyrics && typeof fetch === "function") {
      try {
        const online = await multiSourceResolver.fetchOnlineLyrics(
          String(song.id),
          song.source || "netease",
          {
            id: String(song.id),
            title: song.title,
            artist: song.artist,
            album: song.album,
            duration: song.duration,
            source: song.source || "netease",
          }
        );
        if (online?.lyrics) {
          foundLyrics = online.lyrics;
          foundTrans = online.translationLyrics || "";
        }
      } catch {
        // ignore network errors
      }
    }

    // Abort writeback if user switched track while async resolution was in flight
    const liveSong =
      useAudioStore.getState().currentSong ?? usePlayerStore.getState().currentSong ?? null;
    if (!liveSong || liveSong.id !== song.id) return;

    if (needsLyrics && foundLyrics) {
      useAudioStore.getState().updateCurrentSongLyrics?.(foundLyrics, foundTrans || undefined);
    }
    if (needsCover && foundCover) {
      useAudioStore.getState().updateCurrentSongCover?.(foundCover);
    }
  })().catch(() => {});
}

function resolveDuration(
  songDuration: number | undefined,
  audioDuration: number | undefined,
  playerDuration: number | undefined
): number {
  for (const candidate of [audioDuration, playerDuration, songDuration]) {
    if (typeof candidate === "number" && Number.isFinite(candidate) && candidate > 0) {
      return candidate;
    }
  }
  return 180;
}

function computeAllowedPolarityNodes(plan: ArkWorldPlan): Set<number> {
  const allowed = new Set<number>();
  let lastTrigger = -Infinity;
  for (const node of plan.nodes) {
    if (node.prototype !== "POLARITY_SLAM") continue;
    if (node.tStart - lastTrigger >= POLARITY_FLASH_COOLDOWN_SEC) {
      allowed.add(node.index);
      lastTrigger = node.tStart;
    }
  }
  return allowed;
}

/**
 * Apply shared 2.5D pinhole plane transform onto `ctx`.
 */
function applyPlaneTransform(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  worldBaseScale: number,
  cam: ArkCameraState,
  planeScale: number,
  skewWeight = 1
): number {
  const totalScale = worldBaseScale * planeScale;
  ctx.translate(width * 0.5, height * 0.5);
  if (Math.abs(cam.skewX) > 0.0002 || Math.abs(cam.skewY) > 0.0002) {
    ctx.transform(1, cam.skewY * skewWeight, cam.skewX * skewWeight, 1, 0, 0);
  }
  if (cam.rotation !== 0) {
    ctx.rotate(-cam.rotation);
  }
  ctx.scale(totalScale, totalScale);
  ctx.translate(-cam.x, -cam.y);
  return totalScale;
}

export function advanceSmoothArknightsTime(params: {
  prevSmooth: number | null;
  tickMusicTime: number;
  discontinuity: boolean;
  visualReset: boolean;
  isPlaying: boolean;
  hasSong: boolean;
  dtSec: number;
  playbackRate: number;
  duration: number;
}): number {
  const {
    prevSmooth,
    tickMusicTime,
    discontinuity,
    visualReset,
    isPlaying,
    hasSong,
    dtSec,
    playbackRate,
    duration,
  } = params;
  const maxDur = Math.max(1, duration);
  if (discontinuity || visualReset || !isPlaying || !hasSong || prevSmooth === null) {
    return clamp(tickMusicTime, 0, maxDur);
  }
  const diff = tickMusicTime - prevSmooth;
  if (Math.abs(diff) > 0.55) {
    return clamp(tickMusicTime, 0, maxDur);
  }
  const rate = Number.isFinite(playbackRate) && playbackRate > 0 ? playbackRate : 1;
  const speedMult = clamp(1 + diff * 1.4, 0.72, 1.38);
  const step = Math.max(0, dtSec * rate * speedMult);
  return clamp(prevSmooth + step, 0, maxDur);
}

// ---------------------------------------------------------------------------
// Depth Plane & Full-Style Scene Renderers (Reusable for Dual-Clip W1/W2/W5–W8 Cuts!)
// ---------------------------------------------------------------------------

function renderCinematicAtmosphere(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: ArkArtStyleSpec,
  cam: ArkCameraState,
  audioFrame: ArkAudioFrame,
  t60: number,
  atmosphereCacheOwner?: {
    atmosphereCaches: Map<string, HTMLCanvasElement>;
  }
): void {
  const canUseOffscreen =
    atmosphereCacheOwner &&
    typeof document !== "undefined" &&
    typeof document.createElement === "function" &&
    typeof ctx.drawImage === "function";

  if (canUseOffscreen) {
    const cacheKey = `${style.id}`;
    let cachedCanvas = atmosphereCacheOwner.atmosphereCaches.get(cacheKey);
    if (!cachedCanvas) {
      const offW = 256;
      const offH = 144;
      const offCanvas = document.createElement("canvas");
      offCanvas.width = offW;
      offCanvas.height = offH;
      const offCtx = offCanvas.getContext("2d");
      if (
        offCtx &&
        typeof offCtx.createRadialGradient === "function" &&
        typeof offCtx.createLinearGradient === "function"
      ) {
        offCtx.clearRect(0, 0, offW, offH);
        const refCam: ArkCameraState = {
          ...cam,
          x: 0,
          y: 0,
        };
        const refAudio: ArkAudioFrame = {
          ...audioFrame,
          subBass: 0.25,
          beatPulse: 0.16,
        };
        renderCinematicAtmosphereDirect(offCtx, offW, offH, style, refCam, refAudio, 0);
        if (atmosphereCacheOwner.atmosphereCaches.size >= 12) {
          const oldest = atmosphereCacheOwner.atmosphereCaches.keys().next().value;
          if (oldest !== undefined) atmosphereCacheOwner.atmosphereCaches.delete(oldest);
        }
        atmosphereCacheOwner.atmosphereCaches.set(cacheKey, offCanvas);
        cachedCanvas = offCanvas;
      }
    }
    if (cachedCanvas) {
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.drawImage(cachedCanvas, 0, 0, width, height);
      ctx.restore();
      return;
    }
  }

  renderCinematicAtmosphereDirect(ctx, width, height, style, cam, audioFrame, t60);
}

function renderCinematicAtmosphereDirect(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: ArkArtStyleSpec,
  cam: ArkCameraState,
  audioFrame: ArkAudioFrame,
  t60: number
): void {
  if (
    typeof ctx.createRadialGradient !== "function" ||
    typeof ctx.createLinearGradient !== "function"
  ) {
    return;
  }
  const cx = width * 0.5 + clamp(-cam.x * 0.015, -width * 0.14, width * 0.14);
  const cy = height * 0.5 + clamp(-cam.y * 0.015, -height * 0.14, height * 0.14);
  const maxR = Math.hypot(width, height) * 0.65;
  const pulse = 1 + audioFrame.subBass * 0.08 + audioFrame.beatPulse * 0.04;
  const beatBoost = clamp(1 + audioFrame.beatPulse * 0.35 + audioFrame.subBass * 0.2, 1, 1.48);
  const frameKind: string = style.frameKind;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;

  if (style.isLight) {
    // V15 Multi-layer light-safe museum/cathedral/alpine daylight grading (strictly source-over, ZERO screen/lighter!)
    const lightBase = ctx.createRadialGradient(
      cx,
      cy * 0.72,
      0,
      width * 0.5,
      height * 0.5,
      maxR * 1.05
    );
    const centerAlpha = clamp(0.58 + audioFrame.beatPulse * 0.08, 0.54, 0.72);
    if (frameKind === "kjerag-glacier") {
      lightBase.addColorStop(0, `rgba(248, 252, 255, ${centerAlpha.toFixed(3)})`);
      lightBase.addColorStop(0.55, "rgba(218, 232, 246, 0.34)");
      lightBase.addColorStop(1, "rgba(156, 184, 214, 0.32)");
    } else if (frameKind === "laterano-liturgical") {
      lightBase.addColorStop(
        0,
        `rgba(255, 251, 240, ${Math.min(0.72, centerAlpha + 0.04).toFixed(3)})`
      );
      lightBase.addColorStop(0.55, "rgba(240, 226, 196, 0.32)");
      lightBase.addColorStop(1, "rgba(204, 178, 134, 0.3)");
    } else {
      lightBase.addColorStop(0, `rgba(254, 250, 240, ${centerAlpha.toFixed(3)})`);
      lightBase.addColorStop(0.58, "rgba(226, 216, 196, 0.3)");
      lightBase.addColorStop(1, "rgba(186, 172, 148, 0.3)");
    }
    ctx.fillStyle = lightBase;
    ctx.fillRect(0, 0, width, height);

    // Secondary diagonal clerestory / warm paper sunlit sweep + opposing cool rim wash
    const sunWash = ctx.createLinearGradient(0, 0, width, height);
    if (frameKind === "laterano-liturgical") {
      sunWash.addColorStop(0, hexToRgba(style.accent, 0.12 * beatBoost));
      sunWash.addColorStop(0.45, "rgba(255, 248, 230, 0.04)");
      sunWash.addColorStop(1, hexToRgba(style.accent2, 0.11));
    } else if (frameKind === "kjerag-glacier") {
      sunWash.addColorStop(0, hexToRgba(style.accent, 0.11 * beatBoost));
      sunWash.addColorStop(0.5, "rgba(240, 248, 255, 0.04)");
      sunWash.addColorStop(1, hexToRgba(style.accent2, 0.08));
    } else {
      sunWash.addColorStop(0, hexToRgba(style.accent, 0.085 * beatBoost));
      sunWash.addColorStop(0.5, "rgba(245, 238, 224, 0.04)");
      sunWash.addColorStop(1, hexToRgba(style.ink, 0.08));
    }
    ctx.fillStyle = sunWash;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  // V15 Base vertical cinema sky/horizon tonal gradient for deep atmospheric grounding
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, hexToRgba(style.surface, 0.38));
  skyGrad.addColorStop(0.52, hexToRgba(style.bg, 0.08));
  skyGrad.addColorStop(1, hexToRgba("#030406", 0.52));
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  switch (frameKind) {
    case "apollo-orbital": {
      // Deep-space sapphire nebula upper-left bloom + warm amber lower-right planetary limb glow
      const g1 = ctx.createRadialGradient(
        width * 0.22 + Math.sin(t60 * 0.18) * width * 0.04,
        height * 0.2,
        0,
        width * 0.24,
        height * 0.22,
        maxR * 0.84 * pulse
      );
      g1.addColorStop(0, hexToRgba(style.accent, clamp(0.24 * beatBoost, 0, 0.36)));
      g1.addColorStop(0.45, hexToRgba(style.surface, 0.36));
      g1.addColorStop(1, hexToRgba(style.bg, 0));
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const g2 = ctx.createRadialGradient(
        width * 0.82,
        height * 0.92,
        0,
        width * 0.8,
        height * 0.88,
        maxR * 0.78
      );
      g2.addColorStop(0, hexToRgba(style.accent2, clamp(0.24 * beatBoost, 0, 0.36)));
      g2.addColorStop(0.5, hexToRgba(style.danger, 0.09));
      g2.addColorStop(1, hexToRgba(style.bg, 0));
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);
      break;
    }

    case "aegir-abyssal": {
      // Bioluminescent surface caustic canopy descending into deep cerulean abyss
      const cone = ctx.createRadialGradient(
        width * 0.5 + Math.sin(t60 * 0.22) * width * 0.1,
        -height * 0.06,
        10,
        width * 0.5,
        height * 0.48,
        maxR * 0.95 * pulse
      );
      cone.addColorStop(0, hexToRgba(style.accent, clamp(0.28 * beatBoost, 0, 0.4)));
      cone.addColorStop(0.38, hexToRgba("#0F3952", 0.44));
      cone.addColorStop(0.75, hexToRgba("#071C2B", 0.36));
      cone.addColorStop(1, hexToRgba("#02080E", 0.55));
      ctx.fillStyle = cone;
      ctx.fillRect(0, 0, width, height);

      const bioRim = ctx.createRadialGradient(
        width * 0.16,
        height * 0.84,
        0,
        width * 0.18,
        height * 0.84,
        maxR * 0.52
      );
      bioRim.addColorStop(0, hexToRgba(style.accent2, clamp(0.16 * beatBoost, 0, 0.24)));
      bioRim.addColorStop(1, hexToRgba(style.bg, 0));
      ctx.fillStyle = bioRim;
      ctx.fillRect(0, 0, width, height);
      break;
    }

    case "siracusa-noir": {
      // 35mm neo-noir smoky key spotlight + crimson velvet rim flare
      const g = ctx.createRadialGradient(cx * 0.88, cy * 0.78, 0, cx, cy, maxR * 0.96);
      g.addColorStop(0, hexToRgba(style.surface, 0.54));
      g.addColorStop(0.52, hexToRgba(style.accent, clamp(0.14 * beatBoost, 0, 0.24)));
      g.addColorStop(1, hexToRgba("#030305", 0.62));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      const goldRim = ctx.createRadialGradient(
        width * 0.86,
        height * 0.18,
        0,
        width * 0.86,
        height * 0.18,
        maxR * 0.48
      );
      goldRim.addColorStop(0, hexToRgba(style.accent2, clamp(0.14 * beatBoost, 0, 0.22)));
      goldRim.addColorStop(1, hexToRgba(style.bg, 0));
      ctx.fillStyle = goldRim;
      ctx.fillRect(0, 0, width, height);
      break;
    }

    case "yan-cartography": {
      // Painterly celadon jade mountain mist dome + warm cinnabar lantern horizon glow
      const g = ctx.createRadialGradient(cx, cy * 0.84, 0, width * 0.5, height * 0.5, maxR * 0.95);
      g.addColorStop(0, hexToRgba(style.accent2, clamp(0.19 * beatBoost, 0, 0.3)));
      g.addColorStop(0.5, hexToRgba(style.surface, 0.44));
      g.addColorStop(1, hexToRgba("#080E0B", 0.56));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      const cinnabarGlow = ctx.createRadialGradient(
        width * 0.8,
        height * 0.24,
        0,
        width * 0.8,
        height * 0.24,
        maxR * 0.52
      );
      cinnabarGlow.addColorStop(0, hexToRgba(style.accent, clamp(0.15 * beatBoost, 0, 0.24)));
      cinnabarGlow.addColorStop(1, hexToRgba(style.bg, 0));
      ctx.fillStyle = cinnabarGlow;
      ctx.fillRect(0, 0, width, height);
      break;
    }

    case "victoria-brass": {
      // Royal opera golden stage footlight + deep burgundy velvet upper canopy
      const g = ctx.createRadialGradient(
        width * 0.5,
        height * 0.92,
        0,
        width * 0.5,
        height * 0.55,
        maxR * 0.98
      );
      g.addColorStop(0, hexToRgba(style.accent, clamp(0.24 * beatBoost, 0, 0.34)));
      g.addColorStop(0.45, hexToRgba(style.accent2, 0.16));
      g.addColorStop(1, hexToRgba("#090305", 0.58));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
      break;
    }

    case "sami-aurora": {
      // Vivid dual-band boreal emerald & violet aurora sky curtain
      const g = ctx.createLinearGradient(0, 0, width, height);
      g.addColorStop(0, hexToRgba(style.accent, clamp(0.24 * beatBoost, 0, 0.36)));
      g.addColorStop(0.46, hexToRgba(style.accent2, clamp(0.19 * beatBoost, 0, 0.3)));
      g.addColorStop(1, hexToRgba("#03090B", 0.54));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      const zenith = ctx.createRadialGradient(
        width * 0.5 + Math.sin(t60 * 0.25) * width * 0.12,
        height * 0.16,
        0,
        width * 0.5,
        height * 0.25,
        maxR * 0.7
      );
      zenith.addColorStop(0, hexToRgba(style.accent, clamp(0.18 * beatBoost, 0, 0.28)));
      zenith.addColorStop(1, hexToRgba(style.bg, 0));
      ctx.fillStyle = zenith;
      ctx.fillRect(0, 0, width, height);
      break;
    }

    case "kazimierz-arena": {
      // Dramatic twin neon stadium floods (amber-gold zenith + electric magenta flank)
      const g = ctx.createRadialGradient(
        width * 0.5,
        height * 0.14,
        0,
        width * 0.5,
        height * 0.5,
        maxR * 0.94 * pulse
      );
      g.addColorStop(0, hexToRgba(style.accent, clamp(0.24 * beatBoost, 0, 0.36)));
      g.addColorStop(0.48, hexToRgba(style.accent2, clamp(0.15 * beatBoost, 0, 0.24)));
      g.addColorStop(1, hexToRgba("#05030B", 0.58));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
      break;
    }

    case "endfield-industrial":
    case "prts-tactical":
    default: {
      // Sculpted cold-steel monolith spotlight + cyan/volt industrial rim bounce
      const g = ctx.createRadialGradient(cx, cy * 0.86, 0, width * 0.5, height * 0.5, maxR * 0.94);
      g.addColorStop(0, hexToRgba(style.surface, 0.6));
      g.addColorStop(0.5, hexToRgba(style.accent2, clamp(0.12 * beatBoost, 0, 0.22)));
      g.addColorStop(1, hexToRgba("#05070A", 0.58));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      const accentBounce = ctx.createRadialGradient(
        width * 0.84,
        height * 0.86,
        0,
        width * 0.84,
        height * 0.86,
        maxR * 0.54
      );
      accentBounce.addColorStop(0, hexToRgba(style.accent, clamp(0.14 * beatBoost, 0, 0.22)));
      accentBounce.addColorStop(1, hexToRgba(style.bg, 0));
      ctx.fillStyle = accentBounce;
      ctx.fillRect(0, 0, width, height);
      break;
    }
  }

  ctx.restore();
}

function renderMacroPosterSkeleton(
  ctx: CanvasRenderingContext2D,
  plan: ArkWorldPlan,
  style: ArkArtStyleSpec,
  musicTime: number,
  t60: number,
  blueprintDensity: number,
  camX?: number,
  camY?: number,
  cullRadius?: number
): void {
  const { bounds, chorusHub, edges } = plan;
  const density = clamp(blueprintDensity, 0.2, 1.5);
  const farArch: string = style.farArchitecture;

  ctx.save();

  switch (farArch) {
    case "orbital-rings": {
      // RL-02: Hohmann twin-ellipse ephemeris hub + ecliptic meridian axis
      ctx.strokeStyle = hexToRgba(style.muted, 0.16 * density);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(bounds.minX - 600, chorusHub.y);
      ctx.lineTo(bounds.maxX + 600, chorusHub.y);
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(style.accent, 0.28);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(
        chorusHub.x,
        chorusHub.y,
        chorusHub.radius * 1.45,
        chorusHub.radius * 0.62,
        0.28 + t60 * 0.03,
        0,
        Math.PI * 2
      );
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(style.accent2, 0.24);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(
        chorusHub.x,
        chorusHub.y,
        chorusHub.radius * 1.12,
        chorusHub.radius * 0.48,
        -0.46 - t60 * 0.025,
        0,
        Math.PI * 2
      );
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(style.muted, 0.22);
      ctx.setLineDash([6, 10]);
      ctx.beginPath();
      ctx.arc(chorusHub.x, chorusHub.y, chorusHub.radius * 0.34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const orbitAngle = t60 * 0.42;
      const px = chorusHub.x + Math.cos(orbitAngle) * chorusHub.radius * 1.45;
      const py = chorusHub.y + Math.sin(orbitAngle) * chorusHub.radius * 0.62;
      ctx.fillStyle = hexToRgba(style.accent, 0.72);
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "redacted-archive": {
      // BBL-03: Red-ink archival index tree + editorial spine rules
      ctx.strokeStyle = hexToRgba(style.accent, 0.24 * density);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(chorusHub.x, bounds.minY - 500);
      ctx.lineTo(chorusHub.x, bounds.maxY + 500);
      ctx.moveTo(bounds.minX - 500, chorusHub.y);
      ctx.lineTo(bounds.maxX + 500, chorusHub.y);
      ctx.stroke();

      // Index tree branch ticks along spine
      ctx.strokeStyle = hexToRgba(style.ink, 0.2);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let k = -4; k <= 4; k += 1) {
        if (k === 0) continue;
        const ty = chorusHub.y + k * 240;
        const dir = k % 2 === 0 ? 1 : -1;
        ctx.moveTo(chorusHub.x, ty);
        ctx.lineTo(chorusHub.x + dir * 160, ty);
        ctx.lineTo(chorusHub.x + dir * 160, ty + 28);
      }
      ctx.stroke();

      // Double archival ring stamp around hub
      ctx.strokeStyle = hexToRgba(style.accent, 0.34);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(chorusHub.x, chorusHub.y, chorusHub.radius * 0.92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(style.ink, 0.22);
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(chorusHub.x, chorusHub.y, chorusHub.radius * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case "holo-grid": {
      // EF-04: Isometric industrial bus hub + chamfered power rails
      ctx.strokeStyle = hexToRgba(style.accent2, 0.22 * density);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(bounds.minX - 600, chorusHub.y - 12);
      ctx.lineTo(bounds.maxX + 600, chorusHub.y - 12);
      ctx.moveTo(bounds.minX - 600, chorusHub.y + 12);
      ctx.lineTo(bounds.maxX + 600, chorusHub.y + 12);
      ctx.moveTo(chorusHub.x, bounds.minY - 600);
      ctx.lineTo(chorusHub.x, bounds.maxY + 600);
      ctx.stroke();

      // Hexagonal isometric bus hub
      ctx.strokeStyle = hexToRgba(style.accent, 0.3);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const hx = chorusHub.x + Math.cos(a) * chorusHub.radius;
        const hy = chorusHub.y + Math.sin(a) * chorusHub.radius;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();

      // V15 Faceted diamond crystal anchor core (replacing raw square fillRect)
      ctx.fillStyle = hexToRgba(style.accent, 0.35);
      ctx.beginPath();
      ctx.moveTo(chorusHub.x, chorusHub.y - 20);
      ctx.lineTo(chorusHub.x + 20, chorusHub.y);
      ctx.lineTo(chorusHub.x, chorusHub.y + 20);
      ctx.lineTo(chorusHub.x - 20, chorusHub.y);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "noir-curtain": {
      // SRC-04: Minimal 0.7px crimson diagonal sightline with ZERO radar/cross
      ctx.strokeStyle = hexToRgba(style.accent, 0.55);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(bounds.minX - 600, bounds.maxY + 600);
      ctx.lineTo(bounds.maxX + 600, bounds.minY - 600);
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(style.ink, 0.14);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(chorusHub.x, chorusHub.y, chorusHub.radius * 0.95, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case "topo-contours": {
      // YAN-05: Mountain elevation peak contours + stone steles
      ctx.strokeStyle = hexToRgba(style.accent2, 0.2 * density);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(bounds.minX - 500, chorusHub.y);
      ctx.lineTo(bounds.maxX + 500, chorusHub.y);
      ctx.stroke();

      for (let ring = 1; ring <= 4; ring += 1) {
        const rad = chorusHub.radius * (0.34 + ring * 0.24);
        ctx.strokeStyle =
          ring % 2 === 0 ? hexToRgba(style.accent2, 0.28) : hexToRgba(style.muted, 0.18);
        ctx.lineWidth = ring === 4 ? 1.6 : 1.0;
        ctx.beginPath();
        for (let s = 0; s <= 40; s += 1) {
          const theta = (s / 40) * Math.PI * 2;
          const mod = 1 + 0.12 * Math.sin(theta * 3 + ring * 0.6) + 0.06 * Math.cos(theta * 5);
          const px = chorusHub.x + Math.cos(theta) * rad * mod;
          const py = chorusHub.y + Math.sin(theta) * rad * 0.74 * mod;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }

      // V15 Flanking carved circular seal medallions (replacing rectangular plinth strokeRect)
      ctx.strokeStyle = hexToRgba(style.accent, 0.36);
      ctx.lineWidth = 1.4;
      for (const side of [-1, 1] as const) {
        const mx = chorusHub.x + side * chorusHub.radius * 0.88;
        ctx.beginPath();
        ctx.arc(mx, chorusHub.y, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(mx, chorusHub.y, 13, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case "stained-glass-cathedral": {
      // LTR-06: 12-ray gilded rose star hub
      ctx.strokeStyle = hexToRgba(style.accent, 0.24 * density);
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(chorusHub.x, bounds.minY - 500);
      ctx.lineTo(chorusHub.x, bounds.maxY + 500);
      ctx.moveTo(bounds.minX - 500, chorusHub.y);
      ctx.lineTo(bounds.maxX + 500, chorusHub.y);
      ctx.stroke();

      // 12 radiating gilded rose rays
      ctx.strokeStyle = hexToRgba(style.accent, 0.32);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        const innerR = i % 2 === 0 ? 22 : 42;
        const outerR = chorusHub.radius * (i % 2 === 0 ? 1.25 : 0.95);
        ctx.moveTo(chorusHub.x + Math.cos(a) * innerR, chorusHub.y + Math.sin(a) * innerR);
        ctx.lineTo(chorusHub.x + Math.cos(a) * outerR, chorusHub.y + Math.sin(a) * outerR);
      }
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(style.accent2, 0.28);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(chorusHub.x, chorusHub.y, chorusHub.radius * 0.86, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case "abyssal-sonar": {
      // AEG-07: Bathymetric trench epicenter + concentric isobath pressure rings
      ctx.strokeStyle = hexToRgba(style.accent, 0.22 * density);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(bounds.minX - 500, chorusHub.y);
      ctx.lineTo(bounds.maxX + 500, chorusHub.y);
      for (let tx = bounds.minX - 300; tx <= bounds.maxX + 300; tx += 180) {
        ctx.moveTo(tx, chorusHub.y - 8);
        ctx.lineTo(tx, chorusHub.y + 8);
      }
      ctx.stroke();

      for (let r = 1; r <= 3; r += 1) {
        ctx.strokeStyle = r === 2 ? hexToRgba(style.accent2, 0.28) : hexToRgba(style.accent, 0.24);
        ctx.lineWidth = r === 1 ? 1.6 : 1.1;
        ctx.beginPath();
        ctx.arc(chorusHub.x, chorusHub.y, chorusHub.radius * (0.38 * r), 0, Math.PI * 2);
        ctx.stroke();
      }

      // Faint sweeping sonar bearing arc
      const sonarAng = t60 * 0.28;
      ctx.strokeStyle = hexToRgba(style.accent, 0.38);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(chorusHub.x, chorusHub.y, chorusHub.radius * 1.15, sonarAng, sonarAng + 0.55);
      ctx.stroke();
      break;
    }

    case "glacier-peaks": {
      // KJR-08: Alpine ridge contour baseline + faceted Karlan glacier prism hub
      ctx.strokeStyle = hexToRgba(style.accent, 0.28 * density);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(bounds.minX - 500, chorusHub.y);
      ctx.lineTo(bounds.maxX + 500, chorusHub.y);
      ctx.stroke();

      // Faceted diamond crystal + outer glacial triangle peaks
      ctx.strokeStyle = hexToRgba(style.ink, 0.24);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(chorusHub.x, chorusHub.y - chorusHub.radius * 1.15);
      ctx.lineTo(chorusHub.x + chorusHub.radius * 0.95, chorusHub.y + chorusHub.radius * 0.65);
      ctx.lineTo(chorusHub.x - chorusHub.radius * 0.95, chorusHub.y + chorusHub.radius * 0.65);
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(style.accent2, 0.26);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(chorusHub.x, chorusHub.y, chorusHub.radius * 0.52, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case "clockwork-cathedral": {
      // VIC-09: Victorian brass escapement hub + 12 Roman-hour radial ticks
      ctx.strokeStyle = hexToRgba(style.accent, 0.24 * density);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(chorusHub.x, bounds.minY - 500);
      ctx.lineTo(chorusHub.x, bounds.maxY + 500);
      ctx.moveTo(bounds.minX - 500, chorusHub.y);
      ctx.lineTo(bounds.maxX + 500, chorusHub.y);
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(style.accent, 0.34);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(chorusHub.x, chorusHub.y, chorusHub.radius * 0.98, 0, Math.PI * 2);
      ctx.arc(chorusHub.x, chorusHub.y, chorusHub.radius * 0.64, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2 + t60 * 0.04;
        ctx.moveTo(
          chorusHub.x + Math.cos(a) * chorusHub.radius * 0.64,
          chorusHub.y + Math.sin(a) * chorusHub.radius * 0.64
        );
        ctx.lineTo(
          chorusHub.x + Math.cos(a) * chorusHub.radius * 1.1,
          chorusHub.y + Math.sin(a) * chorusHub.radius * 1.1
        );
      }
      ctx.stroke();
      break;
    }

    case "boreal-aurora": {
      // SAM-10: Flowing geomagnetic aurora wave ribbon + carved Sami octagonal rune hub
      ctx.strokeStyle = hexToRgba(style.accent, 0.26 * density);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = bounds.minX - 400; x <= bounds.maxX + 400; x += 120) {
        const py = chorusHub.y + Math.sin(x * 0.002 + t60 * 0.25) * 85;
        if (x === bounds.minX - 400) ctx.moveTo(x, py);
        else ctx.lineTo(x, py);
      }
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(style.accent2, 0.3);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        const px = chorusHub.x + Math.cos(a) * chorusHub.radius * 0.92;
        const py = chorusHub.y + Math.sin(a) * chorusHub.radius * 0.92;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      break;
    }

    case "arena-beams": {
      // KZM-11: Crossing stadium spotlight axes + octagonal tournament ring
      ctx.strokeStyle = hexToRgba(style.accent2, 0.22 * density);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(bounds.minX - 500, bounds.minY - 500);
      ctx.lineTo(bounds.maxX + 500, bounds.maxY + 500);
      ctx.moveTo(bounds.minX - 500, bounds.maxY + 500);
      ctx.lineTo(bounds.maxX + 500, bounds.minY - 500);
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(style.accent, 0.36);
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(chorusHub.x, chorusHub.y, chorusHub.radius * 1.05, 0, Math.PI * 2);
      ctx.stroke();
      // V15 Luminous 4-point arena starburst core (replacing raw square fillRect)
      ctx.fillStyle = hexToRgba(style.accent2, 0.34);
      ctx.beginPath();
      ctx.moveTo(chorusHub.x, chorusHub.y - 22);
      ctx.lineTo(chorusHub.x + 7, chorusHub.y - 7);
      ctx.lineTo(chorusHub.x + 22, chorusHub.y);
      ctx.lineTo(chorusHub.x + 7, chorusHub.y + 7);
      ctx.lineTo(chorusHub.x, chorusHub.y + 22);
      ctx.lineTo(chorusHub.x - 7, chorusHub.y + 7);
      ctx.lineTo(chorusHub.x - 22, chorusHub.y);
      ctx.lineTo(chorusHub.x - 7, chorusHub.y - 7);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "octahedron":
    default: {
      // PRTS-01: Originium radar + cross axes
      ctx.strokeStyle = hexToRgba(style.muted, (style.isLight ? 0.24 : 0.18) * density);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bounds.minX - 600, 0);
      ctx.lineTo(bounds.maxX + 600, 0);
      ctx.moveTo(0, bounds.minY - 600);
      ctx.lineTo(0, bounds.maxY + 600);
      ctx.stroke();

      drawRegistrationCross(ctx, 0, 0, 38, 10, hexToRgba(style.accent, 0.7), 2);

      drawOriginiumRhombus(ctx, chorusHub.x, chorusHub.y, chorusHub.radius, {
        stroke: hexToRgba(style.accent, style.isLight ? 0.32 : 0.22),
        innerStroke: hexToRgba(style.accent2, style.isLight ? 0.24 : 0.16),
        lineWidth: 2.0,
        hollowCore: true,
        radarSweepRad: t60 * 0.32,
      });

      ctx.strokeStyle = hexToRgba(style.muted, style.isLight ? 0.2 : 0.14);
      ctx.lineWidth = 1.3;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.arc(chorusHub.x, chorusHub.y, chorusHub.radius * 1.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }
  }

  const hasEdgeCull =
    camX !== undefined && camY !== undefined && cullRadius !== undefined && cullRadius > 0;
  const edgePad = hasEdgeCull ? cullRadius + 640 : Infinity;

  for (const edge of edges) {
    // V24 Frustum cull offscreen edges: skips ~90-95% of distant song traces while zoomed in (zero visible change!)
    if (hasEdgeCull && edge.points.length >= 2) {
      const p0 = edge.points[0]!;
      const pN = edge.points[edge.points.length - 1]!;
      const minEx = Math.min(p0[0], pN[0]);
      const maxEx = Math.max(p0[0], pN[0]);
      const minEy = Math.min(p0[1], pN[1]);
      const maxEy = Math.max(p0[1], pN[1]);
      if (
        maxEx < camX! - edgePad ||
        minEx > camX! + edgePad ||
        maxEy < camY! - edgePad ||
        minEy > camY! + edgePad
      ) {
        continue;
      }
    }

    const isLit = musicTime >= edge.tActivate - 0.24;
    const arrivalP = clamp((musicTime - (edge.tActivate - 0.24)) / 0.55, 0, 1);
    const travelingCycle = isLit ? (t60 * 0.44 + edge.fromIndex * 0.31) % 1.55 : -1;
    const activePulse =
      arrivalP > 0 && arrivalP < 1
        ? arrivalP
        : travelingCycle >= 0 && travelingCycle < 1
          ? travelingCycle
          : undefined;
    drawStyledTrace(ctx, edge.points, style, isLit, activePulse);

    // Traveling energy / ink / light pulse bead along active trace connections (strictly source-over)
    if (isLit && activePulse !== undefined && edge.points.length >= 2) {
      let totalLen = 0;
      for (let i = 0; i < edge.points.length - 1; i += 1) {
        totalLen += Math.hypot(
          edge.points[i + 1]![0] - edge.points[i]![0],
          edge.points[i + 1]![1] - edge.points[i]![1]
        );
      }
      if (totalLen > 1) {
        let targetDist = activePulse * totalLen;
        let hx = edge.points[0]![0];
        let hy = edge.points[0]![1];
        for (let i = 0; i < edge.points.length - 1; i += 1) {
          const [ax, ay] = edge.points[i]!;
          const [bx, by] = edge.points[i + 1]!;
          const segLen = Math.hypot(bx - ax, by - ay);
          if (targetDist <= segLen || i === edge.points.length - 2) {
            const frac = segLen > 0.001 ? clamp(targetDist / segLen, 0, 1) : 0;
            hx = ax + (bx - ax) * frac;
            hy = ay + (by - ay) * frac;
            break;
          }
          targetDist -= segLen;
        }
        ctx.fillStyle = hexToRgba(style.accent, style.isLight ? 0.55 : 0.78);
        ctx.beginPath();
        ctx.arc(hx, hy, style.isLight ? 4.2 : 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = hexToRgba(style.accent2, style.isLight ? 0.38 : 0.55);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(hx, hy, style.isLight ? 8.5 : 10.5, 0, Math.PI * 2);
        ctx.stroke();

        // Secondary trailing harmonic micro-bead along active welded trace (strictly source-over, zero blur)
        const trailP = (activePulse + 0.88) % 1;
        let trailDist = trailP * totalLen;
        let tx = edge.points[0]![0];
        let ty = edge.points[0]![1];
        for (let i = 0; i < edge.points.length - 1; i += 1) {
          const [ax, ay] = edge.points[i]!;
          const [bx, by] = edge.points[i + 1]!;
          const segLen = Math.hypot(bx - ax, by - ay);
          if (trailDist <= segLen || i === edge.points.length - 2) {
            const frac = segLen > 0.001 ? clamp(trailDist / segLen, 0, 1) : 0;
            tx = ax + (bx - ax) * frac;
            ty = ay + (by - ay) * frac;
            break;
          }
          trailDist -= segLen;
        }
        ctx.fillStyle = hexToRgba(style.accent2, style.isLight ? 0.36 : 0.52);
        ctx.beginPath();
        ctx.arc(tx, ty, style.isLight ? 2.4 : 3.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}

interface WorldSceneRenderParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  plan: ArkWorldPlan;
  style: ArkArtStyleSpec;
  cam: ArkCameraState;
  audioFrame: ArkAudioFrame;
  lyricMusicTime: number;
  t60: number;
  t12: number;
  settings: ArknightsCanvasSettings;
  worldBaseScale: number;
  depthStrength: number;
  reducedMotion: boolean;
  measureCache: ArkTextMeasureCache;
  allowedPolarityNodeIndices: Set<number>;
  coverPlate: HTMLCanvasElement | null;
  secondaryCoverPlate?: HTMLCanvasElement | null;
  coverCrossfadeAlpha?: number;
  typeMaskCanvas: HTMLCanvasElement | null;
  atmosphereCacheOwner?: {
    atmosphereCaches: Map<string, HTMLCanvasElement>;
    backdropCaches: Map<string, CompositedBackdropCacheEntry>;
    frameCounter: number;
  };
  skipBackgroundFill?: boolean;
  /** True on the outgoing clipped half of a dual-clip cut to avoid drawing duplicate ambient motes/foreground. */
  isSecondaryClipPass?: boolean;
}

const BACKDROP_CACHE_MAX_W = 960;
const BACKDROP_CACHE_MAX_H = 540;
const BACKDROP_OVERSCAN_RATIO = 0.08;

function renderCompositedBackdropCached(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: ArkArtStyleSpec,
  cam: ArkCameraState,
  audioFrame: ArkAudioFrame,
  t60: number,
  coverPlate: HTMLCanvasElement | null,
  coverEnabled: boolean,
  sceneVariant: number,
  section: string,
  skipBackgroundFill: boolean,
  chorusHub: { x: number; y: number; radius: number },
  owner?: {
    atmosphereCaches: Map<string, HTMLCanvasElement>;
    backdropCaches: Map<string, CompositedBackdropCacheEntry>;
    frameCounter: number;
  }
): boolean {
  const canCache =
    owner &&
    typeof document !== "undefined" &&
    typeof document.createElement === "function" &&
    typeof ctx.drawImage === "function";

  if (canCache) {
    const aspect = width / Math.max(1, height);
    let bw = Math.min(Math.max(120, Math.round(width * 0.68)), BACKDROP_CACHE_MAX_W);
    let bh = Math.max(68, Math.round(bw / Math.max(0.25, aspect)));
    if (bh > BACKDROP_CACHE_MAX_H) {
      bh = BACKDROP_CACHE_MAX_H;
      bw = Math.max(120, Math.round(bh * aspect));
    }

    const shotSlot = ((Math.floor(sceneVariant) % 4) + 4) % 4;
    const key = `${style.id}`;
    let entry = owner.backdropCaches.get(key);
    // V25 Zero-Judder Baking: bake bg + atmosphere + scenic skyline + Far-Plane ONCE per (style, shotSlot, section, coverPlate, size)!
    const needsRefresh =
      !entry ||
      entry.w !== bw ||
      entry.h !== bh ||
      entry.shotSlot !== shotSlot ||
      entry.section !== section ||
      entry.coverRef !== coverPlate ||
      entry.coverEnabled !== coverEnabled;

    if (needsRefresh) {
      const offCanvas = entry?.canvas ?? document.createElement("canvas");
      if (offCanvas.width !== bw || offCanvas.height !== bh) {
        offCanvas.width = bw;
        offCanvas.height = bh;
      }
      const bctx = offCanvas.getContext("2d");
      if (
        bctx &&
        typeof bctx.fillRect === "function" &&
        typeof bctx.createRadialGradient === "function" &&
        typeof bctx.createLinearGradient === "function"
      ) {
        bctx.save();
        bctx.globalCompositeOperation = "source-over";
        bctx.globalAlpha = 1;
        bctx.fillStyle = style.bg;
        bctx.fillRect(0, 0, bw, bh);
        bctx.restore();
        const neutralCam: ArkCameraState = { ...cam, x: 0, y: 0, zoom: 1, rotation: 0 };
        const neutralAudio: ArkAudioFrame = {
          ...audioFrame,
          subBass: 0.28,
          beatPulse: 0.18,
        };
        renderCinematicAtmosphere(bctx, bw, bh, style, neutralCam, neutralAudio, 0, owner);
        renderScenicCinemaBackdrop(
          bctx,
          bw,
          bh,
          style,
          neutralCam,
          neutralAudio,
          t60,
          coverPlate,
          coverEnabled,
          sceneVariant,
          section
        );
        // Fold heavy Plane 0 Far Architectural Space into the cached overscan backdrop (0.0ms/frame during playback!)
        const bakeBaseScale = Math.min(bw / ARK_GRID.refWidth, bh / ARK_GRID.refHeight);
        bctx.save();
        applyPlaneTransform(bctx, bw, bh, bakeBaseScale, neutralCam, 0.48, 0.25);
        renderCameraAnchoredFarPlane(bctx, neutralCam, style, chorusHub, 0, 0.24, 0.16, 1);
        bctx.restore();
        if (!entry && owner.backdropCaches.size >= 12) {
          const oldest = owner.backdropCaches.keys().next().value;
          if (oldest !== undefined) owner.backdropCaches.delete(oldest);
        }
        entry = {
          canvas: offCanvas,
          w: bw,
          h: bh,
          shotSlot,
          section,
          coverRef: coverPlate,
          coverEnabled,
          lastFrame: owner.frameCounter,
        };
        owner.backdropCaches.set(key, entry);
      }
    }

    if (entry) {
      // True 60fps silky GPU overscan parallax pan (1 single drawImage, ZERO 20Hz spikes!)
      const padX = width * BACKDROP_OVERSCAN_RATIO;
      const padY = height * BACKDROP_OVERSCAN_RATIO;
      const panX = clamp(-cam.x * 0.014, -padX * 0.85, padX * 0.85);
      const panY = clamp(-cam.y * 0.01, -padY * 0.85, padY * 0.85);
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.drawImage(entry.canvas, -padX + panX, -padY + panY, width + padX * 2, height + padY * 2);
      ctx.restore();
      return true;
    }
  }

  // Fallback for headless/jsdom environments without offscreen gradient support
  if (!skipBackgroundFill) {
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = style.bg;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
  renderCinematicAtmosphere(ctx, width, height, style, cam, audioFrame, t60, owner);
  renderScenicCinemaBackdrop(
    ctx,
    width,
    height,
    style,
    cam,
    audioFrame,
    t60,
    coverPlate,
    coverEnabled,
    sceneVariant,
    section
  );
  return false;
}

// ---------------------------------------------------------------------------
// V27 GPU-Resident Volumetric Light Shaft & Optical Depth Bokeh Sprite Caches
// (Strictly NO `{ willReadFrequently: true }` — pure VRAM-to-VRAM `drawImage` at 60fps!)
// ---------------------------------------------------------------------------

const volumetricShaftSpriteCache = new Map<string, HTMLCanvasElement>();
const bokehOrbSpriteCache = new Map<string, HTMLCanvasElement>();

function getOrCreateVolumetricShaftSprite(
  accent: string,
  accent2: string,
  isLight: boolean
): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const key = `${accent}|${accent2}|${isLight ? "L" : "D"}`;
  const existing = volumetricShaftSpriteCache.get(key);
  if (existing) return existing;

  const w = 64;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d");
  if (!c || typeof c.createLinearGradient !== "function") return null;

  // Horizontal Gaussian-like soft cross-section
  const hGrad = c.createLinearGradient(0, 0, w, 0);
  const coreCol = isLight ? "#FFFFFF" : accent;
  const edgeCol = isLight ? accent : accent2;
  hGrad.addColorStop(0, hexToRgba(edgeCol, 0));
  hGrad.addColorStop(0.22, hexToRgba(edgeCol, isLight ? 0.16 : 0.24));
  hGrad.addColorStop(0.5, hexToRgba(coreCol, isLight ? 0.34 : 0.44));
  hGrad.addColorStop(0.78, hexToRgba(edgeCol, isLight ? 0.16 : 0.24));
  hGrad.addColorStop(1, hexToRgba(edgeCol, 0));
  c.fillStyle = hGrad;
  c.fillRect(0, 0, w, h);

  // Longitudinal fade-in / fade-out mask via destination-in
  c.globalCompositeOperation = "destination-in";
  const vGrad = c.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0, "rgba(0,0,0,0)");
  vGrad.addColorStop(0.18, "rgba(0,0,0,0.92)");
  vGrad.addColorStop(0.55, "rgba(0,0,0,0.68)");
  vGrad.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = vGrad;
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = "source-over";

  if (volumetricShaftSpriteCache.size >= 24) {
    const oldest = volumetricShaftSpriteCache.keys().next().value;
    if (oldest !== undefined) volumetricShaftSpriteCache.delete(oldest);
  }
  volumetricShaftSpriteCache.set(key, canvas);
  return canvas;
}

function getOrCreateBokehOrbSprite(color: string, isLight: boolean): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const key = `${color}|${isLight ? "L" : "D"}`;
  const existing = bokehOrbSpriteCache.get(key);
  if (existing) return existing;

  const size = 96;
  const half = size * 0.5;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext("2d");
  if (!c || typeof c.createRadialGradient !== "function") return null;

  // Anamorphic cinema bokeh disc: creamy translucent core + delicate brighter optical edge ring
  const rad = c.createRadialGradient(half, half, 0, half, half, half);
  rad.addColorStop(0, hexToRgba(color, isLight ? 0.22 : 0.26));
  rad.addColorStop(0.62, hexToRgba(color, isLight ? 0.16 : 0.2));
  rad.addColorStop(0.84, hexToRgba(isLight ? "#FFFFFF" : color, isLight ? 0.36 : 0.42));
  rad.addColorStop(0.94, hexToRgba(color, isLight ? 0.08 : 0.1));
  rad.addColorStop(1, hexToRgba(color, 0));
  c.fillStyle = rad;
  c.fillRect(0, 0, size, size);

  if (bokehOrbSpriteCache.size >= 24) {
    const oldest = bokehOrbSpriteCache.keys().next().value;
    if (oldest !== undefined) bokehOrbSpriteCache.delete(oldest);
  }
  bokehOrbSpriteCache.set(key, canvas);
  return canvas;
}

function renderVolumetricLightShafts(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: ArkArtStyleSpec,
  t60: number,
  camPhase: number,
  audio: ArkAudioFrame,
  section: string
): void {
  const sprite = getOrCreateVolumetricShaftSprite(style.accent, style.accent2, style.isLight);
  if (!sprite) return;

  const isEnergetic = section === "chorus" || section === "bridge";
  const baseOpacity = style.isLight ? (isEnergetic ? 0.22 : 0.14) : isEnergetic ? 0.28 : 0.18;
  const beatLift = isEnergetic
    ? clamp(audio.beatPulse, 0, 1) * 0.11
    : clamp(audio.subBass, 0, 1) * 0.05;
  const diagLen = Math.hypot(width, height) * 1.18;

  ctx.save();
  // Light themes stay on source-over so highlights never blow out; dark themes use screen for luminous depth
  ctx.globalCompositeOperation = style.isLight ? "source-over" : "screen";
  for (let i = 0; i < 3; i += 1) {
    const sway = Math.sin(t60 * (0.19 + i * 0.06) + i * 2.1 + camPhase * 0.25);
    const anchorX = width * (0.16 + i * 0.34) + sway * width * 0.07;
    const anchorY = -height * 0.08;
    const angle = -0.34 + (i - 1) * 0.09 + sway * 0.035;
    const beamW = width * (0.13 + (i === 1 ? 0.06 : 0)) * (1 + clamp(audio.subBass, 0, 1) * 0.12);
    const shimmer = 0.72 + 0.28 * Math.sin(t60 * (0.45 + i * 0.17) + i * 1.7);
    ctx.globalAlpha = clamp((baseOpacity + beatLift) * shimmer, 0, 0.42);
    ctx.save();
    ctx.translate(anchorX, anchorY);
    ctx.rotate(angle);
    ctx.drawImage(sprite, -beamW * 0.5, 0, beamW, diagLen);
    ctx.restore();
  }
  ctx.restore();
}

function renderForegroundDepthBokehAndChorusBloom(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: ArkArtStyleSpec,
  t60: number,
  camPhase: number,
  audio: ArkAudioFrame,
  section: string
): void {
  const isEnergetic = section === "chorus" || section === "bridge";
  const orbPrimary = getOrCreateBokehOrbSprite(style.accent, style.isLight);
  const orbSecondary = getOrCreateBokehOrbSprite(style.accent2, style.isLight);

  if (orbPrimary && orbSecondary) {
    ctx.save();
    ctx.globalCompositeOperation = style.isLight ? "source-over" : "screen";
    const orbCount = isEnergetic ? 7 : 5;
    for (let i = 0; i < orbCount; i += 1) {
      const seed = style.id * 17 + i * 31;
      const speedX = 0.022 + (i % 3) * 0.009;
      const speedY = 0.015 + (i % 2) * 0.008;
      // Wrap smoothly across overscanned screen bounds with fast 1.45x foreground parallax
      const rawX = ((seed * 0.173) % 1) + t60 * speedX - camPhase * 0.09;
      const rawY = ((seed * 0.291) % 1) - t60 * speedY + Math.sin(t60 * 0.35 + i) * 0.04;
      const nx = (((rawX % 1.24) + 1.24) % 1.24) - 0.12;
      const ny = (((rawY % 1.24) + 1.24) % 1.24) - 0.12;
      const radius =
        (36 + (i % 4) * 20) *
        (Math.min(width, height) / 900) *
        (1 + clamp(audio.subBass, 0, 1) * 0.12);
      const pulse = 0.65 + 0.35 * Math.sin(t60 * (0.6 + i * 0.19) + seed);
      const alpha = (style.isLight ? 0.14 : 0.2) * pulse * (isEnergetic ? 1.22 : 0.88);
      ctx.globalAlpha = clamp(alpha, 0, 0.34);
      const sprite = i % 2 === 0 ? orbPrimary : orbSecondary;
      ctx.drawImage(sprite, nx * width - radius, ny * height - radius, radius * 2, radius * 2);
    }
    ctx.restore();
  }

  // Smart Chorus/Bridge beat-synced subtle outer rim bloom breath (zero blur, light-safe)
  const beat = clamp(audio.beatPulse, 0, 1);
  if (isEnergetic && beat > 0.18 && typeof ctx.createRadialGradient === "function") {
    const smoothBeat = smoothstep(0.18, 0.95, beat);
    const maxR = Math.hypot(width, height) * 0.56;
    const cx = width * 0.5;
    const cy = height * 0.5;
    const bloomAlpha = (style.isLight ? 0.09 : 0.16) * smoothBeat;
    ctx.save();
    ctx.globalCompositeOperation = style.isLight ? "source-over" : "screen";
    const grad = ctx.createRadialGradient(cx, cy, maxR * 0.58, cx, cy, maxR);
    grad.addColorStop(0, hexToRgba(style.accent, 0));
    grad.addColorStop(0.75, hexToRgba(style.accent, bloomAlpha * 0.45));
    grad.addColorStop(1, hexToRgba(style.accent2, bloomAlpha));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

function renderWorldSceneForStyle(p: WorldSceneRenderParams): void {
  const {
    ctx,
    width,
    height,
    plan,
    style,
    cam,
    audioFrame,
    lyricMusicTime,
    t60,
    t12,
    settings,
    worldBaseScale,
    depthStrength,
    reducedMotion,
    measureCache,
    allowedPolarityNodeIndices,
    coverPlate,
    secondaryCoverPlate,
    coverCrossfadeAlpha,
    typeMaskCanvas,
    atmosphereCacheOwner,
  } = p;

  // V25 Composited overscan backdrop (bg + atmosphere + cover fusion + scenic skyline + Far-Plane)
  const backdropActiveNode = cam.activeNodeIndex >= 0 ? plan.nodes[cam.activeNodeIndex] : undefined;
  const farPlaneBaked = renderCompositedBackdropCached(
    ctx,
    width,
    height,
    style,
    cam,
    audioFrame,
    t60,
    coverPlate,
    settings.coverArtPlate > 0.05,
    backdropActiveNode?.index ?? 0,
    backdropActiveNode?.section ?? "verse",
    Boolean(p.skipBackgroundFill),
    plan.chorusHub,
    atmosphereCacheOwner
  );

  // Plane 0: Camera-Anchored Far Architectural Space (only drawn live if not already folded into cached backdrop)
  const farProj = !farPlaneBaked ? projectPinholePlane(cam.zoom, 1100 * depthStrength) : null;
  if (farProj) {
    ctx.save();
    applyPlaneTransform(ctx, width, height, worldBaseScale, cam, farProj.scale, 0.25);
    renderCameraAnchoredFarPlane(
      ctx,
      cam,
      style,
      plan.chorusHub,
      t60,
      audioFrame.subBass,
      audioFrame.beatPulse,
      farProj.clipAlpha
    );
    ctx.restore();
  }

  // Far-depth ambient drift motes + V27 volumetric light shafts + flowing atmospheric silk ribbon (skip duplicate on outgoing dual-clip pass)
  const camPhase = clamp(cam.x * 0.00018 + cam.y * 0.00012, -24, 24);
  const activeSection = backdropActiveNode?.section ?? "verse";
  if (!reducedMotion && depthStrength > 0.1 && !p.isSecondaryClipPass) {
    renderVolumetricLightShafts(
      ctx,
      width,
      height,
      style,
      t60,
      camPhase,
      audioFrame,
      activeSection
    );

    ctx.save();
    ctx.globalAlpha = 0.42;
    drawAmbientDriftMotes(
      ctx,
      width,
      height,
      style.id,
      style.muted,
      style.accent2,
      style.accent,
      t60 * 0.45 + 11.7 + camPhase * 0.35,
      clamp(audioFrame.subBass * 0.5, 0, 0.8),
      style.isLight,
      false
    );
    ctx.restore();

    // Subtle flowing silk/calligraphic ribbon accent on depth plane (zero blur, zero gradients, light-safe)
    if (
      style.frameKind !== "laterano-liturgical" &&
      style.frameKind !== "siracusa-noir" &&
      width >= 480
    ) {
      const yShift = Math.sin(t60 * 0.28 + camPhase * 0.25) * height * 0.04;
      const amp = 14 + audioFrame.subBass * 10;
      const ribbonAlpha = style.isLight ? 0.18 : 0.22;
      drawFlowingSilkRibbon(
        ctx,
        -width * 0.04,
        height * 0.24 + yShift,
        width * 1.04,
        height * 0.32 - yShift * 0.6,
        amp,
        style.accent2,
        style.accent,
        t60 * 0.42 + camPhase * 0.2,
        ribbonAlpha
      );
      drawFlowingSilkRibbon(
        ctx,
        -width * 0.04,
        height * 0.78 - yShift * 0.7,
        width * 1.04,
        height * 0.7 + yShift * 0.5,
        amp * 0.82,
        style.accent,
        style.muted,
        t60 * 0.36 + 2.4 - camPhase * 0.18,
        ribbonAlpha * 0.8
      );
    }
  }

  // Plane 1: 8-Medium Differentiated Midground Grid / Watermarks (z = +420 * depthStrength)
  const midProj = projectPinholePlane(cam.zoom, 420 * depthStrength);
  if (midProj) {
    ctx.save();
    const midEffScale = applyPlaneTransform(
      ctx,
      width,
      height,
      worldBaseScale,
      cam,
      midProj.scale,
      0.55
    );
    renderStyleMidPlane(
      ctx,
      cam,
      midEffScale,
      width,
      height,
      style,
      plan.watermarks,
      settings.blueprintDensity,
      midProj.clipAlpha
    );
    ctx.restore();
  }

  // Plane 2: Main Infinite Poster Plane (z = 0 — traces + all 21 visible prototypes)
  const mainProj = projectPinholePlane(cam.zoom, 0);
  if (mainProj) {
    ctx.save();
    const mainEffScale = applyPlaneTransform(
      ctx,
      width,
      height,
      worldBaseScale,
      cam,
      mainProj.scale,
      1.0
    );

    const cullRadius = (Math.hypot(width, height) * 0.65) / Math.max(0.05, mainEffScale);
    renderMacroPosterSkeleton(
      ctx,
      plan,
      style,
      lyricMusicTime,
      t60,
      settings.blueprintDensity,
      cam.x,
      cam.y,
      cullRadius
    );
    const coverEnabled = settings.coverArtPlate > 0.05;
    const activeNode = cam.activeNodeIndex >= 0 ? plan.nodes[cam.activeNodeIndex] : undefined;

    // V23 Smart Neighbor Node Budget: when zoomed in (cam.zoom >= 0.45), render at most the 2 closest
    // adjacent neighbor nodes (plus any pre-lock/active node) instead of full-rendering 6-10 faded background cards!
    const neighbors: Array<{ node: (typeof plan.nodes)[number]; dist: number }> = [];
    for (const node of plan.nodes) {
      if (node.index === cam.activeNodeIndex) continue;
      const dist = Math.hypot(node.x - cam.x, node.y - cam.y);
      if (dist > cullRadius + Math.max(node.w, node.h) * 0.85) continue;
      neighbors.push({ node, dist });
    }
    if (cam.zoom >= 0.45 && neighbors.length > 2) {
      neighbors.sort((a, b) => a.dist - b.dist);
      neighbors.length = 2;
    }

    for (const { node } of neighbors) {
      const baseLifecycle = resolveNodeLifecycle(node, lyricMusicTime);
      const isOtherAct = activeNode !== undefined && node.actIndex !== activeNode.actIndex;
      const lifecycle = isOtherAct
        ? { ...baseLifecycle, opacity: baseLifecycle.opacity * 0.15 }
        : baseLifecycle;
      if (lifecycle.opacity < 0.03) continue;

      renderArknightsNode({
        ctx,
        node,
        lifecycle,
        palette: style,
        style,
        audio: audioFrame,
        t60,
        t12,
        musicTime: lyricMusicTime,
        boilFps: settings.boilFps,
        camZoom: cam.zoom,
        worldToScreenScale: mainEffScale,
        measureCache,
        reducedMotion,
        polarityFlashAllowed: false,
        coverPlate,
        secondaryCoverPlate,
        coverCrossfadeAlpha,
        coverArtPlateEnabled: coverEnabled,
        typeMaskCanvas,
      });
    }

    if (activeNode) {
      const lifecycle = resolveNodeLifecycle(activeNode, lyricMusicTime);
      const polarityFlashAllowed =
        activeNode.prototype === "POLARITY_SLAM" &&
        allowedPolarityNodeIndices.has(activeNode.index) &&
        isPolarityFlashActive(activeNode, lyricMusicTime, -Infinity, reducedMotion);

      renderArknightsNode({
        ctx,
        node: activeNode,
        lifecycle,
        palette: style,
        style,
        audio: audioFrame,
        t60,
        t12,
        musicTime: lyricMusicTime,
        boilFps: settings.boilFps,
        camZoom: cam.zoom,
        worldToScreenScale: mainEffScale,
        measureCache,
        reducedMotion,
        polarityFlashAllowed,
        coverPlate,
        secondaryCoverPlate,
        coverCrossfadeAlpha,
        coverArtPlateEnabled: coverEnabled,
        typeMaskCanvas,
      });
    }

    ctx.restore();
  }

  // Plane 3: 12-Medium Foreground Parallax Slices (z = -240 * depthStrength)
  if (depthStrength > 0.05 && !p.isSecondaryClipPass) {
    const fgProj = projectPinholePlane(cam.zoom, -240 * depthStrength);
    if (fgProj) {
      ctx.save();
      applyPlaneTransform(ctx, width, height, worldBaseScale, cam, fgProj.scale, 1.25);
      renderStyleForegroundPlane(ctx, cam, style, t60, fgProj.clipAlpha, reducedMotion);
      ctx.restore();
    }
  }

  // Screen-space living ambient drift motes + V27 foreground depth bokeh & chorus edge bloom (dual-depth camera parallax, light-safe, zero blur)
  if (!p.isSecondaryClipPass) {
    drawAmbientDriftMotes(
      ctx,
      width,
      height,
      style.id,
      style.ink,
      style.accent,
      style.accent2,
      t60 + (reducedMotion ? 0 : camPhase * 0.95),
      clamp(audioFrame.beatPulse * 0.65 + audioFrame.subBass * 0.35, 0, 1.2),
      style.isLight,
      reducedMotion
    );
    if (!reducedMotion && depthStrength > 0.05) {
      renderForegroundDepthBokehAndChorusBloom(
        ctx,
        width,
        height,
        style,
        t60,
        camPhase,
        audioFrame,
        activeSection
      );
    }
  }
}

// ---------------------------------------------------------------------------
// Main Effect Entry Point
// ---------------------------------------------------------------------------

export function drawArknightsKineticCanvas(effectCtx: EffectContext): void {
  const { ctx, width, height, data, time, musicTime: fallbackMusicTime, params } = effectCtx;
  if (!ctx || width <= 0 || height <= 0) return;

  preloadArkCanvasFonts();
  const settings = resolveSettings(params);
  const reducedMotion = getReducedMotion();
  const state = getRuntimeState(ctx);

  const frameTimeMs = Number.isFinite(time) ? time : 0;
  const dtSec =
    state.lastFrameTimeMs > 0
      ? clamp((frameTimeMs - state.lastFrameTimeMs) / 1000, 0.001, 0.12)
      : 1 / 60;
  state.lastFrameTimeMs = frameTimeMs;
  state.ambientTimeSec += dtSec;
  state.frameCounter += 1;
  const instFps = clamp(1 / Math.max(0.004, dtSec), 1, 240);
  state.smoothedFps = state.smoothedFps * 0.88 + instFps * 0.12;

  // Read live store state across audio, player, queue, playlist, lyricsSearch, lyricsCover, lyricSettings
  const audioStore = useAudioStore.getState();
  const playerStore = usePlayerStore.getState();
  const queueStore = useQueueStore.getState();
  const playlistStore = usePlaylistStore.getState();
  const lyricsSearchStore = useLyricsSearchStore.getState();
  const vizStore = useVisualizationStore.getState();
  const lyricsCoverStore = useLyricsCoverStore.getState();
  const lyricSettingsStore = useLyricSettingsStore.getState();
  const emotionStore = useEmotionStore.getState();
  const linerNotesStore = useLinerNotesStore.getState();

  const currentSong = audioStore.currentSong ?? playerStore.currentSong ?? null;
  const isPlaying = Boolean(audioStore.isPlaying ?? playerStore.isPlaying ?? false);
  const playbackRate = Number(
    (audioStore as unknown as { playbackRate?: number }).playbackRate ??
      (playerStore as unknown as { playbackRate?: number }).playbackRate ??
      1
  );
  const clockSnapshot = playbackClock.getSnapshot();
  const currentSongId = currentSong?.id ?? "";
  const hasLivePlaybackClock =
    isPlaying &&
    clockSnapshot.phase === "playing" &&
    Number.isFinite(clockSnapshot.currentTime) &&
    (clockSnapshot.targetSongId === currentSongId || clockSnapshot.currentTime > 0);
  const reportedMusicTime = hasLivePlaybackClock
    ? clockSnapshot.currentTime
    : Number.isFinite(audioStore.currentTime)
      ? audioStore.currentTime
      : Number.isFinite(fallbackMusicTime)
        ? fallbackMusicTime
        : 0;
  const duration = resolveDuration(
    currentSong?.duration,
    audioStore.duration,
    playerStore.duration
  );

  const songId = currentSong?.id ?? null;
  const songTitle = currentSong?.title ?? "TERRA INFINITE CANVAS";
  const songArtist = currentSong?.artist ?? "RHODES ISLAND // PRTS";
  const songAlbum = currentSong?.album ?? "";
  const queueMatch = songId ? queueStore.queue.find((s) => s.id === songId) : undefined;
  const playlistMatch = songId ? playlistStore.songs.find((s) => s.id === songId) : undefined;
  const searchCurrentLyrics = lyricsSearchStore.currentLyrics;
  const searchLyricsText =
    searchCurrentLyrics &&
    ((songId && lyricsSearchStore.currentSongId === songId) ||
      (songTitle &&
        searchCurrentLyrics.title.trim().toLowerCase() === songTitle.trim().toLowerCase()))
      ? searchCurrentLyrics.lyrics
      : "";

  const lyricsText =
    currentSong?.lyrics ||
    playerStore.currentSong?.lyrics ||
    queueMatch?.lyrics ||
    playlistMatch?.lyrics ||
    searchLyricsText ||
    "";
  const translationLyricsText =
    currentSong?.translationLyrics ||
    playerStore.currentSong?.translationLyrics ||
    queueMatch?.translationLyrics ||
    playlistMatch?.translationLyrics ||
    "";
  const transliterationLyricsText =
    currentSong?.transliterationLyrics ||
    playerStore.currentSong?.transliterationLyrics ||
    queueMatch?.transliterationLyrics ||
    playlistMatch?.transliterationLyrics ||
    "";
  const resolvedRawCoverUrl =
    (currentSong?.cover && !currentSong.cover.includes("default-cover") ? currentSong.cover : "") ||
    (playerStore.currentSong?.cover && !playerStore.currentSong.cover.includes("default-cover")
      ? playerStore.currentSong.cover
      : "") ||
    (queueMatch?.cover && !queueMatch.cover.includes("default-cover") ? queueMatch.cover : "") ||
    (playlistMatch?.cover && !playlistMatch.cover.includes("default-cover")
      ? playlistMatch.cover
      : "") ||
    currentSong?.cover ||
    "";

  const storedLyric = songId ? lyricsCoverStore.loadLyric(songId) : null;
  const storedCover = songId ? lyricsCoverStore.loadCover(songId) : null;

  if (currentSong && songId) {
    const hasMemoryLyrics =
      Boolean(storedLyric && storedLyric.lines.length > 0) || lyricsText.trim().length > 0;
    const needsLyrics = !hasMemoryLyrics && settings.lyricFillMode !== 2;
    const hasMemoryCover =
      Boolean(storedCover?.imageData) ||
      (Boolean(resolvedRawCoverUrl) && !resolvedRawCoverUrl.includes("default-cover"));
    const needsCover = !hasMemoryCover && settings.coverArtPlate > 0.05;
    if (needsLyrics || needsCover) {
      triggerLazyLyricsAndCoverHydration(
        state,
        {
          id: songId,
          title: currentSong.title || "",
          artist: currentSong.artist || "",
          album: currentSong.album || "",
          source: currentSong.source || "netease",
          cover: resolvedRawCoverUrl,
          duration,
        },
        needsLyrics,
        needsCover
      );
    }
  }
  const lyricOffset = Number.isFinite(lyricSettingsStore.lyricOffset)
    ? lyricSettingsStore.lyricOffset
    : 0;

  const emotionRaw =
    (songId ? emotionStore.emotionMap?.[songId] : null) ??
    emotionStore.realtimeCoordinates ??
    emotionStore.globalEmotion ??
    null;
  const emotion: ArkEmotionHint | null =
    emotionRaw && Number.isFinite(emotionRaw.x) && Number.isFinite(emotionRaw.y)
      ? { x: emotionRaw.x, y: emotionRaw.y }
      : null;

  const linerKey = `${songArtist || "未知"}-${songTitle || "未知"}`;
  const cachedLinerNote =
    (songId ? linerNotesStore.notes?.[songId] : undefined) ??
    linerNotesStore.notes?.[linerKey] ??
    null;

  const songIdentity = `${songId ?? "standby"}|${songTitle}|${songArtist}`;
  const songKey = [
    songIdentity,
    Math.round(duration),
    storedLyric?.lastModified ?? 0,
    storedLyric?.lines?.length ?? 0,
    lyricsText.length,
    hashString(lyricsText),
    translationLyricsText.length,
    hashString(translationLyricsText),
    transliterationLyricsText.length,
    settings.lyricFillMode,
    settings.styleMode ?? `legacy:${Math.round(settings.colorScheme)}`,
    cachedLinerNote ? hashString(cachedLinerNote) : 0,
    emotion ? `${Math.round(emotion.x * 10)}:${Math.round(emotion.y * 10)}` : "ne",
  ].join("|");

  // Rebuild world plan deterministically when song, async lyrics, or style mode change
  if (state.songKey !== songKey || !state.plan) {
    const isSameSongAsyncRefill = state.songIdentity === songIdentity && state.plan !== null;
    const prevWasInstrumental = state.plan?.instrumental ?? false;

    state.songIdentity = songIdentity;
    state.songKey = songKey;

    if (!isSameSongAsyncRefill) {
      // Truly new track -> reset playback clock & audio telemetry
      state.clock = createLyricPlaybackClock();
      state.smoothMusicTime = null;
      state.audio.reset();
      state.refillCut = null;
    }

    state.plan = buildArknightsWorldPlan({
      songId,
      title: songTitle,
      artist: songArtist,
      album: songAlbum,
      lyricsText,
      translationLyricsText,
      transliterationLyricsText,
      storedLyric,
      lyricFillMode: settings.lyricFillMode,
      cachedLinerNote,
      emotion,
      styleMode: settings.styleMode,
      colorScheme: settings.colorScheme,
      duration,
    });
    state.allowedPolarityNodeIndices = computeAllowedPolarityNodes(state.plan);
    // Keep warm text measurement cache across pure styleMode switches on the same song!
    if (!isSameSongAsyncRefill) {
      state.measureCache = createArkTextMeasureCache(getArkFontEpoch());
    }

    // Defer per-song font subset preloading out of the synchronous switch frame & skip if lyrics didn't change
    const fontTextKey = `${songIdentity}|${hashString(lyricsText)}|${hashString(translationLyricsText)}`;
    if (state.lastFontPreloadedTextKey !== fontTextKey) {
      state.lastFontPreloadedTextKey = fontTextKey;
      const fontSampleParts: string[] = [songTitle, songArtist];
      for (const node of state.plan.nodes) {
        if (node.text) fontSampleParts.push(node.text);
        if (node.translation) fontSampleParts.push(node.translation);
      }
      const sampleText = fontSampleParts.join("");
      if (typeof setTimeout === "function") {
        setTimeout(() => {
          preloadArkFontsForText(sampleText);
        }, 80);
      } else {
        preloadArkFontsForText(sampleText);
      }
    }

    // Seamless async lyrics refill: trigger a crisp W1 cut into the real-lyrics world without resetting clock!
    if (isSameSongAsyncRefill && prevWasInstrumental && !state.plan.instrumental) {
      state.refillCut = {
        fromStyleId: state.lastActiveStyleId,
        toStyleId: state.plan.styleSchedule.acts[0]?.styleId ?? state.lastActiveStyleId,
        elapsedSec: 0,
        durationSec: 0.54,
        kind: "W1",
      };
    }
  }

  // Advance active seamless refill cut timer if running
  if (state.refillCut) {
    state.refillCut.elapsedSec += dtSec;
    if (state.refillCut.elapsedSec >= state.refillCut.durationSec) {
      state.refillCut = null;
    }
  }

  // Auto-invalidate text measurement cache when Google Fonts finish loading
  const currentFontEpoch = getArkFontEpoch();
  if (state.measureCache.fontEpoch !== currentFontEpoch) {
    state.measureCache = createArkTextMeasureCache(currentFontEpoch);
  }

  // Advance 60fps continuous projectedMusicTime
  const tick = advanceLyricPlaybackClock(state.clock, {
    reportedMusicTime,
    frameTimeMs,
    isPlaying,
    playbackRate,
    duration,
  });
  state.clock = tick.state;
  const plan = state.plan;

  state.smoothMusicTime = advanceSmoothArknightsTime({
    prevSmooth: state.smoothMusicTime,
    tickMusicTime: tick.musicTime,
    discontinuity: tick.discontinuity,
    visualReset: tick.visualReset,
    isPlaying,
    hasSong: Boolean(currentSong),
    dtSec,
    playbackRate,
    duration: plan.duration,
  });

  const effectiveMusicTime =
    !currentSong && !isPlaying && !reducedMotion
      ? (state.ambientTimeSec * 0.85) % Math.max(1, plan.duration)
      : state.smoothMusicTime;

  // Apply lyricOffset + 140ms psychoacoustic lyric display lead so vocal onset hits cleanly with zero blank pre-lock gap
  const lyricDisplayLeadSec = reducedMotion ? 0 : 0.14;
  const lyricMusicTime = clamp(
    effectiveMusicTime - lyricOffset + lyricDisplayLeadSec,
    0,
    plan.duration
  );
  const cameraEvalTime = computeCameraEvalTime(
    effectiveMusicTime,
    lyricOffset,
    reducedMotion ? 0 : CAMERA_VISUAL_LEAD_SEC,
    plan.duration
  );

  // Evaluate active art style synced with `cameraEvalTime` (eliminates 0.24s pre-cut cross-style flicker!)
  const styleFrame = evaluateStyleTransition(
    plan.styleSchedule,
    cameraEvalTime,
    reducedMotion,
    state.refillCut
  );
  state.lastActiveStyleId = styleFrame.toStyle.id;

  const isDualClipCut =
    styleFrame.isTransitioning &&
    (styleFrame.transitionKind === "W1" ||
      styleFrame.transitionKind === "W2" ||
      styleFrame.transitionKind === "W5" ||
      styleFrame.transitionKind === "W6" ||
      styleFrame.transitionKind === "W7" ||
      styleFrame.transitionKind === "W8");

  // FIRST OPERATION: Opaque full-screen background fill completely overriding VisualizationView L502's 0.15 black smear!
  const firstFillStyle = isDualClipCut ? styleFrame.fromStyle.bg : styleFrame.effectivePalette.bg;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.fillStyle = firstFillStyle;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // Update instance-level dt-normalized audio telemetry
  const reactToMusic = vizStore?.reactToMusic ?? true;
  const audioFrame = state.audio.update(data, dtSec, state.ambientTimeSec, reactToMusic);

  // Keep continuous ambient/step oscillations strictly monotonic across 4Hz store updates and seeks
  const t60 = state.ambientTimeSec;
  const t12 = quantizeStepTime(t60, settings.boilFps);
  const stepIdx = Math.floor(t12 * Math.max(1, settings.boilFps || 12));

  // Evaluate deterministic AE camera rig (with anticipation lead + C⁰ damped arrival settle)
  const cam = evaluateArknightsCamera(plan, cameraEvalTime, {
    cameraEnergy: settings.cameraEnergy,
    beatPulse: audioFrame.beatPulse,
    subBass: audioFrame.subBass,
    reducedMotion,
  });

  const worldBaseScale = Math.min(width / ARK_GRID.refWidth, height / ARK_GRID.refHeight);
  const depthStrength = reducedMotion ? 0 : settings.parallaxDepth;

  // Resolve CORS-safe stylized cover plate URL
  const coverSourceUrl =
    settings.coverArtPlate > 0.05
      ? resolveCoverSourceUrl(storedCover?.imageData, resolvedRawCoverUrl || currentSong?.cover)
      : null;

  const baseRenderParams = {
    ctx,
    width,
    height,
    plan,
    cam,
    audioFrame,
    lyricMusicTime,
    t60,
    t12,
    settings,
    worldBaseScale,
    depthStrength,
    reducedMotion,
    measureCache: state.measureCache,
    allowedPolarityNodeIndices: state.allowedPolarityNodeIndices,
    typeMaskCanvas: state.typeMaskCanvas,
    atmosphereCacheOwner: state,
  };

  // -------------------------------------------------------------------------
  // Real-Time 60fps Native-DPR World Rendering + 6 Signature Dual-Clip Style Cuts
  // -------------------------------------------------------------------------
  if (isDualClipCut) {
    const fromCover = state.coverPlates.getStylizedPlate(coverSourceUrl, styleFrame.fromStyle);
    const toCover = state.coverPlates.getStylizedPlate(coverSourceUrl, styleFrame.toStyle);
    const kind = styleFrame.transitionKind;
    const p = styleFrame.transitionProgress;

    if (kind === "W1" || kind === "W5" || kind === "W6" || kind === "W8") {
      // Even-odd outer clip (old style) + inner clip (new style) + signature laser/scroll seam
      ctx.save();
      if (kind === "W1") traceW1RhombusAperturePath(ctx, width, height, p, true);
      else if (kind === "W5") traceW5IrisAperturePath(ctx, width, height, p, true);
      else if (kind === "W6") traceW6ArchiveSlidePath(ctx, width, height, p, true);
      else traceW8ScrollUnrollPath(ctx, width, height, p, true);
      ctx.clip("evenodd");
      renderWorldSceneForStyle({
        ...baseRenderParams,
        style: styleFrame.fromStyle,
        coverPlate: fromCover,
        skipBackgroundFill: true,
        isSecondaryClipPass: true,
      });
      ctx.restore();

      ctx.save();
      if (kind === "W1") traceW1RhombusAperturePath(ctx, width, height, p, false);
      else if (kind === "W5") traceW5IrisAperturePath(ctx, width, height, p, false);
      else if (kind === "W6") traceW6ArchiveSlidePath(ctx, width, height, p, false);
      else traceW8ScrollUnrollPath(ctx, width, height, p, false);
      ctx.clip();
      renderWorldSceneForStyle({
        ...baseRenderParams,
        style: styleFrame.toStyle,
        coverPlate: toCover,
        skipBackgroundFill: false,
      });
      ctx.restore();

      const cutLightSafe =
        styleFrame.forceLightSafePostFx ||
        styleFrame.fromStyle.isLight ||
        styleFrame.toStyle.isLight;

      if (kind === "W1") {
        strokeW1LaserSeam(ctx, width, height, p, styleFrame.toStyle.accent, styleFrame.toStyle.ink);
        if (p > 0.06 && p < 0.96) {
          ctx.save();
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = cutLightSafe ? 0.42 : 0.6;
          traceW1RhombusAperturePath(ctx, width, height, Math.max(0.01, p - 0.055), false);
          ctx.strokeStyle = styleFrame.toStyle.accent2;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.restore();
        }
      } else if (kind === "W5") {
        strokeW5IrisRing(
          ctx,
          width,
          height,
          p,
          styleFrame.toStyle.accent,
          styleFrame.toStyle.accent2
        );
        if (p > 0.06 && p < 0.96) {
          ctx.save();
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = cutLightSafe ? 0.36 : 0.52;
          traceW5IrisAperturePath(ctx, width, height, Math.max(0.01, p - 0.045), false);
          ctx.strokeStyle = styleFrame.fromStyle.accent;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();
        }
      } else if (kind === "W6") {
        strokeW6RedactionSeam(
          ctx,
          width,
          height,
          p,
          styleFrame.toStyle.ink,
          styleFrame.toStyle.accent
        );
        if (p > 0.04 && p < 0.96) {
          const splitX = width * smoothstep(0, 1, clamp(p, 0, 1));
          ctx.save();
          ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = hexToRgba(styleFrame.toStyle.accent2, 0.35);
          ctx.fillRect(splitX + 4, 0, 1.5, height);
          ctx.restore();
        }
      } else {
        strokeW8ScrollRule(
          ctx,
          width,
          height,
          p,
          styleFrame.toStyle.accent,
          styleFrame.toStyle.accent2
        );
      }
    } else {
      // Shutter curtains (W2 4-blade industrial diagonal / W7 8-blade Venetian cinema shutter)
      renderWorldSceneForStyle({
        ...baseRenderParams,
        style: styleFrame.fromStyle,
        coverPlate: fromCover,
        skipBackgroundFill: true,
        isSecondaryClipPass: true,
      });

      ctx.save();
      if (kind === "W2") traceW2DiagonalCurtainPath(ctx, width, height, p);
      else traceW7VenetianBladesPath(ctx, width, height, p);
      ctx.clip();
      renderWorldSceneForStyle({
        ...baseRenderParams,
        style: styleFrame.toStyle,
        coverPlate: toCover,
        skipBackgroundFill: false,
      });
      ctx.restore();

      if (kind === "W2") {
        strokeW2ShutterEdges(ctx, width, height, p, styleFrame.toStyle.accent);
        if (p > 0.04 && p < 0.96) {
          ctx.save();
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = 0.45;
          strokeW2ShutterEdges(
            ctx,
            width,
            height,
            Math.max(0.01, p - 0.03),
            styleFrame.toStyle.accent2
          );
          ctx.restore();
        }
      } else {
        strokeW7VenetianEdges(ctx, width, height, p, styleFrame.toStyle.accent);
        if (p > 0.04 && p < 0.96) {
          ctx.save();
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = 0.38;
          strokeW7VenetianEdges(
            ctx,
            width,
            height,
            Math.max(0.01, p - 0.025),
            styleFrame.toStyle.ink
          );
          ctx.restore();
        }
      }
    }
  } else if (styleFrame.isTransitioning && styleFrame.transitionKind === "W4") {
    // W4 same-polarity continuous morph: crossfade both stylized cover plates smoothly!
    const fromCover = state.coverPlates.getStylizedPlate(coverSourceUrl, styleFrame.fromStyle);
    const toCover = state.coverPlates.getStylizedPlate(coverSourceUrl, styleFrame.toStyle);
    renderWorldSceneForStyle({
      ...baseRenderParams,
      style: styleFrame.effectiveStyle,
      coverPlate: fromCover ?? toCover,
      secondaryCoverPlate: fromCover && toCover ? toCover : null,
      coverCrossfadeAlpha: smoothstep(0, 1, styleFrame.transitionProgress),
      skipBackgroundFill: true,
    });
  } else {
    // Settled or W3 flash-cut
    const activeCover = state.coverPlates.getStylizedPlate(
      coverSourceUrl,
      styleFrame.effectiveStyle
    );
    renderWorldSceneForStyle({
      ...baseRenderParams,
      style: styleFrame.effectiveStyle,
      coverPlate: activeCover,
      skipBackgroundFill: true,
    });
  }

  // Beat-sync impact motion-graphics accent on strong transients (strictly light-safe)
  if (
    !reducedMotion &&
    (audioFrame.beatHit || audioFrame.snarePulse > 0.35 || audioFrame.beatPulse > 0.45)
  ) {
    const compactFrame = width < 760 || height < 480;
    const barH = Math.round(
      Math.min(height * 0.14, Math.max(height * 0.045, (height - width / 2.39) * 0.5)) *
        clamp(settings.letterbox, 0, 1)
    );
    const impactTopInset = Math.max(compactFrame ? 78 : 84, barH + (compactFrame ? 10 : 16));
    const impactStyle =
      styleFrame.forceLightSafePostFx && !styleFrame.effectiveStyle.isLight
        ? { ...styleFrame.effectiveStyle, isLight: true }
        : styleFrame.effectiveStyle;
    drawBeatImpactAccent(ctx, width, height, impactStyle, audioFrame, t60, impactTopInset);
  }

  // -------------------------------------------------------------------------
  // Polarity-Fused Optical Post-FX + Look-Dev Grain + 2.39:1 Letterbox + HUD
  // -------------------------------------------------------------------------
  applyArknightsPostFx(
    ctx,
    width,
    height,
    styleFrame.effectivePalette,
    cam,
    audioFrame,
    settings.motionFx,
    reducedMotion,
    state.postFxBuffers,
    {
      forceLightSafe: styleFrame.forceLightSafePostFx,
      grainTexture: settings.grainTexture,
      style: styleFrame.effectiveStyle,
      stepIdx,
      w3FlashAlpha: styleFrame.w3FlashAlpha,
    }
  );

  drawCinemaLetterbox(
    ctx,
    width,
    height,
    styleFrame.effectivePalette,
    settings.letterbox,
    styleFrame.effectiveStyle
  );

  const lyricSourceMode: ArkLyricSourceMode = !plan.instrumental
    ? "real"
    : settings.lyricFillMode === 2
      ? "poetic-forced"
      : "poetic-fallback";

  drawPrtsViewfinderHud(
    ctx,
    width,
    height,
    styleFrame.effectivePalette,
    plan,
    cam,
    audioFrame,
    effectiveMusicTime,
    settings.hudDetail,
    isPlaying,
    {
      style: styleFrame.effectiveStyle,
      letterbox: settings.letterbox,
      lyricSourceMode,
      measuredFps: state.smoothedFps,
      actSlate:
        styleFrame.actSlateAlpha > 0.02
          ? {
              actNumber: styleFrame.activeAct.actIndex + 1,
              totalActs: plan.styleSchedule.acts.length,
              style: styleFrame.toStyle,
              alpha: styleFrame.actSlateAlpha,
            }
          : null,
    }
  );
}

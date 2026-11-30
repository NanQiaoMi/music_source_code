"use client";

import { useCallback, useRef, useEffect, useState, memo } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";

import { useUIStore } from "@/store/uiStore";
import { useAudioStore } from "@/store/audioStore";
import { useVisualizationStore, VisualizationEffect } from "@/store/visualizationStore";
import { useVisualSettingsStore } from "@/store/visualSettingsStore";
import { useStatsAchievementsStore } from "@/store/statsAchievementsStore";
import { useRecordingStore } from "@/store/recordingStore";
import { getAudioAnalyser } from "@/hooks/useAudioPlayer";
import { useAudioPlayer } from "@/hooks/useAudioPlayer";
import { X, Maximize2, Minimize2, Settings, Video } from "lucide-react";
const RecordingPanel = dynamic(
  () => import("@/components/features-v7/RecordingPanel").then((m) => m.RecordingPanel),
  { ssr: false }
);
const RecordingIslandHUD = dynamic(
  () => import("./RecordingIslandHUD").then((m) => m.RecordingIslandHUD),
  { ssr: false }
);
const RecordingPreviewModal = dynamic(
  () => import("./RecordingPreviewModal").then((m) => m.RecordingPreviewModal),
  { ssr: false }
);
const VisualizationSettingsPanel = dynamic(
  () => import("./VisualizationSettingsPanel").then((m) => m.VisualizationSettingsPanel),
  { ssr: false }
);
const VisualizationProgressBar = dynamic(
  () => import("./VisualizationProgressBar").then((m) => m.VisualizationProgressBar),
  { ssr: false }
);

import * as Effects from "./effects";

const PlayIcon = memo(() => (
  <svg className="w-7 h-7 ml-1" fill="currentColor" viewBox="0 0 24 24">
    <path d="M8 5v14l11-7z" />
  </svg>
));
PlayIcon.displayName = "PlayIcon";

const PauseIcon = memo(() => (
  <svg className="w-7 h-7" fill="currentColor" viewBox="0 0 24 24">
    <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
  </svg>
));
PauseIcon.displayName = "PauseIcon";

const PrevIcon = memo(() => (
  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
    <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
  </svg>
));
PrevIcon.displayName = "PrevIcon";

const NextIcon = memo(() => (
  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
    <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
  </svg>
));
NextIcon.displayName = "NextIcon";

// 画布按设备像素比渲染，消除高分屏上文字与粒子的模糊；上限 2 是为了不让 4K 屏的
// 填充面积成倍增长（与 Shelf3DView、V8 渲染引擎的上限一致）
const MAX_RENDER_DPR = 2;

// 效果之间交叉淡化的时长与抓帧上限：降采样至 <=960×540，避免高分屏切换瞬间拷贝 800 万像素导致卡顿
const EFFECT_SWITCH_FADE_MS = 280;
const EFFECT_SWITCH_FADE_MAX_W = 960;
const EFFECT_SWITCH_FADE_MAX_H = 540;

const VisualizationFooterProgress = memo(({ onSeek }: { onSeek: (time: number) => void }) => {
  const currentTime = useAudioStore((state) => state.currentTime);
  const duration = useAudioStore((state) => state.duration);
  const bufferedRanges = useAudioStore((state) => state.bufferedRanges);
  return (
    <VisualizationProgressBar
      currentTime={currentTime}
      duration={duration}
      bufferedRanges={bufferedRanges}
      onSeek={onSeek}
    />
  );
});
VisualizationFooterProgress.displayName = "VisualizationFooterProgress";

const EFFECTS_LIST: { id: VisualizationEffect; name: string }[] = [
  { id: "arknightsKineticCanvas", name: "泰拉无限画布" },
  { id: "cinematicLyricDrift", name: "温光浮字" },
  { id: "kiroHoloLyricMV", name: "全息恋人 MV" },
  { id: "kiroSignalMotion", name: "AE 动力矩阵" },
  { id: "kiroCinemaShowcase", name: "影院展映台" },
  // 暂时关闭: 动画手书 MV
  // { id: "animeHandwrittenMV", name: "动漫手书 MV" },
  { id: "orientalLandscape", name: "青绿千里" },
  { id: "cinematicOrientalInk", name: "千里江山" },
  { id: "cinematicSilkAurora", name: "流金丝绸" },
  { id: "spatialMesh", name: "流光幻境" },
  { id: "cyberpunkParticles", name: "神经之网" },
  { id: "organicFluid", name: "生命流体" },
  { id: "auroraWave", name: "极光幻影" },
  // 暂时关闭: 频谱奇点
  // { id: "spectrumRing", name: "频谱奇点" },
  { id: "nebulaField", name: "星海漫游" },
  { id: "vinylGroove", name: "量子空间" },
  { id: "cyberMatrix", name: "赛博矩阵" },
  { id: "prismPulse", name: "棱镜脉冲" },
  { id: "gravitationalField", name: "重力场 (隐藏)" },
];

export function VisualizationView() {
  const { currentView, setCurrentView, isTransitioning } = useUIStore();
  const currentSong = useAudioStore((state) => state.currentSong);
  const isPlaying = useAudioStore((state) => state.isPlaying);
  const themeColors = useUIStore((state) => state.themeColors);
  const _isDynamicTheme = useUIStore((state) => state.isDynamicTheme);
  const isFullscreen = useUIStore((state) => state.isFullscreen);
  const toggleFullscreen = useUIStore((state) => state.toggleFullscreen);
  const prevSong = useAudioStore((state) => state.prevSong);
  const nextSong = useAudioStore((state) => state.nextSong);
  const { currentEffect, setCurrentEffect, effectSettings } = useVisualizationStore();
  const { currentTheme: _currentTheme } = useVisualSettingsStore();
  const { seek, audioRef } = useAudioPlayer();
  const [showSettings, setShowSettings] = useState(false);
  const [showRecording, setShowRecording] = useState(false);
  const [mouseIdle, setMouseIdle] = useState(false);

  // Recording State bindings
  const recordingStatus = useRecordingStore((state) => state.status);
  const stopRecording = useRecordingStore((state) => state.stopRecording);
  const pauseRecording = useRecordingStore((state) => state.pauseRecording);
  const resumeRecording = useRecordingStore((state) => state.resumeRecording);
  const clearRecording = useRecordingStore((state) => state.clearRecording);
  const includeLyrics = useRecordingStore((state) => state.includeLyrics);
  const setIncludeLyrics = useRecordingStore((state) => state.setIncludeLyrics);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const dataArrayRef = useRef<Uint8Array | null>(null);
  const bufferLengthRef = useRef<number>(0);
  const particlesRef = useRef<unknown[]>([]);
  const nebulaStarsRef = useRef<unknown[]>([]);
  const spectrumStarsRef = useRef<unknown[]>([]);
  const matrixDropsRef = useRef<number[]>([]);
  const timeRef = useRef<number>(0);
  const smoothDataRef = useRef<Float32Array>(new Float32Array(128));
  const smoothBassRef = useRef(0);
  const smoothMidRef = useRef(0);
  const smoothTrebleRef = useRef(0);
  const bokehRef = useRef<unknown[]>([]);
  const shockwavesRef = useRef<unknown[]>([]);
  const albumArtRef = useRef<HTMLDivElement | null>(null);
  const lastEffectRef = useRef<string | null>(null);
  // 效果切换的交叉淡化：离屏画布保存上一效果的最后一帧，以及淡化的起始时间戳
  const effectFadeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const effectFadeStartRef = useRef<number | null>(null);
  // 视口尺寸以 CSS 像素为准，画布后备存储按 dpr 放大；效果绘制坐标始终是 CSS 像素
  const viewportRef = useRef({ w: 0, h: 0, dpr: 1 });

  // Mouse idle detection for Zen Mode
  // 它切换的是本视图的页眉/页脚，因此只在可视化视图内监听即可：
  // 否则在其他界面上每次移动鼠标都会触发一次 state 变化，并在隐藏的视图里反复挂载/卸载这两块子树
  useEffect(() => {
    if (currentView !== "visualization") return;

    let timeout: NodeJS.Timeout;
    const handleMouseMove = () => {
      setMouseIdle(false);
      clearTimeout(timeout);
      timeout = setTimeout(() => setMouseIdle(true), 3000);
    };
    window.addEventListener("mousemove", handleMouseMove);
    timeout = setTimeout(() => setMouseIdle(true), 3000);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      clearTimeout(timeout);
    };
  }, [currentView]);

  // Sync fullscreen state with browser events globally
  useEffect(() => {
    const handleFsChange = () => {
      const isFs = !!(
        document.fullscreenElement ||
        (document as LegacyAny).webkitFullscreenElement ||
        (document as LegacyAny).mozFullScreenElement ||
        (document as LegacyAny).msFullscreenElement
      );
      useUIStore.setState({ isFullscreen: isFs });
      useVisualizationStore.setState({ isFullscreen: isFs });
    };

    const events = [
      "fullscreenchange",
      "webkitfullscreenchange",
      "mozfullscreenchange",
      "MSFullscreenChange",
    ];
    events.forEach((event) => document.addEventListener(event, handleFsChange));

    return () => {
      events.forEach((event) => document.removeEventListener(event, handleFsChange));
    };
  }, []);

  // Fallback to valid effect if current effect was removed
  useEffect(() => {
    const validIds = EFFECTS_LIST.map((e) => e.id);
    if (!validIds.includes(currentEffect)) {
      setCurrentEffect("cinematicOrientalInk");
    }
  }, [currentEffect, setCurrentEffect]);

  const handleToggleFullscreen = useCallback(() => {
    toggleFullscreen();
  }, [toggleFullscreen]);

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    handleToggleFullscreen();
  };

  // Keyboard shortcuts: F (Fullscreen), R (Record / Stop Record), Alt+R (Toggle Subtitle Burn-in)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (currentView !== "visualization") return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }

      if (e.key.toLowerCase() === "f" && !showSettings && !showRecording) {
        handleToggleFullscreen();
      } else if (e.code === "KeyR") {
        if (e.altKey) {
          e.preventDefault();
          setIncludeLyrics(!includeLyrics);
        } else if (!e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          if (recordingStatus === "recording" || recordingStatus === "paused") {
            stopRecording();
          } else if (recordingStatus === "idle") {
            setShowRecording((prev) => !prev);
          }
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    currentView,
    handleToggleFullscreen,
    showRecording,
    showSettings,
    recordingStatus,
    stopRecording,
    includeLyrics,
    setIncludeLyrics,
  ]);

  useEffect(() => {
    if (currentView !== "visualization") return;

    const analyser = getAudioAnalyser();
    if (analyser) {
      analyser.fftSize = 256;
      bufferLengthRef.current = analyser.frequencyBinCount;
      dataArrayRef.current = new Uint8Array(bufferLengthRef.current);
    } else if (!dataArrayRef.current) {
      // 还没有音频分析器时也准备一份零值频谱：效果照常渲染待机画面，
      // 否则整块绘制被跳过、整屏纯黑，看起来像出错
      bufferLengthRef.current = 128;
      dataArrayRef.current = new Uint8Array(128);
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [currentView]);

  const vizTargetHues = useRef({ primary: 280, secondary: 320, accent: 150 });
  const vizActiveHues = useRef({ primary: 280, secondary: 320, accent: 150 });

  // 1. Decoupled Hue Target Calculation
  useEffect(() => {
    const rgbToHue = (rgbStr: string) => {
      if (!rgbStr) return 280;
      const match = rgbStr.match(/\d+/g);
      if (!match) return 280;
      const r = parseInt(match[0]) / 255,
        g = parseInt(match[1]) / 255,
        b = parseInt(match[2]) / 255;
      const max = Math.max(r, g, b),
        min = Math.min(r, g, b);
      let h = 0;
      if (max !== min) {
        const d = max - min;
        if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
        else if (max === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        h /= 6;
      }
      return h * 360;
    };

    const p = themeColors ? rgbToHue(themeColors.primary) : 280;
    const s = themeColors ? rgbToHue(themeColors.secondary) : (p + 40) % 360;
    const a = themeColors ? rgbToHue(themeColors.accent) : (p + 180) % 360;

    vizTargetHues.current = { primary: p, secondary: s, accent: a };
  }, [themeColors]);

  useEffect(() => {
    if (currentView !== "visualization" || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d", { alpha: false }); // optimize for opaque background
    if (!ctx) return;

    const resize = () => {
      // 以画布元素自身的渲染尺寸为准。window.innerWidth/Height 与元素实际占位并不总是一致
      // （滚动条、缩放、容器尺寸变化等），用错会导致后备存储与显示比例不符而画面变形。
      const w = Math.max(1, canvas.clientWidth || window.innerWidth);
      const h = Math.max(1, canvas.clientHeight || window.innerHeight);
      // V23 自适应 DPR 上限：高分大屏（>140 万 CSS 像素，如 2K/2.5K/4K 笔记本）锁定 1.5x 视网膜精度，
      // 既保持文字与发丝线条锐利，又将每帧 GPU 像素填充压力直接削减约 44%
      const effectiveMaxDpr = w * h > 1_400_000 ? 1.5 : MAX_RENDER_DPR;
      const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, effectiveMaxDpr));
      const backingWidth = Math.max(1, Math.round(w * dpr));
      const backingHeight = Math.max(1, Math.round(h * dpr));

      // 尺寸没变就不要重设后备存储：重设会清空画布并造成一次可见的闪烁
      if (canvas.width === backingWidth && canvas.height === backingHeight) return;

      viewportRef.current = { w, h, dpr };
      canvas.width = backingWidth;
      canvas.height = backingHeight;

      initParticles(w, h);
    };

    const initParticles = (_w: number, _h: number) => {
      particlesRef.current = [];
      const count = 1000;
      for (let i = 0; i < count; i++) {
        particlesRef.current.push({
          x: (Math.random() - 0.5) * 2000,
          y: (Math.random() - 0.5) * 2000,
          z: Math.random() * 2000,
          ox: 0,
          oy: 0,
        });
      }
    };

    resize();
    window.addEventListener("resize", resize);

    // 容器尺寸可能在窗口尺寸不变的情况下改变（布局调整、面板开合、系统缩放等），
    // 只监听 window 的 resize 会漏掉这些情况，让后备存储停在旧尺寸而导致画面变形
    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => resize()) : null;
    resizeObserver?.observe(canvas);

    const _lerpHue = (current: number, target: number, factor: number) => {
      let diff = target - current;
      while (diff > 180) diff -= 360;
      while (diff < -180) diff += 360;
      return (current + diff * factor + 360) % 360;
    };

    const draw = (timestamp: number) => {
      timeRef.current = timestamp;

      const state = useVisualizationStore.getState();
      const currentEff = state.currentEffect;
      const settings = state.effectSettings;

      // 切换效果时彻底清理粒子池与引用，避免跨效果数据结构冲突
      if (lastEffectRef.current !== currentEff) {
        // 先把上一效果的最后一帧抓进离屏画布（此刻画布上还是旧效果，尚未被清屏覆盖），
        // 之后按 EFFECT_SWITCH_FADE_MS 把它淡出叠在新效果上，避免硬切。
        if (lastEffectRef.current !== null && canvas.width > 0 && canvas.height > 0) {
          if (!effectFadeCanvasRef.current) {
            effectFadeCanvasRef.current = document.createElement("canvas");
          }
          const fadeCanvas = effectFadeCanvasRef.current;
          const aspect = canvas.width / Math.max(1, canvas.height);
          let fadeW = Math.max(1, Math.round(canvas.width * 0.5));
          let fadeH = Math.max(1, Math.round(canvas.height * 0.5));
          if (fadeW > EFFECT_SWITCH_FADE_MAX_W) {
            fadeW = EFFECT_SWITCH_FADE_MAX_W;
            fadeH = Math.max(1, Math.round(fadeW / aspect));
          }
          if (fadeH > EFFECT_SWITCH_FADE_MAX_H) {
            fadeH = EFFECT_SWITCH_FADE_MAX_H;
            fadeW = Math.max(1, Math.round(fadeH * aspect));
          }
          if (fadeCanvas.width !== fadeW || fadeCanvas.height !== fadeH) {
            fadeCanvas.width = fadeW;
            fadeCanvas.height = fadeH;
          }
          const fadeCtx = fadeCanvas.getContext("2d");
          if (fadeCtx) {
            // 降采样拷贝至轻量离屏画布，避免全 4K 纹理分配与拷贝卡顿
            fadeCtx.setTransform(1, 0, 0, 1, 0, 0);
            fadeCtx.clearRect(0, 0, fadeW, fadeH);
            fadeCtx.drawImage(canvas, 0, 0, fadeW, fadeH);
            effectFadeStartRef.current = timestamp;
          }
        }

        lastEffectRef.current = currentEff;
        particlesRef.current = [];
        nebulaStarsRef.current = [];
        spectrumStarsRef.current = [];
        matrixDropsRef.current = [];
        bokehRef.current = [];
        shockwavesRef.current = [];
      }

      const analyser = getAudioAnalyser();
      if (analyser && dataArrayRef.current) {
        // 分析器可能"后到"：先停在可视化界面看待机画面、之后才开始播放。
        // 此时待机缓冲的长度与分析器不符，必须先同步，否则 getByteFrequencyData 会抛错
        if (dataArrayRef.current.length !== analyser.frequencyBinCount) {
          bufferLengthRef.current = analyser.frequencyBinCount;
          dataArrayRef.current = new Uint8Array(analyser.frequencyBinCount);
        }
        analyser.getByteFrequencyData(dataArrayRef.current as LegacyAny);
        const albumScale = 1 + ((dataArrayRef.current[2] || 0) / 255) * 0.08;
        if (albumArtRef.current) {
          albumArtRef.current.style.transform = `scale(${albumScale})`;
        }

        // Smooth data for visualization
        const raw = dataArrayRef.current;
        const smooth = smoothDataRef.current;
        const len = Math.min(raw.length, smooth.length);
        for (let i = 0; i < len; i++) {
          smooth[i] = smooth[i] * 0.7 + (raw[i] / 255) * 0.3;
        }
      }

      // Smooth Hue Transitions
      const target = vizTargetHues.current;
      const active = vizActiveHues.current;

      const lerpHueInternal = (curr: number, tar: number, factor: number) => {
        let diff = tar - curr;
        while (diff > 180) diff -= 360;
        while (diff < -180) diff += 360;
        return (curr + diff * factor + 360) % 360;
      };

      active.primary = lerpHueInternal(active.primary, target.primary, 0.05);
      active.secondary = lerpHueInternal(active.secondary, target.secondary, 0.05);
      active.accent = lerpHueInternal(active.accent, target.accent, 0.05);

      // 不再要求频谱缓冲必须存在：没有音频时用零值频谱继续绘制待机画面，
      // 否则整块绘制被跳过、画布保持空白，看起来像出错
      const frameData = dataArrayRef.current;
      if (ctx && frameData) {
        const { w: cssWidth, h: cssHeight, dpr } = viewportRef.current;

        // Shared context for all effects
        const effectCtx: Effects.EffectContext = {
          ctx,
          width: cssWidth,
          height: cssHeight,
          data: frameData,
          time: timestamp,
          musicTime: useAudioStore.getState().currentTime,
          params: settings[currentEff] || settings.spatialMesh,

          refs: {
            particles: particlesRef,
            nebulaStars: nebulaStarsRef,
            spectrumStars: spectrumStarsRef,
            matrixDrops: matrixDropsRef,
            smoothBass: smoothBassRef,
            smoothMid: smoothMidRef,
            smoothTreble: smoothTrebleRef,
            bokeh: bokehRef,
            shockwaves: shockwavesRef,
          },

          theme: {
            primary: active.primary,
            secondary: active.secondary,
            accent: active.accent,
          },
          utils: {
            getThemeBaseHue: () => active.primary,
          },
        };

        // --- SAFETY RESET: Ensure each effect starts with a clean slate ---
        // 保留 dpr 缩放，使效果使用的 CSS 像素坐标落到高分辨率后备存储上
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1.0;
        ctx.setLineDash([]);
        ctx.shadowBlur = 0;
        ctx.filter = "none";

        // Clear background for effects that need trail smear (Matrix & Arknights handle their own opaque clear)
        if (currentEff !== "cyberMatrix" && currentEff !== "arknightsKineticCanvas") {
          ctx.fillStyle = "rgba(0, 0, 0, 0.15)";
          ctx.fillRect(0, 0, cssWidth, cssHeight);
        }

        // Call the appropriate effect

        switch (currentEff) {
          case "cinematicOrientalInk":
            Effects.drawCinematicOrientalInk(effectCtx);
            break;
          case "spatialMesh":
            Effects.drawSpatialMesh(effectCtx);
            break;
          case "cyberpunkParticles":
            Effects.drawCyberpunkParticles(effectCtx);
            break;
          case "organicFluid":
            Effects.drawOrganicFluid(effectCtx);
            break;
          case "auroraWave":
            Effects.drawAuroraWave(effectCtx);
            break;
          case "spectrumRing":
            // 暂时关闭: 频谱奇点回退到默认效果
            Effects.drawSpatialMesh(effectCtx);
            break;
          case "nebulaField":
            Effects.drawNebulaField(effectCtx);
            break;
          case "vinylGroove":
            Effects.drawVinylGroove(effectCtx);
            break;
          case "cyberMatrix":
            Effects.drawCyberMatrix(effectCtx);
            break;
          case "gravitationalField":
            Effects.drawGravitationalField(effectCtx);
            break;
          case "prismPulse":
            Effects.drawPrismPulse(effectCtx);
            break;
          case "cinematicSilkAurora":
            Effects.drawCinematicSilkAurora(effectCtx);
            break;
          case "orientalLandscape":
            Effects.drawOrientalLandscape(effectCtx);
            break;
          case "cinematicLyricDrift":
            Effects.drawCinematicLyricDrift(effectCtx);
            break;
          case "animeHandwrittenMV":
            // 暂时关闭: 动漫手书 MV 回退到温光浮字
            Effects.drawCinematicLyricDrift(effectCtx);
            break;
          case "kiroSignalMotion":
            Effects.drawKiroSignalMotion(effectCtx);
            break;
          case "kiroHoloLyricMV":
            Effects.drawKiroHoloLyricMV(effectCtx);
            break;
          case "kiroCinemaShowcase":
            Effects.drawKiroCinemaShowcase(effectCtx);
            break;
          case "arknightsKineticCanvas":
            Effects.drawArknightsKineticCanvas(effectCtx);
            break;

          default:
            Effects.drawSpatialMesh(effectCtx);
        }

        // 效果切换的交叉淡化：把上一效果的最后一帧按进度淡出、叠在新效果之上。
        // 放在特效绘制之后，所以是"旧帧盖在新画面上方逐渐消失"，而不是先黑一下再出现
        const fadeStart = effectFadeStartRef.current;
        if (fadeStart !== null && effectFadeCanvasRef.current) {
          const elapsed = timestamp - fadeStart;
          if (elapsed >= EFFECT_SWITCH_FADE_MS) {
            effectFadeStartRef.current = null;
          } else {
            ctx.save();
            // 单位变换：将半分辨率离屏帧平滑铺满主画布
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalAlpha = Math.max(0, 1 - elapsed / EFFECT_SWITCH_FADE_MS);
            ctx.drawImage(effectFadeCanvasRef.current, 0, 0, canvas.width, canvas.height);
            ctx.restore();
          }
        }
      }

      if (document.visibilityState === "visible") {
        animationFrameRef.current = requestAnimationFrame(draw);
      } else {
        animationFrameRef.current = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        const activeAudio = audioRef.current;
        if (
          activeAudio &&
          Number.isFinite(activeAudio.currentTime) &&
          activeAudio.currentTime >= 0
        ) {
          useAudioStore.getState().setCurrentTime(activeAudio.currentTime);
        }
        if (activeAudio && Number.isFinite(activeAudio.duration) && activeAudio.duration > 0) {
          useAudioStore.getState().setDuration(activeAudio.duration);
        }
        if (!animationFrameRef.current) {
          animationFrameRef.current = requestAnimationFrame(draw);
        }
      } else {
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
          animationFrameRef.current = null;
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    animationFrameRef.current = requestAnimationFrame(draw);

    return () => {
      window.removeEventListener("resize", resize);
      resizeObserver?.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }

      // Explicitly clear large data structures to help GC
      particlesRef.current = [];
      nebulaStarsRef.current = [];
      spectrumStarsRef.current = [];
      matrixDropsRef.current = [];
      bokehRef.current = [];
      shockwavesRef.current = [];

      // Clear canvas context if possible (though usually GC'd)
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [currentView, audioRef]);

  // 常驻挂载，靠透明度 / 可见性切换。
  // 原来这里是 `if (currentView !== "visualization") return null`，于是每次切进可视化界面
  // 都要整块重建（画布、1000 个粒子、14 个特效初始化），同时还叠着一个作用在全屏画布上的
  // 缩放动画——两者并发就是"切一下卡一下"的来源。改成与 HomeView / PlayerView 一致的常驻
  // 交叉淡入后，三个主视图的切换手感才统一。
  const isVisible = currentView === "visualization";

  const handleTogglePlay = () => {
    if (currentSong) {
      useAudioStore.getState().togglePlaybackIntent();
    }
  };

  const getCanvasStyle = () => {
    if (currentEffect === "spatialMesh") {
      const blurVal = Math.min(effectSettings.spatialMesh.blurIntensity, 80);
      return {
        filter: `blur(${blurVal}px) saturate(1.8) contrast(1.1)`,
        transform: "translateZ(0)",
        willChange: "filter",
      };
    }
    if (currentEffect === "organicFluid") {
      return {
        filter: `saturate(1.3) contrast(1.25) brightness(0.8) drop-shadow(0 0 40px rgba(0, 100, 255, 0.15))`,
        transform: "translateZ(0)",
        willChange: "filter",
      };
    }
    if (currentEffect === "auroraWave") {
      return { filter: `saturate(1.2) contrast(1.1)`, transform: "translateZ(0)" };
    }
    if (currentEffect === "nebulaField") {
      return { filter: `saturate(1.3) brightness(1.1)`, transform: "translateZ(0)" };
    }
    if (currentEffect === "vinylGroove") {
      return {
        filter: `saturate(1.4) contrast(1.15) brightness(1.05) drop-shadow(0 0 40px rgba(100, 150, 255, 0.15))`,
        transform: "translateZ(0)",
        willChange: "filter",
      };
    }
    if (currentEffect === "spectrumRing") {
      return {
        filter: `saturate(1.4) contrast(1.1) brightness(1.1) drop-shadow(0 0 30px rgba(255, 255, 255, 0.05))`,
        transform: "translateZ(0)",
        willChange: "filter",
      };
    }
    if (currentEffect === "cinematicSilkAurora") {
      return {
        transform: "translateZ(0)",
      };
    }
    return { transform: "translateZ(0)" };
  };

  const effectsList = EFFECTS_LIST;

  return (
    <motion.div
      ref={containerRef}
      onDoubleClick={handleDoubleClick}
      className="absolute inset-0 bg-black overflow-hidden font-sans cursor-pointer"
      initial={false}
      animate={{ opacity: isVisible ? 1 : 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      style={{
        pointerEvents: isVisible ? "auto" : "none",
        // 隐藏时不参与绘制：常驻画布不应有任何渲染开销
        visibility: isVisible ? "visible" : "hidden",
        willChange: "opacity",
      }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" style={getCanvasStyle()} />

      {/* Album Art floating in center */}
      <AnimatePresence>
        {(currentEffect === "spatialMesh" ||
          currentEffect === "organicFluid" ||
          currentEffect === "vinylGroove") &&
          currentSong?.cover && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: -20 }}
              transition={{ type: "spring", stiffness: 150, damping: 25 }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
            >
              <div
                ref={albumArtRef}
                className={`relative overflow-hidden ${
                  currentEffect === "vinylGroove"
                    ? "w-48 h-48 md:w-72 md:h-72 rounded-full shadow-[0_0_80px_rgba(0,0,0,0.9)]"
                    : "w-[240px] h-[240px] md:w-[360px] md:h-[360px] rounded-[32px] shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
                } border border-white/10`}
                style={{
                  willChange: "transform",
                  transition: "transform 0.15s cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              >
                {/* Dynamic glow behind the cover */}
                <img src={currentSong.cover} alt="cover" className="w-full h-full object-cover" />
                <div className="absolute inset-0 border border-white/20 rounded-[inherit] pointer-events-none mix-blend-overlay" />

                {/* Overlay reflection */}
                <div className="absolute inset-0 bg-gradient-to-tr from-white/10 to-transparent pointer-events-none" />
              </div>
            </motion.div>
          )}
      </AnimatePresence>

      <div className="absolute inset-0 flex flex-col pointer-events-none z-20">
        {/* Header */}
        <AnimatePresence>
          {!mouseIdle && (
            <motion.header
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex items-center justify-between p-6 md:px-10 md:py-8 z-10 pointer-events-auto"
            >
              <button
                onClick={() => setCurrentView("player")}
                className="w-12 h-12 rounded-full bg-black/20 backdrop-blur-xl border border-white/10 flex items-center justify-center hover:bg-white/10 hover:scale-105 transition-all duration-300 shrink-0"
              >
                <X className="w-5 h-5 text-white/90" />
              </button>

              <div className="flex items-center gap-1.5 p-1 rounded-full bg-black/35 backdrop-blur-2xl border border-white/[0.12] overflow-x-auto max-w-[70vw] scrollbar-hide shadow-[0_8px_32px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.1)]">
                {effectsList.map((effect) => (
                  <button
                    key={effect.id}
                    onClick={() => {
                      setCurrentEffect(effect.id);
                      useStatsAchievementsStore.getState().reportProToolsUsage("visualizer_config");
                    }}
                    className={`px-4 py-1.5 rounded-full text-[11px] font-bold tracking-widest transition-all duration-300 whitespace-nowrap shrink-0 uppercase ${
                      currentEffect === effect.id
                        ? "bg-gradient-to-r from-amber-50/95 via-white to-amber-100/95 text-black shadow-[0_0_18px_rgba(255,225,160,0.4)] scale-105"
                        : "text-white/60 hover:text-white hover:bg-white/[0.08]"
                    }`}
                  >
                    {effect.name}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowSettings(!showSettings)}
                  className="w-12 h-12 rounded-full bg-black/30 backdrop-blur-xl border border-white/[0.12] flex items-center justify-center hover:bg-white/[0.12] hover:scale-105 transition-all duration-300 shadow-sm"
                >
                  <Settings className="w-5 h-5 text-white/90" />
                </button>

                <button
                  onClick={() => setShowRecording(!showRecording)}
                  className="w-12 h-12 rounded-full bg-black/30 backdrop-blur-xl border border-white/[0.12] flex items-center justify-center hover:bg-white/[0.12] hover:scale-105 transition-all duration-300 shadow-sm"
                >
                  <Video className="w-5 h-5 text-white/90" />
                </button>

                <button
                  onClick={handleToggleFullscreen}
                  title={isFullscreen ? "退出全屏 (F)" : "进入全屏 (F)"}
                  className="w-12 h-12 rounded-full bg-black/30 backdrop-blur-xl border border-white/[0.12] flex items-center justify-center hover:bg-white/[0.12] hover:scale-105 transition-all duration-300 shadow-sm"
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-5 h-5 text-white/90" />
                  ) : (
                    <Maximize2 className="w-5 h-5 text-white/90" />
                  )}
                </button>
              </div>
            </motion.header>
          )}
        </AnimatePresence>

        <div className="flex-1" />

        {/* Footer Controls - Premium Glassmorphism */}
        <AnimatePresence>
          {!mouseIdle && (
            <motion.footer
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 40 }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="absolute bottom-8 left-1/2 -translate-x-1/2 w-[90%] max-w-4xl z-10 pointer-events-auto"
            >
              <div className="relative overflow-hidden rounded-[32px] bg-[#0a0c14]/70 backdrop-blur-2xl border border-white/[0.14] shadow-[0_24px_80px_rgba(0,0,0,0.75),inset_0_1px_1px_rgba(255,230,180,0.18)] p-8 md:p-10">
                {/* Subtle highlight gradient matching silk warmth */}
                <div className="absolute inset-0 bg-gradient-to-tr from-amber-500/[0.04] via-purple-500/[0.03] to-transparent opacity-80 pointer-events-none" />

                <div className="relative z-10 flex flex-col gap-6">
                  {currentSong && (
                    <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                      <div className="flex-1 min-w-0 flex flex-col items-center md:items-start text-center md:text-left">
                        <h2 className="text-2xl md:text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white to-white/75 tracking-tight mb-1 truncate w-full">
                          {currentSong.title}
                        </h2>
                        <p className="text-white/60 text-sm md:text-base font-medium truncate w-full flex items-center justify-center md:justify-start gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-white/10 text-xs font-bold uppercase tracking-wider text-white/80 border border-white/[0.08]">
                            Hires
                          </span>
                          {currentSong.artist} {currentSong.album ? ` · ${currentSong.album}` : ""}
                        </p>
                      </div>

                      <div className="flex items-center justify-center gap-4 shrink-0">
                        <button
                          onClick={prevSong}
                          className="w-12 h-12 rounded-full bg-white/[0.08] border border-white/[0.12] text-white flex items-center justify-center transition-all duration-300 hover:bg-white/[0.18] hover:scale-110 active:scale-95 hover:shadow-[0_0_20px_rgba(255,255,255,0.18)]"
                        >
                          <PrevIcon />
                        </button>

                        <button
                          onClick={handleTogglePlay}
                          disabled={!currentSong}
                          className="w-16 h-16 rounded-full bg-gradient-to-b from-white to-amber-50/90 text-black flex items-center justify-center shadow-[0_0_28px_rgba(255,225,160,0.35)] transition-all duration-300 hover:scale-110 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-[0_0_36px_rgba(255,235,180,0.5)]"
                        >
                          {isPlaying ? <PauseIcon /> : <PlayIcon />}
                        </button>

                        <button
                          onClick={nextSong}
                          className="w-12 h-12 rounded-full bg-white/10 border border-white/10 text-white flex items-center justify-center transition-all duration-300 hover:bg-white/20 hover:scale-110 active:scale-95 hover:shadow-[0_0_20px_rgba(255,255,255,0.2)]"
                        >
                          <NextIcon />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="w-full px-2">
                    <VisualizationFooterProgress onSeek={seek} />
                  </div>
                </div>
              </div>
            </motion.footer>
          )}
        </AnimatePresence>
      </div>

      {isTransitioning && (
        <div className="absolute inset-0 bg-black/50 z-50 pointer-events-none transition-opacity duration-500" />
      )}

      <VisualizationSettingsPanel isOpen={showSettings} onClose={() => setShowSettings(false)} />

      <RecordingPanel
        isOpen={showRecording}
        onClose={() => setShowRecording(false)}
        canvasRef={canvasRef}
        effectName={EFFECTS_LIST.find((e) => e.id === currentEffect)?.name}
      />

      <RecordingIslandHUD
        onStop={() => stopRecording()}
        onTogglePause={() => {
          if (recordingStatus === "paused") {
            resumeRecording();
          } else {
            pauseRecording();
          }
        }}
      />

      <RecordingPreviewModal
        isOpen={recordingStatus === "ready"}
        onClose={() => clearRecording()}
        defaultTitle={currentSong?.title}
        artist={currentSong?.artist}
        effectName={EFFECTS_LIST.find((e) => e.id === currentEffect)?.name}
      />
    </motion.div>
  );
}

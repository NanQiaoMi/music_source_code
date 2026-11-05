"use client";

import React, { useEffect, useRef, useCallback, useState } from "react";
import { motion, AnimatePresence, Variants } from "framer-motion";
import { useAudioStore } from "@/store/audioStore";
import { useBilingualLyricParser } from "@/hooks/useBilingualLyricParser";
import { useLyricSettingsStore } from "@/store/lyricSettingsStore";
import { useAudioPlayer } from "@/hooks/useAudioPlayer";
import { useAlbumTheme } from "@/hooks/useAlbumTheme";
import { useInterpolatedTime } from "@/hooks/useInterpolatedTime";

import { Settings, ChevronDown, Music2, RotateCcw } from "lucide-react";
import { LyricSettingsPanel } from "./LyricSettingsPanel";

interface FullscreenLyricsProps {
  isOpen: boolean;
  onClose: () => void;
  lyrics?: string;
  translationLyrics?: string;
  transliterationLyrics?: string;
}

// 动画变体配置 - 优化版
const _getAnimationVariants = (
  type: string,
  speed: number,
  intensity: number
): { container: Variants; item: Variants } => {
  const duration = 0.6 / speed;
  const _scaleIntensity = 1 + 0.08 * intensity;

  switch (type) {
    case "scroll":
      return {
        container: {
          hidden: { opacity: 0 },
          visible: {
            opacity: 1,
            transition: { staggerChildren: duration * 0.25 },
          },
          exit: { opacity: 0 },
        },
        item: {
          hidden: { opacity: 0, y: 40 * intensity, scale: 0.95 },
          visible: {
            opacity: 1,
            y: 0,
            scale: 1,
            transition: {
              duration,
              ease: [0.215, 0.61, 0.355, 1],
            },
          },
          exit: {
            opacity: 0,
            y: -40 * intensity,
            scale: 0.95,
            transition: { duration: duration * 0.4, ease: [0.55, 0.055, 0.675, 0.19] },
          },
        },
      };

    case "rhythm":
      return {
        container: {
          hidden: { opacity: 0 },
          visible: {
            opacity: 1,
            transition: { staggerChildren: duration * 0.15 },
          },
          exit: { opacity: 0 },
        },
        item: {
          hidden: {
            opacity: 0,
            scale: 0.7,
            y: 25 * intensity,
            rotate: -3 * intensity,
          },
          visible: {
            opacity: 1,
            scale: 1,
            y: 0,
            rotate: 0,
            transition: {
              duration: duration * 0.7,
              ease: [0.34, 1.56, 0.64, 1],
            },
          },
          exit: {
            opacity: 0,
            scale: 0.8,
            rotate: 2 * intensity,
            transition: { duration: duration * 0.25, ease: [0.55, 0.055, 0.675, 0.19] },
          },
        },
      };

    case "fade":
    default:
      return {
        container: {
          hidden: { opacity: 0 },
          visible: {
            opacity: 1,
            transition: { staggerChildren: duration * 0.35 },
          },
          exit: { opacity: 0 },
        },
        item: {
          hidden: { opacity: 0, y: 15 * intensity, filter: "blur(4px)" },
          visible: {
            opacity: 1,
            y: 0,
            filter: "blur(0px)",
            transition: {
              duration,
              ease: [0.25, 0.46, 0.45, 0.94],
            },
          },
          exit: {
            opacity: 0,
            y: -15 * intensity,
            filter: "blur(2px)",
            transition: { duration: duration * 0.45, ease: [0.55, 0.055, 0.675, 0.19] },
          },
        },
      };
  }
};

export const FullscreenLyrics: React.FC<FullscreenLyricsProps> = ({
  isOpen,
  onClose,
  lyrics: originalLyrics,
  translationLyrics,
  transliterationLyrics,
}) => {
  const storeCurrentTime = useAudioStore((state) => state.currentTime);
  const currentSong = useAudioStore((state) => state.currentSong);
  const isPlaying = useAudioStore((state) => state.isPlaying);
  const playbackRate = useAudioStore((state) => state.playbackRate || 1.0);
  const duration = useAudioStore((state) => state.duration);

  const { themeColors } = useAlbumTheme(currentSong?.cover);

  const { audioElement: _audioElement } = useAudioPlayer();

  const {
    showTranslation,
    showTransliteration,
    fontSize,
    lineHeight: _lineHeight,
    fontFamily,
    fontWeight,
    opacity: _opacity,
    alignment,
    animationType: _animationType,
    animationSpeed: _animationSpeed,
    animationIntensity: _animationIntensity,
    currentLineColor,
    inactiveLineColor,
    translationColor,
    textShadow,
    textShadowColor,
    textShadowBlur,
    textStroke,
    textStrokeColor,
    textStrokeWidth,
    lyricOffset,
  } = useLyricSettingsStore();

  const originalContent = originalLyrics || currentSong?.lyrics || "";
  const translationContent = translationLyrics || currentSong?.translationLyrics || "";
  const transliterationContent = transliterationLyrics || currentSong?.transliterationLyrics || "";

  const { lyrics, getCurrentLyricIndex, hasLyrics } = useBilingualLyricParser(
    originalContent,
    translationContent,
    transliterationContent
  );

  // 毫秒级高精度平滑时钟追踪
  const smoothTime = useInterpolatedTime(storeCurrentTime, isPlaying, playbackRate);

  const containerRef = useRef<HTMLDivElement>(null);
  const lyricsContainerRef = useRef<HTMLDivElement>(null);
  const currentIndex = getCurrentLyricIndex(smoothTime, lyricOffset);
  const [showSettings, setShowSettings] = useState(false);
  const [showHint, setShowHint] = useState(true);

  // 滚轮浏览状态与自动恢复跟随
  const [userScrollDelta, setUserScrollDelta] = useState(0);
  const [isUserScrolling, setIsUserScrolling] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const resumeTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 点击退出相关
  const lastClickTimeRef = useRef<number>(0);
  const clickCountRef = useRef<number>(0);
  const CLICK_DELAY = 300;

  // 隐藏提示
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        setShowHint(false);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // ESC 键退出全屏
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
      return () => {
        window.removeEventListener("keydown", handleKeyDown);
      };
    }
  }, [isOpen, onClose]);

  // 处理歌词区域空白处点击 - 退出全屏（排除歌词行与按钮）
  const handleLyricsClick = useCallback(
    (e: React.MouseEvent) => {
      if (
        (e.target as HTMLElement).closest("[data-settings-button]") ||
        (e.target as HTMLElement).closest("[data-lyric-line]")
      ) {
        return;
      }

      const now = Date.now();
      const timeSinceLastClick = now - lastClickTimeRef.current;

      if (timeSinceLastClick < CLICK_DELAY) {
        clickCountRef.current += 1;
        return;
      }

      clickCountRef.current = 1;
      lastClickTimeRef.current = now;

      onClose();
    },
    [onClose]
  );

  // 字体映射
  const fontFamilyClass = React.useMemo(() => {
    switch (fontFamily) {
      case "serif":
        return "font-serif";
      case "cursive":
        return "font-mono";
      default:
        return "font-sans";
    }
  }, [fontFamily]);

  // 对齐映射
  const alignmentClass = React.useMemo(() => {
    switch (alignment) {
      case "left":
        return "items-start text-left";
      case "right":
        return "items-end text-right";
      default:
        return "items-center text-center";
    }
  }, [alignment]);

  const lyricRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [offsetY, setOffsetY] = useState(0);

  // 初始化 refs 数组
  useEffect(() => {
    lyricRefs.current = lyricRefs.current.slice(0, lyrics.merged.length);
  }, [lyrics.merged]);

  const [containerHeight, setContainerHeight] = useState(0);

  // 监听容器大小变化
  useEffect(() => {
    if (!lyricsContainerRef.current) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerHeight(entry.contentRect.height);
      }
    });

    observer.observe(lyricsContainerRef.current);
    return () => observer.disconnect();
  }, []);

  const isInstrumentalOrShort = React.useMemo(() => {
    return hasLyrics && lyrics.merged.length <= 3;
  }, [hasLyrics, lyrics.merged.length]);

  // 计算偏移量以居中当前歌词
  useEffect(() => {
    if (isInstrumentalOrShort) {
      // 纯音乐/超短曲时把歌词偏移归零（跟随外部派生值）
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOffsetY(0);
      return;
    }

    if (currentIndex >= 0 && lyricRefs.current[currentIndex] && containerHeight > 0) {
      const element = lyricRefs.current[currentIndex];
      if (element) {
        const elementTop = element.offsetTop;
        const elementHeight = element.offsetHeight;
        const targetY = containerHeight / 2 - elementTop - elementHeight / 2;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setOffsetY(targetY);
      }
    } else if (currentIndex === -1 || containerHeight === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOffsetY(0);
    }
  }, [currentIndex, lyrics.merged, containerHeight, isInstrumentalOrShort]);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.stopPropagation();
    setIsUserScrolling(true);
    setUserScrollDelta((prev) => {
      const next = prev - e.deltaY * 0.85;
      return Math.max(-1200, Math.min(1200, next));
    });

    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
    }

    resumeTimerRef.current = setTimeout(() => {
      setIsUserScrolling(false);
      setUserScrollDelta(0);
    }, 3500);
  }, []);

  const handleResumeFollow = useCallback((e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    setIsUserScrolling(false);
    setUserScrollDelta(0);
  }, []);

  const targetOffsetY = isUserScrolling ? offsetY + userScrollDelta : offsetY;

  // 极速灵动的 Apple 物理弹簧参数（告别迟钝）
  const scrollTransition = React.useMemo(
    () => ({
      type: "spring" as const,
      stiffness: 240,
      damping: 26,
      mass: 0.65,
      restDelta: 0.001,
    }),
    []
  );

  if (!isOpen) return null;

  return (
    <div className="fullscreen-lyrics-root">
      <motion.div
        ref={containerRef}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.4 }}
        className="fixed inset-0 z-50 overflow-hidden"
      >
        {/* 背景层 - 动态主题色 */}
        <div className="absolute inset-0">
          {/* 专辑封面背景 */}
          {currentSong?.cover && (
            <div
              style={{
                backgroundImage: `url(${currentSong.cover})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                filter: "blur(100px) brightness(0.25) saturate(1.2)",
                position: "absolute",
                inset: "-10%", // 稍微扩大范围防止边缘模糊缺失
              }}
            />
          )}

          {/* 动态主题色渐变 */}
          <div
            className="absolute inset-0 opacity-60"
            style={{
              background: `linear-gradient(
                135deg, 
                ${themeColors.primary} 0%, 
                ${themeColors.secondary} 50%, 
                ${themeColors.accent} 100%
              )`,
            }}
          />

          {/* 渐变遮罩 - 增加层次感 */}
          <div className="absolute inset-0 bg-black/20" />
        </div>

        {/* 设置按钮 */}
        <button
          data-settings-button
          onClick={() => setShowSettings(true)}
          className="absolute top-8 left-8 z-30 p-3 rounded-full bg-white/5 backdrop-blur-2xl border border-white/10 hover:bg-white/10 transition-all active:scale-95"
        >
          <Settings className="w-5 h-5 text-white/80" />
        </button>

        {/* 歌词显示区域 */}
        <div
          ref={lyricsContainerRef}
          onClick={handleLyricsClick}
          onWheel={handleWheel}
          className="relative h-full w-full overflow-hidden px-8 cursor-pointer z-10"
          style={{
            maskImage: isInstrumentalOrShort
              ? "none"
              : "linear-gradient(to bottom, transparent 0%, black 20%, black 80%, transparent 100%)",
            WebkitMaskImage: isInstrumentalOrShort
              ? "none"
              : "linear-gradient(to bottom, transparent 0%, black 20%, black 80%, transparent 100%)",
          }}
        >
          {/* 用户手动浏览时的“恢复跟随”悬浮胶囊 */}
          <AnimatePresence>
            {isUserScrolling && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 15 }}
                className="absolute bottom-8 left-1/2 -translate-x-1/2 z-40"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={handleResumeFollow}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-white/90 text-black text-sm font-semibold shadow-[0_8px_30px_rgba(0,0,0,0.6)] backdrop-blur-md hover:bg-white active:scale-95 transition-all"
                >
                  <RotateCcw className="w-4 h-4 animate-spin-once" />
                  恢复自动跟随
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {!hasLyrics ? (
            <div
              className={`h-full flex flex-col justify-center items-center ${alignmentClass} space-y-4`}
            >
              <div className="w-16 h-16 rounded-2xl bg-white/10 backdrop-blur-2xl border border-white/20 flex items-center justify-center mb-2 text-white shadow-[0_0_35px_rgba(255,255,255,0.15)]">
                <Music2 className="w-8 h-8" />
              </div>
              <p className={`${fontFamilyClass} text-white/90 text-3xl font-bold tracking-tight`}>
                暂无歌词
              </p>
              <p className={`${fontFamilyClass} text-white/60 text-base font-medium`}>
                点击任意位置退出
              </p>
            </div>
          ) : isInstrumentalOrShort ? (
            /* 纯音乐 / 短歌词高亮度居中卡片展示 */
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              className="w-full h-full flex flex-col justify-center items-center text-center px-4"
            >
              <motion.div
                animate={{ scale: [1, 1.05, 1], opacity: [0.85, 1, 0.85] }}
                transition={{ repeat: Infinity, duration: 3.5, ease: "easeInOut" }}
                className="w-16 h-16 rounded-3xl bg-white/10 backdrop-blur-2xl border border-white/20 flex items-center justify-center mb-8 text-white shadow-[0_0_40px_rgba(255,255,255,0.2)]"
              >
                <Music2 className="w-8 h-8 text-white" />
              </motion.div>

              <div className="space-y-5 max-w-xl">
                {lyrics.merged.map((lyric, idx) => {
                  const isCurrent = idx === currentIndex || (currentIndex === -1 && idx === 0);
                  return (
                    <div key={`${lyric.time}-${idx}`} className="flex flex-col items-center">
                      <p
                        className={`${fontFamilyClass} tracking-tight transition-all duration-300`}
                        style={{
                          fontSize: isCurrent
                            ? `${Math.max(32, fontSize + 16)}px`
                            : `${Math.max(18, fontSize + 2)}px`,
                          lineHeight: 1.3,
                          fontWeight: isCurrent ? Math.max(700, fontWeight) : 500,
                          color: isCurrent
                            ? currentLineColor || "#ffffff"
                            : "rgba(255,255,255,0.75)",
                          textShadow: isCurrent
                            ? "0 2px 16px rgba(0,0,0,0.8), 0 0 35px rgba(255,255,255,0.3)"
                            : "0 1px 8px rgba(0,0,0,0.5)",
                        }}
                      >
                        {lyric.original}
                      </p>

                      {isCurrent && (
                        <motion.div
                          layoutId="fullscreenInstrumentalUnderline"
                          className="mt-4 h-1 rounded-full bg-gradient-to-r from-transparent via-white to-transparent shadow-[0_0_15px_rgba(255,255,255,0.9)]"
                          style={{ width: "48%" }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          ) : (
            <motion.div
              animate={{ y: targetOffsetY }}
              transition={scrollTransition}
              className={`absolute top-0 left-0 right-0 flex flex-col ${alignmentClass} space-y-10 max-w-5xl mx-auto w-full`}
              style={{
                paddingTop: containerHeight / 2,
                paddingBottom: containerHeight / 2,
                willChange: "transform",
              }}
            >
              {lyrics.merged.map((lyric, idx) => {
                const isCurrent = idx === currentIndex;
                const distance = Math.abs(idx - currentIndex);
                const isNear = distance <= 3;
                const isHovered = hoveredIdx === idx;

                const targetOpacity = isCurrent
                  ? 1.0
                  : isHovered
                    ? 0.95
                    : isNear
                      ? Math.max(0.35, 0.68 - distance * 0.11)
                      : 0.18;

                return (
                  <motion.div
                    key={`${lyric.time}-${idx}`}
                    ref={(el) => {
                      lyricRefs.current[idx] = el;
                    }}
                    initial={false}
                    animate={{
                      scale: isCurrent ? 1.05 : isHovered ? 1.02 : 1,
                      opacity: targetOpacity,
                      filter: isCurrent
                        ? "none"
                        : isNear
                          ? `blur(${Math.min(distance * 0.3, 1.2)}px)`
                          : "blur(2.2px)",
                    }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                    data-lyric-line
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      useAudioStore.getState().seekTo(lyric.time);
                      handleResumeFollow();
                    }}
                    className={`relative group flex flex-col ${alignmentClass} py-1.5 transition-colors duration-200 cursor-pointer`}
                  >
                    {/* 原文 */}
                    <p
                      className={`${fontFamilyClass} leading-snug tracking-tight`}
                      style={{
                        fontSize: isCurrent
                          ? `${Math.max(28, fontSize + 14)}px`
                          : `${Math.max(18, fontSize + 2)}px`,
                        lineHeight: 1.3,
                        fontWeight: isCurrent
                          ? Math.max(700, fontWeight)
                          : Math.max(500, fontWeight - 100),
                        color: isCurrent
                          ? currentLineColor || "#ffffff"
                          : inactiveLineColor || "rgba(255,255,255,0.65)",
                        textShadow: isCurrent
                          ? textShadow
                            ? `0 2px 14px rgba(0,0,0,0.7), 0 0 ${textShadowBlur}px ${textShadowColor || "rgba(255,255,255,0.25)"}`
                            : "0 2px 12px rgba(0,0,0,0.7)"
                          : "0 1px 6px rgba(0,0,0,0.4)",
                        WebkitTextStroke:
                          isCurrent && textStroke
                            ? `${textStrokeWidth}px ${textStrokeColor}`
                            : "none",
                      }}
                    >
                      {lyric.original}
                    </p>

                    {/* 悬停或手动浏览时显示的精美“跳到此句播放”小胶囊 */}
                    <AnimatePresence>
                      {isHovered && !isCurrent && (
                        <motion.div
                          initial={{ opacity: 0, y: -4, scale: 0.92 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -4, scale: 0.92 }}
                          transition={{ duration: 0.15 }}
                          className="mt-2.5"
                        >
                          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-xl border border-white/20 text-white text-xs font-medium shadow-[0_4px_16px_rgba(0,0,0,0.4)] transition-all">
                            ▶ 点击跳到此句播放
                          </span>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* 翻译 */}
                    {showTranslation && lyric.translation && (
                      <p
                        className={`${fontFamilyClass} mt-4 font-medium`}
                        style={{
                          fontSize: isCurrent
                            ? `${Math.max(18, fontSize + 2)}px`
                            : `${Math.max(15, fontSize - 2)}px`,
                          lineHeight: 1.4,
                          color: isCurrent
                            ? translationColor || "rgba(255,255,255,0.9)"
                            : "rgba(255,255,255,0.55)",
                        }}
                      >
                        {lyric.translation}
                      </p>
                    )}

                    {/* 音译 */}
                    {showTransliteration && lyric.transliteration && (
                      <p
                        className={`${fontFamilyClass} mt-2 italic font-light`}
                        style={{
                          fontSize: isCurrent
                            ? `${Math.max(16, fontSize)}px`
                            : `${Math.max(13, fontSize - 4)}px`,
                          lineHeight: 1.4,
                          color: isCurrent ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.45)",
                        }}
                      >
                        {lyric.transliteration}
                      </p>
                    )}
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </div>

        {/* 底部歌曲信息 */}
        <div className="absolute bottom-8 left-0 right-0 text-center pointer-events-none">
          <h3 className="text-white/90 text-lg font-medium mb-1">
            {currentSong?.title || "未选择歌曲"}
          </h3>
          <p className="text-white/50 text-sm">{currentSong?.artist || ""}</p>
        </div>

        {/* 点击提示 */}
        <AnimatePresence>
          {showHint && (
            <div className="absolute bottom-24 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none">
              <ChevronDown className="w-5 h-5 text-white/30 animate-bounce" />
              <p className="text-white/30 text-xs">点击歌词区域退出全屏</p>
            </div>
          )}
        </AnimatePresence>

        {/* 进度指示器 */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/10">
          <div
            className="h-full bg-white/60"
            style={{
              width: `${(smoothTime / (duration || 1)) * 100}%`,
            }}
          />
        </div>
      </motion.div>

      {/* 设置面板 */}
      <LyricSettingsPanel isOpen={showSettings} onClose={() => setShowSettings(false)} />
    </div>
  );
};

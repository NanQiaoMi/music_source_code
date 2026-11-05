"use client";

import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { motion, useReducedMotion, AnimatePresence } from "framer-motion";
import { FileText, Search, Music2, RotateCcw, Clock, FastForward, Rewind } from "lucide-react";
import { useAudioStore } from "@/store/audioStore";
import { useBilingualLyricParser } from "@/hooks/useBilingualLyricParser";
import { useLyricSettingsStore } from "@/store/lyricSettingsStore";
import { useUIStore } from "@/store/uiStore";
import { useInterpolatedTime } from "@/hooks/useInterpolatedTime";

interface LyricVisualizerProps {
  lyrics?: string;
  translationLyrics?: string;
  transliterationLyrics?: string;
}

export const LyricVisualizer: React.FC<LyricVisualizerProps> = ({
  lyrics: originalLyrics,
  translationLyrics,
  transliterationLyrics,
}) => {
  const storeCurrentTime = useAudioStore((state) => state.currentTime);
  const isPlaying = useAudioStore((state) => state.isPlaying);
  const playbackRate = useAudioStore((state) => state.playbackRate || 1.0);
  const currentSong = useAudioStore((state) => state.currentSong);
  const openPanel = useUIStore((state) => state.openPanel);
  const shouldReduceMotion = useReducedMotion();

  const {
    showTranslation,
    showTransliteration,
    fontSize,
    fontFamily,
    fontWeight,
    opacity: _opacity,
    alignment,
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
    adjustLyricOffset,
    setLyricOffset,
  } = useLyricSettingsStore();

  const originalContent = originalLyrics || currentSong?.lyrics || "";
  const translationContent = translationLyrics || currentSong?.translationLyrics || "";
  const transliterationContent = transliterationLyrics || currentSong?.transliterationLyrics || "";

  const { lyrics, getCurrentLyricIndex, hasLyrics } = useBilingualLyricParser(
    originalContent,
    translationContent,
    transliterationContent
  );

  // ---------------------------------------------------------------------------
  // 1. 高精度连续时钟平滑插值引擎 (消灭 250ms 节流顿挫，实现毫秒级精准跟手)
  // ---------------------------------------------------------------------------
  const smoothTime = useInterpolatedTime(storeCurrentTime, isPlaying, playbackRate);

  // 毫秒级计算当前歌词活跃行（叠加用户微调偏移量与心理声学提前量）
  const currentIndex = getCurrentLyricIndex(smoothTime, lyricOffset);

  // ---------------------------------------------------------------------------
  // 2. 交互状态管理（手动滚轮浏览 vs 自动吸附居中）
  // ---------------------------------------------------------------------------
  const lyricsContainerRef = useRef<HTMLDivElement>(null);
  const lyricRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [containerHeight, setContainerHeight] = useState(0);
  const [autoOffsetY, setAutoOffsetY] = useState(0);
  const [userScrollDelta, setUserScrollDelta] = useState(0);
  const [isUserScrolling, setIsUserScrolling] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [showOffsetControls, setShowOffsetControls] = useState(false);
  const resumeTimerRef = useRef<NodeJS.Timeout | null>(null);

  const alignmentClass = useMemo(() => {
    switch (alignment) {
      case "left":
        return "items-start text-left";
      case "right":
        return "items-end text-right";
      default:
        return "items-center text-center";
    }
  }, [alignment]);

  const fontFamilyClass = useMemo(() => {
    switch (fontFamily) {
      case "serif":
        return "font-serif";
      case "cursive":
        return "font-mono";
      default:
        return "font-sans";
    }
  }, [fontFamily]);

  const isInstrumentalOrShort = useMemo(() => {
    return hasLyrics && lyrics.merged.length <= 3;
  }, [hasLyrics, lyrics.merged.length]);

  useEffect(() => {
    lyricRefs.current = lyricRefs.current.slice(0, lyrics.merged.length);
  }, [lyrics.merged]);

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

  // 计算当前高亮行精准居中位置
  useEffect(() => {
    if (isInstrumentalOrShort) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAutoOffsetY(0);
      return;
    }

    if (currentIndex >= 0 && lyricRefs.current[currentIndex] && containerHeight > 0) {
      const element = lyricRefs.current[currentIndex];
      if (element) {
        const elementTop = element.offsetTop;
        const elementHeight = element.offsetHeight;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setAutoOffsetY(containerHeight / 2 - elementTop - elementHeight / 2);
      }
    } else if (currentIndex === -1 || containerHeight === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAutoOffsetY(0);
    }
  }, [currentIndex, lyrics.merged, containerHeight, isInstrumentalOrShort]);

  // 处理滚轮手动浏览与 3.5s 自动恢复跟随
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.stopPropagation();
    setIsUserScrolling(true);
    setUserScrollDelta((prev) => {
      // 阻尼缩放，限制浏览位移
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

  // 最终合成渲染偏移量：自动对齐量 + 用户临时手势滚轮量
  const targetOffsetY = isUserScrolling ? autoOffsetY + userScrollDelta : autoOffsetY;

  // 极速灵动的 Apple Music 物理弹簧参数（告别迟钝与慢半拍）
  const scrollTransition = useMemo(
    () => ({
      type: "spring" as const,
      stiffness: 240,
      damping: 26,
      mass: 0.65,
      restDelta: 0.001,
    }),
    []
  );

  return (
    <div
      ref={lyricsContainerRef}
      onWheel={handleWheel}
      className="relative w-full h-full overflow-hidden px-8 select-none"
      style={{
        maskImage: isInstrumentalOrShort
          ? "none"
          : "linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)",
        WebkitMaskImage: isInstrumentalOrShort
          ? "none"
          : "linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)",
      }}
    >
      {/* 顶部悬浮歌词时钟校准与微调药丸 */}
      <div
        className="absolute top-2 right-4 z-40 flex items-center gap-1.5 transition-opacity duration-300"
        onMouseEnter={() => setShowOffsetControls(true)}
        onMouseLeave={() => setShowOffsetControls(false)}
        onClick={(e) => e.stopPropagation()}
      >
        <AnimatePresence>
          {showOffsetControls ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, x: 10 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.9, x: 10 }}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-2xl border border-white/15 text-xs text-white/80 shadow-[0_8px_25px_rgba(0,0,0,0.5)]"
            >
              <Clock className="w-3.5 h-3.5 text-white/50 mr-1" />
              <span className="text-[11px] text-white/60">校准:</span>
              <button
                type="button"
                onClick={() => adjustLyricOffset(-0.5)}
                className="px-1.5 py-0.5 rounded hover:bg-white/20 text-white/90 font-mono text-[11px] transition-colors"
                title="提前0.5秒"
              >
                <Rewind className="w-3 h-3 inline mr-0.5" />
                -0.5s
              </button>
              <button
                type="button"
                onClick={() => setLyricOffset(0)}
                className={`px-1.5 py-0.5 rounded font-mono text-[11px] transition-colors ${
                  lyricOffset !== 0
                    ? "bg-amber-500/20 text-amber-300 font-semibold"
                    : "text-white/40 hover:bg-white/10"
                }`}
                title="重置为 0.0s"
              >
                {lyricOffset > 0 ? `+${lyricOffset.toFixed(1)}s` : `${lyricOffset.toFixed(1)}s`}
              </button>
              <button
                type="button"
                onClick={() => adjustLyricOffset(0.5)}
                className="px-1.5 py-0.5 rounded hover:bg-white/20 text-white/90 font-mono text-[11px] transition-colors"
                title="延后0.5秒"
              >
                +0.5s
                <FastForward className="w-3 h-3 inline ml-0.5" />
              </button>
            </motion.div>
          ) : lyricOffset !== 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.85 }}
              className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/30 text-[10px] font-mono text-amber-300 cursor-pointer"
              title="已设置歌词时间偏移，悬停可微调"
            >
              偏移: {lyricOffset > 0 ? `+${lyricOffset.toFixed(1)}s` : `${lyricOffset.toFixed(1)}s`}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* 底部用户手动浏览时的“恢复跟随”指示胶囊 */}
      <AnimatePresence>
        {isUserScrolling && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            className="absolute bottom-5 left-1/2 -translate-x-1/2 z-40"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={handleResumeFollow}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/90 text-black text-xs font-semibold shadow-[0_8px_25px_rgba(0,0,0,0.6)] backdrop-blur-md hover:bg-white active:scale-95 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5 animate-spin-once" />
              恢复自动跟随
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {!hasLyrics ? (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.35 }}
          className={`w-full h-full flex flex-col justify-center ${alignmentClass} px-4 sm:px-12 text-center`}
        >
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-xl border border-white/15 flex items-center justify-center mb-4 text-white/80 shadow-[0_0_25px_rgba(255,255,255,0.1)]">
            <Music2 className="w-6 h-6" />
          </div>
          <p className="text-xs uppercase tracking-[0.2em] text-white/50 mb-2 font-semibold">
            No Synced Lyrics
          </p>
          <p className="text-2xl font-bold text-white mb-2 tracking-tight">
            {currentSong?.title || "暂无歌词同步"}
          </p>
          <p className="text-sm text-white/70 mb-6 font-medium">
            {currentSong?.artist
              ? `${currentSong.artist} 还没有可用歌词`
              : "当前歌曲还没有可用歌词"}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openPanel("lyricsSearch");
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-black text-sm font-semibold hover:bg-white/90 shadow-lg transition-all active:scale-95"
            >
              <Search className="w-4 h-4" />
              搜索歌词
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openPanel("lyricsImport");
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/15 text-white text-sm font-medium hover:bg-white/25 border border-white/10 backdrop-blur-md transition-all active:scale-95"
            >
              <FileText className="w-4 h-4" />
              手动导入
            </button>
          </div>
        </motion.div>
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
            className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-2xl border border-white/20 flex items-center justify-center mb-6 text-white shadow-[0_0_35px_rgba(255,255,255,0.18)]"
          >
            <Music2 className="w-7 h-7 text-white" />
          </motion.div>

          <div className="space-y-4 max-w-lg">
            {lyrics.merged.map((lyric, idx) => {
              const isCurrent = idx === currentIndex || (currentIndex === -1 && idx === 0);
              return (
                <div key={`${lyric.time}-${idx}`} className="flex flex-col items-center">
                  <p
                    className={`${fontFamilyClass} tracking-tight transition-all duration-300`}
                    style={{
                      fontSize: isCurrent
                        ? `${Math.max(26, fontSize + 10)}px`
                        : `${Math.max(16, fontSize)}px`,
                      lineHeight: 1.3,
                      fontWeight: isCurrent ? Math.max(700, fontWeight) : 500,
                      color: isCurrent ? currentLineColor || "#ffffff" : "rgba(255,255,255,0.75)",
                      textShadow: isCurrent
                        ? "0 2px 14px rgba(0,0,0,0.7), 0 0 30px rgba(255,255,255,0.25)"
                        : "0 1px 8px rgba(0,0,0,0.5)",
                    }}
                  >
                    {lyric.original}
                  </p>

                  {isCurrent && (
                    <motion.div
                      layoutId="instrumentalUnderline"
                      className="mt-3.5 h-1 rounded-full bg-gradient-to-r from-transparent via-white to-transparent shadow-[0_0_12px_rgba(255,255,255,0.8)]"
                      style={{ width: "48%" }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </motion.div>
      ) : (
        /* 标准长歌词滚动区（极速灵动对齐、Apple 级弹簧质感、无任何顿挫） */
        <motion.div
          animate={{ y: targetOffsetY }}
          transition={shouldReduceMotion ? { duration: 0 } : scrollTransition}
          className={`absolute top-0 left-0 right-0 flex flex-col ${alignmentClass} space-y-9 max-w-full mx-auto w-full`}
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

            // 临近行清晰透亮，非高亮行保持优雅对比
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
                  opacity: targetOpacity,
                  scale: isCurrent ? 1.04 : isHovered ? 1.02 : 1,
                  filter: isCurrent
                    ? "none"
                    : isNear
                      ? `blur(${Math.min(distance * 0.3, 1.2)}px)`
                      : "blur(2.2px)",
                }}
                transition={
                  shouldReduceMotion ? { duration: 0 } : { duration: 0.3, ease: "easeOut" }
                }
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  useAudioStore.getState().seekTo(lyric.time);
                  handleResumeFollow();
                }}
                className={`relative group flex flex-col ${alignmentClass} py-1 transition-colors duration-200 cursor-pointer`}
              >
                <p
                  className={`${fontFamilyClass} leading-snug tracking-tight`}
                  style={{
                    fontSize: isCurrent
                      ? `${Math.max(26, fontSize + 10)}px`
                      : `${Math.max(17, fontSize)}px`,
                    lineHeight: 1.32,
                    fontWeight: isCurrent
                      ? Math.max(700, fontWeight)
                      : Math.max(500, fontWeight - 100),
                    color: isCurrent
                      ? currentLineColor || "#ffffff"
                      : isHovered
                        ? "#ffffff"
                        : inactiveLineColor || "rgba(255,255,255,0.65)",
                    textShadow: isCurrent
                      ? textShadow
                        ? `0 2px 14px rgba(0,0,0,0.7), 0 0 ${textShadowBlur}px ${textShadowColor || "rgba(255,255,255,0.25)"}`
                        : "0 2px 10px rgba(0,0,0,0.6)"
                      : "0 1px 6px rgba(0,0,0,0.4)",
                    WebkitTextStroke:
                      isCurrent && textStroke ? `${textStrokeWidth}px ${textStrokeColor}` : "none",
                  }}
                >
                  {lyric.original}
                  {isCurrent && (
                    <motion.span
                      aria-hidden="true"
                      className="mx-auto mt-2.5 block h-0.5 rounded-full"
                      initial={shouldReduceMotion ? false : { scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.35 }}
                      style={{
                        width: "52%",
                        transformOrigin:
                          alignment === "right"
                            ? "right"
                            : alignment === "left"
                              ? "left"
                              : "center",
                        background: currentLineColor || "#ffffff",
                        boxShadow: `0 0 10px ${currentLineColor || "#ffffff"}`,
                      }}
                    />
                  )}
                </p>

                {/* 悬停或手动浏览时显示的精美“跳到此句播放”小胶囊 */}
                <AnimatePresence>
                  {isHovered && !isCurrent && (
                    <motion.div
                      initial={{ opacity: 0, y: -4, scale: 0.92 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.92 }}
                      transition={{ duration: 0.15 }}
                      className="mt-2"
                    >
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-xl border border-white/20 text-white text-[11px] font-medium shadow-[0_4px_16px_rgba(0,0,0,0.4)] transition-all">
                        ▶ 点击跳到此句播放
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {showTranslation && lyric.translation && (
                  <p
                    className={`${fontFamilyClass} mt-3.5 font-medium`}
                    style={{
                      fontSize: isCurrent
                        ? `${Math.max(16, fontSize)}px`
                        : `${Math.max(14, fontSize - 3)}px`,
                      lineHeight: 1.4,
                      color: isCurrent
                        ? translationColor || "rgba(255,255,255,0.9)"
                        : "rgba(255,255,255,0.55)",
                    }}
                  >
                    {lyric.translation}
                  </p>
                )}

                {showTransliteration && lyric.transliteration && (
                  <p
                    className={`${fontFamilyClass} mt-1.5 italic font-light`}
                    style={{
                      fontSize: isCurrent
                        ? `${Math.max(14, fontSize - 3)}px`
                        : `${Math.max(12, fontSize - 6)}px`,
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
  );
};

"use client";

import React, { useRef, useEffect, memo } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { usePlaybackClock } from "@/hooks/usePlaybackClock";
import { useAudioStore } from "@/store/audioStore";
import { usePlayerStore } from "@/store/playerStore";
import { useBilingualLyricParser } from "@/hooks/useBilingualLyricParser";
import type { Song } from "@/types/song";

export interface FloatingLyricPopupProps {
  /** Whether the lyric preview popup is visible */
  isOpen: boolean;
  /** Callback fired when the popup requests closing (click outside, close button, ESC key) */
  onClose: () => void;
  /** Positioning mode relative to the compact capsule: top (above) or bottom (below) */
  position?: "top" | "bottom";
  /** Optional song to display. If omitted, falls back to audioStore/playerStore current song */
  song?: Song | null;
  /** Optional additional CSS class names */
  className?: string;
}

/**
 * FloatingLyricPopup
 *
 * A compact Apple-style glassmorphic popup displaying synchronized bilingual lyrics.
 * Anchored to the floating compact controls capsule with automatic center auto-scroll.
 */
export const FloatingLyricPopup: React.FC<FloatingLyricPopupProps> = memo(
  function FloatingLyricPopup({
    isOpen,
    onClose,
    position = "top",
    song: songProp,
    className = "",
  }) {
    const prefersReducedMotion = useReducedMotion() === true;

    // Resolve song from props or global stores
    const audioSong = useAudioStore((state) => state.currentSong);
    const playerSong = usePlayerStore((state) => state.currentSong);
    const currentSong = songProp !== undefined ? songProp : audioSong || playerSong || null;

    // Media clock and seek control
    const { currentTime } = usePlaybackClock();
    const seekTo = useAudioStore((state) => state.seekTo);

    // Bilingual lyrics parser
    const { lyrics, getCurrentLyricIndex } = useBilingualLyricParser(
      currentSong?.lyrics,
      currentSong?.translationLyrics,
      currentSong?.transliterationLyrics
    );

    const lyricList = lyrics.merged;
    const currentLyricIndex = getCurrentLyricIndex(currentTime);

    // DOM references for auto-scroll and click-outside
    const popupRef = useRef<HTMLDivElement | null>(null);
    const activeLineRef = useRef<HTMLDivElement | null>(null);

    // Smooth auto-scroll active lyric line to center
    useEffect(() => {
      if (!isOpen) return;

      const timer = setTimeout(() => {
        if (activeLineRef.current) {
          activeLineRef.current.scrollIntoView({
            behavior: prefersReducedMotion ? "auto" : "smooth",
            block: "center",
          });
        }
      }, 50);

      return () => clearTimeout(timer);
    }, [currentLyricIndex, isOpen, prefersReducedMotion]);

    // Click outside detection to auto-close
    useEffect(() => {
      if (!isOpen) return;

      const handleClickOutside = (e: MouseEvent | TouchEvent) => {
        if (popupRef.current && !popupRef.current.contains(e.target as Node)) {
          onClose();
        }
      };

      const handleEscapeKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          onClose();
        }
      };

      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside);
      window.addEventListener("keydown", handleEscapeKey);

      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
        document.removeEventListener("touchstart", handleClickOutside);
        window.removeEventListener("keydown", handleEscapeKey);
      };
    }, [isOpen, onClose]);

    const positionClasses = position === "bottom" ? "top-full mt-3" : "bottom-full mb-3";

    return (
      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={popupRef}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.95 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.95 }}
            transition={
              prefersReducedMotion
                ? { duration: 0.01 }
                : { type: "spring", stiffness: 450, damping: 30, mass: 0.8 }
            }
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className={`absolute left-1/2 -translate-x-1/2 z-50 w-[280px] h-[180px] rounded-2xl flex flex-col overflow-hidden select-none ${positionClasses} ${className}`}
            style={{
              background: "rgba(18, 18, 24, 0.88)",
              backdropFilter: "blur(28px) saturate(190%)",
              WebkitBackdropFilter: "blur(28px) saturate(190%)",
              border: "1px solid rgba(255, 255, 255, 0.15)",
              boxShadow: "0 16px 40px rgba(0, 0, 0, 0.6), inset 0 1px 1px rgba(255, 255, 255, 0.2)",
            }}
          >
            {/* Header: Title, Artist, Close Icon */}
            <div className="flex items-center justify-between px-3.5 pt-2.5 pb-2 border-b border-white/10 flex-shrink-0">
              <div className="min-w-0 pr-2">
                <h4
                  className="text-xs font-semibold text-white/90 truncate leading-tight"
                  title={currentSong?.title || "暂无曲目"}
                >
                  {currentSong?.title || "暂无播放"}
                </h4>
                <p
                  className="text-[10.5px] text-white/50 truncate leading-tight mt-0.5"
                  title={currentSong?.artist || "未知歌手"}
                >
                  {currentSong?.artist?.replace(/;/g, ", ") || "未知歌手"}
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                className="w-5 h-5 rounded-full flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-colors flex-shrink-0 cursor-pointer"
                aria-label="关闭歌词窗口"
                title="关闭"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Scrollable Lyric Lines List */}
            <div className="flex-1 overflow-y-auto px-3.5 py-2.5 space-y-2.5 text-center scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              {lyricList.length > 0 ? (
                lyricList.map((line, idx) => {
                  const isActive = idx === currentLyricIndex;
                  return (
                    <div
                      key={`${line.time}-${idx}`}
                      ref={isActive ? activeLineRef : null}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (typeof line.time === "number" && !isNaN(line.time)) {
                          seekTo(line.time);
                        }
                      }}
                      className={`cursor-pointer transition-all duration-200 select-none py-0.5 ${
                        isActive
                          ? "text-white font-medium scale-[1.02] drop-shadow-[0_0_8px_rgba(255,255,255,0.4)]"
                          : "text-white/40 hover:text-white/70"
                      }`}
                    >
                      <p className="text-[11.5px] leading-snug tracking-tight">{line.original}</p>
                      {line.translation && (
                        <p
                          className={`text-[10px] leading-snug mt-0.5 tracking-tight ${
                            isActive ? "text-white/80" : "text-white/30"
                          }`}
                        >
                          {line.translation}
                        </p>
                      )}
                      {line.transliteration && (
                        <p
                          className={`text-[9.5px] leading-snug mt-0.5 italic tracking-tight ${
                            isActive ? "text-white/70" : "text-white/25"
                          }`}
                        >
                          {line.transliteration}
                        </p>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="h-full flex items-center justify-center text-white/40 text-[11px] select-none py-6">
                  暂无可用歌词
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    );
  }
);

FloatingLyricPopup.displayName = "FloatingLyricPopup";

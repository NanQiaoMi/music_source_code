"use client";

import React, { useState, useRef, useCallback, useEffect, memo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlaybackClock } from "@/hooks/usePlaybackClock";
import { useAudioStore } from "@/store/audioStore";

export interface FloatingCapsuleProgressRailProps {
  /** Optional additional CSS classes */
  className?: string;
  /** Optional callback invoked when dragging begins */
  onSeekStart?: () => void;
  /** Optional callback invoked when dragging ends with target time in seconds */
  onSeekEnd?: (targetTime: number) => void;
}

/** Format seconds to mm:ss */
function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/**
 * FloatingCapsuleProgressRail
 *
 * An ultra-fine micro-progress scrubber for the bottom edge of floating compact controls.
 * Normal height: 1.5px; expands to 3.5px when hovered or dragging with an expanded hit area.
 */
export const FloatingCapsuleProgressRail: React.FC<FloatingCapsuleProgressRailProps> = memo(
  function FloatingCapsuleProgressRail({ className = "", onSeekStart, onSeekEnd }) {
    const playbackSnapshot = usePlaybackClock();
    const storeTime = useAudioStore((state) => state.currentTime);
    const storeDuration = useAudioStore((state) => state.duration);
    const seekTo = useAudioStore((state) => state.seekTo);

    const hasPlaybackTarget = playbackSnapshot.targetSongId !== null;
    const currentTime = hasPlaybackTarget ? playbackSnapshot.currentTime : storeTime;
    const duration = hasPlaybackTarget ? playbackSnapshot.duration : storeDuration;

    const railRef = useRef<HTMLDivElement | null>(null);
    const [railWidth, setRailWidth] = useState(0);

    const [isHovered, setIsHovered] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [scrubPercent, setScrubPercent] = useState<number | null>(null);
    const [tooltipState, setTooltipState] = useState<{
      visible: boolean;
      x: number;
      time: number;
    }>({ visible: false, x: 0, time: 0 });

    // Track active window drag listeners to avoid leaks on unmount
    const cleanupDragListenersRef = useRef<(() => void) | null>(null);

    // Measure element width dynamically via ResizeObserver for precise tooltip clamping
    useEffect(() => {
      const el = railRef.current;
      if (!el) return;
      const observer = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry) {
          setRailWidth(entry.contentRect.width);
        }
      });
      observer.observe(el);
      return () => observer.disconnect();
    }, []);

    // Clean up any remaining window listeners on component unmount
    useEffect(() => {
      return () => {
        if (cleanupDragListenersRef.current) {
          cleanupDragListenersRef.current();
          cleanupDragListenersRef.current = null;
        }
      };
    }, []);

    // Calculate normalized progress percentage
    const actualRatio =
      duration > 0 && !isNaN(currentTime) ? Math.min(Math.max(currentTime / duration, 0), 1) : 0;
    const displayRatio = scrubPercent !== null ? scrubPercent : actualRatio;
    const progressPercent = displayRatio * 100;

    // Calculate progress ratio, clamped pixel X, and target time from pointer clientX
    const calculateProgressFromPointer = useCallback(
      (clientX: number) => {
        const bar = railRef.current;
        if (!bar || !duration || duration <= 0) {
          return { ratio: 0, x: 0, time: 0 };
        }

        const rect = bar.getBoundingClientRect();
        if (rect.width <= 0) {
          return { ratio: 0, x: 0, time: 0 };
        }

        const clampedX = Math.max(0, Math.min(clientX - rect.left, rect.width));
        const ratio = clampedX / rect.width;
        const targetTime = ratio * duration;

        return { ratio, x: clampedX, time: targetTime };
      },
      [duration]
    );

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      // Respond only to main mouse button or touch
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      onSeekStart?.();
      setIsDragging(true);

      const { ratio, x, time } = calculateProgressFromPointer(e.clientX);
      setScrubPercent(ratio);
      setTooltipState({ visible: true, x, time });

      const handlePointerMove = (ev: PointerEvent) => {
        const {
          ratio: newRatio,
          x: newX,
          time: newTime,
        } = calculateProgressFromPointer(ev.clientX);
        setScrubPercent(newRatio);
        setTooltipState({ visible: true, x: newX, time: newTime });
      };

      const handlePointerUp = (ev: PointerEvent) => {
        const { time: finalTime } = calculateProgressFromPointer(ev.clientX);
        seekTo(finalTime);
        onSeekEnd?.(finalTime);

        setScrubPercent(null);
        setIsDragging(false);
        setTooltipState((prev) => ({ ...prev, visible: false }));

        if (cleanupDragListenersRef.current) {
          cleanupDragListenersRef.current();
          cleanupDragListenersRef.current = null;
        }
      };

      const cleanup = () => {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", handlePointerUp);
        window.removeEventListener("pointercancel", handlePointerUp);
      };

      cleanupDragListenersRef.current = cleanup;

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", handlePointerUp);
      window.addEventListener("pointercancel", handlePointerUp);
    };

    const handlePointerEnter = () => {
      setIsHovered(true);
    };

    const handlePointerLeave = () => {
      setIsHovered(false);
      if (!isDragging) {
        setTooltipState((prev) => ({ ...prev, visible: false }));
      }
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (isDragging) return;
      const { x, time } = calculateProgressFromPointer(e.clientX);
      setTooltipState({ visible: true, x, time });
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!duration || duration <= 0) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        e.stopPropagation();
        seekTo(Math.max(0, currentTime - 5));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        e.stopPropagation();
        seekTo(Math.min(duration, currentTime + 5));
      }
    };

    // Clamped tooltip X position: ensure tooltip stays inside bounds (half-width ~22px)
    const clampedTooltipX = Math.max(
      22,
      Math.min(tooltipState.x, railWidth > 0 ? railWidth - 22 : tooltipState.x)
    );

    const isExpanded = isHovered || isDragging;

    return (
      <div
        ref={railRef}
        role="slider"
        aria-label="播放进度"
        aria-valuemin={0}
        aria-valuemax={duration > 0 ? duration : 100}
        aria-valuenow={scrubPercent !== null ? scrubPercent * duration : currentTime}
        aria-valuetext={formatTime(currentTime)}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onPointerMove={handlePointerMove}
        onKeyDown={handleKeyDown}
        className={`absolute bottom-0 left-6 right-6 h-3 flex items-end pb-[1px] cursor-pointer select-none group z-10 focus:outline-none ${className}`}
      >
        {/* Hover Scrub Floating Tooltip */}
        <AnimatePresence>
          {isExpanded && tooltipState.visible && duration > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 3, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 2, scale: 0.92 }}
              transition={{ duration: 0.12, ease: "easeOut" }}
              className="absolute bottom-3.5 -translate-x-1/2 pointer-events-none z-30 px-1.5 py-0.5 rounded-md bg-black/85 backdrop-blur-md border border-white/20 shadow-[0_4px_12px_rgba(0,0,0,0.5)] text-[10px] font-mono font-medium text-white/90 select-none whitespace-nowrap"
              style={{ left: `${clampedTooltipX}px` }}
            >
              {formatTime(tooltipState.time)}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Progress Track */}
        <div
          className="relative w-full rounded-full overflow-hidden transition-[height] duration-200 ease-out"
          style={{
            height: isExpanded ? "3.5px" : "1.5px",
            backgroundColor: "rgba(255, 255, 255, 0.12)",
          }}
        >
          {/* Progress Fill */}
          <div
            className="h-full rounded-full"
            style={{
              width: `${progressPercent}%`,
              background:
                "linear-gradient(90deg, rgba(255, 255, 255, 0.45), rgba(255, 255, 255, 0.95))",
              boxShadow: "0 0 6px rgba(255, 255, 255, 0.5)",
              transition: isDragging ? "none" : "width 100ms linear",
            }}
          />
        </div>
      </div>
    );
  }
);

FloatingCapsuleProgressRail.displayName = "FloatingCapsuleProgressRail";

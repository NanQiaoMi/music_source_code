"use client";

import React, { useEffect, useCallback, useState, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useAudioStore } from "@/store/audioStore";
import { usePlayerStore } from "@/store/playerStore";
import { useUIStore } from "@/store/uiStore";
import { FloatingCompactControlsState } from "./floating/FloatingCompactControlsState";

const STORAGE_KEY = "mimi_floating_player_pos";
const CAPSULE_WIDTH = 480;
const CAPSULE_HEIGHT = 56;
const SAFE_MARGIN = 16;
const SNAP_THRESHOLD = 28;

function getInitialPosition(): { x: number; y: number } {
  if (typeof window === "undefined") return { x: 28, y: 280 };
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (typeof parsed?.x === "number" && typeof parsed?.y === "number") {
        const maxX = Math.max(SAFE_MARGIN, window.innerWidth - CAPSULE_WIDTH - SAFE_MARGIN);
        const maxY = Math.max(SAFE_MARGIN, window.innerHeight - CAPSULE_HEIGHT - SAFE_MARGIN);
        return {
          x: Math.max(SAFE_MARGIN, Math.min(maxX, parsed.x)),
          y: Math.max(SAFE_MARGIN, Math.min(maxY, parsed.y)),
        };
      }
    }
  } catch {
    // 容错降级
  }
  return { x: 28, y: 280 };
}

export interface FloatingPlayerProps {
  className?: string;
}

export const FloatingPlayer: React.FC<FloatingPlayerProps> = ({ className = "" }) => {
  const prefersReducedMotion = useReducedMotion() === true;
  const audioSong = useAudioStore((state) => state.currentSong);
  const playerSong = usePlayerStore((state) => state.currentSong);
  const currentSong = audioSong || playerSong;

  const volume = useAudioStore((state) => state.volume);
  const setVolume = useAudioStore((state) => state.setVolume);
  const toggleMute = useAudioStore((state) => state.toggleMute);
  const currentView = useUIStore((state) => state.currentView);
  const setCurrentView = useUIStore((state) => state.setCurrentView);
  const isShelf3DOpen = useUIStore((state) => state.isShelf3DOpen || state.panels.shelf3D);

  // 当切换到全屏 3D 大播放器或沉浸式可视化时优雅避让隐藏
  const isHiddenView = currentView === "player" || currentView === "visualization";

  // 物理拖拽坐标管理 (默认停留在左侧中段舒适区 left: 28, top: 280)
  const [position, setPosition] = useState<{ x: number; y: number }>(getInitialPosition);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const elementStartPosRef = useRef<{ x: number; y: number }>({ x: 28, y: 280 });
  const currentPosRef = useRef<{ x: number; y: number }>({ x: 28, y: 280 });

  // 同步初始化引用
  useEffect(() => {
    currentPosRef.current = position;
  }, [position]);

  // 视口尺寸变化时自动钳制 (Clamp)，防止窗口缩小时胶囊漂出视口
  useEffect(() => {
    const handleResize = () => {
      setPosition((prev) => {
        const maxX = Math.max(SAFE_MARGIN, window.innerWidth - CAPSULE_WIDTH - SAFE_MARGIN);
        const maxY = Math.max(SAFE_MARGIN, window.innerHeight - CAPSULE_HEIGHT - SAFE_MARGIN);
        const clampedX = Math.max(SAFE_MARGIN, Math.min(maxX, prev.x));
        const clampedY = Math.max(SAFE_MARGIN, Math.min(maxY, prev.y));
        if (clampedX !== prev.x || clampedY !== prev.y) {
          const clamped = { x: clampedX, y: clampedY };
          currentPosRef.current = clamped;
          return clamped;
        }
        return prev;
      });
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handlePointerDown = useCallback(
    (clientX: number, clientY: number) => {
      setIsDragging(true);
      dragStartPosRef.current = { x: clientX, y: clientY };
      elementStartPosRef.current = { ...position };

      const handlePointerMove = (e: MouseEvent | TouchEvent) => {
        const curX = "touches" in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
        const curY = "touches" in e ? e.touches[0].clientY : (e as MouseEvent).clientY;
        const dx = curX - dragStartPosRef.current.x;
        const dy = curY - dragStartPosRef.current.y;

        const maxX = Math.max(SAFE_MARGIN, window.innerWidth - CAPSULE_WIDTH - SAFE_MARGIN);
        const maxY = Math.max(SAFE_MARGIN, window.innerHeight - CAPSULE_HEIGHT - SAFE_MARGIN);

        const newX = Math.max(SAFE_MARGIN, Math.min(maxX, elementStartPosRef.current.x + dx));
        const newY = Math.max(SAFE_MARGIN, Math.min(maxY, elementStartPosRef.current.y + dy));

        const updated = { x: newX, y: newY };
        currentPosRef.current = updated;
        setPosition(updated);
      };

      const handlePointerUp = () => {
        setIsDragging(false);
        window.removeEventListener("mousemove", handlePointerMove);
        window.removeEventListener("mouseup", handlePointerUp);
        window.removeEventListener("touchmove", handlePointerMove);
        window.removeEventListener("touchend", handlePointerUp);

        // 磁吸阻尼停靠至 16px 安全边界
        const maxX = Math.max(SAFE_MARGIN, window.innerWidth - CAPSULE_WIDTH - SAFE_MARGIN);
        const maxY = Math.max(SAFE_MARGIN, window.innerHeight - CAPSULE_HEIGHT - SAFE_MARGIN);
        let finalX = Math.max(SAFE_MARGIN, Math.min(maxX, currentPosRef.current.x));
        let finalY = Math.max(SAFE_MARGIN, Math.min(maxY, currentPosRef.current.y));

        if (finalX < SAFE_MARGIN + SNAP_THRESHOLD) finalX = SAFE_MARGIN;
        else if (finalX > maxX - SNAP_THRESHOLD) finalX = maxX;

        if (finalY < SAFE_MARGIN + SNAP_THRESHOLD) finalY = SAFE_MARGIN;
        else if (finalY > maxY - SNAP_THRESHOLD) finalY = maxY;

        const snapped = { x: finalX, y: finalY };
        setPosition(snapped);
        currentPosRef.current = snapped;

        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(snapped));
        } catch {
          // 容错降级
        }
      };

      window.addEventListener("mousemove", handlePointerMove);
      window.addEventListener("mouseup", handlePointerUp);
      window.addEventListener("touchmove", handlePointerMove, { passive: true });
      window.addEventListener("touchend", handlePointerUp);
    },
    [position]
  );

  const dragHandlers = {
    onMouseDown: (e: React.MouseEvent) => {
      if ((e.target as HTMLElement).closest("button, a, input, .control-interactive")) return;
      handlePointerDown(e.clientX, e.clientY);
    },
    onTouchStart: (e: React.TouchEvent) => {
      if ((e.target as HTMLElement).closest("button, a, input, .control-interactive")) return;
      if (e.touches.length > 0) {
        handlePointerDown(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
  };

  // 全局快捷键
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }

      if (e.shiftKey) {
        const { currentTime: curTime, duration: totalDur } = useAudioStore.getState();
        if (e.code === "ArrowLeft") {
          e.preventDefault();
          useAudioStore.getState().seekTo(Math.max(0, curTime - 5));
        } else if (e.code === "ArrowRight") {
          e.preventDefault();
          useAudioStore.getState().seekTo(Math.min(totalDur || 100, curTime + 5));
        } else if (e.code === "ArrowUp") {
          e.preventDefault();
          setVolume(Math.min(1, volume + 0.05));
        } else if (e.code === "ArrowDown") {
          e.preventDefault();
          setVolume(Math.max(0, volume - 0.05));
        }
      }

      if ((e.key === "m" || e.key === "M") && !e.metaKey && !e.ctrlKey && !e.altKey) {
        toggleMute();
      }
    },
    [volume, setVolume, toggleMute]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  if (!currentSong || isShelf3DOpen) return null;

  return (
    <motion.aside
      aria-label="悬浮音乐播放器"
      className={`fixed z-[99999] select-none ${className}`}
      style={{
        left: position.x,
        top: position.y,
        touchAction: "none",
        willChange: isDragging ? "left, top" : "auto",
        pointerEvents: isHiddenView ? "none" : "auto",
      }}
      initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.95, y: 12 }}
      animate={isHiddenView ? { opacity: 0, scale: 0.94, y: 10 } : { opacity: 1, scale: 1, y: 0 }}
      exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.95, y: 12 }}
      transition={
        prefersReducedMotion ? { duration: 0.01 } : { type: "spring", stiffness: 420, damping: 28 }
      }
    >
      {/* 常驻 480px 舒展单例胶囊控制器 (彻底消除 Hover 宽度缩放与文字挤压) */}
      <FloatingCompactControlsState
        onExpandFull={() => setCurrentView("player")}
        onCollapseToMini={() => {}}
        dragHandlers={dragHandlers}
        menuPosition={position.y < 220 ? "bottom" : "top"}
        showGlow
      />
    </motion.aside>
  );
};

export default FloatingPlayer;

"use client";

import { useEffect } from "react";
import { usePlaybackClock } from "@/hooks/usePlaybackClock";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useUiShellStore } from "@/store/uiShellStore";

/** 写在 <html> 上的属性名；globals.css 依据它暂停装饰性无限动画。 */
export const AMBIENT_MOTION_ATTR = "data-ambient-motion";

export type AmbientMotionState = "running" | "paused";

export interface AmbientMotionInputs {
  isPlaying: boolean;
  prefersReducedMotion: boolean;
  currentView: string;
}

/**
 * 装饰性动效（背景光斑、黑胶旋转/扫光、时钟冒号等）只在"有人在看、且确实在播放"时运行。
 *
 * 这些动画单看都便宜，但它们位于大面积模糊/毛玻璃层之下，每一帧都会迫使整层重新模糊。
 * 在 Retina + Intel 核显上实测：首页空闲时它们把帧率从 58fps 拖到 31–44fps。
 * - 没在播放：画面静止，暂停在当前帧（animation-play-state，恢复时不跳变）；
 * - 系统开启「减弱动态效果」：始终暂停；
 * - 可视化视图：首页与背景被全屏画布盖住，看不见的动画没必要跑。
 */
export function resolveAmbientMotion({
  isPlaying,
  prefersReducedMotion,
  currentView,
}: AmbientMotionInputs): AmbientMotionState {
  if (prefersReducedMotion) return "paused";
  if (currentView === "visualization") return "paused";
  return isPlaying ? "running" : "paused";
}

export function useAmbientMotionGate(): AmbientMotionState {
  const isPlaying = usePlaybackClock((state) => state.isPlaying);
  const prefersReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const currentView = useUiShellStore((state) => state.currentView);

  const state = resolveAmbientMotion({ isPlaying, prefersReducedMotion, currentView });

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute(AMBIENT_MOTION_ATTR, state);
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    return () => root.removeAttribute(AMBIENT_MOTION_ATTR);
  }, []);

  return state;
}

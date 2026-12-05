"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { SPLASH_T0_ATTR, readSplashMode } from "./splashBoot";
import { SPLASH_TIMING } from "./splashTimeline";
import { SPLASH_ROOT_VARS, SplashArtwork, cx } from "./SplashArtwork";
import styles from "./CantoSplash.module.css";

/**
 * Canto 开屏（构成主义版）。
 *
 * 画面全部由 CSS 关键帧驱动（见 CantoSplash.module.css），这里只负责：
 * 1) 把时间轴 / 构图常量写成 CSS 变量；
 * 2) 状态机 playing → split | fade → done（done 后整体卸载，不留任何 DOM）。
 *
 * 播不播、播完整版还是短版由 <head> 里的 CantoSplashBootScript 在首帧前决定；
 * 这里读取同一结果来安排退场时刻。
 */

type Phase = "playing" | "split" | "fade" | "done";

interface PlaybackContext {
  t0: number;
  skipMs: number;
  reduced: boolean;
  exited: boolean;
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;
}

export function CantoSplashScreen() {
  const [phase, setPhase] = useState<Phase>("playing");
  const ctxRef = useRef<PlaybackContext | null>(null);
  const idPrefix = `canto-splash-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const exit = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx || ctx.exited) return;
    ctx.exited = true;
    const progress = performance.now() - ctx.t0 + ctx.skipMs;
    setPhase(ctx.reduced || progress < SPLASH_TIMING.splitReadyMs ? "fade" : "split");
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const mode = readSplashMode(root, window.location);
    if (mode === "off") {
      const t = window.setTimeout(() => setPhase("done"), 0);
      return () => window.clearTimeout(t);
    }

    const now = performance.now();
    const rawT0 = root.getAttribute(SPLASH_T0_ATTR);
    const parsedT0 = rawT0 === null ? Number.NaN : Number(rawT0);
    const t0 = Number.isFinite(parsedT0) && parsedT0 <= now ? parsedT0 : now;
    const reduced = prefersReducedMotion();
    const skipMs = mode === "short" ? SPLASH_TIMING.shortSkipMs : 0;
    ctxRef.current = { t0, skipMs, reduced, exited: false };

    const total = reduced ? SPLASH_TIMING.reducedHoldMs : SPLASH_TIMING.fullMs - skipMs;
    const timer = window.setTimeout(exit, Math.max(0, total - (now - t0)));
    const onKeyDown = () => exit();
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [exit]);

  useEffect(() => {
    if (phase !== "split" && phase !== "fade") return;
    const ms = phase === "split" ? SPLASH_TIMING.splitExitMs : SPLASH_TIMING.fadeExitMs;
    const t = window.setTimeout(() => setPhase("done"), ms);
    return () => window.clearTimeout(t);
  }, [phase]);

  if (phase === "done") return null;

  return (
    <div
      data-testid="canto-splash-screen"
      data-phase={phase}
      role="presentation"
      className={cx(
        styles.root,
        phase === "fade" && styles.fading,
        phase === "split" && styles.splitting
      )}
      style={SPLASH_ROOT_VARS}
      onClick={exit}
    >
      {phase === "split" ? (
        <>
          <div
            data-testid="canto-splash-half"
            data-half="top"
            className={cx(styles.half, styles.halfTop)}
          >
            <SplashArtwork live={false} idPrefix={`${idPrefix}-top`} />
          </div>
          <div
            data-testid="canto-splash-half"
            data-half="bottom"
            className={cx(styles.half, styles.halfBottom)}
          >
            <SplashArtwork live={false} idPrefix={`${idPrefix}-bottom`} />
          </div>
        </>
      ) : (
        <SplashArtwork live idPrefix={idPrefix} />
      )}
    </div>
  );
}

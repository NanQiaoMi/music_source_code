"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  CANTO_CRESCENT_PATH,
  CANTO_EMBLEM_CENTER,
  CANTO_ORBIT_ARCS,
  CANTO_ORBIT_NODES,
  CANTO_SPEARS,
} from "./cantoEmblemPaths";

export const CANTO_SPLASH_TIMING = {
  /** Total active choreography duration before curtain reveal begins (ms) */
  fullSequenceMs: 2580,
  /** Calm shortened duration when prefers-reduced-motion is active (ms) */
  reducedMotionMs: 900,
  /** Graceful exit curtain transition duration (ms) */
  exitDurationMs: 450,
} as const;

type SplashPhase = "playing" | "exiting" | "done";

const SACRED_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const SPEAR_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

function isDesktopLyricsWindow(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("desktop-lyrics") === "true";
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function CantoSplashScreen() {
  const [phase, setPhase] = useState<SplashPhase>(() =>
    isDesktopLyricsWindow() ? "done" : "playing"
  );
  const [reducedMotion] = useState<boolean>(() => prefersReducedMotion());

  const beginExit = useCallback(() => {
    setPhase((prev) => (prev === "playing" ? "exiting" : prev));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || phase !== "playing") return;

    const activeDuration = reducedMotion
      ? CANTO_SPLASH_TIMING.reducedMotionMs
      : CANTO_SPLASH_TIMING.fullSequenceMs;

    const timer = window.setTimeout(beginExit, activeDuration);
    return () => window.clearTimeout(timer);
  }, [phase, reducedMotion, beginExit]);

  useEffect(() => {
    if (phase !== "exiting") return;
    const doneTimer = window.setTimeout(() => {
      setPhase("done");
    }, CANTO_SPLASH_TIMING.exitDurationMs);
    return () => window.clearTimeout(doneTimer);
  }, [phase]);

  useEffect(() => {
    if (phase !== "playing") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        beginExit();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, beginExit]);

  if (phase === "done") return null;

  const isExiting = phase === "exiting";
  const origin = `${CANTO_EMBLEM_CENTER.x}px ${CANTO_EMBLEM_CENTER.y}px`;

  return (
    <motion.div
      data-testid="canto-splash-screen"
      data-phase={phase}
      role="dialog"
      aria-label="Canto 开屏仪式"
      aria-modal="true"
      onClick={beginExit}
      initial={{ opacity: 1, scale: 1 }}
      animate={
        isExiting ? { opacity: 0, scale: reducedMotion ? 1 : 1.03 } : { opacity: 1, scale: 1 }
      }
      transition={{
        duration: CANTO_SPLASH_TIMING.exitDurationMs / 1000,
        ease: SACRED_EASE,
      }}
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden select-none bg-[#141413] ${
        isExiting ? "pointer-events-none" : "cursor-pointer"
      }`}
    >
      {/* Act 1: Cathedral zenith skylight glow */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: reducedMotion ? 0.3 : 0.9, ease: SACRED_EASE }}
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 52% 44% at 50% 34%, rgba(217, 119, 87, 0.16) 0%, rgba(250, 249, 245, 0.03) 45%, rgba(20, 20, 19, 0) 76%)",
        }}
      />

      {/* Central Sanctuary Composition */}
      <motion.div
        initial={{ y: reducedMotion ? 0 : 12 }}
        animate={{ y: 0 }}
        transition={{
          delay: reducedMotion ? 0 : 1.38,
          duration: reducedMotion ? 0.2 : 0.65,
          ease: SACRED_EASE,
        }}
        className="relative z-10 flex flex-col items-center"
      >
        {/* Emblem Stage */}
        <div className="relative flex h-36 w-36 items-center justify-center sm:h-44 sm:w-44">
          {/* Luminous breath halo ripple on full emblem union (Act 3 finale) */}
          {!reducedMotion && (
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.78 }}
              animate={{ opacity: [0, 0.42, 0], scale: [0.78, 1.24, 1.38] }}
              transition={{ delay: 1.26, duration: 0.85, ease: SACRED_EASE }}
              className="pointer-events-none absolute inset-2 rounded-full"
              style={{
                background:
                  "radial-gradient(circle, rgba(217, 119, 87, 0.36) 0%, rgba(217, 119, 87, 0) 70%)",
              }}
            />
          )}

          <svg
            viewBox="0 0 100 100"
            className="h-full w-full overflow-visible"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* Act 2: Symmetrical celestial astrolabe orbit arcs drawing from West (180°) */}
            <g fill="none" strokeLinecap="round">
              <motion.path
                d={CANTO_ORBIT_ARCS.outerUp}
                stroke="#D97757"
                strokeWidth="2.0"
                initial={{ pathLength: reducedMotion ? 1 : 0, opacity: reducedMotion ? 1 : 0.25 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{
                  delay: reducedMotion ? 0 : 0.24,
                  duration: reducedMotion ? 0.3 : 0.64,
                  ease: SACRED_EASE,
                }}
              />
              <motion.path
                d={CANTO_ORBIT_ARCS.outerDown}
                stroke="#D97757"
                strokeWidth="2.0"
                initial={{ pathLength: reducedMotion ? 1 : 0, opacity: reducedMotion ? 1 : 0.25 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{
                  delay: reducedMotion ? 0 : 0.24,
                  duration: reducedMotion ? 0.3 : 0.64,
                  ease: SACRED_EASE,
                }}
              />
              <motion.path
                d={CANTO_ORBIT_ARCS.innerUp}
                stroke="#FAF9F5"
                strokeWidth="1.15"
                initial={{ pathLength: reducedMotion ? 1 : 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.55 }}
                transition={{
                  delay: reducedMotion ? 0 : 0.34,
                  duration: reducedMotion ? 0.3 : 0.56,
                  ease: SACRED_EASE,
                }}
              />
              <motion.path
                d={CANTO_ORBIT_ARCS.innerDown}
                stroke="#FAF9F5"
                strokeWidth="1.15"
                initial={{ pathLength: reducedMotion ? 1 : 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.55 }}
                transition={{
                  delay: reducedMotion ? 0 : 0.34,
                  duration: reducedMotion ? 0.3 : 0.56,
                  ease: SACRED_EASE,
                }}
              />
            </g>

            {/* Act 2 Finale: Twin diamond star-nodes ignite at orbit terminals */}
            {CANTO_ORBIT_NODES.map((node) => (
              <motion.path
                key={node.id}
                d={node.d}
                fill="#FAF9F5"
                style={{ transformOrigin: `${node.cx}px ${node.cy}px` }}
                initial={{ opacity: 0, scale: reducedMotion ? 1 : 0 }}
                animate={{ opacity: 1, scale: reducedMotion ? 1 : [0, 1.25, 1] }}
                transition={{
                  delay: reducedMotion ? 0.08 : 0.8,
                  duration: reducedMotion ? 0.25 : 0.36,
                  ease: SACRED_EASE,
                }}
              />
            ))}

            {/* Act 3A: Sculpted high-contrast crescent C */}
            <motion.path
              d={CANTO_CRESCENT_PATH}
              fill="#D97757"
              style={{ transformOrigin: origin }}
              initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.91 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                delay: reducedMotion ? 0.05 : 0.68,
                duration: reducedMotion ? 0.3 : 0.48,
                ease: SACRED_EASE,
              }}
            />

            {/* Act 3B: 9 Soaring cathedral spears (Beat 1: Cardinal axis -> Beat 2: Harmonic choir) */}
            {CANTO_SPEARS.map((spear) => {
              const spearDelay = reducedMotion
                ? 0.1
                : spear.tier === "cardinal"
                  ? 0.92 + spear.delayOrder * 0.05
                  : 1.04 + (spear.delayOrder - 1) * 0.045;
              const spearFill = spear.tier === "needle" ? "#FAF9F5" : "#D97757";

              return (
                <motion.path
                  key={spear.id}
                  d={spear.d}
                  fill={spearFill}
                  style={{ transformOrigin: origin }}
                  initial={{
                    opacity: 0,
                    scale: reducedMotion ? 1 : 0.28,
                  }}
                  animate={{
                    opacity: spear.tier === "needle" ? 0.85 : 1,
                    scale: 1,
                  }}
                  transition={{
                    delay: spearDelay,
                    duration: reducedMotion ? 0.25 : spear.tier === "cardinal" ? 0.42 : 0.36,
                    ease: SPEAR_EASE,
                  }}
                />
              );
            })}
          </svg>
        </div>

        {/* Act 4: Classical Serif Wordmark & Poetic Sub-inscription */}
        <motion.h1
          initial={{
            opacity: 0,
            y: reducedMotion ? 0 : 8,
            letterSpacing: reducedMotion ? "0.26em" : "0.42em",
            filter: reducedMotion ? "blur(0px)" : "blur(6px)",
          }}
          animate={{
            opacity: 1,
            y: 0,
            letterSpacing: "0.26em",
            filter: "blur(0px)",
          }}
          transition={{
            delay: reducedMotion ? 0.12 : 1.42,
            duration: reducedMotion ? 0.3 : 0.62,
            ease: SACRED_EASE,
          }}
          className="mt-7 pl-[0.26em] text-3xl font-normal text-[#FAF9F5] sm:text-4xl"
          style={{
            fontFamily: '"Cinzel", "Cormorant Garamond", Georgia, "Times New Roman", serif',
          }}
        >
          CANTO
        </motion.h1>

        <motion.div
          aria-hidden="true"
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 0.45 }}
          transition={{
            delay: reducedMotion ? 0.16 : 1.66,
            duration: reducedMotion ? 0.25 : 0.48,
            ease: SACRED_EASE,
          }}
          className="mt-3.5 h-px w-16 bg-[#D97757]"
        />

        <motion.p
          initial={{ opacity: 0, y: reducedMotion ? 0 : 4 }}
          animate={{ opacity: 0.68, y: 0 }}
          transition={{
            delay: reducedMotion ? 0.18 : 1.74,
            duration: reducedMotion ? 0.25 : 0.48,
            ease: SACRED_EASE,
          }}
          className="mt-3 text-[11px] tracking-[0.28em] text-[#FAF9F5]/80 uppercase sm:text-xs"
          style={{
            fontFamily: '"Cormorant Garamond", Georgia, serif',
          }}
        >
          WHERE SOUND BECOMES LIGHT
        </motion.p>
      </motion.div>

      {/* Subtle Skip Hint */}
      <motion.span
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.32 }}
        transition={{ delay: reducedMotion ? 0.2 : 0.95, duration: 0.5 }}
        className="pointer-events-none absolute bottom-8 text-[11px] tracking-[0.16em] text-[#FAF9F5]"
      >
        点击任意处或按 ESC 跳过
      </motion.span>
    </motion.div>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CANTO_CRESCENT_PATH,
  CANTO_EMBLEM_CENTER,
  CANTO_ORBIT_ARCS,
  CANTO_ORBIT_NODES,
  CANTO_SPEARS,
} from "./cantoEmblemPaths";

export const CANTO_SPLASH_TIMING = {
  /** Total active choreography duration before curtain reveal begins (ms) */
  fullSequenceMs: 2650,
  /** Graceful exit curtain transition duration (ms) */
  exitDurationMs: 450,
} as const;

type SplashPhase = "playing" | "exiting" | "done";

const SPLASH_KEYFRAMES = `
@keyframes canto-zenith-in {
  0% { opacity: 0; transform: scale(0.86); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes canto-orbit-draw {
  0% { stroke-dashoffset: 102; opacity: 0.2; }
  15% { opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 1; }
}
@keyframes canto-orbit-inner-draw {
  0% { stroke-dashoffset: 102; opacity: 0; }
  20% { opacity: 0.55; }
  100% { stroke-dashoffset: 0; opacity: 0.55; }
}
@keyframes canto-node-ignite {
  0% { opacity: 0; transform: scale(0); }
  62% { opacity: 1; transform: scale(1.26); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes canto-crescent-in {
  0% { opacity: 0; transform: scale(0.9); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes canto-spear-cardinal {
  0% { opacity: 0; transform: scale(0.28); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes canto-spear-needle {
  0% { opacity: 0; transform: scale(0.28); }
  100% { opacity: 0.85; transform: scale(1); }
}
@keyframes canto-halo-pulse {
  0% { opacity: 0; transform: scale(0.76); }
  45% { opacity: 0.42; transform: scale(1.22); }
  100% { opacity: 0; transform: scale(1.38); }
}
@keyframes canto-emblem-lift {
  0% { transform: translateY(14px); }
  100% { transform: translateY(0); }
}
@keyframes canto-wordmark-in {
  0% { opacity: 0; transform: translateY(8px); letter-spacing: 0.44em; filter: blur(6px); }
  100% { opacity: 1; transform: translateY(0); letter-spacing: 0.26em; filter: blur(0px); }
}
@keyframes canto-rule-in {
  0% { opacity: 0; transform: scaleX(0); }
  100% { opacity: 0.48; transform: scaleX(1); }
}
@keyframes canto-tagline-in {
  0% { opacity: 0; transform: translateY(4px); }
  100% { opacity: 0.72; transform: translateY(0); }
}
@keyframes canto-hint-in {
  0% { opacity: 0; }
  100% { opacity: 0.34; }
}
.canto-svg-center {
  transform-box: view-box;
  transform-origin: ${CANTO_EMBLEM_CENTER.x}px ${CANTO_EMBLEM_CENTER.y}px;
}
.canto-svg-node {
  transform-box: fill-box;
  transform-origin: center;
}
`;

export function CantoSplashScreen() {
  const [phase, setPhase] = useState<SplashPhase>("playing");

  const beginExit = useCallback(() => {
    setPhase((prev) => (prev === "playing" ? "exiting" : prev));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Bypass on Electron's transparent desktop lyrics overlay window
    const isDesktopLyrics =
      new URLSearchParams(window.location.search).get("desktop-lyrics") === "true";

    const timer = window.setTimeout(
      () => {
        if (isDesktopLyrics) {
          setPhase("done");
        } else {
          beginExit();
        }
      },
      isDesktopLyrics ? 0 : CANTO_SPLASH_TIMING.fullSequenceMs
    );

    return () => window.clearTimeout(timer);
  }, [beginExit]);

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

  return (
    <div
      data-testid="canto-splash-screen"
      data-phase={phase}
      role="dialog"
      aria-label="Canto 开屏仪式"
      aria-modal="true"
      onClick={beginExit}
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden select-none bg-[#141413] ${
        isExiting ? "pointer-events-none" : "cursor-pointer"
      }`}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        backgroundColor: "#141413",
        opacity: isExiting ? 0 : 1,
        transform: isExiting ? "scale(1.03)" : "scale(1)",
        transition: `opacity ${CANTO_SPLASH_TIMING.exitDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${CANTO_SPLASH_TIMING.exitDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
      }}
    >
      <style>{SPLASH_KEYFRAMES}</style>

      {/* Act 1: Cathedral zenith skylight glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 52% 44% at 50% 34%, rgba(217, 119, 87, 0.16) 0%, rgba(250, 249, 245, 0.03) 45%, rgba(20, 20, 19, 0) 76%)",
          animation: "canto-zenith-in 0.9s cubic-bezier(0.22, 1, 0.36, 1) both",
        }}
      />

      {/* Central Sanctuary Composition */}
      <div
        className="relative z-10 flex flex-col items-center"
        style={{
          animation: "canto-emblem-lift 0.65s cubic-bezier(0.22, 1, 0.36, 1) 1.38s both",
        }}
      >
        {/* Emblem Stage */}
        <div className="relative flex h-36 w-36 items-center justify-center sm:h-44 sm:w-44">
          {/* Luminous breath halo ripple on full emblem union */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-2 rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(217, 119, 87, 0.38) 0%, rgba(217, 119, 87, 0) 70%)",
              animation: "canto-halo-pulse 0.85s cubic-bezier(0.22, 1, 0.36, 1) 1.26s both",
            }}
          />

          <svg
            viewBox="0 0 100 100"
            className="h-full w-full overflow-visible"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* Act 2: Symmetrical celestial astrolabe orbit arcs drawing from West (180°) */}
            <g fill="none" strokeLinecap="round">
              <path
                d={CANTO_ORBIT_ARCS.outerUp}
                pathLength={100}
                stroke="#D97757"
                strokeWidth="2.0"
                strokeDasharray="102"
                style={{
                  animation: "canto-orbit-draw 0.64s cubic-bezier(0.22, 1, 0.36, 1) 0.22s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.outerDown}
                pathLength={100}
                stroke="#D97757"
                strokeWidth="2.0"
                strokeDasharray="102"
                style={{
                  animation: "canto-orbit-draw 0.64s cubic-bezier(0.22, 1, 0.36, 1) 0.22s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.innerUp}
                pathLength={100}
                stroke="#FAF9F5"
                strokeWidth="1.15"
                strokeDasharray="102"
                style={{
                  animation:
                    "canto-orbit-inner-draw 0.56s cubic-bezier(0.22, 1, 0.36, 1) 0.34s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.innerDown}
                pathLength={100}
                stroke="#FAF9F5"
                strokeWidth="1.15"
                strokeDasharray="102"
                style={{
                  animation:
                    "canto-orbit-inner-draw 0.56s cubic-bezier(0.22, 1, 0.36, 1) 0.34s both",
                }}
              />
            </g>

            {/* Act 2 Finale: Twin diamond star-nodes ignite at orbit terminals */}
            {CANTO_ORBIT_NODES.map((node) => (
              <path
                key={node.id}
                d={node.d}
                fill="#FAF9F5"
                className="canto-svg-node"
                style={{
                  animation: "canto-node-ignite 0.36s cubic-bezier(0.22, 1, 0.36, 1) 0.8s both",
                }}
              />
            ))}

            {/* Act 3A: Sculpted high-contrast crescent C */}
            <path
              d={CANTO_CRESCENT_PATH}
              fill="#D97757"
              className="canto-svg-center"
              style={{
                animation: "canto-crescent-in 0.48s cubic-bezier(0.22, 1, 0.36, 1) 0.68s both",
              }}
            />

            {/* Act 3B: 9 Soaring cathedral spears (Beat 1: Cardinal axis -> Beat 2: Harmonic choir) */}
            {CANTO_SPEARS.map((spear) => {
              const spearDelay =
                spear.tier === "cardinal"
                  ? 0.92 + spear.delayOrder * 0.05
                  : 1.04 + (spear.delayOrder - 1) * 0.045;
              const spearDuration = spear.tier === "cardinal" ? 0.42 : 0.36;
              const spearFill = spear.tier === "needle" ? "#FAF9F5" : "#D97757";
              const keyframe =
                spear.tier === "needle" ? "canto-spear-needle" : "canto-spear-cardinal";

              return (
                <path
                  key={spear.id}
                  d={spear.d}
                  fill={spearFill}
                  className="canto-svg-center"
                  style={{
                    animation: `${keyframe} ${spearDuration}s cubic-bezier(0.16, 1, 0.3, 1) ${spearDelay.toFixed(3)}s both`,
                  }}
                />
              );
            })}
          </svg>
        </div>

        {/* Act 4: Classical Serif Wordmark & Poetic Sub-inscription */}
        <h1
          className="mt-7 pl-[0.26em] text-3xl font-normal text-[#FAF9F5] sm:text-4xl"
          style={{
            fontFamily: '"Cinzel", "Cormorant Garamond", Georgia, "Times New Roman", serif',
            animation: "canto-wordmark-in 0.62s cubic-bezier(0.22, 1, 0.36, 1) 1.42s both",
          }}
        >
          CANTO
        </h1>

        <div
          aria-hidden="true"
          className="mt-3.5 h-px w-16 bg-[#D97757]"
          style={{
            animation: "canto-rule-in 0.48s cubic-bezier(0.22, 1, 0.36, 1) 1.66s both",
          }}
        />

        <p
          className="mt-3 text-[11px] tracking-[0.28em] text-[#FAF9F5]/80 uppercase sm:text-xs"
          style={{
            fontFamily: '"Cormorant Garamond", Georgia, serif',
            animation: "canto-tagline-in 0.48s cubic-bezier(0.22, 1, 0.36, 1) 1.74s both",
          }}
        >
          WHERE SOUND BECOMES LIGHT
        </p>
      </div>

      {/* Subtle Skip Hint */}
      <span
        className="pointer-events-none absolute bottom-8 text-[11px] tracking-[0.16em] text-[#FAF9F5]"
        style={{
          animation: "canto-hint-in 0.5s ease 0.95s both",
        }}
      >
        点击任意处或按 ESC 跳过
      </span>
    </div>
  );
}

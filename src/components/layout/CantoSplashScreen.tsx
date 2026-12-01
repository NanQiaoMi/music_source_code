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
  fullSequenceMs: 2850,
  /** Graceful exit curtain transition duration (ms) */
  exitDurationMs: 520,
} as const;

type SplashPhase = "playing" | "exiting" | "done";

interface LightMote {
  id: string;
  left: string;
  top: string;
  size: number;
  delay: number;
  duration: number;
  warm: boolean;
}

const LIGHT_MOTES: readonly LightMote[] = [
  { id: "m1", left: "34%", top: "62%", size: 2.5, delay: 0.25, duration: 2.4, warm: true },
  { id: "m2", left: "41%", top: "44%", size: 2.0, delay: 0.55, duration: 2.2, warm: false },
  { id: "m3", left: "63%", top: "58%", size: 2.5, delay: 0.4, duration: 2.5, warm: true },
  { id: "m4", left: "58%", top: "36%", size: 1.8, delay: 0.7, duration: 2.1, warm: false },
  { id: "m5", left: "47%", top: "71%", size: 2.0, delay: 0.35, duration: 2.4, warm: false },
  { id: "m6", left: "54%", top: "29%", size: 2.2, delay: 0.6, duration: 2.3, warm: true },
  { id: "m7", left: "30%", top: "48%", size: 1.8, delay: 0.85, duration: 2.0, warm: false },
  { id: "m8", left: "68%", top: "42%", size: 2.0, delay: 0.75, duration: 2.2, warm: true },
  { id: "m9", left: "45%", top: "26%", size: 1.6, delay: 0.95, duration: 2.0, warm: false },
  { id: "m10", left: "60%", top: "68%", size: 1.8, delay: 0.5, duration: 2.3, warm: false },
];

const SPLASH_KEYFRAMES = `
@keyframes canto-zenith-in {
  0% { opacity: 0; transform: scale(0.84) translateY(-18px); }
  100% { opacity: 1; transform: scale(1) translateY(0); }
}
@keyframes canto-shaft-in {
  0% { opacity: 0; transform: translateX(-50%) rotate(-14deg) scaleY(0.85); }
  100% { opacity: 1; transform: translateX(-50%) rotate(-14deg) scaleY(1); }
}
@keyframes canto-compass-enter {
  0% { opacity: 0; transform: scale(0.92) rotate(-8deg); }
  100% { opacity: 1; transform: scale(1) rotate(2deg); }
}
@keyframes canto-orbit-draw {
  0% { stroke-dashoffset: 102; opacity: 0.15; }
  18% { opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 1; }
}
@keyframes canto-orbit-settle {
  0% { transform: rotate(-6deg); }
  100% { transform: rotate(0deg); }
}
@keyframes canto-orbit-inner-draw {
  0% { stroke-dashoffset: 102; opacity: 0; }
  22% { opacity: 0.6; }
  100% { stroke-dashoffset: 0; opacity: 0.6; }
}
@keyframes canto-node-ignite {
  0% { opacity: 0; transform: scale(0.78); filter: blur(1.5px); }
  100% { opacity: 1; transform: scale(1); filter: blur(0px); }
}
@keyframes canto-crescent-in {
  0% { opacity: 0; transform: scale(0.96); filter: blur(3px); }
  100% { opacity: 1; transform: scale(1); filter: blur(0px); }
}
@keyframes canto-spear-cardinal {
  0% { opacity: 0; filter: blur(4px); }
  55% { opacity: 0.92; filter: blur(0.6px); }
  100% { opacity: 1; filter: blur(0px); }
}
@keyframes canto-spear-needle {
  0% { opacity: 0; filter: blur(3px); }
  100% { opacity: 0.84; filter: blur(0px); }
}
@keyframes canto-emblem-breathe {
  0% { transform: scale(0.965); }
  100% { transform: scale(1); }
}
@keyframes canto-halo-pulse {
  0% { opacity: 0; transform: scale(0.72); }
  40% { opacity: 0.52; transform: scale(1.18); }
  100% { opacity: 0; transform: scale(1.42); }
}
@keyframes canto-bell-ripple {
  0% { opacity: 0; transform: scale(0.62); }
  22% { opacity: 0.36; }
  100% { opacity: 0; transform: scale(1.68); }
}
@keyframes canto-mote-rise {
  0% { opacity: 0; transform: translateY(10px) scale(0.7); }
  28% { opacity: 0.55; }
  75% { opacity: 0.3; }
  100% { opacity: 0; transform: translateY(-22px) scale(1); }
}
@keyframes canto-emblem-lift {
  0% { transform: translateY(16px); }
  100% { transform: translateY(0); }
}
@keyframes canto-wordmark-in {
  0% { opacity: 0; transform: translateY(10px); letter-spacing: 0.46em; filter: blur(6px); }
  100% { opacity: 1; transform: translateY(0); letter-spacing: 0.28em; filter: blur(0px); }
}
@keyframes canto-ornament-in {
  0% { opacity: 0; transform: scaleX(0.2); }
  100% { opacity: 1; transform: scaleX(1); }
}
@keyframes canto-tagline-in {
  0% { opacity: 0; transform: translateY(5px); }
  100% { opacity: 0.72; transform: translateY(0); }
}
@keyframes canto-meta-in {
  0% { opacity: 0; transform: translateY(-4px); }
  100% { opacity: 0.34; transform: translateY(0); }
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
        transform: isExiting ? "scale(1.035)" : "scale(1)",
        filter: isExiting ? "blur(6px)" : "blur(0px)",
        transition: `opacity ${CANTO_SPLASH_TIMING.exitDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${CANTO_SPLASH_TIMING.exitDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1), filter ${CANTO_SPLASH_TIMING.exitDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
      }}
    >
      <style>{SPLASH_KEYFRAMES}</style>

      {/* Atmospheric Layer 1: Cathedral zenith skylight glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 56% 46% at 50% 34%, rgba(217, 119, 87, 0.2) 0%, rgba(241, 178, 147, 0.05) 38%, rgba(20, 20, 19, 0) 76%)",
          animation: "canto-zenith-in 1.1s cubic-bezier(0.22, 1, 0.36, 1) both",
        }}
      />

      {/* Atmospheric Layer 2: Diagonal cathedral light shaft */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[-18%] left-1/2 h-[125%] w-[340px] sm:w-[460px]"
        style={{
          background:
            "linear-gradient(180deg, rgba(250, 249, 245, 0.055) 0%, rgba(217, 119, 87, 0.045) 45%, rgba(20, 20, 19, 0) 85%)",
          filter: "blur(38px)",
          animation: "canto-shaft-in 1.3s cubic-bezier(0.22, 1, 0.36, 1) 0.1s both",
        }}
      />

      {/* Atmospheric Layer 3: Subtle archival vignette & matte grain */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, transparent 48%, rgba(7, 7, 6, 0.65) 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.04] mix-blend-overlay"
        style={{
          backgroundImage: "url(/noise.svg)",
          backgroundRepeat: "repeat",
        }}
      />

      {/* Atmospheric Layer 4: Monumental whisper-faint celestial astrolabe compass backdrop */}
      <svg
        aria-hidden="true"
        viewBox="0 0 400 400"
        className="pointer-events-none absolute h-[min(78vmin,520px)] w-[min(78vmin,520px)]"
        style={{
          animation: "canto-compass-enter 2.9s cubic-bezier(0.22, 1, 0.36, 1) both",
        }}
      >
        <circle
          cx="200"
          cy="200"
          r="184"
          fill="none"
          stroke="rgba(250, 249, 245, 0.065)"
          strokeWidth="0.75"
          strokeDasharray="2 7"
        />
        <circle
          cx="200"
          cy="200"
          r="156"
          fill="none"
          stroke="rgba(217, 119, 87, 0.085)"
          strokeWidth="0.6"
        />
        {/* Cardinal astrolabe hairline ticks */}
        <line
          x1="200"
          y1="6"
          x2="200"
          y2="26"
          stroke="rgba(250, 249, 245, 0.16)"
          strokeWidth="0.8"
        />
        <line
          x1="200"
          y1="374"
          x2="200"
          y2="394"
          stroke="rgba(250, 249, 245, 0.16)"
          strokeWidth="0.8"
        />
        <line
          x1="6"
          y1="200"
          x2="26"
          y2="200"
          stroke="rgba(250, 249, 245, 0.16)"
          strokeWidth="0.8"
        />
        <line
          x1="374"
          y1="200"
          x2="394"
          y2="200"
          stroke="rgba(250, 249, 245, 0.16)"
          strokeWidth="0.8"
        />
      </svg>

      {/* Atmospheric Layer 5: Drifting warm skylight dust motes */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {LIGHT_MOTES.map((mote) => (
          <span
            key={mote.id}
            className="absolute rounded-full"
            style={{
              left: mote.left,
              top: mote.top,
              width: mote.size,
              height: mote.size,
              backgroundColor: mote.warm ? "#E89B7C" : "#FAF9F5",
              boxShadow: mote.warm
                ? "0 0 8px rgba(217, 119, 87, 0.55)"
                : "0 0 6px rgba(250, 249, 245, 0.35)",
              animation: `canto-mote-rise ${mote.duration}s ease-out ${mote.delay}s both`,
            }}
          />
        ))}
      </div>

      {/* Top Monograph Micro-Caption */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-8 font-mono text-[10px] tracking-[0.34em] text-[#FAF9F5] uppercase"
        style={{
          animation: "canto-meta-in 0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.35s both",
        }}
      >
        SANCTUARY // I
      </span>

      {/* Central Sanctuary Composition */}
      <div
        className="relative z-10 flex flex-col items-center"
        style={{
          animation: "canto-emblem-lift 0.72s cubic-bezier(0.22, 1, 0.36, 1) 1.4s both",
        }}
      >
        {/* Emblem Stage */}
        <div className="relative flex h-40 w-40 items-center justify-center sm:h-48 sm:w-48">
          {/* Luminous breath halo ripple on full emblem union */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-1 rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(217, 119, 87, 0.42) 0%, rgba(241, 178, 147, 0.14) 38%, rgba(217, 119, 87, 0) 72%)",
              animation: "canto-halo-pulse 1.05s cubic-bezier(0.22, 1, 0.36, 1) 1.24s both",
            }}
          />

          {/* Dual Acoustic Bell Ripples expanding outward on emblem ignition */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border border-[#D97757]/55"
            style={{
              animation: "canto-bell-ripple 1.25s cubic-bezier(0.16, 1, 0.3, 1) 1.26s both",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border border-[#FAF9F5]/35"
            style={{
              animation: "canto-bell-ripple 1.45s cubic-bezier(0.16, 1, 0.3, 1) 1.42s both",
            }}
          />

          <svg
            viewBox="0 0 100 100"
            className="h-full w-full overflow-visible"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            style={{
              animation: "canto-emblem-breathe 1.8s cubic-bezier(0.22, 1, 0.36, 1) 0.2s both",
            }}
          >
            <defs>
              {/* Warm Dawn Terracotta Material Gradient */}
              <linearGradient id="cantoSplashTerracotta" x1="20%" y1="0%" x2="80%" y2="100%">
                <stop offset="0%" stopColor="#F2B496" />
                <stop offset="48%" stopColor="#D97757" />
                <stop offset="100%" stopColor="#B8593B" />
              </linearGradient>

              {/* Soft Alabaster-Ivory Starlight Gradient */}
              <linearGradient id="cantoSplashIvory" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFDF8" />
                <stop offset="100%" stopColor="#E6DCCB" />
              </linearGradient>

              {/* Restrained Sacred Glow Filter for Cardinal Axis & Star Nodes */}
              <filter id="cantoSacredGlow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="1.35" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Act 2: Symmetrical celestial astrolabe orbit arcs drawing + settling into alignment */}
            <g
              fill="none"
              strokeLinecap="round"
              className="canto-svg-center"
              style={{
                animation: "canto-orbit-settle 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.22s both",
              }}
            >
              <path
                d={CANTO_ORBIT_ARCS.outerUp}
                pathLength={100}
                stroke="url(#cantoSplashTerracotta)"
                strokeWidth="2.0"
                strokeDasharray="102"
                style={{
                  animation: "canto-orbit-draw 0.68s cubic-bezier(0.22, 1, 0.36, 1) 0.2s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.outerDown}
                pathLength={100}
                stroke="url(#cantoSplashTerracotta)"
                strokeWidth="2.0"
                strokeDasharray="102"
                style={{
                  animation: "canto-orbit-draw 0.68s cubic-bezier(0.22, 1, 0.36, 1) 0.2s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.innerUp}
                pathLength={100}
                stroke="url(#cantoSplashIvory)"
                strokeWidth="1.1"
                strokeDasharray="102"
                style={{
                  animation:
                    "canto-orbit-inner-draw 0.58s cubic-bezier(0.22, 1, 0.36, 1) 0.34s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.innerDown}
                pathLength={100}
                stroke="url(#cantoSplashIvory)"
                strokeWidth="1.1"
                strokeDasharray="102"
                style={{
                  animation:
                    "canto-orbit-inner-draw 0.58s cubic-bezier(0.22, 1, 0.36, 1) 0.34s both",
                }}
              />
            </g>

            {/* Act 2 Finale: Twin diamond star-nodes softly illuminate at orbit terminals */}
            {CANTO_ORBIT_NODES.map((node) => (
              <path
                key={node.id}
                d={node.d}
                fill="url(#cantoSplashIvory)"
                filter="url(#cantoSacredGlow)"
                className="canto-svg-node"
                style={{
                  animation: "canto-node-ignite 0.62s cubic-bezier(0.22, 1, 0.36, 1) 0.82s both",
                }}
              />
            ))}

            {/* Act 3A: Sculpted high-contrast crescent C condenses like moonlight */}
            <path
              d={CANTO_CRESCENT_PATH}
              fill="url(#cantoSplashTerracotta)"
              className="canto-svg-center"
              style={{
                animation: "canto-crescent-in 0.72s cubic-bezier(0.22, 1, 0.36, 1) 0.58s both",
              }}
            />

            {/* Act 3B: 9 cathedral light rays softly unveil in place (zero spiky outward poking) */}
            {CANTO_SPEARS.map((spear) => {
              const spearDelay =
                spear.tier === "cardinal"
                  ? 0.92 + spear.delayOrder * 0.07
                  : 1.08 + (spear.delayOrder - 1) * 0.055;
              const spearDuration = spear.tier === "cardinal" ? 0.72 : 0.66;
              const spearFill =
                spear.tier === "needle" ? "url(#cantoSplashIvory)" : "url(#cantoSplashTerracotta)";
              const keyframe =
                spear.tier === "needle" ? "canto-spear-needle" : "canto-spear-cardinal";

              return (
                <path
                  key={spear.id}
                  d={spear.d}
                  fill={spearFill}
                  filter={spear.tier === "cardinal" ? "url(#cantoSacredGlow)" : undefined}
                  style={{
                    animation: `${keyframe} ${spearDuration}s cubic-bezier(0.22, 1, 0.36, 1) ${spearDelay.toFixed(3)}s both`,
                  }}
                />
              );
            })}
          </svg>
        </div>

        {/* Act 4: Classical Serif Wordmark & Renaissance Colophon Divider */}
        <h1
          className="mt-8 pl-[0.28em] text-3xl font-normal text-[#FAF9F5] sm:text-4xl"
          style={{
            fontFamily: '"Cinzel", "Cormorant Garamond", Georgia, "Times New Roman", serif',
            textShadow: "0 2px 24px rgba(217, 119, 87, 0.2)",
            animation: "canto-wordmark-in 0.68s cubic-bezier(0.22, 1, 0.36, 1) 1.44s both",
          }}
        >
          CANTO
        </h1>

        <div
          aria-hidden="true"
          className="mt-4 flex items-center gap-3"
          style={{
            animation: "canto-ornament-in 0.56s cubic-bezier(0.22, 1, 0.36, 1) 1.68s both",
          }}
        >
          <span className="h-px w-10 bg-gradient-to-r from-transparent to-[#D97757]/75" />
          <span className="h-1.5 w-1.5 rotate-45 bg-[#E89B7C]" />
          <span className="h-px w-10 bg-gradient-to-l from-transparent to-[#D97757]/75" />
        </div>

        <p
          className="mt-3.5 text-[11px] tracking-[0.3em] text-[#FAF9F5]/80 uppercase sm:text-xs"
          style={{
            fontFamily: '"Cormorant Garamond", Georgia, serif',
            animation: "canto-tagline-in 0.52s cubic-bezier(0.22, 1, 0.36, 1) 1.78s both",
          }}
        >
          WHERE SOUND BECOMES LIGHT
        </p>
      </div>

      {/* Subtle Skip Hint */}
      <span
        className="pointer-events-none absolute bottom-8 text-[11px] tracking-[0.18em] text-[#FAF9F5]"
        style={{
          animation: "canto-hint-in 0.5s ease 1.05s both",
        }}
      >
        点击任意处或按 ESC 跳过
      </span>
    </div>
  );
}

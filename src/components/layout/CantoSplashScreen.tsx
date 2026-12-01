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
  /** Total active cinema title duration before IMAX reveal begins (ms) */
  fullSequenceMs: 3150,
  /** Cinemascope curtain & dolly reveal duration (ms) */
  exitDurationMs: 780,
} as const;

type SplashPhase = "playing" | "exiting" | "done";

const WORDMARK_LETTERS = ["C", "a", "n", "t", "o"] as const;

// Pythagorean Monochord harmonic divisions along x = 240..1200 (L = 960)
const MONOCHORD_NODES = [
  { id: "origin", x: 240, label: "0", delay: 0.48 },
  { id: "octave", x: 720, label: "1:2", delay: 0.6 },
  { id: "fifth", x: 880, label: "2:3", delay: 0.7 },
  { id: "fourth", x: 960, label: "3:4", delay: 0.78 },
  { id: "unison", x: 1200, label: "1:1", delay: 0.86 },
] as const;

// Exploded architectural offsets for the giant background deconstructed G2-A spears (in 100x100 emblem space)
const DECONSTRUCTED_SPEAR_OFFSETS: Record<string, { dx: number; dy: number }> = {
  west: { dx: -9, dy: 0 },
  north: { dx: 0, dy: -8 },
  south: { dx: 0, dy: 8 },
  nw: { dx: -6.5, dy: -6.5 },
  sw: { dx: -6.5, dy: 6.5 },
  "needle-3": { dx: -7, dy: -3 },
  "needle-2": { dx: -7, dy: 3 },
  "needle-4": { dx: -3.5, dy: -7 },
  "needle-1": { dx: -3.5, dy: 7 },
};

const SPLASH_KEYFRAMES = `
@keyframes canto-dolly-out {
  0% { opacity: 0; transform: scale(1.3) rotate(-6deg); }
  18% { opacity: 1; }
  100% { opacity: 1; transform: scale(1) rotate(0deg); }
}
@keyframes canto-layer-drift-a {
  0% { opacity: 0; transform: translate(-26px, 14px) scale(1.16) rotate(-5deg); }
  22% { opacity: 1; }
  100% { opacity: 1; transform: translate(0px, 0px) scale(1) rotate(0deg); }
}
@keyframes canto-layer-drift-b {
  0% { opacity: 0; transform: translate(28px, -16px) scale(1.22) rotate(5deg); }
  22% { opacity: 1; }
  100% { opacity: 1; transform: translate(0px, 0px) scale(1) rotate(0deg); }
}
@keyframes canto-blueprint-draw {
  0% { stroke-dashoffset: 102; opacity: 0; }
  12% { opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 1; }
}
@keyframes canto-anamorphic-sweep {
  0% { opacity: 0; transform: scaleX(0.15) translateX(-18%); }
  38% { opacity: 0.78; }
  100% { opacity: 0; transform: scaleX(1.18) translateX(14%); }
}
@keyframes canto-folio-fade {
  0% { opacity: 0; }
  100% { opacity: 1; }
}
@keyframes canto-orbit-draw {
  0% { stroke-dashoffset: 102; opacity: 0.12; }
  18% { opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 1; }
}
@keyframes canto-mask-bloom {
  0% { transform: scale(0.01); opacity: 0.2; }
  25% { opacity: 1; }
  100% { transform: scale(1.24); opacity: 1; }
}
@keyframes canto-emblem-settle {
  0% { transform: scale(1.09) translateY(6px); }
  100% { transform: scale(1) translateY(0px); }
}
@keyframes canto-node-appear {
  0% { opacity: 0; transform: scale(0.45) rotate(20deg); }
  100% { opacity: 1; transform: scale(1) rotate(0deg); }
}
@keyframes canto-ring-echo {
  0% { opacity: 0; transform: scale(0.76); }
  22% { opacity: 0.36; }
  100% { opacity: 0; transform: scale(1.62); }
}
@keyframes canto-letter-rise {
  0% { transform: translateY(114%); opacity: 0; }
  100% { transform: translateY(0%); opacity: 1; }
}
@keyframes canto-wing-spread {
  0% { opacity: 0; transform: scaleX(0); }
  100% { opacity: 1; transform: scaleX(1); }
}
@keyframes canto-diamond-pop {
  0% { opacity: 0; transform: scale(0) rotate(45deg); }
  100% { opacity: 1; transform: scale(1) rotate(45deg); }
}
@keyframes canto-tagline-rise {
  0% { transform: translateY(105%); opacity: 0; }
  100% { transform: translateY(0%); opacity: 1; }
}
@keyframes canto-subtle-fade {
  0% { opacity: 0; }
  100% { opacity: 0.48; }
}
.canto-mask-circle {
  transform-box: view-box;
  transform-origin: ${CANTO_EMBLEM_CENTER.x}px ${CANTO_EMBLEM_CENTER.y}px;
}
.canto-node-origin {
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
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden select-none ${
        isExiting ? "pointer-events-none" : "cursor-pointer"
      }`}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        backgroundColor: "#F5F1E8",
        opacity: isExiting ? 0 : 1,
        transform: isExiting ? "scale(1.06)" : "scale(1)",
        filter: isExiting ? "blur(8px)" : "blur(0px)",
        transition: `opacity ${CANTO_SPLASH_TIMING.exitDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${CANTO_SPLASH_TIMING.exitDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1), filter ${CANTO_SPLASH_TIMING.exitDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
      }}
    >
      <style>{SPLASH_KEYFRAMES}</style>

      {/* Layer 1: Warm Illuminated Vellum Chiaroscuro & Tactile Film Grain */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 72% 62% at 48% 46%, rgba(255, 253, 248, 0.96) 0%, rgba(245, 241, 232, 0.55) 54%, rgba(217, 119, 87, 0.14) 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.065] mix-blend-multiply"
        style={{
          backgroundImage: "url(/noise.svg)",
          backgroundRepeat: "repeat",
        }}
      />

      {/* Layer 2: CINEMA-SCALE MONUMENTAL DECONSTRUCTION OF THE G2-A CANTO ICON ITSELF */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="cantoMonolithGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(217, 119, 87, 0.14)" />
            <stop offset="55%" stopColor="rgba(217, 119, 87, 0.055)" />
            <stop offset="100%" stopColor="rgba(25, 23, 21, 0.03)" />
          </linearGradient>
          <linearGradient id="cantoAnamorphicFlare" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="rgba(217, 119, 87, 0)" />
            <stop offset="42%" stopColor="rgba(217, 119, 87, 0.42)" />
            <stop offset="50%" stopColor="rgba(255, 253, 248, 0.9)" />
            <stop offset="58%" stopColor="rgba(217, 119, 87, 0.42)" />
            <stop offset="100%" stopColor="rgba(217, 119, 87, 0)" />
          </linearGradient>
        </defs>

        {/* Camera Dolly-Out Master Rig centered at screen heart (720, 445) */}
        <g
          style={{
            transformOrigin: "720px 445px",
            animation: "canto-dolly-out 2.5s cubic-bezier(0.16, 1, 0.3, 1) both",
          }}
        >
          {/* SUB-LAYER A: Colossal Exploded Outer Astrolabe Orbits (scale 10.2x — sweeping across entire widescreen!) */}
          <g
            style={{
              transformOrigin: "720px 445px",
              animation: "canto-layer-drift-a 2.6s cubic-bezier(0.16, 1, 0.3, 1) both",
            }}
          >
            <g transform="translate(152 -65) scale(10.2)" fill="none" strokeLinecap="round">
              <path
                d={CANTO_ORBIT_ARCS.outerUp}
                pathLength={100}
                stroke="rgba(25, 23, 21, 0.16)"
                strokeWidth="0.16"
                strokeDasharray="102"
                style={{
                  animation: "canto-blueprint-draw 1.45s cubic-bezier(0.22, 1, 0.36, 1) 0.06s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.outerDown}
                pathLength={100}
                stroke="rgba(25, 23, 21, 0.16)"
                strokeWidth="0.16"
                strokeDasharray="102"
                style={{
                  animation: "canto-blueprint-draw 1.45s cubic-bezier(0.22, 1, 0.36, 1) 0.06s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.innerUp}
                pathLength={100}
                stroke="rgba(217, 119, 87, 0.32)"
                strokeWidth="0.12"
                strokeDasharray="102"
                style={{
                  animation: "canto-blueprint-draw 1.35s cubic-bezier(0.22, 1, 0.36, 1) 0.18s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.innerDown}
                pathLength={100}
                stroke="rgba(217, 119, 87, 0.32)"
                strokeWidth="0.12"
                strokeDasharray="102"
                style={{
                  animation: "canto-blueprint-draw 1.35s cubic-bezier(0.22, 1, 0.36, 1) 0.18s both",
                }}
              />
              {/* Giant Deconstructed Diamond Star-Nodes (wireframe + terracotta core) */}
              {CANTO_ORBIT_NODES.map((node) => (
                <g key={node.id}>
                  <path
                    d={node.d}
                    fill="rgba(217, 119, 87, 0.16)"
                    stroke="rgba(25, 23, 21, 0.28)"
                    strokeWidth="0.11"
                  />
                  <circle cx={node.cx} cy={node.cy} r="0.65" fill="#D97757" opacity="0.7" />
                </g>
              ))}
            </g>
          </g>

          {/* SUB-LAYER B: Monumental Sculpted G2-A Crescent Monolith (exploded slightly left for architectural drama) */}
          <g
            style={{
              transformOrigin: "720px 445px",
              animation: "canto-layer-drift-b 2.7s cubic-bezier(0.16, 1, 0.3, 1) both",
            }}
          >
            {/* Translucent Terracotta Monolith + Razor Blueprint Outline of the actual G2-A Crescent */}
            <g transform="translate(116 -55) scale(10.0)">
              <path
                d={CANTO_CRESCENT_PATH}
                fill="url(#cantoMonolithGrad)"
                stroke="rgba(217, 119, 87, 0.32)"
                strokeWidth="0.11"
              />
              {/* Second offset ghost wireframe echo of the G2-A Crescent (true architectural deconstruction!) */}
              <path
                d={CANTO_CRESCENT_PATH}
                transform="translate(5.5 0)"
                fill="none"
                stroke="rgba(25, 23, 21, 0.12)"
                strokeWidth="0.09"
                strokeDasharray="0.7 0.7"
              />
            </g>

            {/* SUB-LAYER C: The 9 Actual G2-A Cathedral Spears — Exploded Outward Across the Widescreen Frame */}
            <g transform="translate(152 -65) scale(10.2)">
              {CANTO_SPEARS.map((spear) => {
                const off = DECONSTRUCTED_SPEAR_OFFSETS[spear.id] ?? { dx: 0, dy: 0 };
                const isCardinal = spear.tier === "cardinal";
                return (
                  <path
                    key={spear.id}
                    d={spear.d}
                    transform={`translate(${off.dx} ${off.dy})`}
                    fill={isCardinal ? "rgba(217, 119, 87, 0.085)" : "rgba(25, 23, 21, 0.035)"}
                    stroke={isCardinal ? "rgba(217, 119, 87, 0.32)" : "rgba(25, 23, 21, 0.15)"}
                    strokeWidth={isCardinal ? "0.1" : "0.075"}
                    strokeDasharray={isCardinal ? undefined : "0.55 0.45"}
                  />
                );
              })}
            </g>
          </g>

          {/* SUB-LAYER D: Precision Architectural Drafting Axes & Callouts Grounded in the Real G2-A Geometry */}
          <g fill="none" style={{ animation: "canto-folio-fade 1.3s ease 0.25s both" }}>
            {/* Full-screen Horizontal Meridian (180° West Spear Axis) & Vertical Cardinal Axis */}
            <line
              x1="48"
              y1="445"
              x2="1392"
              y2="445"
              stroke="rgba(25, 23, 21, 0.1)"
              strokeWidth="0.75"
              strokeDasharray="4 6"
            />
            <line
              x1="720"
              y1="68"
              x2="720"
              y2="828"
              stroke="rgba(217, 119, 87, 0.22)"
              strokeWidth="0.75"
            />

            {/* True G2-A Inner Sanctuary Construction Circle (r = 16.8 * 10.0 = 168px) */}
            <circle
              cx="676"
              cy="445"
              r="168"
              stroke="rgba(25, 23, 21, 0.09)"
              strokeWidth="0.7"
              strokeDasharray="2 5"
            />

            {/* Callout 1: Upper-Right Exploded Diamond Node Coordinate */}
            <polyline
              points="921,172 992,126 1168,126"
              stroke="rgba(25, 23, 21, 0.26)"
              strokeWidth="0.8"
            />
            <circle cx="921" cy="172" r="3" fill="#D97757" stroke="none" />
            <text
              x="1000"
              y="118"
              fill="rgba(25, 23, 21, 0.52)"
              fontSize="10"
              fontFamily="JetBrains Mono, Consolas, monospace"
              letterSpacing="2.4"
            >
              NODE · 306° / R33.0
            </text>

            {/* Callout 2: Left Monolith Crescent Spine Geometry */}
            <polyline
              points="436,445 362,386 196,386"
              stroke="rgba(217, 119, 87, 0.42)"
              strokeWidth="0.8"
            />
            <circle cx="436" cy="445" r="3" fill="#191715" stroke="none" />
            <text
              x="196"
              y="378"
              fill="rgba(217, 119, 87, 0.82)"
              fontSize="10"
              fontFamily="JetBrains Mono, Consolas, monospace"
              letterSpacing="2.4"
            >
              ARCUS · R16.8 / Φ 1.618
            </text>

            {/* Callout 3: Lower-Right Astrolabe Tangent Crosshair */}
            <polyline
              points="921,717 996,672 1172,672"
              stroke="rgba(25, 23, 21, 0.24)"
              strokeWidth="0.8"
            />
            <circle cx="921" cy="717" r="3" fill="#D97757" stroke="none" />
            <text
              x="1004"
              y="664"
              fill="rgba(25, 23, 21, 0.48)"
              fontSize="10"
              fontFamily="JetBrains Mono, Consolas, monospace"
              letterSpacing="2.4"
            >
              SPEAR AXIS · I—IX
            </text>
          </g>
        </g>

        {/* Anamorphic Cinema Horizontal Light Streak sweeping across the horizon on Emblem Union */}
        <rect
          x="120"
          y="443.5"
          width="1200"
          height="3"
          fill="url(#cantoAnamorphicFlare)"
          style={{
            transformOrigin: "720px 445px",
            animation: "canto-anamorphic-sweep 1.35s cubic-bezier(0.16, 1, 0.3, 1) 0.92s both",
          }}
        />

        {/* Bottom Pythagorean Monochord Harmonic Timeline (sitting crisply above the lower letterbox bar) */}
        <g fill="none">
          <line
            x1="240"
            y1="790"
            x2="1200"
            y2="790"
            pathLength={100}
            stroke="rgba(25, 23, 21, 0.24)"
            strokeWidth="0.95"
            strokeDasharray="102"
            style={{
              animation: "canto-blueprint-draw 1.15s cubic-bezier(0.22, 1, 0.36, 1) 0.34s both",
            }}
          />
          <path
            d="M 240 790 A 240 34 0 0 1 720 790"
            pathLength={100}
            stroke="rgba(217, 119, 87, 0.32)"
            strokeWidth="0.8"
            strokeDasharray="102"
            style={{
              animation: "canto-blueprint-draw 1.05s cubic-bezier(0.22, 1, 0.36, 1) 0.54s both",
            }}
          />
          <path
            d="M 720 790 A 80 20 0 0 1 880 790"
            pathLength={100}
            stroke="rgba(25, 23, 21, 0.18)"
            strokeWidth="0.75"
            strokeDasharray="102"
            style={{
              animation: "canto-blueprint-draw 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.66s both",
            }}
          />
          <path
            d="M 880 790 A 40 13 0 0 1 960 790"
            pathLength={100}
            stroke="rgba(217, 119, 87, 0.28)"
            strokeWidth="0.75"
            strokeDasharray="102"
            style={{
              animation: "canto-blueprint-draw 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.76s both",
            }}
          />
          {MONOCHORD_NODES.map((node) => (
            <g
              key={node.id}
              style={{ animation: `canto-folio-fade 0.55s ease ${node.delay}s both` }}
            >
              <line
                x1={node.x}
                y1="782"
                x2={node.x}
                y2="798"
                stroke={node.id === "octave" ? "rgba(217, 119, 87, 0.7)" : "rgba(25, 23, 21, 0.32)"}
                strokeWidth={node.id === "octave" ? "1.1" : "0.85"}
              />
              <path
                d={`M ${node.x} 786.8 L ${node.x + 3} 790 L ${node.x} 793.2 L ${node.x - 3} 790 Z`}
                fill={node.id === "origin" || node.id === "unison" ? "#191715" : "#D97757"}
                stroke="none"
              />
              <text
                x={node.x}
                y="813"
                textAnchor="middle"
                fill={node.id === "octave" ? "rgba(217, 119, 87, 0.9)" : "rgba(25, 23, 21, 0.48)"}
                fontSize="9.5"
                fontFamily="JetBrains Mono, Consolas, monospace"
                letterSpacing="1.5"
              >
                {node.label}
              </text>
            </g>
          ))}
        </g>
      </svg>

      {/* Layer 3: 2.39:1 Cinemascope Letterbox Bars (parting smoothly outward on exit like IMAX reveal!) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 left-0 z-20 flex h-11 items-center justify-between bg-[#141413] px-6 sm:h-12 sm:px-10"
        style={{
          transform: isExiting ? "translateY(-100%)" : "translateY(0%)",
          transition: `transform ${CANTO_SPLASH_TIMING.exitDurationMs}ms cubic-bezier(0.76, 0, 0.24, 1)`,
        }}
      >
        <span className="font-mono text-[10px] tracking-[0.28em] text-[#FAF9F5]/55 uppercase">
          CANTUS I · DECONSTRUCTIO
        </span>
        <span className="font-mono text-[10px] tracking-[0.28em] text-[#D97757]/80 uppercase">
          HARMONIA MUNDI
        </span>
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 left-0 z-20 flex h-11 items-center justify-between bg-[#141413] px-6 sm:h-12 sm:px-10"
        style={{
          transform: isExiting ? "translateY(100%)" : "translateY(0%)",
          transition: `transform ${CANTO_SPLASH_TIMING.exitDurationMs}ms cubic-bezier(0.76, 0, 0.24, 1)`,
        }}
      >
        <span className="hidden font-mono text-[10px] tracking-[0.24em] text-[#FAF9F5]/45 uppercase sm:inline">
          MONOCHORD · 1:2 / 2:3 / 3:4
        </span>
        <span
          className="mx-auto font-sans text-[11px] tracking-[0.18em] text-[#FAF9F5] sm:mx-0"
          style={{ animation: "canto-subtle-fade 0.6s ease 0.9s both" }}
        >
          点击任意处或按 ESC 跳过
        </span>
        <span className="hidden font-mono text-[10px] tracking-[0.24em] text-[#FAF9F5]/45 uppercase sm:inline">
          AUDIO SANCTUARY
        </span>
      </div>

      {/* Layer 4: Foreground Converged Hero Emblem & Cinema Title Lockup */}
      <div
        className="relative z-10 flex flex-col items-center"
        style={{
          opacity: isExiting ? 0 : 1,
          transform: isExiting ? "scale(0.96)" : "scale(1)",
          transition:
            "opacity 460ms cubic-bezier(0.22, 1, 0.36, 1), transform 540ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {/* Converged G2-A Hero Emblem Stage */}
        <div
          className="relative flex h-36 w-36 items-center justify-center sm:h-44 sm:w-44"
          style={{
            animation: "canto-emblem-settle 1.5s cubic-bezier(0.16, 1, 0.3, 1) 0.25s both",
          }}
        >
          {/* Double concentric acoustic resonance ripples */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-1 rounded-full border border-[#D97757]/60"
            style={{
              animation: "canto-ring-echo 1.4s cubic-bezier(0.16, 1, 0.3, 1) 1.05s both",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-1 rounded-full border border-[#191715]/22"
            style={{
              animation: "canto-ring-echo 1.6s cubic-bezier(0.16, 1, 0.3, 1) 1.24s both",
            }}
          />

          <svg
            viewBox="0 0 100 100"
            className="h-full w-full overflow-visible"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="cantoFeatheredGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="white" stopOpacity="1" />
                <stop offset="62%" stopColor="white" stopOpacity="1" />
                <stop offset="100%" stopColor="white" stopOpacity="0" />
              </radialGradient>
              <mask id="cantoVelvetBloomMask">
                <circle
                  cx={CANTO_EMBLEM_CENTER.x}
                  cy={CANTO_EMBLEM_CENTER.y}
                  r="64"
                  fill="url(#cantoFeatheredGrad)"
                  className="canto-mask-circle"
                  style={{
                    animation: "canto-mask-bloom 1.15s cubic-bezier(0.22, 1, 0.36, 1) 0.48s both",
                  }}
                />
              </mask>
            </defs>

            {/* Symmetrical Astrolabe Orbit Arcs */}
            <g fill="none" strokeLinecap="round">
              <path
                d={CANTO_ORBIT_ARCS.outerUp}
                pathLength={100}
                stroke="#191715"
                strokeWidth="2.0"
                strokeDasharray="102"
                style={{
                  animation: "canto-orbit-draw 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.24s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.outerDown}
                pathLength={100}
                stroke="#191715"
                strokeWidth="2.0"
                strokeDasharray="102"
                style={{
                  animation: "canto-orbit-draw 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.24s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.innerUp}
                pathLength={100}
                stroke="#D97757"
                strokeWidth="1.2"
                strokeDasharray="102"
                style={{
                  animation: "canto-orbit-draw 0.72s cubic-bezier(0.22, 1, 0.36, 1) 0.36s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.innerDown}
                pathLength={100}
                stroke="#D97757"
                strokeWidth="1.2"
                strokeDasharray="102"
                style={{
                  animation: "canto-orbit-draw 0.72s cubic-bezier(0.22, 1, 0.36, 1) 0.36s both",
                }}
              />
            </g>

            {/* Twin Ink Diamond Star-Nodes */}
            {CANTO_ORBIT_NODES.map((node) => (
              <path
                key={node.id}
                d={node.d}
                fill="#191715"
                className="canto-node-origin"
                style={{
                  animation: "canto-node-appear 0.52s cubic-bezier(0.22, 1, 0.36, 1) 0.92s both",
                }}
              />
            ))}

            {/* Converged Solid G2-A Crescent + 9 Cathedral Rays */}
            <g mask="url(#cantoVelvetBloomMask)">
              <path d={CANTO_CRESCENT_PATH} fill="#D97757" />
              {CANTO_SPEARS.map((spear) => (
                <path
                  key={spear.id}
                  d={spear.d}
                  fill={spear.tier === "needle" ? "#191715" : "#D97757"}
                  opacity={spear.tier === "needle" ? 0.82 : 1}
                />
              ))}
            </g>
          </svg>
        </div>

        {/* Cinema-Scale Arpeggio Editorial Serif Wordmark */}
        <h1
          aria-label="Canto"
          className="mt-6 flex overflow-hidden px-5 py-1 text-6xl font-normal tracking-[0.06em] text-[#191715] sm:text-7xl"
          style={{
            fontFamily: '"Cormorant Garamond", "Cinzel", Georgia, "Times New Roman", serif',
            lineHeight: 1.02,
          }}
        >
          {WORDMARK_LETTERS.map((char, index) => (
            <span
              key={char}
              className="inline-block"
              style={{
                animation: `canto-letter-rise 0.76s cubic-bezier(0.19, 1, 0.22, 1) ${(1.14 + index * 0.055).toFixed(3)}s both`,
              }}
            >
              {char}
            </span>
          ))}
        </h1>

        {/* Renaissance Colophon Divider */}
        <div aria-hidden="true" className="mt-4 flex items-center gap-3.5">
          <span
            className="h-px w-14 origin-right bg-gradient-to-r from-transparent to-[#D97757]/85"
            style={{
              animation: "canto-wing-spread 0.62s cubic-bezier(0.22, 1, 0.36, 1) 1.52s both",
            }}
          />
          <span
            className="h-1.5 w-1.5 bg-[#D97757]"
            style={{
              animation: "canto-diamond-pop 0.48s cubic-bezier(0.22, 1, 0.36, 1) 1.46s both",
            }}
          />
          <span
            className="h-px w-14 origin-left bg-gradient-to-l from-transparent to-[#D97757]/85"
            style={{
              animation: "canto-wing-spread 0.62s cubic-bezier(0.22, 1, 0.36, 1) 1.52s both",
            }}
          />
        </div>

        {/* Poetic Sub-Caption */}
        <div className="mt-3 overflow-hidden px-3">
          <p
            className="text-sm italic tracking-[0.2em] text-[#5A534A] sm:text-base"
            style={{
              fontFamily: '"Cormorant Garamond", Georgia, serif',
              animation: "canto-tagline-rise 0.68s cubic-bezier(0.19, 1, 0.22, 1) 1.64s both",
            }}
          >
            Where sound becomes light.
          </p>
        </div>
      </div>
    </div>
  );
}

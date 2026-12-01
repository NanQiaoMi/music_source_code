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
  /** Total active choreography duration before curtain lift begins (ms) */
  fullSequenceMs: 2950,
  /** Architectural upward curtain reveal duration (ms) */
  exitDurationMs: 760,
} as const;

type SplashPhase = "playing" | "exiting" | "done";

const WORDMARK_LETTERS = ["C", "a", "n", "t", "o"] as const;

const STAFF_LINES = [
  { id: "s1", y: 742, q: 718, delay: 0.28 },
  { id: "s2", y: 754, q: 730, delay: 0.35 },
  { id: "s3", y: 766, q: 742, delay: 0.42 },
  { id: "s4", y: 778, q: 754, delay: 0.49 },
  { id: "s5", y: 790, q: 766, delay: 0.56 },
] as const;

const STAFF_NEUMES = [
  { id: "n1", x: 560, y: 742, delay: 0.88 },
  { id: "n2", x: 720, y: 754, delay: 0.98 },
  { id: "n3", x: 892, y: 748, delay: 1.08 },
] as const;

const ROSE_ANGLES_12 = Array.from({ length: 12 }, (_, i) => i * 30);
const DEGREE_TICKS_24 = Array.from({ length: 24 }, (_, i) => i * 15);
const FILIGREE_RAYS_16 = Array.from({ length: 16 }, (_, i) => i * 22.5);
const CORNER_TRANSFORMS = [
  { id: "tl", transform: "translate(44 40)" },
  { id: "tr", transform: "translate(1396 40) scale(-1 1)" },
  { id: "bl", transform: "translate(44 860) scale(1 -1)" },
  { id: "br", transform: "translate(1396 860) scale(-1 -1)" },
] as const;

const SPLASH_KEYFRAMES = `
@keyframes canto-folio-draw {
  0% { stroke-dashoffset: 102; opacity: 0; }
  12% { opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 1; }
}
@keyframes canto-staff-flow {
  0% { stroke-dashoffset: 102; opacity: 0; }
  16% { opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 1; }
}
@keyframes canto-folio-fade {
  0% { opacity: 0; }
  100% { opacity: 1; }
}
@keyframes canto-ring-cw {
  0% { opacity: 0; transform: rotate(-9deg) scale(0.95); }
  22% { opacity: 1; }
  100% { opacity: 1; transform: rotate(4deg) scale(1); }
}
@keyframes canto-ring-ccw {
  0% { opacity: 0; transform: rotate(8deg) scale(0.96); }
  24% { opacity: 1; }
  100% { opacity: 1; transform: rotate(-5deg) scale(1); }
}
@keyframes canto-orbit-draw {
  0% { stroke-dashoffset: 102; opacity: 0.12; }
  18% { opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 1; }
}
@keyframes canto-mask-bloom {
  0% { transform: scale(0.01); opacity: 0.2; }
  25% { opacity: 1; }
  100% { transform: scale(1.22); opacity: 1; }
}
@keyframes canto-emblem-float {
  0% { transform: translateY(8px); }
  100% { transform: translateY(0px); }
}
@keyframes canto-node-appear {
  0% { opacity: 0; transform: scale(0.45) rotate(20deg); }
  100% { opacity: 1; transform: scale(1) rotate(0deg); }
}
@keyframes canto-neume-rise {
  0% { opacity: 0; transform: translateY(6px) scale(0.5); }
  100% { opacity: 0.65; transform: translateY(0px) scale(1); }
}
@keyframes canto-ring-echo {
  0% { opacity: 0; transform: scale(0.76); }
  22% { opacity: 0.38; }
  100% { opacity: 0; transform: scale(1.56); }
}
@keyframes canto-letter-rise {
  0% { transform: translateY(112%); opacity: 0; }
  100% { transform: translateY(0%); opacity: 1; }
}
@keyframes canto-wing-left {
  0% { opacity: 0; transform: scaleX(0); }
  100% { opacity: 1; transform: scaleX(1); }
}
@keyframes canto-wing-right {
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
  100% { opacity: 0.42; }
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
        transform: isExiting ? "translateY(-102%)" : "translateY(0%)",
        boxShadow: isExiting ? "0 28px 90px rgba(0, 0, 0, 0.52)" : "none",
        transition: `transform ${CANTO_SPLASH_TIMING.exitDurationMs}ms cubic-bezier(0.76, 0, 0.24, 1)`,
      }}
    >
      <style>{SPLASH_KEYFRAMES}</style>

      {/* Layer 1: Warm Illuminated Vellum Glow & Paper Grain */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 58% at 50% 42%, rgba(255, 253, 248, 0.94) 0%, rgba(245, 241, 232, 0.45) 55%, rgba(217, 119, 87, 0.11) 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06] mix-blend-multiply"
        style={{
          backgroundImage: "url(/noise.svg)",
          backgroundRepeat: "repeat",
        }}
      />

      {/* Layer 2: Sacred Architectural Background — 12-Fold Gothic Rose Window, Cathedral Vaults, Armillary & Flowing Staff */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <radialGradient id="cantoFiligreeFade" cx="50%" cy="44%" r="42%">
            <stop offset="0%" stopColor="white" stopOpacity="1" />
            <stop offset="62%" stopColor="white" stopOpacity="0.65" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <mask id="cantoFiligreeMask">
            <rect width="1440" height="900" fill="url(#cantoFiligreeFade)" />
          </mask>
        </defs>

        {/* Outer Illuminated Manuscript Frame + Four Corner Sacred Fan Flourishes */}
        <rect
          x="36"
          y="32"
          width="1368"
          height="836"
          rx="2"
          fill="none"
          stroke="rgba(25, 23, 21, 0.1)"
          strokeWidth="1"
          style={{ animation: "canto-folio-fade 0.95s ease both" }}
        />
        <rect
          x="44"
          y="40"
          width="1352"
          height="820"
          rx="1"
          fill="none"
          stroke="rgba(217, 119, 87, 0.2)"
          strokeWidth="0.75"
          style={{ animation: "canto-folio-fade 1.1s ease 0.12s both" }}
        />
        <g fill="none" style={{ animation: "canto-folio-fade 1.15s ease 0.2s both" }}>
          {CORNER_TRANSFORMS.map((corner) => (
            <g key={corner.id} transform={corner.transform}>
              <path
                d="M 0 46 A 46 46 0 0 0 46 0"
                stroke="rgba(217, 119, 87, 0.34)"
                strokeWidth="0.85"
              />
              <path
                d="M 0 32 A 32 32 0 0 0 32 0"
                stroke="rgba(25, 23, 21, 0.16)"
                strokeWidth="0.7"
              />
              <line
                x1="0"
                y1="0"
                x2="32"
                y2="32"
                stroke="rgba(217, 119, 87, 0.24)"
                strokeWidth="0.65"
              />
              <path
                d="M 18 11 L 20.5 18 L 18 25 L 15.5 18 Z"
                fill="rgba(217, 119, 87, 0.42)"
                stroke="none"
              />
              <path
                d="M 11 18 L 18 15.5 L 25 18 L 18 20.5 Z"
                fill="rgba(217, 119, 87, 0.42)"
                stroke="none"
              />
            </g>
          ))}
        </g>

        {/* Subtle Baroque Gloria Sunburst Filigree Rays radiating from the sanctuary heart */}
        <g
          mask="url(#cantoFiligreeMask)"
          style={{ animation: "canto-folio-fade 1.4s ease 0.22s both" }}
        >
          {FILIGREE_RAYS_16.map((angle) => (
            <line
              key={angle}
              x1="720"
              y1="392"
              x2="720"
              y2="16"
              transform={`rotate(${angle} 720 392)`}
              stroke={angle % 45 === 0 ? "rgba(217, 119, 87, 0.16)" : "rgba(25, 23, 21, 0.065)"}
              strokeWidth={angle % 45 === 0 ? "0.75" : "0.55"}
              strokeDasharray={angle % 45 === 0 ? undefined : "3 6"}
            />
          ))}
        </g>

        {/* Cathedral Pointed Gothic Arches, Basilica Side Lancets & Apex Quatrefoil */}
        <g fill="none" strokeLinecap="round">
          <path
            d="M 410 900 L 410 470 Q 410 185 720 74 Q 1030 185 1030 470 L 1030 900"
            pathLength={100}
            stroke="rgba(25, 23, 21, 0.14)"
            strokeWidth="1.2"
            strokeDasharray="102"
            style={{
              animation: "canto-folio-draw 1.35s cubic-bezier(0.22, 1, 0.36, 1) 0.04s both",
            }}
          />
          <path
            d="M 444 900 L 444 478 Q 444 218 720 112 Q 996 218 996 478 L 996 900"
            pathLength={100}
            stroke="rgba(217, 119, 87, 0.26)"
            strokeWidth="0.95"
            strokeDasharray="102"
            style={{
              animation: "canto-folio-draw 1.4s cubic-bezier(0.22, 1, 0.36, 1) 0.14s both",
            }}
          />
          <path
            d="M 270 900 L 270 500 Q 270 120 720 12 Q 1170 120 1170 500 L 1170 900"
            pathLength={100}
            stroke="rgba(25, 23, 21, 0.075)"
            strokeWidth="0.9"
            strokeDasharray="102"
            style={{
              animation: "canto-folio-draw 1.5s cubic-bezier(0.22, 1, 0.36, 1) 0.18s both",
            }}
          />
          <path
            d="M 188 860 L 188 260 Q 188 155 242 118 Q 296 155 296 260 L 296 860"
            pathLength={100}
            stroke="rgba(25, 23, 21, 0.065)"
            strokeWidth="0.75"
            strokeDasharray="102"
            style={{
              animation: "canto-folio-draw 1.45s cubic-bezier(0.22, 1, 0.36, 1) 0.24s both",
            }}
          />
          <path
            d="M 1144 860 L 1144 260 Q 1144 155 1198 118 Q 1252 155 1252 260 L 1252 860"
            pathLength={100}
            stroke="rgba(25, 23, 21, 0.065)"
            strokeWidth="0.75"
            strokeDasharray="102"
            style={{
              animation: "canto-folio-draw 1.45s cubic-bezier(0.22, 1, 0.36, 1) 0.24s both",
            }}
          />
          <line
            x1="720"
            y1="40"
            x2="720"
            y2="248"
            pathLength={100}
            stroke="rgba(217, 119, 87, 0.28)"
            strokeWidth="0.8"
            strokeDasharray="102"
            style={{
              animation: "canto-folio-draw 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.2s both",
            }}
          />

          {/* Apex Gothic Quatrefoil Window Medallion crowning the sanctuary */}
          <g style={{ animation: "canto-folio-fade 1.0s ease 0.35s both" }}>
            <circle cx="720" cy="144" r="24" stroke="rgba(217, 119, 87, 0.28)" strokeWidth="0.85" />
            <circle cx="720" cy="133" r="9.5" stroke="rgba(25, 23, 21, 0.14)" strokeWidth="0.7" />
            <circle cx="720" cy="155" r="9.5" stroke="rgba(25, 23, 21, 0.14)" strokeWidth="0.7" />
            <circle cx="709" cy="144" r="9.5" stroke="rgba(25, 23, 21, 0.14)" strokeWidth="0.7" />
            <circle cx="731" cy="144" r="9.5" stroke="rgba(25, 23, 21, 0.14)" strokeWidth="0.7" />
            <path
              d="M 720 138 L 722.2 144 L 720 150 L 717.8 144 Z"
              fill="rgba(217, 119, 87, 0.52)"
              stroke="none"
            />
          </g>
        </g>

        {/* 12-Fold Gothic Paradiso Rose Window + Counter-Rotating Celestial Armillary Sphere */}
        <g
          fill="none"
          style={{
            transformOrigin: "720px 392px",
            animation: "canto-ring-cw 3.1s cubic-bezier(0.22, 1, 0.36, 1) 0.08s both",
          }}
        >
          <circle
            cx="720"
            cy="392"
            r="268"
            stroke="rgba(25, 23, 21, 0.095)"
            strokeWidth="0.9"
            strokeDasharray="2 7"
          />
          <circle cx="720" cy="392" r="252" stroke="rgba(217, 119, 87, 0.2)" strokeWidth="0.75" />
          {ROSE_ANGLES_12.map((angle) => (
            <g key={angle} transform={`rotate(${angle} 720 392)`}>
              <path
                d="M 720 264 Q 748 214 720 144 Q 692 214 720 264 Z"
                stroke="rgba(217, 119, 87, 0.18)"
                strokeWidth="0.8"
              />
              <circle cx="720" cy="176" r="7" stroke="rgba(25, 23, 21, 0.13)" strokeWidth="0.65" />
            </g>
          ))}
          {DEGREE_TICKS_24.map((angle) => (
            <line
              key={angle}
              x1="720"
              y1={angle % 30 === 0 ? "126" : "132"}
              x2="720"
              y2="140"
              transform={`rotate(${angle} 720 392)`}
              stroke={angle % 30 === 0 ? "rgba(217, 119, 87, 0.36)" : "rgba(25, 23, 21, 0.14)"}
              strokeWidth={angle % 30 === 0 ? "0.9" : "0.6"}
            />
          ))}
          <ellipse
            cx="720"
            cy="392"
            rx="252"
            ry="92"
            transform="rotate(-24 720 392)"
            stroke="rgba(25, 23, 21, 0.09)"
            strokeWidth="0.85"
          />
          <path d="M 720 114 L 723 122 L 720 130 L 717 122 Z" fill="rgba(217, 119, 87, 0.62)" />
          <path d="M 720 654 L 723 662 L 720 670 L 717 662 Z" fill="rgba(217, 119, 87, 0.62)" />
        </g>

        <g
          fill="none"
          style={{
            transformOrigin: "720px 392px",
            animation: "canto-ring-ccw 3.1s cubic-bezier(0.22, 1, 0.36, 1) 0.14s both",
          }}
        >
          <circle cx="720" cy="392" r="204" stroke="rgba(217, 119, 87, 0.22)" strokeWidth="0.85" />
          <circle
            cx="720"
            cy="392"
            r="192"
            stroke="rgba(25, 23, 21, 0.085)"
            strokeWidth="0.65"
            strokeDasharray="1 5"
          />
          <ellipse
            cx="720"
            cy="392"
            rx="252"
            ry="92"
            transform="rotate(24 720 392)"
            stroke="rgba(217, 119, 87, 0.18)"
            strokeWidth="0.85"
          />
          <path d="M 460 392 L 468 389 L 476 392 L 468 395 Z" fill="rgba(25, 23, 21, 0.3)" />
          <path d="M 964 392 L 972 389 L 980 392 L 972 395 Z" fill="rgba(25, 23, 21, 0.3)" />
        </g>

        {/* Five Liturgical Musical Staff Lines flowing left-to-right + Medieval Diamond Neumes */}
        <g fill="none" stroke="rgba(25, 23, 21, 0.09)" strokeWidth="0.75">
          {STAFF_LINES.map((line) => (
            <path
              key={line.id}
              d={`M 44 ${line.y} Q 380 ${line.q} 720 ${line.y} T 1396 ${line.y}`}
              pathLength={100}
              strokeDasharray="102"
              style={{
                animation: `canto-staff-flow 1.25s cubic-bezier(0.25, 1, 0.5, 1) ${line.delay}s both`,
              }}
            />
          ))}
        </g>
        <g fill="#D97757">
          {STAFF_NEUMES.map((neume) => (
            <path
              key={neume.id}
              d={`M ${neume.x} ${neume.y - 4.2} L ${neume.x + 3.6} ${neume.y} L ${neume.x} ${neume.y + 4.2} L ${neume.x - 3.6} ${neume.y} Z`}
              className="canto-node-origin"
              style={{
                animation: `canto-neume-rise 0.65s cubic-bezier(0.22, 1, 0.36, 1) ${neume.delay}s both`,
              }}
            />
          ))}
        </g>
      </svg>

      {/* Corner Archival Folio Marginalia */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-12 left-14 hidden font-mono text-[10px] tracking-[0.28em] text-[#191715]/40 uppercase sm:block"
        style={{ animation: "canto-folio-fade 0.85s ease 0.32s both" }}
      >
        CANTUS I
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-12 right-14 hidden font-mono text-[10px] tracking-[0.28em] text-[#191715]/40 uppercase sm:block"
        style={{ animation: "canto-folio-fade 0.85s ease 0.32s both" }}
      >
        DOMUS LUCIS
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-12 left-14 hidden font-mono text-[10px] tracking-[0.24em] text-[#191715]/35 uppercase sm:block"
        style={{ animation: "canto-folio-fade 0.85s ease 0.48s both" }}
      >
        A4 · 440 HZ
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-14 bottom-12 hidden font-mono text-[10px] tracking-[0.24em] text-[#191715]/35 uppercase sm:block"
        style={{ animation: "canto-folio-fade 0.85s ease 0.48s both" }}
      >
        AUDIO SANCTUARY
      </span>

      {/* Central Editorial Composition with Subtle Parallax Dissolve on Curtain Lift */}
      <div
        className="relative z-10 flex flex-col items-center"
        style={{
          opacity: isExiting ? 0 : 1,
          transform: isExiting ? "translateY(-26px)" : "translateY(0px)",
          transition:
            "opacity 420ms cubic-bezier(0.22, 1, 0.36, 1), transform 520ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {/* Emblem Stage */}
        <div
          className="relative flex h-36 w-36 items-center justify-center sm:h-44 sm:w-44"
          style={{
            animation: "canto-emblem-float 1.4s cubic-bezier(0.22, 1, 0.36, 1) 0.25s both",
          }}
        >
          {/* Double concentric acoustic resonance ripples */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-1 rounded-full border border-[#D97757]/55"
            style={{
              animation: "canto-ring-echo 1.35s cubic-bezier(0.16, 1, 0.3, 1) 1.12s both",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-1 rounded-full border border-[#191715]/20"
            style={{
              animation: "canto-ring-echo 1.55s cubic-bezier(0.16, 1, 0.3, 1) 1.3s both",
            }}
          />

          <svg
            viewBox="0 0 100 100"
            className="h-full w-full overflow-visible"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              {/* Soft feathered radial ink-bloom mask (zero hard cookie-cutter edge!) */}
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
                    animation: "canto-mask-bloom 1.15s cubic-bezier(0.22, 1, 0.36, 1) 0.44s both",
                  }}
                />
              </mask>
            </defs>

            {/* Symmetrical Astrolabe Orbit Arcs drawn like a classical drafting compass */}
            <g fill="none" strokeLinecap="round">
              <path
                d={CANTO_ORBIT_ARCS.outerUp}
                pathLength={100}
                stroke="#191715"
                strokeWidth="1.9"
                strokeDasharray="102"
                style={{
                  animation: "canto-orbit-draw 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.2s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.outerDown}
                pathLength={100}
                stroke="#191715"
                strokeWidth="1.9"
                strokeDasharray="102"
                style={{
                  animation: "canto-orbit-draw 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.2s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.innerUp}
                pathLength={100}
                stroke="#D97757"
                strokeWidth="1.15"
                strokeDasharray="102"
                style={{
                  animation: "canto-orbit-draw 0.72s cubic-bezier(0.22, 1, 0.36, 1) 0.32s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.innerDown}
                pathLength={100}
                stroke="#D97757"
                strokeWidth="1.15"
                strokeDasharray="102"
                style={{
                  animation: "canto-orbit-draw 0.72s cubic-bezier(0.22, 1, 0.36, 1) 0.32s both",
                }}
              />
            </g>

            {/* Twin Ink Diamond Star-Nodes settling cleanly at orbit tips */}
            {CANTO_ORBIT_NODES.map((node) => (
              <path
                key={node.id}
                d={node.d}
                fill="#191715"
                className="canto-node-origin"
                style={{
                  animation: "canto-node-appear 0.52s cubic-bezier(0.22, 1, 0.36, 1) 0.9s both",
                }}
              />
            ))}

            {/* Sculpted Crescent C + 9 Cathedral Rays blooming smoothly like warm ink on parchment */}
            <g mask="url(#cantoVelvetBloomMask)">
              <path d={CANTO_CRESCENT_PATH} fill="#D97757" />
              {CANTO_SPEARS.map((spear) => (
                <path
                  key={spear.id}
                  d={spear.d}
                  fill={spear.tier === "needle" ? "#191715" : "#D97757"}
                  opacity={spear.tier === "needle" ? 0.78 : 1}
                />
              ))}
            </g>
          </svg>
        </div>

        {/* Arpeggio Letter-by-Letter Editorial Serif Wordmark */}
        <h1
          aria-label="Canto"
          className="mt-7 flex overflow-hidden px-4 py-1 text-5xl font-normal tracking-[0.04em] text-[#191715] sm:text-6xl"
          style={{
            fontFamily: '"Cormorant Garamond", "Cinzel", Georgia, "Times New Roman", serif',
            lineHeight: 1.05,
          }}
        >
          {WORDMARK_LETTERS.map((char, index) => (
            <span
              key={char}
              className="inline-block"
              style={{
                animation: `canto-letter-rise 0.74s cubic-bezier(0.19, 1, 0.22, 1) ${(1.12 + index * 0.055).toFixed(3)}s both`,
              }}
            >
              {char}
            </span>
          ))}
        </h1>

        {/* Renaissance Colophon Divider expanding gracefully from central diamond */}
        <div aria-hidden="true" className="mt-4 flex items-center gap-3">
          <span
            className="h-px w-12 origin-right bg-gradient-to-r from-transparent to-[#D97757]/80"
            style={{
              animation: "canto-wing-left 0.62s cubic-bezier(0.22, 1, 0.36, 1) 1.5s both",
            }}
          />
          <span
            className="h-1.5 w-1.5 bg-[#D97757]"
            style={{
              animation: "canto-diamond-pop 0.48s cubic-bezier(0.22, 1, 0.36, 1) 1.44s both",
            }}
          />
          <span
            className="h-px w-12 origin-left bg-gradient-to-l from-transparent to-[#D97757]/80"
            style={{
              animation: "canto-wing-right 0.62s cubic-bezier(0.22, 1, 0.36, 1) 1.5s both",
            }}
          />
        </div>

        {/* Poetic Italic Sub-Caption rising cleanly from mask */}
        <div className="mt-3 overflow-hidden px-3">
          <p
            className="text-sm italic tracking-[0.16em] text-[#5A534A] sm:text-base"
            style={{
              fontFamily: '"Cormorant Garamond", Georgia, serif',
              animation: "canto-tagline-rise 0.68s cubic-bezier(0.19, 1, 0.22, 1) 1.62s both",
            }}
          >
            Where sound becomes light.
          </p>
        </div>
      </div>

      {/* Subtle Skip Hint */}
      <span
        className="pointer-events-none absolute bottom-10 text-[11px] tracking-[0.18em] text-[#191715]"
        style={{
          animation: "canto-subtle-fade 0.55s ease 1.05s both",
        }}
      >
        点击任意处或按 ESC 跳过
      </span>
    </div>
  );
}

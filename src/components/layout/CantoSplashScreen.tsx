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
  fullSequenceMs: 2800,
  /** Architectural upward curtain reveal duration (ms) */
  exitDurationMs: 620,
} as const;

type SplashPhase = "playing" | "exiting" | "done";

const SPLASH_KEYFRAMES = `
@keyframes canto-folio-draw {
  0% { stroke-dashoffset: 102; opacity: 0; }
  12% { opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 1; }
}
@keyframes canto-folio-fade {
  0% { opacity: 0; }
  100% { opacity: 1; }
}
@keyframes canto-armillary-drift {
  0% { opacity: 0; transform: rotate(-10deg) scale(0.96); }
  22% { opacity: 1; }
  100% { opacity: 1; transform: rotate(3deg) scale(1); }
}
@keyframes canto-orbit-draw {
  0% { stroke-dashoffset: 102; opacity: 0.15; }
  18% { opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 1; }
}
@keyframes canto-clip-unveil {
  0% { transform: scale(0.001); }
  100% { transform: scale(1); }
}
@keyframes canto-node-appear {
  0% { opacity: 0; transform: scale(0.6); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes canto-ring-echo {
  0% { opacity: 0; transform: scale(0.74); }
  25% { opacity: 0.42; }
  100% { opacity: 0; transform: scale(1.48); }
}
@keyframes canto-line-rise {
  0% { transform: translateY(108%); opacity: 0; }
  100% { transform: translateY(0%); opacity: 1; }
}
@keyframes canto-ornament-spread {
  0% { opacity: 0; transform: scaleX(0); }
  100% { opacity: 1; transform: scaleX(1); }
}
@keyframes canto-subtle-fade {
  0% { opacity: 0; }
  100% { opacity: 0.45; }
}
.canto-clip-circle {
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
        boxShadow: isExiting ? "0 24px 80px rgba(0, 0, 0, 0.55)" : "none",
        transition: `transform ${CANTO_SPLASH_TIMING.exitDurationMs}ms cubic-bezier(0.76, 0, 0.24, 1)`,
      }}
    >
      <style>{SPLASH_KEYFRAMES}</style>

      {/* Layer 1: Warm Illuminated Vellum Radial Glow & Soft Aged Edges */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 58% at 50% 42%, rgba(255, 253, 248, 0.92) 0%, rgba(245, 241, 232, 0.45) 55%, rgba(217, 119, 87, 0.11) 100%)",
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

      {/* Layer 2: Sacred Architectural Background — Gothic Cathedral Vaults, Armillary Sphere & Liturgical Staff */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        {/* Outer Illuminated Manuscript Frame Border */}
        <rect
          x="36"
          y="32"
          width="1368"
          height="836"
          rx="2"
          fill="none"
          stroke="rgba(25, 23, 21, 0.09)"
          strokeWidth="1"
          style={{ animation: "canto-folio-fade 0.9s ease both" }}
        />
        <rect
          x="44"
          y="40"
          width="1352"
          height="820"
          rx="1"
          fill="none"
          stroke="rgba(217, 119, 87, 0.16)"
          strokeWidth="0.7"
          style={{ animation: "canto-folio-fade 1.1s ease 0.1s both" }}
        />

        {/* Cathedral Pointed Gothic Arches (left & right symmetrical vaulting ribs) */}
        <g fill="none" strokeLinecap="round">
          <path
            d="M 410 900 L 410 470 Q 410 185 720 74 Q 1030 185 1030 470 L 1030 900"
            pathLength={100}
            stroke="rgba(25, 23, 21, 0.12)"
            strokeWidth="1.15"
            strokeDasharray="102"
            style={{
              animation: "canto-folio-draw 1.25s cubic-bezier(0.22, 1, 0.36, 1) 0.05s both",
            }}
          />
          <path
            d="M 444 900 L 444 478 Q 444 218 720 112 Q 996 218 996 478 L 996 900"
            pathLength={100}
            stroke="rgba(217, 119, 87, 0.22)"
            strokeWidth="0.9"
            strokeDasharray="102"
            style={{
              animation: "canto-folio-draw 1.3s cubic-bezier(0.22, 1, 0.36, 1) 0.14s both",
            }}
          />
          {/* Wider outer nave sanctuary arch */}
          <path
            d="M 270 900 L 270 500 Q 270 120 720 12 Q 1170 120 1170 500 L 1170 900"
            pathLength={100}
            stroke="rgba(25, 23, 21, 0.065)"
            strokeWidth="0.9"
            strokeDasharray="102"
            style={{
              animation: "canto-folio-draw 1.4s cubic-bezier(0.22, 1, 0.36, 1) 0.18s both",
            }}
          />
          {/* Zenith Sacred Axis Line */}
          <line
            x1="720"
            y1="40"
            x2="720"
            y2="255"
            pathLength={100}
            stroke="rgba(217, 119, 87, 0.25)"
            strokeWidth="0.8"
            strokeDasharray="102"
            style={{
              animation: "canto-folio-draw 0.85s cubic-bezier(0.22, 1, 0.36, 1) 0.2s both",
            }}
          />
        </g>

        {/* Celestial Armillary Sphere (Interlaced Astronomical Rings behind emblem) */}
        <g
          style={{
            transformOrigin: "720px 395px",
            animation: "canto-armillary-drift 2.8s cubic-bezier(0.22, 1, 0.36, 1) 0.1s both",
          }}
          fill="none"
        >
          <circle
            cx="720"
            cy="395"
            r="238"
            stroke="rgba(25, 23, 21, 0.085)"
            strokeWidth="0.9"
            strokeDasharray="2 7"
          />
          <circle cx="720" cy="395" r="206" stroke="rgba(217, 119, 87, 0.18)" strokeWidth="0.8" />
          <ellipse
            cx="720"
            cy="395"
            rx="238"
            ry="88"
            transform="rotate(-24 720 395)"
            stroke="rgba(25, 23, 21, 0.08)"
            strokeWidth="0.85"
          />
          <ellipse
            cx="720"
            cy="395"
            rx="238"
            ry="88"
            transform="rotate(24 720 395)"
            stroke="rgba(217, 119, 87, 0.15)"
            strokeWidth="0.85"
          />
          {/* Four tiny celestial cardinal stars on outer armillary ring */}
          <path d="M 720 151 L 722.5 157 L 720 163 L 717.5 157 Z" fill="rgba(217, 119, 87, 0.55)" />
          <path d="M 720 627 L 722.5 633 L 720 639 L 717.5 633 Z" fill="rgba(217, 119, 87, 0.55)" />
          <path d="M 476 395 L 482 392.5 L 488 395 L 482 397.5 Z" fill="rgba(25, 23, 21, 0.25)" />
          <path d="M 952 395 L 958 392.5 L 964 395 L 958 397.5 Z" fill="rgba(25, 23, 21, 0.25)" />
        </g>

        {/* Five Liturgical Musical Staff Lines sweeping gracefully across the lower sanctuary */}
        <g
          fill="none"
          stroke="rgba(25, 23, 21, 0.075)"
          strokeWidth="0.75"
          style={{ animation: "canto-folio-fade 1.2s ease 0.35s both" }}
        >
          <path d="M 44 742 Q 380 718 720 742 T 1396 742" />
          <path d="M 44 754 Q 380 730 720 754 T 1396 754" />
          <path d="M 44 766 Q 380 742 720 766 T 1396 766" />
          <path d="M 44 778 Q 380 754 720 778 T 1396 778" />
          <path d="M 44 790 Q 380 766 720 790 T 1396 790" />
        </g>
      </svg>

      {/* Corner Archival Folio Marginalia */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-12 left-14 hidden font-mono text-[10px] tracking-[0.28em] text-[#191715]/40 uppercase sm:block"
        style={{ animation: "canto-folio-fade 0.8s ease 0.3s both" }}
      >
        CANTUS I
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-12 right-14 hidden font-mono text-[10px] tracking-[0.28em] text-[#191715]/40 uppercase sm:block"
        style={{ animation: "canto-folio-fade 0.8s ease 0.3s both" }}
      >
        DOMUS LUCIS
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-12 left-14 hidden font-mono text-[10px] tracking-[0.24em] text-[#191715]/35 uppercase sm:block"
        style={{ animation: "canto-folio-fade 0.8s ease 0.45s both" }}
      >
        A4 · 440 HZ
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-14 bottom-12 hidden font-mono text-[10px] tracking-[0.24em] text-[#191715]/35 uppercase sm:block"
        style={{ animation: "canto-folio-fade 0.8s ease 0.45s both" }}
      >
        AUDIO SANCTUARY
      </span>

      {/* Central Editorial Composition */}
      <div className="relative z-10 flex flex-col items-center">
        {/* Emblem Stage */}
        <div className="relative flex h-36 w-36 items-center justify-center sm:h-44 sm:w-44">
          {/* Whisper-thin terracotta resonance ring echoing softly once emblem completes */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-1 rounded-full border border-[#D97757]/55"
            style={{
              animation: "canto-ring-echo 1.3s cubic-bezier(0.16, 1, 0.3, 1) 1.15s both",
            }}
          />

          <svg
            viewBox="0 0 100 100"
            className="h-full w-full overflow-visible"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              {/* Smooth radial veil clipPath: unveils crescent + 9 rays in place without spiky poking */}
              <clipPath id="cantoFolioUnveil">
                <circle
                  cx={CANTO_EMBLEM_CENTER.x}
                  cy={CANTO_EMBLEM_CENTER.y}
                  r="58"
                  className="canto-clip-circle"
                  style={{
                    animation: "canto-clip-unveil 0.95s cubic-bezier(0.22, 1, 0.36, 1) 0.48s both",
                  }}
                />
              </clipPath>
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
                  animation: "canto-orbit-draw 0.72s cubic-bezier(0.22, 1, 0.36, 1) 0.22s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.outerDown}
                pathLength={100}
                stroke="#191715"
                strokeWidth="1.9"
                strokeDasharray="102"
                style={{
                  animation: "canto-orbit-draw 0.72s cubic-bezier(0.22, 1, 0.36, 1) 0.22s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.innerUp}
                pathLength={100}
                stroke="#D97757"
                strokeWidth="1.15"
                strokeDasharray="102"
                style={{
                  animation: "canto-orbit-draw 0.64s cubic-bezier(0.22, 1, 0.36, 1) 0.34s both",
                }}
              />
              <path
                d={CANTO_ORBIT_ARCS.innerDown}
                pathLength={100}
                stroke="#D97757"
                strokeWidth="1.15"
                strokeDasharray="102"
                style={{
                  animation: "canto-orbit-draw 0.64s cubic-bezier(0.22, 1, 0.36, 1) 0.34s both",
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
                  animation: "canto-node-appear 0.45s cubic-bezier(0.22, 1, 0.36, 1) 0.86s both",
                }}
              />
            ))}

            {/* Sculpted Crescent C + 9 Cathedral Rays: unveiled smoothly as one unified engraving */}
            <g clipPath="url(#cantoFolioUnveil)">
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

        {/* Crisp Masked Editorial Serif Wordmark (Zero cheap blur fade-in) */}
        <div className="mt-7 overflow-hidden px-4 py-1">
          <h1
            className="text-5xl font-normal tracking-[0.04em] text-[#191715] sm:text-6xl"
            style={{
              fontFamily: '"Cormorant Garamond", "Cinzel", Georgia, "Times New Roman", serif',
              lineHeight: 1.05,
              animation: "canto-line-rise 0.72s cubic-bezier(0.22, 1, 0.36, 1) 1.18s both",
            }}
          >
            Canto
          </h1>
        </div>

        {/* Classical Renaissance Book Colophon Divider */}
        <div
          aria-hidden="true"
          className="mt-4 flex items-center gap-3"
          style={{
            animation: "canto-ornament-spread 0.58s cubic-bezier(0.22, 1, 0.36, 1) 1.44s both",
          }}
        >
          <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#D97757]/80" />
          <span className="h-1.5 w-1.5 rotate-45 bg-[#D97757]" />
          <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#D97757]/80" />
        </div>

        {/* Poetic Italic Sub-Caption rising cleanly from mask */}
        <div className="mt-3 overflow-hidden px-3">
          <p
            className="text-sm italic tracking-[0.16em] text-[#5A534A] sm:text-base"
            style={{
              fontFamily: '"Cormorant Garamond", Georgia, serif',
              animation: "canto-line-rise 0.62s cubic-bezier(0.22, 1, 0.36, 1) 1.54s both",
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
          animation: "canto-subtle-fade 0.55s ease 1.0s both",
        }}
      >
        点击任意处或按 ESC 跳过
      </span>
    </div>
  );
}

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
  fullSequenceMs: 3000,
  /** Architectural upward curtain reveal duration (ms) */
  exitDurationMs: 760,
} as const;

type SplashPhase = "playing" | "exiting" | "done";

const WORDMARK_LETTERS = ["C", "a", "n", "t", "o"] as const;

// Left-half sacred Gothic rose petals (clipped strictly to x <= 720 for left-sacred / right-rational deconstruction)
const LEFT_ROSE_ANGLES = [180, 210, 240, 270, 300, 330, 0] as const;
const DEGREE_TICKS_24 = Array.from({ length: 24 }, (_, i) => i * 15);
const LEFT_FILIGREE_RAYS = [180, 202.5, 225, 247.5, 270, 292.5, 315, 337.5, 0] as const;

// Right-half rational geometric construction angles (Da Vinci / Kepler drafting tangents)
const RIGHT_DRAFTING_ANGLES = [30, 60, 90, 120, 150] as const;

const CORNER_TRANSFORMS = [
  { id: "tl", transform: "translate(44 40)" },
  { id: "tr", transform: "translate(1396 40) scale(-1 1)" },
  { id: "bl", transform: "translate(44 860) scale(1 -1)" },
  { id: "br", transform: "translate(1396 860) scale(-1 -1)" },
] as const;

// Pythagorean Monochord harmonic divisions along x = 220..1220 (total string length L = 1000)
const MONOCHORD_NODES = [
  { id: "origin", x: 220, label: "0", ratio: "", delay: 0.42 },
  { id: "octave", x: 720, label: "1:2", ratio: "OCTAVA", delay: 0.56 },
  { id: "fifth", x: 887, label: "2:3", ratio: "DIAPENTE", delay: 0.66 },
  { id: "fourth", x: 970, label: "3:4", ratio: "DIATESSARON", delay: 0.74 },
  { id: "unison", x: 1220, label: "1:1", ratio: "", delay: 0.82 },
] as const;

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
@keyframes canto-ring-cw {
  0% { opacity: 0; transform: rotate(-7deg) scale(0.96); }
  22% { opacity: 1; }
  100% { opacity: 1; transform: rotate(3deg) scale(1); }
}
@keyframes canto-ring-ccw {
  0% { opacity: 0; transform: rotate(6deg) scale(0.96); }
  24% { opacity: 1; }
  100% { opacity: 1; transform: rotate(-4deg) scale(1); }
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
@keyframes canto-ring-echo {
  0% { opacity: 0; transform: scale(0.76); }
  22% { opacity: 0.36; }
  100% { opacity: 0; transform: scale(1.56); }
}
@keyframes canto-letter-rise {
  0% { transform: translateY(112%); opacity: 0; }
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

      {/* Layer 1: Warm Illuminated Vellum Glow & Tactile Paper Grain */}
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

      {/* Layer 2: Sacred Architectural Deconstruction — Left Sacred Gothic Rose / Right Rational Drafting / Bottom Monochord */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          {/* Strict meridian clipPaths separating Left Sacred (x <= 720) & Right Rational (x >= 720) */}
          <clipPath id="cantoLeftSacredClip">
            <rect x="0" y="0" width="720" height="900" />
          </clipPath>
          <clipPath id="cantoRightRationalClip">
            <rect x="720" y="0" width="720" height="900" />
          </clipPath>
          <radialGradient id="cantoFiligreeFade" cx="50%" cy="44%" r="42%">
            <stop offset="0%" stopColor="white" stopOpacity="1" />
            <stop offset="62%" stopColor="white" stopOpacity="0.6" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <mask id="cantoFiligreeMask">
            <rect width="1440" height="900" fill="url(#cantoFiligreeFade)" />
          </mask>
        </defs>

        {/* Outer Illuminated Manuscript Frame + Four Corner Flourishes */}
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
                d="M 0 42 A 42 42 0 0 0 42 0"
                stroke="rgba(217, 119, 87, 0.32)"
                strokeWidth="0.8"
              />
              <path
                d="M 0 28 A 28 28 0 0 0 28 0"
                stroke="rgba(25, 23, 21, 0.15)"
                strokeWidth="0.65"
              />
              <path
                d="M 16 10 L 18.2 16 L 16 22 L 13.8 16 Z"
                fill="rgba(217, 119, 87, 0.42)"
                stroke="none"
              />
              <path
                d="M 10 16 L 16 13.8 L 22 16 L 16 18.2 Z"
                fill="rgba(217, 119, 87, 0.42)"
                stroke="none"
              />
            </g>
          ))}
        </g>

        {/* Central Philosophical Meridian Axis (x = 720) — Dividing Sacred Intuition & Rational Proportion */}
        <line
          x1="720"
          y1="40"
          x2="720"
          y2="788"
          pathLength={100}
          stroke="rgba(217, 119, 87, 0.24)"
          strokeWidth="0.8"
          strokeDasharray="102"
          style={{
            animation: "canto-folio-draw 1.15s cubic-bezier(0.22, 1, 0.36, 1) 0.1s both",
          }}
        />

        {/* ==================== LEFT HEMISPHERE: SACRED CATHEDRAL (x <= 720) ==================== */}
        <g clipPath="url(#cantoLeftSacredClip)">
          {/* Subtle Baroque Gloria Filigree Rays (Left Sacred Aura) */}
          <g
            mask="url(#cantoFiligreeMask)"
            style={{ animation: "canto-folio-fade 1.35s ease 0.2s both" }}
          >
            {LEFT_FILIGREE_RAYS.map((angle) => (
              <line
                key={angle}
                x1="720"
                y1="392"
                x2="720"
                y2="16"
                transform={`rotate(${angle} 720 392)`}
                stroke={angle % 45 === 0 ? "rgba(217, 119, 87, 0.18)" : "rgba(25, 23, 21, 0.07)"}
                strokeWidth={angle % 45 === 0 ? "0.75" : "0.55"}
                strokeDasharray={angle % 45 === 0 ? undefined : "3 6"}
              />
            ))}
          </g>

          {/* Left Gothic Pointed Cathedral Arches & Basilica Side Lancet */}
          <g fill="none" strokeLinecap="round">
            <path
              d="M 410 780 L 410 470 Q 410 185 720 74"
              pathLength={100}
              stroke="rgba(25, 23, 21, 0.16)"
              strokeWidth="1.25"
              strokeDasharray="102"
              style={{
                animation: "canto-folio-draw 1.3s cubic-bezier(0.22, 1, 0.36, 1) 0.06s both",
              }}
            />
            <path
              d="M 444 780 L 444 478 Q 444 218 720 112"
              pathLength={100}
              stroke="rgba(217, 119, 87, 0.28)"
              strokeWidth="0.95"
              strokeDasharray="102"
              style={{
                animation: "canto-folio-draw 1.35s cubic-bezier(0.22, 1, 0.36, 1) 0.14s both",
              }}
            />
            <path
              d="M 270 780 L 270 500 Q 270 120 720 12"
              pathLength={100}
              stroke="rgba(25, 23, 21, 0.08)"
              strokeWidth="0.9"
              strokeDasharray="102"
              style={{
                animation: "canto-folio-draw 1.45s cubic-bezier(0.22, 1, 0.36, 1) 0.18s both",
              }}
            />
            <path
              d="M 188 780 L 188 260 Q 188 155 242 118 Q 296 155 296 260 L 296 780"
              pathLength={100}
              stroke="rgba(25, 23, 21, 0.07)"
              strokeWidth="0.75"
              strokeDasharray="102"
              style={{
                animation: "canto-folio-draw 1.4s cubic-bezier(0.22, 1, 0.36, 1) 0.24s both",
              }}
            />
          </g>

          {/* Left Half of 12-Fold Gothic Paradiso Rose Window */}
          <g
            fill="none"
            style={{
              transformOrigin: "720px 392px",
              animation: "canto-ring-cw 3.1s cubic-bezier(0.22, 1, 0.36, 1) 0.08s both",
            }}
          >
            <circle cx="720" cy="392" r="252" stroke="rgba(217, 119, 87, 0.24)" strokeWidth="0.9" />
            <circle cx="720" cy="392" r="204" stroke="rgba(25, 23, 21, 0.12)" strokeWidth="0.8" />
            {LEFT_ROSE_ANGLES.map((angle) => (
              <g key={angle} transform={`rotate(${angle} 720 392)`}>
                <path
                  d="M 720 264 Q 748 214 720 144 Q 692 214 720 264 Z"
                  stroke="rgba(217, 119, 87, 0.22)"
                  strokeWidth="0.85"
                />
                <circle cx="720" cy="176" r="7" stroke="rgba(25, 23, 21, 0.16)" strokeWidth="0.7" />
              </g>
            ))}
          </g>
        </g>

        {/* ==================== RIGHT HEMISPHERE: RATIONAL DECONSTRUCTION (x >= 720) ==================== */}
        <g clipPath="url(#cantoRightRationalClip)">
          {/* Stripped-back Dashed Construction Arcs revealing the geometry beneath the Gothic arch */}
          <g fill="none" strokeLinecap="round">
            <path
              d="M 720 74 Q 1030 185 1030 470 L 1030 780"
              pathLength={100}
              stroke="rgba(25, 23, 21, 0.12)"
              strokeWidth="0.85"
              strokeDasharray="4 6"
              style={{ animation: "canto-folio-fade 1.2s ease 0.15s both" }}
            />
            <path
              d="M 720 112 Q 996 218 996 478"
              pathLength={100}
              stroke="rgba(217, 119, 87, 0.2)"
              strokeWidth="0.75"
              strokeDasharray="2 6"
              style={{ animation: "canto-folio-fade 1.25s ease 0.22s both" }}
            />

            {/* Da Vinci / Kepler Compass Drafting Tangents & Angle Dividers (30° / 60° / 90° / 120° / 150°) */}
            <g style={{ animation: "canto-folio-fade 1.3s ease 0.25s both" }}>
              {RIGHT_DRAFTING_ANGLES.map((angle) => (
                <line
                  key={angle}
                  x1="720"
                  y1="392"
                  x2="720"
                  y2="108"
                  transform={`rotate(${angle} 720 392)`}
                  stroke={
                    angle === 60 || angle === 90
                      ? "rgba(217, 119, 87, 0.22)"
                      : "rgba(25, 23, 21, 0.08)"
                  }
                  strokeWidth={angle === 60 || angle === 90 ? "0.8" : "0.6"}
                  strokeDasharray={angle === 90 ? undefined : "3 5"}
                />
              ))}

              {/* Right-side Golden Ratio Architectural Construction Box & Tangent Line */}
              <line
                x1="972"
                y1="140"
                x2="972"
                y2="644"
                stroke="rgba(25, 23, 21, 0.11)"
                strokeWidth="0.7"
                strokeDasharray="3 5"
              />
              <line
                x1="720"
                y1="140"
                x2="1056"
                y2="140"
                stroke="rgba(25, 23, 21, 0.09)"
                strokeWidth="0.65"
                strokeDasharray="2 5"
              />

              {/* Angle measurement arc (∠ 60°) */}
              <path
                d="M 720 264 A 128 128 0 0 1 830.8 328"
                stroke="rgba(217, 119, 87, 0.34)"
                strokeWidth="0.85"
              />

              {/* Precision Compass Crosshair (+) at outer orbital tangent intersection (972, 392) */}
              <line
                x1="964"
                y1="392"
                x2="980"
                y2="392"
                stroke="rgba(25, 23, 21, 0.32)"
                strokeWidth="0.8"
              />
              <line
                x1="972"
                y1="384"
                x2="972"
                y2="400"
                stroke="rgba(25, 23, 21, 0.32)"
                strokeWidth="0.8"
              />
              <circle
                cx="972"
                cy="392"
                r="4.5"
                stroke="rgba(217, 119, 87, 0.5)"
                strokeWidth="0.75"
              />

              {/* Golden-Section Leader Callout Line pointing to upper orbital intersection */}
              <polyline
                points="846,174 912,118 1054,118"
                stroke="rgba(25, 23, 21, 0.22)"
                strokeWidth="0.75"
              />
              <circle cx="846" cy="174" r="2.6" fill="#D97757" stroke="none" />
              <text
                x="920"
                y="110"
                fill="rgba(25, 23, 21, 0.44)"
                fontSize="10"
                fontFamily="JetBrains Mono, Consolas, monospace"
                letterSpacing="2.2"
              >
                R · Φ 1.618
              </text>

              {/* Lower Tangent Callout */}
              <polyline
                points="972,392 1038,358 1172,358"
                stroke="rgba(217, 119, 87, 0.32)"
                strokeWidth="0.75"
              />
              <text
                x="1046"
                y="350"
                fill="rgba(217, 119, 87, 0.72)"
                fontSize="9.5"
                fontFamily="JetBrains Mono, Consolas, monospace"
                letterSpacing="2.2"
              >
                SECTIO AUREA
              </text>
              <text
                x="788"
                y="272"
                fill="rgba(25, 23, 21, 0.36)"
                fontSize="9.5"
                fontFamily="JetBrains Mono, Consolas, monospace"
                letterSpacing="1.6"
              >
                ∠ 60°
              </text>
            </g>
          </g>

          {/* Right Half Counter-Rotating Astrolabe Degree Rim (pure geometry, no petals) */}
          <g
            fill="none"
            style={{
              transformOrigin: "720px 392px",
              animation: "canto-ring-ccw 3.1s cubic-bezier(0.22, 1, 0.36, 1) 0.14s both",
            }}
          >
            <circle
              cx="720"
              cy="392"
              r="268"
              stroke="rgba(25, 23, 21, 0.11)"
              strokeWidth="0.85"
              strokeDasharray="2 7"
            />
            <circle
              cx="720"
              cy="392"
              r="252"
              stroke="rgba(217, 119, 87, 0.24)"
              strokeWidth="0.8"
              strokeDasharray="6 4"
            />
            <circle
              cx="720"
              cy="392"
              r="204"
              stroke="rgba(25, 23, 21, 0.11)"
              strokeWidth="0.7"
              strokeDasharray="2 5"
            />
            <ellipse
              cx="720"
              cy="392"
              rx="252"
              ry="92"
              transform="rotate(24 720 392)"
              stroke="rgba(217, 119, 87, 0.19)"
              strokeWidth="0.8"
            />
            {DEGREE_TICKS_24.map((angle) => (
              <line
                key={angle}
                x1="720"
                y1={angle % 30 === 0 ? "124" : "132"}
                x2="720"
                y2="140"
                transform={`rotate(${angle} 720 392)`}
                stroke={angle % 30 === 0 ? "rgba(217, 119, 87, 0.42)" : "rgba(25, 23, 21, 0.16)"}
                strokeWidth={angle % 30 === 0 ? "0.95" : "0.6"}
              />
            ))}
          </g>
        </g>

        {/* Apex Gothic Quatrefoil Window (straddling the meridian — half solid, half dashed) */}
        <g fill="none" style={{ animation: "canto-folio-fade 1.0s ease 0.32s both" }}>
          <circle cx="720" cy="144" r="24" stroke="rgba(217, 119, 87, 0.3)" strokeWidth="0.85" />
          <circle cx="709" cy="144" r="9.5" stroke="rgba(25, 23, 21, 0.16)" strokeWidth="0.7" />
          <circle
            cx="731"
            cy="144"
            r="9.5"
            stroke="rgba(25, 23, 21, 0.13)"
            strokeWidth="0.65"
            strokeDasharray="2 2"
          />
          <path
            d="M 720 137 L 722.5 144 L 720 151 L 717.5 144 Z"
            fill="rgba(217, 119, 87, 0.56)"
            stroke="none"
          />
        </g>

        {/* ==================== BOTTOM: PYTHAGOREAN MONOCHORD HARMONIC RATIO RULER ==================== */}
        <g fill="none">
          {/* Taut horizontal Monochord String (x = 220..1220, L = 1000) */}
          <line
            x1="220"
            y1="788"
            x2="1220"
            y2="788"
            pathLength={100}
            stroke="rgba(25, 23, 21, 0.26)"
            strokeWidth="1.0"
            strokeDasharray="102"
            style={{
              animation: "canto-folio-draw 1.15s cubic-bezier(0.22, 1, 0.36, 1) 0.32s both",
            }}
          />

          {/* Subtle Harmonia Mundi Overtones: Classical Semicircular Standing-Wave Ratio Arcs */}
          {/* 1:2 Octave (220 -> 720) */}
          <path
            d="M 220 788 A 250 42 0 0 1 720 788"
            pathLength={100}
            stroke="rgba(217, 119, 87, 0.32)"
            strokeWidth="0.85"
            strokeDasharray="102"
            style={{
              animation: "canto-folio-draw 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.5s both",
            }}
          />
          {/* 2:3 Perfect Fifth (720 -> 887) */}
          <path
            d="M 720 788 A 83.5 24 0 0 1 887 788"
            pathLength={100}
            stroke="rgba(25, 23, 21, 0.18)"
            strokeWidth="0.8"
            strokeDasharray="102"
            style={{
              animation: "canto-folio-draw 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.64s both",
            }}
          />
          {/* 3:4 Perfect Fourth (887 -> 970) */}
          <path
            d="M 887 788 A 41.5 16 0 0 1 970 788"
            pathLength={100}
            stroke="rgba(217, 119, 87, 0.3)"
            strokeWidth="0.8"
            strokeDasharray="102"
            style={{
              animation: "canto-folio-draw 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.74s both",
            }}
          />
          {/* Remaining Interval (970 -> 1220) */}
          <path
            d="M 970 788 A 125 28 0 0 1 1220 788"
            pathLength={100}
            stroke="rgba(25, 23, 21, 0.13)"
            strokeWidth="0.7"
            strokeDasharray="102"
            style={{
              animation: "canto-folio-draw 0.95s cubic-bezier(0.22, 1, 0.36, 1) 0.8s both",
            }}
          />

          {/* Bridge Pins, Diamond Harmonic Nodes & Ratio Labels */}
          {MONOCHORD_NODES.map((node) => (
            <g
              key={node.id}
              style={{
                animation: `canto-folio-fade 0.55s ease ${node.delay}s both`,
              }}
            >
              <line
                x1={node.x}
                y1="779"
                x2={node.x}
                y2="797"
                stroke={
                  node.id === "octave" ? "rgba(217, 119, 87, 0.65)" : "rgba(25, 23, 21, 0.32)"
                }
                strokeWidth={node.id === "octave" ? "1.1" : "0.85"}
              />
              <path
                d={`M ${node.x} 784.4 L ${node.x + 3.2} 788 L ${node.x} 791.6 L ${node.x - 3.2} 788 Z`}
                fill={node.id === "origin" || node.id === "unison" ? "#191715" : "#D97757"}
                stroke="none"
              />
              <text
                x={node.x}
                y="813"
                textAnchor="middle"
                fill={node.id === "octave" ? "rgba(217, 119, 87, 0.85)" : "rgba(25, 23, 21, 0.45)"}
                fontSize="10"
                fontFamily="JetBrains Mono, Consolas, monospace"
                letterSpacing="1.5"
              >
                {node.label}
              </text>
            </g>
          ))}
        </g>
      </svg>

      {/* Corner Archival Folio Marginalia (Latin Philosophy & Pythagorean Ratios) */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-12 left-14 hidden font-mono text-[10px] tracking-[0.26em] text-[#191715]/45 uppercase sm:block"
        style={{ animation: "canto-folio-fade 0.85s ease 0.32s both" }}
      >
        CANTUS I · SACRUM
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-12 right-14 hidden font-mono text-[10px] tracking-[0.26em] text-[#191715]/45 uppercase sm:block"
        style={{ animation: "canto-folio-fade 0.85s ease 0.32s both" }}
      >
        HARMONIA MUNDI
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-11 left-14 hidden font-mono text-[10px] tracking-[0.24em] text-[#191715]/40 uppercase sm:block"
        style={{ animation: "canto-folio-fade 0.85s ease 0.48s both" }}
      >
        RATIO · Φ 1.618
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-14 bottom-11 hidden font-mono text-[10px] tracking-[0.24em] text-[#191715]/40 uppercase sm:block"
        style={{ animation: "canto-folio-fade 0.85s ease 0.48s both" }}
      >
        MONOCHORD · 2:3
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
              {/* Soft feathered radial ink-bloom mask */}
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
              animation: "canto-wing-spread 0.62s cubic-bezier(0.22, 1, 0.36, 1) 1.5s both",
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
              animation: "canto-wing-spread 0.62s cubic-bezier(0.22, 1, 0.36, 1) 1.5s both",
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
        className="pointer-events-none absolute bottom-4 text-[10px] tracking-[0.18em] text-[#191715]"
        style={{
          animation: "canto-subtle-fade 0.55s ease 1.05s both",
        }}
      >
        点击任意处或按 ESC 跳过
      </span>
    </div>
  );
}

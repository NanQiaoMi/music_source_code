"use client";

import React, { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  CANTO_CONSTRUCTION_CIRCLES,
  CANTO_CRESCENT_GEOMETRY,
  CANTO_GOLDEN_SPAN,
  CANTO_NODE_CONSTRUCTION,
  CANTO_PRECISION_CALLOUTS,
  CANTO_SPEAR_ANATOMY,
  CANTO_STAGE_VIEWBOX,
  CANTO_STAR_NODE_PATHS,
  CANTO_TAPERED_ORBIT_PATHS,
  CANTO_WEST_SPEAR_BEZIER,
} from "./cantoEmblemGeometry";
import {
  CANTO_CRESCENT_PATH,
  CANTO_EMBLEM_CENTER,
  CANTO_ORBIT_ARCS,
  CANTO_SPEARS,
} from "./cantoEmblemPaths";

export const CANTO_SPLASH_TIMING = {
  /** Full unhurried four-act geometric deconstruction & lockup sequence before exit begins (ms) */
  fullSequenceMs: 4650,
  /** Calm static duration when prefers-reduced-motion is active (ms) */
  reducedSequenceMs: 1400,
  /** Serene cross-dissolve & subtle lift exit duration (ms) */
  exitDurationMs: 800,
} as const;

type SplashPhase = "playing" | "exiting" | "done";

const WORDMARK_LETTERS = ["C", "a", "n", "t", "o"] as const;

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onStoreChange: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
  if (typeof mediaQuery.addEventListener === "function") {
    mediaQuery.addEventListener("change", onStoreChange);
    return () => mediaQuery.removeEventListener("change", onStoreChange);
  }
  if (typeof mediaQuery.addListener === "function") {
    mediaQuery.addListener(onStoreChange);
    return () => mediaQuery.removeListener(onStoreChange);
  }
  return () => {};
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

const SPLASH_KEYFRAMES = `
@keyframes canto-stroke-draw {
  0% { stroke-dashoffset: 102; opacity: 0; }
  12% { opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 1; }
}
@keyframes canto-fade-in {
  0% { opacity: 0; }
  100% { opacity: 1; }
}
@keyframes canto-draft-exhale {
  0% { opacity: 1; }
  100% { opacity: 0.085; }
}
@keyframes canto-temp-exhale {
  0% { opacity: 1; }
  100% { opacity: 0; }
}
@keyframes canto-orbit-lock {
  0% { stroke-dashoffset: 102; opacity: 0.1; }
  18% { opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 1; }
}
@keyframes canto-ink-bloom {
  0% { transform: scale(0.01); opacity: 0.25; }
  22% { opacity: 1; }
  100% { transform: scale(1.56); opacity: 1; }
}
@keyframes canto-node-lock {
  0% { opacity: 0; transform: scale(0.38) rotate(22deg); }
  100% { opacity: 1; transform: scale(1) rotate(0deg); }
}
@keyframes canto-acoustic-echo {
  0% { opacity: 0; transform: scale(1); }
  22% { opacity: 0.34; }
  100% { opacity: 0; transform: scale(1.38); }
}
@keyframes canto-type-guide {
  0% { opacity: 0; transform: scaleX(0); }
  28% { opacity: 0.72; transform: scaleX(1); }
  68% { opacity: 0.45; transform: scaleX(1); }
  100% { opacity: 0; transform: scaleX(1); }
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
  0% { transform: translateY(104%); opacity: 0; }
  100% { transform: translateY(0%); opacity: 1; }
}
@keyframes canto-hint-fade {
  0% { opacity: 0; }
  100% { opacity: 0.42; }
}
.canto-fill-center {
  transform-box: fill-box;
  transform-origin: center;
}
`;

export function CantoSplashScreen() {
  const [phase, setPhase] = useState<SplashPhase>("playing");
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );

  const beginExit = useCallback(() => {
    setPhase((prev) => (prev === "playing" ? "exiting" : prev));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const isDesktopLyrics =
      new URLSearchParams(window.location.search).get("desktop-lyrics") === "true";

    const sequenceDuration = isDesktopLyrics
      ? 0
      : reducedMotion
        ? CANTO_SPLASH_TIMING.reducedSequenceMs
        : CANTO_SPLASH_TIMING.fullSequenceMs;

    const timer = window.setTimeout(() => {
      if (isDesktopLyrics) {
        setPhase("done");
      } else {
        beginExit();
      }
    }, sequenceDuration);

    return () => window.clearTimeout(timer);
  }, [beginExit, reducedMotion]);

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
  const anim = (declaration: string): React.CSSProperties | undefined =>
    reducedMotion ? undefined : { animation: declaration };

  const westBezier = CANTO_WEST_SPEAR_BEZIER;
  const cx = CANTO_EMBLEM_CENTER.x;
  const cy = CANTO_EMBLEM_CENTER.y;

  return (
    <div
      data-testid="canto-splash-screen"
      data-phase={phase}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      role="dialog"
      aria-label="Canto 开屏仪式"
      aria-modal="true"
      onClick={beginExit}
      className={`fixed inset-0 z-[100000] flex flex-col items-center justify-center overflow-hidden select-none ${
        isExiting ? "pointer-events-none" : "cursor-pointer"
      }`}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100000,
        backgroundColor: "#F5F1E8",
        opacity: isExiting ? 0 : 1,
        transform: isExiting && !reducedMotion ? "scale(1.018)" : "scale(1)",
        transition: `opacity ${CANTO_SPLASH_TIMING.exitDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${CANTO_SPLASH_TIMING.exitDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
      }}
    >
      <style>{SPLASH_KEYFRAMES}</style>

      {/* Surface: Warm Alabaster Specimen Paper + Tactile Cotton Fiber Grain */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 76% 68% at 50% 44%, rgba(255, 253, 249, 0.9) 0%, rgba(245, 241, 232, 0.45) 58%, rgba(232, 224, 209, 0.64) 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.042] mix-blend-multiply"
        style={{
          backgroundImage: "url(/noise.svg)",
          backgroundRepeat: "repeat",
        }}
      />

      {/* Swiss Specimen Corner Registration Marks (whisper-thin archival crop ticks) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-5 sm:inset-8"
        style={anim("canto-fade-in 0.65s ease 0.08s both")}
      >
        <span className="absolute top-0 left-0 h-3.5 w-3.5 border-t border-l border-[#191715]/18" />
        <span className="absolute top-0 right-0 h-3.5 w-3.5 border-t border-r border-[#191715]/18" />
        <span className="absolute bottom-0 left-0 h-3.5 w-3.5 border-b border-l border-[#191715]/18" />
        <span className="absolute right-0 bottom-0 h-3.5 w-3.5 border-r border-b border-[#191715]/18" />
      </div>

      {/* Main Centered Brand Specimen Stage */}
      <div
        className="relative z-10 flex w-full flex-col items-center px-4"
        style={{
          opacity: isExiting ? 0 : 1,
          transform: isExiting && !reducedMotion ? "translateY(-6px)" : "translateY(0px)",
          transition:
            "opacity 420ms cubic-bezier(0.22, 1, 0.36, 1), transform 520ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {/* Unified Single-Coordinate Precision Drafting & Emblem Stage */}
        <div
          className="relative w-full"
          style={{
            maxWidth: "min(88vw, 520px, 72vh)",
            aspectRatio: `${CANTO_STAGE_VIEWBOX.width} / ${CANTO_STAGE_VIEWBOX.height}`,
          }}
        >
          <svg
            data-testid="canto-construction-svg"
            viewBox={CANTO_STAGE_VIEWBOX.value}
            className="h-full w-full overflow-visible"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="cantoInkBloomGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="white" stopOpacity="1" />
                <stop offset="68%" stopColor="white" stopOpacity="1" />
                <stop offset="100%" stopColor="white" stopOpacity="0" />
              </radialGradient>
              <mask id="cantoInkBloomMask">
                <circle
                  cx={cx}
                  cy={cy}
                  r="64"
                  fill="url(#cantoInkBloomGrad)"
                  className="canto-fill-center"
                  style={anim("canto-ink-bloom 0.92s cubic-bezier(0.22, 1, 0.36, 1) 2.42s both")}
                />
              </mask>
              <mask id="cantoOuterOrbitRevealMask">
                <g fill="none" stroke="white" strokeWidth="4.2" strokeLinecap="round">
                  <path
                    d={CANTO_ORBIT_ARCS.outerUp}
                    pathLength={100}
                    strokeDasharray="102"
                    style={anim("canto-orbit-lock 0.8s cubic-bezier(0.22, 1, 0.36, 1) 2.15s both")}
                  />
                  <path
                    d={CANTO_ORBIT_ARCS.outerDown}
                    pathLength={100}
                    strokeDasharray="102"
                    style={anim("canto-orbit-lock 0.8s cubic-bezier(0.22, 1, 0.36, 1) 2.15s both")}
                  />
                </g>
              </mask>
              <mask id="cantoInnerOrbitRevealMask">
                <g fill="none" stroke="white" strokeWidth="3.2" strokeLinecap="round">
                  <path
                    d={CANTO_ORBIT_ARCS.innerUp}
                    pathLength={100}
                    strokeDasharray="102"
                    style={anim("canto-orbit-lock 0.72s cubic-bezier(0.22, 1, 0.36, 1) 2.28s both")}
                  />
                  <path
                    d={CANTO_ORBIT_ARCS.innerDown}
                    pathLength={100}
                    strokeDasharray="102"
                    style={anim("canto-orbit-lock 0.72s cubic-bezier(0.22, 1, 0.36, 1) 2.28s both")}
                  />
                </g>
              </mask>
            </defs>

            {/* ACT I: TRUE CONCENTRIC CONSTRUCTION & GEOMETRIC DATUM
                Exhales gracefully to a 0.085 archival blind-letterpress ghost once solid ink locks */}
            <g
              data-testid="canto-draft-layer"
              fill="none"
              style={
                reducedMotion
                  ? { opacity: 0.085 }
                  : {
                      animation:
                        "canto-draft-exhale 0.72s cubic-bezier(0.22, 1, 0.36, 1) 2.82s forwards",
                    }
              }
            >
              {/* Primary Orthogonal Datum Axes centered strictly on O(56, 50) */}
              <g stroke="rgba(25, 23, 21, 0.22)" strokeWidth="0.22">
                <path
                  d={`M -10.00 ${cy.toFixed(2)} L 148.00 ${cy.toFixed(2)}`}
                  pathLength={100}
                  strokeDasharray="102"
                  style={anim("canto-stroke-draw 0.78s cubic-bezier(0.22, 1, 0.36, 1) 0.04s both")}
                />
                <path
                  d={`M ${cx.toFixed(2)} -8.00 L ${cx.toFixed(2)} 108.00`}
                  pathLength={100}
                  strokeDasharray="102"
                  style={anim("canto-stroke-draw 0.78s cubic-bezier(0.22, 1, 0.36, 1) 0.08s both")}
                />
              </g>

              {/* Focal Pole Reticle O(56, 50) */}
              <g
                stroke="rgba(217, 119, 87, 0.7)"
                strokeWidth="0.26"
                style={anim("canto-fade-in 0.48s ease 0.14s both")}
              >
                <circle cx={cx} cy={cy} r="1.45" />
                <line x1={cx - 2.8} y1={cy} x2={cx + 2.8} y2={cy} />
                <line x1={cx} y1={cy - 2.8} x2={cx} y2={cy + 2.8} />
              </g>

              {/* 3 True Concentric Compass Circles: R16.8 -> R27.2 (φ) -> R33.0 */}
              <g strokeLinecap="round">
                {/* R1 = 16.80 Inner Sanctuary Circle */}
                <path
                  d={CANTO_CONSTRUCTION_CIRCLES.innerSanctuary.upper}
                  pathLength={100}
                  stroke="rgba(217, 119, 87, 0.52)"
                  strokeWidth="0.26"
                  strokeDasharray="102"
                  style={anim("canto-stroke-draw 0.78s cubic-bezier(0.22, 1, 0.36, 1) 0.18s both")}
                />
                <path
                  d={CANTO_CONSTRUCTION_CIRCLES.innerSanctuary.lower}
                  pathLength={100}
                  stroke="rgba(217, 119, 87, 0.52)"
                  strokeWidth="0.26"
                  strokeDasharray="102"
                  style={anim("canto-stroke-draw 0.78s cubic-bezier(0.22, 1, 0.36, 1) 0.18s both")}
                />

                {/* R2 = 27.20 Golden-Ratio Inner Orbit Circle */}
                <path
                  d={CANTO_CONSTRUCTION_CIRCLES.innerOrbit.upper}
                  pathLength={100}
                  stroke="rgba(217, 119, 87, 0.36)"
                  strokeWidth="0.22"
                  strokeDasharray="102"
                  style={anim("canto-stroke-draw 0.82s cubic-bezier(0.22, 1, 0.36, 1) 0.32s both")}
                />
                <path
                  d={CANTO_CONSTRUCTION_CIRCLES.innerOrbit.lower}
                  pathLength={100}
                  stroke="rgba(217, 119, 87, 0.36)"
                  strokeWidth="0.22"
                  strokeDasharray="102"
                  style={anim("canto-stroke-draw 0.82s cubic-bezier(0.22, 1, 0.36, 1) 0.32s both")}
                />

                {/* R3 = 33.00 Outer Astrolabe Orbit Circle */}
                <path
                  d={CANTO_CONSTRUCTION_CIRCLES.outerOrbit.upper}
                  pathLength={100}
                  stroke="rgba(25, 23, 21, 0.28)"
                  strokeWidth="0.24"
                  strokeDasharray="102"
                  style={anim("canto-stroke-draw 0.84s cubic-bezier(0.22, 1, 0.36, 1) 0.46s both")}
                />
                <path
                  d={CANTO_CONSTRUCTION_CIRCLES.outerOrbit.lower}
                  pathLength={100}
                  stroke="rgba(25, 23, 21, 0.28)"
                  strokeWidth="0.24"
                  strokeDasharray="102"
                  style={anim("canto-stroke-draw 0.84s cubic-bezier(0.22, 1, 0.36, 1) 0.46s both")}
                />
              </g>

              {/* Western Hemisphere Envelope Arc (R47.5 touching exact N/S tips) & Vernier Protractor Arc (R54.0) */}
              <path
                d={CANTO_CONSTRUCTION_CIRCLES.cardinalEnvelopeWest}
                pathLength={100}
                stroke="rgba(25, 23, 21, 0.14)"
                strokeWidth="0.18"
                strokeDasharray="102"
                style={anim("canto-stroke-draw 0.76s cubic-bezier(0.22, 1, 0.36, 1) 0.56s both")}
              />
              <path
                d={CANTO_CONSTRUCTION_CIRCLES.vernierDialWest}
                pathLength={100}
                stroke="rgba(25, 23, 21, 0.24)"
                strokeWidth="0.22"
                strokeDasharray="102"
                style={anim("canto-stroke-draw 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.64s both")}
              />

              {/* 9 Exact Radial Spear Axes & Vernier Protractor Degree Ticks */}
              <g style={anim("canto-fade-in 0.56s ease 0.72s both")}>
                {CANTO_SPEAR_ANATOMY.map((spear) => {
                  const isCardinal = spear.tier === "cardinal";
                  const isDiagonal = spear.tier === "diagonal";
                  return (
                    <g key={`axis-${spear.id}`}>
                      {!isCardinal && (
                        <line
                          x1={spear.rayStart.x}
                          y1={spear.rayStart.y}
                          x2={spear.rayEnd.x}
                          y2={spear.rayEnd.y}
                          stroke={isDiagonal ? "rgba(25, 23, 21, 0.2)" : "rgba(25, 23, 21, 0.13)"}
                          strokeWidth={isDiagonal ? "0.2" : "0.16"}
                          strokeDasharray={isDiagonal ? undefined : "0.9 1.1"}
                        />
                      )}
                      <line
                        x1={spear.tickInner.x}
                        y1={spear.tickInner.y}
                        x2={spear.tickOuter.x}
                        y2={spear.tickOuter.y}
                        stroke={isCardinal ? "rgba(217, 119, 87, 0.72)" : "rgba(25, 23, 21, 0.36)"}
                        strokeWidth={isCardinal ? "0.34" : "0.22"}
                      />
                      <circle
                        cx={spear.tip.x}
                        cy={spear.tip.y}
                        r={isCardinal ? "0.68" : "0.48"}
                        fill="#F5F1E8"
                        stroke={isCardinal ? "#D97757" : "rgba(25, 23, 21, 0.44)"}
                        strokeWidth="0.22"
                      />
                    </g>
                  );
                })}
              </g>

              {/* Calligraphic Spine Contrast Ticks at West (x = 32.00 outer vs x = 39.20 inner = 7.2u) */}
              <g
                stroke="rgba(25, 23, 21, 0.32)"
                strokeWidth="0.2"
                style={anim("canto-fade-in 0.48s ease 0.82s both")}
              >
                <line
                  x1={CANTO_CRESCENT_GEOMETRY.outerWestX}
                  y1={cy - 3.6}
                  x2={CANTO_CRESCENT_GEOMETRY.outerWestX}
                  y2={cy + 3.6}
                />
                <line
                  x1={CANTO_CRESCENT_GEOMETRY.innerWestX}
                  y1={cy - 3.6}
                  x2={CANTO_CRESCENT_GEOMETRY.innerWestX}
                  y2={cy + 3.6}
                />
              </g>

              {/* Eastern Acoustic Aperture (±42° Cusp Rays & 84° Dimension Arc) + ±54° Star-Node Construction */}
              <g style={anim("canto-fade-in 0.56s ease 0.78s both")}>
                {/* ±42° rays passing strictly through crescent cusps */}
                <line
                  x1={cx}
                  y1={cy}
                  x2={CANTO_CRESCENT_GEOMETRY.upperCuspRayEnd.x}
                  y2={CANTO_CRESCENT_GEOMETRY.upperCuspRayEnd.y}
                  stroke="rgba(25, 23, 21, 0.22)"
                  strokeWidth="0.18"
                  strokeDasharray="0.9 0.9"
                />
                <line
                  x1={cx}
                  y1={cy}
                  x2={CANTO_CRESCENT_GEOMETRY.lowerCuspRayEnd.x}
                  y2={CANTO_CRESCENT_GEOMETRY.lowerCuspRayEnd.y}
                  stroke="rgba(25, 23, 21, 0.22)"
                  strokeWidth="0.18"
                  strokeDasharray="0.9 0.9"
                />
                <circle
                  cx={CANTO_CRESCENT_GEOMETRY.upperCusp.x}
                  cy={CANTO_CRESCENT_GEOMETRY.upperCusp.y}
                  r="0.58"
                  fill="#F5F1E8"
                  stroke="#D97757"
                  strokeWidth="0.24"
                />
                <circle
                  cx={CANTO_CRESCENT_GEOMETRY.lowerCusp.x}
                  cy={CANTO_CRESCENT_GEOMETRY.lowerCusp.y}
                  r="0.58"
                  fill="#F5F1E8"
                  stroke="#D97757"
                  strokeWidth="0.24"
                />

                {/* 84° Aperture Angular Dimension Arc */}
                <path
                  d={CANTO_CRESCENT_GEOMETRY.apertureArcPath}
                  pathLength={100}
                  stroke="rgba(217, 119, 87, 0.65)"
                  strokeWidth="0.28"
                  strokeDasharray="102"
                  style={anim("canto-stroke-draw 0.58s cubic-bezier(0.22, 1, 0.36, 1) 0.88s both")}
                />

                {/* ±54° Twin Diamond Star-Node Construction Rays & Precision Halos */}
                <line
                  x1={CANTO_NODE_CONSTRUCTION.upper.rayStart.x}
                  y1={CANTO_NODE_CONSTRUCTION.upper.rayStart.y}
                  x2={CANTO_NODE_CONSTRUCTION.upper.rayEnd.x}
                  y2={CANTO_NODE_CONSTRUCTION.upper.rayEnd.y}
                  stroke="rgba(25, 23, 21, 0.28)"
                  strokeWidth="0.2"
                />
                <line
                  x1={CANTO_NODE_CONSTRUCTION.lower.rayStart.x}
                  y1={CANTO_NODE_CONSTRUCTION.lower.rayStart.y}
                  x2={CANTO_NODE_CONSTRUCTION.lower.rayEnd.x}
                  y2={CANTO_NODE_CONSTRUCTION.lower.rayEnd.y}
                  stroke="rgba(25, 23, 21, 0.28)"
                  strokeWidth="0.2"
                />
                <circle
                  cx={CANTO_NODE_CONSTRUCTION.upper.center.x}
                  cy={CANTO_NODE_CONSTRUCTION.upper.center.y}
                  r={CANTO_NODE_CONSTRUCTION.upper.haloRadius}
                  stroke="rgba(217, 119, 87, 0.48)"
                  strokeWidth="0.2"
                  strokeDasharray="0.9 0.9"
                />
                <circle
                  cx={CANTO_NODE_CONSTRUCTION.lower.center.x}
                  cy={CANTO_NODE_CONSTRUCTION.lower.center.y}
                  r={CANTO_NODE_CONSTRUCTION.lower.haloRadius}
                  stroke="rgba(25, 23, 21, 0.24)"
                  strokeWidth="0.18"
                  strokeDasharray="0.9 0.9"
                />

                {/* Real Golden-Ratio Radial Span along +72° (R16.8 -> R27.2 = φ) */}
                <line
                  x1={CANTO_GOLDEN_SPAN.innerPoint.x}
                  y1={CANTO_GOLDEN_SPAN.innerPoint.y}
                  x2={CANTO_GOLDEN_SPAN.outerPoint.x}
                  y2={CANTO_GOLDEN_SPAN.outerPoint.y}
                  stroke="#D97757"
                  strokeWidth="0.38"
                />
                <path d={CANTO_GOLDEN_SPAN.innerTickPath} stroke="#D97757" strokeWidth="0.3" />
                <path d={CANTO_GOLDEN_SPAN.outerTickPath} stroke="#D97757" strokeWidth="0.3" />
              </g>
            </g>

            {/* ACT II: AUTHENTIC VECTOR WIREFRAME & WEST SPEAR QUADRATIC BEZIER ANATOMY
                Dissolves completely to 0 once solid terracotta pigment locks into place */}
            {!reducedMotion && (
              <g
                data-testid="canto-wireframe-layer"
                fill="none"
                style={{
                  animation:
                    "canto-temp-exhale 0.56s cubic-bezier(0.22, 1, 0.36, 1) 2.72s forwards",
                }}
              >
                {/* Sculpted Calligraphic C Crescent Blueprint Contour */}
                <path
                  d={CANTO_CRESCENT_PATH}
                  pathLength={100}
                  stroke="#D97757"
                  strokeWidth="0.46"
                  strokeDasharray="102"
                  style={{
                    animation: "canto-stroke-draw 0.82s cubic-bezier(0.22, 1, 0.36, 1) 0.85s both",
                  }}
                />

                {/* 9 Concave Spears Wireframe Outlines staggered strictly by geometric tier */}
                {CANTO_SPEARS.map((spear) => {
                  const delay = (0.98 + spear.delayOrder * 0.075).toFixed(3);
                  return (
                    <path
                      key={`wire-${spear.id}`}
                      d={spear.d}
                      pathLength={100}
                      stroke={
                        spear.tier === "needle"
                          ? "rgba(217, 119, 87, 0.62)"
                          : "rgba(217, 119, 87, 0.84)"
                      }
                      strokeWidth={spear.tier === "cardinal" ? "0.36" : "0.28"}
                      strokeDasharray="102"
                      style={{
                        animation: `canto-stroke-draw 0.62s cubic-bezier(0.22, 1, 0.36, 1) ${delay}s both`,
                      }}
                    />
                  );
                })}

                {/* Authentic Quadratic Bezier Control Polygon & Handles on West Cardinal Spear */}
                <g style={{ animation: "canto-fade-in 0.46s ease 1.18s both" }}>
                  <polyline
                    points={`${westBezier.anchor1.x},${westBezier.anchor1.y} ${westBezier.control1.x},${westBezier.control1.y} ${westBezier.tip.x},${westBezier.tip.y}`}
                    stroke="rgba(217, 119, 87, 0.78)"
                    strokeWidth="0.24"
                    strokeDasharray="0.8 0.65"
                  />
                  <polyline
                    points={`${westBezier.anchor2.x},${westBezier.anchor2.y} ${westBezier.control2.x},${westBezier.control2.y} ${westBezier.tip.x},${westBezier.tip.y}`}
                    stroke="rgba(217, 119, 87, 0.78)"
                    strokeWidth="0.24"
                    strokeDasharray="0.8 0.65"
                  />
                  {/* Precision Circular Vector Anchor Points */}
                  {[westBezier.anchor1, westBezier.anchor2, westBezier.tip].map((pt, idx) => (
                    <circle
                      key={`anchor-${idx}`}
                      cx={pt.x}
                      cy={pt.y}
                      r="0.68"
                      fill="#F5F1E8"
                      stroke="#191715"
                      strokeWidth="0.22"
                    />
                  ))}
                  {/* Circular Quadratic Bezier Control Handles */}
                  {[westBezier.control1, westBezier.control2].map((pt, idx) => (
                    <circle
                      key={`ctrl-${idx}`}
                      cx={pt.x}
                      cy={pt.y}
                      r="0.72"
                      fill="#D97757"
                      stroke="#F5F1E8"
                      strokeWidth="0.2"
                    />
                  ))}
                </g>

                {/* Sculpted 4-Pointed Concave Star-Node Wireframes */}
                {CANTO_STAR_NODE_PATHS.map((star) => (
                  <path
                    key={`wire-star-${star.id}`}
                    d={star.d}
                    pathLength={100}
                    stroke="rgba(217, 119, 87, 0.72)"
                    strokeWidth="0.26"
                    strokeDasharray="102"
                    style={{
                      animation:
                        "canto-stroke-draw 0.45s cubic-bezier(0.22, 1, 0.36, 1) 1.32s both",
                    }}
                  />
                ))}
              </g>
            )}

            {/* ACT IIb: 4 MATHEMATICALLY GROUNDED SWISS-GRID CALLOUTS
                Fade smoothly to 0 as the final brand lockup claims full focus */}
            {!reducedMotion && (
              <g
                data-testid="canto-annotations-layer"
                fill="none"
                style={{
                  animation:
                    "canto-temp-exhale 0.58s cubic-bezier(0.22, 1, 0.36, 1) 2.82s forwards",
                }}
              >
                {CANTO_PRECISION_CALLOUTS.map((callout) => {
                  const isTerracotta = callout.accent === "terracotta";
                  return (
                    <g
                      key={callout.id}
                      style={{
                        animation: `canto-fade-in 0.46s cubic-bezier(0.22, 1, 0.36, 1) ${callout.delaySec.toFixed(2)}s both`,
                      }}
                    >
                      <polyline
                        points={callout.leaderPoints}
                        stroke={
                          isTerracotta ? "rgba(217, 119, 87, 0.62)" : "rgba(25, 23, 21, 0.34)"
                        }
                        strokeWidth="0.24"
                      />
                      <circle
                        cx={callout.anchor.x}
                        cy={callout.anchor.y}
                        r="0.72"
                        fill={isTerracotta ? "#D97757" : "#191715"}
                      />
                      <text
                        x={callout.textX}
                        y={callout.textY}
                        textAnchor={callout.textAnchor}
                        fill={isTerracotta ? "rgba(196, 94, 62, 0.92)" : "rgba(25, 23, 21, 0.66)"}
                        fontSize="3.85"
                        fontWeight="500"
                        fontFamily='"JetBrains Mono", ui-monospace, Consolas, monospace'
                        letterSpacing="0.36"
                      >
                        {callout.label}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}

            {/* ACT III: CONVERGED SOLID G2-A BRAND EMBLEM (100% EXACT COINCIDENT LOGO.TSX FIDELITY) */}
            <g data-testid="canto-emblem-layer">
              {/* Single Subtle Acoustic Resonance Ring on Emblem Lock */}
              {!reducedMotion && (
                <circle
                  cx={cx}
                  cy={cy}
                  r="33.0"
                  fill="none"
                  stroke="#D97757"
                  strokeWidth="0.35"
                  className="canto-fill-center"
                  style={{
                    animation: "canto-acoustic-echo 1.15s cubic-bezier(0.16, 1, 0.3, 1) 2.88s both",
                  }}
                />
              )}

              {/* Symmetrical Tapered Needle-Tip Astrolabe Orbits (matching app-icon.ico calligraphy) */}
              <g data-testid="canto-tapered-orbits">
                <path
                  data-orbit="outer"
                  d={CANTO_TAPERED_ORBIT_PATHS.outer}
                  fill="#D97757"
                  mask={reducedMotion ? undefined : "url(#cantoOuterOrbitRevealMask)"}
                />
                <path
                  data-orbit="inner"
                  d={CANTO_TAPERED_ORBIT_PATHS.inner}
                  fill="#D97757"
                  opacity="0.88"
                  mask={reducedMotion ? undefined : "url(#cantoInnerOrbitRevealMask)"}
                />
              </g>

              {/* Solid Sacred Terracotta Crescent + All 9 Cathedral Rays (100% #D97757, full opacity) */}
              <g mask={reducedMotion ? undefined : "url(#cantoInkBloomMask)"}>
                <path d={CANTO_CRESCENT_PATH} fill="#D97757" />
                {CANTO_SPEARS.map((spear) => (
                  <path key={spear.id} d={spear.d} fill="#D97757" />
                ))}
              </g>

              {/* Twin Sacred Terracotta Concave 4-Pointed Astrolabe Stars snapping into ±54° on R33.0 */}
              {CANTO_STAR_NODE_PATHS.map((star) => (
                <path
                  key={star.id}
                  data-star-node={star.id}
                  d={star.d}
                  fill="#D97757"
                  className="canto-fill-center"
                  style={anim("canto-node-lock 0.52s cubic-bezier(0.22, 1, 0.36, 1) 2.82s both")}
                />
              ))}
            </g>
          </svg>
        </div>

        {/* ACT IV: EDITORIAL WORDMARK LOCKUP WITH FLEETING TYPOGRAPHIC GUIDES */}
        <div className="relative -mt-2 flex flex-col items-center sm:-mt-1">
          <div className="relative inline-flex items-center justify-center">
            {/* Fleeting Cap-Height & Baseline Drafting Hairlines behind Wordmark */}
            {!reducedMotion && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[-28px] inset-y-0"
              >
                <div
                  className="absolute inset-x-0 top-[19%] h-px origin-center bg-[#D97757]/35"
                  style={{
                    animation: "canto-type-guide 1.05s cubic-bezier(0.22, 1, 0.36, 1) 2.96s both",
                  }}
                />
                <div
                  className="absolute inset-x-0 bottom-[16%] h-px origin-center bg-[#191715]/22"
                  style={{
                    animation: "canto-type-guide 1.05s cubic-bezier(0.22, 1, 0.36, 1) 3.02s both",
                  }}
                />
              </div>
            )}

            <h1
              aria-label="Canto"
              className="flex overflow-hidden px-4 py-1 font-normal tracking-[0.075em] text-[#191715]"
              style={{
                fontFamily: '"Cormorant Garamond", "Cinzel", Georgia, "Times New Roman", serif',
                fontSize: "clamp(2.85rem, 6vw, 4.15rem)",
                lineHeight: 1.04,
              }}
            >
              {WORDMARK_LETTERS.map((char, index) => (
                <span
                  key={char}
                  className="inline-block"
                  style={anim(
                    `canto-letter-rise 0.72s cubic-bezier(0.19, 1, 0.22, 1) ${(3.08 + index * 0.062).toFixed(3)}s both`
                  )}
                >
                  {char}
                </span>
              ))}
            </h1>
          </div>

          {/* Minimalist Terracotta Colophon Divider */}
          <div aria-hidden="true" className="mt-3 flex items-center gap-3">
            <span
              className="h-px w-12 origin-right bg-gradient-to-r from-transparent to-[#D97757]/75"
              style={anim("canto-wing-spread 0.62s cubic-bezier(0.22, 1, 0.36, 1) 3.52s both")}
            />
            <span
              className="h-1.5 w-1.5 rotate-45 bg-[#D97757]"
              style={anim("canto-diamond-pop 0.48s cubic-bezier(0.22, 1, 0.36, 1) 3.46s both")}
            />
            <span
              className="h-px w-12 origin-left bg-gradient-to-l from-transparent to-[#D97757]/75"
              style={anim("canto-wing-spread 0.62s cubic-bezier(0.22, 1, 0.36, 1) 3.52s both")}
            />
          </div>

          {/* Poetic Sub-Caption */}
          <div className="mt-2.5 overflow-hidden px-3">
            <p
              className="text-sm italic tracking-[0.2em] text-[#5E564C] sm:text-[15px]"
              style={{
                fontFamily: '"Cormorant Garamond", Georgia, serif',
                ...anim("canto-tagline-rise 0.68s cubic-bezier(0.19, 1, 0.22, 1) 3.62s both"),
              }}
            >
              Where sound becomes light.
            </p>
          </div>
        </div>
      </div>

      {/* Unobtrusive Skip Hint */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-6 left-0 flex justify-center sm:bottom-8"
      >
        <span
          className="font-sans text-[11px] tracking-[0.18em] text-[#191715]"
          style={
            reducedMotion
              ? { opacity: 0.42 }
              : { animation: "canto-hint-fade 0.65s ease 1.2s both" }
          }
        >
          点击任意处或按 ESC 跳过
        </span>
      </div>
    </div>
  );
}

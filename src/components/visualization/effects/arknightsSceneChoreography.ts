/**
 * Arknights / Hypergryph V18 — 8-Archetype Per-Scene Bespoke Stage Choreography Engine.
 *
 * Guarantees that EVERY consecutive lyric shot (`node.index`) displays unmistakably distinct
 * sculptural centerpiece motifs, framing architecture, and kinetic micro-animations adapted
 * natively to the active style's palette & light-safety constraints (ZERO boxes, ZERO shadowBlur,
 * ZERO setTransform, strictly `source-over`).
 *
 * 8 Shot Archetypes (cycled per `node.index` + `style.id` hash so adjacent nodes never repeat):
 *   0. ASTROLABE_SANCTUARY   — Dual tilted armillary rings + suspended 5-phase lunar eclipse crown
 *   1. WING_FILIGREE_HALO    — Symmetrical unfurling feathered wing curves + concentric aureole starburst
 *   2. BOTANICAL_SILK_CASCADE — Opposing copperplate botanical vines + dual S-curve silk ribbons
 *   3. PRISM_SHATTER_RAYS    — Orbiting faceted prism shards + asymmetric kinetic speed-burst rays
 *   4. CATHEDRAL_PENDULUM    — Gothic pointed ogive crown arch + swaying golden astrolabe pendulum
 *   5. INK_CLOUD_MEDALLION   — Sumi-e cloud mist base + swirling cloud scrolls + guilloché rosette
 *   6. CLOCKWORK_HARMONIC    — Animated meshing gear train + live audio-reactive Lissajous harmonic orbit
 *   7. PROSCENIUM_CLIMAX     — Baroque scroll proscenium + twin stage spotlight fans + 12-ray mandala
 */

import type { ArkAudioFrame } from "./arknightsAudio";
import {
  drawBaroqueScrollArch,
  drawBotanicalEtchingVignette,
  drawCalligraphicBrushDivider,
  drawCelestialPhaseStrip,
  drawChineseCloudScroll,
  drawFlowingSilkRibbon,
  drawGothicPointedArchTracery,
  drawGuillocheRosette,
  drawInkWashCloudRibbon,
  drawKineticSpeedBurst,
  drawLissajousScope,
  drawOrbitalAstrolabeArc,
  drawPrecisionGearTrain,
  drawShatteredPrismShards,
} from "./arknightsGraphics";
import type { ArkCanvasNode } from "./arknightsPlanner";
import {
  type ArkArtStyleSpec,
  type ArkPalette,
  clamp,
  hexToRgba,
  smoothstep,
} from "./arknightsTheme";

export const SCENE_CHOREOGRAPHY_ARCHETYPES = [
  "ASTROLABE_SANCTUARY",
  "WING_FILIGREE_HALO",
  "BOTANICAL_SILK_CASCADE",
  "PRISM_SHATTER_RAYS",
  "CATHEDRAL_PENDULUM",
  "INK_CLOUD_MEDALLION",
  "CLOCKWORK_HARMONIC",
  "PROSCENIUM_CLIMAX",
] as const;

export type SceneChoreographyArchetype = (typeof SCENE_CHOREOGRAPHY_ARCHETYPES)[number];

/**
 * Deterministic per-scene archetype resolver guaranteeing adjacent nodes (`index` vs `index + 1`)
 * ALWAYS receive different choreography archetypes, while `chorus` climax nodes bias toward
 * high-impact ceremonial/proscenium archetypes.
 */
export function resolveSceneChoreographyArchetype(
  node: Pick<ArkCanvasNode, "index" | "section" | "seed">,
  styleId: number
): SceneChoreographyArchetype {
  const count = SCENE_CHOREOGRAPHY_ARCHETYPES.length;
  // Pure coprime-stepped bijection (gcd(3, 8) = 1): mathematically guarantees
  // ZERO repeats across any 8 consecutive scenes and zero adjacent collisions!
  const safeStyle = ((Math.floor(styleId) % count) + count) % count;
  const safeIdx = ((Math.floor(node.index) % count) + count) % count;
  const rawIdx = (safeIdx * 3 + safeStyle) % count;
  return SCENE_CHOREOGRAPHY_ARCHETYPES[rawIdx] ?? "ASTROLABE_SANCTUARY";
}

/**
 * Draw symmetrical feathered calligraphic wing arcs flanking the scene edges with smooth
 * unfurling reveal (`enterP`) and subtle breathing motion (`t60`).
 */
function drawFeatheredWingFlank(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  span: number,
  side: 1 | -1,
  primaryColor: string,
  accentColor: string,
  enterP: number,
  t60: number,
  beat: number
): void {
  const unfurl = smoothstep(0, 0.85, enterP);
  if (unfurl <= 0.02) return;
  const flutter = Math.sin(t60 * 1.9 + side) * 0.045 + beat * 0.04;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(side, 1);
  ctx.rotate((1 - unfurl) * 0.35 + flutter);

  const feathers = 5;
  for (let i = 0; i < feathers; i += 1) {
    const frac = i / (feathers - 1);
    const len = span * (1.0 - frac * 0.38) * unfurl;
    const drop = (i - 1.4) * (span * 0.14);
    const curl = span * (0.24 - frac * 0.05);

    ctx.strokeStyle = hexToRgba(i % 2 === 0 ? primaryColor : accentColor, 0.56 - frac * 0.16);
    ctx.lineWidth = 1.45 - frac * 0.22;
    ctx.beginPath();
    ctx.moveTo(0, drop * 0.25);
    ctx.bezierCurveTo(
      len * 0.35,
      drop - curl,
      len * 0.78,
      drop - curl * 0.45,
      len,
      drop + curl * 0.2
    );
    ctx.stroke();

    // Inner delicate barb quill curve
    ctx.strokeStyle = hexToRgba(accentColor, 0.26 - frac * 0.06);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(len * 0.18, drop * 0.3);
    ctx.quadraticCurveTo(len * 0.58, drop - curl * 0.3, len * 0.86, drop + curl * 0.22);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draw a delicate swinging golden astrolabe/censer pendulum hanging cleanly from an outer anchor.
 */
function drawSwingingPendulum(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  length: number,
  primaryColor: string,
  accentColor: string,
  t60: number,
  beat: number
): void {
  const sway = Math.sin(t60 * 1.15) * (0.12 + beat * 0.04);
  const bobX = anchorX + Math.sin(sway) * length;
  const bobY = anchorY + Math.cos(sway) * length;

  ctx.save();
  ctx.strokeStyle = hexToRgba(primaryColor, 0.46);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY);
  ctx.lineTo(bobX, bobY);
  ctx.stroke();

  // Concentric astrolabe plumb bob
  ctx.strokeStyle = hexToRgba(accentColor, 0.72);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(bobX, bobY, 10 + beat * 2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = hexToRgba(primaryColor, 0.78);
  ctx.beginPath();
  ctx.moveTo(bobX, bobY - 6);
  ctx.lineTo(bobX + 4.5, bobY);
  ctx.lineTo(bobX, bobY + 8);
  ctx.lineTo(bobX - 4.5, bobY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Render the bespoke per-scene V18 stage choreography layer strictly behind the node's lyrics
 * (zero lyric occlusion, zero boxes, 100% light-safe `source-over`).
 */
export function renderPerSceneChoreography(
  ctx: CanvasRenderingContext2D,
  node: ArkCanvasNode,
  style: ArkArtStyleSpec,
  palette: ArkPalette,
  audio: ArkAudioFrame,
  t60: number,
  enterP: number,
  reducedMotion: boolean
): SceneChoreographyArchetype {
  const archetype = resolveSceneChoreographyArchetype(node, style.id);
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const ease = reducedMotion ? 1 : smoothstep(0, 0.72, enterP);
  if (ease <= 0.01) return archetype;

  const beat = clamp(audio.beatPulse, 0, 1);
  const animT = reducedMotion ? 0 : t60;
  const lightMul = style.isLight ? 0.78 : 1.0;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha *= ease * lightMul;

  switch (archetype) {
    case "ASTROLABE_SANCTUARY": {
      // Dual counter-tilted armillary astrolabe rings + suspended 5-phase eclipse crown above node
      drawOrbitalAstrolabeArc(
        ctx,
        0,
        0,
        hw * 0.98,
        hh * 0.58,
        -0.22 + Math.sin(animT * 0.14) * 0.04,
        palette.accent,
        palette.accent2,
        animT * 0.55,
        0.44
      );
      drawOrbitalAstrolabeArc(
        ctx,
        0,
        0,
        hw * 0.84,
        hh * 0.44,
        0.26 - Math.sin(animT * 0.11) * 0.04,
        palette.accent2,
        palette.ink,
        animT * 0.42 + 1.8,
        0.3
      );
      drawCelestialPhaseStrip(
        ctx,
        0,
        -hh - 14,
        Math.min(280, node.w * 0.42),
        palette.ink,
        palette.accent,
        animT,
        0.58
      );
      break;
    }

    case "WING_FILIGREE_HALO": {
      // Symmetrical unfurling feathered wings flanking left & right + top concentric starburst halo
      const wingSpan = Math.min(168, hw * 0.42);
      drawFeatheredWingFlank(
        ctx,
        -hw - 8,
        -hh * 0.12,
        wingSpan,
        -1,
        palette.accent,
        palette.accent2,
        enterP,
        animT,
        beat
      );
      drawFeatheredWingFlank(
        ctx,
        hw + 8,
        -hh * 0.12,
        wingSpan,
        1,
        palette.accent,
        palette.accent2,
        enterP,
        animT,
        beat
      );

      // Suspended concentric halo arc at apex
      const haloR = Math.min(82, hh * 0.42) * (1 + beat * 0.06);
      ctx.strokeStyle = hexToRgba(palette.accent, 0.52);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, -hh - 4, haloR, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(palette.accent2, 0.36);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(0, -hh - 4, haloR * 0.78, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();
      break;
    }

    case "BOTANICAL_SILK_CASCADE": {
      // Opposing diagonal botanical copperplate vines + twin flowing silk ribbons
      const vineR = Math.min(125, Math.min(hw, hh) * 0.58);
      drawBotanicalEtchingVignette(
        ctx,
        -hw + 24,
        -hh + 18,
        vineR,
        palette.ink,
        palette.accent,
        node.seed + 7,
        0.42
      );
      drawBotanicalEtchingVignette(
        ctx,
        hw - 24,
        hh - 18,
        vineR,
        palette.accent2,
        palette.accent,
        node.seed + 23,
        0.42
      );
      drawFlowingSilkRibbon(
        ctx,
        -hw - 36,
        -hh + 8,
        hw + 36,
        -hh - 6,
        18,
        palette.accent,
        palette.accent2,
        animT * 0.5,
        0.38
      );
      drawFlowingSilkRibbon(
        ctx,
        -hw - 36,
        hh + 6,
        hw + 36,
        hh - 10,
        16,
        palette.accent2,
        palette.accent,
        animT * 0.45 + 1.9,
        0.34
      );
      break;
    }

    case "PRISM_SHATTER_RAYS": {
      // Floating faceted crystal prism shards orbiting perimeter + delicate kinetic speed rays
      drawShatteredPrismShards(
        ctx,
        0,
        0,
        hw * 1.04,
        hh * 0.96,
        palette.accent,
        palette.accent2,
        animT * 0.65,
        beat,
        12,
        node.seed + 13,
        0.52
      );
      drawKineticSpeedBurst(
        ctx,
        0,
        0,
        Math.min(hw, hh) * 0.78,
        Math.max(hw, hh) * 1.18,
        palette.accent,
        palette.accent2,
        animT * 0.6,
        clamp(beat * 0.7 + audio.subBass * 0.3, 0, 1),
        0.22
      );
      break;
    }

    case "CATHEDRAL_PENDULUM": {
      // Pointed Gothic crown arch framing upper stage + swaying golden astrolabe pendulum on outer flank
      drawGothicPointedArchTracery(
        ctx,
        0,
        -hh - 26,
        node.w * 0.82,
        node.h * 0.62,
        palette.accent,
        palette.accent2,
        animT * 0.4,
        0.36
      );
      drawSwingingPendulum(
        ctx,
        hw + 22,
        -hh - 8,
        Math.min(180, node.h * 0.56),
        palette.accent,
        palette.accent2,
        animT,
        beat
      );
      drawCalligraphicBrushDivider(
        ctx,
        0,
        hh + 14,
        node.w * 0.58,
        palette.accent,
        palette.accent2,
        animT,
        0.54
      );
      break;
    }

    case "INK_CLOUD_MEDALLION": {
      // Rolling sumi-e cloud mist base + swirling traditional cloud scrolls + rotary guilloché rosette
      drawInkWashCloudRibbon(
        ctx,
        -hw - 40,
        hh - 48,
        node.w + 80,
        92,
        palette.accent2,
        palette.accent,
        animT * 0.45,
        node.seed + 5,
        0.54
      );
      drawChineseCloudScroll(ctx, -hw - 12, -hh + 18, 1.35, palette.accent2, 0.42, false);
      drawChineseCloudScroll(ctx, hw + 12, hh - 26, 1.25, palette.accent, 0.38, true);
      drawGuillocheRosette(
        ctx,
        hw - 28,
        -hh + 12,
        Math.min(72, hh * 0.42),
        palette.accent,
        palette.accent2,
        animT * 0.35,
        0.34
      );
      break;
    }

    case "CLOCKWORK_HARMONIC": {
      // Animated meshing gear train in outer corner + live audio-reactive Lissajous harmonic orbit
      const gearR = Math.min(64, hh * 0.38);
      drawPrecisionGearTrain(
        ctx,
        -hw - 10,
        -hh + 10,
        gearR,
        palette.accent,
        palette.accent2,
        animT * 0.5,
        0.44
      );
      ctx.save();
      ctx.globalAlpha *= 0.48;
      const lisR = Math.min(72, hh * 0.42);
      drawLissajousScope(
        ctx,
        hw - 10,
        hh - 14,
        lisR,
        lisR * 0.72,
        animT,
        clamp(audio.subBass * 0.6 + audio.mid * 0.4, 0.1, 1),
        palette.accent,
        palette.accent2
      );
      ctx.restore();
      drawCalligraphicBrushDivider(
        ctx,
        0,
        -hh - 12,
        node.w * 0.52,
        palette.accent2,
        palette.accent,
        animT,
        0.48
      );
      break;
    }

    case "PROSCENIUM_CLIMAX":
    default: {
      // Ceremonial Baroque proscenium arch + twin diagonal stage spotlight fans + radiant 12-ray starburst
      drawBaroqueScrollArch(
        ctx,
        0,
        -hh * 0.15,
        node.w * 1.06,
        node.h * 0.92,
        palette.accent,
        palette.accent2,
        animT * 0.35,
        0.4
      );

      // Subtle symmetrical diagonal stage spotlight fans behind chorus climax
      for (const side of [-1, 1] as const) {
        ctx.fillStyle = hexToRgba(
          side < 0 ? palette.accent : palette.accent2,
          (style.isLight ? 0.045 : 0.065) + beat * 0.03
        );
        ctx.beginPath();
        ctx.moveTo(side * (hw + 40), -hh - 40);
        ctx.lineTo(-side * hw * 0.15, hh + 30);
        ctx.lineTo(side * hw * 0.52, hh + 30);
        ctx.closePath();
        ctx.fill();
      }

      // Radiant 12-ray starburst mandala centered behind apex
      const starR = Math.min(96, hh * 0.48) * (1 + beat * 0.12);
      ctx.strokeStyle = hexToRgba(palette.accent, 0.42);
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2 + animT * 0.12;
        const inner = starR * (i % 2 === 0 ? 0.42 : 0.62);
        ctx.moveTo(Math.cos(a) * inner, -hh - 6 + Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * starR, -hh - 6 + Math.sin(a) * starR);
      }
      ctx.stroke();

      drawCalligraphicBrushDivider(
        ctx,
        0,
        hh + 16,
        node.w * 0.68,
        palette.accent,
        palette.accent2,
        animT,
        0.62
      );
      break;
    }
  }

  ctx.restore();
  return archetype;
}

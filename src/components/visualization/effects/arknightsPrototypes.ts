/**
 * Arknights / Hypergryph 13 Kinetic Typography Prototypes + Macro LOD (< 0.35 zoom).
 *
 * Legacy Refined Prototypes (P1–P8):
 * 1. PRTS_DOSSIER          — Asymmetric 45° chamfer dossier + 6-swatch calibration + barcode + 12-bar meter
 * 2. SWISS_STAIRCASE       — Staggered giant staircase type + pre-baked 45° halftone + T0 ghost watermark
 * 3. VERTICAL_STELE        — 90° vertical monument inscription + horizontal counter-bar (State A & State B)
 * 4. POLARITY_SLAM         — Inverted monochrome slam block + 45° hazard stripes + <=36ms/1.5s-cooldown flash
 * 5. PORTAL_THROUGH_LETTER — Giant portal glyph + Originium rhombus (effFontPx [260,380] solid->stroke, [380,560] fade)
 * 6. LONE_TRAIL_TELEMETRY  — 38:62 dual-column orbital compass + coordinates + synthWave oscilloscope
 * 7. PRTS_DECODE_STREAM    — 12fps cipher terminal decode + half-beat cursor + 8-bar gauge (style-prefixed)
 * 8. MSR_SYNESTHESIA_WAVE  — 32-band barcode-spectrum isomorphic bars + peak caps + 45° skewed lyric ribbon + ruler
 *
 * Official MV V2 Borderless Colossal Prototypes (P9–P13):
 * 9.  CONSTRUCTIVIST_SLASH   — Borderless 45° constructivist blade + 1.9x hero keyword + snare-driven light beam
 * 10. MONUMENTAL_MASK_REVEAL — Swiss baseline horizontal clip rising giant type + 3-layer hollow echo trails
 * 11. SPLIT_EDITORIAL_SPREAD — 42:58 magazine spread + CORS-safe stylized cover plate / procedural style totem
 * 12. TOPOGRAPHIC_INK_STELE  — Borderless multi-column vertical monument + cinnabar keyword block + 12fps living seal
 * 13. KINETIC_TRACKING_RING  — Elastic letter-spacing tightening giant display + rotating orbital ring + waveform slice
 */

import { renderFlagshipLod, renderFlagshipPrototype } from "./arknightsFlagshipPrototypes";
import { renderPerSceneChoreography } from "./arknightsSceneChoreography";
import {
  drawAnimatedCalloutLeader,
  drawArchivalStampAndTape,
  drawBaroqueScrollArch,
  drawBotanicalEtchingVignette,
  drawCalligraphicBrushDivider,
  drawCelestialPhaseStrip,
  drawChineseCloudScroll,
  drawColorCalibrationStrip,
  drawConstellationEphemeris,
  drawCornerBrackets,
  drawDataMatrix2D,
  drawDendriticSnowCrystal,
  drawDeterministicBarcode,
  drawDiagonalHatchBand,
  drawFlowingSilkRibbon,
  drawGothicRoseTracery,
  drawGuillocheRosette,
  drawHazardStripeBand,
  drawHeraldicKnightCrest,
  drawKineticSpeedBurst,
  drawLissajousScope,
  drawMicroTelemetryCluster,
  drawOrbitalAstrolabeArc,
  drawOrbitalDialWidget,
  drawOrganicDeckleSilhouette,
  drawOriginiumRhombus,
  drawPrayerFlagGarland,
  drawPrecisionGearTrain,
  drawRegistrationCross,
  drawRulerScale,
  drawSculptedCornerFlourish,
  drawSonarSweepOverlay,
  drawStyleOrnamentDivider,
  drawVernierCaliberRail,
  drawWaxSealStamp,
  fillHalftoneBlock,
} from "./arknightsGraphics";
import { extractHeroKeyword } from "./arknightsLyricsEngine";
import type { ArkCanvasNode } from "./arknightsPlanner";
import { drawFactionEmblem } from "./arknightsStyleArtwork";
import {
  ARK_TYPE_SCALE,
  type ArkArtStyleSpec,
  type ArkPalette,
  buildArkFont,
  clamp,
  decodeArkStreamText,
  hash2D,
  hexToRgba,
  isCjkDominant,
  lerp,
  resolveArkArtStyle,
  smoothstep,
} from "./arknightsTheme";
import {
  type ArkPrototypeRenderContext,
  type ArkTextMeasureCache,
  createArkTextMeasureCache,
  drawApertureMediaPlate,
  drawStyleNativeBilingualLockup,
  drawWordUnitKineticLine,
  findUniqueHeroSpan,
  measureCached,
  resolveKineticRevealFraction,
  resolveStyleTypographyParams,
  wrapArkLines,
  wrapArkLinesWithUnits,
} from "./arknightsTypography";
import { segmentLyricFilmGraphemes } from "./lyricFilmComposition";

export {
  type ArkPrototypeRenderContext,
  type ArkTextMeasureCache,
  createArkTextMeasureCache,
  resolveKineticRevealFraction,
};

export const LOD_SIMPLIFY_ZOOM_THRESHOLD = 0.35;
export const POLARITY_FLASH_MAX_SEC = 0.036;
export const POLARITY_FLASH_COOLDOWN_SEC = 1.5;

export interface PortalLetterRenderState {
  fillAlpha: number;
  strokeAlpha: number;
  strokeWidthWorld: number;
  visible: boolean;
}

/**
 * Pure threshold function for `PORTAL_THROUGH_LETTER`:
 * - `effFontPx < 260`: solid fill (fillAlpha = 1, strokeAlpha = 0)
 * - `effFontPx ∈ [260, 380]`: smooth crossfade from solid fill to 2.0u hairline outline
 * - `effFontPx ∈ [380, 560]`: hairline outline smoothly fades to 0 alpha
 * - `effFontPx >= 560`: hidden to prevent oversized rasterization / GPU texture blowout
 */
export function resolvePortalLetterRenderState(effFontPx: number): PortalLetterRenderState {
  if (!Number.isFinite(effFontPx) || effFontPx <= 0) {
    return { fillAlpha: 0, strokeAlpha: 0, strokeWidthWorld: 2.0, visible: false };
  }
  if (effFontPx < 260) {
    return { fillAlpha: 1, strokeAlpha: 0, strokeWidthWorld: 2.0, visible: true };
  }
  if (effFontPx <= 380) {
    const t = smoothstep(260, 380, effFontPx);
    return {
      fillAlpha: 1 - t,
      strokeAlpha: t,
      strokeWidthWorld: 2.0,
      visible: true,
    };
  }
  if (effFontPx < 560) {
    const fade = 1 - smoothstep(380, 560, effFontPx);
    return {
      fillAlpha: 0,
      strokeAlpha: fade,
      strokeWidthWorld: 2.0,
      visible: fade > 0.005,
    };
  }
  return { fillAlpha: 0, strokeAlpha: 0, strokeWidthWorld: 2.0, visible: false };
}

/**
 * Deterministic polarity-inversion flash check enforcing:
 * - flash duration <= 36ms (0.036s)
 * - cooldown >= 1.5s since previous flash node
 */
export function isPolarityFlashActive(
  node: ArkCanvasNode,
  musicTime: number,
  lastFlashTriggerTime: number,
  reducedMotion: boolean
): boolean {
  if (reducedMotion) return false;
  const elapsed = musicTime - node.tStart;
  if (elapsed < 0 || elapsed > POLARITY_FLASH_MAX_SEC) return false;
  if (
    Number.isFinite(lastFlashTriggerTime) &&
    node.tStart - lastFlashTriggerTime < POLARITY_FLASH_COOLDOWN_SEC
  ) {
    return false;
  }
  return true;
}

function resolveStyleSpec(rc: ArkPrototypeRenderContext): ArkArtStyleSpec {
  if (rc.style) return rc.style;
  const base = resolveArkArtStyle(rc.palette.id);
  return { ...base, ...rc.palette };
}

function getHeroWord(node: ArkCanvasNode): string {
  return node.heroKeyword || extractHeroKeyword(node.text) || node.text.slice(0, 4);
}

// ---------------------------------------------------------------------------
// Entry Point (with LOD & Pre-arrival / Pre-lock / Active / Post-departure)
// ---------------------------------------------------------------------------

export function renderArknightsNode(rc: ArkPrototypeRenderContext): void {
  const { ctx, node, lifecycle, palette, camZoom, t60, t12, reducedMotion } = rc;
  const style = resolveStyleSpec(rc);
  const effectiveStepFps = clamp(rc.boilFps ?? 12, 1, 60);

  ctx.save();
  ctx.translate(node.x, node.y);
  if (node.rot !== 0) {
    ctx.rotate(node.rot);
  }

  // Subtle stepped micro-boil jitter on active accents scaled by style.cameraProfile.boilMul
  const stepIdx = Math.floor(t12 * effectiveStepFps);
  const boilMul =
    (style as ArkArtStyleSpec & { cameraProfile?: { boilMul?: number } }).cameraProfile?.boilMul ??
    1;
  const boilScale =
    !reducedMotion && lifecycle.phase === "active" && effectiveStepFps < 58 ? 1.3 * boilMul : 0;
  const boilX = boilScale > 0 ? (hash2D(node.seed, stepIdx) - 0.5) * boilScale : 0;
  const boilY = boilScale > 0 ? (hash2D(node.seed + 53, stepIdx) - 0.5) * boilScale : 0;
  ctx.translate(boilX, boilY);

  // Macro Eagle-Eye LOD when camZoom < 0.35
  if (camZoom < LOD_SIMPLIFY_ZOOM_THRESHOLD) {
    renderNodeLod(rc, style);
    ctx.restore();
    return;
  }

  // Pre-arrival restrained minimal coordinate crosshair (zero cluttered dashed PENDING boxes!)
  if (lifecycle.phase === "pre-arrival") {
    renderDormantBlueprint(rc, style);
    ctx.restore();
    return;
  }

  ctx.globalAlpha = lifecycle.opacity;

  // Pre-lock style-differentiated focus cue [tStart - 0.24s, tStart)
  if (lifecycle.phase === "pre-lock") {
    renderDormantBlueprint(rc, style);
    const snap = 1 - Math.pow(1 - lifecycle.phaseProgress, 3);
    const pad = lerp(48, 6, snap);
    renderStylePreLockCue(ctx, node, style, palette, pad, snap);
    ctx.restore();
    return;
  }

  // V18 Per-Scene 8-Archetype Bespoke Stage Choreography (guarantees every consecutive shot has unique elements!)
  if (lifecycle.phase === "active") {
    const enterP = reducedMotion ? 1 : smoothstep(0, 0.62, Math.max(0, lifecycle.elapsed));
    renderPerSceneChoreography(ctx, node, style, palette, rc.audio, t60, enterP, reducedMotion);

    // V27 Animated draw-in architectural horizon rails unfurling smoothly from center on node arrival (100% light-safe strokes)
    if (!reducedMotion && enterP > 0.02) {
      const growP = 1 - Math.pow(1 - enterP, 3);
      const halfSpan = node.w * 0.44 * growP;
      const topRailY = -node.h * 0.5 - 10;
      const botRailY = node.h * 0.5 + 10;
      const isHighEnergy = node.section === "chorus" || node.section === "bridge";
      const beatGlow = isHighEnergy ? clamp(rc.audio.beatPulse, 0, 1) * 0.28 : 0;
      const railAlpha = (0.24 + (1 - enterP) * 0.34 + beatGlow) * (palette.isLight ? 0.78 : 1);

      ctx.save();
      ctx.strokeStyle = hexToRgba(palette.accent, clamp(railAlpha, 0, 0.78));
      ctx.lineWidth = 1.0 + beatGlow * 1.1;
      ctx.beginPath();
      ctx.moveTo(-halfSpan, topRailY);
      ctx.lineTo(halfSpan, topRailY);
      ctx.moveTo(-halfSpan * 0.72, botRailY);
      ctx.lineTo(halfSpan * 0.72, botRailY);
      ctx.stroke();

      // Trailing diamond tips riding the growing endpoints
      const tipR = (2.2 + (1 - enterP) * 1.8 + beatGlow * 1.4) * smoothstep(0.05, 0.3, enterP);
      if (tipR > 0.4) {
        ctx.fillStyle = hexToRgba(palette.accent, clamp(railAlpha * 1.35, 0, 0.92));
        for (const sx of [-halfSpan, halfSpan]) {
          ctx.beginPath();
          ctx.moveTo(sx, topRailY - tipR);
          ctx.lineTo(sx + tipR, topRailY);
          ctx.lineTo(sx, topRailY + tipR);
          ctx.lineTo(sx - tipR, topRailY);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  // Active & Post-departure full prototype rendering (21 official MV prototypes)
  if (!renderFlagshipPrototype(rc, style)) {
    switch (node.prototype) {
      case "PRTS_DOSSIER":
        renderPrtsDossier(rc, style);
        break;
      case "SWISS_STAIRCASE":
        renderSwissStaircase(rc, style);
        break;
      case "VERTICAL_STELE":
        renderVerticalStele(rc, style);
        break;
      case "POLARITY_SLAM":
        renderPolaritySlam(rc, style);
        break;
      case "PORTAL_THROUGH_LETTER":
        renderPortalThroughLetter(rc, style);
        break;
      case "LONE_TRAIL_TELEMETRY":
        renderLoneTrailTelemetry(rc, style);
        break;
      case "PRTS_DECODE_STREAM":
        renderPrtsDecodeStream(rc, style);
        break;
      case "MSR_SYNESTHESIA_WAVE":
        renderMsrSynesthesiaWave(rc, style);
        break;
      case "CONSTRUCTIVIST_SLASH":
        renderConstructivistSlash(rc, style);
        break;
      case "MONUMENTAL_MASK_REVEAL":
        renderMonumentalMaskReveal(rc, style);
        break;
      case "SPLIT_EDITORIAL_SPREAD":
        renderSplitEditorialSpread(rc, style);
        break;
      case "TOPOGRAPHIC_INK_STELE":
        renderTopographicInkStele(rc, style);
        break;
      case "KINETIC_TRACKING_RING":
        renderKineticTrackingRing(rc, style);
        break;
    }
  }

  // Style-native archival seal once node transitions to post-departure
  if (lifecycle.phase === "post-departure") {
    renderStylePostDepartureSeal(ctx, node, style, palette);
  }

  // Active pulse indicator only on tactical media (`hudMode === "tactical"`)
  if (lifecycle.phase === "active" && style.hudMode === "tactical" && Math.sin(t60 * 10) > -0.2) {
    drawFactionEmblem(ctx, -node.w * 0.5 - 16, -node.h * 0.5 + 8, 6, style);
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Macro LOD (< 0.35 zoom) & Restrained Pre-arrival Coordinate Anchor
// ---------------------------------------------------------------------------

const BORDERLESS_PROTOTYPES = new Set<ArkCanvasNode["prototype"]>([
  "CONSTRUCTIVIST_SLASH",
  "MONUMENTAL_MASK_REVEAL",
  "SPLIT_EDITORIAL_SPREAD",
  "TOPOGRAPHIC_INK_STELE",
  "KINETIC_TRACKING_RING",
  "SWISS_STAIRCASE",
]);

const FLAGSHIP_SET = new Set<string>([
  "PRTS_TACTICAL_VIEWPORT",
  "APOLLO_ORBITAL_PLATE",
  "BABEL_REDACTED_FOLIO",
  "ENDFIELD_CAD_MONOLITH",
  "NOIR_CONTACT_SHEET",
  "YAN_CARTOGRAPHY_SCROLL",
  "LATERANO_ROSE_ALTAR",
  "AEGIR_ABYSSAL_CHART",
  "KJERAG_GLACIER_PLATE",
  "VICTORIA_OPERA_STAGE",
  "SAMI_AURORA_MONOLITH",
  "KAZIMIERZ_ARENA_DECK",
]);

function renderNodeLod(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  if (FLAGSHIP_SET.has(rc.node.prototype)) {
    renderFlagshipLod(rc, style);
    return;
  }
  const { ctx, node, lifecycle, palette } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const isActive = lifecycle.phase === "active";
  const isDone = lifecycle.phase === "post-departure";

  ctx.globalAlpha = isActive ? 0.96 : isDone ? 0.68 : 0.24;

  const primaryCol = isActive
    ? palette.accent
    : isDone
      ? palette.ink
      : hexToRgba(palette.muted, 0.48);
  const secondaryCol = hexToRgba(palette.muted, 0.52);

  // V16 Sculptural organic macro LOD silhouettes (ZERO blocky drawChamferRect or giant fillRect slabs!)
  drawCalligraphicBrushDivider(
    ctx,
    0,
    -14,
    node.w * 0.64,
    primaryCol,
    palette.accent2,
    rc.t60,
    0.88
  );
  drawCalligraphicBrushDivider(ctx, 0, 18, node.w * 0.4, secondaryCol, primaryCol, rc.t60, 0.64);

  if (BORDERLESS_PROTOTYPES.has(node.prototype)) {
    drawFlowingSilkRibbon(
      ctx,
      -hw + 20,
      hh - 26,
      hw - 20,
      hh - 26,
      14,
      primaryCol,
      palette.accent2,
      rc.t60 * 0.4,
      isActive ? 0.55 : 0.28
    );
    drawFactionEmblem(ctx, 0, -hh + 26, 9, style);
    return;
  }

  drawSculptedCornerFlourish(
    ctx,
    -hw + 16,
    -hh + 16,
    30,
    1,
    1,
    style.hudMode === "editorial" ? "gothic-scroll" : "crystalline-facet",
    primaryCol,
    palette.accent2,
    rc.t60,
    isActive ? 0.84 : 0.44
  );
  drawSculptedCornerFlourish(
    ctx,
    hw - 16,
    hh - 16,
    30,
    -1,
    -1,
    style.hudMode === "editorial" ? "gothic-scroll" : "crystalline-facet",
    primaryCol,
    palette.accent2,
    rc.t60,
    isActive ? 0.84 : 0.44
  );
  drawOrbitalAstrolabeArc(
    ctx,
    hw * 0.42,
    0,
    Math.min(hw * 0.28, hh * 0.62),
    Math.min(hw * 0.16, hh * 0.36),
    -0.32,
    primaryCol,
    palette.accent2,
    rc.t60,
    isActive ? 0.62 : 0.34
  );
  drawFactionEmblem(ctx, hw - 48, 0, 12, style);
}

/**
 * Restrained dormant pre-arrival anchor differentiated across the 8 visual media.
 */
function renderDormantBlueprint(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, palette } = rc;
  ctx.save();
  ctx.globalAlpha = 0.24;

  switch (style.frameKind) {
    case "siracusa-noir": {
      ctx.strokeStyle = palette.muted;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(18, 0);
      ctx.stroke();
      break;
    }
    case "apollo-orbital":
    case "aegir-abyssal": {
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.stroke();
      drawFactionEmblem(ctx, 0, 0, 5, style);
      break;
    }
    case "babel-folio": {
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case "yan-cartography": {
      drawFactionEmblem(ctx, 0, 0, 6, style);
      break;
    }
    case "laterano-liturgical": {
      drawOriginiumRhombus(ctx, 0, 0, 10, { stroke: palette.accent, lineWidth: 1.0 });
      break;
    }
    default: {
      drawRegistrationCross(ctx, 0, 0, 14, 4, palette.muted, 1.1);
      ctx.fillStyle = hexToRgba(palette.accent, 0.65);
      ctx.fillRect(-2, -2, 4, 4);
      break;
    }
  }

  ctx.fillStyle = palette.muted;
  ctx.font = buildArkFont("MONO_DATA", 11, 600);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`${style.codePrefix}-${String(node.index + 1).padStart(2, "0")}`, 18, 0);
  ctx.restore();
}

function renderStylePreLockCue(
  ctx: CanvasRenderingContext2D,
  node: ArkCanvasNode,
  style: ArkArtStyleSpec,
  palette: ArkPalette,
  pad: number,
  snap: number
): void {
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;

  switch (style.frameKind) {
    case "siracusa-noir": {
      // 45° crimson light-blade sweep
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-hw, hh * (1 - snap * 2));
      ctx.lineTo(hw, -hh * (1 - snap * 2));
      ctx.stroke();
      break;
    }
    case "babel-folio": {
      // Crimson pencil underline sweep across bottom
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-hw, hh + 6);
      ctx.lineTo(-hw + node.w * snap, hh + 6);
      ctx.stroke();
      break;
    }
    case "apollo-orbital":
    case "aegir-abyssal": {
      // Telescope / sonar focus ring tightening
      const r = lerp(Math.max(hw, hh) * 0.9, Math.min(hw, hh) * 0.42, snap);
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case "yan-cartography": {
      // Cinnabar scroll border drawing down
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-hw, -hh);
      ctx.lineTo(-hw, -hh + node.h * snap);
      ctx.moveTo(hw, -hh);
      ctx.lineTo(hw, -hh + node.h * snap);
      ctx.stroke();
      break;
    }
    case "laterano-liturgical": {
      // Golden diamond arch contraction
      drawOriginiumRhombus(ctx, 0, 0, lerp(Math.max(hw, hh) * 0.85, 36, snap), {
        stroke: palette.accent,
        lineWidth: 1.6,
      });
      break;
    }
    default: {
      drawCornerBrackets(
        ctx,
        -hw - pad,
        -hh - pad,
        node.w + pad * 2,
        node.h + pad * 2,
        24,
        palette.accent,
        2.0
      );
      break;
    }
  }

  ctx.fillStyle = palette.accent;
  ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T6, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText(`${style.lockingLabel} // ${node.codeTag}`, -hw, -hh - 10);
}

function renderStylePostDepartureSeal(
  ctx: CanvasRenderingContext2D,
  node: ArkCanvasNode,
  style: ArkArtStyleSpec,
  palette: ArkPalette
): void {
  ctx.save();
  ctx.globalAlpha = 0.58;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;

  switch (style.frameKind) {
    case "siracusa-noir": {
      // Pure borderless negative space — tiny subtle crimson film dot, NO stamp box!
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(hw - 14, -hh + 14, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "babel-folio": {
      // Tilted crimson oval archival stamp
      ctx.translate(hw - 72, -hh + 22);
      ctx.rotate(-0.08);
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 56, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = palette.accent;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 700);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(style.archivedLabel, 0, 0);
      break;
    }
    case "yan-cartography": {
      // Vermilion square seal in corner
      const sx = hw - 42;
      const sy = -hh + 10;
      ctx.fillStyle = palette.accent;
      ctx.fillRect(sx, sy, 30, 30);
      ctx.fillStyle = "#FAF9F6";
      ctx.font = buildArkFont(style.fontPrimaryCjk, 11, 900);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(style.sealGlyph, sx + 15, sy + 15);
      break;
    }
    case "laterano-liturgical": {
      drawFactionEmblem(ctx, hw - 22, -hh + 20, 8, style);
      break;
    }
    default: {
      const stampCx = hw - 76;
      const stampCy = -hh + 20;
      // V14 Open calligraphic filigree stamp tag (zero rectangular strokeRect box)
      ctx.strokeStyle = hexToRgba(palette.muted, 0.58);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(stampCx - 64, stampCy - 9);
      ctx.quadraticCurveTo(stampCx, stampCy - 12, stampCx + 64, stampCy - 9);
      ctx.moveTo(stampCx - 64, stampCy + 9);
      ctx.quadraticCurveTo(stampCx, stampCy + 12, stampCx + 64, stampCy + 9);
      ctx.stroke();
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 10, 700);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(style.archivedLabel, stampCx, stampCy);
      break;
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 1. PRTS_DOSSIER — Refined Light-Framed Tactical File Card
// ---------------------------------------------------------------------------

/**
 * Render a style-matched V10 ornamental motif strictly in an outer margin zone (zero lyric overlap).
 */
function drawStyleNativeMarginOrnament(
  ctx: CanvasRenderingContext2D,
  style: ArkArtStyleSpec,
  palette: ArkPalette,
  cx: number,
  cy: number,
  radius: number,
  t60: number,
  seed: number
): void {
  switch (style.id) {
    case 1:
      drawConstellationEphemeris(
        ctx,
        cx,
        cy,
        radius,
        palette.ink,
        palette.accent,
        palette.accent2,
        t60,
        0.48
      );
      drawCelestialPhaseStrip(
        ctx,
        cx,
        cy + radius + 10,
        radius * 2.2,
        palette.ink,
        palette.accent,
        t60,
        0.48
      );
      break;
    case 2:
      drawArchivalStampAndTape(
        ctx,
        cx - radius,
        cy - radius * 0.72,
        radius * 2,
        radius * 1.44,
        palette.accent,
        palette.ink,
        style.codePrefix,
        seed,
        0.55
      );
      drawBotanicalEtchingVignette(
        ctx,
        cx,
        cy,
        radius * 0.9,
        palette.ink,
        palette.accent,
        seed,
        0.34
      );
      drawGuillocheRosette(ctx, cx, cy, radius * 0.65, palette.ink, palette.accent, t60, 0.28);
      break;
    case 3:
      drawPrecisionGearTrain(ctx, cx, cy, radius * 0.72, palette.muted, palette.accent, t60, 0.45);
      drawHeraldicKnightCrest(
        ctx,
        cx,
        cy,
        radius * 0.82,
        palette.accent,
        palette.accent2,
        palette.ink,
        t60,
        0.36
      );
      drawVernierCaliberRail(
        ctx,
        cx - radius,
        cy + radius + 6,
        radius * 2,
        false,
        palette.accent,
        palette.ink,
        t60,
        0.48
      );
      break;
    case 5:
      drawChineseCloudScroll(
        ctx,
        cx - radius * 0.6,
        cy,
        Math.max(0.35, radius / 44),
        palette.accent2,
        0.5,
        false
      );
      drawBotanicalEtchingVignette(
        ctx,
        cx,
        cy,
        radius * 0.84,
        palette.ink,
        palette.accent,
        seed + 3,
        0.32
      );
      drawCelestialPhaseStrip(
        ctx,
        cx,
        cy + radius + 10,
        radius * 2,
        palette.ink,
        palette.accent2,
        t60,
        0.45
      );
      break;
    case 6:
      drawGothicRoseTracery(
        ctx,
        cx,
        cy,
        radius,
        palette.ink,
        palette.accent,
        palette.accent2,
        t60,
        0.46
      );
      break;
    case 7:
    case 0:
      drawSonarSweepOverlay(ctx, cx, cy, radius, palette.accent, palette.ink, t60, 0.42);
      drawVernierCaliberRail(
        ctx,
        cx + radius + 6,
        cy - radius,
        radius * 2,
        true,
        palette.accent,
        palette.ink,
        t60,
        0.48
      );
      if (style.id === 7) {
        drawBotanicalEtchingVignette(
          ctx,
          cx,
          cy,
          radius * 0.85,
          palette.accent2,
          palette.accent,
          seed + 7,
          0.26
        );
      }
      break;
    case 8:
    case 10:
      drawDendriticSnowCrystal(ctx, cx, cy, radius * 0.85, palette.accent, t60 * 0.25, 0.52);
      drawPrayerFlagGarland(
        ctx,
        cx - radius * 1.1,
        cy - radius * 0.6,
        cx + radius * 1.1,
        cy - radius * 0.6,
        radius * 0.34,
        [palette.accent, palette.accent2, palette.ink],
        t60,
        0.48
      );
      if (style.id === 10) {
        drawCelestialPhaseStrip(
          ctx,
          cx,
          cy + radius + 10,
          radius * 2,
          palette.ink,
          palette.accent,
          t60,
          0.45
        );
      }
      break;
    case 9: {
      // V21 Refined Londinium celestial filigree finial (replaces messy 3-widget gear/rosette/curtain blob)
      drawOrbitalAstrolabeArc(
        ctx,
        cx,
        cy,
        radius * 0.96,
        radius * 0.56,
        -0.38,
        palette.accent,
        palette.accent2,
        t60 * 0.45,
        0.52
      );
      ctx.save();
      ctx.strokeStyle = hexToRgba(palette.accent, 0.62);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius * 0.65);
      ctx.lineTo(cx + radius * 0.16, cy - radius * 0.16);
      ctx.lineTo(cx + radius * 0.65, cy);
      ctx.lineTo(cx + radius * 0.16, cy + radius * 0.16);
      ctx.lineTo(cx, cy + radius * 0.65);
      ctx.lineTo(cx - radius * 0.16, cy + radius * 0.16);
      ctx.lineTo(cx - radius * 0.65, cy);
      ctx.lineTo(cx - radius * 0.16, cy - radius * 0.16);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = hexToRgba(palette.accent, 0.78);
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1.6, radius * 0.09), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 11:
      drawKineticSpeedBurst(
        ctx,
        cx,
        cy,
        radius * 0.55,
        radius * 1.15,
        palette.accent,
        palette.accent2,
        t60,
        0.55,
        0.42
      );
      drawHeraldicKnightCrest(
        ctx,
        cx,
        cy,
        radius * 0.9,
        palette.accent,
        palette.accent2,
        palette.ink,
        t60,
        0.52
      );
      break;
    default:
      break;
  }
}

function renderPrtsDossier(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const snareBoost = audio.snarePulse;
  const enterP = rc.reducedMotion ? 1 : smoothstep(0, 0.42, Math.max(0, lifecycle.elapsed));

  // V13 Open Sculptural Dossier Framing (zero closed dashboard card box)
  if (style.id === 2 || style.id === 5 || style.id === 8) {
    drawOrganicDeckleSilhouette(
      ctx,
      -hw + 8,
      -hh + 8,
      node.w - 16,
      node.h - 16,
      hexToRgba(palette.surface, 0.72),
      hexToRgba(palette.ink, 0.24),
      node.seed + 11,
      0.92
    );
  } else if (style.id === 9) {
    drawBaroqueScrollArch(
      ctx,
      0,
      0,
      node.w - 20,
      node.h - 20,
      palette.accent,
      palette.accent2,
      rc.t60,
      0.66 * Math.max(0.4, enterP)
    );
  } else {
    // Open top/bottom architectural datum hairlines + swept accent spine
    const railSpan = (node.w - 32) * smoothstep(0.04, 0.72, enterP);
    ctx.strokeStyle = hexToRgba(palette.ink, 0.36);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-hw + 16, -hh + 8);
    ctx.lineTo(-hw + 16 + railSpan, -hh + 8);
    ctx.moveTo(hw - 16, hh - 8);
    ctx.lineTo(hw - 16 - railSpan, hh - 8);
    ctx.stroke();
    drawFlowingSilkRibbon(
      ctx,
      -hw + 24,
      hh - 14,
      hw - 24,
      hh - 20,
      9,
      palette.accent,
      palette.accent2,
      rc.t60,
      0.42
    );
  }
  drawStyleNativeMarginOrnament(ctx, style, palette, hw - 76, -hh + 86, 26, rc.t60, node.seed);

  // V17 Sculpted crystalline top classification divider (zero solid 28px rectangular header bar)
  const headerSpan = (node.w - 64) * smoothstep(0, 0.55, enterP);
  drawCalligraphicBrushDivider(
    ctx,
    -hw + 32 + headerSpan * 0.5,
    -hh + 38,
    headerSpan,
    palette.accent,
    palette.accent2,
    rc.t60,
    0.72
  );
  // Diamond accent pip beside header tag
  const pipR = 4.2 + snareBoost * 2.4;
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.moveTo(-hw + 38, -hh + 26 - pipR);
  ctx.lineTo(-hw + 38 + pipR, -hh + 26);
  ctx.lineTo(-hw + 38, -hh + 26 + pipR);
  ctx.lineTo(-hw + 38 - pipR, -hh + 26);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = palette.ink;
  ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T6, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`${node.codeTag}  //  ${node.subLabel}`, -hw + 52, -hh + 26);

  drawColorCalibrationStrip(ctx, hw - 140, -hh + 19, 14, 12, palette);

  // Ghost hero keyword watermark (1.8x hierarchy anchor)
  const hero = getHeroWord(node);
  ctx.save();
  ctx.font = buildArkFont(
    isCjkDominant(hero) ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    ARK_TYPE_SCALE.T1 * 1.15,
    800,
    style.fontItalicHero
  );
  ctx.fillStyle = hexToRgba(palette.accent, palette.isLight ? 0.09 : 0.075);
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(hero, hw - 36, -12, node.w * 0.72);
  ctx.restore();

  // Primary lyric with per-word kinetic entrance strictly bounded above footY - 22
  const footY = hh - 56;
  const maxBodyBot = footY - 22;
  const minBodyTop = -hh + 56;
  const cjk = isCjkDominant(node.text);
  const { fontWeightPrimary, letterSpacingEm } = resolveStyleTypographyParams(style);
  const availBodyH = Math.max(60, maxBodyBot - minBodyTop - (node.translation ? 32 : 0));
  const bodySize = clamp(Math.min(ARK_TYPE_SCALE.T2 * 0.9, availBodyH * 0.36), 22, 58);
  const titleFont = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    bodySize,
    fontWeightPrimary,
    !cjk && style.fontItalicHero
  );
  const maxTextW = node.w - 110;
  const wrapped = wrapArkLinesWithUnits(
    ctx,
    measureCache,
    titleFont,
    node.text,
    node.wordUnits,
    maxTextW,
    2,
    hero,
    1.3,
    letterSpacingEm
  );

  const lineH = Math.min(
    Math.max(bodySize * 1.48, ARK_TYPE_SCALE.T2 * 1.18),
    availBodyH / Math.max(1, wrapped.length)
  );
  const startY = clamp(
    -((wrapped.length - 1) * lineH) * 0.5 - (node.translation ? 16 : 0),
    minBodyTop + lineH * 0.45,
    maxBodyBot - wrapped.length * lineH + lineH * 0.35
  );

  wrapped.forEach((line, idx) => {
    drawWordUnitKineticLine(rc, style, {
      text: line.text,
      heroWord: hero,
      x: -hw + 52,
      y: startY + idx * lineH,
      maxWidth: maxTextW,
      baseFontSize: bodySize,
      align: "left",
      heroScale: 1.3,
      lineUnits: line.units,
    });
  });

  if (node.translation) {
    const bottomY = startY + (wrapped.length - 1) * lineH + bodySize * 1.3 * 0.52;
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      -hw + 52,
      Math.min(maxBodyBot - 4, bottomY + 18),
      node.w - 120,
      "left",
      node.index
    );
  }

  // Bottom bar: deterministic barcode + diagonal hatch + micro telemetry + 12-segment audio meter
  drawDiagonalHatchBand(
    ctx,
    -hw + 36,
    footY - 18,
    node.w - 72,
    6,
    hexToRgba(palette.accent, 0.28),
    10,
    1.0
  );
  drawMicroTelemetryCluster(
    ctx,
    hw - 36,
    -hh + 48,
    [`DOSSIER.${String(node.index + 1).padStart(2, "0")}`, style.code],
    palette.accent,
    palette.muted,
    "right"
  );
  drawStyleOrnamentDivider(
    ctx,
    -hw + 52,
    -hh + 46,
    Math.max(120, node.w - 240),
    style,
    enterP,
    rc.t60
  );

  if (style.hudMode === "tactical") {
    drawDeterministicBarcode(ctx, -hw + 48, footY, 196, 26, node.seed, hexToRgba(palette.ink, 0.7));
    drawDataMatrix2D(
      ctx,
      -hw + 256,
      footY + 2,
      24,
      node.seed + 3,
      palette.ink,
      palette.accent,
      Math.floor(rc.t12 * 12)
    );
  } else {
    drawFlowingSilkRibbon(
      ctx,
      -hw + 48,
      footY + 14,
      -hw + 290,
      footY + 10,
      8,
      palette.accent,
      palette.accent2,
      rc.t60,
      0.52
    );
  }

  const meterX = hw - 260;
  const segW = 14;
  const segGap = 4;
  for (let s = 0; s < 12; s += 1) {
    const level = audio.bars32[Math.min(31, s * 2 + 1)] ?? 0.1;
    const h = clamp(6 + level * 26 + snareBoost * 6, 4, 34);
    ctx.fillStyle = s >= 9 ? palette.danger : s >= 6 ? palette.accent : palette.accent2;
    ctx.fillRect(meterX + s * (segW + segGap), footY + 34 - h, segW, h);
  }

  drawRegistrationCross(ctx, hw - 22, -hh + 22, 9, 3, palette.accent, 1.3);
}

// ---------------------------------------------------------------------------
// 2. SWISS_STAIRCASE — Borderless Staggered Giant Typography + 45° Halftone
// ---------------------------------------------------------------------------

function renderSwissStaircase(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const hero = getHeroWord(node);

  // Giant T0 architectural ghost watermark behind the staircase
  ctx.save();
  ctx.font = buildArkFont(
    isCjkDominant(hero) ? style.fontPrimaryCjk : "LATIN_COND",
    ARK_TYPE_SCALE.T0 * 0.92,
    800,
    !isCjkDominant(hero) && style.fontItalicHero
  );
  ctx.fillStyle = hexToRgba(palette.ink, palette.isLight ? 0.055 : 0.045);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(hero.toUpperCase(), -hw - 20, -24, node.w * 1.05);
  ctx.restore();

  fillHalftoneBlock(
    ctx,
    -hw + 28,
    -hh + 44,
    node.w * 0.42,
    node.h * 0.54,
    hexToRgba(palette.accent, palette.isLight ? 0.28 : 0.22),
    14,
    2.2
  );

  // Minimal Swiss architectural hairlines
  ctx.strokeStyle = hexToRgba(palette.muted, 0.36);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-hw, -hh + 18);
  ctx.lineTo(hw, -hh + 18);
  ctx.moveTo(-hw + node.w * 0.34, -hh + 18);
  ctx.lineTo(-hw + node.w * 0.34, hh - 18);
  ctx.moveTo(-hw, hh - 18);
  ctx.lineTo(hw, hh - 18);
  ctx.stroke();

  const cjk = isCjkDominant(node.text);
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    ARK_TYPE_SCALE.T1 * 0.78,
    900,
    !cjk && style.fontItalicHero
  );
  const lines = wrapArkLines(ctx, measureCache, font, node.text, node.w * 0.62, 3);
  const steps =
    lines.length >= 2
      ? lines
      : (() => {
          const g = segmentLyricFilmGraphemes(node.text);
          if (g.length < 4) return [node.text];
          const mid = Math.ceil(g.length * 0.5);
          return [g.slice(0, mid).join(""), g.slice(mid).join("")];
        })();

  const stepH = ARK_TYPE_SCALE.T1 * 0.9;
  const startY = -((steps.length - 1) * stepH) * 0.5;
  ctx.font = font;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  steps.forEach((stepText, i) => {
    const stepP = smoothstep(i * 0.2, Math.min(1, i * 0.2 + 0.55), rev);
    const slideX =
      (1 - stepP) * 70 * (i % 2 === 0 ? -1 : 1) + audio.snarePulse * (i % 2 === 0 ? 5 : -5);
    const indentX = -hw + 44 + i * (node.w * 0.14);
    const maxRungW = Math.max(160, hw - 28 - indentX);
    const py = startY + i * stepH;

    ctx.save();
    ctx.globalAlpha *= stepP;
    if (i === steps.length - 1) {
      const tw = Math.min(maxRungW, measureCached(ctx, measureCache, font, stepText));
      // V17 Calligraphic gilded highlight sweep + diamond accent (replaces clunky solid fillRect pill box)
      drawCalligraphicBrushDivider(
        ctx,
        indentX + slideX + tw * 0.5,
        py + stepH * 0.36,
        tw + 24,
        palette.accent,
        palette.accent2,
        rc.t60,
        0.92
      );
      ctx.fillStyle = palette.accent;
    } else {
      ctx.fillStyle = palette.ink;
    }
    ctx.fillText(stepText, indentX + slideX, py, maxRungW);
    ctx.restore();
  });

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      hw - 16,
      hh - 28,
      node.w * 0.72,
      "right",
      node.index
    );
  }

  drawFlowingSilkRibbon(
    ctx,
    -hw + 24,
    hh - 26,
    hw - 24,
    -hh + 28,
    14,
    palette.accent,
    palette.accent2,
    rc.t60,
    0.3
  );
  drawRegistrationCross(ctx, -hw + 12, -hh + 18, 12, 4, palette.accent, 1.4);
  drawRegistrationCross(ctx, hw - 12, hh - 18, 12, 4, palette.ink, 1.4);
}

// ---------------------------------------------------------------------------
// 3. VERTICAL_STELE — 90° Vertical Monument + Style-Native Seal
// ---------------------------------------------------------------------------

function renderVerticalStele(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);

  // V17 Open calligraphic vertical monument staging (ZERO opaque drawChamferRect pillar box!)
  drawSculptedCornerFlourish(
    ctx,
    -hw * 0.62,
    -hh + 12,
    34,
    1,
    1,
    style.hudMode === "editorial" ? "calligraphy-wave" : "crystalline-facet",
    palette.accent,
    palette.accent2,
    rc.t60,
    0.72
  );
  drawSculptedCornerFlourish(
    ctx,
    hw * 0.62,
    hh - 12,
    34,
    -1,
    -1,
    style.hudMode === "editorial" ? "calligraphy-wave" : "crystalline-facet",
    palette.accent,
    palette.accent2,
    rc.t60,
    0.72
  );
  // Subtle vertical silk guide hairlines cradling the stele text
  ctx.strokeStyle = hexToRgba(palette.ink, 0.22);
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.48, -hh + 36);
  ctx.lineTo(-hw * 0.48, hh - 92);
  ctx.moveTo(hw * 0.48, -hh + 36);
  ctx.lineTo(hw * 0.48, hh - 92);
  ctx.stroke();

  drawRulerScale(ctx, -hw * 0.78, -hh + 24, node.h - 48, {
    vertical: true,
    tickStep: 18,
    majorEvery: 4,
    color: hexToRgba(palette.muted, 0.75),
    accentColor: palette.accent,
    cursorNorm: clamp(rev + audio.snarePulse * 0.04, 0, 1),
    showLabels: true,
  });

  const barY = hh - 66;
  const textTopY = -hh + 44;
  const textBottomY = barY - 40;
  const textSpanH = Math.max(180, textBottomY - textTopY);
  const textCenterY = (textTopY + textBottomY) * 0.5;

  const isCjk = isCjkDominant(node.text);
  const { fontWeightPrimary } = resolveStyleTypographyParams(style);
  if (isCjk) {
    const graphemes = segmentLyricFilmGraphemes(node.text.replace(/\s+/g, ""));
    const maxPerCol = 10;
    const colCount = Math.max(1, Math.min(2, Math.ceil(graphemes.length / maxPerCol)));
    const perCol = Math.max(1, Math.ceil(graphemes.length / colCount));
    const glyphSize = clamp(Math.floor((textSpanH / Math.max(4, perCol)) * 0.78), 26, 58);
    const glyphStep = Math.min(glyphSize * 1.18, textSpanH / Math.max(1, perCol));

    ctx.font = buildArkFont(style.fontPrimaryCjk, glyphSize, fontWeightPrimary);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const visibleCount = Math.ceil(graphemes.length * rev);
    for (let i = 0; i < visibleCount; i += 1) {
      const col = Math.floor(i / perCol);
      const row = i % perCol;
      const colItems = Math.min(perCol, graphemes.length - col * perCol);
      const gx = ((colCount - 1) * 0.5 - col) * (glyphSize * 1.38);
      const gy = textCenterY - (colItems - 1) * glyphStep * 0.5 + row * glyphStep;

      ctx.fillStyle = i === visibleCount - 1 && rev < 0.99 ? palette.accent : palette.ink;
      ctx.fillText(graphemes[i]!, gx, gy);
    }
  } else {
    // Preserve word spaces cleanly by rotating Latin text -90° along the vertical monument axis
    const latinText = node.text.trim();
    const graphemes = segmentLyricFilmGraphemes(latinText);
    const shown = graphemes.slice(0, Math.max(1, Math.ceil(graphemes.length * rev))).join("");
    ctx.save();
    ctx.translate(0, textCenterY);
    ctx.rotate(-Math.PI * 0.5);
    ctx.font = buildArkFont(style.fontPrimaryLatin, 40, fontWeightPrimary, style.fontItalicHero);
    ctx.fillStyle = palette.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(shown, 0, 0, textSpanH - 24);
    ctx.restore();
  }

  // V17 Open tapered calligraphic counter-divider (replaces solid 44px horizontal fillRect slab!)
  drawCalligraphicBrushDivider(
    ctx,
    0,
    barY - 22,
    node.w * 0.86,
    palette.accent,
    palette.accent2,
    rc.t60,
    0.82
  );
  drawCalligraphicBrushDivider(
    ctx,
    0,
    barY + 20,
    node.w * 0.56,
    palette.muted,
    palette.accent,
    rc.t60 + 0.9,
    0.45
  );
  ctx.fillStyle = palette.accent;
  ctx.font = buildArkFont("LATIN_COND", ARK_TYPE_SCALE.T4, 800, style.fontItalicHero);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const barCopy = (
    node.translation || `${node.codeTag} // STELE-${node.steleMode ?? "A"}`
  ).toUpperCase();
  ctx.fillText(barCopy, 0, barY, node.w - 40);

  // V14 Style-native octagonal carved medallion seal (replaces boxy square strokeRect)
  const scx = hw * 0.68 + 22;
  const scy = -hh + 42;
  const sr = 23;
  ctx.strokeStyle = palette.danger;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const px = scx + Math.cos(a) * sr;
    const py = scy + Math.sin(a) * sr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(palette.danger, 0.46);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(scx, scy, sr * 0.8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = palette.danger;
  ctx.font = buildArkFont(style.fontPrimaryCjk, 18, 900);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(style.sealGlyph, scx, scy);
}

// ---------------------------------------------------------------------------
// 4. POLARITY_SLAM — High-Impact Inverted Chamfer Block + Hazard Stripes
// ---------------------------------------------------------------------------

function renderPolaritySlam(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const {
    ctx,
    node,
    lifecycle,
    palette,
    audio,
    t60,
    measureCache,
    reducedMotion,
    polarityFlashAllowed,
  } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);

  const flash = polarityFlashAllowed;
  const blockFill = flash ? palette.accent : palette.ink;
  const textFill = flash ? "#111315" : palette.bg;

  const punch = reducedMotion
    ? 1
    : 1 + Math.max(0, 1 - lifecycle.elapsed * 9) * 0.08 + audio.snarePulse * 0.025;
  ctx.save();
  ctx.scale(punch, punch);

  const scroll = reducedMotion ? 0 : t60 * 38;
  drawHazardStripeBand(ctx, -hw, -hh, node.w, 24, palette.accent, palette.surface, 16, scroll);
  drawHazardStripeBand(ctx, -hw, hh - 24, node.w, 24, palette.danger, palette.surface, 16, -scroll);

  // V13 Open swept polarity wing silhouette (breathes cleanly at left/right edges without closed box stroke)
  ctx.fillStyle = blockFill;
  ctx.beginPath();
  ctx.moveTo(-hw + 44, -hh + 34);
  ctx.lineTo(hw - 12, -hh + 34);
  ctx.lineTo(hw - 44, hh - 34);
  ctx.lineTo(-hw + 12, hh - 34);
  ctx.closePath();
  ctx.fill();
  drawFlowingSilkRibbon(
    ctx,
    -hw + 18,
    -hh + 34,
    hw - 18,
    -hh + 34,
    6,
    palette.accent,
    palette.accent2,
    t60,
    0.62
  );
  drawFlowingSilkRibbon(
    ctx,
    -hw + 18,
    hh - 34,
    hw - 18,
    hh - 34,
    6,
    palette.accent2,
    palette.accent,
    t60 + 0.8,
    0.58
  );

  const cjk = isCjkDominant(node.text);
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : "LATIN_COND",
    ARK_TYPE_SCALE.T1 * 0.78,
    900,
    !cjk && style.fontItalicHero
  );
  const lines = wrapArkLines(ctx, measureCache, font, node.text, node.w - 110, 2);

  ctx.font = font;
  ctx.fillStyle = textFill;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const lineH = ARK_TYPE_SCALE.T1 * 0.86;
  const baseY = -((lines.length - 1) * lineH) * 0.5;
  const sliceOffset =
    !reducedMotion && lifecycle.elapsed < 0.14 ? (1 - lifecycle.elapsed / 0.14) * 26 : 0;

  lines.forEach((line, idx) => {
    const lineP = smoothstep(idx * 0.2, Math.min(1, idx * 0.2 + 0.58), rev);
    if (lineP <= 0.01) return;
    const dx = idx % 2 === 0 ? sliceOffset : -sliceOffset;
    ctx.save();
    ctx.globalAlpha *= lineP;
    ctx.beginPath();
    ctx.rect(-hw + 32, baseY + idx * lineH - lineH * 0.52, (node.w - 64) * lineP, lineH * 1.06);
    ctx.clip();
    ctx.fillText(line, dx, baseY + idx * lineH);
    ctx.restore();
  });

  ctx.fillStyle = palette.danger;
  ctx.fillRect(-hw + 38, -hh + 42, 164, 22);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = buildArkFont("MONO_DATA", 12, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`${style.codePrefix} // ${node.section.toUpperCase()}`, -hw + 46, -hh + 53);

  if (node.translation && rev > 0.25) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      0,
      hh - 50,
      node.w - 120,
      "center",
      node.index,
      hexToRgba(textFill, 0.82)
    );
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 5. PORTAL_THROUGH_LETTER — Z-Dive Portal Glyph & Originium Rhombus
// ---------------------------------------------------------------------------

function drawPortalAmbientAura(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  palette: ArkPalette,
  beat: number,
  coreAlpha?: number
): void {
  if (typeof ctx.createRadialGradient !== "function") return;
  const maxR = Math.max(rx, ry);
  ctx.save();
  ctx.scale(rx / Math.max(1, maxR), ry / Math.max(1, maxR));
  const aura = ctx.createRadialGradient(0, 0, 0, 0, 0, maxR);
  const centerA = coreAlpha ?? (palette.isLight ? 0.34 : 0.42);
  aura.addColorStop(0, hexToRgba(palette.surface, centerA));
  aura.addColorStop(0.52, hexToRgba(palette.accent, (palette.isLight ? 0.06 : 0.09) + beat * 0.04));
  aura.addColorStop(1, hexToRgba(palette.bg, 0));
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, maxR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function renderPortalFrameGeometry(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, palette, audio, t60 } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const portalR = Math.min(hw, hh) * (0.84 + audio.subBass * 0.05);
  const beat = clamp(audio.beatPulse, 0, 1);

  switch (style.frameKind) {
    case "apollo-orbital": {
      // Apollo twin-orbit ring portal + atmospheric halo
      drawPortalAmbientAura(ctx, portalR * 1.25, portalR * 0.9, palette, beat, 0.3);
      ctx.save();
      ctx.strokeStyle = hexToRgba(palette.accent, 0.72);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, portalR * 1.2, portalR * 0.64, t60 * 0.14 + 0.28, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(palette.accent2, 0.62);
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.ellipse(0, 0, portalR * 0.94, portalR * 0.94, 0, 0, Math.PI * 2);
      ctx.stroke();

      const probeAng = t60 * 0.68 + node.seed;
      const px = Math.cos(probeAng) * portalR * 1.2;
      const py = Math.sin(probeAng) * portalR * 0.64;
      ctx.fillStyle = palette.accent2;
      ctx.beginPath();
      ctx.arc(px, py, 4.2, 0, Math.PI * 2);
      ctx.fill();
      drawRegistrationCross(ctx, -hw + 38, -hh + 38, 11, 3.5, palette.accent, 1.1);
      drawRegistrationCross(ctx, hw - 38, hh - 38, 11, 3.5, palette.accent, 1.1);
      ctx.restore();
      break;
    }
    case "babel-folio": {
      // V21 Organic handmade cotton deckle folio + flowing silk ribbon (zero rigid box/bookmark rect)
      ctx.save();
      drawOrganicDeckleSilhouette(
        ctx,
        -hw + 24,
        -hh + 20,
        node.w - 52,
        node.h - 48,
        hexToRgba(palette.bg, 0.94),
        hexToRgba(palette.ink, 0.3),
        node.seed + 23,
        0.96
      );
      drawFlowingSilkRibbon(
        ctx,
        -hw + 36,
        hh - 32,
        hw - 40,
        hh - 36,
        7,
        palette.accent,
        palette.ink,
        t60,
        0.44
      );
      drawWaxSealStamp(
        ctx,
        -hw + 56,
        -hh + 54,
        15,
        style.sealGlyph,
        palette.accent,
        palette.bg,
        -0.08
      );
      ctx.fillStyle = hexToRgba(palette.ink, 0.075);
      ctx.font = buildArkFont(style.fontPrimaryLatin, 116, 700);
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText(String(node.index + 1).padStart(2, "0"), hw - 44, hh - 38);
      ctx.restore();
      break;
    }
    case "kjerag-glacier": {
      // V21 Alpine glacial aura + razor-fine dendritic snow filigree + sweeping glacier ridge arc (zero pentagon house!)
      drawPortalAmbientAura(ctx, portalR * 1.32, portalR * 0.92, palette, beat, 0.28);
      ctx.save();
      // Sweeping open glacier horizon crown arcs
      ctx.strokeStyle = hexToRgba(palette.accent, 0.54);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, hh * 0.36, portalR * 1.18, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(palette.accent2, 0.34);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(0, hh * 0.36, portalR * 1.06, Math.PI * 1.22, Math.PI * 1.78);
      ctx.stroke();

      // Delicate crystalline snow filigree flanking the upper stage
      drawDendriticSnowCrystal(
        ctx,
        -hw * 0.62,
        -hh * 0.42,
        Math.min(54, portalR * 0.26),
        palette.accent,
        t60 * 0.14,
        0.58
      );
      drawDendriticSnowCrystal(
        ctx,
        hw * 0.62,
        hh * 0.34,
        Math.min(46, portalR * 0.22),
        palette.accent2,
        -t60 * 0.12 + 0.5,
        0.46
      );
      drawFlowingSilkRibbon(
        ctx,
        -hw * 0.72,
        hh * 0.54,
        hw * 0.72,
        hh * 0.48,
        10,
        palette.accent,
        palette.accent2,
        t60 * 0.4,
        0.38
      );
      ctx.restore();
      break;
    }
    case "victoria-brass": {
      // V21 Londinium Royal Opera Proscenium Sanctum:
      // Zero crude octagon! Sweeping gilded Art-Nouveau Baroque scroll arch + fine horological
      // astrolabe meridian + 12 Roman diamond indices + twin flowing silk stage drapes.
      drawPortalAmbientAura(ctx, portalR * 1.48, portalR * 1.05, palette, beat, 0.44);

      // Sweeping open Baroque filigree proscenium arch crowning the stage
      drawBaroqueScrollArch(
        ctx,
        0,
        -hh * 0.04,
        Math.min(node.w * 0.86, portalR * 2.55),
        Math.min(node.h * 0.9, portalR * 1.86),
        palette.accent,
        palette.accent2,
        t60 * 0.55,
        0.74
      );

      // Tilted precision celestial brass meridian orbit (replaces clunky stop-sign octagon)
      drawOrbitalAstrolabeArc(
        ctx,
        0,
        0,
        portalR * 1.18,
        portalR * 0.62,
        -0.18 + Math.sin(t60 * 0.16) * 0.03,
        palette.accent,
        palette.accent2,
        t60 * 0.32,
        0.48
      );

      // Hairline gilded horological halo ring + 12 dainty diamond hour indices
      ctx.save();
      const ringR = portalR * 0.94;
      ctx.strokeStyle = hexToRgba(palette.accent, 0.28);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, -Math.PI * 0.88, -Math.PI * 0.12);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, ringR, Math.PI * 0.12, Math.PI * 0.88);
      ctx.stroke();

      ctx.fillStyle = hexToRgba(palette.accent, 0.62);
      const slowRot = t60 * 0.03;
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2 + slowRot;
        const ix = Math.cos(a) * ringR;
        const iy = Math.sin(a) * ringR;
        const d = i % 3 === 0 ? 3.2 : 1.7;
        ctx.beginPath();
        ctx.moveTo(ix, iy - d);
        ctx.lineTo(ix + d * 0.72, iy);
        ctx.lineTo(ix, iy + d);
        ctx.lineTo(ix - d * 0.72, iy);
        ctx.closePath();
        ctx.fill();
      }

      // Delicate apex opera crown finial jewel
      const apexY = -Math.min(node.h * 0.45, portalR * 0.93) - 6;
      ctx.strokeStyle = hexToRgba(palette.accent, 0.76);
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(0, apexY - 12);
      ctx.lineTo(4.5, apexY);
      ctx.lineTo(0, apexY + 10);
      ctx.lineTo(-4.5, apexY);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = hexToRgba(palette.accent, 0.84);
      ctx.beginPath();
      ctx.arc(0, apexY, 2.2 + beat * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Graceful lower gilded opera silk ribbon flourish
      drawFlowingSilkRibbon(
        ctx,
        -hw * 0.72,
        hh * 0.74,
        hw * 0.72,
        hh * 0.74,
        9,
        palette.accent,
        palette.accent2,
        t60 * 0.45,
        0.44
      );
      break;
    }
    case "sami-aurora": {
      // V21 Flowing boreal silk ribbons + celestial lunar phase crown + open astrolabe halo (zero diamond box!)
      drawPortalAmbientAura(ctx, portalR * 1.4, portalR * 0.98, palette, beat, 0.36);
      drawFlowingSilkRibbon(
        ctx,
        -hw * 0.84,
        -hh * 0.48,
        hw * 0.84,
        -hh * 0.34,
        18,
        palette.accent,
        palette.accent2,
        t60 * 0.48,
        0.54
      );
      drawFlowingSilkRibbon(
        ctx,
        -hw * 0.84,
        hh * 0.44,
        hw * 0.84,
        hh * 0.56,
        14,
        palette.accent2,
        palette.accent,
        t60 * 0.42 + 1.6,
        0.42
      );
      drawOrbitalAstrolabeArc(
        ctx,
        0,
        0,
        portalR * 1.08,
        portalR * 0.56,
        0.16,
        palette.accent,
        palette.accent2,
        t60 * 0.35,
        0.44
      );
      drawCelestialPhaseStrip(
        ctx,
        0,
        -hh * 0.68,
        Math.min(240, node.w * 0.38),
        palette.ink,
        palette.accent,
        t60,
        0.62
      );
      break;
    }
    case "kazimierz-arena": {
      // V21 Chivalric stadium kinetic burst + open diagonal lance trails + apex knight crest (zero skewed box!)
      drawPortalAmbientAura(ctx, portalR * 1.4, portalR * 0.95, palette, beat, 0.36);
      drawKineticSpeedBurst(
        ctx,
        0,
        0,
        portalR * 0.66,
        portalR * 1.24,
        palette.accent,
        palette.accent2,
        t60 * 0.65,
        clamp(beat * 0.7 + audio.snarePulse * 0.3, 0, 1),
        0.28
      );
      drawHeraldicKnightCrest(
        ctx,
        0,
        -hh * 0.62,
        Math.min(44, portalR * 0.22),
        palette.accent,
        palette.accent2,
        palette.ink,
        t60,
        0.56
      );
      ctx.save();
      ctx.strokeStyle = hexToRgba(palette.accent, 0.66);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.78, hh * 0.58);
      ctx.lineTo(-hw * 0.32, hh * 0.58);
      ctx.moveTo(hw * 0.32, -hh * 0.58);
      ctx.lineTo(hw * 0.78, -hh * 0.58);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case "endfield-industrial": {
      // V21 Sleek open orbital aperture ring + precision hairline telemetry arc (zero solid hex box / fillRect!)
      drawPortalAmbientAura(ctx, portalR * 1.38, portalR * 0.96, palette, beat, 0.34);
      drawOrbitalAstrolabeArc(
        ctx,
        0,
        0,
        portalR * 1.16,
        portalR * 0.78,
        -0.14,
        palette.accent,
        palette.accent2,
        t60 * 0.4,
        0.58
      );
      ctx.save();
      ctx.strokeStyle = hexToRgba(palette.accent2, 0.52);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, portalR * 0.96, -Math.PI * 0.78, -Math.PI * 0.22);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, portalR * 0.96, Math.PI * 0.22, Math.PI * 0.78);
      ctx.stroke();
      // Faceted diamond horizon telemetry markers (replacing raw fillRect caution slabs)
      for (const side of [-1, 1] as const) {
        const dx = side * hw * 0.76;
        const dy = side * hh * 0.52;
        ctx.fillStyle = hexToRgba(palette.accent, 0.78);
        ctx.beginPath();
        ctx.moveTo(dx, dy - 5);
        ctx.lineTo(dx + 5, dy);
        ctx.lineTo(dx, dy + 5);
        ctx.lineTo(dx - 5, dy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      break;
    }
    case "siracusa-noir": {
      // V21 Borderless dramatic Venetian spotlight veil + crimson diagonal sightline (zero solid skewed box!)
      drawPortalAmbientAura(ctx, portalR * 1.36, portalR * 0.94, palette, beat, 0.38);
      ctx.save();
      ctx.strokeStyle = hexToRgba(palette.accent, 0.74);
      ctx.lineWidth = 1.9 + audio.snarePulse * 1.6;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.72, hh * 0.78);
      ctx.lineTo(hw * 0.72, -hh * 0.78);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(palette.accent2, 0.34);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.66, hh * 0.84);
      ctx.lineTo(hw * 0.76, -hh * 0.7);
      ctx.stroke();
      ctx.restore();
      drawFlowingSilkRibbon(
        ctx,
        -hw * 0.58,
        hh * 0.66,
        hw * 0.58,
        hh * 0.62,
        8,
        palette.accent2,
        palette.accent,
        t60 * 0.35,
        0.34
      );
      break;
    }
    case "yan-cartography": {
      // V21 Organic sumi-e open moon halo + auspicious cloud scrolls + botanical etching (zero plain circle + stick lines!)
      drawPortalAmbientAura(ctx, portalR * 1.32, portalR * 0.98, palette, beat, 0.28);
      ctx.save();
      ctx.strokeStyle = hexToRgba(palette.accent, 0.56);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, portalR * 0.94, -Math.PI * 0.86, Math.PI * 0.68);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(palette.accent2, 0.36);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, portalR * 0.84, Math.PI * 0.14, Math.PI * 1.62);
      ctx.stroke();
      ctx.restore();
      drawChineseCloudScroll(ctx, -hw * 0.66, -hh * 0.44, 1.15, palette.accent2, 0.48, false);
      drawChineseCloudScroll(ctx, hw * 0.66, hh * 0.44, 1.05, palette.accent, 0.44, true);
      drawBotanicalEtchingVignette(
        ctx,
        hw * 0.56,
        -hh * 0.42,
        Math.min(72, portalR * 0.34),
        palette.ink,
        palette.accent,
        node.seed + 11,
        0.34
      );
      break;
    }
    case "laterano-liturgical": {
      // V21 Luminous cathedral rose window tracery + open gilded ogive arch (light-safe, zero boxy closed arch!)
      drawPortalAmbientAura(ctx, portalR * 1.34, portalR * 1.02, palette, beat, 0.24);
      drawGothicRoseTracery(
        ctx,
        0,
        0,
        portalR * 0.86,
        palette.ink,
        palette.accent,
        palette.accent2,
        t60 * 0.65,
        0.48
      );
      drawBaroqueScrollArch(
        ctx,
        0,
        -hh * 0.04,
        Math.min(node.w * 0.78, portalR * 2.2),
        Math.min(node.h * 0.88, portalR * 1.84),
        palette.accent,
        palette.accent2,
        t60 * 0.4,
        0.52
      );
      break;
    }
    case "aegir-abyssal": {
      // V21 Bioluminescent deep-sea halo + open bathymetric sonar arcs + abyssal tendril vignettes
      drawPortalAmbientAura(ctx, portalR * 1.38, portalR * 1.0, palette, beat, 0.36);
      ctx.save();
      ctx.strokeStyle = hexToRgba(palette.accent, 0.52);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, 0, portalR * 0.96, -Math.PI * 0.72, Math.PI * 0.42);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(palette.accent2, 0.44);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, portalR * 0.72, Math.PI * 0.25, Math.PI * 1.55);
      ctx.stroke();
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(0, 0, portalR * 0.84, t60 * 0.75, t60 * 0.75 + Math.PI * 0.38);
      ctx.stroke();
      ctx.restore();
      drawBotanicalEtchingVignette(
        ctx,
        -hw * 0.64,
        hh * 0.46,
        Math.min(76, portalR * 0.36),
        palette.accent2,
        palette.accent,
        node.seed + 19,
        0.34
      );
      break;
    }
    case "prts-tactical":
    default: {
      // V21 Open luminous Rhodes Originium rhombus + sleek orbital telemetry arc (zero heavy flat fill or boxy corner brackets!)
      drawPortalAmbientAura(ctx, portalR * 1.32, portalR * 0.96, palette, beat, 0.32);
      drawOriginiumRhombus(ctx, 0, 0, portalR * 0.94, {
        fill: hexToRgba(palette.surface, 0.16),
        stroke: hexToRgba(palette.accent, 0.72),
        innerStroke: hexToRgba(palette.accent2, 0.66),
        lineWidth: 1.5,
        hollowCore: true,
        radarSweepRad: t60 * 0.75,
      });
      drawOrbitalAstrolabeArc(
        ctx,
        0,
        0,
        portalR * 1.18,
        portalR * 0.58,
        0.2,
        palette.accent2,
        palette.accent,
        t60 * 0.35,
        0.36
      );
      break;
    }
  }
}

function resolvePortalCornerVariant(
  frameKind: ArkArtStyleSpec["frameKind"]
): "gothic-scroll" | "celestial-arc" | "calligraphy-wave" | "crystalline-facet" {
  switch (frameKind) {
    case "victoria-brass":
    case "laterano-liturgical":
    case "siracusa-noir":
      return "gothic-scroll";
    case "yan-cartography":
    case "babel-folio":
    case "aegir-abyssal":
      return "calligraphy-wave";
    case "kjerag-glacier":
    case "endfield-industrial":
    case "kazimierz-arena":
      return "crystalline-facet";
    default:
      return "celestial-arc";
  }
}

function renderPortalThroughLetter(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, worldToScreenScale, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const enterP = rc.reducedMotion ? 1 : smoothstep(0, 0.42, Math.max(0, lifecycle.elapsed));
  const { fontWeightPrimary, fontWeightHero, letterSpacingEm } =
    resolveStyleTypographyParams(style);

  renderPortalFrameGeometry(rc, style);

  // V21 Sculpted organic corner flourishes (replaces boxy L-brackets & messy floating margin stickers!)
  const cornerVariant = resolvePortalCornerVariant(style.frameKind);
  const cornerSize = Math.min(34, Math.min(hw, hh) * 0.14);
  const cornerAlpha = (palette.isLight ? 0.52 : 0.64) * Math.max(0.25, enterP);
  const cxOff = hw - 22;
  const cyOff = hh - 20;
  drawSculptedCornerFlourish(
    ctx,
    -cxOff,
    -cyOff,
    cornerSize,
    1,
    1,
    cornerVariant,
    palette.accent,
    palette.accent2,
    rc.t60,
    cornerAlpha
  );
  drawSculptedCornerFlourish(
    ctx,
    cxOff,
    -cyOff,
    cornerSize,
    -1,
    1,
    cornerVariant,
    palette.accent,
    palette.accent2,
    rc.t60,
    cornerAlpha
  );
  drawSculptedCornerFlourish(
    ctx,
    -cxOff,
    cyOff,
    cornerSize,
    1,
    -1,
    cornerVariant,
    palette.accent,
    palette.accent2,
    rc.t60,
    cornerAlpha
  );
  drawSculptedCornerFlourish(
    ctx,
    cxOff,
    cyOff,
    cornerSize,
    -1,
    -1,
    cornerVariant,
    palette.accent,
    palette.accent2,
    rc.t60,
    cornerAlpha
  );

  const heroWord = getHeroWord(node);
  const graphemes = segmentLyricFilmGraphemes(heroWord.trim() || node.text.trim());
  const heroGlyph = graphemes[0] ?? "A";
  const heroWorldFont = ARK_TYPE_SCALE.T0 * 1.15;
  const effFontPx = heroWorldFont * worldToScreenScale;
  const portalState = resolvePortalLetterRenderState(effFontPx);

  if (portalState.visible) {
    ctx.save();
    ctx.font = buildArkFont(
      isCjkDominant(heroGlyph) ? style.fontPrimaryCjk : style.fontPrimaryLatin,
      heroWorldFont,
      fontWeightHero
    );
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const fillMul = effFontPx <= 320 ? 0.055 : 0.09;
    const strokeMul = effFontPx <= 320 ? 0.2 : 0.64;
    if (portalState.fillAlpha > 0.005) {
      ctx.fillStyle = hexToRgba(palette.ink, portalState.fillAlpha * fillMul);
      ctx.fillText(heroGlyph, 0, 6);
    }
    if (portalState.strokeAlpha > 0.005) {
      ctx.strokeStyle = hexToRgba(palette.accent, portalState.strokeAlpha * strokeMul);
      ctx.lineWidth = portalState.strokeWidthWorld;
      ctx.strokeText(heroGlyph, 0, 6);
    }
    ctx.restore();
  }

  const cjk = isCjkDominant(node.text);
  const bodySize = ARK_TYPE_SCALE.T2 * 0.92;
  const bodyFont = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    bodySize,
    fontWeightPrimary,
    !cjk && style.fontItalicHero
  );
  const maxBodyW = node.w - 150;
  const lineH = Math.max(ARK_TYPE_SCALE.T2 * 1.24, bodySize * 1.44);
  const wrapped = wrapArkLinesWithUnits(
    ctx,
    measureCache,
    bodyFont,
    node.text,
    node.wordUnits,
    maxBodyW,
    2,
    heroWord,
    1.32,
    letterSpacingEm
  );
  const startY = -((wrapped.length - 1) * lineH) * 0.5 - (node.translation ? 12 : 0);

  // V21 Borderless feathered theatrical stage spotlight glow behind lyrics (ZERO harsh dark fillRect bar!)
  const bandH = wrapped.length * lineH + 30;
  const bandY = startY - lineH * 0.5 - 15;
  const bandCenterY = bandY + bandH * 0.5;
  if (typeof ctx.createRadialGradient === "function") {
    ctx.save();
    const rx = maxBodyW * 0.62;
    const ry = Math.max(66, bandH * 0.95);
    ctx.translate(0, bandCenterY);
    ctx.scale(1, ry / Math.max(1, rx));
    const softVeil = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    softVeil.addColorStop(0, hexToRgba(palette.bg, palette.isLight ? 0.68 : 0.62));
    softVeil.addColorStop(0.58, hexToRgba(palette.bg, palette.isLight ? 0.34 : 0.32));
    softVeil.addColorStop(1, hexToRgba(palette.bg, 0));
    ctx.fillStyle = softVeil;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Tapered calligraphic gilded brush filigree dividers framing the lyrics gracefully
  const dividerSpan = maxBodyW * 0.74 * smoothstep(0.06, 0.84, enterP);
  if (dividerSpan > 16) {
    drawCalligraphicBrushDivider(
      ctx,
      0,
      bandY - 2,
      dividerSpan,
      palette.accent,
      palette.accent2,
      rc.t60,
      0.56
    );
    drawStyleOrnamentDivider(
      ctx,
      -dividerSpan * 0.5,
      bandY + bandH + 4,
      dividerSpan,
      style,
      enterP,
      rc.t60
    );
  }

  wrapped.forEach((line, idx) => {
    drawWordUnitKineticLine(rc, style, {
      text: line.text,
      heroWord,
      x: 0,
      y: startY + idx * lineH,
      maxWidth: maxBodyW,
      baseFontSize: bodySize,
      align: "center",
      heroScale: 1.32,
      lineUnits: line.units,
    });
  });

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      0,
      hh - 44,
      node.w - 150,
      "center",
      node.index
    );
  }
}

// ---------------------------------------------------------------------------
// 6. LONE_TRAIL_TELEMETRY — 38:62 Dual-Column Orbital Compass + Oscilloscope
// ---------------------------------------------------------------------------

function renderLoneTrailTelemetry(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t60, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const splitX = -hw + node.w * 0.38;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const enterP = rc.reducedMotion ? 1 : smoothstep(0, 0.42, Math.max(0, lifecycle.elapsed));
  const { fontWeightPrimary, letterSpacingEm } = resolveStyleTypographyParams(style);

  // V13 Open Orbital Horizon Hairlines + Sweeping Astrolabe Arc (zero closed telemetry box)
  const railSpan = (node.w - 32) * smoothstep(0.05, 0.72, enterP);
  ctx.strokeStyle = hexToRgba(palette.accent2, 0.48);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-hw + 16, -hh + 10);
  ctx.lineTo(-hw + 16 + railSpan, -hh + 10);
  ctx.moveTo(hw - 16, hh - 10);
  ctx.lineTo(hw - 16 - railSpan, hh - 10);
  ctx.stroke();
  drawOrbitalAstrolabeArc(
    ctx,
    (-hw + splitX) * 0.5,
    -28,
    Math.min((splitX + hw) * 0.48, hh * 0.68),
    Math.min((splitX + hw) * 0.24, hh * 0.34),
    0.26 + t60 * 0.14,
    palette.accent,
    palette.accent2,
    t60,
    0.58
  );

  ctx.strokeStyle = hexToRgba(palette.muted, 0.38);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(splitX, -hh + 18);
  ctx.lineTo(splitX, -hh + 18 + (node.h - 36) * smoothstep(0.06, 0.85, enterP));
  ctx.stroke();

  const compCx = (-hw + splitX) * 0.5;
  const compCy = -28;
  const compR = Math.min((splitX + hw) * 0.36, hh * 0.52);

  drawOrbitalDialWidget(
    ctx,
    compCx,
    compCy,
    compR * 0.96,
    t60,
    audio,
    palette.accent,
    palette.accent2,
    palette.muted
  );
  drawAnimatedCalloutLeader(
    ctx,
    compCx + compR * 0.65,
    compCy - compR * 0.65,
    splitX - 24,
    -hh + 30,
    splitX - 78,
    "GYRO",
    palette.accent,
    palette.ink,
    enterP
  );

  ctx.save();
  ctx.strokeStyle = hexToRgba(palette.accent, 0.6);
  ctx.lineWidth = 1.2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.arc(compCx, compCy, compR * (1 + audio.subBass * 0.06), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = hexToRgba(palette.muted, 0.45);
  ctx.beginPath();
  ctx.arc(compCx, compCy, compR * 0.65, 0, Math.PI * 2);
  ctx.stroke();

  const az = t60 * 0.65 + node.index * 0.9;
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(compCx, compCy);
  ctx.lineTo(compCx + Math.cos(az) * compR, compCy + Math.sin(az) * compR);
  ctx.stroke();

  drawOriginiumRhombus(ctx, compCx, compCy, compR * 0.34, {
    stroke: palette.accent2,
    innerStroke: palette.accent,
    lineWidth: 1.4,
  });
  ctx.restore();

  ctx.fillStyle = palette.muted;
  ctx.font = buildArkFont("MONO_DATA", 13, 600);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const coordX = -hw + 24;
  ctx.fillText(`X: ${node.x >= 0 ? "+" : ""}${Math.round(node.x)}u`, coordX, hh - 108);
  ctx.fillText(`Y: ${node.y >= 0 ? "+" : ""}${Math.round(node.y)}u`, coordX, hh - 88);
  const azDeg = ((((az * 180) / Math.PI) % 360) + 360) % 360;
  ctx.fillText(`AZ: ${azDeg.toFixed(1).padStart(5, "0")}°`, coordX, hh - 68);
  ctx.fillStyle = palette.accent;
  ctx.fillText(`RMS: ${(audio.energy * 100).toFixed(0).padStart(2, "0")}%`, coordX, hh - 46);

  const rightX = splitX + 34;
  const rightW = hw - splitX - 64;

  ctx.fillStyle = palette.accent2;
  ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T6, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`${style.codePrefix} // TELEMETRY · ${node.codeTag}`, rightX, -hh + 24);

  const oscY = hh - 126;
  const maxTextBottom = oscY - 18;
  const lyricTop = -hh + 74;
  const lyricSize = ARK_TYPE_SCALE.T2 * 0.8;
  const lyricFont = buildArkFont(
    isCjkDominant(node.text) ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    lyricSize,
    fontWeightPrimary
  );
  const lineH = ARK_TYPE_SCALE.T2 * 0.96;
  const hero = getHeroWord(node);
  const wrapped = wrapArkLinesWithUnits(
    ctx,
    measureCache,
    lyricFont,
    node.text,
    node.wordUnits,
    rightW,
    2,
    hero,
    1.22,
    letterSpacingEm
  );
  // Clamp vertical stack so headline + translation NEVER collide with oscilloscope
  const reserveTrans = node.translation ? 28 : 0;
  const availH = Math.max(lineH, maxTextBottom - lyricTop - reserveTrans);
  const clampedLineH = Math.min(lineH, availH / Math.max(1, wrapped.length));
  const headlineStartY = lyricTop + clampedLineH * 0.42;

  wrapped.forEach((line, idx) => {
    const lineY = Math.min(maxTextBottom - reserveTrans - 10, headlineStartY + idx * clampedLineH);
    drawWordUnitKineticLine(rc, style, {
      text: line.text,
      heroWord: hero,
      x: rightX,
      y: lineY,
      maxWidth: rightW,
      baseFontSize: lyricSize,
      align: "left",
      heroScale: 1.22,
      lineUnits: line.units,
    });
  });

  if (node.translation) {
    const lastLineY = headlineStartY + Math.max(0, wrapped.length - 1) * clampedLineH;
    const transY = clamp(lastLineY + clampedLineH * 0.72, lyricTop + 24, maxTextBottom - 8);
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      rightX,
      transY,
      rightW,
      "left",
      node.index
    );
  }
  const oscH = 88;
  // Floating borderless oscilloscope datum + flowing orbital silk baseline
  ctx.strokeStyle = hexToRgba(palette.muted, 0.35);
  ctx.lineWidth = 1;
  drawFlowingSilkRibbon(
    ctx,
    rightX,
    oscY + oscH + 4,
    rightX + rightW,
    oscY + oscH + 4,
    6,
    palette.accent,
    palette.accent2,
    t60,
    0.42
  );

  ctx.beginPath();
  ctx.moveTo(rightX, oscY + oscH * 0.5);
  ctx.lineTo(rightX + rightW, oscY + oscH * 0.5);
  ctx.stroke();

  const wave = audio.synthWave;
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2 + audio.high * 1.2;
  ctx.beginPath();
  for (let i = 0; i < wave.length; i += 1) {
    const px = rightX + (i / (wave.length - 1)) * rightW;
    const py = oscY + oscH * 0.5 - wave[i]! * (oscH * 0.42);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.fillStyle = palette.accent2;
  ctx.fillRect(rightX, oscY + oscH + 8, rightW * rev, 4);
}

// ---------------------------------------------------------------------------
// 7. PRTS_DECODE_STREAM — Style-Native 12fps Terminal Cipher Decode
// ---------------------------------------------------------------------------

function renderPrtsDecodeStream(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t60, t12, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const enterP = rc.reducedMotion ? 1 : smoothstep(0, 0.42, Math.max(0, lifecycle.elapsed));

  // V17 Open Holographic Cinema Cipher Stage (ZERO opaque drawChamferRect box, ZERO 34px solid bar, ZERO square gauge blocks!)
  drawSculptedCornerFlourish(
    ctx,
    -hw + 8,
    -hh + 8,
    36,
    1,
    1,
    "crystalline-facet",
    palette.accent,
    palette.accent2,
    t60,
    0.85 * enterP
  );
  drawSculptedCornerFlourish(
    ctx,
    hw - 8,
    hh - 8,
    36,
    -1,
    -1,
    "crystalline-facet",
    palette.accent,
    palette.accent2,
    t60,
    0.85 * enterP
  );
  drawOrbitalAstrolabeArc(
    ctx,
    hw * 0.24,
    0,
    Math.min(hw * 0.56, hh * 0.92),
    Math.min(hw * 0.24, hh * 0.44),
    -0.24,
    palette.accent2,
    palette.accent,
    t60 * 0.7,
    0.26 * enterP
  );

  // Sleek calligraphic cipher header hairline + diamond beacon
  const headerW = (node.w - 72) * smoothstep(0, 0.55, enterP);
  drawCalligraphicBrushDivider(
    ctx,
    -hw + 36 + headerW * 0.5,
    -hh + 34,
    headerW,
    palette.accent,
    palette.accent2,
    t60,
    0.76
  );
  ctx.fillStyle = palette.accent;
  ctx.font = buildArkFont("MONO_DATA", 13.5, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`> ${style.codePrefix}_DECODE.EXEC  ::  ${node.codeTag}`, -hw + 38, -hh + 18);

  const effectiveStepFps = clamp(rc.boilFps ?? 12, 1, 60);
  const stepIndex = Math.floor(t12 * effectiveStepFps);
  const cjk = isCjkDominant(node.text);
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    ARK_TYPE_SCALE.T2 * 0.86,
    700
  );
  const maxTextW = Math.max(180, node.w - 110);
  const wrapped = wrapArkLines(ctx, measureCache, font, node.text, maxTextW, 2);
  const fullGraphemes = segmentLyricFilmGraphemes(wrapped.join("\n"));
  const decodedAll = decodeArkStreamText(fullGraphemes, rev, node.seed, stepIndex);
  const decodedLines = decodedAll.split("\n");

  ctx.font = font;
  ctx.fillStyle = palette.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const lineH = ARK_TYPE_SCALE.T2 * 1.1;
  const baseY = -((wrapped.length - 1) * lineH) * 0.5 - 6;

  decodedLines.forEach((line, idx) => {
    const py = baseY + idx * lineH;
    ctx.fillText(line, -hw + 44, py, maxTextW);

    // Sleek razor-thin luminous vertical caret instead of chunky 16px square block
    if (idx === decodedLines.length - 1 && Math.floor(t60 * 5) % 2 === 0) {
      const tw = Math.min(maxTextW, measureCached(ctx, measureCache, font, line));
      const cursorX = Math.min(hw - 36, -hw + 52 + tw);
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cursorX, py - ARK_TYPE_SCALE.T2 * 0.38);
      ctx.lineTo(cursorX, py + ARK_TYPE_SCALE.T2 * 0.38);
      ctx.stroke();
      ctx.fillStyle = palette.ink;
    }
  });

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      -hw + 44,
      hh - 88,
      node.w - 260,
      "left",
      node.index
    );
  }

  // Luminous diamond signal constellation instead of 8 square 16x26 meter blocks
  const gaugeX = hw - 200;
  const gaugeY = hh - 42;
  const lit = Math.round(
    clamp(audio.energy * 1.4 + audio.beatPulse * 0.35 + audio.snarePulse * 0.25, 0.12, 1) * 8
  );
  for (let i = 0; i < 8; i += 1) {
    const gx = gaugeX + i * 21;
    const isLit = i < lit;
    const dr = isLit ? 4.8 + (i >= 6 ? 1.2 : 0) : 2.6;
    ctx.fillStyle = isLit
      ? i >= 6
        ? palette.danger
        : palette.accent
      : hexToRgba(palette.muted, 0.32);
    ctx.beginPath();
    ctx.moveTo(gx, gaugeY - dr);
    ctx.lineTo(gx + dr * 1.15, gaugeY);
    ctx.lineTo(gx, gaugeY + dr);
    ctx.lineTo(gx - dr * 1.15, gaugeY);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = palette.muted;
  ctx.font = buildArkFont("MONO_DATA", 11.5, 600);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(
    `DECODE ${Math.round(rev * 100)}% // ${Math.round(effectiveStepFps)}FPS STREAM`,
    -hw + 44,
    gaugeY
  );
}

// ---------------------------------------------------------------------------
// 8. MSR_SYNESTHESIA_WAVE — 32 Variable-Width Barcode Spectrum + 45° Ribbon
// ---------------------------------------------------------------------------

function renderMsrSynesthesiaWave(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);

  // De-boxed top & bottom structural rails (open left/right breathing room)
  ctx.strokeStyle = hexToRgba(palette.ink, 0.32);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-hw + 20, -hh + 8);
  ctx.lineTo(hw - 20, -hh + 8);
  ctx.moveTo(-hw + 20, hh - 10);
  ctx.lineTo(hw - 20, hh - 10);
  ctx.stroke();

  const plotX = -hw + 44;
  const plotW = node.w - 88;
  const plotBottom = hh - 74;
  const plotMaxH = node.h - 150;

  let weightSum = 0;
  const weights: number[] = [];
  for (let i = 0; i < 32; i += 1) {
    const w = 0.55 + hash2D(node.seed + i * 19, 41) * 1.15;
    weights.push(w);
    weightSum += w;
  }

  let cursor = plotX;
  for (let i = 0; i < 32; i += 1) {
    const slotW = (weights[i]! / weightSum) * plotW;
    const barW = Math.max(3, slotW * 0.72);
    const val = audio.bars32[i] ?? 0.1;
    const peak = audio.peaks32[i] ?? val;
    const barH = Math.max(8, val * plotMaxH);
    const peakY = plotBottom - Math.max(10, peak * plotMaxH);

    ctx.fillStyle =
      i % 7 === 0
        ? hexToRgba(palette.accent, 0.82)
        : i % 5 === 0
          ? hexToRgba(palette.accent2, 0.75)
          : hexToRgba(palette.ink, 0.34);
    ctx.fillRect(cursor, plotBottom - barH, barW, barH);

    ctx.fillStyle = palette.danger;
    ctx.fillRect(cursor, peakY - 4, barW, 4);

    cursor += slotW;
  }

  drawRulerScale(ctx, plotX, plotBottom + 10, plotW, {
    vertical: false,
    tickStep: Math.max(24, plotW / 24),
    majorEvery: 4,
    color: hexToRgba(palette.muted, 0.75),
    accentColor: palette.accent,
    cursorNorm: clamp(audio.centroid + audio.snarePulse * 0.08, 0, 1),
    labelPrefix: "HZ-",
    showLabels: true,
  });

  const ribbonW = node.w * 0.86;
  const ribbonH = 116;
  const ribbonX = -ribbonW * 0.5;
  const ribbonY = -ribbonH * 0.5 - 12;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ribbonX + 42, ribbonY);
  ctx.lineTo(ribbonX + ribbonW, ribbonY);
  ctx.lineTo(ribbonX + ribbonW - 42, ribbonY + ribbonH);
  ctx.lineTo(ribbonX, ribbonY + ribbonH);
  ctx.closePath();
  ctx.fillStyle = palette.accent;
  ctx.fill();
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const cjk = isCjkDominant(node.text);
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : "LATIN_COND",
    ARK_TYPE_SCALE.T2 * 0.86,
    900,
    !cjk && style.fontItalicHero
  );
  const lines = wrapArkLines(ctx, measureCache, font, node.text, ribbonW - 120, 1);
  ctx.font = font;
  ctx.fillStyle = palette.isLight ? palette.bg : "#111315";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const line = lines[0] ?? node.text;
  const chars = segmentLyricFilmGraphemes(line);
  const shown = chars.slice(0, Math.max(1, Math.ceil(chars.length * rev))).join("");
  ctx.fillText(shown, 0, ribbonY + ribbonH * 0.5, ribbonW - 110);
  ctx.restore();

  ctx.fillStyle = palette.ink;
  ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T6, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`${style.codePrefix} // SYNESTHESIA 32-CH  ·  ${node.codeTag}`, -hw + 44, -hh + 18);
}

// ---------------------------------------------------------------------------
// 9. CONSTRUCTIVIST_SLASH — Borderless 45° Constructivist Giant Blade
// ---------------------------------------------------------------------------

function renderConstructivistSlash(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, measureCache, reducedMotion } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const hero = getHeroWord(node);
  const snare = reducedMotion ? 0 : audio.snarePulse;

  // 45° constructivist razor blade slicing behind typography (zero border box!)
  const bladeSlide = (1 - smoothstep(0, 0.55, rev)) * 180;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-hw * 0.22 - bladeSlide, hh + 24);
  ctx.lineTo(-hw * 0.22 + 128 - bladeSlide, hh + 24);
  ctx.lineTo(hw * 0.36 + 128 - bladeSlide, -hh - 24);
  ctx.lineTo(hw * 0.36 - bladeSlide, -hh - 24);
  ctx.closePath();
  ctx.fillStyle = hexToRgba(palette.accent, palette.isLight ? 0.2 : 0.18 + snare * 0.14);
  ctx.fill();

  // Sharp diagonal crimson/accent laser hairline
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 3 + snare * 3.5;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.3 - bladeSlide * 0.5, hh + 12);
  ctx.lineTo(hw * 0.28 - bladeSlide * 0.5, -hh - 12);
  ctx.stroke();
  ctx.restore();

  // Dynamic Hero Keyword rising out of the slash with compact-height safe vertical budget
  const heroCjk = isCjkDominant(hero);
  const heroSize = clamp(node.h * 0.22, 48, 96);
  const heroY = -hh + 44 + heroSize * 0.52;
  const heroBottom = heroY + heroSize * 0.56;
  const heroFont = buildArkFont(
    heroCjk ? style.fontPrimaryCjk : "LATIN_COND",
    heroSize,
    900,
    !heroCjk && style.fontItalicHero
  );
  const heroEnter = smoothstep(0, 0.65, rev);
  ctx.save();
  ctx.font = heroFont;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  if (snare > 0.08) {
    ctx.strokeStyle = hexToRgba(palette.accent, 0.65 * snare);
    ctx.lineWidth = 2.2;
    ctx.strokeText(hero, -hw + 36 + snare * 18, heroY - snare * 8, node.w * 0.88);
  }
  ctx.fillStyle = palette.ink;
  ctx.globalAlpha *= heroEnter;
  ctx.fillText(hero, -hw + 28 + (1 - heroEnter) * -90, heroY, node.w * 0.9);
  ctx.restore();

  // Secondary full lyric line strictly clamped inside [heroBottom + 16, hh - 54]
  const bodyTop = heroBottom + 16;
  const bodyMaxBot = hh - 54;
  const availBodyH = Math.max(48, bodyMaxBot - bodyTop);
  const cjk = isCjkDominant(node.text);
  const bodySize = clamp(Math.min(ARK_TYPE_SCALE.T2 * 0.82, availBodyH * 0.36), 22, 52);
  const { fontWeightPrimary, letterSpacingEm } = resolveStyleTypographyParams(style);
  const bodyFont = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    bodySize,
    fontWeightPrimary
  );
  const lines = wrapArkLines(
    ctx,
    measureCache,
    bodyFont,
    node.text,
    node.w * 0.72,
    2,
    letterSpacingEm
  );
  const lineH = Math.min(bodySize * 1.22, availBodyH / Math.max(1, lines.length));
  const bodyP = smoothstep(0.18, 0.92, rev);
  ctx.save();
  ctx.globalAlpha *= bodyP;
  ctx.font = bodyFont;
  ctx.fillStyle = hexToRgba(palette.ink, 0.92);
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  lines.forEach((line, idx) => {
    ctx.fillText(
      line,
      hw - 24 + (1 - bodyP) * 70,
      Math.min(bodyMaxBot - lineH, bodyTop + idx * lineH),
      node.w * 0.74
    );
  });
  ctx.restore();

  drawDiagonalHatchBand(ctx, -hw + 28, hh - 36, 110, 10, hexToRgba(palette.accent, 0.32), 10, 1.1);
  if (style.hudMode === "tactical") {
    drawDataMatrix2D(
      ctx,
      -hw + 148,
      hh - 42,
      22,
      node.seed + 7,
      palette.ink,
      palette.accent,
      Math.floor(rc.t12 * 12)
    );
  } else {
    drawFlowingSilkRibbon(
      ctx,
      -hw + 144,
      hh - 30,
      -hw + 260,
      hh - 34,
      7,
      palette.accent,
      palette.accent2,
      rc.t60,
      0.48
    );
  }
  drawStyleOrnamentDivider(ctx, -hw + 28, -hh + 34, node.w * 0.48, style, rev, rc.t60);
  drawStyleNativeMarginOrnament(ctx, style, palette, hw - 64, -hh + 62, 22, rc.t60, node.seed);

  // Translation + editorial folio rule
  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      hw - 24,
      hh - 20,
      node.w * 0.72,
      "right",
      node.index
    );
  }

  ctx.fillStyle = palette.accent;
  ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T6, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`${node.codeTag} // ${style.shortName}`, -hw + 28, -hh + 14);
  drawRegistrationCross(ctx, hw - 26, -hh + 22, 11, 4, palette.accent, 1.4);
}

// ---------------------------------------------------------------------------
// 10. MONUMENTAL_MASK_REVEAL — Swiss Baseline Clip + 3-Layer Hollow Echoes
// ---------------------------------------------------------------------------

function renderMonumentalMaskReveal(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, measureCache, reducedMotion } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const cjk = isCjkDominant(node.text);
  const fontSize = ARK_TYPE_SCALE.T1 * 0.94;
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : "LATIN_COND",
    fontSize,
    900,
    !cjk && style.fontItalicHero
  );
  const lines = wrapArkLines(ctx, measureCache, font, node.text, node.w - 80, 2);
  const lineH = fontSize * 1.15;
  const baseY = -((lines.length - 1) * lineH) * 0.5 - 12;

  // 3-layer hollow outline echo trails breathing with subBass & snarePulse
  const spread = reducedMotion ? 8 : 14 + audio.subBass * 28 + audio.snarePulse * 24;
  ctx.save();
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let layer = 3; layer >= 1; layer -= 1) {
    const offsetY = layer * spread * 0.72;
    ctx.strokeStyle = hexToRgba(
      layer === 1 ? palette.accent : palette.ink,
      (palette.isLight ? 0.24 : 0.22) / layer
    );
    ctx.lineWidth = layer === 1 ? 1.8 : 1.1;
    lines.forEach((line, idx) => {
      ctx.strokeText(line, 0, baseY + idx * lineH - offsetY, node.w - 72);
    });
  }
  ctx.restore();

  // Swiss baseline horizontal clip mask: giant typography rises smoothly from below the rule
  const baselineY = baseY + (lines.length - 1) * lineH + lineH * 0.56;
  const riseP = smoothstep(0, 0.72, rev);
  const riseOffset = (1 - riseP) * (lineH * 1.25);

  ctx.save();
  ctx.beginPath();
  ctx.rect(-hw, -hh, node.w, baselineY + hh);
  ctx.clip();

  ctx.font = font;
  ctx.fillStyle = palette.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((line, idx) => {
    ctx.fillText(line, 0, baseY + idx * lineH + riseOffset, node.w - 72);
  });
  ctx.restore();

  // Razor-sharp Swiss datum baseline with animated accent cursor
  ctx.strokeStyle = hexToRgba(palette.ink, 0.75);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-hw + 24, baselineY);
  ctx.lineTo(hw - 24, baselineY);
  ctx.stroke();

  const barW = (node.w - 48) * rev;
  ctx.fillStyle = palette.accent;
  ctx.fillRect(-hw + 24, baselineY - 2, barW, 4);

  // Translation & metadata cleanly docked beneath the baseline
  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      -hw + 24,
      baselineY + 26,
      node.w * 0.68,
      "left",
      node.index
    );
  } else {
    ctx.fillStyle = palette.muted;
    ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T5, 600);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(`${style.actTitle} // ${node.subLabel}`, -hw + 24, baselineY + 18, node.w * 0.68);
  }

  ctx.fillStyle = palette.accent;
  ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T6, 700);
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText(node.codeTag, hw - 24, baselineY + 20);
}

// ---------------------------------------------------------------------------
// 11. SPLIT_EDITORIAL_SPREAD — 42:58 Magazine Bleed Spread + Cover Art Plate
// ---------------------------------------------------------------------------

function renderSplitEditorialSpread(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const enterP = rc.reducedMotion ? 1 : smoothstep(0, 0.42, Math.max(0, lifecycle.elapsed));
  const splitX = -hw + node.w * 0.42;

  // Left 42%: Style-Native Aperture Media Plate + Animated AE Corner Lock Brackets
  const plateX = -hw + 12;
  const plateY = -hh + 16;
  const plateW = splitX - plateX - 26;
  const plateH = node.h - 32;

  drawApertureMediaPlate(rc, style, plateX, plateY, plateW, plateH);
  drawOrbitalAstrolabeArc(
    ctx,
    plateX + plateW * 0.5,
    plateY + plateH * 0.5,
    plateW * 0.58,
    plateH * 0.34,
    -0.22 + rc.t60 * 0.1,
    palette.accent,
    palette.accent2,
    rc.t60,
    0.44
  );
  drawFlowingSilkRibbon(
    ctx,
    splitX - 6,
    -hh + 28,
    splitX + 6,
    hh - 28,
    10,
    palette.accent,
    palette.accent2,
    rc.t60,
    0.42
  );
  drawWaxSealStamp(
    ctx,
    plateX + plateW - 14,
    plateY + plateH - 14,
    18,
    style.sealGlyph,
    palette.accent,
    palette.bg,
    -0.12
  );

  // Right 58%: Open Borderless Editorial Typography Spread
  const rightX = splitX + 18;
  const rightW = hw - rightX - 18;

  // Top hairline (staggered draw-in) & section folio
  const ruleP = smoothstep(0.06, 0.86, enterP);
  ctx.strokeStyle = hexToRgba(palette.ink, 0.55);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(rightX, -hh + 20);
  ctx.lineTo(rightX + (hw - 18 - rightX) * ruleP, -hh + 20);
  ctx.stroke();
  drawStyleOrnamentDivider(ctx, rightX, -hh + 48, rightW, style, rev, rc.t60);
  drawStyleNativeMarginOrnament(ctx, style, palette, hw - 48, -hh + 72, 22, rc.t60, node.seed);

  ctx.fillStyle = palette.accent;
  ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T6, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`${node.codeTag}  ·  ${style.actSubtitle}`, rightX, -hh + 32, rightW);

  // Oversized Hero Keyword header (dynamic height budget)
  const hero = getHeroWord(node);
  const heroCjk = isCjkDominant(hero);
  const heroSize = clamp(node.h * 0.14, 34, 68);
  const heroY = -hh + 58;
  const heroBottom = heroY + heroSize * 1.12;
  ctx.save();
  ctx.font = buildArkFont(
    heroCjk ? style.fontPrimaryCjk : "LATIN_COND",
    heroSize,
    900,
    !heroCjk && style.fontItalicHero
  );
  ctx.fillStyle = palette.accent;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const heroSlide = (1 - smoothstep(0, 0.5, rev)) * 38;
  ctx.fillText(hero, rightX + heroSlide, heroY, rightW);
  ctx.restore();

  // Primary full lyric below hero keyword: clean vertical zone budget <= 2 lines strictly above hh - 64
  const bodyTop = heroBottom + 14;
  const bodyMaxBot = hh - 74;
  const availBodyH = Math.max(52, bodyMaxBot - bodyTop);
  const cjk = isCjkDominant(node.text);
  const { fontWeightPrimary, letterSpacingEm } = resolveStyleTypographyParams(style);
  const bodySize = clamp(Math.min(ARK_TYPE_SCALE.T2 * 0.8, availBodyH * 0.34), 22, 52);
  const bodyFont = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    bodySize,
    fontWeightPrimary,
    !cjk && style.fontItalicHero
  );
  const wrapped = wrapArkLinesWithUnits(
    ctx,
    measureCache,
    bodyFont,
    node.text,
    node.wordUnits,
    rightW,
    2,
    hero,
    1.28,
    letterSpacingEm
  );
  const lineH = Math.min(bodySize * 1.28, availBodyH / Math.max(1, wrapped.length));
  wrapped.forEach((line, idx) => {
    drawWordUnitKineticLine(rc, style, {
      text: line.text,
      heroWord: hero,
      x: rightX,
      y: Math.min(bodyMaxBot - lineH * 0.45, bodyTop + lineH * 0.5 + idx * lineH),
      maxWidth: rightW,
      baseFontSize: bodySize,
      align: "left",
      heroScale: 1.28,
      lineUnits: line.units,
    });
  });

  // Bottom hairline, subtle editorial hatch & translation
  drawDiagonalHatchBand(ctx, hw - 96, hh - 74, 78, 8, hexToRgba(palette.accent, 0.28), 10, 1.0);
  ctx.strokeStyle = hexToRgba(palette.muted, 0.42);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(rightX, hh - 64);
  ctx.lineTo(hw - 18, hh - 64);
  ctx.stroke();

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      rightX,
      hh - 42,
      rightW,
      "left",
      node.index
    );
  }
}

// ---------------------------------------------------------------------------
// 12. TOPOGRAPHIC_INK_STELE — Borderless Vertical Monument + Cinnabar Block + Living Seal
// ---------------------------------------------------------------------------

function renderTopographicInkStele(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t12, reducedMotion } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const hero = getHeroWord(node);

  // Subtle topographic contour watermark behind vertical typography (zero box!)
  ctx.save();
  ctx.strokeStyle = hexToRgba(palette.accent2, palette.isLight ? 0.22 : 0.24);
  ctx.lineWidth = 1.2;
  for (let k = 1; k <= 4; k += 1) {
    const r = 90 * k * (1 + audio.subBass * 0.04);
    ctx.beginPath();
    for (let a = 0; a <= 32; a += 1) {
      const th = (a / 32) * Math.PI * 2;
      const warp = 1 + 0.12 * Math.sin(th * 3 + node.seed + k);
      const px = Math.cos(th) * r * 0.82 * warp;
      const py = Math.sin(th) * r * 1.15 * warp;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();

  // Thin vertical architectural margin guide lines
  ctx.strokeStyle = hexToRgba(palette.muted, 0.35);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-hw + 36, -hh + 24);
  ctx.lineTo(-hw + 36, hh - 24);
  ctx.moveTo(hw - 36, -hh + 24);
  ctx.lineTo(hw - 36, hh - 24);
  ctx.stroke();

  // Multi-column vertical monument inscription (CJK vertical columns; non-CJK rotated preserving spaces)
  const isCjk = isCjkDominant(node.text);
  const { fontWeightPrimary } = resolveStyleTypographyParams(style);
  if (isCjk) {
    const compactText = node.text.replace(/\s+/g, "");
    const graphemes = segmentLyricFilmGraphemes(compactText);
    const heroSpan = findUniqueHeroSpan(compactText, hero.replace(/\s+/g, ""));
    const heroFlags: boolean[] = [];
    let gOff = 0;
    for (const g of graphemes) {
      const gEnd = gOff + g.length;
      heroFlags.push(Boolean(heroSpan && gOff < heroSpan.end && gEnd > heroSpan.start));
      gOff = gEnd;
    }

    const maxPerCol = 9;
    const colCount = Math.max(1, Math.min(3, Math.ceil(graphemes.length / maxPerCol)));
    const perCol = Math.max(1, Math.ceil(graphemes.length / colCount));
    const spanH = node.h - 160;
    const glyphSize = clamp(Math.floor((spanH / Math.max(4, perCol)) * 0.8), 32, 66);
    const glyphStep = Math.min(glyphSize * 1.22, spanH / Math.max(1, perCol));

    ctx.font = buildArkFont(style.fontPrimaryCjk, glyphSize, fontWeightPrimary);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const visibleCount = Math.ceil(graphemes.length * rev);
    for (let i = 0; i < visibleCount; i += 1) {
      const col = Math.floor(i / perCol);
      const row = i % perCol;
      const colItems = Math.min(perCol, graphemes.length - col * perCol);
      const gx = ((colCount - 1) * 0.5 - col) * (glyphSize * 1.56);
      const gy = -24 - (colItems - 1) * glyphStep * 0.5 + row * glyphStep;
      const ch = graphemes[i]!;
      const isHeroChar = heroFlags[i] ?? false;

      if (isHeroChar) {
        ctx.fillStyle = palette.accent;
        ctx.fillRect(
          gx - glyphSize * 0.54,
          gy - glyphSize * 0.54,
          glyphSize * 1.08,
          glyphSize * 1.08
        );
        ctx.fillStyle = palette.isLight ? palette.bg : "#FAF9F6";
      } else {
        ctx.fillStyle = palette.ink;
      }
      ctx.fillText(ch, gx, gy);
    }
  } else {
    const latinText = node.text.trim();
    const graphemes = segmentLyricFilmGraphemes(latinText);
    const shown = graphemes.slice(0, Math.max(1, Math.ceil(graphemes.length * rev))).join("");
    ctx.save();
    ctx.translate(0, -16);
    ctx.rotate(-Math.PI * 0.5);
    ctx.font = buildArkFont(style.fontPrimaryLatin, 44, fontWeightPrimary, style.fontItalicHero);
    ctx.fillStyle = palette.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(shown, 0, 0, node.h - 150);
    ctx.restore();
  }

  // V14 Living Carved Round Cinnabar Medallion Seal (replaces boxy square fillRect/strokeRect)
  const sealStep = Math.floor(t12 * 12);
  const sealJitX = reducedMotion ? 0 : (hash2D(node.seed + 7, sealStep) - 0.5) * 1.8;
  const sealJitY = reducedMotion ? 0 : (hash2D(node.seed + 19, sealStep) - 0.5) * 1.8;
  const sealCx = -hw + 80 + sealJitX;
  const sealCy = hh - 84 + sealJitY;
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(sealCx, sealCy, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = palette.bg;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(sealCx, sealCy, 20.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#FAF9F6";
  ctx.font = buildArkFont(style.fontPrimaryCjk, 18, 900);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(style.sealGlyph, sealCx, sealCy);

  drawWaxSealStamp(ctx, hw - 68, -hh + 56, 20, style.sealGlyph, palette.accent, palette.bg, 0.1);
  drawStyleNativeMarginOrnament(ctx, style, palette, -hw + 76, -hh + 60, 22, rc.t60, node.seed);
  drawStyleOrnamentDivider(
    ctx,
    -hw + 114,
    hh - 52,
    Math.max(120, node.w - 166),
    style,
    rev,
    rc.t60
  );

  // Horizontal translation / survey caption along bottom
  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      hw - 48,
      hh - 34,
      node.w - 170,
      "right",
      node.index,
      undefined,
      rev,
      rc.t60
    );
  }
}

// ---------------------------------------------------------------------------
// 13. KINETIC_TRACKING_RING — Elastic Tracking Giant Type + Orbital Ring + Wave Slice
// ---------------------------------------------------------------------------

function renderKineticTrackingRing(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t60, reducedMotion, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const enterP = reducedMotion ? 1 : smoothstep(0, 0.42, Math.max(0, lifecycle.elapsed));
  const { fontWeightHero } = resolveStyleTypographyParams(style);

  // Rotating circular orbital telemetry ring behind center display
  const ringR = Math.min(hw, hh) * 0.86 * (1 + audio.subBass * 0.05);
  const rot = reducedMotion ? 0 : t60 * 0.35;

  drawStyleNativeMarginOrnament(ctx, style, palette, hw - 58, hh - 56, 22, t60, node.seed);
  drawOrbitalDialWidget(
    ctx,
    -hw + 54,
    -hh + 50,
    22,
    t60,
    audio,
    palette.accent,
    palette.accent2,
    palette.muted
  );
  drawAnimatedCalloutLeader(
    ctx,
    ringR * 0.68,
    -ringR * 0.56,
    hw - 104,
    -hh + 58,
    hw - 28,
    "TRACK",
    palette.accent,
    palette.ink,
    enterP
  );

  ctx.save();
  ctx.strokeStyle = hexToRgba(palette.accent2, 0.45);
  ctx.lineWidth = 1.4;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, rot, rot + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = hexToRgba(palette.accent, 0.65);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, ringR * 0.78, -rot * 1.4, -rot * 1.4 + Math.PI * 0.68);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, ringR * 0.78, -rot * 1.4 + Math.PI, -rot * 1.4 + Math.PI * 1.68);
  ctx.stroke();

  // Radial perimeter degree ticks (24 ticks)
  ctx.strokeStyle = hexToRgba(palette.muted, 0.55);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i < 24; i += 1) {
    const a = rot + (i / 24) * Math.PI * 2;
    const len = i % 6 === 0 ? 14 : 6;
    ctx.moveTo(Math.cos(a) * (ringR - len), Math.sin(a) * (ringR - len));
    ctx.lineTo(Math.cos(a) * (ringR + 4), Math.sin(a) * (ringR + 4));
  }
  ctx.stroke();
  ctx.restore();

  // Center horizontal live audio waveform slicing line
  const wave = audio.synthWave;
  ctx.save();
  ctx.strokeStyle = hexToRgba(palette.accent, 0.72);
  ctx.lineWidth = 1.8 + audio.snarePulse * 1.6;
  ctx.beginPath();
  for (let i = 0; i < wave.length; i += 1) {
    const px = -hw + 32 + (i / (wave.length - 1)) * (node.w - 64);
    const py = wave[i]! * (38 + audio.energy * 36);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();

  // Elastic letter-spacing tightening giant display text with real measureCached per-grapheme widths & auto-scaled fontSize
  const graphemes = segmentLyricFilmGraphemes(node.text.trim());
  const cjk = isCjkDominant(node.text);
  const rowCount = graphemes.length > 22 ? 2 : 1;
  const splitIdx = rowCount === 2 ? Math.ceil(graphemes.length * 0.5) : graphemes.length;
  const rows: readonly (readonly string[])[] =
    rowCount === 2 ? [graphemes.slice(0, splitIdx), graphemes.slice(splitIdx)] : [graphemes];
  const longestRow = Math.max(...rows.map((r) => r.length), 6);

  let fontSize = clamp(
    Math.floor((node.w - 140) / (longestRow * (cjk ? 0.92 : 0.72))),
    rowCount === 2 ? 30 : 38,
    rowCount === 2 ? 58 : 80
  );
  const snapP = 1 - Math.pow(1 - smoothstep(0, 0.78, rev), 3);
  const desiredTrack = reducedMotion ? 2 : lerp(22, 2, snapP) + audio.snarePulse * 3;
  const maxRowWidth = Math.max(160, node.w - 96);

  const measureRow = (size: number, track: number) => {
    const f = buildArkFont(
      cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
      size,
      fontWeightHero,
      !cjk && style.fontItalicHero
    );
    const rowMetrics = rows.map((row) => {
      const gWidths = row.map((g) => measureCached(ctx, measureCache, f, g));
      const rawSum = gWidths.reduce((s, w) => s + w, 0);
      const total = rawSum + Math.max(0, row.length - 1) * track;
      return { gWidths, rawSum, total };
    });
    return { f, rowMetrics, maxTotal: Math.max(...rowMetrics.map((m) => m.total), 1) };
  };

  let layout = measureRow(fontSize, desiredTrack);
  if (layout.maxTotal > maxRowWidth) {
    const shrink = (maxRowWidth / layout.maxTotal) * 0.96;
    fontSize = clamp(Math.floor(fontSize * shrink), 20, 80);
    layout = measureRow(fontSize, desiredTrack * shrink);
  }

  ctx.save();
  ctx.font = layout.f;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const ringClean = node.text.trim();
  const ringHeroSpan = findUniqueHeroSpan(ringClean, getHeroWord(node));
  const rowH = Math.min(fontSize * 1.24, Math.max(32, (node.h - 110) / Math.max(1, rows.length)));
  let ringCharOffset = 0;

  rows.forEach((displayChars, rIdx) => {
    const rowY = (rIdx - (rows.length - 1) * 0.5) * rowH - 8;
    const rm = layout.rowMetrics[rIdx]!;
    const availForTrack = Math.max(0, maxRowWidth - rm.rawSum);
    const rowTrack =
      displayChars.length > 1
        ? Math.min(desiredTrack, availForTrack / (displayChars.length - 1))
        : 0;
    const totalW = rm.rawSum + Math.max(0, displayChars.length - 1) * rowTrack;
    let cursorX = -totalW * 0.5;

    displayChars.forEach((ch, idx) => {
      const gw = rm.gWidths[idx]!;
      const cx = cursorX + gw * 0.5;
      const cEnd = ringCharOffset + ch.length;
      const isHeroCh = Boolean(
        ringHeroSpan &&
        ch.trim().length > 0 &&
        ringCharOffset < ringHeroSpan.end &&
        cEnd > ringHeroSpan.start
      );
      ringCharOffset = cEnd;
      ctx.fillStyle = isHeroCh ? palette.accent : palette.ink;
      ctx.fillText(ch, cx, rowY);
      cursorX += gw + rowTrack;
    });
  });
  ctx.restore();

  drawLissajousScope(
    ctx,
    -hw + 56,
    hh - 54,
    30,
    18,
    t60,
    audio.energy,
    palette.muted,
    palette.accent
  );
  drawMicroTelemetryCluster(
    ctx,
    hw - 28,
    -hh + 22,
    [style.code, `TRK ${desiredTrack.toFixed(1)}U`],
    palette.accent,
    palette.muted,
    "right"
  );

  // Top & bottom orbital telemetry captions
  ctx.fillStyle = palette.muted;
  ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T6, 700);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(`${style.actTitle} // ${node.codeTag}`, 0, -hh + 18);

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      0,
      hh - 22,
      node.w - 80,
      "center",
      node.index
    );
  }
}

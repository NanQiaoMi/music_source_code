/**
 * Arknights / Hypergryph 8 Kinetic Typography Prototypes + Macro LOD (< 0.35 zoom).
 *
 * Prototypes:
 * 1. PRTS_DOSSIER          — Asymmetric 45° chamfer card + 6-swatch calibration + barcode + 12-bar meter
 * 2. SWISS_STAIRCASE       — Staggered giant staircase type + pre-baked 45° halftone + T0 ghost watermark
 * 3. VERTICAL_STELE        — 90° vertical monument inscription + horizontal counter-bar (State A & State B)
 * 4. POLARITY_SLAM         — Inverted monochrome slam block + 45° hazard stripes + <=36ms/1.5s-cooldown flash
 * 5. PORTAL_THROUGH_LETTER — Giant portal glyph + Originium rhombus (effFontPx [260,380] solid->stroke, [380,560] fade)
 * 6. LONE_TRAIL_TELEMETRY  — 38:62 dual-column Originium orbital compass + coordinates + synthWave oscilloscope
 * 7. PRTS_DECODE_STREAM    — 12fps Arknights ASCII/CJK cipher terminal decode + half-beat cursor + 8-bar gauge
 * 8. MSR_SYNESTHESIA_WAVE  — 32-band barcode-spectrum isomorphic bars + peak caps + 45° skewed lyric ribbon + ruler
 */

import type { ArkAudioFrame } from "./arknightsAudio";
import type { ArkNodeLifecycle } from "./arknightsCamera";
import {
  drawChamferRect,
  drawColorCalibrationStrip,
  drawCornerBrackets,
  drawCropMarks,
  drawDeterministicBarcode,
  drawDotMatrix,
  drawHazardStripeBand,
  drawOriginiumRhombus,
  drawRegistrationCross,
  drawRulerScale,
  fillHalftoneBlock,
} from "./arknightsGraphics";
import type { ArkCanvasNode } from "./arknightsPlanner";
import {
  ARK_TYPE_SCALE,
  type ArkPalette,
  buildArkFont,
  clamp,
  decodeArkStreamText,
  hash2D,
  hexToRgba,
  isCjkDominant,
  lerp,
  smoothstep,
} from "./arknightsTheme";
import { layoutHandwrittenPlainText, wrapHandwrittenPhrase } from "./handwrittenLayout";
import { segmentLyricFilmGraphemes } from "./lyricFilmComposition";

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

export interface ArkTextMeasureCache {
  fontEpoch: number;
  widths: Map<string, number>;
  lines: Map<string, string[]>;
}

export function createArkTextMeasureCache(fontEpoch: number): ArkTextMeasureCache {
  return {
    fontEpoch,
    widths: new Map(),
    lines: new Map(),
  };
}

function measureCached(
  ctx: CanvasRenderingContext2D,
  cache: ArkTextMeasureCache,
  font: string,
  text: string
): number {
  const key = `${font}\u0000${text}`;
  const hit = cache.widths.get(key);
  if (hit !== undefined) return hit;
  ctx.font = font;
  const w = ctx.measureText(text).width;
  if (cache.widths.size > 2000) cache.widths.clear();
  cache.widths.set(key, w);
  return w;
}

/** Wrap text cleanly using `handwrittenLayout.ts` (CJK punctuation-safe + balanced lines). */
function wrapArkLines(
  ctx: CanvasRenderingContext2D,
  cache: ArkTextMeasureCache,
  font: string,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const key = `${font}\u0000${Math.round(maxWidth)}\u0000${maxLines}\u0000${text}`;
  const cached = cache.lines.get(key);
  if (cached) return cached;

  const measure = (s: string) => measureCached(ctx, cache, font, s);
  const plainLines = layoutHandwrittenPlainText(text, Math.max(80, maxWidth), measure);
  const units = plainLines.flatMap((line) => line.items);
  const balanced = wrapHandwrittenPhrase(units, Math.max(80, maxWidth), null, maxLines);
  const resolved = balanced
    .map((line) =>
      line.items
        .map((item) => item.text)
        .join("")
        .trim()
    )
    .filter(Boolean);
  const finalLines = resolved.length > 0 ? resolved : [text];

  if (cache.lines.size > 600) cache.lines.clear();
  cache.lines.set(key, finalLines);
  return finalLines;
}

export interface ArkPrototypeRenderContext {
  ctx: CanvasRenderingContext2D;
  node: ArkCanvasNode;
  lifecycle: ArkNodeLifecycle;
  palette: ArkPalette;
  audio: ArkAudioFrame;
  t60: number;
  t12: number;
  boilFps?: number;
  camZoom: number;
  /** World-to-screen CSS scale factor (`worldBaseScale * camZoom`). */
  worldToScreenScale: number;
  measureCache: ArkTextMeasureCache;
  reducedMotion: boolean;
  polarityFlashAllowed: boolean;
}

// ---------------------------------------------------------------------------
// Entry Point (with LOD & Pre-arrival / Pre-lock / Active / Post-departure)
// ---------------------------------------------------------------------------

export function renderArknightsNode(rc: ArkPrototypeRenderContext): void {
  const { ctx, node, lifecycle, palette, camZoom, t60, t12, reducedMotion } = rc;
  const effectiveStepFps = clamp(rc.boilFps ?? 12, 1, 60);

  ctx.save();
  ctx.translate(node.x, node.y);
  if (node.rot !== 0) {
    ctx.rotate(node.rot);
  }

  // Subtle stepped micro-boil jitter on active tactical accents (disabled in reduced motion or 60fps smooth mode)
  const stepIdx = Math.floor(t12 * effectiveStepFps);
  const boilScale =
    !reducedMotion && lifecycle.phase === "active" && effectiveStepFps < 58 ? 1.4 : 0;
  const boilX = boilScale > 0 ? (hash2D(node.seed, stepIdx) - 0.5) * boilScale : 0;
  const boilY = boilScale > 0 ? (hash2D(node.seed + 53, stepIdx) - 0.5) * boilScale : 0;
  ctx.translate(boilX, boilY);

  // Macro Eagle-Eye LOD when camZoom < 0.35
  if (camZoom < LOD_SIMPLIFY_ZOOM_THRESHOLD) {
    renderNodeLod(rc);
    ctx.restore();
    return;
  }

  // Pre-arrival dormant blueprint wireframe
  if (lifecycle.phase === "pre-arrival") {
    renderDormantBlueprint(rc);
    ctx.restore();
    return;
  }

  ctx.globalAlpha = lifecycle.opacity;

  // Pre-lock targeting bracket snap animation [tStart - 0.24s, tStart)
  if (lifecycle.phase === "pre-lock") {
    renderDormantBlueprint(rc);
    const snap = 1 - Math.pow(1 - lifecycle.phaseProgress, 3);
    const pad = lerp(52, 8, snap);
    drawCornerBrackets(
      ctx,
      -node.w * 0.5 - pad,
      -node.h * 0.5 - pad,
      node.w + pad * 2,
      node.h + pad * 2,
      26,
      palette.accent,
      2.2
    );
    ctx.fillStyle = palette.accent;
    ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T6, 700);
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(`LOCKING // ${node.codeTag}`, -node.w * 0.5, -node.h * 0.5 - 10);
    ctx.restore();
    return;
  }

  // Active & Post-departure full prototype rendering
  switch (node.prototype) {
    case "PRTS_DOSSIER":
      renderPrtsDossier(rc);
      break;
    case "SWISS_STAIRCASE":
      renderSwissStaircase(rc);
      break;
    case "VERTICAL_STELE":
      renderVerticalStele(rc);
      break;
    case "POLARITY_SLAM":
      renderPolaritySlam(rc);
      break;
    case "PORTAL_THROUGH_LETTER":
      renderPortalThroughLetter(rc);
      break;
    case "LONE_TRAIL_TELEMETRY":
      renderLoneTrailTelemetry(rc);
      break;
    case "PRTS_DECODE_STREAM":
      renderPrtsDecodeStream(rc);
      break;
    case "MSR_SYNESTHESIA_WAVE":
      renderMsrSynesthesiaWave(rc);
      break;
  }

  // Permanent archival stamp once node transitions to post-departure
  if (lifecycle.phase === "post-departure") {
    ctx.save();
    ctx.globalAlpha = 0.72;
    const stampX = node.w * 0.5 - 148;
    const stampY = -node.h * 0.5 + 12;
    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(stampX, stampY, 136, 22);
    ctx.fillStyle = palette.muted;
    ctx.font = buildArkFont("MONO_DATA", 11, 700);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ARCHIVED // SEAL", stampX + 68, stampY + 11);
    ctx.restore();
  }

  // Active lock pulse indicator dot
  if (lifecycle.phase === "active" && Math.sin(t60 * 10) > -0.2) {
    ctx.fillStyle = palette.accent;
    ctx.fillRect(-node.w * 0.5 - 14, -node.h * 0.5, 6, 6);
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Macro LOD (< 0.35 zoom) & Pre-arrival Dormant Blueprint
// ---------------------------------------------------------------------------

function renderNodeLod(rc: ArkPrototypeRenderContext): void {
  const { ctx, node, lifecycle, palette } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const isActive = lifecycle.phase === "active";
  const isDone = lifecycle.phase === "post-departure";

  ctx.globalAlpha = isActive ? 0.96 : isDone ? 0.68 : 0.28;
  drawChamferRect(ctx, -hw, -hh, node.w, node.h, {
    chamfers: [32, 0, 32, 0],
    fill: isActive
      ? hexToRgba(palette.accent, 0.16)
      : hexToRgba(palette.surface, isDone ? 0.85 : 0.4),
    stroke: isActive ? palette.accent : isDone ? palette.ink : palette.muted,
    lineWidth: isActive ? 4 : 2.5,
    accentTab: isActive ? palette.accent : undefined,
  });

  // Bold architectural headline bar representing the poster block
  ctx.fillStyle = isActive ? palette.accent : isDone ? palette.ink : hexToRgba(palette.muted, 0.5);
  ctx.fillRect(-hw + 36, -24, node.w * 0.68, 22);
  ctx.fillStyle = hexToRgba(palette.muted, 0.55);
  ctx.fillRect(-hw + 36, 14, node.w * 0.42, 10);

  drawOriginiumRhombus(ctx, hw - 48, 0, 22, {
    stroke: isActive ? palette.accent : palette.muted,
    lineWidth: 2.5,
  });
}

function renderDormantBlueprint(rc: ArkPrototypeRenderContext): void {
  const { ctx, node, palette } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;

  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.setLineDash([10, 8]);
  drawChamferRect(ctx, -hw, -hh, node.w, node.h, {
    chamfers: [24, 0, 24, 0],
    stroke: palette.muted,
    lineWidth: 1.2,
  });
  ctx.setLineDash([]);
  drawRegistrationCross(ctx, -hw + 20, -hh + 20, 10, 3, palette.muted, 1);
  drawRegistrationCross(ctx, hw - 20, hh - 20, 10, 3, palette.muted, 1);
  ctx.fillStyle = palette.muted;
  ctx.font = buildArkFont("MONO_DATA", 13, 600);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`PENDING // ${node.codeTag}`, -hw + 36, -hh + 14);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 1. PRTS_DOSSIER — Chamfered Tactical File Card
// ---------------------------------------------------------------------------

function renderPrtsDossier(rc: ArkPrototypeRenderContext): void {
  const { ctx, node, lifecycle, palette, audio, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = lifecycle.revealProgress;

  drawCropMarks(ctx, -hw, -hh, node.w, node.h, 12, 18, hexToRgba(palette.muted, 0.6), 1.1);
  drawChamferRect(ctx, -hw, -hh, node.w, node.h, {
    chamfers: [32, 0, 32, 0],
    fill: hexToRgba(palette.surface, 0.94),
    stroke: hexToRgba(palette.ink, 0.42),
    lineWidth: 1.6,
    accentTab: palette.accent,
  });

  // Top classification header band
  ctx.fillStyle = hexToRgba(palette.ink, 0.08);
  ctx.fillRect(-hw + 34, -hh + 12, node.w - 48, 30);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(-hw + 34, -hh + 12, 8, 30);

  ctx.fillStyle = palette.ink;
  ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T6, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`${node.codeTag}  //  ${node.subLabel}`, -hw + 54, -hh + 27);

  // 6-swatch print calibration strip (G3) top-right
  drawColorCalibrationStrip(ctx, hw - 140, -hh + 20, 14, 12, palette);

  // Primary lyric with left-to-right kinetic shutter wipe
  const cjk = isCjkDominant(node.text);
  const titleFont = buildArkFont(cjk ? "CJK_SANS" : "LATIN_WIDE", ARK_TYPE_SCALE.T2, 800);
  const lines = wrapArkLines(ctx, measureCache, titleFont, node.text, node.w - 110, 2);

  ctx.save();
  ctx.beginPath();
  const effectiveRev = node.section === "intro" ? Math.max(0.35, rev) : rev;
  const wipeW = (node.w - 60) * smoothstep(0, 0.85, effectiveRev);
  ctx.rect(-hw + 40, -hh + 62, wipeW, node.h - 140);
  ctx.clip();

  ctx.font = titleFont;
  ctx.fillStyle = palette.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const lineH = ARK_TYPE_SCALE.T2 * 1.24;
  const startY = -((lines.length - 1) * lineH) * 0.5 - (node.translation ? 14 : 0);
  lines.forEach((line, idx) => {
    ctx.fillText(line, -hw + 52, startY + idx * lineH);
  });
  ctx.restore();

  // Translation subtitle
  if (node.translation) {
    ctx.fillStyle = palette.muted;
    ctx.font = buildArkFont("CJK_SANS", ARK_TYPE_SCALE.T5, 500);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(node.translation, -hw + 52, startY + lines.length * lineH - 22, node.w - 120);
  }

  // Bottom bar: deterministic barcode (G4) + 12-segment audio level meter
  const footY = hh - 56;
  ctx.strokeStyle = hexToRgba(palette.muted, 0.35);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-hw + 36, footY - 12);
  ctx.lineTo(hw - 36, footY - 12);
  ctx.stroke();

  drawDeterministicBarcode(ctx, -hw + 48, footY, 210, 32, node.seed, hexToRgba(palette.ink, 0.8));

  // 12-segment tactical level meter
  const meterX = hw - 260;
  const segW = 14;
  const segGap = 4;
  for (let s = 0; s < 12; s += 1) {
    const level = audio.bars32[Math.min(31, s * 2 + 1)] ?? 0.1;
    const h = clamp(6 + level * 28, 4, 34);
    ctx.fillStyle = s >= 9 ? palette.danger : s >= 6 ? palette.accent : palette.accent2;
    ctx.fillRect(meterX + s * (segW + segGap), footY + 34 - h, segW, h);
  }

  drawRegistrationCross(ctx, hw - 22, -hh + 22, 9, 3, palette.accent, 1.3);
}

// ---------------------------------------------------------------------------
// 2. SWISS_STAIRCASE — Staggered Giant Typography + 45° Halftone
// ---------------------------------------------------------------------------

function renderSwissStaircase(rc: ArkPrototypeRenderContext): void {
  const { ctx, node, lifecycle, palette, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = lifecycle.revealProgress;

  // Giant T0 architectural ghost watermark behind the staircase
  ctx.save();
  ctx.font = buildArkFont("LATIN_COND", ARK_TYPE_SCALE.T0, 800);
  ctx.fillStyle = hexToRgba(palette.ink, palette.isLight ? 0.055 : 0.045);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(node.section.toUpperCase(), -hw - 20, -24);
  ctx.restore();

  // Pre-baked 45° halftone backing block (G5)
  fillHalftoneBlock(
    ctx,
    -hw + 28,
    -hh + 44,
    node.w * 0.44,
    node.h * 0.58,
    hexToRgba(palette.accent, palette.isLight ? 0.32 : 0.24),
    14,
    2.4
  );

  // Structural Swiss column rules
  ctx.strokeStyle = hexToRgba(palette.muted, 0.42);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-hw, -hh + 18);
  ctx.lineTo(hw, -hh + 18);
  ctx.moveTo(-hw + node.w * 0.34, -hh + 18);
  ctx.lineTo(-hw + node.w * 0.34, hh - 18);
  ctx.moveTo(-hw, hh - 18);
  ctx.lineTo(hw, hh - 18);
  ctx.stroke();

  // Split text into 2–3 staggered staircase steps
  const cjk = isCjkDominant(node.text);
  const font = buildArkFont(cjk ? "CJK_SANS" : "LATIN_COND", ARK_TYPE_SCALE.T1 * 0.78, 900);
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
    const stepP = smoothstep(i * 0.22, Math.min(1, i * 0.22 + 0.55), rev);
    const slideX = (1 - stepP) * 70 * (i % 2 === 0 ? -1 : 1);
    const indentX = -hw + 44 + i * (node.w * 0.14);
    const maxRungW = Math.max(160, hw - 28 - indentX);
    const py = startY + i * stepH;

    ctx.save();
    ctx.globalAlpha *= stepP;
    // Highlight accent slab behind final staircase rung
    if (i === steps.length - 1) {
      const tw = Math.min(maxRungW, measureCached(ctx, measureCache, font, stepText));
      ctx.fillStyle = palette.accent;
      ctx.fillRect(indentX + slideX - 10, py - stepH * 0.42, tw + 20, stepH * 0.84);
      ctx.fillStyle = palette.isLight ? palette.bg : "#111315";
    } else {
      ctx.fillStyle = palette.ink;
    }
    ctx.fillText(stepText, indentX + slideX, py, maxRungW);
    ctx.restore();
  });

  if (node.translation) {
    ctx.fillStyle = palette.muted;
    ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T5, 600);
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText(node.translation, hw - 16, hh - 28, node.w * 0.72);
  }

  drawRegistrationCross(ctx, -hw + 12, -hh + 18, 12, 4, palette.accent, 1.4);
  drawRegistrationCross(ctx, hw - 12, hh - 18, 12, 4, palette.ink, 1.4);
}

// ---------------------------------------------------------------------------
// 3. VERTICAL_STELE — 90° Vertical Monument + Horizontal Counter-Bar
// ---------------------------------------------------------------------------

function renderVerticalStele(rc: ArkPrototypeRenderContext): void {
  const { ctx, node, lifecycle, palette } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = lifecycle.revealProgress;

  // Vertical monolithic stele backing
  drawChamferRect(ctx, -hw * 0.62, -hh, node.w * 0.62, node.h, {
    chamfers: [0, 28, 0, 28],
    fill: hexToRgba(palette.surface, 0.92),
    stroke: hexToRgba(palette.ink, 0.45),
    lineWidth: 1.6,
  });

  // Left vertical precision ruler spine (G8)
  drawRulerScale(ctx, -hw * 0.78, -hh + 24, node.h - 48, {
    vertical: true,
    tickStep: 18,
    majorEvery: 4,
    color: hexToRgba(palette.muted, 0.75),
    accentColor: palette.accent,
    cursorNorm: rev,
    showLabels: true,
  });

  // Top-to-bottom CJK / glyph stack in editorial serif cleanly bounded above the horizontal counter-bar
  const barY = hh - 66;
  const textTopY = -hh + 44;
  const textBottomY = barY - 40;
  const textSpanH = Math.max(180, textBottomY - textTopY);
  const textCenterY = (textTopY + textBottomY) * 0.5;

  const graphemes = segmentLyricFilmGraphemes(node.text.replace(/\s+/g, ""));
  const maxPerCol = 10;
  const colCount = Math.max(1, Math.min(2, Math.ceil(graphemes.length / maxPerCol)));
  const perCol = Math.max(1, Math.ceil(graphemes.length / colCount));
  const glyphSize = clamp(Math.floor((textSpanH / Math.max(4, perCol)) * 0.78), 26, 58);
  const glyphStep = Math.min(glyphSize * 1.18, textSpanH / Math.max(1, perCol));

  ctx.font = buildArkFont(isCjkDominant(node.text) ? "CJK_SERIF" : "LATIN_COND", glyphSize, 900);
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

  // Horizontal counter-bar slicing across at 90° below the inscription (Arknights vertical/horizontal tension)
  ctx.fillStyle = palette.accent;
  ctx.fillRect(-hw, barY - 22, node.w, 44);
  ctx.fillStyle = palette.isLight ? palette.bg : "#111315";
  ctx.font = buildArkFont("LATIN_COND", ARK_TYPE_SCALE.T4, 800);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const barCopy = (
    node.translation || `${node.codeTag} // STELE-${node.steleMode ?? "A"}`
  ).toUpperCase();
  ctx.fillText(barCopy, -hw + 20, barY, node.w - 40);

  // Red/Danger archival square seal
  ctx.strokeStyle = palette.danger;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(hw * 0.68, -hh + 20, 44, 44);
  ctx.fillStyle = palette.danger;
  ctx.font = buildArkFont("CJK_SERIF", 18, 900);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("泰拉", hw * 0.68 + 22, -hh + 42);
}

// ---------------------------------------------------------------------------
// 4. POLARITY_SLAM — High-Impact Inverted Chamfer Block + Hazard Stripes
// ---------------------------------------------------------------------------

function renderPolaritySlam(rc: ArkPrototypeRenderContext): void {
  const { ctx, node, lifecycle, palette, t60, measureCache, reducedMotion, polarityFlashAllowed } =
    rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = lifecycle.revealProgress;

  // Hard 2-frame polarity inversion on impact (strictly <= 36ms & >= 1.5s cooldown)
  const flash = polarityFlashAllowed;
  const blockFill = flash ? palette.accent : palette.ink;
  const textFill = flash ? "#111315" : palette.bg;

  // Slam scale punch on arrival
  const punch = reducedMotion ? 1 : 1 + Math.max(0, 1 - lifecycle.elapsed * 9) * 0.08;
  ctx.save();
  ctx.scale(punch, punch);

  // Top & bottom 45° diagonal caution hazard stripe bands (G7)
  const scroll = reducedMotion ? 0 : t60 * 38;
  drawHazardStripeBand(ctx, -hw, -hh, node.w, 26, palette.accent, palette.surface, 16, scroll);
  drawHazardStripeBand(ctx, -hw, hh - 26, node.w, 26, palette.danger, palette.surface, 16, -scroll);

  // Inverted high-contrast chamfer slab
  drawChamferRect(ctx, -hw, -hh + 34, node.w, node.h - 68, {
    chamfers: [36, 0, 36, 0],
    fill: blockFill,
    stroke: palette.accent,
    lineWidth: 2.2,
  });

  // Impact typography
  const cjk = isCjkDominant(node.text);
  const font = buildArkFont(cjk ? "CJK_SANS" : "LATIN_COND", ARK_TYPE_SCALE.T1 * 0.74, 900);
  const lines = wrapArkLines(ctx, measureCache, font, node.text, node.w - 110, 2);

  ctx.font = font;
  ctx.fillStyle = textFill;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const lineH = ARK_TYPE_SCALE.T1 * 0.84;
  const baseY = -((lines.length - 1) * lineH) * 0.5;
  const sliceOffset =
    !reducedMotion && lifecycle.elapsed < 0.14 ? (1 - lifecycle.elapsed / 0.14) * 26 : 0;

  lines.forEach((line, idx) => {
    const dx = idx % 2 === 0 ? sliceOffset : -sliceOffset;
    ctx.fillText(line, dx, baseY + idx * lineH);
  });

  // Danger tag strip
  ctx.fillStyle = palette.danger;
  ctx.fillRect(-hw + 38, -hh + 44, 156, 22);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = buildArkFont("MONO_DATA", 12, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`ALERT // ${node.section.toUpperCase()}`, -hw + 46, -hh + 55);

  if (node.translation && rev > 0.25) {
    ctx.fillStyle = hexToRgba(textFill, 0.78);
    ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T5, 600);
    ctx.textAlign = "center";
    ctx.fillText(node.translation, 0, hh - 52, node.w - 120);
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 5. PORTAL_THROUGH_LETTER — Z-Dive Portal Glyph & Originium Rhombus
// ---------------------------------------------------------------------------

function renderPortalThroughLetter(rc: ArkPrototypeRenderContext): void {
  const { ctx, node, lifecycle, palette, t60, worldToScreenScale, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = lifecycle.revealProgress;

  // Giant rotating Originium Rhombus portal frame (G6)
  drawOriginiumRhombus(ctx, 0, 0, Math.min(hw, hh) * 0.82, {
    fill: hexToRgba(palette.surface, 0.45),
    stroke: palette.accent,
    innerStroke: hexToRgba(palette.accent2, 0.85),
    lineWidth: 2.2,
    hollowCore: true,
    radarSweepRad: t60 * 0.9,
  });

  // Hero portal letter / glyph with anti-aliasing & VRAM safety transition [260,380] -> [380,560]
  const graphemes = segmentLyricFilmGraphemes(node.text.trim());
  const heroGlyph = graphemes[0] ?? "A";
  const heroWorldFont = ARK_TYPE_SCALE.T0 * 1.15; // ~257.6u world units -> crosses 260..560px during T4 dive!
  const effFontPx = heroWorldFont * worldToScreenScale;
  const portalState = resolvePortalLetterRenderState(effFontPx);

  if (portalState.visible) {
    ctx.save();
    ctx.font = buildArkFont(
      isCjkDominant(heroGlyph) ? "CJK_SERIF" : "LATIN_WIDE",
      heroWorldFont,
      900
    );
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (portalState.fillAlpha > 0.005) {
      ctx.fillStyle = hexToRgba(palette.ink, portalState.fillAlpha * 0.22);
      ctx.fillText(heroGlyph, 0, 6);
    }
    if (portalState.strokeAlpha > 0.005) {
      ctx.strokeStyle = hexToRgba(palette.accent, portalState.strokeAlpha * 0.9);
      ctx.lineWidth = portalState.strokeWidthWorld;
      ctx.strokeText(heroGlyph, 0, 6);
    }
    ctx.restore();
  }

  // Sharp foreground lyric band spanning the portal aperture
  const bodyFont = buildArkFont(
    isCjkDominant(node.text) ? "CJK_SANS" : "LATIN_WIDE",
    ARK_TYPE_SCALE.T2 * 0.94,
    800
  );
  const lines = wrapArkLines(ctx, measureCache, bodyFont, node.text, node.w - 140, 2);
  const lineH = ARK_TYPE_SCALE.T2 * 1.18;
  const startY = -((lines.length - 1) * lineH) * 0.5;

  ctx.fillStyle = palette.ink;
  ctx.font = bodyFont;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lineGraphemes = lines.map((line) => segmentLyricFilmGraphemes(line));
  const totalGraphemes = lineGraphemes.reduce((sum, g) => sum + g.length, 0);
  let budget = Math.max(1, Math.ceil(totalGraphemes * rev));
  lineGraphemes.forEach((gList, idx) => {
    const slice = gList.slice(0, Math.max(0, budget)).join("");
    budget -= gList.length;
    if (slice) ctx.fillText(slice, 0, startY + idx * lineH, node.w - 130);
  });

  // Portal aperture corner ticks & coordinates
  drawCornerBrackets(
    ctx,
    -hw + 24,
    -hh + 24,
    node.w - 48,
    node.h - 48,
    28,
    hexToRgba(palette.ink, 0.55),
    1.5
  );
  ctx.fillStyle = palette.muted;
  ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T6, 600);
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(`PORTAL APERTURE // EFF ${Math.round(effFontPx)}PX // ${node.codeTag}`, 0, hh - 32);
}

// ---------------------------------------------------------------------------
// 6. LONE_TRAIL_TELEMETRY — 38:62 Dual-Column Orbital Compass + Oscilloscope
// ---------------------------------------------------------------------------

function renderLoneTrailTelemetry(rc: ArkPrototypeRenderContext): void {
  const { ctx, node, lifecycle, palette, audio, t60, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const splitX = -hw + node.w * 0.38;

  drawChamferRect(ctx, -hw, -hh, node.w, node.h, {
    chamfers: [20, 20, 20, 20],
    fill: hexToRgba(palette.surface, 0.9),
    stroke: hexToRgba(palette.accent2, 0.55),
    lineWidth: 1.5,
  });

  // 38:62 vertical divider
  ctx.strokeStyle = hexToRgba(palette.muted, 0.4);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(splitX, -hh + 18);
  ctx.lineTo(splitX, hh - 18);
  ctx.stroke();

  // Left 38%: Originium Orbital Compass + real world coordinates
  const compCx = (-hw + splitX) * 0.5;
  const compCy = -28;
  const compR = Math.min((splitX + hw) * 0.36, hh * 0.52);

  ctx.save();
  ctx.strokeStyle = hexToRgba(palette.accent, 0.6);
  ctx.lineWidth = 1.2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.arc(compCx, compCy, compR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = hexToRgba(palette.muted, 0.45);
  ctx.beginPath();
  ctx.arc(compCx, compCy, compR * 0.65, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating azimuth needle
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

  // Real world coordinate readout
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

  // Right 62%: Lyric text + Live synthWave oscilloscope
  const rightX = splitX + 34;
  const rightW = hw - splitX - 64;

  ctx.fillStyle = palette.accent2;
  ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T6, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`TELEMETRY // ${node.codeTag}`, rightX, -hh + 24);

  const lyricFont = buildArkFont(
    isCjkDominant(node.text) ? "CJK_SERIF" : "LATIN_WIDE",
    ARK_TYPE_SCALE.T2 * 0.82,
    700
  );
  const lines = wrapArkLines(ctx, measureCache, lyricFont, node.text, rightW, 2);
  ctx.font = lyricFont;
  ctx.fillStyle = palette.ink;
  ctx.textBaseline = "top";
  const lineH = ARK_TYPE_SCALE.T2 * 0.98;
  lines.forEach((line, idx) => {
    ctx.fillText(line, rightX, -hh + 66 + idx * lineH);
  });

  if (node.translation) {
    ctx.fillStyle = palette.muted;
    ctx.font = buildArkFont("CJK_SANS", ARK_TYPE_SCALE.T5, 500);
    ctx.fillText(node.translation, rightX, -hh + 74 + lines.length * lineH, rightW);
  }

  // Oscilloscope box (`audio.synthWave`)
  const oscY = hh - 126;
  const oscH = 88;
  ctx.fillStyle = hexToRgba(palette.bg, 0.55);
  ctx.fillRect(rightX, oscY, rightW, oscH);
  ctx.strokeStyle = hexToRgba(palette.muted, 0.35);
  ctx.lineWidth = 1;
  ctx.strokeRect(rightX, oscY, rightW, oscH);

  // Center zero line
  ctx.beginPath();
  ctx.moveTo(rightX, oscY + oscH * 0.5);
  ctx.lineTo(rightX + rightW, oscY + oscH * 0.5);
  ctx.stroke();

  // Waveform curve
  const wave = audio.synthWave;
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < wave.length; i += 1) {
    const px = rightX + (i / (wave.length - 1)) * rightW;
    const py = oscY + oscH * 0.5 - wave[i]! * (oscH * 0.42);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Reveal progress bar under oscilloscope
  ctx.fillStyle = palette.accent2;
  ctx.fillRect(rightX, oscY + oscH + 8, rightW * lifecycle.revealProgress, 4);
}

// ---------------------------------------------------------------------------
// 7. PRTS_DECODE_STREAM — 12fps Terminal Cipher Decode + 8-Bar Energy Gauge
// ---------------------------------------------------------------------------

function renderPrtsDecodeStream(rc: ArkPrototypeRenderContext): void {
  const { ctx, node, lifecycle, palette, audio, t60, t12, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = lifecycle.revealProgress;

  drawChamferRect(ctx, -hw, -hh, node.w, node.h, {
    chamfers: [16, 0, 16, 0],
    fill: hexToRgba(palette.bg, 0.92),
    stroke: palette.accent,
    lineWidth: 1.5,
  });

  // Terminal header strip
  ctx.fillStyle = palette.accent;
  ctx.fillRect(-hw, -hh, node.w, 34);
  ctx.fillStyle = palette.isLight ? palette.bg : "#111315";
  ctx.font = buildArkFont("MONO_DATA", 14, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`> PRTS_DECODE.EXEC  ::  ${node.codeTag}`, -hw + 18, -hh + 17);

  // Dot matrix accent top-right
  drawDotMatrix(
    ctx,
    hw - 110,
    -hh + 50,
    8,
    3,
    10,
    2,
    node.seed,
    hexToRgba(palette.muted, 0.5),
    palette.accent
  );

  // Stepped cipher decode synced to configured boilFps (default 12fps Arknights cadence)
  const effectiveStepFps = clamp(rc.boilFps ?? 12, 1, 60);
  const stepIndex = Math.floor(t12 * effectiveStepFps);
  const cjk = isCjkDominant(node.text);
  const font = buildArkFont(cjk ? "CJK_SANS" : "MONO_DATA", ARK_TYPE_SCALE.T2 * 0.82, 700);
  const maxTextW = Math.max(180, node.w - 110);
  const wrapped = wrapArkLines(ctx, measureCache, font, node.text, maxTextW, 2);
  const fullGraphemes = segmentLyricFilmGraphemes(wrapped.join("\n"));
  const decodedAll = decodeArkStreamText(fullGraphemes, rev, node.seed, stepIndex);
  const decodedLines = decodedAll.split("\n");

  ctx.font = font;
  ctx.fillStyle = palette.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const lineH = ARK_TYPE_SCALE.T2 * 1.08;
  const baseY = -((wrapped.length - 1) * lineH) * 0.5 - 6;

  decodedLines.forEach((line, idx) => {
    const py = baseY + idx * lineH;
    ctx.fillText(line, -hw + 44, py, maxTextW);

    // Blinking half-beat block cursor on the active line (clamped inside terminal bounds)
    if (idx === decodedLines.length - 1 && Math.floor(t60 * 4) % 2 === 0) {
      const tw = Math.min(maxTextW, measureCached(ctx, measureCache, font, line));
      const cursorX = Math.min(hw - 36, -hw + 50 + tw);
      ctx.fillStyle = palette.accent;
      ctx.fillRect(cursorX, py - ARK_TYPE_SCALE.T2 * 0.36, 16, ARK_TYPE_SCALE.T2 * 0.72);
      ctx.fillStyle = palette.ink;
    }
  });

  // Translation console line
  if (node.translation) {
    ctx.fillStyle = palette.accent2;
    ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T5, 500);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(`// ${node.translation}`, -hw + 44, hh - 92, node.w - 280);
  }

  // 8-segment tactical energy gauge bottom-right
  const gaugeX = hw - 210;
  const gaugeY = hh - 56;
  const lit = Math.round(clamp(audio.energy * 1.4 + audio.beatPulse * 0.35, 0.12, 1) * 8);
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle =
      i < lit ? (i >= 6 ? palette.danger : palette.accent) : hexToRgba(palette.muted, 0.25);
    ctx.fillRect(gaugeX + i * 22, gaugeY, 16, 26);
  }

  ctx.fillStyle = palette.muted;
  ctx.font = buildArkFont("MONO_DATA", 12, 600);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(
    `DECODE ${Math.round(rev * 100)}% // ${Math.round(effectiveStepFps)}FPS STREAM`,
    -hw + 44,
    gaugeY + 13
  );
}

// ---------------------------------------------------------------------------
// 8. MSR_SYNESTHESIA_WAVE — 32 Variable-Width Barcode Spectrum + 45° Ribbon
// ---------------------------------------------------------------------------

function renderMsrSynesthesiaWave(rc: ArkPrototypeRenderContext): void {
  const { ctx, node, lifecycle, palette, audio, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = lifecycle.revealProgress;

  drawChamferRect(ctx, -hw, -hh, node.w, node.h, {
    chamfers: [28, 0, 28, 0],
    fill: hexToRgba(palette.surface, 0.88),
    stroke: hexToRgba(palette.ink, 0.38),
    lineWidth: 1.5,
  });

  // 32 variable-width barcode-spectrum isomorphic bars with peak-hold caps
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

    // Floating peak-hold cap
    ctx.fillStyle = palette.danger;
    ctx.fillRect(cursor, peakY - 4, barW, 4);

    cursor += slotW;
  }

  // Frequency ruler along bottom (G8)
  drawRulerScale(ctx, plotX, plotBottom + 10, plotW, {
    vertical: false,
    tickStep: Math.max(24, plotW / 24),
    majorEvery: 4,
    color: hexToRgba(palette.muted, 0.75),
    accentColor: palette.accent,
    cursorNorm: audio.centroid,
    labelPrefix: "HZ-",
    showLabels: true,
  });

  // 45°-chamfered highlight lyric ribbon slicing boldly across the spectrum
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

  const font = buildArkFont(
    isCjkDominant(node.text) ? "CJK_SANS" : "LATIN_COND",
    ARK_TYPE_SCALE.T2 * 0.86,
    900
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

  // MSR Label top-left
  ctx.fillStyle = palette.ink;
  ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T6, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`MSR // SYNESTHESIA 32-CH  ·  ${node.codeTag}`, -hw + 44, -hh + 18);
}

/**
 * Arknights / Hypergryph V3 — 8 Style-Exclusive Official MV Flagship Prototypes.
 *
 * Each of the 8 visual media owns one flagship prototype uniting bespoke graphic/image design
 * (512px cover crafts, architectural totems, aperture masking, collage strip reveals) with
 * cinematic kinetic typography (wordUnits choreography, inline spotlight, type-as-mask,
 * redaction bar peel, vermilion scroll columns, Gothic lancet illumination, abyssal bathymetry).
 *
 * All 8 prototypes render cleanly in both full-detail active view and `< 0.35` macro LOD.
 */

import {
  drawChamferRect,
  drawDeterministicBarcode,
  drawHazardStripeBand,
  drawRulerScale,
} from "./arknightsGraphics";
import { drawFactionEmblem } from "./arknightsStyleArtwork";
import {
  ARK_TYPE_SCALE,
  type ArkArtStyleSpec,
  buildArkFont,
  clamp,
  decodeArkStreamText,
  hash2D,
  hexToRgba,
  isCjkDominant,
  smoothstep,
} from "./arknightsTheme";
import {
  ARK_LINE_WIDTHS,
  type ArkPrototypeRenderContext,
  drawApertureMediaPlate,
  drawCollageStripMediaPlate,
  drawSplitSliceKineticText,
  drawStyleNativeBilingualLockup,
  drawTypeAsMaskCutout,
  drawWordUnitKineticLine,
  resolveKineticRevealFraction,
  wrapArkLines,
} from "./arknightsTypography";
import { segmentLyricFilmGraphemes } from "./lyricFilmComposition";
import { extractHeroKeyword } from "./arknightsLyricsEngine";

export type ArkFlagshipPrototype =
  | "PRTS_TACTICAL_VIEWPORT"
  | "APOLLO_ORBITAL_PLATE"
  | "BABEL_REDACTED_FOLIO"
  | "ENDFIELD_CAD_MONOLITH"
  | "NOIR_CONTACT_SHEET"
  | "YAN_CARTOGRAPHY_SCROLL"
  | "LATERANO_ROSE_ALTAR"
  | "AEGIR_ABYSSAL_CHART";

export const ARK_FLAGSHIP_PROTOTYPES: readonly ArkFlagshipPrototype[] = [
  "PRTS_TACTICAL_VIEWPORT",
  "APOLLO_ORBITAL_PLATE",
  "BABEL_REDACTED_FOLIO",
  "ENDFIELD_CAD_MONOLITH",
  "NOIR_CONTACT_SHEET",
  "YAN_CARTOGRAPHY_SCROLL",
  "LATERANO_ROSE_ALTAR",
  "AEGIR_ABYSSAL_CHART",
];

function getHeroWord(rc: ArkPrototypeRenderContext): string {
  const n = rc.node;
  return n.heroKeyword || extractHeroKeyword(n.text) || n.text.slice(0, 4);
}

// ---------------------------------------------------------------------------
// 1. PRTS_TACTICAL_VIEWPORT (PRTS-01 Flagship)
// ---------------------------------------------------------------------------

function renderPrtsTacticalViewport(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t12, measureCache, reducedMotion } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const hero = getHeroWord(rc);

  // Left 34% chamfered tactical media bay (Bayer-dithered 512px cover or Originium hex radar)
  const plateW = node.w * 0.32;
  const plateH = node.h - 72;
  drawApertureMediaPlate(rc, style, -hw + 24, -hh + 36, plateW, plateH);

  // Right 64% typographic viewport (no outer box!)
  const rx = -hw + plateW + 58;
  const rw = hw - rx - 24;

  // Split-slice giant hero watermark in upper right
  const heroSlice = reducedMotion ? 0 : audio.snarePulse * 8 + (1 - smoothstep(0, 0.5, rev)) * 18;
  drawSplitSliceKineticText(
    ctx,
    hero.toUpperCase(),
    rx + rw * 0.5,
    -hh + 72,
    buildArkFont(isCjkDominant(hero) ? "CJK_SANS" : "LATIN_TECH", ARK_TYPE_SCALE.T1 * 0.72, 900),
    hexToRgba(palette.ink, 0.12),
    hexToRgba(palette.accent, 0.34),
    rw,
    heroSlice,
    ARK_TYPE_SCALE.T1 * 0.72
  );

  // Top tactical status strip + 12fps cipher header
  const stepIdx = Math.floor(t12 * 12);
  const cipherTag = decodeArkStreamText(
    segmentLyricFilmGraphemes(`${node.codeTag} // ${node.subLabel}`),
    smoothstep(0, 0.6, rev),
    node.seed,
    stepIdx
  );
  ctx.fillStyle = palette.accent;
  ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T6, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(cipherTag, rx, -hh + 36, rw);

  // Per-word wordUnits kinetic headline with inline keyword spotlight
  const cjk = isCjkDominant(node.text);
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    ARK_TYPE_SCALE.T2 * 0.88,
    700
  );
  const lines = wrapArkLines(ctx, measureCache, font, node.text, rw, 2);
  const lineH = ARK_TYPE_SCALE.T2 * 1.18;
  const textY = -((lines.length - 1) * lineH) * 0.5 + 8;

  lines.forEach((line, idx) => {
    drawWordUnitKineticLine(rc, style, {
      text: line,
      heroWord: hero,
      x: rx,
      y: textY + idx * lineH,
      maxWidth: rw,
      baseFontSize: ARK_TYPE_SCALE.T2 * 0.88,
      align: "left",
      heroScale: 1.38,
    });
  });

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      rx,
      textY + lines.length * lineH + 14,
      rw,
      "left",
      node.index
    );
  }

  // Bottom 5-tier hairline + barcode + 16-ch pulse meter
  ctx.strokeStyle = hexToRgba(palette.accent, 0.55);
  ctx.lineWidth = ARK_LINE_WIDTHS.rule;
  ctx.beginPath();
  ctx.moveTo(rx, hh - 56);
  ctx.lineTo(hw - 24, hh - 56);
  ctx.stroke();

  drawDeterministicBarcode(ctx, rx, hh - 44, 180, 24, node.seed, hexToRgba(palette.ink, 0.72));
  for (let i = 0; i < 12; i += 1) {
    const v = audio.bars32[i * 2] ?? 0.1;
    const bh = clamp(4 + v * 22, 4, 26);
    ctx.fillStyle = i >= 9 ? palette.danger : palette.accent;
    ctx.fillRect(hw - 196 + i * 14, hh - 18 - bh, 10, bh);
  }
}

// ---------------------------------------------------------------------------
// 2. APOLLO_ORBITAL_PLATE (RL-02 Lone Trail Flagship)
// ---------------------------------------------------------------------------

function renderApolloOrbitalPlate(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t60, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const hero = getHeroWord(rc);

  // Left circular Sobel-blueprint telescope aperture
  const dia = Math.min(node.h - 60, node.w * 0.38);
  const ax = -hw + 32;
  const ay = -dia * 0.5;
  drawApertureMediaPlate(rc, style, ax, ay, dia, dia);

  // Outer rotating orbital rings around aperture
  const acx = ax + dia * 0.5;
  const acy = 0;
  ctx.save();
  ctx.strokeStyle = hexToRgba(palette.accent2, 0.65);
  ctx.lineWidth = ARK_LINE_WIDTHS.rule;
  ctx.beginPath();
  ctx.ellipse(acx, acy, dia * 0.58, dia * 0.24, t60 * 0.22 + 0.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Right Swiss flush-left typographic stack + giant numeral + superscript telemetry
  const rx = ax + dia + 48;
  const rw = hw - rx - 24;

  ctx.fillStyle = hexToRgba(palette.accent, 0.85);
  ctx.font = buildArkFont("LATIN_WIDE", ARK_TYPE_SCALE.T3 * 1.15, 800);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(String(node.index + 1).padStart(2, "0"), rx, -hh + 28);

  ctx.fillStyle = palette.muted;
  ctx.font = buildArkFont("MONO_DATA", 11, 600);
  ctx.fillText(
    `APO ${Math.round(6200 + Math.abs(node.x * 0.15))}M  ·  ΔV ${(7.4 + audio.bass * 1.8).toFixed(2)} KM/S`,
    rx + 74,
    -hh + 36,
    rw - 74
  );

  // Thin Swiss separator
  ctx.strokeStyle = hexToRgba(palette.ink, 0.28);
  ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
  ctx.beginPath();
  ctx.moveTo(rx, -hh + 82);
  ctx.lineTo(hw - 24, -hh + 82);
  ctx.stroke();

  const cjk = isCjkDominant(node.text);
  const font = buildArkFont(cjk ? "CJK_SERIF" : "LATIN_WIDE", ARK_TYPE_SCALE.T2 * 0.86, 600);
  const lines = wrapArkLines(ctx, measureCache, font, node.text, rw, 2);
  const lineH = ARK_TYPE_SCALE.T2 * 1.16;

  lines.forEach((line, idx) => {
    drawWordUnitKineticLine(rc, style, {
      text: line,
      heroWord: hero,
      x: rx,
      y: -18 + idx * lineH,
      maxWidth: rw,
      baseFontSize: ARK_TYPE_SCALE.T2 * 0.86,
      align: "left",
      heroScale: 1.36,
    });
  });

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      rx,
      -18 + lines.length * lineH + 14,
      rw,
      "left",
      node.index
    );
  }

  // Bottom punch-card sequence bar
  for (let p = 0; p < 18; p += 1) {
    const active = p / 18 <= rev;
    ctx.fillStyle = active ? palette.accent : hexToRgba(palette.muted, 0.26);
    ctx.fillRect(rx + p * 16, hh - 34, 10, 8);
  }
}

// ---------------------------------------------------------------------------
// 3. BABEL_REDACTED_FOLIO (BBL-03 Cotton Paper Manuscript Flagship)
// ---------------------------------------------------------------------------

function renderBabelRedactedFolio(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const hero = getHeroWord(rc);

  // Physical manuscript folio shadow & paper edge
  ctx.fillStyle = hexToRgba(palette.ink, 0.08);
  ctx.fillRect(-hw + 12, -hh + 12, node.w, node.h);
  ctx.fillStyle = hexToRgba(palette.surface, 0.92);
  ctx.fillRect(-hw, -hh, node.w, node.h);
  ctx.strokeStyle = hexToRgba(palette.ink, 0.38);
  ctx.lineWidth = ARK_LINE_WIDTHS.rule;
  ctx.strokeRect(-hw, -hh, node.w, node.h);

  // Giant Roman folio numeral watermark
  ctx.fillStyle = hexToRgba(palette.ink, 0.065);
  ctx.font = buildArkFont("LATIN_EDITORIAL", 210, 700, true);
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.fillText(`No.${String(node.index + 1).padStart(2, "0")}`, hw - 28, hh - 10);

  // Right 36% tilted Risograph photo plate
  const plateW = node.w * 0.34;
  const plateH = node.h - 72;
  drawApertureMediaPlate(rc, style, hw - plateW - 28, -hh + 36, plateW, plateH);

  // Left 60% manuscript text with per-word black redaction peel
  const lx = -hw + 36;
  const lw = node.w - plateW - 104;

  ctx.fillStyle = palette.accent;
  ctx.font = buildArkFont("MONO_DATA", 11, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`DECLASSIFIED // FOLIO ${String(node.index + 1).padStart(2, "0")}`, lx, -hh + 26);

  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
  ctx.beginPath();
  ctx.moveTo(lx, -hh + 48);
  ctx.lineTo(lx + lw, -hh + 48);
  ctx.stroke();

  const font = buildArkFont("CJK_SERIF", ARK_TYPE_SCALE.T2 * 0.86, 600);
  const lines = wrapArkLines(ctx, measureCache, font, node.text, lw, 2);
  const lineH = ARK_TYPE_SCALE.T2 * 1.2;
  const textY = -((lines.length - 1) * lineH) * 0.5 - 6;

  lines.forEach((line, idx) => {
    drawWordUnitKineticLine(rc, style, {
      text: line,
      heroWord: hero,
      x: lx,
      y: textY + idx * lineH,
      maxWidth: lw,
      baseFontSize: ARK_TYPE_SCALE.T2 * 0.86,
      align: "left",
      heroScale: 1.4,
    });
  });

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      lx,
      textY + lines.length * lineH + 18,
      lw,
      "left",
      node.index
    );
  }

  // Redaction bar status line at bottom
  const barP = smoothstep(0, 0.7, rev);
  ctx.fillStyle = palette.ink;
  ctx.fillRect(lx, hh - 38, lw * (1 - barP) * 0.55, 8);
}

// ---------------------------------------------------------------------------
// 4. ENDFIELD_CAD_MONOLITH (EF-04 Talos-II Brutalism Flagship)
// ---------------------------------------------------------------------------

function renderEndfieldCadMonolith(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, measureCache, reducedMotion } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const hero = getHeroWord(rc);

  // Top & Bottom heavy 12px industrial structural slab beams
  ctx.fillStyle = palette.accent;
  ctx.fillRect(-hw, -hh, 14, node.h);
  drawHazardStripeBand(
    ctx,
    -hw + 14,
    -hh,
    node.w - 14,
    18,
    palette.accent,
    palette.surface,
    16,
    reducedMotion ? 0 : rc.t60 * 32
  );

  // Left brutalist staggered 4-strip collage reveal (4-level posterized cover or 3D isometric tower)
  const plateW = node.w * 0.34;
  drawCollageStripMediaPlate(rc, style, -hw + 32, -hh + 36, plateW, node.h - 56, rev, 4);

  // Right: Type-as-Mask cutout giant hero keyword + crisp Chakra Petch / Noto Sans headline
  const rx = -hw + plateW + 64;
  const rw = hw - rx - 24;
  const parallax = reducedMotion ? 0 : Math.sin(rc.t60 * 1.4) * 10 + audio.subBass * 12;

  drawTypeAsMaskCutout(rc, style, {
    text: hero.toUpperCase(),
    x: rx + rw * 0.5,
    y: -hh + 106,
    boxW: rw,
    boxH: 150,
    fontSize: 112,
    coverPlate: rc.coverArtPlateEnabled !== false ? (rc.coverPlate ?? null) : null,
    parallaxShiftX: parallax,
  });

  const cjk = isCjkDominant(node.text);
  const font = buildArkFont(cjk ? "CJK_SANS" : "LATIN_TECH", ARK_TYPE_SCALE.T2 * 0.84, 900);
  const lines = wrapArkLines(ctx, measureCache, font, node.text, rw, 2);
  const lineH = ARK_TYPE_SCALE.T2 * 1.1;

  lines.forEach((line, idx) => {
    drawWordUnitKineticLine(rc, style, {
      text: line,
      heroWord: hero,
      x: rx,
      y: 36 + idx * lineH,
      maxWidth: rw,
      baseFontSize: ARK_TYPE_SCALE.T2 * 0.84,
      align: "left",
      heroScale: 1.32,
    });
  });

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      rx,
      36 + lines.length * lineH + 14,
      rw,
      "left",
      node.index
    );
  }
}

// ---------------------------------------------------------------------------
// 5. NOIR_CONTACT_SHEET (SRC-04 Siracusa 35mm Cinema Flagship)
// ---------------------------------------------------------------------------

function renderNoirContactSheet(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, measureCache, reducedMotion } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const hero = getHeroWord(rc);

  // Borderless full-bleed low-alpha print wash behind entire composition
  if (rc.coverPlate && rc.coverArtPlateEnabled !== false) {
    ctx.save();
    ctx.globalAlpha *= 0.16;
    ctx.drawImage(rc.coverPlate, -hw, -hh, node.w, node.h);
    ctx.restore();
  }

  // 45° crimson razor slash cutting through negative space
  const bladeP = smoothstep(0, 0.45, rev);
  ctx.save();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = ARK_LINE_WIDTHS.accent + audio.snarePulse * 3.5;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.72, hh * 0.82);
  ctx.lineTo(-hw * 0.72 + hw * 1.54 * bladeP, hh * 0.82 - hh * 1.64 * bladeP);
  ctx.stroke();
  ctx.restore();

  // Right 3-frame 35mm contact strip (diagonal collage strips with sprocket notches)
  const stripW = node.w * 0.34;
  const stripX = hw - stripW - 18;
  drawCollageStripMediaPlate(rc, style, stripX, -hh + 28, stripW, node.h - 56, rev, 3);
  ctx.fillStyle = palette.bg;
  for (let s = 0; s < 10; s += 1) {
    const sy = -hh + 34 + s * ((node.h - 68) / 10);
    ctx.fillRect(stripX + 4, sy, 6, 10);
    ctx.fillRect(stripX + stripW - 10, sy, 6, 10);
  }

  // Left borderless high-fashion Cormorant Garamond / Noto Serif typography with giant drop-cap
  const lx = -hw + 22;
  const lw = node.w - stripW - 88;
  const heroChar = segmentLyricFilmGraphemes(hero)[0] ?? "S";

  ctx.fillStyle = hexToRgba(palette.accent, 0.22);
  ctx.font = buildArkFont("LATIN_EDITORIAL", 190, 700, true);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(heroChar.toUpperCase(), lx - 10, -24);

  const cjk = isCjkDominant(node.text);
  const font = buildArkFont(
    cjk ? "CJK_SERIF" : "LATIN_EDITORIAL",
    ARK_TYPE_SCALE.T2 * 0.92,
    700,
    !cjk
  );
  const lines = wrapArkLines(ctx, measureCache, font, node.text, lw, 2);
  const lineH = ARK_TYPE_SCALE.T2 * 1.22;
  const startY = -((lines.length - 1) * lineH) * 0.5 - 12;

  lines.forEach((line, idx) => {
    const slide = !reducedMotion ? (1 - smoothstep(0, 0.6, rev)) * 28 : 0;
    drawWordUnitKineticLine(rc, style, {
      text: line,
      heroWord: hero,
      x: lx + slide,
      y: startY + idx * lineH,
      maxWidth: lw,
      baseFontSize: ARK_TYPE_SCALE.T2 * 0.92,
      align: "left",
      heroScale: 1.48,
    });
  });

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      lx,
      startY + lines.length * lineH + 18,
      lw,
      "left",
      node.index
    );
  }
}

// ---------------------------------------------------------------------------
// 6. YAN_CARTOGRAPHY_SCROLL (YAN-05 Here a People Sows Flagship)
// ---------------------------------------------------------------------------

function renderYanCartographyScroll(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t12, reducedMotion } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const hero = getHeroWord(rc);

  // Giant Ma Shan Zheng calligraphic brush ghost glyph in the background
  const brushChar = segmentLyricFilmGraphemes(hero)[0] ?? "禾";
  ctx.save();
  ctx.font = buildArkFont("CJK_BRUSH", 280, 400);
  ctx.fillStyle = hexToRgba(palette.ink, 0.07);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(brushChar, -hw * 0.15, 0);
  ctx.restore();

  // Left Chinese Moon-Gate circular aperture with ice-crackle lattice & ink-wash cover
  const moonDia = Math.min(node.h - 80, node.w * 0.36);
  drawApertureMediaPlate(rc, style, -hw + 26, -moonDia * 0.5, moonDia, moonDia);

  // Right borderless 朱丝栏 (cinnabar vertical ruled columns) multi-column vertical monument
  const colAreaLeft = -hw + moonDia + 64;
  const colAreaRight = hw - 26;
  const colAreaW = Math.max(220, colAreaRight - colAreaLeft);
  const colCenterX = (colAreaLeft + colAreaRight) * 0.5;

  const isCjk = isCjkDominant(node.text);
  const heroSet = new Set(segmentLyricFilmGraphemes(hero));

  if (isCjk) {
    const graphemes = segmentLyricFilmGraphemes(node.text.replace(/\s+/g, ""));
    const maxPerCol = 8;
    const colCount = Math.max(1, Math.min(3, Math.ceil(graphemes.length / maxPerCol)));
    const perCol = Math.max(1, Math.ceil(graphemes.length / colCount));
    const spanH = node.h - 140;
    const glyphSize = clamp(Math.floor((spanH / Math.max(4, perCol)) * 0.78), 30, 56);
    const glyphStep = Math.min(glyphSize * 1.2, spanH / Math.max(1, perCol));
    const colSpacing = glyphSize * 1.65;

    // Draw 朱丝栏 vermilion vertical column divider hairlines
    ctx.strokeStyle = hexToRgba(palette.accent, 0.42);
    ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
    ctx.beginPath();
    for (let c = 0; c <= colCount; c += 1) {
      const lx = colCenterX + (colCount * 0.5 - c) * colSpacing;
      ctx.moveTo(lx, -hh + 34);
      ctx.lineTo(lx, hh - 74);
    }
    ctx.stroke();

    ctx.font = buildArkFont("CJK_SERIF", glyphSize, 900);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const visibleCount = Math.ceil(graphemes.length * rev);

    for (let i = 0; i < visibleCount; i += 1) {
      const col = Math.floor(i / perCol);
      const row = i % perCol;
      const colItems = Math.min(perCol, graphemes.length - col * perCol);
      const gx = colCenterX + ((colCount - 1) * 0.5 - col) * colSpacing;
      const gy = -22 - (colItems - 1) * glyphStep * 0.5 + row * glyphStep;
      const ch = graphemes[i]!;
      const isHeroChar = heroSet.has(ch);

      if (isHeroChar) {
        ctx.fillStyle = palette.accent;
        ctx.fillRect(
          gx - glyphSize * 0.54,
          gy - glyphSize * 0.54,
          glyphSize * 1.08,
          glyphSize * 1.08
        );
        ctx.fillStyle = "#FAF9F6";
      } else {
        ctx.fillStyle = palette.ink;
      }
      ctx.fillText(ch, gx, gy);
    }
  } else {
    // Preserve word spaces cleanly for non-CJK tracks in YAN style
    drawWordUnitKineticLine(rc, style, {
      text: node.text,
      heroWord: hero,
      x: colAreaLeft,
      y: -14,
      maxWidth: colAreaW,
      baseFontSize: ARK_TYPE_SCALE.T2 * 0.85,
      align: "left",
      heroScale: 1.38,
    });
  }

  // Modern elevation readout + 12fps living cinnabar square seal
  const sealStep = Math.floor(t12 * 12);
  const jx = reducedMotion ? 0 : (hash2D(node.seed, sealStep) - 0.5) * 1.6;
  const jy = reducedMotion ? 0 : (hash2D(node.seed + 31, sealStep) - 0.5) * 1.6;
  ctx.fillStyle = palette.accent;
  ctx.fillRect(colAreaLeft + jx, hh - 62 + jy, 40, 40);
  ctx.strokeStyle = palette.bg;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(colAreaLeft + 3 + jx, hh - 59 + jy, 34, 34);
  ctx.fillStyle = "#FAF9F6";
  ctx.font = buildArkFont("CJK_SERIF", 15, 900);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(style.sealGlyph, colAreaLeft + 20 + jx, hh - 42 + jy);

  ctx.fillStyle = palette.accent2;
  ctx.font = buildArkFont("MONO_DATA", 11, 600);
  ctx.textAlign = "left";
  ctx.fillText(
    `ELEV +${Math.round(980 + Math.abs(node.y * 0.18) + audio.subBass * 12)}M  //  ${node.subLabel}`,
    colAreaLeft + 54,
    hh - 50,
    colAreaW - 58
  );

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      colAreaLeft + 54,
      hh - 28,
      colAreaW - 58,
      "left",
      node.index
    );
  }
}

// ---------------------------------------------------------------------------
// 7. LATERANO_ROSE_ALTAR (LTR-06 Cathedral Stained-Glass Flagship)
// ---------------------------------------------------------------------------

function renderLateranoRoseAltar(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t60, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const hero = getHeroWord(rc);

  // Left pointed Gothic stained-glass lancet arch aperture
  const archW = node.w * 0.3;
  const archH = node.h - 48;
  drawApertureMediaPlate(rc, style, -hw + 24, -hh + 24, archW, archH);

  // Right gilded rose aureole concentric geometry behind typography
  const rx = -hw + archW + 58;
  const rw = hw - rx - 24;
  const rcx = rx + rw * 0.5;
  ctx.save();
  ctx.strokeStyle = hexToRgba(palette.accent, 0.24);
  ctx.lineWidth = ARK_LINE_WIDTHS.rule;
  const ringR = Math.min(rw * 0.4, node.h * 0.42) * (1 + audio.subBass * 0.04);
  ctx.beginPath();
  ctx.arc(rcx, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + t60 * 0.08;
    ctx.beginPath();
    ctx.moveTo(rcx + Math.cos(a) * ringR * 0.72, Math.sin(a) * ringR * 0.72);
    ctx.lineTo(rcx + Math.cos(a) * ringR * 1.08, Math.sin(a) * ringR * 1.08);
    ctx.stroke();
  }
  ctx.restore();

  // Rubricated liturgical header
  ctx.fillStyle = palette.accent2;
  ctx.font = buildArkFont("LATIN_EDITORIAL", 14, 700, true);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`CANTICLE · ${node.codeTag}`, rx, -hh + 28, rw);

  const cjk = isCjkDominant(node.text);
  const font = buildArkFont(
    cjk ? "CJK_SERIF" : "LATIN_EDITORIAL",
    ARK_TYPE_SCALE.T2 * 0.9,
    700,
    !cjk
  );
  const lines = wrapArkLines(ctx, measureCache, font, node.text, rw, 2);
  const lineH = ARK_TYPE_SCALE.T2 * 1.2;
  const textY = -((lines.length - 1) * lineH) * 0.5 - 6;

  lines.forEach((line, idx) => {
    drawWordUnitKineticLine(rc, style, {
      text: line,
      heroWord: hero,
      x: rx,
      y: textY + idx * lineH,
      maxWidth: rw,
      baseFontSize: ARK_TYPE_SCALE.T2 * 0.9,
      align: "left",
      heroScale: 1.44,
    });
  });

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      rx,
      textY + lines.length * lineH + 18,
      rw,
      "left",
      node.index
    );
  }

  // Golden progress rule
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = ARK_LINE_WIDTHS.accent;
  ctx.beginPath();
  ctx.moveTo(rx, hh - 32);
  ctx.lineTo(rx + rw * rev, hh - 32);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// 8. AEGIR_ABYSSAL_CHART (AEG-07 Deep Bathymetry Flagship)
// ---------------------------------------------------------------------------

function renderAegirAbyssalChart(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t60, measureCache } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const hero = getHeroWord(rc);

  // Left circular bathyscaphe porthole with brass rivets (copperplate etching cover / sonar artwork)
  const dia = Math.min(node.h - 56, node.w * 0.36);
  drawApertureMediaPlate(rc, style, -hw + 26, -dia * 0.5, dia, dia);

  // Right abyssal depth chart + live synthWave + kinetic typography
  const rx = -hw + dia + 64;
  const rw = hw - rx - 24;

  // Bioluminescent trench isoline waveform across top
  const wave = audio.synthWave;
  ctx.save();
  ctx.strokeStyle = hexToRgba(palette.accent, 0.55);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < wave.length; i += 2) {
    const px = rx + (i / (wave.length - 1)) * rw;
    const py = -hh + 52 + wave[i]! * (18 + audio.bass * 20);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = palette.accent2;
  ctx.font = buildArkFont("MONO_DATA", 11, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(
    `TRENCH -${Math.round(3900 + Math.abs(node.x * 0.12))}M  //  PHASE ${(t60 % 6.28).toFixed(2)} RAD`,
    rx,
    -hh + 22,
    rw
  );

  const cjk = isCjkDominant(node.text);
  const font = buildArkFont(cjk ? "CJK_SERIF" : "LATIN_WIDE", ARK_TYPE_SCALE.T2 * 0.88, 700);
  const lines = wrapArkLines(ctx, measureCache, font, node.text, rw, 2);
  const lineH = ARK_TYPE_SCALE.T2 * 1.18;
  const textY = -((lines.length - 1) * lineH) * 0.5 + 10;

  lines.forEach((line, idx) => {
    drawWordUnitKineticLine(rc, style, {
      text: line,
      heroWord: hero,
      x: rx,
      y: textY + idx * lineH,
      maxWidth: rw,
      baseFontSize: ARK_TYPE_SCALE.T2 * 0.88,
      align: "left",
      heroScale: 1.4,
    });
  });

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      rx,
      textY + lines.length * lineH + 16,
      rw,
      "left",
      node.index
    );
  }

  // Bottom bathymetric scale ticks
  drawRulerScale(ctx, rx, hh - 30, rw * rev + 40, {
    vertical: false,
    tickStep: 20,
    majorEvery: 5,
    color: hexToRgba(palette.muted, 0.55),
    accentColor: palette.accent,
    cursorNorm: rev,
    showLabels: false,
  });
}

// ---------------------------------------------------------------------------
// Flagship Dispatcher & Macro LOD
// ---------------------------------------------------------------------------

export function renderFlagshipPrototype(
  rc: ArkPrototypeRenderContext,
  style: ArkArtStyleSpec
): boolean {
  switch (rc.node.prototype) {
    case "PRTS_TACTICAL_VIEWPORT":
      renderPrtsTacticalViewport(rc, style);
      return true;
    case "APOLLO_ORBITAL_PLATE":
      renderApolloOrbitalPlate(rc, style);
      return true;
    case "BABEL_REDACTED_FOLIO":
      renderBabelRedactedFolio(rc, style);
      return true;
    case "ENDFIELD_CAD_MONOLITH":
      renderEndfieldCadMonolith(rc, style);
      return true;
    case "NOIR_CONTACT_SHEET":
      renderNoirContactSheet(rc, style);
      return true;
    case "YAN_CARTOGRAPHY_SCROLL":
      renderYanCartographyScroll(rc, style);
      return true;
    case "LATERANO_ROSE_ALTAR":
      renderLateranoRoseAltar(rc, style);
      return true;
    case "AEGIR_ABYSSAL_CHART":
      renderAegirAbyssalChart(rc, style);
      return true;
    default:
      return false;
  }
}

export function renderFlagshipLod(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const isActive = lifecycle.phase === "active";
  const isDone = lifecycle.phase === "post-departure";

  ctx.globalAlpha = isActive ? 0.96 : isDone ? 0.68 : 0.24;

  // Compact media thumbnail block + editorial typographic bar + faction emblem
  drawChamferRect(ctx, -hw + 20, -hh + 24, node.w * 0.28, node.h - 48, {
    chamfers: style.hudMode === "editorial" ? [0, 0, 0, 0] : [16, 0, 16, 0],
    fill: hexToRgba(palette.accent, isActive ? 0.25 : 0.1),
    stroke: isActive ? palette.accent : hexToRgba(palette.muted, 0.45),
    lineWidth: 2,
  });

  ctx.fillStyle = isActive ? palette.accent : isDone ? palette.ink : hexToRgba(palette.muted, 0.5);
  ctx.fillRect(-hw + node.w * 0.34, -26, node.w * 0.54, 28);
  ctx.fillStyle = hexToRgba(palette.muted, 0.55);
  ctx.fillRect(-hw + node.w * 0.34, 16, node.w * 0.36, 10);

  drawFactionEmblem(ctx, hw - 36, -hh + 36, 12, style);
}

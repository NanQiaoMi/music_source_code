/**
 * Arknights / Hypergryph V6 — 12 Style-Exclusive Official MV Flagship Prototypes.
 *
 * Each of the 12 visual media owns an unmistakable bespoke composition:
 *   0. PRTS_TACTICAL_VIEWPORT  — Asymmetric 3-zone terminal bay (top rail, center decoded type, lower-right reticle)
 *   1. APOLLO_ORBITAL_PLATE    — Wide planetary horizon arc + stepped tangent-aligned type + upper-right astrolabe
 *   2. BABEL_REDACTED_FOLIO    — -3° under-sheet + crisp cotton folio + top-right taped photo + bottom [NOTE] footnote
 *   3. ENDFIELD_CAD_MONOLITH   — Full-width top cutout hero banner pierced by 3D truss + heavy black/volt lower slab
 *   4. NOIR_CONTACT_SHEET      — Borderless 35mm cinema poster (giant drop-cap, tilted right strip, slash, zero boxes/bars)
 *   5. YAN_CARTOGRAPHY_SCROLL  — Antique 朱丝栏 right-aligned vertical columns + left moon-gate + ghost brush + dual seals
 *   6. LATERANO_ROSE_ALTAR     — Centered symmetrical Gothic triptych altar (central lancet + rose halo + twin wing strips)
 *   7. AEGIR_ABYSSAL_CHART     — Wide sonar bathymetry chart (top-left porthole, volumetric sonar fan, trench profile)
 *   8. KJERAG_GLACIER_PLATE    — Karlan snow-ridge woodcut relief + glacier peak aperture + crimson stamp
 *   9. VICTORIA_OPERA_STAGE    — Velvet proscenium opera stage + octagonal brass medallion + Lissajous escapement
 *   10. SAMI_AURORA_MONOLITH   — Nordic rune lozenge + sweeping emerald/violet boreal ribbons + woodcut hatch
 *   11. KAZIMIERZ_ARENA_DECK   — Skewed neon knight broadcast deck + 3-strip action reel + dual gold/magenta rails
 */

import { drawCoverImageCropped } from "./arknightsCoverPlate";
import {
  drawAnimatedCalloutLeader,
  drawAnimatedCornerLockBrackets,
  drawArchivalStampAndTape,
  drawBaroqueScrollArch,
  drawBotanicalEtchingVignette,
  drawCalligraphicBrushDivider,
  drawCelestialPhaseStrip,
  drawChineseCloudScroll,
  drawConstellationEphemeris,
  drawDendriticSnowCrystal,
  drawDiagonalHatchBand,
  drawFlowingSilkRibbon,
  drawGothicPointedArchTracery,
  drawGothicRoseTracery,
  drawGuillocheRosette,
  drawHazardStripeBand,
  drawHeraldicKnightCrest,
  drawInkWashCloudRibbon,
  drawKineticSpeedBurst,
  drawLissajousScope,
  drawLiveStatusBeacon,
  drawMicroEqualizer,
  drawMicroTelemetryCluster,
  drawOrbitalAstrolabeArc,
  drawOrbitalDialWidget,
  drawOrganicDeckleSilhouette,
  drawPrayerFlagGarland,
  drawPrecisionGearTrain,
  drawRegistrationCross,
  drawSculptedCornerFlourish,
  drawShatteredPrismShards,
  drawSonarSweepOverlay,
  drawStyleOrnamentDivider,
  drawTraditionalPatternBand,
  drawVelvetProsceniumDrape,
  drawVernierCaliberRail,
  drawWaxSealStamp,
  proj3D,
} from "./arknightsGraphics";
import { extractHeroKeyword } from "./arknightsLyricsEngine";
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
  drawStyleNativeBilingualLockup,
  drawTypeAsMaskCutout,
  drawWordUnitKineticLine,
  findUniqueHeroSpan,
  resolveKineticRevealFraction,
  resolveStyleTypographyParams,
  wrapArkLinesWithUnits,
} from "./arknightsTypography";
import { segmentLyricFilmGraphemes } from "./lyricFilmComposition";

export type ArkFlagshipPrototype =
  | "PRTS_TACTICAL_VIEWPORT"
  | "APOLLO_ORBITAL_PLATE"
  | "BABEL_REDACTED_FOLIO"
  | "ENDFIELD_CAD_MONOLITH"
  | "NOIR_CONTACT_SHEET"
  | "YAN_CARTOGRAPHY_SCROLL"
  | "LATERANO_ROSE_ALTAR"
  | "AEGIR_ABYSSAL_CHART"
  | "KJERAG_GLACIER_PLATE"
  | "VICTORIA_OPERA_STAGE"
  | "SAMI_AURORA_MONOLITH"
  | "KAZIMIERZ_ARENA_DECK";

export const ARK_FLAGSHIP_PROTOTYPES: readonly ArkFlagshipPrototype[] = [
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
];

function getHeroWord(rc: ArkPrototypeRenderContext): string {
  const n = rc.node;
  return n.heroKeyword || extractHeroKeyword(n.text) || n.text.slice(0, 4);
}

function drawFlagshipWrappedHeadline(
  rc: ArkPrototypeRenderContext,
  style: ArkArtStyleSpec,
  font: string,
  hero: string,
  x: number,
  maxWidth: number,
  baseFontSize: number,
  lineH: number,
  heroScale: number,
  computeStartY: (lineCount: number, effectiveLineH: number) => number,
  slideOffset?: (idx: number) => number,
  align: "left" | "center" = "left",
  maxBlockHeight?: number
): { count: number; startY: number; bottomY: number; safeLineH: number } {
  const { ctx, node, measureCache } = rc;
  const { fontWeightPrimary, letterSpacingEm } = resolveStyleTypographyParams(style);
  const cjk = isCjkDominant(node.text);
  let effBaseSize = baseFontSize;
  let safeLineH = Math.max(lineH, effBaseSize * Math.max(1.32, heroScale * 1.16));
  let wrapped = wrapArkLinesWithUnits(
    ctx,
    measureCache,
    font,
    node.text,
    node.wordUnits,
    maxWidth,
    2,
    hero,
    heroScale,
    letterSpacingEm
  );

  if (
    typeof maxBlockHeight === "number" &&
    maxBlockHeight > 40 &&
    wrapped.length * safeLineH > maxBlockHeight
  ) {
    const shrink = clamp(maxBlockHeight / (wrapped.length * safeLineH), 0.62, 0.98);
    effBaseSize = Math.max(18, baseFontSize * shrink);
    safeLineH = Math.max(lineH * shrink, effBaseSize * Math.max(1.32, heroScale * 1.16));
    const shrunkFont = buildArkFont(
      cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
      effBaseSize,
      fontWeightPrimary,
      !cjk && style.fontItalicHero
    );
    wrapped = wrapArkLinesWithUnits(
      ctx,
      measureCache,
      shrunkFont,
      node.text,
      node.wordUnits,
      maxWidth,
      2,
      hero,
      heroScale,
      letterSpacingEm
    );
  }

  const startY = computeStartY(wrapped.length, safeLineH);
  wrapped.forEach((line, idx) => {
    const dx = slideOffset ? slideOffset(idx) : 0;
    const lineMaxW = dx > 0 && align === "left" ? Math.max(160, maxWidth - dx) : maxWidth;
    drawWordUnitKineticLine(rc, style, {
      text: line.text,
      heroWord: hero,
      x: x + dx,
      y: startY + idx * safeLineH,
      maxWidth: lineMaxW,
      baseFontSize: effBaseSize,
      align,
      heroScale,
      lineUnits: line.units,
    });
  });

  const bottomY = startY + (wrapped.length - 1) * safeLineH + effBaseSize * heroScale * 0.52;
  return { count: wrapped.length, startY, bottomY, safeLineH };
}

// ---------------------------------------------------------------------------
// 1. PRTS_TACTICAL_VIEWPORT (PRTS-01 Flagship — Asymmetric 3-Zone Terminal Bay)
// ---------------------------------------------------------------------------

function resolveFlagshipEnterP(rc: ArkPrototypeRenderContext): number {
  return rc.reducedMotion ? 1 : smoothstep(0, 0.42, Math.max(0, rc.lifecycle.elapsed));
}

function renderPrtsTacticalViewport(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t12, t60 } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const enterP = resolveFlagshipEnterP(rc);
  const hero = getHeroWord(rc);
  const { fontWeightPrimary } = resolveStyleTypographyParams(style);
  const stepIdx = Math.floor(t12 * 12);

  // Zone 1: Open Asymmetric Top Datum Hairline (V13 de-boxed sculptural terminal bay)
  const railY = -hh + 16;
  const railH = 34;
  const railW = (node.w - 36) * smoothstep(0, 0.55, enterP);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(-hw + 18, railY + 4, 4, railH - 8);
  ctx.strokeStyle = hexToRgba(palette.accent, 0.56);
  ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
  ctx.beginPath();
  ctx.moveTo(-hw + 26, railY + railH);
  ctx.lineTo(-hw + 18 + railW, railY + railH);
  ctx.stroke();
  drawFlowingSilkRibbon(
    ctx,
    -hw + 26,
    railY + railH + 4,
    hw - 32,
    railY + railH + 10,
    7,
    palette.accent,
    palette.accent2,
    t60,
    0.34
  );

  const cipherTag = decodeArkStreamText(
    segmentLyricFilmGraphemes(`${node.codeTag} // ${node.subLabel}`),
    smoothstep(0, 0.6, rev),
    node.seed,
    stepIdx
  );
  ctx.fillStyle = palette.accent;
  ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T6, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(cipherTag, -hw + 38, railY + railH * 0.5, node.w * 0.48);

  drawLiveStatusBeacon(
    ctx,
    hw - 284,
    railY + railH * 0.5,
    "LIVE",
    palette.accent,
    palette.ink,
    t60,
    audio.energy
  );
  drawMicroEqualizer(
    ctx,
    hw - 208,
    railY + 7,
    152,
    20,
    audio.bars32,
    palette.accent,
    palette.danger,
    palette.muted,
    14
  );
  drawRegistrationCross(ctx, hw - 32, railY + railH * 0.5, 8, 2.5, palette.accent, 1.1);

  // Zone 3: Lower-Right Zoomed Reticle Media Plate (staggered entrance + AE corner lock brackets)
  const plateEnter = smoothstep(0.08, 0.58, rev);
  const plateW = node.w * 0.29;
  const plateH = node.h * 0.55;
  const plateX = hw - plateW - 22;
  const plateY = hh - plateH - 20;
  ctx.save();
  ctx.globalAlpha *= 0.25 + 0.75 * plateEnter;
  drawApertureMediaPlate(rc, style, plateX, plateY, plateW, plateH);
  drawSonarSweepOverlay(
    ctx,
    plateX + plateW * 0.5,
    plateY + plateH * 0.5,
    Math.min(plateW, plateH) * 0.36,
    palette.accent,
    palette.ink,
    t60,
    0.34
  );
  drawRegistrationCross(ctx, plateX + 18, plateY + 18, 10, 3, palette.accent, 1.2);
  drawRegistrationCross(
    ctx,
    plateX + plateW - 18,
    plateY + plateH - 18,
    10,
    3,
    palette.accent2,
    1.2
  );
  ctx.restore();
  drawAnimatedCornerLockBrackets(
    ctx,
    plateX - 4,
    plateY - 4,
    plateW + 8,
    plateH + 8,
    14,
    enterP,
    audio.beatPulse,
    palette.accent,
    1.5
  );

  // Zone 2: Center Decoded Headline (NO duplicating giant hero word above!)
  const lx = -hw + 32;
  const lw = plateX - lx - 40;
  drawStyleOrnamentDivider(ctx, lx, railY + railH + 10, lw, style, rev, t60);
  // Crisp tactical vernier caliber rail & coordinate ticks along left headline spine
  drawVernierCaliberRail(
    ctx,
    -hw + 20,
    railY + railH + 16,
    Math.max(80, hh - 92 - (railY + railH + 16)),
    true,
    palette.accent,
    palette.ink,
    t60,
    0.58
  );
  drawAnimatedCalloutLeader(
    ctx,
    plateX + 18,
    plateY + 18,
    plateX - 10,
    plateY - 12,
    plateX - 78,
    "RETICLE",
    palette.accent,
    palette.ink,
    enterP
  );
  const cjk = isCjkDominant(node.text);
  const baseFontSize = ARK_TYPE_SCALE.T2 * 0.88;
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    baseFontSize,
    fontWeightPrimary
  );
  const lineH = ARK_TYPE_SCALE.T2 * 1.18;
  const maxBlockH = hh - 92 - (railY + railH + 22);
  const { bottomY } = drawFlagshipWrappedHeadline(
    rc,
    style,
    font,
    hero,
    lx,
    lw,
    baseFontSize,
    lineH,
    1.34,
    (len, effLineH) => -((len - 1) * effLineH) * 0.5 - 14,
    undefined,
    "left",
    maxBlockH
  );

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      lx,
      Math.min(hh - 74, bottomY + 18),
      lw,
      "left",
      node.index,
      undefined,
      rev,
      t60
    );
  }

  // Sculptural orbital astrolabe arc cradling the lower-right reticle plate
  drawOrbitalAstrolabeArc(
    ctx,
    plateX + plateW * 0.5,
    plateY + plateH * 0.5,
    plateW * 0.68,
    plateH * 0.38,
    -0.28 + t60 * 0.08,
    palette.accent,
    palette.accent2,
    t60,
    0.46
  );
  // Open lower-left asymmetric editorial datum + flowing silk telemetry wave (zero square QR/barcode clutter)
  drawDiagonalHatchBand(
    ctx,
    lx,
    hh - 62,
    Math.max(80, plateX - lx - 48),
    6,
    hexToRgba(palette.accent, 0.3),
    12,
    0.9
  );
  drawFlowingSilkRibbon(
    ctx,
    lx,
    hh - 34,
    Math.max(lx + 120, plateX - 118),
    hh - 38,
    8,
    palette.accent,
    palette.accent2,
    t60,
    0.5
  );
  drawMicroTelemetryCluster(
    ctx,
    plateX - 36,
    hh - 48,
    [
      `NODE.${String(node.index + 1).padStart(2, "0")}`,
      `PH ${((stepIdx * 0.083) % 6.28).toFixed(2)}`,
    ],
    palette.accent,
    palette.muted,
    "right"
  );
}

// ---------------------------------------------------------------------------
// 2. APOLLO_ORBITAL_PLATE (RL-02 Lone Trail Flagship — Horizon Arc + Astrolabe)
// ---------------------------------------------------------------------------

function renderApolloOrbitalPlate(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t60, t12 } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const enterP = resolveFlagshipEnterP(rc);
  const hero = getHeroWord(rc);
  const { fontWeightPrimary } = resolveStyleTypographyParams(style);
  const stepIdx = Math.floor(t12 * 12);

  // Upper-Right Compact Circular Astrolabe Aperture + Constellation Ephemeris
  const dia = clamp(Math.min(node.h * 0.42, node.w * 0.21), 150, 240);
  const ax = hw - dia - 28;
  const ay = -hh + 22;
  const acx = ax + dia * 0.5;
  const acy = ay + dia * 0.5;

  drawConstellationEphemeris(
    ctx,
    acx,
    acy,
    dia * 0.66,
    palette.ink,
    palette.accent,
    palette.accent2,
    t60,
    0.58
  );

  // Subtle orbital astrolabe aura & vernier degree ticks
  ctx.save();
  ctx.strokeStyle = hexToRgba(palette.accent, 0.22);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(acx, acy, dia * 0.55, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = hexToRgba(palette.muted, 0.5);
  ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
  ctx.beginPath();
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2 + t60 * 0.05;
    const len = i % 6 === 0 ? 10 : 5;
    ctx.moveTo(acx + Math.cos(a) * (dia * 0.54), acy + Math.sin(a) * (dia * 0.54));
    ctx.lineTo(acx + Math.cos(a) * (dia * 0.54 + len), acy + Math.sin(a) * (dia * 0.54 + len));
  }
  ctx.stroke();
  ctx.restore();

  drawApertureMediaPlate(rc, style, ax, ay, dia, dia);
  drawAnimatedCornerLockBrackets(
    ctx,
    ax - 8,
    ay - 8,
    dia + 16,
    dia + 16,
    14,
    enterP,
    audio.beatPulse,
    hexToRgba(palette.accent, 0.72),
    1.4
  );
  drawOrbitalDialWidget(
    ctx,
    acx - dia * 0.12,
    Math.min(hh - 122, ay + dia + 42),
    24,
    t60,
    audio,
    palette.accent,
    palette.accent2,
    palette.muted
  );
  drawAnimatedCalloutLeader(
    ctx,
    acx + dia * 0.25,
    ay + dia - 6,
    acx + dia * 0.34,
    ay + dia + 20,
    hw - 26,
    "ASTRO",
    palette.accent,
    palette.ink,
    enterP
  );

  ctx.save();
  ctx.strokeStyle = hexToRgba(palette.accent2, 0.72);
  ctx.lineWidth = ARK_LINE_WIDTHS.rule;
  ctx.beginPath();
  ctx.ellipse(acx, acy, dia * 0.62, dia * 0.22, t60 * 0.22 + 0.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(palette.accent, 0.38);
  ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
  ctx.beginPath();
  ctx.arc(acx, acy, dia * 0.56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Wide Illuminated Planetary Horizon Arc sweeping across lower field (staggered draw-in)
  const arcR = node.w * 0.78;
  const arcCy = hh + arcR - node.h * 0.22;
  const arcEnd = Math.PI * (1.18 + 0.64 * smoothstep(0.08, 0.9, enterP));
  ctx.save();
  ctx.beginPath();
  ctx.rect(-hw, -hh, node.w, node.h);
  ctx.clip();

  ctx.strokeStyle = hexToRgba(palette.accent, 0.16);
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(0, arcCy, arcR, Math.PI * 1.18, arcEnd);
  ctx.stroke();

  ctx.strokeStyle = hexToRgba(palette.accent, 0.68);
  ctx.lineWidth = ARK_LINE_WIDTHS.rule * 1.4;
  ctx.beginPath();
  ctx.arc(0, arcCy, arcR, Math.PI * 1.18, arcEnd);
  ctx.stroke();

  ctx.strokeStyle = hexToRgba(palette.accent2, 0.42);
  ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
  ctx.beginPath();
  ctx.arc(0, arcCy, arcR - 14, Math.PI * 1.2, Math.min(Math.PI * 1.8, arcEnd));
  ctx.stroke();

  // Horizon vernier degree ticks
  ctx.strokeStyle = hexToRgba(palette.accent, 0.45);
  ctx.beginPath();
  for (let i = 0; i <= 16; i += 1) {
    const a = Math.PI * (1.22 + (i / 16) * 0.56);
    if (a > arcEnd) break;
    const tickL = i % 4 === 0 ? 10 : 5;
    ctx.moveTo(Math.cos(a) * arcR, arcCy + Math.sin(a) * arcR);
    ctx.lineTo(Math.cos(a) * (arcR - tickL), arcCy + Math.sin(a) * (arcR - tickL));
  }
  ctx.stroke();

  // Orbital probe gliding along planetary horizon arc
  const probeAngle = Math.PI * (1.28 + rev * 0.44);
  const probeX = Math.cos(probeAngle) * arcR;
  const probeY = arcCy + Math.sin(probeAngle) * arcR;
  ctx.fillStyle = palette.accent2;
  ctx.beginPath();
  ctx.arc(probeX, probeY, 4.5 + audio.bass * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Safe left text column strictly bounded away from upper-right astrolabe
  const lx = -hw + 36;
  const safeColRight = ax - 42;
  const textMaxW = Math.max(180, safeColRight - lx);

  // V13 Open Orbital Astrolabe Arc & open left meridian hairlines (zero rectangular box!)
  drawOrbitalAstrolabeArc(
    ctx,
    acx,
    acy,
    dia * 0.84,
    dia * 0.36,
    t60 * 0.14 + 0.34,
    palette.accent,
    palette.accent2,
    t60,
    0.58
  );
  drawFlowingSilkRibbon(
    ctx,
    lx - 12,
    hh - 96,
    safeColRight + 16,
    hh - 118,
    12,
    palette.accent,
    palette.accent2,
    t60,
    0.42
  );
  ctx.strokeStyle = hexToRgba(palette.accent, 0.3);
  ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
  ctx.beginPath();
  ctx.moveTo(lx - 16, -hh + 26);
  ctx.lineTo(lx - 16, -hh + 26 + node.h * 0.56 * smoothstep(0.05, 0.8, enterP));
  for (let my = -hh + 36; my < -hh + 18 + node.h * 0.54; my += 22) {
    ctx.moveTo(lx - 16, my);
    ctx.lineTo(lx - 10, my);
  }
  ctx.stroke();

  ctx.fillStyle = hexToRgba(palette.accent, 0.88);
  ctx.font = buildArkFont("LATIN_WIDE", ARK_TYPE_SCALE.T3 * 1.05, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(String(node.index + 1).padStart(2, "0"), lx, -hh + 24);

  ctx.fillStyle = palette.muted;
  ctx.font = buildArkFont("MONO_DATA", 11, 600);
  ctx.fillText(
    `APO ${Math.round(6200 + Math.abs(node.x * 0.15))}M  ·  ΔV ${(7.4 + audio.bass * 1.8).toFixed(2)} KM/S`,
    lx + 70,
    -hh + 34,
    Math.max(80, textMaxW - 70)
  );
  drawStyleOrnamentDivider(ctx, lx, -hh + 60, textMaxW, style, rev, t60);

  // Stepped tangent-aligned typography strictly clamped inside `safeColRight`
  const cjk = isCjkDominant(node.text);
  const baseFontSize = ARK_TYPE_SCALE.T2 * 0.84;
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    baseFontSize,
    fontWeightPrimary
  );
  const lineH = ARK_TYPE_SCALE.T2 * 1.16;
  const canStagger = safeColRight - (lx + 20) >= 240;
  const { count: lineCount, bottomY } = drawFlagshipWrappedHeadline(
    rc,
    style,
    font,
    hero,
    lx,
    textMaxW,
    baseFontSize,
    lineH,
    1.34,
    (len, effLineH) => -((len - 1) * effLineH) * 0.5 - 18,
    (idx) => (idx > 0 && canStagger ? idx * 20 : 0),
    "left",
    node.h * 0.44
  );

  if (node.translation) {
    const transShift = lineCount > 1 && canStagger ? 20 : 0;
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      lx + transShift,
      Math.min(hh - 84, bottomY + 18),
      Math.max(180, safeColRight - (lx + transShift)),
      "left",
      node.index,
      undefined,
      rev,
      t60
    );
  }

  drawCelestialPhaseStrip(
    ctx,
    lx + textMaxW * 0.5,
    hh - 58,
    Math.min(200, textMaxW * 0.62),
    palette.ink,
    palette.accent,
    t60,
    0.62
  );
  drawLiveStatusBeacon(
    ctx,
    lx,
    hh - 36,
    "ORB // TELEM",
    palette.accent,
    palette.ink,
    t60,
    audio.energy
  );

  // Lissajous phase curve + 12fps ticking telemetry tucked cleanly in lower-right under astrolabe
  drawLissajousScope(
    ctx,
    hw - 72,
    hh - 74,
    36,
    24,
    t60,
    audio.energy,
    palette.muted,
    palette.accent
  );
  drawMicroTelemetryCluster(
    ctx,
    hw - 122,
    hh - 78,
    ["TRIMOUNT // ORB", `AZ ${(stepIdx * 3) % 360}°`],
    palette.accent,
    palette.muted,
    "right"
  );

  drawMicroEqualizer(
    ctx,
    hw - 280,
    hh - 42,
    168,
    16,
    audio.bars32,
    palette.accent,
    palette.accent2,
    palette.muted,
    14
  );
}

// ---------------------------------------------------------------------------
// 3. BABEL_REDACTED_FOLIO (BBL-03 Museum-Grade Multi-Layered Archival Dossier)
// ---------------------------------------------------------------------------

function renderBabelRedactedFolio(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t60, t12 } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const enterP = resolveFlagshipEnterP(rc);
  const hero = getHeroWord(rc);
  const { fontWeightPrimary } = resolveStyleTypographyParams(style);
  const stepIdx = Math.floor(t12 * 12);

  // Layer 1: -3.2° Aged Kraft Organic Deckle Backing Sheet (handmade torn cotton contour, zero rigid box)
  ctx.save();
  ctx.rotate(-0.052);
  drawOrganicDeckleSilhouette(
    ctx,
    -hw + 14,
    -hh + 14,
    node.w - 28,
    node.h - 28,
    hexToRgba(palette.surface, 0.94),
    hexToRgba(palette.ink, 0.28),
    node.seed + 3,
    0.92
  );
  ctx.restore();

  // Layer 2: +1.5° Tilted Handmade Cotton Index Slip peeking organically
  ctx.save();
  ctx.rotate(0.025);
  drawOrganicDeckleSilhouette(
    ctx,
    -hw + 20,
    -hh + 12,
    node.w - 46,
    node.h - 32,
    "#EFE7D6",
    hexToRgba(palette.accent, 0.28),
    node.seed + 17,
    0.9
  );
  ctx.restore();

  // Layer 3: Master Handmade Cotton Folio with organic deckle edge & flowing crimson archival silk threads
  drawOrganicDeckleSilhouette(
    ctx,
    -hw + 18,
    -hh + 18,
    node.w - 36,
    node.h - 36,
    hexToRgba(palette.bg, 0.97),
    hexToRgba(palette.ink, 0.36),
    node.seed + 31,
    0.98
  );
  drawFlowingSilkRibbon(
    ctx,
    -hw + 38,
    -hh + 34,
    hw - 54,
    -hh + 28,
    6,
    palette.accent,
    palette.accent2,
    t60,
    0.44
  );
  drawFlowingSilkRibbon(
    ctx,
    -hw + 44,
    hh - 30,
    hw - 44,
    hh - 36,
    7,
    palette.accent,
    palette.ink,
    t60 + 1.2,
    0.36
  );

  // Subtle botanical line-engraving & guilloché rosette tucked into archival margins
  drawBotanicalEtchingVignette(
    ctx,
    -hw + 114,
    hh - 108,
    42,
    palette.ink,
    palette.accent,
    node.seed,
    0.28
  );
  drawGuillocheRosette(ctx, hw - 76, hh - 134, 20, palette.ink, palette.accent, t60, 0.32);

  // Subtle typewriter vertical margin rule & faint ledger guide lines across folio
  ctx.save();
  ctx.strokeStyle = hexToRgba(palette.accent, 0.22);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-hw + 36, -hh + 24);
  ctx.lineTo(-hw + 36, hh - 24);
  ctx.stroke();

  ctx.strokeStyle = hexToRgba(palette.ink, 0.055);
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (let ly = -hh + 76; ly < hh - 52; ly += 28) {
    ctx.moveTo(-hw + 40, ly);
    ctx.lineTo(hw - 42, ly);
  }
  ctx.stroke();
  ctx.restore();

  // V14 Archival swallowtail crimson bookmark ribbon + calligraphic header rule (zero rigid tab box)
  ctx.fillStyle = hexToRgba(palette.accent, 0.88);
  ctx.beginPath();
  ctx.moveTo(-hw + 24, -hh + 14);
  ctx.lineTo(-hw + 35, -hh + 14);
  ctx.lineTo(-hw + 35, -hh + 44);
  ctx.lineTo(-hw + 29.5, -hh + 37);
  ctx.lineTo(-hw + 24, -hh + 44);
  ctx.closePath();
  ctx.fill();

  drawCalligraphicBrushDivider(
    ctx,
    -hw + 114,
    -hh + 14,
    136,
    palette.ink,
    palette.accent,
    rc.t60,
    0.58
  );
  drawDiagonalHatchBand(
    ctx,
    hw - 36,
    -hh + 30,
    8,
    node.h - 80,
    hexToRgba(palette.ink, 0.14),
    9,
    0.9
  );

  // Giant faint Roman folio watermark tucked strictly bottom-left outer corner
  ctx.fillStyle = hexToRgba(palette.ink, 0.045);
  ctx.font = buildArkFont("LATIN_EDITORIAL", 160, 700, true);
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText(`No.${String(node.index + 1).padStart(2, "0")}`, -hw + 42, hh - 46);

  // Taped Tilted Photo Pinned Top-Right + 4 triangular photo corner mounts + archival stamp & tape
  const plateW = node.w * 0.27;
  const plateH = node.h * 0.46;
  const plateX = hw - plateW - 44;
  const plateY = -hh + 34;
  drawApertureMediaPlate(rc, style, plateX, plateY, plateW, plateH);
  // Crisp triangular photo corner mounts (◤◥◣◢)
  const cm = 11;
  ctx.fillStyle = hexToRgba(palette.ink, 0.72);
  const drawTriCorner = (cx: number, cy: number, sx: number, sy: number) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + sx * cm, cy);
    ctx.lineTo(cx, cy + sy * cm);
    ctx.closePath();
    ctx.fill();
  };
  drawTriCorner(plateX - 2, plateY - 2, 1, 1);
  drawTriCorner(plateX + plateW + 2, plateY - 2, -1, 1);
  drawTriCorner(plateX - 2, plateY + plateH + 2, 1, -1);
  drawTriCorner(plateX + plateW + 2, plateY + plateH + 2, -1, -1);
  drawArchivalStampAndTape(
    ctx,
    plateX - 6,
    plateY - 6,
    plateW + 12,
    plateH + 12,
    palette.accent,
    palette.ink,
    `FOLIO.${String(node.index + 1).padStart(2, "0")}`,
    node.seed,
    0.88
  );
  drawFlowingSilkRibbon(
    ctx,
    plateX - 18,
    plateY + plateH + 10,
    plateX + plateW + 10,
    plateY + plateH - 4,
    8,
    palette.accent,
    palette.ink,
    t60,
    0.5
  );
  drawWaxSealStamp(
    ctx,
    plateX + plateW - 12,
    plateY + plateH - 10,
    21,
    style.sealGlyph,
    palette.accent,
    palette.bg,
    -0.14
  );

  // Left/Center Manuscript Column
  const lx = -hw + 48;
  const lw = plateX - lx - 40;

  ctx.fillStyle = palette.accent;
  ctx.font = buildArkFont("MONO_DATA", 11, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`DECLASSIFIED // FOLIO ${String(node.index + 1).padStart(2, "0")}`, lx, -hh + 36);

  drawLiveStatusBeacon(
    ctx,
    lx + lw - 74,
    -hh + 42,
    "ARCHIVE",
    palette.accent,
    palette.ink,
    t60,
    audio.energy
  );
  drawStyleOrnamentDivider(ctx, lx, -hh + 58, lw, style, Math.max(rev, enterP), t60);

  const cjk = isCjkDominant(node.text);
  const baseFontSize = ARK_TYPE_SCALE.T2 * 0.88;
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    baseFontSize,
    fontWeightPrimary
  );
  const lineH = ARK_TYPE_SCALE.T2 * 1.22;
  const { bottomY } = drawFlagshipWrappedHeadline(
    rc,
    style,
    font,
    hero,
    lx,
    lw,
    baseFontSize,
    lineH,
    1.4,
    (len, effLineH) => -((len - 1) * effLineH) * 0.5 - 14,
    undefined,
    "left",
    hh - 108 - (-hh + 68)
  );

  // Dual staggered redaction peel bars cleanly placed below headline bottomY
  const barP = smoothstep(0, 0.72, rev);
  const barY = clamp(bottomY + 18, 28, hh - 92);
  ctx.fillStyle = palette.ink;
  ctx.fillRect(lx, barY, lw * (1 - barP) * 0.55, 7);
  ctx.fillStyle = hexToRgba(palette.accent, 0.75);
  ctx.fillRect(lx, barY + 11, lw * smoothstep(0.1, 0.85, rev) * 0.36, 2.5);

  // Footnote Bilingual Note at Bottom (strictly below redaction bar)
  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      lx,
      Math.max(barY + 32, hh - 46),
      node.w - 116,
      "left",
      node.index,
      undefined,
      rev,
      t60
    );
  }
  drawBotanicalEtchingVignette(
    ctx,
    hw - 78,
    hh - 96,
    28,
    palette.ink,
    palette.accent,
    node.seed + 19,
    0.34
  );
  drawMicroTelemetryCluster(
    ctx,
    hw - 50,
    hh - 68,
    ["KAZDEL // ARCHIVE", `REC.${String(stepIdx % 100).padStart(2, "0")}`],
    palette.accent,
    palette.muted,
    "right"
  );
}

// ---------------------------------------------------------------------------
// 4. ENDFIELD_CAD_MONOLITH (EF-04 Talos-II Brutalism Flagship)
// ---------------------------------------------------------------------------

function renderEndfieldCadMonolith(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t60, t12, reducedMotion } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const enterP = resolveFlagshipEnterP(rc);
  const hero = getHeroWord(rc);
  const { fontWeightPrimary } = resolveStyleTypographyParams(style);
  const stepIdx = Math.floor(t12 * 12);

  // Left vertical volt structural spine + top hazard stripe rail
  ctx.fillStyle = palette.accent;
  ctx.fillRect(-hw, -hh, 14, node.h * smoothstep(0, 0.5, enterP));
  drawHazardStripeBand(
    ctx,
    -hw + 14,
    -hh,
    node.w - 14,
    18,
    palette.accent,
    palette.surface,
    16,
    reducedMotion ? 0 : t60 * 32
  );

  // Full-Width Top Brutalist Type-as-Mask Hero Banner pierced by 3D truss artwork
  const bannerY = -hh + 28;
  const bannerH = node.h * 0.4;
  const bannerW = node.w - 56;
  const bannerX = -hw + 36;

  // 3D isometric industrial truss struts piercing behind/across the hero banner
  ctx.save();
  ctx.beginPath();
  ctx.rect(bannerX, bannerY, bannerW, bannerH);
  ctx.clip();
  ctx.strokeStyle = hexToRgba(palette.accent2, 0.36);
  ctx.lineWidth = 1.4;
  const trussYaw = reducedMotion ? 0.35 : t60 * 0.25;
  const trussVerts: readonly [number, number, number][] = [
    [-2.4, -0.6, -0.4],
    [2.4, -0.6, -0.4],
    [2.4, 0.6, 0.4],
    [-2.4, 0.6, 0.4],
    [-2.4, 0.6, -0.4],
    [2.4, -0.6, 0.4],
  ];
  const projected = trussVerts.map(([vx, vy, vz]) => proj3D(vx, vy, vz, 0.3, trussYaw, 0.12, 160));
  ctx.beginPath();
  for (let i = 0; i < projected.length - 1; i += 1) {
    ctx.moveTo(projected[i]!.x, bannerY + bannerH * 0.5 + projected[i]!.y);
    ctx.lineTo(projected[i + 1]!.x, bannerY + bannerH * 0.5 + projected[i + 1]!.y);
  }
  ctx.stroke();
  ctx.restore();

  const parallax = reducedMotion ? 0 : Math.sin(t60 * 1.4) * 12 + audio.subBass * 12;
  drawKineticSpeedBurst(
    ctx,
    bannerX + bannerW - 58,
    bannerY + 42,
    18,
    42,
    palette.accent,
    palette.accent2,
    t60,
    audio.energy,
    0.36
  );
  drawHeraldicKnightCrest(
    ctx,
    bannerX + bannerW - 58,
    bannerY + 42,
    26,
    palette.accent,
    palette.accent2,
    palette.ink,
    t60,
    0.54
  );
  drawTypeAsMaskCutout(rc, style, {
    text: hero.toUpperCase(),
    x: 10,
    y: bannerY + bannerH * 0.5,
    boxW: bannerW,
    boxH: bannerH,
    fontSize: 128,
    coverPlate: rc.coverArtPlateEnabled !== false ? (rc.coverPlate ?? null) : null,
    parallaxShiftX: parallax,
  });

  // V13 Open Asymmetric Swept Wing Architecture + Orbital Truss Arc (zero heavy closed box slab)
  const slabY = bannerY + bannerH + 18;
  const slabH = hh - slabY - 18;
  drawOrbitalAstrolabeArc(
    ctx,
    bannerX + bannerW - 58,
    bannerY + 42,
    84,
    34,
    -0.36 + t60 * 0.1,
    palette.accent,
    palette.accent2,
    t60,
    0.46
  );
  ctx.save();
  ctx.strokeStyle = hexToRgba(palette.accent, 0.78);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(bannerX, slabY + slabH);
  ctx.lineTo(bannerX, slabY);
  ctx.lineTo(bannerX + (bannerW - 36) * smoothstep(0.05, 0.7, enterP), slabY);
  ctx.lineTo(bannerX + bannerW * smoothstep(0.05, 0.7, enterP), slabY + 26);
  ctx.stroke();
  ctx.restore();
  drawFlowingSilkRibbon(
    ctx,
    bannerX + 18,
    slabY + slabH - 4,
    bannerX + bannerW - 24,
    slabY + slabH - 10,
    8,
    palette.accent,
    palette.accent2,
    t60,
    0.5
  );
  drawTraditionalPatternBand(
    ctx,
    bannerX + 12,
    slabY + 2,
    Math.max(120, bannerW - 180),
    8,
    "chevron-stream",
    hexToRgba(palette.accent, 0.35),
    palette.accent,
    t60
  );
  ctx.fillStyle = palette.accent;
  ctx.fillRect(bannerX, slabY, 10, slabH);
  drawDiagonalHatchBand(
    ctx,
    bannerX + bannerW - 44,
    slabY + 26,
    24,
    slabH - 52,
    hexToRgba(palette.accent, 0.24),
    10,
    1.1
  );
  drawPrecisionGearTrain(
    ctx,
    bannerX + bannerW - 76,
    slabY + slabH * 0.44,
    20,
    palette.muted,
    palette.accent,
    t60,
    0.42
  );

  const tx = bannerX + 34;
  const tw = bannerW - 210;
  drawStyleOrnamentDivider(ctx, tx, slabY + 16, Math.max(100, tw - 12), style, rev, t60);
  const cjk = isCjkDominant(node.text);
  const baseFontSize = ARK_TYPE_SCALE.T2 * 0.86;
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    baseFontSize,
    fontWeightPrimary
  );
  const lineH = ARK_TYPE_SCALE.T2 * 1.14;
  const { bottomY } = drawFlagshipWrappedHeadline(
    rc,
    style,
    font,
    hero,
    tx,
    tw,
    baseFontSize,
    lineH,
    1.28,
    (len, effLineH) => slabY + slabH * 0.38 - (len - 1) * effLineH * 0.5,
    undefined,
    "left",
    slabH * 0.66
  );

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      tx,
      Math.min(hh - 34, bottomY + 18),
      tw,
      "left",
      node.index,
      undefined,
      rev,
      t60
    );
  }
  drawLiveStatusBeacon(
    ctx,
    bannerX + bannerW - 144,
    slabY + 20,
    "GRID // SYNC",
    palette.accent,
    palette.ink,
    t60,
    audio.energy
  );
  drawOrbitalAstrolabeArc(
    ctx,
    bannerX + bannerW - 182,
    slabY + slabH - 26,
    24,
    12,
    t60 * 0.2,
    palette.accent,
    palette.accent2,
    t60,
    0.55
  );
  drawMicroTelemetryCluster(
    ctx,
    bannerX + bannerW - 16,
    slabY + slabH - 46,
    ["TALOS-II // SYS", `CLK ${String(stepIdx % 1000).padStart(3, "0")}`],
    palette.accent,
    palette.muted,
    "right"
  );
  drawVernierCaliberRail(
    ctx,
    bannerX + 28,
    slabY + slabH - 12,
    Math.max(120, bannerW - 236),
    false,
    palette.accent,
    palette.ink,
    t60,
    0.5
  );
  drawMicroEqualizer(
    ctx,
    bannerX + bannerW - 156,
    slabY + slabH - 22,
    132,
    12,
    audio.bars32,
    palette.accent,
    palette.accent2,
    palette.muted,
    14
  );
}

// ---------------------------------------------------------------------------
// 5. NOIR_CONTACT_SHEET (SRC-04 Siracusa 35mm Cinema Poster — ZERO Boxes/Bars)
// ---------------------------------------------------------------------------

function renderNoirContactSheet(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t60, t12, reducedMotion } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const enterP = resolveFlagshipEnterP(rc);
  const hero = getHeroWord(rc);
  const { fontWeightPrimary } = resolveStyleTypographyParams(style);
  const stepIdx = Math.floor(t12 * 12);

  // Borderless subtle zero-stretch print wash over vast negative space
  if (rc.coverPlate && rc.coverArtPlateEnabled !== false) {
    ctx.save();
    ctx.globalAlpha *= 0.12;
    drawCoverImageCropped(ctx, rc.coverPlate, -hw, -hh, node.w, node.h, {
      focalX: 0.5,
      focalY: 0.5,
      zoom: reducedMotion ? 1 : 1.04,
    });
    ctx.restore();
  }

  // Tilted / offset 35mm contact strip on right (NO bounding card)
  const stripW = node.w * 0.3;
  const stripH = node.h - 44;
  const stripCx = hw - stripW * 0.5 - 28;
  const stripCy = 8;
  ctx.save();
  ctx.translate(stripCx, stripCy);
  ctx.rotate(0.045);
  drawCollageStripMediaPlate(rc, style, -stripW * 0.5, -stripH * 0.5, stripW, stripH, rev, 3);
  ctx.fillStyle = palette.bg;
  for (let s = 0; s < 10; s += 1) {
    const sy = -stripH * 0.5 + 10 + s * ((stripH - 20) / 10);
    ctx.fillRect(-stripW * 0.5 + 4, sy, 5, 9);
    ctx.fillRect(stripW * 0.5 - 9, sy, 5, 9);
  }
  ctx.restore();

  // 45° crimson razor slash across open negative space (staggered draw-in)
  const bladeP = smoothstep(0, 0.45, Math.max(rev, enterP));
  ctx.save();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = ARK_LINE_WIDTHS.accent + audio.snarePulse * 3.2;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.78, hh * 0.84);
  ctx.lineTo(-hw * 0.78 + hw * 1.48 * bladeP, hh * 0.84 - hh * 1.68 * bladeP);
  ctx.stroke();
  ctx.restore();

  // Giant italic crimson drop-cap + borderless cinema poster typography (ZERO boxes/bars)
  const lx = -hw + 32;
  const lw = stripCx - stripW * 0.5 - lx - 48;
  const heroChar = segmentLyricFilmGraphemes(hero)[0] ?? "S";

  ctx.fillStyle = hexToRgba(palette.accent, 0.24);
  ctx.font = buildArkFont("LATIN_EDITORIAL", 220, 700, true);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(heroChar.toUpperCase(), lx - 14, -26);

  drawMicroTelemetryCluster(
    ctx,
    lx,
    -hh + 20,
    ["35MM MONOGRAPH", `FRM.${String(stepIdx % 1000).padStart(3, "0")}`],
    palette.accent,
    palette.muted,
    "left"
  );
  drawStyleOrnamentDivider(ctx, lx + 18, -hh + 48, lw * 0.72, style, rev, t60);
  drawAnimatedCalloutLeader(
    ctx,
    stripCx - stripW * 0.46,
    -hh + 62,
    stripCx - stripW * 0.56,
    -hh + 36,
    stripCx - stripW * 0.56 - 56,
    "35MM",
    palette.accent,
    palette.ink,
    enterP
  );

  const cjk = isCjkDominant(node.text);
  const baseFontSize = ARK_TYPE_SCALE.T2 * 0.92;
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    baseFontSize,
    fontWeightPrimary,
    !cjk && style.fontItalicHero
  );
  const lineH = ARK_TYPE_SCALE.T2 * 1.24;
  const slide = !reducedMotion ? (1 - smoothstep(0, 0.6, rev)) * 28 : 0;
  const { bottomY } = drawFlagshipWrappedHeadline(
    rc,
    style,
    font,
    hero,
    lx + 18,
    lw,
    baseFontSize,
    lineH,
    1.44,
    (len, effLineH) => -((len - 1) * effLineH) * 0.5 - 12,
    () => slide,
    "left",
    node.h * 0.58
  );

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      lx + 18,
      Math.min(hh - 36, bottomY + 20),
      lw,
      "left",
      node.index,
      undefined,
      rev,
      t60
    );
  }
  drawGuillocheRosette(ctx, lx + 28, hh - 56, 18, palette.muted, palette.accent, t60, 0.22);
  drawLiveStatusBeacon(
    ctx,
    lx,
    hh - 20,
    "35MM // ROLL",
    palette.accent,
    palette.ink,
    t60,
    audio.energy
  );
}

// ---------------------------------------------------------------------------
// 6. YAN_CARTOGRAPHY_SCROLL (YAN-05 Antique 朱丝栏 Right-Aligned Scroll)
// ---------------------------------------------------------------------------

function renderYanCartographyScroll(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t12, t60, reducedMotion } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const enterP = resolveFlagshipEnterP(rc);
  const hero = getHeroWord(rc);
  const { fontWeightPrimary } = resolveStyleTypographyParams(style);
  const sealStep = Math.floor(t12 * 12);

  // Giant faint Ma Shan Zheng ghost glyph
  const brushChar = segmentLyricFilmGraphemes(hero)[0] ?? "禾";
  ctx.save();
  ctx.font = buildArkFont("CJK_BRUSH", 300, 400);
  ctx.fillStyle = hexToRgba(palette.ink, 0.065);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(brushChar, -hw * 0.12, 0);
  ctx.restore();

  // Frameless ink roundel aperture on left + corner seal lock brackets + wax roundel stamp + 祥云 + botanical etching
  const moonDia = Math.min(node.h * 0.58, node.w * 0.34);
  drawApertureMediaPlate(rc, style, -hw + 28, -moonDia * 0.5 - 16, moonDia, moonDia);
  drawCelestialPhaseStrip(
    ctx,
    -hw + 28 + moonDia * 0.5,
    Math.max(-hh + 56, -moonDia * 0.5 - 38),
    Math.min(180, moonDia * 0.82),
    palette.ink,
    palette.accent,
    t60,
    0.52
  );
  drawFlowingSilkRibbon(
    ctx,
    -hw + 20,
    moonDia * 0.5 + 8,
    hw - 36,
    -hh + 44,
    16,
    palette.accent2,
    palette.accent,
    t60,
    0.34
  );
  drawChineseCloudScroll(ctx, -hw + 44, hh - 74, 0.65, palette.accent2, 0.48, false);
  drawBotanicalEtchingVignette(
    ctx,
    -hw + 28 + moonDia * 0.55,
    hh - 74,
    34,
    palette.ink,
    palette.accent,
    node.seed + 5,
    0.34
  );
  drawAnimatedCornerLockBrackets(
    ctx,
    -hw + 24,
    -moonDia * 0.5 - 20,
    moonDia + 8,
    moonDia + 8,
    12,
    enterP,
    audio.beatPulse,
    hexToRgba(palette.accent, 0.62),
    1.3
  );
  drawWaxSealStamp(
    ctx,
    -hw + 28 + moonDia - 12,
    moonDia * 0.5 - 24,
    20,
    style.sealGlyph,
    palette.accent,
    palette.bg,
    0.08
  );
  drawMicroTelemetryCluster(
    ctx,
    -hw + 28,
    -hh + 20,
    ["大荒勘测 · 卷轴", `SEC.${String(node.index + 1).padStart(2, "0")}`],
    palette.accent,
    palette.muted,
    "left"
  );
  drawLiveStatusBeacon(
    ctx,
    -hw + 28,
    hh - 30,
    "勘测 // LIVE",
    palette.accent,
    palette.ink,
    t60,
    audio.energy
  );

  // Right-aligned antique 朱丝栏 vertical columns
  const colAreaLeft = -hw + moonDia + 58;
  const colAreaRight = hw - 32;
  const colAreaW = Math.max(220, colAreaRight - colAreaLeft);
  const isCjk = isCjkDominant(node.text);

  // Top 回纹 silk scroll trim + mirrored 祥云 cloud-scroll + 朱丝栏 horizon rules draw in right-to-left
  drawTraditionalPatternBand(
    ctx,
    colAreaLeft,
    -hh + 14,
    colAreaW,
    9,
    "huiwen",
    hexToRgba(palette.accent2, 0.45),
    palette.accent,
    t60
  );
  drawChineseCloudScroll(ctx, colAreaRight - 46, hh - 76, 0.56, palette.accent, 0.44, true);
  const ruleLeft = colAreaRight - colAreaW * smoothstep(0.08, 0.88, enterP);
  ctx.strokeStyle = hexToRgba(palette.accent, 0.45);
  ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
  ctx.beginPath();
  ctx.moveTo(ruleLeft, -hh + 30);
  ctx.lineTo(colAreaRight, -hh + 30);
  ctx.moveTo(ruleLeft, hh - 94);
  ctx.lineTo(colAreaRight, hh - 94);
  ctx.stroke();
  drawStyleOrnamentDivider(ctx, colAreaLeft, hh - 86, colAreaW, style, rev, t60);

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

    const maxPerCol = 8;
    const colCount = Math.max(1, Math.min(3, Math.ceil(graphemes.length / maxPerCol)));
    const perCol = Math.max(1, Math.ceil(graphemes.length / colCount));
    const spanH = node.h - 166;
    const glyphSize = clamp(Math.floor((spanH / Math.max(4, perCol)) * 0.78), 30, 56);
    const glyphStep = Math.min(glyphSize * 1.22, spanH / Math.max(1, perCol));
    const colSpacing = glyphSize * 1.68;

    // Right-aligned 朱丝栏 column borders
    ctx.strokeStyle = hexToRgba(palette.accent, 0.44);
    ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
    ctx.beginPath();
    for (let c = 0; c <= colCount; c += 1) {
      const lx = colAreaRight - c * colSpacing;
      ctx.moveTo(lx, -hh + 30);
      ctx.lineTo(lx, -hh + 30 + (node.h - 124) * smoothstep(0.12, 0.92, enterP));
    }
    ctx.stroke();

    ctx.font = buildArkFont(style.fontPrimaryCjk, glyphSize, fontWeightPrimary);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const visibleCount = Math.ceil(graphemes.length * rev);

    for (let i = 0; i < visibleCount; i += 1) {
      const col = Math.floor(i / perCol);
      const row = i % perCol;
      const colItems = Math.min(perCol, graphemes.length - col * perCol);
      const gx = colAreaRight - (col + 0.5) * colSpacing;
      const gy = -32 - (colItems - 1) * glyphStep * 0.5 + row * glyphStep;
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
        ctx.fillStyle = "#FAF9F6";
      } else {
        ctx.fillStyle = palette.ink;
      }
      ctx.fillText(ch, gx, gy);
    }
  } else {
    // Non-CJK preserves word spaces cleanly in the right scroll bay
    drawWordUnitKineticLine(rc, style, {
      text: node.text,
      heroWord: hero,
      x: colAreaLeft + 12,
      y: -30,
      maxWidth: colAreaW - 24,
      baseFontSize: ARK_TYPE_SCALE.T2 * 0.84,
      align: "left",
      heroScale: 1.36,
    });
  }

  // V14 Atmospheric sumi-e & celadon mountain mist ribbon along the scroll base
  drawInkWashCloudRibbon(
    ctx,
    -hw + 24,
    hh - 96,
    node.w - 48,
    72,
    palette.accent2,
    palette.accent,
    rc.t60,
    node.seed + 11,
    0.52
  );

  // Dual Red / White Carved Seals (白文 + 朱文) at bottom-left of scroll area
  const jx = reducedMotion ? 0 : (hash2D(node.seed, sealStep) - 0.5) * 1.4;
  const jy = reducedMotion ? 0 : (hash2D(node.seed + 31, sealStep) - 0.5) * 1.4;

  const s1x = colAreaLeft + jx;
  const s1y = hh - 74 + jy;
  ctx.fillStyle = palette.accent;
  ctx.fillRect(s1x, s1y, 38, 38);
  ctx.strokeStyle = palette.bg;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(s1x + 3, s1y + 3, 32, 32);
  ctx.fillStyle = "#FAF9F6";
  ctx.font = buildArkFont(style.fontPrimaryCjk, 14, 700);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(style.sealGlyph, s1x + 19, s1y + 19);

  const s2x = s1x + 46;
  const s2y = s1y;
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2.0;
  ctx.strokeRect(s2x, s2y, 38, 38);
  ctx.fillStyle = palette.accent;
  ctx.font = buildArkFont("CJK_BRUSH", 19, 400);
  ctx.fillText(brushChar, s2x + 19, s2y + 20);

  ctx.fillStyle = palette.accent2;
  ctx.font = buildArkFont("MONO_DATA", 11, 600);
  ctx.textAlign = "left";
  ctx.fillText(
    `ELEV +${Math.round(980 + Math.abs(node.y * 0.18) + audio.subBass * 12)}M  //  TICK.${String(sealStep % 100).padStart(2, "0")}`,
    s2x + 52,
    hh - 62,
    Math.max(80, colAreaRight - (s2x + 52))
  );

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      s2x + 52,
      hh - 36,
      Math.max(80, colAreaRight - (s2x + 52)),
      "left",
      node.index,
      undefined,
      rev,
      t60
    );
  }
}

// ---------------------------------------------------------------------------
// 7. LATERANO_ROSE_ALTAR (LTR-06 SACRED ALABASTER CATHEDRAL & SANKTA HALO SANCTUARY)
// ---------------------------------------------------------------------------

function drawSanktaFinialStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 - Math.PI * 0.5;
    const rad = i % 2 === 0 ? r : r * 0.24;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFlutedLancetWing(
  rc: ArkPrototypeRenderContext,
  style: ArkArtStyleSpec,
  x: number,
  y: number,
  w: number,
  h: number,
  caption: string,
  t60: number
): void {
  const { ctx, palette } = rc;
  const cx = x + w * 0.5;
  const archSpringY = y + w * 0.48;

  // Slender cathedral stone/gold pilasters flanking the niche (base plinth + capital molding)
  ctx.save();
  ctx.strokeStyle = hexToRgba(palette.ink, 0.22);
  ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
  for (const pilX of [x - 7, x - 3, x + w + 3, x + w + 7]) {
    ctx.beginPath();
    ctx.moveTo(pilX, y + h);
    ctx.lineTo(pilX, y + 18);
    ctx.stroke();
  }
  ctx.strokeStyle = hexToRgba(palette.accent, 0.58);
  ctx.lineWidth = ARK_LINE_WIDTHS.rule;
  ctx.beginPath();
  ctx.moveTo(x - 10, y + h);
  ctx.lineTo(x + w + 10, y + h);
  ctx.moveTo(x - 10, y + 18);
  ctx.lineTo(x - 1, y + 18);
  ctx.moveTo(x + w + 1, y + 18);
  ctx.lineTo(x + w + 10, y + 18);
  ctx.stroke();

  // Illuminated alabaster-gold cover plate inside pointed lancet aperture (no dark brick blocks)
  ctx.globalAlpha *= 0.88;
  drawApertureMediaPlate(rc, style, x, y, w, h);
  ctx.restore();

  // Delicate architectural Gothic window mullions & upper trefoil rose oculus
  ctx.save();
  ctx.strokeStyle = hexToRgba(palette.accent, 0.72);
  ctx.lineWidth = ARK_LINE_WIDTHS.hairline * 1.5;
  ctx.beginPath();
  // Outer pointed lancet frame
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, archSpringY);
  ctx.quadraticCurveTo(x, y + 6, cx, y);
  ctx.quadraticCurveTo(x + w, y + 6, x + w, archSpringY);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.stroke();

  // Inner pointed Y-tracery + central vertical stone mullion
  ctx.strokeStyle = hexToRgba(palette.accent, 0.44);
  ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
  ctx.beginPath();
  ctx.moveTo(cx, y + w * 0.52);
  ctx.lineTo(cx, y + h - 8);
  ctx.moveTo(x + 8, y + h - 18);
  ctx.lineTo(x + w - 8, y + h - 18);
  ctx.moveTo(x + 8, archSpringY + 12);
  ctx.quadraticCurveTo(cx, archSpringY - w * 0.16, x + w - 8, archSpringY + 12);
  ctx.stroke();

  // Upper trefoil oculus ring & animated Sankta apex star
  const oculusY = y + w * 0.34;
  ctx.strokeStyle = hexToRgba(palette.accent2, 0.5);
  ctx.beginPath();
  ctx.arc(cx, oculusY, w * 0.14, 0, Math.PI * 2);
  ctx.stroke();
  drawSanktaFinialStar(ctx, cx, y - 9 + Math.sin(t60 * 1.4) * 1.2, 5.5, palette.accent);

  ctx.fillStyle = hexToRgba(palette.muted, 0.75);
  ctx.font = buildArkFont("MONO_DATA", 8.5, 600);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(caption, cx, y + h + 6);
  ctx.restore();
}

function renderLateranoRoseAltar(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t60, t12 } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const enterP = resolveFlagshipEnterP(rc);
  const hero = getHeroWord(rc);
  const { fontWeightPrimary } = resolveStyleTypographyParams(style);
  const stepIdx = Math.floor(t12 * 12);

  // Slender Flanking Cathedral Lancet Wing Niches (zero harsh drop-shadow bricks)
  const wingW = clamp(node.w * 0.125, 108, 178);
  const wingH = node.h - 76;
  const wingTop = -hh + 42;
  drawFlutedLancetWing(rc, style, -hw + 24, wingTop, wingW, wingH, "CAP. I · LUX", t60);
  drawFlutedLancetWing(rc, style, hw - 24 - wingW, wingTop, wingW, wingH, "CAP. II · FIDES", t60);

  // Central Monumental Pointed Gothic Sanctuary Canopy (sweeping ogive crown, not a flat box)
  const naveW = Math.max(380, node.w - wingW * 2 - 96);
  const naveHw = naveW * 0.5;
  const apexY = -hh + 12;
  const botY = hh - 22;
  const archSpringY = -hh + Math.min(node.h * 0.36, naveW * 0.24);

  const tracePointedGothicArch = (inset: number) => {
    const lx = -naveHw + inset;
    const rx = naveHw - inset;
    const ty = apexY + inset * 1.15;
    const sy = archSpringY + inset * 0.35;
    const by = botY - inset;
    ctx.beginPath();
    ctx.moveTo(lx, by);
    ctx.lineTo(lx, sy);
    ctx.bezierCurveTo(lx, ty + (sy - ty) * 0.42, -naveHw * 0.36, ty + 10, 0, ty);
    ctx.bezierCurveTo(naveHw * 0.36, ty + 10, rx, ty + (sy - ty) * 0.42, rx, sy);
    ctx.lineTo(rx, by);
    ctx.closePath();
  };

  ctx.save();
  tracePointedGothicArch(0);
  ctx.fillStyle = palette.isLight ? "rgba(255, 253, 248, 0.72)" : hexToRgba(palette.surface, 0.56);
  ctx.fill();
  ctx.strokeStyle = hexToRgba(palette.accent, 0.8);
  ctx.lineWidth = ARK_LINE_WIDTHS.rule * 1.25;
  ctx.stroke();

  // Nested double inner hairline vault ribs
  tracePointedGothicArch(9);
  ctx.clip();

  // Whisper-light golden clerestory cathedral light-rays inside canopy (strictly source-over)
  for (let r = -4; r <= 4; r += 1) {
    const raySpread = r * naveHw * 0.22;
    ctx.fillStyle = hexToRgba(palette.accent, 0.032 + (4 - Math.abs(r)) * 0.004);
    ctx.beginPath();
    ctx.moveTo(r * 10, apexY + 10);
    ctx.lineTo(raySpread - naveHw * 0.08, botY);
    ctx.lineTo(raySpread + naveHw * 0.08, botY);
    ctx.closePath();
    ctx.fill();
  }

  // Centered Sacred Rose & Celestial Sankta Halo behind liturgy
  const ringR = Math.min(naveHw * 0.52, node.h * 0.36) * (1 + audio.subBass * 0.035);
  drawGothicRoseTracery(
    ctx,
    0,
    -6,
    ringR * (0.76 + 0.24 * smoothstep(0, 0.7, enterP)),
    palette.ink,
    palette.accent,
    palette.accent2,
    t60,
    palette.isLight ? 0.36 : 0.45
  );

  // Ultra-delicate inner cathedral suspension chains along safe nave left/right margins
  const pendulumX = naveHw - 24;
  for (const side of [-1, 1] as const) {
    const sway = Math.sin(t60 * 1.15 + side * 0.7) * 3.5;
    const anchorX = side * pendulumX;
    const chainTop = archSpringY + 12;
    const chainBot = botY - 82;
    ctx.strokeStyle = hexToRgba(palette.accent, 0.42);
    ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
    ctx.beginPath();
    ctx.moveTo(anchorX, chainTop);
    ctx.lineTo(anchorX + sway, chainBot);
    ctx.stroke();
    // Tiny beaded knots + diamond finial
    for (let k = 1; k <= 3; k += 1) {
      const kt = k / 4;
      ctx.fillStyle = hexToRgba(palette.accent, 0.52);
      ctx.beginPath();
      ctx.arc(anchorX + sway * kt, chainTop + (chainBot - chainTop) * kt, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    drawSanktaFinialStar(ctx, anchorX + sway, chainBot + 6, 6, palette.accent2);
  }
  ctx.restore();

  // Crisp inner gilded molding stroke
  ctx.save();
  tracePointedGothicArch(9);
  ctx.strokeStyle = hexToRgba(palette.accent2, 0.38);
  ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
  ctx.stroke();
  ctx.restore();

  // Apex Sankta Angelic Split-Halo Crown above pointed arch apex
  ctx.save();
  const haloCy = apexY + 28;
  const haloR = 32 * (0.85 + 0.15 * enterP);
  ctx.strokeStyle = hexToRgba(palette.accent, 0.78);
  ctx.lineWidth = ARK_LINE_WIDTHS.rule;
  ctx.beginPath();
  ctx.arc(0, haloCy, haloR, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(palette.accent2, 0.55);
  ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
  ctx.beginPath();
  ctx.arc(0, haloCy, haloR + 6, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();
  // Wing chevrons flanking halo crown
  for (const dir of [-1, 1] as const) {
    ctx.beginPath();
    ctx.moveTo(dir * 16, haloCy - 22);
    ctx.lineTo(dir * 42, haloCy - 30);
    ctx.lineTo(dir * 26, haloCy - 16);
    ctx.stroke();
  }
  drawSanktaFinialStar(ctx, 0, apexY + 2, 7.5, palette.accent);
  ctx.restore();

  // Centered Liturgical Rubric + delicate gilded ornament divider
  ctx.fillStyle = palette.accent2;
  ctx.font = buildArkFont(style.fontPrimaryLatin, 13.5, 700, false);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(`CANTICLE · ${node.codeTag}`, 0, apexY + 42, naveW - 72);
  drawStyleOrnamentDivider(ctx, -naveHw + 54, apexY + 62, naveW - 108, style, rev, t60);

  // Centered Liturgical Headline (zero left-alignment, zero overlap)
  const cjk = isCjkDominant(node.text);
  const baseFontSize = ARK_TYPE_SCALE.T2 * 0.86;
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    baseFontSize,
    fontWeightPrimary,
    !cjk && style.fontItalicHero
  );
  const lineH = ARK_TYPE_SCALE.T2 * 1.2;
  const textMaxW = naveW - 84;
  const { bottomY } = drawFlagshipWrappedHeadline(
    rc,
    style,
    font,
    hero,
    0,
    textMaxW,
    baseFontSize,
    lineH,
    1.36,
    (len, effLineH) => -((len - 1) * effLineH) * 0.5 - 8,
    undefined,
    "center",
    node.h * 0.45
  );

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      0,
      Math.min(botY - 68, bottomY + 18),
      textMaxW,
      "center",
      node.index,
      undefined,
      rev,
      t60
    );
  }

  // Illuminated Choral Manuscript Pedestal (5-line Gregorian staff + neumes + Sanctum & Hymn beacons)
  const staffY = botY - 58;
  const staffW = Math.min(220, naveW * 0.42);
  ctx.save();
  ctx.strokeStyle = hexToRgba(palette.accent, 0.36);
  ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
  ctx.beginPath();
  for (let ln = 0; ln < 5; ln += 1) {
    ctx.moveTo(-staffW * 0.5, staffY + ln * 4);
    ctx.lineTo(staffW * 0.5, staffY + ln * 4);
  }
  ctx.stroke();
  // Diamond choral neume notes along the 5-line staff
  ctx.fillStyle = hexToRgba(palette.ink, 0.55);
  for (let n = 0; n < 7; n += 1) {
    const nx = -staffW * 0.38 + n * ((staffW * 0.76) / 6);
    const ny = staffY + ((n * 3 + node.index) % 5) * 4;
    ctx.beginPath();
    ctx.moveTo(nx, ny - 2.6);
    ctx.lineTo(nx + 2.6, ny);
    ctx.lineTo(nx, ny + 2.6);
    ctx.lineTo(nx - 2.6, ny);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  drawLiveStatusBeacon(
    ctx,
    -naveHw + 28,
    botY - 46,
    "SANCTUM",
    palette.accent,
    palette.ink,
    t60,
    audio.energy
  );
  drawMicroTelemetryCluster(
    ctx,
    naveHw - 28,
    botY - 52,
    [`HYMN.${String(stepIdx % 100).padStart(2, "0")}`],
    palette.accent2,
    palette.muted,
    "right"
  );
  const halfRule = naveHw * 0.74 * Math.max(rev, enterP);
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = ARK_LINE_WIDTHS.rule * 1.4;
  ctx.beginPath();
  ctx.moveTo(-halfRule, botY - 28);
  ctx.lineTo(halfRule, botY - 28);
  ctx.stroke();
  drawTraditionalPatternBand(
    ctx,
    -naveHw + 26,
    botY - 22,
    naveW - 52,
    8,
    "quatrefoil",
    hexToRgba(palette.accent, 0.46),
    palette.accent2,
    t60
  );
}

// ---------------------------------------------------------------------------
// 8. AEGIR_ABYSSAL_CHART (AEG-07 Wide Sonar Bathymetry Map + Trench Floor)
// ---------------------------------------------------------------------------

function renderAegirAbyssalChart(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t60, t12 } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const enterP = resolveFlagshipEnterP(rc);
  const hero = getHeroWord(rc);
  const { fontWeightPrimary } = resolveStyleTypographyParams(style);
  const stepIdx = Math.floor(t12 * 12);

  // Compact Riveted Bathyscaphe Porthole tucked Top-Left + animated lock brackets + sonar sweep
  const dia = clamp(Math.min(node.h * 0.42, node.w * 0.21), 150, 236);
  const px = -hw + 26;
  const py = -hh + 22;
  const pcx = px + dia * 0.5;
  const pcy = py + dia * 0.5;
  drawApertureMediaPlate(rc, style, px, py, dia, dia);
  drawSonarSweepOverlay(ctx, pcx, pcy, dia * 0.46, palette.accent, palette.ink, t60, 0.58);
  drawAnimatedCornerLockBrackets(
    ctx,
    px - 6,
    py - 6,
    dia + 12,
    dia + 12,
    14,
    enterP,
    audio.beatPulse,
    hexToRgba(palette.accent, 0.78),
    1.5
  );
  drawAnimatedCalloutLeader(
    ctx,
    pcx + dia * 0.36,
    pcy - dia * 0.32,
    px + dia + 12,
    py + 10,
    px + dia + 34,
    "HULL",
    palette.accent,
    palette.ink,
    enterP
  );

  // Volumetric Bioluminescent Sonar Cone radiating across the bathymetry chart
  const fanR = node.w * 0.9;
  const fanAngle = -0.04 + Math.sin(t60 * 0.65) * 0.14;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-hw, -hh, node.w, node.h);
  ctx.clip();

  ctx.fillStyle = hexToRgba(palette.accent, 0.06);
  ctx.beginPath();
  ctx.moveTo(pcx, pcy);
  ctx.arc(pcx, pcy, fanR, fanAngle - 0.28, fanAngle + 0.28);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = hexToRgba(palette.accent, 0.085);
  ctx.beginPath();
  ctx.moveTo(pcx, pcy);
  ctx.arc(pcx, pcy, fanR, fanAngle - 0.14, fanAngle + 0.14);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = hexToRgba(palette.accent, 0.28);
  ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
  for (let ring = 1; ring <= 4; ring += 1) {
    ctx.beginPath();
    ctx.arc(pcx, pcy, ring * (node.w * 0.22), -0.45, 0.65);
    ctx.stroke();
  }
  ctx.restore();

  const floorBaseY = hh - 24;
  const safeTopY = -hh + 48;
  const safeBotY = floorBaseY - 64;

  // Deep-trench translucent scrim behind right text column + top sonar beacon & 12fps depth
  const rx = px + dia + 44;
  const rw = hw - rx - 28;
  drawLiveStatusBeacon(
    ctx,
    rx,
    -hh + 26,
    "SONAR // PING",
    palette.accent,
    palette.ink,
    t60,
    audio.energy
  );
  ctx.fillStyle = palette.accent2;
  ctx.font = buildArkFont("MONO_DATA", 11, 700);
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText(
    `TRENCH -${Math.round(3900 + Math.abs(node.x * 0.12))}M  //  PING.${String(stepIdx % 100).padStart(2, "0")}`,
    hw - 28,
    -hh + 24,
    Math.max(120, rw - 120)
  );
  drawStyleOrnamentDivider(ctx, rx, safeTopY - 4, rw, style, rev, t60);

  // V13 Open deep-sea sonar current silk ribbons + hydrophone orbital arc (zero rectangular dark scrim box)
  drawOrbitalAstrolabeArc(
    ctx,
    pcx,
    pcy,
    dia * 0.72,
    dia * 0.34,
    0.32 + t60 * 0.12,
    palette.accent,
    palette.accent2,
    t60,
    0.52
  );
  drawFlowingSilkRibbon(
    ctx,
    rx - 16,
    safeBotY + 4,
    hw - 28,
    safeBotY - 12,
    12,
    palette.accent,
    palette.accent2,
    t60,
    0.46
  );
  drawVernierCaliberRail(
    ctx,
    hw - 18,
    safeTopY,
    Math.max(80, safeBotY - safeTopY),
    true,
    palette.accent,
    palette.ink,
    t60,
    0.52
  );

  // Wide Chart Headline clamped strictly inside [safeTopY, safeBotY]
  const cjk = isCjkDominant(node.text);
  const baseFontSize = ARK_TYPE_SCALE.T2 * 0.84;
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    baseFontSize,
    fontWeightPrimary
  );
  const lineH = ARK_TYPE_SCALE.T2 * 1.14;
  const maxBlockH = Math.max(80, safeBotY - safeTopY - (node.translation ? 44 : 12));
  const { bottomY } = drawFlagshipWrappedHeadline(
    rc,
    style,
    font,
    hero,
    rx,
    rw,
    baseFontSize,
    lineH,
    1.34,
    (len, effLineH) =>
      clamp(-((len - 1) * effLineH) * 0.5 - 16, safeTopY + 26, safeBotY - len * effLineH - 28),
    undefined,
    "left",
    maxBlockH
  );

  if (node.translation) {
    const transY = clamp(bottomY + 18, safeTopY + 56, safeBotY - 8);
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      rx,
      transY,
      rw,
      "left",
      node.index,
      undefined,
      rev,
      t60
    );
  }

  // Lower-left orbital sonar dial + Lissajous phase scope + micro equalizer under porthole
  if (floorBaseY - 120 - (py + dia) > 54) {
    drawOrbitalDialWidget(
      ctx,
      px + dia * 0.5,
      py + dia + 34,
      20,
      t60,
      audio,
      palette.accent,
      palette.accent2,
      palette.muted
    );
  }
  drawLissajousScope(
    ctx,
    px + dia * 0.5,
    floorBaseY - 94,
    42,
    22,
    t60,
    audio.energy,
    palette.muted,
    palette.accent
  );
  drawMicroEqualizer(
    ctx,
    px,
    floorBaseY - 60,
    dia,
    12,
    audio.bars32,
    palette.accent,
    palette.accent2,
    palette.muted,
    14
  );
  drawMicroTelemetryCluster(
    ctx,
    px + dia + 14,
    floorBaseY - 102,
    ["AEGIR // SONAR", `-${Math.round(3900 + Math.abs(node.x * 0.12))}M`],
    palette.accent,
    palette.muted,
    "left"
  );
  drawBotanicalEtchingVignette(
    ctx,
    hw - 78,
    floorBaseY - 82,
    34,
    palette.accent2,
    palette.accent,
    node.seed + 9,
    0.26
  );

  // Dynamic Trench Floor Bathymetric Profile spanning bottom with glowing depth contours
  const wave = audio.synthWave;
  const samples = 48;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-hw + 24, floorBaseY);
  for (let i = 0; i <= samples; i += 1) {
    const u = i / samples;
    const gx = -hw + 24 + u * (node.w - 48);
    const waveSample = wave[Math.min(wave.length - 1, Math.floor(u * (wave.length - 1)))] ?? 0;
    const ridge =
      hash2D(node.seed + i * 13, 71) * 34 + Math.abs(waveSample) * (20 + audio.bass * 24);
    const gy = floorBaseY - ridge * clamp(Math.max(rev, enterP) + 0.25, 0.25, 1);
    ctx.lineTo(gx, gy);
  }
  ctx.lineTo(hw - 24, floorBaseY);
  ctx.closePath();
  ctx.fillStyle = hexToRgba(palette.accent, 0.12);
  ctx.fill();

  ctx.strokeStyle = hexToRgba(palette.accent, 0.28);
  ctx.lineWidth = 4.0;
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(palette.accent, 0.82);
  ctx.lineWidth = ARK_LINE_WIDTHS.rule * 1.3;
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 9. KJERAG_GLACIER_PLATE (KJR-08 Snow-Ridge Woodcut Relief Flagship)
// ---------------------------------------------------------------------------

function renderKjeragGlacierPlate(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t60, t12 } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const enterP = resolveFlagshipEnterP(rc);
  const hero = getHeroWord(rc);
  const { fontWeightPrimary } = resolveStyleTypographyParams(style);
  const stepIdx = Math.floor(t12 * 12);

  // V13 Organic handmade alpine woodcut deckle sheet + flowing snow-wind ribbons (zero full-node strokeRect boxes)
  drawOrganicDeckleSilhouette(
    ctx,
    -hw + 16,
    -hh + 16,
    node.w - 32,
    node.h - 32,
    hexToRgba(palette.bg, 0.94),
    hexToRgba(palette.accent, 0.34),
    node.seed + 41,
    0.96
  );
  drawFlowingSilkRibbon(
    ctx,
    -hw + 28,
    -hh + 92,
    hw - 36,
    -hh + 62,
    14,
    palette.accent,
    palette.accent2,
    t60,
    0.42
  );
  drawFlowingSilkRibbon(
    ctx,
    -hw + 32,
    hh - 58,
    hw - 44,
    hh - 74,
    12,
    palette.accent2,
    palette.accent,
    t60 + 1.4,
    0.34
  );

  // Woodcut mountain ridge silhouette across lower-left backdrop + dendritic snow crystals
  ctx.save();
  ctx.beginPath();
  ctx.rect(-hw + 14, -hh + 14, node.w - 32, node.h - 32);
  ctx.clip();
  ctx.fillStyle = hexToRgba(palette.accent, 0.1);
  ctx.beginPath();
  ctx.moveTo(-hw + 14, hh - 18);
  ctx.lineTo(-hw + node.w * 0.18, -hh + node.h * 0.48);
  ctx.lineTo(-hw + node.w * 0.34, hh - 90);
  ctx.lineTo(-hw + node.w * 0.52, -hh + node.h * 0.36);
  ctx.lineTo(-hw + node.w * 0.72, hh - 18);
  ctx.closePath();
  ctx.fill();
  drawDendriticSnowCrystal(ctx, -hw + 82, hh - 74, 24, palette.accent, t60 * 0.18, 0.34);
  drawDendriticSnowCrystal(ctx, -hw + 126, hh - 52, 13, palette.accent2, -t60 * 0.24, 0.3);
  ctx.restore();

  // Left woodcut diagonal hatch margin + Karlan crimson ridge bar (staggered draw-in)
  drawDiagonalHatchBand(
    ctx,
    -hw + 22,
    -hh + 24,
    12,
    node.h - 52,
    hexToRgba(palette.accent, 0.35),
    10,
    1.1
  );
  ctx.fillStyle = palette.accent2;
  ctx.fillRect(-hw + 44, -hh + 28, 44 * smoothstep(0, 0.5, Math.max(rev, enterP)), 4);

  // Right glacier peak aperture plate + corner lock brackets + Karlan wax seal + snow crest
  const plateW = node.w * 0.3;
  const plateH = node.h - 68;
  const plateX = hw - plateW - 34;
  drawApertureMediaPlate(rc, style, plateX, -hh + 34, plateW, plateH);
  drawDendriticSnowCrystal(
    ctx,
    plateX + plateW - 22,
    -hh + 56,
    16,
    palette.accent,
    t60 * 0.22,
    0.65
  );
  drawAnimatedCornerLockBrackets(
    ctx,
    plateX - 5,
    -hh + 29,
    plateW + 10,
    plateH + 10,
    14,
    enterP,
    audio.beatPulse,
    palette.accent2,
    1.5
  );
  drawWaxSealStamp(
    ctx,
    plateX + 18,
    hh - 48,
    18,
    style.sealGlyph,
    palette.accent2,
    palette.bg,
    -0.1
  );

  // Left woodblock headline + swaying Karlan prayer-flag garland + telemetry equalizer
  const lx = -hw + 46;
  const lw = plateX - lx - 38;
  drawPrayerFlagGarland(
    ctx,
    lx,
    -hh + 72,
    plateX - 30,
    -hh + 64,
    16,
    [palette.accent, palette.accent2, palette.ink, palette.accent],
    t60,
    0.58
  );
  drawMicroTelemetryCluster(
    ctx,
    lx,
    -hh + 42,
    [
      "KARLAN // WOODCUT",
      `ELEV +${4100 + node.index * 45}M · OBS.${String(stepIdx % 100).padStart(2, "0")}`,
    ],
    palette.accent2,
    palette.muted,
    "left"
  );
  drawLiveStatusBeacon(
    ctx,
    lx + 178,
    -hh + 30,
    "KARLAN // OBS",
    palette.accent2,
    palette.ink,
    t60,
    audio.energy
  );
  drawMicroEqualizer(
    ctx,
    lx + lw - 134,
    -hh + 34,
    134,
    14,
    audio.bars32,
    palette.accent,
    palette.accent2,
    palette.muted,
    14
  );
  drawStyleOrnamentDivider(ctx, lx, -hh + 66, lw, style, rev, t60);

  const cjk = isCjkDominant(node.text);
  const baseFontSize = ARK_TYPE_SCALE.T2 * 0.88;
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    baseFontSize,
    fontWeightPrimary
  );
  const lineH = ARK_TYPE_SCALE.T2 * 1.2;
  const { bottomY } = drawFlagshipWrappedHeadline(
    rc,
    style,
    font,
    hero,
    lx,
    lw,
    baseFontSize,
    lineH,
    1.36,
    (len, effLineH) => -((len - 1) * effLineH) * 0.5 - 6,
    undefined,
    "left",
    node.h * 0.48
  );

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      lx,
      Math.min(hh - 48, bottomY + 18),
      lw,
      "left",
      node.index,
      undefined,
      rev,
      t60
    );
  }
  drawGuillocheRosette(ctx, lx + lw - 24, hh - 54, 18, palette.ink, palette.accent2, t60, 0.34);
  drawTraditionalPatternBand(
    ctx,
    lx,
    hh - 28,
    lw,
    8,
    "rune-knot",
    hexToRgba(palette.accent, 0.42),
    palette.accent2,
    t60
  );
}

// ---------------------------------------------------------------------------
// 10. VICTORIA_OPERA_STAGE (VIC-09 Brass Opera & Velvet Proscenium Flagship)
// ---------------------------------------------------------------------------

function renderVictoriaOperaStage(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t60, t12 } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const enterP = resolveFlagshipEnterP(rc);
  const hero = getHeroWord(rc);
  const { fontWeightPrimary } = resolveStyleTypographyParams(style);
  const stepIdx = Math.floor(t12 * 12);

  // V13 Sculptural Art-Nouveau Baroque Scroll Arch Proscenium + Velvet Drape + Gilded Silk Ribbons (zero strokeRect boxes)
  drawVelvetProsceniumDrape(
    ctx,
    -hw + 22,
    -hh + 18,
    node.w - 44,
    40,
    palette.surface,
    palette.accent,
    t60,
    0.76
  );
  drawBaroqueScrollArch(
    ctx,
    0,
    0,
    node.w - 36,
    node.h - 32,
    palette.accent,
    palette.accent2,
    t60,
    0.74 * Math.max(0.4, enterP)
  );
  drawFlowingSilkRibbon(
    ctx,
    -hw + 36,
    hh - 30,
    hw - 36,
    hh - 30,
    10,
    palette.accent,
    palette.accent2,
    t60,
    0.52
  );
  drawTraditionalPatternBand(
    ctx,
    -hw + 44,
    -hh + 19,
    node.w - 88,
    7,
    "quatrefoil",
    hexToRgba(palette.accent, 0.42),
    palette.accent2,
    t60
  );

  // Left octagonal brass opera medallion aperture + royal wax crest
  const plateW = node.w * 0.31;
  const plateH = node.h - 84;
  const plateX = -hw + 40;
  drawApertureMediaPlate(rc, style, plateX, -hh + 42, plateW, plateH);
  drawWaxSealStamp(
    ctx,
    plateX + plateW - 14,
    -hh + 56,
    19,
    style.sealGlyph,
    palette.accent,
    palette.surface,
    0.12
  );

  // Right gilded stage headline + meshed precision brass gear train + escapement arc
  const rx = plateX + plateW + 46;
  const rw = hw - rx - 42;
  drawPrecisionGearTrain(ctx, hw - 88, -hh + 96, 28, palette.accent2, palette.accent, t60, 0.42);
  drawGuillocheRosette(ctx, hw - 88, hh - 108, 22, palette.accent2, palette.accent, t60, 0.42);
  ctx.save();
  ctx.strokeStyle = hexToRgba(palette.accent, 0.24);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(rx + rw * 0.5, 0, Math.min(rw * 0.44, node.h * 0.4), -0.4, Math.PI + 0.4);
  ctx.stroke();
  ctx.restore();

  drawMicroTelemetryCluster(
    ctx,
    rx,
    -hh + 40,
    ["LONDINIUM // OPERA", `ACT.${String(node.index + 1).padStart(2, "0")}`],
    palette.accent,
    palette.muted,
    "left"
  );
  drawLiveStatusBeacon(
    ctx,
    rx + rw - 114,
    -hh + 40,
    `OPERA · ${String(stepIdx % 60).padStart(2, "0")}`,
    palette.accent,
    palette.ink,
    t60,
    audio.energy
  );
  drawStyleOrnamentDivider(ctx, rx, -hh + 66, rw, style, rev, t60);

  const cjk = isCjkDominant(node.text);
  const baseFontSize = ARK_TYPE_SCALE.T2 * 0.88;
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    baseFontSize,
    fontWeightPrimary,
    !cjk && style.fontItalicHero
  );
  const lineH = ARK_TYPE_SCALE.T2 * 1.2;
  const { bottomY } = drawFlagshipWrappedHeadline(
    rc,
    style,
    font,
    hero,
    rx,
    rw,
    baseFontSize,
    lineH,
    1.36,
    (len, effLineH) => -((len - 1) * effLineH) * 0.5 - 12,
    undefined,
    "left",
    node.h * 0.46
  );

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      rx,
      Math.min(hh - 64, bottomY + 18),
      rw,
      "left",
      node.index,
      undefined,
      rev,
      t60
    );
  }

  // Bottom-right harmonic Lissajous escapement scope + micro equalizer + brass progress bar
  drawLissajousScope(
    ctx,
    hw - 78,
    hh - 66,
    34,
    20,
    t60,
    audio.energy,
    palette.muted,
    palette.accent
  );
  drawMicroEqualizer(
    ctx,
    rx,
    hh - 48,
    Math.max(90, rw - 128),
    14,
    audio.bars32,
    palette.accent,
    palette.accent2,
    palette.muted,
    14
  );
  ctx.fillStyle = palette.accent;
  ctx.fillRect(rx, hh - 28, Math.max(0, rw - 92) * rev, 3);
}

// ---------------------------------------------------------------------------
// 11. SAMI_AURORA_MONOLITH (SAM-10 Nordic Boreal Aurora Woodcut Flagship)
// ---------------------------------------------------------------------------

function renderSamiAuroraMonolith(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t60, t12 } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const enterP = resolveFlagshipEnterP(rc);
  const hero = getHeroWord(rc);
  const { fontWeightPrimary } = resolveStyleTypographyParams(style);
  const stepIdx = Math.floor(t12 * 12);

  // Sweeping twin emerald & violet boreal aurora ribbons across upper sky (staggered draw-in)
  const ribbonSpan = smoothstep(0, 0.7, enterP);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-hw, -hh, node.w, node.h);
  ctx.clip();
  for (let band = 0; band < 2; band += 1) {
    ctx.strokeStyle = hexToRgba(band === 0 ? palette.accent : palette.accent2, 0.34);
    ctx.lineWidth = band === 0 ? 4.2 : 2.4;
    ctx.beginPath();
    for (let i = 0; i <= 36; i += 1) {
      const u = (i / 36) * Math.max(0.15, ribbonSpan);
      const gx = -hw + 20 + u * (node.w - 40);
      const gy =
        -hh +
        56 +
        band * 24 +
        Math.sin(u * Math.PI * 2.5 + t60 * 0.8 + band) * (18 + audio.bass * 14);
      if (i === 0) ctx.moveTo(gx, gy);
      else ctx.lineTo(gx, gy);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Right Nordic rune lozenge media aperture + animated corner lock brackets + frost crystal
  const plateW = node.w * 0.28;
  const plateH = node.h - 84;
  const plateX = hw - plateW - 32;
  drawFlowingSilkRibbon(
    ctx,
    -hw + 24,
    -hh + 74,
    hw - 24,
    -hh + 96,
    18,
    palette.accent,
    palette.accent2,
    t60,
    0.46
  );
  drawOrbitalAstrolabeArc(
    ctx,
    plateX + plateW * 0.5,
    0,
    plateW * 0.72,
    plateH * 0.34,
    0.26 + t60 * 0.08,
    palette.accent,
    palette.accent2,
    t60,
    0.45
  );
  drawCelestialPhaseStrip(
    ctx,
    plateX + plateW * 0.5,
    -hh + 24,
    Math.min(180, plateW * 0.82),
    palette.ink,
    palette.accent,
    t60,
    0.58
  );
  drawApertureMediaPlate(rc, style, plateX, -hh + 42, plateW, plateH);
  drawDendriticSnowCrystal(
    ctx,
    plateX + plateW - 20,
    -hh + 62,
    16,
    palette.accent,
    t60 * 0.2,
    0.55
  );
  drawAnimatedCornerLockBrackets(
    ctx,
    plateX - 6,
    -hh + 36,
    plateW + 12,
    plateH + 12,
    15,
    enterP,
    audio.beatPulse,
    palette.accent,
    1.5
  );

  // Left frosted arctic text column + rune-knot trim + prayer garland + geomagnetic dial + equalizer
  const lx = -hw + 40;
  const lw = plateX - lx - 44;
  drawTraditionalPatternBand(
    ctx,
    lx,
    -hh + 50,
    lw,
    8,
    "rune-knot",
    hexToRgba(palette.accent, 0.42),
    palette.accent2,
    t60
  );
  drawPrayerFlagGarland(
    ctx,
    lx,
    -hh + 64,
    plateX - 36,
    -hh + 58,
    14,
    [palette.accent, palette.accent2, palette.ink],
    t60,
    0.52
  );
  drawDiagonalHatchBand(ctx, lx, hh - 46, lw * 0.65, 10, hexToRgba(palette.accent2, 0.36), 10, 1.1);
  drawMicroEqualizer(
    ctx,
    lx + lw * 0.68,
    hh - 48,
    Math.max(64, lw * 0.3),
    12,
    audio.bars32,
    palette.accent,
    palette.accent2,
    palette.muted,
    14
  );
  drawMicroTelemetryCluster(
    ctx,
    lx,
    -hh + 26,
    ["SAMI // BOREAL", `FOLD ${String(node.index + 1).padStart(2, "0")}`],
    palette.accent,
    palette.muted,
    "left"
  );
  drawOrbitalDialWidget(
    ctx,
    lx + lw * 0.5,
    -hh + 28,
    15,
    t60,
    audio,
    palette.accent,
    palette.accent2,
    palette.muted
  );
  drawLiveStatusBeacon(
    ctx,
    lx + lw - 116,
    -hh + 28,
    `BOREAL · ${String(stepIdx % 60).padStart(2, "0")}`,
    palette.accent,
    palette.ink,
    t60,
    audio.energy
  );

  const cjk = isCjkDominant(node.text);
  const baseFontSize = ARK_TYPE_SCALE.T2 * 0.88;
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    baseFontSize,
    fontWeightPrimary
  );
  const lineH = ARK_TYPE_SCALE.T2 * 1.2;
  const { bottomY } = drawFlagshipWrappedHeadline(
    rc,
    style,
    font,
    hero,
    lx,
    lw,
    baseFontSize,
    lineH,
    1.36,
    (len, effLineH) => -((len - 1) * effLineH) * 0.5 - 6,
    undefined,
    "left",
    node.h * 0.48
  );

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      lx,
      Math.min(hh - 62, bottomY + 18),
      lw,
      "left",
      node.index,
      undefined,
      rev,
      t60
    );
  }
  drawStyleOrnamentDivider(ctx, lx, hh - 54, lw, style, rev, t60);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(lx, hh - 30, lw * rev, 3);
}

// ---------------------------------------------------------------------------
// 12. KAZIMIERZ_ARENA_DECK (KZM-11 Neon Knight Broadcast Arena Flagship)
// ---------------------------------------------------------------------------

function renderKazimierzArenaDeck(rc: ArkPrototypeRenderContext, style: ArkArtStyleSpec): void {
  const { ctx, node, lifecycle, palette, audio, t60, t12 } = rc;
  const hw = node.w * 0.5;
  const hh = node.h * 0.5;
  const rev = resolveKineticRevealFraction(node, lifecycle, rc.musicTime);
  const enterP = resolveFlagshipEnterP(rc);
  const hero = getHeroWord(rc);
  const { fontWeightPrimary } = resolveStyleTypographyParams(style);
  const stepIdx = Math.floor(t12 * 12);

  // V13 Open Swept Broadcast Wing Rails + Flowing Stadium Energy Ribbons (zero closed card box)
  const railW = (node.w - 44) * smoothstep(0, 0.55, enterP);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(-hw + 22, -hh + 18, railW, 4);
  ctx.fillStyle = palette.accent2;
  ctx.fillRect(hw - 22 - railW, hh - 22, railW, 4);
  drawFlowingSilkRibbon(
    ctx,
    -hw + 24,
    -hh + 34,
    hw - 24,
    -hh + 44,
    10,
    palette.accent,
    palette.accent2,
    t60,
    0.44
  );
  drawFlowingSilkRibbon(
    ctx,
    -hw + 24,
    hh - 32,
    hw - 24,
    hh - 42,
    10,
    palette.accent2,
    palette.accent,
    t60 + 0.9,
    0.4
  );

  // Right 3-strip action collage reel + animated corner lock brackets + radar arena sweep
  const stripW = node.w * 0.3;
  const stripH = node.h - 86;
  const stripX = hw - stripW - 34;
  drawCollageStripMediaPlate(rc, style, stripX, -hh + 42, stripW, stripH, rev, 3);
  drawSonarSweepOverlay(
    ctx,
    stripX + stripW * 0.5,
    -hh + 42 + stripH * 0.5,
    Math.min(stripW, stripH) * 0.34,
    palette.accent,
    palette.accent2,
    t60,
    0.28
  );
  drawAnimatedCornerLockBrackets(
    ctx,
    stripX - 6,
    -hh + 36,
    stripW + 12,
    stripH + 12,
    16,
    enterP,
    audio.beatPulse,
    palette.accent,
    1.8
  );

  // Left broadcast headline deck + chevron stream + beacon + heraldic crest + matrix + micro equalizer
  const lx = -hw + 38;
  const lw = stripX - lx - 40;
  drawTraditionalPatternBand(
    ctx,
    lx,
    -hh + 29,
    lw,
    8,
    "chevron-stream",
    hexToRgba(palette.accent, 0.5),
    palette.accent2,
    t60
  );
  drawMicroTelemetryCluster(
    ctx,
    lx,
    -hh + 50,
    ["KAZIMIERZ // ARENA", `MATCH ${String(node.index + 1).padStart(2, "0")}`],
    palette.accent,
    palette.muted,
    "left"
  );
  drawLiveStatusBeacon(
    ctx,
    lx + lw - 116,
    -hh + 52,
    `ARENA · ${String(stepIdx % 60).padStart(2, "0")}`,
    palette.accent2,
    palette.ink,
    t60,
    audio.energy
  );
  drawStyleOrnamentDivider(ctx, lx, -hh + 74, lw, style, rev, t60);

  const cjk = isCjkDominant(node.text);
  const baseFontSize = ARK_TYPE_SCALE.T2 * 0.88;
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    baseFontSize,
    fontWeightPrimary,
    !cjk && style.fontItalicHero
  );
  const lineH = ARK_TYPE_SCALE.T2 * 1.18;
  const { bottomY } = drawFlagshipWrappedHeadline(
    rc,
    style,
    font,
    hero,
    lx,
    lw,
    baseFontSize,
    lineH,
    1.34,
    (len, effLineH) => -((len - 1) * effLineH) * 0.5 - 6,
    undefined,
    "left",
    node.h * 0.46
  );

  if (node.translation) {
    drawStyleNativeBilingualLockup(
      ctx,
      style,
      node.translation,
      lx,
      Math.min(hh - 74, bottomY + 18),
      lw,
      "left",
      node.index,
      undefined,
      rev,
      t60
    );
  }

  drawKineticSpeedBurst(
    ctx,
    stripX - 96,
    hh - 94,
    22,
    46,
    palette.accent,
    palette.accent2,
    t60,
    audio.energy,
    0.44
  );
  drawHeraldicKnightCrest(
    ctx,
    stripX - 96,
    hh - 94,
    24,
    palette.accent,
    palette.accent2,
    palette.ink,
    t60,
    0.62
  );
  drawMicroEqualizer(
    ctx,
    lx,
    hh - 54,
    Math.min(200, Math.max(90, stripX - lx - 150)),
    22,
    audio.bars32,
    palette.accent,
    palette.accent2,
    palette.muted,
    16
  );
  drawOrbitalAstrolabeArc(
    ctx,
    stripX - 96,
    hh - 94,
    44,
    20,
    -0.24 + t60 * 0.16,
    palette.accent,
    palette.accent2,
    t60,
    0.58
  );
  drawLissajousScope(
    ctx,
    stripX - 66,
    hh - 54,
    28,
    16,
    t60,
    audio.energy,
    palette.muted,
    palette.accent2
  );
}

// ---------------------------------------------------------------------------
// Flagship Dispatcher & Macro LOD
// ---------------------------------------------------------------------------

export function renderFlagshipPrototype(
  rc: ArkPrototypeRenderContext,
  style: ArkArtStyleSpec
): boolean {
  switch (rc.node.prototype as string) {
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
    case "KJERAG_GLACIER_PLATE":
      renderKjeragGlacierPlate(rc, style);
      return true;
    case "VICTORIA_OPERA_STAGE":
      renderVictoriaOperaStage(rc, style);
      return true;
    case "SAMI_AURORA_MONOLITH":
      renderSamiAuroraMonolith(rc, style);
      return true;
    case "KAZIMIERZ_ARENA_DECK":
      renderKazimierzArenaDeck(rc, style);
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
  const frameKind: string = style.frameKind;

  ctx.globalAlpha = isActive ? 0.96 : isDone ? 0.68 : 0.24;

  const primaryBar = isActive
    ? palette.accent
    : isDone
      ? palette.ink
      : hexToRgba(palette.muted, 0.5);
  const secondaryBar = hexToRgba(palette.muted, 0.52);

  if (frameKind === "laterano-liturgical") {
    // V14 Sculpted Gothic pointed arch + calligraphic center ornament (zero blocky wing rects)
    drawGothicPointedArchTracery(
      ctx,
      0,
      -hh + 20,
      node.w * 0.72,
      node.h - 40,
      primaryBar,
      palette.accent2,
      rc.t60,
      0.84
    );
    drawCalligraphicBrushDivider(
      ctx,
      0,
      -4,
      node.w * 0.44,
      primaryBar,
      palette.accent2,
      rc.t60,
      0.9
    );
    drawCalligraphicBrushDivider(ctx, 0, 22, node.w * 0.28, secondaryBar, primaryBar, rc.t60, 0.65);
  } else if (frameKind === "siracusa-noir") {
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.7, hh * 0.8);
    ctx.lineTo(hw * 0.6, -hh * 0.8);
    ctx.stroke();
    drawCalligraphicBrushDivider(
      ctx,
      -hw * 0.14,
      -8,
      node.w * 0.48,
      primaryBar,
      palette.accent,
      rc.t60,
      0.92
    );
  } else if (frameKind === "endfield-industrial" || frameKind === "kazimierz-arena") {
    drawShatteredPrismShards(
      ctx,
      0,
      0,
      hw * 0.78,
      hh * 0.68,
      palette.accent,
      palette.accent2,
      rc.t60,
      rc.audio.beatPulse,
      7,
      node.seed,
      0.72
    );
    drawSculptedCornerFlourish(
      ctx,
      -hw + 22,
      -hh + 22,
      36,
      1,
      1,
      "crystalline-facet",
      primaryBar,
      palette.accent2,
      rc.t60,
      0.85
    );
    drawSculptedCornerFlourish(
      ctx,
      hw - 22,
      hh - 22,
      36,
      -1,
      -1,
      "crystalline-facet",
      primaryBar,
      palette.accent2,
      rc.t60,
      0.85
    );
    drawCalligraphicBrushDivider(
      ctx,
      0,
      12,
      node.w * 0.62,
      primaryBar,
      palette.accent2,
      rc.t60,
      0.88
    );
  } else if (frameKind === "kjerag-glacier" || frameKind === "sami-aurora") {
    drawInkWashCloudRibbon(
      ctx,
      -hw + 20,
      -hh + 24,
      node.w - 40,
      node.h * 0.52,
      palette.accent2,
      primaryBar,
      rc.t60,
      node.seed,
      0.72
    );
    drawCalligraphicBrushDivider(
      ctx,
      0,
      -6,
      node.w * 0.48,
      primaryBar,
      palette.accent2,
      rc.t60,
      0.9
    );
    drawCalligraphicBrushDivider(ctx, 0, 20, node.w * 0.3, secondaryBar, primaryBar, rc.t60, 0.68);
  } else {
    drawOrbitalAstrolabeArc(
      ctx,
      hw * 0.34,
      0,
      Math.min(hw * 0.34, hh * 0.68),
      Math.min(hw * 0.2, hh * 0.44),
      -0.28,
      primaryBar,
      palette.accent2,
      rc.t60,
      0.75
    );
    drawSculptedCornerFlourish(
      ctx,
      -hw + 24,
      -hh + 24,
      34,
      1,
      1,
      style.hudMode === "editorial" ? "calligraphy-wave" : "celestial-arc",
      primaryBar,
      palette.accent2,
      rc.t60,
      0.82
    );
    drawCalligraphicBrushDivider(
      ctx,
      -hw * 0.14,
      -10,
      node.w * 0.5,
      primaryBar,
      palette.accent2,
      rc.t60,
      0.92
    );
    drawCalligraphicBrushDivider(
      ctx,
      -hw * 0.22,
      18,
      node.w * 0.34,
      secondaryBar,
      primaryBar,
      rc.t60,
      0.66
    );
  }

  drawFactionEmblem(ctx, 0, -hh + 24, 10, style);
}

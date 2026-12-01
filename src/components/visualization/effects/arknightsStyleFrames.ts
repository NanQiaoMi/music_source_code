/**
 * Arknights / Hypergryph 8-Medium Bespoke Outer Frame, HUD & Act Slate Renderers.
 *
 * Replaces the single uniform terminal HUD with 8 distinct visual media frames:
 *   0. prts-tactical       (PRTS-01)   — Tactical chamfer brackets, telemetry, 16-bar EQ, MAP // TRAJECTORY
 *   1. apollo-orbital      (RL-02)     — Curved azimuth arc, altitude cursor, punch-card progress, orbital dot array
 *   2. babel-folio         (BBL-03)    — Cotton manuscript double rules, binding holes, red oval seal, FOLIO pagination
 *   3. endfield-industrial (EF-04)     — Heavy industrial hazard rails, [SEC-04] tag, block energy meter, isometric bus
 *   4. siracusa-noir       (SRC-04)    — 35mm film sprockets & frame counter 24A, hairline folio frame, ATTO opera slate
 *   5. yan-cartography     (YAN-05)    — Cinnabar/celadon double frame, ancient book fishtail gutter, solar-term index, cinnabar seal
 *   6. laterano-liturgical (LTR-06)    — Pointed liturgical arch header, stained-glass corner mullions, HYMN Roman numeral, aureole dial
 *   7. aegir-abyssal       (AEG-07)    — Bathymetric depth gauge (-4,280M), curved sonar sweep scale, bioluminescent isobath bar
 *
 * Every frame clears BOTH `VisualizationView`'s floating top pill AND the active 2.39:1 cinema letterbox!
 */

import type { ArkAudioFrame } from "./arknightsAudio";
import type { ArkCameraState } from "./arknightsCamera";
import {
  drawArchivalStampAndTape,
  drawBaroqueScrollArch,
  drawBotanicalEtchingVignette,
  drawCalligraphicBrushDivider,
  drawCelestialPhaseStrip,
  drawChamferRect,
  drawChineseCloudScroll,
  drawCinematicBokehMotes,
  drawConstellationEphemeris,
  drawCornerBrackets,
  drawDataMatrix2D,
  drawDendriticSnowCrystal,
  drawDiagonalHatchBand,
  drawFlowingSilkRibbon,
  drawGothicPointedArchTracery,
  drawGothicRoseTracery,
  drawGuillocheRosette,
  drawHeraldicKnightCrest,
  drawInkWashCloudRibbon,
  drawLiveStatusBeacon,
  drawMicroEqualizer,
  drawOrbitalAstrolabeArc,
  drawOrganicDeckleSilhouette,
  drawOriginiumRhombus,
  drawPrayerFlagGarland,
  drawRegistrationCross,
  drawScrollingTickerBand,
  drawSculptedCornerFlourish,
  drawShatteredPrismShards,
  drawSonarSweepOverlay,
  drawTraditionalPatternBand,
  drawVernierCaliberRail,
  type SculptedCornerVariant,
} from "./arknightsGraphics";
import type { ArkWorldPlan } from "./arknightsPlanner";
import { drawFactionEmblem } from "./arknightsStyleArtwork";
import {
  type ArkArtStyleSpec,
  type ArkPalette,
  buildArkFont,
  clamp,
  hexToRgba,
  resolveArkArtStyle,
} from "./arknightsTheme";

export interface ArkActSlateInfo {
  actNumber: number;
  totalActs: number;
  style: ArkArtStyleSpec;
  alpha: number;
}

export type ArkLyricSourceMode = "real" | "poetic-fallback" | "poetic-forced";

export interface ArkHudOptions {
  style?: ArkArtStyleSpec;
  letterbox?: number;
  actSlate?: ArkActSlateInfo | null;
  lyricSourceMode?: ArkLyricSourceMode;
  measuredFps?: number;
}

export function computeLetterboxBarHeight(
  width: number,
  height: number,
  letterboxAmount: number
): number {
  const amt = clamp(Number.isFinite(letterboxAmount) ? letterboxAmount : 0, 0, 1);
  if (amt <= 0.01 || width <= 0 || height <= 0) return 0;
  const targetAnamorphicH = width / 2.39;
  const naturalBar = Math.max(height * 0.045, (height - targetAnamorphicH) * 0.5);
  return Math.round(Math.min(height * 0.14, naturalBar) * amt);
}

export function formatSmpteTimecode(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe - Math.floor(safe)) * 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}:${String(frames).padStart(2, "0")}`;
}

export function formatSmpte24FpsTimecode(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe - Math.floor(safe)) * 24);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}:${String(frames).padStart(2, "0")}`;
}

function toRomanNumeral(n: number): string {
  const map: readonly [number, string][] = [
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let rem = clamp(Math.round(n), 1, 39);
  let out = "";
  for (const [val, sym] of map) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out || "I";
}

const SOLAR_TERMS = ["谷雨", "芒种", "白露", "霜降", "立夏", "小满", "处暑", "秋分"] as const;

const HUD_EQ_BARS: number[] = new Array<number>(14).fill(0);

function toHudEqBars(bars: ArrayLike<number>): readonly number[] {
  const n = HUD_EQ_BARS.length;
  for (let i = 0; i < n; i += 1) {
    const srcIdx = bars.length > 0 ? Math.floor((i / n) * bars.length) : 0;
    HUD_EQ_BARS[i] = bars.length > 0 ? (bars[srcIdx] ?? 0) : 0;
  }
  return HUD_EQ_BARS;
}

const PROTOTYPE_CLEAN_DESCRIPTORS: Readonly<Record<string, string>> = {
  PRTS_DOSSIER: "DOSSIER PLATE",
  SWISS_STAIRCASE: "GRID STAIRCASE",
  VERTICAL_STELE: "VERTICAL STELE",
  POLARITY_SLAM: "POLARITY CUT",
  PORTAL_THROUGH_LETTER: "APERTURE PORTAL",
  LONE_TRAIL_TELEMETRY: "ORBITAL TELEMETRY",
  PRTS_DECODE_STREAM: "CIPHER STREAM",
  MSR_SYNESTHESIA_WAVE: "SYNESTHESIA WAVE",
  CONSTRUCTIVIST_SLASH: "DIAGONAL SLASH",
  MONUMENTAL_MASK_REVEAL: "MASK MONOLITH",
  SPLIT_EDITORIAL_SPREAD: "EDITORIAL SPREAD",
  TOPOGRAPHIC_INK_STELE: "SURVEY STELE",
  KINETIC_TRACKING_RING: "TRACKING RING",
  PRTS_TACTICAL_VIEWPORT: "TACTICAL VIEWPORT",
  APOLLO_ORBITAL_PLATE: "ORBITAL PLATE",
  BABEL_REDACTED_FOLIO: "REDACTED FOLIO",
  ENDFIELD_CAD_MONOLITH: "CAD MONOLITH",
  NOIR_CONTACT_SHEET: "CONTACT SHEET",
  YAN_CARTOGRAPHY_SCROLL: "SCROLL SURVEY",
  LATERANO_ROSE_ALTAR: "SANCTUARY ALTAR",
  AEGIR_ABYSSAL_CHART: "ABYSSAL CHART",
  KJERAG_GLACIER_PLATE: "GLACIER PLATE",
  VICTORIA_OPERA_STAGE: "OPERA STAGE",
  SAMI_AURORA_MONOLITH: "AURORA MONOLITH",
  KAZIMIERZ_ARENA_DECK: "ARENA DECK",
};

function resolveCleanNodeDescriptor(prototype: string | undefined, fallbackPrefix: string): string {
  if (!prototype) return fallbackPrefix;
  return PROTOTYPE_CLEAN_DESCRIPTORS[prototype] ?? fallbackPrefix;
}

function drawKeyFretCorner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dirX: number,
  dirY: number,
  size: number,
  color: string
): void {
  const s = size;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dirX * s, y);
  ctx.lineTo(x + dirX * s, y + dirY * s * 0.68);
  ctx.lineTo(x + dirX * s * 0.36, y + dirY * s * 0.68);
  ctx.lineTo(x + dirX * s * 0.36, y + dirY * s * 0.34);
  ctx.lineTo(x + dirX * s * 0.68, y + dirY * s * 0.34);
  ctx.stroke();
}

export function drawCinemaLetterbox(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: ArkPalette,
  letterboxAmount: number,
  style?: ArkArtStyleSpec
): number {
  const barH = computeLetterboxBarHeight(width, height, letterboxAmount);
  if (barH <= 0) return 0;

  const s = style ?? resolveArkArtStyle(palette.id);
  const frameKind: string = s.frameKind;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;

  switch (frameKind) {
    case "babel-folio": {
      // Warm sepia/dark-brown archival folder edge + stepped physical index tabs on bottom-left rail
      ctx.fillStyle = "#2C221D";
      ctx.fillRect(0, 0, width, barH);
      ctx.fillRect(0, height - barH, width, barH);

      ctx.fillStyle = hexToRgba(palette.danger, 0.52);
      ctx.fillRect(0, barH - 2, width, 2);
      ctx.fillRect(0, height - barH, width, 2);

      // Stepped physical index tabs (TAB I / TAB II / TAB III) placed on bottom-left rail (x = 24..220)
      // strictly clear of top-right UI controls and bottom-right mini-player
      if (width >= 420 && barH >= 14) {
        const tabs = [
          { label: "TAB I", fill: "#DBD6C8", ink: "#2C221D", stepY: 0 },
          { label: "TAB II", fill: "#C9BDA6", ink: "#2C221D", stepY: 3 },
          { label: "TAB III", fill: palette.accent, ink: "#FAF9F6", stepY: 6 },
        ] as const;
        const tabW = width < 760 ? 48 : 58;
        const tabH = Math.min(18, Math.max(12, barH * 0.42));
        const startX = 24;
        ctx.font = buildArkFont("MONO_DATA", width < 760 ? 7.5 : 8.5, 700);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        tabs.forEach((tab, idx) => {
          const tx = startX + idx * (tabW + 4);
          const ty = height - barH + tab.stepY * 0.5;
          drawChamferRect(ctx, tx, ty, tabW, tabH, {
            chamfers: [0, 0, 5, 5],
            fill: tab.fill,
            stroke: hexToRgba("#141416", 0.45),
            lineWidth: 0.8,
          });
          ctx.fillStyle = tab.ink;
          ctx.fillText(tab.label, tx + tabW * 0.5, ty + tabH * 0.5);
        });
      }
      break;
    }

    case "yan-cartography": {
      // Celadon/indigo brocade silk handscroll mount borders + fine double 回纹 rules
      ctx.fillStyle = "#1C2621";
      ctx.fillRect(0, 0, width, barH);
      ctx.fillRect(0, height - barH, width, barH);

      const celadonRule = hexToRgba(s.accent2, 0.58);
      const cinnabarRule = hexToRgba(s.accent, 0.42);
      ctx.fillStyle = celadonRule;
      ctx.fillRect(0, barH - 4, width, 1);
      ctx.fillRect(0, height - barH + 3, width, 1);
      ctx.fillStyle = cinnabarRule;
      ctx.fillRect(0, barH - 1, width, 1);
      ctx.fillRect(0, height - barH, width, 1);

      if (barH >= 18 && width >= 420) {
        const fretSize = Math.min(16, barH * 0.48);
        drawKeyFretCorner(ctx, 18, barH - 6, 1, -1, fretSize, celadonRule);
        drawKeyFretCorner(ctx, width - 18, barH - 6, -1, -1, fretSize, celadonRule);
        drawKeyFretCorner(ctx, 18, height - barH + 6, 1, 1, fretSize, celadonRule);
        drawKeyFretCorner(ctx, width - 18, height - barH + 6, -1, 1, fretSize, celadonRule);
      }
      break;
    }

    case "laterano-liturgical": {
      // Light-safe soft warm vellum vignette + pointed Gothic spandrel corner tracery
      const vigReach = barH + Math.min(26, height * 0.04);
      const topGrad = ctx.createLinearGradient(0, 0, 0, vigReach);
      topGrad.addColorStop(0, "rgba(214, 198, 166, 0.90)");
      topGrad.addColorStop(0.58, "rgba(232, 220, 194, 0.46)");
      topGrad.addColorStop(1, "rgba(244, 239, 228, 0)");
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, width, vigReach);

      const botGrad = ctx.createLinearGradient(0, height - vigReach, 0, height);
      botGrad.addColorStop(0, "rgba(244, 239, 228, 0)");
      botGrad.addColorStop(0.42, "rgba(232, 220, 194, 0.46)");
      botGrad.addColorStop(1, "rgba(214, 198, 166, 0.90)");
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, height - vigReach, width, vigReach);

      // Pointed Gothic spandrel corner tracery
      const spandrelW = Math.min(96, width * 0.09);
      const spandrelH = Math.max(16, barH * 0.92);
      const goldStroke = hexToRgba(s.accent, 0.62);
      const cobaltStroke = hexToRgba(s.accent2, 0.36);

      const drawCornerSpandrel = (ox: number, oy: number, sx: number, sy: number) => {
        ctx.strokeStyle = goldStroke;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(ox, oy + sy * spandrelH);
        ctx.quadraticCurveTo(
          ox + sx * spandrelW * 0.32,
          oy + sy * spandrelH * 0.28,
          ox + sx * spandrelW,
          oy
        );
        ctx.stroke();

        ctx.strokeStyle = cobaltStroke;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(ox + sx * 6, oy + sy * (spandrelH * 0.72));
        ctx.quadraticCurveTo(
          ox + sx * spandrelW * 0.28,
          oy + sy * spandrelH * 0.22,
          ox + sx * spandrelW * 0.72,
          oy + sy * 4
        );
        ctx.stroke();
      };

      drawCornerSpandrel(14, 6, 1, 1);
      drawCornerSpandrel(width - 14, 6, -1, 1);
      drawCornerSpandrel(14, height - 6, 1, -1);
      drawCornerSpandrel(width - 14, height - 6, -1, -1);
      break;
    }

    case "kjerag-glacier": {
      // KJR-08: Light-safe crisp alpine slate-ice margin vignette + mountain ridge rule (ZERO black bars!)
      const vigReach = barH + Math.min(24, height * 0.036);
      const topGrad = ctx.createLinearGradient(0, 0, 0, vigReach);
      topGrad.addColorStop(0, "rgba(190, 208, 224, 0.90)");
      topGrad.addColorStop(0.62, "rgba(210, 224, 238, 0.44)");
      topGrad.addColorStop(1, "rgba(220, 229, 238, 0)");
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, width, vigReach);

      const botGrad = ctx.createLinearGradient(0, height - vigReach, 0, height);
      botGrad.addColorStop(0, "rgba(220, 229, 238, 0)");
      botGrad.addColorStop(0.38, "rgba(210, 224, 238, 0.44)");
      botGrad.addColorStop(1, "rgba(190, 208, 224, 0.90)");
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, height - vigReach, width, vigReach);

      ctx.strokeStyle = hexToRgba(s.accent, 0.46);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(20, barH);
      ctx.lineTo(width - 20, barH);
      ctx.moveTo(20, height - barH);
      ctx.lineTo(width - 20, height - barH);
      ctx.stroke();
      break;
    }

    case "victoria-brass": {
      // VIC-09: Deep burgundy velvet theater curtain bars + burnished double brass filigree rules
      ctx.fillStyle = "#14080C";
      ctx.fillRect(0, 0, width, barH);
      ctx.fillRect(0, height - barH, width, barH);

      ctx.fillStyle = hexToRgba(s.accent, 0.65);
      ctx.fillRect(0, barH - 4, width, 1.2);
      ctx.fillRect(0, height - barH + 2.8, width, 1.2);
      ctx.fillStyle = hexToRgba(s.accent2, 0.45);
      ctx.fillRect(0, barH - 1, width, 1);
      ctx.fillRect(0, height - barH, width, 1);
      break;
    }

    case "sami-aurora": {
      // SAM-10: Boreal spruce-night bars + emerald-to-violet aurora gradient hairline trim
      ctx.fillStyle = "#061012";
      ctx.fillRect(0, 0, width, barH);
      ctx.fillRect(0, height - barH, width, barH);

      const auroraTrim = ctx.createLinearGradient(0, 0, width, 0);
      auroraTrim.addColorStop(0, hexToRgba(s.accent, 0.58));
      auroraTrim.addColorStop(0.5, hexToRgba(s.accent2, 0.52));
      auroraTrim.addColorStop(1, hexToRgba(s.accent, 0.58));
      ctx.fillStyle = auroraTrim;
      ctx.fillRect(0, barH - 1.5, width, 1.5);
      ctx.fillRect(0, height - barH, width, 1.5);
      break;
    }

    case "kazimierz-arena": {
      // KZM-11: Arena broadcast dark bars + dual neon gold/magenta accent rails
      ctx.fillStyle = "#08060E";
      ctx.fillRect(0, 0, width, barH);
      ctx.fillRect(0, height - barH, width, barH);

      ctx.fillStyle = hexToRgba(s.accent, 0.68);
      ctx.fillRect(0, barH - 2, width * 0.62, 2);
      ctx.fillRect(width * 0.38, height - barH, width * 0.62, 2);
      ctx.fillStyle = hexToRgba(s.accent2, 0.58);
      ctx.fillRect(width * 0.62, barH - 2, width * 0.38, 2);
      ctx.fillRect(0, height - barH, width * 0.38, 2);
      break;
    }

    case "siracusa-noir": {
      // True dark 2.39:1 cinema letterbox bars with subtle crimson cinema gate trim
      ctx.fillStyle = "#050507";
      ctx.fillRect(0, 0, width, barH);
      ctx.fillRect(0, height - barH, width, barH);

      ctx.fillStyle = hexToRgba(palette.accent, 0.36);
      ctx.fillRect(0, barH, width, 1);
      ctx.fillRect(0, height - barH - 1, width, 1);
      break;
    }

    default: {
      // Dark technical bars for PRTS-01, RL-02, EF-04, AEG-07
      ctx.fillStyle = palette.isLight ? "#181715" : "#060709";
      ctx.fillRect(0, 0, width, barH);
      ctx.fillRect(0, height - barH, width, barH);

      ctx.fillStyle = hexToRgba(palette.accent, palette.isLight ? 0.42 : 0.28);
      ctx.fillRect(0, barH, width, 1);
      ctx.fillRect(0, height - barH - 1, width, 1);
      break;
    }
  }

  ctx.restore();
  return barH;
}

// ---------------------------------------------------------------------------
// Shared Trajectory Minimap (Used only by Tactical / Orbital / Abyssal Media)
// ---------------------------------------------------------------------------

function drawTrajectoryMinimap(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  marginX: number,
  topInset: number,
  bottomInset: number,
  trY: number,
  compact: boolean,
  hasSpectrumAbove: boolean,
  palette: ArkPalette,
  style: ArkArtStyleSpec,
  plan: ArkWorldPlan,
  camera: ArkCameraState
): void {
  if (plan.nodes.length === 0) return;

  const narrowDock = width < 1150;
  const mapW = narrowDock ? (compact ? 124 : 156) : width < 1360 ? 172 : 204;
  const mapH = narrowDock ? (compact ? 72 : 88) : width < 1360 ? 96 : 114;
  const mapX = width - marginX - mapW - 10;
  const narrowTopMapY = trY + (compact ? 36 : hasSpectrumAbove ? 60 : 40);
  const maxMapY = height - bottomInset - mapH - 8;
  const mapY =
    narrowDock && narrowTopMapY + mapH <= height - bottomInset - 36
      ? narrowTopMapY
      : Math.max(topInset + 8, maxMapY);

  const isAbyssal = style.frameKind === "aegir-abyssal";
  const isApollo = style.frameKind === "apollo-orbital";

  drawChamferRect(ctx, mapX, mapY, mapW, mapH, {
    chamfers: isApollo ? [0, 12, 0, 12] : [12, 0, 12, 0],
    fill: hexToRgba(palette.surface, palette.isLight ? 0.84 : 0.76),
    stroke: hexToRgba(palette.ink, 0.34),
    lineWidth: 1.1,
    accentTab: isAbyssal ? palette.accent2 : palette.accent,
  });

  ctx.fillStyle = palette.muted;
  ctx.font = buildArkFont("MONO_DATA", 9, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(
    isAbyssal ? "SONAR // CHART" : isApollo ? "ORBIT // TRACK" : "MAP // TRAJECTORY",
    mapX + 12,
    mapY + 6
  );

  const pad = 14;
  const innerX = mapX + pad;
  const innerY = mapY + 19;
  const innerW = mapW - pad * 2;
  const innerH = mapH - 26;

  const scale = Math.min(
    innerW / Math.max(1, plan.bounds.width),
    innerH / Math.max(1, plan.bounds.height)
  );
  const toMapX = (wx: number) => innerX + innerW * 0.5 + (wx - plan.bounds.centerX) * scale;
  const toMapY = (wy: number) => innerY + innerH * 0.5 + (wy - plan.bounds.centerY) * scale;

  ctx.strokeStyle = hexToRgba(palette.muted, 0.45);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const edge of plan.edges) {
    if (edge.points.length < 2) continue;
    ctx.moveTo(toMapX(edge.points[0]![0]), toMapY(edge.points[0]![1]));
    for (let i = 1; i < edge.points.length; i += 1) {
      ctx.lineTo(toMapX(edge.points[i]![0]), toMapY(edge.points[i]![1]));
    }
  }
  ctx.stroke();

  for (const node of plan.nodes) {
    const mx = toMapX(node.x);
    const my = toMapY(node.y);
    if (node.index === camera.activeNodeIndex) {
      if (style.id === 0) {
        drawOriginiumRhombus(ctx, mx, my, 4.5, {
          fill: palette.accent,
          stroke: palette.ink,
          lineWidth: 1,
        });
      } else {
        drawFactionEmblem(ctx, mx, my, 4.5, style);
      }
    } else if (node.index < camera.activeNodeIndex) {
      ctx.fillStyle = hexToRgba(palette.ink, 0.72);
      ctx.fillRect(mx - 2, my - 2, 4, 4);
    } else {
      ctx.strokeStyle = hexToRgba(palette.muted, 0.58);
      ctx.lineWidth = 1;
      ctx.strokeRect(mx - 1.8, my - 1.8, 3.6, 3.6);
    }
  }

  const worldBaseScale = Math.min(width / 1920, height / 1080);
  const viewWorldW = width / Math.max(0.05, worldBaseScale * camera.zoom);
  const viewWorldH = height / Math.max(0.05, worldBaseScale * camera.zoom);
  const fw = clamp(viewWorldW * scale, 10, innerW * 1.1);
  const fh = clamp(viewWorldH * scale, 6, innerH * 1.1);

  ctx.save();
  ctx.beginPath();
  ctx.rect(mapX + 2, mapY + 18, mapW - 4, mapH - 20);
  ctx.clip();
  ctx.translate(toMapX(camera.x), toMapY(camera.y));
  ctx.rotate(camera.rotation);
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(-fw * 0.5, -fh * 0.5, fw, fh);
  ctx.fillStyle = hexToRgba(palette.accent, 0.14);
  ctx.fillRect(-fw * 0.5, -fh * 0.5, fw, fh);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// RL-02 Compact Curved Polar Orbital Dial (Replaces Rectangular Minimap)
// ---------------------------------------------------------------------------

function drawApolloPolarDial(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  marginX: number,
  topInset: number,
  bottomInset: number,
  trY: number,
  compact: boolean,
  palette: ArkPalette,
  style: ArkArtStyleSpec,
  plan: ArkWorldPlan,
  camera: ArkCameraState
): void {
  if (plan.nodes.length === 0) return;

  const narrowDock = width < 1150;
  const radius = narrowDock ? (compact ? 34 : 42) : width < 1360 ? 48 : 56;
  const cx = width - marginX - radius - 14;
  const narrowTopCy = trY + 40 + radius;
  const maxCy = height - bottomInset - radius - 16;
  const cy =
    narrowDock && narrowTopCy + radius <= height - bottomInset - 36
      ? narrowTopCy
      : Math.max(topInset + radius + 14, maxCy);

  ctx.save();
  // Translucent circular orbital glass
  ctx.fillStyle = hexToRgba(palette.surface, 0.78);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = hexToRgba(palette.accent, 0.52);
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Inner dashed transfer orbit + azimuth tick marks
  ctx.strokeStyle = hexToRgba(palette.muted, 0.36);
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = hexToRgba(palette.muted, 0.5);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const inner = i % 3 === 0 ? radius - 8 : radius - 4;
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
  }
  ctx.stroke();

  // Map nodes into polar radial dial
  const maxSpan = Math.max(1, Math.hypot(plan.bounds.width * 0.5, plan.bounds.height * 0.5));
  for (const node of plan.nodes) {
    const dx = node.x - plan.bounds.centerX;
    const dy = node.y - plan.bounds.centerY;
    const normR = clamp(Math.hypot(dx, dy) / maxSpan, 0.08, 0.88);
    const ang = Math.atan2(dy, dx);
    const px = cx + Math.cos(ang) * normR * (radius - 6);
    const py = cy + Math.sin(ang) * normR * (radius - 6);
    if (node.index === camera.activeNodeIndex) {
      drawFactionEmblem(ctx, px, py, 4.2, style);
    } else if (node.index < camera.activeNodeIndex) {
      ctx.fillStyle = hexToRgba(palette.ink, 0.68);
      ctx.beginPath();
      ctx.arc(px, py, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = hexToRgba(palette.muted, 0.42);
      ctx.beginPath();
      ctx.arc(px, py, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sweeping camera bearing arc
  const camAng = Math.atan2(camera.y - plan.bounds.centerY, camera.x - plan.bounds.centerX);
  ctx.strokeStyle = palette.accent2;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 3, camAng - 0.35, camAng + 0.35);
  ctx.stroke();

  ctx.fillStyle = palette.muted;
  ctx.font = buildArkFont("MONO_DATA", 8, 700);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("ORBIT // POLAR", cx, cy + radius + 5);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// AEG-07 Vertical Scrolling Bathymetric Depth Gauge (-3,800M .. -4,600M)
// ---------------------------------------------------------------------------

function drawAegirBathymetricGauge(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  marginX: number,
  topInset: number,
  bottomInset: number,
  trY: number,
  compact: boolean,
  palette: ArkPalette,
  style: ArkArtStyleSpec,
  plan: ArkWorldPlan,
  camera: ArkCameraState
): void {
  if (plan.nodes.length === 0) return;

  const narrowDock = width < 1150;
  const gaugeW = narrowDock ? (compact ? 74 : 88) : 102;
  const gaugeH = narrowDock ? (compact ? 116 : 142) : Math.min(184, Math.max(120, height * 0.24));
  const gx = width - marginX - gaugeW - 10;
  const narrowTopY = trY + (compact ? 38 : 44);
  const maxGy = height - bottomInset - gaugeH - 8;
  const gy =
    narrowDock && narrowTopY + gaugeH <= height - bottomInset - 36
      ? narrowTopY
      : Math.max(topInset + 8, maxGy);

  const rawDepth = 3800 + Math.abs(camera.x * 0.08 + camera.y * 0.15);
  const clampedDepth = clamp(rawDepth, 3800, 4600);
  const depthNorm = (clampedDepth - 3800) / 800;

  ctx.save();
  drawChamferRect(ctx, gx, gy, gaugeW, gaugeH, {
    chamfers: [0, 10, 0, 10],
    fill: hexToRgba(palette.surface, 0.78),
    stroke: hexToRgba(palette.accent, 0.36),
    lineWidth: 1,
    accentTab: palette.accent2,
  });

  ctx.fillStyle = palette.accent;
  ctx.font = buildArkFont("MONO_DATA", 8, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("BATHY // GAUGE", gx + 10, gy + 6);

  const scaleTop = gy + 22;
  const scaleH = Math.max(40, gaugeH - 36);
  const railX = gx + gaugeW - 22;

  // Scrolling tick marks spanning -3,800M .. -4,600M
  ctx.strokeStyle = hexToRgba(palette.muted, 0.45);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(railX, scaleTop);
  ctx.lineTo(railX, scaleTop + scaleH);
  for (let i = 0; i <= 8; i += 1) {
    const ty = scaleTop + (i / 8) * scaleH;
    const isMajor = i % 2 === 0;
    ctx.moveTo(railX - (isMajor ? 9 : 4), ty);
    ctx.lineTo(railX, ty);
  }
  ctx.stroke();

  // Major depth labels (-3,800M, -4,200M, -4,600M)
  ctx.fillStyle = palette.muted;
  ctx.font = buildArkFont("MONO_DATA", 7.5, 500);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("-3,800M", gx + 8, scaleTop);
  ctx.fillText("-4,200M", gx + 8, scaleTop + scaleH * 0.5);
  ctx.fillText("-4,600M", gx + 8, scaleTop + scaleH);

  // Trench node trace along vertical timeline
  ctx.strokeStyle = hexToRgba(palette.accent, 0.45);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  const total = Math.max(1, plan.nodes.length - 1);
  for (const node of plan.nodes) {
    const p = node.index / total;
    const ny = scaleTop + p * scaleH;
    const nx = gx + 54 + Math.sin(node.index * 0.9 + node.seed) * 10;
    if (node.index === 0) ctx.moveTo(nx, ny);
    else ctx.lineTo(nx, ny);
  }
  ctx.stroke();

  const activeNode = camera.activeNodeIndex >= 0 ? plan.nodes[camera.activeNodeIndex] : undefined;
  if (activeNode) {
    const p = activeNode.index / total;
    const ay = scaleTop + p * scaleH;
    const ax = gx + 54 + Math.sin(activeNode.index * 0.9 + activeNode.seed) * 10;
    drawFactionEmblem(ctx, ax, ay, 4.2, style);
  }

  // Live depth cursor needle
  const needleY = scaleTop + depthNorm * scaleH;
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.moveTo(railX + 2, needleY);
  ctx.lineTo(railX + 9, needleY - 4);
  ctx.lineTo(railX + 9, needleY + 4);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 8 Style-Specific Act Slate Chapter Plates (Structurally Distinct!)
// ---------------------------------------------------------------------------

function resolvePatternBandKind(
  frameKind: string
): "huiwen" | "quatrefoil" | "chevron-stream" | "rune-knot" {
  switch (frameKind) {
    case "yan-cartography":
    case "babel-folio":
    case "siracusa-noir":
      return "huiwen";
    case "laterano-liturgical":
    case "victoria-brass":
    case "kjerag-glacier":
      return "quatrefoil";
    case "sami-aurora":
    case "aegir-abyssal":
    case "apollo-orbital":
      return "rune-knot";
    case "prts-tactical":
    case "endfield-industrial":
    case "kazimierz-arena":
    default:
      return "chevron-stream";
  }
}

function drawStyledActSlate(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  marginX: number,
  topInset: number,
  bottomInset: number,
  slate: ArkActSlateInfo,
  t60 = 0
): void {
  const s = slate.style;
  ctx.save();
  ctx.globalAlpha = clamp(slate.alpha, 0, 1);
  const slideOffset = (1 - slate.alpha) * 18;
  const sy = topInset + 10 - slideOffset;
  const actTag = `ACT ${String(slate.actNumber).padStart(2, "0")}/${String(slate.totalActs).padStart(2, "0")}`;
  const roman = toRomanNumeral(slate.actNumber);
  const slateFrameKind: string = s.frameKind;
  const patternKind = resolvePatternBandKind(slateFrameKind);

  // Split-shutter symmetric reveal sweep + ornamental pattern trim & miniature data-matrix stamp
  const shutterP = clamp(slate.alpha, 0, 1);
  const midX = width * 0.5;
  const trimW = Math.min(340, width * 0.36);
  if (shutterP > 0.05 && shutterP < 0.98) {
    const sweepHalf = Math.min(220, width * 0.24) * shutterP;
    ctx.fillStyle = hexToRgba(s.accent, (1 - shutterP) * 0.65 + 0.15);
    ctx.fillRect(midX - sweepHalf, sy - 4, sweepHalf * 2, 1.5);
  }
  if (slateFrameKind !== "yan-cartography" && slateFrameKind !== "endfield-industrial") {
    drawTraditionalPatternBand(
      ctx,
      midX - trimW * 0.5,
      sy - 9,
      trimW,
      5,
      patternKind,
      hexToRgba(s.muted, 0.45),
      hexToRgba(s.accent, 0.72),
      t60
    );
    drawDataMatrix2D(
      ctx,
      midX - trimW * 0.5 - 20,
      sy + 4,
      14,
      slate.actNumber * 37 + s.id * 11,
      hexToRgba(s.ink, 0.72),
      s.accent,
      Math.floor(t60 * 6)
    );
  }
  switch (slateFrameKind) {
    case "siracusa-noir": {
      // Centered italic intertitle card WITHOUT box + split-line crimson diagonal hatch accent
      const midX = width * 0.5;
      drawDiagonalHatchBand(ctx, midX - 96, sy, 192, 5, hexToRgba(s.accent, 0.52), 7, 1);
      ctx.fillStyle = s.accent;
      ctx.fillRect(midX - 96, sy + 6, 192, 1.2);
      ctx.fillStyle = s.muted;
      ctx.font = buildArkFont("LATIN_EDITORIAL", 11, 600, true);
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(`ATTO ${roman}  ·  ${s.actSubtitle}`, midX, sy + 11);
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("LATIN_EDITORIAL", 24, 700, true);
      ctx.fillText(s.actTitle, midX, sy + 26, Math.min(440, width * 0.55));
      break;
    }

    case "babel-folio": {
      // Off-center tilted archival classification stamp slip with diagonal hatch strip + circular red stamp
      const slipW = Math.min(368, width * 0.42);
      const slipH = 58;
      const cx = Math.max(marginX + slipW * 0.5 + 24, width * 0.42);
      const cy = sy + slipH * 0.5 + 8;
      ctx.translate(cx, cy);
      ctx.rotate(-0.044);
      drawOrganicDeckleSilhouette(
        ctx,
        -slipW * 0.5,
        -slipH * 0.5,
        slipW,
        slipH,
        hexToRgba(s.surface, 0.94),
        hexToRgba(s.ink, 0.42),
        31,
        0.96
      );
      ctx.fillStyle = s.accent;
      ctx.fillRect(-slipW * 0.5 + 2, -slipH * 0.5 + 3, 5, slipH - 6);
      drawDiagonalHatchBand(
        ctx,
        -slipW * 0.5 + 9,
        -slipH * 0.5 + 4,
        6,
        slipH - 8,
        hexToRgba(s.ink, 0.35),
        5,
        0.9
      );

      ctx.fillStyle = s.accent;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`CLASSIFIED // ${actTag} · ${s.code}`, -slipW * 0.5 + 20, -slipH * 0.5 + 8);
      ctx.fillStyle = hexToRgba(s.ink, 0.25);
      ctx.fillRect(-slipW * 0.5 + 20, -slipH * 0.5 + 21, slipW - 76, 1);
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("CJK_SERIF", 17, 900);
      ctx.fillText(`${s.actTitle} · ${s.name}`, -slipW * 0.5 + 20, -slipH * 0.5 + 26, slipW - 78);

      // Circular stamp on right side of slip
      ctx.strokeStyle = hexToRgba(s.accent, 0.72);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(slipW * 0.5 - 26, 0, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = s.accent;
      ctx.font = buildArkFont("MONO_DATA", 7.5, 700);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(s.codePrefix, slipW * 0.5 - 26, 0);
      break;
    }

    case "yan-cartography": {
      // Right-side organic deckle ink scroll cartouche (zero rigid nested strokeRect boxes)
      const safeH = Math.max(120, height - topInset - bottomInset);
      const colW = 68;
      const colH = Math.min(234, Math.max(140, safeH * 0.42));
      const rx = width - marginX - colW - 26;
      const ry = Math.min(height - bottomInset - colH - 16, topInset + 58 + slideOffset * 0.4);

      drawOrganicDeckleSilhouette(
        ctx,
        rx,
        ry,
        colW,
        colH,
        hexToRgba(s.surface, 0.9),
        hexToRgba(s.accent2, 0.52),
        19,
        1
      );
      drawCalligraphicBrushDivider(
        ctx,
        rx + colW * 0.5,
        ry + 6,
        colW - 10,
        s.accent2,
        s.accent,
        t60,
        0.78
      );
      drawCalligraphicBrushDivider(
        ctx,
        rx + colW * 0.5,
        ry + colH - 6,
        colW - 10,
        s.accent2,
        s.accent,
        t60 + 1.2,
        0.78
      );

      // Top organic carved cinnabar seal medallion
      ctx.fillStyle = s.accent;
      ctx.beginPath();
      ctx.arc(rx + colW * 0.5, ry + 28, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(s.ink, 0.35);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(rx + colW * 0.5, ry + 28, 11.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("CJK_BRUSH", 12, 400);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(s.sealGlyph, rx + colW * 0.5, ry + 28);

      // Vertical stacked title characters
      const chars = Array.from(`第${roman}幕·${s.shortName}`).slice(0, 8);
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("CJK_ELEGANT", 14, 500);
      const startY = ry + 56;
      const stepY = Math.min(20, (colH - 70) / Math.max(1, chars.length));
      chars.forEach((ch, idx) => {
        ctx.fillText(ch, rx + colW * 0.5, startY + idx * stepY);
      });
      break;
    }

    case "laterano-liturgical": {
      // Centered gilded hairline + diamond canticle header + delicate hatch flankers (no box!)
      const midX = width * 0.5;
      const lineSpan = Math.min(340, width * 0.36);
      ctx.fillStyle = s.accent2;
      ctx.font = buildArkFont("LATIN_EDITORIAL", 11, 600, true);
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(`CANTICLE ${roman}  ·  ${actTag}`, midX, sy + 2);

      drawDiagonalHatchBand(
        ctx,
        midX - lineSpan * 0.5,
        sy + 17,
        lineSpan * 0.36,
        5,
        hexToRgba(s.accent, 0.45),
        7,
        0.9
      );
      drawDiagonalHatchBand(
        ctx,
        midX + lineSpan * 0.14,
        sy + 17,
        lineSpan * 0.36,
        5,
        hexToRgba(s.accent, 0.45),
        7,
        0.9
      );

      ctx.strokeStyle = hexToRgba(s.accent, 0.78);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(midX - lineSpan * 0.5, sy + 22);
      ctx.lineTo(midX - 16, sy + 22);
      ctx.moveTo(midX + 16, sy + 22);
      ctx.lineTo(midX + lineSpan * 0.5, sy + 22);
      ctx.stroke();
      drawFactionEmblem(ctx, midX, sy + 22, 7.5, s);

      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont(s.fontPrimaryLatin, 20, 700, false);
      ctx.fillText(`◆  ${s.actTitle} · ${s.actSubtitle}  ◆`, midX, sy + 32, lineSpan + 80);
      break;
    }

    case "apollo-orbital": {
      // Open horizontal telemetry ribbon + circular mission ring + split-line hatch
      const spanW = Math.min(410, width * 0.44);
      const sx = (width - spanW) * 0.5;
      ctx.strokeStyle = hexToRgba(s.accent, 0.7);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sx + 20, sy + 25, 16, 0, Math.PI * 2);
      ctx.moveTo(sx + 44, sy + 4);
      ctx.lineTo(sx + spanW, sy + 4);
      ctx.moveTo(sx + 44, sy + 46);
      ctx.lineTo(sx + spanW, sy + 46);
      ctx.stroke();
      drawDiagonalHatchBand(
        ctx,
        sx + 44,
        sy + 21,
        spanW - 44,
        4,
        hexToRgba(s.accent2, 0.38),
        7,
        0.9
      );

      ctx.fillStyle = s.accent;
      ctx.font = buildArkFont("MONO_DATA", 10, 700);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(slate.actNumber).padStart(2, "0"), sx + 20, sy + 25);

      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`ORBIT MISSION ${actTag} // ${s.code}`, sx + 48, sy + 8);
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("LATIN_WIDE", 16, 800);
      ctx.fillText(`${s.actTitle} · ${s.actSubtitle}`, sx + 48, sy + 27, spanW - 56);
      break;
    }

    case "aegir-abyssal": {
      // Chamfered sonar transponder strip with split-line depth hatch
      const slateW = Math.min(390, width * 0.42);
      const slateH = 50;
      const sx = (width - slateW) * 0.5;
      drawChamferRect(ctx, sx, sy, slateW, slateH, {
        chamfers: [0, 16, 0, 16],
        fill: hexToRgba(s.surface, 0.88),
        stroke: s.accent,
        lineWidth: 1.2,
        accentTab: s.accent2,
      });
      ctx.strokeStyle = hexToRgba(s.accent, 0.65);
      ctx.beginPath();
      ctx.arc(sx + 24, sy + slateH * 0.5, 9, 0, Math.PI * 2);
      ctx.arc(sx + 24, sy + slateH * 0.5, 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = s.accent;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`SONAR ${actTag} // DEPTH -${3800 + slate.actNumber * 120}M`, sx + 44, sy + 7);
      drawDiagonalHatchBand(
        ctx,
        sx + 44,
        sy + 20,
        slateW - 60,
        4,
        hexToRgba(s.accent2, 0.42),
        6,
        0.9
      );
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("LATIN_WIDE", 15, 700);
      ctx.fillText(`${s.actTitle} · ${s.actSubtitle}`, sx + 44, sy + 27, slateW - 56);
      break;
    }

    case "endfield-industrial": {
      // Left-anchored brutalist hazard tab + diagonal hatch accent
      const slateW = Math.min(360, width * 0.39);
      const slateH = 54;
      const sx = marginX + 16;
      const ey = topInset + 56 - slideOffset * 0.5;
      ctx.fillStyle = hexToRgba(s.bg, 0.94);
      ctx.fillRect(sx, ey, slateW, slateH);
      ctx.fillStyle = s.accent;
      ctx.fillRect(sx, ey, 12, slateH);
      drawDiagonalHatchBand(
        ctx,
        sx + 14,
        ey + 2,
        10,
        slateH - 4,
        hexToRgba(s.accent, 0.45),
        6,
        1.1
      );
      ctx.strokeStyle = hexToRgba(s.accent, 0.85);
      ctx.lineWidth = 1.4;
      ctx.strokeRect(sx, ey, slateW, slateH);
      ctx.fillStyle = s.accent;
      ctx.font = buildArkFont("MONO_DATA", 10, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(
        `[SEC-${String(slate.actNumber).padStart(2, "0")}] // ${s.code}`,
        sx + 30,
        ey + 8
      );
      ctx.fillStyle = hexToRgba(s.accent2, 0.5);
      ctx.fillRect(sx + 30, ey + 22, slateW - 44, 1);
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("LATIN_TECH", 17, 700, true);
      ctx.fillText(`${s.actTitle} · ${s.actSubtitle}`, sx + 30, ey + 27, slateW - 42);
      break;
    }

    case "kjerag-glacier": {
      // KJR-08: Organic deckle alpine prayer-banner crest + split-line ice hatch (zero closed box)
      const slateW = Math.min(396, width * 0.42);
      const slateH = 54;
      const sx = (width - slateW) * 0.5;
      drawOrganicDeckleSilhouette(
        ctx,
        sx,
        sy,
        slateW,
        slateH,
        hexToRgba(s.surface, 0.94),
        hexToRgba(s.ink, 0.52),
        53,
        0.96
      );
      drawFactionEmblem(ctx, sx + 22, sy + slateH * 0.5, 7.5, s);
      ctx.fillStyle = s.accent;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`SUMMIT ${roman}  ·  ${actTag}`, sx + 40, sy + 8);
      drawDiagonalHatchBand(ctx, sx + 40, sy + 21, slateW - 56, 4, hexToRgba(s.ink, 0.28), 6, 0.9);
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont(s.fontPrimaryLatin, 18, 700, false);
      ctx.fillText(`${s.actTitle} · ${s.actSubtitle}`, sx + 40, sy + 28, slateW - 54);
      break;
    }

    case "victoria-brass": {
      // VIC-09: Sculptural Art-Nouveau royal opera playbill crest + Baroque scroll arch (zero inner box)
      const slateW = Math.min(410, width * 0.44);
      const slateH = 54;
      const sx = (width - slateW) * 0.5;
      drawChamferRect(ctx, sx, sy, slateW, slateH, {
        chamfers: [10, 10, 10, 10],
        fill: hexToRgba(s.surface, 0.92),
        stroke: hexToRgba(s.accent, 0.72),
        lineWidth: 1.2,
      });
      drawBaroqueScrollArch(
        ctx,
        sx + slateW * 0.5,
        sy + 5,
        slateW * 0.72,
        15,
        s.accent,
        s.accent2,
        0.8,
        0.62
      );
      drawFactionEmblem(ctx, sx + 24, sy + slateH * 0.5, 8, s);
      ctx.fillStyle = s.accent;
      ctx.font = buildArkFont("LATIN_EDITORIAL", 11, 600, true);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`ACTUS ${roman}  ·  ${actTag}`, sx + 42, sy + 8);
      drawDiagonalHatchBand(
        ctx,
        sx + 42,
        sy + 22,
        slateW - 58,
        4,
        hexToRgba(s.accent, 0.42),
        6,
        0.9
      );
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont(s.fontPrimaryLatin, 18, 700, false);
      ctx.fillText(`${s.actTitle} · ${s.actSubtitle}`, sx + 42, sy + 28, slateW - 56);
      break;
    }

    case "sami-aurora": {
      // SAM-10: Boxless translucent boreal ribbon with rune emblem + hatch accent
      const midX = width * 0.5;
      const lineSpan = Math.min(360, width * 0.4);
      drawDiagonalHatchBand(
        ctx,
        midX - lineSpan * 0.5,
        sy + 18,
        lineSpan,
        4,
        hexToRgba(s.accent2, 0.35),
        7,
        0.9
      );
      const auroraGrad = ctx.createLinearGradient(
        midX - lineSpan * 0.5,
        0,
        midX + lineSpan * 0.5,
        0
      );
      auroraGrad.addColorStop(0, hexToRgba(s.accent, 0));
      auroraGrad.addColorStop(0.5, hexToRgba(s.accent, 0.72));
      auroraGrad.addColorStop(1, hexToRgba(s.accent2, 0));
      ctx.fillStyle = auroraGrad;
      ctx.fillRect(midX - lineSpan * 0.5, sy + 22, lineSpan, 1.5);
      drawFactionEmblem(ctx, midX, sy + 22, 7, s);
      ctx.fillStyle = s.accent;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 700);
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(`RUNE ${roman}  ·  ${actTag}`, midX, sy + 3);
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("LATIN_WIDE", 17, 700);
      ctx.fillText(`${s.actTitle} · ${s.actSubtitle}`, midX, sy + 30, lineSpan + 40);
      break;
    }

    case "kazimierz-arena": {
      // KZM-11: Angled championship broadcast banner + diagonal hatch strip
      const slateW = Math.min(416, width * 0.44);
      const slateH = 54;
      const sx = (width - slateW) * 0.5;
      drawChamferRect(ctx, sx, sy, slateW, slateH, {
        chamfers: [18, 0, 18, 0],
        fill: hexToRgba(s.surface, 0.94),
        stroke: s.accent2,
        lineWidth: 1.4,
        accentTab: s.accent,
      });
      drawDiagonalHatchBand(ctx, sx + 14, sy + 20, slateW - 28, 4, hexToRgba(s.accent, 0.42), 6, 1);
      ctx.fillStyle = s.accent;
      ctx.font = buildArkFont("MONO_DATA", 10, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`ROUND ${roman} // ${actTag} // ${s.code}`, sx + 22, sy + 7);
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("LATIN_TECH", 18, 700, true);
      ctx.fillText(`${s.actTitle} · ${s.actSubtitle}`, sx + 22, sy + 27, slateW - 38);
      break;
    }

    case "prts-tactical":
    default: {
      const slateW = Math.min(416, width * 0.44);
      const slateH = 54;
      const sx = (width - slateW) * 0.5;
      drawChamferRect(ctx, sx, sy, slateW, slateH, {
        chamfers: [14, 0, 14, 0],
        fill: hexToRgba(s.surface, 0.9),
        stroke: s.accent,
        lineWidth: 1.4,
        accentTab: s.accent,
      });
      drawDiagonalHatchBand(
        ctx,
        sx + 20,
        sy + 20,
        slateW - 40,
        4,
        hexToRgba(s.accent2, 0.36),
        6,
        0.9
      );
      ctx.fillStyle = s.accent;
      ctx.font = buildArkFont("MONO_DATA", 10, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`${actTag} // ${s.code}`, sx + 20, sy + 7);
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("LATIN_TECH", 18, 700, s.fontItalicHero);
      ctx.fillText(`${s.actTitle} · ${s.actSubtitle}`, sx + 20, sy + 27, slateW - 36);
      break;
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// V10 Intricate Corner-Crafted Outer Frame Micro-Ornaments (All 12 Media)
// ---------------------------------------------------------------------------

const outerCornerFrameCache = new WeakMap<
  CanvasRenderingContext2D,
  Map<string, HTMLCanvasElement>
>();

function drawStyleOuterCornerCraftCached(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  marginX: number,
  topInset: number,
  bottomInset: number,
  palette: ArkPalette,
  style: ArkArtStyleSpec,
  t60: number,
  beatPulse: number
): void {
  const canCache =
    typeof document !== "undefined" &&
    typeof document.createElement === "function" &&
    typeof ctx.drawImage === "function" &&
    width >= 64 &&
    height >= 64;

  if (canCache) {
    let map = outerCornerFrameCache.get(ctx);
    if (!map) {
      map = new Map();
      outerCornerFrameCache.set(ctx, map);
    }
    const key = `${style.id}:${Math.round(width)}x${Math.round(height)}:${Math.round(marginX)}:${Math.round(topInset)}:${Math.round(bottomInset)}`;
    let cached = map.get(key);
    if (!cached) {
      const cw = Math.round(width);
      const ch = Math.round(height);
      const offCanvas = document.createElement("canvas");
      offCanvas.width = cw;
      offCanvas.height = ch;
      const octx = offCanvas.getContext("2d");
      if (
        octx &&
        typeof octx.beginPath === "function" &&
        typeof octx.stroke === "function" &&
        typeof octx.fill === "function"
      ) {
        drawStyleOuterCornerCraft(
          octx,
          cw,
          ch,
          marginX,
          topInset,
          bottomInset,
          palette,
          style,
          0,
          0.2
        );
        if (map.size >= 12) {
          const oldest = map.keys().next().value;
          if (oldest !== undefined) map.delete(oldest);
        }
        map.set(key, offCanvas);
        cached = offCanvas;
      }
    }
    if (cached) {
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.drawImage(cached, 0, 0, width, height);
      ctx.restore();
      return;
    }
  }

  drawStyleOuterCornerCraft(
    ctx,
    width,
    height,
    marginX,
    topInset,
    bottomInset,
    palette,
    style,
    t60,
    beatPulse
  );
}

function drawStyleOuterCornerCraft(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  marginX: number,
  topInset: number,
  bottomInset: number,
  palette: ArkPalette,
  style: ArkArtStyleSpec,
  t60: number,
  beatPulse: number
): void {
  const frameKind: string = style.frameKind;
  const safeBottomY = height - bottomInset;
  const safeRightX = width - marginX;
  const safeTopY = Math.max(82, topInset + 4);
  const safeH = Math.max(80, safeBottomY - topInset);
  const frameW = Math.max(80, width - marginX * 2);

  // Open breathing corner spandrels ONLY (zero closed strokeRect — for poetic/organic MV styles;
  // strictly keeps laterano-liturgical untouched, siracusa-noir borderless, and top-right UI zone clear!)
  const drawOpenCornerSpandrels = (spandrelColor: string, spandrelLen = 18) => {
    ctx.strokeStyle = spandrelColor;
    ctx.lineWidth = 0.85;
    for (const [cx, cy, sx, sy] of [
      [marginX + 4, topInset + 4, 1, 1],
      [marginX + 4, safeBottomY - 4, 1, -1],
      [safeRightX - 4, safeBottomY - 4, -1, -1],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + sy * spandrelLen);
      ctx.quadraticCurveTo(
        cx + sx * spandrelLen * 0.45,
        cy + sy * spandrelLen * 0.45,
        cx + sx * spandrelLen,
        cy
      );
      ctx.stroke();
    }
  };

  // V14 Open sculpted breathing rules & crystalline corner flourishes (zero closed strokeRect box)
  const drawFrameInnerRuleAndSpandrels = (
    ruleColor: string,
    spandrelColor: string,
    spandrelLen = 22
  ) => {
    const gap = Math.min(180, frameW * 0.24);
    ctx.strokeStyle = ruleColor;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    // Broken breathing horizontal rules (leaving center & top-right open)
    ctx.moveTo(marginX + spandrelLen + 8, topInset + 4);
    ctx.lineTo(marginX + gap, topInset + 4);
    ctx.moveTo(marginX + spandrelLen + 8, safeBottomY - 4);
    ctx.lineTo(marginX + gap, safeBottomY - 4);
    ctx.moveTo(safeRightX - gap, safeBottomY - 4);
    ctx.lineTo(safeRightX - spandrelLen - 8, safeBottomY - 4);
    ctx.stroke();
    drawOpenCornerSpandrels(spandrelColor, spandrelLen);
  };

  ctx.save();
  ctx.globalCompositeOperation = "source-over";

  switch (frameKind) {
    case "victoria-brass": {
      // V21 Clean Royal Opera Playbill Frame: sculpted gothic-scroll corner flourishes + centered
      // Baroque filigree crest + hairline silk ribbon (zero miniature red curtain or cluttered corner gears!)
      const flourishSize = Math.min(28, Math.max(16, Math.min(frameW, safeH) * 0.036));
      drawSculptedCornerFlourish(
        ctx,
        marginX + 6,
        topInset + 6,
        flourishSize,
        1,
        1,
        "gothic-scroll",
        palette.accent,
        palette.accent2,
        t60 * 0.5,
        0.62
      );
      drawSculptedCornerFlourish(
        ctx,
        safeRightX - 6,
        topInset + 6,
        flourishSize,
        -1,
        1,
        "gothic-scroll",
        palette.accent,
        palette.accent2,
        t60 * 0.5,
        0.62
      );
      drawSculptedCornerFlourish(
        ctx,
        marginX + 6,
        safeBottomY - 6,
        flourishSize,
        1,
        -1,
        "gothic-scroll",
        palette.accent,
        palette.accent2,
        t60 * 0.5,
        0.62
      );
      drawSculptedCornerFlourish(
        ctx,
        safeRightX - 6,
        safeBottomY - 6,
        flourishSize,
        -1,
        -1,
        "gothic-scroll",
        palette.accent,
        palette.accent2,
        t60 * 0.5,
        0.62
      );
      drawBaroqueScrollArch(
        ctx,
        width * 0.5,
        topInset + 16,
        Math.min(240, frameW * 0.24),
        20,
        palette.accent,
        palette.accent2,
        t60 * 0.5,
        0.46
      );
      drawFlowingSilkRibbon(
        ctx,
        marginX + 36,
        safeBottomY - 10,
        Math.min(width - 280, width * 0.56),
        safeBottomY - 10,
        5,
        palette.accent,
        palette.accent2,
        t60 * 0.5,
        0.26
      );
      break;
    }

    case "aegir-abyssal": {
      // Open abyssal fluid frame (zero closed box) + sweeping astrolabe sonar arc + current ribbon + depth vernier + etching
      drawOpenCornerSpandrels(hexToRgba(palette.accent, 0.52), 18);
      drawOrbitalAstrolabeArc(
        ctx,
        marginX + 54,
        safeBottomY - 64,
        54,
        32,
        -0.28,
        palette.accent,
        palette.accent2,
        t60 * 0.5,
        0.44
      );
      drawFlowingSilkRibbon(
        ctx,
        marginX + 24,
        safeBottomY - 14,
        Math.min(width - 278, width * 0.56),
        safeBottomY - 14,
        7.5,
        palette.accent2,
        palette.accent,
        t60 * 0.55,
        0.36
      );
      drawSonarSweepOverlay(
        ctx,
        marginX + 34,
        safeTopY + 70,
        20,
        palette.accent,
        hexToRgba(palette.ink, 0.55),
        t60,
        0.65
      );
      drawVernierCaliberRail(
        ctx,
        marginX + 16,
        safeTopY + 108,
        Math.min(120, safeH * 0.25),
        true,
        palette.accent,
        palette.ink,
        t60 * 0.7,
        0.56
      );
      drawBotanicalEtchingVignette(
        ctx,
        marginX + 28,
        safeBottomY - 72,
        18,
        palette.accent,
        palette.accent2,
        71,
        0.42
      );
      break;
    }

    case "laterano-liturgical": {
      // Gilded Gothic corner rose tracery in bottom-right sanctuary corner (strictly light-safe)
      drawGothicRoseTracery(
        ctx,
        safeRightX - 38,
        safeBottomY - 38,
        24,
        hexToRgba(palette.accent, 0.78),
        palette.accent2,
        palette.danger,
        t60 * 0.4,
        0.68
      );
      break;
    }

    case "babel-folio": {
      // Open handmade cotton folio (zero closed box) + flowing crimson archival thread + organic deckle stamp mount + etching
      drawOpenCornerSpandrels(hexToRgba(palette.accent, 0.5), 16);
      drawFlowingSilkRibbon(
        ctx,
        marginX + 18,
        safeTopY + 14,
        Math.min(width * 0.52, width - 300),
        safeTopY + 12,
        5,
        palette.accent,
        palette.ink,
        t60 * 0.42,
        0.32
      );
      drawBotanicalEtchingVignette(
        ctx,
        marginX + 34,
        safeTopY + 68,
        20,
        palette.ink,
        palette.accent,
        23,
        0.42
      );
      drawOrganicDeckleSilhouette(
        ctx,
        safeRightX - 158,
        safeBottomY - 64,
        148,
        54,
        hexToRgba(palette.surface, 0.34),
        hexToRgba(palette.ink, 0.24),
        style.id * 13 + 5,
        0.72
      );
      drawGuillocheRosette(
        ctx,
        safeRightX - 138,
        safeBottomY - 36,
        15,
        palette.ink,
        palette.accent,
        t60 * 0.28,
        0.44
      );
      drawArchivalStampAndTape(
        ctx,
        safeRightX - 118,
        safeBottomY - 58,
        104,
        44,
        palette.accent,
        palette.ink,
        "KAZDEL ARCHIVE",
        style.id * 19 + 7,
        0.68
      );
      break;
    }

    case "yan-cartography": {
      // Open handscroll ornament (zero closed box) + scroll arch + flowing silk ribbon + pine etching + filigree seal + cloud scroll
      drawBaroqueScrollArch(
        ctx,
        Math.min(width * 0.5, width - 300),
        topInset + 16,
        Math.min(230, frameW * 0.25),
        19,
        palette.accent2,
        palette.accent,
        t60 * 0.35,
        0.44
      );
      drawFlowingSilkRibbon(
        ctx,
        marginX + 24,
        safeBottomY - 14,
        Math.min(width - 278, width * 0.58),
        safeBottomY - 12,
        8,
        palette.accent2,
        palette.accent,
        t60 * 0.42,
        0.42
      );
      drawBotanicalEtchingVignette(
        ctx,
        marginX + 32,
        safeTopY + 68,
        19,
        palette.accent2,
        palette.accent,
        59,
        0.46
      );
      drawGuillocheRosette(
        ctx,
        marginX + 64,
        safeTopY + 68,
        14,
        palette.accent2,
        palette.accent,
        t60 * 0.22,
        0.42
      );
      drawChineseCloudScroll(
        ctx,
        safeRightX - 78,
        safeBottomY - 26,
        0.82,
        palette.accent2,
        0.62,
        false
      );
      const wheelCx = safeRightX - 32;
      const wheelCy = safeBottomY - 56;
      ctx.strokeStyle = hexToRgba(palette.accent, 0.58);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(wheelCx, wheelCy, 13, 0, Math.PI * 2);
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2 + t60 * 0.14;
        ctx.moveTo(wheelCx + Math.cos(a) * 8, wheelCy + Math.sin(a) * 8);
        ctx.lineTo(wheelCx + Math.cos(a) * 13, wheelCy + Math.sin(a) * 13);
      }
      ctx.stroke();
      break;
    }

    case "siracusa-noir": {
      // Kodak 24fps film gate double-hairline registration notches + animated shutter-angle dial + micro rosette (zero rectangular inner border!)
      const gateY = safeBottomY - 18;
      ctx.strokeStyle = hexToRgba(palette.accent, 0.58 + beatPulse * 0.25);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(safeRightX - 38, gateY);
      ctx.lineTo(safeRightX - 14, gateY);
      ctx.moveTo(safeRightX - 14, gateY - 16);
      ctx.lineTo(safeRightX - 14, gateY);
      ctx.moveTo(safeRightX - 30, gateY - 4);
      ctx.lineTo(safeRightX - 18, gateY - 4);
      ctx.moveTo(safeRightX - 18, gateY - 12);
      ctx.lineTo(safeRightX - 18, gateY - 4);
      ctx.stroke();
      // Animated 180° shutter-angle micro-dial
      const sCx = safeRightX - 48;
      const sCy = gateY - 6;
      const sAng = t60 * 1.2;
      ctx.strokeStyle = hexToRgba(palette.ink, 0.42);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(sCx, sCy, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = hexToRgba(palette.accent, 0.62);
      ctx.beginPath();
      ctx.moveTo(sCx, sCy);
      ctx.arc(sCx, sCy, 5.5, sAng, sAng + Math.PI);
      ctx.closePath();
      ctx.fill();
      drawGuillocheRosette(
        ctx,
        safeRightX - 72,
        gateY - 6,
        10,
        palette.ink,
        palette.accent,
        t60 * 0.35,
        0.38
      );
      break;
    }

    case "apollo-orbital": {
      // Open orbital corner arcs (zero closed box) + celestial astrolabe arc + constellation reticle + lunar phase strip
      drawOpenCornerSpandrels(hexToRgba(palette.accent2, 0.52), 20);
      drawOrbitalAstrolabeArc(
        ctx,
        Math.min(width * 0.5, width - 300),
        topInset + 22,
        Math.min(176, frameW * 0.22),
        24,
        0.08,
        palette.accent,
        palette.accent2,
        t60 * 0.5,
        0.48
      );
      drawConstellationEphemeris(
        ctx,
        marginX + 38,
        safeTopY + 72,
        22,
        hexToRgba(palette.ink, 0.58),
        palette.accent,
        palette.accent2,
        t60 * 0.5,
        0.65
      );
      drawCelestialPhaseStrip(
        ctx,
        width * 0.5,
        safeBottomY - 30,
        Math.min(128, frameW * 0.24),
        palette.ink,
        palette.accent,
        t60 * 0.55,
        0.58
      );
      break;
    }

    case "kjerag-glacier": {
      // Open alpine frame (zero closed box) + swaying prayer-flag garland + snow-wind silk ribbon + dendritic snow crests + lunar strip
      drawOpenCornerSpandrels(hexToRgba(palette.ink, 0.46), 18);
      drawFlowingSilkRibbon(
        ctx,
        marginX + 20,
        safeBottomY - 14,
        Math.min(width - 278, width * 0.56),
        safeBottomY - 14,
        7,
        palette.accent,
        palette.ink,
        t60 * 0.55,
        0.36
      );
      drawPrayerFlagGarland(
        ctx,
        marginX + 12,
        topInset + 2,
        Math.min(width * 0.52, width - 290),
        topInset + 2,
        14,
        [palette.accent, palette.accent2, palette.ink],
        t60,
        0.55
      );
      drawDendriticSnowCrystal(
        ctx,
        safeRightX - 34,
        safeBottomY - 34,
        18,
        palette.accent,
        t60 * 0.14,
        0.68
      );
      drawDendriticSnowCrystal(
        ctx,
        marginX + 26,
        safeTopY + 62,
        11,
        palette.ink,
        -t60 * 0.18,
        0.42
      );
      drawCelestialPhaseStrip(
        ctx,
        width * 0.5,
        safeBottomY - 30,
        Math.min(116, frameW * 0.22),
        palette.ink,
        palette.accent,
        t60 * 0.38,
        0.5
      );
      break;
    }

    case "sami-aurora": {
      // Open boreal corner frame (zero closed box) + sweeping aurora ribbon + astrolabe arc + pennant garland + bindrune seal
      drawOpenCornerSpandrels(hexToRgba(palette.accent2, 0.5), 18);
      drawFlowingSilkRibbon(
        ctx,
        marginX + 24,
        safeBottomY - 16,
        Math.min(width - 278, width * 0.62),
        safeBottomY - 14,
        9.5,
        palette.accent,
        palette.accent2,
        t60 * 0.68,
        0.44
      );
      drawOrbitalAstrolabeArc(
        ctx,
        safeRightX - 42,
        safeBottomY - 40,
        34,
        22,
        -0.35,
        palette.accent2,
        palette.accent,
        t60 * 0.45,
        0.42
      );
      drawPrayerFlagGarland(
        ctx,
        width * 0.32,
        topInset + 2,
        Math.min(width * 0.68, width - 280),
        topInset + 2,
        12,
        [palette.accent, palette.accent2, palette.ink],
        t60 * 0.8,
        0.45
      );
      drawCelestialPhaseStrip(
        ctx,
        width * 0.5,
        safeBottomY - 30,
        Math.min(120, frameW * 0.22),
        palette.ink,
        palette.accent2,
        t60 * 0.45,
        0.54
      );
      const rCx = safeRightX - 30;
      const rCy = safeBottomY - 32;
      const pulse = 0.48 + 0.25 * Math.sin(t60 * 2.2);
      ctx.strokeStyle = hexToRgba(palette.accent, pulse);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(rCx, rCy - 14);
      ctx.lineTo(rCx + 10, rCy);
      ctx.lineTo(rCx, rCy + 14);
      ctx.lineTo(rCx - 10, rCy);
      ctx.closePath();
      ctx.moveTo(rCx, rCy - 17);
      ctx.lineTo(rCx, rCy + 17);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(palette.accent2, pulse * 0.8);
      ctx.beginPath();
      ctx.moveTo(rCx - 10, rCy - 8);
      ctx.lineTo(rCx + 10, rCy + 8);
      ctx.stroke();
      break;
    }

    case "kazimierz-arena": {
      // Double-ruled broadcast arena frame + heraldic knight crest + animated streaming chevrons + telemetry vernier rail
      drawFrameInnerRuleAndSpandrels(
        hexToRgba(palette.accent2, 0.32),
        hexToRgba(palette.accent, 0.62),
        16
      );
      drawHeraldicKnightCrest(
        ctx,
        marginX + 28,
        safeTopY + 72,
        16,
        palette.accent,
        palette.accent2,
        palette.ink,
        t60,
        0.72
      );
      ctx.strokeStyle = hexToRgba(palette.accent, 0.72);
      ctx.lineWidth = 1.4;
      const shift = (t60 * 24) % 12;
      ctx.beginPath();
      for (let i = 0; i < 3; i += 1) {
        const cx = marginX + 52 + i * 10 + shift * 0.35;
        const cy = safeTopY + 72;
        ctx.moveTo(cx, cy - 5);
        ctx.lineTo(cx + 5, cy);
        ctx.lineTo(cx, cy + 5);
      }
      ctx.stroke();
      drawVernierCaliberRail(
        ctx,
        marginX + 94,
        safeTopY + 72,
        Math.min(82, frameW * 0.14),
        false,
        palette.accent,
        palette.ink,
        t60 * 1.05,
        0.6
      );
      break;
    }

    case "endfield-industrial": {
      // Double-ruled girder frame + heraldic sector emblem + precision industrial vernier caliber rail
      drawFrameInnerRuleAndSpandrels(
        hexToRgba(palette.accent, 0.24),
        hexToRgba(palette.accent2, 0.52),
        16
      );
      drawHeraldicKnightCrest(
        ctx,
        marginX + 26,
        safeTopY + 76,
        13,
        palette.accent,
        palette.accent2,
        palette.ink,
        t60 * 0.5,
        0.58
      );
      drawVernierCaliberRail(
        ctx,
        marginX + 48,
        safeTopY + 72,
        Math.min(92, frameW * 0.16),
        false,
        palette.accent,
        palette.ink,
        t60 * 0.8,
        0.64
      );
      break;
    }

    case "prts-tactical":
    default: {
      // Double-ruled tactical viewfinder + chamfered calibration crosshairs + animated top-center vernier caliber rail
      drawFrameInnerRuleAndSpandrels(
        hexToRgba(palette.ink, 0.2),
        hexToRgba(palette.accent, 0.52),
        16
      );
      drawRegistrationCross(
        ctx,
        marginX + 18,
        safeTopY + 62,
        7,
        2.5,
        hexToRgba(palette.accent2, 0.58 + beatPulse * 0.25),
        1
      );
      const railW = Math.min(132, frameW * 0.22);
      const railX = Math.min(width * 0.5 - railW * 0.5, width - 290 - railW);
      if (railX > marginX + 32) {
        drawVernierCaliberRail(
          ctx,
          railX,
          topInset + 10,
          railW,
          false,
          palette.accent,
          palette.ink,
          t60 * 0.9,
          0.56
        );
      }
      break;
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 12-Medium Safe-Area Outer Frame & HUD Renderer
// ---------------------------------------------------------------------------

export function drawPrtsViewfinderHud(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: ArkPalette,
  plan: ArkWorldPlan,
  camera: ArkCameraState,
  audio: ArkAudioFrame,
  musicTime: number,
  hudDetail: number,
  isPlaying: boolean,
  options?: ArkHudOptions
): void {
  const detail = clamp(hudDetail, 0, 1.5);
  const style = options?.style ?? resolveArkArtStyle(palette.id);
  const barH = computeLetterboxBarHeight(width, height, options?.letterbox ?? 0);

  if (detail <= 0.04 || width < 320 || height < 240) return;

  const compact = width < 760 || height < 480;
  const marginX = compact ? 16 : 28;
  const topInset = Math.max(compact ? 78 : 84, barH + (compact ? 10 : 16));
  const bottomInset = Math.max(compact ? 20 : 28, barH + (compact ? 10 : 16));
  const safeH = Math.max(80, height - topInset - bottomInset);
  const activeNode = camera.activeNodeIndex >= 0 ? plan.nodes[camera.activeNodeIndex] : undefined;
  const sectionLabel = (activeNode?.section ?? "STANDBY").toUpperCase();
  const smpte = `${formatSmpteTimecode(musicTime)} / ${formatSmpteTimecode(plan.duration)}`;
  const songLabel = `${plan.title || "TERRA INFINITE CANVAS"}${plan.artist ? `  //  ${plan.artist}` : ""}`;
  const lyricSourceMode: ArkLyricSourceMode =
    options?.lyricSourceMode ?? (plan.instrumental ? "poetic-fallback" : "real");
  const modeBadgeShort =
    lyricSourceMode === "real"
      ? "实时歌词"
      : lyricSourceMode === "poetic-forced"
        ? "强制诗意"
        : "无歌词 · 诗意脚本";
  const modeTag =
    lyricSourceMode === "real"
      ? "实时歌词 · KINETIC LYRIC CANVAS"
      : lyricSourceMode === "poetic-forced"
        ? "强制诗意 · OFFICIAL MV POETIC SCRIPT"
        : "无歌词 · 诗意脚本 // OFFICIAL MV POETIC SCRIPT";
  const tlX = marginX + 14;
  const tlY = topInset + 10;
  const trX = width - marginX - 14;
  const trY = topInset + 10;
  const blX = marginX + 14;
  const blY = height - bottomInset - (compact ? 28 : 36);

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = clamp(detail, 0.15, 1);

  const hudFrameKind: string = style.frameKind;
  switch (hudFrameKind) {
    // 1. SIRACUSA NEO-NOIR: 35mm Film Sprockets, Frame Counter 24A, Opera Slate (ZERO minimap/terminal UI)
    case "siracusa-noir": {
      const sprocketX = marginX;
      ctx.fillStyle = hexToRgba(palette.ink, 0.16);
      for (let sy = topInset + 8; sy < height - bottomInset - 14; sy += 26) {
        ctx.fillRect(sprocketX, sy, 6, 11);
        ctx.fillRect(width - sprocketX - 6, sy, 6, 11);
      }

      // Top-left opera act & crimson divider (no rectangular inner strokeRect — Arthouse 35mm print breathing room)
      ctx.fillStyle = palette.accent;
      ctx.fillRect(tlX + 10, tlY + 2, 18, 2);
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("LATIN_EDITORIAL", compact ? 11 : 14, 700, true);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(
        `ATTO ${toRomanNumeral((activeNode?.actIndex ?? 0) + 1)}  ·  ${style.actTitle}`,
        tlX + 10,
        tlY + 8
      );

      // Top-right 35mm frame counter + SMPTE
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("MONO_DATA", compact ? 10 : 12, 600);
      ctx.textAlign = "right";
      ctx.fillText(smpte, trX - 10, trY);
      ctx.fillStyle = palette.accent;
      ctx.font = buildArkFont("LATIN_EDITORIAL", compact ? 10 : 12, 600, true);
      ctx.fillText(
        `FRAME ${String(Math.max(1, camera.activeNodeIndex + 1)).padStart(2, "0")}A  ·  ${isPlaying ? "PROJECTION" : "STILL"}`,
        trX - 10,
        trY + 16
      );

      // Bottom-left Italian film credit
      ctx.fillStyle = hexToRgba(palette.ink, 0.8);
      ctx.font = buildArkFont("LATIN_EDITORIAL", compact ? 11 : 13, 600, true);
      ctx.textAlign = "left";
      ctx.fillText(songLabel, blX + 10, blY, Math.max(160, width * 0.48));
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9, 500);
      ctx.fillText(
        `SCENE ${String(Math.max(1, camera.activeNodeIndex + 1)).padStart(2, "0")}/${String(plan.nodes.length).padStart(2, "0")} · 35MM MONOGRAPH · ${modeBadgeShort}`,
        blX + 10,
        blY + 17
      );
      break;
    }

    // 2. BABEL COTTON FOLIO: Double hairline book header, binder holes, crimson oval stamp, FOLIO pagination
    case "babel-folio": {
      ctx.strokeStyle = hexToRgba(palette.ink, 0.28);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(marginX, topInset);
      ctx.lineTo(width - marginX, topInset);
      ctx.moveTo(marginX, topInset + 4);
      ctx.lineTo(width - marginX, topInset + 4);
      ctx.moveTo(marginX, height - bottomInset);
      ctx.lineTo(width - marginX, height - bottomInset);
      ctx.stroke();

      // Left binding punch holes
      if (!compact) {
        const holeYPositions = [
          topInset + safeH * 0.22,
          topInset + safeH * 0.5,
          topInset + safeH * 0.78,
        ];
        for (const hy of holeYPositions) {
          ctx.fillStyle = hexToRgba(palette.ink, 0.18);
          ctx.beginPath();
          ctx.arc(marginX + 6, hy, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = hexToRgba(palette.muted, 0.45);
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }

      // Top-left dossier folio header
      ctx.fillStyle = palette.accent;
      ctx.fillRect(tlX + 12, tlY + 6, 3, 24);
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("MONO_DATA", compact ? 10 : 11, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`${style.code} // ${style.tag}`, tlX + 22, tlY + 6);
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("LATIN_EDITORIAL", compact ? 11 : 12, 600, true);
      ctx.fillText(
        `FOLIO ${String(Math.max(1, camera.activeNodeIndex + 1)).padStart(2, "0")}/${String(plan.nodes.length).padStart(2, "0")}  ·  MAG x${camera.zoom.toFixed(2)}`,
        tlX + 22,
        tlY + 21
      );

      // Top-right SMPTE + Oval Red Archival Stamp
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("MONO_DATA", compact ? 10 : 12, 700);
      ctx.textAlign = "right";
      ctx.fillText(smpte, trX, trY + 6);
      ctx.strokeStyle = hexToRgba(palette.accent, 0.72);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(trX - 36, trY + 34, 34, 11, -0.05, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = palette.accent;
      ctx.font = buildArkFont("MONO_DATA", 8.5, 700);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(isPlaying ? "VERIFIED" : "SEALED", trX - 36, trY + 34);

      // Bottom pagination & title
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = hexToRgba(palette.ink, 0.85);
      ctx.font = buildArkFont("CJK_SERIF", compact ? 11 : 13, 600);
      ctx.fillText(songLabel, blX + 12, blY, Math.max(160, width * 0.48));
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 500);
      ctx.fillText(`ARCHIVE RECORD · ${modeTag}`, blX + 12, blY + 17);
      break;
    }

    // 3. YAN CARTOGRAPHY: Open handscroll celadon/cinnabar top/bottom rules, right ancient fishtail gutter, solar-term tag & seal
    case "yan-cartography": {
      // Open breathing scroll margin hairlines (no closed outer box)
      ctx.strokeStyle = hexToRgba(palette.accent2, 0.44);
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(marginX, topInset);
      ctx.lineTo(width - marginX, topInset);
      ctx.moveTo(marginX, height - bottomInset);
      ctx.lineTo(width - marginX, height - bottomInset);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(palette.accent, 0.3);
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(marginX + 6, topInset + 5);
      ctx.lineTo(Math.min(width - marginX - 6, width - 260), topInset + 5);
      ctx.moveTo(marginX + 6, height - bottomInset - 5);
      ctx.lineTo(width - marginX - 6, height - bottomInset - 5);
      ctx.stroke();
      drawCornerBrackets(
        ctx,
        marginX,
        topInset,
        width - marginX * 2,
        safeH,
        compact ? 12 : 18,
        hexToRgba(palette.accent2, 0.56),
        1.05
      );

      // Right ancient scroll fishtail gutter (鱼尾书口)
      if (!compact) {
        const fx = width - marginX - 18;
        ctx.strokeStyle = hexToRgba(palette.accent, 0.45);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(fx, topInset + 10);
        ctx.lineTo(fx, height - bottomInset - 10);
        ctx.stroke();
        // Fishtail notch near upper third
        const fy = topInset + safeH * 0.26;
        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.moveTo(fx - 5, fy - 7);
        ctx.lineTo(fx + 5, fy - 7);
        ctx.lineTo(fx, fy);
        ctx.lineTo(fx + 5, fy + 7);
        ctx.lineTo(fx - 5, fy + 7);
        ctx.closePath();
        ctx.fill();
      }

      // Top-left solar-term & elevation survey label
      const solarTerm = SOLAR_TERMS[(activeNode?.index ?? 0) % SOLAR_TERMS.length]!;
      ctx.fillStyle = palette.accent;
      ctx.fillRect(tlX + 6, tlY + 4, 20, 20);
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("CJK_SERIF", 10, 900);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(style.sealGlyph.slice(0, 1), tlX + 16, tlY + 14);

      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("CJK_ELEGANT", compact ? 12 : 14, 400);
      ctx.fillText(
        `大炎测绘 · 节气【${solarTerm}】 · 海拔 +${Math.round(920 + Math.abs(camera.y * 0.18))}M`,
        tlX + 34,
        tlY + 3
      );
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 500);
      ctx.fillText(
        `SURVEY ${String(Math.max(1, camera.activeNodeIndex + 1)).padStart(2, "0")}/${String(plan.nodes.length).padStart(2, "0")} · MAG x${camera.zoom.toFixed(2)}`,
        tlX + 34,
        tlY + 20
      );

      // Top-right SMPTE
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("MONO_DATA", compact ? 10 : 12, 700);
      ctx.textAlign = "right";
      ctx.fillText(smpte, trX - 18, trY + 4);
      ctx.fillStyle = palette.accent2;
      ctx.font = buildArkFont("CJK_SERIF", 11, 600);
      ctx.fillText(
        `卷第${toRomanNumeral((activeNode?.actIndex ?? 0) + 1)} · ${sectionLabel}`,
        trX - 18,
        trY + 20
      );

      // Bottom-left title + elevation ruler along bottom border
      ctx.textAlign = "left";
      ctx.fillStyle = hexToRgba(palette.ink, 0.88);
      ctx.font = buildArkFont("CJK_SERIF", compact ? 11 : 13, 600);
      ctx.fillText(songLabel, blX + 6, blY, Math.max(160, width * 0.45));
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 500);
      ctx.fillText(`DAHUANG CARTOGRAPHY · ${modeTag}`, blX + 6, blY + 17);
      break;
    }

    // 4. LATERANO LITURGICAL: Open gilded Gothic filigree arch, volute corner flourishes & 12-tick aureole dial (zero rigid outer box)
    case "laterano-liturgical": {
      const midX = width * 0.5;
      const frameX = marginX + 4;
      const frameW = width - (marginX + 4) * 2;

      // Sculpted Gothic pointed filigree gable crest at top center + delicate double ribs
      drawGothicPointedArchTracery(
        ctx,
        midX,
        topInset - 12,
        Math.min(240, frameW * 0.24),
        Math.min(54, safeH * 0.08),
        palette.accent,
        palette.accent2,
        musicTime,
        0.58
      );
      drawCalligraphicBrushDivider(
        ctx,
        midX,
        height - bottomInset - 2,
        Math.min(360, frameW * 0.34),
        palette.accent,
        palette.accent2,
        musicTime,
        0.62
      );

      // Ornate Gothic scroll corner flourishes (keeping top-right UI pill zone clear)
      drawSculptedCornerFlourish(
        ctx,
        frameX,
        topInset,
        34,
        1,
        1,
        "gothic-scroll",
        palette.accent,
        palette.accent2,
        musicTime,
        0.72
      );
      drawSculptedCornerFlourish(
        ctx,
        frameX,
        height - bottomInset,
        34,
        1,
        -1,
        "gothic-scroll",
        palette.accent,
        palette.accent2,
        musicTime,
        0.72
      );
      drawSculptedCornerFlourish(
        ctx,
        frameX + frameW,
        height - bottomInset,
        34,
        -1,
        -1,
        "gothic-scroll",
        palette.accent,
        palette.accent2,
        musicTime,
        0.72
      );

      drawFactionEmblem(ctx, frameX + 4, topInset + 4, 6, style);
      drawFactionEmblem(ctx, frameX + 4, height - bottomInset - 4, 6, style);
      drawFactionEmblem(ctx, width - frameX - 4, height - bottomInset - 4, 6, style);

      // Top-left liturgical rubric
      ctx.fillStyle = palette.accent2;
      ctx.font = buildArkFont("LATIN_EDITORIAL", compact ? 11 : 13, 700, true);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(
        `HYMN ${toRomanNumeral((activeNode?.actIndex ?? 0) + 1)}  ·  ${style.actTitle}`,
        tlX + 10,
        tlY + 6
      );
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 500);
      ctx.fillText(
        `CANTICLE ${String(Math.max(1, camera.activeNodeIndex + 1)).padStart(2, "0")}/${String(plan.nodes.length).padStart(2, "0")} · SANCTUARY SCALE x${camera.zoom.toFixed(2)}`,
        tlX + 10,
        tlY + 23
      );

      // Top-right SMPTE + 12-tick celestial aureole progress dial
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("MONO_DATA", compact ? 10 : 12, 700);
      ctx.textAlign = "right";
      ctx.fillText(smpte, trX - (compact ? 6 : 38), trY + 6);
      ctx.fillStyle = palette.accent;
      ctx.font = buildArkFont("LATIN_EDITORIAL", 11, 700, true);
      ctx.fillText(`[${sectionLabel}]`, trX - (compact ? 6 : 38), trY + 22);

      if (!compact) {
        const dialX = trX - 16;
        const dialY = trY + 18;
        const prog = clamp(musicTime / Math.max(1, plan.duration), 0, 1);
        ctx.strokeStyle = hexToRgba(palette.muted, 0.35);
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(dialX, dialY, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        for (let t = 0; t < 12; t += 1) {
          const a = (t / 12) * Math.PI * 2;
          ctx.moveTo(dialX + Math.cos(a) * 10.5, dialY + Math.sin(a) * 10.5);
          ctx.lineTo(dialX + Math.cos(a) * 13, dialY + Math.sin(a) * 13);
        }
        ctx.stroke();
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(dialX, dialY, 13, -Math.PI * 0.5, -Math.PI * 0.5 + prog * Math.PI * 2);
        ctx.stroke();
      }

      // Bottom song archive
      ctx.textAlign = "left";
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("CJK_SERIF", compact ? 11 : 13, 600);
      ctx.fillText(songLabel, blX + 10, blY, Math.max(160, width * 0.48));
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 500);
      ctx.fillText(`LATERANO ILLUMINATED FOLIO · ${modeTag}`, blX + 10, blY + 17);
      break;
    }

    // 5. APOLLO ORBITAL: Top azimuth arc scale, punch-card progress strip, compact orbit track
    case "apollo-orbital": {
      drawCornerBrackets(
        ctx,
        marginX,
        topInset,
        width - marginX * 2,
        safeH,
        compact ? 12 : 18,
        hexToRgba(palette.accent, 0.5),
        1.1
      );

      // Top-center curved azimuth degree scale
      if (!compact && detail >= 0.5) {
        const az = Math.round((((camera.x * 0.04) % 360) + 360) % 360);
        ctx.strokeStyle = hexToRgba(palette.muted, 0.38);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let t = -8; t <= 8; t += 1) {
          const tx = width * 0.5 + t * 14;
          const th = t % 4 === 0 ? 9 : 4;
          ctx.moveTo(tx, topInset);
          ctx.lineTo(tx, topInset + th);
        }
        ctx.stroke();
        ctx.fillStyle = palette.accent;
        ctx.font = buildArkFont("MONO_DATA", 9, 700);
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(`AZM ${String(az).padStart(3, "0")}°`, width * 0.5, topInset + 12);
      }

      // Top-left mission readout
      ctx.fillStyle = palette.accent;
      ctx.fillRect(tlX, tlY, 4, 34);
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("LATIN_WIDE", compact ? 10 : 12, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`${style.code} // ${style.tag}`, tlX + 12, tlY);
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", compact ? 9 : 10.5, 500);
      ctx.fillText(
        `APO ${Math.round(6200 + Math.abs(camera.y * 0.2))}M  ·  MAG x${camera.zoom.toFixed(2)}  ·  ${isPlaying ? "ORBIT" : "HOLD"}`,
        tlX + 12,
        tlY + 17
      );

      // Top-right SMPTE + compact frequency punch strip
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("MONO_DATA", compact ? 11 : 13, 700);
      ctx.textAlign = "right";
      ctx.fillText(smpte, trX, trY);
      ctx.fillStyle = palette.accent2;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 700);
      ctx.fillText(`[${sectionLabel}] // TELEMETRY`, trX, trY + 17);

      // Bottom-left punch-card progress dots + song title
      const prog = clamp(musicTime / Math.max(1, plan.duration), 0, 1);
      for (let p = 0; p < 16; p += 1) {
        const lit = p / 16 <= prog;
        ctx.fillStyle = lit ? palette.accent : hexToRgba(palette.muted, 0.28);
        ctx.fillRect(blX + p * 10, blY - 10, 6, 4);
      }
      ctx.fillStyle = hexToRgba(palette.ink, 0.88);
      ctx.font = buildArkFont("CJK_SANS", compact ? 11 : 13, 700);
      ctx.textAlign = "left";
      ctx.fillText(songLabel, blX, blY, Math.max(160, width * 0.42));
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 500);
      ctx.fillText(
        `ORBIT ${String(Math.max(1, camera.activeNodeIndex + 1)).padStart(2, "0")}/${String(plan.nodes.length).padStart(2, "0")} · ${modeTag}`,
        blX,
        blY + 17
      );

      if (detail >= 0.45) {
        drawApolloPolarDial(
          ctx,
          width,
          height,
          marginX,
          topInset,
          bottomInset,
          trY,
          compact,
          palette,
          style,
          plan,
          camera
        );
      }
      break;
    }

    // 6. AEGIR ABYSSAL: Open bathymetric top/bottom hairlines, left depth gauge, curved sonar sweep, bioluminescent isobath bar
    case "aegir-abyssal": {
      ctx.strokeStyle = hexToRgba(palette.accent, 0.36);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(marginX, topInset);
      ctx.lineTo(width - marginX, topInset);
      ctx.moveTo(marginX, height - bottomInset);
      ctx.lineTo(width - marginX, height - bottomInset);
      ctx.stroke();
      drawCornerBrackets(
        ctx,
        marginX,
        topInset,
        width - marginX * 2,
        safeH,
        compact ? 12 : 18,
        hexToRgba(palette.accent, 0.52),
        1
      );

      // Left vertical depth gauge
      if (!compact) {
        const gx = marginX + 8;
        ctx.strokeStyle = hexToRgba(palette.accent, 0.45);
        ctx.beginPath();
        for (let k = 0; k <= 10; k += 1) {
          const ky = topInset + 56 + k * ((safeH - 112) / 10);
          ctx.moveTo(gx, ky);
          ctx.lineTo(gx + (k % 2 === 0 ? 10 : 5), ky);
        }
        ctx.stroke();
      }

      const depthM = Math.round(3800 + Math.abs(camera.x * 0.08 + camera.y * 0.15));
      ctx.fillStyle = palette.accent;
      ctx.fillRect(tlX + 10, tlY, 5, 36);
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("LATIN_WIDE", compact ? 10 : 12, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`${style.code} // DEPTH -${depthM}M`, tlX + 22, tlY);
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 10, 500);
      ctx.fillText(
        `PRESSURE ${(depthM * 0.01).toFixed(1)} MPa  ·  MAG x${camera.zoom.toFixed(2)}`,
        tlX + 22,
        tlY + 17
      );

      // Top-right SMPTE & sonar ping indicator
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("MONO_DATA", compact ? 11 : 13, 700);
      ctx.textAlign = "right";
      ctx.fillText(smpte, trX, trY);
      ctx.fillStyle = palette.accent2;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 700);
      ctx.fillText(`[${sectionLabel}] // SONAR ACTIVE`, trX, trY + 17);

      // Bottom-left bathymetry bar
      ctx.fillStyle = hexToRgba(palette.ink, 0.88);
      ctx.font = buildArkFont("CJK_SERIF", compact ? 11 : 13, 600);
      ctx.textAlign = "left";
      ctx.fillText(songLabel, blX + 10, blY, Math.max(160, width * 0.42));
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 500);
      ctx.fillText(
        `ISOBATH ${String(Math.max(1, camera.activeNodeIndex + 1)).padStart(2, "0")}/${String(plan.nodes.length).padStart(2, "0")} · ${modeTag}`,
        blX + 10,
        blY + 17
      );

      if (detail >= 0.45) {
        drawAegirBathymetricGauge(
          ctx,
          width,
          height,
          marginX,
          topInset,
          bottomInset,
          trY,
          compact,
          palette,
          style,
          plan,
          camera
        );
      }
      break;
    }

    // 7. ENDFIELD INDUSTRIAL: Sculpted crystalline bevel rails, [SEC-XX] tag, kinetic energy meter (zero closed box)
    case "endfield-industrial": {
      const railSpan = compact ? 52 : 96;
      // Tapered chamfered industrial header bars instead of full rectangular frame
      ctx.fillStyle = hexToRgba(palette.accent, 0.86);
      ctx.beginPath();
      ctx.moveTo(marginX, topInset);
      ctx.lineTo(marginX + railSpan, topInset);
      ctx.lineTo(marginX + railSpan - 8, topInset + 3.5);
      ctx.lineTo(marginX, topInset + 3.5);
      ctx.closePath();
      ctx.fill();

      drawShatteredPrismShards(
        ctx,
        width * 0.5,
        height * 0.5,
        width * 0.44,
        safeH * 0.44,
        palette.accent,
        palette.accent2,
        musicTime,
        audio.beatPulse,
        7,
        43,
        0.34
      );

      // Tapered crystalline accent spear on top-left
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.moveTo(tlX, tlY);
      ctx.lineTo(tlX + 6, tlY + 4);
      ctx.lineTo(tlX + 6, tlY + (compact ? 26 : 38));
      ctx.lineTo(tlX, tlY + (compact ? 30 : 42));
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("LATIN_TECH", compact ? 11 : 13, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(
        `[SEC-${String((activeNode?.actIndex ?? 0) + 1).padStart(2, "0")}] ${style.tag}`,
        tlX + 16,
        tlY
      );
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", compact ? 9 : 10.5, 500);
      ctx.fillText(
        `AIC.BUS // MAG x${camera.zoom.toFixed(2)} // VEL ${String(Math.round(Math.hypot(camera.vx, camera.vy))).padStart(4, "0")}`,
        tlX + 16,
        tlY + 18
      );

      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("MONO_DATA", compact ? 11 : 14, 700);
      ctx.textAlign = "right";
      ctx.fillText(smpte, trX, trY);
      ctx.fillStyle = palette.accent;
      ctx.font = buildArkFont("MONO_DATA", compact ? 9 : 11, 700);
      ctx.fillText(
        `[${sectionLabel}]  ${resolveCleanNodeDescriptor(activeNode?.prototype, style.codePrefix)}`,
        trX,
        trY + 18
      );

      if (!compact && detail >= 0.5) {
        const specW = 144;
        const specH = 14;
        const specX = trX - specW;
        const specY = trY + 35;
        const barSlot = specW / 12;
        for (let i = 0; i < 12; i += 1) {
          const v = audio.bars32[i * 2] ?? 0.1;
          const bh = Math.max(3, v * specH);
          ctx.fillStyle = i >= 9 ? palette.danger : i >= 5 ? palette.accent : palette.accent2;
          ctx.fillRect(specX + i * barSlot, specY + specH - bh, barSlot - 2, bh);
        }
      }

      ctx.fillStyle = hexToRgba(palette.ink, 0.88);
      ctx.font = buildArkFont("CJK_SANS", compact ? 11 : 13, 700);
      ctx.textAlign = "left";
      ctx.fillText(songLabel, blX, blY, Math.max(160, width * 0.42));
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 10, 500);
      ctx.fillText(
        `NODES ${String(Math.max(0, camera.activeNodeIndex + 1)).padStart(2, "0")}/${String(plan.nodes.length).padStart(2, "0")}  ·  ${modeTag}`,
        blX,
        blY + 17
      );

      if (detail >= 0.45) {
        drawTrajectoryMinimap(
          ctx,
          width,
          height,
          marginX,
          topInset,
          bottomInset,
          trY,
          compact,
          !compact && detail >= 0.5,
          palette,
          style,
          plan,
          camera
        );
      }
      break;
    }

    // 8. KJERAG GLACIER: Alpine woodcut double border, Karlan crest, left elevation scale
    case "kjerag-glacier": {
      // Open alpine horizon hairlines + delicate corner brackets (no closed outer box)
      ctx.strokeStyle = hexToRgba(palette.ink, 0.28);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(marginX, topInset);
      ctx.lineTo(width - marginX, topInset);
      ctx.moveTo(marginX, height - bottomInset);
      ctx.lineTo(width - marginX, height - bottomInset);
      ctx.stroke();
      drawCornerBrackets(
        ctx,
        marginX,
        topInset,
        width - marginX * 2,
        safeH,
        compact ? 11 : 17,
        hexToRgba(palette.ink, 0.42),
        0.95
      );

      if (!compact) {
        const gx = marginX + 8;
        ctx.strokeStyle = hexToRgba(palette.accent, 0.45);
        ctx.beginPath();
        for (let k = 0; k <= 8; k += 1) {
          const ky = topInset + 56 + k * ((safeH - 112) / 8);
          ctx.moveTo(gx, ky);
          ctx.lineTo(gx + (k % 2 === 0 ? 8 : 4), ky);
        }
        ctx.stroke();
      }

      drawFactionEmblem(ctx, tlX + 12, tlY + 14, 6.5, style);
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont(style.fontPrimaryLatin, compact ? 11 : 13, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`${style.code} // ${style.tag}`, tlX + 26, tlY + 3);
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 500);
      ctx.fillText(
        `ALT +${Math.round(4200 + Math.abs(camera.y * 0.14))}M  ·  MAG x${camera.zoom.toFixed(2)}`,
        tlX + 26,
        tlY + 20
      );

      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("MONO_DATA", compact ? 10 : 12, 700);
      ctx.textAlign = "right";
      ctx.fillText(smpte, trX - 8, trY + 3);
      ctx.fillStyle = palette.accent;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 700);
      ctx.fillText(`[${sectionLabel}] // SUMMIT`, trX - 8, trY + 20);

      ctx.textAlign = "left";
      ctx.fillStyle = hexToRgba(palette.ink, 0.88);
      ctx.font = buildArkFont(style.fontPrimaryCjk, compact ? 11 : 13, 600);
      ctx.fillText(songLabel, blX + 10, blY, Math.max(160, width * 0.48));
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 500);
      ctx.fillText(
        `WOODCUT ${String(Math.max(1, camera.activeNodeIndex + 1)).padStart(2, "0")}/${String(plan.nodes.length).padStart(2, "0")} · ${modeTag}`,
        blX + 10,
        blY + 17
      );
      break;
    }

    // 9. VICTORIA BRASS: Clean Royal Opera playbill typography + delicate top escapement hairline (sculpted corners handled by outer ornament layer)
    case "victoria-brass": {
      if (!compact && detail >= 0.5) {
        const midX = width * 0.5;
        ctx.strokeStyle = hexToRgba(palette.accent, 0.34);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        for (let t = -5; t <= 5; t += 1) {
          const tx = midX + t * 14;
          ctx.moveTo(tx, topInset);
          ctx.lineTo(tx, topInset + (t % 5 === 0 ? 7 : 3.5));
        }
        ctx.stroke();
      }

      drawFactionEmblem(ctx, tlX + 12, tlY + 14, 6.2, style);
      ctx.fillStyle = palette.accent;
      ctx.font = buildArkFont(style.fontPrimaryLatin, compact ? 11 : 13, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(
        `ACTUS ${toRomanNumeral((activeNode?.actIndex ?? 0) + 1)}  ·  ${style.actTitle}`,
        tlX + 26,
        tlY + 3
      );
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 500);
      ctx.fillText(
        `${style.code} // CHRONO x${camera.zoom.toFixed(2)} // ${isPlaying ? "OPERA" : "PAUSE"}`,
        tlX + 26,
        tlY + 20
      );

      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("MONO_DATA", compact ? 10 : 12, 700);
      ctx.textAlign = "right";
      ctx.fillText(smpte, trX - 10, trY + 3);
      ctx.fillStyle = palette.accent2;
      ctx.font = buildArkFont("LATIN_EDITORIAL", 10.5, 600, true);
      ctx.fillText(`[${sectionLabel}] · ROYAL STAGE`, trX - 10, trY + 20);

      ctx.textAlign = "left";
      ctx.fillStyle = hexToRgba(palette.ink, 0.88);
      ctx.font = buildArkFont(style.fontPrimaryCjk, compact ? 11 : 13, 600);
      ctx.fillText(songLabel, blX + 10, blY, Math.max(160, width * 0.48));
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 500);
      ctx.fillText(`BRASS OPERA · ${modeTag}`, blX + 10, blY + 17);
      break;
    }

    // 10. SAMI AURORA: Frameless boreal woodcut corner ticks + aurora spectrum bars
    case "sami-aurora": {
      drawCornerBrackets(
        ctx,
        marginX,
        topInset,
        width - marginX * 2,
        safeH,
        compact ? 10 : 16,
        hexToRgba(palette.accent, 0.48),
        1
      );
      drawFactionEmblem(ctx, tlX + 10, tlY + 14, 6, style);
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("LATIN_WIDE", compact ? 10 : 12, 600);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`${style.code} // ${style.tag}`, tlX + 24, tlY + 3);
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 500);
      ctx.fillText(
        `BOREAL ${String(Math.max(1, camera.activeNodeIndex + 1)).padStart(2, "0")}/${String(plan.nodes.length).padStart(2, "0")} · MAG x${camera.zoom.toFixed(2)}`,
        tlX + 24,
        tlY + 20
      );

      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("MONO_DATA", compact ? 10 : 12, 700);
      ctx.textAlign = "right";
      ctx.fillText(smpte, trX - 8, trY + 3);
      ctx.fillStyle = palette.accent2;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 700);
      ctx.fillText(`[${sectionLabel}] // AURORA`, trX - 8, trY + 20);

      if (!compact && detail >= 0.5) {
        for (let i = 0; i < 8; i += 1) {
          const v = audio.bars32[i * 3] ?? 0.12;
          const bh = Math.max(3, v * 14);
          ctx.fillStyle = i % 2 === 0 ? palette.accent : palette.accent2;
          ctx.fillRect(trX - 96 + i * 11, trY + 38 + (14 - bh), 6, bh);
        }
      }

      ctx.textAlign = "left";
      ctx.fillStyle = hexToRgba(palette.ink, 0.88);
      ctx.font = buildArkFont(style.fontPrimaryCjk, compact ? 11 : 13, 600);
      ctx.fillText(songLabel, blX + 8, blY, Math.max(160, width * 0.48));
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 500);
      ctx.fillText(`SAMI WOODCUT · ${modeTag}`, blX + 8, blY + 17);
      break;
    }

    // 11. KAZIMIERZ ARENA: High-energy broadcast chevrons, neon crowd meter, compact minimap
    case "kazimierz-arena": {
      drawCornerBrackets(
        ctx,
        marginX,
        topInset,
        width - marginX * 2,
        safeH,
        compact ? 14 : 20,
        hexToRgba(palette.accent, 0.65),
        1.4
      );
      ctx.fillStyle = palette.accent2;
      ctx.fillRect(tlX, tlY, 6, compact ? 26 : 38);
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("LATIN_TECH", compact ? 11 : 13, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`${style.code} // ${style.tag}`, tlX + 14, tlY);
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 500);
      ctx.fillText(
        `MAJOR ARENA // MAG x${camera.zoom.toFixed(2)} // ${isPlaying ? "LIVE" : "HOLD"}`,
        tlX + 14,
        tlY + 18
      );

      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("MONO_DATA", compact ? 11 : 13, 700);
      ctx.textAlign = "right";
      ctx.fillText(smpte, trX, trY);
      ctx.fillStyle = palette.accent;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 700);
      ctx.fillText(
        `[${sectionLabel}]  ${resolveCleanNodeDescriptor(activeNode?.prototype, style.codePrefix)}`,
        trX,
        trY + 18
      );

      if (!compact && detail >= 0.5) {
        const specW = 132;
        const specH = 14;
        const specX = trX - specW;
        const specY = trY + 35;
        const barSlot = specW / 12;
        for (let i = 0; i < 12; i += 1) {
          const v = audio.bars32[i * 2] ?? 0.1;
          const bh = Math.max(3, v * specH);
          ctx.fillStyle = i >= 8 ? palette.accent2 : palette.accent;
          ctx.fillRect(specX + i * barSlot, specY + specH - bh, barSlot - 2, bh);
        }
      }

      ctx.fillStyle = hexToRgba(palette.ink, 0.88);
      ctx.font = buildArkFont("CJK_SANS", compact ? 11 : 13, 700);
      ctx.textAlign = "left";
      ctx.fillText(songLabel, blX, blY, Math.max(160, width * 0.42));
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 500);
      ctx.fillText(
        `ROUND ${String(Math.max(1, camera.activeNodeIndex + 1)).padStart(2, "0")}/${String(plan.nodes.length).padStart(2, "0")} · ${modeTag}`,
        blX,
        blY + 17
      );

      if (detail >= 0.45) {
        drawTrajectoryMinimap(
          ctx,
          width,
          height,
          marginX,
          topInset,
          bottomInset,
          trY,
          compact,
          !compact && detail >= 0.5,
          palette,
          style,
          plan,
          camera
        );
      }
      break;
    }

    // 12. PRTS TACTICAL VIEWFINDER: Original Rhodes Island corner brackets, telemetry, 16-bar EQ, minimap
    case "prts-tactical":
    default: {
      drawCornerBrackets(
        ctx,
        marginX,
        topInset,
        width - marginX * 2,
        safeH,
        compact ? 14 : 22,
        hexToRgba(palette.ink, 0.45),
        1.25
      );
      if (!compact && detail >= 0.6) {
        drawRegistrationCross(
          ctx,
          width * 0.5,
          height * 0.5,
          16,
          8,
          hexToRgba(palette.muted, 0.2),
          1
        );
      }

      ctx.fillStyle = palette.accent;
      ctx.fillRect(tlX, tlY, 6, compact ? 26 : 42);
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("MONO_DATA", compact ? 10 : 12, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`${style.code} // ${style.tag}`, tlX + 12, tlY);

      const deg = ((camera.rotation * 180) / Math.PI).toFixed(1);
      const vel = Math.round(Math.hypot(camera.vx, camera.vy));
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", compact ? 9 : 11, 500);
      ctx.fillText(
        `CAM (${camera.x >= 0 ? "+" : ""}${Math.round(camera.x)}, ${camera.y >= 0 ? "+" : ""}${Math.round(camera.y)})  MAG x${camera.zoom.toFixed(2)}  ROT ${deg}°`,
        tlX + 12,
        tlY + (compact ? 15 : 18)
      );
      if (!compact) {
        ctx.fillText(
          `RIG ${camera.activeTransition}  VEL ${String(vel).padStart(4, "0")}u/s  STATUS ${isPlaying ? "LIVE" : "HOLD"}`,
          tlX + 12,
          tlY + 34
        );
      }

      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("MONO_DATA", compact ? 11 : 14, 700);
      ctx.textAlign = "right";
      ctx.fillText(smpte, trX, trY);
      ctx.fillStyle = palette.accent;
      ctx.font = buildArkFont("MONO_DATA", compact ? 9 : 11, 700);
      ctx.fillText(
        `[${sectionLabel}]  ${resolveCleanNodeDescriptor(activeNode?.prototype, style.codePrefix)}`,
        trX,
        trY + (compact ? 15 : 19)
      );

      if (!compact && detail >= 0.5) {
        const specW = 144;
        const specH = 16;
        const specX = trX - specW;
        const specY = trY + 36;
        const barSlot = specW / 16;
        for (let i = 0; i < 16; i += 1) {
          const v = audio.bars32[i * 2] ?? 0.08;
          const bh = Math.max(2, v * specH);
          ctx.fillStyle = i >= 12 ? palette.danger : i >= 8 ? palette.accent : palette.accent2;
          ctx.fillRect(specX + i * barSlot, specY + specH - bh, Math.max(2, barSlot - 2), bh);
        }
      }

      ctx.fillStyle = hexToRgba(palette.ink, 0.86);
      ctx.font = buildArkFont("CJK_SANS", compact ? 11 : 13, 700);
      ctx.textAlign = "left";
      ctx.fillText(songLabel, blX, blY, Math.max(160, width * 0.42));
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 10, 500);
      ctx.fillText(
        `NODES ${String(Math.max(0, camera.activeNodeIndex + 1)).padStart(2, "0")}/${String(plan.nodes.length).padStart(2, "0")}  ·  ${modeTag}`,
        blX,
        blY + 17
      );

      if (detail >= 0.45) {
        drawTrajectoryMinimap(
          ctx,
          width,
          height,
          marginX,
          topInset,
          bottomInset,
          trY,
          compact,
          !compact && detail >= 0.5,
          palette,
          style,
          plan,
          camera
        );
      }
      break;
    }
  }

  // Side-margin ruler ticks, beat-sync corner registration brackets, V10 corner craft, act-chapter pips, & bottom ticker
  const beatPulse = clamp(audio.beatPulse, 0, 1);

  if (!compact && detail >= 0.45) {
    drawStyleOuterCornerCraftCached(
      ctx,
      width,
      height,
      marginX,
      topInset,
      bottomInset,
      palette,
      style,
      musicTime,
      beatPulse
    );
    // Side-margin ruler ticks (for styles without dedicated side sprocket/gauge)
    if (
      hudFrameKind !== "siracusa-noir" &&
      hudFrameKind !== "kjerag-glacier" &&
      hudFrameKind !== "aegir-abyssal"
    ) {
      const tickSpan = Math.max(40, safeH - 120);
      const tickStartY = topInset + 60;
      ctx.strokeStyle = hexToRgba(palette.muted, 0.34);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (let t = 0; t <= 8; t += 1) {
        const ty = tickStartY + (t / 8) * tickSpan;
        const len = t % 2 === 0 ? 7 : 3.5;
        ctx.moveTo(marginX, ty);
        ctx.lineTo(marginX + len, ty);
        if (hudFrameKind !== "yan-cartography") {
          ctx.moveTo(width - marginX, ty);
          ctx.lineTo(width - marginX - len, ty);
        }
      }
      ctx.stroke();
    }

    // V14 Style-adaptive sculpted organic corner flourishes (replacing boxy L-brackets)
    if (hudFrameKind !== "siracusa-noir" && detail >= 0.4) {
      const expand = beatPulse * 4.5;
      const cornerVariant: SculptedCornerVariant =
        hudFrameKind === "laterano-liturgical" || hudFrameKind === "victoria-brass"
          ? "gothic-scroll"
          : hudFrameKind === "apollo-orbital" ||
              hudFrameKind === "aegir-abyssal" ||
              hudFrameKind === "sami-aurora"
            ? "celestial-arc"
            : hudFrameKind === "yan-cartography" ||
                hudFrameKind === "babel-folio" ||
                hudFrameKind === "kjerag-glacier"
              ? "calligraphy-wave"
              : "crystalline-facet";
      const fx = marginX - expand;
      const fy = topInset - expand;
      const fw = width - fx * 2;
      const fh = safeH + expand * 2;
      const cornerSize = 26 + beatPulse * 5;
      const cornerAlpha = 0.38 + beatPulse * 0.42;
      drawSculptedCornerFlourish(
        ctx,
        fx,
        fy,
        cornerSize,
        1,
        1,
        cornerVariant,
        palette.accent,
        palette.accent2,
        musicTime,
        cornerAlpha
      );
      drawSculptedCornerFlourish(
        ctx,
        fx,
        fy + fh,
        cornerSize,
        1,
        -1,
        cornerVariant,
        palette.accent,
        palette.accent2,
        musicTime,
        cornerAlpha
      );
      drawSculptedCornerFlourish(
        ctx,
        fx + fw,
        fy + fh,
        cornerSize,
        -1,
        -1,
        cornerVariant,
        palette.accent,
        palette.accent2,
        musicTime,
        cornerAlpha
      );

      // Subtle atmospheric 35mm bokeh motes & ink-wash mist for depth
      if (detail >= 0.5) {
        drawCinematicBokehMotes(
          ctx,
          width,
          height,
          palette.accent2,
          palette.accent,
          musicTime,
          beatPulse,
          12,
          style.id * 17 + 7,
          style.isLight ? 0.34 : 0.44
        );
        if (hudFrameKind === "yan-cartography" || hudFrameKind === "kjerag-glacier") {
          drawInkWashCloudRibbon(
            ctx,
            marginX,
            height - bottomInset - 54,
            width - marginX * 2,
            52,
            palette.accent2,
            palette.accent,
            musicTime,
            style.id + 3,
            0.34
          );
        }
      }
    }

    // V14 Connected luminous diamond/rhombus act-chapter jewels centered above bottom safe inset
    const acts = plan.styleSchedule.acts;
    if (acts.length > 1) {
      const activeActIdx = activeNode?.actIndex ?? 0;
      const pipGap = 15;
      const totalSpan = (acts.length - 1) * pipGap;
      const pipStartX = width * 0.5 - totalSpan * 0.5;
      const pipY = height - bottomInset - 12;

      // Delicate connecting hairline thread
      ctx.strokeStyle = hexToRgba(palette.muted, 0.28);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(pipStartX, pipY);
      ctx.lineTo(pipStartX + totalSpan, pipY);
      ctx.stroke();

      for (let i = 0; i < acts.length; i += 1) {
        const act = acts[i]!;
        const actStyle = resolveArkArtStyle(act.styleId);
        const isCur = i === activeActIdx;
        const px = pipStartX + i * pipGap;
        const r = isCur ? 4.4 + beatPulse * 1.1 : 2.3;
        ctx.fillStyle = isCur
          ? actStyle.accent
          : i < activeActIdx
            ? hexToRgba(palette.ink, 0.56)
            : hexToRgba(palette.muted, 0.35);
        ctx.beginPath();
        ctx.moveTo(px, pipY - r);
        ctx.lineTo(px + r * 1.35, pipY);
        ctx.lineTo(px, pipY + r);
        ctx.lineTo(px - r * 1.35, pipY);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Smoothly animated editorial rail inside bottom letterbox (strictly < width - 260 & clear of Babel TAB I/II/III)
    if (barH >= 18) {
      const bandH = Math.min(15, Math.max(11, barH - 4));
      const railY = height - barH + Math.round((barH - bandH) * 0.5);
      const railCy = railY + bandH * 0.5;
      const startX = hudFrameKind === "babel-folio" ? 224 : 24;
      const maxRight = width - 268;
      const isDarkFolder = hudFrameKind === "babel-folio";
      const railInk = isDarkFolder
        ? "rgba(219, 214, 200, 0.88)"
        : style.isLight
          ? hexToRgba(palette.ink, 0.82)
          : hexToRgba(palette.ink, 0.86);
      const railMuted = isDarkFolder
        ? "rgba(219, 214, 200, 0.78)"
        : style.isLight
          ? hexToRgba(palette.ink, 0.72)
          : hexToRgba(palette.muted, 0.88);
      const railBg = isDarkFolder
        ? "rgba(44, 34, 29, 0.72)"
        : style.isLight
          ? hexToRgba(palette.surface, 0.72)
          : "rgba(0, 0, 0, 0)";

      let cursorX = startX;
      const patternKind = resolvePatternBandKind(hudFrameKind);
      const patternSpan = Math.max(0, maxRight - startX);
      if (patternSpan >= 140) {
        drawTraditionalPatternBand(
          ctx,
          startX,
          height - barH + 1,
          Math.min(540, patternSpan),
          4,
          patternKind,
          isDarkFolder
            ? "rgba(219, 214, 200, 0.36)"
            : style.isLight
              ? hexToRgba(palette.muted, 0.42)
              : hexToRgba(palette.muted, 0.36),
          hexToRgba(palette.accent, 0.7),
          musicTime
        );
      }

      if (maxRight - cursorX >= 244) {
        const matrixSize = Math.min(13, Math.max(9, bandH - 1));
        drawDataMatrix2D(
          ctx,
          cursorX,
          Math.round(railCy - matrixSize * 0.5),
          matrixSize,
          (activeNode?.seed ?? 17) + style.id * 31,
          railInk,
          palette.accent,
          Math.floor(musicTime * 4)
        );
        cursorX += matrixSize + 8;

        drawLiveStatusBeacon(
          ctx,
          cursorX + 4,
          railCy,
          isPlaying ? "LIVE" : "HOLD",
          palette.accent,
          railInk,
          musicTime,
          beatPulse
        );
        cursorX += 56;

        ctx.fillStyle = railMuted;
        ctx.font = buildArkFont("MONO_DATA", 8.5, 600);
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        const fpsLabel = `${Math.round(clamp(options?.measuredFps ?? 60, 1, 240))}FPS`;
        ctx.fillText(`${fpsLabel} ${formatSmpte24FpsTimecode(musicTime)}`, cursorX, railCy + 0.5);
        cursorX += 92;

        drawMicroEqualizer(
          ctx,
          cursorX,
          railY + 1,
          56,
          Math.max(8, bandH - 2),
          toHudEqBars(audio.bars32),
          palette.accent,
          palette.accent2,
          palette.muted,
          14
        );
        cursorX += 66;
      }

      const tickerW = Math.min(440, Math.max(0, maxRight - cursorX));
      if (tickerW >= 120) {
        const tickerText = `${style.code} // ${style.tag} // ${songLabel} // ${modeBadgeShort} // `;
        drawScrollingTickerBand(
          ctx,
          cursorX,
          railY,
          tickerW,
          bandH,
          tickerText,
          railMuted,
          railBg,
          musicTime,
          36,
          9
        );
      }
    }
  }

  // Post-cut 1.6s Act Slate banner strictly inside safe area
  const slate = options?.actSlate;
  if (slate && slate.alpha > 0.02 && !compact) {
    drawStyledActSlate(ctx, width, height, marginX, topInset, bottomInset, slate, musicTime);
  }

  ctx.restore();
}

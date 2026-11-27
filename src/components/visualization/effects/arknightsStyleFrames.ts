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
  drawChamferRect,
  drawCornerBrackets,
  drawOriginiumRhombus,
  drawRegistrationCross,
} from "./arknightsGraphics";
import type { ArkWorldPlan } from "./arknightsPlanner";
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

export function drawCinemaLetterbox(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: ArkPalette,
  letterboxAmount: number
): number {
  const barH = computeLetterboxBarHeight(width, height, letterboxAmount);
  if (barH <= 0) return 0;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.fillStyle = palette.isLight ? "#181715" : "#060709";
  ctx.fillRect(0, 0, width, barH);
  ctx.fillRect(0, height - barH, width, barH);

  // Subtle 1px cinema gate inner trim
  ctx.fillStyle = hexToRgba(palette.accent, palette.isLight ? 0.42 : 0.28);
  ctx.fillRect(0, barH, width, 1);
  ctx.fillRect(0, height - barH - 1, width, 1);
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
      drawOriginiumRhombus(ctx, mx, my, 4.5, {
        fill: palette.accent,
        stroke: palette.ink,
        lineWidth: 1,
      });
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
// 8 Style-Specific Act Slate Chapter Plates
// ---------------------------------------------------------------------------

function drawStyledActSlate(
  ctx: CanvasRenderingContext2D,
  width: number,
  topInset: number,
  slate: ArkActSlateInfo
): void {
  const s = slate.style;
  ctx.save();
  ctx.globalAlpha = clamp(slate.alpha, 0, 1);
  const slateW = Math.min(430, width * 0.46);
  const slateH = 52;
  const slideOffset = (1 - slate.alpha) * 18;
  const sx = (width - slateW) * 0.5;
  const sy = topInset + 10 - slideOffset;
  const actTag = `ACT ${String(slate.actNumber).padStart(2, "0")}/${String(slate.totalActs).padStart(2, "0")}`;

  switch (s.frameKind) {
    case "siracusa-noir": {
      // Minimal cinema intertitle bar with crimson center hairline
      ctx.fillStyle = hexToRgba(s.bg, 0.88);
      ctx.fillRect(sx, sy, slateW, slateH);
      ctx.fillStyle = s.accent;
      ctx.fillRect(sx, sy, slateW, 2);
      ctx.fillStyle = s.muted;
      ctx.font = buildArkFont("LATIN_EDITORIAL", 11, 600, true);
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(
        `ATTO ${toRomanNumeral(slate.actNumber)}  ·  ${s.actSubtitle}`,
        width * 0.5,
        sy + 8
      );
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("LATIN_EDITORIAL", 20, 700, true);
      ctx.fillText(s.actTitle, width * 0.5, sy + 24, slateW - 24);
      break;
    }
    case "babel-folio": {
      // Tilted 2° archival classification stamp slip
      ctx.translate(width * 0.5, sy + slateH * 0.5);
      ctx.rotate(-0.032);
      ctx.fillStyle = hexToRgba(s.surface, 0.94);
      ctx.fillRect(-slateW * 0.5, -slateH * 0.5, slateW, slateH);
      ctx.strokeStyle = s.accent;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-slateW * 0.5, -slateH * 0.5, slateW, slateH);
      ctx.fillStyle = s.accent;
      ctx.font = buildArkFont("MONO_DATA", 10, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`CLASSIFIED // ${actTag} · ${s.code}`, -slateW * 0.5 + 16, -slateH * 0.5 + 8);
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("CJK_SERIF", 18, 900);
      ctx.fillText(
        `${s.actTitle} · ${s.name}`,
        -slateW * 0.5 + 16,
        -slateH * 0.5 + 24,
        slateW - 32
      );
      break;
    }
    case "yan-cartography": {
      // Vermilion double-ruled traditional scroll plaque + seal stamp
      ctx.fillStyle = hexToRgba(s.surface, 0.92);
      ctx.fillRect(sx, sy, slateW, slateH);
      ctx.strokeStyle = s.accent;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(sx, sy, slateW, slateH);
      ctx.strokeStyle = hexToRgba(s.accent2, 0.55);
      ctx.lineWidth = 0.8;
      ctx.strokeRect(sx + 4, sy + 4, slateW - 8, slateH - 8);
      // Cinnabar seal box
      ctx.fillStyle = s.accent;
      ctx.fillRect(sx + 12, sy + 10, 32, 32);
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("CJK_SERIF", 12, 900);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(s.sealGlyph, sx + 28, sy + 26);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = s.accent2;
      ctx.font = buildArkFont("MONO_DATA", 10, 600);
      ctx.fillText(`${actTag} // ${s.actSubtitle}`, sx + 56, sy + 9);
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("CJK_SERIF", 18, 900);
      ctx.fillText(s.name, sx + 56, sy + 24, slateW - 72);
      break;
    }
    case "laterano-liturgical": {
      // Gilded vellum liturgical title plate with diamond finial
      ctx.fillStyle = hexToRgba(s.surface, 0.95);
      ctx.fillRect(sx, sy, slateW, slateH);
      ctx.strokeStyle = s.accent;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(sx, sy, slateW, slateH);
      drawOriginiumRhombus(ctx, sx + 22, sy + slateH * 0.5, 9, {
        fill: s.accent,
        stroke: s.ink,
        lineWidth: 1,
      });
      ctx.fillStyle = s.accent2;
      ctx.font = buildArkFont("LATIN_EDITORIAL", 11, 700, true);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`CANTICLE ${toRomanNumeral(slate.actNumber)} · ${actTag}`, sx + 42, sy + 9);
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("LATIN_EDITORIAL", 19, 700, false);
      ctx.fillText(`${s.actTitle} · ${s.actSubtitle}`, sx + 42, sy + 24, slateW - 58);
      break;
    }
    case "apollo-orbital": {
      // NASA mission patch circular badge + wide Syne banner
      ctx.fillStyle = hexToRgba(s.surface, 0.9);
      ctx.fillRect(sx, sy, slateW, slateH);
      ctx.strokeStyle = hexToRgba(s.accent, 0.65);
      ctx.lineWidth = 1.2;
      ctx.strokeRect(sx, sy, slateW, slateH);
      ctx.beginPath();
      ctx.arc(sx + 26, sy + slateH * 0.5, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = s.accent;
      ctx.font = buildArkFont("MONO_DATA", 10, 700);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(slate.actNumber).padStart(2, "0"), sx + 26, sy + slateH * 0.5);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`ORBIT MISSION ${actTag} // ${s.code}`, sx + 50, sy + 9);
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("LATIN_WIDE", 16, 800);
      ctx.fillText(`${s.actTitle} · ${s.actSubtitle}`, sx + 50, sy + 24, slateW - 64);
      break;
    }
    case "aegir-abyssal": {
      // Bathymetric brass/cyan sonar placard
      drawChamferRect(ctx, sx, sy, slateW, slateH, {
        chamfers: [0, 14, 0, 14],
        fill: hexToRgba(s.surface, 0.9),
        stroke: s.accent,
        lineWidth: 1.2,
        accentTab: s.accent2,
      });
      ctx.fillStyle = s.accent;
      ctx.font = buildArkFont("MONO_DATA", 10, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`SONAR ${actTag} // DEPTH -${3200 + slate.actNumber * 420}M`, sx + 20, sy + 9);
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("LATIN_WIDE", 16, 700);
      ctx.fillText(`${s.actTitle} · ${s.actSubtitle}`, sx + 20, sy + 24, slateW - 36);
      break;
    }
    case "endfield-industrial": {
      // Black & volt-yellow industrial hazard banner
      ctx.fillStyle = hexToRgba(s.bg, 0.94);
      ctx.fillRect(sx, sy, slateW, slateH);
      ctx.fillStyle = s.accent;
      ctx.fillRect(sx, sy, 10, slateH);
      ctx.strokeStyle = hexToRgba(s.accent, 0.85);
      ctx.lineWidth = 1.6;
      ctx.strokeRect(sx, sy, slateW, slateH);
      ctx.fillStyle = s.accent;
      ctx.font = buildArkFont("MONO_DATA", 10, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(
        `[SEC-${String(slate.actNumber).padStart(2, "0")}] // ${s.code}`,
        sx + 20,
        sy + 9
      );
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("LATIN_TECH", 18, 700, true);
      ctx.fillText(`${s.actTitle} · ${s.actSubtitle}`, sx + 20, sy + 24, slateW - 36);
      break;
    }
    case "prts-tactical":
    default: {
      drawChamferRect(ctx, sx, sy, slateW, slateH, {
        chamfers: [14, 0, 14, 0],
        fill: hexToRgba(s.surface, 0.9),
        stroke: s.accent,
        lineWidth: 1.4,
        accentTab: s.accent,
      });
      ctx.fillStyle = s.accent;
      ctx.font = buildArkFont("MONO_DATA", 10, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`${actTag} // ${s.code}`, sx + 20, sy + 9);
      ctx.fillStyle = s.ink;
      ctx.font = buildArkFont("LATIN_TECH", 18, 700, s.fontItalicHero);
      ctx.fillText(`${s.actTitle} · ${s.actSubtitle}`, sx + 20, sy + 24, slateW - 36);
      break;
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 8-Medium Safe-Area Outer Frame & HUD Renderer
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
  const topInset = Math.max(compact ? 64 : 84, barH + (compact ? 10 : 16));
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

  switch (style.frameKind) {
    // 1. SIRACUSA NEO-NOIR: 35mm Film Sprockets, Frame Counter 24A, Opera Slate (ZERO minimap/terminal UI)
    case "siracusa-noir": {
      const sprocketX = marginX;
      ctx.fillStyle = hexToRgba(palette.ink, 0.16);
      for (let sy = topInset + 8; sy < height - bottomInset - 14; sy += 26) {
        ctx.fillRect(sprocketX, sy, 6, 11);
        ctx.fillRect(width - sprocketX - 6, sy, 6, 11);
      }
      ctx.strokeStyle = hexToRgba(palette.ink, 0.22);
      ctx.lineWidth = 0.65;
      ctx.strokeRect(marginX + 12, topInset, width - (marginX + 12) * 2, safeH);

      // Top-left opera act & crimson divider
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

    // 3. YAN CARTOGRAPHY: Double celadon/cinnabar rules, right ancient fishtail gutter, solar-term tag & seal
    case "yan-cartography": {
      ctx.strokeStyle = hexToRgba(palette.accent2, 0.42);
      ctx.lineWidth = 1.1;
      ctx.strokeRect(marginX, topInset, width - marginX * 2, safeH);
      ctx.strokeStyle = hexToRgba(palette.accent, 0.28);
      ctx.lineWidth = 0.65;
      ctx.strokeRect(marginX + 5, topInset + 5, width - (marginX + 5) * 2, safeH - 10);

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

    // 4. LATERANO LITURGICAL: Pointed gold arch header, stained-glass corners, HYMN numeral & aureole dial
    case "laterano-liturgical": {
      const midX = width * 0.5;
      ctx.strokeStyle = hexToRgba(palette.accent, 0.55);
      ctx.lineWidth = 1.1;
      ctx.strokeRect(marginX + 4, topInset, width - (marginX + 4) * 2, safeH);

      // Subtle gilded arch accent at top center
      ctx.beginPath();
      ctx.moveTo(midX - 60, topInset);
      ctx.lineTo(midX, topInset - 12);
      ctx.lineTo(midX + 60, topInset);
      ctx.stroke();

      drawOriginiumRhombus(ctx, marginX + 4, topInset, 6, { fill: palette.accent });
      drawOriginiumRhombus(ctx, width - marginX - 4, topInset, 6, { fill: palette.accent });
      drawOriginiumRhombus(ctx, marginX + 4, height - bottomInset, 6, { fill: palette.accent2 });
      drawOriginiumRhombus(ctx, width - marginX - 4, height - bottomInset, 6, {
        fill: palette.accent2,
      });

      // Top-left liturgical rubric
      ctx.fillStyle = palette.accent2;
      ctx.font = buildArkFont("LATIN_EDITORIAL", compact ? 11 : 13, 700, true);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(
        `HYMN ${toRomanNumeral((activeNode?.actIndex ?? 0) + 1)}  ·  ${style.actTitle}`,
        tlX + 8,
        tlY + 4
      );
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 500);
      ctx.fillText(
        `CANTICLE ${String(Math.max(1, camera.activeNodeIndex + 1)).padStart(2, "0")}/${String(plan.nodes.length).padStart(2, "0")} · SANCTUARY SCALE x${camera.zoom.toFixed(2)}`,
        tlX + 8,
        tlY + 21
      );

      // Top-right SMPTE + mini golden aureole progress dial
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("MONO_DATA", compact ? 10 : 12, 700);
      ctx.textAlign = "right";
      ctx.fillText(smpte, trX - (compact ? 6 : 36), trY + 4);
      ctx.fillStyle = palette.accent;
      ctx.font = buildArkFont("LATIN_EDITORIAL", 11, 700, true);
      ctx.fillText(`[${sectionLabel}]`, trX - (compact ? 6 : 36), trY + 20);

      if (!compact) {
        const dialX = trX - 14;
        const dialY = trY + 16;
        const prog = clamp(musicTime / Math.max(1, plan.duration), 0, 1);
        ctx.strokeStyle = hexToRgba(palette.muted, 0.35);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(dialX, dialY, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = palette.accent;
        ctx.beginPath();
        ctx.arc(dialX, dialY, 12, -Math.PI * 0.5, -Math.PI * 0.5 + prog * Math.PI * 2);
        ctx.stroke();
      }

      // Bottom song archive
      ctx.textAlign = "left";
      ctx.fillStyle = palette.ink;
      ctx.font = buildArkFont("CJK_SERIF", compact ? 11 : 13, 600);
      ctx.fillText(songLabel, blX + 8, blY, Math.max(160, width * 0.48));
      ctx.fillStyle = palette.muted;
      ctx.font = buildArkFont("MONO_DATA", 9.5, 500);
      ctx.fillText(`LATERANO ILLUMINATED FOLIO · ${modeTag}`, blX + 8, blY + 17);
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
        drawTrajectoryMinimap(
          ctx,
          width,
          height,
          marginX,
          topInset,
          bottomInset,
          trY,
          compact,
          false,
          palette,
          style,
          plan,
          camera
        );
      }
      break;
    }

    // 6. AEGIR ABYSSAL: Bathymetric depth gauge, curved sonar sweep, bioluminescent isobath bar
    case "aegir-abyssal": {
      ctx.strokeStyle = hexToRgba(palette.accent, 0.34);
      ctx.lineWidth = 1.1;
      ctx.strokeRect(marginX, topInset, width - marginX * 2, safeH);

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
        drawTrajectoryMinimap(
          ctx,
          width,
          height,
          marginX,
          topInset,
          bottomInset,
          trY,
          compact,
          false,
          palette,
          style,
          plan,
          camera
        );
      }
      break;
    }

    // 7. ENDFIELD INDUSTRIAL: Heavy hazard rail headers, [SEC-XX] block, block energy meter
    case "endfield-industrial": {
      // Heavy industrial horizontal bar rails
      ctx.fillStyle = hexToRgba(palette.accent, 0.85);
      ctx.fillRect(marginX, topInset, compact ? 48 : 88, 3);
      ctx.fillRect(width - marginX - (compact ? 48 : 88), topInset, compact ? 48 : 88, 3);
      ctx.strokeStyle = hexToRgba(palette.ink, 0.3);
      ctx.lineWidth = 1;
      ctx.strokeRect(marginX, topInset, width - marginX * 2, safeH);

      ctx.fillStyle = palette.accent;
      ctx.fillRect(tlX, tlY, 8, compact ? 28 : 40);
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
        `[${sectionLabel}]  ${activeNode?.prototype ?? style.codePrefix}`,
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

    // 8. PRTS TACTICAL VIEWFINDER: Original Rhodes Island corner brackets, telemetry, 16-bar EQ, minimap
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
        `[${sectionLabel}]  ${activeNode?.prototype ?? style.codePrefix}`,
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

  // Post-cut 1.6s Act Slate banner strictly inside safe area
  const slate = options?.actSlate;
  if (slate && slate.alpha > 0.02 && !compact) {
    drawStyledActSlate(ctx, width, topInset, slate);
  }

  ctx.restore();
}

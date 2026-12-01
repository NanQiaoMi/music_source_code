/**
 * Arknights / Hypergryph V3 Cinematic Typography & Image-Type Fusion Primitives.
 *
 * Implements 7 movie-grade typographic primitives:
 *   1. True per-word `node.wordUnits` kinetic entrance (`drawWordUnitKineticLine`)
 *   2. Inline keyword spotlight (`drawInlineKeywordSpotlightLine` — 1.38x–1.55x weight/scale contrast)
 *   3. Horizontal / 45° split-slice kinetic type (`drawSplitSliceKineticText`)
 *   4. Type-as-mask image cutout (`drawTypeAsMaskCutout` — reuses single <=960x400 scratch canvas, zero GC)
 *   5. Style-native bilingual lockup (`drawStyleNativeBilingualLockup`)
 *   6. 5-tier precision line hierarchy (`ARK_LINE_WIDTHS`: 0.55 / 1.1 / 2.4 / 12 / 0)
 *   7. Style-native multi-aperture masking & collage strip reveal (`drawApertureMediaPlate`, `drawCollageStripMediaPlate`)
 */

import type { ArkAudioFrame } from "./arknightsAudio";
import type { ArkNodeLifecycle } from "./arknightsCamera";
import { drawCoverImageCropped } from "./arknightsCoverPlate";
import {
  drawCalligraphicBrushDivider,
  drawRegistrationCross,
  drawSculptedCornerFlourish,
} from "./arknightsGraphics";
import { drawArchitecturalStyleArtwork } from "./arknightsStyleArtwork";
import type { ArkCanvasNode } from "./arknightsPlanner";
import {
  ARK_TYPE_SCALE,
  type ArkArtStyleSpec,
  type ArkPalette,
  buildArkFont,
  clamp,
  decodeArkStreamText,
  hexToRgba,
  isCjkDominant,
  lerp,
  smoothstep,
} from "./arknightsTheme";
import { layoutHandwrittenPlainText, wrapHandwrittenPhrase } from "./handwrittenLayout";
import { segmentLyricFilmGraphemes } from "./lyricFilmComposition";
import type { TimedLyricUnit } from "./lyricTimeline";

export const ARK_LINE_WIDTHS = {
  hairline: 0.55,
  rule: 1.1,
  accent: 2.4,
  slab: 12,
  bleed: 0,
} as const;

const bodySheenGradCache = new WeakMap<CanvasRenderingContext2D, Map<string, CanvasGradient>>();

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

export function measureCached(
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

export interface ArkStyleTypographyParams {
  fontWeightPrimary: number;
  fontWeightHero: number;
  letterSpacingEm: number;
}

export function resolveStyleTypographyParams(style: ArkArtStyleSpec): ArkStyleTypographyParams {
  const ext = style as ArkArtStyleSpec & {
    fontWeightPrimary?: number;
    fontWeightHero?: number;
    letterSpacingEm?: number;
  };
  return {
    fontWeightPrimary: ext.fontWeightPrimary ?? 600,
    fontWeightHero: ext.fontWeightHero ?? 900,
    letterSpacingEm: ext.letterSpacingEm ?? 0,
  };
}

function extractFontPx(font: string): number {
  const match = font.match(/([\d.]+)px/);
  return match ? Math.max(6, Number(match[1])) : 24;
}

export function measureTrackedText(
  ctx: CanvasRenderingContext2D,
  cache: ArkTextMeasureCache,
  font: string,
  text: string,
  letterSpacingEm = 0,
  fontSizePx?: number
): number {
  if (!text) return 0;
  if (Math.abs(letterSpacingEm) <= 0.015) {
    return measureCached(ctx, cache, font, text);
  }
  const graphemes = segmentLyricFilmGraphemes(text);
  if (graphemes.length <= 1) {
    return measureCached(ctx, cache, font, text);
  }
  const px = fontSizePx ?? extractFontPx(font);
  const trackPx = letterSpacingEm * px;
  let total = 0;
  if (Math.abs(letterSpacingEm) < 0.035) {
    total = measureCached(ctx, cache, font, text) + (graphemes.length - 1) * trackPx;
  } else {
    for (const g of graphemes) {
      total += measureCached(ctx, cache, font, g);
    }
    total += (graphemes.length - 1) * trackPx;
  }
  return Math.max(0, total);
}

/** Draw text with real per-grapheme tracking when `Math.abs(letterSpacingEm) > 0.015`. */
export function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  cache: ArkTextMeasureCache,
  font: string,
  text: string,
  x: number,
  y: number,
  letterSpacingEm = 0,
  fontSizePx?: number,
  align: "left" | "center" | "right" = "left",
  perCharTransform?: (
    ch: string,
    charCenterX: number,
    index: number,
    total: number
  ) => { fillStyle?: string; dy?: number } | void
): void {
  if (!text) return;
  const px = fontSizePx ?? extractFontPx(font);
  const useGraphemePass = Math.abs(letterSpacingEm) >= 0.035 || Boolean(perCharTransform);

  if (Math.abs(letterSpacingEm) <= 0.015 && !perCharTransform) {
    ctx.font = font;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    return;
  }

  const graphemes = segmentLyricFilmGraphemes(text);
  const trackPx = Math.abs(letterSpacingEm) > 0.015 ? letterSpacingEm * px : 0;

  if (!useGraphemePass || graphemes.length <= 1) {
    const extCtx = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
    const prevLs = extCtx.letterSpacing;
    if (trackPx !== 0) {
      extCtx.letterSpacing = `${trackPx.toFixed(2)}px`;
    }
    ctx.font = font;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    if (trackPx !== 0) {
      extCtx.letterSpacing = prevLs ?? "0px";
    }
    return;
  }

  const gWidths = graphemes.map((g) => measureCached(ctx, cache, font, g));
  const totalW = Math.max(0, gWidths.reduce((s, w) => s + w, 0) + (graphemes.length - 1) * trackPx);
  let cursor = align === "center" ? x - totalW * 0.5 : align === "right" ? x - totalW : x;

  ctx.font = font;
  ctx.textAlign = "left";
  const prevFill = ctx.fillStyle;
  for (let i = 0; i < graphemes.length; i += 1) {
    const g = graphemes[i]!;
    const gw = gWidths[i]!;
    const cx = cursor + gw * 0.5;
    const mod = perCharTransform ? perCharTransform(g, cx, i, graphemes.length) : undefined;
    if (mod?.fillStyle) ctx.fillStyle = mod.fillStyle;
    else ctx.fillStyle = prevFill;
    ctx.fillText(g, cursor, y + (mod?.dy ?? 0));
    cursor += gw + trackPx;
  }
  ctx.fillStyle = prevFill;
}

/** Wrap text cleanly using `handwrittenLayout.ts` (CJK punctuation-safe + balanced lines). */
export function wrapArkLines(
  ctx: CanvasRenderingContext2D,
  cache: ArkTextMeasureCache,
  font: string,
  text: string,
  maxWidth: number,
  maxLines = 2,
  letterSpacingEm = 0
): string[] {
  const key = `${font}\u0000${Math.round(maxWidth)}\u0000${maxLines}\u0000${letterSpacingEm.toFixed(3)}\u0000${text}`;
  const cached = cache.lines.get(key);
  if (cached) return cached;

  const px = extractFontPx(font);
  const measure = (s: string) => measureTrackedText(ctx, cache, font, s, letterSpacingEm, px);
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

export interface ArkWrappedLineWithUnits {
  text: string;
  units: readonly TimedLyricUnit[];
}

export function findUniqueHeroSpan(
  text: string,
  heroWord: string
): { start: number; end: number } | null {
  const normText = text.toLowerCase();
  const normHero = heroWord.trim().toLowerCase();
  if (!normHero) return null;
  const idx = normText.indexOf(normHero);
  if (idx < 0) return null;
  return { start: idx, end: idx + normHero.length };
}

/**
 * Wrap text into <= `maxLines` lines while reserving hero width expansion AND slicing
 * `wordUnits` cleanly per wrapped line so multi-line lyrics never repeat across lines.
 */
export function wrapArkLinesWithUnits(
  ctx: CanvasRenderingContext2D,
  cache: ArkTextMeasureCache,
  font: string,
  text: string,
  wordUnits: readonly TimedLyricUnit[] | undefined,
  maxWidth: number,
  maxLines = 2,
  heroWord = "",
  heroScale = 1.4,
  letterSpacingEm = 0
): ArkWrappedLineWithUnits[] {
  let effectiveMaxW = maxWidth;
  if (heroWord && heroScale > 1.05 && findUniqueHeroSpan(text, heroWord)) {
    const px = extractFontPx(font);
    const heroExtraW =
      measureTrackedText(ctx, cache, font, heroWord, letterSpacingEm, px) * (heroScale - 1) * 0.9;
    effectiveMaxW = Math.max(80, maxWidth - Math.min(maxWidth * 0.36, heroExtraW));
  }

  const lines = wrapArkLines(ctx, cache, font, text, effectiveMaxW, maxLines, letterSpacingEm);
  if (!wordUnits || wordUnits.length === 0) {
    return lines.map((lineText) => ({ text: lineText, units: [] }));
  }

  const results: ArkWrappedLineWithUnits[] = [];
  let unitIdx = 0;

  for (let li = 0; li < lines.length; li += 1) {
    const lineText = lines[li]!;
    const expectedCompact = lineText.replace(/\s+/g, "");
    const targetLen = expectedCompact.length;

    if (li > 0) {
      while (unitIdx < wordUnits.length && !wordUnits[unitIdx]!.text.trim()) {
        unitIdx += 1;
      }
    }

    const chunk: TimedLyricUnit[] = [];
    let consumed = 0;
    while (unitIdx < wordUnits.length && consumed < targetLen) {
      const unit = wordUnits[unitIdx]!;
      chunk.push(unit);
      consumed += unit.text.replace(/\s+/g, "").length;
      unitIdx += 1;
    }

    const chunkCompact = chunk
      .map((u) => u.text)
      .join("")
      .replace(/\s+/g, "");
    results.push({
      text: lineText,
      units: chunkCompact === expectedCompact ? chunk : [],
    });
  }

  return results;
}

export interface ArkPrototypeRenderContext {
  ctx: CanvasRenderingContext2D;
  node: ArkCanvasNode;
  lifecycle: ArkNodeLifecycle;
  palette: ArkPalette;
  style?: ArkArtStyleSpec;
  audio: ArkAudioFrame;
  t60: number;
  t12: number;
  musicTime?: number;
  boilFps?: number;
  camZoom: number;
  /** World-to-screen CSS scale factor (`worldBaseScale * camZoom`). */
  worldToScreenScale: number;
  measureCache: ArkTextMeasureCache;
  reducedMotion: boolean;
  polarityFlashAllowed: boolean;
  coverPlate?: HTMLCanvasElement | null;
  secondaryCoverPlate?: HTMLCanvasElement | null;
  coverCrossfadeAlpha?: number;
  coverArtPlateEnabled?: boolean;
  /** Single reusable scratch canvas (<= 960x400) for Type-as-Mask cutouts (zero per-frame GC). */
  typeMaskCanvas?: HTMLCanvasElement | null;
}

/**
 * Resolve scalar reveal progress from karaoke `node.wordUnits` or `lifecycle.revealProgress`.
 */
export function resolveKineticRevealFraction(
  node: ArkCanvasNode,
  lifecycle: ArkNodeLifecycle,
  musicTime?: number
): number {
  if (lifecycle.phase === "post-departure") return 1;
  if (lifecycle.phase !== "active") return 0;
  if (
    typeof musicTime === "number" &&
    Number.isFinite(musicTime) &&
    node.wordUnits &&
    node.wordUnits.length > 0
  ) {
    let revealed = 0;
    for (const u of node.wordUnits) {
      if (musicTime >= u.end) {
        revealed += 1;
      } else if (musicTime > u.start) {
        revealed += clamp((musicTime - u.start) / Math.max(0.04, u.end - u.start), 0, 1);
      }
    }
    return clamp(revealed / node.wordUnits.length, 0.05, 1);
  }
  return clamp(lifecycle.revealProgress, 0, 1);
}

// ---------------------------------------------------------------------------
// Primitive 1 & 2: Per-Word `wordUnits` Entrance + Inline Keyword Spotlight
// ---------------------------------------------------------------------------

interface StyledSegment {
  text: string;
  isHero: boolean;
  progress: number;
}

function resolveWordUnitProgresses(
  rc: ArkPrototypeRenderContext,
  text: string,
  heroWord: string,
  lineUnits?: readonly TimedLyricUnit[]
): StyledSegment[] {
  const { node, lifecycle, musicTime } = rc;
  const phaseDone = lifecycle.phase === "post-departure";
  const units =
    lineUnits && lineUnits.length > 0
      ? lineUnits
      : node.wordUnits &&
          node.wordUnits.length > 0 &&
          node.wordUnits
            .map((u) => u.text)
            .join("")
            .replace(/\s+/g, "") === text.replace(/\s+/g, "")
        ? node.wordUnits
        : undefined;

  // When authentic line-scoped wordUnits exist and musicTime is live, evaluate each word individually
  if (
    units &&
    units.length > 0 &&
    typeof musicTime === "number" &&
    Number.isFinite(musicTime) &&
    !phaseDone
  ) {
    const joined = units.map((u) => u.text).join("");
    const span = findUniqueHeroSpan(joined, heroWord);
    let offset = 0;
    return units.map((u) => {
      const uStart = offset;
      const uEnd = offset + u.text.length;
      offset = uEnd;
      const p =
        lifecycle.phase === "pre-arrival" || lifecycle.phase === "pre-lock"
          ? 0
          : clamp((musicTime - u.start) / Math.max(0.07, u.end - u.start), 0, 1);
      const isHero = Boolean(
        span && u.text.trim().length > 0 && uStart < span.end && uEnd > span.start
      );
      return { text: u.text, isHero, progress: p };
    });
  }

  // Fallback: split line around unique continuous hero span (never highlights spaces)
  const rev = phaseDone ? 1 : resolveKineticRevealFraction(node, lifecycle, musicTime);
  const span = findUniqueHeroSpan(text, heroWord);
  if (span && span.end > span.start) {
    const segs: StyledSegment[] = [];
    if (span.start > 0) {
      segs.push({
        text: text.slice(0, span.start),
        isHero: false,
        progress: smoothstep(0, 0.55, rev),
      });
    }
    segs.push({
      text: text.slice(span.start, span.end),
      isHero: true,
      progress: smoothstep(0.18, 0.78, rev),
    });
    if (span.end < text.length) {
      segs.push({
        text: text.slice(span.end),
        isHero: false,
        progress: smoothstep(0.35, 1.0, rev),
      });
    }
    return segs;
  }

  return [{ text, isHero: false, progress: rev }];
}

export interface KineticLineSegmentInput {
  text: string;
  isHero: boolean;
  progress: number;
}

export interface KineticLineSegmentBound {
  text: string;
  isHero: boolean;
  progress: number;
  font: string;
  segPx: number;
  segTrack: number;
  x: number;
  width: number;
  scaledPx: number;
}

export interface KineticLineLayoutResult {
  segments: KineticLineSegmentBound[];
  totalWidth: number;
  fitScale: number;
  startX: number;
}

/**
 * Pure segment layout calculator for `drawWordUnitKineticLine`:
 * measures every segment using its LIVE reveal tracking (`segTrack`) BEFORE positioning `x`,
 * mathematically guaranteeing zero horizontal overlap between adjacent words at any progress ∈ [0, 1].
 */
export function computeKineticLineSegmentBounds(
  ctx: CanvasRenderingContext2D,
  cache: ArkTextMeasureCache,
  style: ArkArtStyleSpec,
  options: {
    segments: readonly KineticLineSegmentInput[];
    text: string;
    x: number;
    maxWidth: number;
    baseFontSize: number;
    align?: "left" | "center";
    heroScale?: number;
    reducedMotion?: boolean;
  }
): KineticLineLayoutResult {
  const cjk = isCjkDominant(options.text);
  const heroScale = options.heroScale ?? 1.42;
  const {
    fontWeightPrimary: baseWeight,
    fontWeightHero: heroWeight,
    letterSpacingEm,
  } = resolveStyleTypographyParams(style);
  const effectiveBaseTrack = style.id === 1 ? Math.max(0.1, letterSpacingEm) : letterSpacingEm;
  const isPillHeroStyle = style.id === 3 || style.id === 5 || style.id === 11;

  const raw = options.segments.map((seg) => {
    const segPx = options.baseFontSize * (seg.isHero ? heroScale : 1);
    const eased = 1 - Math.pow(1 - clamp(seg.progress, 0, 1), 3);
    const segTrack =
      style.id === 1 && !options.reducedMotion
        ? lerp(effectiveBaseTrack + 0.08, effectiveBaseTrack, eased)
        : effectiveBaseTrack;
    const font = buildArkFont(
      cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
      segPx,
      seg.isHero ? heroWeight : baseWeight,
      !cjk && style.fontItalicHero
    );
    const w = measureTrackedText(ctx, cache, font, seg.text, segTrack, segPx);
    const heroPadX = seg.isHero && isPillHeroStyle ? 6 : 0;
    return {
      text: seg.text,
      isHero: seg.isHero,
      progress: seg.progress,
      font,
      segPx,
      segTrack,
      rawW: w,
      heroPadX,
    };
  });

  // Never allow negative inter-segment gap (e.g. PRTS-01 negative letterSpacingEm)
  const interSegGap = Math.max(
    0,
    Math.abs(effectiveBaseTrack) > 0.015 ? effectiveBaseTrack * options.baseFontSize : 0
  );
  const rawTotalW =
    raw.reduce((acc, s) => acc + s.rawW + s.heroPadX * 2, 0) +
    Math.max(0, raw.length - 1) * interSegGap;
  let fitScale = rawTotalW > options.maxWidth ? options.maxWidth / Math.max(1, rawTotalW) : 1;

  let measured = raw.map((seg) => ({
    ...seg,
    scaledPx: seg.segPx * fitScale,
    scaledFont: seg.font,
    scaledW: seg.rawW * fitScale,
    scaledPad: seg.heroPadX * fitScale,
  }));

  if (fitScale < 0.99) {
    // Pass 1 re-measure with actual scaled fonts (font rendering isn't strictly linear at small sizes)
    measured = raw.map((seg) => {
      const scaledPx = seg.segPx * fitScale;
      const scaledFont = buildArkFont(
        cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
        scaledPx,
        seg.isHero ? heroWeight : baseWeight,
        !cjk && style.fontItalicHero
      );
      const scaledW = measureTrackedText(ctx, cache, scaledFont, seg.text, seg.segTrack, scaledPx);
      return {
        ...seg,
        scaledPx,
        scaledFont,
        scaledW,
        scaledPad: seg.heroPadX * fitScale,
      };
    });

    const actualTotal =
      measured.reduce((acc, s) => acc + s.scaledW + s.scaledPad * 2, 0) +
      Math.max(0, measured.length - 1) * interSegGap * fitScale;

    // Pass 2 verified shrink if actual re-measured total exceeds maxWidth
    if (actualTotal > options.maxWidth) {
      const shrink2 = (options.maxWidth / Math.max(1, actualTotal)) * 0.995;
      fitScale *= shrink2;
      measured = raw.map((seg) => {
        const scaledPx = seg.segPx * fitScale;
        const scaledFont = buildArkFont(
          cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
          scaledPx,
          seg.isHero ? heroWeight : baseWeight,
          !cjk && style.fontItalicHero
        );
        const scaledW = measureTrackedText(
          ctx,
          cache,
          scaledFont,
          seg.text,
          seg.segTrack,
          scaledPx
        );
        return {
          ...seg,
          scaledPx,
          scaledFont,
          scaledW,
          scaledPad: seg.heroPadX * fitScale,
        };
      });
    }
  }

  const totalWidth =
    measured.reduce((acc, s) => acc + s.scaledW + s.scaledPad * 2, 0) +
    Math.max(0, measured.length - 1) * interSegGap * fitScale;
  const startX = options.align === "center" ? options.x - totalWidth * 0.5 : options.x;

  let cursorX = startX;
  const segments: KineticLineSegmentBound[] = measured.map((seg, i) => {
    cursorX += seg.scaledPad;
    const bound: KineticLineSegmentBound = {
      text: seg.text,
      isHero: seg.isHero,
      progress: seg.progress,
      font: seg.scaledFont,
      segPx: seg.segPx,
      segTrack: seg.segTrack,
      x: cursorX,
      width: seg.scaledW,
      scaledPx: seg.scaledPx,
    };
    cursorX += seg.scaledW + seg.scaledPad + (i < measured.length - 1 ? interSegGap * fitScale : 0);
    return bound;
  });

  return { segments, totalWidth, fitScale, startX };
}

let activeKineticSegHero = false;
let activeChorusWaveFn:
  | ((ch: string, charCenterX: number, index: number, total: number) => { dy?: number } | void)
  | undefined;

// Module-scoped render context passed from `drawWordUnitKineticLine` to `drawSeparatedKineticText`
let activeKineticT60 = 0;
let activeKineticBeatFlare = 0;
let activeKineticRevealP = 1;
let activeKineticReducedMotion = false;

function drawSeparatedKineticText(
  ctx: CanvasRenderingContext2D,
  cache: ArkTextMeasureCache,
  palette: ArkPalette,
  font: string,
  text: string,
  x: number,
  y: number,
  trackEm: number,
  scaledPx: number,
  fillColor: string,
  perCharTransform?: (
    ch: string,
    charCenterX: number,
    index: number,
    total: number
  ) => { fillStyle?: string; dy?: number } | void,
  isHero = false
): void {
  const prevShadowColor = ctx.shadowColor;
  const prevShadowBlur = ctx.shadowBlur;
  const prevShadowOx = ctx.shadowOffsetX;
  const prevShadowOy = ctx.shadowOffsetY;
  const effectiveHero = isHero || activeKineticSegHero;
  const effectiveTransform = perCharTransform ?? activeChorusWaveFn;

  // V25: Beat-synced optical ghost-echo double-vision on hero keywords via GPU-atlas fillText (zero CPU strokeText tessellation!)
  if (
    effectiveHero &&
    !activeKineticReducedMotion &&
    activeKineticBeatFlare > 0.22 &&
    text.trim().length > 0 &&
    !effectiveTransform &&
    Math.abs(trackEm) < 0.035
  ) {
    const echoStrength = clamp((activeKineticBeatFlare - 0.22) * 0.9, 0, 0.28);
    const echoDx = 2.4 + activeKineticBeatFlare * 2.2;
    const echoDy = -1.1;
    ctx.save();
    ctx.font = font;
    ctx.textAlign = "left";
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.globalAlpha *= echoStrength;
    ctx.fillStyle = palette.isLight ? palette.accent2 : palette.accent;
    ctx.fillText(text, x + echoDx, y + echoDy);
    ctx.restore();
  }

  // V25: Translucent materialize echo during entrance via GPU-atlas fillText (replaces expensive CPU strokeText)
  if (effectiveHero && text.trim().length > 0 && !effectiveTransform && Math.abs(trackEm) < 0.035) {
    const morphPhase = !activeKineticReducedMotion
      ? clamp(1 - smoothstep(0.18, 0.88, activeKineticRevealP), 0, 1)
      : 0;
    if (morphPhase > 0.04) {
      ctx.save();
      ctx.font = font;
      ctx.textAlign = "left";
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.fillStyle = palette.isLight
        ? hexToRgba(palette.ink, morphPhase * 0.34)
        : hexToRgba(palette.accent, morphPhase * 0.42);
      ctx.fillText(text, x, y - morphPhase * scaledPx * 0.06);
      ctx.restore();
    }
  }

  // Crisp +1.5px solid optical offset plate-contrast pass (strictly zero shadowBlur)
  if (palette.isLight) {
    ctx.shadowColor = "rgba(255, 252, 244, 0.72)";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1.5;
  } else {
    ctx.shadowColor = "rgba(0, 0, 0, 0.76)";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1.5;
  }

  // V14/V15/V27: Luminous metallic/gilded foil sheen sweep on hero keywords + active vocal wavefront sheen + cached vertical luster
  let effectiveFill: string | CanvasGradient = fillColor;
  if (
    !activeKineticReducedMotion &&
    text.trim().length > 0 &&
    !effectiveTransform &&
    typeof ctx.createLinearGradient === "function"
  ) {
    if (effectiveHero && activeKineticRevealP >= 0.72 && text.trim().length > 1) {
      const textW = Math.max(24, measureCached(ctx, cache, font, text));
      const sweepCycle = (activeKineticT60 * 0.34) % 1;
      const bandPos = -0.35 + sweepCycle * 1.7;
      const gx0 = x + textW * (bandPos - 0.22);
      const gx1 = x + textW * (bandPos + 0.22);
      const sheenColor = palette.isLight ? "#FFFDF7" : "#FFFFFF";
      const grad = ctx.createLinearGradient(gx0, y - scaledPx * 0.45, gx1, y + scaledPx * 0.45);
      grad.addColorStop(0, fillColor);
      grad.addColorStop(0.42, fillColor);
      grad.addColorStop(0.5, hexToRgba(sheenColor, palette.isLight ? 0.92 : 0.96));
      grad.addColorStop(0.58, fillColor);
      grad.addColorStop(1, fillColor);
      effectiveFill = grad;
    } else if (
      !effectiveHero &&
      scaledPx >= 24 &&
      activeKineticRevealP > 0.12 &&
      activeKineticRevealP < 0.96 &&
      text.trim().length > 1
    ) {
      // V27 Active vocal-onset diagonal highlight riding the reveal wavefront
      const textW = Math.max(24, measureCached(ctx, cache, font, text));
      const waveX = x + textW * clamp(activeKineticRevealP * 1.08 - 0.04, 0, 1.04);
      const bandHalf = Math.max(18, scaledPx * 0.85);
      const waveGrad = ctx.createLinearGradient(
        waveX - bandHalf,
        y - scaledPx * 0.4,
        waveX + bandHalf,
        y + scaledPx * 0.4
      );
      const waveTint = palette.isLight ? palette.accent : "#FFFFFF";
      waveGrad.addColorStop(0, fillColor);
      waveGrad.addColorStop(0.36, fillColor);
      waveGrad.addColorStop(0.5, hexToRgba(waveTint, palette.isLight ? 0.72 : 0.94));
      waveGrad.addColorStop(0.64, fillColor);
      waveGrad.addColorStop(1, fillColor);
      effectiveFill = waveGrad;
    } else if (!effectiveHero && scaledPx >= 26 && !palette.isLight) {
      // V23 Cached top-lit metallic/editorial sheen on dark-mode primary lyrics (zero per-word gradient allocation churn!)
      let gradMap = bodySheenGradCache.get(ctx);
      if (!gradMap) {
        gradMap = new Map();
        bodySheenGradCache.set(ctx, gradMap);
      }
      const gKey = `${Math.round(y)}|${Math.round(scaledPx)}|${fillColor}`;
      let vGrad = gradMap.get(gKey);
      if (!vGrad) {
        vGrad = ctx.createLinearGradient(0, y - scaledPx * 0.55, 0, y + scaledPx * 0.52);
        vGrad.addColorStop(0, "#FFFFFF");
        vGrad.addColorStop(0.32, fillColor);
        vGrad.addColorStop(1, fillColor);
        if (gradMap.size >= 32) {
          const oldest = gradMap.keys().next().value;
          if (oldest !== undefined) gradMap.delete(oldest);
        }
        gradMap.set(gKey, vGrad);
      }
      effectiveFill = vGrad;
    }
  }

  ctx.fillStyle = effectiveFill;
  drawTrackedText(ctx, cache, font, text, x, y, trackEm, scaledPx, "left", effectiveTransform);
  ctx.shadowColor = prevShadowColor ?? "transparent";
  ctx.shadowBlur = prevShadowBlur ?? 0;
  ctx.shadowOffsetX = prevShadowOx ?? 0;
  ctx.shadowOffsetY = prevShadowOy ?? 0;
}

/**
 * Draw bespoke architectural framing around a settled/entering hero word (`seg.isHero && p > 0.5`).
 * Strictly uses strokes/arcs/polygons (ZERO `fillRect`, 100% light-safe) so `YAN-05` & `BBL-03`
 * invariants remain intact. Includes continuous breathing carets/brackets on dwell (`t60`),
 * crisp mechanical bracket lock flash for cipher styles (`0, 3, 11`), and a micro superscript
 * diamond index pip beside hero words.
 */
function drawHeroWordArchitecturalFrame(
  ctx: CanvasRenderingContext2D,
  style: ArkArtStyleSpec,
  palette: ArkPalette,
  cursorX: number,
  y: number,
  segW: number,
  scaledPx: number,
  p: number,
  departAlpha: number,
  beatFlare: number,
  t60: number,
  reducedMotion: boolean
): void {
  const frameP = smoothstep(0.5, 0.96, p);
  const alpha = frameP * departAlpha;
  if (alpha <= 0.02 || segW <= 4) return;

  const breath = reducedMotion ? 0 : Math.sin(t60 * 2.8) * 1.6;
  const halfH = scaledPx * 0.56;
  const padX = 7 + (1 - frameP) * 10 + (p >= 0.95 ? breath : 0);
  const lx = cursorX - padX;
  const rx = cursorX + segW + padX;
  const lockFlash =
    !reducedMotion && p > 0.72 && p < 0.98 ? Math.sin(((p - 0.72) / 0.26) * Math.PI) : 0;

  ctx.save();
  ctx.globalAlpha *= alpha;

  // Micro superscript 45° diamond index pip tucked cleanly in upper-right ascender pocket
  const pipX = cursorX + segW + 4.5;
  const pipY = y - scaledPx * 0.44;
  const pipR = (2.4 + beatFlare * 0.7) * frameP;
  ctx.fillStyle = style.id === 5 ? palette.accent : palette.accent;
  ctx.beginPath();
  ctx.moveTo(pipX, pipY - pipR);
  ctx.lineTo(pipX + pipR, pipY);
  ctx.lineTo(pipX, pipY + pipR);
  ctx.lineTo(pipX - pipR, pipY);
  ctx.closePath();
  ctx.fill();

  // PRTS-01 (0) / RL-02 (1): Sweeping curved orbital calipers (organic bezier cradling, zero boxy corners)
  if (style.id === 0 || style.id === 1) {
    const drawH = halfH * frameP;
    const bow = Math.max(6, Math.min(13, scaledPx * 0.28)) * smoothstep(0.2, 1, frameP);
    ctx.strokeStyle = hexToRgba(palette.accent, clamp(0.82 + lockFlash * 0.18, 0, 1));
    ctx.lineWidth = 1.35 + beatFlare * 0.5 + lockFlash * 1.0;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(lx + bow, y - drawH);
    ctx.quadraticCurveTo(lx - bow * 0.42, y, lx + bow, y + drawH);
    ctx.moveTo(rx - bow, y - drawH);
    ctx.quadraticCurveTo(rx + bow * 0.42, y, rx - bow, y + drawH);
    ctx.stroke();
    ctx.lineCap = "butt";
  }
  // BBL-03 (2) / YAN-05 (5): Organic calligraphic double-wave bezier flourish (stroke only, ZERO fillRect!)
  else if (style.id === 2 || style.id === 5) {
    const strokeCol = style.id === 5 ? hexToRgba("#FAF9F6", 0.66) : hexToRgba(palette.accent, 0.74);
    const by = y + halfH + 3;
    const spanW = (segW + 6) * frameP;
    const waveAmp = (3.8 + breath * 0.55) * frameP;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.6 + beatFlare * 0.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cursorX - 3, by);
    ctx.bezierCurveTo(
      cursorX + spanW * 0.32,
      by + waveAmp,
      cursorX + spanW * 0.68,
      by - waveAmp * 0.75,
      cursorX - 3 + spanW,
      by - 1
    );
    ctx.stroke();
    // Whisper-fine secondary silk echo stroke
    ctx.strokeStyle = hexToRgba(palette.accent2, 0.38);
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(cursorX + 4, by + 3.2);
    ctx.quadraticCurveTo(
      cursorX + spanW * 0.5,
      by + 3.2 - waveAmp * 0.6,
      cursorX - 3 + spanW * 0.92,
      by + 2.4
    );
    ctx.stroke();
    ctx.lineCap = "butt";
  }
  // LTR-06 (6) / VIC-09 (9): Blooming 4-point gilded diamond stars ✦ flanking hero word
  else if (style.id === 6 || style.id === 9) {
    const starR = (4.5 + beatFlare * 1.8 + breath * 0.35) * frameP;
    const drawDiamondStar = (cx: number, cy: number) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - starR);
      ctx.lineTo(cx + starR * 0.34, cy - starR * 0.34);
      ctx.lineTo(cx + starR, cy);
      ctx.lineTo(cx + starR * 0.34, cy + starR * 0.34);
      ctx.lineTo(cx, cy + starR);
      ctx.lineTo(cx - starR * 0.34, cy + starR * 0.34);
      ctx.lineTo(cx - starR, cy);
      ctx.lineTo(cx - starR * 0.34, cy - starR * 0.34);
      ctx.closePath();
      ctx.fill();
    };
    ctx.fillStyle = palette.accent;
    drawDiamondStar(lx - 2, y - halfH * 0.48);
    drawDiamondStar(rx + 2, y + halfH * 0.42);
  }
  // AEG-07 (7) / SAM-10 (10): Twin sonar / aurora lock-on arcs ( )
  else if (style.id === 7 || style.id === 10) {
    const arcR = halfH * 1.05;
    const spread = 0.62 * frameP;
    ctx.strokeStyle = hexToRgba(palette.accent2, 0.78);
    ctx.lineWidth = 1.4 + beatFlare * 0.4;
    ctx.beginPath();
    ctx.arc(lx + arcR * 0.55, y, arcR, Math.PI - spread, Math.PI + spread);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx - arcR * 0.55, y, arcR, -spread, spread);
    ctx.stroke();
  }
  // EF-04 (3) / KZM-11 (11): Diagonal neon/volt speed-ticks // + crisp mechanical lock bracket flash
  else if (style.id === 3 || style.id === 11) {
    const tickH = halfH * 0.85 * frameP;
    const slant = tickH * 0.42;
    ctx.strokeStyle = style.id === 3 ? "#FFE600" : palette.accent2;
    ctx.lineWidth = 1.8 + lockFlash * 1.0;
    ctx.beginPath();
    for (let k = 0; k < 2; k += 1) {
      const ox = k * 5;
      ctx.moveTo(lx - ox, y + tickH);
      ctx.lineTo(lx - ox + slant, y - tickH);
      ctx.moveTo(rx + ox - slant, y + tickH);
      ctx.lineTo(rx + ox, y - tickH);
    }
    ctx.stroke();
    if (lockFlash > 0.05) {
      const bow = 8;
      ctx.strokeStyle = hexToRgba(palette.accent, lockFlash * 0.9);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lx + bow, y - halfH);
      ctx.quadraticCurveTo(lx - bow * 0.5, y, lx + bow, y + halfH);
      ctx.moveTo(rx - bow, y - halfH);
      ctx.quadraticCurveTo(rx + bow * 0.5, y, rx - bow, y + halfH);
      ctx.stroke();
    }
  }
  // KJR-08 (8): Flowing alpine snow-wing bezier arcs (light-safe)
  else if (style.id === 8) {
    const span = (10 + breath * 0.5) * frameP;
    ctx.strokeStyle = hexToRgba(palette.accent, 0.8);
    ctx.lineWidth = 1.3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(lx + span, y - halfH);
    ctx.quadraticCurveTo(lx - 4, y - halfH * 0.15, lx + span * 0.65, y + halfH);
    ctx.moveTo(rx - span, y - halfH);
    ctx.quadraticCurveTo(rx + 4, y + halfH * 0.15, rx - span * 0.65, y + halfH);
    ctx.stroke();
    ctx.lineCap = "butt";
  }
  // SRC-04 (4): Sweeping cinema calligraphic crescent flourishes
  else {
    const span = 9 * frameP;
    ctx.strokeStyle = hexToRgba(palette.accent, 0.82);
    ctx.lineWidth = 1.25;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(lx + span, y - halfH - 1);
    ctx.quadraticCurveTo(lx - 3, y - halfH * 0.35, lx + 2, y + halfH * 0.3);
    ctx.moveTo(rx - span, y + halfH + 1);
    ctx.quadraticCurveTo(rx + 3, y + halfH * 0.35, rx - 2, y - halfH * 0.3);
    ctx.stroke();
    ctx.lineCap = "butt";
  }

  ctx.restore();
}

/**
 * Draw a word segment with true staggered per-character exponential ease-out reveal inside
 * pre-measured `seg.x..seg.x+seg.width` bounds, including a dual-pass chromatic/accent ghost
 * echo trail during entrance (`charP ∈ (0.02, 0.88)`) and subtle baseline elastic pop on lock-on.
 */
function drawStaggeredCharReveal(
  ctx: CanvasRenderingContext2D,
  cache: ArkTextMeasureCache,
  palette: ArkPalette,
  font: string,
  text: string,
  cursorX: number,
  y: number,
  segW: number,
  trackEm: number,
  scaledPx: number,
  p: number,
  baseColor: string,
  reducedMotion: boolean,
  perCharDraw: (opts: {
    ch: string;
    gx: number;
    slotW: number;
    gi: number;
    total: number;
    charP: number;
    charEase: number;
  }) => void
): void {
  const graphemes = segmentLyricFilmGraphemes(text);
  if (graphemes.length === 0) return;
  const trackPx = Math.abs(trackEm) > 0.015 ? trackEm * scaledPx : 0;
  const gWidths = graphemes.map((g) => measureCached(ctx, cache, font, g));
  const rawSum = gWidths.reduce((s, w) => s + w, 0) + Math.max(0, graphemes.length - 1) * trackPx;
  const slotScale = rawSum > 0 ? segW / rawSum : 1;
  const staggerSpan = graphemes.length > 1 ? Math.min(0.45, 0.07 * (graphemes.length - 1)) : 0;
  const charWindow = Math.max(0.24, 1 - staggerSpan);
  const entryAlpha = Number.isFinite(ctx.globalAlpha) ? ctx.globalAlpha : 1;

  let gx = cursorX;
  for (let gi = 0; gi < graphemes.length; gi += 1) {
    const ch = graphemes[gi] ?? "";
    const slotW = (gWidths[gi] ?? scaledPx * 0.55) * slotScale;
    const charDelay = graphemes.length > 1 ? (gi / (graphemes.length - 1)) * staggerSpan : 0;
    const charP = reducedMotion ? 1 : clamp((p - charDelay) / charWindow, 0, 1);
    const charEase = charP >= 1 ? 1 : 1 - Math.pow(2, -10 * charP);
    if (ch && (charP > 0.01 || reducedMotion)) {
      // Pass 1: Dual-pass chromatic / accent ghost echo trail snapping shut inside char clip region
      if (!reducedMotion && charP > 0.02 && charP < 0.88 && ch.trim().length > 0) {
        const snapTrail = 1 - charEase;
        const echoDx = snapTrail * Math.min(7, scaledPx * 0.18) * (gi % 2 === 0 ? 1 : -1);
        const echoDy = snapTrail * Math.min(4, scaledPx * 0.1);
        ctx.save();
        ctx.beginPath();
        ctx.rect(gx - 4, y - scaledPx * 0.86, slotW + 8, scaledPx * 1.72);
        ctx.clip();
        ctx.globalAlpha =
          entryAlpha * clamp(0.36 * snapTrail * smoothstep(0.02, 0.22, charP), 0, 0.36);
        ctx.fillStyle = palette.isLight ? palette.accent : palette.accent2;
        ctx.font = font;
        ctx.textAlign = "left";
        ctx.fillText(ch, gx + echoDx, y + echoDy);
        ctx.restore();
        ctx.globalAlpha = entryAlpha;
      }

      // Pass 2: Primary crisp character reveal with V15/V16/V27 spring overshoot, tracking-settle & micro-scale focus
      const centerIdx = (graphemes.length - 1) * 0.5;
      const settleDx =
        !reducedMotion && charP < 0.94 && graphemes.length > 1
          ? clamp((gi - centerIdx) * (1 - charEase) * Math.min(4.8, scaledPx * 0.095), -15, 15)
          : 0;
      // V27 Underdamped spring curve: glides gently into focus with a silky 1.07 -> 0.992 -> 1.0 settle
      const springRing =
        !reducedMotion && charP > 0.45 && charP < 0.99
          ? Math.sin(((charP - 0.45) / 0.54) * Math.PI) * Math.exp(-(charP - 0.45) * 3.2)
          : 0;
      const focusScale =
        !reducedMotion && charP < 0.99 ? 1 + (1 - charEase) * 0.068 - springRing * 0.012 : 1;
      const lockPopDy =
        !reducedMotion && charP > 0.48 && charP < 0.99
          ? -springRing * Math.min(4.0, scaledPx * 0.088)
          : 0;
      const needsCharXform = lockPopDy !== 0 || settleDx !== 0 || focusScale !== 1;
      if (needsCharXform) {
        ctx.save();
        const charCx = gx + slotW * 0.5;
        ctx.translate(charCx + settleDx, y + lockPopDy);
        if (focusScale !== 1) ctx.scale(focusScale, focusScale);
        ctx.translate(-charCx, -y);
      }
      perCharDraw({
        ch,
        gx,
        slotW,
        gi,
        total: graphemes.length,
        charP,
        charEase,
      });
      // V15 Per-character micro 4-point star glint at exact ascender lock-on peak
      if (!reducedMotion && charP > 0.68 && charP < 0.96 && ch.trim().length > 0 && gi % 2 === 0) {
        const sparkEnv = Math.sin(((charP - 0.68) / 0.28) * Math.PI);
        const sparkR = Math.min(4.4, scaledPx * 0.095) * sparkEnv;
        const sx = gx + slotW * 0.86;
        const sy = y - scaledPx * 0.36;
        ctx.save();
        ctx.globalAlpha = entryAlpha * sparkEnv * 0.72;
        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.moveTo(sx, sy - sparkR);
        ctx.lineTo(sx + sparkR * 0.26, sy - sparkR * 0.26);
        ctx.lineTo(sx + sparkR, sy);
        ctx.lineTo(sx + sparkR * 0.26, sy + sparkR * 0.26);
        ctx.lineTo(sx, sy + sparkR);
        ctx.lineTo(sx - sparkR * 0.26, sy + sparkR * 0.26);
        ctx.lineTo(sx - sparkR, sy);
        ctx.lineTo(sx - sparkR * 0.26, sy - sparkR * 0.26);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      if (needsCharXform) {
        ctx.restore();
      }
    }
    gx += slotW + trackPx * slotScale;
  }
  ctx.fillStyle = baseColor;
  ctx.globalAlpha = entryAlpha;
}

/**
 * Render a lyric line using true per-word `wordUnits` entrance & inline `heroKeyword` spotlight:
 * - No repetitive "big keyword above + same sentence below" duplication
 * - Each style renders true staggered per-character AE reveal physics + dual-pass chromatic echo,
 *   center-pivoted hero spring pop & skew snap, bespoke hero architectural framing, and dwell sheen.
 */
export function drawWordUnitKineticLine(
  rc: ArkPrototypeRenderContext,
  style: ArkArtStyleSpec,
  options: {
    text: string;
    heroWord: string;
    x: number;
    y: number;
    maxWidth: number;
    baseFontSize: number;
    align?: "left" | "center";
    heroScale?: number;
    lineUnits?: readonly TimedLyricUnit[];
  }
): void {
  const { ctx, palette, measureCache, t12, t60, boilFps, reducedMotion, node, audio } = rc;
  const rawSegments = resolveWordUnitProgresses(
    rc,
    options.text,
    options.heroWord,
    options.lineUnits
  );
  const layout = computeKineticLineSegmentBounds(ctx, measureCache, style, {
    segments: rawSegments,
    text: options.text,
    x: options.x,
    maxWidth: options.maxWidth,
    baseFontSize: options.baseFontSize,
    align: options.align,
    heroScale: options.heroScale,
    reducedMotion,
  });

  const stepIdx = Math.floor(t12 * clamp(boilFps ?? 12, 1, 60));
  const baseGlobalAlpha = Number.isFinite(ctx.globalAlpha) ? ctx.globalAlpha : 1;
  const beatFlare = reducedMotion ? 0 : clamp(audio.beatPulse, 0, 1);
  // Graceful departure feathering & gentle cinema lift during final 0.32s before node.tEnd
  const timeLeft =
    typeof rc.musicTime === "number" && Number.isFinite(node.tEnd) ? node.tEnd - rc.musicTime : 1;
  const departAlpha = reducedMotion ? 1 : smoothstep(0, 0.32, Math.max(0, timeLeft));
  const departLiftY = reducedMotion ? 0 : -(1 - departAlpha) * 5.2;

  ctx.save();
  if (departLiftY !== 0) {
    ctx.translate(0, departLiftY);
  }
  if (!reducedMotion && departAlpha < 0.999) {
    ctx.globalAlpha = baseGlobalAlpha * (0.76 + 0.24 * departAlpha);
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  let firstVisibleDrawn = false;
  const drawBaselineCutWipe = (cx: number, sw: number, spx: number, prog: number): void => {
    if (reducedMotion || prog <= 0.02 || prog >= 0.98 || sw <= 4) return;
    const cutP = smoothstep(0.02, 0.92, prog);
    const wy = options.y + spx * 0.52;
    ctx.save();
    ctx.strokeStyle = hexToRgba(palette.accent, (0.68 - cutP * 0.25) * departAlpha);
    ctx.lineWidth = ARK_LINE_WIDTHS.hairline * 1.45;
    ctx.beginPath();
    ctx.moveTo(cx, wy);
    ctx.lineTo(cx + sw * cutP, wy);
    ctx.stroke();
    ctx.restore();
  };

  try {
    for (let i = 0; i < layout.segments.length; i += 1) {
      const seg = layout.segments[i]!;
      const cursorX = seg.x;
      const segW = seg.width;
      const p = seg.progress;
      const scaledPx = seg.scaledPx;
      const drawFont = seg.font;
      const segTrack = seg.segTrack;
      const isSettled = reducedMotion || p >= 0.96;
      activeKineticSegHero = seg.isHero;
      activeKineticT60 = t60;
      activeKineticBeatFlare = beatFlare;
      activeKineticRevealP = p;
      activeKineticReducedMotion = reducedMotion;
      activeChorusWaveFn =
        isSettled && node.section === "chorus" && !reducedMotion && style.id !== 2
          ? (_ch, _cx, gi) => ({ dy: Math.sin(t60 * 2.8 - gi * 0.45) * 1.1 })
          : undefined;

      // BBL-03 (2): Black redaction bar peels right + staggered baseline reveal + double crimson rule
      if (style.id === 2) {
        drawBaselineCutWipe(cursorX, segW, scaledPx, p);
        if (p < 0.96) {
          const barH = scaledPx * 1.08;
          const peel = smoothstep(0.15, 0.96, p);
          ctx.fillStyle = palette.ink;
          ctx.fillRect(cursorX + segW * peel, options.y - barH * 0.5, segW * (1 - peel), barH);
        }
        if (p > 0.08) {
          const fillCol = seg.isHero ? palette.accent : palette.ink;
          if (isSettled) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(
              cursorX,
              options.y - options.baseFontSize,
              segW * smoothstep(0, 0.9, p),
              options.baseFontSize * 2
            );
            ctx.clip();
            drawSeparatedKineticText(
              ctx,
              measureCache,
              palette,
              drawFont,
              seg.text,
              cursorX,
              options.y,
              segTrack,
              scaledPx,
              fillCol
            );
            ctx.restore();
          } else {
            ctx.save();
            ctx.beginPath();
            ctx.rect(
              cursorX,
              options.y - scaledPx * 0.88,
              segW * smoothstep(0, 0.92, p),
              scaledPx * 1.76
            );
            ctx.clip();
            drawStaggeredCharReveal(
              ctx,
              measureCache,
              palette,
              drawFont,
              seg.text,
              cursorX,
              options.y,
              segW,
              segTrack,
              scaledPx,
              p,
              fillCol,
              reducedMotion,
              ({ ch, gx, charP, charEase }) => {
                ctx.globalAlpha = baseGlobalAlpha * smoothstep(0, 0.45, charP);
                drawSeparatedKineticText(
                  ctx,
                  measureCache,
                  palette,
                  drawFont,
                  ch,
                  gx,
                  options.y + (1 - charEase) * scaledPx * 0.34,
                  0,
                  scaledPx,
                  fillCol
                );
              }
            );
            ctx.restore();
          }

          // Museum-grade double crimson underline + archival corner ticks + light-safe dwell radiance pulse
          if (seg.isHero && p > 0.45) {
            const ruleP = smoothstep(0.45, 0.95, p);
            const ry = options.y + scaledPx * 0.5;
            const dwellPulse =
              (isSettled && !reducedMotion
                ? 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(t60 * 2.4 + i)) + beatFlare * 0.25
                : 1) * departAlpha;
            ctx.save();
            ctx.strokeStyle = hexToRgba(palette.accent, clamp(dwellPulse, 0.12, 1));
            ctx.lineWidth = 1.8 + (isSettled ? beatFlare * 0.7 : 0);
            ctx.beginPath();
            ctx.moveTo(cursorX, ry);
            ctx.lineTo(cursorX + segW * ruleP, ry);
            ctx.stroke();

            ctx.strokeStyle = hexToRgba(palette.accent, 0.72 * departAlpha);
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(cursorX, ry + 4.5);
            ctx.lineTo(cursorX + segW * ruleP, ry + 4.5);
            ctx.stroke();

            const tick = 5;
            const topY = options.y - scaledPx * 0.54;
            const botY = options.y + scaledPx * 0.58;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(cursorX - 4, topY + tick);
            ctx.lineTo(cursorX - 4, topY);
            ctx.lineTo(cursorX - 4 + tick, topY);
            ctx.moveTo(cursorX + segW + 4 - tick, botY);
            ctx.lineTo(cursorX + segW + 4, botY);
            ctx.lineTo(cursorX + segW + 4, botY - tick);
            ctx.stroke();
            ctx.restore();

            if (p > 0.5) {
              drawHeroWordArchitecturalFrame(
                ctx,
                style,
                palette,
                cursorX,
                options.y,
                segW,
                scaledPx,
                p,
                departAlpha,
                beatFlare,
                t60,
                reducedMotion
              );
            }
          }
        }
        continue;
      }

      if (p <= 0.01) {
        continue;
      }

      const eased = 1 - Math.pow(2, -10 * p);
      ctx.save();
      ctx.globalAlpha = baseGlobalAlpha * smoothstep(0, 0.45, p);

      // Center-pivoted hero elastic spring pop (1.18 -> 1.0) & velocity skew snap (-6° -> 0°)
      // on kinetic styles (0, 3, 4, 11), strictly clipped to segment bounds to guarantee zero overlap.
      const kineticHeroMotion =
        !reducedMotion &&
        seg.isHero &&
        p > 0.02 &&
        p < 0.96 &&
        (style.id === 0 || style.id === 3 || style.id === 4 || style.id === 11);
      if (kineticHeroMotion) {
        const springScale = clamp(
          1 + 0.18 * Math.exp(-5.5 * p) * Math.cos(p * Math.PI * 2.5),
          0.97,
          1.18
        );
        const skewRad = -0.1047 * (1 - smoothstep(0, 0.72, p));
        const segCx = cursorX + segW * 0.5;
        ctx.beginPath();
        ctx.rect(cursorX - 6, options.y - scaledPx * 0.96, segW + 12, scaledPx * 1.92);
        ctx.clip();
        ctx.translate(segCx, options.y);
        if (typeof ctx.transform === "function") {
          ctx.transform(springScale, 0, Math.tan(skewRad), springScale, 0, 0);
        } else {
          ctx.scale(springScale, springScale);
        }
        ctx.translate(-segCx, -options.y);
      }

      // PRTS-01 (0): Staggered per-character 12fps cipher decode lock + blinking terminal cursor
      if (style.id === 0) {
        const fillCol = seg.isHero ? palette.accent : palette.ink;
        if (!isSettled) {
          const origGraphemes = segmentLyricFilmGraphemes(seg.text);
          const decodedStr = decodeArkStreamText(origGraphemes, p, node.seed + i * 17, stepIdx);
          const decGraphemes = segmentLyricFilmGraphemes(decodedStr || seg.text);
          ctx.save();
          ctx.beginPath();
          ctx.rect(cursorX - 2, options.y - scaledPx * 0.9, segW + 4, scaledPx * 1.8);
          ctx.clip();
          drawStaggeredCharReveal(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segW,
            segTrack,
            scaledPx,
            p,
            fillCol,
            reducedMotion,
            ({ ch, gx, gi, charP, charEase }) => {
              const unlocked = charP >= 0.78;
              const drawCh = unlocked ? ch : (decGraphemes[gi] ?? ch);
              const charCol = unlocked ? fillCol : palette.accent;
              ctx.globalAlpha = baseGlobalAlpha * smoothstep(0, 0.35, charP);
              drawSeparatedKineticText(
                ctx,
                measureCache,
                palette,
                drawFont,
                drawCh,
                gx,
                options.y + (1 - charEase) * 14,
                0,
                scaledPx,
                charCol
              );
            }
          );
          ctx.restore();
        } else {
          drawSeparatedKineticText(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segTrack,
            scaledPx,
            fillCol
          );
        }
        if (p > 0.04 && p < 0.96 && !reducedMotion && Math.floor(t60 * 6) % 2 === 0) {
          ctx.fillStyle = palette.accent;
          ctx.fillRect(
            cursorX + segW + 2,
            options.y - scaledPx * 0.42,
            Math.max(4, scaledPx * 0.22),
            scaledPx * 0.84
          );
        }
      }
      // RL-02 (1): Engine 3 — Orbital Tracking Expand (+0.28em -> segTrack) + optical settle + crosshair glint
      else if (style.id === 1) {
        const fillCol = seg.isHero ? palette.accent : palette.ink;
        if (!isSettled) {
          const extraShift = (1 - eased) * scaledPx * 0.28;
          ctx.save();
          ctx.beginPath();
          ctx.rect(cursorX - 6, options.y - scaledPx * 0.82, segW + 12, scaledPx * 1.64);
          ctx.clip();
          drawStaggeredCharReveal(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segW,
            segTrack,
            scaledPx,
            p,
            fillCol,
            reducedMotion,
            ({ ch, gx, gi, total, charP, charEase }) => {
              const orbitalDx = total > 1 ? (gi - (total - 1) * 0.5) * extraShift * 0.45 : 0;
              ctx.globalAlpha = baseGlobalAlpha * smoothstep(0, 0.55, charP);
              drawSeparatedKineticText(
                ctx,
                measureCache,
                palette,
                drawFont,
                ch,
                gx + orbitalDx,
                options.y + (1 - charEase) * scaledPx * 0.32,
                0,
                scaledPx,
                fillCol
              );
            }
          );
          ctx.restore();
        } else {
          drawSeparatedKineticText(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segTrack,
            scaledPx,
            fillCol
          );
        }
        if ((seg.isHero || (p > 0.22 && p < 0.92)) && !reducedMotion) {
          const glintAlpha = (seg.isHero ? 0.72 + beatFlare * 0.28 : (1 - p) * 0.9) * departAlpha;
          drawRegistrationCross(
            ctx,
            cursorX + segW * (seg.isHero ? 1.0 : eased),
            options.y - (seg.isHero ? scaledPx * 0.45 : 0),
            9 + (seg.isHero ? beatFlare * 3 : 0),
            2.5,
            hexToRgba(palette.accent, glintAlpha),
            1.2
          );
        }
      }
      // EF-04 (3): Brutalist electric-volt (#FFE600) staggered drop-stamp + hard snap lock
      else if (style.id === 3) {
        const hardSnap = smoothstep(0, 0.52, p);
        const slapX = reducedMotion ? 0 : (1 - hardSnap) * 16;
        const slapY = reducedMotion ? 0 : (1 - hardSnap) * -8;
        const slotPad = layout.segments.length > 1 ? 6 : 24;
        ctx.save();
        ctx.beginPath();
        ctx.rect(cursorX - slotPad, options.y - scaledPx, segW + slotPad * 2, scaledPx * 2);
        ctx.clip();
        if (seg.isHero) {
          const boxH = scaledPx * 1.1;
          ctx.fillStyle = "#FFE600";
          ctx.fillRect(
            cursorX - 4 + slapX * 0.35,
            options.y - boxH * 0.5 + slapY * 0.35,
            segW + 8,
            boxH
          );
        }
        if (!isSettled) {
          const fillCol = seg.isHero ? "#15171A" : palette.ink;
          drawStaggeredCharReveal(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segW,
            segTrack,
            scaledPx,
            p,
            fillCol,
            reducedMotion,
            ({ ch, gx, charP, charEase }) => {
              const cSlapX = (1 - charEase) * 10;
              const cSlapY = (1 - charEase) * -14;
              ctx.globalAlpha = baseGlobalAlpha * smoothstep(0, 0.35, charP);
              if (!seg.isHero && charP < 0.78) {
                ctx.fillStyle = hexToRgba("#FFE600", 0.58 * (1 - charEase));
                drawTrackedText(
                  ctx,
                  measureCache,
                  drawFont,
                  ch,
                  gx + cSlapX + 3,
                  options.y + cSlapY + 3,
                  0,
                  scaledPx,
                  "left"
                );
              }
              if (seg.isHero) {
                ctx.fillStyle = "#15171A";
                drawTrackedText(
                  ctx,
                  measureCache,
                  drawFont,
                  ch,
                  gx + cSlapX,
                  options.y + cSlapY,
                  0,
                  scaledPx,
                  "left"
                );
              } else {
                drawSeparatedKineticText(
                  ctx,
                  measureCache,
                  palette,
                  drawFont,
                  ch,
                  gx + cSlapX,
                  options.y + cSlapY,
                  0,
                  scaledPx,
                  palette.ink
                );
              }
            }
          );
        } else if (seg.isHero) {
          ctx.fillStyle = "#15171A";
          drawTrackedText(
            ctx,
            measureCache,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segTrack,
            scaledPx,
            "left"
          );
        } else {
          drawSeparatedKineticText(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segTrack,
            scaledPx,
            palette.ink
          );
        }
        ctx.restore();
      }
      // SRC-04 (4): Engine 5 — Split-Shear Cinema Cut (±5px -> 0px slice lock) + crimson razor cut
      else if (style.id === 4) {
        const fillCol = seg.isHero ? palette.accent : palette.ink;
        const slotPad = layout.segments.length > 1 ? 6 : 24;
        const shearPx = reducedMotion ? 0 : (1 - eased) * 5;
        const halfH = scaledPx * 0.78;

        if (!isSettled) {
          // Upper slice (+5px -> 0px)
          ctx.save();
          ctx.beginPath();
          ctx.rect(cursorX - slotPad, options.y - halfH, segW + slotPad * 2, halfH);
          ctx.clip();
          drawStaggeredCharReveal(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX + shearPx,
            options.y,
            segW,
            segTrack,
            scaledPx,
            p,
            fillCol,
            reducedMotion,
            ({ ch, gx, charP }) => {
              ctx.globalAlpha = baseGlobalAlpha * smoothstep(0.08, 0.62, charP);
              drawSeparatedKineticText(
                ctx,
                measureCache,
                palette,
                drawFont,
                ch,
                gx,
                options.y,
                0,
                scaledPx,
                fillCol
              );
            }
          );
          ctx.restore();

          // Lower slice (-5px -> 0px)
          ctx.save();
          ctx.beginPath();
          ctx.rect(cursorX - slotPad, options.y, segW + slotPad * 2, halfH);
          ctx.clip();
          drawStaggeredCharReveal(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX - shearPx,
            options.y,
            segW,
            segTrack,
            scaledPx,
            p,
            fillCol,
            reducedMotion,
            ({ ch, gx, charP }) => {
              ctx.globalAlpha = baseGlobalAlpha * smoothstep(0.08, 0.62, charP);
              drawSeparatedKineticText(
                ctx,
                measureCache,
                palette,
                drawFont,
                ch,
                gx,
                options.y,
                0,
                scaledPx,
                fillCol
              );
            }
          );
          ctx.restore();
        } else {
          drawSeparatedKineticText(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segTrack,
            scaledPx,
            fillCol
          );
        }

        if (p < 0.88 && !reducedMotion) {
          ctx.strokeStyle = hexToRgba(palette.accent, 0.82 * (1 - p * 0.85));
          ctx.lineWidth = ARK_LINE_WIDTHS.rule;
          ctx.beginPath();
          ctx.moveTo(cursorX - 6, options.y);
          ctx.lineTo(cursorX + segW + 6, options.y);
          ctx.stroke();
        }
        if (!firstVisibleDrawn && seg.text.trim().length > 0) {
          firstVisibleDrawn = true;
          ctx.fillStyle = palette.accent;
          ctx.fillRect(cursorX - 8, options.y - scaledPx * 0.45, 2.5, scaledPx * 0.9);
        }
      }
      // YAN-05 (5): Engine 4 — Brush-Stroke Vertical Wipe + vermilion brush arc & seal pulse (strictly 1 fillRect!)
      else if (style.id === 5) {
        const bloomAlpha = smoothstep(0, 0.68, p);
        ctx.globalAlpha = baseGlobalAlpha * bloomAlpha;

        if (seg.isHero && p > 0.35) {
          const boxH = scaledPx * 1.12;
          ctx.fillStyle = palette.accent;
          ctx.fillRect(cursorX - 4, options.y - boxH * 0.5, segW + 8, boxH);
          // Subtle breathing outer cinnabar seal stroke pulse (stroke only, ZERO extra fillRect!)
          if (!reducedMotion) {
            const sealBreath = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t60 * 2.4 + i));
            ctx.strokeStyle = hexToRgba(palette.accent, sealBreath * departAlpha);
            ctx.lineWidth = 1.1;
            ctx.strokeRect(cursorX - 6.5, options.y - boxH * 0.5 - 2.5, segW + 13, boxH + 5);
          }
        }

        const fillCol = seg.isHero ? "#FAF9F6" : palette.ink;
        if (!isSettled) {
          // Top-to-bottom calligraphy brush-stroke vertical clip wipe
          const wipeH = scaledPx * 1.68 * eased;
          ctx.save();
          ctx.beginPath();
          ctx.rect(cursorX - 8, options.y - scaledPx * 0.84, segW + 16, wipeH);
          ctx.clip();
          drawStaggeredCharReveal(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segW,
            segTrack,
            scaledPx,
            p,
            fillCol,
            reducedMotion,
            ({ ch, gx, slotW, charP, charEase }) => {
              const cScale = lerp(1.14, 1.0, charEase);
              const cCx = gx + slotW * 0.5;
              if (cScale > 1.01) {
                ctx.save();
                ctx.translate(cCx, options.y);
                ctx.scale(cScale, cScale);
                ctx.translate(-cCx, -options.y);
                ctx.globalAlpha = baseGlobalAlpha * smoothstep(0, 0.6, charP) * 0.24;
                ctx.fillStyle = fillCol;
                drawTrackedText(
                  ctx,
                  measureCache,
                  drawFont,
                  ch,
                  gx,
                  options.y,
                  0,
                  scaledPx,
                  "left"
                );
                ctx.restore();
              }
              ctx.globalAlpha = baseGlobalAlpha * smoothstep(0, 0.65, charP);
              drawSeparatedKineticText(
                ctx,
                measureCache,
                palette,
                drawFont,
                ch,
                gx,
                options.y,
                0,
                scaledPx,
                fillCol
              );
            }
          );
          ctx.restore();

          // Vermilion brush arc sweeping beneath ink stroke
          ctx.strokeStyle = hexToRgba(palette.accent, 0.68 * (1 - p * 0.45));
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(cursorX, options.y + scaledPx * 0.58);
          ctx.quadraticCurveTo(
            cursorX + segW * 0.5 * eased,
            options.y + scaledPx * 0.68,
            cursorX + segW * eased,
            options.y + scaledPx * 0.54
          );
          ctx.stroke();
        } else {
          drawSeparatedKineticText(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segTrack,
            scaledPx,
            fillCol
          );
        }
      }
      // LTR-06 (6): Center-outward radiant gold + hollow-stroke-to-solid flash + cobalt rubric rule
      else if (style.id === 6) {
        const segCx = cursorX + segW * 0.5;
        const fillCol = seg.isHero ? palette.accent : palette.ink;
        if (!isSettled) {
          const graphemes = segmentLyricFilmGraphemes(seg.text);
          const trackPx = Math.abs(segTrack) > 0.015 ? segTrack * scaledPx : 0;
          const gWidths = graphemes.map((g) => measureCached(ctx, measureCache, drawFont, g));
          const rawSum =
            gWidths.reduce((s, w) => s + w, 0) + Math.max(0, graphemes.length - 1) * trackPx;
          const slotScale = rawSum > 0 ? segW / rawSum : 1;
          const midIdx = (graphemes.length - 1) * 0.5;
          let gx = cursorX;
          for (let gi = 0; gi < graphemes.length; gi += 1) {
            const ch = graphemes[gi] ?? "";
            const slotW = (gWidths[gi] ?? scaledPx * 0.55) * slotScale;
            const radialNorm =
              graphemes.length > 1 ? Math.abs(gi - midIdx) / Math.max(1, midIdx) : 0;
            const charDelay = radialNorm * 0.42;
            const charP = clamp((p - charDelay) / 0.58, 0, 1);
            const charEase = 1 - Math.pow(2, -10 * charP);
            if (ch && charP > 0.01) {
              if (charP < 0.72) {
                ctx.save();
                ctx.font = drawFont;
                ctx.textAlign = "left";
                ctx.fillStyle = hexToRgba(palette.accent, 0.42 * (1 - charP * 0.5));
                ctx.fillText(ch, gx, options.y + (1 - charEase) * -8);
                ctx.restore();
              }
              if (charP > 0.22) {
                ctx.globalAlpha = baseGlobalAlpha * smoothstep(0.22, 0.78, charP);
                drawSeparatedKineticText(
                  ctx,
                  measureCache,
                  palette,
                  drawFont,
                  ch,
                  gx,
                  options.y + (1 - charEase) * -8,
                  0,
                  scaledPx,
                  fillCol
                );
              }
            }
            gx += slotW + trackPx * slotScale;
          }
        } else {
          if (seg.isHero) {
            ctx.save();
            ctx.font = drawFont;
            ctx.textAlign = "left";
            ctx.fillStyle = hexToRgba(palette.accent, 0.26);
            ctx.fillText(seg.text, cursorX + 1.5, options.y + 1.2);
            ctx.restore();
          }
          drawSeparatedKineticText(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segTrack,
            scaledPx,
            fillCol
          );
        }

        if (seg.isHero) {
          const ruleHalf = segW * 0.5 * eased;
          const dwellGlow =
            isSettled && !reducedMotion
              ? 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(t60 * 2.3 + i)) + beatFlare * 0.25
              : 1;
          ctx.strokeStyle = hexToRgba(palette.accent2, clamp(dwellGlow, 0.6, 1));
          ctx.lineWidth = ARK_LINE_WIDTHS.rule * (1.4 + (isSettled ? beatFlare * 0.5 : 0));
          ctx.beginPath();
          ctx.moveTo(segCx - ruleHalf, options.y + scaledPx * 0.62);
          ctx.lineTo(segCx + ruleHalf, options.y + scaledPx * 0.62);
          ctx.stroke();
        }
      }
      // KJR-08 (8): Staggered frost-facet rise reveal + alpine cyan hero seal frame (light-safe)
      else if (style.id === 8) {
        const fillCol = seg.isHero ? palette.accent : palette.ink;
        ctx.save();
        ctx.beginPath();
        ctx.rect(cursorX - 6, options.y - scaledPx * 0.85, segW + 12, scaledPx * 1.7);
        ctx.clip();
        if (!isSettled) {
          drawStaggeredCharReveal(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segW,
            segTrack,
            scaledPx,
            p,
            fillCol,
            reducedMotion,
            ({ ch, gx, charP, charEase }) => {
              ctx.globalAlpha = baseGlobalAlpha * smoothstep(0, 0.5, charP);
              drawSeparatedKineticText(
                ctx,
                measureCache,
                palette,
                drawFont,
                ch,
                gx,
                options.y + (1 - charEase) * scaledPx * 0.52,
                0,
                scaledPx,
                fillCol
              );
            }
          );
        } else {
          drawSeparatedKineticText(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segTrack,
            scaledPx,
            fillCol
          );
        }
        ctx.restore();

        if (seg.isHero && p > 0.4) {
          // V19 Delicate alpine calligraphic underline + twin diamond frost-sparks (ZERO red rectangular strokeRect box!)
          const ruleP = smoothstep(0.4, 0.94, p);
          const dwellPulse =
            isSettled && !reducedMotion
              ? 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(t60 * 2.2 + i)) + beatFlare * 0.22
              : 1;
          drawCalligraphicBrushDivider(
            ctx,
            cursorX + segW * 0.5,
            options.y + scaledPx * 0.52,
            (segW + 12) * ruleP,
            palette.accent2,
            palette.accent,
            t60,
            clamp(dwellPulse, 0.55, 0.95) * departAlpha
          );
        }
      }
      // VIC-09 (9): Gilded velvet curtain wipe + hollow-stroke-to-solid flash + brass filigree underline
      else if (style.id === 9) {
        const fillCol = seg.isHero ? palette.accent : palette.ink;
        if (!isSettled) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(
            cursorX - 6,
            options.y - scaledPx,
            (segW + 12) * Math.max(0.2, eased),
            scaledPx * 2
          );
          ctx.clip();
          drawStaggeredCharReveal(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segW,
            segTrack,
            scaledPx,
            p,
            fillCol,
            reducedMotion,
            ({ ch, gx, charP, charEase }) => {
              const dy = (1 - charEase) * 8;
              if (charP < 0.68) {
                ctx.save();
                ctx.font = drawFont;
                ctx.textAlign = "left";
                ctx.fillStyle = hexToRgba(palette.accent, 0.42);
                ctx.fillText(ch, gx, options.y + dy);
                ctx.restore();
              }
              if (charP > 0.24) {
                ctx.globalAlpha = baseGlobalAlpha * smoothstep(0.24, 0.75, charP);
                drawSeparatedKineticText(
                  ctx,
                  measureCache,
                  palette,
                  drawFont,
                  ch,
                  gx,
                  options.y + dy,
                  0,
                  scaledPx,
                  fillCol
                );
              }
            }
          );
          ctx.restore();
        } else {
          drawSeparatedKineticText(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segTrack,
            scaledPx,
            fillCol
          );
        }

        if (seg.isHero) {
          const ry = options.y + scaledPx * 0.54;
          ctx.strokeStyle = palette.accent;
          ctx.lineWidth = 1.6 + (isSettled ? beatFlare * 0.6 : 0);
          ctx.beginPath();
          ctx.moveTo(cursorX, ry);
          ctx.lineTo(cursorX + segW * eased, ry);
          ctx.stroke();
          ctx.fillStyle = palette.accent2;
          ctx.beginPath();
          ctx.arc(cursorX + segW * eased, ry, 2.4 + beatFlare * 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // SAM-10 (10): Engine 4 — Brush-Stroke Vertical Wipe + aurora brush arc & seal pulse
      else if (style.id === 10) {
        const waveX = lerp(cursorX - 28, cursorX + segW + 28, eased);
        const baseColor = seg.isHero ? palette.accent : palette.ink;
        if (!isSettled) {
          const wipeH = scaledPx * 1.68 * eased;
          ctx.save();
          ctx.beginPath();
          ctx.rect(cursorX - 6, options.y - scaledPx * 0.84, segW + 12, wipeH);
          ctx.clip();
          drawStaggeredCharReveal(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segW,
            segTrack,
            scaledPx,
            p,
            baseColor,
            reducedMotion,
            ({ ch, gx, slotW, gi, charP, charEase }) => {
              const charCx = gx + slotW * 0.5;
              const dist = Math.abs(charCx - waveX);
              const col =
                dist < 44 || charP < 0.75
                  ? gi % 2 === 0
                    ? palette.accent
                    : palette.accent2
                  : baseColor;
              const dy = (1 - charEase) * 10 + Math.sin(charCx * 0.06 + t60 * 3) * 4 * (1 - charP);
              ctx.globalAlpha = baseGlobalAlpha * smoothstep(0, 0.55, charP);
              drawSeparatedKineticText(
                ctx,
                measureCache,
                palette,
                drawFont,
                ch,
                gx,
                options.y + dy,
                0,
                scaledPx,
                col
              );
            }
          );
          ctx.restore();
          ctx.strokeStyle = hexToRgba(palette.accent, 0.65 * (1 - p * 0.4));
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cursorX, options.y + scaledPx * 0.58);
          ctx.quadraticCurveTo(
            cursorX + segW * 0.5 * eased,
            options.y + scaledPx * 0.68,
            cursorX + segW * eased,
            options.y + scaledPx * 0.54
          );
          ctx.stroke();
        } else {
          drawSeparatedKineticText(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segTrack,
            scaledPx,
            baseColor
          );
        }
      }
      // KZM-11 (11): Engine 2 — Cipher-Lock Mechanical Slam + neon velocity bar on hero
      else if (style.id === 11) {
        const slotPad = layout.segments.length > 1 ? 6 : 24;
        const fillCol = seg.isHero ? palette.accent : palette.ink;
        ctx.save();
        ctx.beginPath();
        ctx.rect(cursorX - slotPad, options.y - scaledPx, segW + slotPad * 2, scaledPx * 2);
        ctx.clip();
        if (seg.isHero && p > 0.25) {
          const dashX = reducedMotion ? 0 : (1 - smoothstep(0, 0.5, p)) * -22;
          ctx.fillStyle = hexToRgba(palette.accent2, 0.3);
          ctx.fillRect(
            cursorX - 6 + dashX,
            options.y - scaledPx * 0.48,
            segW + 12,
            scaledPx * 0.96
          );
          ctx.fillStyle = palette.accent;
          ctx.fillRect(cursorX - 6 + dashX, options.y + scaledPx * 0.46, (segW + 12) * eased, 3);
        }
        if (!isSettled) {
          drawStaggeredCharReveal(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segW,
            segTrack,
            scaledPx,
            p,
            fillCol,
            reducedMotion,
            ({ ch, gx, charP, charEase }) => {
              const dx = (1 - charEase) * -22;
              ctx.globalAlpha = baseGlobalAlpha * smoothstep(0, 0.4, charP);
              if (charP < 0.72) {
                drawSeparatedKineticText(
                  ctx,
                  measureCache,
                  palette,
                  drawFont,
                  ch,
                  gx + dx - 4,
                  options.y,
                  0,
                  scaledPx,
                  palette.accent2
                );
              }
              drawSeparatedKineticText(
                ctx,
                measureCache,
                palette,
                drawFont,
                ch,
                gx + dx,
                options.y,
                0,
                scaledPx,
                fillCol
              );
            }
          );
        } else {
          drawSeparatedKineticText(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segTrack,
            scaledPx,
            fillCol
          );
        }
        ctx.restore();
      }
      // AEG-07 (7): Engine 3 — Orbital Tracking Expand (+0.28em -> segTrack) + sonar wavefront settle
      else {
        const waveX = lerp(cursorX - 24, cursorX + segW + 24, eased);
        const baseColor = seg.isHero ? palette.accent : palette.ink;
        if (!isSettled) {
          const extraShift = (1 - eased) * scaledPx * 0.28;
          ctx.save();
          ctx.beginPath();
          ctx.rect(cursorX - 6, options.y - scaledPx * 0.84, segW + 12, scaledPx * 1.68);
          ctx.clip();
          drawStaggeredCharReveal(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segW,
            segTrack,
            scaledPx,
            p,
            baseColor,
            reducedMotion,
            ({ ch, gx, slotW, gi, total, charP, charEase }) => {
              const charCx = gx + slotW * 0.5;
              const dist = charCx - waveX;
              const orbitalDx = total > 1 ? (gi - (total - 1) * 0.5) * extraShift * 0.45 : 0;
              let col = baseColor;
              let dy = (1 - charEase) * 6;
              if (Math.abs(dist) <= 34 || charP < 0.75) {
                col = palette.accent;
                dy += Math.sin(dist * 0.09) * 3.2 * (1 - charP);
              } else if (dist > 34) {
                col = hexToRgba(palette.muted, 0.45);
              }
              ctx.globalAlpha = baseGlobalAlpha * smoothstep(0, 0.45, charP);
              drawSeparatedKineticText(
                ctx,
                measureCache,
                palette,
                drawFont,
                ch,
                gx + orbitalDx,
                options.y + dy,
                0,
                scaledPx,
                col
              );
            }
          );
          ctx.restore();
        } else {
          drawSeparatedKineticText(
            ctx,
            measureCache,
            palette,
            drawFont,
            seg.text,
            cursorX,
            options.y,
            segTrack,
            scaledPx,
            baseColor
          );
        }
        if (p > 0.05 && p < 0.94 && !reducedMotion) {
          ctx.strokeStyle = hexToRgba(palette.accent, 0.72 * (1 - p * 0.6));
          ctx.lineWidth = ARK_LINE_WIDTHS.rule;
          ctx.beginPath();
          ctx.moveTo(waveX, options.y - scaledPx * 0.56);
          ctx.lineTo(waveX, options.y + scaledPx * 0.56);
          ctx.stroke();
        }
      }

      // Active singing vocal frontier indicator (`0.05 < p < 0.96`), stroke/arc only (zero extra fillRect!)
      if (p > 0.05 && p < 0.96 && !reducedMotion && seg.text.trim().length > 0) {
        const frontierX = cursorX + segW * clamp(p, 0, 1);
        const railY = options.y + scaledPx * 0.58;
        ctx.strokeStyle = hexToRgba(palette.accent, 0.76 * departAlpha);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cursorX, railY);
        ctx.lineTo(frontierX, railY);
        ctx.stroke();
        ctx.fillStyle = hexToRgba(palette.accent, departAlpha);
        ctx.beginPath();
        ctx.arc(frontierX, railY, 2.2 + beatFlare * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Living dwell animations once settled (`p >= 0.96`): light-safe clipped hero sheen + dwell rule
      if (isSettled && !reducedMotion && seg.isHero && segW > 6 && departAlpha > 0.02) {
        const cycle = (t60 * 0.34 + (node.seed + i * 19) * 0.11) % 1;
        if (cycle < 0.38) {
          const sweepP = cycle / 0.38;
          const sheenX = lerp(cursorX - 24, cursorX + segW + 24, sweepP);
          const sheenW = Math.max(14, Math.min(34, segW * 0.24));
          const boxH = scaledPx * 1.14;
          ctx.save();
          ctx.beginPath();
          ctx.rect(cursorX - 4, options.y - boxH * 0.5, segW + 8, boxH);
          ctx.clip();
          ctx.fillStyle = palette.isLight
            ? hexToRgba(palette.accent, 0.12 * departAlpha)
            : `rgba(255, 255, 255, ${(0.19 * departAlpha).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(sheenX, options.y - boxH * 0.5);
          ctx.lineTo(sheenX + sheenW, options.y - boxH * 0.5);
          ctx.lineTo(sheenX + sheenW - 14, options.y + boxH * 0.5);
          ctx.lineTo(sheenX - 14, options.y + boxH * 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        // Continuous subtle dwell progress underline rule (zero fillRect, strictly stroke)
        const ry = options.y + scaledPx * 0.54;
        const dwellAlpha =
          (0.24 + 0.22 * (0.5 + 0.5 * Math.sin(t60 * 2.1 + i)) + beatFlare * 0.38) * departAlpha;
        ctx.strokeStyle = hexToRgba(palette.accent, clamp(dwellAlpha, 0.05, 0.92));
        ctx.lineWidth = 0.9 + beatFlare * 0.8;
        ctx.beginPath();
        ctx.moveTo(cursorX, ry);
        ctx.lineTo(cursorX + segW, ry);
        ctx.stroke();

        // V12 AE-grade travelling 4-point diamond glint (✦) along settled hero underline (polygon fill, zero fillRect)
        if (!rc.reducedMotion && segW >= 18) {
          const glintPhase = (t60 * 0.42 + node.seed * 0.07 + i * 0.27) % 1;
          const glintX = cursorX + segW * glintPhase;
          const glintEdgeFade = Math.sin(glintPhase * Math.PI);
          const glintR = 2.6 + beatFlare * 2.2;
          const glintAlpha = (0.34 + beatFlare * 0.48) * glintEdgeFade * departAlpha;
          if (glintAlpha > 0.04) {
            ctx.fillStyle = hexToRgba(palette.accent, clamp(glintAlpha, 0.04, 0.94));
            ctx.beginPath();
            ctx.moveTo(glintX, ry - glintR);
            ctx.lineTo(glintX + glintR * 0.48, ry - glintR * 0.48);
            ctx.lineTo(glintX + glintR * 1.45, ry);
            ctx.lineTo(glintX + glintR * 0.48, ry + glintR * 0.48);
            ctx.lineTo(glintX, ry + glintR);
            ctx.lineTo(glintX - glintR * 0.48, ry + glintR * 0.48);
            ctx.lineTo(glintX - glintR * 1.45, ry);
            ctx.lineTo(glintX - glintR * 0.48, ry - glintR * 0.48);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      // Animated baseline cutting-hairline wipe synced to word reveal
      drawBaselineCutWipe(cursorX, segW, scaledPx, p);

      ctx.restore();
      ctx.globalAlpha = baseGlobalAlpha;

      // Bespoke hero word architectural framing (unclipped, zero fillRect, feathered on departure)
      if (seg.isHero && p > 0.5) {
        drawHeroWordArchitecturalFrame(
          ctx,
          style,
          palette,
          cursorX,
          options.y,
          segW,
          scaledPx,
          p,
          departAlpha,
          beatFlare,
          t60,
          reducedMotion
        );
      }
    }
  } finally {
    activeKineticSegHero = false;
    activeChorusWaveFn = undefined;
  }

  ctx.globalAlpha = baseGlobalAlpha;
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Primitive 3: Horizontal / 45° Split-Slice Kinetic Type
// ---------------------------------------------------------------------------

export function drawSplitSliceKineticText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  fillColor: string,
  outlineColor: string,
  maxWidth: number,
  sliceOffsetPx: number,
  fontHeightApprox: number
): void {
  const halfH = fontHeightApprox * 0.82;
  ctx.save();
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Top half: solid crisp glyph shifted +sliceOffsetPx
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - maxWidth * 0.6, y - halfH, maxWidth * 1.2, halfH);
  ctx.clip();
  ctx.fillStyle = fillColor;
  ctx.fillText(text, x + sliceOffsetPx, y, maxWidth);
  ctx.restore();

  // Bottom half: hairline architectural outline shifted -sliceOffsetPx
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - maxWidth * 0.6, y, maxWidth * 1.2, halfH);
  ctx.clip();
  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = 1.6;
  ctx.strokeText(text, x - sliceOffsetPx, y, maxWidth);
  ctx.restore();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Primitive 4: Type-as-Mask Image Cutout (Zero Per-Frame GC Scratch Reuse)
// ---------------------------------------------------------------------------

export function drawTypeAsMaskCutout(
  rc: ArkPrototypeRenderContext,
  style: ArkArtStyleSpec,
  options: {
    text: string;
    x: number;
    y: number;
    boxW: number;
    boxH: number;
    fontSize: number;
    coverPlate: HTMLCanvasElement | null;
    parallaxShiftX: number;
  }
): void {
  const { ctx, palette, typeMaskCanvas, audio, t60, node } = rc;
  const cjk = isCjkDominant(options.text);
  const { fontWeightHero } = resolveStyleTypographyParams(style);
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    options.fontSize,
    fontWeightHero,
    !cjk && style.fontItalicHero
  );

  // Use single reusable scratch canvas (<= 960x400) for `source-in` image fill inside glyph strokes
  const maskW = clamp(Math.round(options.boxW), 120, 960);
  const maskH = clamp(Math.round(options.boxH), 80, 400);

  if (typeMaskCanvas && typeof document !== "undefined") {
    if (typeMaskCanvas.width !== maskW || typeMaskCanvas.height !== maskH) {
      typeMaskCanvas.width = maskW;
      typeMaskCanvas.height = maskH;
    }
    const mctx = typeMaskCanvas.getContext("2d");
    if (
      mctx &&
      typeof mctx.drawImage === "function" &&
      typeof mctx.fillText === "function" &&
      typeof mctx.clearRect === "function"
    ) {
      try {
        mctx.setTransform(1, 0, 0, 1, 0, 0);
        mctx.globalCompositeOperation = "source-over";
        mctx.clearRect(0, 0, maskW, maskH);

        // 1. Stamp glyph mask
        mctx.font = font;
        mctx.textAlign = "center";
        mctx.textBaseline = "middle";
        mctx.fillStyle = "#FFFFFF";
        mctx.fillText(options.text, maskW * 0.5, maskH * 0.5, maskW - 24);

        // 2. Fill inside glyph strokes with zero-stretch cropped cover plate or architectural artwork
        mctx.globalCompositeOperation = "source-in";
        if (options.coverPlate) {
          drawCoverImageCropped(
            mctx,
            options.coverPlate,
            options.parallaxShiftX - 18,
            -18,
            maskW + 36,
            maskH + 36,
            { focalX: 0.5, focalY: 0.5, zoom: 1.05 }
          );
        } else {
          drawArchitecturalStyleArtwork(mctx, 0, 0, maskW, maskH, style, node.seed, audio, t60);
        }

        // Composite cutout onto main canvas + crisp hairline outline
        ctx.drawImage(
          typeMaskCanvas,
          options.x - options.boxW * 0.5,
          options.y - options.boxH * 0.5,
          options.boxW,
          options.boxH
        );
        ctx.save();
        ctx.font = font;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.strokeStyle = hexToRgba(palette.accent, 0.82);
        ctx.lineWidth = 1.6;
        ctx.strokeText(options.text, options.x, options.y, options.boxW - 24);
        ctx.restore();
        return;
      } catch {
        // Fallback to clean outlined display text below
      }
    }
  }

  // Fallback for environments without 2D offscreen compositing
  ctx.save();
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = hexToRgba(palette.accent, 0.28);
  ctx.fillText(options.text, options.x, options.y, options.boxW - 24);
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 1.8;
  ctx.strokeText(options.text, options.x, options.y, options.boxW - 24);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Primitive 5: Style-Native Bilingual Lockup (Zero Uniform MONO Footer)
// ---------------------------------------------------------------------------

export function drawStyleNativeBilingualLockup(
  ctx: CanvasRenderingContext2D,
  style: ArkArtStyleSpec,
  translation: string,
  x: number,
  y: number,
  maxWidth: number,
  align: "left" | "center" | "right",
  nodeIndex: number,
  overrideColor?: string,
  revealProgress = 1,
  t60 = 0
): void {
  if (!translation.trim()) return;
  const subP = smoothstep(0.14, 0.86, clamp(revealProgress, 0, 1));
  if (subP <= 0.01) return;
  const slideY = (1 - subP) * 5;
  const drawY = y + slideY;
  const breathe = 0.78 + 0.22 * (0.5 + 0.5 * Math.sin(t60 * 2.2 + nodeIndex));
  ctx.save();
  ctx.globalAlpha *= subP;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  const idxTag = String(nodeIndex + 1).padStart(2, "0");
  const frameKind: string = style.frameKind;

  switch (frameKind) {
    case "siracusa-noir": {
      ctx.font = buildArkFont("LATIN_EDITORIAL", ARK_TYPE_SCALE.T4 * 0.94, 400, true);
      ctx.strokeStyle = "rgba(9, 9, 11, 0.72)";
      ctx.lineWidth = 3.0;
      ctx.strokeText(translation, x, drawY, maxWidth);
      ctx.fillStyle = overrideColor ?? hexToRgba(style.ink, 0.86);
      ctx.fillText(translation, x, drawY, maxWidth);
      break;
    }
    case "babel-folio": {
      ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T5 * 0.9, 500);
      const label = `[NOTE.${idxTag}] ${translation}`;
      const lineW = Math.min(maxWidth, Math.max(120, ctx.measureText(label).width)) * subP;
      const rx0 = align === "center" ? x - lineW * 0.5 : align === "right" ? x - lineW : x;
      ctx.strokeStyle = overrideColor ?? hexToRgba(style.ink, 0.34 * breathe);
      ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
      ctx.beginPath();
      ctx.moveTo(rx0, drawY - 13);
      ctx.lineTo(rx0 + lineW, drawY - 13);
      ctx.stroke();
      ctx.fillStyle = overrideColor ?? style.muted;
      ctx.fillText(label, x, drawY, maxWidth);
      break;
    }
    case "yan-cartography": {
      ctx.font = buildArkFont("CJK_ELEGANT", ARK_TYPE_SCALE.T4 * 0.86, 400);
      const label = `注 · ${translation}`;
      const tw = Math.min(maxWidth, ctx.measureText(label).width);
      const bx = align === "center" ? x - tw * 0.5 - 10 : align === "right" ? x - tw - 10 : x - 10;
      ctx.strokeStyle = hexToRgba(style.accent, breathe);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx + 4, drawY - 9);
      ctx.lineTo(bx, drawY - 9);
      ctx.lineTo(bx, drawY + 9);
      ctx.lineTo(bx + 4, drawY + 9);
      ctx.stroke();
      ctx.fillStyle = overrideColor ?? hexToRgba(style.accent2, 0.9);
      ctx.fillText(label, x, drawY, maxWidth);
      break;
    }
    case "laterano-liturgical": {
      ctx.font = buildArkFont("LATIN_EDITORIAL", ARK_TYPE_SCALE.T4 * 0.92, 600, true);
      const tw = Math.min(maxWidth - 28, ctx.measureText(translation).width);
      const cx = align === "center" ? x : align === "right" ? x - tw * 0.5 : x + tw * 0.5;
      ctx.fillStyle = overrideColor ?? style.accent2;
      ctx.fillText(translation, x, drawY, Math.max(40, maxWidth - 28));
      // Flank with tiny 45° gold diamonds
      ctx.fillStyle = hexToRgba(style.accent, breathe);
      for (const dx of [cx - tw * 0.5 - 12, cx + tw * 0.5 + 12]) {
        ctx.beginPath();
        ctx.moveTo(dx, drawY - 3.5);
        ctx.lineTo(dx + 3.5, drawY);
        ctx.lineTo(dx, drawY + 3.5);
        ctx.lineTo(dx - 3.5, drawY);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case "apollo-orbital": {
      ctx.font = buildArkFont("LATIN_WIDE", ARK_TYPE_SCALE.T5 * 0.88, 500);
      const label = `[TRJ.${idxTag}] ${translation.toUpperCase()}`;
      ctx.fillStyle = overrideColor ?? style.muted;
      ctx.fillText(label, x, drawY, maxWidth);
      break;
    }
    case "endfield-industrial": {
      ctx.font = buildArkFont("LATIN_TECH", ARK_TYPE_SCALE.T5 * 0.94, 700);
      const label = `[SYS:${idxTag}] ${translation.toUpperCase()}`;
      if (align === "left") {
        // Tapered diamond-bevel spear instead of flat rectangle
        const spearH = 14 * subP;
        ctx.fillStyle = style.accent;
        ctx.beginPath();
        ctx.moveTo(x - 10, drawY - spearH * 0.5);
        ctx.lineTo(x - 6, drawY - spearH * 0.28);
        ctx.lineTo(x - 6, drawY + spearH * 0.28);
        ctx.lineTo(x - 10, drawY + spearH * 0.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = overrideColor ?? hexToRgba(style.ink, 0.82);
      ctx.fillText(label, x, drawY, maxWidth);
      break;
    }
    case "aegir-abyssal": {
      ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T5 * 0.9, 500);
      const label = `DEPTH // ${translation}`;
      ctx.fillStyle = overrideColor ?? hexToRgba(style.accent, 0.82);
      ctx.fillText(label, x, drawY, maxWidth);
      break;
    }
    case "kjerag-glacier": {
      ctx.font = buildArkFont("LATIN_EDITORIAL", ARK_TYPE_SCALE.T4 * 0.88, 500);
      const label = `KJR · ${translation}`;
      ctx.fillStyle = overrideColor ?? style.muted;
      ctx.fillText(label, x, drawY, maxWidth);
      break;
    }
    case "victoria-brass": {
      ctx.font = buildArkFont("LATIN_EDITORIAL", ARK_TYPE_SCALE.T4 * 0.92, 600, true);
      const label = `— ${translation} —`;
      ctx.fillStyle = overrideColor ?? style.accent;
      ctx.fillText(label, x, drawY, maxWidth);
      break;
    }
    case "sami-aurora": {
      ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T5 * 0.88, 500);
      const label = `[AURORA.${idxTag}] ${translation}`;
      ctx.fillStyle = overrideColor ?? hexToRgba(style.accent, 0.86);
      ctx.fillText(label, x, drawY, maxWidth);
      break;
    }
    case "kazimierz-arena": {
      ctx.font = buildArkFont("LATIN_TECH", ARK_TYPE_SCALE.T5 * 0.94, 700);
      const label = `[ARENA:${idxTag}] ${translation.toUpperCase()}`;
      ctx.fillStyle = overrideColor ?? style.accent;
      ctx.fillText(label, x, drawY, maxWidth);
      break;
    }
    default: {
      ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T5 * 0.9, 600);
      ctx.fillStyle = overrideColor ?? style.muted;
      ctx.fillText(`// ${translation.toUpperCase()}`, x, drawY, maxWidth);
      break;
    }
  }

  // V14 Tapered calligraphic flourish divider + diamond jewel (replacing flat straight underline rule)
  if (frameKind !== "siracusa-noir" && frameKind !== "babel-folio") {
    const ruleW = Math.min(maxWidth * 0.46, 184) * subP;
    const rcx = align === "center" ? x : align === "right" ? x - ruleW * 0.5 : x + ruleW * 0.5;
    drawCalligraphicBrushDivider(
      ctx,
      rcx,
      drawY + 13,
      ruleW,
      style.accent,
      style.accent2,
      activeKineticT60,
      0.56 * breathe
    );
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Primitive 7: Style-Native Multi-Aperture Masking & Collage Strip Reveal
// ---------------------------------------------------------------------------

function traceApertureClip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  style: ArkArtStyleSpec
): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const frameKind: string = style.frameKind;
  ctx.beginPath();

  switch (frameKind) {
    case "apollo-orbital":
    case "aegir-abyssal": {
      // Circular telescope reticle / bathyscaphe porthole
      const r = Math.min(w, h) * 0.48;
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      break;
    }
    case "yan-cartography": {
      // Chinese Moon-Gate circular aperture
      const r = Math.min(w, h) * 0.47;
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      break;
    }
    case "laterano-liturgical": {
      // Pointed Gothic lancet arch aperture
      const archR = w * 0.48;
      ctx.moveTo(x + 4, y + h);
      ctx.lineTo(x + 4, y + archR);
      ctx.quadraticCurveTo(x + 4, y + 6, cx, y + 2);
      ctx.quadraticCurveTo(x + w - 4, y + 6, x + w - 4, y + archR);
      ctx.lineTo(x + w - 4, y + h);
      ctx.closePath();
      break;
    }
    case "kjerag-glacier": {
      // Alpine glacier peak crest aperture
      const shoulderY = y + h * 0.24;
      ctx.moveTo(x + 4, y + h);
      ctx.lineTo(x + 4, shoulderY);
      ctx.lineTo(cx, y + 2);
      ctx.lineTo(x + w - 4, shoulderY);
      ctx.lineTo(x + w - 4, y + h);
      ctx.closePath();
      break;
    }
    case "victoria-brass": {
      // Octagonal opera medallion aperture
      const c = Math.min(w, h) * 0.22;
      ctx.moveTo(x + c, y);
      ctx.lineTo(x + w - c, y);
      ctx.lineTo(x + w, y + c);
      ctx.lineTo(x + w, y + h - c);
      ctx.lineTo(x + w - c, y + h);
      ctx.lineTo(x + c, y + h);
      ctx.lineTo(x, y + h - c);
      ctx.lineTo(x, y + c);
      ctx.closePath();
      break;
    }
    case "sami-aurora": {
      // Tall Nordic rune lozenge aperture
      const pinch = w * 0.18;
      ctx.moveTo(cx, y);
      ctx.lineTo(x + w, y + h * 0.28);
      ctx.lineTo(x + w - pinch * 0.35, y + h * 0.72);
      ctx.lineTo(cx, y + h);
      ctx.lineTo(x + pinch * 0.35, y + h * 0.72);
      ctx.lineTo(x, y + h * 0.28);
      ctx.closePath();
      break;
    }
    case "kazimierz-arena":
    case "siracusa-noir": {
      // 45° skewed cinema / stadium frame
      const skew = w * 0.1;
      ctx.moveTo(x + skew, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w - skew, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      break;
    }
    case "prts-tactical": {
      // 45° asymmetric Originium chamfered frame
      const c = Math.min(w, h) * 0.18;
      ctx.moveTo(x + c, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + h - c);
      ctx.lineTo(x + w - c, y + h);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x, y + c);
      ctx.closePath();
      break;
    }
    case "endfield-industrial": {
      // Brutalist hexagonal chamfer aperture
      const c = Math.min(w, h) * 0.16;
      ctx.moveTo(x + c, y);
      ctx.lineTo(x + w - c, y);
      ctx.lineTo(x + w, y + c);
      ctx.lineTo(x + w, y + h - c);
      ctx.lineTo(x + w - c, y + h);
      ctx.lineTo(x + c, y + h);
      ctx.lineTo(x, y + h - c);
      ctx.lineTo(x, y + c);
      ctx.closePath();
      break;
    }
    case "babel-folio": {
      // V13 organic soft-deckle archival arch mount (non-rectangular handmade folio aperture)
      const archH = Math.min(w * 0.16, h * 0.14);
      const steps = 6;
      ctx.moveTo(x + 2, y + archH);
      ctx.bezierCurveTo(x + 2, y + 2, cx - w * 0.24, y, cx, y);
      ctx.bezierCurveTo(cx + w * 0.24, y, x + w - 2, y + 2, x + w - 2, y + archH);
      for (let i = 1; i <= steps; i += 1) {
        const t = i / steps;
        const py = y + archH + (h - archH - 2) * t;
        const wobble = Math.sin(i * 2.1 + 0.7) * 2.1;
        ctx.lineTo(x + w - 2 + wobble, py);
      }
      for (let i = 1; i <= steps; i += 1) {
        const t = i / steps;
        const px = x + w - 2 - (w - 4) * t;
        const wobble = Math.cos(i * 2.4 + 0.3) * 1.8;
        ctx.lineTo(px, y + h - 2 + wobble);
      }
      for (let i = 1; i <= steps; i += 1) {
        const t = i / steps;
        const py = y + h - 2 - (h - archH - 2) * t;
        const wobble = Math.sin(i * 2.3 + 1.9) * 2.1;
        ctx.lineTo(x + 2 + wobble, py);
      }
      ctx.closePath();
      break;
    }
    default: {
      ctx.rect(x, y, w, h);
      break;
    }
  }
}

function drawPlateContent(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  style: ArkArtStyleSpec,
  rc: ArkPrototypeRenderContext,
  cropOpts?: { focalX?: number; focalY?: number; zoom?: number }
): void {
  const {
    coverPlate,
    secondaryCoverPlate,
    coverCrossfadeAlpha,
    coverArtPlateEnabled,
    node,
    audio,
    t60,
    reducedMotion,
  } = rc;
  const allowCover = coverArtPlateEnabled !== false;

  if (allowCover && coverPlate) {
    try {
      const focalX =
        cropOpts?.focalX ??
        (reducedMotion ? 0.5 : 0.5 + Math.sin(t60 * 0.16 + node.seed * 0.17) * 0.08);
      const focalY =
        cropOpts?.focalY ??
        (reducedMotion ? 0.5 : 0.5 + Math.cos(t60 * 0.13 + node.seed * 0.23) * 0.08);
      const zoom = cropOpts?.zoom ?? (reducedMotion ? 1 : 1.06);
      const resolvedCrop = { focalX, focalY, zoom };
      drawCoverImageCropped(ctx, coverPlate, x, y, w, h, resolvedCrop);
      if (
        secondaryCoverPlate &&
        typeof coverCrossfadeAlpha === "number" &&
        coverCrossfadeAlpha > 0.01
      ) {
        ctx.save();
        ctx.globalAlpha *= clamp(coverCrossfadeAlpha, 0, 1);
        drawCoverImageCropped(ctx, secondaryCoverPlate, x, y, w, h, resolvedCrop);
        ctx.restore();
      }
      return;
    } catch {
      // Safe fallback to architectural artwork
    }
  }

  drawArchitecturalStyleArtwork(ctx, x, y, w, h, style, node.seed, audio, t60);
}

function drawCornerGoldStar(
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
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.34;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTiltedMaskingTape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angleRad: number,
  w = 34,
  h = 10
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);
  ctx.fillStyle = "rgba(36, 26, 18, 0.16)";
  ctx.fillRect(-w * 0.5 + 2, -h * 0.5 + 2, w, h);
  ctx.fillStyle = "rgba(235, 224, 198, 0.78)";
  ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
  ctx.strokeStyle = "rgba(120, 102, 78, 0.28)";
  ctx.lineWidth = 0.6;
  ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

/**
 * Draw cover plate or architectural artwork clipped inside the style's signature aperture geometry
 * using zero-stretch `drawCoverImageCropped` + aperture-matched perimeter trim (Siracusa 35mm
 * sprockets, Endfield/Kazimierz L-tabs + mini DataMatrix, Babel archival postmark corner,
 * Laterano antique-gold arch hairline, Aegir riveted bezel, PRTS brackets & crop marks).
 */
export function drawApertureMediaPlate(
  rc: ArkPrototypeRenderContext,
  style: ArkArtStyleSpec,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const { ctx } = rc;
  const frameKind: string = style.frameKind;
  ctx.save();

  if (frameKind === "babel-folio") {
    // Physical ±2° tilted cotton-paper photo mount
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    ctx.translate(cx, cy);
    ctx.rotate(rc.node.index % 2 === 0 ? -0.032 : 0.028);
    ctx.translate(-cx, -cy);
  }

  ctx.save();
  traceApertureClip(ctx, x, y, w, h, style);
  ctx.clip();

  // Zero-stretch cover crop with smooth Ken-Burns focal drift (`zoom: 1.06`, `focalX/Y ∈ [0.42, 0.58]`)
  drawPlateContent(ctx, x, y, w, h, style, rc);

  // V27 Feathered dual-ribbon specular glass sheen sweep inside clipped aperture (light-safe, zero blur)
  if (!rc.reducedMotion) {
    const sheenCycle = (rc.t60 * 0.22 + rc.node.seed * 0.13) % 1;
    if (sheenCycle < 0.46) {
      const sweepP = smoothstep(0, 1, sheenCycle / 0.46);
      const bandX = lerp(x - w * 0.42, x + w * 1.32, sweepP);
      const bandW = Math.max(30, w * 0.24);
      const slant = h * 0.42;
      const peakAlpha = rc.palette.isLight ? 0.2 : 0.15;
      const sheenRgb = rc.palette.isLight ? "255, 252, 244" : "255, 255, 255";
      if (typeof ctx.createLinearGradient === "function") {
        const g = ctx.createLinearGradient(bandX, y, bandX + bandW, y);
        g.addColorStop(0, `rgba(${sheenRgb}, 0)`);
        g.addColorStop(0.35, `rgba(${sheenRgb}, ${(peakAlpha * 0.65).toFixed(3)})`);
        g.addColorStop(0.52, `rgba(${sheenRgb}, ${peakAlpha.toFixed(3)})`);
        g.addColorStop(0.7, `rgba(${sheenRgb}, ${(peakAlpha * 0.35).toFixed(3)})`);
        g.addColorStop(1, `rgba(${sheenRgb}, 0)`);
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = `rgba(${sheenRgb}, ${peakAlpha.toFixed(3)})`;
      }
      ctx.beginPath();
      ctx.moveTo(bandX, y);
      ctx.lineTo(bandX + bandW, y);
      ctx.lineTo(bandX + bandW - slant, y + h);
      ctx.lineTo(bandX - slant, y + h);
      ctx.closePath();
      ctx.fill();

      // Secondary crisp thin catchlight ribbon trailing behind the primary glass sheen
      const thinX = bandX + bandW * 0.72;
      const thinW = Math.max(4, bandW * 0.14);
      ctx.fillStyle = `rgba(${sheenRgb}, ${(peakAlpha * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(thinX, y);
      ctx.lineTo(thinX + thinW, y);
      ctx.lineTo(thinX + thinW - slant, y + h);
      ctx.lineTo(thinX - slant, y + h);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Yan Moon-Gate ice-crackle mullion overlay
  if (frameKind === "yan-cartography") {
    ctx.strokeStyle = hexToRgba(style.ink, 0.35);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.25, y);
    ctx.lineTo(x + w * 0.42, y + h);
    ctx.moveTo(x, y + h * 0.62);
    ctx.lineTo(x + w, y + h * 0.44);
    ctx.stroke();
  }

  // Aperture-matched inner perimeter trim along actual cropped edges
  if (frameKind === "siracusa-noir") {
    ctx.fillStyle = hexToRgba(style.bg, 0.85);
    const holeCount = Math.max(4, Math.min(10, Math.floor(h / 26)));
    for (let s = 0; s < holeCount; s += 1) {
      const sy = y + 8 + s * ((h - 16) / holeCount);
      ctx.fillRect(x + 3, sy, 4, 7);
      ctx.fillRect(x + w - 7, sy, 4, 7);
    }
  } else if (frameKind === "laterano-liturgical") {
    // Antique-gold inner Gothic arch hairline tracing the cropped lancet perimeter
    const inset = 5;
    const archR = Math.max(12, (w - inset * 2) * 0.46);
    ctx.strokeStyle = hexToRgba(style.accent, 0.56);
    ctx.lineWidth = ARK_LINE_WIDTHS.hairline * 1.4;
    ctx.beginPath();
    ctx.moveTo(x + inset, y + h - inset);
    ctx.lineTo(x + inset, y + inset + archR);
    ctx.quadraticCurveTo(x + inset, y + inset + 4, x + w * 0.5, y + inset);
    ctx.quadraticCurveTo(x + w - inset, y + inset + 4, x + w - inset, y + inset + archR);
    ctx.lineTo(x + w - inset, y + h - inset);
    ctx.closePath();
    ctx.stroke();
  } else if (frameKind === "babel-folio") {
    // Archival double-circle postmark corner stamp tucked inside upper-left margin
    const pmX = x + 22;
    const pmY = y + 22;
    ctx.strokeStyle = hexToRgba(style.accent, 0.44);
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(pmX, pmY, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pmX, pmY, 9.5, 0.4, Math.PI * 1.75);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp aperture border with subtle beat-synced luminous rim breath
  const rimPulse = rc.reducedMotion ? 0 : clamp(rc.audio.beatPulse, 0, 1) * 0.22;
  traceApertureClip(ctx, x, y, w, h, style);
  ctx.strokeStyle = hexToRgba(style.accent, clamp(0.72 + rimPulse, 0, 0.96));
  ctx.lineWidth = ARK_LINE_WIDTHS.rule * (1.4 + rimPulse * 0.9);
  ctx.stroke();

  if (frameKind === "apollo-orbital") {
    drawRegistrationCross(ctx, x + w * 0.5, y + h * 0.5, 16, 5, hexToRgba(style.accent, 0.7), 1.1);
  } else if (frameKind === "aegir-abyssal") {
    // Double riveted bathyscaphe bezel
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const r = Math.min(w, h) * 0.48;
    ctx.strokeStyle = hexToRgba(style.accent2, 0.58);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = style.accent2;
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * (r + 5), cy + Math.sin(a) * (r + 5), 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (frameKind === "babel-folio") {
    // Translucent 45° masking tape strips with soft shadow
    drawTiltedMaskingTape(ctx, x + 8, y + 6, -0.78);
    drawTiltedMaskingTape(ctx, x + w - 8, y + h - 6, -0.78);
  } else if (frameKind === "laterano-liturgical") {
    // Gilded corner stars flanking the Gothic lancet
    drawCornerGoldStar(ctx, x + 10, y + h - 10, 5.5, style.accent);
    drawCornerGoldStar(ctx, x + w - 10, y + h - 10, 5.5, style.accent);
    drawCornerGoldStar(ctx, x + w * 0.5, y - 6, 5.5, style.accent);
  } else if (
    frameKind === "prts-tactical" ||
    frameKind === "endfield-industrial" ||
    frameKind === "kazimierz-arena"
  ) {
    // V17 Sculpted crystalline facet corner flourishes (replaces boxy corner brackets, crop marks & QR square block!)
    const fSize = Math.min(26, Math.min(w, h) * 0.22);
    drawSculptedCornerFlourish(
      ctx,
      x - 4,
      y - 4,
      fSize,
      1,
      1,
      "crystalline-facet",
      style.accent,
      style.accent2,
      rc.t60,
      0.84
    );
    drawSculptedCornerFlourish(
      ctx,
      x + w + 4,
      y + h + 4,
      fSize,
      -1,
      -1,
      "crystalline-facet",
      style.accent,
      style.accent2,
      rc.t60,
      0.84
    );
  } else if (frameKind === "siracusa-noir") {
    ctx.fillStyle = hexToRgba(style.accent, 0.88);
    ctx.font = buildArkFont("MONO_DATA", 9.5, 700);
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.fillText(`35MM · ${20 + (rc.node.index % 16)}A`, x + w - 6, y + 6);
  } else if (frameKind === "victoria-brass") {
    ctx.fillStyle = style.accent;
    for (const [sx, sy] of [
      [x + 6, y + 6],
      [x + w - 6, y + 6],
      [x + 6, y + h - 6],
      [x + w - 6, y + h - 6],
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Draw 3–4 staggered vertical film strips sliding into alignment on reveal (Official PV collage effect),
 * using per-strip zero-stretch `focalX` slices (`0.22 / 0.5 / 0.78`) so strips never stretch cover art.
 */
export function drawCollageStripMediaPlate(
  rc: ArkPrototypeRenderContext,
  style: ArkArtStyleSpec,
  x: number,
  y: number,
  w: number,
  h: number,
  revealProgress: number,
  strips = 4
): void {
  const { ctx } = rc;
  const slotW = w / strips;
  const gap = 5;
  const frameKind: string = style.frameKind;

  for (let i = 0; i < strips; i += 1) {
    const localP = smoothstep(i * 0.1, Math.min(1, i * 0.1 + 0.65), revealProgress);
    const offsetY = (1 - localP) * (i % 2 === 0 ? -42 : 42);
    const sx = x + i * slotW + gap * 0.5;
    const sw = Math.max(8, slotW - gap);
    const stripFocalX = strips > 1 ? lerp(0.22, 0.78, i / (strips - 1)) : 0.5;

    ctx.save();
    ctx.globalAlpha *= smoothstep(0, 0.35, localP);
    ctx.beginPath();
    ctx.rect(sx, y + offsetY, sw, h);
    ctx.clip();
    drawPlateContent(ctx, sx, y + offsetY, sw, h, style, rc, {
      focalX: stripFocalX,
      focalY: 0.5,
      zoom: rc.reducedMotion ? 1 : 1.04,
    });
    ctx.restore();

    ctx.strokeStyle = hexToRgba(i === 0 ? style.accent : style.ink, 0.45);
    ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
    ctx.strokeRect(sx, y + offsetY, sw, h);
  }

  if (frameKind === "siracusa-noir") {
    ctx.save();
    ctx.fillStyle = hexToRgba(style.accent, 0.9);
    ctx.font = buildArkFont("MONO_DATA", 9.5, 700);
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText(`35MM · ${20 + (rc.node.index % 16)}A`, x + w - 8, y + h + 14);
    ctx.restore();
  } else if (
    frameKind === "prts-tactical" ||
    frameKind === "endfield-industrial" ||
    frameKind === "kazimierz-arena"
  ) {
    drawSculptedCornerFlourish(
      ctx,
      x - 5,
      y - 5,
      22,
      1,
      1,
      "crystalline-facet",
      style.accent,
      style.accent2,
      rc.t60,
      0.8
    );
    drawSculptedCornerFlourish(
      ctx,
      x + w + 5,
      y + h + 5,
      22,
      -1,
      -1,
      "crystalline-facet",
      style.accent,
      style.accent2,
      rc.t60,
      0.8
    );
  }
}

export function lerpNum(a: number, b: number, t: number): number {
  return lerp(a, b, clamp(t, 0, 1));
}

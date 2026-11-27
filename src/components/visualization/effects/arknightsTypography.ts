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
import { drawRegistrationCross } from "./arknightsGraphics";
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

/**
 * Render a lyric line using true per-word `wordUnits` entrance & inline `heroKeyword` spotlight:
 * - No repetitive "big keyword above + same sentence below" duplication
 * - Each style renders its own unmistakable reveal physics (Babel redaction peel, PRTS cipher lock,
 *   Siracusa diagonal slash, Yan cinnabar seal box, Rhine Lab tracking tighten, Laterano rubric glow).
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
  const { ctx, palette, measureCache, t12, t60, boilFps, reducedMotion, node } = rc;
  const cjk = isCjkDominant(options.text);
  const heroScale = options.heroScale ?? 1.42;
  const {
    fontWeightPrimary: baseWeight,
    fontWeightHero: heroWeight,
    letterSpacingEm,
  } = resolveStyleTypographyParams(style);
  const effectiveBaseTrack = style.id === 1 ? Math.max(0.18, letterSpacingEm) : letterSpacingEm;

  const baseFont = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    options.baseFontSize,
    baseWeight,
    !cjk && style.fontItalicHero
  );
  const heroFont = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    options.baseFontSize * heroScale,
    heroWeight,
    !cjk && style.fontItalicHero
  );

  const segments = resolveWordUnitProgresses(rc, options.text, options.heroWord, options.lineUnits);
  const measured = segments.map((seg) => {
    const font = seg.isHero ? heroFont : baseFont;
    const segPx = options.baseFontSize * (seg.isHero ? heroScale : 1);
    return {
      ...seg,
      font,
      segPx,
      w: measureTrackedText(ctx, measureCache, font, seg.text, effectiveBaseTrack, segPx),
    };
  });

  const interSegGap =
    Math.abs(effectiveBaseTrack) > 0.015 ? effectiveBaseTrack * options.baseFontSize : 0;
  const rawTotalW =
    measured.reduce((acc, s) => acc + s.w, 0) + Math.max(0, measured.length - 1) * interSegGap;
  const fitScale = rawTotalW > options.maxWidth ? options.maxWidth / Math.max(1, rawTotalW) : 1;
  const totalW = rawTotalW * fitScale;
  let cursorX = options.align === "center" ? options.x - totalW * 0.5 : options.x;
  const stepIdx = Math.floor(t12 * clamp(boilFps ?? 12, 1, 60));
  const baseGlobalAlpha = Number.isFinite(ctx.globalAlpha) ? ctx.globalAlpha : 1;

  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  let firstVisibleDrawn = false;

  for (let i = 0; i < measured.length; i += 1) {
    const seg = measured[i]!;
    const segW = seg.w * fitScale;
    const gapAdvance = i < measured.length - 1 ? interSegGap * fitScale : 0;
    const p = seg.progress;
    const scaledPx = seg.segPx * fitScale;
    const drawFont =
      fitScale < 0.99
        ? buildArkFont(
            cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
            scaledPx,
            seg.isHero ? heroWeight : baseWeight,
            !cjk && style.fontItalicHero
          )
        : seg.font;

    // BBL-03 (2): Black redaction bar peels right + crimson pencil wave/loop
    if (style.id === 2) {
      if (p < 0.96) {
        const barH = scaledPx * 1.08;
        const peel = smoothstep(0.15, 0.96, p);
        ctx.fillStyle = palette.ink;
        ctx.fillRect(cursorX + segW * peel, options.y - barH * 0.5, segW * (1 - peel), barH);
      }
      if (p > 0.08) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(
          cursorX,
          options.y - options.baseFontSize,
          segW * smoothstep(0, 0.9, p),
          options.baseFontSize * 2
        );
        ctx.clip();
        ctx.fillStyle = seg.isHero ? palette.accent : palette.ink;
        drawTrackedText(
          ctx,
          measureCache,
          drawFont,
          seg.text,
          cursorX,
          options.y,
          effectiveBaseTrack,
          scaledPx,
          "left"
        );
        ctx.restore();

        // Hand-drawn crimson pencil wave / loop around hero word
        if (seg.isHero && p > 0.45) {
          const loopP = smoothstep(0.45, 0.95, p);
          const ry = options.y + scaledPx * 0.52;
          ctx.save();
          ctx.strokeStyle = palette.accent;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(cursorX - 3, ry);
          ctx.quadraticCurveTo(
            cursorX + segW * 0.25 * loopP,
            ry + 7,
            cursorX + segW * 0.55 * loopP,
            ry - 2
          );
          ctx.quadraticCurveTo(
            cursorX + segW * 0.85 * loopP,
            ry + 6,
            cursorX + (segW + 4) * loopP,
            ry - 3
          );
          if (loopP > 0.65) {
            ctx.ellipse(
              cursorX + segW * 0.5,
              options.y,
              segW * 0.58 * loopP,
              scaledPx * 0.72,
              -0.04,
              0.2,
              0.2 + Math.PI * 1.65 * loopP
            );
          }
          ctx.stroke();
          ctx.restore();
        }
      }
      cursorX += segW + gapAdvance;
      continue;
    }

    if (p <= 0.01) {
      cursorX += segW + gapAdvance;
      continue;
    }

    const eased = 1 - Math.pow(1 - p, 3);
    ctx.save();
    ctx.globalAlpha = baseGlobalAlpha * smoothstep(0, 0.45, p);

    // PRTS-01 (0): 12fps cipher decode lock + blinking terminal cursor
    if (style.id === 0) {
      const dy = reducedMotion ? 0 : (1 - eased) * 14;
      const displayTxt =
        p < 0.88 && !reducedMotion
          ? decodeArkStreamText(
              segmentLyricFilmGraphemes(seg.text),
              p,
              node.seed + i * 17,
              stepIdx
            ) || seg.text
          : seg.text;
      ctx.fillStyle = seg.isHero ? palette.accent : palette.ink;
      drawTrackedText(
        ctx,
        measureCache,
        drawFont,
        displayTxt,
        cursorX,
        options.y + dy,
        effectiveBaseTrack,
        scaledPx,
        "left"
      );
      if (p > 0.04 && p < 0.96 && !reducedMotion && Math.floor(t60 * 6) % 2 === 0) {
        ctx.fillStyle = palette.accent;
        ctx.fillRect(
          cursorX + segW + 2,
          options.y - scaledPx * 0.42 + dy,
          Math.max(4, scaledPx * 0.22),
          scaledPx * 0.84
        );
      }
    }
    // RL-02 (1): Celestial tracking tighten (+0.42em -> +0.18em) + crosshair glint
    else if (style.id === 1) {
      const dynTrack = reducedMotion
        ? effectiveBaseTrack
        : lerp(0.42, Math.max(0.18, effectiveBaseTrack), eased);
      const centerShift =
        options.align === "center" ? -((dynTrack - effectiveBaseTrack) * scaledPx * 0.5) : 0;
      ctx.fillStyle = seg.isHero ? palette.accent : palette.ink;
      drawTrackedText(
        ctx,
        measureCache,
        drawFont,
        seg.text,
        cursorX + centerShift,
        options.y,
        dynTrack,
        scaledPx,
        "left"
      );
      if ((seg.isHero || (p > 0.22 && p < 0.92)) && !reducedMotion) {
        const glintAlpha = seg.isHero ? 0.85 : (1 - p) * 0.9;
        drawRegistrationCross(
          ctx,
          cursorX + segW * (seg.isHero ? 1.0 : eased),
          options.y - (seg.isHero ? scaledPx * 0.45 : 0),
          9,
          2.5,
          hexToRgba(palette.accent, glintAlpha),
          1.2
        );
      }
    }
    // EF-04 (3): Brutalist electric-volt (#FFE600) offset slap + hard stamp lock
    else if (style.id === 3) {
      const hardSnap = smoothstep(0, 0.52, p);
      const slapX = reducedMotion ? 0 : (1 - hardSnap) * 16;
      const slapY = reducedMotion ? 0 : (1 - hardSnap) * -8;
      if (seg.isHero) {
        const boxH = scaledPx * 1.1;
        ctx.fillStyle = "#FFE600";
        ctx.fillRect(
          cursorX - 4 + slapX * 0.35,
          options.y - boxH * 0.5 + slapY * 0.35,
          segW + 8,
          boxH
        );
      } else if (p < 0.78 && !reducedMotion) {
        ctx.fillStyle = hexToRgba("#FFE600", 0.55 * (1 - hardSnap));
        drawTrackedText(
          ctx,
          measureCache,
          drawFont,
          seg.text,
          cursorX + slapX + 4,
          options.y + slapY + 3,
          effectiveBaseTrack,
          scaledPx,
          "left"
        );
      }
      ctx.fillStyle = seg.isHero ? "#15171A" : palette.ink;
      drawTrackedText(
        ctx,
        measureCache,
        drawFont,
        seg.text,
        cursorX + slapX,
        options.y + slapY,
        effectiveBaseTrack,
        scaledPx,
        "left"
      );
    }
    // SRC-04 (4): Crisp horizontal razor split-recombine reveal + subtle drop-cap cue
    else if (style.id === 4) {
      const splitOffset = reducedMotion ? 0 : (1 - eased) * 18;
      const halfH = scaledPx * 0.78;
      ctx.fillStyle = seg.isHero ? palette.accent : palette.ink;

      // Top half shifted +splitOffset
      ctx.save();
      ctx.beginPath();
      ctx.rect(cursorX - 24, options.y - halfH, segW + 48, halfH);
      ctx.clip();
      drawTrackedText(
        ctx,
        measureCache,
        drawFont,
        seg.text,
        cursorX + splitOffset,
        options.y,
        effectiveBaseTrack,
        scaledPx,
        "left"
      );
      ctx.restore();

      // Bottom half shifted -splitOffset
      ctx.save();
      ctx.beginPath();
      ctx.rect(cursorX - 24, options.y, segW + 48, halfH);
      ctx.clip();
      drawTrackedText(
        ctx,
        measureCache,
        drawFont,
        seg.text,
        cursorX - splitOffset,
        options.y,
        effectiveBaseTrack,
        scaledPx,
        "left"
      );
      ctx.restore();

      if (p < 0.85 && !reducedMotion) {
        ctx.strokeStyle = hexToRgba(palette.accent, 0.75 * (1 - p));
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
    // YAN-05 (5): Soft ink-wash bloom (alpha + subtle expansion settle) + hero cinnabar seal box
    else if (style.id === 5) {
      const bloomAlpha = smoothstep(0, 0.68, p);
      ctx.globalAlpha = baseGlobalAlpha * bloomAlpha;

      if (seg.isHero && p > 0.35) {
        const boxH = scaledPx * 1.12;
        ctx.fillStyle = palette.accent;
        ctx.fillRect(cursorX - 4, options.y - boxH * 0.5, segW + 8, boxH);
      }

      const bloomScale = reducedMotion ? 1 : lerp(1.12, 1.0, eased);
      const segCx = cursorX + segW * 0.5;
      if (bloomScale > 1.005) {
        ctx.save();
        ctx.translate(segCx, options.y);
        ctx.scale(bloomScale, bloomScale);
        ctx.translate(-segCx, -options.y);
        ctx.globalAlpha = baseGlobalAlpha * bloomAlpha * 0.22;
        ctx.fillStyle = seg.isHero ? "#FAF9F6" : palette.ink;
        drawTrackedText(
          ctx,
          measureCache,
          drawFont,
          seg.text,
          cursorX,
          options.y,
          effectiveBaseTrack,
          scaledPx,
          "left"
        );
        ctx.restore();
      }

      ctx.fillStyle = seg.isHero ? "#FAF9F6" : palette.ink;
      drawTrackedText(
        ctx,
        measureCache,
        drawFont,
        seg.text,
        cursorX,
        options.y,
        effectiveBaseTrack,
        scaledPx,
        "left"
      );
    }
    // LTR-06 (6): Center-outward radiant gold glow + double gold stroke + cobalt rubric rule
    else if (style.id === 6) {
      const segCx = cursorX + segW * 0.5;
      const halfClip = (segW * 0.5 + 10) * eased;
      ctx.save();
      ctx.beginPath();
      ctx.rect(segCx - halfClip, options.y - scaledPx, halfClip * 2, scaledPx * 2);
      ctx.clip();

      if (seg.isHero) {
        // Double gold stroke (light-safe radiant halo without screen/lighter)
        ctx.font = drawFont;
        ctx.textAlign = "left";
        ctx.strokeStyle = hexToRgba(palette.accent, 0.32);
        ctx.lineWidth = 4.2;
        ctx.strokeText(seg.text, cursorX, options.y);
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 1.4;
        ctx.strokeText(seg.text, cursorX, options.y);
      }

      ctx.fillStyle = seg.isHero ? palette.accent : palette.ink;
      drawTrackedText(
        ctx,
        measureCache,
        drawFont,
        seg.text,
        cursorX,
        options.y,
        effectiveBaseTrack,
        scaledPx,
        "left"
      );
      ctx.restore();

      if (seg.isHero) {
        const ruleHalf = segW * 0.5 * eased;
        ctx.strokeStyle = palette.accent2;
        ctx.lineWidth = ARK_LINE_WIDTHS.rule * 1.4;
        ctx.beginPath();
        ctx.moveTo(segCx - ruleHalf, options.y + scaledPx * 0.62);
        ctx.lineTo(segCx + ruleHalf, options.y + scaledPx * 0.62);
        ctx.stroke();
      }
    }
    // AEG-07 (7): Sonar wavefront sweep passing across characters (cyan edge flash settling to crisp ink)
    else {
      const waveX = lerp(cursorX - 24, cursorX + segW + 24, eased);
      const baseColor = seg.isHero ? palette.accent : palette.ink;
      ctx.fillStyle = baseColor;
      drawTrackedText(
        ctx,
        measureCache,
        drawFont,
        seg.text,
        cursorX,
        options.y,
        effectiveBaseTrack,
        scaledPx,
        "left",
        (_ch, charCx) => {
          const dist = charCx - waveX;
          if (!reducedMotion && p < 0.96 && Math.abs(dist) <= 34) {
            return {
              fillStyle: palette.accent,
              dy: Math.sin(dist * 0.09) * 3.2 * (1 - p),
            };
          }
          if (dist > 34 && p < 0.92) {
            return { fillStyle: hexToRgba(palette.muted, 0.45) };
          }
          return { fillStyle: baseColor };
        }
      );
      if (p > 0.05 && p < 0.94 && !reducedMotion) {
        ctx.strokeStyle = hexToRgba(palette.accent, 0.72 * (1 - p * 0.6));
        ctx.lineWidth = ARK_LINE_WIDTHS.rule;
        ctx.beginPath();
        ctx.moveTo(waveX, options.y - scaledPx * 0.56);
        ctx.lineTo(waveX, options.y + scaledPx * 0.56);
        ctx.stroke();
      }
    }

    ctx.restore();
    ctx.globalAlpha = baseGlobalAlpha;
    cursorX += segW + gapAdvance;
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

        // 2. Fill inside glyph strokes with stylized cover plate or architectural artwork
        mctx.globalCompositeOperation = "source-in";
        if (options.coverPlate) {
          mctx.drawImage(
            options.coverPlate,
            options.parallaxShiftX - 18,
            -18,
            maskW + 36,
            maskH + 36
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
  overrideColor?: string
): void {
  if (!translation.trim()) return;
  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  const idxTag = String(nodeIndex + 1).padStart(2, "0");

  switch (style.frameKind) {
    case "siracusa-noir": {
      ctx.font = buildArkFont("LATIN_EDITORIAL", ARK_TYPE_SCALE.T4 * 0.94, 400, true);
      ctx.strokeStyle = "rgba(9, 9, 11, 0.72)";
      ctx.lineWidth = 3.0;
      ctx.strokeText(translation, x, y, maxWidth);
      ctx.fillStyle = overrideColor ?? hexToRgba(style.ink, 0.86);
      ctx.fillText(translation, x, y, maxWidth);
      break;
    }
    case "babel-folio": {
      ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T5 * 0.9, 500);
      const label = `[NOTE.${idxTag}] ${translation}`;
      const lineW = Math.min(maxWidth, Math.max(120, ctx.measureText(label).width));
      const rx0 = align === "center" ? x - lineW * 0.5 : align === "right" ? x - lineW : x;
      ctx.strokeStyle = overrideColor ?? hexToRgba(style.ink, 0.34);
      ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
      ctx.beginPath();
      ctx.moveTo(rx0, y - 13);
      ctx.lineTo(rx0 + lineW, y - 13);
      ctx.stroke();
      ctx.fillStyle = overrideColor ?? style.muted;
      ctx.fillText(label, x, y, maxWidth);
      break;
    }
    case "yan-cartography": {
      ctx.font = buildArkFont("CJK_ELEGANT", ARK_TYPE_SCALE.T4 * 0.86, 400);
      const label = `注 · ${translation}`;
      const tw = Math.min(maxWidth, ctx.measureText(label).width);
      const bx = align === "center" ? x - tw * 0.5 - 10 : align === "right" ? x - tw - 10 : x - 10;
      ctx.strokeStyle = style.accent;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx + 4, y - 9);
      ctx.lineTo(bx, y - 9);
      ctx.lineTo(bx, y + 9);
      ctx.lineTo(bx + 4, y + 9);
      ctx.stroke();
      ctx.fillStyle = overrideColor ?? hexToRgba(style.accent2, 0.9);
      ctx.fillText(label, x, y, maxWidth);
      break;
    }
    case "laterano-liturgical": {
      ctx.font = buildArkFont("LATIN_EDITORIAL", ARK_TYPE_SCALE.T4 * 0.92, 600, true);
      const tw = Math.min(maxWidth - 28, ctx.measureText(translation).width);
      const cx = align === "center" ? x : align === "right" ? x - tw * 0.5 : x + tw * 0.5;
      ctx.fillStyle = overrideColor ?? style.accent2;
      ctx.fillText(translation, x, y, Math.max(40, maxWidth - 28));
      // Flank with tiny 45° gold diamonds
      ctx.fillStyle = style.accent;
      for (const dx of [cx - tw * 0.5 - 12, cx + tw * 0.5 + 12]) {
        ctx.beginPath();
        ctx.moveTo(dx, y - 3.5);
        ctx.lineTo(dx + 3.5, y);
        ctx.lineTo(dx, y + 3.5);
        ctx.lineTo(dx - 3.5, y);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case "apollo-orbital": {
      ctx.font = buildArkFont("LATIN_WIDE", ARK_TYPE_SCALE.T5 * 0.88, 500);
      const label = `[TRJ.${idxTag}] ${translation.toUpperCase()}`;
      ctx.fillStyle = overrideColor ?? style.muted;
      ctx.fillText(label, x, y, maxWidth);
      break;
    }
    case "endfield-industrial": {
      ctx.font = buildArkFont("LATIN_TECH", ARK_TYPE_SCALE.T5 * 0.94, 700);
      const label = `[SYS:${idxTag}] ${translation.toUpperCase()}`;
      if (align === "left") {
        ctx.fillStyle = style.accent;
        ctx.fillRect(x - 10, y - 7, 4, 14);
      }
      ctx.fillStyle = overrideColor ?? hexToRgba(style.ink, 0.82);
      ctx.fillText(label, x, y, maxWidth);
      break;
    }
    case "aegir-abyssal": {
      ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T5 * 0.9, 500);
      const label = `DEPTH // ${translation}`;
      ctx.fillStyle = overrideColor ?? hexToRgba(style.accent, 0.82);
      ctx.fillText(label, x, y, maxWidth);
      break;
    }
    default: {
      ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T5 * 0.9, 600);
      ctx.fillStyle = overrideColor ?? style.muted;
      ctx.fillText(`// ${translation.toUpperCase()}`, x, y, maxWidth);
      break;
    }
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
  ctx.beginPath();

  switch (style.frameKind) {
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
    case "siracusa-noir": {
      // 45° skewed cinema frame
      const skew = w * 0.1;
      ctx.moveTo(x + skew, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w - skew, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      break;
    }
    case "babel-folio":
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
  rc: ArkPrototypeRenderContext
): void {
  const {
    coverPlate,
    secondaryCoverPlate,
    coverCrossfadeAlpha,
    coverArtPlateEnabled,
    node,
    audio,
    t60,
  } = rc;
  const allowCover = coverArtPlateEnabled !== false;

  if (allowCover && coverPlate) {
    try {
      ctx.drawImage(coverPlate, x, y, w, h);
      if (
        secondaryCoverPlate &&
        typeof coverCrossfadeAlpha === "number" &&
        coverCrossfadeAlpha > 0.01
      ) {
        ctx.save();
        ctx.globalAlpha *= clamp(coverCrossfadeAlpha, 0, 1);
        ctx.drawImage(secondaryCoverPlate, x, y, w, h);
        ctx.restore();
      }
      return;
    } catch {
      // Safe fallback to architectural artwork
    }
  }

  drawArchitecturalStyleArtwork(ctx, x, y, w, h, style, node.seed, audio, t60);
}

/**
 * Draw cover plate or architectural artwork clipped inside the style's signature aperture geometry
 * (supports Babel ±2° photo tilt, Yan moon-gate ice-crackle mullions, Aegir rivets, etc.).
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
  ctx.save();

  if (style.frameKind === "babel-folio") {
    // Physical ±2° tilted cotton-paper photo mount with corner tape
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    ctx.translate(cx, cy);
    ctx.rotate(rc.node.index % 2 === 0 ? -0.032 : 0.028);
    ctx.translate(-cx, -cy);
    ctx.fillStyle = hexToRgba(style.ink, 0.14);
    ctx.fillRect(x + 8, y + 10, w, h);
  }

  ctx.save();
  traceApertureClip(ctx, x, y, w, h, style);
  ctx.clip();
  drawPlateContent(ctx, x, y, w, h, style, rc);

  // Yan Moon-Gate ice-crackle mullion overlay
  if (style.frameKind === "yan-cartography") {
    ctx.strokeStyle = hexToRgba(style.ink, 0.35);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.25, y);
    ctx.lineTo(x + w * 0.42, y + h);
    ctx.moveTo(x, y + h * 0.62);
    ctx.lineTo(x + w, y + h * 0.44);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp aperture border
  traceApertureClip(ctx, x, y, w, h, style);
  ctx.strokeStyle = hexToRgba(style.accent, 0.72);
  ctx.lineWidth = ARK_LINE_WIDTHS.rule * 1.4;
  ctx.stroke();

  if (style.frameKind === "apollo-orbital") {
    drawRegistrationCross(ctx, x + w * 0.5, y + h * 0.5, 16, 5, hexToRgba(style.accent, 0.7), 1.1);
  } else if (style.frameKind === "aegir-abyssal") {
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const r = Math.min(w, h) * 0.48;
    ctx.fillStyle = style.accent2;
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * (r + 6), cy + Math.sin(a) * (r + 6), 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style.frameKind === "babel-folio") {
    // Corner archival tape strips
    ctx.fillStyle = hexToRgba(style.accent, 0.55);
    ctx.fillRect(x - 6, y + 10, 26, 8);
    ctx.fillRect(x + w - 20, y + h - 18, 26, 8);
  }

  ctx.restore();
}

/**
 * Draw 3–4 staggered vertical film strips sliding into alignment on reveal (Official PV collage effect).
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

  for (let i = 0; i < strips; i += 1) {
    const localP = smoothstep(i * 0.1, Math.min(1, i * 0.1 + 0.65), revealProgress);
    const offsetY = (1 - localP) * (i % 2 === 0 ? -42 : 42);
    const sx = x + i * slotW + gap * 0.5;
    const sw = Math.max(8, slotW - gap);

    ctx.save();
    ctx.globalAlpha *= smoothstep(0, 0.35, localP);
    ctx.beginPath();
    ctx.rect(sx, y + offsetY, sw, h);
    ctx.clip();
    drawPlateContent(ctx, x, y + offsetY, w, h, style, rc);
    ctx.restore();

    ctx.strokeStyle = hexToRgba(i === 0 ? style.accent : style.ink, 0.45);
    ctx.lineWidth = ARK_LINE_WIDTHS.hairline;
    ctx.strokeRect(sx, y + offsetY, sw, h);
  }
}

export function lerpNum(a: number, b: number, t: number): number {
  return lerp(a, b, clamp(t, 0, 1));
}

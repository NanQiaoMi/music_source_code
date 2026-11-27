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

/** Wrap text cleanly using `handwrittenLayout.ts` (CJK punctuation-safe + balanced lines). */
export function wrapArkLines(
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
  heroScale = 1.4
): ArkWrappedLineWithUnits[] {
  let effectiveMaxW = maxWidth;
  if (heroWord && heroScale > 1.05 && findUniqueHeroSpan(text, heroWord)) {
    const heroExtraW = measureCached(ctx, cache, font, heroWord) * (heroScale - 1) * 0.9;
    effectiveMaxW = Math.max(80, maxWidth - Math.min(maxWidth * 0.36, heroExtraW));
  }

  const lines = wrapArkLines(ctx, cache, font, text, effectiveMaxW, maxLines);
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
  const { ctx, palette, measureCache, t12, boilFps, reducedMotion, node } = rc;
  const cjk = isCjkDominant(options.text);
  const heroScale = options.heroScale ?? 1.42;
  const baseWeight = style.id === 2 || style.id === 4 || style.id === 6 ? 400 : 600;
  const baseFont = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    options.baseFontSize,
    baseWeight,
    !cjk && style.fontItalicHero
  );
  const heroFont = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    options.baseFontSize * heroScale,
    900,
    !cjk && style.fontItalicHero
  );

  const segments = resolveWordUnitProgresses(rc, options.text, options.heroWord, options.lineUnits);
  const measured = segments.map((seg) => {
    const font = seg.isHero ? heroFont : baseFont;
    return {
      ...seg,
      font,
      w: measureCached(ctx, measureCache, font, seg.text),
    };
  });

  const rawTotalW = measured.reduce((acc, s) => acc + s.w, 0);
  const fitScale = rawTotalW > options.maxWidth ? options.maxWidth / Math.max(1, rawTotalW) : 1;
  const totalW = rawTotalW * fitScale;
  let cursorX = options.align === "center" ? options.x - totalW * 0.5 : options.x;
  const stepIdx = Math.floor(t12 * clamp(boilFps ?? 12, 1, 60));

  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  for (let i = 0; i < measured.length; i += 1) {
    const seg = measured[i]!;
    const segW = seg.w * fitScale;
    const p = seg.progress;
    const drawFont =
      fitScale < 0.99
        ? buildArkFont(
            cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
            options.baseFontSize * (seg.isHero ? heroScale : 1) * fitScale,
            seg.isHero ? 900 : baseWeight,
            !cjk && style.fontItalicHero
          )
        : seg.font;

    // Babel BBL-03: Black redaction bar peels off rightwards to reveal text beneath!
    if (style.id === 2) {
      if (p < 0.96) {
        const barH = options.baseFontSize * (seg.isHero ? heroScale : 1) * fitScale * 1.08;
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
        ctx.font = drawFont;
        ctx.fillStyle = seg.isHero ? palette.accent : palette.ink;
        ctx.fillText(seg.text, cursorX, options.y);
        ctx.restore();

        // Hand-drawn crimson pencil underline / emphasis ring on hero word
        if (seg.isHero && p > 0.5) {
          ctx.strokeStyle = palette.accent;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(cursorX - 2, options.y + options.baseFontSize * 0.68 * fitScale);
          ctx.quadraticCurveTo(
            cursorX + segW * 0.5,
            options.y + options.baseFontSize * 0.78 * fitScale,
            cursorX + segW + 2,
            options.y + options.baseFontSize * 0.62 * fitScale
          );
          ctx.stroke();
        }
      }
      cursorX += segW;
      continue;
    }

    if (p <= 0.01) {
      cursorX += segW;
      continue;
    }

    const eased = 1 - Math.pow(1 - p, 3);
    const dy = !reducedMotion && (style.id === 0 || style.id === 3) ? (1 - eased) * 18 : 0;
    const dx = !reducedMotion && style.id === 4 ? (1 - eased) * 22 : 0;

    ctx.save();
    ctx.globalAlpha *= smoothstep(0, 0.45, p);

    // Yan YAN-05: Cinnabar highlight box behind hero imagery word
    if (seg.isHero && style.id === 5 && p > 0.35) {
      const boxH = options.baseFontSize * heroScale * fitScale * 1.12;
      ctx.fillStyle = palette.accent;
      ctx.fillRect(cursorX - 4, options.y - boxH * 0.5, segW + 8, boxH);
    }

    ctx.font = drawFont;
    let displayTxt = seg.text;
    // PRTS / EF: Frontier word runs 12fps cipher decode until locked
    if ((style.id === 0 || style.id === 3) && p < 0.85 && !reducedMotion) {
      displayTxt = decodeArkStreamText(
        segmentLyricFilmGraphemes(seg.text),
        p,
        node.seed + i * 17,
        stepIdx
      );
    }

    if (seg.isHero) {
      ctx.fillStyle = style.id === 5 ? "#FAF9F6" : palette.accent;
    } else {
      ctx.fillStyle = palette.ink;
    }
    ctx.fillText(displayTxt || seg.text, cursorX + dx, options.y + dy);

    // Laterano LTR-06: Gilded rubric underline beneath hero word
    if (seg.isHero && style.id === 6) {
      ctx.strokeStyle = palette.accent2;
      ctx.lineWidth = ARK_LINE_WIDTHS.rule;
      ctx.beginPath();
      ctx.moveTo(cursorX, options.y + options.baseFontSize * 0.72 * fitScale);
      ctx.lineTo(cursorX + segW * eased, options.y + options.baseFontSize * 0.72 * fitScale);
      ctx.stroke();
    }

    ctx.restore();
    cursorX += segW;
  }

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
  const font = buildArkFont(
    cjk ? style.fontPrimaryCjk : style.fontPrimaryLatin,
    options.fontSize,
    900,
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
  nodeIndex: number
): void {
  if (!translation.trim()) return;
  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = "middle";

  switch (style.frameKind) {
    case "siracusa-noir": {
      ctx.font = buildArkFont("LATIN_EDITORIAL", ARK_TYPE_SCALE.T4 * 0.92, 600, true);
      ctx.fillStyle = hexToRgba(style.ink, 0.78);
      ctx.fillText(translation, x, y, maxWidth);
      break;
    }
    case "babel-folio": {
      ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T5 * 0.95, 500);
      ctx.fillStyle = style.muted;
      ctx.fillText(
        `FIG.${String(nodeIndex + 1).padStart(2, "0")} — ${translation}`,
        x,
        y,
        maxWidth
      );
      break;
    }
    case "yan-cartography": {
      ctx.font = buildArkFont("CJK_ELEGANT", ARK_TYPE_SCALE.T4 * 0.86, 400);
      ctx.fillStyle = hexToRgba(style.accent2, 0.88);
      ctx.fillText(`注 · ${translation}`, x, y, maxWidth);
      break;
    }
    case "laterano-liturgical": {
      ctx.font = buildArkFont("LATIN_EDITORIAL", ARK_TYPE_SCALE.T4 * 0.9, 600, true);
      ctx.fillStyle = style.accent2;
      ctx.fillText(translation, x, y, maxWidth);
      break;
    }
    case "apollo-orbital": {
      ctx.font = buildArkFont("LATIN_WIDE", ARK_TYPE_SCALE.T5 * 0.95, 500);
      ctx.fillStyle = style.muted;
      ctx.fillText(translation.toUpperCase(), x, y, maxWidth);
      break;
    }
    case "aegir-abyssal": {
      ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T5 * 0.92, 500);
      ctx.fillStyle = hexToRgba(style.accent, 0.76);
      ctx.fillText(
        `[LOG.${String(nodeIndex + 1).padStart(2, "0")}] ${translation}`,
        x,
        y,
        maxWidth
      );
      break;
    }
    default: {
      ctx.font = buildArkFont("CJK_SANS", ARK_TYPE_SCALE.T5, 500);
      ctx.fillStyle = style.muted;
      ctx.fillText(translation, x, y, maxWidth);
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

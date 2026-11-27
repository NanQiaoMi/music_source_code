/**
 * Arknights / Hypergryph Infinite Poster World Planner V2 (Act Islands + 13 Prototypes).
 *
 * Layer 1: Four-layer zero-drop lyrics engine (`arknightsLyricsEngine.ts`) fusing
 *          `useLyricsCoverStore`, `song.lyrics/translation/transliteration`, enhanced LRC
 *          (`[m:ss.xx]`, `[mm:ss:xx]`, `[offset:±ms]`, `<mm:ss.xx>`, same-timestamp bilingual split),
 *          and plain-text weighted distribution; or 4.8s–7.2s/shot poetic MV storyboard when no lyrics.
 * Layer 2: 2-gram Jaccard chorus repetition detection (>= 0.55) and lyrical density analysis
 *          to classify `verse / pre-chorus / chorus / bridge`, plus >= 1.8s intro title &
 *          >= 4.0s Refrain-Echo / chapter-epigraph interludes.
 * World:   Arranges nodes into Act Island clusters on a single permanent infinite poster using
 *          rotated OBB/SAT anti-overlap placement, 0°/90°/45° welded traces (G9), sector T0
 *          watermarks, Chorus Originium hub, and 13 weighted kinetic typography prototypes.
 */

import type { LyricData } from "@/store/lyricsCoverStore";
import { parseTimedLyrics, type LyricLineGroup, type TimedLyricUnit } from "./lyricTimeline";
import { compileLyricFilmProgram, type LyricFilmProgram } from "./lyricFilmProgram";
import { segmentLyricFilmGraphemes } from "./lyricFilmComposition";
import { ARK_GRID, clamp, hashString, isCjkDominant, resolveArkArtStyle } from "./arknightsTheme";
import { buildWeldedTracePoints } from "./arknightsGraphics";
import {
  buildPoeticMvDraftLines,
  extractHeroKeyword,
  pickStylePoeticEntry,
  resolveArknightsLyrics,
  type ArkLyricsResolutionResult,
  type ArkResolvedLyricLine,
} from "./arknightsLyricsEngine";
import {
  buildStyleDirectorSchedule,
  findActForTime,
  type ArkActCueCandidate,
  type ArkEmotionHint,
  type ArkStyleSchedule,
} from "./arknightsStyleDirector";

export type ArkSectionKind =
  | "intro"
  | "verse"
  | "pre-chorus"
  | "chorus"
  | "bridge"
  | "interlude"
  | "instrumental"
  | "outro";

export type ArkNodePrototype =
  | "PRTS_DOSSIER"
  | "SWISS_STAIRCASE"
  | "VERTICAL_STELE"
  | "POLARITY_SLAM"
  | "PORTAL_THROUGH_LETTER"
  | "LONE_TRAIL_TELEMETRY"
  | "PRTS_DECODE_STREAM"
  | "MSR_SYNESTHESIA_WAVE"
  | "CONSTRUCTIVIST_SLASH"
  | "MONUMENTAL_MASK_REVEAL"
  | "SPLIT_EDITORIAL_SPREAD"
  | "TOPOGRAPHIC_INK_STELE"
  | "KINETIC_TRACKING_RING"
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

export type ArkTransitionKind = "T1" | "T2" | "T3" | "T4" | "T5" | "T6";

export interface ArkCanvasNode {
  id: string;
  index: number;
  seed: number;
  actIndex: number;
  styleId: number;
  section: ArkSectionKind;
  prototype: ArkNodePrototype;
  tStart: number;
  tEnd: number;
  tRevealEnd: number;
  text: string;
  heroKeyword: string;
  translation: string | null;
  wordUnits?: readonly TimedLyricUnit[];
  codeTag: string;
  subLabel: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** World rotation in radians (`0`, `+PI/2`, or `-PI/2`). */
  rot: number;
  targetZoom: number;
  transitionIn: ArkTransitionKind;
  transitionDuration: number;
  steleMode?: "A" | "B";
  isShortLine: boolean;
}

export interface ArkTraceEdge {
  fromIndex: number;
  toIndex: number;
  points: readonly [number, number][];
  tActivate: number;
  isActBridge?: boolean;
}

export interface ArkSectorWatermark {
  x: number;
  y: number;
  text: string;
  subtext: string;
  section: ArkSectionKind;
  rot: number;
  actIndex: number;
  styleId: number;
}

export interface ArkPosterBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  centerX: number;
  centerY: number;
  width: number;
  height: number;
}

export interface ArkWorldPlan {
  seed: string;
  duration: number;
  instrumental: boolean;
  lyricsSourceKind: ArkLyricsResolutionResult["sourceKind"];
  title: string;
  artist: string;
  album: string;
  program: LyricFilmProgram;
  styleSchedule: ArkStyleSchedule;
  nodes: ArkCanvasNode[];
  edges: ArkTraceEdge[];
  watermarks: ArkSectorWatermark[];
  chorusHub: { x: number; y: number; radius: number };
  bounds: ArkPosterBounds;
}

export interface ArkPlanInput {
  songId: string | null;
  title: string;
  artist: string;
  album: string;
  lyricsText: string;
  translationLyricsText: string;
  transliterationLyricsText?: string;
  storedLyric?: LyricData | null;
  lyricFillMode?: number;
  cachedLinerNote?: string | null;
  emotion?: ArkEmotionHint | null;
  styleMode?: number;
  colorScheme?: number;
  duration: number;
}

export const ALL_ARK_PROTOTYPES: readonly ArkNodePrototype[] = [
  "PRTS_DOSSIER",
  "SWISS_STAIRCASE",
  "VERTICAL_STELE",
  "POLARITY_SLAM",
  "PORTAL_THROUGH_LETTER",
  "LONE_TRAIL_TELEMETRY",
  "PRTS_DECODE_STREAM",
  "MSR_SYNESTHESIA_WAVE",
  "CONSTRUCTIVIST_SLASH",
  "MONUMENTAL_MASK_REVEAL",
  "SPLIT_EDITORIAL_SPREAD",
  "TOPOGRAPHIC_INK_STELE",
  "KINETIC_TRACKING_RING",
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

// ---------------------------------------------------------------------------
// Layer 2: 2-gram Jaccard Chorus Detection + Section Classifier
// ---------------------------------------------------------------------------

export function buildTextBigrams(text: string): Set<string> {
  const normalized = text.toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, "");
  const graphemes = segmentLyricFilmGraphemes(normalized);
  const grams = new Set<string>();
  if (graphemes.length === 1) {
    grams.add(graphemes[0]!);
    return grams;
  }
  for (let i = 0; i < graphemes.length - 1; i += 1) {
    grams.add(`${graphemes[i]}${graphemes[i + 1]}`);
  }
  return grams;
}

export function computeJaccardSimilarity(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a];
  for (const item of smaller) {
    if (larger.has(item)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union > 0 ? intersection / union : 0;
}

export interface ClassifiedLyricLine {
  groupIndex: number;
  tStart: number;
  tEnd: number;
  tRevealEnd: number;
  text: string;
  translation: string | null;
  wordUnits?: readonly TimedLyricUnit[];
  section: ArkSectionKind;
}

function classifyResolvedLines(
  lines: readonly ArkResolvedLyricLine[],
  duration: number
): ClassifiedLyricLine[] {
  if (lines.length === 0) return [];

  const bigrams = lines.map((l) => buildTextBigrams(l.text));

  // Detect repeated chorus lines (Jaccard >= 0.55 against a non-adjacent line >= 3 lines away)
  const isRepeated = new Array<boolean>(lines.length).fill(false);
  for (let i = 0; i < lines.length; i += 1) {
    if (bigrams[i]!.size < 2) continue;
    for (let j = i + 3; j < lines.length; j += 1) {
      if (bigrams[j]!.size < 2) continue;
      if (computeJaccardSimilarity(bigrams[i]!, bigrams[j]!) >= 0.55) {
        isRepeated[i] = true;
        isRepeated[j] = true;
      }
    }
  }

  // Smooth single-line gaps inside chorus runs
  const isChorus = [...isRepeated];
  for (let i = 1; i < isChorus.length - 1; i += 1) {
    if (!isChorus[i] && isRepeated[i - 1] && isRepeated[i + 1]) {
      isChorus[i] = true;
    }
  }

  const densities = lines.map((l) => {
    const span = Math.max(0.6, Math.min(8, l.tEnd - l.tStart));
    const chars = segmentLyricFilmGraphemes(l.text.replace(/\s+/g, "")).length;
    return chars / span;
  });
  const sortedDensities = [...densities].sort((a, b) => a - b);
  const medianDensity = sortedDensities[Math.floor(sortedDensities.length / 2)] ?? 3;

  const anyChorus = isChorus.some(Boolean);
  if (!anyChorus && lines.length >= 6) {
    for (let i = 0; i < lines.length; i += 1) {
      const ratio = lines[i]!.tStart / Math.max(1, duration);
      if (ratio >= 0.32 && ratio <= 0.72 && densities[i]! >= medianDensity * 1.15) {
        isChorus[i] = true;
      }
    }
  }

  const sections: ArkSectionKind[] = new Array(lines.length).fill("verse");
  let seenFirstChorus = false;
  for (let i = 0; i < lines.length; i += 1) {
    if (isChorus[i]) {
      sections[i] = "chorus";
      seenFirstChorus = true;
      continue;
    }
    const nextIsChorus = Boolean(isChorus[i + 1] || isChorus[i + 2]);
    const densityJump = densities[i]! >= medianDensity * 1.2;
    const ratio = lines[i]!.tStart / Math.max(1, duration);
    if (nextIsChorus && (densityJump || i >= 2)) {
      sections[i] = "pre-chorus";
    } else if (seenFirstChorus && ratio >= 0.58 && ratio <= 0.85) {
      sections[i] = "bridge";
    } else {
      sections[i] = "verse";
    }
  }

  return lines.map((line, i) => ({
    groupIndex: i,
    tStart: line.tStart,
    tEnd: line.tEnd,
    tRevealEnd: line.tRevealEnd,
    text: line.text,
    translation: line.translation,
    wordUnits: line.wordUnits,
    section: sections[i]!,
  }));
}

/** Legacy exported helper preserved for backward compatibility. */
export function classifyLyricSections(
  groups: readonly LyricLineGroup[],
  translationGroups: readonly LyricLineGroup[],
  duration: number
): ClassifiedLyricLine[] {
  const resolved: ArkResolvedLyricLine[] = groups.map((g, idx) => {
    const first = g.lines[0]?.text.trim() ?? "";
    const second =
      g.lines.length > 1
        ? g.lines
            .slice(1)
            .map((l) => l.text.trim())
            .filter(Boolean)
            .join(" · ")
        : null;
    const nextStart = groups[idx + 1]?.start ?? duration;
    const tEnd = Math.max(g.start + 0.35, Math.min(duration, nextStart));
    const transMatch = translationGroups.find((tg) => Math.abs(tg.start - g.start) <= 0.65);
    const transText =
      second ||
      (transMatch
        ? transMatch.lines
            .map((l) => l.text.trim())
            .filter(Boolean)
            .join(" · ")
        : null);
    const visibleChars = segmentLyricFilmGraphemes(first.replace(/\s+/g, "")).length;
    const revealSpan = clamp(visibleChars * 0.16, 0.45, Math.max(0.45, (tEnd - g.start) * 0.86));
    return {
      index: idx,
      tStart: g.start,
      tEnd,
      tRevealEnd: Math.min(tEnd, g.start + revealSpan),
      text: first,
      translation: transText,
      wordUnits: [],
      source: "song-lrc",
    };
  });
  return classifyResolvedLines(resolved, duration);
}

// ---------------------------------------------------------------------------
// Rotated OBB Anti-Overlap Test (Separating Axis Theorem for 2D Boxes)
// ---------------------------------------------------------------------------

interface OrientedBox {
  x: number;
  y: number;
  hw: number;
  hh: number;
  rot: number;
}

export function obbIntersects(a: OrientedBox, b: OrientedBox, padding = 120): boolean {
  const cosA = Math.cos(a.rot);
  const sinA = Math.sin(a.rot);
  const cosB = Math.cos(b.rot);
  const sinB = Math.sin(b.rot);

  const ahw = a.hw + padding * 0.5;
  const ahh = a.hh + padding * 0.5;
  const bhw = b.hw + padding * 0.5;
  const bhh = b.hh + padding * 0.5;

  const dx = b.x - a.x;
  const dy = b.y - a.y;

  const axes: readonly [number, number][] = [
    [cosA, sinA],
    [-sinA, cosA],
    [cosB, sinB],
    [-sinB, cosB],
  ];

  for (const [ax, ay] of axes) {
    const dist = Math.abs(dx * ax + dy * ay);
    const projA = ahw * Math.abs(cosA * ax + sinA * ay) + ahh * Math.abs(-sinA * ax + cosA * ay);
    const projB = bhw * Math.abs(cosB * ax + sinB * ay) + bhh * Math.abs(-sinB * ax + cosB * ay);
    if (dist > projA + projB) return false;
  }

  return true;
}

// ---------------------------------------------------------------------------
// Prototype & Transition Selection (13 Prototypes + Style-Weighted Selection)
// ---------------------------------------------------------------------------

interface DraftNode {
  section: ArkSectionKind;
  tStart: number;
  tEnd: number;
  tRevealEnd: number;
  text: string;
  translation: string | null;
  wordUnits?: readonly TimedLyricUnit[];
  subLabel: string;
}

const SECTION_PROTOTYPE_POOL: Record<ArkSectionKind, readonly ArkNodePrototype[]> = {
  intro: [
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
    "SPLIT_EDITORIAL_SPREAD",
    "MONUMENTAL_MASK_REVEAL",
    "PRTS_DOSSIER",
    "LONE_TRAIL_TELEMETRY",
  ],
  verse: [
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
    "CONSTRUCTIVIST_SLASH",
    "MONUMENTAL_MASK_REVEAL",
    "SPLIT_EDITORIAL_SPREAD",
    "TOPOGRAPHIC_INK_STELE",
    "KINETIC_TRACKING_RING",
    "SWISS_STAIRCASE",
    "PRTS_DOSSIER",
    "LONE_TRAIL_TELEMETRY",
    "PRTS_DECODE_STREAM",
    "VERTICAL_STELE",
  ],
  "pre-chorus": [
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
    "CONSTRUCTIVIST_SLASH",
    "KINETIC_TRACKING_RING",
    "MONUMENTAL_MASK_REVEAL",
    "MSR_SYNESTHESIA_WAVE",
    "PRTS_DECODE_STREAM",
    "SWISS_STAIRCASE",
    "VERTICAL_STELE",
  ],
  chorus: [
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
    "CONSTRUCTIVIST_SLASH",
    "MONUMENTAL_MASK_REVEAL",
    "PORTAL_THROUGH_LETTER",
    "POLARITY_SLAM",
    "KINETIC_TRACKING_RING",
    "SPLIT_EDITORIAL_SPREAD",
    "SWISS_STAIRCASE",
    "MSR_SYNESTHESIA_WAVE",
    "TOPOGRAPHIC_INK_STELE",
  ],
  bridge: [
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
    "SPLIT_EDITORIAL_SPREAD",
    "TOPOGRAPHIC_INK_STELE",
    "LONE_TRAIL_TELEMETRY",
    "KINETIC_TRACKING_RING",
    "PORTAL_THROUGH_LETTER",
    "VERTICAL_STELE",
  ],
  interlude: [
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
    "SPLIT_EDITORIAL_SPREAD",
    "KINETIC_TRACKING_RING",
    "MONUMENTAL_MASK_REVEAL",
    "LONE_TRAIL_TELEMETRY",
    "MSR_SYNESTHESIA_WAVE",
  ],
  instrumental: ALL_ARK_PROTOTYPES,
  outro: [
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
    "SPLIT_EDITORIAL_SPREAD",
    "MONUMENTAL_MASK_REVEAL",
    "TOPOGRAPHIC_INK_STELE",
    "PRTS_DOSSIER",
  ],
};

function prototypeDimensions(
  prototype: ArkNodePrototype,
  text: string
): { w: number; h: number; zoom: number } {
  const len = segmentLyricFilmGraphemes(text).length;
  switch (prototype) {
    case "PRTS_DOSSIER":
      return { w: clamp(860 + len * 14, 880, 1280), h: 480, zoom: 1.02 };
    case "SWISS_STAIRCASE":
      return { w: clamp(980 + len * 16, 980, 1380), h: 560, zoom: 0.94 };
    case "VERTICAL_STELE":
      return { w: 620, h: clamp(680 + len * 14, 680, 920), zoom: 0.96 };
    case "POLARITY_SLAM":
      return { w: clamp(960 + len * 14, 960, 1320), h: 440, zoom: 1.12 };
    case "PORTAL_THROUGH_LETTER":
      return { w: 1120, h: 640, zoom: 1.08 };
    case "LONE_TRAIL_TELEMETRY":
      return { w: 1180, h: 520, zoom: 0.98 };
    case "PRTS_DECODE_STREAM":
      return { w: clamp(920 + len * 12, 920, 1260), h: 440, zoom: 1.04 };
    case "MSR_SYNESTHESIA_WAVE":
      return { w: 1220, h: 540, zoom: 0.96 };
    case "CONSTRUCTIVIST_SLASH":
      return { w: clamp(1060 + len * 14, 1060, 1420), h: 560, zoom: 0.98 };
    case "MONUMENTAL_MASK_REVEAL":
      return { w: clamp(1040 + len * 16, 1040, 1440), h: 520, zoom: 1.02 };
    case "SPLIT_EDITORIAL_SPREAD":
      return { w: 1280, h: 580, zoom: 0.94 };
    case "TOPOGRAPHIC_INK_STELE":
      return { w: 760, h: clamp(680 + len * 12, 680, 900), zoom: 0.94 };
    case "KINETIC_TRACKING_RING":
      return { w: 1140, h: 580, zoom: 1.0 };
    case "PRTS_TACTICAL_VIEWPORT":
      return { w: clamp(1260 + len * 8, 1260, 1420), h: 580, zoom: 0.96 };
    case "APOLLO_ORBITAL_PLATE":
      return { w: clamp(1460 + len * 6, 1460, 1560), h: 540, zoom: 0.9 };
    case "BABEL_REDACTED_FOLIO":
      return { w: clamp(1140 + len * 10, 1140, 1320), h: 660, zoom: 0.96 };
    case "ENDFIELD_CAD_MONOLITH":
      return { w: clamp(1460 + len * 6, 1460, 1560), h: 560, zoom: 0.91 };
    case "NOIR_CONTACT_SHEET":
      return { w: clamp(1440 + len * 6, 1440, 1540), h: 600, zoom: 0.92 };
    case "YAN_CARTOGRAPHY_SCROLL":
      return { w: clamp(920 + len * 6, 920, 1060), h: 760, zoom: 0.93 };
    case "LATERANO_ROSE_ALTAR":
      return { w: clamp(1340 + len * 6, 1340, 1440), h: 680, zoom: 0.92 };
    case "AEGIR_ABYSSAL_CHART":
      return { w: clamp(1480 + len * 6, 1480, 1580), h: 560, zoom: 0.89 };
    case "KJERAG_GLACIER_PLATE":
      return { w: clamp(1380 + len * 6, 1380, 1460), h: 660, zoom: 0.92 };
    case "VICTORIA_OPERA_STAGE":
      return { w: clamp(1420 + len * 6, 1420, 1480), h: 660, zoom: 0.91 };
    case "SAMI_AURORA_MONOLITH":
      return { w: clamp(1380 + len * 6, 1380, 1460), h: 680, zoom: 0.91 };
    case "KAZIMIERZ_ARENA_DECK":
      return { w: clamp(1420 + len * 6, 1420, 1480), h: 640, zoom: 0.92 };
  }
}

const ROMAN_NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const CJK_NUMERALS = ["壹", "贰", "叁", "肆", "伍", "陆", "柒", "捌", "玖", "拾", "拾壹", "拾贰"];

function toRomanNumeral(n: number): string {
  if (n >= 1 && n <= ROMAN_NUMERALS.length) return ROMAN_NUMERALS[n - 1]!;
  return String(n);
}

function toCjkNumeral(n: number): string {
  if (n >= 1 && n <= CJK_NUMERALS.length) return CJK_NUMERALS[n - 1]!;
  return String(n);
}

function buildStyleNativeWatermark(
  styleId: number,
  actIndex: number,
  seqIndex: number,
  section: ArkSectionKind,
  codePrefix: string,
  title: string,
  nodeIndex: number,
  enteringNewAct: boolean
): { text: string; subtext: string } {
  const actNum = actIndex + 1;
  const seqNum = seqIndex + 1;
  const padAct = String(actNum).padStart(2, "0");
  const padSeq = String(seqNum).padStart(2, "0");
  const padNode = String(nodeIndex + 1).padStart(2, "0");
  const romanAct = toRomanNumeral(actNum);
  const romanSeq = toRomanNumeral(seqNum);
  const cjkAct = toCjkNumeral(actNum);
  const cjkSeq = toCjkNumeral(seqNum);
  const sectionUpper = section.toUpperCase();
  const safeTitle = title.trim() || "SIGNAL";

  switch (styleId) {
    case 1:
      return {
        text: enteringNewAct ? `EPOCH ${romanAct} // LONE TRAIL` : `ORBITAL EPOCH · ${romanSeq}`,
        subtext: `TRIMOUNT APOLLO · ${sectionUpper} // ${codePrefix}-${padNode}`,
      };
    case 2:
      return {
        text: enteringNewAct ? `CODEX ${romanAct} · BABEL` : `FOLIO ${romanSeq} · ARCHIVE`,
        subtext: `KAZDEL MANUSCRIPT · ${sectionUpper} // ${codePrefix}-${padNode}`,
      };
    case 3:
      return {
        text: enteringNewAct ? `PHASE-${padAct} // ENDFIELD` : `GRID-${padSeq} // ${sectionUpper}`,
        subtext: `TALOS-II BUS · ${safeTitle} // ${codePrefix}-${padNode}`,
      };
    case 4:
      return {
        text: enteringNewAct
          ? `ATTO ${romanAct} · SIRACUSA`
          : `ATTO ${romanAct} · SCENA ${romanSeq}`,
        subtext: `PELLICOLA 35MM · ${sectionUpper} // ${codePrefix}-${padNode}`,
      };
    case 5:
      return {
        text: enteringNewAct ? `大荒勘测 · 幕${cjkAct}` : `大荒勘测 · 卷${cjkSeq}`,
        subtext: `${safeTitle} · 舆图 ${cjkSeq} // ${codePrefix}-${padNode}`,
      };
    case 6:
      return {
        text: enteringNewAct ? `HYMNUS ${romanAct} · LATERANO` : `CANTICLE ${romanSeq} · SANCTUS`,
        subtext: `LITURGICAL FOLIO · ${sectionUpper} // ${codePrefix}-${padNode}`,
      };
    case 7:
      return {
        text: enteringNewAct
          ? `TRENCH ${romanAct} · AEGIR`
          : `ABYSSAL ZONE -${3800 + seqNum * 400}M`,
        subtext: `BATHYMETRY · ${sectionUpper} // ${codePrefix}-${padNode}`,
      };
    case 8:
      return {
        text: enteringNewAct
          ? `CREST ${romanAct} // KJERAG`
          : `KARLAN PEAK · ${3800 + seqNum * 320}M`,
        subtext: `SACRED GLACIER · ${sectionUpper} // ${codePrefix}-${padNode}`,
      };
    case 9:
      return {
        text: enteringNewAct ? `ACT ${romanAct} // VICTORIA` : `LONDINIUM · OPUS ${romanSeq}`,
        subtext: `ROYAL OPERA · ${sectionUpper} // ${codePrefix}-${padNode}`,
      };
    case 10:
      return {
        text: enteringNewAct ? `EPOCH ${romanAct} // SAMI` : `BOREAL FROST · RUNE ${romanSeq}`,
        subtext: `AURORA WOODCUT · ${sectionUpper} // ${codePrefix}-${padNode}`,
      };
    case 11:
      return {
        text: enteringNewAct
          ? `ROUND ${padAct} // KAZIMIERZ`
          : `ARENA-${padSeq} // ${sectionUpper}`,
        subtext: `GRAND KNIGHT MAJOR · ${safeTitle} // ${codePrefix}-${padNode}`,
      };
    case 0:
    default:
      return {
        text: enteringNewAct ? `ACT-${padAct} // PRTS` : `SEC-${padSeq} // ${sectionUpper}`,
        subtext: `${safeTitle} :: ${codePrefix}-${padNode}`,
      };
  }
}

/** Strict whitelist selector (`?? 0` fallback prevents cross-medium style leaks). */
function selectWeightedPrototype(
  candidates: readonly ArkNodePrototype[],
  styleId: number,
  seed: number
): ArkNodePrototype {
  const style = resolveArkArtStyle(styleId);
  let totalWeight = 0;
  const weights = candidates.map((p) => {
    const w = style.prototypeWeights[p] ?? 0;
    totalWeight += w;
    return w;
  });
  if (totalWeight <= 0) {
    // Pick strictly from style's own whitelisted prototypes rather than leaking foreign ones
    const whitelisted = Object.entries(style.prototypeWeights)
      .filter(([, w]) => w > 0)
      .map(([k]) => k as ArkNodePrototype);
    if (whitelisted.length > 0) {
      return whitelisted[seed % whitelisted.length]!;
    }
    return candidates[seed % candidates.length]!;
  }
  let r = ((seed >>> 0) / 4294967296) * totalWeight;
  for (let i = 0; i < candidates.length; i += 1) {
    r -= weights[i]!;
    if (r <= 0) return candidates[i]!;
  }
  return candidates[candidates.length - 1]!;
}

// ---------------------------------------------------------------------------
// Draft Node Assembly (Real Lyrics + >=1.8s Intro + Refrain Echo Interludes)
// ---------------------------------------------------------------------------

function buildDraftsFromRealLyrics(
  resolved: readonly ArkResolvedLyricLine[],
  duration: number,
  title: string,
  artist: string,
  album: string,
  seed: string,
  resolveStyleIdAtTime: (t: number) => number
): DraftNode[] {
  const classified = classifyResolvedLines(resolved, duration);
  const safeTitle = title.trim() || "UNTITLED RECORD";
  const safeArtist = artist.trim() || "MONSTER SIREN RECORDS";
  const chorusRefrains = classified.filter((c) => c.section === "chorus");

  const drafts: DraftNode[] = [];
  let interludeCount = 0;

  // Opening title sequence whenever first lyric starts >= 1.8s
  const firstStart = classified[0]?.tStart ?? 0;
  if (firstStart >= 1.8) {
    drafts.push({
      section: "intro",
      tStart: 0,
      tEnd: firstStart,
      tRevealEnd: Math.min(firstStart, 1.8),
      text: safeTitle,
      translation: album ? `${safeArtist} // ${album}` : safeArtist,
      subLabel: "OPENING // TITLE CARD",
    });
  }

  for (let i = 0; i < classified.length; i += 1) {
    const line = classified[i]!;
    const nextLine = classified[i + 1];
    const isFirst = drafts.length === 0;
    const tStart = isFirst ? 0 : line.tStart;

    // Detect >= 4.0s interlude gaps between vocal lines (after a reasonable line dwell)
    const gapToNext = nextLine ? nextLine.tStart - line.tStart : duration - line.tStart;
    const vocalDwell = clamp(
      segmentLyricFilmGraphemes(line.text).length * 0.24 + 1.4,
      2.2,
      Math.max(2.2, gapToNext - 4.0)
    );
    const hasInterludeAfter = Boolean(nextLine) && gapToNext >= 7.2;
    const tEnd = hasInterludeAfter
      ? Math.min(nextLine!.tStart - 4.0, line.tStart + vocalDwell)
      : nextLine
        ? Math.max(tStart + 0.35, Math.min(duration, nextLine.tStart))
        : Math.min(
            duration,
            Math.max(tStart + 0.35, duration - (duration - line.tStart >= 6.5 ? 4.5 : 0))
          );

    drafts.push({
      section: line.section,
      tStart,
      tEnd,
      tRevealEnd: Math.min(tEnd, line.tRevealEnd),
      text: line.text,
      translation: line.translation,
      wordUnits: line.wordUnits,
      subLabel: `${line.section.toUpperCase()} // L${String(i + 1).padStart(2, "0")}`,
    });

    if (hasInterludeAfter && nextLine && nextLine.tStart - tEnd >= 3.8) {
      const styleId = resolveStyleIdAtTime(tEnd);
      const refrain =
        chorusRefrains.length > 0 ? chorusRefrains[interludeCount % chorusRefrains.length]! : null;
      const poetic = pickStylePoeticEntry(
        styleId,
        hashString(`${seed}:interlude:${interludeCount}`)
      );
      interludeCount += 1;

      drafts.push({
        section: "interlude",
        tStart: tEnd,
        tEnd: nextLine.tStart,
        tRevealEnd: Math.min(nextLine.tStart, tEnd + 2.2),
        text: refrain ? refrain.text : poetic.text,
        translation: refrain
          ? (refrain.translation ?? `${safeTitle} · REFRAIN ECHO`)
          : poetic.translation,
        subLabel: refrain ? "REFRAIN ECHO // INTERLUDE" : `EPIGRAPH // ${poetic.code}`,
      });
    }
  }

  // Outro title card if final lyric leaves >= 4.0s tail
  const lastDraft = drafts[drafts.length - 1];
  if (lastDraft && duration - lastDraft.tEnd >= 3.5) {
    drafts.push({
      section: "outro",
      tStart: lastDraft.tEnd,
      tEnd: duration,
      tRevealEnd: Math.min(duration, lastDraft.tEnd + 2.0),
      text: safeTitle,
      translation: `${safeArtist}${album ? ` // ${album}` : ""}`,
      subLabel: "FINALE // END OF TRANSMISSION",
    });
  }

  // Ensure exact contiguous coverage with zero time gaps
  for (let i = 0; i < drafts.length - 1; i += 1) {
    const cur = drafts[i]!;
    const nxt = drafts[i + 1]!;
    if (nxt.tStart > cur.tStart + 0.15) {
      cur.tEnd = nxt.tStart;
      cur.tRevealEnd = Math.min(cur.tEnd, cur.tRevealEnd);
    }
  }
  if (drafts.length > 0) {
    drafts[drafts.length - 1]!.tEnd = Math.max(drafts[drafts.length - 1]!.tStart + 0.5, duration);
  }

  return drafts;
}

/**
 * Compile a complete deterministic infinite-canvas V2 world plan for a song.
 */
export function buildArknightsWorldPlan(input: ArkPlanInput): ArkWorldPlan {
  const safeDuration = Number.isFinite(input.duration) && input.duration > 0 ? input.duration : 180;
  const seed = `${input.songId ?? "ark"}:${input.title}:${Math.round(safeDuration)}`;

  // 1. Resolve lyrics via the 4-layer zero-drop engine
  const lyricsRes = resolveArknightsLyrics({
    songId: input.songId,
    title: input.title,
    artist: input.artist,
    album: input.album,
    duration: safeDuration,
    storedLyric: input.storedLyric,
    lyricsText: input.lyricsText,
    translationLyricsText: input.translationLyricsText,
    transliterationLyricsText: input.transliterationLyricsText,
    lyricFillMode: input.lyricFillMode,
    cachedLinerNote: input.cachedLinerNote,
    emotion: input.emotion,
  });

  // Preserve LyricFilmProgram on plan for backward compatibility with downstream diagnostics
  const legacyParsed = parseTimedLyrics(input.lyricsText);
  const program = compileLyricFilmProgram(legacyParsed, seed, safeDuration);

  // 2. Build preliminary style schedule to supply style IDs for poetic MV / interlude epigraphs
  const prelimSchedule = buildStyleDirectorSchedule({
    seed,
    duration: safeDuration,
    emotion: input.emotion,
    styleMode: input.styleMode,
    colorScheme: input.colorScheme,
  });
  const prelimStyleAt = (t: number) => findActForTime(prelimSchedule, t).styleId;

  // 3. Build drafts (real lyrics OR poetic 4.8s–7.2s/shot MV storyboard)
  const drafts: DraftNode[] = lyricsRes.hasRealLyrics
    ? buildDraftsFromRealLyrics(
        lyricsRes.lines,
        safeDuration,
        input.title,
        input.artist,
        input.album,
        seed,
        prelimStyleAt
      )
    : buildPoeticMvDraftLines({
        title: input.title,
        artist: input.artist,
        album: input.album,
        duration: safeDuration,
        seed,
        minimalMode: lyricsRes.sourceKind === "minimal-instrumental",
        cachedLinerNote: input.cachedLinerNote,
        emotion: input.emotion,
        resolveStyleIdAtTime: prelimStyleAt,
      });

  // 4. Build final cue-aligned Multi-Act Style Schedule & wire Portal-to-New-Style transitions!
  const cueCandidates: ArkActCueCandidate[] = drafts.map((d, idx) => {
    const prevDraft = idx > 0 ? drafts[idx - 1] : null;
    const prevEligiblePortal =
      idx >= 2 &&
      idx < drafts.length - 1 &&
      d.tEnd - d.tStart >= 1.2 &&
      Boolean(prevDraft && prevDraft.tEnd - prevDraft.tStart >= 1.4) &&
      (d.section === "chorus" || d.section === "bridge" || d.section === "pre-chorus");
    return {
      index: idx,
      tStart: d.tStart,
      tEnd: d.tEnd,
      section: d.section,
      isShortLine: d.tEnd - d.tStart < 0.75,
      prevWasPortal: prevEligiblePortal,
    };
  });

  const styleSchedule = buildStyleDirectorSchedule({
    seed,
    duration: safeDuration,
    cues: cueCandidates,
    emotion: input.emotion,
    styleMode: input.styleMode,
    colorScheme: input.colorScheme,
  });

  // Pre-mark portal nodes that lead directly into a W1 style act cut
  const forcedPortalPredecessors = new Set<number>();
  for (const act of styleSchedule.acts) {
    if (act.actIndex > 0 && act.transitionIn === "W1" && act.cueNodeIndex >= 2) {
      const predIdx = act.cueNodeIndex - 1;
      const predDraft = drafts[predIdx];
      const curDraft = drafts[act.cueNodeIndex];
      if (
        predDraft &&
        curDraft &&
        predDraft.tEnd - predDraft.tStart >= 1.1 &&
        curDraft.tEnd - curDraft.tStart >= 0.75
      ) {
        forcedPortalPredecessors.add(predIdx);
      }
    }
  }

  // 5. Place nodes in Act Island clusters with OBB/SAT anti-overlap guarantee
  const nodes: ArkCanvasNode[] = [];
  const placedBoxes: OrientedBox[] = [];
  const edges: ArkTraceEdge[] = [];
  const watermarks: ArkSectorWatermark[] = [];

  let cursorX = 0;
  let cursorY = 0;
  let currentRot = 0; // bounded strictly to {-PI/2, 0, +PI/2}
  let lastT3Time = -99;
  let lastT3Dir = 1;
  let lastT6Time = -99;
  let prevPrototype: ArkNodePrototype | null = null;
  let prevSection: ArkSectionKind | null = null;
  let prevActIndex = -1;

  const STEP_VECTORS: Record<ArkTransitionKind, readonly [number, number]> = {
    T1: [1, 0],
    T2: [0, 1],
    T3: [0.85, 0.55],
    T4: [0.92, -0.35],
    T5: [0.7071, 0.7071],
    T6: [1.15, -0.62],
  };

  const FALLBACK_DIRS: readonly [number, number][] = [
    [1, 0],
    [0, 1],
    [0.7071, 0.7071],
    [0.7071, -0.7071],
    [0, -1],
    [-0.7071, 0.7071],
    [-1, 0],
    [-0.7071, -0.7071],
  ];

  for (let i = 0; i < drafts.length; i += 1) {
    const draft = drafts[i]!;
    const act = findActForTime(styleSchedule, draft.tStart);
    const actStyle = resolveArkArtStyle(act.styleId);
    const enteringNewAct = prevActIndex >= 0 && act.actIndex !== prevActIndex;
    const nodeSeed = hashString(`${seed}:node:${i}:${act.styleId}:${draft.text.slice(0, 16)}`);
    const lineDuration = Math.max(0.25, draft.tEnd - draft.tStart);
    const isShortLine = lineDuration < 0.75;

    // 5a. Choose prototype weighted by active act's art style without back-to-back repeats
    const nextDraft = drafts[i + 1];
    const nextIsShortLine = nextDraft ? nextDraft.tEnd - nextDraft.tStart < 0.75 : true;
    const pool = SECTION_PROTOTYPE_POOL[draft.section] ?? ALL_ARK_PROTOTYPES;
    const filteredPool = pool.filter((p) => {
      if (p === prevPrototype && pool.length > 1) return false;
      if (
        (p === "VERTICAL_STELE" || p === "TOPOGRAPHIC_INK_STELE") &&
        !isCjkDominant(draft.text) &&
        draft.text.length > 22
      ) {
        return false;
      }
      if (
        p === "PORTAL_THROUGH_LETTER" &&
        (i === drafts.length - 1 || nextIsShortLine || forcedPortalPredecessors.has(i + 1))
      ) {
        return false;
      }
      return true;
    });
    const candidates = filteredPool.length > 0 ? filteredPool : pool;
    const prototype: ArkNodePrototype =
      forcedPortalPredecessors.has(i) && nodes[i - 1]?.prototype !== "PORTAL_THROUGH_LETTER"
        ? "PORTAL_THROUGH_LETTER"
        : selectWeightedPrototype(candidates, act.styleId, nodeSeed);
    prevPrototype = prototype;

    // 5b. Choose AE camera transition & enforce anti-vertigo hard limits
    let transitionIn: ArkTransitionKind = "T1";
    let nextRot = currentRot;
    let steleMode: "A" | "B" | undefined;

    if (i === 0) {
      transitionIn = "T6";
      nextRot = 0;
    } else if (isShortLine) {
      transitionIn = i % 2 === 0 ? "T1" : "T2";
      nextRot = currentRot;
    } else {
      const canRoll90 = draft.tStart - lastT3Time >= 12.0 && lineDuration >= 1.35;
      const canT6 = draft.tStart - lastT6Time >= 14.0;
      const enteringChorus = draft.section === "chorus" && prevSection !== "chorus";
      const prevWasPortal = nodes[i - 1]?.prototype === "PORTAL_THROUGH_LETTER";

      if (prevWasPortal) {
        // T4 Portal Z-Dive punches strictly OUT OF the giant portal glyph into this node
        transitionIn = "T4";
        nextRot = currentRot;
      } else if (
        draft.section === "interlude" ||
        draft.section === "outro" ||
        (enteringNewAct && canT6) ||
        (enteringChorus && canT6)
      ) {
        transitionIn = "T6";
        if (currentRot !== 0 && (canRoll90 || draft.section === "outro")) {
          nextRot = 0;
          lastT3Time = draft.tStart;
        } else {
          nextRot = currentRot;
        }
        lastT6Time = draft.tStart;
      } else if (prototype === "VERTICAL_STELE") {
        if (currentRot === 0 && canRoll90) {
          transitionIn = "T3";
          steleMode = "B";
          const dir = -lastT3Dir;
          nextRot = dir * (Math.PI / 2);
          lastT3Dir = dir;
          lastT3Time = draft.tStart;
        } else if (currentRot !== 0 && canRoll90) {
          transitionIn = "T3";
          steleMode = "A";
          nextRot = 0;
          lastT3Time = draft.tStart;
        } else {
          transitionIn = "T2";
          nextRot = currentRot;
          steleMode = Math.abs(nextRot) > 0.1 ? "B" : "A";
        }
      } else if (canRoll90 && (nodeSeed % 7 === 0 || currentRot !== 0)) {
        transitionIn = "T3";
        if (currentRot === 0) {
          const dir = -lastT3Dir;
          nextRot = dir * (Math.PI / 2);
          lastT3Dir = dir;
        } else {
          nextRot = 0;
        }
        lastT3Time = draft.tStart;
      } else if (
        prototype === "POLARITY_SLAM" ||
        prototype === "CONSTRUCTIVIST_SLASH" ||
        draft.section === "pre-chorus"
      ) {
        transitionIn = nodeSeed % 2 === 0 ? "T5" : "T1";
      } else {
        const roll = nodeSeed % 3;
        transitionIn = roll === 0 ? "T1" : roll === 1 ? "T2" : "T5";
      }
    }

    if (prototype === "VERTICAL_STELE" && !steleMode) {
      steleMode = Math.abs(nextRot) > 0.1 ? "B" : "A";
    }
    currentRot = nextRot;

    const dims = prototypeDimensions(prototype, draft.text);
    const transDuration =
      i === 0
        ? 0.9
        : isShortLine
          ? clamp(lineDuration * 0.42, 0.2, 0.34)
          : transitionIn === "T6"
            ? clamp(lineDuration * 0.55, 0.72, 1.35)
            : transitionIn === "T4"
              ? clamp(lineDuration * 0.48, 0.56, 0.95)
              : transitionIn === "T3"
                ? clamp(lineDuration * 0.44, 0.52, 0.85)
                : clamp(lineDuration * 0.38, 0.36, 0.68);

    // 5c. Act Island placement with strict OBB/SAT anti-overlap guarantee
    let nx = 0;
    let ny = 0;

    if (i > 0) {
      const prev = nodes[i - 1]!;
      const [vx, vy] = STEP_VECTORS[transitionIn];
      const dirFlip = (nodeSeed & 1) === 0 ? 1 : -1;
      const baseDx = transitionIn === "T1" ? Math.abs(vx) : vx;
      const baseDy = transitionIn === "T2" ? vy * dirFlip : vy * (i % 3 === 0 ? -1 : 1);

      // Act Island spacing: tighter editorial clustering within the same act so neighboring
      // typography peeks organically at viewport edges; bold macro leap across act boundaries!
      const marginGap = enteringNewAct
        ? 580
        : transitionIn === "T6"
          ? 520
          : isShortLine
            ? 170
            : 210;
      const baseSpacing = (Math.max(prev.w, prev.h) + Math.max(dims.w, dims.h)) * 0.5 + marginGap;

      let placed = false;
      const dirsToTry: [number, number][] = [
        [baseDx, baseDy],
        ...FALLBACK_DIRS.map(([fx, fy]): [number, number] => [fx, fy]),
      ];

      outer: for (let ring = 0; ring < 7; ring += 1) {
        const dist = baseSpacing + ring * 340;
        for (const [dx, dy] of dirsToTry) {
          const norm = Math.hypot(dx, dy) || 1;
          const candX = Math.round((cursorX + (dx / norm) * dist) / ARK_GRID.unit) * ARK_GRID.unit;
          const candY = Math.round((cursorY + (dy / norm) * dist) / ARK_GRID.unit) * ARK_GRID.unit;
          const candBox: OrientedBox = {
            x: candX,
            y: candY,
            hw: dims.w * 0.5,
            hh: dims.h * 0.5,
            rot: nextRot,
          };

          let overlaps = false;
          for (const existing of placedBoxes) {
            if (obbIntersects(candBox, existing, 128)) {
              overlaps = true;
              break;
            }
          }
          if (!overlaps) {
            nx = candX;
            ny = candY;
            placed = true;
            break outer;
          }
        }
      }

      if (!placed) {
        let maxX = cursorX;
        for (const box of placedBoxes) {
          maxX = Math.max(maxX, box.x + Math.max(box.hw, box.hh));
        }
        nx = Math.round((maxX + Math.max(dims.w, dims.h) + 260) / ARK_GRID.unit) * ARK_GRID.unit;
        ny = cursorY;
      }
    }

    cursorX = nx;
    cursorY = ny;

    const node: ArkCanvasNode = {
      id: `ark-node-${i}`,
      index: i,
      seed: nodeSeed,
      actIndex: act.actIndex,
      styleId: act.styleId,
      section: draft.section,
      prototype,
      tStart: draft.tStart,
      tEnd: draft.tEnd,
      tRevealEnd: draft.tRevealEnd,
      text: draft.text,
      heroKeyword: extractHeroKeyword(draft.text),
      translation: draft.translation,
      wordUnits: draft.wordUnits,
      codeTag: `${actStyle.codePrefix}-${String(i + 1).padStart(3, "0")} // ${draft.section.toUpperCase()}`,
      subLabel: draft.subLabel,
      x: nx,
      y: ny,
      w: dims.w,
      h: dims.h,
      rot: nextRot,
      targetZoom: dims.zoom,
      transitionIn,
      transitionDuration: transDuration,
      steleMode,
      isShortLine,
    };

    nodes.push(node);
    placedBoxes.push({
      x: nx,
      y: ny,
      hw: dims.w * 0.5,
      hh: dims.h * 0.5,
      rot: nextRot,
    });

    if (i > 0) {
      const prev = nodes[i - 1]!;
      const pts = buildWeldedTracePoints(prev.x, prev.y, node.x, node.y, i % 2 === 0);
      edges.push({
        fromIndex: i - 1,
        toIndex: i,
        points: pts,
        tActivate: node.tStart,
        isActBridge: enteringNewAct,
      });
    }

    if (draft.section !== prevSection || enteringNewAct) {
      const wmLabels = buildStyleNativeWatermark(
        act.styleId,
        act.actIndex,
        watermarks.length,
        draft.section,
        actStyle.codePrefix,
        input.title,
        i,
        enteringNewAct
      );
      watermarks.push({
        x: nx - dims.w * 0.35,
        y: ny - dims.h * 0.72,
        text: wmLabels.text,
        subtext: wmLabels.subtext,
        section: draft.section,
        rot: 0,
        actIndex: act.actIndex,
        styleId: act.styleId,
      });
      prevSection = draft.section;
    }
    prevActIndex = act.actIndex;
  }

  // Compute global poster bounds + Chorus Originium Hub
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let chorusSumX = 0;
  let chorusSumY = 0;
  let chorusCount = 0;

  for (const n of nodes) {
    const ext = Math.max(n.w, n.h) * 0.65 + 220;
    minX = Math.min(minX, n.x - ext);
    maxX = Math.max(maxX, n.x + ext);
    minY = Math.min(minY, n.y - ext);
    maxY = Math.max(maxY, n.y + ext);
    if (n.section === "chorus") {
      chorusSumX += n.x;
      chorusSumY += n.y;
      chorusCount += 1;
    }
  }

  if (!Number.isFinite(minX)) {
    minX = -960;
    maxX = 960;
    minY = -540;
    maxY = 540;
  }

  const centerX = (minX + maxX) * 0.5;
  const centerY = (minY + maxY) * 0.5;
  const width = Math.max(1920, maxX - minX);
  const height = Math.max(1080, maxY - minY);

  const chorusHub =
    chorusCount > 0
      ? {
          x: chorusSumX / chorusCount,
          y: chorusSumY / chorusCount,
          radius: clamp(Math.min(width, height) * 0.24, 420, 1280),
        }
      : {
          x: centerX,
          y: centerY,
          radius: clamp(Math.min(width, height) * 0.22, 420, 1080),
        };

  return {
    seed,
    duration: safeDuration,
    instrumental: !lyricsRes.hasRealLyrics,
    lyricsSourceKind: lyricsRes.sourceKind,
    title: input.title,
    artist: input.artist,
    album: input.album,
    program,
    styleSchedule,
    nodes,
    edges,
    watermarks,
    chorusHub,
    bounds: {
      minX,
      maxX,
      minY,
      maxY,
      centerX,
      centerY,
      width,
      height,
    },
  };
}

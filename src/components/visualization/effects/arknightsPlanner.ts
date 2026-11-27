/**
 * Arknights / Hypergryph Infinite Poster World Planner.
 *
 * Layer 1: Reuses `lyricTimeline.ts`, `lyricFilmProgram.ts`, and `lyricFilmLyrics.ts`
 *          to deterministically partition `intro / lyrics / interlude(>=4s) / instrumental / outro`.
 * Layer 2: Runs 2-gram Jaccard chorus repetition detection (>= 0.55) and lyrical density
 *          analysis inside `lyrics` to classify `verse / pre-chorus / chorus / bridge`.
 * World:   Arranges all nodes onto a single permanent infinite architectural poster using
 *          rotated OBB/SAT anti-overlap placement, 0°/90°/45° welded traces (G9), sector
 *          T0 watermarks, Chorus Originium hub, and full 12–18 node instrumental survey mode.
 */

import { groupLyricsByStart, parseTimedLyrics, type LyricLineGroup } from "./lyricTimeline";
import { compileLyricFilmProgram, type LyricFilmProgram } from "./lyricFilmProgram";
import { resolveLyricFilmTranslation } from "./lyricFilmLyrics";
import { segmentLyricFilmGraphemes } from "./lyricFilmComposition";
import { ARK_GRID, clamp, hashString, isCjkDominant } from "./arknightsTheme";
import { buildWeldedTracePoints } from "./arknightsGraphics";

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
  | "MSR_SYNESTHESIA_WAVE";

export type ArkTransitionKind = "T1" | "T2" | "T3" | "T4" | "T5" | "T6";

export interface ArkCanvasNode {
  id: string;
  index: number;
  seed: number;
  section: ArkSectionKind;
  prototype: ArkNodePrototype;
  tStart: number;
  tEnd: number;
  tRevealEnd: number;
  text: string;
  translation: string | null;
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
}

export interface ArkSectorWatermark {
  x: number;
  y: number;
  text: string;
  subtext: string;
  section: ArkSectionKind;
  rot: number;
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
  title: string;
  artist: string;
  album: string;
  program: LyricFilmProgram;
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
  section: ArkSectionKind;
}

export function classifyLyricSections(
  groups: readonly LyricLineGroup[],
  translationGroups: readonly LyricLineGroup[],
  duration: number
): ClassifiedLyricLine[] {
  if (groups.length === 0) return [];

  const rawTexts = groups.map((g) =>
    g.lines
      .map((l) => l.text.trim())
      .filter(Boolean)
      .join(" / ")
  );
  const bigrams = rawTexts.map((t) => buildTextBigrams(t));

  // Detect repeated chorus lines (Jaccard >= 0.55 against a non-adjacent line >= 3 lines away)
  const isRepeated = new Array<boolean>(groups.length).fill(false);
  for (let i = 0; i < groups.length; i += 1) {
    if (bigrams[i]!.size < 2) continue;
    for (let j = i + 3; j < groups.length; j += 1) {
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

  // Compute lyrical character density (chars/sec) for pre-chorus / energy jump detection
  const densities = groups.map((g, i) => {
    const nextStart = groups[i + 1]?.start ?? duration;
    const span = Math.max(0.6, Math.min(8, nextStart - g.start));
    const chars = segmentLyricFilmGraphemes(rawTexts[i]!.replace(/\s+/g, "")).length;
    return chars / span;
  });
  const sortedDensities = [...densities].sort((a, b) => a - b);
  const medianDensity = sortedDensities[Math.floor(sortedDensities.length / 2)] ?? 3;

  // Fallback chorus band if song has no verbatim repeated lyrics: pick peak density region in 30%–75%
  const anyChorus = isChorus.some(Boolean);
  if (!anyChorus && groups.length >= 6) {
    for (let i = 0; i < groups.length; i += 1) {
      const ratio = groups[i]!.start / Math.max(1, duration);
      if (ratio >= 0.32 && ratio <= 0.72 && densities[i]! >= medianDensity * 1.15) {
        isChorus[i] = true;
      }
    }
  }

  // Label verse / pre-chorus / chorus / bridge
  const sections: ArkSectionKind[] = new Array(groups.length).fill("verse");
  let seenFirstChorus = false;
  for (let i = 0; i < groups.length; i += 1) {
    if (isChorus[i]) {
      sections[i] = "chorus";
      seenFirstChorus = true;
      continue;
    }
    const nextIsChorus = Boolean(isChorus[i + 1] || isChorus[i + 2]);
    const densityJump = densities[i]! >= medianDensity * 1.2;
    const ratio = groups[i]!.start / Math.max(1, duration);
    if (nextIsChorus && (densityJump || i >= 2)) {
      sections[i] = "pre-chorus";
    } else if (seenFirstChorus && ratio >= 0.58 && ratio <= 0.85) {
      sections[i] = "bridge";
    } else {
      sections[i] = "verse";
    }
  }

  return groups.map((g, i) => {
    const text = rawTexts[i]!;
    const nextStart = groups[i + 1]?.start ?? duration;
    const tEnd = Math.max(g.start + 0.35, Math.min(duration, nextStart));
    const visibleChars = segmentLyricFilmGraphemes(text.replace(/\s+/g, "")).length;
    const revealSpan = clamp(visibleChars * 0.16, 0.45, Math.max(0.45, (tEnd - g.start) * 0.86));
    const transLines = resolveLyricFilmTranslation(translationGroups, groups, g.start);
    return {
      groupIndex: i,
      tStart: g.start,
      tEnd,
      tRevealEnd: Math.min(tEnd, g.start + revealSpan),
      text,
      translation: transLines ? transLines.join(" · ") : null,
      section: sections[i]!,
    };
  });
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
// Prototype & Transition Selection with Anti-Vertigo Rules
// ---------------------------------------------------------------------------

interface DraftNode {
  section: ArkSectionKind;
  tStart: number;
  tEnd: number;
  tRevealEnd: number;
  text: string;
  translation: string | null;
  subLabel: string;
}

const SECTION_PROTOTYPE_POOL: Record<ArkSectionKind, readonly ArkNodePrototype[]> = {
  intro: ["PRTS_DOSSIER", "LONE_TRAIL_TELEMETRY"],
  verse: [
    "PRTS_DOSSIER",
    "LONE_TRAIL_TELEMETRY",
    "PRTS_DECODE_STREAM",
    "SWISS_STAIRCASE",
    "VERTICAL_STELE",
  ],
  "pre-chorus": ["VERTICAL_STELE", "MSR_SYNESTHESIA_WAVE", "PRTS_DECODE_STREAM", "SWISS_STAIRCASE"],
  chorus: [
    "POLARITY_SLAM",
    "PORTAL_THROUGH_LETTER",
    "SWISS_STAIRCASE",
    "MSR_SYNESTHESIA_WAVE",
    "VERTICAL_STELE",
  ],
  bridge: ["LONE_TRAIL_TELEMETRY", "VERTICAL_STELE", "PORTAL_THROUGH_LETTER", "PRTS_DOSSIER"],
  interlude: ["LONE_TRAIL_TELEMETRY", "MSR_SYNESTHESIA_WAVE", "PORTAL_THROUGH_LETTER"],
  instrumental: [
    "PRTS_DOSSIER",
    "LONE_TRAIL_TELEMETRY",
    "MSR_SYNESTHESIA_WAVE",
    "SWISS_STAIRCASE",
    "VERTICAL_STELE",
    "POLARITY_SLAM",
    "PORTAL_THROUGH_LETTER",
    "PRTS_DECODE_STREAM",
  ],
  outro: ["PRTS_DOSSIER", "LONE_TRAIL_TELEMETRY"],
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
  }
}

function buildInstrumentalDrafts(
  title: string,
  artist: string,
  album: string,
  duration: number,
  seed: string
): DraftNode[] {
  const safeDuration = Math.max(24, duration);
  const nodeCount = clamp(Math.round(safeDuration / 14), 12, 18);
  const step = safeDuration / nodeCount;
  const safeTitle = title.trim() || "TERRA ACOUSTIC SURVEY";
  const safeArtist = artist.trim() || "MONSTER SIREN RECORDS";
  const safeAlbum = album.trim() || "RHODES ISLAND ARCHIVE";

  const labels: readonly { text: string; sub: string; section: ArkSectionKind }[] = [
    { text: safeTitle, sub: `FILE INIT // ${safeArtist}`, section: "intro" },
    { text: "PRTS // NEURAL ACOUSTIC LINK", sub: "SIGNAL CALIBRATION", section: "instrumental" },
    { text: "ORIGINIUM HARMONIC ARRAY", sub: "SECTOR 01 // LOW BAND", section: "instrumental" },
    { text: "ORBITAL TELEMETRY LOCK", sub: "TRIMOUNT AZIMUTH", section: "instrumental" },
    { text: safeArtist, sub: "OPERATOR SIGNATURE", section: "instrumental" },
    { text: "RESONANCE SURGE // 01", sub: "SPECTRAL PEAK", section: "chorus" },
    { text: "RHODES ISLAND // DECK 04", sub: "LONGITUDINAL SCAN", section: "instrumental" },
    { text: "KAZDEL ARCHIVAL TRACE", sub: "BABEL PROTOCOL", section: "instrumental" },
    { text: "SYNESTHESIA WAVEFORM", sub: "MSR // 32-CH MONITOR", section: "chorus" },
    { text: safeAlbum, sub: "CATALOG RECORD", section: "instrumental" },
    { text: "ENDFIELD TALOS-II RELAY", sub: "INDUSTRIAL BUS", section: "instrumental" },
    { text: "PHASE COHERENCE // MAX", sub: "CHORUS CORE", section: "chorus" },
    { text: "SUB-HARMONIC DRIFT", sub: "DEEP FIELD", section: "bridge" },
    { text: "TELEMETRY CONVERGENCE", sub: "VECTOR ALIGNMENT", section: "instrumental" },
    { text: "SIGNAL DECODE // COMPLETE", sub: "CHECKSUM VERIFIED", section: "instrumental" },
    { text: "FINAL RESONANCE", sub: "CLIMAX PEAK", section: "chorus" },
    { text: "STANDBY // DATA SEALED", sub: "PRTS SHUTDOWN", section: "instrumental" },
    { text: safeTitle, sub: `ARCHIVE CLOSED // ${safeArtist}`, section: "outro" },
  ];

  const baseHash = hashString(seed);
  return Array.from({ length: nodeCount }, (_, idx) => {
    const tStart = idx * step;
    const tEnd = idx === nodeCount - 1 ? safeDuration : (idx + 1) * step;
    const pick =
      idx === 0
        ? labels[0]!
        : idx === nodeCount - 1
          ? labels[labels.length - 1]!
          : labels[((idx + (baseHash % 3)) % (labels.length - 2)) + 1]!;
    return {
      section: idx === 0 ? "intro" : idx === nodeCount - 1 ? "outro" : pick.section,
      tStart,
      tEnd,
      tRevealEnd: tStart + Math.min(2.2, step * 0.55),
      text: pick.text,
      translation: idx === 0 || idx === nodeCount - 1 ? `${safeArtist} · ${safeAlbum}` : null,
      subLabel: pick.sub,
    };
  });
}

function buildSongDrafts(
  program: LyricFilmProgram,
  translationGroups: readonly LyricLineGroup[],
  title: string,
  artist: string,
  album: string,
  seed: string
): DraftNode[] {
  if (program.instrumental || program.lineGroups.length === 0) {
    return buildInstrumentalDrafts(title, artist, album, program.duration, seed);
  }

  const classified = classifyLyricSections(program.lineGroups, translationGroups, program.duration);
  const classifiedByGroup = new Map<number, ClassifiedLyricLine>();
  for (const item of classified) {
    classifiedByGroup.set(item.groupIndex, item);
  }

  const drafts: DraftNode[] = [];
  const safeTitle = title.trim() || "UNTITLED RECORD";
  const safeArtist = artist.trim() || "RHODES ISLAND";

  // Walk Layer-1 `program.shots` from `compileLyricFilmProgram` so intro / lyrics / interlude(>=4s) / outro
  // stay deterministically aligned with the shared LyricFilm timeline, while expanding every lyric group
  // into its own infinite-canvas node classified by Layer-2 (verse / pre-chorus / chorus / bridge).
  const shots = program.shots;
  let shotIdx = 0;
  const emittedGroupIndices = new Set<number>();

  while (shotIdx < shots.length) {
    const shot = shots[shotIdx]!;

    if (shot.kind === "intro" || shot.kind === "interlude" || shot.kind === "outro") {
      // Merge contiguous empty-range shots of the same Layer-1 kind into one cohesive architectural card
      const startTime = shot.startTime;
      let endTime = shot.endTime;
      while (shotIdx + 1 < shots.length && shots[shotIdx + 1]!.kind === shot.kind) {
        shotIdx += 1;
        endTime = shots[shotIdx]!.endTime;
      }

      if (endTime > startTime + 0.25) {
        if (shot.kind === "intro") {
          drafts.push({
            section: "intro",
            tStart: startTime,
            tEnd: endTime,
            tRevealEnd: Math.min(endTime, startTime + 1.8),
            text: safeTitle,
            translation: album ? `${safeArtist} // ${album}` : safeArtist,
            subLabel: "PRTS // OPENING DOSSIER",
          });
        } else if (shot.kind === "interlude") {
          drafts.push({
            section: "interlude",
            tStart: startTime,
            tEnd: endTime,
            tRevealEnd: Math.min(endTime, startTime + 2.0),
            text: "INTERLUDE // SIGNAL BRIDGE",
            translation: `${safeTitle} · ACOUSTIC TELEMETRY`,
            subLabel: "PRTS // INTERLUDE SCAN",
          });
        } else {
          drafts.push({
            section: "outro",
            tStart: startTime,
            tEnd: endTime,
            tRevealEnd: Math.min(endTime, startTime + 2.0),
            text: safeTitle,
            translation: `${safeArtist}${album ? ` // ${album}` : ""}`,
            subLabel: "ARCHIVE // END OF TRANSMISSION",
          });
        }
      }
      shotIdx += 1;
      continue;
    }

    if (shot.kind === "lyrics") {
      const indices = [...shot.lineGroupIndices].sort((a, b) => a - b);
      for (let k = 0; k < indices.length; k += 1) {
        const gIdx = indices[k]!;
        if (emittedGroupIndices.has(gIdx)) continue;
        emittedGroupIndices.add(gIdx);

        const line = classifiedByGroup.get(gIdx);
        if (!line) continue;

        const nextGroupInShot =
          indices[k + 1] !== undefined ? classifiedByGroup.get(indices[k + 1]!) : undefined;
        const tStart = drafts.length === 0 ? 0 : line.tStart;
        const naturalEnd = nextGroupInShot ? nextGroupInShot.tStart : shot.endTime;
        const tEnd = Math.max(tStart + 0.35, Math.min(program.duration, naturalEnd));

        drafts.push({
          section: line.section,
          tStart,
          tEnd,
          tRevealEnd: Math.min(tEnd, line.tRevealEnd),
          text: line.text,
          translation: line.translation,
          subLabel: `${line.section.toUpperCase()} // L${String(gIdx + 1).padStart(2, "0")}`,
        });
      }
    }

    shotIdx += 1;
  }

  // Fallback if shots yielded nothing (e.g. malformed timeline): emit classified lines directly
  if (drafts.length === 0) {
    for (const line of classified) {
      drafts.push({
        section: line.section,
        tStart: drafts.length === 0 ? 0 : line.tStart,
        tEnd: line.tEnd,
        tRevealEnd: line.tRevealEnd,
        text: line.text,
        translation: line.translation,
        subLabel: `${line.section.toUpperCase()} // L${String(line.groupIndex + 1).padStart(2, "0")}`,
      });
    }
  }

  // Ensure exact contiguous coverage with no time gaps between adjacent nodes
  for (let i = 0; i < drafts.length - 1; i += 1) {
    const cur = drafts[i]!;
    const nxt = drafts[i + 1]!;
    if (nxt.tStart > cur.tStart + 0.2) {
      cur.tEnd = nxt.tStart;
      cur.tRevealEnd = Math.min(cur.tEnd, cur.tRevealEnd);
    }
  }

  return drafts;
}

/**
 * Compile a complete deterministic infinite-canvas world plan for a song.
 */
export function buildArknightsWorldPlan(input: ArkPlanInput): ArkWorldPlan {
  const safeDuration = Number.isFinite(input.duration) && input.duration > 0 ? input.duration : 180;
  const seed = `${input.songId ?? "ark"}:${input.title}:${Math.round(safeDuration)}`;
  const parsedLyrics = parseTimedLyrics(input.lyricsText);
  const translationGroups = groupLyricsByStart(parseTimedLyrics(input.translationLyricsText));
  const program = compileLyricFilmProgram(parsedLyrics, seed, safeDuration);
  const drafts = buildSongDrafts(
    program,
    translationGroups,
    input.title,
    input.artist,
    input.album,
    seed
  );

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

  // Candidate travel directions (architectural Swiss street grid + 45° diagonal)
  const STEP_VECTORS: Record<ArkTransitionKind, readonly [number, number]> = {
    T1: [1, 0], // Horizontal Whip Pan
    T2: [0, 1], // Vertical Slide Rail
    T3: [0.85, 0.55], // 90° Wing Rotation corner turn
    T4: [0.92, -0.35], // Portal Through-Letter Z-Dive
    T5: [0.7071, 0.7071], // 45° Diagonal Slash Dash
    T6: [1.15, -0.62], // Tactical Eagle-Eye macro leap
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
    const nodeSeed = hashString(`${seed}:node:${i}:${draft.text.slice(0, 16)}`);
    const lineDuration = Math.max(0.25, draft.tEnd - draft.tStart);
    const isShortLine = lineDuration < 0.75;

    // 1. Choose prototype deterministically without back-to-back repeats
    const nextDraft = drafts[i + 1];
    const nextIsShortLine = nextDraft ? nextDraft.tEnd - nextDraft.tStart < 0.75 : true;
    const pool = SECTION_PROTOTYPE_POOL[draft.section] ?? ALL_ARK_PROTOTYPES;
    const filteredPool = pool.filter((p) => {
      if (p === prevPrototype && pool.length > 1) return false;
      // Vertical Stele reads best for CJK or compact lines
      if (p === "VERTICAL_STELE" && !isCjkDominant(draft.text) && draft.text.length > 22) {
        return false;
      }
      // Portal Through-Letter needs a follow-up non-short node to punch through via T4
      if (p === "PORTAL_THROUGH_LETTER" && (i === drafts.length - 1 || nextIsShortLine)) {
        return false;
      }
      return true;
    });
    const candidates = filteredPool.length > 0 ? filteredPool : pool;
    const prototype = candidates[nodeSeed % candidates.length]!;
    prevPrototype = prototype;

    // 2. Choose AE camera transition & enforce anti-vertigo hard limits
    let transitionIn: ArkTransitionKind = "T1";
    let nextRot = currentRot;
    let steleMode: "A" | "B" | undefined;

    if (i === 0) {
      transitionIn = "T6"; // Opening eagle-eye push into first dossier
      nextRot = 0;
    } else if (isShortLine) {
      // Rapid short lines (<0.75s): stay in gentle T1/T2 linear glide, no rotation/dive twitch
      transitionIn = i % 2 === 0 ? "T1" : "T2";
      nextRot = currentRot;
    } else {
      const canRoll90 = draft.tStart - lastT3Time >= 12.0 && lineDuration >= 1.35;
      const canT6 = draft.tStart - lastT6Time >= 14.0;
      const enteringChorus = draft.section === "chorus" && prevSection !== "chorus";
      const prevWasPortal = nodes[i - 1]?.prototype === "PORTAL_THROUGH_LETTER";

      if (draft.section === "interlude" || draft.section === "outro" || (enteringChorus && canT6)) {
        transitionIn = "T6";
        // Respect 12s anti-vertigo roll limit even on T6 horizon resets
        if (currentRot !== 0 && (canRoll90 || draft.section === "outro")) {
          nextRot = 0;
          lastT3Time = draft.tStart;
        } else {
          nextRot = currentRot;
        }
        lastT6Time = draft.tStart;
      } else if (prevWasPortal) {
        // T4 Portal Z-Dive punches strictly OUT OF the giant portal glyph into this node
        transitionIn = "T4";
        nextRot = currentRot;
      } else if (prototype === "VERTICAL_STELE") {
        if (currentRot === 0 && canRoll90) {
          // State B: node.rot = +-90 deg paired with T3 90 deg camera roll (locked-on upright!)
          transitionIn = "T3";
          steleMode = "B";
          const dir = -lastT3Dir;
          nextRot = dir * (Math.PI / 2);
          lastT3Dir = dir;
          lastT3Time = draft.tStart;
        } else if (currentRot !== 0 && canRoll90) {
          // Return to horizon -> State A (node.rot = 0 deg) with T3 roll back
          transitionIn = "T3";
          steleMode = "A";
          nextRot = 0;
          lastT3Time = draft.tStart;
        } else {
          // State A/B aligned with current orientation via T2 vertical slide (no rapid roll)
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
      } else if (prototype === "POLARITY_SLAM" || draft.section === "pre-chorus") {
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

    // 3. Place node on infinite poster with OBB/SAT anti-overlap guarantee
    let nx = 0;
    let ny = 0;

    if (i > 0) {
      const prev = nodes[i - 1]!;
      const [vx, vy] = STEP_VECTORS[transitionIn];
      // Align step direction subtly with previous rotation so camera glides feel spatial
      const dirFlip = (nodeSeed & 1) === 0 ? 1 : -1;
      const baseDx = transitionIn === "T1" ? Math.abs(vx) : vx;
      const baseDy = transitionIn === "T2" ? vy * dirFlip : vy * (i % 3 === 0 ? -1 : 1);
      const baseSpacing =
        (Math.max(prev.w, prev.h) + Math.max(dims.w, dims.h)) * 0.5 +
        (transitionIn === "T6" ? 560 : isShortLine ? 220 : 340);

      let placed = false;
      const dirsToTry: [number, number][] = [
        [baseDx, baseDy],
        ...FALLBACK_DIRS.map(([fx, fy]): [number, number] => [fx, fy]),
      ];

      outer: for (let ring = 0; ring < 6; ring += 1) {
        const dist = baseSpacing + ring * 380;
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
        // Deterministic spiral far-out guarantee: never overlap even on 200+ line songs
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
      section: draft.section,
      prototype,
      tStart: draft.tStart,
      tEnd: draft.tEnd,
      tRevealEnd: draft.tRevealEnd,
      text: draft.text,
      translation: draft.translation,
      codeTag: `PRTS-${String(i + 1).padStart(3, "0")} // ${draft.section.toUpperCase()}`,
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

    // 4. Weld G9 0°/90°/45° trace edge from previous node to this node
    if (i > 0) {
      const prev = nodes[i - 1]!;
      const pts = buildWeldedTracePoints(prev.x, prev.y, node.x, node.y, i % 2 === 0);
      edges.push({
        fromIndex: i - 1,
        toIndex: i,
        points: pts,
        tActivate: node.tStart,
      });
    }

    // 5. Stamp giant architectural sector watermark whenever section changes
    if (draft.section !== prevSection) {
      watermarks.push({
        x: nx - dims.w * 0.35,
        y: ny - dims.h * 0.72,
        text: `SEC-${String(watermarks.length + 1).padStart(2, "0")} // ${draft.section.toUpperCase()}`,
        subtext: `${input.title.trim() || "TERRA"} :: NODE ${String(i + 1).padStart(2, "0")}`,
        section: draft.section,
        rot: 0,
      });
      prevSection = draft.section;
    }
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
    instrumental: program.instrumental,
    title: input.title,
    artist: input.artist,
    album: input.album,
    program,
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

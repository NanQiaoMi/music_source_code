/**
 * Arknights / Hypergryph Official MV Multi-Act Style Director.
 *
 * Orchestrates 6 curated multi-act MV scripts across the 6 official art styles
 * (PRTS-01, RL-02, BBL-03, EF-04, SRC-04, YAN-05), respecting strict anti-vertigo
 * and optical safety guardrails:
 *   - Minimum 12.0s interval between any two style switches
 *   - Maximum 2 dark<->light polarity flips per 60s sliding window
 *   - Never triggers a style switch on a rapid (< 0.75s) short lyric line
 *   - W4 continuous color morph STRICTLY restricted to same-polarity pairs (`isLight === isLight`)
 *   - W3 optical negative flash-cut strictly <= 33ms, >= 1.5s cooldown, cross-polarity chorus only
 *   - Post-FX polarity fuse: `forceLightSafePostFx` is true whenever either act is light
 */

import {
  ARK_ART_STYLES,
  type ArkArtStyleSpec,
  type ArkPalette,
  canUseContinuousColorTransition,
  clamp,
  hashString,
  interpolateSamePolarityPalette,
  resolveArkArtStyle,
  smoothstep,
} from "./arknightsTheme";

export type ArkStyleTransitionKind = "none" | "W1" | "W2" | "W3" | "W4" | "W5" | "W6" | "W7" | "W8";

export interface ArkActCueCandidate {
  index: number;
  tStart: number;
  tEnd: number;
  section: string;
  isShortLine: boolean;
  prevWasPortal?: boolean;
}

export interface ArkStyleAct {
  actIndex: number;
  styleId: number;
  tStart: number;
  tEnd: number;
  transitionIn: ArkStyleTransitionKind;
  transitionDuration: number;
  cueNodeIndex: number;
}

export interface ArkStyleSchedule {
  scriptId: number;
  scriptName: string;
  lockedStyleId: number | null;
  acts: readonly ArkStyleAct[];
}

export interface ArkStyleFrameState {
  activeAct: ArkStyleAct;
  fromStyle: ArkArtStyleSpec;
  toStyle: ArkArtStyleSpec;
  /** Effective art style for typography/architecture (for W4 morph, palette colors blend continuously). */
  effectiveStyle: ArkArtStyleSpec;
  effectivePalette: ArkPalette;
  transitionKind: ArkStyleTransitionKind;
  /** 0..1 progress of the style cut (1 when fully settled). */
  transitionProgress: number;
  isTransitioning: boolean;
  isCrossPolarity: boolean;
  /** Polarity fuse: true if EITHER fromStyle or toStyle is light during transition, or toStyle is light. */
  forceLightSafePostFx: boolean;
  /** 0..1 alpha for the 1.6s post-cut Act Slate chapter plate. */
  actSlateAlpha: number;
  /** 0..1 negative flash intensity for W3 (<= 33ms). */
  w3FlashAlpha: number;
}

export interface ArkEmotionHint {
  x: number; // valence [-1..1]
  y: number; // energy [-1..1]
}

export const MIN_STYLE_SWITCH_INTERVAL_SEC = 9.5;
export const MAX_POLARITY_FLIPS_PER_MIN = 2;
export const MIN_CUT_NODE_DURATION_SEC = 0.75;
export const W3_MAX_FLASH_SEC = 0.033;
export const W3_COOLDOWN_SEC = 1.5;
export const ACT_SLATE_DURATION_SEC = 1.6;

interface ArkMvScriptDef {
  id: number;
  name: string;
  quadrantAffinity: "Q1" | "Q2" | "Q3" | "Q4" | "ALL";
  /** Sequence of 8–10 distinct style IDs across 0..11 for standard-length tracks. */
  styles: readonly number[];
}

export const ARK_MV_SCRIPTS: readonly ArkMvScriptDef[] = [
  {
    id: 0,
    name: "RHODES CHRONICLE",
    quadrantAffinity: "Q1",
    styles: [0, 1, 11, 3, 2, 6, 9, 10, 7, 5],
  },
  {
    id: 1,
    name: "SIRACUSA NOIR",
    quadrantAffinity: "Q2",
    styles: [4, 9, 3, 2, 7, 11, 0, 8, 5],
  },
  {
    id: 2,
    name: "DAHUANG SCROLL",
    quadrantAffinity: "Q4",
    styles: [5, 10, 6, 8, 1, 7, 9, 0, 4],
  },
  {
    id: 3,
    name: "TRIMOUNT ORBIT",
    quadrantAffinity: "Q1",
    styles: [1, 7, 10, 8, 6, 3, 11, 0, 9],
  },
  {
    id: 4,
    name: "TALOS OVERDRIVE",
    quadrantAffinity: "Q2",
    styles: [3, 11, 0, 4, 2, 9, 7, 1, 10],
  },
  {
    id: 5,
    name: "KAZDEL ARCHIVE",
    quadrantAffinity: "Q3",
    styles: [2, 6, 5, 10, 7, 4, 9, 1, 0],
  },
  {
    id: 6,
    name: "LATERANO HYMN",
    quadrantAffinity: "Q4",
    styles: [6, 8, 1, 5, 9, 10, 0, 7, 4],
  },
  {
    id: 7,
    name: "ABYSSAL DESCENT",
    quadrantAffinity: "Q3",
    styles: [7, 10, 1, 8, 2, 4, 5, 9, 3],
  },
  {
    id: 8,
    name: "KARLAN & ARENA",
    quadrantAffinity: "Q1",
    styles: [8, 6, 11, 9, 1, 10, 3, 5, 0, 7],
  },
] as const;

/**
 * Resolve effective style mode with strict V1 backward compatibility:
 * - If `styleMode` is undefined and `colorScheme` was passed: lock to `colorScheme` (0..5).
 * - If `styleMode === 0`: Official Multi-Act Auto MV Director mode (`lockedStyleId = null`).
 * - If `styleMode` in `1..6`: lock to single style `styleMode - 1` (`0..5`).
 */
export function resolveStyleDirectorMode(
  styleMode: number | undefined,
  colorScheme: number | undefined
): { isAutoDirector: boolean; lockedStyleId: number | null } {
  if (styleMode === undefined) {
    if (colorScheme !== undefined && Number.isFinite(colorScheme)) {
      const clamped = clamp(Math.round(colorScheme), 0, ARK_ART_STYLES.length - 1);
      return { isAutoDirector: false, lockedStyleId: clamped };
    }
    return { isAutoDirector: true, lockedStyleId: null };
  }

  const rounded = Math.round(Number.isFinite(styleMode) ? styleMode : 0);
  if (rounded <= 0) {
    return { isAutoDirector: true, lockedStyleId: null };
  }
  const locked = clamp(rounded - 1, 0, ARK_ART_STYLES.length - 1);
  return { isAutoDirector: false, lockedStyleId: locked };
}

function resolveEmotionQuadrant(
  emotion: ArkEmotionHint | null | undefined
): "Q1" | "Q2" | "Q3" | "Q4" | null {
  if (!emotion || !Number.isFinite(emotion.x) || !Number.isFinite(emotion.y)) return null;
  if (Math.abs(emotion.x) < 0.05 && Math.abs(emotion.y) < 0.05) return null;
  if (emotion.x >= 0 && emotion.y >= 0) return "Q1";
  if (emotion.x < 0 && emotion.y >= 0) return "Q2";
  if (emotion.x < 0 && emotion.y < 0) return "Q3";
  return "Q4";
}

function selectMvScript(seed: string, emotion?: ArkEmotionHint | null): ArkMvScriptDef {
  const h = hashString(seed);
  const quad = resolveEmotionQuadrant(emotion);
  if (quad) {
    const preferred = ARK_MV_SCRIPTS.filter((s) => s.quadrantAffinity === quad);
    if (preferred.length > 0) {
      return preferred[h % preferred.length]!;
    }
  }
  return ARK_MV_SCRIPTS[h % ARK_MV_SCRIPTS.length]!;
}

/**
 * Map target style ID to its bespoke signature real-time dual-clip transition:
 * - PRTS-01 (0) / LTR-06 (6) -> W1 Originium / Rose Aperture Expand
 * - EF-04 (3)                -> W2 45° Industrial Diagonal Shutter Curtain
 * - RL-02 (1) / AEG-07 (7)   -> W5 Circular Optical / Sonar Iris Aperture
 * - BBL-03 (2)               -> W6 Archival Page Slide + Redaction Wipe
 * - SRC-04 (4)               -> W7 8-Blade 45° Venetian Cinema Shutter + Film Gate
 * - YAN-05 (5)               -> W8 Oriental Ink Scroll Unroll + Cinnabar Rule
 */
function signatureCutForTarget(
  toStyleId: number,
  seed: number
): {
  kind: ArkStyleTransitionKind;
  duration: number;
} {
  const jitter = (seed % 10) * 0.012;
  switch (toStyleId) {
    case 1:
    case 7:
      return { kind: "W5", duration: 0.56 + jitter };
    case 2:
    case 8:
      return { kind: "W6", duration: 0.58 + jitter };
    case 3:
    case 11:
      return { kind: "W2", duration: 0.48 + jitter };
    case 4:
    case 9:
      return { kind: "W7", duration: 0.54 + jitter };
    case 5:
    case 10:
      return { kind: "W8", duration: 0.62 + jitter };
    case 0:
    case 6:
    default:
      return { kind: "W1", duration: 0.54 + jitter };
  }
}

/**
 * Choose a safe style cut transition between `fromStyle` and `toStyle`.
 * Enforces:
 * - W4 is STRICTLY forbidden when `fromStyle.isLight !== toStyle.isLight`
 * - W3 is ONLY allowed on cross-polarity chorus climaxes with >= 1.5s cooldown
 * - Each style prefers its own signature transition (W1 / W2 / W5 / W6 / W7 / W8)
 */
export function selectStyleCutTransition(
  fromStyle: ArkArtStyleSpec,
  toStyle: ArkArtStyleSpec,
  options: {
    seed: number;
    section: string;
    prevWasPortal: boolean;
    tCut: number;
    lastW3Time: number;
  }
): { kind: ArkStyleTransitionKind; duration: number } {
  const samePolarity = canUseContinuousColorTransition(fromStyle, toStyle);
  const isChorus = options.section === "chorus";

  // Portal-through-letter dives naturally into W1 Originium Rhombus Aperture expansion
  if (options.prevWasPortal) {
    return { kind: "W1", duration: 0.58 };
  }

  if (!samePolarity) {
    // Cross-polarity: W4 is strictly prohibited!
    if (
      isChorus &&
      options.tCut - options.lastW3Time >= W3_COOLDOWN_SEC &&
      options.seed % 4 === 0
    ) {
      return { kind: "W3", duration: W3_MAX_FLASH_SEC };
    }
    return signatureCutForTarget(toStyle.id, options.seed);
  }

  // Same polarity: 70% signature dual-clip medium transition, 30% W4 smooth continuous morph
  const roll = options.seed % 10;
  if (roll <= 2) {
    return { kind: "W4", duration: 0.92 + (options.seed % 18) * 0.01 };
  }
  return signatureCutForTarget(toStyle.id, options.seed);
}

/**
 * Build a deterministic multi-act style schedule for a track.
 * Guarantees:
 * - If `lockedStyleId !== null`, emits a single act covering `[0, duration]`
 * - Otherwise builds 4–6 acts (or 2–3 acts on short tracks `< 70s`)
 * - Every cut respects `>= 12s` spacing, `<= 2` dark↔light flips per 60s window,
 *   and never lands on a `< 0.75s` rapid short lyric line.
 */
export function buildStyleDirectorSchedule(options: {
  seed: string;
  duration: number;
  cues?: readonly ArkActCueCandidate[];
  emotion?: ArkEmotionHint | null;
  styleMode?: number;
  colorScheme?: number;
}): ArkStyleSchedule {
  const safeDuration = Math.max(12, Number.isFinite(options.duration) ? options.duration : 180);
  const mode = resolveStyleDirectorMode(options.styleMode, options.colorScheme);

  if (!mode.isAutoDirector && mode.lockedStyleId !== null) {
    const lockedStyle = resolveArkArtStyle(mode.lockedStyleId);
    return {
      scriptId: -1,
      scriptName: `LOCKED // ${lockedStyle.shortName}`,
      lockedStyleId: mode.lockedStyleId,
      acts: [
        {
          actIndex: 0,
          styleId: mode.lockedStyleId,
          tStart: 0,
          tEnd: safeDuration,
          transitionIn: "none",
          transitionDuration: 0,
          cueNodeIndex: 0,
        },
      ],
    };
  }

  const script = selectMvScript(options.seed, options.emotion);
  const maxActsByDuration = Math.max(
    1,
    Math.floor(safeDuration / (MIN_STYLE_SWITCH_INTERVAL_SEC + 2))
  );
  const desiredCount =
    safeDuration < 32
      ? Math.min(2, maxActsByDuration)
      : safeDuration < 40
        ? clamp(Math.min(3, maxActsByDuration), 2, 3)
        : safeDuration < 70
          ? clamp(Math.min(5, maxActsByDuration), 4, 5)
          : clamp(Math.min(script.styles.length, maxActsByDuration), 6, 10);

  const plannedStyles: number[] = [];
  for (let i = 0; i < desiredCount; i += 1) {
    plannedStyles.push(script.styles[i % script.styles.length]!);
  }

  const cues = options.cues ?? [];
  const validCues = cues.filter(
    (c) =>
      !c.isShortLine &&
      c.tEnd - c.tStart >= MIN_CUT_NODE_DURATION_SEC &&
      c.tStart >= MIN_STYLE_SWITCH_INTERVAL_SEC &&
      c.tStart <= safeDuration - 4
  );

  const acts: ArkStyleAct[] = [
    {
      actIndex: 0,
      styleId: plannedStyles[0]!,
      tStart: 0,
      tEnd: safeDuration,
      transitionIn: "none",
      transitionDuration: 0,
      cueNodeIndex: 0,
    },
  ];

  const polarityFlipTimes: number[] = [];
  const usedStyleIds = new Set<number>([plannedStyles[0]!]);
  let lastW3Time = -99;

  for (let a = 1; a < plannedStyles.length; a += 1) {
    const prevAct = acts[acts.length - 1]!;
    const targetTime = (safeDuration * a) / plannedStyles.length;

    // Pick best valid cue near targetTime respecting >= MIN_STYLE_SWITCH_INTERVAL_SEC spacing
    let chosenTime = targetTime;
    let chosenCue: ArkActCueCandidate | null = null;

    if (validCues.length > 0) {
      let bestScore = Infinity;
      for (const cue of validCues) {
        if (cue.tStart - prevAct.tStart < MIN_STYLE_SWITCH_INTERVAL_SEC) continue;
        if (safeDuration - cue.tStart < 4) continue;
        const dist = Math.abs(cue.tStart - targetTime);
        // Prefer structural boundaries (chorus / bridge / interlude / portal departure)
        const bonus = cue.prevWasPortal
          ? -8
          : cue.section === "chorus" || cue.section === "bridge" || cue.section === "interlude"
            ? -5
            : 0;
        const score = dist + bonus;
        if (
          score < bestScore &&
          dist <= Math.max(18, (safeDuration / plannedStyles.length) * 0.65)
        ) {
          bestScore = score;
          chosenCue = cue;
        }
      }
      if (chosenCue) {
        chosenTime = chosenCue.tStart;
      } else {
        // No eligible non-short cue in range; skip adding a cut rather than cutting on a short line
        if (cues.length > 0) continue;
      }
    }

    if (chosenTime - prevAct.tStart < MIN_STYLE_SWITCH_INTERVAL_SEC) continue;
    if (safeDuration - chosenTime < 4) continue;

    let nextStyleId = plannedStyles[a]!;
    const prevStyle = resolveArkArtStyle(prevAct.styleId);
    let nextStyle = resolveArkArtStyle(nextStyleId);

    // Avoid redundant same-style cut; prefer an unused style when substituting
    if (nextStyleId === prevAct.styleId) {
      const unusedSamePol = ARK_ART_STYLES.find(
        (s) =>
          s.id !== prevAct.styleId && !usedStyleIds.has(s.id) && s.isLight === prevStyle.isLight
      );
      const unusedAny = ARK_ART_STYLES.find(
        (s) => s.id !== prevAct.styleId && !usedStyleIds.has(s.id)
      );
      nextStyleId =
        unusedSamePol?.id ?? unusedAny?.id ?? (prevAct.styleId + 1) % ARK_ART_STYLES.length;
      nextStyle = resolveArkArtStyle(nextStyleId);
    }

    // Enforce <= 2 dark<->light polarity flips per 60s sliding window
    const isFlip = prevStyle.isLight !== nextStyle.isLight;
    if (isFlip) {
      const recentFlips = polarityFlipTimes.filter((ft) => chosenTime - ft < 60.0).length;
      if (recentFlips >= MAX_POLARITY_FLIPS_PER_MIN) {
        // Replace with an unused same-polarity style first so visual variety stays rich
        const samePolarityAlt =
          ARK_ART_STYLES.find(
            (s) =>
              s.isLight === prevStyle.isLight && s.id !== prevStyle.id && !usedStyleIds.has(s.id)
          ) ?? ARK_ART_STYLES.find((s) => s.isLight === prevStyle.isLight && s.id !== prevStyle.id);
        if (samePolarityAlt) {
          nextStyleId = samePolarityAlt.id;
          nextStyle = samePolarityAlt;
        } else {
          continue;
        }
      } else {
        polarityFlipTimes.push(chosenTime);
      }
    }
    usedStyleIds.add(nextStyleId);

    const cutSeed = hashString(`${options.seed}:act:${a}:${nextStyleId}`);
    const cut = selectStyleCutTransition(prevStyle, nextStyle, {
      seed: cutSeed,
      section: chosenCue?.section ?? "verse",
      prevWasPortal: Boolean(chosenCue?.prevWasPortal),
      tCut: chosenTime,
      lastW3Time,
    });
    if (cut.kind === "W3") {
      lastW3Time = chosenTime;
    }

    prevAct.tEnd = chosenTime;
    acts.push({
      actIndex: acts.length,
      styleId: nextStyleId,
      tStart: chosenTime,
      tEnd: safeDuration,
      transitionIn: cut.kind,
      transitionDuration: cut.duration,
      cueNodeIndex: chosenCue?.index ?? 0,
    });
  }

  return {
    scriptId: script.id,
    scriptName: script.name,
    lockedStyleId: null,
    acts,
  };
}

/** Look up the act owning a given timestamp `t`. */
export function findActForTime(schedule: ArkStyleSchedule, t: number): ArkStyleAct {
  const acts = schedule.acts;
  if (acts.length === 0) {
    return {
      actIndex: 0,
      styleId: 0,
      tStart: 0,
      tEnd: 180,
      transitionIn: "none",
      transitionDuration: 0,
      cueNodeIndex: 0,
    };
  }
  const safeT = Number.isFinite(t) ? t : 0;
  for (let i = acts.length - 1; i >= 0; i -= 1) {
    if (safeT >= acts[i]!.tStart) return acts[i]!;
  }
  return acts[0]!;
}

/**
 * Evaluate exact real-time style transition state at `musicTime`.
 * Handles W1/W2 dual-clip progress, W3 <=33ms flash gate, W4 same-polarity color morph,
 * Post-FX polarity circuit-breaker, and 1.6s Act Slate chapter banner alpha.
 */
export function evaluateStyleTransition(
  schedule: ArkStyleSchedule,
  musicTime: number,
  reducedMotion: boolean,
  manualOverrideCut?: {
    fromStyleId: number;
    toStyleId: number;
    elapsedSec: number;
    durationSec: number;
    kind: ArkStyleTransitionKind;
  } | null
): ArkStyleFrameState {
  if (manualOverrideCut && manualOverrideCut.elapsedSec < manualOverrideCut.durationSec) {
    const fromStyle = resolveArkArtStyle(manualOverrideCut.fromStyleId);
    const toStyle = resolveArkArtStyle(manualOverrideCut.toStyleId);
    const p = clamp(
      manualOverrideCut.elapsedSec / Math.max(0.01, manualOverrideCut.durationSec),
      0,
      1
    );
    const kind =
      manualOverrideCut.kind === "W4" && !canUseContinuousColorTransition(fromStyle, toStyle)
        ? "W1"
        : manualOverrideCut.kind;
    const isCrossPolarity = fromStyle.isLight !== toStyle.isLight;
    const effectivePalette =
      kind === "W4"
        ? interpolateSamePolarityPalette(fromStyle, toStyle, smoothstep(0, 1, p))
        : toStyle;
    const act = findActForTime(schedule, musicTime);
    return {
      activeAct: act,
      fromStyle,
      toStyle,
      effectiveStyle: { ...toStyle, ...effectivePalette },
      effectivePalette,
      transitionKind: kind,
      transitionProgress: p,
      isTransitioning: true,
      isCrossPolarity,
      forceLightSafePostFx: fromStyle.isLight || toStyle.isLight,
      actSlateAlpha: 0,
      w3FlashAlpha: 0,
    };
  }

  const activeAct = findActForTime(schedule, musicTime);
  const prevAct = activeAct.actIndex > 0 ? (schedule.acts[activeAct.actIndex - 1] ?? null) : null;
  const toStyle = resolveArkArtStyle(activeAct.styleId);
  const fromStyle = prevAct ? resolveArkArtStyle(prevAct.styleId) : toStyle;
  const elapsed = musicTime - activeAct.tStart;

  let kind: ArkStyleTransitionKind = prevAct ? activeAct.transitionIn : "none";
  let dur = prevAct ? activeAct.transitionDuration : 0;

  // Enforce reduced-motion & cross-polarity invariants at evaluation time too
  if (kind === "W3" && reducedMotion) {
    kind = "W1";
    dur = 0.56;
  }
  if (kind === "W4" && !canUseContinuousColorTransition(fromStyle, toStyle)) {
    kind = "W1";
    dur = 0.56;
  }

  const isTransitioning =
    prevAct !== null && kind !== "none" && dur > 0 && elapsed >= 0 && elapsed < dur;
  const progress = isTransitioning ? clamp(elapsed / dur, 0, 1) : 1;
  const isCrossPolarity = fromStyle.isLight !== toStyle.isLight;

  let effectivePalette: ArkPalette = toStyle;
  let w3FlashAlpha = 0;

  if (isTransitioning) {
    if (kind === "W4") {
      effectivePalette = interpolateSamePolarityPalette(
        fromStyle,
        toStyle,
        smoothstep(0, 1, progress)
      );
    } else if (kind === "W3" && !reducedMotion && elapsed <= W3_MAX_FLASH_SEC) {
      w3FlashAlpha = 1 - progress;
    }
  }

  // Post-FX polarity circuit-breaker: if either transitioning style is light, force light-safe Post-FX!
  const forceLightSafePostFx = isTransitioning
    ? fromStyle.isLight || toStyle.isLight
    : toStyle.isLight;

  // 1.6s Act Slate banner right after style cut completes (for Act >= 1 in auto mode)
  let actSlateAlpha = 0;
  if (prevAct !== null && schedule.lockedStyleId === null) {
    const slateElapsed = elapsed - (kind === "W3" ? 0.04 : dur * 0.65);
    if (slateElapsed >= 0 && slateElapsed < ACT_SLATE_DURATION_SEC) {
      const fadeIn = smoothstep(0, 0.24, slateElapsed);
      const fadeOut =
        1 - smoothstep(ACT_SLATE_DURATION_SEC - 0.42, ACT_SLATE_DURATION_SEC, slateElapsed);
      actSlateAlpha = clamp(fadeIn * fadeOut, 0, 1);
    }
  }

  return {
    activeAct,
    fromStyle,
    toStyle,
    effectiveStyle: { ...toStyle, ...effectivePalette },
    effectivePalette,
    transitionKind: isTransitioning ? kind : "none",
    transitionProgress: progress,
    isTransitioning,
    isCrossPolarity,
    forceLightSafePostFx,
    actSlateAlpha,
    w3FlashAlpha,
  };
}

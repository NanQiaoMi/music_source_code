/**
 * Arknights / Hypergryph Kinetic Infinite Canvas — Theme, Typography, Grid & Deterministic Utilities.
 *
 * Implements 4 dark/light-safe industrial palettes (PRTS, Lone Trail, Babel, Endfield),
 * 1920x1080 12-column Swiss grid metrics (U = 8u), T0–T6 type scale (T1:T6 = 8:1),
 * 5 specialized font stacks, and a `document.fonts` epoch invalidation hook.
 */

export interface ArkPalette {
  id: number;
  code: string;
  name: string;
  tag: string;
  isLight: boolean;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  accent2: string;
  danger: string;
}

export const ARK_PALETTES: readonly ArkPalette[] = [
  {
    id: 0,
    code: "PRTS-01",
    name: "PRTS 战术终端",
    tag: "RHODES ISLAND // PRTS TERMINAL",
    isLight: false,
    bg: "#111315",
    surface: "#1A1D21",
    ink: "#F2F4F7",
    muted: "#8C939E",
    accent: "#F1C644",
    accent2: "#4AABEA",
    danger: "#FF5E1A",
  },
  {
    id: 1,
    code: "RL-02",
    name: "孤星 LONE TRAIL",
    tag: "RHINE LAB // TRIMOUNT ORBITAL",
    isLight: false,
    bg: "#09111E",
    surface: "#121F33",
    ink: "#F4F5F0",
    muted: "#8398B2",
    accent: "#38B6FF",
    accent2: "#E87A3E",
    danger: "#D9C589",
  },
  {
    id: 2,
    code: "BBL-03",
    name: "巴别塔 BABEL 旧档纸白",
    tag: "BABEL ARCHIVE // KAZDEL FILE",
    isLight: true,
    bg: "#E8E4DA",
    surface: "#DBD6C8",
    ink: "#141416",
    muted: "#5E5B54",
    accent: "#B8292F",
    accent2: "#1F1F23",
    danger: "#9C6B2F",
  },
  {
    id: 3,
    code: "EF-04",
    name: "终末地 ENDFIELD",
    tag: "ENDFIELD IND. // TALOS-II SYS",
    isLight: false,
    bg: "#15171A",
    surface: "#20242A",
    ink: "#FFFFFF",
    muted: "#8E95A0",
    accent: "#FFE600",
    accent2: "#23B7BA",
    danger: "#FF4D2E",
  },
] as const;

export const ARK_THEME_NAMES: readonly string[] = ARK_PALETTES.map((p) => p.name);

export function resolveArkPalette(colorScheme: number): ArkPalette {
  const index = clamp(
    Math.round(Number.isFinite(colorScheme) ? colorScheme : 0),
    0,
    ARK_PALETTES.length - 1
  );
  return ARK_PALETTES[index] ?? ARK_PALETTES[0]!;
}

/** Reference virtual canvas (1920x1080), Swiss 12-column grid, base unit U = 8u. */
export const ARK_GRID = {
  refWidth: 1920,
  refHeight: 1080,
  unit: 8,
  columns: 12,
  gutter: 24, // 3U
  margin: 64, // 8U
  columnWidth: (1920 - 64 * 2 - 24 * 11) / 12, // ~127.33u
} as const;

/** 7-level typographic scale in world units (T1:T6 = 112:14 = 8:1). */
export const ARK_TYPE_SCALE = {
  T0: 224, // Architectural giant background watermark
  T1: 112, // Hero headline / portal monolith (8x T6)
  T2: 68, // Primary kinetic lyric headline
  T3: 42, // Secondary lyric / stele display
  T4: 26, // Sub-headline / translation / section title
  T5: 18, // Tactical dossier caption / callout
  T6: 14, // Micro telemetry / coordinates / barcode label
} as const;

export type ArkTypeTier = keyof typeof ARK_TYPE_SCALE;

export const ARK_FONTS = {
  CJK_SERIF: '"Noto Serif SC", "Source Han Serif SC", "Songti SC", "SimSun", serif',
  CJK_SANS: '"Noto Sans SC", "Source Han Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif',
  LATIN_COND: '"Barlow Condensed", "Oswald", "DIN Condensed", "Arial Narrow", sans-serif',
  LATIN_WIDE: '"Syne", "Space Grotesk", "Montserrat", sans-serif',
  MONO_DATA: '"JetBrains Mono", "Space Mono", ui-monospace, "Cascadia Mono", Consolas, monospace',
} as const;

export type ArkFontRole = keyof typeof ARK_FONTS;

export function buildArkFont(
  role: ArkFontRole,
  sizePx: number,
  weight: number | string = 700
): string {
  const safeSize = Math.max(6, Math.round(sizePx * 10) / 10);
  return `${weight} ${safeSize}px ${ARK_FONTS[role]}`;
}

/**
 * Font loading epoch — increments whenever `document.fonts.ready` or `loadingdone` fires,
 * allowing text measurement caches to automatically invalidate and re-layout after web fonts load.
 */
let arkFontEpoch = 0;
let arkFontListenersAttached = false;

export function ensureArkFontEpochWatcher(): void {
  if (arkFontListenersAttached) return;
  arkFontListenersAttached = true;
  if (typeof document === "undefined") return;
  const fonts = (document as unknown as { fonts?: FontFaceSet }).fonts;
  if (!fonts) return;

  try {
    if (fonts.ready && typeof fonts.ready.then === "function") {
      fonts.ready.then(() => {
        arkFontEpoch += 1;
      });
    }
    if (typeof fonts.addEventListener === "function") {
      fonts.addEventListener("loadingdone", () => {
        arkFontEpoch += 1;
      });
    }
  } catch {
    // Non-standard FontFaceSet in test environments; keep default epoch.
  }
}

export function getArkFontEpoch(): number {
  ensureArkFontEpochWatcher();
  return arkFontEpoch;
}

/** Exposed for unit tests to verify measurement cache invalidation when web fonts finish loading. */
export function bumpArkFontEpochForTest(): number {
  arkFontEpoch += 1;
  return arkFontEpoch;
}

// ---------------------------------------------------------------------------
// Math & Deterministic Helpers
// ---------------------------------------------------------------------------

export function clamp(value: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 === edge0) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Quantize time to `fps` steps (default 12fps) for Arknights local micro-boil / decode ticks. */
export function quantizeStepTime(timeSec: number, fps = 12): number {
  if (!Number.isFinite(timeSec)) return 0;
  if (fps <= 0 || fps >= 58) return timeSec;
  const safeFps = Math.max(1, fps);
  return Math.floor(timeSec * safeFps) / safeFps;
}

export function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

export function hash2D(a: number, b: number): number {
  let h = Math.imul(Math.trunc(a) * 374761393 + Math.trunc(b) * 668265263, 1274126177);
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Color Helpers (Zero-Allocation Fast Hex Parsing)
// ---------------------------------------------------------------------------

const hexRgbCache = new Map<string, readonly [number, number, number]>();

export function parseHexRgb(hex: string): readonly [number, number, number] {
  const cached = hexRgbCache.get(hex);
  if (cached) return cached;
  const cleaned = hex.replace("#", "").trim();
  const full =
    cleaned.length === 3
      ? `${cleaned[0]}${cleaned[0]}${cleaned[1]}${cleaned[1]}${cleaned[2]}${cleaned[2]}`
      : cleaned.padEnd(6, "0").slice(0, 6);
  const num = Number.parseInt(full, 16);
  const rgb: readonly [number, number, number] = Number.isFinite(num)
    ? [(num >> 16) & 255, (num >> 8) & 255, num & 255]
    : [255, 255, 255];
  hexRgbCache.set(hex, rgb);
  return rgb;
}

export function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHexRgb(hex);
  const a = clamp(Number.isFinite(alpha) ? alpha : 1, 0, 1);
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
}

export function isCjkDominant(text: string): boolean {
  if (!text) return false;
  let cjk = 0;
  let visible = 0;
  for (const ch of text) {
    if (/\s/u.test(ch)) continue;
    visible += 1;
    if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/u.test(ch)) {
      cjk += 1;
    }
  }
  return visible > 0 && cjk / visible >= 0.35;
}

/** Arknights PRTS cipher alphabet for 12fps terminal decode stream. */
export const ARK_DECODE_ASCII = "0123456789ABCDEF//-_[]<>#*=+::PRTS";
export const ARK_DECODE_CJK = "源石泰拉罗德神经终端协议解析封锁信号坐标";

export function decodeArkStreamText(
  graphemes: readonly string[],
  progress: number,
  seed: number,
  stepIndex: number
): string {
  const total = graphemes.length;
  if (total === 0) return "";
  const clamped = clamp(progress, 0, 1);
  if (clamped >= 0.999) return graphemes.join("");
  if (clamped <= 0.001) return "";

  const lockedCount = Math.floor(clamped * total);
  const frontierWidth = Math.max(1, Math.min(4, Math.ceil(total * 0.22)));
  const visibleCount = Math.min(total, lockedCount + frontierWidth);

  let out = "";
  for (let i = 0; i < visibleCount; i += 1) {
    const g = graphemes[i] ?? "";
    if (i < lockedCount || /^\s+$/u.test(g)) {
      out += g;
    } else {
      const h = hash2D(seed + i * 31, stepIndex + i * 7);
      const isWide = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/u.test(g);
      if (isWide) {
        out += ARK_DECODE_CJK[Math.floor(h * ARK_DECODE_CJK.length) % ARK_DECODE_CJK.length]!;
      } else {
        out += ARK_DECODE_ASCII[Math.floor(h * ARK_DECODE_ASCII.length) % ARK_DECODE_ASCII.length]!;
      }
    }
  }
  return out;
}

/**
 * Arknights / Hypergryph CORS-Safe Stylized Cover Art Plate & Procedural Style Totem.
 *
 * Security & Canvas-Taint Guarantees:
 * - Prefers local base64 `useLyricsCoverStore.loadCover(songId)?.imageData`, falling back to `song.cover`
 *   (skipping `/default-cover.svg` and blank URLs).
 * - Remote URLs strictly set `img.crossOrigin = "anonymous"` prior to assigning `img.src`.
 * - Every loaded image is probed via a 1x1 offscreen canvas (`getImageData`) before baking.
 *   If CORS / SecurityError occurs, the URL is marked `tainted` and NEVER drawn onto the main
 *   canvas — guaranteeing Post-FX `drawImage(ctx.canvas)` and MediaRecorder never throw!
 * - Stylized plates are pre-baked at <= 320x320 with an LRU cache capped at 12 entries.
 * - Loading / missing / disabled / tainted covers seamlessly fall back to bespoke procedural
 *   geometric totems tailored to each of the 6 official art styles.
 */

import type { ArkAudioFrame } from "./arknightsAudio";
import {
  drawCornerBrackets,
  drawDotMatrix,
  drawOriginiumRhombus,
  drawRegistrationCross,
} from "./arknightsGraphics";
import {
  type ArkArtStyleSpec,
  buildArkFont,
  clamp,
  hash2D,
  hashString,
  hexToRgba,
  parseHexRgb,
} from "./arknightsTheme";

const MAX_BAKE_SIZE = 320;
const MAX_LRU_PLATES = 12;

export type CoverSourceStatus = "loading" | "clean" | "tainted" | "error";

interface CoverSourceEntry {
  url: string;
  status: CoverSourceStatus;
  image: HTMLImageElement | null;
}

/**
 * Resolve the highest-priority valid cover source for a track.
 * Skips `/default-cover.svg` and empty strings.
 */
export function resolveCoverSourceUrl(
  storedImageData: string | null | undefined,
  songCoverUrl: string | null | undefined
): string | null {
  if (typeof storedImageData === "string" && storedImageData.trim().length > 0) {
    return storedImageData.trim();
  }
  if (typeof songCoverUrl === "string") {
    const trimmed = songCoverUrl.trim();
    if (
      trimmed.length > 0 &&
      !trimmed.includes("/default-cover.svg") &&
      !trimmed.endsWith("default-cover.svg")
    ) {
      return trimmed;
    }
  }
  return null;
}

/**
 * Verify that an `HTMLImageElement` can be drawn and read back without tainting a 2D canvas.
 * Returns `false` if `drawImage` or `getImageData` throws (CORS taint / broken bitmap).
 */
export function verifyImageCorsSafe(img: HTMLImageElement): boolean {
  if (typeof document === "undefined") return false;
  try {
    const probe = document.createElement("canvas");
    probe.width = 1;
    probe.height = 1;
    const pctx = probe.getContext("2d");
    if (!pctx || typeof pctx.drawImage !== "function" || typeof pctx.getImageData !== "function") {
      return false;
    }
    pctx.drawImage(img, 0, 0, 1, 1);
    pctx.getImageData(0, 0, 1, 1);
    return true;
  } catch {
    return false;
  }
}

function bakeStylizedPlateCanvas(
  img: HTMLImageElement,
  style: ArkArtStyleSpec
): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const natW = Math.max(1, img.naturalWidth || img.width || MAX_BAKE_SIZE);
  const natH = Math.max(1, img.naturalHeight || img.height || MAX_BAKE_SIZE);
  const scale = Math.min(1, MAX_BAKE_SIZE / Math.max(natW, natH));
  const w = Math.max(16, Math.round(natW * scale));
  const h = Math.max(16, Math.round(natH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const bctx = canvas.getContext("2d");
  if (!bctx || typeof bctx.drawImage !== "function") return null;

  try {
    bctx.drawImage(img, 0, 0, w, h);

    // Pixel-level duotone / high-fashion editorial stylization per art style
    if (typeof bctx.getImageData === "function" && typeof bctx.putImageData === "function") {
      const imgData = bctx.getImageData(0, 0, w, h);
      const px = imgData.data;
      const [bgR, bgG, bgB] = parseHexRgb(style.bg);
      const [inkR, inkG, inkB] = parseHexRgb(style.ink);
      const [accR, accG, accB] = parseHexRgb(style.accent);
      const [acc2R, acc2G, acc2B] = parseHexRgb(style.accent2);

      // Blend factor: keep natural cover legibility while unifying color language with the act style
      const styleBlend = style.id === 2 || style.id === 4 ? 0.78 : style.id === 5 ? 0.72 : 0.62;

      for (let i = 0; i < px.length; i += 4) {
        const r = px[i]!;
        const g = px[i + 1]!;
        const b = px[i + 2]!;
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        // High-contrast editorial S-curve
        const c = clamp((lum - 0.5) * 1.24 + 0.5, 0, 1);

        let tr: number;
        let tg: number;
        let tb: number;

        if (style.isLight) {
          // Babel archival risograph: dark charcoal shadows -> warm cotton paper highlights -> crimson mid accents
          const inv = 1 - c;
          tr = bgR * (1 - inv * 0.85) + inkR * (inv * 0.85);
          tg = bgG * (1 - inv * 0.85) + inkG * (inv * 0.85);
          tb = bgB * (1 - inv * 0.85) + inkB * (inv * 0.85);
          if (c > 0.35 && c < 0.65) {
            const mid = 1 - Math.abs(c - 0.5) / 0.15;
            tr = tr * (1 - mid * 0.22) + accR * (mid * 0.22);
            tg = tg * (1 - mid * 0.22) + accG * (mid * 0.22);
            tb = tb * (1 - mid * 0.22) + accB * (mid * 0.22);
          }
        } else {
          // Dark high-fashion / tactical duotone: deep bg -> accent2 midtone -> ink highlight
          const midWeight = Math.sin(c * Math.PI) * 0.36;
          tr = bgR + (inkR - bgR) * c + (acc2R - bgR) * midWeight;
          tg = bgG + (inkG - bgG) * c + (acc2G - bgG) * midWeight;
          tb = bgB + (inkB - bgB) * c + (acc2B - bgB) * midWeight;
          if (style.id === 4 && c > 0.68) {
            // Siracusa noir crimson highlight kiss
            const hi = (c - 0.68) / 0.32;
            tr = tr * (1 - hi * 0.25) + accR * (hi * 0.25);
            tg = tg * (1 - hi * 0.25) + accG * (hi * 0.25);
            tb = tb * (1 - hi * 0.25) + accB * (hi * 0.25);
          }
        }

        px[i] = clamp(Math.round(r * (1 - styleBlend) + tr * styleBlend), 0, 255);
        px[i + 1] = clamp(Math.round(g * (1 - styleBlend) + tg * styleBlend), 0, 255);
        px[i + 2] = clamp(Math.round(b * (1 - styleBlend) + tb * styleBlend), 0, 255);
      }

      bctx.putImageData(imgData, 0, 0);
    }

    // Subtle style-specific edge accent line
    bctx.strokeStyle = hexToRgba(style.accent, 0.55);
    bctx.lineWidth = 2;
    bctx.strokeRect(1, 1, w - 2, h - 2);
    return canvas;
  } catch {
    return null;
  }
}

export class ArknightsCoverPlateCache {
  private readonly sources = new Map<string, CoverSourceEntry>();
  private readonly plates = new Map<string, HTMLCanvasElement>();

  /** Request a stylized CORS-verified plate canvas for `(url, style)`. Returns `null` if unavailable or tainted. */
  getStylizedPlate(url: string | null, style: ArkArtStyleSpec): HTMLCanvasElement | null {
    if (!url) return null;

    let entry = this.sources.get(url);
    if (!entry) {
      entry = this.startLoad(url);
    }

    if (entry.status !== "clean" || !entry.image) {
      return null;
    }

    const plateKey = `${hashString(url)}|${style.id}`;
    const cached = this.plates.get(plateKey);
    if (cached) {
      // Refresh LRU recency
      this.plates.delete(plateKey);
      this.plates.set(plateKey, cached);
      return cached;
    }

    const baked = bakeStylizedPlateCanvas(entry.image, style);
    if (!baked) {
      entry.status = "tainted";
      entry.image = null;
      return null;
    }

    if (this.plates.size >= MAX_LRU_PLATES) {
      const oldestKey = this.plates.keys().next().value;
      if (oldestKey !== undefined) {
        this.plates.delete(oldestKey);
      }
    }
    this.plates.set(plateKey, baked);
    return baked;
  }

  /** Inspect cached source status (useful for diagnostics and unit tests). */
  getSourceStatus(url: string): CoverSourceStatus | null {
    return this.sources.get(url)?.status ?? null;
  }

  /** Inject an already-constructed image into the cache (for deterministic unit tests). */
  registerImageForTest(url: string, img: HTMLImageElement): CoverSourceStatus {
    const safe = verifyImageCorsSafe(img);
    const status: CoverSourceStatus = safe ? "clean" : "tainted";
    this.sources.set(url, { url, status, image: safe ? img : null });
    return status;
  }

  private startLoad(url: string): CoverSourceEntry {
    const entry: CoverSourceEntry = { url, status: "loading", image: null };
    if (this.sources.size > 24) {
      const oldest = this.sources.keys().next().value;
      if (oldest !== undefined) this.sources.delete(oldest);
    }
    this.sources.set(url, entry);

    if (typeof Image === "undefined") {
      entry.status = "error";
      return entry;
    }

    const img = new Image();
    const isDataOrBlob = url.startsWith("data:") || url.startsWith("blob:");
    if (!isDataOrBlob) {
      img.crossOrigin = "anonymous";
    }

    img.onload = () => {
      if (verifyImageCorsSafe(img)) {
        entry.status = "clean";
        entry.image = img;
      } else {
        entry.status = "tainted";
        entry.image = null;
      }
    };
    img.onerror = () => {
      entry.status = "error";
      entry.image = null;
    };
    img.src = url;
    return entry;
  }
}

/**
 * Draw a bespoke procedural geometric art totem matching the active art style whenever
 * cover art is absent, disabled, still loading, or CORS-tainted.
 */
export function drawProceduralStyleTotem(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  style: ArkArtStyleSpec,
  seed: number,
  audio: ArkAudioFrame,
  t60: number
): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const r = Math.min(w, h) * 0.34;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Matte architectural plate background
  ctx.fillStyle = hexToRgba(style.surface, style.isLight ? 0.92 : 0.86);
  ctx.fillRect(x, y, w, h);

  switch (style.farArchitecture) {
    case "octahedron": {
      // PRTS: Nested Originium rhombi + telemetry grid ticks
      drawOriginiumRhombus(ctx, cx, cy, r * (1 + audio.subBass * 0.08), {
        fill: hexToRgba(style.accent, 0.1),
        stroke: style.accent,
        innerStroke: style.accent2,
        lineWidth: 1.8,
        radarSweepRad: t60 * 0.6,
      });
      drawDotMatrix(
        ctx,
        x + 18,
        y + 18,
        6,
        4,
        10,
        1.8,
        seed,
        hexToRgba(style.muted, 0.5),
        style.accent
      );
      break;
    }
    case "orbital-rings": {
      // Lone Trail: Celestial astrolabe rings & eccentric orbit ellipse
      ctx.strokeStyle = hexToRgba(style.accent, 0.65);
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.ellipse(
          cx,
          cy,
          r * (0.55 + i * 0.28),
          r * (0.28 + i * 0.16),
          t60 * (i % 2 === 0 ? 0.25 : -0.18) + i * 0.7,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }
      ctx.fillStyle = style.accent2;
      ctx.beginPath();
      ctx.arc(cx, cy, 6 + audio.beatPulse * 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "redacted-archive": {
      // Babel: Manuscript redaction bars + crimson rule + seal
      for (let row = 0; row < 7; row += 1) {
        const rw = w * (0.35 + hash2D(seed + row * 11, 17) * 0.48);
        const ry = y + 36 + row * ((h - 72) / 7);
        ctx.fillStyle = row === 2 || row === 5 ? style.accent : hexToRgba(style.ink, 0.78);
        ctx.fillRect(x + 24, ry, rw, row === 2 ? 12 : 8);
      }
      break;
    }
    case "holo-grid": {
      // Endfield: Perspective converging lines + volt-yellow monolith
      ctx.strokeStyle = hexToRgba(style.accent2, 0.48);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = -3; i <= 3; i += 1) {
        ctx.moveTo(cx + i * 16, cy - r * 0.6);
        ctx.lineTo(cx + i * 68, y + h);
      }
      ctx.stroke();
      ctx.fillStyle = style.accent;
      ctx.fillRect(cx - 8, cy - r * 0.75, 16, r * 1.15);
      break;
    }
    case "noir-curtain": {
      // Siracusa: 45° venetian shadow shafts + razor crimson diagonal
      ctx.fillStyle = hexToRgba(style.ink, 0.09);
      for (let i = -4; i <= 6; i += 1) {
        const sx = x + i * 38;
        ctx.beginPath();
        ctx.moveTo(sx, y);
        ctx.lineTo(sx + 16, y);
        ctx.lineTo(sx - h * 0.55 + 16, y + h);
        ctx.lineTo(sx - h * 0.55, y + h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = style.accent;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.18, y + h * 0.88);
      ctx.lineTo(x + w * 0.84, y + h * 0.14);
      ctx.stroke();
      break;
    }
    case "topo-contours": {
      // Yan: Topographic elevation rings + cinnabar square seal
      ctx.strokeStyle = hexToRgba(style.accent2, 0.52);
      ctx.lineWidth = 1.2;
      for (let k = 1; k <= 5; k += 1) {
        ctx.beginPath();
        const rad = r * (0.28 * k);
        for (let a = 0; a <= 36; a += 1) {
          const theta = (a / 36) * Math.PI * 2;
          const warp = 1 + 0.14 * Math.sin(theta * 3 + seed + k) + 0.08 * Math.cos(theta * 2 - k);
          const px = cx + Math.cos(theta) * rad * warp;
          const py = cy + Math.sin(theta) * rad * warp;
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
      // Cinnabar stamp
      ctx.strokeStyle = style.accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + w - 58, y + 18, 40, 40);
      ctx.fillStyle = style.accent;
      ctx.font = buildArkFont("CJK_SERIF", 16, 900);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(style.sealGlyph, x + w - 38, y + 38);
      break;
    }
  }

  drawCornerBrackets(ctx, x + 8, y + 8, w - 16, h - 16, 14, hexToRgba(style.ink, 0.55), 1.2);
  drawRegistrationCross(ctx, cx, cy, 10, 4, hexToRgba(style.accent, 0.7), 1.1);

  ctx.fillStyle = hexToRgba(style.muted, 0.85);
  ctx.font = buildArkFont("MONO_DATA", 10, 600);
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText(
    `${style.codePrefix} // PLATE-${String(seed % 99).padStart(2, "0")}`,
    x + 14,
    y + h - 10
  );

  ctx.restore();
}

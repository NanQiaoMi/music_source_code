/**
 * Arknights / Hypergryph V3 CORS-Safe Stylized Cover Art Engine (512px + 8 Medium Craft Filters).
 *
 * Security & Canvas-Taint Guarantees:
 * - Prefers local base64 `useLyricsCoverStore.loadCover(songId)?.imageData`, falling back to `song.cover`
 *   (skipping `/default-cover.svg` and blank URLs).
 * - Remote URLs strictly set `img.crossOrigin = "anonymous"` prior to assigning `img.src`.
 * - Every loaded image is probed via a 1x1 offscreen canvas (`getImageData`) before baking.
 *   If CORS / SecurityError occurs, the URL is marked `tainted` and NEVER drawn onto the main
 *   canvas — guaranteeing Post-FX `drawImage(ctx.canvas)` and MediaRecorder never throw!
 * - Stylized plates are pre-baked ONCE on load at <= 512x512 (LRU capped at 18 entries) with zero
 *   per-frame pixel loops, applying 8 genuinely distinct print/optical processes:
 *     0 PRTS: 4x4 Bayer ordered dithering + tactical scanlines
 *     1 RL:   3x3 Sobel edge-extraction cyanotype blueprint
 *     2 BBL:  2-color misregistered Risograph (+2,+1 crimson + charcoal on cotton paper)
 *     3 EF:   4-level industrial screen-print posterize + #FFE600 volt threshold
 *     4 SRC:  45° halftone dot screen + selective crimson highlight preservation
 *     5 YAN:  3-step Xuan ink/celadon/cinnabar wash + radial feathered edge
 *     6 LTR:  Stained-glass geometric facet quantization + gilded gold/cobalt mapping
 *     7 AEG:  Abyssal copperplate etching (directional Sobel relief + bioluminescent cyan)
 */

import type { ArkAudioFrame } from "./arknightsAudio";
import { buildProxiedCoverUrl } from "@/lib/cover/coverProxyAllowlist";
import { drawArchitecturalStyleArtwork } from "./arknightsStyleArtwork";
import { type ArkArtStyleSpec, clamp, hashString, hexToRgba, parseHexRgb } from "./arknightsTheme";

const MAX_BAKE_SIZE = 512;
const MAX_LRU_PLATES = 18;

export type CoverSourceStatus = "loading" | "clean" | "tainted" | "error";

interface CoverSourceEntry {
  url: string;
  status: CoverSourceStatus;
  image: HTMLImageElement | null;
}

const BAYER_4X4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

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

    if (typeof bctx.getImageData === "function" && typeof bctx.putImageData === "function") {
      const imgData = bctx.getImageData(0, 0, w, h);
      const px = imgData.data;
      const totalPx = w * h;

      // Precompute luminance buffer for Sobel edge detection & Risograph offset lookups
      const lumBuf = new Float32Array(totalPx);
      for (let i = 0; i < totalPx; i += 1) {
        const o = i * 4;
        lumBuf[i] = (0.299 * px[o]! + 0.587 * px[o + 1]! + 0.114 * px[o + 2]!) / 255;
      }

      const [bgR, bgG, bgB] = parseHexRgb(style.bg);
      const [inkR, inkG, inkB] = parseHexRgb(style.ink);
      const [accR, accG, accB] = parseHexRgb(style.accent);
      const [acc2R, acc2G, acc2B] = parseHexRgb(style.accent2);

      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const idx = y * w + x;
          const o = idx * 4;
          const origR = px[o]!;
          const origG = px[o + 1]!;
          const origB = px[o + 2]!;
          const lum = lumBuf[idx]!;
          let tr = origR;
          let tg = origG;
          let tb = origB;
          let outAlpha = px[o + 3]!;

          switch (style.id) {
            case 0: {
              // PRTS-01: 4x4 Bayer ordered dithering + subtle horizontal tactical scanline
              const threshold = (BAYER_4X4[(y & 3) * 4 + (x & 3)]! + 0.5) / 16;
              const scan = y % 3 === 0 ? 0.86 : 1.0;
              const q = lum * scan > threshold ? 1 : 0;
              const hi = q === 1 && lum > 0.72;
              if (hi) {
                tr = accR * 0.65 + inkR * 0.35;
                tg = accG * 0.65 + inkG * 0.35;
                tb = accB * 0.65 + inkB * 0.35;
              } else if (q === 1) {
                tr = acc2R * 0.45 + inkR * 0.55;
                tg = acc2G * 0.45 + inkG * 0.55;
                tb = acc2B * 0.45 + inkB * 0.55;
              } else {
                tr = bgR;
                tg = bgG;
                tb = bgB;
              }
              break;
            }

            case 1: {
              // RL-02: 3x3 Sobel edge-extraction Cyanotype Blueprint
              const xm = Math.max(0, x - 1);
              const xp = Math.min(w - 1, x + 1);
              const ym = Math.max(0, y - 1);
              const yp = Math.min(h - 1, y + 1);
              const gx =
                -lumBuf[ym * w + xm]! +
                lumBuf[ym * w + xp]! -
                2 * lumBuf[y * w + xm]! +
                2 * lumBuf[y * w + xp]! -
                lumBuf[yp * w + xm]! +
                lumBuf[yp * w + xp]!;
              const gy =
                -lumBuf[ym * w + xm]! -
                2 * lumBuf[ym * w + x]! -
                lumBuf[ym * w + xp]! +
                lumBuf[yp * w + xm]! +
                2 * lumBuf[yp * w + x]! +
                lumBuf[yp * w + xp]!;
              const edge = clamp(Math.hypot(gx, gy) * 1.45, 0, 1);
              const baseFill = lum * 0.22;
              tr = bgR + (accR - bgR) * edge + (inkR - bgR) * (edge * 0.35 + baseFill);
              tg = bgG + (accG - bgG) * edge + (inkG - bgG) * (edge * 0.35 + baseFill);
              tb = bgB + (accB - bgB) * edge + (inkB - bgB) * (edge * 0.35 + baseFill);
              break;
            }

            case 2: {
              // BBL-03: 2-Color Misregistered Risograph (+2, +1) on cotton paper
              const sx = Math.max(0, x - 2);
              const sy = Math.max(0, y - 1);
              const shiftedLum = lumBuf[sy * w + sx]!;
              const inkPass = clamp((0.68 - lum) * 1.85, 0, 1);
              const redPass = clamp(1 - Math.abs(shiftedLum - 0.5) / 0.24, 0, 1) * 0.68;
              tr = bgR * (1 - inkPass * 0.88) + inkR * (inkPass * 0.88);
              tg = bgG * (1 - inkPass * 0.88) + inkG * (inkPass * 0.88);
              tb = bgB * (1 - inkPass * 0.88) + inkB * (inkPass * 0.88);
              tr = tr * (1 - redPass) + accR * redPass;
              tg = tg * (1 - redPass) + accG * redPass;
              tb = tb * (1 - redPass) + accB * redPass;
              break;
            }

            case 3: {
              // EF-04: 4-Level Industrial Screen-Print Posterize + Volt-Yellow Peak Injection
              const level = Math.floor(clamp(lum, 0, 0.999) * 4) / 3;
              if (level >= 0.95) {
                tr = accR;
                tg = accG;
                tb = accB;
              } else if (level >= 0.6) {
                tr = inkR * 0.88 + acc2R * 0.12;
                tg = inkG * 0.88 + acc2G * 0.12;
                tb = inkB * 0.88 + acc2B * 0.12;
              } else if (level >= 0.3) {
                tr = acc2R * 0.42 + bgR * 0.58;
                tg = acc2G * 0.42 + bgG * 0.58;
                tb = acc2B * 0.42 + bgB * 0.58;
              } else {
                tr = bgR;
                tg = bgG;
                tb = bgB;
              }
              break;
            }

            case 4: {
              // SRC-04: 45° Rotated Cinema Halftone Dot Screen + Selective Crimson Highlight
              const u = (x + y) * 0.7071;
              const v = (y - x) * 0.7071;
              const cell = 6;
              const cu = (((u % cell) + cell) % cell) / cell - 0.5;
              const cv = (((v % cell) + cell) % cell) / cell - 0.5;
              const dist = Math.hypot(cu, cv) * 1.42;
              const dotOn = lum > dist ? 1 : 0;
              const redDominance = origR - Math.max(origG, origB);
              if (redDominance > 36 && lum > 0.25) {
                tr = accR;
                tg = accG;
                tb = accB;
              } else if (dotOn) {
                tr = inkR;
                tg = inkG;
                tb = inkB;
              } else {
                tr = bgR;
                tg = bgG;
                tb = bgB;
              }
              break;
            }

            case 5: {
              // YAN-05: 3-Step Xuan Ink / Celadon / Cinnabar Wash + Feathered Edge
              const c = clamp((lum - 0.5) * 1.35 + 0.5, 0, 1);
              const mid = Math.sin(c * Math.PI) * 0.52;
              tr = bgR + (inkR - bgR) * c + (acc2R - bgR) * mid;
              tg = bgG + (inkG - bgG) * c + (acc2G - bgG) * mid;
              tb = bgB + (inkB - bgB) * c + (acc2B - bgB) * mid;
              if (origR - origB > 40 && c > 0.35) {
                tr = tr * 0.5 + accR * 0.5;
                tg = tg * 0.5 + accG * 0.5;
                tb = tb * 0.5 + accB * 0.5;
              }
              // Soft organic radial vignette feather into dark pine-ink scroll
              const nx = (x / Math.max(1, w - 1)) * 2 - 1;
              const ny = (y / Math.max(1, h - 1)) * 2 - 1;
              const edgeFade = clamp(
                1 - Math.pow(Math.max(Math.abs(nx), Math.abs(ny)), 4.5),
                0.15,
                1
              );
              outAlpha = Math.round(outAlpha * edgeFade);
              break;
            }

            case 6: {
              // LTR-06: Stained-glass liturgical vellum facets + gilded gold / cobalt mapping
              const q = Math.floor(clamp(lum, 0, 0.999) * 3) / 2;
              if (q >= 0.95) {
                tr = bgR;
                tg = bgG;
                tb = bgB;
              } else if (q >= 0.45) {
                tr = accR * 0.72 + bgR * 0.28;
                tg = accG * 0.72 + bgG * 0.28;
                tb = accB * 0.72 + bgB * 0.28;
              } else {
                tr = acc2R * 0.65 + inkR * 0.35;
                tg = acc2G * 0.65 + inkG * 0.35;
                tb = acc2B * 0.65 + inkB * 0.35;
              }
              break;
            }

            case 7:
            default: {
              // AEG-07: Abyssal Copperplate Etching (directional Sobel relief + bioluminescent cyan)
              const xm = Math.max(0, x - 1);
              const xp = Math.min(w - 1, x + 1);
              const ym = Math.max(0, y - 1);
              const yp = Math.min(h - 1, y + 1);
              const d = clamp(
                Math.abs(lumBuf[y * w + xp]! - lumBuf[y * w + xm]!) +
                  Math.abs(lumBuf[yp * w + x]! - lumBuf[ym * w + x]!) * 1.2,
                0,
                1
              );
              tr = bgR + (inkR - bgR) * (lum * 0.32) + (accR - bgR) * d * 0.95;
              tg = bgG + (inkG - bgG) * (lum * 0.32) + (accG - bgG) * d * 0.95;
              tb = bgB + (inkB - bgB) * (lum * 0.32) + (accB - bgB) * d * 0.95;
              break;
            }
          }

          px[o] = clamp(Math.round(tr), 0, 255);
          px[o + 1] = clamp(Math.round(tg), 0, 255);
          px[o + 2] = clamp(Math.round(tb), 0, 255);
          px[o + 3] = outAlpha;
        }
      }

      bctx.putImageData(imgData, 0, 0);
    }

    // Subtle medium-specific inner hairline trim
    bctx.strokeStyle = hexToRgba(style.accent, 0.48);
    bctx.lineWidth = 1.5;
    bctx.strokeRect(0.75, 0.75, w - 1.5, h - 1.5);
    return canvas;
  } catch {
    return null;
  }
}

export class ArknightsCoverPlateCache {
  private readonly sources = new Map<string, CoverSourceEntry>();
  private readonly plates = new Map<string, HTMLCanvasElement>();

  /** Request a stylized CORS-verified 512px plate canvas for `(url, style)`. Returns `null` if unavailable or tainted. */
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

  getSourceStatus(url: string): CoverSourceStatus | null {
    return this.sources.get(url)?.status ?? null;
  }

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

    const fetchUrl = buildProxiedCoverUrl(url);
    const img = new Image();
    const isDataOrBlob = fetchUrl.startsWith("data:") || fetchUrl.startsWith("blob:");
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
    img.src = fetchUrl;
    return entry;
  }
}

/**
 * Draw bespoke architectural procedural artwork when cover art is absent, disabled,
 * still loading, or CORS-tainted. Cleanly delegates to `arknightsStyleArtwork.ts`.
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
  drawArchitecturalStyleArtwork(ctx, x, y, w, h, style, seed, audio, t60);
}

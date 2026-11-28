/**
 * Arknights / Hypergryph V4 CORS-Safe Stylized Cover Art Engine (512px + 8 Medium Craft Filters).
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
 *     2 BBL:  Stronger 2-color misregistered Risograph (+6,+3 crimson + charcoal) + cotton-paper fiber modulation
 *     3 EF:   4-level industrial screen-print posterize + diagonal #FFE600 volt halftone micro-mesh
 *     4 SRC:  Antialiased 45° halftone dot screen + warm/crimson halation highlight channel
 *     5 YAN:  3-step Xuan ink/celadon/cinnabar wash + polar-noise organic feathered edge
 *     6 LTR:  Deterministic Voronoi stained-glass tessellation (56 cells) + 2.5px lead came + glass bevel
 *     7 AEG:  Dual ±45° copperplate cross-hatching + glowing bioluminescent cyan Sobel edge extraction
 */

import type { ArkAudioFrame } from "./arknightsAudio";
import { buildProxiedCoverUrl } from "@/lib/cover/coverProxyAllowlist";
import { drawArchitecturalStyleArtwork } from "./arknightsStyleArtwork";
import {
  type ArkArtStyleSpec,
  clamp,
  hash2D,
  hashString,
  hexToRgba,
  parseHexRgb,
  smoothstep,
} from "./arknightsTheme";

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
      const [dngR, dngG, dngB] = parseHexRgb(style.danger);

      // LTR-06 (6): Precompute deterministic 7x8 = 56 Voronoi stained-glass cells & per-cell flat palette
      let voronoiCellIds: Uint16Array | null = null;
      let voronoiEdgeDist: Float32Array | null = null;
      let voronoiBevelDir: Float32Array | null = null;
      let voronoiCellColors: Array<readonly [number, number, number]> | null = null;
      if (style.id === 6) {
        const cols = 7;
        const rows = 8;
        const cellCount = cols * rows; // 56 cells (within 48–64)
        const seedsX = new Float32Array(cellCount);
        const seedsY = new Float32Array(cellCount);
        const cellW = w / cols;
        const cellH = h / rows;
        for (let gy = 0; gy < rows; gy += 1) {
          for (let gx = 0; gx < cols; gx += 1) {
            const cid = gy * cols + gx;
            const jx = 0.16 + hash2D(gx * 41 + 7, gy * 83 + 19) * 0.68;
            const jy = 0.16 + hash2D(gx * 73 + 29, gy * 37 + 53) * 0.68;
            seedsX[cid] = (gx + jx) * cellW;
            seedsY[cid] = (gy + jy) * cellH;
          }
        }

        voronoiCellIds = new Uint16Array(totalPx);
        voronoiEdgeDist = new Float32Array(totalPx);
        voronoiBevelDir = new Float32Array(totalPx);
        const lumSum = new Float32Array(cellCount);
        const redDomSum = new Float32Array(cellCount);
        const pxCounts = new Uint32Array(cellCount);

        for (let y = 0; y < h; y += 1) {
          const gy = Math.min(rows - 1, Math.floor((y / h) * rows));
          for (let x = 0; x < w; x += 1) {
            const gx = Math.min(cols - 1, Math.floor((x / w) * cols));
            let bestId = 0;
            let bestD2 = Infinity;
            let secondId = 0;
            let secondD2 = Infinity;

            const yMin = Math.max(0, gy - 1);
            const yMax = Math.min(rows - 1, gy + 1);
            const xMin = Math.max(0, gx - 1);
            const xMax = Math.min(cols - 1, gx + 1);
            for (let ny = yMin; ny <= yMax; ny += 1) {
              for (let nx = xMin; nx <= xMax; nx += 1) {
                const cid = ny * cols + nx;
                const dx = x - seedsX[cid]!;
                const dy = y - seedsY[cid]!;
                const d2 = dx * dx + dy * dy;
                if (d2 < bestD2) {
                  secondD2 = bestD2;
                  secondId = bestId;
                  bestD2 = d2;
                  bestId = cid;
                } else if (d2 < secondD2) {
                  secondD2 = d2;
                  secondId = cid;
                }
              }
            }

            const idx = y * w + x;
            const o = idx * 4;
            voronoiCellIds[idx] = bestId;
            lumSum[bestId] += lumBuf[idx]!;
            redDomSum[bestId] += (px[o]! - px[o + 2]!) / 255;
            pxCounts[bestId] += 1;

            const sdx = seedsX[secondId]! - seedsX[bestId]!;
            const sdy = seedsY[secondId]! - seedsY[bestId]!;
            const seedSep = Math.max(1, Math.hypot(sdx, sdy));
            const edgeDist = (secondD2 - bestD2) / (2 * seedSep);
            voronoiEdgeDist[idx] = edgeDist;
            // Top-left directional bevel normal against edge vector
            voronoiBevelDir[idx] = -(sdx * 0.7071 + sdy * 0.7071) / seedSep;
          }
        }

        // Map each cell's average luminance into flat cobalt / amber / crimson / ivory glass
        voronoiCellColors = new Array(cellCount);
        for (let c = 0; c < cellCount; c += 1) {
          const cnt = Math.max(1, pxCounts[c]!);
          const avgLum = lumSum[c]! / cnt;
          const avgWarm = redDomSum[c]! / cnt;
          const jitter = (hash2D(c * 19 + 3, 97) - 0.5) * 0.08;
          const tLum = clamp(avgLum + jitter, 0, 1);

          if (tLum >= 0.68) {
            // Ivory vellum glass
            voronoiCellColors[c] = [bgR, bgG, bgB];
          } else if (tLum >= 0.46) {
            // Liturgical amber gold (or crimson if strongly warm)
            if (avgWarm > 0.14) {
              voronoiCellColors[c] = [dngR, dngG, dngB];
            } else {
              voronoiCellColors[c] = [accR, accG, accB];
            }
          } else if (tLum >= 0.26) {
            // Crimson or cobalt stained glass
            if (avgWarm > 0.06 || hash2D(c, 41) > 0.58) {
              voronoiCellColors[c] = [
                dngR * 0.92 + accR * 0.08,
                dngG * 0.92 + accG * 0.08,
                dngB * 0.92 + accB * 0.08,
              ];
            } else {
              voronoiCellColors[c] = [acc2R, acc2G, acc2B];
            }
          } else {
            // Deep cobalt lead-shaded glass
            voronoiCellColors[c] = [
              acc2R * 0.72 + inkR * 0.28,
              acc2G * 0.72 + inkG * 0.28,
              acc2B * 0.72 + inkB * 0.28,
            ];
          }
        }
      }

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
              // BBL-03: Stronger 2-Color Risograph Misregistration (+6, +3) + cotton-paper fiber modulation
              const sx = Math.max(0, x - 6);
              const sy = Math.max(0, y - 3);
              const shiftedLum = lumBuf[sy * w + sx]!;
              // Deterministic two-angle cotton-rag fiber modulation
              const fiber =
                (Math.sin(x * 0.31 + y * 0.17) * 0.45 +
                  Math.cos(x * 0.13 - y * 0.41) * 0.35 +
                  (hash2D(x >> 1, y >> 1) - 0.5) * 0.6) *
                0.065;
              const modLum = clamp(lum + fiber, 0, 1);
              const modShifted = clamp(shiftedLum + fiber * 0.8, 0, 1);
              const inkPass = clamp((0.68 - modLum) * 1.9, 0, 1);
              const redPass = clamp(1 - Math.abs(modShifted - 0.5) / 0.26, 0, 1) * 0.76;
              const paperTone = 1 + fiber * 0.75;
              const pR = bgR * paperTone;
              const pG = bgG * paperTone;
              const pB = bgB * paperTone;
              tr = pR * (1 - inkPass * 0.9) + inkR * (inkPass * 0.9);
              tg = pG * (1 - inkPass * 0.9) + inkG * (inkPass * 0.9);
              tb = pB * (1 - inkPass * 0.9) + inkB * (inkPass * 0.9);
              tr = tr * (1 - redPass) + accR * redPass;
              tg = tg * (1 - redPass) + accG * redPass;
              tb = tb * (1 - redPass) + accB * redPass;
              break;
            }

            case 3: {
              // EF-04: 4-Level Industrial Screen-Print Posterize + diagonal #FFE600 volt halftone micro-mesh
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
                tr = acc2R * 0.44 + bgR * 0.56;
                tg = acc2G * 0.44 + bgG * 0.56;
                tb = acc2B * 0.44 + bgB * 0.56;
              } else {
                tr = bgR;
                tg = bgG;
                tb = bgB;
              }
              // Diagonal #FFE600 volt halftone micro-mesh across midtones/upper-shadows
              if (lum > 0.22 && lum < 0.94) {
                const u = (x + y) * 0.7071;
                const v = (y - x) * 0.7071;
                const cell = 5;
                const cu = (((u % cell) + cell) % cell) / cell - 0.5;
                const cv = (((v % cell) + cell) % cell) / cell - 0.5;
                const dist = Math.hypot(cu, cv) * 1.42;
                const voltDot = smoothstep(
                  dist - 0.1,
                  dist + 0.1,
                  clamp((lum - 0.22) * 0.85, 0, 0.72)
                );
                if (voltDot > 0.02) {
                  const mix = voltDot * (level >= 0.6 ? 0.78 : 0.42);
                  tr = tr * (1 - mix) + 255 * mix;
                  tg = tg * (1 - mix) + 230 * mix;
                  tb = tb * (1 - mix) + 0 * mix;
                }
              }
              break;
            }

            case 4: {
              // SRC-04: Antialiased 45° halftone dot screen + warm/crimson halation highlight channel
              const u = (x + y) * 0.7071;
              const v = (y - x) * 0.7071;
              const cell = 6;
              const cu = (((u % cell) + cell) % cell) / cell - 0.5;
              const cv = (((v % cell) + cell) % cell) / cell - 0.5;
              const dist = Math.hypot(cu, cv) * 1.42;
              const dotMix = smoothstep(dist - 0.14, dist + 0.14, lum);
              tr = bgR + (inkR - bgR) * dotMix;
              tg = bgG + (inkG - bgG) * dotMix;
              tb = bgB + (inkB - bgB) * dotMix;

              // Subtle crimson/warm halation highlight channel (checks neighborhood specular + red dominance)
              const xm = Math.max(0, x - 2);
              const xp = Math.min(w - 1, x + 2);
              const ym = Math.max(0, y - 2);
              const yp = Math.min(h - 1, y + 2);
              const haloLum =
                (lumBuf[ym * w + x]! +
                  lumBuf[yp * w + x]! +
                  lumBuf[y * w + xm]! +
                  lumBuf[y * w + xp]! +
                  lum) *
                0.2;
              const redDominance = origR - Math.max(origG, origB);
              const crimsonSelect =
                clamp((redDominance - 26) / 64, 0, 1) * smoothstep(0.18, 0.42, lum);
              const warmHalation = smoothstep(0.68, 0.96, haloLum) * 0.34;
              if (crimsonSelect > 0.01) {
                const cMix = crimsonSelect * (0.45 + 0.55 * dotMix);
                tr = tr * (1 - cMix) + accR * cMix;
                tg = tg * (1 - cMix) + accG * cMix;
                tb = tb * (1 - cMix) + accB * cMix;
              }
              if (warmHalation > 0.01) {
                const hR = accR * 0.58 + acc2R * 0.42;
                const hG = accG * 0.58 + acc2G * 0.42;
                const hB = accB * 0.58 + acc2B * 0.42;
                tr = tr * (1 - warmHalation) + hR * warmHalation;
                tg = tg * (1 - warmHalation) + hG * warmHalation;
                tb = tb * (1 - warmHalation) + hB * warmHalation;
              }
              break;
            }

            case 5: {
              // YAN-05: 3-tone ink/celadon/cinnabar wash + polar-noise organic Xuan ink feathered alpha edge
              const c = clamp((lum - 0.5) * 1.38 + 0.5, 0, 1);
              const mid = Math.sin(c * Math.PI) * 0.62;
              tr = bgR + (inkR - bgR) * c + (acc2R - bgR) * mid;
              tg = bgG + (inkG - bgG) * c + (acc2G - bgG) * mid;
              tb = bgB + (inkB - bgB) * c + (acc2B - bgB) * mid;
              if (origR - origB > 34 && c > 0.3) {
                const cinMix = clamp((origR - origB - 34) / 80, 0.25, 0.7);
                tr = tr * (1 - cinMix) + accR * cinMix;
                tg = tg * (1 - cinMix) + accG * cinMix;
                tb = tb * (1 - cinMix) + accB * cinMix;
              }
              // Polar-noise organic irregular Xuan ink feathered alpha edge
              const nx = (x / Math.max(1, w - 1)) * 2 - 1;
              const ny = (y / Math.max(1, h - 1)) * 2 - 1;
              const theta = Math.atan2(ny, nx);
              const rad = Math.hypot(nx, ny);
              const polarEdge =
                0.86 +
                0.08 * Math.sin(theta * 3 + 0.7) +
                0.055 * Math.cos(theta * 5 - 1.2) +
                0.035 * Math.sin(theta * 9 + 2.4) +
                (hash2D(x >> 2, y >> 2) - 0.5) * 0.06;
              const edgeFade = smoothstep(polarEdge + 0.16, polarEdge - 0.18, rad);
              outAlpha = Math.round(outAlpha * edgeFade);
              break;
            }

            case 6: {
              // LTR-06: Deterministic Voronoi stained-glass tessellation + 2.5px charcoal lead came + glass bevel
              const cid = voronoiCellIds![idx]!;
              const [cR, cG, cB] = voronoiCellColors![cid]!;
              const edgeDist = voronoiEdgeDist![idx]!;
              const bevelDir = voronoiBevelDir![idx]!;

              // Glass bevel highlight (1.25px..4.2px from lead came)
              const bevelBand =
                smoothstep(1.1, 2.0, edgeDist) * (1 - smoothstep(2.6, 4.8, edgeDist));
              const bevelDelta = bevelBand * bevelDir * 36;
              tr = cR + bevelDelta;
              tg = cG + bevelDelta;
              tb = cB + bevelDelta;

              // 2.5px dark charcoal lead came lines (1.25px on each side of Voronoi bisector)
              const leadMix = 1 - smoothstep(0.85, 1.55, edgeDist);
              if (leadMix > 0.01) {
                const leadR = inkR;
                const leadG = inkG;
                const leadB = inkB;
                tr = tr * (1 - leadMix) + leadR * leadMix;
                tg = tg * (1 - leadMix) + leadG * leadMix;
                tb = tb * (1 - leadMix) + leadB * leadMix;
              }
              break;
            }

            case 7: {
              // AEG-07: Dual ±45° copperplate cross-hatching + glowing bioluminescent cyan Sobel edges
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
              const edge = clamp(Math.hypot(gx, gy) * 1.5, 0, 1);

              // Dual ±45° copperplate burin cross-hatching in midtones & shadows
              const w1 = (x + y) * 0.7071;
              const w2 = (x - y) * 0.7071;
              const period = 4.6;
              const d1 = Math.abs((((w1 % period) + period) % period) / period - 0.5) * 2;
              const d2 = Math.abs((((w2 % period) + period) % period) / period - 0.5) * 2;
              const primaryHatch =
                lum < 0.74 ? (1 - smoothstep(0.18, 0.42, d1)) * clamp((0.76 - lum) * 1.4, 0, 1) : 0;
              const crossHatch =
                lum < 0.44 ? (1 - smoothstep(0.16, 0.38, d2)) * clamp((0.48 - lum) * 1.7, 0, 1) : 0;
              const hatchInk = clamp(Math.max(primaryHatch, crossHatch * 0.92), 0, 1);

              const baseMix = lum * 0.28;
              tr = bgR + (inkR - bgR) * baseMix + (inkR - bgR) * hatchInk * 0.52;
              tg = bgG + (inkG - bgG) * baseMix + (inkG - bgG) * hatchInk * 0.52;
              tb = bgB + (inkB - bgB) * baseMix + (inkB - bgB) * hatchInk * 0.52;

              // Bioluminescent cyan Sobel edge extraction + subtle halo glow
              const glowEdge = Math.pow(edge, 0.78);
              tr = tr * (1 - glowEdge * 0.9) + accR * (glowEdge * 0.95);
              tg = tg * (1 - glowEdge * 0.9) + accG * (glowEdge * 0.95);
              tb = tb * (1 - glowEdge * 0.9) + accB * (glowEdge * 0.95);
              break;
            }

            case 8: {
              // KJR-08: Glacier Woodcut Relief (light-safe Prussian ink gouge + icy glacier midtone + crimson peak accent)
              const gouge = Math.sin((x * 0.24 + y * 0.95) * 0.65);
              const woodcutDark = lum < 0.36 || (lum < 0.54 && gouge > 0.25);
              const snowLit = lum > 0.76;
              const redDominance = origR - Math.max(origG, origB);
              if (redDominance > 36 && lum > 0.28) {
                tr = acc2R;
                tg = acc2G;
                tb = acc2B;
              } else if (snowLit) {
                tr = bgR;
                tg = bgG;
                tb = bgB;
              } else if (woodcutDark) {
                tr = inkR;
                tg = inkG;
                tb = inkB;
              } else {
                const iceMix = smoothstep(0.36, 0.76, lum);
                tr = accR * (1 - iceMix * 0.45) + bgR * (iceMix * 0.45);
                tg = accG * (1 - iceMix * 0.45) + bgG * (iceMix * 0.45);
                tb = accB * (1 - iceMix * 0.45) + bgB * (iceMix * 0.45);
              }
              break;
            }

            case 9: {
              // VIC-09: Brass & Velvet Mezzotint (burgundy velvet shadows, brass stipple midtones, royal crimson Sobel)
              const xm = Math.max(0, x - 1);
              const xp = Math.min(w - 1, x + 1);
              const ym = Math.max(0, y - 1);
              const yp = Math.min(h - 1, y + 1);
              const gx = lumBuf[y * w + xp]! - lumBuf[y * w + xm]!;
              const gy = lumBuf[yp * w + x]! - lumBuf[ym * w + x]!;
              const edge = clamp(Math.hypot(gx, gy) * 1.4, 0, 1);
              const stipple = hash2D(x * 13 + 7, y * 29 + 3) * 0.14;
              const qLum = clamp(lum + stipple - 0.07, 0, 1);
              if (qLum > 0.74) {
                tr = inkR * 0.72 + accR * 0.28;
                tg = inkG * 0.72 + accG * 0.28;
                tb = inkB * 0.72 + accB * 0.28;
              } else if (qLum > 0.38) {
                const t = smoothstep(0.38, 0.74, qLum);
                tr = bgR * (1 - t) + accR * t;
                tg = bgG * (1 - t) + accG * t;
                tb = bgB * (1 - t) + accB * t;
              } else {
                tr = bgR;
                tg = bgG;
                tb = bgB;
              }
              if (edge > 0.12) {
                const eMix = clamp(edge * 0.72, 0, 0.85);
                tr = tr * (1 - eMix) + acc2R * eMix;
                tg = tg * (1 - eMix) + acc2G * eMix;
                tb = tb * (1 - eMix) + acc2B * eMix;
              }
              break;
            }

            case 10: {
              // SAM-10: Aurora Woodcut Print (pine-night gouge strokes + emerald/amethyst boreal luminance bands)
              const bark = Math.sin(x * 0.82 + Math.sin(y * 0.08) * 2.2);
              const auroraWave = 0.5 + 0.5 * Math.sin((x + y * 0.5) * 0.028);
              const bR = accR * (1 - auroraWave) + acc2R * auroraWave;
              const bG = accG * (1 - auroraWave) + acc2G * auroraWave;
              const bB = accB * (1 - auroraWave) + acc2B * auroraWave;
              if (lum > 0.78) {
                tr = inkR;
                tg = inkG;
                tb = inkB;
              } else if (lum > 0.34 || bark > 0.55) {
                const aMix = smoothstep(0.28, 0.78, lum) * 0.88;
                tr = bgR + (bR - bgR) * aMix;
                tg = bgG + (bG - bgG) * aMix;
                tb = bgB + (bB - bgB) * aMix;
              } else {
                tr = bgR;
                tg = bgG;
                tb = bgB;
              }
              break;
            }

            case 11:
            default: {
              // KZM-11: Kazimierz Neon Broadcast (high-contrast duotone + #FFB800 volt highlight + #FF2A7A edge fringe)
              const sx = Math.max(0, x - 4);
              const edgeShift = clamp(Math.abs(lum - lumBuf[y * w + sx]!) * 2.4, 0, 1);
              const scanGate = y % 3 === 0 ? 0.84 : 1.0;
              const lGate = lum * scanGate;
              if (lGate > 0.76) {
                tr = accR;
                tg = accG;
                tb = accB;
              } else if (lGate > 0.45) {
                const t = smoothstep(0.45, 0.76, lGate);
                tr = bgR + (inkR - bgR) * t * 0.85;
                tg = bgG + (inkG - bgG) * t * 0.85;
                tb = bgB + (inkB - bgB) * t * 0.85;
              } else {
                tr = bgR;
                tg = bgG;
                tb = bgB;
              }
              if (edgeShift > 0.16) {
                const fMix = clamp(edgeShift * 0.85, 0, 0.9);
                tr = tr * (1 - fMix) + acc2R * fMix;
                tg = tg * (1 - fMix) + acc2G * fMix;
                tb = tb * (1 - fMix) + acc2B * fMix;
              }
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

    // Medium-specific cover plate ornamental edge craft, specular sheen & framing (no uniform 1.5px strokeRect box)
    switch (style.id) {
      case 0: {
        // PRTS-01: Optical reticle corner ticks + miniature 5x5 DataMatrix badge
        bctx.strokeStyle = hexToRgba(style.accent, 0.58);
        bctx.lineWidth = 1.4;
        const leg = Math.round(Math.min(w, h) * 0.06);
        bctx.beginPath();
        bctx.moveTo(8, 8 + leg);
        bctx.lineTo(8, 8);
        bctx.lineTo(8 + leg, 8);
        bctx.moveTo(w - 8 - leg, h - 8);
        bctx.lineTo(w - 8, h - 8);
        bctx.lineTo(w - 8, h - 8 - leg);
        bctx.stroke();
        const dmSize = 20;
        const dmCell = dmSize / 5;
        const dmX = w - dmSize - 10;
        const dmY = h - dmSize - 10;
        for (let r = 0; r < 5; r += 1) {
          for (let c = 0; c < 5; c += 1) {
            if (c === 0 || r === 4 || hash2D(c * 19 + 3, r * 37 + 7) > 0.48) {
              bctx.fillStyle =
                r === 1 && c === 3 ? hexToRgba(style.accent, 0.85) : hexToRgba(style.ink, 0.65);
              bctx.fillRect(dmX + c * dmCell, dmY + r * dmCell, dmCell - 0.5, dmCell - 0.5);
            }
          }
        }
        break;
      }
      case 1:
      case 7: {
        // Lone Trail / Aegir: precision graduated optical lens ring + corner ticks + glass sheen
        const lensR = Math.min(w, h) * 0.44;
        bctx.strokeStyle = hexToRgba(style.accent, 0.44);
        bctx.lineWidth = 1.25;
        bctx.beginPath();
        bctx.arc(w * 0.5, h * 0.5, lensR, 0, Math.PI * 2);
        bctx.stroke();
        bctx.beginPath();
        for (let t = 0; t < 24; t += 1) {
          const a = (t / 24) * Math.PI * 2;
          const tick = t % 3 === 0 ? 7 : 3.5;
          bctx.moveTo(
            w * 0.5 + Math.cos(a) * (lensR - tick),
            h * 0.5 + Math.sin(a) * (lensR - tick)
          );
          bctx.lineTo(w * 0.5 + Math.cos(a) * lensR, h * 0.5 + Math.sin(a) * lensR);
        }
        bctx.stroke();
        bctx.fillStyle = hexToRgba(style.ink, 0.05);
        bctx.beginPath();
        bctx.moveTo(0, h * 0.22);
        bctx.lineTo(w * 0.22, 0);
        bctx.lineTo(w * 0.42, 0);
        bctx.lineTo(0, h * 0.42);
        bctx.closePath();
        bctx.fill();
        break;
      }
      case 2: {
        // Babel: classic ◤◥◣◢ photo-mount corners + postage-stamp perforations + 45° masking-tape highlight + miniature postmark
        const cm = Math.round(Math.min(w, h) * 0.065);
        bctx.fillStyle = hexToRgba(style.ink, 0.62);
        bctx.beginPath();
        bctx.moveTo(0, 0);
        bctx.lineTo(cm, 0);
        bctx.lineTo(0, cm);
        bctx.closePath();
        bctx.fill();
        bctx.beginPath();
        bctx.moveTo(w, 0);
        bctx.lineTo(w - cm, 0);
        bctx.lineTo(w, cm);
        bctx.closePath();
        bctx.fill();
        bctx.beginPath();
        bctx.moveTo(w, h);
        bctx.lineTo(w - cm, h);
        bctx.lineTo(w, h - cm);
        bctx.closePath();
        bctx.fill();
        bctx.beginPath();
        bctx.moveTo(0, h);
        bctx.lineTo(cm, h);
        bctx.lineTo(0, h - cm);
        bctx.closePath();
        bctx.fill();

        bctx.fillStyle = hexToRgba(style.bg, 0.88);
        const perfStep = 18;
        for (let py = 18; py < h - 14; py += perfStep) {
          bctx.beginPath();
          bctx.arc(0, py, 3.6, -Math.PI * 0.5, Math.PI * 0.5);
          bctx.fill();
          bctx.beginPath();
          bctx.arc(w, py, 3.6, Math.PI * 0.5, Math.PI * 1.5);
          bctx.fill();
        }
        bctx.save();
        bctx.translate(w - 22, 14);
        bctx.rotate(0.62);
        bctx.fillStyle = hexToRgba(style.danger, 0.28);
        bctx.fillRect(-26, -7, 52, 14);
        bctx.restore();
        // Miniature double-circle archive postmark stamp
        bctx.strokeStyle = hexToRgba(style.accent, 0.56);
        bctx.lineWidth = 1.2;
        bctx.beginPath();
        bctx.arc(w - 24, h - 24, 14, 0.2, Math.PI * 1.85);
        bctx.stroke();
        bctx.beginPath();
        bctx.arc(w - 24, h - 24, 10, 0.4, Math.PI * 1.75);
        bctx.stroke();
        break;
      }
      case 3:
      case 11: {
        // Endfield / Kazimierz: neon scan-trim L-tabs + miniature DataMatrix badge
        bctx.fillStyle = hexToRgba(style.accent, 0.82);
        bctx.fillRect(0, 0, Math.round(w * 0.16), 3);
        bctx.fillRect(0, 0, 3, Math.round(h * 0.16));
        bctx.fillStyle = hexToRgba(style.accent2, 0.76);
        bctx.fillRect(w - Math.round(w * 0.16), h - 3, Math.round(w * 0.16), 3);
        bctx.fillRect(w - 3, h - Math.round(h * 0.16), 3, Math.round(h * 0.16));
        const dmSize = 20;
        const dmCell = dmSize / 5;
        const dmX = w - dmSize - 10;
        const dmY = 10;
        for (let r = 0; r < 5; r += 1) {
          for (let c = 0; c < 5; c += 1) {
            if (c === 0 || r === 4 || hash2D(c * 23 + style.id, r * 41) > 0.48) {
              bctx.fillStyle =
                r === 2 && c === 2 ? hexToRgba(style.accent, 0.9) : hexToRgba(style.ink, 0.65);
              bctx.fillRect(dmX + c * dmCell, dmY + r * dmCell, dmCell - 0.5, dmCell - 0.5);
            }
          }
        }
        break;
      }
      case 4: {
        // Siracusa: 35mm cinema sprocket edge trim + subtle warm edge halation bar
        bctx.fillStyle = hexToRgba(style.bg, 0.74);
        bctx.fillRect(0, 0, w, 14);
        bctx.fillRect(0, h - 14, w, 14);
        bctx.fillStyle = hexToRgba(style.ink, 0.68);
        for (let sx = 10; sx < w - 12; sx += 24) {
          bctx.fillRect(sx, 3, 9, 8);
          bctx.fillRect(sx, h - 11, 9, 8);
        }
        bctx.fillStyle = hexToRgba(style.accent, 0.16);
        bctx.fillRect(0, 14, w, 1.5);
        break;
      }
      case 6:
      case 9: {
        // Laterano / Victoria: gilded scrollwork corner flourishes + metallic bevel accents
        bctx.strokeStyle = hexToRgba(style.accent, 0.7);
        bctx.lineWidth = 1.5;
        const corners = [
          [8, 8, 1, 1],
          [w - 8, 8, -1, 1],
          [w - 8, h - 8, -1, -1],
          [8, h - 8, 1, -1],
        ] as const;
        for (const [cx, cy, sx, sy] of corners) {
          bctx.beginPath();
          bctx.moveTo(cx, cy + sy * 22);
          bctx.quadraticCurveTo(cx, cy, cx + sx * 22, cy);
          bctx.stroke();
          bctx.beginPath();
          bctx.arc(cx + sx * 8, cy + sy * 8, 3.2, 0, Math.PI * 2);
          bctx.stroke();
        }
        bctx.fillStyle = hexToRgba(style.accent, 0.06);
        bctx.beginPath();
        bctx.moveTo(0, 0);
        bctx.lineTo(w * 0.34, 0);
        bctx.lineTo(0, h * 0.34);
        bctx.closePath();
        bctx.fill();
        break;
      }
      case 8: {
        // Kjerag: crisp pale frost specular top gleam, organic woodcut bleed
        bctx.fillStyle = hexToRgba(style.bg, 0.12);
        bctx.fillRect(0, 0, w, 3);
        break;
      }
      case 10: {
        // Sami: subtle aurora edge shimmer, organic woodcut bleed
        bctx.fillStyle = hexToRgba(style.accent, 0.08);
        bctx.fillRect(0, 0, w, 2);
        bctx.fillStyle = hexToRgba(style.accent2, 0.08);
        bctx.fillRect(0, h - 2, w, 2);
        break;
      }
      default:
        // Yan: pure organic Xuan ink feathered bleed with zero border box
        break;
    }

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

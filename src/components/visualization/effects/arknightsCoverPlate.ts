/**
 * Arknights / Hypergryph V11 CORS-Safe Stylized Cover Art Engine (512px + 12 Fine-Art Mezzotint Grades).
 *
 * Security & Canvas-Taint Guarantees:
 * - Prefers local base64 `useLyricsCoverStore.loadCover(songId)?.imageData`, falling back to `song.cover`
 *   (skipping `/default-cover.svg` and blank URLs).
 * - Remote URLs strictly set `img.crossOrigin = "anonymous"` prior to assigning `img.src`.
 * - Every loaded image is probed via a 1x1 offscreen canvas (`getImageData`) before baking.
 *   If CORS / SecurityError occurs, the URL is marked `tainted` and NEVER drawn onto the main
 *   canvas — guaranteeing Post-FX `drawImage(ctx.canvas)` and MediaRecorder never throw!
 * - Stylized plates are pre-baked ONCE on load at <= 512x512 (LRU capped at 18 entries) with zero
 *   per-frame pixel loops, applying 12 cinema-grade photographic duotone / fine-art mezzotint grades
 *   that preserve 32%–48% smooth album-cover photography under each style's signature medium texture:
 *     0 PRTS: Tactical photogravure duotone + delicate cyan/amber Sobel contours + micro-scanline sheen
 *     1 RL:   Astronomical cyanotype mezzotint + luminous Sobel blueprint highlights
 *     2 BBL:  Warm cotton-rag archival photogravure + whisper-fine crimson registration highlight
 *     3 EF:   Talos-II industrial silkscreen photogravure + crisp volt contour highlights
 *     4 SRC:  Silver-gelatin 35mm cinema noir grade + selective crimson & warm specular halation
 *     5 YAN:  Xuan-paper ink/celadon/cinnabar wash + polar-noise organic feathered alpha edge
 *     6 LTR:  Illuminated gold-leaf mezzotint & alabaster fresco wash (untouched benchmark)
 *     7 AEG:  Abyssal copperplate intaglio + fine ±45° burin micro-etch + bioluminescent cyan edges
 *     8 KJR:  Glacial fine-art woodcut mezzotint + Prussian frost midtones + selective crimson lift
 *     9 VIC:  Burgundy velvet & burnished brass mezzotint + royal crimson Sobel edge lustre
 *    10 SAM:  Pine-night boreal aurora mezzotint + shifting emerald/amethyst veil + birch micro-grain
 *    11 KZM:  Kazimierz cinema broadcast grade + volt highlight lift + electric magenta Sobel fringe
 */

import type { ArkAudioFrame } from "./arknightsAudio";
import { buildProxiedCoverUrl } from "@/lib/cover/coverProxyAllowlist";
import { drawArchitecturalStyleArtwork } from "./arknightsStyleArtwork";
import {
  type ArkArtStyleSpec,
  clamp,
  hash2D,
  hashString,
  parseHexRgb,
  smoothstep,
} from "./arknightsTheme";

const MAX_BAKE_SIZE = 256;
const MAX_LRU_PLATES = 36;

export type CoverSourceStatus = "loading" | "clean" | "tainted" | "error";

interface CoverSourceEntry {
  url: string;
  status: CoverSourceStatus;
  image: HTMLImageElement | null;
}

function sampleSobelEdge(
  lumBuf: Float32Array,
  w: number,
  h: number,
  x: number,
  y: number,
  gain: number
): number {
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
  return clamp(Math.hypot(gx, gy) * gain, 0, 1);
}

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
  const bctx = canvas.getContext("2d", { willReadFrequently: true });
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
              // PRTS-01: Tactical Photogravure Duotone (smooth obsidian-steel-titanium + delicate cyan/amber Sobel + micro-scanline)
              const edge = sampleSobelEdge(lumBuf, w, h, x, y, 1.18);
              const grain = (hash2D(x * 19 + 7, y * 37 + 13) - 0.5) * 0.028;
              const scan = y % 3 === 0 ? 0.96 : 1.0;
              const qLum = clamp(lum * scan + grain, 0, 1);

              const midR = Math.round(bgR * 0.32 + acc2R * 0.36 + inkR * 0.32);
              const midG = Math.round(bgG * 0.32 + acc2G * 0.36 + inkG * 0.32);
              const midB = Math.round(bgB * 0.32 + acc2B * 0.36 + inkB * 0.32);

              let fR: number;
              let fG: number;
              let fB: number;
              if (qLum > 0.62) {
                const t = smoothstep(0.62, 0.96, qLum);
                fR = midR * (1 - t) + inkR * t;
                fG = midG * (1 - t) + inkG * t;
                fB = midB * (1 - t) + inkB * t;
              } else {
                const t = smoothstep(0.06, 0.62, qLum);
                fR = bgR * (1 - t) + midR * t;
                fG = bgG * (1 - t) + midG * t;
                fB = bgB * (1 - t) + midB * t;
              }

              // Preserve 38% smooth photographic clarity + subtle tactical Sobel edge key
              const edgeMix = edge * 0.32;
              const eR = qLum > 0.58 ? accR : acc2R;
              const eG = qLum > 0.58 ? accG : acc2G;
              const eB = qLum > 0.58 ? accB : acc2B;
              tr = fR * 0.62 + origR * 0.38 + (eR - fR) * edgeMix;
              tg = fG * 0.62 + origG * 0.38 + (eG - fG) * edgeMix;
              tb = fB * 0.62 + origB * 0.38 + (eB - fB) * edgeMix;
              break;
            }

            case 1: {
              // RL-02: Astronomical Cyanotype Mezzotint (rich Prussian indigo -> blueprint cerulean -> starlight ivory)
              const edge = sampleSobelEdge(lumBuf, w, h, x, y, 1.28);
              const grain = (hash2D(x * 23 + 11, y * 41 + 5) - 0.5) * 0.03;
              const qLum = clamp(lum + grain, 0, 1);

              const midR = Math.round(bgR * 0.28 + accR * 0.52 + inkR * 0.2);
              const midG = Math.round(bgG * 0.28 + accG * 0.52 + inkG * 0.2);
              const midB = Math.round(bgB * 0.28 + accB * 0.52 + inkB * 0.2);

              let fR: number;
              let fG: number;
              let fB: number;
              if (qLum > 0.64) {
                const t = smoothstep(0.64, 0.96, qLum);
                fR = midR * (1 - t) + inkR * t;
                fG = midG * (1 - t) + inkG * t;
                fB = midB * (1 - t) + inkB * t;
              } else {
                const t = smoothstep(0.05, 0.64, qLum);
                fR = bgR * (1 - t) + midR * t;
                fG = bgG * (1 - t) + midG * t;
                fB = bgB * (1 - t) + midB * t;
              }

              // Preserve 36% photographic depth + luminous Sobel cyanotype drafting highlights
              const edgeMix = edge * 0.42;
              const hiR = accR * 0.65 + inkR * 0.35;
              const hiG = accG * 0.65 + inkG * 0.35;
              const hiB = accB * 0.65 + inkB * 0.35;
              tr = fR * 0.64 + origR * 0.36 + (hiR - fR) * edgeMix;
              tg = fG * 0.64 + origG * 0.36 + (hiG - fG) * edgeMix;
              tb = fB * 0.64 + origB * 0.36 + (hiB - fB) * edgeMix;
              break;
            }

            case 2: {
              // BBL-03: Warm Cotton-Rag Archival Photogravure + whisper-fine crimson micro-registration
              const edge = sampleSobelEdge(lumBuf, w, h, x, y, 1.05);
              const sx = Math.max(0, x - 2);
              const sy = Math.max(0, y - 1);
              const shiftEdge = clamp(Math.abs(lum - lumBuf[sy * w + sx]!) * 2.2, 0, 1);
              const fiber =
                (Math.sin(x * 0.27 + y * 0.15) * 0.4 +
                  Math.cos(x * 0.11 - y * 0.37) * 0.3 +
                  (hash2D(x * 17 + 3, y * 31 + 9) - 0.5) * 0.7) *
                0.028;
              const qLum = clamp(lum + fiber, 0, 1);

              const midR = Math.round(bgR * 0.56 + inkR * 0.36 + accR * 0.08);
              const midG = Math.round(bgG * 0.56 + inkG * 0.36 + accG * 0.08);
              const midB = Math.round(bgB * 0.56 + inkB * 0.36 + accB * 0.08);

              let fR: number;
              let fG: number;
              let fB: number;
              if (qLum > 0.62) {
                const t = smoothstep(0.62, 0.96, qLum);
                fR = midR * (1 - t) + bgR * t;
                fG = midG * (1 - t) + bgG * t;
                fB = midB * (1 - t) + bgB * t;
              } else {
                const t = smoothstep(0.06, 0.62, qLum);
                fR = inkR * (1 - t) + midR * t;
                fG = inkG * (1 - t) + midG * t;
                fB = inkB * (1 - t) + midB * t;
              }

              // Preserve 38% smooth natural photography beneath archival cotton-rag wash
              const redDominance = clamp((origR - Math.max(origG, origB) - 18) / 72, 0, 1);
              const crimsonLift = clamp(
                shiftEdge * 0.24 + edge * 0.14 + redDominance * 0.26,
                0,
                0.42
              );
              const baseR = fR * 0.62 + origR * 0.38;
              const baseG = fG * 0.62 + origG * 0.38;
              const baseB = fB * 0.62 + origB * 0.38;
              tr = baseR * (1 - crimsonLift) + accR * crimsonLift;
              tg = baseG * (1 - crimsonLift) + accG * crimsonLift;
              tb = baseB * (1 - crimsonLift) + accB * crimsonLift;
              break;
            }

            case 3: {
              // EF-04: Talos-II Industrial Silkscreen Photogravure + crisp volt contour sheen
              const edge = sampleSobelEdge(lumBuf, w, h, x, y, 1.24);
              const grain = (hash2D(x * 29 + 3, y * 43 + 7) - 0.5) * 0.026;
              const qLum = clamp(lum + grain, 0, 1);

              const midR = Math.round(bgR * 0.42 + acc2R * 0.28 + inkR * 0.3);
              const midG = Math.round(bgG * 0.42 + acc2G * 0.28 + inkG * 0.3);
              const midB = Math.round(bgB * 0.42 + acc2B * 0.28 + inkB * 0.3);

              let fR: number;
              let fG: number;
              let fB: number;
              if (qLum > 0.66) {
                const t = smoothstep(0.66, 0.96, qLum);
                fR = midR * (1 - t) + inkR * t;
                fG = midG * (1 - t) + inkG * t;
                fB = midB * (1 - t) + inkB * t;
              } else {
                const t = smoothstep(0.06, 0.66, qLum);
                fR = bgR * (1 - t) + midR * t;
                fG = bgG * (1 - t) + midG * t;
                fB = bgB * (1 - t) + midB * t;
              }

              // Preserve 40% photographic clarity + delicate volt contour accent on high-contrast ridges
              const voltGlow = clamp(edge * 0.34 + smoothstep(0.76, 0.98, qLum) * 0.22, 0, 0.48);
              const baseR = fR * 0.6 + origR * 0.4;
              const baseG = fG * 0.6 + origG * 0.4;
              const baseB = fB * 0.6 + origB * 0.4;
              tr = baseR * (1 - voltGlow) + accR * voltGlow;
              tg = baseG * (1 - voltGlow) + accG * voltGlow;
              tb = baseB * (1 - voltGlow) + accB * voltGlow;
              break;
            }

            case 4: {
              // SRC-04: Silver-Gelatin 35mm Cinema Noir Print + selective crimson & silky warm specular halation
              const grain = (hash2D(x * 31 + 13, y * 47 + 19) - 0.5) * 0.032;
              const qLum = clamp(Math.pow(clamp(lum, 0, 1), 1.06) + grain, 0, 1);

              // Smooth velvety silver-gelatin ramp (obsidian -> smoky silver -> luminous platinum)
              const silverR = Math.round(bgR * 0.38 + inkR * 0.62);
              const silverG = Math.round(bgG * 0.38 + inkG * 0.62);
              const silverB = Math.round(bgB * 0.38 + inkB * 0.62);

              let fR: number;
              let fG: number;
              let fB: number;
              if (qLum > 0.56) {
                const t = smoothstep(0.56, 0.96, qLum);
                fR = silverR * (1 - t) + inkR * t;
                fG = silverG * (1 - t) + inkG * t;
                fB = silverB * (1 - t) + inkB * t;
              } else {
                const t = smoothstep(0.05, 0.56, qLum);
                fR = bgR * (1 - t) + silverR * t;
                fG = bgG * (1 - t) + silverG * t;
                fB = bgB * (1 - t) + silverB * t;
              }

              // Preserve 34% natural photographic warmth beneath velvety 35mm monochrome
              tr = fR * 0.66 + origR * 0.34;
              tg = fG * 0.66 + origG * 0.34;
              tb = fB * 0.66 + origB * 0.34;

              // Selective crimson lift + smooth warm 35mm halation bloom on bright specular highlights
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
                clamp((redDominance - 22) / 68, 0, 1) * smoothstep(0.14, 0.42, lum) * 0.52;
              const warmHalation = smoothstep(0.7, 0.97, haloLum) * 0.24;
              if (crimsonSelect > 0.01) {
                tr = tr * (1 - crimsonSelect) + accR * crimsonSelect;
                tg = tg * (1 - crimsonSelect) + accG * crimsonSelect;
                tb = tb * (1 - crimsonSelect) + accB * crimsonSelect;
              }
              if (warmHalation > 0.01) {
                const hR = accR * 0.52 + acc2R * 0.48;
                const hG = accG * 0.52 + acc2G * 0.48;
                const hB = accB * 0.52 + acc2B * 0.48;
                tr = tr * (1 - warmHalation) + hR * warmHalation;
                tg = tg * (1 - warmHalation) + hG * warmHalation;
                tb = tb * (1 - warmHalation) + hB * warmHalation;
              }
              break;
            }

            case 5: {
              // YAN-05: Xuan-Paper Celadon & Cinnabar Ink Wash + polar-noise organic feathered alpha edge
              const edge = sampleSobelEdge(lumBuf, w, h, x, y, 0.95);
              const paperGrain = (hash2D(x * 17 + 11, y * 31 + 7) - 0.5) * 0.03;
              const qLum = clamp(lum + paperGrain, 0, 1);

              const celadonR = Math.round(acc2R * 0.62 + inkR * 0.38);
              const celadonG = Math.round(acc2G * 0.62 + inkG * 0.38);
              const celadonB = Math.round(acc2B * 0.62 + inkB * 0.38);

              let fR: number;
              let fG: number;
              let fB: number;
              if (qLum > 0.62) {
                const t = smoothstep(0.62, 0.96, qLum);
                fR = celadonR * (1 - t) + inkR * t;
                fG = celadonG * (1 - t) + inkG * t;
                fB = celadonB * (1 - t) + inkB * t;
              } else {
                const t = smoothstep(0.06, 0.62, qLum);
                fR = bgR * (1 - t) + celadonR * t;
                fG = bgG * (1 - t) + celadonG * t;
                fB = bgB * (1 - t) + celadonB * t;
              }

              // Preserve 38% smooth photographic richness beneath Xuan ink/celadon wash
              tr = fR * 0.62 + origR * 0.38 + (acc2R - fR) * edge * 0.22;
              tg = fG * 0.62 + origG * 0.38 + (acc2G - fG) * edge * 0.22;
              tb = fB * 0.62 + origB * 0.38 + (acc2B - fB) * edge * 0.22;
              if (origR - origB > 28 && qLum > 0.26) {
                const cinMix = clamp((origR - origB - 28) / 86, 0.16, 0.48);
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
              // LTR-06: Illuminated Gold-Leaf Mezzotint & Alabaster Fresco Wash (zero Voronoi brick blocks)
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
              const edge = clamp(Math.hypot(gx, gy) * 1.15, 0, 1);
              const paperGrain = (hash2D(x * 19 + 5, y * 37 + 11) - 0.5) * 0.032;
              const qLum = clamp(lum + paperGrain, 0, 1);

              // Alabaster ivory highlights, champagne-gold midtones, muted cathedral indigo-sepia shadows
              const goldR = 201;
              const goldG = 160;
              const goldB = 82;
              const deepR = Math.round(acc2R * 0.65 + inkR * 0.35);
              const deepG = Math.round(acc2G * 0.65 + inkG * 0.35);
              const deepB = Math.round(acc2B * 0.65 + inkB * 0.35);

              let fR: number;
              let fG: number;
              let fB: number;
              if (qLum > 0.66) {
                const t = smoothstep(0.66, 0.96, qLum);
                fR = goldR * (1 - t) + bgR * t;
                fG = goldG * (1 - t) + bgG * t;
                fB = goldB * (1 - t) + bgB * t;
              } else if (qLum > 0.32) {
                const t = smoothstep(0.32, 0.66, qLum);
                fR = deepR * (1 - t) + goldR * t;
                fG = deepG * (1 - t) + goldG * t;
                fB = deepB * (1 - t) + goldB * t;
              } else {
                const t = smoothstep(0.05, 0.32, qLum);
                fR = inkR * (1 - t) + deepR * t;
                fG = inkG * (1 - t) + deepG * t;
                fB = inkB * (1 - t) + deepB * t;
              }

              // Gently preserve ~30% original album cover hue clarity beneath alabaster-gold wash
              tr = fR * 0.7 + origR * 0.3 + edge * (accR - fR) * 0.38;
              tg = fG * 0.7 + origG * 0.3 + edge * (accG - fG) * 0.38;
              tb = fB * 0.7 + origB * 0.3 + edge * (accB - fB) * 0.38;
              break;
            }

            case 7: {
              // AEG-07: Deep-Sea Copperplate Intaglio + whisper-fine ±45° burin micro-etch + bioluminescent cyan edges
              const edge = sampleSobelEdge(lumBuf, w, h, x, y, 1.32);
              const w1 = (x + y) * 0.7071;
              const w2 = (x - y) * 0.7071;
              const period = 4.5;
              const d1 = Math.abs((((w1 % period) + period) % period) / period - 0.5) * 2;
              const d2 = Math.abs((((w2 % period) + period) % period) / period - 0.5) * 2;
              const fineBurin =
                ((1 - smoothstep(0.24, 0.48, d1)) * 0.55 +
                  (lum < 0.45 ? (1 - smoothstep(0.22, 0.44, d2)) * 0.45 : 0)) *
                0.08;
              const qLum = clamp(
                lum - fineBurin * 0.5 + (hash2D(x * 19 + 3, y * 37 + 17) - 0.5) * 0.024,
                0,
                1
              );

              const midR = Math.round(bgR * 0.34 + acc2R * 0.42 + inkR * 0.24);
              const midG = Math.round(bgG * 0.34 + acc2G * 0.42 + inkG * 0.24);
              const midB = Math.round(bgB * 0.34 + acc2B * 0.42 + inkB * 0.24);

              let fR: number;
              let fG: number;
              let fB: number;
              if (qLum > 0.62) {
                const t = smoothstep(0.62, 0.96, qLum);
                fR = midR * (1 - t) + inkR * t;
                fG = midG * (1 - t) + inkG * t;
                fB = midB * (1 - t) + inkB * t;
              } else {
                const t = smoothstep(0.05, 0.62, qLum);
                fR = bgR * (1 - t) + midR * t;
                fG = bgG * (1 - t) + midG * t;
                fB = bgB * (1 - t) + midB * t;
              }

              // Preserve 36% photographic depth + luminous bioluminescent cyan Sobel sheen
              const glowEdge = Math.pow(edge, 0.85) * 0.44;
              const baseR = fR * 0.64 + origR * 0.36;
              const baseG = fG * 0.64 + origG * 0.36;
              const baseB = fB * 0.64 + origB * 0.36;
              tr = baseR * (1 - glowEdge) + accR * glowEdge;
              tg = baseG * (1 - glowEdge) + accG * glowEdge;
              tb = baseB * (1 - glowEdge) + accB * glowEdge;
              break;
            }

            case 8: {
              // KJR-08: Glacial Fine-Art Woodcut Mezzotint (light-safe frost highlights, Prussian shadows, selective crimson)
              const edge = sampleSobelEdge(lumBuf, w, h, x, y, 1.08);
              const frostGrain =
                (Math.sin((x * 0.22 + y * 0.88) * 0.52) * 0.45 +
                  (hash2D(x * 23 + 7, y * 41 + 13) - 0.5) * 0.85) *
                0.024;
              const qLum = clamp(lum + frostGrain, 0, 1);

              const glacierR = Math.round(accR * 0.58 + bgR * 0.42);
              const glacierG = Math.round(accG * 0.58 + bgG * 0.42);
              const glacierB = Math.round(accB * 0.58 + bgB * 0.42);

              let fR: number;
              let fG: number;
              let fB: number;
              if (qLum > 0.64) {
                const t = smoothstep(0.64, 0.96, qLum);
                fR = glacierR * (1 - t) + bgR * t;
                fG = glacierG * (1 - t) + bgG * t;
                fB = glacierB * (1 - t) + bgB * t;
              } else {
                const t = smoothstep(0.06, 0.64, qLum);
                fR = inkR * (1 - t) + glacierR * t;
                fG = inkG * (1 - t) + glacierG * t;
                fB = inkB * (1 - t) + glacierB * t;
              }

              // Preserve 40% crisp photographic detail + subtle Prussian ridge etching & selective Karlan crimson
              const baseR = fR * 0.6 + origR * 0.4 + (inkR - fR) * edge * 0.24;
              const baseG = fG * 0.6 + origG * 0.4 + (inkG - fG) * edge * 0.24;
              const baseB = fB * 0.6 + origB * 0.4 + (inkB - fB) * edge * 0.24;
              const redDominance = clamp((origR - Math.max(origG, origB) - 24) / 72, 0, 1) * 0.42;
              tr = baseR * (1 - redDominance) + acc2R * redDominance;
              tg = baseG * (1 - redDominance) + acc2G * redDominance;
              tb = baseB * (1 - redDominance) + acc2B * redDominance;
              break;
            }

            case 9: {
              // VIC-09: Burgundy Velvet & Burnished Brass Mezzotint + royal crimson Sobel lustre
              const edge = sampleSobelEdge(lumBuf, w, h, x, y, 1.15);
              const stipple = (hash2D(x * 13 + 7, y * 29 + 3) - 0.5) * 0.03;
              const qLum = clamp(lum + stipple, 0, 1);

              const brassR = Math.round(accR * 0.72 + inkR * 0.28);
              const brassG = Math.round(accG * 0.72 + inkG * 0.28);
              const brassB = Math.round(accB * 0.72 + inkB * 0.28);

              let fR: number;
              let fG: number;
              let fB: number;
              if (qLum > 0.66) {
                const t = smoothstep(0.66, 0.96, qLum);
                fR = brassR * (1 - t) + inkR * t;
                fG = brassG * (1 - t) + inkG * t;
                fB = brassB * (1 - t) + inkB * t;
              } else {
                const t = smoothstep(0.06, 0.66, qLum);
                fR = bgR * (1 - t) + brassR * t;
                fG = bgG * (1 - t) + brassG * t;
                fB = bgB * (1 - t) + brassB * t;
              }

              // Preserve 38% natural cover tone + subtle crimson/brass edge lustre
              const eMix = edge * 0.34;
              const baseR = fR * 0.62 + origR * 0.38;
              const baseG = fG * 0.62 + origG * 0.38;
              const baseB = fB * 0.62 + origB * 0.38;
              tr = baseR * (1 - eMix) + acc2R * eMix;
              tg = baseG * (1 - eMix) + acc2G * eMix;
              tb = baseB * (1 - eMix) + acc2B * eMix;
              break;
            }

            case 10: {
              // SAM-10: Boreal Aurora Mezzotint (pine-night shadow -> emerald/amethyst veil -> moonlight highlight)
              const edge = sampleSobelEdge(lumBuf, w, h, x, y, 1.1);
              const birchGrain =
                (Math.sin(x * 0.72 + Math.sin(y * 0.07) * 1.8) * 0.4 +
                  (hash2D(x * 29 + 5, y * 17 + 11) - 0.5) * 0.85) *
                0.025;
              const qLum = clamp(lum + birchGrain, 0, 1);
              const auroraWave = 0.5 + 0.5 * Math.sin((x + y * 0.55) * 0.024);
              const veilR = accR * (1 - auroraWave) + acc2R * auroraWave;
              const veilG = accG * (1 - auroraWave) + acc2G * auroraWave;
              const veilB = accB * (1 - auroraWave) + acc2B * auroraWave;

              let fR: number;
              let fG: number;
              let fB: number;
              if (qLum > 0.66) {
                const t = smoothstep(0.66, 0.96, qLum);
                fR = veilR * (1 - t) + inkR * t;
                fG = veilG * (1 - t) + inkG * t;
                fB = veilB * (1 - t) + inkB * t;
              } else {
                const t = smoothstep(0.06, 0.66, qLum);
                fR = bgR * (1 - t) + veilR * t;
                fG = bgG * (1 - t) + veilG * t;
                fB = bgB * (1 - t) + veilB * t;
              }

              // Preserve 38% smooth photographic color richness beneath aurora veil
              const frostEdge = edge * 0.28;
              const baseR = fR * 0.62 + origR * 0.38;
              const baseG = fG * 0.62 + origG * 0.38;
              const baseB = fB * 0.62 + origB * 0.38;
              tr = baseR * (1 - frostEdge) + veilR * frostEdge;
              tg = baseG * (1 - frostEdge) + veilG * frostEdge;
              tb = baseB * (1 - frostEdge) + veilB * frostEdge;
              break;
            }

            case 11:
            default: {
              // KZM-11: Kazimierz Cinema Broadcast Grade (vibrant editorial contrast + gold lift + magenta Sobel fringe)
              const edge = sampleSobelEdge(lumBuf, w, h, x, y, 1.24);
              const grain = (hash2D(x * 19 + 17, y * 37 + 5) - 0.5) * 0.024;
              const scanGate = y % 3 === 0 ? 0.96 : 1.0;
              const qLum = clamp(lum * scanGate + grain, 0, 1);

              const midR = Math.round(bgR * 0.35 + inkR * 0.5 + accR * 0.15);
              const midG = Math.round(bgG * 0.35 + inkG * 0.5 + accG * 0.15);
              const midB = Math.round(bgB * 0.35 + inkB * 0.5 + accB * 0.15);

              let fR: number;
              let fG: number;
              let fB: number;
              if (qLum > 0.68) {
                const t = smoothstep(0.68, 0.96, qLum);
                fR = midR * (1 - t) + (accR * 0.62 + inkR * 0.38) * t;
                fG = midG * (1 - t) + (accG * 0.62 + inkG * 0.38) * t;
                fB = midB * (1 - t) + (accB * 0.62 + inkB * 0.38) * t;
              } else {
                const t = smoothstep(0.05, 0.68, qLum);
                fR = bgR * (1 - t) + midR * t;
                fG = bgG * (1 - t) + midG * t;
                fB = bgB * (1 - t) + midB * t;
              }

              // Preserve 44% vibrant album cover photography + crisp electric magenta edge fringe
              const fMix = edge * 0.36;
              const baseR = fR * 0.56 + origR * 0.44;
              const baseG = fG * 0.56 + origG * 0.44;
              const baseB = fB * 0.56 + origB * 0.44;
              tr = baseR * (1 - fMix) + acc2R * fMix;
              tg = baseG * (1 - fMix) + acc2G * fMix;
              tb = baseB * (1 - fMix) + acc2B * fMix;
              break;
            }
          }

          // V13 seamless perimeter vignette feathering (preserves YAN-05 organic Xuan alpha & LTR-06 fresco untouched)
          if (style.id !== 5 && style.id !== 6) {
            const u = x / Math.max(1, w - 1);
            const v = y / Math.max(1, h - 1);
            const edgeDist = Math.min(u, 1 - u, v, 1 - v);
            if (edgeDist < 0.14) {
              const rimTone = smoothstep(0.0, 0.14, edgeDist);
              const melt = 0.11 * (1 - rimTone);
              tr = tr * (1 - melt) + bgR * melt;
              tg = tg * (1 - melt) + bgG * melt;
              tb = tb * (1 - melt) + bgB * melt;
              if (edgeDist < 0.025) {
                outAlpha = Math.round(outAlpha * smoothstep(0.0, 0.025, edgeDist));
              }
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

    // V26 GPU-resident handoff: upload the software-baked pixels ONCE onto a standard GPU-backed canvas
    // so every 60fps `drawImage(coverPlate, ...)` is pure VRAM-to-VRAM with zero CPU->GPU transfer!
    const gpuCanvas = document.createElement("canvas");
    gpuCanvas.width = w;
    gpuCanvas.height = h;
    const gctx = gpuCanvas.getContext("2d");
    if (gctx && typeof gctx.drawImage === "function") {
      gctx.drawImage(canvas, 0, 0);
      return gpuCanvas;
    }

    return canvas;
  } catch {
    return null;
  }
}

export interface CoverCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * Compute an exact `object-fit: cover` source crop rectangle (`|sw/sh - dstW/dstH| < 1e-5`)
 * clamped strictly inside `[0, srcW] x [0, srcH]`, supporting focal point & Ken-Burns zoom (`>= 1`).
 */
export function computeCoverCropRect(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  focalX = 0.5,
  focalY = 0.5,
  zoom = 1
): CoverCropRect {
  const safeSrcW = Number.isFinite(srcW) && srcW > 0 ? srcW : 1;
  const safeSrcH = Number.isFinite(srcH) && srcH > 0 ? srcH : 1;
  const safeDstW = Number.isFinite(dstW) && Math.abs(dstW) > 1e-6 ? Math.abs(dstW) : 1;
  const safeDstH = Number.isFinite(dstH) && Math.abs(dstH) > 1e-6 ? Math.abs(dstH) : 1;
  const safeZoom = Math.max(1, Number.isFinite(zoom) ? zoom : 1);
  const fx = clamp(Number.isFinite(focalX) ? focalX : 0.5, 0, 1);
  const fy = clamp(Number.isFinite(focalY) ? focalY : 0.5, 0, 1);

  const srcAspect = safeSrcW / safeSrcH;
  const dstAspect = safeDstW / safeDstH;

  let baseW: number;
  let baseH: number;
  if (srcAspect > dstAspect) {
    baseH = safeSrcH;
    baseW = safeSrcH * dstAspect;
  } else {
    baseW = safeSrcW;
    baseH = safeSrcW / dstAspect;
  }

  const sw = Math.min(safeSrcW, baseW / safeZoom);
  const sh = Math.min(safeSrcH, baseH / safeZoom);
  const maxSx = Math.max(0, safeSrcW - sw);
  const maxSy = Math.max(0, safeSrcH - sh);
  const sx = clamp(fx * safeSrcW - sw * 0.5, 0, maxSx);
  const sy = clamp(fy * safeSrcH - sh * 0.5, 0, maxSy);

  return { sx, sy, sw, sh };
}

/**
 * Draw an album cover plate or image with true `object-fit: cover` 9-argument cropping so
 * cover art is NEVER stretched or squashed regardless of aperture aspect ratio.
 */
export function drawCoverImageCropped(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement | HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  options?: { focalX?: number; focalY?: number; zoom?: number }
): void {
  if (
    !Number.isFinite(dx) ||
    !Number.isFinite(dy) ||
    !Number.isFinite(dw) ||
    !Number.isFinite(dh) ||
    dw <= 0 ||
    dh <= 0 ||
    typeof ctx.drawImage !== "function"
  ) {
    return;
  }

  const natW = "naturalWidth" in source ? source.naturalWidth : 0;
  const natH = "naturalHeight" in source ? source.naturalHeight : 0;
  const srcW = natW || source.width || 0;
  const srcH = natH || source.height || 0;

  if (!Number.isFinite(srcW) || !Number.isFinite(srcH) || srcW <= 0 || srcH <= 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(dx, dy, dw, dh);
    ctx.clip();
    ctx.drawImage(source, dx, dy, dw, dh);
    ctx.restore();
    return;
  }

  const { sx, sy, sw, sh } = computeCoverCropRect(
    srcW,
    srcH,
    dw,
    dh,
    options?.focalX ?? 0.5,
    options?.focalY ?? 0.5,
    options?.zoom ?? 1
  );
  ctx.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
}

/**
 * Zero-readback GPU-fast tinted preview plate (~0.3ms, zero `getImageData` CPU stall) used
 * immediately on song/style switch while the full mezzotint Sobel bake runs on an idle slice.
 */
function buildFastTintedPreviewCanvas(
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
  const pctx = canvas.getContext("2d");
  if (!pctx || typeof pctx.drawImage !== "function") return null;
  try {
    pctx.drawImage(img, 0, 0, w, h);
    const [bgR, bgG, bgB] = parseHexRgb(style.bg);
    const [accR, accG, accB] = parseHexRgb(style.accent);
    pctx.fillStyle = `rgba(${bgR}, ${bgG}, ${bgB}, ${style.isLight ? 0.22 : 0.34})`;
    pctx.fillRect(0, 0, w, h);
    pctx.fillStyle = `rgba(${accR}, ${accG}, ${accB}, ${style.isLight ? 0.08 : 0.12})`;
    pctx.fillRect(0, 0, w, h);
    return canvas;
  } catch {
    return null;
  }
}

function scheduleIdleBake(task: () => void): void {
  if (typeof window !== "undefined") {
    const ric = (
      window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      }
    ).requestIdleCallback;
    if (typeof ric === "function") {
      ric(task, { timeout: 140 });
      return;
    }
  }
  setTimeout(task, 24);
}

export class ArknightsCoverPlateCache {
  private readonly sources = new Map<string, CoverSourceEntry>();
  private readonly plates = new Map<string, HTMLCanvasElement>();
  private readonly previews = new Map<string, HTMLCanvasElement>();
  private readonly pendingBakeKeys = new Set<string>();
  private readonly bakeQueue: Array<{
    plateKey: string;
    entry: CoverSourceEntry;
    style: ArkArtStyleSpec;
  }> = [];
  private bakeWorkerScheduled = false;

  /**
   * Request a stylized CORS-verified plate canvas for `(url, style)`.
   * Returns `null` if unavailable or tainted.
   * V22 Performance: Never stalls `requestAnimationFrame` with synchronous `getImageData` pixel loops —
   * returns an instant GPU-tinted preview immediately and upgrades seamlessly once idle bake finishes.
   */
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

    // Return instant zero-readback GPU preview and queue full mezzotint bake asynchronously
    let preview = this.previews.get(plateKey);
    if (!preview) {
      const built = buildFastTintedPreviewCanvas(entry.image, style);
      if (built) {
        if (this.previews.size >= MAX_LRU_PLATES) {
          const oldestPreview = this.previews.keys().next().value;
          if (oldestPreview !== undefined) this.previews.delete(oldestPreview);
        }
        this.previews.set(plateKey, built);
        preview = built;
      }
    }

    if (!this.pendingBakeKeys.has(plateKey)) {
      this.pendingBakeKeys.add(plateKey);
      this.bakeQueue.push({ plateKey, entry, style });
      this.pumpBakeQueue();
    }

    return preview ?? null;
  }

  private pumpBakeQueue(): void {
    if (this.bakeWorkerScheduled || this.bakeQueue.length === 0) return;
    this.bakeWorkerScheduled = true;
    scheduleIdleBake(() => {
      this.bakeWorkerScheduled = false;
      // Process at most ONE plate per idle slice so main thread never drops a frame
      const job = this.bakeQueue.shift();
      if (job) {
        this.pendingBakeKeys.delete(job.plateKey);
        if (job.entry.status === "clean" && job.entry.image && !this.plates.has(job.plateKey)) {
          const baked = bakeStylizedPlateCanvas(job.entry.image, job.style);
          if (baked) {
            if (this.plates.size >= MAX_LRU_PLATES) {
              const oldestKey = this.plates.keys().next().value;
              if (oldestKey !== undefined) this.plates.delete(oldestKey);
            }
            this.plates.set(job.plateKey, baked);
            this.previews.delete(job.plateKey);
          } else {
            job.entry.status = "tainted";
            job.entry.image = null;
          }
        }
      }
      if (this.bakeQueue.length > 0) {
        this.pumpBakeQueue();
      }
    });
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

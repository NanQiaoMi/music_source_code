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
      case 6: {
        // Laterano: ultra-fine antique-gold Gothic arch filigree corners & double hairline folio trim
        bctx.strokeStyle = hexToRgba(style.accent, 0.58);
        bctx.lineWidth = 0.85;
        bctx.strokeRect(4, 4, w - 8, h - 8);
        bctx.strokeStyle = hexToRgba(style.accent2, 0.34);
        bctx.lineWidth = 0.55;
        bctx.strokeRect(8, 8, w - 16, h - 16);
        const corners = [
          [10, 10, 1, 1],
          [w - 10, 10, -1, 1],
          [w - 10, h - 10, -1, -1],
          [10, h - 10, 1, -1],
        ] as const;
        bctx.strokeStyle = hexToRgba(style.accent, 0.68);
        bctx.lineWidth = 1.1;
        for (const [cx, cy, sx, sy] of corners) {
          bctx.beginPath();
          bctx.moveTo(cx, cy + sy * 18);
          bctx.quadraticCurveTo(cx + sx * 5, cy + sy * 5, cx + sx * 18, cy);
          bctx.stroke();
        }
        break;
      }
      case 9: {
        // Victoria: gilded scrollwork corner flourishes + metallic bevel accents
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

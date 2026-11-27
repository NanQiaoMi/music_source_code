/**
 * Arknights / Hypergryph Style-Differentiated Dark/Light-Safe Optical Post-FX & Look-Dev Overlays.
 *
 * Key Guarantees:
 * - Polarity Fuse: Whenever `forceLightSafe || palette.isLight`, NEVER uses `"screen"` or `"lighter"`!
 * - Style-Specific Optical Personality:
 *   - `PRTS-01 / EF-04`: Subtle CRT scanlines + hard chromatic plate shift
 *   - `RL-02 / AEG-07`: Optical soft glow dispersion (ZERO scanlines)
 *   - `SRC-04`: 24fps monochrome shutter trail + crimson vignette (ZERO scanlines)
 *   - `YAN-05`: Xuan-ink soft trail & vignette (ZERO scanlines, ZERO RGB chromatic aberration!)
 *   - `BBL-03 / LTR-06`: Light-safe multiply paper plate trail (ZERO screen/lighter)
 * - Outer HUD / Letterbox / Act Slate are delegated to `arknightsStyleFrames.ts` (8 bespoke media frames).
 */

import type { ArkAudioFrame } from "./arknightsAudio";
import type { ArkCameraState } from "./arknightsCamera";
import { fillCottonPaperTexture, fillFilmGrainOverlay } from "./arknightsGraphics";
import {
  type ArkArtStyleSpec,
  type ArkPalette,
  clamp,
  hexToRgba,
  resolveArkArtStyle,
} from "./arknightsTheme";

export {
  type ArkActSlateInfo,
  type ArkHudOptions,
  type ArkLyricSourceMode,
  computeLetterboxBarHeight,
  drawCinemaLetterbox,
  drawPrtsViewfinderHud,
} from "./arknightsStyleFrames";

export interface ArkPostFxBuffers {
  scratch: HTMLCanvasElement | null;
  chroma: HTMLCanvasElement | null;
}

export function createArkPostFxBuffers(): ArkPostFxBuffers {
  return { scratch: null, chroma: null };
}

export interface ArkPostFxOptions {
  /** Polarity fuse: true during any transition involving a light style (or when active style is light). */
  forceLightSafe?: boolean;
  grainTexture?: number;
  style?: ArkArtStyleSpec;
  stepIdx?: number;
  /** W3 optical negative inversion flash alpha [0..1] (<=33ms). */
  w3FlashAlpha?: number;
}

/**
 * Dual-mode Dark/Light-safe shutter motion blur + style-differentiated optical finish
 * + pre-baked 256×256 Gaussian film grain / cotton paper look-dev.
 * Preserves the caller's exact DPR canvas transform without overwriting it.
 */
export function applyArknightsPostFx(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: ArkPalette,
  camera: ArkCameraState,
  audio: ArkAudioFrame,
  motionFxIntensity: number,
  reducedMotion: boolean,
  buffers: ArkPostFxBuffers,
  options?: ArkPostFxOptions
): void {
  const fx = clamp(motionFxIntensity, 0, 1.5);
  const style = options?.style ?? resolveArkArtStyle(palette.id);
  const lightSafe = Boolean(options?.forceLightSafe || palette.isLight);
  const profile = style.postFxProfile;
  const speed = reducedMotion ? 0 : camera.speedNorm;
  const energyBoost = reducedMotion ? 0 : audio.beatPulse * 0.25 + audio.snarePulse * 0.18;
  const activeMotion = clamp((speed + energyBoost * 0.4) * fx, 0, 1.2);

  // 1. Half-resolution directional shutter ghosting + style-specific chromatic/ink-wash finish
  if (activeMotion > 0.12 && typeof document !== "undefined" && ctx.canvas) {
    const backingW = Math.max(1, ctx.canvas.width || Math.round(width));
    const backingH = Math.max(1, ctx.canvas.height || Math.round(height));
    const aspect = backingW / Math.max(1, backingH);
    const maxW = 960;
    const maxH = 540;
    let scratchW = Math.max(1, Math.round(backingW * 0.5));
    let scratchH = Math.max(1, Math.round(backingH * 0.5));
    if (scratchW > maxW) {
      scratchW = maxW;
      scratchH = Math.max(1, Math.round(maxW / aspect));
    }
    if (scratchH > maxH) {
      scratchH = maxH;
      scratchW = Math.max(1, Math.round(maxH * aspect));
    }

    if (!buffers.scratch) {
      buffers.scratch = document.createElement("canvas");
    }
    const scratch = buffers.scratch;
    if (scratch.width !== scratchW || scratch.height !== scratchH) {
      scratch.width = scratchW;
      scratch.height = scratchH;
    }

    const sctx = scratch.getContext("2d");
    if (sctx && typeof sctx.drawImage === "function" && typeof sctx.setTransform === "function") {
      try {
        sctx.setTransform(1, 0, 0, 1, 0, 0);
        sctx.clearRect(0, 0, scratchW, scratchH);
        sctx.drawImage(ctx.canvas, 0, 0, scratchW, scratchH);

        const shiftPx = clamp(activeMotion * 16, 1.5, 22);
        const dx = camera.dirX * shiftPx;
        const dy = camera.dirY * shiftPx;

        ctx.save();

        if (lightSafe) {
          // Polarity Fuse: NEVER use "screen" or "lighter" whenever light theme is active or transitioning!
          ctx.globalCompositeOperation = "multiply";
          ctx.globalAlpha = clamp(activeMotion * profile.ghostAlpha, 0.02, 0.14);
          ctx.drawImage(scratch, -dx * 0.55, -dy * 0.55, width, height);

          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = clamp(activeMotion * 0.08, 0.02, 0.11);
          ctx.drawImage(scratch, dx * 0.35, dy * 0.35, width, height);
        } else if (profile.chromaticMode === "ink-wash") {
          // YAN-05: Soft Xuan ink dispersion trail — ZERO cyber RGB split!
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = clamp(activeMotion * profile.ghostAlpha, 0.02, 0.12);
          ctx.drawImage(scratch, -dx * 0.48, -dy * 0.48, width, height);
          ctx.globalAlpha = clamp(activeMotion * 0.06, 0.01, 0.08);
          ctx.drawImage(scratch, -dx * 0.9, -dy * 0.9, width, height);
        } else {
          // Dark optical / cinema / tactical shutter trails
          ctx.globalCompositeOperation = "screen";
          ctx.globalAlpha = clamp(activeMotion * profile.ghostAlpha, 0.03, 0.2);
          ctx.drawImage(scratch, -dx, -dy, width, height);
          ctx.globalAlpha = clamp(activeMotion * 0.085, 0.02, 0.12);
          ctx.drawImage(scratch, -dx * 0.45, -dy * 0.45, width, height);

          // Chromatic plate shift tailored per style (hard RGB vs soft optical vs crimson noir slice)
          if (activeMotion > 0.22) {
            if (!buffers.chroma) {
              buffers.chroma = document.createElement("canvas");
            }
            const chroma = buffers.chroma;
            if (chroma.width !== scratchW || chroma.height !== scratchH) {
              chroma.width = scratchW;
              chroma.height = scratchH;
            }
            const cctx = chroma.getContext("2d");
            if (
              cctx &&
              typeof cctx.drawImage === "function" &&
              typeof cctx.setTransform === "function"
            ) {
              const isSoft = profile.chromaticMode === "optical-soft";
              const isNoir = profile.chromaticMode === "noir-crimson";
              const chromaShift = clamp(shiftPx * (isSoft ? 0.26 : 0.42), 1.2, isSoft ? 4.5 : 8);
              const chromaAlpha = clamp(activeMotion * (isSoft ? 0.08 : 0.14), 0.02, 0.16);

              cctx.setTransform(1, 0, 0, 1, 0, 0);
              cctx.globalCompositeOperation = "source-over";
              cctx.clearRect(0, 0, scratchW, scratchH);
              cctx.drawImage(scratch, 0, 0);
              cctx.globalCompositeOperation = "multiply";
              cctx.fillStyle = isNoir ? palette.ink : palette.accent2;
              cctx.fillRect(0, 0, scratchW, scratchH);
              ctx.globalAlpha = isNoir ? chromaAlpha * 0.55 : chromaAlpha;
              ctx.drawImage(
                chroma,
                -camera.dirX * chromaShift,
                -camera.dirY * chromaShift,
                width,
                height
              );

              cctx.globalCompositeOperation = "source-over";
              cctx.clearRect(0, 0, scratchW, scratchH);
              cctx.drawImage(scratch, 0, 0);
              cctx.globalCompositeOperation = "multiply";
              cctx.fillStyle = isNoir ? palette.accent : palette.danger;
              cctx.fillRect(0, 0, scratchW, scratchH);
              ctx.globalAlpha = chromaAlpha * (isNoir ? 0.95 : 0.85);
              ctx.drawImage(
                chroma,
                camera.dirX * chromaShift,
                camera.dirY * chromaShift,
                width,
                height
              );
            }
          }
        }

        ctx.restore();
      } catch {
        // Defensive guard: never allow scratch drawImage error to break rendering
      }
    }
  }

  // 2. W3 Optical Negative Inversion Flash-Cut (strictly <= 33ms, dark/light-safe)
  if (options?.w3FlashAlpha && options.w3FlashAlpha > 0.02 && !reducedMotion) {
    ctx.save();
    ctx.globalCompositeOperation = lightSafe ? "source-over" : "difference";
    ctx.globalAlpha = clamp(options.w3FlashAlpha * (lightSafe ? 0.24 : 0.72), 0, 0.75);
    ctx.fillStyle = lightSafe ? palette.accent : "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 3. Look-Dev Procedural Material Overlay (Pre-Baked 256×256 Gaussian Film Grain / Paper Fibers)
  const grainIntensity = clamp(options?.grainTexture ?? 0.85, 0, 1.5);
  if (grainIntensity > 0.04) {
    const stepIdx = reducedMotion ? 0 : (options?.stepIdx ?? 0);
    if (
      style.material === "cotton-paper" ||
      style.material === "xuan-topo" ||
      style.material === "gilded-vellum"
    ) {
      fillCottonPaperTexture(ctx, width, height, (style.isLight ? 0.22 : 0.14) * grainIntensity);
    }
    fillFilmGrainOverlay(ctx, width, height, lightSafe, style.grainAlpha * grainIntensity, stepIdx);
  }

  // 4. Crisp style-aware vignette + scanlines ONLY for PRTS / Endfield terminal media
  if (fx > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    const outerR = Math.hypot(width, height) * 0.62;
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      outerR * 0.42,
      width * 0.5,
      height * 0.5,
      outerR
    );
    const vigColor = lightSafe ? "#2A241B" : profile.vignetteColor;
    const vigAlpha = (lightSafe ? 0.15 : 0.42) * clamp(fx, 0, 1.2);
    grad.addColorStop(0, hexToRgba(vigColor, 0));
    grad.addColorStop(1, hexToRgba(vigColor, vigAlpha));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle CRT scanlines strictly restricted to terminal styles (`PRTS-01` / `EF-04`)
    if (!lightSafe && profile.scanlines && fx >= 0.4) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.015)";
      for (let y = 0; y < height; y += 4) {
        ctx.fillRect(0, y, width, 1);
      }
    }
    ctx.restore();
  }
}

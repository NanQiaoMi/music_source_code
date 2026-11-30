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
import { fillMaterialTextureOverlay } from "./arknightsGraphics";
import {
  type ArkArtStyleSpec,
  type ArkMaterialTextureKind,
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

export interface ArkLightPatinaCache {
  key: string;
  shadowBand: CanvasGradient;
  topEdge: CanvasGradient;
  botEdge: CanvasGradient;
  leftEdge: CanvasGradient;
  rightEdge: CanvasGradient;
  deckleGlow: CanvasGradient;
}

export interface ArkPostFxBuffers {
  scratch: HTMLCanvasElement | null;
  chroma: HTMLCanvasElement | null;
  vignetteKey: string;
  vignetteGrad: CanvasGradient | null;
  lightPatina: ArkLightPatinaCache | null;
  styleFinishGrads: Map<string, CanvasGradient>;
}

export function createArkPostFxBuffers(): ArkPostFxBuffers {
  return {
    scratch: null,
    chroma: null,
    vignetteKey: "",
    vignetteGrad: null,
    lightPatina: null,
    styleFinishGrads: new Map(),
  };
}

function getCachedFinishGrad(
  buffers: ArkPostFxBuffers,
  key: string,
  factory: () => CanvasGradient
): CanvasGradient {
  const existing = buffers.styleFinishGrads.get(key);
  if (existing) return existing;
  const created = factory();
  if (buffers.styleFinishGrads.size >= 36) {
    const oldest = buffers.styleFinishGrads.keys().next().value;
    if (oldest !== undefined) buffers.styleFinishGrads.delete(oldest);
  }
  buffers.styleFinishGrads.set(key, created);
  return created;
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
  const activeMotion = clamp(speed * fx, 0, 1.2);

  // 1. Half-resolution directional shutter ghosting ONLY during real camera whips (zero GPU readback when parked!)
  if (speed > 0.35 && activeMotion > 0.14 && typeof document !== "undefined" && ctx.canvas) {
    const backingW = Math.max(1, ctx.canvas.width || Math.round(width));
    const backingH = Math.max(1, ctx.canvas.height || Math.round(height));
    const aspect = backingW / Math.max(1, backingH);
    const maxW = 480;
    const maxH = 270;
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

  // 3. Look-Dev Procedural Material Overlay (Pre-Baked 256×256 Film Grain / Paper / Vellum / Caustic Tiles)
  const grainIntensity = clamp(options?.grainTexture ?? 0.85, 0, 1.5);
  if (grainIntensity > 0.04) {
    const stepIdx = reducedMotion ? 0 : (options?.stepIdx ?? 0);
    const materialKind: ArkMaterialTextureKind =
      style.materialTexture ?? (palette.isLight ? "cotton-paper" : "film-grain");
    const materialAlpha =
      materialKind === "film-grain"
        ? style.grainAlpha * grainIntensity
        : materialKind === "caustic-etch"
          ? Math.max(style.grainAlpha * 1.4, 0.12) * grainIntensity
          : Math.max(style.grainAlpha, style.isLight ? 0.2 : 0.14) * grainIntensity;
    fillMaterialTextureOverlay(ctx, width, height, materialKind, materialAlpha, stepIdx, lightSafe);
  }

  // 4. Elevated Cinema Finish: Multi-Stop Vignette (cached per size/style), Anamorphic Glint (dark), & Paper Patina (light)
  if (fx > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    const outerR = Math.hypot(width, height) * 0.64;
    const fxStrength = clamp(fx, 0, 1.2);
    const vigKey = `${Math.round(width)}x${Math.round(height)}:${style.id}:${Math.round(fx * 20)}:${lightSafe ? 1 : 0}`;
    let grad = buffers.vignetteKey === vigKey ? buffers.vignetteGrad : null;
    if (!grad && typeof ctx.createRadialGradient === "function") {
      grad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        outerR * 0.36,
        width * 0.5,
        height * 0.5,
        outerR
      );
      const vigColor = lightSafe ? "#2A241B" : profile.vignetteColor;
      const vigAlpha = (lightSafe ? 0.16 : 0.46) * fxStrength;
      grad.addColorStop(0, hexToRgba(vigColor, 0));
      grad.addColorStop(0.55, hexToRgba(vigColor, vigAlpha * 0.24));
      grad.addColorStop(0.85, hexToRgba(vigColor, vigAlpha * 0.68));
      grad.addColorStop(1, hexToRgba(vigColor, vigAlpha));
      buffers.vignetteKey = vigKey;
      buffers.vignetteGrad = grad;
    }
    if (grad) {
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    const frameKind: string = style.frameKind;

    // Subtle climax-beat horizontal anamorphic lens glint + edge optical light-leak on dark cinema styles (strictly !lightSafe)
    if (!lightSafe && !reducedMotion && fx >= 0.35) {
      const leakAlpha = clamp((0.03 + audio.beatPulse * 0.08) * fxStrength, 0, 0.12);
      const sideX = camera.dirX >= 0 ? 0 : width;
      const leakR = width * 0.36;
      const leakGrad = ctx.createRadialGradient(
        sideX,
        height * 0.44,
        0,
        sideX,
        height * 0.44,
        leakR
      );
      leakGrad.addColorStop(0, hexToRgba(palette.accent2, leakAlpha));
      leakGrad.addColorStop(0.55, hexToRgba(palette.accent, leakAlpha * 0.48));
      leakGrad.addColorStop(1, hexToRgba(palette.bg, 0));
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = leakGrad;
      // V23 Pixel-exact bounding strip: only shade the 36% side region where leakGrad alpha > 0 (saves 64% GPU fill!)
      ctx.fillRect(sideX === 0 ? 0 : width - leakR, 0, leakR, height);

      if (audio.beatPulse > 0.25 && fx >= 0.35) {
        // Subtle prism edge gleam on dark beat peaks (strictly !lightSafe)
        const prismAlpha = clamp((audio.beatPulse - 0.22) * 0.14 * fxStrength, 0, 0.11);
        const prismW = Math.max(24, width * 0.045);
        const leftPrism = ctx.createLinearGradient(0, 0, prismW, 0);
        leftPrism.addColorStop(0, hexToRgba(palette.accent2, prismAlpha));
        leftPrism.addColorStop(1, hexToRgba(palette.accent2, 0));
        ctx.fillStyle = leftPrism;
        ctx.fillRect(0, 0, prismW, height);

        const rightPrism = ctx.createLinearGradient(width - prismW, 0, width, 0);
        rightPrism.addColorStop(0, hexToRgba(palette.accent, 0));
        rightPrism.addColorStop(1, hexToRgba(palette.accent, prismAlpha));
        ctx.fillStyle = rightPrism;
        ctx.fillRect(width - prismW, 0, prismW, height);
      }

      if (audio.beatPulse > 0.28 && fx >= 0.4) {
        const glintAlpha = clamp((audio.beatPulse - 0.25) * 0.18 * fxStrength, 0, 0.14);
        if (glintAlpha > 0.008) {
          const glintY = height * 0.5 + Math.sin(camera.y * 0.003) * height * 0.08;
          const glintGrad = ctx.createLinearGradient(0, glintY, width, glintY);
          glintGrad.addColorStop(0, hexToRgba(palette.accent, 0));
          glintGrad.addColorStop(0.32, hexToRgba(palette.accent2, glintAlpha * 0.65));
          glintGrad.addColorStop(0.5, hexToRgba(palette.accent, glintAlpha));
          glintGrad.addColorStop(0.68, hexToRgba(palette.accent2, glintAlpha * 0.65));
          glintGrad.addColorStop(1, hexToRgba(palette.accent, 0));
          ctx.fillStyle = glintGrad;
          ctx.fillRect(0, glintY - 2, width, 4);
        }
      }
    }

    // Light-style warm directional sunlit paper shadow-bands & deckle parchment frame shadow (strictly source-over/multiply!)
    if (
      lightSafe &&
      (frameKind === "babel-folio" ||
        frameKind === "laterano-liturgical" ||
        frameKind === "kjerag-glacier")
    ) {
      const deckleDepth = Math.min(44, Math.max(18, Math.min(width, height) * 0.045));
      const deckleTint = frameKind === "kjerag-glacier" ? "#5A738C" : "#6E583B";
      const deckleAlpha = 0.1 * fxStrength;
      const patinaKey = `${Math.round(width)}x${Math.round(height)}:${frameKind}:${Math.round(fxStrength * 20)}`;
      let patina = buffers.lightPatina?.key === patinaKey ? buffers.lightPatina : null;
      if (
        !patina &&
        typeof ctx.createLinearGradient === "function" &&
        typeof ctx.createRadialGradient === "function"
      ) {
        const shadowBand = ctx.createLinearGradient(0, 0, width, height);
        shadowBand.addColorStop(0, "rgba(255, 255, 255, 0)");
        shadowBand.addColorStop(0.38, hexToRgba("#8E7A5C", 0.055 * fxStrength));
        shadowBand.addColorStop(0.56, "rgba(255, 255, 255, 0)");
        shadowBand.addColorStop(0.84, hexToRgba("#7A674C", 0.065 * fxStrength));
        shadowBand.addColorStop(1, "rgba(255, 255, 255, 0)");

        const topEdge = ctx.createLinearGradient(0, 0, 0, deckleDepth);
        topEdge.addColorStop(0, hexToRgba(deckleTint, deckleAlpha));
        topEdge.addColorStop(1, "rgba(255, 255, 255, 0)");

        const botEdge = ctx.createLinearGradient(0, height - deckleDepth, 0, height);
        botEdge.addColorStop(0, "rgba(255, 255, 255, 0)");
        botEdge.addColorStop(1, hexToRgba(deckleTint, deckleAlpha));

        const leftEdge = ctx.createLinearGradient(0, 0, deckleDepth, 0);
        leftEdge.addColorStop(0, hexToRgba(deckleTint, deckleAlpha * 0.85));
        leftEdge.addColorStop(1, "rgba(255, 255, 255, 0)");

        const rightEdge = ctx.createLinearGradient(width - deckleDepth, 0, width, 0);
        rightEdge.addColorStop(0, "rgba(255, 255, 255, 0)");
        rightEdge.addColorStop(1, hexToRgba(deckleTint, deckleAlpha * 0.85));

        const deckleGlow = ctx.createRadialGradient(
          width * 0.34,
          height * 0.22,
          0,
          width * 0.34,
          height * 0.22,
          outerR * 0.72
        );
        deckleGlow.addColorStop(0, hexToRgba("#FFFDF5", 0.1 * fxStrength));
        deckleGlow.addColorStop(1, "rgba(255, 253, 245, 0)");

        patina = {
          key: patinaKey,
          shadowBand,
          topEdge,
          botEdge,
          leftEdge,
          rightEdge,
          deckleGlow,
        };
        buffers.lightPatina = patina;
      }

      if (patina) {
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = patina.shadowBand;
        ctx.fillRect(0, 0, width, height);

        ctx.fillStyle = patina.topEdge;
        ctx.fillRect(0, 0, width, deckleDepth);
        ctx.fillStyle = patina.botEdge;
        ctx.fillRect(0, height - deckleDepth, width, deckleDepth);
        ctx.fillStyle = patina.leftEdge;
        ctx.fillRect(0, 0, deckleDepth, height);
        ctx.fillStyle = patina.rightEdge;
        ctx.fillRect(width - deckleDepth, 0, deckleDepth, height);

        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = patina.deckleGlow;
        ctx.fillRect(0, 0, width, height);
      }

      // Open breathing archival paper corner patina ticks (zero closed box, zero blur, strictly multiply)
      ctx.globalCompositeOperation = "multiply";
      ctx.strokeStyle = hexToRgba(deckleTint, 0.14 * fxStrength);
      ctx.lineWidth = 1;
      const pInset = 10;
      const pArm = Math.min(34, Math.min(width, height) * 0.055);
      ctx.beginPath();
      ctx.moveTo(pInset, pInset + pArm);
      ctx.lineTo(pInset, pInset);
      ctx.lineTo(pInset + pArm, pInset);
      ctx.moveTo(width - pInset - pArm, pInset);
      ctx.lineTo(width - pInset, pInset);
      ctx.lineTo(width - pInset, pInset + pArm);
      ctx.moveTo(pInset, height - pInset - pArm);
      ctx.lineTo(pInset, height - pInset);
      ctx.lineTo(pInset + pArm, height - pInset);
      ctx.moveTo(width - pInset - pArm, height - pInset);
      ctx.lineTo(width - pInset, height - pInset);
      ctx.lineTo(width - pInset, height - pInset - pArm);
      ctx.stroke();
      ctx.globalCompositeOperation = "source-over";
    }

    // Crisp cinema film-gate registration corners (zero blur, zero gradient allocation, polarity-safe)
    if (width >= 480 && height >= 300) {
      ctx.globalCompositeOperation = "source-over";
      const gatePad = 14;
      const gateArm = 12;
      ctx.strokeStyle = hexToRgba(
        lightSafe ? palette.ink : palette.muted,
        (lightSafe ? 0.18 : 0.22) * fxStrength
      );
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      // Top-left gate corner
      ctx.moveTo(gatePad, gatePad + gateArm);
      ctx.lineTo(gatePad, gatePad);
      ctx.lineTo(gatePad + gateArm, gatePad);
      // Top-right gate corner
      ctx.moveTo(width - gatePad - gateArm, gatePad);
      ctx.lineTo(width - gatePad, gatePad);
      ctx.lineTo(width - gatePad, gatePad + gateArm);
      // Bottom-left gate corner
      ctx.moveTo(gatePad, height - gatePad - gateArm);
      ctx.lineTo(gatePad, height - gatePad);
      ctx.lineTo(gatePad + gateArm, height - gatePad);
      // Bottom-right gate corner
      ctx.moveTo(width - gatePad - gateArm, height - gatePad);
      ctx.lineTo(width - gatePad, height - gatePad);
      ctx.lineTo(width - gatePad, height - gatePad - gateArm);
      // Inner micro-registration ticks (zero blur, zero allocation)
      const innerPad = gatePad + 4;
      const innerArm = 5;
      ctx.moveTo(innerPad, innerPad + innerArm);
      ctx.lineTo(innerPad, innerPad);
      ctx.lineTo(innerPad + innerArm, innerPad);
      ctx.moveTo(innerPad, height - innerPad - innerArm);
      ctx.lineTo(innerPad, height - innerPad);
      ctx.lineTo(innerPad + innerArm, height - innerPad);
      ctx.moveTo(width - innerPad - innerArm, height - innerPad);
      ctx.lineTo(width - innerPad, height - innerPad);
      ctx.lineTo(width - innerPad, height - innerPad - innerArm);
      // Cinema optical registration midpoint fiducial hairlines (left, right, bottom — clear of top UI)
      const midY = height * 0.5;
      const midX = width * 0.5;
      ctx.moveTo(gatePad, midY - 7);
      ctx.lineTo(gatePad, midY + 7);
      ctx.moveTo(gatePad, midY);
      ctx.lineTo(gatePad + 6, midY);
      ctx.moveTo(width - gatePad, midY - 7);
      ctx.lineTo(width - gatePad, midY + 7);
      ctx.moveTo(width - gatePad, midY);
      ctx.lineTo(width - gatePad - 6, midY);
      ctx.moveTo(midX - 8, height - gatePad);
      ctx.lineTo(midX + 8, height - gatePad);
      ctx.moveTo(midX, height - gatePad);
      ctx.lineTo(midX, height - gatePad - 5);
      ctx.stroke();
    }

    const finishKeyPrefix = `${Math.round(width)}x${Math.round(height)}:${style.id}:${Math.round(fxStrength * 20)}`;

    switch (frameKind) {
      case "laterano-liturgical": {
        // LTR-06: Light-safe warm golden sunbeam multiply/normal wash + paper patina (cached per viewport/style)
        ctx.globalCompositeOperation = lightSafe ? "multiply" : "source-over";
        const beamGrad = getCachedFinishGrad(buffers, `${finishKeyPrefix}:ltr-beam`, () => {
          const g = ctx.createLinearGradient(0, 0, width * 0.72, height * 0.85);
          g.addColorStop(0, hexToRgba("#D49B2A", 0.09 * fxStrength));
          g.addColorStop(0.55, hexToRgba("#E9D7AD", 0.05 * fxStrength));
          g.addColorStop(1, hexToRgba("#F4EFE4", 0));
          return g;
        });
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(width * 0.14, 0);
        ctx.lineTo(width * 0.48, 0);
        ctx.lineTo(width * 0.9, height);
        ctx.lineTo(width * 0.44, height);
        ctx.closePath();
        ctx.fill();

        const patina = getCachedFinishGrad(buffers, `${finishKeyPrefix}:ltr-patina`, () => {
          const g = ctx.createRadialGradient(
            width * 0.5,
            height * 0.5,
            outerR * 0.52,
            width * 0.5,
            height * 0.5,
            outerR
          );
          g.addColorStop(0, "rgba(244, 239, 228, 0)");
          g.addColorStop(1, hexToRgba("#9E8258", 0.11 * fxStrength));
          return g;
        });
        ctx.fillStyle = patina;
        ctx.fillRect(0, 0, width, height);

        ctx.globalCompositeOperation = "source-over";
        const sunHalo = getCachedFinishGrad(buffers, `${finishKeyPrefix}:ltr-halo`, () => {
          const g = ctx.createRadialGradient(
            width * 0.5,
            height * 0.14,
            0,
            width * 0.5,
            height * 0.14,
            outerR * 0.75
          );
          g.addColorStop(0, hexToRgba("#F2C96B", 0.08 * fxStrength));
          g.addColorStop(1, hexToRgba("#F2C96B", 0));
          return g;
        });
        ctx.fillStyle = sunHalo;
        ctx.fillRect(0, 0, width, height);
        break;
      }

      case "kjerag-glacier": {
        // KJR-08: Light-safe crisp alpine woodcut paper edge patina (cached!)
        ctx.globalCompositeOperation = lightSafe ? "multiply" : "source-over";
        const icePatina = getCachedFinishGrad(buffers, `${finishKeyPrefix}:kjr-patina`, () => {
          const g = ctx.createRadialGradient(
            width * 0.5,
            height * 0.5,
            outerR * 0.5,
            width * 0.5,
            height * 0.5,
            outerR
          );
          g.addColorStop(0, "rgba(220, 229, 238, 0)");
          g.addColorStop(0.8, hexToRgba("#6B89A6", 0.07 * fxStrength));
          g.addColorStop(1, hexToRgba("#435A72", 0.14 * fxStrength));
          return g;
        });
        ctx.fillStyle = icePatina;
        ctx.fillRect(0, 0, width, height);
        break;
      }

      case "siracusa-noir": {
        // SRC-04: Crimson shadow halation vignette (cached!)
        ctx.globalCompositeOperation = "source-over";
        const halation = getCachedFinishGrad(buffers, `${finishKeyPrefix}:src-hal`, () => {
          const g = ctx.createRadialGradient(
            width * 0.5,
            height * 0.5,
            outerR * 0.38,
            width * 0.5,
            height * 0.5,
            outerR * 0.98
          );
          g.addColorStop(0, hexToRgba(palette.accent, 0));
          g.addColorStop(0.76, hexToRgba(palette.accent, 0.065 * fxStrength));
          g.addColorStop(1, hexToRgba("#1A0406", 0.24 * fxStrength));
          return g;
        });
        ctx.fillStyle = halation;
        ctx.fillRect(0, 0, width, height);
        break;
      }

      case "victoria-brass": {
        // VIC-09: Warm amber/burgundy opera footlight vignette (cached!)
        ctx.globalCompositeOperation = "source-over";
        const footlight = getCachedFinishGrad(buffers, `${finishKeyPrefix}:vic-foot`, () => {
          const g = ctx.createRadialGradient(
            width * 0.5,
            height * 0.88,
            outerR * 0.18,
            width * 0.5,
            height * 0.5,
            outerR
          );
          g.addColorStop(0, hexToRgba(palette.accent, 0.07 * fxStrength));
          g.addColorStop(0.6, hexToRgba(palette.accent2, 0.045 * fxStrength));
          g.addColorStop(1, hexToRgba("#0B0305", 0.22 * fxStrength));
          return g;
        });
        ctx.fillStyle = footlight;
        ctx.fillRect(0, 0, width, height);
        break;
      }

      case "yan-cartography": {
        // YAN-05: Zero RGB chromatic split soft ink vignette + delicate celadon center breath (cached!)
        ctx.globalCompositeOperation = "source-over";
        const inkBreath = getCachedFinishGrad(buffers, `${finishKeyPrefix}:yan-ink`, () => {
          const g = ctx.createRadialGradient(
            width * 0.5,
            height * 0.48,
            0,
            width * 0.5,
            height * 0.48,
            outerR * 0.7
          );
          g.addColorStop(0, hexToRgba(palette.accent2, 0.035 * fxStrength));
          g.addColorStop(1, hexToRgba("#0A0F0D", 0));
          return g;
        });
        ctx.fillStyle = inkBreath;
        ctx.fillRect(0, 0, width, height);
        break;
      }

      case "sami-aurora": {
        // SAM-10: Boreal emerald-to-violet atmospheric veil (cached!)
        ctx.globalCompositeOperation = !lightSafe ? "screen" : "source-over";
        const auroraVeil = getCachedFinishGrad(buffers, `${finishKeyPrefix}:sam-veil`, () => {
          const g = ctx.createLinearGradient(0, 0, width, height * 0.55);
          g.addColorStop(0, hexToRgba(palette.accent, 0.055 * fxStrength));
          g.addColorStop(0.6, hexToRgba(palette.accent2, 0.045 * fxStrength));
          g.addColorStop(1, hexToRgba(palette.bg, 0));
          return g;
        });
        ctx.fillStyle = auroraVeil;
        ctx.fillRect(0, 0, width, height * 0.65);
        break;
      }

      case "aegir-abyssal": {
        // AEG-07: Cool cyan underwater edge refraction (cached!)
        ctx.globalCompositeOperation = !lightSafe ? "screen" : "source-over";
        const edgeGrad = getCachedFinishGrad(buffers, `${finishKeyPrefix}:aeg-edge`, () => {
          const g = ctx.createRadialGradient(
            width * 0.5,
            height * 0.5,
            outerR * 0.48,
            width * 0.5,
            height * 0.5,
            outerR
          );
          g.addColorStop(0, hexToRgba(palette.accent, 0));
          g.addColorStop(0.8, hexToRgba(palette.accent, 0.055 * fxStrength));
          g.addColorStop(1, hexToRgba("#0B3F4C", 0.12 * fxStrength));
          return g;
        });
        ctx.fillStyle = edgeGrad;
        ctx.fillRect(0, 0, width, height);
        break;
      }

      case "babel-folio": {
        // BBL-03: Light-safe organic warm archival paper edge patina (cached!)
        ctx.globalCompositeOperation = "multiply";
        const edgeGrad = getCachedFinishGrad(buffers, `${finishKeyPrefix}:bbl-edge`, () => {
          const g = ctx.createRadialGradient(
            width * 0.5,
            height * 0.5,
            outerR * 0.48,
            width * 0.5,
            height * 0.5,
            outerR
          );
          g.addColorStop(0, "rgba(232, 228, 218, 0)");
          g.addColorStop(0.75, hexToRgba("#A68E70", 0.07 * fxStrength));
          g.addColorStop(1, hexToRgba("#7E684B", 0.16 * fxStrength));
          return g;
        });
        ctx.fillStyle = edgeGrad;
        ctx.fillRect(0, 0, width, height);
        break;
      }

      case "apollo-orbital": {
        // RL-02: Subtle atmospheric orbital limb glow along upper horizon (cached!)
        if (!lightSafe) {
          ctx.globalCompositeOperation = "source-over";
          const limb = getCachedFinishGrad(buffers, `${finishKeyPrefix}:rl-limb`, () => {
            const g = ctx.createLinearGradient(0, 0, 0, height * 0.28);
            g.addColorStop(0, hexToRgba(palette.accent, 0.06 * fxStrength));
            g.addColorStop(1, hexToRgba(palette.accent, 0));
            return g;
          });
          ctx.fillStyle = limb;
          ctx.fillRect(0, 0, width, height * 0.28);
        }
        break;
      }

      case "kazimierz-arena":
      case "prts-tactical":
      case "endfield-industrial":
      default: {
        // V23 Batched CRT scanlines in ONE single path fill instead of 270–400 separate fillRect calls!
        if (!lightSafe && profile.scanlines && fx >= 0.4) {
          ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = "rgba(255, 255, 255, 0.015)";
          ctx.beginPath();
          for (let y = 0; y < height; y += 4) {
            ctx.rect(0, y, width, 1);
          }
          ctx.fill();
        }
        break;
      }
    }
    ctx.restore();
  }
}

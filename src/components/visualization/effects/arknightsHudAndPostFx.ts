/**
 * Arknights / Hypergryph Dark/Light-Safe Optical Post-FX, Look-Dev Material Overlay,
 * Dynamic 2.39:1 Anamorphic Cinema Letterbox, Act Slate & Dual-Persona Safe-Area HUD.
 *
 * Key Guarantees:
 * - Polarity Fuse: Whenever `forceLightSafe || palette.isLight`, NEVER uses `"screen"` or `"lighter"`!
 * - Material Look Dev: Pre-baked 256×256 zero-GC film grain & cotton paper fiber overlays.
 * - Dynamic 2.39:1 Letterbox: Automatically computes safe top/bottom insets so corner brackets,
 *   telemetry, Act Slate, and trajectory minimap NEVER collide with letterbox bars or floating UI.
 * - Dual HUD Persona: Tactical viewfinder for PRTS / RL / EF; Editorial monograph/scroll for BBL / SRC / YAN.
 */

import type { ArkAudioFrame } from "./arknightsAudio";
import type { ArkCameraState } from "./arknightsCamera";
import {
  drawChamferRect,
  drawCornerBrackets,
  drawOriginiumRhombus,
  drawRegistrationCross,
  fillCottonPaperTexture,
  fillFilmGrainOverlay,
} from "./arknightsGraphics";
import type { ArkWorldPlan } from "./arknightsPlanner";
import {
  type ArkArtStyleSpec,
  type ArkPalette,
  buildArkFont,
  clamp,
  hexToRgba,
  resolveArkArtStyle,
} from "./arknightsTheme";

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
 * Compute exact 2.39:1 cinema letterbox bar height in CSS pixels for `(width, height, amount)`.
 * Capped safely at 14% of viewport height so compact/portrait viewports stay spacious.
 */
export function computeLetterboxBarHeight(
  width: number,
  height: number,
  letterboxAmount: number
): number {
  const amt = clamp(Number.isFinite(letterboxAmount) ? letterboxAmount : 0, 0, 1);
  if (amt <= 0.01 || width <= 0 || height <= 0) return 0;
  const targetAnamorphicH = width / 2.39;
  const naturalBar = Math.max(height * 0.045, (height - targetAnamorphicH) * 0.5);
  return Math.round(Math.min(height * 0.14, naturalBar) * amt);
}

/**
 * Dual-mode Dark/Light-safe shutter motion blur + real directional chromatic / print-plate shift
 * + procedural film grain / cotton paper look-dev + tactical vignette.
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
  const lightSafe = Boolean(options?.forceLightSafe || palette.isLight);
  const speed = reducedMotion ? 0 : camera.speedNorm;
  const energyBoost = reducedMotion ? 0 : audio.beatPulse * 0.25 + audio.snarePulse * 0.18;
  const activeMotion = clamp((speed + energyBoost * 0.4) * fx, 0, 1.2);

  // 1. Half-resolution directional shutter ghosting + dark/light-safe chromatic/print-plate shift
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
          ctx.globalAlpha = clamp(activeMotion * 0.12, 0.02, 0.14);
          ctx.drawImage(scratch, -dx * 0.55, -dy * 0.55, width, height);

          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = clamp(activeMotion * 0.09, 0.02, 0.12);
          ctx.drawImage(scratch, dx * 0.35, dy * 0.35, width, height);
        } else {
          // Dark-only themes: directional shutter ghosts + true half-res chromatic plate shift
          ctx.globalCompositeOperation = "screen";
          ctx.globalAlpha = clamp(activeMotion * 0.16, 0.03, 0.2);
          ctx.drawImage(scratch, -dx, -dy, width, height);
          ctx.globalAlpha = clamp(activeMotion * 0.09, 0.02, 0.12);
          ctx.drawImage(scratch, -dx * 0.45, -dy * 0.45, width, height);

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
              const chromaShift = clamp(shiftPx * 0.42, 1.5, 8);
              const chromaAlpha = clamp(activeMotion * 0.14, 0.03, 0.16);

              cctx.setTransform(1, 0, 0, 1, 0, 0);
              cctx.globalCompositeOperation = "source-over";
              cctx.clearRect(0, 0, scratchW, scratchH);
              cctx.drawImage(scratch, 0, 0);
              cctx.globalCompositeOperation = "multiply";
              cctx.fillStyle = palette.accent2;
              cctx.fillRect(0, 0, scratchW, scratchH);
              ctx.globalAlpha = chromaAlpha;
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
              cctx.fillStyle = palette.danger;
              cctx.fillRect(0, 0, scratchW, scratchH);
              ctx.globalAlpha = chromaAlpha * 0.9;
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

  // 2. W3 Optical Negative Inversion Flash-Cut (strictly <= 33ms, dark/light-safe source-over/difference)
  if (options?.w3FlashAlpha && options.w3FlashAlpha > 0.02 && !reducedMotion) {
    ctx.save();
    ctx.globalCompositeOperation = lightSafe ? "source-over" : "difference";
    ctx.globalAlpha = clamp(options.w3FlashAlpha * (lightSafe ? 0.24 : 0.72), 0, 0.75);
    ctx.fillStyle = lightSafe ? palette.accent : "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 3. Look-Dev Procedural Material Overlay (Pre-Baked 256×256 Film Grain / Cotton Paper Fibers)
  const grainIntensity = clamp(options?.grainTexture ?? 0.85, 0, 1.5);
  if (grainIntensity > 0.04) {
    const style = options?.style ?? resolveArkArtStyle(palette.id);
    const stepIdx = reducedMotion ? 0 : (options?.stepIdx ?? 0);
    if (style.material === "cotton-paper" || style.material === "xuan-topo") {
      fillCottonPaperTexture(ctx, width, height, (style.isLight ? 0.22 : 0.14) * grainIntensity);
    }
    fillFilmGrainOverlay(ctx, width, height, lightSafe, style.grainAlpha * grainIntensity, stepIdx);
  }

  // 4. Crisp dark/light-safe architectural vignette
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
    const vigColor = lightSafe ? "#2A241B" : "#000000";
    const vigAlpha = (lightSafe ? 0.16 : 0.44) * clamp(fx, 0, 1.2);
    grad.addColorStop(0, hexToRgba(vigColor, 0));
    grad.addColorStop(1, hexToRgba(vigColor, vigAlpha));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    if (!lightSafe && fx >= 0.4) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.016)";
      for (let y = 0; y < height; y += 4) {
        ctx.fillRect(0, y, width, 1);
      }
    }
    ctx.restore();
  }
}

/**
 * Draw 2.39:1 anamorphic cinema letterbox bars with subtle hairline border trim.
 * Returns the rendered bar height in CSS pixels.
 */
export function drawCinemaLetterbox(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: ArkPalette,
  letterboxAmount: number
): number {
  const barH = computeLetterboxBarHeight(width, height, letterboxAmount);
  if (barH <= 0) return 0;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.fillStyle = palette.isLight ? "#181715" : "#060709";
  ctx.fillRect(0, 0, width, barH);
  ctx.fillRect(0, height - barH, width, barH);

  // Subtle 1px cinema gate inner trim
  ctx.fillStyle = hexToRgba(palette.accent, palette.isLight ? 0.42 : 0.28);
  ctx.fillRect(0, barH, width, 1);
  ctx.fillRect(0, height - barH - 1, width, 1);
  ctx.restore();

  return barH;
}

// ---------------------------------------------------------------------------
// Screen-Space Safe-Area Dual-Persona HUD + Act Slate + Trajectory Minimap
// ---------------------------------------------------------------------------

export interface ArkActSlateInfo {
  actNumber: number;
  totalActs: number;
  style: ArkArtStyleSpec;
  alpha: number;
}

export interface ArkHudOptions {
  style?: ArkArtStyleSpec;
  letterbox?: number;
  actSlate?: ArkActSlateInfo | null;
}

function formatSmpteTimecode(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe - Math.floor(safe)) * 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}:${String(frames).padStart(2, "0")}`;
}

export function drawPrtsViewfinderHud(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: ArkPalette,
  plan: ArkWorldPlan,
  camera: ArkCameraState,
  audio: ArkAudioFrame,
  musicTime: number,
  hudDetail: number,
  isPlaying: boolean,
  options?: ArkHudOptions
): void {
  const detail = clamp(hudDetail, 0, 1.5);
  const style = options?.style ?? resolveArkArtStyle(palette.id);
  const barH = computeLetterboxBarHeight(width, height, options?.letterbox ?? 0);

  if (detail <= 0.04 || width < 320 || height < 240) return;

  const compact = width < 760 || height < 480;
  const marginX = compact ? 16 : 28;
  // Clear BOTH the VisualizationView floating top pill AND the top cinema letterbox bar
  const topInset = Math.max(compact ? 64 : 84, barH + (compact ? 10 : 16));
  const bottomInset = Math.max(compact ? 20 : 28, barH + (compact ? 10 : 16));
  const safeH = Math.max(80, height - topInset - bottomInset);
  const isEditorial = style.hudMode === "editorial";

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = clamp(detail, 0.15, 1);

  // 1. Frame markers: Tactical Corner Brackets vs Editorial Monograph Trim Marks
  if (isEditorial) {
    ctx.strokeStyle = hexToRgba(palette.ink, 0.28);
    ctx.lineWidth = 1;
    ctx.beginPath();
    // Horizontal delicate top/bottom folio hairlines
    ctx.moveTo(marginX, topInset);
    ctx.lineTo(marginX + (compact ? 42 : 76), topInset);
    ctx.moveTo(width - marginX - (compact ? 42 : 76), topInset);
    ctx.lineTo(width - marginX, topInset);
    ctx.moveTo(marginX, height - bottomInset);
    ctx.lineTo(marginX + (compact ? 42 : 76), height - bottomInset);
    ctx.moveTo(width - marginX - (compact ? 42 : 76), height - bottomInset);
    ctx.lineTo(width - marginX, height - bottomInset);
    ctx.stroke();
  } else {
    drawCornerBrackets(
      ctx,
      marginX,
      topInset,
      width - marginX * 2,
      safeH,
      compact ? 14 : 22,
      hexToRgba(palette.ink, 0.45),
      1.25
    );
    if (!compact && detail >= 0.6) {
      drawRegistrationCross(
        ctx,
        width * 0.5,
        height * 0.5,
        16,
        8,
        hexToRgba(palette.muted, 0.2),
        1
      );
    }
  }

  // 2. Top-Left: Style / Rig Telemetry Block
  const tlX = marginX + 14;
  const tlY = topInset + 10;

  ctx.fillStyle = palette.accent;
  ctx.fillRect(tlX, tlY, isEditorial ? 3 : 6, compact ? 26 : isEditorial ? 32 : 42);

  ctx.fillStyle = palette.ink;
  ctx.font = buildArkFont("MONO_DATA", compact ? 10 : 12, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`${style.code} // ${style.tag}`, tlX + 12, tlY);

  const deg = ((camera.rotation * 180) / Math.PI).toFixed(1);
  const vel = Math.round(Math.hypot(camera.vx, camera.vy));
  ctx.fillStyle = palette.muted;
  ctx.font = buildArkFont("MONO_DATA", compact ? 9 : 11, 500);
  if (isEditorial) {
    ctx.fillText(
      `FOLIO ${String(Math.max(1, camera.activeNodeIndex + 1)).padStart(2, "0")}  ·  MAG x${camera.zoom.toFixed(2)}  ·  ${isPlaying ? "PLAYING" : "HOLD"}`,
      tlX + 12,
      tlY + (compact ? 14 : 18)
    );
  } else {
    ctx.fillText(
      `CAM (${camera.x >= 0 ? "+" : ""}${Math.round(camera.x)}, ${camera.y >= 0 ? "+" : ""}${Math.round(camera.y)})  MAG x${camera.zoom.toFixed(2)}  ROT ${deg}°`,
      tlX + 12,
      tlY + (compact ? 15 : 18)
    );
    if (!compact) {
      ctx.fillText(
        `RIG ${camera.activeTransition}  VEL ${String(vel).padStart(4, "0")}u/s  STATUS ${isPlaying ? "LIVE" : "HOLD"}`,
        tlX + 12,
        tlY + 34
      );
    }
  }

  // 3. Top-Right: SMPTE Timecode + Section Badge + Micro Spectrum
  const trX = width - marginX - 14;
  const trY = topInset + 10;
  const activeNode = camera.activeNodeIndex >= 0 ? plan.nodes[camera.activeNodeIndex] : undefined;
  const sectionLabel = (activeNode?.section ?? "STANDBY").toUpperCase();

  ctx.fillStyle = palette.ink;
  ctx.font = buildArkFont("MONO_DATA", compact ? 11 : 14, 700);
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText(
    `${formatSmpteTimecode(musicTime)} / ${formatSmpteTimecode(plan.duration)}`,
    trX,
    trY
  );

  ctx.fillStyle = palette.accent;
  ctx.font = buildArkFont("MONO_DATA", compact ? 9 : 11, 700);
  ctx.fillText(
    `[${sectionLabel}]  ${activeNode?.prototype ?? style.codePrefix}`,
    trX,
    trY + (compact ? 15 : 19)
  );

  if (!compact && detail >= 0.5 && !isEditorial) {
    const specW = 144;
    const specH = 16;
    const specX = trX - specW;
    const specY = trY + 36;
    const barSlot = specW / 16;
    for (let i = 0; i < 16; i += 1) {
      const v = audio.bars32[i * 2] ?? 0.08;
      const bh = Math.max(2, v * specH);
      ctx.fillStyle = i >= 12 ? palette.danger : i >= 8 ? palette.accent : palette.accent2;
      ctx.fillRect(specX + i * barSlot, specY + specH - bh, Math.max(2, barSlot - 2), bh);
    }
  }

  // 4. Bottom-Left: Song Archive Dossier Stamp (strictly inside letterbox safe zone)
  const blX = marginX + 14;
  const blY = height - bottomInset - (compact ? 28 : 36);
  ctx.fillStyle = hexToRgba(palette.ink, 0.86);
  ctx.font = buildArkFont("CJK_SANS", compact ? 11 : 13, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const songLabel = `${plan.title || "TERRA INFINITE CANVAS"}${plan.artist ? `  //  ${plan.artist}` : ""}`;
  ctx.fillText(songLabel, blX, blY, Math.max(160, width * 0.42));

  ctx.fillStyle = palette.muted;
  ctx.font = buildArkFont("MONO_DATA", 10, 500);
  const modeTag = plan.instrumental ? "OFFICIAL MV POETIC SCRIPT" : "KINETIC LYRIC CANVAS";
  ctx.fillText(
    `NODES ${String(Math.max(0, camera.activeNodeIndex + 1)).padStart(2, "0")}/${String(plan.nodes.length).padStart(2, "0")}  ·  ${modeTag}`,
    blX,
    blY + 17
  );

  // 5. Real-Time Trajectory Minimap (bottom-right on >=1150px, upper-right dock on <1150px, safe inside letterbox)
  if (detail >= 0.45 && plan.nodes.length > 0) {
    const narrowDock = width < 1150;
    const mapW = narrowDock ? (compact ? 124 : 156) : width < 1360 ? 172 : 204;
    const mapH = narrowDock ? (compact ? 72 : 88) : width < 1360 ? 96 : 114;
    const mapX = width - marginX - mapW - 10;
    const narrowTopMapY = trY + (compact ? 36 : !isEditorial && detail >= 0.5 ? 60 : 40);
    const maxMapY = height - bottomInset - mapH - 8;
    const mapY =
      narrowDock && narrowTopMapY + mapH <= height - bottomInset - 36
        ? narrowTopMapY
        : Math.max(topInset + 8, maxMapY);

    drawChamferRect(ctx, mapX, mapY, mapW, mapH, {
      chamfers: isEditorial ? [0, 0, 0, 0] : [12, 0, 12, 0],
      fill: hexToRgba(palette.surface, palette.isLight ? 0.84 : 0.76),
      stroke: hexToRgba(palette.ink, isEditorial ? 0.25 : 0.35),
      lineWidth: 1.1,
      accentTab: isEditorial ? undefined : palette.accent,
    });

    ctx.fillStyle = palette.muted;
    ctx.font = buildArkFont("MONO_DATA", 9, 700);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("MAP // TRAJECTORY", mapX + 12, mapY + 6);

    const pad = 14;
    const innerX = mapX + pad;
    const innerY = mapY + 19;
    const innerW = mapW - pad * 2;
    const innerH = mapH - 26;

    const scale = Math.min(
      innerW / Math.max(1, plan.bounds.width),
      innerH / Math.max(1, plan.bounds.height)
    );
    const toMapX = (wx: number) => innerX + innerW * 0.5 + (wx - plan.bounds.centerX) * scale;
    const toMapY = (wy: number) => innerY + innerH * 0.5 + (wy - plan.bounds.centerY) * scale;

    ctx.strokeStyle = hexToRgba(palette.muted, 0.45);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const edge of plan.edges) {
      if (edge.points.length < 2) continue;
      ctx.moveTo(toMapX(edge.points[0]![0]), toMapY(edge.points[0]![1]));
      for (let i = 1; i < edge.points.length; i += 1) {
        ctx.lineTo(toMapX(edge.points[i]![0]), toMapY(edge.points[i]![1]));
      }
    }
    ctx.stroke();

    for (const node of plan.nodes) {
      const mx = toMapX(node.x);
      const my = toMapY(node.y);
      if (node.index === camera.activeNodeIndex) {
        drawOriginiumRhombus(ctx, mx, my, 4.5, {
          fill: palette.accent,
          stroke: palette.ink,
          lineWidth: 1,
        });
      } else if (node.index < camera.activeNodeIndex) {
        ctx.fillStyle = hexToRgba(palette.ink, 0.72);
        ctx.fillRect(mx - 2, my - 2, 4, 4);
      } else {
        ctx.strokeStyle = hexToRgba(palette.muted, 0.58);
        ctx.lineWidth = 1;
        ctx.strokeRect(mx - 1.8, my - 1.8, 3.6, 3.6);
      }
    }

    const worldBaseScale = Math.min(width / 1920, height / 1080);
    const viewWorldW = width / Math.max(0.05, worldBaseScale * camera.zoom);
    const viewWorldH = height / Math.max(0.05, worldBaseScale * camera.zoom);
    const fw = clamp(viewWorldW * scale, 10, innerW * 1.1);
    const fh = clamp(viewWorldH * scale, 6, innerH * 1.1);

    ctx.save();
    ctx.beginPath();
    ctx.rect(mapX + 2, mapY + 18, mapW - 4, mapH - 20);
    ctx.clip();
    ctx.translate(toMapX(camera.x), toMapY(camera.y));
    ctx.rotate(camera.rotation);
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-fw * 0.5, -fh * 0.5, fw, fh);
    ctx.fillStyle = hexToRgba(palette.accent, 0.14);
    ctx.fillRect(-fw * 0.5, -fh * 0.5, fw, fh);
    ctx.restore();
  }

  // 6. Post-cut 1.6s Act Slate Chapter Plate (strictly inside letterbox safe area)
  const slate = options?.actSlate;
  if (slate && slate.alpha > 0.02 && !compact) {
    ctx.save();
    ctx.globalAlpha = clamp(slate.alpha, 0, 1);
    const slateW = Math.min(420, width * 0.44);
    const slateH = 50;
    const slideOffset = (1 - slate.alpha) * 18;
    const sx = (width - slateW) * 0.5;
    const sy = topInset + 10 - slideOffset;

    drawChamferRect(ctx, sx, sy, slateW, slateH, {
      chamfers: [14, 0, 14, 0],
      fill: hexToRgba(slate.style.surface, 0.9),
      stroke: slate.style.accent,
      lineWidth: 1.4,
      accentTab: slate.style.accent,
    });
    ctx.fillStyle = slate.style.accent;
    ctx.font = buildArkFont("MONO_DATA", 10, 700);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(
      `ACT ${String(slate.actNumber).padStart(2, "0")}/${String(slate.totalActs).padStart(2, "0")} // ${slate.style.code}`,
      sx + 20,
      sy + 9
    );
    ctx.fillStyle = slate.style.ink;
    ctx.font = buildArkFont("LATIN_COND", 18, 800, slate.style.fontItalicHero);
    ctx.fillText(
      `${slate.style.actTitle} · ${slate.style.actSubtitle}`,
      sx + 20,
      sy + 24,
      slateW - 36
    );
    ctx.restore();
  }

  ctx.restore();
}

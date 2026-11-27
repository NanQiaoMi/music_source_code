/**
 * Arknights / Hypergryph Dark/Light-Safe Optical Post-FX & Screen-Space PRTS Viewfinder HUD.
 *
 * Key Guarantees:
 * - Dark themes (`!palette.isLight`): subtle `screen` directional shutter ghosts & RGB split.
 * - Light theme (`palette.isLight`, Babel `#E8E4DA`): `source-over` / `multiply` print-plate
 *   misregistration & directional ink-ghosting — NEVER overexposes to pure white!
 * - Screen-space PRTS Viewfinder HUD stays crisp above all world rotations/zooms and includes
 *   a Real-Time Infinite Canvas Trajectory Minimap showing the entire poster, visited/active/future
 *   nodes, welded traces, and live rotated camera frustum.
 */

import type { ArkAudioFrame } from "./arknightsAudio";
import type { ArkCameraState } from "./arknightsCamera";
import {
  drawChamferRect,
  drawCornerBrackets,
  drawOriginiumRhombus,
  drawRegistrationCross,
} from "./arknightsGraphics";
import type { ArkWorldPlan } from "./arknightsPlanner";
import { type ArkPalette, buildArkFont, clamp, hexToRgba } from "./arknightsTheme";

export interface ArkPostFxBuffers {
  scratch: HTMLCanvasElement | null;
  chroma: HTMLCanvasElement | null;
}

export function createArkPostFxBuffers(): ArkPostFxBuffers {
  return { scratch: null, chroma: null };
}

/**
 * Dual-mode Dark/Light-safe shutter motion blur + real directional chromatic / print-plate shift
 * + tactical vignette. Preserves the caller's exact DPR canvas transform without overwriting it.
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
  buffers: ArkPostFxBuffers
): void {
  const fx = clamp(motionFxIntensity, 0, 1.5);
  const speed = reducedMotion ? 0 : camera.speedNorm;
  const energyBoost = reducedMotion ? 0 : audio.beatPulse * 0.25;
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
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.clearRect(0, 0, scratchW, scratchH);
      sctx.drawImage(ctx.canvas, 0, 0, scratchW, scratchH);

      const shiftPx = clamp(activeMotion * 16, 1.5, 22);
      const dx = camera.dirX * shiftPx;
      const dy = camera.dirY * shiftPx;

      ctx.save();

      if (palette.isLight) {
        // Babel paper-white safe mode: NEVER use "screen" or "lighter"!
        // Use gentle multiply + source-over directional ink trail & risograph plate misregistration.
        ctx.globalCompositeOperation = "multiply";
        ctx.globalAlpha = clamp(activeMotion * 0.13, 0.02, 0.15);
        ctx.drawImage(scratch, -dx * 0.55, -dy * 0.55, width, height);

        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = clamp(activeMotion * 0.1, 0.02, 0.13);
        ctx.drawImage(scratch, dx * 0.35, dy * 0.35, width, height);
      } else {
        // Dark themes: directional shutter ghosts + true half-res cyan/vermilion chromatic plate shift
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

            // Cool channel plate (accent2)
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

            // Warm channel plate (danger)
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
    }
  }

  // 2. Crisp dark/light-safe architectural vignette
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
    const vigColor = palette.isLight ? "#2A241B" : "#000000";
    const vigAlpha = (palette.isLight ? 0.18 : 0.44) * clamp(fx, 0, 1.2);
    grad.addColorStop(0, hexToRgba(vigColor, 0));
    grad.addColorStop(1, hexToRgba(vigColor, vigAlpha));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle tactical scanlines (dark themes only, ultra-light so typography stays razor-sharp)
    if (!palette.isLight && fx >= 0.4) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.018)";
      for (let y = 0; y < height; y += 4) {
        ctx.fillRect(0, y, width, 1);
      }
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Screen-Space Fixed PRTS Viewfinder HUD + Real-Time Trajectory Minimap
// ---------------------------------------------------------------------------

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
  isPlaying: boolean
): void {
  const detail = clamp(hudDetail, 0, 1.5);
  if (detail <= 0.04 || width < 320 || height < 240) return;

  const compact = width < 760 || height < 480;
  const marginX = compact ? 16 : 28;
  const topInset = compact ? 64 : 84; // clears VisualizationView floating top pill bar
  const bottomInset = compact ? 20 : 28;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = clamp(detail, 0.15, 1);

  // 1. Four-corner PRTS viewfinder brackets
  drawCornerBrackets(
    ctx,
    marginX,
    topInset,
    width - marginX * 2,
    height - topInset - bottomInset,
    compact ? 14 : 22,
    hexToRgba(palette.ink, 0.45),
    1.25
  );

  // Subtle center crosshair ticks (ultra-low opacity so lyrics stay unobstructed)
  if (!compact && detail >= 0.6) {
    drawRegistrationCross(ctx, width * 0.5, height * 0.5, 16, 8, hexToRgba(palette.muted, 0.2), 1);
  }

  // 2. Top-Left: PRTS Camera Rig Telemetry Block
  const tlX = marginX + 14;
  const tlY = topInset + 12;

  ctx.fillStyle = palette.accent;
  ctx.fillRect(tlX, tlY, 6, compact ? 30 : 42);

  ctx.fillStyle = palette.ink;
  ctx.font = buildArkFont("MONO_DATA", compact ? 10 : 12, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`${palette.code} // ${palette.tag}`, tlX + 14, tlY);

  const deg = ((camera.rotation * 180) / Math.PI).toFixed(1);
  const vel = Math.round(Math.hypot(camera.vx, camera.vy));
  ctx.fillStyle = palette.muted;
  ctx.font = buildArkFont("MONO_DATA", compact ? 9 : 11, 500);
  ctx.fillText(
    `CAM (${camera.x >= 0 ? "+" : ""}${Math.round(camera.x)}, ${camera.y >= 0 ? "+" : ""}${Math.round(camera.y)})  MAG x${camera.zoom.toFixed(2)}  ROT ${deg}°`,
    tlX + 14,
    tlY + (compact ? 15 : 18)
  );
  if (!compact) {
    ctx.fillText(
      `RIG ${camera.activeTransition}  VEL ${String(vel).padStart(4, "0")}u/s  STATUS ${isPlaying ? "LIVE" : "HOLD"}`,
      tlX + 14,
      tlY + 34
    );
  }

  // 3. Top-Right: SMPTE Timecode + Section Badge + 16-bar Micro Spectrum
  const trX = width - marginX - 14;
  const trY = topInset + 12;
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

  // Section pill
  ctx.fillStyle = palette.accent;
  ctx.font = buildArkFont("MONO_DATA", compact ? 9 : 11, 700);
  ctx.fillText(
    `[${sectionLabel}]  ${activeNode?.prototype ?? "PRTS"}`,
    trX,
    trY + (compact ? 15 : 19)
  );

  // 16-bar mini live spectrum
  if (!compact && detail >= 0.5) {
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

  // 4. Bottom-Left: Song Archive Dossier Stamp
  const blX = marginX + 14;
  const blY = height - bottomInset - (compact ? 26 : 36);
  ctx.fillStyle = hexToRgba(palette.ink, 0.85);
  ctx.font = buildArkFont("CJK_SANS", compact ? 11 : 13, 700);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const songLabel = `${plan.title || "TERRA INFINITE CANVAS"}${plan.artist ? `  //  ${plan.artist}` : ""}`;
  ctx.fillText(songLabel, blX, blY, Math.max(160, width * 0.42));

  ctx.fillStyle = palette.muted;
  ctx.font = buildArkFont("MONO_DATA", 10, 500);
  ctx.fillText(
    `NODES ${String(Math.max(0, camera.activeNodeIndex + 1)).padStart(2, "0")}/${String(plan.nodes.length).padStart(2, "0")}  ·  ${plan.instrumental ? "ACOUSTIC SURVEY MODE" : "KINETIC LYRIC CANVAS"}`,
    blX,
    blY + 17
  );

  // 5. Bottom-Right (or Upper-Right dock on <1150px narrow viewports): Real-Time Trajectory Minimap
  if (detail >= 0.45 && plan.nodes.length > 0) {
    const narrowDock = width < 1150;
    const mapW = narrowDock ? (compact ? 124 : 156) : width < 1360 ? 172 : 210;
    const mapH = narrowDock ? (compact ? 76 : 92) : width < 1360 ? 102 : 124;
    const mapX = width - marginX - mapW - 10;
    const narrowTopMapY = trY + (compact ? 38 : detail >= 0.5 ? 62 : 42);
    const mapY =
      narrowDock && narrowTopMapY + mapH <= height - bottomInset - 44
        ? narrowTopMapY
        : height - bottomInset - mapH - 10;

    drawChamferRect(ctx, mapX, mapY, mapW, mapH, {
      chamfers: [12, 0, 12, 0],
      fill: hexToRgba(palette.surface, palette.isLight ? 0.86 : 0.78),
      stroke: hexToRgba(palette.ink, 0.35),
      lineWidth: 1.1,
      accentTab: palette.accent,
    });

    // Map header
    ctx.fillStyle = palette.muted;
    ctx.font = buildArkFont("MONO_DATA", 9, 700);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("MAP // TRAJECTORY", mapX + 14, mapY + 6);

    const pad = 16;
    const innerX = mapX + pad;
    const innerY = mapY + 20;
    const innerW = mapW - pad * 2;
    const innerH = mapH - 28;

    const scale = Math.min(
      innerW / Math.max(1, plan.bounds.width),
      innerH / Math.max(1, plan.bounds.height)
    );
    const toMapX = (wx: number) => innerX + innerW * 0.5 + (wx - plan.bounds.centerX) * scale;
    const toMapY = (wy: number) => innerY + innerH * 0.5 + (wy - plan.bounds.centerY) * scale;

    // Draw welded trace network on minimap
    ctx.strokeStyle = hexToRgba(palette.muted, 0.48);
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

    // Draw visited / active / future node markers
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
        ctx.strokeStyle = hexToRgba(palette.muted, 0.6);
        ctx.lineWidth = 1;
        ctx.strokeRect(mx - 1.8, my - 1.8, 3.6, 3.6);
      }
    }

    // Draw live rotating & scaling camera viewport frustum rectangle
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

  ctx.restore();
}

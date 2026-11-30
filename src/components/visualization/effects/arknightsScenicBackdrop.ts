/**
 * Arknights / Hypergryph V16 — 12-Style Illustrated Full-Bleed Scenic Cinema Backdrops
 * & Ambient Cover-Art Atmospheric Fusion.
 *
 * Replaces sparse monochrome/wireframe voids with true movie-grade layered silhouettes,
 * iconic architectural skylines, volumetric horizon glows, and parallax atmospheric depth:
 *   0. PRTS-01  — Rhodes Island Landship silhouette & orbital comm spires
 *   1. RL-02    — Monumental ringed planet limb, atmospheric terminator & nebula bands
 *   2. BBL-03   — Sunlit Babylonian colonnade arches & drifting archival pages (light-safe)
 *   3. EF-04    — Talos-II Orbital Elevator tether piercing canyon mesas
 *   4. SRC-04   — Rain-lit Siracusan Venetian belltower, baroque domes & warm lamp reflections
 *   5. YAN-05   — Misty 青绿山水 mountain crags, cantilevered pavilion, wild cranes & sun disc
 *   6. LTR-06   — Soaring Alabaster Cathedral interior arches, flying buttresses & rose god-rays (light-safe)
 *   7. AEG-07   — Sunken Aegirian domed megacity, swaying abyssal kelp & translucent jellyfish
 *   8. KJR-08   — Snow-draped Karlan mountain range, cliffside monastery & glacier crown (light-safe)
 *   9. VIC-09   — Londinium Gothic clocktower skyline, glowing great clockface & steam plumes
 *  10. SAM-10   — Nordic snowfield & silhouetted pine ridge beneath shimmering boreal curtains
 *  11. KZM-11   — Grand Kazimierz colosseum arches, floodlight pylons & sweeping arena beams
 *
 * Strictly zero `shadowBlur`, zero `setTransform`, and strictly `source-over` (100% Polarity-Fuse light-safe).
 */

import type { ArkAudioFrame } from "./arknightsAudio";
import type { ArkCameraState } from "./arknightsCamera";
import { drawCoverImageCropped } from "./arknightsCoverPlate";
import {
  drawGothicPointedArchTracery,
  drawGothicRoseTracery,
  drawInkWashCloudRibbon,
} from "./arknightsGraphics";
import { type ArkArtStyleSpec, clamp, hexToRgba } from "./arknightsTheme";

/**
 * Helper: Soft atmospheric vertical gradient fill so architectural/landscape silhouettes
 * blend organically into horizon haze instead of looking like flat opaque black cutouts.
 */
function createAtmosphericMistFill(
  ctx: CanvasRenderingContext2D,
  topY: number,
  bottomY: number,
  tintHex: string,
  topAlpha: number,
  bottomAlpha: number
): string | CanvasGradient {
  if (typeof ctx.createLinearGradient !== "function") {
    return hexToRgba(tintHex, bottomAlpha);
  }
  const grad = ctx.createLinearGradient(0, topY, 0, bottomY);
  grad.addColorStop(0, hexToRgba(tintHex, topAlpha));
  grad.addColorStop(1, hexToRgba(tintHex, bottomAlpha));
  return grad;
}

/**
 * Draw an ultra-soft, style-harmonized ambient cover-art backdrop wash with subtle Ken Burns drift,
 * followed by a color-grading veil so it enriches the background without ever competing with lyrics.
 */
function renderAmbientCoverBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: ArkArtStyleSpec,
  coverPlate: HTMLCanvasElement | null,
  cam: ArkCameraState,
  t60: number
): void {
  if (!coverPlate || coverPlate.width <= 0 || coverPlate.height <= 0) return;
  if (typeof ctx.drawImage !== "function") return;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  // V17 Luminous soft-graded album-art backdrop with gentle Ken Burns drift & palette glaze
  ctx.globalAlpha = style.isLight ? 0.16 : 0.28;
  const focalX = clamp(
    0.5 + Math.sin(t60 * 0.07) * 0.05 + clamp(cam.x * 0.000015, -0.06, 0.06),
    0.25,
    0.75
  );
  const focalY = clamp(
    0.5 + Math.cos(t60 * 0.06) * 0.04 + clamp(cam.y * 0.000015, -0.05, 0.05),
    0.25,
    0.75
  );
  drawCoverImageCropped(ctx, coverPlate, 0, 0, width, height, {
    focalX,
    focalY,
    zoom: 1.18 + Math.sin(t60 * 0.11) * 0.035,
  });

  // Balanced cinema tonal color-grade veil (keeps center lyric contrast razor-sharp while letting rich imagery breathe)
  ctx.globalAlpha = 1;
  if (typeof ctx.createRadialGradient === "function") {
    const glaze = ctx.createRadialGradient(
      width * 0.5,
      height * 0.46,
      0,
      width * 0.5,
      height * 0.5,
      Math.hypot(width, height) * 0.64
    );
    glaze.addColorStop(0, hexToRgba(style.bg, style.isLight ? 0.36 : 0.32));
    glaze.addColorStop(0.58, hexToRgba(style.bg, style.isLight ? 0.56 : 0.54));
    glaze.addColorStop(1, hexToRgba(style.bg, style.isLight ? 0.8 : 0.82));
    ctx.fillStyle = glaze;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

/**
 * Render one of the 12 bespoke full-bleed illustrated cinema scenic backgrounds in screen space
 * with smooth depth parallax (`cam.x`, `cam.y`), beat-reactive volumetric light shafts, and
 * sculpted architectural / natural silhouettes (ZERO modular boxes!).
 */
export function renderScenicCinemaBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: ArkArtStyleSpec,
  cam: ArkCameraState,
  audio: ArkAudioFrame,
  t60: number,
  coverPlate: HTMLCanvasElement | null,
  coverArtEnabled: boolean,
  sceneVariant = 0,
  section = "verse"
): void {
  if (width <= 16 || height <= 16) return;

  if (coverArtEnabled && coverPlate) {
    renderAmbientCoverBackdrop(ctx, width, height, style, coverPlate, cam, t60);
  }

  const px = clamp(-cam.x * 0.022, -width * 0.14, width * 0.14);
  const py = clamp(-cam.y * 0.012, -height * 0.08, height * 0.08);
  const beat = clamp(audio.beatPulse, 0, 1);
  const sub = clamp(audio.subBass, 0, 1);
  const frameKind: string = style.frameKind;
  const isChorus = section === "chorus";
  const shotSlot = ((Math.floor(sceneVariant) % 4) + 4) % 4;

  ctx.save();
  ctx.globalCompositeOperation = "source-over";

  switch (frameKind) {
    case "apollo-orbital": {
      // RL-02: Monumental curved planet limb + luminous atmospheric terminator + diagonal planetary ring
      const planetR = Math.max(width, height) * 1.18;
      const planetCx = width * 0.56 + px * 0.45;
      const planetCy = height * 1.56 + py * 0.35;

      // Sweeping diagonal planetary ring behind & across planet
      ctx.save();
      ctx.translate(planetCx, planetCy - planetR * 0.52);
      ctx.rotate(-0.22);
      for (let r = 0; r < 3; r += 1) {
        ctx.strokeStyle = hexToRgba(
          r === 1 ? style.accent2 : style.accent,
          0.18 - r * 0.04 + beat * 0.05
        );
        ctx.lineWidth = r === 0 ? 18 : r === 1 ? 6 : 2;
        ctx.beginPath();
        ctx.ellipse(
          0,
          0,
          width * (0.76 + r * 0.08),
          height * (0.14 + r * 0.022),
          0,
          Math.PI * 1.04,
          Math.PI * 1.96
        );
        ctx.stroke();
      }
      ctx.restore();

      // Atmospheric scattering halo around planet limb
      if (typeof ctx.createRadialGradient === "function") {
        const limbGrad = ctx.createRadialGradient(
          planetCx,
          planetCy,
          planetR * 0.94,
          planetCx,
          planetCy,
          planetR * 1.16
        );
        limbGrad.addColorStop(0, hexToRgba(style.bg, 0.92));
        limbGrad.addColorStop(0.28, hexToRgba(style.accent, 0.28 + beat * 0.08));
        limbGrad.addColorStop(0.55, hexToRgba(style.accent2, 0.14 + sub * 0.05));
        limbGrad.addColorStop(1, hexToRgba(style.bg, 0));
        ctx.fillStyle = limbGrad;
        ctx.beginPath();
        ctx.arc(planetCx, planetCy, planetR * 1.16, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft atmospheric shadowed planetary hemisphere (zero harsh flat black cutout)
      ctx.fillStyle = createAtmosphericMistFill(
        ctx,
        planetCy - planetR,
        height,
        style.bg,
        0.16,
        0.52
      );
      ctx.beginPath();
      ctx.arc(planetCx, planetCy, planetR * 0.99, 0, Math.PI * 2);
      ctx.fill();

      // Razor luminous blue-gold sunrise terminator rim
      ctx.strokeStyle = hexToRgba(style.accent, 0.42 + beat * 0.14);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(planetCx, planetCy, planetR * 0.992, Math.PI * 1.24, Math.PI * 1.76);
      ctx.stroke();
      break;
    }

    case "yan-cartography": {
      // YAN-05: Painterly 青绿山水 layered cliff peaks + rising cinnabar/gold sun disc + cantilevered pavilion + flying cranes
      const sunX = width * 0.74 + px * 0.3;
      const sunY = height * 0.3 + py * 0.3;
      const sunR = Math.min(width, height) * 0.145;

      // Soft warm moon/sun aureole disc
      if (typeof ctx.createRadialGradient === "function") {
        const sunGrad = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR * 2.1);
        sunGrad.addColorStop(0, hexToRgba(style.danger, 0.26 + beat * 0.06));
        sunGrad.addColorStop(0.45, hexToRgba(style.accent, 0.11));
        sunGrad.addColorStop(1, hexToRgba(style.bg, 0));
        ctx.fillStyle = sunGrad;
        ctx.beginPath();
        ctx.arc(sunX, sunY, sunR * 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = hexToRgba(style.danger, 0.18);
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 0.78, 0, Math.PI * 2);
      ctx.fill();

      // 3 layered painterly Chinese shanshui mountain ranges
      const ranges: readonly {
        yFrac: number;
        amp: number;
        freq: number;
        col: string;
        a: number;
        shift: number;
      }[] = [
        { yFrac: 0.64, amp: height * 0.17, freq: 2.3, col: style.accent2, a: 0.14, shift: 0.4 },
        { yFrac: 0.74, amp: height * 0.14, freq: 3.1, col: style.surface, a: 0.42, shift: 1.7 },
        { yFrac: 0.85, amp: height * 0.1, freq: 4.2, col: "#0B110E", a: 0.64, shift: 2.8 },
      ];
      for (const r of ranges) {
        ctx.fillStyle = hexToRgba(r.col, r.a);
        ctx.beginPath();
        ctx.moveTo(-40, height + 20);
        for (let i = 0; i <= 32; i += 1) {
          const u = i / 32;
          const x = -40 + u * (width + 80);
          const ridge =
            Math.sin(u * Math.PI * r.freq + r.shift + px * 0.0018) * r.amp * 0.65 +
            Math.cos(u * Math.PI * (r.freq * 1.9) - r.shift) * r.amp * 0.35;
          ctx.lineTo(x, height * r.yFrac - Math.abs(ridge) + py * 0.35);
        }
        ctx.lineTo(width + 40, height + 20);
        ctx.closePath();
        ctx.fill();
      }

      // Silhouetted traditional upturned-eave pavilion perched on left mountain crag
      const pavX = width * 0.19 + px * 0.6;
      const pavY = height * 0.66 + py * 0.4;
      const ps = Math.min(width, height) * 0.065;
      ctx.fillStyle = hexToRgba("#090E0C", 0.58);
      ctx.strokeStyle = hexToRgba(style.danger, 0.32);
      ctx.lineWidth = 1.0;
      // Double curved pagoda eaves
      for (let tier = 0; tier < 2; tier += 1) {
        const ty = pavY - tier * ps * 0.46;
        const tw = ps * (1.0 - tier * 0.24);
        ctx.beginPath();
        ctx.moveTo(pavX - tw, ty);
        ctx.quadraticCurveTo(pavX - tw * 0.45, ty - ps * 0.08, pavX, ty - ps * 0.34);
        ctx.quadraticCurveTo(pavX + tw * 0.45, ty - ps * 0.08, pavX + tw, ty);
        ctx.quadraticCurveTo(pavX, ty - ps * 0.12, pavX - tw, ty);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Subtle crane silhouettes gliding across sun disc
      ctx.strokeStyle = hexToRgba(style.ink, 0.28);
      ctx.lineWidth = 1.25;
      for (let c = 0; c < 4; c += 1) {
        const cx = ((sunX - sunR * 1.4 + c * 52 + t60 * (12 + c * 2)) % (width + 120)) - 60;
        const cy = sunY - 24 + c * 22 + Math.sin(t60 * 1.6 + c) * 6;
        const wing = Math.sin(t60 * 3.8 + c * 1.5) * 4.5;
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy + wing);
        ctx.quadraticCurveTo(cx - 4, cy - 4, cx, cy);
        ctx.quadraticCurveTo(cx + 4, cy - 4, cx + 10, cy + wing);
        ctx.stroke();
      }

      // Rolling sumi-e ink-wash valley mist across lower foreground
      drawInkWashCloudRibbon(
        ctx,
        -40,
        height * 0.72,
        width + 80,
        height * 0.28,
        style.accent2,
        style.danger,
        t60 * 0.4,
        11,
        0.46
      );
      break;
    }

    case "laterano-liturgical": {
      // LTR-06: Soaring Alabaster Cathedral Nave Colonnade + Rose Window Sun-Halo + Golden Clerestory God-Rays (100% light-safe!)
      const centerX = width * 0.5 + px * 0.35;
      const roseY = height * 0.34 + py * 0.25;
      const roseR = Math.min(width, height) * 0.3;

      // Soft warm golden radiance behind the apse rose window
      if (typeof ctx.createRadialGradient === "function") {
        const halo = ctx.createRadialGradient(centerX, roseY, 0, centerX, roseY, roseR * 1.9);
        halo.addColorStop(0, hexToRgba(style.accent, 0.16 + beat * 0.05));
        halo.addColorStop(0.5, hexToRgba(style.accent, 0.055));
        halo.addColorStop(1, hexToRgba(style.bg, 0));
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(centerX, roseY, roseR * 1.9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Diagonal sunlit clerestory shafts streaming through upper cathedral lancets
      for (let i = -2; i <= 2; i += 1) {
        const sx = centerX + i * width * 0.16 + Math.sin(t60 * 0.15 + i) * 18;
        ctx.fillStyle = hexToRgba(style.accent, 0.042 + (2 - Math.abs(i)) * 0.012);
        ctx.beginPath();
        ctx.moveTo(sx - width * 0.025, -20);
        ctx.lineTo(sx + width * 0.025, -20);
        ctx.lineTo(sx + width * 0.12, height + 20);
        ctx.lineTo(sx - width * 0.06, height + 20);
        ctx.closePath();
        ctx.fill();
      }

      // Monumental cathedral pointed nave arcade flanking left and right edges (crisp sculptural presence)
      const archW = width * 0.28;
      const archH = height * 0.9;
      drawGothicPointedArchTracery(
        ctx,
        width * 0.14 + px * 0.55,
        height * 0.06 + py * 0.3,
        archW,
        archH,
        style.accent,
        style.accent2,
        t60 * 0.25,
        0.38
      );
      drawGothicPointedArchTracery(
        ctx,
        width * 0.86 + px * 0.55,
        height * 0.06 + py * 0.3,
        archW,
        archH,
        style.accent,
        style.accent2,
        t60 * 0.25 + 1.1,
        0.38
      );
      // Central translucent rose window filigree watermark
      drawGothicRoseTracery(
        ctx,
        centerX,
        roseY,
        roseR,
        style.ink,
        style.accent,
        style.accent2,
        t60 * 0.12,
        0.26
      );
      break;
    }

    case "siracusa-noir": {
      // SRC-04: Rain-slicked Siracusan Venetian baroque dome & Gothic belltower skyline + warm amber streetlamp bokeh
      const horizonY = height * 0.78 + py * 0.35;

      // Sweeping cinema noir searchlight crossing the cloudy night sky
      const sweepAng = Math.sin(t60 * 0.22) * 0.32;
      ctx.save();
      ctx.translate(width * 0.2 + px * 0.4, height);
      ctx.rotate(sweepAng);
      ctx.fillStyle = hexToRgba(style.accent2, 0.055 + beat * 0.025);
      ctx.beginPath();
      ctx.moveTo(-24, 0);
      ctx.lineTo(-width * 0.24, -height * 1.4);
      ctx.lineTo(width * 0.18, -height * 1.4);
      ctx.lineTo(24, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Soft smoky atmospheric Siracusan cathedral dome (left) & Gothic spire belltower (right)
      ctx.fillStyle = createAtmosphericMistFill(
        ctx,
        horizonY - height * 0.36,
        height,
        style.surface,
        0.12,
        0.42
      );
      // Left baroque dome + lantern cupola
      const domeX = width * 0.22 + px * 0.55;
      const domeR = Math.min(width, height) * 0.16;
      ctx.beginPath();
      ctx.arc(domeX, horizonY + 12, domeR, Math.PI, Math.PI * 2);
      ctx.lineTo(domeX + domeR, height + 20);
      ctx.lineTo(domeX - domeR, height + 20);
      ctx.closePath();
      ctx.fill();
      // Spire finial on dome
      ctx.strokeStyle = hexToRgba(style.accent2, 0.34);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(domeX, horizonY + 12 - domeR);
      ctx.lineTo(domeX, horizonY + 12 - domeR - 34);
      ctx.stroke();

      // Right Gothic belltower silhouette
      const towX = width * 0.8 + px * 0.65;
      const towW = Math.min(width, height) * 0.09;
      ctx.beginPath();
      ctx.moveTo(towX - towW * 0.5, height + 20);
      ctx.lineTo(towX - towW * 0.44, horizonY - height * 0.22);
      ctx.lineTo(towX, horizonY - height * 0.36);
      ctx.lineTo(towX + towW * 0.44, horizonY - height * 0.22);
      ctx.lineTo(towX + towW * 0.5, height + 20);
      ctx.closePath();
      ctx.fill();

      // Warm amber & crimson rain-street bokeh pools along lower horizon
      for (let i = 0; i < 6; i += 1) {
        const lx = width * (0.1 + i * 0.16) + px * 0.7;
        const ly = horizonY + 18 + (i % 2) * 26;
        const col = i % 2 === 0 ? style.accent2 : style.accent;
        ctx.fillStyle = hexToRgba(col, 0.14 + beat * 0.06);
        ctx.beginPath();
        ctx.arc(lx, ly, 16 + (i % 3) * 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = hexToRgba(col, 0.45);
        ctx.beginPath();
        ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "aegir-abyssal": {
      // AEG-07: Sunken Aegirian bioluminescent underwater dome skyline + swaying kelp + glowing jellyfish silhouettes
      const floorY = height * 0.84 + py * 0.35;

      // Sunken translucent bio-domes along abyssal floor
      const domes: readonly [number, number][] = [
        [0.18, 0.11],
        [0.34, 0.075],
        [0.74, 0.135],
        [0.88, 0.085],
      ];
      for (const [fx, fr] of domes) {
        const dx = width * fx + px * 0.55;
        const dr = Math.min(width, height) * fr;
        ctx.fillStyle = createAtmosphericMistFill(
          ctx,
          floorY - dr,
          height,
          style.surface,
          0.1,
          0.38
        );
        ctx.beginPath();
        ctx.arc(dx, floorY + 16, dr, Math.PI, Math.PI * 2);
        ctx.lineTo(dx + dr, height + 20);
        ctx.lineTo(dx - dr, height + 20);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = hexToRgba(style.accent, 0.34 + beat * 0.12);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(dx, floorY + 16, dr, Math.PI, Math.PI * 2);
        ctx.stroke();

        // Inner glowing dome lattice arc
        ctx.strokeStyle = hexToRgba(style.accent2, 0.24);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(dx, floorY + 16, dr * 0.72, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      }

      // Drifting bioluminescent translucent jellyfish bells & trailing tendrils
      for (let j = 0; j < 3; j += 1) {
        const jx = width * (0.24 + j * 0.28) + Math.sin(t60 * 0.4 + j * 2.1) * 28 + px * 0.4;
        const jy = height * (0.28 + (j % 2) * 0.16) + Math.cos(t60 * 0.55 + j) * 18;
        const jr = 18 + j * 6;
        const pulseBell = 1 + Math.sin(t60 * 1.8 + j * 1.3) * 0.08;
        ctx.fillStyle = hexToRgba(j % 2 === 0 ? style.accent : style.accent2, 0.14);
        ctx.strokeStyle = hexToRgba(style.accent, 0.38);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(jx, jy, jr * pulseBell, jr * 0.62, 0, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Flowing trailing tentacles
        ctx.strokeStyle = hexToRgba(style.accent, 0.22);
        ctx.lineWidth = 0.85;
        for (let t = -1; t <= 1; t += 1) {
          ctx.beginPath();
          ctx.moveTo(jx + t * jr * 0.42, jy);
          ctx.bezierCurveTo(
            jx + t * jr * 0.55 + Math.sin(t60 * 1.6 + t) * 9,
            jy + jr * 1.2,
            jx + t * jr * 0.3 - Math.sin(t60 * 1.6 + t) * 9,
            jy + jr * 2.2,
            jx + t * jr * 0.45,
            jy + jr * 3.1
          );
          ctx.stroke();
        }
      }
      break;
    }

    case "kjerag-glacier": {
      // KJR-08: Majestic sculpted Karlan snow peaks + sunlit alpine crown + cliffside monastery spire (light-safe!)
      const peakX = width * 0.5 + px * 0.45;
      const peakY = height * 0.42 + py * 0.3;

      // Distant glacier ridge range
      ctx.fillStyle = hexToRgba(style.accent, 0.11);
      ctx.beginPath();
      ctx.moveTo(-40, height + 20);
      ctx.lineTo(width * 0.12, height * 0.56);
      ctx.lineTo(width * 0.28, height * 0.66);
      ctx.lineTo(peakX, peakY);
      ctx.lineTo(width * 0.74, height * 0.64);
      ctx.lineTo(width * 0.9, height * 0.52);
      ctx.lineTo(width + 40, height + 20);
      ctx.closePath();
      ctx.fill();

      // Sunlit snow-facet highlight on right slope of Karlan central summit
      ctx.fillStyle = "rgba(255, 255, 255, 0.32)";
      ctx.beginPath();
      ctx.moveTo(peakX, peakY);
      ctx.lineTo(peakX + width * 0.15, height * 0.68);
      ctx.lineTo(peakX + width * 0.03, height * 0.62);
      ctx.closePath();
      ctx.fill();

      // Foreground valley mist
      drawInkWashCloudRibbon(
        ctx,
        -40,
        height * 0.72,
        width + 80,
        height * 0.28,
        style.accent,
        style.accent2,
        t60 * 0.35,
        23,
        0.34
      );
      break;
    }

    case "victoria-brass": {
      // V21 VIC-09: Londinium Royal Opera Twilight — soft theatrical spotlight shafts,
      // ethereal Gothic rose-clock halo in mist, illustrated cathedral spire skyline & velvety footlight haze
      const skylineBaseY = height * 0.86 + py * 0.22;

      // 1. Soft theatrical opera gallery light shafts (feathered gradients, zero hard polygon edges)
      if (typeof ctx.createLinearGradient === "function") {
        for (const beam of [
          {
            topX: width * 0.18 + px * 0.25,
            botX: width * 0.36 + px * 0.12,
            spread: width * 0.14,
            a: 0.085,
          },
          {
            topX: width * 0.82 + px * 0.25,
            botX: width * 0.64 + px * 0.12,
            spread: width * 0.15,
            a: 0.075,
          },
        ]) {
          const beamGrad = ctx.createLinearGradient(beam.topX, 0, beam.botX, skylineBaseY);
          beamGrad.addColorStop(0, hexToRgba(style.accent, beam.a + beat * 0.025));
          beamGrad.addColorStop(0.55, hexToRgba(style.accent, beam.a * 0.38));
          beamGrad.addColorStop(1, hexToRgba(style.bg, 0));
          ctx.fillStyle = beamGrad;
          ctx.beginPath();
          ctx.moveTo(beam.topX - beam.spread * 0.28, -10);
          ctx.lineTo(beam.topX + beam.spread * 0.28, -10);
          ctx.lineTo(beam.botX + beam.spread, skylineBaseY);
          ctx.lineTo(beam.botX - beam.spread, skylineBaseY);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 2. Ethereal gilded Gothic cathedral rose-clock halo floating in upper-right London mist
      const clockX = width * 0.8 + px * 0.4;
      const clockY = height * 0.32 + py * 0.28;
      const clockR = Math.min(width, height) * 0.19;
      if (typeof ctx.createRadialGradient === "function") {
        const dialGlow = ctx.createRadialGradient(clockX, clockY, 0, clockX, clockY, clockR * 1.55);
        dialGlow.addColorStop(0, hexToRgba(style.accent, 0.16 + beat * 0.05));
        dialGlow.addColorStop(0.55, hexToRgba(style.accent2, 0.05));
        dialGlow.addColorStop(1, hexToRgba(style.bg, 0));
        ctx.fillStyle = dialGlow;
        ctx.beginPath();
        ctx.arc(clockX, clockY, clockR * 1.55, 0, Math.PI * 2);
        ctx.fill();
      }
      drawGothicRoseTracery(
        ctx,
        clockX,
        clockY,
        clockR * 0.92,
        style.accent,
        style.accent,
        style.accent2,
        t60 * 0.28,
        0.22
      );

      // 3. Multi-layered misty Londinium Gothic cathedral spires & arched viaduct skyline
      const leftSpireX = width * 0.14 + px * 0.35;
      const towerX = width * 0.83 + px * 0.42;
      ctx.fillStyle = createAtmosphericMistFill(
        ctx,
        height * 0.48,
        height,
        style.surface,
        0.1,
        0.44
      );
      ctx.beginPath();
      ctx.moveTo(-40, height + 20);
      ctx.lineTo(-40, skylineBaseY - height * 0.04);
      // Left cathedral nave & twin Gothic lancet spires
      ctx.lineTo(leftSpireX - width * 0.06, skylineBaseY - height * 0.06);
      ctx.lineTo(leftSpireX - width * 0.045, skylineBaseY - height * 0.21);
      ctx.lineTo(leftSpireX - width * 0.032, skylineBaseY - height * 0.32);
      ctx.lineTo(leftSpireX - width * 0.018, skylineBaseY - height * 0.21);
      ctx.lineTo(leftSpireX, skylineBaseY - height * 0.16);
      ctx.lineTo(leftSpireX + width * 0.014, skylineBaseY - height * 0.26);
      ctx.lineTo(leftSpireX + width * 0.028, skylineBaseY - height * 0.16);
      ctx.lineTo(leftSpireX + width * 0.07, skylineBaseY - height * 0.08);
      // Gentle arched opera house dome & Thames viaduct bridge across center
      ctx.quadraticCurveTo(
        width * 0.36 + px * 0.3,
        skylineBaseY - height * 0.12,
        width * 0.48 + px * 0.3,
        skylineBaseY - height * 0.05
      );
      ctx.quadraticCurveTo(
        width * 0.62 + px * 0.35,
        skylineBaseY - height * 0.09,
        towerX - width * 0.075,
        skylineBaseY - height * 0.08
      );
      // Right Londinium Great Clocktower stepped Gothic pinnacle
      ctx.lineTo(towerX - width * 0.042, skylineBaseY - height * 0.28);
      ctx.lineTo(towerX - width * 0.032, skylineBaseY - height * 0.31);
      ctx.lineTo(towerX, skylineBaseY - height * 0.43);
      ctx.lineTo(towerX + width * 0.032, skylineBaseY - height * 0.31);
      ctx.lineTo(towerX + width * 0.042, skylineBaseY - height * 0.28);
      ctx.lineTo(towerX + width * 0.07, skylineBaseY - height * 0.07);
      ctx.lineTo(width + 40, skylineBaseY - height * 0.04);
      ctx.lineTo(width + 40, height + 20);
      ctx.closePath();
      ctx.fill();

      // Delicate gilded rim-light tracing the Londinium spires & pointed viaduct arches
      ctx.strokeStyle = hexToRgba(style.accent, 0.26 + beat * 0.08);
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(leftSpireX - width * 0.045, skylineBaseY - height * 0.21);
      ctx.lineTo(leftSpireX - width * 0.032, skylineBaseY - height * 0.32);
      ctx.lineTo(leftSpireX - width * 0.018, skylineBaseY - height * 0.21);
      ctx.moveTo(towerX - width * 0.032, skylineBaseY - height * 0.31);
      ctx.lineTo(towerX, skylineBaseY - height * 0.43);
      ctx.lineTo(towerX + width * 0.032, skylineBaseY - height * 0.31);
      ctx.stroke();

      // Warm golden stained-glass oculus & lancet window glints inside spires
      const towerWinY = skylineBaseY - height * 0.24;
      ctx.fillStyle = hexToRgba(style.accent, 0.42 + beat * 0.18);
      ctx.beginPath();
      ctx.arc(towerX, towerWinY, 4.2, 0, Math.PI * 2);
      ctx.fill();
      for (let w = -1; w <= 1; w += 1) {
        ctx.fillStyle = hexToRgba(style.accent, 0.34 + beat * 0.12);
        ctx.beginPath();
        ctx.ellipse(
          leftSpireX - width * 0.032 + w * 6,
          skylineBaseY - height * 0.15,
          1.3,
          4.2,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // 4. Silky golden-amber stage footlight haze along bottom horizon (replaces lumpy wave hill!)
      if (typeof ctx.createLinearGradient === "function") {
        const footMist = ctx.createLinearGradient(0, height * 0.72, 0, height);
        footMist.addColorStop(0, hexToRgba(style.accent, 0));
        footMist.addColorStop(0.55, hexToRgba(style.accent, 0.09 + beat * 0.03));
        footMist.addColorStop(1, hexToRgba(style.bg, 0.24));
        ctx.fillStyle = footMist;
        ctx.fillRect(0, height * 0.72, width, height * 0.28);
      }
      ctx.strokeStyle = hexToRgba(style.accent, 0.18);
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(width * 0.08, skylineBaseY + 6);
      ctx.lineTo(width * 0.92, skylineBaseY + 6);
      ctx.stroke();
      break;
    }

    case "sami-aurora": {
      // SAM-10: Shimmering vertical-curtain boreal aurora sky + silhouetted Nordic pine forest ridge + crescent moon
      // Vertical luminous aurora curtains undulating across upper sky
      for (let c = 0; c < 2; c += 1) {
        const baseY = height * (0.24 + c * 0.12);
        const col = c === 0 ? style.accent : style.accent2;
        if (typeof ctx.createLinearGradient === "function") {
          const curtainGrad = ctx.createLinearGradient(
            0,
            baseY - height * 0.22,
            0,
            baseY + height * 0.24
          );
          curtainGrad.addColorStop(0, hexToRgba(col, 0));
          curtainGrad.addColorStop(0.55, hexToRgba(col, 0.22 + beat * 0.08));
          curtainGrad.addColorStop(1, hexToRgba(col, 0));
          ctx.fillStyle = curtainGrad;
        } else {
          ctx.fillStyle = hexToRgba(col, 0.16);
        }
        ctx.beginPath();
        ctx.moveTo(-40, baseY + height * 0.24);
        for (let i = 0; i <= 28; i += 1) {
          const u = i / 28;
          const x = -40 + u * (width + 80);
          const wave = Math.sin(u * Math.PI * 3.2 + t60 * (0.45 + c * 0.2) + c * 2) * height * 0.09;
          ctx.lineTo(x, baseY - height * 0.18 + wave);
        }
        ctx.lineTo(width + 40, baseY + height * 0.24);
        ctx.closePath();
        ctx.fill();
      }

      // Misty silhouetted Nordic pine forest ridge across lower horizon
      const ridgeY = height * 0.86 + py * 0.3;
      ctx.fillStyle = createAtmosphericMistFill(ctx, ridgeY - 80, height, style.bg, 0.14, 0.44);
      ctx.beginPath();
      ctx.moveTo(-20, height + 20);
      const trees = 26;
      for (let i = 0; i <= trees; i += 1) {
        const tx = (i / trees) * width + px * 0.55;
        const th = 22 + Math.abs(Math.sin(i * 2.7 + 1.3)) * 58;
        ctx.lineTo(tx - 12, ridgeY);
        ctx.lineTo(tx, ridgeY - th);
        ctx.lineTo(tx + 12, ridgeY);
      }
      ctx.lineTo(width + 20, height + 20);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "kazimierz-arena": {
      // KZM-11: Grand Kazimierz Major futuristic colosseum stadium arches + soaring neon floodlight beams
      const arenaY = height * 0.84 + py * 0.35;
      // Sweeping stadium grand arches curving across lower horizon
      ctx.strokeStyle = hexToRgba(style.accent, 0.26 + beat * 0.12);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(
        width * 0.5 + px * 0.4,
        arenaY + height * 0.22,
        width * 0.64,
        height * 0.34,
        0,
        Math.PI * 1.08,
        Math.PI * 1.92
      );
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(style.accent2, 0.2);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(
        width * 0.5 + px * 0.4,
        arenaY + height * 0.26,
        width * 0.56,
        height * 0.28,
        0,
        Math.PI * 1.08,
        Math.PI * 1.92
      );
      ctx.stroke();

      // Crossing volumetric stadium spotlight cones from left & right floodlight towers
      const sway = Math.sin(t60 * 0.55) * width * 0.12;
      for (const side of [-1, 1] as const) {
        const originX = side < 0 ? width * 0.08 : width * 0.92;
        const targetX = width * 0.5 - side * width * 0.12 + sway * side;
        ctx.fillStyle = hexToRgba(side < 0 ? style.accent : style.accent2, 0.065 + beat * 0.035);
        ctx.beginPath();
        ctx.moveTo(originX, height * 0.18);
        ctx.lineTo(targetX - width * 0.16, height + 20);
        ctx.lineTo(targetX + width * 0.16, height + 20);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case "babel-folio": {
      // BBL-03: Sunlit ancient Babylonian arched ruins silhouetted softly in sepia cotton wash (light-safe!)
      const baseY = height * 0.86 + py * 0.3;
      const archCount = 4;
      const span = width / archCount;
      ctx.strokeStyle = hexToRgba(style.ink, 0.11);
      ctx.fillStyle = hexToRgba(style.surface, 0.36);
      ctx.lineWidth = 1.4;
      for (let i = 0; i < archCount; i += 1) {
        const ax = (i + 0.5) * span + px * 0.45;
        const aw = span * 0.72;
        const ah = height * (0.48 + (i % 2) * 0.08);
        ctx.beginPath();
        ctx.moveTo(ax - aw * 0.5, baseY + 60);
        ctx.lineTo(ax - aw * 0.5, baseY - ah * 0.52);
        ctx.arc(ax, baseY - ah * 0.52, aw * 0.5, Math.PI, Math.PI * 2);
        ctx.lineTo(ax + aw * 0.5, baseY + 60);
        ctx.stroke();
      }
      break;
    }

    case "endfield-industrial": {
      // V19 EF-04: Sleek Talos-II Orbital Space Elevator light tether + atmospheric orbital ring horizon (ZERO weird black trapezoid cutouts!)
      const elevX = width * 0.72 + px * 0.45;
      const horizonY = height * 0.82 + py * 0.25;

      // Towering orbital elevator energy tether piercing into upper atmosphere
      if (typeof ctx.createLinearGradient === "function") {
        const tetherGlow = ctx.createLinearGradient(elevX - 38, 0, elevX + 38, 0);
        tetherGlow.addColorStop(0, hexToRgba(style.accent2, 0));
        tetherGlow.addColorStop(0.5, hexToRgba(style.accent2, 0.22 + beat * 0.08));
        tetherGlow.addColorStop(1, hexToRgba(style.accent2, 0));
        ctx.fillStyle = tetherGlow;
        ctx.fillRect(elevX - 38, 0, 76, height);
      }
      ctx.strokeStyle = hexToRgba(style.accent, 0.42);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(elevX, 0);
      ctx.lineTo(elevX, height);
      ctx.stroke();

      // Ascending orbital relay diamond beacons gliding up the tether
      for (let b = 0; b < 3; b += 1) {
        const by =
          (((height - t60 * (38 + b * 12) + b * height * 0.34) % height) + height) % height;
        const br = 4.2 + beat * 1.5;
        ctx.fillStyle = hexToRgba(b % 2 === 0 ? style.accent : style.accent2, 0.65);
        ctx.beginPath();
        ctx.moveTo(elevX, by - br);
        ctx.lineTo(elevX + br * 0.75, by);
        ctx.lineTo(elevX, by + br);
        ctx.lineTo(elevX - br * 0.75, by);
        ctx.closePath();
        ctx.fill();
      }

      // Sweeping curved Talos-II atmospheric horizon rings (graceful & airy, zero black cardboard blocks)
      ctx.strokeStyle = hexToRgba(style.accent2, 0.24 + beat * 0.08);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(
        width * 0.5 + px * 0.35,
        horizonY + height * 0.38,
        width * 0.74,
        height * 0.42,
        0,
        Math.PI * 1.08,
        Math.PI * 1.92
      );
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(style.accent, 0.16);
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.ellipse(
        width * 0.5 + px * 0.35,
        horizonY + height * 0.42,
        width * 0.66,
        height * 0.36,
        0,
        Math.PI * 1.1,
        Math.PI * 1.9
      );
      ctx.stroke();
      break;
    }

    case "prts-tactical":
    default: {
      // V19 PRTS-01: Translucent holographic Rhodes Island Landship contour silhouette + glowing deck rim (zero harsh opaque black block!)
      const horizonY = height * 0.86 + py * 0.3;
      const shipX = width * 0.5 + px * 0.5;

      // Subtle rising cyan-amber command light veil behind the landship superstructure
      if (typeof ctx.createRadialGradient === "function") {
        const shipGlow = ctx.createRadialGradient(
          shipX,
          horizonY - height * 0.08,
          10,
          shipX,
          horizonY,
          width * 0.55
        );
        shipGlow.addColorStop(0, hexToRgba(style.accent2, 0.18 + beat * 0.06));
        shipGlow.addColorStop(0.55, hexToRgba(style.accent, 0.05));
        shipGlow.addColorStop(1, hexToRgba(style.bg, 0));
        ctx.fillStyle = shipGlow;
        ctx.fillRect(0, 0, width, height);
      }

      // Soft misty translucent landship superstructure (fades gracefully instead of solid black cutout)
      ctx.fillStyle = createAtmosphericMistFill(
        ctx,
        horizonY - height * 0.24,
        height,
        style.surface,
        0.08,
        0.34
      );
      ctx.beginPath();
      ctx.moveTo(-40, height + 20);
      ctx.lineTo(shipX - width * 0.36, horizonY);
      ctx.lineTo(shipX - width * 0.24, horizonY - height * 0.12);
      ctx.lineTo(shipX - width * 0.06, horizonY - height * 0.15);
      ctx.lineTo(shipX + width * 0.02, horizonY - height * 0.23);
      ctx.lineTo(shipX + width * 0.14, horizonY - height * 0.23);
      ctx.lineTo(shipX + width * 0.22, horizonY - height * 0.1);
      ctx.lineTo(shipX + width * 0.38, horizonY);
      ctx.lineTo(width + 40, height + 20);
      ctx.closePath();
      ctx.fill();

      // Luminous contour rim along the landship deck crest
      ctx.strokeStyle = hexToRgba(style.accent2, 0.52 + beat * 0.16);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(shipX - width * 0.36, horizonY);
      ctx.lineTo(shipX - width * 0.24, horizonY - height * 0.12);
      ctx.lineTo(shipX - width * 0.06, horizonY - height * 0.15);
      ctx.lineTo(shipX + width * 0.02, horizonY - height * 0.23);
      ctx.lineTo(shipX + width * 0.14, horizonY - height * 0.23);
      ctx.lineTo(shipX + width * 0.22, horizonY - height * 0.1);
      ctx.lineTo(shipX + width * 0.38, horizonY);
      ctx.stroke();

      // Warm glowing command bridge viewport pips & beacon spire along Rhodes Island deck
      for (let w = 0; w < 6; w += 1) {
        const wx = shipX - width * 0.16 + w * width * 0.055;
        const wy = horizonY - height * (w >= 3 ? 0.17 : 0.09);
        ctx.fillStyle = hexToRgba(w % 2 === 0 ? style.accent : style.accent2, 0.45 + beat * 0.2);
        ctx.beginPath();
        ctx.arc(wx, wy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soaring antenna comm needle spire + pulsing beacon star
      const spireTopY = horizonY - height * 0.42;
      ctx.strokeStyle = hexToRgba(style.accent, 0.56);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(shipX + width * 0.08, horizonY - height * 0.23);
      ctx.lineTo(shipX + width * 0.08, spireTopY);
      ctx.stroke();
      ctx.fillStyle = hexToRgba(style.accent, 0.72 + beat * 0.24);
      ctx.beginPath();
      ctx.arc(shipX + width * 0.08, spireTopY, 3.2 + beat * 1.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  // V18 Per-Shot Dynamic Sky & Volumetric Accent Metamorphosis (ensures EVERY scene cut shifts backdrop atmosphere!)
  const chorusMul = isChorus ? 1.38 : 1.0;
  if (shotSlot === 0) {
    // Shot 0: Sweeping diagonal celestial god-ray curtain from upper-left
    ctx.fillStyle = hexToRgba(style.accent, (style.isLight ? 0.042 : 0.055) * chorusMul);
    ctx.beginPath();
    ctx.moveTo(width * 0.05 + px * 0.3, -20);
    ctx.lineTo(width * 0.28 + px * 0.3, -20);
    ctx.lineTo(width * 0.68, height + 20);
    ctx.lineTo(width * 0.38, height + 20);
    ctx.closePath();
    ctx.fill();
  } else if (shotSlot === 1) {
    // Shot 1: Luminous eclipse corona ring floating in upper-right sky
    const ex = width * 0.8 + px * 0.25;
    const ey = height * 0.24 + py * 0.25;
    const er = Math.min(width, height) * 0.12 * (1 + beat * 0.06);
    ctx.strokeStyle = hexToRgba(style.accent, (style.isLight ? 0.24 : 0.32) * chorusMul);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ex, ey, er, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(style.accent2, (style.isLight ? 0.16 : 0.24) * chorusMul);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(ex, ey, er * 1.32, -0.5 + t60 * 0.08, Math.PI * 0.9 + t60 * 0.08);
    ctx.stroke();
  } else if (shotSlot === 2) {
    // Shot 2: Opposing twin horizon light fans (cinematic concert/opera lighting angle)
    for (const side of [-1, 1] as const) {
      ctx.fillStyle = hexToRgba(
        side < 0 ? style.accent2 : style.accent,
        (style.isLight ? 0.032 : 0.048) * chorusMul
      );
      ctx.beginPath();
      ctx.moveTo(side < 0 ? 0 : width, height * 0.88);
      ctx.lineTo(width * 0.5 + side * width * 0.08, -20);
      ctx.lineTo(width * 0.5 + side * width * 0.26, -20);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Shot 3: Sweeping arched meridian light dome across upper firmament
    ctx.strokeStyle = hexToRgba(style.accent2, (style.isLight ? 0.18 : 0.26) * chorusMul);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(
      width * 0.5 + px * 0.25,
      height * 0.82,
      width * 0.62,
      height * 0.66,
      0,
      Math.PI * 1.12,
      Math.PI * 1.88
    );
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(style.accent, (style.isLight ? 0.14 : 0.2) * chorusMul);
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.ellipse(
      width * 0.5 + px * 0.25,
      height * 0.84,
      width * 0.54,
      height * 0.58,
      0,
      Math.PI * 1.15,
      Math.PI * 1.85
    );
    ctx.stroke();
  }

  ctx.restore();
}

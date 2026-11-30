/**
 * Arknights / Hypergryph 8-Medium Architectural Procedural Artwork & Camera-Anchored Depth Planes.
 *
 * Solves two major V2 flaws:
 * 1. Plane 0 Far Architecture is now camera-anchored / tiled around `(cam.x, cam.y)` so it NEVER
 *    flies off-screen on 25,000u long tracks.
 * 2. Replaces the 15-line procedural fallback totems and uniform Plane 1 CAD grid with 8 truly
 *    distinct visual media ecosystems (PRTS, Lone Trail, Babel, Endfield, Siracusa, Yan, Laterano, Aegir).
 */

import type { ArkAudioFrame } from "./arknightsAudio";
import type { ArkCameraState } from "./arknightsCamera";
import {
  drawAdaptiveBlueprintGrid,
  drawArchivalStampAndTape,
  drawBaroqueScrollArch,
  drawBotanicalEtchingVignette,
  drawCalligraphicBrushDivider,
  drawCelestialPhaseStrip,
  drawChineseCloudScroll,
  drawConstellationEphemeris,
  drawDendriticSnowCrystal,
  drawDotMatrix,
  drawFlowingSilkRibbon,
  drawGothicPointedArchTracery,
  drawGothicRoseTracery,
  drawGuillocheRosette,
  drawHeraldicKnightCrest,
  drawInkWashCloudRibbon,
  drawKineticSpeedBurst,
  drawOrbitalAstrolabeArc,
  drawOrganicDeckleSilhouette,
  drawOriginiumOctahedron3D,
  drawOriginiumRhombus,
  drawPrayerFlagGarland,
  drawPrecisionGearTrain,
  drawRegistrationCross,
  drawRulerScale,
  drawShatteredPrismShards,
  drawSonarSweepOverlay,
  drawVelvetProsceniumDrape,
  drawVernierCaliberRail,
  proj3D,
} from "./arknightsGraphics";
import type { ArkSectorWatermark } from "./arknightsPlanner";
import {
  ARK_TYPE_SCALE,
  type ArkArtStyleSpec,
  buildArkFont,
  clamp,
  hash2D,
  hexToRgba,
} from "./arknightsTheme";

// ---------------------------------------------------------------------------
// 8-Faction Micro-Emblems (Replaces uniform dots/diamonds across all prototypes)
// ---------------------------------------------------------------------------

export function drawFactionEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  style: ArkArtStyleSpec
): void {
  ctx.save();
  ctx.strokeStyle = style.accent;
  ctx.fillStyle = style.accent;
  ctx.lineWidth = 1.4;

  switch (style.id) {
    case 1: {
      // RL-02: Orbital crosshair planet
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.65, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy, radius * 1.15, radius * 0.35, -0.45, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 2: {
      // BBL-03: Split archival seal stamp
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillRect(cx - radius * 0.85, cy - 1, radius * 1.7, 2);
      break;
    }
    case 3: {
      // EF-04: Industrial hex bolt with diamond core jewel
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const px = cx + Math.cos(a) * radius * 0.88;
        const py = cy + Math.sin(a) * radius * 0.88;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - 2.6);
      ctx.lineTo(cx + 2.6, cy);
      ctx.lineTo(cx, cy + 2.6);
      ctx.lineTo(cx - 2.6, cy);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 4: {
      // SRC-04: Stiletto diamond dagger
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius);
      ctx.lineTo(cx + radius * 0.38, cy);
      ctx.lineTo(cx, cy + radius);
      ctx.lineTo(cx - radius * 0.38, cy);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 5: {
      // V16 YAN-05: Carved circular cinnabar medallion seal with concentric inner ring (zero boxy square)
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.84, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = style.bg;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.56, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 6: {
      // LTR-06: 4-point cathedral halo star
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        const r = i % 2 === 0 ? radius : radius * 0.32;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 7: {
      // AEG-07: Abyssal trident / sonar diamond
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.82, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius);
      ctx.lineTo(cx, cy + radius * 0.8);
      ctx.stroke();
      break;
    }
    case 8: {
      // KJR-08: Kjerag glacial peak & 6-point snow crystal crest
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
      }
      ctx.stroke();
      ctx.fillStyle = style.accent2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius * 0.46);
      ctx.lineTo(cx + radius * 0.36, cy + radius * 0.3);
      ctx.lineTo(cx - radius * 0.36, cy + radius * 0.3);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 9: {
      // VIC-09: Victoria brass clockwork cog + ruby core
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.68, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * radius * 0.68, cy + Math.sin(a) * radius * 0.68);
        ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
        ctx.stroke();
      }
      ctx.fillStyle = style.accent2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 10: {
      // SAM-10: Sami runic totem branch & boreal ring
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius * 0.9);
      ctx.lineTo(cx, cy + radius * 0.9);
      ctx.moveTo(cx - radius * 0.55, cy - radius * 0.25);
      ctx.lineTo(cx, cy - radius * 0.65);
      ctx.lineTo(cx + radius * 0.55, cy - radius * 0.25);
      ctx.moveTo(cx - radius * 0.45, cy + radius * 0.25);
      ctx.lineTo(cx, cy - radius * 0.1);
      ctx.lineTo(cx + radius * 0.45, cy + radius * 0.25);
      ctx.stroke();
      break;
    }
    case 11: {
      // KZM-11: Kazimierz neon knight chevron lance crest
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - radius * 0.78, cy + radius * 0.45);
      ctx.lineTo(cx, cy - radius * 0.82);
      ctx.lineTo(cx + radius * 0.78, cy + radius * 0.45);
      ctx.stroke();
      ctx.strokeStyle = style.accent2;
      ctx.beginPath();
      ctx.moveTo(cx - radius * 0.5, cy + radius * 0.78);
      ctx.lineTo(cx, cy - radius * 0.14);
      ctx.lineTo(cx + radius * 0.5, cy + radius * 0.78);
      ctx.stroke();
      break;
    }
    case 0:
    default: {
      drawOriginiumRhombus(ctx, cx, cy, radius * 0.85, { fill: style.accent });
      break;
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 8-Medium Architectural / Illustrative Procedural Vector Artworks
// ---------------------------------------------------------------------------

export function drawArchitecturalStyleArtwork(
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
  const r = Math.min(w, h) * 0.36;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Matte base tone matched to visual medium
  ctx.fillStyle = hexToRgba(style.surface, style.isLight ? 0.94 : 0.88);
  ctx.fillRect(x, y, w, h);

  const farArch: string = style.farArchitecture;
  switch (farArch) {
    case "octahedron": {
      // PRTS-01: Faceted Originium polyhedron (proj3D) + vernier caliper scale + neural node graph
      const yaw = t60 * 0.34 + (seed % 7) * 0.4;
      const pitch = 0.28 + Math.sin(t60 * 0.21) * 0.08;
      const polyRadius = r * (0.9 + audio.subBass * 0.08);
      const polyVerts: readonly [number, number, number][] = [
        [0, -1.32, 0], // 0 top apex
        [0.86, -0.35, 0.28], // 1 upper ring
        [0.24, -0.35, 0.88], // 2
        [-0.86, -0.35, 0.28], // 3
        [-0.24, -0.35, -0.88], // 4
        [0.62, 0.42, -0.62], // 5 lower ring
        [-0.62, 0.42, 0.62], // 6
        [0, 1.32, 0], // 7 bottom apex
      ];
      const polyFaces: readonly (readonly [number, number, number])[] = [
        [0, 1, 2],
        [0, 2, 3],
        [0, 3, 4],
        [0, 4, 5],
        [0, 5, 1],
        [1, 2, 6],
        [2, 3, 6],
        [4, 5, 1],
        [7, 6, 2],
        [7, 5, 6],
        [7, 4, 5],
        [7, 3, 6],
      ];
      const projVerts = polyVerts.map(([vx, vy, vz]) =>
        proj3D(vx, vy, vz, pitch, yaw, 0.14, polyRadius, 480)
      );

      // Biomedical radar rings behind polyhedron
      ctx.strokeStyle = hexToRgba(style.accent2, 0.22);
      ctx.lineWidth = 0.95;
      for (let ring = 1; ring <= 3; ring += 1) {
        ctx.beginPath();
        ctx.arc(cx, cy, r * ring * 0.38, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Neural node graph around crystal periphery
      const neuralNodes: Array<[number, number]> = [];
      for (let i = 0; i < 7; i += 1) {
        const ang = (i / 7) * Math.PI * 2 + seed * 0.37;
        const nr = r * (1.02 + hash2D(seed + i * 13, 31) * 0.32);
        neuralNodes.push([cx + Math.cos(ang) * nr, cy + Math.sin(ang) * nr * 0.78]);
      }
      ctx.strokeStyle = hexToRgba(style.accent2, 0.32);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let i = 0; i < neuralNodes.length; i += 1) {
        const [nx, ny] = neuralNodes[i]!;
        const [mx, my] = neuralNodes[(i + 1) % neuralNodes.length]!;
        const [kx, ky] = neuralNodes[(i + 3) % neuralNodes.length]!;
        ctx.moveTo(nx, ny);
        ctx.lineTo(mx, my);
        if (i % 2 === 0) {
          ctx.moveTo(nx, ny);
          ctx.lineTo(kx, ky);
        }
      }
      ctx.stroke();
      for (let i = 0; i < neuralNodes.length; i += 1) {
        const [nx, ny] = neuralNodes[i]!;
        ctx.fillStyle = i % 3 === 0 ? style.accent : style.accent2;
        ctx.beginPath();
        ctx.arc(nx, ny, i % 3 === 0 ? 3.4 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shaded Originium crystal facets + crisp wireframe ridges
      const sortedFaces = polyFaces
        .map((face, fIdx) => {
          const zAvg = (projVerts[face[0]]!.z + projVerts[face[1]]!.z + projVerts[face[2]]!.z) / 3;
          return { face, fIdx, zAvg };
        })
        .sort((a, b) => b.zAvg - a.zAvg);

      for (const { face, fIdx, zAvg } of sortedFaces) {
        const p0 = projVerts[face[0]]!;
        const p1 = projVerts[face[1]]!;
        const p2 = projVerts[face[2]]!;
        const frontLight = clamp(0.5 - zAvg * 0.35, 0.08, 0.32);
        ctx.fillStyle = hexToRgba(fIdx % 3 === 0 ? style.accent : style.accent2, frontLight * 0.75);
        ctx.beginPath();
        ctx.moveTo(cx + p0.x, cy + p0.y);
        ctx.lineTo(cx + p1.x, cy + p1.y);
        ctx.lineTo(cx + p2.x, cy + p2.y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = hexToRgba(fIdx % 2 === 0 ? style.accent : style.ink, 0.62);
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Synapse packet pulses travelling along neural links
      const pulseT = (t60 * 0.75) % 1;
      for (let i = 0; i < neuralNodes.length; i += 2) {
        const [nx, ny] = neuralNodes[i]!;
        const [mx, my] = neuralNodes[(i + 1) % neuralNodes.length]!;
        const px = nx + (mx - nx) * pulseT;
        const py = ny + (my - ny) * pulseT;
        ctx.fillStyle = style.accent;
        ctx.fillRect(px - 2, py - 2, 4, 4);
      }

      // Vernier caliper scale along bottom edge
      const calX = x + 18;
      const calY = y + h - 28;
      const calW = Math.max(80, w - 36);
      const jawNorm = clamp(
        0.42 + Math.sin(t60 * 0.55 + seed) * 0.16 + audio.bass * 0.15,
        0.1,
        0.9
      );
      drawRulerScale(ctx, calX, calY, calW, {
        tickStep: 12,
        majorEvery: 5,
        color: hexToRgba(style.muted, 0.62),
        accentColor: style.accent,
        cursorNorm: jawNorm,
      });
      const jawX = calX + jawNorm * calW;
      ctx.strokeStyle = style.accent;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(jawX - 10, calY - 12, 20, 10);
      ctx.fillStyle = style.accent;
      ctx.font = buildArkFont("MONO_DATA", 8.5, 600);
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText(`${(jawNorm * 48).toFixed(2)}mm`, x + w - 16, calY - 4);
      drawDotMatrix(
        ctx,
        x + 14,
        y + 14,
        6,
        3,
        8,
        1.4,
        seed,
        hexToRgba(style.muted, 0.45),
        style.accent
      );
      // V13 sweeping orbital telemetry astrolabe ring framing Originium polyhedron
      drawOrbitalAstrolabeArc(
        ctx,
        cx,
        cy,
        r * 1.16,
        r * 0.42,
        -0.36,
        style.accent2,
        style.accent,
        t60,
        0.58
      );
      // V12 vertical machined vernier caliber rail along left optical datum
      drawVernierCaliberRail(
        ctx,
        x + 14,
        y + 52,
        Math.max(48, h - 98),
        true,
        style.accent,
        style.ink,
        t60,
        0.72
      );
      break;
    }

    case "orbital-rings": {
      // RL-02: Full orbital ephemeris + V13 tilted astrolabe arcs + Hohmann transfer + 5-phase celestial strip
      drawConstellationEphemeris(
        ctx,
        cx,
        cy,
        r * 1.06,
        style.ink,
        style.accent,
        style.accent2,
        t60,
        0.92
      );
      drawOrbitalAstrolabeArc(
        ctx,
        cx,
        cy,
        r * 1.18,
        r * 0.44,
        -0.42,
        style.accent,
        style.accent2,
        t60,
        0.76
      );

      // Hohmann transfer dashed arc + L1/L2 Lagrange markers
      const l1x = cx - r * 0.76;
      const l2x = cx + r * 0.86;
      drawRegistrationCross(ctx, l1x, cy, 8, 2.5, style.accent, 1.2);
      drawRegistrationCross(ctx, l2x, cy, 8, 2.5, style.accent2, 1.2);
      ctx.fillStyle = style.ink;
      ctx.font = buildArkFont("MONO_DATA", 9, 600);
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText("L1", l1x, cy - 10);
      ctx.fillText("L2", l2x, cy - 10);

      // V12 5-phase lunar / eclipse progression strip along bottom margin
      drawCelestialPhaseStrip(
        ctx,
        cx,
        y + h - 20,
        Math.min(w - 36, 152),
        style.ink,
        style.accent,
        t60,
        0.88
      );
      break;
    }

    case "redacted-archive": {
      // BBL-03: V13 organic deckle cotton-rag folio collage + botanical engraving + crimson silk thread + guilloché
      const cardX = x + 18;
      const cardY = y + 18;
      const cardW = Math.max(80, w - 36);
      const cardH = Math.max(80, h - 36);

      // Under-sheet tilted -2.8° with handmade deckle edges (zero sharp fillRect/strokeRect)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.048);
      drawOrganicDeckleSilhouette(
        ctx,
        -cardW * 0.5,
        -cardH * 0.5,
        cardW,
        cardH,
        hexToRgba(style.surface, 0.96),
        hexToRgba(style.ink, 0.22),
        seed + 3,
        1
      );
      ctx.restore();

      // Top handmade cotton folio sheet with deckled perimeter
      drawOrganicDeckleSilhouette(
        ctx,
        cardX,
        cardY,
        cardW,
        cardH,
        hexToRgba(style.bg, 0.96),
        hexToRgba(style.ink, 0.34),
        seed + 11,
        1
      );

      // Flowing crimson archival binding silk thread across folio
      drawFlowingSilkRibbon(
        ctx,
        cardX + 12,
        cardY + cardH * 0.78,
        cardX + cardW - 12,
        cardY + cardH * 0.24,
        14,
        style.accent,
        style.ink,
        t60,
        0.54
      );

      // Subtle copperplate botanical etching vignette on right archival margin
      drawBotanicalEtchingVignette(
        ctx,
        cardX + cardW * 0.74,
        cy + 2,
        Math.min(cardW * 0.24, cardH * 0.38),
        style.ink,
        style.accent,
        seed + 17,
        0.78
      );

      // V12 archival bank-note guilloché security rosette in lower-left folio margin (light-safe)
      drawGuillocheRosette(
        ctx,
        cardX + 34,
        cardY + cardH - 34,
        Math.min(24, cardW * 0.14),
        style.ink,
        style.accent,
        t60,
        0.38
      );

      // Ruled lines & black/crimson redaction bars
      for (let row = 0; row < 6; row += 1) {
        const rw = cardW * (0.26 + hash2D(seed + row * 11, 17) * 0.44);
        const ry = cardY + 24 + row * ((cardH - 48) / 6);
        ctx.strokeStyle = hexToRgba(style.muted, 0.24);
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(cardX + 14, ry + 11);
        ctx.lineTo(cardX + cardW - 14, ry + 11);
        ctx.stroke();
        ctx.fillStyle = row === 2 || row === 4 ? style.accent : hexToRgba(style.ink, 0.84);
        ctx.fillRect(cardX + 16, ry, rw, row === 2 ? 9.5 : 6.5);
      }

      // Photo-mount corners, 45° masking tape, cancellation waves & broken double-circle postmark
      drawArchivalStampAndTape(
        ctx,
        cardX,
        cardY,
        cardW,
        cardH,
        style.accent,
        style.ink,
        "KAZDEL",
        seed,
        0.92
      );
      break;
    }

    case "holo-grid": {
      // EF-04: Isometric 3D Talos-II CAD truss + orbital relay arc + vernier caliber rail
      ctx.strokeStyle = hexToRgba(style.accent2, 0.28);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let i = -3; i <= 3; i += 1) {
        ctx.moveTo(cx + i * 16, cy - r * 0.45);
        ctx.lineTo(cx + i * 64, y + h);
      }
      ctx.stroke();

      drawOrbitalAstrolabeArc(
        ctx,
        cx,
        cy,
        r * 1.08,
        r * 0.36,
        0.28,
        style.accent2,
        style.accent,
        t60,
        0.52
      );

      const tiers = [-1.05, -0.35, 0.35, 1.05] as const;
      const radii = [0.34, 0.46, 0.58, 0.74] as const;
      const yaw = t60 * 0.32 + (seed % 5);
      const monolithRadius = Math.max(46, Math.min(w, h) * 0.34);
      const ringPts = tiers.map((vy, tIdx) => {
        const rad = radii[tIdx]!;
        const corners: readonly [number, number][] = [
          [-rad, -rad],
          [rad, -rad],
          [rad, rad],
          [-rad, rad],
        ];
        return corners.map(([vx, vz]) => {
          const p = proj3D(vx, vy, vz, 0.26, yaw, 0, monolithRadius, 420);
          return [cx + p.x, cy + p.y] as const;
        });
      });

      ctx.strokeStyle = style.accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let t = 0; t < ringPts.length; t += 1) {
        const ring = ringPts[t]!;
        for (let c = 0; c < 4; c += 1) {
          const [x0, y0] = ring[c]!;
          const [x1, y1] = ring[(c + 1) % 4]!;
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          if (t < ringPts.length - 1) {
            const nextRing = ringPts[t + 1]!;
            const [nx, ny] = nextRing[c]!;
            ctx.moveTo(x0, y0);
            ctx.lineTo(nx, ny);
          }
        }
      }
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(style.accent2, 0.76);
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      for (let t = 0; t < ringPts.length - 1; t += 1) {
        const r0 = ringPts[t]!;
        const r1 = ringPts[t + 1]!;
        for (let c = 0; c < 4; c += 1) {
          const nc = (c + 1) % 4;
          ctx.moveTo(r0[c]![0], r0[c]![1]);
          ctx.lineTo(r1[nc]![0], r1[nc]![1]);
          ctx.moveTo(r0[nc]![0], r0[nc]![1]);
          ctx.lineTo(r1[c]![0], r1[c]![1]);
        }
      }
      ctx.stroke();

      // Hazard marquee ticks along top edge + volt rail + CAD dimension arrows ("1480.0mm")
      ctx.fillStyle = style.accent;
      ctx.fillRect(x, y, 8, h);
      const hShift = (((t60 * 32) % 18) + 18) % 18;
      ctx.fillStyle = hexToRgba(style.accent, 0.55);
      for (let hx = x + 12 - hShift; hx < x + w - 12; hx += 18) {
        ctx.beginPath();
        ctx.moveTo(hx, y + 8);
        ctx.lineTo(hx + 7, y + 8);
        ctx.lineTo(hx + 11, y);
        ctx.lineTo(hx + 4, y);
        ctx.closePath();
        ctx.fill();
      }

      const dimX = x + w - 24;
      const dimTop = y + 24;
      const dimBot = y + h - 24;
      ctx.strokeStyle = hexToRgba(style.accent, 0.85);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(dimX - 10, dimTop);
      ctx.lineTo(dimX + 4, dimTop);
      ctx.moveTo(dimX - 10, dimBot);
      ctx.lineTo(dimX + 4, dimBot);
      ctx.moveTo(dimX, dimTop);
      ctx.lineTo(dimX, dimBot);
      ctx.moveTo(dimX - 3.5, dimTop + 7);
      ctx.lineTo(dimX, dimTop);
      ctx.lineTo(dimX + 3.5, dimTop + 7);
      ctx.moveTo(dimX - 3.5, dimBot - 7);
      ctx.lineTo(dimX, dimBot);
      ctx.lineTo(dimX + 3.5, dimBot - 7);
      ctx.stroke();

      ctx.save();
      ctx.translate(dimX - 7, cy);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = style.accent;
      ctx.font = buildArkFont("MONO_DATA", 8.5, 700);
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText("1480.0mm", 0, 0);
      ctx.restore();

      // V12 horizontal sliding vernier caliber rail along bottom CAD baseline
      drawVernierCaliberRail(
        ctx,
        x + 20,
        y + h - 18,
        Math.max(60, w - 58),
        false,
        style.accent,
        style.ink,
        t60 + 1.2,
        0.78
      );
      break;
    }

    case "noir-curtain": {
      // SRC-04: Multi-layer Palladian colonnade + Kodak 5222 sprockets + V13 Baroque arch & crimson silk
      ctx.fillStyle = hexToRgba(style.ink, 0.075);
      for (let i = -4; i <= 6; i += 1) {
        const sx = x + i * 34;
        ctx.beginPath();
        ctx.moveTo(sx, y);
        ctx.lineTo(sx + 13, y);
        ctx.lineTo(sx - h * 0.55 + 13, y + h);
        ctx.lineTo(sx - h * 0.55, y + h);
        ctx.closePath();
        ctx.fill();
      }

      const railH = 18;
      ctx.fillStyle = hexToRgba(style.bg, 0.92);
      ctx.fillRect(x, y, w, railH);
      ctx.fillRect(x, y + h - railH, w, railH);
      const perfStep = 22;
      ctx.fillStyle = hexToRgba(style.ink, 0.72);
      for (let px = x + 10; px < x + w - 12; px += perfStep) {
        ctx.fillRect(px, y + 4, 8, 9);
        ctx.fillRect(px, y + h - railH + 5, 8, 9);
      }
      ctx.fillStyle = hexToRgba(style.accent2, 0.72);
      ctx.font = buildArkFont("MONO_DATA", 7.5, 600);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("KODAK 5222  //  34A", x + 12, y + railH + 4);
      ctx.fillText("35A", x + w - 34, y + h - railH - 12);

      // Art-Deco sculptural scroll arch framing the interior cinema composition
      const innerY = y + railH + 14;
      const innerH = Math.max(40, h - railH * 2 - 22);
      drawBaroqueScrollArch(
        ctx,
        cx,
        innerY + innerH * 0.5,
        Math.max(48, w - 32),
        innerH * 0.88,
        style.ink,
        style.accent2,
        t60,
        0.36
      );

      // V12 dark-deco guilloché medallion behind central Palladian arch
      drawGuillocheRosette(
        ctx,
        cx,
        innerY + innerH * 0.42,
        Math.min(r * 0.62, innerH * 0.38),
        style.ink,
        style.accent2,
        t60,
        0.24
      );

      const archCount = 3;
      const archW = (w - 36) / archCount;
      ctx.fillStyle = hexToRgba(style.ink, 0.12);
      for (let a = 0; a < archCount; a += 1) {
        const ax = x + 18 + a * archW + archW * 0.5;
        ctx.fillRect(ax - archW * 0.12, innerY + 12, archW * 0.24, innerH - 12);
      }
      ctx.strokeStyle = hexToRgba(style.ink, 0.44);
      ctx.lineWidth = 1.4;
      for (let a = 0; a < archCount; a += 1) {
        const ax = x + 18 + a * archW + archW * 0.5;
        const rad = archW * 0.36;
        ctx.beginPath();
        ctx.arc(ax, innerY + rad + 10, rad, Math.PI, Math.PI * 2);
        ctx.lineTo(ax + rad, innerY + innerH);
        ctx.moveTo(ax - rad, innerY + rad + 10);
        ctx.lineTo(ax - rad, innerY + innerH);
        ctx.stroke();
      }

      ctx.strokeStyle = hexToRgba(style.ink, 0.32);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (let i = 0; i < 14; i += 1) {
        const rx = x + 14 + hash2D(seed + i * 19, 43) * (w - 28);
        const ry = innerY + hash2D(seed + i * 31, 79) * (innerH * 0.65);
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 14, ry + 32);
      }
      ctx.stroke();

      // Flowing crimson velvet ribbon slash replacing bare rigid line
      drawFlowingSilkRibbon(
        ctx,
        x + w * 0.12,
        y + h - railH - 10,
        x + w * 0.88,
        y + railH + 10,
        16,
        style.accent,
        style.accent2,
        t60,
        0.78
      );
      break;
    }

    case "topo-contours": {
      // YAN-05: 青绿山水 + 祥云 + 冰裂纹 + 24-solar-term astrolabe + lunar phase strip + calligraphic silk mist
      ctx.strokeStyle = hexToRgba(style.accent2, 0.2);
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      const crackCols = 4;
      const crackRows = 3;
      const cw = w / crackCols;
      const ch = (h * 0.48) / crackRows;
      for (let gy = 0; gy < crackRows; gy += 1) {
        for (let gx = 0; gx < crackCols; gx += 1) {
          const px = x + (gx + 0.3 + hash2D(gx + seed, gy * 13) * 0.4) * cw;
          const py = y + (gy + 0.3 + hash2D(gy + seed, gx * 29) * 0.4) * ch;
          if (gx < crackCols - 1) {
            const nx = x + (gx + 1.3 + hash2D(gx + 1 + seed, gy * 13) * 0.4) * cw;
            const ny = y + (gy + 0.3 + hash2D(gy + seed, (gx + 1) * 29) * 0.4) * ch;
            ctx.moveTo(px, py);
            ctx.lineTo(nx, ny);
          }
          if (gy < crackRows - 1) {
            const nx = x + (gx + 0.3 + hash2D(gx + seed, (gy + 1) * 13) * 0.4) * cw;
            const ny = y + (gy + 1.3 + hash2D(gy + 1 + seed, gx * 29) * 0.4) * ch;
            ctx.moveTo(px, py);
            ctx.lineTo(nx, ny);
          }
        }
      }
      ctx.stroke();

      // 24-solar-term circular astrolabe in upper-left sky
      const astroR = Math.min(w, h) * 0.22;
      const astroX = x + astroR + 20;
      const astroY = y + astroR + 18;
      ctx.strokeStyle = hexToRgba(style.accent2, 0.4);
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(astroX, astroY, astroR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      for (let t = 0; t < 24; t += 1) {
        const a = (t / 24) * Math.PI * 2 + t60 * 0.04;
        const inner = astroR - (t % 6 === 0 ? 7 : 3.5);
        ctx.moveTo(astroX + Math.cos(a) * inner, astroY + Math.sin(a) * inner);
        ctx.lineTo(astroX + Math.cos(a) * astroR, astroY + Math.sin(a) * astroR);
      }
      ctx.stroke();

      // V12 poetic lunar-calendar celestial phase strip above mountain mist
      drawCelestialPhaseStrip(
        ctx,
        cx + 8,
        y + 22,
        Math.min(w * 0.42, 118),
        style.ink,
        style.accent2,
        t60,
        0.58
      );

      // Traditional 祥云 cloud scrolls floating over mountain valley
      drawChineseCloudScroll(ctx, cx + 10, y + h * 0.3, 0.72, style.accent2, 0.56, false);
      drawChineseCloudScroll(ctx, x + w * 0.26, y + h * 0.54, 0.54, style.ink, 0.38, true);

      for (let layer = 0; layer < 4; layer += 1) {
        const baseY = y + h * (0.38 + layer * 0.13);
        const ridgeColor = layer % 2 === 0 ? style.accent2 : style.ink;
        ctx.fillStyle = hexToRgba(ridgeColor, 0.14 + layer * 0.045);
        ctx.beginPath();
        ctx.moveTo(x, y + h);
        for (let sx = 0; sx <= 28; sx += 1) {
          const px = x + (sx / 28) * w;
          const ridge =
            Math.sin(sx * 0.42 + layer * 1.65 + seed) * 18 + Math.cos(sx * 0.9 - layer) * 8;
          ctx.lineTo(px, baseY + ridge);
        }
        ctx.lineTo(x + w, y + h);
        ctx.closePath();
        ctx.fill();

        // Flowing organic valley mist silk ribbon instead of flat mist rectangle
        drawFlowingSilkRibbon(
          ctx,
          x + 4,
          baseY + 14,
          x + w - 4,
          baseY + 10,
          9 + layer * 2,
          style.accent2,
          style.bg,
          t60 + layer * 0.9,
          0.32
        );
      }

      const contourY = y + h * 0.32;
      ctx.strokeStyle = hexToRgba(style.accent2, 0.52);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 14, contourY);
      for (let sx = 0; sx <= 16; sx += 1) {
        const px = x + 14 + (sx / 16) * (w - 72);
        const py = contourY + Math.sin(sx * 0.55 + seed) * 10;
        ctx.lineTo(px, py);
        if (sx % 4 === 0) {
          ctx.moveTo(px, py);
          ctx.lineTo(px, py - 6);
          ctx.moveTo(px, py);
        }
      }
      ctx.stroke();
      ctx.fillStyle = hexToRgba(style.accent2, 0.85);
      ctx.font = buildArkFont("MONO_DATA", 8.5, 600);
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText("+1240m", x + 16, contourY - 12);

      const sealSize = 26;
      const sx = x + w - sealSize - 14;
      const sy = y + 14;
      ctx.strokeStyle = style.accent;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(sx, sy, sealSize, sealSize);
      ctx.fillStyle = style.accent;
      ctx.font = buildArkFont("CJK_SERIF", 10, 700);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(style.sealGlyph.slice(0, 1) || "炎", sx + sealSize * 0.5, sy + sealSize * 0.5);
      const sy2 = sy + sealSize + 6;
      ctx.fillStyle = style.accent;
      ctx.fillRect(sx, sy2, sealSize, sealSize);
      ctx.fillStyle = style.bg;
      ctx.fillText(style.sealGlyph.slice(1, 2) || "印", sx + sealSize * 0.5, sy2 + sealSize * 0.5);
      break;
    }

    case "stained-glass-cathedral": {
      // LTR-06: Sacred alabaster cathedral vault arch + slender fluted columns + rose tracery + choral neume staff
      const vaultBot = y + h - 18;
      const archSpring = y + h * 0.36;
      const colInset = 20;
      ctx.strokeStyle = hexToRgba(style.accent, 0.56);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(x + colInset, vaultBot);
      ctx.lineTo(x + colInset, archSpring);
      ctx.quadraticCurveTo(x + colInset, y + 18, cx, y + 10);
      ctx.quadraticCurveTo(x + w - colInset, y + 18, x + w - colInset, archSpring);
      ctx.lineTo(x + w - colInset, vaultBot);
      ctx.stroke();

      // Slender fluted vertical nave colonnettes + clerestory golden light shafts
      ctx.strokeStyle = hexToRgba(style.ink, 0.22);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      for (const flX of [
        x + colInset - 6,
        x + colInset + 5,
        x + w - colInset - 5,
        x + w - colInset + 6,
      ]) {
        ctx.moveTo(flX, archSpring);
        ctx.lineTo(flX, vaultBot);
      }
      ctx.stroke();
      for (const dir of [-1, 1] as const) {
        ctx.fillStyle = hexToRgba(style.accent, 0.055);
        ctx.beginPath();
        ctx.moveTo(cx, y + 16);
        ctx.lineTo(cx + dir * w * 0.36, vaultBot);
        ctx.lineTo(cx + dir * w * 0.2, vaultBot);
        ctx.closePath();
        ctx.fill();
      }

      drawGothicRoseTracery(
        ctx,
        cx,
        cy - 8,
        r * 0.96,
        style.ink,
        style.accent,
        style.accent2,
        t60,
        0.92
      );

      // Liturgical 5-line Gregorian music neume staff ribbon along lower sanctuary pedestal
      const staffY = y + h - 38;
      ctx.strokeStyle = hexToRgba(style.accent, 0.42);
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      for (let ln = 0; ln < 5; ln += 1) {
        ctx.moveTo(x + 26, staffY + ln * 4);
        ctx.lineTo(x + w - 26, staffY + ln * 4);
      }
      ctx.stroke();
      ctx.fillStyle = hexToRgba(style.ink, 0.58);
      for (let n = 0; n < 7; n += 1) {
        const nx = x + 38 + n * ((w - 76) / 6);
        const ny = staffY + Math.floor(hash2D(seed + n * 13, 31) * 5) * 4;
        ctx.beginPath();
        ctx.moveTo(nx, ny - 2.4);
        ctx.lineTo(nx + 2.4, ny);
        ctx.lineTo(nx, ny + 2.4);
        ctx.lineTo(nx - 2.4, ny);
        ctx.closePath();
        ctx.fill();
      }

      const cornerOffsets = [
        [x + 14, y + 14, 1, 1],
        [x + w - 14, y + 14, -1, 1],
        [x + w - 14, y + h - 14, -1, -1],
        [x + 14, y + h - 14, 1, -1],
      ] as const;
      ctx.strokeStyle = hexToRgba(style.accent, 0.58);
      ctx.lineWidth = 1.0;
      for (const [kx, ky, sx, sy] of cornerOffsets) {
        ctx.beginPath();
        ctx.moveTo(kx, ky + sy * 20);
        ctx.quadraticCurveTo(kx, ky, kx + sx * 20, ky);
        ctx.stroke();
        drawFactionEmblem(ctx, kx + sx * 6, ky + sy * 6, 4.2, style);
      }
      break;
    }

    case "abyssal-sonar": {
      // AEG-07: Rotating bathymetric sonar sweep + abyssal trench isobaths + brass compass rose + riveted porthole
      for (let tier = 0; tier < 4; tier += 1) {
        const baseY = y + h * (0.52 + tier * 0.11);
        ctx.strokeStyle =
          tier >= 2 ? hexToRgba(style.accent, 0.58) : hexToRgba(style.accent2, 0.42);
        ctx.lineWidth = tier === 2 ? 1.5 : 1.0;
        ctx.beginPath();
        for (let i = 0; i <= 24; i += 1) {
          const px = x + 10 + (i / 24) * (w - 20);
          const wave =
            Math.sin(i * 0.55 + tier * 0.9 + t60 * 0.6 + seed) * (10 + audio.bass * 12) +
            Math.cos(i * 1.1 - tier) * 4;
          const py = baseY + wave;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.fillStyle = hexToRgba(style.accent, 0.85);
      ctx.font = buildArkFont("MONO_DATA", 8.5, 600);
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText("-3800m", x + 14, y + h * 0.62);
      ctx.fillText("-4200m", x + 14, y + h * 0.84);

      const portR = r * 0.96;
      drawSonarSweepOverlay(ctx, cx, cy, portR * 0.98, style.accent, style.ink, t60, 0.88);

      const compX = x + w - 34;
      const compY = y + 34;
      const compR = 16;
      ctx.strokeStyle = hexToRgba(style.accent2, 0.78);
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(compX, compY, compR * 0.85, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = style.accent2;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        const rad = i % 2 === 0 ? compR : compR * 0.36;
        const px = compX + Math.cos(a) * rad;
        const py = compY + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = hexToRgba(style.accent2, 0.68);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy, portR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = style.accent2;
      for (let rv = 0; rv < 12; rv += 1) {
        const a = (rv / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(
          cx + Math.cos(a) * (portR + 5),
          cy + Math.sin(a) * (portR + 5),
          1.8,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, portR - 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = hexToRgba(style.ink, 0.075);
      ctx.beginPath();
      ctx.moveTo(cx - portR, cy - portR * 0.25);
      ctx.lineTo(cx - portR * 0.35, cy - portR);
      ctx.lineTo(cx + portR * 0.15, cy - portR);
      ctx.lineTo(cx - portR, cy + portR * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // V13 undulating abyssal bioluminescent current ribbon + tilted bathymetry astrolabe arc
      drawFlowingSilkRibbon(
        ctx,
        x + 12,
        y + h * 0.72,
        x + w - 12,
        y + h * 0.58,
        14,
        style.accent,
        style.accent2,
        t60,
        0.48
      );
      drawOrbitalAstrolabeArc(
        ctx,
        cx,
        cy,
        portR * 1.12,
        portR * 0.48,
        -0.32,
        style.accent2,
        style.accent,
        t60,
        0.52
      );

      // V12 vertical bathymetric depth vernier caliber rail along left hull margin
      drawVernierCaliberRail(
        ctx,
        x + 12,
        y + 24,
        Math.max(48, h * 0.44),
        true,
        style.accent,
        style.ink,
        t60,
        0.68
      );
      break;
    }

    case "glacier-peaks": {
      // KJR-08: Woodcut alpine ridges + dendritic 6-fold snowflakes + Karlan prayer flags + V13 snow-wind silk ribbons
      ctx.strokeStyle = hexToRgba(style.accent, 0.42);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, y + h * 0.28, r * 0.56, 0, Math.PI * 2);
      ctx.stroke();
      // Fine alpine azimuth ticks around frost halo
      ctx.strokeStyle = hexToRgba(style.accent, 0.34);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (let t = 0; t < 12; t += 1) {
        const a = (t / 12) * Math.PI * 2;
        ctx.moveTo(cx + Math.cos(a) * r * 0.56, y + h * 0.28 + Math.sin(a) * r * 0.56);
        ctx.lineTo(cx + Math.cos(a) * r * 0.64, y + h * 0.28 + Math.sin(a) * r * 0.64);
      }
      ctx.stroke();

      for (let layer = 0; layer < 3; layer += 1) {
        const baseY = y + h * (0.48 + layer * 0.14);
        ctx.fillStyle = hexToRgba(
          layer === 0 ? style.accent : layer === 1 ? style.muted : style.ink,
          layer === 2 ? 0.24 : 0.16
        );
        ctx.beginPath();
        ctx.moveTo(x, y + h);
        const peaks = 5;
        for (let p = 0; p <= peaks; p += 1) {
          const px = x + (p / peaks) * w;
          const hOff = p % 2 === 1 ? -h * (0.24 - layer * 0.04) : h * 0.04;
          const jitter = (hash2D(seed + p * 17, layer * 31) - 0.5) * 18;
          ctx.lineTo(px, baseY + hOff + jitter);
        }
        ctx.lineTo(x + w, y + h);
        ctx.closePath();
        ctx.fill();
      }

      // V13 flowing alpine snow-wind silk ribbons drifting across glacial peaks (light-safe)
      drawFlowingSilkRibbon(
        ctx,
        x + 8,
        y + h * 0.56,
        x + w - 8,
        y + h * 0.44,
        16,
        style.accent,
        style.accent2,
        t60,
        0.54
      );

      // Authentic Karlan catenary prayer-flag garland draped across the glacial valley
      drawPrayerFlagGarland(
        ctx,
        x + 10,
        y + h * 0.24,
        x + w - 10,
        y + h * 0.18,
        Math.max(18, h * 0.13),
        [style.accent2, style.accent, style.ink],
        t60,
        0.92
      );

      // Authentic dendritic 6-fold Karlan snow crystals
      drawDendriticSnowCrystal(ctx, cx, y + h * 0.28, r * 0.44, style.accent, t60 * 0.12, 0.78);
      drawDendriticSnowCrystal(ctx, x + 36, y + 36, 14, style.ink, -t60 * 0.18, 0.55);
      drawDendriticSnowCrystal(ctx, x + w - 34, y + 42, 12, style.accent2, t60 * 0.2, 0.55);
      break;
    }

    case "clockwork-cathedral": {
      // VIC-09: Meshed brass gear train + V13 Baroque scroll arch + velvet proscenium drape + guilloché rosette
      drawBaroqueScrollArch(
        ctx,
        cx,
        cy + 4,
        Math.max(60, w - 26),
        Math.max(60, h - 24),
        style.accent,
        style.accent2,
        t60,
        0.64
      );

      drawPrecisionGearTrain(
        ctx,
        cx - r * 0.12,
        cy + r * 0.08,
        r * 0.68,
        style.accent,
        style.accent2,
        t60,
        0.9
      );

      // V12 horological guilloché spirograph rosette in upper-right gallery
      drawGuillocheRosette(
        ctx,
        x + w - 42,
        y + 46,
        Math.min(26, r * 0.34),
        style.accent,
        style.accent2,
        t60,
        0.72
      );

      // V13 gilded opera stage silk ribbon flourish
      drawFlowingSilkRibbon(
        ctx,
        x + 18,
        y + h - 28,
        x + w - 18,
        y + h - 22,
        10,
        style.accent,
        style.accent2,
        t60,
        0.58
      );

      // Full Victorian opera velvet proscenium drape with scalloped valance & gold tassels
      drawVelvetProsceniumDrape(ctx, x, y, w, h, style.accent2, style.accent, t60, 0.9);
      break;
    }

    case "boreal-aurora": {
      // SAM-10: V13 flowing aurora silk curtains + 5-phase lunar strip + boreal astrolabe + Elder compass
      drawFlowingSilkRibbon(
        ctx,
        x + 8,
        y + h * 0.26,
        x + w - 8,
        y + h * 0.34,
        20 + audio.mid * 10,
        style.accent,
        style.accent2,
        t60,
        0.74
      );
      drawFlowingSilkRibbon(
        ctx,
        x + 8,
        y + h * 0.38,
        x + w - 8,
        y + h * 0.28,
        16 + audio.mid * 8,
        style.accent2,
        style.accent,
        t60 + 1.4,
        0.56
      );

      // V12 boreal lunar phase strip above aurora sky
      drawCelestialPhaseStrip(
        ctx,
        cx,
        y + 20,
        Math.min(w - 36, 146),
        style.ink,
        style.accent,
        t60,
        0.76
      );

      // V13 celestial borealis astrolabe orbit framing Elder rune compass
      drawOrbitalAstrolabeArc(
        ctx,
        cx,
        cy + r * 0.08,
        r * 1.04,
        r * 0.38,
        -0.28,
        style.accent,
        style.accent2,
        t60,
        0.58
      );

      // Elder rune compass ring + carved Sami diamond-rune talisman vertices
      ctx.strokeStyle = hexToRgba(style.accent, 0.48);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.08, r * 0.68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(style.accent2, 0.36);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.08, r * 0.84, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(style.accent, 0.52);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * Math.PI * 2 + t60 * 0.06;
        ctx.moveTo(cx + Math.cos(a) * r * 0.56, cy + r * 0.08 + Math.sin(a) * r * 0.56);
        ctx.lineTo(cx + Math.cos(a) * r * 0.84, cy + r * 0.08 + Math.sin(a) * r * 0.84);
      }
      ctx.stroke();

      ctx.fillStyle = hexToRgba(style.ink, 0.24);
      for (let p = 0; p < 9; p += 1) {
        const px = x + 16 + (p / 8) * (w - 32);
        const ph = 24 + hash2D(seed + p * 19, 37) * 32;
        ctx.beginPath();
        ctx.moveTo(px, y + h - ph);
        ctx.lineTo(px + 11, y + h);
        ctx.lineTo(px - 11, y + h);
        ctx.closePath();
        ctx.fill();
      }
      drawFactionEmblem(ctx, cx, cy + r * 0.08, r * 0.52, style);
      break;
    }

    case "arena-beams": {
      // KZM-11: Intersecting stadium light cones + V12 kinetic focus burst + V13 swept wing silk ribbon + knight crest
      const beamAlpha = 0.14 + audio.beatPulse * 0.08;
      ctx.fillStyle = hexToRgba(style.accent, beamAlpha);
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(x + w * 0.42, y);
      ctx.lineTo(x + w * 0.68, y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = hexToRgba(style.accent2, beamAlpha);
      ctx.beginPath();
      ctx.moveTo(x + w, y + h);
      ctx.lineTo(x + w * 0.32, y);
      ctx.lineTo(x + w * 0.58, y);
      ctx.closePath();
      ctx.fill();

      // V12 kinetic radial speed burst behind knight crest
      drawKineticSpeedBurst(
        ctx,
        cx,
        cy + 4,
        r * 0.62,
        Math.max(w, h) * 0.58,
        style.accent,
        style.accent2,
        t60,
        clamp(audio.beatPulse * 0.7 + audio.energy * 0.3, 0, 1),
        0.58
      );

      // V13 dynamic broadcast silk ribbon streaking across stadium deck
      drawFlowingSilkRibbon(
        ctx,
        x + 10,
        y + h * 0.76,
        x + w - 10,
        y + h * 0.24,
        18,
        style.accent,
        style.accent2,
        t60 * 1.4,
        0.64
      );

      // Monumental Kazimierz Heraldic Knight Crest centerpiece
      drawHeraldicKnightCrest(
        ctx,
        cx,
        cy + 4,
        r * (0.94 + audio.beatPulse * 0.06),
        style.accent,
        style.accent2,
        style.ink,
        t60,
        0.92
      );
      break;
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Camera-Anchored Infinite Plane 0 Far Architecture (Never Flies Off-Screen!)
// ---------------------------------------------------------------------------

export function renderCameraAnchoredFarPlane(
  ctx: CanvasRenderingContext2D,
  cam: ArkCameraState,
  style: ArkArtStyleSpec,
  chorusHub: { x: number; y: number; radius: number },
  t60: number,
  subBass: number,
  beatPulse: number,
  clipAlpha: number
): void {
  if (clipAlpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clipAlpha;

  const breath = 1 + subBass * 0.065 + beatPulse * 0.035;
  const tile = 1900;
  const baseCellX = Math.floor(cam.x / tile);
  const baseCellY = Math.floor(cam.y / tile);

  const farArch: string = style.farArchitecture;
  switch (farArch) {
    case "octahedron": {
      // V15 PRTS-01: Orbital telemetry armillary rings + floating Originium prism shards + 3D octahedra (zero giant square grid)
      drawOrbitalAstrolabeArc(
        ctx,
        cam.x,
        cam.y,
        1450 * breath,
        620 * breath,
        -0.22 + Math.sin(t60 * 0.08) * 0.05,
        style.accent2,
        style.accent,
        t60 * 0.5,
        0.24
      );
      drawShatteredPrismShards(
        ctx,
        cam.x,
        cam.y,
        1320,
        740,
        style.accent2,
        style.accent,
        t60 * 0.6,
        beatPulse,
        12,
        19,
        0.28
      );

      const wire = hexToRgba(style.muted, 0.3);
      const acc = hexToRgba(style.accent2, 0.38);
      for (let gx = baseCellX - 1; gx <= baseCellX + 1; gx += 1) {
        for (let gy = baseCellY - 1; gy <= baseCellY + 1; gy += 1) {
          const h = hash2D(gx * 19 + 3, gy * 37 + 11);
          if (h < 0.32 && !(gx === 0 && gy === 0)) continue;
          const cx = (gx + 0.5) * tile + (h - 0.5) * 320;
          const cy = (gy + 0.5) * tile + (hash2D(gx, gy) - 0.5) * 260;
          const radius = (260 + h * 160) * breath;
          const speed = (gx + gy) % 2 === 0 ? 0.22 : -0.18;

          // Sweeping orbital astrolabe halo around each Originium monolith
          drawOrbitalAstrolabeArc(
            ctx,
            cx,
            cy,
            radius * 1.55,
            radius * 0.72,
            h * 1.2 - 0.6,
            style.muted,
            style.accent,
            t60 * 0.4 + h * 3,
            0.22
          );

          drawOriginiumOctahedron3D(
            ctx,
            cx,
            cy,
            radius,
            t60 * speed + h * 2,
            t60 * speed * 1.3 + gy,
            gx * 0.4,
            wire,
            acc,
            0.88
          );
        }
      }
      break;
    }

    case "orbital-rings": {
      // V15 RL-02: Linked constellation star-flares (zero square fillRect stars) + armillary astrolabes + dual horizon
      const starCell = 720;
      const sx0 = Math.floor(cam.x / starCell);
      const sy0 = Math.floor(cam.y / starCell);
      for (let gx = sx0 - 2; gx <= sx0 + 2; gx += 1) {
        for (let gy = sy0 - 2; gy <= sy0 + 2; gy += 1) {
          let prevHero: readonly [number, number] | null = null;
          for (let k = 0; k < 7; k += 1) {
            const h1 = hash2D(gx * 41 + k * 13, gy * 73 + 7);
            const h2 = hash2D(gx * 29 + 11, gy * 53 + k * 19);
            const sx = (gx + h1) * starCell;
            const sy = (gy + h2) * starCell;
            const tier = k % 3;
            const twinkle = 0.6 + 0.4 * Math.sin(t60 * (1.1 + h1 * 1.4) + k * 2.1);
            if (tier === 0 && h1 > 0.45) {
              if (prevHero) {
                ctx.strokeStyle = hexToRgba(style.accent, 0.14);
                ctx.lineWidth = 0.85;
                ctx.beginPath();
                ctx.moveTo(prevHero[0], prevHero[1]);
                ctx.lineTo(sx, sy);
                ctx.stroke();
              }
              prevHero = [sx, sy];
              // Crisp 4-point diamond star flare
              const sr = (4.8 + h2 * 4.5) * twinkle;
              ctx.fillStyle = hexToRgba(h2 > 0.5 ? style.accent : style.accent2, 0.65 * twinkle);
              ctx.beginPath();
              ctx.moveTo(sx, sy - sr);
              ctx.lineTo(sx + sr * 0.28, sy - sr * 0.28);
              ctx.lineTo(sx + sr, sy);
              ctx.lineTo(sx + sr * 0.28, sy + sr * 0.28);
              ctx.lineTo(sx, sy + sr);
              ctx.lineTo(sx - sr * 0.28, sy + sr * 0.28);
              ctx.lineTo(sx - sr, sy);
              ctx.lineTo(sx - sr * 0.28, sy - sr * 0.28);
              ctx.closePath();
              ctx.fill();
            } else if (tier === 1) {
              ctx.fillStyle = hexToRgba(style.ink, (0.34 + h1 * 0.22) * twinkle);
              ctx.beginPath();
              ctx.arc(sx, sy, 1.4 + h2 * 1.1, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.fillStyle = hexToRgba(style.muted, 0.26 * twinkle);
              ctx.beginPath();
              ctx.arc(sx, sy, 0.9, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      for (let gx = baseCellX - 1; gx <= baseCellX + 1; gx += 1) {
        for (let gy = baseCellY - 1; gy <= baseCellY + 1; gy += 1) {
          if ((gx + gy) % 2 !== 0) continue;
          const cx = (gx + 0.5) * tile;
          const cy = (gy + 0.5) * tile;
          drawOrbitalAstrolabeArc(
            ctx,
            cx,
            cy,
            680 * breath,
            310 * breath,
            0.28 + t60 * 0.03,
            style.accent,
            style.accent2,
            t60 * 0.45 + gx,
            0.3
          );
          drawOrbitalAstrolabeArc(
            ctx,
            cx,
            cy,
            960 * breath,
            440 * breath,
            -0.36 - t60 * 0.025,
            style.accent2,
            style.ink,
            t60 * 0.32 + gy,
            0.2
          );
          drawConstellationEphemeris(
            ctx,
            cx,
            cy,
            260 * breath,
            style.ink,
            style.accent,
            style.accent2,
            t60 * 0.5,
            0.22
          );
        }
      }
      ctx.strokeStyle = hexToRgba(style.accent, 0.3);
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(cam.x, cam.y + 3780, 3200 * breath, Math.PI * 1.28, Math.PI * 1.72);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(style.accent2, 0.18);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cam.x, cam.y + 3810, 3200 * breath, Math.PI * 1.28, Math.PI * 1.72);
      ctx.stroke();
      drawCelestialPhaseStrip(ctx, cam.x, cam.y + 420, 560, style.ink, style.accent, t60, 0.32);
      break;
    }

    case "redacted-archive": {
      // V15 BBL-03: Sunlit library shafts + organic handmade deckle folios + botanical copperplate etchings + silk ribbons (ZERO floating grey fillRect bars!)
      for (let b = -2; b <= 2; b += 1) {
        const bx = cam.x + b * 780;
        ctx.fillStyle = hexToRgba(style.bg, 0.34);
        ctx.beginPath();
        ctx.moveTo(bx - 120, cam.y - 1600);
        ctx.lineTo(bx + 120, cam.y - 1600);
        ctx.lineTo(bx + 420, cam.y + 1800);
        ctx.lineTo(bx - 60, cam.y + 1800);
        ctx.closePath();
        ctx.fill();
      }
      for (let gx = baseCellX - 1; gx <= baseCellX + 1; gx += 1) {
        for (let gy = baseCellY - 1; gy <= baseCellY + 1; gy += 1) {
          const cx = gx * tile;
          const cy = gy * tile;
          drawOrganicDeckleSilhouette(
            ctx,
            cx - 520,
            cy - 320,
            1040,
            640,
            hexToRgba(style.surface, 0.44),
            hexToRgba(style.ink, 0.12),
            gx * 29 + gy * 47,
            1
          );
          // Delicate archival guilloché rosette seal
          drawGuillocheRosette(
            ctx,
            cx + 320,
            cy + 140,
            110 * breath,
            style.accent,
            style.ink,
            t60 * 0.25,
            0.22
          );
          drawBotanicalEtchingVignette(
            ctx,
            cx - 210,
            cy + 18,
            230,
            style.ink,
            style.accent,
            gx * 19 + gy * 37,
            0.28
          );
          drawFlowingSilkRibbon(
            ctx,
            cx - 680,
            cy + 40,
            cx + 680,
            cy - 40,
            42,
            style.accent,
            style.ink,
            t60 * 0.45,
            0.2
          );
          drawCalligraphicBrushDivider(
            ctx,
            cx,
            cy - 210,
            640,
            style.ink,
            style.accent,
            t60 * 0.4 + gx,
            0.2
          );
        }
      }
      break;
    }

    case "holo-grid": {
      // V15 EF-04: Sculpted crystalline obelisk spires + orbiting prism shards + curved horizon radar sweeps (zero raw fillRect pillars)
      const horizonY = cam.y - 240;
      const floorBottom = cam.y + 1650;

      // Sweeping curved industrial telemetry horizon arcs instead of flat wireframe grid
      for (let arc = 0; arc < 4; arc += 1) {
        ctx.strokeStyle = hexToRgba(
          arc % 2 === 0 ? style.accent2 : style.muted,
          0.16 - arc * 0.025
        );
        ctx.lineWidth = arc === 0 ? 1.8 : 1.0;
        ctx.beginPath();
        ctx.ellipse(
          cam.x,
          horizonY + 120 + arc * 210,
          2400 + arc * 420,
          190 + arc * 110,
          0,
          0,
          Math.PI
        );
        ctx.stroke();
      }

      // Subtle perspective rays converging cleanly toward horizon
      const startLineX = Math.floor((cam.x - 3200) / 520) * 520;
      ctx.strokeStyle = hexToRgba(style.accent2, 0.13);
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      for (let i = 0; i <= 12; i += 1) {
        const lx = startLineX + i * 520;
        const spread = (lx - cam.x) * 2.0;
        ctx.moveTo(lx, horizonY);
        ctx.lineTo(cam.x + spread, floorBottom);
      }
      ctx.stroke();

      // Streaming overhead chevron gantry
      const chevShift = (((t60 * 140) % 240) + 240) % 240;
      ctx.strokeStyle = hexToRgba(style.accent, 0.22);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let cx = cam.x - 2400 + chevShift; cx <= cam.x + 2400; cx += 240) {
        ctx.moveTo(cx - 42, horizonY - 120);
        ctx.lineTo(cx, horizonY - 82);
        ctx.lineTo(cx - 42, horizonY - 44);
      }
      ctx.stroke();

      // Faceted crystalline diamond obelisk spires + orbiting prism shards
      for (let gx = baseCellX - 1; gx <= baseCellX + 1; gx += 1) {
        const px = gx * tile + 420;
        const spireH = 340 * breath;
        const topY = horizonY - spireH;
        ctx.fillStyle = hexToRgba(style.accent, 0.13);
        ctx.strokeStyle = hexToRgba(style.accent2, 0.3);
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(px, topY);
        ctx.lineTo(px + 38, horizonY - spireH * 0.25);
        ctx.lineTo(px, horizonY + 12);
        ctx.lineTo(px - 38, horizonY - spireH * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Central illuminated ridge spine
        ctx.beginPath();
        ctx.moveTo(px, topY);
        ctx.lineTo(px, horizonY + 12);
        ctx.stroke();
      }
      drawShatteredPrismShards(
        ctx,
        cam.x,
        cam.y,
        1420,
        780,
        style.accent,
        style.accent2,
        t60 * 0.55,
        beatPulse,
        14,
        37,
        0.34
      );
      break;
    }

    case "noir-curtain": {
      // V15 SRC-04: Dramatic Venetian shadow shafts + ornate Baroque opera arch + crimson silk slash + rose etching (ZERO chunky sprocket fillRect blocks!)
      const span = 3400;
      const startIdx = Math.floor((cam.x - span) / 360);
      const endIdx = Math.ceil((cam.x + span) / 360);
      ctx.fillStyle = hexToRgba(style.ink, 0.042);
      for (let i = startIdx; i <= endIdx; i += 1) {
        const sx = i * 360 + Math.sin(t60 * 0.15) * 28;
        ctx.beginPath();
        ctx.moveTo(sx, cam.y - span * 0.5);
        ctx.lineTo(sx + 108, cam.y - span * 0.5);
        ctx.lineTo(sx - span * 0.55 + 108, cam.y + span * 0.5);
        ctx.lineTo(sx - span * 0.55, cam.y + span * 0.5);
        ctx.closePath();
        ctx.fill();
      }

      const spotX = cam.x + Math.sin(t60 * 0.22) * 520;
      ctx.fillStyle = hexToRgba(style.accent2, 0.048);
      ctx.beginPath();
      ctx.moveTo(spotX - 180, cam.y - 1600);
      ctx.lineTo(spotX + 180, cam.y - 1600);
      ctx.lineTo(spotX + 740, cam.y + 1600);
      ctx.lineTo(spotX - 480, cam.y + 1600);
      ctx.closePath();
      ctx.fill();

      drawBaroqueScrollArch(
        ctx,
        cam.x,
        cam.y - 60,
        2400 * breath,
        1720 * breath,
        style.accent2,
        style.accent,
        t60 * 0.3,
        0.2
      );
      drawFlowingSilkRibbon(
        ctx,
        cam.x - 1850,
        cam.y + 920,
        cam.x + 1850,
        cam.y - 920,
        120 * breath,
        style.accent,
        style.accent2,
        t60 * 0.45,
        0.3 + beatPulse * 0.14
      );
      drawBotanicalEtchingVignette(
        ctx,
        cam.x + 760,
        cam.y - 260,
        320 * breath,
        style.accent2,
        style.accent,
        44,
        0.22
      );
      break;
    }

    case "topo-contours": {
      // V15 YAN-05: Painterly 青绿山水 layered ridges + organic sumi-e ink-wash cloud ribbons + authentic 祥云 scrolls (ZERO flat mist fillRect or square strokeRect!)
      for (let layer = 0; layer < 4; layer += 1) {
        const ridgeY = cam.y + (layer - 1.2) * 340;
        const x0 = cam.x - 3200;
        const x1 = cam.x + 3200;
        ctx.fillStyle = hexToRgba(
          layer % 2 === 0 ? style.accent2 : style.ink,
          0.055 + layer * 0.018
        );
        ctx.beginPath();
        ctx.moveTo(x0, cam.y + 2200);
        for (let px = x0; px <= x1; px += 140) {
          const h =
            Math.sin(px * 0.0022 + layer * 1.4) * 155 + Math.cos(px * 0.0051 - layer * 0.9) * 68;
          ctx.lineTo(px, ridgeY + h);
        }
        ctx.lineTo(x1, cam.y + 2200);
        ctx.closePath();
        ctx.fill();

        // Fine gilded mineral-pigment ridge crest line
        ctx.strokeStyle = hexToRgba(layer % 2 === 0 ? style.danger : style.accent2, 0.22);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let px = x0; px <= x1; px += 140) {
          const h =
            Math.sin(px * 0.0022 + layer * 1.4) * 155 + Math.cos(px * 0.0051 - layer * 0.9) * 68;
          if (px === x0) ctx.moveTo(px, ridgeY + h);
          else ctx.lineTo(px, ridgeY + h);
        }
        ctx.stroke();

        // Organic layered sumi-e cloud mist ribbon replacing flat solid fog bar
        drawInkWashCloudRibbon(
          ctx,
          x0,
          ridgeY + 30 + Math.sin(t60 * 0.18 + layer) * 28,
          6400,
          210,
          style.accent2,
          style.danger,
          t60 * 0.35 + layer,
          layer * 13 + 7,
          0.42
        );
      }

      // Authentic Chinese cloud-scrolls & organic contour rings (zero square strokeRect)
      for (let gx = baseCellX - 1; gx <= baseCellX + 1; gx += 1) {
        for (let gy = baseCellY - 1; gy <= baseCellY + 1; gy += 1) {
          const px = (gx + 0.5) * tile;
          const py = (gy + 0.5) * tile;
          drawChineseCloudScroll(
            ctx,
            px - 180,
            py - 260,
            2.4,
            style.accent2,
            0.28,
            (gx + gy) % 2 !== 0
          );

          for (let ring = 1; ring <= 4; ring += 1) {
            const rad = 185 * ring * (ring === 4 ? breath : 1);
            ctx.strokeStyle =
              ring % 2 === 0 ? hexToRgba(style.accent2, 0.24) : hexToRgba(style.muted, 0.14);
            ctx.lineWidth = ring % 2 === 0 ? 1.5 : 0.95;
            ctx.beginPath();
            for (let s = 0; s <= 36; s += 1) {
              const theta = (s / 36) * Math.PI * 2;
              const n =
                1 + 0.12 * Math.sin(theta * 3 + gx + ring) + 0.06 * Math.cos(theta * 5 + gy);
              const rx = px + Math.cos(theta) * rad * n;
              const ry = py + Math.sin(theta) * rad * 0.72 * n;
              if (s === 0) ctx.moveTo(rx, ry);
              else ctx.lineTo(rx, ry);
            }
            ctx.closePath();
            ctx.stroke();
          }
        }
      }
      break;
    }

    case "stained-glass-cathedral": {
      // V15 LTR-06: Monumental soaring Gothic nave vaults + intricate multi-ring rose tracery + golden sunlit shafts (light-safe)
      for (let gx = baseCellX - 1; gx <= baseCellX + 1; gx += 1) {
        for (let gy = baseCellY - 1; gy <= baseCellY + 1; gy += 1) {
          if ((gx + gy) % 2 !== 0) continue;
          const cx = (gx + 0.5) * tile;
          const cy = (gy + 0.5) * tile;
          const rad = 640 * breath;

          // Soaring sunlit golden clerestory shafts (strictly source-over, light-safe)
          for (let ray = -2; ray <= 2; ray += 1) {
            const beamOffset = ray * rad * 0.34;
            ctx.fillStyle = hexToRgba(style.accent, 0.036 + (2 - Math.abs(ray)) * 0.01);
            ctx.beginPath();
            ctx.moveTo(cx + beamOffset * 0.22, cy - rad * 1.4);
            ctx.lineTo(cx + beamOffset - rad * 0.18, cy + rad * 1.25);
            ctx.lineTo(cx + beamOffset + rad * 0.18, cy + rad * 1.25);
            ctx.closePath();
            ctx.fill();
          }

          // Ornate Gothic pointed cathedral arch with pierced quatrefoil oculus
          drawGothicPointedArchTracery(
            ctx,
            cx,
            cy - rad * 1.24,
            rad * 1.88,
            rad * 2.4,
            style.accent,
            style.accent2,
            t60 * 0.35,
            0.32
          );

          // Monumental rotating Gothic Rose Window tracery in the nave apse
          drawGothicRoseTracery(
            ctx,
            cx,
            cy - rad * 0.08,
            rad * 0.78,
            style.ink,
            style.accent,
            style.accent2,
            t60 * 0.18,
            0.26
          );
        }
      }
      break;
    }

    case "abyssal-sonar": {
      // V15 AEG-07: Smooth sculpted abyssal trench curves + bioluminescent silk caustic curtains + nautical astrolabe compass
      // Smooth undulating abyssal trench floor silhouettes (zero cartoon zig-zag)
      for (let tier = 0; tier < 2; tier += 1) {
        const baseY = cam.y + 620 + tier * 240;
        ctx.fillStyle = hexToRgba(tier === 0 ? style.accent2 : style.ink, 0.055 + tier * 0.03);
        ctx.beginPath();
        const x0 = cam.x - 3200;
        const x1 = cam.x + 3200;
        ctx.moveTo(x0, cam.y + 2000);
        for (let px = x0; px <= x1; px += 180) {
          const ridge =
            Math.sin(px * 0.0017 + tier * 1.9) * 210 + Math.cos(px * 0.0039 - tier) * 85;
          ctx.lineTo(px, baseY - ridge);
        }
        ctx.lineTo(x1, cam.y + 2000);
        ctx.closePath();
        ctx.fill();
      }

      // Flowing bioluminescent underwater caustic silk curtains
      for (let c = 0; c < 3; c += 1) {
        drawFlowingSilkRibbon(
          ctx,
          cam.x - 2800,
          cam.y - 420 + c * 320,
          cam.x + 2800,
          cam.y - 280 + c * 320,
          115 * breath,
          c % 2 === 0 ? style.accent : style.accent2,
          style.ink,
          t60 * 0.45 + c * 1.4,
          0.24 - c * 0.04
        );
      }

      // Descending deep-sea caustic shafts
      for (let b = -3; b <= 3; b += 1) {
        const bx = cam.x + b * 680 + Math.sin(t60 * 0.22 + b) * 90;
        ctx.fillStyle = hexToRgba(style.accent, 0.038 + (b % 2 === 0 ? 0.016 : 0));
        ctx.beginPath();
        ctx.moveTo(bx - 90, cam.y - 1600);
        ctx.lineTo(bx + 90, cam.y - 1600);
        ctx.lineTo(bx + 360, cam.y + 1800);
        ctx.lineTo(bx - 210, cam.y + 1800);
        ctx.closePath();
        ctx.fill();
      }
      for (let gx = baseCellX - 1; gx <= baseCellX + 1; gx += 1) {
        for (let gy = baseCellY - 1; gy <= baseCellY + 1; gy += 1) {
          if ((gx + gy) % 2 !== 0) continue;
          const cx = (gx + 0.5) * tile;
          const cy = (gy + 0.5) * tile;
          drawOrbitalAstrolabeArc(
            ctx,
            cx,
            cy,
            680 * breath,
            680 * breath,
            t60 * 0.06,
            style.accent,
            style.accent2,
            t60 * 0.4,
            0.24
          );
          ctx.strokeStyle = hexToRgba(style.accent, 0.26);
          ctx.lineWidth = 1.1;
          for (let bb = 0; bb < 4; bb += 1) {
            const byOff = ((t60 * 65 + bb * 380 + gy * 210) % 1400) - 700;
            ctx.beginPath();
            ctx.arc(cx + (bb - 1.5) * 240, cy - byOff, 8 + bb * 3, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
      const sonarX = Math.abs(cam.x - chorusHub.x) < 2800 ? chorusHub.x : cam.x;
      const sonarY = Math.abs(cam.y - chorusHub.y) < 2800 ? chorusHub.y : cam.y;
      const ang = t60 * 0.42;
      ctx.fillStyle = hexToRgba(style.accent, 0.085);
      ctx.beginPath();
      ctx.moveTo(sonarX, sonarY);
      ctx.arc(sonarX, sonarY, 1300 * breath, ang, ang + 0.42);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "glacier-peaks": {
      // V15 KJR-08: Sculpted layered Karlan alpine snow ridges + organic valley mist ribbons + prayer flags + giant dendritic crystal (light-safe)
      for (let layer = 0; layer < 3; layer += 1) {
        const ridgeY = cam.y + (layer - 0.5) * 400;
        const x0 = cam.x - 3200;
        const x1 = cam.x + 3200;
        ctx.fillStyle = hexToRgba(layer === 0 ? style.accent : style.ink, 0.052 + layer * 0.022);
        ctx.beginPath();
        ctx.moveTo(x0, cam.y + 2200);
        for (let px = x0; px <= x1; px += 160) {
          const peak =
            -Math.pow(Math.abs(Math.sin(px * 0.0014 + layer * 1.35)), 1.35) * 310 -
            Math.cos(px * 0.0038 - layer) * 55;
          ctx.lineTo(px, ridgeY + peak);
        }
        ctx.lineTo(x1, cam.y + 2200);
        ctx.closePath();
        ctx.fill();

        // Crisp glacial snow-crest contour highlight
        ctx.strokeStyle = hexToRgba(style.accent, 0.24 - layer * 0.04);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let px = x0; px <= x1; px += 160) {
          const peak =
            -Math.pow(Math.abs(Math.sin(px * 0.0014 + layer * 1.35)), 1.35) * 310 -
            Math.cos(px * 0.0038 - layer) * 55;
          if (px === x0) ctx.moveTo(px, ridgeY + peak);
          else ctx.lineTo(px, ridgeY + peak);
        }
        ctx.stroke();

        // Organic valley snow-mist cloud ribbon
        drawInkWashCloudRibbon(
          ctx,
          x0,
          ridgeY - 10,
          6400,
          180,
          style.accent,
          style.accent2,
          t60 * 0.35 + layer * 0.9,
          layer * 17 + 5,
          0.3
        );
      }

      drawPrayerFlagGarland(
        ctx,
        cam.x - 1650,
        cam.y - 660,
        cam.x + 1650,
        cam.y - 700,
        290,
        [style.accent2, style.accent, style.ink],
        t60,
        0.38
      );

      drawDendriticSnowCrystal(
        ctx,
        cam.x + 420,
        cam.y - 360,
        460 * breath,
        style.accent,
        t60 * 0.03,
        0.28
      );
      break;
    }

    case "clockwork-cathedral": {
      // VIC-09: Counter-rotating toothed brass gear trains + V13 Baroque scroll arch + velvet proscenium curtains
      for (let gx = baseCellX - 1; gx <= baseCellX + 1; gx += 1) {
        for (let gy = baseCellY - 1; gy <= baseCellY + 1; gy += 1) {
          if ((gx + gy) % 2 !== 0) continue;
          const cx = (gx + 0.5) * tile;
          const cy = (gy + 0.5) * tile;
          const rad = 580 * breath;
          ctx.strokeStyle = hexToRgba(style.accent, 0.2);
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx, cy, rad * 0.62, 0, Math.PI * 2);
          ctx.stroke();
          const spin = t60 * 0.08 * ((gx + gy) % 4 === 0 ? 1 : -1);
          ctx.beginPath();
          for (let i = 0; i < 16; i += 1) {
            const a = (i / 16) * Math.PI * 2 + spin;
            ctx.moveTo(cx + Math.cos(a) * rad * 0.88, cy + Math.sin(a) * rad * 0.88);
            ctx.lineTo(cx + Math.cos(a) * rad * 1.06, cy + Math.sin(a) * rad * 1.06);
          }
          ctx.stroke();
          // Meshing secondary counter-rotating brass pinion with gear teeth
          const pinX = cx + rad * 1.32;
          const pinY = cy - rad * 0.42;
          const pinR = rad * 0.36;
          ctx.strokeStyle = hexToRgba(style.accent, 0.16);
          ctx.beginPath();
          ctx.arc(pinX, pinY, pinR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          for (let i = 0; i < 10; i += 1) {
            const a = (i / 10) * Math.PI * 2 - spin * 2.2;
            ctx.moveTo(pinX + Math.cos(a) * pinR * 0.84, pinY + Math.sin(a) * pinR * 0.84);
            ctx.lineTo(pinX + Math.cos(a) * pinR * 1.12, pinY + Math.sin(a) * pinR * 1.12);
          }
          ctx.stroke();
        }
      }
      // Monumental Art-Nouveau Baroque scroll arch & royal opera velvet proscenium drape
      drawBaroqueScrollArch(
        ctx,
        cam.x,
        cam.y - 40,
        2800 * breath,
        2100 * breath,
        style.accent,
        style.accent2,
        t60,
        0.22
      );
      drawVelvetProsceniumDrape(
        ctx,
        cam.x - 2400,
        cam.y - 1450,
        4800,
        2900,
        style.accent2,
        style.accent,
        t60,
        0.24
      );
      break;
    }

    case "boreal-aurora": {
      // SAM-10: Multi-ribbon aurora silk curtains + V13 flowing boreal ribbons + carved rune monoliths
      for (let b = 0; b < 3; b += 1) {
        const yBase = cam.y - 520 + b * 260;
        drawFlowingSilkRibbon(
          ctx,
          cam.x - 3000,
          yBase,
          cam.x + 3000,
          yBase + (b % 2 === 0 ? 120 : -120),
          165 * breath,
          b % 2 === 0 ? style.accent : style.accent2,
          b % 2 === 0 ? style.accent2 : style.accent,
          t60 * 0.4 + b * 1.1,
          0.34 - b * 0.05
        );
      }
      // Vertical aurora curtain silk striations
      ctx.strokeStyle = hexToRgba(style.accent, 0.075);
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (let sx = -2200; sx <= 2200; sx += 260) {
        const ax = cam.x + sx + Math.sin(t60 * 0.2 + sx * 0.003) * 40;
        const ay = cam.y - 520 + Math.sin(ax * 0.0018 + t60 * 0.25) * 160;
        ctx.moveTo(ax, ay - 220);
        ctx.lineTo(ax, ay + 240);
      }
      ctx.stroke();
      // Carved vertical rune totem monolith silhouettes
      ctx.strokeStyle = hexToRgba(style.accent, 0.18);
      ctx.lineWidth = 2.0;
      for (let gx = baseCellX - 1; gx <= baseCellX + 1; gx += 1) {
        const tx = gx * tile + 520;
        const ty = cam.y + 280;
        ctx.beginPath();
        ctx.moveTo(tx, ty - 340);
        ctx.lineTo(tx, ty + 340);
        ctx.moveTo(tx - 60, ty - 140);
        ctx.lineTo(tx, ty - 220);
        ctx.lineTo(tx + 60, ty - 140);
        ctx.moveTo(tx - 50, ty + 40);
        ctx.lineTo(tx, ty - 40);
        ctx.lineTo(tx + 50, ty + 40);
        ctx.stroke();
      }
      break;
    }

    case "arena-beams": {
      // KZM-11: Crossing arena spotlights + stadium gantry truss + suspended heraldic knight crests
      const sweep = Math.sin(t60 * 0.35) * 420;
      ctx.fillStyle = hexToRgba(style.accent, 0.065 + beatPulse * 0.03);
      ctx.beginPath();
      ctx.moveTo(cam.x - 1800, cam.y + 1600);
      ctx.lineTo(cam.x - 200 + sweep, cam.y - 1600);
      ctx.lineTo(cam.x + 480 + sweep, cam.y - 1600);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = hexToRgba(style.accent2, 0.055 + beatPulse * 0.025);
      ctx.beginPath();
      ctx.moveTo(cam.x + 1800, cam.y + 1600);
      ctx.lineTo(cam.x - 480 - sweep, cam.y - 1600);
      ctx.lineTo(cam.x + 200 - sweep, cam.y - 1600);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = hexToRgba(style.muted, 0.14);
      ctx.lineWidth = 1.6;
      const trussY = cam.y - 820;
      ctx.beginPath();
      ctx.moveTo(cam.x - 2800, trussY);
      ctx.lineTo(cam.x + 2800, trussY);
      ctx.moveTo(cam.x - 2800, trussY + 90);
      ctx.lineTo(cam.x + 2800, trussY + 90);
      for (let tx = -2400; tx <= 2400; tx += 180) {
        ctx.moveTo(cam.x + tx, trussY);
        ctx.lineTo(cam.x + tx + 90, trussY + 90);
        ctx.lineTo(cam.x + tx + 180, trussY);
      }
      ctx.stroke();

      // Suspended Kazimierz Heraldic Knight Crests anchored beneath arena gantry + V12 kinetic focus burst
      drawKineticSpeedBurst(
        ctx,
        cam.x,
        cam.y - 120,
        460,
        1350 * breath,
        style.accent,
        style.accent2,
        t60,
        clamp(beatPulse * 0.75 + subBass * 0.25, 0, 1),
        0.16
      );
      for (let gx = baseCellX - 1; gx <= baseCellX + 1; gx += 1) {
        const crestX = (gx + 0.5) * tile;
        drawHeraldicKnightCrest(
          ctx,
          crestX,
          trussY + 340,
          175 * breath,
          style.accent,
          style.accent2,
          style.ink,
          t60,
          0.22
        );
      }
      break;
    }
  }

  // Breathing volumetric light shafts / horizon beacons across Plane 0 (strictly light-safe source-over)
  ctx.globalCompositeOperation = "source-over";
  const shaftShift = Math.sin(t60 * 0.24) * 180;
  const shaftAlpha = (style.isLight ? 0.032 : 0.026) * (0.8 + subBass * 0.35 + beatPulse * 0.25);
  ctx.fillStyle = hexToRgba(style.isLight ? style.bg : style.accent, shaftAlpha);
  ctx.beginPath();
  ctx.moveTo(cam.x - 560 + shaftShift, cam.y - 1600);
  ctx.lineTo(cam.x - 160 + shaftShift, cam.y - 1600);
  ctx.lineTo(cam.x + 520 + shaftShift, cam.y + 1800);
  ctx.lineTo(cam.x - 120 + shaftShift, cam.y + 1800);
  ctx.closePath();
  ctx.fill();

  const horizonPulse = 0.24 + beatPulse * 0.24;
  const beaconR = 4.5 + beatPulse * 3.5;
  ctx.fillStyle = hexToRgba(style.accent2, horizonPulse * (style.isLight ? 0.22 : 0.35));
  ctx.beginPath();
  ctx.arc(cam.x + 920, cam.y + 420, beaconR, 0, Math.PI * 2);
  ctx.moveTo(cam.x - 920 + beaconR, cam.y - 420);
  ctx.arc(cam.x - 920, cam.y - 420, beaconR, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 12-Style Differentiated Plane 1 Midground Grids & Isolated T0 Watermarks
// ---------------------------------------------------------------------------

const YAN_POETIC_GLYPHS = ["禾", "岁", "荒", "霖", "丰", "原", "疆", "谷"] as const;

export function renderStyleMidPlane(
  ctx: CanvasRenderingContext2D,
  cam: ArkCameraState,
  effectiveScale: number,
  width: number,
  height: number,
  style: ArkArtStyleSpec,
  watermarks: readonly ArkSectorWatermark[],
  blueprintDensity: number,
  clipAlpha: number
): void {
  if (clipAlpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clipAlpha;

  const density = clamp(blueprintDensity, 0.2, 1.8);
  const halfW = (width * 0.65) / Math.max(0.05, effectiveScale);
  const halfH = (height * 0.65) / Math.max(0.05, effectiveScale);

  const frameKind: string = style.frameKind;
  switch (frameKind) {
    case "siracusa-noir": {
      // V15 SRC-04: Pure 35mm cinema depth — delicate crimson silk diagonal + faint Baroque theatre arch (zero grid!)
      drawFlowingSilkRibbon(
        ctx,
        cam.x - halfW,
        cam.y + halfH * 0.52,
        cam.x + halfW,
        cam.y - halfH * 0.52,
        54,
        style.accent,
        style.accent2,
        0,
        0.18 * density
      );
      drawBaroqueScrollArch(
        ctx,
        Math.round(cam.x / 1400) * 1400,
        Math.round(cam.y / 1400) * 1400,
        880,
        640,
        style.accent2,
        style.accent,
        0,
        0.13 * density
      );
      break;
    }

    case "apollo-orbital": {
      // V15 RL-02: Celestial armillary astrolabe arcs + subtle star-chart ephemeris rings (zero plain crosshairs!)
      const tile = 1200;
      const cx0 = Math.floor(cam.x / tile) * tile;
      const cy0 = Math.floor(cam.y / tile) * tile;
      for (let gx = -1; gx <= 1; gx += 1) {
        for (let gy = -1; gy <= 1; gy += 1) {
          if ((gx + gy) % 2 !== 0) continue;
          const rx = cx0 + gx * tile;
          const ry = cy0 + gy * tile;
          drawOrbitalAstrolabeArc(
            ctx,
            rx,
            ry,
            560,
            240,
            -0.32 + (gx + gy) * 0.14,
            style.accent,
            style.accent2,
            0,
            0.22 * density
          );
          drawConstellationEphemeris(
            ctx,
            rx,
            ry,
            300,
            style.ink,
            style.accent,
            style.accent2,
            0,
            0.14 * density
          );
        }
      }
      break;
    }

    case "babel-folio": {
      // V15 BBL-03: Delicate botanical copperplate etching + archival guilloché rosettes + crimson calligraphy rule (zero notebook paper lines!)
      const tile = 1250;
      const cx0 = Math.round(cam.x / tile) * tile;
      const cy0 = Math.round(cam.y / tile) * tile;
      drawBotanicalEtchingVignette(
        ctx,
        cx0 - 340,
        cy0 - 120,
        240,
        style.ink,
        style.accent,
        13,
        0.18 * density
      );
      drawGuillocheRosette(
        ctx,
        cx0 + 360,
        cy0 + 160,
        180,
        style.accent,
        style.ink,
        0,
        0.15 * density
      );
      drawCalligraphicBrushDivider(
        ctx,
        cx0,
        cy0 - 320,
        780,
        style.ink,
        style.accent,
        0,
        0.2 * density
      );
      break;
    }

    case "yan-cartography": {
      // V15 YAN-05: Organic Chinese cloud-scrolls + flowing celadon silk contours (ZERO CAD square grid!)
      const tile = 1300;
      const cx0 = Math.round(cam.x / tile) * tile;
      const cy0 = Math.round(cam.y / tile) * tile;
      drawChineseCloudScroll(ctx, cx0 - 320, cy0 - 220, 2.8, style.accent2, 0.24 * density, false);
      drawChineseCloudScroll(ctx, cx0 + 340, cy0 + 240, 2.4, style.danger, 0.2 * density, true);
      drawFlowingSilkRibbon(
        ctx,
        cam.x - halfW,
        cy0 + 140,
        cam.x + halfW,
        cy0 - 140,
        68,
        style.accent2,
        style.danger,
        0,
        0.16 * density
      );
      break;
    }

    case "laterano-liturgical": {
      // V15 LTR-06: Delicate concentric Gothic rose-window filigree + arched gilded meridian curves (zero raw 16 straight spokes!)
      const hubX = Math.round(cam.x / 1400) * 1400;
      const hubY = Math.round(cam.y / 1400) * 1400;
      drawGothicRoseTracery(
        ctx,
        hubX,
        hubY,
        460,
        style.ink,
        style.accent,
        style.accent2,
        0,
        0.18 * density
      );
      drawGothicPointedArchTracery(
        ctx,
        hubX,
        hubY - 560,
        920,
        1120,
        style.accent,
        style.accent2,
        0,
        0.15 * density
      );
      break;
    }

    case "aegir-abyssal": {
      // V15 AEG-07: Undulating abyssal isobath wave curves + nautical sonar astrolabe arc (ZERO CAD square grid!)
      const step = 220;
      const startY = Math.floor((cam.y - halfH) / step) * step;
      const endY = cam.y + halfH;
      ctx.strokeStyle = hexToRgba(style.accent, 0.14 * density);
      ctx.lineWidth = 1.0;
      for (let gy = startY; gy <= endY; gy += step) {
        ctx.beginPath();
        ctx.moveTo(cam.x - halfW, gy);
        ctx.bezierCurveTo(
          cam.x - halfW * 0.35,
          gy - 48,
          cam.x + halfW * 0.35,
          gy + 48,
          cam.x + halfW,
          gy
        );
        ctx.stroke();
      }
      const cx0 = Math.round(cam.x / 1300) * 1300;
      const cy0 = Math.round(cam.y / 1300) * 1300;
      drawOrbitalAstrolabeArc(
        ctx,
        cx0,
        cy0,
        460,
        460,
        0.25,
        style.accent,
        style.accent2,
        0,
        0.18 * density
      );
      break;
    }

    case "kjerag-glacier": {
      // V15 KJR-08: Undulating alpine topographic snow-curves + delicate dendritic snow crystal watermarks (zero flat straight lines!)
      const step = 220;
      const startY = Math.floor((cam.y - halfH) / step) * step;
      const endY = cam.y + halfH;
      ctx.strokeStyle = hexToRgba(style.accent, 0.15 * density);
      ctx.lineWidth = 1.0;
      for (let gy = startY; gy <= endY; gy += step) {
        ctx.beginPath();
        ctx.moveTo(cam.x - halfW, gy);
        ctx.quadraticCurveTo(cam.x - halfW * 0.25, gy - 44, cam.x, gy + 12);
        ctx.quadraticCurveTo(cam.x + halfW * 0.25, gy + 44, cam.x + halfW, gy - 10);
        ctx.stroke();
      }
      const cx0 = Math.round(cam.x / 1300) * 1300;
      const cy0 = Math.round(cam.y / 1300) * 1300;
      drawDendriticSnowCrystal(ctx, cx0 - 300, cy0 - 160, 180, style.accent, 0.2, 0.16 * density);
      drawDendriticSnowCrystal(ctx, cx0 + 360, cy0 + 180, 140, style.accent2, 0.6, 0.14 * density);
      break;
    }

    case "victoria-brass": {
      // V15 VIC-09: Ornate Art-Nouveau Baroque scroll arch + guilloché engraving rosette + meshing brass gear silhouette
      const tile = 1300;
      const cx0 = Math.round(cam.x / tile) * tile;
      const cy0 = Math.round(cam.y / tile) * tile;
      drawGuillocheRosette(ctx, cx0, cy0, 260, style.accent, style.accent2, 0, 0.2 * density);
      drawPrecisionGearTrain(
        ctx,
        cx0 + 380,
        cy0 - 180,
        140,
        style.accent,
        style.accent2,
        0,
        0.16 * density
      );
      drawBaroqueScrollArch(
        ctx,
        cx0,
        cy0,
        880,
        620,
        style.accent,
        style.accent2,
        0,
        0.14 * density
      );
      break;
    }

    case "sami-aurora": {
      // V15 SAM-10: Dual-color flowing boreal aurora silk contours
      const step = 240;
      const startY = Math.floor((cam.y - halfH) / step) * step;
      const endY = cam.y + halfH;
      for (let gy = startY; gy <= endY; gy += step) {
        ctx.strokeStyle = hexToRgba(
          Math.abs(Math.round(gy / step)) % 2 === 0 ? style.accent : style.accent2,
          0.16 * density
        );
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(cam.x - halfW, gy);
        ctx.bezierCurveTo(
          cam.x - halfW * 0.3,
          gy - 70,
          cam.x + halfW * 0.3,
          gy + 70,
          cam.x + halfW,
          gy
        );
        ctx.stroke();
      }
      break;
    }

    case "kazimierz-arena": {
      // V15 KZM-11: Dynamic diagonal knight speed-burst focus lanes + heraldic crest watermark (ZERO square CAD grid!)
      const cx0 = Math.round(cam.x / 1300) * 1300;
      const cy0 = Math.round(cam.y / 1300) * 1300;
      drawKineticSpeedBurst(
        ctx,
        cx0,
        cy0,
        280,
        880,
        style.accent,
        style.accent2,
        0,
        0.45,
        0.14 * density
      );
      drawHeraldicKnightCrest(
        ctx,
        cx0,
        cy0,
        160,
        style.accent,
        style.accent2,
        style.ink,
        0,
        0.16 * density
      );
      break;
    }

    case "prts-tactical":
    case "endfield-industrial":
    default: {
      // V15 Whisper-subtle tactical datum lattice + sculptural orbital astrolabe + floating prism facets
      drawAdaptiveBlueprintGrid(
        ctx,
        cam.x,
        cam.y,
        effectiveScale,
        width,
        height,
        style,
        density * 0.32
      );
      const railAnchorX = Math.round(cam.x / 1024) * 1024;
      const railAnchorY = Math.round(cam.y / 1024) * 1024;
      drawOrbitalAstrolabeArc(
        ctx,
        railAnchorX,
        railAnchorY,
        460,
        210,
        -0.24,
        style.accent2,
        style.accent,
        0,
        0.2 * density
      );
      drawVernierCaliberRail(
        ctx,
        railAnchorX - 240,
        railAnchorY + 340,
        480,
        false,
        style.accent,
        style.muted,
        0,
        0.24 * density
      );
      break;
    }
  }

  // Numbered sector/latitude world grid coordinates at major intersections
  if (frameKind !== "siracusa-noir" && effectiveScale >= 0.25) {
    const coordStep = 1024;
    const cxStart = Math.floor((cam.x - halfW) / coordStep) * coordStep;
    const cyStart = Math.floor((cam.y - halfH) / coordStep) * coordStep;
    ctx.font = buildArkFont("MONO_DATA", 14 / Math.max(0.35, effectiveScale), 500);
    ctx.fillStyle = hexToRgba(style.muted, style.isLight ? 0.3 : 0.22);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    for (let gx = cxStart; gx <= cam.x + halfW; gx += coordStep) {
      for (let gy = cyStart; gy <= cam.y + halfH; gy += coordStep) {
        const ix = Math.round(gx / coordStep);
        const iy = Math.round(gy / coordStep);
        ctx.fillText(`${style.codePrefix}-${ix}:${iy}`, gx + 10, gy + 8);
      }
    }
  }

  // Style-Native Giant T0 Architectural Sector Watermarks (strictly isolated by styleId!)
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  for (let i = 0; i < watermarks.length; i += 1) {
    const wm = watermarks[i]!;
    const wmStyleId = (wm as { styleId?: number }).styleId;
    if (wmStyleId !== undefined && wmStyleId !== style.id) {
      continue;
    }
    if (Math.abs(wm.x - cam.x) > halfW + 1400 || Math.abs(wm.y - cam.y) > halfH + 900) {
      continue;
    }

    // Push Babel / paper watermarks strictly outside the central lyric zone (>= 180u) & keep subtle alpha <= 0.06
    let drawX = wm.x;
    let drawY = wm.y;
    if (frameKind === "babel-folio") {
      const dy = drawY - cam.y;
      if (Math.abs(dy) < 220) {
        drawY = cam.y + (dy >= 0 ? 240 : -380);
      }
      const dx = drawX - cam.x;
      if (Math.abs(dx) < 200) {
        drawX = cam.x + (dx >= 0 ? 220 : -620);
      }
    }

    if (frameKind === "yan-cartography") {
      // Giant Ma Shan Zheng brushstroke character watermark (`禾/岁/荒/霖...`)
      const glyph = YAN_POETIC_GLYPHS[i % YAN_POETIC_GLYPHS.length]!;
      ctx.font = buildArkFont("CJK_BRUSH", 300, 400);
      ctx.fillStyle = hexToRgba(style.ink, 0.055);
      ctx.fillText(glyph, drawX, drawY - 30);
      ctx.font = buildArkFont("CJK_ELEGANT", 24, 400);
      ctx.fillStyle = hexToRgba(style.accent2, 0.22);
      ctx.fillText(`卷 · ${wm.subtext}`, drawX + 12, drawY + 255);
    } else if (frameKind === "siracusa-noir") {
      ctx.font = buildArkFont("LATIN_EDITORIAL", ARK_TYPE_SCALE.T0, 700, true);
      ctx.fillStyle = hexToRgba(style.ink, 0.042);
      ctx.fillText(`ATTO ${i + 1} · ${wm.text}`, drawX, drawY);
    } else if (frameKind === "laterano-liturgical" || frameKind === "victoria-brass") {
      ctx.font = buildArkFont(style.fontPrimaryLatin, ARK_TYPE_SCALE.T0, 600, false);
      ctx.fillStyle = hexToRgba(style.accent, style.isLight ? 0.065 : 0.055);
      ctx.fillText(wm.text, drawX, drawY);
    } else if (frameKind === "babel-folio") {
      ctx.font = buildArkFont(style.fontPrimaryLatin, ARK_TYPE_SCALE.T0 * 0.88, 700, false);
      ctx.fillStyle = hexToRgba(style.ink, 0.045);
      ctx.fillText(wm.text, drawX, drawY);
      ctx.fillStyle = hexToRgba(style.muted, 0.08);
      ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T4, 600);
      ctx.fillText(wm.subtext, drawX + 8, drawY + ARK_TYPE_SCALE.T0 * 0.84);
    } else {
      ctx.font = buildArkFont(style.fontPrimaryLatin, ARK_TYPE_SCALE.T0, 800, style.fontItalicHero);
      ctx.fillStyle = hexToRgba(style.ink, style.isLight ? 0.055 : 0.04);
      ctx.fillText(wm.text, drawX, drawY);
      ctx.fillStyle = hexToRgba(style.muted, style.isLight ? 0.16 : 0.14);
      ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T4, 600);
      ctx.fillText(wm.subtext, drawX + 8, drawY + ARK_TYPE_SCALE.T0 * 0.94);
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 12-Style Cinema Depth-of-Field Bokeh & Moving Atmospheric Foreground Layer
// ---------------------------------------------------------------------------

function drawSoftBokehOrb(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  alpha: number
): void {
  if (radius <= 1 || alpha <= 0.005) return;
  // Two lightweight concentric translucent circles (eliminates 25+ per-frame radial gradient allocations)
  ctx.fillStyle = hexToRgba(color, alpha * 0.34);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = hexToRgba(color, alpha * 0.58);
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.52, 0, Math.PI * 2);
  ctx.fill();
}

export function renderStyleForegroundPlane(
  ctx: CanvasRenderingContext2D,
  cam: ArkCameraState,
  style: ArkArtStyleSpec,
  t60: number,
  clipAlpha: number,
  reducedMotion: boolean
): void {
  if (reducedMotion || clipAlpha <= 0.02) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = clipAlpha * 0.42;

  const cell = 640;
  const cxIdx = Math.floor(cam.x / cell);
  const cyIdx = Math.floor(cam.y / cell);
  const frameKind: string = style.frameKind;

  for (let gx = cxIdx - 2; gx <= cxIdx + 2; gx += 1) {
    for (let gy = cyIdx - 2; gy <= cyIdx + 2; gy += 1) {
      const h1 = hash2D(gx * 73 + 11, gy * 139 + 7);
      const h2 = hash2D(gx * 41 + 29, gy * 89 + 53);
      const px = gx * cell + h1 * cell + Math.sin(t60 * 0.45 + gx) * 20;
      const py = gy * cell + h2 * cell + Math.cos(t60 * 0.38 + gy) * 20;

      // Out-of-focus Depth-of-Field foreground bokeh orb on sparse deterministic cells (strictly source-over)
      if (h1 > 0.72) {
        const bokehR = 26 + h2 * 44;
        const bokehColor = h2 > 0.55 ? style.accent : style.isLight ? style.surface : style.accent2;
        drawSoftBokehOrb(ctx, px + 42, py - 36, bokehR, bokehColor, style.isLight ? 0.14 : 0.11);
      }

      switch (frameKind) {
        case "apollo-orbital": {
          // RL-02: Glowing orbital telemetry glints + soft star cross
          const glintColor = h1 > 0.55 ? style.accent : style.accent2;
          ctx.strokeStyle = hexToRgba(glintColor, 0.55);
          ctx.lineWidth = 1.1;
          const arm = 7 + h2 * 9;
          ctx.beginPath();
          ctx.moveTo(px - arm, py);
          ctx.lineTo(px + arm, py);
          ctx.moveTo(px, py - arm);
          ctx.lineTo(px, py + arm);
          ctx.stroke();
          ctx.fillStyle = glintColor;
          ctx.beginPath();
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "siracusa-noir": {
          // SRC-04: Diagonal 35mm cinema rain streaks
          const drift = ((t60 * 220 + h1 * 400) % 160) - 80;
          ctx.strokeStyle = hexToRgba(h1 > 0.78 ? style.accent : style.ink, 0.38);
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(px - drift * 0.45, py + drift * 0.45);
          ctx.lineTo(px - drift * 0.45 - 26, py + drift * 0.45 + 26);
          ctx.stroke();
          break;
        }
        case "yan-cartography": {
          // YAN-05: Drifting ink petals / gold leaf motes
          ctx.fillStyle = h1 > 0.7 ? style.accent : style.accent2;
          ctx.save();
          ctx.translate(px, py + Math.sin(t60 * 0.7 + h1 * 6) * 14);
          ctx.rotate(h2 * Math.PI + t60 * 0.25);
          ctx.beginPath();
          ctx.ellipse(0, 0, 7, 2.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          break;
        }
        case "laterano-liturgical": {
          // LTR-06: Sunlit dust & floating liturgical 4-point halo star sparks (strictly source-over, zero Originium rhombus)
          const starR = 7 + h2 * 7;
          ctx.fillStyle = h1 > 0.5 ? style.accent : style.accent2;
          ctx.beginPath();
          for (let i = 0; i < 8; i += 1) {
            const a = (i / 8) * Math.PI * 2;
            const rad = i % 2 === 0 ? starR : starR * 0.28;
            const sx = px + Math.cos(a) * rad;
            const sy = py + Math.sin(a) * rad;
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.closePath();
          ctx.fill();
          break;
        }
        case "aegir-abyssal": {
          // AEG-07: Rising abyssal bubbles & bioluminescent plankton halos
          const rise = ((t60 * 55 + h2 * 320) % 240) - 120;
          ctx.strokeStyle = h1 > 0.6 ? style.accent : style.accent2;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(px, py - rise, 4.5 + h2 * 8.5, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case "babel-folio": {
          // BBL-03: Warm sunlit paper dust fibers (strictly source-over, light-safe)
          ctx.strokeStyle = hexToRgba(h1 > 0.72 ? style.accent : style.ink, 0.24);
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(px - 6, py - 14);
          ctx.quadraticCurveTo(px + 4, py, px - 2, py + 14);
          ctx.stroke();
          break;
        }
        case "kjerag-glacier": {
          // KJR-08: Falling 6-point woodcut snow crystals (light-safe)
          const fall = ((t60 * 62 + h2 * 280) % 220) - 110;
          ctx.strokeStyle = hexToRgba(h1 > 0.72 ? style.accent2 : style.accent, 0.48);
          ctx.lineWidth = 1.15;
          const r = 5.5 + h2 * 5.5;
          const sy = py + fall;
          ctx.beginPath();
          for (let k = 0; k < 3; k += 1) {
            const a = (k / 3) * Math.PI + t60 * 0.18;
            ctx.moveTo(px - Math.cos(a) * r, sy - Math.sin(a) * r);
            ctx.lineTo(px + Math.cos(a) * r, sy + Math.sin(a) * r);
          }
          ctx.stroke();
          break;
        }
        case "victoria-brass": {
          // VIC-09: Velvet embers & brass escapement ticks
          ctx.strokeStyle = hexToRgba(h1 > 0.65 ? style.accent2 : style.accent, 0.5);
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.arc(px, py, 5 + h2 * 6, h1 * 4 + t60 * 0.4, h1 * 4 + t60 * 0.4 + Math.PI * 1.2);
          ctx.stroke();
          break;
        }
        case "sami-aurora": {
          // V15 SAM-10: Tapered diamond boreal aurora crystal needles (zero rectangular fillRect!)
          const needleH = 12 + h2 * 12;
          ctx.fillStyle = hexToRgba(h1 > 0.5 ? style.accent : style.accent2, 0.52);
          ctx.beginPath();
          ctx.moveTo(px, py - needleH);
          ctx.lineTo(px + 2.4, py);
          ctx.lineTo(px, py + needleH);
          ctx.lineTo(px - 2.4, py);
          ctx.closePath();
          ctx.fill();
          break;
        }
        case "kazimierz-arena": {
          // KZM-11: Sharp neon kinetic sparks & chevron flashes
          ctx.strokeStyle = h1 > 0.55 ? style.accent : style.accent2;
          ctx.lineWidth = 1.6;
          const s = 6.5 + h2 * 6;
          ctx.beginPath();
          ctx.moveTo(px - s, py + s * 0.6);
          ctx.lineTo(px, py - s * 0.6);
          ctx.lineTo(px + s, py + s * 0.6);
          ctx.stroke();
          break;
        }
        default: {
          // PRTS-01 & EF-04: Sharp Originium / hex shards & tactical crosses
          if (h1 > 0.6) {
            drawOriginiumRhombus(ctx, px, py, 8 + h2 * 13, {
              stroke: h2 > 0.5 ? style.accent : style.muted,
              lineWidth: 1.25,
            });
          } else {
            drawRegistrationCross(ctx, px, py, 9, 3, style.muted, 1.15);
          }
          break;
        }
      }
    }
  }

  ctx.restore();
}

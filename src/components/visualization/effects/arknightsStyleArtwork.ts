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
  drawDotMatrix,
  drawOriginiumOctahedron3D,
  drawOriginiumRhombus,
  drawRegistrationCross,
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
      // EF-04: Industrial hex bolt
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
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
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
      // YAN-05: Cinnabar square seal with inner border
      ctx.fillRect(cx - radius * 0.72, cy - radius * 0.72, radius * 1.44, radius * 1.44);
      ctx.strokeStyle = style.bg;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(cx - radius * 0.42, cy - radius * 0.42, radius * 0.84, radius * 0.84);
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

  switch (style.farArchitecture) {
    case "octahedron": {
      // PRTS-01: Multi-layer hex Originium crystal cluster + biomedical radar arcs
      ctx.strokeStyle = hexToRgba(style.accent2, 0.25);
      ctx.lineWidth = 1;
      for (let ring = 1; ring <= 3; ring += 1) {
        ctx.beginPath();
        ctx.arc(cx, cy, r * ring * 0.36, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Sweep wedge
      const sweep = t60 * 0.75 + (seed % 7);
      ctx.fillStyle = hexToRgba(style.accent2, 0.14);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r * 1.05, sweep, sweep + 0.55);
      ctx.closePath();
      ctx.fill();

      drawOriginiumRhombus(ctx, cx, cy, r * (0.88 + audio.subBass * 0.08), {
        fill: hexToRgba(style.accent, 0.11),
        stroke: style.accent,
        innerStroke: style.accent2,
        lineWidth: 1.8,
        radarSweepRad: sweep,
      });
      drawDotMatrix(
        ctx,
        x + 16,
        y + 16,
        7,
        4,
        9,
        1.6,
        seed,
        hexToRgba(style.muted, 0.48),
        style.accent
      );
      break;
    }

    case "orbital-rings": {
      // RL-02: Celestial armillary sphere + Hohmann dual-ellipse transfer + punch ticks
      ctx.strokeStyle = hexToRgba(style.muted, 0.28);
      ctx.lineWidth = 0.9;
      for (let i = -3; i <= 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x, cy + i * (h * 0.14));
        ctx.lineTo(x + w, cy + i * (h * 0.14));
        ctx.stroke();
      }
      ctx.strokeStyle = hexToRgba(style.accent, 0.68);
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.ellipse(
          cx,
          cy,
          r * (0.45 + i * 0.24),
          r * (0.22 + i * 0.14),
          t60 * (i % 2 === 0 ? 0.22 : -0.15) + i * 0.65,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }
      // Orbiting probe dot
      const probeAng = t60 * 0.65 + seed;
      const px = cx + Math.cos(probeAng) * r * 0.7;
      const py = cy + Math.sin(probeAng) * r * 0.35;
      ctx.fillStyle = style.accent2;
      ctx.beginPath();
      ctx.arc(px, py, 4.5 + audio.beatPulse * 2, 0, Math.PI * 2);
      ctx.fill();
      // Punch-card bottom margin
      for (let p = 0; p < 12; p += 1) {
        if (hash2D(seed + p, 19) > 0.35) {
          ctx.fillStyle = hexToRgba(style.ink, 0.52);
          ctx.fillRect(x + 18 + p * 14, y + h - 18, 8, 5);
        }
      }
      break;
    }

    case "redacted-archive": {
      // BBL-03: 3x3 microfilm contact frame + layered redaction bars + weathered crimson oval seal
      const cellW = (w - 36) / 3;
      const cellH = (h - 36) / 3;
      ctx.strokeStyle = hexToRgba(style.ink, 0.24);
      ctx.lineWidth = 0.8;
      for (let gx = 0; gx < 3; gx += 1) {
        for (let gy = 0; gy < 3; gy += 1) {
          ctx.strokeRect(x + 18 + gx * cellW, y + 18 + gy * cellH, cellW - 4, cellH - 4);
        }
      }
      for (let row = 0; row < 7; row += 1) {
        const rw = w * (0.3 + hash2D(seed + row * 11, 17) * 0.5);
        const ry = y + 26 + row * ((h - 52) / 7);
        ctx.fillStyle = row === 2 || row === 5 ? style.accent : hexToRgba(style.ink, 0.8);
        ctx.fillRect(x + 22, ry, rw, row === 2 ? 12 : 7);
      }
      // Weathered oval crimson seal
      ctx.save();
      ctx.translate(x + w - 58, y + h - 42);
      ctx.rotate(-0.18);
      ctx.strokeStyle = hexToRgba(style.accent, 0.78);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 36, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = style.accent;
      ctx.font = buildArkFont("MONO_DATA", 8.5, 700);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("CONFIDENTIAL", 0, 0);
      ctx.restore();
      break;
    }

    case "holo-grid": {
      // EF-04: Real-time 3D isometric relay pylon wireframe (`proj3D`) + steel girders + volt bars
      ctx.strokeStyle = hexToRgba(style.accent2, 0.34);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = -3; i <= 3; i += 1) {
        ctx.moveTo(cx + i * 18, cy - r * 0.5);
        ctx.lineTo(cx + i * 74, y + h);
      }
      ctx.stroke();

      const verts: readonly [number, number, number][] = [
        [-28, -75, -28],
        [28, -75, -28],
        [28, -75, 28],
        [-28, -75, 28],
        [-52, 75, -52],
        [52, 75, -52],
        [52, 75, 52],
        [-52, 75, 52],
      ];
      const edges: readonly [number, number][] = [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 0],
        [4, 5],
        [5, 6],
        [6, 7],
        [7, 4],
        [0, 4],
        [1, 5],
        [2, 6],
        [3, 7],
        [0, 6],
        [1, 7],
      ];
      const yaw = t60 * 0.38 + (seed % 5);
      const monolithRadius = Math.max(48, Math.min(w, h) * 0.36);
      const pts = verts.map(([vx, vy, vz]) => {
        const p = proj3D(vx / 75, vy / 75, vz / 75, 0.32, yaw, 0, monolithRadius, 420);
        return [cx + p.x, cy + p.y] as const;
      });
      ctx.strokeStyle = style.accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (const [a, b] of edges) {
        ctx.moveTo(pts[a]![0], pts[a]![1]);
        ctx.lineTo(pts[b]![0], pts[b]![1]);
      }
      ctx.stroke();
      ctx.fillStyle = style.accent;
      ctx.fillRect(x, y, 10, h);
      break;
    }

    case "noir-curtain": {
      // SRC-04: Italian classical colonnade arch silhouette + 45° venetian shafts + crimson blade
      ctx.fillStyle = hexToRgba(style.ink, 0.08);
      for (let i = -4; i <= 6; i += 1) {
        const sx = x + i * 36;
        ctx.beginPath();
        ctx.moveTo(sx, y);
        ctx.lineTo(sx + 14, y);
        ctx.lineTo(sx - h * 0.55 + 14, y + h);
        ctx.lineTo(sx - h * 0.55, y + h);
        ctx.closePath();
        ctx.fill();
      }
      // Colonnade arches
      ctx.strokeStyle = hexToRgba(style.ink, 0.32);
      ctx.lineWidth = 1.2;
      const archCount = 3;
      const archW = (w - 40) / archCount;
      for (let a = 0; a < archCount; a += 1) {
        const ax = x + 20 + a * archW + archW * 0.5;
        ctx.beginPath();
        ctx.arc(ax, cy + 10, archW * 0.36, Math.PI, Math.PI * 2);
        ctx.lineTo(ax + archW * 0.36, y + h - 14);
        ctx.moveTo(ax - archW * 0.36, cy + 10);
        ctx.lineTo(ax - archW * 0.36, y + h - 14);
        ctx.stroke();
      }
      ctx.strokeStyle = style.accent;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.14, y + h * 0.9);
      ctx.lineTo(x + w * 0.88, y + h * 0.1);
      ctx.stroke();
      break;
    }

    case "topo-contours": {
      // YAN-05: 5-layer fractal ink mountain ridges + terrace hydro contours + paddy grid + yin/yang seals
      for (let layer = 0; layer < 5; layer += 1) {
        const baseY = y + h * (0.34 + layer * 0.12);
        ctx.fillStyle = hexToRgba(
          layer % 2 === 0 ? style.accent2 : style.ink,
          0.08 + layer * 0.035
        );
        ctx.beginPath();
        ctx.moveTo(x, y + h);
        for (let sx = 0; sx <= 24; sx += 1) {
          const px = x + (sx / 24) * w;
          const ridge =
            Math.sin(sx * 0.45 + layer * 1.6 + seed) * 18 + Math.cos(sx * 0.95 - layer) * 9;
          ctx.lineTo(px, baseY + ridge);
        }
        ctx.lineTo(x + w, y + h);
        ctx.closePath();
        ctx.fill();
      }
      // Geometric paddy / ice-crackle lines
      ctx.strokeStyle = hexToRgba(style.accent2, 0.36);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(x + 16, y + h * 0.28);
      ctx.lineTo(x + w - 16, y + h * 0.38);
      ctx.moveTo(x + w * 0.35, y + 14);
      ctx.lineTo(x + w * 0.55, y + h - 14);
      ctx.stroke();

      // Yin + Yang Cinnabar seals
      ctx.fillStyle = style.accent;
      ctx.fillRect(x + w - 54, y + 16, 36, 36);
      ctx.fillStyle = style.ink;
      ctx.font = buildArkFont("CJK_SERIF", 15, 900);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(style.sealGlyph, x + w - 36, y + 34);
      break;
    }

    case "stained-glass-cathedral": {
      // LTR-06: Gothic 12-petal rose window stained-glass facets + golden aureole rays
      const petals = 12;
      for (let i = 0; i < petals; i += 1) {
        const a0 = (i / petals) * Math.PI * 2 + t60 * 0.08;
        const a1 = ((i + 1) / petals) * Math.PI * 2 + t60 * 0.08;
        ctx.fillStyle = hexToRgba(
          i % 3 === 0 ? style.accent : i % 3 === 1 ? style.accent2 : style.danger,
          0.2
        );
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r * 1.05, a0, a1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = hexToRgba(style.ink, 0.35);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.strokeStyle = style.accent;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.05, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case "abyssal-sonar": {
      // AEG-07: Abyssal bathymetric trench contours + sonar sweep + bioluminescent nodes
      ctx.strokeStyle = hexToRgba(style.accent, 0.34);
      ctx.lineWidth = 1;
      for (let k = 1; k <= 5; k += 1) {
        ctx.beginPath();
        ctx.arc(cx, cy, r * k * 0.24, 0, Math.PI * 2);
        ctx.stroke();
      }
      const pingAng = t60 * 0.85 + (seed % 5);
      ctx.fillStyle = hexToRgba(style.accent, 0.18);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r * 1.12, pingAng, pingAng + 0.68);
      ctx.closePath();
      ctx.fill();

      // Bioluminescent trench isoline wave
      ctx.strokeStyle = style.accent2;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i <= 20; i += 1) {
        const px = x + 16 + (i / 20) * (w - 32);
        const py = y + h * 0.72 + Math.sin(i * 0.7 + t60 * 1.4 + seed) * (12 + audio.bass * 18);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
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

  switch (style.farArchitecture) {
    case "octahedron": {
      const wire = hexToRgba(style.muted, 0.28);
      const acc = hexToRgba(style.accent2, 0.34);
      for (let gx = baseCellX - 1; gx <= baseCellX + 1; gx += 1) {
        for (let gy = baseCellY - 1; gy <= baseCellY + 1; gy += 1) {
          const h = hash2D(gx * 19 + 3, gy * 37 + 11);
          if (h < 0.32 && !(gx === 0 && gy === 0)) continue;
          const cx = (gx + 0.5) * tile + (h - 0.5) * 320;
          const cy = (gy + 0.5) * tile + (hash2D(gx, gy) - 0.5) * 260;
          const radius = (260 + h * 160) * breath;
          const speed = (gx + gy) % 2 === 0 ? 0.22 : -0.18;

          ctx.strokeStyle = hexToRgba(style.muted, 0.11);
          ctx.lineWidth = 1.4;
          ctx.setLineDash([16, 12]);
          ctx.beginPath();
          ctx.arc(cx, cy, radius * 1.45, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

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
            0.85
          );
        }
      }
      break;
    }

    case "orbital-rings": {
      // Polar deep-space astrolabe anchored near camera & chorus hub
      for (let gx = baseCellX - 1; gx <= baseCellX + 1; gx += 1) {
        for (let gy = baseCellY - 1; gy <= baseCellY + 1; gy += 1) {
          if ((gx + gy) % 2 !== 0) continue;
          const cx = (gx + 0.5) * tile;
          const cy = (gy + 0.5) * tile;
          ctx.strokeStyle = hexToRgba(style.accent, 0.22);
          ctx.lineWidth = 1.5;
          for (let i = 0; i < 3; i += 1) {
            ctx.beginPath();
            ctx.ellipse(
              cx,
              cy,
              (420 + i * 260) * breath,
              (190 + i * 130) * breath,
              (i % 2 === 0 ? 1 : -1) * (0.28 + t60 * 0.04) + i * 0.48,
              0,
              Math.PI * 2
            );
            ctx.stroke();
          }
          const a = t60 * 0.22 + gx;
          drawRegistrationCross(
            ctx,
            cx + Math.cos(a) * 520,
            cy + Math.sin(a) * 280,
            18,
            6,
            hexToRgba(style.accent2, 0.52),
            1.4
          );
        }
      }
      // Subtle planetary arc horizon across bottom of view
      ctx.strokeStyle = hexToRgba(style.accent2, 0.16);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cam.x, cam.y + 3800, 3200 * breath, Math.PI * 1.3, Math.PI * 1.7);
      ctx.stroke();
      break;
    }

    case "redacted-archive": {
      // Tiled cotton paper fold shadows, microfilm frame silhouettes & classified bars
      for (let gx = baseCellX - 1; gx <= baseCellX + 1; gx += 1) {
        for (let gy = baseCellY - 1; gy <= baseCellY + 1; gy += 1) {
          const cx = gx * tile;
          const cy = gy * tile;
          ctx.strokeStyle = hexToRgba(style.accent, 0.16);
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(cx - 800, cy);
          ctx.lineTo(cx + 800, cy);
          ctx.stroke();

          for (let i = 0; i < 4; i += 1) {
            const h = hash2D(gx * 31 + i, gy * 17 + i);
            const rx = cx + (h - 0.5) * 1200;
            const ry = cy + (i - 1.5) * 380;
            const rw = 420 + h * 480;
            ctx.fillStyle = i === 1 ? hexToRgba(style.accent, 0.13) : hexToRgba(style.ink, 0.075);
            ctx.fillRect(rx, ry, rw, i % 2 === 0 ? 28 : 16);
          }
        }
      }
      break;
    }

    case "holo-grid": {
      // Camera-anchored 3D perspective holographic floor plane & tiled pylons
      const horizonY = cam.y - 260;
      const floorBottom = cam.y + 1650;
      const startLineX = Math.floor((cam.x - 3600) / 360) * 360;
      ctx.strokeStyle = hexToRgba(style.accent2, 0.2);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i <= 20; i += 1) {
        const lx = startLineX + i * 360;
        const spread = (lx - cam.x) * 2.1;
        ctx.moveTo(lx, horizonY);
        ctx.lineTo(cam.x + spread, floorBottom);
      }
      for (let r = 0; r < 8; r += 1) {
        const p = Math.pow(r / 7, 1.85);
        const gy = horizonY + (floorBottom - horizonY) * p;
        ctx.moveTo(cam.x - 4200, gy);
        ctx.lineTo(cam.x + 4200, gy);
      }
      ctx.stroke();

      ctx.fillStyle = hexToRgba(style.accent, 0.18);
      for (let gx = baseCellX - 1; gx <= baseCellX + 1; gx += 1) {
        const px = gx * tile + 420;
        ctx.fillRect(px - 14, horizonY - 260 * breath, 28, 260 * breath);
      }
      break;
    }

    case "noir-curtain": {
      // Camera-anchored 45° venetian cinema light shafts & classical colonnade silhouettes
      const span = 3400;
      const startIdx = Math.floor((cam.x - span) / 340);
      const endIdx = Math.ceil((cam.x + span) / 340);
      ctx.fillStyle = hexToRgba(style.ink, 0.036);
      for (let i = startIdx; i <= endIdx; i += 1) {
        const sx = i * 340 + Math.sin(t60 * 0.15) * 24;
        ctx.beginPath();
        ctx.moveTo(sx, cam.y - span * 0.5);
        ctx.lineTo(sx + 115, cam.y - span * 0.5);
        ctx.lineTo(sx - span * 0.55 + 115, cam.y + span * 0.5);
        ctx.lineTo(sx - span * 0.55, cam.y + span * 0.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = hexToRgba(style.accent, 0.28 + beatPulse * 0.16);
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cam.x - 1600, cam.y + 1100);
      ctx.lineTo(cam.x + 1600, cam.y - 1100);
      ctx.stroke();
      break;
    }

    case "topo-contours": {
      // Camera-anchored multi-ridge watercolor mountains & terraced hydrological contours
      for (let layer = 0; layer < 4; layer += 1) {
        const ridgeY = cam.y + (layer - 1.2) * 340;
        ctx.fillStyle = hexToRgba(
          layer % 2 === 0 ? style.accent2 : style.ink,
          0.045 + layer * 0.015
        );
        ctx.beginPath();
        const x0 = cam.x - 3200;
        const x1 = cam.x + 3200;
        ctx.moveTo(x0, cam.y + 2200);
        for (let px = x0; px <= x1; px += 180) {
          const h =
            Math.sin(px * 0.0022 + layer * 1.4) * 140 + Math.cos(px * 0.0051 - layer * 0.9) * 65;
          ctx.lineTo(px, ridgeY + h);
        }
        ctx.lineTo(x1, cam.y + 2200);
        ctx.closePath();
        ctx.fill();
      }

      // Tiled concentric elevation hills
      for (let gx = baseCellX - 1; gx <= baseCellX + 1; gx += 1) {
        for (let gy = baseCellY - 1; gy <= baseCellY + 1; gy += 1) {
          const px = (gx + 0.5) * tile;
          const py = (gy + 0.5) * tile;
          for (let ring = 1; ring <= 5; ring += 1) {
            const rad = 165 * ring * (ring === 5 ? breath : 1);
            ctx.strokeStyle =
              ring % 2 === 0 ? hexToRgba(style.accent2, 0.22) : hexToRgba(style.muted, 0.14);
            ctx.lineWidth = ring % 2 === 0 ? 1.6 : 1.0;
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
      // LTR-06: Camera-anchored cathedral stained-glass rose tracery & golden meridian rays
      for (let gx = baseCellX - 1; gx <= baseCellX + 1; gx += 1) {
        for (let gy = baseCellY - 1; gy <= baseCellY + 1; gy += 1) {
          if ((gx + gy) % 2 !== 0) continue;
          const cx = (gx + 0.5) * tile;
          const cy = (gy + 0.5) * tile;
          const rad = 640 * breath;
          ctx.strokeStyle = hexToRgba(style.accent, 0.22);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx, cy, rad * 0.62, 0, Math.PI * 2);
          ctx.stroke();
          for (let k = 0; k < 12; k += 1) {
            const a = (k / 12) * Math.PI * 2 + t60 * 0.03;
            ctx.strokeStyle = hexToRgba(k % 2 === 0 ? style.accent : style.accent2, 0.16);
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(a) * rad * 1.15, cy + Math.sin(a) * rad * 1.15);
            ctx.stroke();
          }
        }
      }
      break;
    }

    case "abyssal-sonar": {
      // AEG-07: Camera-anchored deep-sea sonar rings & etched trench bathymetry
      for (let gx = baseCellX - 1; gx <= baseCellX + 1; gx += 1) {
        for (let gy = baseCellY - 1; gy <= baseCellY + 1; gy += 1) {
          const cx = (gx + 0.5) * tile;
          const cy = (gy + 0.5) * tile;
          for (let ring = 1; ring <= 4; ring += 1) {
            ctx.strokeStyle =
              ring === 2 ? hexToRgba(style.accent, 0.2) : hexToRgba(style.muted, 0.14);
            ctx.lineWidth = ring === 2 ? 1.5 : 1.0;
            ctx.beginPath();
            ctx.arc(cx, cy, ring * 210 * breath, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
      // Rotating sonar ping anchored near chorusHub or cam
      const sonarX = Math.abs(cam.x - chorusHub.x) < 2800 ? chorusHub.x : cam.x;
      const sonarY = Math.abs(cam.y - chorusHub.y) < 2800 ? chorusHub.y : cam.y;
      const ang = t60 * 0.42;
      ctx.fillStyle = hexToRgba(style.accent, 0.075);
      ctx.beginPath();
      ctx.moveTo(sonarX, sonarY);
      ctx.arc(sonarX, sonarY, 1300 * breath, ang, ang + 0.42);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 8-Style Differentiated Plane 1 Midground Grids & T0 Watermarks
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

  switch (style.frameKind) {
    case "siracusa-noir": {
      // ZERO engineering grid! Pure negative space + subtle 45° film rule diagonal
      ctx.strokeStyle = hexToRgba(style.muted, 0.08 * density);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(cam.x - halfW, cam.y + halfH * 0.6);
      ctx.lineTo(cam.x + halfW, cam.y - halfH * 0.6);
      ctx.stroke();
      break;
    }

    case "apollo-orbital": {
      // Polar concentric celestial star-grid (not square CAD!)
      const tile = 1100;
      const cx0 = Math.floor(cam.x / tile) * tile;
      const cy0 = Math.floor(cam.y / tile) * tile;
      ctx.strokeStyle = hexToRgba(style.muted, 0.16 * density);
      ctx.lineWidth = 1.0;
      for (let gx = -1; gx <= 1; gx += 1) {
        for (let gy = -1; gy <= 1; gy += 1) {
          const rx = cx0 + gx * tile;
          const ry = cy0 + gy * tile;
          for (let ring = 1; ring <= 3; ring += 1) {
            ctx.beginPath();
            ctx.arc(rx, ry, ring * 260, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(rx - 780, ry);
          ctx.lineTo(rx + 780, ry);
          ctx.moveTo(rx, ry - 780);
          ctx.lineTo(rx, ry + 780);
          ctx.stroke();
        }
      }
      break;
    }

    case "babel-folio": {
      // Ruled archival manuscript lines + crimson vertical margin rule
      const step = 120;
      const startY = Math.floor((cam.y - halfH) / step) * step;
      const endY = cam.y + halfH;
      ctx.strokeStyle = hexToRgba(style.muted, 0.14 * density);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let y = startY; y <= endY; y += step) {
        ctx.moveTo(cam.x - halfW, y);
        ctx.lineTo(cam.x + halfW, y);
      }
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(style.accent, 0.22 * density);
      ctx.lineWidth = 1.4;
      const marginLineX = Math.floor(cam.x / 1200) * 1200 - 380;
      ctx.beginPath();
      ctx.moveTo(marginLineX, cam.y - halfH);
      ctx.lineTo(marginLineX, cam.y + halfH);
      ctx.stroke();
      break;
    }

    case "yan-cartography": {
      // Subtle agrarian paddy-field square lattice (wide spacing)
      drawAdaptiveBlueprintGrid(
        ctx,
        cam.x,
        cam.y,
        effectiveScale,
        width,
        height,
        style,
        density * 0.42
      );
      break;
    }

    case "laterano-liturgical": {
      // Golden cathedral meridian rays + subtle vellum rule
      const hubX = Math.round(cam.x / 1400) * 1400;
      const hubY = Math.round(cam.y / 1400) * 1400;
      ctx.strokeStyle = hexToRgba(style.accent, 0.15 * density);
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2;
        ctx.moveTo(hubX, hubY);
        ctx.lineTo(hubX + Math.cos(a) * 1400, hubY + Math.sin(a) * 1400);
      }
      ctx.stroke();
      break;
    }

    case "aegir-abyssal": {
      // Nautical bathymetry latitude/longitude grid with fine cross ticks
      drawAdaptiveBlueprintGrid(
        ctx,
        cam.x,
        cam.y,
        effectiveScale,
        width,
        height,
        style,
        density * 0.68
      );
      break;
    }

    case "prts-tactical":
    case "endfield-industrial":
    default: {
      drawAdaptiveBlueprintGrid(ctx, cam.x, cam.y, effectiveScale, width, height, style, density);
      break;
    }
  }

  // Style-Native Giant T0 Architectural Sector Watermarks
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  for (let i = 0; i < watermarks.length; i += 1) {
    const wm = watermarks[i]!;
    if (Math.abs(wm.x - cam.x) > halfW + 1400 || Math.abs(wm.y - cam.y) > halfH + 900) {
      continue;
    }

    if (style.frameKind === "yan-cartography") {
      // Giant Ma Shan Zheng brushstroke character watermark (`禾/岁/荒/霖...`)
      const glyph = YAN_POETIC_GLYPHS[i % YAN_POETIC_GLYPHS.length]!;
      ctx.font = buildArkFont("CJK_BRUSH", 300, 400);
      ctx.fillStyle = hexToRgba(style.ink, 0.055);
      ctx.fillText(glyph, wm.x, wm.y - 30);
      ctx.font = buildArkFont("CJK_ELEGANT", 24, 400);
      ctx.fillStyle = hexToRgba(style.accent2, 0.22);
      ctx.fillText(`卷 · ${wm.subtext}`, wm.x + 12, wm.y + 255);
    } else if (style.frameKind === "siracusa-noir") {
      ctx.font = buildArkFont("LATIN_EDITORIAL", ARK_TYPE_SCALE.T0, 700, true);
      ctx.fillStyle = hexToRgba(style.ink, 0.042);
      ctx.fillText(`ATTO ${i + 1} · ${wm.text}`, wm.x, wm.y);
    } else if (style.frameKind === "laterano-liturgical") {
      ctx.font = buildArkFont("LATIN_EDITORIAL", ARK_TYPE_SCALE.T0, 600, true);
      ctx.fillStyle = hexToRgba(style.accent, 0.08);
      ctx.fillText(wm.text, wm.x, wm.y);
    } else {
      ctx.font = buildArkFont(style.fontPrimaryLatin, ARK_TYPE_SCALE.T0, 800, style.fontItalicHero);
      ctx.fillStyle = hexToRgba(style.ink, style.isLight ? 0.055 : 0.04);
      ctx.fillText(wm.text, wm.x, wm.y);
      ctx.fillStyle = hexToRgba(style.muted, style.isLight ? 0.2 : 0.14);
      ctx.font = buildArkFont("MONO_DATA", ARK_TYPE_SCALE.T4, 600);
      ctx.fillText(wm.subtext, wm.x + 8, wm.y + ARK_TYPE_SCALE.T0 * 0.94);
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 8-Style Differentiated Plane 3 Foreground Parallax Slices
// ---------------------------------------------------------------------------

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
  ctx.globalAlpha = clipAlpha * 0.36;

  const cell = 640;
  const cxIdx = Math.floor(cam.x / cell);
  const cyIdx = Math.floor(cam.y / cell);

  for (let gx = cxIdx - 2; gx <= cxIdx + 2; gx += 1) {
    for (let gy = cyIdx - 2; gy <= cyIdx + 2; gy += 1) {
      const h1 = hash2D(gx * 73 + 11, gy * 139 + 7);
      const h2 = hash2D(gx * 41 + 29, gy * 89 + 53);
      const px = gx * cell + h1 * cell + Math.sin(t60 * 0.45 + gx) * 18;
      const py = gy * cell + h2 * cell + Math.cos(t60 * 0.38 + gy) * 18;

      switch (style.frameKind) {
        case "siracusa-noir": {
          // 45° cinema rain streaks
          ctx.strokeStyle = hexToRgba(h1 > 0.78 ? style.accent : style.ink, 0.32);
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - 22, py + 22);
          ctx.stroke();
          break;
        }
        case "yan-cartography": {
          // Floating rice chaff / calligraphic ink motes
          ctx.fillStyle = h1 > 0.72 ? style.accent : style.accent2;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(h2 * Math.PI);
          ctx.fillRect(-6, -1.2, 12, 2.4);
          ctx.restore();
          break;
        }
        case "laterano-liturgical": {
          // Floating golden diamond sparks
          drawOriginiumRhombus(ctx, px, py, 6 + h2 * 7, {
            fill: h1 > 0.5 ? style.accent : style.accent2,
          });
          break;
        }
        case "aegir-abyssal": {
          // Bioluminescent drifting plankton rings
          ctx.strokeStyle = h1 > 0.6 ? style.accent : style.accent2;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(px, py, 4 + h2 * 8, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case "babel-folio": {
          // Vertical vintage film scratches / paper flecks
          ctx.strokeStyle = hexToRgba(style.ink, 0.22);
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(px, py - 18);
          ctx.lineTo(px, py + 18);
          ctx.stroke();
          break;
        }
        default: {
          if (h1 > 0.62) {
            drawOriginiumRhombus(ctx, px, py, 8 + h2 * 14, {
              stroke: h2 > 0.5 ? style.accent : style.muted,
              lineWidth: 1.2,
            });
          } else {
            drawRegistrationCross(ctx, px, py, 9, 3, style.muted, 1.1);
          }
          break;
        }
      }
    }
  }

  ctx.restore();
}

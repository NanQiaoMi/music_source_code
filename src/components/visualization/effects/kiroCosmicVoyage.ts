import type { EffectContext } from "./types";
import {
  analyzeKiroAudio,
  applyKiroPostFX,
  buildTribalMesh,
  clamp,
  COSMIC_TRIBAL_BLADES,
  createOffscreenCanvas,
  createRng,
  dec,
  drawStarGlint,
  ensureHiDpiOffscreen,
  fbm,
  fontMono,
  getKiroHudTopInset,
  hash,
  iC,
  ioC,
  lerp,
  oE,
  pr,
  renderChromeBlades3D,
  rotX,
  rotY,
  rotZ,
  type KiroAudioFrame,
  type Vec3,
} from "./kiroMotionCore";

// ============================================================================
// KIRO Cosmic Voyage — 「星海铬金」
// Full replication of kiro-motion-studio/examples/kjstar-cosmic-vj
// Constellation → Warp → Spiral Galaxy (Side + Orbit) → Nebula Silhouette
// → Black Hole + Lensing → Ringed Planet → 4-Beat Rapid Cuts → 3-Ring Hero Orbit → Warp Away
// ============================================================================

export const COSMIC_SCENE_NAMES = [
  "全镜宇宙巡航",
  "01 星座连线 CONSTELLATION",
  "02 曲速跃迁 WARP",
  "03 螺旋星系 GALAXY",
  "04 俯瞰星盘 ORBIT",
  "05 星云剪影 NEBULA",
  "06 吸积黑洞 BLACK HOLE",
  "07 带环行星 PLANET",
  "08 鼓点快切 RAPID CUTS",
  "09 英雄星环 HERO ORBIT",
  "10 曲速拉远 WARP AWAY",
  "11 星座归途 OUTRO",
] as const;

const COSMIC_MESH = buildTribalMesh(COSMIC_TRIBAL_BLADES, { c: [4.44, -0.34], r: 0.62 }, 3.4);

// Build constellation vertex list + ordered connecting segments from the tribal blade polygons
interface ConstellationData {
  pts: [number, number][];
  edges: [number, number][];
}

const CONSTELLATION: ConstellationData = (() => {
  const rawPts: { v: [number, number]; pi: number; k: number }[] = [];
  COSMIC_MESH.polys.forEach((P, pi) => {
    const step = Math.max(4, Math.floor(P.length / 8));
    for (let i = 0; i < P.length; i += step) {
      rawPts.push({ v: P[i], pi, k: i });
    }
  });
  rawPts.sort((a, b) => a.v[0] - b.v[0]);
  const byPoly = new Map<number, number[]>();
  rawPts.forEach((p, idx) => {
    const arr = byPoly.get(p.pi) ?? [];
    arr.push(idx);
    byPoly.set(p.pi, arr);
  });
  const edges: [number, number][] = [];
  byPoly.forEach((ix) => {
    ix.sort((a, b) => rawPts[a].k - rawPts[b].k);
    for (let k = 1; k < ix.length; k++) edges.push([ix[k - 1], ix[k]]);
    if (ix.length > 2) edges.push([ix[ix.length - 1], ix[0]]);
  });
  edges.sort(
    (a, b) =>
      Math.min(rawPts[a[0]].v[0], rawPts[a[1]].v[0]) -
      Math.min(rawPts[b[0]].v[0], rawPts[b[1]].v[0])
  );
  return { pts: rawPts.map((p) => p.v), edges };
})();

// ---------- Precomputed 3D Point Sets ----------

interface Star3D {
  x: number;
  y: number;
  z: number;
  r: number;
  col: string;
  tw: number;
}

interface WarpStreak {
  x: number;
  y: number;
  z0: number;
  col: string;
  lenMul: number;
}

interface GalaxyStar {
  x: number;
  y: number;
  z: number;
  size: number;
  col: string;
}

interface DiskParticle {
  r: number;
  a0: number;
  y: number;
  size: number;
  col: string;
}

interface LensParticle {
  x: number;
  y: number;
  size: number;
  col: string;
}

interface OrbitParticle {
  r: number;
  a0: number;
  ringIdx: number;
  size: number;
  col: string;
}

const cosmicRng = createRng(12345);
const gauss = () => {
  let u = 0;
  let v = 0;
  while (u === 0) u = cosmicRng();
  while (v === 0) v = cosmicRng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

const STARFIELD: Star3D[] = Array.from({ length: 1600 }, () => {
  let vx = gauss();
  let vy = gauss();
  let vz = gauss();
  const l = Math.hypot(vx, vy, vz) || 1;
  const dist = 45 + cosmicRng() * 120;
  vx = (vx / l) * dist;
  vy = (vy / l) * dist;
  vz = (vz / l) * dist;
  const c = cosmicRng();
  const col = c < 0.6 ? "#dbe7ff" : c < 0.85 ? "#9ab5ff" : "#ffe0aa";
  return { x: vx, y: vy, z: vz, r: 0.7 + Math.pow(cosmicRng(), 5) * 2.4, col, tw: cosmicRng() };
});

const WARP_STREAKS: WarpStreak[] = Array.from({ length: 520 }, (_, i) => {
  const a = cosmicRng() * Math.PI * 2;
  const r = 1.1 + Math.pow(cosmicRng(), 0.7) * 24;
  const c = cosmicRng();
  const col = c < 0.65 ? "#cde0ff" : c < 0.85 ? "#9488ff" : "#ffd094";
  return {
    x: Math.cos(a) * r,
    y: Math.sin(a) * r,
    z0: cosmicRng() * 200,
    col,
    lenMul: 0.5 + (i % 7) / 7,
  };
});

const GALAXY_STARS: GalaxyStar[] = (() => {
  const list: GalaxyStar[] = [];
  for (let i = 0; i < 3200; i++) {
    const arm = i % 4;
    const r = Math.pow(cosmicRng(), 1.45) * 14 + 0.25;
    const ang = (arm * Math.PI) / 2 + r * 0.55 + gauss() * 0.28 * (1.2 - r / 16);
    const sp = gauss() * 0.35 * (0.4 + r / 14);
    const x = Math.cos(ang) * r + gauss() * sp;
    const z = Math.sin(ang) * r + gauss() * sp;
    const y = gauss() * 0.26 * Math.exp(-r / 5);
    const k = Math.min(1, r / 12);
    const cr = k < 0.4 ? lerp(255, 130, k / 0.4) : lerp(130, 140, (k - 0.4) / 0.6);
    const cg = k < 0.4 ? lerp(224, 160, k / 0.4) : lerp(160, 95, (k - 0.4) / 0.6);
    const cb = k < 0.4 ? lerp(178, 255, k / 0.4) : 255;
    list.push({
      x,
      y,
      z,
      size: 0.8 + Math.pow(cosmicRng(), 6) * 2.4,
      col: `rgb(${Math.round(cr)},${Math.round(cg)},${Math.round(cb)})`,
    });
  }
  for (let i = 0; i < 420; i++) {
    const r = Math.abs(gauss()) * 1.25;
    const a = cosmicRng() * Math.PI * 2;
    list.push({
      x: Math.cos(a) * r,
      y: gauss() * 0.3 * Math.exp(-r),
      z: Math.sin(a) * r,
      size: 0.9 + cosmicRng() * 1.1,
      col: "#ffdfa8",
    });
  }
  return list;
})();

function hotRamp(r: number): string {
  const k = clamp((r - 1.5) / 3.8);
  const cr = k < 0.4 ? 255 : Math.round(lerp(255, 220, (k - 0.4) / 0.6));
  const cg =
    k < 0.4 ? Math.round(lerp(248, 195, k / 0.4)) : Math.round(lerp(195, 78, (k - 0.4) / 0.6));
  const cb =
    k < 0.4 ? Math.round(lerp(230, 108, k / 0.4)) : Math.round(lerp(108, 30, (k - 0.4) / 0.6));
  return `rgb(${cr},${cg},${cb})`;
}

const BH_DISK: DiskParticle[] = Array.from({ length: 2400 }, () => {
  const r = 1.48 + Math.pow(cosmicRng(), 1.75) * 3.85;
  const a0 = cosmicRng() * Math.PI * 2;
  return {
    r,
    a0,
    y: gauss() * 0.035 * r,
    size: 0.9 + cosmicRng() * 1.6,
    col: hotRamp(r),
  };
});

const BH_LENS: LensParticle[] = Array.from({ length: 1100 }, () => {
  const r = 1.28 + Math.pow(cosmicRng(), 2.4) * 1.05;
  const a = cosmicRng() * Math.PI * 2;
  return {
    x: Math.cos(a) * r,
    y: Math.sin(a) * r * 0.92,
    size: 0.8 + cosmicRng() * 1.4,
    col: hotRamp(1.5 + (r - 1.28) * 3),
  };
});

const ORBIT_RING_PTS: OrbitParticle[] = Array.from({ length: 1400 }, (_, i) => {
  const ringIdx = i % 3;
  const r = [2.5, 3.05, 3.65][ringIdx] + gauss() * 0.07;
  const a0 = cosmicRng() * Math.PI * 2;
  const col = ["#9ad8ff", "#f2f5ff", "#ffd085"][ringIdx];
  return { r, a0, ringIdx, size: 0.8 + cosmicRng() * 1.5, col };
});

// ---------- Progressively Baked Procedural Textures (Zero First-Switch Hitch) ----------

interface CosmicSprites {
  nebulaClouds: (HTMLCanvasElement | null)[];
  godrayWheel: HTMLCanvasElement | null;
  planetDisc: HTMLCanvasElement | null;
}

const COSMIC_CLOUD_DEFS: [[number, number, number], number][] = [
  [[40, 70, 255], 11],
  [[130, 60, 255], 22],
  [[30, 190, 210], 33],
  [[70, 40, 200], 44],
  [[255, 170, 90], 55],
  [[50, 110, 255], 66],
];

const PLANET_SIZE = 128;
const PLANET_BANDS = 4;

let cosmicSpritesState: CosmicSprites | null = null;
let cosmicBakeStep = 0;
let cosmicBakeScheduled = false;
let planetWorkCanvas: HTMLCanvasElement | null = null;
let planetWorkCtx: CanvasRenderingContext2D | null = null;
let planetWorkImg: ImageData | null = null;

const COSMIC_TOTAL_STEPS = 1 + COSMIC_CLOUD_DEFS.length + PLANET_BANDS;

function nowMs(): number {
  return typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function bakeSingleNebulaCloud(
  col: [number, number, number],
  sd: number
): HTMLCanvasElement | null {
  const N = 72;
  const c = createOffscreenCanvas(N, N);
  if (!c) return null;
  const x = c.getContext("2d");
  if (!x || typeof x.createImageData !== "function") return null;
  const id = x.createImageData(N, N);
  const scale = 96 / N;
  for (let py = 0; py < N; py++) {
    for (let px = 0; px < N; px++) {
      const dx = (px - N / 2) / (N / 2);
      const dy = (py - N / 2) / (N / 2);
      const r = Math.min(1, Math.hypot(dx, dy));
      const n = fbm(px * scale * 0.052 + sd, py * scale * 0.052 + sd * 0.7, 3);
      const v = Math.max(0, n - 0.34) * 2.2 * Math.pow(1 - r, 1.6);
      const idx = (py * N + px) * 4;
      id.data[idx] = col[0];
      id.data[idx + 1] = col[1];
      id.data[idx + 2] = col[2];
      id.data[idx + 3] = Math.min(255, Math.round(v * 255));
    }
  }
  x.putImageData(id, 0, 0);
  return c;
}

function bakeGodrayWheel(): HTMLCanvasElement | null {
  const godrayWheel = createOffscreenCanvas(256, 256);
  if (!godrayWheel) return null;
  const rx = godrayWheel.getContext("2d");
  if (!rx) return null;
  const rRng = createRng(808);
  rx.translate(128, 128);
  for (let i = 0; i < 64; i++) {
    const a = rRng() * Math.PI * 2;
    const w = 0.014 + rRng() * 0.04;
    const L = 64 + rRng() * 64;
    const g = rx.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L);
    g.addColorStop(0, `rgba(174,203,255,${0.26 + rRng() * 0.28})`);
    g.addColorStop(1, "rgba(174,203,255,0)");
    rx.fillStyle = g;
    rx.beginPath();
    rx.moveTo(0, 0);
    rx.arc(0, 0, L, a - w, a + w);
    rx.closePath();
    rx.fill();
  }
  return godrayWheel;
}

function bakePlanetBand(bandIdx: number): HTMLCanvasElement | null {
  if (!planetWorkCanvas || !planetWorkCtx || !planetWorkImg) {
    const c = createOffscreenCanvas(PLANET_SIZE, PLANET_SIZE);
    if (!c) return null;
    const ctx = c.getContext("2d");
    if (!ctx || typeof ctx.createImageData !== "function") return null;
    planetWorkCanvas = c;
    planetWorkCtx = ctx;
    planetWorkImg = ctx.createImageData(PLANET_SIZE, PLANET_SIZE);
  }
  const pid = planetWorkImg;
  const R = PLANET_SIZE * 0.45;
  const half = PLANET_SIZE / 2;
  const sunX = 0.72;
  const sunY = -0.35;
  const sunZ = 0.6;
  const yStart = Math.floor((bandIdx * PLANET_SIZE) / PLANET_BANDS);
  const yEnd = Math.floor(((bandIdx + 1) * PLANET_SIZE) / PLANET_BANDS);

  for (let py = yStart; py < yEnd; py++) {
    for (let px = 0; px < PLANET_SIZE; px++) {
      const nx = (px - half) / R;
      const ny = (py - half) / R;
      const rr = nx * nx + ny * ny;
      const idx = (py * PLANET_SIZE + px) * 4;
      if (rr > 1) {
        const rim = Math.max(0, 1 - (Math.sqrt(rr) - 1) * 8);
        if (rim > 0) {
          pid.data[idx] = 110;
          pid.data[idx + 1] = 165;
          pid.data[idx + 2] = 255;
          pid.data[idx + 3] = Math.round(rim * rim * 145);
        }
        continue;
      }
      const nz = Math.sqrt(1 - rr);
      const u = Math.atan2(nx, nz);
      const band = fbm(u * 1.4 + 4, ny * 6.5 + 2, 3) * 0.65 + fbm(u * 3.1, ny * 16, 2) * 0.35;
      const c1r = lerp(14, 65, band);
      const c1g = lerp(22, 106, band);
      const c1b = lerp(74, 224, band);
      const vMix = clamp((band - 0.6) / 0.3);
      const cr = lerp(c1r, 134, vMix);
      const cg = lerp(c1g, 92, vMix);
      const cb = lerp(c1b, 236, vMix);
      const diff = Math.max(0, nx * sunX + ny * sunY + nz * sunZ);
      const fres = Math.pow(1 - nz, 3);
      const lit = 0.05 + 1.2 * diff;
      pid.data[idx] = Math.min(255, Math.round(cr * lit + 95 * fres * (0.25 + 1.4 * diff)));
      pid.data[idx + 1] = Math.min(255, Math.round(cg * lit + 148 * fres * (0.25 + 1.4 * diff)));
      pid.data[idx + 2] = Math.min(255, Math.round(cb * lit + 255 * fres * (0.25 + 1.4 * diff)));
      pid.data[idx + 3] = Math.round(255 * Math.min(1, (1 - Math.sqrt(rr)) * R));
    }
  }

  if (bandIdx === PLANET_BANDS - 1) {
    planetWorkCtx.putImageData(pid, 0, 0);
    const done = planetWorkCanvas;
    planetWorkCanvas = null;
    planetWorkCtx = null;
    planetWorkImg = null;
    return done;
  }
  return null;
}

function advanceCosmicBake(budgetMs = 3.5): void {
  if (typeof document === "undefined") return;
  if (cosmicBakeStep >= COSMIC_TOTAL_STEPS) return;
  if (!cosmicSpritesState) {
    cosmicSpritesState = {
      nebulaClouds: Array.from({ length: COSMIC_CLOUD_DEFS.length }, () => null),
      godrayWheel: null,
      planetDisc: null,
    };
  }

  const t0 = nowMs();
  while (cosmicBakeStep < COSMIC_TOTAL_STEPS) {
    const step = cosmicBakeStep;
    if (step === 0) {
      const wheel = bakeGodrayWheel();
      if (!wheel) {
        return;
      }
      cosmicSpritesState.godrayWheel = wheel;
    } else if (step <= COSMIC_CLOUD_DEFS.length) {
      const ci = step - 1;
      const [col, sd] = COSMIC_CLOUD_DEFS[ci];
      const cloud = bakeSingleNebulaCloud(col, sd);
      if (!cloud) {
        return;
      }
      cosmicSpritesState.nebulaClouds[ci] = cloud;
    } else {
      const bi = step - 1 - COSMIC_CLOUD_DEFS.length;
      const done = bakePlanetBand(bi);
      if (!done && bi === 0 && !planetWorkCanvas) {
        return;
      }
      if (bi === PLANET_BANDS - 1 && done) {
        cosmicSpritesState.planetDisc = done;
      }
    }
    cosmicBakeStep++;
    if (nowMs() - t0 >= budgetMs) break;
  }

  if (
    cosmicBakeStep < COSMIC_TOTAL_STEPS &&
    !cosmicBakeScheduled &&
    typeof window !== "undefined"
  ) {
    cosmicBakeScheduled = true;
    const runIdle = () => {
      cosmicBakeScheduled = false;
      advanceCosmicBake(4.0);
    };
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
    };
    if (typeof w.requestIdleCallback === "function") {
      w.requestIdleCallback(runIdle, { timeout: 120 });
    } else {
      setTimeout(runIdle, 16);
    }
  }
}

function getCosmicSprites(): CosmicSprites | null {
  if (typeof document === "undefined") return null;
  advanceCosmicBake(3.2);
  return cosmicSpritesState;
}

// ---------- Cosmic Sub-Renderers ----------

function drawStarfieldBg(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  rotYAng: number,
  density: number
): void {
  const count = Math.min(STARFIELD.length, Math.max(120, Math.round(STARFIELD.length * density)));
  const fov = Math.min(W, H) * 0.92;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const s = STARFIELD[i];
    const p = rotY([s.x, s.y, s.z], rotYAng);
    if (p[2] < 4) continue;
    const sx = W / 2 + (p[0] * fov) / p[2];
    const sy = H / 2 + (p[1] * fov) / p[2];
    if (sx < -4 || sx > W + 4 || sy < -4 || sy > H + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(t * (1.5 + s.tw * 3) + s.tw * 40);
    ctx.globalAlpha = tw * clamp(1 - p[2] / 180, 0.25, 1);
    ctx.fillStyle = s.col;
    const rad = Math.max(0.7, (s.r * 55) / p[2]);
    ctx.fillRect(sx - rad * 0.5, sy - rad * 0.5, rad, rad);
  }
  ctx.restore();
}

function drawWarpStreaks(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  travel: number,
  len: number,
  opacity: number
): void {
  if (opacity <= 0.01) return;
  const fov = Math.min(W, H) * 0.82;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < WARP_STREAKS.length; i++) {
    const w = WARP_STREAKS[i];
    const z = ((((w.z0 - travel) % 200) + 200) % 200) + 2;
    const z2 = z + len * w.lenMul;
    const x1 = W / 2 + (w.x * fov) / z;
    const y1 = H / 2 + (w.y * fov) / z;
    const x2 = W / 2 + (w.x * fov) / z2;
    const y2 = H / 2 + (w.y * fov) / z2;
    if (
      (x1 < -40 && x2 < -40) ||
      (x1 > W + 40 && x2 > W + 40) ||
      (y1 < -40 && y2 < -40) ||
      (y1 > H + 40 && y2 > H + 40)
    ) {
      continue;
    }
    ctx.strokeStyle = w.col;
    ctx.globalAlpha = opacity * clamp(1 - z / 200, 0.12, 0.95);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawConstellationEmblem(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  progress: number,
  t: number,
  snarePulse: number
): void {
  const np = Math.floor(CONSTELLATION.pts.length * clamp(progress * 1.25));
  const nl = Math.floor(CONSTELLATION.edges.length * clamp(progress * 1.15 - 0.08));
  const scale = 300 * sc;
  const cx = W / 2 + Math.sin(t * 0.35) * 18 * sc;
  const cy = H / 2 + Math.cos(t * 0.25) * 10 * sc;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  // Connecting star lines
  ctx.strokeStyle = "#a8bcff";
  ctx.lineWidth = 1.3;
  ctx.globalAlpha = 0.72 + snarePulse * 0.25;
  ctx.beginPath();
  for (let i = 0; i < nl; i++) {
    const [a, b] = CONSTELLATION.edges[i];
    const pa = CONSTELLATION.pts[a];
    const pb = CONSTELLATION.pts[b];
    ctx.moveTo(cx + pa[0] * scale, cy + pa[1] * scale);
    ctx.lineTo(cx + pb[0] * scale, cy + pb[1] * scale);
  }
  ctx.stroke();

  // Twinkling constellation stars
  for (let i = 0; i < np; i++) {
    const [vx, vy] = CONSTELLATION.pts[i];
    const px = cx + vx * scale;
    const py = cy + vy * scale;
    const r = (2.1 + hash(i) * 2.2) * sc * (1 + snarePulse * 0.85);
    ctx.fillStyle = "#eaf2ff";
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    if (i % 7 === 0) {
      drawStarGlint(ctx, px, py, r * 4.5, t * 0.4 + i, 0.55 + snarePulse * 0.35, "#a8c4ff");
    }
  }
  ctx.restore();
}

function drawSpiralGalaxy(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  t: number,
  tiltX: number,
  yawY: number,
  offsetY: number,
  camDist: number,
  density: number
): void {
  const fov = Math.min(W, H) * 0.95;
  const count = Math.min(
    GALAXY_STARS.length,
    Math.max(400, Math.round(GALAXY_STARS.length * density))
  );
  const cx = W / 2;
  const cy = H / 2 + offsetY;

  // Core radial glow
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const coreR = (230 * sc * 14) / Math.max(6, camDist);
  const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR);
  cg.addColorStop(0, "rgba(255,224,176,0.75)");
  cg.addColorStop(0.28, "rgba(155,175,255,0.28)");
  cg.addColorStop(1, "rgba(60,70,220,0)");
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
  ctx.fill();

  const spin = t * 0.14;
  for (let i = 0; i < count; i++) {
    const g = GALAXY_STARS[i];
    const p1 = rotY([g.x, g.y, g.z], spin + yawY);
    const p2 = rotX(p1, tiltX);
    const pz = p2[2] + camDist;
    if (pz < 1.2) continue;
    const sx = cx + (p2[0] * fov) / pz;
    const sy = cy + (p2[1] * fov) / pz;
    if (sx < -6 || sx > W + 6 || sy < -6 || sy > H + 6) continue;
    const rad = Math.max(0.7, (g.size * 11 * sc) / pz);
    ctx.fillStyle = g.col;
    ctx.globalAlpha = clamp(1.3 - pz / 34, 0.22, 0.95);
    ctx.fillRect(sx - rad * 0.5, sy - rad * 0.5, rad, rad);
  }
  ctx.restore();
}

function drawNebulaBackdrop(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  t: number,
  beatPulse: number,
  snarePulse: number
): void {
  const sprites = getCosmicSprites();
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  if (sprites) {
    sprites.nebulaClouds.forEach((cloud, i) => {
      const sz = (520 + (i % 3) * 260) * sc;
      const x = W / 2 + (hash(i) - 0.5) * W * 0.72 + Math.sin(t * 0.25 + i) * 60 * sc;
      const y = H / 2 + (hash(i + 9) - 0.5) * H * 0.45;
      ctx.save();
      ctx.globalAlpha = 0.52;
      ctx.translate(x, y);
      if (cloud) {
        ctx.rotate(hash(i + 3) * 6 + t * 0.03 * (i % 2 ? 1 : -1));
        ctx.drawImage(cloud, -sz / 2, -sz / 2, sz, sz);
      } else {
        const [cr, cg, cb] = COSMIC_CLOUD_DEFS[i][0];
        const fg = ctx.createRadialGradient(0, 0, 0, 0, 0, sz * 0.48);
        fg.addColorStop(0, `rgba(${cr},${cg},${cb},0.55)`);
        fg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(0, 0, sz * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // Rotating volumetric god-ray wheel behind silhouette
    if (sprites.godrayWheel) {
      const grSz = 920 * sc * (1 + 0.08 * beatPulse);
      ctx.save();
      ctx.globalAlpha = 0.58 + 0.35 * beatPulse;
      ctx.translate(W / 2, H / 2);
      ctx.rotate(t * 0.09);
      ctx.drawImage(sprites.godrayWheel, -grSz / 2, -grSz / 2, grSz, grSz);
      ctx.restore();
    }
  }

  // Central backlight halo for silhouette contrast
  const haloR = 420 * sc * (1 + 0.1 * snarePulse);
  const hg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, haloR);
  hg.addColorStop(0, `rgba(180,206,255,${0.65 + 0.25 * snarePulse})`);
  hg.addColorStop(0.4, "rgba(110,120,255,0.22)");
  hg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, haloR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBlackHole(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  t: number,
  cx: number,
  cy: number,
  zoom: number,
  snarePulse: number,
  density: number
): void {
  const unit = 82 * sc * zoom;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  // Warm accretion glow
  const glowR = unit * 5.2;
  const gg = ctx.createRadialGradient(cx, cy, unit * 0.9, cx, cy, glowR);
  gg.addColorStop(0, `rgba(255,180,108,${0.32 + 0.24 * snarePulse})`);
  gg.addColorStop(0.45, "rgba(220,90,32,0.12)");
  gg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gg;
  ctx.beginPath();
  ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Camera-facing gravitational lensing Einstein ring
  const lensCount = Math.min(BH_LENS.length, Math.max(250, Math.round(BH_LENS.length * density)));
  for (let i = 0; i < lensCount; i++) {
    const lp = BH_LENS[i];
    const px = cx + lp.x * unit;
    const py = cy + lp.y * unit;
    const rad = lp.size * sc * zoom * 0.95;
    ctx.fillStyle = lp.col;
    ctx.globalAlpha = 0.62;
    ctx.fillRect(px - rad * 0.5, py - rad * 0.5, rad, rad);
  }

  // Keplerian differential-rotation tilted accretion disk (back half)
  const diskCount = Math.min(BH_DISK.length, Math.max(400, Math.round(BH_DISK.length * density)));
  const tilt = -1.28;
  for (let i = 0; i < diskCount; i++) {
    const dp = BH_DISK[i];
    const ang = dp.a0 + (t * 2.2) / Math.pow(dp.r, 1.5);
    const p = rotX([Math.cos(ang) * dp.r, dp.y, Math.sin(ang) * dp.r], tilt);
    if (p[2] > 0) continue;
    const px = cx + p[0] * unit;
    const py = cy + p[1] * unit;
    const rad = dp.size * sc * zoom;
    ctx.fillStyle = dp.col;
    ctx.globalAlpha = 0.72;
    ctx.fillRect(px - rad * 0.5, py - rad * 0.5, rad, rad);
  }
  ctx.restore();

  // Pitch-black Event Horizon Sphere
  ctx.save();
  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.arc(cx, cy, unit * 1.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,215,155,0.65)";
  ctx.lineWidth = Math.max(1.5, 2.2 * sc * zoom);
  ctx.stroke();
  ctx.restore();

  // Front half of accretion disk crossing in front of event horizon
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < diskCount; i++) {
    const dp = BH_DISK[i];
    const ang = dp.a0 + (t * 2.2) / Math.pow(dp.r, 1.5);
    const p = rotX([Math.cos(ang) * dp.r, dp.y, Math.sin(ang) * dp.r], tilt);
    if (p[2] <= 0) continue;
    const px = cx + p[0] * unit;
    const py = cy + p[1] * unit;
    const rad = dp.size * sc * zoom * 1.1;
    ctx.fillStyle = dp.col;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(px - rad * 0.5, py - rad * 0.5, rad, rad);
  }
  ctx.restore();
}

function drawRingedPlanet(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  t: number,
  u: number,
  beatPulse: number
): void {
  const sprites = getCosmicSprites();
  const cx = W * lerp(0.55, 0.46, ioC(u));
  const cy = H * 0.62;
  const rPlanet = 250 * sc;

  // Rising star sun flare behind upper-right rim
  const rv = oE(clamp(u * 2.2));
  const sunX = cx + lerp(160, 260, rv) * sc;
  const sunY = cy - lerp(190, 140, rv) * sc;
  drawStarGlint(
    ctx,
    sunX,
    sunY,
    (160 + 95 * rv + 70 * beatPulse) * sc,
    t * 0.25,
    0.85 * rv,
    "#ffe4b2"
  );

  // Back half of planetary rings
  const drawRings = (front: boolean) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.22);
    ctx.scale(1, 0.28);
    ctx.globalCompositeOperation = "lighter";
    const startA = front ? 0 : Math.PI;
    const endA = front ? Math.PI : Math.PI * 2;
    for (let i = 0; i < 18; i++) {
      const rr = rPlanet * (1.32 + i * 0.055);
      const bandAlpha = (0.14 + 0.16 * Math.abs(Math.sin(i * 1.7 + 0.5))) * (i < 2 ? 0.5 : 1);
      ctx.strokeStyle = `rgba(${185 + (i % 4) * 15},${200 + (i % 3) * 15},255,${bandAlpha})`;
      ctx.lineWidth = (4 + (i % 3) * 2.5) * sc;
      ctx.beginPath();
      ctx.arc(0, 0, rr, startA, endA);
      ctx.stroke();
    }
    ctx.restore();
  };

  drawRings(false);

  // Shaded Gas Giant body
  if (sprites?.planetDisc) {
    const sz = rPlanet * 2.22;
    ctx.drawImage(sprites.planetDisc, cx - sz / 2, cy - sz / 2, sz, sz);
  } else {
    const pg = ctx.createRadialGradient(
      cx + rPlanet * 0.35,
      cy - rPlanet * 0.3,
      rPlanet * 0.1,
      cx,
      cy,
      rPlanet
    );
    pg.addColorStop(0, "#6898ff");
    pg.addColorStop(0.55, "#23388a");
    pg.addColorStop(1, "#070a24");
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(cx, cy, rPlanet, 0, Math.PI * 2);
    ctx.fill();
  }

  drawRings(true);
}

function drawOrbitalRings(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sc: number,
  t: number,
  tiltOffset: number,
  density: number
): void {
  const count = Math.min(
    ORBIT_RING_PTS.length,
    Math.max(300, Math.round(ORBIT_RING_PTS.length * density))
  );
  const unit = 128 * sc;
  const ringTilts = [0.25, -0.14, 0.06];
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < count; i++) {
    const op = ORBIT_RING_PTS[i];
    const dir = op.ringIdx === 1 ? -1 : 1;
    const ang = op.a0 + t * (0.52 - op.ringIdx * 0.14) * dir;
    let v: Vec3 = [Math.cos(ang) * op.r, 0, Math.sin(ang) * op.r * 0.42];
    v = rotZ(v, ringTilts[op.ringIdx] + tiltOffset);
    v = rotX(v, 0.28);
    const persp = 9 / Math.max(2, 9 - v[2]);
    const px = W / 2 + v[0] * unit * persp;
    const py = H / 2 + v[1] * unit * persp;
    const rad = op.size * sc * persp;
    ctx.fillStyle = op.col;
    ctx.globalAlpha = clamp(0.35 + (v[2] + 3) * 0.12, 0.18, 0.92);
    ctx.fillRect(px - rad * 0.5, py - rad * 0.5, rad, rad);
  }
  ctx.restore();
}

function drawTipGlints(
  ctx: CanvasRenderingContext2D,
  tips: [number, number][],
  count: number,
  seed: number,
  t: number,
  beatPulse: number,
  sc: number,
  sheen: number
): void {
  for (let i = 0; i < count; i++) {
    const tip = tips[Math.floor(hash(seed + i * 7.3) * tips.length)];
    if (!tip) continue;
    const ph = (t * 1.2 + hash(i + seed) * 3) % 1;
    const r = (24 + 54 * Math.pow(Math.sin(Math.PI * ph), 3)) * sc * (1 + beatPulse * 0.85) * sheen;
    drawStarGlint(ctx, tip[0], tip[1], r, t * 0.5 + i, 0.9, "#d6e6ff");
  }
}

// ---------- Main Exported Effect ----------

let cosmicStage: HTMLCanvasElement | null = null;

export function drawKiroCosmicVoyage(effectCtx: EffectContext): void {
  const { ctx, width: W, height: H, params } = effectCtx;
  if (W <= 0 || H <= 0) return;

  const sceneMode = Math.round(params?.sceneMode ?? 0);
  const starDensity = clamp(Number(params?.starDensity ?? 1.0), 0.35, 2.0);
  const chromeSheen = clamp(Number(params?.chromeSheen ?? 1.2), 0.3, 2.0);
  const warpSpeed = clamp(Number(params?.warpSpeed ?? 1.0), 0.3, 2.5);
  const glitchIntensity = clamp(Number(params?.glitchIntensity ?? 1.0), 0, 2.0);
  const hudDetail = clamp(Number(params?.hudDetail ?? 1.0), 0, 1.5);

  const audio: KiroAudioFrame = analyzeKiroAudio(effectCtx, 96);
  const sc = clamp(Math.min(W / 1920, H / 1080), 0.45, 1.3);

  // Warm progressive sprite baker (strictly time-sliced <= 3.2ms per frame, zero hitch)
  advanceCosmicBake(3.2);

  // 8 beats per cosmic shot (all 11 shots from kjstar-cosmic-vj/scene.js)
  const shotDur = audio.bp * 8;
  const totalShots = 11;
  const shotIdx =
    sceneMode >= 1 && sceneMode <= totalShots
      ? sceneMode - 1
      : Math.floor(audio.musicTime / shotDur) % totalShots;
  const lt = sceneMode >= 1 ? audio.t % shotDur : audio.musicTime % shotDur;
  const u = clamp(lt / shotDur);

  const off = ensureHiDpiOffscreen(cosmicStage, W, H, ctx);
  const g = off ? off.ctx : ctx;
  if (off) {
    cosmicStage = off.canvas;
  }

  // Deep space background
  g.fillStyle = "#010208";
  g.fillRect(0, 0, W, H);
  drawStarfieldBg(g, W, H, audio.t, audio.t * 0.015, starDensity);

  let zoomBlur = 0;
  let flash = 0;
  let glitchAmt = 0;
  let glitchSlices = 0;
  const bp = audio.beatPulse;
  const sp = audio.snarePulse;

  if (shotIdx === 0) {
    // 1. Constellation Draw-in + pre-warp buildup
    drawConstellationEmblem(g, W, H, sc, pr(u, 0.04, 0.82), audio.t, sp);
    if (u > 0.75) {
      const w = pr(u, 0.75, 1);
      drawWarpStreaks(g, W, H, w * w * 90 * warpSpeed, w * w * 22, w);
      zoomBlur = w * w * 0.35;
    }
  } else if (shotIdx === 1) {
    // 2. Hyperspace Warp + Chrome Tribal Emblem flying out
    const land = 0.5;
    const speedK = lerp(1, 0.25, oE(pr(u, land, 1)));
    drawWarpStreaks(
      g,
      W,
      H,
      lt * 95 * warpSpeed + 30,
      26 * speedK + 3,
      1 - pr(u, land + 0.12, 1) * 0.78
    );
    const arrive = oE(pr(u, 0, land));
    const logoScale = lerp(45, 290, arrive) * sc * (1 + 0.05 * bp);
    const { projectedTips, projectedStar } = renderChromeBlades3D(g, COSMIC_MESH, {
      cx: W / 2,
      cy: H / 2,
      scale: logoScale,
      rx: 0.14,
      ry: lerp(-2.2, 0.18, arrive),
      rz: lerp(0.55, 0, arrive) + Math.sin(audio.t * 1.2) * 0.04,
      envStyle: "cosmic",
      sheenPhase: audio.t * 0.7,
      contrast: chromeSheen,
    });
    drawTipGlints(g, projectedTips, 3, audio.beatIdx * 3, audio.t, bp, sc, chromeSheen);
    if (u > land) {
      const starR = (55 + 85 * bp) * sc * oE(pr(u, land, land + 0.15));
      drawStarGlint(g, projectedStar[0], projectedStar[1], starR, audio.t * 0.4, 0.95, "#e6efff");
    }
    zoomBlur = (1 - arrive) * 0.38 + 0.08 * sp;
    flash = dec(lt, 0, 10) * 0.75 + dec(u, land, 12) * 0.55;
  } else if (shotIdx === 2) {
    // 3. Spiral Galaxy Side Flyby
    drawSpiralGalaxy(
      g,
      W,
      H,
      sc,
      audio.t,
      0.32,
      lerp(-0.55, 0.45, ioC(u)),
      40 * sc,
      13.5,
      starDensity
    );
    const { projectedTips } = renderChromeBlades3D(g, COSMIC_MESH, {
      cx: W / 2,
      cy: H / 2,
      scale: 280 * sc * (1 + 0.045 * bp),
      rx: 0.08,
      ry: lerp(0.38, -0.28, u),
      rz: 0.06,
      envStyle: "cosmic",
      sheenPhase: audio.t * 0.8,
      contrast: chromeSheen,
    });
    drawTipGlints(g, projectedTips, 3, audio.beatIdx * 5, audio.t, bp, sc, chromeSheen);
    flash = dec(lt, 0, 9) * 0.5;
  } else if (shotIdx === 3) {
    // 4. Spiral Galaxy Overhead Tilted Orbit
    drawSpiralGalaxy(
      g,
      W,
      H,
      sc,
      audio.t,
      0.92,
      lerp(-0.3, 0.3, ioC(u)),
      10 * sc,
      12.2,
      starDensity
    );
    renderChromeBlades3D(g, COSMIC_MESH, {
      cx: W / 2,
      cy: H / 2,
      scale: 245 * sc * (1 + 0.05 * bp),
      rx: -0.18,
      ry: Math.sin(u * Math.PI) * 0.25,
      rz: lerp(-0.14, 0.14, u),
      envStyle: "cosmic",
      sheenPhase: audio.t * 0.9,
      contrast: chromeSheen,
    });
    flash = dec(lt, 0, 9) * 0.45;
  } else if (shotIdx === 4) {
    // 5. Volumetric Nebula + Godrays + Dramatic Black Silhouette Emblem
    drawNebulaBackdrop(g, W, H, sc, audio.t, bp, sp);
    renderChromeBlades3D(g, COSMIC_MESH, {
      cx: W / 2,
      cy: H / 2,
      scale: 295 * sc * (1 + 0.04 * bp),
      rx: 0.05,
      ry: lerp(0.28, -0.24, ioC(u)),
      rz: lerp(0.05, -0.05, u),
      silhouette: true,
      silhouetteColor: "#020206",
    });
    flash = dec(lt, 0, 8) * 0.45;
  } else if (shotIdx === 5) {
    // 6. Interstellar Black Hole + Keplerian Accretion Disk + Lensing Ring
    const bhX = W / 2 + lerp(-90, 90, ioC(u)) * sc;
    const bhY = H / 2 - 20 * sc;
    drawBlackHole(g, W, H, sc, audio.t, bhX, bhY, 1.32, sp, starDensity);
    const { projectedTips } = renderChromeBlades3D(g, COSMIC_MESH, {
      cx: W / 2,
      cy: H * 0.56,
      scale: 245 * sc * (1 + 0.04 * bp),
      rx: 0.06,
      ry: lerp(0.32, -0.32, ioC(u)),
      rz: lerp(-0.06, 0.06, u),
      envStyle: "cosmic",
      sheenPhase: audio.t,
      contrast: chromeSheen,
    });
    drawTipGlints(g, projectedTips, 3, audio.beatIdx * 7, audio.t, bp, sc, chromeSheen);
    flash = dec(lt, 0, 9) * 0.5;
  } else if (shotIdx === 6) {
    // 7. Ringed Gas Giant + Rising Star Flare
    drawRingedPlanet(g, W, H, sc, audio.t, u, bp);
    const { projectedTips } = renderChromeBlades3D(g, COSMIC_MESH, {
      cx: W / 2,
      cy: H * 0.46,
      scale: 275 * sc * (1 + 0.04 * bp),
      rx: 0.06,
      ry: lerp(-0.36, 0.28, ioC(u)),
      rz: lerp(0.08, -0.04, u),
      envStyle: "cosmic",
      sheenPhase: audio.t * 0.9,
      contrast: chromeSheen,
    });
    drawTipGlints(g, projectedTips, 4, audio.beatIdx * 11, audio.t, bp, sc, chromeSheen);
    flash = dec(lt, 0, 6) * 0.65;
  } else if (shotIdx === 7) {
    // 8. 4-Beat Rapid Montage Cuts (chrClose -> warpBurst -> silNeb -> bhClose)
    const cutIdx = audio.beatInBar % 4;
    const cu = audio.beatPhase;
    flash = Math.exp(-cu * 10) * 0.55;
    glitchSlices = Math.round(5 * glitchIntensity);
    glitchAmt = 170 * Math.exp(-cu * 8) * glitchIntensity;

    if (cutIdx === 0) {
      drawSpiralGalaxy(g, W, H, sc, audio.t, 0.25, 0.1, 140 * sc, 16, starDensity * 0.7);
      const { projectedTips } = renderChromeBlades3D(g, COSMIC_MESH, {
        cx: W * 0.54,
        cy: H * 0.52,
        scale: 430 * sc,
        rx: 0.24,
        ry: lerp(0.75, 0.42, cu),
        rz: 0.26,
        envStyle: "cosmic",
        sheenPhase: audio.t * 1.6,
        contrast: chromeSheen * 1.15,
      });
      drawTipGlints(g, projectedTips, 4, 3, audio.t, bp, sc, chromeSheen);
    } else if (cutIdx === 1) {
      drawWarpStreaks(g, W, H, audio.t * 150 * warpSpeed, 34, 1);
      const { projectedStar } = renderChromeBlades3D(g, COSMIC_MESH, {
        cx: W / 2,
        cy: H / 2,
        scale: lerp(380, 260, oE(cu)) * sc,
        ry: lerp(-0.5, 0.5, cu),
        rz: lerp(0.28, -0.1, cu),
        envStyle: "cosmic",
        contrast: chromeSheen,
      });
      drawStarGlint(g, projectedStar[0], projectedStar[1], 115 * sc, audio.t, 1, "#e8f0ff");
      zoomBlur = 0.3 * (1 - cu);
    } else if (cutIdx === 2) {
      drawNebulaBackdrop(g, W, H, sc, audio.t, 1, 1);
      renderChromeBlades3D(g, COSMIC_MESH, {
        cx: W * 0.46,
        cy: H * 0.54,
        scale: 390 * sc,
        rx: -0.16,
        ry: lerp(-0.5, -0.2, cu),
        rz: -0.26,
        silhouette: true,
        silhouetteColor: "#020206",
      });
    } else {
      drawBlackHole(g, W, H, sc, audio.t, W / 2, H / 2, 1.85, 0.85, starDensity * 0.85);
      renderChromeBlades3D(g, COSMIC_MESH, {
        cx: W * 0.55,
        cy: H * 0.62,
        scale: 180 * sc,
        ry: -0.32,
        rz: 0.14,
        envStyle: "cosmic",
        contrast: chromeSheen,
      });
    }
  } else if (shotIdx === 8) {
    // 9. Grand Hero Orbital Showcase (exact kjstar-cosmic-vj 'hero' shot)
    drawSpiralGalaxy(g, W, H, sc, audio.t, 0.5, audio.t * 0.08, 120 * sc, 15.5, starDensity * 0.85);
    drawOrbitalRings(g, W, H, sc, audio.t, Math.sin(audio.t * 0.5) * 0.12, starDensity);
    const a = lerp(-0.9, 0.9, ioC(u));
    const { projectedTips, projectedStar } = renderChromeBlades3D(g, COSMIC_MESH, {
      cx: W / 2,
      cy: H / 2,
      scale: 295 * sc * (1 + 0.055 * bp),
      rx: 0.08,
      ry: a * 0.48 + Math.sin(audio.t * 0.7) * 0.15,
      rz: Math.sin(a) * -0.06,
      envStyle: "cosmic",
      sheenPhase: audio.t * 1.1,
      contrast: chromeSheen * 1.1,
    });
    drawTipGlints(g, projectedTips, 5, audio.beatIdx * 13, audio.t, bp, sc, chromeSheen);
    drawStarGlint(
      g,
      projectedStar[0],
      projectedStar[1],
      (90 + 100 * sp) * sc,
      audio.t * 0.5,
      0.95,
      "#edf3ff"
    );
    flash = dec(lt, 0, 9) * 0.65 + dec(u, 0.5, 10) * 0.35;
    zoomBlur = 0.05 * sp;
  } else if (shotIdx === 9) {
    // 10. Hyperspace Warp-Away Acceleration (exact kjstar-cosmic-vj 'away' shot)
    const w = ioC(u);
    drawWarpStreaks(g, W, H, audio.t * 78 * (0.5 + w) * warpSpeed, 8 + 32 * w, 1);
    const { projectedStar } = renderChromeBlades3D(g, COSMIC_MESH, {
      cx: W / 2,
      cy: H / 2,
      scale: lerp(295, 18, iC(u)) * sc,
      rx: lerp(0, 1.2, w),
      ry: lerp(0, 6.0, w),
      rz: lerp(0, 0.8, w),
      envStyle: "cosmic",
      sheenPhase: audio.t * 1.4,
      contrast: chromeSheen,
      alpha: 1 - iC(u) * 0.85,
    });
    drawStarGlint(
      g,
      projectedStar[0],
      projectedStar[1],
      lerp(75, 340, iC(u)) * sc,
      audio.t * 0.7,
      1,
      "#ffffff"
    );
    zoomBlur = 0.32 * w;
    flash = dec(lt, 0, 10) * 0.6;
  } else {
    // 11. Seamless Return to Constellation Outro (exact kjstar-cosmic-vj 'outro' shot)
    const decel = 1 - pr(u, 0, 0.38);
    if (decel > 0.01) {
      drawWarpStreaks(g, W, H, audio.t * 42 * warpSpeed, 20 * decel, decel);
      zoomBlur = 0.2 * decel;
    }
    drawConstellationEmblem(g, W, H, sc * lerp(1.06, 0.96, ioC(u)), pr(u, 0.06, 0.72), audio.t, sp);
    // Soft dark breath at the tail to loop seamlessly back into Shot 01
    const tailVeil = pr(u, 0.78, 1) * 0.72;
    if (tailVeil > 0.01) {
      g.save();
      g.fillStyle = "#010208";
      g.globalAlpha = tailVeil;
      g.fillRect(0, 0, W, H);
      g.restore();
    }
  }

  // Cosmic Live Visual HUD (exact layout from kjstar-cosmic-vj/scene.js overlay())
  // Respects top UI safe zone so active pointer controls never obscure corner HUD typography
  if (hudDetail > 0.05) {
    const padX = 40 * sc;
    const padY = 34 * sc;
    const topY = getKiroHudTopInset(H, sc, 34);
    g.save();
    g.fillStyle = "rgba(235,240,255,0.88)";
    g.font = fontMono(19 * sc, 600);
    g.textBaseline = "top";
    g.textAlign = "left";
    g.globalAlpha = clamp(hudDetail);
    g.fillText(audio.shortTag.toUpperCase(), padX, topY);
    g.font = fontMono(13 * sc, 500);
    g.globalAlpha = 0.62 * clamp(hudDetail);
    g.fillText("LIVE VISUAL  //  COSMIC VOYAGE", padX, topY + 25 * sc);
    g.textAlign = "right";
    g.textBaseline = "bottom";
    g.fillText(
      `${audio.bpm.toFixed(1)} BPM  //  BAR ${String(audio.barIdx + 1).padStart(2, "0")}.${audio.beatInBar + 1}`,
      W - padX,
      H - padY
    );
    g.restore();
  }

  // Post-FX pass
  if (off) {
    applyKiroPostFX(ctx, off.canvas, W, H, {
      chromaPx: 1.5 + sp * 7.5 * glitchIntensity,
      zoomBlur,
      zoomKick: 1 + 0.015 * bp,
      glitchSlices: glitchSlices || (sp > 0.55 && glitchIntensity > 0.2 ? 4 * glitchIntensity : 0),
      glitchAmt: glitchAmt || 95 * sp * glitchIntensity,
      flash,
      bloomAlpha: 0.18 + 0.14 * bp,
      grain: 0.055,
      vignette: 0.4,
      frameIdx: Math.floor(audio.t * 60),
    });
  }
}

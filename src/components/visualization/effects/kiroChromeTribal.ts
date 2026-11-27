import type { EffectContext } from "./types";
import {
  analyzeKiroAudio,
  applyKiroPostFX,
  buildTribalMesh,
  clamp,
  dec,
  drawStarGlint,
  ensureOffscreen,
  fontSerif,
  hash,
  ioC,
  KIRO_LIME,
  KIRO_TRIBAL_BLADES,
  lerp,
  oC,
  oE,
  pr,
  projectTribalPoint,
  renderChromeBlades3D,
  type KiroAudioFrame,
} from "./kiroMotionCore";

// ============================================================================
// KIRO 3D Tribal Chrome Studio — 「部落铬金」
// Full replication of kiro-motion-studio/examples/kiro-3d-logo
// Tapered Bézier Tribal Blades + Studio Blueprint Guides + Acid-Lime Silhouette
// & Obsidian Chrome Beat-Cut Montage + 4-Point Tip Glints + Editorial Serif HUD
// ============================================================================

export const CHROME_SCENE_NAMES = [
  "鼓点卡点剪辑 MONTAGE",
  "01 建筑蓝图 BLUEPRINT",
  "02 暗室铬金 CHROME HERO",
  "03 荧光剪影 LIME SIL",
  "04 微距特写 MACRO",
  "05 极速交替 FLASH CUTS",
  "06 旋转定版 FINALE",
] as const;

interface ChromeAccentTheme {
  accent: string;
  glowInner: string;
  glowOuter: string;
  glowAltInner: string;
  glowAltOuter: string;
  guideLine: string;
}

function resolveAccentTheme(idx: number): ChromeAccentTheme {
  const mode = Math.round(idx || 0);
  if (mode === 1) {
    // Silver Ice (No-Pink / Cool Chrome)
    return {
      accent: "#e4eaff",
      glowInner: "#e8eeff",
      glowOuter: "#10162b",
      glowAltInner: "#c4d4ff",
      glowAltOuter: "#070b18",
      guideLine: "#454c5e",
    };
  }
  if (mode === 2) {
    // Klein Electric Blue
    return {
      accent: "#365cff",
      glowInner: "#4a6eff",
      glowOuter: "#040826",
      glowAltInner: "#2648ff",
      glowAltOuter: "#020416",
      guideLine: "#3b4266",
    };
  }
  if (mode === 3) {
    // Solar Gold
    return {
      accent: "#ffb830",
      glowInner: "#ffd464",
      glowOuter: "#261500",
      glowAltInner: "#ffb020",
      glowAltOuter: "#160a00",
      guideLine: "#59482e",
    };
  }
  // 0: Authentic kiro-3d-logo Acid Lime (#c6ff00)
  return {
    accent: KIRO_LIME,
    glowInner: "#d4ff3a",
    glowOuter: "#1d2a00",
    glowAltInner: "#c6ff00",
    glowAltOuter: "#0e1500",
    guideLine: "#3a3d44",
  };
}

const TRIBAL_MESH = buildTribalMesh(KIRO_TRIBAL_BLADES, { c: [1.3, -0.16], r: 0.24 }, 3.2);

// Blueprint guide line definitions matching kiro-3d-logo/scene.js
const BLUEPRINT_ELLIPSE: [number, number][] = Array.from({ length: 97 }, (_, i) => {
  const a = (i / 96) * Math.PI * 2;
  return [Math.cos(a) * 2.35, Math.sin(a) * 0.95 - 0.05];
});

const BLUEPRINT_LINES: [number, number][][] = [
  BLUEPRINT_ELLIPSE,
  [
    [-1.75, -0.62],
    [1.75, -0.62],
    [1.75, 0.66],
    [-1.75, 0.66],
    [-1.75, -0.62],
  ],
  [
    [-3.6, 0.05],
    [3.6, 0.05],
  ],
  [
    [0, -1.9],
    [0, 1.9],
  ],
  [
    [-3.1, 1.75],
    [3.1, -1.75],
  ],
  [
    [-2.4, -1.75],
    [2.1, 1.75],
  ],
  [
    [-1.75, -0.3],
    [1.75, -0.3],
  ],
  [
    [-1.75, 0.42],
    [1.75, 0.42],
  ],
];

const BLUEPRINT_DOTS: [number, number][] = [
  [-2.35, 0.05],
  [2.35, 0.05],
  [0, -0.9],
  [0, 1.0],
  [1.62, -0.62],
  [-1.2, 0.66],
];

function drawRadialStudioBg(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  inner: string,
  outer: string,
  cxRatio = 0.5,
  cyRatio = 0.55
): void {
  const cx = W * cxRatio;
  const cy = H * cyRatio;
  const r = Math.max(W, H) * 0.72;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function drawBlueprintGuides(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  scale: number,
  rx: number,
  ry: number,
  rz: number,
  u: number,
  col: string
): void {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 1.25;
  ctx.globalAlpha = 0.75;

  BLUEPRINT_LINES.forEach((pts, idx) => {
    const prog = oE(pr(u, idx * 0.07, idx * 0.07 + 0.28));
    if (prog <= 0.01) return;
    const count = Math.max(2, Math.floor(prog * pts.length));
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const [px, py] = projectTribalPoint(pts[i], 0, rx, ry, rz, W / 2, H / 2, scale);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  });

  BLUEPRINT_DOTS.forEach((pt, idx) => {
    const du = oE(pr(u, 0.1 + idx * 0.08, 0.25 + idx * 0.08));
    if (du <= 0.01) return;
    const [px, py] = projectTribalPoint(pt, 0, rx, ry, rz, W / 2, H / 2, scale);
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1.5, scale * 0.02 * du), 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawChromeTipGlints(
  ctx: CanvasRenderingContext2D,
  tips: [number, number][],
  count: number,
  seed: number,
  t: number,
  beatPulse: number,
  sc: number,
  glintIntensity: number,
  accent: string
): void {
  if (glintIntensity <= 0.05 || count <= 0) return;
  for (let i = 0; i < count; i++) {
    const tip = tips[Math.floor(hash(seed + i * 7.3) * tips.length)];
    if (!tip) continue;
    const ph = (t * 1.3 + hash(i + seed) * 3) % 1;
    const r =
      (24 + 52 * Math.pow(Math.sin(Math.PI * ph), 3)) * sc * (1 + 0.9 * beatPulse) * glintIntensity;
    drawStarGlint(ctx, tip[0], tip[1], r, t * 0.6 + i, 0.94, accent);
  }
}

// ---------- Main Exported Effect ----------

let chromeStage: HTMLCanvasElement | null = null;

export function drawKiroChromeTribal(effectCtx: EffectContext): void {
  const { ctx, width: W, height: H, params } = effectCtx;
  if (W <= 0 || H <= 0) return;

  const sceneMode = Math.round(params?.sceneMode ?? 0);
  const accentTheme = resolveAccentTheme(Number(params?.accentTheme ?? 0));
  const glintIntensity = clamp(Number(params?.glintIntensity ?? 1.2), 0, 2.0);
  const cameraEnergy = clamp(Number(params?.cameraEnergy ?? 1.0), 0.3, 2.0);
  const chromeContrast = clamp(Number(params?.chromeContrast ?? 1.2), 0.5, 2.0);

  const audio: KiroAudioFrame = analyzeKiroAudio(effectCtx, 120);
  const sc = clamp(Math.min(W / 1920, H / 1080), 0.45, 1.3);
  const bp = audio.beatPulse;
  const t = audio.t;

  // 16s master studio choreography (matches kiro-3d-logo timeline cadence)
  const LOOP = 16;
  const T = ((audio.musicTime % LOOP) + LOOP) % LOOP;

  let phase:
    | "blueprint"
    | "chromeHero"
    | "limeSilhouette"
    | "chromeMacro"
    | "rapidFlashCut"
    | "spinOut";
  let u = 0;
  if (sceneMode >= 1 && sceneMode <= 6) {
    const map: (typeof phase)[] = [
      "blueprint",
      "chromeHero",
      "limeSilhouette",
      "chromeMacro",
      "rapidFlashCut",
      "spinOut",
    ];
    phase = map[sceneMode - 1];
    u = (t % 4) / 4;
  } else if (T < 3.2) {
    phase = "blueprint";
    u = T / 3.2;
  } else if (T < 6.0) {
    phase = "chromeHero";
    u = (T - 3.2) / 2.8;
  } else if (T < 11.6) {
    phase = "rapidFlashCut";
    u = (T - 6.0) / 5.6;
  } else {
    phase = "spinOut";
    u = (T - 11.6) / 4.4;
  }

  const off = ensureOffscreen(chromeStage, W, H);
  const g = off ? off.ctx : ctx;
  if (off) {
    chromeStage = off.canvas;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  let darkOverlay = true;
  let flash = 0;
  let zoomBlur = 0;
  const baseScale = 310 * sc;

  if (phase === "blueprint") {
    // 1. Studio Light Grey + Progressive Blueprint Guides + Chrome Sculpture
    drawRadialStudioBg(g, W, H, "#e9ebee", "#9a9ea6", 0.5, 0.3);
    darkOverlay = false;
    const scale = lerp(0.76, 1.02, ioC(u)) * baseScale * (1 + 0.04 * bp);
    const ry = -0.28 + u * 0.32 * cameraEnergy;
    const rx = -0.08 + Math.sin(t * 0.5) * 0.04;
    drawBlueprintGuides(g, W, H, scale, rx, ry, 0, u, accentTheme.guideLine);
    renderChromeBlades3D(g, TRIBAL_MESH, {
      cx: W / 2,
      cy: H / 2,
      scale,
      rx,
      ry,
      rz: 0,
      accentColor: accentTheme.accent,
      envStyle: "studioLime",
      sheenPhase: t * 0.6,
      contrast: chromeContrast,
    });
    flash = Math.pow(pr(u, 0.9, 1), 3) * 0.85;
  } else if (phase === "chromeHero") {
    // 2. Obsidian Studio Chrome Hero + 4 Tip Glints
    drawRadialStudioBg(g, W, H, "#14161a", "#000000", 0.5, 0.5);
    const scale = lerp(1.0, 1.24, oC(u)) * baseScale * (1 + 0.05 * bp);
    const { projectedTips } = renderChromeBlades3D(g, TRIBAL_MESH, {
      cx: W / 2,
      cy: H / 2,
      scale,
      rx: 0.12,
      ry: lerp(0.45, -0.22, ioC(u)) * cameraEnergy,
      rz: lerp(0.06, -0.05, u) * cameraEnergy,
      accentColor: accentTheme.accent,
      envStyle: "studioLime",
      sheenPhase: t * 0.9,
      contrast: chromeContrast * 1.1,
    });
    drawChromeTipGlints(
      g,
      projectedTips,
      4,
      audio.beatIdx * 10,
      t,
      bp,
      sc,
      glintIntensity,
      accentTheme.accent
    );
    flash = dec(u, 0, 12) * 0.75;
  } else if (phase === "limeSilhouette") {
    // 3. Electric Acid-Lime Radial Studio + Razor-Sharp Black Silhouette
    drawRadialStudioBg(g, W, H, accentTheme.glowInner, accentTheme.glowOuter, 0.5, 0.6);
    const sw = ioC(u);
    renderChromeBlades3D(g, TRIBAL_MESH, {
      cx: W / 2,
      cy: H / 2,
      scale: lerp(0.95, 1.32, oC(u)) * baseScale * (1 + 0.08 * bp),
      rx: 0.2 * cameraEnergy,
      ry: lerp(0.6, -0.45, sw) * cameraEnergy,
      rz: lerp(-0.24, 0.14, sw) * cameraEnergy,
      silhouette: true,
      silhouetteColor: "#050505",
    });
  } else if (phase === "chromeMacro") {
    // 4. Dramatic Dutch-Angle Chrome Macro Close-Up
    drawRadialStudioBg(g, W, H, "#14161a", "#000000", 0.5, 0.5);
    const sw = ioC(u);
    const { projectedTips } = renderChromeBlades3D(g, TRIBAL_MESH, {
      cx: W * 0.52,
      cy: H * 0.52,
      scale: 1.56 * baseScale * (1 + 0.05 * bp),
      rx: 0.28 * cameraEnergy,
      ry: lerp(0.75, -0.45, sw) * cameraEnergy,
      rz: lerp(0.26, -0.22, sw) * cameraEnergy,
      accentColor: accentTheme.accent,
      envStyle: "studioLime",
      sheenPhase: t * 1.4,
      contrast: chromeContrast * 1.2,
    });
    drawChromeTipGlints(
      g,
      projectedTips,
      4,
      audio.beatIdx * 13,
      t,
      bp,
      sc,
      glintIntensity,
      accentTheme.accent
    );
  } else if (phase === "rapidFlashCut") {
    // 5. Signature 9-Cut Alternation: silA / chrB / silC / chrD / silE / chrF / silG / chrH / silI
    const cutIdx = Math.min(8, Math.floor(u * 9));
    const cu = (u * 9) % 1;
    const sw = ioC(cu);
    const isSil = cutIdx % 2 === 0;
    flash = Math.exp(-cu * 11) * (cutIdx === 0 ? 0.7 : 0.35);

    if (isSil) {
      const k = Math.floor(cutIdx / 2); // 0..4
      const alt = k === 1 || k === 4;
      drawRadialStudioBg(
        g,
        W,
        H,
        alt ? accentTheme.glowAltInner : accentTheme.glowInner,
        alt ? accentTheme.glowAltOuter : accentTheme.glowOuter,
        alt ? 0.35 : 0.5,
        alt ? 0.4 : 0.62
      );
      const presets: [number, number, number, number][] = [
        [lerp(0.9, 1.25, oC(cu)), 0.2, lerp(0.55, -0.3, sw), lerp(-0.25, 0.08, sw)],
        [1.45, -0.2, lerp(-0.6, 0.2, sw), 0.28],
        [lerp(1.05, 1.32, sw), 0.45, lerp(-0.8, 0.5, sw), -0.18],
        [
          lerp(1.5, 0.9, oC(cu)),
          lerp(-0.9, 0.1, oE(cu)),
          lerp(1.2, -0.1, oE(cu)),
          lerp(0.45, 0, oE(cu)),
        ],
        [1.48, 0.28, lerp(0.7, -0.4, sw), -0.28],
      ];
      const [sMul, rx, ry, rz] = presets[k % presets.length];
      renderChromeBlades3D(g, TRIBAL_MESH, {
        cx: W / 2,
        cy: H / 2,
        scale: sMul * baseScale * (1 + 0.07 * bp),
        rx: rx * cameraEnergy,
        ry: ry * cameraEnergy,
        rz: rz * cameraEnergy,
        silhouette: true,
        silhouetteColor: "#050505",
      });
    } else {
      const k = Math.floor(cutIdx / 2); // 0..3
      drawRadialStudioBg(g, W, H, "#121318", "#000000", 0.5, 0.5);
      const presets: [number, number, number, number, number, number][] = [
        [0.46, 0.52, 1.52, 0.24, lerp(0.7, 0.35, sw), 0.22],
        [0.54, 0.48, 1.62, -0.24, lerp(-0.6, -0.35, sw), -0.3],
        [0.5, 0.52, lerp(1.48, 1.65, sw), 0.42, lerp(0.35, -0.35, sw), lerp(-0.18, 0.18, sw)],
        [0.54, 0.5, lerp(1.62, 1.25, oC(cu)), 0.1, lerp(-0.85, -0.35, oC(cu)), 0.16],
      ];
      const [cxr, cyr, sMul, rx, ry, rz] = presets[k % presets.length];
      const { projectedTips } = renderChromeBlades3D(g, TRIBAL_MESH, {
        cx: W * cxr,
        cy: H * cyr,
        scale: sMul * baseScale * (1 + 0.05 * bp),
        rx: rx * cameraEnergy,
        ry: ry * cameraEnergy,
        rz: rz * cameraEnergy,
        accentColor: accentTheme.accent,
        envStyle: "studioLime",
        sheenPhase: t * 1.4,
        contrast: chromeContrast * 1.15,
      });
      drawChromeTipGlints(
        g,
        projectedTips,
        3,
        k * 13 + audio.beatIdx,
        t,
        bp,
        sc,
        glintIntensity,
        accentTheme.accent
      );
    }
  } else {
    // 6. Spin-Out -> Final Hero Cover Lock-up (exact kiro-3d-logo out + final + cover)
    drawRadialStudioBg(g, W, H, "#141800", "#000000", 0.5, 0.56);
    if (u < 0.45) {
      const su = ioC(u / 0.45);
      const { projectedTips } = renderChromeBlades3D(g, TRIBAL_MESH, {
        cx: W / 2,
        cy: H / 2,
        scale: lerp(1.12, 0.36, Math.pow(u / 0.45, 2.0)) * baseScale,
        rx: lerp(0.1, 1.2, su),
        ry: lerp(-0.2, 3.2, su),
        rz: lerp(0, 0.55, su),
        accentColor: accentTheme.accent,
        envStyle: "studioLime",
        sheenPhase: t * 1.3,
        contrast: chromeContrast,
      });
      drawChromeTipGlints(
        g,
        projectedTips,
        2,
        77,
        t,
        bp,
        sc,
        glintIntensity * 0.8,
        accentTheme.accent
      );
      zoomBlur = 0.25 * su;
    } else {
      const fu = oE((u - 0.45) / 0.22);
      const scale = lerp(1.52, 1.06, fu) * baseScale * (1 + 0.04 * bp);
      drawBlueprintGuides(
        g,
        W,
        H,
        scale,
        0.05,
        lerp(0.55, -0.08, fu),
        0,
        1,
        "rgba(138,168,42,0.5)"
      );
      const { projectedTips } = renderChromeBlades3D(g, TRIBAL_MESH, {
        cx: W / 2,
        cy: H / 2,
        scale,
        rx: 0.05,
        ry: lerp(0.55, -0.08, fu),
        rz: 0,
        accentColor: accentTheme.accent,
        envStyle: "studioLime",
        sheenPhase: t * 0.7,
        contrast: chromeContrast * 1.15,
      });
      drawChromeTipGlints(
        g,
        projectedTips,
        5,
        99,
        t,
        bp,
        sc,
        glintIntensity * 1.15,
        accentTheme.accent
      );
      flash = dec(u, 0.45, 14) * 0.85;
    }
  }

  // High-Fashion Editorial Serif Corner Typography (exact kiro-3d-logo drawOverlay/renderCover)
  const pad = 34 * sc;
  g.save();
  g.fillStyle = darkOverlay ? "rgba(255,255,255,0.9)" : "rgba(20,20,24,0.9)";
  g.font = fontSerif(24 * sc, 500);
  g.textBaseline = "top";
  g.textAlign = "left";
  g.fillText(audio.shortTag.toUpperCase(), pad, pad);
  g.fillText("Visual Studio", pad, pad + 28 * sc);

  g.textAlign = "right";
  g.fillText("Vol.01", W - pad, pad);
  g.fillText(`${Math.round(audio.bpm)} BPM`, W - pad, pad + 28 * sc);

  g.textBaseline = "bottom";
  g.fillText(audio.shortTag.toUpperCase(), W - pad, H - pad - 28 * sc);
  g.fillText("Visual Studio", W - pad, H - pad);

  g.textAlign = "left";
  g.fillText("Chrome / Beat-driven", pad, H - pad - 28 * sc);
  g.fillText("3D Tribal Motion", pad, H - pad);
  g.restore();

  if (off) {
    applyKiroPostFX(ctx, off.canvas, W, H, {
      chromaPx: 1.0 + bp * 4.5,
      zoomBlur,
      zoomKick: 1 + 0.015 * bp,
      flash,
      bloomAlpha: 0.14 + 0.12 * bp,
      grain: 0.045,
      vignette: darkOverlay ? 0.3 : 0.14,
      frameIdx: Math.floor(t * 60),
    });
  }
}

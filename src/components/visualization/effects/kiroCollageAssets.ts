import { createOffscreenCanvas, createRng, fbm, fontHand } from "./kiroMotionCore";

// ============================================================================
// KIRO Sunny Collage — Procedural Asset Bakery & 12fps Boiling Doodler
// Faithfully migrated from kiro-motion-studio/examples/baifu-collage-vj
// ============================================================================

export function drawSkyGradient(
  g: CanvasRenderingContext2D,
  W: number,
  H: number,
  top = "#2a74d8",
  mid = "#6fb2f2",
  hor = "#d6eeff",
  y0 = 0,
  y1 = H
): void {
  const lg = g.createLinearGradient(0, y0, 0, y1);
  lg.addColorStop(0, top);
  lg.addColorStop(0.55, mid);
  lg.addColorStop(1, hor);
  g.fillStyle = lg;
  g.fillRect(0, 0, W, H);
}

/** Paper-cutout sticker effect: white paper border + soft drop shadow + paper fibers. */
export function makeSticker(src: HTMLCanvasElement, border = 5, shadow = true): HTMLCanvasElement {
  const pad = border + 16;
  const c = createOffscreenCanvas(src.width + pad * 2, src.height + pad * 2);
  if (!c) return src;
  const g = c.getContext("2d");
  if (!g) return src;

  const sil = createOffscreenCanvas(src.width, src.height);
  const ring = createOffscreenCanvas(c.width, c.height);
  if (!sil || !ring) {
    g.drawImage(src, pad, pad);
    return c;
  }
  const sg = sil.getContext("2d");
  const rg = ring.getContext("2d");
  if (!sg || !rg) {
    g.drawImage(src, pad, pad);
    return c;
  }

  sg.drawImage(src, 0, 0);
  sg.globalCompositeOperation = "source-in";
  sg.fillStyle = "#fbfaf4";
  sg.fillRect(0, 0, sil.width, sil.height);

  for (let a = 0; a < 8; a++) {
    const an = (a / 8) * Math.PI * 2;
    rg.drawImage(sil, pad + Math.cos(an) * border, pad + Math.sin(an) * border);
  }
  rg.drawImage(sil, pad, pad);

  if (shadow) {
    g.save();
    g.shadowColor = "rgba(20,30,20,0.36)";
    g.shadowBlur = 12;
    g.shadowOffsetX = 4;
    g.shadowOffsetY = 7;
    g.drawImage(ring, 0, 0);
    g.restore();
  } else {
    g.drawImage(ring, 0, 0);
  }
  g.drawImage(src, pad, pad);

  // Paper fiber speckles
  const r = createRng(src.width * 7 + src.height);
  g.save();
  g.globalCompositeOperation = "source-atop";
  g.globalAlpha = 0.06;
  for (let i = 0; i < 140; i++) {
    g.fillStyle = r() < 0.5 ? "#000" : "#fff";
    g.fillRect(r() * c.width, r() * c.height, 1 + r() * 3, 1);
  }
  g.restore();
  return c;
}

export function bakeCloud(seed: number, w = 420, h = 250): HTMLCanvasElement | null {
  const c = createOffscreenCanvas(w, h);
  if (!c) return null;
  const g = c.getContext("2d");
  if (!g) return null;
  const r = createRng(seed);
  const blobs: [number, number, number][] = [];
  for (let i = 0; i < 110; i++) {
    const u = r();
    const x = w * (0.1 + 0.8 * u);
    const dome = Math.sin(Math.PI * u);
    const rad = h * (0.05 + 0.13 * (0.4 + 0.6 * dome) * (0.5 + r()));
    const top = h * 0.8 - dome * h * (0.25 + 0.4 * fbm(u * 4 + seed, seed, 3));
    const y = top + r() * (h * 0.8 - top) * 0.9 + rad * 0.2;
    blobs.push([x, y, rad]);
  }
  blobs.sort((a, b) => b[1] - a[1]);
  for (const [x, y, rad] of blobs) {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.62, "rgba(250,252,255,0.92)");
    gr.addColorStop(1, "rgba(240,246,255,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }
  g.globalCompositeOperation = "source-atop";
  const lg = g.createLinearGradient(0, h * 0.35, 0, h);
  lg.addColorStop(0, "rgba(255,255,255,0)");
  lg.addColorStop(1, "rgba(110,135,180,0.44)");
  g.fillStyle = lg;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = "destination-out";
  const cut = g.createLinearGradient(0, h * 0.78, 0, h * 0.95);
  cut.addColorStop(0, "rgba(0,0,0,0)");
  cut.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = cut;
  g.fillRect(0, 0, w, h);
  return c;
}

function drawTree(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  r: () => number
): void {
  g.fillStyle = "#3b2a1c";
  g.fillRect(x - s * 0.06, y - s * 0.6, s * 0.12, s * 0.6);
  if (r() < 0.5) {
    const cols = ["#183d22", "#1f4d29", "#26602f"];
    for (let k = 0; k < 3; k++) {
      g.fillStyle = cols[k];
      g.beginPath();
      g.moveTo(x, y - s * (2.2 - k * 0.45));
      g.lineTo(x - s * (0.55 - k * 0.1), y - s * (0.6 + k * 0.35));
      g.lineTo(x + s * (0.55 - k * 0.1), y - s * (0.6 + k * 0.35));
      g.fill();
    }
  } else {
    for (let k = 0; k < 8; k++) {
      const a = r() * Math.PI * 2;
      const d = r() * s * 0.45;
      g.fillStyle = `hsl(${95 + r() * 30},${40 + r() * 20}%,${18 + r() * 18}%)`;
      g.beginPath();
      g.arc(
        x + Math.cos(a) * d,
        y - s * 1.1 + Math.sin(a) * d * 0.8,
        s * (0.35 + r() * 0.25),
        0,
        Math.PI * 2
      );
      g.fill();
    }
  }
}

export function bakeHills(
  seed: number,
  w: number,
  h: number,
  baseY: number,
  amp: number,
  cols: [string, string, string],
  trees = 0
): HTMLCanvasElement | null {
  const c = createOffscreenCanvas(w, h);
  if (!c) return null;
  const g = c.getContext("2d");
  if (!g) return null;
  const r = createRng(seed);
  const ph = [r() * 6, r() * 6, r() * 6];
  const f = [1.3 + r(), 3 + r() * 2, 7 + r() * 3];
  const yAt = (x: number) =>
    baseY -
    amp *
      (0.55 * Math.sin((x / w) * Math.PI * f[0] + ph[0]) +
        0.3 * Math.sin((x / w) * Math.PI * f[1] + ph[1]) +
        0.12 * Math.sin((x / w) * Math.PI * f[2] + ph[2]));

  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += 10) g.lineTo(x, yAt(x));
  g.lineTo(w, h);
  g.closePath();
  const lg = g.createLinearGradient(0, baseY - amp, 0, h);
  lg.addColorStop(0, cols[0]);
  lg.addColorStop(0.45, cols[1]);
  lg.addColorStop(1, cols[2]);
  g.fillStyle = lg;
  g.fill();

  g.save();
  g.clip();
  for (let i = 0; i < 80; i++) {
    const x = r() * w;
    const y = baseY - amp + r() * (h - baseY + amp);
    const rr = 30 + r() * 110;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, r() < 0.5 ? "rgba(230,255,140,0.18)" : "rgba(10,50,10,0.16)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  g.lineCap = "round";
  const strokeCount = Math.min(1800, Math.floor((w * h) / 280));
  for (let i = 0; i < strokeCount; i++) {
    const x = r() * w;
    const y0 = yAt(x);
    const y = y0 + Math.pow(r(), 0.7) * (h - y0);
    const d = (y - y0) / (h - y0 + 1);
    const L = 3 + d * 12 * r();
    g.strokeStyle = `hsla(${85 + r() * 40},${45 + r() * 30}%,${18 + r() * 34}%,${0.35 + r() * 0.4})`;
    g.lineWidth = 0.8 + d * 1.5;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * L * 0.6, y - L);
    g.stroke();
  }
  g.restore();

  for (let i = 0; i < trees; i++) {
    const x = r() * w;
    const y = yAt(x) + 4 + r() * 14;
    drawTree(g, x, y, 10 + r() * 18, r);
  }
  return c;
}

type FlowerKind = "daisy" | "cosmos" | "corn" | "poppy" | "lav";

function drawFlowerDisc(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  R: number,
  a: string,
  b: string,
  r: () => number
): void {
  const gr = g.createRadialGradient(x - R * 0.3, y - R * 0.3, 0, x, y, R);
  gr.addColorStop(0, a);
  gr.addColorStop(1, b);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, R, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(90,40,0,0.35)";
  for (let i = 0; i < 16; i++) {
    const an = r() * Math.PI * 2;
    const d = r() * R * 0.8;
    g.fillRect(x + Math.cos(an) * d, y + Math.sin(an) * d, 2, 2);
  }
}

export function bakeFlower(kind: FlowerKind, R: number, seed = 1): HTMLCanvasElement | null {
  const c = createOffscreenCanvas(R * 2.4, R * 2.4);
  if (!c) return null;
  const g = c.getContext("2d");
  if (!g) return null;
  const r = createRng(seed);
  const cx = c.width / 2;
  const cy = c.height / 2;

  const petals = (n: number, len: number, wid: number, col: string, col2: string) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.15;
      g.save();
      g.translate(cx, cy);
      g.rotate(a);
      const lg = g.createLinearGradient(0, 0, len, 0);
      lg.addColorStop(0, col2);
      lg.addColorStop(1, col);
      g.fillStyle = lg;
      g.beginPath();
      g.ellipse(len * 0.55, 0, len * 0.5, wid * (0.8 + r() * 0.3), 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  };

  if (kind === "daisy") {
    petals(14, R, R * 0.17, "#ffffff", "#e8e8e0");
    drawFlowerDisc(g, cx, cy, R * 0.3, "#ffcc22", "#d48a00", r);
  } else if (kind === "cosmos") {
    petals(8, R, R * 0.34, "#ffb21a", "#ff7a00");
    drawFlowerDisc(g, cx, cy, R * 0.22, "#ffe066", "#b85c00", r);
  } else if (kind === "corn") {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.save();
      g.translate(cx, cy);
      g.rotate(a);
      g.fillStyle = i % 2 ? "#3a5cff" : "#2440d8";
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(R * 0.9, -R * 0.22);
      g.lineTo(R * 1.02, -R * 0.08);
      g.lineTo(R * 0.92, 0);
      g.lineTo(R * 1.02, R * 0.1);
      g.lineTo(R * 0.9, R * 0.22);
      g.fill();
      g.restore();
    }
    drawFlowerDisc(g, cx, cy, R * 0.2, "#1b2a8a", "#0a1040", r);
  } else if (kind === "poppy") {
    petals(5, R, R * 0.55, "#ff4422", "#c81808");
    drawFlowerDisc(g, cx, cy, R * 0.2, "#2a1a10", "#000000", r);
  } else {
    petals(6, R, R * 0.4, "#c9b4ff", "#8f75e8");
    drawFlowerDisc(g, cx, cy, R * 0.18, "#fff4c0", "#e0b030", r);
  }
  return c;
}

export function bakeLeaf(seed: number, L = 64): HTMLCanvasElement | null {
  const c = createOffscreenCanvas(L * 1.1, L * 0.5);
  if (!c) return null;
  const g = c.getContext("2d");
  if (!g) return null;
  const r = createRng(seed);
  const h = c.height / 2;
  const hue = 95 + r() * 35;
  const lig = 20 + r() * 22;
  g.beginPath();
  g.moveTo(2, h);
  g.quadraticCurveTo(L * 0.45, h - L * 0.26, L, h);
  g.quadraticCurveTo(L * 0.45, h + L * 0.26, 2, h);
  const lg = g.createLinearGradient(0, 0, 0, c.height);
  lg.addColorStop(0, `hsl(${hue},55%,${lig + 14}%)`);
  lg.addColorStop(1, `hsl(${hue},60%,${lig}%)`);
  g.fillStyle = lg;
  g.fill();
  g.strokeStyle = `hsla(${hue},40%,${lig + 30}%,0.6)`;
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(4, h);
  g.lineTo(L * 0.95, h);
  g.stroke();
  return c;
}

export function bakeFlowerBed(
  seed: number,
  w: number,
  h: number,
  density = 1
): HTMLCanvasElement | null {
  const c = createOffscreenCanvas(w, h);
  if (!c) return null;
  const g = c.getContext("2d");
  if (!g) return null;
  const r = createRng(seed);
  const kinds: FlowerKind[] = [
    "daisy",
    "daisy",
    "cosmos",
    "corn",
    "poppy",
    "lav",
    "daisy",
    "cosmos",
  ];
  const fl: Record<FlowerKind, HTMLCanvasElement[]> = {
    daisy: [],
    cosmos: [],
    corn: [],
    poppy: [],
    lav: [],
  };
  (["daisy", "cosmos", "corn", "poppy", "lav"] as FlowerKind[]).forEach((k) => {
    for (let i = 0; i < 2; i++) {
      const f = bakeFlower(k, 24, seed * 3 + i + k.length);
      if (f) fl[k].push(f);
    }
  });
  const lv: HTMLCanvasElement[] = [];
  for (let i = 0; i < 5; i++) {
    const l = bakeLeaf(seed * 11 + i, 74);
    if (l) lv.push(l);
  }
  const N = Math.min(720, Math.floor(((w * h) / 720) * density));
  const items: [number, number, number][] = [];
  for (let i = 0; i < N; i++) {
    const y = h * (0.15 + 0.85 * Math.pow(r(), 0.6));
    items.push([r() * w, y, r()]);
  }
  items.sort((a, b) => a[1] - b[1]);
  g.lineCap = "round";
  for (const [x, y, q] of items) {
    const d = y / h;
    if (q < 0.55 && lv.length) {
      const L = lv[Math.floor(q * 100) % lv.length];
      g.save();
      g.translate(x, y);
      g.rotate(-Math.PI / 2 + (r() - 0.5) * 1.6);
      const s = 0.4 + d * 1.05;
      g.scale(s, s);
      g.drawImage(L, 0, -L.height / 2);
      g.restore();
    } else if (q < 0.7) {
      g.strokeStyle = `hsl(${90 + r() * 30},50%,${20 + r() * 25}%)`;
      g.lineWidth = 1 + d * 2;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(
        x + (r() - 0.5) * 18,
        y - 24 * d - 8,
        x + (r() - 0.5) * 32,
        y - (32 + 54 * d) * (0.5 + r())
      );
      g.stroke();
    } else {
      const k = kinds[Math.floor(r() * kinds.length)];
      const list = fl[k];
      if (!list.length) continue;
      const F = list[Math.floor(r() * list.length)];
      const s = (0.28 + d * 0.85) * (0.7 + r() * 0.5);
      g.strokeStyle = "#2e5a22";
      g.lineWidth = 1.6 * s + 0.8;
      g.beginPath();
      g.moveTo(x, y + 22 * s);
      g.lineTo(x, y + 60 * s);
      g.stroke();
      g.save();
      g.translate(x, y);
      g.scale(s, s * (0.75 + r() * 0.25));
      g.rotate(r() * 6);
      g.drawImage(F, -F.width / 2, -F.height / 2);
      g.restore();
    }
  }
  return c;
}

export function bakeSheep(seed: number, s = 0.72): HTMLCanvasElement | null {
  const c = createOffscreenCanvas(260 * s, 200 * s);
  if (!c) return null;
  const g = c.getContext("2d");
  if (!g) return null;
  const r = createRng(seed);
  g.scale(s, s);
  g.fillStyle = "#1b1b1b";
  for (const lx of [70, 100, 160, 185]) {
    g.fillRect(lx, 120, 13, 55);
  }
  for (let i = 0; i < 42; i++) {
    const x = 60 + r() * 140;
    const y = 70 + r() * 70;
    const rr = 18 + r() * 14;
    const gr = g.createRadialGradient(x - 5, y - 6, 2, x, y, rr);
    gr.addColorStop(0, "#ffffff");
    gr.addColorStop(0.7, "#ece9e0");
    gr.addColorStop(1, "#bdb8aa");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, rr, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#1a1a1a";
  g.beginPath();
  g.ellipse(48, 92, 26, 34, -0.5, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(36, 66, 16, 7, -0.9, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(70, 70, 15, 7, 0.4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#fff";
  g.beginPath();
  g.arc(42, 88, 4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#000";
  g.beginPath();
  g.arc(41, 89, 2, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 9; i++) {
    g.fillStyle = "#f4f2ea";
    g.beginPath();
    g.arc(60 + r() * 30, 55 + r() * 20, 9 + r() * 6, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

export function bakePlanet(
  seed: number,
  R: number,
  kind: "earth" | "moon"
): HTMLCanvasElement | null {
  const S = Math.ceil(R * 2 + 24);
  const c = createOffscreenCanvas(S, S);
  if (!c) return null;
  const g = c.getContext("2d");
  if (!g || typeof g.createImageData !== "function") return null;
  const cx = S / 2;
  const im = g.createImageData(S, S);
  const d = im.data;
  const lx = -0.55;
  const ly = -0.45;
  const lz = 0.7;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const nx = (x - cx) / R;
      const ny = (y - cx) / R;
      const rr = nx * nx + ny * ny;
      const i = (y * S + x) * 4;
      if (rr > 1) {
        const rim = Math.max(0, 1 - (Math.sqrt(rr) - 1) * 9);
        if (kind === "earth" && rim > 0) {
          d[i] = 150;
          d[i + 1] = 200;
          d[i + 2] = 255;
          d[i + 3] = Math.round(rim * rim * 160);
        }
        continue;
      }
      const nz = Math.sqrt(1 - rr);
      const u = Math.atan2(nx, nz) * 1.2 + seed;
      const v = Math.asin(ny) * 1.6;
      let col: [number, number, number];
      if (kind === "earth") {
        const land = fbm(u * 2 + 10, v * 2 + 3, 4);
        const cl = fbm(u * 3.3 + 40, v * 5 + 9, 4);
        col =
          land > 0.53
            ? land > 0.62
              ? [150, 130, 80]
              : [60, 120, 50]
            : [20, 70 + land * 80, 160 + land * 60];
        if (Math.abs(ny) > 0.86) col = [240, 245, 255];
        const cw = Math.max(0, Math.min(1, (cl - 0.52) * 5));
        col = [
          col[0] * (1 - cw) + 250 * cw,
          col[1] * (1 - cw) + 250 * cw,
          col[2] * (1 - cw) + 250 * cw,
        ];
      } else {
        const n = fbm(u * 4, v * 4, 4);
        const cr = fbm(u * 9 + 3, v * 9, 3);
        const val = 150 + n * 90 - (cr > 0.6 ? 40 : 0);
        col = [val, val, val];
      }
      const sh = Math.max(0.06, nx * lx + ny * ly + nz * lz);
      const k = 0.15 + 0.95 * sh;
      const fres = Math.pow(1 - nz, 3) * (kind === "earth" ? 0.6 : 0.1);
      d[i] = Math.min(255, Math.round(col[0] * k + 120 * fres));
      d[i + 1] = Math.min(255, Math.round(col[1] * k + 170 * fres));
      d[i + 2] = Math.min(255, Math.round(col[2] * k + 255 * fres));
      d[i + 3] = Math.round(255 * Math.min(1, (1 - Math.sqrt(rr)) * R));
    }
  }
  g.putImageData(im, 0, 0);
  return c;
}

export function bakeOrb(R: number, hue: number, seed = 1): HTMLCanvasElement | null {
  const c = createOffscreenCanvas(R * 2 + 4, R * 2 + 4);
  if (!c) return null;
  const g = c.getContext("2d");
  if (!g) return null;
  const x = R + 2;
  const r = createRng(seed);
  const gr = g.createRadialGradient(x - R * 0.35, x - R * 0.4, R * 0.05, x, x, R);
  gr.addColorStop(0, `hsl(${hue},90%,92%)`);
  gr.addColorStop(0.35, `hsl(${hue},80%,62%)`);
  gr.addColorStop(0.85, `hsl(${hue + 20},85%,30%)`);
  gr.addColorStop(1, `hsl(${hue + 30},90%,18%)`);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, x, R, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.clip();
  g.globalAlpha = 0.35;
  for (let i = 0; i < 4; i++) {
    g.strokeStyle = `hsl(${hue + 60 * r()},90%,80%)`;
    g.lineWidth = R * 0.08;
    g.beginPath();
    g.arc(x + (r() - 0.5) * R, x + (r() - 0.5) * R, R * (0.4 + r() * 0.6), r() * 6, r() * 6 + 2);
    g.stroke();
  }
  g.restore();
  g.fillStyle = "rgba(255,255,255,0.85)";
  g.beginPath();
  g.ellipse(x - R * 0.38, x - R * 0.45, R * 0.22, R * 0.12, -0.6, 0, Math.PI * 2);
  g.fill();
  return c;
}

export function bakeRainbow(R = 200): HTMLCanvasElement | null {
  const c = createOffscreenCanvas(R * 2.1, R * 1.1);
  if (!c) return null;
  const g = c.getContext("2d");
  if (!g) return null;
  const cx = c.width / 2;
  const cy = R * 1.05;
  const cols = ["#ff5a4a", "#ff9d2e", "#ffe14a", "#5fd36a", "#43a8ff", "#5a6cff", "#a07cff"];
  cols.forEach((col, i) => {
    g.strokeStyle = col;
    g.lineWidth = R * 0.075;
    g.beginPath();
    g.arc(cx, cy, R * (1 - i * 0.07), Math.PI, 0);
    g.stroke();
  });
  return c;
}

export function bakeBalloon(seed: number): HTMLCanvasElement | null {
  const c = createOffscreenCanvas(150, 220);
  if (!c) return null;
  const g = c.getContext("2d");
  if (!g) return null;
  g.scale(150 / 220, 220 / 320);
  const cols = ["#ff5040", "#ffd23a", "#3f8cff", "#ffffff", "#ff8a1a", "#2fc070"];
  g.save();
  g.beginPath();
  g.moveTo(110, 230);
  g.bezierCurveTo(20, 170, 0, 20, 110, 15);
  g.bezierCurveTo(220, 20, 200, 170, 110, 230);
  g.clip();
  for (let i = 0; i < 8; i++) {
    g.fillStyle = cols[(i + seed) % cols.length];
    g.beginPath();
    g.ellipse(110, 120, 110 - i * 14, 130, 0, 0, Math.PI * 2);
    g.fill();
  }
  const sh = g.createLinearGradient(0, 0, 220, 0);
  sh.addColorStop(0, "rgba(255,255,255,0.35)");
  sh.addColorStop(0.5, "rgba(255,255,255,0)");
  sh.addColorStop(1, "rgba(0,0,40,0.35)");
  g.fillStyle = sh;
  g.fillRect(0, 0, 220, 240);
  g.restore();
  g.strokeStyle = "#4a3a2a";
  g.lineWidth = 2;
  for (const dx of [-20, 20]) {
    g.beginPath();
    g.moveTo(110 + dx * 1.4, 225);
    g.lineTo(110 + dx * 0.7, 275);
    g.stroke();
  }
  g.fillStyle = "#9a6a3a";
  g.fillRect(88, 272, 44, 34);
  g.fillStyle = "rgba(0,0,0,0.2)";
  g.fillRect(88, 285, 44, 3);
  return c;
}

export function bakeButterfly(hue: number): HTMLCanvasElement | null {
  const c = createOffscreenCanvas(120, 100);
  if (!c) return null;
  const g = c.getContext("2d");
  if (!g) return null;
  g.scale(120 / 160, 100 / 130);
  for (const sx of [-1, 1]) {
    g.save();
    g.translate(80, 65);
    g.scale(sx, 1);
    const gr = g.createRadialGradient(30, -15, 2, 30, -10, 55);
    gr.addColorStop(0, `hsl(${hue + 30},100%,75%)`);
    gr.addColorStop(1, `hsl(${hue},95%,45%)`);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(30, -70, 85, -40, 60, 0);
    g.bezierCurveTo(70, 30, 30, 50, 0, 8);
    g.fill();
    g.strokeStyle = "#1a1010";
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(45, -25, 5, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  g.fillStyle = "#1a1010";
  g.beginPath();
  g.ellipse(80, 68, 5, 26, 0, 0, Math.PI * 2);
  g.fill();
  return c;
}

export function bakePool(w = 280, h = 135): HTMLCanvasElement | null {
  const c = createOffscreenCanvas(w, h);
  if (!c) return null;
  const g = c.getContext("2d");
  if (!g) return null;
  g.beginPath();
  g.moveTo(w * 0.1, h * 0.5);
  g.bezierCurveTo(w * 0.05, h * 0.05, w * 0.45, h * 0.1, w * 0.55, h * 0.25);
  g.bezierCurveTo(w * 0.7, h * 0.02, w * 1.0, h * 0.2, w * 0.92, h * 0.6);
  g.bezierCurveTo(w * 0.85, h * 1.0, w * 0.2, h * 1.0, w * 0.1, h * 0.5);
  g.closePath();
  g.fillStyle = "#f2efe6";
  g.fill();
  g.save();
  g.translate(w / 2, h / 2);
  g.scale(0.92, 0.86);
  g.translate(-w / 2, -h / 2);
  const lg = g.createLinearGradient(0, 0, 0, h);
  lg.addColorStop(0, "#5fd0f5");
  lg.addColorStop(1, "#1b7fd0");
  g.fillStyle = lg;
  g.fill();
  g.clip();
  g.strokeStyle = "rgba(255,255,255,0.5)";
  g.lineWidth = 2.2;
  const r = createRng(4);
  for (let i = 0; i < 30; i++) {
    const x = r() * w;
    const y = r() * h;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 12, y - 6, x + 24, y);
    g.stroke();
  }
  g.restore();
  return c;
}

export function bakeStarsSky(seed = 77, w = 1280, h = 900, n = 1200): HTMLCanvasElement | null {
  const c = createOffscreenCanvas(w, h);
  if (!c) return null;
  const g = c.getContext("2d");
  if (!g) return null;
  const r = createRng(seed);
  const lg = g.createLinearGradient(0, 0, 0, h);
  lg.addColorStop(0, "#02030c");
  lg.addColorStop(0.7, "#0b1236");
  lg.addColorStop(1, "#1d2c6a");
  g.fillStyle = lg;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 24; i++) {
    const x = r() * w;
    const y = r() * h;
    const rr = 80 + r() * 200;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, `hsla(${210 + r() * 60},80%,60%,0.08)`);
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  for (let i = 0; i < n; i++) {
    const x = r() * w;
    const y = r() * h;
    const s = Math.pow(r(), 6) * 2.5 + 0.5;
    g.fillStyle = `rgba(255,255,${220 + Math.floor(r() * 35)},${0.4 + r() * 0.6})`;
    g.beginPath();
    g.arc(x, y, s, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

export function bakePaperTex(seed = 3, w = 256, h = 256): HTMLCanvasElement | null {
  const c = createOffscreenCanvas(w, h);
  if (!c) return null;
  const g = c.getContext("2d");
  if (!g || typeof g.createImageData !== "function") return null;
  const im = g.createImageData(w, h);
  const d = im.data;
  const r = createRng(seed);
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.round(128 + (r() - 0.5) * 70);
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return c;
}

export function bakeFoliageFrame(): HTMLCanvasElement | null {
  const FW = 1280;
  const FH = 720;
  const c = createOffscreenCanvas(FW, FH);
  if (!c) return null;
  const q = c.getContext("2d");
  if (!q) return null;
  const r = createRng(42);
  q.fillStyle = "#16351a";
  q.fillRect(0, 0, FW, FH);

  const lv: HTMLCanvasElement[] = [];
  for (let i = 0; i < 6; i++) {
    const l = bakeLeaf(500 + i, 62 + (i % 3) * 16);
    if (l) lv.push(l);
  }
  const flKinds: FlowerKind[] = ["daisy", "cosmos", "corn", "daisy", "poppy"];
  const fl: HTMLCanvasElement[] = [];
  flKinds.forEach((k, i) => {
    const f = bakeFlower(k, 17, 60 + i);
    if (f) fl.push(f);
  });

  if (lv.length) {
    for (let i = 0; i < 700; i++) {
      const L = lv[i % lv.length];
      q.save();
      q.translate(r() * FW, r() * FH);
      q.rotate(r() * Math.PI * 2);
      q.globalAlpha = 0.8 + r() * 0.2;
      q.drawImage(L, -L.width / 2, -L.height / 2);
      q.restore();
    }
  }
  q.globalAlpha = 1;
  if (fl.length) {
    for (let i = 0; i < 130; i++) {
      const F = fl[i % fl.length];
      const s = 0.45 + r() * 0.85;
      q.save();
      q.translate(r() * FW, r() * FH);
      q.scale(s, s);
      q.drawImage(F, -F.width / 2, -F.height / 2);
      q.restore();
    }
  }

  // Superellipse organic foliage window cutout
  const cx = FW / 2;
  const cy = FH / 2 - 6;
  const rx = FW * 0.365;
  const ry = FH * 0.325;
  const edge = (a: number) => {
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const n = 5;
    const rr =
      Math.pow(Math.pow(Math.abs(ca), n) + Math.pow((Math.abs(sa) * rx) / ry, n), -1 / n) * rx;
    return rr * (1 + 0.07 * (fbm(a * 3 + 5, 2, 3) - 0.5) * 2 + 0.035 * Math.sin(a * 23));
  };

  q.save();
  q.globalCompositeOperation = "destination-out";
  q.beginPath();
  for (let i = 0; i <= 200; i++) {
    const a = (i / 200) * Math.PI * 2;
    const R = edge(a);
    const px = cx + Math.cos(a) * R;
    const py = cy + Math.sin(a) * R;
    if (i === 0) q.moveTo(px, py);
    else q.lineTo(px, py);
  }
  q.closePath();
  q.fill();
  q.restore();

  // Overhanging leaves & flowers along window border
  for (let i = 0; i < 210; i++) {
    const a = r() * Math.PI * 2;
    const R = edge(a) * (0.97 + r() * 0.08);
    const x = cx + Math.cos(a) * R;
    const y = cy + Math.sin(a) * R;
    if (r() < 0.62 && lv.length) {
      const L = lv[i % lv.length];
      q.save();
      q.translate(x, y);
      q.rotate(a + Math.PI + (r() - 0.5) * 1.4);
      const s = 0.6 + r() * 0.55;
      q.scale(s, s);
      q.drawImage(L, 0, -L.height / 2);
      q.restore();
    } else if (fl.length) {
      const F = fl[Math.floor(r() * fl.length)];
      const s = 0.5 + r() * 0.8;
      q.save();
      q.translate(x - Math.cos(a) * 12, y - Math.sin(a) * 12);
      q.scale(s, s);
      q.drawImage(F, -F.width / 2, -F.height / 2);
      q.restore();
    }
  }
  return c;
}

export interface CollageAssetBank {
  clouds: HTMLCanvasElement[];
  cloudSt: HTMLCanvasElement[];
  hFar: HTMLCanvasElement;
  hMid: HTMLCanvasElement;
  hNear: HTMLCanvasElement;
  bed: HTMLCanvasElement;
  bedFront: HTMLCanvasElement;
  sheep: HTMLCanvasElement[];
  earth: HTMLCanvasElement;
  moon: HTMLCanvasElement;
  orbs: HTMLCanvasElement[];
  rainbow: HTMLCanvasElement;
  balloons: HTMLCanvasElement[];
  bfly: HTMLCanvasElement[];
  daisy: HTMLCanvasElement;
  cosmos: HTMLCanvasElement;
  pool: HTMLCanvasElement;
  stars: HTMLCanvasElement;
  paper: HTMLCanvasElement;
  petals: HTMLCanvasElement[];
  frame: HTMLCanvasElement;
}

let cachedCollageBank: CollageAssetBank | null = null;
let collageBakeQueue: (() => void)[] = [];
let collageBakeCursor = 0;
let collageBakeVersion = 0;
let collageBakeScheduled = false;

function nowMs(): number {
  return typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function makeFastStubCanvas(w = 4, h = 4, fill?: string): HTMLCanvasElement | null {
  const c = createOffscreenCanvas(w, h);
  if (!c) return null;
  if (fill) {
    const g = c.getContext("2d");
    if (g) {
      g.fillStyle = fill;
      g.fillRect(0, 0, w, h);
    }
  }
  return c;
}

function makeFastFoliageStub(): HTMLCanvasElement | null {
  const FW = 320;
  const FH = 180;
  const c = createOffscreenCanvas(FW, FH);
  if (!c) return null;
  const q = c.getContext("2d");
  if (!q) return null;
  q.fillStyle = "#16351a";
  q.fillRect(0, 0, FW, FH);
  q.globalCompositeOperation = "destination-out";
  q.beginPath();
  q.ellipse(FW / 2, FH / 2, FW * 0.36, FH * 0.33, 0, 0, Math.PI * 2);
  q.fill();
  return c;
}

function bakePetalsSprites(): HTMLCanvasElement[] {
  const petals: HTMLCanvasElement[] = [];
  for (let i = 0; i < 3; i++) {
    const c = createOffscreenCanvas(90, 65);
    if (!c) continue;
    const q = c.getContext("2d");
    if (!q) continue;
    const gr = q.createRadialGradient(40, 28, 3, 45, 32, 42);
    gr.addColorStop(0, ["#ffd84a", "#ffc12a", "#fff0a0"][i]);
    gr.addColorStop(1, ["#f0a010", "#e08a00", "#f5c840"][i]);
    q.fillStyle = gr;
    q.beginPath();
    q.moveTo(6, 32);
    q.bezierCurveTo(22, -4, 72, 2, 84, 30);
    q.bezierCurveTo(66, 58, 22, 62, 6, 32);
    q.fill();
    petals.push(c);
  }
  return petals;
}

function initProgressiveCollageBank(): CollageAssetBank | null {
  const empty = makeFastStubCanvas(8, 8);
  const frameStub = makeFastFoliageStub();
  if (!empty || !frameStub) {
    return null;
  }

  const petals = bakePetalsSprites();
  const bank: CollageAssetBank = {
    clouds: Array.from({ length: 6 }, () => empty),
    cloudSt: Array.from({ length: 3 }, () => empty),
    hFar: empty,
    hMid: empty,
    hNear: empty,
    bed: empty,
    bedFront: empty,
    sheep: Array.from({ length: 4 }, () => empty),
    earth: empty,
    moon: empty,
    orbs: Array.from({ length: 12 }, () => empty),
    rainbow: empty,
    balloons: [empty, empty],
    bfly: [empty, empty, empty],
    daisy: empty,
    cosmos: empty,
    pool: empty,
    stars: makeFastStubCanvas(8, 8, "#050920") ?? empty,
    paper: makeFastStubCanvas(16, 16, "#808080") ?? empty,
    petals,
    frame: frameStub,
  };

  const orbHues = [200, 30, 50, 160, 280, 10, 190, 45, 120, 220, 330, 60];
  const tasks: (() => void)[] = [];

  // Priority 1: Shot A visuals (clouds 0..2, hills far/mid, balloon 0, foliage frame)
  for (let i = 0; i < 3; i++) {
    tasks.push(() => {
      const cl = bakeCloud(100 + i, 380, 220);
      if (cl) bank.clouds[i] = cl;
    });
  }
  tasks.push(() => {
    const h = bakeHills(11, 960, 220, 130, 38, ["#8fc6a0", "#79b28a", "#6a9e7a"], 14);
    if (h) bank.hFar = h;
  });
  tasks.push(() => {
    const h = bakeHills(12, 960, 240, 130, 46, ["#7cc24a", "#5ea83a", "#3f7f2a"], 16);
    if (h) bank.hMid = h;
  });
  tasks.push(() => {
    const b = bakeBalloon(0);
    if (b) bank.balloons[0] = makeSticker(b, 4);
  });
  tasks.push(() => {
    const f = bakeFoliageFrame();
    if (f) bank.frame = f;
  });

  // Priority 2: Shot B / D meadow collage assets
  for (let i = 3; i < 6; i++) {
    tasks.push(() => {
      const cl = bakeCloud(100 + i, 380, 220);
      if (cl) bank.clouds[i] = cl;
    });
  }
  for (let i = 0; i < 3; i++) {
    tasks.push(() => {
      bank.cloudSt[i] = makeSticker(bank.clouds[i], 5);
    });
  }
  tasks.push(() => {
    const h = bakeHills(13, 960, 220, 100, 36, ["#a6dc56", "#78bf3c", "#4e8f2c"], 4);
    if (h) bank.hNear = h;
  });
  tasks.push(() => {
    const bed = bakeFlowerBed(21, 960, 180, 0.9);
    if (bed) bank.bed = bed;
  });
  for (let i = 0; i < 4; i++) {
    tasks.push(() => {
      const s = bakeSheep(30 + i, 0.56 + (i % 3) * 0.12);
      if (s) bank.sheep[i] = makeSticker(s, 4);
    });
  }
  tasks.push(() => {
    const rb = bakeRainbow(150);
    if (rb) bank.rainbow = makeSticker(rb, 5);
  });
  tasks.push(() => {
    const b = bakeBalloon(3);
    if (b) bank.balloons[1] = makeSticker(b, 4);
    const hues = [20, 205, 48];
    hues.forEach((hue, idx) => {
      const bf = bakeButterfly(hue);
      if (bf) bank.bfly[idx] = makeSticker(bf, 3);
    });
  });
  tasks.push(() => {
    const d = bakeFlower("daisy", 58, 9);
    if (d) bank.daisy = makeSticker(d, 5);
    const c = bakeFlower("cosmos", 50, 8);
    if (c) bank.cosmos = makeSticker(c, 5);
  });
  tasks.push(() => {
    for (let i = 0; i < 12; i++) {
      const o = bakeOrb(12 + ((i * 23) % 24), orbHues[i], i);
      if (o) bank.orbs[i] = o;
    }
  });

  // Priority 3: Shot E space sheep & Shot F/G paper + foreground bed
  tasks.push(() => {
    const e = bakePlanet(0.3, 64, "earth");
    if (e) bank.earth = makeSticker(e, 5, true);
  });
  tasks.push(() => {
    const m = bakePlanet(1.7, 38, "moon");
    if (m) bank.moon = makeSticker(m, 4, true);
    const p = bakePool(240, 115);
    if (p) bank.pool = makeSticker(p, 3);
  });
  tasks.push(() => {
    const st = bakeStarsSky(77, 960, 680, 720);
    if (st) bank.stars = st;
  });
  tasks.push(() => {
    const pt = bakePaperTex(3, 256, 256);
    if (pt) bank.paper = pt;
  });
  tasks.push(() => {
    const bf = bakeFlowerBed(22, 960, 220, 1.0);
    if (bf) bank.bedFront = bf;
  });

  cachedCollageBank = bank;
  collageBakeQueue = tasks;
  collageBakeCursor = 0;
  collageBakeVersion = 1;
  return bank;
}

function advanceCollageBake(budgetMs = 4.0): void {
  if (!cachedCollageBank || collageBakeCursor >= collageBakeQueue.length) return;
  const t0 = nowMs();
  let progressed = false;
  while (collageBakeCursor < collageBakeQueue.length) {
    collageBakeQueue[collageBakeCursor++]();
    progressed = true;
    if (nowMs() - t0 >= budgetMs) break;
  }
  if (progressed && collageBakeCursor >= collageBakeQueue.length) {
    collageBakeVersion++;
  }
  if (
    collageBakeCursor < collageBakeQueue.length &&
    !collageBakeScheduled &&
    typeof window !== "undefined"
  ) {
    collageBakeScheduled = true;
    const runIdle = () => {
      collageBakeScheduled = false;
      advanceCollageBake(4.5);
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

export function getCollageBakeVersion(): number {
  return collageBakeVersion;
}

export function getCollageAssetBank(): CollageAssetBank | null {
  if (typeof document === "undefined") return null;
  if (!cachedCollageBank) {
    if (!initProgressiveCollageBank()) return null;
  }
  advanceCollageBake(4.0);
  return cachedCollageBank;
}

// ---------- 12fps Boiling White Marker Doodler (exact baifu-collage-vj/doodle.js) ----------

export interface KiroDoodler {
  seed(s: number): void;
  setTarget(ctx: CanvasRenderingContext2D): void;
  line(pts: [number, number][], w?: number, col?: string, jitAmp?: number, close?: boolean): void;
  eye(x: number, y: number, s: number, blink?: number, col?: string, w?: number): void;
  star(x: number, y: number, s: number, w?: number, col?: string): void;
  sparkle(x: number, y: number, s: number, w?: number, col?: string): void;
  sun(x: number, y: number, s: number, rot?: number, w?: number, col?: string): void;
  spiral(x: number, y: number, s: number, turns?: number, w?: number, col?: string): void;
  loop(x: number, y: number, rx: number, ry: number, w?: number, col?: string, k?: number): void;
  arrow(x0: number, y0: number, x1: number, y1: number, w?: number, col?: string): void;
  zig(x: number, y: number, len: number, w?: number, col?: string): void;
  scissors(
    x: number,
    y: number,
    s: number,
    open: number,
    rot?: number,
    col?: string,
    w?: number
  ): void;
  text(
    str: string,
    x: number,
    y: number,
    size: number,
    col?: string,
    rot?: number,
    align?: CanvasTextAlign
  ): void;
  rain(W: number, H: number, n: number, t: number, col?: string): void;
}

export function createDoodler(initialCtx: CanvasRenderingContext2D): KiroDoodler {
  let g = initialCtx;
  let R = createRng(1);
  const J = (v: number, a: number) => v + (R() - 0.5) * a;

  const line = (pts: [number, number][], w = 4, col = "#fff", jitAmp = 2.5, close = false) => {
    g.save();
    g.strokeStyle = col;
    g.lineWidth = w;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    pts.forEach(([x, y], i) => {
      const X = J(x, jitAmp);
      const Y = J(y, jitAmp);
      if (i === 0) g.moveTo(X, Y);
      else g.lineTo(X, Y);
    });
    if (close) g.closePath();
    g.stroke();
    g.restore();
  };

  const curve = (
    fn: (t: number) => [number, number],
    n: number,
    w: number,
    col: string,
    jitAmp: number,
    close = false
  ) => {
    const p: [number, number][] = [];
    for (let i = 0; i <= n; i++) p.push(fn(i / n));
    line(p, w, col, jitAmp, close);
  };

  return {
    seed(s: number) {
      R = createRng(s);
    },
    setTarget(ctx: CanvasRenderingContext2D) {
      g = ctx;
    },
    line,
    eye(x, y, s, blink = 0, col = "#fff", w = 4.5) {
      const op = 1 - blink;
      curve(
        (t) => [x + (t - 0.5) * 2 * s, y - Math.sin(t * Math.PI) * s * 0.55 * op],
        18,
        w,
        col,
        2.5
      );
      curve(
        (t) => [x + (t - 0.5) * 2 * s, y + Math.sin(t * Math.PI) * s * 0.5 * op],
        18,
        w,
        col,
        2.5
      );
      for (let i = 0; i < 9; i++) {
        const t = 0.08 + i * 0.105;
        const ax = x + (t - 0.5) * 2 * s;
        const ay = y - Math.sin(t * Math.PI) * s * 0.55 * op;
        const an = -Math.PI / 2 + (t - 0.5) * 2.2;
        line(
          [
            [ax, ay],
            [ax + Math.cos(an) * s * 0.38, ay + Math.sin(an) * s * 0.38],
          ],
          w * 0.78,
          col,
          1.8
        );
      }
      if (op > 0.25) {
        curve(
          (t) => [
            x + Math.cos(t * Math.PI * 2) * s * 0.33,
            y + Math.sin(t * Math.PI * 2) * s * 0.33 * Math.min(1, op * 1.2),
          ],
          20,
          w,
          col,
          1.8,
          true
        );
        g.fillStyle = col;
        g.beginPath();
        g.arc(J(x, 2), J(y, 2), s * 0.08, 0, Math.PI * 2);
        g.fill();
      }
    },
    star(x, y, s, w = 4.5, col = "#fff") {
      const p: [number, number][] = [];
      for (let i = 0; i <= 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? s * 0.42 : s;
        p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
      }
      line(p, w, col, 2.5);
    },
    sparkle(x, y, s, w = 3.5, col = "#fff") {
      line(
        [
          [x, y - s],
          [x, y + s],
        ],
        w,
        col,
        1.8
      );
      line(
        [
          [x - s, y],
          [x + s, y],
        ],
        w,
        col,
        1.8
      );
      line(
        [
          [x - s * 0.45, y - s * 0.45],
          [x + s * 0.45, y + s * 0.45],
        ],
        w * 0.7,
        col,
        1.8
      );
      line(
        [
          [x + s * 0.45, y - s * 0.45],
          [x - s * 0.45, y + s * 0.45],
        ],
        w * 0.7,
        col,
        1.8
      );
    },
    sun(x, y, s, rot = 0, w = 4.5, col = "#fff") {
      curve(
        (t) => [x + Math.cos(t * Math.PI * 2) * s * 0.5, y + Math.sin(t * Math.PI * 2) * s * 0.5],
        22,
        w,
        col,
        2.5,
        true
      );
      for (let i = 0; i < 12; i++) {
        const a = rot + (i / 12) * Math.PI * 2;
        const m = i % 2 ? 0.9 : 1.05;
        line(
          [
            [x + Math.cos(a) * s * 0.68, y + Math.sin(a) * s * 0.68],
            [x + Math.cos(a) * s * m, y + Math.sin(a) * s * m],
          ],
          w,
          col,
          1.8
        );
      }
      line(
        [
          [x - s * 0.18, y - s * 0.08],
          [x - s * 0.14, y - s * 0.02],
        ],
        w,
        col,
        1
      );
      line(
        [
          [x + s * 0.14, y - s * 0.08],
          [x + s * 0.18, y - s * 0.02],
        ],
        w,
        col,
        1
      );
      curve(
        (t) => [x + (t - 0.5) * s * 0.4, y + s * 0.12 + Math.sin(t * Math.PI) * s * 0.12],
        8,
        w,
        col,
        1.5
      );
    },
    spiral(x, y, s, turns = 3, w = 4.5, col = "#fff") {
      curve(
        (t) => [
          x + Math.cos(t * turns * Math.PI * 2) * s * t,
          y + Math.sin(t * turns * Math.PI * 2) * s * t,
        ],
        50,
        w,
        col,
        2.5
      );
    },
    loop(x, y, rx, ry, w = 4.5, col = "#fff", k = 1.85) {
      curve(
        (t) => [
          x + Math.cos(t * Math.PI * 2 * k) * rx * (1 + t * 0.06),
          y + Math.sin(t * Math.PI * 2 * k) * ry * (1 - t * 0.05),
        ],
        64,
        w,
        col,
        4
      );
    },
    arrow(x0, y0, x1, y1, w = 4.5, col = "#fff") {
      const mx = (x0 + x1) / 2 + (y1 - y0) * 0.2;
      const my = (y0 + y1) / 2 - (x1 - x0) * 0.2;
      curve(
        (t) => [
          (1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * mx + t * t * x1,
          (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * my + t * t * y1,
        ],
        18,
        w,
        col,
        2.5
      );
      const a = Math.atan2(y1 - my, x1 - mx);
      const L = 22;
      line(
        [
          [x1 + Math.cos(a + 2.6) * L, y1 + Math.sin(a + 2.6) * L],
          [x1, y1],
          [x1 + Math.cos(a - 2.6) * L, y1 + Math.sin(a - 2.6) * L],
        ],
        w,
        col,
        1.8
      );
    },
    zig(x, y, len, w = 4.5, col = "#fff") {
      const p: [number, number][] = [];
      for (let i = 0; i <= 14; i++) p.push([x + (i / 14) * len, y + (i % 2 ? -8 : 8)]);
      line(p, w, col, 2.5);
    },
    scissors(x, y, s, open, rot = 0, col = "#fff", w = 4.5) {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      for (const sg of [-1, 1]) {
        g.save();
        g.rotate(sg * open * 0.35);
        line(
          [
            [0, 0],
            [s * 1.3, sg * s * 0.05],
          ],
          w,
          col,
          1.8
        );
        curve(
          (t) => [
            -s * 0.55 + Math.cos(t * Math.PI * 2) * s * 0.3,
            sg * s * 0.28 + Math.sin(t * Math.PI * 2) * s * 0.2,
          ],
          14,
          w,
          col,
          1.8,
          true
        );
        line(
          [
            [0, 0],
            [-s * 0.3, sg * s * 0.2],
          ],
          w,
          col,
          1.8
        );
        g.restore();
      }
      g.restore();
    },
    text(str, x, y, size, col = "#fff", rot = 0, align = "center") {
      g.save();
      g.translate(J(x, 2), J(y, 2));
      g.rotate(rot + (R() - 0.5) * 0.03);
      g.font = fontHand(size);
      g.textAlign = align;
      g.textBaseline = "middle";
      g.fillStyle = col;
      g.fillText(str, 0, 0);
      g.restore();
    },
    rain(W, H, n, t, col = "rgba(255,255,255,0.8)") {
      const r = createRng(99);
      g.save();
      g.strokeStyle = col;
      g.lineWidth = 2.2;
      g.lineCap = "round";
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const x = r() * W;
        const sp = 280 + r() * 200;
        const y = ((r() * H + t * sp) % (H + 40)) - 20;
        g.moveTo(x, y);
        g.lineTo(x - 4, y + 12);
      }
      g.stroke();
      g.restore();
    },
  };
}

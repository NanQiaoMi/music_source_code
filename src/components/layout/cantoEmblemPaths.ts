/**
 * Single source of truth for Canto's G2-A ("Astrolabe Sanctum" / 穹顶星盘) vector geometry.
 * ViewBox: 0 0 100 100 (center of the circular crescent sanctuary: cx=56, cy=50).
 */

export const CANTO_EMBLEM_CENTER = { x: 56, y: 50 } as const;

export const CANTO_CRESCENT_PATH =
  "M 68.48 61.24 C 68.21 61.81 67.56 63.61 66.83 64.64 C 66.11 65.67 65.15 66.62 64.13 67.44 C 63.11 68.26 61.93 69.00 60.70 69.58 C 59.47 70.16 58.11 70.63 56.73 70.92 C 55.35 71.22 53.88 71.37 52.43 71.34 C 50.98 71.32 49.47 71.13 48.02 70.78 C 46.58 70.42 45.12 69.89 43.76 69.21 C 42.40 68.54 41.07 67.68 39.87 66.70 C 38.68 65.72 37.55 64.58 36.59 63.34 C 35.62 62.11 34.77 60.73 34.09 59.30 C 33.41 57.87 32.88 56.33 32.53 54.77 C 32.18 53.22 32.00 51.59 32.00 50.00 C 32.00 48.41 32.18 46.78 32.53 45.23 C 32.88 43.67 33.41 42.13 34.09 40.70 C 34.77 39.27 35.62 37.89 36.59 36.66 C 37.55 35.42 38.68 34.28 39.87 33.30 C 41.07 32.32 42.40 31.46 43.76 30.79 C 45.12 30.11 46.58 29.58 48.02 29.22 C 49.47 28.87 50.98 28.68 52.43 28.66 C 53.88 28.63 55.35 28.78 56.73 29.08 C 58.11 29.37 59.47 29.84 60.70 30.42 C 61.93 31.00 63.11 31.74 64.13 32.56 C 65.15 33.38 66.11 34.33 66.83 35.36 C 67.56 36.39 68.21 38.19 68.48 38.76 A 16.80 16.80 0 1 0 68.48 61.24 Z";

export const CANTO_ORBIT_ARCS = {
  outerUp: "M 23.00 50.00 A 33.00 33.00 0 0 1 73.49 22.01",
  outerDown: "M 23.00 50.00 A 33.00 33.00 0 0 0 73.49 77.99",
  innerUp: "M 28.80 50.00 A 27.20 27.20 0 0 1 64.41 24.13",
  innerDown: "M 28.80 50.00 A 27.20 27.20 0 0 0 64.41 75.87",
} as const;

export const CANTO_ORBIT_NODES = [
  {
    id: "node-up",
    cx: 75.4,
    cy: 23.3,
    d: "M 75.40 20.35 Q 75.96 22.74 78.35 23.30 Q 75.96 23.86 75.40 26.25 Q 74.84 23.86 72.45 23.30 Q 74.84 22.74 75.40 20.35 Z",
  },
  {
    id: "node-down",
    cx: 75.4,
    cy: 76.7,
    d: "M 75.40 73.75 Q 75.96 76.14 78.35 76.70 Q 75.96 77.26 75.40 79.65 Q 74.84 77.26 72.45 76.70 Q 74.84 76.14 75.40 73.75 Z",
  },
] as const;

export interface CantoSpear {
  id: string;
  tier: "cardinal" | "diagonal" | "needle";
  d: string;
  delayOrder: number;
}

export const CANTO_SPEARS: readonly CantoSpear[] = [
  // Beat 1: Grand Cardinal Axis (West, North, South)
  {
    id: "west",
    tier: "cardinal",
    delayOrder: 0,
    d: "M 36.80 45.90 Q 27.26 49.22 5.00 50.00 Q 27.26 50.78 36.80 54.10 Z",
  },
  {
    id: "north",
    tier: "cardinal",
    delayOrder: 1,
    d: "M 59.20 30.50 Q 56.64 22.10 56.00 2.50 Q 55.36 22.10 52.80 30.50 Z",
  },
  {
    id: "south",
    tier: "cardinal",
    delayOrder: 1,
    d: "M 52.80 69.50 Q 55.36 77.90 56.00 97.50 Q 56.64 77.90 59.20 69.50 Z",
  },
  // Beat 2: Diagonal Spears + Starlight Needles
  {
    id: "nw",
    tier: "diagonal",
    delayOrder: 2,
    d: "M 44.47 34.09 Q 37.38 30.41 24.32 18.32 Q 36.41 31.38 40.09 38.47 Z",
  },
  {
    id: "sw",
    tier: "diagonal",
    delayOrder: 2,
    d: "M 40.09 61.53 Q 36.41 68.62 24.32 81.68 Q 37.38 69.59 44.47 65.91 Z",
  },
  {
    id: "needle-3",
    tier: "needle",
    delayOrder: 3,
    d: "M 38.22 41.15 Q 32.58 40.14 20.30 35.58 Q 32.30 40.83 37.06 44.02 Z",
  },
  {
    id: "needle-2",
    tier: "needle",
    delayOrder: 3,
    d: "M 37.06 55.98 Q 32.30 59.17 20.30 64.42 Q 32.58 59.86 38.22 58.85 Z",
  },
  {
    id: "needle-4",
    tier: "needle",
    delayOrder: 4,
    d: "M 50.02 31.06 Q 46.94 26.58 41.95 15.23 Q 46.25 26.86 47.15 32.22 Z",
  },
  {
    id: "needle-1",
    tier: "needle",
    delayOrder: 4,
    d: "M 47.15 67.78 Q 46.25 73.14 41.95 84.77 Q 46.94 73.42 50.02 68.94 Z",
  },
];

import { create } from "zustand";

export type VisualizationEffect =
  | "cinematicOrientalInk"
  | "spatialMesh"
  | "cyberpunkParticles"
  | "organicFluid"
  | "auroraWave"
  | "spectrumRing"
  | "nebulaField"
  | "vinylGroove"
  | "cyberMatrix"
  | "gravitationalField"
  | "prismPulse"
  | "cinematicSilkAurora"
  | "orientalLandscape"
  | "cinematicLyricDrift"
  | "animeHandwrittenMV"
  | "kiroSignalMotion"
  | "kiroCosmicVoyage"
  | "kiroSunnyCollage"
  | "kiroHoloLyricMV"
  | "kiroChromeTribal"
  | "kiroCinemaShowcase"
  | "arknightsKineticCanvas";

export type NumericEffectSettings = Record<string, number>;
export type EffectSettings = Record<VisualizationEffect, NumericEffectSettings>;

export interface VisualizationPreset {
  id: string;
  name: string;
  effect: VisualizationEffect;
  settings: NumericEffectSettings;
}

interface VisualizationState {
  currentEffect: VisualizationEffect;
  isFullscreen: boolean;
  presets: VisualizationPreset[];
  currentPresetId: string | null;
  showSongInfo: boolean;
  reactToMusic: boolean;

  effectSettings: EffectSettings;

  setCurrentEffect: (effect: VisualizationEffect) => void;
  setIsFullscreen: (isFullscreen: boolean) => void;
  toggleFullscreen: () => void;
  toggleSongInfo: () => void;
  toggleReactToMusic: () => void;
  savePreset: (name: string) => void;
  loadPreset: (presetId: string) => void;
  deletePreset: (presetId: string) => void;
  updateEffectSettings: (
    effect: VisualizationEffect,
    settings: Partial<NumericEffectSettings>
  ) => void;
}

const defaultEffectSettings: EffectSettings = {
  cinematicOrientalInk: {
    godraysIntensity: 1.2,
    particleCount: 450,
    inkFlowSpeed: 1.0,
    showPoetry: 1,
    filmVignette: 0.65,
    colorScheme: 0,
  },
  spatialMesh: { blurIntensity: 120, speed: 1.0, colorIntensity: 0.8 },
  cyberpunkParticles: {
    particleCount: 240,
    particleSize: 1.2,
    speed: 1.0,
    glowIntensity: 1.0,
    gravityLens: 1.0,
    pulseSpeed: 1.0,
    accretionSpin: 1.0,
    bokehAmount: 0.6,
  },
  organicFluid: { complexity: 1.0, speed: 1.0, colorShift: 0.5 },
  auroraWave: {
    speed: 1.0,
    colorIntensity: 1.0,
    coreComplexity: 1.0,
    flareAmount: 1.0,
    hudDetail: 1.0,
  },
  spectrumRing: {
    ringCount: 3,
    rotationSpeed: 0.5,
    barWidth: 3.0,
    colorMode: 0,
    glowIntensity: 1.0,
    haloStyle: 0,
    flareAmount: 1.0,
    chromaticIntensity: 1.0,
    hudDetail: 1.0,
  },
  nebulaField: {
    starCount: 800,
    nebulaIntensity: 1.0,
    speed: 0.5,
    depth: 1.0,
    flareAmount: 1.0,
    hudDetail: 1.0,
  },
  vinylGroove: {
    spinSpeed: 1.0,
    grooveIntensity: 1.0,
    glowAmount: 1.0,
    opticalComplexity: 1.0,
    chromaticIntensity: 1.0,
  },
  cyberMatrix: { speed: 1.0, density: 1.0 },
  gravitationalField: { speed: 1.0, sensitivity: 1.0, coreIntensity: 1.0 },
  prismPulse: { complexity: 6, refraction: 1.0, drift: 0.5, speed: 1.0 },
  cinematicSilkAurora: {
    silkCount: 6,
    flowSpeed: 0.85,
    glowIntensity: 1.05,
    bokehDensity: 0.9,
    firefliesCount: 24,
    godRaysIntensity: 0.65,
    spatialDepth: 1.15,
    anamorphicFlare: 0.75,
  },
  orientalLandscape: {
    lightRays: 1.0,
    mountainBreath: 1.0,
    waterRipple: 1.0,
    goldGlow: 1.2,
    filmVignette: 0.65,
  },
  cinematicLyricDrift: {
    fontStyle: 0,
    colorScheme: 0,
    heroFontSize: 54,
    shimmerFeather: 50,
    fluidSpeed: 0.8,
    ambientGlowIntensity: 0.9,
    filmGrain: 0.15,
    vignetteStrength: 0.65,
  },
  animeHandwrittenMV: {
    zoomScale: 1.8,
    frameRate: 12,
    inkSplatter: 1.0,
    colorScheme: 0,
    ambientGlow: 0.8,
  },
  kiroSignalMotion: {
    sceneMode: 0,
    bpm: 120,
    colorScheme: 0,
    glitchIntensity: 1.0,
    hudDetail: 1.0,
    chromaAmount: 1.0,
  },
  kiroCosmicVoyage: {
    sceneMode: 0,
    starDensity: 1.0,
    chromeSheen: 1.2,
    warpSpeed: 1.0,
    glitchIntensity: 1.0,
    hudDetail: 1.0,
  },
  kiroSunnyCollage: {
    sceneMode: 0,
    stopMotionFps: 12,
    glitchContrast: 1.0,
    doodleDensity: 1.0,
    warmBloom: 1.0,
  },
  kiroHoloLyricMV: {
    sceneMode: 0,
    colorScheme: 0,
    showLyrics: 1,
    letterbox: 1.0,
    glowIntensity: 1.0,
    glitchIntensity: 0.8,
  },
  kiroChromeTribal: {
    sceneMode: 0,
    accentTheme: 0,
    glintIntensity: 1.2,
    cameraEnergy: 1.0,
    chromeContrast: 1.2,
  },
  kiroCinemaShowcase: {
    sceneMode: 0,
    bpm: 120,
    colorScheme: 0,
    letterbox: 0.7,
    glitchIntensity: 1.0,
    hudDetail: 1.0,
  },
  arknightsKineticCanvas: {
    colorScheme: 0,
    styleMode: 0,
    lyricFillMode: 0,
    letterbox: 0.65,
    coverArtPlate: 1,
    grainTexture: 0.85,
    cameraEnergy: 1.0,
    parallaxDepth: 1.0,
    blueprintDensity: 1.0,
    hudDetail: 1.0,
    motionFx: 1.0,
    boilFps: 12,
  },
};

const defaultPresets: VisualizationPreset[] = [
  {
    id: "preset-astro-blackhole",
    name: "深空黑洞 (Sagittarius A*)",
    effect: "cyberpunkParticles",
    settings: {
      particleCount: 1200,
      particleSize: 2.2,
      speed: 1.8,
      glowIntensity: 1.2,
      gravityLens: 1.8,
      pulseSpeed: 1.5,
      accretionSpin: 1.6,
      bokehAmount: 1.2,
    },
  },
  {
    id: "preset-astro-supernova",
    name: "超新星遗迹 (Supernova Remnant)",
    effect: "cyberpunkParticles",
    settings: {
      particleCount: 1500,
      particleSize: 2.6,
      speed: 2.0,
      glowIntensity: 2.2,
      gravityLens: 1.2,
      pulseSpeed: 2.0,
      accretionSpin: 1.2,
      bokehAmount: 1.8,
    },
  },
  {
    id: "preset-astro-synapse",
    name: "量子突触中枢 (Quantum Synapse)",
    effect: "cyberpunkParticles",
    settings: {
      particleCount: 800,
      particleSize: 1.8,
      speed: 1.4,
      glowIntensity: 1.0,
      gravityLens: 0.8,
      pulseSpeed: 2.4,
      accretionSpin: 0.8,
      bokehAmount: 0.6,
    },
  },
  {
    id: "preset-astro-aurora",
    name: "电离极光纤维 (Ionized Lattice)",
    effect: "cyberpunkParticles",
    settings: {
      particleCount: 1000,
      particleSize: 2.0,
      speed: 1.0,
      glowIntensity: 1.6,
      gravityLens: 0.6,
      pulseSpeed: 1.0,
      accretionSpin: 0.9,
      bokehAmount: 0.9,
    },
  },
  {
    id: "preset-kiro-signal-klein",
    name: "KIRO AE 克莱因矩阵 (Klein Signal)",
    effect: "kiroSignalMotion",
    settings: {
      sceneMode: 0,
      bpm: 120,
      colorScheme: 0,
      glitchIntensity: 1.1,
      hudDetail: 1.0,
      chromaAmount: 1.1,
    },
  },
  {
    id: "preset-kiro-cosmic-vj",
    name: "KIRO 星海铬金 VJ (Cosmic Voyage)",
    effect: "kiroCosmicVoyage",
    settings: {
      sceneMode: 0,
      starDensity: 1.2,
      chromeSheen: 1.35,
      warpSpeed: 1.1,
      glitchIntensity: 1.0,
      hudDetail: 1.0,
    },
  },
  {
    id: "preset-kiro-sunny-loop",
    name: "KIRO 阳光拼贴循环 (Sunny Collage)",
    effect: "kiroSunnyCollage",
    settings: {
      sceneMode: 0,
      stopMotionFps: 12,
      glitchContrast: 1.1,
      doodleDensity: 1.0,
      warmBloom: 1.0,
    },
  },
  {
    id: "preset-kiro-holo-mv",
    name: "KIRO 全息恋人歌词 MV (Holo MV)",
    effect: "kiroHoloLyricMV",
    settings: {
      sceneMode: 0,
      colorScheme: 0,
      showLyrics: 1,
      letterbox: 1.0,
      glowIntensity: 1.1,
      glitchIntensity: 0.85,
    },
  },
  {
    id: "preset-kiro-chrome-lime",
    name: "KIRO 酸性部落铬金 (Acid Tribal Chrome)",
    effect: "kiroChromeTribal",
    settings: {
      sceneMode: 0,
      accentTheme: 0,
      glintIntensity: 1.3,
      cameraEnergy: 1.1,
      chromeContrast: 1.3,
    },
  },
  {
    id: "preset-kiro-cinema-showcase",
    name: "KIRO 影院展映台 (Cinema Showcase)",
    effect: "kiroCinemaShowcase",
    settings: {
      sceneMode: 0,
      bpm: 120,
      colorScheme: 0,
      letterbox: 0.7,
      glitchIntensity: 1.0,
      hudDetail: 1.0,
    },
  },
  {
    id: "preset-ark-mv-director",
    name: "泰拉 官方多幕导演版 (MV Director)",
    effect: "arknightsKineticCanvas",
    settings: {
      colorScheme: 0,
      styleMode: 0,
      lyricFillMode: 0,
      letterbox: 0.7,
      coverArtPlate: 1,
      grainTexture: 0.9,
      cameraEnergy: 1.05,
      parallaxDepth: 1.1,
      blueprintDensity: 1.0,
      hudDetail: 1.0,
      motionFx: 1.0,
      boilFps: 12,
    },
  },
  {
    id: "preset-ark-prts-terminal",
    name: "泰拉 PRTS 战术终端 (PRTS Kinetic)",
    effect: "arknightsKineticCanvas",
    settings: {
      colorScheme: 0,
      styleMode: 1,
      lyricFillMode: 0,
      letterbox: 0.55,
      coverArtPlate: 1,
      grainTexture: 0.85,
      cameraEnergy: 1.05,
      parallaxDepth: 1.1,
      blueprintDensity: 1.0,
      hudDetail: 1.0,
      motionFx: 1.0,
      boilFps: 12,
    },
  },
  {
    id: "preset-ark-babel-archive",
    name: "泰拉 巴别塔旧档纸白 (Babel Archive)",
    effect: "arknightsKineticCanvas",
    settings: {
      colorScheme: 2,
      styleMode: 3,
      lyricFillMode: 0,
      letterbox: 0.65,
      coverArtPlate: 1,
      grainTexture: 1.0,
      cameraEnergy: 0.95,
      parallaxDepth: 1.0,
      blueprintDensity: 1.1,
      hudDetail: 1.0,
      motionFx: 0.9,
      boilFps: 12,
    },
  },
  {
    id: "preset-ark-syracuse-noir",
    name: "泰拉 叙拉古新黑色高定 (Siracusa Noir)",
    effect: "arknightsKineticCanvas",
    settings: {
      colorScheme: 4,
      styleMode: 5,
      lyricFillMode: 0,
      letterbox: 0.85,
      coverArtPlate: 1,
      grainTexture: 1.1,
      cameraEnergy: 1.1,
      parallaxDepth: 1.15,
      blueprintDensity: 0.85,
      hudDetail: 0.9,
      motionFx: 1.05,
      boilFps: 12,
    },
  },
  {
    id: "preset-ark-yan-survey",
    name: "泰拉 怀黍离大炎测绘 (Yan Cartography)",
    effect: "arknightsKineticCanvas",
    settings: {
      colorScheme: 5,
      styleMode: 6,
      lyricFillMode: 0,
      letterbox: 0.65,
      coverArtPlate: 1,
      grainTexture: 1.0,
      cameraEnergy: 0.92,
      parallaxDepth: 1.05,
      blueprintDensity: 0.95,
      hudDetail: 0.95,
      motionFx: 0.85,
      boilFps: 12,
    },
  },
];

export const useVisualizationStore = create<VisualizationState>((set, get) => ({
  currentEffect: "cinematicOrientalInk",
  isFullscreen: false,
  presets: defaultPresets,
  currentPresetId: "preset-astro-blackhole",
  showSongInfo: true,
  reactToMusic: true,
  effectSettings: defaultEffectSettings,

  setCurrentEffect: (effect) => set({ currentEffect: effect }),
  setIsFullscreen: (isFullscreen) => set({ isFullscreen }),
  toggleFullscreen: () => set((state) => ({ isFullscreen: !state.isFullscreen })),
  toggleSongInfo: () => set((state) => ({ showSongInfo: !state.showSongInfo })),
  toggleReactToMusic: () => set((state) => ({ reactToMusic: !state.reactToMusic })),

  savePreset: (name) => {
    const state = get();
    const newPreset: VisualizationPreset = {
      id: `preset-${Date.now()}`,
      name,
      effect: state.currentEffect,
      settings: { ...state.effectSettings[state.currentEffect] },
    };
    set({
      presets: [...state.presets, newPreset],
      currentPresetId: newPreset.id,
    });
  },

  loadPreset: (presetId) => {
    const state = get();
    const preset = state.presets.find((p) => p.id === presetId);
    if (preset) {
      set({
        currentEffect: preset.effect,
        currentPresetId: presetId,
        effectSettings: {
          ...state.effectSettings,
          [preset.effect]: { ...preset.settings },
        },
      });
    }
  },

  deletePreset: (presetId) => {
    const state = get();
    set({
      presets: state.presets.filter((p) => p.id !== presetId),
      currentPresetId: state.currentPresetId === presetId ? null : state.currentPresetId,
    });
  },

  updateEffectSettings: (effect, settings) => {
    set((state) => ({
      effectSettings: {
        ...state.effectSettings,
        [effect]: { ...state.effectSettings[effect], ...settings },
      },
    }));
  },
}));

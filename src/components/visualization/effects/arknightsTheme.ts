/**
 * Arknights / Hypergryph Kinetic Infinite Canvas V3 — Theme, 8 Official Art Style Media Specs,
 * Typography Roles, Swiss 12-Column Grid & Deterministic Utilities.
 *
 * Implements 8 dark/light-safe official palettes & distinct visual media:
 *   0 = PRTS-01 (Rhodes Island Tactical Terminal, dark)
 *   1 = RL-02   (Rhine Lab Lone Trail / Cold-War Orbital Manual, dark)
 *   2 = BBL-03  (Babel Archival Cotton Paper Folio, light)
 *   3 = EF-04   (Endfield Talos-II Industrial Brutalism, dark)
 *   4 = SRC-04  (Il Siracusano Neo-Noir 35mm Cinema Monograph, dark)
 *   5 = YAN-05  (Here a People Sows / Yan Agrarian-Hydrological Cartography, dark)
 *   6 = LTR-06  (Laterano Cathedral Stained-Glass & Gilded Vellum, light)
 *   7 = AEG-07  (Aegir Abyssal Bathymetry & Bioluminescent Etching, dark)
 *
 * Legacy indices 0..5 preserve exact V1/V2 hex values for full backward compatibility.
 */

export interface ArkPalette {
  id: number;
  code: string;
  name: string;
  tag: string;
  isLight: boolean;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  accent2: string;
  danger: string;
}

export type ArkMaterialKind =
  | "crt-grain"
  | "orbital-dust"
  | "cotton-paper"
  | "industrial-matte"
  | "noir-halftone"
  | "xuan-topo"
  | "gilded-vellum"
  | "abyssal-etching"
  | "glacier-woodcut"
  | "brass-velvet"
  | "aurora-woodcut"
  | "arena-neon";

export type ArkMaterialTextureKind =
  | "film-grain"
  | "cotton-paper"
  | "xuan-paper"
  | "gilded-vellum"
  | "caustic-etch";

export interface ArkCameraProfile {
  overshootMul: number;
  skewMul: number;
  boilMul: number;
  driftMul: number;
  easeTension: number;
}

export type ArkFarArchitectureKind =
  | "octahedron"
  | "orbital-rings"
  | "redacted-archive"
  | "holo-grid"
  | "noir-curtain"
  | "topo-contours"
  | "stained-glass-cathedral"
  | "abyssal-sonar"
  | "glacier-peaks"
  | "clockwork-cathedral"
  | "boreal-aurora"
  | "arena-beams";

export type ArkTraceStyleKind =
  | "pcb-welded"
  | "orbital-arc"
  | "red-ink-rule"
  | "hazard-bus"
  | "noir-hairline"
  | "survey-elevation"
  | "gilded-ray"
  | "bathymetry-line"
  | "alpine-contour"
  | "brass-filigree"
  | "aurora-ribbon"
  | "knight-chevron";

export type ArkHudMode = "tactical" | "editorial";

export type ArkFrameKind =
  | "prts-tactical"
  | "apollo-orbital"
  | "babel-folio"
  | "endfield-industrial"
  | "siracusa-noir"
  | "yan-cartography"
  | "laterano-liturgical"
  | "aegir-abyssal"
  | "kjerag-glacier"
  | "victoria-brass"
  | "sami-aurora"
  | "kazimierz-arena";

export type ArkPostFxChromaticMode =
  | "rgb-hard"
  | "optical-soft"
  | "noir-crimson"
  | "ink-wash"
  | "paper-plate";

export interface ArkPostFxProfile {
  scanlines: boolean;
  chromaticMode: ArkPostFxChromaticMode;
  ghostAlpha: number;
  vignetteColor: string;
}

export interface ArkArtStyleSpec extends ArkPalette {
  shortName: string;
  actTitle: string;
  actSubtitle: string;
  material: ArkMaterialKind;
  materialTexture: ArkMaterialTextureKind;
  grainAlpha: number;
  fontPrimaryCjk: ArkFontRole;
  fontPrimaryLatin: ArkFontRole;
  fontSecondary: ArkFontRole;
  fontWeightPrimary: number;
  fontWeightHero: number;
  letterSpacingEm: number;
  fontItalicHero: boolean;
  farArchitecture: ArkFarArchitectureKind;
  traceStyle: ArkTraceStyleKind;
  hudMode: ArkHudMode;
  frameKind: ArkFrameKind;
  cameraProfile: ArkCameraProfile;
  postFxProfile: ArkPostFxProfile;
  sealGlyph: string;
  codePrefix: string;
  archivedLabel: string;
  lockingLabel: string;
  /** Strict whitelist prototype affinities (`0` or undefined means excluded in planner). */
  prototypeWeights: Readonly<Record<string, number>>;
}

export const ARK_PALETTES: readonly ArkPalette[] = [
  {
    id: 0,
    code: "PRTS-01",
    name: "PRTS 战术终端",
    tag: "RHODES ISLAND // PRTS TERMINAL",
    isLight: false,
    bg: "#111315",
    surface: "#1A1D21",
    ink: "#F2F4F7",
    muted: "#8C939E",
    accent: "#F1C644",
    accent2: "#4AABEA",
    danger: "#FF5E1A",
  },
  {
    id: 1,
    code: "RL-02",
    name: "孤星 LONE TRAIL",
    tag: "RHINE LAB // TRIMOUNT ORBITAL",
    isLight: false,
    bg: "#09111E",
    surface: "#121F33",
    ink: "#F4F5F0",
    muted: "#8398B2",
    accent: "#38B6FF",
    accent2: "#E87A3E",
    danger: "#D9C589",
  },
  {
    id: 2,
    code: "BBL-03",
    name: "巴别塔 BABEL 旧档纸白",
    tag: "BABEL ARCHIVE // KAZDEL FILE",
    isLight: true,
    bg: "#E8E4DA",
    surface: "#DBD6C8",
    ink: "#191613",
    muted: "#5E5B54",
    accent: "#A82026",
    accent2: "#1F1F23",
    danger: "#9C6B2F",
  },
  {
    id: 3,
    code: "EF-04",
    name: "终末地 ENDFIELD",
    tag: "ENDFIELD IND. // TALOS-II SYS",
    isLight: false,
    bg: "#15171A",
    surface: "#20242A",
    ink: "#FFFFFF",
    muted: "#8E95A0",
    accent: "#FFE600",
    accent2: "#23B7BA",
    danger: "#FF4D2E",
  },
  {
    id: 4,
    code: "SRC-04",
    name: "叙拉古 SIRACUSA 新黑色高定",
    tag: "IL SIRACUSANO // NEO-NOIR EDITION",
    isLight: false,
    bg: "#09090B",
    surface: "#141418",
    ink: "#FAF9F6",
    muted: "#A3A3A3",
    accent: "#E02424",
    accent2: "#D8B979",
    danger: "#FF3B30",
  },
  {
    id: 5,
    code: "YAN-05",
    name: "怀黍离 YAN 大炎东方测绘",
    tag: "YAN CARTOGRAPHY // DAHUANG SURVEY",
    isLight: false,
    bg: "#151B18",
    surface: "#1E2722",
    ink: "#EFECE4",
    muted: "#8E9B92",
    accent: "#C93B2B",
    accent2: "#67B79E",
    danger: "#D9A54C",
  },
  {
    id: 6,
    code: "LTR-06",
    name: "拉特兰 LATERANO 圣堂彩窗",
    tag: "LATERANO // LITURGICAL ROSE FOLIO",
    isLight: true,
    bg: "#F6F1E7",
    surface: "#EDE5D6",
    ink: "#1B1924",
    muted: "#706658",
    accent: "#B57C18",
    accent2: "#3B5578",
    danger: "#943A40",
  },
  {
    id: 7,
    code: "AEG-07",
    name: "阿戈尔 AEGIR 深海蚀刻",
    tag: "AEGIR // ABYSSAL BATHYMETRY",
    isLight: false,
    bg: "#050D14",
    surface: "#0B1A26",
    ink: "#E4F4F8",
    muted: "#5A859C",
    accent: "#00E5CC",
    accent2: "#C9A45C",
    danger: "#FF5A6E",
  },
  {
    id: 8,
    code: "KJR-08",
    name: "谢拉格 KJERAG 雪境圣山版画",
    tag: "KJERAG // SACRED GLACIER WOODCUT",
    isLight: true,
    bg: "#DCE5EE",
    surface: "#CFDCE8",
    ink: "#111C2B",
    muted: "#53687E",
    accent: "#1E88B5",
    accent2: "#C83232",
    danger: "#B42323",
  },
  {
    id: 9,
    code: "VIC-09",
    name: "维多利亚 VICTORIA 黄铜歌剧",
    tag: "VICTORIA // LONDINIUM BRASS OPERA",
    isLight: false,
    bg: "#160A0E",
    surface: "#231117",
    ink: "#F5ECD8",
    muted: "#9E848A",
    accent: "#D9A441",
    accent2: "#D92B3A",
    danger: "#FF3B47",
  },
  {
    id: 10,
    code: "SAM-10",
    name: "萨米 SAMI 极光木刻幻境",
    tag: "SAMI // BOREAL AURORA WOODCUT",
    isLight: false,
    bg: "#071214",
    surface: "#0F2024",
    ink: "#E8F7F2",
    muted: "#6F9B96",
    accent: "#36F2A2",
    accent2: "#A87CFF",
    danger: "#FF6B7A",
  },
  {
    id: 11,
    code: "KZM-11",
    name: "卡西米尔 KAZIMIERZ 霓虹竞技",
    tag: "KAZIMIERZ // GRAND KNIGHT ARENA",
    isLight: false,
    bg: "#0D0A14",
    surface: "#181224",
    ink: "#FAF8FF",
    muted: "#8C82A6",
    accent: "#FFB800",
    accent2: "#FF2A7A",
    danger: "#FF3366",
  },
] as const;

export const ARK_THEME_NAMES: readonly string[] = ARK_PALETTES.map((p) => p.name);

export const ARK_STYLE_MODE_NAMES: readonly string[] = ["官方多幕导演 (AUTO)", ...ARK_THEME_NAMES];

export const ARK_FONTS = {
  CJK_SERIF:
    '"Noto Serif SC", "Shippori Mincho", "Source Han Serif SC", "FZYaSong-B-GBK", "FZShuSong-Z01", "STZhongsong", "Songti SC", "STSong", serif',
  CJK_SANS:
    '"Noto Sans SC", "Source Han Sans SC", "HarmonyOS Sans SC", "MiSans", "Alibaba PuHuiTi 3.0", "PingFang SC", "DengXian", "Microsoft YaHei", sans-serif',
  CJK_ELEGANT:
    '"Noto Serif SC", "Shippori Mincho", "Source Han Serif SC", "ZCOOL XiaoWei", "FZShuSong-Z01", "STZhongsong", "Songti SC", serif',
  CJK_TECH:
    '"Noto Sans SC", "HarmonyOS Sans SC", "MiSans", "Source Han Sans SC", "ZCOOL QingKe HuangYou", "PingFang SC", "DengXian", "Microsoft YaHei", sans-serif',
  CJK_BRUSH:
    '"Ma Shan Zheng", "Liu Jian Mao Cao", "Shippori Mincho", "Noto Serif SC", "STKaiti", "Kaiti SC", "KaiTi", serif',
  CJK_CURSIVE:
    '"Long Cang", "Ma Shan Zheng", "Shippori Mincho", "STKaiti", "Kaiti SC", "KaiTi", serif',
  LATIN_EDITORIAL:
    '"Playfair Display", "Cormorant Garamond", "Bodoni Moda", "Cormorant SC", "Noto Serif", "Didot", "Bodoni MT", "Baskerville", "Palatino Linotype", Georgia, serif',
  LATIN_MONUMENTAL:
    '"Cinzel", "Cinzel Decorative", "Cormorant SC", "Bodoni Moda", "Playfair Display", "Didot", "Baskerville", Georgia, serif',
  LATIN_COND:
    '"Antonio", "Oswald", "Barlow Condensed", "DIN Alternate", "DIN Condensed", "Bahnschrift", "Arial Narrow", sans-serif',
  LATIN_WIDE:
    '"Syne", "Space Grotesk", "Montserrat", "Segoe UI Variable Display", "Bahnschrift", sans-serif',
  LATIN_TECH:
    '"Chakra Petch", "Rajdhani", "Antonio", "Oswald", "DIN Alternate", "Bahnschrift", sans-serif',
  MONO_DATA: '"JetBrains Mono", "Cascadia Mono", "Space Mono", ui-monospace, Consolas, monospace',
} as const;

export type ArkFontRole = keyof typeof ARK_FONTS;

export const ARK_ART_STYLES: readonly ArkArtStyleSpec[] = [
  {
    ...ARK_PALETTES[0]!,
    shortName: "PRTS",
    actTitle: "RHODES ISLAND",
    actSubtitle: "TACTICAL NEURAL TERMINAL",
    material: "crt-grain",
    materialTexture: "film-grain",
    grainAlpha: 0.055,
    fontPrimaryCjk: "CJK_SANS",
    fontPrimaryLatin: "LATIN_TECH",
    fontSecondary: "MONO_DATA",
    fontWeightPrimary: 700,
    fontWeightHero: 900,
    letterSpacingEm: -0.02,
    fontItalicHero: true,
    farArchitecture: "octahedron",
    traceStyle: "pcb-welded",
    hudMode: "tactical",
    frameKind: "prts-tactical",
    cameraProfile: {
      overshootMul: 1.0,
      skewMul: 1.0,
      boilMul: 1.0,
      driftMul: 1.0,
      easeTension: 1.0,
    },
    postFxProfile: {
      scanlines: true,
      chromaticMode: "rgb-hard",
      ghostAlpha: 0.16,
      vignetteColor: "#000000",
    },
    sealGlyph: "罗德",
    codePrefix: "PRTS",
    archivedLabel: "LOGGED // SEAL",
    lockingLabel: "LOCKING",
    prototypeWeights: {
      PRTS_TACTICAL_VIEWPORT: 4.5,
      PRTS_DOSSIER: 2.0,
      PRTS_DECODE_STREAM: 1.5,
      CONSTRUCTIVIST_SLASH: 0.6,
      MSR_SYNESTHESIA_WAVE: 0.5,
      PORTAL_THROUGH_LETTER: 0.5,
      POLARITY_SLAM: 0.4,
    },
  },
  {
    ...ARK_PALETTES[1]!,
    shortName: "LONE TRAIL",
    actTitle: "LONE TRAIL",
    actSubtitle: "TRIMOUNT ORBITAL TELEMETRY",
    material: "orbital-dust",
    materialTexture: "film-grain",
    grainAlpha: 0.045,
    fontPrimaryCjk: "CJK_SANS",
    fontPrimaryLatin: "LATIN_WIDE",
    fontSecondary: "MONO_DATA",
    fontWeightPrimary: 500,
    fontWeightHero: 800,
    letterSpacingEm: 0.1,
    fontItalicHero: false,
    farArchitecture: "orbital-rings",
    traceStyle: "orbital-arc",
    hudMode: "tactical",
    frameKind: "apollo-orbital",
    cameraProfile: {
      overshootMul: 0.15,
      skewMul: 0.25,
      boilMul: 0,
      driftMul: 0.6,
      easeTension: 0.55,
    },
    postFxProfile: {
      scanlines: false,
      chromaticMode: "optical-soft",
      ghostAlpha: 0.14,
      vignetteColor: "#030811",
    },
    sealGlyph: "莱茵",
    codePrefix: "RLAB",
    archivedLabel: "ORBIT // RECORDED",
    lockingLabel: "TRACKING",
    prototypeWeights: {
      APOLLO_ORBITAL_PLATE: 4.8,
      LONE_TRAIL_TELEMETRY: 2.8,
      KINETIC_TRACKING_RING: 0.9,
      MONUMENTAL_MASK_REVEAL: 0.6,
      PORTAL_THROUGH_LETTER: 0.5,
      SWISS_STAIRCASE: 0.4,
    },
  },
  {
    ...ARK_PALETTES[2]!,
    shortName: "BABEL",
    actTitle: "BABEL ARCHIVE",
    actSubtitle: "KAZDEL COTTON MANUSCRIPT",
    material: "cotton-paper",
    materialTexture: "cotton-paper",
    grainAlpha: 0.095,
    fontPrimaryCjk: "CJK_SERIF",
    fontPrimaryLatin: "LATIN_EDITORIAL",
    fontSecondary: "MONO_DATA",
    fontWeightPrimary: 600,
    fontWeightHero: 800,
    letterSpacingEm: 0.01,
    fontItalicHero: false,
    farArchitecture: "redacted-archive",
    traceStyle: "red-ink-rule",
    hudMode: "editorial",
    frameKind: "babel-folio",
    cameraProfile: {
      overshootMul: 0.35,
      skewMul: 0.3,
      boilMul: 0.8,
      driftMul: 0.3,
      easeTension: 0.75,
    },
    postFxProfile: {
      scanlines: false,
      chromaticMode: "paper-plate",
      ghostAlpha: 0.11,
      vignetteColor: "#2A241B",
    },
    sealGlyph: "巴别",
    codePrefix: "BBL",
    archivedLabel: "FILE // ARCHIVED",
    lockingLabel: "INDEXING",
    prototypeWeights: {
      BABEL_REDACTED_FOLIO: 5.5,
      SPLIT_EDITORIAL_SPREAD: 2.2,
      SWISS_STAIRCASE: 0.8,
      MONUMENTAL_MASK_REVEAL: 0.6,
      VERTICAL_STELE: 0.5,
      PORTAL_THROUGH_LETTER: 0.4,
    },
  },
  {
    ...ARK_PALETTES[3]!,
    shortName: "ENDFIELD",
    actTitle: "ENDFIELD IND.",
    actSubtitle: "TALOS-II PROTOCOL GRID",
    material: "industrial-matte",
    materialTexture: "film-grain",
    grainAlpha: 0.06,
    fontPrimaryCjk: "CJK_TECH",
    fontPrimaryLatin: "LATIN_TECH",
    fontSecondary: "MONO_DATA",
    fontWeightPrimary: 900,
    fontWeightHero: 900,
    letterSpacingEm: 0,
    fontItalicHero: true,
    farArchitecture: "holo-grid",
    traceStyle: "hazard-bus",
    hudMode: "tactical",
    frameKind: "endfield-industrial",
    cameraProfile: {
      overshootMul: 1.0,
      skewMul: 1.0,
      boilMul: 1.0,
      driftMul: 1.0,
      easeTension: 1.0,
    },
    postFxProfile: {
      scanlines: true,
      chromaticMode: "rgb-hard",
      ghostAlpha: 0.17,
      vignetteColor: "#060708",
    },
    sealGlyph: "终末",
    codePrefix: "ENDF",
    archivedLabel: "BUS // COMMITTED",
    lockingLabel: "SYNCING",
    prototypeWeights: {
      ENDFIELD_CAD_MONOLITH: 4.8,
      CONSTRUCTIVIST_SLASH: 1.6,
      POLARITY_SLAM: 1.4,
      MSR_SYNESTHESIA_WAVE: 0.9,
      KINETIC_TRACKING_RING: 0.7,
      PORTAL_THROUGH_LETTER: 0.6,
    },
  },
  {
    ...ARK_PALETTES[4]!,
    shortName: "SIRACUSA",
    actTitle: "IL SIRACUSANO",
    actSubtitle: "NEO-NOIR CINEMA MONOGRAPH",
    material: "noir-halftone",
    materialTexture: "film-grain",
    grainAlpha: 0.09,
    fontPrimaryCjk: "CJK_SERIF",
    fontPrimaryLatin: "LATIN_EDITORIAL",
    fontSecondary: "LATIN_COND",
    fontWeightPrimary: 300,
    fontWeightHero: 700,
    letterSpacingEm: 0.08,
    fontItalicHero: true,
    farArchitecture: "noir-curtain",
    traceStyle: "noir-hairline",
    hudMode: "editorial",
    frameKind: "siracusa-noir",
    cameraProfile: {
      overshootMul: 0,
      skewMul: 0.15,
      boilMul: 0,
      driftMul: 0.25,
      easeTension: 0.6,
    },
    postFxProfile: {
      scanlines: false,
      chromaticMode: "noir-crimson",
      ghostAlpha: 0.14,
      vignetteColor: "#000000",
    },
    sealGlyph: "叙拉",
    codePrefix: "SYRC",
    archivedLabel: "SCENE // CLOSED",
    lockingLabel: "FOCUSING",
    prototypeWeights: {
      NOIR_CONTACT_SHEET: 5.8,
      SPLIT_EDITORIAL_SPREAD: 2.0,
      MONUMENTAL_MASK_REVEAL: 1.0,
      CONSTRUCTIVIST_SLASH: 0.7,
      PORTAL_THROUGH_LETTER: 0.5,
    },
  },
  {
    ...ARK_PALETTES[5]!,
    shortName: "YAN",
    actTitle: "HERE A PEOPLE SOWS",
    actSubtitle: "DAHUANG TOPOGRAPHIC SURVEY",
    material: "xuan-topo",
    materialTexture: "xuan-paper",
    grainAlpha: 0.08,
    fontPrimaryCjk: "CJK_ELEGANT",
    fontPrimaryLatin: "LATIN_WIDE",
    fontSecondary: "CJK_ELEGANT",
    fontWeightPrimary: 400,
    fontWeightHero: 900,
    letterSpacingEm: 0.04,
    fontItalicHero: false,
    farArchitecture: "topo-contours",
    traceStyle: "survey-elevation",
    hudMode: "editorial",
    frameKind: "yan-cartography",
    cameraProfile: {
      overshootMul: 0,
      skewMul: 0,
      boilMul: 0,
      driftMul: 0.2,
      easeTension: 0.5,
    },
    postFxProfile: {
      scanlines: false,
      chromaticMode: "ink-wash",
      ghostAlpha: 0.1,
      vignetteColor: "#0A0F0D",
    },
    sealGlyph: "大炎",
    codePrefix: "YANS",
    archivedLabel: "卷宗 // 钤印",
    lockingLabel: "勘测",
    prototypeWeights: {
      YAN_CARTOGRAPHY_SCROLL: 4.8,
      TOPOGRAPHIC_INK_STELE: 2.4,
      VERTICAL_STELE: 1.0,
      SPLIT_EDITORIAL_SPREAD: 0.7,
      MONUMENTAL_MASK_REVEAL: 0.6,
      PORTAL_THROUGH_LETTER: 0.5,
    },
  },
  {
    ...ARK_PALETTES[6]!,
    shortName: "LATERANO",
    actTitle: "LATERANO",
    actSubtitle: "ROSE WINDOW LITURGICAL FOLIO",
    material: "gilded-vellum",
    materialTexture: "gilded-vellum",
    grainAlpha: 0.08,
    fontPrimaryCjk: "CJK_SERIF",
    fontPrimaryLatin: "LATIN_MONUMENTAL",
    fontSecondary: "MONO_DATA",
    fontWeightPrimary: 600,
    fontWeightHero: 800,
    letterSpacingEm: 0.07,
    fontItalicHero: false,
    farArchitecture: "stained-glass-cathedral",
    traceStyle: "gilded-ray",
    hudMode: "editorial",
    frameKind: "laterano-liturgical",
    cameraProfile: {
      overshootMul: 0,
      skewMul: 0.1,
      boilMul: 0,
      driftMul: 0.4,
      easeTension: 0.5,
    },
    postFxProfile: {
      scanlines: false,
      chromaticMode: "paper-plate",
      ghostAlpha: 0.1,
      vignetteColor: "#2C261A",
    },
    sealGlyph: "圣城",
    codePrefix: "LTRN",
    archivedLabel: "HYMN // SEALED",
    lockingLabel: "CANTICLE",
    prototypeWeights: {
      LATERANO_ROSE_ALTAR: 5.5,
      SPLIT_EDITORIAL_SPREAD: 2.1,
      MONUMENTAL_MASK_REVEAL: 0.8,
      KINETIC_TRACKING_RING: 0.7,
      SWISS_STAIRCASE: 0.5,
      PORTAL_THROUGH_LETTER: 0.4,
    },
  },
  {
    ...ARK_PALETTES[7]!,
    shortName: "AEGIR",
    actTitle: "AEGIR ABYSS",
    actSubtitle: "DEEP BATHYMETRIC ETCHING",
    material: "abyssal-etching",
    materialTexture: "caustic-etch",
    grainAlpha: 0.055,
    fontPrimaryCjk: "CJK_ELEGANT",
    fontPrimaryLatin: "LATIN_WIDE",
    fontSecondary: "MONO_DATA",
    fontWeightPrimary: 500,
    fontWeightHero: 800,
    letterSpacingEm: 0.08,
    fontItalicHero: false,
    farArchitecture: "abyssal-sonar",
    traceStyle: "bathymetry-line",
    hudMode: "tactical",
    frameKind: "aegir-abyssal",
    cameraProfile: {
      overshootMul: 0.1,
      skewMul: 0.15,
      boilMul: 0,
      driftMul: 0.8,
      easeTension: 0.45,
    },
    postFxProfile: {
      scanlines: false,
      chromaticMode: "optical-soft",
      ghostAlpha: 0.14,
      vignetteColor: "#02070B",
    },
    sealGlyph: "阿戈",
    codePrefix: "AGIR",
    archivedLabel: "DEPTH // CHARTED",
    lockingLabel: "SONAR",
    prototypeWeights: {
      AEGIR_ABYSSAL_CHART: 5.2,
      KINETIC_TRACKING_RING: 1.5,
      TOPOGRAPHIC_INK_STELE: 1.3,
      MONUMENTAL_MASK_REVEAL: 1.2,
      PORTAL_THROUGH_LETTER: 0.8,
    },
  },
  {
    ...ARK_PALETTES[8]!,
    shortName: "KJERAG",
    actTitle: "KARLAN TRADE",
    actSubtitle: "KJERAG SACRED GLACIER WOODCUT",
    material: "glacier-woodcut",
    materialTexture: "cotton-paper",
    grainAlpha: 0.085,
    fontPrimaryCjk: "CJK_ELEGANT",
    fontPrimaryLatin: "LATIN_MONUMENTAL",
    fontSecondary: "MONO_DATA",
    fontWeightPrimary: 600,
    fontWeightHero: 800,
    letterSpacingEm: 0.06,
    fontItalicHero: false,
    farArchitecture: "glacier-peaks",
    traceStyle: "alpine-contour",
    hudMode: "editorial",
    frameKind: "kjerag-glacier",
    cameraProfile: {
      overshootMul: 0.1,
      skewMul: 0.1,
      boilMul: 0.3,
      driftMul: 0.35,
      easeTension: 0.52,
    },
    postFxProfile: {
      scanlines: false,
      chromaticMode: "paper-plate",
      ghostAlpha: 0.11,
      vignetteColor: "#142233",
    },
    sealGlyph: "喀兰",
    codePrefix: "KJRG",
    archivedLabel: "PEAK // ENGRAVED",
    lockingLabel: "ASCENT",
    prototypeWeights: {
      KJERAG_GLACIER_PLATE: 5.5,
      TOPOGRAPHIC_INK_STELE: 2.3,
      SPLIT_EDITORIAL_SPREAD: 0.8,
      VERTICAL_STELE: 0.6,
      MONUMENTAL_MASK_REVEAL: 0.4,
      PORTAL_THROUGH_LETTER: 0.4,
    },
  },
  {
    ...ARK_PALETTES[9]!,
    shortName: "VICTORIA",
    actTitle: "LONDINIUM",
    actSubtitle: "VICTORIA BRASS & VELVET OPERA",
    material: "brass-velvet",
    materialTexture: "film-grain",
    grainAlpha: 0.075,
    fontPrimaryCjk: "CJK_SERIF",
    fontPrimaryLatin: "LATIN_MONUMENTAL",
    fontSecondary: "LATIN_EDITORIAL",
    fontWeightPrimary: 600,
    fontWeightHero: 800,
    letterSpacingEm: 0.08,
    fontItalicHero: false,
    farArchitecture: "clockwork-cathedral",
    traceStyle: "brass-filigree",
    hudMode: "editorial",
    frameKind: "victoria-brass",
    cameraProfile: {
      overshootMul: 0.2,
      skewMul: 0.2,
      boilMul: 0,
      driftMul: 0.45,
      easeTension: 0.58,
    },
    postFxProfile: {
      scanlines: false,
      chromaticMode: "noir-crimson",
      ghostAlpha: 0.15,
      vignetteColor: "#0B0305",
    },
    sealGlyph: "伦蒂",
    codePrefix: "VICT",
    archivedLabel: "ACT // CURTAIN",
    lockingLabel: "OVERTURE",
    prototypeWeights: {
      VICTORIA_OPERA_STAGE: 5.5,
      SPLIT_EDITORIAL_SPREAD: 2.2,
      MONUMENTAL_MASK_REVEAL: 1.0,
      KINETIC_TRACKING_RING: 0.5,
      SWISS_STAIRCASE: 0.4,
      PORTAL_THROUGH_LETTER: 0.4,
    },
  },
  {
    ...ARK_PALETTES[10]!,
    shortName: "SAMI",
    actTitle: "SAMI ICEFIELD",
    actSubtitle: "BOREAL AURORA WOODCUT",
    material: "aurora-woodcut",
    materialTexture: "caustic-etch",
    grainAlpha: 0.07,
    fontPrimaryCjk: "CJK_ELEGANT",
    fontPrimaryLatin: "LATIN_EDITORIAL",
    fontSecondary: "MONO_DATA",
    fontWeightPrimary: 400,
    fontWeightHero: 800,
    letterSpacingEm: 0.09,
    fontItalicHero: true,
    farArchitecture: "boreal-aurora",
    traceStyle: "aurora-ribbon",
    hudMode: "editorial",
    frameKind: "sami-aurora",
    cameraProfile: {
      overshootMul: 0.1,
      skewMul: 0.1,
      boilMul: 0.2,
      driftMul: 0.75,
      easeTension: 0.45,
    },
    postFxProfile: {
      scanlines: false,
      chromaticMode: "optical-soft",
      ghostAlpha: 0.15,
      vignetteColor: "#020A0C",
    },
    sealGlyph: "萨米",
    codePrefix: "SAMI",
    archivedLabel: "RUNE // CARVED",
    lockingLabel: "AURORA",
    prototypeWeights: {
      SAMI_AURORA_MONOLITH: 5.5,
      TOPOGRAPHIC_INK_STELE: 2.3,
      KINETIC_TRACKING_RING: 0.8,
      MONUMENTAL_MASK_REVEAL: 0.6,
      SPLIT_EDITORIAL_SPREAD: 0.4,
      PORTAL_THROUGH_LETTER: 0.4,
    },
  },
  {
    ...ARK_PALETTES[11]!,
    shortName: "KAZIMIERZ",
    actTitle: "GRAND KNIGHT",
    actSubtitle: "KAZIMIERZ MAJOR ARENA",
    material: "arena-neon",
    materialTexture: "film-grain",
    grainAlpha: 0.06,
    fontPrimaryCjk: "CJK_TECH",
    fontPrimaryLatin: "LATIN_TECH",
    fontSecondary: "LATIN_COND",
    fontWeightPrimary: 800,
    fontWeightHero: 900,
    letterSpacingEm: 0.02,
    fontItalicHero: true,
    farArchitecture: "arena-beams",
    traceStyle: "knight-chevron",
    hudMode: "tactical",
    frameKind: "kazimierz-arena",
    cameraProfile: {
      overshootMul: 1.0,
      skewMul: 1.0,
      boilMul: 1.0,
      driftMul: 0.9,
      easeTension: 1.0,
    },
    postFxProfile: {
      scanlines: true,
      chromaticMode: "rgb-hard",
      ghostAlpha: 0.17,
      vignetteColor: "#06040C",
    },
    sealGlyph: "卡西",
    codePrefix: "KZMR",
    archivedLabel: "BOUT // DECIDED",
    lockingLabel: "SPOTLIGHT",
    prototypeWeights: {
      KAZIMIERZ_ARENA_DECK: 5.5,
      CONSTRUCTIVIST_SLASH: 1.4,
      POLARITY_SLAM: 1.1,
      KINETIC_TRACKING_RING: 0.8,
      MSR_SYNESTHESIA_WAVE: 0.7,
      PORTAL_THROUGH_LETTER: 0.5,
    },
  },
] as const;

export function resolveArkPalette(colorScheme: number): ArkPalette {
  const index = clamp(
    Math.round(Number.isFinite(colorScheme) ? colorScheme : 0),
    0,
    ARK_PALETTES.length - 1
  );
  return ARK_PALETTES[index] ?? ARK_PALETTES[0]!;
}

export function resolveArkArtStyle(styleId: number): ArkArtStyleSpec {
  const index = clamp(
    Math.round(Number.isFinite(styleId) ? styleId : 0),
    0,
    ARK_ART_STYLES.length - 1
  );
  return ARK_ART_STYLES[index] ?? ARK_ART_STYLES[0]!;
}

/**
 * Strict polarity gate for continuous color transitions (W4):
 * Only styles sharing the exact same luminance polarity (`isLight`) may continuously morph.
 */
export function canUseContinuousColorTransition(a: ArkPalette, b: ArkPalette): boolean {
  return a.isLight === b.isLight;
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const [ar, ag, ab] = parseHexRgb(hexA);
  const [br, bg, bb] = parseHexRgb(hexB);
  return rgbToHex(lerp(ar, br, t), lerp(ag, bg, t), lerp(ab, bb, t));
}

/**
 * Continuous RGB palette interpolation strictly restricted to same-polarity pairs (`a.isLight === b.isLight`).
 * If cross-polarity palettes are ever passed, safely snaps at `t = 0.5` instead of producing muddy grey frames.
 */
export function interpolateSamePolarityPalette(
  a: ArkPalette,
  b: ArkPalette,
  t: number
): ArkPalette {
  const tc = clamp(Number.isFinite(t) ? t : 0, 0, 1);
  if (tc <= 0.001) return a;
  if (tc >= 0.999) return b;
  if (!canUseContinuousColorTransition(a, b)) {
    return tc < 0.5 ? a : b;
  }
  const target = tc < 0.5 ? a : b;
  return {
    id: target.id,
    code: target.code,
    name: target.name,
    tag: target.tag,
    isLight: a.isLight,
    bg: lerpHex(a.bg, b.bg, tc),
    surface: lerpHex(a.surface, b.surface, tc),
    ink: lerpHex(a.ink, b.ink, tc),
    muted: lerpHex(a.muted, b.muted, tc),
    accent: lerpHex(a.accent, b.accent, tc),
    accent2: lerpHex(a.accent2, b.accent2, tc),
    danger: lerpHex(a.danger, b.danger, tc),
  };
}

/** Reference virtual canvas (1920x1080), Swiss 12-column grid, base unit U = 8u. */
export const ARK_GRID = {
  refWidth: 1920,
  refHeight: 1080,
  unit: 8,
  columns: 12,
  gutter: 24, // 3U
  margin: 64, // 8U
  columnWidth: (1920 - 64 * 2 - 24 * 11) / 12, // ~127.33u
} as const;

/** 7-level typographic scale in world units (T1:T6 = 112:14 = 8:1). */
export const ARK_TYPE_SCALE = {
  T0: 224, // Architectural giant background watermark
  T1: 112, // Hero headline / portal monolith (8x T6)
  T2: 68, // Primary kinetic lyric headline
  T3: 42, // Secondary lyric / stele display
  T4: 26, // Sub-headline / translation / section title
  T5: 18, // Tactical dossier caption / callout
  T6: 14, // Micro telemetry / coordinates / barcode label
} as const;

export type ArkTypeTier = keyof typeof ARK_TYPE_SCALE;

export function buildArkFont(
  role: ArkFontRole,
  sizePx: number,
  weight: number | string = 700,
  italic = false
): string {
  const safeSize = Math.max(6, Math.round(sizePx * 10) / 10);
  const stylePrefix = italic ? "italic " : "";
  return `${stylePrefix}${weight} ${safeSize}px ${ARK_FONTS[role]}`;
}

/**
 * Font loading epoch — increments whenever `document.fonts.ready` or `loadingdone` fires,
 * allowing text measurement caches to automatically invalidate and re-layout after web fonts load.
 */
let arkFontEpoch = 0;
let arkFontListenersAttached = false;
const preloadedFontLoaders = new WeakSet<object>();
const preloadedTextCharsByLoader = new WeakMap<object, Set<string>>();

const ARK_PRELOAD_FONT_SPECS: readonly { spec: string; sample?: string }[] = [
  { spec: 'italic 400 32px "Playfair Display"' },
  { spec: '500 48px "Playfair Display"' },
  { spec: '600 48px "Playfair Display"' },
  { spec: 'italic 600 32px "Playfair Display"' },
  { spec: '700 48px "Playfair Display"' },
  { spec: 'italic 700 48px "Playfair Display"' },
  { spec: '300 48px "Cormorant Garamond"' },
  { spec: 'italic 300 48px "Cormorant Garamond"' },
  { spec: 'italic 400 32px "Cormorant Garamond"' },
  { spec: '600 48px "Cormorant Garamond"' },
  { spec: 'italic 600 32px "Cormorant Garamond"' },
  { spec: '700 48px "Cormorant Garamond"' },
  { spec: 'italic 400 32px "Bodoni Moda"' },
  { spec: '500 48px "Bodoni Moda"' },
  { spec: 'italic 600 32px "Bodoni Moda"' },
  { spec: '700 48px "Bodoni Moda"' },
  { spec: 'italic 700 48px "Bodoni Moda"' },
  { spec: '600 48px "Cinzel"' },
  { spec: '700 48px "Cinzel"' },
  { spec: '900 48px "Cinzel"' },
  { spec: '700 48px "Cinzel Decorative"' },
  { spec: '600 48px "Cormorant SC"' },
  { spec: '700 48px "Cormorant SC"' },
  { spec: '600 48px "Antonio"' },
  { spec: '700 48px "Antonio"' },
  { spec: '500 48px "Oswald"' },
  { spec: '600 48px "Oswald"' },
  { spec: '700 48px "Oswald"' },
  { spec: '600 48px "Barlow Condensed"' },
  { spec: '700 48px "Barlow Condensed"' },
  { spec: '500 48px "Space Grotesk"' },
  { spec: '700 48px "Space Grotesk"' },
  { spec: '700 48px "Syne"' },
  { spec: '800 48px "Syne"' },
  { spec: '600 48px "Rajdhani"' },
  { spec: '700 48px "Rajdhani"' },
  { spec: '600 48px "Chakra Petch"' },
  { spec: '700 48px "Chakra Petch"' },
  { spec: '600 18px "JetBrains Mono"' },
  { spec: 'italic 400 32px "Noto Serif"' },
  { spec: '600 48px "Noto Serif"' },
  { spec: 'italic 600 32px "Noto Serif"' },
  { spec: '700 48px "Noto Serif"' },
  { spec: '500 48px "Shippori Mincho"', sample: "源石泰拉罗德大炎圣城卡兹戴尔" },
  { spec: '700 48px "Shippori Mincho"', sample: "源石泰拉罗德大炎圣城卡兹戴尔" },
  { spec: '800 48px "Shippori Mincho"', sample: "源石泰拉罗德大炎圣城卡兹戴尔" },
  { spec: '300 48px "Noto Serif SC"', sample: "源石泰拉罗德大炎圣城卡兹戴尔" },
  { spec: '400 48px "Noto Serif SC"', sample: "源石泰拉罗德大炎圣城卡兹戴尔" },
  { spec: '500 48px "Noto Serif SC"', sample: "源石泰拉罗德大炎圣城卡兹戴尔" },
  { spec: '600 48px "Noto Serif SC"', sample: "源石泰拉罗德大炎圣城卡兹戴尔" },
  { spec: '700 48px "Noto Serif SC"', sample: "源石泰拉罗德大炎圣城卡兹戴尔" },
  { spec: '900 48px "Noto Serif SC"', sample: "源石泰拉罗德大炎圣城卡兹戴尔" },
  { spec: '300 48px "Noto Sans SC"', sample: "源石泰拉罗德终末地孤星卡西米尔" },
  { spec: '400 48px "Noto Sans SC"', sample: "源石泰拉罗德终末地孤星卡西米尔" },
  { spec: '500 48px "Noto Sans SC"', sample: "源石泰拉罗德终末地孤星卡西米尔" },
  { spec: '700 48px "Noto Sans SC"', sample: "源石泰拉罗德终末地孤星卡西米尔" },
  { spec: '900 48px "Noto Sans SC"', sample: "源石泰拉罗德终末地孤星卡西米尔" },
  { spec: '400 48px "ZCOOL XiaoWei"', sample: "大荒勘测山河舆图萨米阿戈尔喀兰" },
  { spec: '400 48px "ZCOOL QingKe HuangYou"', sample: "终末地工业协议矩阵骑士竞技" },
  { spec: '400 64px "Ma Shan Zheng"', sample: "大炎卷宗钤印" },
  { spec: '400 64px "Long Cang"', sample: "叙拉古维多利亚" },
];

const MAX_PRELOAD_UNIQUE_CHARS_PER_CALL = 512;

/**
 * Actively trigger browser `document.fonts.load` downloads for all Canvas 2D designer Latin & CJK fonts
 * (including CJK glyph samples so unicode-range CJK subsets are fetched), incrementing `arkFontEpoch`
 * once settled. Safe no-op in SSR or headless jsdom environments without `document.fonts.load`.
 */
export function preloadArkCanvasFonts(): void {
  if (typeof document === "undefined") return;
  const fonts = (document as unknown as { fonts?: FontFaceSet }).fonts;
  if (!fonts || typeof fonts.load !== "function") return;
  const loadFnObj = fonts.load as unknown as object;
  if (preloadedFontLoaders.has(loadFnObj)) return;
  preloadedFontLoaders.add(loadFnObj);

  try {
    const pending: Promise<unknown>[] = [];
    for (const entry of ARK_PRELOAD_FONT_SPECS) {
      const result = entry.sample ? fonts.load(entry.spec, entry.sample) : fonts.load(entry.spec);
      if (result && typeof (result as Promise<unknown>).then === "function") {
        pending.push((result as Promise<unknown>).catch(() => undefined));
      }
    }
    if (pending.length > 0) {
      void Promise.all(pending).then(() => {
        arkFontEpoch += 1;
      });
    }
  } catch {
    // Non-standard FontFaceSet in test environments; keep default epoch.
  }
}

/**
 * Per-song dynamic CJK/Latin font subset preloader:
 * Deduplicates non-whitespace characters from `text` (capped at 512 unique new chars per call),
 * memoizes already-requested characters per `document.fonts.load` reference in a `WeakMap` so
 * repeated frames/calls are zero-cost no-ops, invokes `document.fonts.load(spec, uniqueChars)`
 * across all designer CJK & Latin specs, and increments `arkFontEpoch` once settled.
 */
export function preloadArkFontsForText(text: string): void {
  if (!text || typeof document === "undefined") return;
  const fonts = (document as unknown as { fonts?: FontFaceSet }).fonts;
  if (!fonts || typeof fonts.load !== "function") return;

  const loadFnObj = fonts.load as unknown as object;
  let loadedChars = preloadedTextCharsByLoader.get(loadFnObj);
  if (!loadedChars) {
    loadedChars = new Set<string>();
    preloadedTextCharsByLoader.set(loadFnObj, loadedChars);
  }

  let uniqueChars = "";
  let added = 0;
  for (const ch of text) {
    if (/\s/u.test(ch) || loadedChars.has(ch)) continue;
    loadedChars.add(ch);
    uniqueChars += ch;
    added += 1;
    if (added >= MAX_PRELOAD_UNIQUE_CHARS_PER_CALL) break;
  }

  if (!uniqueChars) return;

  try {
    const pending: Promise<unknown>[] = [];
    for (const entry of ARK_PRELOAD_FONT_SPECS) {
      const result = fonts.load(entry.spec, uniqueChars);
      if (result && typeof (result as Promise<unknown>).then === "function") {
        pending.push((result as Promise<unknown>).catch(() => undefined));
      }
    }
    if (pending.length > 0) {
      void Promise.all(pending).then(() => {
        arkFontEpoch += 1;
      });
    }
  } catch {
    // Non-standard FontFaceSet in test environments; keep default epoch.
  }
}

export function ensureArkFontEpochWatcher(): void {
  if (arkFontListenersAttached) return;
  arkFontListenersAttached = true;
  if (typeof document === "undefined") return;
  preloadArkCanvasFonts();
  const fonts = (document as unknown as { fonts?: FontFaceSet }).fonts;
  if (!fonts) return;

  try {
    if (fonts.ready && typeof fonts.ready.then === "function") {
      fonts.ready.then(() => {
        arkFontEpoch += 1;
      });
    }
    if (typeof fonts.addEventListener === "function") {
      fonts.addEventListener("loadingdone", () => {
        arkFontEpoch += 1;
      });
    }
  } catch {
    // Non-standard FontFaceSet in test environments; keep default epoch.
  }
}

export function getArkFontEpoch(): number {
  ensureArkFontEpochWatcher();
  return arkFontEpoch;
}

/** Exposed for unit tests to verify measurement cache invalidation when web fonts finish loading. */
export function bumpArkFontEpochForTest(): number {
  arkFontEpoch += 1;
  return arkFontEpoch;
}

// ---------------------------------------------------------------------------
// Math & Deterministic Helpers
// ---------------------------------------------------------------------------

export function clamp(value: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 === edge0) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Quantize time to `fps` steps (default 12fps) for Arknights local micro-boil / decode ticks. */
export function quantizeStepTime(timeSec: number, fps = 12): number {
  if (!Number.isFinite(timeSec)) return 0;
  if (fps <= 0 || fps >= 58) return timeSec;
  const safeFps = Math.max(1, fps);
  return Math.floor(timeSec * safeFps) / safeFps;
}

export function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

export function hash2D(a: number, b: number): number {
  let h = Math.imul(Math.trunc(a) * 374761393 + Math.trunc(b) * 668265263, 1274126177);
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Color Helpers (Zero-Allocation Fast Hex Parsing)
// ---------------------------------------------------------------------------

const hexRgbCache = new Map<string, readonly [number, number, number]>();

export function parseHexRgb(hex: string): readonly [number, number, number] {
  const cached = hexRgbCache.get(hex);
  if (cached) return cached;
  const cleaned = hex.replace("#", "").trim();
  const full =
    cleaned.length === 3
      ? `${cleaned[0]}${cleaned[0]}${cleaned[1]}${cleaned[1]}${cleaned[2]}${cleaned[2]}`
      : cleaned.padEnd(6, "0").slice(0, 6);
  const num = Number.parseInt(full, 16);
  const rgb: readonly [number, number, number] = Number.isFinite(num)
    ? [(num >> 16) & 255, (num >> 8) & 255, num & 255]
    : [255, 255, 255];
  hexRgbCache.set(hex, rgb);
  return rgb;
}

export function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHexRgb(hex);
  const a = clamp(Number.isFinite(alpha) ? alpha : 1, 0, 1);
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
}

export function isCjkDominant(text: string): boolean {
  if (!text) return false;
  let cjk = 0;
  let visible = 0;
  for (const ch of text) {
    if (/\s/u.test(ch)) continue;
    visible += 1;
    if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/u.test(ch)) {
      cjk += 1;
    }
  }
  return visible > 0 && cjk / visible >= 0.35;
}

/** Arknights cipher alphabet for 12fps terminal decode stream. */
export const ARK_DECODE_ASCII = "0123456789ABCDEF//-_[]<>#*=+::DATA";
export const ARK_DECODE_CJK = "源石泰拉罗德神经终端协议解析封锁信号坐标";

export function decodeArkStreamText(
  graphemes: readonly string[],
  progress: number,
  seed: number,
  stepIndex: number
): string {
  const total = graphemes.length;
  if (total === 0) return "";
  const clamped = clamp(progress, 0, 1);
  if (clamped >= 0.999) return graphemes.join("");
  if (clamped <= 0.001) return "";

  const lockedCount = Math.floor(clamped * total);
  const frontierWidth = Math.max(1, Math.min(4, Math.ceil(total * 0.22)));
  const visibleCount = Math.min(total, lockedCount + frontierWidth);

  let out = "";
  for (let i = 0; i < visibleCount; i += 1) {
    const g = graphemes[i] ?? "";
    if (i < lockedCount || /^\s+$/u.test(g)) {
      out += g;
    } else {
      const h = hash2D(seed + i * 31, stepIndex + i * 7);
      const isWide = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/u.test(g);
      if (isWide) {
        out += ARK_DECODE_CJK[Math.floor(h * ARK_DECODE_CJK.length) % ARK_DECODE_CJK.length]!;
      } else {
        out += ARK_DECODE_ASCII[Math.floor(h * ARK_DECODE_ASCII.length) % ARK_DECODE_ASCII.length]!;
      }
    }
  }
  return out;
}

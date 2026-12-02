<div align="center">

<img src="./docs/assets/readme/canto-logo.svg" width="96" height="96" alt="Canto Logo" />

# Canto

**Where sound becomes light.**

_A high-performance web & desktop audio workstation built with Next.js 16, React 19, Web Audio API, and Three.js._

**English** · [简体中文](README_zh.md)

[![Next.js](https://img.shields.io/badge/Next.js-16.2-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4_Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-0.183-black?style=flat-square&logo=three.js)](https://threejs.org/)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-12.38-black?style=flat-square&logo=framer)](https://www.framer.com/motion/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4_OKLCH-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Zustand](https://img.shields.io/badge/Zustand-5.0-E67E22?style=flat-square)](https://github.com/pmndrs/zustand)
[![Electron](https://img.shields.io/badge/Electron-41.1-47848F?style=flat-square&logo=electron&logoColor=white)](https://www.electronjs.org/)
[![License](https://img.shields.io/badge/License-MIT-2EA44F?style=flat-square)](LICENSE)

[Showcase](#showcase) · [Core Capabilities](#core-capabilities) · [Architecture](#system-architecture) · [Quick Start](#quick-start) · [Shortcuts](#keyboard-shortcuts)

</div>

---

Canto pairs a singleton Web Audio DSP pipeline directly with real-time WebGL/Canvas shaders, a 3D spatial vinyl shelf, and a progressive Dynamic Island UI — transforming every track into an acoustically driven visual instrument rather than static chrome.

<p align="center">
  <img src="./docs/assets/readme/hero-home.png" width="100%" alt="Canto Home View Panorama" />
  <br />
  <sub><b>Home Panorama</b> — Liquid-glass navigation pill, live Dynamic Island capsule, vinyl center stage, and real-time AI acoustic insight.</sub>
</p>

---

## Showcase

<table width="100%">
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="./docs/assets/readme/player-stage.png" width="100%" alt="Immersive Player Stage" />
      <br />
      <sub><b>Immersive Player Stage</b><br />Hi-Res Lossless FLAC 24-bit/96kHz playback, synchronized glowing lyrics, and tactile glass transport dock.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="./docs/assets/readme/visualizer-theater.png" width="100%" alt="Audio Visualizer Theater" />
      <br />
      <sub><b>Audio-Reactive Visualizer Theater</b><br />14+ live 2048-sample FFT engines at 60 FPS — zero prerendered video, driven strictly by acoustic energy.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="./docs/assets/readme/spatial-shelf-3d.png" width="100%" alt="Mineradio 3D Spatial Shelf" />
      <br />
      <sub><b>Mineradio 3D Spatial Shelf</b><br />Stage &amp; 55° Side perspective modes with rounded liquid-glass rims and seamless wheel navigation.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="./docs/assets/readme/dsp-emotion-panel.png" width="100%" alt="DSP PRO & 2D Emotion Matrix" />
      <br />
      <sub><b>DSP PRO &amp; 2D Emotion Matrix</b><br />Biquad beat analyzer, live oscilloscope, 4/4 metronome, and Valence × Energy mood mapping.</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="./docs/assets/readme/splash-astrolabe.png" width="76%" alt="Canto Sacred-Folio Astrolabe Splash" />
  <br />
  <sub><b>Sacred-Folio Astrolabe Splash</b> — Geometric precision-drafted launch choreography unveiling the Canto astrolabe emblem.</sub>
</p>

---

## Core Capabilities

### 1. Audio Pipeline & DSP Engine

- **Singleton `AudioContext` + Watchdog**: Zero-allocation global audio graph with built-in `AudioContextWatchdog` that automatically recovers from OS sleep or audio output device switches in 0ms.
- **30-Band Graphic Equalizer**: 20 Hz to 20 kHz across 30 Biquad filter nodes with ±12 dB gain per band and studio presets (Flat, Vocal, Bass Boost, Rock, Classical, Jazz).
- **17-Node Creative DSP Chain**: Master convolution Reverb, Tape/Vinyl saturation, Stereo Widener, Chorus, Flanger, Phaser, Tremolo, Auto-Pan, MegaBass, Dynamic Exciter, Compressor, 3D Spatializer, and 8D Circular Surround, paired with an interactive **2D XY Spatial Pad**.
- **Gapless Crossfade & AB Loop**: Configurable 0–15s logarithmic crossfade mixer and millisecond-accurate AB loop markers for music study.
- **Native Hi-Res & DSD Decoding**: Client-side parsing for DSF/DFF (DSD64/128/256), 24-bit/96kHz+ FLAC, APE, WAV, OGG, and M4A.

### 2. Audio-Reactive Visual Suite (`14+` Live Engines)

Every visualizer computes directly from live 2048-sample FFT frequency and transient data at 60 FPS:

<details>
<summary><b>Explore all 14+ real-time WebGL &amp; Canvas 2D visualizers</b></summary>

| Engine                     | Visual & Acoustic Mechanism                                                                                                               |
| :------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------- |
| **Anime Handwritten MV**   | AE-style 3D camera dolly, multiplane depth-of-field, warm light sweeps, film grain, ink splatter, and lyric-synchronized breath phrasing. |
| **Cinematic Lyric Drift**  | Volumetric glowing typography floating through depth planes with subtle subsurface scattering.                                            |
| **Oriental Landscape**     | Multi-layered mountain silhouettes modulated dynamically by low-frequency energy and mid-band mist.                                       |
| **Cinematic Oriental Ink** | Generative watercolor and ink dispersion driven by percussive transient attacks.                                                          |
| **Silk Aurora**            | Navier-Stokes fluid velocity field displaced by multi-band acoustic pulses.                                                               |
| **Spatial Mesh 3D**        | WebGL 3D topology mesh with normal vector harmonic displacement and Fresnel sheen.                                                        |
| **Cyberpunk Particles**    | 3,000+ charged particles interacting with electrostatic spring physics.                                                                   |
| **Organic Fluid**          | Liquid mercury sphere physics with real-time acoustic surface deformation and specular reflections.                                       |
| **Aurora Wave**            | Multi-layer Gaussian wave interference bands simulating atmospheric aurorae.                                                              |
| **Spectrum Ring**          | Circular radar beam dispersion mapping frequency bins onto radial polar coordinates.                                                      |
| **Nebula Field**           | 3D warp-drive starfield with velocity and FOV scaling driven by bass transients.                                                          |
| **Vinyl Groove**           | Macro 3D vinyl record simulation with groove reflections and tonearm tracking.                                                            |
| **Cyber Matrix**           | Digital code rain triggered and accelerated by high-frequency transients.                                                                 |
| **Prism Pulse**            | Optical prism refraction splitting light beams into chromatic dispersion pulses.                                                          |

</details>

### 3. Mineradio 3D Spatial Shelf & Progressive Dynamic Island

- **Dual 3D Shelf Modes**: Switch between **Stage Mode** (circular amphitheater focus) and **Side Mode** (55° perspective cascade) with liquid-glass rims, seamless `onWheel` horizontal scrolling, and an instant **Tracklist Billboard**.
- **4-Level Progressive Disclosure Player**:
  `Minimal Equalizer Pill` → `Island Controls Capsule (396–440px)` → `Floating Halo Card` → `Fullscreen Stage` — engineered with calibrated safe-zone geometry and spring-physics dragging.

### 4. Touchless Air Gesture Control (`MediaPipe`)

- **On-Device 21-Landmark 3D Tracking**: Powered by `@mediapipe/tasks-vision` via local WebAssembly/WebGL.
- **Zero-Cloud Privacy**: Video frames are processed in memory and discarded immediately — no images or biometric data ever leave your machine.
- **Air Gestures**: Swipe Left/Right (Prev/Next), Closed Fist (Mute & Pause), Open Palm (Resume), Vertical Pinch/Drag (Volume & Scrub).

### 5. 2D Emotion Matrix & AI Liner Notes

- **Valence × Energy Mapping**: Plot tracks across mood (`Melancholic ↔ Euphoric`) and intensity (`Serene ↔ Energetic`).
- **Box-Selection Playlists**: Drag-select any quadrant region to generate an adaptive mood queue on the fly.
- **AI Liner Notes & Auditory Gene**: Track-by-track contextual commentary and long-term listening profile analytics.

### 6. Multi-Source Hub, Local Library & Lyric Workshop

- **Unified Sources & Fallback**: Multi-platform search aggregation with automatic fallback routing and stream decryption.
- **Web Worker Local Import & `VibeMusicDB`**: High-throughput background ID3/Vorbis/FLAC tag & cover extraction backed by IndexedDB offline storage, declarative smart playlists, and library health diagnostics.
- **Trilingual Lyrics & Poster Workshop**: Millisecond-synced Original + Translation + Transliteration (Pinyin/Romaji) LRC parser with syllable-level karaoke and 2x/3x high-resolution social poster export.

---

## System Architecture

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                         Presentation Layer (React 19)                      │
│  ┌───────────────┐  ┌──────────────────┐  ┌─────────────────────────────┐  │
│  │ Primary Views │  │ Feature Panels   │  │ Visualizers (V7 Engine)     │  │
│  │ (Home/Player/ │  │ (Queue/Search/   │  │ 14+ Canvas/WebGL Effects    │  │
│  │  Emotion3D)   │  │  Settings/EQ...) │  │ + Handwritten MV + Folia    │  │
│  └───────┬───────┘  └────────┬─────────┘  └──────────────┬──────────────┘  │
│          └───────────────────┼───────────────────────────┘                 │
├──────────────────────────────┴─────────────────────────────────────────────┤
│                     Apple Glass Component Design System                    │
│     GlassPanel | GlassDrawer | GlassModal | GlassCard | GlassSlider        │
│     LiquidGlassFilter | VirtualList | PanelErrorBoundary | LazyPanel       │
├────────────────────────────────────────────────────────────────────────────┤
│                       State Layer (Zustand 62 Stores)                      │
│  • Playback: playerStore, audioStore, queueStore, playbackRuntimeStore     │
│  • Audio/DSP: eqStore, audioEffectsStore, crossfadeStore, dsdProcessing    │
│  • AI/Emotion: emotionStore, aiStore, useAIAgentStore, linerNotesStore     │
│  • Library/Data: libraryManagerStore, playlistStore, backupRestoreStore    │
│  • UI/Shell: uiStore, visualSettingsStore, gestureSettingsStore            │
├────────────────────────────────────────────────────────────────────────────┤
│                       Logic, Services & Worker Layer                       │
│  ┌───────────────────┐  ┌───────────────────┐  ┌────────────────────────┐  │
│  │ Custom Hooks      │  │ Domain Services   │  │ Dedicated Web Workers  │  │
│  │ • useAudioPlayer  │  │ • MultiResolver   │  │ • conversion.worker.ts │  │
│  │ • useLyric        │  │ • BeatMapAnalyzer │  │ • dsd.worker.ts        │  │
│  │ • useGesture      │  │ • WorkerPool      │  │ • waveform.worker.ts   │  │
│  └───────────────────┘  └───────────────────┘  └────────────────────────┘  │
├────────────────────────────────────────────────────────────────────────────┤
│                       Core Audio Engine (Singleton)                        │
│   HTML5 Audio / Decoded Buffer → AudioContext Singleton                    │
│   → 30-Band EQ → 17 Effects Manager → Crossfade Mixer → Master Gain        │
│   → AnalyserNode (2048-sample Fast Fourier Transform) → Destination        │
├────────────────────────────────────────────────────────────────────────────┤
│                       Infrastructure & Cross-Platform                      │
│   Next.js 16 (App Router) │ Electron 41 │ IndexedDB (VibeMusicDB)          │
│   LocalStorage │ Web Audio API │ WebRTC (MediaPipe) │ FastAPI Python Backend│
└────────────────────────────────────────────────────────────────────────────┘
```

---

## Quick Start

### Prerequisites

- **Node.js**: `>= 20.11.0` (Node 20 LTS or Node 22/24 recommended)
- **npm**: `>= 10.0.0`
- **Python** _(Optional)_: `>= 3.10` (only required for the local FastAPI + ModelScope acoustic extraction backend)

### Installation & Local Run

```bash
# 1. Clone the repository
git clone https://github.com/NanQiaoMi/music_source_code.git
cd music_source_code

# 2. Install dependencies
npm install --legacy-peer-deps

# 3. (Optional) Configure AI provider keys for AI Liner Notes
cp .env.example .env.local

# 4. Start the Web UI on http://localhost:3025
npm run dev
```

To launch both the Next.js frontend (`:3025`) and the local Python FastAPI backend (`:8000`) together:

```bash
npm run dev:full
```

### Desktop Packaging (Electron)

```powershell
# Windows (PowerShell) — builds portable EXE and NSIS installer into dist-electron/
./scripts/build-desktop-win.ps1 -Clean
```

```bash
# Cross-platform npm packaging scripts
npm run build:electron:win
npm run build:electron:mac
npm run build:electron:linux
```

---

## Keyboard Shortcuts

| Key                                         | Action                                        |
| :------------------------------------------ | :-------------------------------------------- |
| <kbd>Space</kbd>                            | Play / Pause                                  |
| <kbd>→</kbd> / <kbd>←</kbd>                 | Seek forward 5s / Seek backward 5s            |
| <kbd>↑</kbd> / <kbd>↓</kbd>                 | Volume +5% / Volume -5%                       |
| <kbd>Shift</kbd> + <kbd>→</kbd>             | Next track                                    |
| <kbd>Shift</kbd> + <kbd>←</kbd>             | Previous track                                |
| <kbd>M</kbd>                                | Toggle 3D Shelf Mode (Stage ↔ Side)           |
| <kbd>Q</kbd> or <kbd>⌘</kbd> + <kbd>L</kbd> | Toggle 3D Spatial Shelf Drawer                |
| <kbd>F</kbd>                                | Toggle Fullscreen Player                      |
| <kbd>V</kbd>                                | Enter / Exit Visualizer Theater               |
| <kbd>E</kbd>                                | Open 2D Emotion Matrix                        |
| <kbd>L</kbd>                                | Toggle Lyrics Floating Panel                  |
| <kbd>S</kbd>                                | Open Search Modal                             |
| <kbd>Esc</kbd>                              | Close active drawer, modal, or return to Home |

---

## Code Quality & Verification

Every pull request is gated in CI across TypeScript strict typechecking, zero-warning ESLint, architectural layer checks, Vitest unit/coverage suites, and production bundle verification:

```bash
# TypeScript strict check
npx tsc --noEmit --incremental false

# Zero-warning source lint & architecture layering gate
npm run lint
npm run verify:layers

# Run Vitest unit suite
npm run test -- --run

# Production build
npm run build
```

---

## Contributing & License

1. Fork the repository and create a branch from `master` (`git checkout -b feat/your-feature`).
2. Keep `eslint` at zero warnings and ensure `npm run test -- --run` passes.
3. Use Conventional Commits (`feat(...)`, `fix(...)`, `docs(...)`) and open a Pull Request.

Licensed under the [MIT License](LICENSE).

<div align="center">

**Canto**  
_Where sound becomes light · Crafted by 大咪小咪组_

</div>

# Design System: Canto

## Core Aesthetic: Premium Glassmorphism

The design language is centered around transparency, depth, and material honesty. It uses high-saturation accents against deep, neutral backgrounds.

## Brand Identity & Wordmark Rules

- **Primary Name**: `Canto` (unified English wordmark across Chinese and English interfaces; avoid literal Chinese transliteration).
- **Art Direction**: Warm Humanist Sacred Minimalism (flat precision 2D vector craft, tactile matte warmth, zero 3D metal bevels or neon glow spam).
- **Emblem (`Astrolabe Sanctum` / G2-A 穹顶星盘)**: High-contrast sculpted calligraphic `C` crescent (pure circular inner arc) radiating 9 soaring cathedral light spears, framed by tapered needle-tip dual celestial astrolabe orbit arcs and twin sculpted concave four-pointed star-nodes (`✦`).
  - **App Icon & Favicon (`public/logo.svg`, `public/app-icon.ico`)**: Rounded-square (`rx=22%`) Sacred Terracotta tile (`#D97757`) with Alabaster (`#FAF9F5`) tapered-orbit & concave four-pointed star emblem.
  - **In-App Toolbar Mark (`src/components/layout/Logo.tsx`)**: Transparent background with Sacred Terracotta (`#D97757`) tapered-orbit & concave four-pointed star emblem, preserving subtle hover/tap spring scale (`1.05` / `0.95`).
  - **Splash Boot Ritual (`src/components/layout/CantoSplashScreen.tsx`)**: Full-screen unhurried four-act precision geometric deconstruction (~4.65s on every page refresh) on Alabaster Parchment (`#F5F1E8`) inside a single shared-coordinate SVG stage — drafting concentric compass circles (`R16.8 / R27.2 (φ) / R33.0`), 9 radial spear axes, eastern vocal aperture (`±42° / ±54°`), and real west-spear quadratic Bezier handles before condensing in-place into the pure Sacred Terracotta (`#D97757`) emblem featuring tapered needle-tip astrolabe orbits and sculpted concave four-pointed star-nodes alongside the classical serif wordmark (respects `prefers-reduced-motion`, skippable via click or `Escape`, automatically bypassed on `?desktop-lyrics=true`).
- **Wordmark Typography**: Editorial humanist serif (`Cormorant Garamond` / `Cinzel` / `Georgia`), refined sentence case `Canto` (or wide-tracked `C A N T O` for ceremonial headers).
- **Sub-caption**: `Audio Sanctuary` or `Where sound becomes light.`

### Brand Palette Tokens

- **Sacred Terracotta (Brand Primary)**: `#D97757`
- **Alabaster Parchment (Brand Light)**: `#FAF9F5` / `#F5F2EB`
- **Warm Obsidian (Brand Dark)**: `#141413`

## Color Strategy: Full Palette

Canto utilizes a sophisticated range of semantic colors for its audio visualizations, ensuring high contrast and clarity.

### Color Tokens (OKLCH)

- **Background (Primary)**: `oklch(0% 0.005 240)` - Deep Carbon
- **Background (Secondary)**: `oklch(15% 0.01 240)` - Elevated Surface
- **Text (Primary)**: `oklch(100% 0.005 240)` - Pure Signal
- **Accent (Purple)**: `oklch(60% 0.25 300)` - Aurora Primary
- **Accent (Pink)**: `oklch(65% 0.25 0)` - Neon Pulse
- **Accent (Cyan)**: `oklch(75% 0.2 200)` - Cyber Trace

## Typography

- **Primary Interface**: San Francisco (SF Pro Display / Text)
- **Data Visualization**: JetBrains Mono (for HUDs, coordinates, and technical data)
- **Hierarchy**:
  - H1: `2.5rem`, Bold, Tight tracking
  - Body: `0.875rem`, Regular, 1.5 line height
  - Data: `0.625rem`, Bold, Monospaced

## Motion

- **Inertia**: Camera movements should have high inertia (smooth ease-in-out-expo).
- **Pulse**: Visualizations should pulse with exponential decay.
- **Glitch**: Sharp, rapid offsets (≤50ms) for high-energy peaks.

## Components

- **Glass Card**: `backdrop-blur(20px) saturate(180%)`, thin border `rgba(255,255,255,0.1)`.
- **HUD Brackets**: Precision 0.5pt lines for technical framing.
- **Neural Tendrils**: Smooth Bezier paths with traveling data packets.

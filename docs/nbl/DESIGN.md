# Design System: mimimusic

## Core Aesthetic: Premium Glassmorphism

The design language is centered around transparency, depth, and material honesty. It uses high-saturation accents against deep, neutral backgrounds.

## Color Strategy: Full Palette

Vibe utilizes a sophisticated range of semantic colors for its audio visualizations, ensuring high contrast and clarity.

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

## Brand: Canto Emblem & Splash

- **徽标唯一来源**：`src/components/layout/cantoEmblemPaths.ts`（原始路径）+ `cantoEmblemGeometry.ts`（派生几何）。`Logo.tsx`、`public/logo.svg`、`public/app-icon.ico`（`scripts/make-icon.py`）与开屏终态都画同一组路径；`splash/CantoSplashScreen.test.tsx` 的 parity 用例会在三者漂移时失败。
- **开屏风格**：构成主义 / 结构主义版式。纸 `#F5F1E8`、墨 `#191715`、赤陶 `#D97757` 三色；12 栏网格（6vw 页边），徽标原点落在第 4 栏线、字标左对齐第 6 栏线；唯一斜线角度取月牙开口半角 -42°；几何无衬线全大写字标 CANTO。
- **时间轴**：112 BPM，半拍 ≈ 268ms，所有 cue 起点落在 1/8 拍格上，完整版 12 个半拍（≈3.2s）。五幕：AXIS（网格、基准轴）→ FORM（斜杠切入、基本形滑入落位）→ CUT（圆 − 内孔 = 月牙，光矛伸出，轨道描出）→ LOCK（方块拧成四角星，网格退为盲印，斜杠变下划线）→ TYPE（字标逐字升起、说明擦出）。改节奏只改 `splash/splashTimeline.ts`。
- **退场**：月牙成形后沿横向基准线上下裂开（700ms）；更早跳过或 reduced-motion 时整体淡出（320ms）。点击或任意键跳过。
- **播放策略**：`<head>` 引导脚本在首帧前决定 `html[data-canto-splash]`：首次完整版；同一会话刷新播短版（从 LOCK 开始，约 1.4s）；桌面歌词窗口与 `/data-manager` 不播。
- **动效约束**：只动 transform / opacity（轨道描线与说明擦出例外，元素很小）；需要两段动画的元素一律拆嵌套层；所有元素的基础样式就是终态构图，关键帧只写 from。

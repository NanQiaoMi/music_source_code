<div align="center">

<img src="./docs/assets/readme/canto-logo.svg" width="96" height="96" alt="Canto Logo" />

# Canto

**声化为光（Where sound becomes light.）**

_基于 Next.js 16、React 19、Web Audio API 与 Three.js 构建的高性能 Web 与桌面端音乐视听工作台。_

[English](README.md) · **简体中文**

[![Next.js](https://img.shields.io/badge/Next.js-16.2-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4_Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-0.183-black?style=flat-square&logo=three.js)](https://threejs.org/)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-12.38-black?style=flat-square&logo=framer)](https://www.framer.com/motion/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4_OKLCH-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Zustand](https://img.shields.io/badge/Zustand-5.0-E67E22?style=flat-square)](https://github.com/pmndrs/zustand)
[![Electron](https://img.shields.io/badge/Electron-41.1-47848F?style=flat-square&logo=electron&logoColor=white)](https://www.electronjs.org/)
[![License](https://img.shields.io/badge/License-MIT-2EA44F?style=flat-square)](LICENSE)

[界面演示](#界面演示) · [核心能力](#核心能力) · [系统架构](#系统架构) · [快速启动](#快速启动) · [快捷键](#常用快捷键)

</div>

---

Canto 将单例 Web Audio DSP 音频管线直接接入实时 WebGL / Canvas 着色器、3D 空间唱片架与四级渐进式灵动岛交互界面，让每一首曲目都化作真实声学驱动的视听舞台，而非千篇一律的静态播放器外壳。

<p align="center">
  <img src="./docs/assets/readme/hero-home.png" width="100%" alt="Canto 主界面全景" />
  <br />
  <sub><b>主界面全景</b> — 液态玻璃顶部导航胶囊、实时灵动岛微控条、居中黑胶主舞台与 AI 情感洞察。</sub>
</p>

---

## 界面演示

<table width="100%">
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="./docs/assets/readme/player-stage.png" width="100%" alt="沉浸式全屏播放器舞台" />
      <br />
      <sub><b>沉浸式播放器舞台</b><br />Hi-Res Lossless FLAC 24-bit/96kHz 无损标识、流光逐行同步歌词与极简玻璃播控坞。</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="./docs/assets/readme/visualizer-theater.png" width="100%" alt="声学可视化视听剧场" />
      <br />
      <sub><b>声学可视化剧场</b><br />14+ 套基于 2048 点实时 FFT（60 FPS）硬运算的 WebGL / Canvas 引擎，零预渲染假视频。</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="./docs/assets/readme/spatial-shelf-3d.png" width="100%" alt="Mineradio 3D 空间唱片架" />
      <br />
      <sub><b>Mineradio 3D 空间唱片架</b><br />支持舞台展开（Stage）与 55° 侧栏透视双模态、圆角液态玻璃内发光边缘与无痕滚轮横滑。</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="./docs/assets/readme/dsp-emotion-panel.png" width="100%" alt="DSP PRO 节拍分析与 2D 情感矩阵" />
      <br />
      <sub><b>DSP PRO 与 2D 情感矩阵</b><br />Biquad 双二阶节拍分析仪、实时数字示波器、4/4 节拍器与愉悦度 × 能量值二维情绪象限。</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="./docs/assets/readme/splash-astrolabe.png" width="76%" alt="Canto 几何星盘手稿开屏动画" />
  <br />
  <sub><b>几何星盘手稿开屏序列</b> — 单一坐标系精密绘制的星盘徽标与 Canto 字标渐进式点亮演绎。</sub>
</p>

---

## 核心能力

### 1. 发烧级音频管线与 DSP 引擎

- **单例 `AudioContext` 与看门狗自愈**：全局维持单一零分配音频图谱，内置 `AudioContextWatchdog`，当系统休眠唤醒或外接声卡切换导致上下文挂起时，0ms 自动静默恢复播放。
- **30 段高精度图示均衡器**：覆盖 20 Hz ～ 20 kHz，30 个独立 Biquad 滤波器节点，每段支持 ±12 dB 连续调节，内置平坦、人声、重低音、摇滚、古典、爵士等专业预设。
- **17 节点创意 DSP 音效链**：母带卷积混响、黑胶/磁带饱和失真、立体声拓宽、合唱、法兰、移相、颤音、自动声相、超重低音、动态激励器、压限器、3D 空间化与 8D 环绕，并配 **2D XY 空间触控垫**实时调控声场宽度与混响比例。
- **无缝交叉混音与 AB 循环**：0～15 秒对数音量曲线交叉淡入淡出切歌；毫秒级 AB 点标记与片段循环。
- **DSD 与高解析本地解码**：纯前端解析 DSF/DFF（DSD64/128/256）、24-bit/96kHz+ FLAC、APE、WAV、OGG 与 M4A。

### 2. 真实声学驱动的可视化套件（14+ 引擎）

全部可视化效果均基于底层 2048 采样点实时 FFT 频谱与瞬态冲击数据驱动，60 FPS 流畅渲染：

<details>
<summary><b>展开查看全部 14+ 款实时 WebGL / Canvas 2D 可视化引擎</b></summary>

| 引擎名称                               | 核心技术与视觉逻辑                                                                      |
| :------------------------------------- | :-------------------------------------------------------------------------------------- |
| **动漫手书 MV (Anime Handwritten MV)** | AE 风格 3D 连续推镜与多平面景深分层，暖光掠影、胶片颗粒、水墨溅射粒子与逐字呼吸感歌词。 |
| **温光浮字 (Cinematic Lyric Drift)**   | 电影级流光字体穿越景深平面，带微弱次表面散射与镜头呼吸。                                |
| **青绿千里 (Oriental Landscape)**      | 多重山脊线随低频起伏沉降，云雾在山谷间随中频流动飘逸。                                  |
| **千里江山 (Cinematic Oriental Ink)**  | 宣纸水墨渗化质感，重低音落笔泼墨，高音提笔游丝。                                        |
| **流金丝绸 (Silk Aurora)**             | 纳维-斯托克斯流体物理速度场模拟，金色丝绸受声波冲击波拂动。                             |
| **流光幻境 (Spatial Mesh 3D)**         | WebGL 三维拓扑网格动态形变，法线随泛音颤动产生实时菲涅尔高光。                          |
| **神经之网 (Cyberpunk Particles)**     | 3,000+ 带电粒子在力场突触节点间产生动态静电震颤。                                       |
| **生命流体 (Organic Fluid)**           | 水银液态金属球物理表面张力解算，随节奏产生有机形变与镜面反射。                          |
| **极光幻影 (Aurora Wave)**             | 多层高斯流光波纹交织起伏，模拟极光等离子体波动与径向光束。                              |
| **频谱奇点 (Spectrum Ring)**           | 环形引力场奇点，圆周多频段雷达波束在极坐标系中发散激荡。                                |
| **星海漫游 (Nebula Field)**            | 3D 星际跃迁穿越视效，飞行速度与视角随重低音瞬态动态拉伸。                               |
| **量子空间 (Vinyl Groove)**            | 3D 旋转黑胶唱盘与微距音轨沟槽微观模拟，光轨在唱针间流淌。                               |
| **赛博矩阵 (Cyber Matrix)**            | 赛博数码雨代码流，受高频瞬态冲击触发字符雨爆冲。                                        |
| **棱镜脉冲 (Prism Pulse)**             | 多棱镜光学折射几何分形，白光束穿透晶体产生光谱色散脉冲。                                |

</details>

### 3. Mineradio 3D 空间唱片架与灵动岛多形态交互

- **双模态 3D 唱片架**：支持 **舞台展开（Stage）** 与 **55° 侧栏透视（Side）** 一键切换，彻底去除生硬直角线框，采用圆角液态玻璃双层内发光边缘、鼠标滚轮无痕横向平移，并可随时拉起 **Tracklist 曲目详情看板**。
- **四级渐进式灵动岛**：
  `极简跳频微胶囊` → `舒展控制胶囊（396–440px）` → `悬浮氛围大卡片` → `沉浸式全屏舞台` — 具备严格校准的圆角安全边距与物理惯性拖拽吸附。

### 4. 纯本地隔空手势控制（MediaPipe）

- **21 关节点三维手势追踪**：基于 `@mediapipe/tasks-vision` 在本地 WebAssembly / WebGL 管线中实时推理。
- **零上云隐私保护**：摄像头画面仅在本地内存中逐帧解析并即刻销毁，绝不上传、保存任何图像或生物特征数据。
- **直觉体感指令**：左右轻挥（上/下一首）、握拳（静音并暂停）、张开手掌（恢复播放）、空中垂直捏合滑动（连续调节音量与进度）。

### 5. 2D 情感矩阵与 AI 随身乐评

- **愉悦度 × 能量值坐标空间**：将曲库精准映射至二维情绪象限（悲伤 ↔ 欢快 / 轻柔 ↔ 激烈）。
- **矩形框选即听**：在坐标系中随手框选任意心境区域，秒级生成契合当下状态的歌单队列。
- **AI 随身乐评与听觉基因**：自动生成结合歌词与调性的乐评故事，并持续沉淀个人听觉偏好基因图谱。

### 6. 多源聚合网络、本地高保真曲库与歌词工坊

- **多平台聚合调度**：统一检索与播控入口，内置主备源智能降级重试与流式解密。
- **Web Worker 高吞吐导入与 `VibeMusicDB`**：后台异步解析 ID3/Vorbis/FLAC 元数据与高清内嵌封面，IndexedDB 持久化离线缓存，支持声明式规则智能歌单与曲库健康度诊断。
- **三语同步歌词与社交海报工坊**：毫秒级合并 原文 + 中文翻译 + 罗马音/拼音，支持逐字卡拉 OK 渐变流动与 2x/3x 高清音乐海报一键导出。

---

## 系统架构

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
│   LocalStorage │ Web Audio API │ WebRTC (MediaPipe) │ FastAPI Python 后端  │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 快速启动

### 环境要求

- **Node.js**：`>= 20.11.0`（推荐 Node 20 LTS 或 Node 22/24）
- **npm**：`>= 10.0.0`
- **Python（可选）**：`>= 3.10`（仅本地运行 FastAPI + ModelScope 声学特征后端时需要）

### 本地安装与运行

```bash
# 1. 克隆仓库
git clone https://github.com/NanQiaoMi/music_source_code.git
cd music_source_code

# 2. 安装依赖
npm install --legacy-peer-deps

# 3. （可选）配置 AI 乐评所需的模型环境变量
cp .env.example .env.local

# 4. 启动 Web 开发服务器（默认监听 http://localhost:3025）
npm run dev
```

如需同时启动 Web 前端（`:3025`）与本地 Python FastAPI 后端（`:8000`）：

```bash
npm run dev:full
```

### 桌面端打包（Electron）

```powershell
# Windows (PowerShell) — 生成便携版 EXE 与 NSIS 安装包至 dist-electron/
./scripts/build-desktop-win.ps1 -Clean
```

```bash
# 跨平台标准打包命令
npm run build:electron:win
npm run build:electron:mac
npm run build:electron:linux
```

---

## 常用快捷键

| 快捷键                                      | 功能描述                                     |
| :------------------------------------------ | :------------------------------------------- |
| <kbd>Space</kbd>                            | 播放 / 暂停                                  |
| <kbd>→</kbd> / <kbd>←</kbd>                 | 快进 5 秒 / 快退 5 秒                        |
| <kbd>↑</kbd> / <kbd>↓</kbd>                 | 音量增加 5% / 音量减小 5%                    |
| <kbd>Shift</kbd> + <kbd>→</kbd>             | 下一首                                       |
| <kbd>Shift</kbd> + <kbd>←</kbd>             | 上一首                                       |
| <kbd>M</kbd>                                | 切换 3D 空间唱片架模式 (舞台展开 ↔ 侧栏透视) |
| <kbd>Q</kbd> 或 <kbd>⌘</kbd> + <kbd>L</kbd> | 呼出 / 隐藏 3D 空间唱片架抽屉                |
| <kbd>F</kbd>                                | 切换全屏播放器视图                           |
| <kbd>V</kbd>                                | 进入 / 退出可视化视听剧场                    |
| <kbd>E</kbd>                                | 打开 2D 情感矩阵                             |
| <kbd>L</kbd>                                | 切换歌词悬浮面板                             |
| <kbd>S</kbd>                                | 呼出全局搜索窗口                             |
| <kbd>Esc</kbd>                              | 关闭当前弹窗、抽屉或退回主视图               |

---

## 代码质量与验证

所有 PR 均在 CI 中严格通过 TypeScript 严格模式检查、零警告 ESLint、架构分层校验、Vitest 单元测试/覆盖率门禁及生产构建验证：

```bash
# TypeScript 严格类型检查
npx tsc --noEmit --incremental false

# 源码零警告 Lint 与架构分层门禁
npm run lint
npm run verify:layers

# 运行 Vitest 单元测试
npm run test -- --run

# 生产构建
npm run build
```

---

## 参与贡献与开源协议

1. Fork 本仓库并基于 `master` 新建特性分支（`git checkout -b feat/your-feature`）。
2. 保持源码 ESLint 零警告，并确保 `npm run test -- --run` 全部通过。
3. 使用 Conventional Commits 规范提交（`feat(...)`、`fix(...)`、`docs(...)`）并发起 Pull Request。

本项目基于 [MIT 协议](LICENSE) 开源。

<div align="center">

**Canto**  
_声化为光 · Crafted by 大咪小咪组_

</div>

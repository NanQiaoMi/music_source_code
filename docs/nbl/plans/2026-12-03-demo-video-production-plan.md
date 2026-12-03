# Canto (MIMI Music Player) 全功能实机演示视频制作计划

> 创建日期：2026-12-03  
> 目标成片：`output/demo-video/Canto-Full-Demo-2048x1280-60fps.mp4`  
> 规格：自适应当前电脑屏幕逻辑分辨率与比例（实测本机 `2048×1280` · 16:10）· 60fps · H.264 (`yuv420p`) · AAC 48kHz 立体声 · 约 5 分 25 秒 · 纯实机音乐 + 精致中文字幕与章节卡

---

## 一、定位与覆盖目标

1. **视频定位**：旗舰发布会 + 全功能巡礼（4~6 分钟），适配 GitHub README、B站、作品集演示。
2. **录制路线**：半自动工业化流水线（Python Playwright + 系统 Chrome GPU 硬件渲染 + CDP 高帧率捕获 + FFmpeg 8.1.1 后期合成与混音）。
3. **100% 覆盖清单**：
   - **5 大主表面**：
     1. 首页全景 `HomeView`（Apple 极简时钟、黑胶 3D Cover Flow、液态流体背景、液态玻璃导航岛 `AppleUnifiedNavIsland`）
     2. 沉浸式 3D 播放舞台 `PlayerView / Player3D` + 4 级渐进式灵动岛 `FloatingPlayer` + `Apple3DQueueDrawer` + `GlassRadarWidget` + `MusicBackstory` + `AILinerNotes`
     3. 3D 空间唱片架 `Shelf3DView`（Stage 环形剧场 / Side 55° 侧透瀑布 / Tracklist Billboard）
     4. 全屏三语歌词 `FullscreenLyrics` + 桌面悬浮歌词 `DesktopLyrics`
     5. 独立曲库数据中枢 `/data-manager` (`UnifiedDataManagerHub` 全部 7 大页签)
   - **14 套实时声学可视化引擎**（`VisualizationView`，2048-FFT 实时驱动 + 450ms 交叉淡入）：
     1. `cinematicLyricDrift`（温光浮字）
     2. `orientalLandscape`（青绿千里）
     3. `cinematicOrientalInk`（千里江山）
     4. `cinematicSilkAurora`（流金丝绸）
     5. `spatialMesh`（流光幻境）
     6. `organicFluid`（生命流体）
     7. `auroraWave`（极光幻影）
     8. `nebulaField`（星海漫游）
     9. `spectrumRing`（频谱奇点）
     10. `cyberpunkParticles`（神经之网）
     11. `vinylGroove`（量子空间）
     12. `cyberMatrix`（赛博矩阵）
     13. `prismPulse`（棱镜脉冲）
     14. `gravitationalField`（重力场 · 隐藏彩蛋）
     - 附带 `VisualizationSettingsPanel`（实时调参）、`RecordingPanel`（内置录屏）、Zen 自动隐藏 HUD
   - **全部 42 个 `PanelOrchestrator` 功能面板** + `SourceManagementModal` + 隔空手势 HUD：
     - 播放与外观：`queue`, `playerSkins`, `settings`, `visualSettings`, `sleepTimer`, `keyboardShortcuts`
     - 歌词与海报：`lyricSettings`, `lyricsSearch`, `lyricsImport`, `lyricsCoverEditor`, `share`
     - 声学与专业工具：`eq`, `professionalTools`, `professionalMode`, `formatConverter`, `dsdConverter`, `trackCutter`, `crossfadeMixer`, `fingerprintScanner`
     - 情感与 AI 智能：`GlassRadarWidget`（交互式 2D 情绪偏好矩阵）+ `aiAgent`, `aiSettings`, `dailyRecommendation`, `dnaJournal`, `listeningJournal`, `statsAchievements`, `instantMix`, `smartMixSession`, `smartRandom`（`emotionMatrix` 在当前分支为占位桩，演示中以 `GlassRadarWidget` 为核心情绪矩阵）
     - 多源、曲库与数据：`audioSourceManager`, `accountCenter`, `cloudMusic`, `dataManager`, `search`, `libraryManager`, `smartPlaylist`, `offlineCache`, `libraryHealth`, `backupRestore`, `history`, `listeningHistory`, `shelf3D`
     - 交互感知：顶部导航岛手势开关 + `GestureFeedback`（音量条/速度卡/模式提示/心动动画）+ `VirtualCursor` 虚拟光点

---

## 二、10 章逐秒分镜剧本

| 章节                              | 目标时长            | 画面内容与操作走位                                                                                                                                                                                                                                                                | 字幕要点                                |
| :-------------------------------- | :------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------- |
| **Ch01 · 序幕与首页全景**         | ~18s (含 4s 片头卡) | 品牌片头卡 → `HomeView` 实机开场 → Cover Flow 连续切碟 3 次展示液态背景动态取色 → 鼠标悬停展开顶部液态玻璃导航岛 4 大 Hub                                                                                                                                                         | Canto · 首页全景与液态玻璃导航岛        |
| **Ch02 · 沉浸舞台与灵动岛**       | ~34s                | 进入 `Player3D` 舞台 → 演示 `FloatingPlayer` 4 级渐进态 → 展开 3D 队列抽屉、`GlassRadarWidget`、`MusicBackstory`、`AILinerNotes` → 演示 `playerSkins` 与 `queue`                                                                                                                  | 3D 播放舞台、4 级灵动岛与皮肤切换       |
| **Ch03 · 3D 空间唱片架**          | ~22s                | 打开 `shelf3D` → Stage 环形剧场平滑滚轮巡航 → 切换 Side 55° 侧透瀑布 → 展开 Tracklist Billboard 点击切歌                                                                                                                                                                          | Mineradio 3D 空间唱片架                 |
| **Ch04 · 全屏歌词与高定海报工坊** | ~34s                | `FullscreenLyrics` 三语同步与逐字发光 + `DesktopLyrics` 桌面歌词 → 滑过 `lyricSettings`/`lyricsSearch`/`lyricsImport`/`lyricsCoverEditor` → `share` 高定海报工坊模板切换与 Fabric 画布微调                                                                                        | 全屏歌词排版与 4K 歌词海报工坊          |
| **Ch05 · 14 套声学可视化巡礼**    | ~80s                | 切入 `VisualizationView`，高能副歌 2048-FFT 实时驱动，按诗意东方→流体星穹→赛博战术→晶体彩蛋 4 组完整切换全部 14 套可视化 + `VisualizationSettingsPanel` 调参 + `RecordingPanel` + Zen 禅模式                                                                                      | 14 套 60fps 实时声学可视化引擎          |
| **Ch06 · 声学 DSP 与专业工坊**    | ~36s                | `eq` 30 段均衡器预设与频段调节 + 17 节点 DSP 效果链与 2D XY 声场盘 → `professionalTools` & `professionalMode` → 依次展示格式转换、DSD、CUE 切割、Crossfade 混音、声学指纹                                                                                                         | 30 段均衡器、17 节点 DSP 与专业音频工具 |
| **Ch07 · 2D 情感矩阵与 AI 智能**  | ~34s                | `GlassRadarWidget` 展开并拖拽演示四象限情绪打标 → `aiAgent` 输入需求生成 AI 歌单推荐 → `aiSettings`、`dailyRecommendation`、`dnaJournal`、`listeningJournal`、`statsAchievements`、`instantMix`/`smartMixSession`/`smartRandom`                                                   | 2D 情感矩阵、AI 找歌与听歌基因          |
| **Ch08 · 多源生态与数据中枢**     | ~34s                | `SourceManagementModal`、`audioSourceManager`、`accountCenter`（脱敏态）、`cloudMusic` → 跳转 `/data-manager` 切过全部 7 大页签 → 展示 `search`、`libraryManager`、`smartPlaylist`、`offlineCache`、`libraryHealth`、`backupRestore`、`history`/`listeningHistory`、`dataManager` | 全网多音源矩阵与 7 大页签数据中枢       |
| **Ch09 · 隔空手势与系统调校**     | ~18s                | 顶部导航岛开启隔空手势 + 触发 `GestureFeedback`（音量条/速度卡/模式提示）与 `VirtualCursor` 虚拟光点 → `visualSettings`、`sleepTimer`、`keyboardShortcuts`、`settings`                                                                                                            | MediaPipe 隔空手势与系统设置            |
| **Ch10 · 尾声收官**               | ~15s (含 4s 尾声卡) | 切回全屏「千里江山」/「星海漫游」沉浸舞台远景淡出 → 特性总览与 Canto Logo 落幕                                                                                                                                                                                                    | Where sound becomes light.              |

---

## 三、目录结构与一键运行命令

```text
scripts/demo-video/
├── README.md
├── config.py
├── fetch_demo_assets.py
├── seed_demo_state.py
├── browser_helpers.py
├── capture_chapters.py
├── chapters/
│   ├── ch01_opening_home.py
│   ├── ch02_player_island.py
│   ├── ch03_shelf_3d.py
│   ├── ch04_lyrics_poster.py
│   ├── ch05_visualizers_14.py
│   ├── ch06_dsp_pro_audio.py
│   ├── ch07_emotion_ai.py
│   ├── ch08_sources_datamanager.py
│   ├── ch09_gesture_settings.py
│   └── ch10_finale.py
├── render_cards_and_subs.py
├── compose_final.py
└── run_all.py
```

### 常用命令

```bash
# 全自动一键执行（拉取演示音源 → 分章录屏 → 生成片头/章节卡与字幕 → FFmpeg 合成终片）
python scripts/demo-video/run_all.py

# 仅重录第 5 章（14 套可视化）并重新合成成片
python scripts/demo-video/run_all.py --skip-fetch --chapter ch05

# 仅重新合成最终视频（调整字幕/音乐/转场后）
python scripts/demo-video/run_all.py --compose-only
```

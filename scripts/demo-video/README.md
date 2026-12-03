# Canto 实机 + 高定动效演示视频制作流水线 (v2)

本目录包含一套可复现的混合型演示视频自动化流水线：以 **真实 `D:\CloudMusic` 曲库与内嵌高清专辑封面** 驱动，**开机直入真实启动界面**，实机呈现主界面与全部 14 套实时声学可视化，并将其余专业声学 / AI / 多源 / 手势模块升级为 **Apple 发布会级暗黑液态玻璃 60fps 动效动画**，最终输出与当前显示器逻辑比例 1:1 匹配的 **60fps** 成片。

## 核心特点

- **屏幕比例自适应**：自动读取系统当前显示器的逻辑浏览器尺寸与比例（本机实测 `2048×1280` · 16:10），零裁切、零变形。
- **100% 真实本地曲库 (`D:\CloudMusic`)**：自动复制曲目、无损提取真实内嵌 `APIC` 专辑封面、读取同名 `.lrc` 歌词，并通过 `window.__CANTO_DEMO__.replaceLibrary(...)` 原子替换曲库与单句 AI 短评（彻底消除假封面、默认示例歌或左下角 AI 串台）。
- **双轨混合结构（约 3.5–4.5 分钟）**：
  - **实机录屏（`ch01`–`ch03`）**：真实启动界面与首页 3D 黑胶 Cover Flow、3D 播放舞台（真封面 + 真歌词 + 精准单句 AI 短评）、3D 空间唱片架、全屏歌词、以及全部 **14 套实时声学可视化引擎**（含隐藏彩蛋重力场）。
  - **Apple 液态玻璃 60fps 动效（`ch04`–`ch08`）**：声学 DSP & 30 段均衡器、2D 情绪雷达 & AI 音乐智能、全网多源生态 & 7 页签数据中枢、21 关键点隔空手势 & 4K 海报/主题美学，以及 15 张真实唱片环绕的 **Canto** 收官画面。

## 一键运行

```bash
# 全流程执行：提取 D:\CloudMusic 素材 → 录制 ch01-ch08 → FFmpeg 合成终片与 24 格质检图
python scripts/demo-video/run_all.py

# 仅重录指定章节并重新合成
python scripts/demo-video/run_all.py --skip-fetch --chapter ch01 ch02

# 仅重新合成最终视频与联系图
python scripts/demo-video/run_all.py --compose-only
```

## 产物目录（不入库 `.gitignore`）

- `output/demo-video/Canto-Full-Demo-<W>x<H>-60fps.mp4`：最终成片
- `output/demo-video/thumbnail-<W>x<H>.png`：高清封面图
- `output/demo-video/verification-contact-sheet.png`：24 格关键帧验收联系图

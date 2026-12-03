# Canto 全功能实机演示视频制作流水线

本目录包含一套可一键复现的实机录制与后期合成流水线，输出与当前显示器逻辑分辨率与比例 1:1 匹配的 **60fps** 高清全功能实机演示成片。

## 核心特点

- **屏幕比例自适应**：自动读取系统当前显示器的逻辑浏览器尺寸与比例（本机实测 `2048×1280` · 16:10），保证所有 3D 舞台、Cover Flow 与数据中枢界面零裁切、零变形。
- **真实音源与离线闭环**：调用项目自带音乐与歌词接口拉取真实可播放音轨与 LRC 歌词，缓存在 `.demo-video-cache/`（已加入 `.gitignore`），录制时通过同源路由与脱敏状态注入实现 100% 离线复现。
- **全功能覆盖**：完整展示 5 大主表面、14 套实时声学可视化（含隐藏彩蛋「重力场」）、30 段均衡器与专业音频工具箱、2D 情绪雷达、AI 找歌助手、7 页签曲库数据中枢及隔空手势 HUD。

## 一键运行

```bash
# 全流程执行：拉取音源 → 10章实机录屏 → 生成章节卡与字幕 → FFmpeg 合成终片
python scripts/demo-video/run_all.py

# 仅重录指定章节（例如第 5 章可视化）并重新合成
python scripts/demo-video/run_all.py --skip-fetch --chapter ch05

# 仅重新合成最终视频与联系图
python scripts/demo-video/run_all.py --compose-only
```

## 产物目录

- `output/demo-video/Canto-Full-Demo-<W>x<H>-60fps.mp4`：最终成片
- `output/demo-video/thumbnail-<W>x<H>.png`：高清封面图
- `output/demo-video/verification-contact-sheet.png`：24 格关键帧验收联系图

"""Chapter 06: 30-Band EQ, 17-Node DSP, and Pro Audio Production Suite."""

from __future__ import annotations

from browser_helpers import ChapterRecorder


def run(rec: ChapterRecorder) -> None:
    rec.bridge("closeAllPanels")
    rec.bridge("setView", "player")
    cyber_idx = rec.find_song_index_by_style("cyber", 2)
    rec.ensure_playing(song_index=cyber_idx, seek_sec=52.0)
    rec.wait(0.5)

    rec.prewarm_panels([
        "eq",
        "professionalMode",
        "professionalTools",
        "formatConverter",
        "dsdConverter",
        "trackCutter",
        "crossfadeMixer",
        "fingerprintScanner",
    ])
    rec.start()
    rec.mark_audio(cyber_idx, 52.0)

    # 1. 30-Band EQ
    rec.mark_sub("30 段专业均衡器 · 30-Band EQ", "20Hz–16kHz Biquad 滤波器实时曲线响应与录音室预设", 8.0)
    rec.bridge("openPanel", "eq")
    rec.wait(1.5)
    for preset_txt in ("摇滚", "重低音", "人声"):
        rec.click_locator(f"button:has-text('{preset_txt}')", pause_after=1.4)
    rec.wait(1.2)
    rec.bridge("closePanel", "eq")
    rec.wait(0.3)

    # 2. Professional Tools & Professional Mode
    rec.mark_sub("专业音频工作站 · Pro Audio Suite", "模块化专业模式切换 · 统一声学工具调度中心", 7.0)
    rec.bridge("openPanel", "professionalMode")
    rec.wait(2.4)
    rec.bridge("closePanel", "professionalMode")
    rec.wait(0.25)

    rec.bridge("openPanel", "professionalTools")
    rec.wait(3.2)
    rec.bridge("closePanel", "professionalTools")
    rec.wait(0.25)

    # 3. Format Converter, DSD Converter, Track Cutter, Crossfade Mixer, Fingerprint Scanner
    pro_panels = [
        ("formatConverter", "无损格式跨界转换 · Format Converter", "FLAC / WAV / MP3 / OGG 后台 Worker 无损转码", 4.2),
        ("dsdConverter", "发烧级 DSD 原声解码 · DSD Converter", "客户端直解 DSF/DFF (DSD64/128/256) 母带流", 4.0),
        ("trackCutter", "CUE 整轨与高潮截取 · Track Cutter", "波形可视化定位 · 毫秒级淡入淡出裁切", 4.2),
        ("crossfadeMixer", "无缝交叉淡入混音 · Crossfade Mixer", "0–15s 对数过渡曲线与能量接力设置", 4.0),
        ("fingerprintScanner", "声学指纹雷达识别 · Fingerprint Scanner", "本地高性能声学特征提取与曲目比对", 4.0),
    ]
    for panel_id, title, detail, dur in pro_panels:
        rec.mark_sub(title, detail, dur)
        rec.bridge("openPanel", panel_id)
        rec.wait(dur)
        rec.bridge("closePanel", panel_id)
        rec.wait(0.25)

    rec.close_last_sub()
    rec.assert_healthy("ch06")

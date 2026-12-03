"""Chapter 05: All 14 Live Audio-Reactive Visualizers matched by musical style_group."""

from __future__ import annotations

import config
from browser_helpers import ChapterRecorder


def run(rec: ChapterRecorder) -> None:
    rec.bridge("closeAllPanels")

    oriental_idx = rec.find_song_index_by_style("oriental", 0)
    dreamy_idx = rec.find_song_index_by_style("dreamy", 1)
    cyber_idx = rec.find_song_index_by_style("cyber", 2)
    bass_idx = rec.find_song_index_by_style("bass", 3)

    # Start with oriental track for 01-04 Poetic Oriental group (温光浮字 needs rich LRC!)
    snap = rec.ensure_playing(song_index=oriental_idx, seek_sec=22.0)
    rec.bridge("setEffect", "cinematicLyricDrift")
    rec.bridge("setView", "visualization")
    rec.wait(1.0)

    rec.start()
    rec.mark_audio(oriental_idx, float(snap.get("currentTime") or 22.0))
    rec.set_cursor_visible(False)

    for idx, (effect_id, cname, desc, dur) in enumerate(config.VISUALIZER_EFFECTS):
        if idx == 1:
            # Seek oriental chorus for 青绿千里 / 千里江山 / 流金丝绸
            rec.bridge("seek", 58.0)
        elif idx == 4:
            # 05-08 Fluid & Nebula group -> dreamy style track
            rec.ensure_playing(song_index=dreamy_idx, seek_sec=40.0)
        elif idx == 8:
            # 09-12 Cyber & Tactical group -> cyber style track
            rec.ensure_playing(song_index=cyber_idx, seek_sec=48.0)
        elif idx == 12:
            # 13-14 Prism & Gravity hidden easter egg -> bass / ultra slowed track
            rec.ensure_playing(song_index=bass_idx, seek_sec=45.0)

        rec.bridge("setEffect", effect_id)
        rec.mark_sub(f"可视化 {idx + 1:02d}/14 · {cname}", desc, dur)
        rec.wait(dur)

    # Show Visualization Settings Panel & Recording Panel
    rec.set_cursor_visible(True)
    rec.mark_sub("可视化实时调参 · Visualization Settings", "粒子密度、模糊深度、光柱强度与配色预设即时生效", 4.5)
    rec.smooth_move(config.WIDTH * 0.85, config.HEIGHT * 0.06)
    rec.wait(0.4)
    rec.click_locator("header button:has(svg.lucide-settings)", pause_after=2.6)
    rec.click_locator("header button:has(svg.lucide-settings)", pause_after=0.5)

    rec.mark_sub("内置视频录制面板 · Recording Studio", "直接捕获 Canvas 视频流与系统混音导出 WebM", 4.0)
    rec.click_locator("header button:has(svg.lucide-video)", pause_after=2.6)
    rec.click_locator("header button:has(svg.lucide-video)", pause_after=0.5)

    # Zen mode demonstration: move pointer idle and wait 3.5s for HUD auto-hide
    rec.mark_sub("Zen 禅模式 · 自动隐退控台", "静置 3 秒自动隐藏全部控件，独享纯粹声学光影", 4.0)
    rec.set_cursor_visible(False)
    rec.wait(3.6)

    rec.set_cursor_visible(True)
    rec.close_last_sub()
    rec.assert_healthy("ch05")

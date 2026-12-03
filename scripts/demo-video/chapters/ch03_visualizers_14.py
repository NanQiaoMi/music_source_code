"""Chapter 03: All 14 Live Audio-Reactive Visualizers matched to genuine D:\\CloudMusic styles."""

from __future__ import annotations

import config
from browser_helpers import ChapterRecorder


def run(rec: ChapterRecorder) -> None:
    rec.bridge("closeAllPanels")

    oriental_idx = rec.find_song_index_by_style("oriental", 1)
    dreamy_idx = rec.find_song_index_by_style("dreamy", 7)
    cyber_idx = rec.find_song_index_by_style("cyber", 11)
    bass_idx = rec.find_song_index_by_style("bass", 14)

    # Warm VisualizationView and start on oriental epic track 《无上英勇》
    snap = rec.ensure_playing(song_index=oriental_idx, seek_sec=56.0)
    rec.bridge("setEffect", "cinematicLyricDrift")
    rec.bridge("setView", "visualization")
    rec.wait(1.0)

    rec.start()
    rec.mark_audio(oriental_idx, float(snap.get("currentTime") or 56.0))
    rec.set_cursor_visible(False)

    for idx, (effect_id, cname, desc, dur) in enumerate(config.VISUALIZER_EFFECTS):
        if idx == 1:
            rec.bridge("seek", 76.0)
        elif idx == 4:
            rec.ensure_playing(song_index=dreamy_idx, seek_sec=44.0)
        elif idx == 8:
            rec.ensure_playing(song_index=cyber_idx, seek_sec=75.0)
        elif idx == 12:
            rec.ensure_playing(song_index=bass_idx, seek_sec=52.0)

        rec.bridge("setEffect", effect_id)
        rec.mark_sub(f"可视化 {idx + 1:02d}/14 · {cname}", desc, dur)
        rec.wait(dur)

    # Brief Zen Mode demonstration (pointer idle -> controls auto-hide)
    rec.mark_sub("Zen 禅模式 · 纯净声学画布", "静置自动隐藏控台 UI，独享 2048-FFT 实时声学光影", 4.2)
    rec.wait(3.8)

    rec.set_cursor_visible(True)
    rec.close_last_sub()
    rec.assert_healthy("ch03")

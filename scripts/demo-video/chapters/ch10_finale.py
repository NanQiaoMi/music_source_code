"""Chapter 10: Atmospheric Finale on Oriental Ink & Nebula Visualizers."""

from __future__ import annotations

from browser_helpers import ChapterRecorder


def run(rec: ChapterRecorder) -> None:
    rec.bridge("closeAllPanels")
    oriental_idx = rec.find_song_index_by_style("oriental", 0)
    snap = rec.ensure_playing(song_index=oriental_idx, seek_sec=60.0)
    rec.bridge("setEffect", "cinematicOrientalInk")
    rec.bridge("setView", "visualization")
    rec.set_cursor_visible(False)
    rec.wait(1.0)

    rec.start()
    rec.mark_audio(oriental_idx, float(snap.get("currentTime") or 60.0))
    rec.mark_sub("Canto · Where sound becomes light.", "声音化作光影 — 下一代 Web & 桌面端沉浸式音乐工作站", 9.5)
    rec.wait(4.8)
    rec.bridge("setEffect", "nebulaField")
    rec.wait(5.0)

    rec.set_cursor_visible(True)
    rec.close_last_sub()
    rec.assert_healthy("ch10")

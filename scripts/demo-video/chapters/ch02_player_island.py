"""Chapter 02: Immersive 3D Player Stage, Floating Capsule, Skins, Queue, and AI Liner Notes."""

from __future__ import annotations

from browser_helpers import ChapterRecorder


def run(rec: ChapterRecorder) -> None:
    page = rec.page
    rec.bridge("closeAllPanels")
    rec.bridge("setView", "player")
    rec.wait(0.7)

    oriental_idx = rec.find_song_index_by_style("oriental", 0)
    chorus = float(rec.songs[oriental_idx].get("duration", 120)) * 0.28
    snap = rec.ensure_playing(song_index=oriental_idx, seek_sec=min(42.0, chorus))
    if snap.get("fftEnergy", 0) <= 0:
        rec.wait(0.6)

    rec.prewarm_panels(["playerSkins", "queue"])
    rec.start()
    rec.mark_audio(oriental_idx, float(snap.get("currentTime") or 42.0))
    rec.mark_sub("沉浸播放舞台 · Player 3D", "声学光晕随节拍呼吸 · 逐行同步歌词与无损音质徽标", 7.0)
    rec.wait(4.2)

    # Showcase FloatingPlayer capsule (left-middle floating dock)
    rec.mark_sub("悬浮灵动控台 · Floating Player", "独立物理拖拽胶囊 · 倍速调节与实时声波辉光", 6.0)
    floating = page.locator("aside[aria-label='悬浮音乐播放器']").first
    try:
        box = floating.bounding_box()
        if box:
            rec.smooth_move(box["x"] + box["width"] * 0.5, box["y"] + box["height"] * 0.5)
            rec.wait(2.4)
    except Exception:
        rec.wait(2.0)

    # Toggle MusicBackstory / AILinerNotes cards visible in PlayerView
    rec.mark_sub("AI 音乐手记与背景故事", "每首曲目生成通感乐评、隐喻解析与创作故事", 6.5)
    backstory_btn = page.locator("button[title*='音乐'], button:has-text('背景'), button:has-text('手记')").first
    try:
        if backstory_btn.is_visible(timeout=1200):
            rec.click_locator("button[title*='音乐'], button:has-text('背景'), button:has-text('手记')", pause_after=2.5)
            page.keyboard.press("Escape")
    except Exception:
        pass
    rec.wait(2.2)

    # Player Skins Panel
    rec.mark_sub("黑胶光环皮肤 · Player Skins", "多套高定黑胶光环皮肤实时切换，重塑视觉重心", 6.0)
    rec.bridge("openPanel", "playerSkins")
    rec.wait(1.5)
    skin_btns = page.locator("div.fixed button").filter(has_text="光").all()
    if len(skin_btns) >= 2:
        try:
            box = skin_btns[1].bounding_box()
            if box:
                rec.click_at(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, pause_after=1.8)
        except Exception:
            rec.wait(1.5)
    else:
        rec.wait(2.0)
    rec.bridge("closePanel", "playerSkins")
    rec.wait(0.5)

    # Queue Panel
    rec.mark_sub("播放队列抽屉 · Queue Panel", "实时队列排序、批量编排与快捷切歌", 5.0)
    rec.bridge("openPanel", "queue")
    rec.wait(3.2)
    rec.bridge("closePanel", "queue")
    rec.wait(0.4)
    rec.close_last_sub()
    rec.assert_healthy("ch02")

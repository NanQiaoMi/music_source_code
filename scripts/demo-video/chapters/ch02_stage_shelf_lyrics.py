"""Chapter 02: 3D Player Stage (Real Covers + Accurate AI Liner Note), 3D Spatial Shelf & Fullscreen Lyrics."""

from __future__ import annotations

import config
from browser_helpers import ChapterRecorder


def run(rec: ChapterRecorder) -> None:
    page = rec.page
    rec.bridge("closeAllPanels")
    rec.bridge("setView", "player")

    poetic_idx = rec.find_song_index_by_style("poetic", 0)
    snap = rec.ensure_playing(song_index=poetic_idx, seek_sec=52.0)
    rec.wait(0.5)

    rec.prewarm_panels(["shelf3D"])

    rec.start()
    rec.mark_audio(poetic_idx, float(snap.get("currentTime") or 52.0))

    # 1. Player3D Stage + genuine cover + synced LRC + concise AI Liner Note in bottom-left
    rec.mark_sub(
        "沉浸播放舞台 · Player 3D & 精准 AI 短评",
        "真实专辑内嵌封面、实时滚动 LRC 歌词与左下角单句通感乐评（曲目专属，杜绝串台）",
        8.5,
    )
    rec.set_cursor_visible(True)
    rec.smooth_move(config.WIDTH * 0.14, config.HEIGHT * 0.80)
    rec.wait(3.2)

    # Showcase FloatingPlayer capsule briefly
    floating = page.locator("aside[aria-label='悬浮音乐播放器']").first
    try:
        box = floating.bounding_box()
        if box:
            rec.smooth_move(box["x"] + box["width"] * 0.5, box["y"] + box["height"] * 0.5)
    except Exception:
        pass
    rec.wait(3.5)

    # 2. Mineradio 3D Spatial Shelf (Stage + 55-deg Side Cascade showing 15 genuine covers)
    rec.mark_sub("3D 空间唱片架 · Stage 环形剧场", "Three.js 物理弹簧阻尼驱动 15 张真实本地无损专辑立体列阵", 7.2)
    rec.bridge("openPanel", "shelf3D")
    rec.wait(1.6)
    rec.smooth_move(config.WIDTH * 0.5, config.HEIGHT * 0.48)
    for _ in range(2):
        page.mouse.wheel(0, 260)
        rec.wait(1.3)

    rec.mark_sub("55° 侧透瀑布模式 · Side Cascade", "一键切换 55° 立体瀑布流，自由浏览每张真实专辑封面", 6.2)
    if not rec.click_locator("button[title*='切换展示模式']", pause_after=1.4):
        page.keyboard.press("m")
        rec.wait(1.4)
    for _ in range(2):
        page.mouse.wheel(0, 240)
        rec.wait(1.2)
    rec.bridge("closePanel", "shelf3D")
    rec.wait(0.45)

    # 3. Fullscreen Lyrics
    rec.mark_sub("全屏沉浸歌词 · Fullscreen Lyrics", "动态字阶排版 · 逐行微光聚焦与真实 .lrc 歌词律动", 8.5)
    rec.set_cursor_visible(False)
    rec.click_locator("[title='点击进入全屏歌词']", pause_after=0.6)
    rec.wait(4.2)
    # Switch to 《明天，你好》 to showcase genuine multi-track lyric continuity
    next_poetic_idx = min(2, len(rec.songs) - 1)
    rec.ensure_playing(song_index=next_poetic_idx, seek_sec=64.0)
    rec.wait(3.2)

    page.keyboard.press("Escape")
    close_fs = page.locator("button:has(svg.lucide-chevron-down)").first
    try:
        if close_fs.is_visible(timeout=500):
            close_fs.click()
    except Exception:
        pass
    rec.wait(0.4)
    rec.set_cursor_visible(True)
    rec.close_last_sub()
    rec.assert_healthy("ch02")

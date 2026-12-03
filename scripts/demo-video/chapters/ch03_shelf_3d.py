"""Chapter 03: Mineradio 3D Spatial Shelf (Stage Mode & 55-deg Side Cascade)."""

from __future__ import annotations

import config
from browser_helpers import ChapterRecorder


def run(rec: ChapterRecorder) -> None:
    page = rec.page
    rec.bridge("closeAllPanels")
    dreamy_idx = rec.find_song_index_by_style("dreamy", 1)
    rec.ensure_playing(song_index=dreamy_idx, seek_sec=36.0)
    rec.bridge("openPanel", "shelf3D")
    rec.wait(1.3)

    rec.start()
    rec.mark_audio(dreamy_idx, 36.0)
    rec.mark_sub("3D 空间唱片架 · Stage 剧场模式", "Three.js 物理弹簧阻尼 · 环形剧场视角浏览歌单与专辑", 7.5)
    rec.smooth_move(config.WIDTH * 0.5, config.HEIGHT * 0.48)
    for _ in range(3):
        page.mouse.wheel(0, 260)
        rec.wait(1.1)

    rec.mark_sub("55° 侧透瀑布模式 · Side Cascade", "一键切换 55° 空间透视瀑布流，支持液态玻璃高光边框", 7.5)
    if not rec.click_locator("button[title*='切换展示模式']", pause_after=1.4):
        page.keyboard.press("m")
        rec.wait(1.4)

    for _ in range(3):
        page.mouse.wheel(0, 240)
        rec.wait(1.1)

    rec.mark_sub("快捷选碟切歌 · Tracklist 联动", "滚轮定位任意专辑封面，点击即刻切入播放舞台", 5.0)
    rec.click_locator("button[title*='下一张']", pause_after=1.4)
    rec.wait(1.8)

    rec.bridge("closePanel", "shelf3D")
    rec.wait(0.4)
    rec.close_last_sub()
    rec.assert_healthy("ch03")

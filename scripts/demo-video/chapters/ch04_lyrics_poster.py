"""Chapter 04: Fullscreen Trilingual Lyrics, Desktop Lyrics, Lyric Tools & Poster Workshop."""

from __future__ import annotations

from browser_helpers import ChapterRecorder


def run(rec: ChapterRecorder) -> None:
    page = rec.page
    rec.bridge("closeAllPanels")
    rec.bridge("setView", "player")
    oriental_idx = rec.find_song_index_by_style("oriental", 0)
    rec.ensure_playing(song_index=oriental_idx, seek_sec=20.0)
    rec.wait(0.8)

    rec.prewarm_panels(["lyricSettings", "lyricsSearch", "lyricsImport", "lyricsCoverEditor", "share"])
    rec.start()
    rec.mark_audio(oriental_idx, 20.0)

    # 1. Fullscreen Lyrics
    rec.mark_sub("全屏沉浸歌词 · Fullscreen Lyrics", "动态字阶排版 · 逐行微光聚焦与实时音频律动", 6.5)
    rec.set_cursor_visible(False)
    rec.click_locator("[title='点击进入全屏歌词']", pause_after=0.6)
    rec.wait(5.2)
    page.keyboard.press("Escape")
    close_fs = page.locator("button:has(svg.lucide-chevron-down)").first
    try:
        if close_fs.is_visible(timeout=500):
            close_fs.click()
    except Exception:
        pass
    rec.wait(0.5)
    rec.set_cursor_visible(True)

    # 2. Desktop Lyrics overlay preview
    rec.mark_sub("桌面悬浮歌词 · Desktop Lyrics", "透明悬浮居中大字歌词，工作与观影时同步伴唱", 4.0)
    rec.bridge("setDesktopLyricsMode", True)
    rec.bridge("setView", "home")
    rec.wait(0.25)
    rec.bridge("setView", "player")
    rec.wait(3.5)
    rec.bridge("setDesktopLyricsMode", False)
    rec.bridge("setView", "home")
    rec.wait(0.2)
    rec.bridge("setView", "player")
    rec.wait(0.3)

    # 3. Lyric tools suite: lyricSettings, lyricsSearch, lyricsImport, lyricsCoverEditor
    rec.mark_sub("歌词工具全套件", "字阶与毫秒偏移微调 · 全网歌词搜配 · LRC 导入与封面编辑", 10.0)
    for panel_name in ("lyricSettings", "lyricsSearch", "lyricsImport", "lyricsCoverEditor"):
        rec.bridge("openPanel", panel_name)
        rec.wait(2.3)
        rec.bridge("closePanel", panel_name)
        rec.wait(0.25)

    # 4. Share / High-Res Poster Workshop
    rec.mark_sub("高定歌词海报工坊 · Poster Studio", "多套排版模板与 Fabric 自由画布，支持 2x/3x 4K 海报导出", 9.0)
    rec.bridge("openPanel", "share")
    rec.wait(2.0)
    preset_btns = page.locator("button").filter(has_text="黑胶").all()
    if preset_btns:
        try:
            box = preset_btns[0].bounding_box()
            if box:
                rec.click_at(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, pause_after=2.0)
        except Exception:
            rec.wait(1.5)
    v2_btn = page.locator("button").filter(has_text="自由").first
    try:
        if v2_btn.is_visible(timeout=800):
            box = v2_btn.bounding_box()
            if box:
                rec.click_at(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, pause_after=2.5)
    except Exception:
        rec.wait(2.0)
    rec.wait(1.5)
    rec.bridge("closePanel", "share")
    rec.wait(0.4)
    rec.close_last_sub()
    rec.assert_healthy("ch04")

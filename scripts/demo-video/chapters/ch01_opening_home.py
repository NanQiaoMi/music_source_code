"""Chapter 01: Home Panorama, Cover Flow, and Liquid Glass Nav Island."""

from __future__ import annotations

from browser_helpers import ChapterRecorder


def run(rec: ChapterRecorder) -> None:
    page = rec.page
    rec.bridge("closeAllPanels")
    rec.bridge("setView", "home")
    rec.wait(0.8)

    rec.start()
    rec.mark_sub("首页全景 · Home Panorama", "Apple 极简时钟与 1:1 实体黑胶 3D Cover Flow", 4.5)
    rec.wait(2.2)

    # Spin through Cover Flow discs so adaptive fluid background shifts smoothly
    for _ in range(3):
        page.keyboard.press("ArrowRight")
        rec.wait(1.1)

    rec.mark_sub("液态玻璃导航岛 · Unified Nav Island", "四大核心功能矩阵一键直达，智能搜索避让", 8.0)
    hub_labels = ["音源与舞台", "歌词与排版", "曲库与发现", "专业与工具"]
    for label in hub_labels:
        rec.click_locator(f"button:has-text('{label}')", pause_after=1.45)

    # Close open dropdown cleanly
    page.keyboard.press("Escape")
    rec.wait(0.6)
    rec.close_last_sub()
    rec.assert_healthy("ch01")

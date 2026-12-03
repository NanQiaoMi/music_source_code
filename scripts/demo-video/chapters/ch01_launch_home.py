"""Chapter 01: Clean Canto Launch Reveal, Real-Cover 3D Cover Flow & Liquid Glass Nav Island."""

from __future__ import annotations

import config
from browser_helpers import ChapterRecorder, sync_demo_library


def run(rec: ChapterRecorder, capture_startup: bool = True) -> None:
    page = rec.page
    rec.set_cursor_visible(False)

    if capture_startup:
        # Boot app and atomically swap in 100% real D:\CloudMusic library before revealing frames
        # so zero fallback ("晴天 / 4 首歌曲") or sniffing toast ever flashes on startup.
        page.goto(config.BASE_URL, wait_until="domcontentloaded", timeout=60000)
        page.wait_for_function("() => Boolean(window.__CANTO_DEMO__)", timeout=30000)
        sync_demo_library(page, rec.songs)
        rec.bridge("closeAllPanels")
        rec.bridge("setView", "home")
        rec.wait(0.8)
        # Install a quick dark launch veil and smoothly unveil HomeView when recording starts
        page.evaluate(
            """() => {
              const v = document.createElement('div');
              v.id = 'canto-launch-veil';
              v.style.cssText = 'position:fixed;inset:0;background:#05060b;z-index:2147483640;opacity:1;transition:opacity 0.9s cubic-bezier(0.22,1,0.36,1);pointer-events:none;';
              document.body.appendChild(v);
              const toastNodes = document.querySelectorAll('[role="status"], .fixed.top-4');
              toastNodes.forEach((n) => { if (n.innerText?.includes('嗅探')) n.style.display = 'none'; });
            }"""
        )
        rec.wait(0.1)

        rec.start()
        rec.mark_sub("实机启动界面 · Canto Launch", "暗黑液态玻璃启动 · 100% D:\\CloudMusic 真实曲库与高清专辑封面直出", 4.5)
        page.evaluate(
            """() => {
              const v = document.getElementById('canto-launch-veil');
              if (v) { v.style.opacity = '0'; setTimeout(() => v.remove(), 1100); }
            }"""
        )
        rec.wait(3.8)
    else:
        rec.bridge("closeAllPanels")
        rec.bridge("setView", "home")
        rec.wait(0.8)
        rec.start()
        rec.mark_sub("实机启动与主界面 · Home Panorama", "Apple 极简时钟与真实高清封面 3D Cover Flow", 4.2)
        rec.wait(2.4)

    # Browse real D:\CloudMusic album covers on 3D Cover Flow
    rec.mark_sub("3D 黑胶 Cover Flow · 真实专辑画廊", "物理弹簧阻尼切碟 · 自适应抽取每张专辑主色调渲染背景光晕", 6.8)
    for _ in range(4):
        page.keyboard.press("ArrowRight")
        rec.wait(1.35)
    rec.wait(0.8)

    # Expand Liquid Glass Unified Nav Island dropdowns
    rec.set_cursor_visible(True)
    rec.smooth_move(config.WIDTH * 0.42, config.HEIGHT * 0.05)
    rec.mark_sub("液态玻璃导航岛 · Liquid Glass Island", "四大功能矩阵聚合导航 · 搜索触发自动避让退让", 7.0)
    for label in ("音源与舞台", "歌词与排版", "曲库与发现", "专业与工具"):
        rec.click_locator(f"button:has-text('{label}')", pause_after=1.35)

    page.keyboard.press("Escape")
    rec.wait(0.5)
    rec.close_last_sub()
    rec.assert_healthy("ch01")

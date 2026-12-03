"""Capture Canto v2 real-machine chapters (ch01-ch03) + Apple liquid-glass motion scenes (ch04-ch08)."""

from __future__ import annotations

import argparse
import importlib
import json
import os
import socket
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

import requests
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
import config  # noqa: E402
import seed_demo_state  # noqa: E402
from browser_helpers import (  # noqa: E402
    ChapterRecorder,
    launch_demo_browser,
    record_motion_scene,
)

REAL_CHAPTER_MODULES: dict[str, str] = {
    "ch01": "chapters.ch01_launch_home",
    "ch02": "chapters.ch02_stage_shelf_lyrics",
    "ch03": "chapters.ch03_visualizers_14",
}

MOTION_SCENES: dict[str, tuple[str, list[tuple[str, str, float]]]] = {
    "ch04": (
        "scene_04_dsp_audio.html",
        [
            ("30 段参量均衡器 · 30-Band EQ", "20Hz–16kHz 双二阶滤波响应 · Studio 预设动态平滑插值", 8.0),
            ("17 节点 DSP 与专业工作站 · Pro Audio", "Web Audio 信号拓扑 · FLAC/DSD256 直解 · CUE 切轨与声纹雷达", 10.0),
        ],
    ),
    "ch05": (
        "scene_05_emotion_ai.html",
        [
            ("2D 情绪偏好雷达 · Emotion Radar", "Valence × Energy 四象限实时分布 D:\\CloudMusic 真实专辑封面", 9.0),
            ("AI 找歌助手 & 听歌基因 · AI Curator", "多模型自然语言策展 · 六维听歌基因雷达与成就勋章", 10.0),
        ],
    ),
    "ch06": (
        "scene_06_sources_hub.html",
        [
            ("全网多音源智能熔断 · Multi-Source", "网易云 / QQ / 酷狗 / 酷我 / 本地库并发竞速与节点秒级降级", 9.0),
            ("7 大页签曲库数据中枢 · Data Hub", "全网聚搜 · 云端曲库 · 离线下载 · 歌单编排 · 本地导入 · 存储体检", 10.0),
        ],
    ),
    "ch07": (
        "scene_07_gesture_design.html",
        [
            ("MediaPipe 21 关键点隔空手势 · Air Gestures", "浏览器本地 Wasm 实时追踪 · 挥手切歌、捏合控音、倍速调控", 9.0),
            ("4K 歌词海报 & OKLCH 动态视觉美学", "真实专辑 4K 海报扇形展开 · OKLCH 动态配色与桌面悬浮歌词", 9.0),
        ],
    ),
    "ch08": (
        "scene_08_finale.html",
        [
            ("声音化作光影 · Canto", "Where sound becomes light · Next.js 16 + Web Audio + Electron 41", 7.5),
        ],
    ),
}

ALL_CHAPTER_IDS = ["ch01", "ch02", "ch03", "ch04", "ch05", "ch06", "ch07", "ch08"]


def is_port_open(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(1.0)
        return sock.connect_ex((host, port)) == 0


def ensure_demo_build() -> None:
    """Build Next.js production bundle with NEXT_PUBLIC_DEMO_BRIDGE=1 for zero-HMR 60fps capture."""
    build_marker = config.CACHE_DIR / ".demo_build_marker"
    next_id = config.ROOT_DIR / ".next" / "BUILD_ID"
    if build_marker.exists() and next_id.exists():
        print("[capture] Reusing existing NEXT_PUBLIC_DEMO_BRIDGE production build.")
        return

    print("[capture] Building production Next.js bundle with NEXT_PUBLIC_DEMO_BRIDGE=1 ...")
    env = os.environ.copy()
    env["NEXT_PUBLIC_DEMO_BRIDGE"] = "1"
    npm_cmd = "npm.cmd" if os.name == "nt" else "npm"
    subprocess.run([npm_cmd, "run", "build"], cwd=str(config.ROOT_DIR), env=env, check=True)
    build_marker.write_text(time.strftime("%Y-%m-%dT%H:%M:%S"), encoding="utf-8")


def start_next_server() -> subprocess.Popen[bytes] | None:
    if is_port_open("127.0.0.1", config.PORT):
        print(f"[capture] Reusing running server on {config.BASE_URL}")
        return None

    ensure_demo_build()
    print(f"[capture] Starting Next.js production server on {config.BASE_URL} ...")
    npx_cmd = "npx.cmd" if os.name == "nt" else "npx"
    env = os.environ.copy()
    env["NEXT_PUBLIC_DEMO_BRIDGE"] = "1"
    log_file = open(config.CACHE_DIR / "next_start.log", "w", encoding="utf-8")
    proc = subprocess.Popen(
        [npx_cmd, "next", "start", "-p", str(config.PORT)],
        cwd=str(config.ROOT_DIR),
        env=env,
        stdout=log_file,
        stderr=subprocess.STDOUT,
    )
    deadline = time.time() + 60
    while time.time() < deadline:
        if proc.poll() is not None:
            log_file.close()
            out = (config.CACHE_DIR / "next_start.log").read_text(encoding="utf-8", errors="replace")
            raise RuntimeError(f"next start exited prematurely:\n{out[-1500:]}")
        try:
            r = requests.get(config.BASE_URL, timeout=2)
            if r.status_code == 200:
                print("[capture] Production server ready.")
                return proc
        except Exception:
            pass
        time.sleep(0.5)

    proc.terminate()
    raise RuntimeError("Timed out waiting for next start")


def capture_chapters(chapter_ids: list[str] | None = None) -> list[dict[str, Any]]:
    config.ensure_directories()
    targets = chapter_ids or list(ALL_CHAPTER_IDS)
    for cid in targets:
        if cid not in REAL_CHAPTER_MODULES and cid not in MOTION_SCENES:
            raise ValueError(f"Unknown chapter id: {cid}")

    real_targets = [cid for cid in targets if cid in REAL_CHAPTER_MODULES]
    motion_targets = [cid for cid in targets if cid in MOTION_SCENES]

    print(f"[capture] Target screen viewport: {config.WIDTH}x{config.HEIGHT} @ {config.FPS}fps")
    results: list[dict[str, Any]] = []

    if real_targets:
        server_proc = start_next_server()
        try:
            with sync_playwright() as p:
                # Handle ch01 startup launch in its own fresh page context
                if "ch01" in real_targets:
                    print("\n[capture] === Recording ch01 (Real Launch Screen) ===")
                    browser, context, page, cdp, songs = launch_demo_browser(p, capture_startup=True)
                    try:
                        mod = importlib.import_module(REAL_CHAPTER_MODULES["ch01"])
                        rec = ChapterRecorder(chapter_id="ch01", page=page, cdp=cdp, songs=songs)
                        mod.run(rec, capture_startup=True)
                        res = rec.stop_and_encode()
                        results.append(res)
                        print(
                            f"[capture] === Done ch01: wall={res['wall_seconds']}s, "
                            f"concat={res['concat_seconds']}s, {res['captured_frames']}f ({res['effective_fps']} raw fps) ==="
                        )
                    finally:
                        context.close()
                        browser.close()

                other_real = [cid for cid in real_targets if cid != "ch01"]
                if other_real:
                    browser, context, page, cdp, songs = launch_demo_browser(p, capture_startup=False)
                    try:
                        for cid in other_real:
                            print(f"\n[capture] === Recording {cid} ===")
                            mod = importlib.import_module(REAL_CHAPTER_MODULES[cid])
                            rec = ChapterRecorder(chapter_id=cid, page=page, cdp=cdp, songs=songs)
                            mod.run(rec)
                            res = rec.stop_and_encode()
                            results.append(res)
                            print(
                                f"[capture] === Done {cid}: wall={res['wall_seconds']}s, "
                                f"concat={res['concat_seconds']}s, {res['captured_frames']}f ({res['effective_fps']} raw fps) ==="
                            )
                    finally:
                        context.close()
                        browser.close()
        finally:
            if server_proc is not None:
                server_proc.terminate()
                try:
                    server_proc.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    server_proc.kill()

    if motion_targets:
        manifest = seed_demo_state.load_manifest()
        songs = seed_demo_state.build_demo_songs(manifest)
        with sync_playwright() as p:
            for cid in motion_targets:
                fname, cues = MOTION_SCENES[cid]
                html_path = config.MOTION_DIR / fname
                print(f"\n[capture] === Recording {cid} (Apple Liquid-Glass Motion: {fname}) ===")
                res = record_motion_scene(p, cid, html_path, cues, songs)
                results.append(res)
                print(
                    f"[capture] === Done {cid}: wall={res['wall_seconds']}s, "
                    f"concat={res['concat_seconds']}s, {res['captured_frames']}f ({res['effective_fps']} raw fps) ==="
                )

    summary_path = config.CLIPS_DIR / "capture_summary.json"
    summary_path.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="Capture Canto v2 demo video chapters.")
    parser.add_argument(
        "--chapter",
        nargs="*",
        help="Optional chapter IDs (e.g. ch01 ch04). Defaults to all 8 chapters.",
    )
    args = parser.parse_args()
    capture_chapters(args.chapter if args.chapter else None)


if __name__ == "__main__":
    main()

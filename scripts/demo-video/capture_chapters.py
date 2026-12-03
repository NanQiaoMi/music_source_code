"""Capture all (or selected) Canto demo chapters via Playwright + Chrome GPU Screencast."""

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
from browser_helpers import ChapterRecorder, launch_demo_browser  # noqa: E402

CHAPTER_MODULES: dict[str, str] = {
    "ch01": "chapters.ch01_opening_home",
    "ch02": "chapters.ch02_player_island",
    "ch03": "chapters.ch03_shelf_3d",
    "ch04": "chapters.ch04_lyrics_poster",
    "ch05": "chapters.ch05_visualizers_14",
    "ch06": "chapters.ch06_dsp_pro_audio",
    "ch07": "chapters.ch07_emotion_ai",
    "ch08": "chapters.ch08_sources_datamanager",
    "ch09": "chapters.ch09_gesture_settings",
    "ch10": "chapters.ch10_finale",
}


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
    targets = chapter_ids or list(CHAPTER_MODULES.keys())
    for cid in targets:
        if cid not in CHAPTER_MODULES:
            raise ValueError(f"Unknown chapter id: {cid}")

    print(f"[capture] Target screen viewport: {config.WIDTH}x{config.HEIGHT} @ {config.FPS}fps")
    server_proc = start_next_server()
    results: list[dict[str, Any]] = []
    try:
        with sync_playwright() as p:
            browser, context, page, cdp, songs = launch_demo_browser(p)
            try:
                for cid in targets:
                    print(f"\n[capture] === Recording {cid} ===")
                    mod = importlib.import_module(CHAPTER_MODULES[cid])
                    rec = ChapterRecorder(chapter_id=cid, page=page, cdp=cdp, songs=songs)
                    mod.run(rec)
                    res = rec.stop_and_encode()
                    results.append(res)
                    print(
                        f"[capture] === Done {cid}: {res['wall_seconds']}s, "
                        f"{res['captured_frames']} frames ({res['effective_fps']} raw fps) -> {res['mp4']} ==="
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

    summary_path = config.CLIPS_DIR / "capture_summary.json"
    summary_path.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="Capture Canto demo video chapters.")
    parser.add_argument(
        "--chapter",
        nargs="*",
        help="Optional chapter IDs (e.g. ch05 ch07). Defaults to all 10 chapters.",
    )
    args = parser.parse_args()
    capture_chapters(args.chapter if args.chapter else None)


if __name__ == "__main__":
    main()

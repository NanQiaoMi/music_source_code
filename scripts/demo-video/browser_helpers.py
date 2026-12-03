"""Playwright Chrome GPU recorder, smooth cursor choreography, and FFT verification."""

from __future__ import annotations

import base64
import json
import subprocess
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from playwright.sync_api import Browser, BrowserContext, CDPSession, Page, Playwright, sync_playwright

import config
import seed_demo_state

def _cursor_init_js() -> str:
    cx = config.WIDTH // 2
    cy = config.HEIGHT // 2
    return f"""
(() => {{
  if (window.__CANTO_CURSOR_INSTALLED__) return;
  window.__CANTO_CURSOR_INSTALLED__ = true;

  const install = () => {{
    if (document.getElementById('canto-demo-cursor')) return;
    const style = document.createElement('style');
    style.textContent = `
      #canto-demo-cursor {{
        position: fixed;
        left: {cx}px;
        top: {cy}px;
        width: 22px;
        height: 22px;
        border-radius: 9999px;
        border: 2px solid rgba(255, 255, 255, 0.92);
        background: rgba(41, 151, 255, 0.35);
        box-shadow: 0 0 18px rgba(41, 151, 255, 0.55), 0 4px 12px rgba(0, 0, 0, 0.45);
        transform: translate(-50%, -50%);
        pointer-events: none;
        z-index: 2147483647;
        transition: opacity 0.25s ease, transform 0.12s ease;
        backdrop-filter: blur(4px);
      }}
      #canto-demo-cursor.clicking {{
        transform: translate(-50%, -50%) scale(0.75);
        background: rgba(255, 255, 255, 0.85);
      }}
      .canto-demo-ripple {{
        position: fixed;
        width: 14px;
        height: 14px;
        border-radius: 9999px;
        border: 2px solid rgba(41, 151, 255, 0.9);
        transform: translate(-50%, -50%) scale(1);
        pointer-events: none;
        z-index: 2147483646;
        animation: cantoRipple 0.55s ease-out forwards;
      }}
      @keyframes cantoRipple {{
        0% {{ opacity: 0.95; transform: translate(-50%, -50%) scale(1); }}
        100% {{ opacity: 0; transform: translate(-50%, -50%) scale(3.4); }}
      }}
    `;
    document.head.appendChild(style);
    const el = document.createElement('div');
    el.id = 'canto-demo-cursor';
    document.body.appendChild(el);
  }};

  if (document.readyState === 'loading') {{
    document.addEventListener('DOMContentLoaded', install, {{ once: true }});
  }} else {{
    install();
  }}
}})();
"""


@dataclass
class SubtitleCue:
    start: float
    end: float
    title: str
    detail: str


@dataclass
class AudioCue:
    start: float
    end: float
    song_index: int
    track_audio_file: str
    seek_sec: float


@dataclass
class ChapterRecorder:
    chapter_id: str
    page: Page
    cdp: CDPSession
    songs: list[dict[str, Any]]
    frames: list[tuple[float, bytes]] = field(default_factory=list)
    subtitles: list[SubtitleCue] = field(default_factory=list)
    audio_cues: list[AudioCue] = field(default_factory=list)
    start_ts: float = 0.0
    _active: bool = False
    _cursor_x: float = field(default_factory=lambda: config.WIDTH / 2.0)
    _cursor_y: float = field(default_factory=lambda: config.HEIGHT / 2.0)

    def start(self) -> None:
        self.frames.clear()
        self.subtitles.clear()
        self.audio_cues.clear()
        self.start_ts = time.monotonic()
        self._active = True

        def on_frame(params: dict[str, Any]) -> None:
            if not self._active:
                return
            session_id = params.get("sessionId")
            try:
                self.cdp.send("Page.screencastFrameAck", {"sessionId": session_id})
            except Exception:
                pass
            data_b64 = params.get("data")
            if data_b64:
                self.frames.append((time.monotonic(), base64.b64decode(data_b64)))

        self.cdp.on("Page.screencastFrame", on_frame)
        self.cdp.send(
            "Page.startScreencast",
            {
                "format": "jpeg",
                "quality": 90,
                "maxWidth": config.WIDTH,
                "maxHeight": config.HEIGHT,
                "everyNthFrame": 1,
            },
        )

    def elapsed(self) -> float:
        return max(0.0, time.monotonic() - self.start_ts)

    def mark_sub(self, title: str, detail: str, duration: float = 3.5) -> SubtitleCue:
        now = self.elapsed()
        cue = SubtitleCue(start=now, end=now + duration, title=title, detail=detail)
        self.subtitles.append(cue)
        return cue

    def close_last_sub(self) -> None:
        if self.subtitles:
            self.subtitles[-1].end = max(self.subtitles[-1].start + 1.0, self.elapsed())

    def mark_audio(self, song_index: int, seek_sec: float) -> None:
        now = self.elapsed()
        if self.audio_cues:
            self.audio_cues[-1].end = now
        track = self.songs[song_index % len(self.songs)]
        audio_file = track["audioUrl"].rsplit("/", 1)[-1]
        self.audio_cues.append(
            AudioCue(
                start=now,
                end=now + 60.0,
                song_index=song_index,
                track_audio_file=audio_file,
                seek_sec=seek_sec,
            )
        )

    def wait(self, seconds: float) -> None:
        """Non-blocking wait that keeps Playwright's CDP screencast event loop pumping."""
        ms = max(1, int(seconds * 1000))
        self.page.wait_for_timeout(ms)

    def find_song_index_by_style(self, style_group: str, fallback: int = 0) -> int:
        for idx, song in enumerate(self.songs):
            if song.get("style_group") == style_group:
                return idx
        return fallback % max(1, len(self.songs))

    def set_cursor_visible(self, visible: bool) -> None:
        self.page.evaluate(
            """(vis) => {
              const el = document.getElementById('canto-demo-cursor');
              if (el) el.style.opacity = vis ? '1' : '0';
            }""",
            visible,
        )

    def smooth_move(self, x: float, y: float, steps: int = 16, step_delay: float = 0.014) -> None:
        sx, sy = self._cursor_x, self._cursor_y
        for i in range(1, steps + 1):
            t = i / steps
            # smoothstep easing
            e = t * t * (3.0 - 2.0 * t)
            cx = sx + (x - sx) * e
            cy = sy + (y - sy) * e
            self.page.mouse.move(cx, cy)
            self.page.evaluate(
                """([px, py]) => {
                  const el = document.getElementById('canto-demo-cursor');
                  if (el) { el.style.left = px + 'px'; el.style.top = py + 'px'; }
                }""",
                [cx, cy],
            )
            self.wait(step_delay)
        self._cursor_x = x
        self._cursor_y = y

    def click_at(self, x: float, y: float, pause_after: float = 0.35) -> None:
        self.smooth_move(x, y)
        self.page.evaluate(
            """([px, py]) => {
              const el = document.getElementById('canto-demo-cursor');
              if (el) {
                el.classList.add('clicking');
                setTimeout(() => el.classList.remove('clicking'), 140);
              }
              const r = document.createElement('div');
              r.className = 'canto-demo-ripple';
              r.style.left = px + 'px';
              r.style.top = py + 'px';
              document.body.appendChild(r);
              setTimeout(() => r.remove(), 600);
            }""",
            [x, y],
        )
        self.page.mouse.click(x, y)
        if pause_after > 0:
            self.wait(pause_after)

    def click_locator(self, selector: str, pause_after: float = 0.45, timeout_ms: int = 6000) -> bool:
        loc = self.page.locator(selector).first
        try:
            loc.wait_for(state="visible", timeout=timeout_ms)
            box = loc.bounding_box()
            if not box:
                return False
            self.click_at(box["x"] + box["width"] / 2.0, box["y"] + box["height"] / 2.0, pause_after)
            return True
        except Exception:
            return False

    def bridge(self, expr: str, *args: Any) -> Any:
        return self.page.evaluate(
            "([fn, args]) => window.__CANTO_DEMO__?.[fn]?.(...args)",
            [expr, list(args)],
        )

    def ensure_playing(self, song_index: int | None = None, seek_sec: float | None = None) -> dict[str, Any]:
        if song_index is not None:
            self.page.evaluate("(idx) => window.__CANTO_DEMO__?.playSongAtIndex(idx)", song_index)
            self.wait(0.25)
        self.page.evaluate("(sec) => window.__CANTO_DEMO__?.ensurePlaying(sec)", seek_sec)
        self.wait(0.55)
        snap = self.page.evaluate("() => window.__CANTO_DEMO__?.getAudioSnapshot()") or {}
        if song_index is not None:
            self.mark_audio(song_index, float(seek_sec or snap.get("currentTime") or 0.0))
        elif not self.audio_cues:
            self.mark_audio(0, float(seek_sec or snap.get("currentTime") or 0.0))
        return snap

    def prewarm_panels(self, panel_names: list[str]) -> None:
        """Warm LazyPanel dynamic imports before recording starts so zero 'Loading...' spinners appear."""
        loading = self.page.locator("text=Loading...").first
        for name in panel_names:
            self.bridge("openPanel", name)
            try:
                loading.wait_for(state="hidden", timeout=12000)
            except Exception:
                self.wait(0.8)
            self.wait(0.12)
            self.bridge("closePanel", name)
        self.bridge("closeAllPanels")
        self.wait(0.35)

    def assert_healthy(self, context_label: str) -> None:
        bad = self.page.evaluate(
            """() => {
              const txt = document.body?.innerText || '';
              if (txt.includes('Application error: a client-side exception') || txt.includes('面板渲染失败')) {
                return txt.slice(0, 200);
              }
              return null;
            }"""
        )
        if bad:
            raise RuntimeError(f"[{self.chapter_id}] Error boundary triggered at {context_label}: {bad}")

    def stop_and_encode(self) -> dict[str, Any]:
        end_ts = time.monotonic()
        self._active = False
        try:
            self.cdp.send("Page.stopScreencast")
        except Exception:
            pass

        total_dur = max(1.0, end_ts - self.start_ts)
        if self.audio_cues:
            self.audio_cues[-1].end = total_dur
        if self.subtitles and self.subtitles[-1].end > total_dur:
            self.subtitles[-1].end = total_dur

        if len(self.frames) < 5:
            raise RuntimeError(
                f"[{self.chapter_id}] Too few screencast frames captured ({len(self.frames)})."
            )

        clip_dir = config.CLIPS_DIR / self.chapter_id
        frames_dir = clip_dir / "frames"
        if frames_dir.exists():
            for old in frames_dir.glob("*.jpg"):
                old.unlink()
        frames_dir.mkdir(parents=True, exist_ok=True)

        concat_lines = ["ffconcat version 1.0"]
        concat_total = 0.0
        for idx, (ts, jpg_bytes) in enumerate(self.frames):
            fname = f"frame_{idx:06d}.jpg"
            (frames_dir / fname).write_bytes(jpg_bytes)
            next_ts = self.frames[idx + 1][0] if idx + 1 < len(self.frames) else end_ts
            dur = max(0.001, min(2.5, next_ts - ts))
            concat_total += dur
            concat_lines.append(f"file 'frames/{fname}'")
            concat_lines.append(f"duration {dur:.6f}")
        # Repeat last frame per FFmpeg concat demuxer spec
        last_fname = f"frame_{len(self.frames) - 1:06d}.jpg"
        concat_lines.append(f"file 'frames/{last_fname}'")

        concat_path = clip_dir / "ffconcat.txt"
        concat_path.write_text("\n".join(concat_lines), encoding="utf-8")

        out_mp4 = config.CLIPS_DIR / f"{self.chapter_id}.mp4"
        cmd = [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_path),
            "-vf",
            f"fps={config.FPS},scale={config.WIDTH}:{config.HEIGHT}:flags=fast_bilinear,format=yuv420p",
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-crf",
            "16",
            "-movflags",
            "+faststart",
            str(out_mp4),
        ]
        subprocess.run(cmd, check=True)

        subs_path = config.CLIPS_DIR / f"{self.chapter_id}_subs.json"
        subs_path.write_text(
            json.dumps([s.__dict__ for s in self.subtitles], ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        audio_path = config.CLIPS_DIR / f"{self.chapter_id}_audio.json"
        audio_path.write_text(
            json.dumps([a.__dict__ for a in self.audio_cues], ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

        # Save a mid-clip sanity frame PNG
        preview_png = config.CLIPS_DIR / f"{self.chapter_id}_preview.png"
        mid_idx = len(self.frames) // 2
        preview_png.write_bytes(self.frames[mid_idx][1])

        return {
            "chapter_id": self.chapter_id,
            "captured_frames": len(self.frames),
            "wall_seconds": round(total_dur, 2),
            "concat_seconds": round(concat_total, 2),
            "effective_fps": round(len(self.frames) / total_dur, 1),
            "mp4": str(out_mp4),
        }


def sync_demo_library(page: Page, songs: list[dict[str, Any]]) -> None:
    """Atomically replace playlistStore/queueStore/audioStore/linerNotesStore with real D:\\CloudMusic tracks."""
    notes_map = seed_demo_state.build_liner_notes_map(songs)
    page.evaluate(
        "([items, notes]) => window.__CANTO_DEMO__?.replaceLibrary?.(items, notes)",
        [songs, notes_map],
    )
    # Wait up to 4s for cover images to decode in DOM
    try:
        page.wait_for_function(
            """() => {
              const imgs = Array.from(document.querySelectorAll('img'));
              if (imgs.length === 0) return true;
              const loaded = imgs.filter((i) => i.complete && i.naturalWidth > 0);
              return loaded.length >= Math.min(3, imgs.length);
            }""",
            timeout=4500,
        )
    except Exception:
        pass


def launch_demo_browser(
    playwright: Playwright,
    capture_startup: bool = False,
) -> tuple[Browser, BrowserContext, Page, CDPSession, list[dict[str, Any]]]:
    manifest = seed_demo_state.load_manifest()
    songs = seed_demo_state.build_demo_songs(manifest)
    storage_payload = seed_demo_state.build_local_storage_payload(songs)
    init_js = seed_demo_state.build_init_script(songs, storage_payload)

    launch_args = [
        "--headless=new",
        "--use-gl=angle",
        "--use-angle=d3d11",
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--autoplay-policy=no-user-gesture-required",
        "--disable-background-timer-throttling",
        "--disable-renderer-backgrounding",
        "--disable-backgrounding-occluded-windows",
        f"--window-size={config.WIDTH},{config.HEIGHT}",
    ]
    browser = playwright.chromium.launch(
        executable_path=str(config.CHROME_PATH) if config.CHROME_PATH.exists() else None,
        headless=True,
        args=launch_args,
    )
    context = browser.new_context(
        viewport={"width": config.WIDTH, "height": config.HEIGHT},
        device_scale_factor=1,
    )
    context.add_init_script(init_js)
    context.add_init_script(_cursor_init_js())

    page = context.new_page()
    seed_demo_state.install_demo_routes(page, songs)
    cdp = context.new_cdp_session(page)

    if not capture_startup:
        page.goto(config.BASE_URL, wait_until="domcontentloaded", timeout=60000)
        page.wait_for_function("() => Boolean(window.__CANTO_DEMO__)", timeout=30000)
        sync_demo_library(page, songs)
        page.wait_for_timeout(1200)
    return browser, context, page, cdp, songs


def record_motion_scene(
    playwright: Playwright,
    chapter_id: str,
    html_path: Path,
    cues: list[tuple[str, str, float]],
    songs: list[dict[str, Any]],
) -> dict[str, Any]:
    """Render an HTML5/Canvas Apple liquid-glass motion scene at exact 2048x1280 @ 60fps."""
    launch_args = [
        "--headless=new",
        "--use-gl=angle",
        "--use-angle=d3d11",
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        f"--window-size={config.WIDTH},{config.HEIGHT}",
    ]
    browser = playwright.chromium.launch(
        executable_path=str(config.CHROME_PATH) if config.CHROME_PATH.exists() else None,
        headless=True,
        args=launch_args,
    )
    context = browser.new_context(
        viewport={"width": config.WIDTH, "height": config.HEIGHT},
        device_scale_factor=1,
    )
    compact_tracks = [
        {
            "id": s["id"],
            "title": s["title"],
            "artist": s["artist"],
            "album": s["album"],
            "cover": f"http://127.0.0.1:{config.PORT}{s['cover']}",
            "duration": s["duration"],
            "style_group": s["style_group"],
            "emotion": s["emotion"],
            "linerNote": s["linerNote"],
        }
        for s in songs
    ]
    context.add_init_script(
        f"window.__CANTO_MOTION_TRACKS__ = {json.dumps(compact_tracks, ensure_ascii=False)};"
    )
    page = context.new_page()
    seed_demo_state.install_demo_routes(page, songs)
    # Serve the local motion scene HTML + shared base CSS via virtual local HTTP URL so covers load cleanly
    motion_dir = html_path.parent

    def _serve_motion_file(route):
        url = route.request.url.split("?")[0]
        fname = url.rsplit("/", 1)[-1]
        fp = motion_dir / fname
        if fp.exists() and fp.is_file():
            ctype = "text/css; charset=utf-8" if fp.suffix == ".css" else "text/html; charset=utf-8"
            route.fulfill(status=200, headers={"Content-Type": ctype}, body=fp.read_bytes())
        else:
            route.continue_()

    page.route("http://127.0.0.1:3025/__motion__/*", _serve_motion_file)
    cdp = context.new_cdp_session(page)

    try:
        page.goto(f"http://127.0.0.1:{config.PORT}/__motion__/{html_path.name}", wait_until="load", timeout=30000)
        page.wait_for_function("() => document.fonts ? document.fonts.ready.then(() => true) : true", timeout=8000)
        page.wait_for_timeout(250)

        rec = ChapterRecorder(chapter_id=chapter_id, page=page, cdp=cdp, songs=songs)
        rec.start()
        rec.mark_audio(0, 30.0)
        for title, detail, dur in cues:
            rec.mark_sub(title, detail, dur)
            rec.wait(dur)
        rec.close_last_sub()
        return rec.stop_and_encode()
    finally:
        context.close()
        browser.close()

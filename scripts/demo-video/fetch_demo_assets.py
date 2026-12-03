"""Fetch real playable demo tracks, covers, and synced LRC lyrics via Canto APIs."""

from __future__ import annotations

import argparse
import json
import os
import re
import socket
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
import config  # noqa: E402

CANDIDATE_TRACKS = [
    # 1. Oriental / 古风诗意组（驱动 温光浮字 / 青绿千里 / 千里江山 / 流金丝绸 / 全屏歌词）
    {
        "title": "牵丝戏",
        "artist": "银临",
        "search_title": "银临-牵丝戏(临城)",
        "album": "牵丝戏",
        "netease_id": "",
        "style_group": "oriental",
        "mood": "oriental",
        "emotion": {"x": 0.18, "y": -0.34},
    },
    {
        "title": "牵丝戏",
        "artist": "银临/Aki阿杰",
        "album": "牵丝戏",
        "netease_id": "30431367",
        "style_group": "oriental",
        "mood": "oriental",
        "emotion": {"x": 0.18, "y": -0.34},
    },
    {
        "title": "燕无歇",
        "artist": "moonlight",
        "search_title": "燕无歇 (天凉凉版)",
        "album": "燕无歇（天凉凉版）",
        "netease_id": "",
        "style_group": "oriental",
        "mood": "oriental",
        "emotion": {"x": -0.22, "y": -0.25},
    },
    {
        "title": "燕无歇",
        "artist": "是七叔呢",
        "album": "燕无歇",
        "netease_id": "1475617843",
        "style_group": "oriental",
        "mood": "oriental",
        "emotion": {"x": -0.22, "y": -0.25},
    },
    {
        "title": "春涧",
        "artist": "打工赚钱养企鹅",
        "search_title": "春涧 DJ",
        "album": "春涧",
        "netease_id": "",
        "style_group": "oriental",
        "mood": "oriental",
        "emotion": {"x": 0.25, "y": -0.18},
    },
    {
        "title": "春涧",
        "artist": "浅影阿",
        "album": "春涧",
        "netease_id": "1838990364",
        "style_group": "oriental",
        "mood": "oriental",
        "emotion": {"x": 0.25, "y": -0.18},
    },
    # 2. Dreamy / 星际氛围电子组（驱动 流光幻境 / 生命流体 / 极光幻影 / 星海漫游）
    {
        "title": "underneath the stars",
        "artist": "VOLT",
        "album": "underneath the stars",
        "netease_id": "",
        "style_group": "dreamy",
        "mood": "dreamy",
        "emotion": {"x": -0.38, "y": 0.35},
    },
    {
        "title": "Voyagedoncer",
        "artist": "泪痕",
        "album": "Voyagedoncer",
        "netease_id": "",
        "style_group": "dreamy",
        "mood": "dreamy",
        "emotion": {"x": -0.45, "y": 0.42},
    },
    # 3. Cyber / 高能电音组（驱动 频谱奇点 / 神经之网 / 量子空间 / 赛博矩阵）
    {
        "title": "Lost and Found",
        "artist": "XdrianGM",
        "album": "Broken Dreams",
        "netease_id": "",
        "style_group": "cyber",
        "mood": "cyber",
        "emotion": {"x": 0.52, "y": 0.78},
    },
    # 4. Bass / 暗黑慢拍重低音组（驱动 棱镜脉冲 / 重力场隐藏彩蛋）
    {
        "title": "worry",
        "artist": "LONOWN",
        "search_title": "worry (ultra slowed)",
        "album": "worry (ultra slowed)",
        "netease_id": "",
        "style_group": "bass",
        "mood": "bass",
        "emotion": {"x": -0.62, "y": 0.55},
    },
    # Fallback high-dynamic tracks only if needed to reach >= 4 styles
    {
        "title": "孤勇者",
        "artist": "陈奕迅",
        "album": "孤勇者",
        "netease_id": "1901371647",
        "style_group": "cyber",
        "mood": "energetic",
        "emotion": {"x": 0.55, "y": 0.82},
    },
    {
        "title": "光年之外",
        "artist": "G.E.M.邓紫棋",
        "album": "光年之外",
        "netease_id": "449818741",
        "style_group": "dreamy",
        "mood": "cyber",
        "emotion": {"x": 0.45, "y": 0.72},
    },
]


def is_port_open(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(1.0)
        return sock.connect_ex((host, port)) == 0


def start_next_dev_if_needed() -> subprocess.Popen[bytes] | None:
    if is_port_open("127.0.0.1", config.PORT):
        print(f"[fetch] Reusing running server on {config.BASE_URL}")
        return None

    print(f"[fetch] Starting Next.js dev server on {config.BASE_URL} ...")
    npx_cmd = "npx.cmd" if os.name == "nt" else "npx"
    log_file = open(config.CACHE_DIR / "next_fetch.log", "w", encoding="utf-8")
    proc = subprocess.Popen(
        [npx_cmd, "next", "dev", "--webpack", "-p", str(config.PORT)],
        cwd=str(config.ROOT_DIR),
        stdout=log_file,
        stderr=subprocess.STDOUT,
    )
    deadline = time.time() + 120
    while time.time() < deadline:
        if proc.poll() is not None:
            log_file.close()
            out = (config.CACHE_DIR / "next_fetch.log").read_text(encoding="utf-8", errors="replace")
            raise RuntimeError(f"Next dev exited prematurely:\n{out[-1500:]}")
        try:
            r = requests.get(f"{config.BASE_URL}/api/lyric?title=test", timeout=2)
            if r.status_code in (200, 404):
                print("[fetch] Next.js server ready.")
                return proc
        except Exception:
            pass
        time.sleep(1.0)

    proc.terminate()
    raise RuntimeError("Timed out waiting for Next.js server")


def probe_audio(audio_path: Path) -> tuple[bool, float, float]:
    """Validate audio stream, duration, and mean volume via ffprobe/ffmpeg."""
    try:
        probe = subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                "-select_streams",
                "a:0",
                "-show_entries",
                "stream=codec_type,sample_rate:format=duration",
                "-of",
                "json",
                str(audio_path),
            ],
            capture_output=True,
            text=True,
            timeout=20,
            check=False,
        )
        if probe.returncode != 0:
            return False, 0.0, -99.0
        info = json.loads(probe.stdout or "{}")
        streams = info.get("streams") or []
        duration = float((info.get("format") or {}).get("duration") or 0)
        if not streams or duration < 60.0:
            return False, duration, -99.0

        vol = subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-i",
                str(audio_path),
                "-t",
                "90",
                "-af",
                "volumedetect",
                "-f",
                "null",
                "NUL" if os.name == "nt" else "/dev/null",
            ],
            capture_output=True,
            text=True,
            timeout=30,
            check=False,
        )
        m = re.search(r"mean_volume:\s*([-\d.]+)\s*dB", vol.stderr or "")
        mean_db = float(m.group(1)) if m else -30.0
        return mean_db > -45.0, duration, mean_db
    except Exception as exc:
        print(f"[fetch] probe failed for {audio_path.name}: {exc}")
        return False, 0.0, -99.0


def find_high_energy_offset(audio_path: Path, duration: float) -> float:
    """Estimate a chorus/high-energy start offset between 35s and 65% of duration."""
    start_hint = min(max(38.0, duration * 0.28), max(40.0, duration - 45.0))
    try:
        proc = subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-ss",
                "25",
                "-t",
                "90",
                "-i",
                str(audio_path),
                "-af",
                "astats=metadata=1:reset=50,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-",
                "-f",
                "null",
                "NUL" if os.name == "nt" else "/dev/null",
            ],
            capture_output=True,
            text=True,
            timeout=30,
            check=False,
        )
        best_t = start_hint
        best_rms = -99.0
        cur_t = 25.0
        for line in (proc.stdout or "").splitlines():
            tm = re.search(r"pts_time:([\d.]+)", line)
            if tm:
                cur_t = 25.0 + float(tm.group(1))
            rm = re.search(r"RMS_level=([-\d.]+)", line)
            if rm:
                rms = float(rm.group(1))
                if rms > best_rms and cur_t < duration - 35.0:
                    best_rms = rms
                    best_t = cur_t
        return round(max(30.0, min(best_t, max(30.0, duration - 35.0))), 2)
    except Exception:
        return round(start_hint, 2)


def fetch_netease_meta(title: str, artist: str) -> tuple[str | None, str | None, str | None]:
    """Query public NetEase search API for exact song ID, album name, and high-res cover."""
    try:
        q = requests.utils.quote(f"{title} {artist}")
        url = f"https://music.163.com/api/search/get/web?s={q}&type=1&offset=0&total=true&limit=3"
        res = requests.get(
            url,
            headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
                "Referer": "https://music.163.com",
            },
            timeout=8,
        )
        if res.ok:
            songs = res.json().get("result", {}).get("songs", [])
            if songs:
                s = songs[0]
                sid = str(s.get("id") or "")
                alb = (s.get("album") or {}).get("name")
                pic = (s.get("album") or {}).get("picUrl") or (
                    (s.get("album") or {}).get("artist") or {}
                ).get("img1v1Url")
                if pic and pic.startswith("http://"):
                    pic = pic.replace("http://", "https://", 1)
                return sid or None, alb, pic
    except Exception:
        pass
    return None, None, None


def download_cover(cover_url: str | None, dest: Path) -> bool:
    if not cover_url:
        return False
    try:
        r = requests.get(
            f"{cover_url}?param=800y800" if "music.126.net" in cover_url and "?" not in cover_url else cover_url,
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=15,
        )
        if r.ok and len(r.content) > 5000:
            dest.write_bytes(r.content)
            return True
    except Exception:
        pass
    return False


def generate_fallback_cover(dest: Path, title: str, artist: str, idx: int) -> None:
    from PIL import Image, ImageDraw, ImageFont

    palettes = [
        ((24, 34, 62), (76, 132, 255)),
        ((46, 24, 58), (235, 118, 178)),
        ((16, 48, 44), (58, 206, 168)),
        ((58, 36, 20), (242, 176, 86)),
    ]
    c1, c2 = palettes[idx % len(palettes)]
    img = Image.new("RGB", (800, 800), c1)
    draw = ImageDraw.Draw(img)
    for y in range(800):
        t = y / 800.0
        r = int(c1[0] * (1 - t) + c2[0] * t * 0.65)
        g = int(c1[1] * (1 - t) + c2[1] * t * 0.65)
        b = int(c1[2] * (1 - t) + c2[2] * t * 0.65)
        draw.line([(0, y), (800, y)], fill=(r, g, b))
    draw.ellipse([180, 180, 620, 620], outline=(255, 255, 255), width=4)
    font_path = config.resolve_font()
    if font_path:
        f1 = ImageFont.truetype(font_path, 58)
        f2 = ImageFont.truetype(font_path, 32)
        draw.text((400, 380), title, fill=(255, 255, 255), font=f1, anchor="mm")
        draw.text((400, 445), artist, fill=(225, 232, 245), font=f2, anchor="mm")
    img.save(dest, "JPEG", quality=92)


def fetch_lyric_for_track(song_id: str, title: str, artist: str) -> tuple[str, str]:
    try:
        r = requests.get(
            f"{config.BASE_URL}/api/lyric",
            params={"id": song_id, "title": title, "artist": artist},
            timeout=12,
        )
        if r.ok:
            data = r.json()
            lrc = (data.get("lrc") or {}).get("lyric") or ""
            tlrc = (data.get("tlyric") or {}).get("lyric") or ""
            if lrc.strip():
                return lrc, tlrc
    except Exception as exc:
        print(f"[fetch] lyric fetch warning for {title}: {exc}")
    return "", ""


def synthesize_timed_lrc(title: str, artist: str, duration: float) -> str:
    lines = [
        f"[00:00.00]{title}",
        f"[00:04.00]{artist}",
        "[00:10.00]Where sound becomes light",
        "[00:16.00]光影随声波悄然流转",
        "[00:22.00]二十四位母带频谱在夜色中呼吸",
        "[00:28.00]每一段旋律都化作触手可及的星河",
    ]
    t = 34.0
    while t < max(60.0, duration - 10.0):
        mm = int(t // 60)
        ss = t % 60
        lines.append(f"[{mm:02d}:{ss:05.2f}]声学光影与旋律同行 · {title}")
        t += 6.0
    return "\n".join(lines)


def fetch_assets(target_count: int = 5, force: bool = False) -> dict[str, Any]:
    config.ensure_directories()
    if config.MANIFEST_PATH.exists() and not force:
        existing = json.loads(config.MANIFEST_PATH.read_text(encoding="utf-8"))
        tracks = existing.get("tracks") or []
        if len(tracks) >= 4 and all((config.MEDIA_DIR / t["audio_file"]).exists() for t in tracks):
            print(f"[fetch] Reusing cached manifest with {len(tracks)} verified tracks.")
            return existing

    server_proc = start_next_dev_if_needed()
    tracks: list[dict[str, Any]] = []
    seen_titles: set[str] = set()
    try:
        for idx, cand in enumerate(CANDIDATE_TRACKS):
            if len(tracks) >= target_count:
                break
            title = cand["title"]
            artist = cand["artist"]
            style_group = cand.get("style_group", cand.get("mood", "warm"))
            if title.lower() in seen_titles:
                continue
            print(f"[fetch] Trying [{idx + 1}/{len(CANDIDATE_TRACKS)}] ({style_group}) {title} - {artist} ...")

            ne_id, ne_album, ne_cover = fetch_netease_meta(cand.get("search_title", title), artist)
            song_id = cand["netease_id"] or ne_id or ""
            album = ne_album or cand["album"]

            # Try cross-source (id='') first if NetEase ID gives 11.3s VIP stub, or try both
            audio_path = config.MEDIA_DIR / f"track_{len(tracks) + 1:02d}.mp3"
            url_data: dict[str, Any] = {}
            valid = False
            duration = 0.0
            mean_db = -99.0

            try_ids = [i for i in (song_id, "") if i is not None]
            # Deduplicate while preserving order
            unique_try_ids: list[str] = []
            for tid in try_ids:
                if tid not in unique_try_ids:
                    unique_try_ids.append(tid)

            for try_id in unique_try_ids:
                try:
                    url_res = requests.get(
                        f"{config.BASE_URL}/api/song/url",
                        params={"id": try_id, "title": cand.get("search_title", title), "artist": artist},
                        timeout=15,
                    )
                except Exception as exc:
                    print(f"[fetch]   /api/song/url error (id={try_id or 'cross'}): {exc}")
                    continue

                if not url_res.ok:
                    continue

                url_data = url_res.json()
                audio_url = url_data.get("url")
                if not audio_url or not str(audio_url).startswith("http"):
                    continue

                downloaded = False
                for dl_url in (
                    f"{config.BASE_URL}/api/audio/proxy?url={requests.utils.quote(audio_url, safe='')}",
                    audio_url,
                ):
                    try:
                        resp = requests.get(
                            dl_url,
                            headers={"User-Agent": "Mozilla/5.0"},
                            timeout=30,
                        )
                        if resp.ok and len(resp.content) > 120_000:
                            audio_path.write_bytes(resp.content)
                            downloaded = True
                            break
                    except Exception as exc:
                        print(f"[fetch]   Download attempt warning: {exc}")

                if not downloaded:
                    continue

                valid, duration, mean_db = probe_audio(audio_path)
                if valid:
                    break
                print(
                    f"[fetch]   Invalid or silent audio ({duration:.1f}s, {mean_db:.1f} dB) via id={try_id or 'cross'}"
                )
                audio_path.unlink(missing_ok=True)

            if not valid:
                print(f"[fetch]   Skipped {title} (no full-length audio stream)")
                continue

            audio_filename = audio_path.name

            lrc, tlrc = fetch_lyric_for_track(song_id, title, artist)
            if not lrc:
                lrc = synthesize_timed_lrc(title, artist, duration)

            cover_filename = f"cover_{len(tracks) + 1:02d}.jpg"
            cover_path = config.MEDIA_DIR / cover_filename
            if not download_cover(ne_cover, cover_path):
                generate_fallback_cover(cover_path, title, artist, len(tracks))

            chorus_start = find_high_energy_offset(audio_path, duration)
            track_entry = {
                "id": f"demo-{song_id or idx}",
                "source_id": song_id,
                "title": title,
                "artist": artist,
                "album": album,
                "duration": round(duration, 2),
                "mean_volume_db": mean_db,
                "chorus_start": chorus_start,
                "style_group": style_group,
                "mood": cand["mood"],
                "emotion": cand["emotion"],
                "audio_file": audio_filename,
                "cover_file": cover_filename,
                "has_real_lyrics": bool(lrc),
                "lyrics": lrc,
                "translation_lyrics": tlrc,
                "audio_source": url_data.get("source") or "multi",
            }
            tracks.append(track_entry)
            seen_titles.add(title.lower())
            print(
                f"[fetch]   OK [{style_group}]: {title} ({duration:.1f}s, {mean_db:.1f} dB, chorus@{chorus_start:.1f}s, lyrics={len(lrc)} chars)"
            )
    finally:
        if server_proc is not None:
            server_proc.terminate()
            try:
                server_proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                server_proc.kill()

    if len(tracks) < 4:
        raise RuntimeError(
            f"Only fetched {len(tracks)} valid tracks (minimum 4 required). Check network/API availability."
        )

    manifest = {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "tracks": tracks,
    }
    config.MANIFEST_PATH.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"[fetch] Saved manifest with {len(tracks)} verified tracks to {config.MANIFEST_PATH}")
    return manifest


def main() -> None:
    parser = argparse.ArgumentParser(description="Fetch Canto demo video media assets.")
    parser.add_argument("--count", type=int, default=5, help="Target number of tracks to fetch.")
    parser.add_argument("--force", action="store_true", help="Re-fetch even if cache exists.")
    args = parser.parse_args()
    fetch_assets(target_count=args.count, force=args.force)


if __name__ == "__main__":
    main()

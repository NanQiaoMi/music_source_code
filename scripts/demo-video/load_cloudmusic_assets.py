"""Extract 15 curated tracks, real embedded APIC album covers, and real LRC lyrics from D:\\CloudMusic."""

from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path
from typing import Any

from PIL import Image

import config

CLOUDMUSIC_DIR = Path(r"D:\CloudMusic")

CURATED_SPECS: list[dict[str, Any]] = [
    {
        "path": r"D:\CloudMusic\陈\旅行的意义 - 陈绮贞.mp3",
        "style_group": "poetic",
        "emotion": {"x": 0.18, "y": -0.18},
        "liner_note": "清澈木吉他漫过耳畔，像把沿途风声与未说出口的心事一并收进行囊。",
    },
    {
        "path": r"D:\CloudMusic\无上英勇 - 慕一.mp3",
        "style_group": "oriental",
        "emotion": {"x": 0.62, "y": 0.72},
        "liner_note": "东方管弦与战鼓交相辉映，泼墨般的宏阔声场正适合唤醒千里江山画卷。",
    },
    {
        "path": r"D:\CloudMusic\明天，你好 - 牛奶咖啡.mp3",
        "style_group": "poetic",
        "emotion": {"x": 0.36, "y": 0.12},
        "liner_note": "钢琴与弦乐在微光里缓缓铺陈，替所有成长中的微小怯懦留下一盏暖灯。",
    },
    {
        "path": r"D:\CloudMusic\陈\私奔到月球 - 五月天、陈绮贞.mp3",
        "style_group": "poetic",
        "emotion": {"x": 0.76, "y": 0.58},
        "liner_note": "轻快吉他和男女对唱勾勒出星夜出逃的浪漫弧线，连空气都透着甜意。",
    },
    {
        "path": r"D:\CloudMusic\陈\鱼 - 陈绮贞.mp3",
        "style_group": "poetic",
        "emotion": {"x": -0.22, "y": -0.28},
        "liner_note": "细密弦音缓缓洄游，在窒息与自由之间织就一场温柔却锋利的梦境。",
    },
    {
        "path": r"D:\CloudMusic\陈\我喜欢上你时的内心活动 - 陈绮贞.mp3",
        "style_group": "poetic",
        "emotion": {"x": 0.54, "y": -0.08},
        "liner_note": "少女心事随民谣轻声起伏，每一拍拨弦都像在笔记本边缘画下的小心愿。",
    },
    {
        "path": r"D:\CloudMusic\陈\太聪明 - 陈绮贞.mp3",
        "style_group": "poetic",
        "emotion": {"x": 0.42, "y": 0.22},
        "liner_note": "俏皮节奏裹着一丝笨拙坦诚，让清晨阳光般的民谣质感轻松漫开。",
    },
    {
        "path": r"D:\CloudMusic\void (super slowed) - ISQ.mp3",
        "style_group": "dreamy",
        "emotion": {"x": -0.42, "y": 0.34},
        "liner_note": "降速混响把低频推向深空边界，像在零重力星云里缓慢下潜漂浮。",
    },
    {
        "path": r"D:\CloudMusic\X-GALACTICO (Super Slowed) - Glichery、MXCCREE、DJ GL3CHEKY.mp3",
        "style_group": "dreamy",
        "emotion": {"x": -0.18, "y": 0.52},
        "liner_note": "拉长后的合成器脉冲带着宇宙尘埃感，每一下鼓点都在暗夜里泛起涟漪。",
    },
    {
        "path": r"D:\CloudMusic\EMPIRE (Slowed) - Ogryzek.mp3",
        "style_group": "dreamy",
        "emotion": {"x": 0.24, "y": 0.64},
        "liner_note": "厚重贝斯铺底配合失真旋律，勾勒出暗黑液态金属般的广袤声场。",
    },
    {
        "path": r"D:\CloudMusic\REVENGE (Super Slowed) - 1HXSX、wnorg17.mp3",
        "style_group": "dreamy",
        "emotion": {"x": -0.34, "y": 0.48},
        "liner_note": "低沉次声波缓缓推进，适合让极光幻影与流光星海随着低频一同呼吸。",
    },
    {
        "path": r"D:\CloudMusic\AVANGARD - LONOWN.mp3",
        "style_group": "cyber",
        "emotion": {"x": 0.48, "y": 0.88},
        "liner_note": "冷冽合成器琶音与锋利军鼓瞬间拉满未来战甲张力，能量密度直抵云端。",
    },
    {
        "path": r"D:\CloudMusic\AURA - Ogryzek.mp3",
        "style_group": "cyber",
        "emotion": {"x": 0.58, "y": 0.84},
        "liner_note": "高瞬态节奏切片干净利落，精准驱动赛博矩阵与频谱奇点的每一束脉冲。",
    },
    {
        "path": r"D:\CloudMusic\TOKYO DRIFT FUNK - Eternxlkz.mp3",
        "style_group": "cyber",
        "emotion": {"x": 0.72, "y": 0.90},
        "liner_note": "疾驰般的鼓点与标志性引擎质感交织，把深夜街头的霓虹速度感推到极致。",
    },
    {
        "path": r"D:\CloudMusic\Aria Math (Funk Remix) - Xlout、-Prey、Nateki.mp3",
        "style_group": "bass",
        "emotion": {"x": 0.64, "y": 0.86},
        "liner_note": "马林巴旋律重构出爆发力十足的律动峰值，完美引爆棱镜脉冲与引力奇点。",
    },
]


def _read_lrc(lrc_path: Path) -> str:
    if not lrc_path.exists():
        return "[00:00.00]纯音乐 · 无歌词\n"
    raw = lrc_path.read_bytes()
    for enc in ("utf-8-sig", "utf-8", "gb18030", "latin1"):
        try:
            text = raw.decode(enc)
            if text.strip():
                return text
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", errors="ignore")


def _probe_track(mp3_path: Path) -> dict[str, Any]:
    res = subprocess.run(
        [
            "ffprobe",
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_format",
            str(mp3_path),
        ],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    info = json.loads(res.stdout)
    fmt = info.get("format", {})
    tags = {k.lower(): v for k, v in fmt.get("tags", {}).items()}
    stem_parts = mp3_path.stem.rsplit(" - ", 1)
    fallback_title = stem_parts[0].strip()
    fallback_artist = stem_parts[1].strip() if len(stem_parts) > 1 else "未知歌手"
    return {
        "duration": float(fmt.get("duration") or 180.0),
        "title": (tags.get("title") or fallback_title).strip(),
        "artist": (tags.get("artist") or fallback_artist).strip(),
        "album": (tags.get("album") or fallback_title).strip(),
    }


def _detect_chorus_start(mp3_path: Path, duration: float) -> float:
    """Find highest-energy ~12s window via quick ffmpeg volume sampling, or fallback 35%."""
    if duration < 35.0:
        return max(5.0, duration * 0.25)
    try:
        candidates = [round(duration * r, 1) for r in (0.28, 0.42, 0.56, 0.68) if duration * r + 14 < duration]
        best_t = round(duration * 0.34, 1)
        best_vol = -99.0
        for t0 in candidates:
            res = subprocess.run(
                [
                    "ffmpeg",
                    "-hide_banner",
                    "-ss",
                    str(t0),
                    "-t",
                    "10",
                    "-i",
                    str(mp3_path),
                    "-af",
                    "volumedetect",
                    "-f",
                    "null",
                    "NUL",
                ],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="ignore",
            )
            m = re.search(r"mean_volume:\s*([-\d.]+)\s*dB", res.stderr)
            if m:
                vol = float(m.group(1))
                if vol > best_vol:
                    best_vol = vol
                    best_t = t0
        return best_t
    except Exception:
        return round(max(12.0, duration * 0.34), 1)


def _extract_embedded_cover(mp3_path: Path, out_jpg: Path) -> None:
    """Extract embedded ID3v2 APIC image via FFmpeg or direct ID3v2 APIC frame parser."""
    res = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(mp3_path),
            "-an",
            "-map",
            "0:v:0",
            "-frames:v",
            "1",
            "-q:v",
            "2",
            str(out_jpg),
        ],
        capture_output=True,
        text=True,
    )
    if res.returncode == 0 and out_jpg.exists() and out_jpg.stat().st_size > 1024:
        return

    # Some NetEase Cloud Music MP3s write APIC with an empty MIME string so FFmpeg skips 0:v:0.
    # Extract the embedded JPEG/PNG payload directly from the ID3v2 APIC frame bytes.
    data = mp3_path.read_bytes()
    if data[:3] == b"ID3":
        ver_major = data[3]
        raw_sz = data[6:10]
        tag_size = ((raw_sz[0] & 0x7F) << 21) | ((raw_sz[1] & 0x7F) << 14) | ((raw_sz[2] & 0x7F) << 7) | (raw_sz[3] & 0x7F)
        tag_bytes = data[: min(len(data), 10 + tag_size)]
    else:
        ver_major = 3
        tag_bytes = data[: 2 * 1024 * 1024]

    apic_idx = tag_bytes.find(b"APIC")
    if apic_idx < 0 or apic_idx + 10 >= len(tag_bytes):
        raise RuntimeError(f"No embedded APIC cover found in {mp3_path}")

    sz_bytes = tag_bytes[apic_idx + 4 : apic_idx + 8]
    if ver_major == 4:
        frame_size = ((sz_bytes[0] & 0x7F) << 21) | ((sz_bytes[1] & 0x7F) << 14) | ((sz_bytes[2] & 0x7F) << 7) | (sz_bytes[3] & 0x7F)
    else:
        frame_size = int.from_bytes(sz_bytes, "big")
    frame_end = min(len(tag_bytes), apic_idx + 10 + max(frame_size, 0))
    payload = tag_bytes[apic_idx + 10 : frame_end]

    png_sig = b"\x89PNG\r\n\x1a\n"
    jpg_sig = b"\xff\xd8\xff"
    p_png = payload.find(png_sig)
    p_jpg = payload.find(jpg_sig)
    candidates = [pos for pos in (p_png, p_jpg) if pos >= 0]
    if not candidates:
        raise RuntimeError(f"APIC frame in {mp3_path} does not contain valid PNG/JPEG image bytes")
    img_bytes = payload[min(candidates) :]
    from io import BytesIO

    with Image.open(BytesIO(img_bytes)) as im:
        im.convert("RGB").save(out_jpg, "JPEG", quality=92)


def main() -> None:
    config.ensure_directories()
    # Wipe stale placeholder media so zero fake files can linger
    for old in config.MEDIA_DIR.iterdir():
        if old.is_file():
            old.unlink()

    tracks_out: list[dict[str, Any]] = []
    for idx, spec in enumerate(CURATED_SPECS, start=1):
        src_mp3 = Path(spec["path"])
        if not src_mp3.exists():
            raise FileNotFoundError(f"Missing required CloudMusic file: {src_mp3}")

        audio_name = f"track_{idx:02d}.mp3"
        cover_name = f"cover_{idx:02d}.jpg"
        dst_mp3 = config.MEDIA_DIR / audio_name
        dst_cover = config.MEDIA_DIR / cover_name

        shutil.copy2(src_mp3, dst_mp3)

        # Extract genuine embedded album art (APIC)
        _extract_embedded_cover(dst_mp3, dst_cover)
        if not dst_cover.exists():
            raise RuntimeError(f"Failed to extract embedded cover from {src_mp3}")

        with Image.open(dst_cover) as im:
            w, h = im.size
            if w < 200 or h < 200:
                raise RuntimeError(f"Extracted cover too small ({w}x{h}) for {src_mp3}")
            # Normalize to square-friendly high-quality RGB JPEG for WebGL/Next Image
            im.convert("RGB").save(dst_cover, "JPEG", quality=92)

        meta = _probe_track(dst_mp3)
        lrc_text = _read_lrc(src_mp3.with_suffix(".lrc"))
        chorus = _detect_chorus_start(dst_mp3, meta["duration"])

        track_entry = {
            "id": f"cm-{idx:02d}",
            "title": meta["title"],
            "artist": meta["artist"],
            "album": meta["album"],
            "duration": round(meta["duration"], 2),
            "chorus_start": chorus,
            "audio_file": audio_name,
            "cover_file": cover_name,
            "lyrics": lrc_text,
            "style_group": spec["style_group"],
            "emotion": spec["emotion"],
            "liner_note": spec["liner_note"],
            "source_file": str(src_mp3),
        }
        tracks_out.append(track_entry)
        print(
            f"[cloudmusic] {idx:02d}/15: {meta['title']} - {meta['artist']} "
            f"| {w}x{h} cover | {meta['duration']:.1f}s | chorus@{chorus:.1f}s"
        )

    manifest = {
        "source_dir": str(CLOUDMUSIC_DIR),
        "count": len(tracks_out),
        "tracks": tracks_out,
    }
    config.MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[cloudmusic] Manifest saved to {config.MANIFEST_PATH}")


if __name__ == "__main__":
    main()

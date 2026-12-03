"""Compose final 2048x1280 60fps MP4 (real startup opening + real visualizers + Apple motion scenes)."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
import config  # noqa: E402
import render_cards_and_subs  # noqa: E402


def ffprobe_duration(media_path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(media_path),
        ],
        text=True,
    ).strip()
    return float(out)


def build_video_timeline(cards: dict[str, Path]) -> tuple[list[Path], list[dict[str, Any]], float]:
    """Assemble ordered video segments starting directly on ch01 real launch screen (no black intro card)."""
    segments: list[Path] = []
    chapter_offsets: list[dict[str, Any]] = []
    xfade_d = 0.35
    cursor = 0.0

    for ch in config.CHAPTERS:
        clip_path = config.CLIPS_DIR / f"{ch.id}.mp4"
        if not clip_path.exists():
            raise FileNotFoundError(f"Missing recorded chapter clip: {clip_path}")

        if ch.card_before and f"card_{ch.id}" in cards:
            card_p = cards[f"card_{ch.id}"]
            card_dur = ffprobe_duration(card_p)
            if not segments:
                segments.append(card_p)
                cursor = card_dur
            else:
                segments.append(card_p)
                cursor = cursor - xfade_d + card_dur

        clip_dur = ffprobe_duration(clip_path)
        clip_start = 0.0 if not segments else max(0.0, cursor - xfade_d)
        segments.append(clip_path)
        chapter_offsets.append(
            {
                "chapter_id": ch.id,
                "start": clip_start,
                "duration": clip_dur,
                "end": clip_start + clip_dur,
            }
        )
        cursor = clip_start + clip_dur

    total_dur = cursor
    return segments, chapter_offsets, total_dur


def stitch_video_with_xfade(segments: list[Path], out_video_only: Path) -> None:
    """Stitch all segment MP4s smoothly with 0.35s xfade transitions + clean closing fade-out."""
    xfade_d = 0.35
    durations = [ffprobe_duration(p) for p in segments]
    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error"]
    for p in segments:
        cmd.extend(["-i", str(p)])

    filter_parts: list[str] = []
    for i in range(len(segments)):
        filter_parts.append(f"[{i}:v]fps={config.FPS},settb=AVTB,format=yuv420p[v{i}]")

    cur_label = "[v0]"
    cur_dur = durations[0]
    for i in range(1, len(segments)):
        offset = max(0.0, cur_dur - xfade_d)
        next_label = f"[vx{i}]" if i < len(segments) - 1 else "[vxfade]"
        filter_parts.append(
            f"{cur_label}[v{i}]xfade=transition=fade:duration={xfade_d:.2f}:offset={offset:.3f}{next_label}"
        )
        cur_label = next_label
        cur_dur = offset + durations[i]

    fade_st = max(1.0, cur_dur - 0.9)
    filter_parts.append(f"[vxfade]fade=t=out:st={fade_st:.2f}:d=0.90[vout]")

    cmd.extend(
        [
            "-filter_complex",
            ";".join(filter_parts),
            "-map",
            "[vout]",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "16",
            "-pix_fmt",
            "yuv420p",
            "-r",
            str(config.FPS),
            str(out_video_only),
        ]
    )
    subprocess.run(cmd, check=True)


def _pick_track_by_style(tracks: list[dict[str, Any]], style: str, exclude_files: set[str] | None = None) -> dict[str, Any]:
    excluded = exclude_files or set()
    for t in tracks:
        if t.get("style_group") == style and t["audio_file"] not in excluded:
            return t
    for t in tracks:
        if t.get("style_group") == style:
            return t
    for t in tracks:
        if t["audio_file"] not in excluded:
            return t
    return tracks[0]


def build_audio_soundtrack(
    total_duration: float,
    chapter_offsets: list[dict[str, Any]],
    out_audio_wav: Path,
) -> None:
    """Create a style-matched crossfaded soundtrack exclusively from real D:\\CloudMusic tracks."""
    manifest = json.loads(config.MANIFEST_PATH.read_text(encoding="utf-8"))
    tracks = manifest["tracks"]
    off_map = {c["chapter_id"]: c for c in chapter_offsets}

    ch03 = off_map.get("ch03")
    ch04 = off_map.get("ch04")
    fade_d = 2.0

    # Movements: Poetic (ch01-ch02) -> Oriental (ch03 01-04) -> Dreamy (ch03 05-08) -> Cyber (ch03 09-12) -> Bass (ch03 13-14 + ch04) -> Poetic/Dreamy Finale (ch05-ch08)
    if ch03 and ch04:
        t1_end = ch03["start"] + 21.0
        t2_end = ch03["start"] + 41.5
        t3_end = ch03["start"] + 63.5
        t4_end = ch04["end"]
        boundaries = [
            ("poetic", max(10.0, t1_end)),
            ("oriental", max(10.0, t2_end - t1_end)),
            ("dreamy", max(10.0, t3_end - t2_end)),
            ("cyber", max(10.0, t4_end - t3_end)),
            ("bass", max(10.0, (off_map["ch06"]["start"] if "ch06" in off_map else t4_end + 18.0) - t4_end)),
            ("poetic", max(10.0, total_duration - (off_map["ch06"]["start"] if "ch06" in off_map else t4_end + 18.0))),
        ]
    else:
        seg_len = total_duration / 4.0
        boundaries = [
            ("poetic", seg_len),
            ("oriental", seg_len),
            ("dreamy", seg_len),
            ("cyber", seg_len),
        ]

    used_files: set[str] = set()
    chosen_segs: list[tuple[dict[str, Any], float]] = []
    for idx, (style, dur_s) in enumerate(boundaries):
        t = _pick_track_by_style(tracks, style, exclude_files=used_files)
        used_files.add(t["audio_file"])
        eff_dur = dur_s + (fade_d if idx < len(boundaries) - 1 else 0.5)
        chosen_segs.append((t, eff_dur))

    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error"]
    filter_parts: list[str] = []

    for i, (t, seg_dur) in enumerate(chosen_segs):
        audio_path = config.MEDIA_DIR / t["audio_file"]
        dur = float(t["duration"])
        chorus = float(t.get("chorus_start", 38.0))
        start_s = max(8.0, min(chorus - 8.0, max(8.0, dur - seg_dur - 2.0)))
        take_s = min(seg_dur + 1.0, max(12.0, dur - start_s))
        cmd.extend(["-ss", f"{start_s:.2f}", "-t", f"{take_s:.2f}", "-i", str(audio_path)])
        filter_parts.append(
            f"[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo,"
            f"aloop=loop=-1:size=48000*300,atrim=duration={seg_dur:.3f},"
            f"asetpts=PTS-STARTPTS[a{i}]"
        )

    cur_a = "[a0]"
    for i in range(1, len(chosen_segs)):
        out_lbl = f"[ax{i}]" if i < len(chosen_segs) - 1 else "[amix]"
        filter_parts.append(f"{cur_a}[a{i}]acrossfade=d={fade_d:.2f}:c1=tri:c2=tri{out_lbl}")
        cur_a = out_lbl

    if len(chosen_segs) == 1:
        filter_parts.append("[a0]anull[amix]")

    fade_out_st = max(1.0, total_duration - 2.8)
    filter_parts.append(
        f"[amix]atrim=duration={total_duration:.3f},"
        f"afade=t=in:st=0:d=1.0,afade=t=out:st={fade_out_st:.2f}:d=2.8,"
        f"loudnorm=I=-14:TP=-1.5:LRA=11[afinal]"
    )

    cmd.extend(
        [
            "-filter_complex",
            ";".join(filter_parts),
            "-map",
            "[afinal]",
            "-c:a",
            "pcm_s16le",
            str(out_audio_wav),
        ]
    )
    subprocess.run(cmd, check=True)


def _find_sub_sample(chapter_id: str, off_map: dict[str, Any], keyword: str, ratio: float = 0.55, fallback_offset: float = 2.0) -> float:
    ch = off_map[chapter_id]
    subs_path = config.CLIPS_DIR / f"{chapter_id}_subs.json"
    if subs_path.exists():
        cues = json.loads(subs_path.read_text(encoding="utf-8"))
        for cue in cues:
            if keyword in cue.get("title", ""):
                s = float(cue["start"])
                e = float(cue["end"])
                return ch["start"] + s + (e - s) * ratio
    return ch["start"] + fallback_offset


def generate_verification_contact_sheet(final_mp4: Path, chapter_offsets: list[dict[str, Any]]) -> Path:
    """Extract 24 representative frames (Launch, Stage+AI, Shelf, Lyrics, 14 Visualizers, 4 Motion Scenes)."""
    sample_points: list[tuple[str, float]] = []
    off_map = {c["chapter_id"]: c for c in chapter_offsets}

    if "ch01" in off_map:
        sample_points.append(("Ch01 · 实机启动页", _find_sub_sample("ch01", off_map, "启动", 0.72, 3.5)))
        sample_points.append(("Ch01 · 真实专辑流", _find_sub_sample("ch01", off_map, "Cover Flow", 0.55, 8.0)))
        sample_points.append(("Ch01 · 液态导航岛", _find_sub_sample("ch01", off_map, "导航岛", 0.55, 14.0)))
    if "ch02" in off_map:
        sample_points.append(("Ch02 · 舞台&AI短评", _find_sub_sample("ch02", off_map, "沉浸播放舞台", 0.5, 4.0)))
        sample_points.append(("Ch02 · 3D唱片架", _find_sub_sample("ch02", off_map, "Side Cascade", 0.55, 18.0)))
        sample_points.append(("Ch02 · 全屏歌词", _find_sub_sample("ch02", off_map, "全屏沉浸歌词", 0.45, 25.0)))

    # All 14 visualizers from ch03
    if "ch03" in off_map:
        for idx, (_eid, cname, _desc, _dur) in enumerate(config.VISUALIZER_EFFECTS):
            ts_vis = _find_sub_sample("ch03", off_map, f"可视化 {idx + 1:02d}/14", 0.55, 2.5 + idx * 5.0)
            sample_points.append((f"Vis{idx + 1:02d} · {cname}", ts_vis))

    if "ch04" in off_map:
        sample_points.append(("Ch04 · DSP声学动画", off_map["ch04"]["start"] + 6.0))
    if "ch05" in off_map:
        sample_points.append(("Ch05 · 情绪与AI动画", off_map["ch05"]["start"] + 8.0))
    if "ch06" in off_map:
        sample_points.append(("Ch06 · 多源数据动画", off_map["ch06"]["start"] + 10.0))
    if "ch07" in off_map:
        sample_points.append(("Ch07 · 手势与海报动画", off_map["ch07"]["start"] + 7.5))

    sample_points = sample_points[:24]
    cols, rows = 4, 6
    cell_w, cell_h = 512, 320
    sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), (12, 13, 18))
    draw = ImageDraw.Draw(sheet)
    font_path = config.resolve_font()
    font = ImageFont.truetype(font_path, 20) if font_path else ImageFont.load_default()

    tmp_frame = config.CACHE_DIR / "_tmp_verify.jpg"
    for idx, (label, ts) in enumerate(sample_points):
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-hide_banner",
                "-loglevel",
                "error",
                "-ss",
                f"{ts:.2f}",
                "-i",
                str(final_mp4),
                "-frames:v",
                "1",
                "-vf",
                f"scale={cell_w}:{cell_h}",
                str(tmp_frame),
            ],
            check=True,
        )
        tile = Image.open(tmp_frame).convert("RGB")
        c = idx % cols
        r = idx // cols
        x0, y0 = c * cell_w, r * cell_h
        sheet.paste(tile, (x0, y0))
        draw.rectangle([x0 + 8, y0 + cell_h - 34, x0 + 258, y0 + cell_h - 6], fill=(10, 12, 18))
        draw.text((x0 + 16, y0 + cell_h - 28), label, fill=(255, 255, 255), font=font)

    tmp_frame.unlink(missing_ok=True)
    sheet.save(config.CONTACT_SHEET_PATH, "PNG")
    return config.CONTACT_SHEET_PATH


def compose_final() -> Path:
    config.ensure_directories()
    print("[compose] Rendering chapter divider cards ...")
    cards = render_cards_and_subs.render_all_cards()

    print("[compose] Building timeline ...")
    segments, chapter_offsets, total_dur = build_video_timeline(cards)
    print(f"[compose] Estimated final duration: {total_dur:.2f}s across {len(segments)} segments")

    ass_path = render_cards_and_subs.build_global_subtitles(chapter_offsets)
    video_only = config.CACHE_DIR / "_stitched_video.mp4"
    audio_wav = config.CACHE_DIR / "_soundtrack.wav"

    print("[compose] Stitching video transitions with FFmpeg ...")
    stitch_video_with_xfade(segments, video_only)

    print("[compose] Building crossfaded & loudnorm D:\\CloudMusic soundtrack ...")
    build_audio_soundtrack(ffprobe_duration(video_only), chapter_offsets, audio_wav)

    print("[compose] Burning top-center ASS subtitles & muxing final 16:10 60fps MP4 ...")
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(video_only),
            "-i",
            str(audio_wav),
            "-vf",
            f"ass={ass_path.name}",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "17",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "256k",
            "-ar",
            "48000",
            "-ac",
            "2",
            "-shortest",
            "-movflags",
            "+faststart",
            str(config.FINAL_VIDEO_PATH),
        ],
        cwd=str(config.CACHE_DIR),
        check=True,
    )

    # Save thumbnail from Ch08 closing finale scene
    off_map = {c["chapter_id"]: c for c in chapter_offsets}
    thumb_ts = off_map["ch08"]["start"] + 3.6 if "ch08" in off_map else max(1.0, total_dur - 3.0)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-ss",
            f"{thumb_ts:.2f}",
            "-i",
            str(config.FINAL_VIDEO_PATH),
            "-frames:v",
            "1",
            str(config.THUMBNAIL_PATH),
        ],
        check=True,
    )

    print("[compose] Generating 24-tile verification contact sheet ...")
    generate_verification_contact_sheet(config.FINAL_VIDEO_PATH, chapter_offsets)
    print(f"[compose] Done! Final video: {config.FINAL_VIDEO_PATH}")
    return config.FINAL_VIDEO_PATH


if __name__ == "__main__":
    compose_final()

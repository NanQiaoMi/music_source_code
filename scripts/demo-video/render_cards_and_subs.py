"""Render 2048x1280 (screen-matched) intro/chapter/outro cards & ASS subtitles."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFilter, ImageFont

import config


def _load_font(size: int, serif: bool = False) -> ImageFont.FreeTypeFont:
    candidates = config.SERIF_FONT_CANDIDATES if serif else config.FONT_CANDIDATES
    path = config.resolve_font(candidates)
    if path:
        return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def _base_backdrop() -> Image.Image:
    w, h = config.WIDTH, config.HEIGHT
    img = Image.new("RGBA", (w, h), (7, 8, 12, 255))

    # Subtle ambient radial glow blobs matching Canto Apple Liquid Glass aesthetic
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse(
        [int(w * 0.08), int(h * 0.05), int(w * 0.56), int(h * 0.65)],
        fill=(41, 151, 255, 36),
    )
    gd.ellipse(
        [int(w * 0.48), int(h * 0.28), int(w * 0.96), int(h * 0.95)],
        fill=(175, 82, 222, 30),
    )
    gd.ellipse(
        [int(w * 0.28), int(h * 0.50), int(w * 0.72), int(h * 1.05)],
        fill=(245, 178, 92, 22),
    )
    glow = glow.filter(ImageFilter.GaussianBlur(radius=int(w * 0.09)))
    img = Image.alpha_composite(img, glow)

    # Fine subtle concentric astrolabe rings
    ov = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    cx, cy = w // 2, h // 2
    for rad, alpha in ((int(h * 0.28), 20), (int(h * 0.42), 14), (int(h * 0.56), 10)):
        od.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], outline=(255, 255, 255, alpha), width=2)
    img = Image.alpha_composite(img, ov)
    return img


def _render_png_to_mp4(png_path: Path, mp4_path: Path, duration: float, fade_in: float = 0.4, fade_out: float = 0.4) -> None:
    vf = (
        f"scale={config.WIDTH}:{config.HEIGHT}:flags=lanczos,"
        f"fade=t=in:st=0:d={fade_in:.2f},fade=t=out:st={max(0.1, duration - fade_out):.2f}:d={fade_out:.2f},"
        f"format=yuv420p"
    )
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-loop",
            "1",
            "-framerate",
            str(config.FPS),
            "-t",
            f"{duration:.2f}",
            "-i",
            str(png_path),
            "-vf",
            vf,
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "16",
            "-movflags",
            "+faststart",
            str(mp4_path),
        ],
        check=True,
    )


def _draw_glass_rect(
    base: Image.Image,
    box: list[int],
    radius: int,
    fill: tuple[int, int, int, int] = (20, 24, 34, 180),
    outline: tuple[int, int, int, int] = (255, 255, 255, 48),
    width: int = 2,
) -> Image.Image:
    ov = Image.new("RGBA", base.size, (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    od.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)
    return Image.alpha_composite(base, ov)


def render_intro_card() -> Path:
    config.ensure_directories()
    w, h = config.WIDTH, config.HEIGHT
    img = _base_backdrop()

    cx, cy = w // 2, h // 2
    # Glass pill badge (composite RGBA properly!)
    badge_font = _load_font(int(h * 0.020))
    pill_w, pill_h = int(w * 0.36), int(h * 0.048)
    pill_box = [cx - pill_w // 2, int(cy - h * 0.18), cx + pill_w // 2, int(cy - h * 0.18) + pill_h]
    img = _draw_glass_rect(img, pill_box, radius=pill_h // 2, fill=(24, 32, 48, 180), outline=(140, 190, 255, 70), width=1)
    draw = ImageDraw.Draw(img)
    draw.text((cx, pill_box[1] + pill_h // 2), "REAL-TIME AUDIO WORKSTATION · 实机演示", fill=(210, 228, 255, 240), font=badge_font, anchor="mm")

    # Main brand wordmark
    title_font = _load_font(int(h * 0.11), serif=True)
    sub_font = _load_font(int(h * 0.032))
    meta_font = _load_font(int(h * 0.022))

    draw.text((cx, int(cy - h * 0.03)), "Canto", fill=(255, 255, 255, 250), font=title_font, anchor="mm")
    draw.text((cx, int(cy + h * 0.08)), "Where sound becomes light.", fill=(245, 212, 148, 235), font=sub_font, anchor="mm")
    draw.text(
        (cx, int(cy + h * 0.15)),
        "14 实时声学引擎  ·  30 段 EQ & 17 节点 DSP  ·  3D 空间唱片架  ·  AI 情绪矩阵",
        fill=(220, 228, 240, 200),
        font=meta_font,
        anchor="mm",
    )

    png_path = config.CARDS_DIR / "intro.png"
    mp4_path = config.CARDS_DIR / "intro.mp4"
    img.convert("RGB").save(png_path, "PNG")
    # Also save as clean thumbnail base
    img.convert("RGB").save(config.THUMBNAIL_PATH, "PNG")
    _render_png_to_mp4(png_path, mp4_path, duration=3.8, fade_in=0.5, fade_out=0.45)
    return mp4_path


def render_chapter_card(ch: config.ChapterMeta) -> Path:
    config.ensure_directories()
    w, h = config.WIDTH, config.HEIGHT
    img = _base_backdrop()

    cx, cy = w // 2, h // 2
    card_w, card_h = int(w * 0.64), int(h * 0.34)
    card_box = [cx - card_w // 2, cy - card_h // 2, cx + card_w // 2, cy + card_h // 2]
    img = _draw_glass_rect(
        img,
        card_box,
        radius=int(h * 0.03),
        fill=(18, 22, 32, 185),
        outline=(255, 255, 255, 52),
        width=2,
    )
    draw = ImageDraw.Draw(img)

    idx_font = _load_font(int(h * 0.022))
    title_font = _load_font(int(h * 0.058))
    tag_font = _load_font(int(h * 0.024))

    draw.text(
        (cx, int(cy - card_h * 0.28)),
        f"CHAPTER {ch.index}  ·  {ch.subtitle_en}",
        fill=(86, 178, 255, 245),
        font=idx_font,
        anchor="mm",
    )
    draw.text((cx, int(cy - card_h * 0.02)), ch.title, fill=(255, 255, 255, 250), font=title_font, anchor="mm")
    draw.text((cx, int(cy + card_h * 0.24)), ch.tagline, fill=(215, 222, 238, 200), font=tag_font, anchor="mm")

    png_path = config.CARDS_DIR / f"card_{ch.id}.png"
    mp4_path = config.CARDS_DIR / f"card_{ch.id}.mp4"
    img.convert("RGB").save(png_path, "PNG")
    _render_png_to_mp4(png_path, mp4_path, duration=1.5, fade_in=0.28, fade_out=0.28)
    return mp4_path


def render_outro_card() -> Path:
    config.ensure_directories()
    w, h = config.WIDTH, config.HEIGHT
    img = _base_backdrop()

    cx, _cy = w // 2, h // 2
    title_font = _load_font(int(h * 0.082), serif=True)
    sub_font = _load_font(int(h * 0.028))
    grid_title_font = _load_font(int(h * 0.030))
    grid_desc_font = _load_font(int(h * 0.019))

    cards = [
        ("14 实时声学引擎", "2048-FFT 60fps 粒子/水墨/流体"),
        ("30 段 EQ & 17 节点 DSP", "Biquad 滤波 · DSD 解码 · CUE 切割"),
        ("3D 空间唱片架 & 灵动岛", "Stage / Side 双模式 · 物理弹簧"),
        ("42 个功能面板 & AI", "情绪雷达 · AI 找歌 · 7 页签数据中枢"),
    ]
    box_w, box_h = int(w * 0.35), int(h * 0.14)
    gap_x, gap_y = int(w * 0.03), int(h * 0.035)
    start_x = cx - box_w - gap_x // 2
    start_y = int(h * 0.42)
    for i in range(len(cards)):
        col = i % 2
        row = i // 2
        x0 = start_x + col * (box_w + gap_x)
        y0 = start_y + row * (box_h + gap_y)
        img = _draw_glass_rect(
            img,
            [x0, y0, x0 + box_w, y0 + box_h],
            radius=int(h * 0.02),
            fill=(18, 22, 32, 185),
            outline=(255, 255, 255, 52),
            width=1,
        )

    draw = ImageDraw.Draw(img)
    draw.text((cx, int(h * 0.22)), "Canto", fill=(255, 255, 255, 250), font=title_font, anchor="mm")
    draw.text((cx, int(h * 0.31)), "Where sound becomes light.", fill=(245, 212, 148, 235), font=sub_font, anchor="mm")

    for i, (t, d) in enumerate(cards):
        col = i % 2
        row = i // 2
        x0 = start_x + col * (box_w + gap_x)
        y0 = start_y + row * (box_h + gap_y)
        draw.text((x0 + box_w // 2, y0 + int(box_h * 0.36)), t, fill=(255, 255, 255, 245), font=grid_title_font, anchor="mm")
        draw.text((x0 + box_w // 2, y0 + int(box_h * 0.70)), d, fill=(210, 220, 238, 195), font=grid_desc_font, anchor="mm")

    footer_font = _load_font(int(h * 0.020))
    draw.text(
        (cx, int(h * 0.85)),
        "Next.js 16 · React 19 · TypeScript · Three.js · Web Audio API · Electron 41",
        fill=(210, 220, 238, 165),
        font=footer_font,
        anchor="mm",
    )

    png_path = config.CARDS_DIR / "outro.png"
    mp4_path = config.CARDS_DIR / "outro.mp4"
    img.convert("RGB").save(png_path, "PNG")
    _render_png_to_mp4(png_path, mp4_path, duration=4.2, fade_in=0.45, fade_out=0.8)
    return mp4_path


def _ass_time(seconds: float) -> str:
    s = max(0.0, seconds)
    hh = int(s // 3600)
    mm = int((s % 3600) // 60)
    ss = int(s % 60)
    cs = int(round((s - int(s)) * 100))
    if cs >= 100:
        ss += 1
        cs -= 100
    return f"{hh}:{mm:02d}:{ss:02d}.{cs:02d}"


def build_global_subtitles(timeline_offsets: list[dict[str, Any]]) -> Path:
    """Merge per-chapter subtitle cues into one screen-scaled ASS file."""
    w, h = config.WIDTH, config.HEIGHT
    font_size_main = max(26, int(h * 0.026))
    font_size_sub = max(20, int(h * 0.019))
    margin_l = int(w * 0.045)
    margin_v = int(h * 0.055)

    header = f"""[Script Info]
Title: Canto Full Demo Subtitles
ScriptType: v4.00+
PlayResX: {w}
PlayResY: {h}
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: CantoPill,Microsoft YaHei UI,{font_size_main},&H00FFFFFF,&H000000FF,&H20000000,&HB012141C,-1,0,0,0,100,100,0.5,0,3,10,0,1,{margin_l},{margin_l},{margin_v + font_size_sub + 14},1
Style: CantoDetail,Microsoft YaHei UI,{font_size_sub},&H00DCE8FF,&H000000FF,&H20000000,&HB012141C,0,0,0,0,100,100,0.3,0,3,8,0,1,{margin_l},{margin_l},{margin_v},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    events: list[str] = []
    for entry in timeline_offsets:
        cid = entry["chapter_id"]
        offset = float(entry["start"])
        subs_file = config.CLIPS_DIR / f"{cid}_subs.json"
        if not subs_file.exists():
            continue
        cues = json.loads(subs_file.read_text(encoding="utf-8"))
        for cue in cues:
            st = _ass_time(offset + float(cue["start"]))
            et = _ass_time(offset + float(cue["end"]))
            title = str(cue["title"]).replace("\n", " ")
            detail = str(cue["detail"]).replace("\n", " ")
            events.append(f"Dialogue: 1,{st},{et},CantoPill,,0,0,0,,{{\\fad(180,180)}}{title}")
            events.append(f"Dialogue: 0,{st},{et},CantoDetail,,0,0,0,,{{\\fad(180,180)}}{detail}")

    config.SUBTITLES_ASS_PATH.write_text(header + "\n".join(events) + "\n", encoding="utf-8")
    return config.SUBTITLES_ASS_PATH


def render_all_cards() -> dict[str, Path]:
    paths: dict[str, Path] = {"intro": render_intro_card(), "outro": render_outro_card()}
    for ch in config.CHAPTERS:
        if ch.card_before:
            paths[f"card_{ch.id}"] = render_chapter_card(ch)
    return paths


if __name__ == "__main__":
    render_all_cards()
    print("[cards] Rendered all intro/chapter/outro cards.")

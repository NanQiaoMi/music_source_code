"""Configuration constants for the Canto 1080p60 full demo video pipeline."""

from __future__ import annotations

import ctypes
import os
from dataclasses import dataclass
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
SCRIPTS_DIR = Path(__file__).resolve().parent
CACHE_DIR = ROOT_DIR / ".demo-video-cache"
MEDIA_DIR = CACHE_DIR / "media"
CLIPS_DIR = CACHE_DIR / "clips"
CARDS_DIR = CACHE_DIR / "cards"
OUT_DIR = ROOT_DIR / "output" / "demo-video"


def detect_screen_dimensions() -> tuple[int, int]:
    """Detect current OS logical browser viewport size & aspect ratio (even dimensions)."""
    if os.name == "nt":
        try:
            user32 = ctypes.windll.user32
            # Do NOT call SetProcessDPIAware() so we match the browser's CSS logical viewport
            # (e.g. 2048x1280 at 1.25x scaling on a 2560x1600 16:10 display).
            w = int(user32.GetSystemMetrics(0))
            h = int(user32.GetSystemMetrics(1))
            if w >= 1024 and h >= 640:
                return w - (w % 2), h - (h % 2)
        except Exception:
            pass
    return 2048, 1280


WIDTH, HEIGHT = detect_screen_dimensions()
FPS = 60
PORT = 3025
BASE_URL = f"http://127.0.0.1:{PORT}"

FINAL_VIDEO_PATH = OUT_DIR / f"Canto-Full-Demo-{WIDTH}x{HEIGHT}-{FPS}fps.mp4"
THUMBNAIL_PATH = OUT_DIR / f"thumbnail-{WIDTH}x{HEIGHT}.png"
CONTACT_SHEET_PATH = OUT_DIR / "verification-contact-sheet.png"
SUBTITLES_ASS_PATH = CACHE_DIR / "final_subtitles.ass"
MANIFEST_PATH = MEDIA_DIR / "manifest.json"

CHROME_PATH = Path("C:/Program Files/Google/Chrome/Application/chrome.exe")

FONT_CANDIDATES = [
    Path("C:/Windows/Fonts/msyhbd.ttc"),
    Path("C:/Windows/Fonts/msyh.ttc"),
    Path("C:/Windows/Fonts/NotoSansSC-VF.ttf"),
    Path("C:/Windows/Fonts/Dengb.ttf"),
    Path("C:/Windows/Fonts/simhei.ttf"),
]

SERIF_FONT_CANDIDATES = [
    Path("C:/Windows/Fonts/NotoSerifSC-VF.ttf"),
    Path("C:/Windows/Fonts/msyhbd.ttc"),
    Path("C:/Windows/Fonts/msyh.ttc"),
]


def resolve_font(candidates: list[Path] | None = None) -> str:
    pool = candidates or FONT_CANDIDATES
    for path in pool:
        if path.exists():
            return str(path)
    return ""


@dataclass(frozen=True)
class ChapterMeta:
    id: str
    index: str
    title: str
    subtitle_en: str
    tagline: str
    target_seconds: int
    card_before: bool = True


CHAPTERS: list[ChapterMeta] = [
    ChapterMeta(
        id="ch01",
        index="01",
        title="序幕与首页全景",
        subtitle_en="HOME PANORAMA & LIQUID GLASS",
        tagline="Apple 极简时钟 · 3D 黑胶 Cover Flow · 液态玻璃导航岛",
        target_seconds=16,
        card_before=False,
    ),
    ChapterMeta(
        id="ch02",
        index="02",
        title="沉浸播放舞台与灵动岛",
        subtitle_en="IMMERSIVE STAGE & DYNAMIC ISLAND",
        tagline="3D 光晕舞台 · 4 级渐进灵动岛 · 皮肤切换与 AI 乐评",
        target_seconds=32,
    ),
    ChapterMeta(
        id="ch03",
        index="03",
        title="3D 空间唱片架",
        subtitle_en="MINERADIO 3D SPATIAL SHELF",
        tagline="Stage 环形剧场 · 55° 侧透瀑布 · 实时 Tracklist 切歌",
        target_seconds=22,
    ),
    ChapterMeta(
        id="ch04",
        index="04",
        title="全屏歌词与高定海报工坊",
        subtitle_en="TRILINGUAL LYRICS & POSTER STUDIO",
        tagline="逐字卡拉OK · 桌面悬浮歌词 · Fabric 4K 海报工坊",
        target_seconds=32,
    ),
    ChapterMeta(
        id="ch05",
        index="05",
        title="14 套实时声学可视化巡礼",
        subtitle_en="14 LIVE ACOUSTIC VISUALIZERS",
        tagline="2048-FFT 实时频谱驱动 · 450ms 交叉淡入 · 参数调校与录屏",
        target_seconds=78,
    ),
    ChapterMeta(
        id="ch06",
        index="06",
        title="声学 DSP 与专业音频工坊",
        subtitle_en="30-BAND EQ & PRO AUDIO SUITE",
        tagline="30 段均衡器 · 17 节点音效 · 格式/DSD 转换 · CUE 切割与指纹",
        target_seconds=36,
    ),
    ChapterMeta(
        id="ch07",
        index="07",
        title="2D 情绪矩阵与 AI 音乐智能",
        subtitle_en="EMOTION RADAR & AI MUSIC AGENT",
        tagline="四象限情绪雷达 · AI 找歌助手 · 听歌基因与成就系统",
        target_seconds=34,
    ),
    ChapterMeta(
        id="ch08",
        index="08",
        title="多源生态与曲库数据中枢",
        subtitle_en="MULTI-SOURCE MATRIX & DATA HUB",
        tagline="全网多音源自动降级 · 7 大页签数据中枢 · 本地导入与健康巡检",
        target_seconds=36,
    ),
    ChapterMeta(
        id="ch09",
        index="09",
        title="隔空手势与系统调校",
        subtitle_en="AIR GESTURES & SYSTEM TUNING",
        tagline="MediaPipe 隔空手势反馈 · 视觉主题 · 快捷键与睡眠定时",
        target_seconds=18,
    ),
    ChapterMeta(
        id="ch10",
        index="10",
        title="尾声收官",
        subtitle_en="WHERE SOUND BECOMES LIGHT",
        tagline="声音化作光影 · Canto 全功能实机演示",
        target_seconds=10,
        card_before=False,
    ),
]


VISUALIZER_EFFECTS: list[tuple[str, str, str, float]] = [
    ("cinematicLyricDrift", "温光浮字", "手写水彩诗笺 · 实时歌词墨迹漫游", 7.0),
    ("orientalLandscape", "青绿千里", "层峦叠翠 · 低频能量驱动山脉起伏", 5.0),
    ("cinematicOrientalInk", "千里江山", "星月水墨 · 倒影波光与竖排书法意境", 5.0),
    ("cinematicSilkAurora", "流金丝绸", "流场速度雕塑 · 随声浪舞动的金色绸缎", 5.0),
    ("spatialMesh", "流光幻境", "氛围色彩弥散 · 与封面色调实时共振", 5.0),
    ("organicFluid", "生命流体", "流体光谱丝带 · 环绕中心黑胶脉冲扩散", 5.0),
    ("auroraWave", "极光幻影", "极坐标径向频谱 · 几何星环声浪爆发", 5.0),
    ("nebulaField", "星海漫游", "深空星核跃迁 · 低音驱动地平线纵深", 5.0),
    ("spectrumRing", "频谱奇点", "高精度径向频谱环 · 战术级声学准星", 6.0),
    ("cyberpunkParticles", "神经之网", "数千电荷粒子 · 瞬态脉冲点亮星图连线", 6.0),
    ("vinylGroove", "量子空间", "光学碟片质感 · 量子总线与微距光轨", 6.0),
    ("cyberMatrix", "赛博矩阵", "高频字符瀑布 · 色散闪光与系统监测HUD", 6.0),
    ("prismPulse", "棱镜脉冲", "旋转晶体线框 · 鼓点触发多棱折射光束", 4.5),
    ("gravitationalField", "重力场（隐藏彩蛋）", "引力奇点扭曲星轨 · 实时熵值演化", 5.0),
]


def ensure_directories() -> None:
    for d in (CACHE_DIR, MEDIA_DIR, CLIPS_DIR, CARDS_DIR, OUT_DIR):
        d.mkdir(parents=True, exist_ok=True)

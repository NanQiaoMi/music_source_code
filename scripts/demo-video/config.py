"""Configuration constants for the Canto v2 hybrid real + Apple motion-graphics demo pipeline."""

from __future__ import annotations

import ctypes
import os
from dataclasses import dataclass
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
SCRIPTS_DIR = Path(__file__).resolve().parent
MOTION_DIR = SCRIPTS_DIR / "motion_scenes"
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
            # Match CSS logical viewport (e.g. 2048x1280 at 1.25x scaling on 2560x1600 16:10 display)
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
    card_before: bool = False
    is_motion_scene: bool = False


CHAPTERS: list[ChapterMeta] = [
    ChapterMeta(
        id="ch01",
        index="01",
        title="实机启动与主界面全景",
        subtitle_en="APP LAUNCH & LIQUID GLASS HOME",
        tagline="启动界面直接入镜 · 真实专辑黑胶 Cover Flow · 液态玻璃导航岛",
        target_seconds=18,
        card_before=False,
    ),
    ChapterMeta(
        id="ch02",
        index="02",
        title="3D 舞台 · 空间唱片架 · 全屏歌词",
        subtitle_en="3D STAGE, SPATIAL SHELF & LYRICS",
        tagline="真实唱片封面与 LRC 逐行律动 · 精准 AI 通感短评 · 55° 空间唱片架",
        target_seconds=32,
        card_before=False,
    ),
    ChapterMeta(
        id="ch03",
        index="03",
        title="14 套实时声学可视化巡礼",
        subtitle_en="14 LIVE ACOUSTIC VISUALIZERS",
        tagline="2048-FFT 实时频谱驱动 · 4 大曲风精准匹配 · 含隐藏重力场彩蛋",
        target_seconds=90,
        card_before=True,
    ),
    ChapterMeta(
        id="ch04",
        index="04",
        title="声学 DSP 与专业音频工坊",
        subtitle_en="30-BAND EQ & 17-NODE PRO AUDIO",
        tagline="30 段均衡曲线 · 17 节点信号流 · DSD/FLAC 转码 · CUE 切轨与声纹扫描",
        target_seconds=18,
        card_before=True,
        is_motion_scene=True,
    ),
    ChapterMeta(
        id="ch05",
        index="05",
        title="2D 情绪矩阵与 AI 音乐智能",
        subtitle_en="EMOTION RADAR & AI CURATOR",
        tagline="Valence × Energy 四象限雷达 · AI 找歌助手 · 听歌基因与成就徽章",
        target_seconds=19,
        card_before=False,
        is_motion_scene=True,
    ),
    ChapterMeta(
        id="ch06",
        index="06",
        title="多源生态与 7 页签数据中枢",
        subtitle_en="MULTI-SOURCE MATRIX & DATA HUB",
        tagline="5 通道自动熔断降级 · 全网聚搜/离线/歌单/本地导入/体检 7 大工作台",
        target_seconds=19,
        card_before=False,
        is_motion_scene=True,
    ),
    ChapterMeta(
        id="ch07",
        index="07",
        title="隔空手势 · 海报工坊 · 动态美学",
        subtitle_en="AIR GESTURES & OKLCH DESIGN SYSTEM",
        tagline="MediaPipe 21 关键点手势 · 4K 歌词海报 · OKLCH 动态配色与桌面歌词",
        target_seconds=18,
        card_before=False,
        is_motion_scene=True,
    ),
    ChapterMeta(
        id="ch08",
        index="08",
        title="声音化作光影 · Canto",
        subtitle_en="WHERE SOUND BECOMES LIGHT",
        tagline="真实唱片星环汇聚 · Next.js 16 + Web Audio + Electron 41",
        target_seconds=7,
        card_before=False,
        is_motion_scene=True,
    ),
]


VISUALIZER_EFFECTS: list[tuple[str, str, str, float]] = [
    ("cinematicLyricDrift", "温光浮字", "手写水彩诗笺 · 实时歌词墨迹漫游", 5.5),
    ("orientalLandscape", "青绿千里", "层峦叠翠 · 低频能量驱动山脉起伏", 5.0),
    ("cinematicOrientalInk", "千里江山", "星月水墨 · 倒影波光与竖排书法意境", 5.0),
    ("cinematicSilkAurora", "流金丝绸", "流场速度雕塑 · 随声浪舞动的金色绸缎", 5.0),
    ("spatialMesh", "流光幻境", "氛围色彩弥散 · 与真实专辑色调实时共振", 5.0),
    ("organicFluid", "生命流体", "流体光谱丝带 · 环绕真实黑胶脉冲扩散", 5.0),
    ("auroraWave", "极光幻影", "极坐标径向频谱 · 几何星环声浪爆发", 5.0),
    ("nebulaField", "星海漫游", "深空星核跃迁 · 低音驱动地平线纵深", 5.0),
    ("spectrumRing", "频谱奇点", "高精度径向频谱环 · 战术级声学准星", 5.5),
    ("cyberpunkParticles", "神经之网", "数千电荷粒子 · 瞬态脉冲点亮星图连线", 5.5),
    ("vinylGroove", "量子空间", "光学碟片质感 · 量子总线与微距光轨", 5.5),
    ("cyberMatrix", "赛博矩阵", "高频字符瀑布 · 色散闪光与系统监测 HUD", 5.5),
    ("prismPulse", "棱镜脉冲", "旋转晶体线框 · 鼓点触发多棱折射光束", 5.0),
    ("gravitationalField", "重力场（隐藏彩蛋）", "引力奇点扭曲星轨 · 实时熵值演化", 5.5),
]


def ensure_directories() -> None:
    for d in (CACHE_DIR, MEDIA_DIR, CLIPS_DIR, CARDS_DIR, OUT_DIR, MOTION_DIR):
        d.mkdir(parents=True, exist_ok=True)

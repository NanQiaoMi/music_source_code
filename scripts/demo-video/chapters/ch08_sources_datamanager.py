"""Chapter 08: Multi-Source Matrix, Account Center & 7-Tab Data Manager Hub."""

from __future__ import annotations

import config
from browser_helpers import ChapterRecorder


def run(rec: ChapterRecorder) -> None:
    page = rec.page
    rec.bridge("closeAllPanels")
    rec.bridge("setView", "home")
    bass_idx = rec.find_song_index_by_style("bass", 3)
    rec.ensure_playing(song_index=bass_idx, seek_sec=50.0)
    rec.wait(0.5)

    rec.prewarm_panels([
        "audioSourceManager",
        "accountCenter",
        "cloudMusic",
        "search",
        "libraryManager",
        "smartPlaylist",
        "offlineCache",
        "libraryHealth",
        "backupRestore",
        "history",
        "listeningHistory",
        "dataManager",
    ])
    rec.start()
    rec.mark_audio(bass_idx, 50.0)

    # 1. Source Management Matrix
    rec.mark_sub("全网多音源矩阵 · Source Matrix", "统一音源调度、自定义脚本扩展与自动节点熔断降级", 4.5)
    rec.bridge("openSourceModal")
    rec.wait(3.8)
    rec.bridge("closeSourceModal")
    rec.wait(0.3)

    # 2. Audio Source Manager, Account Center, Cloud Music
    for pid, title, detail, dur in [
        ("audioSourceManager", "音质与通道策略 · Audio Source Manager", "无损 / Hi-Res 母带直通优先级与失败兜底", 3.2),
        ("accountCenter", "多平台云端账号 · Account Center", "网易云 / QQ / 酷狗 / 酷我 / 汽水资产一键聚合", 3.4),
        ("cloudMusic", "云端曲库面板 · Cloud Music", "跨平台收藏歌单实时浏览与试听", 3.0),
    ]:
        rec.mark_sub(title, detail, dur)
        rec.bridge("openPanel", pid)
        rec.wait(dur)
        rec.bridge("closePanel", pid)
        rec.wait(0.25)

    # 3. Standalone /data-manager Hub (all 7 tabs)
    rec.mark_sub("曲库数据中枢 · Data Manager Hub", "独立全屏资产工作台：7 大核心功能页签一览", 13.5)
    rec.click_locator("a[href='/data-manager']", pause_after=1.2)
    try:
        page.wait_for_url("**/data-manager**", timeout=8000)
    except Exception:
        page.goto(f"{config.BASE_URL}/data-manager", wait_until="domcontentloaded")
    rec.wait(1.5)

    hub_tabs = [
        ("全网聚搜", "全网聚搜 · 多平台聚合检索与直链试听"),
        ("云端曲库", "云端曲库 · 同步云端歌单与喜欢列表"),
        ("离线下载", "离线下载 · 高速并发下载队列与管理"),
        ("歌单编排", "歌单编排 · 歌单分组拖拽与规则组织"),
        ("本地导入", "本地导入 · Web Worker 批量解析 ID3/FLAC 标签"),
        ("存储体检", "存储体检 · IndexedDB 配额诊断与一键清理"),
        ("全景看板", "全景看板 · 曲库总览、存储分布与活跃度"),
    ]
    for tab_label, sub_detail in hub_tabs:
        rec.mark_sub("数据中枢 · " + tab_label, sub_detail, 1.7)
        rec.click_locator(f"button:has-text('{tab_label}')", pause_after=1.35)

    # Return to home view
    rec.click_locator("button[title*='返回主播放器']", pause_after=1.0)
    try:
        page.wait_for_function("() => Boolean(window.__CANTO_DEMO__)", timeout=15000)
    except Exception:
        page.goto(config.BASE_URL, wait_until="domcontentloaded")
        page.wait_for_function("() => Boolean(window.__CANTO_DEMO__)", timeout=20000)
    rec.wait(0.6)

    # 4. Remaining library & search utility panels
    extra_panels = [
        ("search", "全局命令搜索 · Global Search", "⌘K 极速搜索曲目、歌手、歌词与功能命令", 2.4),
        ("libraryManager", "音乐库管理器 · Library Manager", "曲目元数据编辑与批量维护", 2.2),
        ("smartPlaylist", "智能播放列表 · Smart Playlist", "基于流派/BPM/情绪规则动态生成歌单", 2.2),
        ("offlineCache", "离线缓存管理 · Offline Cache", "高保真音频本地持久化与固定保护", 2.0),
        ("libraryHealth", "曲库健康检查 · Library Health", "扫描缺失封面、重复曲目与断链修复", 2.0),
        ("backupRestore", "备份与恢复 · Backup & Restore", "全量配置、歌单与听歌数据导出导入", 2.0),
        ("history", "近期播放 · History", "快速回溯最近播放记录", 1.8),
        ("listeningHistory", "听歌足迹统计 · Listening History", "时段分布与高频曲目排行榜", 2.0),
        ("dataManager", "中枢浮窗视图 · Data Hub Modal", "随时随地呼出完整资料库管理中枢", 2.0),
    ]
    for pid, title, detail, dur in extra_panels:
        rec.mark_sub(title, detail, dur)
        rec.bridge("openPanel", pid)
        rec.wait(dur)
        rec.bridge("closePanel", pid)
        rec.wait(0.2)

    rec.close_last_sub()
    rec.assert_healthy("ch08")

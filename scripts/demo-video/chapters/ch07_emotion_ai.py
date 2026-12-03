"""Chapter 07: 2D Emotion Radar Matrix, AI Music Agent, DNA Journal & Achievements."""

from __future__ import annotations

from browser_helpers import ChapterRecorder


def run(rec: ChapterRecorder) -> None:
    page = rec.page
    rec.bridge("closeAllPanels")
    rec.bridge("setView", "player")
    dreamy_idx = rec.find_song_index_by_style("dreamy", 1)
    rec.ensure_playing(song_index=dreamy_idx, seek_sec=45.0)
    rec.wait(0.6)

    rec.prewarm_panels([
        "aiAgent",
        "aiSettings",
        "dailyRecommendation",
        "dnaJournal",
        "listeningJournal",
        "statsAchievements",
        "instantMix",
        "smartMixSession",
        "smartRandom",
    ])
    rec.start()
    rec.mark_audio(dreamy_idx, 45.0)

    # 1. Interactive 2D GlassRadarWidget on PlayerView (top-left radar button)
    rec.mark_sub("2D 情绪偏好矩阵 · Emotion Radar", "Valence × Energy 四象限实时情绪映射与交互打标", 6.5)
    radar_btn = page.locator("div.fixed.top-24.left-8").first
    try:
        box = radar_btn.bounding_box()
        if box:
            rec.click_at(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, pause_after=1.4)
            cx = box["x"] + 120
            cy = box["y"] + 120
            rec.smooth_move(cx, cy)
            page.mouse.down()
            rec.smooth_move(cx + 42, cy - 36, steps=12)
            page.mouse.up()
            rec.wait(2.2)
            rec.click_at(box["x"] + 30, box["y"] + 30, pause_after=0.5)
    except Exception:
        rec.wait(3.5)

    # 2. AI Music Agent chat interaction
    rec.mark_sub("AI 找歌助手 · AI Music Agent", "自然语言理解情绪与场景，即时生成可播放歌单", 8.5)
    rec.bridge("openPanel", "aiAgent")
    rec.wait(1.0)
    input_loc = page.locator("textarea, input[placeholder*='问'], input[placeholder*='搜'], input[placeholder*='想听']").first
    try:
        if input_loc.is_visible(timeout=2000):
            box = input_loc.bounding_box()
            if box:
                rec.click_at(box["x"] + box["width"] * 0.4, box["y"] + box["height"] * 0.5, pause_after=0.2)
            input_loc.fill("推荐几首适合深夜专注听的治愈系歌曲")
            rec.wait(0.6)
            page.keyboard.press("Enter")
            rec.wait(3.8)
        else:
            rec.wait(3.5)
    except Exception:
        rec.wait(3.5)
    rec.bridge("closePanel", "aiAgent")
    rec.wait(0.3)

    # 3. Remaining AI, Discovery & Mix panels
    panels_seq = [
        ("aiSettings", "AI 引擎配置 · AI Settings", "支持 DeepSeek / SenseNova / Kimi / 本地模型通道切换", 3.0),
        ("dailyRecommendation", "AI 每日推荐 · Daily Picks", "结合播放时段与情绪坐标生成的每日精选", 3.0),
        ("dnaJournal", "听歌基因雷达 · Auditory DNA", "多维度曲风偏好雷达与年度听歌画像", 3.2),
        ("listeningJournal", "音乐日记 · Listening Journal", "按日记录听歌情绪轨迹与心情手记", 2.8),
        ("statsAchievements", "听歌成就殿堂 · Achievements", "累计聆听时长、连击天数与收藏徽章解锁", 3.0),
        ("instantMix", "即时混音 · Instant Mix", "一键基于当前曲目生成无缝衔接电台流", 2.4),
        ("smartMixSession", "智能混音会话 · Smart Mix", "动态能量曲线自动编排过渡序列", 2.4),
        ("smartRandom", "智能随机 · Smart Random", "融合热度与情绪相似度的防腻味随机引擎", 2.4),
    ]
    for pid, title, detail, dur in panels_seq:
        rec.mark_sub(title, detail, dur)
        rec.bridge("openPanel", pid)
        rec.wait(dur)
        rec.bridge("closePanel", pid)
        rec.wait(0.2)

    rec.close_last_sub()
    rec.assert_healthy("ch07")

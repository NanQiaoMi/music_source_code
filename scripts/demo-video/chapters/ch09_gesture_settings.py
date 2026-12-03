"""Chapter 09: Touchless Air Gestures HUD, Visual Themes, Sleep Timer, Shortcuts & Settings."""

from __future__ import annotations

from browser_helpers import ChapterRecorder


def run(rec: ChapterRecorder) -> None:
    rec.bridge("closeAllPanels")
    rec.bridge("setView", "home")
    oriental_idx = rec.find_song_index_by_style("oriental", 0)
    rec.ensure_playing(song_index=oriental_idx, seek_sec=70.0)
    rec.wait(0.5)

    rec.prewarm_panels(["visualSettings", "sleepTimer", "keyboardShortcuts", "settings"])
    rec.start()
    rec.mark_audio(oriental_idx, 70.0)

    # 1. Air Gesture Feedback & VirtualCursor HUD simulation (pure offline, zero webcam)
    rec.mark_sub("MediaPipe 隔空手势 · Air Gestures", "本地 21 关键点追踪 · 挥手切歌、捏合控音、零云端上传", 7.5)
    rec.bridge("triggerGestureFeedback", "cursor", {"x": 0.45, "y": 0.45, "pinching": False})
    rec.wait(0.8)
    rec.bridge("triggerGestureFeedback", "cursor", {"x": 0.62, "y": 0.38, "pinching": True})
    rec.bridge("triggerGestureFeedback", "toast", {"message": "隔空挥手：切换下一曲"})
    rec.wait(1.8)
    rec.bridge("triggerGestureFeedback", "volume", {"value": 0.86})
    rec.wait(1.8)
    rec.bridge("triggerGestureFeedback", "speed", {"value": 1.25})
    rec.wait(1.8)
    rec.bridge("triggerGestureFeedback", "clear")
    rec.wait(0.4)

    # 2. Visual Settings (switch theme dynamically)
    rec.mark_sub("视觉与主题系统 · Visual Settings", "多套 OKLCH 动态配色主题、背景模糊与流畅度调节", 4.5)
    rec.bridge("openPanel", "visualSettings")
    rec.wait(1.6)
    for theme_name in ("极光紫", "赛博蓝"):
        rec.click_locator(f"button:has-text('{theme_name}')", pause_after=1.1)
    rec.bridge("closePanel", "visualSettings")
    rec.wait(0.25)

    # 3. Sleep Timer, Keyboard Shortcuts, General Settings
    for pid, title, detail, dur in [
        ("sleepTimer", "睡眠定时 · Sleep Timer", "渐弱淡出倒计时，安心伴睡", 2.2),
        ("keyboardShortcuts", "全局快捷键表 · Shortcuts", "完整可自定义键盘指令体系", 2.4),
        ("settings", "系统偏好设置 · Preferences", "音效快捷开关、语言与全局播放控制", 2.6),
    ]:
        rec.mark_sub(title, detail, dur)
        rec.bridge("openPanel", pid)
        rec.wait(dur)
        rec.bridge("closePanel", pid)
        rec.wait(0.2)

    rec.close_last_sub()
    rec.assert_healthy("ch09")

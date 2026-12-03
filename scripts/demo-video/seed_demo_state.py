"""Offline demo state seeding & API route interception for Playwright."""

from __future__ import annotations

import json
import mimetypes
import re
import time
from pathlib import Path
from typing import Any

from playwright.sync_api import Page, Route

import config


def load_manifest() -> dict[str, Any]:
    if not config.MANIFEST_PATH.exists():
        raise FileNotFoundError(
            f"Missing media manifest at {config.MANIFEST_PATH}. Run fetch_demo_assets.py first."
        )
    return json.loads(config.MANIFEST_PATH.read_text(encoding="utf-8"))


def build_demo_songs(manifest: dict[str, Any]) -> list[dict[str, Any]]:
    style_priority = {"oriental": 0, "dreamy": 1, "cyber": 2, "bass": 3}
    real_tracks = sorted(
        manifest["tracks"],
        key=lambda t: (
            style_priority.get(t.get("style_group", ""), 9),
            -len(t.get("lyrics", "")),
        ),
    )
    now_ms = int(time.time() * 1000)

    # Curated catalog entries reusing verified local audio so Cover Flow, 3D Shelf,
    # Emotion Matrix, and Data Manager look rich and populated.
    extra_catalog = [
        ("光年之外", "G.E.M. 邓紫棋", "光年之外", {"x": 0.45, "y": 0.72}),
        ("告白气球", "周杰伦", "周杰伦的床边故事", {"x": 0.82, "y": 0.35}),
        ("平凡之路", "朴树", "猎户星座", {"x": -0.15, "y": -0.10}),
        ("夜空中最亮的星", "逃跑计划", "世界", {"x": 0.28, "y": 0.58}),
        ("大鱼", "周深", "大鱼海棠原声", {"x": -0.38, "y": -0.42}),
        ("后来", "刘若英", "我等你", {"x": -0.52, "y": -0.55}),
        ("如愿", "王菲", "我和我的父辈", {"x": 0.12, "y": -0.25}),
    ]

    songs: list[dict[str, Any]] = []
    for i, t in enumerate(real_tracks):
        songs.append(
            {
                "id": t["id"],
                "title": t["title"],
                "artist": t["artist"],
                "album": t["album"],
                "cover": f"/demo-media/{t['cover_file']}",
                "audioUrl": f"/demo-media/{t['audio_file']}",
                "duration": t["duration"],
                "source": "local",
                "format": "flac" if i == 0 else "mp3",
                "bitrate": 1411 if i == 0 else 320,
                "lyrics": t["lyrics"],
                "translationLyrics": t.get("translation_lyrics") or "",
                "addedAt": now_ms - i * 86_400_000,
                "playCount": 38 - i * 4,
                "emotion": t["emotion"],
                "style_group": t.get("style_group", t.get("mood", "warm")),
            }
        )

    for j, (title, artist, album, emo) in enumerate(extra_catalog):
        base = real_tracks[j % len(real_tracks)]
        idx = len(real_tracks) + j
        songs.append(
            {
                "id": f"demo-extra-{idx + 1}",
                "title": title,
                "artist": artist,
                "album": album,
                "cover": f"/demo-media/{base['cover_file']}",
                "audioUrl": f"/demo-media/{base['audio_file']}",
                "duration": base["duration"],
                "source": "local",
                "format": "mp3",
                "bitrate": 320,
                "lyrics": base["lyrics"],
                "translationLyrics": base.get("translation_lyrics") or "",
                "addedAt": now_ms - idx * 86_400_000,
                "playCount": max(3, 18 - j * 2),
                "emotion": emo,
                "style_group": base.get("style_group", "warm"),
            }
        )
    return songs


def build_local_storage_payload(songs: list[dict[str, Any]]) -> dict[str, str]:
    now_ms = int(time.time() * 1000)
    today_key = time.strftime("%Y-%m-%d")
    first_song = songs[0]

    # Slim queue/player payloads matching storageRegistry sanitization
    def slim(s: dict[str, Any]) -> dict[str, Any]:
        return {
            "id": s["id"],
            "title": s["title"],
            "artist": s["artist"],
            "album": s["album"],
            "duration": s["duration"],
            "cover": s["cover"],
            "source": s["source"],
            "audioUrl": s["audioUrl"],
            "format": s.get("format", "mp3"),
            "lyrics": s.get("lyrics", ""),
            "translationLyrics": s.get("translationLyrics", ""),
        }

    slim_songs = [slim(s) for s in songs]

    emotion_map = {s["id"]: s["emotion"] for s in songs}
    emotion_points = [
        {
            "id": s["id"],
            "title": s["title"],
            "artist": s["artist"],
            "x": s["emotion"]["x"],
            "y": s["emotion"]["y"],
            "color": "#2997ff",
            "playCount": s.get("playCount", 10),
        }
        for s in songs
    ]

    playlist_groups = [
        {
            "id": "grp-late-night",
            "name": "深夜声学漫游",
            "description": "Hi-Res 无损母带精选 · 适合开启流金丝绸与千里江山",
            "cover": songs[0]["cover"],
            "songIds": [s["id"] for s in songs[:5]],
            "createdAt": now_ms - 600_000_000,
        },
        {
            "id": "grp-high-energy",
            "name": "脉冲电音实验室",
            "description": "高瞬态律动 · 专为神经之网与频谱奇点调校",
            "cover": songs[1]["cover"],
            "songIds": [s["id"] for s in songs[2:8]],
            "createdAt": now_ms - 400_000_000,
        },
        {
            "id": "grp-oriental",
            "name": "青绿东方诗笺",
            "description": "国风器乐与抒情人声 · 匹配温光浮字手写画布",
            "cover": songs[2]["cover"],
            "songIds": [s["id"] for s in songs[1:6]],
            "createdAt": now_ms - 200_000_000,
        },
    ]

    cloud_playlists = [
        {
            "id": "cloud-fav-01",
            "name": "Canto 工作室私人珍藏",
            "coverImgUrl": songs[0]["cover"],
            "trackCount": len(songs),
            "playCount": 12480,
            "isHeart": True,
            "source": "netease",
            "description": "年度高频循环无损曲库",
        },
        {
            "id": "cloud-hi-res-02",
            "name": "24-bit/96kHz 声场测试集",
            "coverImgUrl": songs[1]["cover"],
            "trackCount": 24,
            "playCount": 6830,
            "isHeart": False,
            "source": "qq",
            "description": "空间音频与 30 段均衡器参考曲目",
        },
    ]

    history_items = [
        {
            "id": s["id"],
            "title": s["title"],
            "artist": s["artist"],
            "album": s["album"],
            "duration": s["duration"],
            "cover": s["cover"],
            "playedAt": now_ms - idx * 1_800_000,
        }
        for idx, s in enumerate(songs[:8])
    ]

    payload: dict[str, Any] = {
        "mimimusic_active_view": "home",
        "ui-store-v2": {
            "state": {
                "currentView": "home",
                "themeMode": "dark",
                "isDynamicTheme": True,
            },
            "version": 2,
        },
        "player-store": {
            "state": {
                "currentSong": slim_songs[0],
                "volume": 0.85,
                "isMuted": False,
                "playbackRate": 1.0,
                "loopMode": "all",
            },
            "version": 0,
        },
        "audio-store-v4": {
            "state": {
                "currentSong": slim_songs[0],
                "currentTime": 0,
                "duration": first_song["duration"],
                "currentIndex": 0,
                "volume": 0.85,
                "isMuted": False,
                "playbackRate": 1.0,
                "loopMode": "all",
                "isEQEnabled": True,
                "currentEQPreset": "pop",
                "stereoEnhance": 35,
                "surroundSound": 40,
                "bassBoost": 25,
                "trebleBoost": 20,
                "vocalEnhance": 15,
                "loudnessNormalization": True,
            },
            "version": 0,
        },
        "queue-store": {
            "state": {
                "queue": slim_songs,
                "currentIndex": 0,
                "history": history_items,
            },
            "version": 0,
        },
        "favorites-store": {
            "state": {
                "favorites": [slim_songs[0], slim_songs[1], slim_songs[2]],
            },
            "version": 0,
        },
        "vibe-emotion-store-v2": {
            "state": {
                "emotionMap": emotion_map,
                "points": emotion_points,
                "globalEmotion": {"x": 0.35, "y": 0.28},
            },
            "version": 0,
        },
        "playlist-group-store-v1": {
            "state": {
                "groups": playlist_groups,
                "activeGroupId": "grp-late-night",
            },
            "version": 0,
        },
        "user-account-store-v1": {
            "state": {
                "activePlatform": "netease",
                "neteaseUser": {
                    "loggedIn": True,
                    "userId": "demo-8801",
                    "nickname": "Canto Studio",
                    "avatarUrl": songs[0]["cover"],
                    "isVip": True,
                    "vipLabel": "黑胶VIP",
                    "hasCookie": False,
                },
                "qqUser": {
                    "loggedIn": True,
                    "userId": "demo-qq-01",
                    "nickname": "Canto Hi-Res",
                    "avatarUrl": songs[1]["cover"],
                    "isVip": True,
                    "hasCookie": False,
                },
                "userPlaylists": cloud_playlists,
            },
            "version": 0,
        },
        "mimi-ai-store": {
            "state": {
                "isEnabled": True,
                "activeConfigId": "demo-deepseek",
                "configs": [
                    {
                        "id": "demo-deepseek",
                        "name": "DeepSeek-V4 Flash (演示通道)",
                        "provider": "deepseek",
                        "apiKey": "demo-offline-key",
                        "model": "deepseek-chat",
                        "baseUrl": "https://api.deepseek.com",
                    }
                ],
            },
            "version": 0,
        },
        "stats-achievements-store": {
            "state": {
                "totalListenSeconds": 48620,
                "totalSongsPlayed": 342,
                "favoriteGenre": "华语流行 / 氛围电子",
                "streakDays": 18,
                "unlockedIds": [
                    "first_play",
                    "night_owl",
                    "audiophile",
                    "lyric_poet",
                    "visualizer_master",
                    "collector_10",
                ],
            },
            "version": 0,
        },
        "listening-journal-store-v1": {
            "state": {
                "entries": {
                    today_key: {
                        "date": today_key,
                        "mood": "温暖治愈 · 深夜沉浸",
                        "note": "在流金丝绸与温光浮字之间，把一天收敛成一段安静的声波曲线。",
                        "songIds": [s["id"] for s in songs[:4]],
                        "listenMinutes": 64,
                    }
                }
            },
            "version": 0,
        },
        "liner-notes-store-v1": {
            "state": {
                "notes": {
                    f"{first_song['artist']}-{first_song['title']}".lower(): (
                        "前奏木吉他与晴朗鼓组拉开回忆的胶片感，中频人声温润通透，适合搭配『温光浮字』缓慢流淌。"
                    )
                }
            },
            "version": 0,
        },
    }

    serialized: dict[str, str] = {}
    for k, v in payload.items():
        serialized[k] = v if isinstance(v, str) else json.dumps(v, ensure_ascii=False)
    return serialized


def build_init_script(songs: list[dict[str, Any]], storage_payload: dict[str, str]) -> str:
    """Return JS injected before page scripts run: seeds localStorage, IndexedDB VibeMusicDB, and clean cursor."""
    storage_json = json.dumps(storage_payload, ensure_ascii=False)
    songs_json = json.dumps(songs, ensure_ascii=False)
    return f"""
(() => {{
  try {{
    const seed = {storage_json};
    if (!sessionStorage.getItem('__CANTO_DEMO_SEEDED__')) {{
      for (const [k, v] of Object.entries(seed)) {{
        localStorage.setItem(k, v);
      }}
      sessionStorage.setItem('__CANTO_DEMO_SEEDED__', '1');
    }}
  }} catch (e) {{
    console.warn('[demo-seed] localStorage failed:', e);
  }}

  // Seed VibeMusicDB musicMetadata + localMusic asynchronously for LocalMusicManager & DataHub
  try {{
    const demoSongs = {songs_json};
    const req = indexedDB.open('VibeMusicDB', 2);
    req.onupgradeneeded = (ev) => {{
      const db = ev.target.result;
      if (!db.objectStoreNames.contains('localMusic')) {{
        db.createObjectStore('localMusic', {{ keyPath: 'id' }});
      }}
      if (!db.objectStoreNames.contains('musicMetadata')) {{
        db.createObjectStore('musicMetadata', {{ keyPath: 'id' }});
      }}
      if (!db.objectStoreNames.contains('offline_audios')) {{
        const off = db.createObjectStore('offline_audios', {{ keyPath: 'songId' }});
        off.createIndex('downloadedAt', 'downloadedAt', {{ unique: false }});
        off.createIndex('lastPlayedAt', 'lastPlayedAt', {{ unique: false }});
        off.createIndex('isPinned', 'isPinned', {{ unique: false }});
      }}
    }};
    req.onsuccess = (ev) => {{
      const db = ev.target.result;
      if (!db.objectStoreNames.contains('musicMetadata')) return;
      const tx = db.transaction(['musicMetadata'], 'readwrite');
      const store = tx.objectStore('musicMetadata');
      for (const s of demoSongs) {{
        store.put({{
          id: s.id,
          fileName: s.title + '.' + (s.format || 'mp3'),
          fileType: 'audio/mpeg',
          title: s.title,
          artist: s.artist,
          album: s.album,
          duration: s.duration,
          coverData: s.cover,
          lyrics: s.lyrics,
          addedAt: s.addedAt,
        }});
      }}
    }};
  }} catch (e) {{
    console.warn('[demo-seed] indexedDB warning:', e);
  }}
}})();
"""


def install_demo_routes(page: Page, songs: list[dict[str, Any]]) -> None:
    """Serve /demo-media/* with HTTP Range support and mock AI / multi-source APIs offline."""

    def handle_demo_media(route: Route) -> None:
        url_path = route.request.url.split("?")[0]
        filename = url_path.rsplit("/", 1)[-1]
        file_path = config.MEDIA_DIR / filename
        if not file_path.exists():
            route.fulfill(status=404, body="Not found")
            return

        data = file_path.read_bytes()
        total = len(data)
        mime, _ = mimetypes.guess_type(str(file_path))
        content_type = mime or ("audio/mpeg" if filename.endswith(".mp3") else "image/jpeg")

        range_header = route.request.headers.get("range")
        if range_header and range_header.startswith("bytes="):
            m = re.match(r"bytes=(\d+)-(\d*)", range_header)
            if m:
                start = int(m.group(1))
                end = int(m.group(2)) if m.group(2) else total - 1
                end = min(end, total - 1)
                chunk = data[start : end + 1]
                route.fulfill(
                    status=206,
                    headers={
                        "Content-Type": content_type,
                        "Content-Range": f"bytes {start}-{end}/{total}",
                        "Content-Length": str(len(chunk)),
                        "Accept-Ranges": "bytes",
                        "Cache-Control": "public, max-age=3600",
                    },
                    body=chunk,
                )
                return

        route.fulfill(
            status=200,
            headers={
                "Content-Type": content_type,
                "Content-Length": str(total),
                "Accept-Ranges": "bytes",
                "Cache-Control": "public, max-age=3600",
            },
            body=data,
        )

    def handle_ai_chat(route: Route) -> None:
        songs_preview = [
            {
                "id": s["id"],
                "title": s["title"],
                "artist": s["artist"],
                "album": s["album"],
                "cover": s["cover"],
                "duration": s["duration"],
                "source": "local",
                "audioUrl": s["audioUrl"],
            }
            for s in songs[:4]
        ]
        reply_text = (
            "已为你从本地无损曲库与情绪雷达中筛选出 4 首适合深夜专注与沉浸聆听的精选曲目：\n\n"
            f"1. **《{songs[0]['title']}》— {songs[0]['artist']}**（古风戏腔与弦乐，适配「温光浮字 / 千里江山」）\n"
            f"2. **《{songs[1]['title']}》— {songs[1]['artist']}**（空灵律动，适配「流光幻境 / 生命流体」）\n"
            f"3. **《{songs[2]['title']}》— {songs[2]['artist']}**（电子脉冲，适配「赛博矩阵 / 神经之网」）\n\n"
            "建议搭配 Studio EQ「人声 / 重低音」预设与「温光浮字」可视化开启沉浸聆听。"
        )
        body = {
            "id": "chatcmpl-canto-demo",
            "object": "chat.completion",
            "choices": [
                {
                    "index": 0,
                    "message": {
                        "role": "assistant",
                        "content": reply_text,
                    },
                    "finish_reason": "stop",
                }
            ],
            "reply": reply_text,
            "content": reply_text,
            "songs": songs_preview,
        }
        route.fulfill(
            status=200,
            headers={"Content-Type": "application/json"},
            body=json.dumps(body, ensure_ascii=False),
        )

    def handle_search(route: Route) -> None:
        body = {
            "code": 200,
            "count": len(songs),
            "songs": [
                {
                    "id": s["id"],
                    "title": s["title"],
                    "artist": s["artist"],
                    "album": s["album"],
                    "duration": s["duration"],
                    "cover": s["cover"],
                    "source": "netease",
                    "audioUrl": s["audioUrl"],
                    "format": s.get("format", "mp3"),
                }
                for s in songs[:8]
            ],
        }
        route.fulfill(
            status=200,
            headers={"Content-Type": "application/json"},
            body=json.dumps(body, ensure_ascii=False),
        )

    def handle_sources_diagnose(route: Route) -> None:
        body = {
            "ok": True,
            "sources": [
                {"id": "netease", "name": "网易云无损通道", "latencyMs": 42, "status": "healthy"},
                {"id": "qq", "name": "QQ 音乐母带节点", "latencyMs": 58, "status": "healthy"},
                {"id": "kugou", "name": "酷狗高品质备用", "latencyMs": 64, "status": "healthy"},
                {"id": "kuwo", "name": "酷我高码率引擎", "latencyMs": 51, "status": "healthy"},
                {"id": "local", "name": "VibeMusicDB 本地库", "latencyMs": 2, "status": "healthy"},
            ],
        }
        route.fulfill(
            status=200,
            headers={"Content-Type": "application/json"},
            body=json.dumps(body, ensure_ascii=False),
        )

    page.route("**/demo-media/*", handle_demo_media)
    page.route("**/api/ai/chat**", handle_ai_chat)
    page.route("**/api/search**", handle_search)
    page.route("**/api/kuwo/search**", handle_search)
    page.route("**/api/qq/search**", handle_search)
    page.route("**/api/kugou/search**", handle_search)
    page.route("**/api/sources/diagnose**", handle_sources_diagnose)

import type { StoredMusic } from "@/services/localMusicStorage";
import type { Song } from "@/types/song";
import { createPlaceholderCover } from "@/utils/placeholderCover";

/**
 * IndexedDB 里的本地歌曲记录 → 播放列表用的 Song。
 *
 * - 封面：有内嵌封面用内嵌的，没有就用本地生成的占位图（不请求外网）；
 * - addedAt：用导入时写入的真实时间；极早期记录可能没有这个字段，宁可留空也不伪造。
 */
export function storedMusicToSong(music: StoredMusic): Song {
  return {
    id: music.id,
    title: music.title,
    artist: music.artist,
    album: music.album,
    cover: music.coverData || createPlaceholderCover(music.title, music.artist),
    audioUrl: `stored://${music.id}`,
    lyrics: music.lyrics,
    duration: music.duration,
    source: "local",
    addedAt: typeof music.addedAt === "number" ? music.addedAt : undefined,
    playCount: 0,
  };
}

export function describeLoadError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

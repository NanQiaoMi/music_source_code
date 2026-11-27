import { NextRequest, NextResponse } from "next/server";
import { hasRealLyricLines, stripRemixSuffix } from "@/lib/lyrics/lyricFallbackHelpers";

const NETEASE_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
  Referer: "https://music.163.com",
};

interface NeteaseLyricPayload {
  lyric: string;
  tlyric: string;
}

async function fetchNeteaseLyricById(songId: string): Promise<NeteaseLyricPayload | null> {
  const url = `https://music.163.com/api/song/lyric?os=pc&id=${songId}&lv=-1&kv=-1&tv=-1`;
  const res = await fetch(url, {
    headers: NETEASE_HEADERS,
    signal: AbortSignal.timeout(4500),
  });
  if (!res.ok) return null;
  const data = await res.json();
  const lyric = typeof data?.lrc?.lyric === "string" ? data.lrc.lyric : "";
  const tlyric = typeof data?.tlyric?.lyric === "string" ? data.tlyric.lyric : "";
  if (!lyric.trim()) return null;
  return { lyric, tlyric };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") || "";
  const title = (searchParams.get("title") || searchParams.get("name") || "").trim();
  const artist = (searchParams.get("artist") || "").trim();

  const numericId = id.replace(/^[a-zA-Z_-]+/, "");
  const effectiveId = numericId || id;

  let instrumentalFallback: NeteaseLyricPayload | null = null;

  // 1. Direct numeric NetEase song ID lookup
  if (/^\d+$/.test(effectiveId)) {
    try {
      const direct = await fetchNeteaseLyricById(effectiveId);
      if (direct) {
        if (hasRealLyricLines(direct.lyric)) {
          return NextResponse.json({
            lrc: { lyric: direct.lyric },
            tlyric: { lyric: direct.tlyric },
            code: 200,
          });
        }
        instrumentalFallback = direct;
      }
    } catch (err) {
      console.error("[api/lyric] NetEase lyric error:", err);
    }
  }

  // 2. Fallback search (handles QQ/Kugou mid/hash + uncollected + DJ/Remix placeholders)
  if (title) {
    const cleanedTitle = stripRemixSuffix(title);
    const searchQueries = Array.from(
      new Set(
        [
          artist ? `${title} ${artist}` : title,
          cleanedTitle && cleanedTitle !== title
            ? artist
              ? `${cleanedTitle} ${artist}`
              : cleanedTitle
            : "",
          cleanedTitle || title,
        ]
          .map((q) => q.trim())
          .filter(Boolean)
      )
    );

    const triedSongIds = new Set<string>(/^\d+$/.test(effectiveId) ? [effectiveId] : []);

    for (const query of searchQueries) {
      try {
        const kw = encodeURIComponent(query);
        const searchUrl = `https://music.163.com/api/search/get/web?s=${kw}&type=1&offset=0&total=true&limit=5`;
        const searchRes = await fetch(searchUrl, {
          headers: NETEASE_HEADERS,
          signal: AbortSignal.timeout(4500),
        });
        if (!searchRes.ok) continue;

        const searchJson = await searchRes.json();
        const candidates = Array.isArray(searchJson?.result?.songs)
          ? searchJson.result.songs.slice(0, 4)
          : [];

        for (const candidate of candidates) {
          const cid = candidate?.id ? String(candidate.id) : "";
          if (!cid || triedSongIds.has(cid)) continue;
          triedSongIds.add(cid);

          const candidatePayload = await fetchNeteaseLyricById(cid);
          if (!candidatePayload) continue;
          if (hasRealLyricLines(candidatePayload.lyric)) {
            return NextResponse.json({
              lrc: { lyric: candidatePayload.lyric },
              tlyric: { lyric: candidatePayload.tlyric },
              code: 200,
            });
          }
          if (!instrumentalFallback) {
            instrumentalFallback = candidatePayload;
          }
        }
      } catch (e) {
        console.warn("[api/lyric] Search lyric failover error:", e);
      }
    }
  }

  if (instrumentalFallback) {
    return NextResponse.json({
      lrc: { lyric: instrumentalFallback.lyric },
      tlyric: { lyric: instrumentalFallback.tlyric },
      code: 200,
    });
  }

  return NextResponse.json({ lrc: { lyric: "" }, code: 404, message: "Lyric not found" });
}

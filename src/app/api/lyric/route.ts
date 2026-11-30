import { NextRequest, NextResponse } from "next/server";
import { hasRealLyricLines, stripRemixSuffix } from "@/lib/lyrics/lyricFallbackHelpers";
import {
  rankNeteaseLyricCandidates,
  shouldAllowDirectNeteaseLookup,
  type NeteaseSearchCandidate,
} from "@/lib/lyrics/lyricMatchScoring";

const NETEASE_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
  Referer: "https://music.163.com",
};

interface NeteaseLyricPayload {
  lyric: string;
  tlyric: string;
  romalrc: string;
}

async function fetchNeteaseLyricById(songId: string): Promise<NeteaseLyricPayload | null> {
  const url = `https://music.163.com/api/song/lyric?os=pc&id=${songId}&lv=-1&kv=-1&tv=-1&rv=-1`;
  const res = await fetch(url, {
    headers: NETEASE_HEADERS,
    signal: AbortSignal.timeout(4500),
  });
  if (!res.ok) return null;
  const data = await res.json();
  const lyric = typeof data?.lrc?.lyric === "string" ? data.lrc.lyric : "";
  const tlyric = typeof data?.tlyric?.lyric === "string" ? data.tlyric.lyric : "";
  const romalrc = typeof data?.romalrc?.lyric === "string" ? data.romalrc.lyric : "";
  if (!lyric.trim()) return null;
  return { lyric, tlyric, romalrc };
}

function parseNeteaseSearchSongs(searchJson: unknown): NeteaseSearchCandidate[] {
  const songs = (searchJson as { result?: { songs?: unknown[] } })?.result?.songs;
  if (!Array.isArray(songs)) return [];
  const out: NeteaseSearchCandidate[] = [];
  for (const item of songs) {
    const raw = item as {
      id?: string | number;
      name?: string;
      duration?: number;
      dt?: number;
      artists?: Array<{ name?: string }>;
      ar?: Array<{ name?: string }>;
    };
    const cid = raw?.id ? String(raw.id) : "";
    if (!cid || !raw?.name) continue;
    const rawArtists = Array.isArray(raw.artists)
      ? raw.artists
      : Array.isArray(raw.ar)
        ? raw.ar
        : [];
    const artists = rawArtists
      .map((a) => (typeof a?.name === "string" ? a.name.trim() : ""))
      .filter(Boolean);
    const durationMs =
      typeof raw.duration === "number" && raw.duration > 0
        ? raw.duration
        : typeof raw.dt === "number" && raw.dt > 0
          ? raw.dt
          : undefined;
    out.push({ id: cid, name: raw.name, artists, durationMs });
  }
  return out;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") || "";
  const source = searchParams.get("source") || "";
  const mid = searchParams.get("mid") || "";
  const hash = searchParams.get("hash") || "";
  const title = (searchParams.get("title") || searchParams.get("name") || "").trim();
  const artist = (searchParams.get("artist") || "").trim();
  const durationRaw = Number(searchParams.get("duration") || "0");
  const durationSec = Number.isFinite(durationRaw) && durationRaw > 0 ? durationRaw : undefined;

  let instrumentalFallback: NeteaseLyricPayload | null = null;
  const directCheck = shouldAllowDirectNeteaseLookup({ id, source, mid, hash });

  // 1. Direct numeric NetEase song ID lookup ONLY when verified as a NetEase ID
  if (directCheck.allowed && directCheck.neteaseId) {
    try {
      const direct = await fetchNeteaseLyricById(directCheck.neteaseId);
      if (direct) {
        if (hasRealLyricLines(direct.lyric)) {
          return NextResponse.json({
            lrc: { lyric: direct.lyric },
            tlyric: { lyric: direct.tlyric },
            romalrc: { lyric: direct.romalrc },
            code: 200,
          });
        }
        instrumentalFallback = direct;
      }
    } catch (err) {
      console.error("[api/lyric] NetEase lyric error:", err);
    }
  }

  // 2. Scored fallback search (handles QQ/Kugou/Kuwo/Qishui/local + DJ/Remix placeholders without wrong-song drift)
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

    const triedSongIds = new Set<string>(
      directCheck.allowed && directCheck.neteaseId ? [directCheck.neteaseId] : []
    );

    for (const query of searchQueries) {
      try {
        const kw = encodeURIComponent(query);
        const searchUrl = `https://music.163.com/api/search/get/web?s=${kw}&type=1&offset=0&total=true&limit=10`;
        const searchRes = await fetch(searchUrl, {
          headers: NETEASE_HEADERS,
          signal: AbortSignal.timeout(4500),
        });
        if (!searchRes.ok) continue;

        const searchJson = await searchRes.json();
        const rawCandidates = parseNeteaseSearchSongs(searchJson);
        const ranked = rankNeteaseLyricCandidates(
          { title, artist, durationSec },
          rawCandidates
        ).slice(0, 5);

        for (const candidate of ranked) {
          if (triedSongIds.has(candidate.id)) continue;
          triedSongIds.add(candidate.id);

          const candidatePayload = await fetchNeteaseLyricById(candidate.id);
          if (!candidatePayload) continue;
          if (hasRealLyricLines(candidatePayload.lyric)) {
            return NextResponse.json({
              lrc: { lyric: candidatePayload.lyric },
              tlyric: { lyric: candidatePayload.tlyric },
              romalrc: { lyric: candidatePayload.romalrc },
              matchedId: candidate.id,
              matchScore: candidate.score,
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
      romalrc: { lyric: instrumentalFallback.romalrc },
      code: 200,
    });
  }

  return NextResponse.json({ lrc: { lyric: "" }, code: 404, message: "Lyric not found" });
}

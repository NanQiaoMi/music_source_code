import { NextRequest, NextResponse } from "next/server";
import { neteaseWeApiRequest } from "@/lib/netease/request";
import { firstUsable } from "@/lib/resolve/urlRace";

/** 官方通道与跨源嗅探共用的返回形状，便于并发后按优先级取用 */
interface StreamCandidate {
  url: string;
  level: string;
  br: number;
  source: string;
}

interface KuwoSearchItem {
  SONGNAME?: string;
  NAME?: string;
  ARTIST?: string;
  AARTIST?: string;
  DC_TARGETID?: string;
  MUSICRID?: string;
}

interface _KuwoSearchResponse {
  abslist?: KuwoSearchItem[];
}

function normalizeString(str: string): string {
  if (!str) return "";
  return str
    .toLowerCase()
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[([{（【][^)\]})】]*?[)\]})】]/g, "")
    .replace(/[^\p{L}\p{N}]/gu, "")
    .trim();
}

const NOISE_KEYWORDS = [
  "伴奏",
  "instrumental",
  "inst",
  "片段",
  "dj",
  "慢摇",
  "串烧",
  "电音版",
  "变调",
  "变速",
  "加速",
  "减速",
  "铃声",
  "remix",
  "cover",
  "翻唱",
  "八音盒",
  "纯音乐",
  "试听",
  "重低音",
  "高燃",
  "bounce",
  "phonk",
  "网友改编",
  "小提琴",
  "钢琴版",
  "萨克斯",
  "古筝",
  "吉他版",
  "气氛版",
  "氛围版",
  "搞笑版",
];

function isNoiseCandidate(candidateTitle: string, targetTitle: string): boolean {
  const cLower = (candidateTitle || "").toLowerCase();
  const tLower = (targetTitle || "").toLowerCase();

  for (const kw of NOISE_KEYWORDS) {
    if (cLower.includes(kw) && !tLower.includes(kw)) {
      return true;
    }
  }
  return false;
}

function calculateMatchScore(
  targetTitle: string,
  targetArtist: string,
  candidateTitle: string,
  candidateArtist: string
): number {
  if (isNoiseCandidate(candidateTitle, targetTitle)) {
    return -100;
  }

  const normTargetTitle = normalizeString(targetTitle);
  const normCandTitle = normalizeString(candidateTitle);
  const normTargetArtist = normalizeString(targetArtist);
  const normCandArtist = normalizeString(candidateArtist);

  if (!normTargetTitle || !normCandTitle) return 0;

  // 杜绝拼接串烧
  if (
    !targetTitle.includes("+") &&
    !targetTitle.includes("＋") &&
    (candidateTitle.includes("+") || candidateTitle.includes("＋"))
  ) {
    return -100;
  }

  // 杜绝超长标题拼接
  if (normCandTitle.length > normTargetTitle.length * 2.2 && normTargetTitle.length <= 6) {
    return -50;
  }

  let score = 0;

  // 1. 歌名匹配
  if (normTargetTitle === normCandTitle) {
    score += 80;
  } else if (
    normCandTitle.startsWith(normTargetTitle) ||
    normTargetTitle.startsWith(normCandTitle)
  ) {
    score += 45;
  } else if (normCandTitle.includes(normTargetTitle) || normTargetTitle.includes(normCandTitle)) {
    score += 25;
  } else {
    return 0; // 歌名不匹配，直接淘汰
  }

  // 2. 歌手匹配
  if (normTargetArtist) {
    if (normTargetArtist === normCandArtist) {
      score += 50;
    } else if (
      normCandArtist.includes(normTargetArtist) ||
      normTargetArtist.includes(normCandArtist)
    ) {
      score += 35;
    } else if (normCandTitle.includes(normTargetArtist)) {
      score += 30; // 标题内嵌歌手名（如 "海阔天空（BEYOND）"）
    } else if (
      (normTargetArtist.includes("beyond") &&
        (normCandArtist.includes("黄家驹") || normCandTitle.includes("黄家驹"))) ||
      (normTargetArtist.includes("黄家驹") &&
        (normCandArtist.includes("beyond") || normCandTitle.includes("beyond")))
    ) {
      score += 40; // 传奇乐队主唱别名关联匹配
    } else if (normTargetArtist === "未知歌手" || normCandArtist === "未知歌手") {
      score += 10;
    } else {
      return 0; // 歌手不匹配，直接淘汰（杜绝他人翻唱）
    }
  } else {
    score += 20;
  }

  // 原版加分：标题无额外修饰括号
  if (!candidateTitle.includes("(") && !candidateTitle.includes("（")) {
    score += 15;
  }

  return score;
}

const ARTIST_ALIASES: Record<string, string[]> = {
  beyond: ["黄家驹", "BEYOND", "Beyond乐队"],
  黄家驹: ["Beyond", "BEYOND"],
  eason: ["陈奕迅"],
  jay: ["周杰伦"],
  jj: ["林俊杰"],
};

/**
 * 跨源智能匹配高可用母带音频流 (严格过滤噪音与翻唱，支持双层降级搜索与别名嗅探)
 */
async function resolveCrossSourceAudio(
  title: string,
  artist: string
): Promise<{ url: string; source: string } | null> {
  if (!title || !title.trim()) return null;

  const t = title.trim();
  const a = (artist || "").trim();

  const searchQueries = new Set<string>();
  if (t && a) {
    searchQueries.add(`${t} ${a}`);
    searchQueries.add(`${a} ${t}`);
  }
  searchQueries.add(t);

  // 扩展别名（如 Beyond -> 黄家驹）
  const lowerA = a.toLowerCase();
  for (const [key, aliases] of Object.entries(ARTIST_ALIASES)) {
    if (lowerA.includes(key)) {
      for (const alias of aliases) {
        searchQueries.add(`${t} ${alias}`);
        searchQueries.add(`${alias} ${t}`);
      }
    }
  }

  // 并发发起每个查询变体。旧实现是串行 for：单条最多 搜索 3000ms + 转链 2500ms，
  // 3~5 条串起来远超客户端 4000ms 的总预算，实际只有第一条有机会跑完、
  // 一旦第一条打分不够后面全部来不及执行。
  // calculateMatchScore 在歌手不匹配时直接返回 0（到不了 70 分门槛），
  // 所以并发只是提升召回速度，并不会把别人的翻唱顶上来。
  return firstUsable(Array.from(searchQueries).map((query) => tryKuwoQuery(title, artist, query)));
}

/** 单个查询变体：酷我搜索 → 打分选 rid → 转链。永不 reject。 */
async function tryKuwoQuery(
  title: string,
  artist: string,
  query: string
): Promise<{ url: string; source: string } | null> {
  try {
    const kuwoSearch = `http://search.kuwo.cn/r.s?client=kt&all=${encodeURIComponent(query)}&pn=0&rn=30&uid=794766028&ver=kwplayer_ar_9.2.2.1&vipver=1&show_copyright_off=1&newver=1&ft=music&cluster=0&strategy=2012&encoding=utf8&rformat=json`;
    const kwRes = await fetch(kuwoSearch, {
      signal: AbortSignal.timeout(3000),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Referer: "http://www.kuwo.cn/",
      },
    });
    if (!kwRes.ok) return null;

    const text = await kwRes.text();
    let list: KuwoSearchItem[] = [];

    // 酷我返回的是单引号字典 JS 对象，使用安全 Function 构造器求值
    try {
      const clean = text.replace(/&nbsp;/g, " ");
      const parseFn = new Function(`return (${clean});`);
      const parsed = parseFn();
      if (Array.isArray(parsed?.abslist)) {
        list = parsed.abslist;
      }
    } catch {
      // 容错 JSON 替换解析
      try {
        const clean = text.replace(/&nbsp;/g, " ").replace(/'/g, '"');
        const parsed = JSON.parse(clean);
        if (Array.isArray(parsed?.abslist)) {
          list = parsed.abslist;
        }
      } catch {
        list = [];
      }
    }

    let bestRid = "";
    let highestScore = 0;

    for (const item of list) {
      const songName = item.SONGNAME || item.NAME || "";
      const artistName = item.ARTIST || item.AARTIST || "";
      const score = calculateMatchScore(title, artist, songName, artistName);
      if (score > highestScore && score >= 60) {
        highestScore = score;
        bestRid = String(item.DC_TARGETID || item.MUSICRID || "").replace("MUSIC_", "");
      }
    }

    if (!bestRid) return null;

    const streamUrlReq = `http://antiserver.kuwo.cn/anti.s?type=convert_url&rid=${bestRid}&format=mp3&response=url`;
    const streamRes = await fetch(streamUrlReq, {
      signal: AbortSignal.timeout(3000),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Referer: "http://www.kuwo.cn/",
      },
    });
    if (!streamRes.ok) return null;

    const streamUrl = (await streamRes.text()).trim();
    if (streamUrl && streamUrl.startsWith("http")) {
      return { url: streamUrl, source: "kuwo" };
    }
    return null;
  } catch (e) {
    console.warn("[resolveCrossSourceAudio] Kuwo search error for:", query, e);
    return null;
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") || "";
  let title = searchParams.get("name") || searchParams.get("title") || "";
  let artist = searchParams.get("artist") || "";
  const source = (searchParams.get("source") || "").toLowerCase();

  const numericId = id.replace(/^[a-zA-Z_-]+/, "");
  const effectiveId = numericId || id;

  // 若未传入歌名但有网易云纯数字 ID，预先静默补全歌名与歌手信息，确保跨源嗅探能百分百命中
  if (!title && /^\d+$/.test(effectiveId)) {
    try {
      const detailRes = await fetch(
        `https://music.163.com/api/song/detail/?id=${effectiveId}&ids=%5B${effectiveId}%5D`,
        { signal: AbortSignal.timeout(2000) }
      );
      if (detailRes.ok) {
        const detailData = await detailRes.json();
        const s = detailData?.songs?.[0];
        if (s?.name) {
          title = s.name;
          if (!artist && Array.isArray(s.artists) && s.artists[0]?.name) {
            artist = s.artists.map((a: { name: string }) => a.name).join("/");
          }
        }
      }
    } catch {
      // 补全失败继续走后续逻辑
    }
  }

  // 官方通道与跨源嗅探**并发**启动，但按优先级接受（官方优先）。
  // 旧实现是官方通道跑完才轮到跨源嗅探：网易云外链 HEAD 最多 3000ms，
  // 而客户端给整条 /api/song/url 的预算只有 4000ms —— 跨源嗅探几乎永远
  // 抢不到足够时间就被 abort，等于这条兜底在网易云路径上是失效的。
  const officialPromise = resolveOfficialStream({
    id,
    effectiveId,
    source,
    request,
  });

  const crossPromise: Promise<StreamCandidate | null> | null = title
    ? resolveCrossSourceAudio(title, artist).then((r) =>
        r ? { url: r.url, level: "lossless", br: 320000, source: r.source } : null
      )
    : null;

  // 两条分支的 fetch 都已发出，这里只是**按优先级依次接受**：
  // 因为它们本来就在并发跑，顺序 await 的总耗时接近 max 而不是 sum。
  // 优先级必须保持"官方 > 跨源"，与旧实现一致（跨源结果是跨平台转链，
  // 不如官方通道可靠，不能因为更快就抢在前面）。
  const officialHit = await officialPromise;
  if (officialHit?.url) {
    return NextResponse.json({ ...officialHit, code: 200 });
  }

  const crossHit = await crossPromise;
  if (crossHit?.url) {
    return NextResponse.json({ ...crossHit, code: 200 });
  }

  return NextResponse.json({ url: "", code: 404, message: "Song stream not found" });
}

interface OfficialStreamQuery {
  id: string;
  effectiveId: string;
  source: string;
  request: NextRequest;
}

/**
 * 官方通道：酷我直连转链 + 网易云 WeAPI / 外链 CDN 校验。
 * 顺序与旧实现一致（段内仍是串行、官方结果优先），只是不再自己去跑跨源嗅探
 * —— 那部分已提到 GET 里与本函数并发。
 */
async function resolveOfficialStream(q: OfficialStreamQuery): Promise<StreamCandidate | null> {
  const { id, effectiveId, source, request } = q;

  // 1. 酷我专区 (仅在明确指定 kuwo 或以 MUSIC_ 开头时调用)
  if (source === "kuwo" || source === "kw" || id.startsWith("MUSIC_") || id.startsWith("kw_")) {
    const kuwoCookie = request.headers.get("x-kuwo-cookie") || "";
    if (id) {
      try {
        const rid = id.replace(/^(MUSIC_|kw_)/, "");
        const directRes = await fetch(
          `http://antiserver.kuwo.cn/anti.s?type=convert_url&rid=${rid}&format=mp3&response=url`,
          {
            signal: AbortSignal.timeout(3000),
            headers: kuwoCookie ? { Cookie: kuwoCookie } : undefined,
          }
        );
        if (directRes.ok) {
          const streamUrl = (await directRes.text()).trim();
          if (streamUrl && streamUrl.startsWith("http")) {
            return { url: streamUrl, level: "lossless", br: 320000, source: "kuwo" };
          }
        }
      } catch {
        // 酷我直连转链失败时交给并发的跨源嗅探分支
      }
    }
  }

  // 2. 网易云专区
  if (source === "netease" || source === "wy" || (!source && /^\d+$/.test(effectiveId))) {
    const neteaseCookie = request.headers.get("x-netease-cookie") || "";

    // 2.1 网易云官方 WeAPI 获取原版真流 (若提供了 Cookie)
    if (neteaseCookie && neteaseCookie.trim().length >= 5 && /^\d+$/.test(effectiveId)) {
      try {
        const weRes = await neteaseWeApiRequest(
          "/api/song/enhance/player/url/v1",
          {
            ids: JSON.stringify([effectiveId]),
            level: "standard",
            encodeType: "mp3",
          },
          { cookie: neteaseCookie }
        );
        const songData = weRes.body?.data?.[0];
        const isTrial =
          Boolean(
            songData?.freeTrialInfo &&
            (songData.freeTrialInfo.start > 0 || songData.freeTrialInfo.end > 0)
          ) ||
          Boolean(songData?.fee === 1 && (!neteaseCookie || neteaseCookie.length < 10)) ||
          Boolean(songData?.time && songData.time <= 95000);

        if (
          songData?.url &&
          songData.url.startsWith("http") &&
          (songData.code === 200 || !songData.code) &&
          !isTrial
        ) {
          return {
            url: songData.url,
            level: songData.level || "standard",
            br: songData.br || 320000,
            source: "netease",
          };
        }
      } catch {
        // WeAPI 失败或只给试听时继续走 2.2 外链 CDN 校验
      }
    }

    // 2.2 网易云官方外链 CDN 校验
    if (/^\d+$/.test(effectiveId)) {
      try {
        const directUrl = `https://music.163.com/song/media/outer/url?id=${effectiveId}.mp3`;
        const headCheck = await fetch(directUrl, {
          method: "HEAD",
          redirect: "manual",
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
            Referer: "https://music.163.com",
            Cookie: neteaseCookie || "",
          },
          signal: AbortSignal.timeout(3000),
        });

        const location = headCheck.headers.get("location");
        if (
          headCheck.status === 200 ||
          (location && !location.includes("/404") && location.startsWith("http"))
        ) {
          return { url: location || directUrl, level: "high", br: 320000, source: "netease" };
        }
      } catch {
        // 外链 HEAD 校验失败时交给并发的跨源嗅探分支
      }
    }
  }

  return null;
}

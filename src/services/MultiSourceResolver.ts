/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { AudioSourceType } from "@/store/audioSourceStore";
import { Song } from "@/types/song";
import { SongResult } from "@/types/aiAgent";
import { firstUsable, takeWithin } from "@/lib/resolve/urlRace";

export interface ResolvedAudioSource {
  url: string;
  source: AudioSourceType;
  quality: "standard" | "high" | "lossless" | "hires";
  format: "mp3" | "flac" | "aac" | "m4a";
  bitrate?: number;
  duration?: number;
  isTrial: boolean;
  name?: string;
}

export interface SongMetadataQuery {
  id?: string;
  title: string;
  artist: string;
  album?: string;
  duration?: number;
  source?: string;
}

import { useSourceConfigStore } from "@/store/sourceConfigStore";
import { useUserAccountStore, isPlatformLoggedIn, PlatformType } from "@/store/userAccountStore";
import { LXRunner } from "@/lib/sources/lxRunner";

function getPlatformHeaders(platform: string): Record<string, string> {
  if (typeof window === "undefined") return {};
  const cookie = useUserAccountStore.getState().getPlatformCookie(platform);
  const headers: Record<string, string> = {};
  if (cookie) {
    if (platform === "netease" || platform === "wy") headers["x-netease-cookie"] = cookie;
    else if (platform === "qq" || platform === "tx") headers["x-qq-cookie"] = cookie;
    else if (platform === "kugou" || platform === "kg") headers["x-kugou-cookie"] = cookie;
    else if (platform === "kuwo" || platform === "kw") headers["x-kuwo-cookie"] = cookie;
    else if (platform === "qishui") headers["x-qishui-cookie"] = cookie;
  }
  return headers;
}

function handle401Response(platform: string, status: number) {
  if (status === 401 && typeof window !== "undefined") {
    const p = (
      platform === "wy"
        ? "netease"
        : platform === "tx"
          ? "qq"
          : platform === "kg"
            ? "kugou"
            : platform === "kw"
              ? "kuwo"
              : platform
    ) as PlatformType;
    useUserAccountStore.getState().handlePlatformSessionExpired(p);
  }
}

export interface SegmentedSearchResults {
  netease: Song[];
  qq: Song[];
  kugou: Song[];
  kuwo: Song[];
  qishui: Song[];
  local: Song[];
  lx_custom: Song[];
  all: Song[];
}

export const HOT_SEARCH_TAGS = [
  "周杰伦",
  "晴天",
  "告白气球",
  "稻香",
  "林俊杰",
  "七里香",
  "陈奕迅",
  "起风了",
  "花海",
  "反方向的钟",
];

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
      score += 30; // 标题内嵌歌手名
    } else if (
      (normTargetArtist.includes("beyond") &&
        (normCandArtist.includes("黄家驹") || normCandTitle.includes("黄家驹"))) ||
      (normTargetArtist.includes("黄家驹") &&
        (normCandArtist.includes("beyond") || normCandTitle.includes("beyond")))
    ) {
      score += 40; // 乐队主唱关联匹配
    } else if (normTargetArtist === "未知歌手" || normCandArtist === "未知歌手") {
      score += 10;
    } else {
      return 0; // 歌手不匹配，直接淘汰
    }
  } else {
    score += 20;
  }

  if (!candidateTitle.includes("(") && !candidateTitle.includes("（")) {
    score += 15;
  }

  return score;
}

function getApiBase(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return process.env.NEXT_PUBLIC_APP_URL || "http://127.0.0.1:3025";
}

/**
 * 优先分支（洛雪 / 登录平台 VIP）的总预算，同时也是洛雪串行脚本循环的预算。
 * 超过后转去接受次级分支（平台竞速 / 兜底）—— 它们从 t=0 就已并发在跑，
 * 所以"转过去"通常只是读一个已经就绪的结果，不额外增加耗时。
 * 洛雪必须串行（沙箱写 globalThis.lx，并发会互相覆盖），不封顶的话
 * N 个脚本 × 单次 8s 超时 = 起播前几十秒空窗。
 */
const PREFERRED_BUDGET_MS = 2000;

export class MultiSourceResolver {
  private static instance: MultiSourceResolver;

  public static getInstance(): MultiSourceResolver {
    if (!MultiSourceResolver.instance) {
      MultiSourceResolver.instance = new MultiSourceResolver();
    }
    return MultiSourceResolver.instance;
  }

  private static resolvedUrlCache = new Map<
    string,
    { result: ResolvedAudioSource; expiry: number }
  >();

  public static clearCache() {
    this.resolvedUrlCache.clear();
  }

  public static invalidateSong(query: SongMetadataQuery): void {
    const key =
      `${query.source || ""}-${query.id || ""}-${query.title || ""}-${query.artist || ""}`.toLowerCase();
    this.resolvedUrlCache.delete(key);
  }

  public invalidateSong(query: SongMetadataQuery): void {
    MultiSourceResolver.invalidateSong(query);
  }

  private async validateStream(url: string): Promise<boolean> {
    if (!url || !url.startsWith("http")) return false;
    return true;
  }

  /**
   * 聚合解析核心入口：严格鉴权门禁 + 极速并发竞速 + LRU 高速缓存 (毫秒级响应)
   */
  public async resolvePlayableAudio(
    query: SongMetadataQuery,
    bypassCache: boolean = false
  ): Promise<ResolvedAudioSource | null> {
    if (!query.title && !query.id) return null;

    // 本地母带源由播放器本地解码，不走网络解析
    if (query.source === "local") return null;

    const cacheKey =
      `${query.source || ""}-${query.id || ""}-${query.title || ""}-${query.artist || ""}`.toLowerCase();
    const now = Date.now();
    if (!bypassCache) {
      const cached = MultiSourceResolver.resolvedUrlCache.get(cacheKey);
      if (cached && cached.expiry > now && cached.result?.url) {
        return cached.result;
      }
    } else {
      MultiSourceResolver.resolvedUrlCache.delete(cacheKey);
    }

    const base = getApiBase();
    const src = (query.source || "").toLowerCase();
    const explicitLx = src === "lx_custom" || src === "lx";

    // 解析模式必须在**发起分支之前**读取：lx_only 下不允许碰平台竞速与兜底
    const resolutionMode =
      typeof window !== "undefined"
        ? useSourceConfigStore.getState().resolutionMode
        : "hybrid_racing";

    // ---- 以下分支全部在 t=0 同时发起，只是**按优先级依次接受** ----
    // 并发启动后总耗时接近 max 而非 sum，而接受顺序保持与旧实现一致。
    const lxPromise = this.resolveLxScript(query);
    const vipPromise =
      resolutionMode === "lx_only"
        ? null
        : query.source && isPlatformLoggedIn(src)
          ? this.resolveSinglePlatform(src, query)
          : null;
    const platformPromise = resolutionMode === "lx_only" ? null : this.resolvePlatformRace(query);
    const fallbackPromise =
      resolutionMode === "lx_only" || !(query.title || query.id)
        ? null
        : this.resolveSongUrlFallback(query, base);

    const remember = (result: ResolvedAudioSource): ResolvedAudioSource => {
      MultiSourceResolver.resolvedUrlCache.set(cacheKey, {
        result,
        expiry: Date.now() + 1800000,
      });
      return result;
    };

    // 优先级：显式洛雪源 > 登录平台 VIP 通道 > 洛雪。
    // lx_only 模式下完全仅运行 lxPromise，不执行平台竞速和兜底。
    const preferred: (Promise<ResolvedAudioSource | null> | null)[] =
      resolutionMode === "lx_only"
        ? [lxPromise]
        : explicitLx
          ? [lxPromise, vipPromise]
          : [vipPromise, lxPromise];

    const deadline = Date.now() + PREFERRED_BUDGET_MS;
    for (const branch of preferred) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      const hit = await takeWithin(branch, remaining);
      if (hit?.url) return remember(hit);
    }

    if (resolutionMode === "lx_only") {
      return null;
    }

    // 次级分支：平台竞速取首个可用者，兜底从 t=0 就已在跑
    const secondary = await firstUsable([platformPromise, fallbackPromise]);
    if (secondary?.url) return remember(secondary);

    return null;
  }

  /** 已登录对应平台的单源专属解析（VIP Cookie 专属高清通道）。 */
  private resolveSinglePlatform(
    src: string,
    query: SongMetadataQuery
  ): Promise<ResolvedAudioSource | null> {
    const sources = typeof window !== "undefined" ? useSourceConfigStore.getState().sources : null;

    if (src === "netease" || src === "wy") {
      if (sources && sources.netease?.enabled === false) return Promise.resolve(null);
      return this.resolveNetease(query.id || "", query);
    }
    if (src === "qq" || src === "tx") {
      if (sources && sources.qq?.enabled === false) return Promise.resolve(null);
      return this.resolveQQMusic(query);
    }
    if (src === "kugou" || src === "kg") {
      if (sources && sources.kugou?.enabled === false) return Promise.resolve(null);
      return this.resolveKugou(query);
    }
    if (src === "kuwo" || src === "kw") {
      if (sources && sources.kuwo?.enabled === false) return Promise.resolve(null);
      return this.resolveKuwo(query);
    }
    if (src === "qishui") {
      if (sources && sources.qishui?.enabled === false) return Promise.resolve(null);
      return this.resolveQishui(query);
    }
    return Promise.resolve(null);
  }

  /**
   * 平台加权竞速窗口 (Weighted Race Window 200ms)
   * 收集所有已启用且已登录平台的任务，按优先级 (1-10，越小优先级越高) 排序。
   * 若高优先级平台 (priority <= 3) 在 200ms 窗口内解析成功，则优先采纳其结果；
   * 否则返回竞速中最先就绪的可用结果。
   */
  private resolvePlatformRace(
    query: SongMetadataQuery
  ): Promise<ResolvedAudioSource | null> | null {
    const sources = typeof window !== "undefined" ? useSourceConfigStore.getState().sources : null;

    interface PlatformCandidate {
      id: PlatformType;
      priority: number;
      task: Promise<ResolvedAudioSource | null>;
    }

    const platformDefaults: {
      id: PlatformType;
      defaultPriority: number;
      resolver: () => Promise<ResolvedAudioSource | null>;
    }[] = [
      {
        id: "netease",
        defaultPriority: 1,
        resolver: () => this.resolveNetease(query.id || "", query),
      },
      { id: "qq", defaultPriority: 2, resolver: () => this.resolveQQMusic(query) },
      { id: "kugou", defaultPriority: 3, resolver: () => this.resolveKugou(query) },
      { id: "kuwo", defaultPriority: 4, resolver: () => this.resolveKuwo(query) },
      { id: "qishui", defaultPriority: 5, resolver: () => this.resolveQishui(query) },
    ];

    const candidates: PlatformCandidate[] = [];
    for (const p of platformDefaults) {
      const isEnabled = sources ? sources[p.id]?.enabled !== false : true;
      if (isPlatformLoggedIn(p.id) && isEnabled) {
        const priority = sources?.[p.id]?.priority ?? p.defaultPriority;
        candidates.push({
          id: p.id,
          priority,
          task: p.resolver(),
        });
      }
    }

    if (candidates.length === 0) return null;
    if (candidates.length === 1) return candidates[0].task;

    return this.weightedPlatformRace(candidates, 200);
  }

  private weightedPlatformRace(
    candidates: { id: PlatformType; priority: number; task: Promise<ResolvedAudioSource | null> }[],
    windowMs: number = 200
  ): Promise<ResolvedAudioSource | null> {
    const sorted = [...candidates].sort((a, b) => a.priority - b.priority);
    const hasHighPriority = sorted.some((c) => c.priority <= 3);

    if (!hasHighPriority) {
      return firstUsable(sorted.map((c) => c.task));
    }

    return new Promise<ResolvedAudioSource | null>((resolve) => {
      let settled = false;
      let windowExpired = false;
      let pendingCount = sorted.length;
      let firstUsableOverall: ResolvedAudioSource | null = null;
      const highPriorityResults: { priority: number; result: ResolvedAudioSource }[] = [];

      const minPriority = sorted[0].priority;

      const finish = (result: ResolvedAudioSource | null) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        resolve(result);
      };

      const timer = setTimeout(() => {
        if (settled) return;
        windowExpired = true;

        if (highPriorityResults.length > 0) {
          highPriorityResults.sort((a, b) => a.priority - b.priority);
          finish(highPriorityResults[0].result);
          return;
        }

        if (firstUsableOverall) {
          finish(firstUsableOverall);
          return;
        }
      }, windowMs);

      sorted.forEach((item) => {
        item.task
          .then((res) => {
            if (settled) return;
            pendingCount--;

            if (res?.url) {
              if (!firstUsableOverall) {
                firstUsableOverall = res;
              }

              if (item.priority <= 3) {
                highPriorityResults.push({ priority: item.priority, result: res });
                if (item.priority === minPriority) {
                  finish(res);
                  return;
                }
              } else if (windowExpired) {
                finish(res);
                return;
              }
            }

            if (pendingCount === 0) {
              if (highPriorityResults.length > 0) {
                highPriorityResults.sort((a, b) => a.priority - b.priority);
                finish(highPriorityResults[0].result);
              } else {
                finish(firstUsableOverall);
              }
            }
          })
          .catch(() => {
            if (settled) return;
            pendingCount--;
            if (pendingCount === 0) {
              if (highPriorityResults.length > 0) {
                highPriorityResults.sort((a, b) => a.priority - b.priority);
                finish(highPriorityResults[0].result);
              } else {
                finish(firstUsableOverall);
              }
            }
          });
      });
    });
  }

  /** 服务端高可用直链管道 /api/song/url。永不 reject。 */
  private async resolveSongUrlFallback(
    query: SongMetadataQuery,
    base: string
  ): Promise<ResolvedAudioSource | null> {
    try {
      const params = new URLSearchParams();
      if (query.id) params.set("id", String(query.id));
      if (query.title) params.set("title", query.title);
      if (query.artist) params.set("artist", query.artist);
      if (query.source) params.set("source", query.source);

      const res = await fetch(`${base}/api/song/url?${params.toString()}`, {
        signal: AbortSignal.timeout(6000),
        headers: query.source ? getPlatformHeaders(query.source) : {},
      });
      if (!res.ok) return null;

      const data = await res.json();
      if (data?.url && typeof data.url === "string" && data.url.startsWith("http")) {
        return {
          url: data.url,
          source: data.source || "kuwo",
          quality: data.level || "lossless",
          format: data.url.includes(".flac") ? "flac" : "mp3",
          bitrate: data.br || 320000,
          isTrial: false,
          name: `${query.title || "未知曲目"} (高可用母带流)`,
        };
      }
      return null;
    } catch (err) {
      console.warn("[MultiSourceResolver] Fallback /api/song/url resolution error:", err);
      return null;
    }
  }

  /**
   * 洛雪扩展脚本音源解析
   */
  public async resolveLxScript(query: SongMetadataQuery): Promise<ResolvedAudioSource | null> {
    try {
      const lxScripts =
        typeof window !== "undefined" ? useSourceConfigStore.getState().lxScripts : [];
      const enabledScripts = lxScripts.filter((s) => s.enabled);
      if (enabledScripts.length === 0) return null;

      const platformToLX: Record<string, string> = {
        kuwo: "kw",
        kw: "kw",
        kugou: "kg",
        kg: "kg",
        qq: "tx",
        tx: "tx",
        netease: "wy",
        wy: "wy",
      };
      const targetPlatform = platformToLX[query.source || ""] || "wy";

      const songObj: Song = {
        id: query.id || "",
        title: query.title,
        artist: query.artist || "",
        album: query.album || "",
        duration: query.duration || 240,
        cover: "/default-cover.svg",
        source: targetPlatform as any,
        audioUrl: "",
        format: "mp3",
      };

      // 沙箱写 globalThis.lx，脚本之间**必须串行**，否则会互相覆盖运行环境。
      // 串行 + 每次请求 8s 超时意味着 N 个脚本最坏 N×8s，这里用总预算封顶。
      const deadline = Date.now() + PREFERRED_BUDGET_MS;
      for (const script of enabledScripts) {
        const remaining = deadline - Date.now();
        if (remaining <= 0) {
          console.warn(
            `[MultiSourceResolver] LX script budget exhausted (${PREFERRED_BUDGET_MS}ms), ` +
              `${enabledScripts.length} enabled script(s) not tried`
          );
          break;
        }
        try {
          const lxUrlResult = await Promise.race([
            LXRunner.getMusicUrl(script, songObj, "320k"),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), remaining)),
          ]);
          if (
            lxUrlResult?.url &&
            lxUrlResult.url.startsWith("http") &&
            (await this.validateStream(lxUrlResult.url))
          ) {
            return {
              url: lxUrlResult.url,
              source: "lx_custom",
              quality: (lxUrlResult.quality as any) || "lossless",
              format: lxUrlResult.url.includes(".flac") ? "flac" : "mp3",
              bitrate: 320000,
              isTrial: false,
              name: `${query.title || "未知曲目"} (${script.name})`,
            };
          }
        } catch {
          // 单个脚本抛错继续试下一个（总预算见 deadline）
        }
      }
    } catch {
      // 洛雪链路整体失败时回落到平台竞速与兜底分支
    }
    return null;
  }

  /**
   * 酷我音乐音源解析 (严格鉴权通道)
   */
  public async resolveKuwo(query: SongMetadataQuery): Promise<ResolvedAudioSource | null> {
    const sourceConfig =
      typeof window !== "undefined" ? useSourceConfigStore.getState().sources?.kuwo : null;
    if (sourceConfig?.enabled === false) return null;
    if (!isPlatformLoggedIn("kuwo")) return null;

    const apiBase = sourceConfig?.customApiBase || getApiBase();
    const qualityPref = sourceConfig?.qualityPreference || "auto";
    const isFlac = qualityPref === "flac" || qualityPref === "hires";
    const kuwoFormat = isFlac ? "flac" : "mp3";
    const defaultBr = qualityPref === "128k" ? 128000 : isFlac ? 800000 : 320000;
    const defaultQuality = isFlac
      ? qualityPref === "hires"
        ? "hires"
        : "lossless"
      : qualityPref === "128k"
        ? "standard"
        : "high";

    // 1. 如果已有明确的酷我 RID，优先直连转换母带 URL
    if (query.id && (query.source === "kuwo" || !query.source)) {
      try {
        const rid = String(query.id).replace("MUSIC_", "").trim();
        if (/^\d+$/.test(rid)) {
          const directUrl = sourceConfig?.customApiBase
            ? `${apiBase}/api/kuwo/song/url?rid=${rid}&quality=${qualityPref}`
            : `http://antiserver.kuwo.cn/anti.s?type=convert_url&rid=${rid}&format=${kuwoFormat}&response=url`;
          const directRes = await fetch(directUrl, {
            signal: AbortSignal.timeout(3000),
            headers: getPlatformHeaders("kuwo"),
          });
          if (directRes.ok) {
            const rawText = await directRes.text();
            let streamUrl = rawText.trim();
            if (streamUrl.startsWith("{")) {
              try {
                const parsed = JSON.parse(streamUrl);
                streamUrl = parsed.url || "";
              } catch {
                // keep as is
              }
            }
            if (streamUrl && streamUrl.startsWith("http")) {
              return {
                url: streamUrl,
                source: "kuwo",
                quality: defaultQuality as any,
                format: streamUrl.includes(".flac") ? "flac" : "mp3",
                bitrate: defaultBr,
                isTrial: false,
                name: "酷我音乐 (高解析母带直通流)",
              };
            }
          }
        }
      } catch {
        // fallback to keyword search
      }
    }

    // 2. 关键词智能匹配
    if (query.title) {
      try {
        const kw = encodeURIComponent(`${query.title} ${query.artist || ""}`.trim());
        const searchRes = await fetch(`${apiBase}/api/kuwo/search?keywords=${kw}&limit=15`, {
          signal: AbortSignal.timeout(3500),
          headers: getPlatformHeaders("kuwo"),
        });
        if (searchRes.status === 401) {
          handle401Response("kuwo", 401);
          return null;
        }
        if (searchRes.ok) {
          const searchJson = await searchRes.json();
          const songs = searchJson?.songs || [];

          let bestSong: any = null;
          let highestScore = 0;

          for (const s of songs) {
            const score = calculateMatchScore(
              query.title,
              query.artist || "",
              s.title || "",
              s.artist || ""
            );
            if (score > highestScore && score >= 70) {
              highestScore = score;
              bestSong = s;
            }
          }

          if (bestSong?.id) {
            const rid = bestSong.id.replace("MUSIC_", "");
            const convertUrl = sourceConfig?.customApiBase
              ? `${apiBase}/api/kuwo/song/url?rid=${rid}&quality=${qualityPref}`
              : `http://antiserver.kuwo.cn/anti.s?type=convert_url&rid=${rid}&format=${kuwoFormat}&response=url`;
            const urlRes = await fetch(convertUrl, {
              signal: AbortSignal.timeout(3000),
              headers: getPlatformHeaders("kuwo"),
            });
            if (urlRes.ok) {
              const rawText = await urlRes.text();
              let streamUrl = rawText.trim();
              if (streamUrl.startsWith("{")) {
                try {
                  const parsed = JSON.parse(streamUrl);
                  streamUrl = parsed.url || "";
                } catch {
                  // keep as is
                }
              }
              if (streamUrl && streamUrl.startsWith("http")) {
                return {
                  url: streamUrl,
                  source: "kuwo",
                  quality: defaultQuality as any,
                  format: streamUrl.includes(".flac") ? "flac" : "mp3",
                  bitrate: defaultBr,
                  isTrial: false,
                  name: "酷我音乐 (全网高解析母带)",
                };
              }
            }
          }
        }
      } catch {
        // ignore
      }
    }

    return null;
  }

  /**
   * 获取当前歌曲在已登录平台的可用音源版本候选列表 (供用户手动选择)
   */
  public async getAvailableSourceCandidates(
    query: SongMetadataQuery
  ): Promise<ResolvedAudioSource[]> {
    const promises: Promise<ResolvedAudioSource | null>[] = [];
    if (isPlatformLoggedIn("netease")) promises.push(this.resolveNetease(query.id || "", query));
    if (isPlatformLoggedIn("qq")) promises.push(this.resolveQQMusic(query));
    if (isPlatformLoggedIn("kugou")) promises.push(this.resolveKugou(query));
    if (isPlatformLoggedIn("kuwo")) promises.push(this.resolveKuwo(query));
    if (isPlatformLoggedIn("qishui")) promises.push(this.resolveQishui(query));

    const results = await Promise.allSettled(promises);
    const candidates: ResolvedAudioSource[] = [];

    results.forEach((res) => {
      if (res.status === "fulfilled" && res.value && res.value.url) {
        candidates.push(res.value);
      }
    });

    if (candidates.length === 0) {
      candidates.push({
        url: "",
        source: "local",
        quality: "hires",
        format: "flac",
        bitrate: 2842000,
        isTrial: false,
        name: "本地母带直通源 (Local Master)",
      });
    }

    return candidates;
  }

  /**
   * 网易云原生音源嗅探与多级降级解析 (仅在登录后开放)
   */
  public async resolveNetease(
    songId: string,
    query?: SongMetadataQuery
  ): Promise<ResolvedAudioSource | null> {
    const sourceConfig =
      typeof window !== "undefined" ? useSourceConfigStore.getState().sources?.netease : null;
    if (sourceConfig?.enabled === false) return null;
    if (!isPlatformLoggedIn("netease")) return null;

    const apiBase = sourceConfig?.customApiBase || getApiBase();
    const qualityPref = sourceConfig?.qualityPreference || "auto";

    const numericId = songId ? songId.replace(/^[a-zA-Z_-]+/, "") : "";
    const effectiveId = numericId || songId;

    try {
      const name = query?.title || "";
      const artist = query?.artist || "";
      const album = query?.album || "";
      const qualityParam =
        qualityPref === "hires"
          ? "hires"
          : qualityPref === "flac"
            ? "lossless"
            : qualityPref === "128k"
              ? "standard"
              : qualityPref === "320k"
                ? "high"
                : "lossless";

      const params = new URLSearchParams({
        id: effectiveId || "",
        name,
        artist,
        album,
        quality: qualityParam,
      });

      const response = await fetch(`${apiBase}/api/song/url?${params.toString()}`, {
        signal: AbortSignal.timeout(3500),
        headers: getPlatformHeaders("netease"),
      });
      if (response.status === 401) {
        handle401Response("netease", 401);
        return null;
      }
      if (response.ok) {
        const data = await response.json();
        if (data && data.url) {
          const isTrial =
            !!data.trial ||
            !!(data.freeTrialInfo && (data.freeTrialInfo.start > 0 || data.freeTrialInfo.end > 0));

          const mappedQuality =
            data.level === "hires" || qualityPref === "hires"
              ? "hires"
              : data.level === "lossless" || qualityPref === "flac"
                ? "lossless"
                : qualityPref === "128k"
                  ? "standard"
                  : "high";

          const defaultBitrate =
            mappedQuality === "hires"
              ? 999000
              : mappedQuality === "lossless"
                ? 800000
                : mappedQuality === "standard"
                  ? 128000
                  : 320000;

          return {
            url: data.url,
            source: "netease",
            quality: mappedQuality,
            format: data.url.includes(".flac") ? "flac" : "mp3",
            bitrate: data.br || defaultBitrate,
            isTrial,
            name: isTrial ? "网易云音乐 (VIP 试听片段)" : "网易云音乐 (无损完整母带)",
          };
        }
      }
    } catch {
      // ignore
    }

    return null;
  }

  /**
   * QQ 音乐音源解析 (仅在登录后开放)
   */
  public async resolveQQMusic(query: SongMetadataQuery): Promise<ResolvedAudioSource | null> {
    const sourceConfig =
      typeof window !== "undefined" ? useSourceConfigStore.getState().sources?.qq : null;
    if (sourceConfig?.enabled === false) return null;
    if (!isPlatformLoggedIn("qq")) return null;

    const apiBase = sourceConfig?.customApiBase || getApiBase();
    const qualityPref = sourceConfig?.qualityPreference || "auto";

    try {
      const kw = encodeURIComponent(`${query.title} ${query.artist || ""}`.trim());
      const searchRes = await fetch(`${apiBase}/api/qq/search?keywords=${kw}&limit=10`, {
        signal: AbortSignal.timeout(3500),
        headers: getPlatformHeaders("qq"),
      });
      if (searchRes.status === 401) {
        handle401Response("qq", 401);
        return null;
      }
      if (searchRes.ok) {
        const searchJson = await searchRes.json();
        const songs = searchJson?.songs || [];

        let bestSong: any = null;
        let highestScore = 0;

        for (const s of songs) {
          const score = calculateMatchScore(
            query.title,
            query.artist,
            s.title || "",
            s.artist || ""
          );
          if (score > highestScore && score >= 60) {
            highestScore = score;
            bestSong = s;
          }
        }

        if (bestSong?.id) {
          const qualityParam =
            qualityPref === "hires"
              ? "hires"
              : qualityPref === "flac"
                ? "lossless"
                : qualityPref === "128k"
                  ? "standard"
                  : qualityPref === "320k"
                    ? "high"
                    : "lossless";

          const urlRes = await fetch(
            `${apiBase}/api/qq/song/url?mid=${bestSong.id}&quality=${qualityParam}&title=${encodeURIComponent(query.title)}&artist=${encodeURIComponent(query.artist || "")}`,
            { signal: AbortSignal.timeout(3500), headers: getPlatformHeaders("qq") }
          );
          if (urlRes.status === 401) {
            handle401Response("qq", 401);
            return null;
          }
          if (urlRes.ok) {
            const urlJson = await urlRes.json();
            if (urlJson?.url) {
              const mappedQuality =
                qualityPref === "hires" || urlJson.level === "hires"
                  ? "hires"
                  : qualityPref === "flac" || urlJson.level === "lossless"
                    ? "lossless"
                    : qualityPref === "128k"
                      ? "standard"
                      : "high";

              const defaultBr =
                mappedQuality === "hires"
                  ? 1411000
                  : mappedQuality === "lossless"
                    ? 800000
                    : mappedQuality === "standard"
                      ? 128000
                      : 320000;

              return {
                url: urlJson.url,
                source: "qq",
                quality: mappedQuality,
                format: urlJson.url.includes(".flac") ? "flac" : "mp3",
                bitrate: urlJson.br || defaultBr,
                isTrial: false,
                name: "QQ 音乐 (Hi-Res 无损音源)",
              };
            }
          }
        }
      }
    } catch {
      // ignore
    }

    return null;
  }

  /**
   * 酷狗音乐音源解析 (仅在登录后开放)
   */
  public async resolveKugou(query: SongMetadataQuery): Promise<ResolvedAudioSource | null> {
    const sourceConfig =
      typeof window !== "undefined" ? useSourceConfigStore.getState().sources?.kugou : null;
    if (sourceConfig?.enabled === false) return null;
    if (!isPlatformLoggedIn("kugou")) return null;

    const apiBase = sourceConfig?.customApiBase || getApiBase();
    const qualityPref = sourceConfig?.qualityPreference || "auto";

    try {
      const kw = encodeURIComponent(`${query.title} ${query.artist || ""}`.trim());
      const searchRes = await fetch(`${apiBase}/api/kugou/search?keywords=${kw}&limit=10`, {
        signal: AbortSignal.timeout(3500),
        headers: getPlatformHeaders("kugou"),
      });
      if (searchRes.status === 401) {
        handle401Response("kugou", 401);
        return null;
      }
      if (searchRes.ok) {
        const searchJson = await searchRes.json();
        const songs = searchJson?.songs || [];

        let bestSong: any = null;
        let highestScore = 0;

        for (const s of songs) {
          const score = calculateMatchScore(
            query.title,
            query.artist,
            s.title || "",
            s.artist || ""
          );
          if (score > highestScore && score >= 60) {
            highestScore = score;
            bestSong = s;
          }
        }

        if (bestSong?.id) {
          const qualityParam =
            qualityPref === "hires"
              ? "hires"
              : qualityPref === "flac"
                ? "lossless"
                : qualityPref === "128k"
                  ? "standard"
                  : qualityPref === "320k"
                    ? "high"
                    : "lossless";

          const urlRes = await fetch(
            `${apiBase}/api/kugou/song/url?hash=${bestSong.id}&title=${encodeURIComponent(query.title)}&artist=${encodeURIComponent(query.artist || "")}&quality=${qualityParam}`,
            { signal: AbortSignal.timeout(3500), headers: getPlatformHeaders("kugou") }
          );
          if (urlRes.status === 401) {
            handle401Response("kugou", 401);
            return null;
          }
          if (urlRes.ok) {
            const urlJson = await urlRes.json();
            if (urlJson?.url) {
              const mappedQuality =
                qualityPref === "hires" || urlJson.level === "hires"
                  ? "hires"
                  : qualityPref === "flac" || urlJson.level === "lossless"
                    ? "lossless"
                    : qualityPref === "128k"
                      ? "standard"
                      : "high";

              const defaultBr =
                mappedQuality === "hires"
                  ? 999000
                  : mappedQuality === "lossless"
                    ? 800000
                    : mappedQuality === "standard"
                      ? 128000
                      : 320000;

              return {
                url: urlJson.url,
                source: "kugou",
                quality: mappedQuality,
                format: urlJson.url.includes(".flac") ? "flac" : "mp3",
                bitrate: urlJson.br || defaultBr,
                isTrial: false,
                name: "酷狗音乐 (高解析母带)",
              };
            }
          }
        }
      }
    } catch {
      // ignore
    }

    return null;
  }

  /**
   * 汽水音乐音源解析 (仅在登录/配置后开放)
   */
  public async resolveQishui(query: SongMetadataQuery): Promise<ResolvedAudioSource | null> {
    const sourceConfig =
      typeof window !== "undefined" ? useSourceConfigStore.getState().sources?.qishui : null;
    if (sourceConfig?.enabled === false) return null;
    if (!isPlatformLoggedIn("qishui")) return null;

    const apiBase = sourceConfig?.customApiBase || getApiBase();
    const qualityPref = sourceConfig?.qualityPreference || "auto";

    try {
      const kw = encodeURIComponent(`${query.title} ${query.artist || ""}`.trim());
      const searchRes = await fetch(`${apiBase}/api/qishui/search?keywords=${kw}&limit=10`, {
        signal: AbortSignal.timeout(3500),
        headers: getPlatformHeaders("qishui"),
      });
      if (searchRes.status === 401) {
        handle401Response("qishui", 401);
        return null;
      }
      if (searchRes.ok) {
        const searchJson = await searchRes.json();
        const songs = searchJson?.songs || [];

        let bestSong: any = null;
        let highestScore = 0;

        for (const s of songs) {
          const score = calculateMatchScore(
            query.title,
            query.artist,
            s.title || "",
            s.artist || ""
          );
          if (score > highestScore && score >= 60) {
            highestScore = score;
            bestSong = s;
          }
        }

        if (bestSong?.id) {
          const qualityParam =
            qualityPref === "hires"
              ? "hires"
              : qualityPref === "flac"
                ? "lossless"
                : qualityPref === "128k"
                  ? "standard"
                  : qualityPref === "320k"
                    ? "high"
                    : "lossless";

          const urlRes = await fetch(
            `${apiBase}/api/qishui/song/url?id=${bestSong.id}&quality=${qualityParam}`,
            {
              signal: AbortSignal.timeout(3500),
              headers: getPlatformHeaders("qishui"),
            }
          );
          if (urlRes.ok) {
            const urlJson = await urlRes.json();
            if (urlJson?.url) {
              const mappedQuality =
                qualityPref === "hires" || urlJson.level === "hires"
                  ? "hires"
                  : qualityPref === "flac" || urlJson.level === "lossless"
                    ? "lossless"
                    : qualityPref === "128k"
                      ? "standard"
                      : "high";

              const defaultBr =
                mappedQuality === "hires"
                  ? 320000
                  : mappedQuality === "lossless"
                    ? 256000
                    : mappedQuality === "standard"
                      ? 128000
                      : 256000;

              return {
                url: urlJson.url,
                source: "qishui",
                quality: mappedQuality,
                format: "m4a",
                bitrate: urlJson.br || defaultBr,
                isTrial: false,
                name: "汽水音乐 (SpadeKey 实时解密源)",
              };
            }
          }
        }
      }
    } catch {
      // ignore
    }

    return null;
  }

  private static searchCache = new Map<string, { data: SegmentedSearchResults; expiry: number }>();

  /**
   * 全网分平台在线歌曲深度并发搜索 (仅向已登录平台与已启用洛雪脚本派发请求)
   */
  public async searchOnlineMusicSegmented(keywords: string): Promise<SegmentedSearchResults> {
    if (!keywords || !keywords.trim()) {
      return {
        netease: [],
        qq: [],
        kugou: [],
        kuwo: [],
        qishui: [],
        local: [],
        lx_custom: [],
        all: [],
      };
    }

    const trimmed = keywords.trim();
    const cacheKey = trimmed.toLowerCase();
    const now = Date.now();
    const cached = MultiSourceResolver.searchCache.get(cacheKey);
    if (cached && cached.expiry > now) {
      return cached.data;
    }

    const kw = encodeURIComponent(trimmed);
    const resolutionMode =
      typeof window !== "undefined"
        ? useSourceConfigStore.getState().resolutionMode
        : "hybrid_racing";
    const sourceConfigs =
      typeof window !== "undefined" ? useSourceConfigStore.getState().sources : null;

    const endpoints: { key: string; url: string; headers: Record<string, string> }[] = [];
    if (resolutionMode !== "lx_only") {
      if (isPlatformLoggedIn("netease") && sourceConfigs?.netease?.enabled !== false) {
        const base = sourceConfigs?.netease?.customApiBase || getApiBase();
        endpoints.push({
          key: "netease",
          url: `${base}/api/search?keywords=${kw}&limit=100`,
          headers: getPlatformHeaders("netease"),
        });
      }
      if (isPlatformLoggedIn("qq") && sourceConfigs?.qq?.enabled !== false) {
        const base = sourceConfigs?.qq?.customApiBase || getApiBase();
        endpoints.push({
          key: "qq",
          url: `${base}/api/qq/search?keywords=${kw}&limit=50`,
          headers: getPlatformHeaders("qq"),
        });
      }
      if (isPlatformLoggedIn("kugou") && sourceConfigs?.kugou?.enabled !== false) {
        const base = sourceConfigs?.kugou?.customApiBase || getApiBase();
        endpoints.push({
          key: "kugou",
          url: `${base}/api/kugou/search?keywords=${kw}&limit=100`,
          headers: getPlatformHeaders("kugou"),
        });
      }
      if (isPlatformLoggedIn("kuwo") && sourceConfigs?.kuwo?.enabled !== false) {
        const base = sourceConfigs?.kuwo?.customApiBase || getApiBase();
        endpoints.push({
          key: "kuwo",
          url: `${base}/api/kuwo/search?keywords=${kw}&limit=100`,
          headers: getPlatformHeaders("kuwo"),
        });
      }
      if (isPlatformLoggedIn("qishui") && sourceConfigs?.qishui?.enabled !== false) {
        const base = sourceConfigs?.qishui?.customApiBase || getApiBase();
        endpoints.push({
          key: "qishui",
          url: `${base}/api/qishui/search?keywords=${kw}&limit=60`,
          headers: getPlatformHeaders("qishui"),
        });
      }
    }

    const results: SegmentedSearchResults = {
      netease: [],
      qq: [],
      kugou: [],
      kuwo: [],
      qishui: [],
      local: [],
      lx_custom: [],
      all: [],
    };

    let attemptedProviderCount = 0;
    let successfulProviderCount = 0;
    const fetchTasks = endpoints.map(async (ep) => {
      attemptedProviderCount += 1;
      try {
        const r = await fetch(ep.url, { signal: AbortSignal.timeout(2800), headers: ep.headers });
        if (r.status === 401) {
          handle401Response(ep.key, 401);
          return { key: ep.key, songs: [] };
        }
        if (!r.ok) return { key: ep.key, songs: [] };
        const data = await r.json();
        successfulProviderCount += 1;
        return { key: ep.key, songs: Array.isArray(data.songs) ? data.songs : [] };
      } catch {
        return { key: ep.key, songs: [] };
      }
    });

    const isLxEnabled =
      typeof window !== "undefined"
        ? Boolean(
            useSourceConfigStore.getState().sources.lx_custom?.enabled &&
            useSourceConfigStore.getState().lxScripts.some((s) => s.enabled)
          )
        : true;

    const lxTask = async () => {
      if (!isLxEnabled) return { key: "lx_custom", songs: [] };
      attemptedProviderCount += 1;
      try {
        const lxScripts =
          typeof window !== "undefined" ? useSourceConfigStore.getState().lxScripts : [];
        const activeScript = lxScripts.find((s) => s.enabled) || {
          id: "lx-default",
          name: "LX Default",
          author: "LX",
          version: "1.0",
          description: "",
          enabled: true,
          lastUpdated: Date.now(),
          supportedActions: ["search" as const],
        };
        const lxSongs = await LXRunner.search(activeScript, keywords.trim(), 1, 100);
        successfulProviderCount += 1;
        return { key: "lx_custom", songs: lxSongs };
      } catch {
        return { key: "lx_custom", songs: [] };
      }
    };

    const responses = await Promise.allSettled([...fetchTasks, lxTask()]);
    if (attemptedProviderCount > 0 && successfulProviderCount === 0) {
      throw new Error("All enabled music search providers failed");
    }

    const seen = new Set<string>();

    responses.forEach((res) => {
      if (res.status === "fulfilled" && res.value) {
        const { key, songs } = res.value;
        const normalized: Song[] = [];

        songs.forEach((s: any) => {
          const songId = String(s.id || s.songmid || s.hash || "");
          const songName = s.name || s.title || "";
          const artistName =
            s.artist ||
            (Array.isArray(s.artists) ? s.artists.map((a: any) => a.name).join("/") : "未知歌手");
          const uniqKey = `${songName}-${artistName}-${key}`.toLowerCase();

          if (songName) {
            const item: Song = {
              id: songId,
              title: songName,
              artist: artistName,
              album: s.album || s.albumName || "精选大碟",
              duration: s.duration
                ? Math.round(s.duration > 1000 ? s.duration / 1000 : s.duration)
                : 240,
              cover: s.cover || s.picUrl || s.albumPic || "/default-cover.svg",
              source: key as any,
              audioUrl: s.audioUrl || s.url || "",
              format: s.format || "mp3",
            };
            normalized.push(item);

            if (!seen.has(uniqKey)) {
              seen.add(uniqKey);
              results.all.push(item);
            }
          }
        });

        if (key === "netease") results.netease = normalized;
        else if (key === "qq") results.qq = normalized;
        else if (key === "kugou") results.kugou = normalized;
        else if (key === "kuwo") results.kuwo = normalized;
        else if (key === "qishui") results.qishui = normalized;
        else if (key === "lx_custom") results.lx_custom = normalized;
      }
    });

    if (results.all.length > 0) {
      MultiSourceResolver.searchCache.set(cacheKey, {
        data: results,
        expiry: Date.now() + 1200000, // 20 分钟缓存
      });
    }

    return results;
  }

  /**
   * 自动全网嗅探获取高清专辑封面 (仅限已登录平台)
   */
  public async fetchOnlineCover(query: {
    id?: string;
    title: string;
    artist?: string;
    source?: string;
  }): Promise<string | null> {
    if (!query.title) return null;
    const kw = encodeURIComponent(`${query.title} ${query.artist || ""}`.trim());
    const base = getApiBase();

    // 优先 1: 网易云 CloudSearch 高清大图 (支持免登录与登录专属双轨)
    try {
      const res = await fetch(`${base}/api/search?keywords=${kw}&limit=3`, {
        signal: AbortSignal.timeout(3000),
        headers: getPlatformHeaders("netease"),
      });
      if (res.ok) {
        const data = await res.json();
        const songs = data.songs || [];
        for (const s of songs) {
          if (s.cover && s.cover.startsWith("http") && !s.cover.includes("default-cover")) {
            return s.cover;
          }
        }
      }
    } catch {
      // 网易云封面取不到就换下一个平台
    }

    // 优先 2: QQ 音乐 300x300 高清图 (支持免登录与登录专属双轨)
    try {
      const res = await fetch(`${base}/api/qq/search?keywords=${kw}&limit=3`, {
        signal: AbortSignal.timeout(3000),
        headers: getPlatformHeaders("qq"),
      });
      if (res.ok) {
        const data = await res.json();
        const songs = data.songs || [];
        for (const s of songs) {
          if (s.cover && s.cover.startsWith("http") && !s.cover.includes("default-cover")) {
            return s.cover;
          }
        }
      }
    } catch {
      // QQ 封面取不到就换下一个平台
    }

    // 优先 3: 酷狗 400x400 高清大图 (支持免登录与登录专属双轨)
    try {
      const res = await fetch(`${base}/api/kugou/search?keywords=${kw}&limit=3`, {
        signal: AbortSignal.timeout(3000),
        headers: getPlatformHeaders("kugou"),
      });
      if (res.ok) {
        const data = await res.json();
        const songs = data.songs || [];
        for (const s of songs) {
          if (s.cover && s.cover.startsWith("http") && !s.cover.includes("default-cover")) {
            return s.cover;
          }
        }
      }
    } catch {
      // 酷狗封面取不到就换下一个平台
    }

    return null;
  }

  /**
   * 全网在线歌曲综合搜索
   */
  public async searchOnlineMusic(keywords: string, limit: number = 30): Promise<Song[]> {
    const segmented = await this.searchOnlineMusicSegmented(keywords);
    return segmented.all.slice(0, limit);
  }

  /**
   * 跨全渠道 5 维加权智能优选与聚合搜索 (为 AI 助手挑选最符合资源)
   */
  public async searchBestMatchingSongResults(
    keywords: string,
    limit: number = 8
  ): Promise<SongResult[]> {
    const segmented = await this.searchOnlineMusicSegmented(keywords);
    const allCandidates: Song[] = [];

    const channels: (keyof SegmentedSearchResults)[] = [
      "netease",
      "qq",
      "kuwo",
      "kugou",
      "lx_custom",
      "local",
      "qishui",
    ];
    channels.forEach((ch) => {
      if (Array.isArray(segmented[ch])) {
        allCandidates.push(...segmented[ch]);
      }
    });

    if (allCandidates.length === 0) {
      allCandidates.push(...segmented.all);
    }

    if (allCandidates.length === 0) {
      return [];
    }

    // 解析搜索意图中的关键词（歌手与歌名提炼）
    const parts = keywords.trim().split(/\s+/);
    let targetArtist = "";
    let targetTitle = keywords.trim();
    if (parts.length >= 2) {
      targetArtist = parts[0];
      targetTitle = parts.slice(1).join(" ");
    }

    interface ScoredSong {
      song: Song;
      score: number;
      qualityLabel: string;
    }

    const scoredList: ScoredSong[] = allCandidates.map((s) => {
      let score = calculateMatchScore(targetTitle, targetArtist, s.title, s.artist);
      const altScore = calculateMatchScore(keywords, "", s.title, s.artist);
      score = Math.max(score, altScore);

      // 音质加权
      let qualityLabel = "标准音质";
      const sAny = s as any;
      if (s.format === "flac" || sAny.quality === "lossless" || sAny.quality === "hires") {
        score += 20;
        qualityLabel = "无损 FLAC";
      } else if (
        sAny.quality === "high" ||
        (sAny.bitrate && sAny.bitrate >= 320000) ||
        (sAny.bitRate && sAny.bitRate >= 320000)
      ) {
        score += 15;
        qualityLabel = "超清 320K";
      } else {
        score += 5;
      }

      // 封面有效性加分
      if (s.cover && s.cover.startsWith("http") && !s.cover.includes("default-cover")) {
        score += 5;
      }

      // 时长合理性 (大于 90s 且小于 600s 为标准歌曲长度)
      if (s.duration >= 90 && s.duration <= 600) {
        score += 10;
      } else if (s.duration < 60) {
        score -= 30; // 纯片段或短视频铃声扣分
      }

      // 官方主流渠道加分
      if (s.source === "netease" || s.source === "qq" || s.source === "kuwo") {
        score += 8;
      }

      return {
        song: s,
        score,
        qualityLabel,
      };
    });

    // 跨平台聚合去重：按规范化 (title + artist) 归组，组内取最高分代表
    const groupMap = new Map<string, ScoredSong[]>();
    scoredList.forEach((item) => {
      const key = `${normalizeString(item.song.title)}__${normalizeString(item.song.artist)}`;
      if (!groupMap.has(key)) {
        groupMap.set(key, []);
      }
      groupMap.get(key)!.push(item);
    });

    const aggregatedBest: ScoredSong[] = [];
    groupMap.forEach((items) => {
      items.sort((a, b) => b.score - a.score);
      aggregatedBest.push(items[0]);
    });

    // 全局按总分降序排列
    aggregatedBest.sort((a, b) => b.score - a.score);

    const topList = aggregatedBest.slice(0, limit);
    const maxScore = topList[0]?.score || 0;

    return topList.map((item, idx) => ({
      song: item.song,
      source: item.song.source || "netease",
      confidence: Math.max(0.5, Math.min(1.0, item.score / 150)),
      canPlay: true,
      canDownload: true,
      isBestMatch: idx === 0 && (maxScore >= 60 || topList.length === 1),
      matchScore: Math.round(item.score),
      qualityLabel: item.qualityLabel,
    }));
  }

  /**
   * 在线歌词抓取 (严格仅限已登录平台)
   */
  public async fetchOnlineLyrics(
    songId: string,
    source: string = "netease",
    query?: SongMetadataQuery
  ): Promise<{ lyrics?: string; translationLyrics?: string; transliterationLyrics?: string }> {
    if (!songId && !query?.title) return {};

    const effectiveSource = (source || query?.source || "netease").trim().toLowerCase();
    const numericId = songId ? songId.replace(/^[a-zA-Z_-]+/, "") : "";
    const effectiveId = numericId || songId;

    try {
      const params = new URLSearchParams();
      params.set("source", effectiveSource);
      if (effectiveSource === "qq") {
        if (effectiveId) params.set("mid", effectiveId);
      } else if (effectiveSource === "kugou") {
        if (effectiveId) params.set("hash", effectiveId);
      } else if (songId) {
        params.set("id", effectiveSource === "netease" ? effectiveId : songId);
      }
      if (query?.title) params.set("title", query.title);
      if (query?.artist) params.set("artist", query.artist);
      if (
        typeof query?.duration === "number" &&
        Number.isFinite(query.duration) &&
        query.duration > 0
      ) {
        params.set("duration", String(Math.round(query.duration)));
      }
      const url = `${getApiBase()}/api/lyric?${params.toString()}`;

      const res = await fetch(url, {
        signal: AbortSignal.timeout(8000),
        headers: getPlatformHeaders(effectiveSource),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.lrc?.lyric || data.lyric) {
          return {
            lyrics: data.lrc?.lyric || data.lyric || "",
            translationLyrics: data.tlyric?.lyric || data.tlyric || "",
            transliterationLyrics: data.romalrc?.lyric || data.romalrc || "",
          };
        }
      }
    } catch {
      // ignore
    }

    return {};
  }
}

export const multiSourceResolver = MultiSourceResolver.getInstance();

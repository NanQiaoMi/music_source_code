/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// 可变的依赖桩：resolutionMode / 登录态 / 洛雪脚本，各用例按需改写
const h = vi.hoisted(() => ({
  config: {
    resolutionMode: "hybrid_racing" as string,
    lxScripts: [] as { id: string; name: string; enabled: boolean; scriptContent: string }[],
    sources: {
      netease: { enabled: true },
      qq: { enabled: true },
      kugou: { enabled: false },
      kuwo: { enabled: false },
      qishui: { enabled: false },
      lx_custom: { enabled: false },
    },
  },
  loggedIn: false,
}));

vi.mock("@/store/sourceConfigStore", () => ({
  useSourceConfigStore: { getState: () => h.config },
}));

vi.mock("@/store/userAccountStore", () => ({
  isPlatformLoggedIn: (platform?: string) =>
    typeof h.loggedIn === "function" ? (h.loggedIn as any)(platform) : Boolean(h.loggedIn),
  PlatformType: {},
  useUserAccountStore: {
    getState: () => ({
      getPlatformCookie: () => null,
      handlePlatformSessionExpired: () => {},
    }),
  },
}));

vi.mock("@/store/audioSourceStore", () => ({ AudioSourceType: {} }));

vi.mock("@/lib/sources/lxRunner", () => ({
  LXRunner: { getMusicUrl: vi.fn(), search: vi.fn() },
}));

import { MultiSourceResolver } from "./MultiSourceResolver";
import { LXRunner } from "@/lib/sources/lxRunner";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 记录 fetch 调用时间与目标，按 URL 前缀决定响应时机 */
function installFetchMock(routes: { match: string; delayMs: number; body?: unknown }[]) {
  const calls: { url: string; at: number }[] = [];
  const mock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push({ url, at: performance.now() });
    const route = routes.find((r) => url.includes(r.match));
    await sleep(route?.delayMs ?? 0);
    const body = route?.body ?? {};
    return {
      ok: true,
      status: 200,
      json: async () => body,
      text: async () => JSON.stringify(body),
    } as unknown as Response;
  });
  vi.stubGlobal("fetch", mock);
  return { calls, mock };
}

const LX_SCRIPT = {
  id: "s1",
  name: "测试音源",
  enabled: true,
  scriptContent: "/* placeholder */",
};

const resolver = MultiSourceResolver.getInstance();

beforeEach(() => {
  MultiSourceResolver.clearCache();
  h.config.resolutionMode = "hybrid_racing";
  h.config.lxScripts = [LX_SCRIPT];
  h.loggedIn = false;
  (LXRunner.getMusicUrl as ReturnType<typeof vi.fn>).mockReset();
  vi.mocked(LXRunner.search).mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("MultiSourceResolver.resolvePlayableAudio 并发改造", () => {
  it("洛雪慢时兜底 /api/song/url 已在并发进行，不必等它跑完", async () => {
    // 洛雪要 5s（旧实现会先干等这 5s 才轮到兜底），兜底 120ms 就好了
    (LXRunner.getMusicUrl as ReturnType<typeof vi.fn>).mockImplementation(async () => {
      await sleep(5000);
      return null;
    });
    const { calls } = installFetchMock([
      {
        match: "/api/song/url",
        delayMs: 120,
        body: {
          url: "http://fallback.example/a.mp3",
          source: "kuwo",
          level: "lossless",
          br: 320000,
        },
      },
    ]);

    const t0 = performance.now();
    const result = await resolver.resolvePlayableAudio(
      { title: "并发测试", artist: "测试", source: "netease" },
      true
    );
    const elapsed = performance.now() - t0;

    expect(result?.url).toBe("http://fallback.example/a.mp3");
    // 兜底必须在 t≈0 就发起，而不是等洛雪预算耗尽之后才开始
    const fallbackCall = calls.find((c) => c.url.includes("/api/song/url"));
    expect(fallbackCall).toBeDefined();
    expect(fallbackCall!.at - t0).toBeLessThan(50);
    // 旧实现：5000ms 洛雪 + 兜底耗时；现在被优先分支预算封顶
    expect(elapsed).toBeLessThan(3000);
  }, 15000);

  it("洛雪在预算内成功时优先于兜底（优先级与旧实现一致）", async () => {
    (LXRunner.getMusicUrl as ReturnType<typeof vi.fn>).mockImplementation(async () => {
      await sleep(200);
      return { url: "http://lx.example/song.mp3" };
    });
    installFetchMock([
      { match: "/api/song/url", delayMs: 20, body: { url: "http://fallback.example/b.mp3" } },
    ]);

    const result = await resolver.resolvePlayableAudio(
      { title: "优先级测试", artist: "测试", source: "netease" },
      true
    );

    expect(result?.url).toBe("http://lx.example/song.mp3");
    expect(result?.source).toBe("lx_custom");
  }, 15000);

  it("lx_only 模式下不发起兜底请求", async () => {
    h.config.resolutionMode = "lx_only";
    (LXRunner.getMusicUrl as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    const { calls } = installFetchMock([
      { match: "/api/song/url", delayMs: 10, body: { url: "http://fallback.example/c.mp3" } },
    ]);

    const result = await resolver.resolvePlayableAudio(
      { title: "仅洛雪", artist: "测试", source: "netease" },
      true
    );

    expect(result).toBeNull();
    expect(calls.some((c) => c.url.includes("/api/song/url"))).toBe(false);
  }, 15000);

  it("洛雪与兜底都失败时返回 null，而不是抛出", async () => {
    (LXRunner.getMusicUrl as ReturnType<typeof vi.fn>).mockRejectedValue(new Error("script boom"));
    installFetchMock([{ match: "/api/song/url", delayMs: 5 }]); // body 默认 {}，无 url

    const result = await resolver.resolvePlayableAudio(
      { title: "全失败", artist: "测试", source: "netease" },
      true
    );

    expect(result).toBeNull();
  }, 15000);

  it("同一首歌重复解析命中缓存，不重复发起网络请求", async () => {
    (LXRunner.getMusicUrl as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    const { mock } = installFetchMock([
      { match: "/api/song/url", delayMs: 1, body: { url: "http://fallback.example/d.mp3" } },
    ]);

    const query = { title: "缓存测试", artist: "测试", source: "netease" };
    const first = await resolver.resolvePlayableAudio(query, false);
    const callsAfterFirst = mock.mock.calls.length;

    const second = await resolver.resolvePlayableAudio(query, false);
    expect(second?.url).toBe(first?.url);
    expect(mock.mock.calls.length).toBe(callsAfterFirst);
  }, 15000);
});

describe("MultiSourceResolver.searchOnlineMusicSegmented provider failures", () => {
  beforeEach(() => {
    h.loggedIn = true;
    h.config.lxScripts = [];
    h.config.sources = {
      netease: { enabled: true },
      qq: { enabled: true },
      kugou: { enabled: false },
      kuwo: { enabled: false },
      qishui: { enabled: false },
      lx_custom: { enabled: false },
    };
  });

  it("reports failure when every attempted provider request fails", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes("/api/search?")) throw new Error("network unavailable");
      return { ok: false, status: 503, json: async () => ({}) } as Response;
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(resolver.searchOnlineMusicSegmented("all-providers-fail-2026")).rejects.toThrow(
      /all enabled music search providers failed/i
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps an empty result when at least one provider succeeds without matches", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes("/api/search?")) throw new Error("network unavailable");
      return { ok: true, status: 200, json: async () => ({ songs: [] }) } as Response;
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await resolver.searchOnlineMusicSegmented("partial-success-empty-2026");

    expect(result.all).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("preserves the empty result when no provider is available to attempt", async () => {
    h.loggedIn = false;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await resolver.searchOnlineMusicSegmented("no-provider-available-2026");

    expect(result.all).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("counts a successful empty LX script result as a successful provider", async () => {
    h.loggedIn = false;
    h.config.lxScripts = [LX_SCRIPT];
    h.config.sources = {
      netease: { enabled: false },
      qq: { enabled: false },
      kugou: { enabled: false },
      kuwo: { enabled: false },
      qishui: { enabled: false },
      lx_custom: { enabled: true },
    };
    vi.mocked(LXRunner.search).mockResolvedValue([]);

    const result = await resolver.searchOnlineMusicSegmented("lx-empty-success-2026");

    expect(result.all).toEqual([]);
    expect(LXRunner.search).toHaveBeenCalledTimes(1);
  });

  it("reports failure when the only enabled LX provider fails", async () => {
    h.loggedIn = false;
    h.config.lxScripts = [LX_SCRIPT];
    h.config.sources = {
      netease: { enabled: false },
      qq: { enabled: false },
      kugou: { enabled: false },
      kuwo: { enabled: false },
      qishui: { enabled: false },
      lx_custom: { enabled: true },
    };
    vi.mocked(LXRunner.search).mockRejectedValue(new Error("script and fallback failed"));

    await expect(resolver.searchOnlineMusicSegmented("lx-provider-fails-2026")).rejects.toThrow(
      /all enabled music search providers failed/i
    );
  });
});

describe("MultiSourceResolver 加权竞速与配置门禁", () => {
  beforeEach(() => {
    MultiSourceResolver.clearCache();
    h.loggedIn = true;
    h.config.resolutionMode = "hybrid_racing";
    h.config.lxScripts = [];
  });

  it("200ms 加权竞速窗口内优先采纳高优先级平台 (priority <= 3)", async () => {
    (h.config.sources as any) = {
      netease: { enabled: true, priority: 1 },
      qq: { enabled: false },
      kugou: { enabled: true, priority: 5 },
      kuwo: { enabled: false },
      qishui: { enabled: false },
      lx_custom: { enabled: false },
    };

    installFetchMock([
      // 酷狗快速响应 (40ms)
      {
        match: "/api/kugou/search",
        delayMs: 20,
        body: { songs: [{ id: "kg123", title: "竞速测试", artist: "测试歌手" }] },
      },
      {
        match: "/api/kugou/song/url",
        delayMs: 20,
        body: { url: "http://kugou.example/fast.mp3" },
      },
      // 网易云较慢 (120ms)，但在 200ms 加权窗口内就绪，且 priority=1
      {
        match: "/api/song/url",
        delayMs: 120,
        body: { url: "http://netease.example/high-prio.mp3", level: "lossless", br: 320000 },
      },
    ]);

    const result = await resolver.resolvePlayableAudio(
      { title: "竞速测试", artist: "测试歌手" },
      true
    );

    expect(result).toBeDefined();
    expect(result?.source).toBe("netease");
    expect(result?.url).toBe("http://netease.example/high-prio.mp3");
  }, 10000);

  it("高优先级平台超时 (超过 200ms) 时退回采纳先就绪的低优先级平台结果", async () => {
    (h.config.sources as any) = {
      netease: { enabled: true, priority: 1 },
      qq: { enabled: false },
      kugou: { enabled: true, priority: 5 },
      kuwo: { enabled: false },
      qishui: { enabled: false },
      lx_custom: { enabled: false },
    };

    installFetchMock([
      // 酷狗快速响应 (40ms)
      {
        match: "/api/kugou/search",
        delayMs: 20,
        body: { songs: [{ id: "kg123", title: "超时测试", artist: "测试歌手" }] },
      },
      {
        match: "/api/kugou/song/url",
        delayMs: 20,
        body: { url: "http://kugou.example/fast.mp3" },
      },
      // 网易云超慢 (450ms)，超出 200ms 窗口
      {
        match: "/api/song/url",
        delayMs: 450,
        body: { url: "http://netease.example/slow.mp3" },
      },
    ]);

    const result = await resolver.resolvePlayableAudio(
      { title: "超时测试", artist: "测试歌手" },
      true
    );

    expect(result).toBeDefined();
    expect(result?.source).toBe("kugou");
    expect(result?.url).toBe("http://kugou.example/fast.mp3");
  }, 10000);

  it("未启用 (enabled === false) 的平台不参与竞速", async () => {
    (h.config.sources as any) = {
      netease: { enabled: false, priority: 1 },
      qq: { enabled: true, priority: 2 },
      kugou: { enabled: false },
      kuwo: { enabled: false },
      qishui: { enabled: false },
      lx_custom: { enabled: false },
    };

    const { calls } = installFetchMock([
      {
        match: "/api/qq/search",
        delayMs: 20,
        body: { songs: [{ id: "qq123", title: "门禁测试", artist: "测试" }] },
      },
      {
        match: "/api/qq/song/url",
        delayMs: 20,
        body: { url: "http://qq.example/qq.mp3" },
      },
    ]);

    const result = await resolver.resolvePlayableAudio({ title: "门禁测试", artist: "测试" }, true);

    expect(result?.source).toBe("qq");
    expect(calls.some((c) => c.url.includes("/api/search?"))).toBe(false);
    expect(calls.some((c) => c.url.includes("/api/kugou/"))).toBe(false);
  }, 10000);

  it("resolveNetease 尊重 customApiBase 和 qualityPreference", async () => {
    (h.config.sources as any) = {
      netease: {
        enabled: true,
        customApiBase: "https://custom-netease.example",
        qualityPreference: "hires",
      },
    };

    const { calls } = installFetchMock([
      {
        match: "custom-netease.example/api/song/url",
        delayMs: 10,
        body: { url: "https://custom-netease.example/song.flac", level: "hires", br: 999000 },
      },
    ]);

    const result = await resolver.resolveNetease("10086", { title: "海阔天空", artist: "Beyond" });
    expect(result).toBeDefined();
    expect(result?.quality).toBe("hires");
    const neteaseCall = calls.find((c) => c.url.includes("custom-netease.example"));
    expect(neteaseCall).toBeDefined();
    expect(neteaseCall!.url).toContain("quality=hires");
  });

  it("searchOnlineMusicSegmented 在 lx_only 模式下跳过所有官方平台搜索", async () => {
    h.config.resolutionMode = "lx_only";
    (h.config.sources as any) = {
      netease: { enabled: true },
      qq: { enabled: true },
      kugou: { enabled: true },
      kuwo: { enabled: true },
      qishui: { enabled: true },
      lx_custom: { enabled: true },
    };
    h.config.lxScripts = [LX_SCRIPT];
    vi.mocked(LXRunner.search).mockResolvedValue([]);

    const { calls } = installFetchMock([]);
    const res = await resolver.searchOnlineMusicSegmented("测试搜索");

    expect(res.all).toEqual([]);
    expect(calls.length).toBe(0);
    expect(LXRunner.search).toHaveBeenCalled();
  });
});

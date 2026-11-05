import { describe, it, expect, beforeEach, vi } from "vitest";
import { useSourceConfigStore, isSourceUsable } from "./sourceConfigStore";
import { MultiSourceResolver } from "@/services/MultiSourceResolver";

describe("sourceConfigStore", () => {
  beforeEach(() => {
    useSourceConfigStore.getState().resetToDefaults();
  });

  it("initializes with 7 default sources", () => {
    const { sources } = useSourceConfigStore.getState();
    expect(sources.netease).toBeDefined();
    expect(sources.qq).toBeDefined();
    expect(sources.kugou).toBeDefined();
    expect(sources.kuwo).toBeDefined();
    expect(sources.qishui).toBeDefined();
    expect(sources.local).toBeDefined();
    expect(sources.lx_custom).toBeDefined();
    expect(sources.netease.enabled).toBe(true);
  });

  it("removes all emoji characters from default built-in script names", () => {
    const { lxScripts } = useSourceConfigStore.getState();
    const yecao = lxScripts.find((s) => s.id === "yecao_v1");
    const yehua = lxScripts.find((s) => s.id === "yehua_v1");

    expect(yecao?.name).toBe("野草音源 v1.0");
    expect(yehua?.name).toBe("野花音源 v1.0");
    // Ensure no emojis in any script name
    lxScripts.forEach((s) => {
      expect(s.name).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
    });
  });

  it("accurately checks isSourceUsable based on source enabled state", () => {
    const store = useSourceConfigStore.getState();

    // local is enabled by default
    expect(isSourceUsable("local")).toBe(true);
    // disable local
    store.toggleSource("local");
    expect(isSourceUsable("local")).toBe(false);

    // netease is enabled by default, but depends on login state
    store.toggleSource("netease");
    expect(isSourceUsable("netease")).toBe(false);

    // lx_custom disabled
    store.setSourceConfig("lx_custom", { enabled: false });
    expect(isSourceUsable("lx_custom")).toBe(false);
  });

  it("invalidates MultiSourceResolver cache when source matrix configuration changes", async () => {
    const clearCacheSpy = vi.spyOn(MultiSourceResolver, "clearCache");
    const store = useSourceConfigStore.getState();

    store.toggleSource("qq");
    expect(clearCacheSpy).toHaveBeenCalled();

    clearCacheSpy.mockClear();
    store.setResolutionMode("lx_only");
    expect(clearCacheSpy).toHaveBeenCalled();

    clearCacheSpy.mockClear();
    store.setSourceQuality("kugou", "flac");
    expect(clearCacheSpy).toHaveBeenCalled();

    clearCacheSpy.mockClear();
    store.setSourcePriority("netease", 3);
    expect(clearCacheSpy).toHaveBeenCalled();

    clearCacheSpy.mockClear();
    store.setSourceConfig("kuwo", { customApiBase: "https://api.custom.example" });
    expect(clearCacheSpy).toHaveBeenCalled();

    clearCacheSpy.mockClear();
    store.applyPreset("pure_local_master");
    expect(clearCacheSpy).toHaveBeenCalled();

    clearCacheSpy.mockClear();
    store.resetToDefaults();
    expect(clearCacheSpy).toHaveBeenCalled();

    clearCacheSpy.mockRestore();
  });

  it("toggles source enabled status", () => {
    const store = useSourceConfigStore.getState();
    expect(store.sources.qq.enabled).toBe(true);

    store.toggleSource("qq");
    expect(useSourceConfigStore.getState().sources.qq.enabled).toBe(false);

    store.toggleSource("qq");
    expect(useSourceConfigStore.getState().sources.qq.enabled).toBe(true);
  });

  it("applies preset schemes properly", () => {
    const store = useSourceConfigStore.getState();
    store.applyPreset("pure_local_master");

    const state = useSourceConfigStore.getState();
    expect(state.activePreset).toBe("pure_local_master");
    expect(state.sources.local.enabled).toBe(true);
    expect(state.sources.netease.enabled).toBe(false);
    expect(state.sources.qq.enabled).toBe(false);
  });

  it("adds, updates and removes LX custom scripts", () => {
    const store = useSourceConfigStore.getState();
    const id = store.addLXScript({
      name: "Test Custom Source",
      author: "Tester",
      version: "1.0.0",
      description: "A test script",
      scriptUrl: "https://example.com/source.js",
      enabled: true,
      supportedActions: ["search", "songUrl"],
    });

    expect(useSourceConfigStore.getState().lxScripts.some((s) => s.id === id)).toBe(true);

    store.updateLXScript(id, { name: "Updated Source Name" });
    expect(useSourceConfigStore.getState().lxScripts.find((s) => s.id === id)?.name).toBe(
      "Updated Source Name"
    );

    store.removeLXScript(id);
    expect(useSourceConfigStore.getState().lxScripts.some((s) => s.id === id)).toBe(false);
  });

  it("exports and imports configuration JSON correctly", () => {
    const store = useSourceConfigStore.getState();
    store.setSourceQuality("kuwo", "hires");

    const exported = store.exportConfigJson();
    expect(typeof exported).toBe("string");
    expect(exported).toContain("kuwo");

    store.resetToDefaults();
    expect(useSourceConfigStore.getState().sources.kuwo.qualityPreference).toBe("auto");

    const success = store.importConfigJson(exported);
    expect(success).toBe(true);
    expect(useSourceConfigStore.getState().sources.kuwo.qualityPreference).toBe("hires");
  });

  it("surfaces a failed builtin sync instead of swallowing it", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    await expect(useSourceConfigStore.getState().syncBuiltinDesktopSources()).rejects.toThrow(
      /500/
    );
    vi.unstubAllGlobals();
  });

  it("surfaces a malformed builtin payload", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ sources: "nope" }) })
    );
    await expect(useSourceConfigStore.getState().syncBuiltinDesktopSources()).rejects.toThrow();
    vi.unstubAllGlobals();
  });

  it("surfaces a network failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    await expect(useSourceConfigStore.getState().syncBuiltinDesktopSources()).rejects.toThrow(
      "network down"
    );
    vi.unstubAllGlobals();
  });
});

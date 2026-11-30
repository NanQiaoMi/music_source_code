import { describe, expect, it } from "vitest";
import {
  rankNeteaseLyricCandidates,
  scoreNeteaseLyricCandidate,
  shouldAllowDirectNeteaseLookup,
} from "./lyricMatchScoring";

describe("lyricMatchScoring — cross-platform ID isolation & candidate ranking", () => {
  it("allows direct NetEase numeric lookup only for genuine NetEase IDs", () => {
    expect(shouldAllowDirectNeteaseLookup({ id: "186016", source: "netease" })).toEqual({
      allowed: true,
      neteaseId: "186016",
    });
    expect(shouldAllowDirectNeteaseLookup({ id: "netease_186016", source: "" })).toEqual({
      allowed: true,
      neteaseId: "186016",
    });
    // Foreign platforms MUST NEVER hit NetEase direct numeric ID lookup
    expect(shouldAllowDirectNeteaseLookup({ id: "186016", source: "qq" }).allowed).toBe(false);
    expect(shouldAllowDirectNeteaseLookup({ id: "186016", source: "kuwo" }).allowed).toBe(false);
    expect(shouldAllowDirectNeteaseLookup({ id: "186016", source: "qishui" }).allowed).toBe(false);
    expect(shouldAllowDirectNeteaseLookup({ id: "qq_186016", source: "" }).allowed).toBe(false);
    expect(shouldAllowDirectNeteaseLookup({ id: "kuwo_998877", source: "" }).allowed).toBe(false);
    expect(shouldAllowDirectNeteaseLookup({ id: "local_17123456", source: "" }).allowed).toBe(
      false
    );
    expect(
      shouldAllowDirectNeteaseLookup({ id: "186016", source: "netease", mid: "0039MnYb0qxYhV" })
        .allowed
    ).toBe(false);
  });

  it("ranks exact studio match ahead of Live, Cover, DJ Remix, and duration-mismatched versions", () => {
    const query = {
      title: "GIANTS",
      artist: "True Damage / Becky G / Keke Palmer / SOYEON / DUCKWRTH / Thutmose",
      durationSec: 191,
    };

    const ranked = rankNeteaseLyricCandidates(query, [
      {
        id: "live-1",
        name: "GIANTS (Live at Worlds 2019)",
        artists: ["True Damage"],
        durationMs: 225000,
      },
      {
        id: "cover-2",
        name: "GIANTS (Cover)",
        artists: ["Random Cover Singer"],
        durationMs: 190000,
      },
      {
        id: "inst-3",
        name: "GIANTS (伴奏)",
        artists: ["True Damage"],
        durationMs: 191000,
      },
      {
        id: "studio-4",
        name: "GIANTS",
        artists: ["True Damage", "Becky G", "Keke Palmer", "SOYEON"],
        durationMs: 191400,
      },
      {
        id: "wrong-5",
        name: "Completely Unrelated Song",
        artists: ["Nobody"],
        durationMs: 240000,
      },
    ]);

    expect(ranked[0]?.id).toBe("studio-4");
    expect(ranked.some((c) => c.id === "wrong-5")).toBe(false);
    expect(
      scoreNeteaseLyricCandidate(query, {
        id: "studio-4",
        name: "GIANTS",
        artists: ["True Damage"],
        durationMs: 191000,
      })
    ).toBeGreaterThan(
      scoreNeteaseLyricCandidate(query, {
        id: "live-1",
        name: "GIANTS (Live)",
        artists: ["True Damage"],
        durationMs: 225000,
      })
    );
  });
});

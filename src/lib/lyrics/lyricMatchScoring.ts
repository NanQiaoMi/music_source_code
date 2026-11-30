/**
 * Multi-dimensional lyric candidate scoring & cross-platform ID isolation helpers.
 *
 * Solves two root causes of inaccurate lyric loading:
 * 1. Cross-platform ID collisions (e.g. querying NetEase with a QQ / Kuwo / Kugou / Qishui / local numeric ID).
 * 2. Blind first-hit search matching that grabs Live / DJ / Remix / Cover versions with drifted timestamps.
 */

import { stripRemixSuffix } from "./lyricFallbackHelpers";

export interface LyricMatchQuery {
  title: string;
  artist?: string;
  durationSec?: number;
}

export interface NeteaseSearchCandidate {
  id: string;
  name: string;
  artists: readonly string[];
  durationMs?: number;
}

const FOREIGN_ID_PREFIX_RE =
  /^(?:qq|kuwo|kugou|qishui|local|file|upload|blob|cached|custom|idb|spotify|apple|youtube)[_-]/i;

/**
 * Determine whether `id` is safe to look up directly against NetEase's numeric song ID API.
 * Strictly blocks foreign platform sources (`qq`, `kuwo`, `kugou`, `qishui`, `local`, etc.),
 * foreign ID prefixes, and `mid`/`hash` queries so unrelated NetEase tracks are never fetched.
 */
export function shouldAllowDirectNeteaseLookup(params: {
  id: string;
  source?: string | null;
  mid?: string | null;
  hash?: string | null;
}): { allowed: boolean; neteaseId: string | null } {
  const rawId = (params.id || "").trim();
  const source = (params.source || "").trim().toLowerCase();
  const hasForeignParam = Boolean((params.mid || "").trim() || (params.hash || "").trim());

  if (!rawId || hasForeignParam) {
    return { allowed: false, neteaseId: null };
  }

  if (source && source !== "netease" && source !== "wy" && source !== "163") {
    return { allowed: false, neteaseId: null };
  }

  if (FOREIGN_ID_PREFIX_RE.test(rawId)) {
    return { allowed: false, neteaseId: null };
  }

  // Only allow bare numeric IDs or explicit NetEase prefixes (`netease_123`, `wy_123`, `ncm_123`)
  const stripped = rawId.replace(/^(?:netease|wy|ncm|163)[_-]+/i, "");
  if (!/^\d{3,15}$/.test(stripped)) {
    return { allowed: false, neteaseId: null };
  }

  return { allowed: true, neteaseId: stripped };
}

function normalizeMatchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u3000\s]+/g, " ")
    .replace(/[（([【][^）)\]】]*(?:feat\.?|ft\.?|prod\.?)[^）)\]】]*[）)\]】]/gi, " ")
    .replace(/[·•'"`’“”!?！？,，。.()（）[\]【】\-_/\\:&+~|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function splitArtistTokens(artistRaw: string): string[] {
  if (!artistRaw) return [];
  return artistRaw
    .split(/[/,&、;；×xX]|\bfeat\.?\b|\bft\.?\b/i)
    .map((part) => normalizeMatchText(part))
    .filter((part) => part.length > 0);
}

const LIVE_RE = /\b(live|concert|unplugged|现场|演唱会)\b|现场版|演唱会/i;
const REMIX_RE =
  /\b(remix|dj|club\s*mix|bootleg|mashup|edit|sped\s*up|slowed)\b|电音|慢摇|加快版|变速/i;
const COVER_RE = /\b(cover|tribute|karaoke)\b|翻唱|致敬/i;
const INST_RE = /\b(instrumental|off\s*vocal|backing\s*track)\b|伴奏|纯音乐|消音/i;

/**
 * Score a NetEase search candidate against the requested song metadata.
 * Higher is better; scores `< 12` should be rejected to prevent wrong-song lyrics.
 */
export function scoreNeteaseLyricCandidate(
  query: LyricMatchQuery,
  candidate: NeteaseSearchCandidate
): number {
  const qFull = normalizeMatchText(query.title);
  const qClean = normalizeMatchText(stripRemixSuffix(query.title));
  const cFull = normalizeMatchText(candidate.name);
  const cClean = normalizeMatchText(stripRemixSuffix(candidate.name));

  if (!qFull || !cFull) return -100;

  let score = 0;

  // 1. Title similarity
  if (cFull === qFull || (qClean && cClean === qClean)) {
    score += 52;
  } else if (
    (qClean && cClean.includes(qClean)) ||
    (cClean && qClean.includes(cClean)) ||
    cFull.includes(qFull) ||
    qFull.includes(cFull)
  ) {
    const ratio =
      Math.min(cClean.length || cFull.length, qClean.length || qFull.length) /
      Math.max(1, Math.max(cClean.length || cFull.length, qClean.length || qFull.length));
    score += Math.round(24 + ratio * 22);
  } else {
    const qTokens = new Set((qClean || qFull).split(" ").filter(Boolean));
    const cTokens = new Set((cClean || cFull).split(" ").filter(Boolean));
    let inter = 0;
    for (const t of qTokens) {
      if (cTokens.has(t)) inter += 1;
    }
    const union = qTokens.size + cTokens.size - inter;
    const jaccard = union > 0 ? inter / union : 0;
    if (jaccard >= 0.5) {
      score += Math.round(jaccard * 30);
    } else {
      score -= 34;
    }
  }

  // 2. Artist similarity
  const qArtists = splitArtistTokens(query.artist || "");
  const cArtists = candidate.artists.flatMap((a) => splitArtistTokens(a));
  if (qArtists.length > 0 && cArtists.length > 0) {
    let artistHits = 0;
    for (const qa of qArtists) {
      if (cArtists.some((ca) => ca === qa || ca.includes(qa) || qa.includes(ca))) {
        artistHits += 1;
      }
    }
    if (artistHits > 0) {
      const coverage = artistHits / Math.min(qArtists.length, cArtists.length);
      score += Math.round(20 + Math.min(1, coverage) * 18);
    } else {
      score -= 18;
    }
  }

  // 3. Duration accuracy (critical for sync — Live/Radio Edit/Extended versions drift wildly!)
  const qDur = query.durationSec ?? 0;
  const cDurSec =
    typeof candidate.durationMs === "number" && candidate.durationMs > 0
      ? candidate.durationMs / 1000
      : 0;
  if (qDur >= 15 && cDurSec >= 15) {
    const diff = Math.abs(qDur - cDurSec);
    if (diff <= 3) score += 22;
    else if (diff <= 7) score += 12;
    else if (diff <= 14) score += 3;
    else if (diff > 35) score -= 38;
    else if (diff > 20) score -= 22;
  }

  // 4. Version mismatch penalties (avoid grabbing Live/Cover/DJ/Instrumental when original was requested)
  const qRaw = `${query.title} ${query.artist || ""}`;
  const cRaw = `${candidate.name} ${candidate.artists.join(" ")}`;
  if (!INST_RE.test(qRaw) && INST_RE.test(cRaw)) score -= 45;
  if (!COVER_RE.test(qRaw) && COVER_RE.test(cRaw)) score -= 28;
  if (!REMIX_RE.test(qRaw) && REMIX_RE.test(cRaw)) score -= 22;
  if (!LIVE_RE.test(qRaw) && LIVE_RE.test(cRaw)) score -= 18;

  return score;
}

export interface RankedNeteaseLyricCandidate extends NeteaseSearchCandidate {
  score: number;
}

export const MIN_LYRIC_CANDIDATE_SCORE = 12;

export function rankNeteaseLyricCandidates(
  query: LyricMatchQuery,
  candidates: readonly NeteaseSearchCandidate[]
): RankedNeteaseLyricCandidate[] {
  const dedup = new Map<string, RankedNeteaseLyricCandidate>();
  for (const cand of candidates) {
    if (!cand.id) continue;
    const score = scoreNeteaseLyricCandidate(query, cand);
    const prev = dedup.get(cand.id);
    if (!prev || score > prev.score) {
      dedup.set(cand.id, { ...cand, score });
    }
  }
  return Array.from(dedup.values())
    .filter((c) => c.score >= MIN_LYRIC_CANDIDATE_SCORE)
    .sort((a, b) => b.score - a.score);
}

/**
 * Strict SSRF-safe host allowlist for `/api/cover/proxy`.
 */

export const ALLOWED_COVER_HOST_SUFFIXES = [
  "music.126.net",
  "y.gtimg.cn",
  "gtimg.cn",
  "qq.com",
  "kugou.com",
  "kuwo.cn",
  "kwcdn.kuwo.cn",
  "migu.cn",
  "images.unsplash.com",
  "mzstatic.com",
  "lh3.googleusercontent.com",
] as const;

const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

export function isAllowedCoverUrl(rawUrl: string): boolean {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    return false;
  }
  // Reject IP literals (IPv4 or IPv6)
  if (IPV4_RE.test(host) || host.includes(":") || host.startsWith("[")) {
    return false;
  }

  return ALLOWED_COVER_HOST_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`)
  );
}

export function buildProxiedCoverUrl(rawUrl: string): string {
  if (typeof rawUrl !== "string") return "";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/") || trimmed.startsWith("data:") || trimmed.startsWith("blob:")) {
    return trimmed;
  }
  if (!isAllowedCoverUrl(trimmed)) {
    return trimmed;
  }
  try {
    const curOrigin = typeof globalThis.location !== "undefined" ? globalThis.location.origin : "";
    if (curOrigin && new URL(trimmed).origin === curOrigin) {
      return trimmed;
    }
  } catch {
    // ignore URL origin mismatch checks
  }
  return `/api/cover/proxy?url=${encodeURIComponent(trimmed)}`;
}

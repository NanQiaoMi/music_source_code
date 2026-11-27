import { NextRequest } from "next/server";
import { isAllowedCoverUrl } from "@/lib/cover/coverProxyAllowlist";

const MAX_COVER_BYTES = 8 * 1024 * 1024; // 8MB cap

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Accept",
    },
  });
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const targetUrl = searchParams.get("url") || "";

  if (!isAllowedCoverUrl(targetUrl)) {
    return new Response("Forbidden or invalid cover URL", { status: 403 });
  }

  const headers: Record<string, string> = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
  };
  if (targetUrl.includes("music.126.net")) {
    headers.Referer = "https://music.163.com/";
  } else if (targetUrl.includes("qq.com") || targetUrl.includes("gtimg.cn")) {
    headers.Referer = "https://y.qq.com/";
  } else if (targetUrl.includes("kugou.com")) {
    headers.Referer = "https://www.kugou.com/";
  } else if (targetUrl.includes("kuwo.cn")) {
    headers.Referer = "http://www.kuwo.cn/";
  }

  try {
    const upstreamRes = await fetch(targetUrl, {
      headers,
      signal: AbortSignal.timeout(8000),
    });

    if (!upstreamRes.ok) {
      return new Response(`Upstream cover fetch failed: ${upstreamRes.status}`, {
        status: upstreamRes.status,
      });
    }

    const contentType = (upstreamRes.headers.get("content-type") || "")
      .split(";")[0]!
      .trim()
      .toLowerCase();
    if (!contentType.startsWith("image/")) {
      return new Response("Upstream returned non-image payload", { status: 502 });
    }

    const contentLength = Number(upstreamRes.headers.get("content-length") || "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_COVER_BYTES) {
      return new Response("Cover payload too large", { status: 413 });
    }

    const buf = await upstreamRes.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > MAX_COVER_BYTES) {
      return new Response("Invalid cover size", { status: 413 });
    }

    return new Response(buf, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch (err) {
    console.warn("[api/cover/proxy] Fetch failed:", err);
    return new Response("Cover proxy error", { status: 502 });
  }
}

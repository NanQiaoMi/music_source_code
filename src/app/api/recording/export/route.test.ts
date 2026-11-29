import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import {
  buildFfmpegExportArgs,
  EXPORT_FORMAT_META,
  replaceVideoExtension,
} from "@/lib/recording/exportFormats";
import { POST } from "./route";

function hasWorkingFfmpeg(): boolean {
  const probe = spawnSync("ffmpeg", ["-version"], { encoding: "utf8" });
  return probe.status === 0;
}

function createSampleWebmBuffer(): Buffer {
  const res = spawnSync("ffmpeg", [
    "-v",
    "error",
    "-f",
    "lavfi",
    "-i",
    "color=c=0x112233:s=160x90:r=30:d=0.2",
    "-f",
    "lavfi",
    "-i",
    "anullsrc=r=48000:cl=stereo",
    "-t",
    "0.2",
    "-c:v",
    "libvpx",
    "-c:a",
    "libopus",
    "-f",
    "webm",
    "pipe:1",
  ]);
  if (res.status !== 0 || !res.stdout || res.stdout.length === 0) {
    throw new Error(`Failed to synthesize sample WebM: ${res.stderr?.toString()}`);
  }
  return Buffer.isBuffer(res.stdout) ? res.stdout : Buffer.from(res.stdout);
}

describe("recording exportFormats & /api/recording/export route", () => {
  it("builds valid FFmpeg args and normalizes file extensions across mp4, mov, mkv, webm", () => {
    expect(replaceVideoExtension("MV-Demo.webm", "mp4")).toBe("MV-Demo.mp4");
    expect(replaceVideoExtension("MV-Demo.MP4", "mov")).toBe("MV-Demo.mov");
    expect(replaceVideoExtension("custom-clip", "mkv")).toBe("custom-clip.mkv");

    const mp4Args = buildFfmpegExportArgs("in.webm", "out.mp4", "mp4", 60);
    expect(mp4Args).toContain("libx264");
    expect(mp4Args).toContain("yuv420p");
    expect(mp4Args).toContain("aac");
    expect(mp4Args).toContain("+faststart");

    const movArgs = buildFfmpegExportArgs("in.webm", "out.mov", "mov", 30);
    expect(movArgs).toContain("30");
    expect(movArgs).toContain("320k");

    const mkvArgs = buildFfmpegExportArgs("in.webm", "out.mkv", "mkv", 60);
    expect(mkvArgs).toEqual(["-y", "-i", "in.webm", "-c", "copy", "out.mkv"]);
  });

  it("rejects unsupported format and empty request body with 400", async () => {
    const badFormatReq = new Request("http://localhost:3025/api/recording/export?format=avi", {
      method: "POST",
      body: new Uint8Array([1, 2, 3]),
    });
    const badFormatRes = await POST(badFormatReq);
    expect(badFormatRes.status).toBe(400);

    const noBodyReq = new Request("http://localhost:3025/api/recording/export?format=mp4", {
      method: "POST",
    });
    const noBodyRes = await POST(noBodyReq);
    expect(noBodyRes.status).toBe(400);

    const zeroBodyReq = new Request("http://localhost:3025/api/recording/export?format=mp4", {
      method: "POST",
      body: new Uint8Array(0),
    });
    const zeroBodyRes = await POST(zeroBodyReq);
    expect(zeroBodyRes.status).toBe(400);
  });

  const maybeIt = hasWorkingFfmpeg() ? it : it.skip;

  maybeIt(
    "transcodes WebM input directly into playable MP4, MOV, and MKV responses using local ffmpeg",
    async () => {
      const webmBytes = createSampleWebmBuffer();

      for (const fmt of ["mp4", "mov", "mkv"] as const) {
        const req = new Request(`http://localhost:3025/api/recording/export?format=${fmt}&fps=30`, {
          method: "POST",
          headers: { "Content-Type": "video/webm" },
          body: new Uint8Array(webmBytes),
        });

        const res = await POST(req);
        expect(res.status).toBe(200);
        expect(res.headers.get("Content-Type")).toBe(EXPORT_FORMAT_META[fmt].mimeType);
        expect(res.headers.get("X-Export-Format")).toBe(fmt);

        const outBuf = Buffer.from(await res.arrayBuffer());
        expect(outBuf.length).toBeGreaterThan(500);
      }
    },
    30_000
  );
});

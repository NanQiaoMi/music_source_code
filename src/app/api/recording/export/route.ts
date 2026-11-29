import { spawn } from "node:child_process";
import fsSync from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import {
  buildFfmpegExportArgs,
  EXPORT_FORMAT_META,
  isValidExportFormat,
} from "@/lib/recording/exportFormats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_EXPORT_BYTES = 500 * 1024 * 1024;
const FFMPEG_TIMEOUT_MS = 5 * 60 * 1000;
const STDERR_TAIL_LIMIT = 2048;

interface FfmpegRunResult {
  code: number | null;
  stderrTail: string;
  notFound: boolean;
  timedOut: boolean;
}

function runFfmpeg(args: string[]): Promise<FfmpegRunResult> {
  return new Promise((resolve) => {
    let stderrTail = "";
    let settled = false;
    let timedOut = false;

    const proc = spawn("ffmpeg", args, {
      shell: false,
      windowsHide: true,
    });

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        proc.kill("SIGKILL");
      } catch {
        // Ignore kill error
      }
    }, FFMPEG_TIMEOUT_MS);

    proc.stderr?.on("data", (chunk: Buffer | string) => {
      stderrTail += chunk.toString();
      if (stderrTail.length > STDERR_TAIL_LIMIT) {
        stderrTail = stderrTail.slice(-STDERR_TAIL_LIMIT);
      }
    });

    proc.on("error", (err: NodeJS.ErrnoException) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        code: null,
        stderrTail: err.message,
        notFound: err.code === "ENOENT",
        timedOut,
      });
    });

    proc.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        code,
        stderrTail,
        notFound: false,
        timedOut,
      });
    });
  });
}

function streamFileWithCleanup(filePath: string, tmpDir: string): ReadableStream<Uint8Array> {
  const nodeStream = fsSync.createReadStream(filePath);
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    void fs.rm(tmpDir, { recursive: true, force: true });
  };

  return new ReadableStream<Uint8Array>({
    start(controller) {
      nodeStream.on("data", (chunk: Buffer | string) => {
        const bytes = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
        controller.enqueue(new Uint8Array(bytes));
      });
      nodeStream.on("end", () => {
        controller.close();
        cleanup();
      });
      nodeStream.on("error", (err) => {
        controller.error(err);
        cleanup();
      });
    },
    cancel() {
      nodeStream.destroy();
      cleanup();
    },
  });
}

export async function POST(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const rawFormat = url.searchParams.get("format");
  if (!isValidExportFormat(rawFormat)) {
    return NextResponse.json(
      { error: "不支持的导出格式，请选择 MP4 / MOV / MKV / WebM" },
      { status: 400 }
    );
  }

  const rawFps = Number(url.searchParams.get("fps"));
  const fps = rawFps === 30 ? 30 : 60;

  if (!request.body) {
    return NextResponse.json({ error: "请求体为空，缺少录制视频数据" }, { status: 400 });
  }

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "mimi-export-"));
  let handoffToStream = false;

  try {
    const contentType = (request.headers.get("content-type") || "").toLowerCase();
    const inputExt = contentType.includes("mp4") ? "mp4" : "webm";
    const inputPath = path.join(tmpDir, `input.${inputExt}`);
    const meta = EXPORT_FORMAT_META[rawFormat];
    const outputPath = path.join(tmpDir, `output.${meta.extension}`);

    const reader = request.body.getReader();
    const handle = await fs.open(inputPath, "w");
    let bytesWritten = 0;

    try {
      let chunk = await reader.read();
      while (!chunk.done) {
        const value = chunk.value;
        if (value && value.byteLength > 0) {
          bytesWritten += value.byteLength;
          if (bytesWritten > MAX_EXPORT_BYTES) {
            return NextResponse.json({ error: "录制视频超过 500MB 导出上限" }, { status: 413 });
          }
          await handle.write(value);
        }
        chunk = await reader.read();
      }
    } finally {
      await handle.close();
    }

    if (bytesWritten === 0) {
      return NextResponse.json({ error: "请求体为空，缺少录制视频数据" }, { status: 400 });
    }

    const args = buildFfmpegExportArgs(inputPath, outputPath, rawFormat, fps);
    const result = await runFfmpeg(args);

    if (result.notFound) {
      return NextResponse.json(
        { error: "本机未检测到 FFmpeg，请安装 FFmpeg 或切换 WebM 原生直出" },
        { status: 503 }
      );
    }

    if (result.timedOut) {
      return NextResponse.json(
        { error: "FFmpeg 转码超时，请尝试缩短录制时长或改用 MKV / WebM 直出" },
        { status: 504 }
      );
    }

    if (result.code !== 0) {
      return NextResponse.json(
        {
          error: "FFmpeg 转码失败",
          detail: result.stderrTail.trim(),
        },
        { status: 500 }
      );
    }

    const stat = await fs.stat(outputPath);
    if (!stat.isFile() || stat.size === 0) {
      return NextResponse.json(
        { error: "FFmpeg 转码失败", detail: "输出文件为空" },
        { status: 500 }
      );
    }

    const bodyStream = streamFileWithCleanup(outputPath, tmpDir);
    handoffToStream = true;

    return new Response(bodyStream, {
      status: 200,
      headers: {
        "Content-Type": meta.mimeType,
        "Content-Length": String(stat.size),
        "X-Export-Format": rawFormat,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "导出失败";
    return NextResponse.json({ error: "FFmpeg 转码失败", detail: message }, { status: 500 });
  } finally {
    if (!handoffToStream) {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  }
}

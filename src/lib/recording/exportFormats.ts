export type RecordingExportFormat = "mp4" | "mov" | "mkv" | "webm";

export interface ExportFormatMeta {
  id: RecordingExportFormat;
  label: string;
  shortLabel: string;
  description: string;
  mimeType: string;
  extension: string;
}

export const EXPORT_FORMAT_ORDER: readonly RecordingExportFormat[] = ["mp4", "mov", "mkv", "webm"];

export const EXPORT_FORMAT_META: Readonly<Record<RecordingExportFormat, ExportFormatMeta>> = {
  mp4: {
    id: "mp4",
    label: "MP4 通用高清",
    shortLabel: "MP4",
    description: "H.264 + AAC，兼容 B站 / YouTube / 微信 / 手机",
    mimeType: "video/mp4",
    extension: "mp4",
  },
  mov: {
    id: "mov",
    label: "MOV 剪辑母带",
    shortLabel: "MOV",
    description: "H.264 + 320k AAC，适配 Premiere / Final Cut / 达芬奇",
    mimeType: "video/quicktime",
    extension: "mov",
  },
  mkv: {
    id: "mkv",
    label: "MKV 无损封装",
    shortLabel: "MKV",
    description: "免重编码秒级封装，100% 保留原始画质",
    mimeType: "video/x-matroska",
    extension: "mkv",
  },
  webm: {
    id: "webm",
    label: "WebM 原生直出",
    shortLabel: "WebM",
    description: "零转码秒下载原始录制流",
    mimeType: "video/webm",
    extension: "webm",
  },
};

export function isValidExportFormat(value: string | null): value is RecordingExportFormat {
  return value === "mp4" || value === "mov" || value === "mkv" || value === "webm";
}

export function replaceVideoExtension(fileName: string, format: RecordingExportFormat): string {
  const ext = EXPORT_FORMAT_META[format].extension;
  const trimmed = fileName.trim() || `recording.${ext}`;
  const stripped = trimmed.replace(/\.(mp4|mov|mkv|webm)$/i, "");
  return `${stripped}.${ext}`;
}

export function buildFfmpegExportArgs(
  inputPath: string,
  outputPath: string,
  format: RecordingExportFormat,
  fps: number
): string[] {
  const safeFps = fps === 30 ? 30 : 60;
  switch (format) {
    case "mp4":
      return [
        "-y",
        "-i",
        inputPath,
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "17",
        "-pix_fmt",
        "yuv420p",
        "-r",
        String(safeFps),
        "-c:a",
        "aac",
        "-b:a",
        "256k",
        "-movflags",
        "+faststart",
        outputPath,
      ];
    case "mov":
      return [
        "-y",
        "-i",
        inputPath,
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "16",
        "-pix_fmt",
        "yuv420p",
        "-r",
        String(safeFps),
        "-c:a",
        "aac",
        "-b:a",
        "320k",
        "-movflags",
        "+faststart",
        outputPath,
      ];
    case "mkv":
    case "webm":
    default:
      return ["-y", "-i", inputPath, "-c", "copy", outputPath];
  }
}

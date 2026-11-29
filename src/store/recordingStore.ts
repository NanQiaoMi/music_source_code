import { create } from "zustand";
import type { RecordingExportFormat } from "@/lib/recording/exportFormats";

export type { RecordingExportFormat };

export type RecordingStatus = "idle" | "recording" | "paused" | "processing" | "ready";
export type RecordingQuality = "1080p" | "2k" | "720p";
export type RecordingFps = 60 | 30;

export interface QualityPreset {
  width: number;
  height: number;
  videoBitrate: number;
  audioBitrate: number;
  label: string;
}

export const QUALITY_PRESETS: Record<RecordingQuality, QualityPreset> = {
  "2k": {
    width: 2560,
    height: 1440,
    videoBitrate: 20_000_000, // 20 Mbps
    audioBitrate: 320_000, // 320 kbps
    label: "2K 臻彩超清 (1440P)",
  },
  "1080p": {
    width: 1920,
    height: 1080,
    videoBitrate: 12_000_000, // 12 Mbps
    audioBitrate: 256_000, // 256 kbps
    label: "1080P 高清 (推荐)",
  },
  "720p": {
    width: 1280,
    height: 720,
    videoBitrate: 5_000_000, // 5 Mbps
    audioBitrate: 192_000, // 192 kbps
    label: "720P 均衡流畅",
  },
};

export interface RecordingState {
  // Runtime State
  status: RecordingStatus;
  recordingTime: number;
  videoBlob: Blob | null;
  videoUrl: string | null;
  mimeType: string;
  recordedBytes: number;
  liveFps: number;
  recordedFileName: string;

  // Configuration
  quality: RecordingQuality;
  fps: RecordingFps;
  videoBitrate: number;
  audioBitrate: number;
  includeLyrics: boolean;
  includeWatermark: boolean;
  autoSongSync: boolean;
  exportFormat: RecordingExportFormat;

  // Actions
  startRecording: () => void;
  pauseRecording: () => void;
  resumeRecording: () => void;
  stopRecording: () => void;
  setRecordingTime: (time: number | ((prev: number) => number)) => void;
  setVideoBlob: (blob: Blob | null, mimeType?: string) => void;
  setLiveStats: (bytes: number, fps?: number) => void;
  setRecordedFileName: (name: string) => void;
  setQuality: (quality: RecordingQuality) => void;
  setFps: (fps: RecordingFps) => void;
  setIncludeLyrics: (include: boolean) => void;
  setIncludeWatermark: (include: boolean) => void;
  setAutoSongSync: (autoSync: boolean) => void;
  setExportFormat: (format: RecordingExportFormat) => void;
  clearRecording: () => void;
  downloadRecording: (customFileName?: string) => void;
}

export const useRecordingStore = create<RecordingState>((set, get) => ({
  // Runtime State Defaults
  status: "idle",
  recordingTime: 0,
  videoBlob: null,
  videoUrl: null,
  mimeType: "video/webm",
  recordedBytes: 0,
  liveFps: 60,
  recordedFileName: "",

  // Configuration Defaults
  quality: "1080p",
  fps: 60,
  videoBitrate: QUALITY_PRESETS["1080p"].videoBitrate,
  audioBitrate: QUALITY_PRESETS["1080p"].audioBitrate,
  includeLyrics: true,
  includeWatermark: true,
  autoSongSync: true,
  exportFormat: "mp4",

  startRecording: () =>
    set({
      status: "recording",
      recordingTime: 0,
      recordedBytes: 0,
    }),

  pauseRecording: () => {
    const { status } = get();
    if (status === "recording") {
      set({ status: "paused" });
    }
  },

  resumeRecording: () => {
    const { status } = get();
    if (status === "paused") {
      set({ status: "recording" });
    }
  },

  stopRecording: () => set({ status: "processing" }),

  setRecordingTime: (time) =>
    set((state) => ({
      recordingTime: typeof time === "function" ? time(state.recordingTime) : time,
    })),

  setVideoBlob: (blob, mimeType = "video/webm") => {
    const { videoUrl: prevUrl } = get();
    if (prevUrl) {
      URL.revokeObjectURL(prevUrl);
    }
    const videoUrl = blob ? URL.createObjectURL(blob) : null;
    set({
      videoBlob: blob,
      videoUrl,
      mimeType,
      status: blob ? "ready" : "idle",
      recordedBytes: blob ? blob.size : 0,
    });
  },

  setLiveStats: (bytes, fps) =>
    set((state) => ({
      recordedBytes: bytes,
      liveFps: fps !== undefined ? fps : state.liveFps,
    })),

  setRecordedFileName: (recordedFileName) => set({ recordedFileName }),

  setQuality: (quality) => {
    const preset = QUALITY_PRESETS[quality];
    set({
      quality,
      videoBitrate: preset.videoBitrate,
      audioBitrate: preset.audioBitrate,
    });
  },

  setFps: (fps) => set({ fps }),

  setIncludeLyrics: (includeLyrics) => set({ includeLyrics }),

  setIncludeWatermark: (includeWatermark) => set({ includeWatermark }),

  setAutoSongSync: (autoSongSync) => set({ autoSongSync }),

  setExportFormat: (exportFormat) => set({ exportFormat }),

  clearRecording: () => {
    const { videoUrl } = get();
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }
    set({
      status: "idle",
      recordingTime: 0,
      videoBlob: null,
      videoUrl: null,
      recordedBytes: 0,
      recordedFileName: "",
    });
  },

  downloadRecording: (customFileName) => {
    const { videoBlob, recordedFileName, mimeType } = get();
    if (!videoBlob) return;

    const extension = mimeType.includes("mp4") ? "mp4" : "webm";
    const defaultName = `MIMI-Vibe-Recording-${Date.now()}.${extension}`;
    const targetName = (customFileName || recordedFileName || defaultName).trim();
    const finalName = targetName.endsWith(`.${extension}`)
      ? targetName
      : `${targetName}.${extension}`;

    const url = URL.createObjectURL(videoBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = finalName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
}));

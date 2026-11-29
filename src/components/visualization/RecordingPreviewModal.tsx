"use client";

import { useState, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRecordingStore } from "@/store/recordingStore";
import {
  EXPORT_FORMAT_META,
  EXPORT_FORMAT_ORDER,
  replaceVideoExtension,
  type RecordingExportFormat,
} from "@/lib/recording/exportFormats";
import {
  X,
  Download,
  Share2,
  Trash2,
  Video,
  Disc,
  Clock,
  HardDrive,
  Loader2,
  AlertCircle,
} from "lucide-react";

interface RecordingPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTitle?: string;
  artist?: string;
  effectName?: string;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 MB";
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function triggerBlobDownload(blob: Blob, targetName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = targetName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function RecordingPreviewModal({
  isOpen,
  onClose,
  defaultTitle = "Track",
  artist = "Artist",
  effectName = "Visualizer",
}: RecordingPreviewModalProps) {
  const {
    status,
    videoUrl,
    videoBlob,
    mimeType,
    recordingTime,
    recordedBytes,
    quality,
    fps,
    exportFormat,
    setExportFormat,
    clearRecording,
    downloadRecording,
  } = useRecordingStore();

  const [customFileName, setCustomFileName] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportErrorState, setExportErrorState] = useState<{
    blob: Blob | null;
    message: string | null;
  }>({ blob: null, message: null });
  const convertedCacheRef = useRef<WeakMap<Blob, Partial<Record<RecordingExportFormat, Blob>>>>(
    new WeakMap()
  );
  const videoRef = useRef<HTMLVideoElement>(null);

  const exportError = exportErrorState.blob === videoBlob ? exportErrorState.message : null;

  const defaultFileName = useMemo(() => {
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}_${String(now.getHours()).padStart(2, "0")}-${String(
      now.getMinutes()
    ).padStart(2, "0")}`;
    const ext = EXPORT_FORMAT_META[exportFormat].extension;
    return `${defaultTitle} - ${artist} [${effectName}] [${dateStr}].${ext}`;
  }, [defaultTitle, artist, effectName, exportFormat]);

  const fileName = customFileName ?? defaultFileName;
  const nativeFormat: RecordingExportFormat = mimeType.includes("mp4") ? "mp4" : "webm";

  if (!isOpen || status !== "ready" || !videoUrl) {
    return null;
  }

  const handleSelectFormat = (fmt: RecordingExportFormat) => {
    setExportFormat(fmt);
    setExportErrorState({ blob: videoBlob, message: null });
    if (customFileName !== null) {
      setCustomFileName(replaceVideoExtension(customFileName, fmt));
    }
  };

  const handleDownload = async () => {
    if (!videoBlob || isExporting) return;
    const finalName = replaceVideoExtension(fileName, exportFormat);

    if (exportFormat === nativeFormat) {
      downloadRecording(finalName);
      return;
    }

    const blobCache = convertedCacheRef.current.get(videoBlob);
    const cached = blobCache?.[exportFormat];
    if (cached) {
      triggerBlobDownload(cached, finalName);
      return;
    }

    setIsExporting(true);
    setExportErrorState({ blob: videoBlob, message: null });
    try {
      const response = await fetch(`/api/recording/export?format=${exportFormat}&fps=${fps}`, {
        method: "POST",
        headers: {
          "Content-Type": mimeType || "video/webm",
        },
        body: videoBlob,
      });

      if (!response.ok) {
        let errMessage = `封装失败 (HTTP ${response.status})`;
        try {
          const payload = (await response.json()) as { error?: string; detail?: string };
          if (payload?.error) {
            errMessage = payload.detail ? `${payload.error}：${payload.detail}` : payload.error;
          }
        } catch {
          // Ignore non-JSON error body
        }
        setExportErrorState({ blob: videoBlob, message: errMessage });
        return;
      }

      const outBlob = await response.blob();
      const nextMap = convertedCacheRef.current.get(videoBlob) ?? {};
      nextMap[exportFormat] = outBlob;
      convertedCacheRef.current.set(videoBlob, nextMap);
      triggerBlobDownload(outBlob, finalName);
    } catch (err) {
      setExportErrorState({
        blob: videoBlob,
        message: err instanceof Error ? err.message : "转码请求失败，可切换 WebM 原生直出",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleShare = async () => {
    if (!videoBlob || typeof navigator === "undefined" || !navigator.share) return;
    try {
      const cached = convertedCacheRef.current.get(videoBlob)?.[exportFormat];
      const shareBlob = exportFormat === nativeFormat ? videoBlob : (cached ?? videoBlob);
      const shareMime =
        shareBlob === videoBlob ? mimeType : EXPORT_FORMAT_META[exportFormat].mimeType;
      const shareName =
        shareBlob === videoBlob
          ? replaceVideoExtension(fileName, nativeFormat)
          : replaceVideoExtension(fileName, exportFormat);
      const file = new File([shareBlob], shareName, { type: shareMime });
      await navigator.share({
        title: shareName,
        text: `MIMI 音乐播放器可视化高清录制：${defaultTitle} - ${artist}`,
        files: [file],
      });
    } catch {
      // User cancelled or share rejected
    }
  };

  const handleDiscard = () => {
    clearRecording();
    onClose();
  };

  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const selectedMeta = EXPORT_FORMAT_META[exportFormat];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8">
        {/* Backdrop overlay */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/80 backdrop-blur-xl"
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 20 }}
          transition={{ type: "spring", damping: 25, stiffness: 280 }}
          className="relative w-full max-w-3xl overflow-hidden rounded-[28px] bg-[#0c0f18]/90 border border-white/[0.16] shadow-[0_32px_100px_rgba(0,0,0,0.85),inset_0_1px_1px_rgba(255,255,255,0.15)] z-10 flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <Video className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white tracking-wide">可视化录制成果</h3>
                <p className="text-xs text-white/50">已生成广播级母带画质视频</p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.08] flex items-center justify-center text-white/70 hover:text-white transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Content Body */}
          <div className="p-6 overflow-y-auto space-y-5">
            {/* Video Player */}
            <div className="relative rounded-2xl overflow-hidden bg-black/60 border border-white/[0.1] aspect-video flex items-center justify-center shadow-inner">
              <video
                ref={videoRef}
                src={videoUrl}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain"
              />
            </div>

            {/* Metrics Chips */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                <Clock className="w-4 h-4 text-amber-400/80 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-white/40 uppercase tracking-wider">时长</div>
                  <div className="text-sm font-semibold text-white tabular-nums">
                    {formatDuration(recordingTime)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                <HardDrive className="w-4 h-4 text-emerald-400/80 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-white/40 uppercase tracking-wider">文件大小</div>
                  <div className="text-sm font-semibold text-white tabular-nums">
                    {formatBytes(recordedBytes || videoBlob?.size || 0)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                <Disc className="w-4 h-4 text-cyan-400/80 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-white/40 uppercase tracking-wider">规格</div>
                  <div className="text-sm font-semibold text-white truncate">
                    {quality.toUpperCase()} · {fps}FPS
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                <Video className="w-4 h-4 text-purple-400/80 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-white/40 uppercase tracking-wider">输出容器</div>
                  <div className="text-sm font-semibold text-white truncate">
                    {selectedMeta.label}
                  </div>
                </div>
              </div>
            </div>

            {/* Export Format Selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-white/70">选择导出格式</label>
                <span className="text-[11px] text-white/45">{selectedMeta.description}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {EXPORT_FORMAT_ORDER.map((fmt) => {
                  const meta = EXPORT_FORMAT_META[fmt];
                  const active = exportFormat === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      disabled={isExporting}
                      onClick={() => handleSelectFormat(fmt)}
                      data-export-format={fmt}
                      className={`text-left px-3 py-2.5 rounded-xl border transition-all ${
                        active
                          ? "bg-amber-400/15 border-amber-400/70 text-white shadow-[0_0_20px_rgba(245,158,11,0.16)]"
                          : "bg-white/[0.03] border-white/[0.08] text-white/70 hover:bg-white/[0.08] hover:text-white"
                      } disabled:opacity-50`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold tracking-wide">{meta.shortLabel}</span>
                        {fmt === nativeFormat && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-white/70">
                            原生
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-white/50 truncate mt-0.5">{meta.label}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {exportError && (
              <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-red-500/15 border border-red-400/40 text-red-200 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span className="truncate">{exportError}</span>
                </div>
                {exportFormat !== nativeFormat && (
                  <button
                    type="button"
                    onClick={() => handleSelectFormat(nativeFormat)}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold"
                  >
                    切换 {EXPORT_FORMAT_META[nativeFormat].shortLabel} 直出
                  </button>
                )}
              </div>
            )}

            {/* Custom Filename Field */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/70 block">导出文件名称</label>
              <input
                type="text"
                value={fileName}
                onChange={(e) => setCustomFileName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.12] focus:border-amber-400/50 text-white text-sm outline-none transition-all placeholder-white/30"
                placeholder="请输入文件名..."
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-white/[0.08] bg-white/[0.02]">
            <button
              onClick={handleDiscard}
              disabled={isExporting}
              className="px-4 py-2.5 rounded-full bg-white/[0.06] hover:bg-red-500/20 hover:text-red-300 text-white/70 text-xs font-semibold border border-white/[0.08] hover:border-red-500/30 transition-all flex items-center gap-2 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>舍弃并重录</span>
            </button>

            <div className="flex items-center gap-2">
              {canShare && (
                <button
                  onClick={handleShare}
                  disabled={isExporting}
                  className="px-4 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-semibold border border-white/[0.1] transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>系统分享</span>
                </button>
              )}

              <button
                onClick={() => void handleDownload()}
                disabled={isExporting}
                className="px-6 py-2.5 rounded-full bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 text-black text-xs font-bold shadow-[0_0_24px_rgba(245,158,11,0.4)] hover:shadow-[0_0_32px_rgba(245,158,11,0.6)] hover:scale-105 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-70 disabled:cursor-wait"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>正在封装 {selectedMeta.shortLabel}...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>保存视频到本地</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

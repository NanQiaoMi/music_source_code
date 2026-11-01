"use client";

import { useState, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRecordingStore } from "@/store/recordingStore";
import { X, Download, Share2, Trash2, Video, Disc, Clock, HardDrive } from "lucide-react";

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
    clearRecording,
    downloadRecording,
  } = useRecordingStore();

  const [customFileName, setCustomFileName] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const defaultFileName = useMemo(() => {
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}_${String(now.getHours()).padStart(2, "0")}-${String(
      now.getMinutes()
    ).padStart(2, "0")}`;
    const ext = mimeType.includes("mp4") ? "mp4" : "webm";
    return `${defaultTitle} - ${artist} [${effectName}] [${dateStr}].${ext}`;
  }, [defaultTitle, artist, effectName, mimeType]);

  const fileName = customFileName ?? defaultFileName;

  if (!isOpen || status !== "ready" || !videoUrl) {
    return null;
  }

  const handleDownload = () => {
    downloadRecording(fileName);
  };

  const handleShare = async () => {
    if (!videoBlob || typeof navigator === "undefined" || !navigator.share) return;
    try {
      const file = new File([videoBlob], fileName, { type: mimeType });
      await navigator.share({
        title: fileName,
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
                  <div className="text-[11px] text-white/40 uppercase tracking-wider">编码容器</div>
                  <div className="text-sm font-semibold text-white truncate">
                    {mimeType.includes("mp4") ? "H.264 MP4" : "VP9 WebM"}
                  </div>
                </div>
              </div>
            </div>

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
              className="px-4 py-2.5 rounded-full bg-white/[0.06] hover:bg-red-500/20 hover:text-red-300 text-white/70 text-xs font-semibold border border-white/[0.08] hover:border-red-500/30 transition-all flex items-center gap-2"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>舍弃并重录</span>
            </button>

            <div className="flex items-center gap-2">
              {canShare && (
                <button
                  onClick={handleShare}
                  className="px-4 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-semibold border border-white/[0.1] transition-all flex items-center gap-2"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>系统分享</span>
                </button>
              )}

              <button
                onClick={handleDownload}
                className="px-6 py-2.5 rounded-full bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 text-black text-xs font-bold shadow-[0_0_24px_rgba(245,158,11,0.4)] hover:shadow-[0_0_32px_rgba(245,158,11,0.6)] hover:scale-105 active:scale-95 transition-all flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>保存视频到本地</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

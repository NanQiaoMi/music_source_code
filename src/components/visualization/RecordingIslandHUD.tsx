"use client";

import { motion } from "framer-motion";
import { useRecordingStore } from "@/store/recordingStore";
import { Square, Pause, Play } from "lucide-react";

interface RecordingIslandHUDProps {
  onStop: () => void;
  onTogglePause?: () => void;
}

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0.0 MB";
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

export function RecordingIslandHUD({ onStop, onTogglePause }: RecordingIslandHUDProps) {
  const { status, recordingTime, recordedBytes, liveFps, quality } = useRecordingStore();

  if (status !== "recording" && status !== "paused") {
    return null;
  }

  const isPaused = status === "paused";

  return (
    <motion.div
      initial={{ opacity: 0, y: -40, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -30, scale: 0.95 }}
      transition={{ type: "spring", damping: 22, stiffness: 260 }}
      className="fixed top-6 left-1/2 -translate-x-1/2 z-50 pointer-events-auto"
    >
      <div className="flex items-center gap-4 px-5 py-2.5 rounded-full bg-[#0a0c14]/75 backdrop-blur-3xl border border-white/[0.18] shadow-[0_16px_50px_rgba(0,0,0,0.7),inset_0_1px_1px_rgba(255,255,255,0.2)]">
        {/* Blinking indicator dot */}
        <div className="flex items-center gap-2">
          <div className="relative flex items-center justify-center w-3 h-3">
            {!isPaused && (
              <span className="absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75 animate-ping" />
            )}
            <span
              className={`relative inline-flex rounded-full h-3 w-3 ${
                isPaused ? "bg-amber-400" : "bg-red-500"
              }`}
            />
          </div>
          <span className="text-xs font-bold uppercase tracking-wider text-white/90">
            {isPaused ? "已暂停" : "REC"}
          </span>
        </div>

        {/* Vertical divider */}
        <div className="w-px h-4 bg-white/15" />

        {/* Time display */}
        <span className="font-mono text-sm font-semibold tracking-wider text-white tabular-nums">
          {formatTimer(recordingTime)}
        </span>

        {/* Data size & FPS info */}
        <div className="hidden sm:flex items-center gap-2 text-[11px] font-medium text-white/60">
          <span className="tabular-nums px-2 py-0.5 rounded-md bg-white/[0.08] border border-white/[0.06]">
            {formatBytes(recordedBytes)}
          </span>
          <span className="tabular-nums px-1.5 py-0.5 rounded-md bg-white/[0.08] border border-white/[0.06] text-amber-300/80 font-mono">
            {quality.toUpperCase()}·{liveFps}FPS
          </span>
        </div>

        {/* Control buttons */}
        <div className="flex items-center gap-1.5 ml-1">
          {onTogglePause && (
            <button
              onClick={onTogglePause}
              title={isPaused ? "继续录制" : "暂停录制"}
              className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.12] text-white flex items-center justify-center transition-all duration-200 active:scale-95"
            >
              {isPaused ? (
                <Play className="w-3.5 h-3.5 ml-0.5" />
              ) : (
                <Pause className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          <button
            onClick={onStop}
            title="结束录制并处理成果"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-500/90 hover:bg-red-500 text-white font-medium text-xs shadow-[0_0_16px_rgba(239,68,68,0.4)] transition-all duration-200 hover:scale-105 active:scale-95"
          >
            <Square className="w-3 h-3 fill-current" />
            <span>完成</span>
          </button>
        </div>
      </div>
    </motion.div>
  );
}

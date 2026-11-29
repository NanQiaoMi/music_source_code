"use client";

import { useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  useRecordingStore,
  QUALITY_PRESETS,
  RecordingQuality,
  RecordingFps,
} from "@/store/recordingStore";
import { useAudioStore } from "@/store/audioStore";
import { useStatsAchievementsStore } from "@/store/statsAchievementsStore";
import { AudioEngine } from "@/lib/audio/AudioEngine";
import { getOptimalCodec } from "@/lib/recording/codecNegotiator";
import {
  createOffscreenCompositeStream,
  OffscreenCompositeController,
} from "@/lib/recording/offscreenRenderer";
import {
  saveTempChunk,
  clearTempChunks,
  registerUnloadGuard,
  unregisterUnloadGuard,
} from "@/lib/recording/recordingPersistence";
import {
  X,
  Circle,
  Square,
  Video,
  Sparkles,
  Type,
  Music,
  Check,
  Settings2,
  Sliders,
} from "lucide-react";

interface RecordingPanelProps {
  isOpen: boolean;
  onClose: () => void;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  effectName?: string;
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function RecordingPanel({ isOpen, onClose, canvasRef, effectName }: RecordingPanelProps) {
  const {
    status,
    recordingTime,
    quality,
    fps,
    includeLyrics,
    includeWatermark,
    autoSongSync,
    videoBitrate,
    audioBitrate,
    startRecording,
    stopRecording,
    setRecordingTime,
    setVideoBlob,
    setLiveStats,
    setQuality,
    setFps,
    setIncludeLyrics,
    setIncludeWatermark,
    setAutoSongSync,
  } = useRecordingStore();

  const currentSong = useAudioStore((state) => state.currentSong);
  const currentTime = useAudioStore((state) => state.currentTime);
  const isPlaying = useAudioStore((state) => state.isPlaying);
  const hasBuiltInCanvasLyrics =
    effectName === "泰拉无限画布" || effectName === "温光浮字" || effectName === "全息恋人 MV";

  const autoSyncedBuiltInLyricsRef = useRef(false);
  useEffect(() => {
    if (!isOpen) {
      autoSyncedBuiltInLyricsRef.current = false;
      return;
    }
    if (
      !autoSyncedBuiltInLyricsRef.current &&
      status === "idle" &&
      hasBuiltInCanvasLyrics &&
      includeLyrics
    ) {
      autoSyncedBuiltInLyricsRef.current = true;
      setIncludeLyrics(false);
    }
  }, [isOpen, status, hasBuiltInCanvasLyrics, includeLyrics, setIncludeLyrics]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioDestinationRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const compositeControllerRef = useRef<OffscreenCompositeController | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const currentChunkIndexRef = useRef(0);

  // Sync composite renderer's current song and time
  useEffect(() => {
    if (compositeControllerRef.current) {
      compositeControllerRef.current.updateSong(currentSong);
    }
  }, [currentSong]);

  useEffect(() => {
    if (compositeControllerRef.current) {
      compositeControllerRef.current.updateCurrentTime(currentTime);
    }
  }, [currentTime]);

  const handleStopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch (err) {
        console.warn("MediaRecorder stop error:", err);
      }
    }

    if (compositeControllerRef.current) {
      compositeControllerRef.current.stop();
      compositeControllerRef.current = null;
    }

    const engine = AudioEngine.getInstance();
    if (audioDestinationRef.current) {
      engine.disconnectRecordingDestination(audioDestinationRef.current);
      audioDestinationRef.current = null;
    }

    unregisterUnloadGuard();
    stopRecording();
    useStatsAchievementsStore.getState().reportProToolsUsage("recording");
  }, [stopRecording]);

  // React to status changes triggered externally (e.g. from RecordingIslandHUD or shortcuts)
  useEffect(() => {
    if (
      status === "processing" &&
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      handleStopRecording();
    } else if (status === "paused" && mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.pause();
      compositeControllerRef.current?.pause();
    } else if (status === "recording" && mediaRecorderRef.current?.state === "paused") {
      mediaRecorderRef.current.resume();
      compositeControllerRef.current?.resume();
    }
  }, [status, handleStopRecording]);

  // Synchronize MediaRecorder pause/resume with Audio Playing state
  useEffect(() => {
    if (status === "recording" && !isPlaying && mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.pause();
      compositeControllerRef.current?.pause();
    } else if (
      status === "recording" &&
      isPlaying &&
      mediaRecorderRef.current?.state === "paused"
    ) {
      mediaRecorderRef.current.resume();
      compositeControllerRef.current?.resume();
    }
  }, [isPlaying, status]);

  // Clean-up or timer tick
  useEffect(() => {
    if (status === "recording") {
      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [status, setRecordingTime]);

  // Auto Song Sync: when song ends or track changes during recording
  const prevSongIdRef = useRef<string | null>(currentSong?.id || null);
  useEffect(() => {
    if (status === "recording" && autoSongSync) {
      if (prevSongIdRef.current && currentSong?.id && prevSongIdRef.current !== currentSong.id) {
        // Track switched while recording in auto sync mode -> cut and complete
        handleStopRecording();
      }
    }
    prevSongIdRef.current = currentSong?.id || null;
  }, [currentSong?.id, status, autoSongSync, handleStopRecording]);

  const handleStartRecording = async () => {
    if (!canvasRef.current) return;

    try {
      chunksRef.current = [];
      currentChunkIndexRef.current = 0;
      await clearTempChunks();

      const preset = QUALITY_PRESETS[quality];
      const codec = getOptimalCodec();

      // 1. Initialize Audio Pipe (0dB MasterGain Tap)
      const engine = AudioEngine.getInstance();
      const audioContext = engine.getContext() || engine.ensureContext();
      let audioTracks: MediaStreamTrack[] = [];

      if (audioContext) {
        const destination = audioContext.createMediaStreamDestination();
        engine.connectRecordingDestination(destination);
        audioDestinationRef.current = destination;
        audioTracks = destination.stream.getAudioTracks();
      }

      // 2. Offscreen Composite Video Stream
      const controller = createOffscreenCompositeStream({
        sourceCanvas: canvasRef.current,
        width: preset.width,
        height: preset.height,
        fps,
        includeLyrics,
        includeWatermark,
        initialSong: currentSong,
        initialTime: currentTime,
        effectName,
      });
      compositeControllerRef.current = controller;

      const videoTracks = controller.stream.getVideoTracks();

      // 3. Combined MediaStream
      const combinedStream = new MediaStream([...videoTracks, ...audioTracks]);

      // 4. Configure MediaRecorder with optimal codec
      const mediaRecorder = new MediaRecorder(combinedStream, {
        mimeType: codec.mimeType,
        videoBitsPerSecond: videoBitrate,
        audioBitsPerSecond: audioBitrate,
      });

      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
          const totalBytes = chunksRef.current.reduce((acc, c) => acc + c.size, 0);
          setLiveStats(totalBytes, fps);
          saveTempChunk(currentChunkIndexRef.current++, e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const finalBlob = new Blob(chunksRef.current, { type: codec.mimeType });
        setVideoBlob(finalBlob, codec.mimeType);
        clearTempChunks();
      };

      mediaRecorderRef.current = mediaRecorder;
      // Emit chunks every 1000ms for memory resilience
      mediaRecorder.start(1000);

      registerUnloadGuard();
      startRecording();
      // Hide side panel on start so user enjoys the view with top island HUD
      onClose();
    } catch (error) {
      console.error("Recording initialization failed:", error);
      if (audioDestinationRef.current) {
        AudioEngine.getInstance().disconnectRecordingDestination(audioDestinationRef.current);
        audioDestinationRef.current = null;
      }
      unregisterUnloadGuard();
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, x: 340 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 340 }}
        transition={{ type: "spring", damping: 26, stiffness: 240 }}
        className="fixed right-0 top-0 bottom-0 w-88 max-w-[90vw] bg-[#0c0f18]/90 backdrop-blur-3xl border-l border-white/[0.14] shadow-[0_0_80px_rgba(0,0,0,0.85)] z-50 flex flex-col"
      >
        {/* Header */}
        <div className="p-6 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-red-500/20 to-amber-500/20 border border-red-500/30 flex items-center justify-center text-red-400">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-wide">可视化高清录制</h2>
              <p className="text-xs text-white/50">广播级母带画质导出</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.08] flex items-center justify-center text-white/70 hover:text-white transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Configuration Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {status === "idle" && (
            <>
              {/* Quality Resolution Selection */}
              <div className="space-y-2.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-white/60 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-amber-400" />
                  <span>画质与分辨率规格</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["720p", "1080p", "2k"] as RecordingQuality[]).map((q) => {
                    const preset = QUALITY_PRESETS[q];
                    const isSelected = quality === q;
                    return (
                      <button
                        key={q}
                        onClick={() => setQuality(q)}
                        className={`p-3 rounded-2xl border text-center transition-all flex flex-col items-center gap-1 ${
                          isSelected
                            ? "bg-amber-400/15 border-amber-400/50 text-white shadow-[0_0_20px_rgba(245,158,11,0.2)]"
                            : "bg-white/[0.03] border-white/[0.08] text-white/70 hover:bg-white/[0.08]"
                        }`}
                      >
                        <span className="text-xs font-bold uppercase">{q}</span>
                        <span className="text-[10px] text-white/40">{preset.height}P</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* FPS Selection */}
              <div className="space-y-2.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-white/60 flex items-center gap-1.5">
                  <Settings2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>帧率选择</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {([60, 30] as RecordingFps[]).map((f) => (
                    <button
                      key={f}
                      onClick={() => setFps(f)}
                      className={`py-2 px-3 rounded-xl border text-center text-xs font-semibold transition-all ${
                        fps === f
                          ? "bg-white/20 border-white/40 text-white shadow-sm"
                          : "bg-white/[0.03] border-white/[0.08] text-white/60 hover:bg-white/[0.08]"
                      }`}
                    >
                      {f} FPS {f === 60 ? "(极速丝滑)" : "(标准均衡)"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Composition Features Switches */}
              <div className="space-y-3 pt-2 border-t border-white/[0.08]">
                <label className="text-xs font-semibold uppercase tracking-wider text-white/60 block">
                  画卷烧录与高级特性
                </label>

                {/* Subtitles Toggle */}
                <div
                  onClick={() => setIncludeLyrics(!includeLyrics)}
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center">
                      <Type className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-white">电影画报双语字幕</div>
                      <div className="text-[11px] text-white/40">居中浮现于底部12%安全区</div>
                      {hasBuiltInCanvasLyrics && includeLyrics && (
                        <div className="text-[10px] text-amber-300/90 mt-0.5">
                          当前特效已自带画布歌词，建议关闭外挂字幕避免重叠
                        </div>
                      )}
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center border transition-all ${
                      includeLyrics
                        ? "bg-purple-500 border-purple-400 text-white"
                        : "border-white/20 bg-transparent"
                    }`}
                  >
                    {includeLyrics && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                </div>

                {/* Watermark Badge Toggle */}
                <div
                  onClick={() => setIncludeWatermark(!includeWatermark)}
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-white">Hi-Res 歌曲信息徽章</div>
                      <div className="text-[11px] text-white/40">优雅胶囊角标与母带标识</div>
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center border transition-all ${
                      includeWatermark
                        ? "bg-amber-500 border-amber-400 text-black"
                        : "border-white/20 bg-transparent"
                    }`}
                  >
                    {includeWatermark && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                </div>

                {/* Auto Song Sync Toggle */}
                <div
                  onClick={() => setAutoSongSync(!autoSongSync)}
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
                      <Music className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-white">自动随曲目封包</div>
                      <div className="text-[11px] text-white/40">切歌或播完时自动保存分段</div>
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center border transition-all ${
                      autoSongSync
                        ? "bg-cyan-500 border-cyan-400 text-black"
                        : "border-white/20 bg-transparent"
                    }`}
                  >
                    {autoSongSync && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                </div>
              </div>
            </>
          )}

          {status === "recording" && (
            <div className="text-center py-12 space-y-6">
              <div className="relative inline-flex items-center justify-center">
                <span className="absolute w-24 h-24 rounded-full bg-red-500/20 animate-ping" />
                <div className="w-20 h-20 rounded-full bg-red-500/30 border border-red-500/50 flex items-center justify-center text-red-400">
                  <Video className="w-8 h-8" />
                </div>
              </div>
              <div>
                <div className="text-4xl font-mono font-bold text-white tabular-nums">
                  {formatTime(recordingTime)}
                </div>
                <div className="text-xs text-red-400 font-medium mt-1 animate-pulse">
                  正在录制母带级音视频流...
                </div>
              </div>
            </div>
          )}

          {status === "processing" && (
            <div className="text-center py-16 space-y-4">
              <div className="w-12 h-12 rounded-full border-2 border-amber-400/20 border-t-amber-400 animate-spin mx-auto" />
              <div className="text-sm font-semibold text-white">正在合成与封装视频...</div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-6 border-t border-white/[0.08] bg-white/[0.02]">
          {status === "idle" && (
            <button
              onClick={handleStartRecording}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-red-500 via-rose-500 to-amber-500 text-white font-bold text-sm shadow-[0_0_30px_rgba(239,68,68,0.4)] hover:shadow-[0_0_40px_rgba(239,68,68,0.6)] hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              <Circle className="w-4 h-4 fill-current text-white" />
              <span>开始高清录制</span>
            </button>
          )}

          {status === "recording" && (
            <button
              onClick={handleStopRecording}
              className="w-full py-4 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm border border-white/20 transition-all flex items-center justify-center gap-2"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>停止录制并生成预览</span>
            </button>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

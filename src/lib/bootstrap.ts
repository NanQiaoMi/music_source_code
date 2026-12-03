import { useAudioStore } from "@/store/audioStore";
import { useEmotionStore } from "@/store/emotionStore";
import { usePlayerStore } from "@/store/playerStore";
import { usePlaylistStore } from "@/store/playlistStore";
import { useQueueStore } from "@/store/queueStore";
import { AudioContextWatchdog } from "@/lib/audio/AudioContextWatchdog";
import type { Song } from "@/types/song";

let bootstrapPromise: Promise<boolean> | null = null;
let hasRestoredPlaybackState = false;

/**
 * bootstrapApp - Orchestrates the startup sequence of the application.
 */
export function bootstrapApp(): Promise<boolean> {
  if (!bootstrapPromise) {
    bootstrapPromise = runBootstrap().then((success) => {
      // Allow service initialization to retry after a failure without restoring
      // the old playback snapshot over state the user may have changed meanwhile.
      if (!success) bootstrapPromise = null;
      return success;
    });
  }

  return bootstrapPromise;
}

async function runBootstrap(): Promise<boolean> {
  console.log("[Bootstrap] Starting mimimusic initialization...");

  try {
    // 1. 只在本次应用生命周期开始时恢复一次，路由返回主页不能重置播放中状态。
    if (!hasRestoredPlaybackState) {
      const restoredSong = usePlayerStore.getState().currentSong;
      const restoredQueue = useQueueStore.getState().queue;
      const restoredIndex = useQueueStore.getState().currentIndex;

      if (restoredSong) {
        useAudioStore.setState({
          currentSong: restoredSong,
          isPlaying: false, // 启动时保持就绪状态，等待用户点击播放
          currentTime: usePlayerStore.getState().currentTime || 0,
          duration: usePlayerStore.getState().duration || restoredSong.duration || 0,
        });
        console.log(
          `[Bootstrap] 🎵 已恢复上次播放歌曲: 《${restoredSong.title}》- ${restoredSong.artist}`
        );
      }

      if (restoredQueue && restoredQueue.length > 0) {
        useAudioStore.setState({
          queue: restoredQueue,
          currentIndex: restoredIndex || 0,
        });
        console.log(`[Bootstrap] 📋 已恢复上次播放队列: ${restoredQueue.length} 首歌曲`);
      }

      const restoredLoopMode = usePlayerStore.getState().loopMode;
      if (restoredLoopMode) {
        useAudioStore.setState({ loopMode: restoredLoopMode });
        console.log(`[Bootstrap] 🔁 已恢复播放循环模式: ${restoredLoopMode}`);
      }

      hasRestoredPlaybackState = true;
    }

    await usePlaylistStore.getState().initializePlaylist();
    console.log("[Bootstrap] Playlist initialized.");

    useEmotionStore.getState().initializeEmotions();
    console.log("[Bootstrap] Emotion engine ready.");

    // 启动音频硬件自愈与系统健康巡检守卫
    AudioContextWatchdog.getInstance().start();

    if (process.env.NEXT_PUBLIC_DEMO_BRIDGE === "1" && typeof window !== "undefined") {
      await installDemoBridge();
    }

    console.log("[Bootstrap] Application successfully bootstrapped.");
    return true;
  } catch (error) {
    console.error("[Bootstrap] Critical failure during startup:", error);
    return false;
  }
}

async function installDemoBridge(): Promise<void> {
  const [
    { useUIStore },
    { useVisualizationStore },
    { useGestureStore },
    { useSourceConfigStore },
    { useLinerNotesStore },
    { AudioEngine },
  ] = await Promise.all([
    import("@/store/uiStore"),
    import("@/store/visualizationStore"),
    import("@/store/gestureStore"),
    import("@/store/sourceConfigStore"),
    import("@/store/linerNotesStore"),
    import("@/lib/audio/AudioEngine"),
  ]);

  const bridge = {
    setView: (view: "home" | "player" | "visualization" | "emotion") => {
      useUIStore.getState().setCurrentView(view);
    },
    openPanel: (name: Parameters<ReturnType<typeof useUIStore.getState>["openPanel"]>[0]) => {
      useUIStore.getState().openPanel(name);
    },
    closePanel: (name: Parameters<ReturnType<typeof useUIStore.getState>["closePanel"]>[0]) => {
      useUIStore.getState().closePanel(name);
    },
    closeAllPanels: () => {
      useUIStore.getState().closeAllPanels();
    },
    openSourceModal: () => {
      useSourceConfigStore.getState().openManagementModal();
    },
    closeSourceModal: () => {
      useSourceConfigStore.getState().closeManagementModal();
    },
    setEffect: (
      effect: Parameters<ReturnType<typeof useVisualizationStore.getState>["setCurrentEffect"]>[0]
    ) => {
      useVisualizationStore.getState().setCurrentEffect(effect);
    },
    triggerGestureFeedback: (
      kind: "toast" | "volume" | "speed" | "heart" | "cursor" | "clear",
      payload?: { message?: string; value?: number; x?: number; y?: number; pinching?: boolean }
    ) => {
      const g = useGestureStore.getState();
      if (kind === "clear") {
        g.setShowModeToast(false);
        g.setShowVolumePanel(false);
        g.setShowSpeedPanel(false);
        g.setShowHeartAnimation(false);
        g.setIsHandDetected(false);
        g.setIsPinching(false);
        return;
      }
      if (kind === "toast") {
        g.setModeToastMessage(payload?.message || "手势切换：下一曲");
        g.setShowModeToast(true);
      } else if (kind === "volume") {
        g.setVolumePanelValue(typeof payload?.value === "number" ? payload.value : 0.78);
        g.setShowVolumePanel(true);
      } else if (kind === "speed") {
        g.setSpeedPanelValue(typeof payload?.value === "number" ? payload.value : 1.2);
        g.setShowSpeedPanel(true);
      } else if (kind === "heart") {
        g.setShowHeartAnimation(true);
      } else if (kind === "cursor") {
        g.setIsHandDetected(true);
        g.setCursorPosition(payload?.x ?? 0.5, payload?.y ?? 0.5);
        g.setIsPinching(Boolean(payload?.pinching));
      }
    },
    playSongAtIndex: (index: number) => {
      const audio = useAudioStore.getState();
      const target = audio.queue[index];
      if (!target) return false;
      audio.playQueue(audio.queue, index);
      return true;
    },
    ensurePlaying: async (seekSec?: number) => {
      const audio = useAudioStore.getState();
      const engine = AudioEngine.getInstance();
      const ctx = engine.ensureContext();
      if (ctx && ctx.state === "suspended") {
        await ctx.resume().catch(() => undefined);
      }
      if (!audio.isPlaying) {
        audio.togglePlaybackIntent();
      }
      if (typeof seekSec === "number") {
        audio.seekTo(seekSec);
      }
    },
    seek: (sec: number) => {
      useAudioStore.getState().seekTo(sec);
    },
    getAudioSnapshot: () => {
      const audio = useAudioStore.getState();
      const engine = AudioEngine.getInstance();
      const ctx = engine.getContext();
      const analyser = engine.getAnalyser();
      let fftEnergy = 0;
      if (analyser) {
        const buf = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(buf);
        for (let i = 0; i < Math.min(64, buf.length); i++) {
          fftEnergy += buf[i];
        }
      }
      return {
        isPlaying: audio.isPlaying,
        currentTime: audio.currentTime,
        duration: audio.duration,
        title: audio.currentSong?.title || null,
        ctxState: ctx?.state || "none",
        fftEnergy,
      };
    },
    setDesktopLyricsMode: (enabled: boolean) => {
      (window as Window & { isDesktopLyricsMode?: boolean }).isDesktopLyricsMode = enabled;
    },
    replaceLibrary: (songs: Song[], linerNotes?: Record<string, string>) => {
      usePlaylistStore.setState({
        songs,
        filteredSongs: songs,
        recentPlayed: songs,
        selectedSong: songs[0] ?? null,
      });
      useQueueStore.setState({
        queue: songs,
        currentIndex: 0,
      });
      useAudioStore.setState({
        queue: songs,
        currentIndex: 0,
        currentSong: songs[0] ?? null,
        duration: songs[0]?.duration ?? 0,
      });
      if (linerNotes) {
        useLinerNotesStore.setState({
          notes: linerNotes,
          isGenerating: false,
        });
      }
    },
  };

  (window as unknown as { __CANTO_DEMO__?: typeof bridge }).__CANTO_DEMO__ = bridge;
}

import { Song } from "@/types/song";
import { renderCompositeOverlay } from "./subtitlesRenderer";

export interface OffscreenCompositeController {
  canvas: HTMLCanvasElement;
  stream: MediaStream;
  stop: () => void;
  pause: () => void;
  resume: () => void;
  updateSong: (song: Song | null) => void;
  updateCurrentTime: (time: number) => void;
}

export interface OffscreenRendererOptions {
  sourceCanvas: HTMLCanvasElement;
  width: number;
  height: number;
  fps: number;
  includeLyrics: boolean;
  includeWatermark: boolean;
  initialSong: Song | null;
  initialTime: number;
  effectName?: string;
}

export function createOffscreenCompositeStream(
  options: OffscreenRendererOptions
): OffscreenCompositeController {
  const {
    sourceCanvas,
    width,
    height,
    fps,
    includeLyrics,
    includeWatermark,
    initialSong,
    initialTime,
    effectName,
  } = options;

  const compositeCanvas = document.createElement("canvas");
  compositeCanvas.width = width;
  compositeCanvas.height = height;

  const ctx = compositeCanvas.getContext("2d", {
    alpha: false,
    desynchronized: true,
  });

  let isRunning = true;
  let isPaused = false;
  let animId: number | null = null;
  let currentSong: Song | null = initialSong;
  let currentTime: number = initialTime;

  const renderFrame = () => {
    if (!isRunning) return;

    if (!isPaused && ctx) {
      // 1. Draw source canvas scaled to target canvas
      if (sourceCanvas.width > 0 && sourceCanvas.height > 0) {
        ctx.drawImage(
          sourceCanvas,
          0,
          0,
          sourceCanvas.width,
          sourceCanvas.height,
          0,
          0,
          width,
          height
        );
      } else {
        ctx.fillStyle = "#0a0a0f";
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Render lyrics and watermark overlay
      renderCompositeOverlay(ctx, width, height, {
        includeLyrics,
        includeWatermark,
        currentTime,
        currentSong,
        effectName,
      });
    }

    animId = requestAnimationFrame(renderFrame);
  };

  animId = requestAnimationFrame(renderFrame);

  const stream = compositeCanvas.captureStream(fps);

  return {
    canvas: compositeCanvas,
    stream,
    stop: () => {
      isRunning = false;
      if (animId !== null) {
        cancelAnimationFrame(animId);
        animId = null;
      }
    },
    pause: () => {
      isPaused = true;
    },
    resume: () => {
      isPaused = false;
    },
    updateSong: (song: Song | null) => {
      currentSong = song;
    },
    updateCurrentTime: (time: number) => {
      currentTime = time;
    },
  };
}

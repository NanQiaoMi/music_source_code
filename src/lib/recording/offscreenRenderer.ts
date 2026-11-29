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

export interface AspectCoverCrop {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * Compute center-aligned object-fit: cover source crop preserving exact destination aspect ratio
 * so non-16:9 browser windows never stretch or squash exported video frames.
 */
export function computeAspectCoverCrop(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): AspectCoverCrop {
  const safeSrcW = Math.max(1, srcW);
  const safeSrcH = Math.max(1, srcH);
  const safeDstW = Math.max(1, dstW);
  const safeDstH = Math.max(1, dstH);

  const srcAspect = safeSrcW / safeSrcH;
  const dstAspect = safeDstW / safeDstH;

  let sw = safeSrcW;
  let sh = safeSrcH;
  if (srcAspect > dstAspect) {
    sw = safeSrcH * dstAspect;
  } else if (srcAspect < dstAspect) {
    sh = safeSrcW / dstAspect;
  }

  sw = Math.min(safeSrcW, Math.max(1, sw));
  sh = Math.min(safeSrcH, Math.max(1, sh));
  const sx = Math.max(0, (safeSrcW - sw) * 0.5);
  const sy = Math.max(0, (safeSrcH - sh) * 0.5);

  return { sx, sy, sw, sh };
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
      // 1. Draw source canvas center-cropped to exact target aspect ratio (zero window distortion)
      if (sourceCanvas.width > 0 && sourceCanvas.height > 0) {
        const crop = computeAspectCoverCrop(sourceCanvas.width, sourceCanvas.height, width, height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(sourceCanvas, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, width, height);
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

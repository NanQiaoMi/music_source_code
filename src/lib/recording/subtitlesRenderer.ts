import { Song } from "@/types/song";
import { lyricsSearchService, LyricLine } from "@/services/lyricsSearchService";

interface SubtitleCache {
  songId: string | null;
  lyrics: LyricLine[];
  translationLyrics: LyricLine[];
}

const subtitleCache: SubtitleCache = {
  songId: null,
  lyrics: [],
  translationLyrics: [],
};

export function updateSubtitleCache(song: Song | null): void {
  if (!song) {
    subtitleCache.songId = null;
    subtitleCache.lyrics = [];
    subtitleCache.translationLyrics = [];
    return;
  }

  if (subtitleCache.songId === song.id) {
    return;
  }

  subtitleCache.songId = song.id;
  subtitleCache.lyrics = song.lyrics ? lyricsSearchService.parseLyrics(song.lyrics) : [];
  subtitleCache.translationLyrics = song.translationLyrics
    ? lyricsSearchService.parseLyrics(song.translationLyrics)
    : [];
}

export function getCurrentSubtitleLines(currentTime: number): {
  primary: string;
  secondary: string;
} {
  const { lyrics, translationLyrics } = subtitleCache;
  if (!lyrics.length) {
    return { primary: "", secondary: "" };
  }

  // Find line with time <= currentTime
  let activeIndex = -1;
  for (let i = 0; i < lyrics.length; i++) {
    if (lyrics[i].time <= currentTime) {
      activeIndex = i;
    } else {
      break;
    }
  }

  if (activeIndex === -1) {
    return { primary: "", secondary: "" };
  }

  const primary = lyrics[activeIndex].text;
  let secondary = "";

  if (translationLyrics.length) {
    let transIndex = -1;
    for (let i = 0; i < translationLyrics.length; i++) {
      if (translationLyrics[i].time <= currentTime) {
        transIndex = i;
      } else {
        break;
      }
    }
    if (transIndex !== -1 && translationLyrics[transIndex]) {
      secondary = translationLyrics[transIndex].text;
    }
  }

  return { primary, secondary };
}

export interface RenderOverlayOptions {
  includeLyrics: boolean;
  includeWatermark: boolean;
  currentTime: number;
  currentSong: Song | null;
  effectName?: string;
}

export function renderCompositeOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: RenderOverlayOptions
): void {
  const { includeLyrics, includeWatermark, currentTime, currentSong, effectName } = options;

  if (includeWatermark && currentSong) {
    renderWatermarkBadge(ctx, width, height, currentSong, effectName);
  }

  if (includeLyrics && currentSong) {
    updateSubtitleCache(currentSong);
    const { primary, secondary } = getCurrentSubtitleLines(currentTime);
    if (primary) {
      renderCinemaSubtitles(ctx, width, height, primary, secondary);
    }
  }
}

function renderWatermarkBadge(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  song: Song,
  effectName?: string
): void {
  ctx.save();

  const scale = width / 1920;
  const paddingX = 18 * scale;
  const paddingY = 8 * scale;
  const fontSize = Math.max(12, Math.round(14 * scale));
  const iconRadius = 4 * scale;

  ctx.font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif`;

  const infoText = `Hi-Res Lossless · ${song.title} - ${song.artist}${effectName ? ` [${effectName}]` : ""} · MIMI Vibe`;
  const textWidth = ctx.measureText(infoText).width;
  const badgeWidth = textWidth + paddingX * 2 + iconRadius * 2 + 10 * scale;
  const badgeHeight = fontSize + paddingY * 2;

  const posX = 32 * scale;
  const posY = 32 * scale;
  const cornerRadius = badgeHeight / 2;

  // Background glass pill
  ctx.beginPath();
  ctx.roundRect(posX, posY, badgeWidth, badgeHeight, cornerRadius);
  ctx.fillStyle = "rgba(10, 12, 20, 0.65)";
  ctx.fill();

  ctx.lineWidth = 1 * scale;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.stroke();

  // Glowing dot
  const dotX = posX + paddingX + iconRadius;
  const dotY = posY + badgeHeight / 2;
  ctx.beginPath();
  ctx.arc(dotX, dotY, iconRadius, 0, Math.PI * 2);
  ctx.fillStyle = "#F59E0B"; // Amber glowing dot
  ctx.shadowColor = "#F59E0B";
  ctx.shadowBlur = 8 * scale;
  ctx.fill();

  // Text
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.textBaseline = "middle";
  ctx.fillText(infoText, dotX + iconRadius + 8 * scale, dotY);

  ctx.restore();
}

function renderCinemaSubtitles(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  primary: string,
  secondary: string
): void {
  ctx.save();

  const scale = width / 1920;
  const primaryFontSize = Math.max(18, Math.round(30 * scale));
  const secondaryFontSize = Math.max(13, Math.round(18 * scale));

  const bottomY = height * 0.88; // 12% bottom safe area
  const centerX = width / 2;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Soft bottom background vignette/gradient for contrast
  const gradientHeight = 120 * scale;
  const vignette = ctx.createLinearGradient(
    0,
    bottomY - gradientHeight / 2,
    0,
    bottomY + gradientHeight / 2
  );
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(0.5, "rgba(0, 0, 0, 0.45)");
  vignette.addColorStop(1, "rgba(0, 0, 0, 0)");

  ctx.fillStyle = vignette;
  ctx.fillRect(0, bottomY - gradientHeight / 2, width, gradientHeight);

  // Primary Line
  ctx.font = `700 ${primaryFontSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`;
  ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
  ctx.shadowBlur = 12 * scale;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 2 * scale;

  ctx.fillStyle = "#FFFFFF";
  const primaryY = secondary ? bottomY - (secondaryFontSize / 2 + 4 * scale) : bottomY;
  ctx.fillText(primary, centerX, primaryY);

  // Secondary Translation Line (if present)
  if (secondary) {
    ctx.font = `400 ${secondaryFontSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`;
    ctx.shadowBlur = 8 * scale;
    ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
    const secondaryY = bottomY + (primaryFontSize / 2 + 4 * scale);
    ctx.fillText(secondary, centerX, secondaryY);
  }

  ctx.restore();
}

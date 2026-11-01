/**
 * Codec Negotiator for MediaRecorder
 * Dynamically queries supported container and codec combinations in order of visual fidelity.
 */

export interface CodecInfo {
  mimeType: string;
  container: "webm" | "mp4";
  extension: "webm" | "mp4";
  videoCodec: string;
  audioCodec: string;
}

const CANDIDATE_MIME_TYPES = [
  // VP9 + Opus (Best web fidelity & compression)
  {
    mimeType: "video/webm;codecs=vp9,opus",
    container: "webm",
    extension: "webm",
    videoCodec: "vp9",
    audioCodec: "opus",
  },
  // VP8 + Opus (Chromium fallback)
  {
    mimeType: "video/webm;codecs=vp8,opus",
    container: "webm",
    extension: "webm",
    videoCodec: "vp8",
    audioCodec: "opus",
  },
  // Generic VP9 WebM
  {
    mimeType: "video/webm;codecs=vp9",
    container: "webm",
    extension: "webm",
    videoCodec: "vp9",
    audioCodec: "vorbis",
  },
  // Generic WebM
  {
    mimeType: "video/webm",
    container: "webm",
    extension: "webm",
    videoCodec: "default",
    audioCodec: "default",
  },
  // H.264 + AAC MP4 (Safari / Apple Silicon hardware acceleration)
  {
    mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    container: "mp4",
    extension: "mp4",
    videoCodec: "h264",
    audioCodec: "aac",
  },
  {
    mimeType: "video/mp4;codecs=avc1",
    container: "mp4",
    extension: "mp4",
    videoCodec: "h264",
    audioCodec: "default",
  },
  {
    mimeType: "video/mp4",
    container: "mp4",
    extension: "mp4",
    videoCodec: "default",
    audioCodec: "default",
  },
] as const;

export function getOptimalCodec(): CodecInfo {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return {
      mimeType: "video/webm",
      container: "webm",
      extension: "webm",
      videoCodec: "default",
      audioCodec: "default",
    };
  }

  for (const candidate of CANDIDATE_MIME_TYPES) {
    try {
      if (MediaRecorder.isTypeSupported(candidate.mimeType)) {
        return candidate as CodecInfo;
      }
    } catch {
      // Continue searching
    }
  }

  return {
    mimeType: "video/webm",
    container: "webm",
    extension: "webm",
    videoCodec: "default",
    audioCodec: "default",
  };
}

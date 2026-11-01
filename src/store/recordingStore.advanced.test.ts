import { describe, it, expect, beforeEach } from "vitest";
import { useRecordingStore } from "./recordingStore";

describe("useRecordingStore advanced features", () => {
  beforeEach(() => {
    useRecordingStore.getState().clearRecording();
  });

  it("updates resolution preset and bitrates properly", () => {
    const store = useRecordingStore.getState();
    store.setQuality("2k");
    expect(useRecordingStore.getState().quality).toBe("2k");
    expect(useRecordingStore.getState().videoBitrate).toBe(20_000_000);
    expect(useRecordingStore.getState().audioBitrate).toBe(320_000);

    store.setQuality("720p");
    expect(useRecordingStore.getState().quality).toBe("720p");
    expect(useRecordingStore.getState().videoBitrate).toBe(5_000_000);
  });

  it("supports pause and resume state transitions", () => {
    const store = useRecordingStore.getState();
    store.startRecording();
    expect(useRecordingStore.getState().status).toBe("recording");

    store.pauseRecording();
    expect(useRecordingStore.getState().status).toBe("paused");

    store.resumeRecording();
    expect(useRecordingStore.getState().status).toBe("recording");

    store.stopRecording();
    expect(useRecordingStore.getState().status).toBe("processing");
  });

  it("tracks recorded chunks and live metrics", () => {
    const store = useRecordingStore.getState();
    store.startRecording();
    store.setLiveStats(1024 * 1024 * 5, 60);

    expect(useRecordingStore.getState().recordedBytes).toBe(5242880);
    expect(useRecordingStore.getState().liveFps).toBe(60);
  });

  it("manages toggle settings for subtitles and watermarks", () => {
    const store = useRecordingStore.getState();
    store.setIncludeLyrics(false);
    expect(useRecordingStore.getState().includeLyrics).toBe(false);

    store.setIncludeWatermark(false);
    expect(useRecordingStore.getState().includeWatermark).toBe(false);

    store.setAutoSongSync(false);
    expect(useRecordingStore.getState().autoSongSync).toBe(false);
  });
});

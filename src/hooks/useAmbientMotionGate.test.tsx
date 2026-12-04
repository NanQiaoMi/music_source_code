import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act } from "react";
import { createRoot, Root } from "react-dom/client";

const playback = vi.hoisted(() => ({ isPlaying: false }));
const media = vi.hoisted(() => ({ reduced: false }));

vi.mock("@/hooks/usePlaybackClock", () => ({
  usePlaybackClock: <T,>(selector: (s: { isPlaying: boolean }) => T) => selector(playback),
}));
vi.mock("@/hooks/useMediaQuery", () => ({
  useMediaQuery: () => media.reduced,
}));

import { useUiShellStore } from "@/store/uiShellStore";
import {
  AMBIENT_MOTION_ATTR,
  resolveAmbientMotion,
  useAmbientMotionGate,
} from "./useAmbientMotionGate";

describe("resolveAmbientMotion", () => {
  const base = { isPlaying: true, prefersReducedMotion: false, currentView: "home" };

  it("runs only while playing on a visible view", () => {
    expect(resolveAmbientMotion(base)).toBe("running");
    expect(resolveAmbientMotion({ ...base, currentView: "player" })).toBe("running");
  });

  it("pauses when nothing is playing", () => {
    expect(resolveAmbientMotion({ ...base, isPlaying: false })).toBe("paused");
  });

  it("pauses under the fullscreen visualization, even while playing", () => {
    expect(resolveAmbientMotion({ ...base, currentView: "visualization" })).toBe("paused");
  });

  it("always pauses when the OS asks for reduced motion", () => {
    expect(resolveAmbientMotion({ ...base, prefersReducedMotion: true })).toBe("paused");
  });
});

function Probe() {
  useAmbientMotionGate();
  return null;
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  playback.isPlaying = false;
  media.reduced = false;
  useUiShellStore.setState({ currentView: "home" });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe("useAmbientMotionGate", () => {
  const attr = () => document.documentElement.getAttribute(AMBIENT_MOTION_ATTR);

  it("writes the state onto <html> and follows playback", async () => {
    await act(async () => root.render(<Probe />));
    expect(attr()).toBe("paused");

    playback.isPlaying = true;
    await act(async () => root.render(<Probe />));
    expect(attr()).toBe("running");

    await act(async () => useUiShellStore.setState({ currentView: "visualization" }));
    expect(attr()).toBe("paused");
  });

  it("removes the attribute on unmount", async () => {
    await act(async () => root.render(<Probe />));
    expect(attr()).toBe("paused");
    await act(async () => root.unmount());
    expect(attr()).toBeNull();
    root = createRoot(container);
  });
});

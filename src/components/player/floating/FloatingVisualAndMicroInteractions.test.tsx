import React, { act } from "react";
import type { ImgHTMLAttributes } from "react";
import { createRoot, Root } from "react-dom/client";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { FloatingAmbientGlow } from "./FloatingAmbientGlow";
import {
  FloatingControls,
  MorphingPlayPauseButton,
  VinylRecord,
  HeartFavoriteButton,
  JellyButton,
} from "./FloatingControls";
import { FloatingPillState } from "./FloatingPillState";
import { FloatingMiniState } from "./FloatingMiniState";
import { FloatingCompactControlsState } from "./FloatingCompactControlsState";
import { useAudioStore } from "@/store/audioStore";
import { usePlayerStore } from "@/store/playerStore";
import { usePlaybackRuntimeStore } from "@/store/playbackRuntimeStore";
import { useFavoritesStore } from "@/store/favoritesStore";

import { useEmotionStore } from "@/store/emotionStore";

type MockImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  fill?: boolean;
  priority?: boolean;
  unoptimized?: boolean;
};

vi.mock("next/image", () => ({
  default: ({
    fill: _fill,
    priority: _priority,
    unoptimized: _unoptimized,
    ...props
  }: MockImageProps) => <img {...props} />,
}));

vi.mock("framer-motion", async () => {
  const ReactModule = await import("react");
  type MotionProps = {
    children?: React.ReactNode;
    onClick?: React.MouseEventHandler<HTMLElement>;
    className?: string;
    style?: React.CSSProperties;
    onMouseDown?: React.MouseEventHandler<HTMLElement>;
    onTouchStart?: React.TouchEventHandler<HTMLElement>;
    onMouseEnter?: React.MouseEventHandler<HTMLElement>;
    onMouseLeave?: React.MouseEventHandler<HTMLElement>;
    d?: string;
  } & Record<string, unknown>;

  const MotionDiv = ({
    animate: _animate,
    exit: _exit,
    initial: _initial,
    layoutId: _layoutId,
    transition: _transition,
    whileHover: _whileHover,
    whileTap: _whileTap,
    ...props
  }: MotionProps) => ReactModule.createElement("div", props);

  const MotionButton = ({
    animate: _animate,
    exit: _exit,
    initial: _initial,
    transition: _transition,
    whileHover: _whileHover,
    whileTap: _whileTap,
    ...props
  }: MotionProps) => ReactModule.createElement("button", props);

  const MotionSpan = ({
    animate: _animate,
    exit: _exit,
    initial: _initial,
    transition: _transition,
    whileHover: _whileHover,
    whileTap: _whileTap,
    ...props
  }: MotionProps) => ReactModule.createElement("span", props);

  const MotionH4 = ({
    animate: _animate,
    exit: _exit,
    initial: _initial,
    transition: _transition,
    whileHover: _whileHover,
    whileTap: _whileTap,
    ...props
  }: MotionProps) => ReactModule.createElement("h4", props);

  const MotionP = ({
    animate: _animate,
    exit: _exit,
    initial: _initial,
    transition: _transition,
    ...props
  }: MotionProps) => ReactModule.createElement("p", props);

  const MotionPath = ({
    animate: _animate,
    exit: _exit,
    initial: _initial,
    transition: _transition,
    d,
    ...props
  }: MotionProps) => ReactModule.createElement("path", { d, ...props });

  return {
    AnimatePresence: ({ children }: { children: React.ReactNode }) =>
      ReactModule.createElement(ReactModule.Fragment, null, children),
    motion: {
      button: MotionButton,
      div: MotionDiv,
      span: MotionSpan,
      h4: MotionH4,
      p: MotionP,
      path: MotionPath,
    },
    useReducedMotion: () => false,
    useAnimationFrame: (_callback: (time: number, delta: number) => void) => {},
  };
});

describe("FloatingAmbientGlow", () => {
  beforeEach(() => {
    useAudioStore.setState({
      isPlaying: true,
      currentSong: {
        id: "song-ambient-1",
        title: "Ambient Sunset",
        artist: "Chill Wave",
        album: "Summer Dreams",
        cover: "/test-cover.jpg",
        audioUrl: "/test.mp3",
        duration: 180,
        source: "local",
      },
    });

    useEmotionStore.setState({
      realtimeCoordinates: { x: 0.6, y: 0.8 },
      globalEmotion: { x: 0.5, y: 0.7 },
    });
  });

  it("renders with radial mesh gradient and border beam", () => {
    const html = renderToStaticMarkup(
      <FloatingAmbientGlow rounded="rounded-full" borderBeam={true}>
        <div data-testid="child-element">Child Content</div>
      </FloatingAmbientGlow>
    );

    expect(html).toContain("Child Content");
    expect(html).toContain("rounded-full");
    expect(html).toContain("blur(48px)");
  });
});

describe("FloatingControls", () => {
  beforeEach(() => {
    useAudioStore.setState({
      isPlaying: false,
      isLoading: false,
      currentSong: {
        id: "song-controls-1",
        title: "Cyber Rhythm",
        artist: "Synth Master",
        album: "Neon Grid",
        cover: "/test-cover.jpg",
        audioUrl: "/test.mp3",
        duration: 240,
        source: "local",
      },
    });
    useFavoritesStore.setState({
      favorites: [],
    });
  });

  it("renders MorphingPlayPauseButton with play and pause paths", () => {
    const onToggle = vi.fn();
    const playHtml = renderToStaticMarkup(
      <MorphingPlayPauseButton isPlaying={false} onToggle={onToggle} />
    );
    expect(playHtml).toContain("开始播放");
    expect(playHtml).toContain("M 7 4.5 L 14 8.8 L 14 15.2 L 7 19.5 Z");

    const pauseHtml = renderToStaticMarkup(
      <MorphingPlayPauseButton isPlaying={true} onToggle={onToggle} />
    );
    expect(pauseHtml).toContain("暂停播放");
    expect(pauseHtml).toContain("M 6 4.5 L 10 4.5 L 10 19.5 L 6 19.5 Z");
  });

  it("renders VinylRecord with cover and groove details", () => {
    const html = renderToStaticMarkup(
      <VinylRecord coverUrl="/cover.jpg" title="Cyber Rhythm" isPlaying={true} size={56} />
    );
    expect(html).toContain('title="Cyber Rhythm"');
    expect(html).toContain('src="/cover.jpg"');
    expect(html).toContain("conic-gradient");
  });

  it("renders HeartFavoriteButton and toggles favorite store state on click", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root: Root = createRoot(container);

    await act(async () => {
      root.render(<HeartFavoriteButton size={18} />);
    });

    const button = container.querySelector("button") as HTMLButtonElement;
    expect(button).toBeDefined();

    // Toggle favorite on
    await act(async () => {
      button.click();
    });
    expect(useFavoritesStore.getState().isFavorite("song-controls-1")).toBe(true);

    // Toggle favorite off
    await act(async () => {
      button.click();
    });
    expect(useFavoritesStore.getState().isFavorite("song-controls-1")).toBe(false);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("renders JellyButton and executes click handlers", async () => {
    const onClick = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root: Root = createRoot(container);

    await act(async () => {
      root.render(
        <JellyButton onClick={onClick} ariaLabel="下一首" nudgeDirection="right">
          <span>Next</span>
        </JellyButton>
      );
    });

    const button = container.querySelector("button") as HTMLButtonElement;
    await act(async () => {
      button.click();
    });
    expect(onClick).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("renders full FloatingControls group with shuffle and loop buttons", () => {
    const html = renderToStaticMarkup(
      <FloatingControls compact={false} showShuffleAndLoop={true} showFavorite={true} />
    );
    expect(html).toContain("上一首");
    expect(html).toContain("下一首");
    expect(html).toContain("开始播放");
    expect(html).toContain("切换循环模式");
    expect(html).toContain("随机播放");
  });
});

describe("FloatingPillState", () => {
  beforeEach(() => {
    useAudioStore.setState({
      isPlaying: true,
      isLoading: false,
      currentSong: {
        id: "song-pill-1",
        title: "Super Ultra Long Song Name That Overflows The Capsule Viewport",
        artist: "Starfield Orchestra",
        album: "Cosmos",
        cover: "/star.jpg",
        audioUrl: "/star.mp3",
        duration: 320,
        source: "local",
      },
    });
  });

  it("renders pill capsule state with marquee title, vinyl disc, and controls", async () => {
    const onExpand = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root: Root = createRoot(container);

    await act(async () => {
      root.render(<FloatingPillState onExpand={onExpand} showGlow={true} showBorderBeam={true} />);
    });

    expect(container.innerHTML).toContain('data-floating-state="pill"');
    expect(container.textContent).toContain("Super Ultra Long Song Name");
    expect(container.textContent).toContain("Starfield Orchestra");
  });

  it("triggers onExpand when clicking on Dynamic Island pill card body", async () => {
    const onExpand = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root: Root = createRoot(container);

    await act(async () => {
      root.render(<FloatingPillState onExpand={onExpand} />);
    });

    const card = container.querySelector('[data-floating-state="pill"]') as HTMLDivElement;
    expect(card).toBeDefined();

    // Click on card body (triggers onExpand)
    await act(async () => {
      card.click();
    });
    expect(onExpand).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});

describe("FloatingMiniState (Level 1 Minimal Dynamic Island)", () => {
  beforeEach(() => {
    useAudioStore.setState({
      isPlaying: true,
      isLoading: false,
      currentSong: {
        id: "song-mini-1",
        title: "Tokyo Drift Funk",
        artist: "Phonk Maestro",
        album: "Speed Night",
        cover: "/tokyo.jpg",
        audioUrl: "/tokyo.mp3",
        duration: 210,
        source: "local",
      },
    });
  });

  it("renders minimal dynamic island with cover and live equalizer", async () => {
    const onExpand = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root: Root = createRoot(container);

    await act(async () => {
      root.render(<FloatingMiniState onExpand={onExpand} showGlow={true} />);
    });

    expect(container.innerHTML).toContain('data-floating-state="mini"');
    const card = container.querySelector('[data-floating-state="mini"]') as HTMLDivElement;
    expect(card).toBeDefined();

    // Click on mini capsule triggers onExpand to compact state
    await act(async () => {
      card.click();
    });
    expect(onExpand).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});

describe("FloatingCompactControlsState (Level 2 Island Controls)", () => {
  beforeEach(() => {
    useAudioStore.setState({
      isPlaying: true,
      isLoading: false,
      currentSong: {
        id: "song-compact-1",
        title: "Yum Yum Phonk",
        artist: "LXNGVX, Mc GW",
        album: "Phonk Season",
        cover: "/yum.jpg",
        audioUrl: "/yum.mp3",
        duration: 180,
        source: "local",
      },
    });
  });

  it("renders compact controls view with the 5 dedicated controls and metadata", async () => {
    const onExpandFull = vi.fn();
    const onCollapseToMini = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root: Root = createRoot(container);

    await act(async () => {
      root.render(
        <FloatingCompactControlsState
          onExpandFull={onExpandFull}
          onCollapseToMini={onCollapseToMini}
          showGlow={true}
        />
      );
    });

    expect(container.innerHTML).toContain('data-floating-state="compact"');
    expect(container.textContent).toContain("Yum Yum Phonk");
    expect(container.textContent).toContain("LXNGVX, Mc GW");

    // Has previous, play/pause, next, lyric, favorite, expand
    expect(container.querySelector('button[title="上一首"]')).toBeDefined();
    expect(container.querySelector('button[title="下一首"]')).toBeDefined();
    expect(container.querySelector('button[title="歌词"]')).toBeDefined();
    expect(container.querySelector('button[title*="展开"]')).toBeDefined();

    // 1. Click on card body outside controls triggers onCollapseToMini (returns to initial mini state)
    const card = container.querySelector('[data-floating-state="compact"]') as HTMLDivElement;
    await act(async () => {
      card.click();
    });
    expect(onCollapseToMini).toHaveBeenCalledTimes(1);

    // 2. Click on expand button triggers onExpandFull (expands to full card)
    const expandBtn = container.querySelector('button[title*="展开"]') as HTMLButtonElement;
    await act(async () => {
      expandBtn.click();
    });
    expect(onExpandFull).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("maintains permanent expanded state with stable dimensions, text visibility, and wheel volume", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root: Root = createRoot(container);

    await act(async () => {
      root.render(<FloatingCompactControlsState />);
    });

    const card = container.querySelector('[data-floating-state="compact"]') as HTMLDivElement;
    expect(card).toBeDefined();

    // Permanent expanded state: always true without hover-driven dimension morphing
    expect(card.getAttribute("data-capsule-expanded")).toBe("true");

    // Text container is fully visible and not hidden
    const textContainer = container.querySelector('[data-testid="compact-capsule-text"]');
    expect(textContainer).toBeDefined();
    expect(textContainer?.getAttribute("aria-hidden")).toBe("false");

    // Bottom progress rail is mounted and accessible
    const progressRail = container.querySelector('[aria-label*="播放进度"]');
    expect(progressRail).toBeDefined();

    // Wheel event triggers volume change
    const initialVolume = useAudioStore.getState().volume;
    await act(async () => {
      card.dispatchEvent(
        new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true })
      );
    });
    expect(useAudioStore.getState().volume).toBe(
      Math.min(1, Math.round((initialVolume + 0.05) * 100) / 100)
    );

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("correctly reflects play, pause, and loading states without getting stuck in loading", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root: Root = createRoot(container);

    // 1. When audio is playing in audioStore, button displays "暂停"
    await act(async () => {
      useAudioStore.setState({ isPlaying: true, isLoading: false });
      usePlayerStore.setState({ isPlaying: true, isLoading: false });
      usePlaybackRuntimeStore.setState({ phase: "playing", shouldPlay: true });
      root.render(<FloatingCompactControlsState />);
    });

    const pauseBtn = container.querySelector('button[title="暂停"]');
    expect(pauseBtn).not.toBeNull();
    expect(container.querySelector(".animate-spin")).toBeNull();

    // 2. When playback is loading with play intent and not yet playing, button displays "正在缓冲" with spinning indicator
    await act(async () => {
      useAudioStore.setState({ isPlaying: false, isLoading: true });
      usePlayerStore.setState({ isPlaying: false, isLoading: true });
      usePlaybackRuntimeStore.setState({ phase: "loading", shouldPlay: true });
    });

    const loadingBtn = container.querySelector('button[title="正在缓冲"]');
    expect(loadingBtn).not.toBeNull();
    expect(loadingBtn?.querySelector(".animate-spin")).not.toBeNull();

    // 3. When audio is paused at rest, button displays "播放"
    await act(async () => {
      useAudioStore.setState({ isPlaying: false, isLoading: false });
      usePlayerStore.setState({ isPlaying: false, isLoading: false });
      usePlaybackRuntimeStore.setState({ phase: "paused", shouldPlay: false });
    });

    const playBtn = container.querySelector('button[title="播放"]');
    expect(playBtn).not.toBeNull();
    expect(container.querySelector(".animate-spin")).toBeNull();

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("locks lyric container height and positions lyric line absolutely to prevent title layout shift", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root: Root = createRoot(container);

    await act(async () => {
      useAudioStore.setState({
        isPlaying: true,
        isLoading: false,
        currentSong: {
          id: "song-lyrics-test",
          title: "MONTAGEM 486",
          artist: "Artist Name",
          album: "Phonk Album",
          cover: "/cover.jpg",
          audioUrl: "/audio.mp3",
          duration: 120,
          source: "local",
          lyrics: "[00:00.00]First Line\n[00:05.00]Second Line",
        },
      });
      root.render(<FloatingCompactControlsState />);
    });

    const textWrapper = container.querySelector('[data-testid="compact-capsule-text"]');
    expect(textWrapper).not.toBeNull();
    expect(textWrapper?.classList.contains("h-9")).toBe(true);

    const titleElement = textWrapper?.querySelector("h4");
    expect(titleElement).not.toBeNull();
    expect(titleElement?.textContent).toBe("MONTAGEM 486");
    expect(titleElement?.className).toContain("leading-[18px]");

    // Lyric wrapper container must have locked height h-[16px] and overflow-hidden
    const lyricWrapper = textWrapper?.querySelector(
      ".relative.h-\\[16px\\].w-full.overflow-hidden"
    );
    expect(lyricWrapper).not.toBeNull();

    // The lyric paragraph inside must be positioned absolutely (inset-0) so height never expands during sync/exit transitions
    const lyricPara = lyricWrapper?.querySelector("p");
    expect(lyricPara).not.toBeNull();
    expect(lyricPara?.className).toContain("absolute");
    expect(lyricPara?.className).toContain("inset-0");

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});

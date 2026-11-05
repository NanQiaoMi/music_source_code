"use client";

import { useEffect, useRef, useState } from "react";

/**
 * 高精度平滑插值时钟 Hook:
 * 音频底层的 timeupdate 通常受 250ms 节流限制，直接渲染歌词会产生离散跳步与顿挫。
 * 本 Hook 建立在 requestAnimationFrame 之上，在音频播放期间毫秒级外推流逝时间，
 * 彻底消除跳跃顿挫，在暂停/Seek 时无缝回退至真实底层时钟。
 */
export function useInterpolatedTime(
  storeTime: number,
  isPlaying: boolean,
  playbackRate: number = 1.0
): number {
  const [smoothTime, setSmoothTime] = useState(storeTime);
  const anchorRef = useRef({ storeTime: 0, sysTime: 0 });

  useEffect(() => {
    anchorRef.current = {
      storeTime,
      sysTime: typeof performance !== "undefined" ? performance.now() : 0,
    };
  }, [storeTime]);

  useEffect(() => {
    if (!isPlaying) return;

    let rafId: number;
    const tick = () => {
      const now = typeof performance !== "undefined" ? performance.now() : 0;
      if (anchorRef.current.sysTime > 0) {
        const elapsedSec = ((now - anchorRef.current.sysTime) / 1000) * playbackRate;
        const projected = Math.max(0, anchorRef.current.storeTime + elapsedSec);
        setSmoothTime(projected);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, playbackRate]);

  return isPlaying ? smoothTime : storeTime;
}

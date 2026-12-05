import { SPLASH_TIMING } from "./splashTimeline";

/**
 * 开屏首帧前引导（与 ThemeBootScript 同一模式：<head> 内同步执行，先于 body 首帧）。
 *
 * 开屏的 CSS 动画从 SSR 首帧就开始播放，所以「播不播 / 播完整版还是短版」必须在首帧前决定，
 * 不能等水合后的 effect —— 否则短版会先从头闪一下再跳。脚本只写三样东西：
 * - html[data-canto-splash] = full | short | off（CSS 据此隐藏开屏）
 * - html[data-canto-splash-t0] = 动画起点（performance.now），组件据此算剩余时长
 * - --canto-splash-skip（短版时把所有关键帧整体前移）
 *
 * 读写 sessionStorage 失败（隐私模式等）时按完整版处理，绝不抛错阻塞首屏。
 */

export const SPLASH_MODE_ATTR = "data-canto-splash";
export const SPLASH_T0_ATTR = "data-canto-splash-t0";
export const SPLASH_SKIP_VAR = "--canto-splash-skip";
export const SPLASH_SEEN_KEY = "canto-splash-seen";

export type SplashMode = "full" | "short" | "off";

/** 桌面歌词窗口与数据管理窗口是工具窗，不播开屏 */
export function isSplashBypassed(search: string, pathname: string): boolean {
  return /[?&]desktop-lyrics=true(&|$)/.test(search) || pathname.indexOf("/data-manager") === 0;
}

export const SPLASH_BOOT_SCRIPT = `(function () {
  try {
    var root = document.documentElement;
    var mode = "full";
    var search = window.location.search || "";
    var path = window.location.pathname || "";
    if (/[?&]desktop-lyrics=true(&|$)/.test(search) || path.indexOf("/data-manager") === 0) {
      mode = "off";
    } else {
      try {
        if (window.sessionStorage.getItem("${SPLASH_SEEN_KEY}") === "1") mode = "short";
        window.sessionStorage.setItem("${SPLASH_SEEN_KEY}", "1");
      } catch (storageError) {
        /* 隐私模式：按完整版处理 */
      }
    }
    root.setAttribute("${SPLASH_MODE_ATTR}", mode);
    root.setAttribute("${SPLASH_T0_ATTR}", String(Math.round(window.performance.now())));
    if (mode === "short") root.style.setProperty("${SPLASH_SKIP_VAR}", "${SPLASH_TIMING.shortSkipMs}ms");
  } catch (error) {
    /* 保持完整版 */
  }
})();`;

/** 组件侧读取引导结果；脚本没跑（测试、脚本被拦截）时按 URL 兜底 */
export function readSplashMode(root: HTMLElement, location: Location): SplashMode {
  const attr = root.getAttribute(SPLASH_MODE_ATTR);
  if (attr === "full" || attr === "short" || attr === "off") return attr;
  return isSplashBypassed(location.search, location.pathname) ? "off" : "full";
}

/** 行内同步脚本：必须渲染在 <head>。 */
export function CantoSplashBootScript() {
  return <script id="canto-splash-boot" dangerouslySetInnerHTML={{ __html: SPLASH_BOOT_SCRIPT }} />;
}

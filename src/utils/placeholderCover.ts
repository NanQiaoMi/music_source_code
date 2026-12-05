/**
 * 本地占位封面：没有内嵌封面的歌曲用「首字 + 灰阶色块」的 SVG data URI 代替外链图片。
 *
 * - 不发任何网络请求，离线可用；
 * - 同一首歌（标题 + 歌手）每次生成的颜色一致，不同歌之间能区分开；
 * - 只用中性灰阶，不引入额外的强调色。
 */

const PLACEHOLDER_MARKER = "canto-placeholder-cover";

// 中性灰阶：背景从深到浅，文字统一用接近白的灰，保证对比度。
const BACKGROUND_SHADES = ["#1c1c1e", "#242426", "#2c2c2e", "#343436", "#3a3a3c", "#444446"];
const FOREGROUND = "#e5e5e7";

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function firstGlyph(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return "♪";
  // Array.from 按码点切分，避免把 emoji / 生僻字切成半个代理对。
  const glyph = Array.from(trimmed)[0];
  return /[a-z]/.test(glyph) ? glyph.toUpperCase() : glyph;
}

export function createPlaceholderCover(title: string, artist = ""): string {
  const seed = hashString(`${title}\u0000${artist}`);
  const background = BACKGROUND_SHADES[seed % BACKGROUND_SHADES.length];
  const glyph = escapeXml(firstGlyph(title));

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" data-${PLACEHOLDER_MARKER}="1">` +
    `<rect width="600" height="600" fill="${background}"/>` +
    `<text x="300" y="300" dy="0.35em" text-anchor="middle" fill="${FOREGROUND}" ` +
    `font-family="system-ui,-apple-system,'PingFang SC',sans-serif" font-size="240" font-weight="500">` +
    `${glyph}</text></svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** 判断封面是否为本地占位图（用于曲库健康检查把它算作「缺封面」）。 */
export function isPlaceholderCover(cover: string | undefined | null): boolean {
  return (
    typeof cover === "string" &&
    cover.startsWith("data:image/svg+xml") &&
    cover.includes(PLACEHOLDER_MARKER)
  );
}

/** 封面是否「实际缺失」：为空、旧的默认图，或本地占位图。 */
export function isMissingCover(cover: string | undefined | null): boolean {
  return !cover || cover === "/default-cover.png" || isPlaceholderCover(cover);
}

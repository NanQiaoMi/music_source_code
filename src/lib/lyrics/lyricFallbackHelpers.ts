/**
 * Shared lyric fallback helpers for `/api/lyric/route.ts`.
 * Extracted out of `route.ts` so Next.js App Router route files only export HTTP handlers.
 */

const LRC_TIMESTAMP_RE = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
const LRC_META_LINE_RE =
  /^\[(ti|ar|al|by|re|ve|offset|length|id|sign|hash|total|qq|kana):[^\]]*\]$/i;
const INLINE_WORD_RE = /<(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?>/g;

const CREDIT_OR_PLACEHOLDER_RE =
  /^(作词|作曲|编曲|制作|混音|录音|母带|吉他|贝斯|鼓手|和声|监制|企划|文案|出品|发行|提供|翻唱|原唱|统筹|词曲|制作人|录音室|混音室|OP|SP|Written|Composed|Arranged|Produced|Mixed|Mastered|Vocals|Guitar|Bass|Drums|Engineer|Publisher|Record)[\s:：]/i;

const INSTRUMENTAL_PLACEHOLDER_RE =
  /^(QQ音乐|网易云音乐|酷狗|酷我|咪咕|Kugou|Netease|TME|纯音乐[，,]?\s*请欣赏|此歌曲为没有填词的纯音乐[，,]?\s*请欣赏)$/i;

/**
 * Return true if the LRC text contains at least one real lyric line beyond metadata,
 * credits (作词/作曲/编曲), or pure-music placeholder notices.
 */
export function hasRealLyricLines(lrc: string): boolean {
  if (typeof lrc !== "string" || !lrc.trim()) return false;

  for (const rawLine of lrc.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || LRC_META_LINE_RE.test(trimmed)) continue;

    const stripped = trimmed.replace(LRC_TIMESTAMP_RE, "").replace(INLINE_WORD_RE, "").trim();
    if (!stripped) continue;
    if (CREDIT_OR_PLACEHOLDER_RE.test(stripped) || INSTRUMENTAL_PLACEHOLDER_RE.test(stripped)) {
      continue;
    }
    return true;
  }

  return false;
}

const PAREN_SUFFIX_RE =
  /(?:\s*[-/|·]?\s*(?:\(|（|\[|【)\s*(?:DJ[^)）\]】]*|Remix[^)）\]】]*|Live[^)）\]】]*|伴奏|纯音乐|演奏版|加快版|慢摇[^)）\]】]*|变速[^)）\]】]*|\d+(?:\.\d+)?x)\s*(?:\)|）|\]|】)\s*)+$/i;

const BARE_TAG_SUFFIX_RE =
  /(?:\s*[-/|·]\s*|\s+)(?:DJ(?:版|舞曲)?|Remix|Live|伴奏|纯音乐|加快版|慢摇版?)$/i;

const ATTACHED_CJK_DJ_RE = /([\u4e00-\u9fff])\s*DJ(?:版|舞曲)?$/i;

/**
 * Strip trailing DJ / Remix / Live / 伴奏 / 纯音乐 qualifiers from track titles
 * so lyric fallback search can recover the original vocal track's lyrics.
 */
export function stripRemixSuffix(title: string): string {
  if (typeof title !== "string") return "";
  let cur = title.trim();
  for (let i = 0; i < 4; i += 1) {
    const next = cur
      .replace(PAREN_SUFFIX_RE, "")
      .replace(BARE_TAG_SUFFIX_RE, "")
      .replace(ATTACHED_CJK_DJ_RE, "$1")
      .trim();
    if (next === cur) break;
    cur = next;
  }
  return cur;
}

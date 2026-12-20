// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 按 Unicode 字素簇(grapheme)截断字符串 —— BUG-52 统一出口。
 *
 * 根因:`String.prototype.slice(0, max)` 以 UTF-16 code unit 计数,会把 emoji / 增补汉字的
 * 代理对(surrogate pair)劈成两半,渲染成替换字符 U+FFFD(``)。
 * 本模块优先用 Intl.Segmenter 按字素簇切(组合 emoji / ZWJ 序列也不会被劈开),
 * 环境不支持时回退到 Array.from 按码位(code point)切,至少不劈代理对。
 *
 * `max` 以字素簇/码位计(不再以 code unit 计);返回值不含孤立代理项。
 */
export function truncateByGrapheme(text: string, max: number): string {
  if (!Number.isFinite(max) || max <= 0) return ''
  const chars = splitGraphemes(text)
  if (chars.length <= max) return text
  return chars.slice(0, max).join('')
}

/** 与 truncateByGrapheme 同口径的长度(供"截断了多少字符"计数使用)。 */
export function graphemeLength(text: string): number {
  return splitGraphemes(text).length
}

type SegmenterCtor = new (
  locales?: string | string[],
  options?: { granularity?: 'grapheme' | 'word' | 'sentence' },
) => { segment(input: string): Iterable<{ segment: string }> }

/** 按字素簇切分(供切批层复用:流式打字机切点须落字素簇边界,与 BUG-52 同源)。 */
export function splitGraphemes(text: string): string[] {
  // 不依赖 lib 的 Intl.Segmenter 类型声明,避免 tsconfig lib 版本差异导致 tsc 报错。
  const Segmenter = (Intl as unknown as { Segmenter?: SegmenterCtor }).Segmenter
  if (typeof Segmenter === 'function') {
    return Array.from(
      new Segmenter(undefined, { granularity: 'grapheme' }).segment(text),
      (s) => s.segment,
    )
  }
  // 回退:按码位切分,至少不会把代理对劈成两半
  return Array.from(text)
}

export interface TruncateTextOptions {
  /** 省略号文案,默认 `…`。 */
  ellipsis?: string
  /** 省略号是否计入总长度上限,默认 false(先截到 max 再追加省略号)。 */
  reserveEllipsis?: boolean
  /** 是否先把连续空白折叠为单个空格并去掉首尾空白。 */
  collapseWhitespace?: boolean
}

/**
 * 面向展示的文本截断统一出口:按字素簇计数,不劈开 emoji / 代理对。
 * 支持按需折叠空白、追加省略号、把省略号长度计入上限。
 */
export function truncateText(text: string, max: number, options: TruncateTextOptions = {}): string {
  const { ellipsis = '…', reserveEllipsis = false, collapseWhitespace = false } = options
  const normalized = collapseWhitespace ? text.replace(/\s+/g, ' ').trim() : text
  const total = graphemeLength(normalized)
  if (total <= max) return normalized
  const limit = reserveEllipsis ? Math.max(0, max - graphemeLength(ellipsis)) : max
  return `${truncateByGrapheme(normalized, limit)}${ellipsis}`
}

/** 单行摘要统一出口：折叠空白并截断，适合日志/提示/摘要等单行展示场景。 */
export function truncateOneLine(text: string, max = 100): string {
  return truncateText(text, max, { collapseWhitespace: true })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

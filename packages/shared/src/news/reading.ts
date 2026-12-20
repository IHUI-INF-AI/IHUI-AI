// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯精读共享模型（2026-12-21 Wave 20）。
 *
 * 对标 AIHOT 文章页的阅读工具，把「阅读时长 / 字数 / Markdown 导出 / 阅读偏好」
 * 收口成跨端纯函数：Web 详情页精读工作台直接消费，RN 端后续可由同一份模型派生。
 * 纯逻辑不依赖 DOM / React，服务端与浏览器算出的结果一致。
 */

export const NEWS_READING_FONT_SIZES = ['sm', 'md', 'lg', 'xl'] as const
export const NEWS_READING_LINE_HEIGHTS = ['compact', 'comfortable', 'relaxed'] as const
export const NEWS_READING_WIDTHS = ['standard', 'wide'] as const

export type NewsReadingFontSize = (typeof NEWS_READING_FONT_SIZES)[number]
export type NewsReadingLineHeight = (typeof NEWS_READING_LINE_HEIGHTS)[number]
export type NewsReadingWidth = (typeof NEWS_READING_WIDTHS)[number]

export interface NewsReadingPreferences {
  fontSize: NewsReadingFontSize
  lineHeight: NewsReadingLineHeight
  width: NewsReadingWidth
}

export const NEWS_READING_PREFERENCES_KEY = 'ihui.news.reader.preferences.v1'

export const NEWS_READING_PREFERENCES_DEFAULT: NewsReadingPreferences = {
  fontSize: 'md',
  lineHeight: 'comfortable',
  width: 'standard',
}

function pickLiteral<T extends string>(raw: unknown, allowed: readonly T[], fallback: T): T {
  return typeof raw === 'string' && (allowed as readonly string[]).includes(raw)
    ? (raw as T)
    : fallback
}

/** 解析本机保存的阅读偏好：坏数据、旧版本或越界值一律回落默认档，不抛错。 */
export function normalizeNewsReadingPreferences(raw: unknown): NewsReadingPreferences {
  const value = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  return {
    fontSize: pickLiteral(
      value.fontSize,
      NEWS_READING_FONT_SIZES,
      NEWS_READING_PREFERENCES_DEFAULT.fontSize,
    ),
    lineHeight: pickLiteral(
      value.lineHeight,
      NEWS_READING_LINE_HEIGHTS,
      NEWS_READING_PREFERENCES_DEFAULT.lineHeight,
    ),
    width: pickLiteral(value.width, NEWS_READING_WIDTHS, NEWS_READING_PREFERENCES_DEFAULT.width),
  }
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  mdash: '—',
  ndash: '–',
  hellip: '…',
  ldquo: '“',
  rdquo: '”',
  lsquo: '‘',
  rsquo: '’',
  middot: '·',
  copy: '©',
  reg: '®',
  trade: '™',
  times: '×',
  laquo: '«',
  raquo: '»',
}

/** 解码富文本里最常见的命名与数字实体（不引入 DOM 依赖，服务端同样可用）。 */
export function decodeNewsHtmlEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (whole, body: string) => {
    if (body[0] === '#') {
      const hex = body[1]?.toLowerCase() === 'x'
      const codePoint = Number.parseInt(hex ? body.slice(2) : body.slice(1), hex ? 16 : 10)
      if (!Number.isFinite(codePoint) || codePoint <= 0 || codePoint > 0x10ffff) return whole
      try {
        return String.fromCodePoint(codePoint)
      } catch {
        return whole
      }
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? whole
  })
}

/** 把资讯富文本转成可读纯文本：块级标签换行、列表项留 `- ` 前缀，丢弃脚本/样式噪音。 */
export function newsHtmlToPlainText(html: string): string {
  if (!html) return ''
  const withoutNoise = html
    .replace(/<(script|style|noscript|template|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(
      /<\/(p|div|section|article|header|footer|h[1-6]|li|blockquote|tr|pre|table|ul|ol)>/gi,
      '\n',
    )
    .replace(
      /<(p|div|section|article|header|footer|h[1-6]|blockquote|tr|pre|table|ul|ol)\b[^>]*>/gi,
      '\n',
    )
    .replace(/<[^>]+>/g, ' ')
  return decodeNewsHtmlEntities(withoutNoise)
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t\f\v\u00a0]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** 把资讯富文本转成轻量 Markdown：保留标题、链接、强调与列表，未知标签退化为纯文本。 */
export function newsHtmlToMarkdown(html: string): string {
  if (!html) return ''
  const marked = html
    .replace(/<(script|style|noscript|template|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_m, level: string, body: string) => {
      const depth = Math.max(3, Math.min(6, Number(level) + 2))
      return `\n\n${'#'.repeat(depth)} ${body.replace(/<[^>]+>/g, ' ').trim()}\n\n`
    })
    .replace(
      /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
      (_m, href: string, body: string) => {
        const label = body.replace(/<[^>]+>/g, ' ').trim()
        const safeHref = /^(https?:|mailto:|\/)/i.test(href) ? href : ''
        return safeHref && label ? `[${label}](${safeHref})` : label
      },
    )
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<\/(p|div|section|article|h[1-6]|li|blockquote|tr|pre)>/gi, '\n')
    .replace(/<(p|div|section|article|li|blockquote|tr|pre)\b[^>]*>/gi, '\n')
    .replace(
      /<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi,
      (_m, _tag: string, body: string) => `**${body.trim()}**`,
    )
    .replace(
      /<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi,
      (_m, _tag: string, body: string) => `*${body.trim()}*`,
    )
    .replace(/<[^>]+>/g, ' ')
  return decodeNewsHtmlEntities(marked)
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t\f\v\u00a0]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export interface NewsReadingStats {
  /** 不含空白的字符数 */
  charCount: number
  /** 中文按字、英文按词折算后的阅读量 */
  wordCount: number
  cjkChars: number
  latinWords: number
  /** 预计阅读分钟数，空内容为 0 */
  readingMinutes: number
}

/**
 * 估算阅读量：中文 400 字/分钟，英文 220 词/分钟（两者相加后向上取整）。
 * 入参可以是富文本或纯文本，富文本标签会被剥掉后再计数。
 */
export function countNewsReadingStats(htmlOrText: string): NewsReadingStats {
  const plain = newsHtmlToPlainText(htmlOrText)
  const compact = plain.replace(/\s+/g, '')
  const cjkChars = (plain.match(/[\u3400-\u9fff\uf900-\ufaff]/g) ?? []).length
  const latinWords = (plain.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? []).length
  const wordCount = cjkChars + latinWords
  return {
    charCount: compact.length,
    wordCount,
    cjkChars,
    latinWords,
    readingMinutes: wordCount === 0 ? 0 : Math.max(1, Math.ceil(cjkChars / 400 + latinWords / 220)),
  }
}

/** 把长文切成适合逐段朗读的短句块（默认 120 字），空文返回空数组。 */
export function splitNewsReadingSpeechChunks(htmlOrText: string, maxLength = 120): string[] {
  const limit = Math.max(20, Math.trunc(maxLength))
  const plain = newsHtmlToPlainText(htmlOrText).replace(/\s+/g, ' ').trim()
  if (!plain) return []
  const sentences = plain
    .split(/(?<=[。！？!?；;])|\n+/)
    .map((part) => part.trim())
    .filter(Boolean)
  const chunks: string[] = []
  let buffer = ''
  const flush = () => {
    if (buffer.trim()) chunks.push(buffer.trim())
    buffer = ''
  }
  for (const sentence of sentences) {
    if (sentence.length > limit) {
      flush()
      let rest = sentence
      while (rest.length > limit) {
        chunks.push(rest.slice(0, limit).trim())
        rest = rest.slice(limit).trim()
      }
      if (rest) buffer = rest
      continue
    }
    if (buffer.length > 0 && buffer.length + sentence.length > limit) flush()
    buffer += sentence
  }
  flush()
  return chunks
}

export interface NewsArticleMarkdownInput {
  id: string
  title: string
  summary?: string | null
  content?: string
  authorName?: string | null
  categoryName?: string | null
  publishedAt?: string | null
  originalPublishedAt?: string | null
  sourceUrl?: string | null
  aiScore?: number | null
  isSelected?: boolean
  recommendReason?: string | null
  tags?: readonly string[]
  topicTags?: readonly string[]
  storyPublicId?: string | null
}

export interface BuildNewsArticleMarkdownOptions {
  /** 站内阅读地址（默认取 `/news/{id}` 相对地址，调用方可传绝对地址） */
  url?: string
  /** 导出时间戳（测试时可固定） */
  exportedAt?: string | null
}

function datePart(value: string | null | undefined): string {
  if (!value) return ''
  const match = /^\d{4}-\d{2}-\d{2}/.exec(value.trim())
  return match ? match[0] : ''
}

/**
 * 生成可复制/下载的文章 Markdown。
 * 结构固定：标题 → 元信息 → 摘要 → 推荐理由 → 正文 → 标签，便于再喂给 Agent 或笔记软件。
 */
export function buildNewsArticleMarkdown(
  article: NewsArticleMarkdownInput,
  options: BuildNewsArticleMarkdownOptions = {},
): string {
  const title = article.title.trim() || '未命名资讯'
  const url = options.url ?? `/news/${encodeURIComponent(article.id)}`
  const meta: string[] = []
  const sourceParts = [article.authorName, article.categoryName].filter((v): v is string =>
    Boolean(v?.trim()),
  )
  if (sourceParts.length > 0) meta.push(`来源：${sourceParts.join(' · ')}`)
  const published = datePart(article.originalPublishedAt ?? article.publishedAt)
  if (published) meta.push(`发布日期：${published}`)
  if (typeof article.aiScore === 'number' && Number.isFinite(article.aiScore)) {
    meta.push(`AI 评分：${article.aiScore}/100`)
  }
  if (article.isSelected) meta.push('精选资讯')
  meta.push(`站内阅读：${url}`)
  if (article.sourceUrl) meta.push(`原文链接：${article.sourceUrl}`)

  const lines: string[] = [`# ${title}`, '', `> ${meta.join(' ｜ ')}`, '']
  const summary = article.summary?.trim()
  if (summary) lines.push('## 摘要', '', newsHtmlToPlainText(summary), '')
  const reason = article.recommendReason?.trim()
  if (reason) lines.push('## 推荐理由', '', reason, '')
  const body = article.content ? newsHtmlToMarkdown(article.content) : ''
  if (body && body !== summary) lines.push('## 正文', '', body, '')
  if (article.storyPublicId) {
    lines.push('## 事件脉络', '', `/news/story/${encodeURIComponent(article.storyPublicId)}`, '')
  }
  const hashtags = Array.from(
    new Set(
      [...(article.topicTags ?? []), ...(article.tags ?? [])]
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  )
  if (hashtags.length > 0) lines.push('## 标签', '', hashtags.map((tag) => `#${tag}`).join(' '), '')
  if (options.exportedAt) lines.push(`> 导出于 ${options.exportedAt}`, '')
  return (
    lines
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trimEnd() + '\n'
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

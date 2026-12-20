// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  NEWS_READING_PREFERENCES_DEFAULT,
  NEWS_READING_PREFERENCES_KEY,
  normalizeNewsReadingPreferences,
  splitNewsReadingSpeechChunks,
  type NewsArticleDetail,
  type NewsReadingFontSize,
  type NewsReadingLineHeight,
  type NewsReadingPreferences,
  type NewsReadingWidth,
} from '@ihui/shared/news'

export const NEWS_READER_BODY_ID = 'news-reader-body'
export const NEWS_READER_SUMMARY_ID = 'news-reader-summary'
export const NEWS_READER_STORY_ID = 'news-reader-story'
export const NEWS_READER_RELATED_ID = 'news-reader-related'
export const NEWS_READER_COMMENTS_ID = 'news-reader-comments'

export const READER_FONT_PX: Record<NewsReadingFontSize, number> = {
  sm: 15,
  md: 16.5,
  lg: 18,
  xl: 20,
}

export const READER_LINE_HEIGHT: Record<NewsReadingLineHeight, number> = {
  compact: 1.65,
  comfortable: 1.85,
  relaxed: 2.1,
}

export const READER_WIDTH_PX: Record<NewsReadingWidth, number> = {
  standard: 760,
  wide: 960,
}

export interface ReaderOutlineItem {
  id: string
  label: string
  level: 1 | 2 | 3
}

export function readerFontStyle(
  prefs: NewsReadingPreferences,
  focusMode = false,
): { fontSize: number; lineHeight: number; maxWidth: number } {
  return {
    fontSize: READER_FONT_PX[prefs.fontSize],
    lineHeight: READER_LINE_HEIGHT[prefs.lineHeight],
    maxWidth: focusMode
      ? Math.max(READER_WIDTH_PX[prefs.width], 760)
      : READER_WIDTH_PX[prefs.width],
  }
}

/** 读取本机阅读偏好；浏览器禁用存储时回落默认档。 */
export function loadNewsReaderPreferences(): NewsReadingPreferences {
  if (typeof window === 'undefined') return { ...NEWS_READING_PREFERENCES_DEFAULT }
  try {
    const raw = window.localStorage.getItem(NEWS_READING_PREFERENCES_KEY)
    return raw
      ? normalizeNewsReadingPreferences(JSON.parse(raw))
      : { ...NEWS_READING_PREFERENCES_DEFAULT }
  } catch {
    return { ...NEWS_READING_PREFERENCES_DEFAULT }
  }
}

export function saveNewsReaderPreferences(prefs: NewsReadingPreferences): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(NEWS_READING_PREFERENCES_KEY, JSON.stringify(prefs))
  } catch {
    // 存储不可用不阻断阅读，只是下次打开回到默认档。
  }
}

/**
 * 打开目录前现扫正文 DOM：有标题就按 h1-h3 生成大纲并补锚点；
 * 没有标题的纯段落文章回落到摘要/正文/事件脉络/相关资讯/讨论等固定章节。
 */
export function collectNewsReaderOutline(article: NewsArticleDetail): ReaderOutlineItem[] {
  if (typeof document === 'undefined') return []
  const items: ReaderOutlineItem[] = []
  const seenIds = new Set<string>()
  const body = document.getElementById(NEWS_READER_BODY_ID)
  if (body) {
    const headings = Array.from(body.querySelectorAll<HTMLElement>('h1, h2, h3'))
    headings.forEach((heading, index) => {
      const label = (heading.textContent ?? '').replace(/\s+/g, ' ').trim()
      if (!label) return
      let id = heading.id || `news-reader-heading-${index + 1}`
      if (!heading.id) heading.id = id
      if (seenIds.has(id)) id = `${id}-${index + 1}`
      seenIds.add(id)
      const tag = heading.tagName.toLowerCase()
      const level = tag === 'h1' ? 1 : tag === 'h2' ? 2 : 3
      items.push({ id, label: label.slice(0, 80), level })
    })
  }
  if (items.length === 0) {
    const fallbacks: Array<[string, string]> = [
      [NEWS_READER_SUMMARY_ID, '摘要'],
      [NEWS_READER_BODY_ID, '正文'],
      [NEWS_READER_STORY_ID, '事件脉络'],
      [NEWS_READER_RELATED_ID, '相关资讯'],
      [NEWS_READER_COMMENTS_ID, '讨论'],
    ]
    for (const [id, label] of fallbacks) {
      if (document.getElementById(id)) items.push({ id, label, level: 1 })
    }
  } else {
    if (article.storyPublicId && document.getElementById(NEWS_READER_STORY_ID)) {
      items.push({ id: NEWS_READER_STORY_ID, label: '事件脉络', level: 1 })
    }
    if (document.getElementById(NEWS_READER_RELATED_ID)) {
      items.push({ id: NEWS_READER_RELATED_ID, label: '相关资讯', level: 1 })
    }
    if (document.getElementById(NEWS_READER_COMMENTS_ID)) {
      items.push({ id: NEWS_READER_COMMENTS_ID, label: '讨论', level: 1 })
    }
  }
  return items
}

/** 找到正文所在的实际滚动容器（工作区里是 main，独立页是 window）。 */
export function resolveNewsReaderScrollContainer(target: Element | null): HTMLElement | null {
  if (!target || typeof window === 'undefined') return null
  let node = target instanceof HTMLElement ? target.parentElement : null
  while (node && node !== document.body && node !== document.documentElement) {
    const overflowY = window.getComputedStyle(node).overflowY
    if (/(auto|scroll|overlay)/.test(overflowY)) return node
    node = node.parentElement
  }
  return null
}

/** 计算阅读进度：传入内容在滚动坐标系里的起点与高度，返回 0-100。 */
export function computeReaderProgress(
  scrollTop: number,
  viewportHeight: number,
  contentTop: number,
  contentHeight: number,
): number {
  const viewport = Math.max(viewportHeight, 1)
  const start = contentTop
  const end = contentTop + contentHeight - viewport * 0.55
  const current = scrollTop + viewport * 0.2
  const raw = end <= start ? (current >= start ? 1 : 0) : (current - start) / (end - start)
  return Math.round(Math.min(1, Math.max(0, raw)) * 100)
}

/**
 * 把目标矩形滚到阅读视口内。默认落在视口 32% 处避开顶部吸顶工具条；
 * 传 topInset 时贴到工具条下方（用于目录跳转）。
 */
export function scrollReaderRectIntoView(
  rect: { top: number },
  node: Node | Element | null,
  topInset = 0,
): void {
  if (typeof window === 'undefined') return
  const parent =
    node && node.nodeType === Node.ELEMENT_NODE ? (node as Element) : (node?.parentElement ?? null)
  const container = resolveNewsReaderScrollContainer(parent)
  const viewport = container ? container.clientHeight : window.innerHeight || 800
  const offset = topInset > 0 ? topInset : viewport * 0.32
  if (container) {
    const containerRect = container.getBoundingClientRect()
    const top = Math.max(0, container.scrollTop + rect.top - containerRect.top - offset)
    container.scrollTo({ top, behavior: 'smooth' })
    return
  }
  const top = Math.max(0, window.scrollY + rect.top - offset)
  if (typeof window.scrollTo === 'function') window.scrollTo({ top, behavior: 'smooth' })
}

export function jumpToNewsReaderAnchor(id: string): void {
  if (typeof document === 'undefined') return
  const target = document.getElementById(id)
  if (!target) return
  const toolbar = document.querySelector<HTMLElement>('.news-reader-toolbar')
  const topInset = (toolbar?.getBoundingClientRect().height ?? 0) + 16
  if (topInset > 16) {
    scrollReaderRectIntoView(target.getBoundingClientRect(), target, topInset)
    return
  }
  if (typeof target.scrollIntoView === 'function') {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

/** 朗读文本：标题 + 摘要 + 正文，合并为适合逐段播报的短句块。 */
export function buildNewsReaderSpeechChunks(article: NewsArticleDetail): string[] {
  const summary = article.summary ?? ''
  const content = article.content ?? ''
  return splitNewsReadingSpeechChunks(`${article.title}\n${summary}\n${content}`, 120)
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // 继续尝试兼容回退。
    }
  }
  if (typeof document === 'undefined') return false
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

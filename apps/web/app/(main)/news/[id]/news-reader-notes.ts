// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { NewsArticleDetail } from '@ihui/shared/news'

export const READER_NOTE_COLORS = ['yellow', 'green', 'blue', 'pink'] as const

export type ReaderNoteColor = (typeof READER_NOTE_COLORS)[number]

export const READER_NOTE_COLOR_LABEL: Record<ReaderNoteColor, string> = {
  yellow: '琥珀黄',
  green: '松石绿',
  blue: '晴空蓝',
  pink: '珊瑚粉',
}

export const READER_NOTE_SWATCH_HEX: Record<ReaderNoteColor, string> = {
  yellow: '#f5b942',
  green: '#3fa97a',
  blue: '#4f8fec',
  pink: '#e86f9a',
}

export const READER_NOTE_MAX_QUOTE_LENGTH = 500
export const READER_NOTE_MAX_TEXT_LENGTH = 2000
export const READER_NOTES_STORAGE_PREFIX = 'ihui.news.reader.annotations.v1.'

export interface ReaderSelectionDraft {
  start: number
  end: number
  quote: string
}

export interface ReaderSelectionRect {
  top: number
  left: number
  width: number
  bottom: number
}

export interface ReaderAnnotation extends ReaderSelectionDraft {
  id: string
  note: string
  color: ReaderNoteColor
  createdAt: number
  updatedAt: number
}

export function annotationStorageKey(articleId: string): string {
  return `${READER_NOTES_STORAGE_PREFIX}${articleId}`
}

function normalizeQuote(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, READER_NOTE_MAX_QUOTE_LENGTH)
}

function isReaderNoteColor(value: unknown): value is ReaderNoteColor {
  return typeof value === 'string' && (READER_NOTE_COLORS as readonly string[]).includes(value)
}

function nextAnnotationId(existing: Set<string>, seed: number): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  let id = `ann-${randomPart}`
  let suffix = 1
  while (existing.has(id)) {
    id = `ann-${randomPart}-${seed}-${suffix}`
    suffix += 1
  }
  return id
}

/**
 * 归一化本地批注：过滤坏数据、按正文起点排序、丢重叠与重复 id，
 * 保证随后重放高亮时 DOM 包裹区间互不打架。
 */
export function normalizeReaderAnnotations(raw: unknown): ReaderAnnotation[] {
  if (!Array.isArray(raw)) return []
  const now = Date.now()
  const rows: ReaderAnnotation[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const row = item as Record<string, unknown>
    const rawStart = typeof row.start === 'number' ? row.start : Number(row.start)
    const rawEnd = typeof row.end === 'number' ? row.end : Number(row.end)
    if (!Number.isFinite(rawStart) || !Number.isFinite(rawEnd)) continue
    const start = Math.max(0, Math.floor(Math.min(rawStart, rawEnd)))
    const end = Math.max(0, Math.floor(Math.max(rawStart, rawEnd)))
    if (end - start < 1) continue
    const quote = typeof row.quote === 'string' ? normalizeQuote(row.quote) : ''
    if (quote.length < 1) continue
    const rawId = typeof row.id === 'string' ? row.id.trim().slice(0, 120) : ''
    const createdAt =
      typeof row.createdAt === 'number' && Number.isFinite(row.createdAt) ? row.createdAt : now
    const updatedAt =
      typeof row.updatedAt === 'number' && Number.isFinite(row.updatedAt)
        ? row.updatedAt
        : createdAt
    rows.push({
      id: rawId,
      start,
      end,
      quote,
      note: typeof row.note === 'string' ? row.note.slice(0, READER_NOTE_MAX_TEXT_LENGTH) : '',
      color: isReaderNoteColor(row.color) ? row.color : 'yellow',
      createdAt,
      updatedAt,
    })
  }

  rows.sort((a, b) => a.start - b.start || a.createdAt - b.createdAt)

  const seenIds = new Set<string>()
  const accepted: ReaderAnnotation[] = []
  for (const row of rows) {
    let id = row.id
    if (!id) {
      id = nextAnnotationId(seenIds, accepted.length)
      seenIds.add(id)
    } else if (seenIds.has(id)) {
      continue
    } else {
      seenIds.add(id)
    }
    const previous = accepted[accepted.length - 1]
    if (previous && row.start < previous.end) continue
    accepted.push({ ...row, id })
  }
  return accepted
}

export function hasAnnotationOverlap(
  annotations: readonly ReaderAnnotation[],
  start: number,
  end: number,
): boolean {
  return annotations.some((item) => item.start < end && item.end > start)
}

export function createReaderAnnotation(
  draft: ReaderSelectionDraft,
  color: ReaderNoteColor,
  note = '',
  existingIds: Iterable<string> = [],
): ReaderAnnotation {
  const now = Date.now()
  return {
    id: nextAnnotationId(new Set(existingIds), now),
    start: draft.start,
    end: draft.end,
    quote: normalizeQuote(draft.quote),
    note: note.slice(0, READER_NOTE_MAX_TEXT_LENGTH),
    color,
    createdAt: now,
    updatedAt: now,
  }
}

export function loadReaderAnnotations(articleId: string): ReaderAnnotation[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(annotationStorageKey(articleId))
    return raw ? normalizeReaderAnnotations(JSON.parse(raw)) : []
  } catch {
    return []
  }
}

export function saveReaderAnnotations(
  articleId: string,
  annotations: readonly ReaderAnnotation[],
): void {
  if (typeof window === 'undefined') return
  try {
    if (annotations.length === 0) {
      window.localStorage.removeItem(annotationStorageKey(articleId))
      return
    }
    window.localStorage.setItem(
      annotationStorageKey(articleId),
      JSON.stringify(normalizeReaderAnnotations(annotations)),
    )
  } catch {
    // 本地存储不可用时不阻断阅读，只在本次页面内保留批注。
  }
}

export function buildReaderAnnotationsMarkdown(
  article: Pick<NewsArticleDetail, 'id' | 'title'>,
  annotations: readonly ReaderAnnotation[],
  exportedAt: Date | string | null = null,
): string {
  const sorted = normalizeReaderAnnotations(annotations)
  const lines = [
    `# 精读批注：${article.title}`,
    '',
    `- 原文：${article.id}`,
    `- 批注数量：${sorted.length}`,
  ]
  if (exportedAt) {
    const stamp = exportedAt instanceof Date ? exportedAt.toISOString() : exportedAt
    lines.push(`- 导出时间：${stamp}`)
  }
  lines.push('')
  sorted.forEach((item, index) => {
    lines.push(`## ${index + 1}. ${READER_NOTE_COLOR_LABEL[item.color]}`)
    lines.push('')
    lines.push(`> ${item.quote}`)
    lines.push('')
    lines.push(item.note.trim() ? `**想法：** ${item.note.trim()}` : '**想法：**（未填写）')
    lines.push('')
  })
  return `${lines.join('\n').trimEnd()}\n`
}

function countTextBeforePoint(root: HTMLElement, node: Node, offset: number): number {
  const range = document.createRange()
  range.selectNodeContents(root)
  range.setEnd(node, offset)
  return range.toString().length
}

export interface ReaderSelectionSnapshot extends ReaderSelectionDraft {
  rect: ReaderSelectionRect
}

/**
 * 读取正文选区的纯文本起止位置与屏幕矩形。选区不在正文内、折叠或过短时返回 null。
 */
export function readReaderSelectionDraft(root: HTMLElement): ReaderSelectionSnapshot | null {
  if (typeof window === 'undefined') return null
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null
  const range = selection.getRangeAt(0)
  if (!root.contains(range.commonAncestorContainer)) return null

  const text = root.textContent ?? ''
  let start = countTextBeforePoint(root, range.startContainer, range.startOffset)
  let end = countTextBeforePoint(root, range.endContainer, range.endOffset)
  if (end < start) [start, end] = [end, start]
  start = Math.max(0, Math.min(start, text.length))
  end = Math.max(0, Math.min(end, text.length))
  while (start < end && /\s/.test(text[start] ?? '')) start += 1
  while (end > start && /\s/.test(text[end - 1] ?? '')) end -= 1
  if (end - start < 2) return null
  if (end - start > READER_NOTE_MAX_QUOTE_LENGTH) {
    end = start + READER_NOTE_MAX_QUOTE_LENGTH
    while (end > start && /\s/.test(text[end - 1] ?? '')) end -= 1
  }
  const quote = normalizeQuote(text.slice(start, end))
  if (quote.length < 2) return null
  const rect = range.getBoundingClientRect()
  return {
    start,
    end,
    quote,
    rect: { top: rect.top, left: rect.left, width: rect.width, bottom: rect.bottom },
  }
}

function unwrapReaderAnnotationMarks(root: HTMLElement): void {
  const marks = Array.from(root.querySelectorAll('mark[data-news-annotation-id]'))
  for (const mark of marks) {
    const parent = mark.parentNode
    if (!parent) continue
    while (mark.firstChild) parent.insertBefore(mark.firstChild, mark)
    parent.removeChild(mark)
  }
  root.normalize()
}

function wrapReaderAnnotation(
  root: HTMLElement,
  start: number,
  end: number,
  id: string,
  color: ReaderNoteColor,
): void {
  let offset = 0
  const segments: Array<{ node: Text; from: number; to: number }> = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let current = walker.nextNode()
  while (current) {
    const textNode = current as Text
    const length = textNode.data.length
    const nodeStart = offset
    const nodeEnd = offset + length
    if (nodeEnd > start && nodeStart < end) {
      const parent = textNode.parentElement
      if (!parent?.closest('mark[data-news-annotation-id]')) {
        segments.push({
          node: textNode,
          from: Math.max(0, start - nodeStart),
          to: Math.min(length, end - nodeStart),
        })
      }
    }
    offset = nodeEnd
    current = walker.nextNode()
  }

  for (const segment of segments) {
    let node = segment.node
    if (segment.from > 0) node = node.splitText(segment.from)
    const keep = segment.to - segment.from
    if (keep < node.data.length) node.splitText(keep)
    const parent = node.parentNode
    if (!parent) continue
    const mark = document.createElement('mark')
    mark.dataset.newsAnnotationId = id
    mark.dataset.newsAnnotationColor = color
    mark.className = 'news-annotation-mark'
    parent.insertBefore(mark, node)
    mark.appendChild(node)
  }
}

/**
 * 把批注重放到正文 DOM：先拆掉旧高亮，再按文本偏移逐段包 mark。
 * 正文被 React/净化层重写后也可安全重复调用。
 */
export function applyReaderAnnotations(
  root: HTMLElement,
  annotations: readonly ReaderAnnotation[],
): void {
  unwrapReaderAnnotationMarks(root)
  const text = root.textContent ?? ''
  if (annotations.length === 0 || !text) return
  const accepted: ReaderAnnotation[] = []
  for (const annotation of normalizeReaderAnnotations(annotations)) {
    let start = Math.max(0, Math.min(annotation.start, text.length))
    let end = Math.max(0, Math.min(annotation.end, text.length))
    if (end - start < 1) continue
    const actual = normalizeQuote(text.slice(start, end))
    if (actual !== annotation.quote) {
      const fallback = text.indexOf(annotation.quote)
      if (fallback < 0) continue
      start = fallback
      end = fallback + annotation.quote.length
    }
    if (accepted.some((item) => start < item.end && end > item.start)) continue
    accepted.push({ ...annotation, start, end })
  }
  for (const annotation of accepted) {
    wrapReaderAnnotation(root, annotation.start, annotation.end, annotation.id, annotation.color)
  }
}

export function findReaderAnnotationMark(root: HTMLElement, id: string): HTMLElement | null {
  const marks = Array.from(root.querySelectorAll<HTMLElement>('mark[data-news-annotation-id]'))
  return marks.find((mark) => mark.dataset.newsAnnotationId === id) ?? null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

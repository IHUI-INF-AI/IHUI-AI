// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it } from 'vitest'
import {
  annotationStorageKey,
  applyReaderAnnotations,
  buildReaderAnnotationsMarkdown,
  createReaderAnnotation,
  findReaderAnnotationMark,
  hasAnnotationOverlap,
  loadReaderAnnotations,
  normalizeReaderAnnotations,
  readReaderSelectionDraft,
  saveReaderAnnotations,
  type ReaderAnnotation,
} from '../[id]/news-reader-notes'

const roots: HTMLElement[] = []

function makeRoot(html: string): HTMLElement {
  const root = document.createElement('div')
  root.innerHTML = html
  document.body.appendChild(root)
  roots.push(root)
  return root
}

afterEach(() => {
  roots.splice(0).forEach((node) => node.remove())
  window.localStorage.clear()
  window.getSelection()?.removeAllRanges()
})

describe('资讯精读批注模型', () => {
  it('归一化时过滤坏数据，按起点排序并丢弃重叠与重复 id', () => {
    const normalized = normalizeReaderAnnotations([
      {
        id: 'second',
        start: 10,
        end: 20,
        quote: '  第二   段文字 ',
        note: '我的想法',
        color: 'blue',
        createdAt: 20,
        updatedAt: 30,
      },
      { id: 'first', start: 0, end: 5, quote: '第一段', color: 'unknown', createdAt: 10 },
      { id: 'overlap', start: 15, end: 30, quote: '重叠选区', color: 'green' },
      { id: 'first', start: 40, end: 45, quote: '重复编号', color: 'pink' },
      { id: 'bad', start: 8, end: 8, quote: '空选区' },
      null,
      'not-an-annotation',
    ])
    expect(normalized.map((item) => item.id)).toEqual(['first', 'second'])
    expect(normalized[0]?.color).toBe('yellow')
    expect(normalized[1]?.quote).toBe('第二 段文字')
    expect(normalized[1]?.note).toBe('我的想法')
  })

  it('创建批注不撞已有 id，重叠检测与 Markdown 导出完整', () => {
    const existing: ReaderAnnotation[] = [
      {
        id: 'existing',
        start: 0,
        end: 6,
        quote: '第一段文字',
        note: '',
        color: 'yellow',
        createdAt: 1,
        updatedAt: 1,
      },
    ]
    expect(hasAnnotationOverlap(existing, 3, 9)).toBe(true)
    expect(hasAnnotationOverlap(existing, 6, 12)).toBe(false)

    const created = createReaderAnnotation(
      { start: 6, end: 12, quote: ' 第二段文字 ' },
      'pink',
      '  值得继续关注  ',
      existing.map((item) => item.id),
    )
    expect(created.id).not.toBe('existing')
    expect(created.quote).toBe('第二段文字')
    expect(created.note).toBe('  值得继续关注  ')

    const markdown = buildReaderAnnotationsMarkdown(
      { id: 'article-1', title: '测试文章' },
      [created],
      new Date('2026-12-21T00:00:00.000Z'),
    )
    expect(markdown).toContain('# 精读批注：测试文章')
    expect(markdown).toContain('- 原文：article-1')
    expect(markdown).toContain('## 1. 珊瑚粉')
    expect(markdown).toContain('> 第二段文字')
    expect(markdown).toContain('**想法：** 值得继续关注')
    expect(markdown).toContain('2026-12-21T00:00:00.000Z')
  })

  it('高亮可重放、重复调用不叠加 mark，清除后正文文本保持原样', () => {
    const root = makeRoot('<p>第一段文字，用于高亮。</p><p>第二段文字，也有批注。</p>')
    const rawText = root.textContent ?? ''
    const firstStart = rawText.indexOf('第一段文字')
    const secondStart = rawText.indexOf('第二段文字')
    const annotations: ReaderAnnotation[] = [
      {
        id: 'ann-first',
        start: firstStart,
        end: firstStart + 5,
        quote: '第一段文字',
        note: '',
        color: 'yellow',
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'ann-second',
        start: secondStart,
        end: secondStart + 5,
        quote: '第二段文字',
        note: '备注',
        color: 'blue',
        createdAt: 2,
        updatedAt: 2,
      },
    ]

    applyReaderAnnotations(root, annotations)
    applyReaderAnnotations(root, annotations)

    expect(root.textContent).toBe(rawText)
    expect(root.querySelectorAll('mark[data-news-annotation-id]').length).toBe(2)
    expect(findReaderAnnotationMark(root, 'ann-first')?.textContent).toBe('第一段文字')
    const secondMark = findReaderAnnotationMark(root, 'ann-second')
    expect(secondMark?.dataset.newsAnnotationColor).toBe('blue')
    expect(secondMark?.textContent).toBe('第二段文字')

    applyReaderAnnotations(root, [])
    expect(root.textContent).toBe(rawText)
    expect(root.querySelectorAll('mark[data-news-annotation-id]').length).toBe(0)
  })

  it('读取正文选区偏移并剔除首尾空白，存储与读取按文章隔离', () => {
    const root = makeRoot('<p>零一二三四五六七八九</p>')
    const textNode = root.querySelector('p')?.firstChild
    expect(textNode).toBeTruthy()
    const range = document.createRange()
    range.setStart(textNode as Text, 2)
    range.setEnd(textNode as Text, 6)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)

    const snapshot = readReaderSelectionDraft(root)
    expect(snapshot?.start).toBe(2)
    expect(snapshot?.end).toBe(6)
    expect(snapshot?.quote).toBe('二三四五')

    const articleId = 'notes-storage-test'
    const saved = createReaderAnnotation(
      { start: 2, end: 6, quote: '二三四五' },
      'green',
      '保存后的想法',
    )
    expect(annotationStorageKey(articleId)).toContain(articleId)
    saveReaderAnnotations(articleId, [saved])
    expect(loadReaderAnnotations(articleId)).toEqual([saved])
    expect(loadReaderAnnotations('another-article')).toEqual([])
    saveReaderAnnotations(articleId, [])
    expect(window.localStorage.getItem(annotationStorageKey(articleId))).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

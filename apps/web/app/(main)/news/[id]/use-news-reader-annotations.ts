// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import type { NewsArticleDetail } from '@ihui/shared/news'
import { NEWS_READER_BODY_ID, copyTextToClipboard } from './news-reader'
import {
  READER_NOTE_MAX_TEXT_LENGTH,
  applyReaderAnnotations,
  buildReaderAnnotationsMarkdown,
  createReaderAnnotation,
  hasAnnotationOverlap,
  loadReaderAnnotations,
  normalizeReaderAnnotations,
  readReaderSelectionDraft,
  saveReaderAnnotations,
  type ReaderAnnotation,
  type ReaderNoteColor,
  type ReaderSelectionDraft,
} from './news-reader-notes'

export const READER_SELECTION_TOOLBAR_WIDTH = 244

export interface ReaderSelectionToolbarState {
  draft: ReaderSelectionDraft
  top: number
  left: number
}

export interface NewsReaderAnnotationsController {
  annotations: ReaderAnnotation[]
  notice: string
  panelOpen: boolean
  setPanelOpen: React.Dispatch<React.SetStateAction<boolean>>
  activeId: string | null
  setActiveId: React.Dispatch<React.SetStateAction<string | null>>
  color: ReaderNoteColor
  setColor: React.Dispatch<React.SetStateAction<ReaderNoteColor>>
  selection: ReaderSelectionToolbarState | null
  dismissSelection: () => void
  saveHighlight: (openEditor: boolean) => void
  updateNote: (id: string, note: string) => void
  removeAnnotation: (id: string) => void
  clearAll: () => void
  copyNotesMarkdown: () => Promise<void>
}

export function useNewsReaderAnnotations(
  article: NewsArticleDetail,
): NewsReaderAnnotationsController {
  const articleId = article.id
  const [annotations, setAnnotations] = React.useState<ReaderAnnotation[]>([])
  const [panelOpen, setPanelOpen] = React.useState(false)
  const [activeId, setActiveId] = React.useState<string | null>(null)
  const [color, setColor] = React.useState<ReaderNoteColor>('yellow')
  const [selection, setSelection] = React.useState<ReaderSelectionToolbarState | null>(null)
  const [notice, setNotice] = React.useState('')

  const annotationsRef = React.useRef<ReaderAnnotation[]>([])
  const noticeTimer = React.useRef<number | null>(null)

  const showNotice = React.useCallback((text: string) => {
    setNotice(text)
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(''), 2600)
  }, [])

  const commit = React.useCallback(
    (next: ReaderAnnotation[]) => {
      const normalized = normalizeReaderAnnotations(next)
      annotationsRef.current = normalized
      setAnnotations(normalized)
      saveReaderAnnotations(articleId, normalized)
    },
    [articleId],
  )

  React.useEffect(() => {
    annotationsRef.current = annotations
  }, [annotations])

  React.useEffect(
    () => () => {
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current)
    },
    [],
  )

  React.useEffect(() => {
    const loaded = loadReaderAnnotations(articleId)
    annotationsRef.current = loaded
    setAnnotations(loaded)
    setActiveId(null)
    setPanelOpen(false)
    setSelection(null)
  }, [articleId])

  const syncMarks = React.useCallback(() => {
    const root = document.getElementById(NEWS_READER_BODY_ID)
    if (!root) return
    applyReaderAnnotations(root, annotationsRef.current)
  }, [])

  React.useEffect(() => {
    syncMarks()
  }, [annotations, articleId, syncMarks])

  React.useEffect(() => {
    const root = document.getElementById(NEWS_READER_BODY_ID)
    if (!root || typeof MutationObserver === 'undefined') return
    let timer: number | null = null
    const schedule = () => {
      if (timer) window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        timer = null
        if (annotationsRef.current.length === 0) return
        const marks = root.querySelectorAll('mark[data-news-annotation-id]').length
        if (marks === 0) syncMarks()
      }, 30)
    }
    const initialTimer = window.setTimeout(syncMarks, 60)
    const observer = new MutationObserver(schedule)
    observer.observe(root, { childList: true, subtree: true })
    return () => {
      observer.disconnect()
      window.clearTimeout(initialTimer)
      if (timer) window.clearTimeout(timer)
    }
  }, [articleId, syncMarks])

  React.useEffect(() => {
    const handleSelectionEnd = (event: Event) => {
      const target = event.target
      if (target instanceof Element && target.closest('[data-news-annotation-toolbar]')) return
      window.setTimeout(() => {
        const activeSelection = window.getSelection()
        if (!activeSelection || activeSelection.isCollapsed || activeSelection.rangeCount === 0) {
          setSelection(null)
          return
        }
        const root = document.getElementById(NEWS_READER_BODY_ID)
        if (!root) return
        const snapshot = readReaderSelectionDraft(root)
        if (!snapshot) {
          setSelection(null)
          return
        }
        if (hasAnnotationOverlap(annotationsRef.current, snapshot.start, snapshot.end)) {
          setSelection(null)
          showNotice('选区与已有批注重叠，点击原文高亮可编辑')
          return
        }
        const width = Math.min(READER_SELECTION_TOOLBAR_WIDTH, window.innerWidth - 16)
        const centered = snapshot.rect.left + snapshot.rect.width / 2 - width / 2
        const maxLeft = Math.max(8, window.innerWidth - width - 8)
        const left = Math.min(Math.max(8, centered), maxLeft)
        const rawTop =
          snapshot.rect.top > 64 ? snapshot.rect.top - 52 : Math.max(8, snapshot.rect.bottom + 10)
        const top = Math.min(Math.max(8, rawTop), Math.max(8, window.innerHeight - 44))
        setSelection({
          draft: { start: snapshot.start, end: snapshot.end, quote: snapshot.quote },
          top,
          left,
        })
      }, 0)
    }
    const handleScroll = () => setSelection(null)
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelection(null)
    }
    const handleClick = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      const mark = target.closest('mark[data-news-annotation-id]')
      const id = mark instanceof HTMLElement ? mark.dataset.newsAnnotationId : null
      if (!id) return
      setSelection(null)
      setActiveId(id)
      setPanelOpen(true)
    }
    document.addEventListener('mouseup', handleSelectionEnd)
    document.addEventListener('keyup', handleSelectionEnd)
    document.addEventListener('scroll', handleScroll, true)
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('click', handleClick)
    window.addEventListener('resize', handleScroll)
    return () => {
      document.removeEventListener('mouseup', handleSelectionEnd)
      document.removeEventListener('keyup', handleSelectionEnd)
      document.removeEventListener('scroll', handleScroll, true)
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('click', handleClick)
      window.removeEventListener('resize', handleScroll)
    }
  }, [showNotice])

  React.useEffect(() => {
    if (panelOpen) setSelection(null)
  }, [panelOpen])

  React.useEffect(() => {
    if (!panelOpen) return
    if (activeId && annotations.some((item) => item.id === activeId)) return
    setActiveId(annotations[0]?.id ?? null)
  }, [activeId, annotations, panelOpen])

  const dismissSelection = React.useCallback(() => {
    setSelection(null)
    window.getSelection()?.removeAllRanges()
  }, [])

  const saveHighlight = React.useCallback(
    (openEditor: boolean) => {
      if (!selection) return
      const { draft } = selection
      if (hasAnnotationOverlap(annotationsRef.current, draft.start, draft.end)) {
        setSelection(null)
        showNotice('选区与已有批注重叠，请调整范围')
        return
      }
      const annotation = createReaderAnnotation(
        draft,
        color,
        '',
        annotationsRef.current.map((item) => item.id),
      )
      commit([...annotationsRef.current, annotation])
      setSelection(null)
      window.getSelection()?.removeAllRanges()
      setActiveId(annotation.id)
      if (openEditor) setPanelOpen(true)
      showNotice(openEditor ? '已添加高亮，写下你的想法吧' : '已添加高亮批注')
    },
    [color, commit, selection, showNotice],
  )

  const updateNote = React.useCallback(
    (id: string, note: string) => {
      const next = annotationsRef.current.map((item) =>
        item.id === id
          ? { ...item, note: note.slice(0, READER_NOTE_MAX_TEXT_LENGTH), updatedAt: Date.now() }
          : item,
      )
      commit(next)
    },
    [commit],
  )

  const removeAnnotation = React.useCallback(
    (id: string) => {
      commit(annotationsRef.current.filter((item) => item.id !== id))
      setActiveId((previous) => (previous === id ? null : previous))
      showNotice('已删除这条批注')
    },
    [commit, showNotice],
  )

  const clearAll = React.useCallback(() => {
    commit([])
    setActiveId(null)
    showNotice('已清空本文全部批注')
  }, [commit, showNotice])

  const copyNotesMarkdown = React.useCallback(async () => {
    if (annotationsRef.current.length === 0) {
      showNotice('还没有批注可复制')
      return
    }
    const markdown = buildReaderAnnotationsMarkdown(article, annotationsRef.current, new Date())
    const ok = await copyTextToClipboard(markdown)
    showNotice(ok ? '已复制批注 Markdown' : '复制失败，请检查剪贴板权限')
  }, [article, showNotice])

  return {
    annotations,
    notice,
    panelOpen,
    setPanelOpen,
    activeId,
    setActiveId,
    color,
    setColor,
    selection,
    dismissSelection,
    saveHighlight,
    updateNote,
    removeAnnotation,
    clearAll,
    copyNotesMarkdown,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

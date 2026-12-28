// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import type { NewsArticleDetail } from '@ihui/shared/news'
import {
  NEWS_READER_BODY_ID,
  buildNewsReaderSpeechChunks,
  computeReaderProgress,
  resolveNewsReaderScrollContainer,
  scrollReaderRectIntoView,
} from './news-reader'

const HIGHLIGHT_ALL = 'ihui-news-find'
const HIGHLIGHT_CURRENT = 'ihui-news-find-current'
const MAX_FIND_MATCHES = 200

interface HighlightRegistryLike {
  set(name: string, highlight: unknown): void
  delete(name: string): void
}

type HighlightCtor = new (...ranges: Range[]) => unknown

function getHighlightApi(): { registry: HighlightRegistryLike; create: HighlightCtor } | null {
  if (typeof window === 'undefined') return null
  const global = globalThis as typeof globalThis & {
    CSS?: { highlights?: HighlightRegistryLike }
    Highlight?: HighlightCtor
  }
  if (!global.CSS?.highlights || typeof global.Highlight !== 'function') return null
  return { registry: global.CSS.highlights, create: global.Highlight }
}

function clearFindHighlights(): void {
  const api = getHighlightApi()
  if (!api) return
  try {
    api.registry.delete(HIGHLIGHT_ALL)
    api.registry.delete(HIGHLIGHT_CURRENT)
  } catch {
    // 高亮注册表不可用不影响正文阅读。
  }
}

function paintFindHighlights(ranges: Range[], activeIndex: number): void {
  const api = getHighlightApi()
  if (!api) return
  try {
    if (ranges.length === 0) {
      clearFindHighlights()
      return
    }
    api.registry.set(HIGHLIGHT_ALL, new api.create(...ranges))
    const current = ranges[activeIndex]
    if (current) api.registry.set(HIGHLIGHT_CURRENT, new api.create(current))
    else api.registry.delete(HIGHLIGHT_CURRENT)
  } catch {
    // 匹配过多等极端情况退化回普通查找，不抛错到页面。
  }
}

function collectFindRanges(root: HTMLElement, rawQuery: string): Range[] {
  const needle = rawQuery.trim().toLocaleLowerCase()
  if (!needle) return []
  const ranges: Range[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let node = walker.nextNode()
  while (node && ranges.length < MAX_FIND_MATCHES) {
    const text = node.nodeValue ?? ''
    const haystack = text.toLocaleLowerCase()
    let from = 0
    while (ranges.length < MAX_FIND_MATCHES) {
      const at = haystack.indexOf(needle, from)
      if (at < 0) break
      const range = document.createRange()
      range.setStart(node, at)
      range.setEnd(node, at + needle.length)
      ranges.push(range)
      from = at + Math.max(needle.length, 1)
    }
    node = walker.nextNode()
  }
  return ranges
}

function scrollRangeIntoView(range: Range): void {
  try {
    scrollReaderRectIntoView(range.getBoundingClientRect(), range.startContainer)
  } catch {
    // 单测或无布局环境没有真实滚动位置，忽略滚动即可。
  }
}

export function useNewsReaderProgress(articleId: string): number {
  const [progress, setProgress] = React.useState(0)
  React.useEffect(() => {
    const el = document.getElementById(NEWS_READER_BODY_ID)
    const scroller = resolveNewsReaderScrollContainer(el)
    const update = () => {
      const body = document.getElementById(NEWS_READER_BODY_ID)
      if (!body) {
        setProgress(0)
        return
      }
      const bodyRect = body.getBoundingClientRect()
      if (scroller) {
        const containerRect = scroller.getBoundingClientRect()
        const contentTop =
          scroller.scrollTop + (bodyRect.top - containerRect.top - scroller.clientTop)
        setProgress(
          computeReaderProgress(
            scroller.scrollTop,
            scroller.clientHeight,
            contentTop,
            bodyRect.height,
          ),
        )
        return
      }
      setProgress(
        computeReaderProgress(
          window.scrollY,
          window.innerHeight || 800,
          bodyRect.top + window.scrollY,
          bodyRect.height,
        ),
      )
    }
    update()
    scroller?.addEventListener('scroll', update, { passive: true })
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    const observer = typeof ResizeObserver !== 'undefined' && el ? new ResizeObserver(update) : null
    if (el) observer?.observe(el)
    return () => {
      scroller?.removeEventListener('scroll', update)
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      observer?.disconnect()
    }
  }, [articleId])
  return progress
}

export function useNewsReaderFind(articleId: string) {
  const [findOpen, setFindOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [count, setCount] = React.useState(0)
  const [activeIndex, setActiveIndex] = React.useState(0)
  const rangesRef = React.useRef<Range[]>([])
  const activeRef = React.useRef(0)
  const inputRef = React.useRef<HTMLInputElement | null>(null)

  React.useEffect(() => {
    if (!findOpen) {
      rangesRef.current = []
      setCount(0)
      setActiveIndex(0)
      activeRef.current = 0
      clearFindHighlights()
      return
    }
    const root = document.getElementById(NEWS_READER_BODY_ID)
    const ranges = root && query.trim() ? collectFindRanges(root, query) : []
    rangesRef.current = ranges
    activeRef.current = 0
    setCount(ranges.length)
    setActiveIndex(0)
    paintFindHighlights(ranges, 0)
    return () => clearFindHighlights()
  }, [findOpen, query, articleId])

  React.useEffect(() => {
    if (!findOpen) return
    const timer = window.setTimeout(() => inputRef.current?.focus(), 0)
    return () => window.clearTimeout(timer)
  }, [findOpen])

  const move = React.useCallback((delta: number) => {
    const ranges = rangesRef.current
    if (ranges.length === 0) return
    const next = (activeRef.current + delta + ranges.length) % ranges.length
    activeRef.current = next
    setActiveIndex(next)
    paintFindHighlights(ranges, next)
    const range = ranges[next]
    if (range) scrollRangeIntoView(range)
  }, [])

  const closeFind = React.useCallback(() => {
    setFindOpen(false)
    setQuery('')
  }, [])

  const onFindKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') {
        event.preventDefault()
        move(event.shiftKey ? -1 : 1)
      } else if (event.key === 'Escape') {
        event.preventDefault()
        closeFind()
      }
    },
    [closeFind, move],
  )

  return {
    findOpen,
    setFindOpen,
    query,
    setQuery,
    count,
    activeIndex,
    move,
    closeFind,
    onFindKeyDown,
    inputRef,
  }
}

type SpeechState = 'idle' | 'speaking' | 'paused'
const SPEECH_RATES = [0.9, 1, 1.2, 1.5] as const

export function useNewsReaderSpeech(article: NewsArticleDetail) {
  const [supported, setSupported] = React.useState(false)
  const [state, setState] = React.useState<SpeechState>('idle')
  const [index, setIndex] = React.useState(0)
  const [total, setTotal] = React.useState(0)
  const [rate, setRate] = React.useState(1)
  const runRef = React.useRef(0)
  const chunksRef = React.useRef<string[]>([])
  const indexRef = React.useRef(0)
  const rateRef = React.useRef(1)
  const utteranceRef = React.useRef<SpeechSynthesisUtterance | null>(null)

  React.useEffect(() => {
    setSupported(
      typeof window !== 'undefined' &&
        'speechSynthesis' in window &&
        typeof window.SpeechSynthesisUtterance === 'function',
    )
  }, [])

  React.useEffect(() => {
    runRef.current += 1
    chunksRef.current = []
    indexRef.current = 0
    utteranceRef.current = null
    setState('idle')
    setIndex(0)
    setTotal(0)
    return () => {
      runRef.current += 1
      try {
        window.speechSynthesis?.cancel()
      } catch {
        // 忽略不支持语音合成的环境。
      }
    }
  }, [article.id])

  const cancelSpeech = () => {
    runRef.current += 1
    utteranceRef.current = null
    try {
      window.speechSynthesis.cancel()
    } catch {
      // 忽略取消失败。
    }
  }

  function speakChunk(at: number, run: number) {
    if (run !== runRef.current) return
    const chunks = chunksRef.current
    if (at >= chunks.length) {
      indexRef.current = 0
      setIndex(0)
      setState('idle')
      utteranceRef.current = null
      return
    }
    const text = chunks[at] ?? ''
    if (!text) {
      speakChunk(at + 1, run)
      return
    }
    indexRef.current = at
    setIndex(at)
    const utterance = new window.SpeechSynthesisUtterance(text)
    utterance.lang = 'zh-CN'
    utterance.rate = rateRef.current
    utterance.onend = () => {
      if (run !== runRef.current) return
      speakChunk(at + 1, run)
    }
    utterance.onerror = () => {
      if (run !== runRef.current) return
      cancelSpeech()
      setState('idle')
      setIndex(0)
    }
    utteranceRef.current = utterance
    window.speechSynthesis.speak(utterance)
  }

  const startAt = React.useCallback(
    (at: number) => {
      const chunks = buildNewsReaderSpeechChunks(article)
      if (chunks.length === 0) return false
      chunksRef.current = chunks
      setTotal(chunks.length)
      cancelSpeech()
      const run = runRef.current
      indexRef.current = at
      setIndex(at)
      setState('speaking')
      speakChunk(at, run)
      return true
    },
    [article],
  )

  const toggle = React.useCallback(() => {
    if (!supported) return
    if (state === 'speaking') {
      window.speechSynthesis.pause()
      setState('paused')
      return
    }
    if (state === 'paused') {
      window.speechSynthesis.resume()
      setState('speaking')
      return
    }
    startAt(0)
  }, [startAt, state, supported])

  const stop = React.useCallback(() => {
    cancelSpeech()
    setState('idle')
    setIndex(0)
    setTotal(0)
  }, [])

  const cycleRate = React.useCallback(() => {
    const currentAt = SPEECH_RATES.indexOf(rateRef.current as (typeof SPEECH_RATES)[number])
    const next = SPEECH_RATES[(currentAt + 1) % SPEECH_RATES.length] ?? 1
    rateRef.current = next
    setRate(next)
    if (state === 'speaking' || state === 'paused') startAt(indexRef.current)
  }, [startAt, state])

  return { supported, state, index, total, rate, toggle, stop, cycleRate }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

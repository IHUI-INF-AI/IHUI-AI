// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'

const POLL_DELAYS = [0, 200, 500, 1000, 1800, 3000, 4500, 6500, 8500]
const ALIGN_TOLERANCE = 32

function hashId(): string {
  const raw = window.location.hash
  if (!raw || raw.length < 2) return ''
  let id = raw.slice(1)
  try {
    id = decodeURIComponent(id)
  } catch {
    // 非法转义按原样作为 id 查询
  }
  return id
}

function scrollableAncestor(el: HTMLElement): HTMLElement | null {
  let parent = el.parentElement
  while (parent && parent !== document.body && parent !== document.documentElement) {
    const style = window.getComputedStyle(parent)
    if (/(auto|scroll|overlay)/.test(style.overflowY)) return parent
    parent = parent.parentElement
  }
  return null
}

function contentRootOf(el: HTMLElement, scroller: HTMLElement | null): Element | null {
  if (!scroller) return document.body
  let node: Element | null = el
  while (node && node.parentElement !== scroller) node = node.parentElement
  return node || scroller
}

function alignedToAnchor(el: HTMLElement, scroller: HTMLElement | null): boolean {
  const marginTop = Number.parseFloat(window.getComputedStyle(el).scrollMarginTop) || 0
  const scrollerTop = scroller ? scroller.getBoundingClientRect().top : 0
  const diff = Math.abs(el.getBoundingClientRect().top - (scrollerTop + marginTop))
  if (diff <= ALIGN_TOLERANCE) return true
  if (!scroller) return false
  const atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2
  if (!atBottom) return false
  const elRect = el.getBoundingClientRect()
  const scrollerRect = scroller.getBoundingClientRect()
  return (
    elRect.top >= scrollerRect.top - 1 && elRect.top < scrollerRect.top + scrollerRect.height * 0.6
  )
}

/** 带 hash 进入 /news/ai-news 时把滚动容器定位到锚点区块（Next Link 不保证自动滚动）。 */
export function NewsHashScroll({ initialAnchorId }: { initialAnchorId?: string } = {}) {
  const pathname = usePathname() || ''
  const router = useRouter()

  // 旧入口 /news/ai-news#leaderboard 是模型榜的旧位置，统一改道到独立模型中心。
  useEffect(() => {
    if (pathname !== '/news/ai-news') return
    if (hashId() !== 'leaderboard') return
    router.replace('/news/leaderboard')
  }, [pathname, router])

  useEffect(() => {
    if (pathname !== '/news/ai-news' && pathname !== '/news/leaderboard') return
    if (pathname === '/news/ai-news' && hashId() === 'leaderboard') return

    let cancelled = false
    let userMoved = false
    let activeId = ''
    let scroller: HTMLElement | null = null
    let observedRoot: Element | null = null
    let observer: ResizeObserver | null = null
    let raf = 0
    let timers: number[] = []

    const clearTimers = () => {
      for (const timer of timers) window.clearTimeout(timer)
      timers = []
    }

    const disconnectObserver = () => {
      observer?.disconnect()
      observer = null
      observedRoot = null
    }

    const bindLayoutObserver = (el: HTMLElement) => {
      if (typeof ResizeObserver === 'undefined') return
      const nextScroller = scrollableAncestor(el)
      const nextRoot = contentRootOf(el, nextScroller)
      scroller = nextScroller
      if (!nextRoot || nextRoot === observedRoot) return
      disconnectObserver()
      observedRoot = nextRoot
      observer = new ResizeObserver(() => {
        if (cancelled || userMoved || raf) return
        raf = window.requestAnimationFrame(() => {
          raf = 0
          if (cancelled || userMoved || !activeId) return
          const current = document.getElementById(activeId)
          if (current && !alignedToAnchor(current, scrollableAncestor(current))) {
            current.scrollIntoView({ behavior: 'auto', block: 'start' })
          }
        })
      })
      observer.observe(nextRoot)
    }

    const align = (behavior: ScrollBehavior) => {
      if (cancelled || userMoved || !activeId) return
      const el = document.getElementById(activeId)
      if (!el) return
      const currentScroller = scrollableAncestor(el)
      if (currentScroller !== scroller || observedRoot === null) {
        scroller = currentScroller
        bindLayoutObserver(el)
      }
      if (alignedToAnchor(el, currentScroller)) return
      el.scrollIntoView({ behavior, block: 'start' })
    }

    const start = (behavior: ScrollBehavior) => {
      clearTimers()
      disconnectObserver()
      userMoved = false
      scroller = null
      const hash = hashId()
      const onLeaderboardRoute =
        pathname === '/news/leaderboard' || window.location.pathname === '/news/leaderboard'
      activeId = hash || (onLeaderboardRoute ? 'leaderboard' : initialAnchorId) || ''
      if (!activeId) return
      // 首次定位立即执行；数据与配图撑开布局时由 ResizeObserver 和定时复核持续把锚点钉回顶部。
      align(behavior)
      for (const delay of POLL_DELAYS) {
        if (delay === 0) continue
        timers.push(
          window.setTimeout(() => {
            if (cancelled || userMoved || !activeId) return
            align('auto')
          }, delay),
        )
      }
    }

    const onHashChange = () => start('smooth')
    const onUserMove = () => {
      userMoved = true
      clearTimers()
      disconnectObserver()
    }

    start('auto')
    window.addEventListener('hashchange', onHashChange)
    window.addEventListener('wheel', onUserMove, { passive: true })
    window.addEventListener('touchstart', onUserMove, { passive: true })
    window.addEventListener('pointerdown', onUserMove, { capture: true, passive: true })
    window.addEventListener('keydown', onUserMove)

    return () => {
      cancelled = true
      clearTimers()
      disconnectObserver()
      if (raf) window.cancelAnimationFrame(raf)
      window.removeEventListener('hashchange', onHashChange)
      window.removeEventListener('wheel', onUserMove)
      window.removeEventListener('touchstart', onUserMove)
      window.removeEventListener('pointerdown', onUserMove, { capture: true })
      window.removeEventListener('keydown', onUserMove)
    }
  }, [pathname, initialAnchorId])

  return null
}

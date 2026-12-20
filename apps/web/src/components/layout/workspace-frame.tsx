// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { recallWorkspaceScroll, rememberWorkspaceScroll } from '@/lib/workspace-scroll-memory'

/**
 * 工作区内页面的统一容器骨架。
 * 约束：
 * - 只占工作区剩余空间（flex-1 + min-h-0 + min-w-0），禁止把外层撑高或撑宽；
 * - 建立独立层叠边界（relative isolate z-0），装饰层不向外逃逸；
 * - overflow-hidden 锁死边界，页面内容只能通过 WorkspaceScrollArea 在内部滚动；
 * - workspace-container 建立按工作区宽度响应的容器查询上下文，页面不跟随浏览器视口断点。
 */
export const WORKSPACE_FRAME_CLASS =
  'workspace-container relative isolate z-0 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden'

/** 大屏/长页面统一内部滚动区：仅纵向滚动，禁止横向溢出。 */
export const WORKSPACE_SCROLL_AREA_CLASS =
  'min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain'

export function WorkspaceFrame({
  className,
  children,
  ...props
}: React.ComponentPropsWithoutRef<'div'>) {
  return (
    <div data-workspace-frame="" className={cn(WORKSPACE_FRAME_CLASS, className)} {...props}>
      {children}
    </div>
  )
}

export function WorkspaceScrollArea({
  className,
  children,
  scrollKey = 'default',
  onScroll,
  ...props
}: React.ComponentPropsWithoutRef<'div'> & {
  /** 同一路由内多个滚动区的隔离标识（默认 default）。 */
  scrollKey?: string
}) {
  const pathname = usePathname()
  const key = `scroll:${pathname ?? ''}:${scrollKey}`
  const ref = React.useRef<HTMLDivElement | null>(null)
  const desiredRef = React.useRef(0)

  // 切回已打开页面时恢复上次阅读位置；内容异步加载还没撑开时，下一帧继续补设，
  // 用户一旦主动滚动/按键就立即停止，避免和用户抢滚动条。
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const desired = recallWorkspaceScroll(key)
    desiredRef.current = desired
    el.scrollTop = desired
    if (desired <= 0) return

    let attempts = 0
    let raf = 0
    let cancelled = false
    const stop = () => {
      cancelled = true
      if (raf) cancelAnimationFrame(raf)
    }
    const tick = () => {
      if (cancelled || !el.isConnected) return
      if (Math.abs(el.scrollTop - desired) >= 1) el.scrollTop = desired
      attempts += 1
      if (attempts < 120) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    el.addEventListener('wheel', stop, { passive: true })
    el.addEventListener('touchmove', stop, { passive: true })
    el.addEventListener('pointerdown', stop, { passive: true })
    return () => {
      stop()
      el.removeEventListener('wheel', stop)
      el.removeEventListener('touchmove', stop)
      el.removeEventListener('pointerdown', stop)
    }
  }, [key])

  const handleScroll = React.useCallback(
    (event: React.UIEvent<HTMLDivElement>) => {
      rememberWorkspaceScroll(key, event.currentTarget.scrollTop)
      onScroll?.(event)
    },
    [key, onScroll],
  )

  return (
    <div
      ref={ref}
      data-workspace-scroll-area=""
      data-workspace-scroll-key={scrollKey}
      className={cn(WORKSPACE_SCROLL_AREA_CLASS, className)}
      onScroll={handleScroll}
      {...props}
    >
      {children}
    </div>
  )
}

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'
import { ArrowUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  buildWorkspaceScrollKey,
  currentWorkspaceSearch,
  flushWorkspaceScrollMemory,
  recallWorkspaceScroll,
  rememberWorkspaceScroll,
} from '@/lib/workspace-scroll-memory'

const BACK_TO_TOP_THRESHOLD = 480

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

/** 工作区页面顶部工具栏：左标题/元信息、右操作区，窄容器自动换行不撑宽。 */
export const WORKSPACE_TOOLBAR_CLASS =
  'flex min-w-0 shrink-0 flex-wrap items-center justify-between gap-2 py-2'

export interface WorkspaceToolbarProps extends React.ComponentPropsWithoutRef<'div'> {
  leading?: React.ReactNode
  actions?: React.ReactNode
  /** 长页面吸顶时开启；默认随页面滚动，避免遮挡内容。 */
  sticky?: boolean
}

export function WorkspaceToolbar({
  leading,
  actions,
  sticky = false,
  className,
  children,
  ...props
}: WorkspaceToolbarProps) {
  return (
    <div
      data-workspace-toolbar=""
      className={cn(
        WORKSPACE_TOOLBAR_CLASS,
        sticky && 'bg-background/95 sticky top-0 z-20 backdrop-blur',
        className,
      )}
      {...props}
    >
      {leading ? (
        <div data-workspace-toolbar-leading="" className="flex min-w-0 flex-1 items-center gap-2">
          {leading}
        </div>
      ) : null}
      {children}
      {actions ? (
        <div data-workspace-toolbar-actions="" className="flex shrink-0 items-center gap-1">
          {actions}
        </div>
      ) : null}
    </div>
  )
}

export function WorkspaceFrame({
  className,
  children,
  ...props
}: React.ComponentPropsWithoutRef<'div'>) {
  const ref = React.useRef<HTMLDivElement | null>(null)

  // 单一滚动归属：Frame 页挂载期间锁住外层 main 的滚动，只允许内部 WorkspaceScrollArea 滚动，
  // 避免双层滚动条、滚轮卡住和“顶部内容被滚走”。卸载后自动恢复主区域滚动（普通文档页使用）。
  React.useEffect(() => {
    const frame = ref.current
    const main = frame?.closest('main')
    if (!main) return
    main.setAttribute('data-workspace-has-frame', '')
    return () => {
      main.removeAttribute('data-workspace-has-frame')
    }
  }, [])

  return (
    <div
      ref={ref}
      data-workspace-frame=""
      className={cn(WORKSPACE_FRAME_CLASS, className)}
      {...props}
    >
      {children}
    </div>
  )
}

export function WorkspaceScrollArea({
  className,
  children,
  scrollKey = 'default',
  showBackToTop = true,
  onScroll,
  ...props
}: React.ComponentPropsWithoutRef<'div'> & {
  /** 同一路由内多个滚动区的隔离标识（默认 default）。 */
  scrollKey?: string
  /** 长页面滚动超过一屏时显示回到顶部按钮（默认开启）。 */
  showBackToTop?: boolean
}) {
  const pathname = usePathname()
  const getKey = React.useCallback(
    () =>
      buildWorkspaceScrollKey({
        scope: 'scroll',
        pathname: pathname ?? '',
        search: currentWorkspaceSearch(),
        scrollKey,
      }),
    [pathname, scrollKey],
  )
  const ref = React.useRef<HTMLDivElement | null>(null)
  const desiredRef = React.useRef(0)
  const [backToTopVisible, setBackToTopVisible] = React.useState(false)

  const syncBackToTop = React.useCallback(
    (top: number) => {
      if (!showBackToTop) return
      setBackToTopVisible(top >= BACK_TO_TOP_THRESHOLD)
    },
    [showBackToTop],
  )

  // 切回已打开页面时恢复上次阅读位置；内容异步加载、高度尚未撑开时，
  // 通过 ResizeObserver 在尺寸变化后继续补设，用户一旦主动滚动/按键就立即停止。
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const key = getKey()
    const desired = recallWorkspaceScroll(key)
    desiredRef.current = desired
    syncBackToTop(desired)
    if (desired <= 0) {
      el.scrollTop = 0
      return
    }

    let cancelled = false
    let resizeObserver: ResizeObserver | null = null
    const apply = () => {
      if (cancelled || !el.isConnected) return
      if (Math.abs(el.scrollTop - desired) >= 1) el.scrollTop = desired
    }
    apply()
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(apply)
      resizeObserver.observe(el)
      if (el.firstElementChild) resizeObserver.observe(el.firstElementChild)
    }

    const stop = () => {
      cancelled = true
      resizeObserver?.disconnect()
    }
    el.addEventListener('wheel', stop, { passive: true })
    el.addEventListener('touchmove', stop, { passive: true })
    el.addEventListener('pointerdown', stop, { passive: true })
    el.addEventListener('keydown', stop)
    return () => {
      stop()
      el.removeEventListener('wheel', stop)
      el.removeEventListener('touchmove', stop)
      el.removeEventListener('pointerdown', stop)
      el.removeEventListener('keydown', stop)
    }
  }, [getKey, syncBackToTop])

  // 页面隐藏或卸载时立即落盘，避免防抖窗口内刷新/切页丢失阅读位置。
  React.useEffect(() => {
    const flush = () => flushWorkspaceScrollMemory()
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      flush()
    }
  }, [])

  const handleScroll = React.useCallback(
    (event: React.UIEvent<HTMLDivElement>) => {
      const top = event.currentTarget.scrollTop
      rememberWorkspaceScroll(getKey(), top)
      syncBackToTop(top)
      onScroll?.(event)
    },
    [getKey, onScroll, syncBackToTop],
  )

  const handleBackToTop = React.useCallback(() => {
    const el = ref.current
    if (!el) return
    rememberWorkspaceScroll(getKey(), 0)
    flushWorkspaceScrollMemory()
    syncBackToTop(0)
    // 直接归零：后台标签页里浏览器会暂停平滑滚动动画，导致点击后停在原地。
    el.scrollTop = 0
  }, [getKey, syncBackToTop])

  return (
    <div data-workspace-scroll-shell="" className="relative flex min-h-0 min-w-0 flex-1 flex-col">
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
      {showBackToTop && backToTopVisible ? (
        <button
          type="button"
          data-workspace-back-to-top=""
          aria-label="回到顶部"
          title="回到顶部"
          onClick={handleBackToTop}
          className="bg-background/95 text-foreground border-line-container hover:bg-background absolute right-4 bottom-4 z-10 flex h-9 w-9 items-center justify-center rounded-md border shadow-sm backdrop-blur transition-colors"
        >
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  )
}

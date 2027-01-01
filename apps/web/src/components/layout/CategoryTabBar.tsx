// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { Button, PageTabBar, pageTabItemButtonClass, pageTabItemClass } from '@ihui/ui-react'

interface CategoryTabItem {
  key: string
  label: React.ReactNode
  active: boolean
  href?: string
  icon?: React.ComponentType<{ className?: string }>
  onClick?: () => void
  disabled?: boolean
}

interface CategoryTabBarProps {
  items: readonly CategoryTabItem[]
  ariaLabel?: string
  className?: string
  /** 导航链接默认用 navigation 语义；页面内状态切换传 tablist。 */
  role?: 'navigation' | 'tablist'
  /** 默认把选中项横向滚到中间，适合页签较多可横向滚动的场景。 */
  scrollActiveIntoView?: boolean
}

/**
 * 工作区顶部横向分类栏（2026-12-20 全站统一）。
 * 视觉唯一真相源在 @ihui/ui-react 的 PageTabBar / pageTabItemClass：
 * 浅灰圆角背景条 + 选中白底小圆角，无分割线、无文字下划线。
 */
export function CategoryTabBar({
  items,
  ariaLabel,
  className,
  role,
  scrollActiveIntoView = true,
}: CategoryTabBarProps) {
  const barRef = React.useRef<HTMLDivElement | null>(null)
  const activeKey = items.find((item) => item.active)?.key ?? ''
  const resolvedRole = role ?? (items.some((item) => !item.href) ? 'tablist' : undefined)

  React.useEffect(() => {
    if (!scrollActiveIntoView) return
    const bar = barRef.current
    if (!bar || typeof bar.scrollTo !== 'function') return
    const activeEl = bar.querySelector<HTMLElement>('[data-category-tab-active="true"]')
    if (!activeEl) return
    const raf = requestAnimationFrame(() => {
      const barRect = bar.getBoundingClientRect()
      const elRect = activeEl.getBoundingClientRect()
      const delta = elRect.left - barRect.left - (barRect.width - elRect.width) / 2
      const reduceMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      bar.scrollTo({
        left: Math.max(0, bar.scrollLeft + delta),
        behavior: reduceMotion ? 'auto' : 'smooth',
      })
    })
    return () => cancelAnimationFrame(raf)
  }, [activeKey, scrollActiveIntoView])

  return (
    <PageTabBar
      ref={barRef}
      role={resolvedRole === 'tablist' ? 'tablist' : undefined}
      aria-label={ariaLabel}
      data-category-bar="true"
      className={className}
    >
      {items.map((item) => {
        const Icon = item.icon
        const itemClass = pageTabItemClass(item.active)
        const content = (
          <>
            {Icon ? <Icon className="h-4 w-4" /> : null}
            <span>{item.label}</span>
          </>
        )
        if (item.href) {
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={item.active ? 'page' : undefined}
              data-category-tab-active={item.active ? 'true' : undefined}
              className={itemClass}
            >
              {content}
            </Link>
          )
        }
        return (
          <Button
            variant="ghost"
            size="auto"
            key={item.key}
            type="button"
            role="tab"
            aria-selected={item.active}
            disabled={item.disabled}
            onClick={item.onClick}
            data-category-tab-active={item.active ? 'true' : undefined}
            padX="3"
            padY="2"
            className={pageTabItemButtonClass(item.active)}
          >
            {content}
          </Button>
        )
      })}
    </PageTabBar>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

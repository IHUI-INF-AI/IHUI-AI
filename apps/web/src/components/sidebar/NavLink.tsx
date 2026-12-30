// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Tooltip } from '@/components/feedback'
import { useOptimisticNavStore } from '@/stores/navigation'
import { isPlainNavClick } from './nav-click'
import { useFullPrefetch } from './use-nav-prefetch'
import { SidebarMenuItem } from './SidebarMenuItem'
import type { NavItem, RegisterRef } from './types'

interface NavLinkProps {
  item: NavItem
  collapsed: boolean
  active: boolean
  label: string
  onCloseMobile: () => void
  registerRef: RegisterRef
  /** 点击导航时立即更新 active 状态不等导航完成 */
  onBeforeNav?: (href: string) => void
}

const NavLink = React.memo(function NavLink({
  item,
  collapsed,
  active,
  label,
  onCloseMobile,
  registerRef,
  onBeforeNav,
}: NavLinkProps) {
  const Icon = item.icon
  // 乐观高亮(2026-09-13):订阅 store,但**只返回布尔值**。
  // 语义:导航进行中(store.href 非 null)完全以目标 href 为准 —— 命中的项高亮,
  // 未命中的项一律不高亮(从而让旧的激活项立刻熄灭);不在导航中则回落到真实 active。
  // 这样一次点击只会有"旧激活项"和"新目标项"两个叶子的选择器结果翻转,
  // 其余 95 个 NavLink 选择器输出不变 → zustand 不通知 → 零重渲染。
  // 绝不可写成 `useOptimisticNavStore((s) => s.href)`:那会让全部订阅者每次都变化。
  const isActive = useOptimisticNavStore((s) => (s.href === null ? active : s.href === item.href))
  // 选中态反色锁定、默认灰/hover 提亮、图标 20px、几何与快捷入口完全同源：
  // 全部由 SidebarMenuItem + nav-styles 输出，本组件不再拼第二套 class。
  const refCb = React.useCallback(
    (el: HTMLElement | null) => registerRef(item.href, el),
    [registerRef, item.href],
  )
  // 预取口径统一走 useFullPrefetch（单一实现）：首屏不自动预取，悬停/聚焦显式 full 预取。
  const prefetch = useFullPrefetch()
  const prefetchTarget = React.useCallback(() => prefetch(item.href), [prefetch, item.href])

  const handleClick = React.useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      // 修饰键/中键由浏览器开新标签，当前页不会导航，不能提前点高亮/起进度条/关抽屉
      if (!isPlainNavClick(e)) return
      onBeforeNav?.(item.href)
      onCloseMobile()
    },
    [onBeforeNav, item.href, onCloseMobile],
  )

  if (collapsed) {
    return (
      <Tooltip key={item.href} content={label} side="right">
        <SidebarMenuItem
          href={item.href}
          collapsed
          active={isActive}
          linkRef={refCb}
          prefetch={false}
          onClick={handleClick}
          onPointerEnter={prefetchTarget}
          onFocus={prefetchTarget}
          aria-label={label}
          aria-current={isActive ? 'page' : undefined}
          data-testid={`nav-${item.labelKey}`}
        >
          <Icon className="shrink-0" />
        </SidebarMenuItem>
      </Tooltip>
    )
  }

  // 2026-12-20 首屏减负:关闭 Link 的「视口可见即自动预取」,只保留悬停/聚焦时显式 full 预取。
  // 展开态同样渲染为真实 <a>(SidebarMenuItem 内部 Button asChild + Link),语义/键盘/预取不变。
  return (
    <SidebarMenuItem
      key={item.href}
      href={item.href}
      active={isActive}
      linkRef={refCb}
      prefetch={false}
      onClick={handleClick}
      onPointerEnter={prefetchTarget}
      onFocus={prefetchTarget}
      aria-current={isActive ? 'page' : undefined}
      data-testid={`nav-${item.labelKey}`}
    >
      <Icon className="h-5 w-5 shrink-0" />
      {/* truncate:长标签在 160px 默认宽(英文/动态域名)下出省略号,不再整段溢出压到邻居 */}
      <span className="min-w-0 truncate text-left">{label}</span>
    </SidebarMenuItem>
  )
})

export { NavLink }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

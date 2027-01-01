// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { cn } from '../lib/utils'

/**
 * 页面顶部分类栏的视觉单一真相源（2026-12-20 李总定规）。
 * 全站工作区顶部分类栏统一为：整行向内缩进的浅灰圆角背景条 + 选中项白底小圆角，
 * 禁止底部分割线、禁止文字下划线，也禁止另起一套圆角/内距/阴影参数。
 */
export const PAGE_TAB_BAR_CLASS =
  'flex w-full items-center gap-1 overflow-x-auto rounded-xl bg-muted p-1.5'

const PAGE_TAB_ITEM_BASE_LAYOUT_CLASS =
  'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-body transition-colors focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus disabled:pointer-events-none disabled:opacity-50'

/** Link 等原生元素用的完整形状（含 py-2）；<Button> 走 pageTabItemButtonClass + padX/padY，避免在 className 里带内边距。 */
export const PAGE_TAB_ITEM_LAYOUT_CLASS = `${PAGE_TAB_ITEM_BASE_LAYOUT_CLASS} py-2`

// 悬停态显式钉住:分类项既可渲染成 <Link> 也可渲染成 <Button variant="ghost">,
// ghost 自带 hover:bg-accent,若不给激活/未激活态补 hover 底色声明,
// 选中白底会在悬停时被 accent 盖掉、未激活项会平白多出一块 hover 底。
export const PAGE_TAB_ITEM_ACTIVE_CLASS = 'bg-card font-medium text-foreground hover:bg-card'
export const PAGE_TAB_ITEM_IDLE_CLASS =
  'font-normal text-muted-foreground hover:bg-transparent hover:text-foreground'

export function pageTabItemClass(active: boolean): string {
  return cn(
    PAGE_TAB_ITEM_LAYOUT_CLASS,
    'px-3',
    active ? PAGE_TAB_ITEM_ACTIVE_CLASS : PAGE_TAB_ITEM_IDLE_CLASS,
  )
}

/** <Button> 渲染的分类项：形状/状态与 Link 分支同源，水平/垂直内边距由 Button 基座 padX="3" padY="2" 提供。 */
export function pageTabItemButtonClass(active: boolean): string {
  return cn(
    PAGE_TAB_ITEM_BASE_LAYOUT_CLASS,
    active ? PAGE_TAB_ITEM_ACTIVE_CLASS : PAGE_TAB_ITEM_IDLE_CLASS,
  )
}

export type PageTabBarProps = React.HTMLAttributes<HTMLDivElement>

export const PageTabBar = React.forwardRef<HTMLDivElement, PageTabBarProps>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn(PAGE_TAB_BAR_CLASS, className)} {...props} />
  ),
)
PageTabBar.displayName = 'PageTabBar'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

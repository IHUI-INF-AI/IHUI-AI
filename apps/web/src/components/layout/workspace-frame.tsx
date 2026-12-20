// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { cn } from '@/lib/utils'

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
  ...props
}: React.ComponentPropsWithoutRef<'div'>) {
  return (
    <div
      data-workspace-scroll-area=""
      className={cn(WORKSPACE_SCROLL_AREA_CLASS, className)}
      {...props}
    >
      {children}
    </div>
  )
}

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { FLOATING_PROMPT_SURFACE_CLASS } from '@/components/common/prompt-surface'

/**
 * 全站统一悬浮提示条(2026-12-21 收口)。
 *
 * 与 ConnectivityBanner、RN FloatBox、小程序 NetworkBanner 同一张脸:
 * - 覆盖层固定在顶部、居中于顶栏已开标签右侧的空白区(距视口顶 6px),
 *   不占文档流,出现/消失不推挤页面;横向左边界取 max(GlobalTopBar 实测的
 *   `--topbar-tags-right`,工作区左界 `--work-area-left`),既避让侧栏/AI 面板,
 *   也不遮住可点击的顶栏标签(窄视口下不再压到「首页」);
 * - 不透明 `bg-card` 实底 + 12px 圆角(`rounded-xl`) + `line-container` 细描边 + `elevation-lg` 投影;
 * - 语义差异只落在图标颜色,文字统一 `text-foreground`。
 *
 * 同类提示(连通性、草稿预览等)一律复用本组件,禁止再手写第二套通栏/胶囊样式。
 */
export const FLOATING_BANNER_ANCHOR_STYLE: React.CSSProperties = {
  left: 'max(var(--topbar-tags-right, 0px), var(--work-area-left, var(--sidebar-width, 160px)))',
}

const FLOATING_BANNER_SURFACE_CLASS = `animate-error-slide-down flex max-w-full items-center gap-2 px-4 py-2.5 text-body text-foreground ${FLOATING_PROMPT_SURFACE_CLASS}`

export interface FloatingBannerProps extends React.HTMLAttributes<HTMLDivElement> {
  /**
   * 定位参照:
   * - viewport(默认):整窗视口口径,用于挂在卡片外的全局提示(如 GlobalShell/ConnectivityBanner),
   *   left 吃 `--topbar-tags-right` / `--work-area-left` 视口像素;
   * - workspace:挂在工作区卡片 `[data-workspace-card]` 内时使用——卡片是封闭画框(isolate+translateZ),
   *   卡内 fixed 以卡片为包含块,再写视口 left 会整体右移一个卡片原点、被 overflow-hidden 裁掉(草稿预览条
   *   曾因此漂出卡片不可见)。改 `left:0 + right:0` 在卡片内居中(2026-12-28 实测修复)。
   */
  anchor?: 'viewport' | 'workspace'
}

export function FloatingBanner({
  className,
  anchor = 'viewport',
  children,
  ...props
}: FloatingBannerProps) {
  return (
    <div
      className={cn(
        'pointer-events-none fixed right-0 top-1.5 flex justify-center px-4',
        anchor === 'workspace' ? 'left-0 z-sticky' : 'z-notification',
      )}
      style={anchor === 'workspace' ? undefined : FLOATING_BANNER_ANCHOR_STYLE}
    >
      {/* stroke-exempt: 覆盖式悬浮提示卡（浮层，非流内区域容器） */}
      <div className={cn(FLOATING_BANNER_SURFACE_CLASS, className)} {...props}>
        {children}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

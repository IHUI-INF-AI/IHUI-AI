// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import * as React from 'react'
import { formatUnreadBadgeText } from '@ihui/shared/ui/unread-badge-spec'
import { cn } from '../lib/utils'

export interface UnreadCountBadgeProps extends Omit<
  React.HTMLAttributes<HTMLSpanElement>,
  'children'
> {
  /** 真实未读数（服务端 unread-count.notification）；0 或非法值不渲染。 */
  count: number
  /** 透传给根节点，便于 e2e/单测定位（头像角标用 sidebar-avatar-unread-badge）。 */
  'data-testid'?: string
}

/**
 * 未读数字角标（2026-12-22 统一组件）。
 *
 * 头像右上角与头像菜单「站内消息」trailing 共用这一枚组件，文案走
 * `@ihui/shared/ui/unread-badge-spec`（1–999 原样、>999 显示 999+）。
 * 与 Windows 任务栏 overlay 角标共用同一份视觉规格 `UNREAD_BADGE_STYLE`
 * （16px 基准高、6px 圆角、red-500 #ef4444、10px 600 白字、外圈 1.5/16 描边 =
 * 头像处的 `ring-2 ring-background`）；任务栏是 Windows 原生位图（ITaskbarList3
 * overlay icon），不能直接挂 DOM 组件，由 Rust `build_badge_rgba` 按同一份规格绘制：
 * 先铺外圈 #f5f5f5 描边再画红底，字用 Segoe UI Bold + 同色圆角描边补回 600 字重，
 * 多位数/999+ 在红底内等比缩字号。
 */
export function UnreadCountBadge({ count, className, ...rest }: UnreadCountBadgeProps) {
  const text = formatUnreadBadgeText(count)
  if (!text) return null
  return (
    <span
      {...rest}
      aria-hidden="true"
      className={cn(
        'inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-red-500 px-1 text-badge font-semibold leading-none tabular-nums text-white',
        className,
      )}
    >
      {text}
    </span>
  )
}

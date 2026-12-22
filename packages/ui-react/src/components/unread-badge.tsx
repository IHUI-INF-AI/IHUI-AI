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
 * 与 Windows 任务栏 overlay 角标保持同一套数字口径与红色色值（Tailwind red-500 = #ef4444，
 * Rust 侧 `build_badge_rgba` 同值）；任务栏因是方形原生位图不能复用 DOM，但圆角方块几何
 * （16px 高、6px 圆角、无描边）、10px Segoe UI Semibold 白字与封顶同源，多位数在方图内
 * 等比缩字号，不再缩成带黑边的小圆点。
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

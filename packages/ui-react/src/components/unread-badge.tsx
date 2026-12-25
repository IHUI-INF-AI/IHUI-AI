// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import * as React from 'react'
import {
  UNREAD_BADGE_STYLE,
  formatUnreadBadgeText,
} from '@ihui/shared/ui/unread-badge-spec'
import { cn } from '../lib/utils'

export interface UnreadCountBadgeProps extends Omit<
  React.HTMLAttributes<HTMLSpanElement>,
  'children'
> {
  /** 真实未读数（服务端 unread-count.notification）；0 或非法值不渲染。 */
  count: number
  /**
   * 头像右上角形态：叠加外圈浅色描边（描边宽度/颜色取 `UNREAD_BADGE_STYLE`，
   * 颜色优先跟 CSS 变量 `--color-background` 自适应明暗主题）。
   */
  withRing?: boolean
  /** 透传给根节点，便于 e2e/单测定位（头像角标用 sidebar-avatar-unread-badge）。 */
  'data-testid'?: string
}

/**
 * 未读数字角标（2026-12-22 统一组件；2026-12-25 全面消费 `UNREAD_BADGE_STYLE`）。
 *
 * 头像右上角与头像菜单「站内消息」trailing 共用这一枚组件，文案走
 * `@ihui/shared/ui/unread-badge-spec`（1–999 原样、>999 显示 999+）。
 * 尺寸/圆角/色值/字号/字重/描边一律取自 `UNREAD_BADGE_STYLE`，组件内不另写视觉字面值。
 * Windows 任务栏 overlay 是系统原生位图（ITaskbarList3），不能挂 DOM 组件，
 * 由 Rust `build_badge_rgba` 按同一份规格（20px 总视觉等比收进 16px 槽位）绘制。
 */
export function UnreadCountBadge({
  count,
  className,
  style,
  withRing = false,
  ...rest
}: UnreadCountBadgeProps) {
  const text = formatUnreadBadgeText(count)
  if (!text) return null
  const s = UNREAD_BADGE_STYLE
  const badgeStyle: React.CSSProperties = {
    height: `${s.height}px`,
    minWidth: `${s.minWidth}px`,
    paddingLeft: `${s.paddingX}px`,
    paddingRight: `${s.paddingX}px`,
    borderRadius: `${s.radius}px`,
    backgroundColor: s.red,
    color: s.text,
    fontSize: `${s.fontSize}px`,
    lineHeight: s.lineHeight,
    fontWeight: s.fontWeight,
    ...(withRing
      ? {
          boxShadow: `0 0 0 ${s.ringWidth}px var(--color-background, ${s.ring})`,
        }
      : null),
    ...style,
  }
  return (
    <span
      {...rest}
      aria-hidden="true"
      className={cn('inline-flex items-center justify-center tabular-nums', className)}
      style={badgeStyle}
    >
      {text}
    </span>
  )
}

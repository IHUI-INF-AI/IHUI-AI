import * as React from 'react'
import { cn } from '../lib/utils'

/** 紧凑状态胶囊的语义色调（与 CountBadge 同一套语义色）。 */
export type StatusPillTone = 'muted' | 'primary' | 'success' | 'warning' | 'danger' | 'info'

const TONE_CLASS: Record<StatusPillTone, string> = {
  muted: 'bg-muted text-muted-foreground',
  primary: 'bg-primary/10 text-primary',
  success: 'bg-success/15 text-success',
  warning: 'bg-warning/15 text-warning-text',
  danger: 'bg-destructive/15 text-destructive',
  info: 'bg-info/10 text-info-text',
}

/**
 * 紧凑状态胶囊全站唯一组件（2026-12-29 收口）。
 *
 * 此前大量业务文件各自手写 `rounded-md px-2 py-0.5 text-label font-medium` 的
 * `<span>` 或覆盖 `Badge` 的类串，几何、字重、换行口径各写一份。本组件收口为唯一
 * 基座：调用方只传业务色调（`toneClassName` 或 `className` 里的状态色），不再抄几何。
 * `tone` 优先用语义色；应用专属色板或历史页面已有状态色表走 `toneClassName`/`className` 覆盖。
 */
export interface StatusPillProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: StatusPillTone
  /** 覆盖色调类（传入后不再叠加 tone 默认色）。 */
  toneClassName?: string
}

export function StatusPill({
  tone = 'muted',
  toneClassName,
  className,
  children,
  ...rest
}: StatusPillProps) {
  return (
    <span
      {...rest}
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-label font-medium',
        toneClassName ?? TONE_CLASS[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

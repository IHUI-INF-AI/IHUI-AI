// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import * as React from 'react'
import { cn } from '../lib/utils'

/** 计数/短状态徽章的公共色调档。 */
export type CountBadgeTone = 'muted' | 'primary' | 'success' | 'warning' | 'danger'

const TONE_CLASS: Record<CountBadgeTone, string> = {
  muted: 'bg-muted text-muted-foreground',
  primary: 'bg-muted-soft text-primary',
  success: 'bg-success-tint text-success',
  warning: 'bg-warning-tint text-warning-text',
  danger: 'bg-destructive-soft text-destructive',
}

/**
 * 数字计数徽章（2026-12-29 收口为 ui-react 唯一组件）。
 *
 * 在 CategoryBar 原 §4 确定性居中模板（inline-flex + h-4 + min-w-4 + leading-none +
 * tabular-nums）基础上抽出：任意位数不偏移、等宽数字不抖。所有页面的数字计数胶囊与
 * 短状态胶囊一律复用它，不得再在业务文件里手写同款 span。
 * - `count` 直接渲染数字；需要封顶/加前缀或几枚字的状态文案时传 `children`；
 * - 色调优先用 `tone`；应用专属 token（如总管 soft 色）用 `toneClassName` 覆盖色调类。
 */
export interface CountBadgeProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** 数字计数；不传时渲染 children。 */
  count?: number
  tone?: CountBadgeTone
  /** 覆盖色调类（传入后不再叠加 tone 默认色）。 */
  toneClassName?: string
  children?: React.ReactNode
}

export function CountBadge({
  count,
  tone = 'muted',
  toneClassName,
  className,
  children,
  ...rest
}: CountBadgeProps) {
  return (
    <span
      {...rest}
      className={cn(
        'inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-md px-1 text-size-badge font-semibold leading-none tabular-nums',
        toneClassName ?? TONE_CLASS[tone],
        className,
      )}
    >
      {children ?? count}
    </span>
  )
}

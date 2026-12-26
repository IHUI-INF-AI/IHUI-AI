// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { clampPercent } from '@ihui/shared/utils/clamp-percent'
import { cn } from '../lib/utils'

export type ProgressBarSize = 'xs' | 'sm' | 'md' | 'lg'
export type ProgressBarVariant = 'default' | 'success' | 'warning' | 'danger'
export type ProgressBarRounded = 'xs' | 'md'

export interface ProgressBarProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  value: number
  max?: number
  showLabel?: boolean
  label?: React.ReactNode
  size?: ProgressBarSize
  variant?: ProgressBarVariant
  rounded?: ProgressBarRounded
  /** 默认按百分比自动切换警告/成功色；传 false 时固定用 variant，颜色可由 barClassName 指定 */
  autoVariant?: boolean
  /** 填充条附加类名（如按用量自定义填充色） */
  barClassName?: string
}

const SIZE_CLASS: Record<ProgressBarSize, string> = {
  xs: 'h-1.5',
  sm: 'h-1',
  md: 'h-2',
  lg: 'h-3',
}

const VARIANT_CLASS: Record<ProgressBarVariant, string> = {
  default: 'bg-primary',
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-red-500',
}

const ROUNDED_CLASS: Record<ProgressBarRounded, string> = {
  xs: 'rounded-xs',
  md: 'rounded-md',
}

/**
 * 进度条唯一实现（Web / 浏览器扩展共用）。
 * 几何、圆角、语义色与百分比钳制集中在这里，业务侧只传值/档位，不再手写轨道与填充条。
 */
export function ProgressBar({
  value,
  max = 100,
  showLabel = false,
  label,
  size = 'md',
  variant = 'default',
  rounded = 'md',
  autoVariant = true,
  barClassName,
  className,
  ...props
}: ProgressBarProps) {
  const percentage = max > 0 ? clampPercent((value / max) * 100) : 0
  const currentVariant = autoVariant
    ? percentage >= 100
      ? 'success'
      : percentage >= 70
        ? 'warning'
        : variant
    : variant
  const radius = ROUNDED_CLASS[rounded]

  return (
    <div className={cn('w-full', className)} {...props}>
      {(showLabel || label) && (
        <div className="mb-1 flex items-center justify-between text-label">
          <span className="text-muted-foreground">{label}</span>
          {showLabel && <span className="font-medium">{Math.round(percentage)}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percentage)}
        className={cn('w-full overflow-hidden bg-muted', radius, SIZE_CLASS[size])}
      >
        <div
          className={cn(
            'h-full transition-all duration-300',
            radius,
            VARIANT_CLASS[currentVariant],
            barClassName,
          )}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}

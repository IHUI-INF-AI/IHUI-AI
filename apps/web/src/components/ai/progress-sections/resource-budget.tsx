// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Sparkles, Loader2 } from 'lucide-react'
import { TOOLTIP_HOVER_MOTION_CLASS, TOOLTIP_SURFACE_CLASS } from '@ihui/ui-react/tooltip'
import { cn } from '@/lib/utils'
import { createNumberFormatter } from '@/lib/format'

export type ResourceBudgetVariant = 'inline' | 'block'

// 大数字格式化(12345 → "12,345"),模块级单例避免每次 render 重建
const numberFormatter = createNumberFormatter('en-US')

interface ResourceBudgetProps {
  used: number
  total: number
  label: string
  variant?: ResourceBudgetVariant
  active?: boolean
  className?: string
  'data-testid'?: string
}

export const ResourceBudget = React.memo(function ResourceBudget({
  used,
  total,
  label,
  variant = 'inline',
  active = false,
  className,
  'data-testid': testId,
}: ResourceBudgetProps) {
  const safeTotal = Math.max(0, total)
  const safeUsed = Math.max(0, Math.min(used, safeTotal))
  const pct = safeTotal > 0 ? Math.round((safeUsed / safeTotal) * 100) : 0
  const Icon = active ? Loader2 : Sparkles

  if (variant === 'block') {
    const fillCls =
      pct >= 90 ? 'bg-destructive/60' : pct >= 70 ? 'bg-amber-500/60' : 'bg-primary/60'
    return (
      <div
        className={cn('space-y-1', className)}
        data-testid={testId ?? 'resource-budget-block'}
        aria-label={`Current usage: ${safeUsed} / ${safeTotal} ${label}`}
      >
        <div className="flex items-center justify-between gap-1.5 text-size-badge text-muted-foreground/70">
          <span className="inline-flex items-center gap-0.5">
            <Icon
              className={cn(
                'h-2.5 w-2.5',
                pct >= 70 ? 'text-amber-500' : 'text-primary',
                active && 'animate-spin',
              )}
              aria-hidden
            />
            <span>
              Current usage: <span className="font-medium text-foreground/80">{safeUsed}</span>
              {' / '}
              {safeTotal} {label}
            </span>
          </span>
          <span className="shrink-0 tabular-nums">{pct}%</span>
        </div>
        {/* Phase 22: hover tooltip 显示 used / total (pct%),group/budget 触发 */}
        <div className="group/budget relative">
          <div className="h-1 overflow-hidden rounded-xs bg-muted/40" aria-hidden>
            <div
              className={cn('h-full transition-all duration-300', fillCls)}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div
            className={cn(
              // 外观复用全站 Tooltip 统一表面(描边/底色/圆角/内边距/字号/投影同一串类),
              // 动效复用全站 Tooltip 统一档:200ms 淡入 + 上移 4px + 95%→100% 微缩放;
              // 仅这里是自绘 hover 定位,不是第二套外观。
              'pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 translate-y-1 scale-95 opacity-0 group-hover/budget:translate-y-0 group-hover/budget:scale-100 group-hover/budget:opacity-100',
              TOOLTIP_HOVER_MOTION_CLASS,
              TOOLTIP_SURFACE_CLASS,
            )}
            role="tooltip"
            aria-hidden
            data-testid="resource-budget-tooltip"
          >
            {numberFormatter.format(safeUsed)} / {numberFormatter.format(safeTotal)} ({pct}%)
          </div>
        </div>
      </div>
    )
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-size-badge text-muted-foreground/60',
        className,
      )}
      data-testid={testId ?? 'resource-budget-inline'}
      aria-label={`Current usage: ${safeUsed} / ${safeTotal} ${label}`}
    >
      <Icon
        className={cn(
          'h-2.5 w-2.5',
          pct >= 70 ? 'text-amber-500' : 'text-primary',
          active && 'animate-spin',
        )}
        aria-hidden
      />
      <span className="tabular-nums">
        Current usage: {safeUsed} / {safeTotal} {label}
      </span>
    </span>
  )
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

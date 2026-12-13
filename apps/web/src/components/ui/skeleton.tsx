// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { cn } from '@/lib/utils'

/**
 * Shadcn 标准 Skeleton 组件(首屏加载占位)。
 *
 * 用法:
 * - `<Skeleton className="h-8 w-full" />` 行级占位
 * - `<Skeleton variant="table-row" rows={5} />` 表格行占位
 * - `<Skeleton variant="card" />` 卡片占位
 */
type SkeletonVariant = 'default' | 'text' | 'avatar' | 'card' | 'table-row' | 'list' | 'stat'

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: SkeletonVariant
  rows?: number
  /** 兼容旧公共出口：与 rows 同义，批量占位时二选一。 */
  count?: number
}

function PulseLine({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-muted', className)} />
}

export function Skeleton({ variant = 'default', rows = 1, count, className, ...props }: SkeletonProps) {
  const total = Math.max(1, count ?? rows)
  const card = (
    <div className="space-y-3 rounded-xl border p-3 shadow-elevation-md">
      <PulseLine className="h-4 w-1/3" />
      <div className="space-y-2">
        <PulseLine className="h-4 w-full" />
        <PulseLine className="h-4 w-2/3" />
      </div>
      <div className="mt-2 flex gap-2">
        <PulseLine className="h-8 w-20" />
        <PulseLine className="h-8 w-20" />
      </div>
    </div>
  )

  if (variant === 'table-row') {
    return (
      <div className={cn('space-y-2', className)} {...props}>
        {Array.from({ length: total }, (_, i) => (
          <PulseLine key={`sk-r-${i}`} className="h-10 w-full" />
        ))}
      </div>
    )
  }

  if (variant === 'list') {
    return (
      <div className={cn('space-y-3', className)} {...props}>
        {Array.from({ length: total }, (_, i) => (
          <div key={`sk-l-${i}`} className="flex items-center gap-3">
            <PulseLine className="h-10 w-10 shrink-0" />
            <div className="flex-1 min-w-0 space-y-2">
              <PulseLine className="h-4 w-1/3" />
              <PulseLine className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (variant === 'card') {
    return (
      <div className={cn(total > 1 ? 'space-y-3' : undefined, className)} {...props}>
        {Array.from({ length: total }, (_, i) => (
          <React.Fragment key={`sk-c-${i}`}>{card}</React.Fragment>
        ))}
      </div>
    )
  }

  if (variant === 'stat') {
    return (
      <div className={cn('rounded-lg border bg-card p-3', className)} {...props}>
        <div className="flex items-center justify-between">
          <PulseLine className="h-3 w-20" />
          <PulseLine className="h-8 w-8" />
        </div>
        <PulseLine className="mt-3 h-7 w-28" />
      </div>
    )
  }

  if (variant === 'avatar') {
    if (total === 1) return <PulseLine className={cn('h-10 w-10 rounded-md', className)} {...props} />
    return (
      <div className={cn('flex gap-2', className)} {...props}>
        {Array.from({ length: total }, (_, i) => (
          <PulseLine key={`sk-a-${i}`} className="h-10 w-10 shrink-0" />
        ))}
      </div>
    )
  }

  if (variant === 'text' || total > 1) {
    return (
      <div className={cn('space-y-2', className)} {...props}>
        {Array.from({ length: total }, (_, i) => (
          <PulseLine key={`sk-t-${i}`} className="h-4 w-full" />
        ))}
      </div>
    )
  }

  return <PulseLine className={cn('h-4 w-full', className)} {...props} />
}

export { Skeleton as default }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

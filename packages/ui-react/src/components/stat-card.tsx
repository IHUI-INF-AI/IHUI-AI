// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { cn } from '../lib/utils'
import { Card, CardContent } from './card'

/**
 * StatCard / StatGrid（2026-08-12 立）
 *
 * 用途：dashboard 数字展示卡片（label + value，部分带 icon / trend）。
 * 根因：原本只用 <Card><CardContent className="p-3">{...}</CardContent></Card> 写 stat card，
 *       但 CardContent 默认值是 pt-0 + pb-p-6/4（响应式不对称），
 *       自定义 p-3 被 覆盖、pt-0 没被覆盖，结果宽屏下 label 贴顶 + value 底 24px 空白。
 * 修复：在 CardContent 默认值去掉 pt-0 改为全对称 p-3/p-3，pb 同时用 CardHeader 的 pb-0 对冲 Header+Content 间距。
 *       本组件作为最佳实践封装，避免后续再踩坑。
 *
 * 用法：
 * <StatGrid cols={4}>
 *   <StatCard label="总任务" value={total} />
 *   <StatCard label="成功次数" value={success} variant="success" />
 *   <StatCard label="失败次数" value={failed} variant="danger" />
 *   <StatCard label="成功率" value={`${rate}%`} />
 * </StatGrid>
 */
export interface StatCardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 标签/标题,文字 text-xs text-muted-foreground */
  label: React.ReactNode
  /** 主数字/值,文字 text-2xl font-semibold tabular-nums */
  value: React.ReactNode
  /** 可选辅助文字(跟在 value 后面或下面,如百分号、单位) */
  hint?: React.ReactNode
  /** 颜色变体:default 文字色 | success 绿色 | danger 红色 | warning 橙色 */
  variant?: 'default' | 'success' | 'danger' | 'warning'
  /** icon:声明时显示在 label 前 */
  icon?: React.ReactNode
  /**
   * 外观:default 为标准数字卡;media 为左侧彩色图标块 + 右侧数字卡
   * (原 apps/web/src/components/common/stat-card.tsx 的视觉,统一收敛至此)。
   */
  appearance?: 'default' | 'media' | 'metric'
  /** appearance=media 时图标容器附加类(尺寸之外的圆角/底色/渐变由调用方给) */
  iconClassName?: string
  /** appearance=metric 时的涨跌百分比（数值；>=0 走涨侧） */
  trend?: number
  /** appearance=metric 时涨跌说明文字 */
  trendLabel?: string
  /** appearance=metric 时显示加载占位 */
  loading?: boolean
  /** appearance=metric 时自定义标题节点（保留调用方截断/提示组件） */
  titleSlot?: React.ReactNode
}

const VALUE_VARIANT: Record<NonNullable<StatCardProps['variant']>, string> = {
  default: 'text-foreground',
  success: 'text-emerald-600 dark:text-emerald-400',
  danger: 'text-rose-600 dark:text-rose-400',
  warning: 'text-amber-600 dark:text-amber-400',
}

export function StatCard({
  label,
  value,
  hint,
  variant = 'default',
  icon,
  appearance = 'default',
  iconClassName,
  trend,
  trendLabel,
  loading = false,
  titleSlot,
  className,
  ...rest
}: StatCardProps) {
  if (appearance === 'metric') {
    const rising = (trend ?? 0) >= 0
    return (
      <div
        className={cn(
          'rounded-lg border border-line-container bg-card p-3 text-card-foreground shadow-elevation-md',
          className,
        )}
      >
        <div className="flex items-center justify-between gap-2">
          {titleSlot ?? (
            <div className="min-w-0 flex-1 whitespace-nowrap text-body text-muted-foreground">
              {label}
            </div>
          )}
          {icon && (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              {icon}
            </div>
          )}
        </div>
        <div data-stat-value="" className="mt-2 text-display font-bold tabular-nums tracking-tight">
          {loading ? (
            <span className="inline-block h-7 w-20 animate-pulse rounded bg-muted" />
          ) : (
            value
          )}
        </div>
        {trend !== undefined && !loading && (
          <div className="mt-1 flex flex-nowrap items-center gap-1 text-label">
            <span
              data-stat-trend={rising ? 'rise' : 'fall'}
              className={cn(
                'inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap font-medium',
                rising ? 'text-danger-text' : 'text-success-text',
              )}
            >
              {rising ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              {Math.abs(trend).toFixed(1)}%
            </span>
            {trendLabel && (
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{trendLabel}</span>
            )}
          </div>
        )}
      </div>
    )
  }
  if (appearance === 'media') {
    return (
      <Card className={className} {...rest}>
        <CardContent className="flex items-center gap-4 p-3 min-[640px]:p-3">
          <div
            className={cn(
              'flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-white',
              iconClassName,
            )}
          >
            {icon}
          </div>
          <div className="min-w-0">
            <div className="whitespace-nowrap text-body text-muted-foreground">{label}</div>
            <div className="mt-1 text-display font-semibold tabular-nums tracking-tight">{value}</div>
          </div>
        </CardContent>
      </Card>
    )
  }
  return (
    <Card className={className} {...rest}>
      <CardContent className="flex flex-col gap-1 p-3 min-[640px]:p-3">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {icon}
          <span>{label}</span>
        </div>
        <div className="flex items-baseline gap-1">
          <span
            className={`text-2xl font-semibold tabular-nums tracking-tight ${VALUE_VARIANT[variant]}`}
          >
            {value}
          </span>
          {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
        </div>
      </CardContent>
    </Card>
  )
}

export interface StatGridProps extends React.HTMLAttributes<HTMLDivElement> {
  cols?: 2 | 3 | 4
}

const STAT_GRID_COLS: Record<NonNullable<StatGridProps['cols']>, string> = {
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-4',
}

export function StatGrid({ cols = 4, className, children, ...rest }: StatGridProps) {
  return (
    <div className={`grid gap-3 ${STAT_GRID_COLS[cols]} ${className ?? ''}`} {...rest}>
      {children}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

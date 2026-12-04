// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 统计卡片（从 history/page.tsx 抽出，重构于 2026-08-12）
 *
 * 4 个统计卡片：总数 / 成功 / 失败 / 成功率。
 * 重写动机：原本使用 <CardContent className="p-3"> 试图压制 padding，但 ui-react CardContent
 *          默认值为 pt-0 +（响应式不对称），自定义 p-3 被 min- 覆盖、pt-0 没被覆盖，
 *          导致宽屏下 label 贴顶 + value 底 24px 空白（用户反馈"空间浪费"）。
 *          修复后 CardContent 默认对称 p-3/p-3，由 ui-react 卡根。
 *          本组件同步迁移到 StatCard，避免再踩坑。
 *
 * AGENTS.md §4:rounded-md(禁 rounded-full)/ 无分割线 / 无渐变遮罩
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { StatCard, StatGrid } from '@ihui/ui-react'

import { failureKindLabel } from './history-helpers'

export interface FailureKindRow {
  readonly kind: string
  readonly count: number
  readonly retryable: number
  readonly avgMs: number
}

export interface StatsCardsProps {
  readonly stats: {
    readonly tasks?: {
      readonly total?: number
      readonly success?: number
      readonly failed?: number
      readonly partial?: number
      readonly draft?: number
    }
  }
  /** 失败原因分布(2026-12-03):后端按 classify_failure_reason 归好的类,前端只做展示。 */
  readonly failureKinds?: readonly FailureKindRow[]
}

export function StatsCards({ stats, failureKinds }: StatsCardsProps) {
  const t = useTranslations('publish')
  const total = stats.tasks?.total ?? 0
  const draft = stats.tasks?.draft ?? 0
  const success = stats.tasks?.success ?? 0
  const failed = stats.tasks?.failed ?? 0
  // 草稿还没进调度,不该把成功率分母拉低;总任务卡仍如实显示全部记录。
  const executed = Math.max(0, total - draft)
  const rate = executed && success ? `${((success / executed) * 100).toFixed(1)}%` : '-'

  const kinds = failureKinds ?? []
  const kindTotal = kinds.reduce((sum, row) => sum + row.count, 0)
  const retryableTotal = kinds.reduce((sum, row) => sum + row.retryable, 0)

  return (
    <div className="space-y-3">
      <StatGrid cols={4}>
        <StatCard label={t('stats.totalTasks')} value={total} />
        <StatCard label={t('stats.totalSuccess')} value={success} variant="success" />
        <StatCard label={t('stats.totalFailed')} value={failed} variant="danger" />
        <StatCard label={t('stats.successRate')} value={rate} />
      </StatGrid>
      {kindTotal > 0 ? (
        <div className="rounded-md border p-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-body font-medium">失败原因分布</span>
            <span className="font-[weight:inherit] text-label text-muted-foreground tabular-nums">
              共 {kindTotal} 次失败 · 其中 {retryableTotal} 次属于环境类、可自动重试
            </span>
          </div>
          <ul className="mt-2 space-y-1.5">
            {kinds.map((row) => {
              const pct = kindTotal > 0 ? (row.count / kindTotal) * 100 : 0
              return (
                <li
                  key={row.kind}
                  className="font-[weight:inherit] flex items-center gap-2 text-label"
                >
                  <span className="w-28 shrink-0 truncate">{failureKindLabel(row.kind)}</span>
                  <span className="relative h-1.5 min-w-10 flex-1 overflow-hidden rounded-md bg-muted">
                    <span
                      className="absolute inset-y-0 left-0 rounded-md bg-destructive"
                      style={{ width: `${Math.max(pct, 2)}%` }}
                    />
                  </span>
                  <span className="w-8 shrink-0 text-right tabular-nums">{row.count}</span>
                  <span className="w-10 shrink-0 text-right tabular-nums text-muted-foreground">
                    {pct.toFixed(0)}%
                  </span>
                  <span className="w-14 shrink-0 text-right tabular-nums text-muted-foreground">
                    {row.avgMs > 0 ? `${Math.round(row.avgMs / 1000)}s` : '-'}
                  </span>
                  <span className="w-12 shrink-0 text-right">
                    {row.retryable > 0 ? (
                      <span className="rounded-md bg-muted px-1 py-0.5 text-size-badge text-muted-foreground">
                        可重试
                      </span>
                    ) : null}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

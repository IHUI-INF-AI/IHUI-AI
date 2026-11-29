// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { BarChart3, Loader2 } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import type { RuleGlobalStats } from './types'
import { Button, CloseButton } from '@ihui/ui-react'
import { rnRadius } from '@ihui/design-tokens'
import { StatCard } from './RuleDetailCharts'

interface RuleGlobalStatsDialogProps {
  onClose: () => void
}

/** Top 规则横向柱状图(纯 SVG) */
function TopRulesChart({
  topRules,
}: {
  topRules: Array<{ id: string; name: string; matchCount: number }>
}) {
  const maxCount = Math.max(...topRules.map((r) => r.matchCount), 1)
  const barW = (count: number) => (count / maxCount) * 140
  return (
    <svg viewBox="0 0 200 80" className="h-20 w-full">
      {topRules.slice(0, 5).map((r, idx) => {
        const y = idx * 14 + 2
        const w = barW(r.matchCount)
        return (
          <g key={r.id}>
            <text x="0" y={y + 9} className="fill-muted-foreground text-size-badge">
              {r.name.slice(0, 8)}
            </text>
            <rect
              x="50"
              y={y}
              width={w}
              height="10"
              rx={rnRadius.xs}
              className="fill-foreground/20"
            />
            <text x={54 + w} y={y + 9} className="fill-muted-foreground text-size-badge">
              {r.matchCount}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function RuleGlobalStatsDialog({ onClose }: RuleGlobalStatsDialogProps) {
  const t = useTranslations('rules')
  const tCommon = useTranslations('common')
  const [stats, setStats] = React.useState<RuleGlobalStats | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    apiOrThrow<RuleGlobalStats>('/api/rules/stats')
      .then((res) => {
        if (!cancelled) {
          setStats(res)
          setLoading(false)
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError((e as Error).message)
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- 模态遮罩点击外部关闭;键盘用户通过关闭按钮(X)提供等价交互
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-white/40 p-3 dark:bg-black/40"
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div className="flex max-h-[80vh] w-full max-w-lg flex-col space-y-3 rounded-lg border border-border bg-card p-3 shadow-elevation-lg">
        <div className="flex items-center justify-between">
          <span className="text-body font-semibold">
            <BarChart3 className="mr-1 inline h-3.5 w-3.5" />
            {t('globalStats')}
          </span>
          <CloseButton aria-label={tCommon('close')} onClick={onClose} />
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {tCommon('loading')}
          </div>
        ) : error ? (
          <div className="font-[weight:inherit] rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-label text-destructive">
            {error}
          </div>
        ) : stats ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <StatCard label={t('statTotalRules')} value={String(stats.totalRules)} />
              <StatCard label={t('statActiveRules7d')} value={String(stats.activeRules7d)} />
            </div>

            <div className="space-y-1.5">
              <p className="text-size-badge text-muted-foreground">
                {t('topRulesTitle', { n: stats.topRules.length })}
              </p>
              <TopRulesChart topRules={stats.topRules} />
            </div>

            <div className="space-y-1">
              <p className="text-size-badge text-muted-foreground">{t('ruleList')}</p>
              <div className="thin-scroll max-h-48 space-y-1 overflow-y-auto">
                {stats.topRules.length === 0 ? (
                  <p className="py-2 text-center text-size-badge text-muted-foreground">
                    {t('noHitRecords')}
                  </p>
                ) : (
                  stats.topRules.map((r, idx) => (
                    <div
                      key={r.id}
                      className="flex items-center gap-2 rounded-md border border-border bg-background px-2 py-1"
                    >
                      <span className="w-4 text-right text-size-badge text-muted-foreground">
                        {idx + 1}
                      </span>
                      <span className="font-[weight:inherit] min-w-0 flex-1 truncate text-label">
                        {r.name}
                      </span>
                      <span className="shrink-0 rounded-md bg-blue-500/10 px-1 text-size-badge text-blue-600">
                        {t('timesCount', { n: r.matchCount })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : null}

        <div className="flex items-center justify-end">
          <Button variant="outline" size="sm" onClick={onClose}>
            {tCommon('close')}
          </Button>
        </div>
      </div>
    </div>
  )
}

export { RuleGlobalStatsDialog }
export type { RuleGlobalStatsDialogProps }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

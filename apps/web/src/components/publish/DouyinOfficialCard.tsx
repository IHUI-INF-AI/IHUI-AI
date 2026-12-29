// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 分析页的「抖音官方数据」卡片。
 *
 * 数据来自 CLI 官方接口的每日快照，不是我们自己的发布记录：
 * 标题里必须写明口径，否则用户会拿它和下面的自有统计对不上。
 * 未授权不画 0，直接给去作品库扫码的入口。
 */

import { ArrowUpRight } from '@/components/icons/lucide-safe'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { RefreshCw } from 'lucide-react'

import { Button, Loading, Card, CardContent } from '@ihui/ui-react'

interface DouyinSnapshot {
  snapshotDate: string
  capturedAt: string
  videoCount: number
  diggCount: number
  commentCount: number
  shareCount: number
  collectCount: number
}

export interface DouyinAnalytics {
  openId: string | null
  latest: DouyinSnapshot | null
  series: DouyinSnapshot[]
}

interface Props {
  data: DouyinAnalytics | null
  loading: boolean
  refreshing?: boolean
  onRefresh?: () => void
}

function formatCount(value: number, locale: string): string {
  if (value < 10000) return String(value)
  return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(
    value,
  )
}

export function DouyinOfficialCard({ data, loading, refreshing, onRefresh }: Props) {
  const locale = useLocale()
  const t = useTranslations('publish.analytics.douyin')

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loading iconOnly size="md" className="h-4 w-4 text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  if (!data?.latest) {
    return (
      <Card>
        <CardContent className="space-y-2 py-4">
          <div className="flex items-center justify-between">
            <h3 className="text-body font-medium">{t('title')}</h3>
            <Link
              href="/publish/workspace"
              className="inline-flex items-center gap-1 text-label text-primary hover:underline"
            >
              {t('openWorkspace')}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <p className="text-label text-muted-foreground">{t('needAuthHint')}</p>
        </CardContent>
      </Card>
    )
  }

  const latest = data.latest
  const previous = data.series[1]
  const diggDelta = previous ? latest.diggCount - previous.diggCount : null
  const trend = [...data.series].reverse()
  const trendPoints = (() => {
    if (trend.length < 2) return ''
    const values = trend.map((item) => item.diggCount)
    const min = Math.min(...values)
    const max = Math.max(...values)
    const span = max - min || 1
    return values
      .map((value, index) => {
        const x = (index / (values.length - 1)) * 100
        const y = 26 - ((value - min) / span) * 24
        return `${x.toFixed(1)},${y.toFixed(1)}`
      })
      .join(' ')
  })()
  const stats = [
    { key: 'videos', label: t('videos'), value: latest.videoCount },
    { key: 'digg', label: t('digg'), value: latest.diggCount },
    { key: 'comment', label: t('comment'), value: latest.commentCount },
    { key: 'share', label: t('share'), value: latest.shareCount },
    { key: 'collect', label: t('collect'), value: latest.collectCount },
  ]

  return (
    <Card>
      <CardContent className="space-y-3 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h3 className="text-body font-medium">{t('title')}</h3>
            <p className="text-label text-muted-foreground">{t('subtitle')}</p>
          </div>
          <div className="flex items-center gap-3">
            {onRefresh && (
              <Button
                variant="bare"
                size="auto"
                type="button"
                className="inline-flex items-center gap-1 text-label text-muted-foreground hover:text-foreground disabled:opacity-50"
                onClick={onRefresh}
                disabled={refreshing}
              >
                <RefreshCw className={refreshing ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
                {t('refresh')}
              </Button>
            )}
            <Link
              href="/publish/workspace"
              className="inline-flex items-center gap-1 text-label text-primary hover:underline"
            >
              {t('openWorkspace')}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {stats.map((item) => (
            <div key={item.key} className="rounded-md bg-muted/50 px-3 py-2">
              <p className="text-label text-muted-foreground">{item.label}</p>
              <p className="text-base font-semibold tabular-nums">
                {item.key === 'videos' ? item.value : formatCount(item.value, locale)}
              </p>
            </div>
          ))}
        </div>

        {trendPoints && (
          <div className="space-y-1">
            <p className="text-label text-muted-foreground">{t('trend')}</p>
            <svg
              viewBox="0 0 100 28"
              preserveAspectRatio="none"
              className="h-8 w-full text-primary"
              role="img"
              aria-label={t('trend')}
            >
              <polyline
                points={trendPoints}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
          <span>{t('capturedAt', { date: latest.snapshotDate })}</span>
          {diggDelta !== null && (
            <span className={diggDelta >= 0 ? 'text-emerald-600' : 'text-red-500'}>
              {t('diggDelta', { value: `${diggDelta >= 0 ? '+' : ''}${diggDelta}` })}
            </span>
          )}
          <span>{t('footnote')}</span>
        </div>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

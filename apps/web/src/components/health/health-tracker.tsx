// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 健康板块 · 健康跟踪面板：指标概览、趋势图、手动录入、最近记录、设备同步说明与健康档案。

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Activity, HeartPulse, RefreshCw, Trash2, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { deleteHealthRecord, type HealthOverviewResult } from '@ihui/api-client'
import {
  HEALTH_METRIC_BY_KEY,
  type HealthMetricKey,
  type HealthRecordSource,
} from '@ihui/shared/health'
import { cn } from '@/lib/utils'
import { MetricTrend } from './metric-trend'
import { HealthReportCard } from './health-report-card'
import { QuickRecordForm } from './quick-record-form'
import { ProfileForm } from './profile-form'

interface HealthTrackerProps {
  data: HealthOverviewResult | null
  loading: boolean
  error: string
  authRequired?: boolean
  onLogin?: () => void
  onReload: () => void
}

const SOURCE_KEY: Record<HealthRecordSource, string> = {
  manual: 'sourceManual',
  ai_chat: 'sourceAiChat',
  health_connect: 'sourceHealthConnect',
  healthkit: 'sourceHealthKit',
  wearable: 'sourceWearable',
  import: 'sourceImport',
}

function formatTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16).replace('T', ' ')
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

export function HealthTracker({
  data,
  loading,
  error,
  authRequired,
  onLogin,
  onReload,
}: HealthTrackerProps) {
  const t = useTranslations('healthPage')
  const statusLabel = (status: string) =>
    status === 'normal'
      ? t('status.normal')
      : status === 'low'
        ? t('status.low')
        : status === 'high'
          ? t('status.high')
          : t('status.unknown')
  const tCommon = useTranslations('common')
  const tAuth = useTranslations('auth')
  const [trendMetric, setTrendMetric] = React.useState<HealthMetricKey>('blood_glucose')
  const [deletingId, setDeletingId] = React.useState<string | null>(null)

  const records = React.useMemo(() => data?.records ?? [], [data?.records])
  const numericMetrics = React.useMemo(() => {
    const set = new Set<HealthMetricKey>()
    for (const r of records) {
      if (typeof r.value === 'number' && !HEALTH_METRIC_BY_KEY[r.metric]?.text) set.add(r.metric)
    }
    return Array.from(set)
  }, [records])

  React.useEffect(() => {
    if (numericMetrics.length && !numericMetrics.includes(trendMetric)) {
      setTrendMetric(numericMetrics[0]!)
    }
  }, [numericMetrics, trendMetric])

  const removeRecord = async (id: string) => {
    setDeletingId(id)
    try {
      const res = await deleteHealthRecord(id)
      if (!res.success) {
        toast.error(res.error || t('deleteFailed'))
        return
      }
      toast.success(t('recordDeleted'))
      onReload()
    } catch (e) {
      toast.error(errorMessageOr(e, t('deleteFailed')))
    } finally {
      setDeletingId(null)
    }
  }

  if (authRequired) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <HeartPulse className="h-4 w-4 text-primary" aria-hidden />
          <h2 className="text-base font-semibold">{t('trackerTitle')}</h2>
          <span className="font-[weight:inherit] text-label text-muted-foreground">
            {t('trackerSubtitle')}
          </span>
        </div>
        <Card>
          <CardContent className="font-[weight:inherit] flex flex-wrap items-center justify-between gap-3 text-label text-muted-foreground">
            <span>{tCommon('loginRequired')}</span>
            <Button size="sm" onClick={onLogin}>
              {tAuth('loginBtn')}
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const summaryMetrics = data ? data.summary.metrics.filter((m) => m.latest) : []
  const sources = Array.from(new Set(records.map((r) => r.source)))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <HeartPulse className="h-4 w-4 text-primary" aria-hidden />
          <h2 className="text-base font-semibold">{t('trackerTitle')}</h2>
          <span className="font-[weight:inherit] text-label text-muted-foreground">
            {t('trackerSubtitle')}
          </span>
        </div>
        <Button size="xs" variant="outline" disabled={loading} onClick={onReload}>
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
          {t('refresh')}
        </Button>
      </div>

      {error ? (
        <div className="font-[weight:inherit] flex flex-wrap items-center justify-between gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-label text-destructive">
          <span>{error}</span>
          <Button size="xs" variant="outline" onClick={onReload}>
            {t('retry')}
          </Button>
        </div>
      ) : null}

      <HealthReportCard reports={data?.reports ?? []} />

      {data && data.summary.alerts.length ? (
        <div className="font-[weight:inherit] space-y-1 rounded-lg bg-warning/10 px-3 py-2 text-label text-warning">
          <div className="flex items-center gap-1.5 font-medium">
            <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
            {t('alertsTitle')}
          </div>
          {data.summary.alerts.map((a, i) => (
            <div key={i}>{a.text}</div>
          ))}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('summaryTitle')}</CardTitle>
            </CardHeader>
            <CardContent>
              {summaryMetrics.length === 0 ? (
                <p className="font-[weight:inherit] text-label text-muted-foreground">
                  {t('noRecords')}
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                  {summaryMetrics.map((m) => {
                    const def = HEALTH_METRIC_BY_KEY[m.metric]
                    const latest = m.latest
                    if (!latest) return null
                    return (
                      <div key={m.metric} className="rounded-lg bg-muted/40 p-2.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-[weight:inherit] text-label text-muted-foreground">
                            {def.zhName}
                          </span>
                          {m.status !== 'unknown' ? (
                            <span
                              className={cn(
                                'rounded px-1.5 py-0.5 text-[10px]',
                                m.status === 'normal' && 'bg-success/15 text-success',
                                m.status === 'high' && 'bg-destructive/10 text-destructive',
                                m.status === 'low' && 'bg-warning/15 text-warning',
                              )}
                            >
                              {statusLabel(m.status)}
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-1 text-body font-semibold text-foreground">
                          {def.text ? (latest.valueText ?? '—') : `${latest.value}${def.unit}`}
                        </div>
                        {m.avg7d !== null ? (
                          <div className="text-[11px] text-muted-foreground">
                            {t('avg7d')} {m.avg7d}
                            {def.unit}
                          </div>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" aria-hidden />
                <CardTitle className="text-base">{t('trendTitle')}</CardTitle>
              </div>
              <select
                aria-label={t('metricLabel')}
                value={trendMetric}
                onChange={(e) => setTrendMetric(e.target.value as HealthMetricKey)}
                className="font-[weight:inherit] h-8 rounded-md border border-line-container bg-background px-2 text-label"
              >
                {(numericMetrics.length ? numericMetrics : [trendMetric]).map((k) => (
                  <option key={k} value={k}>
                    {HEALTH_METRIC_BY_KEY[k].zhName}
                  </option>
                ))}
              </select>
            </CardHeader>
            <CardContent>
              {records.some((r) => r.metric === trendMetric && typeof r.value === 'number') ? (
                <MetricTrend metric={trendMetric} records={records} />
              ) : (
                <p className="font-[weight:inherit] text-label text-muted-foreground">
                  {t('noTrendData')}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('recentTitle')}</CardTitle>
            </CardHeader>
            <CardContent>
              {records.length === 0 ? (
                <p className="font-[weight:inherit] text-label text-muted-foreground">
                  {t('noRecords')}
                </p>
              ) : (
                <ul className="divide-y divide-line-divider">
                  {records.slice(0, 10).map((r) => {
                    const def = HEALTH_METRIC_BY_KEY[r.metric]
                    return (
                      <li
                        key={r.id}
                        className="font-[weight:inherit] flex items-center gap-2 py-2 text-label"
                      >
                        <span className="w-16 shrink-0 text-muted-foreground">
                          {def?.zhName ?? r.metric}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-medium">
                          {def?.text ? (r.valueText ?? '') : `${r.value}${r.unit}`}
                          {r.note ? (
                            <span className="font-normal text-muted-foreground"> · {r.note}</span>
                          ) : null}
                        </span>
                        <span className="shrink-0 text-muted-foreground">
                          {formatTime(r.measuredAt)}
                        </span>
                        <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                          {t(SOURCE_KEY[r.source] ?? 'sourceManual')}
                        </span>
                        <Button
                          size="icon-3xs"
                          variant="icon-muted"
                          title={t('deleteRecord')}
                          disabled={deletingId === r.id}
                          onClick={() => void removeRecord(r.id)}
                        >
                          <Trash2 />
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('addRecordTitle')}</CardTitle>
            </CardHeader>
            <CardContent>
              <QuickRecordForm onCreated={onReload} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('syncTitle')}</CardTitle>
            </CardHeader>
            <CardContent className="font-[weight:inherit] space-y-2 text-label leading-5 text-muted-foreground">
              <p>{t('syncDesc')}</p>
              {sources.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {sources.map((s) => (
                    <span key={s} className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
                      {t(SOURCE_KEY[s] ?? 'sourceManual')}
                    </span>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>

          {data ? (
            <ProfileForm profile={data.profile} records={records} onSaved={onReload} />
          ) : null}
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

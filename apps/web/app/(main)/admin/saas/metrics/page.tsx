// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * P1-2.3: 资源监控 — 多租户横向对比页
 * 路径: /admin/saas/metrics
 *
 * 内容:
 *  - 顶部:多租户对比原生面板(Grafana 退役后由 GrafanaFrame 原生替身渲染
 *    ihui-ai-tenant-usage 盘,各租户 CPU/内存曲线叠加;运行时不接触 Grafana)
 *  - 中部:横向排序的租户指标表(按 CPU 降序)
 *  - 底部:健康度提示(Prometheus 不可达时降级)
 */
'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  Activity,
  ArrowLeft,
  ChevronUp,
  Cpu,
  Database as DatabaseIcon,
  ExternalLink,
  Layers,
  RefreshCw,
} from 'lucide-react'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { clampPercent } from '@ihui/shared/utils/clamp-percent'
import { CenteredText, Skeleton, AdminPageTitle, AdminPageContainer } from '@/components/common'
import { Tooltip } from '@/components/feedback'

import { useMetricsSummaryQuery } from '@/hooks/use-saas-tenants'
import { GrafanaFrame, GrafanaUnavailableHint } from '../_components/GrafanaFrame'
import type { TenantMetricsSummary } from '@ihui/api-client'
import { formatDate } from '@/lib/date-utils'

export default function MetricsComparisonPage() {
  const t = useTranslations('admin.saas.metrics')
  const { data, isLoading, error, refetch, isRefetching } = useMetricsSummaryQuery({
    refetchInterval: 30_000,
  })

  return (
    <AdminPageContainer>
      <BackBar />

      {/* 标题 + 刷新 */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <AdminPageTitle className="flex items-center gap-2 page-title">
            <Activity className="h-6 w-6 text-primary" />
            <CenteredText>{t('pageTitle')}</CenteredText>
          </AdminPageTitle>
          <p className="mt-1 text-label text-muted-foreground">
            <CenteredText>{t('pageSubtitle')}</CenteredText>
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => refetch()} disabled={isRefetching}>
          <RefreshCw className={isRefetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
          <CenteredText>{t('refresh')}</CenteredText>
        </Button>
      </header>

      {/* 顶部 — 多租户对比原生面板(无需 var-tenant,展示所有租户) */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-label font-medium uppercase tracking-wide text-muted-foreground">
              <Layers className="h-3 w-3" />
              <CenteredText>{t('compareTitle')}</CenteredText>
            </CardTitle>
            <Tooltip content={t('openNewWindow')}>
              <Button size="xs" variant="ghost" asChild className="px-2 text-label">
                {/* Grafana 退役:外链改指项目原生监控面板(多租户业务监控盘) */}
                <a href="/admin/monitor/panels" target="_blank" rel="noreferrer">
                  <ExternalLink className="h-3 w-3" />
                </a>
              </Button>
            </Tooltip>
          </div>
        </CardHeader>
        <CardContent>
          <GrafanaFrame
            tenant="__all__"
            uid="ihui-ai-tenant-usage"
            bare
            timeRange="now-3h"
            refresh="30s"
            height={420}
            title={t('compareTitle')}
          />
        </CardContent>
      </Card>

      {/* 中部 — 横向排序表 */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-label font-medium uppercase tracking-wide text-muted-foreground">
            <ChevronUp className="h-3 w-3" />
            <CenteredText>{t('rankingTitle')}</CenteredText>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton variant="list" count={5} />
          ) : error ? (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-body text-rose-600 dark:text-rose-500">
              {error.message}
            </div>
          ) : !data ? (
            <Skeleton variant="list" count={3} />
          ) : !data.available ? (
            <GrafanaUnavailableHint reason={t('degradedHint')} />
          ) : data.tenants.length === 0 ? (
            <div className="py-8 text-center text-body text-muted-foreground">
              <CenteredText>{t('empty')}</CenteredText>
            </div>
          ) : (
            <TenantsRankingTable tenants={data.tenants} total={data.total} />
          )}
        </CardContent>
      </Card>

      {/* 底部 — 数据生成时间 */}
      {data?.generatedAt ? (
        <p className="text-label text-muted-foreground">
          {t('generatedAt', { time: formatDate(data.generatedAt) })}
        </p>
      ) : null}
    </AdminPageContainer>
  )
}

function TenantsRankingTable({
  tenants,
  total,
}: {
  tenants: TenantMetricsSummary[]
  total: number
}) {
  const t = useTranslations('admin.saas.metrics')

  // 找出 max 用于进度条归一化
  const maxCpu = Math.max(...tenants.map((x) => x.cpu), 0.001)
  const maxMem = Math.max(...tenants.map((x) => x.memoryBytes), 1)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-label text-muted-foreground">
        <span>{t('totalTenants', { total })}</span>
      </div>
      <ul className="space-y-2">
        {tenants.map((tn, idx) => {
          const cpuPct = (tn.cpu / maxCpu) * 100
          const memPct = (tn.memoryBytes / maxMem) * 100
          return (
            <li
              key={tn.slug}
              className="grid grid-cols-1 gap-3 py-3 min-[640px]:grid-cols-12 min-[640px]:items-center"
            >
              <div className="min-[640px]:col-span-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-muted text-size-badge font-bold text-muted-foreground">
                    {idx + 1}
                  </span>
                  <Link
                    href={`/admin/saas/${encodeURIComponent(tn.slug)}`}
                    className="break-all font-mono text-body hover:text-primary"
                  >
                    {tn.slug}
                  </Link>
                </div>
                <p className="mt-1 text-size-badge text-muted-foreground">
                  {t('containers', { count: tn.containers })}
                </p>
              </div>
              <div className="min-[640px]:col-span-5">
                <BarRow
                  icon={<Cpu className="h-3 w-3 text-primary" />}
                  label={t('cpu')}
                  value={`${tn.cpu.toFixed(2)} ${t('unitCores')}`}
                  pct={cpuPct}
                />
              </div>
              <div className="min-[640px]:col-span-5">
                <BarRow
                  icon={<DatabaseIcon className="h-3 w-3 text-primary" />}
                  label={t('memory')}
                  value={formatBytes(tn.memoryBytes)}
                  pct={memPct}
                />
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function BarRow({
  icon,
  label,
  value,
  pct,
}: {
  icon: React.ReactNode
  label: string
  value: string
  pct: number
}) {
  const t = useTranslations('admin.saas.metrics')
  return (
    <div>
      <div className="flex items-center justify-between text-label">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          {icon}
          <span>{label}</span>
        </span>
        <span className="font-mono tabular-nums">{value}</span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-xs bg-muted">
        <div
          className="h-full rounded bg-primary/60"
          style={{ width: `${clampPercent(pct)}%` }}
          role="progressbar"
          aria-valuenow={Math.round(pct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t('usageBarLabel', { label })}
        />
      </div>
    </div>
  )
}

function BackBar() {
  const t = useTranslations('admin.saas.metrics')
  return (
    <div>
      {/* back-label-exempt: 箭头位已是矢量 ArrowLeft,文字是标签 until 2026-12-31 */}
      <Button variant="ghost" size="sm" asChild className="-ml-2">
        <Link href="/admin/saas">
          <ArrowLeft className="h-4 w-4" />
          <CenteredText>{t('back')}</CenteredText>
        </Link>
      </Button>
    </div>
  )
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B'
  if (bytes < 1024) return `${bytes.toFixed(0)} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(1)} KB`
  const mb = kb / 1024
  if (mb < 1024) return `${mb.toFixed(1)} MB`
  const gb = mb / 1024
  return `${gb.toFixed(2)} GB`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

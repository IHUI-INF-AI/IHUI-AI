// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Activity, Wallet, RefreshCw, CheckCircle2, XCircle, AlertTriangle, Server } from 'lucide-react'

import { fetchProvidersAvailability } from '@ihui/api-client'
import { Card, CardContent, CardHeader, CardTitle, Button, Loading } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data/DataTable'
import { resolveVendorDisplayName } from '@/components/chat/fallback-models'

const SpinnerIcon = ({ className }: { className?: string }) => (
  <Loading iconOnly size="md" className={className} />
)

/** 状态 → 显示配置 */
type StatusConfig = {
  label: string
  color: string
  icon: React.ComponentType<{ className?: string }>
}
const STATUS_CONFIG: Record<string, StatusConfig> = {
  healthy: { label: 'statusHealthy', color: 'text-emerald-600', icon: CheckCircle2 },
  degraded: { label: 'statusDegraded', color: 'text-amber-600', icon: AlertTriangle },
  down: { label: 'statusDown', color: 'text-red-600', icon: XCircle },
  not_configured: { label: 'statusNotConfigured', color: 'text-muted-foreground', icon: XCircle },
  local: { label: 'statusLocal', color: 'text-emerald-600', icon: Server },
  zero_cost: { label: 'statusZeroCost', color: 'text-emerald-600', icon: CheckCircle2 },
  pending: { label: 'statusPending', color: 'text-muted-foreground', icon: SpinnerIcon },
}

/** 获取状态配置(保证返回非 undefined) */
function getStatusConfig(status: string): StatusConfig {
  return STATUS_CONFIG[status] ?? STATUS_CONFIG.pending!
}

/** 错误类型 → 显示文案 */
const ERROR_TYPE_KEY: Record<string, string> = {
  payment_required: 'errorPaymentRequired',
  forbidden: 'errorForbidden',
  rate_limited: 'errorRateLimited',
  timeout: 'errorTimeout',
  network_error: 'errorNetwork',
  invalid_key: 'errorInvalidKey',
  unknown: 'errorUnknown',
}

export default function ProvidersHealthPage() {
  const tChat = useTranslations('chat')
  const t = useTranslations('admin.providersHealthPage')
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'providers-availability'],
    queryFn: () => fetchProvidersAvailability(),
    refetchInterval: 30_000, // 30s 自动刷新
  })

  const providers = data?.providers ?? []
  const summary = data?.summary

  const columns: Column<(typeof providers)[number]>[] = [
    {
      key: 'provider',
      title: 'Provider',
      render: (p) => (
        <span className="font-medium">{resolveVendorDisplayName(p.provider_code, tChat)}</span>
      ),
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (p) => {
        const cfg = getStatusConfig(p.status)
        return (
          <span className={cn('inline-flex items-center gap-1', cfg.color)}>
            <cfg.icon className="h-3.5 w-3.5" />
            {t(cfg.label)}
          </span>
        )
      },
    },
    {
      key: 'balance',
      title: t('colBalance'),
      render: (p) =>
        p.balance !== null ? (
          <span className={cn('font-medium', p.balance > 0 ? 'text-emerald-600' : 'text-red-600')}>
            {p.balance.toFixed(4)} {p.balance_currency ?? ''}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'latency',
      title: t('colLatency'),
      render: (p) => (
        <span className="text-muted-foreground">
          {p.latency_ms > 0 ? `${p.latency_ms}ms` : '—'}
        </span>
      ),
    },
    {
      key: 'errorType',
      title: t('colErrorType'),
      render: (p) =>
        p.error_type !== 'none' && p.error_type ? (
          <span className="text-red-600">{ERROR_TYPE_KEY[p.error_type] ? t(ERROR_TYPE_KEY[p.error_type]!) : p.error_type}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'error',
      title: t('colErrorDetail'),
      render: (p) => <span className="text-muted-foreground">{p.error || '—'}</span>,
    },
    {
      key: 'action',
      title: t('colActions'),
      render: (p) => {
        const needsRecharge =
          p.error_type === 'payment_required' || (p.balance !== null && p.balance <= 0)
        return needsRecharge && p.recharge_url ? (
          <a
            href={p.recharge_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1 rounded-md bg-cta px-2.5 text-label font-medium text-cta-foreground transition-colors hover:bg-cta/90"
          >
            <Wallet className="h-3.5 w-3.5" />
            {t('recharge')}
            <ExternalLink className="h-3 w-3" />
          </a>
        ) : p.recharge_url ? (
          <a
            href={p.recharge_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1 rounded-md border border-line-container px-2.5 text-label font-medium transition-colors hover:bg-accent"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {t('console')}
          </a>
        ) : (
          <span className="text-muted-foreground">—</span>
        )
      },
    },
  ]

  return (
    <AdminPageContainer>
      {/* 标题 */}
      <div className="flex items-center justify-between">
        <AdminPageHeading
          icon={Activity}
          titleClassName="flex items-center gap-2"
          title={t('pageTitle')}
          subtitle={t('pageSubtitle')}
        />
        <Button
          variant="bare"
          size="default"
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className=" inline-flex items-center gap-1.5 rounded-md border border-line-container bg-card px-3 text-body font-medium transition-colors hover:bg-accent disabled:opacity-60"
        >
          <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} />
          {t('refresh')}
        </Button>
      </div>

      {/* 摘要卡片 */}
      {summary && (
        <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-3 min-[1024px]:grid-cols-6">
          <SummaryCard label={t('summaryTotal')} value={summary.total} color="text-foreground" />
          <SummaryCard label={t('summaryHealthy')} value={summary.healthy} color="text-emerald-600" />
          <SummaryCard label={t('summaryDegraded')} value={summary.degraded} color="text-amber-600" />
          <SummaryCard label={t('summaryDown')} value={summary.down} color="text-red-600" />
          <SummaryCard label={t('summaryLocal')} value={summary.local} color="text-emerald-600" />
          <SummaryCard label={t('summaryFree')} value={summary.zero_cost} color="text-emerald-600" />
        </div>
      )}

      {/* Provider 列表 */}
      <section className="space-y-3">
        <h2 className="section-title">{t('detailTitle')}</h2>
        {isLoading ? (
          <div className="empty-state-center">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {t('loading')}
          </div>
        ) : providers.length === 0 ? (
          <div className="rounded-lg py-8 text-center text-muted-foreground">
            {t('noData')}
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={providers}
            rowKey={(p) => p.provider_code}
            emptyState={<span className="text-muted-foreground">{t('noData')}</span>}
          />
        )}
      </section>
    </AdminPageContainer>
  )
}

/** 摘要小卡片 */
function SummaryCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-label font-medium text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className={cn('text-display font-bold', color)}>{value}</div>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
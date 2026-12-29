// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 模型经营详情抽屉：把成本利润、倍率挂牌、连通性三块口径按同一模型对齐展示。
 * 复用实时监控已经返回的数据，不新增第二套计算；深挖入口统一跳现有模型配置/日志页。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { AlertTriangle, Coins, Gauge, TrendingUp, Wifi, X } from 'lucide-react'
import { ArrowUpRight } from '@/components/icons/lucide-safe'

import {
  MonitorTechIcon,
  fmtAgo,
  fmtLatency,
  fmtPct,
  fmtTime,
  fmtYuan,
} from './model-monitor-extra'
import type { LiveConnectivityRow, LiveMultiplierRow } from './model-monitor-extra'
import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'

export interface ProfitRowDetail {
  source: 'relay' | 'gateway' | 'media'
  model: string
  calls: number
  costedCalls: number
  revenueCents: number
  costedRevenueCents: number
  costCents: number
  profitCents: number | null
  margin: number | null
  costCoverage: number
  revenueCostCoverage: number
  costSource?: string
  costSourceLabel?: string
  costSourceDescription?: string
  realCost?: boolean
}

const SOURCE_KEYS: Record<ProfitRowDetail['source'], string> = {
  relay: 'sourceRelay',
  gateway: 'sourceGateway',
  media: 'sourceMedia',
}

const MULT_STATUS_KEYS: Record<LiveMultiplierRow['status'], string> = {
  healthy: 'statusHealthy',
  high_margin: 'statusHighMargin',
  low_margin: 'statusLowMargin',
  loss: 'statusLoss',
  unknown_cost: 'statusUnknownCost',
  unverified_cost: 'statusUnverifiedCost',
  unpriced: 'statusUnpriced',
  free: 'statusFree',
  internal: 'statusInternal',
  unconfigured: 'statusUnconfigured',
}

function MetricBox({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string
  value: string
  hint?: string
  tone?: 'default' | 'ok' | 'warn' | 'bad' | 'muted'
}) {
  const toneCls =
    tone === 'ok'
      ? 'text-success-text'
      : tone === 'warn'
        ? 'text-warning-text'
        : tone === 'bad'
          ? 'text-danger-text'
          : tone === 'muted'
            ? 'text-muted-foreground'
            : 'text-foreground'
  return (
    <div className="min-w-0 rounded-md bg-muted/20 px-2.5 py-1.5">
      <div className="text-size-badge text-muted-foreground">{label}</div>
      <div className={cn('mt-0.5 truncate text-label font-semibold tabular-nums', toneCls)}>
        {value}
      </div>
      {hint ? (
        <div className="mt-0.5 text-size-badge leading-4 text-muted-foreground [overflow-wrap:anywhere]">
          {hint}
        </div>
      ) : null}
    </div>
  )
}

function SectionTitle({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 text-size-caption font-medium text-foreground">
      <MonitorTechIcon tone="info" size="xs">
        {icon}
      </MonitorTechIcon>
      {children}
    </div>
  )
}

export function ModelDetailDrawer({
  open,
  model,
  source,
  profitRow,
  multiplierRow,
  connectivityRow,
  windowLabel,
  onClose,
}: {
  open: boolean
  model: string
  source: ProfitRowDetail['source'] | 'relay' | 'gateway'
  profitRow?: ProfitRowDetail
  multiplierRow?: LiveMultiplierRow
  connectivityRow?: LiveConnectivityRow
  windowLabel: string
  onClose: () => void
}) {
  const t = useTranslations('admin.modelDetailDrawer') as unknown as (
    key: string,
    values?: Record<string, string | number>,
  ) => string
  const tMonitor = useTranslations('admin.modelMonitorExtra') as unknown as (
    key: string,
    values?: Record<string, string | number>,
  ) => string
  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const displayName = connectivityRow?.displayName || multiplierRow?.displayName || model
  const provider = connectivityRow?.providerCode || multiplierRow?.providerCode || null
  const isGateway = (profitRow?.source ?? source) === 'gateway'
  const costGap = profitRow ? Math.max(0, profitRow.calls - profitRow.costedCalls) : 0
  const revenueGapCents = profitRow
    ? Math.max(0, profitRow.revenueCents - profitRow.costedRevenueCents)
    : 0
  const conn = connectivityRow
  const hasCostGap = costGap > 0
  const recentActions = [
    {
      href: '/admin/relay/models',
      label: multiplierRow ? t('actionAdjustMultiplier') : t('actionGoPricing'),
    },
    { href: '/admin/relay/logs', label: t('actionLogs') },
    { href: '/admin/ai-models', label: t('actionModels') },
    { href: '/admin/monitor/alerts', label: t('actionAlerts') },
  ]
  const errorKinds = conn
    ? (
        [
          [t('errAuth'), conn.errorBreakdown.auth, 'bg-destructive/70'],
          [t('errRateLimit'), conn.errorBreakdown.rateLimit, 'bg-warning/70'],
          [t('errServer'), conn.errorBreakdown.server, 'bg-destructive/50'],
          [t('errTimeout'), conn.errorBreakdown.timeout, 'bg-warning/50'],
          [t('errClient'), conn.errorBreakdown.client, 'bg-info/60'],
          [t('errOther'), conn.errorBreakdown.other, 'bg-muted-foreground/40'],
        ] as const
      ).filter(([, count]) => count > 0)
    : []

  return (
    <div className="fixed inset-0 z-overlay flex justify-end">
      <Button
        variant="bare"
        size="auto"
        type="button"
        aria-label={t('close')}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/35 backdrop-blur-[1px]"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t('dialogAria', { name: displayName })}
        className="quant-live-log-in relative z-10 flex h-full w-full max-w-[540px] flex-col bg-shell-panel shadow-elevation-xl"
      >
        <header className="relative flex shrink-0 items-start gap-2 overflow-hidden px-3 py-2.5">
          <span
            aria-hidden="true"
            className="quant-live-agent-scan pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-info/[0.08] to-transparent"
          />
          <MonitorTechIcon tone={isGateway ? 'neutral' : 'info'} size="md" active>
            <TrendingUp />
          </MonitorTechIcon>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="min-w-0 break-all text-label font-semibold text-foreground">
                {displayName}
              </h2>
              <span
                className={cn(
                  'inline-flex shrink-0 rounded px-1.5 py-0.5 text-size-badge',
                  isGateway
                    ? 'bg-muted text-muted-foreground'
                    : source === 'media'
                      ? 'bg-success/10 text-success-text'
                      : 'bg-info/10 text-info-text',
                )}
              >
                {t(SOURCE_KEYS[profitRow?.source ?? (source as ProfitRowDetail['source'])])}
              </span>
              {!isGateway && profitRow?.costSourceLabel ? (
                <span
                  className={cn(
                    'inline-flex shrink-0 rounded px-1.5 py-0.5 text-size-badge',
                    profitRow.realCost
                      ? 'bg-success/10 text-success-text'
                      : 'bg-warning/10 text-warning-text',
                  )}
                  data-tooltip={profitRow.costSourceDescription}
                >
                  {profitRow.costSourceLabel}
                  {profitRow.realCost ? '' : ` · ${t('referenceLabel')}`}
                </span>
              ) : null}
              {hasCostGap ? (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-warning/10 px-1.5 py-0.5 text-size-badge text-warning-text">
                  <AlertTriangle className="h-3 w-3" /> {t('costPending', { count: costGap })}
                </span>
              ) : null}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-size-badge text-muted-foreground">
              {displayName !== model ? <span className="break-all">{model}</span> : null}
              {provider ? <span>{t('provider', { name: provider })}</span> : null}
              <span>{t('window', { label: windowLabel })}</span>
            </div>
          </div>
          <Button
            variant="bare"
            size="icon-3xs"
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="relative text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </Button>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3">
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <SectionTitle icon={<Coins />}>
                {isGateway ? t('gatewayCost') : t('costAndProfit')}
              </SectionTitle>
              {profitRow ? (
                <span className="text-size-badge tabular-nums text-muted-foreground">
                  {t('successCallsSummary', {
                    calls: profitRow.calls,
                    costed: profitRow.costedCalls,
                  })}
                </span>
              ) : null}
            </div>
            {profitRow ? (
              <>
                {!isGateway && profitRow.realCost === false ? (
                  <div className="rounded-md bg-warning/10 px-2.5 py-1.5 text-size-badge leading-relaxed text-warning-text">
                    {t('referenceCostNotice', {
                      source: profitRow.costSourceLabel ?? t('referenceLabel'),
                    })}
                    {profitRow.costSourceDescription ? `：${profitRow.costSourceDescription}` : ''}
                  </div>
                ) : null}
                <div className="grid grid-cols-2 gap-1.5">
                  <MetricBox
                    label={t('externalRevenue')}
                    value={isGateway ? t('costCenter') : fmtYuan(profitRow.revenueCents)}
                    hint={
                      isGateway
                        ? t('gatewayNoRevenue')
                        : t('callsRevenueCoverage', {
                            calls: profitRow.calls,
                            coverage: fmtPct(profitRow.revenueCostCoverage),
                          })
                    }
                    tone={isGateway ? 'muted' : 'default'}
                  />
                  <MetricBox
                    label={
                      isGateway || profitRow.realCost !== false
                        ? t('costedCost')
                        : t('referenceCost')
                    }
                    value={fmtYuan(profitRow.costCents)}
                    hint={
                      costGap > 0 ? t('costMissingCalls', { count: costGap }) : t('allCallsCosted')
                    }
                    tone={costGap > 0 ? 'warn' : 'default'}
                  />
                  <MetricBox
                    label={
                      isGateway
                        ? t('costCenter')
                        : profitRow.realCost !== false
                          ? t('grossProfit')
                          : t('referenceProfit')
                    }
                    value={
                      isGateway
                        ? '—'
                        : profitRow.costedRevenueCents <= 0 && profitRow.revenueCents > 0
                          ? t('notCounted')
                          : fmtYuan(profitRow.profitCents ?? 0)
                    }
                    hint={
                      isGateway
                        ? t('notInExternalProfit')
                        : revenueGapCents > 0
                          ? t('onlyCostedPart')
                          : t('costedRevenueMinusCost')
                    }
                    tone={isGateway ? 'muted' : (profitRow.profitCents ?? 0) < 0 ? 'bad' : 'ok'}
                  />
                  <MetricBox
                    label={
                      isGateway
                        ? t('grossMargin')
                        : profitRow.realCost !== false
                          ? t('grossMargin')
                          : t('referenceMargin')
                    }
                    value={
                      isGateway || profitRow.margin === null || profitRow.revenueCents <= 0
                        ? '—'
                        : fmtPct(profitRow.margin)
                    }
                    hint={
                      isGateway
                        ? t('costCenterNoMargin')
                        : t('fullCostCoverage', { coverage: fmtPct(profitRow.costCoverage) })
                    }
                    tone={
                      profitRow.margin !== null && profitRow.margin < 0
                        ? 'bad'
                        : profitRow.margin !== null && profitRow.margin < 0.1
                          ? 'warn'
                          : 'default'
                    }
                  />
                </div>
                {hasCostGap ? (
                  <div className="rounded-md bg-warning/[0.08] px-2.5 py-1.5 text-size-badge leading-relaxed text-warning-text">
                    {t('costGapWarning', {
                      gap: costGap,
                      calls: profitRow.calls,
                      coverage: fmtPct(profitRow.costCoverage),
                    })}
                  </div>
                ) : null}
              </>
            ) : (
              <div className="rounded-md bg-muted/20 px-2.5 py-2 text-size-badge text-muted-foreground">
                {t('noProfitRecord')}
              </div>
            )}
          </section>

          {multiplierRow ? (
            <section className="space-y-2 border-t border-line-divider pt-2.5">
              <div className="flex items-center justify-between gap-2">
                <SectionTitle icon={<Gauge />}>{t('pricingMultiplier')}</SectionTitle>
                <span
                  className={cn(
                    'rounded px-1.5 py-0.5 text-size-badge',
                    multiplierRow.status === 'loss'
                      ? 'bg-destructive/10 text-danger-text'
                      : multiplierRow.status === 'low_margin' ||
                          multiplierRow.status === 'unknown_cost' ||
                          multiplierRow.status === 'unverified_cost' ||
                          multiplierRow.status === 'unpriced'
                        ? 'bg-warning/10 text-warning-text'
                        : multiplierRow.status === 'healthy'
                          ? 'bg-success/10 text-success-text'
                          : 'bg-muted text-muted-foreground',
                  )}
                >
                  {t(MULT_STATUS_KEYS[multiplierRow.status])}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <MetricBox
                  label={t('configuredEffective')}
                  value={`${multiplierRow.configuredMultiplier === null ? '—' : `×${multiplierRow.configuredMultiplier.toFixed(2)}`} / ${multiplierRow.effectiveRelayMultiplier === null ? '—' : `×${multiplierRow.effectiveRelayMultiplier.toFixed(2)}`}`}
                  hint={
                    multiplierRow.pointsPromotion
                      ? t('promoMultiplierHint', {
                          discount: multiplierRow.pointsPromotion.discountLabel,
                        })
                      : multiplierRow.peakMultiplier > 1
                        ? multiplierRow.peakRuleName
                          ? t('peakMultiplierWithRule', {
                              peak: multiplierRow.peakMultiplier.toFixed(2),
                              rule: multiplierRow.peakRuleName,
                            })
                          : t('peakMultiplier', { peak: multiplierRow.peakMultiplier.toFixed(2) })
                        : t('noPeakMultiplier')
                  }
                />
                <MetricBox
                  label={t('observedMultiplier')}
                  value={
                    multiplierRow.observedMultiplier === null
                      ? '—'
                      : `×${multiplierRow.observedMultiplier.toFixed(2)}`
                  }
                  hint={`${t('multiplierCallsHint', { calls: multiplierRow.multiplierCalls })}${multiplierRow.pointsPromotion && multiplierRow.effectiveRelayMultiplierBeforePromotion !== null ? ` · ${t('promoBeforeHint', { value: multiplierRow.effectiveRelayMultiplierBeforePromotion.toFixed(2) })}` : ''}${multiplierRow.multiplierMismatch ? t('multiplierMismatchSuffix') : ''}`}
                  tone={multiplierRow.multiplierMismatch ? 'warn' : 'default'}
                />
                <MetricBox
                  label={t('listPrice')}
                  value={`${multiplierRow.inputPricePer1k ?? '—'} / ${multiplierRow.outputPricePer1k ?? '—'}`}
                  hint={t('priceUnitHint')}
                />
                <MetricBox
                  label={t('costPrice')}
                  value={`${multiplierRow.costInputPricePer1k ?? '—'} / ${multiplierRow.costOutputPricePer1k ?? '—'}`}
                  hint={`${multiplierRow.costSourceLabel ?? ''}${multiplierRow.realCost ? '' : ` · ${t('referenceLabel')}`} · ${t('estimatedMarginHint', { margin: fmtPct(multiplierRow.estimatedMargin) })}`}
                  tone={
                    multiplierRow.realCost === false
                      ? 'warn'
                      : multiplierRow.estimatedMargin !== null && multiplierRow.estimatedMargin < 0
                        ? 'bad'
                        : 'default'
                  }
                />
              </div>
              {multiplierRow.realCost === false ? (
                <div className="rounded-md bg-warning/10 px-2.5 py-1.5 text-size-badge leading-relaxed text-warning-text">
                  {t('costSourceNotice', { source: multiplierRow.costSourceLabel })}
                  {multiplierRow.costSourceDescription
                    ? `：${multiplierRow.costSourceDescription}`
                    : ''}
                  {multiplierRow.costSourceHint ? `；${multiplierRow.costSourceHint}` : ''}
                </div>
              ) : null}
              <div className="rounded-md bg-muted/20 px-2.5 py-1.5 text-size-badge leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground">{t('suggestionLabel')}</span>
                {multiplierRow.suggestionText}
                {multiplierRow.pointsPromotion ? (
                  <span className="ml-1 text-info-text">
                    {t('pointsPromotionHit', { name: multiplierRow.pointsPromotion.name })}
                  </span>
                ) : null}
              </div>
            </section>
          ) : (
            <section className="space-y-1 border-t border-line-divider pt-2.5">
              <SectionTitle icon={<Gauge />}>{t('pricingMultiplier')}</SectionTitle>
              <div className="text-size-badge text-muted-foreground">{t('noMultiplierMatch')}</div>
            </section>
          )}

          <section className="space-y-2 border-t border-line-divider pt-2.5">
            <div className="flex items-center justify-between gap-2">
              <SectionTitle icon={<Wifi />}>{t('connectivity')}</SectionTitle>
              {conn?.degraded ? (
                <span className="rounded-md bg-destructive/10 px-1.5 py-0.5 text-size-badge text-danger-text">
                  {t('degradedWarning')}
                </span>
              ) : conn ? (
                <span className="text-size-badge text-muted-foreground">
                  {t('callShare', { share: fmtPct(conn.callShare) })}
                </span>
              ) : null}
            </div>
            {conn ? (
              <>
                <div className="grid grid-cols-2 gap-1.5">
                  <MetricBox
                    label={t('successErrorRate')}
                    value={`${fmtPct(conn.errorRate === null ? null : 1 - conn.errorRate)} / ${fmtPct(conn.errorRate)}`}
                    hint={`${t('connCallsHint', { calls: conn.calls, errors: conn.errors })}${conn.retryableErrors > 0 ? t('retryableSuffix', { count: conn.retryableErrors }) : ''}`}
                    tone={conn.degraded ? 'bad' : (conn.errorRate ?? 0) > 0.02 ? 'warn' : 'ok'}
                  />
                  <MetricBox
                    label={t('latencyLabel')}
                    value={`${fmtLatency(conn.avgLatencyMs, tMonitor)} / ${fmtLatency(conn.p95LatencyMs, tMonitor)}`}
                    hint={t('ttftHint', { value: fmtLatency(conn.ttftP95Ms, tMonitor) })}
                  />
                  <MetricBox
                    label={t('generationSpeed')}
                    value={
                      conn.generationTps === null
                        ? '—'
                        : t('tpsValue', { tps: conn.generationTps.toFixed(1) })
                    }
                    hint={t('tps5mHint', { value: conn.tps5m.toFixed(2) })}
                  />
                  <MetricBox
                    label={t('lastCall')}
                    value={fmtAgo(conn.lastCallAt, tMonitor)}
                    hint={conn.lastCallAt ? fmtTime(conn.lastCallAt) : t('noCallsInWindow')}
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <MetricBox
                    label={t('ioTokens')}
                    value={`${conn.promptTokens.toLocaleString('zh-CN')} / ${conn.completionTokens.toLocaleString('zh-CN')}`}
                    hint={t('tokensTotal', { total: conn.tokens.toLocaleString('zh-CN') })}
                  />
                  <MetricBox
                    label={t('lastProbe')}
                    value={
                      conn.testStale
                        ? tMonitor('probeStaleBadge')
                        : conn.testStatus === 'PASS'
                          ? t('probePass')
                          : conn.testStatus === 'FAIL'
                            ? t('probeFail')
                            : t('probeUntested')
                    }
                    hint={conn.lastTestedAt ? fmtTime(conn.lastTestedAt) : t('noProbeRecord')}
                    tone={
                      conn.testStale || conn.testStatus === 'FAIL'
                        ? 'warn'
                        : conn.testStatus === 'PASS'
                          ? 'ok'
                          : 'muted'
                    }
                  />
                </div>
                {errorKinds.length > 0 ? (
                  <div className="space-y-1 rounded-md bg-muted/15 px-2.5 py-2">
                    <div className="text-size-badge font-medium text-foreground">
                      {t('errorBreakdown')}
                    </div>
                    {errorKinds.map(([label, count, tone]) => (
                      <div key={label} className="flex items-center gap-2 text-size-badge">
                        <span className="w-9 shrink-0 text-muted-foreground">{label}</span>
                        <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-xs bg-muted/60">
                          <span
                            className={cn('block h-full rounded-xs', tone)}
                            style={{
                              width: `${Math.max(2, (count / Math.max(1, conn.errors)) * 100)}%`,
                            }}
                          />
                        </span>
                        <span className="w-8 shrink-0 text-right tabular-nums text-foreground">
                          {count}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
                {conn.lastError ? (
                  <div className="rounded-md bg-destructive/[0.05] px-2.5 py-1.5">
                    <div className="text-size-badge font-medium text-danger-text">
                      {t('lastError')}
                      {conn.lastHttpStatus
                        ? t('httpStatusSuffix', { status: conn.lastHttpStatus })
                        : ''}
                    </div>
                    <p className="mt-0.5 break-words text-size-badge leading-relaxed text-muted-foreground">
                      {conn.lastError}
                    </p>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="rounded-md bg-muted/20 px-2.5 py-2 text-size-badge text-muted-foreground">
                {t('noConnectivityMatch')}
              </div>
            )}
          </section>
        </div>

        <footer className="flex shrink-0 flex-wrap items-center gap-1.5 px-3 py-2">
          {recentActions.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="inline-flex items-center gap-0.5 rounded-md px-2 py-1 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {action.label} <ArrowUpRight className="h-3 w-3" />
            </Link>
          ))}
        </footer>
      </aside>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

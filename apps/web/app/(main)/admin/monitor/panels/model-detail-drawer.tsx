// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 模型经营详情抽屉：把成本利润、倍率挂牌、连通性三块口径按同一模型对齐展示。
 * 复用实时监控已经返回的数据，不新增第二套计算；深挖入口统一跳现有模型配置/日志页。
 */
import * as React from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowUpRight, Coins, Gauge, TrendingUp, Wifi, X } from 'lucide-react'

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
}

const SOURCE_LABEL: Record<ProfitRowDetail['source'], string> = {
  relay: '中转计费',
  gateway: '平台自用',
  media: '媒体生成',
}

const MULT_STATUS_LABEL: Record<LiveMultiplierRow['status'], string> = {
  healthy: '健康',
  high_margin: '空间充足',
  low_margin: '毛利偏低',
  loss: '亏损',
  unknown_cost: '缺成本',
  unpriced: '单价待补',
  free: '免费',
  internal: '未公开',
  unconfigured: '待核对',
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
    <div className="min-w-0 rounded-md border border-line-container/70 bg-muted/20 px-2.5 py-1.5">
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
  const hasCostGap = costGap > 0 || revenueGapCents > 0
  const recentActions = [
    {
      href: '/admin/relay/models',
      label: multiplierRow ? '调倍率 / 补单价' : '去模型定价',
    },
    { href: '/admin/relay/logs', label: '查调用日志' },
    { href: '/admin/ai-models', label: '模型探测与配置' },
    { href: '/admin/monitor/alerts', label: '告警中心' },
  ]
  const errorKinds = conn
    ? (
        [
          ['鉴权', conn.errorBreakdown.auth, 'bg-destructive/70'],
          ['限流', conn.errorBreakdown.rateLimit, 'bg-warning/70'],
          ['服务端', conn.errorBreakdown.server, 'bg-destructive/50'],
          ['超时', conn.errorBreakdown.timeout, 'bg-warning/50'],
          ['请求', conn.errorBreakdown.client, 'bg-info/60'],
          ['其他', conn.errorBreakdown.other, 'bg-muted-foreground/40'],
        ] as const
      ).filter(([, count]) => count > 0)
    : []

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="关闭模型经营详情"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/35 backdrop-blur-[1px]"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`模型经营详情：${displayName}`}
        className="quant-live-log-in relative z-10 flex h-full w-full max-w-[540px] flex-col border-l border-line-container bg-shell-panel shadow-2xl"
      >
        <header className="relative flex shrink-0 items-start gap-2 overflow-hidden border-b border-line-container px-3 py-2.5">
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
                {SOURCE_LABEL[profitRow?.source ?? (source as ProfitRowDetail['source'])]}
              </span>
              {hasCostGap ? (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-warning/10 px-1.5 py-0.5 text-size-badge text-warning-text">
                  <AlertTriangle className="h-3 w-3" /> 成本待补 {costGap} 次
                </span>
              ) : null}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-size-badge text-muted-foreground">
              {displayName !== model ? <span className="break-all">{model}</span> : null}
              {provider ? <span>供应商 {provider}</span> : null}
              <span>窗口 {windowLabel}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭模型经营详情"
            className="relative rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3">
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <SectionTitle icon={<Coins />}>
                {isGateway ? '平台自用成本' : '成本与利润'}
              </SectionTitle>
              {profitRow ? (
                <span className="text-size-badge tabular-nums text-muted-foreground">
                  {profitRow.calls} 次成功调用 · 成本留痕 {profitRow.costedCalls} 次
                </span>
              ) : null}
            </div>
            {profitRow ? (
              <>
                <div className="grid grid-cols-2 gap-1.5">
                  <MetricBox
                    label={isGateway ? '对外实收' : '对外实收'}
                    value={isGateway ? '成本中心' : fmtYuan(profitRow.revenueCents)}
                    hint={
                      isGateway
                        ? '平台自用不产生对外实收'
                        : `${profitRow.calls} 次调用 · 有收入成本覆盖 ${fmtPct(profitRow.revenueCostCoverage)}`
                    }
                    tone={isGateway ? 'muted' : 'default'}
                  />
                  <MetricBox
                    label="已留痕成本"
                    value={fmtYuan(profitRow.costCents)}
                    hint={
                      costGap > 0 ? `${costGap} 次调用缺成本留痕` : '窗口内成功调用均有成本留痕'
                    }
                    tone={costGap > 0 ? 'warn' : isGateway ? 'default' : 'warn'}
                  />
                  <MetricBox
                    label={isGateway ? '成本中心' : '毛利'}
                    value={
                      isGateway
                        ? '—'
                        : profitRow.costedRevenueCents <= 0 && profitRow.revenueCents > 0
                          ? '未计'
                          : fmtYuan(profitRow.profitCents ?? 0)
                    }
                    hint={
                      isGateway
                        ? '不参与对外毛利'
                        : revenueGapCents > 0
                          ? '仅按已留痕部分计算，缺成本部分未计毛利'
                          : '已留痕实收 − 已留痕成本'
                    }
                    tone={isGateway ? 'muted' : (profitRow.profitCents ?? 0) < 0 ? 'bad' : 'ok'}
                  />
                  <MetricBox
                    label="毛利率"
                    value={
                      isGateway || profitRow.margin === null || profitRow.revenueCents <= 0
                        ? '—'
                        : fmtPct(profitRow.margin)
                    }
                    hint={
                      isGateway
                        ? '成本中心不计算毛利率'
                        : '全量成本留痕率 ' + fmtPct(profitRow.costCoverage)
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
                  <div className="rounded-md border border-warning/30 bg-warning/[0.08] px-2.5 py-1.5 text-size-badge leading-relaxed text-warning-text">
                    {costGap} / {profitRow.calls} 次成功调用没有成本留痕，全量成本留痕率{' '}
                    {fmtPct(profitRow.costCoverage)}
                    ；成本未知的部分只计收入、不计毛利，当前毛利不代表全部成功调用。
                  </div>
                ) : null}
              </>
            ) : (
              <div className="rounded-md border border-line-container bg-muted/20 px-2.5 py-2 text-size-badge text-muted-foreground">
                当前窗口没有该模型的成功计费记录，可能只有失败调用或仅出现在连通性统计中；下方连通性数据仍可定位错误原因。
              </div>
            )}
          </section>

          {multiplierRow ? (
            <section className="space-y-2 border-t border-line-container/70 pt-2.5">
              <div className="flex items-center justify-between gap-2">
                <SectionTitle icon={<Gauge />}>定价与倍率</SectionTitle>
                <span
                  className={cn(
                    'rounded px-1.5 py-0.5 text-size-badge',
                    multiplierRow.status === 'loss'
                      ? 'bg-destructive/10 text-danger-text'
                      : multiplierRow.status === 'low_margin' ||
                          multiplierRow.status === 'unknown_cost' ||
                          multiplierRow.status === 'unpriced'
                        ? 'bg-warning/10 text-warning-text'
                        : multiplierRow.status === 'healthy'
                          ? 'bg-success/10 text-success-text'
                          : 'bg-muted text-muted-foreground',
                  )}
                >
                  {MULT_STATUS_LABEL[multiplierRow.status]}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <MetricBox
                  label="配置 / 有效倍率"
                  value={`${multiplierRow.configuredMultiplier === null ? '—' : `×${multiplierRow.configuredMultiplier.toFixed(2)}`} / ${multiplierRow.effectiveRelayMultiplier === null ? '—' : `×${multiplierRow.effectiveRelayMultiplier.toFixed(2)}`}`}
                  hint={
                    multiplierRow.peakMultiplier > 1
                      ? `含分时倍率 ×${multiplierRow.peakMultiplier.toFixed(2)}${multiplierRow.peakRuleName ? `（${multiplierRow.peakRuleName}）` : ''}`
                      : '当前无命中分时上浮'
                  }
                />
                <MetricBox
                  label="窗口实测倍率"
                  value={
                    multiplierRow.observedMultiplier === null
                      ? '—'
                      : `×${multiplierRow.observedMultiplier.toFixed(2)}`
                  }
                  hint={`${multiplierRow.multiplierCalls} 次调用记录${multiplierRow.multiplierMismatch ? ' · 与配置偏差超 0.1' : ''}`}
                  tone={multiplierRow.multiplierMismatch ? 'warn' : 'default'}
                />
                <MetricBox
                  label="挂牌单价（输入 / 输出）"
                  value={`${multiplierRow.inputPricePer1k ?? '—'} / ${multiplierRow.outputPricePer1k ?? '—'}`}
                  hint="单位：元 / 1K Token"
                />
                <MetricBox
                  label="采购成本单价（输入 / 输出）"
                  value={`${multiplierRow.costInputPricePer1k ?? '—'} / ${multiplierRow.costOutputPricePer1k ?? '—'}`}
                  hint={`挂牌毛利率 ${fmtPct(multiplierRow.estimatedMargin)}`}
                  tone={
                    multiplierRow.estimatedMargin !== null && multiplierRow.estimatedMargin < 0
                      ? 'bad'
                      : 'default'
                  }
                />
              </div>
              <div className="rounded-md border border-line-container/70 bg-muted/20 px-2.5 py-1.5 text-size-badge leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground">建议：</span>
                {multiplierRow.suggestionText}
                {multiplierRow.pointsPromotion ? (
                  <span className="ml-1 text-info-text">
                    积分活动「{multiplierRow.pointsPromotion.name}」命中。
                  </span>
                ) : null}
              </div>
            </section>
          ) : (
            <section className="space-y-1 border-t border-line-container/70 pt-2.5">
              <SectionTitle icon={<Gauge />}>定价与倍率</SectionTitle>
              <div className="text-size-badge text-muted-foreground">
                未在倍率分析中匹配到该模型（可能是平台自用、媒体生成或未纳入公开模型倍率表）。可前往模型定价页核对配置。
              </div>
            </section>
          )}

          <section className="space-y-2 border-t border-line-container/70 pt-2.5">
            <div className="flex items-center justify-between gap-2">
              <SectionTitle icon={<Wifi />}>连通性与错误定位</SectionTitle>
              {conn?.degraded ? (
                <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-size-badge text-danger-text">
                  异常：错误率超过 20%
                </span>
              ) : conn ? (
                <span className="text-size-badge text-muted-foreground">
                  调用占比 {fmtPct(conn.callShare)}
                </span>
              ) : null}
            </div>
            {conn ? (
              <>
                <div className="grid grid-cols-2 gap-1.5">
                  <MetricBox
                    label="成功率 / 错误率"
                    value={`${fmtPct(conn.errorRate === null ? null : 1 - conn.errorRate)} / ${fmtPct(conn.errorRate)}`}
                    hint={`${conn.calls} 次调用 · ${conn.errors} 次失败${conn.retryableErrors > 0 ? ` · ${conn.retryableErrors} 次可重试` : ''}`}
                    tone={conn.degraded ? 'bad' : (conn.errorRate ?? 0) > 0.02 ? 'warn' : 'ok'}
                  />
                  <MetricBox
                    label="平均延迟 / 95% 延迟"
                    value={`${fmtLatency(conn.avgLatencyMs)} / ${fmtLatency(conn.p95LatencyMs)}`}
                    hint={`首字延迟 95% ${fmtLatency(conn.ttftP95Ms)}`}
                  />
                  <MetricBox
                    label="生成速度"
                    value={
                      conn.generationTps === null
                        ? '—'
                        : `${conn.generationTps.toFixed(1)} Token/秒`
                    }
                    hint={`近 5 分钟吞吐 ${conn.tps5m.toFixed(2)} TPS`}
                  />
                  <MetricBox
                    label="最近调用"
                    value={fmtAgo(conn.lastCallAt)}
                    hint={conn.lastCallAt ? fmtTime(conn.lastCallAt) : '窗口内暂无调用'}
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <MetricBox
                    label="输入 / 输出 Token"
                    value={`${conn.promptTokens.toLocaleString('zh-CN')} / ${conn.completionTokens.toLocaleString('zh-CN')}`}
                    hint={`合计 ${conn.tokens.toLocaleString('zh-CN')} Token`}
                  />
                  <MetricBox
                    label="最近探测"
                    value={
                      conn.testStatus === 'PASS'
                        ? '通过'
                        : conn.testStatus === 'FAIL'
                          ? '失败'
                          : '未测'
                    }
                    hint={conn.lastTestedAt ? fmtTime(conn.lastTestedAt) : '暂无探测记录'}
                    tone={
                      conn.testStatus === 'FAIL'
                        ? 'warn'
                        : conn.testStatus === 'PASS'
                          ? 'ok'
                          : 'muted'
                    }
                  />
                </div>
                {errorKinds.length > 0 ? (
                  <div className="space-y-1 rounded-md border border-line-container/70 bg-muted/15 px-2.5 py-2">
                    <div className="text-size-badge font-medium text-foreground">错误构成</div>
                    {errorKinds.map(([label, count, tone]) => (
                      <div key={label} className="flex items-center gap-2 text-size-badge">
                        <span className="w-9 shrink-0 text-muted-foreground">{label}</span>
                        <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted/60">
                          <span
                            className={cn('block h-full rounded-full', tone)}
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
                  <div className="rounded-md border border-destructive/25 bg-destructive/[0.05] px-2.5 py-1.5">
                    <div className="text-size-badge font-medium text-danger-text">
                      最近错误
                      {conn.lastHttpStatus ? `（HTTP ${conn.lastHttpStatus}）` : ''}
                    </div>
                    <p className="mt-0.5 break-words text-size-badge leading-relaxed text-muted-foreground">
                      {conn.lastError}
                    </p>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="rounded-md border border-line-container bg-muted/20 px-2.5 py-2 text-size-badge text-muted-foreground">
                当前窗口连通性明细中没有匹配到该模型，可能调用已按网关/上游模型别名归并，详见调用日志。
              </div>
            )}
          </section>
        </div>

        <footer className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-line-container px-3 py-2">
          {recentActions.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="inline-flex items-center gap-0.5 rounded-md border border-line-container px-2 py-1 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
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

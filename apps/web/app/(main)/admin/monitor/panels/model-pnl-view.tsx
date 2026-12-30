// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 模型成本利润实时监控(/admin/monitor/panels?view=pnl)。
 * 数据面:GET /api/admin/ai-pricing/live(5s 轮询),与监控面板/数据大屏同页切换。
 * 口径分三账:Node 中转计费实收/成本、ai-service 网关上游成本、媒体实收/成本。
 */
import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  Activity,
  AlertTriangle,
  Coins,
  Download,
  Image as ImageIcon,
  MessageSquare,
  Pause,
  Pin,
  Play,
  RefreshCw,
  Server,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { ArrowUpRight, ChevronDown, Maximize2, Minimize2 } from '@/components/icons/lucide-safe'

import { fetchApi } from '@/lib/api'
import { unwrapApiResult } from '@/lib/api-result'
import { Loading, Button, SelectableChip, NativeSelect } from '@ihui/ui-react'
import { Tooltip } from '@ihui/ui-react/tooltip'
import { formatPrice, toFriendlyOr } from '@ihui/shared/utils'
import { cn } from '@/lib/utils'
import { AdminTable } from '@/components/common/AdminTable'
import {
  ConnectivityAnalysisPanel,
  InsightsPanel,
  LivePulse,
  MonitorBeam,
  MonitorTechIcon,
  MultiplierAnalysisPanel,
  TableFilterBar,
  TableFilterChip,
  matchesModelQuery,
  type LiveConnectivityReport,
  type LiveMonitorInsight,
  type LiveMultiplierAnalysis,
  type LiveProfitComparison,
} from './model-monitor-extra'
import { ModelDetailDrawer } from './model-detail-drawer'

const fmtYuan = (cents: number) => {
  if (!cents || Number.isNaN(cents)) return '¥0.00'
  const yuan = cents / 100
  // 模型采购成本常低于 1 分钱，沿用两位小数会把真实成本四舍五入成 ¥0.00，
  // 与正实收并列时看起来像“没有成本/算错了”；1 元以下统一保留最多 6 位并去尾零，
  // 保证实收 / 成本 / 毛利三张卡在页面上能直接勾稽。
  if (Math.abs(yuan) < 1) {
    const text = yuan
      .toFixed(6)
      .replace(/(\.\d*?[1-9])0+$/, '$1')
      .replace(/\.0+$/, '')
    return `¥${text}`
  }
  return `¥${formatPrice(cents)}`
}
const fmtPct = (v: number) => `${(v * 100).toFixed(1)}%`
const fmtTokenShort = (value: number) => {
  if (!Number.isFinite(value) || value <= 0) return '0'
  if (value >= 100_000_000) return `${(value / 100_000_000).toFixed(2)}亿`
  if (value >= 10_000) return `${(value / 10_000).toFixed(2)}万`
  return Math.round(value).toLocaleString('zh-CN')
}
const fmtLatencyShort = (ms: number | null) => {
  if (ms === null || !Number.isFinite(ms)) return '—'
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${Math.round(ms)}ms`
}
type TFn = (key: string, values?: Record<string, string | number>) => string
const fmtComparePct = (t: TFn, v: number | null) => {
  if (v === null || !Number.isFinite(v)) return t('noBase')
  const pct = v * 100
  const abs = Math.abs(pct)
  const digits = abs >= 99.9 && abs < 100 ? 2 : 1
  return t('vsPrevPct', { value: `${pct >= 0 ? '+' : ''}${pct.toFixed(digits)}%` })
}
const fmtCompareYuan = (t: TFn, cents: number) =>
  t('vsPrevYuan', { value: `${cents >= 0 ? '+' : '-'}${fmtYuan(Math.abs(cents))}` })

type LiveWindow = '1h' | 'today' | '24h' | '7d' | '30d'

interface LiveProfitModelRow {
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
  realCostCalls?: number
  realCostCents?: number
  realCostedRevenueCents?: number
}

interface LiveProfitTrendPoint {
  bucket: string
  revenueCents: number
  costedRevenueCents: number
  costCents: number
  profitCents: number
  gatewayCostCents: number
}

interface LiveProfitMinutePoint {
  bucket: string
  calls: number
  revenueCents: number
  costCents: number
  profitCents: number
}

interface LiveInternalComputeSummary {
  calls: number
  costedCalls: number
  unknownCostCalls: number
  zeroUsageCalls?: number
  costCents: number
  llmCalls: number
  llmCostCents: number
  gatewayCalls: number
  gatewayCostCents: number
  mediaCalls: number
  mediaCostCents: number
}

interface LiveReconciliationCheck {
  key: string
  label: string
  ok: boolean
  expected: number
  actual: number
  diff: number
}

interface LiveReconciliation {
  ok: boolean
  checkedAt: string
  checks: LiveReconciliationCheck[]
  anomalies: string[]
}

interface LiveProfitReport {
  generatedAt: string
  window: LiveWindow
  since: string
  until: string
  summary: {
    calls: number
    costedCalls: number
    revenueCalls: number
    revenueCostedCalls: number
    revenueCents: number
    costedRevenueCents: number
    costCents: number
    profitCents: number
    margin: number
    costCoverage: number
    revenueCostCoverage: number
    gapRevenueCents: number
    gatewayCalls: number
    gatewayCostedCalls: number
    gatewayUnknownCostCalls: number
    gatewayCostCents: number
    mediaCalls: number
    mediaRevenueCents: number
    mediaCostCents: number
    mediaProfitCents: number
    consumerCalls: number
    consumerRevenueCents: number
    consumerCostCents: number
    consumerProfitCents: number
    consumerUnknownCostCalls: number
    negativeModels: number
    unknownCostCalls: number
    refundedCalls: number
    refundedRevenueCents: number
    refundedCostCents: number
    realCostCalls?: number
    realCostCents?: number
    realCostedRevenueCents?: number
    realProfitCents?: number
    realMargin?: number
    realCostCoverage?: number
    realRevenueCostCoverage?: number
    referenceCostCalls?: number
    referenceCostCents?: number
    referenceCostedRevenueCents?: number
    referenceProfitCents?: number
  }
  /** 内部自用/开发算力单独成账（管理员、开发测试账号），与对外经营口径隔离 */
  internalCompute: LiveInternalComputeSummary
  comparison: LiveProfitComparison
  multiplierAnalysis: LiveMultiplierAnalysis
  connectivity: LiveConnectivityReport
  /** 全部大模型调用口径（含内部自用/测试），用于补齐全量观测，不混入对外经营账本 */
  allTraffic?: LiveConnectivityReport
  insights: LiveMonitorInsight[]
  rows: LiveProfitModelRow[]
  rowsTotal: number
  realtimeTrend: LiveProfitMinutePoint[]
  trend: LiveProfitTrendPoint[]
  /** 实时接口自带的数据对账结果（恒等式校验） */
  reconciliation?: LiveReconciliation
}

const WINDOWS: Array<{ key: LiveWindow; labelKey: string }> = [
  { key: '1h', labelKey: 'window1hShort' },
  { key: 'today', labelKey: 'windowTodayShort' },
  { key: '24h', labelKey: 'window24hShort' },
  { key: '7d', labelKey: 'window7dShort' },
  { key: '30d', labelKey: 'window30dShort' },
]

const WINDOW_LABEL_KEY: Record<LiveWindow, string> = {
  '1h': 'window1hLong',
  today: 'windowTodayLong',
  '24h': 'window24hLong',
  '7d': 'window7dLong',
  '30d': 'window30dLong',
}

function localDateStamp(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function isLiveWindow(value: string | null): value is LiveWindow {
  return value === '1h' || value === 'today' || value === '24h' || value === '7d' || value === '30d'
}

function readWindowFromLocation(): LiveWindow | null {
  if (typeof window === 'undefined') return null
  const value = new URLSearchParams(window.location.search).get('window')
  return isLiveWindow(value) ? value : null
}

function writeWindowToLocation(next: LiveWindow): void {
  if (typeof window === 'undefined') return
  const url = new URL(window.location.href)
  if (url.searchParams.get('window') === next) return
  url.searchParams.set('window', next)
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
}

function fmtDateTime(iso: string | undefined): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso))
}

const SOURCE_KEY: Record<LiveProfitModelRow['source'], string> = {
  relay: 'srcRelay',
  gateway: 'srcGateway',
  media: 'srcMedia',
}
const sourceLabel = (t: TFn, source: LiveProfitModelRow['source']) => t(SOURCE_KEY[source])

function isLossRow(r: LiveProfitModelRow): boolean {
  return (
    r.source !== 'gateway' &&
    (r.realCostCalls ?? 0) > 0 &&
    (r.realCostedRevenueCents ?? 0) - (r.realCostCents ?? 0) < 0
  )
}

function isReferenceCostRow(r: LiveProfitModelRow): boolean {
  return r.source !== 'gateway' && r.realCost === false
}

function rowCostGap(r: LiveProfitModelRow): number {
  return Math.max(0, r.calls - r.costedCalls)
}

function isCostUnknownRow(r: LiveProfitModelRow): boolean {
  return (
    rowCostGap(r) > 0 ||
    (r.source !== 'gateway' && r.revenueCents > 0 && r.costedRevenueCents < r.revenueCents)
  )
}

function needsCostAttention(r: LiveProfitModelRow): boolean {
  return isLossRow(r) || isCostUnknownRow(r)
}

function modelKey(model: string): string {
  return model.trim().toLowerCase()
}

function modelTail(model: string): string {
  const key = modelKey(model)
  const idx = key.lastIndexOf('/')
  return idx >= 0 ? key.slice(idx + 1) : key
}

/** 先在完整名中匹配；仅在尾名唯一命中时才按尾名兜底，避免跨供应商同名误配。 */
function findModelRow<T extends { model: string }>(
  rows: T[],
  model: string,
  prefer?: (row: T) => boolean,
): T | undefined {
  const exact = rows.filter((r) => modelKey(r.model) === modelKey(model))
  if (exact.length > 0) return (prefer ? exact.find(prefer) : undefined) ?? exact[0]
  const tail = modelTail(model)
  const tailMatches = rows.filter((r) => modelTail(r.model) === tail)
  if (tailMatches.length !== 1) return undefined
  return prefer && !prefer(tailMatches[0]!) ? undefined : tailMatches[0]
}

function fmtClock(iso: string | undefined): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(iso))
}

const KPI_ACCENT_CLS = {
  default: 'via-info/60',
  ok: 'via-success/60',
  warn: 'via-warning/60',
  bad: 'via-danger/60',
} as const

function KpiCard(props: {
  label: string
  value: string
  hint: string
  icon: React.ReactNode
  tone?: 'default' | 'ok' | 'warn' | 'bad'
}) {
  const toneCls =
    props.tone === 'ok'
      ? 'text-success-text'
      : props.tone === 'warn'
        ? 'text-warning-text'
        : props.tone === 'bad'
          ? 'text-danger-text'
          : 'text-foreground'
  const iconTone =
    props.tone === 'ok'
      ? 'success'
      : props.tone === 'warn'
        ? 'warning'
        : props.tone === 'bad'
          ? 'danger'
          : 'info'
  return (
    <div className="group relative min-w-0 overflow-hidden bg-shell-panel px-3 py-2.5 transition-colors duration-300 hover:bg-muted/20">
      <span
        aria-hidden="true"
        className={cn(
          'quant-live-accent-pulse pointer-events-none absolute inset-x-0 top-0  bg-gradient-to-r from-transparent to-transparent opacity-60 transition-opacity duration-500 group-hover:opacity-100',
          KPI_ACCENT_CLS[props.tone ?? 'default'],
        )}
      />
      <div className="flex items-center gap-2 text-size-badge text-muted-foreground">
        <MonitorTechIcon tone={iconTone} size="xs">
          {props.icon}
        </MonitorTechIcon>
        <span className="truncate">{props.label}</span>
      </div>
      <div
        className={cn(
          'mt-1 truncate text-heading font-semibold leading-tight tabular-nums',
          toneCls,
        )}
      >
        {props.value}
      </div>
      <div
        className="mt-1 text-size-badge leading-4 text-muted-foreground [overflow-wrap:anywhere]"
        data-tooltip={props.hint}
      >
        {props.hint}
      </div>
    </div>
  )
}

function SecondaryMetric(props: {
  label: string
  value: string
  hint: string
  icon: React.ReactNode
  tone?: 'default' | 'ok' | 'warn' | 'bad'
}) {
  const toneCls =
    props.tone === 'ok'
      ? 'text-success-text'
      : props.tone === 'warn'
        ? 'text-warning-text'
        : props.tone === 'bad'
          ? 'text-danger-text'
          : 'text-foreground'
  const iconTone =
    props.tone === 'ok'
      ? 'success'
      : props.tone === 'warn'
        ? 'warning'
        : props.tone === 'bad'
          ? 'danger'
          : 'info'
  return (
    <div className="group relative min-w-0 overflow-hidden bg-shell-panel px-3 py-2 transition-colors duration-300 hover:bg-muted/20">
      <span
        aria-hidden="true"
        className={cn(
          'quant-live-accent-pulse pointer-events-none absolute inset-x-0 top-0  bg-gradient-to-r from-transparent to-transparent opacity-50 transition-opacity duration-500 group-hover:opacity-100',
          KPI_ACCENT_CLS[props.tone ?? 'default'],
        )}
      />
      <div className="flex items-center gap-2 text-size-badge text-muted-foreground">
        <MonitorTechIcon tone={iconTone} size="xs">
          {props.icon}
        </MonitorTechIcon>
        <span className="truncate">{props.label}</span>
      </div>
      <div className="mt-0.5 flex min-w-0 flex-wrap items-baseline gap-x-1.5">
        <span className={cn('shrink-0 text-label font-semibold tabular-nums', toneCls)}>
          {props.value}
        </span>
        <span
          className="min-w-0 text-size-badge leading-4 text-muted-foreground [overflow-wrap:anywhere]"
          data-tooltip={props.hint}
        >
          {props.hint}
        </span>
      </div>
    </div>
  )
}

/** 全量大模型调用概览：补齐内部自用/测试调用的调用量、Token、延迟、错误与成本，不改对外经营账本口径。 */
function AllTrafficOverview({
  report,
  allCostCents,
  externalCostCents,
  allCostedCalls,
  allCostableCalls,
  zeroUsageCalls,
  onOpenModels,
}: {
  report: LiveConnectivityReport
  allCostCents: number
  externalCostCents: number
  allCostedCalls: number
  allCostableCalls: number
  zeroUsageCalls: number
  onOpenModels: () => void
}) {
  const t = useTranslations('admin.modelPnlView') as unknown as TFn
  const s = report.summary
  const ratedErrorRate = s.ratedErrorRate ?? s.errorRate
  const ratedErrors = s.ratedErrors ?? s.errors
  const ratedCalls = s.ratedCalls ?? s.calls
  const testCalls = s.testCalls ?? 0
  const successRate = ratedErrorRate === null ? null : 1 - ratedErrorRate
  const external = s.externalCalls ?? s.calls
  const internal = s.internalCalls ?? 0
  const internalSuccess = s.internal?.successCalls ?? 0
  const tokens = s.tokens > 0 ? s.tokens : s.promptTokens + s.completionTokens
  const breakdown = s.errorBreakdown
  return (
    <section className="overflow-hidden rounded-xl border border-line-container bg-shell-panel">
      <div className="flex flex-wrap items-center gap-2 px-3 py-1.5">
        <MonitorTechIcon tone="info" size="sm">
          <Activity />
        </MonitorTechIcon>
        <h2 className="text-label font-medium text-foreground">{t('overviewTitle')}</h2>
        <span className="hidden text-size-badge text-muted-foreground sm:inline">
          {t('overviewSub')}
        </span>
        <span className="inline-flex items-center rounded-md bg-info/[0.06] px-1.5 py-0.5 text-size-badge tabular-nums text-info-text">
          {t('overviewSplit', { external, internal, success: internalSuccess })}
        </span>
        <Button
          variant="bare"
          type="button"
          onClick={onOpenModels}
          className="ml-auto inline-flex items-center gap-1 rounded-md border border-line-container px-1.5 py-0.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {t('overviewOpenDetail')}
        </Button>
      </div>
      <div className="grid gap-[calc(var(--spacing-2xs)_-_1px)] border-t border-line-container bg-line-container/70 [grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr))]">
        <SecondaryMetric
          label={t('overviewCalls')}
          value={`${s.calls.toLocaleString('zh-CN')} 次`}
          hint={t('overviewCallsHint', {
            success: s.successCalls,
            errors: s.errors,
            test: testCalls > 0 ? t('overviewTestSuffix', { test: testCalls }) : '',
          })}
          icon={<Activity className="h-3.5 w-3.5" />}
        />
        <SecondaryMetric
          label={t('overviewSuccess')}
          value={successRate === null ? '—' : fmtPct(successRate)}
          hint={t('overviewSuccessHint', {
            rated: ratedCalls,
            test: testCalls,
            rate: ratedErrorRate === null ? '—' : fmtPct(ratedErrorRate),
            errors: ratedErrors,
            retryable: s.retryableErrors,
          })}
          icon={<ShieldCheck className="h-3.5 w-3.5" />}
          tone={
            successRate === null
              ? 'default'
              : successRate >= 0.95
                ? 'ok'
                : successRate >= 0.8
                  ? 'warn'
                  : 'bad'
          }
        />
        <SecondaryMetric
          label={t('overviewErrors')}
          value={`${s.errors.toLocaleString('zh-CN')} 次`}
          hint={t('overviewErrorsHint', {
            auth: breakdown.auth,
            rateLimit: breakdown.rateLimit,
            server: breakdown.server,
            timeout: breakdown.timeout,
            other: breakdown.client + breakdown.other,
          })}
          icon={<AlertTriangle className="h-3.5 w-3.5" />}
          tone={s.errors > 0 ? 'warn' : 'default'}
        />
        <SecondaryMetric
          label={t('overviewCost')}
          value={fmtYuan(allCostCents)}
          hint={t('overviewCostHint', {
            external: fmtYuan(externalCostCents),
            internal: fmtYuan(Math.max(0, allCostCents - externalCostCents)),
            costed: allCostedCalls,
            calls: allCostableCalls,
            zero: zeroUsageCalls,
          })}
          icon={<Wallet className="h-3.5 w-3.5" />}
          tone="warn"
        />
        <SecondaryMetric
          label={t('overviewTokens')}
          value={`${fmtTokenShort(tokens)} Token`}
          hint={t('overviewTokensHint', {
            prompt: fmtTokenShort(s.promptTokens),
            completion: fmtTokenShort(s.completionTokens),
          })}
          icon={<MessageSquare className="h-3.5 w-3.5" />}
        />
        <SecondaryMetric
          label={t('overviewLatency')}
          value={fmtLatencyShort(s.avgLatencyMs)}
          hint={t('overviewLatencyHint', {
            p95: fmtLatencyShort(s.p95LatencyMs),
            ttft: fmtLatencyShort(s.ttftP95Ms),
          })}
          icon={<TrendingUp className="h-3.5 w-3.5" />}
        />
        <SecondaryMetric
          label={t('overviewModels')}
          value={`${s.activeModels} 个`}
          hint={t('overviewModelsHint', {
            errors: s.errorModels,
            degraded: s.degradedModels,
          })}
          icon={<Server className="h-3.5 w-3.5" />}
          tone={s.errorModels > 0 ? 'warn' : 'default'}
        />
        <SecondaryMetric
          label={t('overviewThroughput')}
          value={`${s.realtime1m.tps.toFixed(2)} TPS`}
          hint={t('overviewThroughputHint', {
            calls: s.realtime1m.calls,
            tokens: fmtTokenShort(s.realtime1m.tokens),
            qps: s.realtime1m.qps.toFixed(2),
            rpm: s.realtime1m.rpm.toFixed(1),
          })}
          icon={<Activity className="h-3.5 w-3.5" />}
        />
      </div>
    </section>
  )
}

function fmtAxisYuan(cents: number, t: TFn): string {
  const yuan = cents / 100
  const abs = Math.abs(yuan)
  if (abs >= 10000) return `¥${(yuan / 10000).toFixed(1)}${t('unitWan')}`
  if (abs >= 100) return `¥${Math.round(yuan).toLocaleString('zh-CN')}`
  const digits = abs < 10 ? 2 : 1
  return `¥${yuan.toFixed(digits).replace(/\.?0+$/, '')}`
}

function PnlTrendSparkline({
  trend,
  profitCents,
}: {
  trend: LiveProfitTrendPoint[]
  profitCents: number
}) {
  if (trend.length < 2) return null
  const values = trend.map((p) => p.profitCents)
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = max - min || 1
  const points = values
    .map((v, i) => `${(i / (values.length - 1)) * 56},${13 - ((v - min) / span) * 12}`)
    .join(' ')
  const lastValue = values[values.length - 1] ?? min
  const lastY = 13 - ((lastValue - min) / span) * 12
  return (
    <svg
      width="56"
      height="14"
      viewBox="0 0 56 14"
      className={cn(
        'hidden shrink-0 overflow-visible sm:block',
        profitCents >= 0 ? 'text-success-text' : 'text-danger-text',
      )}
      aria-hidden="true"
    >
      <polygon points={`0,14 ${points} 56,14`} fill="currentColor" opacity="0.1" />
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="55" cy={lastY} r="1.8" fill="currentColor" className="quant-live-blip" />
    </svg>
  )
}

function PnlTrendChart({
  trend,
  profitCents,
}: {
  trend: LiveProfitTrendPoint[]
  profitCents: number
}) {
  const width = 960
  const height = 240
  const t = useTranslations('admin.modelPnlView') as unknown as TFn
  const padTop = 16
  const padBottom = 34
  const padLeft = 54
  const padRight = 14
  const values = trend.flatMap((p) => [
    p.revenueCents,
    p.costCents,
    p.profitCents,
    p.gatewayCostCents,
  ])
  const maxV = Math.max(1, 0, ...values)
  const minV = Math.min(0, ...values)
  const span = maxV - minV || 1
  const xOf = (i: number) =>
    trend.length <= 1
      ? padLeft + (width - padLeft - padRight) / 2
      : padLeft + (i * (width - padLeft - padRight)) / (trend.length - 1)
  const yOf = (v: number) => padTop + ((maxV - v) / span) * (height - padTop - padBottom)
  const pointsOf = (pick: (p: LiveProfitTrendPoint) => number) =>
    trend.map((p, i) => `${xOf(i)},${yOf(pick(p))}`).join(' ')
  const tickIdx = new Set<number>()
  if (trend.length > 0) {
    tickIdx.add(0)
    tickIdx.add(trend.length - 1)
    tickIdx.add(Math.floor((trend.length - 1) / 2))
    if (trend.length > 8) {
      tickIdx.add(Math.floor((trend.length - 1) / 4))
      tickIdx.add(Math.floor(((trend.length - 1) * 3) / 5))
    }
  }
  const yTickValues = Array.from(
    new Set([maxV, (maxV + minV) / 2, minV, ...(minV < 0 && maxV > 0 ? [0] : [])]),
  ).sort((a, b) => b - a)
  const profitTone = profitCents >= 0 ? 'text-success-text' : 'text-danger-text'
  const profitPoints = pointsOf((p) => p.profitCents)
  const profitPath = trend
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i)} ${yOf(p.profitCents)}`)
    .join(' ')
  const zeroY = yOf(0)
  const lastIdx = trend.length - 1
  const lastPoint = lastIdx >= 0 ? trend[lastIdx] : undefined
  const areaId = React.useId().replace(/:/g, '')
  const legend: Array<{ label: string; swatch?: string; dashed?: boolean }> = [
    { label: t('legendRevenue'), swatch: 'bg-info-text' },
    { label: t('legendCost'), swatch: 'bg-warning-text' },
    { label: t('legendProfit'), swatch: profitCents >= 0 ? 'bg-success-text' : 'bg-danger-text' },
    { label: t('legendGatewayCost'), dashed: true },
  ]
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-size-badge text-muted-foreground">
        {legend.map((l) => (
          <span key={l.label} className="inline-flex items-center gap-1.5">
            <span
              className={cn(
                l.dashed ? 'w-4  border-dashed ' : cn('h-0.5 w-4 rounded-xs', l.swatch),
              )}
            />
            {l.label}
          </span>
        ))}
      </div>
      {/* 轻量 SVG 折线:零第三方图表依赖,随大屏 5s 轮询重绘 */}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-56 w-full overflow-visible"
        role="img"
        aria-label={t('trendAria')}
      >
        <defs>
          <linearGradient id={`${areaId}-sweep`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity={0} />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity={0.18} />
          </linearGradient>
        </defs>
        {Array.from(tickIdx).map((i) => (
          <line
            key={`v-${i}`}
            x1={xOf(i)}
            x2={xOf(i)}
            y1={padTop}
            y2={height - padBottom}
            className="quant-live-grid-dash stroke-current text-line-container/70"
            strokeWidth={1}
            strokeDasharray="3 5"
          />
        ))}
        {yTickValues.map((v) => (
          <g key={v}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={yOf(v)}
              y2={yOf(v)}
              className={cn(
                'stroke-current',
                v === 0 ? 'text-muted-foreground/50' : 'text-line-container',
              )}
              strokeWidth={1}
              strokeDasharray={v === 0 ? '4 4' : undefined}
            />
            <text
              x={padLeft - 8}
              y={yOf(v) + 3}
              textAnchor="end"
              className="fill-current text-muted-foreground tabular-nums text-size-badge"
            >
              {fmtAxisYuan(v, t)}
            </text>
          </g>
        ))}
        {lastPoint ? (
          <g className={profitTone}>
            <defs>
              <linearGradient id={areaId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="currentColor" stopOpacity={0.22} />
                <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
              </linearGradient>
            </defs>
            <polygon
              points={`${profitPoints} ${xOf(lastIdx)},${zeroY} ${xOf(0)},${zeroY}`}
              fill={`url(#${areaId})`}
              className="quant-live-area-breathe"
            />
          </g>
        ) : null}
        {lastPoint ? (
          <g className={profitTone} aria-hidden="true">
            <defs>
              <linearGradient id={`${areaId}-beam`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="currentColor" stopOpacity={0.18} />
                <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
              </linearGradient>
            </defs>
            <rect
              x={xOf(lastIdx) - 8}
              y={padTop}
              width={16}
              height={height - padTop - padBottom}
              fill={`url(#${areaId}-beam)`}
              className="quant-live-area-breathe"
            />
            <line
              x1={xOf(lastIdx)}
              x2={xOf(lastIdx)}
              y1={padTop}
              y2={height - padBottom}
              stroke="currentColor"
              strokeOpacity={0.28}
              strokeWidth={1}
              strokeDasharray="2 4"
              className="quant-live-area-breathe"
            />
          </g>
        ) : null}
        <polyline
          points={pointsOf((p) => p.revenueCents)}
          fill="none"
          className="stroke-current text-info-text"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polyline
          points={pointsOf((p) => p.costCents)}
          fill="none"
          className="stroke-current text-warning-text"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polyline
          points={pointsOf((p) => p.gatewayCostCents)}
          fill="none"
          className="stroke-current text-muted-foreground"
          strokeWidth={1.5}
          strokeDasharray="5 4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {trend.length > 1 ? (
          <g className={cn('quant-live-flow-tracer', profitTone)} aria-hidden="true">
            <animateMotion path={profitPath} dur="6.4s" repeatCount="indefinite" />
            <circle r={7} fill="currentColor" fillOpacity={0.16} />
            <circle r={2.3} fill="#fff" stroke="currentColor" strokeWidth={1.4} />
          </g>
        ) : null}
        <g className={profitTone}>
          <polyline
            points={profitPoints}
            fill="none"
            stroke="currentColor"
            strokeWidth={7}
            strokeOpacity={0.12}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points={profitPoints}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="quant-live-profit-line"
          />
          <polyline
            points={profitPoints}
            fill="none"
            stroke="#fff"
            strokeOpacity={0.92}
            strokeWidth={1.3}
            strokeDasharray="3 21"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="quant-live-dash"
          />
        </g>
        {trend.map((p, i) => (
          <Tooltip
            key={`${p.bucket}-dot-${i}`}
            content={t('pointTitle', {
              bucket: p.bucket,
              revenue: fmtYuan(p.revenueCents),
              cost: fmtYuan(p.costCents),
              profit: fmtYuan(p.profitCents),
            })}
          >
            <circle
              cx={xOf(i)}
              cy={yOf(p.profitCents)}
              r={2.4}
              className={cn('fill-current', profitTone)}
            />
          </Tooltip>
        ))}
        {lastPoint ? (
          <g className={profitTone}>
            <circle
              cx={xOf(lastIdx)}
              cy={yOf(lastPoint.profitCents)}
              r={8}
              fill="currentColor"
              fillOpacity={0.28}
              className="quant-live-point-halo"
            />
            <circle
              cx={xOf(lastIdx)}
              cy={yOf(lastPoint.profitCents)}
              r={3.4}
              fill="currentColor"
              stroke="#fff"
              strokeWidth={1.4}
            />
          </g>
        ) : null}
        <g className="fill-current text-muted-foreground text-size-badge">
          {trend.map((p, i) =>
            tickIdx.has(i) ? (
              <text
                key={`${p.bucket}-${i}`}
                x={xOf(i)}
                y={height - 8}
                textAnchor={i === 0 ? 'start' : i === trend.length - 1 ? 'end' : 'middle'}
                className={i === lastIdx ? 'fill-current font-semibold text-info-text' : undefined}
              >
                {p.bucket}
              </text>
            ) : null,
          )}
        </g>
        {trend.length > 0 ? (
          <g aria-hidden="true" className="quant-live-chart-sweep">
            <rect
              x={padLeft - 28}
              y={padTop}
              width={28}
              height={height - padTop - padBottom}
              fill={`url(#${areaId}-sweep)`}
            />
            <line
              x1={padLeft}
              x2={padLeft}
              y1={padTop}
              y2={height - padBottom}
              stroke="#fff"
              strokeOpacity={0.55}
              strokeWidth={1.1}
            />
          </g>
        ) : null}
      </svg>
    </div>
  )
}
function BusinessFunnel({
  profit,
  connectivity,
}: {
  profit: LiveProfitReport
  connectivity: LiveConnectivityReport
}) {
  const t = useTranslations('admin.modelPnlView') as unknown as TFn
  const [collapsed, setCollapsed] = React.useState(false)
  const s = profit.summary
  const conn = connectivity.summary
  const total = Math.max(conn.calls, s.calls + conn.errors)
  const relayCalls = Math.max(0, s.calls - s.mediaCalls)
  const costCoverage = s.calls > 0 ? s.costedCalls / s.calls : 0
  const costedUnknown = Math.max(0, s.calls - s.costedCalls)
  const steps: Array<{
    key: string
    label: string
    value: number
    sub: string
    tone: 'info' | 'success' | 'warning' | 'danger'
    width: number
  }> = [
    {
      key: 'total',
      label: t('stepTotal'),
      value: total,
      sub: t('stepTotalSub', {
        success: conn.successCalls,
        errors: conn.errors,
        rate: conn.errorRate === null ? '' : t('errRateSuffix', { rate: fmtPct(conn.errorRate) }),
      }),
      tone: 'info',
      width: 100,
    },
    {
      key: 'booked',
      label: t('stepBooked'),
      value: s.calls,
      sub: t('stepBookedSub', {
        relay: relayCalls,
        gateway: s.gatewayCalls > 0 ? t('gatewayCallsSuffix', { calls: s.gatewayCalls }) : '',
        media: s.mediaCalls > 0 ? t('mediaCallsSuffix', { calls: s.mediaCalls }) : '',
      }),
      tone: 'info',
      width: total > 0 ? Math.max(3, (s.calls / total) * 100) : 0,
    },
    {
      key: 'revenue',
      label: t('stepRevenue'),
      value: s.revenueCalls,
      sub: t('stepRevenueSub', {
        ratio: relayCalls > 0 ? fmtPct(s.revenueCalls / relayCalls) : '—',
        revenue: fmtYuan(s.revenueCents),
      }),
      tone: 'success',
      width: s.calls > 0 ? Math.max(2, (s.revenueCalls / s.calls) * 100) : 0,
    },
    {
      key: 'costed',
      label: t('stepCosted'),
      value: s.costedCalls,
      sub: t('stepCostedSub', { coverage: fmtPct(costCoverage), pending: costedUnknown }),
      tone: costCoverage >= 0.9 ? 'success' : costCoverage >= 0.5 ? 'warning' : 'danger',
      width: s.calls > 0 ? Math.max(2, (s.costedCalls / s.calls) * 100) : 0,
    },
  ]
  const barTone: Record<string, string> = {
    info: 'bg-info/55',
    success: 'bg-success/55',
    warning: 'bg-warning/60',
    danger: 'bg-destructive/60',
  }
  const textTone: Record<string, string> = {
    info: 'text-info-text',
    success: 'text-success-text',
    warning: 'text-warning-text',
    danger: 'text-danger-text',
  }
  return (
    <section
      aria-label={t('funnelAria')}
      className="group relative overflow-hidden rounded-xl border border-line-container bg-shell-panel px-3 py-2 transition-colors duration-300 hover:border-line-container-strong"
    >
      <MonitorBeam delay="-2.3s" />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <MonitorTechIcon tone="info" size="xs">
          <TrendingUp />
        </MonitorTechIcon>
        <h2 className="text-size-caption font-medium text-foreground">{t('funnelTitle')}</h2>
        <span className="text-size-badge text-muted-foreground">
          {t('funnelDesc', {
            total,
            internalCalls: profit.internalCompute.calls,
            internalCost: fmtYuan(profit.internalCompute.costCents),
          })}
        </span>
        {s.refundedCalls > 0 ? (
          <span className="inline-flex items-center rounded-md bg-warning/10 px-1.5 py-[calc(var(--spacing-2xs)_-_1px)] text-size-badge text-warning-text">
            {t('funnelRefundedBadge', {
              calls: s.refundedCalls,
              revenue: fmtYuan(s.refundedRevenueCents),
            })}
          </span>
        ) : (
          <span className="text-size-badge text-muted-foreground">{t('funnelRefundNote')}</span>
        )}
        <Button
          variant="bare"
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          className="ml-auto inline-flex items-center gap-1 rounded-md border border-line-container px-1.5 py-0.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {collapsed ? t('expandModule') : t('collapseModule')}
          <ChevronDown className={cn('h-3 w-3 transition-transform', !collapsed && 'rotate-180')} />
        </Button>
      </div>
      {collapsed ? null : (
        <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-4">
          {steps.map((step, idx) => (
            <div
              key={step.key}
              className="relative min-w-0 overflow-hidden rounded-md bg-muted/15 px-2.5 py-1.5"
            >
              <div className="flex items-baseline gap-1.5">
                <span className="text-size-badge text-muted-foreground">
                  {idx + 1}. {step.label}
                </span>
                <span
                  className={cn(
                    'ml-auto text-label font-semibold tabular-nums',
                    textTone[step.tone],
                  )}
                >
                  {step.value}
                </span>
                <span className="text-size-badge text-muted-foreground">{t('unitCalls')}</span>
              </div>
              <div
                className="mt-0.5 truncate text-size-badge text-muted-foreground"
                data-tooltip={step.sub}
              >
                {step.sub}
              </div>
              <span className="mt-1 block h-1 overflow-hidden rounded-xs bg-muted/60">
                <span
                  className={cn('quant-live-bar block h-full rounded-xs', barTone[step.tone])}
                  style={{
                    width: `${Math.min(100, step.width)}%`,
                    animationDuration: `${2.4 + idx * 0.4}s`,
                  }}
                />
              </span>
              {idx < steps.length - 1 ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-[7px] top-1/2 z-10 hidden h-3 w-3 -translate-y-1/2 rotate-45 border-r border-t border-line-divider bg-shell-panel xl:block"
                />
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function TrafficScopeCompare({
  allTraffic,
  profit,
}: {
  allTraffic: LiveConnectivityReport
  profit: LiveProfitReport
}) {
  const t = useTranslations('admin.modelPnlView') as unknown as TFn
  const te = useTranslations('admin.modelMonitorExtra') as unknown as TFn
  const s = allTraffic.summary
  const emptyBreakdown = { auth: 0, rateLimit: 0, server: 0, timeout: 0, client: 0, other: 0 }
  const external = s.external ?? {
    calls: s.externalCalls ?? 0,
    successCalls: 0,
    errors: 0,
    errorRate: null,
    retryableErrors: 0,
    tokens: 0,
    promptTokens: 0,
    completionTokens: 0,
    errorBreakdown: emptyBreakdown,
  }
  const internal = s.internal ?? {
    calls: s.internalCalls ?? 0,
    successCalls: 0,
    errors: 0,
    errorRate: null,
    retryableErrors: 0,
    tokens: 0,
    promptTokens: 0,
    completionTokens: 0,
    errorBreakdown: emptyBreakdown,
  }
  const errorKinds: Array<{ key: keyof typeof emptyBreakdown; label: string }> = [
    { key: 'auth', label: te('errAuth') },
    { key: 'rateLimit', label: te('errRateLimit') },
    { key: 'server', label: te('errServer') },
    { key: 'timeout', label: te('errTimeout') },
    { key: 'client', label: te('errClient') },
    { key: 'other', label: te('errOther') },
  ]
  const cards = [
    {
      key: 'external',
      label: t('compareExternal'),
      split: external,
      costCents: profit.summary.costCents + profit.summary.gatewayCostCents,
      tone: 'bg-info/10 text-info-text',
    },
    {
      key: 'internal',
      label: t('compareInternal'),
      split: internal,
      costCents: profit.internalCompute.costCents,
      tone: 'bg-muted text-muted-foreground',
    },
  ]
  return (
    <section className="overflow-hidden rounded-xl border border-line-container bg-shell-panel">
      <div className="flex flex-wrap items-center gap-2 border-b border-line-container px-3 py-1.5">
        <MonitorTechIcon tone="info" size="sm">
          <Server />
        </MonitorTechIcon>
        <h2 className="text-label font-medium text-foreground">{t('compareTitle')}</h2>
        <span className="hidden text-size-badge text-muted-foreground md:inline">
          {t('compareSub')}
        </span>
        <span className="ml-auto text-size-badge text-muted-foreground">
          {t('compareCostNote')}
        </span>
      </div>
      <div className="grid gap-[calc(var(--spacing-2xs)_-_1px)] bg-line-container/70 md:grid-cols-2">
        {cards.map(({ key, label, split, costCents, tone }) => {
          const successRate = split.errorRate === null ? null : 1 - split.errorRate
          const failures = errorKinds.filter(({ key: k }) => split.errorBreakdown[k] > 0)
          return (
            <div key={key} className="bg-shell-panel px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn('rounded-md px-1.5 py-0.5 text-size-badge font-medium', tone)}>
                  {label}
                </span>
                <span className="text-size-badge tabular-nums text-muted-foreground">
                  {t('compareCalls')} {split.calls.toLocaleString('zh-CN')} ·{' '}
                  {t('compareSuccessRate')}{' '}
                  <span className="font-medium text-foreground">
                    {successRate === null ? '—' : fmtPct(successRate)}
                  </span>
                </span>
                <span className="ml-auto text-size-badge tabular-nums text-muted-foreground">
                  {t('compareTokens')} {fmtTokenShort(split.tokens)}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-size-badge">
                <span className="text-muted-foreground">
                  {t('compareCost')}{' '}
                  <span className="font-medium tabular-nums text-foreground">
                    {fmtYuan(costCents)}
                  </span>
                </span>
                <span className="text-muted-foreground">{t('compareFailures')}:</span>
                {failures.length > 0 ? (
                  failures.map(({ key: k, label: kindLabel }) => (
                    <span
                      key={k}
                      className="inline-flex items-center gap-1 rounded bg-warning/10 px-1.5 py-[calc(var(--spacing-2xs)_-_1px)] tabular-nums text-warning-text"
                    >
                      {kindLabel} {split.errorBreakdown[k]}
                    </span>
                  ))
                ) : (
                  <span className="text-muted-foreground">{t('compareNoFailures')}</span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function ReconciliationPanel({ reconciliation }: { reconciliation?: LiveReconciliation }) {
  const t = useTranslations('admin.modelPnlView') as unknown as TFn
  if (!reconciliation) return null
  const failed = reconciliation.checks.filter((c) => !c.ok).length
  return (
    <section
      className={cn(
        'overflow-hidden rounded-xl border bg-shell-panel',
        reconciliation.ok ? 'border-line-container' : 'border-destructive/40',
      )}
    >
      <div className="flex flex-wrap items-center gap-2 px-3 py-1.5">
        <MonitorTechIcon tone={reconciliation.ok ? 'success' : 'danger'} size="sm">
          <ShieldCheck />
        </MonitorTechIcon>
        <h2 className="text-label font-medium text-foreground">{t('reconTitle')}</h2>
        <span
          className={cn(
            'inline-flex items-center rounded-md px-1.5 py-0.5 text-size-badge font-medium',
            reconciliation.ok
              ? 'bg-success/10 text-success-text'
              : 'bg-destructive/10 text-danger-text',
          )}
        >
          {reconciliation.ok
            ? t('reconOk', { count: reconciliation.checks.length })
            : t('reconBad', { count: failed })}
        </span>
        <span className="hidden text-size-badge text-muted-foreground lg:inline">
          {t('reconSub')}
        </span>
        <span className="ml-auto text-size-badge tabular-nums text-muted-foreground">
          {t('reconCheckedAt', { time: fmtClock(reconciliation.checkedAt) })}
        </span>
      </div>
      <div className="flex flex-wrap gap-1 border-t border-line-container bg-muted/10 px-3 py-1.5">
        {reconciliation.checks.map((check) => (
          <span
            key={check.key}
            className={cn(
              'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-size-badge tabular-nums',
              check.ok
                ? 'bg-success/[0.07] text-muted-foreground'
                : 'bg-destructive/10 text-danger-text',
            )}
            data-tooltip={`${t('reconExpected', { value: check.expected })} · ${t('reconActual', { value: check.actual })}`}
          >
            <span
              aria-hidden="true"
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                check.ok ? 'bg-success/70' : 'bg-destructive',
              )}
            />
            {check.label}
            <span className={check.ok ? 'text-success-text' : 'font-medium'}>
              {check.ok ? t('reconItemOk') : t('reconItemBad')}
            </span>
          </span>
        ))}
      </div>
      {reconciliation.anomalies.length > 0 ? (
        <div className="border-t border-destructive/20 bg-destructive/[0.05] px-3 py-1.5 text-size-badge text-danger-text">
          {reconciliation.anomalies.join(' · ')}
        </div>
      ) : null}
    </section>
  )
}

type CostSortKey =
  'default' | 'revenue' | 'cost' | 'profit' | 'calls' | 'margin' | 'coverage' | 'name'
const PIN_STORAGE_KEY = 'ihui-model-pnl-pinned-v1'

export function ModelPnlView({ headerExtra }: { headerExtra?: React.ReactNode }) {
  const t = useTranslations('admin.modelPnlView') as unknown as TFn
  const [win, setWin] = React.useState<LiveWindow>('today')
  const [viewScope, setViewScope] = React.useState<'external' | 'all'>('all')
  const [theater, setTheater] = React.useState(false)
  const [detailCollapsed, setDetailCollapsed] = React.useState(false)
  const [rowQuery, setRowQuery] = React.useState('')
  const [rowScope, setRowScope] = React.useState<
    'all' | 'attention' | 'relay' | 'gateway' | 'media'
  >('all')
  const [sortKey, setSortKey] = React.useState<CostSortKey>('default')
  const [sortDir, setSortDir] = React.useState<'desc' | 'asc'>('desc')
  const [pinned, setPinned] = React.useState<string[]>([])
  const [paused, setPaused] = React.useState(false)
  const [nowTick, setNowTick] = React.useState(() => Date.now())
  const [trendOpen, setTrendOpen] = React.useState(false)
  const [trendMode, setTrendMode] = React.useState<'window' | 'realtime'>('window')
  const [costRowsExpanded, setCostRowsExpanded] = React.useState(false)
  const [selectedModel, setSelectedModel] = React.useState<{
    model: string
    source?: LiveProfitModelRow['source']
  } | null>(null)
  const costRef = React.useRef<HTMLDivElement | null>(null)
  const multRef = React.useRef<HTMLDivElement | null>(null)
  const connRef = React.useRef<HTMLDivElement | null>(null)
  React.useEffect(() => {
    const fromUrl = readWindowFromLocation()
    if (fromUrl) setWin(fromUrl)
    try {
      const raw = window.localStorage.getItem(PIN_STORAGE_KEY)
      if (raw) {
        const parsed: unknown = JSON.parse(raw)
        if (Array.isArray(parsed))
          setPinned(parsed.filter((x): x is string => typeof x === 'string'))
      }
    } catch {
      // 本地置顶偏好不可读时按空列表处理，不影响主数据。
    }
  }, [])
  React.useEffect(() => {
    const timer = window.setInterval(() => setNowTick(Date.now()), 2_000)
    return () => window.clearInterval(timer)
  }, [])
  React.useEffect(() => {
    if (!theater) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTheater(false)
    }
    window.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [theater])
  const changeWindow = React.useCallback((next: LiveWindow) => {
    setWin(next)
    setSelectedModel(null)
    writeWindowToLocation(next)
  }, [])
  React.useEffect(() => {
    const prev = document.title
    document.title = t('docTitle')
    return () => {
      document.title = prev
    }
  }, [t])
  const query = useQuery({
    queryKey: ['admin-model-pnl', win],
    queryFn: async ({ signal }) => {
      const r = await fetchApi<LiveProfitReport>(`/api/admin/ai-pricing/live?window=${win}`, {
        signal,
      })
      return unwrapApiResult(r)
    },
    refetchInterval: paused ? false : 5_000,
    // 后台标签页/切走后仍保持轮询，避免回到大屏时停留在旧快照并误报“数据滞后”。
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: 'always',
    staleTime: 0,
  })
  const data = query.data
  const s = data?.summary
  const cmp = data?.comparison
  const negative = s ? s.profitCents < 0 : false
  const fullCoverageTone: 'default' | 'ok' | 'warn' | 'bad' =
    !s || s.calls <= 0
      ? 'default'
      : s.costCoverage >= 0.9
        ? 'ok'
        : s.costCoverage >= 0.5
          ? 'warn'
          : 'bad'
  const costRows = data?.rows ?? []
  const costAttentionCount = costRows.filter(needsCostAttention).length
  const costSourceCounts: Record<LiveProfitModelRow['source'], number> = {
    relay: 0,
    gateway: 0,
    media: 0,
  }
  for (const row of costRows) costSourceCounts[row.source] += 1
  const visibleCostRows = costRows.filter((r) => {
    if (!matchesModelQuery(rowQuery, [r.model, sourceLabel(t, r.source)])) return false
    if (rowScope === 'attention') return needsCostAttention(r)
    if (rowScope === 'all') return true
    return r.source === rowScope
  })
  const sortValue = (r: LiveProfitModelRow): number | string => {
    switch (sortKey) {
      case 'revenue':
        return r.revenueCents
      case 'cost':
        return r.costCents
      case 'profit':
        return r.profitCents ?? Number.NEGATIVE_INFINITY
      case 'calls':
        return r.calls
      case 'margin':
        return r.margin ?? Number.NEGATIVE_INFINITY
      case 'coverage':
        return r.costCoverage
      case 'name':
        return r.model.toLowerCase()
      default:
        return 0
    }
  }
  const sortedCostRows = [...visibleCostRows].sort((a, b) => {
    const aKey = `${a.source}:${a.model}`
    const bKey = `${b.source}:${b.model}`
    const aPinned = pinned.includes(aKey)
    const bPinned = pinned.includes(bKey)
    if (aPinned !== bPinned) return aPinned ? -1 : 1
    if (sortKey === 'default') return 0
    const av = sortValue(a)
    const bv = sortValue(b)
    if (typeof av === 'string' || typeof bv === 'string') {
      return (String(av).localeCompare(String(bv), 'zh-CN') || 0) * (sortDir === 'asc' ? 1 : -1)
    }
    if (!Number.isFinite(av) && !Number.isFinite(bv)) return 0
    if (!Number.isFinite(av)) return 1
    if (!Number.isFinite(bv)) return -1
    return (av - bv) * (sortDir === 'asc' ? 1 : -1)
  })
  React.useEffect(() => {
    setCostRowsExpanded(false)
  }, [rowQuery, rowScope, sortKey, sortDir, win])
  const displayedCostRows = costRowsExpanded ? sortedCostRows : sortedCostRows.slice(0, 6)
  const togglePin = (key: string) => {
    setPinned((prev) => {
      const next = prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]
      try {
        window.localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // 本地存储不可写时仅当前会话生效。
      }
      return next
    })
  }
  const exportCsv = () => {
    const escapeCell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`
    const header = [
      t('csvSource'),
      t('csvCostSource'),
      t('csvModel'),
      t('csvCalls'),
      t('csvCostedCalls'),
      t('csvMissingCost'),
      t('csvRevenue'),
      t('csvCost'),
      t('csvProfit'),
      t('csvMargin'),
      t('csvCostCoverage'),
      t('csvRevenueCoverage'),
      t('csvPinned'),
    ]
    const lines = sortedCostRows.map((r) => {
      const unknown = isCostUnknownRow(r) ? rowCostGap(r) : 0
      const margin = r.source === 'gateway' || r.margin === null ? '' : fmtPct(r.margin)
      return [
        sourceLabel(t, r.source),
        r.source === 'gateway'
          ? ''
          : `${r.costSourceLabel ?? ''}${r.realCost === false ? '（参考）' : ''}`,
        r.model,
        r.calls,
        r.costedCalls,
        unknown,
        (r.revenueCents / 100).toFixed(6),
        (r.costCents / 100).toFixed(6),
        r.profitCents === null ? '' : (r.profitCents / 100).toFixed(6),
        margin,
        fmtPct(r.costCoverage),
        fmtPct(r.revenueCostCoverage),
        pinned.includes(`${r.source}:${r.model}`) ? t('csvYes') : t('csvNo'),
      ]
        .map(escapeCell)
        .join(',')
    })
    const blob = new Blob([`\ufeff${[header.map(escapeCell).join(','), ...lines].join('\r\n')}`], {
      type: 'text/csv;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    const windowTag = t(WINDOW_LABEL_KEY[win]).replace(/\s+/g, '')
    anchor.download = t('csvFilename', { window: windowTag, date: localDateStamp() })
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }
  const handleInsightSelect = React.useCallback((insight: LiveMonitorInsight) => {
    if (!insight.model) return
    setSelectedModel({
      model: insight.model,
      source: insight.target === 'connectivity' ? undefined : 'relay',
    })
    setRowQuery(insight.model)
    setRowScope('all')
    setCostRowsExpanded(true)
    const target =
      insight.target === 'connectivity'
        ? connRef.current
        : insight.target === 'pricing'
          ? multRef.current
          : costRef.current
    window.requestAnimationFrame(() => {
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }, [])
  const selectedProfitRow = selectedModel
    ? findModelRow(costRows, selectedModel.model, (r) =>
        selectedModel.source ? r.source === selectedModel.source : r.source === 'relay',
      )
    : undefined
  const selectedConnectivityRow = selectedModel
    ? findModelRow(data?.connectivity.rows ?? [], selectedModel.model, (r) =>
        selectedProfitRow?.source === 'gateway' ? r.source === 'gateway' : r.source === 'relay',
      )
    : undefined
  const selectedMultiplierRow = selectedModel
    ? findModelRow(data?.multiplierAnalysis.rows ?? [], selectedModel.model)
    : undefined
  const staleSeconds = query.dataUpdatedAt
    ? Math.max(0, Math.floor((nowTick - query.dataUpdatedAt) / 1000))
    : 0
  const isStale = !!data && !paused && staleSeconds > 15
  // 短暂抖动：有旧数据时连续失败不足 3 次不弹错误条，保留上次结果静默重试。
  const showLoadError = query.isError && (!data || query.failureCount >= 3)
  const costUnknownFootnote = costRows.some(
    (r) =>
      r.source !== 'gateway' &&
      (rowCostGap(r) > 0 || (r.revenueCents > 0 && r.costedRevenueCents < r.revenueCents)),
  )
  const realtimeTrendPoints: LiveProfitTrendPoint[] = (data?.realtimeTrend ?? []).map((p) => ({
    bucket: p.bucket,
    revenueCents: p.revenueCents,
    costedRevenueCents: p.profitCents + p.costCents,
    costCents: p.costCents,
    profitCents: p.profitCents,
    gatewayCostCents: 0,
  }))
  const activeTrend =
    trendMode === 'realtime' && realtimeTrendPoints.length > 1
      ? realtimeTrendPoints
      : (data?.trend ?? [])
  const realtimeCalls30m = (data?.realtimeTrend ?? []).reduce((sum, p) => sum + p.calls, 0)
  const externalCostCents = (s?.costCents ?? 0) + (s?.gatewayCostCents ?? 0)
  const internalCostCents = data?.internalCompute.costCents ?? 0
  const allCostCents = externalCostCents + internalCostCents
  const allCostedCalls =
    (s?.costedCalls ?? 0) + (s?.gatewayCostedCalls ?? 0) + (data?.internalCompute.costedCalls ?? 0)
  const allCostableCalls =
    (s?.calls ?? 0) + (s?.gatewayCalls ?? 0) + (data?.internalCompute.calls ?? 0)
  const zeroUsageCalls = data?.internalCompute.zeroUsageCalls ?? 0

  return (
    // 剧场模式(fixed inset-0)的包含块 = 工作区卡片(封闭画框 isolate+translateZ)，
    // 天然从工作区左边界铺到右/下边缘；不得再叠 left:var(--work-area-left) 手工偏移
    // （2026-12-28 复核：他席样式批量重构 1685bb01df 按旧快照误回退，此处恢复并锁测试）。
    <div
      className={cn(
        'flex min-h-full shrink-0 flex-col',
        theater && 'fixed inset-0 z-overlay overflow-auto bg-background p-0',
      )}
    >
      {/* 豁免类别：吸顶页头底缘方向性边缘影，非层级投影 */}
      <header className="group/header relative sticky top-0 z-sticky flex shrink-0 flex-wrap items-center gap-2 overflow-hidden bg-shell-panel px-3 py-1.5 shadow-[0_8px_20px_-18px_rgba(0,0,0,0.55)]">
        <span
          aria-hidden="true"
          className="quant-live-header-aura pointer-events-none absolute inset-0"
        />
        <span
          aria-hidden="true"
          className="quant-live-grid-bg pointer-events-none absolute inset-0 opacity-70"
        />
        <span
          aria-hidden="true"
          className="quant-live-agent-scan pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-transparent via-info/[0.12] to-transparent [animation-duration:7.5s]"
        />
        <span
          aria-hidden="true"
          className="quant-live-floating-line pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-95"
        />
        <div className="relative flex min-w-0 items-center gap-2">
          <MonitorTechIcon tone="info" size="md" active>
            <Activity />
          </MonitorTechIcon>
          <div className="min-w-0">
            <h1 className="truncate text-size-strong font-bold leading-tight text-foreground">
              {t('headerTitle')}
            </h1>
            <p className="hidden truncate text-size-badge text-muted-foreground min-[480px]:block">
              {t('headerSubtitle')}
            </p>
          </div>
        </div>

        <div className="relative ml-auto flex flex-wrap items-center gap-1">
          <div
            className="inline-flex items-center gap-0.5 rounded-md border border-line-divider bg-muted/30 p-0.5 text-size-badge"
            role="group"
            aria-label={t('viewScopeAria')}
          >
            <Button
              variant="bare"
              size="auto"
              type="button"
              aria-pressed={viewScope === 'external'}
              onClick={() => setViewScope('external')}
              className={cn(
                'rounded-md px-1.5 py-0.5 text-size-badge transition-colors',
                viewScope === 'external'
                  ? 'bg-info/10 font-medium text-info-text'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              {t('viewScopeExternal')}
            </Button>
            <Button
              variant="bare"
              size="auto"
              type="button"
              aria-pressed={viewScope === 'all'}
              onClick={() => setViewScope('all')}
              className={cn(
                'rounded-md px-1.5 py-0.5 text-size-badge transition-colors',
                viewScope === 'all'
                  ? 'bg-info/10 font-medium text-info-text'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              {t('viewScopeAll')}
            </Button>
          </div>
          {WINDOWS.map((w) => (
            <SelectableChip
              key={w.key}
              size="sm"
              className="text-size-caption"
              selected={win === w.key}
              onClick={() => changeWindow(w.key)}
            >
              {t(w.labelKey)}
            </SelectableChip>
          ))}
          <span
            className={cn(
              'ml-0.5 inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-size-badge tabular-nums',
              paused
                ? 'bg-warning/10 text-warning-text'
                : isStale
                  ? 'bg-warning/10 text-warning-text'
                  : 'border-line-divider bg-muted/30 text-muted-foreground',
            )}
            data-tooltip={
              data
                ? t('statRange', { since: fmtDateTime(data.since), until: fmtDateTime(data.until) })
                : undefined
            }
          >
            <LivePulse busy={query.isFetching && !paused} />
            {!query.isFetching && !paused ? (
              <span className="quant-live-signal" aria-hidden="true">
                <span className="quant-live-signal-bar" />
                <span className="quant-live-signal-bar" />
                <span className="quant-live-signal-bar" />
              </span>
            ) : null}
            <span key={data?.generatedAt ?? 'loading'} className="quant-live-log-in">
              {fmtClock(data?.generatedAt)}
            </span>
            {paused ? (
              <span>{t('pausedBadge')}</span>
            ) : isStale ? (
              <span>{t('staleBadge', { seconds: staleSeconds })}</span>
            ) : null}
          </span>
          <Button
            variant="bare"
            size="sm"
            type="button"
            onClick={() => setPaused((v) => !v)}
            aria-pressed={paused}
            className={cn(
              'gap-1 px-1.5 text-size-caption',
              paused ? 'text-warning-text' : 'text-muted-foreground',
            )}
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {paused ? t('resume') : t('pause')}
          </Button>
          <Button
            variant="bare"
            size="sm"
            type="button"
            onClick={() => void query.refetch()}
            className="gap-1 px-1.5 text-size-caption text-muted-foreground"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', query.isFetching && 'animate-spin')} />
            {t('refresh')}
          </Button>
          <Button
            variant="bare"
            size="sm"
            type="button"
            onClick={() => setTheater((v) => !v)}
            aria-pressed={theater}
            className="gap-1 px-1.5 text-size-caption text-muted-foreground"
          >
            {theater ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
            {theater ? t('theaterExit') : t('theaterEnter')}
          </Button>
          {headerExtra}
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1600px] space-y-2.5 p-3">
        {isStale ? (
          <div className="flex flex-wrap items-center gap-2 rounded-md bg-warning/10 px-3 py-1.5 text-size-caption text-warning-text">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              {t('staleNotice', { seconds: staleSeconds, time: fmtClock(data?.generatedAt) })}
            </span>
            <Button size="auto"
              variant="bare"
              type="button"
              onClick={() => void query.refetch()}
              className="ml-auto rounded-md border border-line-container px-2 py-0.5 text-size-badge text-warning-text hover:bg-warning/15"
            >
              {t('retryNow')}
            </Button>
          </div>
        ) : null}
        {showLoadError ? (
          <div className="flex items-center gap-2 rounded-md bg-destructive/[0.08] px-3 py-1.5 text-size-caption text-danger-text">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              {t('loadFailed', { message: toFriendlyOr(query.error, t('fallbackError')) })}
            </span>
            <Button size="auto"
              variant="bare"
              type="button"
              onClick={() => void query.refetch()}
              className="ml-auto rounded-md bg-destructive/10 px-2 py-0.5 text-size-badge text-danger-text"
            >
              {t('retry')}
            </Button>
          </div>
        ) : null}

        {query.isLoading && !data ? (
          <div className="flex items-center gap-2 rounded-lg border border-line-container bg-shell-panel p-4 text-label text-muted-foreground">
            <Loading iconOnly size="md" className="h-4 w-4" /> {t('calculating')}
          </div>
        ) : data && s ? (
          <>
            {viewScope === 'all' && data.allTraffic ? (
              <>
                <AllTrafficOverview
                  report={data.allTraffic}
                  allCostCents={allCostCents}
                  externalCostCents={externalCostCents}
                  allCostedCalls={allCostedCalls}
                  allCostableCalls={allCostableCalls}
                  zeroUsageCalls={zeroUsageCalls}
                  onOpenModels={() =>
                    connRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                />
                <TrafficScopeCompare allTraffic={data.allTraffic} profit={data} />
              </>
            ) : null}
            <ReconciliationPanel reconciliation={data.reconciliation} />
            {viewScope === 'all' ? (
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-line-container bg-muted/25 px-3 py-1 text-size-badge text-muted-foreground">
                <Wallet className="h-3.5 w-3.5 shrink-0" />
                <span>{t('externalLedgerNote')}</span>
              </div>
            ) : null}
            <div className="overflow-hidden rounded-lg border border-line-container bg-line-container/70">
              <div className="grid gap-[calc(var(--spacing-2xs)_-_1px)] [grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr))]">
                <KpiCard
                  label={t('kpiRevenue')}
                  value={fmtYuan(s.revenueCents)}
                  hint={t('kpiRevenueHint', {
                    revenueCalls: s.revenueCalls,
                    calls: s.calls,
                    refund:
                      s.refundedCalls > 0 ? t('refundedSuffix', { calls: s.refundedCalls }) : '',
                    cmp: cmp ? ` · ${fmtComparePct(t, cmp.revenueDeltaPct)}` : '',
                  })}
                  icon={<Wallet className="h-3.5 w-3.5" />}
                  tone="default"
                />
                <KpiCard
                  label={t('kpiReferenceCost')}
                  value={fmtYuan(s.referenceCostCents ?? 0)}
                  hint={t('kpiReferenceCostHint', {
                    costed: s.revenueCostedCalls,
                    total: s.revenueCalls,
                    cmp: cmp ? ` · ${fmtCompareYuan(t, cmp.costDeltaCents)}` : '',
                  })}
                  icon={<Coins className="h-3.5 w-3.5" />}
                  tone="warn"
                />
                <KpiCard
                  label={t('kpiReferenceProfit')}
                  value={fmtYuan(s.referenceProfitCents ?? 0)}
                  hint={t('kpiReferenceProfitHint', {
                    margin: fmtPct(s.margin),
                    samples: s.revenueCalls,
                    cmp: cmp ? ` · ${fmtCompareYuan(t, cmp.profitDeltaCents)}` : '',
                    negative: s.negativeModels,
                  })}
                  icon={<TrendingUp className="h-3.5 w-3.5" />}
                  tone={negative ? 'bad' : 'ok'}
                />
                <KpiCard
                  label={t('kpiCoverage')}
                  value={s.calls <= 0 ? '—' : fmtPct(s.costCoverage)}
                  hint={
                    s.calls <= 0
                      ? t('kpiCoverageNoCalls', {
                          coverage: s.revenueCents <= 0 ? '—' : fmtPct(s.revenueCostCoverage),
                        })
                      : t('kpiCoverageHint', {
                          costed: s.costedCalls,
                          calls: s.calls,
                          coverage: s.revenueCents <= 0 ? '—' : fmtPct(s.revenueCostCoverage),
                        })
                  }
                  icon={<ShieldCheck className="h-3.5 w-3.5" />}
                  tone={fullCoverageTone}
                />
              </div>
              <div className="mt-[calc(var(--spacing-2xs)_-_1px)] grid gap-[calc(var(--spacing-2xs)_-_1px)] [grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr))]">
                <SecondaryMetric
                  label={t('secGateway')}
                  value={fmtYuan(s.gatewayCostCents)}
                  hint={t('secGatewayHint', {
                    calls: s.gatewayCalls,
                    costed: s.gatewayCostedCalls,
                    pending:
                      s.gatewayUnknownCostCalls > 0
                        ? t('pendingCostSuffix', { calls: s.gatewayUnknownCostCalls })
                        : '',
                  })}
                  icon={<Server className="h-3.5 w-3.5" />}
                  tone={s.gatewayUnknownCostCalls > 0 ? 'warn' : 'default'}
                />
                <SecondaryMetric
                  label={t('secMedia')}
                  value={fmtYuan(s.mediaProfitCents)}
                  hint={t('secMediaHint', {
                    revenue: fmtYuan(s.mediaRevenueCents),
                    cost: fmtYuan(s.mediaCostCents),
                    calls: s.mediaCalls,
                  })}
                  icon={<ImageIcon className="h-3.5 w-3.5" />}
                  tone={s.mediaProfitCents > 0 ? 'ok' : s.mediaProfitCents < 0 ? 'bad' : 'default'}
                />
                <SecondaryMetric
                  label={t('secConsumer')}
                  value={fmtYuan(s.consumerProfitCents)}
                  hint={t('secConsumerHint', {
                    revenue: fmtYuan(s.consumerRevenueCents),
                    cost: fmtYuan(s.consumerCostCents),
                    calls: s.consumerCalls,
                    unknown:
                      s.consumerUnknownCostCalls > 0
                        ? t('consumerUnknownSuffix', { calls: s.consumerUnknownCostCalls })
                        : '',
                  })}
                  icon={<MessageSquare className="h-3.5 w-3.5" />}
                  tone={
                    s.consumerProfitCents > 0 ? 'ok' : s.consumerProfitCents < 0 ? 'bad' : 'default'
                  }
                />
                <SecondaryMetric
                  label={t('secInternal')}
                  value={fmtYuan(data.internalCompute.costCents)}
                  hint={t('secInternalHint', {
                    llm: fmtYuan(data.internalCompute.llmCostCents),
                    gateway: fmtYuan(data.internalCompute.gatewayCostCents),
                    media: fmtYuan(data.internalCompute.mediaCostCents),
                    calls: data.internalCompute.calls,
                    costed: data.internalCompute.costedCalls,
                    zero:
                      zeroUsageCalls > 0
                        ? t('internalZeroUsageSuffix', { calls: zeroUsageCalls })
                        : '',
                    unknown:
                      data.internalCompute.unknownCostCalls > 0
                        ? t('internalUnknownSuffix', {
                            calls: data.internalCompute.unknownCostCalls,
                          })
                        : '',
                  })}
                  icon={<Activity className="h-3.5 w-3.5" />}
                  tone={data.internalCompute.costCents > 0 ? 'warn' : 'default'}
                />
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-line-container bg-line-container/70">
              <div className="grid gap-[calc(var(--spacing-2xs)_-_1px)] [grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr))]">
                <SecondaryMetric
                  label={t('secRealCost')}
                  value={fmtYuan(s.realCostCents ?? 0)}
                  hint={t('secRealCostHint', {
                    calls: s.realCostCalls ?? 0,
                    coverage: fmtPct(s.realCostCoverage ?? 0),
                  })}
                  icon={<Coins className="h-3.5 w-3.5" />}
                  tone={(s.realCostCoverage ?? 0) >= 0.9 ? 'ok' : 'warn'}
                />
                <SecondaryMetric
                  label={t('secRealProfit')}
                  value={fmtYuan(s.realProfitCents ?? 0)}
                  hint={t('secRealProfitHint', {
                    revenue: fmtYuan(s.realCostedRevenueCents ?? 0),
                    margin: fmtPct(s.realMargin ?? 0),
                  })}
                  icon={<TrendingUp className="h-3.5 w-3.5" />}
                  tone={(s.realProfitCents ?? 0) < 0 ? 'bad' : 'ok'}
                />
                <SecondaryMetric
                  label={t('secRealRevenueCoverage')}
                  value={fmtPct(s.realRevenueCostCoverage ?? 0)}
                  hint={t('secRealRevenueCoverageHint', {
                    revenue: fmtYuan(s.realCostedRevenueCents ?? 0),
                    total: fmtYuan(s.revenueCents),
                  })}
                  icon={<ShieldCheck className="h-3.5 w-3.5" />}
                  tone={(s.realRevenueCostCoverage ?? 0) >= 0.9 ? 'ok' : 'warn'}
                />
                <SecondaryMetric
                  label={t('secReferenceCost')}
                  value={fmtYuan(s.referenceCostCents ?? 0)}
                  hint={t('secReferenceCostHint', {
                    calls: s.referenceCostCalls ?? 0,
                    profit: fmtYuan(s.referenceProfitCents ?? 0),
                  })}
                  icon={<AlertTriangle className="h-3.5 w-3.5" />}
                  tone="warn"
                />
              </div>
            </div>

            <BusinessFunnel profit={data} connectivity={data.connectivity} />

            {s.calls > 0 && s.costCoverage < 0.9 ? (
              <div
                className={cn(
                  'flex flex-wrap items-center gap-2 rounded-md border px-3 py-1.5 text-size-caption',
                  s.costCoverage < 0.5
                    ? 'bg-destructive/[0.07] text-danger-text'
                    : 'bg-warning/10 text-warning-text',
                )}
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {t('warningCoverage', {
                    coverage: fmtPct(s.costCoverage),
                    calls: s.calls,
                    unknown: s.unknownCostCalls,
                    margin: fmtPct(s.margin),
                  })}
                </span>
                <Link
                  href="/admin/relay/models"
                  className="ml-auto inline-flex items-center gap-1 rounded-md border border-line-container px-2 py-0.5 text-size-badge hover:bg-current/10"
                >
                  {t('goCheckCost')} <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
            ) : null}

            {s.revenueCents > 0 && s.revenueCostCoverage < 1 ? (
              <div className="flex flex-wrap items-center gap-2 rounded-md bg-warning/10 px-3 py-1.5 text-size-caption text-warning-text">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {t('warningRevenue', {
                    coverage: fmtPct(s.revenueCostCoverage),
                    costed: s.revenueCostedCalls,
                    calls: s.revenueCalls,
                    gap: fmtYuan(s.gapRevenueCents),
                  })}
                </span>
                <Link
                  href="/admin/relay/models"
                  className="ml-auto inline-flex items-center gap-1 rounded-md border border-line-container px-2 py-0.5 text-size-badge hover:bg-warning/20"
                >
                  {t('goFillCost')} <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
            ) : null}

            <InsightsPanel insights={data.insights} onSelect={handleInsightSelect} />

            <div className="overflow-hidden rounded-xl border border-line-container bg-shell-panel">
              <Button
                variant="bare"
                type="button"
                onClick={() => setTrendOpen((v) => !v)}
                aria-expanded={trendOpen}
                className="flex w-full flex-wrap items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-muted/20"
              >
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform',
                    trendOpen && 'rotate-180',
                  )}
                />
                <MonitorTechIcon tone="success" size="xs">
                  <TrendingUp />
                </MonitorTechIcon>
                <span className="text-label font-medium text-foreground">{t('trendTitle')}</span>
                <span className="hidden text-size-badge text-muted-foreground sm:inline">
                  {trendMode === 'realtime'
                    ? t('trendSubRealtime')
                    : data.window === '1h'
                      ? t('trendSub1h')
                      : data.window === '7d' || data.window === '30d'
                        ? t('trendSubDay')
                        : t('trendSubHour')}{' '}
                  · {t('realtimeCalc')}
                </span>
                <span className="ml-auto flex shrink-0 items-center gap-2 text-size-badge tabular-nums text-muted-foreground">
                  <PnlTrendSparkline trend={activeTrend} profitCents={s.profitCents} />
                  {t('rangeProfit', { value: fmtYuan(s.profitCents) })}
                </span>
              </Button>
              {trendOpen ? (
                <div className="px-3 pb-2 pt-2">
                  <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-size-badge">
                    <Button
                      variant="bare"
                      type="button"
                      onClick={() => setTrendMode('window')}
                      className={cn(
                        'rounded-md border px-1.5 py-0.5 transition-colors',
                        trendMode === 'window'
                          ? 'bg-info/10 text-info-text'
                          : 'border-line-container text-muted-foreground hover:bg-muted',
                      )}
                    >
                      {t('tabWindow')}
                    </Button>
                    <Button
                      variant="bare"
                      type="button"
                      onClick={() => setTrendMode('realtime')}
                      className={cn(
                        'rounded-md border px-1.5 py-0.5 transition-colors',
                        trendMode === 'realtime'
                          ? 'bg-info/10 text-info-text'
                          : 'border-line-container text-muted-foreground hover:bg-muted',
                      )}
                    >
                      {t('tabRealtime')}
                    </Button>
                    <span className="text-muted-foreground">
                      {trendMode === 'realtime'
                        ? t('realtimeDesc', { calls: realtimeCalls30m })
                        : t('windowDesc')}
                    </span>
                  </div>
                  {trendMode === 'realtime' && realtimeCalls30m === 0 ? (
                    <div className="mb-1.5 rounded-md border border-line-container bg-muted/20 px-2.5 py-1.5 text-size-badge text-muted-foreground">
                      {t('realtimeEmpty')}
                    </div>
                  ) : null}
                  <PnlTrendChart trend={activeTrend} profitCents={s.profitCents} />
                </div>
              ) : null}
            </div>

            <div ref={multRef} className="scroll-mt-24 space-y-1.5">
              {viewScope === 'all' && data.allTraffic ? (
                <div className="rounded-md border border-line-container bg-muted/20 px-3 py-1 text-size-badge text-muted-foreground">
                  {t('multiplierScopeNote', { active: data.allTraffic.summary.activeModels })}
                </div>
              ) : null}
              <MultiplierAnalysisPanel analysis={data.multiplierAnalysis} />
            </div>

            <div ref={connRef} className="scroll-mt-24">
              <ConnectivityAnalysisPanel
                key={viewScope}
                connectivity={data.connectivity}
                allConnectivity={data.allTraffic}
                defaultScope={viewScope}
                onSelectModel={(model) => setSelectedModel({ model })}
              />
            </div>

            <div
              ref={costRef}
              className="group relative scroll-mt-24 overflow-hidden rounded-xl border border-line-container bg-shell-panel transition-colors duration-300 hover:border-line-container-strong"
            >
              <MonitorBeam delay="-5.6s" />
              <div className="flex flex-wrap items-center gap-2 px-3 py-1.5">
                <MonitorTechIcon tone="info" size="sm">
                  <Coins />
                </MonitorTechIcon>
                <h2 className="text-label font-medium text-foreground">{t('detailTitle')}</h2>
                <span className="text-size-badge text-muted-foreground">
                  {t('detailSub', { total: data.rowsTotal ?? data.rows.length })}
                  {data.rows.length < (data.rowsTotal ?? data.rows.length)
                    ? t('detailTruncated', { shown: data.rows.length })
                    : ''}
                </span>
                <div className="ml-auto flex flex-wrap items-center gap-1">
                  <NativeSelect
                    aria-label={t('sortAria')}
                    value={sortKey}
                    onChange={(e) => setSortKey(e.target.value as CostSortKey)}
                    className="h-6 rounded-md border border-line-container bg-shell-panel px-1.5 text-size-badge text-muted-foreground outline-none hover:text-foreground"
                  >
                    <option value="default">{t('sortDefault')}</option>
                    <option value="revenue">{t('sortRevenue')}</option>
                    <option value="cost">{t('sortCost')}</option>
                    <option value="profit">{t('sortProfit')}</option>
                    <option value="calls">{t('sortCalls')}</option>
                    <option value="margin">{t('sortMargin')}</option>
                    <option value="coverage">{t('sortCoverage')}</option>
                    <option value="name">{t('sortName')}</option>
                  </NativeSelect>
                  <Button size="auto"
                    variant="bare"
                    type="button"
                    disabled={sortKey === 'default'}
                    onClick={() => setSortDir((v) => (v === 'desc' ? 'asc' : 'desc'))}
                    className="h-6 rounded-md border border-line-container px-1.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                    data-tooltip={
                      sortKey === 'default' ? t('sortDirTitleDisabled') : t('sortDirTitleActive')
                    }
                  >
                    {sortDir === 'desc' ? t('sortDesc') : t('sortAsc')}
                  </Button>
                  <Button size="auto"
                    variant="bare"
                    type="button"
                    onClick={exportCsv}
                    className="inline-flex h-6 items-center gap-1 rounded-md border border-line-container px-1.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    data-tooltip={t('exportTitle')}
                  >
                    <Download className="h-3 w-3" /> {t('exportButton')}
                  </Button>
                  <Button size="auto"
                    variant="bare"
                    type="button"
                    onClick={() => setDetailCollapsed((v) => !v)}
                    aria-expanded={!detailCollapsed}
                    className="inline-flex h-6 items-center gap-1 rounded-md border border-line-container px-1.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    {detailCollapsed ? t('expandModule') : t('collapseModule')}
                    <ChevronDown
                      className={cn(
                        'h-3 w-3 transition-transform',
                        !detailCollapsed && 'rotate-180',
                      )}
                    />
                  </Button>
                </div>
              </div>
              {detailCollapsed ? null : data.rows.length === 0 ? (
                <div className="px-3 py-8 text-center text-label text-muted-foreground">
                  {data.allTraffic && data.allTraffic.summary.calls > 0
                    ? t('emptyWindowAllHint', { calls: data.allTraffic.summary.calls })
                    : t('emptyWindow')}
                </div>
              ) : (
                <>
                  <TableFilterBar
                    query={rowQuery}
                    onQueryChange={setRowQuery}
                    placeholder={t('searchPlaceholder')}
                    shown={visibleCostRows.length}
                    total={data.rows.length}
                  >
                    <TableFilterChip
                      active={rowScope === 'all'}
                      label={t('filterAll')}
                      count={data.rows.length}
                      onClick={() => setRowScope('all')}
                    />
                    <TableFilterChip
                      active={rowScope === 'attention'}
                      label={t('filterAttention')}
                      count={costAttentionCount}
                      onClick={() => setRowScope('attention')}
                    />
                    <TableFilterChip
                      active={rowScope === 'relay'}
                      label={t('filterRelay')}
                      count={costSourceCounts.relay}
                      onClick={() => setRowScope('relay')}
                    />
                    <TableFilterChip
                      active={rowScope === 'gateway'}
                      label={t('filterGateway')}
                      count={costSourceCounts.gateway}
                      onClick={() => setRowScope('gateway')}
                    />
                    {costSourceCounts.media > 0 ? (
                      <TableFilterChip
                        active={rowScope === 'media'}
                        label={t('filterMedia')}
                        count={costSourceCounts.media}
                        onClick={() => setRowScope('media')}
                      />
                    ) : null}
                  </TableFilterBar>
                  {visibleCostRows.length === 0 ? (
                    <div className="px-3 py-8 text-center text-label text-muted-foreground">
                      {t('filterEmpty')}
                    </div>
                  ) : (
                    <>
                      <div className="max-h-[420px] overflow-auto">
                        <AdminTable className="w-full min-w-[720px] text-left text-label">
                          <thead className="sticky top-0 z-10 bg-muted text-size-badge text-muted-foreground">
                            <tr>
                              <th className="px-2 py-1.5 font-normal">{t('colSource')}</th>
                              <th className="px-2 py-1.5 font-normal">{t('colCostSource')}</th>
                              <th className="px-2 py-1.5 font-normal">{t('colModel')}</th>
                              <th className="px-2 py-1.5 text-right font-normal">
                                {t('colCalls')}
                              </th>
                              <th className="px-2 py-1.5 text-right font-normal">
                                {t('colRevenue')}
                              </th>
                              <th className="px-2 py-1.5 text-right font-normal">{t('colCost')}</th>
                              <th className="px-2 py-1.5 text-right font-normal">
                                {t('colProfit')}
                              </th>
                              <th className="px-2 py-1.5 text-right font-normal">
                                {t('colMargin')}
                              </th>
                              <th className="px-2 py-1.5 text-right font-normal">
                                {t('colCoverage')}
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {displayedCostRows.map((r) => {
                              const isGateway = r.source === 'gateway'
                              const isReference = isReferenceCostRow(r)
                              const isLoss = isLossRow(r)
                              const costUnknown = isCostUnknownRow(r)
                              const costGap = rowCostGap(r)
                              const revenueGap =
                                r.source !== 'gateway' &&
                                r.revenueCents > 0 &&
                                r.costedRevenueCents < r.revenueCents
                              const partialOnly = costUnknown && !revenueGap && r.costedCalls > 0
                              const rowKey = `${r.source}:${r.model}`
                              const isPinned = pinned.includes(rowKey)
                              return (
                                <tr
                                  key={rowKey}
                                  className={cn(
                                    '  hover:bg-muted/30',
                                    isPinned && 'bg-warning/[0.04]',
                                  )}
                                >
                                  <td className="px-2 py-1.5">
                                    <span
                                      className={cn(
                                        'inline-flex rounded px-1.5 py-0.5 text-size-badge',
                                        r.source === 'relay'
                                          ? 'bg-info/10 text-info-text'
                                          : r.source === 'media'
                                            ? 'bg-success/10 text-success-text'
                                            : 'bg-muted text-muted-foreground',
                                      )}
                                    >
                                      {sourceLabel(t, r.source)}
                                    </span>
                                  </td>
                                  <td className="max-w-[150px] px-2 py-1.5 align-top">
                                    {isGateway ? (
                                      <span className="text-size-badge text-muted-foreground">
                                        —
                                      </span>
                                    ) : (
                                      <span
                                        className={cn(
                                          'inline-flex rounded px-1.5 py-0.5 text-size-badge',
                                          r.realCost
                                            ? 'bg-success/10 text-success-text'
                                            : 'bg-warning/10 text-warning-text',
                                        )}
                                        data-tooltip={r.costSourceDescription}
                                      >
                                        {r.costSourceLabel ?? t('pending')}
                                        {isReference ? ` · ${t('referenceLabel')}` : ''}
                                      </span>
                                    )}
                                  </td>
                                  <td className="max-w-[320px] px-2 py-1.5 font-mono text-size-caption">
                                    <div className="flex min-w-0 items-center gap-1">
                                      <Button
                                        size="icon-xs"
                                        variant="bare"
                                        type="button"
                                        onClick={() => togglePin(rowKey)}
                                        aria-label={
                                          isPinned
                                            ? t('pinRemoveAria', { model: r.model })
                                            : t('pinAddAria', { model: r.model })
                                        }
                                        aria-pressed={isPinned}
                                        data-tooltip={
                                          isPinned ? t('pinRemoveTitle') : t('pinAddTitle')
                                        }
                                        className={cn(
                                          'shrink-0 transition-colors hover:bg-muted',
                                          isPinned
                                            ? 'text-warning-text'
                                            : 'text-muted-foreground/50 hover:text-foreground',
                                        )}
                                      >
                                        <Pin
                                          className={cn('h-3 w-3', isPinned && 'fill-current')}
                                        />
                                      </Button>
                                      <Button
                                        variant="bare"
                                        size="auto"
                                        type="button"
                                        onClick={() =>
                                          setSelectedModel({ model: r.model, source: r.source })
                                        }
                                        className="min-w-0 truncate text-left font-mono text-size-caption text-foreground underline-offset-2 transition-colors hover:text-info-text hover:underline"
                                        data-tooltip={t('modelTitle', { model: r.model })}
                                      >
                                        {r.model}
                                      </Button>
                                    </div>
                                  </td>
                                  <td className="px-2 py-1.5 text-right tabular-nums">{r.calls}</td>
                                  <td className="px-2 py-1.5 text-right tabular-nums">
                                    {isGateway ? '—' : fmtYuan(r.revenueCents)}
                                  </td>
                                  <td
                                    className={cn(
                                      'px-2 py-1.5 text-right tabular-nums',
                                      costUnknown && 'text-warning-text',
                                    )}
                                    data-tooltip={
                                      costGap > 0
                                        ? isGateway
                                          ? t('gapGatewayTooltip', { gap: costGap })
                                          : t('gapTooltip', { gap: costGap })
                                        : undefined
                                    }
                                  >
                                    {costGap >= r.calls && r.calls > 0
                                      ? t('pending')
                                      : fmtYuan(r.costCents)}
                                    {costGap > 0 && costGap < r.calls ? (
                                      <span className="ml-0.5 text-size-badge">
                                        {t('pendingBadge', { gap: costGap })}
                                      </span>
                                    ) : null}
                                  </td>
                                  <td
                                    className={cn(
                                      'px-2 py-1.5 text-right font-medium tabular-nums',
                                      isLoss && 'text-danger-text',
                                      isGateway && 'font-normal text-muted-foreground',
                                      costUnknown && 'font-normal text-warning-text',
                                      isReference &&
                                        !costUnknown &&
                                        'font-normal text-muted-foreground',
                                    )}
                                  >
                                    {isGateway
                                      ? t('costCenter')
                                      : revenueGap && r.costedRevenueCents <= 0
                                        ? t('notCounted')
                                        : `${fmtYuan(r.profitCents ?? 0)}${partialOnly || revenueGap ? '*' : ''}`}
                                  </td>
                                  <td
                                    className={cn(
                                      'px-2 py-1.5 text-right tabular-nums',
                                      isLoss && 'text-danger-text',
                                      costUnknown && 'text-muted-foreground',
                                      isReference && 'text-muted-foreground',
                                    )}
                                  >
                                    {isGateway ||
                                    (revenueGap && r.costedRevenueCents <= 0) ||
                                    r.margin === null
                                      ? '—'
                                      : `${fmtPct(r.margin)}${partialOnly || revenueGap ? '*' : ''}`}
                                  </td>
                                  <td
                                    className="px-2 py-1.5 text-right tabular-nums"
                                    data-tooltip={t('coverageTooltip', {
                                      coverage: fmtPct(r.costCoverage),
                                      revenueCoverage: fmtPct(r.revenueCostCoverage),
                                    })}
                                  >
                                    <span
                                      className={cn(
                                        r.costCoverage < 1 && 'text-warning-text',
                                        r.costCoverage < 0.5 && 'text-danger-text',
                                      )}
                                    >
                                      {fmtPct(r.costCoverage)}
                                    </span>
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </AdminTable>
                      </div>
                      {costUnknownFootnote ? (
                        <div className="px-3 py-1.5 text-size-badge leading-relaxed text-muted-foreground">
                          {t('footnoteUnknown')}
                        </div>
                      ) : (
                        <div className="px-3 py-1.5 text-size-badge text-muted-foreground">
                          {t('footnoteNormal')}
                        </div>
                      )}
                      {sortedCostRows.length > 6 ? (
                        <div className="flex justify-center py-1.5">
                          <Button
                            variant="bare"
                            type="button"
                            onClick={() => setCostRowsExpanded((v) => !v)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            {costRowsExpanded
                              ? t('collapseDetail')
                              : t('expandAll', { count: sortedCostRows.length })}
                            <ChevronDown
                              className={cn(
                                'h-3 w-3 transition-transform',
                                costRowsExpanded && 'rotate-180',
                              )}
                            />
                          </Button>
                        </div>
                      ) : null}
                    </>
                  )}
                </>
              )}
            </div>

            <details className="group rounded-lg border border-line-container bg-shell-panel px-3 py-2">
              <summary className="flex cursor-pointer list-none items-center gap-1.5 text-size-badge text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
                <ChevronDown className="h-3 w-3 transition-transform group-open:rotate-180" />
                {t('metricsSummary')}
              </summary>
              <div className="mt-2 space-y-1.5 pt-2 text-size-badge leading-relaxed text-muted-foreground">
                <p>{t('docP1')}</p>
                <p>{t('docP2')}</p>
                <p>{t('docP3')}</p>
              </div>
            </details>
          </>
        ) : null}
      </div>
      <ModelDetailDrawer
        open={!!selectedModel}
        model={selectedModel?.model ?? ''}
        source={selectedModel?.source ?? selectedProfitRow?.source ?? 'relay'}
        profitRow={selectedProfitRow}
        multiplierRow={selectedMultiplierRow}
        connectivityRow={selectedConnectivityRow}
        windowLabel={t(WINDOW_LABEL_KEY[win])}
        onClose={() => setSelectedModel(null)}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

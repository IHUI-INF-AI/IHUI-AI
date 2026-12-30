// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 模型成本利润监控的扩展分析面板:
 * - 实时动态诊断(环比、成本覆盖、倍率、连通性结论)
 * - 模型倍率动态分析(配置/分时/实测/积分倍率 + 挂牌毛利建议)
 * - 模型连通性动态分析(成功率、错误分类、延迟、探测状态、近期趋势)
 */
import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Coins,
  Cpu,
  Gauge,
  Info,
  Radar,
  ShieldCheck,
  TrendingUp,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { ArrowUpRight, ChevronDown } from '@/components/icons/lucide-safe'

import { SearchInput } from '@ihui/ui-react/search-input'
import { AdminTable } from '@/components/common/AdminTable'
import { cn } from '@/lib/utils'
import { Button, StatusPill } from '@ihui/ui-react'

type TFn = (key: string, values?: Record<string, string | number>) => string

export type MonitorTechTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral'

const MONITOR_TECH_TONE: Record<MonitorTechTone, { frame: string; sheen: string; scan: string }> = {
  info: {
    frame: 'bg-info/10 text-info-text ',
    sheen: 'from-info/30 via-info/10 to-transparent',
    scan: 'via-info-text/50',
  },
  success: {
    frame: 'bg-success/10 text-success-text ',
    sheen: 'from-success/30 via-success/10 to-transparent',
    scan: 'via-success-text/50',
  },
  warning: {
    frame: 'bg-warning/10 text-warning-text ',
    sheen: 'from-warning/30 via-warning/10 to-transparent',
    scan: 'via-warning-text/50',
  },
  danger: {
    frame: 'bg-destructive/10 text-danger-text ',
    sheen: 'from-destructive/30 via-destructive/10 to-transparent',
    scan: 'via-danger-text/50',
  },
  neutral: {
    frame: 'bg-muted text-foreground ring-1 ring-inset ring-line-container',
    sheen: 'from-foreground/10 via-foreground/5 to-transparent',
    scan: 'via-foreground/25',
  },
}

/** 监控页柔光图标：圆形软边 + 呼吸光晕 + 绕轨光弧 + 悬停光扫（复用 quant-live 动效）。 */
export function MonitorTechIcon({
  children,
  tone = 'info',
  size = 'sm',
  active = false,
  className,
}: {
  children: React.ReactNode
  tone?: MonitorTechTone
  size?: 'xs' | 'sm' | 'md'
  active?: boolean
  className?: string
}) {
  const t = MONITOR_TECH_TONE[tone]
  const live = size !== 'xs' || active
  const sizeCls =
    size === 'md'
      ? 'h-8 w-8 [&_svg]:h-4 [&_svg]:w-4'
      : size === 'sm'
        ? 'h-6 w-6 [&_svg]:h-3.5 [&_svg]:w-3.5'
        : 'h-5 w-5 [&_svg]:h-3 [&_svg]:w-3'
  return (
    <span
      aria-hidden="true"
      className={cn(
        'quant-live-icon-orb group/icon relative inline-flex shrink-0 items-center justify-center rounded-md transition-transform duration-300 group-hover:scale-110',
        live && 'quant-live-icon-orb-live',
        sizeCls,
        t.frame,
        className,
      )}
    >
      <span
        className="quant-live-icon-halo pointer-events-none absolute -inset-1 rounded-md"
        aria-hidden="true"
      />
      {active ? (
        <span
          className="quant-live-icon-ripple pointer-events-none absolute -inset-1 rounded-md border"
          aria-hidden="true"
        />
      ) : null}
      {live ? (
        <>
          <span
            className="quant-live-icon-orbit pointer-events-none absolute -inset-0.5 rounded-md"
            aria-hidden="true"
          />
          <span
            className="quant-live-icon-spark pointer-events-none absolute -inset-0.5 rounded-md"
            aria-hidden="true"
          />
          <span
            className="quant-live-icon-spark quant-live-icon-spark-2 pointer-events-none absolute -inset-0.5 rounded-md"
            aria-hidden="true"
          />
        </>
      ) : null}
      <span
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-md"
        aria-hidden="true"
      >
        <span className={cn('absolute inset-0 bg-gradient-to-br', t.sheen)} />
        <span
          className={cn(
            'quant-live-agent-scan absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-transparent to-transparent',
            t.scan,
            active
              ? 'opacity-90'
              : live
                ? 'opacity-45'
                : 'opacity-0 transition-opacity duration-300 group-hover/icon:opacity-90',
          )}
        />
      </span>
      <span className="relative z-[1] inline-flex items-center justify-center">{children}</span>
      {active ? (
        <span
          className="quant-live-blip absolute right-0 top-0 z-[2] h-1.5 w-1.5 rounded-full bg-success-text ring-2 ring-background"
          aria-hidden="true"
        />
      ) : null}
    </span>
  )
}

/** 区块顶边光轨：静态细线打底 + 柔光尾焰 + 流动数据光束（复用 quant-live-stream）。 */
export function MonitorBeam({ delay = '0s', className }: { delay?: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-x-0 top-0 h-1.5 overflow-hidden',
        className,
      )}
    >
      <span className="absolute inset-x-0 top-0 bg-gradient-to-r from-transparent via-info/60 to-transparent" />
      <span className="quant-live-beam-glow" style={{ animationDelay: delay }} />
      <span className="quant-live-stream" style={{ animationDelay: delay }} />
    </span>
  )
}

/** 实时状态脉冲点：刷新中显示琥珀色扩散，空闲时显示绿色双环涟漪。 */
export function LivePulse({ busy = false }: { busy?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="relative inline-flex h-2 w-2 shrink-0 items-center justify-center"
    >
      <span
        className={cn(
          'quant-live-ping absolute inline-flex h-2 w-2 rounded-full',
          busy ? 'bg-warning/60' : 'bg-success/60',
        )}
      />
      {!busy ? (
        <span className="quant-live-ping quant-live-ping-late absolute inline-flex h-2 w-2 rounded-full bg-success/45" />
      ) : null}
      <span
        className={cn('relative h-1.5 w-1.5 rounded-full', busy ? 'bg-warning' : 'bg-success')}
      />
    </span>
  )
}

/** 实时监听信号：三根呼吸信号柱（复用 quant-live-signal），表示监控处于活跃采样状态。 */
function LiveSignalMeter({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn('quant-live-signal', className)}>
      <span className="quant-live-signal-bar" />
      <span className="quant-live-signal-bar" />
      <span className="quant-live-signal-bar" />
    </span>
  )
}

/** 模型筛选：按空格拆分关键词，要求每个词命中模型名、展示名或渠道之一。 */
export function matchesModelQuery(query: string, parts: Array<string | null | undefined>): boolean {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return true
  const haystack = parts.filter(Boolean).join(' ').toLowerCase()
  return tokens.every((token) => haystack.includes(token))
}

export function TableFilterChip({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean
  label: string
  count: number
  onClick: () => void
}) {
  return (
    <Button
      variant="bare"
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-size-badge transition-colors',
        active
          ? 'border-line-selected bg-primary/10 text-foreground'
          : 'border-line-container text-muted-foreground hover:bg-muted hover:text-foreground',
      )}
    >
      {label}
      <span className="tabular-nums">{count}</span>
    </Button>
  )
}

export function TableFilterBar({
  query,
  onQueryChange,
  placeholder,
  shown,
  total,
  children,
}: {
  query: string
  onQueryChange: (next: string) => void
  placeholder: string
  shown: number
  total: number
  children?: React.ReactNode
}) {
  const t = useTranslations('admin.modelMonitorExtra') as unknown as TFn
  return (
    <div className="flex flex-wrap items-center gap-1.5 px-3 py-1.5">
      <SearchInput
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder={placeholder}
        wrapperClassName="w-52 lg:w-60"
      />
      {children}
      <span className="ml-auto text-size-badge tabular-nums text-muted-foreground">
        {shown === total ? t('filterTotal', { total }) : t('filterShown', { shown, total })}
      </span>
    </div>
  )
}

export interface LiveProfitComparison {
  previousSince: string
  previousUntil: string
  revenueCents: number
  costCents: number
  profitCents: number
  revenueCalls: number
  margin: number
  revenueDeltaCents: number
  revenueDeltaPct: number | null
  costDeltaCents: number
  costDeltaPct: number | null
  profitDeltaCents: number
  profitDeltaPct: number | null
  callsDelta: number
}

export interface LiveMonitorInsight {
  id: string
  level: 'good' | 'info' | 'warn' | 'bad'
  category: 'profit' | 'pricing' | 'connectivity'
  title: string
  detail: string
  suggestion: string
  link?: string
  model?: string
  target?: 'profit' | 'pricing' | 'connectivity'
  actionLabel?: string
}

export interface LiveMultiplierRow {
  model: string
  displayName: string | null
  providerCode: string | null
  isPublic: boolean
  calls: number
  revenueCents: number
  actualMargin: number | null
  configuredMultiplier: number | null
  peakMultiplier: number
  peakRuleName: string | null
  effectiveRelayMultiplier: number | null
  effectiveRelayMultiplierBeforePromotion: number | null
  observedMultiplier: number | null
  multiplierCalls: number
  multiplierMismatch: boolean
  inputPricePer1k: number | null
  outputPricePer1k: number | null
  costInputPricePer1k: number | null
  costOutputPricePer1k: number | null
  costSource: string
  costSourceLabel: string
  costSourceDescription: string
  costSourceHint: string | null
  realCost: boolean
  costEvidenceRef: string | null
  costVerifiedAt: string | null
  estimatedMargin: number | null
  pointsBaseMultiplier: number | null
  pointsMultiplier: number | null
  pointsPromotion: {
    id: string
    name: string
    discountMultiplier: number
    discountLabel: string
    startsAt: string
    endsAt: string
  } | null
  status:
    | 'healthy'
    | 'high_margin'
    | 'low_margin'
    | 'loss'
    | 'unknown_cost'
    | 'unverified_cost'
    | 'unpriced'
    | 'free'
    | 'internal'
    | 'unconfigured'
  suggestedMultiplier: number | null
  suggestionAction: 'hold' | 'raise' | 'lower' | 'review'
  suggestionText: string
}

export interface LiveMultiplierAnalysis {
  generatedAt: string
  window: '1h' | 'today' | '24h' | '7d' | '30d'
  publicModels: number
  analyzedModels: number
  averageConfiguredMultiplier: number | null
  averageEffectiveMultiplier: number | null
  peakRuleCount: number
  activePeakRuleCount: number
  activePromotions: Array<{
    id: string
    name: string
    discountMultiplier: number
    discountLabel: string
    startsAt: string
    endsAt: string
  }>
  summary: {
    healthyModels: number
    highMarginModels: number
    lowMarginModels: number
    lossModels: number
    missingCostModels: number
    unverifiedCostModels: number
    freeModels: number
    unpricedModels: number
    internalModels: number
    unconfiguredModels: number
    mismatchModels: number
    observedCalls: number
    publicCostModels: number
    verifiedCostModels: number
    realCostCoverage: number
    costSourceCounts: Record<string, number>
  }
  rows: LiveMultiplierRow[]
}

export interface LiveConnectivityBreakdown {
  auth: number
  rateLimit: number
  server: number
  timeout: number
  client: number
  other: number
}

export interface LiveConnectivityScopeSplit {
  calls: number
  successCalls: number
  errors: number
  errorRate: number | null
  retryableErrors: number
  tokens: number
  promptTokens: number
  completionTokens: number
  errorBreakdown: LiveConnectivityBreakdown
}

export interface LiveConnectivityRow {
  model: string
  displayName: string | null
  providerCode: string | null
  source: 'relay' | 'gateway'
  calls: number
  externalCalls?: number
  internalCalls?: number
  successCalls: number
  errors: number
  errorRate: number | null
  testCalls?: number
  ratedCalls?: number
  ratedErrors?: number
  ratedErrorRate?: number | null
  ratedP95LatencyMs?: number | null
  retryableErrors: number
  tokens: number
  promptTokens: number
  completionTokens: number
  fiveMinVolume: number
  tps5m: number
  generationTps: number | null
  errorBreakdown: LiveConnectivityBreakdown
  avgLatencyMs: number | null
  p95LatencyMs: number | null
  ttftP95Ms: number | null
  callShare: number
  lastCallAt: string | null
  lastHttpStatus: number | null
  lastError: string | null
  testStatus: 'PASS' | 'FAIL' | 'never'
  lastTestedAt: string | null
  testStale?: boolean
  grade: {
    tier: 'excellent' | 'good' | 'fair' | 'poor' | 'insufficient'
    score: number | null
    sample: number
  }
  degraded: boolean
}

export interface LiveConnectivityReport {
  generatedAt: string
  window: '1h' | 'today' | '24h' | '7d' | '30d'
  since: string
  until: string
  summary: {
    calls: number
    externalCalls?: number
    internalCalls?: number
    successCalls: number
    errors: number
    errorRate: number | null
    testCalls?: number
    testErrors?: number
    ratedCalls?: number
    ratedErrors?: number
    ratedErrorRate?: number | null
    ratedP95LatencyMs?: number | null
    external?: LiveConnectivityScopeSplit
    internal?: LiveConnectivityScopeSplit
    retryableErrors: number
    tokens: number
    promptTokens: number
    completionTokens: number
    avgGenerationTps: number | null
    avgLatencyMs: number | null
    p95LatencyMs: number | null
    ttftP95Ms: number | null
    errorBreakdown: LiveConnectivityBreakdown
    activeModels: number
    degradedModels: number
    errorModels: number
    realtime1m: {
      calls: number
      errors: number
      errorRate: number | null
      tokens: number
      qps: number
      rpm: number
      tps: number
    }
    realtime5m: {
      calls: number
      errors: number
      errorRate: number | null
      tokens: number
      qps: number
      rpm: number
      tps: number
    }
    lastCallAt: string | null
    lastSuccessAt: string | null
    lastErrorAt: string | null
    last1h: { calls: number; errors: number; errorRate: number | null; tokens: number }
    previous1h: { calls: number; errors: number; errorRate: number | null }
    errorRateDelta: number | null
    testSummary: {
      totalModels: number
      pass: number
      fail: number
      never: number
      stale?: number
      lastTestedAt: string | null
    }
    grade: {
      tier: 'excellent' | 'good' | 'fair' | 'poor' | 'insufficient'
      score: number | null
      sample: number
    }
  }
  series: Array<{ bucket: string; calls: number; errors: number; errorRate: number | null }>
  realtimeSeries: Array<{
    bucket: string
    calls: number
    errors: number
    errorRate: number | null
    tokens: number
    qps: number
    tps: number
  }>
  rows: LiveConnectivityRow[]
}

export function fmtYuan(cents: number): string {
  if (!cents || Number.isNaN(cents)) return '¥0.00'
  const yuan = cents / 100
  if (Math.abs(yuan) < 1) {
    const text = yuan
      .toFixed(6)
      .replace(/(\.\d*?[1-9])0+$/, '$1')
      .replace(/\.0+$/, '')
    return `¥${text}`
  }
  return `¥${yuan.toFixed(2)}`
}

export function fmtPct(value: number | null, digits = 1): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return `${(value * 100).toFixed(digits)}%`
}

function fmtMult(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return `×${value.toFixed(2)}`
}

export function fmtLatency(ms: number | null, t: TFn): string {
  if (ms === null || !Number.isFinite(ms)) return '—'
  if (ms >= 1000) return t('latencySec', { value: (ms / 1000).toFixed(2) })
  return t('latencyMs', { value: Math.round(ms) })
}

function fmtTokenCount(value: number, t: TFn): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  if (value >= 100_000_000) return t('tokenYi', { value: (value / 100_000_000).toFixed(2) })
  if (value >= 10_000) return t('tokenWan', { value: (value / 10_000).toFixed(2) })
  return Math.round(value).toLocaleString('zh-CN')
}

function fmtRate(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '—'
  if (value > 0 && value < 0.01) return '<0.01'
  return value.toFixed(digits)
}

export function fmtTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

export function fmtAgo(iso: string | null | undefined, t: TFn): string {
  if (!iso) return t('agoNone')
  const ms = Date.now() - new Date(iso).getTime()
  if (!Number.isFinite(ms)) return t('agoNone')
  if (ms < 60_000) return t('agoJust')
  const mins = Math.floor(ms / 60_000)
  if (mins < 60) return t('agoMin', { n: mins })
  const hours = Math.floor(mins / 60)
  if (hours < 24) return t('agoHour', { n: hours })
  return t('agoDay', { n: Math.floor(hours / 24) })
}

const LEVEL_STYLE: Record<
  LiveMonitorInsight['level'],
  { labelKey: string; box: string; icon: React.ReactNode }
> = {
  bad: {
    labelKey: 'levelBad',
    box: 'bg-destructive/[0.05]',
    icon: <AlertTriangle className="h-3.5 w-3.5 text-danger-text" />,
  },
  warn: {
    labelKey: 'levelWarn',
    box: 'bg-warning/[0.08]',
    icon: <AlertTriangle className="h-3.5 w-3.5 text-warning-text" />,
  },
  good: {
    labelKey: 'levelGood',
    box: 'bg-success/[0.06]',
    icon: <CheckCircle2 className="h-3.5 w-3.5 text-success-text" />,
  },
  info: {
    labelKey: 'levelInfo',
    box: 'border-line-container bg-muted/30',
    icon: <Info className="h-3.5 w-3.5 text-info-text" />,
  },
}

const CATEGORY_KEY: Record<LiveMonitorInsight['category'], string> = {
  profit: 'catProfit',
  pricing: 'catPricing',
  connectivity: 'catConnectivity',
}

const INSIGHT_SIGNAL_BAR: Record<LiveMonitorInsight['level'], { tone: string; height: string }> = {
  bad: { tone: 'bg-danger-text', height: 'h-3' },
  warn: { tone: 'bg-warning-text', height: 'h-2.5' },
  info: { tone: 'bg-muted-foreground/55', height: 'h-2' },
  good: { tone: 'bg-success-text', height: 'h-1.5' },
}

export function InsightsPanel({
  insights,
  onSelect,
}: {
  insights: LiveMonitorInsight[]
  onSelect?: (insight: LiveMonitorInsight) => void
}) {
  const t = useTranslations('admin.modelMonitorExtra') as unknown as TFn
  const [open, setOpen] = React.useState(false)
  const counts = {
    bad: insights.filter((item) => item.level === 'bad').length,
    warn: insights.filter((item) => item.level === 'warn').length,
    info: insights.filter((item) => item.level === 'info').length,
    good: insights.filter((item) => item.level === 'good').length,
  }
  const countItems = [
    {
      key: 'bad' as const,
      label: t('levelBad'),
      cls: 'bg-destructive/[0.08] text-danger-text',
    },
    {
      key: 'warn' as const,
      label: t('levelWarn'),
      cls: 'bg-warning/10 text-warning-text',
    },
    {
      key: 'info' as const,
      label: t('levelInfo'),
      cls: 'border-line-container bg-muted text-muted-foreground',
    },
    {
      key: 'good' as const,
      label: t('levelGood'),
      cls: 'bg-success/[0.08] text-success-text',
    },
  ].filter((item) => counts[item.key] > 0)
  return (
    <section className="group relative overflow-hidden rounded-xl border border-line-container bg-shell-panel transition-colors duration-300 hover:border-line-container-strong">
      <MonitorBeam delay="-0.4s" />
      <div className="flex items-center gap-2 px-3 py-2">
        <MonitorTechIcon tone="info" size="sm">
          <Activity />
        </MonitorTechIcon>
        <h2 className="text-label font-medium text-foreground">{t('insightsTitle')}</h2>
        {insights.length > 0 ? (
          <span
            aria-hidden="true"
            className="hidden h-3 shrink-0 items-end gap-[calc(var(--spacing-2xs)_-_0.5px)] min-[560px]:inline-flex"
          >
            {insights.slice(0, 10).map((item, idx) => (
              <span
                key={item.id}
                className={cn(
                  'quant-live-bar w-0.5 rounded-xs opacity-80',
                  INSIGHT_SIGNAL_BAR[item.level].height,
                  INSIGHT_SIGNAL_BAR[item.level].tone,
                )}
                style={{
                  animationDelay: `${-idx * 0.17}s`,
                  animationDuration: `${1.6 + (idx % 3) * 0.35}s`,
                }}
              />
            ))}
          </span>
        ) : null}
        {insights.length === 0 ? (
          <span className="text-size-badge text-muted-foreground">{t('insightsStable')}</span>
        ) : (
          <div className="flex flex-wrap items-center gap-1 text-size-badge">
            {countItems.map((item) => (
              <span
                key={item.key}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md border px-1.5 py-[calc(var(--spacing-2xs)_-_1px)] tabular-nums',
                  item.cls,
                )}
              >
                {item.key === 'bad' ? (
                  <span
                    aria-hidden="true"
                    className="quant-live-blip h-1.5 w-1.5 rounded-full bg-danger-text"
                  />
                ) : null}
                {item.label}
                <span className="font-semibold">{counts[item.key]}</span>
              </span>
            ))}
          </div>
        )}
        {insights.length > 0 ? (
          <Button
            variant="bare"
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="ml-auto inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {open ? t('insightsCollapse') : t('insightsExpand', { count: insights.length })}
            <ChevronDown className={cn('h-3 w-3 transition-transform', open && 'rotate-180')} />
          </Button>
        ) : null}
        <Link
          href="/admin/monitor/alerts"
          className={cn(
            'inline-flex shrink-0 items-center gap-0.5 rounded-md border border-line-container px-1.5 py-0.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
            insights.length === 0 ? 'ml-auto' : 'ml-1',
          )}
        >
          {t('alertsCenter')} <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>
      {open && insights.length > 0 ? (
        <div className="grid gap-1.5 p-2 md:grid-cols-2">
          {insights.map((item, idx) => {
            const style = LEVEL_STYLE[item.level]
            return (
              <div
                key={item.id}
                className={cn('quant-live-log-in rounded-md border px-2.5 py-2', style.box)}
                style={{
                  animationDelay: `${Math.min(idx, 5) * 40}ms`,
                  animationFillMode: 'backwards',
                }}
              >
                <div className="flex items-center gap-1.5 text-size-badge text-muted-foreground">
                  <MonitorTechIcon
                    tone={
                      item.level === 'bad'
                        ? 'danger'
                        : item.level === 'warn'
                          ? 'warning'
                          : item.level === 'good'
                            ? 'success'
                            : 'info'
                    }
                    size="xs"
                  >
                    {style.icon}
                  </MonitorTechIcon>
                  <span>{t(style.labelKey)}</span>
                  <span className="text-muted-foreground/60">·</span>
                  <span>{t(CATEGORY_KEY[item.category])}</span>
                </div>
                <div className="mt-0.5 text-size-caption font-medium leading-snug text-foreground">
                  {item.title}
                </div>
                <p className="mt-0.5 text-size-badge leading-relaxed text-muted-foreground">
                  {item.detail}
                </p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-1.5 text-size-badge">
                  <span className="min-w-0 flex-1 leading-relaxed text-muted-foreground">
                    {item.suggestion}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    {onSelect && item.target ? (
                      <Button
                        variant="bare"
                        type="button"
                        onClick={() => onSelect(item)}
                        className="inline-flex items-center gap-0.5 rounded bg-info/10 px-1.5 py-0.5 font-medium text-info-text hover:bg-info/20"
                      >
                        {item.actionLabel ?? t('locateBelow')} <ChevronDown className="h-3 w-3" />
                      </Button>
                    ) : null}
                    {item.link ? (
                      <Link
                        href={item.link}
                        className="inline-flex items-center gap-0.5 rounded border border-line-container px-1.5 py-0.5 text-foreground hover:bg-muted"
                      >
                        {t('goHandle')} <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    ) : null}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}

const MULTIPLIER_STATUS: Record<LiveMultiplierRow['status'], { labelKey: string; cls: string }> = {
  healthy: { labelKey: 'msHealthy', cls: 'bg-success/10 text-success-text' },
  high_margin: { labelKey: 'msHighMargin', cls: 'bg-info/10 text-info-text' },
  low_margin: { labelKey: 'msLowMargin', cls: 'bg-warning/10 text-warning-text' },
  loss: { labelKey: 'msLoss', cls: 'bg-destructive/10 text-danger-text' },
  unknown_cost: { labelKey: 'msUnknownCost', cls: 'bg-warning/10 text-warning-text' },
  unverified_cost: { labelKey: 'msUnverifiedCost', cls: 'bg-warning/10 text-warning-text' },
  unpriced: { labelKey: 'msUnpriced', cls: 'bg-warning/10 text-warning-text' },
  free: { labelKey: 'msFree', cls: 'bg-muted text-muted-foreground' },
  internal: { labelKey: 'msInternal', cls: 'bg-muted text-muted-foreground' },
  unconfigured: { labelKey: 'msUnconfigured', cls: 'bg-muted text-muted-foreground' },
}

const ACTION_LABEL: Record<
  LiveMultiplierRow['suggestionAction'],
  { labelKey: string; cls: string }
> = {
  hold: { labelKey: 'actHold', cls: 'text-muted-foreground' },
  raise: { labelKey: 'actRaise', cls: 'text-warning-text' },
  lower: { labelKey: 'actLower', cls: 'text-info-text' },
  review: { labelKey: 'actReview', cls: 'text-danger-text' },
}

function InlineStat(props: {
  label: string
  value: string
  tone?: 'default' | 'warn' | 'bad' | 'muted'
}) {
  const toneCls =
    props.tone === 'bad'
      ? 'text-danger-text'
      : props.tone === 'warn'
        ? 'text-warning-text'
        : props.tone === 'muted'
          ? 'text-muted-foreground'
          : 'text-foreground'
  return (
    <span className="inline-flex min-w-0 flex-wrap items-baseline gap-x-1 text-size-badge">
      <span className="whitespace-nowrap text-muted-foreground">{props.label}</span>
      <span className={cn('break-words font-medium tabular-nums', toneCls)}>{props.value}</span>
    </span>
  )
}

const ATTENTION_MULTIPLIER_STATUSES = new Set<LiveMultiplierRow['status']>([
  'loss',
  'low_margin',
  'unknown_cost',
  'unverified_cost',
  'unpriced',
  'unconfigured',
])

function needsMultiplierAttention(row: LiveMultiplierRow): boolean {
  return row.multiplierMismatch || ATTENTION_MULTIPLIER_STATUSES.has(row.status)
}

export function MultiplierAnalysisPanel({ analysis }: { analysis: LiveMultiplierAnalysis }) {
  const t = useTranslations('admin.modelMonitorExtra') as unknown as TFn
  const s = analysis.summary
  const [collapsed, setCollapsed] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [scope, setScope] = React.useState<'all' | 'attention' | 'lower'>('all')
  const [showAll, setShowAll] = React.useState(false)
  const attentionCount = analysis.rows.filter(needsMultiplierAttention).length
  const lowerCount = analysis.rows.filter((r) => r.suggestionAction === 'lower').length
  const visibleRows = analysis.rows.filter((r) => {
    if (!matchesModelQuery(query, [r.model, r.displayName, r.providerCode])) return false
    if (scope === 'attention') return needsMultiplierAttention(r)
    if (scope === 'lower') return r.suggestionAction === 'lower'
    return true
  })
  React.useEffect(() => {
    setShowAll(false)
  }, [query, scope])
  const displayedRows = showAll ? visibleRows : visibleRows.slice(0, 6)
  // 同一活动可能按模型拆成多条排期；展示层按活动文案合并，命中模型取并集，避免重复提示。
  const promotionGroups = (() => {
    const groups = new Map<
      string,
      { promo: LiveMultiplierAnalysis['activePromotions'][number]; ids: Set<string> }
    >()
    for (const promo of analysis.activePromotions) {
      const key = `${promo.name}\u0000${promo.discountLabel}\u0000${promo.endsAt}`
      const existing = groups.get(key)
      if (existing) {
        existing.ids.add(promo.id)
      } else {
        groups.set(key, { promo, ids: new Set([promo.id]) })
      }
    }
    return [...groups.values()]
  })()
  const issuePills = [
    {
      label: t('issueLoss'),
      count: s.lossModels,
      cls: 'bg-destructive/[0.08] text-danger-text',
    },
    {
      label: t('issueLowMargin'),
      count: s.lowMarginModels,
      cls: 'bg-warning/10 text-warning-text',
    },
    {
      label: t('issueMissingCost'),
      count: s.missingCostModels,
      cls: 'bg-warning/10 text-warning-text',
    },
    {
      label: t('issueUnverifiedCost'),
      count: s.unverifiedCostModels,
      cls: 'bg-warning/10 text-warning-text',
    },
    {
      label: t('issueInternal'),
      count: s.internalModels,
      cls: 'border-line-container bg-muted text-muted-foreground',
    },
    {
      label: t('issueUnpriced'),
      count: s.unpricedModels,
      cls: 'bg-warning/10 text-warning-text',
    },
    {
      label: t('issueMismatch'),
      count: s.mismatchModels,
      cls: 'bg-warning/10 text-warning-text',
    },
  ].filter((item) => item.count > 0)
  const issueSummary = t('issueSummary', {
    loss: s.lossModels,
    lowMargin: s.lowMarginModels,
    missingCost: s.missingCostModels,
    internal: s.internalModels,
    unpriced: s.unpricedModels,
    mismatch: s.mismatchModels,
  })
  const statusGroups = [
    {
      key: 'healthy',
      label: t('groupHealthy'),
      tone: 'bg-success/65',
      count: analysis.rows.filter((r) => r.status === 'healthy' || r.status === 'high_margin')
        .length,
    },
    {
      key: 'low',
      label: t('groupLow'),
      tone: 'bg-warning/70',
      count: analysis.rows.filter((r) => r.status === 'low_margin').length,
    },
    {
      key: 'missing',
      label: t('groupMissing'),
      tone: 'bg-warning/40',
      count: analysis.rows.filter(
        (r) =>
          r.status === 'unknown_cost' || r.status === 'unverified_cost' || r.status === 'unpriced',
      ).length,
    },
    {
      key: 'loss',
      label: t('groupLoss'),
      tone: 'bg-destructive/75',
      count: analysis.rows.filter((r) => r.status === 'loss').length,
    },
    {
      key: 'review',
      label: t('groupReview'),
      tone: 'bg-info/55',
      count: analysis.rows.filter((r) => r.status === 'unconfigured').length,
    },
    {
      key: 'quiet',
      label: t('groupQuiet'),
      tone: 'bg-muted-foreground/35',
      count: analysis.rows.filter((r) => r.status === 'free' || r.status === 'internal').length,
    },
  ].filter((group) => group.count > 0)
  const statusGroupTotal = Math.max(
    1,
    statusGroups.reduce((sum, group) => sum + group.count, 0),
  )
  return (
    <section className="group relative overflow-hidden rounded-xl border border-line-container bg-shell-panel transition-colors duration-300 hover:border-line-container-strong">
      <MonitorBeam delay="-2.2s" />
      <div className="flex flex-wrap items-center gap-2 px-3 py-1.5">
        <MonitorTechIcon tone="info" size="sm">
          <Coins />
        </MonitorTechIcon>
        <h2 className="text-label font-medium text-foreground">{t('multTitle')}</h2>
        <span
          className="inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          data-tooltip={t('multTooltip')}
        >
          <Info className="h-3.5 w-3.5" />
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-1 text-size-badge">
          <Button
            variant="bare"
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-expanded={!collapsed}
            className="inline-flex items-center gap-1 rounded-md border border-line-container px-1.5 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {collapsed ? t('expandModule') : t('collapseModule')}
            <ChevronDown
              className={cn('h-3 w-3 transition-transform', !collapsed && 'rotate-180')}
            />
          </Button>
          <Link
            href="/admin/relay/models"
            className="inline-flex items-center gap-1 rounded-md border border-line-container px-1.5 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {t('multManage')} <ArrowUpRight className="h-3 w-3" />
          </Link>
          <Link
            href="/admin/relay/peak-pricing"
            className="inline-flex items-center gap-1 rounded-md border border-line-container px-1.5 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {t('peakPricing')} <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      <div className={collapsed ? 'hidden' : undefined}>
        <div className="relative flex flex-wrap items-center gap-x-4 gap-y-1 bg-muted/20 px-3 py-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <InlineStat label={t('statPublic')} value={`${analysis.publicModels}`} />
            <InlineStat label={t('statActive')} value={`${analysis.analyzedModels}`} />
            <InlineStat
              label={t('statAvgConfig')}
              value={fmtMult(analysis.averageConfiguredMultiplier)}
            />
            <InlineStat
              label={t('statAvgEffective')}
              value={fmtMult(analysis.averageEffectiveMultiplier)}
            />
            <InlineStat
              label={t('statRealCostCoverage')}
              value={`${(s.realCostCoverage * 100).toFixed(1)}%（${s.verifiedCostModels}/${s.publicCostModels}）`}
              tone={
                s.publicCostModels > 0 && s.verifiedCostModels >= s.publicCostModels
                  ? 'default'
                  : 'warn'
              }
            />
            <InlineStat
              label={t('statPeakRule')}
              value={t('statPeakRuleValue', {
                active: analysis.activePeakRuleCount,
                total: analysis.peakRuleCount,
              })}
              tone={analysis.activePeakRuleCount > 0 ? 'default' : 'muted'}
            />
          </div>
          <div
            className="flex flex-wrap items-center gap-1 text-size-badge sm:ml-auto"
            data-tooltip={issueSummary}
          >
            {issuePills.length > 0 ? (
              issuePills.map((item) => (
                <span
                  key={item.label}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md border px-1.5 py-[calc(var(--spacing-2xs)_-_1px)] tabular-nums',
                    item.cls,
                  )}
                >
                  {item.label}
                  <span className="font-semibold">{item.count}</span>
                </span>
              ))
            ) : (
              <span className="text-size-badge text-muted-foreground">{t('riskZero')}</span>
            )}
          </div>
          {promotionGroups.length > 0 ? (
            <div className="flex basis-full flex-wrap items-center gap-1.5">
              {promotionGroups.map(({ promo, ids }) => (
                <div
                  key={[...ids].join('|')}
                  className="flex flex-wrap items-center gap-1 rounded bg-info/[0.05] px-1.5 py-0.5 text-size-badge text-info-text"
                >
                  <Info className="h-3 w-3 shrink-0" />
                  <span>
                    {t('promoText', {
                      name: promo.name,
                      discount: promo.discountLabel,
                      ends: fmtTime(promo.endsAt),
                      models: analysis.rows.filter((r) =>
                        r.pointsPromotion ? ids.has(r.pointsPromotion.id) : false,
                      ).length,
                    })}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 flex h-0.5 overflow-hidden bg-muted/40"
          >
            {statusGroups.map((group) => (
              <span
                key={group.key}
                className={cn('h-full transition-[width] duration-700', group.tone)}
                style={{ width: `${(group.count / statusGroupTotal) * 100}%` }}
              />
            ))}
            <span className="quant-live-agent-scan pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-foreground/25 to-transparent [animation-duration:5s]" />
          </span>
        </div>

        {analysis.rows.length === 0 ? (
          <div className="px-3 py-8 text-center text-label text-muted-foreground">
            {t('multEmpty')}
          </div>
        ) : (
          <>
            <TableFilterBar
              query={query}
              onQueryChange={setQuery}
              placeholder={t('searchModelDisplayChannel')}
              shown={visibleRows.length}
              total={analysis.rows.length}
            >
              <TableFilterChip
                active={scope === 'all'}
                label={t('commonAll')}
                count={analysis.rows.length}
                onClick={() => setScope('all')}
              />
              <TableFilterChip
                active={scope === 'attention'}
                label={t('commonAttention')}
                count={attentionCount}
                onClick={() => setScope('attention')}
              />
              <TableFilterChip
                active={scope === 'lower'}
                label={t('filterLower')}
                count={lowerCount}
                onClick={() => setScope('lower')}
              />
            </TableFilterBar>
            {visibleRows.length === 0 ? (
              <div className="px-3 py-8 text-center text-label text-muted-foreground">
                {t('commonFilterEmpty')}
              </div>
            ) : (
              <>
                <div className="max-h-[420px] overflow-auto">
                  <AdminTable className="w-full min-w-[760px] text-left text-label">
                    <thead className="sticky top-0 z-10 bg-muted text-size-badge text-muted-foreground">
                      <tr>
                        <th className="px-2 py-1.5 font-normal">{t('colModel')}</th>
                        <th className="px-2 py-1.5 text-right font-normal">
                          {t('colCallsRevenue')}
                        </th>
                        <th className="px-2 py-1.5 text-right font-normal">{t('colMultiplier')}</th>
                        <th className="px-2 py-1.5 text-right font-normal">
                          {t('colMarginListed')}
                        </th>
                        <th className="px-2 py-1.5 font-normal">{t('colStatus')}</th>
                        <th className="px-2 py-1.5 font-normal">{t('colSuggestion')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayedRows.map((r) => {
                        const status = MULTIPLIER_STATUS[r.status]
                        const action = ACTION_LABEL[r.suggestionAction]
                        const marginTone =
                          r.estimatedMargin === null
                            ? 'text-muted-foreground'
                            : r.estimatedMargin < 0
                              ? 'text-danger-text'
                              : r.estimatedMargin < 0.1
                                ? 'text-warning-text'
                                : 'text-foreground'
                        const observedBaseline =
                          r.effectiveRelayMultiplierBeforePromotion ?? r.effectiveRelayMultiplier
                        const observedDiff =
                          r.observedMultiplier !== null && observedBaseline !== null
                            ? r.observedMultiplier - observedBaseline
                            : null
                        return (
                          <tr
                            key={r.model}
                            className={cn(
                              '  transition-colors duration-200 hover:bg-muted/30',
                              r.multiplierMismatch && 'bg-warning/[0.04]',
                            )}
                          >
                            <td className="max-w-[220px] px-2 py-1.5 align-top">
                              <div
                                className="truncate font-mono text-size-caption"
                                data-tooltip={r.model}
                              >
                                {r.model}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1 text-size-badge text-muted-foreground">
                                {r.displayName ? (
                                  <span className="truncate">{r.displayName}</span>
                                ) : null}
                                {r.providerCode ? (
                                  <span className="rounded bg-muted px-1 py-0.5">
                                    {r.providerCode}
                                  </span>
                                ) : null}
                                {r.costSourceLabel ? (
                                  <span
                                    className={cn(
                                      'rounded px-1 py-0.5',
                                      r.realCost
                                        ? 'bg-success/10 text-success-text'
                                        : r.costSource === 'unverified' ||
                                            r.costSource === 'missing'
                                          ? 'bg-warning/10 text-warning-text'
                                          : 'bg-muted text-muted-foreground',
                                    )}
                                    data-tooltip={[r.costSourceDescription, r.costSourceHint]
                                      .filter(Boolean)
                                      .join('；')}
                                  >
                                    {r.costSourceLabel}
                                  </span>
                                ) : null}
                                {r.configuredMultiplier !== null && !r.isPublic ? (
                                  <span className="rounded bg-muted px-1 py-0.5">
                                    {t('hiddenChannel')}
                                  </span>
                                ) : null}
                                {r.pointsMultiplier !== null ? (
                                  <span
                                    className="rounded bg-info/10 px-1 py-0.5 text-info-text"
                                    data-tooltip={
                                      r.pointsPromotion
                                        ? `${r.pointsPromotion.name} · ${r.pointsPromotion.discountLabel}`
                                        : undefined
                                    }
                                  >
                                    {t('pointsLabel')}{' '}
                                    {r.pointsBaseMultiplier !== null &&
                                    r.pointsBaseMultiplier !== r.pointsMultiplier
                                      ? `${fmtMult(r.pointsBaseMultiplier)} → ${fmtMult(r.pointsMultiplier)}`
                                      : fmtMult(r.pointsMultiplier)}
                                    {r.pointsPromotion
                                      ? ` · ${r.pointsPromotion.discountLabel}`
                                      : ''}
                                  </span>
                                ) : null}
                                {r.costSourceHint ? (
                                  <span className="w-full text-warning-text">
                                    {r.costSourceHint}
                                  </span>
                                ) : null}
                              </div>
                            </td>
                            <td className="px-2 py-1.5 text-right align-top tabular-nums">
                              <div>{t('callsCountUnit', { calls: r.calls })}</div>
                              <div className="text-size-badge text-muted-foreground">
                                {fmtYuan(r.revenueCents)}
                              </div>
                            </td>
                            <td className="px-2 py-1.5 text-right align-top tabular-nums">
                              <div>
                                {fmtMult(r.configuredMultiplier)}{' '}
                                <span className="text-muted-foreground">→</span>{' '}
                                {fmtMult(r.effectiveRelayMultiplier)}
                              </div>
                              <div className="text-size-badge text-muted-foreground">
                                {r.peakMultiplier !== 1
                                  ? t('peakMultPrefix', { value: r.peakMultiplier.toFixed(2) })
                                  : ''}
                                {r.pointsPromotion &&
                                r.effectiveRelayMultiplierBeforePromotion !== null
                                  ? t('promoBeforePrefix', {
                                      value: r.effectiveRelayMultiplierBeforePromotion.toFixed(2),
                                    })
                                  : ''}
                                {r.observedMultiplier !== null ? (
                                  <span
                                    className={cn(
                                      r.multiplierMismatch && 'font-medium text-warning-text',
                                    )}
                                  >
                                    {t('observedWith', {
                                      mult: fmtMult(r.observedMultiplier),
                                      calls: r.multiplierCalls,
                                      deviation:
                                        r.multiplierMismatch && observedDiff !== null
                                          ? t('observedDeviationSuffix', {
                                              value: `${observedDiff >= 0 ? '+' : ''}${observedDiff.toFixed(2)}`,
                                            })
                                          : '',
                                    })}
                                  </span>
                                ) : (
                                  t('observedNoRecord')
                                )}
                              </div>
                            </td>
                            <td className="px-2 py-1.5 text-right align-top tabular-nums">
                              <div className={marginTone}>
                                {t(
                                  r.realCost
                                    ? r.pointsPromotion
                                      ? 'promoListed'
                                      : 'listed'
                                    : 'referenceListed',
                                )}{' '}
                                {r.estimatedMargin === null
                                  ? t('cannotEstimate')
                                  : fmtPct(r.estimatedMargin)}
                              </div>
                              <div className="text-size-badge text-muted-foreground">
                                {t(r.realCost ? 'actual' : 'referenceActual')}{' '}
                                <span
                                  className={cn(
                                    'font-medium',
                                    r.actualMargin === null
                                      ? 'text-muted-foreground'
                                      : r.actualMargin < 0
                                        ? 'text-danger-text'
                                        : r.actualMargin < 0.1
                                          ? 'text-warning-text'
                                          : 'text-foreground',
                                  )}
                                >
                                  {r.actualMargin === null ? '—' : fmtPct(r.actualMargin)}
                                </span>
                              </div>
                            </td>
                            <td className="px-2 py-1.5 align-top">
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-size-badge',
                                  status.cls,
                                )}
                              >
                                {r.status === 'loss' ? (
                                  <span
                                    aria-hidden="true"
                                    className="quant-live-blip h-1 w-1 rounded-full bg-danger-text"
                                  />
                                ) : null}
                                {t(status.labelKey)}
                              </span>
                              {r.multiplierMismatch ? (
                                <div className="mt-0.5 text-size-badge text-warning-text">
                                  {t('mismatchObserved')}
                                </div>
                              ) : null}
                            </td>
                            <td className="max-w-[200px] px-2 py-1.5 align-top">
                              <div className={cn('text-size-badge font-medium', action.cls)}>
                                {t(action.labelKey)}
                                {r.suggestedMultiplier !== null &&
                                r.configuredMultiplier !== null &&
                                Math.abs(r.suggestedMultiplier - r.configuredMultiplier) > 0.001
                                  ? t('suggestMultSuffix', { mult: fmtMult(r.suggestedMultiplier) })
                                  : ''}
                              </div>
                              <div
                                className="mt-0.5 line-clamp-1 text-size-badge text-muted-foreground"
                                data-tooltip={r.suggestionText}
                              >
                                {r.suggestionText}
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </AdminTable>
                </div>
                {visibleRows.length > 6 ? (
                  <div className="flex justify-center py-1.5">
                    <Button
                      variant="bare"
                      type="button"
                      onClick={() => setShowAll((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      {showAll
                        ? t('commonCollapseList')
                        : t('commonExpandAll', { count: visibleRows.length })}
                      <ChevronDown
                        className={cn('h-3 w-3 transition-transform', showAll && 'rotate-180')}
                      />
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </>
        )}
      </div>
    </section>
  )
}

const GRADE_KEY: Record<LiveConnectivityRow['grade']['tier'], string> = {
  excellent: 'gradeExcellent',
  good: 'gradeGood',
  fair: 'gradeFair',
  poor: 'gradePoor',
  insufficient: 'gradeInsufficient',
}

const TEST_STATUS_LABEL: Record<
  LiveConnectivityRow['testStatus'],
  { labelKey: string; cls: string }
> = {
  PASS: { labelKey: 'testPass', cls: 'bg-success/10 text-success-text' },
  FAIL: { labelKey: 'testFail', cls: 'bg-destructive/10 text-danger-text' },
  never: { labelKey: 'testNever', cls: 'bg-muted text-muted-foreground' },
}

const ERROR_KIND_LABEL: Array<{ key: keyof LiveConnectivityBreakdown; labelKey: string }> = [
  { key: 'auth', labelKey: 'errAuth' },
  { key: 'rateLimit', labelKey: 'errRateLimit' },
  { key: 'server', labelKey: 'errServer' },
  { key: 'timeout', labelKey: 'errTimeout' },
  { key: 'client', labelKey: 'errClient' },
  { key: 'other', labelKey: 'errOther' },
]

const ERROR_KIND_TONE: Record<keyof LiveConnectivityBreakdown, string> = {
  auth: 'bg-warning/75',
  rateLimit: 'bg-info/70',
  server: 'bg-destructive/70',
  timeout: 'bg-warning/45',
  client: 'bg-info/40',
  other: 'bg-muted-foreground/35',
}

function errorSummary(breakdown: LiveConnectivityBreakdown, t: TFn): string {
  const parts = ERROR_KIND_LABEL.filter(({ key }) => breakdown[key] > 0).map(
    ({ key, labelKey }) => `${t(labelKey)} ${breakdown[key]}`,
  )
  return parts.length > 0 ? parts.join(' · ') : t('noError')
}

function ConnectivityTrendChart({ series }: { series: LiveConnectivityReport['series'] }) {
  const t = useTranslations('admin.modelMonitorExtra') as unknown as TFn
  const maxCalls = Math.max(1, ...series.map((p) => p.calls))
  const peakBucket = series.reduce(
    (best, p) => (p.calls > best.calls ? p : best),
    series[0] ?? { bucket: '—', calls: 0, errors: 0, errorRate: null },
  )
  const lastActiveIndex = series.reduce((last, p, idx) => (p.calls > 0 ? idx : last), -1)
  const tickIdx = new Set<number>()
  if (series.length > 0) {
    tickIdx.add(0)
    tickIdx.add(series.length - 1)
    tickIdx.add(Math.floor((series.length - 1) / 2))
    if (series.length > 8) {
      tickIdx.add(Math.floor((series.length - 1) / 4))
      tickIdx.add(Math.floor(((series.length - 1) * 3) / 4))
    }
  }
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-size-badge text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-xs bg-info/40" /> {t('trendCalls')}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-xs bg-destructive/70" />{' '}
          {t('trendFailedCalls')}
        </span>
        <span className="ml-auto">
          {t('trendPeak', {
            calls: peakBucket.calls,
            bucket:
              peakBucket.bucket !== '—' ? t('trendPeakBucket', { bucket: peakBucket.bucket }) : '',
          })}
        </span>
      </div>
      <div className="flex h-32 items-stretch gap-2">
        <div className="flex w-full flex-col">
          <div className="relative flex flex-1 items-end gap-1 overflow-hidden rounded-md bg-muted/20 px-2 pt-2">
            <span
              aria-hidden="true"
              className="quant-live-agent-scan pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-info/[0.08] to-transparent [animation-duration:5.6s]"
            />
            {series.map((p, i) => {
              const callsHeight = p.calls > 0 ? Math.max(4, (p.calls / maxCalls) * 100) : 0
              const errorHeight = p.calls > 0 ? (p.errors / p.calls) * 100 : 0
              return (
                <div
                  key={p.bucket}
                  className="flex h-full flex-1 items-end"
                  data-tooltip={t('trendBucketTooltip', {
                    bucket: p.bucket,
                    calls: p.calls,
                    errors: p.errors,
                    rate: fmtPct(p.errorRate),
                  })}
                >
                  <div
                    className="relative w-full rounded-t bg-gradient-to-t from-info/20 to-info/55 transition-[filter] duration-200 hover:brightness-110"
                    style={{ height: `${callsHeight}%` }}
                  >
                    {i === lastActiveIndex ? (
                      <span
                        aria-hidden="true"
                        className="quant-live-blip absolute -top-1.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-info"
                      />
                    ) : null}
                    {p.errors > 0 ? (
                      <div
                        className="absolute bottom-0 w-full rounded-t bg-gradient-to-t from-destructive/65 to-destructive/85"
                        style={{ height: `${errorHeight}%` }}
                      />
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="relative mt-1 h-4 text-size-badge text-muted-foreground">
            {series.map((p, i) =>
              tickIdx.has(i) ? (
                <span
                  key={`${p.bucket}-${i}`}
                  className={cn(
                    'absolute -translate-x-1/2 whitespace-nowrap tabular-nums',
                    i === series.length - 1 && 'font-medium text-info-text',
                  )}
                  style={{
                    left: series.length <= 1 ? '50%' : `${((i + 0.5) / series.length) * 100}%`,
                  }}
                >
                  {p.bucket}
                </span>
              ) : null,
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function RealtimeThroughputChart({ series }: { series: LiveConnectivityReport['realtimeSeries'] }) {
  const t = useTranslations('admin.modelMonitorExtra') as unknown as TFn
  const maxTokens = Math.max(1, ...series.map((p) => p.tokens))
  const lastActiveIndex = series.reduce((last, p, idx) => (p.tokens > 0 ? idx : last), -1)
  const totals = series.reduce(
    (acc, p) => ({
      calls: acc.calls + p.calls,
      errors: acc.errors + p.errors,
      tokens: acc.tokens + p.tokens,
    }),
    { calls: 0, errors: 0, tokens: 0 },
  )
  const tickIdx = new Set([0, 7, 14, 21, series.length - 1])
  return (
    <div>
      <div className="mb-1.5 text-size-badge font-medium text-foreground">{t('rtTitle')}</div>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-size-badge text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-xs bg-info/40" /> {t('rtPerMinute')}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-xs bg-destructive/70" />{' '}
          {t('rtMinuteFailed')}
        </span>
        <span className="ml-auto">
          {t('rtSummary', {
            calls: totals.calls,
            errors: totals.errors,
            tokens: fmtTokenCount(totals.tokens, t),
          })}
        </span>
      </div>
      {totals.calls === 0 && totals.tokens === 0 ? (
        <div className="relative flex h-28 flex-col items-center justify-center gap-2 overflow-hidden rounded-md bg-muted/20 px-3">
          <span
            aria-hidden="true"
            className="quant-live-agent-scan pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-info/[0.08] to-transparent [animation-duration:5.2s]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-4 top-1/2 h-px -translate-y-1/2 overflow-hidden"
          >
            <svg
              viewBox="0 0 200 2"
              preserveAspectRatio="none"
              className="h-0.5 w-full text-info/50"
            >
              <line
                x1="0"
                y1="1"
                x2="200"
                y2="1"
                stroke="currentColor"
                strokeWidth="0.7"
                strokeDasharray="2 5"
                opacity="0.45"
              />
              <line
                x1="0"
                y1="1"
                x2="200"
                y2="1"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeDasharray="18 182"
                className="quant-live-dash"
              />
            </svg>
          </span>
          <StatusPill toneClassName="relative gap-1.5 border border-line-container bg-shell-panel/85 text-size-badge text-muted-foreground font-normal whitespace-normal">
            <LivePulse />
            <span className="font-medium text-foreground">{t('listening')}</span>
            <span className="text-muted-foreground/70">·</span>
            <span>{t('refreshEvery5s')}</span>
          </StatusPill>
          <span className="relative text-size-badge text-muted-foreground">{t('rtEmpty')}</span>
        </div>
      ) : (
        <div className="flex h-28 flex-col">
          <div className="relative flex flex-1 items-end gap-1 overflow-hidden rounded-md bg-muted/20 px-2 pt-2">
            <span
              aria-hidden="true"
              className="quant-live-agent-scan pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-info/[0.08] to-transparent [animation-duration:5.2s]"
            />
            {series.map((p, i) => {
              const height = p.tokens > 0 ? Math.max(4, (p.tokens / maxTokens) * 100) : 0
              return (
                <div
                  key={p.bucket}
                  className="flex h-full flex-1 items-end"
                  data-tooltip={t('rtBucketTooltip', {
                    bucket: p.bucket,
                    calls: p.calls,
                    errors: p.errors,
                    rate: fmtPct(p.errorRate),
                    tokens: p.tokens.toLocaleString('zh-CN'),
                    qps: fmtRate(p.qps),
                    tps: fmtRate(p.tps),
                  })}
                >
                  <div
                    className={cn(
                      'relative w-full rounded-t transition-[filter] duration-200 hover:brightness-110',
                      p.errors > 0
                        ? 'bg-gradient-to-t from-destructive/35 to-destructive/70'
                        : 'bg-gradient-to-t from-info/20 to-info/55',
                    )}
                    style={{ height: `${height}%` }}
                  >
                    {i === lastActiveIndex ? (
                      <span
                        aria-hidden="true"
                        className="quant-live-blip absolute -top-1.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-info"
                      />
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="relative mt-1 h-4 text-size-badge text-muted-foreground">
            {series.map((p, i) =>
              tickIdx.has(i) ? (
                <span
                  key={`${p.bucket}-${i}`}
                  className={cn(
                    'absolute -translate-x-1/2 whitespace-nowrap tabular-nums',
                    i === series.length - 1 && 'font-medium text-info-text',
                  )}
                  style={{
                    left: series.length <= 1 ? '50%' : `${((i + 0.5) / series.length) * 100}%`,
                  }}
                >
                  {p.bucket}
                </span>
              ) : null,
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/** 近 30 分钟每分钟 Token 轨迹：卡片内常驻微柱条 + 扫描光带，无调用时保留监听基线。 */
function RealtimePulseStrip({ series }: { series: LiveConnectivityReport['realtimeSeries'] }) {
  const t = useTranslations('admin.modelMonitorExtra') as unknown as TFn
  const maxTokens = Math.max(1, ...series.map((p) => p.tokens))
  const totalTokens = series.reduce((sum, p) => sum + p.tokens, 0)
  return (
    <div
      role="img"
      aria-label={t('stripAria', { tokens: fmtTokenCount(totalTokens, t) })}
      data-tooltip={t('stripTitle')}
      className="relative mt-2 h-2.5 overflow-hidden rounded-xs"
    >
      <div className="flex h-full items-end gap-[2px]">
        {series.length > 0 ? (
          series.map((p) => {
            const height =
              p.tokens > 0 ? Math.max(18, Math.round((p.tokens / maxTokens) * 100)) : 10
            return (
              <span
                key={p.bucket}
                className={cn(
                  'min-w-0 flex-1 rounded-t-xs transition-[height] duration-500',
                  p.errors > 0
                    ? 'bg-gradient-to-t from-destructive/35 to-destructive/75'
                    : p.tokens > 0
                      ? 'bg-gradient-to-t from-info/30 to-info/80'
                      : 'bg-info/20',
                )}
                style={{ height: `${height}%` }}
              />
            )
          })
        ) : (
          <span className="h-[10%] w-full rounded-xs bg-info/20" />
        )}
      </div>
      <span
        aria-hidden="true"
        className="quant-live-agent-scan pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-info/30 to-transparent [animation-duration:4.4s]"
      />
    </div>
  )
}

export function ConnectivityAnalysisPanel({
  connectivity,
  allConnectivity,
  defaultScope = 'all',
  onSelectModel,
}: {
  /** 仅对外业务口径（经营账本同源） */
  connectivity: LiveConnectivityReport
  /** 全部调用口径（含内部自用/测试），切换后复用同一套连通性面板 */
  allConnectivity?: LiveConnectivityReport
  /** 初始统计范围，跟随大屏“对外经营 / 全量观测”视角 */
  defaultScope?: 'all' | 'external'
  onSelectModel?: (model: string) => void
}) {
  const t = useTranslations('admin.modelMonitorExtra') as unknown as TFn
  const [dataScope, setDataScope] = React.useState<'all' | 'external'>(
    allConnectivity ? defaultScope : 'external',
  )
  const [collapsed, setCollapsed] = React.useState(false)
  const active = dataScope === 'all' && allConnectivity ? allConnectivity : connectivity
  const s = active.summary
  // 质量评级 / 错误率只统计真实业务调用，测试与探测调用单独剔除并明示样本数。
  const ratedCalls = s.ratedCalls ?? s.calls
  const ratedErrorRate = s.ratedErrorRate ?? s.errorRate
  const testCalls = s.testCalls ?? 0
  const successRate = ratedErrorRate === null ? null : 1 - ratedErrorRate
  const last1hSuccess = s.last1h.errorRate === null ? null : 1 - s.last1h.errorRate
  const grade = s.grade
  const seriesMaxCalls = Math.max(0, ...active.series.map((p) => p.calls))
  const totalErrors = ERROR_KIND_LABEL.reduce((sum, { key }) => sum + s.errorBreakdown[key], 0)
  const [query, setQuery] = React.useState('')
  const [scope, setScope] = React.useState<
    'all' | 'degraded' | 'error' | 'probe_fail' | 'internal' | 'external'
  >('all')
  const [showAll, setShowAll] = React.useState(false)
  const [expandedRow, setExpandedRow] = React.useState<string | null>(null)
  const [trendOpen, setTrendOpen] = React.useState(false)
  const [chartMode, setChartMode] = React.useState<'realtime' | 'window'>('realtime')
  const degradedCount = active.rows.filter((r) => r.degraded).length
  const errorCount = active.rows.filter((r) => (r.ratedErrors ?? r.errors) > 0).length
  const probeFailCount = active.rows.filter((r) => r.testStatus === 'FAIL').length
  const internalCount = active.rows.filter((r) => (r.internalCalls ?? 0) > 0).length
  const externalCount = active.rows.filter((r) => (r.externalCalls ?? r.calls) > 0).length
  const visibleRows = active.rows.filter((r) => {
    if (!matchesModelQuery(query, [r.model, r.displayName, r.providerCode, r.lastError])) {
      return false
    }
    if (scope === 'degraded') return r.degraded
    if (scope === 'error') return (r.ratedErrors ?? r.errors) > 0
    if (scope === 'probe_fail') return r.testStatus === 'FAIL'
    if (scope === 'internal') return (r.internalCalls ?? 0) > 0
    if (scope === 'external') return (r.externalCalls ?? r.calls) > 0
    return true
  })
  React.useEffect(() => {
    setShowAll(false)
  }, [query, scope])
  const displayedRows = showAll ? visibleRows : visibleRows.slice(0, 6)
  const successTone =
    successRate === null
      ? 'text-muted-foreground'
      : successRate >= 0.95
        ? 'text-success-text'
        : successRate >= 0.8
          ? 'text-warning-text'
          : 'text-danger-text'
  const successRailTone =
    successRate === null
      ? 'bg-muted-foreground/25'
      : successRate >= 0.95
        ? 'bg-success/70'
        : successRate >= 0.8
          ? 'bg-warning/70'
          : 'bg-destructive/70'
  const last1hErrorWidth = Math.max(
    0,
    Math.min(100, Math.round((s.last1h.errorRate ?? 0) * 1000) / 10),
  )
  const errorTone =
    (ratedErrorRate ?? 0) > 0.1
      ? 'text-danger-text'
      : (ratedErrorRate ?? 0) > 0.02
        ? 'text-warning-text'
        : 'text-muted-foreground'
  const last1hTone =
    (s.last1h.errorRate ?? 0) > 0.1
      ? 'text-danger-text'
      : (s.last1h.errorRate ?? 0) > 0.02
        ? 'text-warning-text'
        : 'text-foreground'
  const last1hRailTone =
    last1hTone === 'text-danger-text'
      ? 'bg-destructive/70'
      : last1hTone === 'text-warning-text'
        ? 'bg-warning/70'
        : 'bg-info/55'
  const realtimeActive = s.realtime5m.calls > 0 || s.realtime5m.tokens > 0
  const rt1m = s.realtime1m ?? s.realtime5m
  const liveActive = rt1m.calls > 0 || rt1m.tokens > 0 || realtimeActive
  const lastCallText = s.lastCallAt
    ? `${fmtAgo(s.lastCallAt, t)}（${fmtTime(s.lastCallAt)}）`
    : t('windowNoCalls')
  const silentNow = s.calls > 0 && s.last1h.calls === 0
  const probeAgeHours = s.testSummary.lastTestedAt
    ? (Date.now() - new Date(s.testSummary.lastTestedAt).getTime()) / 3600_000
    : null
  const probeStale = probeAgeHours !== null && Number.isFinite(probeAgeHours) && probeAgeHours >= 24
  const tokenPrompt = Math.max(0, s.promptTokens)
  const tokenCompletion = Math.max(0, s.completionTokens)
  const tokenSplitTotal = tokenPrompt + tokenCompletion
  const tokenPromptPct = tokenSplitTotal > 0 ? (tokenPrompt / tokenSplitTotal) * 100 : 50
  const tokenCompletionPct = 100 - tokenPromptPct
  return (
    <section className="group relative overflow-hidden rounded-xl border border-line-container bg-shell-panel transition-colors duration-300 hover:border-line-container-strong">
      <MonitorBeam delay="-4.1s" />
      <div className="flex flex-wrap items-center gap-2 px-3 py-1.5">
        <MonitorTechIcon tone="info" size="sm">
          <Wifi />
        </MonitorTechIcon>
        <h2 className="text-label font-medium text-foreground">{t('connTitle')}</h2>
        <span
          className="inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          data-tooltip={t('connTooltip')}
        >
          <Info className="h-3.5 w-3.5" />
        </span>
        {allConnectivity ? (
          <div
            className="inline-flex items-center gap-0.5 rounded-md border border-line-container bg-muted/30 p-0.5 text-size-badge"
            role="group"
            aria-label={t('scopeSwitchAria')}
          >
            <Button size="auto"
              variant="bare"
              type="button"
              onClick={() => setDataScope('all')}
              aria-pressed={dataScope === 'all'}
              className={cn(
                'rounded-md px-1.5 py-0.5 transition-colors',
                dataScope === 'all'
                  ? 'bg-info/10 font-medium text-info-text'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              {t('scopeAllCalls')}
            </Button>
            <Button size="auto"
              variant="bare"
              type="button"
              onClick={() => setDataScope('external')}
              aria-pressed={dataScope === 'external'}
              className={cn(
                'rounded-md px-1.5 py-0.5 transition-colors',
                dataScope === 'external'
                  ? 'bg-info/10 font-medium text-info-text'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              {t('scopeExternalOnly')}
            </Button>
          </div>
        ) : null}
        {allConnectivity && dataScope === 'all' ? (
          <span className="inline-flex items-center rounded-md bg-muted/40 px-1.5 py-0.5 text-size-badge tabular-nums text-muted-foreground">
            {t('scopeSplit', {
              external: s.externalCalls ?? s.calls,
              internal: s.internalCalls ?? 0,
            })}
          </span>
        ) : null}
        <span
          className="inline-flex items-center rounded-md border border-line-container bg-muted/30 px-1.5 py-0.5 text-size-badge tabular-nums text-muted-foreground"
          data-tooltip={t('ratedBadge', { rated: ratedCalls, test: testCalls })}
        >
          {t('ratedBadge', { rated: ratedCalls, test: testCalls })}
        </span>
        <span className="inline-flex items-center gap-1 rounded-md bg-info/[0.06] px-1.5 py-[calc(var(--spacing-2xs)_-_1px)] text-size-badge text-info-text">
          <LiveSignalMeter />
          <span>{t('realtimeMonitor')}</span>
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-size-badge',
            grade.tier === 'poor' || grade.tier === 'fair'
              ? 'bg-warning/10 text-warning-text'
              : grade.tier === 'insufficient'
                ? 'bg-muted text-muted-foreground'
                : 'bg-success/10 text-success-text',
          )}
          data-tooltip={t('windowGradeTitle', {
            window:
              active.window === 'today'
                ? t('windowToday')
                : active.window === '1h'
                  ? t('window1h')
                  : active.window === '24h'
                    ? t('window24h')
                    : active.window === '7d'
                      ? t('window7d')
                      : t('window30d'),
            sample: grade.sample,
          })}
        >
          {grade.tier === 'poor' || grade.tier === 'fair' ? (
            <span
              aria-hidden="true"
              className="quant-live-blip h-1.5 w-1.5 rounded-full bg-warning-text"
            />
          ) : null}
          {grade.score !== null
            ? t('windowGradeScore', { grade: t(GRADE_KEY[grade.tier]), score: grade.score })
            : t('windowGrade', { grade: t(GRADE_KEY[grade.tier]) })}
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-md border px-1.5 py-[calc(var(--spacing-2xs)_-_1px)] text-size-badge',
            silentNow
              ? 'bg-warning/10 text-warning-text'
              : 'border-line-container bg-muted/30 text-muted-foreground',
          )}
          data-tooltip={
            s.lastCallAt ? t('lastCallTitle', { time: fmtTime(s.lastCallAt) }) : undefined
          }
        >
          {silentNow ? t('silentBadge') : liveActive ? t('liveTraffic') : t('lowTraffic')}
          <span className="opacity-70">{t('lastCallAgo', { ago: fmtAgo(s.lastCallAt, t) })}</span>
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-1 text-size-badge">
          <Button
            variant="bare"
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-expanded={!collapsed}
            className="inline-flex items-center gap-1 rounded-md border border-line-container px-1.5 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {collapsed ? t('expandModule') : t('collapseModule')}
            <ChevronDown
              className={cn('h-3 w-3 transition-transform', !collapsed && 'rotate-180')}
            />
          </Button>
          <Link
            href="/admin/relay/logs"
            className="inline-flex items-center gap-1 rounded-md border border-line-container px-1.5 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {t('callLogs')} <ArrowUpRight className="h-3 w-3" />
          </Link>
          <Link
            href="/admin/ai-models"
            className="inline-flex items-center gap-1 rounded-md border border-line-container px-1.5 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {t('modelProbe')} <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      <div className={collapsed ? 'hidden' : undefined}>
        <div className="grid grid-cols-1 gap-3 min-[520px]:grid-cols-2 min-[860px]:grid-cols-4">
          <div className="relative overflow-hidden bg-shell-panel px-3 py-2 transition-colors duration-300 hover:bg-muted/20">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-size-badge font-medium text-foreground">
                <MonitorTechIcon
                  tone={
                    successRate === null
                      ? 'neutral'
                      : successRate >= 0.95
                        ? 'success'
                        : successRate >= 0.8
                          ? 'warning'
                          : 'danger'
                  }
                  size="xs"
                >
                  <ShieldCheck />
                </MonitorTechIcon>
                <span>{t('windowQuality')}</span>
              </div>
              <span className="text-size-badge tabular-nums text-muted-foreground">
                {t('callsCount', { calls: s.calls })}
                {testCalls > 0 ? ` · ${t('testExcludedShort', { test: testCalls })}` : ''}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
              <span className={cn('section-title leading-none tabular-nums', successTone)}>
                {fmtPct(successRate)}
              </span>
              <span className="text-size-badge text-muted-foreground">{t('successRate')}</span>
              <span className={cn('ml-auto text-size-badge font-medium tabular-nums', errorTone)}>
                {t('errorRateValue', { rate: fmtPct(ratedErrorRate) })}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <InlineStat label={t('statAvgLatency')} value={fmtLatency(s.avgLatencyMs, t)} />
              <InlineStat label={t('statP95')} value={fmtLatency(s.p95LatencyMs, t)} />
              <InlineStat label={t('statTtft')} value={fmtLatency(s.ttftP95Ms, t)} />
            </div>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-muted/50"
            >
              <span
                className={cn(
                  'relative block h-full rounded-r-full transition-[width] duration-700',
                  successRailTone,
                )}
                style={{
                  width: `${Math.max(0, Math.min(100, (successRate ?? 0) * 100))}%`,
                }}
              >
                {successRate !== null ? (
                  <span
                    className={cn(
                      'quant-live-blip absolute right-0 top-1/2 h-1 w-1 -translate-y-1/2 translate-x-1/2 rounded-full',
                      successRailTone,
                    )}
                  />
                ) : null}
              </span>
            </span>
          </div>
          <div className="relative overflow-hidden bg-shell-panel px-3 py-2 transition-colors duration-300 hover:bg-muted/20">
            <span
              aria-hidden="true"
              className={cn(
                'quant-live-agent-scan pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent to-transparent [animation-duration:5s]',
                realtimeActive ? 'via-info/[0.08] opacity-100' : 'via-info/[0.04] opacity-70',
              )}
            />
            <div className="flex items-center gap-1.5 text-size-badge font-medium text-foreground">
              <MonitorTechIcon tone="info" size="xs">
                <Gauge />
              </MonitorTechIcon>
              <span className={cn('inline-flex', !realtimeActive && 'opacity-50')}>
                <LivePulse />
              </span>
              <span>{t('rt1mTitle')}</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
              <span
                className={cn(
                  'section-title leading-none tabular-nums',
                  rt1m.tps > 0 ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                {fmtRate(rt1m.tps)}
              </span>
              <span className="text-size-badge text-muted-foreground">TPS</span>
              <span className="ml-auto text-size-badge tabular-nums text-muted-foreground">
                QPS {fmtRate(rt1m.qps)} · RPM {fmtRate(rt1m.rpm, 1)}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <InlineStat
                label={t('stat1mCalls')}
                value={t('callsCountUnit', { calls: rt1m.calls })}
              />
              <InlineStat
                label={t('statFailed')}
                value={t('callsCountUnit', { calls: rt1m.errors })}
                tone={rt1m.errors > 0 ? 'warn' : 'muted'}
              />
              <InlineStat
                label={t('statToken')}
                value={fmtTokenCount(rt1m.tokens, t)}
                tone={rt1m.tokens > 0 ? 'default' : 'muted'}
              />
              <InlineStat
                label={t('stat5m')}
                value={t('last5mVal', {
                  calls: s.realtime5m.calls,
                  tokens: fmtTokenCount(s.realtime5m.tokens, t),
                })}
                tone="muted"
              />
              {silentNow ? (
                <span className="text-size-badge text-warning-text">
                  {t('silenceShort', { ago: fmtAgo(s.lastCallAt, t) })}
                </span>
              ) : !liveActive ? (
                <span className="text-size-badge text-muted-foreground">
                  {t('listeningNoCalls')}
                </span>
              ) : null}
            </div>
            <RealtimePulseStrip series={active.realtimeSeries ?? []} />
          </div>
          <div className="relative overflow-hidden bg-shell-panel px-3 py-2 transition-colors duration-300 hover:bg-muted/20">
            <div className="flex items-center justify-between gap-2">
              <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-size-badge font-medium text-foreground">
                <MonitorTechIcon tone="info" size="xs">
                  <Cpu />
                </MonitorTechIcon>
                <span>{t('tokenGen')}</span>
              </div>
              <span className="min-w-0 flex-1 text-right text-size-badge leading-tight tabular-nums text-muted-foreground">
                {t('avgGen', {
                  value:
                    s.avgGenerationTps === null
                      ? '—'
                      : t('tokenPerSec', { value: fmtRate(s.avgGenerationTps, 1) }),
                })}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
              <span className="section-title leading-none tabular-nums">
                {fmtTokenCount(s.tokens, t)}
              </span>
              <span className="text-size-badge text-muted-foreground">{t('windowToken')}</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <InlineStat
                label={t('statInput')}
                value={fmtTokenCount(s.promptTokens, t)}
                tone="muted"
              />
              <InlineStat
                label={t('statOutput')}
                value={fmtTokenCount(s.completionTokens, t)}
                tone="muted"
              />
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <InlineStat label={t('statActiveModels')} value={`${s.activeModels}`} />
              <InlineStat
                label={t('statDegraded')}
                value={`${s.degradedModels}`}
                tone={s.degradedModels > 0 ? 'bad' : 'default'}
              />
              <InlineStat
                label={t('statErrorModels')}
                value={`${s.errorModels}`}
                tone={s.errorModels > 0 ? 'warn' : 'default'}
              />
            </div>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 flex h-0.5 overflow-hidden bg-muted/50"
            >
              <span
                className="h-full bg-info/55 transition-[width] duration-700"
                style={{ width: `${tokenPromptPct}%` }}
              />
              <span
                className="relative h-full bg-success/65 transition-[width] duration-700"
                style={{ width: `${tokenCompletionPct}%` }}
              >
                {tokenSplitTotal > 0 ? (
                  <span className="quant-live-blip absolute right-0 top-1/2 h-1 w-1 -translate-y-1/2 translate-x-1/2 rounded-full bg-success-text" />
                ) : null}
              </span>
            </span>
          </div>
          <div className="relative overflow-hidden bg-shell-panel px-3 py-2 transition-colors duration-300 hover:bg-muted/20">
            <div className="flex items-center gap-1.5 text-size-badge font-medium text-foreground">
              <MonitorTechIcon
                tone={
                  last1hTone === 'text-danger-text'
                    ? 'danger'
                    : last1hTone === 'text-warning-text'
                      ? 'warning'
                      : 'info'
                }
                size="xs"
              >
                <Radar />
              </MonitorTechIcon>
              <span>{t('recentProbe')}</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
              <span className={cn('section-title leading-none tabular-nums', last1hTone)}>
                {fmtPct(s.last1h.errorRate)}
              </span>
              <span className="text-size-badge text-muted-foreground">{t('last1hErr')}</span>
              <span className="ml-auto text-size-badge tabular-nums text-muted-foreground">
                {t('successPct', { rate: fmtPct(last1hSuccess) })}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <InlineStat
                label={t('vsPrevHour')}
                value={
                  s.errorRateDelta === null
                    ? t('noBase')
                    : t('ppDelta', {
                        value: `${s.errorRateDelta >= 0 ? '+' : ''}${(s.errorRateDelta * 100).toFixed(1)}`,
                      })
                }
                tone={s.errorRateDelta !== null && s.errorRateDelta >= 0.1 ? 'warn' : 'muted'}
              />
              <InlineStat
                label={t('last1hToken')}
                value={t('last1hTokenVal', {
                  tokens: fmtTokenCount(s.last1h.tokens, t),
                  calls: s.last1h.calls,
                })}
                tone="muted"
              />
              <InlineStat
                label={t('prevHour')}
                value={t('statsCountCalls', { calls: s.previous1h.calls })}
                tone="muted"
              />
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <InlineStat
                label={t('publicProbe')}
                value={t('probeSummary', {
                  pass: s.testSummary.pass,
                  fail: s.testSummary.fail,
                  never: s.testSummary.never,
                  stale: s.testSummary.stale ?? 0,
                })}
                tone={s.testSummary.fail > 0 ? 'warn' : 'default'}
              />
              <InlineStat
                label={t('lastProbe')}
                value={
                  probeStale
                    ? t('probeStale', {
                        time: fmtTime(s.testSummary.lastTestedAt),
                        ago: fmtAgo(s.testSummary.lastTestedAt, t),
                      })
                    : fmtTime(s.testSummary.lastTestedAt)
                }
                tone={probeStale ? 'warn' : 'muted'}
              />
              <InlineStat label={t('lastCall')} value={lastCallText} tone="muted" />
            </div>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-muted/50"
            >
              <span
                className={cn(
                  'relative block h-full rounded-r-full transition-[width] duration-700',
                  last1hRailTone,
                )}
                style={{ width: `${last1hErrorWidth}%` }}
              >
                {s.last1h.errorRate !== null && last1hErrorWidth > 0 ? (
                  <span
                    className={cn(
                      'quant-live-blip absolute right-0 top-1/2 h-1 w-1 -translate-y-1/2 translate-x-1/2 rounded-full',
                      last1hRailTone,
                    )}
                  />
                ) : null}
              </span>
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 px-3 py-1.5 text-size-badge">
          <span className="text-muted-foreground">{t('errCategory')}</span>
          <span
            aria-hidden="true"
            className="relative flex h-1.5 w-16 shrink-0 items-stretch gap-[calc(var(--spacing-2xs)_-_1px)] overflow-hidden rounded-xs bg-muted/60 min-[520px]:w-20"
          >
            {totalErrors > 0
              ? ERROR_KIND_LABEL.filter(({ key }) => s.errorBreakdown[key] > 0).map(({ key }) => (
                  <span
                    key={key}
                    className={cn('h-full', ERROR_KIND_TONE[key])}
                    style={{ width: `${(s.errorBreakdown[key] / totalErrors) * 100}%` }}
                  />
                ))
              : null}
            <span className="quant-live-agent-scan pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-foreground/25 to-transparent [animation-duration:4.8s]" />
          </span>
          {ERROR_KIND_LABEL.map(({ key, labelKey }) => (
            <span
              key={key}
              className={cn(
                'inline-flex items-center gap-1 whitespace-nowrap',
                s.errorBreakdown[key] > 0 ? 'text-warning-text' : 'text-muted-foreground',
              )}
            >
              {s.errorBreakdown[key] > 0 ? (
                <span
                  aria-hidden="true"
                  className={cn('h-1.5 w-1.5 rounded-full', ERROR_KIND_TONE[key])}
                />
              ) : null}
              {t(labelKey)} <span className="tabular-nums">{s.errorBreakdown[key]}</span>
            </span>
          ))}
          {s.retryableErrors > 0 ? (
            <span className="ml-auto text-muted-foreground">
              {t('retryable', { count: s.retryableErrors })}
            </span>
          ) : null}
        </div>

        <div className="px-3 py-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="bare"
              type="button"
              onClick={() => setTrendOpen((v) => !v)}
              aria-expanded={trendOpen}
              className="flex min-w-0 flex-1 items-center gap-1.5 rounded px-1 py-0.5 text-left transition-colors hover:bg-muted/40"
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
              <span className="shrink-0 text-label font-medium text-foreground">
                {t('trendTitle')}
              </span>
              <span className="hidden truncate text-size-badge text-muted-foreground sm:inline">
                {t('trendSub')}
              </span>
            </Button>
            {trendOpen ? (
              <div className="ml-auto inline-flex rounded-md border border-line-container bg-muted/30 p-0.5 text-size-badge">
                <Button
                  variant="bare"
                  type="button"
                  onClick={() => setChartMode('realtime')}
                  className={cn(
                    'rounded-md px-2 py-0.5 transition-colors',
                    chartMode === 'realtime'
                      ? 'bg-shell-panel text-foreground shadow-elevation-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t('tabRealtime')}
                </Button>
                <Button
                  variant="bare"
                  type="button"
                  onClick={() => setChartMode('window')}
                  className={cn(
                    'rounded-md px-2 py-0.5 transition-colors',
                    chartMode === 'window'
                      ? 'bg-shell-panel text-foreground shadow-elevation-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t('tabWindow')}
                </Button>
              </div>
            ) : null}
          </div>
          {trendOpen ? (
            <div className="mt-2 rounded-md bg-muted/10 p-2">
              {chartMode === 'realtime' ? (
                <RealtimeThroughputChart series={active.realtimeSeries ?? []} />
              ) : seriesMaxCalls > 0 ? (
                <ConnectivityTrendChart series={active.series} />
              ) : (
                <div className="rounded-md border border-line-container px-3 py-4 text-center text-size-caption text-muted-foreground">
                  {t('trendEmpty')}
                </div>
              )}
            </div>
          ) : null}
        </div>

        {active.rows.length === 0 ? (
          <div className="px-3 py-8 text-center text-label text-muted-foreground">
            {t('connEmpty')}
          </div>
        ) : (
          <>
            <TableFilterBar
              query={query}
              onQueryChange={setQuery}
              placeholder={t('searchModelChannelError')}
              shown={visibleRows.length}
              total={active.rows.length}
            >
              <span className="hidden text-size-badge text-muted-foreground lg:inline">
                {t('sortErrorFirst')}
              </span>
              <TableFilterChip
                active={scope === 'all'}
                label={t('commonAll')}
                count={active.rows.length}
                onClick={() => setScope('all')}
              />
              {allConnectivity ? (
                <TableFilterChip
                  active={scope === 'internal'}
                  label={t('filterInternal')}
                  count={internalCount}
                  onClick={() => setScope('internal')}
                />
              ) : null}
              {allConnectivity ? (
                <TableFilterChip
                  active={scope === 'external'}
                  label={t('filterExternal')}
                  count={externalCount}
                  onClick={() => setScope('external')}
                />
              ) : null}
              <TableFilterChip
                active={scope === 'degraded'}
                label={t('filterOnlyDegraded')}
                count={degradedCount}
                onClick={() => setScope('degraded')}
              />
              <TableFilterChip
                active={scope === 'error'}
                label={t('filterError')}
                count={errorCount}
                onClick={() => setScope('error')}
              />
              <TableFilterChip
                active={scope === 'probe_fail'}
                label={t('filterProbeFail')}
                count={probeFailCount}
                onClick={() => setScope('probe_fail')}
              />
            </TableFilterBar>
            {visibleRows.length === 0 ? (
              <div className="px-3 py-8 text-center text-label text-muted-foreground">
                {t('commonFilterEmpty')}
              </div>
            ) : (
              <>
                <div className="max-h-[420px] overflow-auto">
                  <AdminTable className="w-full min-w-[760px] text-left text-label">
                    <thead className="sticky top-0 z-10 bg-muted text-size-badge text-muted-foreground">
                      <tr>
                        <th className="px-2 py-1.5 font-normal">{t('colModelSource')}</th>
                        <th className="px-2 py-1.5 text-right font-normal">
                          {t('colCallsSuccess')}
                        </th>
                        <th className="px-2 py-1.5 text-right font-normal">
                          {t('colTokenThroughput')}
                        </th>
                        <th className="px-2 py-1.5 text-right font-normal">{t('colLatencyGen')}</th>
                        <th className="px-2 py-1.5 font-normal">{t('colProbeError')}</th>
                        <th className="w-8 px-1 py-1.5 font-normal" aria-label={t('details')} />
                      </tr>
                    </thead>
                    <tbody>
                      {displayedRows.map((r) => {
                        const test = TEST_STATUS_LABEL[r.testStatus]
                        const gradeTone =
                          r.grade.tier === 'poor'
                            ? 'bg-destructive/10 text-danger-text'
                            : r.grade.tier === 'fair'
                              ? 'bg-warning/10 text-warning-text'
                              : r.grade.tier === 'insufficient'
                                ? 'bg-muted text-muted-foreground'
                                : 'bg-success/10 text-success-text'
                        const rowKey = `${r.source}:${r.model}`
                        const expanded = expandedRow === rowKey
                        const rowRatedErrors = r.ratedErrors ?? r.errors
                        const rowRatedErrorRate = r.ratedErrorRate ?? r.errorRate
                        const rowTestCalls = r.testCalls ?? 0
                        const rowSuccess =
                          rowRatedErrorRate === null ? null : Math.max(0, 1 - rowRatedErrorRate)
                        const rowSuccessTone =
                          rowSuccess === null
                            ? 'text-muted-foreground'
                            : rowSuccess >= 0.95
                              ? 'text-success-text'
                              : rowSuccess > 0
                                ? 'text-warning-text'
                                : 'text-danger-text'
                        const rowErrorTone =
                          rowRatedErrors > 0
                            ? (rowRatedErrorRate ?? 0) > 0.2
                              ? 'font-medium text-danger-text'
                              : 'text-warning-text'
                            : 'text-muted-foreground'
                        return (
                          <React.Fragment key={rowKey}>
                            <tr
                              className={cn(
                                '  transition-colors duration-200 hover:bg-muted/30',
                                r.degraded && 'bg-destructive/[0.04]',
                              )}
                            >
                              <td className="w-[200px] max-w-[220px] px-2 py-1.5 align-top">
                                <div className="flex items-start gap-1">
                                  {onSelectModel ? (
                                    <Button
                                      variant="bare"
                                      size="auto"
                                      type="button"
                                      onClick={() => onSelectModel(r.model)}
                                      className="break-words text-left font-mono text-size-caption leading-tight text-foreground underline-offset-2 transition-colors hover:text-info-text hover:underline"
                                      data-tooltip={t('modelDetailTitle', { model: r.model })}
                                    >
                                      {r.model}
                                    </Button>
                                  ) : (
                                    <span
                                      className="break-words font-mono text-size-caption leading-tight text-foreground"
                                      data-tooltip={r.model}
                                    >
                                      {r.model}
                                    </span>
                                  )}
                                  {r.degraded ? (
                                    <WifiOff className="mt-0.5 h-3 w-3 shrink-0 text-danger-text" />
                                  ) : null}
                                </div>
                                <div className="mt-0.5 flex items-center gap-1 text-size-badge text-muted-foreground">
                                  <span
                                    className={cn(
                                      'inline-flex shrink-0 rounded px-1 py-0.5',
                                      r.source === 'relay'
                                        ? 'bg-info/10 text-info-text'
                                        : 'bg-muted text-muted-foreground',
                                    )}
                                  >
                                    {r.source === 'relay' ? t('sourceRelay') : t('sourceGateway')}
                                  </span>
                                  {allConnectivity &&
                                  dataScope === 'all' &&
                                  (r.internalCalls ?? 0) > 0 ? (
                                    <span className="shrink-0 rounded bg-info/[0.06] px-1 py-0.5 tabular-nums text-info-text">
                                      {(r.externalCalls ?? 0) > 0
                                        ? t('rowScopeSplit', {
                                            external: r.externalCalls ?? 0,
                                            internal: r.internalCalls ?? 0,
                                          })
                                        : t('rowInternalOnly', { internal: r.internalCalls ?? 0 })}
                                    </span>
                                  ) : null}
                                  <span className={cn('shrink-0 rounded px-1 py-0.5', gradeTone)}>
                                    {t(GRADE_KEY[r.grade.tier])}
                                  </span>
                                  <span
                                    className="min-w-0 truncate"
                                    data-tooltip={[r.displayName, r.providerCode]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  >
                                    {[r.displayName, r.providerCode].filter(Boolean).join(' · ')}
                                  </span>
                                </div>
                              </td>
                              <td className="w-[116px] whitespace-nowrap px-2 py-1.5 text-right align-top tabular-nums">
                                <div>{t('callsCountUnit', { calls: r.calls })}</div>
                                <div className={cn('text-size-badge', rowSuccessTone)}>
                                  {t('rowSuccess', { rate: fmtPct(rowSuccess) })}
                                </div>
                                <div className={cn('text-size-badge', rowErrorTone)}>
                                  {t('rowError', {
                                    rate: fmtPct(rowRatedErrorRate),
                                    errors: rowRatedErrors,
                                  })}
                                </div>
                                {rowTestCalls > 0 ? (
                                  <div className="text-size-badge text-muted-foreground">
                                    {t('rowTestExcluded', { test: rowTestCalls })}
                                  </div>
                                ) : null}
                              </td>
                              <td
                                className="w-[120px] whitespace-nowrap px-2 py-1.5 text-right align-top tabular-nums"
                                data-tooltip={t('tokenTooltip', {
                                  prompt: r.promptTokens.toLocaleString('zh-CN'),
                                  completion: r.completionTokens.toLocaleString('zh-CN'),
                                  five: r.fiveMinVolume.toLocaleString('zh-CN'),
                                })}
                              >
                                <div>{fmtTokenCount(r.tokens, t)} Token</div>
                                <div className="text-size-badge text-muted-foreground">
                                  {t('tps5m', { rate: fmtRate(r.tps5m) })}
                                </div>
                              </td>
                              <td className="w-[184px] whitespace-nowrap px-2 py-1.5 text-right align-top tabular-nums">
                                <div>
                                  {t('latencyLine', {
                                    avg: fmtLatency(r.avgLatencyMs, t),
                                    p95: fmtLatency(r.p95LatencyMs, t),
                                  })}
                                </div>
                                <div className="whitespace-nowrap text-size-badge text-muted-foreground">
                                  {t('genLabel')}{' '}
                                  {r.generationTps === null
                                    ? '—'
                                    : t('tokenPerSec', { value: fmtRate(r.generationTps, 1) })}
                                </div>
                              </td>
                              <td className="w-[150px] max-w-[170px] px-2 py-1.5 align-top">
                                <div className="flex flex-wrap items-center gap-1 text-size-badge">
                                  <span
                                    className={cn(
                                      'inline-flex items-center gap-1 rounded px-1.5 py-0.5',
                                      r.testStale ? 'bg-muted text-muted-foreground' : test.cls,
                                    )}
                                  >
                                    {!r.testStale && r.testStatus === 'FAIL' ? (
                                      <span
                                        aria-hidden="true"
                                        className="quant-live-blip h-1.5 w-1.5 rounded-full bg-danger-text"
                                      />
                                    ) : null}
                                    {r.testStale ? t('probeStaleBadge') : t(test.labelKey)}
                                  </span>
                                  <span className="text-muted-foreground">
                                    {r.lastTestedAt ? fmtTime(r.lastTestedAt) : t('noRecord')}
                                  </span>
                                </div>
                                {r.lastError ? (
                                  <div
                                    className="mt-0.5 line-clamp-1 text-size-badge text-muted-foreground"
                                    data-tooltip={`${r.lastHttpStatus ? `HTTP ${r.lastHttpStatus} · ` : ''}${r.lastError}`}
                                  >
                                    {r.lastHttpStatus ? `HTTP ${r.lastHttpStatus} · ` : ''}
                                    {r.lastError}
                                  </div>
                                ) : (
                                  <div className="mt-0.5 text-size-badge text-muted-foreground">
                                    {t('noError')}
                                  </div>
                                )}
                              </td>
                              <td className="px-1 py-1 align-top">
                                <Button
                                  variant="bare"
                                  size="icon-xs"
                                  type="button"
                                  onClick={() => setExpandedRow(expanded ? null : rowKey)}
                                  aria-expanded={expanded}
                                  aria-label={t('detailToggleAria', {
                                    action: expanded ? t('collapse') : t('expand'),
                                    model: r.model,
                                  })}
                                  className="text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                >
                                  <ChevronDown
                                    className={cn('transition-transform', expanded && 'rotate-180')}
                                  />
                                </Button>
                              </td>
                            </tr>
                            {expanded ? (
                              <tr className="quant-live-log-in bg-muted/15">
                                <td colSpan={6} className="px-3 py-2">
                                  <div className="grid gap-x-4 gap-y-1 [grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr))]">
                                    <InlineStat
                                      label={t('detailCallShare')}
                                      value={fmtPct(r.callShare)}
                                    />
                                    <InlineStat
                                      label={t('statTtft')}
                                      value={fmtLatency(r.ttftP95Ms, t)}
                                    />
                                    <InlineStat
                                      label={t('detailWindowToken')}
                                      value={t('detailTokenSplit', {
                                        prompt: fmtTokenCount(r.promptTokens, t),
                                        completion: fmtTokenCount(r.completionTokens, t),
                                      })}
                                    />
                                    <InlineStat
                                      label={t('stat5m')}
                                      value={t('detailLast5mVal', {
                                        tokens: fmtTokenCount(r.fiveMinVolume, t),
                                        tps: fmtRate(r.tps5m),
                                      })}
                                    />
                                    <div className="min-w-0 text-size-badge">
                                      <span className="text-muted-foreground">
                                        {t('errCategory')}
                                      </span>
                                      {r.errors > 0 ? (
                                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                          <span
                                            aria-hidden="true"
                                            className="relative flex h-1.5 w-14 shrink-0 items-stretch gap-[calc(var(--spacing-2xs)_-_1px)] overflow-hidden rounded-xs bg-muted/60"
                                          >
                                            {ERROR_KIND_LABEL.filter(
                                              ({ key }) => r.errorBreakdown[key] > 0,
                                            ).map(({ key }) => (
                                              <span
                                                key={key}
                                                className={cn('h-full', ERROR_KIND_TONE[key])}
                                                style={{
                                                  width: `${(r.errorBreakdown[key] / Math.max(1, r.errors)) * 100}%`,
                                                }}
                                              />
                                            ))}
                                            <span className="quant-live-agent-scan pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-foreground/25 to-transparent [animation-duration:4.8s]" />
                                          </span>
                                          <span className="break-words font-medium tabular-nums text-foreground">
                                            {errorSummary(r.errorBreakdown, t)}
                                          </span>
                                        </div>
                                      ) : (
                                        <div className="mt-0.5 font-medium text-muted-foreground">
                                          {t('noError')}
                                        </div>
                                      )}
                                    </div>
                                    <InlineStat
                                      label={t('lastCall')}
                                      value={fmtTime(r.lastCallAt)}
                                    />
                                    <span className="col-span-full text-size-badge">
                                      <span className="text-muted-foreground">
                                        {t('lastErrorLabel')}
                                      </span>
                                      {r.lastError
                                        ? `${r.lastHttpStatus ? `HTTP ${r.lastHttpStatus} · ` : ''}${r.lastError}`
                                        : t('none')}
                                    </span>
                                  </div>
                                </td>
                              </tr>
                            ) : null}
                          </React.Fragment>
                        )
                      })}
                    </tbody>
                  </AdminTable>
                </div>
                {visibleRows.length > 6 ? (
                  <div className="flex justify-center py-1.5">
                    <Button
                      variant="bare"
                      type="button"
                      onClick={() => setShowAll((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      {showAll
                        ? t('commonCollapseList')
                        : t('commonExpandAll', { count: visibleRows.length })}
                      <ChevronDown
                        className={cn('h-3 w-3 transition-transform', showAll && 'rotate-180')}
                      />
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </>
        )}
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

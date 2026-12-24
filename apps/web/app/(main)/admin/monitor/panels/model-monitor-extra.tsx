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
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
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

import { SearchInput } from '@ihui/ui-react/search-input'
import { AdminTable } from '@/components/common/AdminTable'
import { cn } from '@/lib/utils'

export type MonitorTechTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral'

const MONITOR_TECH_TONE: Record<MonitorTechTone, { frame: string; sheen: string; scan: string }> = {
  info: {
    frame: 'bg-info/10 text-info-text ring-1 ring-inset ring-info/25',
    sheen: 'from-info/30 via-info/10 to-transparent',
    scan: 'via-info-text/50',
  },
  success: {
    frame: 'bg-success/10 text-success-text ring-1 ring-inset ring-success/25',
    sheen: 'from-success/30 via-success/10 to-transparent',
    scan: 'via-success-text/50',
  },
  warning: {
    frame: 'bg-warning/10 text-warning-text ring-1 ring-inset ring-warning/30',
    sheen: 'from-warning/30 via-warning/10 to-transparent',
    scan: 'via-warning-text/50',
  },
  danger: {
    frame: 'bg-destructive/10 text-danger-text ring-1 ring-inset ring-destructive/25',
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
        'quant-live-icon-orb group/icon relative inline-flex shrink-0 items-center justify-center rounded-full transition-transform duration-300 group-hover:scale-110',
        live && 'quant-live-icon-orb-live',
        sizeCls,
        t.frame,
        className,
      )}
    >
      <span
        className="quant-live-icon-halo pointer-events-none absolute -inset-1 rounded-full"
        aria-hidden="true"
      />
      {active ? (
        <span
          className="quant-live-icon-ripple pointer-events-none absolute -inset-1 rounded-full border"
          aria-hidden="true"
        />
      ) : null}
      {live ? (
        <>
          <span
            className="quant-live-icon-orbit pointer-events-none absolute -inset-0.5 rounded-full"
            aria-hidden="true"
          />
          <span
            className="quant-live-icon-spark pointer-events-none absolute -inset-0.5 rounded-full"
            aria-hidden="true"
          />
          <span
            className="quant-live-icon-spark quant-live-icon-spark-2 pointer-events-none absolute -inset-0.5 rounded-full"
            aria-hidden="true"
          />
        </>
      ) : null}
      <span
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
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
          className="quant-live-blip absolute right-0 top-0 z-[2] h-1.5 w-1.5 rounded-full bg-success-text ring-2 ring-shell-panel"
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
      <span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-info/60 to-transparent" />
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
          'quant-live-ping absolute inline-flex h-full w-full rounded-full',
          busy ? 'bg-warning/60' : 'bg-success/60',
        )}
      />
      {!busy ? (
        <span className="quant-live-ping quant-live-ping-late absolute inline-flex h-full w-full rounded-full bg-success/45" />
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
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-size-badge transition-colors',
        active
          ? 'border-primary/40 bg-primary/10 text-foreground'
          : 'border-line-container text-muted-foreground hover:bg-muted hover:text-foreground',
      )}
    >
      {label}
      <span className="tabular-nums">{count}</span>
    </button>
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
  return (
    <div className="flex flex-wrap items-center gap-1.5 border-t border-line-container px-3 py-1.5">
      <SearchInput
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder={placeholder}
        wrapperClassName="w-52 lg:w-60"
      />
      {children}
      <span className="ml-auto text-size-badge tabular-nums text-muted-foreground">
        {shown === total ? `共 ${total} 条` : `筛出 ${shown} / 共 ${total} 条`}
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
  observedMultiplier: number | null
  multiplierCalls: number
  multiplierMismatch: boolean
  inputPricePer1k: number | null
  outputPricePer1k: number | null
  costInputPricePer1k: number | null
  costOutputPricePer1k: number | null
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
    freeModels: number
    unpricedModels: number
    internalModels: number
    unconfiguredModels: number
    mismatchModels: number
    observedCalls: number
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

export interface LiveConnectivityRow {
  model: string
  displayName: string | null
  providerCode: string | null
  source: 'relay' | 'gateway'
  calls: number
  successCalls: number
  errors: number
  errorRate: number | null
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
    successCalls: number
    errors: number
    errorRate: number | null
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

export function fmtLatency(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—'
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} 秒`
  return `${Math.round(ms)} 毫秒`
}

function fmtTokenCount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  if (value >= 100_000_000) return `${(value / 100_000_000).toFixed(2)} 亿`
  if (value >= 10_000) return `${(value / 10_000).toFixed(2)} 万`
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

export function fmtAgo(iso: string | null | undefined): string {
  if (!iso) return '暂无记录'
  const ms = Date.now() - new Date(iso).getTime()
  if (!Number.isFinite(ms)) return '暂无记录'
  if (ms < 60_000) return '刚刚'
  const mins = Math.floor(ms / 60_000)
  if (mins < 60) return `${mins} 分钟前`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} 小时前`
  return `${Math.floor(hours / 24)} 天前`
}

const LEVEL_STYLE: Record<
  LiveMonitorInsight['level'],
  { label: string; box: string; icon: React.ReactNode }
> = {
  bad: {
    label: '需处理',
    box: 'border-destructive/30 bg-destructive/[0.05]',
    icon: <AlertTriangle className="h-3.5 w-3.5 text-danger-text" />,
  },
  warn: {
    label: '需关注',
    box: 'border-warning/30 bg-warning/[0.08]',
    icon: <AlertTriangle className="h-3.5 w-3.5 text-warning-text" />,
  },
  good: {
    label: '向好',
    box: 'border-success/30 bg-success/[0.06]',
    icon: <CheckCircle2 className="h-3.5 w-3.5 text-success-text" />,
  },
  info: {
    label: '提示',
    box: 'border-line-container bg-muted/30',
    icon: <Info className="h-3.5 w-3.5 text-info-text" />,
  },
}

const CATEGORY_LABEL: Record<LiveMonitorInsight['category'], string> = {
  profit: '成本利润',
  pricing: '倍率定价',
  connectivity: '连通性',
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
      label: '需处理',
      cls: 'border-destructive/25 bg-destructive/[0.08] text-danger-text',
    },
    {
      key: 'warn' as const,
      label: '需关注',
      cls: 'border-warning/30 bg-warning/10 text-warning-text',
    },
    {
      key: 'info' as const,
      label: '提示',
      cls: 'border-line-container bg-muted text-muted-foreground',
    },
    {
      key: 'good' as const,
      label: '向好',
      cls: 'border-success/25 bg-success/[0.08] text-success-text',
    },
  ].filter((item) => counts[item.key] > 0)
  return (
    <section className="group relative overflow-hidden rounded-lg border border-line-container bg-shell-panel transition-colors duration-300 hover:border-info/30">
      <MonitorBeam delay="-0.4s" />
      <div className="flex items-center gap-2 px-3 py-2">
        <MonitorTechIcon tone="info" size="sm">
          <Activity />
        </MonitorTechIcon>
        <h2 className="text-label font-medium text-foreground">实时动态诊断</h2>
        {insights.length > 0 ? (
          <span
            aria-hidden="true"
            className="hidden h-3 shrink-0 items-end gap-[1.5px] min-[560px]:inline-flex"
          >
            {insights.slice(0, 10).map((item, idx) => (
              <span
                key={item.id}
                className={cn(
                  'quant-live-bar w-[2px] rounded-full opacity-80',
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
          <span className="text-size-badge text-muted-foreground">当前窗口平稳，暂无异常</span>
        ) : (
          <div className="flex flex-wrap items-center gap-1 text-size-badge">
            {countItems.map((item) => (
              <span
                key={item.key}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-1.5 py-px tabular-nums',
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
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="ml-auto inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {open ? '收起' : `展开 ${insights.length} 条`}
            <ChevronDown className={cn('h-3 w-3 transition-transform', open && 'rotate-180')} />
          </button>
        ) : null}
        <Link
          href="/admin/monitor/alerts"
          className={cn(
            'inline-flex shrink-0 items-center gap-0.5 rounded-md border border-line-container px-1.5 py-0.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
            insights.length === 0 ? 'ml-auto' : 'ml-1',
          )}
        >
          告警中心 <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>
      {open && insights.length > 0 ? (
        <div className="grid gap-1.5 border-t border-line-container p-2 md:grid-cols-2">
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
                  <span>{style.label}</span>
                  <span className="text-muted-foreground/60">·</span>
                  <span>{CATEGORY_LABEL[item.category]}</span>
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
                      <button
                        type="button"
                        onClick={() => onSelect(item)}
                        className="inline-flex items-center gap-0.5 rounded border border-info/35 bg-info/10 px-1.5 py-0.5 font-medium text-info-text hover:bg-info/20"
                      >
                        {item.actionLabel ?? '在下方定位'} <ChevronDown className="h-3 w-3" />
                      </button>
                    ) : null}
                    {item.link ? (
                      <Link
                        href={item.link}
                        className="inline-flex items-center gap-0.5 rounded border border-line-container px-1.5 py-0.5 text-foreground hover:bg-muted"
                      >
                        去处理 <ArrowUpRight className="h-3 w-3" />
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

const MULTIPLIER_STATUS: Record<LiveMultiplierRow['status'], { label: string; cls: string }> = {
  healthy: { label: '健康', cls: 'bg-success/10 text-success-text' },
  high_margin: { label: '空间充足', cls: 'bg-info/10 text-info-text' },
  low_margin: { label: '毛利偏低', cls: 'bg-warning/10 text-warning-text' },
  loss: { label: '亏损', cls: 'bg-destructive/10 text-danger-text' },
  unknown_cost: { label: '缺成本', cls: 'bg-warning/10 text-warning-text' },
  unpriced: { label: '单价待补', cls: 'bg-warning/10 text-warning-text' },
  free: { label: '免费', cls: 'bg-muted text-muted-foreground' },
  internal: { label: '未公开', cls: 'bg-muted text-muted-foreground' },
  unconfigured: { label: '待核对', cls: 'bg-muted text-muted-foreground' },
}

const ACTION_LABEL: Record<LiveMultiplierRow['suggestionAction'], { label: string; cls: string }> =
  {
    hold: { label: '维持', cls: 'text-muted-foreground' },
    raise: { label: '建议上调', cls: 'text-warning-text' },
    lower: { label: '可评估下调', cls: 'text-info-text' },
    review: { label: '需核对', cls: 'text-danger-text' },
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
  'unpriced',
  'unconfigured',
])

function needsMultiplierAttention(row: LiveMultiplierRow): boolean {
  return row.multiplierMismatch || ATTENTION_MULTIPLIER_STATUSES.has(row.status)
}

export function MultiplierAnalysisPanel({ analysis }: { analysis: LiveMultiplierAnalysis }) {
  const s = analysis.summary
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
  const issuePills = [
    {
      label: '亏损',
      count: s.lossModels,
      cls: 'border-destructive/25 bg-destructive/[0.08] text-danger-text',
    },
    {
      label: '毛利偏低',
      count: s.lowMarginModels,
      cls: 'border-warning/30 bg-warning/10 text-warning-text',
    },
    {
      label: '缺成本',
      count: s.missingCostModels,
      cls: 'border-warning/30 bg-warning/10 text-warning-text',
    },
    {
      label: '未公开渠道',
      count: s.internalModels,
      cls: 'border-line-container bg-muted text-muted-foreground',
    },
    {
      label: '单价待补',
      count: s.unpricedModels,
      cls: 'border-warning/30 bg-warning/10 text-warning-text',
    },
    {
      label: '倍率偏差',
      count: s.mismatchModels,
      cls: 'border-warning/30 bg-warning/10 text-warning-text',
    },
  ].filter((item) => item.count > 0)
  const issueSummary = `风险检查：亏损 ${s.lossModels} · 毛利偏低 ${s.lowMarginModels} · 缺成本 ${s.missingCostModels} · 未公开渠道 ${s.internalModels} · 单价待补 ${s.unpricedModels} · 倍率偏差 ${s.mismatchModels}`
  const statusGroups = [
    {
      key: 'healthy',
      label: '健康 / 空间充足',
      tone: 'bg-success/65',
      count: analysis.rows.filter((r) => r.status === 'healthy' || r.status === 'high_margin')
        .length,
    },
    {
      key: 'low',
      label: '毛利偏低',
      tone: 'bg-warning/70',
      count: analysis.rows.filter((r) => r.status === 'low_margin').length,
    },
    {
      key: 'missing',
      label: '缺成本 / 单价待补',
      tone: 'bg-warning/40',
      count: analysis.rows.filter((r) => r.status === 'unknown_cost' || r.status === 'unpriced')
        .length,
    },
    {
      key: 'loss',
      label: '亏损',
      tone: 'bg-destructive/75',
      count: analysis.rows.filter((r) => r.status === 'loss').length,
    },
    {
      key: 'review',
      label: '待核对',
      tone: 'bg-info/55',
      count: analysis.rows.filter((r) => r.status === 'unconfigured').length,
    },
    {
      key: 'quiet',
      label: '免费 / 未公开',
      tone: 'bg-muted-foreground/35',
      count: analysis.rows.filter((r) => r.status === 'free' || r.status === 'internal').length,
    },
  ].filter((group) => group.count > 0)
  const statusGroupTotal = Math.max(
    1,
    statusGroups.reduce((sum, group) => sum + group.count, 0),
  )
  return (
    <section className="group relative overflow-hidden rounded-lg border border-line-container bg-shell-panel transition-colors duration-300 hover:border-info/30">
      <MonitorBeam delay="-2.2s" />
      <div className="flex flex-wrap items-center gap-2 border-b border-line-container px-3 py-1.5">
        <MonitorTechIcon tone="info" size="sm">
          <Coins />
        </MonitorTechIcon>
        <h2 className="text-label font-medium text-foreground">模型倍率动态分析</h2>
        <span
          className="inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          data-tooltip="挂牌毛利率按「1 − 成本单价合计 ÷（挂牌单价合计 × 当前有效倍率）」估算；积分活动只影响积分倍率，不改变中转接口倍率。"
        >
          <Info className="h-3.5 w-3.5" />
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-1 text-size-badge">
          <Link
            href="/admin/relay/models"
            className="inline-flex items-center gap-1 rounded-md border border-line-container px-1.5 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            模型倍率管理 <ArrowUpRight className="h-3 w-3" />
          </Link>
          <Link
            href="/admin/relay/peak-pricing"
            className="inline-flex items-center gap-1 rounded-md border border-line-container px-1.5 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            分时倍率 <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      <div className="relative flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line-container bg-muted/20 px-3 py-1.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
          <InlineStat label="公开模型" value={`${analysis.publicModels}`} />
          <InlineStat label="活跃模型" value={`${analysis.analyzedModels}`} />
          <InlineStat label="平均配置" value={fmtMult(analysis.averageConfiguredMultiplier)} />
          <InlineStat label="平均有效" value={fmtMult(analysis.averageEffectiveMultiplier)} />
          <InlineStat
            label="分时规则"
            value={`${analysis.activePeakRuleCount} 生效 / 共 ${analysis.peakRuleCount}`}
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
                  'inline-flex items-center gap-1 rounded-full border px-1.5 py-px tabular-nums',
                  item.cls,
                )}
              >
                {item.label}
                <span className="font-semibold">{item.count}</span>
              </span>
            ))
          ) : (
            <span className="text-size-badge text-muted-foreground">风险项 0</span>
          )}
        </div>
        {analysis.activePromotions.length > 0 ? (
          <div className="flex basis-full flex-wrap items-center gap-1.5">
            {analysis.activePromotions.map((promo) => (
              <div
                key={promo.id}
                className="flex flex-wrap items-center gap-1 rounded border border-info/25 bg-info/[0.05] px-1.5 py-0.5 text-size-badge text-info-text"
              >
                <Info className="h-3 w-3 shrink-0" />
                <span>
                  积分活动「{promo.name}」{promo.discountLabel}（至 {fmtTime(promo.endsAt)}）·
                  仅作用于消费端，不改变中转倍率 · 命中{' '}
                  {analysis.rows.filter((r) => r.pointsPromotion?.id === promo.id).length}{' '}
                  个活跃模型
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
          当前窗口暂无成功计费的中转模型，切换时间窗口或等待新调用后再查看。
        </div>
      ) : (
        <>
          <TableFilterBar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索模型、展示名或渠道…"
            shown={visibleRows.length}
            total={analysis.rows.length}
          >
            <TableFilterChip
              active={scope === 'all'}
              label="全部"
              count={analysis.rows.length}
              onClick={() => setScope('all')}
            />
            <TableFilterChip
              active={scope === 'attention'}
              label="需关注"
              count={attentionCount}
              onClick={() => setScope('attention')}
            />
            <TableFilterChip
              active={scope === 'lower'}
              label="可下调"
              count={lowerCount}
              onClick={() => setScope('lower')}
            />
          </TableFilterBar>
          {visibleRows.length === 0 ? (
            <div className="px-3 py-8 text-center text-label text-muted-foreground">
              没有符合当前筛选条件的模型
            </div>
          ) : (
            <>
              <div className="max-h-[420px] overflow-auto">
                <AdminTable className="w-full min-w-[760px] text-left text-label">
                  <thead className="sticky top-0 z-10 bg-muted text-size-badge text-muted-foreground">
                    <tr>
                      <th className="px-2 py-1.5 font-normal">模型</th>
                      <th className="px-2 py-1.5 text-right font-normal">调用 / 实收</th>
                      <th className="px-2 py-1.5 text-right font-normal">配置 → 有效 / 实测</th>
                      <th className="px-2 py-1.5 text-right font-normal">毛利率（挂牌 / 实际）</th>
                      <th className="px-2 py-1.5 font-normal">状态</th>
                      <th className="px-2 py-1.5 font-normal">建议</th>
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
                      const observedDiff =
                        r.observedMultiplier !== null && r.effectiveRelayMultiplier !== null
                          ? r.observedMultiplier - r.effectiveRelayMultiplier
                          : null
                      return (
                        <tr
                          key={r.model}
                          className={cn(
                            'border-t border-line-container/70 transition-colors duration-200 hover:bg-muted/30',
                            r.multiplierMismatch && 'bg-warning/[0.04]',
                          )}
                        >
                          <td className="max-w-[220px] px-2 py-1.5 align-top">
                            <div className="truncate font-mono text-size-caption" title={r.model}>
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
                              {r.configuredMultiplier !== null && !r.isPublic ? (
                                <span className="rounded bg-muted px-1 py-0.5">未公开渠道</span>
                              ) : null}
                              {r.pointsMultiplier !== null ? (
                                <span
                                  className="rounded bg-info/10 px-1 py-0.5 text-info-text"
                                  title={
                                    r.pointsPromotion
                                      ? `${r.pointsPromotion.name} · ${r.pointsPromotion.discountLabel}`
                                      : undefined
                                  }
                                >
                                  积分{' '}
                                  {r.pointsBaseMultiplier !== null &&
                                  r.pointsBaseMultiplier !== r.pointsMultiplier
                                    ? `${fmtMult(r.pointsBaseMultiplier)} → ${fmtMult(r.pointsMultiplier)}`
                                    : fmtMult(r.pointsMultiplier)}
                                  {r.pointsPromotion ? ` · ${r.pointsPromotion.discountLabel}` : ''}
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="px-2 py-1.5 text-right align-top tabular-nums">
                            <div>{r.calls} 次</div>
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
                                ? `分时×${r.peakMultiplier.toFixed(2)} · `
                                : ''}
                              {r.observedMultiplier !== null ? (
                                <span
                                  className={cn(
                                    r.multiplierMismatch && 'font-medium text-warning-text',
                                  )}
                                >
                                  实测 {fmtMult(r.observedMultiplier)}（{r.multiplierCalls} 次留痕
                                  {r.multiplierMismatch && observedDiff !== null
                                    ? ` · 偏差 ${observedDiff >= 0 ? '+' : ''}${observedDiff.toFixed(2)}`
                                    : ''}
                                  ）
                                </span>
                              ) : (
                                '实测无留痕'
                              )}
                            </div>
                          </td>
                          <td className="px-2 py-1.5 text-right align-top tabular-nums">
                            <div className={marginTone}>
                              挂牌{' '}
                              {r.estimatedMargin === null ? '无法估算' : fmtPct(r.estimatedMargin)}
                            </div>
                            <div className="text-size-badge text-muted-foreground">
                              实际{' '}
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
                              {status.label}
                            </span>
                            {r.multiplierMismatch ? (
                              <div className="mt-0.5 text-size-badge text-warning-text">
                                实测偏差
                              </div>
                            ) : null}
                          </td>
                          <td className="max-w-[200px] px-2 py-1.5 align-top">
                            <div className={cn('text-size-badge font-medium', action.cls)}>
                              {action.label}
                              {r.suggestedMultiplier !== null &&
                              r.configuredMultiplier !== null &&
                              Math.abs(r.suggestedMultiplier - r.configuredMultiplier) > 0.001
                                ? ` · 建议 ${fmtMult(r.suggestedMultiplier)}`
                                : ''}
                            </div>
                            <div
                              className="mt-0.5 line-clamp-1 text-size-badge text-muted-foreground"
                              title={r.suggestionText}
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
                <div className="flex justify-center border-t border-line-container/70 py-1.5">
                  <button
                    type="button"
                    onClick={() => setShowAll((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    {showAll ? '收起列表' : `展开全部 ${visibleRows.length} 条`}
                    <ChevronDown
                      className={cn('h-3 w-3 transition-transform', showAll && 'rotate-180')}
                    />
                  </button>
                </div>
              ) : null}
            </>
          )}
        </>
      )}
    </section>
  )
}

const GRADE_LABEL: Record<LiveConnectivityRow['grade']['tier'], string> = {
  excellent: '优',
  good: '良',
  fair: '一般',
  poor: '差',
  insufficient: '样本不足',
}

const TEST_STATUS_LABEL: Record<LiveConnectivityRow['testStatus'], { label: string; cls: string }> =
  {
    PASS: { label: '探测通过', cls: 'bg-success/10 text-success-text' },
    FAIL: { label: '探测失败', cls: 'bg-destructive/10 text-danger-text' },
    never: { label: '未探测', cls: 'bg-muted text-muted-foreground' },
  }

const ERROR_KIND_LABEL: Array<{ key: keyof LiveConnectivityBreakdown; label: string }> = [
  { key: 'auth', label: '鉴权' },
  { key: 'rateLimit', label: '限流' },
  { key: 'server', label: '服务端' },
  { key: 'timeout', label: '超时' },
  { key: 'client', label: '请求' },
  { key: 'other', label: '其他' },
]

const ERROR_KIND_TONE: Record<keyof LiveConnectivityBreakdown, string> = {
  auth: 'bg-warning/75',
  rateLimit: 'bg-info/70',
  server: 'bg-destructive/70',
  timeout: 'bg-warning/45',
  client: 'bg-info/40',
  other: 'bg-muted-foreground/35',
}

function errorSummary(breakdown: LiveConnectivityBreakdown): string {
  const parts = ERROR_KIND_LABEL.filter(({ key }) => breakdown[key] > 0).map(
    ({ key, label }) => `${label} ${breakdown[key]}`,
  )
  return parts.length > 0 ? parts.join(' · ') : '无错误'
}

function ConnectivityTrendChart({ series }: { series: LiveConnectivityReport['series'] }) {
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
          <span className="inline-block h-2 w-2 rounded-sm bg-info/40" /> 调用量
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-sm bg-destructive/70" /> 失败调用
        </span>
        <span className="ml-auto">
          峰值 <span className="font-medium tabular-nums text-foreground">{peakBucket.calls}</span>{' '}
          次{peakBucket.bucket !== '—' ? ` · ${peakBucket.bucket}` : ''} · 悬停柱子看单桶明细
        </span>
      </div>
      <div className="flex h-32 items-stretch gap-2">
        <div className="flex w-full flex-col">
          <div className="relative flex flex-1 items-end gap-1 overflow-hidden rounded-md border border-line-container/70 bg-muted/20 px-2 pt-2">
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
                  data-tooltip={`${p.bucket}：调用 ${p.calls} 次，失败 ${p.errors} 次，错误率 ${fmtPct(p.errorRate)}`}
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
      <div className="mb-1.5 text-size-badge font-medium text-foreground">
        实时吞吐趋势（最近 30 分钟）
      </div>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-size-badge text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-sm bg-info/40" /> 每分钟 Token 吞吐
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-sm bg-destructive/70" /> 该分钟有失败调用
        </span>
        <span className="ml-auto">
          最近 30 分钟：调用 {totals.calls} 次 · 失败 {totals.errors} 次 · Token{' '}
          {fmtTokenCount(totals.tokens)}
        </span>
      </div>
      {totals.calls === 0 && totals.tokens === 0 ? (
        <div className="relative flex h-28 flex-col items-center justify-center gap-2 overflow-hidden rounded-md border border-line-container/70 bg-muted/20 px-3">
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
          <span className="relative inline-flex items-center gap-1.5 rounded-full border border-line-container bg-shell-panel/85 px-2 py-0.5 text-size-badge text-muted-foreground">
            <LivePulse />
            <span className="font-medium text-foreground">监听中</span>
            <span className="text-muted-foreground/70">·</span>
            <span>每 5 秒刷新</span>
          </span>
          <span className="relative text-size-badge text-muted-foreground">
            最近 30 分钟暂无业务调用吞吐，发起调用后自动绘制实时柱图
          </span>
        </div>
      ) : (
        <div className="flex h-28 flex-col">
          <div className="relative flex flex-1 items-end gap-1 overflow-hidden rounded-md border border-line-container/70 bg-muted/20 px-2 pt-2">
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
                  data-tooltip={`${p.bucket}：调用 ${p.calls} 次，失败 ${p.errors} 次，错误率 ${fmtPct(p.errorRate)}，Token ${p.tokens.toLocaleString('zh-CN')}，QPS ${fmtRate(p.qps)}，TPS ${fmtRate(p.tps)}`}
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
  const maxTokens = Math.max(1, ...series.map((p) => p.tokens))
  const totalTokens = series.reduce((sum, p) => sum + p.tokens, 0)
  return (
    <div
      role="img"
      aria-label={`近 30 分钟每分钟 Token 吞吐轨迹，合计 ${fmtTokenCount(totalTokens)} Token`}
      title="近 30 分钟每分钟 Token 吞吐轨迹 · 每 5 秒随数据刷新"
      className="relative mt-2 h-2.5 overflow-hidden rounded-sm"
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
                  'min-w-0 flex-1 rounded-t-[1px] transition-[height] duration-500',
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
          <span className="h-[10%] w-full rounded-sm bg-info/20" />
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
  onSelectModel,
}: {
  connectivity: LiveConnectivityReport
  onSelectModel?: (model: string) => void
}) {
  const s = connectivity.summary
  const successRate = s.errorRate === null ? null : 1 - s.errorRate
  const last1hSuccess = s.last1h.errorRate === null ? null : 1 - s.last1h.errorRate
  const grade = s.grade
  const seriesMaxCalls = Math.max(0, ...connectivity.series.map((p) => p.calls))
  const totalErrors = ERROR_KIND_LABEL.reduce((sum, { key }) => sum + s.errorBreakdown[key], 0)
  const [query, setQuery] = React.useState('')
  const [scope, setScope] = React.useState<'all' | 'degraded' | 'error' | 'probe_fail'>('all')
  const [showAll, setShowAll] = React.useState(false)
  const [expandedRow, setExpandedRow] = React.useState<string | null>(null)
  const [trendOpen, setTrendOpen] = React.useState(false)
  const [chartMode, setChartMode] = React.useState<'realtime' | 'window'>('realtime')
  const degradedCount = connectivity.rows.filter((r) => r.degraded).length
  const errorCount = connectivity.rows.filter((r) => r.errors > 0).length
  const probeFailCount = connectivity.rows.filter((r) => r.testStatus === 'FAIL').length
  const visibleRows = connectivity.rows.filter((r) => {
    if (!matchesModelQuery(query, [r.model, r.displayName, r.providerCode, r.lastError])) {
      return false
    }
    if (scope === 'degraded') return r.degraded
    if (scope === 'error') return r.errors > 0
    if (scope === 'probe_fail') return r.testStatus === 'FAIL'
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
    (s.errorRate ?? 0) > 0.1
      ? 'text-danger-text'
      : (s.errorRate ?? 0) > 0.02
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
    ? `${fmtAgo(s.lastCallAt)}（${fmtTime(s.lastCallAt)}）`
    : '窗口内暂无调用'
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
    <section className="group relative overflow-hidden rounded-lg border border-line-container bg-shell-panel transition-colors duration-300 hover:border-info/30">
      <MonitorBeam delay="-4.1s" />
      <div className="flex flex-wrap items-center gap-2 border-b border-line-container px-3 py-1.5">
        <MonitorTechIcon tone="info" size="sm">
          <Wifi />
        </MonitorTechIcon>
        <h2 className="text-label font-medium text-foreground">模型连通性动态分析</h2>
        <span
          className="inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          data-tooltip="只统计真实业务调用（已排除测试调用）；错误率超过 20% 且样本不少于 3 次的模型标为异常；实时吞吐以近 1 分钟为主指标、近 5 分钟为参考（QPS / RPM / TPS 均为对应时段均值）；生成速度按成功调用的输出 Token ÷（总耗时 − 首字耗时）估算；探测状态来自模型配置最近一次连通性测试，超过 24 小时会标记过期。"
        >
          <Info className="h-3.5 w-3.5" />
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-info/20 bg-info/[0.06] px-1.5 py-px text-size-badge text-info-text">
          <LiveSignalMeter />
          <span>实时监测</span>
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
          title={`${connectivity.window === 'today' ? '今日' : connectivity.window === '1h' ? '近 1 小时' : connectivity.window === '24h' ? '近 24 小时' : connectivity.window === '7d' ? '近 7 天' : '近 30 天'}窗口评级样本 ${grade.sample} 次（不是实时状态）`}
        >
          {grade.tier === 'poor' || grade.tier === 'fair' ? (
            <span
              aria-hidden="true"
              className="quant-live-blip h-1.5 w-1.5 rounded-full bg-warning-text"
            />
          ) : null}
          窗口评级：{GRADE_LABEL[grade.tier]}
          {grade.score !== null ? `（${grade.score} 分）` : ''}
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full border px-1.5 py-px text-size-badge',
            silentNow
              ? 'border-warning/30 bg-warning/10 text-warning-text'
              : 'border-line-container bg-muted/30 text-muted-foreground',
          )}
          title={s.lastCallAt ? `最近调用：${fmtTime(s.lastCallAt)}` : undefined}
        >
          {silentNow ? '当前静默 · 近 1 小时无调用' : liveActive ? '实时有流量' : '低流量监听中'}
          <span className="opacity-70">· 最近调用 {fmtAgo(s.lastCallAt)}</span>
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-1 text-size-badge">
          <Link
            href="/admin/relay/logs"
            className="inline-flex items-center gap-1 rounded-md border border-line-container px-1.5 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            调用日志 <ArrowUpRight className="h-3 w-3" />
          </Link>
          <Link
            href="/admin/ai-models"
            className="inline-flex items-center gap-1 rounded-md border border-line-container px-1.5 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            模型探测 <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-px border-b border-line-container bg-line-container/60 min-[520px]:grid-cols-2 min-[860px]:grid-cols-4">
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
              <span>窗口质量</span>
            </div>
            <span className="text-size-badge tabular-nums text-muted-foreground">
              {s.calls} 次调用
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
            <span className={cn('text-lg font-semibold leading-none tabular-nums', successTone)}>
              {fmtPct(successRate)}
            </span>
            <span className="text-size-badge text-muted-foreground">成功率</span>
            <span className={cn('ml-auto text-size-badge font-medium tabular-nums', errorTone)}>
              错误率 {fmtPct(s.errorRate)}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <InlineStat label="平均延迟" value={fmtLatency(s.avgLatencyMs)} />
            <InlineStat label="95% 延迟" value={fmtLatency(s.p95LatencyMs)} />
            <InlineStat label="首字延迟 95%" value={fmtLatency(s.ttftP95Ms)} />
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
            <span>实时吞吐（近 1 分钟）</span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
            <span
              className={cn(
                'text-lg font-semibold leading-none tabular-nums',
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
            <InlineStat label="近 1 分钟调用" value={`${rt1m.calls} 次`} />
            <InlineStat
              label="失败"
              value={`${rt1m.errors} 次`}
              tone={rt1m.errors > 0 ? 'warn' : 'muted'}
            />
            <InlineStat
              label="Token"
              value={fmtTokenCount(rt1m.tokens)}
              tone={rt1m.tokens > 0 ? 'default' : 'muted'}
            />
            <InlineStat
              label="近 5 分钟"
              value={`${s.realtime5m.calls} 次 · ${fmtTokenCount(s.realtime5m.tokens)} Token`}
              tone="muted"
            />
            {silentNow ? (
              <span className="text-size-badge text-warning-text">
                当前静默 · 最近调用 {fmtAgo(s.lastCallAt)}
              </span>
            ) : !liveActive ? (
              <span className="text-size-badge text-muted-foreground">正在监听，暂无实时调用</span>
            ) : null}
          </div>
          <RealtimePulseStrip series={connectivity.realtimeSeries ?? []} />
        </div>
        <div className="relative overflow-hidden bg-shell-panel px-3 py-2 transition-colors duration-300 hover:bg-muted/20">
          <div className="flex items-center justify-between gap-2">
            <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-size-badge font-medium text-foreground">
              <MonitorTechIcon tone="info" size="xs">
                <Cpu />
              </MonitorTechIcon>
              <span>Token 与生成</span>
            </div>
            <span className="min-w-0 flex-1 text-right text-size-badge leading-tight tabular-nums text-muted-foreground">
              平均生成{' '}
              {s.avgGenerationTps === null ? '—' : `${fmtRate(s.avgGenerationTps, 1)} Token/秒`}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
            <span className="text-lg font-semibold leading-none tabular-nums">
              {fmtTokenCount(s.tokens)}
            </span>
            <span className="text-size-badge text-muted-foreground">窗口 Token</span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <InlineStat label="输入" value={fmtTokenCount(s.promptTokens)} tone="muted" />
            <InlineStat label="输出" value={fmtTokenCount(s.completionTokens)} tone="muted" />
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <InlineStat label="活跃模型" value={`${s.activeModels}`} />
            <InlineStat
              label="异常模型"
              value={`${s.degradedModels}`}
              tone={s.degradedModels > 0 ? 'bad' : 'default'}
            />
            <InlineStat
              label="有错误模型"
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
            <span>近况与探测</span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
            <span className={cn('text-lg font-semibold leading-none tabular-nums', last1hTone)}>
              {fmtPct(s.last1h.errorRate)}
            </span>
            <span className="text-size-badge text-muted-foreground">近 1 小时错误率</span>
            <span className="ml-auto text-size-badge tabular-nums text-muted-foreground">
              成功 {fmtPct(last1hSuccess)}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <InlineStat
              label="较前 1 小时"
              value={
                s.errorRateDelta === null
                  ? '无可比基数'
                  : `${s.errorRateDelta >= 0 ? '+' : ''}${(s.errorRateDelta * 100).toFixed(1)} 个百分点`
              }
              tone={s.errorRateDelta !== null && s.errorRateDelta >= 0.1 ? 'warn' : 'muted'}
            />
            <InlineStat
              label="近 1 小时 Token"
              value={`${fmtTokenCount(s.last1h.tokens)}（${s.last1h.calls} 次调用）`}
              tone="muted"
            />
            <InlineStat label="前 1 小时" value={`${s.previous1h.calls} 次`} tone="muted" />
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <InlineStat
              label="公开探测"
              value={`通过 ${s.testSummary.pass} · 失败 ${s.testSummary.fail} · 未测 ${s.testSummary.never}`}
              tone={s.testSummary.fail > 0 ? 'warn' : 'default'}
            />
            <InlineStat
              label="最近探测"
              value={
                probeStale
                  ? `${fmtTime(s.testSummary.lastTestedAt)} · 已过期 ${fmtAgo(s.testSummary.lastTestedAt)}`
                  : fmtTime(s.testSummary.lastTestedAt)
              }
              tone={probeStale ? 'warn' : 'muted'}
            />
            <InlineStat label="最近调用" value={lastCallText} tone="muted" />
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
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 border-b border-line-container px-3 py-1.5 text-size-badge">
        <span className="text-muted-foreground">错误分类</span>
        <span
          aria-hidden="true"
          className="relative flex h-1.5 w-16 shrink-0 items-stretch gap-px overflow-hidden rounded-full bg-muted/60 min-[520px]:w-20"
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
        {ERROR_KIND_LABEL.map(({ key, label }) => (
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
            {label} <span className="tabular-nums">{s.errorBreakdown[key]}</span>
          </span>
        ))}
        {s.retryableErrors > 0 ? (
          <span className="ml-auto text-muted-foreground">
            可重试 <span className="tabular-nums text-foreground">{s.retryableErrors}</span> 次
          </span>
        ) : null}
      </div>

      <div className="border-b border-line-container px-3 py-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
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
            <span className="shrink-0 text-label font-medium text-foreground">趋势图表</span>
            <span className="hidden truncate text-size-badge text-muted-foreground sm:inline">
              最近 30 分钟实时吞吐 · 窗口调用趋势
            </span>
          </button>
          {trendOpen ? (
            <div className="ml-auto inline-flex rounded-md border border-line-container bg-muted/30 p-0.5 text-size-badge">
              <button
                type="button"
                onClick={() => setChartMode('realtime')}
                className={cn(
                  'rounded px-2 py-0.5 transition-colors',
                  chartMode === 'realtime'
                    ? 'bg-shell-panel text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                实时吞吐 30 分钟
              </button>
              <button
                type="button"
                onClick={() => setChartMode('window')}
                className={cn(
                  'rounded px-2 py-0.5 transition-colors',
                  chartMode === 'window'
                    ? 'bg-shell-panel text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                窗口调用趋势
              </button>
            </div>
          ) : null}
        </div>
        {trendOpen ? (
          <div className="mt-2 rounded-md border border-line-container/70 bg-muted/10 p-2">
            {chartMode === 'realtime' ? (
              <RealtimeThroughputChart series={connectivity.realtimeSeries ?? []} />
            ) : seriesMaxCalls > 0 ? (
              <ConnectivityTrendChart series={connectivity.series} />
            ) : (
              <div className="rounded-md border border-line-container px-3 py-4 text-center text-size-caption text-muted-foreground">
                当前窗口暂无调用遥测；发起业务调用后每 5 秒自动刷新趋势。
              </div>
            )}
          </div>
        ) : null}
      </div>

      {connectivity.rows.length === 0 ? (
        <div className="px-3 py-8 text-center text-label text-muted-foreground">
          当前窗口暂无模型调用记录
        </div>
      ) : (
        <>
          <TableFilterBar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索模型、渠道或错误…"
            shown={visibleRows.length}
            total={connectivity.rows.length}
          >
            <span className="hidden text-size-badge text-muted-foreground lg:inline">
              按异常优先
            </span>
            <TableFilterChip
              active={scope === 'all'}
              label="全部"
              count={connectivity.rows.length}
              onClick={() => setScope('all')}
            />
            <TableFilterChip
              active={scope === 'degraded'}
              label="仅异常"
              count={degradedCount}
              onClick={() => setScope('degraded')}
            />
            <TableFilterChip
              active={scope === 'error'}
              label="有错误"
              count={errorCount}
              onClick={() => setScope('error')}
            />
            <TableFilterChip
              active={scope === 'probe_fail'}
              label="探测失败"
              count={probeFailCount}
              onClick={() => setScope('probe_fail')}
            />
          </TableFilterBar>
          {visibleRows.length === 0 ? (
            <div className="px-3 py-8 text-center text-label text-muted-foreground">
              没有符合当前筛选条件的模型
            </div>
          ) : (
            <>
              <div className="max-h-[420px] overflow-auto">
                <AdminTable className="w-full min-w-[760px] text-left text-label">
                  <thead className="sticky top-0 z-10 bg-muted text-size-badge text-muted-foreground">
                    <tr>
                      <th className="px-2 py-1.5 font-normal">模型 / 来源</th>
                      <th className="px-2 py-1.5 text-right font-normal">调用 / 成功率</th>
                      <th className="px-2 py-1.5 text-right font-normal">Token / 吞吐</th>
                      <th className="px-2 py-1.5 text-right font-normal">延迟 / 生成速度</th>
                      <th className="px-2 py-1.5 font-normal">探测 / 最近错误</th>
                      <th className="w-8 px-1 py-1.5 font-normal" aria-label="详情" />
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
                      const rowSuccess = r.errorRate === null ? null : Math.max(0, 1 - r.errorRate)
                      const rowSuccessTone =
                        rowSuccess === null
                          ? 'text-muted-foreground'
                          : rowSuccess >= 0.95
                            ? 'text-success-text'
                            : rowSuccess > 0
                              ? 'text-warning-text'
                              : 'text-danger-text'
                      const rowErrorTone =
                        r.errors > 0
                          ? (r.errorRate ?? 0) > 0.2
                            ? 'font-medium text-danger-text'
                            : 'text-warning-text'
                          : 'text-muted-foreground'
                      return (
                        <React.Fragment key={rowKey}>
                          <tr
                            className={cn(
                              'border-t border-line-container/70 transition-colors duration-200 hover:bg-muted/30',
                              r.degraded && 'bg-destructive/[0.04]',
                            )}
                          >
                            <td className="w-[200px] max-w-[220px] px-2 py-1.5 align-top">
                              <div className="flex items-start gap-1">
                                {onSelectModel ? (
                                  <button
                                    type="button"
                                    onClick={() => onSelectModel(r.model)}
                                    className="break-words text-left font-mono text-size-caption leading-tight text-foreground underline-offset-2 transition-colors hover:text-info-text hover:underline"
                                    title={`${r.model} · 点击查看经营详情`}
                                  >
                                    {r.model}
                                  </button>
                                ) : (
                                  <span
                                    className="break-words font-mono text-size-caption leading-tight text-foreground"
                                    title={r.model}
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
                                  {r.source === 'relay' ? '中转计费' : '平台自用'}
                                </span>
                                <span className={cn('shrink-0 rounded px-1 py-0.5', gradeTone)}>
                                  {GRADE_LABEL[r.grade.tier]}
                                </span>
                                <span
                                  className="min-w-0 truncate"
                                  title={[r.displayName, r.providerCode]
                                    .filter(Boolean)
                                    .join(' · ')}
                                >
                                  {[r.displayName, r.providerCode].filter(Boolean).join(' · ')}
                                </span>
                              </div>
                            </td>
                            <td className="w-[116px] whitespace-nowrap px-2 py-1.5 text-right align-top tabular-nums">
                              <div>{r.calls} 次</div>
                              <div className={cn('text-size-badge', rowSuccessTone)}>
                                成功 {fmtPct(rowSuccess)}
                              </div>
                              <div className={cn('text-size-badge', rowErrorTone)}>
                                错误 {fmtPct(r.errorRate)}（{r.errors}）
                              </div>
                            </td>
                            <td
                              className="w-[120px] whitespace-nowrap px-2 py-1.5 text-right align-top tabular-nums"
                              data-tooltip={`输入 ${r.promptTokens.toLocaleString('zh-CN')} Token · 输出 ${r.completionTokens.toLocaleString('zh-CN')} Token · 最近 5 分钟 ${r.fiveMinVolume.toLocaleString('zh-CN')} Token`}
                            >
                              <div>{fmtTokenCount(r.tokens)} Token</div>
                              <div className="text-size-badge text-muted-foreground">
                                5 分钟 TPS {fmtRate(r.tps5m)}
                              </div>
                            </td>
                            <td className="w-[184px] whitespace-nowrap px-2 py-1.5 text-right align-top tabular-nums">
                              <div>
                                平均 {fmtLatency(r.avgLatencyMs)} · 95% {fmtLatency(r.p95LatencyMs)}
                              </div>
                              <div className="whitespace-nowrap text-size-badge text-muted-foreground">
                                生成{' '}
                                {r.generationTps === null
                                  ? '—'
                                  : `${fmtRate(r.generationTps, 1)} Token/秒`}
                              </div>
                            </td>
                            <td className="w-[150px] max-w-[170px] px-2 py-1.5 align-top">
                              <div className="flex flex-wrap items-center gap-1 text-size-badge">
                                <span
                                  className={cn(
                                    'inline-flex items-center gap-1 rounded px-1.5 py-0.5',
                                    test.cls,
                                  )}
                                >
                                  {r.testStatus === 'FAIL' ? (
                                    <span
                                      aria-hidden="true"
                                      className="quant-live-blip h-1.5 w-1.5 rounded-full bg-danger-text"
                                    />
                                  ) : null}
                                  {test.label}
                                </span>
                                <span className="text-muted-foreground">
                                  {r.lastTestedAt ? fmtTime(r.lastTestedAt) : '无记录'}
                                </span>
                              </div>
                              {r.lastError ? (
                                <div
                                  className="mt-0.5 line-clamp-1 text-size-badge text-muted-foreground"
                                  title={`${r.lastHttpStatus ? `HTTP ${r.lastHttpStatus} · ` : ''}${r.lastError}`}
                                >
                                  {r.lastHttpStatus ? `HTTP ${r.lastHttpStatus} · ` : ''}
                                  {r.lastError}
                                </div>
                              ) : (
                                <div className="mt-0.5 text-size-badge text-muted-foreground">
                                  无错误
                                </div>
                              )}
                            </td>
                            <td className="px-1 py-1 align-top">
                              <button
                                type="button"
                                onClick={() => setExpandedRow(expanded ? null : rowKey)}
                                aria-expanded={expanded}
                                aria-label={`${expanded ? '收起' : '展开'} ${r.model} 详情`}
                                className="inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                              >
                                <ChevronDown
                                  className={cn(
                                    'h-3.5 w-3.5 transition-transform',
                                    expanded && 'rotate-180',
                                  )}
                                />
                              </button>
                            </td>
                          </tr>
                          {expanded ? (
                            <tr className="quant-live-log-in border-t border-line-container/40 bg-muted/15">
                              <td colSpan={6} className="px-3 py-2">
                                <div className="grid gap-x-4 gap-y-1 [grid-template-columns:repeat(auto-fit,minmax(180px,1fr))]">
                                  <InlineStat label="调用占比" value={fmtPct(r.callShare)} />
                                  <InlineStat
                                    label="首字延迟 95%"
                                    value={fmtLatency(r.ttftP95Ms)}
                                  />
                                  <InlineStat
                                    label="窗口 Token"
                                    value={`入 ${fmtTokenCount(r.promptTokens)} / 出 ${fmtTokenCount(r.completionTokens)}`}
                                  />
                                  <InlineStat
                                    label="最近 5 分钟"
                                    value={`${fmtTokenCount(r.fiveMinVolume)} Token（TPS ${fmtRate(r.tps5m)}）`}
                                  />
                                  <div className="min-w-0 text-size-badge">
                                    <span className="text-muted-foreground">错误分类</span>
                                    {r.errors > 0 ? (
                                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                        <span
                                          aria-hidden="true"
                                          className="relative flex h-1.5 w-14 shrink-0 items-stretch gap-px overflow-hidden rounded-full bg-muted/60"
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
                                          {errorSummary(r.errorBreakdown)}
                                        </span>
                                      </div>
                                    ) : (
                                      <div className="mt-0.5 font-medium text-muted-foreground">
                                        无错误
                                      </div>
                                    )}
                                  </div>
                                  <InlineStat label="最近调用" value={fmtTime(r.lastCallAt)} />
                                  <span className="col-span-full text-size-badge">
                                    <span className="text-muted-foreground">最近错误：</span>
                                    {r.lastError
                                      ? `${r.lastHttpStatus ? `HTTP ${r.lastHttpStatus} · ` : ''}${r.lastError}`
                                      : '无'}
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
                <div className="flex justify-center border-t border-line-container/70 py-1.5">
                  <button
                    type="button"
                    onClick={() => setShowAll((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    {showAll ? '收起列表' : `展开全部 ${visibleRows.length} 条`}
                    <ChevronDown
                      className={cn('h-3 w-3 transition-transform', showAll && 'rotate-180')}
                    />
                  </button>
                </div>
              ) : null}
            </>
          )}
        </>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

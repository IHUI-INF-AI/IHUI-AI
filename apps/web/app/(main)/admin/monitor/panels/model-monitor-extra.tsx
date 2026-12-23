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
  Coins,
  Info,
  Wifi,
  WifiOff,
} from 'lucide-react'

import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'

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
        wrapperClassName="w-52"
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
  window: 'today' | '24h' | '7d'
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
  window: 'today' | '24h' | '7d'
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
    realtime5m: {
      calls: number
      errors: number
      errorRate: number | null
      tokens: number
      qps: number
      rpm: number
      tps: number
    }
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

function fmtYuan(cents: number): string {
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

function fmtPct(value: number | null, digits = 1): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return `${(value * 100).toFixed(digits)}%`
}

function fmtMult(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return `×${value.toFixed(2)}`
}

function fmtLatency(ms: number | null): string {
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

function fmtTime(iso: string | null | undefined): string {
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

export function InsightsPanel({ insights }: { insights: LiveMonitorInsight[] }) {
  return (
    <section className="rounded-lg border border-line-container bg-shell-panel p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Activity className="h-4 w-4 text-info-text" />
        <h2 className="text-label font-medium text-foreground">实时动态诊断</h2>
        <span className="text-size-badge text-muted-foreground">
          基于当前窗口真实调用与配置计算 · 5 秒刷新
        </span>
      </div>
      {insights.length === 0 ? (
        <div className="rounded-md border border-line-container px-3 py-4 text-center text-size-caption text-muted-foreground">
          当前窗口数据平稳，暂无需要处理的异常。
        </div>
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          {insights.map((item) => {
            const style = LEVEL_STYLE[item.level]
            return (
              <div key={item.id} className={cn('rounded-md border p-2.5', style.box)}>
                <div className="flex items-center gap-1.5 text-size-badge text-muted-foreground">
                  {style.icon}
                  <span>{style.label}</span>
                  <span className="text-muted-foreground/60">·</span>
                  <span>{CATEGORY_LABEL[item.category]}</span>
                </div>
                <div className="mt-1 text-size-caption font-medium leading-snug text-foreground">
                  {item.title}
                </div>
                <p className="mt-1 text-size-badge leading-relaxed text-muted-foreground">
                  {item.detail}
                </p>
                <div className="mt-1.5 flex items-start justify-between gap-2 text-size-badge">
                  <span className="leading-relaxed text-muted-foreground">{item.suggestion}</span>
                  {item.link ? (
                    <Link
                      href={item.link}
                      className="inline-flex shrink-0 items-center gap-0.5 rounded border border-line-container px-1.5 py-0.5 text-foreground hover:bg-muted"
                    >
                      去处理 <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      )}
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

function SummaryChip(props: {
  label: string
  value: string
  tone?: 'default' | 'warn' | 'bad' | 'muted'
}) {
  const toneCls =
    props.tone === 'bad'
      ? 'border-destructive/30 text-danger-text'
      : props.tone === 'warn'
        ? 'border-warning/30 text-warning-text'
        : props.tone === 'muted'
          ? 'border-line-container text-muted-foreground'
          : 'border-line-container text-foreground'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-size-badge',
        toneCls,
      )}
    >
      <span className="text-muted-foreground">{props.label}</span>
      <span className="font-medium tabular-nums">{props.value}</span>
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
  const attentionCount = analysis.rows.filter(needsMultiplierAttention).length
  const lowerCount = analysis.rows.filter((r) => r.suggestionAction === 'lower').length
  const visibleRows = analysis.rows.filter((r) => {
    if (!matchesModelQuery(query, [r.model, r.displayName, r.providerCode])) return false
    if (scope === 'attention') return needsMultiplierAttention(r)
    if (scope === 'lower') return r.suggestionAction === 'lower'
    return true
  })
  return (
    <section className="overflow-hidden rounded-lg border border-line-container bg-shell-panel">
      <div className="flex flex-wrap items-start gap-2 border-b border-line-container px-3 py-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Coins className="h-4 w-4 text-info-text" />
            <h2 className="text-label font-medium text-foreground">模型倍率动态分析</h2>
            <span className="text-size-badge text-muted-foreground">
              挂牌倍率 × 分时倍率 / 窗口实测倍率 / 积分倍率
            </span>
          </div>
          <p className="mt-0.5 text-size-badge text-muted-foreground">
            挂牌毛利率按「1 − 成本单价合计 ÷（挂牌单价合计 ×
            当前有效倍率）」估算；积分活动只影响积分倍率，不改变中转接口倍率。
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-1.5 text-size-badge">
          <Link
            href="/admin/relay/models"
            className="inline-flex items-center gap-1 rounded-md border border-line-container px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            模型倍率管理 <ArrowUpRight className="h-3 w-3" />
          </Link>
          <Link
            href="/admin/relay/peak-pricing"
            className="inline-flex items-center gap-1 rounded-md border border-line-container px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            分时倍率 <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      <div className="space-y-2 border-b border-line-container px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <SummaryChip label="公开启用模型" value={`${analysis.publicModels}`} />
          <SummaryChip label="窗口活跃模型" value={`${analysis.analyzedModels}`} />
          <SummaryChip label="平均配置倍率" value={fmtMult(analysis.averageConfiguredMultiplier)} />
          <SummaryChip label="平均有效倍率" value={fmtMult(analysis.averageEffectiveMultiplier)} />
          <SummaryChip
            label="亏损"
            value={`${s.lossModels}`}
            tone={s.lossModels > 0 ? 'bad' : 'default'}
          />
          <SummaryChip
            label="毛利偏低"
            value={`${s.lowMarginModels}`}
            tone={s.lowMarginModels > 0 ? 'warn' : 'default'}
          />
          <SummaryChip
            label="缺成本"
            value={`${s.missingCostModels}`}
            tone={s.missingCostModels > 0 ? 'warn' : 'default'}
          />
          {s.internalModels > 0 ? (
            <SummaryChip label="未公开渠道" value={`${s.internalModels}`} tone="muted" />
          ) : null}
          {s.unpricedModels > 0 ? (
            <SummaryChip label="单价待补" value={`${s.unpricedModels}`} tone="warn" />
          ) : null}
          <SummaryChip
            label="倍率偏差"
            value={`${s.mismatchModels}`}
            tone={s.mismatchModels > 0 ? 'warn' : 'default'}
          />
          <SummaryChip
            label="分时规则"
            value={`${analysis.activePeakRuleCount} 生效 / 共 ${analysis.peakRuleCount}`}
            tone={analysis.activePeakRuleCount > 0 ? 'default' : 'muted'}
          />
        </div>
        {analysis.activePromotions.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {analysis.activePromotions.map((promo) => (
              <div
                key={promo.id}
                className="flex flex-wrap items-center gap-1.5 rounded-md border border-info/30 bg-info/[0.06] px-2 py-1 text-size-badge text-info-text"
              >
                <Info className="h-3.5 w-3.5 shrink-0" />
                <span>
                  积分活动「{promo.name}」生效中：{promo.discountLabel}（至 {fmtTime(promo.endsAt)}
                  ）；仅作用于消费端积分倍率，不改变中转接口倍率；本窗口{' '}
                  {analysis.rows.filter((r) => r.pointsPromotion?.id === promo.id).length}{' '}
                  个活跃模型命中。
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-size-badge text-muted-foreground">
            当前没有生效中的积分限时活动。
          </div>
        )}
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
            <div className="max-h-[520px] overflow-auto">
              <table className="w-full min-w-[1240px] text-left text-label">
                <thead className="sticky top-0 z-10 bg-muted text-size-badge text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-normal">模型</th>
                    <th className="px-3 py-2 text-right font-normal">调用 / 实收</th>
                    <th className="px-3 py-2 text-right font-normal" title="配置倍率 × 分时倍率">
                      配置 / 有效倍率
                    </th>
                    <th className="px-3 py-2 text-right font-normal">窗口实测倍率</th>
                    <th className="px-3 py-2 text-right font-normal">挂牌毛利率</th>
                    <th className="px-3 py-2 font-normal">状态</th>
                    <th className="px-3 py-2 font-normal">积分倍率</th>
                    <th className="px-3 py-2 font-normal">建议</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((r) => {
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
                          'border-t border-line-container/70 hover:bg-muted/30',
                          r.multiplierMismatch && 'bg-warning/[0.04]',
                        )}
                      >
                        <td className="max-w-[300px] px-3 py-2">
                          <div className="truncate font-mono text-size-caption" title={r.model}>
                            {r.model}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-size-badge text-muted-foreground">
                            {r.displayName ? (
                              <span className="truncate">{r.displayName}</span>
                            ) : null}
                            {r.providerCode ? (
                              <span className="rounded bg-muted px-1 py-0.5">{r.providerCode}</span>
                            ) : null}
                            {r.configuredMultiplier !== null && !r.isPublic ? (
                              <span className="rounded bg-muted px-1 py-0.5">未公开渠道</span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          <div>{r.calls} 次</div>
                          <div className="text-size-badge text-muted-foreground">
                            {fmtYuan(r.revenueCents)}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          <div>{fmtMult(r.configuredMultiplier)}</div>
                          <div className="text-size-badge text-muted-foreground">
                            有效 {fmtMult(r.effectiveRelayMultiplier)}
                            {r.peakMultiplier !== 1 ? ` · 分时×${r.peakMultiplier.toFixed(2)}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {r.observedMultiplier !== null ? (
                            <>
                              <div
                                className={cn(
                                  r.multiplierMismatch && 'font-medium text-warning-text',
                                )}
                              >
                                {fmtMult(r.observedMultiplier)}
                              </div>
                              <div className="text-size-badge text-muted-foreground">
                                {r.multiplierCalls} 次留痕
                                {r.multiplierMismatch && observedDiff !== null
                                  ? ` · 偏差 ${observedDiff >= 0 ? '+' : ''}${observedDiff.toFixed(2)}`
                                  : ''}
                              </div>
                            </>
                          ) : (
                            <span className="text-muted-foreground">无留痕</span>
                          )}
                        </td>
                        <td className={cn('px-3 py-2 text-right tabular-nums', marginTone)}>
                          <div>
                            {r.estimatedMargin === null ? '无法估算' : fmtPct(r.estimatedMargin)}
                          </div>
                          <div className="text-size-badge text-muted-foreground">
                            实际 {r.actualMargin === null ? '—' : fmtPct(r.actualMargin)}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={cn(
                              'inline-flex rounded px-1.5 py-0.5 text-size-badge',
                              status.cls,
                            )}
                          >
                            {status.label}
                          </span>
                          {r.multiplierMismatch ? (
                            <div className="mt-1 text-size-badge text-warning-text">实测偏差</div>
                          ) : null}
                        </td>
                        <td className="px-3 py-2 text-size-caption">
                          {r.pointsMultiplier === null ? (
                            <span className="text-muted-foreground">—</span>
                          ) : (
                            <>
                              <div className="tabular-nums">
                                {r.pointsBaseMultiplier !== null &&
                                r.pointsBaseMultiplier !== r.pointsMultiplier
                                  ? `${fmtMult(r.pointsBaseMultiplier)} → ${fmtMult(r.pointsMultiplier)}`
                                  : fmtMult(r.pointsMultiplier)}
                              </div>
                              {r.pointsPromotion ? (
                                <div className="text-size-badge text-info-text">
                                  {r.pointsPromotion.name} · {r.pointsPromotion.discountLabel}
                                </div>
                              ) : null}
                            </>
                          )}
                        </td>
                        <td className="max-w-[360px] px-3 py-2">
                          <div className={cn('text-size-badge font-medium', action.cls)}>
                            {action.label}
                            {r.suggestedMultiplier !== null &&
                            r.configuredMultiplier !== null &&
                            Math.abs(r.suggestedMultiplier - r.configuredMultiplier) > 0.001
                              ? ` · 建议倍率 ${fmtMult(r.suggestedMultiplier)}`
                              : ''}
                          </div>
                          <div
                            className="mt-0.5 text-size-badge leading-relaxed text-muted-foreground"
                            title={r.suggestionText}
                          >
                            {r.suggestionText}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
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

function errorSummary(breakdown: LiveConnectivityBreakdown): string {
  const parts = ERROR_KIND_LABEL.filter(({ key }) => breakdown[key] > 0).map(
    ({ key, label }) => `${label} ${breakdown[key]}`,
  )
  return parts.length > 0 ? parts.join(' · ') : '无错误'
}

function ConnectivityTrendChart({ series }: { series: LiveConnectivityReport['series'] }) {
  const maxCalls = Math.max(1, ...series.map((p) => p.calls))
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
        <span className="ml-auto">悬停柱子可看单桶调用与失败次数</span>
      </div>
      <div className="flex h-32 items-stretch gap-2">
        <div className="flex w-full flex-col">
          <div className="flex flex-1 items-end gap-1 rounded-md border border-line-container/70 bg-muted/20 px-2 pt-2">
            {series.map((p) => {
              const callsHeight = p.calls > 0 ? Math.max(4, (p.calls / maxCalls) * 100) : 0
              const errorHeight = p.calls > 0 ? (p.errors / p.calls) * 100 : 0
              return (
                <div
                  key={p.bucket}
                  className="flex h-full flex-1 items-end"
                  data-tooltip={`${p.bucket}：调用 ${p.calls} 次，失败 ${p.errors} 次，错误率 ${fmtPct(p.errorRate)}`}
                >
                  <div
                    className="relative w-full rounded-t bg-info/35"
                    style={{ height: `${callsHeight}%` }}
                  >
                    {p.errors > 0 ? (
                      <div
                        className="absolute bottom-0 w-full rounded-t bg-destructive/75"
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
                  className="absolute -translate-x-1/2 whitespace-nowrap tabular-nums"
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
        <div className="rounded-md border border-line-container/70 bg-muted/20 px-3 py-5 text-center text-size-badge text-muted-foreground">
          最近 30 分钟暂无业务调用吞吐，发起调用后每 5 秒自动刷新
        </div>
      ) : (
        <div className="flex h-28 flex-col">
          <div className="flex flex-1 items-end gap-1 rounded-md border border-line-container/70 bg-muted/20 px-2 pt-2">
            {series.map((p) => {
              const height = p.tokens > 0 ? Math.max(4, (p.tokens / maxTokens) * 100) : 0
              return (
                <div
                  key={p.bucket}
                  className="flex h-full flex-1 items-end"
                  data-tooltip={`${p.bucket}：调用 ${p.calls} 次，失败 ${p.errors} 次，错误率 ${fmtPct(p.errorRate)}，Token ${p.tokens.toLocaleString('zh-CN')}，QPS ${fmtRate(p.qps)}，TPS ${fmtRate(p.tps)}`}
                >
                  <div
                    className={cn(
                      'w-full rounded-t',
                      p.errors > 0 ? 'bg-destructive/45' : 'bg-info/35',
                    )}
                    style={{ height: `${height}%` }}
                  />
                </div>
              )
            })}
          </div>
          <div className="relative mt-1 h-4 text-size-badge text-muted-foreground">
            {series.map((p, i) =>
              tickIdx.has(i) ? (
                <span
                  key={`${p.bucket}-${i}`}
                  className="absolute -translate-x-1/2 whitespace-nowrap tabular-nums"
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

export function ConnectivityAnalysisPanel({
  connectivity,
}: {
  connectivity: LiveConnectivityReport
}) {
  const s = connectivity.summary
  const successRate = s.errorRate === null ? null : 1 - s.errorRate
  const last1hSuccess = s.last1h.errorRate === null ? null : 1 - s.last1h.errorRate
  const grade = s.grade
  const seriesMaxCalls = Math.max(0, ...connectivity.series.map((p) => p.calls))
  const [query, setQuery] = React.useState('')
  const [scope, setScope] = React.useState<'all' | 'degraded' | 'error' | 'probe_fail'>('all')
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
  return (
    <section className="overflow-hidden rounded-lg border border-line-container bg-shell-panel">
      <div className="flex flex-wrap items-start gap-2 border-b border-line-container px-3 py-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Wifi className="h-4 w-4 text-info-text" />
            <h2 className="text-label font-medium text-foreground">模型连通性动态分析</h2>
            <span className="text-size-badge text-muted-foreground">
              实时吞吐 QPS / RPM / TPS · 成功率 / 错误分类 / 延迟 / 最近探测
            </span>
            <span
              className={cn(
                'inline-flex rounded px-1.5 py-0.5 text-size-badge',
                grade.tier === 'poor' || grade.tier === 'fair'
                  ? 'bg-warning/10 text-warning-text'
                  : grade.tier === 'insufficient'
                    ? 'bg-muted text-muted-foreground'
                    : 'bg-success/10 text-success-text',
              )}
              title={`综合评级样本 ${grade.sample} 次`}
            >
              综合评级：{GRADE_LABEL[grade.tier]}
              {grade.score !== null ? `（${grade.score} 分）` : ''}
            </span>
          </div>
          <p className="mt-0.5 text-size-badge text-muted-foreground">
            只统计真实业务调用（已排除测试调用）；错误率超过 20% 且样本不少于 3
            次的模型标为异常；QPS / RPM / TPS 取最近 5 分钟均值，生成速度按成功调用的输出 Token
            ÷（总耗时 − 首字耗时）估算；探测状态来自模型配置最近一次连通性测试。
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-1.5 text-size-badge">
          <Link
            href="/admin/relay/logs"
            className="inline-flex items-center gap-1 rounded-md border border-line-container px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            调用日志 <ArrowUpRight className="h-3 w-3" />
          </Link>
          <Link
            href="/admin/ai-models"
            className="inline-flex items-center gap-1 rounded-md border border-line-container px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            模型探测 <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      <div className="space-y-3 border-b border-line-container px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <SummaryChip label="窗口调用" value={`${s.calls} 次`} />
          <SummaryChip
            label="窗口 Token"
            value={`${fmtTokenCount(s.tokens)}（入 ${fmtTokenCount(s.promptTokens)} / 出 ${fmtTokenCount(s.completionTokens)}）`}
          />
          <SummaryChip
            label="平均生成速度"
            value={
              s.avgGenerationTps === null
                ? '暂无有效样本'
                : `${fmtRate(s.avgGenerationTps, 1)} Token/秒`
            }
            tone={s.avgGenerationTps === null ? 'muted' : 'default'}
          />
          <SummaryChip
            label="成功率"
            value={fmtPct(successRate)}
            tone={successRate !== null && successRate >= 0.95 ? 'default' : 'warn'}
          />
          <SummaryChip
            label="错误率"
            value={fmtPct(s.errorRate)}
            tone={(s.errorRate ?? 0) > 0.1 ? 'bad' : (s.errorRate ?? 0) > 0.02 ? 'warn' : 'default'}
          />
          <SummaryChip label="平均延迟" value={fmtLatency(s.avgLatencyMs)} />
          <SummaryChip label="95% 延迟" value={fmtLatency(s.p95LatencyMs)} />
          <SummaryChip label="首字延迟 95%" value={fmtLatency(s.ttftP95Ms)} />
          <SummaryChip label="活跃模型" value={`${s.activeModels}`} />
          <SummaryChip
            label="异常模型"
            value={`${s.degradedModels}`}
            tone={s.degradedModels > 0 ? 'bad' : 'default'}
          />
          <SummaryChip
            label="有错误模型"
            value={`${s.errorModels}`}
            tone={s.errorModels > 0 ? 'warn' : 'default'}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <SummaryChip
            label="最近 1 小时错误率"
            value={`${fmtPct(s.last1h.errorRate)}（成功 ${fmtPct(last1hSuccess)}）`}
            tone={
              (s.last1h.errorRate ?? 0) > 0.1
                ? 'bad'
                : (s.last1h.errorRate ?? 0) > 0.02
                  ? 'warn'
                  : 'default'
            }
          />
          <SummaryChip
            label="较前 1 小时"
            value={
              s.errorRateDelta === null
                ? '无可比基数'
                : `${s.errorRateDelta >= 0 ? '+' : ''}${(s.errorRateDelta * 100).toFixed(1)} 个百分点`
            }
            tone={s.errorRateDelta !== null && s.errorRateDelta >= 0.1 ? 'warn' : 'muted'}
          />
          <SummaryChip
            label="最近 5 分钟吞吐"
            value={`QPS ${fmtRate(s.realtime5m.qps)} · RPM ${fmtRate(s.realtime5m.rpm, 1)} · TPS ${fmtRate(s.realtime5m.tps)}`}
            tone={s.realtime5m.qps > 0 ? 'default' : 'muted'}
          />
          <SummaryChip
            label="最近 5 分钟"
            value={`${s.realtime5m.calls} 次 / 失败 ${s.realtime5m.errors} 次 · Token ${fmtTokenCount(s.realtime5m.tokens)}`}
            tone={s.realtime5m.errors > 0 ? 'warn' : 'muted'}
          />
          <SummaryChip
            label="最近 1 小时 Token"
            value={`${fmtTokenCount(s.last1h.tokens)}（${s.last1h.calls} 次调用）`}
            tone="muted"
          />
          <SummaryChip label="前 1 小时调用" value={`${s.previous1h.calls} 次`} tone="muted" />
          <SummaryChip
            label="公开模型探测"
            value={`通过 ${s.testSummary.pass} · 失败 ${s.testSummary.fail} · 未测 ${s.testSummary.never}`}
            tone={s.testSummary.fail > 0 ? 'warn' : 'default'}
          />
          <SummaryChip
            label="最近探测时间"
            value={fmtTime(s.testSummary.lastTestedAt)}
            tone="muted"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-size-badge">
          <span className="text-muted-foreground">错误分类：</span>
          {ERROR_KIND_LABEL.map(({ key, label }) => (
            <span
              key={key}
              className={cn(
                'inline-flex items-center gap-1 rounded border px-1.5 py-0.5',
                s.errorBreakdown[key] > 0
                  ? 'border-warning/30 text-warning-text'
                  : 'border-line-container text-muted-foreground',
              )}
            >
              {label} <span className="tabular-nums">{s.errorBreakdown[key]}</span>
            </span>
          ))}
          {s.retryableErrors > 0 ? (
            <span className="ml-1 text-muted-foreground">
              可重试错误 <span className="tabular-nums text-foreground">{s.retryableErrors}</span>{' '}
              次
            </span>
          ) : null}
        </div>

        {seriesMaxCalls > 0 ? (
          <ConnectivityTrendChart series={connectivity.series} />
        ) : (
          <div className="rounded-md border border-line-container px-3 py-4 text-center text-size-caption text-muted-foreground">
            当前窗口暂无调用遥测；发起业务调用后每 5 秒自动刷新趋势。
          </div>
        )}
        <RealtimeThroughputChart series={connectivity.realtimeSeries ?? []} />
      </div>

      {connectivity.rows.length === 0 ? (
        <div className="px-3 py-8 text-center text-label text-muted-foreground">
          当前窗口暂无模型调用记录
        </div>
      ) : (
        <>
          <div className="border-t border-line-container px-3 py-1.5 text-size-badge text-muted-foreground">
            按异常优先排序，展示前 {connectivity.rows.length} 条来源记录（窗口共 {s.activeModels}{' '}
            个活跃模型，异常 {s.degradedModels} 条）
          </div>
          <TableFilterBar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索模型、渠道或错误…"
            shown={visibleRows.length}
            total={connectivity.rows.length}
          >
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
            <div className="max-h-[520px] overflow-auto">
              <table className="w-full min-w-[1480px] text-left text-label">
                <thead className="sticky top-0 z-10 bg-muted text-size-badge text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-normal">来源</th>
                    <th className="px-3 py-2 font-normal">模型</th>
                    <th className="px-3 py-2 text-right font-normal">调用 / 占比</th>
                    <th className="px-3 py-2 text-right font-normal">Token / 近 5 分钟 TPS</th>
                    <th className="px-3 py-2 text-right font-normal">成功率 / 错误率</th>
                    <th className="px-3 py-2 font-normal">错误分类</th>
                    <th className="px-3 py-2 text-right font-normal">平均 / 95% 延迟</th>
                    <th className="px-3 py-2 text-right font-normal">平均生成速度</th>
                    <th className="px-3 py-2 text-right font-normal">首字延迟 95%</th>
                    <th className="px-3 py-2 font-normal">最近探测</th>
                    <th className="px-3 py-2 font-normal">最近错误</th>
                    <th className="px-3 py-2 font-normal">最近调用</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((r) => {
                    const test = TEST_STATUS_LABEL[r.testStatus]
                    const gradeTone =
                      r.grade.tier === 'poor'
                        ? 'bg-destructive/10 text-danger-text'
                        : r.grade.tier === 'fair'
                          ? 'bg-warning/10 text-warning-text'
                          : r.grade.tier === 'insufficient'
                            ? 'bg-muted text-muted-foreground'
                            : 'bg-success/10 text-success-text'
                    return (
                      <tr
                        key={`${r.source}:${r.model}`}
                        className={cn(
                          'border-t border-line-container/70 hover:bg-muted/30',
                          r.degraded && 'bg-destructive/[0.04]',
                        )}
                      >
                        <td className="px-3 py-2">
                          <span
                            className={cn(
                              'inline-flex rounded px-1.5 py-0.5 text-size-badge',
                              r.source === 'relay'
                                ? 'bg-info/10 text-info-text'
                                : 'bg-muted text-muted-foreground',
                            )}
                          >
                            {r.source === 'relay' ? '中转计费' : '平台自用'}
                          </span>
                        </td>
                        <td className="max-w-[280px] px-3 py-2">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-mono text-size-caption" title={r.model}>
                              {r.model}
                            </span>
                            {r.degraded ? (
                              <WifiOff className="h-3.5 w-3.5 shrink-0 text-danger-text" />
                            ) : null}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-size-badge text-muted-foreground">
                            {r.displayName ? (
                              <span className="truncate">{r.displayName}</span>
                            ) : null}
                            {r.providerCode ? (
                              <span className="rounded bg-muted px-1 py-0.5">{r.providerCode}</span>
                            ) : null}
                            <span className={cn('rounded px-1 py-0.5', gradeTone)}>
                              {GRADE_LABEL[r.grade.tier]}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          <div>{r.calls} 次</div>
                          <div className="text-size-badge text-muted-foreground">
                            占比 {fmtPct(r.callShare)}
                          </div>
                        </td>
                        <td
                          className="px-3 py-2 text-right tabular-nums"
                          data-tooltip={`输入 ${r.promptTokens.toLocaleString('zh-CN')} Token · 输出 ${r.completionTokens.toLocaleString('zh-CN')} Token · 最近 5 分钟 ${r.fiveMinVolume.toLocaleString('zh-CN')} Token`}
                        >
                          <div>{fmtTokenCount(r.tokens)} Token</div>
                          <div className="text-size-badge text-muted-foreground">
                            近 5 分钟 TPS {fmtRate(r.tps5m)}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          <div className={cn(r.degraded && 'font-medium text-danger-text')}>
                            成功 {fmtPct(r.errorRate === null ? null : 1 - r.errorRate)}
                          </div>
                          <div className="text-size-badge text-muted-foreground">
                            错误 {fmtPct(r.errorRate)}（{r.errors} 次）
                          </div>
                        </td>
                        <td className="max-w-[190px] px-3 py-2 text-size-badge text-muted-foreground">
                          <span className="line-clamp-2" title={errorSummary(r.errorBreakdown)}>
                            {errorSummary(r.errorBreakdown)}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          <div>{fmtLatency(r.avgLatencyMs)}</div>
                          <div className="text-size-badge text-muted-foreground">
                            95% {fmtLatency(r.p95LatencyMs)}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {r.generationTps === null ? (
                            <span className="text-muted-foreground">—</span>
                          ) : (
                            <div>
                              {fmtRate(r.generationTps, 1)}{' '}
                              <span className="text-size-badge text-muted-foreground">
                                Token/秒
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {fmtLatency(r.ttftP95Ms)}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={cn(
                              'inline-flex rounded px-1.5 py-0.5 text-size-badge',
                              test.cls,
                            )}
                          >
                            {test.label}
                          </span>
                          <div className="mt-0.5 text-size-badge text-muted-foreground">
                            {r.lastTestedAt ? fmtTime(r.lastTestedAt) : '无记录'}
                          </div>
                        </td>
                        <td className="max-w-[300px] px-3 py-2 text-size-badge">
                          {r.lastError ? (
                            <span
                              className="line-clamp-2 text-muted-foreground"
                              title={`${r.lastHttpStatus ? `HTTP ${r.lastHttpStatus} · ` : ''}${r.lastError}`}
                            >
                              {r.lastHttpStatus ? `HTTP ${r.lastHttpStatus} · ` : ''}
                              {r.lastError}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-size-badge tabular-nums text-muted-foreground">
                          {fmtTime(r.lastCallAt)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

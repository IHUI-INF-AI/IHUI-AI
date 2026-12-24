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
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  ChevronDown,
  Coins,
  Download,
  Image as ImageIcon,
  Loader2,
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

import { fetchApi } from '@/lib/api'
import { unwrapApiResult } from '@/lib/api-result'
import { Button, SelectableChip } from '@ihui/ui-react'
import { formatPrice, toFriendlyOr } from '@ihui/shared/utils'
import { cn } from '@/lib/utils'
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
const fmtComparePct = (v: number | null) => {
  if (v === null || !Number.isFinite(v)) return '上期无可比基数'
  const pct = v * 100
  const abs = Math.abs(pct)
  const digits = abs >= 99.9 && abs < 100 ? 2 : 1
  return `较上期 ${pct >= 0 ? '+' : ''}${pct.toFixed(digits)}%`
}
const fmtCompareYuan = (cents: number) =>
  `较上期 ${cents >= 0 ? '+' : '-'}${fmtYuan(Math.abs(cents))}`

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
  costCents: number
  llmCalls: number
  llmCostCents: number
  gatewayCalls: number
  gatewayCostCents: number
  mediaCalls: number
  mediaCostCents: number
  consumerCalls: number
  consumerCostCents: number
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
  }
  /** 内部自用/开发算力单独成账（管理员、开发测试账号），与对外经营口径隔离 */
  internalCompute: LiveInternalComputeSummary
  comparison: LiveProfitComparison
  multiplierAnalysis: LiveMultiplierAnalysis
  connectivity: LiveConnectivityReport
  insights: LiveMonitorInsight[]
  rows: LiveProfitModelRow[]
  rowsTotal: number
  realtimeTrend: LiveProfitMinutePoint[]
  trend: LiveProfitTrendPoint[]
}

const WINDOWS: Array<{ key: LiveWindow; label: string }> = [
  { key: '1h', label: '近1小时' },
  { key: 'today', label: '今日' },
  { key: '24h', label: '24小时' },
  { key: '7d', label: '7天' },
  { key: '30d', label: '30天' },
]

const WINDOW_LABEL: Record<LiveWindow, string> = {
  '1h': '近 1 小时',
  today: '今日',
  '24h': '近 24 小时',
  '7d': '近 7 天',
  '30d': '近 30 天',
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

const SOURCE_LABEL: Record<LiveProfitModelRow['source'], string> = {
  relay: '中转计费',
  gateway: '平台网关',
  media: '媒体生成',
}

function isLossRow(r: LiveProfitModelRow): boolean {
  return r.source !== 'gateway' && r.profitCents !== null && r.profitCents < 0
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
          'quant-live-accent-pulse pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent opacity-60 transition-opacity duration-500 group-hover:opacity-100',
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
        className={cn('mt-1 truncate text-xl font-semibold leading-tight tabular-nums', toneCls)}
      >
        {props.value}
      </div>
      <div
        className="mt-1 text-size-badge leading-4 text-muted-foreground [overflow-wrap:anywhere]"
        title={props.hint}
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
          'quant-live-accent-pulse pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent opacity-50 transition-opacity duration-500 group-hover:opacity-100',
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
          title={props.hint}
        >
          {props.hint}
        </span>
      </div>
    </div>
  )
}

function fmtAxisYuan(cents: number): string {
  const yuan = cents / 100
  const abs = Math.abs(yuan)
  if (abs >= 10000) return `¥${(yuan / 10000).toFixed(1)}万`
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
    { label: '实收', swatch: 'bg-info-text' },
    { label: '已留痕成本', swatch: 'bg-warning-text' },
    { label: '对外毛利', swatch: profitCents >= 0 ? 'bg-success-text' : 'bg-danger-text' },
    { label: '平台网关成本', dashed: true },
  ]
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-size-badge text-muted-foreground">
        {legend.map((l) => (
          <span key={l.label} className="inline-flex items-center gap-1.5">
            <span
              className={cn(
                l.dashed
                  ? 'w-4 border-t border-dashed border-muted-foreground'
                  : cn('h-0.5 w-4 rounded-full', l.swatch),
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
        aria-label="模型实收、成本、毛利与平台网关成本趋势"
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
              fontSize={10}
              className="fill-current text-muted-foreground tabular-nums"
            >
              {fmtAxisYuan(v)}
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
          <circle
            key={`${p.bucket}-dot-${i}`}
            cx={xOf(i)}
            cy={yOf(p.profitCents)}
            r={2.4}
            className={cn('fill-current', profitTone)}
          >
            <title>
              {`${p.bucket} · 实收 ${fmtYuan(p.revenueCents)} · 成本 ${fmtYuan(p.costCents)} · 毛利 ${fmtYuan(p.profitCents)}`}
            </title>
          </circle>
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
        <g className="fill-current text-muted-foreground" fontSize={10}>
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
      label: '外部业务调用',
      value: total,
      sub: `成功 ${conn.successCalls} · 失败 ${conn.errors}${conn.errorRate === null ? '' : ` · 错误率 ${fmtPct(conn.errorRate)}`}`,
      tone: 'info',
      width: 100,
    },
    {
      key: 'booked',
      label: '进入经营账本',
      value: s.calls,
      sub: `中转成功 ${relayCalls}${s.gatewayCalls > 0 ? ` · 平台网关 ${s.gatewayCalls}` : ''}${s.mediaCalls > 0 ? ` · 媒体 ${s.mediaCalls}` : ''}`,
      tone: 'info',
      width: total > 0 ? Math.max(3, (s.calls / total) * 100) : 0,
    },
    {
      key: 'revenue',
      label: '产生实收',
      value: s.revenueCalls,
      sub: `占经营账本 ${relayCalls > 0 ? fmtPct(s.revenueCalls / relayCalls) : '—'} · 实收 ${fmtYuan(s.revenueCents)}`,
      tone: 'success',
      width: s.calls > 0 ? Math.max(2, (s.revenueCalls / s.calls) * 100) : 0,
    },
    {
      key: 'costed',
      label: '有成本留痕',
      value: s.costedCalls,
      sub: `全量留痕率 ${fmtPct(costCoverage)} · ${costedUnknown} 次待补`,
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
      aria-label="经营转化漏斗"
      className="group relative overflow-hidden rounded-lg border border-line-container bg-shell-panel px-3 py-2 transition-colors duration-300 hover:border-info/30"
    >
      <MonitorBeam delay="-2.3s" />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <MonitorTechIcon tone="info" size="xs">
          <TrendingUp />
        </MonitorTechIcon>
        <h2 className="text-size-caption font-medium text-foreground">经营转化漏斗</h2>
        <span className="text-size-badge text-muted-foreground">
          从 {total} 次外部业务调用解释到实收与成本留痕；内部自用 {profit.internalCompute.calls}{' '}
          次（{fmtYuan(profit.internalCompute.costCents)}
          ）单独成账，不混入漏斗；实收与成本留痕是并行口径，不互相包含
        </span>
        {s.refundedCalls > 0 ? (
          <span className="ml-auto inline-flex items-center rounded-full border border-warning/30 bg-warning/10 px-1.5 py-px text-size-badge text-warning-text">
            已剔除已退款 {s.refundedCalls} 笔 · 原实收 {fmtYuan(s.refundedRevenueCents)}
          </span>
        ) : (
          <span className="ml-auto text-size-badge text-muted-foreground">
            退款口径：已退款异步任务不计入实收、成本与毛利
          </span>
        )}
      </div>
      <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map((step, idx) => (
          <div
            key={step.key}
            className="relative min-w-0 overflow-hidden rounded-md border border-line-container/70 bg-muted/15 px-2.5 py-1.5"
          >
            <div className="flex items-baseline gap-1.5">
              <span className="text-size-badge text-muted-foreground">
                {idx + 1}. {step.label}
              </span>
              <span
                className={cn('ml-auto text-label font-semibold tabular-nums', textTone[step.tone])}
              >
                {step.value}
              </span>
              <span className="text-size-badge text-muted-foreground">次</span>
            </div>
            <div className="mt-0.5 truncate text-size-badge text-muted-foreground" title={step.sub}>
              {step.sub}
            </div>
            <span className="mt-1 block h-1 overflow-hidden rounded-full bg-muted/60">
              <span
                className={cn('quant-live-bar block h-full rounded-full', barTone[step.tone])}
                style={{
                  width: `${Math.min(100, step.width)}%`,
                  animationDuration: `${2.4 + idx * 0.4}s`,
                }}
              />
            </span>
            {idx < steps.length - 1 ? (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-[7px] top-1/2 z-10 hidden h-3 w-3 -translate-y-1/2 rotate-45 border-r border-t border-line-container bg-shell-panel xl:block"
              />
            ) : null}
          </div>
        ))}
      </div>
    </section>
  )
}

type CostSortKey =
  'default' | 'revenue' | 'cost' | 'profit' | 'calls' | 'margin' | 'coverage' | 'name'
const PIN_STORAGE_KEY = 'ihui-model-pnl-pinned-v1'

export function ModelPnlView({ headerExtra }: { headerExtra?: React.ReactNode }) {
  const [win, setWin] = React.useState<LiveWindow>('today')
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
  const changeWindow = React.useCallback((next: LiveWindow) => {
    setWin(next)
    setSelectedModel(null)
    writeWindowToLocation(next)
  }, [])
  React.useEffect(() => {
    const prev = document.title
    document.title = '模型成本利润实时监控 — IHUI AI'
    return () => {
      document.title = prev
    }
  }, [])
  const query = useQuery({
    queryKey: ['admin-model-pnl', win],
    queryFn: async ({ signal }) => {
      const r = await fetchApi<LiveProfitReport>(`/api/admin/ai-pricing/live?window=${win}`, {
        signal,
      })
      return unwrapApiResult(r)
    },
    refetchInterval: paused ? false : 5_000,
    refetchIntervalInBackground: false,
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
    if (!matchesModelQuery(rowQuery, [r.model, SOURCE_LABEL[r.source]])) return false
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
      '来源',
      '模型',
      '调用次数',
      '成本留痕次数',
      '缺成本次数',
      '实收(元)',
      '已留痕成本(元)',
      '毛利(元)',
      '毛利率',
      '全量成本留痕率',
      '有收入成本覆盖率',
      '是否置顶',
    ]
    const lines = sortedCostRows.map((r) => {
      const unknown = isCostUnknownRow(r) ? rowCostGap(r) : 0
      const margin = r.source === 'gateway' || r.margin === null ? '' : fmtPct(r.margin)
      return [
        SOURCE_LABEL[r.source],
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
        pinned.includes(`${r.source}:${r.model}`) ? '是' : '否',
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
    const windowTag = WINDOW_LABEL[win].replace(/\s+/g, '')
    anchor.download = `模型成本利润_${windowTag}_${localDateStamp()}.csv`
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

  return (
    <div className="flex min-h-full shrink-0 flex-col">
      <header className="group/header relative sticky top-0 z-20 flex shrink-0 flex-wrap items-center gap-2 overflow-hidden border-b border-line-container bg-shell-panel px-3 py-1.5 shadow-[0_8px_20px_-18px_rgba(0,0,0,0.55)]">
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
              模型成本利润实时监控
            </h1>
            <p className="hidden truncate text-size-badge text-muted-foreground min-[480px]:block">
              基于生产调用记录实时汇总 · 全量成本留痕 / 实收 / 毛利 · 5 秒刷新可暂停
            </p>
          </div>
        </div>

        <div className="relative ml-auto flex flex-wrap items-center gap-1">
          {WINDOWS.map((w) => (
            <SelectableChip
              key={w.key}
              size="sm"
              className="text-size-caption"
              selected={win === w.key}
              onClick={() => changeWindow(w.key)}
            >
              {w.label}
            </SelectableChip>
          ))}
          <span
            className={cn(
              'ml-0.5 inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-size-badge tabular-nums',
              paused
                ? 'border-warning/30 bg-warning/10 text-warning-text'
                : isStale
                  ? 'border-warning/30 bg-warning/10 text-warning-text'
                  : 'border-line-container/70 bg-muted/30 text-muted-foreground',
            )}
            data-tooltip={
              data
                ? `统计区间：${fmtDateTime(data.since)} 至 ${fmtDateTime(data.until)}（北京时间）`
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
            {paused ? <span>已暂停</span> : isStale ? <span>数据滞后 {staleSeconds}s</span> : null}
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
            {paused ? '继续' : '暂停'}
          </Button>
          <Button
            variant="bare"
            size="sm"
            type="button"
            onClick={() => void query.refetch()}
            className="gap-1 px-1.5 text-size-caption text-muted-foreground"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', query.isFetching && 'animate-spin')} />
            刷新
          </Button>
          {headerExtra}
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1600px] space-y-2.5 p-3">
        {isStale ? (
          <div className="flex flex-wrap items-center gap-2 rounded-md border border-warning/30 bg-warning/10 px-3 py-1.5 text-size-caption text-warning-text">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              已超过 {staleSeconds} 秒未拿到新数据，当前展示的是 {fmtClock(data?.generatedAt)}{' '}
              的最近一次结果，请勿当作实时值。
            </span>
            <Button
              variant="bare"
              type="button"
              onClick={() => void query.refetch()}
              className="ml-auto h-auto rounded-md border border-warning/40 px-2 py-0.5 text-size-badge text-warning-text hover:bg-warning/20"
            >
              立即重试
            </Button>
          </div>
        ) : null}
        {query.isError ? (
          <div className="flex items-center gap-2 rounded-md bg-destructive/[0.08] px-3 py-1.5 text-size-caption text-danger-text">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>实时利润数据加载失败：{toFriendlyOr(query.error, '请稍后重试')}</span>
            <Button
              variant="bare"
              type="button"
              onClick={() => void query.refetch()}
              className="ml-auto h-auto rounded-md bg-destructive/10 px-2 py-0.5 text-size-badge text-danger-text"
            >
              重试
            </Button>
          </div>
        ) : null}

        {query.isLoading && !data ? (
          <div className="flex items-center gap-2 rounded-lg border border-line-container bg-shell-panel p-4 text-label text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> 正在计算实时成本与利润…
          </div>
        ) : data && s ? (
          <>
            <div className="overflow-hidden rounded-lg border border-line-container bg-line-container/70">
              <div className="grid gap-px [grid-template-columns:repeat(auto-fit,minmax(160px,1fr))]">
                <KpiCard
                  label="对外实收"
                  value={fmtYuan(s.revenueCents)}
                  hint={`${s.revenueCalls} 次计费调用 / 共 ${s.calls} 次成功调用${s.refundedCalls > 0 ? ` · 已剔除退款 ${s.refundedCalls} 笔` : ''}${cmp ? ` · ${fmtComparePct(cmp.revenueDeltaPct)}` : ''}`}
                  icon={<Wallet className="h-3.5 w-3.5" />}
                  tone="default"
                />
                <KpiCard
                  label="已留痕成本"
                  value={fmtYuan(s.costCents)}
                  hint={`有收入 ${s.revenueCostedCalls}/${s.revenueCalls} 次已留痕${cmp ? ` · ${fmtCompareYuan(cmp.costDeltaCents)}` : ''}`}
                  icon={<Coins className="h-3.5 w-3.5" />}
                  tone="warn"
                />
                <KpiCard
                  label="对外毛利"
                  value={fmtYuan(s.profitCents)}
                  hint={`毛利率 ${fmtPct(s.margin)} · 计费样本 ${s.revenueCalls} 次${cmp ? ` · ${fmtCompareYuan(cmp.profitDeltaCents)}` : ''} · 负毛利 ${s.negativeModels} 个`}
                  icon={<TrendingUp className="h-3.5 w-3.5" />}
                  tone={negative ? 'bad' : 'ok'}
                />
                <KpiCard
                  label="全量成本留痕率"
                  value={s.calls <= 0 ? '—' : fmtPct(s.costCoverage)}
                  hint={
                    s.calls <= 0
                      ? `窗口内暂无成功调用 · 有收入覆盖 ${s.revenueCents <= 0 ? '—' : fmtPct(s.revenueCostCoverage)}`
                      : `${s.costedCalls}/${s.calls} 次成功调用有成本 · 有收入覆盖 ${s.revenueCents <= 0 ? '—' : fmtPct(s.revenueCostCoverage)}`
                  }
                  icon={<ShieldCheck className="h-3.5 w-3.5" />}
                  tone={fullCoverageTone}
                />
              </div>
              <div className="mt-px grid gap-px [grid-template-columns:repeat(auto-fit,minmax(210px,1fr))]">
                <SecondaryMetric
                  label="平台网关上游成本"
                  value={fmtYuan(s.gatewayCostCents)}
                  hint={`${s.gatewayCalls} 次外部调用 · 已留痕 ${s.gatewayCostedCalls} 次${s.gatewayUnknownCostCalls > 0 ? ` · ${s.gatewayUnknownCostCalls} 次待补` : ''}`}
                  icon={<Server className="h-3.5 w-3.5" />}
                  tone={s.gatewayUnknownCostCalls > 0 ? 'warn' : 'default'}
                />
                <SecondaryMetric
                  label="媒体生成毛利"
                  value={fmtYuan(s.mediaProfitCents)}
                  hint={`实收 ${fmtYuan(s.mediaRevenueCents)} / 成本 ${fmtYuan(s.mediaCostCents)} · ${s.mediaCalls} 次`}
                  icon={<ImageIcon className="h-3.5 w-3.5" />}
                  tone={s.mediaProfitCents > 0 ? 'ok' : s.mediaProfitCents < 0 ? 'bad' : 'default'}
                />
                <SecondaryMetric
                  label="消费端 AI 积分毛利"
                  value={fmtYuan(s.consumerProfitCents)}
                  hint={`消耗 ${fmtYuan(s.consumerRevenueCents)} / 成本 ${fmtYuan(s.consumerCostCents)} · ${s.consumerCalls} 次${s.consumerUnknownCostCalls > 0 ? ` · ${s.consumerUnknownCostCalls} 笔成本未知` : ''}`}
                  icon={<MessageSquare className="h-3.5 w-3.5" />}
                  tone={
                    s.consumerProfitCents > 0 ? 'ok' : s.consumerProfitCents < 0 ? 'bad' : 'default'
                  }
                />
                <SecondaryMetric
                  label="内部自用算力成本"
                  value={fmtYuan(data.internalCompute.costCents)}
                  hint={`大模型 ${fmtYuan(data.internalCompute.llmCostCents)} · 网关 ${fmtYuan(data.internalCompute.gatewayCostCents)} · 媒体 ${fmtYuan(data.internalCompute.mediaCostCents)} · 消费端 ${fmtYuan(data.internalCompute.consumerCostCents)} · 共 ${data.internalCompute.calls} 次调用${data.internalCompute.unknownCostCalls > 0 ? ` · ${data.internalCompute.unknownCostCalls} 次未留痕` : ''}`}
                  icon={<Activity className="h-3.5 w-3.5" />}
                  tone={data.internalCompute.costCents > 0 ? 'warn' : 'default'}
                />
              </div>
            </div>

            <BusinessFunnel profit={data} connectivity={data.connectivity} />

            {s.calls > 0 && s.costCoverage < 0.9 ? (
              <div
                className={cn(
                  'flex flex-wrap items-center gap-2 rounded-md border px-3 py-1.5 text-size-caption',
                  s.costCoverage < 0.5
                    ? 'border-destructive/30 bg-destructive/[0.07] text-danger-text'
                    : 'border-warning/30 bg-warning/10 text-warning-text',
                )}
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  全量成本留痕率 {fmtPct(s.costCoverage)}：{s.calls} 次成功调用中{' '}
                  {s.unknownCostCalls} 次没有成本留痕；当前 {fmtPct(s.margin)}{' '}
                  毛利率只覆盖有收入且有成本留痕的调用，不代表全部成功调用盈利。
                </span>
                <Link
                  href="/admin/relay/models"
                  className="ml-auto inline-flex items-center gap-1 rounded-md border border-current/30 px-2 py-0.5 text-size-badge hover:bg-current/10"
                >
                  去核对成本价 <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
            ) : null}

            {s.revenueCents > 0 && s.revenueCostCoverage < 1 ? (
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-warning/30 bg-warning/10 px-3 py-1.5 text-size-caption text-warning-text">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  有收入调用成本覆盖率 {fmtPct(s.revenueCostCoverage)}（{s.revenueCostedCalls}/
                  {s.revenueCalls} 次）：有 {fmtYuan(s.gapRevenueCents)}{' '}
                  实收对应的调用缺成本价，未计入毛利（不会把未知成本当零成本虚增利润）。
                </span>
                <Link
                  href="/admin/relay/models"
                  className="ml-auto inline-flex items-center gap-1 rounded-md border border-warning/40 px-2 py-0.5 text-size-badge hover:bg-warning/20"
                >
                  去补成本价 <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
            ) : null}

            <InsightsPanel insights={data.insights} onSelect={handleInsightSelect} />

            <div className="overflow-hidden rounded-lg border border-line-container bg-shell-panel">
              <button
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
                <span className="text-label font-medium text-foreground">
                  实收 / 成本 / 毛利趋势
                </span>
                <span className="hidden text-size-badge text-muted-foreground sm:inline">
                  {trendMode === 'realtime'
                    ? '近 30 分钟逐分钟'
                    : data.window === '1h'
                      ? '近 1 小时逐分钟'
                      : data.window === '7d' || data.window === '30d'
                        ? '按天'
                        : '按小时'}{' '}
                  · 实时计算
                </span>
                <span className="ml-auto flex shrink-0 items-center gap-2 text-size-badge tabular-nums text-muted-foreground">
                  <PnlTrendSparkline trend={activeTrend} profitCents={s.profitCents} />
                  区间毛利 {fmtYuan(s.profitCents)}
                </span>
              </button>
              {trendOpen ? (
                <div className="border-t border-line-container px-3 pb-2 pt-2">
                  <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-size-badge">
                    <button
                      type="button"
                      onClick={() => setTrendMode('window')}
                      className={cn(
                        'rounded-md border px-1.5 py-0.5 transition-colors',
                        trendMode === 'window'
                          ? 'border-info/40 bg-info/10 text-info-text'
                          : 'border-line-container text-muted-foreground hover:bg-muted',
                      )}
                    >
                      窗口趋势
                    </button>
                    <button
                      type="button"
                      onClick={() => setTrendMode('realtime')}
                      className={cn(
                        'rounded-md border px-1.5 py-0.5 transition-colors',
                        trendMode === 'realtime'
                          ? 'border-info/40 bg-info/10 text-info-text'
                          : 'border-line-container text-muted-foreground hover:bg-muted',
                      )}
                    >
                      近 30 分钟实时
                    </button>
                    <span className="text-muted-foreground">
                      {trendMode === 'realtime'
                        ? `逐分钟实收 / 成本 / 毛利 · 近 30 分钟 ${realtimeCalls30m} 次成功调用`
                        : '按窗口桶聚合 · 鼠标悬停查看各曲线数值'}
                    </span>
                  </div>
                  {trendMode === 'realtime' && realtimeCalls30m === 0 ? (
                    <div className="mb-1.5 rounded-md border border-line-container bg-muted/20 px-2.5 py-1.5 text-size-badge text-muted-foreground">
                      近 30
                      分钟暂无成功计费调用，曲线保持基线待命；切到“窗口趋势”查看所选区间的经营走势。
                    </div>
                  ) : null}
                  <PnlTrendChart trend={activeTrend} profitCents={s.profitCents} />
                </div>
              ) : null}
            </div>

            <div ref={multRef}>
              <MultiplierAnalysisPanel analysis={data.multiplierAnalysis} />
            </div>

            <div ref={connRef}>
              <ConnectivityAnalysisPanel
                connectivity={data.connectivity}
                onSelectModel={(model) => setSelectedModel({ model })}
              />
            </div>

            <div
              ref={costRef}
              className="group relative scroll-mt-16 overflow-hidden rounded-lg border border-line-container bg-shell-panel transition-colors duration-300 hover:border-info/30"
            >
              <MonitorBeam delay="-5.6s" />
              <div className="flex flex-wrap items-center gap-2 border-b border-line-container px-3 py-1.5">
                <MonitorTechIcon tone="info" size="sm">
                  <Coins />
                </MonitorTechIcon>
                <h2 className="text-label font-medium text-foreground">模型成本与利润明细</h2>
                <span className="text-size-badge text-muted-foreground">
                  对外调用与平台网关成本分账 · 共 {data.rowsTotal ?? data.rows.length} 个模型
                  {data.rows.length < (data.rowsTotal ?? data.rows.length)
                    ? ` · 当前仅返回前 ${data.rows.length} 个，聚合仍按全量计算`
                    : ''}
                </span>
                <div className="ml-auto flex flex-wrap items-center gap-1">
                  <select
                    aria-label="模型明细排序"
                    value={sortKey}
                    onChange={(e) => setSortKey(e.target.value as CostSortKey)}
                    className="h-6 rounded-md border border-line-container bg-shell-panel px-1.5 text-size-badge text-muted-foreground outline-none hover:text-foreground"
                  >
                    <option value="default">默认排序（异常/实收优先）</option>
                    <option value="revenue">按实收排序</option>
                    <option value="cost">按成本排序</option>
                    <option value="profit">按毛利排序</option>
                    <option value="calls">按调用次数排序</option>
                    <option value="margin">按毛利率排序</option>
                    <option value="coverage">按成本留痕率排序</option>
                    <option value="name">按模型名排序</option>
                  </select>
                  <button
                    type="button"
                    disabled={sortKey === 'default'}
                    onClick={() => setSortDir((v) => (v === 'desc' ? 'asc' : 'desc'))}
                    className="h-6 rounded-md border border-line-container px-1.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                    title={sortKey === 'default' ? '选择排序字段后可切换升降序' : '切换升序 / 降序'}
                  >
                    {sortDir === 'desc' ? '降序' : '升序'}
                  </button>
                  <button
                    type="button"
                    onClick={exportCsv}
                    className="inline-flex h-6 items-center gap-1 rounded-md border border-line-container px-1.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    title="导出当前筛选与排序后的全部模型明细（UTF-8 CSV）"
                  >
                    <Download className="h-3 w-3" /> 导出当前筛选
                  </button>
                </div>
              </div>
              {data.rows.length === 0 ? (
                <div className="px-3 py-8 text-center text-label text-muted-foreground">
                  当前窗口暂无成功调用
                </div>
              ) : (
                <>
                  <TableFilterBar
                    query={rowQuery}
                    onQueryChange={setRowQuery}
                    placeholder="搜索模型或来源…"
                    shown={visibleCostRows.length}
                    total={data.rows.length}
                  >
                    <TableFilterChip
                      active={rowScope === 'all'}
                      label="全部"
                      count={data.rows.length}
                      onClick={() => setRowScope('all')}
                    />
                    <TableFilterChip
                      active={rowScope === 'attention'}
                      label="需关注"
                      count={costAttentionCount}
                      onClick={() => setRowScope('attention')}
                    />
                    <TableFilterChip
                      active={rowScope === 'relay'}
                      label="中转计费"
                      count={costSourceCounts.relay}
                      onClick={() => setRowScope('relay')}
                    />
                    <TableFilterChip
                      active={rowScope === 'gateway'}
                      label="平台网关"
                      count={costSourceCounts.gateway}
                      onClick={() => setRowScope('gateway')}
                    />
                    {costSourceCounts.media > 0 ? (
                      <TableFilterChip
                        active={rowScope === 'media'}
                        label="媒体生成"
                        count={costSourceCounts.media}
                        onClick={() => setRowScope('media')}
                      />
                    ) : null}
                  </TableFilterBar>
                  {visibleCostRows.length === 0 ? (
                    <div className="px-3 py-8 text-center text-label text-muted-foreground">
                      没有符合当前筛选条件的模型
                    </div>
                  ) : (
                    <>
                      <div className="max-h-[420px] overflow-auto">
                        <table className="w-full min-w-[720px] text-left text-label">
                          <thead className="sticky top-0 z-10 bg-muted text-size-badge text-muted-foreground">
                            <tr>
                              <th className="px-2 py-1.5 font-normal">来源</th>
                              <th className="px-2 py-1.5 font-normal">模型</th>
                              <th className="px-2 py-1.5 text-right font-normal">调用</th>
                              <th className="px-2 py-1.5 text-right font-normal">实收</th>
                              <th className="px-2 py-1.5 text-right font-normal">成本</th>
                              <th className="px-2 py-1.5 text-right font-normal">毛利</th>
                              <th className="px-2 py-1.5 text-right font-normal">毛利率</th>
                              <th className="px-2 py-1.5 text-right font-normal">成本留痕率</th>
                            </tr>
                          </thead>
                          <tbody>
                            {displayedCostRows.map((r) => {
                              const isGateway = r.source === 'gateway'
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
                                    'border-t border-line-container/70 hover:bg-muted/30',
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
                                      {SOURCE_LABEL[r.source]}
                                    </span>
                                  </td>
                                  <td className="max-w-[320px] px-2 py-1.5 font-mono text-size-caption">
                                    <div className="flex min-w-0 items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => togglePin(rowKey)}
                                        aria-label={
                                          isPinned ? `取消置顶 ${r.model}` : `置顶 ${r.model}`
                                        }
                                        aria-pressed={isPinned}
                                        title={isPinned ? '取消置顶' : '置顶该模型（保存在本机）'}
                                        className={cn(
                                          'shrink-0 rounded p-0.5 transition-colors hover:bg-muted',
                                          isPinned
                                            ? 'text-warning-text'
                                            : 'text-muted-foreground/50 hover:text-foreground',
                                        )}
                                      >
                                        <Pin
                                          className={cn('h-3 w-3', isPinned && 'fill-current')}
                                        />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setSelectedModel({ model: r.model, source: r.source })
                                        }
                                        className="min-w-0 truncate text-left font-mono text-size-caption text-foreground underline-offset-2 transition-colors hover:text-info-text hover:underline"
                                        title={`${r.model} · 点击查看成本、倍率与连通性经营详情`}
                                      >
                                        {r.model}
                                      </button>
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
                                    title={
                                      costGap > 0
                                        ? isGateway
                                          ? `${costGap} 次调用缺上游成本留痕，未计入平台成本合计；下方金额为已留痕部分`
                                          : `${costGap} 次调用缺成本留痕；当前金额为已留痕部分，缺成本部分未计毛利`
                                        : undefined
                                    }
                                  >
                                    {costGap >= r.calls && r.calls > 0
                                      ? '待补'
                                      : fmtYuan(r.costCents)}
                                    {costGap > 0 && costGap < r.calls ? (
                                      <span className="ml-0.5 text-size-badge">+{costGap}待补</span>
                                    ) : null}
                                  </td>
                                  <td
                                    className={cn(
                                      'px-2 py-1.5 text-right font-medium tabular-nums',
                                      isLoss && 'text-danger-text',
                                      isGateway && 'font-normal text-muted-foreground',
                                      costUnknown && 'font-normal text-warning-text',
                                    )}
                                  >
                                    {isGateway
                                      ? '成本中心'
                                      : revenueGap && r.costedRevenueCents <= 0
                                        ? '未计'
                                        : `${fmtYuan(r.profitCents ?? 0)}${partialOnly || revenueGap ? '*' : ''}`}
                                  </td>
                                  <td
                                    className={cn(
                                      'px-2 py-1.5 text-right tabular-nums',
                                      isLoss && 'text-danger-text',
                                      costUnknown && 'text-muted-foreground',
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
                                    title={`全量成本留痕率 ${fmtPct(r.costCoverage)} · 有收入调用成本覆盖率 ${fmtPct(r.revenueCostCoverage)}`}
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
                        </table>
                      </div>
                      {costUnknownFootnote ? (
                        <div className="border-t border-line-container/70 px-3 py-1.5 text-size-badge leading-relaxed text-muted-foreground">
                          *
                          部分调用缺成本留痕时，毛利与毛利率仅按已留痕部分计算；成本列标出待补次数，全量口径见“成本留痕率”。点击模型名可查看经营详情。
                        </div>
                      ) : (
                        <div className="border-t border-line-container/70 px-3 py-1.5 text-size-badge text-muted-foreground">
                          点击任意模型名查看成本、倍率与连通性经营详情；置顶模型会排在最前并保存在本机。
                        </div>
                      )}
                      {sortedCostRows.length > 6 ? (
                        <div className="flex justify-center border-t border-line-container/70 py-1.5">
                          <button
                            type="button"
                            onClick={() => setCostRowsExpanded((v) => !v)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            {costRowsExpanded ? '收起明细' : `展开全部 ${sortedCostRows.length} 条`}
                            <ChevronDown
                              className={cn(
                                'h-3 w-3 transition-transform',
                                costRowsExpanded && 'rotate-180',
                              )}
                            />
                          </button>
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
                指标口径说明
              </summary>
              <div className="mt-2 space-y-1.5 border-t border-line-container/70 pt-2 text-size-badge leading-relaxed text-muted-foreground">
                <p>
                  成本利润：中转计费统计模型中转成功调用，实收为对客扣费，成本为上游采购成本；
                  平台网关统计平台网关上游成本，单列为成本中心，不参与毛利；
                  媒体生成统计图像、视频等媒体生成记录，实收按实际扣除的智汇值计、成本按落账采购成本计；
                  消费端 AI 单列展示用户 AI 消耗的智汇值与对应成本，重复成本自动去重，
                  不混入对外毛利合计。管理员、开发与测试账号产生的内部算力成本单独成账（大模型、平台网关、媒体与消费端
                  AI
                  分项可核），不混入对外收入、成本、毛利与经营转化漏斗。成本未知的调用只计收入、不计毛利；同时展示“全量成本留痕率”
                  （有成本留痕的成功调用 ÷
                  全部成功调用）与“有收入成本覆盖率”，零收入自用调用不拉低后者。
                  已退款异步任务（refunded）不计入实收、已留痕成本与毛利，并在经营转化漏斗里单独列示原金额。
                  时间窗口支持近 1 小时、今日、近 24 小时、近 7 天、近 30 天；近 1
                  小时趋势按分钟聚合，24 小时按小时，7/30 天按天。
                </p>
                <p>
                  模型倍率：按「配置倍率 × 分时倍率」计算当前有效倍率；挂牌毛利率按「1 −
                  成本单价合计 ÷（挂牌单价合计 ×
                  当前有效倍率）」估算；积分活动只影响消费端积分倍率，不改变中转接口倍率。
                </p>
                <p>
                  连通性：只统计外部真实业务调用（已排除管理员、开发测试账号及内部自用调用，内部算力单独成账）；错误率超过
                  20% 且样本不少于 3 次的模型标为异常；实时吞吐以最近 1 分钟为主指标、近 5
                  分钟为参考；生成速度按成功调用的输出 Token ÷（总耗时 −
                  首字耗时）估算；探测状态来自模型配置最近一次连通性测试，超过 24 小时标记过期。
                  错误分类、延迟分位、质量评级沿用模型遥测同一套口径；页面顶部显示“窗口评级”，请结合“近
                  1 小时实时样本 / 最近调用 /
                  当前静默”判断此刻状态。连通性明细不再截断，展示窗口内全部活跃模型。
                </p>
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
        windowLabel={WINDOW_LABEL[win]}
        onClose={() => setSelectedModel(null)}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

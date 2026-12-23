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
  Image as ImageIcon,
  Loader2,
  MessageSquare,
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

type LiveWindow = 'today' | '24h' | '7d'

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
  }
  comparison: LiveProfitComparison
  multiplierAnalysis: LiveMultiplierAnalysis
  connectivity: LiveConnectivityReport
  insights: LiveMonitorInsight[]
  rows: LiveProfitModelRow[]
  trend: LiveProfitTrendPoint[]
}

const WINDOWS: Array<{ key: LiveWindow; label: string }> = [
  { key: 'today', label: '今日' },
  { key: '24h', label: '近 24 小时' },
  { key: '7d', label: '近 7 天' },
]

function isLiveWindow(value: string | null): value is LiveWindow {
  return value === 'today' || value === '24h' || value === '7d'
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
  gateway: '平台自用',
  media: '媒体生成',
}

function isLossRow(r: LiveProfitModelRow): boolean {
  return r.source !== 'gateway' && r.profitCents !== null && r.profitCents < 0
}

function isCostUnknownRow(r: LiveProfitModelRow): boolean {
  return (
    (r.calls > 0 && r.costedCalls <= 0) ||
    (r.source !== 'gateway' && r.revenueCents > 0 && r.costedRevenueCents <= 0)
  )
}

function needsCostAttention(r: LiveProfitModelRow): boolean {
  return isLossRow(r) || isCostUnknownRow(r)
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
        {lastPoint ? (
          <g aria-hidden="true" className="text-info-text">
            <circle
              cx={xOf(lastIdx)}
              cy={padTop + 4}
              r={1.8}
              className="quant-live-blip fill-current"
            />
            <text
              x={xOf(lastIdx) - 6}
              y={padTop + 7}
              textAnchor="end"
              fontSize={9}
              fontWeight={600}
              className="fill-current"
            >
              最新
            </text>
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
export function ModelPnlView({ headerExtra }: { headerExtra?: React.ReactNode }) {
  const [win, setWin] = React.useState<LiveWindow>('today')
  const [rowQuery, setRowQuery] = React.useState('')
  const [rowScope, setRowScope] = React.useState<
    'all' | 'attention' | 'relay' | 'gateway' | 'media'
  >('all')
  const [trendOpen, setTrendOpen] = React.useState(false)
  const [costRowsExpanded, setCostRowsExpanded] = React.useState(false)
  React.useEffect(() => {
    const fromUrl = readWindowFromLocation()
    if (fromUrl) setWin(fromUrl)
  }, [])
  const changeWindow = React.useCallback((next: LiveWindow) => {
    setWin(next)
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
    queryFn: async () => {
      const r = await fetchApi<LiveProfitReport>(
        `/api/admin/ai-pricing/live?window=${win}&limit=100`,
      )
      return unwrapApiResult(r)
    },
    refetchInterval: 5_000,
    staleTime: 0,
  })
  const data = query.data
  const s = data?.summary
  const cmp = data?.comparison
  const negative = s ? s.profitCents < 0 : false
  const coverageTone: 'ok' | 'warn' | 'bad' =
    !s || s.revenueCents <= 0
      ? 'ok'
      : s.revenueCostCoverage >= 0.95
        ? 'ok'
        : s.revenueCostCoverage >= 0.7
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
  React.useEffect(() => {
    setCostRowsExpanded(false)
  }, [rowQuery, rowScope])
  const displayedCostRows = costRowsExpanded ? visibleCostRows : visibleCostRows.slice(0, 6)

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
        <span
          key={data?.generatedAt ?? 'live-cycle'}
          aria-hidden="true"
          className="quant-live-refresh-cycle pointer-events-none absolute inset-x-0 bottom-0 h-px"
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
              基于生产调用记录实时汇总 · 实收 / 成本 / 毛利 · 5 秒刷新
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
            className="relative ml-0.5 inline-flex items-center gap-1 overflow-hidden rounded-md border border-line-container/70 bg-muted/30 px-1.5 py-0.5 text-size-badge tabular-nums text-muted-foreground"
            data-tooltip={
              data
                ? `统计区间：${fmtDateTime(data.since)} 至 ${fmtDateTime(data.until)}（北京时间）`
                : undefined
            }
          >
            <span
              aria-hidden="true"
              className="quant-live-agent-scan pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-transparent via-info/[0.14] to-transparent [animation-duration:4.6s]"
            />
            <LivePulse busy={query.isFetching} />
            {!query.isFetching ? (
              <span className="quant-live-signal" aria-hidden="true">
                <span className="quant-live-signal-bar" />
                <span className="quant-live-signal-bar" />
                <span className="quant-live-signal-bar" />
              </span>
            ) : null}
            <span key={data?.generatedAt ?? 'loading'} className="quant-live-log-in">
              {fmtClock(data?.generatedAt)}
            </span>
          </span>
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
                  hint={`${s.revenueCalls} 次计费调用${cmp ? ` · ${fmtComparePct(cmp.revenueDeltaPct)}` : ''}`}
                  icon={<Wallet className="h-3.5 w-3.5" />}
                  tone="default"
                />
                <KpiCard
                  label="已留痕成本"
                  value={fmtYuan(s.costCents)}
                  hint={`有收入 ${s.revenueCalls} 次 · 已留痕 ${s.revenueCostedCalls} 次${cmp ? ` · ${fmtCompareYuan(cmp.costDeltaCents)}` : ''}`}
                  icon={<Coins className="h-3.5 w-3.5" />}
                  tone="warn"
                />
                <KpiCard
                  label="对外毛利"
                  value={fmtYuan(s.profitCents)}
                  hint={`毛利率 ${fmtPct(s.margin)}${cmp ? ` · ${fmtCompareYuan(cmp.profitDeltaCents)}` : ''} · 负毛利模型 ${s.negativeModels} 个`}
                  icon={<TrendingUp className="h-3.5 w-3.5" />}
                  tone={negative ? 'bad' : 'ok'}
                />
                <KpiCard
                  label="收入成本覆盖率"
                  value={s.revenueCents <= 0 ? '—' : fmtPct(s.revenueCostCoverage)}
                  hint={
                    s.gapRevenueCents > 0
                      ? `缺口收入 ${fmtYuan(s.gapRevenueCents)} 未计毛利`
                      : '全部实收均有成本留痕'
                  }
                  icon={<ShieldCheck className="h-3.5 w-3.5" />}
                  tone={coverageTone}
                />
              </div>
              <div className="mt-px grid gap-px [grid-template-columns:repeat(auto-fit,minmax(210px,1fr))]">
                <SecondaryMetric
                  label="平台网关上游成本"
                  value={fmtYuan(s.gatewayCostCents)}
                  hint={`${s.gatewayCalls} 次自用 · 已留痕 ${s.gatewayCostedCalls} 次${s.gatewayUnknownCostCalls > 0 ? ` · ${s.gatewayUnknownCostCalls} 次待补` : ''}`}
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
              </div>
            </div>

            {s.revenueCents > 0 && s.revenueCostCoverage < 1 ? (
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-warning/30 bg-warning/10 px-3 py-1.5 text-size-caption text-warning-text">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  收入成本覆盖率 {fmtPct(s.revenueCostCoverage)}：有 {fmtYuan(s.gapRevenueCents)}{' '}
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

            <InsightsPanel insights={data.insights} />

            <div className="overflow-hidden rounded-lg border border-line-container bg-shell-panel">
              <button
                type="button"
                onClick={() => setTrendOpen((v) => !v)}
                aria-expanded={trendOpen}
                className="flex w-full items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-muted/20"
              >
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform',
                    trendOpen && 'rotate-180',
                  )}
                />
                <MonitorTechIcon tone="success" size="xs" active={trendOpen}>
                  <TrendingUp />
                </MonitorTechIcon>
                <span className="text-label font-medium text-foreground">
                  实收 / 成本 / 毛利趋势
                </span>
                <span className="hidden text-size-badge text-muted-foreground sm:inline">
                  {data.window === '7d' ? '按天' : '按小时'} · 实时计算
                </span>
                <span className="ml-auto flex shrink-0 items-center gap-2 text-size-badge tabular-nums text-muted-foreground">
                  <PnlTrendSparkline trend={data.trend} profitCents={s.profitCents} />
                  区间毛利 {fmtYuan(s.profitCents)}
                </span>
              </button>
              {trendOpen ? (
                <div className="border-t border-line-container px-3 pb-2 pt-2">
                  <PnlTrendChart trend={data.trend} profitCents={s.profitCents} />
                </div>
              ) : null}
            </div>

            <MultiplierAnalysisPanel analysis={data.multiplierAnalysis} />

            <ConnectivityAnalysisPanel connectivity={data.connectivity} />

            <div className="group relative overflow-hidden rounded-lg border border-line-container bg-shell-panel transition-colors duration-300 hover:border-info/30">
              <MonitorBeam delay="-5.6s" />
              <div className="flex flex-wrap items-center gap-2 border-b border-line-container px-3 py-1.5">
                <MonitorTechIcon tone="info" size="sm">
                  <Coins />
                </MonitorTechIcon>
                <h2 className="text-label font-medium text-foreground">模型成本与利润明细</h2>
                <span className="text-size-badge text-muted-foreground">
                  对外调用与平台自用成本分账 · 共 {data.rows.length} 个模型
                </span>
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
                      label="平台自用"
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
                              <th className="px-2 py-1.5 text-right font-normal">成本覆盖</th>
                            </tr>
                          </thead>
                          <tbody>
                            {displayedCostRows.map((r) => {
                              const isGateway = r.source === 'gateway'
                              const isLoss = isLossRow(r)
                              const costUnknown = isCostUnknownRow(r)
                              return (
                                <tr
                                  key={`${r.source}:${r.model}`}
                                  className="border-t border-line-container/70 hover:bg-muted/30"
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
                                  <td
                                    className="max-w-[320px] truncate px-2 py-1.5 font-mono text-size-caption"
                                    title={r.model}
                                  >
                                    {r.model}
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
                                      costUnknown
                                        ? isGateway
                                          ? '缺上游成本留痕，未计入平台成本合计'
                                          : '缺成本价，未计入毛利'
                                        : undefined
                                    }
                                  >
                                    {costUnknown ? '待补' : fmtYuan(r.costCents)}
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
                                      : costUnknown
                                        ? '未计'
                                        : fmtYuan(r.profitCents ?? 0)}
                                  </td>
                                  <td
                                    className={cn(
                                      'px-2 py-1.5 text-right tabular-nums',
                                      isLoss && 'text-danger-text',
                                      costUnknown && 'text-muted-foreground',
                                    )}
                                  >
                                    {isGateway || costUnknown || r.margin === null
                                      ? '—'
                                      : fmtPct(r.margin)}
                                  </td>
                                  <td className="px-2 py-1.5 text-right tabular-nums">
                                    {isGateway ? (
                                      <span
                                        className={cn(r.costCoverage < 1 && 'text-warning-text')}
                                      >
                                        {fmtPct(r.costCoverage)}
                                      </span>
                                    ) : r.revenueCents <= 0 ? (
                                      <span className="text-muted-foreground">—</span>
                                    ) : (
                                      <span
                                        className={cn(
                                          r.revenueCostCoverage < 1 && 'text-warning-text',
                                        )}
                                      >
                                        {fmtPct(r.revenueCostCoverage)}
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                      {visibleCostRows.length > 6 ? (
                        <div className="flex justify-center border-t border-line-container/70 py-1.5">
                          <button
                            type="button"
                            onClick={() => setCostRowsExpanded((v) => !v)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            {costRowsExpanded
                              ? '收起明细'
                              : `展开全部 ${visibleCostRows.length} 条`}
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
                  平台自用统计平台网关上游成本，单列为成本中心，不参与毛利；
                  媒体生成统计图像、视频等媒体生成记录，实收按实际扣除的智汇值计、成本按落账采购成本计；
                  消费端 AI 单列展示用户 AI 消耗的智汇值与对应成本，重复成本自动去重，
                  不混入对外毛利合计。成本未知的调用只计收入、不计毛利，缺口在收入成本覆盖率中明示
                  （零收入自用调用不拉低收入成本覆盖率）。
                </p>
                <p>
                  模型倍率：按「配置倍率 × 分时倍率」计算当前有效倍率；挂牌毛利率按「1 −
                  成本单价合计 ÷（挂牌单价合计 ×
                  当前有效倍率）」估算；积分活动只影响消费端积分倍率，不改变中转接口倍率。
                </p>
                <p>
                  连通性：只统计真实业务调用（已排除测试调用）；错误率超过 20% 且样本不少于 3
                  次的模型标为异常；QPS / RPM / TPS 取最近 5 分钟均值，生成速度按成功调用的输出
                  Token ÷（总耗时 − 首字耗时）估算；探测状态来自模型配置最近一次连通性测试。
                  错误分类、延迟分位与质量评级沿用模型遥测同一套口径。
                </p>
              </div>
            </details>
          </>
        ) : null}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

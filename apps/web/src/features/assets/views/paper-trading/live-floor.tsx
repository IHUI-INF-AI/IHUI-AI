// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { rnRadius } from '@ihui/design-tokens'
import {
  CyberBoltIcon,
  CyberCoreIcon,
  CyberLedgerIcon,
  CyberRadarIcon,
  CyberShieldIcon,
  CyberSparkIcon,
  CyberTrendIcon,
} from './cyber-icons'
import { createChartYScale } from '@ihui/shared/utils/chart-scale'
import { fetchApi } from '@/lib/api'
import { createDateFormatter } from '@/lib/date-format'
import {
  SIGNAL_LABELS,
  cleanReason,
  fmtPrice,
  fmtPct,
  fmtQty,
  fmtUsdt,
  type PaperAccount,
  type PaperAnalytics,
  type PaperLiveCandle,
  type PaperLiveMarket,
  type PaperOrder,
  type PaperRun,
  type PaperSchedulerRuntime,
  type PaperUsdCnyRate,
} from './types'
import { StatusPill } from '@ihui/ui-react'

type LogTone = 'cyan' | 'emerald' | 'rose' | 'amber' | 'slate'

interface LiveLog {
  id: string
  at: number
  tag: string
  tone: LogTone
  text: string
}

interface LiveTradingFloorProps {
  account: PaperAccount
  orders: PaperOrder[]
  runs: PaperRun[]
  analytics: PaperAnalytics | null
  sourceLabel: string
  sourceLive: boolean
  syncedAt: string
  scheduler?: PaperSchedulerRuntime | null
  fx?: PaperUsdCnyRate | null
}

const CLOCK_FORMAT = createDateFormatter('zh-CN', 'hourMinuteSecond24', {
  timeZone: 'Asia/Shanghai',
})

const clockOf = (ms: number) => CLOCK_FORMAT.format(new Date(ms))

const LOG_TONE_CLASS: Record<LogTone, string> = {
  cyan: 'bg-cyan-400/15 text-cyan-300',
  emerald: 'bg-emerald-400/15 text-emerald-300',
  rose: 'bg-rose-400/15 text-rose-300',
  amber: 'bg-amber-400/15 text-amber-300',
  slate: 'bg-white/10 text-slate-300',
}

const fmtBigUsd = (cents: number) => {
  const usd = cents / 100
  if (usd >= 1e8) return `$${(usd / 1e8).toFixed(2)} 亿`
  if (usd >= 1e4) return `$${(usd / 1e4).toFixed(1)} 万`
  return `$${usd.toFixed(0)}`
}

function buildInitialLogs(
  account: PaperAccount,
  orders: PaperOrder[],
  runs: PaperRun[],
): LiveLog[] {
  const orderLogs: LiveLog[] = orders.slice(0, 10).map((order) => ({
    id: `order-${order.id}`,
    at: new Date(order.createdAt).getTime() || Date.now(),
    tag: order.side === 'buy' ? '模拟买入' : '模拟卖出',
    tone: order.side === 'buy' ? 'emerald' : 'rose',
    text: `${fmtQty(order.qtySats)} @ ${fmtPrice(order.priceCents)} · ${cleanReason(order.reason) || '策略触发'} · 金额 ${fmtUsdt(order.amountCents)} 模拟 USDT`,
  }))
  const runLogs: LiveLog[] = runs.slice(0, 14).map((run) => ({
    id: `run-${run.id}`,
    at: new Date(run.createdAt).getTime() || Date.now(),
    tag: run.auto ? '自动研判' : '手动研判',
    tone: run.signal === 'buy' ? 'emerald' : run.signal === 'sell' ? 'rose' : 'slate',
    text: `${SIGNAL_LABELS[run.signal] || run.signal} · ${cleanReason(run.reason) || '结构未触发'} · 权益 ${fmtUsdt(run.equityCents)}`,
  }))
  const fallbackLog: LiveLog[] = [
    {
      id: 'boot-0',
      at: Date.now(),
      tag: '系统',
      tone: 'cyan',
      text: `自动托管第 ${account.runCount} 轮值守中 · 当前模拟权益 ${fmtUsdt(account.equityCents)} 模拟 USDT`,
    },
  ]
  return [...orderLogs, ...runLogs, ...fallbackLog].sort((a, b) => b.at - a.at).slice(0, 36)
}

function LiveCandleChart({
  candles,
  livePriceCents,
}: {
  candles: PaperLiveCandle[]
  livePriceCents: number
}) {
  if (candles.length < 2) {
    return (
      <div className="flex h-[168px] items-center justify-center rounded-lg bg-slate-800 text-label text-slate-500">
        正在接入比特币 1 分钟实时 K 线…
      </div>
    )
  }
  const visible = candles.slice(-60)
  const width = 600
  const height = 178
  const left = 6
  const right = 56
  const top = 10
  const bottom = 16
  const innerW = width - left - right
  const innerH = height - top - bottom
  const values = visible.flatMap((c) => [c.highCents, c.lowCents])
  if (livePriceCents > 0) values.push(livePriceCents)
  const rawMin = Math.min(...values)
  const rawMax = Math.max(...values)
  const span = Math.max(50, rawMax - rawMin)
  const yMin = rawMin - span * 0.08
  const yMax = rawMax + span * 0.08
  const x = (i: number) => left + ((i + 0.5) / visible.length) * innerW
  const y = createChartYScale({ top, innerHeight: innerH, min: yMin, max: yMax })
  const bodyWidth = Math.max(2, (innerW / visible.length) * 0.62)
  const gridTicks = [0, 1, 2, 3].map((i) => yMax - ((yMax - yMin) * i) / 3)
  const last = visible[visible.length - 1]!
  const maxVolume = Math.max(...visible.map((c) => c.volume), 1)

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-[168px] w-full"
      role="img"
      aria-label="比特币一分钟实时蜡烛图"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="quant-live-chart-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.09" />
          <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect
        x="0"
        y="0"
        width={width}
        height={height}
        fill="url(#quant-live-chart-bg)"
        rx={rnRadius.md}
      />
      {gridTicks.map((tick) => (
        <g key={tick}>
          <line
            x1={left}
            x2={width - right}
            y1={y(tick)}
            y2={y(tick)}
            stroke="#ffffff"
            strokeOpacity="0.06"
            strokeWidth="1"
          />
          <text x={width - 4} y={y(tick) + 3.5} textAnchor="end" fontSize="10" fill="#6f89a6">
            ${(tick / 100).toLocaleString('en-US', { maximumFractionDigits: 0 })}
          </text>
        </g>
      ))}
      {visible.map((candle, index) => {
        const up = candle.closeCents >= candle.openCents
        const color = up ? '#34d399' : '#fb7185'
        const cx = x(index)
        const openY = y(candle.openCents)
        const closeY = y(candle.closeCents)
        const bodyTop = Math.min(openY, closeY)
        const bodyHeight = Math.max(1, Math.abs(closeY - openY))
        const volumeHeight = Math.max(1, (candle.volume / maxVolume) * 16)
        return (
          <g key={candle.time}>
            <rect
              x={cx - bodyWidth / 2}
              y={height - bottom - volumeHeight}
              width={bodyWidth}
              height={volumeHeight}
              fill={color}
              opacity="0.18"
            />
            <line
              x1={cx}
              x2={cx}
              y1={y(candle.highCents)}
              y2={y(candle.lowCents)}
              stroke={color}
              strokeWidth="1"
              opacity="0.85"
            />
            <rect
              x={cx - bodyWidth / 2}
              y={bodyTop}
              width={bodyWidth}
              height={bodyHeight}
              fill={color}
              rx={rnRadius.xs}
            />
          </g>
        )
      })}
      {livePriceCents > 0 ? (
        <g>
          <line
            x1={left}
            x2={width - right}
            y1={y(livePriceCents)}
            y2={y(livePriceCents)}
            stroke={tickTone(livePriceCents, last.closeCents)}
            strokeWidth="1"
            strokeDasharray="4 4"
            opacity="0.75"
          />
          <rect
            x={width - right + 2}
            y={y(livePriceCents) - 8}
            width={right - 4}
            height="16"
            rx={rnRadius.xs}
            fill={tickTone(livePriceCents, last.closeCents)}
          />
          <text
            x={width - right + 6}
            y={y(livePriceCents) + 3.5}
            fontSize="9.5"
            fontWeight="600"
            fill="#04101f"
          >
            ${(livePriceCents / 100).toLocaleString('en-US', { maximumFractionDigits: 0 })}
          </text>
          <circle
            cx={x(visible.length - 1)}
            cy={y(livePriceCents)}
            r="4"
            fill={tickTone(livePriceCents, last.closeCents)}
            stroke="#04101f"
            strokeWidth="1.6"
            className="quant-live-blip"
          />
        </g>
      ) : null}
    </svg>
  )
}

function tickTone(current: number, base: number) {
  return current >= base ? '#34d399' : '#fb7185'
}

function QuantBars({ tone }: { tone: string }) {
  const heights = [38, 72, 52, 88, 46, 66]
  return (
    <span className="flex h-4 items-end gap-[2px]" aria-hidden="true">
      {heights.map((height, index) => (
        <span
          key={index}
          className={`quant-live-bar inline-block w-[2px] rounded-xs ${tone}`}
          style={{ height: `${height}%`, animationDelay: `${index * 0.11}s` }}
        />
      ))}
    </span>
  )
}

export function LiveTradingFloor({
  account,
  orders,
  runs,
  analytics,
  sourceLabel,
  syncedAt,
  scheduler,
  fx,
}: LiveTradingFloorProps) {
  const [nowMs, setNowMs] = React.useState(() => Date.now())
  const [market, setMarket] = React.useState<PaperLiveMarket | null>(null)
  const [tickDir, setTickDir] = React.useState<'up' | 'down' | 'flat'>('flat')
  const prevPriceRef = React.useRef<number | null>(null)
  const seqRef = React.useRef(0)
  const [logs, setLogs] = React.useState<LiveLog[]>(() => buildInitialLogs(account, orders, runs))
  const lastRunKeyRef = React.useRef(`${account.runCount}-${account.lastRunAt ?? ''}`)
  const radarId = React.useId().replace(/[^a-zA-Z0-9]/g, '')

  const appendLog = React.useCallback(
    (entry: { id?: string; at: number; tag: string; tone: LogTone; text: string }) => {
      setLogs((prev) => {
        const id = entry.id || `live-${entry.at}-${seqRef.current++}`
        if (prev.some((item) => item.id === id)) return prev
        return [{ ...entry, id }, ...prev].slice(0, 40)
      })
    },
    [],
  )

  React.useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  React.useEffect(() => {
    let stopped = false
    const load = async () => {
      try {
        const result = await fetchApi<PaperLiveMarket>('/api/paper-trading/market')
        if (stopped || !result.success || !result.data) return
        const data = result.data
        setMarket(data)
        const btc = data.tickers.find((item) => item.symbol === 'BTCUSDT')
        if (!btc) return
        const previous = prevPriceRef.current
        if (previous !== null && btc.priceCents !== previous) {
          setTickDir(btc.priceCents > previous ? 'up' : 'down')
        }
        prevPriceRef.current = btc.priceCents
        const sign = btc.change24hPct >= 0 ? '+' : ''
        appendLog({
          at: Date.now(),
          tag: '实时扫描',
          tone: btc.change24hPct >= 0 ? 'emerald' : 'rose',
          text: `比特币 ${fmtPrice(btc.priceCents)} ${sign}${btc.change24hPct.toFixed(2)}% · 24 小时成交额 ${fmtBigUsd(btc.volume24hCents)} · 同步 ${Math.max(1, data.tickers.length)} 个主流币种`,
        })
      } catch {
        // 行情轮询失败不打断大屏，下一次轮询自动恢复。
      }
    }
    void load()
    const timer = window.setInterval(() => void load(), 4000)
    return () => {
      stopped = true
      window.clearInterval(timer)
    }
  }, [appendLog])

  React.useEffect(() => {
    const nextKey = `${account.runCount}-${account.lastRunAt ?? ''}`
    if (nextKey === lastRunKeyRef.current) return
    lastRunKeyRef.current = nextKey
    const run = runs[0]
    if (!run) return
    const createdAt = new Date(run.createdAt).getTime()
    const at = Number.isFinite(createdAt) && createdAt > 0 ? createdAt : Date.now()
    const signalLabel = SIGNAL_LABELS[run.signal] || run.signal || '观望'
    const positionRatio =
      account.equityCents > 0
        ? Math.max(0, ((account.equityCents - account.cashCents) / account.equityCents) * 100)
        : 0
    appendLog({
      id: `auto-${run.id}-log`,
      at,
      tag: '复盘记录员',
      tone: 'slate',
      text: `第 ${account.runCount} 轮已归档 · 模拟权益 ${fmtUsdt(run.equityCents)} 模拟 USDT`,
    })
    appendLog({
      id: `auto-${run.id}-risk`,
      at,
      tag: '风控守门员',
      tone: 'emerald',
      text: `仓位 ${positionRatio.toFixed(1)}% · 波动率止损与回撤约束复核通过`,
    })
    appendLog({
      id: `auto-${run.id}-signal`,
      at,
      tag: '趋势策略师',
      tone: run.signal === 'buy' ? 'emerald' : run.signal === 'sell' ? 'rose' : 'amber',
      text: `双均线趋势动量给出「${signalLabel}」 · ${cleanReason(run.reason) || '结构未触发'}`,
    })
    appendLog({
      id: `auto-${run.id}-scan`,
      at,
      tag: '行情扫描员',
      tone: 'cyan',
      text: `完成 1 小时 K 线扫描 · 最新价 ${fmtPrice(run.priceCents)} · 指标计算完成`,
    })
  }, [account.cashCents, account.equityCents, account.lastRunAt, account.runCount, runs, appendLog])

  const btc = market?.tickers.find((item) => item.symbol === 'BTCUSDT') ?? null
  const livePriceCents = btc?.priceCents ?? account.lastPriceCents
  const change24hPct = btc?.change24hPct ?? 0
  const tickers = market?.tickers ?? []
  const candles = market?.btcCandles ?? []
  const metrics = analytics?.metrics
  const positionValue = Math.max(0, account.equityCents - account.cashCents)
  const positionRatio = account.equityCents > 0 ? (positionValue / account.equityCents) * 100 : 0
  const signalLabel = SIGNAL_LABELS[account.lastSignal || 'hold'] || '观望'
  const signalReason = cleanReason(account.lastSignalReason) || '等待下一轮行情结构确认'
  const lastRunMs = account.lastRunAt ? new Date(account.lastRunAt).getTime() : 0
  const nextRunMs = lastRunMs > 0 ? lastRunMs + 60_000 : 0
  const autoOn = account.autoEnabled
  const overdue = autoOn && lastRunMs > 0 && nowMs > nextRunMs + 2000
  const secondsLeft =
    autoOn && nextRunMs > 0 ? Math.max(0, Math.ceil((nextRunMs - nowMs) / 1000)) : 0
  const countdownText = !autoOn
    ? '托管已停止'
    : overdue
      ? '正在自动研判…'
      : `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`
  const cycleProgress =
    autoOn && lastRunMs > 0 ? Math.min(100, Math.max(0, ((nowMs - lastRunMs) / 60_000) * 100)) : 0
  const decisionAccuracy = analytics?.decisionAccuracy
  const latestDecision = decisionAccuracy?.recent?.[0] ?? null
  const schedulerOnline = scheduler ? scheduler.online : autoOn
  const lastTickMs = scheduler?.lastTickAt ? new Date(scheduler.lastTickAt).getTime() : 0
  const heartbeatSec = lastTickMs > 0 ? Math.max(0, Math.floor((nowMs - lastTickMs) / 1000)) : null
  const heartbeatText = heartbeatSec === null ? '等待首次心跳' : `心跳 ${heartbeatSec} 秒前`
  const fxRate = fx && fx.rate > 0 ? fx.rate : 0
  const orderCount = orders.length
  const winRatePct = metrics?.winRatePct ?? 0

  const agents = [
    {
      code: 'AG-01',
      role: '行情雷达员',
      icon: CyberRadarIcon,
      status: tickers.length > 0 ? `实时扫描 ${tickers.length} 个币种` : '连接公共行情中',
      detail: `比特币 ${fmtPrice(livePriceCents)} · 24 小时 ${fmtPct(change24hPct)} · 每 4 秒刷新`,
      tone: 'text-cyan-300',
      iconBg: 'bg-cyan-400/10 text-cyan-300',
      bar: 'bg-cyan-300',
    },
    {
      code: 'AG-02',
      role: '趋势策略师',
      icon: CyberTrendIcon,
      status: `最新判断：${signalLabel}`,
      detail: `双均线 + 强弱指标 · ${signalReason}`,
      tone:
        signalLabel === '模拟买入'
          ? 'text-emerald-300'
          : signalLabel === '模拟卖出'
            ? 'text-rose-300'
            : 'text-amber-300',
      iconBg: 'bg-emerald-400/10 text-emerald-300',
      bar: 'bg-emerald-300',
    },
    {
      code: 'AG-03',
      role: '风控守门员',
      icon: CyberShieldIcon,
      status: '风险约束正常',
      detail: `当前仓位 ${positionRatio.toFixed(1)}% · 最大回撤 -${(metrics?.maxDrawdownPct ?? 0).toFixed(2)}%`,
      tone: 'text-emerald-300',
      iconBg: 'bg-teal-400/10 text-teal-300',
      bar: 'bg-teal-300',
    },
    {
      code: 'AG-04',
      role: '模拟执行员',
      icon: CyberBoltIcon,
      status: account.positionQtySats > 0 ? '持仓监控中' : '空仓待机',
      detail:
        account.positionQtySats > 0
          ? `BTC/USDT · ${fmtQty(account.positionQtySats)} · 成本 ${fmtPrice(account.avgCostCents)}`
          : 'BTC/USDT 模拟撮合 · 等待金叉确认与过滤信号',
      tone: account.positionQtySats > 0 ? 'text-emerald-300' : 'text-slate-300',
      iconBg: 'bg-amber-400/10 text-amber-300',
      bar: 'bg-amber-300',
    },
    {
      code: 'AG-05',
      role: '复盘记录员',
      icon: CyberLedgerIcon,
      status: `已归档 ${account.runCount} 轮`,
      detail: `模拟成交 ${orderCount} 笔 · 胜率 ${winRatePct.toFixed(1)}% · 决策错误率 ${decisionAccuracy && decisionAccuracy.evaluated > 0 ? `${decisionAccuracy.errorRatePct.toFixed(1)}%` : '统计中'}`,
      tone: 'text-sky-300',
      iconBg: 'bg-sky-400/10 text-sky-300',
      bar: 'bg-sky-300',
    },
    {
      code: 'AG-06',
      role: '托管调度员',
      icon: CyberCoreIcon,
      status: autoOn ? (schedulerOnline ? '托管进程在线' : '调度进程重连中') : '托管已停止',
      detail: autoOn
        ? `下一轮 ${countdownText} · 每 60 秒定时循环 · ${heartbeatText}`
        : '点击上方「开启自动托管」恢复持续运行',
      tone: autoOn ? 'text-emerald-300' : 'text-amber-300',
      iconBg: autoOn ? 'bg-emerald-400/10 text-emerald-300' : 'bg-amber-400/10 text-amber-300',
      bar: autoOn ? 'bg-emerald-300' : 'bg-amber-300',
    },
  ]

  const stages = ['扫描行情', '趋势研判', '风控核验', '模拟执行', '记录复盘']
  const marqueeItems = tickers.length > 0 ? tickers : []

  return (
    <section className="quant-live-shell relative overflow-hidden rounded-2xl bg-[#030a15] text-slate-100">
      <div className="quant-live-aura pointer-events-none absolute -inset-16" aria-hidden="true" />
      <div className="quant-live-grid-bg pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="quant-live-streams pointer-events-none absolute inset-0" aria-hidden="true">
        <span className="quant-live-stream quant-live-stream-a" />
        <span className="quant-live-stream quant-live-stream-b" />
        <span className="quant-live-stream quant-live-stream-c" />
      </div>
      <span className="quant-live-corner quant-live-corner-tl" aria-hidden="true" />
      <span className="quant-live-corner quant-live-corner-tr" aria-hidden="true" />
      <span className="quant-live-corner quant-live-corner-bl" aria-hidden="true" />
      <span className="quant-live-corner quant-live-corner-br" aria-hidden="true" />
      <div className="relative space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-label">
          <div className="flex items-center gap-2">
            <span
              className={`flex items-center gap-1.5 font-medium ${
                schedulerOnline ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              <span
                className={`quant-live-live-dot h-1.5 w-1.5 rounded-full ${
                  schedulerOnline ? 'bg-emerald-300' : 'bg-amber-300'
                }`}
              />
              {schedulerOnline ? '托管进程在线' : autoOn ? '调度进程重连中' : '托管已停止'}
            </span>
            <span className="tabular-nums text-slate-100">{clockOf(nowMs)}</span>
            <span className="quant-live-heartbeat items-center gap-1.5 rounded bg-slate-800 px-1.5 py-0.5 text-size-badge text-slate-400">
              <span className="quant-live-live-dot h-1 w-1 rounded-full bg-cyan-300" />
              {heartbeatText}
              {scheduler
                ? ` · 已调度 ${scheduler.tickCount} 次 · ${scheduler.lastTickDurationMs} 毫秒`
                : ''}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-slate-500">
            <span className="rounded-md bg-cyan-400/[0.08] px-1.5 py-0.5 text-size-badge text-cyan-300">
              模拟 USDT · 1 USDT ≈ ¥{fxRate > 0 ? fxRate.toFixed(4) : '—'}
            </span>
            <span>{sourceLabel}</span>
            {syncedAt ? <span className="quant-live-sync">同步 {syncedAt}</span> : null}
          </div>
        </div>

        <div className="relative overflow-hidden rounded-lg bg-slate-900 py-1.5">
          {marqueeItems.length > 0 ? (
            <div className="quant-live-marquee flex w-max items-center gap-6 px-3">
              {[...marqueeItems, ...marqueeItems].map((item, index) => {
                const up = item.change24hPct >= 0
                return (
                  <span
                    key={`${item.symbol}-${index}`}
                    className="flex shrink-0 items-center gap-2 text-label"
                  >
                    <span className="text-slate-400">{item.name}</span>
                    <span className="tabular-nums text-slate-100">{fmtPrice(item.priceCents)}</span>
                    <span className={`tabular-nums ${up ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {up ? '+' : ''}
                      {item.change24hPct.toFixed(2)}%
                    </span>
                  </span>
                )
              })}
            </div>
          ) : (
            <div className="px-3 text-label text-slate-500">正在连接公共实时行情…</div>
          )}
        </div>

        <div className="quant-live-main-grid grid min-w-0 gap-3">
          <div className="quant-live-col-main relative min-h-[310px] min-w-0 overflow-hidden rounded-xl bg-[#04101f] p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CyberSparkIcon className="h-4 w-4 text-cyan-300" />
                <span className="text-label font-semibold text-slate-100">AI 多智能体决策中枢</span>
              </div>
              <StatusPill
                className={`    ${
                  autoOn ? 'bg-emerald-400/10 text-emerald-300' : 'bg-amber-400/10 text-amber-300'
                }`}
              >
                {autoOn ? '自动托管中' : '已停止'}
              </StatusPill>
            </div>
            <div className="relative mt-2 flex h-[196px] items-center justify-center">
              <svg viewBox="0 0 240 240" className="h-[196px] w-[196px]" aria-hidden="true">
                <defs>
                  <radialGradient id={`radar-${radarId}`} cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <circle cx="120" cy="120" r="112" fill={`url(#radar-${radarId})`} />
                {[104, 82, 60, 38].map((radius) => (
                  <circle
                    key={radius}
                    cx="120"
                    cy="120"
                    r={radius}
                    fill="none"
                    stroke="#38bdf8"
                    strokeOpacity={radius === 104 ? 0.28 : 0.18}
                    strokeWidth="1"
                    strokeDasharray={radius === 82 || radius === 38 ? '3 5' : undefined}
                  />
                ))}
                <line x1="16" y1="120" x2="224" y2="120" stroke="#38bdf8" strokeOpacity="0.14" />
                <line x1="120" y1="16" x2="120" y2="224" stroke="#38bdf8" strokeOpacity="0.14" />
                <g className="quant-live-radar-sweep">
                  <path
                    d="M120 120 L120 16 A104 104 0 0 1 210 68 Z"
                    fill="#22d3ee"
                    fillOpacity="0.13"
                  />
                  <line x1="120" y1="120" x2="120" y2="16" stroke="#67e8f9" strokeWidth="1.2" />
                </g>
                <circle cx="75" cy="84" r="3" fill="#34d399" className="quant-live-blip" />
                <circle cx="158" cy="72" r="2.6" fill="#fbbf24" className="quant-live-blip" />
                <circle cx="172" cy="146" r="3" fill="#fb7185" className="quant-live-blip" />
                <circle cx="84" cy="162" r="2.4" fill="#38bdf8" className="quant-live-blip" />
                <g className="quant-live-orbit">
                  <circle cx="120" cy="46" r="3.2" fill="#67e8f9" />
                  <circle cx="184" cy="150" r="2.6" fill="#34d399" />
                  <circle cx="58" cy="164" r="2.2" fill="#fbbf24" />
                </g>
                <g className="quant-live-orbit-rev">
                  <circle cx="120" cy="196" r="2.4" fill="#38bdf8" />
                  <circle cx="68" cy="72" r="2" fill="#fb7185" />
                </g>
                <circle
                  cx="120"
                  cy="120"
                  r="36"
                  fill="none"
                  stroke="#22d3ee"
                  strokeOpacity="0.35"
                  className="quant-live-ring"
                />
                <circle
                  cx="120"
                  cy="120"
                  r="24"
                  fill="#04101f"
                  stroke="#22d3ee"
                  strokeOpacity="0.5"
                />
                <circle cx="120" cy="120" r="7" fill="#22d3ee" className="quant-live-live-dot" />
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <div className="text-heading font-semibold tracking-wide text-slate-50">
                  {overdue ? '正在研判行情' : autoOn ? '持续值守中' : '托管已停止'}
                </div>
                <StatusPill
                  tone="muted"
                  toneClassName="bg-slate-800 text-cyan-200"
                  className="mt-1 font-normal tabular-nums"
                >
                  {autoOn ? `下一轮自动研判 ${countdownText}` : '等待重新开启'}
                </StatusPill>
                <div className="mt-1 text-label text-slate-400">
                  已连续值守 {account.runCount} 轮 · 模拟 USDT 计价
                </div>
              </div>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-xs bg-slate-700">
              <div
                className="quant-live-floating-line h-full rounded-xs transition-[width] duration-700"
                style={{ width: `${Math.max(3, cycleProgress)}%` }}
              />
            </div>
            <div className="mt-3 grid grid-cols-5 gap-1">
              {stages.map((stage, index) => (
                <div key={stage} className="flex flex-col items-center gap-1 text-center">
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-md text-size-badge ${
                      autoOn ? 'bg-cyan-400/15 text-cyan-300' : 'bg-slate-700 text-slate-500'
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="text-size-badge leading-tight text-slate-400">{stage}</span>
                </div>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-slate-800 px-2.5 py-2 text-label">
              <span className="rounded-md bg-cyan-400/10 px-1.5 py-0.5 text-cyan-300">
                最新判断：{signalLabel}
              </span>
              <span className="min-w-0 flex-1 truncate text-slate-300">{signalReason}</span>
              {latestDecision ? (
                <span
                  className={`ml-auto shrink-0 rounded-md px-1.5 py-0.5 ${
                    latestDecision.correct
                      ? 'bg-emerald-400/15 text-emerald-300'
                      : 'bg-rose-400/15 text-rose-300'
                  }`}
                >
                  上次{latestDecision.signal === 'buy' ? '买入' : '卖出'}{' '}
                  {latestDecision.correct ? '判断正确' : '判断错误'} · 下一轮{' '}
                  {fmtPct(latestDecision.changePct)}
                </span>
              ) : (
                <span className="ml-auto shrink-0 text-slate-500">买卖决策正确率统计中</span>
              )}
            </div>
          </div>

          <div className="quant-live-col-market relative min-h-[310px] min-w-0 overflow-hidden rounded-xl bg-[#04101f] p-3">
            <div className="quant-live-scan" aria-hidden="true" />
            <div className="flex items-center justify-between gap-2">
              <span className="text-label font-semibold text-slate-100">实时行情雷达 · 比特币</span>
              <span className="flex items-center gap-1.5 text-label text-slate-400">
                <span className="quant-live-live-dot h-1.5 w-1.5 rounded-full bg-emerald-300" />每 4
                秒刷新
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
              <div>
                <div
                  key={btc?.priceCents ?? account.lastPriceCents}
                  className={`text-display font-semibold tabular-nums text-slate-50 ${
                    tickDir === 'up'
                      ? 'quant-live-flash-up'
                      : tickDir === 'down'
                        ? 'quant-live-flash-down'
                        : ''
                  }`}
                >
                  {fmtPrice(livePriceCents)}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-label">
                  <span
                    className={`rounded-md px-1.5 py-0.5 tabular-nums ${
                      change24hPct >= 0
                        ? 'bg-emerald-400/15 text-emerald-300'
                        : 'bg-rose-400/15 text-rose-300'
                    }`}
                  >
                    24 小时 {fmtPct(change24hPct)}
                  </span>
                  <span className="text-slate-400">
                    更新 {market ? clockOf(new Date(market.updatedAt).getTime()) : '连接中'}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-right text-label">
                <span className="text-slate-500">24h 最高</span>
                <span className="tabular-nums text-slate-200">
                  {btc ? fmtPrice(btc.high24hCents) : '—'}
                </span>
                <span className="text-slate-500">24h 最低</span>
                <span className="tabular-nums text-slate-200">
                  {btc ? fmtPrice(btc.low24hCents) : '—'}
                </span>
                <span className="text-slate-500">24h 成交额</span>
                <span className="tabular-nums text-slate-200">
                  {btc ? fmtBigUsd(btc.volume24hCents) : '—'}
                </span>
              </div>
            </div>
            <div className="mt-2">
              <LiveCandleChart candles={candles} livePriceCents={livePriceCents} />
            </div>
            <div className="mt-1 text-label text-slate-500">
              1 分钟 K 线 · {candles.length > 0 ? `${candles.length} 根` : '接入中'}
            </div>
          </div>

          <div className="flex min-h-[310px] min-w-0 flex-col overflow-hidden rounded-xl bg-[#04101f] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-label font-semibold text-slate-100">实时决策流水</span>
              <span className="flex items-center gap-1.5 text-label text-slate-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-300" />6
                个智能体在线 · 持续刷新
              </span>
            </div>
            <div className="quant-live-scroll mt-2 h-[264px] space-y-1.5 overflow-y-auto pr-1">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="quant-live-log-in flex items-start gap-2 rounded-md bg-slate-800 px-2 py-1.5 text-size-caption leading-relaxed"
                >
                  <span className="shrink-0 tabular-nums text-slate-500">{clockOf(log.at)}</span>
                  <span
                    className={`shrink-0 rounded-md px-1.5 py-0.5 text-size-badge ${LOG_TONE_CLASS[log.tone]}`}
                  >
                    {log.tag}
                  </span>
                  <span className="min-w-0 flex-1 break-words text-slate-300">{log.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="quant-live-agents-grid grid gap-2">
          {agents.map((agent, index) => {
            const Icon = agent.icon
            return (
              <div
                key={agent.role}
                data-tooltip={agent.detail}
                className="quant-live-agent relative overflow-hidden rounded-lg bg-slate-900 p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`quant-live-icon-frame relative flex h-8 w-8 shrink-0 items-center justify-center ${agent.iconBg}`}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                      <span className="quant-live-live-dot absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-300" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-label font-medium text-slate-200">
                          {agent.role}
                        </span>
                        <span className="shrink-0 rounded-md bg-cyan-400/10 px-1 text-size-badge tabular-nums text-cyan-300">
                          {agent.code}
                        </span>
                      </div>
                      <div className={`truncate text-label ${agent.tone}`}>{agent.status}</div>
                    </div>
                  </div>
                  <QuantBars tone={agent.bar} />
                </div>
                <div className="mt-1.5 flex items-center gap-1.5 text-size-badge text-slate-400">
                  <span className="quant-live-live-dot h-1 w-1 shrink-0 rounded-full bg-emerald-300" />
                  <span className="truncate">{agent.detail}</span>
                </div>
                <div
                  className="mt-1.5 overflow-hidden rounded-xs bg-slate-700"
                  style={{ height: 2 }}
                >
                  <div
                    className="quant-live-agent-scan h-full rounded-xs bg-gradient-to-r from-cyan-400/20 via-cyan-300 to-emerald-300"
                    style={{ animationDelay: `${index * 0.35}s` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

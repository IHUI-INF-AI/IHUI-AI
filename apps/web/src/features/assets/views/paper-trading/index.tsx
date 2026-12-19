'use client'

import * as React from 'react'
import {
  ClipboardList,
  Loader2,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Wallet,
  Zap,
} from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { useToast } from '@/hooks/use-toast'

interface PaperAccount {
  initialCapitalCents: number
  cashCents: number
  positionQtySats: number
  avgCostCents: number
  realizedPnlCents: number
  unrealizedPnlCents: number
  feeCents: number
  equityCents: number
  returnPct: number
  autoEnabled: boolean
  runCount: number
  lastRunAt: string | null
  lastPriceCents: number
  lastSignal: string | null
  lastSignalReason: string | null
  priceHistory: number[]
  priceSource: string
}

interface PaperOrder {
  id: string
  side: string
  qtySats: number
  priceCents: number
  amountCents: number
  feeCents: number
  pnlCents: number
  reason: string | null
  createdAt: string
}

interface PaperRun {
  id: string
  priceCents: number
  signal: string
  reason: string | null
  equityCents: number
  auto: boolean
  createdAt: string
}

interface PaperState {
  opened: boolean
  account: PaperAccount | null
  orders: PaperOrder[]
  runs: PaperRun[]
}

const SOURCE_LABELS: Record<string, string> = {
  binance_public: '币安公共行情 · 只读',
  gate_public: 'Gate 公共行情 · 只读',
  simulated: '离线模拟行情',
}
const SIGNAL_LABELS: Record<string, string> = { buy: '模拟买入', sell: '模拟卖出', hold: '观望' }

const fmtMoney = (cents: number) =>
  `${(cents / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} 模拟 USDT`
const fmtPrice = (cents: number) =>
  `$${(cents / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const fmtQty = (sats: number) => `${(sats / 1e8).toFixed(4)} BTC`
const fmtPct = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`
const fmtTime = (iso: string) => {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso.slice(0, 16).replace('T', ' ')
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

function Sparkline({
  values,
  ariaLabel,
  emptyText,
}: {
  values: number[]
  ariaLabel: string
  emptyText: string
}) {
  if (values.length < 2) {
    return (
      <div className="flex h-24 items-center justify-center text-label text-muted-foreground">
        {emptyText}
      </div>
    )
  }
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = Math.max(1, max - min)
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * 320
      const y = 86 - ((v - min) / span) * 72
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  const rising = values[values.length - 1]! >= values[0]!
  const stroke = rising ? '#10b981' : '#ef4444'
  return (
    <svg
      viewBox="0 0 320 96"
      className="h-24 w-full"
      preserveAspectRatio="none"
      role="img"
      aria-label={ariaLabel}
    >
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={points}
      />
      <polyline fill="none" stroke={stroke} strokeOpacity="0.18" strokeWidth="8" points={points} />
    </svg>
  )
}

function signalBadgeClass(signal: string) {
  if (signal === 'buy') return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
  if (signal === 'sell') return 'bg-red-500/10 text-red-700 dark:text-red-400'
  return 'bg-muted text-muted-foreground'
}

export default function PaperTradingView() {
  const toast = useToast()
  const [state, setState] = React.useState<PaperState | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState('')

  const load = React.useCallback(async () => {
    const r = await fetchApi<PaperState>('/api/paper-trading/account')
    if (!r.success) throw new Error(r.error || '加载模拟盘失败')
    setState(r.data)
  }, [])

  React.useEffect(() => {
    setLoading(true)
    load()
      .catch((e) => toast.error(e instanceof Error ? e.message : '加载模拟盘失败'))
      .finally(() => setLoading(false))
  }, [load])

  const runAction = async (key: string, fn: () => Promise<void>, okMsg?: string) => {
    setBusy(key)
    try {
      await fn()
      if (okMsg) toast.success(okMsg)
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '操作失败，请稍后重试')
    } finally {
      setBusy('')
    }
  }

  const openAccount = () =>
    runAction('open', async () => {
      const r = await fetchApi<PaperAccount>('/api/paper-trading/open', { method: 'POST' })
      if (!r.success) throw new Error(r.error || '开通模拟盘失败')
      const source = SOURCE_LABELS[r.data?.priceSource || 'simulated'] || SOURCE_LABELS.simulated
      toast.success(`模拟盘已开通，已发放 100,000.00 模拟 USDT；${source} 回放已就绪`)
    })

  const runOnce = () =>
    runAction('run', async () => {
      const r = await fetchApi<{
        skipped: boolean
        decision?: { signal: string; reason: string }
      }>('/api/paper-trading/run', { method: 'POST' })
      if (!r.success) throw new Error(r.error || '运行模拟盘失败')
      toast.success(r.data.decision?.reason || 'AI 已完成一轮模拟运行')
    })

  const toggleAuto = () => {
    const next = !state?.account?.autoEnabled
    return runAction(
      'auto',
      async () => {
        const r = await fetchApi('/api/paper-trading/settings', {
          method: 'PATCH',
          body: JSON.stringify({ autoEnabled: next }),
        })
        if (!r.success) throw new Error(r.error || '保存自动运行设置失败')
      },
      next ? '已开启自动运行：每分钟按最新行情由 AI 运行一轮' : '已关闭自动运行',
    )
  }

  const reset = () =>
    runAction(
      'reset',
      async () => {
        if (
          !window.confirm(
            '确定重置模拟盘吗？所有模拟持仓和记录会清空，并重新用最近真实行情回放，模拟资金恢复到 100,000.00。',
          )
        )
          return
        const r = await fetchApi('/api/paper-trading/reset', { method: 'POST' })
        if (!r.success) throw new Error(r.error || '重置模拟盘失败')
      },
      '模拟盘已重置，并已按最新行情重新回放',
    )

  if (loading && !state) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>正在加载 AI 模拟盘…</span>
      </div>
    )
  }

  if (!state?.opened || !state.account) {
    return (
      <Card>
        <CardContent className="space-y-4 p-6 text-center">
          <h2 className="text-heading font-semibold">AI 自动化炒币 · 模拟盘</h2>
          <p className="text-body text-muted-foreground mx-auto max-w-xl">
            开通后系统发放 100,000.00 虚拟演示资金，并自动用最近约 2 小时的真实 BTC/USDT
            公共行情回放 AI 多智能体策略，
            生成模拟持仓、成交与权益曲线；后续每分钟可按最新行情继续运行。模拟盘与真钱账户完全隔离，不扣真钱、不产生真实交易。
          </p>
          <Button disabled={busy === 'open'} onClick={() => void openAccount()}>
            {busy === 'open' ? '正在开通并回放行情…' : '开通模拟盘'}
          </Button>
        </CardContent>
      </Card>
    )
  }

  const acc = state.account
  const lastRun = state.runs[0]
  const priceHistory = acc.priceHistory ?? []
  const priceChangePct =
    priceHistory.length >= 2 && priceHistory[0]! > 0
      ? ((priceHistory[priceHistory.length - 1]! - priceHistory[0]!) / priceHistory[0]!) * 100
      : 0
  const returns = priceHistory
    .slice(1)
    .map((v, i) => (priceHistory[i]! > 0 ? (v - priceHistory[i]!) / priceHistory[i]! : 0))
  const volatilityPct =
    returns.length > 1
      ? Math.sqrt(returns.reduce((sum, r) => sum + r * r, 0) / returns.length) * 100
      : 0
  const equityHistory = [...state.runs].reverse().map((run) => run.equityCents)
  if (equityHistory.length < 2) equityHistory.push(acc.equityCents)
  const sourceLabel = SOURCE_LABELS[acc.priceSource] || SOURCE_LABELS.simulated
  const sourceLive = acc.priceSource === 'binance_public' || acc.priceSource === 'gate_public'
  const positionValue = Math.max(0, acc.equityCents - acc.cashCents)
  const positionRatio = acc.equityCents > 0 ? (positionValue / acc.equityCents) * 100 : 0
  const cashRatio = acc.equityCents > 0 ? (acc.cashCents / acc.equityCents) * 100 : 100
  const signalLabel = SIGNAL_LABELS[acc.lastSignal || 'hold'] || '观望'
  const signMoney = (n: number) => `${n >= 0 ? '+' : ''}${fmtMoney(n)}`
  const runKind = (run: PaperRun) =>
    run.auto ? '自动' : (run.reason || '').startsWith('回放｜') ? '历史回放' : '手动'
  const cleanReason = (reason: string | null) => (reason || '').replace(/^回放｜/, '')

  const agents = [
    {
      role: '行情扫描员',
      icon: Radio,
      status: sourceLive ? '实时同步' : '离线兜底',
      detail: `BTC/USDT ${fmtPrice(acc.lastPriceCents)} · 近 1 小时 ${fmtPct(priceChangePct)}`,
    },
    {
      role: '风险评估员',
      icon: ShieldCheck,
      status: (lastRun?.reason || '').includes('止损') ? '触发风控' : '风控正常',
      detail: `近 1 小时波动率 ${volatilityPct.toFixed(2)}% · 止损 -2.0% / 止盈 +3.5% / 移动止盈 -1.5%`,
    },
    {
      role: '仓位管理员',
      icon: Wallet,
      status: acc.positionQtySats > 0 ? '持仓中' : '空仓待机',
      detail:
        acc.positionQtySats > 0
          ? `${fmtQty(acc.positionQtySats)} · 成本 ${fmtPrice(acc.avgCostCents)} · 仓位 ${positionRatio.toFixed(1)}%`
          : `可用模拟资金占比 ${cashRatio.toFixed(1)}%`,
    },
    {
      role: '策略执行员',
      icon: Zap,
      status: signalLabel,
      detail: cleanReason(acc.lastSignalReason) || '点击「让 AI 运行一轮」开始判断',
    },
    {
      role: '记录复盘员',
      icon: ClipboardList,
      status: `已记录 ${acc.runCount} 轮`,
      detail: `模拟成交 ${state.orders.length} 笔 · 手续费 ${fmtMoney(acc.feeCents)}`,
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-heading font-semibold">AI 自动化炒币 · 模拟盘</h2>
            <span
              className={`rounded-md px-2 py-0.5 text-label ${
                sourceLive
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                  : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
              }`}
            >
              {sourceLabel}
            </span>
          </div>
          <p className="text-body text-muted-foreground mt-1">
            多智能体交易驾驶舱：短均线（5 根）与长均线（20
            根）判断趋势，强弱指标过滤追高，动量确认买点；持仓后按 -2% 止损、+3.5% 止盈、回撤 1.5%
            移动止盈和均线破位离场。所有成交均为模拟，不涉及真钱。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => void runAction('refresh', load)}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            刷新
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={busy === 'reset'}
            onClick={() => void reset()}
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            重置
          </Button>
          <Button
            size="sm"
            variant={acc.autoEnabled ? 'default' : 'outline'}
            disabled={busy === 'auto'}
            onClick={() => void toggleAuto()}
          >
            {acc.autoEnabled ? '自动运行中（点击关闭）' : '开启自动运行'}
          </Button>
          <Button size="sm" disabled={busy === 'run'} onClick={() => void runOnce()}>
            {busy === 'run' ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="mr-1.5 h-3.5 w-3.5" />
            )}
            让 AI 运行一轮
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          ['模拟总权益', fmtMoney(acc.equityCents)],
          ['可用模拟资金', fmtMoney(acc.cashCents)],
          ['比特币模拟持仓', fmtQty(acc.positionQtySats)],
          ['已实现盈亏', signMoney(acc.realizedPnlCents)],
          ['浮动盈亏', signMoney(acc.unrealizedPnlCents)],
          ['累计收益率', fmtPct(acc.returnPct)],
        ].map(([label, value]) => (
          <Card key={label}>
            <CardContent className="p-4">
              <div className="text-label text-muted-foreground">{label}</div>
              <div className="mt-1.5 text-heading font-semibold tabular-nums">{value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold">AI 交易团队</div>
            <span className="text-label text-muted-foreground">
              {acc.runCount > 0
                ? `已完成 ${acc.runCount} 轮判断 · 最近一轮 ${fmtTime(lastRun?.createdAt || acc.lastRunAt || '')}`
                : '等待第一轮运行'}
            </span>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {agents.map((agent) => {
              const Icon = agent.icon
              return (
                <div key={agent.role} className="rounded-lg bg-muted/40 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-background text-muted-foreground">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="text-label font-medium">{agent.role}</span>
                    </div>
                    <span className="rounded-md bg-background px-1.5 py-0.5 text-label text-muted-foreground">
                      {agent.status}
                    </span>
                  </div>
                  <p className="mt-2 text-label text-muted-foreground break-words">
                    {agent.detail}
                  </p>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">行情与权益走势</span>
              <span className="text-label text-muted-foreground tabular-nums">
                模拟价 {fmtPrice(acc.lastPriceCents)} · 近 1 小时 {fmtPct(priceChangePct)}
              </span>
            </div>
            <div>
              <div className="text-label text-muted-foreground">
                BTC/USDT 模拟行情（最近 1 小时）
              </div>
              <Sparkline values={priceHistory} ariaLabel="模拟行情走势" emptyText="等待行情数据" />
            </div>
            <div>
              <div className="text-label text-muted-foreground">模拟总权益曲线</div>
              <Sparkline
                values={equityHistory}
                ariaLabel="模拟总权益走势"
                emptyText="运行一轮后显示权益曲线"
              />
            </div>
            <div className="text-label text-muted-foreground">
              已运行 {acc.runCount} 轮 · 最近判断：{signalLabel}
              {acc.lastSignalReason ? `（${cleanReason(acc.lastSignalReason)}）` : ''}
            </div>
            <div className="text-label text-muted-foreground">
              手续费累计 {fmtMoney(acc.feeCents)} · 持仓成本 {fmtPrice(acc.avgCostCents)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">当前模拟持仓</span>
              <span
                className={`rounded-md px-2 py-0.5 text-label ${signalBadgeClass(acc.lastSignal || 'hold')}`}
              >
                {acc.positionQtySats > 0 ? '持有多头' : '当前空仓'}
              </span>
            </div>
            {acc.positionQtySats > 0 ? (
              <div className="space-y-2 text-label">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">持仓数量</span>
                  <span className="font-medium tabular-nums">{fmtQty(acc.positionQtySats)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">平均成本 / 当前模拟价</span>
                  <span className="tabular-nums">
                    {fmtPrice(acc.avgCostCents)} / {fmtPrice(acc.lastPriceCents)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">持仓市值 / 仓位占比</span>
                  <span className="tabular-nums">
                    {fmtMoney(positionValue)} / {positionRatio.toFixed(1)}%
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">浮动盈亏</span>
                  <span
                    className={acc.unrealizedPnlCents >= 0 ? 'text-emerald-600' : 'text-red-600'}
                  >
                    {signMoney(acc.unrealizedPnlCents)}
                  </span>
                </div>
              </div>
            ) : (
              <p className="rounded-lg bg-muted/40 p-3 text-label text-muted-foreground">
                当前没有模拟持仓，AI 正在等待下一次趋势与动量共振的买入信号。可用模拟资金{' '}
                {fmtMoney(acc.cashCents)}。
              </p>
            )}
            <div className="rounded-lg bg-muted/40 p-3">
              <div className="text-label text-muted-foreground">本轮 AI 判断</div>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-md px-2 py-0.5 text-label ${signalBadgeClass(acc.lastSignal || 'hold')}`}
                >
                  {signalLabel}
                </span>
                <span className="text-label">
                  {cleanReason(acc.lastSignalReason) || '还没有运行记录'}
                </span>
              </div>
            </div>
            <div className="text-label text-muted-foreground">
              风控参数：止损 -2.0% / 止盈 +3.5% / 移动止盈 -1.5%，单次模拟买入使用可用资金的
              20%，手续费按成交额 0.1% 模拟扣除。
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-2 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">模拟成交记录</span>
            <span className="text-label text-muted-foreground">共 {state.orders.length} 笔</span>
          </div>
          {state.orders.length === 0 ? (
            <p className="text-label text-muted-foreground">
              还没有模拟成交，点击「让 AI 运行一轮」开始。
            </p>
          ) : (
            state.orders.slice(0, 20).map((o) => (
              <div
                key={o.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-line-divider py-2 text-label last:border-b-0"
              >
                <div>
                  <span
                    className={
                      o.side === 'buy' ? 'font-medium text-emerald-600' : 'font-medium text-red-600'
                    }
                  >
                    {SIGNAL_LABELS[o.side] || o.side}
                  </span>
                  <span className="ml-2 tabular-nums">
                    {fmtQty(o.qtySats)} @ {fmtPrice(o.priceCents)}
                  </span>
                  <div className="text-muted-foreground">
                    {fmtTime(o.createdAt)} · {cleanReason(o.reason)}
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div>{fmtMoney(o.amountCents)}</div>
                  <div className="text-muted-foreground">手续费 {fmtMoney(o.feeCents)}</div>
                  {o.side === 'sell' ? (
                    <div className={o.pnlCents >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                      {signMoney(o.pnlCents)}
                    </div>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-1 p-4">
          <div className="font-semibold">AI 运行记录</div>
          {state.runs.length === 0 ? (
            <p className="text-label text-muted-foreground">暂无运行记录。</p>
          ) : (
            state.runs.slice(0, 16).map((run) => (
              <div
                key={run.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-line-divider py-1.5 text-label last:border-b-0"
              >
                <span className="break-words">
                  {fmtTime(run.createdAt)} · {runKind(run)} ·{' '}
                  {SIGNAL_LABELS[run.signal] || run.signal} ·{' '}
                  {cleanReason(run.reason) || '无补充说明'}
                </span>
                <span className="text-muted-foreground tabular-nums">
                  权益 {fmtMoney(run.equityCents)}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}

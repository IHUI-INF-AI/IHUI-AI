// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Loader2, Play, RefreshCw, RotateCcw } from 'lucide-react'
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

const fmtMoney = (cents: number) => `${(cents / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} 模拟 USDT`
const fmtPrice = (cents: number) => `$${(cents / 100).toLocaleString('zh-CN', { maximumFractionDigits: 2 })}`
const fmtQty = (sats: number) => `${(sats / 1e8).toFixed(6)} BTC`
const SIGNAL_LABELS: Record<string, string> = { buy: '模拟买入', sell: '模拟卖出', hold: '观望' }

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = Math.max(1, max - min)
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * 300
      const y = 80 - ((v - min) / span) * 70
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  const rising = values[values.length - 1]! >= values[0]!
  return (
    <svg viewBox="0 0 300 90" className="h-24 w-full" preserveAspectRatio="none" role="img" aria-label="模拟行情走势">
      <polyline
        fill="none"
        stroke={rising ? '#10b981' : '#ef4444'}
        strokeWidth="2"
        points={points}
      />
    </svg>
  )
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
    runAction(
      'open',
      async () => {
        const r = await fetchApi('/api/paper-trading/open', { method: 'POST' })
        if (!r.success) throw new Error(r.error || '开通模拟盘失败')
      },
      '模拟盘已开通，已发放 100,000.00 模拟 USDT',
    )

  const runOnce = () =>
    runAction(
      'run',
      async () => {
        const r = await fetchApi<{ skipped: boolean; decision?: { signal: string; reason: string } }>(
          '/api/paper-trading/run',
          { method: 'POST' },
        )
        if (!r.success) throw new Error(r.error || '运行模拟盘失败')
        toast.success(r.data.decision?.reason || 'AI 已完成一轮模拟运行')
      },
    )

  const toggleAuto = () => {
    const next = !state?.account?.autoEnabled
    return runAction('auto', async () => {
      const r = await fetchApi('/api/paper-trading/settings', {
        method: 'PATCH',
        body: JSON.stringify({ autoEnabled: next }),
      })
      if (!r.success) throw new Error(r.error || '保存自动运行设置失败')
    }, next ? '已开启自动运行：每分钟由 AI 模拟运行一轮' : '已关闭自动运行')
  }

  const reset = () =>
    runAction('reset', async () => {
      if (!window.confirm('确定重置模拟盘吗？所有模拟持仓和记录会清空，模拟资金恢复到 100,000.00。')) return
      const r = await fetchApi('/api/paper-trading/reset', { method: 'POST' })
      if (!r.success) throw new Error(r.error || '重置模拟盘失败')
    }, '模拟盘已重置')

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
            先开通模拟盘，系统发放 100,000.00 虚拟演示资金，由 AI 趋势策略自动模拟买卖并记录每一轮判断。
            模拟盘与真钱账户完全隔离，不扣真钱、不产生真实交易。
          </p>
          <Button disabled={busy === 'open'} onClick={() => void openAccount()}>
            {busy === 'open' ? '正在开通…' : '开通模拟盘'}
          </Button>
        </CardContent>
      </Card>
    )
  }

  const acc = state.account
  const sign = (n: number) => `${n >= 0 ? '+' : ''}${fmtMoney(n)}`

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-heading font-semibold">AI 自动化炒币 · 模拟盘</h2>
          <p className="text-body text-muted-foreground mt-1">
            策略：双均线趋势跟随 + 20% 仓位 + 10% 止盈 / -5% 止损；当前使用模拟行情（非真实交易所报价），不涉及真钱。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => void runAction('refresh', load)}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            刷新
          </Button>
          <Button variant="outline" size="sm" disabled={busy === 'reset'} onClick={() => void reset()}>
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
            {busy === 'run' ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Play className="mr-1.5 h-3.5 w-3.5" />}
            让 AI 运行一轮
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          ['模拟总权益', fmtMoney(acc.equityCents)],
          ['可用模拟资金', fmtMoney(acc.cashCents)],
          ['BTC 模拟持仓', fmtQty(acc.positionQtySats)],
          ['已实现盈亏', sign(acc.realizedPnlCents)],
          ['浮动盈亏', sign(acc.unrealizedPnlCents)],
          ['累计收益率', `${acc.returnPct >= 0 ? '+' : ''}${acc.returnPct.toFixed(2)}%`],
        ].map(([label, value]) => (
          <Card key={label}>
            <CardContent className="p-4">
              <div className="text-label text-muted-foreground">{label}</div>
              <div className="mt-1.5 text-xl font-semibold tabular-nums">{value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-2 p-4">
            <div className="flex items-center justify-between">
              <span className="font-semibold">模拟行情走势</span>
              <span className="text-label text-muted-foreground">模拟价 {fmtPrice(acc.lastPriceCents)}</span>
            </div>
            <Sparkline values={acc.priceHistory} />
            <div className="text-label text-muted-foreground">
              已运行 {acc.runCount} 轮 · 最近一轮判断：{SIGNAL_LABELS[acc.lastSignal || 'hold'] || '观望'}
              {acc.lastSignalReason ? `（${acc.lastSignalReason}）` : ''}
            </div>
            <div className="text-label text-muted-foreground">
              手续费累计 {fmtMoney(acc.feeCents)} · 模拟持仓成本 {fmtPrice(acc.avgCostCents)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-2 p-4">
            <div className="font-semibold">策略说明</div>
            <ul className="list-disc space-y-1 pl-4 text-body text-muted-foreground">
              <li>空仓时：短期均线上穿长期均线，模拟买入可用资金的 20%。</li>
              <li>持仓时：下穿均线、亏损达 5% 或盈利达 8%，AI 模拟清仓。</li>
              <li>手续费按成交额 0.1% 模拟扣除；所有成交均标记为模拟。</li>
              <li>后续接入真实交易所前，需你提供交易所账号授权并另行确认实盘开关。</li>
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-2 p-4">
          <div className="font-semibold">模拟成交记录</div>
          {state.orders.length === 0 ? (
            <p className="text-label text-muted-foreground">还没有模拟成交，点击「让 AI 运行一轮」开始。</p>
          ) : (
            state.orders.slice(0, 12).map((o) => (
              <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line-divider py-2 text-label last:border-b-0">
                <div>
                  <span className={o.side === 'buy' ? 'font-medium text-emerald-600' : 'font-medium text-red-600'}>
                    {o.side === 'buy' ? '模拟买入' : '模拟卖出'}
                  </span>
                  <span className="ml-2">{fmtQty(o.qtySats)} @ {fmtPrice(o.priceCents)}</span>
                  <div className="text-muted-foreground">{o.reason || o.createdAt.slice(0, 16).replace('T', ' ')}</div>
                </div>
                <div className="text-right">
                  <div>{fmtMoney(o.amountCents)}</div>
                  {o.side === 'sell' ? (
                    <div className={o.pnlCents >= 0 ? 'text-emerald-600' : 'text-red-600'}>{sign(o.pnlCents)}</div>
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
            state.runs.slice(0, 10).map((run) => (
              <div key={run.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line-divider py-1.5 text-label last:border-b-0">
                <span>
                  {run.createdAt.slice(0, 16).replace('T', ' ')} · {run.auto ? '自动' : '手动'} · {SIGNAL_LABELS[run.signal] || run.signal}
                  {run.reason ? ` · ${run.reason}` : ''}
                </span>
                <span className="text-muted-foreground">权益 {fmtMoney(run.equityCents)}</span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

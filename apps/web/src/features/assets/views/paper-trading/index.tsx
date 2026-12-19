// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Loader2, Maximize2, Minimize2, Play, RefreshCw, RotateCcw } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { useToast } from '@/hooks/use-toast'
import { QuantBigScreen } from './big-screen'
import { SOURCE_LABELS, type PaperAccount, type PaperState } from './types'

export default function PaperTradingView() {
  const toast = useToast()
  const [state, setState] = React.useState<PaperState | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState('')
  const [expanded, setExpanded] = React.useState(false)
  const [syncedAt, setSyncedAt] = React.useState('')

  const load = React.useCallback(async () => {
    const r = await fetchApi<PaperState>('/api/paper-trading/account')
    if (!r.success) throw new Error(r.error || '加载模拟盘失败')
    setState(r.data)
    setSyncedAt(
      new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }),
    )
  }, [])

  React.useEffect(() => {
    setLoading(true)
    load()
      .catch((e) => toast.error(e instanceof Error ? e.message : '加载模拟盘失败'))
      .finally(() => setLoading(false))
  }, [load])

  const opened = Boolean(state?.opened)
  React.useEffect(() => {
    if (!opened) return
    const refresh = () => {
      load().catch(() => {})
    }
    const timer = window.setInterval(refresh, 15_000)
    const onVisibilityChange = () => {
      if (!document.hidden) refresh()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [opened, load])

  React.useEffect(() => {
    if (!expanded) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false)
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [expanded])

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
      toast.success(`模拟盘已开通并开启自动托管，已发放 100,000.00 模拟 USDT；${source} 回放已就绪`)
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
      next ? '已开启自动托管：后台会持续自动运行，只有你点击停止才会停' : '已停止自动托管',
    )
  }

  const reset = () =>
    runAction(
      'reset',
      async () => {
        if (
          !window.confirm(
            '确定重置模拟盘吗？所有模拟持仓和记录会清空，并重新用最近约 41 天（1000 根 1 小时）真实行情回放，模拟资金恢复到 100,000.00。',
          )
        )
          return
        const r = await fetchApi('/api/paper-trading/reset', { method: 'POST' })
        if (!r.success) throw new Error(r.error || '重置模拟盘失败')
      },
      '模拟盘已重置，并已按最新 1 小时行情重新回放',
    )

  if (loading && !state) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>正在加载 AI 量化模拟盘…</span>
      </div>
    )
  }

  if (!state?.opened || !state.account) {
    return (
      <Card>
        <CardContent className="space-y-4 p-6 text-center">
          <h2 className="text-heading font-semibold">量化交易大屏 · AI 自动化炒币模拟盘</h2>
          <p className="text-body text-muted-foreground mx-auto max-w-2xl">
            开通后系统发放 100,000.00 虚拟演示资金，并立即开启后台自动托管；同时自动用最近约 41
            天（1000 根 1 小时）的真实 BTC/USDT
            公共行情回放开源经典「双均线趋势动量」策略：快慢趋势线金叉入场，强弱指标过滤追高，
            波动率动态止损、止盈和移动止盈；并在同一段行情里对比买入持有、超级趋势和布林带均值回归。
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 text-label text-muted-foreground">
            <span className="rounded-md bg-muted px-2 py-1">约 41 天真实 1 小时行情</span>
            <span className="rounded-md bg-muted px-2 py-1">多策略同场实测对比</span>
            <span className="rounded-md bg-muted px-2 py-1">模拟盘与真钱完全隔离</span>
          </div>
          <Button disabled={busy === 'open'} onClick={() => void openAccount()}>
            {busy === 'open' ? '正在开通并回放行情…' : '开通并开启自动托管'}
          </Button>
        </CardContent>
      </Card>
    )
  }

  const acc = state.account
  const sourceLabel = SOURCE_LABELS[acc.priceSource] || SOURCE_LABELS.simulated || '离线模拟行情'
  const sourceLive = acc.priceSource === 'binance_public' || acc.priceSource === 'gate_public'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-heading font-semibold">AI 自动化炒币 · 量化交易大屏</h2>
            <span
              className={`rounded-md px-2 py-0.5 text-label ${
                sourceLive
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                  : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
              }`}
            >
              {sourceLabel}
            </span>
            <span className="rounded-md bg-muted px-2 py-0.5 text-label text-muted-foreground">
              仅模拟 · 与真钱隔离
            </span>
          </div>
          <p className="text-body text-muted-foreground mt-1 max-w-4xl">
            使用真实公共 1 小时 K 线回放开源经典双均线趋势动量策略，叠加波动率动态止损止盈，
            并在同一段行情里对比买入持有、超级趋势与布林带均值回归；所有成交均为模拟，不涉及真钱。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setExpanded((value) => !value)}>
            {expanded ? (
              <Minimize2 className="mr-1.5 h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="mr-1.5 h-3.5 w-3.5" />
            )}
            {expanded ? '退出全屏' : '全屏展示'}
          </Button>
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
            {acc.autoEnabled ? '自动托管中（点击停止）' : '开启自动托管'}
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

      <div
        className={`rounded-lg px-3 py-2 text-label ${
          acc.autoEnabled
            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
            : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
        }`}
      >
        {acc.autoEnabled
          ? '自动托管运行中：后台每分钟持续自动判断，关闭页面、重启服务或重新部署都不会停；只有你点击「停止」才会停。'
          : '自动托管已停止：点击「开启自动托管」后，后台会持续自动运行，直到你手动停止。'}
      </div>

      <QuantBigScreen
        account={acc}
        orders={state.orders}
        runs={state.runs}
        analytics={state.analytics}
        sourceLabel={sourceLabel}
        sourceLive={sourceLive}
        expanded={expanded}
        syncedAt={syncedAt}
        onToggleExpanded={() => setExpanded((value) => !value)}
      />
    </div>
  )
}

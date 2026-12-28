// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import Link from 'next/link'
import { ArrowLeft, MoreHorizontal, Play, RefreshCw, RotateCcw, Square } from 'lucide-react'
import { Maximize2, Minimize2 } from '@/components/icons/lucide-safe'
import { Loading, Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { WorkspaceFrame, WorkspaceToolbar } from '@/components/layout/workspace-frame'
import { useToast } from '@/hooks/use-toast'
import { useConfirm } from '@/hooks/use-confirm'
import { Tooltip } from '@/components/feedback'
import { QuantBigScreen } from './big-screen'
import { CyberSparkIcon } from './cyber-icons'
import { SOURCE_LABELS, type PaperAccount, type PaperState } from './types'

const ICON_BUTTON_TONE =
  'bg-white/[0.06] text-slate-300 transition-colors hover:bg-white/[0.12] hover:text-slate-50 disabled:opacity-50'

export default function PaperTradingView() {
  const toast = useToast()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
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
      .catch((e) => toast.error(toFriendlyOr(e, '加载模拟盘失败')))
      .finally(() => setLoading(false))
  }, [load])

  const opened = Boolean(state?.opened)
  React.useEffect(() => {
    if (!opened) return
    const refresh = () => {
      load().catch(() => {})
    }
    const timer = window.setInterval(refresh, 6_000)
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
      toast.error(toFriendlyOr(e, '操作失败，请稍后重试'))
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
        const ok = await confirm({
          title: '确定重置模拟盘吗？',
          description:
            '所有模拟持仓和记录会清空，并重新用最近约 41 天（1000 根 1 小时）真实行情回放，模拟资金恢复到 100,000.00。',
          variant: 'destructive',
        })
        if (!ok) return
        const r = await fetchApi('/api/paper-trading/reset', { method: 'POST' })
        if (!r.success) throw new Error(r.error || '重置模拟盘失败')
      },
      '模拟盘已重置，并已按最新 1 小时行情重新回放',
    )

  if (loading && !state) {
    return (
      <div className="space-y-2">
        <Link
          href="/assets"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 px-1 text-label"
        >
          <ArrowLeft className="h-4 w-4" />
          返回资产
        </Link>
        <div className="text-muted-foreground flex items-center justify-center gap-2 py-16">
          <Loading iconOnly size="md" className="h-4 w-4" />
          <span>正在加载 AI 量化模拟盘…</span>
        </div>
      </div>
    )
  }

  if (!state?.opened || !state.account) {
    return (
      <div className="space-y-2">
        <Link
          href="/assets"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 px-1 text-label"
        >
          <ArrowLeft className="h-4 w-4" />
          返回资产
        </Link>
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
      </div>
    )
  }

  const acc = state.account
  const sourceLabel = SOURCE_LABELS[acc.priceSource] || SOURCE_LABELS.simulated || '离线模拟行情'
  const sourceLive = acc.priceSource === 'binance_public' || acc.priceSource === 'gate_public'
  const autoTitle = acc.autoEnabled
    ? '自动托管中（点击停止）：后台每分钟持续自动判断，关闭页面、重启服务或重新部署都不会停；只有你点击「停止」才会停。'
    : '开启自动托管：后台每分钟持续自动判断，直到你手动停止。'

  return (
    <>
      <WorkspaceFrame className="rounded-xl bg-[#07111f] text-slate-100">
        <WorkspaceToolbar
          className="quant-workspace-header border-b-2 border-line-inverse py-2"
          leading={
            <>
              <Tooltip content="返回资产总览">
                <Button asChild variant="bare" size="icon-2xs" className={ICON_BUTTON_TONE}>
                  <Link href="/assets" aria-label="返回资产总览">
                    <ArrowLeft className="h-4 w-4" />
                  </Link>
                </Button>
              </Tooltip>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-cyan-400/10 text-cyan-300">
                <CyberSparkIcon className="h-4 w-4" />
              </span>
              <span className="truncate section-title-sm text-slate-50">AI 量化交易大屏</span>
              <span className="flex shrink-0 items-center gap-1.5 text-label text-slate-400">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    acc.autoEnabled ? 'quant-live-live-dot bg-emerald-300' : 'bg-amber-300'
                  }`}
                />
                {acc.autoEnabled ? '自动托管中' : '托管已停止'}
              </span>
              <span className="quant-workspace-source shrink-0 text-label text-slate-500">
                · 仅模拟 · {sourceLabel}
              </span>
            </>
          }
          actions={
            <div className="flex items-center gap-1">
              <Tooltip content={expanded ? '退出全屏' : '全屏展示'}>
                <Button
                  variant="bare"
                  size="icon-2xs"
                  className={ICON_BUTTON_TONE}
                  onClick={() => setExpanded((value) => !value)}
                  aria-label={expanded ? '退出全屏' : '全屏展示'}
                >
                  {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </Button>
              </Tooltip>
              <Tooltip content="刷新">
                <Button
                  variant="bare"
                  size="icon-2xs"
                  className={ICON_BUTTON_TONE}
                  onClick={() => void runAction('refresh', load)}
                  aria-label="刷新"
                >
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </Tooltip>
              <Tooltip content="立即运行一轮">
                <span className="inline-flex">
                  <Button
                    variant="bare"
                    size="icon-2xs"
                    className={ICON_BUTTON_TONE}
                    disabled={busy === 'run'}
                    onClick={() => void runOnce()}
                    aria-label="立即运行一轮"
                  >
                    {busy === 'run' ? (
                      <Loading iconOnly size="md" className="h-4 w-4" />
                    ) : (
                      <Play className="h-4 w-4" />
                    )}
                  </Button>
                </span>
              </Tooltip>
              <Tooltip content={autoTitle}>
                <span className="inline-flex">
                  <Button
                    variant="bare"
                    type="button"
                    disabled={busy === 'auto'}
                    onClick={() => void toggleAuto()}
                    aria-label={autoTitle}
                    className={`flex h-7 items-center gap-1.5 rounded-md px-2.5 text-label font-medium transition-colors disabled:opacity-50 ${
                      acc.autoEnabled
                        ? 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                        : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                    }`}
                  >
                    {acc.autoEnabled ? (
                      <Square className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    {acc.autoEnabled ? '停止托管' : '开启托管'}
                  </Button>
                </span>
              </Tooltip>
              <details className="relative">
                <Tooltip content="更多操作">
                  <Button asChild variant="bare" size="icon-2xs" className={ICON_BUTTON_TONE}>
                    <summary
                      className="list-none cursor-pointer [&::-webkit-details-marker]:hidden"
                      aria-label="更多操作"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </summary>
                  </Button>
                </Tooltip>
                <div className="absolute right-0 z-popover mt-1 w-36 rounded-lg border border-line-inverse bg-[#0b1727] p-1 shadow-elevation-xl">
                  <Button
                    variant="bare"
                    type="button"
                    disabled={busy === 'reset'}
                    onClick={(event) => {
                      const details = event.currentTarget.closest('details')
                      if (details) details.open = false
                      void reset()
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-label text-rose-300 hover:bg-white/[0.06] disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    重置模拟盘
                  </Button>
                </div>
              </details>
            </div>
          }
        />

        <QuantBigScreen
          account={acc}
          orders={state.orders}
          runs={state.runs}
          analytics={state.analytics}
          sourceLabel={sourceLabel}
          sourceLive={sourceLive}
          expanded={expanded}
          syncedAt={syncedAt}
          scheduler={state.scheduler}
          fx={state.fx}
          onToggleExpanded={() => setExpanded((value) => !value)}
        />
      </WorkspaceFrame>
      <ConfirmDialogRenderer />
    </>
  )
}

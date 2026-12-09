// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 总管 · 团队运行面板(2026-12-07 立)。
// 总管在对话里派出去的并行/流水线/辩论/投票等团队任务，统一在这里看结果与失败原因。
// 数据源 = GET /api/subagents/all(全量派单,含终态,新→旧) + GET /api/subagents/stats。
// 这里只做读与回看，发起仍由总管在对话里调用 agent_ops 完成，避免两套派单入口。

'use client'

import * as React from 'react'
import { AlertCircle, ArrowLeft, RefreshCw, UsersRound } from 'lucide-react'
import {
  cancelSubagentDispatch,
  getAllSubagentDispatches,
  getSubagentStats,
  resumeSubagentDispatch,
  type SubagentDispatch,
  type SubagentGlobalStats,
} from '@ihui/api-client'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { useSmartPoll } from './master-poll'

type StatusFilter = 'all' | 'running' | 'completed' | 'failed'

const FILTERS: ReadonlyArray<{ key: StatusFilter; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'running', label: '在跑' },
  { key: 'completed', label: '已完成' },
  { key: 'failed', label: '失败' },
]

const RUNNING_STATUS = new Set(['pending', 'running', 'paused', 'queued'])
const FAILED_STATUS = new Set(['failed', 'cancelled', 'interrupted', 'quota_exceeded', 'preempted'])

const STATUS_DOT: Record<string, string> = {
  pending: 'bg-master-gold',
  running: 'bg-master-gold',
  paused: 'bg-master-gold',
  queued: 'bg-master-gold',
  completed: 'bg-master-green',
  failed: 'bg-master-red',
  cancelled: 'bg-master-ink-faint',
  interrupted: 'bg-master-red',
  quota_exceeded: 'bg-master-red',
  preempted: 'bg-master-ink-faint',
}

const STATUS_LABEL: Record<string, string> = {
  pending: '排队',
  running: '在跑',
  paused: '暂停',
  queued: '排队等槽位',
  completed: '已完成',
  failed: '失败',
  cancelled: '已取消',
  interrupted: '重启中断',
  quota_exceeded: '超配额',
  preempted: '被抢占',
}

const TIME_FORMAT = new Intl.DateTimeFormat('zh-CN', {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

function formatTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : TIME_FORMAT.format(date)
}

function matchesFilter(dispatch: SubagentDispatch, filter: StatusFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'running') return RUNNING_STATUS.has(dispatch.status)
  if (filter === 'completed') return dispatch.status === 'completed'
  return FAILED_STATUS.has(dispatch.status)
}

export function MasterTeamRunsPanel() {
  const [dispatches, setDispatches] = React.useState<SubagentDispatch[]>([])
  const [stats, setStats] = React.useState<SubagentGlobalStats | null>(null)
  const [filter, setFilter] = React.useState<StatusFilter>('all')
  const [selected, setSelected] = React.useState<SubagentDispatch | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [actionError, setActionError] = React.useState('')
  const [confirmCancel, setConfirmCancel] = React.useState<SubagentDispatch | null>(null)

  const refresh = React.useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const [all, global] = await Promise.all([
        getAllSubagentDispatches({ limit: 60 }),
        getSubagentStats().catch(() => null),
      ])
      const rows = all.dispatches ?? []
      setDispatches(rows)
      // 详情页开着的时候停止/继续，卡片必须跟着换成新状态，不能停在旧快照上。
      setSelected((prev) => (prev ? (rows.find((row) => row.id === prev.id) ?? prev) : null))
      setStats(global)
      // 轮询成功就把上一轮的手动错误收掉，不让人一直看着已经恢复的报错。
      setError('')
    } catch (cause) {
      // 轮询失败不打扰已经看到的结果；手动刷新才把错误摆到台面上。
      if (!silent) setError((cause as Error).message || '团队运行暂时读不到')
    } finally {
      setLoading(false)
    }
  }, [])

  // 有任务在跑时 2.5 秒一拍，全静止后 12 秒一拍；页面隐藏时自动停。
  useSmartPoll(() => refresh(true), {
    active: dispatches.some((dispatch) => RUNNING_STATUS.has(dispatch.status)),
  })

  async function stopDispatch(dispatch: SubagentDispatch) {
    setBusyId(dispatch.id)
    setActionError('')
    try {
      await cancelSubagentDispatch(dispatch.id)
      setConfirmCancel(null)
      await refresh()
    } catch (cause) {
      setActionError((cause as Error).message || '停止失败，任务可能已经结束')
    } finally {
      setBusyId(null)
    }
  }

  async function continueDispatch(dispatch: SubagentDispatch) {
    setBusyId(dispatch.id)
    setActionError('')
    try {
      await resumeSubagentDispatch(dispatch.id)
      await refresh()
    } catch (cause) {
      setActionError((cause as Error).message || '这条任务没有可用的检查点，无法继续')
    } finally {
      setBusyId(null)
    }
  }

  const filtered = React.useMemo(
    () => dispatches.filter((dispatch) => matchesFilter(dispatch, filter)),
    [dispatches, filter],
  )

  if (selected) {
    return (
      <div className="flex h-full min-h-0 flex-col overflow-auto">
        <div className="flex shrink-0 items-center gap-2 px-4 py-3">
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-size-label text-master-ink-muted transition hover:bg-master-soft-4 hover:text-master-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回团队运行
          </button>
        </div>
        <div className="flex flex-col gap-3 px-4 pb-5">
          <div className="rounded-lg border border-master-soft-4 bg-master-canvas p-4">
            <div className="flex items-start gap-2">
              <span
                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                  STATUS_DOT[selected.status] ?? 'bg-master-ink-faint'
                }`}
              />
              <div className="min-w-0">
                <p className="text-size-strong leading-6 text-master-ink">{selected.goal}</p>
                <p className="mt-1 text-size-label text-master-ink-subtle">
                  {STATUS_LABEL[selected.status] ?? selected.status}
                  {selected.agentRole ? ` · ${selected.agentRole}` : ''}
                  {selected.orchestration ? ` · ${selected.orchestration}` : ''}
                  {` · ${formatTime(selected.createdAt)}`}
                </p>
              </div>
            </div>
            {selected.result && (
              <p className="mt-3 whitespace-pre-wrap break-words rounded-md bg-master-soft-2 p-3 text-size-label leading-6 text-master-ink-muted">
                {selected.result}
              </p>
            )}
            {selected.errorMessage && (
              <p className="mt-3 whitespace-pre-wrap break-words rounded-md bg-master-soft-2 p-3 text-size-label leading-6 text-master-red">
                {selected.errorMessage}
              </p>
            )}
          </div>
          {selected.metrics && (
            <div className="grid grid-cols-2 gap-2 text-size-label text-master-ink-subtle">
              <span>Token：{selected.metrics.totalTokens ?? '未判定'}</span>
              <span>已耗时：{Math.round((selected.metrics.elapsedMs ?? 0) / 1000)} 秒</span>
              <span>步骤：{selected.metrics.steps?.length ?? 0}</span>
              <span>工具调用：{selected.metrics.toolCalls ?? '未判定'}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {RUNNING_STATUS.has(selected.status) && (
              <button
                type="button"
                disabled={busyId === selected.id}
                onClick={() => {
                  setActionError('')
                  setConfirmCancel(selected)
                }}
                className="inline-flex h-8 items-center rounded-md border border-master-line-3 bg-master-canvas px-3 text-size-label text-master-red transition hover:bg-master-soft-2 disabled:opacity-50"
              >
                停止这个任务
              </button>
            )}
            {FAILED_STATUS.has(selected.status) && (
              <button
                type="button"
                disabled={busyId === selected.id}
                onClick={() => void continueDispatch(selected)}
                className="inline-flex h-8 items-center rounded-md border border-master-line-3 bg-master-canvas px-3 text-size-label text-master-ink transition hover:bg-master-soft-2 disabled:opacity-50"
              >
                {busyId === selected.id ? '正在继续…' : '从检查点继续'}
              </button>
            )}
            {actionError && (
              <p className="min-w-0 flex-1 text-size-label text-master-red">{actionError}</p>
            )}
          </div>
        </div>
        <ConfirmDialog
          open={Boolean(confirmCancel)}
          title="停止这个任务？"
          description={
            confirmCancel
              ? `「${confirmCancel.goal}」会立即停下，已完成的步骤与产物保留。`
              : undefined
          }
          confirmText="停止"
          variant="destructive"
          onCancel={() => setConfirmCancel(null)}
          onConfirm={() => {
            if (confirmCancel) void stopDispatch(confirmCancel)
          }}
        />
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div className="flex items-center gap-2 text-size-strong font-medium text-master-ink">
          <UsersRound className="h-4 w-4 text-master-ink-muted" />
          团队运行
        </div>
        <div className="flex items-center gap-1 text-size-label text-master-ink-subtle">
          {stats && (
            <span>
              在跑 {stats.active} · 完成 {stats.completed} · 失败 {stats.failed}
            </span>
          )}
          <button
            type="button"
            onClick={() => void refresh()}
            aria-label="刷新团队运行"
            className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted transition hover:bg-master-soft-4 hover:text-master-ink"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1 px-4 pb-2 text-size-label">
        {FILTERS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilter(item.key)}
            aria-pressed={filter === item.key}
            className={`rounded-md px-2.5 py-1 transition ${
              filter === item.key
                ? 'bg-master-ink font-medium text-master-ink-foreground'
                : 'text-master-ink-muted hover:bg-master-soft-2 hover:text-master-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-4 pb-4">
        {error && (
          <div className="mb-2 flex items-start gap-2 rounded-md border border-master-soft-4 bg-master-soft-2 p-3 text-size-label text-master-red">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="min-w-0 flex-1">{error}</span>
            <button type="button" onClick={() => void refresh()} className="shrink-0 underline">
              重试
            </button>
          </div>
        )}

        {loading && dispatches.length === 0 && !error && (
          <p className="mt-8 text-center text-size-label text-master-ink-faint">正在读团队运行…</p>
        )}

        {!loading && filtered.length === 0 && !error && (
          <div className="mt-8 rounded-lg border border-dashed border-master-soft-4 px-4 py-8 text-center">
            <p className="text-size-label text-master-ink-muted">总管还没派过团队任务。</p>
            <p className="mt-1 text-size-label text-master-ink-faint">
              在对话里说“让三个智能体并行做这件事”，发起后就会出现在这里。
            </p>
          </div>
        )}

        <ul className="space-y-1">
          {filtered.map((dispatch) => (
            <li key={dispatch.id}>
              <button
                type="button"
                onClick={() => setSelected(dispatch)}
                className="flex w-full items-start gap-2 rounded-md px-2 py-2 text-left transition hover:bg-master-soft-2"
              >
                <span
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                    STATUS_DOT[dispatch.status] ?? 'bg-master-ink-faint'
                  }`}
                />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-size-label leading-5 text-master-ink">
                    {dispatch.goal}
                  </span>
                  <span className="mt-0.5 block text-size-body-sm text-master-ink-subtle">
                    {STATUS_LABEL[dispatch.status] ?? dispatch.status}
                    {dispatch.agentRole ? ` · ${dispatch.agentRole}` : ''}
                    {dispatch.orchestration ? ` · ${dispatch.orchestration}` : ''}
                    {` · ${formatTime(dispatch.createdAt)}`}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

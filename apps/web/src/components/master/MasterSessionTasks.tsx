// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 对话内任务坞（2026-12-05 立）。
 *
 * 总管派活之后，进度不再只活在「我的任务」页：输入框上方常驻一条，
 * 展开就能暂停/继续/看日志，不用离开对话去找。
 *
 * 全部复用现成接口，不新开后端、不复制执行逻辑：
 *  - GET  /api/agent-registry/runs?sessionId=…     运行账本（按本次总管会话收口）
 *  - POST /api/master/runs/{id}/pause|resume       与「精确控制」同一控制面
 *  - GET  /api/agent-registry/runs/{id}/logs       执行明细
 *
 * 只展示顶层任务（有 parentRunId 的子 run 归父任务，避免一条任务拆成十几行）。
 */

import * as React from 'react'
import { Activity, ChevronDown, FileText, Pause, Play } from 'lucide-react'
import { ACTIVE_RUN_STATUSES } from '@ihui/shared'

import { cn } from '@/lib/utils'
import type { MasterRunLogItem, MasterRunView } from './master-types'
import { masterStatusLabel, masterStatusStyle, stripInternalIds } from './master-utils'

const POLL_MS = 8_000
const ACTIVE_STATUSES: ReadonlySet<string> = new Set(ACTIVE_RUN_STATUSES)

interface ApiBody<T> {
  code: number
  message?: string
  data?: T
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(init?.headers ?? {}),
    },
  })
  const body = (await response.json().catch(() => ({}))) as ApiBody<T>
  if (!response.ok || body.code !== 0 || body.data === undefined) {
    throw new Error(body.message || '请求失败')
  }
  return body.data
}

function clockOf(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit' }).format(date)
}

function titleOf(run: MasterRunView): string {
  const text = stripInternalIds(run.goal || run.definitionName || '')
  return text || '未命名任务'
}

export interface MasterSessionTasksProps {
  /** 当前总管会话；为空（还没建会话）时不占位置。 */
  sessionId?: string
  className?: string
}

export function MasterSessionTasks({ sessionId, className }: MasterSessionTasksProps) {
  const [runs, setRuns] = React.useState<MasterRunView[] | null>(null)
  const [expanded, setExpanded] = React.useState(false)
  const [openLogsFor, setOpenLogsFor] = React.useState<string | null>(null)
  const [logs, setLogs] = React.useState<
    Record<string, { items: MasterRunLogItem[]; error?: string }>
  >({})
  const [busy, setBusy] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState('')

  const load = React.useCallback(async () => {
    if (!sessionId) return
    try {
      const data = await api<{ items?: MasterRunView[] }>(
        `/api/agent-registry/runs?sessionId=${encodeURIComponent(sessionId)}&limit=50&excludeHidden=1`,
      )
      const items = (data.items ?? [])
        .filter((run) => !run.parentRunId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      setRuns(items)
    } catch {
      // 首轮取不到就保持 null（整条不渲染）；已有数据时保持上一轮，不闪空。
      // 成功返回空 items 才代表「确实没有任务」。
    }
  }, [sessionId])

  React.useEffect(() => {
    setRuns(null)
    setOpenLogsFor(null)
    setLogs({})
    setNotice('')
    if (!sessionId) return
    let timer: number | undefined
    const start = () => {
      if (timer !== undefined) return
      void load()
      timer = window.setInterval(() => void load(), POLL_MS)
    }
    const stop = () => {
      if (timer === undefined) return
      window.clearInterval(timer)
      timer = undefined
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') start()
      else stop()
    }
    start()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [sessionId, load])

  React.useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 3200)
    return () => window.clearTimeout(timer)
  }, [notice])

  async function control(runId: string, action: 'pause' | 'resume') {
    setBusy(`${runId}:${action}`)
    try {
      await api(`/api/master/runs/${encodeURIComponent(runId)}/${action}`, { method: 'POST' })
      setNotice(action === 'pause' ? '已发出暂停请求，会在下一个检查点停下' : '已发出继续请求')
      await load()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : '操作失败')
    } finally {
      setBusy(null)
    }
  }

  async function toggleLogs(runId: string) {
    if (openLogsFor === runId) {
      setOpenLogsFor(null)
      return
    }
    setOpenLogsFor(runId)
    if (logs[runId]) return
    try {
      const data = await api<{ items?: MasterRunLogItem[] }>(
        `/api/agent-registry/runs/${encodeURIComponent(runId)}/logs`,
      )
      setLogs((prev) => ({ ...prev, [runId]: { items: data.items ?? [] } }))
    } catch {
      setLogs((prev) => ({ ...prev, [runId]: { items: [], error: '日志没读到' } }))
    }
  }

  if (!runs || runs.length === 0) return null

  const active = runs.filter((run) => ACTIVE_STATUSES.has(run.status)).length
  const latest = runs[0]

  return (
    <div className={cn('px-4 pb-1.5', className)}>
      <div className="flex items-center justify-between gap-2 rounded-lg border border-master-soft-4 bg-master-canvas px-2.5 py-1.5">
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="inline-flex min-w-0 items-center gap-1.5 text-size-caption leading-none text-master-ink-muted transition-colors hover:text-master-ink"
        >
          <Activity className="h-3 w-3 shrink-0 text-master-gold" aria-hidden />
          <span className="truncate">{runs.length} 个任务</span>
          {active > 0 && <span className="shrink-0 text-master-gold">{active} 个在跑</span>}
          <ChevronDown
            className={cn('h-3 w-3 shrink-0 transition-transform', expanded && 'rotate-180')}
            aria-hidden
          />
        </button>
        <span className="shrink-0 text-size-badge leading-none text-master-ink-faint">
          {notice || (latest ? masterStatusLabel(latest.status) : '')}
        </span>
      </div>

      {expanded && (
        <div className="mt-1 max-h-[220px] space-y-0.5 overflow-y-auto rounded-lg border border-master-soft-4 bg-master-canvas p-1">
          {runs.slice(0, 8).map((run) => {
            const controllable = run.status === 'running' || run.status === 'queued'
            const resumable = run.status === 'paused'
            const logState = logs[run.id]
            return (
              <div key={run.id} className="rounded-md px-1.5 py-1.5 hover:bg-master-soft-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      'shrink-0 rounded px-1 py-0.5 text-size-badge leading-none',
                      masterStatusStyle(run.status),
                    )}
                  >
                    {masterStatusLabel(run.status)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-size-caption leading-4 text-master-ink">
                    {titleOf(run)}
                  </span>
                  <span className="shrink-0 text-size-badge leading-none text-master-ink-faint">
                    {clockOf(run.createdAt)}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1">
                  {controllable && (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void control(run.id, 'pause')}
                      className="inline-flex items-center gap-0.5 rounded border border-master-line-2 px-1.5 py-0.5 text-size-badge leading-none text-master-ink-subtle transition-colors hover:bg-master-soft-2 disabled:opacity-40"
                    >
                      <Pause className="h-2.5 w-2.5" aria-hidden />
                      暂停
                    </button>
                  )}
                  {resumable && (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void control(run.id, 'resume')}
                      className="inline-flex items-center gap-0.5 rounded border border-master-green-soft bg-master-green-soft px-1.5 py-0.5 text-size-badge leading-none text-master-green transition-colors disabled:opacity-40"
                    >
                      <Play className="h-2.5 w-2.5" aria-hidden />
                      继续
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void toggleLogs(run.id)}
                    aria-expanded={openLogsFor === run.id}
                    className="inline-flex items-center gap-0.5 rounded border border-master-line-2 px-1.5 py-0.5 text-size-badge leading-none text-master-ink-subtle transition-colors hover:bg-master-soft-2"
                  >
                    <FileText className="h-2.5 w-2.5" aria-hidden />
                    日志
                  </button>
                  {run.artifactCount > 0 && (
                    <span className="text-size-badge leading-none text-master-ink-faint">
                      产物 {run.artifactCount}
                    </span>
                  )}
                  {run.status === 'blocked' && (
                    <span className="text-size-badge leading-none text-master-red">
                      等你确认，去主窗口处理
                    </span>
                  )}
                </div>
                {openLogsFor === run.id && (
                  <div className="mt-1 rounded bg-master-surface px-2 py-1.5 text-size-badge leading-4 text-master-ink-subtle">
                    {logState?.error ? (
                      <p className="text-master-red">{logState.error}</p>
                    ) : !logState ? (
                      <p className="text-master-ink-faint">读取中…</p>
                    ) : (
                      (() => {
                        const steps = logState.items
                          .filter((item) => item.type === 'step' && item.payload)
                          .slice(-4)
                        if (steps.length === 0) {
                          return <p className="text-master-ink-faint">还没有执行明细</p>
                        }
                        return (
                          <ul className="space-y-0.5">
                            {steps.map((item, index) => (
                              <li key={`${run.id}-step-${index}`} className="truncate">
                                {item.payload?.agent || '执行'} ·{' '}
                                {masterStatusLabel(item.payload?.status)}
                              </li>
                            ))}
                          </ul>
                        )
                      })()
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

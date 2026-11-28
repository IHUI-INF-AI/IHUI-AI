// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 我的智能体（2026-11-28 用户二次纠正）：
 *
 * 不是只列“总管这次对话派出去的 run”，而是把当前用户自己创建的智能体定义
 * 全部列出来；总管对这些定义有管理权，可停用/启用，也可走删除确认。
 *
 * 下方“我发起过的运行”是不带 sessionId 的全部 owner run：
 * 只要当前账号发起过，不管是哪次对话、哪个入口，都会在这里；
 * 进行中保留圆形旋转，完成/失败/取消统一归入已完成。
 */
'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  Ban,
  Bot,
  CheckCircle2,
  Clock3,
  Loader2,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react'

interface AgentDefinitionView {
  id: string
  name: string
  displayName: string
  description: string
  scope: string
  role: string
  status: string
  version: number
  tools: string[]
  isBuiltin: boolean
  updatedAt: string
}

interface AgentRunView {
  id: string
  definitionName: string
  goal: string
  status: string
  mode: string
  createdAt: string
  startedAt: string | null
  endedAt: string | null
  artifactCount: number
  errorMessage: string | null
}

interface ApiBody<T> {
  code: number
  message: string
  errorCode?: string
  data?: T
}

const ACTIVE_STATUSES = new Set(['queued', 'running', 'paused', 'blocked'])
const COMPLETED_STATUSES = new Set(['succeeded', 'failed', 'canceled', 'timeout'])

const STATUS_LABELS: Record<string, string> = {
  queued: '排队中',
  running: '进行中',
  paused: '已暂停',
  blocked: '等确认',
  succeeded: '已完成',
  failed: '没跑成',
  canceled: '已取消',
  timeout: '超时',
}

const STATUS_STYLES: Record<string, string> = {
  active: 'bg-[#eef5ec] text-[#3f7144]',
  disabled: 'bg-[#f2eee7] text-[#7c7468]',
  deleted: 'bg-[#f2eee7] text-[#7c7468]',
  queued: 'bg-[#f2eee7] text-[#7c7468]',
  running: 'bg-[#fbf1d9] text-[#8a6114]',
  paused: 'bg-[#f2eee7] text-[#7c7468]',
  blocked: 'bg-[#fbefed] text-[#a2483b]',
  succeeded: 'bg-[#eef5ec] text-[#3f7144]',
  failed: 'bg-[#fbefed] text-[#a2483b]',
  canceled: 'bg-[#f2eee7] text-[#7c7468]',
  timeout: 'bg-[#f2eee7] text-[#7c7468]',
}

const SCOPE_LABELS: Record<string, string> = {
  personal: '个人',
  team: '团队',
  system: '系统',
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
  const body = (await response.json()) as ApiBody<T>
  if (!response.ok || body.code !== 0) {
    throw new Error(body.errorCode ? `${body.errorCode}: ${body.message}` : body.message)
  }
  return body.data as T
}

function timeText(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
}

function dateText(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
}

function statusIcon(status: string) {
  if (status === 'succeeded') {
    return <CheckCircle2 className="h-4 w-4 text-[#5f9b6a]" />
  }
  if (status === 'failed') {
    return <XCircle className="h-4 w-4 text-[#a2483b]" />
  }
  if (status === 'canceled') {
    return <Ban className="h-4 w-4 text-[#a29a8e]" />
  }
  if (status === 'timeout') {
    return <Clock3 className="h-4 w-4 text-[#a29a8e]" />
  }
  return <CheckCircle2 className="h-4 w-4 text-[#a29a8e]" />
}

interface MasterCreatedAgentsPanelProps {
  className?: string
}

export function MasterCreatedAgentsPanel({ className = '' }: MasterCreatedAgentsPanelProps) {
  const [definitions, setDefinitions] = useState<AgentDefinitionView[]>([])
  const [runs, setRuns] = useState<AgentRunView[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const [busyId, setBusyId] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<AgentDefinitionView | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const [defs, runsResult] = await Promise.all([
        api<{ items?: AgentDefinitionView[] }>(
          '/api/agent-registry/definitions?mine=1&limit=100',
        ),
        api<{ items?: AgentRunView[] }>('/api/agent-registry/runs?limit=100'),
      ])
      setDefinitions(defs.items ?? [])
      setRuns(runsResult.items ?? [])
      setError('')
      setUpdatedAt(new Date())
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(false)
    const timer = window.setInterval(() => void load(true), 5000)
    return () => window.clearInterval(timer)
  }, [load])

  async function toggleDefinition(item: AgentDefinitionView) {
    if (busyId) return
    setBusyId(item.id)
    setError('')
    setNotice('')
    try {
      const action = item.status === 'active' ? 'disable' : 'enable'
      await api(`/api/agent-registry/definitions/${item.id}/${action}`, {
        method: 'POST',
        body: JSON.stringify({ ifVersion: item.version }),
      })
      setNotice(`${item.displayName} 已${action === 'disable' ? '停用' : '启用'}`)
      await load(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败')
    } finally {
      setBusyId('')
    }
  }

  function openDelete(item: AgentDefinitionView) {
    setDeleteTarget(item)
    setDeleteConfirm('')
    setDeleteError('')
    setNotice('')
  }

  async function confirmDelete(event: FormEvent) {
    event.preventDefault()
    if (!deleteTarget || deleteBusy || deleteConfirm.trim() !== deleteTarget.name) return
    setDeleteBusy(true)
    setDeleteError('')
    try {
      const precheck = await api<{ precheckToken: string }>(
        `/api/agent-registry/definitions/${deleteTarget.id}/precheck-delete`,
        { method: 'POST', body: JSON.stringify({}) },
      )
      const created = await api<{ approvalId: string }>(
        `/api/agent-registry/definitions/${deleteTarget.id}`,
        {
          method: 'DELETE',
          body: JSON.stringify({
            precheckToken: precheck.precheckToken,
            reason: '从我的智能体列表删除',
          }),
        },
      )
      // 用户已经在弹窗里输入标识确认，这里的 typedName 只作为这次人工确认的落库回执；
      // 后端仍会重跑预检、消费审批，不存在“模型直接删库”。
      await api(`/api/agent-registry/approvals/${created.approvalId}/approve`, {
        method: 'POST',
        body: JSON.stringify({ typedName: deleteTarget.name, reason: '本人确认删除' }),
      })
      setNotice(`已删除「${deleteTarget.displayName}」，30 天内可恢复。`)
      setDeleteTarget(null)
      setDeleteConfirm('')
      await load(true)
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : '删除失败')
    } finally {
      setDeleteBusy(false)
    }
  }

  const active = runs.filter((run) => ACTIVE_STATUSES.has(run.status))
  const completed = runs.filter((run) => COMPLETED_STATUSES.has(run.status))
  const hasAnything = definitions.length > 0 || runs.length > 0

  return (
    <section className={`flex h-full min-h-0 flex-col bg-transparent ${className}`}>
      <header className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-[#f0ebe3] px-7 py-6">
        <div>
          <h2 className="text-[22px] font-semibold leading-8 text-[#23211c]">我的智能体</h2>
          <p className="mt-1 max-w-[680px] text-[12px] leading-5 text-[#8d8579]">
            当前账号创建的全部智能体，以及所有发起过的运行，都收在这里；不按某一次对话或入口裁剪，总管能调度、停用、删除。
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load(false)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#ded8ce] bg-white px-3 py-2 text-[12px] text-[#6d665b] transition hover:bg-[#f7f4ef] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          刷新
        </button>
      </header>

      {(notice || error) && (
        <div className="shrink-0 px-7 pt-4">
          {notice && (
            <div className="rounded-xl border border-[#e6e0d5] bg-[#fbfaf7] px-4 py-2.5 text-[12px] text-[#6d665b]">
              {notice}
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-[#f0d9d4] bg-[#fbf4f2] px-4 py-2.5 text-[12px] text-[#a2483b]">
              {error}
              <button
                type="button"
                onClick={() => void load(false)}
                className="ml-2 underline underline-offset-2"
              >
                重试
              </button>
            </div>
          )}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-7 pb-8">
        {loading && !hasAnything ? (
          <p className="py-16 text-center text-[12px] text-[#a29a8e]">正在读取你创建的智能体…</p>
        ) : !hasAnything && !error ? (
          <EmptyState
            title="还没有你自己的智能体"
            body="跟总管说一句“帮我建一个…”，或者从 AI 智能体页创建；创建后这里会按当前账号全部列出来。"
          />
        ) : (
          <>
            {definitions.length > 0 && (
              <section className="pt-5">
                <div className="mb-3 flex flex-wrap items-baseline gap-2">
                  <h3 className="text-[15px] font-semibold text-[#2c2823]">我创建的智能体</h3>
                  <span className="rounded-full bg-[#f1ede6] px-2 py-0.5 text-[11px] text-[#8d8579]">
                    {definitions.length}
                  </span>
                  <span className="text-[11px] text-[#aea69a]">
                    按创建者归属，不按某一次对话裁剪
                  </span>
                </div>
                <ul className="grid gap-2.5 md:grid-cols-2">
                  {definitions.map((item) => (
                    <AgentDefinitionCard
                      key={item.id}
                      item={item}
                      busy={busyId === item.id}
                      onToggle={() => void toggleDefinition(item)}
                      onDelete={() => openDelete(item)}
                    />
                  ))}
                </ul>
              </section>
            )}

            <section className="pt-7">
              <div className="mb-1 flex flex-wrap items-baseline gap-2">
                <h3 className="text-[15px] font-semibold text-[#2c2823]">我发起过的运行</h3>
                <span className="rounded-full bg-[#f1ede6] px-2 py-0.5 text-[11px] text-[#8d8579]">
                  {runs.length}
                </span>
                <span className="text-[11px] text-[#aea69a]">所有对话、所有入口的派单都收在这里</span>
              </div>
              <RunGroup
                title="进行中"
                hint="圆形旋转代表它还在干活"
                runs={active}
                emptyText="现在没有在跑的智能体"
              />
              <RunGroup
                title="已完成"
                hint="跑完、没跑成、取消或超时的都归这里"
                runs={completed}
                emptyText="还没有完成的智能体"
              />
            </section>
          </>
        )}
        {updatedAt && hasAnything && (
          <p className="mt-5 text-center text-[11px] text-[#b3aa9d]">
            每 5 秒自动刷新 · 最近 {updatedAt.toLocaleTimeString('zh-CN')}
          </p>
        )}
      </div>

      {deleteTarget && (
        <div className="fixed inset-0 z-modal flex items-center justify-center px-4">
          <button
            type="button"
            aria-label="关闭删除确认"
            className="absolute inset-0 bg-black/35"
            onClick={() => {
              if (!deleteBusy) setDeleteTarget(null)
            }}
          />
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-agent-title"
            onSubmit={confirmDelete}
            className="relative w-full max-w-[440px] rounded-2xl border border-[#e7e1d7] bg-white p-5 shadow-xl"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fbefed]">
                <Trash2 className="h-4 w-4 text-[#a2483b]" />
              </span>
              <div className="min-w-0">
                <h3 id="delete-agent-title" className="text-[16px] font-semibold text-[#2c2823]">
                  删除「{deleteTarget.displayName}」？
                </h3>
                <p className="mt-1 text-[12px] leading-5 text-[#756d61]">
                  删除后 30 天内可恢复；正在跑的任务、未收口的审批可能阻断删除。
                </p>
              </div>
            </div>

            <label className="mt-4 block text-[12px] text-[#756d61]">
              输入标识 <code className="rounded bg-[#f4f0e8] px-1.5 py-0.5">{deleteTarget.name}</code> 确认
              <input
                value={deleteConfirm}
                onChange={(event) => setDeleteConfirm(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#e3ddd2] bg-white px-3 py-2 text-[13px] text-[#3b352c] outline-none focus:border-[#b9ad9b]"
                placeholder={deleteTarget.name}
              />
            </label>

            {deleteError && (
              <p className="mt-2 rounded-lg bg-[#fbf4f2] px-3 py-2 text-[12px] text-[#a2483b]">
                {deleteError}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteBusy}
                className="rounded-full border border-[#ded8ce] bg-white px-3.5 py-2 text-[12px] text-[#6d665b] transition hover:bg-[#f7f4ef] disabled:opacity-50"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={deleteBusy || deleteConfirm.trim() !== deleteTarget.name}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#a2483b] px-3.5 py-2 text-[12px] font-medium text-white transition hover:bg-[#8d3b30] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleteBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                确认删除
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}

function AgentDefinitionCard({
  item,
  busy,
  onToggle,
  onDelete,
}: {
  item: AgentDefinitionView
  busy: boolean
  onToggle: () => void
  onDelete: () => void
}) {
  const active = item.status === 'active'
  return (
    <li className="rounded-2xl border border-[#eee9e1] bg-[#fbfaf7] px-4 py-3.5 transition hover:border-[#ddd5c8] hover:bg-white">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f1ede6]">
          <Bot className="h-4 w-4 text-[#8a6a2f]" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="truncate text-[14px] font-semibold text-[#2c2823]">
              {item.displayName}
            </h4>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] ${
                STATUS_STYLES[item.status] ?? 'bg-[#f2eee7] text-[#7c7468]'
              }`}
            >
              {item.status === 'active' ? '可用' : item.status === 'disabled' ? '已停用' : item.status}
            </span>
          </div>
          <p className="mt-0.5 truncate text-[11px] text-[#aaa298]">{item.name}</p>
          {item.description && (
            <p className="mt-1.5 line-clamp-2 text-[12px] leading-5 text-[#756d61]">
              {item.description}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[#aaa298]">
            <span>{SCOPE_LABELS[item.scope] ?? item.scope}</span>
            <span>· v{item.version}</span>
            <span>· {item.tools.length} 个工具</span>
            {item.updatedAt && <span>· {dateText(item.updatedAt)} 更新</span>}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggle}
              disabled={busy}
              className="inline-flex items-center gap-1 rounded-full border border-[#ded8ce] bg-white px-2.5 py-1.5 text-[11px] text-[#6d665b] transition hover:bg-[#f7f4ef] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : active ? (
                <PauseCircle className="h-3.5 w-3.5" />
              ) : (
                <PlayCircle className="h-3.5 w-3.5" />
              )}
              {active ? '停用' : '启用'}
            </button>
            <button
              type="button"
              onClick={onDelete}
              disabled={busy || item.isBuiltin}
              className="inline-flex items-center gap-1 rounded-full border border-[#f0d9d4] bg-white px-2.5 py-1.5 text-[11px] text-[#a2483b] transition hover:bg-[#fbf4f2] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              删除
            </button>
          </div>
        </div>
      </div>
    </li>
  )
}

function RunGroup({
  title,
  hint,
  runs,
  emptyText,
}: {
  title: string
  hint: string
  runs: AgentRunView[]
  emptyText: string
}) {
  return (
    <section className="pt-6 first:pt-5">
      <div className="mb-3 flex flex-wrap items-baseline gap-2">
        <h3 className="text-[15px] font-semibold text-[#2c2823]">{title}</h3>
        <span className="rounded-full bg-[#f1ede6] px-2 py-0.5 text-[11px] text-[#8d8579]">
          {runs.length}
        </span>
        <span className="text-[11px] text-[#aea69a]">{hint}</span>
      </div>
      {runs.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#e7e1d7] bg-[#fbfaf7] px-4 py-5 text-center text-[12px] text-[#a29a8e]">
          {emptyText}
        </p>
      ) : (
        <ul className="space-y-2.5">
          {runs.map((run) => (
            <AgentRunRow key={run.id} run={run} />
          ))}
        </ul>
      )}
    </section>
  )
}

function AgentRunRow({ run }: { run: AgentRunView }) {
  const isActive = ACTIVE_STATUSES.has(run.status)
  return (
    <li className="rounded-2xl border border-[#eee9e1] bg-[#fbfaf7] px-4 py-3.5 transition hover:border-[#ddd5c8] hover:bg-white">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f1ede6]">
          {isActive ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#8a6a2f]" aria-label="进行中" />
          ) : (
            statusIcon(run.status)
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="truncate text-[14px] font-semibold text-[#2c2823]">
              {run.definitionName || '智能体'}
            </h4>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] ${
                STATUS_STYLES[run.status] ?? 'bg-[#f2eee7] text-[#7c7468]'
              }`}
            >
              {STATUS_LABELS[run.status] ?? run.status}
            </span>
          </div>
          <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-[#756d61]">{run.goal}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#aaa298]">
            <span>{timeText(run.createdAt)} 派出</span>
            {run.mode && <span>· {run.mode}</span>}
            {run.artifactCount > 0 && <span>· {run.artifactCount} 个产物</span>}
            {run.errorMessage && (
              <span className="text-[#a2483b]">· {run.errorMessage}</span>
            )}
          </div>
        </div>
      </div>
    </li>
  )
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f4f0e8]">
        <Sparkles className="h-5 w-5 text-[#b09a72]" />
      </span>
      <h3 className="mt-4 text-[15px] font-semibold text-[#2c2823]">{title}</h3>
      <p className="mt-1.5 max-w-[420px] text-[12px] leading-5 text-[#8d8579]">{body}</p>
    </div>
  )
}

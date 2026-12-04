// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的智能体（2026-11-29 用户定档拆分）：
 *
 * 这里只放“可复用的智能体定义”，按 created_by = 当前账号收口，不按会话裁剪。
 * 一次派发/一次运行属于“任务”，统一放到「我的任务」，避免把任务流水叫成智能体。
 *
 * 总管对自建定义有管理权：停用/启用，删除走预检 → 审批 → 输入标识确认。
 */
'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  Bot,
  Loader2,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react'

import { isTestDefinition } from './master-utils'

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

interface ApiBody<T> {
  code: number
  message: string
  errorCode?: string
  data?: T
}

const STATUS_STYLES: Record<string, string> = {
  active: 'bg-master-green-soft text-master-green',
  disabled: 'bg-master-soft text-master-ink-muted',
  deleted: 'bg-master-soft text-master-ink-muted',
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

function dateText(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
}

interface MasterCreatedAgentsPanelProps {
  className?: string
}

export function MasterCreatedAgentsPanel({ className = '' }: MasterCreatedAgentsPanelProps) {
  const [definitions, setDefinitions] = useState<AgentDefinitionView[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const [busyId, setBusyId] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<AgentDefinitionView | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const defs = await api<{ items?: AgentDefinitionView[] }>(
        '/api/agent-registry/definitions?mine=1&limit=100',
      )
      setDefinitions(defs.items ?? [])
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
    setDeleteError('')
    setNotice('')
  }

  async function confirmDelete(event: FormEvent) {
    event.preventDefault()
    if (!deleteTarget || deleteBusy) return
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
      // 用户已经在屏中确认过；typedName 由前端带上真实定义名，
      // 后端仍会重跑预检、消费审批，不存在“模型直接删库”。
      await api(`/api/agent-registry/approvals/${created.approvalId}/approve`, {
        method: 'POST',
        body: JSON.stringify({ typedName: deleteTarget.name, reason: '本人确认删除' }),
      })
      setNotice(`已删除「${deleteTarget.displayName}」，30 天内可恢复。`)
      setDeleteTarget(null)
      await load(true)
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : '删除失败')
    } finally {
      setDeleteBusy(false)
    }
  }

  const visibleDefinitions = definitions.filter((item) => !isTestDefinition(item.name))
  const hasDefinitions = visibleDefinitions.length > 0

  return (
    <section className={`flex h-full min-h-0 flex-col bg-transparent ${className}`}>
      <header className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-master-soft-3 px-7 py-6">
        <div className="min-w-0 flex-1">
          <h2 className="text-size-headline font-semibold leading-8 text-master-ink">我的智能体</h2>
          <p className="mt-1 max-w-[680px] text-size-label leading-5 text-master-ink-subtle">
            当前账号创建的全部智能体定义都在这里，不按某一次对话或入口裁剪；总管能调度、停用和删除。跑过的任务去「我的任务」看。
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load(false)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-md border border-master-line bg-master-surface px-3 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          刷新
        </button>
      </header>

      {(notice || error) && (
        <div className="shrink-0 px-7 pt-4">
          {notice && (
            <div className="rounded-md border border-master-soft-4 bg-master-canvas px-4 py-2.5 text-size-label text-master-ink-muted">
              {notice}
            </div>
          )}
          {error && (
            <div className="rounded-md border border-master-red-soft bg-master-red-soft px-4 py-2.5 text-size-label text-master-red">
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
        {loading && !hasDefinitions ? (
          <p className="py-16 text-center text-size-label text-master-ink-faint">正在读取你创建的智能体…</p>
        ) : !hasDefinitions && !error ? (
          <EmptyState
            title="还没有你自己的智能体"
            body="跟总管说一句“帮我建一个…”，或者从 AI 智能体页创建；创建后这里会按当前账号全部列出来。跑过的任务在「我的任务」里。"
          />
        ) : (
          <>
            {hasDefinitions && (
              <section className="pt-5">
                <div className="mb-3 flex flex-wrap items-baseline gap-2">
                  <h3 className="text-size-strong font-semibold text-master-ink">我创建的智能体</h3>
                  <span className="rounded-md bg-master-soft-3 px-2 py-0.5 text-size-caption text-master-ink-subtle">
                    {visibleDefinitions.length}
                  </span>
                  <span className="text-size-caption text-master-ink-faint">
                    按创建者归属，不按某一次对话裁剪
                  </span>
                </div>
                <ul className="grid gap-2.5 md:grid-cols-2">
                  {visibleDefinitions.map((item) => (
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
          </>
        )}
        {updatedAt && hasDefinitions && (
          <p className="mt-5 text-center text-size-caption text-master-ink-faint">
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
            className="relative w-full max-w-[440px] rounded-xl border border-master-line-3 bg-master-surface p-5 shadow-elevation-xl"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-master-red-soft">
                <Trash2 className="h-4 w-4 text-master-red" />
              </span>
              <div className="min-w-0">
                <h3 id="delete-agent-title" className="text-size-title font-semibold text-master-ink">
                  删除「{deleteTarget.displayName?.trim() || '未命名智能体'}」？
                </h3>
                <p className="mt-1 text-size-label leading-5 text-master-ink-muted">
                  删除后 30 天内可恢复；正在跑的任务、未收口的审批可能阻断删除。
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-md border border-master-red-soft bg-master-canvas px-3 py-2.5 text-size-label leading-5 text-master-ink-muted">
              你只需要确认一次。删除前系统会自动检查这个智能体是否还被任务、会话或审批占用。
            </p>

            {deleteError && (
              <p className="mt-2 rounded-md bg-master-red-soft px-3 py-2 text-size-label text-master-red">
                {deleteError}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteBusy}
                className="rounded-md border border-master-line bg-master-surface px-3.5 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft-2 disabled:opacity-50"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={deleteBusy}
                className="inline-flex items-center gap-1.5 rounded-md bg-master-red px-3.5 py-2 text-size-label font-medium text-white transition hover:bg-master-red disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleteBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {deleteBusy ? '正在删除…' : '确认删除'}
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
    <li className="rounded-lg border border-master-soft-4 bg-master-canvas px-4 py-3.5 transition hover:border-master-line-2 hover:bg-master-surface">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-master-soft-3">
          <Bot className="h-4 w-4 text-master-gold" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="truncate text-size-body font-semibold text-master-ink">
              {item.displayName?.trim() || '未命名智能体'}
            </h4>
            <span
              className={`rounded-md px-2 py-0.5 text-size-caption ${
                STATUS_STYLES[item.status] ?? 'bg-master-soft text-master-ink-muted'
              }`}
            >
              {item.status === 'active' ? '可用' : item.status === 'disabled' ? '已停用' : '不可用'}
            </span>
          </div>
          {item.description && (
            <p className="mt-1.5 line-clamp-2 text-size-label leading-5 text-master-ink-muted">
              {item.description}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-size-caption text-master-ink-faint">
            <span>{SCOPE_LABELS[item.scope] ?? '未知范围'}</span>
            <span>· v{item.version}</span>
            <span>· {item.tools.length} 个工具</span>
            {item.updatedAt && <span>· {dateText(item.updatedAt)} 更新</span>}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggle}
              disabled={busy}
              className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-50"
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
              className="inline-flex items-center gap-1 rounded-md border border-master-red-soft bg-master-surface px-2.5 py-1.5 text-size-caption text-master-red transition hover:bg-master-red-soft disabled:cursor-not-allowed disabled:opacity-40"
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

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-master-soft-2">
        <Sparkles className="h-5 w-5 text-master-gold" />
      </span>
      <h3 className="mt-4 text-size-strong font-semibold text-master-ink">{title}</h3>
      <p className="mt-1.5 max-w-[420px] text-size-label leading-5 text-master-ink-subtle">{body}</p>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

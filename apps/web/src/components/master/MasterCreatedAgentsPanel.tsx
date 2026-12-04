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

/**
 * 三套体系合并后的统一项（GET /api/agent-registry/unified）。
 * 只读总览：合并的是"看"，写动作仍回各自页面。
 */
interface UnifiedAgentItem {
  id: string
  source: 'registry' | 'workspace' | 'subagent-role'
  sourceLabel: string
  name: string
  displayName: string
  description: string
  status: string
  role: string
  updatedAt: string
  tools: string[]
  actions: string[]
}

interface UnifiedAgentPayload {
  items: UnifiedAgentItem[]
  counts: { registry: number; workspace: number; subagentRole: number; total: number }
  degraded: string[]
  note: string
}

const UNIFIED_SOURCE_ORDER: Array<UnifiedAgentItem['source']> = [
  'registry',
  'workspace',
  'subagent-role',
]

const UNIFIED_SOURCE_HINT: Record<UnifiedAgentItem['source'], string> = {
  registry: '能派单、有版本与运行账本，可直接对话与停用',
  workspace: '上架在智能体市场，编辑与上下架在它自己的页面',
  'subagent-role': '自定义子智能体角色，当前只存在服务进程里',
}

const ACTION_LABELS: Record<string, string> = {
  chat: '对话',
  edit: '编辑',
  toggle: '停用/启用',
  delete: '删除',
  restore: '恢复',
  open: '去原页面',
}

function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action
}

const DEGRADED_LABELS: Record<string, string> = {
  registry: '注册表',
  workspace: '工作台',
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
<<<<<<< HEAD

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
=======
  /** 视图：日常列表 / 30 天回收站。删除是软删，恢复不该只在接口里存在。 */
  const [view, setView] = useState<'active' | 'deleted' | 'all'>('active')
  /** 批量只做停用/恢复；删除永远逐个走审批，不开放批量。 */
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkBusy, setBulkBusy] = useState(false)
  const [bulkDone, setBulkDone] = useState(0)
  const [editingId, setEditingId] = useState('')
  const [copyingId, setCopyingId] = useState('')
  const [chatTarget, setChatTarget] = useState<AgentDefinitionView | null>(null)
  const [unified, setUnified] = useState<UnifiedAgentPayload | null>(null)
  const [unifiedLoading, setUnifiedLoading] = useState(false)
  const [unifiedError, setUnifiedError] = useState('')
  const [unifiedBusyId, setUnifiedBusyId] = useState('')
  const [roleDeleteTarget, setRoleDeleteTarget] = useState('')
  const [roleDeleteBusy, setRoleDeleteBusy] = useState(false)

  const load = useCallback(
    async (silent = false) => {
      if (view === 'all') return
      if (!silent) setLoading(true)
      try {
        const suffix = view === 'deleted' ? '&status=deleted' : ''
        const defs = await api<{ items?: AgentDefinitionView[] }>(
          `/api/agent-registry/definitions?mine=1&limit=100${suffix}`,
        )
        setDefinitions(defs.items ?? [])
        setError('')
        setUpdatedAt(new Date())
      } catch (err) {
        setError(err instanceof Error ? err.message : '加载失败')
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [view],
  )
>>>>>>> origin/main

  const loadUnified = useCallback(async (silent = false) => {
    if (!silent) setUnifiedLoading(true)
    try {
      const payload = await api<UnifiedAgentPayload>('/api/agent-registry/unified')
      setUnified(payload)
      setUnifiedError('')
    } catch (err) {
      setUnifiedError(err instanceof Error ? err.message : '加载失败')
    } finally {
      if (!silent) setUnifiedLoading(false)
    }
  }, [])

  useEffect(() => {
    if (view === 'all') {
      void loadUnified(false)
      const timer = window.setInterval(() => void loadUnified(true), 15000)
      return () => window.clearInterval(timer)
    }
    void load(false)
    const timer = window.setInterval(() => void load(true), 5000)
    return () => window.clearInterval(timer)
  }, [load, loadUnified, view])

  /** 统一清单里的注册表项只带摘要，动手前先取完整定义（版本号、工具面都在详情里）。 */
  async function withDefinition<T>(
    item: UnifiedAgentItem,
    run: (definition: AgentDefinitionView) => Promise<T> | T,
  ): Promise<T | null> {
    if (unifiedBusyId) return null
    setUnifiedBusyId(item.id)
    setUnifiedError('')
    try {
      const definition = await api<AgentDefinitionView>(
        `/api/agent-registry/definitions/${item.id}`,
      )
      return await run(definition)
    } catch (err) {
      setUnifiedError(err instanceof Error ? err.message : '这项操作没做成')
      return null
    } finally {
      setUnifiedBusyId('')
    }
  }

  async function deleteCustomRole(item: UnifiedAgentItem) {
    if (roleDeleteBusy) return
    setRoleDeleteBusy(true)
    setUnifiedError('')
    setNotice('')
    try {
      await api(`/api/subagents/roles/custom/${item.id}`, { method: 'DELETE' })
      setNotice(`${item.displayName} 已删除`)
      setRoleDeleteTarget('')
      await loadUnified(true)
    } catch (err) {
      setUnifiedError(err instanceof Error ? err.message : '删除角色失败')
    } finally {
      setRoleDeleteBusy(false)
    }
  }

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
      if (view === 'all') await loadUnified(true)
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
      if (view === 'all') await loadUnified(true)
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
<<<<<<< HEAD
          <h2 className="text-size-headline font-semibold leading-8 text-master-ink">我的智能体</h2>
          <p className="mt-1 max-w-[680px] text-size-label leading-5 text-master-ink-subtle">
            当前账号创建的全部智能体定义都在这里，不按某一次对话或入口裁剪；总管能调度、停用和删除。跑过的任务去「我的任务」看。
=======
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-size-headline font-semibold leading-8 text-master-ink">
              我的智能体
            </h2>
            <div className="flex rounded-md border border-master-line bg-master-surface p-0.5">
              <button
                type="button"
                onClick={() => {
                  setView('active')
                  setSelected(new Set())
                }}
                aria-pressed={view === 'active'}
                className={`rounded px-2.5 py-1 text-size-caption transition ${
                  view === 'active'
                    ? 'bg-master-soft-3 text-master-ink'
                    : 'text-master-ink-subtle hover:text-master-ink'
                }`}
              >
                在用的
              </button>
              <button
                type="button"
                onClick={() => {
                  setView('deleted')
                  setSelected(new Set())
                }}
                aria-pressed={view === 'deleted'}
                className={`rounded px-2.5 py-1 text-size-caption transition ${
                  view === 'deleted'
                    ? 'bg-master-soft-3 text-master-ink'
                    : 'text-master-ink-subtle hover:text-master-ink'
                }`}
              >
                回收站
              </button>
              <button
                type="button"
                onClick={() => {
                  setView('all')
                  setSelected(new Set())
                }}
                aria-pressed={view === 'all'}
                className={`rounded px-2.5 py-1 text-size-caption transition ${
                  view === 'all'
                    ? 'bg-master-soft-3 text-master-ink'
                    : 'text-master-ink-subtle hover:text-master-ink'
                }`}
              >
                全部（三套）
              </button>
            </div>
          </div>
          <p className="mt-1 max-w-[680px] text-size-label leading-5 text-master-ink-subtle">
            {view === 'deleted'
              ? '删掉的智能体在这躺 30 天，期间可以恢复；超过 30 天才会真正清掉。'
              : view === 'all'
                ? '注册表、工作台、子智能体角色三处各存一份，这里一次看全；每项标明来源和能做的动作，改动仍回原处。'
                : '当前账号创建的全部智能体定义都在这里，不按某一次对话或入口裁剪；总管能调度、停用和删除。跑过的任务去「我的任务」看。'}
>>>>>>> origin/main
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
        {view === 'all' ? (
          <div className="pt-5">
            {unifiedLoading && !unified ? (
              <p className="py-16 text-center text-size-label text-master-ink-faint">
                正在把三套体系的智能体汇到一起…
              </p>
            ) : unifiedError ? (
              <div className="rounded-md border border-master-red-soft bg-master-red-soft px-4 py-2.5 text-size-label text-master-red">
                {unifiedError}
                <button
                  type="button"
                  onClick={() => void loadUnified(false)}
                  className="ml-2 underline underline-offset-2"
                >
                  重试
                </button>
              </div>
            ) : unified ? (
              <>
                <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-master-line bg-master-soft px-3 py-2 text-size-label text-master-ink-muted">
                  <span className="font-semibold text-master-ink">共 {unified.counts.total} 个</span>
                  <span>注册表 {unified.counts.registry}</span>
                  <span className="text-master-ink-faint">·</span>
                  <span>工作台 {unified.counts.workspace}</span>
                  <span className="text-master-ink-faint">·</span>
                  <span>子智能体角色 {unified.counts.subagentRole}</span>
                </div>
                {unified.degraded.length > 0 && (
                  <p className="mb-4 rounded-md border border-master-orange-soft bg-master-orange-soft px-3 py-2 text-size-label text-master-orange">
                    {unified.degraded
                      .map((key) => DEGRADED_LABELS[key] ?? key)
                      .join('、')}{' '}
                    暂时读不到，下面只显示读到的部分。
                  </p>
                )}
                {unified.items.length === 0 ? (
                  <EmptyState
                    title="三套体系里都还没有智能体"
                    body="跟总管说一句“帮我建一个…”，或者去工作台上架一个；建好后这里会一次列全。"
                  />
                ) : (
                  UNIFIED_SOURCE_ORDER.map((source) => {
                    const group = unified.items.filter((item) => item.source === source)
                    if (group.length === 0) return null
                    return (
                      <section key={source} className="mb-6">
                        <div className="mb-2 flex flex-wrap items-baseline gap-2">
                          <h3 className="text-size-strong font-semibold text-master-ink">
                            {group[0]?.sourceLabel}
                          </h3>
                          <span className="rounded-md bg-master-soft-3 px-2 py-0.5 text-size-caption text-master-ink-subtle">
                            {group.length}
                          </span>
                          <span className="text-size-caption text-master-ink-faint">
                            {UNIFIED_SOURCE_HINT[source]}
                          </span>
                        </div>
                        <ul className="grid gap-2.5 md:grid-cols-2">
                          {group.map((item) => (
                            <li
                              key={`${item.source}:${item.id}`}
                              className="rounded-md border border-master-line bg-master-surface px-4 py-3"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="truncate text-size-label font-semibold text-master-ink">
                                      {item.displayName}
                                    </span>
                                    <span className="shrink-0 rounded-md bg-master-soft-3 px-1.5 py-0.5 text-size-badge text-master-ink-subtle">
                                      {item.sourceLabel}
                                    </span>
                                  </div>
                                  <p className="mt-1 line-clamp-2 text-size-caption leading-5 text-master-ink-subtle">
                                    {item.description || item.name}
                                  </p>
                                </div>
                                <span className="shrink-0 text-size-caption text-master-ink-faint">
                                  {dateText(item.updatedAt)}
                                </span>
                              </div>
                              {item.actions.length > 0 && (
                                <p className="mt-2 text-size-caption text-master-ink-faint">
                                  可做：{item.actions.map(actionLabel).join(' / ')}
                                </p>
                              )}
                              {item.source === 'registry' && (
                                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={unifiedBusyId === item.id}
                                    onClick={() =>
                                      void withDefinition(item, (definition) =>
                                        setChatTarget(definition),
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1 text-size-caption text-master-ink transition hover:bg-master-soft-3 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    对话
                                  </button>
                                  <button
                                    type="button"
                                    disabled={unifiedBusyId === item.id}
                                    onClick={() =>
                                      void withDefinition(item, (definition) =>
                                        toggleDefinition(definition),
                                      )
                                    }
                                    className="rounded-md border border-master-line bg-master-surface px-2.5 py-1 text-size-caption text-master-ink transition hover:bg-master-soft-3 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {item.status === 'active' ? '停用' : '启用'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={unifiedBusyId === item.id}
                                    onClick={() =>
                                      void withDefinition(item, (definition) =>
                                        openDelete(definition),
                                      )
                                    }
                                    className="rounded-md border border-master-line bg-master-surface px-2.5 py-1 text-size-caption text-master-ink-muted transition hover:bg-master-red-soft hover:text-master-red disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    删除
                                  </button>
                                </div>
                              )}
                              {item.source === 'subagent-role' && (
                                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                  {roleDeleteTarget === item.id ? (
                                    <>
                                      <span className="text-size-caption text-master-red">
                                        确认删除？这个角色只存在服务进程里，删了就没了
                                      </span>
                                      <button
                                        type="button"
                                        disabled={roleDeleteBusy}
                                        onClick={() => void deleteCustomRole(item)}
                                        className="rounded-md border border-master-red-soft bg-master-red-soft px-2.5 py-1 text-size-caption text-master-red transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
                                      >
                                        确认删除
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setRoleDeleteTarget('')}
                                        className="rounded-md border border-master-line bg-master-surface px-2.5 py-1 text-size-caption text-master-ink transition hover:bg-master-soft-3"
                                      >
                                        取消
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setRoleDeleteTarget(item.id)}
                                      className="rounded-md border border-master-line bg-master-surface px-2.5 py-1 text-size-caption text-master-ink-muted transition hover:bg-master-red-soft hover:text-master-red"
                                    >
                                      删除
                                    </button>
                                  )}
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>
                      </section>
                    )
                  })
                )}
              </>
            ) : null}
          </div>
        ) : loading && !hasDefinitions ? (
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
        {view !== 'all' && updatedAt && hasDefinitions && (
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

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管工作台的数据层（2026-12-31 Q4-01）。
 *
 * 把此前只在对话里可用的四组能力补齐成手机端可直接点到的原生入口：
 *  - workspace_agents：工作台智能体清单 / 新建 / 修改 / 接进调度 / 删除；
 *  - subagent_roles：自定义角色清单 / 新建 / 修改 / 删除；
 *  - project_ops + master_memory.project_brief：项目白名单 / 只读档案 / 状态 / 健康 / 部署日志 / 触发部署；
 *  - company_ops 待办：列表 / 认领 / 结清或忽略。
 *
 * 所有请求都走宿主注入的 MasterRequest，不在这里碰 fetch / token。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { MasterRequest } from './master-chat-types'
import { resolveMasterT } from './master-i18n'

type Outcome<T> = { ok: true; value: T } | { ok: false; message: string }

export interface WorkspaceAgentItem {
  id: string
  name: string
  description: string
  status: string
  dispatchable: boolean
  definitionId: string | null
  definitionName: string | null
}

export interface WorkspaceAgentDetail {
  id: string
  name: string
  description: string
  prompt: string
  model: string
}

export interface CustomRoleItem {
  id: string
  role: string
  displayName: string
  systemPrompt: string
  skills: string[]
  recommendedTasks: string[]
}

export interface ProjectCatalogItem {
  path: string
  name: string
  branch: string
  head: string
  packageName: string
  packageVersion: string
  openCount: number
  closedCount: number
}

export interface ProjectBriefView {
  name: string
  project: string
  brief: string
}

export interface TodoItem {
  id: string
  title: string
  detail: string
  severity: string
  status: string
  sourceType: string
  sourceRef: string
  actionHint: string
  assigneeId: string | null
}

export type ProjectOpsAction = 'status' | 'health' | 'deploy_logs' | 'deploy'

export interface RegistryDefinitionItem {
  id: string
  name: string
  displayName: string
  status: string
  role: string
  scope: string
  version: number
  description: string
}

export interface MasterOpsRunItem {
  id: string
  goal: string
  status: string
  definitionName: string
  createdAt: string
  artifactCount: number
}

export interface MasterOpsRunArtifacts {
  items: unknown[]
  count: number
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function errorText(res: { message?: string }, fallbackKey: string): string {
  return res.message || resolveMasterT()(fallbackKey)
}

function mapWorkspace(raw: unknown): WorkspaceAgentItem | null {
  const row = asRecord(raw)
  const id = text(row.id) || text(row.agentId)
  if (!id) return null
  const definitionId = text(row.definitionId) || null
  return {
    id,
    name:
      text(row.displayName) || text(row.name) || resolveMasterT()('master.opsHub.agents.unnamed'),
    description: text(row.description),
    status: text(row.status) || 'active',
    dispatchable: row.dispatchable === true,
    definitionId,
    definitionName: text(row.definitionName) || null,
  }
}

export function useMasterWorkspaceAgents(request?: MasterRequest) {
  const [items, setItems] = useState<WorkspaceAgentItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [detailBusyId, setDetailBusyId] = useState('')
  const refreshSeq = useRef(0)
  const detailSeq = useRef(0)

  const refresh = useCallback(async () => {
    if (!request) return
    const seq = ++refreshSeq.current
    setLoading(true)
    setError('')
    try {
      const res = await request<{ items?: unknown[] }>('/api/agent-registry/unified', {
        method: 'GET',
      })
      if (seq !== refreshSeq.current) return
      if (!res.success || !res.data) {
        setError(errorText(res, 'master.opsHub.common.loadFailed'))
        return
      }
      const list = (Array.isArray(res.data.items) ? res.data.items : [])
        .filter((row) => text(asRecord(row).source) === 'workspace')
        .map(mapWorkspace)
        .filter((row): row is WorkspaceAgentItem => row !== null)
      setItems(list)
    } catch {
      if (seq === refreshSeq.current) setError(resolveMasterT()('master.opsHub.common.loadFailed'))
    } finally {
      if (seq === refreshSeq.current) setLoading(false)
    }
  }, [request])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const loadDetail = useCallback(
    async (id: string): Promise<WorkspaceAgentDetail | null> => {
      if (!request) return null
      const seq = ++detailSeq.current
      setDetailBusyId(id)
      setError('')
      try {
        const res = await request<Record<string, unknown>>(
          `/api/agents/${encodeURIComponent(id)}`,
          { method: 'GET' },
        )
        if (seq !== detailSeq.current) return null
        if (!res.success || !res.data) {
          setError(errorText(res, 'master.opsHub.common.loadFailed'))
          return null
        }
        return {
          id,
          name: text(res.data.name),
          description: text(res.data.description),
          prompt: text(res.data.agentPrompt) || text(res.data.systemPrompt),
          model: text(res.data.agentModel) || text(res.data.model),
        }
      } catch {
        if (seq === detailSeq.current) setError(resolveMasterT()('master.opsHub.common.loadFailed'))
        return null
      } finally {
        if (seq === detailSeq.current) setDetailBusyId('')
      }
    },
    [request],
  )

  const create = useCallback(
    async (input: {
      name: string
      description: string
      prompt: string
      model: string
    }): Promise<Outcome<{ id: string }>> => {
      if (!request)
        return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
      const name = input.name.trim()
      if (!name)
        return { ok: false, message: resolveMasterT()('master.opsHub.agents.nameRequired') }
      setBusyId('create')
      setError('')
      try {
        const res = await request<Record<string, unknown>>('/api/agents', {
          method: 'POST',
          body: JSON.stringify({
            name,
            ...(input.description.trim() ? { description: input.description.trim() } : {}),
            ...(input.prompt.trim() ? { systemPrompt: input.prompt.trim() } : {}),
            ...(input.model.trim() ? { model: input.model.trim() } : {}),
          }),
        })
        if (!res.success || !res.data) {
          return { ok: false, message: errorText(res, 'master.opsHub.common.saveFailed') }
        }
        const id = text(res.data.agentId) || text(res.data.id)
        if (!id) return { ok: false, message: resolveMasterT()('master.opsHub.common.saveFailed') }
        await refresh()
        return { ok: true, value: { id } }
      } catch {
        return { ok: false, message: resolveMasterT()('master.opsHub.common.saveFailed') }
      } finally {
        setBusyId('')
      }
    },
    [request, refresh],
  )

  const save = useCallback(
    async (
      id: string,
      input: { name: string; description: string; prompt: string; model: string },
    ): Promise<Outcome<void>> => {
      if (!request)
        return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
      const name = input.name.trim()
      if (!name)
        return { ok: false, message: resolveMasterT()('master.opsHub.agents.nameRequired') }
      setBusyId(id)
      setError('')
      try {
        const res = await request(`/api/agents/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify({
            name,
            description: input.description.trim(),
            agentPrompt: input.prompt.trim() || null,
            agentModel: input.model.trim() || null,
          }),
        })
        if (!res.success)
          return { ok: false, message: errorText(res, 'master.opsHub.common.saveFailed') }
        await refresh()
        return { ok: true, value: undefined }
      } catch {
        return { ok: false, message: resolveMasterT()('master.opsHub.common.saveFailed') }
      } finally {
        setBusyId('')
      }
    },
    [request, refresh],
  )

  const link = useCallback(
    async (id: string): Promise<Outcome<void>> => {
      if (!request)
        return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
      setBusyId(id)
      setError('')
      try {
        const res = await request(
          `/api/agent-registry/workspace-agents/${encodeURIComponent(id)}/link`,
          { method: 'POST', body: JSON.stringify({}) },
        )
        if (!res.success)
          return { ok: false, message: errorText(res, 'master.opsHub.common.saveFailed') }
        await refresh()
        return { ok: true, value: undefined }
      } catch {
        return { ok: false, message: resolveMasterT()('master.opsHub.common.saveFailed') }
      } finally {
        setBusyId('')
      }
    },
    [request, refresh],
  )

  const remove = useCallback(
    async (id: string): Promise<Outcome<void>> => {
      if (!request)
        return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
      setBusyId(id)
      setError('')
      try {
        const res = await request(`/api/agents/${encodeURIComponent(id)}`, { method: 'DELETE' })
        if (!res.success)
          return { ok: false, message: errorText(res, 'master.opsHub.common.deleteFailed') }
        setItems((prev) => prev.filter((item) => item.id !== id))
        return { ok: true, value: undefined }
      } catch {
        return { ok: false, message: resolveMasterT()('master.opsHub.common.deleteFailed') }
      } finally {
        setBusyId('')
      }
    },
    [request],
  )

  return {
    items,
    loading,
    error,
    busyId,
    detailBusyId,
    refresh,
    loadDetail,
    create,
    save,
    link,
    remove,
  }
}

function mapRole(raw: unknown): CustomRoleItem | null {
  const row = asRecord(raw)
  const id = text(row.id)
  if (!id) return null
  const list = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : []
  return {
    id,
    role: text(row.role),
    displayName: text(row.displayName) || text(row.role),
    systemPrompt: text(row.systemPrompt),
    skills: list(row.skills),
    recommendedTasks: list(row.recommendedTasks),
  }
}

export function useMasterCustomRoles(request?: MasterRequest) {
  const [items, setItems] = useState<CustomRoleItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const refreshSeq = useRef(0)

  const refresh = useCallback(async () => {
    if (!request) return
    const seq = ++refreshSeq.current
    setLoading(true)
    setError('')
    try {
      const res = await request<{ roles?: unknown[] }>('/api/subagents/roles/custom', {
        method: 'GET',
      })
      if (seq !== refreshSeq.current) return
      if (!res.success || !res.data) {
        setError(errorText(res, 'master.opsHub.common.loadFailed'))
        return
      }
      setItems(
        (Array.isArray(res.data.roles) ? res.data.roles : [])
          .map(mapRole)
          .filter((row): row is CustomRoleItem => row !== null),
      )
    } catch {
      if (seq === refreshSeq.current) setError(resolveMasterT()('master.opsHub.common.loadFailed'))
    } finally {
      if (seq === refreshSeq.current) setLoading(false)
    }
  }, [request])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const save = useCallback(
    async (
      id: string | null,
      input: {
        role: string
        displayName: string
        systemPrompt: string
        skills: string[]
        recommendedTasks: string[]
      },
    ): Promise<Outcome<void>> => {
      if (!request)
        return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
      setBusyId(id ?? 'create')
      setError('')
      try {
        const res = await request(
          id
            ? `/api/subagents/roles/custom/${encodeURIComponent(id)}`
            : '/api/subagents/roles/custom',
          {
            method: id ? 'PUT' : 'POST',
            body: JSON.stringify(input),
          },
        )
        if (!res.success)
          return { ok: false, message: errorText(res, 'master.opsHub.common.saveFailed') }
        await refresh()
        return { ok: true, value: undefined }
      } catch {
        return { ok: false, message: resolveMasterT()('master.opsHub.common.saveFailed') }
      } finally {
        setBusyId('')
      }
    },
    [request, refresh],
  )

  const remove = useCallback(
    async (id: string): Promise<Outcome<void>> => {
      if (!request)
        return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
      setBusyId(id)
      setError('')
      try {
        const res = await request(`/api/subagents/roles/custom/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        })
        if (!res.success)
          return { ok: false, message: errorText(res, 'master.opsHub.common.deleteFailed') }
        setItems((prev) => prev.filter((item) => item.id !== id))
        return { ok: true, value: undefined }
      } catch {
        return { ok: false, message: resolveMasterT()('master.opsHub.common.deleteFailed') }
      } finally {
        setBusyId('')
      }
    },
    [request],
  )

  return { items, loading, error, busyId, refresh, save, remove }
}

function mapProject(raw: unknown): ProjectCatalogItem | null {
  const row = asRecord(raw)
  const path = text(row.path)
  if (!path) return null
  const git = asRecord(row.git)
  const pkg = asRecord(row.package)
  const plan = asRecord(row.plan)
  return {
    path,
    name: text(row.name) || path.split(/[\\/]/).filter(Boolean).pop() || path,
    branch: text(git.branch),
    head: text(git.head),
    packageName: text(pkg.name),
    packageVersion: text(pkg.version),
    openCount: Number(plan.openCount) || 0,
    closedCount: Number(plan.closedCount) || 0,
  }
}

export function useMasterProjects(request?: MasterRequest) {
  const [items, setItems] = useState<ProjectCatalogItem[]>([])
  const [treeTruncated, setTreeTruncated] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [brief, setBrief] = useState<ProjectBriefView | null>(null)
  const [briefBusy, setBriefBusy] = useState(false)
  const [result, setResult] = useState('')
  const refreshSeq = useRef(0)
  const briefSeq = useRef(0)

  const refresh = useCallback(async () => {
    if (!request) return
    const seq = ++refreshSeq.current
    setLoading(true)
    setError('')
    try {
      const res = await request<{ items?: unknown[]; truncated?: boolean }>(
        '/api/master/projects',
        {
          method: 'GET',
        },
      )
      if (seq !== refreshSeq.current) return
      if (!res.success || !res.data) {
        setError(errorText(res, 'master.opsHub.common.loadFailed'))
        return
      }
      setItems(
        (Array.isArray(res.data.items) ? res.data.items : [])
          .map(mapProject)
          .filter((row): row is ProjectCatalogItem => row !== null),
      )
      setTreeTruncated(Boolean(res.data.truncated))
    } catch {
      if (seq === refreshSeq.current) setError(resolveMasterT()('master.opsHub.common.loadFailed'))
    } finally {
      if (seq === refreshSeq.current) setLoading(false)
    }
  }, [request])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const loadBrief = useCallback(
    async (projectPath: string): Promise<Outcome<ProjectBriefView>> => {
      if (!request)
        return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
      const seq = ++briefSeq.current
      setBriefBusy(true)
      setError('')
      setBrief(null)
      try {
        const res = await request<Record<string, unknown>>('/api/master/projects/brief', {
          method: 'GET',
          params: { projectPath },
        })
        if (seq !== briefSeq.current)
          return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
        if (!res.success || !res.data) {
          const message = errorText(res, 'master.opsHub.common.loadFailed')
          setError(message)
          return { ok: false, message }
        }
        const next: ProjectBriefView = {
          name: text(res.data.name) || projectPath,
          project: text(res.data.project) || projectPath,
          brief: text(res.data.brief),
        }
        setBrief(next)
        return { ok: true, value: next }
      } catch {
        if (seq !== briefSeq.current)
          return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
        const message = resolveMasterT()('master.opsHub.common.loadFailed')
        setError(message)
        return { ok: false, message }
      } finally {
        if (seq === briefSeq.current) setBriefBusy(false)
      }
    },
    [request],
  )

  const runOps = useCallback(
    async (
      action: ProjectOpsAction,
      extra?: { confirm?: boolean; reason?: string; lines?: number; keyword?: string },
    ): Promise<Outcome<Record<string, unknown>>> => {
      if (!request)
        return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
      setBusy(true)
      setError('')
      try {
        const res = await request<Record<string, unknown>>('/api/master/projects/ops', {
          method: 'POST',
          body: JSON.stringify({ action, ...(extra ?? {}) }),
        })
        if (!res.success || !res.data) {
          return { ok: false, message: errorText(res, 'master.opsHub.projects.opsFailed') }
        }
        return { ok: true, value: res.data }
      } catch {
        return { ok: false, message: resolveMasterT()('master.opsHub.projects.opsFailed') }
      } finally {
        setBusy(false)
      }
    },
    [request],
  )

  return {
    items,
    treeTruncated,
    loading,
    error,
    busy,
    brief,
    briefBusy,
    result,
    setResult,
    refresh,
    loadBrief,
    runOps,
  }
}

export function useMasterTodos(request?: MasterRequest) {
  const [items, setItems] = useState<TodoItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const refreshSeq = useRef(0)

  const refresh = useCallback(async () => {
    if (!request) return
    const seq = ++refreshSeq.current
    setLoading(true)
    setError('')
    try {
      const res = await request<{ list?: unknown[]; total?: number }>('/api/workflow-todos', {
        method: 'GET',
        params: { status: 'open', limit: 50 },
      })
      if (seq !== refreshSeq.current) return
      if (!res.success || !res.data) {
        setError(errorText(res, 'master.opsHub.common.loadFailed'))
        return
      }
      const list = (Array.isArray(res.data.list) ? res.data.list : []).map((raw) => {
        const row = asRecord(raw)
        return {
          id: text(row.id),
          title: text(row.title) || resolveMasterT()('master.opsHub.todos.untitled'),
          detail: text(row.detail),
          severity: text(row.severity) || 'warn',
          status: text(row.status) || 'open',
          sourceType: text(row.sourceType),
          sourceRef: text(row.sourceRef),
          actionHint: text(row.actionHint),
          assigneeId: text(row.assigneeId) || null,
        }
      })
      setItems(list.filter((item) => item.id))
      setTotal(Number(res.data.total) || list.length)
    } catch {
      if (seq === refreshSeq.current) setError(resolveMasterT()('master.opsHub.common.loadFailed'))
    } finally {
      if (seq === refreshSeq.current) setLoading(false)
    }
  }, [request])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const claim = useCallback(
    async (id: string, assign: boolean): Promise<Outcome<void>> => {
      if (!request)
        return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
      setBusyId(id)
      setError('')
      try {
        const res = await request(`/api/workflow-todos/${encodeURIComponent(id)}/claim`, {
          method: 'POST',
          body: JSON.stringify({ assign }),
        })
        if (!res.success)
          return { ok: false, message: errorText(res, 'master.opsHub.common.saveFailed') }
        await refresh()
        return { ok: true, value: undefined }
      } catch {
        return { ok: false, message: resolveMasterT()('master.opsHub.common.saveFailed') }
      } finally {
        setBusyId('')
      }
    },
    [request, refresh],
  )

  const resolve = useCallback(
    async (id: string, status: 'resolved' | 'ignored', note: string): Promise<Outcome<void>> => {
      if (!request)
        return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
      const trimmed = note.trim()
      if (!trimmed)
        return { ok: false, message: resolveMasterT()('master.opsHub.todos.noteRequired') }
      setBusyId(id)
      setError('')
      try {
        const res = await request(`/api/workflow-todos/${encodeURIComponent(id)}/resolve`, {
          method: 'POST',
          body: JSON.stringify({ status, note: trimmed }),
        })
        if (!res.success)
          return { ok: false, message: errorText(res, 'master.opsHub.common.saveFailed') }
        setItems((prev) => prev.filter((item) => item.id !== id))
        setTotal((prev) => Math.max(0, prev - 1))
        return { ok: true, value: undefined }
      } catch {
        return { ok: false, message: resolveMasterT()('master.opsHub.common.saveFailed') }
      } finally {
        setBusyId('')
      }
    },
    [request],
  )

  return { items, total, loading, error, busyId, refresh, claim, resolve }
}

function mapRegistryDefinition(raw: unknown): RegistryDefinitionItem | null {
  const row = asRecord(raw)
  const id = text(row.id)
  if (!id) return null
  return {
    id,
    name: text(row.name),
    displayName:
      text(row.displayName) || text(row.name) || resolveMasterT()('master.opsHub.registry.unnamed'),
    status: text(row.status) || 'active',
    role: text(row.role),
    scope: text(row.scope),
    version: Number(row.version) || 0,
    description: text(row.description),
  }
}

/** 注册表定义：克隆（agent_registry.clone）与回收站恢复（agent_registry.restore）。 */
export function useMasterRegistryDefinitions(
  request: MasterRequest | undefined,
  view: 'active' | 'deleted',
) {
  const [items, setItems] = useState<RegistryDefinitionItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const requestSeq = useRef(0)
  const viewRef = useRef(view)
  viewRef.current = view

  const refresh = useCallback(async () => {
    if (!request) return
    const seq = ++requestSeq.current
    setLoading(true)
    setError('')
    try {
      const res = await request<{ items?: unknown[] }>('/api/agent-registry/definitions', {
        method: 'GET',
        params: {
          mine: 1,
          limit: 50,
          ...(view === 'deleted' ? { status: 'deleted' } : {}),
        },
      })
      if (seq !== requestSeq.current) return
      if (!res.success || !res.data) {
        setError(errorText(res, 'master.opsHub.common.loadFailed'))
        return
      }
      setItems(
        (Array.isArray(res.data.items) ? res.data.items : [])
          .map(mapRegistryDefinition)
          .filter((row): row is RegistryDefinitionItem => row !== null),
      )
    } catch {
      if (seq === requestSeq.current) {
        setError(resolveMasterT()('master.opsHub.common.loadFailed'))
      }
    } finally {
      if (seq === requestSeq.current) setLoading(false)
    }
  }, [request, view])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // 克隆/恢复回调可能在视图切换前已启动；切视图后用最新 refresh 回调重取，不能拿旧视图的闭包。
  const refreshRef = useRef(refresh)
  refreshRef.current = refresh

  const clone = useCallback(
    async (id: string): Promise<Outcome<RegistryDefinitionItem>> => {
      if (!request)
        return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
      const startedView = viewRef.current
      setBusyId(id)
      setError('')
      try {
        const res = await request<unknown>(
          `/api/agent-registry/definitions/${encodeURIComponent(id)}/clone`,
          { method: 'POST', body: JSON.stringify({}) },
        )
        if (!res.success || !res.data) {
          return { ok: false, message: errorText(res, 'master.opsHub.registry.cloneFailed') }
        }
        const cloned = mapRegistryDefinition(res.data)
        if (!cloned) {
          return { ok: false, message: resolveMasterT()('master.opsHub.registry.cloneFailed') }
        }
        if (viewRef.current !== startedView) {
          // 请求期间已切到另一视图：按当前视图重新取数，不能把新克隆的可用定义塞进回收站列表。
          await refreshRef.current()
        } else if (viewRef.current === 'active') {
          setItems((prev) => [cloned, ...prev.filter((item) => item.id !== cloned.id)])
        }
        return { ok: true, value: cloned }
      } catch {
        return { ok: false, message: resolveMasterT()('master.opsHub.registry.cloneFailed') }
      } finally {
        setBusyId('')
      }
    },
    [request],
  )

  const restore = useCallback(
    async (id: string): Promise<Outcome<RegistryDefinitionItem>> => {
      if (!request)
        return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
      const startedView = viewRef.current
      setBusyId(id)
      setError('')
      try {
        const res = await request<unknown>(
          `/api/agent-registry/definitions/${encodeURIComponent(id)}/restore`,
          { method: 'POST', body: JSON.stringify({}) },
        )
        if (!res.success || !res.data) {
          return { ok: false, message: errorText(res, 'master.opsHub.registry.restoreFailed') }
        }
        const restored = mapRegistryDefinition(res.data)
        const item =
          restored ??
          ({
            id,
            name: '',
            displayName: '',
            status: 'active',
            role: '',
            scope: '',
            version: 0,
            description: '',
          } as RegistryDefinitionItem)
        if (viewRef.current !== startedView) {
          // 请求期间切视图：以当前视图的新鲜列表为准，避免把已恢复的条目留在回收站或漏进可用列表。
          await refreshRef.current()
        } else if (viewRef.current === 'deleted') {
          setItems((prev) => prev.filter((row) => row.id !== id))
        } else {
          setItems((prev) => [item, ...prev.filter((row) => row.id !== id)])
        }
        return { ok: true, value: item }
      } catch {
        return { ok: false, message: resolveMasterT()('master.opsHub.registry.restoreFailed') }
      } finally {
        setBusyId('')
      }
    },
    [request],
  )

  return { items, loading, error, busyId, refresh, clone, restore }
}

function mapOpsRun(raw: unknown): MasterOpsRunItem | null {
  const row = asRecord(raw)
  const id = text(row.id) || text(row.runId)
  if (!id) return null
  return {
    id,
    goal: text(row.goal),
    status: text(row.status) || 'queued',
    definitionName: text(row.definitionName),
    createdAt: text(row.createdAt),
    artifactCount: Number(row.artifactCount) || 0,
  }
}

/** 总管运行：派发（agent_ops.dispatch single）、取消（run_cancel）、查产物（run_artifacts）。 */
export function useMasterRuns(request?: MasterRequest) {
  const [items, setItems] = useState<MasterOpsRunItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [dispatching, setDispatching] = useState(false)
  const [artifactsByRun, setArtifactsByRun] = useState<Record<string, MasterOpsRunArtifacts>>({})
  const refreshSeq = useRef(0)

  const refresh = useCallback(async () => {
    if (!request) return
    const seq = ++refreshSeq.current
    setLoading(true)
    setError('')
    try {
      const res = await request<{ items?: unknown[] }>('/api/agent-registry/runs', {
        method: 'GET',
        params: { limit: 20 },
      })
      if (seq !== refreshSeq.current) return
      if (!res.success || !res.data) {
        setError(errorText(res, 'master.opsHub.common.loadFailed'))
        return
      }
      setItems(
        (Array.isArray(res.data.items) ? res.data.items : [])
          .map(mapOpsRun)
          .filter((row): row is MasterOpsRunItem => row !== null),
      )
    } catch {
      if (seq === refreshSeq.current) setError(resolveMasterT()('master.opsHub.common.loadFailed'))
    } finally {
      if (seq === refreshSeq.current) setLoading(false)
    }
  }, [request])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const loadArtifacts = useCallback(
    async (runId: string): Promise<Outcome<MasterOpsRunArtifacts>> => {
      if (!request)
        return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
      setBusyId(runId)
      try {
        const res = await request<{ items?: unknown[]; count?: number }>(
          `/api/agent-registry/runs/${encodeURIComponent(runId)}/artifacts`,
          { method: 'GET' },
        )
        if (!res.success || !res.data) {
          return { ok: false, message: errorText(res, 'master.opsHub.runs.artifactsFailed') }
        }
        const next: MasterOpsRunArtifacts = {
          items: Array.isArray(res.data.items) ? res.data.items : [],
          count: Number(res.data.count) || 0,
        }
        setArtifactsByRun((prev) => ({ ...prev, [runId]: next }))
        return { ok: true, value: next }
      } catch {
        return { ok: false, message: resolveMasterT()('master.opsHub.runs.artifactsFailed') }
      } finally {
        setBusyId('')
      }
    },
    [request],
  )

  const cancel = useCallback(
    async (runId: string): Promise<Outcome<void>> => {
      if (!request)
        return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
      setBusyId(runId)
      try {
        const res = await request(`/api/master/runs/${encodeURIComponent(runId)}/cancel`, {
          method: 'POST',
          body: JSON.stringify({}),
        })
        if (!res.success)
          return { ok: false, message: errorText(res, 'master.opsHub.runs.cancelFailed') }
        await refresh()
        return { ok: true, value: undefined }
      } catch {
        return { ok: false, message: resolveMasterT()('master.opsHub.runs.cancelFailed') }
      } finally {
        setBusyId('')
      }
    },
    [request, refresh],
  )

  const dispatch = useCallback(
    async (input: {
      goal: string
      definitionId?: string
      name?: string
    }): Promise<Outcome<{ runId: string }>> => {
      if (!request)
        return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
      const goal = input.goal.trim()
      if (!goal) return { ok: false, message: resolveMasterT()('master.opsHub.runs.goalRequired') }
      setDispatching(true)
      setError('')
      try {
        const res = await request<Record<string, unknown>>('/api/master/runs/dispatch', {
          method: 'POST',
          body: JSON.stringify({
            goal,
            ...(input.definitionId ? { definitionId: input.definitionId } : {}),
            ...(input.name ? { name: input.name } : {}),
          }),
        })
        if (!res.success || !res.data) {
          return { ok: false, message: errorText(res, 'master.opsHub.runs.dispatchFailed') }
        }
        const runId = text(res.data.runId) || text(res.data.id)
        await refresh()
        return { ok: true, value: { runId } }
      } catch {
        return { ok: false, message: resolveMasterT()('master.opsHub.runs.dispatchFailed') }
      } finally {
        setDispatching(false)
      }
    },
    [request, refresh],
  )

  return {
    items,
    loading,
    error,
    busyId,
    dispatching,
    artifactsByRun,
    refresh,
    loadArtifacts,
    cancel,
    dispatch,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

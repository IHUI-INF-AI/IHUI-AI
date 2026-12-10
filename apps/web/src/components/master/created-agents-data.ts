// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的智能体」面板数据层（2026-12-10 O76 第六刀）：
 * 从 MasterCreatedAgentsPanel.tsx 原样搬出状态、取数与操作，视图层只读本文件返回的 ctx。
 */
'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'

import { isTestDefinition, masterAgentSlug } from './master-utils'
import { masterApi as api } from './master-api'
import { refreshMasterPendingCount } from '@/hooks/use-master-pending-count'
import type { AgentChatTarget } from './MasterAgentChatDrawer'
import type { AgentCreateDraft } from './MasterAgentCreateForm'
import type { UnifiedAgentItem, UnifiedAgentPayload } from './master-types'
import type { AgentDefinitionView } from './created-agents-card'

export type CreatedAgentsCtx = ReturnType<typeof useCreatedAgents>

export function useCreatedAgents(className = '') {
  const [definitions, setDefinitions] = useState<AgentDefinitionView[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const [busyId, setBusyId] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<AgentDefinitionView | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  /** 视图：日常列表 / 30 天回收站。删除是软删，恢复不该只在接口里存在。 */
  const [view, setView] = useState<'active' | 'deleted' | 'all'>('active')
  /** 批量只做停用/恢复；删除永远逐个走审批，不开放批量。 */
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkBusy, setBulkBusy] = useState(false)
  const [bulkDone, setBulkDone] = useState(0)
  const [editingId, setEditingId] = useState('')
  const [copyingId, setCopyingId] = useState('')
  const [chatTarget, setChatTarget] = useState<AgentChatTarget | null>(null)
  /** O71 建完即派活：刚建好的智能体单独记一份，成功条上给「立即派活」直达按钮，
   *  不让人建完再去列表里找它点对话。点开派活或关闭成功条即清掉。 */
  const [justCreated, setJustCreated] = useState<AgentChatTarget | null>(null)
  const [unified, setUnified] = useState<UnifiedAgentPayload | null>(null)
  const [unifiedLoading, setUnifiedLoading] = useState(false)
  const [unifiedError, setUnifiedError] = useState('')
  /** 子智能体角色只存在服务进程里，删掉不能恢复；确认弹层要把这句话写在明面上。 */
  const [roleDeleteTarget, setRoleDeleteTarget] = useState<UnifiedAgentItem | null>(null)
  const [roleDeleteBusy, setRoleDeleteBusy] = useState(false)
  const [roleDeleteError, setRoleDeleteError] = useState('')
  /** 工作台智能体删除：物理删 agents 行，走一次自有确认弹层（禁原生 confirm）。 */
  const [workspaceDeleteTarget, setWorkspaceDeleteTarget] = useState<UnifiedAgentItem | null>(null)
  const [workspaceDeleteBusy, setWorkspaceDeleteBusy] = useState(false)
  const [workspaceDeleteError, setWorkspaceDeleteError] = useState('')
  /** 工作台条目「编辑提示词与模型」打开的正是定义编辑器（此前误跳市场资料页）。 */
  const [workspaceEditingId, setWorkspaceEditingId] = useState('')
  /**
   * 新建入口直接长在这一页（总管主路径），不再只藏在不 embedded 的旧控制台里。
   * 2026-12-06：/master/agents 渲染的是本面板，旧控制台的新建表单这一页根本看不到。
   */
  const [createOpen, setCreateOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  /** 两种看法：清单用来操作，组织用来看编制（2026-12-06）。 */
  const [layout, setLayout] = useState<'list' | 'org'>('list')

  /** 工具/技能候选来自当前账号已有定义的并集，避免让用户背工具名。 */
  const knownTools = useMemo(
    () => Array.from(new Set(definitions.flatMap((item) => item.tools ?? []))).sort(),
    [definitions],
  )
  const knownSkills = useMemo(
    () =>
      Array.from(
        new Set(definitions.flatMap((item) => (item as { skills?: string[] }).skills ?? [])),
      ).sort(),
    [definitions],
  )

  const load = useCallback(
    async (silent = false) => {
      // all 视图也要一份注册表明细：卡片上的对话/编辑/停用/删除要靠它带 version 与 isBuiltin。
      if (!silent) setLoading(true)
      try {
        const suffix = view === 'deleted' ? '&status=deleted' : ''
        // 接口契约上限就是 100（zod max(100)），传 200 会整条 400：
        // 「全部（三套）」的跨体系清单来自 /unified，这里只要动作要用的明细。
        const limit = 100
        const defs = await api<{ items?: AgentDefinitionView[] }>(
          `/api/agent-registry/definitions?mine=1&limit=${limit}${suffix}`,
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

  /**
   * 新建提交（2026-12-06）：字段与编辑抽屉同一套，机器名由 masterAgentSlug 统一生成。
   * 建完立刻刷新列表与统一视图 —— 用户要的是「建完马上能被总管派活」，不是等他手动刷新。
   */
  const createAgent = useCallback(
    async (draft: AgentCreateDraft) => {
      if (creating) return
      setCreating(true)
      setCreateError('')
      setNotice('')
      try {
        const displayName = draft.displayName.trim()
        const slug = masterAgentSlug(displayName)
        const created = await api<AgentChatTarget>('/api/agent-registry/definitions', {
          method: 'POST',
          body: JSON.stringify({
            scope: draft.scope,
            name: slug,
            displayName,
            description: draft.description.trim() || undefined,
            role: draft.role || 'custom',
            model: draft.model.trim() || null,
            tools: draft.tools,
            skills: draft.skills,
            systemPrompt: draft.systemPrompt.trim() || undefined,
            teamId: draft.scope === 'team' && draft.teamId ? draft.teamId : null,
          }),
        })
        // O71 建完即派活：接口回的就是新定义，记下它给成功条直达派活用；
        // 个别字段缺省就回落草稿值，保证抽屉拿得到 id 与名字。
        setJustCreated({
          id: created.id,
          name: created.name?.trim() || slug,
          displayName: created.displayName?.trim() || displayName,
          description: created.description ?? (draft.description.trim() || undefined),
          role: created.role ?? (draft.role || 'custom'),
        })
        setCreateOpen(false)
        await load(true)
        await loadUnified(true)
      } catch (err) {
        setCreateError(err instanceof Error ? err.message : '没建成，稍后再试')
      } finally {
        setCreating(false)
      }
    },
    [creating, load, loadUnified],
  )

  useEffect(() => {
    // 页面在后台时不再空转轮询，回到前台由下一拍自然补齐；避免挂着标签页也反复打接口。
    const visible = () => document.visibilityState === 'visible'
    if (view === 'all') {
      void loadUnified(false)
      void load(true)
      const timer = window.setInterval(() => {
        if (!visible()) return
        void loadUnified(true)
        void load(true)
      }, 15000)
      return () => window.clearInterval(timer)
    }
    void load(false)
    const timer = window.setInterval(() => {
      if (!visible()) return
      void load(true)
    }, 5000)
    return () => window.clearInterval(timer)
  }, [load, loadUnified, view])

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
      refreshMasterPendingCount()
      setNotice(`已删除「${deleteTarget.displayName}」，30 天内可恢复。`)
      setDeleteTarget(null)
      await load(true)
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : '删除失败')
    } finally {
      setDeleteBusy(false)
    }
  }

  /**
   * 子智能体角色删除：它不是数据库记录，只存在服务进程的 Map 里，
   * 没有回收站也没有恢复接口；所以这里单独走一次确认，不在通用删除弹层里复用。
   */
  async function confirmRoleDelete() {
    if (!roleDeleteTarget || roleDeleteBusy) return
    setRoleDeleteBusy(true)
    setRoleDeleteError('')
    try {
      await api(`/api/subagents/roles/custom/${encodeURIComponent(roleDeleteTarget.id)}`, {
        method: 'DELETE',
      })
      setNotice(
        `已删除角色「${roleDeleteTarget.displayName}」。它只存在服务进程里，这一删不可恢复；需要时请在子智能体页重新创建。`,
      )
      setRoleDeleteTarget(null)
      await loadUnified(true)
    } catch (err) {
      setRoleDeleteError(err instanceof Error ? err.message : '删除失败')
    } finally {
      setRoleDeleteBusy(false)
    }
  }

  /**
   * 工作台智能体删除：物理删 agents 行。服务端有结算检查，
   * 409 时把「有结算记录不能删」原样显示给用户，不吞成通用失败。
   */
  async function confirmWorkspaceDelete() {
    if (!workspaceDeleteTarget || workspaceDeleteBusy) return
    setWorkspaceDeleteBusy(true)
    setWorkspaceDeleteError('')
    try {
      await api(`/api/agents/${encodeURIComponent(workspaceDeleteTarget.id)}`, {
        method: 'DELETE',
      })
      setNotice(`已删除工作台智能体「${workspaceDeleteTarget.displayName}」。`)
      setWorkspaceDeleteTarget(null)
      await loadUnified(true)
    } catch (err) {
      setWorkspaceDeleteError(err instanceof Error ? err.message : '删除失败')
    } finally {
      setWorkspaceDeleteBusy(false)
    }
  }

  const visibleDefinitions = definitions.filter((item) => !isTestDefinition(item.name))
  // 两个编辑器弹层共用同一份工具集：选项只认当前可见定义的并集，不另造清单。
  const knownToolOptions = Array.from(
    new Set(visibleDefinitions.flatMap((item) => item.tools)),
  ).sort()
  const hasDefinitions = visibleDefinitions.length > 0
  // 内置定义不属于任何个人，既不批量停，也不批量恢复。
  const selectableDefinitions = visibleDefinitions.filter((item) => !item.isBuiltin)
  const selectedCount = selectableDefinitions.filter((item) => selected.has(item.id)).length

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  /** 批量停用 / 批量恢复：串行跑，中途失败不打断剩下的，最后一次性报数。 */
  async function bulkAction(action: 'disable' | 'restore') {
    if (bulkBusy) return
    const targets = selectableDefinitions.filter((item) => selected.has(item.id))
    if (targets.length === 0) return
    setBulkBusy(true)
    setBulkDone(0)
    setError('')
    setNotice('')
    let ok = 0
    let failed = 0
    for (const item of targets) {
      try {
        if (action === 'disable') {
          await api(`/api/agent-registry/definitions/${item.id}/disable`, {
            method: 'POST',
            body: JSON.stringify({ ifVersion: item.version }),
          })
        } else {
          await api(`/api/agent-registry/definitions/${item.id}/restore`, {
            method: 'POST',
            body: JSON.stringify({}),
          })
        }
        ok += 1
      } catch {
        failed += 1
      }
      setBulkDone(ok + failed)
    }
    setBulkBusy(false)
    setSelected(new Set())
    setNotice(
      action === 'disable'
        ? `已停用 ${ok} 个${failed ? `，${failed} 个失败（多半是版本已被别处改过，刷新后重试）` : ''}。`
        : `已恢复 ${ok} 个${failed ? `，${failed} 个失败` : ''}。`,
    )
    await load(true)
  }

  async function restoreDefinition(item: AgentDefinitionView) {
    if (busyId) return
    setBusyId(item.id)
    setError('')
    setNotice('')
    try {
      await api(`/api/agent-registry/definitions/${item.id}/restore`, {
        method: 'POST',
        body: JSON.stringify({}),
      })
      setNotice(`已恢复「${item.displayName?.trim() || '未命名智能体'}」。`)
      await load(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : '恢复失败')
    } finally {
      setBusyId('')
    }
  }

  async function copyDefinition(item: AgentDefinitionView) {
    if (copyingId) return
    setCopyingId(item.id)
    setError('')
    setNotice('')
    try {
      const source = (item.displayName?.trim() || item.name).slice(0, 56)
      // 不自己拼死展示名：交给后端按归属生成并自动去重（「X 副本」「X 副本（2）」…），
      // 否则每次克隆都发同一个「X 副本」，后端一尊重用户值就不再避重、列表里会冒出多个同名副本。
      const cloned = await api<AgentChatTarget>(
        `/api/agent-registry/definitions/${item.id}/clone`,
        {
          method: 'POST',
          body: JSON.stringify({ reason: '从我的智能体列表复制' }),
        },
      )
      const target: AgentChatTarget = {
        id: cloned.id,
        name: cloned.name?.trim() || item.name,
        displayName: cloned.displayName?.trim() || `${source} 副本`,
        description: cloned.description ?? (item.description || undefined),
        role: cloned.role ?? (item.role || 'custom'),
      }
      // 与新建同一条 O71 体验：复制出来的也是一份「新智能体」，别只丢一句提示就完事。
      // 在「我创建的」视图给带直达按钮的成功条；在「全部」视图只留一句提示（成功条只在该视图渲染）。
      if (view === 'active') {
        setJustCreated(target)
      } else {
        setNotice(`已复制「${source}」，新的一份已进列表。`)
      }
      await load(true)
      await loadUnified(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : '复制失败')
    } finally {
      setCopyingId('')
    }
  }

  // 「全部」视图里，注册表项能直接操作：靠这份明细把 id 还原成带 version 的完整定义。
  const defById = new Map(definitions.map((item) => [item.id, item]))

  return {
    definitions,
    loading,
    error,
    notice,
    updatedAt,
    busyId,
    deleteTarget,
    deleteBusy,
    deleteError,
    view,
    selected,
    bulkBusy,
    bulkDone,
    editingId,
    copyingId,
    chatTarget,
    justCreated,
    unified,
    unifiedLoading,
    unifiedError,
    roleDeleteTarget,
    roleDeleteBusy,
    roleDeleteError,
    workspaceDeleteTarget,
    workspaceDeleteBusy,
    workspaceDeleteError,
    workspaceEditingId,
    createOpen,
    creating,
    createError,
    layout,
    knownTools,
    knownSkills,
    load,
    loadUnified,
    createAgent,
    toggleDefinition,
    openDelete,
    confirmDelete,
    confirmRoleDelete,
    confirmWorkspaceDelete,
    visibleDefinitions,
    knownToolOptions,
    hasDefinitions,
    selectableDefinitions,
    selectedCount,
    toggleSelect,
    bulkAction,
    restoreDefinition,
    copyDefinition,
    defById,
    setView,
    setSelected,
    setDeleteTarget,
    setDeleteError,
    setRoleDeleteTarget,
    setRoleDeleteError,
    setNotice,
    setWorkspaceDeleteTarget,
    setWorkspaceDeleteError,
    setEditingId,
    setWorkspaceEditingId,
    setChatTarget,
    setJustCreated,
    setCreateOpen,
    setCreateError,
    setLayout,
    setError,
    setLoading,
    className,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

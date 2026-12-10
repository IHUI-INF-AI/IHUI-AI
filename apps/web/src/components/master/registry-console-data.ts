// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管注册台的数据层（2026-12-10 O76 第四刀）：
 * 从 MasterRegistryConsole.tsx 原样抽出取数、状态与操作，视图层只消费本文件返回的 ctx。
 * 行为与文案不变；调用面与原来完全一致。
 */
'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  LayoutTemplate,
  MessageSquare,
  PackageOpen,
  ShieldCheck,
  UsersRound,
} from 'lucide-react'

import type { MasterConsoleNavItem } from './MasterConsoleNav'
import type { AgentCreateDraft } from './MasterAgentCreateForm'
import { masterApi as api } from './master-api'
import { refreshMasterPendingCount } from '@/hooks/use-master-pending-count'
import { isTestDefinition, masterAgentSlug } from './master-utils'
import { useAiPanelStore } from '@/stores/ai-panel'
import {
  DEFAULT_MASTER_NAME,
  approvalDisplayName,
  type ApprovalView,
  type DefinitionView,
  type MasterProfileView,
  type ConsoleView,
} from './registry-console-shared'

export interface RegistryNavItem {
  key: ConsoleView
  label: string
  icon: typeof MessageSquare
  count?: number
  attention?: boolean
}

export interface RegistryConsoleData {
  items: DefinitionView[]
  approvals: ApprovalView[]
  definitionNames: Record<string, string>
  query: string
  setQuery: (value: string) => void
  status: string
  setStatus: (value: string) => void
  loading: boolean
  error: string
  notice: string
  masterName: string
  masterNameMax: number
  selected: DefinitionView | null
  setSelected: (value: DefinitionView | null) => void
  versions: Array<Record<string, unknown>>
  approval: ApprovalView | null
  setApproval: (value: ApprovalView | null) => void
  deciding: 'approve' | 'reject' | null
  approvalTab: 'pending' | 'history'
  setApprovalTab: (value: 'pending' | 'history') => void
  approvalLimit: number
  setApprovalLimit: (value: number) => void
  pendingApprovalCount: number
  expiredApprovalCount: number
  approvalApiCount: number
  approvalTotal: number
  showCreate: boolean
  setShowCreate: (value: boolean) => void
  creating: boolean
  createError: string
  view: ConsoleView
  setView: (value: ConsoleView) => void
  chatKey: number
  knownTools: string[]
  reload: (silent?: boolean) => Promise<void>
  renameMaster: (next: string) => Promise<void>
  resetMaster: () => Promise<void>
  newConversation: () => void
  toggleCreate: () => void
  inspect: (item: DefinitionView) => Promise<void>
  toggle: (item: DefinitionView) => Promise<void>
  startDelete: (item: DefinitionView) => Promise<void>
  decide: (approved: boolean) => Promise<void>
  createAgent: (draft: AgentCreateDraft) => Promise<void>
  switchApprovalTab: (next: 'pending' | 'history') => void
  navItems: RegistryNavItem[]
  embeddedItems: Array<MasterConsoleNavItem<ConsoleView>>
  visibleItems: DefinitionView[]
  projectItems: DefinitionView[]
  approvalName: (item: ApprovalView) => string
}

export function useRegistryConsole({
  initialView,
  embedded,
}: {
  initialView: ConsoleView
  embedded: boolean
}): RegistryConsoleData {
  const [items, setItems] = useState<DefinitionView[]>([])
  const [approvals, setApprovals] = useState<ApprovalView[]>([])
  const [definitionNames, setDefinitionNames] = useState<Record<string, string>>({})
  const [query, setQuery] = useState('')
  /** 输入即时回显、请求晚 300ms 发：边打边搜不打爆接口（2026-12-06）。 */
  const [debouncedQuery, setDebouncedQuery] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 300)
    return () => window.clearTimeout(timer)
  }, [query])
  const [status, setStatus] = useState('active')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [masterName, setMasterName] = useState(DEFAULT_MASTER_NAME)
  const [masterNameMax, setMasterNameMax] = useState(24)
  const [selected, setSelected] = useState<DefinitionView | null>(null)
  const [versions, setVersions] = useState<Array<Record<string, unknown>>>([])
  const [approval, setApproval] = useState<ApprovalView | null>(null)
  const [deciding, setDeciding] = useState<'approve' | 'reject' | null>(null)
  const [approvalTab, setApprovalTab] = useState<'pending' | 'history'>('pending')
  const [approvalLimit, setApprovalLimit] = useState(20)
  const [approvalTotal, setApprovalTotal] = useState(0)
  const [approvalApiCount, setApprovalApiCount] = useState(0)
  const [pendingApprovalCount, setPendingApprovalCount] = useState(0)
  const [expiredApprovalCount, setExpiredApprovalCount] = useState(0)
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const [view, setView] = useState<ConsoleView>(initialView)
  const [chatKey, setChatKey] = useState(0)
  /** 工具候选来自当前账号已有定义；技能列表页不带回，允许直接输名字。 */
  const knownTools = useMemo(
    () => Array.from(new Set(items.flatMap((item) => item.tools ?? []))).sort(),
    [items],
  )

  const reload = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      setError('')
      try {
        const params = new URLSearchParams({ limit: '30' })
        if (debouncedQuery.trim()) params.set('q', debouncedQuery.trim())
        if (status) params.set('status', status)
        const allParams = new URLSearchParams({ limit: '100' })
        const approvalParams = new URLSearchParams()
        if (approvalTab === 'pending') approvalParams.set('status', 'pending')
        approvalParams.set('limit', String(approvalLimit))
        const [defs, apps, allDefs] = await Promise.all([
          api<{ items: DefinitionView[]; total: number }>(
            `/api/agent-registry/definitions?${params}`,
          ),
          api<{ items?: ApprovalView[]; total?: number }>(
            `/api/agent-registry/approvals?${approvalParams.toString()}`,
          ).catch(() => ({ items: [] as ApprovalView[], total: 0 })),
          api<{ items?: DefinitionView[]; total?: number }>(
            `/api/agent-registry/definitions?${allParams}`,
          ).catch(() => ({ items: [] as DefinitionView[], total: 0 })),
        ])
        setItems(defs.items)
        const names: Record<string, string> = {}
        for (const item of [...defs.items, ...(allDefs.items ?? [])]) {
          if (isTestDefinition(item.name)) continue
          const label = item.displayName?.trim()
          if (label) names[item.id] = label
        }
        setDefinitionNames(names)

        const rawApprovals = apps.items ?? []
        const now = Date.now()
        const expired = rawApprovals.filter(
          (item) =>
            item.status === 'pending' &&
            item.expiresAt &&
            new Date(item.expiresAt).getTime() <= now,
        )
        const pendingRaw = rawApprovals.filter(
          (item) =>
            item.status === 'pending' &&
            !isTestDefinition(item.definitionName) &&
            (!item.expiresAt || new Date(item.expiresAt).getTime() > now),
        )
        setPendingApprovalCount(pendingRaw.length)
        setExpiredApprovalCount(approvalTab === 'pending' ? expired.length : 0)
        setApprovalApiCount(rawApprovals.length)
        setApprovalTotal(apps.total ?? rawApprovals.length)
        setApprovals(
          rawApprovals.filter((item) => {
            if (isTestDefinition(item.definitionName)) return false
            if (approvalTab === 'history') return item.status !== 'pending'
            return (
              item.status === 'pending' &&
              (!item.expiresAt || new Date(item.expiresAt).getTime() > now)
            )
          }),
        )
      } catch (err) {
        if (!silent) setError(err instanceof Error ? err.message : '加载失败')
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [approvalLimit, approvalTab, debouncedQuery, status],
  )

  useEffect(() => {
    // 当前对话产物由面板自己按 masterSessionId 读取,不拉注册表;
    // 否则未登录或注册表接口暂不可用时会弹错,而用户只是想在总管首页看这次产物。
    if (embedded && view === 'artifacts') {
      setLoading(false)
      return
    }
    void reload()
    if (view === 'approvals' && approvalTab === 'pending') {
      const timer = window.setInterval(() => void reload(true), 10_000)
      return () => window.clearInterval(timer)
    }
    return undefined
  }, [approvalTab, embedded, reload, view])

  useEffect(() => {
    // 审批、智能体库和任务页优先让出整宽；聊天入口仍在左侧，需要时再打开。
    if (embedded && (view === 'approvals' || view === 'registry' || view === 'tasks')) {
      useAiPanelStore.getState().closePanel()
    }
  }, [embedded, view])

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const profile = await api<MasterProfileView>('/api/master/profile')
        if (!alive) return
        setMasterName(profile.displayName || DEFAULT_MASTER_NAME)
        if (profile.maxLength) setMasterNameMax(profile.maxLength)
      } catch {
        // 未登录或接口暂不可用时保持默认名，不阻断注册表和对话。
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const label =
      view === 'registry'
        ? '我的智能体'
        : view === 'approvals'
          ? '待你确认'
          : view === 'tasks'
            ? '我的任务'
            : '当前对话产物'
    document.title = `${masterName} · ${label}`
  }, [masterName, view])

  async function renameMaster(next: string) {
    const profile = await api<MasterProfileView>('/api/master/profile', {
      method: 'PUT',
      body: JSON.stringify({ displayName: next }),
    })
    setMasterName(profile.displayName || next)
    setMasterNameMax(profile.maxLength || masterNameMax)
    setNotice(`已改名为「${profile.displayName || next}」，下一轮对话会用它自称。`)
  }

  async function resetMaster() {
    const profile = await api<MasterProfileView>('/api/master/profile', { method: 'DELETE' })
    setMasterName(profile.displayName || DEFAULT_MASTER_NAME)
    setNotice('已恢复默认名「总管」。')
  }

  function newConversation() {
    setChatKey((value) => value + 1)
    setView('chat')
  }

  function toggleCreate() {
    if (!showCreate) setView('registry')
    setShowCreate((value) => !value)
  }

  async function inspect(item: DefinitionView) {
    setSelected(item)
    setVersions([])
    try {
      const result = await api<{ items?: Array<Record<string, unknown>> }>(
        `/api/agent-registry/definitions/${item.id}/versions?limit=20`,
      )
      setVersions(result.items ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : '版本加载失败')
    }
  }

  async function toggle(item: DefinitionView) {
    try {
      const action = item.status === 'active' ? 'disable' : 'enable'
      await api(`/api/agent-registry/definitions/${item.id}/${action}`, {
        method: 'POST',
        body: JSON.stringify({ ifVersion: item.version }),
      })
      setNotice(`${item.displayName} 已${action === 'disable' ? '停用' : '启用'}`)
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败')
    }
  }

  async function startDelete(item: DefinitionView) {
    try {
      const precheck = await api<{ precheckToken: string; impact?: unknown }>(
        `/api/agent-registry/definitions/${item.id}/precheck-delete`,
        { method: 'POST', body: JSON.stringify({}) },
      )
      const created = await api<{ approvalId: string; status: string; expiresAt: string }>(
        `/api/agent-registry/definitions/${item.id}`,
        {
          method: 'DELETE',
          body: JSON.stringify({
            precheckToken: precheck.precheckToken,
            reason: '控制台发起删除审批',
          }),
        },
      )
      const detail = await api<ApprovalView>(`/api/agent-registry/approvals/${created.approvalId}`)
      setApproval(detail)
      setApprovalTab('pending')
      setView('approvals')
      setNotice('删除确认已生成，请在「待你确认」中处理；未确认前不会删除。')
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除预检失败')
    }
  }

  async function decide(approved: boolean) {
    if (!approval) return
    setDeciding(approved ? 'approve' : 'reject')
    setError('')
    try {
      await api(`/api/agent-registry/approvals/${approval.id}/${approved ? 'approve' : 'reject'}`, {
        method: 'POST',
        body: JSON.stringify(
          approved
            ? { typedName: approval.definitionName ?? '', reason: '控制台确认删除' }
            : { reason: '控制台拒绝' },
        ),
      })
      refreshMasterPendingCount()
      setNotice(approved ? '已批准并执行' : '已拒绝，未执行删除')
      setApproval(null)
      await reload()
    } catch (err) {
      const message = err instanceof Error ? err.message : '审批失败'
      if (message.includes('APPROVAL_EXPIRED')) {
        refreshMasterPendingCount()
        setApproval(null)
        setNotice('审批已过期，已刷新待确认列表')
        await reload()
      } else {
        setError(message)
      }
    } finally {
      setDeciding(null)
    }
  }

  // 页签一换，别的页签的浮层就必须收掉；任务页不能被审批抽屉压在右边。
  useEffect(() => {
    if (view !== 'approvals') {
      setApproval(null)
      setDeciding(null)
      setApprovalTab('pending')
    }
    if (view !== 'registry') setSelected(null)
  }, [view])

  async function createAgent(draft: AgentCreateDraft) {
    if (creating) return
    setCreating(true)
    setCreateError('')
    try {
      const displayName = draft.displayName.trim()
      await api('/api/agent-registry/definitions', {
        method: 'POST',
        body: JSON.stringify({
          name: masterAgentSlug(displayName),
          displayName,
          description: draft.description.trim() || undefined,
          scope: draft.scope,
          teamId: draft.scope === 'team' && draft.teamId ? draft.teamId : null,
          role: draft.role || 'custom',
          model: draft.model.trim() || null,
          tools: draft.tools,
          skills: draft.skills,
          systemPrompt: draft.systemPrompt.trim() || undefined,
        }),
      })
      setShowCreate(false)
      setNotice('定义已创建')
      await reload()
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : '创建失败')
    } finally {
      setCreating(false)
    }
  }

  function switchApprovalTab(next: 'pending' | 'history') {
    if (next === approvalTab) return
    setApprovalTab(next)
    setApproval(null)
    setDeciding(null)
    setApprovals([])
    setApprovalApiCount(0)
    setApprovalTotal(0)
    setExpiredApprovalCount(0)
    setApprovalLimit(20)
    setError('')
  }

  const navItems: RegistryNavItem[] = [
    { key: 'artifacts', label: '当前对话产物', icon: PackageOpen },
    { key: 'chat', label: masterName, icon: MessageSquare },
    { key: 'registry', label: '智能体库', icon: LayoutTemplate },
    { key: 'tasks', label: '我的任务', icon: Activity },
    {
      key: 'approvals',
      label: '待你确认',
      icon: ShieldCheck,
      attention: pendingApprovalCount > 0,
    },
  ]

  const embeddedItems: Array<MasterConsoleNavItem<ConsoleView>> = [
    { key: 'artifacts', label: '当前对话产物', icon: PackageOpen },
    { key: 'registry', label: '我的智能体', icon: LayoutTemplate },
    { key: 'tasks', label: '我的任务', icon: Activity },
    { key: 'approvals', label: '待你确认', icon: ShieldCheck, count: approvals.length },
    { key: 'collab', label: '协作团队', icon: UsersRound },
  ]

  const visibleItems = items.filter((item) => !isTestDefinition(item.name))
  const projectItems = visibleItems.slice(0, 4)
  const approvalName = (item: ApprovalView) => approvalDisplayName(item, definitionNames)

  return {
    items,
    approvals,
    definitionNames,
    query,
    setQuery,
    status,
    setStatus,
    loading,
    error,
    notice,
    masterName,
    masterNameMax,
    selected,
    setSelected,
    versions,
    approval,
    setApproval,
    deciding,
    approvalTab,
    setApprovalTab,
    approvalLimit,
    setApprovalLimit,
    pendingApprovalCount,
    expiredApprovalCount,
    approvalApiCount,
    approvalTotal,
    showCreate,
    setShowCreate,
    creating,
    createError,
    view,
    setView,
    knownTools,
    reload,
    renameMaster,
    resetMaster,
    newConversation,
    toggleCreate,
    inspect,
    toggle,
    startDelete,
    decide,
    createAgent,
    switchApprovalTab,
    navItems,
    embeddedItems,
    visibleItems,
    projectItems,
    approvalName,
    chatKey,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

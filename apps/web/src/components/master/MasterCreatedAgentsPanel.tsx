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

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import {
  Activity,
  Bot,
  Copy,
  Loader2,
  MessageCircle,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Search,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react'

import {
  isTestDefinition,
  masterAgentSlug,
  masterFirstJobDraft,
  masterLastRunLabel,
  masterRoleLabel,
  MASTER_CHAT_PANE_ID,
  readableAgentName,
} from './master-utils'
import { masterApi as api } from './master-api'
import { MasterAgentChatDrawer } from './MasterAgentChatDrawer'
import { MasterAgentRunsDrawer } from './MasterAgentRunsDrawer'
import { MasterAgentCreateForm, type AgentCreateDraft } from './MasterAgentCreateForm'
import { MasterAgentEditor } from './MasterAgentEditor'
import { MasterOrgChart } from './MasterOrgChart'
import { judgeAgentHealth } from './master-agent-health'
import type { UnifiedAgentItem, UnifiedAgentPayload } from './master-types'
import { useAiPanelStore } from '@/stores/ai-panel'
import { getChatStoreForPane } from '@/stores/chat-panes'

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
  /** 2026-12-04:列表页要回答"这个智能体到底干过活没有"。 */
  stats?: {
    runs7d: number
    runsTotal: number
    lastRunAt: string | null
    /** 最近一次运行的结局（2026-12-06 起随 stats 一起回）。 */
    lastRunStatus?: string | null
    successRate: number
    costPoints7d: string
  }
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

function dateText(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
}

interface MasterCreatedAgentsPanelProps {
  className?: string
  /** 派活后收起宿主抽屉（AI 面板里的工作区需要，独立页不传）。 */
  onDispatched?: () => void
  /**
   * 派活后是否打开桌面 AI 面板。手机页签内自己切回「对话」，
   * 传 false 免得回桌面时面板被这条移动端操作顺带打开。
   */
  openMasterOnDispatch?: boolean
}

export function MasterCreatedAgentsPanel({
  className = '',
  onDispatched,
  openMasterOnDispatch = true,
}: MasterCreatedAgentsPanelProps) {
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
  /** 智能体一多就找不到人；搜索按名称/机器名/描述过滤，不新增接口。 */
  const [query, setQuery] = useState('')
  /** 批量只做停用/恢复；删除永远逐个走审批，不开放批量。 */
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkBusy, setBulkBusy] = useState(false)
  const [bulkDone, setBulkDone] = useState(0)
  const [editingId, setEditingId] = useState('')
  const [copyingId, setCopyingId] = useState('')
  const [chatTarget, setChatTarget] = useState<AgentDefinitionView | null>(null)
  /** 最近运行记录（2026-12-07）：卡片上只有汇总战绩，点「记录」看最近 5 次明细。 */
  const [runsTarget, setRunsTarget] = useState<AgentDefinitionView | null>(null)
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
  /** 刚建成的智能体：给一条“直接派活”的出口，不再让用户回对话里重述一遍。 */
  const [createdAgent, setCreatedAgent] = useState<{ displayName: string } | null>(null)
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
      setCreatedAgent(null)
      try {
        const displayName = draft.displayName.trim()
        await api('/api/agent-registry/definitions', {
          method: 'POST',
          body: JSON.stringify({
            scope: draft.scope,
            name: masterAgentSlug(displayName),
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
        setCreatedAgent({ displayName })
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

  /**
   * 派活（2026-12-07）。
   *
   * 新建成功条与列表卡片共用：走现成的全局草稿通道（chat store 的 draftInput，
   * MessageInput 会消费），只预填、不自动发送，派什么活由用户补完并亲自按发送。
   * onDispatched 用于收起 AI 面板里的工作区抽屉，让用户直接看到预填好的输入框。
   */
  function dispatchJobTo(displayName: string) {
    // 总管输入框挂在自己的 pane store 上（MasterChatPanel 的 ChatPaneProvider），
    // 写全局 useChatStore 的草稿它读不到；这里必须写同一个 pane。
    getChatStoreForPane(MASTER_CHAT_PANE_ID).setState({
      draftInput: masterFirstJobDraft(displayName),
      draftAutoSend: false,
    })
    if (openMasterOnDispatch) useAiPanelStore.getState().openMaster()
    onDispatched?.()
  }

  function dispatchFirstJob() {
    if (!createdAgent) return
    dispatchJobTo(createdAgent.displayName)
    setCreatedAgent(null)
  }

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

  const keyword = query.trim().toLowerCase()
  const allVisibleDefinitions = definitions.filter((item) => !isTestDefinition(item.name))
  const visibleDefinitions = keyword
    ? allVisibleDefinitions.filter((item) =>
        [item.displayName, item.name, item.description].some((value) =>
          (value ?? '').toLowerCase().includes(keyword),
        ),
      )
    : allVisibleDefinitions
  // 两个编辑器弹层共用同一份工具集：选项只认当前可见定义的并集，不另造清单。
  const knownToolOptions = Array.from(
    new Set(allVisibleDefinitions.flatMap((item) => item.tools)),
  ).sort()
  const hasDefinitions = allVisibleDefinitions.length > 0
  const visibleUnifiedItems = unified
    ? keyword
      ? unified.items.filter((item) =>
          [item.displayName, item.name, item.description].some((value) =>
            (value ?? '').toLowerCase().includes(keyword),
          ),
        )
      : unified.items
    : []
  // 内置定义不属于任何个人，既不批量停，也不批量恢复。
  const selectableDefinitions = visibleDefinitions.filter((item) => !item.isBuiltin)
  const selectedCount = selectableDefinitions.filter((item) => selected.has(item.id)).length

  // 体检摘要(2026-12-07):与卡片角标同一判据,列表顶部先给「有没有病号」的结论。
  // 回收站视图不算体检(已删的不该占关注度)。
  const healthSummary = useMemo(() => {
    let watch = 0
    let dormant = 0
    if (view !== 'deleted') {
      for (const item of visibleDefinitions) {
        const level = judgeAgentHealth({
          runsTotal: item.stats?.runsTotal ?? 0,
          runs7d: item.stats?.runs7d ?? 0,
          successRate: item.stats?.successRate ?? null,
          lastRunAt: item.stats?.lastRunAt ?? null,
        })?.level
        if (level === 'watch') watch++
        else if (level === 'dormant') dormant++
      }
    }
    return { watch, dormant }
  }, [visibleDefinitions, view])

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
      await api(`/api/agent-registry/definitions/${item.id}/clone`, {
        method: 'POST',
        body: JSON.stringify({ displayName: `${source} 副本`, reason: '从我的智能体列表复制' }),
      })
      setNotice(`已复制「${source}」，新的一份在列表里。`)
      await load(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : '复制失败')
    } finally {
      setCopyingId('')
    }
  }

  // 「全部」视图里，注册表项能直接操作：靠这份明细把 id 还原成带 version 的完整定义。
  const defById = new Map(definitions.map((item) => [item.id, item]))

  return (
    <section className={`flex h-full min-h-0 flex-col bg-transparent ${className}`}>
      <header className="flex shrink-0 flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-7 sm:py-6">
        <div className="min-w-0 flex-1">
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
                className={`rounded-md px-2.5 py-1 text-size-caption transition ${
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
                className={`rounded-md px-2.5 py-1 text-size-caption transition ${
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
                className={`rounded-md px-2.5 py-1 text-size-caption transition ${
                  view === 'all'
                    ? 'bg-master-soft-3 text-master-ink'
                    : 'text-master-ink-subtle hover:text-master-ink'
                }`}
              >
                全部（三套）
              </button>
            </div>
            <label className="relative inline-flex items-center">
              <Search className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-master-ink-faint" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜智能体"
                aria-label="搜索智能体"
                className="h-8 w-40 rounded-md border border-master-line bg-master-surface pl-7 pr-2 text-size-caption text-master-ink outline-none transition placeholder:text-master-ink-faint focus:border-stroke-focus"
              />
            </label>
          </div>
          <p className="mt-1 max-w-[680px] text-size-label leading-5 text-master-ink-subtle">
            {view === 'deleted'
              ? '删掉的智能体在这躺 30 天，期间可以恢复；超过 30 天才会真正清掉。'
              : view === 'all'
                ? '注册表、工作台、子智能体角色三处各存一份，这里一次看全；每项标明来源和能做的动作，改动仍回原处。'
                : '当前账号创建的全部智能体定义都在这里，不按某一次对话或入口裁剪；总管能调度、停用和删除。跑过的任务去「我的任务」看。'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {view === 'active' && (
            <button
              type="button"
              onClick={() => {
                setCreateError('')
                setCreateOpen((open) => !open)
              }}
              aria-expanded={createOpen}
              className="inline-flex items-center gap-1.5 rounded-md bg-master-ink px-3 py-2 text-size-label font-medium text-master-surface transition hover:opacity-90"
            >
              <Plus className={`h-3.5 w-3.5 transition ${createOpen ? 'rotate-45' : ''}`} />
              {createOpen ? '收起新建' : '新建智能体'}
            </button>
          )}
          <button
            type="button"
            onClick={() => void load(false)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-master-line bg-master-surface px-3 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </button>
        </div>
      </header>

      {createOpen && view === 'active' && (
        <div className="shrink-0 px-4 sm:px-7 pt-4">
          <MasterAgentCreateForm
            knownTools={knownTools}
            knownSkills={knownSkills}
            busy={creating}
            error={createError}
            onSubmit={createAgent}
            onCancel={() => setCreateOpen(false)}
          />
        </div>
      )}

      {selectedCount > 0 && (
        <div className="shrink-0 px-4 sm:px-7 pt-4">
          <div className="flex flex-wrap items-center gap-2 rounded-md border border-master-line-2 bg-master-soft-2 px-3 py-2 text-size-label text-master-ink-muted">
            <span>已选 {selectedCount} 个</span>
            {bulkBusy ? (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                正在处理 {bulkDone}/{selectedCount}…
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void bulkAction(view === 'deleted' ? 'restore' : 'disable')}
                  className="rounded-md border border-master-line bg-master-surface px-2.5 py-1 text-size-caption text-master-ink transition hover:bg-master-soft-3"
                >
                  {view === 'deleted' ? '恢复所选' : '停用所选'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(new Set())}
                  className="rounded-md px-2 py-1 text-size-caption text-master-ink-subtle transition hover:bg-master-soft-3"
                >
                  清空选择
                </button>
              </>
            )}
            <span className="text-size-caption text-master-ink-faint">
              删除不参与批量：每次删除都要你亲手确认名字。
            </span>
          </div>
        </div>
      )}

      {(notice || error || createdAgent) && (
        <div className="shrink-0 px-4 sm:px-7 pt-4">
          {createdAgent && (
            <div className="mb-2 flex flex-wrap items-center gap-2 rounded-md border border-master-green-soft bg-master-green-soft px-4 py-2.5 text-size-label text-master-green">
              <span>「{createdAgent.displayName}」建好了，下一步直接派活。</span>
              <button
                type="button"
                onClick={dispatchFirstJob}
                className="inline-flex items-center gap-1 rounded-md bg-master-ink px-2.5 py-1 text-size-caption font-medium text-master-surface transition hover:opacity-90"
              >
                <MessageCircle className="h-3 w-3" />
                让总管派第一个活
              </button>
              <button
                type="button"
                onClick={() => setCreatedAgent(null)}
                className="rounded-md px-1.5 py-1 text-size-caption text-master-green underline underline-offset-2 transition hover:opacity-80"
              >
                稍后
              </button>
            </div>
          )}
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

      <div className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-7 pb-8">
        {view === 'all' ? (
          <div className="pt-5">
            {unifiedLoading && !unified ? (
              <p className="py-16 text-center text-size-label text-master-ink-faint">
                正在把三套体系的智能体汇到一起…
              </p>
            ) : unifiedError ? (
              <div className="rounded-md border border-master-red-soft bg-master-red-soft px-4 py-2.5 text-size-label text-master-red">
                <p>三套体系这次没汇到一起：{unifiedError}</p>
                <p className="mt-1">
                  可以先切到「日常」逐个看，修好后这里自动恢复；也可以
                  <button
                    type="button"
                    onClick={() => void loadUnified(false)}
                    className="ml-1 underline underline-offset-2"
                  >
                    重试
                  </button>
                  。
                </p>
              </div>
            ) : unified ? (
              <>
                <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-master-line bg-master-soft px-3 py-2 text-size-label text-master-ink-muted">
                  <span className="font-semibold text-master-ink">
                    共 {unified.counts.total} 个
                  </span>
                  <span>注册表 {unified.counts.registry}</span>
                  <span className="text-master-ink-faint">·</span>
                  <span>工作台 {unified.counts.workspace}</span>
                  <span className="text-master-ink-faint">·</span>
                  <span>子智能体角色 {unified.counts.subagentRole}</span>
                  {/* 两种看法：清单用来操作，组织用来看编制。 */}
                  <div className="ml-auto inline-flex rounded-md border border-master-line bg-master-surface p-0.5">
                    {(
                      [
                        { key: 'list', label: '清单' },
                        { key: 'org', label: '组织' },
                      ] as const
                    ).map((option) => (
                      <button
                        key={option.key}
                        type="button"
                        onClick={() => setLayout(option.key)}
                        aria-pressed={layout === option.key}
                        className={`rounded px-2.5 py-0.5 text-size-caption transition ${
                          layout === option.key
                            ? 'bg-master-soft-3 text-master-ink'
                            : 'text-master-ink-muted hover:text-master-ink'
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
                {unified.degraded.length > 0 && (
                  <p className="mb-4 rounded-md border border-master-orange-soft bg-master-orange-soft px-3 py-2 text-size-label text-master-orange">
                    {unified.degraded.map((key) => DEGRADED_LABELS[key] ?? key).join('、')}{' '}
                    暂时读不到，下面只显示读到的部分。
                  </p>
                )}
                {visibleUnifiedItems.length === 0 ? (
                  <EmptyState
                    title={keyword ? '没有匹配的智能体' : '三套体系里都还没有智能体'}
                    body={
                      keyword
                        ? `换个关键词试试；当前搜的是「${query.trim()}」。`
                        : '跟总管说一句“帮我建一个…”，或者去工作台上架一个；建好后这里会一次列全。'
                    }
                  />
                ) : layout === 'org' ? (
                  <MasterOrgChart items={visibleUnifiedItems} />
                ) : (
                  UNIFIED_SOURCE_ORDER.map((source) => {
                    const group = visibleUnifiedItems.filter((item) => item.source === source)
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
                          {source === 'workspace' && (
                            <Link
                              href="/agents/create"
                              className="ml-auto inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2 py-1 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
                            >
                              <Plus className="h-3 w-3" />
                              新建智能体
                            </Link>
                          )}
                        </div>
                        <ul className="grid gap-2.5 md:grid-cols-2">
                          {group.map((item) => {
                            const reg = defById.get(item.id)
                            return (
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
                                {item.source === 'registry' && reg ? (
                                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setChatTarget(reg)}
                                      disabled={reg.status !== 'active'}
                                      className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      <MessageCircle className="h-3.5 w-3.5" />
                                      对话
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => dispatchJobTo(reg.displayName)}
                                      disabled={reg.status !== 'active'}
                                      data-testid={`agent-dispatch-${reg.id}`}
                                      className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      <Send className="h-3.5 w-3.5" />
                                      派活
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingId(reg.id)}
                                      className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                      编辑
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setRunsTarget(reg)}
                                      data-testid={`agent-runs-${reg.id}`}
                                      className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
                                    >
                                      <ScrollText className="h-3.5 w-3.5" />
                                      记录
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void toggleDefinition(reg)}
                                      disabled={busyId === reg.id}
                                      className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                      {busyId === reg.id ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      ) : reg.status === 'active' ? (
                                        <PauseCircle className="h-3.5 w-3.5" />
                                      ) : (
                                        <PlayCircle className="h-3.5 w-3.5" />
                                      )}
                                      {reg.status === 'active' ? '停用' : '启用'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openDelete(reg)}
                                      disabled={busyId === reg.id || reg.isBuiltin}
                                      className="inline-flex items-center gap-1 rounded-md border border-master-red-soft bg-master-surface px-2.5 py-1.5 text-size-caption text-master-red transition hover:bg-master-red-soft disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      删除
                                    </button>
                                  </div>
                                ) : (
                                  <div className="mt-2 flex flex-wrap items-center gap-2 text-size-caption text-master-ink-faint">
                                    {item.source === 'workspace' ? (
                                      <span className="inline-flex flex-wrap items-center gap-2">
                                        {item.dispatchable ? (
                                          <span
                                            className="inline-flex items-center gap-1 rounded-md bg-master-green-soft px-1.5 py-0.5 text-size-caption text-master-green"
                                            data-testid={`workspace-dispatchable-${item.id}`}
                                          >
                                            <Sparkles className="h-3 w-3" />
                                            已接调度{' '}
                                            {readableAgentName(item.definitionName, '待命名智能体')}
                                          </span>
                                        ) : (
                                          <span className="rounded-md bg-master-soft-3 px-1.5 py-0.5 text-size-caption text-master-ink-subtle">
                                            未接调度
                                          </span>
                                        )}
                                        <Link
                                          href={`/agents/${item.id}`}
                                          className="underline underline-offset-2 transition hover:text-master-ink"
                                        >
                                          去工作台看这个智能体
                                        </Link>
                                        {/*
                                          2026-12-06 修：这里原先指到 /agents/edit/<id>，那是**市场智能体资料**编辑页
                                          （改名字/封面/分类/价格），不是提示词与模型 —— 用户点开改不到提示词。
                                          提示词/模型/温度属于 agent_definitions，正主是面板内的 MasterAgentEditor；
                                          未接调度的条目没有定义可编，不给这个入口。
                                        */}
                                        {item.definitionId ? (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setWorkspaceEditingId(item.definitionId ?? '')
                                            }
                                            className="underline underline-offset-2 transition hover:text-master-ink"
                                          >
                                            编辑提示词与模型
                                          </button>
                                        ) : (
                                          <span className="text-master-ink-faint">
                                            还没接调度，没有可编辑的提示词
                                          </span>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setWorkspaceDeleteTarget(item)
                                            setWorkspaceDeleteError('')
                                          }}
                                          className="inline-flex items-center gap-1 text-master-red transition hover:opacity-80"
                                        >
                                          <Trash2 className="h-3 w-3" />
                                          删除
                                        </button>
                                      </span>
                                    ) : item.source === 'subagent-role' ? (
                                      <span className="inline-flex flex-wrap items-center gap-2">
                                        <Link
                                          href="/subagents"
                                          className="underline underline-offset-2 transition hover:text-master-ink"
                                        >
                                          去子智能体页管理角色
                                        </Link>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setRoleDeleteTarget(item)
                                            setRoleDeleteError('')
                                            setNotice('')
                                          }}
                                          className="inline-flex items-center gap-1 rounded-md border border-master-red-soft bg-master-surface px-2 py-1 text-size-caption text-master-red transition hover:bg-master-red-soft"
                                        >
                                          <Trash2 className="h-3 w-3" />
                                          删除角色
                                        </button>
                                      </span>
                                    ) : (
                                      <span>可做：{item.actions.map(actionLabel).join(' / ')}</span>
                                    )}
                                  </div>
                                )}
                              </li>
                            )
                          })}
                        </ul>
                      </section>
                    )
                  })
                )}
              </>
            ) : null}
          </div>
        ) : loading && !hasDefinitions ? (
          <p className="py-16 text-center text-size-label text-master-ink-faint">
            正在读取你创建的智能体…
          </p>
        ) : !hasDefinitions && !error ? (
          <EmptyState
            title={view === 'deleted' ? '回收站是空的' : '还没有你自己的智能体'}
            body={
              view === 'deleted'
                ? '被删掉的智能体会在这躺 30 天，期间随时能恢复；这里空着说明没有待恢复的东西。'
                : '跟总管说一句“帮我建一个…”，或者从 AI 智能体页创建；创建后这里会按当前账号全部列出来。跑过的任务在「我的任务」里。'
            }
          />
        ) : (
          <>
            {hasDefinitions && (
              <section className="pt-5">
                <div className="mb-3 flex flex-wrap items-baseline gap-2">
                  <h3 className="text-size-strong font-semibold text-master-ink">
                    {view === 'deleted' ? '回收站里的' : '我创建的智能体'}
                  </h3>
                  <span className="rounded-md bg-master-soft-3 px-2 py-0.5 text-size-caption text-master-ink-subtle">
                    {visibleDefinitions.length}
                  </span>
                  <span className="text-size-caption text-master-ink-faint">
                    按创建者归属，不按某一次对话裁剪
                  </span>
                </div>
                {(healthSummary.watch > 0 || healthSummary.dormant > 0) && (
                  <div
                    data-testid="agent-health-summary"
                    className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-master-line bg-master-soft px-3 py-2 text-size-caption"
                  >
                    <Activity
                      className="h-3.5 w-3.5 shrink-0 text-master-gold"
                      aria-hidden="true"
                    />
                    <span className="text-master-ink-muted">体检：</span>
                    {healthSummary.watch > 0 && (
                      <span className="font-medium text-master-orange">
                        {healthSummary.watch} 个需关注（成功率不足一半）
                      </span>
                    )}
                    {healthSummary.dormant > 0 && (
                      <span className="text-master-ink-subtle">
                        {healthSummary.dormant} 个沉睡（两周没接派单）
                      </span>
                    )}
                  </div>
                )}
                {visibleDefinitions.length === 0 ? (
                  <EmptyState
                    title="没有匹配的智能体"
                    body={`换个关键词试试；当前搜的是「${query.trim()}」。`}
                  />
                ) : (
                  <ul className="grid gap-2.5 md:grid-cols-2">
                    {visibleDefinitions.map((item) => (
                      <AgentDefinitionCard
                        key={item.id}
                        item={item}
                        busy={busyId === item.id}
                        copying={copyingId === item.id}
                        deleted={view === 'deleted'}
                        selected={selected.has(item.id)}
                        onToggleSelect={() => toggleSelect(item.id)}
                        onToggle={() => void toggleDefinition(item)}
                        onDelete={() => openDelete(item)}
                        onRestore={() => void restoreDefinition(item)}
                        onEdit={() => setEditingId(item.id)}
                        onCopy={() => void copyDefinition(item)}
                        onChat={() => setChatTarget(item)}
                        onRuns={() => setRunsTarget(item)}
                        onDispatch={() => dispatchJobTo(item.displayName)}
                      />
                    ))}
                  </ul>
                )}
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

      {editingId && (
        <MasterAgentEditor
          definitionId={editingId}
          knownTools={knownToolOptions}
          knownSkills={[]}
          onClose={() => setEditingId('')}
          onSaved={(text) => {
            setNotice(text)
            setEditingId('')
            void load(true)
          }}
        />
      )}

      {workspaceEditingId && (
        <MasterAgentEditor
          definitionId={workspaceEditingId}
          knownTools={knownToolOptions}
          knownSkills={[]}
          onClose={() => setWorkspaceEditingId('')}
          onSaved={(text) => {
            setNotice(text)
            setWorkspaceEditingId('')
            void load(true)
          }}
        />
      )}

      {chatTarget && (
        <MasterAgentChatDrawer
          agent={{
            id: chatTarget.id,
            name: chatTarget.name,
            displayName: chatTarget.displayName,
            description: chatTarget.description,
            role: chatTarget.role,
          }}
          onClose={() => setChatTarget(null)}
        />
      )}

      {runsTarget && (
        <MasterAgentRunsDrawer
          agent={{
            id: runsTarget.id,
            name: runsTarget.name,
            displayName: runsTarget.displayName,
          }}
          onClose={() => setRunsTarget(null)}
        />
      )}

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
                <h3
                  id="delete-agent-title"
                  className="text-size-title font-semibold text-master-ink"
                >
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
      {roleDeleteTarget && (
        <div className="fixed inset-0 z-modal flex items-center justify-center px-4">
          <button
            type="button"
            aria-label="关闭角色删除确认"
            className="absolute inset-0 bg-black/35"
            onClick={() => {
              if (!roleDeleteBusy) setRoleDeleteTarget(null)
            }}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-role-title"
            className="relative w-full max-w-[440px] rounded-xl border border-master-line-3 bg-master-surface p-5 shadow-elevation-xl"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-master-red-soft">
                <Trash2 className="h-4 w-4 text-master-red" />
              </span>
              <div className="min-w-0">
                <h3
                  id="delete-role-title"
                  className="text-size-title font-semibold text-master-ink"
                >
                  删除角色「{roleDeleteTarget.displayName}」？
                </h3>
                <p className="mt-1 text-size-label leading-5 text-master-ink-muted">
                  子智能体角色只存在服务进程里，没有回收站，删掉不能恢复；需要时只能重新创建。正在用这个角色的派单可能中断。
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-md border border-master-red-soft bg-master-canvas px-3 py-2.5 text-size-label leading-5 text-master-ink-muted">
              只删除这一个角色，不影响其他智能体；已经跑过的任务记录和产物都保留。
            </p>

            {roleDeleteError && (
              <p className="mt-2 rounded-md bg-master-red-soft px-3 py-2 text-size-label text-master-red">
                {roleDeleteError}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRoleDeleteTarget(null)}
                disabled={roleDeleteBusy}
                className="rounded-md border border-master-line bg-master-surface px-3.5 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft-2 disabled:opacity-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void confirmRoleDelete()}
                disabled={roleDeleteBusy}
                className="inline-flex items-center gap-1.5 rounded-md bg-master-red px-3.5 py-2 text-size-label font-medium text-white transition hover:bg-master-red disabled:cursor-not-allowed disabled:opacity-50"
              >
                {roleDeleteBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {roleDeleteBusy ? '正在删除…' : '确认删除角色'}
              </button>
            </div>
          </div>
        </div>
      )}
      {workspaceDeleteTarget && (
        <div className="fixed inset-0 z-modal flex items-center justify-center px-4">
          <button
            type="button"
            aria-label="关闭工作台智能体删除确认"
            className="absolute inset-0 bg-black/35"
            onClick={() => {
              if (!workspaceDeleteBusy) setWorkspaceDeleteTarget(null)
            }}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-workspace-title"
            className="relative w-full max-w-[440px] rounded-xl border border-master-line-3 bg-master-surface p-5 shadow-elevation-xl"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-master-red-soft">
                <Trash2 className="h-4 w-4 text-master-red" />
              </span>
              <div className="min-w-0">
                <h3
                  id="delete-workspace-title"
                  className="text-size-title font-semibold text-master-ink"
                >
                  删除智能体「{workspaceDeleteTarget.displayName}」？
                </h3>
                <p className="mt-1 text-size-label leading-5 text-master-ink-muted">
                  这是物理删除，删掉不能恢复。分类归档和任务记录会一并清理；已接进总管的调度定义会一并停用，总管不会再找到它派活。
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-md border border-master-red-soft bg-master-canvas px-3 py-2.5 text-size-label leading-5 text-master-ink-muted">
              只删除这一个智能体，其他智能体和定义不受影响。如果它有结算记录，服务端会直接拒绝，不会部分删除。
            </p>

            {workspaceDeleteError && (
              <p className="mt-2 rounded-md bg-master-red-soft px-3 py-2 text-size-label text-master-red">
                {workspaceDeleteError}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setWorkspaceDeleteTarget(null)}
                disabled={workspaceDeleteBusy}
                className="rounded-md border border-master-line bg-master-surface px-3.5 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft-2 disabled:opacity-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void confirmWorkspaceDelete()}
                disabled={workspaceDeleteBusy}
                className="inline-flex items-center gap-1.5 rounded-md bg-master-red px-3.5 py-2 text-size-label font-medium text-white transition hover:bg-master-red disabled:cursor-not-allowed disabled:opacity-50"
              >
                {workspaceDeleteBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {workspaceDeleteBusy ? '正在删除…' : '确认删除智能体'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

function AgentDefinitionCard({
  item,
  busy,
  copying,
  deleted,
  selected,
  onToggleSelect,
  onToggle,
  onDelete,
  onRestore,
  onEdit,
  onCopy,
  onChat,
  onRuns,
  onDispatch,
}: {
  item: AgentDefinitionView
  busy: boolean
  copying: boolean
  deleted: boolean
  selected: boolean
  onToggleSelect: () => void
  onToggle: () => void
  onDelete: () => void
  onRestore: () => void
  onEdit: () => void
  onCopy: () => void
  onChat: () => void
  onRuns: () => void
  onDispatch: () => void
}) {
  const active = item.status === 'active'
  const runsTotal = item.stats?.runsTotal ?? 0
  const runs7d = item.stats?.runs7d ?? 0
  const lastRunAt = item.stats?.lastRunAt ?? ''
  const lastRunLabel = masterLastRunLabel(item.stats?.lastRunStatus)
  // 2026-12-07：没有中文的展示名（__e2e_del_xxx / ws_xxx 这类机器名）不裸显，统一回落。
  const name = readableAgentName(item.displayName, '未命名智能体')
  // 体检(2026-12-07):低成功率高亮 / 沉睡标记,判据单源在 master-agent-health.ts
  const health = judgeAgentHealth({
    runsTotal,
    runs7d,
    successRate: item.stats?.successRate ?? null,
    lastRunAt: lastRunAt || null,
  })
  return (
    <li
      className={`rounded-lg border bg-master-canvas px-4 py-3.5 transition hover:bg-master-surface ${
        selected
          ? 'border-master-gold-soft'
          : health
            ? `${health.borderClass} hover:border-master-line-2`
            : 'border-master-soft-4 hover:border-master-line-2'
      }`}
    >
      <div className="flex items-start gap-3">
        {!item.isBuiltin && (
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggleSelect}
            aria-label={`选择 ${name}`}
            className="mt-2 h-3.5 w-3.5 shrink-0 accent-master-gold"
          />
        )}
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-master-soft-3">
          <Bot className="h-4 w-4 text-master-gold" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="truncate text-size-body font-semibold text-master-ink">{name}</h4>
            <span
              className={`rounded-md px-2 py-0.5 text-size-caption ${
                STATUS_STYLES[item.status] ?? 'bg-master-soft text-master-ink-muted'
              }`}
            >
              {item.status === 'active' ? '可用' : item.status === 'disabled' ? '已停用' : '不可用'}
            </span>
            {health && (
              <span
                title={health.hint}
                className={`rounded-md px-2 py-0.5 text-size-caption ${health.badgeClass}`}
              >
                {health.label}
              </span>
            )}
          </div>
          {item.description && (
            <p className="mt-1.5 line-clamp-2 text-size-label leading-5 text-master-ink-muted">
              {item.description}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-size-caption text-master-ink-faint">
            <span>{SCOPE_LABELS[item.scope] ?? '未知范围'}</span>
            <span>· {masterRoleLabel(item.role)}</span>
            <span>· v{item.version}</span>
            <span>· {item.tools.length} 个工具</span>
            {item.updatedAt && <span>· {dateText(item.updatedAt)} 更新</span>}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-size-caption text-master-ink-subtle">
            <span>{runsTotal > 0 ? `派过 ${runsTotal} 次` : '还没派过单'}</span>
            {runs7d > 0 && <span>· 近 7 天 {runs7d} 次</span>}
            {/* 全失败也要给 0%，不能被 successRate>0 挡掉。 */}
            {runs7d > 0 && item.stats && (
              <span>· 成功率 {Math.round(item.stats.successRate * 100)}%</span>
            )}
            {runsTotal > 0 && lastRunAt && <span>· 最近 {dateText(lastRunAt)}</span>}
            {lastRunLabel && <span>· {lastRunLabel}</span>}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {deleted ? (
              <button
                type="button"
                onClick={onRestore}
                disabled={busy || item.isBuiltin}
                className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
                恢复
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onChat}
                  disabled={!active}
                  className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  对话
                </button>
                <button
                  type="button"
                  onClick={onDispatch}
                  disabled={!active}
                  data-testid={`agent-card-dispatch-${item.id}`}
                  className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  派活
                </button>
                <button
                  type="button"
                  onClick={onEdit}
                  className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  编辑
                </button>
                <button
                  type="button"
                  onClick={onRuns}
                  data-testid={`agent-runs-card-${item.id}`}
                  className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
                >
                  <ScrollText className="h-3.5 w-3.5" />
                  记录
                </button>
                <button
                  type="button"
                  onClick={onCopy}
                  disabled={copying}
                  className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {copying ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  复制
                </button>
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
              </>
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
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-master-soft-2">
        <Sparkles className="h-5 w-5 text-master-gold" />
      </span>
      <h3 className="mt-4 text-size-strong font-semibold text-master-ink">{title}</h3>
      <p className="mt-1.5 max-w-[420px] text-size-label leading-5 text-master-ink-subtle">
        {body}
      </p>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

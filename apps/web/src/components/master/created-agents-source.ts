// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 「我的智能体」的取数层：状态、加载、新建与轮询；动作层只拿它返回的对象干活。 */
'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'

import {} from '@/hooks/use-master-pending-count'
import type { AgentChatTarget } from './MasterAgentChatDrawer'
import type { UnifiedAgentItem } from './master-types'
import type { AgentDefinitionView } from './created-agents-card-meta'
import type { BulkActionReceipt, CreatedAgentsSourceView } from './created-agents-source-contracts'
import { useAgentCatalog } from './created-agents-catalog'
import { useCreatedAgentsSourceCreate } from './created-agents-source-create'
import { useCreatedAgentsSourceFeed } from './created-agents-source-feed'
import { useCreatedAgentsSourceShortcuts } from './created-agents-source-shortcuts'

export type { BulkActionReceipt, BulkActionReceiptItem } from './created-agents-source-contracts'

export function useCreatedAgentsSource() {
  const t = useTranslations('createdAgentsSource')
  // 稳定文案依赖：避免翻译函数换新导致轮询回调/事件监听反复重挂与重复请求。
  const loadFailedText = t('loadFailed')
  const loadUnifiedFailedText = t('loadUnifiedFailed')
  const createFailedText = t('createFailed')
  const [notice, setNotice] = useState('')
  const [bulkReceipt, setBulkReceipt] = useState<BulkActionReceipt | null>(null)
  const [busyId, setBusyId] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<AgentDefinitionView | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  /** 视图：日常列表 / 30 天回收站。删除是软删，恢复不该只在接口里存在。 */
  const [view, setView] = useState<CreatedAgentsSourceView>('active')
  /** 批量只做停用/恢复；删除永远逐个走审批，不开放批量。 */
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkBusy, setBulkBusy] = useState(false)
  const [bulkDone, setBulkDone] = useState(0)
  const [editingId, setEditingId] = useState('')
  /** 系统内置定义只读查看：与编辑共用同一抽屉，但字段全部禁用、无保存。 */
  const [viewingId, setViewingId] = useState('')
  const [copyingId, setCopyingId] = useState('')
  const [chatTarget, setChatTarget] = useState<AgentChatTarget | null>(null)
  /** O71 建完即派活：刚建好的智能体单独记一份，成功条上给「立即派活」直达按钮，
   *  不让人建完再去列表里找它点对话。点开派活或关闭成功条即清掉。 */
  const [justCreated, setJustCreated] = useState<AgentChatTarget | null>(null)
  /** 子智能体角色删除：没有回收站，删掉不能恢复；确认弹层要把这句话写在明面上。 */
  const [roleDeleteTarget, setRoleDeleteTarget] = useState<UnifiedAgentItem | null>(null)
  const [roleDeleteBusy, setRoleDeleteBusy] = useState(false)
  const [roleDeleteError, setRoleDeleteError] = useState('')
  /** 子智能体角色就地编辑：点「编辑角色」弹表单，改完 PUT 回 /api/subagents/roles/custom/{id}。 */
  const [roleEditTarget, setRoleEditTarget] = useState<UnifiedAgentItem | null>(null)
  /** 工作台智能体删除：物理删 agents 行，走一次自有确认弹层（禁原生 confirm）。 */
  const [workspaceDeleteTarget, setWorkspaceDeleteTarget] = useState<UnifiedAgentItem | null>(null)
  const [workspaceDeleteBusy, setWorkspaceDeleteBusy] = useState(false)
  const [workspaceDeleteError, setWorkspaceDeleteError] = useState('')
  /** 工作台条目「编辑提示词与模型」打开的正是定义编辑器（此前误跳市场资料页）。 */
  const [workspaceEditingId, setWorkspaceEditingId] = useState('')
  /**
   * 新建入口直接长在这一页（总管主路径），不再只藏在不 embedded 的旧控制台里。
   * 2026-12-06：/master 渲染的是本面板，旧控制台的新建表单这一页根本看不到。
   */
  const [createOpen, setCreateOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  /** 两种看法：清单用来操作，组织用来看编制（2026-12-06）。 */
  const [layout, setLayout] = useState<'list' | 'org'>('list')
  /**
   * 智能体库关键词（2026-12-11）：只在「在用的 / 回收站」两档生效。
   * 纯本地过滤、不打接口——列表本来就整份在手，边打边过滤比远程搜索快。
   */
  const [keyword, setKeyword] = useState('')

  const feed = useCreatedAgentsSourceFeed({
    view,
    loadFailedText,
    loadUnifiedFailedText,
  })
  const { knownTools, knownSkills } = useAgentCatalog(feed.definitions)
  useCreatedAgentsSourceShortcuts({ setViewingId, setChatTarget })
  const createAgent = useCreatedAgentsSourceCreate({
    creating,
    setCreating,
    setCreateError,
    setNotice,
    setJustCreated,
    setCreateOpen,
    load: feed.load,
    loadUnified: feed.loadUnified,
    createFailedText,
  })

  return {
    ...feed,
    bulkBusy,
    bulkDone,
    bulkReceipt,
    busyId,
    chatTarget,
    copyingId,
    createAgent,
    createError,
    createOpen,
    creating,
    deleteBusy,
    deleteError,
    deleteTarget,
    editingId,
    justCreated,
    keyword,
    knownSkills,
    knownTools,
    layout,
    notice,
    roleDeleteBusy,
    roleDeleteError,
    roleDeleteTarget,
    roleEditTarget,
    selected,
    setBulkBusy,
    setBulkDone,
    setBulkReceipt,
    setBusyId,
    setChatTarget,
    setCopyingId,
    setCreateError,
    setCreateOpen,
    setCreating,
    setDeleteBusy,
    setDeleteError,
    setDeleteTarget,
    setEditingId,
    setJustCreated,
    setKeyword,
    setLayout,
    setNotice,
    setRoleDeleteBusy,
    setRoleDeleteError,
    setRoleDeleteTarget,
    setRoleEditTarget,
    setSelected,
    setView,
    setViewingId,
    setWorkspaceDeleteBusy,
    setWorkspaceDeleteError,
    setWorkspaceDeleteTarget,
    setWorkspaceEditingId,
    view,
    viewingId,
    workspaceDeleteBusy,
    workspaceDeleteError,
    workspaceDeleteTarget,
    workspaceEditingId,
  }
}

export type CreatedAgentsSource = ReturnType<typeof useCreatedAgentsSource>
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」共享屏的本地交互状态（2026-12-10 O76 第三十二刀），从 MasterScreen 原样抽出。
 *
 * 只装"屏自己说了算"的东西：输入草稿、四个抽屉开关、两条删除确认、被编辑的定义 id。
 * 会话数据、智能体清单、发送动作都由宿主注入，这里不碰网络。
 */
import { useEffect, useState } from 'react'
import { buildPageAssistPrompt } from '@ihui/shared/chat/page-assist'
import type { MasterAgentSummary, SharedMasterScreenProps } from './master-screen-types'

export interface MasterScreenUi {
  draft: string
  setDraft: (text: string) => void
  inputFocused: boolean
  setInputFocused: (value: boolean) => void
  moreOpen: boolean
  setMoreOpen: (open: boolean) => void
  historyOpen: boolean
  setHistoryOpen: (open: boolean) => void
  agentsOpen: boolean
  setAgentsOpen: (open: boolean) => void
  memoryOpen: boolean
  setMemoryOpen: (open: boolean) => void
  personaOpen: boolean
  setPersonaOpen: (open: boolean) => void
  reportsOpen: boolean
  setReportsOpen: (open: boolean) => void
  operationLogOpen: boolean
  setOperationLogOpen: (open: boolean) => void
  createOpen: boolean
  setCreateOpen: (open: boolean) => void
  agentConfirmId: string | null
  setAgentConfirmId: (id: string | null) => void
  definitionConfirmId: string | null
  setDefinitionConfirmId: (id: string | null) => void
  editingDefinitionId: string
  setEditingDefinitionId: (id: string) => void
  canSend: boolean
  canEditDefinition: boolean
  pendingAgent: MasterAgentSummary | null
  pendingDefinition: MasterAgentSummary | null
  originLabel: string | null
  submit: (text?: string) => void
  interruptAndSend: () => void
  useOrigin: () => void
  toggleHistory: () => void
  toggleAgents: () => void
  toggleMemory: () => void
  togglePersona: () => void
  openReports: () => void
  toggleOperationLog: () => void
}

export function useMasterScreenUi(props: SharedMasterScreenProps): MasterScreenUi {
  const {
    sending,
    onSend,
    onInterruptAndSend,
    agents,
    agentDraftLoader,
    agentDraftSaver,
    onRefreshSessions,
    onRefreshAgents,
    memory,
    originPageName = null,
    originEntityId = null,
    originPathname = null,
    prefillDraft = null,
    prefillToken = null,
  } = props
  const [draft, setDraft] = useState('')
  // 2026-12-16：失败任务卡选「原样重试 / 换人重跑 / 我接手」后，把恢复指令预填进输入框。
  // 只看 token 变化：同一份预填不会在用户改完再打开时又盖回来。
  useEffect(() => {
    const text = typeof prefillDraft === 'string' ? prefillDraft.trim() : ''
    if (!text || !prefillToken) return
    setDraft(text)
  }, [prefillDraft, prefillToken])
  const [inputFocused, setInputFocused] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [agentsOpen, setAgentsOpen] = useState(false)
  const [memoryOpen, setMemoryOpen] = useState(false)
  const [personaOpen, setPersonaOpen] = useState(false)
  const [reportsOpen, setReportsOpen] = useState(false)
  const [operationLogOpen, setOperationLogOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [agentConfirmId, setAgentConfirmId] = useState<string | null>(null)
  const [definitionConfirmId, setDefinitionConfirmId] = useState<string | null>(null)
  const [editingDefinitionId, setEditingDefinitionId] = useState('')

  const canSend = draft.trim().length > 0 && !sending
  const canEditDefinition = !!agentDraftLoader && !!agentDraftSaver

  const submit = (textOverride?: string) => {
    const text = (textOverride ?? draft).trim()
    if (!text || sending) return
    setDraft('')
    onSend(text)
  }

  /** 流式中「打断并发送」：先清草稿并交给宿主停流+重发；宿主不提供该能力时不动作。 */
  const interruptAndSend = () => {
    const text = draft.trim()
    if (!text || !sending || !onInterruptAndSend) return
    setDraft('')
    onInterruptAndSend(text)
  }

  const toggleHistory = () => {
    const next = !historyOpen
    setHistoryOpen(next)
    setAgentsOpen(false)
    setReportsOpen(false)
    // 每次打开都重取:会话可能在另一台设备上刚新建过
    if (next) onRefreshSessions?.()
  }

  const toggleAgents = () => {
    const next = !agentsOpen
    setAgentsOpen(next)
    setHistoryOpen(false)
    setReportsOpen(false)
    setAgentConfirmId(null)
    // 每次打开都重取:智能体可能刚在 Web 端新建或删掉
    if (next) onRefreshAgents?.()
  }

  /**
   * 记忆抽屉:记忆会在对话里随时增长(说一句「记住…」就多一条),
   * 所以每次打开都重取一次,和会话/智能体抽屉同一条规矩。
   */
  const toggleMemory = () => {
    const next = !memoryOpen
    setMemoryOpen(next)
    setHistoryOpen(false)
    setAgentsOpen(false)
    setReportsOpen(false)
    if (next) memory?.onRefresh?.()
  }

  /** 偏好抽屉:每次打开都按宿主当前值刷新,Web 端刚改过也能立刻看到 */
  const togglePersona = () => {
    const next = !personaOpen
    setPersonaOpen(next)
    setHistoryOpen(false)
    setAgentsOpen(false)
    setMemoryOpen(false)
    setReportsOpen(false)
  }

  /** 值班汇报抽屉:每次打开都让宿主补一拍新鲜数据，并收起其他抽屉避免叠层。 */
  const openReports = () => {
    setReportsOpen(true)
    setHistoryOpen(false)
    setAgentsOpen(false)
    setMemoryOpen(false)
    setPersonaOpen(false)
    setOperationLogOpen(false)
  }

  /** 操作记录抽屉：只读服务端审计链，打开时由抽屉自己重读第一页并收起其他抽屉。 */
  const toggleOperationLog = () => {
    const next = !operationLogOpen
    setOperationLogOpen(next)
    setHistoryOpen(false)
    setAgentsOpen(false)
    setMemoryOpen(false)
    setPersonaOpen(false)
    setReportsOpen(false)
  }

  /** 待确认删除的那条(按 id 取,不缓存整对象,清单变化时不会用到过期名字) */
  const pendingAgent = agentConfirmId
    ? ((agents ?? []).find((item) => item.id === agentConfirmId) ?? null)
    : null

  /** 待确认删除的定义（同一条清单，按 id 现取） */
  const pendingDefinition = definitionConfirmId
    ? ((agents ?? []).find((item) => item.id === definitionConfirmId) ?? null)
    : null

  /** 「订单 #12345」——有记录号才带,不带空 # 号 */
  const originLabel = originPageName
    ? originEntityId
      ? `${originPageName} #${originEntityId}`
      : originPageName
    : null

  /**
   * 把来源页写进输入框(不自动发送)。
   * 提示词与 Web / 插件同一份模板(@ihui/shared/chat 的 buildPageAssistPrompt),
   * 三端说同一套"我知道你在哪一页"的话术。
   */
  const useOrigin = () => {
    if (!originPageName) return
    setDraft(
      buildPageAssistPrompt({
        pageName: originPageName,
        pathname: originPathname ?? undefined,
        entityId: originEntityId,
      }),
    )
  }

  return {
    draft,
    setDraft,
    inputFocused,
    setInputFocused,
    moreOpen,
    setMoreOpen,
    historyOpen,
    setHistoryOpen,
    agentsOpen,
    setAgentsOpen,
    memoryOpen,
    setMemoryOpen,
    personaOpen,
    setPersonaOpen,
    reportsOpen,
    setReportsOpen,
    operationLogOpen,
    setOperationLogOpen,
    createOpen,
    setCreateOpen,
    agentConfirmId,
    setAgentConfirmId,
    definitionConfirmId,
    setDefinitionConfirmId,
    editingDefinitionId,
    setEditingDefinitionId,
    canSend,
    canEditDefinition,
    pendingAgent,
    pendingDefinition,
    originLabel,
    submit,
    interruptAndSend,
    useOrigin,
    toggleHistory,
    toggleAgents,
    toggleMemory,
    togglePersona,
    openReports,
    toggleOperationLog,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

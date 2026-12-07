// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { History, LoaderCircle, Pencil, Plus, Send, Sparkles, Trash2, X } from 'lucide-react-native'
import { buildPageAssistPrompt } from '@ihui/shared/chat/page-assist'
import { judgeAgentHealth } from '@ihui/shared/subagents'
import { BackChevron } from '../../components/BackChevron'
import { getTokens } from '../../theme/tokens'
import { createMasterStyles } from './master-styles'
import { GlassPage } from '../../components/GlassPage'

import { MasterAgentEditorSheet } from './MasterAgentEditorSheet'
import type { MasterAgentDraft, MasterAgentDraftSnapshot } from './use-master-agents'

/** 总管对话里的一条气泡。网络与持久化在宿主,屏内只管画。 */
export interface MasterChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  /** 失败回执不是正文:渲染成弱化斜体,不冒充总管说的话 */
  error?: boolean
}

/** 会话抽屉里的一行。字段与后端 /chat/sessions 的投影一一对应,不二次改名。 */
export interface MasterSessionSummary {
  sessionId: string
  title: string
  lastMessage: string
  updatedAt?: string
}

/**
 * 智能体抽屉里的一行(2026-12-06)。字段与后端 /api/agent-registry/unified
 * 的投影对齐,宿主只负责取数和删除,屏内不做二次改名。
 *
 * 2026-12-07:补 `stats`(注册表项才有)。移动端此前只能看来源与状态,
 * 「这个智能体到底靠谱吗」要回 web 才看得到;体检角标靠这份数据判,
 * 与 web 面板同一套判据(`@ihui/shared/subagents` 的 judgeAgentHealth)。
 */
export interface MasterAgentStats {
  /** 近 7 天派单次数 */
  runs7d: number
  /** 累计派单次数(0 = 从没跑过,不评价) */
  runsTotal: number
  /** 近 7 天成功率 0..1;runs7d=0 时无意义 */
  successRate: number
  /** 最近一次派单时刻(ISO);空 = 从未派过 */
  lastRunAt: string | null
}

export interface MasterAgentSummary {
  id: string
  /** registry / workspace / subagent-role —— 与 Web 面板同一套来源标签 */
  source: string
  sourceLabel: string
  name: string
  description: string
  status: string
  /** 是否已接总管调度;null 表示这条来源不适用 */
  dispatchable?: boolean | null
  definitionName?: string | null
  /** 已接调度时对应定义的 id —— 编辑提示词靠它，不能拿 agentId 猜 */
  definitionId?: string | null
  /** 该来源允许的动作,含 'delete' 才显示删除按钮 */
  actions: string[]
  /** 运行战绩(注册表项才有;工作台/角色条目后端不给) */
  stats?: MasterAgentStats
}

/**
 * 「AI 总管」跨端共享屏(2026-12-04 立)。
 *
 * 为什么下沉到这里:web 端已有完整总管(`components/master/*` + ai-service
 * `master_chat.py`),RN 与小程序此前完全没有入口 —— 三端一致是项目硬约束,
 * 而各写一份必然漂移。本屏只做渲染,数据/鉴权/会话 ID 由各宿主注入:
 * 两条端只是同一个屏的两个接线口,状态层见同目录 use-master-chat.ts。
 *
 * 刻意不做流式:RN/小程序的 SSE 能力参差,先用一次性回复把"能问、能答、
 * 能翻历史、能删会话"这条主链跑通;流式是增强不是前提。
 */
export interface SharedMasterScreenProps {
  colorScheme?: 'light' | 'dark'
  /** 总管显示名;缺省「总管」(web 端默认同一个词,用户改过名则由宿主取回) */
  masterName?: string
  messages: MasterChatMessage[]
  sending: boolean
  errorText?: string
  onSend: (text: string) => void
  onNewSession: () => void
  onBack?: () => void
  /** 空态引导:宿主可按本端取词覆盖,缺省为与 web 同源的三句中文 */
  welcomeLines?: string[]
  placeholder?: string
  sendLabel?: string
  newSessionLabel?: string
  /** 列表底部留白(宿主底部 Tab 会遮住最后一条时由宿主补) */
  listBottomInset?: number
  // ── 会话历史(2026-12-04)──
  sessions?: MasterSessionSummary[]
  sessionsLoading?: boolean
  currentSessionId?: string | null
  onOpenSession?: (sessionId: string) => void
  onDeleteSession?: (sessionId: string) => void
  onRefreshSessions?: () => void
  /** 挂载即回放上次会话时为 true:此时给"正在读回上次对话",不冒充空态 */
  restoring?: boolean
  historyLabel?: string
  emptySessionsLabel?: string
  // ── 来源页感知(2026-12-05)──
  // 移动端没有 Web 那种常驻侧栏,用户的真实路径是"从某一页跳进来问";
  // 宿主从导航栈把上一页解析后传进来,这里只负责显示与回填提示词。
  /** 来源页中文名(如「订单」),由宿主解析;为空则不显示感知条 */
  originPageName?: string | null
  /** 来源页记录号(如订单号);有它时显示「订单 #12345」 */
  originEntityId?: string | null
  /** 来源页路由(写进提示词给 AI 定位,如 /orders/12345) */
  originPathname?: string | null
  // ── 智能体管理(2026-12-06)──
  // Web 总管面板能看/删全部智能体,移动端此前只有聊天;这里补上同一职责:
  // 抽屉列全部智能体,工作台条目可删(二次确认),角色/定义只看不动。
  agents?: MasterAgentSummary[]
  agentsLoading?: boolean
  /** 正在删的那条 id,用于禁用按钮与显示转圈 */
  agentDeleteBusyId?: string | null
  /** 删除失败的回执,显示在抽屉里,不弹原生提示 */
  agentDeleteError?: string
  onRefreshAgents?: () => void
  onDeleteAgent?: (agentId: string) => void
  /**
   * 编辑「提示词与模型」（2026-12-06）：宿主注入取数与保存（use-master-agents 的
   * loadDraft/saveDraft）。不注入就不显示编辑入口 —— 小程序没接也不算功能缺失。
   */
  agentDraftLoader?: (definitionId: string) => Promise<MasterAgentDraftSnapshot | null>
  agentDraftSaver?: (
    definitionId: string,
    version: number,
    draft: MasterAgentDraft,
  ) => Promise<boolean>
  /** 打开工作台详情（RN 有 AgentDetail 路由；小程序不注入则不出这个按钮） */
  onOpenAgent?: (agentId: string) => void
  /**
   * 删智能体定义（注册表条目，2026-12-06）：走预检 → 审批单 → 批准三步，
   * 删后进回收站 30 天内可恢复。不注入就不给删定义的垃圾桶（小程序也接得上）。
   */
  onDeleteDefinition?: (definitionId: string) => void
  /** 正在删的定义 id，用于按钮转圈 */
  definitionDeleteBusyId?: string | null
  /** 定义删除失败的回执（与工作台删除共用抽屉里的错误条） */
  definitionDeleteError?: string
  agentsLabel?: string
}

/** 删除动作的统一红(与 Web 面板同色);tokens 没有 danger 档,不在这里新造语义 */
const AGENT_DELETE_COLOR = '#d9534f'

const DEFAULT_WELCOME = [
  '你专心做你的,有进展或需要你拿主意的事,我会回来找你。',
  '可以这样开口:看看我现在有哪些智能体。',
  '也可以说:建一个专写小红书文案的智能体。',
]

/**
 * 会话时间:当天只给时:分,跨天给月/日。Intl 在小程序 iOS 上可能被裁,
 * 取不到就返回空串 —— 少一个时间戳不该让整行渲染失败。
 */
function formatSessionTime(iso?: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  try {
    const now = new Date()
    const sameDay =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate()
    return new Intl.DateTimeFormat(
      'zh-CN',
      sameDay
        ? { hour: '2-digit', minute: '2-digit', hour12: false }
        : { month: '2-digit', day: '2-digit' },
    ).format(date)
  } catch {
    return ''
  }
}

export function MasterScreen({
  colorScheme,
  masterName = '总管',
  messages,
  sending,
  errorText,
  onSend,
  onNewSession,
  onBack,
  welcomeLines = DEFAULT_WELCOME,
  placeholder = '跟总管说点什么…',
  sendLabel = '发送',
  newSessionLabel = '新对话',
  listBottomInset = 0,
  sessions,
  sessionsLoading = false,
  currentSessionId = null,
  onOpenSession,
  onDeleteSession,
  onRefreshSessions,
  restoring = false,
  historyLabel = '历史',
  emptySessionsLabel = '还没有可翻的对话。聊过一轮之后,这里会按时间排好。',
  originPageName = null,
  originEntityId = null,
  originPathname = null,
  agents,
  agentsLoading = false,
  agentDeleteBusyId = null,
  agentDeleteError = '',
  onRefreshAgents,
  onDeleteAgent,
  agentDraftLoader,
  agentDraftSaver,
  onOpenAgent,
  onDeleteDefinition,
  definitionDeleteBusyId = null,
  definitionDeleteError = '',
  agentsLabel = '智能体',
}: SharedMasterScreenProps) {
  const mode = colorScheme ?? 'light'
  const tk = useMemo(() => getTokens(mode), [mode])
  const styles = useMemo(() => createMasterStyles(tk), [tk])
  const [draft, setDraft] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [agentsOpen, setAgentsOpen] = useState(false)
  const [agentConfirmId, setAgentConfirmId] = useState<string | null>(null)
  const [definitionConfirmId, setDefinitionConfirmId] = useState<string | null>(null)
  const [editingDefinitionId, setEditingDefinitionId] = useState('')
  const [inputFocused, setInputFocused] = useState(false)
  const canSend = draft.trim().length > 0 && !sending
  const canEditDefinition = !!agentDraftLoader && !!agentDraftSaver

  const submit = () => {
    const text = draft.trim()
    if (!text || sending) return
    setDraft('')
    onSend(text)
  }

  const toggleHistory = () => {
    const next = !historyOpen
    setHistoryOpen(next)
    setAgentsOpen(false)
    // 每次打开都重取:会话可能在另一台设备上刚新建过
    if (next) onRefreshSessions?.()
  }

  const toggleAgents = () => {
    const next = !agentsOpen
    setAgentsOpen(next)
    setHistoryOpen(false)
    setAgentConfirmId(null)
    // 每次打开都重取:智能体可能刚在 Web 端新建或删掉
    if (next) onRefreshAgents?.()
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

  const renderItem = ({ item }: { item: MasterChatMessage }) => {
    const isUser = item.role === 'user'
    return (
      <View style={isUser ? styles.bubbleRowUser : styles.bubbleRowAssistant}>
        <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAssistant]}>
          <Text
            style={
              isUser
                ? styles.bubbleUserText
                : [styles.bubbleAssistantText, item.error ? styles.bubbleErrorText : null]
            }
          >
            {item.content}
          </Text>
        </View>
      </View>
    )
  }

  const renderSession = ({ item }: { item: MasterSessionSummary }) => {
    const active = item.sessionId === currentSessionId
    const stamp = formatSessionTime(item.updatedAt)
    return (
      <TouchableOpacity
        style={[styles.sessionRow, active ? styles.sessionRowActive : null]}
        onPress={() => {
          onOpenSession?.(item.sessionId)
          setHistoryOpen(false)
        }}
        accessibilityRole="button"
        accessibilityLabel={`打开对话:${item.title}`}
      >
        <View style={styles.sessionBody}>
          <Text style={styles.sessionTitle} numberOfLines={1}>
            {item.title}
          </Text>
          {item.lastMessage ? (
            <Text style={styles.sessionPreview} numberOfLines={1}>
              {item.lastMessage}
            </Text>
          ) : null}
          {stamp ? <Text style={styles.sessionTime}>{stamp}</Text> : null}
        </View>
        {onDeleteSession ? (
          <TouchableOpacity
            style={styles.sessionDelete}
            onPress={() => onDeleteSession(item.sessionId)}
            accessibilityRole="button"
            accessibilityLabel={`删除对话:${item.title}`}
          >
            <Trash2 size={14} color={tk.text.secondary} />
          </TouchableOpacity>
        ) : null}
      </TouchableOpacity>
    )
  }

  const renderAgent = ({ item }: { item: MasterAgentSummary }) => {
    // 两条删除链不一样，必须按来源分开：
    // - 工作台条目：删市场智能体（后端连带停用它的调度定义）；
    // - 注册表条目：删定义本身，走预检 → 审批单 → 批准，进回收站 30 天可恢复；
    // - 子智能体角色：只活在服务进程的 Map 里，没有回收站，移动端不提供删除。
    // 上轮曾按 actions 一刀切，角色条目也会出垃圾桶、点了打到 /api/agents/<角色id>，这里修正。
    const canDeleteWorkspace =
      item.actions.includes('delete') && item.source === 'workspace' && !!onDeleteAgent
    const canDeleteDefinition =
      item.actions.includes('delete') && item.source === 'registry' && !!onDeleteDefinition
    const canDelete = canDeleteWorkspace || canDeleteDefinition
    const canEdit = canEditDefinition && !!item.definitionId
    const busy = canDeleteWorkspace
      ? item.id === agentDeleteBusyId
      : item.id === definitionDeleteBusyId
    // 体检角标：与 web 面板同一份判据，只在有战绩的条目上出现
    const health = item.stats
      ? judgeAgentHealth({
          runsTotal: item.stats.runsTotal,
          runs7d: item.stats.runs7d,
          successRate: item.stats.successRate,
          lastRunAt: item.stats.lastRunAt,
        })
      : null
    return (
      <View style={styles.agentRow}>
        <View style={styles.sessionBody}>
          <Text style={styles.sessionTitle} numberOfLines={1}>
            {item.name}
          </Text>
          <View style={styles.agentMetaRow}>
            <Text style={styles.agentMeta}>{item.sourceLabel}</Text>
            {item.dispatchable ? (
              <View style={styles.agentBadge}>
                <Text style={styles.agentBadgeText}>已接调度</Text>
              </View>
            ) : null}
            {health ? (
              <View
                style={[
                  styles.agentBadge,
                  health.level === 'watch' ? styles.agentHealthWatch : null,
                ]}
              >
                <Text
                  style={[
                    styles.agentBadgeText,
                    health.level === 'watch' ? styles.agentHealthWatchText : null,
                  ]}
                >
                  {health.label}
                </Text>
              </View>
            ) : null}
            {item.status !== 'active' ? (
              <Text style={styles.agentMeta}>
                {item.status === 'disabled' ? '已停用' : item.status}
              </Text>
            ) : null}
          </View>
          {item.description ? (
            <Text style={styles.sessionPreview} numberOfLines={2}>
              {item.description}
            </Text>
          ) : null}
          {onOpenAgent || canEdit ? (
            <View style={styles.agentActionRow}>
              {onOpenAgent ? (
                <TouchableOpacity
                  style={styles.agentActionButton}
                  onPress={() => onOpenAgent(item.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`看详情:${item.name}`}
                >
                  <Text style={styles.agentActionText}>看详情</Text>
                </TouchableOpacity>
              ) : null}
              {canEdit ? (
                <TouchableOpacity
                  style={styles.agentActionButton}
                  onPress={() => setEditingDefinitionId(item.definitionId ?? '')}
                  accessibilityRole="button"
                  accessibilityLabel={`改提示词:${item.name}`}
                >
                  <Pencil size={12} color={tk.text.secondary} />
                  <Text style={styles.agentActionText}>改提示词</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
        </View>
        {canDelete ? (
          <TouchableOpacity
            style={styles.sessionDelete}
            onPress={() => {
              if (canDeleteWorkspace) setAgentConfirmId(item.id)
              else setDefinitionConfirmId(item.id)
            }}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={`删除智能体:${item.name}`}
          >
            {busy ? (
              <LoaderCircle size={14} color={tk.text.secondary} />
            ) : (
              <Trash2 size={14} color={AGENT_DELETE_COLOR} />
            )}
          </TouchableOpacity>
        ) : null}
      </View>
    )
  }

  const empty = (
    <View style={styles.welcome}>
      {restoring ? (
        <Text style={styles.welcomeLine}>正在读回上次的对话…</Text>
      ) : (
        welcomeLines.map((line) => (
          <Text key={line} style={styles.welcomeLine}>
            {line}
          </Text>
        ))
      )}
      {originLabel ? (
        <Text style={styles.welcomeHint}>
          我看见你在「{originLabel}」页,点下方「接着这页聊」我就能直接看这一页。
        </Text>
      ) : null}
    </View>
  )

  return (
    <GlassPage
      header={
        <GlassPage.Header>
          {onBack ? <BackChevron colorScheme={mode} onPress={onBack} /> : null}
          <Text numberOfLines={1}>{masterName}</Text>
          {onRefreshAgents ? (
            <TouchableOpacity
              style={styles.headerAction}
              onPress={toggleAgents}
              accessibilityRole="button"
              accessibilityLabel={agentsLabel}
            >
              <Sparkles size={14} color={tk.text.secondary} />
              <Text style={styles.headerActionText}>{agentsLabel}</Text>
            </TouchableOpacity>
          ) : null}
          {onRefreshSessions ? (
            <TouchableOpacity
              style={styles.headerAction}
              onPress={toggleHistory}
              accessibilityRole="button"
              accessibilityLabel={historyLabel}
            >
              <History size={14} color={tk.text.secondary} />
              <Text style={styles.headerActionText}>{historyLabel}</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            style={styles.headerAction}
            onPress={onNewSession}
            accessibilityRole="button"
            accessibilityLabel={newSessionLabel}
          >
            <Plus size={14} color={tk.text.secondary} />
            <Text style={styles.headerActionText}>{newSessionLabel}</Text>
          </TouchableOpacity>
        </GlassPage.Header>
      }
    >
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {messages.length === 0 ? (
          empty
        ) : (
          <FlatList
            style={styles.list}
            contentContainerStyle={[styles.listContent, { paddingBottom: listBottomInset + 12 }]}
            data={messages}
            keyExtractor={(m) => m.id}
            renderItem={renderItem}
            keyboardShouldPersistTaps="handled"
          />
        )}

        {errorText ? (
          <View style={styles.errorBar}>
            <Text style={styles.errorBarText}>{errorText}</Text>
          </View>
        ) : null}

        {originLabel ? (
          <TouchableOpacity
            style={styles.originBar}
            onPress={useOrigin}
            accessibilityRole="button"
            accessibilityLabel={`接着${originLabel}聊`}
          >
            <Text style={styles.originBarText} numberOfLines={1}>
              接着「{originLabel}」聊
            </Text>
          </TouchableOpacity>
        ) : null}

        <View style={styles.composer}>
          <TextInput
            style={[styles.input, inputFocused ? styles.inputFocused : null]}
            value={draft}
            onChangeText={setDraft}
            onFocus={() => setInputFocused(true)}
            onBlur={() => setInputFocused(false)}
            placeholder={placeholder}
            placeholderTextColor={tk.text.secondary}
            multiline
            editable={!sending}
            accessibilityLabel={placeholder}
          />
          <TouchableOpacity
            style={[styles.sendButton, canSend ? null : styles.sendButtonDisabled]}
            onPress={submit}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel={sendLabel}
          >
            <Send size={16} color={tk.brand.ctaForeground} />
          </TouchableOpacity>
        </View>

        {historyOpen ? (
          <>
            <TouchableOpacity
              style={styles.sheetBackdrop}
              onPress={() => setHistoryOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="关闭历史对话"
            />
            <View style={styles.sheet}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>历史对话</Text>
                <TouchableOpacity
                  style={styles.headerAction}
                  onPress={() => setHistoryOpen(false)}
                  accessibilityRole="button"
                  accessibilityLabel="关闭"
                >
                  <X size={16} color={tk.text.secondary} />
                </TouchableOpacity>
              </View>
              {sessionsLoading && (sessions?.length ?? 0) === 0 ? (
                <Text style={styles.sheetHint}>正在取会话…</Text>
              ) : null}
              {!sessionsLoading && (sessions?.length ?? 0) === 0 ? (
                <View style={styles.sheetEmpty}>
                  <Text style={styles.sheetEmptyText}>{emptySessionsLabel}</Text>
                </View>
              ) : (
                <FlatList
                  style={styles.sheetList}
                  contentContainerStyle={styles.sheetListContent}
                  data={sessions ?? []}
                  keyExtractor={(s) => s.sessionId}
                  renderItem={renderSession}
                  keyboardShouldPersistTaps="handled"
                />
              )}
            </View>
          </>
        ) : null}
        {agentsOpen ? (
          <>
            <TouchableOpacity
              style={styles.sheetBackdrop}
              onPress={() => {
                setAgentsOpen(false)
                setAgentConfirmId(null)
              }}
              accessibilityRole="button"
              accessibilityLabel="关闭智能体"
            />
            <View style={styles.sheet}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>我的智能体</Text>
                <TouchableOpacity
                  style={styles.headerAction}
                  onPress={() => {
                    setAgentsOpen(false)
                    setAgentConfirmId(null)
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="关闭"
                >
                  <X size={16} color={tk.text.secondary} />
                </TouchableOpacity>
              </View>
              {agentDeleteError || definitionDeleteError ? (
                <Text style={styles.sheetError}>{agentDeleteError || definitionDeleteError}</Text>
              ) : null}
              {agentsLoading && (agents?.length ?? 0) === 0 ? (
                <Text style={styles.sheetHint}>正在取智能体…</Text>
              ) : null}
              {!agentsLoading && (agents?.length ?? 0) === 0 ? (
                <View style={styles.sheetEmpty}>
                  <Text style={styles.sheetEmptyText}>
                    还没有智能体。跟总管说一句就能建一个,建好会出现在这里。
                  </Text>
                </View>
              ) : (
                <FlatList
                  style={styles.sheetList}
                  contentContainerStyle={styles.sheetListContent}
                  data={agents ?? []}
                  keyExtractor={(item) => item.id}
                  renderItem={renderAgent}
                  keyboardShouldPersistTaps="handled"
                />
              )}
            </View>
          </>
        ) : null}

        {/*
        删除二次确认 —— 自绘弹层,不依赖平台 Alert:
        Taro 侧没有 Alert,用同一份屏才能两端行为一致(项目禁原生 confirm)。
      */}
        {pendingAgent ? (
          <View style={styles.confirmMask}>
            <View style={styles.confirmCard}>
              <Text style={styles.confirmTitle}>删除这个智能体?</Text>
              <Text style={styles.confirmName}>{pendingAgent.name}</Text>
              <Text style={styles.confirmText}>
                删除后不可恢复;它名下的调度定义会一并停用,总管不会再派活给它。
              </Text>
              <View style={styles.confirmRow}>
                <TouchableOpacity
                  style={styles.confirmButton}
                  onPress={() => setAgentConfirmId(null)}
                  accessibilityRole="button"
                  accessibilityLabel="取消删除"
                >
                  <Text style={styles.confirmButtonText}>取消</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.confirmButton, styles.confirmButtonDanger]}
                  onPress={() => {
                    const id = agentConfirmId
                    setAgentConfirmId(null)
                    if (id) onDeleteAgent?.(id)
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="确认删除"
                >
                  <Text style={styles.confirmButtonDangerText}>删除</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : null}
        {/*
        定义删除二次确认（2026-12-06）：与工作台删除分开写文案 ——
        删的是定义记录本身，进回收站 30 天可恢复，市场里的智能体不受影响。
      */}
        {pendingDefinition ? (
          <View style={styles.confirmMask}>
            <View style={styles.confirmCard}>
              <Text style={styles.confirmTitle}>删除这个智能体定义?</Text>
              <Text style={styles.confirmName}>{pendingDefinition.name}</Text>
              <Text style={styles.confirmText}>
                删后它会从总管派活清单里消失,30 天内可在回收站恢复;市场里的智能体本体不受影响。
              </Text>
              <View style={styles.confirmRow}>
                <TouchableOpacity
                  style={styles.confirmButton}
                  onPress={() => setDefinitionConfirmId(null)}
                  accessibilityRole="button"
                  accessibilityLabel="取消删除定义"
                >
                  <Text style={styles.confirmButtonText}>取消</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.confirmButton, styles.confirmButtonDanger]}
                  onPress={() => {
                    const id = definitionConfirmId
                    setDefinitionConfirmId(null)
                    if (id) onDeleteDefinition?.(id)
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="确认删除定义"
                >
                  <Text style={styles.confirmButtonDangerText}>删除</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : null}
        {agentDraftLoader && agentDraftSaver ? (
          <MasterAgentEditorSheet
            visible={!!editingDefinitionId}
            definitionId={editingDefinitionId}
            colorScheme={mode}
            onClose={() => setEditingDefinitionId('')}
            onSaved={() => {
              onRefreshAgents?.()
            }}
            loadDraft={agentDraftLoader}
            saveDraft={agentDraftSaver}
          />
        ) : null}
      </KeyboardAvoidingView>
    </GlassPage>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

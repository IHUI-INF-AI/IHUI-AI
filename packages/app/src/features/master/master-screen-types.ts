// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」跨端共享屏的类型（2026-12-10 O76 第三十二刀），从 MasterScreen 原样抽出。
 *
 * 三条摘要类型同时也是数据层（use-master-chat / use-master-agents）的共用契约，
 * 因此这里只做搬迁，不做改名 —— 任何改名都要同步三处。
 */
import type { ReactNode } from 'react'
import type {
  MasterModelTier,
  MasterPulseCounts,
  MasterStarterPromptItem,
  MasterStarterRole,
  MasterTierModelMap,
  RunFollowupKind,
} from '@ihui/shared'
import type {
  MasterReportBatchExecuteResult,
  MasterReportBatchFollowupResult,
  MasterReportExecuting,
  MasterReportExecutionBudget,
  MasterReportItem,
  MasterReportSuggesting,
} from '@ihui/shared/master'
import type { MasterMemoryDistilled, MasterRequest, MasterToolCallView } from './master-chat-types'
import type { MasterAcceptance } from '@ihui/shared/master/chat'
import type { MasterUndoChange } from '@ihui/shared/master/chat'
import type { MasterPulseMeta, MasterPulseRunItem } from './use-master-pulse'

/** 总管三态 + 本轮状态元信息（加载/刷新/部分失败），由宿主 useMasterPulse 提供 */
export type MasterScreenPulse = MasterPulseCounts &
  Partial<MasterPulseMeta> & {
    refresh?: () => void
    /** 与计数同源的运行行；活动明细展开用，可选以兼容只传计数的旧宿主 */
    items?: MasterPulseRunItem[]
  }
import type {
  MasterAgentCreateInput,
  MasterAgentDraft,
  MasterAgentDraftExtras,
  MasterAgentDraftSnapshot,
  MasterAgentRollbackResult,
  MasterAgentVersionsResult,
} from './use-master-agents'

export interface MasterChatMessage {
  id: string
  /** system 仅用于附件读取失败等系统提示,居中弱化展示 */
  role: 'user' | 'assistant' | 'system'
  content: string
  /** 失败回执不是正文:渲染成弱化斜体,不冒充总管说的话 */
  error?: boolean
  /** 助手气泡的工具回执（与 Web ChatMessage['toolCalls'] 同形） */
  toolCalls?: MasterToolCallView[]
  /** 这条助手消息带结构化对账（异步派发写回才有，2026-12-30：对账卡）。 */
  acceptance?: MasterAcceptance
  /** 毫秒时间戳；历史消息来自 created_at */
  createdAt?: number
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
 */
/** 注册表项的近 7 天/累计战绩（/unified 原样带来的只读数字，端内不重算）。 */
interface MasterAgentStats {
  runs7d: number
  runsTotal: number
  successRate: number
  lastRunStatus: string | null
}

export interface MasterAgentSummary {
  id: string
  /** registry / workspace / subagent-role —— 与 Web 面板同一套来源标签 */
  source: string
  sourceLabel: string
  name: string
  description: string
  status: string
  /** 角色键（组织视图按它分组）；空串按自定义处理 */
  role?: string
  /** 注册表项才有：近 7 天/累计战绩与最近结局 */
  stats?: MasterAgentStats | null
  /** 是否已接总管调度;null 表示这条来源不适用 */
  dispatchable?: boolean | null
  definitionName?: string | null
  /** 已接调度时对应定义的 id —— 编辑提示词靠它，不能拿 agentId 猜 */
  definitionId?: string | null
  /** 该来源允许的动作,含 'delete' 才显示删除按钮 */
  actions: string[]
}

/**
 * 总管记忆的一组（2026-12-11）：按 scope 聚合后的投影，屏只负责画。
 * 分组与中文标签由数据层折好，共享层不再重复一遍 scope→中文 的映射。
 */
export type MasterMemoryLayer = 'semantic' | 'episodic' | 'procedural' | 'user'

export interface MasterMemoryGroup {
  /** 渲染与状态键，带来源前缀（engine:）。 */
  key: string
  scope: string
  /** 引擎四层键（新增/改写/忘记都按这个 layer 落到对应表）。 */
  layer: MasterMemoryLayer
  label: string
  hint?: string
  total?: number
  items: Array<{ id: string; text: string; noise?: boolean }>
}

/**
 * 总管沟通偏好（2026-12-11）：只改表达方式，不碰固定人格、工具面与审批纪律。
 * 落 `user_preferences(group='master_profile')`，与 Web 驾驶舱同一份数据。
 */
export interface MasterPersonaValue {
  style: 'brief' | 'detailed' | null
  proactivity: 'proactive' | 'passive' | null
  preferredName: string | null
  /** 模型档位（与 Web 的 MasterTierPicker 读写同一份 modelTier，2026-12-18 补齐）。 */
  modelTier: MasterModelTier | null
  /** 各档位单独指定的模型（2026-12-28）。 */
  modelTierModels?: MasterTierModelMap
}

/**
 * 输入区渲染槽交给宿主的完整状态（2026-12-17）。
 *
 * 草稿与聚焦态住共享屏 useMasterScreenUi，宿主不能另持一份（否则预填、开口示例、
 * 发送清空会分裂）；宿主只需用这份状态渲染本端统一的 AI 输入卡，提交仍回共享 submit。
 */
export interface MasterComposerSlotState {
  draft: string
  setDraft: (text: string) => void
  placeholder: string
  sendLabel: string
  canSend: boolean
  sending: boolean
  onSubmit: (text?: string) => void
  /** 流式态停止当前回复（宿主注入；不注入则显示加载中） */
  onStop?: () => void
  /** 流式态发送草稿：不打断当前回复，等本轮结束后按队列发出 */
  queueFollowUp?: () => void
  /** 输入卡「+」面板可用的会话动作（宿主未提供时对应项不渲染） */
  onNewSession?: () => void
  onToggleHistory?: () => void
  onVoiceToggle?: () => void
  voiceBusy: boolean
  voiceRecording: boolean
  voiceLabel: string
  onVoiceHandsFreeToggle?: () => void
  voiceHandsFree: boolean
  voiceHandsFreeLabel: string
  /** 语音连续对话态的中性提示（如「在听，说完自动发送」），供统一输入卡在录音态就地显示 */
  voiceStatusText?: string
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
  /**
   * 总管接口请求函数（与其它总管 hook 共用同一实现）。
   * 注入后「更多」菜单出现「操作记录」并读 GET /api/master/audit；不注入不显示。
   */
  request?: MasterRequest
  operationLogLabel?: string
  /** 总管显示名;缺省「总管」(web 端默认同一个词,用户改过名则由宿主取回) */
  masterName?: string
  messages: MasterChatMessage[]
  /** 消息富内容里的图片地址归一(由宿主按端内素材底座注入;缺省原样展示) */
  resolveImageUrl?: (url: string) => string
  sending: boolean
  errorText?: string
  onSend: (text: string) => void
  /** 停止当前流式回复（RN 流式通道支持中止；不传则退化为仅禁用） */
  onStop?: () => void
  /** 流式态发送草稿：排队等当前回复结束后发送，不打断也不停止 */
  onQueueFollowUp?: (text: string) => void
  onNewSession: () => void
  onBack?: () => void
  /** 2026-12-16：从「我的任务」失败卡跳来时预填的恢复指令（不自动发送，由人确认）。 */
  prefillDraft?: string | null
  /** 预填口令：每次带新值才覆盖输入框，避免旧参数在重进屏时反复回填。 */
  prefillToken?: number | null
  /** 空态引导:宿主可按本端取词覆盖,缺省为与 web 同源的三句中文 */
  welcomeLines?: string[]
  /**
   * 空态「开口示例」（2026-12-17 对齐 Web 空态）：点一下把这句话填进输入框、不自动发送；
   * 不传或空数组就不显示（子智能体单聊不传，避免误导成可以派活）。
   */
  starterPrompts?: readonly MasterStarterPromptItem[]
  /** 当前选中的开口示例角色（2027-01-01 Y1-Q3-03）；与 starterPrompts 成对由宿主计算。 */
  starterRole?: MasterStarterRole
  onChangeStarterRole?: (role: MasterStarterRole) => void
  placeholder?: string
  sendLabel?: string
  /**
   * 输入区渲染槽（2026-12-17）：宿主可传入 RN 统一 AI 输入卡（InputDock + InputArea），
   * 避免总管页与智能体单聊自绘输入行；不传则沿用共享层默认输入栏（旧宿主/小程序）。
   */
  renderComposer?: (state: MasterComposerSlotState) => ReactNode
  newSessionLabel?: string
  /** 列表底部留白(宿主底部 Tab 会遮住最后一条时由宿主补) */
  listBottomInset?: number
  // ── 会话历史(2026-12-04)──
  sessions?: MasterSessionSummary[]
  sessionsLoading?: boolean
  currentSessionId?: string | null
  onOpenSession?: (sessionId: string) => void
  onDeleteSession?: (sessionId: string) => void
  /** 改会话标题：宿主直接注入 useMasterChat 的 renameSession（失败回执由行内显示）。 */
  onRenameSession?: (sessionId: string, title: string) => Promise<{ ok: boolean; message?: string }>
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
    extras?: MasterAgentDraftExtras,
  ) => Promise<boolean>
  /** 版本历史读取（2026-12-17 对齐 Web 编辑器）：打开「版本」页时按需取。 */
  agentVersionsLoader?: (definitionId: string) => Promise<MasterAgentVersionsResult>
  /** 回滚到历史版本（生成新版本，旧版本保留）；不注入则版本页只读。 */
  agentVersionRoller?: (
    definitionId: string,
    version: number,
    targetVersion: number,
  ) => Promise<MasterAgentRollbackResult>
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
  /** 批量启停登记态智能体（仅停用/启用；删除仍逐个确认）。 */
  onToggleDefinitions?: (
    definitionIds: string[],
    action: 'enable' | 'disable',
  ) => Promise<boolean> | void
  /** 批量启停进行中（按钮禁用，不重复发起）。 */
  definitionToggling?: boolean
  /** 批量启停失败的回执。 */
  definitionToggleError?: string
  /**
   * 新建智能体（2026-12-09）：宿主注入 use-master-agents 的 createDefinition。
   * 不注入就不出「新建」入口 —— 窄屏宿主可以只保留看与删。
   */
  onCreateAgent?: (input: MasterAgentCreateInput) => Promise<{ ok: boolean; error?: string }>
  /** 正在新建（新建抽屉的按钮转圈/禁用）。 */
  agentCreating?: boolean
  /** 新建失败的回执，显示在新建抽屉里。 */
  agentCreateError?: string
  createAgentLabel?: string
  agentsLabel?: string
  /**
   * 打开「我的任务」（2026-12-09）：总管派出去的 run 列表。
   * 不注入就不出这个按钮 —— 小程序若还没接任务屏，这里不会多一个点不动的入口。
   */
  onOpenTasks?: () => void
  tasksLabel?: string
  /** 打开「定时任务」（2026-12-16）：与 Web 定时任务弹窗同一套后端，手机上也能查/建/改/撤/试跑。 */
  onOpenSchedule?: () => void
  scheduleLabel?: string
  /** 打开和某只智能体的单独对话（2026-12-16）：Web 驾驶舱有单聊抽屉，手机补上同一入口。 */
  onOpenAgentChat?: (definitionId: string, name: string) => void
  /**
   * 子智能体单聊的「交给总管派活」入口（2026-12-17 对齐 Web 单聊右上角）：
   * 传了就在输入框上方常驻一条可点提示，宿主负责跳回总管并预填「@名字 」；不传不显示。
   */
  onDelegateToMaster?: () => void
  /** 「交给总管派活」提示条文案；缺省「交给总管派活」 */
  delegateLabel?: string
  /**
   * 打开「待你确认」（2026-12-09）：总管要删智能体前会生成审批单，
   * 手机上也要能批。不注入就不出这个按钮。
   */
  onOpenApprovals?: () => void
  /** 活动明细失败行的三选一（原样重试 / 换人重跑 / 改要求）；不注入则失败行只读。 */
  onFollowupRun?: (run: MasterPulseRunItem, kind: RunFollowupKind, revisedGoal?: string) => void
  /** 失败任务直接重试/换人重跑：走 `/api/master/runs/:id/retry` 控制面。 */
  onRetryRun?: (runId: string, reassignTo?: string) => Promise<void> | void
  approvalsLabel?: string
  /** 待确认条数；>0 时显示在按钮上，0 或未传不显示数字。 */
  approvalsCount?: number
  /**
   * 打开「全员体检」（2026-12-16）：与 Web 驾驶舱同一份体检接口，
   * 手机上也能一眼看到谁红灯。不注入就不出这个入口。
   */
  onOpenHealth?: () => void
  healthLabel?: string
  /** 体检「需处置（critical）」只数；>0 时在更多菜单显示角标，0 或读不到不画数字。 */
  healthCriticalCount?: number | null
  /**
   * 打开「组织视图」（2026-12-16）：按体系→角色看编制，点开单只可看最近 12 次运行。
   * 不注入就不出这个入口。
   */
  onOpenOrg?: () => void
  orgLabel?: string
  /**
   * 一人公司运营三屏（2026-12-17 立，与 Web 驾驶舱运营抽屉同源判据）：
   * 经营账本 / 扩编 / 变现。不注入就不出对应入口。
   */
  onOpenLedger?: () => void
  ledgerLabel?: string
  onOpenExpand?: () => void
  expandLabel?: string
  onOpenMonetize?: () => void
  monetizeLabel?: string
  /**
   * 协作团队（2026-12-17）：建队、拉智能体、看团队通讯并直接派单。
   * 与 Web 共用同一份 `AgentTeamsScreen` 和 `useAgentTeams` 状态层。
   */
  onOpenTeams?: () => void
  teamsLabel?: string
  opsGroupLabel?: string
  /**
   * 智能体运营四页（2026-12-27 入口唯一性收敛，与 Web 总管「更多」同一组）：
   * 子智能体派单 / 编排监控 / 运行时可视化 / 活动时间线。不注入就不出对应入口。
   */
  onOpenSubagents?: () => void
  subagentsLabel?: string
  onOpenOrchestration?: () => void
  orchestrationLabel?: string
  onOpenAgentRuntime?: () => void
  agentRuntimeLabel?: string
  onOpenAgentTimeline?: () => void
  agentTimelineLabel?: string
  groupAgentOpsLabel?: string
  /**
   * 总管三态（2026-12-09）：与 Web 侧栏胶囊、悬浮窗同一条判据
   * （@ihui/shared 的 judgeMasterPulse）。不传就不显示，窄屏宿主可以只留对话。
   */
  pulse?: MasterScreenPulse
  /** 今日定时条数（空态今日总账用）；取不到传 null，显示「—」 */
  todaySchedule?: number | null
  todayScheduleLoading?: boolean
  /** 刷新今日总账（对齐 Web 右上角刷新钮）：重读三态与今日定时；不传就不显示刷新钮 */
  onRefreshTodayBoard?: () => void
  todayBoardRefreshing?: boolean
  /**
   * 总管晨报（2026-12-17 对齐 Web）：每天第一次进总管说一句昨天的账。
   * 宿主用 useMasterMorningBrief 取数并判断是否该播；不传或 null 就不占位置。
   */
  morningBrief?: { title: string; detail: string } | null
  onDismissMorningBrief?: () => void
  /**
   * 总管留言条（2026-12-17 对齐 Web 的 MasterNudge）：刚有结果 / 审批压着 / 最近失败。
   * 宿主用 useMasterNudge 判优先级；不传或 null 就不占位置。
   */
  nudge?: { tone: 'green' | 'red' | 'gold'; title: string; detail: string } | null
  onDismissNudge?: () => void
  /**
   * 本会话任务坞（2026-12-17 对齐 Web 的 MasterSessionTasks 折叠条）：
   * 有任务时在输入框上方常驻一条「N 个任务 · M 个在跑」，点开去「我的任务」。
   */
  sessionTasks?: { total: number; active: number; latestStatus: string | null } | null
  /**
   * 本次对话的产物速览（2026-12-09）：>0 时在输入框上方出一条「产物 N · 打开」。
   * 产物是总管派活最实在的交付物，移动端此前完全不可见；不注入或 0 就不画，
   * 不占对话空间，也不往已经很挤的页头再加第六个按钮。
   */
  artifactsCount?: number
  artifactsLabel?: string
  // ── 长期记忆透明化(2026-12-16):与本轮沉淀回执对齐 Web,可按 added_ids 撤销 ──
  memoryNotice?: MasterMemoryDistilled | null
  onDismissMemoryNotice?: () => void
  onUndoMemoryNotice?: () => Promise<{ ok: boolean; undone: number; error?: string }>
  // ── 撤回条（2026-12-30）：本会话可撤回的改动，与 Web /chat/undo 同一份台账 ──
  undoChanges?: MasterUndoChange[]
  undoManual?: MasterUndoChange | null
  undoing?: boolean
  onUndoLatest?: (changeId?: string) => Promise<{ ok: boolean; message: string }>
  onOpenUndoManual?: (href: string) => void
  onOpenArtifacts?: () => void
  /**
   * 语音输入（2026-12-09）：点一下开始、再点一下结束并转写，转写结果由宿主决定
   * 是回填还是直接发送。不注入就不出麦克风 —— 没有录音能力的宿主不会多一个死按钮。
   */
  onVoiceToggle?: () => void
  voiceBusy?: boolean
  voiceRecording?: boolean
  voiceLabel?: string
  /** 语音失败原因（没权限/没听清/网络），由宿主按本端文案传；有值就显示在输入框上方。 */
  voiceErrorText?: string
  /**
   * 连续对话（2026-12-09）：开启后说完一句自动转写发送、回答结束自动接着听，
   * 不用每句都点麦克风。录音实现与断句策略归各宿主（RN 靠录音音量自动断句）。
   * 2026-12-17：RN 统一输入卡不再单占一行放「连续对话」按钮，改由输入卡麦克风短按切换；
   * 默认旧输入栏（未注入 renderComposer 的宿主）仍按此回调显示独立按钮。
   */
  onVoiceHandsFreeToggle?: () => void
  voiceHandsFree?: boolean
  /** 连续对话读法（默认「连续对话」）；无障碍文案退出时拼成「退出<label>」。 */
  voiceHandsFreeLabel?: string
  /** 中性状态提示（如「在听，说完自动发送」）；与 voiceErrorText 同位置，错误优先。 */
  voiceStatusText?: string
  /**
   * 朗读回复（2026-12-09）：传了才给每条总管回复出小喇叭，再点同一条切停止。
   * 免手场景的最后一块拼图——连续对话把「说完自动发送」打通之后，回复也该能听，
   * 不必再盯着屏幕。三端各用自己的免费 TTS（RN 系统朗读、小程序服务端语音合成），
   * 共享屏只管按钮与状态，不绑任何一端的实现。
   */
  /** 复制一条消息正文（宿主注入剪贴板实现，对齐 Web 消息复制） */
  onCopyMessage?: (text: string) => void
  onSpeakMessage?: (messageId: string, text: string) => void
  /** 正在朗读的消息 id；由宿主播报状态驱动，同一条再点即停止。 */
  speakingMessageId?: string | null
  onStopSpeak?: () => void
  speakLabel?: string
  stopSpeakLabel?: string
  /**
   * 总管记忆（2026-12-11）：移动端此前只有 Web 驾驶舱能看"总管这会儿记得什么"，
   * 手机上要翻日志才行。注入后「⋯」菜单多一项「记忆」；不注入就不出这一项 ——
   * 与智能体/任务同一条约定：窄屏宿主不接，屏上不会多一个点不动的入口。
   */
  memory?: {
    groups: MasterMemoryGroup[]
    loading?: boolean
    error?: string
    /** 打开抽屉时重取（记忆会在对话里随时增长） */
    onRefresh?: () => void
    /** 2026-12-31 Q4-01：手机端补齐 master_memory 写/改/忘，与 Web 驾驶舱同源接口。 */
    onWrite?: (text: string) => Promise<boolean>
    onUpdate?: (layer: string, id: string, text: string) => Promise<boolean>
    onForget?: (layer: string, id: string) => Promise<boolean>
    actionBusy?: boolean
    actionError?: string
  }
  memoryLabel?: string
  /**
   * 沟通偏好（2026-12-11）：回答长短、主动程度、怎么称呼你。
   * 与 Web 走同一个 `GET/PUT /api/master/profile`，存在 master_profile 组。
   * 注入后「⋯」菜单多一项「沟通偏好」；保存失败由宿主回传 error，不弹原生提示。
   */
  persona?: {
    value: MasterPersonaValue
    /** 自定义总管名称（GET /api/master/profile 的 displayName；空=默认名） */
    displayName?: string | null
    saving?: boolean
    error?: string
    /** 保存成功返回 true（屏据此关抽屉）；失败返回 false，错误留在表单上 */
    onSave: (next: MasterPersonaValue) => Promise<boolean>
    /** 改总管名称；传 null/空串恢复默认（DELETE /api/master/profile） */
    onRenameDisplayName?: (next: string | null) => Promise<boolean>
  }
  personaLabel?: string
  /**
   * 值班汇报收件箱（2026-12-17，对齐 Web 的 MasterReportInbox）：
   * 7×24 常驻与定时任务每轮回报；注入后「⋯」菜单多一项「值班汇报」并带未读角标。
   * 数据由宿主用 useMasterReports 取，屏内只画摘要/分组/已读。
   */
  reports?: {
    items: MasterReportItem[]
    total?: number
    hasMore?: boolean
    loadingMore?: boolean
    unread: number
    execution?: MasterReportExecutionBudget | null
    executing?: MasterReportExecuting[]
    suggesting?: MasterReportSuggesting[]
    loading?: boolean
    refreshing?: boolean
    marking?: boolean
    executingId?: string | null
    followupId?: string | null
    batchExecuting?: boolean
    batchFollowupExecuting?: boolean
    errorText?: string
    onRefresh?: () => void
    onMarkAllRead: () => Promise<boolean>
    onExecute?: (reportId: string) => Promise<{ ok: boolean; message: string }>
    onExecuteBatch?: (reportIds: string[]) => Promise<{
      ok: boolean
      message: string
      result: MasterReportBatchExecuteResult | null
    }>
    onRequestFollowup?: (reportId: string) => Promise<{ ok: boolean; message: string }>
    onRequestFollowups?: (reportIds: string[]) => Promise<{
      ok: boolean
      message: string
      result: MasterReportBatchFollowupResult | null
    }>
    onLoadMore?: () => void
    onCopyBriefing?: (text: string) => boolean | Promise<boolean>
    onCopyReport?: (text: string) => boolean | Promise<boolean>
  }
  reportsLabel?: string
}

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  streamChat,
  fetchChatModels,
  formatSSEError,
  isAbortError,
  getModelContextCapacity,
  groupChatModelsByScope,
  hasPersonalPoolModels,
  poolScopeForModelId,
  type ChatModelPoolScope,
  createConversation,
  sendMessage as persistChatMessage,
  branchConversation,
  getMessages as getConversationMessages,
  postToolResult,
  postToolApprovalResponse,
  /** D151:把用户键入的那一行送回正在等待的子进程(唯一上行出口,端内不得自拼 fetch) */
  postTerminalInput,
  subscribeChatSync,
  fetchApi,
  type StreamChatOptions,
  type TerminalDeltaEvent,
  type TerminalInteractionEvent,
  type ToolApprovalEvent,
  type LlmModel,
} from '@ihui/api-client'
import { GitBranch, Send } from 'lucide-react'
import { formatTokenCount, isMaxTokensTruncatedFinishReason } from '@ihui/shared/utils'
// 差距①第 ① 腿:发送准入回执的稳定输入 ID —— 生成的唯一实现在共享层,端内不造第二源。
import { createInputId } from '@ihui/shared/chat/send-admission'
// 2027-01-01:选择器只展示真实探测健康的模型,不再内置 FALLBACK 硬编码兜底。
import { Button, Input, NativeSelect } from '@ihui/ui-react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { useI18n } from '../../../src/i18n'
import { DEFAULT_AI_SERVICE_URL, getApiBaseUrl } from '../../../lib/config'
import { getToken } from '../../../lib/token'
// 2026-11-13:AI 主动提问卡(此前本端对该帧 0 命中,提问整条闭环缺失)
import {
  QuestionCard,
  canSubmitQuestionAnswer,
  toggleOptionSelection,
  type PendingQuestionPayload,
} from '../components/QuestionCard'
// 判据与端点契约来自共享层,端内不复制字段名
import {
  buildLegacyAnswerText,
  interpretQuestionResponse,
  questionResponsePath,
} from '@ihui/shared/chat/question-response'
import { chatSyncStore } from '@ihui/shared/chat'
import {
  PENDING_PROMPT_STORAGE_KEY,
  pendingPromptTextFromMessage,
  pendingPromptTextFromStorage,
} from '../../../lib/pending-prompt'
import {
  applyChatSyncSurfaceMerge,
  pickRetryTarget,
  planChatSyncSurfaceMerge,
} from './chat-send-utils'
import { startExtensionChatSyncResync } from '../../../src/lib/chat-sync-resync'
import {
  branchTargetServerId,
  failureReasonText,
  failureStatusText,
  hydrateBranchTranscript,
} from './chat-branch-utils'
import { categoryLabel, historyLabel, splitModelCatalog } from '../../../src/lib/model-catalog'
// 票 68 / G-53 扩展腿:「流式中切换模型 → 终止后自动带入新模型」的判据单点(端内腿,判据形状照
// `apps/mobile-rn/src/lib/model-switch.ts`;`shouldTerminateForModelSwitch` 的表与四端逐条同值,
// 端内不再写第二份。本端**不调** `resolveRoundModel` —— 见该文件尾注)
import { shouldTerminateForModelSwitch, terminateActiveStream } from '../../../src/lib/model-switch'
import { ModelBrandIcon, publicModelLabel } from '../../../src/lib/model-brand'
import { useAuthStore } from '../../../src/stores/auth-store'
import { toolsForChatRequest } from '../../../lib/ui-control-tools'
import { applyToolCallStart, applyToolDelta } from '../../../lib/tool-call-frames'
// D64⑤ 消费票(2026-10-14):历史消息带 metadata.elementPack 时解析出等价元素帧卡
// (子代理卡),折算在共享守卫之上、渲染复用 MessageContent 既有 subagent 块
import { hydrateElementPackActivities } from '../../../lib/element-pack-replay'
// 票㉑(2026-09-28):工作区句柄 + 委托执行。执行器与上下文预加载都在共享层,
// 不在端内重写 —— 服务端委托分支(`if req.workspace_context and tool_name in _FS_DEPENDENT_TOOLS`)
// 读的就是这里预加载出来的那份文本,口径分叉的症状是"同一句话在 web 委托、在扩展不委托"。
import { executeWorkspaceTool } from '@ihui/shared/chat/workspace-tool-executor'
import { loadWorkspaceContextCached } from '@ihui/shared/chat/workspace-context-loader'
import { getActiveWorkspace } from '../../../lib/workspace-store'
import { WorkspacePicker } from '../components/WorkspacePicker'
import { ToolApprovalBanner } from '../components/ToolApprovalBanner'
import { VoiceInput } from '../components/VoiceInput'
import { PageContextBar } from '../components/PageContextBar'
import { MessageContent } from '../components/MessageContent'
import type { TerminalInteractionView } from '../components/MessageContent'
import QueueBar from '../components/QueueBar'
import { TaskStatusBar } from '../components/TaskStatusBar'
import {
  EXT_DEFAULT_FOLLOW_UP_MODE,
  extEditQueueItem,
  extInterruptRunPlan,
  extRemoveQueueItem,
  extReorderQueue,
  type ExtQueueFacts,
  type ExtQueueItem,
} from '../../../lib/ext-queue-ops'
import type { FollowUpMode } from '@ihui/shared/chat/queue-interactions'
import type { ChatSyncEvent, PlanStep, TerminalTask } from '@ihui/types'
import type { ChatMessage } from './types'

interface Ctx {
  onLogout: () => void
}

// D106(2026-09-24):单消息 steer 交代上限,对齐后端 _STEER_QUEUE_LIMIT 与 web appendSteerNotice
const STEER_NOTICE_MAX = 8

// ===== D19(2026-09-25 接):terminal_delta 实时输出增量的端内折叠 =====
// 后端在命令执行期间逐块下发 `event: terminal_delta`(stdout/stderr 增量,4 行/批)。
// 本端刻意**不新建第二套终端 UI**:增量按 terminalId 累加进既有 terminalTasks[].output,
// 由 MessageContent 既有终端块(buildRenderModel → TerminalRenderBlock.output)渲染。
// 单键上限与 web store.terminalOutputs / mobile-rn TERMINAL_LIVE_MAX_CHARS 同值(超限保尾部)。

/** terminal_delta 累计输出单键上限(超出保尾部,防长命令把内存撑爆) */
export const TERMINAL_LIVE_MAX_CHARS = 20000

/**
 * 把一帧 terminal_delta 折进对应 terminalId 的 task.output。
 * 空帧(无 terminalId / 空 text)与无主帧(该 terminalId 没有 terminal_start 建过任务)
 * 整帧丢弃并返回原数组引用 —— web 同一口径(其渲染按 task id 取 live 键,无任务帧本就不可见)。
 */
export function foldTerminalDeltaIntoTasks(
  tasks: TerminalTask[],
  evt: Pick<TerminalDeltaEvent, 'terminalId' | 'text'>,
): TerminalTask[] {
  if (!evt.terminalId || !evt.text) return tasks
  let hit = false
  const next = tasks.map((task) => {
    if (task.id !== evt.terminalId) return task
    hit = true
    const merged = (task.output ?? '') + evt.text
    return {
      ...task,
      output:
        merged.length > TERMINAL_LIVE_MAX_CHARS ? merged.slice(-TERMINAL_LIVE_MAX_CHARS) : merged,
    }
  })
  return hit ? next : tasks
}

/**
 * terminal_end 输出归并口径(对齐 web terminal-section 的 effectiveOutput):取更长者。
 * 后端整帧 output 截 8000 字符,构建日志尾部只存在于流期累计里 —— 直接覆盖会丢尾。
 */
export function pickTerminalEndOutput(
  evtOutput: string | undefined,
  taskOutput: string | undefined,
): string | undefined {
  return (evtOutput?.length ?? 0) >= (taskOutput?.length ?? 0) ? evtOutput : taskOutput
}

export default function ChatPage() {
  const { onLogout } = useOutletContext<Ctx>()
  const { t, locale } = useI18n()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [error, setError] = useState('')
  const [modelsRaw, setModelsRaw] = useState<LlmModel[]>([])
  const [model, setModel] = useState<string>('auto')
  // 2026-12-03 来源档:扩展端与 Web/RN/小程序同一契约,顶部切换「我的号池 / 平台+运营池」,
  // 目录过滤与发送都只认当前档,个人号与运营号绝不串用。
  const [storedPoolScope, setPoolScope] = useState<ChatModelPoolScope>('ops')
  // 普通用户没有号池来源概念：强制运营档，并隐藏「我的号池 / 智汇AI」切换。
  const isAdmin = useAuthStore((s) => (s.user?.roleId ?? 0) >= 1)
  const poolScope: ChatModelPoolScope = isAdmin ? storedPoolScope : 'ops'
  const models = useMemo(
    () => groupChatModelsByScope(modelsRaw, poolScope, isAdmin),
    [modelsRaw, poolScope, isAdmin],
  )
  const hasPersonalModels = useMemo(() => hasPersonalPoolModels(modelsRaw), [modelsRaw])
  const personalAvailable = isAdmin || hasPersonalModels
  // 2026-12-03 统一目录:扩展端也必须跟随模型行的 channel,不再只当平台模型发。
  const [modelChannel, setModelChannel] = useState<'platform' | 'pool'>('platform')
  const [notice, setNotice] = useState('')
  /**
   * 当前 notice 是否由"排队回执"写入(2026-11-13 立)。
   * 存 queuedTurnId;非排队提示时为 null。
   * 用途:晋升帧(accepted)到达时**只清自己写的那条**,不误伤 onCompaction / onRetryScheduled
   * 等写进同一 notice 的其它流级提示(它们与本轮排队无关)。
   */
  const queuedNoticeRef = useRef<string | null>(null)
  /**
   * 待回答的 AI 提问(2026-11-13 立)。null = 无提问。
   * 同 questionId 幂等覆盖:断线重连回放同一帧时不得换一个新对象(会让已选项丢失)。
   */
  const [pendingQuestion, setPendingQuestion] = useState<PendingQuestionPayload | null>(null)
  /** 已选选项(单选时恒为 0 或 1 项,由 toggleOptionSelection 保证) */
  const [questionSelected, setQuestionSelected] = useState<string[]>([])
  /** 自定义输入 */
  const [questionCustom, setQuestionCustom] = useState('')
  /** 提交在途(防重复点;与服务端幂等重复发也算一次用户体验事故) */
  const [questionSubmitting, setQuestionSubmitting] = useState(false)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  // 分叉(2026-09-25 接后端既有 branch 出口):扩展端原本是"无会话"纯流式聊天,
  // 后端 branch 接口只认已落库的 conversationId + messageId,所以宿主必须先持有
  // 一条真实会话。首轮发送时懒创建会话并逐条落库,才谈得上"对某条 AI 回复分叉"。
  const [conversationId, setConversationId] = useState<string | null>(null)
  /** 本地消息 id → 后端 chat_messages.id(只有持久化成功的消息才有) */
  const [serverIds, setServerIds] = useState<Record<string, string>>({})
  const [branching, setBranching] = useState(false)

  // ── 插件内续聊(2026-12-05)──────────────────────────────────────────────
  // 历史页点条目带 ?cid= 进来,直接回读服务端会话(与 Web 同一份 chat_conversations);
  // 此前点历史会整页跳到 Web 才有下文,插件自己拿着服务端会话却续不上。
  // 回读复用分叉那套:消息面过元素包历史水合,serverIds 单独回填(否则继续分叉判不出)。
  const [searchParams] = useSearchParams()
  const bootCid = searchParams.get('cid')
  // 记录已加载的 cid 而不是布尔旗:从历史再点另一条会话(query 变化)时必须重载,
  // 布尔旗会让第二次点击停在上一份消息上。
  const bootLoadedCidRef = useRef<string | null>(null)
  useEffect(() => {
    if (!bootCid || bootLoadedCidRef.current === bootCid) return
    bootLoadedCidRef.current = bootCid
    void (async () => {
      // direction=initial 是服务端的"取最新 N 条"档:不带它 page=1 取的是最旧一页,
      // 长会话续聊会只看到开头。100 与服务端 pageSize 上限同值。
      const loaded = await getConversationMessages(bootCid, { pageSize: 100, direction: 'initial' })
      if (!loaded.success) {
        setError(
          t('chat.branchFailed', {
            reason: failureReasonText(loaded.error),
            status: failureStatusText(loaded.status),
          }),
        )
        return
      }
      const transcript = hydrateBranchTranscript(loaded.data.messages)
      const hydrated = hydrateElementPackActivities(transcript.messages)
      setConversationId(bootCid)
      setServerIds(transcript.serverIds)
      setMessages(hydrated)
    })()
    // t 为 i18n 函数,稳定;bootCid 变化时才重跑
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bootCid])

  // ── G-20261114 多端实时同步(两条 effect:订阅帧 / 投影到本页)────────────
  // 帧判据全在共享层:chatSyncStore 按 (messageId, rev) 做幂等四态、gap 排 resync、
  // 终态粘性;本页只算最小变更集,零复算。
  //
  // 票 B02 / 票71 phase 2:gap 排出来之后必须有发起器,否则 pending 只是躺着。
  // 扩展端没有应用级常驻宿主(侧边栏关掉即卸载),本页就是可达的最长生命周期;
  // 泵只订阅共享 store,没 gap 时零请求,挂在不依赖 conversationId。
  useEffect(() => {
    const pump = startExtensionChatSyncResync()
    return () => pump.stop()
  }, [])

  useEffect(() => {
    if (!conversationId) return
    const config = { baseUrl: getApiBaseUrl(), tokenProvider: () => getToken() }
    const sub = subscribeChatSync(config, conversationId, (evt) => {
      chatSyncStore.applyEvent(evt.data as ChatSyncEvent)
    })
    return () => sub.close()
  }, [conversationId])

  useEffect(() => {
    if (!conversationId) return
    const project = (): void => {
      // 本端流式单播面是权威;WS snapshot 回放会把正在累积的前缀覆盖回去
      // (web 的 localStreamEcho / RN 的 paused 同一条纪律)。
      if (streaming) return
      const surfaces = chatSyncStore.messagesOf(conversationId)
      if (surfaces.length === 0) return
      setMessages((prev) => {
        const plan = planChatSyncSurfaceMerge(prev, surfaces)
        return plan === null ? prev : applyChatSyncSurfaceMerge(prev, plan)
      })
    }
    project()
    return chatSyncStore.subscribe(project)
  }, [conversationId, streaming])

  // ===== D38 队列语义完整交互(G-42,H18 扩展格)=====
  // 端内排队 state:本端无 web 式 chat store,队列数组即 ChatPage 本地 state;
  // 一切许可/重排/编辑/打断判定经 lib/ext-queue-ops → @ihui/shared 真相源,端内零判定分支。
  const [queuedItems, setQueuedItems] = useState<ExtQueueItem[]>([])
  const [followUpMode, setFollowUpMode] = useState<FollowUpMode>(EXT_DEFAULT_FOLLOW_UP_MODE)
  // V3 #58 同族:主对话流的高危工具审批帧。null ⇒ 不渲染横幅;一轮流式结束(finally)必须收回 null,
  // 否则上一轮的决策按钮会留在屏幕上指向一个已经结束的会话。
  const [pendingApproval, setPendingApproval] = useState<ToolApprovalEvent | null>(null)
  /**
   * D151(2026-09-29 立):命令「等待键盘输入」的呈现态,键 = 原始 terminalId。
   *
   * 与 pendingApproval 同一档纪律:**流一结束就收回**(见下方 finally)—— 后端此时要么已
   * 按超时判「未收到输入」,要么待决项已销毁,再点提交等于把一行字发往不存在的轮次。
   *
   * 刻意**不进 messages state**:messages 会被 `persistChatMessage` 落库并回放进会话历史,
   * 而 promptTail 是命令自己打出的文本(常含路径/账号上下文),等待态是**流内瞬态**,
   * 落进历史就是把一次性信息复制进第二条通道。键入内容本身更是只在输入框组件的本地 state。
   * ref 只服务于「提交中不得重复送一行」这一条 guard(state 异步更新,读闭包值会放行两次)。
   */
  const [terminalInteractions, setTerminalInteractions] = useState<
    Record<string, TerminalInteractionView & { sessionId: string }>
  >({})
  const terminalInteractionsRef = useRef(terminalInteractions)
  const writeTerminalInteractions = (
    next: Record<string, TerminalInteractionView & { sessionId: string }>,
  ): void => {
    terminalInteractionsRef.current = next
    setTerminalInteractions(next)
  }
  /**
   * Runtime 插话能力协商位:全仓尚无 runtimeSupportsInterjection 生产者
   * (PROJECT_PLAN D38 未闭环③),接线前宿主必须诚实传 false ⇒ steer 经 effectiveMode
   * 降级为 queue 并显式渲染降级句;不得端内自建第二套能力判定,也不得写死 true。
   */
  const EXT_RUNTIME_SUPPORTS_INTERJECTION = false
  const queueFacts = (): ExtQueueFacts => ({
    hasQueuedMessages: queuedItems.length > 0,
    streaming,
    runtimeSupportsInterjection: EXT_RUNTIME_SUPPORTS_INTERJECTION,
    // G-171a:awaitingApproval 真实来源 = 本端审批横幅 pendingApproval(上方同一 state,
    // 与 web useToolApprovalPending 同一档事实;流结束 finally 收回 null 即自动解除)
    awaitingApproval: pendingApproval !== null,
  })
  /** 当前流的 AbortController(W2 既有 abort 通道;「打断并执行」经它停流,不新建第三种停流语义) */
  const abortRef = useRef<AbortController | null>(null)
  /**
   * 票 68 / G-53:换档 effect 判「模型确实变了」的上一档引用。首帧与 fetchModels 回填两侧
   * 都会让 previous/current 同值(回填只改一次 model,不产生第二次比较)⇒ 判据不成立 ⇒ 不打断。
   * (本端刻意**没有** web/RN 那个 `modelRef` 最新档出口:它只为 `resolveRoundModel` 服务,
   * 而本端按机主定档采取"换档即终止",不静默跟到新档 —— 见 src/lib/model-switch.ts 尾注。)
   */
  const previousModelRef = useRef(model)
  const sendRef = useRef<(overrideText?: string) => Promise<void>>(async () => {})
  /** 同一毫秒连排两条时防 id 撞车 */
  const queueSeqRef = useRef(0)

  // 默认只展示"最新 + 对话类",其余按用途分类收进"历史模型"optgroup
  // (原生 select 无法折叠,optgroup 就是它的折叠区)
  const split = useMemo(() => splitModelCatalog(models), [models])

  /** 来源档切换:按 model_key 保留当前模型,当前模型在新档不可走时退到该档首项。 */
  const handlePoolScopeChange = (next: ChatModelPoolScope) => {
    if (next === 'personal' && !personalAvailable) return
    const scoped = groupChatModelsByScope(modelsRaw, next, isAdmin)
    const active = modelsRaw.find(
      (m) =>
        m.id === model ||
        m.bare_model === model ||
        m.routes?.some((route) => route.id === model || route.bare_model === model),
    )
    const keep = active ? scoped.find((m) => m.model_key === active.model_key) : undefined
    const nextModel = keep ?? scoped[0]
    setPoolScope(next)
    if (!nextModel) return
    setModel(nextModel.id)
    setModelChannel(nextModel.channel === 'pool' ? 'pool' : 'platform')
  }

  useEffect(() => {
    let cancelled = false
    fetchChatModels()
      .then((res) => {
        if (cancelled) return
        // 2027-01-01:不再用 FALLBACK_MODELS 冒充可用模型;成功空目录同样覆盖清空。
        const list = res?.models ?? []
        setModelsRaw(list)
        if (list.length === 0) {
          setModel('auto')
          setModelChannel('platform')
          return
        }
        const scope: ChatModelPoolScope = isAdmin
          ? res?.default
            ? poolScopeForModelId(list, res.default)
            : 'ops'
          : 'ops'
        const scoped = groupChatModelsByScope(list, scope)
        const def =
          res?.default && scoped.some((m) => m.id === res.default)
            ? res.default
            : (scoped[0]?.id ?? list[0]?.id)
        if (def) {
          const picked = scoped.find((m) => m.id === def) ?? list.find((m) => m.id === def)
          const effectiveScope = scoped.some((m) => m.id === def)
            ? scope
            : poolScopeForModelId(list, def)
          setPoolScope(effectiveScope)
          setModel(def)
          setModelChannel(picked?.channel === 'pool' ? 'pool' : 'platform')
        }
      })
      .catch(() => {
        if (!cancelled) {
          setModelsRaw([])
          setModel('auto')
          setModelChannel('platform')
        }
      })
    return () => {
      cancelled = true
    }
  }, [isAdmin])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages])

  // 右键/选区「发送到 AI」:侧栏晚打开时 session 里还有文本,已打开时收广播。
  useEffect(() => {
    if (typeof chrome === 'undefined' || !chrome.runtime?.onMessage || !chrome.storage?.session) {
      return
    }
    const session = chrome.storage.session
    const apply = (text: string) => {
      setInput(text)
      void session.remove(PENDING_PROMPT_STORAGE_KEY)
    }
    const listener = (msg: unknown) => {
      const text = pendingPromptTextFromMessage(msg)
      if (text) apply(text)
    }
    chrome.runtime.onMessage.addListener(
      listener as Parameters<typeof chrome.runtime.onMessage.addListener>[0],
    )
    void session
      .get(PENDING_PROMPT_STORAGE_KEY)
      .then((res) => {
        const text = pendingPromptTextFromStorage(res)
        if (text) apply(text)
      })
      .catch(() => {})
    return () => {
      chrome.runtime.onMessage.removeListener(
        listener as Parameters<typeof chrome.runtime.onMessage.removeListener>[0],
      )
    }
  }, [])

  /**
   * 票 68 / G-53:终止在途流的唯一出口。「流式中切换模型」与(下面 D38 的)「打断并执行」做的是
   * 同一件事 —— abort 当前控制器 + 回收在途旗;差别只在要不要给用户一个看得见的理由(notice)。
   * 提示面复用本页既有 `notice` 状态条(与 onCompaction / onPartialDone 同一出口,不新立 UI)。
   */
  const terminateStream = useCallback(
    (notice?: string): boolean =>
      terminateActiveStream({
        abortRef,
        reclaimStreaming: () => setStreaming(false),
        ...(notice ? { notice, showNotice: (message: string) => setNotice(message) } : {}),
      }),
    [],
  )

  // 票 68 / G-53(判据表照 web `use-chat.ts`、小程序 `pkg-ai/ai/chat.tsx`、RN `ChatScreen.tsx`;
  // 结果按机主定档只取「终止」这一半:换档 = 终止在途轮,本轮不自动用新模型重发,下一条消息才走新档):
  // 首帧与 fetchModels 回填时 previous/current 同值,或根本没有在途流 ⇒ 判据不成立 ⇒ 什么都不做。
  useEffect(() => {
    const previousModel = previousModelRef.current
    previousModelRef.current = model
    if (
      !shouldTerminateForModelSwitch({
        previousModel,
        currentModel: model,
        hasLiveStream: Boolean(abortRef.current),
      })
    ) {
      return
    }
    // 理由复用本端**已有**键 chat.partialDoneTitle(「回答被中断,以下内容可能不完整」)——
    // web/小程序/RN 那三端用的是 chat.modelSwitchStopped,该键在本端词包 packages/i18n/messages/extension
    // 里不存在;补键要动 packages/i18n/(本轮射程外),而 t() 取不到键会把原始键名直接打到屏幕上
    // (本端 queue-bar-ext.test.tsx 钉的同一条破窗禁令)。所以取"语义真实且不新立 UI"的现成键。
    terminateStream(t('chat.partialDoneTitle'))
  }, [model, terminateStream, t])

  // W6:把更新应用到「流式输出的当前 assistant 消息」。
  // 扩展端消息 id 为本地生成,后端 SSE 的 messageId 不一定与本地相等:
  // 故显式传入 messageId 时优先精确匹配,匹配不到则回退到最后一条 assistant 消息。
  const updateAssistantMessage = (updater: (m: ChatMessage) => ChatMessage, messageId?: string) => {
    setMessages((cur) => {
      const copy = [...cur]
      let target = -1
      if (messageId) {
        target = copy.findIndex((m) => m.id === messageId && m.role === 'assistant')
      }
      if (target < 0) {
        for (let i = copy.length - 1; i >= 0; i -= 1) {
          if (copy[i]?.role === 'assistant') {
            target = i
            break
          }
        }
      }
      const current = target >= 0 ? copy[target] : undefined
      if (!current) return cur
      copy[target] = updater(current)
      return copy
    })
  }

  /** 懒创建后端会话;失败不阻断本轮对话(流式本身不依赖会话),但必须交代原因。 */
  const ensureConversation = async (): Promise<string | null> => {
    if (conversationId) return conversationId
    const res = await createConversation({ model })
    if (!res.success) {
      setNotice(
        t('chat.conversationCreateFailed', {
          reason: failureReasonText(res.error),
          status: failureStatusText(res.status),
        }),
      )
      return null
    }
    setConversationId(res.data.conversation.id)
    return res.data.conversation.id
  }

  /** 逐条落库(与 web persistMessageSafe 同一形态:失败要响但不打断对话)。
   *  成功后登记 本地 id → 服务端 id,该条才具备被分叉的资格。 */
  const persistTurnMessage = async (
    localId: string,
    cid: string,
    content: string,
    role: 'user' | 'assistant',
  ) => {
    const trimmed = content.trim()
    if (!trimmed) return
    const res = await persistChatMessage(cid, trimmed, role)
    if (!res.success) {
      setNotice(
        t('chat.messageSaveFailed', {
          reason: failureReasonText(res.error),
          status: failureStatusText(res.status),
        }),
      )
      return
    }
    const serverId = res.data.message.id
    setServerIds((cur) => ({ ...cur, [localId]: serverId }))
  }

  /** 对某条 AI 回复分叉出新会话(后端既有出口 branchConversation)。
   *  成功后整页切到新会话:新会话消息由服务端回读,本地 id 即服务端 id。 */
  const onBranch = async (messageId: string) => {
    if (!conversationId || branching) return
    const targetServerId = serverIds[messageId]
    if (!targetServerId) return
    setBranching(true)
    setError('')
    setNotice('')
    try {
      const res = await branchConversation(conversationId, targetServerId)
      if (!res.success) {
        setError(
          t('chat.branchFailed', {
            reason: failureReasonText(res.error),
            status: failureStatusText(res.status),
          }),
        )
        return
      }
      const newConversationId = res.data.conversation.id
      const loaded = await getConversationMessages(newConversationId, { pageSize: 100 })
      if (!loaded.success) {
        setError(
          t('chat.branchFailed', {
            reason: failureReasonText(loaded.error),
            status: failureStatusText(loaded.status),
          }),
        )
        return
      }
      // D64⑤:先拆 transcript(serverIds 要单独回填),消息面过元素包历史水合
      const transcript = hydrateBranchTranscript(loaded.data.messages)
      const hydrated = hydrateElementPackActivities(transcript.messages)
      setConversationId(newConversationId)
      setServerIds(transcript.serverIds)
      setMessages(hydrated)
      setNotice(t('chat.branchDone'))
    } catch (err) {
      setError(
        t('chat.branchFailed', {
          reason: failureReasonText(err instanceof Error ? err.message : String(err)),
          status: failureStatusText(undefined),
        }),
      )
    } finally {
      setBranching(false)
    }
  }

  /** overrideText 用于 G-152「重试上一条」:错误后不要求用户重新输入同一句话。 */
  /**
   * 提问提交的 ref 桥(2026-11-13)。
   *
   * 为什么用 ref 而不是直接定义函数:`submitQuestion` 的 legacy 分支要调 `onSend`,
   * 而 `onSend` 定义在后面 —— 直接引用会撞 TDZ。用 ref 在 `onSend` 之后赋值,
   * 副作用只在用户点击时发生,时序上安全。
   */
  const submitQuestionRef = useRef<((action: 'answer' | 'withdraw') => void) | null>(null)

  const onSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim()
    if (!text || streaming) return
    setInput('')
    setError('')
    setNotice('')
    const userLocalId = `u-${Date.now()}`
    const assistantLocalId = `a-${Date.now()}`
    const next: ChatMessage[] = [
      ...messages,
      { id: userLocalId, role: 'user', content: text },
      { id: assistantLocalId, role: 'assistant', content: '' },
    ]
    setMessages(next)
    setStreaming(true)

    // 票 68 / G-53:abort 句柄必须**先于 await 窗**登记。旧写法在 ensureConversation 之后才 new,
    // 那段 await 里屏幕上已经是"流式中"(在途旗亮、空气泡已挂),换档时 hasLiveStream 却判不出
    // 有在途流 ⇒ 什么都不终止,这一轮照旧带着发起那一刻的档位进 provider(票面禁止的"用旧模型发新一轮")。
    // 登记提前后整轮都可被终止;api-client 对已 aborted 的 signal 有短路
    // (`client.ts` 的 `if (externalSignal?.aborted) throw createAbortError()`),被终止的轮不会抢发。
    const controller = new AbortController()
    // D38:登记当前流 abort 句柄 —— 「打断并执行」的 stopFirst 走 W2 既有 abort 通道
    abortRef.current = controller

    // 会话与落库:失败只交代、不打断流式(流式不依赖会话)
    const cid = await ensureConversation()
    if (cid) void persistTurnMessage(userLocalId, cid, text, 'user')
    // onDone 时 React 状态未必已刷新,正文用局部累加量兜住;出错的那轮不落库
    let assistantText = ''
    let streamFailed = false
    // 票 G-53:超时 abort 与用户主动 abort 必须分得开(见下方 catch 的静默分支)
    let abortedByTimeout = false
    const timeoutId = window.setTimeout(() => {
      abortedByTimeout = true
      controller.abort()
    }, 15_000)
    // W6:记录每个工具调用的起始时间,tool-result 到达时补算耗时(与 web stream-handlers 一致)
    const toolStartTimes = new Map<string, number>()

    // 票㉑:活动工作区决定两件事 —— 请求带不带 workspaceContext(服务端委托开关),
    // 以及本端有没有执行面来回传 tool-delegate。
    // `loadWorkspaceContextCached` 自己就把"句柄失效/目录被搬走"折成 undefined(共享层那一份
    // 缓存策略:失败不写缓存、命中前按全量文件签名校验),所以这里不再包 try ——
    // 空串在 Python 里为假,那恰好就是委托分支的反面,undefined 就是如实降级。
    const workspace = getActiveWorkspace()
    const workspaceContext = workspace
      ? await loadWorkspaceContextCached(workspace.handle)
      : undefined

    // 差距①第 ① 腿(2026-11-13):本轮发送的稳定输入 ID。由共享 `createInputId()` 生成
    // (端内不造第二源);服务端凭它回显准入回执并判 duplicate。
    // **必须在 opts 之外只取一次**:放进对象字面量每轮重建会拿到新值,重连重发就成了"另一条发送",
    // 服务端据此判不出 duplicate,配对也断。
    const roundInputId = createInputId()

    const opts: StreamChatOptions = {
      model,
      // 2026-12-03 统一目录:号池行显式带 pool,平台行带 platform;服务端按归属复核。
      channel: modelChannel,
      // 平台通道不带来源档;号池通道才声明「我的号池」还是「平台+运营池」。
      ...(modelChannel === 'pool' ? { poolScope } : {}),
      // 差距①第 ① 腿:见上,复用本轮那一个值
      inputId: roundInputId,
      // 差距①第 ⓪ 腿:回执要能判 queued/rejected 就必须带会话 id。
      // ai-service `take_admission` 头注:「conversation_id 缺席 ⇒ 恒 accepted 且不登记」,
      // 而 queued/rejected 两档全由会话 lane 产生 ⇒ 只补 inputId 拿到的是恒 accepted 常量,
      // 与本端首帧 onDelta 已证明的事同义反复(台账禁止接进没有信息量的出口)。
      // 无会话(尚未落库)时不补 —— 那时服务端也无从配对。
      ...(conversationId ? { metadata: { conversationId } } : {}),
      messages: next
        .filter((m) => m.content || m.role === 'user')
        .map(({ role, content }) => ({ role, content: content || ' ' })),
      // 2026-09-21 第五族 ext_ui:命中"操控本站"意图才带工具名(llm.py 的 tool loop
      // 入口是 `if req.agent_tools and chat_mode != "ask"`,不带就不进工具链)
      agentTools: toolsForChatRequest(text),
      // 票㉑:这两行必须同看 —— `workspaceContext` 是服务端**委托开关**本身
      // (`llm.py`: `if req.workspace_context and tool_name in _FS_DEPENDENT_TOOLS`)。
      // 只带工具不带上下文,fs 类工具就不会回到本端执行,而是落到服务端
      // (`write_file`/`file_edit` 在 `_ADMIN_ONLY_TOOLS` 而对话链 `__user_role` 恒 0 ⇒ 必败)。
      workspacePath: workspace?.name,
      workspaceContext,
      signal: controller.signal,
      // 2026-08-16 修复:显式声明流式,避免后端/中间件对 request.stream 做严格字段检测时关闭 SSE。
      stream: true,
      // 跨端统一 88% 阈值自动压缩:从模型 ID 推断 contextLimit,后端压缩后通过 SSE 回调提示用户
      contextLimit: getModelContextCapacity(model),
      onCompaction: (info) => {
        setNotice(
          t('chat.compactionNotice', {
            before: formatTokenCount(info.tokensBefore),
            after: formatTokenCount(info.tokensAfter),
            removed: info.removedCount,
          }),
        )
      },
      // G-815976(2026-10-04 收口入契约):流式中断标记帧 —— llm_gateway astream 异常中断且已
      // 发过 chunk 时发出(此后流终止,不会有 done)。半截回答必须如实告知截断,不再与完整
      // 回答同形;提示面复用本页既有 notice 状态条(与 onCompaction 同一出口,不新立 UI)。
      onPartialDone: () => {
        setNotice(t('chat.partialDoneTitle'))
      },
      // G-425(默认档"只提示"):done 帧携带上游 finish/stop reason,判"输出被
      // max_tokens 截断"用共享层唯一助手(与 web 同一份,端内不另写判据),
      // 复用本页既有 notice 状态条(与 onPartialDone 同一出口,不新立 UI)。
      onFinishReason: (event) => {
        if (isMaxTokensTruncatedFinishReason(event.finishReason)) {
          setNotice(t('chat.truncation.maxLengthNotice'))
        }
      },
      onDelta: (delta) => {
        window.clearTimeout(timeoutId)
        assistantText += delta
        // 2026-11-13(中间态收回):首个正文 delta 到达 = 重试已成功。
        // `retryNotice` 写的是"第 N/M 次重试,X 秒后继续"这种**未来时**,不清就会一直挂在
        // 消息上(MessageContent.tsx 无条件渲染它),而那个 X 秒早就过去了 ——
        // 与 queued 提示同型的缺陷。只清自己(无则返回原对象,不触发多余重渲)。
        updateAssistantMessage((m) =>
          m.retryNotice
            ? { ...m, content: m.content + delta, retryNotice: undefined }
            : { ...m, content: m.content + delta },
        )
      },
      // W6:推理过程(reasoning model),追加到 assistant 消息的 reasoning 字段
      onReasoning: (delta) => {
        window.clearTimeout(timeoutId)
        updateAssistantMessage((m) => ({ ...m, reasoning: (m.reasoning ?? '') + delta }))
      },
      onError: (msg, info) => {
        window.clearTimeout(timeoutId)
        // 错误正文是端内自造的占位文本,不得当成 AI 回复落库(否则分叉过去是半截错误)
        streamFailed = true
        // info 必须透传给 formatSSEError:errorCode 是"厂商账号额度耗尽"等稳定码的唯一判据
        // (ai-service 未登记该码的 HTTP 状态,实际仍回落默认 502,按状态码分类会误判)
        const formatted = formatSSEError(new Error(msg), info)
        setMessages((cur) => {
          const copy = [...cur]
          const last = copy[copy.length - 1]
          if (last?.role === 'assistant') {
            copy[copy.length - 1] = {
              ...last,
              content: last.content || `⚠ ${formatted.title}: ${formatted.message}`,
            }
          }
          return copy
        })
        setError(formatted.message)
        setStreaming(false)
      },
      onDone: () => {
        window.clearTimeout(timeoutId)
        setStreaming(false)
        if (cid && !streamFailed) {
          void persistTurnMessage(assistantLocalId, cid, assistantText, 'assistant')
        }
      },
      // ===== W6 新增回调:与 web 端 use-chat 对齐,补齐工具/用量/计划/终端 =====
      // 工具调用:start 原位归并 running 项(D113:重复帧保留流中预览);result 按 toolCallId 回填状态、结果与耗时
      onToolCall: (event) => {
        window.clearTimeout(timeoutId)
        if (event.type === 'tool-call-start') {
          toolStartTimes.set(event.toolCallId, Date.now())
          // D113:改走纯归并器 —— 重复 start 帧按 id 原位替换并保留已有流中预览
          // (旧写法 `...list, 新条目` 会把预览抹空并多出一行;RN/小程序同口径)
          updateAssistantMessage((m) => ({
            ...m,
            toolCalls: applyToolCallStart(m.toolCalls ?? [], event),
          }))
          return
        }
        const startedAt = toolStartTimes.get(event.toolCallId)
        const durationMs = startedAt !== undefined ? Date.now() - startedAt : undefined
        updateAssistantMessage((m) => ({
          ...m,
          toolCalls: (m.toolCalls ?? []).map((call) =>
            call.id === event.toolCallId
              ? {
                  ...call,
                  toolName: event.toolName,
                  status: event.isError ? 'error' : 'success',
                  isError: event.isError,
                  result: event.result,
                  args: event.args ?? call.args,
                  durationMs,
                  // D113:tool-result 到达即清流中预览(最终 diff 以 result 为准,留着会
                  // "已完成"与"正在写"两份内容同屏;web stream-handlers.ts:122 同一行语义)
                  partialDiff: undefined,
                  partialSeq: undefined,
                  serverSource: event.serverSource ?? call.serverSource,
                  serverId: event.serverId ?? call.serverId,
                  serverName: event.serverName ?? call.serverName,
                  image_url: event.image_url,
                  audio_url: event.audio_url,
                  video_url: event.video_url,
                  task_id: event.task_id,
                }
              : call,
          ),
        }))
      },
      // D113(2026-09-27):文件写类工具的流中 diff 预览。载荷 partialText 是**增量正文**,
      // 按 toolCallId 以 seq 收敛追加(evt.seq<=已存 partialSeq 即丢弃);未注册本回调时 api-client 根本不解析该帧。
      onToolDelta: (event) => {
        updateAssistantMessage((m) => ({
          ...m,
          toolCalls: applyToolDelta(m.toolCalls ?? [], event),
        }))
      },
      // 票㉑(2026-09-28):服务端把 fs 类工具交回本端执行。执行器在共享层(web 用的同一份),
      // 结果一律经 postToolResult 回传 —— 回传缺席 = 后端协程等到超时,而屏幕上什么都不会说。
      // 没有活动工作区时也必须回传错误(而不是 return),否则那一轮 tool loop 就悬在那里。
      onToolDelegate: async (event) => {
        const ws = getActiveWorkspace()
        if (!ws) {
          await postToolResult(event.session_id, event.tool_call_id, null, 'No active workspace')
          return
        }
        const exec = await executeWorkspaceTool(event.tool_name, event.args, ws.handle)
        await postToolResult(event.session_id, event.tool_call_id, exec.result, exec.error)
      },
      // V3 #58 同族:高危工具执行前的审批帧。注册即打开 api-client 的解析开关;
      // 决策经 postToolApprovalResponse 回到 llm.py 的流级注册表(与 agent 任务流那套互不相通)。
      onToolApproval: (event) => {
        // D-07(2026-10-26):失效留痕帧**不弹审批横幅** —— 该 approvalId 已随上一条
        // 连接失效、没有活等待者(回传决策会被服务端具名拒绝)。走本页既有 notice 条
        // (与 onCompaction/onPartialDone 同一出口,不新立 UI;文案键来自 shared)。
        if (event.expired) {
          setNotice(t('chat.approvalExpiredNotice', { toolName: event.toolName }))
          return
        }
        setPendingApproval(event)
      },
      // 工具调用汇总:流末尾一次性写入 message.toolCallSummary
      onToolSummary: (summary) => {
        updateAssistantMessage((m) => ({ ...m, toolCallSummary: summary }))
      },
      // Token 用量:写入 message.meta.usage,由共享渲染模型提取并展示
      onUsage: (usage) => {
        updateAssistantMessage((m) => ({ ...m, meta: { ...(m.meta ?? {}), usage } }))
      },
      // 执行计划:PlanUpdateEvent 为权威快照,整体替换 message.planSteps
      onPlanUpdate: (evt) => {
        const steps: PlanStep[] = evt.plan.map((item, i) => ({
          id: `plan-${i}-${item.step.slice(0, 16)}`,
          step: item.step,
          status: item.status,
          explanation: evt.explanation,
          startedAt: item.startedAt,
          endedAt: item.endedAt,
          durationMs: item.durationMs,
          tokenUsage: item.tokenUsage,
          messageId: evt.messageId,
        }))
        updateAssistantMessage((m) => ({ ...m, planSteps: steps }), evt.messageId)
      },
      // 终端任务:start 追加 running 项;end 回填状态、输出与退出码
      onTerminalStart: (evt) => {
        const task: TerminalTask = {
          id: evt.terminalId,
          command: evt.command,
          status: 'running',
          startedAt: evt.startedAt ?? new Date().toISOString(),
          messageId: evt.messageId,
        }
        updateAssistantMessage(
          (m) => ({ ...m, terminalTasks: [...(m.terminalTasks ?? []), task] }),
          evt.messageId,
        )
      },
      // D19(2026-09-25 接):命令执行期间的 stdout/stderr 逐块增量。
      // 折进既有 terminalTasks[].output(渲染走 MessageContent 既有终端块),不落正文 ——
      // api-client 已把 terminal_delta 从 onDelta 通道分流(tryParseTerminalDelta),
      // 端内不注册这个回调就是二次静默丢帧(守门 90 的登记面)。
      onTerminalDelta: (evt) => {
        window.clearTimeout(timeoutId)
        updateAssistantMessage(
          (m) => ({
            ...m,
            terminalTasks: foldTerminalDeltaIntoTasks(m.terminalTasks ?? [], evt),
          }),
          evt.messageId,
        )
      },
      // D151(本票):terminal_interaction —— 命令停在「等键盘输入」。本端与 web 同档
      // (侧栏是 DOM,能长出一行输入并把字送回),不注册的表现是终端块一直 running 转圈,
      // 用户既不知道命令在等人、也没有地方回,只能整轮停止 —— 正是守门 90 拦的静默丢弃。
      onTerminalInteraction: (evt: TerminalInteractionEvent) => {
        if (!evt.terminalId) return
        writeTerminalInteractions({
          ...terminalInteractionsRef.current,
          [evt.terminalId]: {
            promptTail: evt.promptTail,
            maxInputChars: evt.maxInputChars,
            // 帧自带 sessionId 是权威值(D151 起 mcp_server 一定填);缺了就只能失败,
            // 不猜一个地址发出去 —— 猜错的表征是"点了发送没反应且不报错"。
            sessionId: evt.sessionId,
            submitting: false,
            failed: false,
          },
        })
      },
      onTerminalEnd: (evt) => {
        // 命令已结算 ⇒ 等待态必须一起摘掉(留着就是把已发生的事写成没发生)
        if (terminalInteractionsRef.current[evt.terminalId]) {
          const next = { ...terminalInteractionsRef.current }
          delete next[evt.terminalId]
          writeTerminalInteractions(next)
        }
        updateAssistantMessage(
          (m) => ({
            ...m,
            terminalTasks: (m.terminalTasks ?? []).map((task) =>
              task.id === evt.terminalId
                ? {
                    ...task,
                    status: evt.status,
                    // 取更长者(web terminal-section 同一口径):整帧 output 截 8000,
                    // 流期累计的尾部不能被短整帧吃掉
                    output: pickTerminalEndOutput(evt.output, task.output),
                    // 缺省不覆盖:后端只在真截断时带 truncated,历史值要留住
                    truncated: evt.truncated ?? task.truncated,
                    totalChars: evt.totalChars ?? task.totalChars,
                    exitCode: evt.exitCode,
                    endedAt: evt.endedAt,
                    durationMs: evt.durationMs,
                  }
                : task,
            ),
          }),
          evt.messageId,
        )
      },
      // D39/D108 上游重试交代(第 48 轮):api-client 有通道,端内不注册就是静默丢帧。
      // 整体替换为最近一次(attempt 递增),与 web 同一口径。
      // 2026-11-13:记忆更新交代,走既有 notice 条(与 onCompaction 同出口)。
      // 2026-11-13:AI 主动提问帧。后端是**阻塞式**:流挂着等答复,
      // 不答就等到 timeout 收场。此前本端 0 命中 ⇒ AI 想问用户时侧栏毫无动静。
      onQuestion: (q) => {
        setPendingQuestion((prev) => (prev?.questionId === q.questionId ? prev : q))
        setQuestionSelected([])
        setQuestionCustom('')
      },
      // 提问结算:服务端在 answered / timeout / withdrawn / interrupted 四态都会发。
      // 按 questionId **精确**清理 —— 无条件置 null 会把"另一条更新的提问"误清掉。
      onQuestionResolved: (resolved) => {
        setPendingQuestion((prev) =>
          prev && prev.questionId === resolved.questionId ? null : prev,
        )
      },
      onMemoryUpdates: (evt) => {
        if (evt.items.length === 0) return
        setNotice(t('ai.stream.memoryRemembered', { n: evt.items.length }))
      },
      onRetryScheduled: (evt) => {
        updateAssistantMessage(
          (m) => ({
            ...m,
            retryNotice: {
              attempt: evt.attempt,
              maxRetries: evt.maxRetries,
              retryInMs: evt.retryInMs,
              ...(typeof evt.httpStatus === 'number' ? { httpStatus: evt.httpStatus } : {}),
            },
          }),
          evt.messageId,
        )
      },
      // 差距①第 ③④ 腿(2026-11-13):发送准入回执。
      //
      // 为什么必须真上屏:台账 `no-admission-receipt-chain` 明确记着「回执落进没人读的内存键
      // = 本分组要防的复发形态」。本端有现成出口 `setNotice`(消息内提示,与 onCompaction /
      // onRetryScheduled 同族),回执是它的天然同类。
      //
      // 只对**有信息量**的档位提示:accepted 与"我发出去了"同义反复(用户已看到消息上屏),
      // 再报一次是噪音;queued/rejected/duplicate 才是服务端新增的信息。
      //
      // ⚠️ accepted 虽不出新提示,但**必须清掉 queued 留下的那条**(2026-11-13 修):
      // 后端在排队回合被晋升时会再发一帧 `admission{disposition:'accepted', queuedTurnId}`
      // (llm.py 现读)。旧实现在 accepted 处直接 return ⇒ `setNotice` 写进去的"已排队"
      // **永久留在消息上**(setNotice 是持久态,不像 toast 会自己消失),用户看着"已排队"
      // 而回答早在跑 —— 比不显示更糟,它制造错误的等待预期。
      // 配对凭据:`queuedTurnId` 两帧同值(共享层 send-admission.ts 定义为"排队项标识,
      // 供队列面板后续插队/撤回")。
      onSendAdmissionReceipt: (receipt) => {
        if (receipt.disposition === 'accepted') {
          // 晋升:只清本端记下的那条排队提示,不误伤 onCompaction 等其它 notice
          const qid = receipt.queuedTurnId
          if (qid && queuedNoticeRef.current === qid) {
            setNotice('')
            queuedNoticeRef.current = null
          }
          return
        }
        const key = `streamErrors.admission.${receipt.disposition}`
        const label = t(key)
        let text = label === key ? receipt.disposition : label
        // queued 档带位次时补一句「前面还有 N 位」(ahead=0 表示下一位)。
        // 缺席 = 服务端没量到,**不当成 0**:把"没量到"渲染成"下一位"是替服务端编造事实。
        if (receipt.disposition === 'queued' && typeof receipt.ahead === 'number') {
          text = `${text} · ${t('chat.admissionAhead', { n: receipt.ahead })}`
        }
        setNotice(text)
        // 记下"当前这条 notice 是排队提示",供晋升时判断能不能清
        queuedNoticeRef.current =
          receipt.disposition === 'queued' ? (receipt.queuedTurnId ?? null) : null
      },
      // #11 引用溯源(第 52 轮):端内枚举式合并,不显式写 citations 就等于静默丢帧
      onCitations: (evt) => {
        updateAssistantMessage((m) => {
          const existing = m.citations ?? []
          const incoming = (evt.citations ?? []).map((x) => ({
            source: x.source,
            label: x.label,
            ...(typeof x.url === 'string' ? { url: x.url } : {}),
          }))
          const next = [...existing]
          for (const item of incoming) {
            if (next.some((x) => x.source === item.source && x.label === item.label)) continue
            next.push(item)
          }
          return { ...m, citations: next }
        }, evt.messageId)
      },
      onInjectionApplied: (evt) => {
        // D34 跨端(第 43 轮):api-client 已有通道,端内必须显式承接 ——
        // extension 的消息更新是枚举式合并,不写字段就等于静默丢弃。
        // 按 kind+collapsed 去重(重连补发不得出现重复行),与 web #26 citations 同口径。
        updateAssistantMessage((m) => {
          const existing = m.injections ?? []
          if (existing.some((x) => x.kind === evt.kind && x.collapsed === evt.collapsed)) {
            return m
          }
          return {
            ...m,
            injections: [
              ...existing,
              {
                kind: evt.kind,
                collapsed: evt.collapsed,
                ...(evt.fullText ? { fullText: evt.fullText } : {}),
                ...(typeof evt.count === 'number' ? { count: evt.count } : {}),
              },
            ],
          }
        }, evt.messageId)
      },
      // D106(2026-09-24):steer 交代帧 —— 中途引导注入确认,同枚举式合并纪律,
      // 逐字段显式承接,空文本防御,单消息 8 条封顶(对齐后端 _STEER_QUEUE_LIMIT)。
      onSteer: (evt) => {
        if (evt.phase !== 'injected') return
        const text = evt.text.trim()
        if (!text) return
        updateAssistantMessage((m) => {
          const existing = m.steerNotices ?? []
          if (existing.length >= STEER_NOTICE_MAX) return m
          return {
            ...m,
            steerNotices: [
              ...existing,
              {
                phase: evt.phase,
                text,
                ...(evt.timestamp ? { timestamp: evt.timestamp } : {}),
              },
            ],
          }
        }, evt.messageId)
      },
    }
    try {
      await streamChat(opts)
    } catch (err) {
      window.clearTimeout(timeoutId)
      // 票 G-53:换档终止(与 D38「打断并执行」)走的都是 controller.abort() ⇒ 这条 catch。
      // 照 web `use-chat/send-message.ts` 的 AbortError 静默分支:用户自己按下的停止不是"请求失败",
      // 报错条会把主动终止演成错误、还附赠一个必然撞同一轮的「重试上一条」按钮;
      // 只有 15s 首字超时那种"系统替用户中止"才必须如实交代。
      // 「这一轮是被中止的」不能只按**错误形态**反推:`isAbortError`(`client.ts`)在宿主有 DOMException 时
      // 要求 `err instanceof DOMException`,而同一份 `createAbortError()` 在宿主没有 DOMException 时
      // 兜底成的就是「普通 Error + name=AbortError」(见其尾注)—— 两半只在"宿主恰好没有 DOMException"
      // 时才互相咬合。本票用例实测到的正是分叉的那一格:DOMException 在位、中止却按普通 Error 交出 ⇒
      // `isAbortError` 判假 ⇒ 换档终止被写成「网络连接失败,请检查网络后重试」,并带出一个必然撞同一轮的
      // 「重试上一条」。而本轮究竟是不是被本地终止的,ChatPage 手里就握着那个 controller:
      // `controller.signal.aborted` 是直证,不必反推错误长什么样;超时那一格仍由 abortedByTimeout 如实交代。
      const terminatedLocally = isAbortError(err) || controller.signal.aborted
      if (!terminatedLocally || abortedByTimeout) {
        setError(formatSSEError(err).message)
      }
      setStreaming(false)
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      // 流一结束就收回横幅:后端这时要么已按超时判"未批准",要么会话注册表已销毁,
      // 再点一次等于把决策发往一个不存在的轮次(屏幕上却是一片"已经处理过"的安静)。
      setPendingApproval(null)
      // D151 同一理由收回「等待输入」那一行:待决项已随本轮结束销毁,
      // 再留着就是给用户一个点了必然失败的把手(失败还表现为"网络正常、服务端说没有这条")。
      writeTerminalInteractions({})
    }
  }

  /**
   * 提交提问答复(2026-11-13 立)。
   *
   * 三种归宿,判据全部来自共享层 `interpretQuestionResponse`(端内不复制):
   *  - `blocking`:服务端认下这一问 ⇒ 只关卡片,**不发起新一轮**(流会自动续跑)
   *  - `legacy`:404 或旧服务端 ⇒ 回退旧链路:把答案当**普通消息**发出去
   *  - `failed`:网络/5xx ⇒ 给可重试提示,卡片保留(用户不必重输)
   *
   * 撤回同样走这个端点 —— 服务端据此把这一问标 withdrawn 并让流收场,
   * 比"前端自己把卡片藏了"正确:藏卡片不会让挂着的流知道你已经不想答。
   */
  const submitQuestion = async (action: 'answer' | 'withdraw') => {
    const q = pendingQuestion
    if (!q) return
    if (
      !canSubmitQuestionAnswer({
        action,
        selectedOptionIds: questionSelected,
        customText: questionCustom,
        submitting: questionSubmitting,
      })
    )
      return

    const payload = {
      questionId: q.questionId,
      action,
      selectedOptionIds: questionSelected,
      customText: questionCustom,
    }
    // 撤回时先关卡片:即便网络失败,用户已明确表示不想答,不该被卡在原地
    if (action === 'withdraw') {
      setPendingQuestion(null)
      setQuestionSelected([])
      setQuestionCustom('')
    }
    const cid = conversationId
    if (!cid) {
      // 无会话主键 ⇒ 端点寻址不了。撤回已在上面处理,作答只能如实提示
      setNotice(t('chat.questionNoSession'))
      return
    }
    setQuestionSubmitting(true)
    try {
      // 走 api-client 出口(自动带凭据与 401 续期),不在宿主裸 fetch;返回分型同 web
      const result = await fetchApi<unknown>(
        `${DEFAULT_AI_SERVICE_URL}${questionResponsePath(cid)}`,
        {
          method: 'POST',
          body: JSON.stringify({
            questionId: payload.questionId,
            action: payload.action,
            selectedOptionIds: payload.selectedOptionIds,
            ...(payload.customText ? { customText: payload.customText } : {}),
          }),
        },
      )
      const outcome = result.success
        ? interpretQuestionResponse(result.status, result.data)
        : result.status === 404
          ? { kind: 'legacy' as const }
          : { kind: 'failed' as const, message: result.error }
      if (outcome.kind === 'blocking') {
        // 服务端认下 ⇒ 只关卡片。流会自己续跑,不能再发一轮
        setPendingQuestion(null)
        setQuestionSelected([])
        setQuestionCustom('')
      } else if (outcome.kind === 'legacy') {
        // 旧链路:把答案当普通消息发出去(与 web 的 sendLegacyAnswer 同语义)
        const text = buildLegacyAnswerText(q, payload)
        setPendingQuestion(null)
        setQuestionSelected([])
        setQuestionCustom('')
        if (text) await onSend(text)
      } else {
        setNotice(t('chat.questionFailed'))
      }
    } catch {
      setNotice(t('chat.questionFailed'))
    } finally {
      setQuestionSubmitting(false)
    }
  }
  // 桥接:供卡片事件调用(定义在 onSend 之后,避免 TDZ)
  submitQuestionRef.current = (action) => void submitQuestion(action)

  // D38 ① 每轮渲染刷新发送句柄,drain effect 不得闭包持有过期 onSend(messages/model 会变)
  useEffect(() => {
    sendRef.current = onSend
  })

  // D38 ② 流结束后按队列顺序放行队首(W27 出队语义:队首恒为 queue[0],无第三种选择逻辑)。
  // 「重排后发送顺序」硬指标:seed[a,b,c] → reorder(2,0) → 依次放行得 c,a,b。
  useEffect(() => {
    if (streaming || queuedItems.length === 0) return
    const head = queuedItems[0]
    if (!head) return
    setQueuedItems((cur) => cur.slice(1))
    void sendRef.current(head.text)
  }, [streaming, queuedItems])

  // D38 ③ 五动词派发(许可门全部在共享判定层,见 ext-queue-ops):
  const handleReorder = (fromIndex: number, toIndex: number) => {
    setQueuedItems((cur) => [...extReorderQueue(cur, fromIndex, toIndex)])
  }
  const handleUndo = (id: string) => {
    setQueuedItems((cur) => [...extRemoveQueueItem(cur, id)])
  }
  const handleEdit = (id: string, text: string) => {
    setQueuedItems((cur) => [...extEditQueueItem(cur, id, text)])
  }
  const handleInterruptAndRun = () => {
    const plan = extInterruptRunPlan(queueFacts(), queuedItems[0]?.id ?? null)
    if (!plan.allowed) return
    if (plan.stopFirst) {
      // 停当前流即由 drain effect 放行 queue[0](= plan.thenRun),队首语义一行不动
      abortRef.current?.abort()
      return
    }
    if (plan.thenRun) {
      const head = queuedItems[0]
      if (!head) return
      setQueuedItems((cur) => cur.slice(1))
      void onSend(head.text)
    }
  }
  // setMode 是用户偏好,恒可切(许可判定 interactionAllowed('setMode') 即此语义)
  const handleModeChange = (next: FollowUpMode) => setFollowUpMode(next)

  const lastMessageId = messages[messages.length - 1]?.id
  // G-152:仅在有错误时找可重发的用户原文;没有就返回空串 → 界面不给按钮
  const retryText = pickRetryTarget(messages, error !== '')
  // 任务状态条数据源:最后一条带 planSteps 的 assistant 消息(消息级权威快照)
  const taskMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i]
      if (m && m.role === 'assistant' && (m.planSteps?.length ?? 0) > 0) return m
    }
    return undefined
  }, [messages])
  const taskStreaming = streaming && taskMessage?.id === lastMessageId

  /**
   * 审批决策回传(票㉑)。三条都是刻意的:
   *  - 缺 `sessionId` 就不发 —— 端点按会话寻址,发错会话等于把决策落到别人的轮次上;
   *  - **成功才收起横幅**:回传失败时后端仍在等,横幅留着才有重试的机会,
   *    收掉就等于"用户点了允许、AI 那边永远等超时"(§5e 失败必须响同一禁令);
   *    - 报错文本用 formatSSEError 的技术消息(与流错误同一出口),不新增界面文案键。
   */
  const resolveApproval = async (decision: 'approve' | 'reject', scope?: 'once' | 'session') => {
    const evt = pendingApproval
    if (!evt?.sessionId) return
    try {
      await postToolApprovalResponse({
        sessionId: evt.sessionId,
        approvalId: evt.approvalId,
        decision,
        scope,
      })
      setPendingApproval(null)
    } catch (err) {
      setError(formatSSEError(err).message)
    }
  }

  /**
   * D151:把用户在那一行里键入的内容送回正在等待的子进程。四条都是刻意的:
   *  - **读 ack**:服务端对「没这条」与「不是你的」回 HTTP 200 + `{ok:false}`(不给存在性
   *    预言机),所以 `resp.ok` 不是判据 —— 只看它会把「没送到」演成「送到了」(与审批同一课);
   *  - 缺 `sessionId` 就不发:端点按会话寻址,猜一个地址发过去等于把这一行送到别人的轮次上,
   *    表现却是"点了没反应",所以宁可直接落失败态;
   *  - 失败**只写布尔**、不清输入框:用户不必重打那一行,而报错文本一律不取 error.message
   *    (api-client 的消息里带 session/terminal 标识,而界面只需要"这次没送出去");
   *  - 提交中挡第二次:一帧只许送一行,重复提交会往同一个子进程喂两行。
   */
  const submitTerminalInput = (terminalId: string, text: string): void => {
    const entry = terminalInteractionsRef.current[terminalId]
    if (!entry || entry.submitting) return
    if (!entry.sessionId) {
      writeTerminalInteractions({
        ...terminalInteractionsRef.current,
        [terminalId]: { ...entry, failed: true },
      })
      return
    }
    writeTerminalInteractions({
      ...terminalInteractionsRef.current,
      [terminalId]: { ...entry, submitting: true, failed: false },
    })
    void postTerminalInput(entry.sessionId, { terminalId, text })
      .then((ack) => {
        const cur = terminalInteractionsRef.current
        if (!(terminalId in cur)) return // 等待态已被 terminal_end / 收轮清掉:不复活它
        writeTerminalInteractions(
          ack.ok
            ? (() => {
                const next = { ...cur }
                delete next[terminalId]
                return next
              })()
            : { ...cur, [terminalId]: { ...cur[terminalId]!, submitting: false, failed: true } },
        )
      })
      .catch(() => {
        const cur = terminalInteractionsRef.current
        if (!(terminalId in cur)) return
        writeTerminalInteractions({
          ...cur,
          [terminalId]: { ...cur[terminalId]!, submitting: false, failed: true },
        })
      })
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between pb-2">
        <h3 className="m-0 text-sm font-semibold">{t('chat.title')}</h3>
        {/* 票㉑:工作区句柄是委托执行面的前提,入口挂在标题行,与模型选择同一档 */}
        <WorkspacePicker />
        <Button
          type="button"
          variant="link"
          size="sm"
          onClick={onLogout}
        >
          {t('chat.exit')}
        </Button>
      </div>
      <div className="flex items-center gap-1 pb-2">
        {/* 票 68 / G-53:流式中**不再禁用**档位选择(旧写法把该选择器绑在在途旗上禁用,让用户只能等
            本轮自己跑完、或先去点停止再换)。换档由上面的 effect 终止当前这一轮;新档位对下一条消息生效,
            本轮不自动用新模型重发(机主定档)。 */}
        <ModelBrandIcon
          id={models.find((m) => m.id === model)?.id ?? model}
          name={models.find((m) => m.id === model)?.name ?? model}
          provider={models.find((m) => m.id === model)?.provider}
          bareModel={models.find((m) => m.id === model)?.bare_model}
        />
        <NativeSelect
          className="min-w-0 flex-1 text-xs text-foreground px-2 py-1 border border-line-container rounded-md bg-card cursor-pointer transition-colors hover:border-line-container focus:border-line-container h-auto"
          value={model}
          onChange={(e) => {
            const next = e.target.value
            const picked = models.find((m) => m.id === next)
            setModel(next)
            setModelChannel(picked?.channel === 'pool' ? 'pool' : 'platform')
            if (picked?.channel === 'pool' && picked.pool_scope) setPoolScope(picked.pool_scope)
          }}
          aria-label={t('chat.selectModel')}
        >
          {models.length === 0 ? (
            <option value="auto">{t('chat.modelAutoDescription')}</option>
          ) : null}
          {split.primary.map((m) => (
            <option key={m.id} value={m.id}>
              {publicModelLabel(m.name || m.id)}
            </option>
          ))}
          {split.archived.map((g) => (
            <optgroup
              key={g.category}
              label={`${historyLabel(locale)} · ${categoryLabel(g.category, locale)}`}
            >
              {g.items.map((m) => (
                <option key={m.id} value={m.id}>
                  {publicModelLabel(m.name || m.id)}
                </option>
              ))}
            </optgroup>
          ))}
        </NativeSelect>
        <div
          role="radiogroup"
          aria-label={t('chat.modelSource')}
          aria-hidden={!isAdmin}
          style={{ display: isAdmin ? undefined : 'none' }}
          className={`inline-flex shrink-0 items-center rounded-md bg-muted p-0.5 ${isAdmin ? '' : 'hidden'}`}
        >
          <Button
            size="xs"
            variant="ghost"
            type="button"
            role="radio"
            aria-checked={poolScope === 'personal'}
            disabled={!personalAvailable}
            onClick={() => handlePoolScopeChange('personal')}
            className={`${
              poolScope === 'personal'
                ? 'bg-card text-foreground font-medium hover:bg-card hover:text-foreground'
                : 'bg-transparent text-muted-foreground hover:bg-transparent hover:text-foreground'
            } ${personalAvailable ? 'cursor-pointer' : 'opacity-40 cursor-not-allowed'}`}
          >
            {t('chat.poolScopePersonal')}
          </Button>
          <Button
            size="xs"
            variant="ghost"
            type="button"
            role="radio"
            aria-checked={poolScope === 'ops'}
            onClick={() => handlePoolScopeChange('ops')}
            className={`${
              poolScope === 'ops'
                ? 'bg-card text-foreground font-medium hover:bg-card hover:text-foreground'
                : 'bg-transparent text-muted-foreground hover:bg-transparent hover:text-foreground'
            } cursor-pointer`}
          >
            {t('chat.poolScopePlatformOps')}
          </Button>
        </div>
      </div>
      <div
        className="flex-1 overflow-auto p-3 md:p-4 flex flex-col gap-2"
        ref={scrollRef}
        data-testid="chat-list"
      >
        {messages.length === 0 ? (
          <div className="text-center text-muted-foreground py-8 px-4 text-sm">
            {t('chat.emptyHint')}
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col max-w-[85%] md:max-w-[75%] lg:max-w-[70%] ${m.role === 'user' ? 'self-end' : ''}`}
            >
              <div
                className={`px-2.5 py-2 rounded-lg text-sm break-words leading-relaxed ${m.role === 'user' ? 'bg-cta text-cta-foreground whitespace-pre-wrap' : 'bg-muted text-foreground'}`}
              >
                {m.role === 'user' ? (
                  m.content
                ) : (
                  // W6:assistant 消息改为结构化渲染(轻量 Markdown + 推理/工具/计划/终端/子代理),
                  // 数据归一化由共享纯函数 @ihui/shared buildRenderModel 提供
                  <MessageContent
                    message={m}
                    streaming={streaming && m.id === lastMessageId}
                    terminalInteractions={terminalInteractions}
                    onTerminalInputSubmit={submitTerminalInput}
                  />
                )}
              </div>
              {/* 分叉入口(2026-09-25):仅对**已落库的 AI 回复**给出 —— 判据见 chat-branch-utils */}
              {branchTargetServerId(m, serverIds, { streaming }) ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="mt-1 self-start"
                  disabled={branching}
                  data-testid="branch-from-here"
                  onClick={() => void onBranch(m.id)}
                >
                  <GitBranch className="h-3 w-3" aria-hidden />
                  {t('chat.branchFromHere')}
                </Button>
              ) : null}
            </div>
          ))
        )}
      </div>
      {/* AI 主动提问卡(2026-11-13):阻塞式,不答则流挂到超时 */}
      {pendingQuestion ? (
        <QuestionCard
          model={{ question: pendingQuestion, sessionId: conversationId ?? undefined }}
          selectedOptionIds={questionSelected}
          customText={questionCustom}
          submitting={questionSubmitting}
          onToggleOption={(id) =>
            setQuestionSelected((prev) =>
              toggleOptionSelection(prev, id, pendingQuestion.allowMultiple),
            )
          }
          onCustomTextChange={setQuestionCustom}
          onSubmit={() => submitQuestionRef.current?.('answer')}
          onWithdraw={() => submitQuestionRef.current?.('withdraw')}
        />
      ) : null}
      {notice ? (
        <div className="bg-muted-soft text-primary px-2.5 py-2 rounded-md border border-line-selected my-2 text-xs">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="bg-destructive-soft text-destructive px-2.5 py-2 rounded-md border border-line-danger my-2 text-xs">
          {error}
          {/* G-152(WorkBuddy 一手对齐):错误必须带**动作**,只说"请稍后重试"等于让用户自己重打 */}
          {retryText ? (
            <Button
              size="xs"
              variant="link"
              type="button"
              data-testid="retry-last-turn"
              className="ml-2 text-destructive hover:text-destructive"
              onClick={() => {
                setError('')
                void onSend(retryText)
              }}
            >
              {t('chat.retryMessage')}
            </Button>
          ) : null}
        </div>
      ) : null}
      {/* 任务进度常驻状态条:plan_updated 驱动,流式时随事件自动刷新,空闲时零占位。
          taskStreaming 门控:新一轮流式开始时上一轮残留 planSteps 不得再当活动态转圈 */}
      <TaskStatusBar
        planSteps={taskMessage?.planSteps ?? []}
        toolCalls={taskMessage?.toolCalls}
        terminalTasks={taskMessage?.terminalTasks}
        isStreaming={taskStreaming}
      />
      {/* D38 排队交互条:仅当队列非空渲染(撤回/编辑在空队上无可操作对象,许可门自然不可达);
          五动词的许可判定在 QueueBar 内经共享层派发,宿主只接数组变换与打断计划 */}
      {queuedItems.length > 0 ? (
        <div className="px-2.5 pt-2">
          <QueueBar
            items={queuedItems}
            streaming={streaming}
            runtimeSupportsInterjection={EXT_RUNTIME_SUPPORTS_INTERJECTION}
            mode={followUpMode}
            onModeChange={handleModeChange}
            onReorder={handleReorder}
            onUndo={handleUndo}
            onEdit={handleEdit}
            onInterruptAndRun={handleInterruptAndRun}
          />
        </div>
      ) : null}
      {/* V3 #58 同族:高危工具执行前的审批横幅;pendingApproval 为空时组件自身返回 null */}
      <ToolApprovalBanner event={pendingApproval} onResolve={resolveApproval} />
      {/* 页面感知(2026-12-05):插件知道你在看哪个网页,点击把标题+来源写进输入框 */}
      <PageContextBar onPick={(prompt) => setInput(prompt)} />
      <form
        className="flex gap-1.5 px-2.5 py-2 bg-card"
        onSubmit={(e) => {
          e.preventDefault()
          const text = input.trim()
          if (!text) return
          if (streaming) {
            // D38 运行中输入 = 入队(steer 偏好经 effectiveMode 诚实降级为 queue,
            // 降级句由 QueueBar 显式渲染;插话注入需能力协商生产者,未接入前不伪造通道)
            setInput('')
            queueSeqRef.current += 1
            const now = Date.now()
            setQueuedItems((cur) => [
              ...cur,
              { id: `q-${now}-${queueSeqRef.current}`, text, createdAt: now },
            ])
            return
          }
          void onSend()
        }}
      >
        <Input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t('chat.inputPlaceholder')}
        />
        <VoiceInput
          onTranscript={(text) => {
            setInput((prev) => (prev && !prev.endsWith(' ') ? `${prev} ${text}` : `${prev}${text}`))
          }}
        />
        <Button type="submit" variant="send" size="sm" disabled={!input.trim()}>
          <Send className="h-3.5 w-3.5" aria-hidden />
          {t('chat.send')}
        </Button>
      </form>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

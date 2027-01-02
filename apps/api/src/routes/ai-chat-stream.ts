// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { finiteNumberOrNull as numberOrNull } from '@ihui/shared/utils/number-guard'
import { asRecord } from '@ihui/shared/utils/record-guard'
import { asNonEmptyString } from '@ihui/shared/utils/trim-string'
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import {
  PERMISSION_MODE_WIRE_VALUES,
  REASONING_EFFORT_VALUES,
  // 79 号票(2026-10-18 立):权限双轴两轴的封闭值域。清单从注册表派生
  // (G-164:路由不得再抄第二份字面量,`packages/types/permission-axis.ts` 是唯一定义处)。
  SANDBOX_MODES,
  APPROVAL_POLICIES,
  type SandboxModeId,
  type ApprovalPolicyId,
  type ReasoningEffort,
  type ChatSyncTerminalReason,
  type PlanStep,
  type TerminalTask,
  type ToolCall,
  type CitationEntry,
  repairMessages,
} from '@ihui/types'
import {
  compressContextIfNeeded,
  estimateMessagesTokens,
  CONTEXT_BUDGET_THRESHOLD,
  type ChatMessage,
} from '@ihui/context-compaction'
import { checkAuth } from '../plugins/auth.js'
import { buildPrincipal } from '../plugins/principal.js'
import { db } from '../db/index.js'
import { aiModelConfig, aiModelConfigModels } from '@ihui/database'
import { and, eq, inArray, isNull } from 'drizzle-orm'
import {
  isNonPaidProviderCode,
  isPaidModelBlockedForChat,
  mergePlatformDirectPaidChannels,
} from '../services/ai-paid-channel-policy.js'
import { mintPaidChannelConsentToken } from '../services/ai-paid-channel-consent-token.js'
import { mapUpstreamOutbound, UPSTREAM_AUTH_FAILED_MESSAGE } from '../errors/upstream-status.js'
import { ErrorCode } from '../errors/codes.js'
import { requireAdmin } from '../plugins/require-permission.js'
import { error, success } from '../utils/response.js'
import { config } from '../config/index.js'
import { buildSseCorsHeaders } from '../plugins/cors-origin.js'
import {
  createMessage,
  findConversationById,
  findRecentUserAttachmentMessages,
  patchConversationMetadata,
  replaceMessages,
  setConversationAdditionalDirectories,
  listConversationIdsForUser,
  deleteAllConversations,
} from '../db/chat-queries.js'
// F-300(2026-11-13):绑定时刻落 {messageId, mode, workspacePath} —— 路径过登记根
// realpath 归一、档位取服务端权限行,回调只按 messageId 读(不再读会话级 workspacePath)。
import { bindMessagePermissionStamp } from '../services/message-permission-stamp.js'
import { aiServiceFetch, aiServiceFetchStream } from '../utils/ai-service-fetch.js'
import {
  ensureLlmPointsBalance,
  readMaxCompletionTokens,
  settleLlmPointsUsage,
} from '../services/ai-points-billing.js'
// G-998168 票5:首帧耗时分段归因 —— 所有计时一律走 elapsed-ms 唯一出口(格②),
// 裸 performance.now() 差值在端内是判红项。
import { startStopwatch, type ElapsedSample } from '../utils/elapsed-ms.js'
import {
  generateSemanticSummary,
  getCachedSemanticSummary,
  primeSemanticSummary,
} from '../utils/semantic-summary.js'
import { persistMessageArchive } from '../utils/conversation-archive.js'
import { loadRepoWikiContext } from '../services/repo-wiki-context.js'
import { clampKnowledgeBlock, loadKnowledgeContext } from '../services/knowledge-chat-context.js'
import {
  buildChatAttachmentContext,
  collectPersistedAttachments,
  MAX_CONVERSATION_ATTACHMENT_MESSAGES,
} from '../services/chat-attachment-context.js'
// G6 企业治理面(2026-10-30 立):模型准入检查点(ORG_POLICIES_ENABLED 关=直通,行为逐字节不变)
import { guardModelAdmission } from '../services/org-policy-service.js'
// 2026-12-02 统一入口:号池通道由服务端判定,执行腿走 relay 转发器(SSE 直吐)
import { isPoolChatModel } from '../services/pool-model-routing-server.js'
import { canonicalPoolPublicModelId } from '../services/pool-model-identity.js'
import { resolveAutoChatRouteLive, resolvePoolModelFallback } from '../services/chat-auto-resolve.js'
import {
  readPromptOverhead,
  rememberPromptOverheadEwma,
  streamPoolChat,
} from '../services/pool-chat-stream.js'
import { buildPoolUsageDetail, persistPoolAssistantMessage } from '../services/pool-chat-persist.js'
import { extractAiMarkingCommand } from '../services/ai-marking-chat-command.js'
import { attachUsageCostSnapshot } from '../services/usage-cost-snapshot.js'
import { probeAccountPoolCapacity } from '../services/relay-account-forwarder.js'
import { poolAnswerBillingReference, poolChatBillingReference } from './pool-billing-reference.js'
// 批次 3(2026-11-06):预算停止 / 上下文账本 / 压缩边界的落库出口。
// 写入函数自带 try/catch 且一律 fire-and-forget —— 账本写失败只进日志,绝不中断转发。
import {
  recordBudgetStop,
  recordCompactionBoundary,
  recordContextLedger,
} from '../services/chat-ledger-store.js'
import type { CompactBoundary, ContextLedger } from '@ihui/shared'
import {
  abortConversationStreams,
  createSession,
  detachOnClose,
  emitEvent,
  emitNamedEvent,
  emitUpstreamLine,
  findSession,
  finishSession,
  getReplayEvents,
  startHeartbeat,
  takeoverStream,
  waitForReplayHeadroom,
} from '../utils/sse-stream-registry.js'
import { getReplayWindowStatus, isStreamActive } from '../utils/sse-replay-buffer.js'
import { appendElementPackFrame } from '../db/element-pack-queries.js'
import { notifyUser } from '../services/business-notify.js'
import { buildAiQuestionNotification } from '../services/business-notification-catalog.js'
// 票71 剩余缺口①:广播入参类型取 ws-broadcast 的发射契约(单源,不另抄形状)。
// import type 编译后擦除 ⇒ 路由不因类型依赖把插件运行时(ioredis/rooms)拉进本模块。
import type {
  ChatMessageCreatedBroadcastInput,
  ChatMessagePatchedBroadcastInput,
} from '../plugins/ws-broadcast.js'
// D64⑤:subagent 帧族收窄的唯一实现(与 sse-parse 的消费收窄同源)
import { collectElementPackFrame } from '@ihui/shared/chat'

// P3-1 SSE 流式对话实时指标(admin 调试用,不直接进 Prometheus;Prometheus 抓取由 business-metrics.ts 负责)
const sseMetrics = {
  timeouts: 0, // SSE 服务端超时次数(5min 兜底超时触发)
  rateLimitHits: 0, // rateLimit 拦截次数(fastify-rate-limit 内部处理,本计数器暂不递增)
  budgetRejects: 0, // 预算校验拦截次数
  retryAfterSent: 0, // Retry-After header 下发次数
  upstreamErrors: 0, // 上游 ai-service 错误次数
}

/**
 * 票 B02 生产端终态切片(2026-10-26):上游 done 帧的 `finishReason` → 契约终态 reason。
 *
 * 只做**闭集内的映射**:length 家族折成 `length`、content_filter 折成 `content_filter`;
 * 其余(含 tool_calls —— 工具循环后仍有最终答复)折叠为 `stop`。闭集外的值不臆造异常:
 * 缺证据时按正常收尾处理,与"没判绝不写成判过"同向(不把未知谎报成 error)。
 */
function terminalReasonFromFinishReason(finishReason: string | undefined): ChatSyncTerminalReason {
  if (
    finishReason === 'length' ||
    finishReason === 'max_tokens' ||
    finishReason === 'max_output_tokens' ||
    finishReason === 'model_context_window_exceeded'
  ) {
    return 'length'
  }
  if (finishReason === 'content_filter') return 'content_filter'
  return 'stop'
}

/**
 * 票71 剩余缺口①(2026-10-31 立):SSE 生成腿的 chat-sync 帧发射器。
 *
 * 背景(docs/chat-sync-contract.md §7 第 4 项"残留"):终态帧已在 `finally` 发出,但
 * created/patched 从未在这条腿上产生 —— 助手消息要等 ai-callback-worker 落库才进历史,
 * 账本通常无行 ⇒ 终态 rev 常为 0,多端在生成期间看不到任何进展,错过终态只能靠 resync 自愈。
 *
 * 三条设计判据(不许漂):
 *  1. **帧形状只来自 @ihui/types 的构造器**:本文件不手拼帧、不写第二份帧名/字段常量;
 *     广播入口复用 ws-broadcast 的三枚装饰器(rev 分配仍由载体唯一负责)。
 *  2. **只报全量 snapshot,不报 delta**:snapshot 自包含(契约 §2 第 3 条),丢一帧由下一帧
 *     直接覆盖,不需要端侧缓存重投;delta 链一断就是 gap(而流未落库时 resync 拉不到快照)。
 *  3. **按字符阈值聚合,不用定时器**:每累计 `minChars` 个字符发一帧,流收尾 flush 尾巴。
 *     帧数 ≈ 内容长度/阈值,确定性可测;定时器会让"最后一帧"与终态帧的先后依赖调度。
 *
 * 生成端自己也会收到这些帧(广播按 userId 投递)。端侧的回声判定与"只推进内核面、
 * 不投影渲染面"在 `apps/web/src/stores/chat.ts` 的 applyChatSync 里(SSE 面是生成端的权威本)。
 */
export const CHAT_SYNC_STREAM_FRAME_MIN_CHARS = 64

interface ChatSyncStreamFrameEmitter {
  appendContent(delta: string): void
  appendReasoning(delta: string): void
  /**
   * 执行面帧(tool-call-start / tool-result / plan_updated / terminal_start / terminal_end)。
   * 只更新服务端权威快照并尽快广播;不认识/子代理帧直接忽略,不改转发主链。
   */
  appendExecutionFrame(frame: Record<string, unknown>): void
  /**
   * 冲掉未达阈值的尾巴并排空帧链。返回"已发帧全部落地"的 promise(永不 reject)——
   * 终态帧必须排在它之后(终态 rev = 链头)。
   */
  flush(): Promise<void>
}

function createChatSyncStreamFrameEmitter(input: {
  conversationId: string
  messageId: string
  memberUserIds: readonly string[]
  broadcastCreated: (input: ChatMessageCreatedBroadcastInput) => unknown
  broadcastPatched: (input: ChatMessagePatchedBroadcastInput) => Promise<unknown>
  minChars?: number
  /** 诊断出口(帧发射失败);不得反噬主链 —— 下一帧 snapshot 天然自愈 */
  onError?: (phase: 'created' | 'patched', err: unknown) => void
}): ChatSyncStreamFrameEmitter {
  const minChars = input.minChars ?? CHAT_SYNC_STREAM_FRAME_MIN_CHARS
  let content = ''
  let reasoning = ''
  let sentContent = ''
  let sentReasoning = ''
  let createdSent = false
  /** 执行面:服务端看到的工具卡/计划/终端(按帧增量维护,快照整表下发) */
  let toolCalls: ToolCall[] = []
  let planSteps: PlanStep[] = []
  let terminalTasks: TerminalTask[] = []
  /** 链上是否还有未发出的执行面变更 */
  let activityDirty = false
  /** 帧链:rev 分配是服务端账户,乱序发帧会把端侧 rev 链打乱 ⇒ 逐帧串行 */
  let chain: Promise<void> = Promise.resolve()

  const report = (phase: 'created' | 'patched', err: unknown): void => {
    try {
      input.onError?.(phase, err)
    } catch {
      /* 诊断出口自身抛错不得反噬主链 */
    }
  }

  const enqueueCreated = (): void => {
    if (createdSent) return
    createdSent = true
    chain = chain.then(async () => {
      try {
        await input.broadcastCreated({
          conversationId: input.conversationId,
          memberUserIds: input.memberUserIds,
          messageId: input.messageId,
          role: 'assistant',
          // 初面只声明"这条消息存在";内容由后续 snapshot 帧推进。空串不是缺省:
          // created 的载荷是完整初面,此刻服务端确实还没有内容。
          content: '',
        })
      } catch (err) {
        // 广播失败 ⇒ 允许下一个 delta 重试(否则端侧永远等不到可应用的行)
        createdSent = false
        report('created', err)
      }
    })
  }

  const pendingChars = (): number =>
    content.length - sentContent.length + (reasoning.length - sentReasoning.length)

  /** 执行面非空字段;空数组不下发,避免把"没有"写成"已清空"的歧义。 */
  const executionPayload = (): Pick<
    ChatMessagePatchedBroadcastInput,
    'toolCalls' | 'planSteps' | 'terminalTasks'
  > => ({
    ...(toolCalls.length > 0 ? { toolCalls } : {}),
    ...(planSteps.length > 0 ? { planSteps } : {}),
    ...(terminalTasks.length > 0 ? { terminalTasks } : {}),
  })

  const enqueuePatched = (): void => {
    const nextContent = content
    const nextReasoning = reasoning
    if (nextContent === sentContent && nextReasoning === sentReasoning) return
    chain = chain.then(async () => {
      // 排队期间已被上一帧覆盖(两次入队捕获同一快照)⇒ 消耗 rev 但不改内容是无意义帧
      if (nextContent === sentContent && nextReasoning === sentReasoning) return
      try {
        await input.broadcastPatched({
          conversationId: input.conversationId,
          memberUserIds: input.memberUserIds,
          messageId: input.messageId,
          kind: 'snapshot',
          content: nextContent,
          ...(nextReasoning.length > 0 ? { reasoning: nextReasoning } : {}),
          ...executionPayload(),
        })
        sentContent = nextContent
        sentReasoning = nextReasoning
      } catch (err) {
        // 不推进 sent* —— 下一帧仍带全量,自愈;若流已结束由 flush 的返回 promise 让调用方知情
        report('patched', err)
      }
    })
  }

  /**
   * 执行面变更单独发一帧 snapshot:工具/计划/终端可能在没有新正文时发生(start→result);
   * 若等正文阈值,手机端会一直看不到"工具已跑完/计划已更新"。
   */
  const enqueueActivitySnapshot = (): void => {
    if (!createdSent) enqueueCreated()
    activityDirty = true
    chain = chain.then(async () => {
      if (!activityDirty) return
      activityDirty = false
      try {
        await input.broadcastPatched({
          conversationId: input.conversationId,
          memberUserIds: input.memberUserIds,
          messageId: input.messageId,
          kind: 'snapshot',
          content,
          ...(reasoning.length > 0 ? { reasoning } : {}),
          ...executionPayload(),
        })
      } catch (err) {
        // 下一帧仍带全量,自愈;不把 activityDirty 卡死在 true(否则每个后续正文帧都重发)
        activityDirty = true
        report('patched', err)
      }
    })
  }

  const maybeSend = (): void => {
    if (!createdSent) enqueueCreated()
    if (pendingChars() >= minChars) enqueuePatched()
  }

  return {
    appendContent(delta) {
      if (delta.length === 0) return
      content += delta
      maybeSend()
    },
    appendReasoning(delta) {
      if (delta.length === 0) return
      reasoning += delta
      maybeSend()
    },
    appendExecutionFrame(frame) {
      const changed = applyExecutionFrameToState(frame, {
        get: () => ({ toolCalls, planSteps, terminalTasks }),
        set: (next) => {
          toolCalls = next.toolCalls
          planSteps = next.planSteps
          terminalTasks = next.terminalTasks
        },
      })
      if (changed) enqueueActivitySnapshot()
    },
    flush() {
      if (!createdSent && (content.length > 0 || reasoning.length > 0)) enqueueCreated()
      enqueuePatched()
      // 执行面已变更但正文没有新尾巴 ⇒ 也要把最后一版执行面推出去
      if (activityDirty) enqueueActivitySnapshot()
      return chain
    },
  }
}

/** 将工具结果/入参按 JSON 预算截断:手机端只做展示,超长正文不该占满 WS 帧。 */
const CHAT_SYNC_ACTIVITY_VALUE_MAX_CHARS = 6000

function clampActivityValue(
  value: unknown,
  maxChars = CHAT_SYNC_ACTIVITY_VALUE_MAX_CHARS,
): unknown {
  if (value === undefined) return undefined
  try {
    const json = JSON.stringify(value)
    if (typeof json !== 'string' || json.length <= maxChars) return value
    return { truncated: true, preview: json.slice(0, maxChars) }
  } catch {
    return String(value).slice(0, maxChars)
  }
}


/**
 * 执行面帧的唯一折叠点(服务端侧):把 SSE 工具/计划/终端帧更新为可广播的全量快照。
 * 不认识或形状不全的帧返回 false —— 与正文采集同一纪律,采集失败不反噬转发主链。
 */
function applyExecutionFrameToState(
  frame: Record<string, unknown>,
  state: {
    get: () => { toolCalls: ToolCall[]; planSteps: PlanStep[]; terminalTasks: TerminalTask[] }
    set: (next: {
      toolCalls: ToolCall[]
      planSteps: PlanStep[]
      terminalTasks: TerminalTask[]
    }) => void
  },
): boolean {
  const current = state.get()
  const type = frame.type
  if (type === 'tool-call-start') {
    const id = asNonEmptyString(frame.toolCallId)
    const toolName = asNonEmptyString(frame.toolName)
    if (!id || !toolName) return false
    const call: ToolCall = {
      id,
      toolName,
      args: asRecord(frame.args) ?? {},
      status: 'running',
      ...(typeof frame.iteration === 'number' ? { iteration: frame.iteration } : {}),
      ...(asNonEmptyString(frame.serverSource)
        ? { serverSource: frame.serverSource as ToolCall['serverSource'] }
        : {}),
      ...(asNonEmptyString(frame.serverId) ? { serverId: asNonEmptyString(frame.serverId)! } : {}),
      ...(asNonEmptyString(frame.serverName)
        ? { serverName: asNonEmptyString(frame.serverName)! }
        : {}),
    }
    // 同 id 重发(重连/重放)按最后一次为准,不重复插两张卡
    state.set({
      ...current,
      toolCalls: [...current.toolCalls.filter((item) => item.id !== id), call],
    })
    return true
  }
  if (type === 'tool-result') {
    const id = asNonEmptyString(frame.toolCallId)
    if (!id) return false
    const toolName = asNonEmptyString(frame.toolName) ?? 'unknown'
    const isError = frame.isError === true
    const result = clampActivityValue(frame.result)
    const args = asRecord(frame.args)
    const existing = current.toolCalls.find((item) => item.id === id)
    const nextCall: ToolCall = {
      ...(existing ?? { id, toolName, args: args ?? {}, status: 'running' as const }),
      ...(existing ? {} : { args: args ?? {} }),
      ...(toolName !== 'unknown' ? { toolName } : {}),
      status: isError ? 'error' : 'success',
      ...(isError ? { isError: true } : {}),
      ...(result !== undefined ? { result } : {}),
      ...(args ? { args } : {}),
      ...(typeof frame.durationMs === 'number' ? { durationMs: frame.durationMs } : {}),
      ...(typeof frame.iteration === 'number' ? { iteration: frame.iteration } : {}),
      ...(frame.repeated === true ? { repeated: true } : {}),
      ...(asNonEmptyString(frame.image_url)
        ? { image_url: asNonEmptyString(frame.image_url)! }
        : {}),
      ...(asNonEmptyString(frame.audio_url)
        ? { audio_url: asNonEmptyString(frame.audio_url)! }
        : {}),
      ...(asNonEmptyString(frame.video_url)
        ? { video_url: asNonEmptyString(frame.video_url)! }
        : {}),
      ...(asNonEmptyString(frame.task_id) ? { task_id: asNonEmptyString(frame.task_id)! } : {}),
    }
    state.set({
      ...current,
      toolCalls: existing
        ? current.toolCalls.map((item) => (item.id === id ? nextCall : item))
        : [...current.toolCalls, nextCall],
    })
    return true
  }
  if (type === 'plan_updated') {
    const rawPlan = Array.isArray(frame.plan) ? frame.plan : []
    if (rawPlan.length === 0) return false
    const steps: PlanStep[] = rawPlan.flatMap((item, index) => {
      const record = asRecord(item)
      const step = asNonEmptyString(record?.step)
      if (!record || !step) return []
      const status = asNonEmptyString(record.status) ?? 'pending'
      return [
        {
          id: asNonEmptyString(record.id) ?? `plan-${index}-${step.slice(0, 16)}`,
          step,
          status: status as PlanStep['status'],
          ...(asNonEmptyString(frame.explanation)
            ? { explanation: asNonEmptyString(frame.explanation)! }
            : {}),
          ...(typeof record.durationMs === 'number' ? { durationMs: record.durationMs } : {}),
          ...(asNonEmptyString(record.startedAt)
            ? { startedAt: asNonEmptyString(record.startedAt)! }
            : {}),
          ...(asNonEmptyString(record.endedAt)
            ? { endedAt: asNonEmptyString(record.endedAt)! }
            : {}),
          ...(typeof record.tokenUsage === 'number' ? { tokenUsage: record.tokenUsage } : {}),
          ...(Array.isArray(record.toolCallIds)
            ? { toolCallIds: record.toolCallIds.filter((v): v is string => typeof v === 'string') }
            : {}),
        },
      ]
    })
    if (steps.length === 0) return false
    state.set({ ...current, planSteps: steps })
    return true
  }
  if (type === 'terminal_start') {
    const id = asNonEmptyString(frame.terminalId)
    const command = asNonEmptyString(frame.command)
    if (!id || !command) return false
    const task: TerminalTask = {
      id,
      command,
      status: 'running',
      startedAt: asNonEmptyString(frame.startedAt) ?? new Date().toISOString(),
    }
    state.set({
      ...current,
      terminalTasks: [...current.terminalTasks.filter((item) => item.id !== id), task],
    })
    return true
  }
  if (type === 'terminal_end') {
    const id = asNonEmptyString(frame.terminalId)
    if (!id) return false
    const status = frame.status === 'failed' ? 'failed' : 'completed'
    const output = typeof frame.output === 'string' ? frame.output.slice(0, 6000) : undefined
    const existing = current.terminalTasks.find((item) => item.id === id)
    const nextTask: TerminalTask = {
      ...(existing ?? {
        id,
        command: '',
        status: 'running' as const,
        startedAt: asNonEmptyString(frame.endedAt) ?? new Date().toISOString(),
      }),
      status,
      ...(output !== undefined ? { output } : {}),
      ...(typeof frame.exitCode === 'number' ? { exitCode: frame.exitCode } : {}),
      ...(asNonEmptyString(frame.endedAt) ? { endedAt: asNonEmptyString(frame.endedAt)! } : {}),
      ...(typeof frame.durationMs === 'number' ? { durationMs: frame.durationMs } : {}),
    }
    state.set({
      ...current,
      terminalTasks: existing
        ? current.terminalTasks.map((item) => (item.id === id ? nextTask : item))
        : [...current.terminalTasks, nextTask],
    })
    return true
  }
  return false
}

/**
 * G-998168 票5 + 机主拍板⑥:首帧耗时的**分段归因**线格式(随首帧回传给客户端)。
 *
 * **回传不落库(拍板⑥)**:本对象只出现在首帧的 `openTiming` 可选字段里,不建表、
 * 不做迁移、不加指标家族/直方图 —— 总时长 TTFT 仍由 business-metrics.ts 既有口径承载,
 * 本对象不进任何持久层;"重启即无历史、画不了长期趋势"是拍板的预期代价,禁止顺手补指标表。
 *
 * 字段集固定且 versioned;各 ms 为整数;**不可信样本(时钟回退/双钟分歧)⇒ null 而不是
 * Math.max(0,…) 夹成 0** —— 夹成 0 会把"这段测量不可信"谎报成"这段零耗时"(肯定结论),
 * null 才是缺席语义(消费端按"未知"渲染)。不可信样本由 elapsed-ms 出口计入
 * elapsedClockStats(观测面可回答"标了几条")。
 */
interface StreamOpenTiming {
  /** 分段字段集版本(字段集变更时 +1) */
  version: 1
  /** host 前置:网关入口 → 发起上游连接前(字面含下方 storage 读;storageReadMs 是
   *  它的归因子段而非互斥切分,故四段不承诺相加恰为 TTFT,消费端不得做该假设) */
  prepareMs: number | null
  /** 上游连接:发起上游请求 → 拿到响应头 */
  upstreamConnectMs: number | null
  /** 首个上游字节:响应头 → 首次 read 返回 */
  firstByteMs: number | null
  /** 存储/索引读(repo wiki 百科 + 知识库检索)耗时;该路径无此类读 ⇒ null */
  storageReadMs: number | null
  /** 上游连接是否冷启(无复用即冷;进程级首连标记的近似,见 aiServiceStreamConnectedOnce) */
  coldStart: boolean
}

/**
 * ElapsedSample → 线格式整数毫秒。**为负 ⇒ null,而不是 Math.max(0,…) 夹成 0**(差异见
 * StreamOpenTiming 头注);null 表示"该段测量不可信/缺席",不是零耗时。
 */
function elapsedSampleToMs(sample: ElapsedSample | null): number | null {
  if (sample === null || sample.elapsedMs === null) return null
  return Math.round(sample.elapsedMs)
}

/** 分段对象的唯一构造点:字段集只在这里拼装一次,与 StreamOpenTiming 类型同处对账。 */
function buildStreamOpenTiming(parts: {
  prepareSample: ElapsedSample | null
  connectSample: ElapsedSample | null
  firstByteSample: ElapsedSample | null
  storageSample: ElapsedSample | null
  coldStart: boolean
}): StreamOpenTiming {
  return {
    version: 1,
    prepareMs: elapsedSampleToMs(parts.prepareSample),
    upstreamConnectMs: elapsedSampleToMs(parts.connectSample),
    firstByteMs: elapsedSampleToMs(parts.firstByteSample),
    storageReadMs: elapsedSampleToMs(parts.storageSample),
    coldStart: parts.coldStart,
  }
}

/**
 * 进程级"上游已成功建连"标记(coldStart 判据:无复用即冷)。
 * 首次成功拿到上游响应头之前,进程连接池里没有任何可复用连接 ⇒ 该次为冷启;
 * 之后视为热。**近似声明**:undici 不暴露逐请求的连接复用事实,对端断连后重建的
 * 那一次会被标为热 —— 这是拍板⑥"回传不落库、不做深插桩"边界内的可接受代价。
 */
let aiServiceStreamConnectedOnce = false

/** 测试复位钩子(先例:semantic-summary.js 的 __clearSemanticSummaryCacheForTests)。 */
export function __resetAiServiceStreamColdStartForTests(): void {
  aiServiceStreamConnectedOnce = false
}

/**
 * F-03(2026-11-08):客户端传入的 `metadata.conversationId` 只表示"要操作哪个会话",
 * 归属必须服务端查。不存在/非本人一律 false(调用方回 404),不得进入
 * replaceMessages / createMessage / patchConversationMetadata / SSE 重放接管等写路径。
 */
import { getSseStateStore } from '../utils/sse-state-store.js'

/** Steer 寻址键:`conversationId:messageId`(与平台流/号池流登记口径一致)。 */
function chatSteerReplayKey(metadata: Record<string, unknown> | undefined): string | undefined {
  const conversationId = metadata?.conversationId
  const messageId = metadata?.messageId
  if (typeof conversationId !== 'string' || !conversationId) return undefined
  if (typeof messageId !== 'string' || !messageId) return undefined
  return `${conversationId}:${messageId}`
}

async function isConversationOwnedBy(
  conversationId: string | undefined,
  userId: string | undefined,
): Promise<boolean> {
  if (!conversationId) return true
  if (!userId) return false
  const conversation = await findConversationById(conversationId)
  return Boolean(conversation && conversation.userId === userId)
}

/**
 * A4 顺序倒置根治(2026-11-27):开流前把本轮用户消息钉进 DB。
 *
 * 平台腿与号池腿共用这一处,不能各写一份 —— 少写一条腿,助手消息就会先落,
 * 用户消息补写时被分配到下一 turn,界面表现为"回复挂错轮 / 用户消息重复"。
 */
async function ensureUserMessageBarrier(params: {
  request: FastifyRequest
  userId: string | undefined
  metadata: Record<string, unknown> | undefined
  messages: Array<{ role: string; content?: unknown }>
}): Promise<{ ok: true } | { ok: false; statusCode: number; message: string }> {
  const conversationId = params.metadata?.conversationId
  const userMessageId = params.metadata?.userMessageId
  if (typeof conversationId !== 'string' || typeof userMessageId !== 'string') {
    return { ok: true }
  }
  const lastUser = [...params.messages].reverse().find((m) => m.role === 'user')
  const explicitContent = params.metadata?.userMessageContent
  const content = typeof explicitContent === 'string' ? explicitContent : lastUser?.content
  if (typeof content !== 'string') return { ok: true }
  if (!(await isConversationOwnedBy(conversationId, params.userId))) {
    return { ok: false, statusCode: 404, message: '对话不存在' }
  }
  try {
    await createMessage({
      id: userMessageId,
      conversationId,
      role: 'user',
      content,
    })
  } catch (e) {
    params.request.log.warn(
      { err: e, conversationId, userMessageId },
      '用户消息前置落库失败,拒绝开流(避免助手消息抢到前一 turn)',
    )
    return { ok: false, statusCode: 500, message: '会话写入失败,请重试' }
  }
  return { ok: true }
}

/**
 * 号池腿的上下文准备(2026-12-03 立):项目百科 + 知识库检索。
 *
 * 平台腿在 streamToClient 内做这两次读;号池腿此前直接 forward,同样的
 * repoName/knowledgeContext 请求在号池模型上会静默失效。这里复用同一对服务函数,
 * 把 wiki 折叠进 system prompt、citations 作为流首帧交给 streamPoolChat。
 * 任何失败都退回原始 system prompt,绝不因检索读失败挡住对话。
 */
async function buildPoolSystemContext(params: {
  request: FastifyRequest
  userId: string | undefined
  repoName: string | undefined
  knowledgeContext: boolean | undefined
  messages: ChatMessage[]
  basePrompt: string | undefined
  messageId: string | undefined
}): Promise<{
  systemPrompt: string | undefined
  initialEvents: Array<Record<string, unknown>>
  citations: CitationEntry[]
}> {
  const initialEvents: Array<Record<string, unknown>> = []
  let citations: CitationEntry[] = []
  try {
    const wiki = await loadRepoWikiContext(params.userId ?? null, params.repoName)
    let knowledgeBlock: string | null = null
    if (params.knowledgeContext !== false) {
      const lastUser = [...params.messages].reverse().find((m) => m.role === 'user')
      const queryText = typeof lastUser?.content === 'string' ? lastUser.content.slice(0, 500) : ''
      const knowledge = await loadKnowledgeContext(params.userId ?? null, queryText)
      if (knowledge) {
        citations = knowledge.citations
        const citation: Record<string, unknown> = {
          type: 'citations',
          citations: knowledge.citations,
        }
        if (params.messageId) citation.messageId = params.messageId
        initialEvents.push(citation)
        knowledgeBlock = knowledge.block
      }
    }
    const wikiLen = wiki?.content?.length ?? 0
    if (knowledgeBlock) {
      knowledgeBlock = clampKnowledgeBlock(knowledgeBlock, 20000 - wikiLen)
    }
    const parts = [
      params.basePrompt?.trim() ?? '',
      wiki?.content ? `【项目百科】\n${wiki.content}` : '',
      knowledgeBlock ?? '',
    ].filter((part) => part.length > 0)
    return {
      systemPrompt: parts.length > 0 ? parts.join('\n\n') : undefined,
      initialEvents,
      citations,
    }
  } catch (e) {
    params.request.log.warn(e, '[pool-chat] 项目百科/知识库读取失败,本轮退回原始 system prompt')
    return { systemPrompt: params.basePrompt, initialEvents, citations: [] }
  }
}

const chatStreamSchema = z.object({
  messages: z
    .array(
      z.object({
        // CLI 自执行工具回路(2026-12-04):第二轮会带 role:'tool' 与 assistant.tool_calls。
        role: z.enum(['user', 'assistant', 'system', 'tool']),
        content: z.string().nullable().optional(),
        tool_call_id: z.string().optional(),
        tool_calls: z
          .array(
            z.object({
              id: z.string(),
              type: z.literal('function'),
              function: z.object({
                name: z.string(),
                arguments: z.string(),
              }),
            }),
          )
          .optional(),
        name: z.string().optional(),
      }),
    )
    .min(1),
  /**
   * 2026-11-27 立:主对话文档附件。
   * 客户端只上送 /files/upload/form 返回的 fileId;正文由服务端按 fileId 读回并注入。
   * 不在此声明会被 zod strip 静默丢弃 —— 与 workspaceContext/mode 同型断链,模型只看到
   * 正文里那行 `> 📎 文件名`。name/mime/size 仅用于日志与错误文案,归属仍只认登记表。
   */
  attachments: z
    .array(
      z.object({
        fileId: z.string().min(16).max(64),
        name: z.string().min(1).max(255),
        mimeType: z.string().max(200).optional(),
        size: z.number().int().nonnegative().optional(),
      }),
    )
    .max(10)
    .optional(),
  sessionId: z.string().optional(),
  /** 差距①(2026-10-30 立,发送准入上 wire 网关侧):客户端预生成的输入 ID,
   *  上游 admission 帧按它原样回显配对。不在此声明会被 zod strip 静默丢弃
   *  (与 workspaceContext/mode/permissionMode 同型断链)。可选 ⇒ 旧客户端零破坏。 */
  inputId: z.string().min(1).max(128).optional(),
  model: z.string().optional(),
  modelId: z.string().optional(), // 向后兼容,优先使用 model
  /** 统一聊天入口的通道声明(2026-12-02 立):选择器从 /api/chat/models 拿到
   *  channel 后原样带上。platform 显式走平台腿;pool 服务端再用号池候选面复核,
   *  不信任客户端单方面把平台模型塞进号池腿;缺省(旧客户端)保持原平台腿 ——
   *  号池 id 与平台 id 可能同形,服务端不能只凭字符串反推归属。 */
  channel: z.enum(['platform', 'pool']).optional(),
  /** 号池归属档(2026-12-03 立):personal=只走我的号池;ops=只走平台+运营池。
   *  仅 channel='pool' 时生效;缺省(旧客户端)= 原并集(本人∪运营∪共享),零行为变化。 */
  poolScope: z.enum(['personal', 'ops']).optional(),
  agentId: z.string().optional(),
  materialContent: z.string().optional(),
  /** 当前绑定的本地工作区路径,透传到 ai-service 用于注入项目记忆(CLAUDE.md/AGENTS.md) */
  workspacePath: z.string().optional(),
  /** 浏览器端预加载的工作区文件内容(2026-09-04 修复透传断链):
   *  web 非 Tauri 环境用 FileSystemDirectoryHandle 读取工作区文件后经此字段上传,
   *  ai-service 优先于 workspace_path 注入 system prompt(优先级见 llm.py _inject_workspace_memory)。
   *  此前该字段未在 schema 中声明 → zod 解析时被剥离 → ai-service 永远收不到,
   *  导致"添加工作区后 AI 读不到任何项目文件"。上限与前端 MAX_TOTAL_SIZE(2MB)对齐。 */
  workspaceContext: z.string().max(2_500_000).optional(),
  /** P1-8(2026-09-13 立,Repo Wiki 对话自动引用):当前对话绑定的仓库名,
   *  后端据此读取 repo_wiki_docs 中最新一版「项目百科」总览并注入 system prompt。
   *  与 workspaceContext 同型坑:不在此声明会被 zod strip 静默丢弃,ai-service 永远收不到。上限与 /repo-wiki 生成接口对齐(200)。 */
  repoName: z.string().max(200).optional(),
  /** 模型上下文窗口大小(tokens),达 88% 阈值自动压缩。0 或不传 = 不压缩 */
  contextLimit: z.number().int().min(0).max(2_000_000).optional(),
  /** Agent 工具名列表(2026-07-22 立,AI 浏览器/电脑控制):
   *  传入工具名列表后,ai-service 走 tool loop(complete→tool_calls→execute→astream)。
   *  如 ["browser_screenshot", "computer_mouse_click"] */
  agentTools: z.array(z.string()).max(100).optional(),
  /** CLI 无头单发(2026-12-04 立):true 时号池腿只透传 tool_calls 给 CLI 本机执行,
   *  服务端不再代调 MCP。缺省 false,Web 端原有服务端工具回路不变。 */
  agentToolLoop: z.boolean().optional(),
  /** Plan/Act 双模切换(2026-07-24 立)
   * plan=只制定计划不执行工具(后端注入 Plan Mode system prompt),act=正常执行(默认)
   * 前端 extraBody 传 plan_mode(snake_case),透传到 ai-service /api/llm/complete/stream */
  plan_mode: z.string().optional(),
  /** ChatMode 5 态(2026-09-13 矩阵 A #24):ask/build/plan/review/spec。
   *  前端 send-message.ts:475 / send-answer.ts:183 发 mode(当前 ChatMode 选择),
   *  此前未在 schema 声明 → zod strip 静默丢弃,ai-service 永远收不到(链路掐断)。
   *  legacy plan_mode 继续兼容,ai-service 端 _resolve_chat_mode 以 mode 优先。 */
  mode: z.enum(['ask', 'build', 'plan', 'review', 'spec']).optional(),
  /** V3 #58(2026-09-26 立):工作区权限模式档位,透传到 ai-service 审批门
   *  (llm.py permission_mode 字段)。不声明会被 zod strip 静默丢弃 ——
   *  与 workspaceContext/mode 同型断链,审批门将永远按 default 档拦截高危工具。
   *  清单从注册表派生(G-164:路由不得再抄第二份字面量,`packages/types/permission-mode.ts`
   *  是唯一定义处);本端点只收 wire(kebab)拼写,与 workspace.ts 的 ACP 入参面刻意不同形。 */
  permissionMode: z.enum(PERMISSION_MODE_WIRE_VALUES).optional(),
  /** 79 号票(2026-10-18 立):权限双轴两轴档位。清单从注册表派生(G-164 同课),
   *  本路由不得写字面量清单 —— 未在此声明会被 zod strip 静默丢弃
   *  (与 workspaceContext/mode/permissionMode 同型断链:前端选了档而上游收不到)。
   *  camel 入 / snake 出:转发行见 streamToClient 的 sandbox_mode / approval_policy。
   *  两轴都 optional 且互不依赖:只给一轴时由 ai-service 侧补该轴默认。 */
  sandboxMode: z.enum(SANDBOX_MODES).optional(),
  approvalPolicy: z.enum(APPROVAL_POLICIES).optional(),
  /** D130(2026-09-30 立):推理强度档位(输入区第三轴)。值域取 @ihui/types 的封闭联合,
   *  本路由不得写字面量清单(G-164 同课:各路由自抄一份 ⇒ 总有一份少一档并静默归 null)。
   *  未在此声明会被 zod strip 静默丢弃 —— 与 workspaceContext/mode/permissionMode 同型断链。
   *  camel 入 / snake 出:转发行见 streamToClient 的 `reasoning_effort`。 */
  reasoningEffort: z.enum(REASONING_EFFORT_VALUES).optional(),
  /** 原生 function calling(2026-08-31 立,OpenAI tools 格式弱类型透传):
   *  CLI 直连 ai-service 已支持(tools + tool_choice → tool-call-start SSE 事件),
   *  经网关中转的客户端(Web 等)同样需要透传。元素为 OpenAI tool 定义
   *  {type:'function', function:{name, description, parameters}},结构由 ai-service
   *  LLMCompleteRequest(tools: list[dict]) 负责校验,这里不做强 schema(strip 会丢字段)。 */
  tools: z.array(z.record(z.string(), z.unknown())).max(200).optional(),
  /** 工具选择策略: 'auto'/'none'/'required' 或 {type:'function',function:{name:'xxx'}} */
  tool_choice: z.union([z.string(), z.record(z.string(), z.unknown())]).optional(),
  /** P1-7(2026-09-13 立,四竞品对齐 CodeX/Qoder 高级参数面板):
   *  会话级采样参数与自定义 system prompt。此前 model-selector 旁无参数入口,
   *  api-client streamChat 已支持这些字段(body 构造见 client.ts),
   *  但网关 schema 未声明 → zod strip 静默丢弃(与 workspaceContext/mode 同型断链)。
   *  此处补声明并透传到 ai-service /api/llm/complete/stream。 */
  temperature: z.number().min(0).max(2).optional(),
  topP: z.number().min(0).max(1).optional(),
  topK: z.number().int().min(1).max(1000).optional(),
  maxTokens: z.number().int().min(1).max(200_000).optional(),
  /** 自定义 system prompt,ai-service 注入到 system 消息最顶部(与工作区记忆叠加)。
   *  上限 8000 字符,与前端 UI 限制对齐,防超长提示词拖垮上下文。 */
  systemPrompt: z.string().max(8000).optional(),
  /** P1 #26(2026-09-16 立,知识库默认注入主聊天):是否注入知识库检索结果。
   *  默认 true(轻量、可关)。关闭后不检索也不注入,降级为纯对话。
   *  检索结果折叠进 system_prompt 末尾(见 streamToClient),与 workspaceContext/wiki 同型:
   *  不在此声明会被 zod strip 静默丢弃。false 时显式关闭知识增强。 */
  knowledgeContext: z.boolean().optional(),
  metadata: z
    .object({
      conversationId: z.string().optional(),
      // F-02:客户端自报 userId 不进入 schema,身份一律取服务端 request.userId。
      messageId: z.string().optional(),
      /** 2026-11-27(A4 顺序倒置根治):本轮用户消息的端侧 UUID。
       *  网关在开流前按它把用户消息先落库,助手回调随后落库时 turn 序号天然在后;
       *  不声明会被 zod strip 静默丢弃,顺序保证退回"浏览器谁先 POST"的竞态。
       *  可选 ⇒ 旧客户端零行为变化(旧端仍由前端 finally 落库)。 */
      userMessageId: z.string().uuid().optional(),
      /** 与 userMessageId 同批上行:用户消息原文。网关落库以它为准,
       *  避免压缩/修复后的 messages 尾条与用户实际输入不一致。 */
      userMessageContent: z.string().max(2_500_000).optional(),
      // 票59(消息级版本切换 3/3,2026-10-22):regenerate 新回复的版本族坐标。
      // 不在此声明会被 zod strip 静默丢弃(同 knowledgeContext 注记那一型):
      // 前端发了、网关"收了"、回调里没有 —— 回复落库不带族,版本切换整链空转。
      parentMessageId: z.string().uuid().optional(),
      siblingIndex: z.number().int().nonnegative().optional(),
    })
    .optional(),
})

// AI 主动提问用户回答接口:接收 questionId + answer + 历史消息,把 answer 追加为 user 消息后继续生成
const chatAnswerSchema = chatStreamSchema.extend({
  questionId: z.string().min(1),
  answer: z.string().min(1),
})

// 运行时付费模型单次同意：只允许管理员为本次对话挑选模型，签发 2 分钟短票，
// 不改全局策略；真正是否放行仍由 ai-service 的付费授权门核对票面模型。
const PAID_CONSENT_MAX_MODELS = 64
const paidConsentSchema = z.object({
  allowedModels: z
    .array(
      z.object({
        providerCode: z.string().trim().min(1).max(80),
        modelId: z.string().trim().min(1).max(160),
      }),
    )
    .min(1)
    .max(PAID_CONSENT_MAX_MODELS),
})

export const aiChatStreamRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    if (!(await checkAuth(request, reply))) return
  })

  // Token 预算三态分档决策结果(2026-09-19 立, 替代原一刀切 429):
  // - allow    放行, 不发任何事件
  // - warning  放行, 流首命名帧 budget {level:'warning', ...} 软提醒
  // - critical 放行, 流首命名帧 budget {level:'critical', ...} 硬预警
  // - block    HTTP 429 硬中断(本函数内已发响应, 调用方直接 return)
  interface BudgetGateResult {
    decision: 'allow' | 'warning' | 'critical' | 'block'
    percent?: number
    usedTokens?: number
    limitTokens?: number
    tier?: string
    resetAt?: string
  }

  // 计算东八区次日 0 点的 ISO 时间串(budget 事件 resetAt 字段)。
  // 东八区无夏令时, 固定 UTC+8: 当前时刻 +8h 得"东八区墙上时钟", 归零到当日 0 点
  // 再 +24h 即东八区次日 0 点, 回退 8h 转回真实 UTC 时刻后 toISOString。
  function nextShanghaiMidnightISO(): string {
    const OFFSET_MS = 8 * 3600 * 1000
    const shanghaiWall = new Date(Date.now() + OFFSET_MS)
    shanghaiWall.setUTCHours(0, 0, 0, 0)
    return new Date(shanghaiWall.getTime() + 24 * 3600 * 1000 - OFFSET_MS).toISOString()
  }

  // Token 预算前置校验: 三态分档显式策略(替代原「超限即 429」一刀切)。
  // 分档语义(判定用 used/limit 比值而非 percent*100, 规避 0.95*100=94.999… 浮点陷阱;
  // percent 仅作展示, 向下取整到 0.1, 保证展示值与档位判定一致):
  //   percent < 80        → allow    放行, 不发事件
  //   80 ≤ percent < 95   → warning  放行, 流首命名帧 budget {level:'warning', ...}
  //   95 ≤ percent < 100  → critical 放行, 流首命名帧 budget {level:'critical', ...}
  //   percent ≥ 100       → block    HTTP 429 硬中断, 响应体顶层 errorCode='BUDGET_EXHAUSTED'
  // 六点边界推演: 79.9→allow 无事件 / 80→warning / 94.9→warning / 95→critical /
  //              99.9→critical / 100→block(判定式 ratio≥1 ⟺ used≥limit)
  // block 判定沿用 checkBudget 同口径 used >= limit(含 limit=0 时恒 block 的既有语义)。
  // 用量查询走 aiCost.getUserBudgetUsage, 异常时降级 allow(与原实现兜底一致)。
  async function checkTokenBudget(
    request: FastifyRequest,
    reply: FastifyReply,
    userId: string | undefined,
    model: string | undefined,
    ledger?: { conversationId?: string | null; messageId?: string | null },
  ): Promise<BudgetGateResult> {
    if (!userId) return { decision: 'allow' } // 无 userId 无法校验, 放行
    try {
      const usage = await server.aiCost.getUserBudgetUsage(userId, model)
      if (!usage) return { decision: 'allow' } // 无预算记录, 放行不参与分档

      const { usedTokens, limitTokens, tier } = usage
      const resetAt = nextShanghaiMidnightISO()

      // block: 与 checkBudget 同口径 used >= limit(limit=0 时恒成立, 保持既有语义)
      if (usedTokens >= limitTokens) {
        const percent = limitTokens > 0 ? Math.floor((usedTokens / limitTokens) * 1000) / 10 : 100
        // 批次 3(2026-11-06):请求级硬停止同样留证据。判定式只有 token 维度 ⇒
        // reasonCode 恒为 daily_token_limit(成本判据不在本函数内,不猜档)。
        // fire-and-forget:429 响应不被账本写入拖慢,写失败由 store 记日志。
        void recordBudgetStop(
          {
            // 归属列取认证主体(request.userId),不取客户端可整写的 metadata.userId;
            // 后者只用于预算查询口径(既有行为),不用于落库归属。
            userId: request.userId ?? userId,
            conversationId: ledger?.conversationId ?? null,
            messageId: ledger?.messageId ?? null,
            level: 'stopped',
            reasonCode: 'daily_token_limit',
            scope: 'daily',
            usedTokens,
            limitTokens,
            usagePercent: percent,
            remainingTokens: Math.max(0, limitTokens - usedTokens),
          },
          request.log,
        )
        // P2-2 日预算超限:下发 Retry-After(60s)让客户端按协商重试,而非无脑指数退避
        sseMetrics.budgetRejects++
        sseMetrics.retryAfterSent++
        reply.header('Retry-After', '60')
        reply.code(429).send({
          code: 429,
          message: '预算超限',
          errorCode: 'BUDGET_EXHAUSTED',
          percent,
          usedTokens,
          limitTokens,
          resetAt,
          data: { reason: 'budget_exceeded', detail: '日 token 预算已用尽' },
          // 增量字段:既有契约与测试读 errorCode/percent,新消费端可据 reasonCode 说明原因。
          reasonCode: 'daily_token_limit',
        })
        return {
          decision: 'block',
          percent,
          usedTokens,
          limitTokens,
          tier,
          resetAt,
        }
      }

      // 未 block 时必有 limit > 0(used >= limit 不成立且 used ≥ 0), 比值安全
      const ratio = usedTokens / limitTokens
      const percent = Math.floor(ratio * 1000) / 10
      if (ratio >= 0.95) {
        return { decision: 'critical', percent, usedTokens, limitTokens, tier, resetAt }
      }
      if (ratio >= 0.8) {
        return { decision: 'warning', percent, usedTokens, limitTokens, tier, resetAt }
      }
      return { decision: 'allow' }
    } catch (e) {
      // getUserBudgetUsage 不可用或异常:降级为只 log warning 不阻塞主链路
      request.log.warn({ err: e, userId, model }, 'budget gate failed, degrade to allow')
      return { decision: 'allow' }
    }
  }

  // 共享的 SSE 流式转发逻辑:/chat/stream 和 /chat/answer 共用
  // messages 已是最终列表(已 repair + 已压缩 + 已追加 answer),直接透传到 ai-service
  async function streamToClient(
    request: FastifyRequest,
    reply: FastifyReply,
    finalMessages: ChatMessage[],
    opts: {
      sessionId?: string
      /** 差距①(2026-10-30 立):客户端预生成的输入 ID,原样透传给上游
       *  (admission 帧按它回显配对);undefined 时 JSON.stringify 省略不注入。 */
      inputId?: string
      resolvedModel?: string
      agentId?: string
      materialContent?: string
      workspacePath?: string
      /** 浏览器端预加载工作区内容,透传为 ai-service 的 workspace_context */
      workspaceContext?: string
      /** P1-8(2026-09-13 立):对话绑定的仓库名,用于读取并注入「项目百科」 */
      repoName?: string
      contextLimit?: number
      agentTools?: string[]
      planMode?: string
      /** ChatMode 5 态(2026-09-13 矩阵 A #24),透传到 ai-service req.mode */
      mode?: 'ask' | 'build' | 'plan' | 'review' | 'spec'
      /** V3 #58(2026-09-26 立):权限模式档位,透传为 ai-service 的 permission_mode(工具审批门) */
      permissionMode?: 'default' | 'accept-edits' | 'bypass-permissions' | 'plan'
      /** 79 号票(权限双轴):沙箱档与审批档,透传为 ai-service 的 sandbox_mode / approval_policy。
       *  值域唯一源 = @ihui/types/permission-axis.ts,本文件不写第二份清单(G-164)。
       *  两档都 optional:未携带 ⇒ ai-service 侧裁决门整段跳过 ⇒ 现网零行为变化。 */
      sandboxMode?: SandboxModeId
      approvalPolicy?: ApprovalPolicyId
      /** D130(2026-09-30 立):推理强度档位,透传为 ai-service 的 reasoning_effort(上游采样档)。
       *  值域唯一源 = @ihui/types/reasoning-effort.ts,本文件不写第二份清单。 */
      reasoningEffort?: ReasoningEffort
      /** 原生 function calling(OpenAI tools 格式),undefined 时 JSON.stringify 自动省略,不注入 */
      tools?: Array<Record<string, unknown>>
      toolChoice?: string | Record<string, unknown>
      /** P1-7(2026-09-13 立):高级参数面板采样参数与自定义 system prompt */
      temperature?: number
      topP?: number
      topK?: number
      maxTokens?: number
      systemPrompt?: string
      /** P1 #26(2026-09-16 立):知识库默认注入开关。undefined/true = 注入(默认);false = 关闭 */
      knowledgeContext?: boolean
      metadata?: {
        conversationId?: string
        userId?: string
        messageId?: string
        /** 2026-11-27(A4 顺序倒置根治):本轮用户消息的端侧 UUID;网关开流前先落它。 */
        userMessageId?: string
        /** 用户消息原文;缺省时回退 finalMessages 最后一条 user。 */
        userMessageContent?: string
        /** 票59(3/3):regenerate 新回复的版本族坐标(透传上游回调后落 chat_messages 两列) */
        parentMessageId?: string
        siblingIndex?: number
      }
      /**
       * 2026-11-26:流内 usage 帧同步结算。没有 conversationId/messageId 的直连客户端
       * 不能再靠回调免单;有 ID 时 referenceId 与回调幂等键完全一致,双路径互不重复扣。
       */
      billing?: {
        referenceId: string
        source: string
        userId: string
        modelId: string
        promptEstimate: number
      }
    },
    extraFirstEvents: Array<{ key: string; payload: unknown }> = [],
  ): Promise<void> {
    // G-998168 票5:prepare 段起表(入口)。只测不存:各段经首帧 openTiming 字段回传,
    // **不落库(拍板⑥)** —— 不建表、不迁移、不进 business-metrics。
    const prepareSw = startStopwatch()
    // 2026-11-27(A4 顺序倒置根治):顺序保证必须放在服务端,不能靠"浏览器先 POST 用户
    // 消息、还是 ai-callback 先 POST 助手消息"的竞态。只要客户端带了 userMessageId,
    // 网关就在开流前把这条用户消息落库(turn 序号 = max+1),助手回调随后落库时
    // 只能沿用同一 turn。前端首个增量的补写会因 createMessage 的幂等命中同一条,不重复。
    // 这条写失败必须 fail-closed:否则照样会出现"助手先落、用户后落/用户缺失"的坏时间线。
    const barrier = await ensureUserMessageBarrier({
      request,
      userId: request.userId,
      metadata: opts.metadata as Record<string, unknown> | undefined,
      messages: finalMessages,
    })
    if (!barrier.ok) {
      return reply.code(barrier.statusCode).send(error(barrier.statusCode, barrier.message))
    }

    reply.hijack()
    const raw = reply.raw
    // 2026-07-27 修复跨域 SSE:reply.hijack() 绕过 @fastify/cors 插件,
    // 实际 POST 响应头缺少 Access-Control-Allow-Origin,浏览器跨域 fetch 阻止响应(Failed to fetch)。
    // 手动回显 Origin + Allow-Credentials(preflight OPTIONS 已由 cors 插件处理)。
    // 2026-10-31 R10 安全强化:回显前必须过 evaluateOriginAllowance 同一判据,否则任意站点可带用户
    // 凭据跨域读取其 SSE 流(CORS 凭证绕过,CWE-346)。逻辑收敛到 buildSseCorsHeaders(单一真源)。
    const origin = request.headers.origin as string | undefined
    const sseHeaders: Record<string, string> = {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    }
    Object.assign(sseHeaders, buildSseCorsHeaders(origin, config.CORS_ORIGIN, config.EXTENSION_IDS))
    raw.writeHead(200, sseHeaders)

    // #22(2026-09-16 立)SSE 事件 id + Last-Event-ID 标准重放:
    // replayKey = `${conversationId}:${messageId}`(前端 streamChat metadata 均携带)。
    // 断线重连带 Last-Event-ID 头时优先走接管/重放,避免重新调上游:
    // 1) 原流仍在生成(15s 宽限窗口内)→ 重放缺失段 + 无缝接续原上游流;
    // 2) 原流已中止但缓冲在 60s 保留窗口 → 仅重放缺失段后结束(前端 dedupe 降级);
    // 3) 缓冲也过期/未知 key → 落到下方正常路径重新生成(前端 dedupe 前缀续写降级保留)。
    const replayKey =
      opts.metadata?.conversationId && opts.metadata?.messageId
        ? `${opts.metadata.conversationId}:${opts.metadata.messageId}`
        : null
    const lastEventIdHeader = request.headers['last-event-id']
    if (replayKey && typeof lastEventIdHeader === 'string' && lastEventIdHeader !== '') {
      const lastSeq = Number.parseInt(lastEventIdHeader, 10)
      if (Number.isFinite(lastSeq) && lastSeq >= 0) {
        // 第九轮(2026-09-26 立):发尾巴之前先问"窗口够不够"。
        // 缓冲每流上限 2000 行,超出即 FIFO 裁头;客户端的 lastSeq 落在被裁掉的区间时,
        // 缓冲只剩后半截 —— 照发出去就是"消息少了若干条、界面却看着连续",而 SSE 侧
        // 没有任何字段能表达这个洞(协议不动,见票面约束)。所以这一态并进既有的
        // "缓冲过期:正常路径重新生成"降级出口:宁可重跑一次,不发不可辨的半截。
        const window = getReplayWindowStatus(replayKey, lastSeq)
        if (window.complete) {
          const liveSession = findSession(replayKey)
          if (liveSession && !liveSession.finished) {
            // 接管:重放缺失段(id > Last-Event-ID)后原转发循环继续向本连接实时写
            const missed = takeoverStream(liveSession, lastSeq, raw)
            for (const e of missed) raw.write(`id: ${e.id}\n${e.rawLine}\n\n`)
            // 新连接断开同样走宽限 detach(重复断线/重连安全)
            // G-998166:迟到清理带对象身份复核 —— 只有注册表里仍是本 session 才 detach;
            // 旧 session 的迟到 close 不得对同 key 已换代的新 session 触发宽限/释放
            // O64(2026-10-22):信号源改本连接 reply.raw —— request.raw 的 'close' 在 Node≥16
            // 请求体收全即触发且真断连不再二次触发,挂 req 侧接管后断连全漏,宽限定时器从不武装。
            raw.on('close', () => {
              if (findSession(replayKey) === liveSession) detachOnClose(liveSession)
            })
            request.log.warn(
              { replayKey, lastSeq, replayed: missed.length },
              '[SSEReplay] stream takeover',
            )
            return
          }
          if (isStreamActive(replayKey)) {
            // 原流已中止/完成但缓冲仍在 60s 保留窗口:重放缺失段后结束
            const missed = getReplayEvents(replayKey, lastSeq)
            for (const e of missed) raw.write(`id: ${e.id}\n${e.rawLine}\n\n`)
            request.log.warn(
              { replayKey, lastSeq, replayed: missed.length },
              '[SSEReplay] replay-only (upstream gone)',
            )
            raw.end()
            return
          }
        } else {
          // 有洞 / 窗口已过期 / 窗口已被显式放弃:降级为全量重新生成(丢弃必须点名,不许静默)
          // G-714③:放弃态的恢复语义就是这条既有分支 —— complete 在放弃态恒为 false,
          // 于是"从头订阅、全量重取"不需要新代码,只需窗口不许冒充完整。
          request.log.warn(
            {
              replayKey,
              lastSeq,
              lowestBufferedId: window.lowestId,
              droppedCount: window.droppedCount,
              abandonReason: window.abandonReason,
              reason: window.abandoned
                ? 'replay-window-abandoned'
                : window.known
                  ? 'replay-window-hole'
                  : 'replay-window-expired',
            },
            '[SSEReplay] 重放窗口不足以覆盖 Last-Event-ID,放弃部分重放 → 重新生成',
          )
        }
        // 缓冲过期 / 窗口有洞:落到下方正常路径重新生成(降级,与改造前行为一致)
      }
    }

    // 正常路径:创建会话(启用事件编号 + replay buffer),断线进宽限而非立即 abort
    // Steer(2026-09-19 立):replayKey 存在(主聊天链路带 metadata)时预生成流会话 ID,
    // 同时下发到 ai-service(请求体 streamSessionId 字段)与本地 session(upstreamSessionId
    // 字段)。POST /chat/steer 凭 replayKey = `conversationId:messageId` 找回 session,
    // 取此 ID 拼 ai-service `/llm/complete/stream/{session_id}/steer` 转发地址。
    // 降级流(缺 metadata)不启用:steer 端点无法寻址,注册队列无意义。
    // D690 触发面对位(2026-10-22 立,承网关侧票):断线重连落回再生路径(无 Last-Event-ID /
    // 窗口有洞 / 已过期)时,复用原流的 upstreamSessionId 重 POST —— ai-service 侧
    // `_approval_replay_frames` 只在调用方复用同一 streamSessionId 时才查待决审批表
    // (三闸:取数双闸∧新鲜度∧可兑现,全部 fail-closed 由上游判定;本侧只造出
    // 「复用同一 streamSessionId 重连」的请求形态,不代判闸)。
    // 复用前提 = 原会话在档 ∧ 未结束 ∧ 上游未 abort —— 闸③可兑现的「活等待者」只可能
    // 在此态成立;原流已结束/已 abort ⇒ 取消 finally 已摘除待决条目、表必空,新 uuid
    // 才是正确形态(复用死 id 徒扰 _steer_sessions 注册,且重放恒零帧)。
    // 复用即退役原会话:finished 置位(防 createSession 的同 key 旧会话分支提前 abort 原上游)
    // + replayKey 摘除(原转发循环后续帧不再编号/进缓冲,避免双计数器污染新会话窗口)
    // + 撤销宽限定时器(其迟到 releaseStream 会杀掉新会话同 key 缓冲)。但**不**立即 abort
    // 原上游:等新生流首字节到达(重放臂此刻已读完表)再取消 —— 先 abort 会让取消 finally
    // 抢在重放读表前摘掉条目,触发面从确定性退化成竞态。
    const previousSession = replayKey ? findSession(replayKey) : undefined
    const livePrevious =
      previousSession && !previousSession.finished && !previousSession.controller.signal.aborted
        ? previousSession
        : null
    const upstreamSessionId = replayKey ? (livePrevious?.upstreamSessionId ?? randomUUID()) : null
    if (livePrevious) {
      if (livePrevious.graceTimer) {
        clearTimeout(livePrevious.graceTimer)
        livePrevious.graceTimer = null
      }
      livePrevious.replayKey = null
      livePrevious.finished = true
    }
    const session = createSession(raw, new AbortController(), replayKey, upstreamSessionId)
    // 2026-11-06 批1:主聊天流周期心跳。此前本链路只在「等审批/等表单/排队」的
    // ai-service 分支里发 keep-alive,工具执行/长推理等静默期一个字节都没有 ——
    // 而客户端读环是 30s 空闲判定(packages/api-client/src/client.ts),静默超窗
    // 会被判成断线并重连/重跑上游。心跳是 SSE 注释帧(`: ping`,经 registry 唯一
    // 实现),不编号、不进回放缓冲,重连重放语义零变化;断线期间 registry 自动跳过,
    // 接管换绑后新连接继续收拍。必须在 finally 停止,否则会话结束后仍会写已关闭连接。
    const stopHeartbeat = startHeartbeat(session)
    // 2026-11-28:首个周期心跳要等满一个 interval(15s),与 EdgeOne 免费版的
    // 首包超时同值,慢模型时会在起跑线上撞 524。开流后立即补一帧注释心跳,
    // 把首包压到毫秒级;后续周期仍由 startHeartbeat 负责。
    try {
      raw.write(': ping\n\n')
    } catch {
      /* 写失败交给周期心跳兜底 */
    }

    // ── 批次 3 账本采集(2026-11-06)──────────────────────────────────────────
    // 只在命名帧转发路径上旁路采集:不改帧字节、不改顺序、不改编号;写入全 fire-and-forget,
    // 账本失败只进日志(store 内已 try/catch),转发循环永不因落库失败而中断。
    // userId 取承载层认证身份(不取客户端可整写的 metadata.userId);conversationId/messageId
    // 取请求 metadata —— 与 chat-sync / 元素包同一条坐标来源。
    const ledgerUserId = request.userId
    const ledgerConversationId = opts.metadata?.conversationId ?? null
    const ledgerMessageId = opts.metadata?.messageId ?? null
    const platformOverheadKey = `ihui:chat:prompt-overhead:global:v1:${
      opts.resolvedModel ?? opts.billing?.modelId ?? 'platform-auto'
    }:platform:${opts.mode === 'build' || (opts.agentTools?.length ?? 0) > 0 ? 'tools' : 'plain'}`

    
    /** 按命名帧种类落账本。payload 为帧 data 的对象形态(已 JSON.parse)。 */
    function captureLedgerPayload(eventName: string, payload: unknown): void {
      if (!ledgerUserId || !ledgerConversationId) return
      if (!payload || typeof payload !== 'object') return
      const p = payload as Record<string, unknown>
      const messageId =
        typeof p.messageId === 'string' && p.messageId ? p.messageId : ledgerMessageId
      if (eventName === 'usage') {
        // 2026-11-26:usage 帧即结算点。无 conversationId/messageId 的直连客户端
        // 也能按真实 token 结算,不再依赖异步回调的幂等键。
        if (opts.billing) {
          const usage = p.usage
          const u = usage && typeof usage === 'object' ? (usage as Record<string, unknown>) : {}
          const promptUsed = Math.max(
            0,
            Number(u.promptTokens ?? u.prompt_tokens ?? opts.billing.promptEstimate) ||
              opts.billing.promptEstimate,
          )
          const completionUsed = Math.max(
            0,
            Number(u.completionTokens ?? u.completion_tokens ?? 0) ||
              ((u.totalTokens ?? u.total_tokens)
                ? Math.max(0, Number(u.totalTokens ?? u.total_tokens) - promptUsed)
                : 0) ||
              1,
          )
          const platformLearnedOverhead = Math.round(
            promptUsed - Math.floor(estimateMessagesTokens(finalMessages)),
          )
          if (platformLearnedOverhead >= 200 && platformLearnedOverhead <= 20_000) {
            void rememberPromptOverheadEwma(request, platformOverheadKey, platformLearnedOverhead)
          }
          void settleLlmPointsUsage({
            userId: opts.billing.userId,
            modelId: typeof p.model === 'string' && p.model.trim() ? p.model : opts.billing.modelId,
            promptTokens: promptUsed,
            completionTokens: completionUsed,
            source: opts.billing.source,
            description: `聊天流 ${opts.billing.modelId}`,
            referenceId: opts.billing.referenceId,
            holdReferenceId: opts.billing.referenceId,
          }).catch((e) => {
            request.log.error(
              { err: e, userId: opts.billing?.userId, referenceId: opts.billing?.referenceId },
              '[chat/stream] usage 帧积分结算失败',
            )
          })
        }
        const rawLedger = p.contextLedger
        if (!rawLedger || typeof rawLedger !== 'object') return // 旧帧代际差:无账本可落,不是全 0
        void recordContextLedger(
          {
            userId: ledgerUserId,
            conversationId: ledgerConversationId,
            messageId,
            ledger: rawLedger as ContextLedger,
            turnIndex: numberOrNull(p.turnIndex),
          },
          request.log,
        )
        return
      }
      if (eventName === 'budget') {
        // warning/critical 只是提醒,不落证据;硬停止才有一行 chat_budget_stops。
        if (p.level !== 'stopped') return
        void recordBudgetStop(
          {
            userId: ledgerUserId,
            conversationId: ledgerConversationId,
            messageId,
            level: 'stopped',
            reasonCode: typeof p.reasonCode === 'string' ? p.reasonCode : '',
            scope: typeof p.scope === 'string' ? p.scope : '',
            pillar: typeof p.pillar === 'string' ? p.pillar : null,
            usedTokens: numberOrNull(p.usedTokens),
            limitTokens: numberOrNull(p.limitTokens),
            usagePercent: numberOrNull(p.usagePercent) ?? numberOrNull(p.percent),
            remainingTokens: numberOrNull(p.remainingTokens),
            stoppedAtIteration: numberOrNull(p.stoppedAtIteration),
          },
          request.log,
        )
        return
      }
      if (eventName === 'compaction') {
        const boundary = p.boundary
        if (!boundary || typeof boundary !== 'object') return // 无边界信息的旧帧:不造空行
        void recordCompactionBoundary(
          {
            userId: ledgerUserId,
            conversationId: ledgerConversationId,
            messageId,
            boundary: boundary as CompactBoundary,
          },
          request.log,
        )
      }
    }

    // #21(2026-12-03 立):首字前先下发一版输入估算。
    // 单看 messages 只有几十 token —— AI 总管的系统提示词、工作区记忆与工具清单都在
    // 上游注入,浏览器和网关的 finalMessages 里看不到。实测这条链路的固定开销约
    // 1.5k token;优先读取按模型/工具面学到的全局隐藏开销,首次仍用 1.5k 基线。
    // 这是展示估算,不参与结算;收尾仍由权威 usage 覆盖并回灌全局校准。
    const learnedPlatformOverhead = await readPromptOverhead(request, platformOverheadKey)
    const fallbackPromptOverhead =
      opts.mode === 'build' || (opts.agentTools?.length ?? 0) > 0 ? 1500 : 0
    const promptOverheadTokens = learnedPlatformOverhead ?? fallbackPromptOverhead
    const estimatedMessageTokens = Math.floor(estimateMessagesTokens(finalMessages))
    const serverPromptTokens = estimatedMessageTokens + promptOverheadTokens
    if (serverPromptTokens > 0) {
      emitNamedEvent(
        session,
        'usage_estimate',
        JSON.stringify({
          type: 'usage_estimate',
          promptTokens: serverPromptTokens,
          messageTokens: estimatedMessageTokens,
          overheadTokens: Math.round(promptOverheadTokens),
          calibrated: learnedPlatformOverhead !== null,
          estimated: true,
          messageId: opts.metadata?.messageId ?? null,
        }),
      )
    }

    // 首事件:压缩通知等
    // 若该流绑定到某个 agent(opts.agentId),在 chunk 顶层注入 agentId,
    // 前端可据此把通知分流到对应 subagent 卡片;缺失时降级为单 agent 模式
    for (const evt of extraFirstEvents) {
      const chunk: Record<string, unknown> = { [evt.key]: evt.payload }
      if (opts.agentId) chunk.agentId = opts.agentId
      // 2026-09-18 立:compaction 升级为标准命名帧 —— `event: compaction` + data 带 type 字段,
      // 与 chunk/done/tool-result 等既有事件同构(此前是 data-only 帧,前端需特判)。
      // 原 `compaction` 键整体保留,既有前端消费路径零变化(纯增量字段 + 增量事件行)。
      if (evt.key === 'compaction') {
        chunk.type = 'compaction'
        emitNamedEvent(session, 'compaction', JSON.stringify(chunk))
        // 批次 3:本地压缩若带 boundary(契约可选字段)才落边界;不带则整笔跳过。
        captureLedgerPayload('compaction', evt.payload)
        continue
      }
      // 2026-09-19 立:budget 用量提醒命名帧 —— payload 即完整 data(顶层平铺,
      // 与契约 SSEEventPayload budget 成员对齐: {type,level,percent,usedTokens,limitTokens,tier?,resetAt?})。
      // 不注入 agentId(用户级提醒,与 subagent 分流无关);emitNamedEvent 编号进 replay buffer,
      // 断线重连走接管/重放路径时随缓冲一并下发。
      if (evt.key === 'budget') {
        emitNamedEvent(session, 'budget', JSON.stringify(evt.payload))
        // 本批次首帧仍是 warning/critical(放行提醒);level='stopped' 才留一行证据。
        captureLedgerPayload('budget', evt.payload)
        continue
      }
      // 2027-01-03:发送前可用性自检把「选模不可用」后台换成了可用模型,这里把标准 fallback 帧
      // 原样平铺发出(type/primary_model/backup_model/reason),前端 onFallback 横幅复用既有路径。
      if (evt.key === 'fallback') {
        emitEvent(session, JSON.stringify(evt.payload))
        continue
      }
      emitEvent(session, JSON.stringify(chunk))
    }

    const controller = session.controller
    // 票71 剩余缺口①(2026-10-31):SSE 生成腿的 chat-sync 帧发射器。
    // 参与门槛与终态帧同一把尺(replayKey = 坐标齐备):降级流没有 (conversationId, messageId),
    // 帧无处认领;插件未注册(裁剪部署/单测)时同样跳过 —— 发射器缺失不得让转发主链抛错。
    // 票71 越权纪律(2026-11-01):广播投递对象只取承载层认证身份。metadata.userId 是
    // 客户端可整写字段 —— 自报优先等于允许任何人把携带本会话消息全文的
    // message:created/patched 帧投递到任意在线用户的连接上(跨用户内容投递)。
    // 正常调用方两值恒同(web/taro 都传本登录态),行为面零变化;被改判的只有伪造值。
    const chatSyncMemberUserId = request.userId
    const chatSyncFrame =
      replayKey &&
      opts.metadata?.conversationId &&
      opts.metadata?.messageId &&
      chatSyncMemberUserId &&
      typeof server.broadcastChatMessageCreated === 'function' &&
      typeof server.broadcastChatMessagePatched === 'function'
        ? createChatSyncStreamFrameEmitter({
            conversationId: opts.metadata.conversationId,
            messageId: opts.metadata.messageId,
            memberUserIds: [chatSyncMemberUserId],
            broadcastCreated: (frame) => server.broadcastChatMessageCreated(frame),
            broadcastPatched: (frame) => server.broadcastChatMessagePatched(frame),
            onError: (phase, err) => {
              request.log.warn(
                {
                  err,
                  phase,
                  conversationId: opts.metadata?.conversationId,
                  messageId: opts.metadata?.messageId,
                },
                'chat-sync SSE 帧发射失败(不阻塞 SSE 主链;下一帧全量 snapshot 自愈)',
              )
            },
          })
        : null
    // 服务端超时兜底:防 ai-service 卡死时连接无限挂起(5 分钟,正常对话远小于此)
    // timedOut 标记用于区分"服务端超时 abort" vs "客户端主动断开 abort"
    let timedOut = false
    // 票 B02 生产端终态切片:三条终态出口在 try/catch/finally 里汇合到这一格 ——
    // 正常收尾由末尾赋值、上游错误/异常由各自分支赋值;null = 本次不宣告终态。
    let terminalReason: ChatSyncTerminalReason | null = null
    const serverTimeout = setTimeout(() => {
      timedOut = true
      sseMetrics.timeouts++
      controller.abort()
    }, 5 * 60_000)
    // 断线不再立即 abort 上游(#22):进 15s 宽限期等重连接管,超时才 abort
    // O64(2026-10-22):信号源 = reply.raw。request.raw(IncomingMessage,Readable autoDestroy)
    // 的 'close' 在 Node≥16 请求体收全即触发(进 handler 前 Fastify 已收完体),真断连不再二次
    // 触发 —— 挂 req 侧则宽限定时器生产形态从不武装。reply.raw 的 'close' 只在断连/完成时触发,
    // 完成路径由下方 finally 先行摘除,且 detachOnClose 自带 finished 守卫(双保险)。
    const onClose = () => detachOnClose(session)
    raw.on('close', onClose)

    try {
      const mergedMetadata = {
        conversationId: opts.metadata?.conversationId,
        // F-02:归属/预算/检索主体只取认证身份,metadata.userId 是客户端可写字段。
        userId: request.userId,
        messageId: opts.metadata?.messageId,
        // 2026-11-27(A4 顺序倒置根治):用户消息 UUID 原样透传上游,ai-service 的
        // metadata 是 dict[str, Any] 且 _fire_callback 整包回显 —— 回调端点把它提到
        // job 顶层后,worker 用它把回复钉在**本轮用户消息**的 turn 上,而不是回调时读 max。
        // 旧客户端/regenerate 不带此键 ⇒ JSON.stringify 省略 ⇒ 行为不变。
        userMessageId: opts.metadata?.userMessageId,
        // 票59(3/3):版本族坐标原样透传上游(ai-service metadata 是 dict[str, Any],
        // _fire_callback 整包回显)→ 回调端点提出进 job 顶层 → worker 落 createMessage 两列。
        // undefined 的键经 JSON.stringify 自动省略 ⇒ 非 regenerate 流形态零变化。
        parentMessageId: opts.metadata?.parentMessageId,
        siblingIndex: opts.metadata?.siblingIndex,
      }
      // G-998168 票5:storage 段(存储/索引读 = repo wiki 百科 + 知识库检索)起表。
      // 两个读都未启用(repoName 缺省且 knowledgeContext 显式关)时该段缺席 ⇒ null;
      // 该段是 prepare 的归因子段(见 StreamOpenTiming.prepareMs 注),非互斥切分。
      const storageSw = opts.repoName || opts.knowledgeContext !== false ? startStopwatch() : null
      let storageSample: ElapsedSample | null = null
      // P1-8(2026-09-13 立):读取「项目百科」总览(失败/未命中一律 null,不阻塞主链路)
      const wiki = await loadRepoWikiContext(mergedMetadata.userId ?? null, opts.repoName)
      // P1 #26(2026-09-16 立):知识库检索注入(失败/未命中一律 null,不阻塞主链路)。
      // 取末尾 user 消息文本(截 500 字符)作 query,检索 top-3 条,折叠进 system prompt 末尾。
      let knowledgeBlock: string | null = null
      if (opts.knowledgeContext !== false) {
        const lastUser = [...finalMessages].reverse().find((m) => m.role === 'user')
        const queryText = lastUser?.content?.slice(0, 500) ?? ''
        const knowledge = await loadKnowledgeContext(mergedMetadata.userId ?? null, queryText)
        knowledgeBlock = knowledge?.block ?? null
        if (knowledge) {
          // P1 #26:命中即合成 citations SSE 事件下发(流首阶段,早于首 token;进 replay buffer,
          // 断线重连自动重放)。复用 #11 前端链路(onCitations → setMessageCitations →
          // CitationBar 渲染 rag 来源标签),前端零新增解析逻辑。
          const citationChunk: Record<string, unknown> = {
            type: 'citations',
            citations: knowledge.citations,
          }
          if (mergedMetadata.messageId) citationChunk.messageId = mergedMetadata.messageId
          emitEvent(session, JSON.stringify(citationChunk))
          console.warn('[KnowledgeContext] hit:', {
            conversationTail: mergedMetadata.conversationId?.slice(-4),
            hitCount: knowledge.hitCount,
            citationCount: knowledge.citations.length,
            blockLength: knowledge.block.length,
          })
        }
      }
      // storage 段止于两个读完成(其后的字符串折叠/合成是纯内存操作,归 prepare 尾巴)
      if (storageSw) storageSample = storageSw.stop()
      // 与 wiki_context 合计限制在 20000 字符内:知识块超长时截断,防撑爆上下文窗口
      if (knowledgeBlock) {
        const wikiLen = wiki?.content?.length ?? 0
        // F-386: 预算不足时保留收尾数据边界声明,不让截断削掉边界
        knowledgeBlock = clampKnowledgeBlock(knowledgeBlock, 20000 - wikiLen)
      }
      // 折叠知识块进 system_prompt 末尾(用户自定义 systemPrompt 在前,knowledge 在后)
      let finalSystemPrompt: string | undefined = opts.systemPrompt
      if (knowledgeBlock) {
        finalSystemPrompt = opts.systemPrompt
          ? `${opts.systemPrompt}\n\n${knowledgeBlock}`
          : knowledgeBlock
      }
      // G-998168 票5:prepare 段到"发起上游连接前"为止(票面字面语义:入口 → 发起上游
      // 连接前);connect 段:发起上游请求 → 拿到响应头。
      const prepareSample = prepareSw.stop()
      const connectSw = startStopwatch()
      const resp = await aiServiceFetchStream(request, '/api/llm/complete/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: request.headers.authorization ?? '',
          ...(typeof request.headers['x-ihui-paid-consent'] === 'string'
            ? { 'x-ihui-paid-consent': request.headers['x-ihui-paid-consent'] }
            : {}),
        },
        body: JSON.stringify({
          messages: finalMessages,
          sessionId: opts.sessionId,
          // 差距①(2026-10-30 立):inputId 原样透传,上游 admission 帧按它回显配对
          // (undefined 时 JSON.stringify 自动省略,旧客户端零变化)。
          inputId: opts.inputId,
          // Steer(2026-09-19 立):流会话 ID 透传,ai-service 以此为键注册 steer 队列
          // (_steer_sessions[session_id],优先于 workspace_context 自生成 id);
          // 工具循环每轮 LLM 调用前 drain 注入。null 时省略不注入(降级流)。
          streamSessionId: upstreamSessionId ?? undefined,
          model: opts.resolvedModel,
          agentId: opts.agentId,
          materialContent: opts.materialContent,
          workspacePath: opts.workspacePath,
          // 2026-09-04 修复:浏览器端工作区上下文透传(此前在网关层被丢弃,见 schema 注释)。
          // undefined 时 JSON.stringify 自动省略,不注入上游请求。
          workspace_context: opts.workspaceContext,
          // P1-8(2026-09-13 立):项目百科透传(undefined 时 JSON.stringify 自动省略,不注入上游请求)。
          wiki_context: wiki?.content,
          wiki_repo: wiki?.repoName,
          contextLimit: opts.contextLimit ?? 0,
          // 2026-07-27 修复 tool loop 不触发:API 层接收前端驼峰 agentTools,
          // 透传到 ai-service 必须用下划线 agent_tools(Pydantic schema 字段名)。
          // 原代码透传 agentTools(驼峰)→ ai-service 端 Field(None) 默认值 None,
          // tool loop 入口 `if req.agent_tools:` 永远 false,从未触发工具调用。
          agent_tools: opts.agentTools,
          plan_mode: opts.planMode,
          mode: opts.mode,
          // V3 #58(2026-09-26 立):权限模式档位透传(snake_case 对齐 ai-service
          // Pydantic 字段名 permission_mode)。undefined 时 JSON.stringify 自动省略,
          // ai-service 端按 default 档处理(高危工具需审批)。
          permission_mode: opts.permissionMode,
          // 79 号票(2026-10-18 立):权限双轴两轴档位透传(camel 入 / snake 出,
          // 与 permission_mode、reasoning_effort 同区同规)。undefined 时 JSON.stringify
          // 省略该 key ⇒ ai-service 侧 resolve 得到 None ⇒ 裁决门整段跳过,旧客户端零变化。
          sandbox_mode: opts.sandboxMode,
          approval_policy: opts.approvalPolicy,
          // D130(2026-09-30 立):推理强度档位 camel 入 / snake 出(与 permission_mode、top_p 同区同规)。
          // undefined 时 JSON.stringify 省略该 key ⇒ 不发字段,ai-service 按默认档处理。
          // 票第 8 栏点名的静默失效就在这一行:删掉它,前端选了档而上游收不到,界面仍一切正常。
          reasoning_effort: opts.reasoningEffort,
          // 原生 function calling 透传:字段名与 ai-service LLMCompleteRequest
          // (tools: list[dict] | None, tool_choice: str | dict | None) 对齐;
          // undefined 时 JSON.stringify 省略该 key,不会注入到上游请求。
          tools: opts.tools,
          tool_choice: opts.toolChoice,
          // P1-7(2026-09-13 立):高级参数面板透传(snake_case 对齐 ai-service Pydantic 字段名)。
          // undefined 时 JSON.stringify 自动省略,不注入上游请求。
          temperature: opts.temperature,
          top_p: opts.topP,
          top_k: opts.topK,
          max_tokens: opts.maxTokens,
          // P1 #26(2026-09-16 立):system_prompt 已折叠知识库检索块(末尾追加,knowledgeContext 默认开)
          system_prompt: finalSystemPrompt,
          metadata: mergedMetadata,
        }),
        signal: controller.signal,
      })

      if (!resp.ok || !resp.body) {
        sseMetrics.upstreamErrors++
        const errText = await resp.text().catch(() => '')
        // 上游错误响应完整透传:尝试 JSON.parse,若成功则原样透传 {errorCode, message, ...}
        // 前端可基于 errorCode 做精准提示(如 MODEL_NOT_CONFIGURED → 提示用户切换模型)
        let errChunk: Record<string, unknown>
        try {
          const parsed = JSON.parse(errText) as Record<string, unknown>
          if (typeof parsed === 'object' && parsed !== null) {
            errChunk = parsed
            // 业务错误帧归一化：ai-service 的 403/422 等 JSON 只带 errorCode/message，
            // 没有 type/error/code 时 SSE 解析层会把它当正文帧静默丢弃。补齐 type 让
            // 端上走 onError，并保留 providerCode/modelId 供付费授权确认弹窗使用。
            if (
              typeof parsed.errorCode === 'string' &&
              parsed.type === undefined &&
              parsed.error === undefined &&
              parsed.code === undefined
            ) {
              errChunk.type = 'error'
            }
          } else {
            errChunk = { error: `upstream ${resp.status}: ${errText.slice(0, 200)}` }
          }
        } catch {
          errChunk = { error: `upstream ${resp.status}: ${errText.slice(0, 200)}` }
        }
        if (opts.agentId) errChunk.agentId = opts.agentId
        emitEvent(session, JSON.stringify(errChunk))
        // 上游未建连/HTTP 错误 ⇒ 生成期错误(不是客户端中止),终态按 error 宣告。
        terminalReason = 'error'
        return
      }

      // G-998168 票5:connect 段止于响应头到达;**只有建连成功才翻转 cold-start 标记**
      // (失败连接不产生"可复用连接",下一次仍按冷启计)。
      const connectSample = connectSw.stop()
      const coldStart = !aiServiceStreamConnectedOnce
      aiServiceStreamConnectedOnce = true
      // firstByte 段:响应头 → 首个上游字节(首个 read 返回即停,见转发循环)。
      const firstByteSw = startStopwatch()
      let firstByteSample: ElapsedSample | null = null
      // openTiming 只在首个上游字节后才能算齐(firstByteMs 依赖首读),故注入点在转发循环
      // 的首个 JSON data 行(见下);extraFirstEvents 发送于 fetch 之前,物理上装不下它。
      let openTimingPending: StreamOpenTiming | null = null
      // 逐行注入 agentId:ai-service 返回的 token chunk 默认不带 agentId,
      // 这里对 JSON 格式的 data: 行注入顶层 agentId,让前端能按 agentId 分流到 subagent 卡片。
      // Vercel AI SDK `0:"token"` 格式同样经 emitUpstreamLine 编号+缓冲(#22),透传原样。
      const reader = resp.body.getReader()
      const decoder = new TextDecoder()
      let streamBuffer = ''
      // D1(2026-09-19 立):命名事件配对缓冲 —— `event: usage` 行的事件名暂存,
      // 下一行 `data:` 配对为编号命名帧(emitNamedEvent:编号 + 进回放缓冲)。
      let pendingNamedEvent: string | null = null
      // 票 B02 生产端终态切片:上游 done 帧携带的 finishReason(G-425,llm_gateway 收尾帧)。
      // 预筛按带引号的键匹配,OpenAI 风格的 `"finish_reason":null` 是另一种拼写、不命中,
      // 故热路径只在真正的收尾帧上付一次 JSON.parse。
      let upstreamFinishReason: string | undefined
      // 重放窗口放弃 ⇒ 服务端主动中止透传;此时 loop 是正常 break 退出,
      // 但收尾原因不是 stop,须单独记,不能把"半截流"宣告成正常结束。
      let streamAbandoned = false
      for (;;) {
        const { done, value } = await reader.read()
        // G-998168 票5:首次 read 返回即停 firstByte 段(空流时 done 分支同样停表 ——
        // 该段测的是"等到首个读返回",此后构造完整分段对象,等待注入首帧)。
        if (firstByteSample === null) {
          firstByteSample = firstByteSw.stop()
          openTimingPending = buildStreamOpenTiming({
            prepareSample,
            connectSample,
            firstByteSample,
            storageSample,
            coldStart,
          })
          // D690 触发面对位:新生流首字节已到(重放臂此刻已读完待决表、重放帧已在途),
          // 原上游此刻取消不再抢跑重放读表(单消费者不变量在此收口,交接窗口有界)。
          if (livePrevious && !livePrevious.controller.signal.aborted)
            livePrevious.controller.abort()
        }
        if (done) break
        streamBuffer += decoder.decode(value, { stream: true })
        let nl: number
        while ((nl = streamBuffer.indexOf('\n')) !== -1) {
          const line = streamBuffer.slice(0, nl).replace(/\r$/, '')
          streamBuffer = streamBuffer.slice(nl + 1)
          // 终态 reason 的唯一证据源:done 帧的 finishReason(见上方 upstreamFinishReason 注释)。
          // 只取 `type==='done'` 的帧;chunk 里同名字段(若有)不参与收尾判定。
          if (line.startsWith('data:') && line.includes('"finishReason"')) {
            try {
              const doneFrame = JSON.parse(line.slice(5).replace(/^\s/, '')) as {
                type?: unknown
                finishReason?: unknown
              }
              if (doneFrame.type === 'done' && typeof doneFrame.finishReason === 'string') {
                upstreamFinishReason = doneFrame.finishReason
              }
            } catch {
              /* 非 JSON data 行,透传,不取收尾原因 */
            }
          }
          // 票71 剩余缺口①(2026-10-31):从**原样**转发线里采集主对话正文,聚合成 chat-sync
          // message:patched(snapshot 全量)广播。只读不改帧 —— 下方所有透传分支逐字节照旧。
          // 只认 `{"type":"chunk"|"reasoning","content":...}` 两型(ai-service 主格式,
          // sse_contract.py 同源);子代理帧(agentId ≠ 本次绑定)不并入主消息 ——
          // 与 api-client onAgentDelta / onDelta 的分流判据同源。persona 回贴的 agentId
          // 由网关在 emit 前注入,这里看到的是上游原样行,故 persona 正文照常采集。
          if (chatSyncFrame && line.startsWith('data:') && line.includes('"type"')) {
            const rawData = line.slice(5).replace(/^\s/, '')
            if (rawData.startsWith('{')) {
              try {
                const frame = JSON.parse(rawData) as Record<string, unknown>
                const frameAgentId = typeof frame.agentId === 'string' ? frame.agentId : null
                const belongsToMain = frameAgentId === null || frameAgentId === opts.agentId
                if (belongsToMain) {
                  if (frame.type === 'chunk' && typeof frame.content === 'string') {
                    chatSyncFrame.appendContent(frame.content)
                  } else if (frame.type === 'reasoning' && typeof frame.content === 'string') {
                    chatSyncFrame.appendReasoning(frame.content)
                  } else if (
                    frame.type === 'tool-call-start' ||
                    frame.type === 'tool-result' ||
                    frame.type === 'plan_updated' ||
                    frame.type === 'terminal_start' ||
                    frame.type === 'terminal_end'
                  ) {
                    chatSyncFrame.appendExecutionFrame(frame)
                  }
                }
                // done 帧到达即内容已完整:提前冲掉尾巴,终态帧(rev=链头)不必等 finally。
                if (frame.type === 'done') void chatSyncFrame.flush()
              } catch {
                /* 非 JSON data 行,透传,不采集 */
              }
            }
          }
          // D1(2026-09-19 立):usage 命名帧透传 —— `event: usage` 已暂存事件名时,
          // 将紧随的 `data:` 行配对为编号命名帧(emitNamedEvent:编号 + 进回放缓冲,
          // 重放后仍是合法命名帧,与 compaction 首事件同源机制)。usage 来自主聊天链路,
          // 不经过 agentId 注入分支(上方 continue 已跳过),避免污染计量帧。
          if (pendingNamedEvent) {
            const data = line.startsWith('data:') ? line.slice(5).replace(/^\s/, '') : null
            if (data && data !== '[DONE]') {
              // 批次 3(2026-11-06):转发前旁路采集 usage/budget/compaction 三类命名帧的账本载荷。
              // 解析失败/形状不合契约只在 store 内 debug,帧本身照旧原样编号转发。
              if (
                pendingNamedEvent === 'usage' ||
                pendingNamedEvent === 'budget' ||
                pendingNamedEvent === 'compaction'
              ) {
                try {
                  captureLedgerPayload(pendingNamedEvent, JSON.parse(data))
                } catch {
                  /* 非 JSON 命名帧:不采集,照旧透传 */
                }
              }
              emitNamedEvent(session, pendingNamedEvent, data)
              pendingNamedEvent = null
              continue
            }
            // data 行缺失(异常帧):回退为通用行透传,避免丢帧
            pendingNamedEvent = null
          }
          // D1(2026-09-19 立):命名帧配对缓冲 —— `event:` 行暂存事件名,下一行 `data:`
          // 配对为编号命名帧(emitNamedEvent:两行整体进回放缓冲,重放保留事件名)。
          // 2026-09-19 扩展:usage + steer/fallback(本任务新增契约事件,与 usage 同为
          // _sse() 构造形态),断线重连重放需同等保真 —— 否则 steer 引导记录与
          // fallback 降级通知在重放后丢事件名,前端 onSteer/onFallback 不触发。
          // 其余命名帧(plan_updated/tool-summary/citations)维持原样透传:其 data
          // 行需走下方 agentId 注入分支(绑 agent 对话的 subagent 分流),通用化捕获会跳过。
          // 2026-11-06(批次 3):budget(硬停止终态)与 compaction(压缩边界)同为**会话级**
          // 命名帧,不含 subagent 分流语义 ⇒ 并入同一配对缓冲,重连重放时账本帧仍保真。
          // V3 #58(2026-09-26 立):tool-approval(主对话流工具审批门)同样走原样
          // 行透传 —— event: 行 + data: 行经 emitUpstreamLine 编号进回放缓冲,
          // 断线重连重放后仍是合法命名帧;前端 streamChat 按 data.type 分流解析,
          // 决策回传走 ai-service 流级端点(与 postToolResult 同族,不经网关)。
          const evMatch = /^event:\s*(usage|steer|fallback|budget|compaction)\s*$/.exec(line)
          if (evMatch) {
            pendingNamedEvent = evMatch[1] ?? null
            continue
          }
          // 批次 3(2026-11-06):ai-service 的压缩帧是 **data-only**
          // (`data: {"compaction":{…,"boundary":{…}}}` 无 `event:` 行,见
          // ai-service/app/routers/llm.py::_compaction_frame —— 载荷只有 compaction 键,
          // **没有** type 字段),不落入上方命名帧配对分支 ⇒ 用廉价子串预筛后旁路捕获。
          // 判据只认顶层 compaction 对象:解析失败或旧帧不带 boundary 时照旧透传。
          if (line.startsWith('data:') && line.includes('"compaction"')) {
            const captureData = line.slice(5).replace(/^\s/, '')
            try {
              const json = JSON.parse(captureData) as Record<string, unknown>
              if (json.compaction && typeof json.compaction === 'object') {
                captureLedgerPayload('compaction', json.compaction)
              }
            } catch {
              /* 非 JSON data 行:透传,不捕获 */
            }
          }
          // G-998168 票5:openTiming 注入(仅一次)—— 挂在客户端看到的**首帧**数据载荷上
          // (additive optional 字段,非新增命名事件:契约文件/事件名集合零变化,
          // 老客户端按未知字段忽略)。刻意不注入 usage/steer/fallback 命名帧(上方
          // pendingNamedEvent 分支已 continue),计量帧保持纯净;非 JSON data 行
          // (Vercel `0:"..."` 协议)不解析,注入机会顺延到下一个 JSON data 行。
          if (openTimingPending && line.startsWith('data:') && !line.startsWith('data: [DONE]')) {
            const data = line.slice(5).replace(/^\s/, '')
            if (data && data !== '[DONE]' && data.startsWith('{')) {
              try {
                const json = JSON.parse(data) as Record<string, unknown>
                if (typeof json === 'object' && json !== null) {
                  json.openTiming = openTimingPending
                  openTimingPending = null
                  if (opts.agentId && !json.agentId) json.agentId = opts.agentId
                  emitUpstreamLine(session, `data: ${JSON.stringify(json)}`)
                  continue
                }
              } catch {
                /* 非 JSON,透传,等下一个 JSON data 行 */
              }
            }
          }
          // D64⑤(2026-10-14 立)元素包捕获:subagent 帧族(spawn/progress/end)此前只有
          // SSE 透传、零落库通道 —— 重载会话后子代理卡无法回放。网关是唯一既看得到这些
          // 帧、又握有 (conversationId, messageId) 关联键的后端点(ai-service 回调不含该族),
          // 故在透传路径上边转发边收窄落库:先追加进暂存表 chat_element_packs(键 =
          // conversationId + 前端占位 messageId,与 ai-callback metadata 回显同源),
          // worker 落 assistant 消息时原子取走并归并进 metadata.elementPack。
          // 便宜预筛(subagent_ 子串)挡住 chunk 热路径,不为捕获付逐帧 JSON.parse;
          // 捕获失败只 warn,绝不打断透传主链路(与 bindMessagePermissionStamp 同纪律)。
          // 降级流(无 metadata,无 replayKey)没有关联键,整帧跳过 —— 与 replay buffer 同策略。
          if (
            replayKey &&
            line.startsWith('data:') &&
            line.includes('subagent_') &&
            opts.metadata?.conversationId &&
            opts.metadata?.messageId
          ) {
            const captureData = line.slice(5).replace(/^\s/, '')
            try {
              const frame = collectElementPackFrame(JSON.parse(captureData))
              if (frame) {
                void appendElementPackFrame(
                  opts.metadata.conversationId,
                  opts.metadata.messageId,
                  frame as unknown as Record<string, unknown>,
                ).catch((e: unknown) => {
                  request.log.warn(
                    { err: errorMessage(e), replayKey },
                    '[ElementPack] 暂存追加失败(不阻塞透传)',
                  )
                })
              }
            } catch {
              /* 非 JSON data 行,透传,不捕获 */
            }
          }
          if (opts.agentId && line.startsWith('data:') && !line.startsWith('data: [DONE]')) {
            const data = line.slice(5).replace(/^\s/, '')
            // 仅对 JSON 对象注入;Vercel AI SDK `0:"..."` / 纯文本透传
            if (data && data !== '[DONE]' && data.startsWith('{')) {
              try {
                const json = JSON.parse(data) as Record<string, unknown>
                if (typeof json === 'object' && json !== null && !json.agentId) {
                  json.agentId = opts.agentId
                  emitUpstreamLine(session, `data: ${JSON.stringify(json)}`)
                  continue
                }
              } catch {
                /* 非 JSON,透传 */
              }
            }
          }
          emitUpstreamLine(session, line)
        }
        // G-714 ④:饱和即暂停 drain —— 上游读循环在这里停一停,等 socket 把在途字节吐干净,
        // 而不是继续把生成结果堆进缓冲区、把「未确认」养成「放弃」。
        // 返回 'abandoned'(窗口已被显式放弃、告知帧已写出)⇒ 停止透传并中止上游,
        // 由客户端按「不带 Last-Event-ID 重新订阅」的全量语义恢复(见上方降级分支)。
        if ((await waitForReplayHeadroom(session)) === 'abandoned') {
          request.log.warn(
            { replayKey, seqAtAbandon: session.seq },
            '[SSEReplay] 重放窗口已放弃 ⇒ 停止透传,等待客户端全量重取',
          )
          controller.abort()
          streamAbandoned = true
          break
        }
      }
      if (streamBuffer && session.raw) session.raw.write(streamBuffer)
      // 正常收尾:done 帧的 finishReason 是唯一证据;缺失(老上游/降级)按 stop,
      // 而重放窗口放弃是服务端侧中止,不能伪装成正常结束(aborted 是闭集里唯一的"停止"档)。
      terminalReason = streamAbandoned
        ? 'aborted'
        : terminalReasonFromFinishReason(upstreamFinishReason)
    } catch (e) {
      const msg =
        (e as Error).name === 'AbortError'
          ? timedOut
            ? '服务端超时'
            : '客户端断开'
          : (e as Error).message
      const errChunk: Record<string, unknown> = { error: msg }
      if (opts.agentId) errChunk.agentId = opts.agentId
      emitEvent(session, JSON.stringify(errChunk))
      // AbortError:客户端主动停止 ⇒ aborted;服务端超时不是用户意图,按 error 宣告。
      // 其余异常 = 生成期错误(上游/网关),同样 error。
      terminalReason = (e as Error).name === 'AbortError' && !timedOut ? 'aborted' : 'error'
    } finally {
      raw.off('close', onClose)
      clearTimeout(serverTimeout)
      // 心跳必须先于 finishSession 停止:停止后再收尾,避免会话摘除后定时器仍持有 raw。
      stopHeartbeat()
      // D690 触发面对位:新生流没走到首字节(建连失败/错误/提前中止)时,被复用退役的
      // 原上游不得悬空 —— 其宽限定时器已在退役时撤销,此处是唯一收口点。
      if (livePrevious && !livePrevious.controller.signal.aborted) livePrevious.controller.abort()
      finishSession(session)
      ;(session.raw ?? raw).end()
      // 票 B02 生产端终态切片:终态帧走 WS 房间广播(at-least-once),与 SSE 字节流正交,
      // 故在响应收尾之后 fire-and-forget。坐标缺一(降级流 / 无 metadata)⇒ 本就不参与
      // chat-sync(与 replayKey 同一条门槛),不发帧;发射失败只出声,绝不回写已完成的响应。
      //
      // 票71 剩余缺口①(2026-10-31):先冲掉 created/patched 的尾巴,再发终态 ——
      // 终态的 rev = 终结时的链头(只读账本),排在未落地的 patched 之前会让端侧把终态判 stale。
      const flushedFrames: Promise<void> = chatSyncFrame ? chatSyncFrame.flush() : Promise.resolve()
      if (terminalReason !== null && replayKey) {
        // 收尾时刻快照:let 在 then 闭包里会丢窄化(闭包可能在后续赋值后才执行)
        const reason = terminalReason
        const conversationId = opts.metadata?.conversationId
        const messageId = opts.metadata?.messageId
        // 票71 越权纪律(2026-11-01):与 created/patched 腿同一把尺 —— 投递对象只取
        // 承载层认证身份,不信客户端自报的 metadata.userId(伪造值会把终态帧送给他人)。
        const memberUserId = request.userId
        // 运行期护栏:本路由的既有单测/裁剪部署可能未注册 ws-broadcast 插件,
        // 此时终态帧无处可发 —— 跳过,不得让收尾路径抛错。
        if (
          conversationId &&
          messageId &&
          memberUserId &&
          typeof server.broadcastChatMessageTerminal === 'function'
        ) {
          void flushedFrames
            .then(() =>
              server.broadcastChatMessageTerminal({
                conversationId,
                memberUserIds: [memberUserId],
                messageId,
                reason,
              }),
            )
            .catch((err: unknown) => {
              request.log.warn(
                { err, conversationId, messageId, reason },
                'chat 消息终态房间广播发射失败(流已收尾,另一端退回打开会话时拉取)',
              )
            })
          // 生成期错误（上游/网关）不是用户主动停止：手机若已切后台，必须以系统通知告知，
          // 否则用户会以为 AI 还在生成。aborted（用户主动停止）不发。
          if (reason === 'error' && memberUserId) {
            void notifyUser(server, {
              userId: memberUserId,
              type: 'system',
              title: 'AI 回复生成失败',
              content: '生成过程中出现错误，点开会话查看并重试。',
              data: {
                kind: 'ai_error',
                event: 'failed',
                conversationId,
                messageId,
                clickUrl: `https://www.aizhs.top/chat?conversationId=${encodeURIComponent(conversationId)}&messageId=${encodeURIComponent(messageId)}`,
              },
              idempotencyKey: `ai-stream-error:${conversationId}:${messageId}`,
            }).catch((err: unknown) => {
              request.log.warn({ err, conversationId, messageId }, 'AI 生成失败的系统通知发送失败')
            })
          }
        }
      }
    }
  }

  // 运行时付费模型确认弹窗用：只读平台付费渠道与模型清单（脱敏，无密钥、无管理权限要求）。
  server.get('/paid-channel-catalog', async (request, reply) => {
    try {
      const configs = await db
        .select({
          id: aiModelConfig.id,
          name: aiModelConfig.name,
          providerCode: aiModelConfig.providerCode,
          apiKeyEnc: aiModelConfig.apiKeyEnc,
          defaultModelId: aiModelConfig.defaultModelId,
        })
        .from(aiModelConfig)
        .where(and(isNull(aiModelConfig.ownerUuid), eq(aiModelConfig.enabled, true)))
        .orderBy(aiModelConfig.sortOrder, aiModelConfig.id)
      const paidConfigs = configs.filter(
        (cfg) => Boolean(cfg.apiKeyEnc) && !isNonPaidProviderCode(cfg.providerCode),
      )
      const ids = paidConfigs.map((cfg) => cfg.id)
      const modelRows = ids.length
        ? await db
            .select({
              configId: aiModelConfigModels.configId,
              modelId: aiModelConfigModels.modelId,
              displayName: aiModelConfigModels.displayName,
            })
            .from(aiModelConfigModels)
            .where(inArray(aiModelConfigModels.configId, ids))
            .orderBy(aiModelConfigModels.modelId)
        : []
      const modelsByConfig = new Map<
        number,
        Array<{ modelId: string; displayName: string | null }>
      >()
      for (const row of modelRows) {
        const list = modelsByConfig.get(row.configId) ?? []
        list.push({ modelId: row.modelId, displayName: row.displayName })
        modelsByConfig.set(row.configId, list)
      }
      const channels = paidConfigs.map((cfg) => {
        const models = modelsByConfig.get(cfg.id) ?? []
        if (models.length === 0 && cfg.defaultModelId) {
          models.push({ modelId: cfg.defaultModelId, displayName: null })
        }
        return { id: cfg.id, name: cfg.name, providerCode: cfg.providerCode, models }
      })
      mergePlatformDirectPaidChannels(channels)
      return reply.send(success({ channels }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '加载付费模型清单失败'))
    }
  })

  // 运行时付费模型单次同意：管理员在确认弹窗勾选模型后签发短票，不写全局白名单。
  server.post(
    '/paid-channel-consent',
    {
      config: {
        rateLimit: {
          max: 20,
          timeWindow: '1 minute',
          keyGenerator: (req) => req.userId || req.ip,
        },
      },
    },
    async (request, reply) => {
      const principal = buildPrincipal(request)
      if (!principal || principal.roleId < 1) {
        return reply.status(403).send(error(403, '只有管理员可以确认付费模型授权'))
      }
      const parsed = paidConsentSchema.safeParse(request.body)
      if (!parsed.success) {
        const rawAllowed = (request.body as { allowedModels?: unknown } | null)?.allowedModels
        const tooMany = Array.isArray(rawAllowed) && rawAllowed.length > PAID_CONSENT_MAX_MODELS
        return reply
          .status(400)
          .send(
            error(
              400,
              tooMany
                ? `单次最多选择 ${PAID_CONSENT_MAX_MODELS} 个付费模型`
                : '请至少选择一个允许使用的付费模型',
            ),
          )
      }
      const filtered = parsed.data.allowedModels.filter(
        (entry) => !isNonPaidProviderCode(entry.providerCode),
      )
      if (filtered.length === 0) {
        return reply.status(400).send(error(400, '请选择平台付费模型'))
      }
      try {
        const minted = await mintPaidChannelConsentToken({
          userId: principal.subjectId,
          allowedModels: filtered,
        })
        return reply.send(success(minted))
      } catch (e) {
        request.log.error({ err: e }, '签发付费模型单次同意票失败')
        return reply.status(500).send(error(500, '保存本次授权失败，请稍后重试'))
      }
    },
  )

  server.post(
    '/chat/stream',
    {
      config: {
        rateLimit: {
          max: 20,
          timeWindow: '1 minute',
          keyGenerator: (req) => req.userId || req.ip,
        },
      },
    },
    async (request, reply) => {
      const parsed = chatStreamSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const {
        messages: rawMessages,
        attachments,
        sessionId,
        // 差距①(2026-10-30 立):inputId —— 不在这里解构就会被静默留在 parsed.data 里
        // ⇒ 上游收不到而界面看着正常(同 D130/sandboxMode 那一型)。
        inputId,
        model: modelInput,
        modelId: modelIdInput,
        agentId,
        materialContent,
        workspacePath,
        workspaceContext,
        repoName,
        contextLimit,
        agentTools,
        agentToolLoop,
        plan_mode: planMode,
        mode,
        // V3 #58(2026-09-26 立):权限模式档位(工具审批门),透传到 ai-service
        permissionMode,
        // 79 号票:权限双轴两轴档位 —— 与 permissionMode 同区同规。schema 已声明这两键,
        // 不在这里解构就会被静默留在 parsed.data 里 ⇒ 上游收不到而界面看着正常(同 D130 那型)。
        sandboxMode,
        approvalPolicy,
        // D130(2026-09-30 立):推理强度档位(chatAnswerSchema extends chatStreamSchema,
        // 续答同样支持 —— 不在这里解构就会被静默留在 parsed.data 里,链路掐断)。
        reasoningEffort,
        tools,
        tool_choice: toolChoice,
        temperature,
        topP,
        topK,
        maxTokens,
        systemPrompt,
        knowledgeContext,
        metadata,
      } = parsed.data
      // 2026-12-22 李总定规:限免上游变体不再作为独立对外模型,历史请求统一归一到正常模型。
      const model = modelInput ? canonicalPoolPublicModelId(modelInput) : modelInput
      const modelId = modelIdInput ? canonicalPoolPublicModelId(modelIdInput) : modelIdInput
      // 2026-12-04 立:确定性动作短路(入口层) —— 命中"清空本账号全部对话"时不进模型、
      // 不进计费占位,直接落库并回一帧回答。实测该请求走"自动"模型时进的是号池转发,
      // 且 prepare/计费链会把首包拖过 15s 触发前端重发、撞 REQUEST_IN_PROGRESS 409;
      // 该动作不需要模型参与,没有等待的理由。
      {
        const _lastUser = [...rawMessages].reverse().find((m) => m.role === 'user')
        const _text = typeof _lastUser?.content === 'string' ? _lastUser.content : ''
        const _convId = (metadata as Record<string, unknown> | undefined)?.conversationId
        const _hit =
          typeof _convId === 'string' &&
          request.userId &&
          (/(所有|全部|全量|整个账号|本账号|名下|账号下)[^。！？\n]{0,12}(对话|会话|聊天)[^。！？\n]{0,12}(删|清空|清除)/.test(
            _text,
          ) ||
            /(删掉|删除|清空|清除)[^。！？\n]{0,12}(所有|全部)[^。！？\n]{0,8}(对话|会话|聊天)/.test(
              _text,
            ))
        if (_hit) {
          const _ids = await listConversationIdsForUser(request.userId as string, _convId as string)
          const _removed = await deleteAllConversations(request.userId as string, _convId as string)
          const _deleted = Math.max(_removed.length, _ids.length)
          const _msg = `已清空本账号下 ${_deleted} 条对话记录，当前这条对话已保留。如还需要把当前这条也删掉，下一轮单独说一声即可。`
          request.log.warn(
            { userId: request.userId, deleted: _deleted },
            '[conv-delete-all] route short-circuit',
          )
          const _sseHeaders: Record<string, string> = {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
            'X-Accel-Buffering': 'no',
          }
          Object.assign(
            _sseHeaders,
            buildSseCorsHeaders(
              request.headers.origin as string | undefined,
              config.CORS_ORIGIN,
              config.EXTENSION_IDS,
            ),
          )
          reply.raw.writeHead(200, _sseHeaders)
          reply.raw.write(
            `event: chunk\ndata: ${JSON.stringify({ type: 'chunk', content: _msg })}\n\n`,
          )
          reply.raw.write(
            `event: done\ndata: ${JSON.stringify({ type: 'done', model: model ?? modelId ?? null, usage: null, stub: false })}\n\n`,
          )
          reply.raw.end()
          return
        }
      }
      let resolvedModel = model ?? modelId

      // F-03:先核会话归属(含 SSE 重放接管前的入口),非本人/不存在直接 404。
      // 2026-11-27:保留整行 conversation 供会话级附件索引读取(不再二次查询)。
      const ownedConversation = metadata?.conversationId
        ? await findConversationById(metadata.conversationId)
        : undefined
      if (
        metadata?.conversationId &&
        (!ownedConversation || ownedConversation.userId !== request.userId)
      ) {
        return reply.status(404).send(error(404, '会话不存在'))
      }

      // F-300:把"这条回答在哪一档权限下生成"在**请求处理时**落成不可变事实
      // (按 messageId 索引),回调侧按键读取 —— 不再依赖会话级 workspacePath,
      // 客户端伪造路径也拿不到更宽的徽章。
      // 幂等(同一 messageId 首发即定),且绝不阻塞流式主链路 —— 失败只 warn。
      if (workspacePath && metadata?.conversationId && metadata?.messageId && request.userId) {
        void bindMessagePermissionStamp(
          metadata.conversationId,
          request.userId,
          metadata.messageId,
          workspacePath,
        ).catch((e: unknown) => {
          request.log.warn(
            { err: errorMessage(e) },
            '[permission-stamp] 会话工作区绑定失败(不阻塞对话)',
          )
        })
      }

      // P38 跨端同步:修复 messages 结构异常(非法 role/空 content/连续重复/开头 assistant/末尾无响应 user)
      // 共享函数 @ihui/types/message-repair,与 CLI repairSessionHistory / ai-service repair_messages 同源
      // keepTrailingUser: 末尾 user 是本次发送的输入,必须保留(否则模型只能看到旧上下文)
      // CLI 自执行工具回路例外:repairMessages 会剥掉 assistant.tool_calls 与
      // tool_call_id,导致上游收到孤立的 role:'tool' 后重复调用同一工具。CLI 的
      // 消息由 schema 已校验,这里原样透传。
      let repairedMessages: ChatMessage[]
      if (agentToolLoop) {
        repairedMessages = rawMessages as unknown as ChatMessage[]
      } else {
        repairedMessages = repairMessages(rawMessages as Parameters<typeof repairMessages>[0], {
          keepTrailingUser: true,
        }).repaired as unknown as ChatMessage[]
      }
      const messages = repairedMessages

      // 2026-11-27 立:主对话附件正文注入。
      // 客户端只上送 fileId;此处按登记表取回字节、提正文,再并进**本轮最后一条 user**
      // 的 content。之所以不新建 system 消息,是因为不同上游对 system 位置支持不一致;
      // 之所以放在压缩前,是让 60k 附件正文也进入 token 预算与 88% 压缩判定。
      //
      // 会话级续读(同日追加):用户下一轮只说“继续”时没有新的 attachments,
      // 从最近带附件的 user 消息 metadata 里取回 fileId 再读一次。否则消息落库后
      // fileId 丢失,模型只剩上一轮回答,追问就断。当前轮有附件时不回看历史,
      // 避免把旧文件与新文件一起塞满上下文。
      let contextAttachments = attachments ?? []
      let attachmentSource: 'current' | 'conversation' = 'current'
      // 2026-11-27 追加:附件正文注入后,必须让主 Agent 直接消费正文,而不是把
      // `> 📎 文件名` 当成工作区路径再派生子代理去 list_files/read_file。
      // 这是「文件已上传但 AI 说看不到」的真实断点:主轮正文其实有,子代理任务只带文件名。
      let attachmentUsageGuard = ''
      let effectiveSystemPrompt = systemPrompt
      if (contextAttachments.length === 0 && metadata?.conversationId && request.userId) {
        // 优先读会话级索引:上下文压缩会 replaceMessages,消息级 metadata 随旧行消失,
        // 会话级 recentAttachments 仍保留最近一次上传的 fileId。
        const conversationMeta =
          typeof ownedConversation?.metadata === 'object' && ownedConversation.metadata !== null
            ? (ownedConversation.metadata as Record<string, unknown>)
            : null
        const registryAttachments = collectPersistedAttachments([
          {
            role: 'user',
            metadata: {
              attachments: conversationMeta?.recentAttachments,
            },
          },
        ])
        if (registryAttachments.length > 0) {
          contextAttachments = registryAttachments
          attachmentSource = 'conversation'
        } else {
          try {
            const recentAttachmentMessages = await findRecentUserAttachmentMessages(
              metadata.conversationId,
              MAX_CONVERSATION_ATTACHMENT_MESSAGES,
            )
            const persistedAttachments = collectPersistedAttachments(recentAttachmentMessages)
            if (persistedAttachments.length > 0) {
              contextAttachments = persistedAttachments
              attachmentSource = 'conversation'
            }
          } catch (e: unknown) {
            request.log.warn(
              { err: errorMessage(e) },
              '[chat-attachment] 会话历史附件读取失败(不阻塞本轮)',
            )
          }
        }
      }
      if (contextAttachments.length > 0 && request.userId) {
        const attachmentContext = await buildChatAttachmentContext(
          request.userId,
          contextAttachments,
          { source: attachmentSource },
        )
        if (attachmentContext.text) {
          attachmentUsageGuard = [
            '【附件上下文强制规则】服务端已读取用户附件正文，并附在最后一条用户消息的 <attached_files> 中。',
            '必须直接基于这些正文回答；禁止声称“附件没有实际传送”“看不到文件正文”。',
            '禁止派生子代理去读取该附件；禁止调用 list_files/read_file/search_files/glob/grep 到工作区查找聊天附件。',
            '只有正文块明确标记“附件读取失败/附件不可用”时，才可如实说明失败原因。',
          ].join('\n')
          effectiveSystemPrompt = effectiveSystemPrompt
            ? `${effectiveSystemPrompt}\n\n${attachmentUsageGuard}`
            : attachmentUsageGuard
          let lastUserIndex = -1
          for (let i = messages.length - 1; i >= 0; i -= 1) {
            if (messages[i]?.role === 'user') {
              lastUserIndex = i
              break
            }
          }
          if (lastUserIndex >= 0) {
            const lastUser = messages[lastUserIndex]
            if (lastUser) {
              // 去掉只表示“有个附件”的 `> 📎 文件名` 行。正文已经由服务端提取,
              // 保留这行会给 Agent 一个错误线索:去工作区按文件名找文件。
              const attachmentNames = new Set(contextAttachments.map((item) => item.name))
              const withoutMarkers = lastUser.content
                .split('\n')
                .filter((line) => {
                  const marker = line.trim().match(/^> 📎 (.+)$/)
                  return !marker || !attachmentNames.has(marker[1]?.trim() ?? '')
                })
                .join('\n')
                .trim()
              const baseContent = withoutMarkers || lastUser.content
              messages[lastUserIndex] = {
                ...lastUser,
                content: `${baseContent}\n\n${attachmentUsageGuard}\n\n${attachmentContext.text}`,
              }
            }
          }
        }

        request.log.info(
          {
            userId: request.userId,
            source: attachmentSource,
            files: attachmentContext.files.map((file) => ({
              name: file.name,
              chars: file.chars,
              truncated: file.truncated,
              error: file.error ?? null,
            })),
          },
          '[chat-attachment] context prepared',
        )
      }

      // P39 跨端统一:88% 阈值自动压缩上下文(共享包 @ihui/context-compaction)
      // CLI / API / ai-service 共用同一套规则,前端传 contextLimit 触发,压缩结果通过 SSE 通知前端
      // 2026-12-03:用户选「自动」时由服务端串联号池与平台,不再让前端猜通道。
      // 候选链 = 本人号池(0 积分)→ 运营池 → 平台 auto;逐条容量预检,
      // 第一个有可用账号的才落地;全不可用则保持 'auto' 交给平台 FallbackRouter。
      if (resolvedModel === 'auto' && request.userId) {
        const lastUser = [...messages].reverse().find((m) => m.role === 'user')
        const promptText =
          typeof lastUser?.content === 'string'
            ? lastUser.content
            : JSON.stringify(lastUser?.content ?? '')
        const promptChars = Math.min(
          200_000,
          messages.reduce((sum, m) => {
            const c = typeof m.content === 'string' ? m.content : JSON.stringify(m.content ?? '')
            return sum + c.length
          }, 0),
        )
        const autoRoute = await resolveAutoChatRouteLive({
          userId: request.userId,
          promptTail: promptText.slice(-20_000),
          promptChars,
          hasTools: Array.isArray(tools) && tools.length > 0,
        })
        if (autoRoute.channel === 'pool' && autoRoute.model) {
          // 失效方向必须是回平台腿:auto 候选必须再经与显式 pool 通道同一道目录复核,
          // 复核不过直接回退平台 auto,绝不让一条本可回退的预检结果把整轮挡成 409。
          const autoPoolScope = autoRoute.source === 'own' ? 'personal' : 'ops'
          const autoPoolReady =
            Boolean(request.userId) &&
            (await isPoolChatModel(request.userId, autoRoute.model, autoPoolScope))
          if (autoPoolReady) {
            resolvedModel = autoRoute.model
            parsed.data.channel = 'pool'
            parsed.data.poolScope = autoPoolScope
            request.log.info(
              {
                model: autoRoute.model,
                source: autoRoute.source,
                complexity: autoRoute.complexity,
              },
              '[chat-auto] 自动模式已串联到号池候选',
            )
          } else {
            request.log.warn(
              {
                model: autoRoute.model,
                source: autoRoute.source,
                complexity: autoRoute.complexity,
              },
              '[chat-auto] 号池候选复核未通过,回退平台自动路由',
            )
          }
        }
      }

      let finalMessages: ChatMessage[] = messages
      const extraFirstEvents: Array<{ key: string; payload: unknown }> = []

      if (contextLimit && contextLimit > 0) {
        const tokensBeforeCompress = Math.floor(estimateMessagesTokens(messages))
        const triggerThreshold = Math.floor(contextLimit * 0.88)
        const usageRatio = tokensBeforeCompress / contextLimit
        console.warn('[Compaction] before compress:', {
          contextLimit,
          messageCount: messages.length,
          tokens: tokensBeforeCompress,
          triggerThreshold,
        })
        // 后台预压缩(2026-09-01 立,代差能力 A):70% 占用时 fire-and-forget 预生成语义摘要
        // 缓存(进度条阈值 CONTEXT_BUDGET_THRESHOLD 与共享包一致),到 88% 真压缩时命中缓存,
        // 首 token 零额外延迟——对齐程序(Claude Code)的压缩是阻塞式的,这是关键差异点。
        // 预生成失败静默吞掉,绝不影响主链路。
        if (usageRatio >= CONTEXT_BUDGET_THRESHOLD && tokensBeforeCompress < triggerThreshold) {
          void primeSemanticSummary(request, messages, resolvedModel, metadata?.conversationId)
        }
        // LLM 语义摘要(2026-09-01 立):只在确实会触发压缩时才取(88% 阈值与共享包
        // DEFAULT_TRIGGER_RATIO 对齐)。优先命中 70% 阶段预生成的缓存(零延迟),
        // 未命中再实时生成(3 秒超时/失败/stub 一律 null → 静默降级规则摘要)。
        // 三态观测统一前缀 [SemanticSummary] 便于 grep:cache hit(缓存命中) /
        // generated(实时生成成功) / degraded(实时生成失败,走共享包规则摘要)。
        let customSummary: string | null = null
        if (tokensBeforeCompress >= triggerThreshold) {
          const conversationTail = metadata?.conversationId?.slice(-4)
          customSummary = getCachedSemanticSummary(metadata?.conversationId, messages)
          if (customSummary !== null) {
            console.warn('[SemanticSummary] cache hit:', {
              conversationTail,
              summaryLength: customSummary.length,
            })
          } else {
            customSummary = await generateSemanticSummary(
              request,
              messages,
              resolvedModel,
              metadata?.conversationId,
            )
            if (customSummary !== null) {
              console.warn('[SemanticSummary] generated:', {
                conversationTail,
                summaryLength: customSummary.length,
                model: resolvedModel,
              })
            } else {
              console.warn('[SemanticSummary] degraded:', {
                conversationTail,
                model: resolvedModel,
              })
            }
          }
        }
        const result = compressContextIfNeeded(messages, {
          contextLimit,
          customSummary: customSummary ?? undefined,
        })
        console.warn('[Compaction] result:', {
          compressed: result.compressed,
          trigger: result.trigger,
          originalTokens: result.originalTokens,
          compressedTokens: result.compressedTokens,
          removedCount: result.removedCount,
          truncatedCount: result.truncatedCount,
          usageRatio: result.usageRatio,
        })
        if (result.compressed) {
          finalMessages = result.messages
          extraFirstEvents.push({
            key: 'compaction',
            payload: {
              triggered: true,
              trigger: result.trigger,
              tokensBefore: result.originalTokens,
              tokensAfter: result.compressedTokens,
              removedCount: result.removedCount,
              // A10B-8:截断量随帧下发(可选字段;旧消费方读不到即"未知",不会崩)
              truncatedCount: result.truncatedCount,
              usageRatio: result.usageRatio ?? 0,
              compressedMessages: result.messages.map((m) => ({
                role: m.role,
                content: m.content,
              })),
            },
          })

          // 原子性持久化压缩结果：删除旧消息 + 批量插入压缩后的消息
          if (metadata?.conversationId) {
            void replaceMessages(metadata.conversationId, result.messages, request.userId)
            // 归档记忆(2026-09-01 立,代差能力 C):被压缩的原始消息落库归档,
            // 前端状态条"查看原始消息"弹层可查——压缩透明可逆而非黑箱有损。
            // 归档失败静默降级(console.warn),绝不影响压缩主流程。
            void persistMessageArchive(metadata.conversationId, messages)
          }
        }
      }

      // 2026-12-23:主对话输入框「上传作业图 + 让我批改」确定性直执行。
      // 放在模型准入/号池清单校验之前：批改本身不需要对话模型，复用
      // /api/ai-marking/grade 的个人号池算力与同一批改记录，不扣智汇值、
      // 不消耗聊天 token，也不受聊天模型限流/不可用影响；Web/RN 共用一个入口。
      const directAiMarking = extractAiMarkingCommand(finalMessages)
      if (directAiMarking && request.userId) {
        const directConversationId = metadata?.conversationId
        if (
          directConversationId &&
          !(await isConversationOwnedBy(directConversationId, request.userId))
        ) {
          return reply.status(404).send(error(404, '对话不存在'))
        }
        const directBarrier = await ensureUserMessageBarrier({
          request,
          userId: request.userId,
          metadata: metadata as Record<string, unknown> | undefined,
          messages: finalMessages,
        })
        if (!directBarrier.ok) {
          return reply
            .code(directBarrier.statusCode)
            .send(error(directBarrier.statusCode, directBarrier.message))
        }
        const directModel = resolvedModel || parsed.data.model || 'auto'
        await streamPoolChat(request, reply, {
          model: directModel,
          messages: finalMessages,
          directAiMarking,
          conversationId: directConversationId,
          steerReplayKey: chatSteerReplayKey(metadata as Record<string, unknown> | undefined),
          steerMessageId: typeof metadata?.messageId === 'string' ? metadata.messageId : undefined,
          onComplete: async (result) => {
            if (directConversationId && request.userId && metadata?.messageId) {
              try {
                const saved = await persistPoolAssistantMessage({
                  conversationId: directConversationId,
                  userId: request.userId,
                  messageId: metadata.messageId,
                  userMessageId: metadata.userMessageId,
                  parentMessageId: metadata.parentMessageId,
                  siblingIndex: metadata.siblingIndex,
                  content: result.content,
                  reasoning: result.reasoning || undefined,
                  tokens: result.totalTokens || undefined,
                  modelId: directModel,
                  providerCode: result.providerCode,
                  toolCalls: result.toolCalls,
                })
                try {
                  server.pushNotification(request.userId, {
                    type: 'ai_response',
                    conversationId: directConversationId,
                    clientMessageId: metadata.messageId,
                    message: saved,
                  })
                } catch {
                  /* 推送失败不阻塞已生成的回答 */
                }
              } catch (e) {
                request.log.error(e, '[ai-marking-direct] 助手消息落库失败(不阻塞已生成的流)')
              }
            }
          },
        })
        return
      }

      // G6 企业治理面(2026-10-30 立):模型准入检查点(/chat/stream)。
      // 组织 model_allowlist 命中禁用 ⇒ 403 errorCode='ORG_MODEL_BLOCKED',请求不进执行;
      // 开关关/无组织/无策略/治理面异常 ⇒ 直通(guardModelAdmission 返回 null),旧行为不变。
      const admission = await guardModelAdmission(request.userId, resolvedModel)
      if (admission) {
        return reply.code(admission.statusCode).send({
          code: admission.statusCode,
          message: admission.message,
          errorCode: admission.errorCode,
          data: { model: admission.model },
        })
      }

      // 2026-12-02 统一入口:模型目录已显式声明 channel 的模型,在服务端按模型归属再核一次。
      // - channel='platform':显式平台腿,连号池查询都不做(平台目录行可能和号池同 id);
      // - channel='pool':必须命中该用户名下可调度号池账号,否则 409;
      // - channel 缺省(旧客户端):保持原平台腿。号池 id 与平台 id 可能同形,服务端
      //   不能只凭字符串反推归属,通道声明必须由统一目录随行下发。
      const explicitPlatform = parsed.data.channel === 'platform'
      let poolReady =
        !explicitPlatform && parsed.data.channel === 'pool' && resolvedModel && request.userId
          ? await isPoolChatModel(request.userId, resolvedModel, parsed.data.poolScope)
          : false

      // 2027-01-03 李总定规:选模类错误(409 不在可用号池清单 / 503 无容量 / 付费模型未授权)
      // 一律不在界面上弹失败卡,发送前做可用性自检并后台自动切到可用模型,下发标准 fallback 帧。
      const fallbackPromptUser = [...finalMessages].reverse().find((m) => m.role === 'user')
      const fallbackPromptTail = (
        typeof fallbackPromptUser?.content === 'string'
          ? fallbackPromptUser.content
          : JSON.stringify(fallbackPromptUser?.content ?? '')
      ).slice(-20_000)
      const fallbackPromptChars = Math.min(
        200_000,
        finalMessages.reduce((sum, m) => {
          const c = typeof m.content === 'string' ? m.content : JSON.stringify(m.content ?? '')
          return sum + c.length
        }, 0),
      )
      const fallbackHasTools = Array.isArray(tools) && tools.length > 0
      const fallbackOriginalModel = resolvedModel
      const pushModelFallbackEvent = (backupModel: string, reason: string): void => {
        extraFirstEvents.push({
          key: 'fallback',
          payload: {
            type: 'fallback',
            primary_model: fallbackOriginalModel,
            backup_model: backupModel,
            reason,
          },
        })
      }
      const fallbackToAuto = (reason: string): void => {
        if (resolvedModel !== 'auto') pushModelFallbackEvent('auto', reason)
        resolvedModel = 'auto'
        parsed.data.channel = 'platform'
        parsed.data.poolScope = undefined
        poolReady = false
      }
      if (parsed.data.channel === 'pool' && !poolReady && request.userId && resolvedModel) {
        const fb = await resolvePoolModelFallback({
          userId: request.userId,
          requestedModel: resolvedModel,
          requestedScope: parsed.data.poolScope,
          promptTail: fallbackPromptTail,
          promptChars: fallbackPromptChars,
          hasTools: fallbackHasTools,
        })
        const fbAllowed =
          fb.channel === 'pool' && fb.model && fb.poolScope
            ? !(await guardModelAdmission(request.userId, fb.model))
            : false
        if (fb.channel === 'pool' && fb.model && fb.poolScope && fbAllowed) {
          pushModelFallbackEvent(fb.model, '你选的模型当前不可用，已自动切换到同款可用模型')
          resolvedModel = fb.model
          parsed.data.channel = 'pool'
          parsed.data.poolScope = fb.poolScope
          poolReady = true
        } else {
          fallbackToAuto('你选的模型当前不可用，已自动切换为自动选择')
        }
      }
      // 平台付费模型未获管理员授权:不把 403 弹给用户,后台改走平台自动(可用模型)。
      if (
        !poolReady &&
        parsed.data.channel !== 'pool' &&
        resolvedModel &&
        resolvedModel !== 'auto' &&
        request.userId
      ) {
        let paidBlocked = false
        try {
          paidBlocked = await isPaidModelBlockedForChat(request, resolvedModel)
        } catch (e) {
          request.log.warn(
            { err: e, model: resolvedModel },
            '[ai-chat] 付费模型授权自检失败,保持原模型',
          )
        }
        if (paidBlocked) fallbackToAuto('当前模型需要管理员授权，已自动切换为可用模型')
      }
      // 容量预检同样前置:首选号池模型 0 容量时,不 503,先换同款/自动候选,再无则回平台自动。
      let poolCapacityProbe: Awaited<ReturnType<typeof probeAccountPoolCapacity>> | null = null
      if (poolReady && resolvedModel && request.userId) {
        poolCapacityProbe = await probeAccountPoolCapacity(
          {
            model: resolvedModel,
            messages: finalMessages as Array<{ role: string; content?: unknown }>,
            stream: true,
            userId: request.userId,
            poolScope: parsed.data.poolScope,
          },
          resolvedModel,
        )
        if (!poolCapacityProbe.hasCapacity) {
          const fb = await resolvePoolModelFallback({
            userId: request.userId,
            requestedModel: resolvedModel,
            requestedScope: parsed.data.poolScope,
            promptTail: fallbackPromptTail,
            promptChars: fallbackPromptChars,
            hasTools: fallbackHasTools,
            skipSameModel: true,
          })
          const fbAllowed =
            fb.channel === 'pool' && fb.model && fb.poolScope
              ? !(await guardModelAdmission(request.userId, fb.model))
              : false
          if (fb.channel === 'pool' && fb.model && fb.poolScope && fbAllowed) {
            pushModelFallbackEvent(fb.model, '你选的模型暂无可用账号，已自动切换到可用模型')
            resolvedModel = fb.model
            parsed.data.poolScope = fb.poolScope
            poolCapacityProbe = await probeAccountPoolCapacity(
              {
                model: resolvedModel,
                messages: finalMessages as Array<{ role: string; content?: unknown }>,
                stream: true,
                userId: request.userId,
                poolScope: parsed.data.poolScope,
              },
              resolvedModel,
            )
            if (!poolCapacityProbe.hasCapacity) {
              fallbackToAuto('号池暂无可用账号，已自动切换为自动选择')
              poolCapacityProbe = null
            }
          } else {
            fallbackToAuto('号池暂无可用账号，已自动切换为自动选择')
            poolCapacityProbe = null
          }
        }
      }
      // 预检结果缺失却仍标 poolReady 的逻辑不可能发生;兜底回平台自动,绝不回 503。
      if (poolReady && !poolCapacityProbe) {
        fallbackToAuto('号池暂无可用账号，已自动切换为自动选择')
      }
      if (poolReady && resolvedModel) {
        // F-03:号池腿会直接写消息表,归属必须先核,不能只依赖 barrier 的 userMessageId 分支
        // (regenerate 等场景没有用户消息 id,仍可能带着他人 conversationId)。
        if (
          metadata?.conversationId &&
          !(await isConversationOwnedBy(metadata.conversationId, request.userId))
        ) {
          return reply.status(404).send(error(404, '对话不存在'))
        }
        const poolProbe = poolCapacityProbe!
        // 2026-12-03:号池计费接平台同一套积分。本人号池是自有账号 ⇒ 0 平台积分;
        // 运营池/他人共享号按平台价扣积分。预检只看首选候选，真实 usage 由
        // streamPoolChat 按「非本人账号轮次」分账后在 onComplete 结算。
        const poolBillingReferenceId =
          poolChatBillingReference(metadata?.conversationId, metadata?.messageId) ??
          `pool-chat:${request.id}:${randomUUID()}`
        let poolBillingPrechecked = false
        let poolBillingSettled = false
        if (poolProbe.billable && request.userId) {
          const ok = await ensureLlmPointsBalance(
            request,
            reply,
            resolvedModel,
            Math.floor(estimateMessagesTokens(finalMessages)),
            readMaxCompletionTokens({ max_tokens: maxTokens }),
            {
              source: 'pool_chat',
              referenceId: poolBillingReferenceId,
              providerCode: poolProbe.providerCode,
            },
          )
          if (!ok) return
          poolBillingPrechecked = true
        }
        const poolBarrier = await ensureUserMessageBarrier({
          request,
          userId: request.userId,
          metadata: metadata as Record<string, unknown> | undefined,
          messages: finalMessages,
        })
        if (!poolBarrier.ok) {
          return reply
            .code(poolBarrier.statusCode)
            .send(error(poolBarrier.statusCode, poolBarrier.message))
        }
        const poolContext = await buildPoolSystemContext({
          request,
          userId: request.userId,
          repoName,
          knowledgeContext,
          messages: finalMessages,
          basePrompt: effectiveSystemPrompt,
          messageId: typeof metadata?.messageId === 'string' ? metadata.messageId : undefined,
        })
        // 平台腿的 extraFirstEvents 是 {key,payload};号池流按 data.type 分帧,这里等价展开。
        const poolExtraEvents = extraFirstEvents.map(({ key, payload }) => {
          const body =
            typeof payload === 'object' && payload !== null
              ? (payload as Record<string, unknown>)
              : {}
          if (key === 'compaction') return { type: 'compaction', compaction: payload, ...body }
          if (key === 'budget') return { type: 'budget', ...body }
          return { type: key, ...body }
        })
        await streamPoolChat(request, reply, {
          model: resolvedModel,
          poolScope: parsed.data.poolScope,
          messages: finalMessages,
          systemPrompt: poolContext.systemPrompt,
          initialEvents: [...poolContext.initialEvents, ...poolExtraEvents],
          tools,
          toolChoice,
          agentTools,
          agentToolLoop: agentToolLoop === true,
          temperature,
          topP,
          maxTokens,
          reasoningEffort,
          conversationId: metadata?.conversationId,
          steerReplayKey: chatSteerReplayKey(metadata as Record<string, unknown> | undefined),
          steerMessageId: typeof metadata?.messageId === 'string' ? metadata.messageId : undefined,
          // 号池上游不会回调网关:助手消息必须由这里落库+广播,否则刷新/换端后本轮消失。
          onComplete: async (result) => {
            const conversationId = metadata?.conversationId
            // 与平台腿同一落库门槛:只有客户端带了本轮助手消息 id 才写库。
            // 小程序/RN 的普通发送不带 messageId(它们维持端内消息),若这里无条件写,
            // 会留下只有助手、没有用户的孤儿消息,刷新后时间线断成两截。
            if (conversationId && request.userId && metadata?.messageId) {
              const poolUsageDetail = await attachUsageCostSnapshot(
                buildPoolUsageDetail({
                  promptTokens: result.promptTokens,
                  completionTokens: result.completionTokens,
                  totalTokens: result.totalTokens,
                  reasoningTokens: result.reasoningTokens,
                  reasoningText: result.reasoning,
                  firstTokenMs: result.firstTokenMs,
                  durationMs: result.durationMs,
                  model: resolvedModel,
                }),
                resolvedModel,
              )
              const saved = await persistPoolAssistantMessage({
                conversationId,
                userId: request.userId,
                messageId: metadata.messageId,
                userMessageId: metadata.userMessageId,
                parentMessageId: metadata.parentMessageId,
                siblingIndex: metadata.siblingIndex,
                content: result.content,
                reasoning: result.reasoning || undefined,
                tokens: result.totalTokens || undefined,
                modelId: resolvedModel,
                providerCode: result.providerCode,
                toolCalls: result.toolCalls,
                citations: poolContext.citations,
                // 2026-12-05:号池上游不回调网关,usageDetail 必须在这一支一起落库。
                // 否则刷新后只剩 tokens 列、费用徽章整段消失;分项与流尾 usage 帧同源。
                usageDetail: poolUsageDetail,
              })
              try {
                server.pushNotification(request.userId, {
                  type: 'ai_response',
                  conversationId,
                  clientMessageId: metadata.messageId,
                  message: saved,
                })
              } catch {
                /* 推送失败不阻塞已生成的回答 */
              }
            }
            // 计费在落库之后独立结算:运营池/共享号的真实 usage 已在 result 里按
            // 「非本人账号的轮次」分账;结算失败不能反向抹掉已回答内容。
            if (
              !poolBillingSettled &&
              (poolBillingPrechecked ||
                result.billablePromptTokens + result.billableCompletionTokens > 0)
            ) {
              poolBillingSettled = true
              try {
                await settleLlmPointsUsage({
                  userId: request.userId!,
                  modelId: resolvedModel,
                  promptTokens: result.billablePromptTokens,
                  completionTokens: result.billableCompletionTokens,
                  source: 'pool_chat',
                  description: `pool chat ${resolvedModel}`,
                  referenceId: poolBillingReferenceId,
                  providerCode: result.providerCode,
                  // 号池上游是用户自己的账号,平台没有 ai_cost_records 成本账;
                  // 只结算用户积分,不伪造平台成本。
                  costRecordedByCaller: true,
                })
              } catch (e) {
                request.log.error(e, '[pool-chat] 积分结算失败(不阻塞已生成的回答)')
              }
            }
          },
        })
        return
      }

      // Token 预算三态分档(2026-09-19 立):block 时 checkTokenBudget 已发 429 直接返回;
      // warning/critical 放行,经流首 budget 命名帧软提醒用量进度;allow 无动作。
      const budgetGate = await checkTokenBudget(request, reply, request.userId, resolvedModel, {
        conversationId: metadata?.conversationId ?? null,
        messageId: metadata?.messageId ?? null,
      })
      if (budgetGate.decision === 'block') {
        return
      }
      if (budgetGate.decision === 'warning' || budgetGate.decision === 'critical') {
        // undefined 字段(tier/resetAt 缺失时)JSON.stringify 自动省略,与契约可选字段对齐
        extraFirstEvents.push({
          key: 'budget',
          payload: {
            type: 'budget',
            level: budgetGate.decision,
            percent: budgetGate.percent,
            usedTokens: budgetGate.usedTokens,
            limitTokens: budgetGate.limitTokens,
            tier: budgetGate.tier,
            resetAt: budgetGate.resetAt,
          },
        })
      }

      // 2026-11-26:流式聊天此前只靠回调结算,余额 0 也能先跑完再欠账。
      // 回调幂等键 = `${conversationId}:${messageId}`(见 ai-callback.ts);缺 ID 时
      // 生成服务端引用,并让 usage 帧同步结算 —— 不再出现“缺元数据 = 免费”。
      const billingConversationId = metadata?.conversationId
      const billingMessageId = metadata?.messageId
      const billingReferenceId =
        billingConversationId && billingMessageId
          ? `${billingConversationId}:${billingMessageId}`
          : `chat-stream:${request.id}:${randomUUID()}`
      const billingPromptTokens = Math.floor(estimateMessagesTokens(finalMessages))
      let billing:
        | {
            referenceId: string
            source: string
            userId: string
            modelId: string
            promptEstimate: number
          }
        | undefined
      if (request.userId && resolvedModel) {
        const ok = await ensureLlmPointsBalance(
          request,
          reply,
          resolvedModel,
          billingPromptTokens,
          readMaxCompletionTokens({ max_tokens: maxTokens }),
          {
            source: 'llm_chat',
            referenceId: billingReferenceId,
          },
        )
        if (!ok) return
        billing = {
          referenceId: billingReferenceId,
          source: 'llm_chat',
          userId: request.userId,
          modelId: resolvedModel,
          promptEstimate: billingPromptTokens,
        }
      }

      // 附件正文已在手时,明确从显式工具清单里摘掉“再去工作区找文件/派子代理找文件”的腿。
      // 只裁剪本轮的显式 agentTools;未显式传工具清单的请求仍由 ai-service 默认策略决定,
      // 但不能因为这里没传就反向放开,所以只做减法、不伪造白名单。
      const attachmentToolDenylist = new Set([
        'orchestrate_agents',
        'dispatch_subagent',
        'list_files',
        'read_file',
        'read_text_file',
        'search_files',
        'glob',
        'grep',
      ])
      const effectiveAgentTools =
        attachmentUsageGuard && agentTools
          ? agentTools.filter((tool) => !attachmentToolDenylist.has(tool))
          : agentTools

      return streamToClient(
        request,
        reply,
        finalMessages,
        {
          sessionId,
          // 差距①(2026-10-30 立):inputId 经上游请求体同名键透传
          inputId,
          resolvedModel,
          agentId,
          materialContent,
          workspacePath,
          workspaceContext,
          repoName,
          contextLimit,
          agentTools: effectiveAgentTools,
          planMode,
          mode,
          // V3 #58(2026-09-26 立):权限模式档位,经上游请求体 permission_mode 字段透传
          permissionMode,
          // 79 号票:权限双轴两轴档位 —— 与 permissionMode 同区同规。schema 已声明这两键,
          // 不在这里解构就会被静默留在 parsed.data 里 ⇒ 上游收不到而界面看着正常(同 D130 那型)。
          sandboxMode,
          approvalPolicy,
          // D130(2026-09-30 立):推理强度档位,经上游请求体 reasoning_effort 字段透传
          reasoningEffort,
          tools,
          toolChoice,
          // P1-7(2026-09-13):会话级采样参数 + 自定义 system prompt 透传
          temperature,
          topP,
          topK,
          maxTokens,
          systemPrompt: effectiveSystemPrompt,
          // P1 #26(2026-09-16):知识库注入开关(默认开,false 关闭)
          knowledgeContext,
          metadata,
          billing,
        },
        extraFirstEvents,
      )
    },
  )

  // POST /chat/answer — 用户回答 AI 主动提问,继续生成(不中断对话)
  // 前端收到 SSE question 事件 → 弹窗让用户选择/输入 → 提交答案到本接口
  // 后端把 answer 作为新 user 消息追加到 messages 末尾,然后调用 ai-service 继续流式生成
  //
  // P2 多端同步增强(2026-07-21):
  // 1. 持久化 answer 到 chat_messages(role: user, metadata: { questionId, isAnswer: true })
  // 2. 清除原 assistant 消息 metadata.pendingQuestion(标记已回答)
  // 3. WS 广播 chat_question_answered 通知其他端关闭弹窗
  server.post(
    '/chat/answer',
    {
      config: {
        rateLimit: {
          max: 20,
          timeWindow: '1 minute',
          keyGenerator: (req) => req.userId || req.ip,
        },
      },
    },
    async (request, reply) => {
      const parsed = chatAnswerSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const {
        messages: rawMessages,
        sessionId,
        model: modelInput,
        modelId: modelIdInput,
        agentId,
        materialContent,
        workspacePath,
        workspaceContext,
        repoName,
        contextLimit,
        agentTools,
        agentToolLoop,
        plan_mode: planMode,
        mode,
        // V3 #58(2026-09-26 立):权限模式档位(工具审批门),透传到 ai-service
        permissionMode,
        // 79 号票:权限双轴两轴档位 —— 与 permissionMode 同区同规。schema 已声明这两键,
        // 不在这里解构就会被静默留在 parsed.data 里 ⇒ 上游收不到而界面看着正常(同 D130 那型)。
        sandboxMode,
        approvalPolicy,
        // D130(2026-09-30 立):推理强度档位(chatAnswerSchema extends chatStreamSchema,
        // 续答同样支持 —— 不在这里解构就会被静默留在 parsed.data 里,链路掐断)。
        reasoningEffort,
        tools,
        tool_choice: toolChoice,
        // P1-7(2026-09-13 立):chatAnswerSchema extends chatStreamSchema,
        // 续答同样支持会话级采样参数与自定义 system prompt(否则 zod strip 丢弃)。
        temperature,
        topP,
        topK,
        maxTokens,
        systemPrompt,
        knowledgeContext,
        metadata,
        channel,
        poolScope,
        questionId,
        answer,
      } = parsed.data
      // 2026-12-22 李总定规:限免上游变体不再作为独立对外模型,历史请求统一归一到正常模型。
      const model = modelInput ? canonicalPoolPublicModelId(modelInput) : modelInput
      const modelId = modelIdInput ? canonicalPoolPublicModelId(modelIdInput) : modelIdInput
      const resolvedModel = model ?? modelId
      const userId = request.userId
      const conversationId = metadata?.conversationId

      // F-03:续答同样先核归属,避免 createMessage/patchConversationMetadata 写进他人会话。
      if (!(await isConversationOwnedBy(conversationId, userId))) {
        return reply.status(404).send(error(404, '会话不存在'))
      }

      // P2 多端同步:持久化 answer。
      // 2026-11-27(A4 顺序倒置根治):answer 的 user 行在开流前**同步尝试**落库,
      // 成功则助手回调不可能抢到前面;失败仍保留既有 fire-and-forget 容错(仅记日志、
      // 不阻塞 SSE),但降级态的库本身已不可写,顺序问题不再是首要矛盾。
      // 清挂起 + WS 广播仍异步,不阻塞 SSE。
      if (conversationId && userId) {
        let savedAnswer: unknown
        try {
          savedAnswer = await createMessage({
            conversationId,
            role: 'user',
            content: answer,
            metadata: { questionId, isAnswer: true },
          })
        } catch (e) {
          request.log.error(
            { err: e, questionId, conversationId },
            'chat/answer persistence failed (degraded: SSE continues)',
          )
        }
        if (savedAnswer) {
          void (async () => {
            try {
              // 2. 清除 conversation.metadata.pendingQuestion(对话级挂起状态,标记已回答)
              //    用 merge 模式,不覆盖 conversation.metadata 的其他 key
              await patchConversationMetadata(conversationId, userId, {
                pendingQuestion: null,
                answeredQuestionId: questionId,
              })

              // 3. WS 广播 chat_question_answered 通知其他端关闭弹窗
              //    pushNotification 已支持 Redis Pub/Sub 多实例,所有端都会收到
              try {
                const push = (
                  server as unknown as {
                    pushNotification?: (userId: string, payload: unknown) => void
                  }
                ).pushNotification
                // 3a. 推送 chat_message 让其他端看到用户回答(与 POST /conversations/:id/messages 同模式)
                push?.(userId, {
                  type: 'chat_message',
                  conversationId,
                  message: savedAnswer,
                })
                // 3b. 推送 chat_question_answered 让其他端关闭弹窗
                push?.(userId, {
                  type: 'chat_question_answered',
                  conversationId,
                  questionId,
                })
              } catch {
                /* 推送失败不阻塞 */
              }
            } catch (e) {
              request.log.error(
                { err: e, questionId, conversationId },
                'chat/answer pendingQuestion 清理失败',
              )
            }
          })()
        }
      }

      // 把用户答案作为新 user 消息追加到 messages 末尾(在 repair 之前,让 repair 统一处理)
      const messagesWithAnswer = [...rawMessages, { role: 'user' as const, content: answer }]

      // keepTrailingUser: 末尾 user 是用户对 question 的回答,必须保留(否则模型答非所问)
      const { repaired: repairedAnswerMessages } = repairMessages(
        messagesWithAnswer as Parameters<typeof repairMessages>[0],
        { keepTrailingUser: true },
      )
      const messages = repairedAnswerMessages as unknown as ChatMessage[]

      let finalMessages: ChatMessage[] = messages
      const extraFirstEvents: Array<{ key: string; payload: unknown }> = []

      if (contextLimit && contextLimit > 0) {
        const tokensBeforeCompress = Math.floor(estimateMessagesTokens(messages))
        const triggerThreshold = Math.floor(contextLimit * 0.88)
        const usageRatio = tokensBeforeCompress / contextLimit
        // 诊断日志与 /chat/stream 主入口一致:incompressible(压不动)时 compressed=false 走原路径,防循环
        console.warn('[Compaction][answer] before compress:', {
          contextLimit,
          messageCount: messages.length,
          tokens: tokensBeforeCompress,
          triggerThreshold,
        })
        // 后台预压缩:与 /chat/stream 同一策略(70% 占用 fire-and-forget 预生成摘要缓存)
        if (usageRatio >= CONTEXT_BUDGET_THRESHOLD && tokensBeforeCompress < triggerThreshold) {
          void primeSemanticSummary(request, messages, resolvedModel, conversationId)
        }
        // LLM 语义摘要:与 /chat/stream 同一套逻辑(缓存优先→实时生成→失败静默降级),
        // 三态观测统一前缀 [SemanticSummary]:cache hit / generated / degraded。
        let customSummary: string | null = null
        if (tokensBeforeCompress >= triggerThreshold) {
          const conversationTail = conversationId?.slice(-4)
          customSummary = getCachedSemanticSummary(conversationId, messages)
          if (customSummary !== null) {
            console.warn('[SemanticSummary] cache hit:', {
              conversationTail,
              summaryLength: customSummary.length,
            })
          } else {
            customSummary = await generateSemanticSummary(
              request,
              messages,
              resolvedModel,
              conversationId,
            )
            if (customSummary !== null) {
              console.warn('[SemanticSummary] generated:', {
                conversationTail,
                summaryLength: customSummary.length,
                model: resolvedModel,
              })
            } else {
              console.warn('[SemanticSummary] degraded:', {
                conversationTail,
                model: resolvedModel,
              })
            }
          }
        }
        const result = compressContextIfNeeded(messages, {
          contextLimit,
          customSummary: customSummary ?? undefined,
        })
        console.warn('[Compaction][answer] result:', {
          compressed: result.compressed,
          trigger: result.trigger,
          originalTokens: result.originalTokens,
          compressedTokens: result.compressedTokens,
          removedCount: result.removedCount,
          truncatedCount: result.truncatedCount,
          usageRatio: result.usageRatio,
        })
        if (result.compressed) {
          finalMessages = result.messages
          extraFirstEvents.push({
            key: 'compaction',
            payload: {
              triggered: true,
              trigger: result.trigger,
              tokensBefore: result.originalTokens,
              tokensAfter: result.compressedTokens,
              removedCount: result.removedCount,
              // A10B-8:截断量随帧下发(可选字段;旧消费方读不到即"未知",不会崩)
              truncatedCount: result.truncatedCount,
              usageRatio: result.usageRatio ?? 0,
              compressedMessages: result.messages.map((m) => ({
                role: m.role,
                content: m.content,
              })),
            },
          })

          // 原子性持久化压缩结果：删除旧消息 + 批量插入压缩后的消息
          if (conversationId) {
            void replaceMessages(conversationId, result.messages, request.userId)
            // 归档记忆:被压缩的原始消息落库,前端状态条可查(与 /chat/stream 一致)
            void persistMessageArchive(conversationId, messages)
          }
        }
      }

      // G6 企业治理面(2026-10-30 立):模型准入检查点(/chat/answer,与 /chat/stream 同型)。
      const admission = await guardModelAdmission(userId, resolvedModel)
      if (admission) {
        return reply.code(admission.statusCode).send({
          code: admission.statusCode,
          message: admission.message,
          errorCode: admission.errorCode,
          data: { model: admission.model },
        })
      }

      // 2026-12-03:续答也要按 channel 分流。此前 chatAnswerSchema 继承了 channel 但路由
      // 没消费,zod 静默保留后仍走平台腿;号池模型一旦在这里出现就会被送错上游。
      // 号池目前不产生 question 帧,但客户端显式声明 pool 时必须按同一目录复核并走号池腿。
      if (channel === 'pool') {
        const poolReady =
          Boolean(resolvedModel) &&
          Boolean(userId) &&
          (await isPoolChatModel(userId!, resolvedModel!, poolScope))
        if (!poolReady || !resolvedModel || !userId) {
          return reply
            .status(409)
            .send(
              error(
                409,
                '这个模型不在你当前可用的号池清单里,请刷新模型列表或切换平台模型',
                'POOL_MODEL_UNAVAILABLE',
              ),
            )
        }
        const answerPoolCapacity = await probeAccountPoolCapacity(
          {
            model: resolvedModel,
            messages: finalMessages as Array<{ role: string; content?: unknown }>,
            stream: true,
            userId,
            poolScope,
          },
          resolvedModel,
        )
        if (!answerPoolCapacity.hasCapacity) {
          return reply
            .status(503)
            .send(
              error(
                503,
                '号池当前没有可调度的账号(可能全部冷却或已达并发上限),请稍后重试或切换平台模型',
                'POOL_NO_CAPACITY',
              ),
            )
        }
        const answerPoolBillingReferenceId =
          conversationId && metadata?.messageId
            ? poolAnswerBillingReference({
                conversationId,
                messageId: metadata.messageId,
                questionId,
              })
            : `pool-answer:${request.id}:${randomUUID()}`
        let answerPoolBillingPrechecked = false
        let answerPoolBillingSettled = false
        if (answerPoolCapacity.billable && userId) {
          const ok = await ensureLlmPointsBalance(
            request,
            reply,
            resolvedModel,
            Math.floor(estimateMessagesTokens(finalMessages)),
            readMaxCompletionTokens({ max_tokens: maxTokens }),
            {
              source: 'pool_chat',
              referenceId: answerPoolBillingReferenceId,
              providerCode: answerPoolCapacity.providerCode,
            },
          )
          if (!ok) return
          answerPoolBillingPrechecked = true
        }
        const poolContext = await buildPoolSystemContext({
          request,
          userId,
          repoName,
          knowledgeContext,
          messages: finalMessages,
          basePrompt: systemPrompt,
          messageId: typeof metadata?.messageId === 'string' ? metadata.messageId : undefined,
        })
        const poolExtraEvents = extraFirstEvents.map(({ key, payload }) => {
          const body =
            typeof payload === 'object' && payload !== null
              ? (payload as Record<string, unknown>)
              : {}
          if (key === 'compaction') return { type: 'compaction', compaction: payload, ...body }
          if (key === 'budget') return { type: 'budget', ...body }
          return { type: key, ...body }
        })
        await streamPoolChat(request, reply, {
          model: resolvedModel,
          poolScope,
          messages: finalMessages,
          systemPrompt: poolContext.systemPrompt,
          initialEvents: [...poolContext.initialEvents, ...poolExtraEvents],
          tools,
          toolChoice,
          agentTools,
          agentToolLoop: agentToolLoop === true,
          temperature,
          topP,
          maxTokens,
          reasoningEffort,
          conversationId,
          steerReplayKey: chatSteerReplayKey(metadata as Record<string, unknown> | undefined),
          steerMessageId: typeof metadata?.messageId === 'string' ? metadata.messageId : undefined,
          onComplete: async (result) => {
            if (conversationId && userId && metadata?.messageId) {
              const poolUsageDetail = await attachUsageCostSnapshot(
                buildPoolUsageDetail({
                  promptTokens: result.promptTokens,
                  completionTokens: result.completionTokens,
                  totalTokens: result.totalTokens,
                  reasoningTokens: result.reasoningTokens,
                  reasoningText: result.reasoning,
                  firstTokenMs: result.firstTokenMs,
                  durationMs: result.durationMs,
                  model: resolvedModel,
                }),
                resolvedModel,
              )
              const saved = await persistPoolAssistantMessage({
                conversationId,
                userId,
                messageId: metadata.messageId,
                userMessageId: metadata.userMessageId,
                parentMessageId: metadata.parentMessageId,
                siblingIndex: metadata.siblingIndex,
                content: result.content,
                reasoning: result.reasoning || undefined,
                tokens: result.totalTokens || undefined,
                modelId: resolvedModel,
                providerCode: result.providerCode,
                toolCalls: result.toolCalls,
                citations: poolContext.citations,
                // 2026-12-05:号池上游不回调网关,usageDetail 必须在这一支一起落库。
                // 否则刷新后只剩 tokens 列、费用徽章整段消失;分项与流尾 usage 帧同源。
                usageDetail: poolUsageDetail,
              })
              try {
                server.pushNotification(userId, {
                  type: 'ai_response',
                  conversationId,
                  clientMessageId: metadata.messageId,
                  message: saved,
                })
              } catch {
                /* 推送失败不阻塞已生成的回答 */
              }
            }
            if (
              userId &&
              !answerPoolBillingSettled &&
              (answerPoolBillingPrechecked ||
                result.billablePromptTokens + result.billableCompletionTokens > 0)
            ) {
              answerPoolBillingSettled = true
              try {
                await settleLlmPointsUsage({
                  userId,
                  modelId: resolvedModel,
                  promptTokens: result.billablePromptTokens,
                  completionTokens: result.billableCompletionTokens,
                  source: 'pool_chat',
                  description: `pool answer ${resolvedModel}`,
                  referenceId: answerPoolBillingReferenceId,
                  providerCode: result.providerCode,
                  costRecordedByCaller: true,
                })
              } catch (e) {
                request.log.error(e, '[pool-chat] 续答积分结算失败(不阻塞已生成的回答)')
              }
            }
          },
        })
        return
      }

      // Token 预算三态分档(2026-09-19 立):block 时 checkTokenBudget 已发 429 直接返回;
      // warning/critical 放行,经流首 budget 命名帧软提醒用量进度;allow 无动作。
      const budgetGate = await checkTokenBudget(request, reply, userId, resolvedModel, {
        conversationId: metadata?.conversationId ?? null,
        messageId: metadata?.messageId ?? null,
      })
      if (budgetGate.decision === 'block') {
        return
      }
      if (budgetGate.decision === 'warning' || budgetGate.decision === 'critical') {
        // undefined 字段(tier/resetAt 缺失时)JSON.stringify 自动省略,与契约可选字段对齐
        extraFirstEvents.push({
          key: 'budget',
          payload: {
            type: 'budget',
            level: budgetGate.decision,
            percent: budgetGate.percent,
            usedTokens: budgetGate.usedTokens,
            limitTokens: budgetGate.limitTokens,
            tier: budgetGate.tier,
            resetAt: budgetGate.resetAt,
          },
        })
      }

      // /chat/answer 与 /chat/stream 同型:缺 conversationId/messageId 不再跳过冻结,
      // 由服务端生成引用并让 usage 帧同步结算;有 ID 时与回调共用同一幂等键。
      const answerConversationId = metadata?.conversationId
      const answerMessageId = metadata?.messageId
      const answerReferenceId =
        answerConversationId && answerMessageId
          ? `${answerConversationId}:${answerMessageId}`
          : `chat-answer:${request.id}:${randomUUID()}`
      const answerPromptTokens = Math.floor(estimateMessagesTokens(finalMessages))
      let answerBilling:
        | {
            referenceId: string
            source: string
            userId: string
            modelId: string
            promptEstimate: number
          }
        | undefined
      if (userId && resolvedModel) {
        const ok = await ensureLlmPointsBalance(
          request,
          reply,
          resolvedModel,
          answerPromptTokens,
          readMaxCompletionTokens({ max_tokens: maxTokens }),
          {
            source: 'llm_chat',
            referenceId: answerReferenceId,
          },
        )
        if (!ok) return
        answerBilling = {
          referenceId: answerReferenceId,
          source: 'llm_chat',
          userId,
          modelId: resolvedModel,
          promptEstimate: answerPromptTokens,
        }
      }

      return streamToClient(
        request,
        reply,
        finalMessages,
        {
          sessionId,
          resolvedModel,
          agentId,
          materialContent,
          workspacePath,
          workspaceContext,
          repoName,
          contextLimit,
          agentTools,
          planMode,
          mode,
          // V3 #58(2026-09-26 立):权限模式档位,经上游请求体 permission_mode 字段透传
          permissionMode,
          // 79 号票:权限双轴两轴档位 —— 与 permissionMode 同区同规。schema 已声明这两键,
          // 不在这里解构就会被静默留在 parsed.data 里 ⇒ 上游收不到而界面看着正常(同 D130 那型)。
          sandboxMode,
          approvalPolicy,
          // D130(2026-09-30 立):推理强度档位,经上游请求体 reasoning_effort 字段透传
          reasoningEffort,
          tools,
          toolChoice,
          // P1-7(2026-09-13):续答透传会话级采样参数
          temperature,
          topP,
          topK,
          maxTokens,
          systemPrompt,
          // P1 #26(2026-09-16):续答同样支持知识库注入开关(默认开)
          knowledgeContext,
          metadata,
          billing: answerBilling,
        },
        extraFirstEvents,
      )
    },
  )

  // POST /chat/questions — 持久化 AI 主动提问挂起状态 + WS 广播到多端
  // 前端收到 SSE question 事件时主动调用本端点,把挂起状态写入 chat_conversations.metadata.pendingQuestion
  // 其他端通过 WS ai_question 事件收到后 setPendingQuestion 弹窗,实现多端同步
  //
  // 设计权衡(2026-07-21):
  // - 不改 ai-service _fire_callback 链路(避免侵入式修改 Python 端 + ai-callback worker)
  // - 前端是 SSE question 事件的唯一消费者,由前端主动持久化是单一来源
  // - 用 conversation.metadata 而非 message.metadata,因为前端 onQuestion 时 assistantMessageId
  //   是前端 UUID(占位),DB id 要等 ai-callback 完成后才落地,无法立即持久化到 message.metadata
  // - 缺点:用户 A 关闭浏览器前未调本端点 → 挂起状态不持久化(罕见场景,可接受)
  // - 优点:架构简单,不改 ai-service + ai-callback 链路,工作量最小
  const questionOptionSchema = z.object({
    id: z.string(),
    label: z.string(),
    description: z.string().optional(),
  })
  const questionSubSchema = z.object({
    id: z.string().min(1),
    prompt: z.string().min(1),
    header: z.string().optional(),
    options: z.array(questionOptionSchema).max(100).default([]),
    allowMultiple: z.boolean().default(false),
    recommendedOptionId: z.string().optional(),
    recommendedReason: z.string().max(200).optional(),
  })
  const questionSchema = z.object({
    conversationId: z.string().min(1),
    questionId: z.string().min(1),
    prompt: z.string().min(1),
    options: z.array(questionOptionSchema).max(100).default([]),
    allowCustom: z.boolean().default(false),
    allowMultiple: z.boolean().default(false),
    // 2026-12-13:挂起态恢复/多端同步需要带上小标题、截止时间与模型推荐项。
    header: z.string().optional(),
    expiresAt: z.union([z.string(), z.number()]).optional(),
    recommendedOptionId: z.string().optional(),
    recommendedReason: z.string().max(200).optional(),
    // 多题批:与 SSE question 帧同形,逐题带选项与推荐;与 ai-service MAX_QUESTIONS 对齐。
    questions: z.array(questionSubSchema).max(4).optional(),
  })

  server.post('/chat/questions', async (request, reply) => {
    const parsed = questionSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const {
      conversationId,
      questionId,
      prompt,
      options,
      allowCustom,
      allowMultiple,
      header,
      expiresAt,
      recommendedOptionId,
      recommendedReason,
      questions,
    } = parsed.data
    const userId = request.userId
    if (!userId) {
      return reply.status(401).send(error(401, '未登录'))
    }
    if (recommendedOptionId && !options.some((option) => option.id === recommendedOptionId)) {
      return reply.status(400).send(error(400, 'recommendedOptionId 不在 options 中'))
    }
    const badSubQuestion = questions?.find(
      (sub) =>
        sub.recommendedOptionId &&
        !sub.options.some((option) => option.id === sub.recommendedOptionId),
    )
    if (badSubQuestion) {
      return reply
        .status(400)
        .send(error(400, `questions[${badSubQuestion.id}].recommendedOptionId 不在该题 options 中`))
    }
    const pendingQuestion = {
      questionId,
      prompt,
      options,
      allowCustom,
      allowMultiple,
      ...(header ? { header } : {}),
      ...(expiresAt !== undefined ? { expiresAt } : {}),
      ...(recommendedOptionId ? { recommendedOptionId } : {}),
      ...(recommendedReason ? { recommendedReason } : {}),
      ...(questions?.length ? { questions } : {}),
    }

    // 1. 把 pendingQuestion 写入 conversation.metadata(merge 模式,不覆盖其他 key)
    //    若对话不存在或不属于该用户 → 返回 404(前端降级为仅本地弹窗,不影响主流程)
    const updated = await patchConversationMetadata(conversationId, userId, {
      pendingQuestion,
    })
    if (!updated) {
      return reply.status(404).send(error(404, '对话不存在或无权限'))
    }

    // 2. WS 广播 ai_question 通知其他端弹窗(pushNotification 支持 Redis Pub/Sub 多实例)
    try {
      ;(
        server as unknown as {
          pushNotification?: (userId: string, payload: unknown) => void
        }
      ).pushNotification?.(userId, {
        type: 'ai_question',
        conversationId,
        question: pendingQuestion,
      })
    } catch {
      /* 推送失败不阻塞 */
    }

    // 3. 手机系统通知：用户可能已经离开当前设备，AI 挂起等待回答必须能叫醒他。
    //    与 ai_question WS 帧分开：WS 负责在线端弹窗，本条负责落站内信 + 锁屏/后台系统通知。
    const questionNotification = buildAiQuestionNotification({
      conversationId,
      questionId,
      prompt,
    })
    void notifyUser(server, {
      userId,
      type: questionNotification.type,
      title: questionNotification.title,
      content: questionNotification.content,
      data: questionNotification.data,
      idempotencyKey: questionNotification.idempotencyKey,
    }).catch((err) => {
      server.log.warn({ err, conversationId, questionId }, 'AI question mobile push failed')
    })

    return reply.send(success({ ok: true, persisted: true }))
  })

  // POST /chat/abort — 主动中止进行中的对话流(2026-09-18 立)
  // 前端「停止」按钮的服务端闭环:此前只断开 SSE 连接,网关侧上游 fetch 靠 15s
  // 宽限期超时才 abort,期间 ai-service 的工具子进程仍在跑(浪费额度 + 脏状态)。
  // 本端点按 conversationId(可选 messageId 精确匹配)中止对应上游流,并向流内
  // 注入 {type:'cancelled'} 终止帧(多端同步场景下其它客户端可见)。
  const abortSchema = z.object({
    conversationId: z.string().min(1).optional(),
    /** 兼容别名:部分调用方只有 ai-service sessionId;当前会话键即 conversationId */
    sessionId: z.string().min(1).optional(),
    messageId: z.string().min(1).optional(),
  })

  server.post('/chat/abort', async (request, reply) => {
    const parsed = abortSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const conversationId = parsed.data.conversationId ?? parsed.data.sessionId
    if (!conversationId) {
      return reply.status(400).send(error(400, 'conversationId 必填'))
    }
    // F-03 同链路:conversationId 只当"要中止哪个会话"的坐标,归属必须服务端查。
    // 归还不属于当前用户 ⇒ 与"会话不存在"同码 404,不得中止他人流/注入 cancelled 帧。
    if (!(await isConversationOwnedBy(conversationId, request.userId))) {
      return reply.status(404).send(error(404, '会话不存在'))
    }
    const count = abortConversationStreams(conversationId, parsed.data.messageId)
    request.log.info(
      { conversationId, messageId: parsed.data.messageId, aborted: count },
      '[ChatAbort] abort requested',
    )
    // 中止即作废挂在该流上的提问(2026-10-29 立,僵尸弹窗的**服务端**那一半):
    // 前端点停止时清了本地 pendingQuestion,但挂起态同时被写进了
    // conversation.metadata.pendingQuestion(POST /chat/questions,merge 模式)。
    // 只清本地 ⇒ 用户一刷新/换端,history 装载那一步(ai-side-panel.tsx)就把弹窗
    // 从 metadata 里原样恢复出来,而它挂的那条流早已终止 —— 弹窗回来了,答案仍然投不出去。
    // 故此处按同一份 merge 语义把挂起态置 null(answeredQuestionId 不动:这里不是"已回答")。
    // userId 取令牌主体(插件级 preHandler 已鉴权),ownership 由 patchConversationMetadata 自校;
    // 失败不阻塞中止本身的响应(fire-and-forget,与 /chat/questions 的容错同级)。
    if (request.userId) {
      void patchConversationMetadata(conversationId, request.userId, {
        pendingQuestion: null,
      }).catch(() => {})
    }
    // 未命中不是错误(流可能刚好自然结束),仍返回 200 便于前端统一处理
    return reply.send(success({ ok: true, aborted: count > 0, count }))
  })

  // POST /chat/steer — 中途引导进行中的对话流(Steer,2026-09-19 立)
  // 流式对话期间用户点闪电按钮提交引导文本:不打断当前工具执行,经网关转发到
  // ai-service `/llm/complete/stream/{session_id}/steer` 入队;tool loop 每轮
  // LLM 调用前 drain 注入 messages 并回发 event: steer(phase=injected)。
  // 寻址:replayKey = `${conversationId}:${messageId}`(与 abort 同键),取
  // streamToClient 预生成并存入 StreamSession.upstreamSessionId 的流会话 ID。
  // 状态码透传:200 入队成功 / 422 text 缺失 / 404 流不存在或已结束 / 429 队列满。
  const steerSchema = z.object({
    conversationId: z.string().min(1),
    messageId: z.string().min(1),
    /** 引导文本;上限与 ai-service 端截断(4000 字符)对齐 */
    text: z.string().min(1).max(4000),
  })

  server.post('/chat/steer', async (request, reply) => {
    const parsed = steerSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { conversationId, messageId, text } = parsed.data
    // F-03 同链路:先验会话归属再反查流;越权一律 404,不得把引导文本注入他人会话。
    if (!(await isConversationOwnedBy(conversationId, request.userId))) {
      return reply.status(404).send(error(404, '会话不存在'))
    }
    const replayKey = `${conversationId}:${messageId}`
    const session = findSession(replayKey)
    let upstreamSessionId: string | null =
      session && !session.finished && session.upstreamSessionId ? session.upstreamSessionId : null
    // 2026-12-25 蓝绿双实例/号池流:本机没有活动会话时回退查共享会话元数据。
    // 平台流(流在另一实例)→ 拿 upstreamSessionId 直接转发 ai-service;
    // 号池流(kind='pool',无 ai-service 会话)→ 入共享引导队列,由流所在实例轮次边界注入。
    if (!upstreamSessionId) {
      const store = getSseStateStore()
      const meta = await store.fetchSessionMeta(replayKey)
      if (meta?.kind === 'pool') {
        const queuedAt = new Date().toISOString()
        const queued = await store.enqueuePoolSteer(replayKey, { queuedAt, text, kind: 'guide' })
        if (!queued.ok) {
          if (queued.reason === 'full') {
            return reply.status(429).send(error(429, '引导队列已满,请等待当前步骤完成'))
          }
          request.log.info(
            { conversationId, messageId },
            '[ChatSteer] pool stream not found or finished',
          )
          return reply.status(404).send(error(404, '流不存在或已结束'))
        }
        request.log.info(
          { conversationId, messageId, queued: queued.queued },
          '[ChatSteer] pool steer enqueued',
        )
        return reply
          .status(200)
          .send({ ok: true, queued: queued.queued, kind: 'guide', queuedAt })
      }
      upstreamSessionId = meta?.upstreamSessionId ?? null
    }
    if (!upstreamSessionId) {
      // 流不存在/已结束/未启用 steer(缺 metadata 的降级流):透传 ai-service 同义 404,
      // 前端 toast「引导失败(队列已满或流已结束)」统一处理
      request.log.info({ conversationId, messageId }, '[ChatSteer] stream not found or finished')
      return reply.status(404).send(error(404, '流不存在或已结束'))
    }
    try {
      const resp = await aiServiceFetch(
        request,
        `/api/llm/complete/stream/${upstreamSessionId}/steer`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: request.headers.authorization ?? '',
          },
          body: JSON.stringify({ text }),
        },
      )
      const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>
      // L7648 单源映射:本路由已过 authenticate,下游再回 401/403 只可能是
      // **服务侧凭据**被上游拒收,不是用户会话失效。旧实现把 resp.status 原样出栈,
      // 于是 api-client 的 401 出口(refresh→notifyUnauthorized 链)把一次"别人家的 key 错了"
      // 读成"你登录过期了"——用户被踢下线,而真原因在我方。真 401 只允许由 plugins/auth.ts 发。
      const outbound = mapUpstreamOutbound(resp.status)
      if (!resp.ok) {
        if (outbound.remapped) {
          return reply
            .status(outbound.status)
            .send(
              error(
                outbound.status,
                UPSTREAM_AUTH_FAILED_MESSAGE,
                ErrorCode.UPSTREAM_AUTH_FAILED.code,
              ),
            )
        }
        // 其余(422/404/429)继续透传,前端据 429 提示队列已满
        return reply.status(outbound.status).send(data)
      }
      request.log.info(
        { conversationId, messageId, status: resp.status },
        '[ChatSteer] steer enqueued',
      )
      return reply.status(resp.status).send(data)
    } catch (e) {
      request.log.error({ err: e, conversationId, messageId }, 'steer proxy failed')
      return reply.status(502).send(error(502, (e as Error).message))
    }
  })

  // POST /chat/steer/withdraw — 撤回一条尚未注入的 steer 引导(差距③ Phase1 网关侧,2026-10-30 立)
  // 与 /chat/steer 同闸门语义:凭 replayKey = `${conversationId}:${messageId}` 反查
  // upstreamSessionId,转发 ai-service `/llm/complete/stream/{session_id}/steer/withdraw`
  // (body 只带 queuedAt 定位队列条目)。反查不到活动流 ⇒ 404(流不存在/已结束,与 steer 同判);
  // 上游三态结论 {ok, status:'withdrawn'|'already_injected'|'not_found'} 原样回传,网关不判读。
  const steerWithdrawSchema = z.object({
    conversationId: z.string().min(1),
    messageId: z.string().min(1),
    /** 队列条目定位键:steer 入队时上游回显的 queuedAt(number=epoch ms / string=ISO,原样转发) */
    queuedAt: z.union([z.number(), z.string().min(1)]),
  })

  server.post('/chat/steer/withdraw', async (request, reply) => {
    const parsed = steerWithdrawSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { conversationId, messageId, queuedAt } = parsed.data
    // F-03 同链路:撤回同样先验会话归属,越权一律 404,不得撤他人队列条目。
    if (!(await isConversationOwnedBy(conversationId, request.userId))) {
      return reply.status(404).send(error(404, '会话不存在'))
    }
    const session = findSession(`${conversationId}:${messageId}`)
    if (!session || session.finished || !session.upstreamSessionId) {
      // 与 /chat/steer 同闸门:活动流反查不到 ⇒ 404,不打到上游(条目随流消亡,无处可撤)
      request.log.info(
        { conversationId, messageId },
        '[ChatSteerWithdraw] stream not found or finished',
      )
      return reply.status(404).send(error(404, '流不存在或已结束'))
    }
    try {
      const resp = await aiServiceFetch(
        request,
        `/api/llm/complete/stream/${session.upstreamSessionId}/steer/withdraw`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: request.headers.authorization ?? '',
          },
          body: JSON.stringify({ queuedAt }),
        },
      )
      const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>
      // 三态(withdrawn/already_injected/not_found)与非 2xx 一律原样回传,网关不折叠语义
      return reply.status(resp.status).send(data)
    } catch (e) {
      request.log.error({ err: e, conversationId, messageId }, 'steer withdraw proxy failed')
      return reply.status(502).send(error(502, (e as Error).message))
    }
  })

  // POST /chat/steer/reorder — steer 队列重排(差距③ mutateQueue 网关侧,2026-10-30 立)
  // 姿势抄 /chat/steer/withdraw:凭 replayKey = `${conversationId}:${messageId}` 反查
  // upstreamSessionId,转发 ai-service `/llm/complete/stream/{session_id}/steer/reorder`
  // (body 只带 order = queuedAt 目标序列)。反查不到活动流 ⇒ 404(与 withdraw 同判);
  // 上游 {ok, queued, orderApplied} 与 422(覆盖不符)一律原样回传,网关不判读 ——
  // 竞态豁免(已 drain 条目出 order 校验)由上游单点判定。
  const steerReorderSchema = z.object({
    conversationId: z.string().min(1),
    messageId: z.string().min(1),
    /** 目标顺序:queuedAt 序列(须精确覆盖未消费条目,已 drain 条目由上游豁免) */
    order: z.array(z.string().min(1)),
  })

  server.post('/chat/steer/reorder', async (request, reply) => {
    const parsed = steerReorderSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { conversationId, messageId, order } = parsed.data
    // F-03e:重排与 c/d 同款 —— 反查流之前先验会话归属,越权 404,不得排他人队列。
    if (!(await isConversationOwnedBy(conversationId, request.userId))) {
      return reply.status(404).send(error(404, '会话不存在'))
    }
    const session = findSession(`${conversationId}:${messageId}`)
    if (!session || session.finished || !session.upstreamSessionId) {
      // 与 withdraw 同闸门:活动流反查不到 ⇒ 404,不打到上游(队列随流消亡,无处可排)
      request.log.info(
        { conversationId, messageId },
        '[ChatSteerReorder] stream not found or finished',
      )
      return reply.status(404).send(error(404, '流不存在或已结束'))
    }
    try {
      const resp = await aiServiceFetch(
        request,
        `/api/llm/complete/stream/${session.upstreamSessionId}/steer/reorder`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: request.headers.authorization ?? '',
          },
          body: JSON.stringify({ order }),
        },
      )
      const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>
      // 生效结果(orderApplied)与非 2xx 一律原样回传,网关不折叠语义
      return reply.status(resp.status).send(data)
    } catch (e) {
      request.log.error({ err: e, conversationId, messageId }, 'steer reorder proxy failed')
      return reply.status(502).send(error(502, (e as Error).message))
    }
  })

  // POST /chat/conversations/:id/directories — D201 多根工作区(2026-10-02):
  // 会话中途追加/移除目录(**整表替换**,空数组 = 清空,遵循统一工程规范
  // 控制帧)。顺序:auth → 属主 → 转发 ai-service(准入校验在那一侧:绝对路径/
  // 存在/是目录,任一非法整表拒绝 422,metadata 不写)→ 成功后才落会话 metadata
  // (additionalDirectories 键,空集删键)。运行时生效面 = ai-service 进程内
  // 注册表(mcp_server.set_session_extra_roots,键 = conversationId),工具路径
  // 校验层立即生效;重启后须重新下发(与 thread.settings 热更项同生命周期)。
  const directoriesSchema = z.object({
    paths: z.array(z.string().min(1)).max(16),
  })

  server.post('/chat/conversations/:id/directories', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    if (!request.userId) return
    const { id } = request.params as { id: string }
    const parsed = directoriesSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const conversation = await findConversationById(id)
    if (!conversation || conversation.userId !== request.userId) {
      return reply.status(404).send(error(404, '会话不存在或无权操作'))
    }
    try {
      const resp = await aiServiceFetch(
        request,
        `/api/llm/conversations/${encodeURIComponent(id)}/directories`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: request.headers.authorization ?? '',
          },
          body: JSON.stringify({ paths: parsed.data.paths }),
        },
      )
      const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>
      if (!resp.ok) {
        // 透传 ai-service 422(准入拒绝),metadata 保持原样(不部分生效)
        return reply.status(resp.status).send(data)
      }
      await setConversationAdditionalDirectories(request.userId, id, parsed.data.paths)
      request.log.info(
        { conversationId: id, count: parsed.data.paths.length },
        '[ChatDirectories] additional directories applied',
      )
      return reply.status(resp.status).send(data)
    } catch (e) {
      request.log.error({ err: e, conversationId: id }, 'directories proxy failed')
      return reply.status(502).send(error(502, (e as Error).message))
    }
  })

  // POST /agent/approval-response — 工具审批响应代理(2026-08-30 立)
  // 前端审批弹窗(组件订阅 /api/agents/tasks/stream 的 tool-approval 事件)点"批准/拒绝"后
  // 调用 /api/ai/agent/approval-response → 本端点 → 转发到 ai-service /api/agents/approval-response。
  // 审批注册表在 ai-service 进程内,响应写回后唤醒 agent_loop_v2 中等待的高危工具协程。
  const approvalResponseSchema = z.object({
    approval_id: z.string().min(1).optional(),
    approvalId: z.string().min(1).optional(),
    decision: z.enum(['approve', 'reject']),
    // D84(2026-09-23):审批作用域(once/session/always)与用户原因,透传到 ai-service;
    // 未携带时 ai-service 侧默认 session(兼容旧客户端行为)。
    scope: z.enum(['once', 'session', 'always']).optional(),
    reason: z.string().max(500).optional(),
  })

  server.post('/agent/approval-response', async (request, reply) => {
    const parsed = approvalResponseSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const approvalId = parsed.data.approval_id ?? parsed.data.approvalId
    if (!approvalId) {
      return reply.status(400).send(error(400, 'approval_id 必填'))
    }
    try {
      const resp = await aiServiceFetch(request, '/api/agents/approval-response', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: request.headers.authorization ?? '',
          ...(typeof request.headers['x-ihui-paid-consent'] === 'string'
            ? { 'x-ihui-paid-consent': request.headers['x-ihui-paid-consent'] }
            : {}),
        },
        body: JSON.stringify({
          approval_id: approvalId,
          decision: parsed.data.decision,
          scope: parsed.data.scope ?? 'session',
          ...(parsed.data.reason !== undefined ? { reason: parsed.data.reason } : {}),
        }),
      })
      const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>
      if (!resp.ok) {
        return reply.status(resp.status).send(data)
      }
      return reply.send(data)
    } catch (e) {
      request.log.error({ err: e, approvalId }, 'approval-response proxy failed')
      return reply.status(502).send(error(502, (e as Error).message))
    }
  })

  // GET /api/ai/admin/ai/chat/metrics — SSE 流式对话实时指标(admin 调试用)
  // P3-1 简化方案:不引入 prom-client,不改 business-metrics.ts(不在受影响文件清单),
  // 改为 admin JSON 端点暴露细分计数器,供 admin 看板查询。
  // Prometheus 抓取仍由 business-metrics.ts 的 /business-metrics 负责,本端点不直接进 Prometheus。
  // 注意:本插件注册时 prefix=/api/ai(见 routes/index.ts),故路由用相对路径 /admin/ai/chat/metrics,
  // 实际完整路径为 /api/ai/admin/ai/chat/metrics(避免双 /api 拼接 bug)。
  // P1 修复(2026-08-06):内部指标为 admin 调试端点,原只做登录校验(authenticate),
  // 任何登录用户可查看全站实时指标,改为 requireAdmin。
  server.get('/admin/ai/chat/metrics', { preHandler: requireAdmin }, async () => {
    return success(sseMetrics)
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import { CANVAS_AI_ACTIVITY_EVENT, CANVAS_AI_REFRESH_EVENT } from '@ihui/shared/canvas/constants'
import { useChatStore, type ChatMessage, type ChatRole } from '@/stores/chat'
import type { ChatStore } from '@/stores/chat-pane-context'
import { useAuthStore } from '@/stores/auth'
import { useLoginDialogStore } from '@/stores/login-dialog'
import { openPaidConsentFromError, takePaidConsentToken } from '@/stores/ai-paid-consent-dialog'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useLanguageStore } from '@/stores/language'
// D152(2026-09-29 立):goal_updated 下行帧的落点。本 store 自本票起是**本地缓存**,
// 服务端主副本变了就覆盖它(判序与幂等口径都在 applyServerGoal 里,此处只接线)。
import { useGoalStore } from '@/stores/goal'
import { getSamplingParams } from '@/stores/sampling-params'
import { getAppearanceConfig } from '@/stores/appearance-settings'
import { buildAiStyleDirective } from '@/lib/ai-style-directive'
import { resolveDebugPersonaId } from '@/lib/persona-debug-access'
import { getTimelineStoreForChatStore } from '@/stores/timeline-store'
import { toast } from '@/components/common'
import {
  streamChat,
  formatSSEError,
  getSSEErrorInfo,
  postToolResult,
  getMessages,
  createConversation,
  regenerateConversation,
  editAndRerunConversation,
  editAiMessageVersion,
  autoTitleConversation,
  branchConversation,
  type ToolDelegateEvent,
  // V3 #58(2026-09-26 立):主对话流工具审批请求事件(ai-service 高危工具执行前发)
  type ToolApprovalEvent,
  type WorkspacePermissionMode,
  // Budget 用量分档提醒事件(2026-09-19 立,网关发,流首 toast 提示用量进度)
  type BudgetEvent,
  // D155(2026-09-29 立):下行告警三档事件(config-warning/deprecation-notice/guardian-warning)
  type ConfigWarningEvent,
  type DeprecationNoticeEvent,
  type GuardianWarningEvent,
  // G-425:done 帧携带上游 finish/stop reason(截断提示数据源)
  type FinishReasonEvent,
  // 遵循统一工程规范):准入两格(inputId / 回执回调)已由
  // api-client StreamChatOptions 正式导出(B 路到场,dist 已重建),桥接类型已收编删除。
  type StreamChatOptions,
} from '@ihui/api-client'
// V3 #58(2026-09-26 立):审批请求桥接到全局 ToolApprovalDialog(channel 标记让
// 弹窗把决策回传到主聊天流端点,而非 agent 任务流端点 —— 两套注册表互不相通)
import { dispatchToolApprovalRequest } from '@/components/ai/tool-approval-helpers'
// D131:主对话流连接状态位的信号出口(仅异常态上屏;由 onReconnect 置位、运行结束清账)
import {
  clearStreamConnection,
  markStreamDisconnected,
  markStreamReconnecting,
} from '@/components/chat/connection-status-bar'
import { listCheckpoints, restoreCheckpoint, type CheckpointMeta } from '@/api/checkpoint-api'
// 2026-11-16 立:任务标题实时更新开关(关闭后第 3 轮重估不再触发,标题固定为创建时名称)
import { readTitleAutoUpdate } from '@/components/chat/title-update-policy'
import { expandRuleToken } from '@/stores/memory'
import { expandContextTokens } from '@/lib/context-token-expander'
// 2026-11-24 立(craft deep 榨取竞品 powerSaveBlocker):长任务期间持有系统不休眠。
// owner 引用计数在 lib/wake-lock 内,这里只按 assistantId 挂载 acquire/release。
import { acquireWakeLock, releaseWakeLock } from '@/lib/wake-lock'
// P3 #30(2026-09-16 立):diff 评审意见 → agent 上下文注入
import { appendDiffComments } from '@/lib/diff-comments'
import { emitAgentHook } from '@/stores/agent-hooks'
import { maybeAutoCaptureWiki } from '@/stores/repo-wiki'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
// P3 #43(2026-09-16 立):成本预检/对比状态
import {
  useCostGuardStore,
  isCostNegotiationEnabled,
  COST_NEGOTIATION_THRESHOLD_USD,
} from '@/stores/cost-guard'
import { fetchApi } from '@/lib/api'
import { logger } from '@/lib/logger'
// G-248/G-916415 R1 web 腿:帧级 traceId 的错误上报消费点(onError → crash-reports 发射面)
import {
  buildStreamErrorReport,
  reportFrameWatermarkFacts,
  reportStreamError,
} from './stream-error-report'
import { getModelContextCapacity } from '@/lib/model-context-capacity'
import { resolveEffectiveContextLimit } from '@ihui/shared/utils/context-window-tiers'
import { isContextAtCompactionThreshold } from '@/lib/token-estimate'
import {
  getBrowserWorkspaceHandle,
  isBrowserHandleWorkspaceKey,
} from '@/lib/workspace-context-loader'
import { isTauri } from '@/lib/tauri-bridge'
import {
  ADMIN_CONTENT_TOOL_NAMES,
  executeAdminContentTool,
  executeWorkspaceTool,
} from '@/lib/workspace-tool-executor'
import { createAdminContentOps } from '@/lib/admin-content-ops'
import {
  filePathOfArgs,
  getFileAttribution,
  saveFileAttribution,
} from '@/lib/line-attribution-store'
import type { AttributionRange } from '@ihui/shared/attribution'
import {
  mapSpawnToTimelineEvent,
  mapProgressToTimelineUpdate,
  mapEndToTimelineUpdate,
} from '@/lib/subagent-timeline-mapper'
import { loadBrowserWorkspaceContext } from './workspace'
import { resolveRoundModel } from './model-switch'
import {
  canvasToolsFor,
  docReviseToolsFor,
  eduToolsFor,
  fileToolsFor,
  financeToolsFor,
  hrToolsFor,
  mergeAgentTools,
  opsContentToolsFor,
  uiControlToolsFor,
  videoToolsFor,
} from './tool-config'
import {
  clearCompactionPreview,
  createToolCallHandler,
  createOpenAiToolCallHandler,
  createToolDeltaHandler,
  createToolSummaryHandler,
  createReviewFindingHandler,
  createUsageHandler,
  createAgentDeltaBatcher,
  localizeQuotaExhausted,
  isMaxTokensTruncatedFinishReason,
} from './stream-handlers'
import { createSmoothDeltaBatcher } from './smooth-delta-batcher'
// 票60 步序三(2026-10-18):CustomEvent 触发面注册 + abort 域按 store 实例隔离
import { getStreamRuntime } from './stream-runtime'
import { estimateLiveUsage, estimateTokenCount } from './live-usage'
// 票64(2026-10-18 立):AI 消息编辑落新版本后,服务端回写行按与历史加载同一份白名单水合
import { hydrateHistoryMessage } from './history-message'
// V3 #69:budget 命名帧的唯一落点(输入框上方 ContextBudgetBar 读它;toast 照旧)
import { clearBudgetEvent, noteBudgetTrustedZeroPhase, setBudgetEvent } from './budget-state'
// 批次 3(2026-11-06):stopped 档 toast 文案与内联提示条共用 shared 的唯一原因码映射
import { budgetStopReasonKey } from '@ihui/shared/chat/budget-stop-note'
// 批次 3(2026-11-06):compaction 帧的可选 boundary → 会话级回看状态(刷新后另有查询回放)
import { noteCompactionBoundary } from './compaction-boundary'
// 79 号票:请求级权限双轴的唯一取值实现(显式双轴优先,否则按单轴映射派生)
import { resolveRequestAxes } from '@/lib/permission-axes'
// D155(2026-09-29 立):下行告警三档(config-warning/deprecation-notice/guardian-warning)
// 的落点(输入框上方 StreamAlertBar 读它)。契约见 shared contract.ts SSE_ALERT_EVENTS 段。
import { setStreamAlert } from './stream-alerts'
// V3 #63(2026-09-27 立):form_request 帧 → 消息流业务表单的对话流消费点。
// 投影判据(什么帧才配渲染成表单)只在 form-request-frame.ts 一处;此处只接线。
import { projectFormRequestFrame } from './form-request-frame'
import { useBusinessFormStore } from '@/stores/business-forms'
import {
  tryHandleReviewTargetSlash,
  tryHandlePermissionSlash,
  tryHandleSelfMediaSlash,
  tryHandleGoalSlash,
  tryHandleBtwSlash,
  tryHandleCommitSlash,
  tryHandleToolSlash,
} from './slash-commands'
import { persistMessageSafe, persistQuestionSafe } from './persistence'
// 2026-11-21 立:选中图像/视频档时改走生成端点(见 media-model-send.ts 头注)
import { handleMediaModelSend, mediaKindOfModel } from './media-model-send'
// 2026-11-08 立:SSE `question-resolved` 结算帧解析与落地(按 questionId 匹配清挂起态)
import { applyQuestionResolvedEvent, parseQuestionResolvedPayload } from './question-resolved'
// Runtime 插话能力声明落库口(帧载荷 → store;D69 runtimeSupportsInterjection 的数据源)
import { noteRuntimeCapabilities } from './runtime-capabilities'
import type { PlanStep, TerminalTask } from '@ihui/types/ai'
import type { ChatAttachmentInput } from '@ihui/types'
/**
 * 发送链"建会话后同步 URL"的唯一落点出口(RP-46,2026-11-16 立):
 * - opts.stayOnPage === true:板块页就地发起 —— 保留当前 pathname,不换页;
 * - 否则交给 chatDeeplinkPath:工作台形态留 /chat/workbench,其余恒回 /chat。
 * 三处 router.replace 全走本函数,不得旁路(§0.6 单一真相源;复制即漂移)。
 * 测试:src/hooks/use-chat/__tests__/finance-stay-on-page.test.ts ①②。
 */
function resolveDeeplinkTarget(
  conversationId: string,
  opts?: Pick<SendMessageOptions, 'stayOnPage'>,
): string {
  const sp = new URLSearchParams(window.location.search)
  sp.set('conversationId', conversationId)
  const path =
    opts?.stayOnPage === true
      ? window.location.pathname
      : chatDeeplinkPath(window.location.pathname)
  return `${path}?${sp.toString()}`
}

// 建会话后的 URL 同步目标:侧栏/根形态恒 '/chat'(旧行为逐字),工作台形态留在 /chat/workbench
// (两形态共享内核的"新建会话不得被拽回侧栏"钉子;判据单一真相源见 spec)。
// RP-46 板块就地发起见上方 resolveDeeplinkTarget(2026-11-16)。
import { chatDeeplinkPath } from '@ihui/shared/ui/chat-workbench-shell-spec'
// G-816008 接线(2026-10-29):「已 accepted 未投影」账本的端内准入判定。
// 判据全在 @ihui/shared/chat/pending-command-registry,本文件只调 claim / settle 两枚出口。
import { claimPendingSend, settlePendingSend } from './pending-send'
// 回合答案完整性(2026-10-29):空响应不伪造 agent 气泡 + 非"完成"呈现态的唯一判定层。
import { applyTurnAnswerFallback, markEmptyTurn } from './turn-answer-fallback'
// 遵循统一工程规范):命名错误码 → 分类处置(动作 / 可重试)。
// 判据与文案键都在共享层与 lib/stream-error-view,本文件只做拼装与落地(与 send-answer.ts 同谱)。
import {
  emitPlannedStreamErrorToast,
  planStreamErrorToast,
  presentStreamError,
  type StreamErrorPresentation,
} from '@/lib/stream-error-view'
// 遵循统一工程规范。
// 响应头不算收下。正文 / 流尾 / 配对回执才算。未收下就撤回乐观气泡并留住草稿。
import {
  admissionCountsAsAccepted,
  createInputId,
  createSendAdmissionTracker,
} from '@ihui/shared/chat'
import type { ChatActionContext } from './types'
import { createClientId } from '@/lib/client-id'
import { writeAdmissionMeta } from './admission-meta'

// =============================================================================
// CustomEvent 触发面的注册(票60 步序三,2026-10-18 实例化)
// =============================================================================
// 原形态:sendMessageInstance / sendActionCtx 是本文件模块级 let 单例 —— 多窗格下
// 会被最后一次渲染的实例覆盖,regenerate/branch 触发面错窗格。
// 现形态:收进按 store 实例隔离的运行时记录(stream-runtime.ts)。票60 步序四把
// chat store 提为显式参数(默认单例 useChatStore):单例场景逐字节等价,窗格场景
// 由消费面传入 pane 实例,每窗格的触发面与中断域独立。
export interface SendMessageOptions {
  /** 重新生成模式(2026-08-30 立):
   *  true 时不重复 addMessage/persist 用户消息 —— 历史已被截断到该用户消息之前,
   *  store 中已存在该用户消息,仅需补一个 assistant 占位并走流式。 */
  regenerate?: boolean
  /** 票59(消息级版本切换 3/3,2026-10-22 立):regenerate 的 sibling 入族坐标。
   *  (rootId, siblingIndex) 交给三件事 —— ① 占位行按族尾插入且带坐标(mergeVersionMessage,
   *  与票64 编辑链同构),旧回复即刻被读投影压成"上一版"而不是消失;② 发给 LLM 的
   *  history 切到族根之前(旧回复与后续轮次不进上下文,与旧截断语义同位);
   *  ③ streamChat metadata 透传坐标,回调落库时新回复以 sibling 入族(网关+worker 腿)。
   *  缺省 = 普通发送,三条全不触发。 */
  version?: { rootId: string; siblingIndex: number }
  /** G-816008(2026-10-29 立):人工放行「已 accepted 未投影」那一格。
   *  只由"被拦 toast 的『仍要发送』"传入 —— 走与普通发送**同一条**链(不另开一条绕过判定的
   *  发送路径),但准入判定按 force 语义结算旧条目后重新登记。 */
  forcePending?: boolean
  /** RP-46 财务部板块「就地发起」(2026-11-16 立):true 时发送副产建会话后的 URL 同步
   *  保留当前 pathname,不交给 chatDeeplinkPath 换页。
   *  立因:chatDeeplinkPath 对任意非工作台前缀恒回 /chat,而财务部板块页(/finance-ai 等)
   *  不在工作台前缀内 —— 缺省行为必然把用户从板块页拽到 chat 页,违背「板块就地发起」。
   *  该选项让板块页声明"我就在本页起会话",面板照常承接流式回复。 */
  stayOnPage?: boolean
  /** 2026-11-27 立:本轮随消息上行的文档类附件(服务端按 fileId 取回字节并提正文注入)。
   *  只有 `ReferenceItem.type === 'file'` 且已完成上传(fileId 已回写)才进此数组;
   *  图片/视频/文本引用仍在正文内联,不重复解析。 */
  attachments?: ChatAttachmentInput[]
  /** 2026-12-20 立:本轮强制携带的工具名(如画布对话节点固定带 canvas_ops)。
   *  与意图条件工具合并后随 agentTools 上行,不改变普通聊天的工具面。 */
  extraTools?: string[]
}

/**
 * 首轮回复后自动生成会话标题(2026-09-15 立,四竞品对齐 V2 #15):
 * 调 POST /conversations/:id/auto-title(LLM 依据首条用户消息生成,仅默认标题「新对话」被覆盖)。
 * 成功后 invalidate 会话列表缓存,侧栏即时显示新标题。任何失败静默(不打扰用户)。
 */
async function autoTitleAfterFirstTurn(
  queryClient: ChatActionContext['queryClient'],
  conversationId: string,
  firstUserText: string,
  model: string,
): Promise<void> {
  try {
    // 2026-11-23:后端 schema 限 text ≤ 4000,首条消息常远超 —— 不截断会 400,标题永远生成不出来。
    const res = await autoTitleConversation(conversationId, firstUserText.slice(0, 4_000), {
      model,
    })
    if (res.success && res.data?.updated && res.data.title) {
      await queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
      await queryClient.invalidateQueries({ queryKey: ['chat', 'favorites'] })
    }
  } catch {
    // 标题生成失败:静默降级,保持默认标题(与后端静默策略对称)
  }
}

/**
 * 第 3 轮回复后按最近真实对话重估标题(2026-11-16 立)。
 * 仅在设置页「实时更新标题」开启时触发:服务端读最近 20 条消息生成新标题,
 * 且只覆盖自动生成的非默认标题 —— 用户手动改名永不被吞(服务端 titleSource 判定)。
 * 失败静默,保持当前标题。
 */
async function autoTitleAfterThirdTurn(
  queryClient: ChatActionContext['queryClient'],
  conversationId: string,
  model: string,
): Promise<void> {
  try {
    const res = await autoTitleConversation(conversationId, '', {
      model,
      strategy: 'conversation',
      overwriteAuto: true,
    })
    if (res.success && res.data?.updated && res.data.title) {
      await queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
      await queryClient.invalidateQueries({ queryKey: ['chat', 'favorites'] })
    }
  } catch {
    // 与首轮同一静默策略:不重试、不打扰
  }
}

/**
 * 「本轮其实有可见产物,只是没有正文」的判定。
 *
 * 起因是实测回归:review-finding 帧只写 `reviewFindingsByMessageId`,assistant 行正文仍为空 ——
 * 若只看 content 就给这种回合补"没有返回任何内容",等于把**成功的回合说成失败**。
 *
 * 取的全部是 store 里**已经存在**的事实,不新增任何状态:
 * 工具卡 / plan 步骤 / 终端任务 / 子代理活动 / AI 提问 / 审查结论 / 记忆条目。
 * 判据方向恒为"能少报一次错就少报":宁可漏补一张失败卡(界面至少还有结构化产物可看),
 * 也不能给有产物的回合贴失败标签。
 *
 * **刻意只用于"要不要落失败卡"这一格**,不参与共享层的 append/duplicate/empty 判定 ——
 * 早先版本试过给共享层塞一段哨兵文本冒充"答案已在",结果哨兵被当成 append 写进了转写
 * (实测:`assistant` 行内容变成 `\u0000turn-output-present`)。判定与呈现是两件事,
 * 共享层管前者,端内管后者。
 */
function hasVisibleTurnOutput(
  chatStore: ChatStore,
  assistantId: string,
  tail: ChatMessage | undefined,
): boolean {
  if (!tail) return false
  if ((tail.toolCalls?.length ?? 0) > 0) return true
  if ((tail.planSteps?.length ?? 0) > 0) return true
  if ((tail.terminalTasks?.length ?? 0) > 0) return true
  if ((tail.subagentActivities?.length ?? 0) > 0) return true
  if (tail.question) return true
  const state = chatStore.getState()
  if ((state.reviewFindingsByMessageId[assistantId]?.length ?? 0) > 0) return true
  if (state.memoryUpdateNotices.some((n) => n.messageId === assistantId && n.items.length > 0)) {
    return true
  }
  return false
}

export function createSendMessage(
  ctx: ChatActionContext,
  chatStore: ChatStore = useChatStore,
): (content: string, opts?: SendMessageOptions) => Promise<boolean> {
  const {
    t,
    router,
    queryClient,
    setFallbackNotice,
    abortRef,
    lastSentContentRef,
    sendInFlightRef,
    streamGenerationRef,
    streamConversationRef,
    streamErrorLabels,
  } = ctx
  // 票60 步序三:actionCtx 注册挪到与 sendInstance 同一处(文件尾),按 store 实例落账
  const sendRuntime = getStreamRuntime(chatStore)
  // 票60 普查批(2026-10-21):timeline 是伴生 store,按 chatStore 反查 paneId 取窗格实例
  // (chat-panes 的 paneIdForChatStore;根单例 chatStore ⇒ null ⇒ 回落根单例)。
  const timelineStore = getTimelineStoreForChatStore(chatStore)
  const sendMessage = async (content: string, opts?: SendMessageOptions): Promise<boolean> => {
    const text = content.trim()
    if (!text) return false
    // 2026-11-27 立:文档附件元数据要随 user 消息一起落库。只靠正文里的
    // `> 📎 文件名` 无法在下一轮找回 fileId;metadata.attachments 是会话级文件
    // 续读的唯一索引(网关按 fileId 从上传登记表重新提正文)。
    const attachmentInputs = opts?.attachments?.slice(0, 10) ?? []
    const attachmentMetadata =
      attachmentInputs.length > 0 ? { attachments: attachmentInputs } : undefined
    // 重新生成模式:跳过斜杠命令拦截/AI 自动模式检测(用户问题来自历史,不应再触发)
    const isRegenerate = opts?.regenerate === true
    // 票59(3/3):regenerate 的 sibling 入族坐标(由 regenerateMessage 从 /regenerate 响应取)
    const version = opts?.version
    // 2026-08-06 修复:入口即置在途锁,覆盖 createConversation/斜杠命令等
    // await 间隙,防止快速连按 Enter/双击重复发送(原仅靠 isStreaming 防重,
    // 但 setStreaming(true) 在网络往返之后才执行,存在竞态窗口)。
    if (sendInFlightRef.current) return false

    // D06 审查对象选择器(2026-10-24):`/review uncommitted|branch <ref>|commit <sha>`
    // 先把目标变更只读地收集成一段 diff 再发送;未命中返回 null = 走原链路。
    const reviewPrompt = isRegenerate ? null : await tryHandleReviewTargetSlash(text, t)
    // W25(2026-09-14):#Rule token 展开 —— 正文含 #Rule 时把规则 YAML 内联进发送文本,
    // 仅影响发给 LLM 的内容,store/持久化仍保留原始用户输入(避免展开块污染历史气泡)。
    // 四竞品对齐 V2 #18(2026-09-15):#Codebase/#Terminal/#Docs/@目录:<路径> 语义源展开。
    const baseLlmText = await expandContextTokens(expandRuleToken(reviewPrompt ?? text))
    // P3 #30(2026-09-16 立):diff 评审意见定向注入 —— 用户对上一轮代码改动的意见格式化为
    // `<diff_review>` 块追加到发给 LLM 的文本尾部(同样只影响发给 LLM 的内容)。
    // 重新生成模式跳过:该路径发送的是历史上下文,llmText 不参与请求,
    // 若此处一并注入并在发起前清空,意见会白白丢失 → regenerate 时保留队列不动。
    const pendingDiffComments = chatStore.getState().pendingDiffComments
    const llmText =
      isRegenerate || pendingDiffComments.length === 0
        ? baseLlmText
        : appendDiffComments(baseLlmText, pendingDiffComments)
    const store = chatStore.getState()
    if (store.isStreaming) return false

    sendInFlightRef.current = true
    // 所有提前 return 前必须解锁(见下方各处 sendInFlightRef.current = false)
    lastSentContentRef.current = text

    // /goal 会话目标斜杠命令拦截(W24,2026-09-14 立):
    // - 纯 goal store 状态机操作,不需要登录,不调用 LLM,不创建会话
    // - 设定/查看/标记完成/清除,命中即清空输入框 + toast 反馈
    if (!isRegenerate && tryHandleGoalSlash(text, t, chatStore)) {
      sendInFlightRef.current = false
      return true
    }

    // /btw 临时侧聊斜杠命令拦截(W24,2026-09-14 立,遵循统一工程规范):
    // - 直调 REST 单副本问答,不走 LLM chat 流,不创建会话,不写主线历史
    // - 回答携带 meta.sidechat 标记,主线历史构建与持久化均过滤
    if (!isRegenerate && (await tryHandleBtwSlash(text, t, chatStore))) {
      sendInFlightRef.current = false
      return true
    }

    // /commit Smart Commit 斜杠命令拦截(W28,2026-09-14 立,对齐 CodeBuddy AI 提交):
    // - AI 生成提交信息并自动 git add + commit,不走 LLM chat 流,不创建会话
    // - commit.before/after 钩子事件在此触发
    if (!isRegenerate && (await tryHandleCommitSlash(text, t, chatStore))) {
      sendInFlightRef.current = false
      return true
    }

    // D117 工具型斜杠命令拦截(2026-09-27 立,遵循统一工程规范):
    // - 纯前端动作或直调 REST,不走 LLM chat 流,不创建会话
    // - /status 以 sidechat 消息回显;/diff 打开会话改动总览弹窗
    if (
      !isRegenerate &&
      (await tryHandleToolSlash(text, t, chatStore, (href) => router.push(href)))
    ) {
      sendInFlightRef.current = false
      return true
    }

    // /permission ask|auto|full 动作型斜杠命令拦截(2026-07-25 深化,遵循统一工程规范):
    // - 纯 UI 模式切换,不需要登录,不调用 LLM,不创建会话
    // - 命中即清空输入框 + toast 反馈(切 full 时弹 5s 撤销 toast)
    if (!isRegenerate && (await tryHandlePermissionSlash(text, t))) {
      sendInFlightRef.current = false
      return true
    }

    // 2026-11-16 用户定档:ChatMode 手动切换与关键词自动判定全部移除 ——
    // 发送链固定全工具开放(见 extraBody.mode),由 AI 自主决定是否使用工具。

    // 未登录拦截(2026-07-24 立,修复"未登录点发送无反应"问题):
    // - 不调 createConversation(避免 401 无可见反馈)
    // - toast 提示 + 弹出登录弹窗(用户偏好:登录/注册用弹窗)
    // - return false 让 MessageInput 保留输入内容,登录后可直接重发
    // - 注意:仅检查 isAuthenticated(UI 标志位)。token 刷新后为 null 但 cookie 仍有效,
    //   不能用 !token 判断,否则会误拦刷新后已登录用户。stale 场景由 createConversation
    //   401 失败兜底(下方 createRes.status === 401 分支处理)。
    if (!useAuthStore.getState().isAuthenticated) {
      toast.warning(t('loginRequired'), {
        description: t('loginRequiredDesc'),
      })
      useLoginDialogStore.getState().open('login')
      sendInFlightRef.current = false
      return false
    }

    // 拦截自媒体斜杠命令(/wechat-article / /koubo-script / /auto-task),
    // 直接调 skill API,不走 LLM chat 流。结果作为 assistant 消息追加到对话。
    // 2026-08-16 修复:命中后 assistant 消息需携带 permissionMode,
    // 且需确保 conversationId 已创建后再持久化 user/assistant(原逻辑只 addMessage 不持久化,
    // 导致刷新或跨端同步时丢失斜杠命令结果)。
    const slashHit = !isRegenerate
      ? await tryHandleSelfMediaSlash(text, (assistantContent, extra) => {
          const m = store.currentModel
          // 2026-08-31:未绑定工作区时读暂存模式,消息徽章透明性不丢失
          const st = useAiPanelStore.getState()
          const slashMode = st.activeWorkspace?.mode ?? st.pendingPermissionMode ?? undefined
          store.addMessage({ role: 'user', content: text, model: m })
          store.addMessage({
            role: 'assistant',
            content: assistantContent,
            model: m,
            permissionMode: slashMode,
            // P3 #36(2026-09-16 立):/bestof 结果卡按 runId 关联,消息流内渲染并排对比
            meta: extra?.bestOfRunId ? { bestOfRunId: extra.bestOfRunId } : undefined,
          })
        })
      : false
    if (slashHit) {
      // 斜杠命令路径同样需要 conversationId 才能持久化 user/assistant。
      // 若尚无会话,先创建(与下方主流程对齐,保持 fire-and-forget 后台持久化)。
      let slashCid = store.conversationId
      if (!slashCid) {
        const createRes = await createConversation({ model: store.currentModel })
        if (!createRes.success) {
          if (createRes.status === 401) {
            // 幽灵态(isAuthenticated=true 但 access token 尚未恢复):不清登录态、不弹窗,交给 bootstrap 续期
            const { isAuthenticated: wasAuthenticated, token: wasToken } = useAuthStore.getState()
            if (wasAuthenticated && !wasToken) {
              toast.info(t('loginRestoring'), {
                description: t('loginRestoringDesc'),
              })
            } else {
              toast.warning(t('loginExpired'), {
                description: t('loginExpiredDesc'),
              })
              useAuthStore.setState({ isAuthenticated: false, user: null })
              openLoginDialogOnce('/')
            }
          } else {
            toast.error(t('createConversationFailed'), {
              description:
                createRes.error ||
                t('serviceUnavailable', { status: String(createRes.status ?? t('unknownStatus')) }),
              action: {
                label: t('retry'),
                onClick: () => sendMessage(lastSentContentRef.current),
              },
            })
          }
          sendInFlightRef.current = false
          return false
        }
        slashCid = createRes.data.conversation.id
        store.setConversationId(slashCid)
        // 工作区按会话隔离(2026-09-04):新会话挂上当前待绑定工作区
        useAiPanelStore.getState().bindWorkspaceToConversation(slashCid)
        router.replace(resolveDeeplinkTarget(slashCid, opts), {
          scroll: false,
        })
        queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
      }
      // 持久化 user + assistant(后台 fire-and-forget,失败沿用 persistMessageSafe 现有 toast 行为)
      void persistMessageSafe(slashCid, text, 'user', undefined, undefined, undefined, chatStore)
      const lastAssistant = chatStore
        .getState()
        .messages.findLast((mm) => mm.role === 'assistant' && mm.content)
      if (lastAssistant) {
        void persistMessageSafe(
          slashCid,
          lastAssistant.content,
          'assistant',
          undefined,
          lastAssistant.reasoning,
          undefined,
          chatStore,
        )
      }
      sendInFlightRef.current = false
      return true
    }

    const model = store.currentModel

    // 1. 若无 conversationId，先创建会话并同步 URL
    let conversationId = store.conversationId
    if (!conversationId) {
      const createRes = await createConversation({ model })
      if (!createRes.success) {
        // 401 兜底(2026-07-24 立):isAuthenticated 可能 stale(localStorage 持久化但 cookie 已失效),
        // createConversation 返回 401 时需明确提示用户重新登录,而非静默 setError。
        // fetchApi wrapper 已调 openLoginDialogOnce 打开弹窗,此处补 toast + 同步 auth 状态。
        if (createRes.status === 401) {
          // bootstrap 幽灵态不弹窗(避免刷新后并发请求的 401 打断自动登录)
          const { isAuthenticated: wasAuthenticated, token: wasToken } = useAuthStore.getState()
          if (wasAuthenticated && !wasToken) {
            toast.info(t('loginRestoring'), {
              description: t('loginRestoringDesc'),
            })
          } else {
            toast.warning(t('loginExpired'), {
              description: t('loginExpiredDesc'),
            })
            useAuthStore.setState({ isAuthenticated: false, user: null })
            openLoginDialogOnce('/')
          }
        } else {
          // 2026-07-27 修复"登录后点击发送无反应":createConversation 非 401 失败时
          // (如 500/502/网络错误)只调 store.setError 用户看不到任何反馈,误以为按钮失灵。
          // 必须 toast.error 让用户看到错误原因,并附带重试按钮。
          const errMsg =
            createRes.error ||
            t('serviceUnavailable', { status: String(createRes.status ?? t('unknownStatus')) })
          toast.error(t('createConversationFailed'), {
            description: errMsg,
            action: {
              label: t('retry'),
              onClick: () => sendMessage(lastSentContentRef.current),
            },
          })
          store.setError(createRes.error)
        }
        sendInFlightRef.current = false
        return false
      }
      conversationId = createRes.data.conversation.id
      // 埋点:创建对话成功(非 React 模块,轻量上报不阻塞)
      void fetchApi('/api/analytics/track', {
        method: 'POST',
        body: JSON.stringify({
          events: [{ name: 'conversation_create', category: 'chat', props: { ts: Date.now() } }],
        }),
      })
      store.setConversationId(conversationId)
      // W28 Hooks 事件:session.start(新会话创建完成)
      emitAgentHook('session.start', { summary: conversationId })
      // 工作区按会话隔离(2026-09-04):新会话挂上当前待绑定工作区,
      // 必须先于 ai-side-panel 的换装 effect 执行,否则会被"未绑定→解绑"逻辑清掉
      useAiPanelStore.getState().bindWorkspaceToConversation(conversationId)
      router.replace(resolveDeeplinkTarget(conversationId, opts), {
        scroll: false,
      })
      queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
    }

    // 2026-11-21 立:选中的是图像/视频档 ⇒ 走生成端点,不把模态模型送进 /chat/completions
    // (上游按对话协议收画图/出片模型必然 400,用户看到的就是"列表里能选、发出去不出东西")。
    // 分流放在会话已解析之后,user/assistant 两条都能落库;重新生成模式/版本族重跑不接管
    // (历史里没有可再生的模态轮次)。在途锁保持到生成结束,避免 40s 出图期间连发两条。
    if (!isRegenerate && !version) {
      const mediaModel = chatStore.getState().currentModel
      const mediaKind = mediaKindOfModel(mediaModel)
      if (mediaKind) {
        const perm = useAiPanelStore.getState()
        try {
          return await handleMediaModelSend({
            text,
            model: mediaModel,
            kind: mediaKind,
            permissionMode: perm.activeWorkspace?.mode ?? perm.pendingPermissionMode ?? undefined,
            deps: {
              addMessage: (msg) => chatStore.getState().addMessage(msg),
              updateToolCall: (mid, tcid, updates) =>
                chatStore.getState().updateToolCall(mid, tcid, updates),
              persist: (c, role) => {
                if (conversationId) {
                  void persistMessageSafe(
                    conversationId,
                    c,
                    role,
                    undefined,
                    undefined,
                    undefined,
                    chatStore,
                  )
                }
              },
            },
          })
        } finally {
          sendInFlightRef.current = false
        }
      }
    }

    // 1.5「已 accepted 未投影」准入判定(G-816008 接线,2026-10-29)
    // 位置刻意在这里:conversationId 已解析(账本按会话分桶),而用户消息**尚未**入 store /
    // 尚未落库 —— 被拦下时是零副作用的,不需要事后回滚任何东西。
    // 重新生成模式跳过:那一轮的用户消息早已存在,不是新指令。
    let pendingCommandId: string | null = null
    if (!isRegenerate) {
      const claim = claimPendingSend({
        conversationId,
        text,
        rows: store.messages,
        force: opts?.forcePending === true,
      })
      if (!claim.allowed) {
        sendInFlightRef.current = false
        // 定向说明 + 一键人工放行:失效方向是"多要一次说明",不是"多放一次跳门"。
        // 放行走同一条 sendMessage(带 forcePending),不另开绕过判定的发送路径。
        toast.warning(t('duplicatePendingTitle'), {
          description: t('duplicatePendingDesc'),
          action: {
            label: t('permission.dangerousCommandProceed'),
            onClick: () => void sendMessage(text, { ...opts, forcePending: true }),
          },
        })
        return false
      }
      pendingCommandId = claim.commandId
    }

    // 2. 用户消息先不落库。乐观气泡可以先上屏,但「已发送」要等服务端收下这一轮
    // (admission 回执或正文/流尾证据)才 persist。提前落库会让刷新后的历史假装这一轮成功了。

    // W24(2026-09-14):/btw 侧聊消息(meta.sidechat)不进入主线 LLM 历史
    // 票59(3/3):sibling 模式把上下文切到**族根之前** —— 后端不再删行(1/3)、前端
    // 也不再截断本地列表,旧回复与后续轮次不得混进新回复的上下文(与旧截断语义同位)。
    // 族根不在列表(分页切割/局部回放)时回落全量:宁可多带一轮上下文,不可无声丢半段历史
    // (与读投影"族根缺席则整族保留"同一失效方向,见 message-version-family.ts 头注)。
    const historySource = (() => {
      if (!version) return store.messages
      const cut = store.messages.findIndex((m) => m.id === version.rootId)
      return cut === -1 ? store.messages : store.messages.slice(0, cut)
    })()
    const history = historySource
      .filter(
        (m) =>
          !m.error &&
          (m.role === 'user' || m.role === 'assistant') &&
          m.content &&
          m.meta?.sidechat !== true,
      )
      .map((m) => ({ role: m.role, content: m.content }))

    // 四竞品对齐 V2 #15(2026-09-15 立):是否为该会话首轮对话(无历史 assistant 回复)。
    // 仅首轮结束后自动生成会话标题;后续轮次/重新生成不触发。
    const priorAssistantTurns = history.filter((m) => m.role === 'assistant').length
    const isFirstAssistantTurn = !isRegenerate && priorAssistantTurns === 0
    // 2026-11-16 立:第 3 轮回复后允许一次重估(实时更新标题开关开启时)
    const isThirdAssistantTurn = !isRegenerate && priorAssistantTurns === 2

    // P3 #43 阶段2(2026-09-16 立):阻塞式成本协商——位于 addMessage 副作用之前,
    // 取消时零残留。开关 off(默认)= 静默预检(v1 知情);on 且估算超阈值 = 确认条。
    const costGuardMessages = [...history, { role: 'user' as const, content: llmText }]
    if (costGuardMessages.length > 0 && model) {
      try {
        const r = await fetchApi<{
          estimatedTokensIn: number
          estimatedTokensOut: number
          estimatedTokensOutLow?: number
          estimatedCostUsd: number
          estimatedCostUsdLow?: number
          priced: boolean
        }>('/api/chat/cost-estimate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model, messages: costGuardMessages }),
        })
        if (r.success && r.data) {
          const lowOut =
            typeof r.data.estimatedTokensOutLow === 'number' &&
            Number.isFinite(r.data.estimatedTokensOutLow) &&
            r.data.estimatedTokensOutLow >= 0 &&
            r.data.estimatedTokensOutLow < r.data.estimatedTokensOut
              ? r.data.estimatedTokensOutLow
              : undefined
          const lowCost =
            typeof r.data.estimatedCostUsdLow === 'number' &&
            Number.isFinite(r.data.estimatedCostUsdLow) &&
            r.data.estimatedCostUsdLow >= 0 &&
            r.data.estimatedCostUsdLow < r.data.estimatedCostUsd
              ? r.data.estimatedCostUsdLow
              : undefined
          const estimate = {
            estimatedTokensIn: r.data.estimatedTokensIn,
            estimatedTokensOut: r.data.estimatedTokensOut,
            ...(lowOut !== undefined ? { estimatedTokensOutLow: lowOut } : {}),
            estimatedCostUsd: r.data.estimatedCostUsd,
            ...(lowCost !== undefined ? { estimatedCostUsdLow: lowCost } : {}),
            priced: r.data.priced,
          }
          useCostGuardStore.getState().setEstimate(estimate)
          if (
            isCostNegotiationEnabled() &&
            estimate.estimatedCostUsd > COST_NEGOTIATION_THRESHOLD_USD
          ) {
            const okToSend = await new Promise<boolean>((resolve) => {
              useCostGuardStore.getState().setPendingConfirm(resolve)
            })
            useCostGuardStore.getState().setPendingConfirm(null)
            if (!okToSend) {
              // 用户取消:解锁在途锁,静默返回(消息未入流,零残留)
              // 账本同步结算:这一轮根本没发出,不能留成"未确认"(否则下一次同文会被误拦)
              if (pendingCommandId) settlePendingSend(pendingCommandId)
              sendInFlightRef.current = false
              return true
            }
          }
        }
      } catch {
        // 预检失败静默:不阻塞聊天(v1/阶段2 同一原则)
      }
    }

    // V3 #68(2026-09-27 立):本轮真正使用的模型,必须在**最后一个 await 之后**复核。
    // 入口取的 `model`(:321)到这里之间隔着建会话 / 成本预检(「成本协商」还会等用户点确认),
    // 期间用户改了模型档位 —— 若沿用旧值,就是票面禁止的"用旧模型发新一轮"。
    // 这里取最新档位而不是终止本轮:用户已经按了发送,让他重发一次等于没做这张票;
    // 且这一轮尚未触达 provider,终止只会留下一条空气泡。
    const roundModel = resolveRoundModel(model, chatStore.getState().currentModel)

    // 重新生成模式跳过用户消息重复添加(历史已截断到该用户消息之前,store 已包含它)
    // 记下 id:未准入时按 id 撤回,不能用「从这里截到末尾」(版本族插在中间,截尾会删掉后面的轮次)。
    let userMessageId: string | null = null
    if (!isRegenerate) {
      userMessageId = store.addMessage({ role: 'user', content: text, model: roundModel })
    }

    // 2026-11-27(A4 顺序倒置根治):用户消息此前只在 finally 落库,而助手消息由
    // ai-service 回调在流结束时先写,两个请求竞争时助手行先拿到 createdAt。
    // 这里把用户消息提前到准入回执/首个增量/流尾任一到达时立刻落库;finally 只做兜底。
    // 同一轮只发一次(共享 promise);网关侧 createMessage 对同一 messageId 幂等。
    let userPersistPromise: Promise<unknown> | null = null
    const persistUserOnce = (): Promise<unknown> => {
      if (isRegenerate || !userMessageId) return Promise.resolve()
      if (!userPersistPromise) {
        userPersistPromise = persistMessageSafe(
          conversationId,
          text,
          'user',
          attachmentMetadata,
          undefined,
          { messageId: userMessageId },
          chatStore,
        )
      }
      return userPersistPromise
    }
    // 记录该消息生成时的工作区权限模式(2026-07-25 深化,深度遵循统一工程规范)
    // 模式用于消息气泡的徽章展示,让用户事后能识别"这条回答是基于哪种权限模式生成的"
    // 2026-08-31:未绑定工作区时读暂存模式
    const permState = useAiPanelStore.getState()
    const currentMode: WorkspacePermissionMode | undefined =
      permState.activeWorkspace?.mode ?? permState.pendingPermissionMode ?? undefined
    // 79 号票:双轴与单轴取**同一时刻快照**(两次读 store 会把两代表示读岔)
    const currentAxes = resolveRequestAxes(permState.permissionAxes, currentMode)
    // 票59(3/3):sibling 占位行**按族尾插入且自带坐标**(与票64 编辑链的
    // mergeVersionMessage 同构),而不是 addMessage 追加到列表末尾 ——
    // 新回复要出现在被再生那条回复的位置(读投影随即把旧回复压成"上一版"),
    // 且带坐标的行才参与族投影;addMessage 的 W16 parentMessageId(=前一条)
    // 没有 siblingIndex 伴随,判族只认 siblingIndex 非 null(见 message-version-family.ts)。
    let assistantId: string
    if (version) {
      assistantId = createClientId()
      store.mergeVersionMessage(
        {
          id: assistantId,
          role: 'assistant',
          content: '',
          createdAt: Date.now(),
          model: roundModel,
          permissionMode: currentMode,
        },
        version.rootId,
        version.siblingIndex,
      )
    } else {
      assistantId = store.addMessage({
        role: 'assistant',
        content: '',
        model: roundModel,
        permissionMode: currentMode,
      })
    }

    // 2026-09-13 批次 2 #16:记录流开始时间戳,用于消息级运行时长展示
    const streamStartedAt = Date.now()

    store.setStreaming(true)
    // 长任务防休眠:本轮以 assistantId 为 owner 持锁,与下方 finally 的 release 成对。
    acquireWakeLock(assistantId)
    // D131:新一轮发送开始 ⇒ 连接位归零。断开态不由 isStreaming 的收尾清(那会把它
    // 在同一帧内抹掉),只有"用户又发起了一次流"才是它该消失的时刻。
    clearStreamConnection()
    store.setError(null)
    store.resetSubAgentActivities()
    // #21 中断后追加指令继续(2026-09-13 立):新流开始 → 清除中断提示态
    store.setInterruptedMessage(null)
    // P1-6 断点续传(2026-09-13 立):流开始 → 标记该助手消息「未完成」。
    // 若中途刷新页面,finally 不会执行,此标记保持 false 落盘,
    // 页面重新挂载时据此判定可续接;正常/异常收尾在 finally 里置回 true。
    store.setMessageStreamCompleted(assistantId, false)
    // P4-2: 清除上一轮 fallback 通知,避免旧横幅残留到新对话轮次
    setFallbackNotice(null)
    // Steer(中途引导,2026-09-19 立):记录当前流式 assistant 消息 ID。
    // 闪电按钮触发 steer 端点时凭 conversationId+messageId 反查 upstreamSessionId,
    // 流收尾(finally 代际守卫)时同步置回 null。
    store.setStreamingAssistantId(assistantId)

    const controller = new AbortController()
    abortRef.current = controller
    // 2026-08-21 修复(C2/C3):记录流代际与绑定会话。
    // - 代际:旧流被 abort 后其 finally 跳过全局清理,防止污染新流状态
    // - 绑定会话:切换会话的 effect 据此 abort 旧流;onCompaction 据此丢弃过期压缩结果
    const streamGeneration = ++streamGenerationRef.current
    streamConversationRef.current = conversationId

    // #13 首 token 超时区分 reasoning(2026-07-25 立):
    // 双阶超时适配 reasoning 模型(o1/R1)长思考场景:
    // - timeout30s:30s 内 reasoning + content 都未收到 → abort(完全冷启动)
    //   2026-07-27 修复:15s → 30s。StepFun step-router-v1 等推理模型首次请求冷启动
    //   可能 >15s(含 CORS preflight + TCP + LLM 首 token 延迟),15s 误 abort 导致 net::ERR_ABORTED。
    // - timeout60s:60s 内 content 未收到但 reasoning 已收到 → abort(reasoning 模型可能长时间只产 reasoning)
    // - 任一 content token 到达 → clearTimeout 两个 timer(进入正常流式)
    // - 用户主动 stop 触发的 abort 不报错(由 abortedByTimeout* 标志区分)
    let firstContentTokenReceived = false
    let firstReasoningTokenReceived = false
    // G-816008 接线(2026-10-29):本轮是否拿到了"结束"这件事本身(流正常走完 / 服务端明确拒绝)。
    // **done 帧就是回执**:内容为空也说明服务端完成了这一轮(空响应是模型没吐字,不是没收到)。
    // 真正没有回执的只有三种:页面死在半路(finally 从没跑)、超时 abort、用户主动停止 ——
    // 那三种下服务端可能已经执行了一半,必须留在账本里拦下一次重复提交。
    let turnHadReceipt = false
    // 本轮是否已有"产出证据"(正文 或 非文本可见产物)。计算在代际守卫内,收尾结算在守卫外,
    // 故声明与 turnHadReceipt 同层。
    let turnHasEvidence = false
    // 服务端已经用错误帧 / HTTP 状态明确回过话。这种失败要留错误卡,不算「没送到」。
    let serverClosedWithError = false
    // 网络失败已经用同一错误出口 toast 过,收尾不要再叠一条「未确认」。
    let failureAnnounced = false
    // true 才让输入框清空。未准入且没有服务端错误卡 ⇒ false,草稿留着。
    let releaseInput = false
    let abortedByTimeout15s = false
    let abortedByTimeout60s = false
    const timeout15sId = setTimeout(() => {
      if (!firstContentTokenReceived && !firstReasoningTokenReceived) {
        abortedByTimeout15s = true
        controller.abort()
      }
    }, 30000)
    const timeout60sId = setTimeout(() => {
      if (!firstContentTokenReceived && firstReasoningTokenReceived) {
        abortedByTimeout60s = true
        controller.abort()
      }
    }, 60000)

    // #16 流式平滑渲染(2026-09-15 立):content 走平滑 batcher(rAF 逐帧推进,落后越多追越快)。
    // 2026-10-28 流式观感档续:reasoning 同泵换 smooth —— 原判据"reasoning 保持帧级合并"
    // 留下一处观感断档:正文逐字平滑、思考整坨每帧蹦出,同一条回复两种节拍。契约(batch/flush/
    // cancel)与 createDeltaBatcher 逐参数一致(smooth 头注锁死),drop-in 无调用面改动。
    // #16 流式平滑渲染(2026-09-15 立):content 走平滑 batcher(rAF 逐帧推进,落后越多追越快)。
    // onProgress 节流估算实时 token 用量(#21)。
    let finalUsageReceived = false
    let lastLiveUsageAt = 0
    // #21 续(2026-12-04):首字前不让浏览器本地「只算正文」的 16/18 token 先闪现。
    // 服务端 usage_estimate 正常在首字前到;若 2s 还没到(旧服务端/链路异常),再用本地
    // 正文口径兜底。服务端帧到了就替换,并带 calibrated 标记。
    const livePromptStartedAt = Date.now()
    const localPromptFallback = estimateTokenCount(
      [...history.map((m) => m.content), llmText].join('\n'),
    )
    let livePromptTokens = 0
    let livePromptCalibrated = false
    const contentBatcher = createSmoothDeltaBatcher(
      (d) => chatStore.getState().appendToMessage(assistantId, d),
      {
        // #21 流内实时 token 估算:节流 500ms 调 estimateLiveUsage 并写入 meta.usage(estimated)。
        // 取 store 中真实已生成文本做 CJK 计数(比 charCount 更准确);权威 usage 到达后由 finalUsageReceived 停更。
        onProgress: (_charCount: number) => {
          if (finalUsageReceived) return
          const now = Date.now()
          if (now - lastLiveUsageAt < 500) return
          lastLiveUsageAt = now
          const msg = chatStore.getState().messages.find((m) => m.id === assistantId)
          const text = msg?.content ?? ''
          if (livePromptTokens <= 0) {
            // 首字前服务端估算未到:2s 内宁可先不挂徽章,也不显示十几 token 再跳。
            if (now - livePromptStartedAt < 2000) return
            if (text.length === 0) return
            livePromptTokens = localPromptFallback
          }
          if (text.length === 0 && livePromptTokens <= 0) return
          chatStore.getState().updateMessageMeta(assistantId, {
            usage: estimateLiveUsage(
              text,
              livePromptTokens,
              livePromptCalibrated,
              msg?.reasoning ?? '',
            ),
          })
        },
      },
    )
    const reasoningBatcher = createSmoothDeltaBatcher((d) =>
      chatStore.getState().appendReasoningToMessage(assistantId, d),
    )
    const agentBatcher = createAgentDeltaBatcher(chatStore)

    // 从 auth store 获取 userId(用于回调链路关联)
    const userId = useAuthStore.getState().user?.id ?? ''
    // 从 ai-panel store 获取当前绑定的本地工作区路径(用于注入 CLAUDE.md/AGENTS.md 项目记忆)
    const workspacePath = useAiPanelStore.getState().activeWorkspace?.path
    // web 非 Tauri 环境:用 FileSystemDirectoryHandle 预加载工作区文件内容(阶段 1)
    // Tauri 桌面端返回 undefined,走原有 workspacePath 逻辑
    const workspaceContext = await loadBrowserWorkspaceContext()
    // 2026-11-16:浏览器句柄型工作区若句柄已失效(刷新后未重新授权),
    // workspaceContext 会为空 ⇒ 服务端不会走 tool-delegate,fs 工具必败。
    // 在发送前明确告知,而不是让用户看到一串工具失败。
    if (
      !isTauri() &&
      workspacePath &&
      isBrowserHandleWorkspaceKey(workspacePath) &&
      !getBrowserWorkspaceHandle(workspacePath)
    ) {
      toast.warning(t('workspaceAuthExpired'), {
        description: t('workspaceAuthExpiredDesc', {
          name: useAiPanelStore.getState().activeWorkspace?.name ?? workspacePath,
        }),
        duration: 6000,
      })
    }

    // 2026-08-06 立:不再做 'auto' → stepfun/step-router-v1 防御性降级。
    // 原降级会把 Auto 模式绑死 stepfun 一家,违反用户反馈"应该自动切换所有可使用的模型"。
    // 现在把 'auto' 原样透传到 ai-service,由后端 llm_gateway._resolve_auto_model
    // 从 model_availability 全量可用模型池中跨厂商选最优(stepfun/agnes/cloudflare/nvidia_nim/gemini 等)。
    // V3 #68:发起前**再**复核一次档位 —— `loadBrowserWorkspaceContext()`(:550)也是 await,
    // 从 :442 到这里仍可能被一次模型切换插进来。判据"绝不能把旧模型送到 provider"要求在
    // 离 provider 最近的那一处定档;消息徽章取 :442 的值(那之后到这里的窗口是毫秒级读盘,
    // 不是用户交互),这一格已知不闭合,登记在交付报告。
    const effectiveModel = resolveRoundModel(roundModel, chatStore.getState().currentModel)
    // 2026-12-02:通道跟随当前选中的模型;历史消息重发/指定模型时若与当前选中不一致,
    // 按 platform 发(服务端仍会按模型目录复核),绝不把旧号池通道串到别的模型上。
    const requestChannel =
      chatStore.getState().currentModel === effectiveModel &&
      Boolean(effectiveModel) &&
      effectiveModel !== 'auto'
        ? chatStore.getState().currentModelChannel
        : 'platform'

    // 号池归属档只跟随「当前模型行」:历史重发/指定模型按平台发时不带 scope,
    // 免得把用户此刻的「我的号池/运营池」偏好串到另一条通道的请求上。
    const requestPoolScope =
      requestChannel === 'pool' ? chatStore.getState().currentPoolScope : undefined

    // 2026-08-07 修复:web 端无活跃工作区 / 无 workspace handle 时,fs 类工具静默失败,
    // 给用户一个一次性 toast 提示(整个 sendMessage 周期内只弹一次,避免刷屏)。
    let noWorkspaceNoticeShown = false
    const notifyNoWorkspace = (reason: string): void => {
      if (noWorkspaceNoticeShown) return
      noWorkspaceNoticeShown = true
      toast.warning(t('noWorkspaceFilesBlocked'), {
        description: t('noWorkspaceFilesBlockedDesc', { reason }),
        duration: 6000,
      })
    }
    // Qoder 第 9 项(2026-10-30 接线,与 send-answer.ts 同谱):本轮的准入跟踪器。
    // inputId 在这里生成(发送前),随请求上行;服务端若回执则按同一 inputId 配对
    // (见 streamChat 选项的 onSendAdmissionReceipt 与 onResponse/onDelta 的 noteEvidence、finally 的 settle)。
    const admission = createSendAdmissionTracker({
      inputId: createInputId(),
      messageId: assistantId,
    })
    writeAdmissionMeta(chatStore, assistantId, admission)
    /**
     * 主发送链与续答链共用 `presentStreamError`(lib/stream-error-view)。
     * 命名码走目录标题;未收录码只用 formatSSEError 的兜底句。不再另写一套中文。
     */
    const announceStreamError = (input: {
      errorCode?: string
      fallbackTitle: string
      fallbackMessage: string
      rawNote?: string
      severity?: string
    }): StreamErrorPresentation => {
      const presented = presentStreamError({
        errorCode: input.errorCode,
        fallbackTitle: input.fallbackTitle,
        fallbackMessage: input.fallbackMessage,
        rawNote: input.rawNote,
        labels: streamErrorLabels,
      })
      emitPlannedStreamErrorToast(
        planStreamErrorToast(presented, input.severity),
        t('retry'),
        toast,
        {
          retry: () => {
            if (lastSentContentRef.current) sendMessage(lastSentContentRef.current)
          },
          relogin: () => useLoginDialogStore.getState().open('login'),
        },
      )
      return presented
    }
    try {
      // P1-7(2026-09-13 立):读取会话级高级参数(全局默认 + 会话覆盖),
      // 发送时一次性快照,避免流式过程中用户改参数导致同一轮请求参数不一致。
      const samplingParams = getSamplingParams(conversationId)
      // 2026-08-16 立:强制传 contextLimit,后端根据该值判断是否触发 88% 自动压缩。
      // 2026-12-23:用户在模型选择器里选的上下文档位优先,未选时回到底层模型容量。
      const resolvedContextLimit = resolveEffectiveContextLimit(
        samplingParams.contextLimit,
        getModelContextCapacity(effectiveModel),
      )
      // 2026-09-21 修复:"正在压缩上下文"预告必须与后端触发口径一致。原实现每次发送无条件
      // 点亮 compacting(与是否压缩无关),且仅靠 onResponse 清除 —— 请求在响应头之前
      // 失败/被 abort 时永久常驻。现在:① 占用率未达 88% 阈值不显示;② finally 兜底回收。
      if (isContextAtCompactionThreshold(store.messages, resolvedContextLimit)) {
        chatStore.getState().setCompactionStatus({ phase: 'compacting' })
      }
      logger.debug(
        '[Compaction] sendMessage contextLimit=',
        resolvedContextLimit,
        'model=',
        effectiveModel,
      )

      // 2026-11-15(外观设置):AI 回复风格偏好编译为风格指令,与用户自定义 systemPrompt 合并。
      // 全默认时指令为空串 ⇒ 不写该 key,请求体与接线前逐字节一致。
      // 同一快照时刻读取,避免流式途中改风格导致"界面显示"与"本轮实际下发"分叉。
      // 第二参数 = 界面语言兜底(2026-12-05):用户把界面切成英文却没设过回答语言时,
      // 模型应当也说英文 —— 界面是他选的、回答不能是他看不懂的。
      const appearanceStyleDirective = buildAiStyleDirective(
        getAppearanceConfig(),
        useLanguageStore.getState().locale as 'zh-CN' | 'zh-TW' | 'en' | 'ja' | 'ko',
      )
      // 文档修订意图(2026-11-28):仅带工具不够,模型还需要知道"用哪条命令、参数叫什么"。
      // 指令只在本轮命中"文档名词 + 修订动词"时追加,普通问答的 systemPrompt 逐字不变。
      const docReviseDirective =
        docReviseToolsFor(content).length > 0
          ? '本轮用户在要求修订已附带的文档。若确实如此,不要只回复文字,必须调用 ' +
            'web_ui_invoke(name="document.revise", args={"name": 附件文件名, "instruction": 用户的具体修订要求}),' +
            '端侧会打开该附件的 AI 修订面板并自动出稿。文件名取消息里的 📎 名称;只有一个附件时可省略 name。'
          : ''
      const mergedSystemPrompt = [
        samplingParams.systemPrompt,
        appearanceStyleDirective,
        docReviseDirective,
      ]
        .map((s) => s?.trim())
        .filter((s): s is string => !!s)
        .join('\n\n')

      // W28 Hooks 事件:message.send(用户消息即将发送给 LLM)
      emitAgentHook('message.send', { summary: llmText.slice(0, 80) })

      // P3 #30:意见已进入本次请求的 messages payload,发起前清空队列(消费即清,避免重复注入)。
      // 置于此处而非 llmText 构造处:中间有斜杠命令等提前 return 分支,过早清空会误丢意见。
      // 请求失败时 streamChat 内部重试复用同一 messages,意见不会丢失。
      if (!isRegenerate && pendingDiffComments.length > 0) {
        chatStore.getState().clearDiffComments()
      }

      // V3 #69:每轮发起前回收上一轮的额度快照 —— 进度条反映的是"本轮"的窗口占用,
      // 不接这一格会让切会话/重新生成后继续挂着上一轮的百分比(同上方"消费即清"姿势)。
      clearBudgetEvent()

      // D130(2026-09-30 立):与上面同一姿势 —— 每轮发起前回收**上一轮**的档位回落通知。
      // 不清的表现:上一轮被钉档,这一轮用户换了模型/没选档,轴上还挂着"推理强度已调整为 …",
      // 读起来像本轮发生了什么(本仓最高频失效型之一是"上一轮的瞬时态挂到下一轮的卡上",
      //  terminalInteractions / steer 提示条都按同一条清过)。
      chatStore.getState().setReasoningEffortNotice(null)

      // 2026-11-08 立:额外的 `onQuestionResolved` 是 web 侧对 `question-resolved` 结算帧的
      // 前向兼容入口 —— 当前 api-client 的 StreamChatOptions 尚无该回调(帧由 window 事件桥落地),
      // 这里先按同一签名声明,api-client 补解析后无需再改本文件。
      // 用户在付费授权弹窗同意后签发的一次性短票：只随本轮重试发送。
      const paidConsent = takePaidConsentToken(effectiveModel)
      const streamOpts: StreamChatOptions & {
        onQuestionResolved?: (frame: unknown) => void
      } = {
        model: effectiveModel,
        // 通道显式声明:平台行也发 platform,服务端才不用按 id 反查号池,
        // 避免平台/号池同 id 时被旧客户端语义误判。auto 恒走平台自动路由。
        channel: effectiveModel === 'auto' ? 'platform' : requestChannel,
        // 用户在付费授权弹窗同意后签发的一次性短票：只随本轮重试发送。
        ...(paidConsent ? { paidChannelConsent: paidConsent } : {}),
        ...(requestPoolScope ? { poolScope: requestPoolScope } : {}),
        // W25:#Rule 展开后的文本发给 LLM(重新生成模式:用户消息已在 store/历史中,直接作为完整上下文发送,不重复追加)
        messages: isRegenerate ? history : [...history, { role: 'user', content: llmText }],
        signal: controller.signal,
        // G-816008:onDone 是"这一轮走完了"的权威信号(done 帧 / 重试耗尽后的正常收束)。
        // 空内容也照样是回执 —— 说明服务端完成了这一轮,只是模型没吐字。
        onDone: () => {
          // 用户已经按下停止:api-client 在 abort 上仍会补一帧 onDone,那不是服务端跑完。
          // 记成 done 会把静默撤回抬成已收下,待发送账本也留着,同一段文字发不出去。
          const userStopped =
            controller.signal.aborted && !abortedByTimeout15s && !abortedByTimeout60s
          if (userStopped) return
          turnHadReceipt = true
          // 流尾才证明服务端把这一轮跑完了。错误帧之后的 done 不得把失败洗成已收下。
          if (!serverClosedWithError && admission.noteEvidence('done').changed) {
            writeAdmissionMeta(chatStore, assistantId, admission)
            // 空正文也照样落用户消息:助手回调随后落库,用户消息必须已经在它前面。
            void persistUserOnce()
          }
        },
        // P1-7(2026-09-13 立):会话级采样参数(高级参数面板),undefined = 用模型默认,
        // api-client 仅在字段存在时写入 body(见 client.ts streamChat body 构造)。
        temperature: samplingParams.temperature,
        topP: samplingParams.topP,
        topK: samplingParams.topK,
        maxTokens: samplingParams.maxTokens,
        // D130(2026-09-30 立):推理强度档位(输入区第三轴),与上面四项**同一份快照**。
        // 同快照不是形式主义:另走一条实时读取,流式途中用户改档就会让"这一轮实际发出去的档"
        // 与"界面显示的档"分叉,而两边都读不出错。undefined = 不发该字段(api-client 侧同形判空),
        // 后端按默认档处理 ⇒ 没碰过这条轴的用户零行为变化。
        reasoningEffort: samplingParams.reasoningEffort,
        // D09(2026-10-24 立):专家包自动路由档位(设置页三档)。发送时快照,与上面几轴同姿势;
        // null/undefined = 用户未表态 ⇒ 不发该字段,后端按 env / 默认 hint 档处理。
        expertAutoRoute: chatStore.getState().expertAutoRoute ?? undefined,
        // D01(2026-10-25 立):管理员/开发者调试用内部专家角色。发送时快照,并统一经
        // resolveDebugPersonaId 闸门 —— 普通用户即使本地残留 selectedAgentId 也不会带上行;
        // null = 未选 ⇒ 不发该字段。传输槽复用 body.agentId(网关只为这一个标识字段开了通道),
        // 见 api-client streamChat 的 boundAgentId 注释;ai-service 据此并入 system 说明与工具白名单。
        personaId: resolveDebugPersonaId(chatStore.getState().selectedAgentId),
        // P1 #26(2026-09-16 立):知识库默认注入开关。
        // undefined = 后端默认开(top-3 检索注入);false = 显式关闭(api-client 仅在 false 时写入 body)。
        knowledgeContext: samplingParams.knowledgeContext,
        metadata: {
          conversationId,
          userId,
          messageId: assistantId,
          // 2026-11-27(A4 顺序倒置根治):本轮用户消息 UUID + 原文随流上行。网关在
          // 开流前先落用户消息,助手回调随后落库时 turn 序号天然在后;前端首个增量的
          // 补写走 createMessage 幂等,不会重复插。regenerate 没有新用户消息,故 omit。
          ...(userMessageId ? { userMessageId, userMessageContent: text } : {}),
          // 票59(3/3):sibling 坐标随流透传(网关 schema 声明 → ai-service 原样回显
          // → 回调端点提出进 job 顶层 → worker 交 createMessage 落两列)。
          // 非 version 流不写这两键:请求体逐字节与存量一致。
          ...(version
            ? { parentMessageId: version.rootId, siblingIndex: version.siblingIndex }
            : {}),
        },
        // Qoder 第 9 项(2026-10-30):本轮稳定输入标识随请求上行,服务端准入回执按
        // 同一 inputId 配对(不配对的回执由 tracker 内部丢弃,绝不把别人的确认成本条的)。
        inputId: admission.inputId,
        // Qoder 第 9 项:准入回执回调(api-client 分派后喂入;两格为并行会话固定接口,见桥类型注)。
        onSendAdmissionReceipt: (receipt) => {
          if (admission.accept(receipt).changed) {
            writeAdmissionMeta(chatStore, assistantId, admission)
            // 服务端明确 accepted/queued ⇒ 本轮已被收下,用户消息先落库再等助手回调。
            if (admissionCountsAsAccepted(admission.phase)) void persistUserOnce()
          }
        },
        // 2026-11-16 用户定档:不再由用户选模式,固定 build 语义 = 全工具开放,
        // 由 AI 按任务自主决定是否写文件 / 执行命令。
        extraBody: {
          mode: 'build',
          // P1-7:自定义 system prompt(会话级),ai-service 注入系统消息最顶部;
          // 未设置时不传该 key,保持上游默认行为。
          // 2026-11-15:外观设置里的回复风格会追加在自定义 prompt 之后(见上方合并逻辑)。
          ...(mergedSystemPrompt ? { systemPrompt: mergedSystemPrompt } : {}),
          // 2026-11-27:文档类附件只上送 fileId/name,正文提取在 API 侧完成(客户端解不了
          // PDF/旧版 Office 的稳定文本层)。无附件时该 key 不出现,请求体与接线前一致。
          ...(opts?.attachments && opts.attachments.length > 0
            ? { attachments: opts.attachments }
            : {}),
        },
        // V3 #58(2026-09-26 立):权限模式档位透传 —— ai-service 工具审批门据此
        // 决定高危工具是否弹审批(bypass-permissions 不拦截;accept-edits 放行
        // 文件编辑类;缺省按 default 处理)。currentMode 即消息徽章同源的档位快照。
        permissionMode: currentMode,
        // 79 号票(2026-10-23 立):权限双轴随请求透传。undefined = api-client 不写 body
        // ⇒ 后端按单轴映射自己派生(与这里显式派生逐字节等价,故本格不改变既有行为)。
        ...currentAxes,
        workspacePath,
        workspaceContext,
        // 跨端统一 88% 阈值自动压缩:从模型 ID 推断 contextLimit,API 端调用共享包压缩
        contextLimit: resolvedContextLimit,
        // 2026-08-16 修复:显式声明流式,与 sendAnswer 保持一致,
        // 避免某些后端/中间件对 request.stream 做严格字段检测时关闭 SSE。
        stream: true,
        onCompaction: async (info) => {
          // 2026-08-21 修复(C2):压缩结果只允许写回发起流的会话。
          // 原缺陷:流式期间用户切换会话后,setMessages 会用旧会话的压缩消息
          // 整体覆盖新会话的消息列表(消息串会话)。
          if (chatStore.getState().conversationId !== conversationId) return
          // G-404(2026-09-29):压缩帧是**结构化**重置信号 —— 紧随其后的那一枚 used=0
          // budget 采样是真话(上下文确实被压掉了),不得被"瞬时 0"判据 held 成旧值。
          // 阶段名取自事件本身(onCompaction),不是文案 —— 身份不得从文案重建(§30/守门 135 同族)。
          noteBudgetTrustedZeroPhase('auto-compaction')
          // 显示底部压缩状态栏(2026-08-16 立)
          chatStore.getState().setCompactionStatus({
            phase: 'done',
            tokensBefore: info.tokensBefore,
            tokensAfter: info.tokensAfter,
            removedCount: info.removedCount,
            trigger: info.trigger,
          })
          // 2026-09-18 v2:压缩元信息同步挂到当前 assistant 消息
          // (MessageItem 渲染 CompressionDivider"上方历史已压缩"分隔线;压缩重写消息列表时
          //  active assistant 消息(lastLocal)被保留,setMessageCompaction 按 id 定位不受影响)
          if (assistantId) {
            chatStore.getState().setMessageCompaction(assistantId, {
              originalTokens: info.tokensBefore,
              compressedTokens: info.tokensAfter,
              removedCount: info.removedCount,
              trigger: info.trigger,
            })
          }
          // 批次 3(2026-11-06):帧带 boundary 才落回看态(旧帧缺席 ⇒ 保持现状，不伪造"无压缩")
          noteCompactionBoundary(conversationId, info.boundary)

          // 优先使用 SSE 携带的 compressedMessages 直接更新前端,避免再调 getMessages 拿旧数据
          const compressedMessages = info.compressedMessages as
            Array<{ role: ChatRole; content: string }> | undefined
          if (compressedMessages && compressedMessages.length > 0) {
            const localMessages = chatStore.getState().messages
            const lastLocal = localMessages[localMessages.length - 1]
            const hasLocalAssistant =
              lastLocal && lastLocal.role === 'assistant' && lastLocal.id === assistantId
            const converted: ChatMessage[] = compressedMessages.map((m) => ({
              id: createClientId(),
              role: m.role,
              content: m.content,
              createdAt: Date.now(),
              model: '',
            }))
            const finalMessages = hasLocalAssistant ? [...converted, lastLocal] : converted
            chatStore.getState().setMessages(finalMessages)
            return
          }

          // 兜底:旧版本后端未携带 compressedMessages 时,仍从后端重新加载
          const currentConversationId = chatStore.getState().conversationId
          if (!currentConversationId) return

          try {
            const result = await getMessages(currentConversationId, {
              direction: 'initial',
              pageSize: 100,
            })
            if (!result.success || !result.data) return
            const remoteMessages = result.data.messages

            // 保留前端本地当前 assistant 消息(流式输出中,后端可能尚未持久化)
            const localMessages = chatStore.getState().messages
            const lastLocal = localMessages[localMessages.length - 1]
            const hasLocalAssistant =
              lastLocal && lastLocal.role === 'assistant' && lastLocal.id === assistantId
            const remoteIds = new Set(remoteMessages.map((m) => m.id))
            const keepLocalAssistant = hasLocalAssistant && !remoteIds.has(assistantId)

            const converted: ChatMessage[] = remoteMessages.map((m) => ({
              id: m.id,
              role: m.role,
              content: m.content,
              createdAt: new Date(m.createdAt).getTime(),
              model: '',
              reasoning: m.reasoning,
            }))

            const finalMessages = keepLocalAssistant ? [...converted, lastLocal] : converted

            chatStore.getState().setMessages(finalMessages)
          } catch (e) {
            console.error('压缩后同步消息失败:', e)
          }
        },
        onQuestion: (q) => {
          // AI 主动提问:挂起对话,内联卡非模态展示,等用户提交后走 question-response 阻塞式答复
          // (2026-11-08 立:header/description/expiresAt 为可选扩展字段,旧帧没有则不外传)
          // 阻塞式提问帧带 sessionId:登记成上行寻址凭据,答复才能投回同一条流
          if (q.sessionId) chatStore.getState().noteStreamSessionId(q.sessionId)
          const extended = q as typeof q & {
            header?: string
            expiresAt?: string | number
            recommendedOptionId?: string
            recommendedReason?: string
            options: Array<{ id: string; label: string; description?: string }>
            questions?: Array<{
              id: string
              prompt: string
              header?: string
              options: Array<{ id: string; label: string; description?: string }>
              allowMultiple: boolean
              recommendedOptionId?: string
              recommendedReason?: string
            }>
          }
          const questionPayload = {
            questionId: q.questionId,
            prompt: q.prompt,
            options: extended.options,
            allowCustom: q.allowCustom,
            allowMultiple: q.allowMultiple,
            ...(extended.header ? { header: extended.header } : {}),
            ...(extended.expiresAt !== undefined ? { expiresAt: extended.expiresAt } : {}),
            ...(extended.recommendedOptionId
              ? { recommendedOptionId: extended.recommendedOptionId }
              : {}),
            ...(extended.recommendedReason
              ? { recommendedReason: extended.recommendedReason }
              : {}),
            ...(extended.questions?.length ? { questions: extended.questions } : {}),
          }
          chatStore.getState().setPendingQuestion({
            ...questionPayload,
            assistantMessageId: assistantId,
          })
          // P2 多端同步:持久化挂起状态到 conversation.metadata + WS 广播 ai_question 给其他端
          // fire-and-forget,失败仅日志(当前端卡片仍正常,只是其他端不会同步)
          const convId = chatStore.getState().conversationId
          if (convId) {
            // 2026-12-13:metadata/WS 契约已同步扩展 header/expiresAt/推荐项,
            // 刷新或换端恢复时不再丢掉小标题、倒计时和「推荐」徽章。
            void persistQuestionSafe(convId, {
              questionId: q.questionId,
              prompt: q.prompt,
              options: q.options,
              allowCustom: q.allowCustom,
              allowMultiple: q.allowMultiple,
              ...(extended.header ? { header: extended.header } : {}),
              ...(extended.expiresAt !== undefined ? { expiresAt: extended.expiresAt } : {}),
              ...(extended.recommendedOptionId
                ? { recommendedOptionId: extended.recommendedOptionId }
                : {}),
              ...(extended.recommendedReason
                ? { recommendedReason: extended.recommendedReason }
                : {}),
              ...(extended.questions?.length ? { questions: extended.questions } : {}),
            })
          }
        },
        // 2026-11-08 立:`question-resolved` 结算帧 → 按 questionId 匹配清挂起态(不匹配忽略)
        onQuestionResolved: (frame) => {
          const resolved = parseQuestionResolvedPayload(frame)
          if (resolved) applyQuestionResolvedEvent(chatStore, resolved)
        },
        // P4-2: 后端 fallback 触发时设置通知状态,UI 展示"已切换到备用模型"横幅
        onFallback: (event) => setFallbackNotice(event),
        // P1 重连提示(2026-08-02 立):streamChat 自动重连时 toast 通知用户,避免无感知等待
        onReconnect: (attempt: number, delay: number) => {
          // D131:除 toast 外,把"重连中"落到输入区上方的常驻状态位(toast 会自己消失)
          markStreamReconnecting(attempt)
          const reconnectingMsg =
            t('reconnecting') === 'reconnecting' ? 'Reconnecting...' : t('reconnecting')
          const attemptMsg =
            t('reconnectAttempt', { n: String(attempt), ms: String(delay) }) === 'reconnectAttempt'
              ? `Attempt ${attempt}, retrying in ${delay}ms`
              : t('reconnectAttempt', { n: String(attempt), ms: String(delay) })
          toast.info(reconnectingMsg, { description: attemptMsg })
        },
        // 2026-07-27 修复:response 已到达即清除"完全冷启动"超时(timeout15s),
        // 避免"response 到达但首 token 未到达"时误 abort 导致 net::ERR_ABORTED。
        // 保留 timeout60s(防止 reasoning 模型长时间只产 reasoning 不产 content)。
        // 2026-08-16 立:收到响应后立即清除压缩中状态(无论是否触发压缩)
        onResponse: () => {
          clearTimeout(timeout15sId)
          clearCompactionPreview(chatStore)
          // 响应头只清冷启动超时。不记准入:连接建立 ≠ 服务端收下这一轮。
        },
        // #21(2026-12-03 立):服务端开流先给一版「消息 + 系统提示词 + 工具定义」的输入估算。
        // 用它替换浏览器本地只看正文的窄口径,首字前就能显示接近最终量级的 token。
        // 注意:这里只更新估算徽章,不置 finalUsageReceived,不参与结算。
        onUsageEstimate: (estimate) => {
          if (finalUsageReceived || !(estimate.promptTokens > 0)) return
          livePromptTokens = estimate.promptTokens
          livePromptCalibrated = estimate.calibrated === true
          const msg = chatStore.getState().messages.find((m) => m.id === assistantId)
          const text = msg?.content ?? ''
          chatStore.getState().updateMessageMeta(assistantId, {
            usage: estimateLiveUsage(
              text,
              livePromptTokens,
              livePromptCalibrated,
              msg?.reasoning ?? '',
            ),
          })
        },
        onUsage: (usage) => {
          // 流尾帧(done 帧族的载荷):能力声明挂在这一帧上时同上落库;读不到不写。
          // 放在最前:流式结束前必须让输入区拿到本轮 Runtime 的插话能力。
          noteRuntimeCapabilities(usage)
          // P1 token 用量写入消息 meta(2026-08-15 立):后端 SSE 流末尾发送 usage chunk,
          // 前端收到后更新 assistant 消息 meta.usage,UI 展示 token 计数。
          // #21 权威值到达:置 finalUsageReceived 停止实时估算覆盖,确保最终展示权威数字。
          finalUsageReceived = true
          chatStore.getState().updateMessageMeta(assistantId, { usage })
          // D1 消息级计量(2026-09-19 立):写入 store.usageByMessageId,驱动消息底部徽章行。
          // 载荷即 api-client UsageEvent(扁平契约):messageId/timing/costUsd 缺失(null)时
          // createUsageHandler 兜底(回退 assistantId / 0 / null)。
          createUsageHandler(assistantId, chatStore)(usage)
          // P3 #43:实际 tokens 到达,供「实际 vs 预估」对比条展示
          if (usage.totalTokens > 0) {
            useCostGuardStore.getState().setActualTokens(usage.totalTokens)
          }
        },
        onDelta: (delta) => {
          if (!firstContentTokenReceived) {
            firstContentTokenReceived = true
            clearTimeout(timeout15sId)
            clearTimeout(timeout60sId)
            // 第一段正文已经落地 ⇒ 服务端确实收下了这一轮;用户消息立刻落库,
            // 不能等到 finally 才写(助手回调可能已经在写).
            void persistUserOnce()
          }
          // Qoder 第 9 项:任意正文增量 = 上游已在产出(隐式证据,与 send-answer 同谱)。
          if (admission.noteEvidence('delta').changed)
            writeAdmissionMeta(chatStore, assistantId, admission)
          contentBatcher.batch(delta)
        },
        onAgentDelta: (_agentId, delta) => {
          if (!firstContentTokenReceived) {
            firstContentTokenReceived = true
            clearTimeout(timeout15sId)
            clearTimeout(timeout60sId)
          }
          agentBatcher.batch(_agentId, delta)
        },
        onReasoning: (delta) => {
          if (!firstReasoningTokenReceived) {
            firstReasoningTokenReceived = true
            // 2026-07-27 修复:收到 reasoning token 即清除 timeout15s(完全冷启动超时),
            // 避免冷启动延迟 + 首个 reasoning 到达间隔 >30s 时误 abort。
            // 保留 timeout60s(防止 reasoning 模型长时间只产 reasoning 不产 content)。
            clearTimeout(timeout15sId)
            // 推理增量 = 上游已在执行这一轮(与正文增量同一档证据)。
            if (admission.noteEvidence('delta').changed)
              writeAdmissionMeta(chatStore, assistantId, admission)
            // 推理先到、正文还没到:用户消息同样要抢在助手回调之前落库。
            void persistUserOnce()
          }
          reasoningBatcher.batch(delta)
        },
        onToolCall: (event) => {
          // 2026-07-27 修复工具调用场景下 15s 超时中断 SSE 流:
          // 工具调用过程中 SSE 只发 tool-call-start/tool-result 事件,不发 content/reasoning token,
          // 导致 firstContentTokenReceived 和 firstReasoningTokenReceived 都为 false,
          // 15s 后 timeout15s 触发 controller.abort() 中断 SSE 流,UI 显示"无响应"。
          // 修复:收到任意 tool-call 事件即视为正常响应,清除两个超时定时器。
          if (!firstContentTokenReceived) {
            firstContentTokenReceived = true
            clearTimeout(timeout15sId)
            clearTimeout(timeout60sId)
            if (admission.noteEvidence('delta').changed)
              writeAdmissionMeta(chatStore, assistantId, admission)
            // 工具先于正文到达:同样先把用户消息落库。
            void persistUserOnce()
          }
          createToolCallHandler(assistantId, chatStore)(event)
          // 付费媒体工具被授权门拦截时，同样弹模型选择确认框；同意后重试本轮，
          // 短票会随请求头带到 ai-service 的工具执行层。
          if (event.type === 'tool-result' && event.result && typeof event.result === 'object') {
            const result = event.result as Record<string, unknown>
            if (result.errorCode === 'PAID_CHANNEL_NOT_AUTHORIZED') {
              const providerCode =
                typeof result.providerCode === 'string'
                  ? result.providerCode
                  : typeof result.provider === 'string'
                    ? result.provider
                    : undefined
              const modelId =
                typeof result.modelId === 'string'
                  ? result.modelId
                  : typeof result.model === 'string'
                    ? result.model
                    : undefined
              const message =
                typeof result.message === 'string'
                  ? result.message
                  : typeof result.error === 'string'
                    ? result.error
                    : undefined
              openPaidConsentFromError(
                'PAID_CHANNEL_NOT_AUTHORIZED',
                { providerCode, modelId },
                message,
                assistantId,
              )
            }
          }
          // 画布 AI 实时可见:工具一开始就通知画布宿主进入 0.4 秒级同步并展示「AI 正在做什么」,
          // 工具结束立刻拉取最终结果;不再等整轮对话结束才刷新一次。
          if (event.toolName.includes('canvas_ops') && typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent(CANVAS_AI_ACTIVITY_EVENT, {
                detail: {
                  active: event.type === 'tool-call-start',
                  toolName: event.toolName,
                  args: event.args ?? null,
                },
              }),
            )
            if (event.type === 'tool-result') {
              window.dispatchEvent(new CustomEvent(CANVAS_AI_REFRESH_EVENT))
            }
          }
        },
        // 2026-11-05 立:工具入参逐分片渐进渲染。只订阅 onOpenAiToolCall,
        // 不开 openAiCompat(Vercel 协议解析路径一行不动);回调只吃 ai-service
        // 的 tool-call-args-delta 帧,旧服务端不发该帧 ⇒ 零行为变化。
        onOpenAiToolCall: createOpenAiToolCallHandler(assistantId, chatStore),
        // Subagent 自动派发(2026-07-28 立,对齐 AI 工作台):
        // 后端 dispatch_subagent 工具执行前后发 subagent_spawn/end SSE 事件,
        // 前端通过回调写入 chat store.subAgentActivities,UI 自动展示生命周期。
        // 2026-07-29 Phase 21:同步写入 timeline-store,让 Timeline tab 实时响应。
        onSubagentSpawn: (evt) => {
          chatStore.getState().addSubagentSpawn(evt)
          timelineStore.getState().addEvent(mapSpawnToTimelineEvent(evt))
        },
        onSubagentProgress: (evt) => {
          chatStore.getState().updateSubagentProgress(evt)
          const update = mapProgressToTimelineUpdate(evt)
          if (update) timelineStore.getState().updateEvent(update.id, update.updates)
        },
        onSubagentEnd: (evt) => {
          chatStore.getState().markSubagentEnd(evt)
          const update = mapEndToTimelineUpdate(evt)
          if (update) timelineStore.getState().updateEvent(update.id, update.updates)
        },
        // 2026-07-31 立,AI 对话可视化深度接入:SSE 流末尾 tool-summary 事件落地
        onToolSummary: createToolSummaryHandler(assistantId, chatStore),
        // D115(2026-10-24,与 send-answer 对称):review 结论帧逐条落 store,
        // MessageItem 按 message.id 订阅渲染 ReviewFindingsCard。
        onReviewFinding: createReviewFindingHandler(assistantId, chatStore),
        // 2026-08-01 Phase 4a:消息级 plan/terminal 事件落地(inline 到消息气泡)
        // subagent 事件无需新增回调:store 的 addSubagentSpawn/markSubagentEnd/updateSubagentProgress
        // 已内部判断 event.messageId 同步写入 message.subagentActivities。
        onPlanUpdate: (evt) => {
          if (!evt.messageId) return
          const steps: PlanStep[] = evt.plan.map((item, i) => ({
            // 2026-09-18 v2:优先用后端步骤 id(= toolCallId,支持步骤↔工具卡精确关联),旧事件回退本地生成
            id: item.id ?? `plan-${i}-${item.step.slice(0, 16)}`,
            step: item.step,
            // v2 五态契约:后端可直接发 failed;旧事件 error=true 归一化为 failed
            status: item.status === 'failed' || item.error === true ? 'failed' : item.status,
            explanation: evt.explanation,
            startedAt: item.startedAt,
            endedAt: item.endedAt,
            durationMs: item.durationMs,
            tokenUsage: item.tokenUsage,
            ...(Array.isArray(item.toolCallIds) ? { toolCallIds: item.toolCallIds } : {}),
            ...(item.error === true ? { error: true } : {}),
            messageId: evt.messageId,
          }))
          chatStore.getState().setMessagePlanSteps(evt.messageId, steps)
        },
        onTerminalStart: (evt) => {
          if (!evt.messageId) return
          const task: TerminalTask = {
            id: evt.terminalId,
            command: evt.command,
            status: 'running',
            startedAt: evt.startedAt ?? new Date().toISOString(),
            messageId: evt.messageId,
          }
          chatStore.getState().appendMessageTerminalTask(evt.messageId, task)
        },
        // D113:流中 diff 预览(覆盖式写入 running 态 toolCall)。
        // 2026-10-06 归一(G-816034 ③):此前此处另写一份内联实现,与 stream-handlers 里
        // 带着用例的那份工厂语义重复而**永不执行**那份 —— 表现是测试一路绿而屏幕走的是另一条腿。
        // 内联那份还漏了 toolCallId 为空的守卫:空 id 会把 partialDiff 写进一个查不到的 toolCall。
        onToolDelta: createToolDeltaHandler(assistantId, chatStore),
        // 2026-09-18 立(遵循统一工程规范):终端命令执行期间后端逐块下发
        // terminal_delta(4 行/批),此处累加到 store.terminalOutputs(terminalId 为键),
        // 由终端实时面板边执行边滚动渲染。刻意不要求 messageId(事件只保证 terminalId),
        // 缺失时按 terminalId 关联即可;缓冲上限由 store 侧裁剪(20000 字符/键)。
        onTerminalDelta: (evt) => {
          if (!evt.terminalId || !evt.text) return
          chatStore.getState().appendTerminalOutput(evt.terminalId, evt.text)
        },
        // D151(2026-09-29 立):命令停在"等键盘输入"的一帧 —— 此处**只写 store**,
        // 由 terminal-section 在同一张终端卡里长出输入行。刻意不弹 toast、不打 logger:
        // promptTail 取自命令输出,服务端按凭据形态脱敏但不保证干净,而 toast/日志都会把它
        // 带进第二条用户看不见(或看得见)的通道 —— 屏幕上原位显示是唯一的呈现面。
        //
        // sessionId 由本轮同源帧观察所得(见 store.aiStreamSessionId 的注释):terminal_interaction
        // 帧本身不带会话 ID,拿不到就不写地址,提交时如实报失败,不猜一个发出去。
        onTerminalInteraction: (evt) => {
          if (!evt.terminalId) return
          const observedSessionId = chatStore.getState().aiStreamSessionId
          chatStore.getState().setTerminalInteraction(evt.terminalId, {
            promptTail: evt.promptTail,
            waitingSinceMs: evt.waitingSinceMs,
            maxInputChars: evt.maxInputChars,
            submitting: false,
            failed: false,
            ...(evt.messageId ? { messageId: evt.messageId } : {}),
            // 帧自带的 sessionId 是权威值(D151 之后 mcp_server 一定填);观察值只作旧流兜底 ——
            // 猜错会话的表现是"点了发送没反应",所以宁可用帧里的。
            // store 里的观察位是 `string | null`(没观察过就是 null),而槽位类型是
            // `sessionId?: string` —— 显式收到 undefined,不把 null 塞进可选属性
            // (2026-09-28 实测:这条 TS2322 在云端把 web 的 build 步骤打死,而 `next build`
            // 此前配过 ignoreBuildErrors,所以本地一直没喊)。
            sessionId: evt.sessionId || observedSessionId || undefined,
          })
        },
        // D152(2026-09-29 立):会话目标的服务端主副本变了 ⇒ 覆盖本地缓存。
        // 生产点有两处(同一个值不必端内二次判序):`POST /llm/sessions/{session_id}/goal`
        // 写入后推进该会话活跃流,以及**流首**带出当前目标(新接入的端不等下一次 set)。
        // 刻意复用这一张既有回调表(与 onTerminalInteraction 同一条流),不新开一条 SSE ——
        // 第二条常连就是第二个"谁更新"的裁判,而本票要消灭的正是各端各持一份状态。
        // 切会话时不得把上一会话的目标写进这一会话的缓存(与上面 compaction 同一判序)。
        onGoalUpdate: (evt) => {
          if (chatStore.getState().conversationId !== conversationId) return
          useGoalStore.getState().applyServerGoal(evt)
        },
        onTerminalEnd: (evt) => {
          // D151:命令已经跑完(或失败)⇒ 那条"等待输入"从此无人接收,先清掉等待态再走原逻辑。
          // 刻意放在 `!evt.messageId` 早退**之前**:该帧只保证 terminalId,
          // 按 messageId 收口会在缺 messageId 的流里漏掉等待态。
          if (evt.terminalId) chatStore.getState().clearTerminalInteraction(evt.terminalId)
          if (!evt.messageId) return
          chatStore.getState().updateMessageTerminalTask(evt.messageId, evt.terminalId, {
            status: evt.status,
            output: evt.output,
            // 截断交代必须一起落 store:回放/刷新时没有 live 缓冲,长度相等看不出内容不完整
            truncated: evt.truncated,
            totalChars: evt.totalChars,
            exitCode: evt.exitCode,
            endedAt: evt.endedAt,
            durationMs: evt.durationMs,
          })
        },
        // #11 Citations 全链路(2026-09-13 立):引用溯源落地
        // 后端 knowledge_lookup 工具执行后 done 前下发 citations 事件,
        // 写入 message.citations,MessageItem 渲染 CitationBar。
        // messageId 缺省时回退到本条 assistant 消息 ID(事件必然属于当前流)。
        // P1 #26(2026-09-16 改):整替 → 追加合并(source+label 去重)。流首的 rag citations
        // (#26 网关合成)与流中的工具 citations(#11 knowledge_lookup)共存时互不覆盖。
        onCitations: (evt) => {
          const targetId = evt.messageId ?? assistantId
          if (!targetId || !evt.citations?.length) return
          const store = chatStore.getState()
          const existing =
            store.messages
              .find((m) => m.id === targetId)
              ?.citations?.filter(
                (c) => !evt.citations.some((n) => n.source === c.source && n.label === c.label),
              ) ?? []
          store.setMessageCitations(targetId, [...existing, ...evt.citations])
        },
        // D34 上下文注入交代(2026-09-22 立):后端在注入真正生效后、任何增量前下发
        // injection_applied,写入 message.injections,MessageItem 渲染 InjectionBar。
        // 此前该帧在 api-client 里只被"不喷进正文"地丢弃 —— 生产了却没人看。
        onInjectionApplied: (evt) => {
          // 流首帧(正文之前到达):Runtime 能力声明若挂在这一帧上,读不到即不写
          // (未声明 ⇒ 输入区回落 false,与声明落地前完全同形)。
          noteRuntimeCapabilities(evt)
          const targetId = evt.messageId ?? assistantId
          if (!targetId) return
          chatStore.getState().appendMessageInjection(targetId, {
            kind: evt.kind,
            collapsed: evt.collapsed,
            ...(evt.fullText ? { fullText: evt.fullText } : {}),
            ...(typeof evt.count === 'number' ? { count: evt.count } : {}),
          })
        },
        // G-87 补链(2026-10-29 立):hook 执行失败帧 → 本条 assistant 消息的
        // `meta.hookFailures`,由 `MessageItem` 的 `HookFailureCard` 渲染六态卡。
        //
        // **不接这一格 = 前面三层全白做**:SSE 发了、api-client 解析了、store action 也写了,
        // 但没人把回调挂上去 —— 界面上依旧什么都看不见,而 typecheck / lint / 其余门全绿
        // (本仓最高频的"造好没装车"形态)。
        //
        // 幂等键由服务端给(`evt.hookId::failedAt::hookEvent`,见 Python `_hook_failure_frame`),
        // 这里**不自造**:重连重放要让同一次失败命中同一个键,端上编的键做不到。
        // 缺 `messageId` 时回退到本轮流式消息(该帧必然属于当前流)。
        onHookFailure: (evt) => {
          const targetId = evt.messageId ?? assistantId
          if (!targetId) return
          chatStore.getState().appendMessageHookFailure(targetId, {
            id: `${evt.hookId}::${evt.failedAt}::${evt.hookEvent}`,
            state: evt.state,
            hookName: evt.hookName,
            hookEvent: evt.hookEvent,
            ...(evt.command ? { command: evt.command } : {}),
            ...(evt.stderr ? { stderr: evt.stderr } : {}),
            ...(typeof evt.exitCode === 'number' ? { exitCode: evt.exitCode } : {}),
            ...(typeof evt.durationMs === 'number' ? { durationMs: evt.durationMs } : {}),
            ...(evt.failedAt ? { failedAt: evt.failedAt } : {}),
          })
        },
        // D39/D108 上游重试交代:retry_scheduled → 本条 assistant 消息的一行提示。
        // 不接就等于让 web 用户在退避期只看到"停顿"(该帧第 42 轮已入契约,当时只补了通道)。
        onRetryScheduled: (evt) => {
          const targetId = evt.messageId ?? assistantId
          if (!targetId) return
          chatStore.getState().setMessageRetryNotice(targetId, {
            attempt: evt.attempt,
            maxRetries: evt.maxRetries,
            retryInMs: evt.retryInMs,
            ...(typeof evt.httpStatus === 'number' ? { httpStatus: evt.httpStatus } : {}),
          })
        },
        // P1 #27 记忆更新可视化(2026-09-16 立):后端 done 事件 payload 携带 memoryUpdates,
        // 写入 message 级提示条数据,MessageItem 在本条 assistant 消息下方渲染「已记住」提示条。
        // messageId 缺省时回退到本条 assistant 消息 ID(done 必然属于当前流)。
        onMemoryUpdates: (evt) => {
          const targetId = evt.messageId ?? assistantId
          if (!targetId || !evt.items?.length) return
          chatStore.getState().appendMemoryNotice(targetId, evt.items)
        },
        // D130(2026-09-30 立):后端把选定档位钉回时的回落通知 → 写进 store,输入区第三轴读它。
        // 这一格是本票的**验收核心**:上游静默降档时,前端显示"深思"而实际发出去的是默认档,
        // 而 typecheck/其余门全绿 —— 不注册回调就是"知道有这件事但什么都不说"。
        // api-client 只在真有回落时才发(fallback=false 不回调),所以这里不二次判等,直接落。
        onReasoningEffortNotice: (info) => {
          chatStore.getState().setReasoningEffortNotice(info)
        },
        // Steer(中途引导,2026-09-19 立):ai-service 在 tool loop 边界注入用户引导后
        // 下发 steer 事件(phase='injected')确认,写入消息级引导徽章数据,
        // MessageItem 在本条 assistant 消息下方渲染「已引导」徽章。
        // messageId 缺省时回退到本条 assistant 消息 ID(事件必然属于当前流)。
        onSteer: (evt) => {
          const targetId = evt.messageId ?? assistantId
          if (!targetId || !evt.text) return
          chatStore.getState().appendSteerNotice(targetId, {
            text: evt.text,
            timestamp: evt.timestamp,
          })
        },
        // Budget 用量分档提醒(2026-09-19 立):网关 checkTokenBudget 三态决策,流放行前在
        // 流首下发 budget 命名帧——80%≤用量<95% 为 level='warning'、95%≤用量<100% 为
        // level='critical',本条消息照常生成不受影响,仅 toast 提示用量进度;用量≥100% 则
        // 429 硬中断,走 onError 的 BUDGET_EXHAUSTED 分支(见下)。
        onBudget: (evt: BudgetEvent) => {
          // V3 #69:先把帧落进进度条状态(输入框上方常驻实时条),再按 2026-09-19 原设计提示一次
          // 批次 3:带上会话归属,stopped 终态只在该会话的消息区展示。
          setBudgetEvent(evt, conversationId)
          // token 数格式化:≥1 万用「X.X 万」缩写,否则原样展示
          const fmtTokens = (n: number | undefined) => (n === undefined ? '?' : String(n))
          const parts: string[] = []
          if (evt.usedTokens !== undefined && evt.limitTokens !== undefined) {
            parts.push(
              t('budgetTokensUsed', {
                used: fmtTokens(evt.usedTokens),
                limit: fmtTokens(evt.limitTokens),
              }),
            )
          }
          if (evt.percent !== undefined) parts.push(`${evt.percent}%`)
          else if (evt.level === 'stopped' && evt.usagePercent !== undefined) {
            parts.push(`${evt.usagePercent}%`)
          }
          if (evt.level === 'stopped') {
            // 批次 3:预算护栏主动停流 —— 终态提示，原"用量较高"文案不再适用。
            toast.warning(t(budgetStopReasonKey(evt.reasonCode)), { description: parts.join(',') })
            return
          }
          parts.push(t('budgetResetTomorrow'))
          if (evt.tier) parts.push(t('budgetTier', { tier: evt.tier }))
          if (evt.level === 'critical') {
            // 95%~100% 临界档:强提醒,本条仍会正常完成
            toast.warning(t('budgetCriticalTitle'), { description: parts.join(',') })
          } else {
            // 80%~95% 提醒档:信息级提示,不打断阅读
            toast.info(t('budgetWarningTitle'), { description: parts.join(',') })
          }
        },
        // G-815976(2026-10-04 收口入契约):流式中断标记 —— llm_gateway astream 异常
        // 中断且已发过 chunk 时发出(此后不会有 done)。此前该帧被解析层静默丢弃,
        // 半截回答与完整回答完全同形("静默变短等于伪造完整性")。已到达正文有效,
        // 但必须如实告知截断;流随后按正常收束路径结束,不再补 error(避免半截
        // 内容 + error 的二次混淆 —— 生产端注释里写明的原始意图)。
        // 文案刻意复用既有键(语言包族正被并行会话大改,新键插入会扫进他们的在飞面;
        // 该键语义「回答已被中断,可继续输入追加指令」与本帧完全一致)。
        onPartialDone: () => {
          toast.warning(t('appendAfterInterrupt.title'))
        },
        // G-425(2026-10-07 立,默认档"只提示"):done 帧携带上游 finish/stop reason
        // (api-client onFinishReason,缺席不触发)。判"输出被 max_tokens 截断"用
        // stream-handlers 的唯一助手(口径见其注释),给一行可见提示(与 onPartialDone
        // 同一 toast 形态,复用既有五语言键 truncation.maxLengthNotice);
        // 其余 reason 不提示,不自动续写。
        onFinishReason: (evt: FinishReasonEvent) => {
          if (isMaxTokensTruncatedFinishReason(evt.finishReason)) {
            toast.warning(t('truncation.maxLengthNotice'))
          }
        },
        // D155 下行告警三档(2026-09-29 立):帧 → stream-alerts 落点(输入框上方
        // StreamAlertBar 渲染)。message/severity 已由 api-client 解析层逐字段收窄
        // (表外 severity 回退 warning),此处整帧照收,chrome 文案在组件层走 i18n。
        onConfigWarning: (evt: ConfigWarningEvent) => {
          setStreamAlert('configWarning', evt)
        },
        onDeprecationNotice: (evt: DeprecationNoticeEvent) => {
          setStreamAlert('deprecationNotice', evt)
        },
        onGuardianWarning: (evt: GuardianWarningEvent) => {
          setStreamAlert('guardianWarning', evt)
        },
        // 阶段 2:浏览器端工具执行代理(2026-08-02 立)
        // ai-service 在远程服务器无法访问本地文件,LLM 调用 fs 类工具时通过 SSE
        // tool-delegate 事件委托前端用 FileSystemDirectoryHandle 执行,通过 postToolResult 回传
        // 2026-08-07:无工作区提示已移到 sendMessage 顶层,通过 noWorkspaceNoticeShown 去重,
        // 多个 fs 工具失败时只弹一次 toast,避免刷屏。
        onToolDelegate: async (event: ToolDelegateEvent) => {
          // D151 前置:该帧的 session_id 与 llm.py 注入 terminal ctx 的是**同一个变量**,
          // 故在此登记 ⇒ 后续 terminal_interaction 帧(它自己不带 sessionId)才有地址可用。
          chatStore.getState().noteStreamSessionId(event.session_id)
          // G-17(2026-11-28):运营内容工具(公告/轮播)不依赖工作区句柄 —— llm.py 的
          // _ADMIN_DELEGATE_TOOLS 分支在纯聊天(无 workspace_context)时也发委托帧,
          // 用用户本人会话调 admin 端点;必须在无工作区提前返回**之前**分流,否则纯聊天
          // 场景会被"No active workspace"错杀。
          if ((ADMIN_CONTENT_TOOL_NAMES as readonly string[]).includes(event.tool_name)) {
            const adminResult = await executeAdminContentTool(
              event.tool_name,
              event.args,
              createAdminContentOps(),
            )
            await postToolResult(
              event.session_id,
              event.tool_call_id,
              adminResult.result,
              adminResult.error,
            )
            return
          }
          const ws = useAiPanelStore.getState().activeWorkspace
          if (!ws?.name) {
            notifyNoWorkspace(t('noActiveWorkspace'))
            await postToolResult(event.session_id, event.tool_call_id, null, 'No active workspace')
            return
          }
          const handle = getBrowserWorkspaceHandle(ws.name)
          if (!handle) {
            notifyNoWorkspace(t('workspaceNotAuthorized'))
            await postToolResult(
              event.session_id,
              event.tool_call_id,
              null,
              'No browser workspace handle',
            )
            return
          }
          // 行级归因旁路:写入成功后由执行器按真实前后 diff 标记 AI 行(localStorage 持久化)
          const attribution = {
            origin: {
              at: new Date().toISOString(),
              sessionId: event.session_id,
              toolCallId: event.tool_call_id,
            },
            records: getFileAttribution(ws.name, filePathOfArgs(event.args)),
            onRecord: (ranges: AttributionRange[]) =>
              saveFileAttribution(ws.name, filePathOfArgs(event.args), ranges),
          }
          const execResult = await executeWorkspaceTool(
            event.tool_name,
            event.args,
            handle,
            attribution,
          )
          await postToolResult(
            event.session_id,
            event.tool_call_id,
            execResult.result,
            execResult.error,
          )
        },
        // V3 #58(2026-09-26 立):主对话流工具审批 —— ai-service tool loop 在高危
        // 工具(run_command/delete_file/write_file 等)执行前发 tool-approval 帧,
        // 桥接到全局 ToolApprovalDialog 弹窗(approve/deny + once/session/always 三档
        // + 原因输入全部复用既有组件)。channel='chat-stream' 标记让弹窗把决策经
        // postToolApprovalResponse 回传到主聊天流端点(llm.py _approval_sessions),
        // 而非 agent 任务流的 /agents/approval-response —— 两套审批注册表互不相通。
        onToolApproval: (event: ToolApprovalEvent) => {
          // D151 前置:同 onToolDelegate —— 审批帧的 sessionId 就是本轮流会话 ID。
          if (event.sessionId) chatStore.getState().noteStreamSessionId(event.sessionId)
          // D-07(2026-10-26):失效留痕帧**不弹窗** —— 该 approvalId 已随上一条连接失效、
          // 没有活等待者(回传决策只会被服务端具名拒绝),只把"丢过什么"给用户看见。
          if (event.expired) {
            toast.warning(t('approvalExpiredNotice', { toolName: event.toolName }))
            return
          }
          dispatchToolApprovalRequest({
            approvalId: event.approvalId,
            toolName: event.toolName,
            toolCallId: event.toolCallId,
            argsPreview: event.argsPreview,
            dangerLevel: event.dangerLevel,
            sessionId: event.sessionId,
            channel: 'chat-stream',
            // D159(2026-09-30 立):把解析层递出的逐请求事实原样交给弹窗。
            // 这一行是"到端渲染"的唯一通路 —— 组件测得再全,桥这一段不接,屏幕上
            // 永远是"字段缺席 ⇒ 整块不渲染"(与开关关档同形,因此既不会报错也没人发现)。
            ...(event.execEnvironment ? { execEnvironment: event.execEnvironment } : {}),
            ...(event.networkTarget ? { networkTarget: event.networkTarget } : {}),
            ...(event.blockedNetworkTargets
              ? { blockedNetworkTargets: event.blockedNetworkTargets }
              : {}),
          })
        },
        // V3 #63(2026-09-27 立):对话流业务表单 —— 把 form_request 帧挂到本轮
        // assistant 消息的渲染态上,宿主 BusinessFormSection(components/chat/
        // message-list/MessageList.tsx 内每条消息之后)据此渲染 BusinessFormCard;
        // 用户批准/拒绝经 buildFormResponseEvent + postFormResponse 走**同一条会话
        // 通道**回传(形态与上方 onToolDelegate → postToolResult 完全同族)。
        //
        // 帧未带 messageId 时回退到本流 assistantId(与 onCitations/onSteer/onRetryScheduled
        // 同一姿势 —— 那一帧必然属于当前流)。未知 kind / 动作不成对 / 缺 requestId
        // 由投影层判 null 后**丢弃**:宁可屏幕上什么都不出现,也不给一张填不了
        // 或交不出去的表单。
        //
        // ⚠️ 生产侧现状(不得读成"这帧已在跑"):apps/api/src 与 apps/ai-service/app
        //    两侧对 form_request 零生产点 ⇒ 本回调今天不会被调用。契约登记 + 解阻前置
        //    三条见 @ihui/shared 的 FORM_FRAME_EVENTS 注释③;可注入的验收路径由
        //    e2e/form-request.spec.ts(拦截 stream 端点、直接回放一帧)与
        //    chat/__tests__/form-request-frame.test.ts(投影判据)承担。
        //    形参不写类型名:`FormRequestEvent` 未列进 @ihui/api-client 的 index 导出面
        //    (只出现在 client.ts 内部),按 TS2305 处理过一轮;改为让 streamChat 的
        //    options 上下文推断,投影入口用 @ihui/shared 登记的 FormRequestFramePayload
        //    承接 —— 两者逐字段同形,该等值由 chat/__tests__/form-request-contract.test.ts
        //    的双向可赋值断言钉住。
        onFormRequest: (event) => {
          // D151 前置:同 onToolDelegate —— 表单帧的 sessionId 也是本轮流会话 ID。
          if (event.sessionId) chatStore.getState().noteStreamSessionId(event.sessionId)
          const entry = projectFormRequestFrame(event, assistantId)
          if (!entry) return
          useBusinessFormStore.getState().appendFormRequest(entry)
        },
        // 2026-08-29 修复:仅当用户显式启用插件工具时才携带 agentTools。
        // 普通问答不携带 → 后端不命中 tool loop,走流式 astream() 恢复打字机输出(详见 tool-config.ts)
        // 2026-09-19:消息含教育管理意图(催费/欠费/学费/缴费/退费/账单)时条件携带对应 edu_* 工具
        // 2026-09-21:消息在"要求操作本站"(打开/点击/填写/查后台…)时条件携带 web_ui_* / api_* ——
        //   否则端侧操控桥在普通对话里永远进不了模型视野(llm.py 无 agentTools 就不进 tool loop)。
        ...(() => {
          const agentTools = [
            ...new Set([
              ...mergeAgentTools(chatStore, 'build'),
              ...eduToolsFor(content),
              ...uiControlToolsFor(content),
              // 文档修订意图:主 AI 才能主动调 document.revise 打开修订面板(2026-11-28)
              ...docReviseToolsFor(content),
              ...fileToolsFor(content),
              ...videoToolsFor(content),
              ...financeToolsFor(content),
              ...hrToolsFor(content),
              // G-17(2026-11-28):消息含运营内容意图(公告/轮播 + 动作词)时条件携带,
              // 与 edu/ui-control/file 族同一范式;判据单源 @ihui/shared/chat/ops-content-intent
              ...opsContentToolsFor(content),
              // 2026-12-20:无限画布意图(或画布对话节点强制 extraTools)携带全权限画布工具
              ...canvasToolsFor(content),
              ...(opts?.extraTools ?? []),
            ]),
          ]
          return agentTools.length > 0 ? { agentTools } : {}
        })(),
        // b76-15(2026-10-29 立):帧水位事实的端内消费点(唯一)。
        // 判据与文案拼装在 stream-error-report.ts,这里只接线;不上屏(丢帧是内部
        // 协议事实,用户看到的是既有"回答被截断"文案,不把内部计数顶到界面)。
        onFrameWatermarkFacts: (facts) => reportFrameWatermarkFacts(facts),
        onError: (errMsg, info) => {
          // D131(2026-09-29 立):流以错误收场 ⇒ 连接位落"已断开"并占位。
          // 这是 disconnected 的**唯一生产点**(此前它只有测试在调,即一个永远不会
          // 出现在屏幕上的状态档)。重连机会由 api-client 内部用尽后才走到这里,
          // 所以"还能自己恢复"的情况不会误报成断开。
          markStreamDisconnected(errMsg)
          // G-248/G-916415 R1 web 腿(2026-10-17 立):帧级 traceId 随流错误进上报体。
          // 纪律在 stream-error-report.ts:info.traceId 缺席 ⇒ 上报体无 frameTraceId 键,
          // 绝不写 undefined;字段名 frameTraceId 与动作链 traceId(user-action-telemetry)区分。
          reportStreamError(buildStreamErrorReport({ message: errMsg, info }))
          // G-816008:服务端/网关明确给出了错误回执 ⇒ 这一棒被拒了(有结局,不是"没回音")。
          // 收尾时据此结算账本 —— 让用户能立刻重发;而真正没回音的窗口必须留在账本里。
          turnHadReceipt = true
          // #9 错误前先 flush 累积 token,避免最后一批内容丢失
          contentBatcher.flush()
          reasoningBatcher.flush()
          agentBatcher.flushAll()
          // W28 Hooks 事件:error(SSE 流式错误)
          emitAgentHook('error', { summary: errMsg?.slice(0, 120) })
          const formatted = formatSSEError(errMsg, info)
          // 服务端已经用错误帧回过话:留下错误卡,不要在收尾时当成「没送到」撤回。
          serverClosedWithError = true
          const ec = info?.errorCode
          // 平台付费通道拦截：弹确认与模型选择弹窗；同意后自动重试这一轮。
          openPaidConsentFromError(ec, info, errMsg, assistantId)
          const quotaNotice = localizeQuotaExhausted(ec, t)
          const rawNote =
            formatted.severity === 'auth'
              ? formatted.message
              : ec
                ? `[${ec}] ${formatted.rawMessage}`
                : formatted.rawMessage
          const presented = announceStreamError({
            errorCode: ec,
            fallbackTitle: quotaNotice?.title ?? formatted.title,
            fallbackMessage: quotaNotice?.message ?? formatted.message,
            rawNote,
            severity: formatted.severity,
          })
          // V3 #69:errorCode 一并落进消息 —— 失败卡的归属分型只认消息上的码。
          chatStore.getState().setMessageError(assistantId, presented.message, ec)
          chatStore.getState().setError(presented.message)
          if (formatted.severity === 'auth' || presented.action === 'relogin') {
            useLoginDialogStore.getState().open('login')
          }
        },
      }
      // 2026-12-02 统一入口:平台/号池不再由前端分流,所有模型都走同一个
      // `/api/ai/chat/stream`;channel 只是给服务端的声明,服务端会按号池账号候选面
      // 再核一遍。工具回路也已收进服务端(见 services/pool-chat-stream.ts)。
      await streamChat(streamOpts)
    } catch (err) {
      // #9 catch 前先 flush 累积 token,避免最后一批内容丢失
      contentBatcher.flush()
      reasoningBatcher.flush()
      agentBatcher.flushAll()
      // W28 Hooks 事件:error(请求异常,含超时/中止之外的网络错误)
      emitAgentHook('error', {
        summary: err instanceof Error ? err.message.slice(0, 120) : 'unknown',
      })
      if (err instanceof DOMException && err.name === 'AbortError') {
        // 完全没收到任何产出就超时:不当作已发送。收尾撤回气泡并留住草稿。
        // 已经有推理(60s 档)说明服务端在跑,错误卡留在这条气泡上,走同一呈现出口。
        if (abortedByTimeout60s && (firstContentTokenReceived || firstReasoningTokenReceived)) {
          const formatted = formatSSEError(err, t('errorTimeout60s'))
          const presented = announceStreamError({
            errorCode: formatted.errorCode,
            fallbackTitle: formatted.title,
            fallbackMessage: formatted.message,
            rawNote: formatted.message,
            severity: formatted.severity,
          })
          chatStore.getState().setMessageError(assistantId, presented.message, formatted.errorCode)
          chatStore.getState().setError(presented.message)
        }
      } else {
        const formatted = formatSSEError(err)
        const ec = formatted.errorCode
        openPaidConsentFromError(ec, getSSEErrorInfo(err), formatted.rawMessage, assistantId)
        const rawNote = ec ? `[${ec}] ${formatted.rawMessage}` : formatted.rawMessage
        const quotaNotice = localizeQuotaExhausted(ec, t)
        if (formatted.severity === 'network') {
          // 请求没到服务端:不留「已发送」气泡,也不把账本结算成有回执。
          failureAnnounced = true
          announceStreamError({
            errorCode: ec,
            fallbackTitle: quotaNotice?.title ?? formatted.title,
            fallbackMessage: quotaNotice?.message ?? formatted.message,
            rawNote,
            severity: formatted.severity,
          })
        } else {
          // HTTP 4xx/5xx:服务端明确拒绝了这一棒,错误卡就是结局。
          serverClosedWithError = true
          turnHadReceipt = true
          const presented = announceStreamError({
            errorCode: ec,
            fallbackTitle: quotaNotice?.title ?? formatted.title,
            fallbackMessage: quotaNotice?.message ?? formatted.message,
            rawNote,
            severity: formatted.severity,
          })
          chatStore.getState().setMessageError(assistantId, presented.message, ec)
          chatStore.getState().setError(presented.message)
          if (formatted.severity === 'auth' || presented.action === 'relogin') {
            useLoginDialogStore.getState().open('login')
          }
        }
      }
    } finally {
      clearTimeout(timeout15sId)
      clearTimeout(timeout60sId)
      // Qoder 第 9 项(2026-10-30 接线,与 send-answer.ts finally 同谱):本轮收场结算。
      // 有正文/思考 ⇒ admitted;以失败/主动停止收场且**零证据** ⇒ unconfirmed
      // (不是 admitted,也不是"没送到")。放在 flush/cancel 之前:只读跟踪器状态,
      // 与批次收尾无先后依赖,但必须在任何提前 return 之前落地。
      const settled = admission.settle(
        firstContentTokenReceived || firstReasoningTokenReceived
          ? 'answered'
          : controller.signal.aborted
            ? 'aborted'
            : 'failed',
      )
      if (settled.changed) writeAdmissionMeta(chatStore, assistantId, admission)
      // 错误帧不算「收下」。只有 admitted/queued 才落库、才允许调用方清空输入框。
      const turnAccepted = admissionCountsAsAccepted(settled.phase) && !serverClosedWithError
      if (turnAccepted && !isRegenerate) {
        // 兜底:若本轮直到流尾都没走到上面的提前落库(例如服务端只回 done 且没有任何
        // 增量证据),这里补一次;已经提前落过则复用同一 promise,不重复写。
        if (!userPersistPromise) void persistUserOnce()
      }
      if (!turnAccepted && !serverClosedWithError) {
        const drop = new Set([userMessageId, assistantId].filter((id): id is string => Boolean(id)))
        const current = chatStore.getState().messages
        const next = current.filter((m) => !drop.has(m.id))
        if (next.length !== current.length) chatStore.getState().setMessages(next)
        chatStore.getState().setError(null)
        const userAborted =
          controller.signal.aborted && !abortedByTimeout15s && !abortedByTimeout60s
        if (!userAborted && !failureAnnounced) {
          const phaseKey = settled.phase === 'rejected' ? 'rejected' : 'unconfirmed'
          const phrase = streamErrorLabels?.admission[phaseKey]
          if (phrase) toast.warning(phrase)
        }
        // 气泡已经撤回、这一轮不算已发送(含用户主动停止的静默撤回):
        // 待发送账本必须清掉,否则下一回同一段文字会被「仍要发送」拦住。
        // 服务端错误卡不进这个分支,仍按下面的回执规则结算。
        if (pendingCommandId) settlePendingSend(pendingCommandId)
      }
      releaseInput = turnAccepted || serverClosedWithError
      // 2026-07-27 修复"AI 响应不显示":finally 必须先 flush 再 cancel,
      // 否则最后一批 token(还在 pending 未触发 rAF)会被 cancel 直接丢弃,
      // 导致 streamChat 成功返回后 UI 仍为空。
      // flush 内部已 cancelAnimationFrame + 清 pending,后续 cancel 仅兜底。
      contentBatcher.flush()
      reasoningBatcher.flush()
      agentBatcher.flushAll()
      // assistant 消息持久化由后端 ai-callback worker 权威负责(带扣费/幂等/WS 推送):
      // 前端 streamChat metadata 已携带 conversationId/userId/messageId,
      // ai-service 推理完成后 _fire_callback → /api/ai/callback → worker 落库。
      // 2026-08-21 修复:删除此处前端持久化(曾每轮必现 400 误报 toast)。
      // 长任务防休眠:无条件释放本轮 owner —— 必须放在代际守卫**外**,否则被切换会话
      // abort 的旧流不会进守卫,锁会泄漏到最后一个 owner 离开(对齐竞品 stopWakelock)。
      if (assistantId) releaseWakeLock(assistantId)
      contentBatcher.cancel()
      reasoningBatcher.cancel()
      agentBatcher.cancelAll()
      // 2026-08-21 修复(C3):代际守卫。仅当本流仍是最新流时才清理全局状态,
      // 防止被"切换会话"abort 的旧流把新流/新会话的 isStreaming 错误置 false、
      // 或把新会话正在跑的 agent 流误标完成。batcher 为流私有,无需守卫。
      if (streamGenerationRef.current === streamGeneration) {
        abortRef.current = null
        // 2026-09-21 修复:兜底回收"压缩中"预告态。onResponse 之前失败(HTTP 4xx/5xx throw)、
        // 超时 abort、主动 stop 都不会触发 onResponse,不清则灰条全站常驻(状态在全局 store)。
        clearCompactionPreview(chatStore)
        chatStore.getState().setStreaming(false)
        // Steer(中途引导,2026-09-19 立):流收尾同步清除流式消息 ID。
        // 代际守卫内清理,防止被「切换会话」abort 的旧流清掉新流的指向。
        // G-703(2026-09-29 立):上面两行已由 store 的单一出口 clearRunScopedState() 取代 ——
        // 终态必须把 isStreaming / streamingAssistantId / aiStreamSessionId 一次性回收,
        // 不靠调用点自觉补行(这一处此前就没有补到 aiStreamSessionId)。
        chatStore.getState().clearRunScopedState()
        chatStore.getState().markAllAgentStreamsDone()
        // #23 撤回未执行工具卡(2026-09-13 立):流收尾时把仍处 running 的工具卡置为
        // cancelled(报错/中断/超时路径下后端不会再返回 tool-result)。
        // 正常 done 路径所有工具卡已有终态,此调用为空操作。
        chatStore.getState().revokePendingToolCalls(assistantId)

        // ── 回合答案完整性(2026-10-29 接线)────────────────────────────────────
        // 判据全在 `@ihui/shared/chat/turn-answer-integrity`(shouldAppendTurnFallback /
        // applyTurnFallbackAnswer 是唯一实现),这里只落 store。
        //
        // **为什么在代际守卫内**:被「切换会话」abort 的旧流不该在当前会话里落失败态 ——
        // 它已经不是"本轮"了。守卫内同时满足"本轮转写已是终值"(上面 batcher 已 flush)。
        //
        // **为什么必须有这一步**:空响应(模型没吐字就结束 / 流截断后没补回)会在界面留一个
        // **空气泡**,而 `isStreaming` 此时已被清 —— 连"进行中"的转圈都没了,用户看到一片空白,
        // 既不知道发生了什么也没有重试入口。这正是模块头注所说的"本轮没有权威答案落点"。
        //
        // 无条件下调一次共享判据(不预先筛"内容是否为空"):三态各由共享层裁定 ——
        // 有内容且已在转写里 ⇒ `duplicate` ⇒ 零写入;空 ⇒ `empty`;缺一段 ⇒ `append`。
        // 于是"重连后再收尾"天然幂等,不靠调用方自觉只调一次。
        const turnTail = chatStore.getState().messages.find((m) => m.id === assistantId)
        const turnAnswer = turnTail?.content ?? ''
        const turnStopped = chatStore.getState().interruptedMessageId === assistantId
        // **文本为空 ≠ 这一轮什么都没产出**。同一轮里非文本帧落在别处(D115 审查结论、
        // 工具卡、plan 步骤、终端任务、子代理活动、AI 提问)。给那些回合补一张
        // "没有返回任何内容"的失败卡,就是把**成功的回合说成失败**。
        const hasStructuredOutput = hasVisibleTurnOutput(chatStore, assistantId, turnTail)
        // 本轮"有产出证据" = 有正文,或有非文本可见产物。两路都并入结算判据:
        // 工具轮/审查轮/plan 轮的正文天然为空,但它们明明跑完了 —— 不结算会把下一轮
        // 同文提问拦成"上一次还没确认"(实测回归:review-findings 用例第二轮被自己拦下)。
        turnHasEvidence = turnAnswer.trim().length > 0 || hasStructuredOutput
        const fallback = applyTurnAnswerFallback({
          chatStore,
          answer: turnAnswer,
          // 失败轮的 content 是错误文案而非回答:共享层已把它排除在"答案已在"之外,
          // 但写入必须跳过 —— 否则会在错误卡之后再加一条回答,把"这轮失败了"说成"这轮答了"。
          alreadyFailed: turnTail?.error === true,
          // 用户主动停止属"已停止"终态,不是"失败";它的呈现位由 interruptedMessage 承担。
          userStopped: turnStopped,
          host: { model: roundModel, permissionMode: currentMode },
        })
        // 只有"上游真的没产出任何可见东西"才落非"完成"终态 —— 落 `failed` 而不是"完成"
        // (AGENTS §30:没有终态却写成已完成是本仓最高频失效型)。
        // `turnStopped` 时不落:那是"已停止",把用户的选择改判成故障是反向失真。
        if (fallback.decision.kind === 'empty' && !turnStopped && !hasStructuredOutput) {
          // 文案复用既有键 `chat.emptyAnswerFallback`;错误码复用既有目录项 EMPTY_RESULT,
          // 于是失败卡能取到"没有可展示的结果 / 修改后重试"这一对现成词条(零新增词表)。
          markEmptyTurn(chatStore, assistantId, t('emptyAnswerFallback'), 'EMPTY_RESULT')
        }
      }
      // P1-6:流已收尾(正常完成 / 报错 / 超时 / 主动 stop)→ 标记完成,刷新后不再续接。
      // 注意:必须在 generation 守卫之外 —— 被「切换会话」abort 的旧流同样已终止,
      // 不置 true 会导致用户切回该会话时误触发续接。
      chatStore.getState().setMessageStreamCompleted(assistantId, true)
      // 2026-09-13 批次 2 #16:写入消息级运行时长(耗时 = 流结束 - 流开始)
      const streamEndedAt = Date.now()
      chatStore.getState().updateMessageMeta(assistantId, {
        durationMs: streamEndedAt - streamStartedAt,
        startedAt: streamStartedAt,
        toolCallCount:
          chatStore.getState().messages.find((m) => m.id === assistantId)?.toolCalls?.length ?? 0,
      })
      // 2026-08-06 修复:发送完成(成功/异常)释放 in-flight 锁,允许下一次发送
      sendInFlightRef.current = false
      // W28 Hooks 事件:message.receive(助手回复收尾,异常路径下跳过)+ session.end(本轮流结束)
      const finalMsg = chatStore.getState().messages.find((m) => m.id === assistantId)
      if (!finalMsg?.error) {
        emitAgentHook('message.receive', {
          summary: finalMsg?.content.slice(0, 80) ?? '',
        })
        // W29 Repo Wiki 自动捕获(开启 autoCapture 时):对最近一轮问答提取知识卡片,
        // fire-and-forget,失败静默不打断主链路。
        maybeAutoCaptureWiki(llmText, finalMsg?.content ?? '', conversationId ?? undefined)
        // 四竞品对齐 V2 #15(2026-09-15 立):首轮回复完成后自动生成会话标题。
        // fire-and-forget:后端 LLM 生成失败/超时静默保持默认标题,绝不 toast 打扰;
        // 仅首轮触发(history 无 assistant),重新生成/后续轮次跳过。
        if (isFirstAssistantTurn && conversationId && finalMsg?.content) {
          void autoTitleAfterFirstTurn(queryClient, conversationId, text, model)
        } else if (
          // 2026-11-16 立:第 3 轮收尾且「实时更新标题」开启 → 按最新对话重估一次
          isThirdAssistantTurn &&
          conversationId &&
          finalMsg?.content &&
          readTitleAutoUpdate()
        ) {
          void autoTitleAfterThirdTurn(queryClient, conversationId, model)
        }
      }
      emitAgentHook('session.end', { summary: conversationId })

      // 「已 accepted 未投影」结算(G-816008,2026-10-29)。
      //
      // **判据 = 这一轮到底有没有拿到回执**,而不是"跑到 finally 就算结束":
      // 任一证据即回执 —— ① 收到过正文;② 收到了非文本产物(工具卡 / 审查结论 / plan 步骤…,
      // 那些回合屏幕上是有东西的);③ 流正常走完(`onDone`,空内容也算:服务端完成了这一轮,
      // 只是模型没吐字);④ 服务端/网关明确报错(这一棒被拒,重发是用户的权利)。
      //
      // 准入未确认且气泡已撤回、以及用户主动停止的静默撤回,已在上面结算 ——
      // 界面上这一轮不存在了,不能再拦下一次同文。
      // 超时 abort 仍不算回执:服务端可能已经在跑,条目留在账本里。
      // 页面死在半路(finally 从没跑)同样留账。错误卡不走撤回分支,只在这里按回执结算。
      //
      // 注意 `onDone` 在 abort 路径也会被调用(api-client 的 isAbortError ⇒ onDone + 静默收束),
      // 所以超时两档必须显式排除,否则超时会被误当成"有回执"。
      const timedOut = abortedByTimeout15s || abortedByTimeout60s
      const stoppedOrAborted = timedOut || chatStore.getState().interruptedMessageId === assistantId
      if (pendingCommandId && !stoppedOrAborted && (turnHadReceipt || turnHasEvidence)) {
        settlePendingSend(pendingCommandId)
      }
    }
    // 只有服务端收下(或明确以错误卡收场)才清空输入框。没送到就留草稿。
    return releaseInput
  }
  // 注册到按 store 实例隔离的运行时记录(原模块级单例),供无 ctx 组件(MessageList)
  // 通过 CustomEvent 触发 regenerate / branch 时复用同一套流式发送逻辑
  sendRuntime.sendInstance = sendMessage
  sendRuntime.actionCtx = ctx
  return sendMessage
}

/**
 * 重新生成消息(2026-08-30 立;票59 3/3,2026-10-22 改 sibling 语义)。
 * 由 MessageList 监听 `ihui:regenerate-message` 后调用,完整闭环:
 * 1. 调后端 POST /conversations/:id/regenerate —— **不再物理删除**(1/3):目标 AI 消息
 *    保留为版本族根(服务端补 siblingIndex=0),响应给回 rootId/nextSiblingIndex
 * 2. 复用 sendMessage(regenerate + version 模式):旧回复留在列表被读投影压成"上一版",
 *    新回复占位按族尾插入并带坐标,流式落库经回调链以 sibling 入族 ——
 *    版本切换器(MessageVersionMenu,与 CanvasVersionMenu 同构交互)当场可切
 * 3. 用户问题不重复添加/持久化(store 与库中都已存在),走既有流式链路
 * 与旧链的差别:不再 truncateMessagesFrom —— 截断是物理删除时代的本地同步动作,
 * sibling 语义下"删除旧回复"本身就是错误形态(旧版本是切换器的内容,不是垃圾)。
 */
export async function regenerateMessage(
  messageId: string,
  chatStore: ChatStore = useChatStore,
): Promise<boolean> {
  const runtime = getStreamRuntime(chatStore)
  const sendMessage = runtime.sendInstance
  if (!sendMessage || !runtime.actionCtx) return false
  const t = runtime.actionCtx.t

  const store = chatStore.getState()
  const conversationId = store.conversationId
  if (!conversationId || store.isStreaming) return false

  const messages = store.messages
  const targetIdx = messages.findIndex((m) => m.id === messageId)
  if (targetIdx === -1) return false
  const target = messages[targetIdx]
  if (!target || target.role !== 'assistant') return false

  // 找到目标 AI 消息之前最近的用户消息,作为重新发送的问题
  const userMsg = [...messages.slice(0, targetIdx)].reverse().find((m) => m.role === 'user')
  if (!userMsg || !userMsg.content.trim()) return false

  let version: { rootId: string; siblingIndex: number }
  try {
    const res = await regenerateConversation(conversationId, messageId)
    if (!res.success || !res.data) {
      toast.error(t('regenerateFailed'), {
        description:
          res.error ||
          t('serviceUnavailable', { status: String(res.status ?? t('unknownStatus')) }),
      })
      return false
    }
    version = { rootId: res.data.rootId, siblingIndex: res.data.nextSiblingIndex }
  } catch (err) {
    toast.error(t('regenerateFailed'), {
      description: toUserFriendlyMessage(err),
    })
    return false
  }

  // 复用 sendMessage(regenerate + version 模式):旧回复保留为族根,新回复以 sibling 入族
  return sendMessage(userMsg.content, { regenerate: true, version })
}

/**
 * 编辑重跑(2026-09-12 立,四竞品对齐 P0-1,遵循统一工程规范)。
 * 由 MessageList 监听 `ihui:edit-message` 后调用,完整闭环:
 * 1. 调后端 POST /conversations/:id/edit-rerun —— 事务更新目标用户消息 content + 删除其后所有消息
 * 2. store.editMessageContent 同步更新前端该消息内容,truncateMessagesFrom(messageId) 删除其后的消息
 * 3. 复用 sendMessage(regenerate 模式)以新内容重新流式生成回复 —— 不重复添加/持久化用户消息,
 *    走既有流式链路(超时/节流/工具调用/错误重试全部复用,不重写)。
 * 注意:truncateMessagesFrom(目标用户消息 id) 会把该用户消息也从前端列表移除,
 * 但 regenerate 模式的 sendMessage 不重复 addMessage,而是把 content 直接作为历史末尾 ——
 * 因此这里先 editMessageContent 更新内容,再截断到该消息之后(保留编辑后的用户消息在 store 中)。
 *
 * 2026-09-14 W16 扩展(遵循统一工程规范):rollbackFiles=true 时,
 * 在编辑重跑前先把工作区(文件 + 对话历史)回滚到目标用户消息之前最近的 checkpoint:
 * 1. listCheckpoints 找 created_at <= 目标消息 createdAt 的最近 checkpoint
 * 2. restoreCheckpoint(checkpointId, conversationId, 'both') —— 服务端恢复对话历史 + 回滚文件版本
 * 3. getMessages 重新拉取服务端历史快照覆盖前端 store(checkpoint 时点可能早于目标消息前一条,
 *    不能只做本地截断,必须以服务端为准)
 * 4. 以新内容走普通 sendMessage(非 regenerate 模式)—— 用户消息作为全新消息追加到已回滚历史末尾
 * 无可用 checkpoint 时降级为不回滚文件的既有 edit-rerun 链路(toast 提示)。
 */
export async function editMessageAndRerun(
  messageId: string,
  newContent: string,
  rollbackFiles = false,
  chatStore: ChatStore = useChatStore,
): Promise<boolean> {
  const sendRuntime = getStreamRuntime(chatStore)
  const sendMessage = sendRuntime.sendInstance
  if (!sendMessage || !sendRuntime.actionCtx) return false
  const t = sendRuntime.actionCtx.t

  const text = newContent.trim()
  if (!text) return false

  const store = chatStore.getState()
  const conversationId = store.conversationId
  if (!conversationId || store.isStreaming) return false

  const messages = store.messages
  const targetIdx = messages.findIndex((m) => m.id === messageId)
  if (targetIdx === -1) return false
  const target = messages[targetIdx]
  if (!target || target.role !== 'user') return false
  // 内容未变化时无需重跑,直接关闭编辑态即可
  if (target.content === text) return true

  // W16(2026-09-14):编辑前可选回滚工作区到目标消息之前的最近 checkpoint
  if (rollbackFiles) {
    try {
      const list = await listCheckpoints(conversationId)
      const targetTime = target.createdAt ?? Number.MAX_SAFE_INTEGER
      const candidates = list.checkpoints.filter((c) => c.created_at <= targetTime)
      const cp = candidates.reduce<CheckpointMeta | undefined>(
        (best, c) => (!best || c.created_at >= best.created_at ? c : best),
        undefined,
      )
      if (cp) {
        await restoreCheckpoint(cp.checkpoint_id, conversationId, 'both')
        // 服务端历史已回滚到 checkpoint 时点(可能早于目标消息前一条),以服务端为准刷新前端
        const snap = await getMessages(conversationId, { direction: 'initial', pageSize: 100 })
        if (snap.success && snap.data) {
          chatStore.setState({
            messages: snap.data.messages.map((m) => ({
              id: m.id,
              role: m.role,
              content: m.content,
              createdAt: new Date(m.createdAt).getTime(),
              model: '',
              reasoning: m.reasoning,
            })),
            error: null,
          })
        } else {
          // 快照拉取失败时至少截断本地目标消息及其后,避免与已回滚的服务端历史错位
          chatStore.getState().truncateMessagesFrom(messageId)
        }
        // 已回滚到 checkpoint,编辑后的内容作为全新用户消息追加并发送
        return sendMessage(text)
      }
      toast.warning(t('checkpointNotFound'), {
        description: t('checkpointNotFoundDesc'),
      })
    } catch (err) {
      toast.error(t('workspaceRollbackFailed'), {
        description: toUserFriendlyMessage(err),
      })
      return false
    }
  }

  try {
    const res = await editAndRerunConversation(conversationId, messageId, text)
    if (!res.success) {
      toast.error(t('editRerunFailed'), {
        description:
          res.error ||
          t('serviceUnavailable', { status: String(res.status ?? t('unknownStatus')) }),
      })
      return false
    }
  } catch (err) {
    toast.error(t('editRerunFailed'), {
      description: toUserFriendlyMessage(err),
    })
    return false
  }

  // 后端已更新内容并删除其后消息,同步前端:先更新内容,再截断该消息之后的所有消息
  chatStore.getState().editMessageContent(messageId, text)
  // 截断该用户消息之后的所有消息(该用户消息保留,regenerate 模式不重复添加用户消息)
  chatStore.getState().truncateMessagesFromAfter(messageId)
  // 复用 sendMessage(regenerate 模式):以新内容重新流式生成回复,不重复添加用户消息
  return sendMessage(text, { regenerate: true })
}

/**
 * 票64(2026-10-18 立):编辑一条 AI 消息 = 落新版本,不重跑、不截断。
 * 由 MessageList 监听 `ihui:edit-ai-message` 后调用,完整闭环:
 * 1. 调后端 POST /chat/messages/:id/edit —— 在同一版本族里插入新 sibling(原行保留)
 * 2. hydrateHistoryMessage 把服务端回写的整行转成 ChatMessage(标记/版本坐标一并对齐)
 * 3. store.mergeVersionMessage 并入内存:给族根补 siblingIndex=0 + 按族尾插入新版本
 * 与用户消息的编辑重跑(editMessageAndRerun)是两条链:AI 编辑不产生新回复,
 * 也不删后续消息 —— 只多出一个可切换的版本。
 */
export async function editAiMessageAsVersion(
  messageId: string,
  newContent: string,
  chatStore: ChatStore = useChatStore,
): Promise<boolean> {
  const ctx = getStreamRuntime(chatStore).actionCtx
  const t: ChatActionContext['t'] = ctx?.t ?? ((key: string) => key)
  const text = newContent.trim()
  if (!text) return false

  const store = chatStore.getState()
  if (store.isStreaming) return false
  const target = store.messages.find((m) => m.id === messageId)
  if (!target || target.role !== 'assistant') return false
  // 内容未变化时无需落新版本,直接关闭编辑态即可
  if (target.content === text) return true

  try {
    const res = await editAiMessageVersion(messageId, text)
    if (!res.success || !res.data) {
      toast.error(t('editFailed'), {
        description:
          res.error ||
          t('serviceUnavailable', { status: String(res.status ?? t('unknownStatus')) }),
      })
      return false
    }
    const { message, rootId, siblingIndex } = res.data
    chatStore.getState().mergeVersionMessage(hydrateHistoryMessage(message), rootId, siblingIndex)
    return true
  } catch (err) {
    toast.error(t('editFailed'), {
      description: toUserFriendlyMessage(err),
    })
    return false
  }
}

/**
 * 分支/回退(2026-08-30 立)。
 * 由 MessageList 监听 `ihui:branch-message` 后调用:
 * 1. 调后端 POST /conversations/:id/branch —— 基于目标消息之前的内容创建新会话(旧会话原样保留)
 * 2. store 切换到新会话(ai-side-panel 的 loadHistory effect 自动加载新会话消息)
 * 3. 打开 AI 面板 + 刷新会话列表 + 更新 URL(?conversationId=)便于分享/书签
 */
export async function branchMessage(
  messageId: string,
  chatStore: ChatStore = useChatStore,
): Promise<boolean> {
  const ctx = getStreamRuntime(chatStore).actionCtx
  if (!ctx) return false
  const t = ctx.t

  const store = chatStore.getState()
  const conversationId = store.conversationId
  if (!conversationId || store.isStreaming) return false

  try {
    const res = await branchConversation(conversationId, messageId)
    if (!res.success) {
      toast.error(t('createBranchFailed'), {
        description:
          res.error ||
          t('serviceUnavailable', { status: String(res.status ?? t('unknownStatus')) }),
      })
      return false
    }
    const newId = res.data.conversation.id
    // 切换到新分支会话(loadHistory effect 会加载新会话消息)
    store.setConversationId(newId)
    // 工作区按会话隔离(2026-09-04):分支会话继承源会话的工作区绑定
    const srcWs = useAiPanelStore.getState().conversationWorkspaces[conversationId] ?? null
    useAiPanelStore.getState().setActiveWorkspace(srcWs)
    // 打开面板(若当前折叠/关闭,让用户看到新分支会话)
    useAiPanelStore.getState().openPanel()
    // 刷新会话列表,让新分支出现在历史里
    ctx.queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
    // 更新 URL 便于分享/书签(?conversationId=)
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search)
      sp.set('conversationId', newId)
      ctx.router.replace(resolveDeeplinkTarget(newId), {
        scroll: false,
      })
    }
    toast.success(t('branchCreated'))
    return true
  } catch (err) {
    toast.error(t('createBranchFailed'), {
      description: toUserFriendlyMessage(err),
    })
    return false
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

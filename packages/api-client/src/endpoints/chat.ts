// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { fetchApi, fetchText, fetchRaw, aiServiceBaseUrl, fetchWithAuthRefresh } from '../client.js'
// 2026-12-18:错误体净化(网关 HTML/CF 错误页不得拼进 Error.message)
import { sanitizeHttpErrorBodyForMessage } from '../raw-error-body.js'
import { ACP_METHODS, acpMethodHeaders } from '../agent-protocol.js'

export type ChatRole = 'user' | 'assistant' | 'system'

export interface ConversationDetail {
  id: string
  userId: string
  title: string
  model: string
  systemPrompt: string | null
  metadata: unknown
  lastMessageAt: string | null
  createdAt: string
  updatedAt: string
  /** 2026-08-30 立:会话置顶标记;true=置顶(列表排最前) */
  pinned?: boolean
  /** 置顶时间(排序用);未置顶为 null/undefined */
  pinnedAt?: string | null
  /** 2026-09-05 立:会话收藏标记(POST/DELETE /api/chat/conversations/:id/favorite) */
  favorite?: boolean
  /** 会话所属分组(组织/客服路由回传;缺省表示普通会话) */
  groupId?: string | null
  /** 会话来源(web/weapp/agent 等入口标记) */
  source?: string | null
  /** 来源引用(外部渠道消息/自动化任务关联 ID) */
  sourceRef?: string | null
}

/** AI 主动提问选项(与 @ihui/types QuestionOptionPayload 结构一致) */
export interface QuestionOption {
  id: string
  label: string
  /** 选项的一句话说明(新帧可选;旧数据没有) */
  description?: string
}

/** 多题批里的单个子题(服务端 questions[] 原样形状) */
export interface QuestionSubQuestion {
  id: string
  prompt: string
  header?: string
  options: QuestionOption[]
  allowMultiple: boolean
  recommendedOptionId?: string
  recommendedReason?: string
}

/** AI 主动提问载荷(持久化到 chat_messages.metadata.pendingQuestion) */
export interface PendingQuestionPayload {
  questionId: string
  prompt: string
  options: QuestionOption[]
  allowCustom: boolean
  allowMultiple: boolean
  /** 多题批(可选):非空时前端逐题渲染,answers[] 与 questions[] 同序提交 */
  questions?: QuestionSubQuestion[]
  /** 卡片小标题(新帧可选;旧数据没有) */
  header?: string
  /** 答复截止时间(ISO 字符串或毫秒时间戳,新帧可选) */
  expiresAt?: string | number
  /** 模型推荐项 id(新帧可选;前端默认预选并显示「推荐」徽章,但不自动提交) */
  recommendedOptionId?: string
  /** 一句话推荐理由(新帧可选;与 recommendedOptionId 配套) */
  recommendedReason?: string
  /** 关联的 assistant 消息 ID(DB id),用于持久化 metadata 到该消息 */
  assistantMessageId?: string
}

/** chat_messages.metadata 的结构化类型(P2 多端同步持久化用)
 *  - pendingQuestion: 非空表示该 assistant 消息触发了提问且未回答
 *  - answeredQuestionId: 标记该提问已被回答(与 pendingQuestion: null 同时设置)
 *  - questionId + isAnswer: user 消息标记,表示这是对某提问的回答
 *  - toolCalls/terminalTasks: D24(2026-09-19 立)工具调用与终端任务持久化数组
 *    (ai-service 回调 → ai-callback 入队 → worker 落库),恢复会话/回放/审计时还原
 *  - 其他 key(model/usage/stub 等)由 ai-callback-worker 写入,保持向后兼容 */
export interface ChatMessageMetadata {
  pendingQuestion?: PendingQuestionPayload | null
  answeredQuestionId?: string
  questionId?: string
  isAnswer?: boolean
  /** D24:工具调用持久化数组(结构与 @ihui/types BaseToolCall 对齐,跨包松耦合用 Record) */
  toolCalls?: Array<Record<string, unknown>>
  /** D24:终端任务持久化数组(结构与 @ihui/types TerminalTask 对齐) */
  terminalTasks?: Array<Record<string, unknown>>
  /** planSteps(2026-09-21 立):计划快照持久化数组(结构与 @ihui/types PlanStep 对齐)。
   *  来源:ai-service plan_updated 同源快照 → /api/ai/callback → worker 浅合并落库;
   *  消费:web 历史水合映射回 message.planSteps(缺失 = 老消息,安静降级) */
  planSteps?: Array<Record<string, unknown>>
  /** 主对话文档附件元数据(2026-11-27 立,会话级文件上下文)。
   *  来源:web 在用户消息落库时把本轮 fileId/name 随 metadata 写入(只在 file 类引用);
   *  消费:网关在下一轮没有新增附件时,按 fileId 从 upload-file-registry 重新提正文,
   *  让“继续/展开刚才那份报告”仍能读原文件。缺失 = 老消息或该轮没有文件附件。 */
  attachments?: Array<{
    fileId: string
    name: string
    mimeType?: string
    size?: number
  }>
  /** permissionMode(G-165 立):这条回答生成时**服务端自己的**权限档记录。
   *  来源:ai-callback 侧按 会话 metadata.workspacePath → workspace_permissions 反查后盖章
   *  (不采信客户端自报);拼写是 wire(kebab)值,与 @ihui/types/permission-mode 同源。
   *  消费:web 历史水合映射回 message.permissionMode(徽章跨刷新/跨端可见),
   *  小程序/RN 亦按同一 key 渲染档位行 —— 缺失 = 老消息或未绑定工作区,安静降级。 */
  permissionMode?: string
  /** citations(G-166 立):这条回答**实际引用**的来源清单,服务端在流收尾时按
   *  与 SSE `citations` 事件同一个 `_collect_citations` 产出落库(同源同去重同 10 条上限)。
   *  消费:web 历史水合映射回 `ChatMessage.citations`(CitationBar),缺失 = 老消息/本轮无引用。 */
  citations?: Array<Record<string, unknown>>
  /** injections(G-166 立):这条回答**带了哪些上下文**的交代帧列表,服务端按与 SSE
   *  `injection_applied` 同一份列表落库(剥掉帧判别字 `type`)。
   *  消费:web 历史水合映射回 `ChatMessage.injections`(注入交代区),缺失安静降级。 */
  injections?: Array<Record<string, unknown>>
  /** compaction(G-166 第②步立):这条回答生成前**发生过多少上下文压缩**的统计,
   *  与 SSE `compaction` 帧同一载荷(ai-service `_compaction_payload` 单一真相源)。
   *  消费:web 历史水合映射回 `ChatMessage.compaction`(CompressionDivider),
   *  缺失 = 老消息 / 本轮未压缩也未撞上限 —— 不渲染分隔线。 */
  compaction?: {
    triggered?: boolean
    tokensBefore?: number
    tokensAfter?: number
    removedCount?: number
    usageRatio?: number
    trigger?: string
  }
  /** retryNotice(G-166 第⑥步立):这轮回答期间上游网关**换 key / 退避重试**的最终一次记账,
   *  字段与 SSE `retry_scheduled` 契约同一套(attempt / maxRetries / retryInMs / httpStatus?)。
   *  消费:web 历史水合映射回 `ChatMessage.retryNotice`(RetryNotice 条),
   *  缺失 = 老消息或本轮没重试过 —— 不渲染"重试过"的假交代。 */
  retryNotice?: { attempt: number; maxRetries: number; retryInMs: number; httpStatus?: number }
  /** usageDetail(D33 剩余类,2026-09-23 立):与 SSE `usage` 帧同源的用量明细
   *  (token 分项 + 首 token 计时 + 总耗时 + 成本 + 实际计费模型)。
   *  来源:ai-service 流收尾 → /api/ai callback persistedUsageDetailSchema(子字段宽松,
   *  部分 provider 不给 reasoningTokens / costUsd)。
   *  消费:web 历史水合按行 seed 进 store.usageByMessageId(刷新后消息底部用量徽章行仍在),
   *  缺失 = 老消息或本轮未记账。 */
  usageDetail?: {
    promptTokens?: unknown
    completionTokens?: unknown
    totalTokens?: unknown
    reasoningTokens?: unknown
    firstTokenMs?: unknown
    durationMs?: unknown
    model?: string | null
    costUsd?: unknown
  }
  /** fallback(D33 剩余类立):主模型失败切换备用模型的交代,与 SSE `fallback` 帧同源。
   *  落库保留线上 snake_case(primary_model / backup_model / reason,三字段契约必带、缺一不落);
   *  消费:web 历史水合换算为 FallbackEvent(camel)挂消息级提示行。 */
  fallback?: { primary_model: string; backup_model: string; reason: string }
  /** memoryUpdates(D33 剩余类立):本轮同步提炼出的长期记忆条目摘要数组
   *  (与 done 事件 memoryUpdates 同源,字符串数组)。
   *  消费:web 历史水合 seed 进 store.memoryUpdateNotices(MemoryNoticeBar 既有渲染位)。 */
  memoryUpdates?: string[]
  /**
   * D64⑤(2026-10-14 立):元素包历史落库 —— 随轮次持久化的结构化元素帧
   * (现值 = 子代理帧族 subagent_spawn/progress/end;种类封闭集与字段形状的
   * 唯一真相源 = `@ihui/shared/chat` 的 `element-pack-history`,本包刻意不 import 那个
   * 类型 —— 与 GetConversationHistoryParams.direction 同一处置,运行时依赖面只有
   * `@ihui/types`)。写入链路:网关透传时捕获 → chat_element_packs 暂存 →
   * ai-callback worker 原子取走归并进本键;读侧经 GET /conversations/:id/history
   * 的 serializeMessage metadata 透传原样返回。缺失 = 老消息 / 本轮无子代理帧,
   * 安静降级;端内回放请配合 shared 的 parseElementPackFrames 守卫消费。
   */
  elementPack?: { frames?: Array<Record<string, unknown>> }
  [key: string]: unknown
}

/**
 * D64⑤ 元素包帧的读取面(wire 形态镜像)。字段清单与收窄口径的唯一真相源在
 * `@ihui/shared/chat` 的 element-pack-history(kind 封闭集/phase 四值/status 二值);
 * 本包只声明消费所需的形状并做**结构级**收窄:kind 不在封闭集内的帧在出口被丢弃
 * (不冒充判过 —— 与共享层守卫同一方针,但判据本体以 shared 为准)。
 */
export interface ConversationElementPackFrame {
  kind: 'subagent_spawn' | 'subagent_progress' | 'subagent_end'
  id: string
  timestamp: string
  role?: string
  task?: string
  phase?: 'thinking' | 'tool_call' | 'tool_result' | 'output_ready'
  iteration?: number
  tool?: string
  ok?: boolean
  outputPreview?: string
  agentName?: string
  status?: 'done' | 'failed'
  failureReason?: string
}

const ELEMENT_PACK_FRAME_KINDS_SET: ReadonlySet<string> = new Set([
  'subagent_spawn',
  'subagent_progress',
  'subagent_end',
])

/**
 * 从一条消息(或裸 metadata)读回元素包帧数组。任何形态不合按空数组处理(不抛):
 * 缺失 = 老消息/无元素包;元素 kind 不在封闭集内 ⇒ 丢弃该帧(坏值不炸回放渲染)。
 * 判据与 `@ihui/shared/chat` 的 parseElementPackFrames 同方针,两处改动须同步。
 */
export function readElementPackFrames(
  input: { metadata?: ChatMessageMetadata | null } | ChatMessageMetadata | null | undefined,
): ConversationElementPackFrame[] {
  if (input === null || input === undefined) return []
  const metadata =
    'metadata' in (input as Record<string, unknown>)
      ? ((input as { metadata?: ChatMessageMetadata | null }).metadata ?? null)
      : (input as ChatMessageMetadata)
  const pack = metadata?.elementPack
  const frames = pack?.frames
  if (!Array.isArray(frames)) return []
  const out: ConversationElementPackFrame[] = []
  for (const f of frames) {
    if (typeof f !== 'object' || f === null) continue
    const o = f as Record<string, unknown>
    if (typeof o.kind !== 'string' || !ELEMENT_PACK_FRAME_KINDS_SET.has(o.kind)) continue
    if (typeof o.id !== 'string' || typeof o.timestamp !== 'string') continue
    out.push(o as unknown as ConversationElementPackFrame)
  }
  return out
}

export interface ConversationMessage {
  id: string
  conversationId: string
  role: ChatRole
  content: string
  reasoning?: string
  tokens: number | null
  metadata: ChatMessageMetadata | null
  createdAt: string
  /** 票64(2026-10-18):消息级标记与版本族坐标由服务端读面逐条盖章下发。
   *  客户端不得靠"本地存过就算钉选过"渲染 —— 刷新即失真。 */
  pinnedAt?: string | null
  bookmarkedAt?: string | null
  parentMessageId?: string | null
  siblingIndex?: number | null
}

/** 创建对话 */
export function createConversation(input: { title?: string; model?: string } = {}) {
  return fetchApi<{ conversation: ConversationDetail }>('/api/chat/conversations', {
    method: 'POST',
    headers: acpMethodHeaders(ACP_METHODS.sessionNew),
    body: JSON.stringify(input),
  })
}

/** auto 模式号池决策结果(2026-11-22 立):pool=走 /ws/relay/chat;platform=照旧上行 'auto' */
export interface AutoResolveChatResult {
  channel: 'pool' | 'platform'
  /** channel='pool' 时的号池模型 id;platform 恒 null(平台侧由 ai-service 现场解析) */
  model: string | null
  /** 命中来源:own=本人号池 / ops=运营池公开 */
  source: 'own' | 'ops' | null
}

/**
 * 聊天 auto 模式的号池决策(POST /api/chat/auto-resolve,2026-11-22 立)。
 *
 * 服务端按当前登录用户(隔离:只认本人名下可调度号池 + 运营池公开登记行)结合
 * 任务复杂度决定本轮通道。poolCandidates 传统一模型目录 GET /api/chat/models
 * 里 channel='pool' 的 id
 * 过滤剔除。失败/判不了服务端一律回 platform,前端无需特判(失效方向恒为现状)。
 */
export function autoResolveChat(
  input: {
    promptTail: string
    promptChars: number
    hasTools: boolean
    poolCandidates: string[]
  },
  opts: { timeoutMs?: number } = {},
) {
  return fetchApi<AutoResolveChatResult>('/api/chat/auto-resolve', {
    method: 'POST',
    body: JSON.stringify(input),
    // 2026-11-23(加固):决策腿在发送热路径上,必须有短预算 —— 判不了就回平台腿,
    // 绝不让「问决策」把发送拖住。默认 3000ms,略大于服务端 2s 决策预算(让服务端
    // 先到点、客户端只兜网络层),调用方仍可显式收紧。
    timeoutMs: opts.timeoutMs ?? 3_000,
  })
}

/** D176:交接文档生成结果 */
export interface RecapHandoffResult {
  summary: string | null
  nextAction: string | null
}

/** D176(2026-09-30 用户拍板立项):生成交接文档(任务回顾→移交新任务) */
export function generateRecapHandoff(input: { threadId: string; purpose?: string }) {
  return fetchApi<RecapHandoffResult>('/api/ai/chat/recap/handoff', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** D193:待决策条目(工具审批 / 权限提升请求 / 提问挂起) */
export interface PendingDecisionItem {
  id: string
  threadId: string | null
  type: 'tool_approval' | 'permissions' | 'elicitation' | string
  summary: string
  createdAt: string | null
}

/** D193(2026-09-30 用户拍板,小切口):「我的待决策」聚合查询(只读) */
export function listPendingDecisions() {
  return fetchApi<{ items: PendingDecisionItem[]; total: number }>(
    '/api/ai/chat/decisions/pending',
    { method: 'GET' },
  )
}

/**
 * D165 会话分组(2026-10-01 立)。服务端能力链已入库;UI 入口另计(见台账 D165 行的归属说明)。
 * 路径全部走 `/api/chat/conversations/groups*` 静态段,与参数路由 `/api/chat/conversations/:id`
 * 不同段数 —— 不得为省一条路由把静态段并进参数路由(那会让静态子路由被当成游客详情放行)。
 */
export interface ConversationGroup {
  id: string
  name: string
  pinned: boolean
  pinnedAt: string | null
  conversationCount: number
}

/** 移动结果:affected 是**库确认数**,missedIds 逐条点名没动成的那些。 */
export interface MoveConversationsResult {
  requested: number
  affected: number
  missedIds: string[]
  groupId: string | null
}

export function listConversationGroups() {
  return fetchApi<{ groups: ConversationGroup[] }>('/api/chat/conversations/groups')
}

/** 会话 → 分组归属表(会话列表本身的投影是既有白名单,不含 groupId,所以另给一张表)。 */
export function listConversationGroupAssignments() {
  return fetchApi<{ assignments: { conversationId: string; groupId: string | null }[] }>(
    '/api/chat/conversations/groups/assignments',
  )
}

export function createConversationGroup(name: string) {
  return fetchApi<{ group: { id: string; name: string; pinned: boolean }; reused: boolean }>(
    '/api/chat/conversations/groups',
    { method: 'POST', body: JSON.stringify({ name }) },
  )
}

/** 改名与置顶共用一条 PATCH;两者都不给时服务端拒 400,不会静默无操作。 */
export function updateConversationGroup(id: string, patch: { name?: string; pinned?: boolean }) {
  return fetchApi<{ id: string; renamed: boolean; pinned: boolean | null }>(
    `/api/chat/conversations/groups/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(patch) },
  )
}

export function deleteConversationGroup(id: string) {
  return fetchApi<{ id: string; deleted: boolean }>(
    `/api/chat/conversations/groups/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
}

/** 单条移动与批量移动是同一条出口(1..n 个 id)。groupId=null 表示移出分组、回未分组。 */
export function moveConversationsToGroup(conversationIds: string[], groupId: string | null) {
  return fetchApi<MoveConversationsResult>('/api/chat/conversations/groups/move', {
    method: 'POST',
    body: JSON.stringify({ conversationIds, groupId }),
  })
}

/** 对话列表查询参数 */
export interface ListConversationsParams {
  page?: number
  pageSize?: number
  search?: string
}

/** 对话列表响应 */
export interface ListConversationsResult {
  conversations: ConversationDetail[]
  page: number
  pageSize: number
  total: number
}

/** 获取对话列表(分页 + 按 title 搜索) */
export function listConversations(params: ListConversationsParams = {}) {
  const qs = new URLSearchParams()
  qs.set('page', String(params.page ?? 1))
  qs.set('pageSize', String(params.pageSize ?? 20))
  if (params.search) qs.set('search', params.search)
  return fetchApi<ListConversationsResult>(`/api/chat/conversations?${qs.toString()}`)
}

/** 获取对话详情 */
export function getConversation(id: string) {
  return fetchApi<{ conversation: ConversationDetail }>(
    `/api/chat/conversations/${encodeURIComponent(id)}`,
  )
}

/** 更新会话标题/模型/系统提示词/元数据/置顶状态(PATCH 增量更新) */
export function updateConversation(
  id: string,
  patch: {
    title?: string
    model?: string
    systemPrompt?: string
    metadata?: unknown
    pinned?: boolean
  },
) {
  return fetchApi<{ conversation: ConversationDetail }>(
    `/api/chat/conversations/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    },
  )
}

/** 置顶/取消置顶会话(2026-08-30 立,复用 PATCH 端点,仅透传 pinned) */
export function setConversationPinned(id: string, pinned: boolean) {
  return fetchApi<{ conversation: ConversationDetail }>(
    `/api/chat/conversations/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ pinned }),
    },
  )
}

/** 重新生成对话(2026-08-30 立;票59 2026-10-07 改 sibling 语义):后端**不再物理删除** ——
 *  目标 AI 消息保留为版本族根,返回 rootId/nextSiblingIndex;调用方随后流式生成的新回复
 *  以 (parentMessageId = rootId, siblingIndex = nextSiblingIndex) 入族(streamChat metadata
 *  透传),旧回复成为可切换的上一版。remainingCount 为旧契约保留字段(现读数=全量现存)。 */
export function regenerateConversation(conversationId: string, messageId: string) {
  return fetchApi<{
    regeneratedFrom: string
    remainingCount: number
    rootId: string
    nextSiblingIndex: number
  }>(`/api/chat/conversations/${encodeURIComponent(conversationId)}/regenerate`, {
    method: 'POST',
    body: JSON.stringify({ messageId }),
  })
}

/** 编辑重跑(2026-09-12 立,四竞品对齐 P0-1):更新目标用户消息内容并删除其后的所有消息(后端事务) */
export function editAndRerunConversation(
  conversationId: string,
  messageId: string,
  content: string,
) {
  return fetchApi<{ message: { id: string; role: string; content: string } }>(
    `/api/chat/conversations/${encodeURIComponent(conversationId)}/edit-rerun`,
    {
      method: 'POST',
      body: JSON.stringify({ messageId, content }),
    },
  )
}

/** 票64(2026-10-18 立):钉选/收藏一条消息(可撤销)。
 *  只把"本次要改的维度"放进 body —— 空 body 会被服务端拒(400),
 *  因为把两个维度都不给却执行写入,等于一次点击顺手取消了另一个没打算动的标记。
 *  返回值取服务端回写的整行,调用方以它的 pinnedAt/bookmarkedAt 为准渲染,不做乐观翻转。 */
export function setMessageFlags(input: {
  messageId: string
  pinned?: boolean
  bookmarked?: boolean
}) {
  const patch: Record<string, boolean> = {}
  if (input.pinned !== undefined) patch.pinned = input.pinned
  if (input.bookmarked !== undefined) patch.bookmarked = input.bookmarked
  return fetchApi<{ message: ConversationMessage }>(
    `/api/chat/messages/${encodeURIComponent(input.messageId)}/flags`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    },
  )
}

/** 票64(2026-10-18 立):编辑一条 AI 消息 —— 服务端不覆写原行,而是在同一版本族里
 *  落一个新 sibling(票59 存储模型)。返回值里 rootId 是族根、siblingIndex 是新版本序号;
 *  调用方据此把新行并入 store,读投影(lib/message-version-family.ts)只显示激活版本。
 *  角色不符服务端拒 400,主体不符拒 404 —— 本方法不吞错,由调用方按 res.error 上屏。 */
export function editAiMessageVersion(messageId: string, content: string) {
  return fetchApi<{ message: ConversationMessage; rootId: string; siblingIndex: number }>(
    `/api/chat/messages/${encodeURIComponent(messageId)}/edit`,
    {
      method: 'POST',
      body: JSON.stringify({ content }),
    },
  )
}

/** 会话标题自动生成(2026-09-15 立,四竞品对齐 V2 #15):
 * 首轮回复完成后由前端 fire-and-forget 调用,LLM 依据首条用户消息生成标题。
 * 仅默认标题「新对话」会被覆盖;生成失败静默返回 ok:true/updated:false,调用方无需重试。
 * 2026-11-16 扩参:strategy='conversation' 由服务端读最近消息重估(实时更新标题开关开启时,
 * 第 3 轮回复后触发一次),overwriteAuto=true 才允许覆盖既有的自动标题。 */
export function autoTitleConversation(
  conversationId: string,
  text: string,
  options?: {
    model?: string
    strategy?: 'first-turn' | 'conversation'
    overwriteAuto?: boolean
  },
) {
  return fetchApi<{ ok: boolean; title?: string; updated: boolean }>(
    `/api/chat/conversations/${encodeURIComponent(conversationId)}/auto-title`,
    {
      method: 'POST',
      body: JSON.stringify({
        text,
        model: options?.model,
        strategy: options?.strategy,
        overwriteAuto: options?.overwriteAuto,
      }),
    },
  )
}

/** 对话后续指令推荐(2026-11-14 立):
 * 基于最近几条 user/assistant 文本,由模型产出 2-4 条用户视角、可直接发送的完整指令。
 * 生成失败/超时服务端返回空数组(success:true),调用方据此不渲染建议条。 */
export function generateFollowUpSuggestions(input: {
  messages: ReadonlyArray<{ role: 'user' | 'assistant'; content: string }>
  model?: string
  signal?: AbortSignal
}) {
  const { signal, ...body } = input
  return fetchApi<{ suggestions: string[] }>('/api/chat/follow-up-suggestions', {
    method: 'POST',
    body: JSON.stringify(body),
    signal,
  })
}

/** 分支/回退(2026-08-30 立):基于指定消息之前的内容创建新会话,返回新会话 */
export function branchConversation(
  conversationId: string,
  messageId: string,
  options?: { title?: string; model?: string },
) {
  return fetchApi<{ conversation: ConversationDetail }>(
    `/api/chat/conversations/${encodeURIComponent(conversationId)}/branch`,
    {
      method: 'POST',
      body: JSON.stringify({ messageId, ...options }),
    },
  )
}

/** 获取对话消息列表(时间正序,单页最多 100 条)
 *  分页参数(2026-07-25 立):支持 page/pageSize offset 分页和 before 游标分页。
 *  - 默认加载最新页(page=1, pageSize=20)
 *  - before:游标模式,返回此 message id 之前的消息(用于滚动到顶部加载更多历史)
 *  - 返回 hasMore/nextCursor 用于前端判断是否还有更早的历史 */
export interface GetMessagesParams {
  page?: number
  pageSize?: number
  before?: string
  after?: string
  /** P1 #24 keyset 复合游标:传此值走 findMessagesCursor 模式(direction 默认 'older')。
   * 值为 base64url JSON {createdAt,id},由服务端生成、客户端透明回传,无需解析。 */
  cursor?: string
  /** 仅与 cursor 配合使用:initial=取最新 N 条;older=向前翻更早的消息 */
  direction?: 'initial' | 'older'
}

export interface GetMessagesResult {
  messages: ConversationMessage[]
  page: number
  pageSize: number
  total: number
  hasMore: boolean
  /** 旧模式为消息 id;keyset 模式为 base64url 复合游标字符串。均透明回传即可。 */
  nextCursor: string | null
}

/**
 * D35 turn 分片拉取参数(2026-09-26 立)。契约逐字取自
 * `apps/api/src/routes/chat.ts` 的 `GET /conversations/:id/history` 与其
 * `historyListSchema`:limit 是**每页 turn 数**(非消息数)∈[1,100],默认 20,
 * 越界由服务端 400 —— 本包只做传输,不夹取、不重试。
 */
export interface GetConversationHistoryParams {
  limit?: number
  /** 回放断点(base64url JSON {turnOrdinal}),由服务端生成、客户端透明回传。 */
  cursor?: string
  /**
   * newest=取最新 N turn;older=断点之前(上翻);newer=断点之后(增量续读)。
   * 字面量集合与 `@ihui/shared/chat` 的 `HistoryTurnDirection` / `HISTORY_TURN_DIRECTIONS` 同集;
   * 本包刻意不 import 那个类型 —— api-client 的运行时依赖面只有 `@ihui/types`,
   * 为一个类型引入 `@ihui/shared` 会把共享层拖进发布物依赖(见 client.ts 头注同一处置)。
   */
  direction?: 'newest' | 'older' | 'newer'
  /**
   * 差距⑤(2026-10-30 立):以该 turn 为锚取居中窗口(跳转/定位场景),
   * 映射到服务端 query `around`。与 cursor/direction 互斥由服务端裁决,本包只透传。
   */
  aroundTurnId?: string
  /** 差距⑤:锚点窗口半径(turn 数),映射到服务端 query `window`;缺省由服务端定。 */
  aroundWindow?: number
}

/** 一个 turn 分片(一轮 user→assistant 交互),messages 按 (createdAt,id) 稳定升序。 */
export interface ConversationHistoryTurn {
  turnOrdinal: number
  messages: ConversationMessage[]
}

/**
 * 断点存续性(服务端结论)。取值与 `@ihui/shared/chat` 的 `HistoryCursorState` 同集,
 * 本包**刻意不 import 那个类型**(与 `GetConversationHistoryParams.direction` 同一处置:
 * 为一个类型把 `@ihui/shared` 拖进发布物依赖不划算)。
 */
export type ConversationHistoryCursorState =
  { status: 'ok' } | { status: 'stale'; reason: 'anchor-missing' }

/**
 * D35:会话历史 turn 分片响应。投影语义(合并去重/边界判定)**不在本包实现**,
 * 一律交 `@ihui/shared/chat` 的 `history-projection` —— 本包只做传输,
 * 否则三端各拼一份时间线就是"手机上改了 web 没改"的成因(AGENTS §3)。
 */
export interface ConversationHistoryResult {
  turns: ConversationHistoryTurn[]
  limit: number
  hasMore: boolean
  nextCursor: string | null
  /** 会话投影状态透传;null = 尚未投影。本包不解释其形状。 */
  projectionState: unknown
  /**
   * 断点存续性:`status:'stale'` 时 turns=[] / nextCursor=null(服务端刻意不给半真窗口),
   * 调用方必须整段重锚。缺省 = 本次请求没带游标 / 服务端未升级 —— **不等于**"断点已被验证"。
   */
  cursorState?: ConversationHistoryCursorState | null
  /**
   * 差距⑤(2026-10-30 立):反向(更新方向)断点 —— around 居中窗口与 newer 续读时,
   * 服务端同时给出 prevCursor 供双向翻页;由服务端生成、客户端透明回传(同 nextCursor)。
   * 缺省 = 服务端未升级 / 本次响应无反向窗口。
   */
  prevCursor?: string | null
}

/** D35 turn 分片拉取 — GET /api/chat/conversations/:id/history */
export function getConversationHistory(id: string, params: GetConversationHistoryParams = {}) {
  const qs = new URLSearchParams()
  if (params.limit !== undefined) qs.set('limit', String(params.limit))
  if (params.cursor) qs.set('cursor', params.cursor)
  if (params.direction) qs.set('direction', params.direction)
  // 差距⑤(2026-10-30 立):锚点窗口透传 —— 服务端 query 名是 around/window,
  // 客户端参数名带 TurnId/Window 后缀避免与既有 cursor/limit 语义撞名。
  if (params.aroundTurnId) qs.set('around', params.aroundTurnId)
  if (params.aroundWindow !== undefined) qs.set('window', String(params.aroundWindow))
  return fetchApi<ConversationHistoryResult>(
    `/api/chat/conversations/${encodeURIComponent(id)}/history?${qs.toString()}`,
  )
}

export function getMessages(id: string, params: GetMessagesParams = {}) {
  const qs = new URLSearchParams()
  qs.set('page', String(params.page ?? 1))
  qs.set('pageSize', String(params.pageSize ?? 20))
  if (params.before) qs.set('before', params.before)
  if (params.after) qs.set('after', params.after)
  // P1 #24(2026-09-16):keyset 复合游标透传
  if (params.cursor) qs.set('cursor', params.cursor)
  if (params.direction) qs.set('direction', params.direction)
  return fetchApi<GetMessagesResult>(
    `/api/chat/conversations/${encodeURIComponent(id)}/messages?${qs.toString()}`,
  )
}

/**
 * D35(2026-10-31 立):单条消息完整 metadata 的懒取出口。
 *
 * 消息列表(`getMessages` / `GET …/messages`)只回九类过程信息的摘要
 * (`@ihui/shared/chat` 的 `ChatMetadataKindSummary` 信封);展开位需要全文时
 * 按 (conversationId, messageId) 取这一条 —— 一次一条,不批量,避免把懒取做成
 * 列表读面的第二个全量副本。
 */
export interface MessageMetadataResult {
  messageId: string
  /** 完整 metadata;null = 该消息确实没有 metadata(不是"服务端没给")。 */
  metadata: ChatMessageMetadata | null
}

export function getMessageMetadata(conversationId: string, messageId: string) {
  return fetchApi<MessageMetadataResult>(
    `/api/chat/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}/metadata`,
  )
}

/** 持久化一条消息
 *  P2 多端同步:metadata 参数用于标记 questionId/isAnswer(用户回答)或其他业务元数据 */
export function sendMessage(
  id: string,
  content: string,
  role: ChatRole = 'user',
  metadata?: ChatMessageMetadata,
  reasoning?: string,
  /** 可选:端侧占位消息 id(号池收尾补写用;不传 = DB 生成,存量行为不变) */
  messageId?: string,
) {
  return fetchApi<{ message: ConversationMessage }>(
    `/api/chat/conversations/${encodeURIComponent(id)}/messages`,
    {
      method: 'POST',
      headers: acpMethodHeaders(ACP_METHODS.sessionPrompt),
      body: JSON.stringify({
        content,
        role,
        metadata,
        reasoning,
        ...(messageId ? { id: messageId } : {}),
      }),
    },
  )
}

/** 持久化 AI 主动提问挂起状态 + WS 广播到多端
 *  前端收到 SSE question 事件时调用,把 pendingQuestion 写入 chat_conversations.metadata
 *  其他端通过 WS ai_question 事件收到后弹窗,实现多端同步
 *
 *  设计说明:不传 assistantMessageId,因为前端 onQuestion 时 assistantMessageId 是前端 UUID(占位),
 *  DB id 要等 ai-callback 完成后才落地。用 conversation.metadata(对话级挂起状态)更合适。 */
export function persistQuestion(input: {
  conversationId: string
  questionId: string
  prompt: string
  options: QuestionOption[]
  allowCustom: boolean
  allowMultiple: boolean
  /** 以下为 2026-12-13 扩展:旧服务端按未知键忽略,新服务端写入 metadata 并随 WS 广播 */
  header?: string
  expiresAt?: string | number
  recommendedOptionId?: string
  recommendedReason?: string
  /** 多题批(可选):与 SSE question 帧同形,服务端原样落 metadata 并广播 */
  questions?: QuestionSubQuestion[]
}) {
  return fetchApi<{ ok: boolean; persisted: boolean }>('/api/ai/chat/questions', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 删除对话（级联删除消息） */
export function deleteConversation(id: string) {
  return fetchApi<{ deleted: boolean }>(`/api/chat/conversations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

/** 批量操作对话 action 类型(2026-07-31 立,对话历史批量删除/收藏/归档) */
export type BatchConversationAction = 'delete' | 'favorite' | 'unfavorite' | 'archive' | 'unarchive'

/** 收藏会话(幂等;已收藏 200,新建 201)— POST /api/chat/conversations/:id/favorite */
export function favoriteConversation(id: string) {
  return fetchApi<{ favorited: boolean; created: boolean }>(
    `/api/chat/conversations/${encodeURIComponent(id)}/favorite`,
    { method: 'POST' },
  )
}

/** 取消收藏会话(幂等)— DELETE /api/chat/conversations/:id/favorite */
export function unfavoriteConversation(id: string) {
  return fetchApi<{ favorited: boolean }>(
    `/api/chat/conversations/${encodeURIComponent(id)}/favorite`,
    { method: 'DELETE' },
  )
}

export interface BatchOperateResult {
  action: BatchConversationAction
  affected: number
}

/** 批量操作对话(删除/收藏/取消收藏/归档/取消归档)
 *  用户归属校验由后端 userId + inArray(ids) 一次过滤,防越权
 *  单次最多 100 个 ids */
export function batchOperateConversations(action: BatchConversationAction, ids: string[]) {
  return fetchApi<BatchOperateResult>('/api/chat/conversations/batch', {
    method: 'POST',
    body: JSON.stringify({ action, ids }),
  })
}

/** 清空对话消息（保留对话本身） */
export function clearMessages(id: string) {
  return fetchApi<{ cleared: boolean }>(`/api/chat/conversations/${encodeURIComponent(id)}/clear`, {
    method: 'POST',
  })
}

/** 归档对话 */
export function archiveConversation(id: string) {
  return fetchApi<ConversationDetail>(`/api/chat/conversations/${encodeURIComponent(id)}/archive`, {
    method: 'POST',
  })
}

/** 取消归档对话 */
export function unarchiveConversation(id: string) {
  return fetchApi<ConversationDetail>(`/api/chat/conversations/${encodeURIComponent(id)}/archive`, {
    method: 'DELETE',
  })
}

/** 导出对话为纯文本（txt/md） */
export function exportConversation(id: string, format: 'txt' | 'md' = 'md'): Promise<string> {
  return fetchText(`/api/chat/conversations/${encodeURIComponent(id)}/export?format=${format}`)
}

/** 导出会话 ZIP（服务端二进制;含 conversation.md / messages.json / manifest.json） */
export function exportConversationZip(id: string): Promise<Blob> {
  return fetchRaw(`/api/chat/conversations/${encodeURIComponent(id)}/export/zip`)
}

/** 压缩归档列表项("归档记忆" 2026-09-01 立;列表不含 messages 大字段) */
export interface CompactionArchiveItem {
  id: string
  conversationId: string
  messageCount: number
  coveredChars: number | null
  createdAt: string
}

/** 压缩归档详情(含被压缩的原始消息数组,结构与 replaceMessages 持久化消息一致) */
export interface CompactionArchiveMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  [key: string]: unknown
}

export interface CompactionArchiveDetail extends CompactionArchiveItem {
  messages: CompactionArchiveMessage[]
}

/** 获取对话的压缩归档列表(压缩前的原始消息存档,按时间倒序) */
export function listCompactionArchives(conversationId: string) {
  return fetchApi<{ archives: CompactionArchiveItem[] }>(
    `/api/chat/conversations/${encodeURIComponent(conversationId)}/archives`,
  )
}

/** 获取单条压缩归档详情(含被压缩的原始消息) */
export function getCompactionArchive(conversationId: string, archiveId: string) {
  return fetchApi<{ archive: CompactionArchiveDetail }>(
    `/api/chat/conversations/${encodeURIComponent(conversationId)}/archives/${encodeURIComponent(archiveId)}`,
  )
}

/** 压缩对话历史至目标字符数 */
export function compressConversation(id: string, targetChars: 200000 | 1000000) {
  return fetchApi<{
    content: string
    model: string
    usage: Record<string, unknown>
    originalChars: number
    compressedChars: number
  }>(`/api/chat/conversations/${encodeURIComponent(id)}/compress`, {
    method: 'POST',
    body: JSON.stringify({ targetChars }),
  })
}

/** POST /api/chat/compact 手动压缩响应(与后端契约一致,2026-09-02 立) */
export interface CompactConversationResult {
  compressed: boolean
  /** compressed=false 时的原因:too_few_messages(消息太少) / incompressible(无可压缩空间) */
  reason?: 'too_few_messages' | 'incompressible'
  originalTokens: number
  compressedTokens: number
  removedCount: number
  /** 压缩触发方式(手动压缩伪造阈值后由共享包给出,如 'ratio'/'truncated'/'none'/'incompressible') */
  trigger?: string
}

/** 手动压缩对话上下文(对齐 CLI /compact):无视 88% 自动压缩阈值立即压缩,语义摘要 + 归档落库 */
export function compactConversation(conversationId: string) {
  return fetchApi<CompactConversationResult>('/api/chat/compact', {
    method: 'POST',
    body: JSON.stringify({ conversationId }),
  })
}

/** Steer(中途引导)入队结果:ai-service 原样转发的 ok/queued 计数 */
export interface SteerChatStreamResult {
  ok: boolean
  /** 入队后队列长度(仅 ok=true 时有意义) */
  queued?: number
  /** 条目类型轴(G-815975):guide=可 inline;control=不可 inline */
  kind?: string
  /** 撤回凭据(差距③ 2026-10-30 additive 回传):withdrawSteer 按它匹配未消费条目 */
  queuedAt?: string
}

/**
 * Steer(中途引导,2026-09-19 立):流式 AI 对话期间立即引导,不打断当前工具执行。
 *
 * 前端闪电按钮触发 → 网关凭 conversationId+messageId(replayKey)在 SSE 流注册表
 * 找回 upstreamSessionId → 转发 ai-service POST /llm/complete/stream/{session_id}/steer
 * → tool loop 每轮 LLM 调用前 drain 注入 messages,注入时经 SSE steer 事件回执。
 *
 * 与 Enter 的 FIFO 排队互不影响:本端点仅由闪电按钮显式触发。
 */
export function steerChatStream(input: {
  conversationId: string
  messageId: string
  text: string
}) {
  // 2026-09-19 修正:网关 aiChatStreamRoutes 插件 prefix=/api/ai,端点实际注册于
  // /api/ai/chat/steer(与 use-chat.ts 的 /api/ai/chat/abort 同前缀),此前写
  // /api/chat/steer 会 404(normalizeUrl 对 /api/ 开头路径原样透传,不重写)。
  return fetchApi<SteerChatStreamResult>('/api/ai/chat/steer', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 差距③ Phase1(2026-10-30 立):steer 撤回结果三档 —— 撤回成功 / 已被注入(不可撤) / 未找到 */
export interface WithdrawSteerResult {
  ok: boolean
  status: 'withdrawn' | 'already_injected' | 'not_found'
}

/**
 * Steer 撤回(差距③ Phase1,2026-10-30 立):闪电注入尚未被 tool loop drain 时撤回。
 *
 * 凭 conversationId+messageId+queuedAt 三元组定位队列项;已被注入的返回
 * already_injected(不硬撤),不在队列的返回 not_found。路径前缀坑位同
 * steerChatStream:网关插件 prefix=/api/ai,实际注册于 /api/ai/chat/steer/withdraw。
 */
export function withdrawSteer(input: {
  conversationId: string
  messageId: string
  queuedAt: string
}) {
  return fetchApi<WithdrawSteerResult>('/api/ai/chat/steer/withdraw', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 差距③(2026-10-30 立):steer 队列重排结果 —— orderApplied 为上游实际生效顺序
 *  (已 drain 条目被竞态豁免,不在其列);422(覆盖不符)走 ApiResult 失败信封。 */
export interface ReorderSteerQueueResult {
  ok: boolean
  /** 重排后队列长度(仅 ok=true 时有意义) */
  queued?: number
  /** 实际生效的 queuedAt 序列(回报竞态豁免后的结果) */
  orderApplied?: string[]
}

/**
 * Steer 队列重排(差距③ mutateQueue,2026-10-30 立):重排运行中流 steer 队列的
 * 未消费条目。
 *
 * order = 目标 queuedAt 序列(本地 queued 条目视图);上游精确校验覆盖,期间被
 * tool loop drain 的条目凭留痕豁免并回报 orderApplied。422(覆盖不符)⇒ 调用方
 * 必须回滚本地乐观顺序。路径前缀坑位同 withdrawSteer:/api/ai/chat/steer/reorder。
 */
export function reorderSteerQueue(input: {
  conversationId: string
  messageId: string
  order: string[]
}) {
  return fetchApi<ReorderSteerQueueResult>('/api/ai/chat/steer/reorder', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/**
 * AI 对话选项(跨端共享,从 miniapp-taro 下沉)
 *
 * 用于 POST /ai/chat 和 POST /ai/chat/stream 的可选参数。
 */
export interface ChatOptions {
  /** 模型 ID(优先使用,与 AI-service LLMCompleteRequest 对齐) */
  model?: string
  /** 向后兼容 alias,优先级低于 model */
  modelId?: string
  agentId?: string
  materialContent?: string
  /** 模型上下文窗口大小(tokens),达 88% 阈值自动压缩(跨端统一)。
   * 由调用方调 getModelContextCapacity(model) 取得,后端不传则不压缩。 */
  contextLimit?: number
}

/**
 * AI 对话结果(跨端共享,从 miniapp-taro 下沉)
 *
 * 用于 POST /ai/chat 的响应类型。
 */
export interface ChatResult {
  reply: string
  sessionId: string
  reasoning?: string
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// ============================================================================
// 消息点赞/点踩(D49①,2026-09-23):右键菜单评价落库,一人一消息一票,改票覆盖
// ============================================================================

export type MessageRating = 'like' | 'dislike'

export interface RateChatMessageResult {
  rated: boolean
  rating: MessageRating
}

export async function rateChatMessage(input: {
  messageId: string
  rating: MessageRating
}): Promise<RateChatMessageResult> {
  const res = await fetchApi<RateChatMessageResult>('/api/chat/messages/feedback', {
    method: 'POST',
    body: JSON.stringify({ messageId: input.messageId, rating: input.rating }),
  })
  if (!res.success) throw new Error(res.error ?? '反馈提交失败')
  return res.data
}

// ============================================================================
// D158(2026-09-28):命令放行规则管理出口(审批第四档「批准并生成放行规则」配套)
//
// 直连 ai-service(GET/DELETE /llm/approval-grants),与 postToolApprovalResponse 同
// 一条 ai-service 通道;不走网关 fetchApi —— 网关没有这两条代理,按本仓既有直连
// 通道口径(aiServiceBaseUrl + Bearer token,cookie 兜底)走。
// ============================================================================

/** 一条前缀放行规则(GET /llm/approval-grants 的行形态,字段 camelCase) */
export interface ApprovalGrant {
  /** 规范化存储键(\x1f 连接,原样返回,供 DELETE 精确撤销) */
  cacheKey: string
  /** 可读前缀(git push 形态,服务端已把 \x1f 还原为空格) */
  prefix: string
  /** 前缀 token 数(1..4,登记时 argv[:N] 的 N) */
  tokenCount: number
  /** 规则类型(当前恒 exec_prefix) */
  kind: string
  /** 生效 scope 集合(['always'] / ['session'] / 两者) */
  scopes: string[]
  /** 创建时间(ISO 字符串;同键多行取最早) */
  createdAt: string | null
  /** 过期时间(ISO 字符串;null = 永不过期的历史行) */
  expiresAt: string | null
}

/** 列出未过期的命令前缀放行规则;服务端异常时抛错(面板展示失败态,不静默空列表)。 */
export async function listApprovalGrants(): Promise<ApprovalGrant[]> {
  // 2026-10-26:凭据注入 + 401 续期重放走包内唯一裸 fetch 出口(判序不在本文件重复一份)
  const resp = await fetchWithAuthRefresh(`${aiServiceBaseUrl()}/llm/approval-grants`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
    // cookie 兜底(与 streamChat 同口径):ai-service 中间件读 HttpOnly auth_token
    credentials: 'include',
  })
  if (!resp.ok) {
    const detail = sanitizeHttpErrorBodyForMessage(await resp.text().catch(() => ''), resp.status)
    throw new Error(
      `listApprovalGrants failed: HTTP ${resp.status}${detail ? `: ${detail.slice(0, 200)}` : ''}`,
    )
  }
  const data = (await resp.json().catch(() => null)) as { ok?: boolean; grants?: unknown } | null
  if (!data || data.ok !== true || !Array.isArray(data.grants)) {
    throw new Error('listApprovalGrants failed: invalid response shape')
  }
  // 形状收窄:逐条校验必需字段,脏行丢弃而非整列表报废
  return data.grants.filter(
    (g): g is ApprovalGrant =>
      typeof g === 'object' &&
      g !== null &&
      typeof (g as ApprovalGrant).cacheKey === 'string' &&
      typeof (g as ApprovalGrant).prefix === 'string',
  )
}

/** 撤销一条放行规则(cache_key + kind 精确删,服务端幂等);kind 缺省 exec_prefix。 */
export async function revokeApprovalGrant(cacheKey: string, kind = 'exec_prefix'): Promise<void> {
  if (!cacheKey) throw new Error('revokeApprovalGrant: cacheKey required')
  const qs = new URLSearchParams({ cache_key: cacheKey, kind })
  // 2026-10-26:同 listApprovalGrants —— 走包内唯一裸 fetch 出口。
  // DELETE 已由服务端保证幂等(精确键删),401 续期后重放一次不会"删两遍"。
  const resp = await fetchWithAuthRefresh(
    `${aiServiceBaseUrl()}/llm/approval-grants?${qs.toString()}`,
    {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
    },
  )
  if (!resp.ok) {
    const detail = sanitizeHttpErrorBodyForMessage(await resp.text().catch(() => ''), resp.status)
    throw new Error(
      `revokeApprovalGrant failed: HTTP ${resp.status}${detail ? `: ${detail.slice(0, 200)}` : ''}`,
    )
  }
}

/* ───────────────────────── agent 终端屏幕(只读读回) ─────────────────────────
 * 2026-11-21 立:ai-service 的 `interactive_terminal` 是**模型侧**真 PTY,此前只有
 * `terminal-input`(人类→程序)一条上行通道,模型开出来的终端在网页上完全看不见。
 * 这两条是它的只读读回面(列表 + 一块屏),供面板画"模型此刻看到的屏"。
 *
 * 刻意**只读**:本层不提供任何写入口 —— 人类键入仍走既有 `terminal-input` 待决项通道
 * (那条通道带审批/超时语义),在这里开一条"直接写"的口等于绕过它。
 */

/** agent 终端会话的元数据(不含屏面内容 —— 屏面在 `getTerminalFace` 单取)。 */
export interface AgentTerminalInfo {
  terminal_id: string
  command: string
  cwd: string
  cols: number
  rows: number
  running: boolean
  exit_code: number | null
  backend: string
  alt_screen?: boolean
  title?: string
  created_ts?: number
}

/** 屏面上的一条超链接(OSC 8)。`text` 与 `url` **必须一起展示**:两者可完全不同(钓鱼面)。 */
export interface AgentTerminalLink {
  url: string
  text: string
  line_no: number
  scheme: string
}

/** `prompt` 子块:程序现在在等谁(shell 集成没开时 `prompt_state` 恒 `unknown`)。 */
export interface AgentTerminalPrompt {
  at_prompt: boolean
  prompt_state: 'unknown' | 'prompt' | 'input' | 'running' | 'done'
  shell_integration: boolean
  command_count: number
  last_command_exit: number | null
  cwd: string
  cwd_source: 'reported' | 'session'
  running: boolean
  alt_screen: boolean
}

/** 一块终端的**屏面**(网格 + 光标 + 提示符 + 链接,服务端 `terminal_face` 一次聚合)。 */
export interface AgentTerminalFace {
  terminal_id: string
  cols: number
  rows: number
  /** 光标所在行(1 起) */
  row: number
  /** 光标所在列(1 起) */
  col: number
  /** 光标停在末格且下一字符要折行(xterm 边界态,不能当"还没到头"算) */
  pending_wrap: boolean
  visible: boolean
  alt_screen: boolean
  /** 光标所在那一行的文本 */
  line: string
  /** 整屏按行;行内空白保留、右侧空白裁掉 */
  screen: string[]
  screen_lines: number
  dropped_chunks: number
  prompt: AgentTerminalPrompt | null
  links_ok: boolean
  links: AgentTerminalLink[]
  link_count: number
  link_total: number
  link_truncated: boolean
  running: boolean
  exit_code: number | null
  title: string
  bell_count: number
}

/**
 * 列出本会话里 agent 开的终端。
 *
 * 归属只认令牌主体 + 会话 id(服务端判定),本函数不发送任何用户身份字段。
 * 失败抛错:面板要能显示"取不到",而不是把失败画成空列表(那会被读成"没有终端")。
 */
export async function listAgentTerminals(sessionId: string): Promise<AgentTerminalInfo[]> {
  if (!sessionId) throw new Error('listAgentTerminals: sessionId required')
  const resp = await fetchWithAuthRefresh(
    `${aiServiceBaseUrl()}/llm/complete/stream/${encodeURIComponent(sessionId)}/terminals`,
    { method: 'GET', headers: { 'Content-Type': 'application/json' }, credentials: 'include' },
  )
  if (!resp.ok) {
    const detail = sanitizeHttpErrorBodyForMessage(await resp.text().catch(() => ''), resp.status)
    throw new Error(
      `listAgentTerminals failed: HTTP ${resp.status}${detail ? `: ${detail.slice(0, 200)}` : ''}`,
    )
  }
  const data = (await resp.json().catch(() => null)) as { ok?: boolean; terminals?: unknown } | null
  if (!data || data.ok !== true || !Array.isArray(data.terminals)) {
    throw new Error('listAgentTerminals failed: invalid response shape')
  }
  // 形状收窄:脏行丢弃而非整列表报废(与 listApprovalGrants 同一条纪律)
  return data.terminals.filter(
    (t): t is AgentTerminalInfo =>
      typeof t === 'object' &&
      t !== null &&
      typeof (t as AgentTerminalInfo).terminal_id === 'string' &&
      typeof (t as AgentTerminalInfo).command === 'string',
  )
}

/**
 * 取一块终端的屏面。`maxLinks` 只影响链接条数(屏面永远整块回)。
 *
 * 两种失败**必须分开**:`notFound`(越权/不存在,服务端刻意同形)与 `error`
 * (如"该会话没有屏幕网格")。把后者读成"没这块终端"会让面板反复重新列表。
 */
export async function getAgentTerminalFace(
  sessionId: string,
  terminalId: string,
  options: { maxLinks?: number; signal?: AbortSignal } = {},
): Promise<
  { ok: true; face: AgentTerminalFace } | { ok: false; notFound: boolean; error: string }
> {
  if (!sessionId || !terminalId) throw new Error('getAgentTerminalFace: ids required')
  const qs = options.maxLinks ? `?max_links=${encodeURIComponent(String(options.maxLinks))}` : ''
  const resp = await fetchWithAuthRefresh(
    `${aiServiceBaseUrl()}/llm/complete/stream/${encodeURIComponent(sessionId)}/terminals/${encodeURIComponent(terminalId)}/face${qs}`,
    {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      signal: options.signal,
    },
  )
  if (!resp.ok) {
    const detail = sanitizeHttpErrorBodyForMessage(await resp.text().catch(() => ''), resp.status)
    throw new Error(
      `getAgentTerminalFace failed: HTTP ${resp.status}${detail ? `: ${detail.slice(0, 200)}` : ''}`,
    )
  }
  const data = (await resp.json().catch(() => null)) as
    ({ ok?: boolean; error?: string; errorCode?: string } & Partial<AgentTerminalFace>) | null
  if (!data) throw new Error('getAgentTerminalFace failed: invalid response shape')
  if (data.ok === true) return { ok: true, face: data as AgentTerminalFace }
  const error = typeof data.error === 'string' ? data.error : 'terminal face unavailable'
  return { ok: false, notFound: error === 'terminal not found', error }
}

/** 会话输入草稿(I-03,2026-11-27):同一账号三端共享的待发送文本。 */
export interface ChatDraft {
  text: string
  attachments?: unknown[]
  updatedAt: string | null
  source: 'web' | 'rn' | 'miniapp' | null
}

export interface ChatDraftKey {
  conversationId?: string
  /** 非会话桶(如 'new');优先于 conversationId,供多窗格等自定 key 使用。 */
  draftKey?: string
}

function chatDraftQuery(input: ChatDraftKey): string {
  const qs = new URLSearchParams()
  if (input.conversationId) qs.set('conversationId', input.conversationId)
  if (input.draftKey) qs.set('draftKey', input.draftKey)
  const s = qs.toString()
  return s ? `?${s}` : ''
}

/** 读取会话草稿;未登录/无草稿返回空草稿。 */
export async function getChatDraft(input: ChatDraftKey) {
  return fetchApi<{ draft: ChatDraft }>(`/api/chat/drafts${chatDraftQuery(input)}`, {
    method: 'GET',
  })
}

/** 保存会话草稿;正文与附件都为空时服务端删除该桶。 */
export async function saveChatDraft(
  input: ChatDraftKey & { text: string; attachments?: unknown[]; source?: ChatDraft['source'] },
) {
  return fetchApi<{ draft: ChatDraft }>('/api/chat/drafts', {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

/** 清空会话草稿。 */
export async function clearChatDraft(input: ChatDraftKey) {
  return fetchApi<{ draft: ChatDraft }>(`/api/chat/drafts${chatDraftQuery(input)}`, {
    method: 'DELETE',
  })
}

/** 跨设备接力凭证（10 分钟一次性，服务端不落库） */
export interface ChatSessionHandoff {
  token: string
  expiresAt: number
  deepLink: string
  /** Web 端兑换页;服务端已返回,移动端分享文案会用到(2026-12-06 补齐类型)。 */
  webLink?: string
  miniappPath: string
}

/** 为当前会话签发接力凭证。 */
export async function createChatSessionHandoff(conversationId: string) {
  return fetchApi<ChatSessionHandoff>('/api/chat/session/handoff/create', {
    method: 'POST',
    body: JSON.stringify({ conversationId }),
  })
}

/** 在另一台设备兑换接力凭证，拿回会话 id 与标题。 */
export async function redeemChatSessionHandoff(token: string) {
  return fetchApi<{ conversationId: string; title: string | null; lastMessageAt: string | null }>(
    '/api/chat/session/handoff/redeem',
    {
      method: 'POST',
      body: JSON.stringify({ token }),
    },
  )
}

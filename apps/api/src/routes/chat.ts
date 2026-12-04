// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { randomUUID } from 'node:crypto'
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { and, eq, inArray } from 'drizzle-orm'
// D153(2026-09-29 立):会话元数据变更的 per-user 下行广播。
// 事件形态与构造的唯一出口在 @ihui/types(三个消费面共用一份描述),
// 路由内不得手拼 `{event,data}` 字面量,也不得把"哪些字段真的变了"照抄请求体键名。
import {
  conversationCreatedEvent,
  conversationUpdatedEvent,
  isChatSyncRole,
  type ConversationMetaField,
  type ChatSyncMessageSnapshot,
} from '@ihui/types'
import {
  compressContextIfNeeded,
  estimateMessagesTokens,
  type ChatMessage,
} from '@ihui/context-compaction'
import { authenticate, checkAuthOrInternalService } from '../plugins/auth.js'
import { logAction } from '../services/audit-service.js'
import { db } from '../db/index.js'
import {
  backflowMiniappPatch,
  backflowMiniappPatchMany,
  backflowMiniappRemove,
  collectMiniappRefs,
  removeMiniappHistoryRows,
} from './conversation-miniapp-backflow.js'
import { dedupeIds, batchWriteOutcome } from '../utils/batch-outcome.js'
// 批量操作的"哪些 id 根本没被写"对账需要直接按 (userId, ids) 查一次归属(见 POST /conversations/batch)
import { chatConversations, agentChatHistory } from '@ihui/database'
import {
  createConversationGroup,
  deleteConversationGroup,
  listConversationGroupIds,
  listConversationGroups,
  moveConversationsToGroup,
  renameConversationGroup,
  setConversationGroupPinned,
} from '../db/chat-group-queries.js'
import {
  createConversation,
  findConversationsByUser,
  findConversationById,
  updateConversation,
  deleteConversation,
  deleteConversationsBatch,
  listConversationIdsForUser,
  deleteAllConversations,
  favoriteConversationsBatch,
  unfavoriteConversationsBatch,
  setConversationsArchivedBatch,
  findMessages,
  createMessage,
  findMessageById,
  deleteMessage,
  clearMessages,
  favoriteConversation,
  unfavoriteConversation,
  rateChatMessage,
  // 2026-10-28(读完回):评分读面 + 撤销 —— 与 rateChatMessage 同一张表,同一把归属尺子
  listMessageFeedbackRatings,
  clearChatMessageRating,
  type MessageRating,
  findFavoriteConversations,
  archiveConversation,
  unarchiveConversation,
  findMessagesForExport,
  findMessagesCursor,
  encodeMessageCursor,
  decodeMessageCursor,
  findHistoryTurnPage,
  findHistoryTurnWindow,
  encodeHistoryCursor,
  decodeHistoryCursor,
  findMessagesForShare,
  saveCompressedContext,
  setConversationShareToken,
  findConversationByShareToken,
  removeConversationShareToken,
  regenerateConversationMessages,
  setMessageFlags,
  editAiMessageAsVersion,
  MessageEditRejectedError,
  editMessageAndTruncateAfter,
  branchConversationFrom,
  ForkIdempotencyConflictError,
  ForkSourceRejectedError,
  replaceMessages,
  updateConversationTitle,
  patchConversationMetadata,
  findRecentMessagesForTitle,
} from '../db/chat-queries.js'
// D125 另批收口(2026-10-23):写锁地板门控判据(纯函数,不触库;锁读写面在 chat-collab 路由)
import { readCollabLock, resolveFloorGate } from '../db/chat-collab-write-queries.js'
// B02 第三切片(2026-10-25):resync 权威快照读(内容 + rev 同库同读,契约 §7 第 3 项)
import { findChatSyncSnapshot } from '../db/chat-sync-rev-queries.js'
import { success, error } from '../utils/response.js'
import { collectPersistedAttachments } from '../services/chat-attachment-context.js'
// 2026-11-23:标题纯文本净化的唯一实现在共享层(与入库/显示同源),本文件不重写规则
import { plainTitleText } from '@ihui/shared'
import { estimateTokens } from '@ihui/shared/utils/token-estimate'
// D35(2026-10-31):metadata 九类只回摘要 —— 投影判据的唯一实现在 @ihui/shared/chat
// (九类清单 + 信封形态都在那里),本文件不重写一份键表。
import {
  projectChatMetadataSummary,
  buildConversationExportManifestJson,
  buildConversationMarkdown,
  buildConversationMessagesJson,
  normalizeExportToolCalls,
  sanitizeExportTitle,
  type ConversationExportMessage,
} from '@ihui/shared/chat'
// 会话日志 ZIP 导出(2026-11-14):store 模式零依赖容器,条目名/CRC/中央目录由单测钉死
import { buildZipStore } from '../lib/chat/zip-store.js'
import { resolveDefaultChatModel } from '../utils/retired-providers.js'
import { findAgentByAgentId, findAgentByBotId } from '../db/agents-queries.js'
import {
  DEFAULT_MAX_COMPLETION_TOKENS,
  ensureLlmPointsBalance,
  readMaxCompletionTokens,
  reserveLlmPoints,
  settleLlmPointsUsage,
} from '../services/ai-points-billing.js'
import { estimateTokens } from '../services/context-manager-service.js'
import { generateSemanticSummary, getCachedSemanticSummary } from '../utils/semantic-summary.js'
import {
  generateConversationTitle,
  DEFAULT_CONVERSATION_TITLE,
  TITLE_STRATEGIES,
  TITLE_CONTEXT_MESSAGES,
  buildConversationTranscript,
} from '../utils/conversation-title.js'
import { generateFollowUpSuggestions } from '../utils/follow-up-suggestions.js'
import {
  listMessageArchives,
  findMessageArchive,
  persistMessageArchive,
} from '../utils/conversation-archive.js'
import { aiServiceFetch, aiServiceFetchStream } from '../utils/ai-service-fetch.js'
import { releasePointsHold } from '../services/points-service.js'
import {
  USER_PREFERENCE_GROUPS,
  findUserPreferences,
  upsertUserPreference,
} from '../db/user-preferences-queries.js'

// 压缩调用兜底模型(2026-09-12 去硬编码):优先取请求上下文的对话模型,
// 其次经 utils/retired-providers.ts 的唯一解析入口取(与 utils/semantic-summary.ts /
// services/crew-llm-adapter.ts 同源):.env LITELLM_MODEL → 非退役的末位兜底链。
// 2026-10-26 stepfun 永久退役 ⇒ 本入口不得再解析出退役档(故不再直接读 env)。
const FALLBACK_MODEL = resolveDefaultChatModel()

// F-298:上游错误原文只许进服务端日志,不得回传客户端(可能含 provider 账号/组织/
// 内部地址/DB 约束文本)。截断上限取 512 —— 与 api-logger 对 path 的截断同一量级:
// 足以看清 upstream 错误码与 request-id,又不把整页 HTML 错误页/大响应灌进日志。
const UPSTREAM_LOG_BODY_LIMIT = 512
const COMPRESS_FAILED_MESSAGE = '对话压缩失败,请稍后重试'
const COMPRESS_UPSTREAM_ERROR_CODE = 'COMPRESS_UPSTREAM_ERROR'

function truncateUpstreamLogBody(text: string): string {
  return text.length > UPSTREAM_LOG_BODY_LIMIT
    ? `${text.slice(0, UPSTREAM_LOG_BODY_LIMIT)}…(truncated, total ${text.length} chars)`
    : text
}

// =============================================================================
// Agent conversation_id 自动管理（迁移自 agent_zhs_py/api/chat.py）
// =============================================================================

// 2026-11-28 完全弃用 Agent 后，/agent/stream 的本地会话历史（进程内，按 user+bot 分槽）。
const agentHttpHistories = new Map<string, Array<{ role: 'user' | 'assistant'; content: string }>>()

const agentStreamSchema = z.object({
  botId: z.string().min(1),
  userId: z.string().min(1),
  query: z.string().min(1),
  conversationId: z.string().optional().default(''),
})
import { buildResponseSchema, paginationQuerySchema } from '../utils/api-schemas.js'

// =============================================================================
// Zod schemas
// =============================================================================

const createConversationSchema = z.object({
  title: z.string().max(255).optional(),
  model: z.string().max(64).optional(),
  systemPrompt: z.string().optional(),
  metadata: z.unknown().optional(),
  // 小程序历史行的 uuid;source 由 x-client-platform 头决定,不允许客户端自报来源端。
  sourceRef: z.string().max(64).optional(),
})

const updateConversationSchema = z.object({
  // 2026-11-23:标题拒绝纯空白 —— 原来只卡长度,`title: ""` 能落库,侧栏立刻出现一条
  // 没有名字的会话,且 auto-title 只覆盖「新对话」,这条空名会永久留在列表里。
  title: z
    .string()
    .max(255)
    .refine((v) => v.trim().length > 0, { message: '标题不能为空' })
    .optional(),
  model: z.string().max(64).optional(),
  systemPrompt: z.string().optional(),
  metadata: z.unknown().optional(),
  pinned: z.boolean().optional(),
})

// D165 会话分组(2026-10-01 立)。名字长度上限只在这里出现一次,与库面 varchar(64) 对齐;
// 分组名同时受 (user_id, name) 唯一约束,重名走"复用已有分组"的幂等出口而不是报错。
const GROUP_NAME_MAX = 64
const groupNameSchema = z
  .string()
  .trim()
  .min(1, '分组名不能为空')
  .max(GROUP_NAME_MAX, `分组名最长 ${GROUP_NAME_MAX} 个字符`)
const createGroupSchema = z.object({ name: groupNameSchema }).strict()
// 改名与置顶共用一条 PATCH(两个动作都是"改这一行",失败原因同形:404 不存在/无权)
const updateGroupSchema = z
  .object({ name: groupNameSchema.optional(), pinned: z.boolean().optional() })
  .strict()
  .refine((v) => v.name !== undefined || v.pinned !== undefined, {
    message: 'name 与 pinned 至少要给一个',
  })
const moveConversationsSchema = z
  .object({
    conversationIds: z.array(z.string().uuid()).min(1, '请至少选择一条会话').max(200),
    // null = 移出分组(回未分组);非 null = 移入该分组,归属由数据层验
    groupId: z.string().uuid().nullable(),
  })
  .strict()

const createMessageSchema = z
  .object({
    content: z.string().min(1, '消息内容不能为空'),
    // role 白名单:user(用户输入)/ assistant(斜杠命令 skill 结果等本地生成的 AI 文本)。
    // 主 chat 流的 assistant 消息由 ai-callback worker 权威持久化(带扣费/幂等),
    // 前端只在无 LLM 流的 skill 场景(如 /wechat-article)直接写 assistant,需登录 + 会话归属校验。
    // system 仍被拒绝:允许客户端持久化 system 消息等于开放历史上下文注入通道(见下方 refine)。
    role: z.enum(['user', 'assistant', 'system']).optional(),
    tokens: z.number().int().nonnegative().optional(),
    metadata: z.unknown().optional(),
    reasoning: z.string().optional(),
  })
  .refine(
    (data) => {
      // 强制拒绝 system:system 消息会进入后续 LLM 上下文(repairMessages 历史),
      // 客户端可持久化 system 即可实施 prompt 注入,必须服务端独占。
      if (data.role === 'system') {
        return false
      }
      return true
    },
    { message: '客户端不能创建 system 消息' },
  )

const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().max(255).optional(),
})

const messageListSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
  before: z.uuid().optional(),
  after: z.uuid().optional(),
  // 2026-09-16 P1 #24:keyset 复合游标(createdAt|id 的 base64url JSON)。
  // 带 cursor 或显式 direction 时走 findMessagesCursor;否则走旧 findMessages(向后兼容)。
  cursor: z.string().min(1).max(512).optional(),
  direction: z.enum(['initial', 'older']).optional(),
})

// D35(2026-09-24):turn 分片拉取参数 —— limit 是「每页 turn 数」而非消息数;
// cursor 为 base64url JSON {turnOrdinal},direction newest/older/newer 语义见 findHistoryTurnPage。
const historyListSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().min(1).max(512).optional(),
  direction: z.enum(['newest', 'older', 'newer']).optional(),
  /** 差距⑤(2026-10-30 立):居中窗口 —— 以该 turnOrdinal 为中心前后各 window 轮。
   *  与 cursor/direction 互斥(同传时 around 优先,分页参数被忽略);
   *  turn 不存在 ⇒ 404(明确语义,客户端降级开会话顶部,不猜位置)。 */
  around: z.coerce.number().int().optional(),
  window: z.coerce.number().int().min(1).max(50).default(5),
})

// POST /compact 请求体(2026-09-02 立):最简契约,仅 conversationId,无 messageRange 等可选参数
const compactSchema = z.object({
  conversationId: z.string().min(1),
})

const COMPRESS_TARGETS = (() => {
  const raw = process.env.COMPRESS_TARGET_CHARS
  if (!raw) return [200000, 1000000]
  const parsed = raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0)
  return parsed.length > 0 ? parsed : [200000, 1000000]
})()

const compressSchema = z.object({
  targetChars: z
    .number()
    .int()
    .positive()
    .refine((n) => COMPRESS_TARGETS.includes(n), {
      message: `targetChars 必须是以下值之一: ${COMPRESS_TARGETS.join(', ')}`,
    }),
})

// 重新生成(2026-08-30 立):指定要重新生成的 AI 消息 id
const regenerateSchema = z.object({
  messageId: z.uuid('messageId 必须是有效的 UUID'),
})

// 编辑重跑(2026-09-12 立,四竞品对齐 P0-1):目标用户消息 id + 新内容
// 2026-09-15 补回:65ecb9dd9「gitdir 灾难后完整重建」在旧基线上覆盖提交,误删本路由,
// 而 packages/api-client 的 editAndRerunConversation 仍在调用它(前端 404)。
const editRerunSchema = z.object({
  messageId: z.uuid('messageId 必须是有效的 UUID'),
  content: z
    .string()
    .min(1, '消息内容不能为空')
    .max(64 * 1024, '消息内容过长(最大 64KB)'),
})

// 分支(2026-08-30 立):指定从哪条消息开始分叉,可选覆盖新会话标题/模型
const branchSchema = z.object({
  messageId: z.uuid('messageId 必须是有效的 UUID'),
  title: z.string().max(255).optional(),
  model: z.string().max(64).optional(),
  // 幂等键(可选,客户端生成 UUID):双击/重试/断网重放只建一条分叉。
  // 不传 = 保持旧语义(每次调用都新建),旧客户端零感知。
  clientRequestId: z.uuid('clientRequestId 必须是有效的 UUID').optional(),
})

// 批量操作 schema(2026-07-31 立,对话历史批量删除/收藏/归档)
const batchActionSchema = z.object({
  action: z.enum(['delete', 'favorite', 'unfavorite', 'archive', 'unarchive']),
  ids: z.array(z.uuid()).min(1, '至少选择一个对话').max(100, '单次最多 100 个对话'),
})

// 清空全部 schema(2026-12-04 立,供 AI 工具 action=delete_all)。
// keepConversationId 不是"可选的优化项":它是正在写入的那条会话,删掉会让后续消息
// 外键失败,所以工具侧强制传、服务端还要求它真的属于本人。
const agentDeleteAllSchema = z.object({
  keepConversationId: z.uuid('keepConversationId 必须是有效的 UUID').optional(),
})

// =============================================================================
// 序列化辅助
// =============================================================================

function serializeConversation(c: {
  id: string
  userId: string
  title: string
  model: string
  systemPrompt: string | null
  metadata: unknown
  lastMessageAt: Date | null
  createdAt: Date
  updatedAt: Date
  archivedAt: Date | null
  compressedAt: Date | null
  compressedContext: string | null
  source?: string | null
  sourceRef?: string | null
  pinned?: boolean
  pinnedAt?: Date | null
  messageCount?: number
  favorite?: boolean
}) {
  return {
    id: c.id,
    userId: c.userId,
    title: c.title,
    model: c.model,
    systemPrompt: c.systemPrompt,
    metadata: c.metadata,
    lastMessageAt: c.lastMessageAt,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    archivedAt: c.archivedAt,
    compressedAt: c.compressedAt,
    compressedContext: c.compressedContext,
    ...(c.source !== undefined && { source: c.source }),
    ...(c.sourceRef !== undefined && { sourceRef: c.sourceRef }),
    ...(c.pinned !== undefined && { pinned: c.pinned }),
    ...(c.pinnedAt !== undefined && { pinnedAt: c.pinnedAt }),
    ...(c.messageCount !== undefined && { messageCount: c.messageCount }),
    ...(c.favorite !== undefined && { favorite: c.favorite }),
  }
}

// 公开分享用：不暴露 userId，避免隐私泄露
function serializeConversationPublic(c: {
  id: string
  title: string
  model: string
  systemPrompt: string | null
  metadata: unknown
  lastMessageAt: Date | null
  createdAt: Date
  updatedAt: Date
  archivedAt: Date | null
  compressedAt: Date | null
  compressedContext: string | null
  pinned?: boolean
  pinnedAt?: Date | null
  messageCount?: number
  favorite?: boolean
}) {
  return {
    id: c.id,
    title: c.title,
    model: c.model,
    systemPrompt: c.systemPrompt,
    metadata: c.metadata,
    lastMessageAt: c.lastMessageAt,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    archivedAt: c.archivedAt,
    compressedAt: c.compressedAt,
    compressedContext: c.compressedContext,
    ...(c.pinned !== undefined && { pinned: c.pinned }),
    ...(c.pinnedAt !== undefined && { pinnedAt: c.pinnedAt }),
    ...(c.messageCount !== undefined && { messageCount: c.messageCount }),
    ...(c.favorite !== undefined && { favorite: c.favorite }),
  }
}

/**
 * 2026-12-05:历史读面兜底用量。
 *
 * 号池 provider(codearts 等)只回正文、不回 usage 时,AI 回调没有 usageDetail,
 * 刷新/重进后徽章费用会消失。终态流内已有同一套文本估算,这里在读面用同一
 * tokenizer 补一份 estimated 明细,保证「看到的终态 = 重进后的终态」。
 * 已有权威 usageDetail 的旧消息原样返回,不覆盖、不改写。
 */
function withFallbackUsageDetail(metadata: unknown, m: { role: string; content: string; reasoning?: string | null; tokens?: number | null }) {
  if (m.role !== 'assistant' || !m.content?.trim()) return metadata
  const base =
    metadata && typeof metadata === 'object' && !Array.isArray(metadata)
      ? (metadata as Record<string, unknown>)
      : {}
  // 历史水合用 meta.model 取模型;落库只 guaranteed modelId。没有 model 时
  // 徽章查不到价目,只显示 token 不显示 ¥ —— 读面统一补一个同义 model。
  const model =
    typeof base.model === 'string'
      ? base.model
      : typeof base.modelId === 'string'
        ? base.modelId
        : undefined
  const withModel = model ? { ...base, model } : base
  if (base.usageDetail && typeof base.usageDetail === 'object') return withModel
  // 2026-12-05:落库 tokens 是上游权威 total。号池只回 total、不回分项时,
  // 用预检同口径的输入基线拆出 completion,让刷新后的总量/费用与流内终态同量级。
  const reportedTotal =
    typeof m.tokens === 'number' && Number.isFinite(m.tokens) && m.tokens > 0
      ? m.tokens
      : null
  if (reportedTotal !== null) {
    // 同模型近 30 天权威 usageDetail 的输入基线稳定在 1420-1471(中位 1428);
    // 预检用的 1400 会把总 token 差额全部算进输出,刷新后输出偏大、费用偏高。
    const promptTokens = 1428
    const completionTokens = Math.max(0, reportedTotal - promptTokens)
    return {
      ...withModel,
      usageDetail: {
        promptTokens,
        completionTokens,
        totalTokens: reportedTotal,
        reasoningTokens: estimateTokens(m.reasoning ?? ''),
        firstTokenMs: null,
        durationMs: null,
        model,
        estimated: true,
        costUsd: null,
      },
    }
  }
  const completionTokens = estimateTokens(m.content) + estimateTokens(m.reasoning ?? '')
  if (completionTokens <= 0) return withModel
  const promptTokens = 1400
  const totalTokens = promptTokens + completionTokens
  return {
    ...withModel,
    usageDetail: {
      promptTokens,
      completionTokens,
      totalTokens,
      reasoningTokens: m.reasoning ? estimateTokens(m.reasoning) : null,
      firstTokenMs: null,
      durationMs: null,
      model: model ?? null,
      estimated: true,
      costUsd: null,
    },
  }
}

function serializeMessage(
  m: {
    id: string
    conversationId: string
    role: string
    content: string
    reasoning?: string | null
    tokens: number | null
    metadata: unknown
    createdAt: Date
    pinnedAt?: Date | null
    bookmarkedAt?: Date | null
    parentMessageId?: string | null
    siblingIndex?: number | null
  },
  /**
   * 2026-10-28(读完回):本人对这条消息的票,由调用方在取完整页后一次性批量查出
   * (`listMessageFeedbackRatings`)再逐条传进来。省略 = 当前无票 —— 这个缺省只在
   * "确实查过且没查到"时才可省略,不允许为了省一次查询而拿它冒充结果
   * (那样读面就从"没有票"退化成"不知道有没有票",又回到本地态幻觉)。
   */
  rating: MessageRating | null = null,
  /**
   * D35(2026-10-31):metadata 下发面。`'summary'` = 九类过程信息只回摘要
   * (`@ihui/shared/chat` 的 `ChatMetadataKindSummary` 信封),列表读面用它;
   * 全文只经懒取出口 `GET /conversations/:id/messages/:messageId/metadata` 下发。
   * 缺省 `'full'` 保持写面/分享/导出等既有调用点零行为变化 —— 那些面没有"展开时懒取"
   * 的消费端,摘要化只会让它们丢数据。
   */
  metadataFace: 'full' | 'summary' = 'full',
) {
  return {
    id: m.id,
    conversationId: m.conversationId,
    role: m.role,
    content: m.content,
    reasoning: m.reasoning,
    tokens: m.tokens,
    metadata: withFallbackUsageDetail(
      metadataFace === 'summary' ? projectChatMetadataSummary(m.metadata) : m.metadata,
      m,
    ),
    createdAt: m.createdAt,
    // 票64:标记与版本族坐标必须从读面出来,否则客户端只能靠本地猜测渲染钉选/书签态。
    pinnedAt: m.pinnedAt ?? null,
    bookmarkedAt: m.bookmarkedAt ?? null,
    parentMessageId: m.parentMessageId ?? null,
    siblingIndex: m.siblingIndex ?? null,
    // 2026-10-28:D49① 的票补上读面。null = 当前无票(可再投),'like'/'dislike' = 已表态。
    rating,
  }
}

// =============================================================================
// 路由
// =============================================================================

export const chatRoutes: FastifyPluginAsync = async (server) => {
  // .strict():Fastify 的 request.params 只可能来自路径模板,多出来的键没有合法来源,
  // 因此对全部单 `:id` 路由是零行为变化的一档显式表态(门 161 的裸契约存量随之减一枚)。
  const idParam = z.object({ id: z.string() }).strict()
  // G-261(2026-09-27):/messages 与 /history 两路把 uuid 校验从 ajv(format:'uuid')迁到本 schema。
  // 迁出后非法 uuid 不再被 ajv 先拒(那会因 400 响应 schema 的 code:number 序列化不匹配而掩盖成 500),
  // 改由 safeParse 产统一错误信封。刻意不复用 idParam(z.string()):那会把非法 uuid 放进 DB 查询。
  // 正则逐字取 ajv-formats 的 uuid 形态(松散十六进制形状,不校验 version/variant 位)——
  // 用 z.uuid() 会比原 ajv 更严(zod v4 校 variant),把既有合法调用方(如测试里的 1111-…-1111)
  // 从 404/200 改成 400,违反本票"合法参数响应逐字不变"判据。
  // B02 第三切片:正则提成常量,快照端点的 messageId 参数与它同源(两处抄必然漂)。
  const UUID_PARAM_RE = /^(?:urn:uuid:)?[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
  const conversationIdParam = z.object({
    id: z.string().regex(UUID_PARAM_RE, '无效的对话 ID'),
  })
  // B02 第三切片:快照端点参数。id 与 conversationIdParam 同源(shape 复用同一正则常量);
  // messageId 走同一松散 uuid 形态(理由同上,z.uuid() 会把既有合法调用方改判 400)。
  const syncSnapshotParams = z
    .object({
      id: conversationIdParam.shape.id,
      messageId: z.string().regex(UUID_PARAM_RE, '无效的消息 ID'),
    })
    .strict()
  const requireAuth = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      // 统一返回中文消息:authenticate() 内部大部分已是中文(封禁/注销/CSRF),
      // 仅 Authentication required / Invalid or expired token / Challenge token 是英文,
      // 统一兜底为"操作失败,请稍后重试",避免英文错误消息到达前端用户。
      return reply.status(statusCode).send(error(statusCode, '操作失败,请稍后重试'))
    }
  }

  // 校验对话归属：存在且属于当前用户
  const ensureOwnedConversation = async (id: string, userId: string, reply: FastifyReply) => {
    const conversation = await findConversationById(id)
    if (!conversation) {
      reply.status(404).send(error(404, '对话不存在'))
      return { conversation: null as null }
    }
    if (conversation.userId !== userId) {
      reply.status(403).send(error(403, '无权访问该对话'))
      return { conversation: null as null }
    }
    return { conversation }
  }

  /**
   * D153(2026-09-29 立)会话元数据变更的 per-user 下行广播 —— 本文件**唯一**发射口。
   *
   * 三条不可漂的写法:
   *  ① **只在写库成功之后调用**(票第 3 栏)。写在 await 之前 = 推一个库里没有的状态,
   *     另一端按它渲染就成了新的分叉源,比不推更糟。
   *  ② `fields` 一律按**落库结果与写前那份行的差集**算,不得照抄请求体键名 ——
   *     请求带 `title:"新对话"` 而库里本来就是这句时,照抄键名会推一帧"标题变了",
   *     消费端就会给自己刚写的字段弹一条"其他设备改过"的假提示。
   *  ③ 广播失败**不得**改响应:这一帧丢了,另一端退化为"下次打开才同步"(既有拉取制),
   *     而把 200 变成 500 是把"下行没到"伪装成"写库失败"—— 症状与病因都会被判错。
   *     所以这里 catch 之后必须出声(request.log.warn),不得静默(§5e「失败必须响」)。
   */
  const broadcastConversationMeta = (
    request: FastifyRequest,
    userId: string,
    conversationId: string,
    fields: ConversationMetaField[],
    at: Date | string,
    values?: Partial<Record<ConversationMetaField, string | boolean | null>>,
  ): void => {
    if (fields.length === 0) return
    try {
      const evt = conversationUpdatedEvent({
        conversationId,
        fields,
        changedBy: userId,
        at,
        values,
      })
      server.broadcastToUser(userId, evt.event, evt.data)
    } catch (err) {
      request.log.warn(
        { err, userId, conversationId, fields },
        'D153 会话元数据广播发射失败(写库已成功,另一端退回下次打开时同步)',
      )
    }
  }

  /** 会话行 → 本次变更字段的**新值**(@ihui/types 的 `values` 成员;验收①要靠它落 UI) */
  const conversationMetaValues = (row: {
    title: string
    model: string | null
    archivedAt: Date | null
  }): Partial<Record<ConversationMetaField, string | boolean | null>> => ({
    title: row.title,
    model: row.model,
    archive: row.archivedAt !== null,
  })

  /**
   * 写前后两行 → 本次**真正**变化的可同步字段集合(D153 判据②的实现)。
   * 只覆盖服务端持有主副本的三列;`pinned` / `metadata` 不在封闭字段集里,
   * 那是另一型(置顶排序与挂起态),要同步得先扩 @ihui/types 的 CONVERSATION_META_FIELDS。
   */
  const diffConversationMetaFields = (
    before: { title: string; model: string | null; archivedAt: Date | null },
    after: { title: string; model: string | null; archivedAt: Date | null },
  ): ConversationMetaField[] => {
    const fields: ConversationMetaField[] = []
    if (before.title !== after.title) fields.push('title')
    if (before.model !== after.model) fields.push('model')
    // 归档按"有没有归档时刻"比,不比 Date 对象本身(两行各 new Date() 必然不等)
    if (Boolean(before.archivedAt) !== Boolean(after.archivedAt)) fields.push('archive')
    return fields
  }

  // ===========================================================================
  // 会话分组(D165,2026-10-01 立)
  //   三个动作分别是:移动到分组 / 移动所选(同一条 move 出口,1..n 条) / 分组置顶。
  //   失败必须给原因:分组不存在或不属于本人 = 404;批量移动回报取**库确认集**
  //   (affected + missedIds 逐条点名),不把请求数组长度当结果(AGENTS §5「计数要取库确认集」)。
  //   路径静态段 `/conversations/groups` 与参数路由 `/conversations/:id` 不同段数,
  //   且全部经 requireAuth + 属主过滤 —— 不存在"游客可读到别人的分组"那一格。
  // ===========================================================================

  server.get(
    '/conversations/groups',
    { schema: { summary: '分组清单', tags: ['chat'], response: buildResponseSchema(401) } },
    async (request, reply) => {
      await requireAuth(request, reply)
      if (!request.userId) return
      const groups = await listConversationGroups(request.userId)
      return reply.send(success({ groups }))
    },
  )

  // 分组归属表:会话列表本身的投影是既有的白名单序列化(不属本票射程,不扩列),
  // 所以这里单独给一张 (conversationId → groupId) 表,让侧栏能渲染"哪些在组里"。
  server.get(
    '/conversations/groups/assignments',
    { schema: { summary: '分组归属表', tags: ['chat'], response: buildResponseSchema(401) } },
    async (request, reply) => {
      await requireAuth(request, reply)
      if (!request.userId) return
      const map = await listConversationGroupIds(request.userId)
      const assignments = [...map.entries()].map(([conversationId, groupId]) => ({
        conversationId,
        groupId,
      }))
      return reply.send(success({ assignments }))
    },
  )

  server.post(
    '/conversations/groups',
    {
      schema: {
        summary: '新建分组',
        tags: ['chat'],
        body: { type: 'object', required: ['name'] },
        response: buildResponseSchema(400, 401),
      },
    },
    async (request, reply) => {
      await requireAuth(request, reply)
      if (!request.userId) return
      const parsed = createGroupSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      try {
        const group = await createConversationGroup(request.userId, parsed.data.name)
        // 同名不报错:回已有那条并标 reused,让 UI 能把"已在这个组里"如实说出来
        return reply.status(group.created ? 201 : 200).send(
          success({
            group: { id: group.id, name: group.name, pinned: group.pinned },
            reused: !group.created,
          }),
        )
      } catch (e) {
        if (e instanceof Error && e.message === 'group_create_race') {
          return reply.status(409).send(error(409, '分组刚被并发修改,请重试'))
        }
        throw e
      }
    },
  )

  server.patch(
    '/conversations/groups/:id',
    {
      schema: {
        summary: '改名 / 分组置顶',
        tags: ['chat'],
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid' } },
          required: ['id'],
        },
        response: buildResponseSchema(400, 401, 404),
      },
    },
    async (request, reply) => {
      await requireAuth(request, reply)
      if (!request.userId) return
      const { id } = request.params as { id: string }
      const parsed = updateGroupSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      if (parsed.data.name !== undefined) {
        const renamed = await renameConversationGroup(request.userId, id, parsed.data.name)
        if (!renamed.ok) return reply.status(404).send(error(404, '分组不存在或无权修改'))
      }
      if (parsed.data.pinned !== undefined) {
        const pinned = await setConversationGroupPinned(request.userId, id, parsed.data.pinned)
        if (!pinned.ok) return reply.status(404).send(error(404, '分组不存在或无权修改'))
      }
      return reply.send(
        success({
          id,
          renamed: parsed.data.name !== undefined,
          pinned: parsed.data.pinned ?? null,
        }),
      )
    },
  )

  server.delete(
    '/conversations/groups/:id',
    {
      schema: {
        summary: '删除分组(只清归类,不删会话)',
        tags: ['chat'],
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid' } },
          required: ['id'],
        },
        response: buildResponseSchema(401, 404),
      },
    },
    async (request, reply) => {
      await requireAuth(request, reply)
      if (!request.userId) return
      const { id } = request.params as { id: string }
      const result = await deleteConversationGroup(request.userId, id)
      if (!result.ok) return reply.status(404).send(error(404, '分组不存在或无权删除'))
      return reply.send(success({ id, deleted: true }))
    },
  )

  server.post(
    '/conversations/groups/move',
    {
      schema: {
        summary: '移动会话到分组 / 移出分组',
        tags: ['chat'],
        body: { type: 'object', required: ['conversationIds', 'groupId'] },
        response: buildResponseSchema(400, 401, 404),
      },
    },
    async (request, reply) => {
      await requireAuth(request, reply)
      if (!request.userId) return
      const parsed = moveConversationsSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const requested = dedupeIds(parsed.data.conversationIds)
      try {
        const moved = await moveConversationsToGroup(request.userId, requested, parsed.data.groupId)
        return reply.send(
          success({
            requested: moved.requestedIds.length,
            affected: moved.affected,
            // 逐条点名"没动成的那些",UI 才能说"3 条里有 1 条已不存在",而不是整批报成功
            missedIds: moved.missedIds,
            groupId: parsed.data.groupId,
          }),
        )
      } catch (e) {
        if (e instanceof Error && e.message === 'group_not_owned') {
          return reply.status(404).send(error(404, '目标分组不存在或无权使用'))
        }
        throw e
      }
    },
  )

  // POST /conversations - 创建对话
  server.post(
    '/conversations',
    {
      schema: {
        summary: '创建对话',
        description: '已登录用户创建新对话,可指定标题/模型/系统提示词/元数据',
        tags: ['chat'],
        body: {
          type: 'object',
          properties: {
            title: { type: 'string', maxLength: 255, description: '对话标题' },
            model: { type: 'string', maxLength: 64, description: '模型标识' },
            systemPrompt: { type: 'string', description: '系统提示词' },
            metadata: {
              type: 'object',
              additionalProperties: true,
              description: '元数据(任意键值)',
            },
            sourceRef: {
              type: 'string',
              maxLength: 64,
              description: '小程序历史行 uuid,仅镜像会话使用',
            },
          },
        },
        response: {
          201: {
            type: 'object',
            properties: {
              code: { type: 'number' },
              message: { type: 'string' },
              data: { type: 'object', additionalProperties: true },
            },
          },
          400: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          401: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          500: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
        },
      },
    },
    async (request, reply) => {
      await requireAuth(request, reply)
      if (!request.userId) return
      const userId = request.userId

      const parsed = createConversationSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      try {
        // 来源端只认白名单头:rn / miniapp;其余一律 web,避免客户端伪造 source 污染收编口径。
        const platformHeader = request.headers['x-client-platform']
        const source =
          platformHeader === 'rn' || platformHeader === 'miniapp' ? platformHeader : 'web'
        const conversation = await createConversation({
          userId,
          title: parsed.data.title,
          model: parsed.data.model,
          systemPrompt: parsed.data.systemPrompt,
          metadata: parsed.data.metadata,
          source,
          ...(parsed.data.sourceRef !== undefined && { sourceRef: parsed.data.sourceRef }),
        })

        // 新会话跨端即时可见(2026-11-25):此前另一端的侧栏要等 staleTime 到期或切窗 refetch,
        // 手机刚发起的对话在电脑端"看不见"。与 D153 同一纪律:只在写库成功后发;
        // 广播失败不改响应(下行没到 ≠ 写库失败),只 warn(§5e「失败必须响」)。
        try {
          const evt = conversationCreatedEvent({
            conversationId: conversation.id,
            title: conversation.title,
            model: conversation.model ?? null,
            createdBy: userId,
            createdAt: conversation.createdAt,
            updatedAt: conversation.updatedAt,
            archivedAt: conversation.archivedAt ?? null,
          })
          server.broadcastToUser(userId, evt.event, evt.data)
        } catch (err) {
          request.log.warn(
            { err, userId, conversationId: conversation.id },
            '会话创建广播发射失败(写库已成功,另一端退回下次打开时同步)',
          )
        }

        return reply
          .status(201)
          .send(success({ conversation: serializeConversation(conversation) }))
      } catch (err) {
        // 2026-10-31 安全强化第 11 批:500 一律固定文案 —— 此前把 err.message 原样回传,
        // 数据库错误(表名/约束/SQLSTATE)与上游 fetch 错误(内网 URL)会直达客户端,
        // 绕过中央 errorHandler 的脱敏兜底;细节保留在服务端日志
        request.log.error({ err }, '创建对话失败')
        return reply.code(500).send(error(500, '创建对话失败,请稍后重试'))
      }
    },
  )

  // GET /conversations - 对话列表（分页 + 按 title 搜索）
  server.get(
    '/conversations',
    {
      schema: {
        summary: '对话列表',
        description: '已登录用户对话列表(分页,可按标题搜索)',
        tags: ['chat'],
        querystring: {
          type: 'object',
          properties: {
            ...paginationQuerySchema,
            search: { type: 'string', maxLength: 255, description: '按标题搜索' },
          },
        },
        response: buildResponseSchema(400, 401),
      },
    },
    async (request, reply) => {
      await requireAuth(request, reply)
      if (!request.userId) return
      const userId = request.userId

      const parsed = paginationSchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      const { list, total } = await findConversationsByUser(userId, {
        page: parsed.data.page,
        pageSize: parsed.data.pageSize,
        search: parsed.data.search,
      })

      return reply.send(
        success({
          conversations: list.map(serializeConversation),
          page: parsed.data.page,
          pageSize: parsed.data.pageSize,
          total,
        }),
      )
    },
  )

  // GET /conversations/:id - 对话详情
  server.get('/conversations/:id', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const { conversation } = await ensureOwnedConversation(id, userId, reply)
    if (!conversation) return

    return reply.send(success({ conversation: serializeConversation(conversation) }))
  })

  // PATCH /conversations/:id - 更新对话
  server.patch('/conversations/:id', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const parsed = updateConversationSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    const owned = await ensureOwnedConversation(id, userId, reply)
    if (!owned.conversation) return

    const updated = await updateConversation(id, parsed.data)
    // 小程序镜像行的状态必须回写自己的历史表;失败只 warn,不让 web 的 PATCH 变 500。
    const backflowedPatch = await backflowMiniappPatch(userId, owned.conversation, {
      ...(parsed.data.title !== undefined && { title: updated.title }),
      ...(parsed.data.pinned !== undefined && { pinned: updated.pinned ?? parsed.data.pinned }),
    })
    if (backflowedPatch < 0) {
      request.log.warn({ userId, conversationId: id }, '会话 PATCH 回写小程序历史失败')
    }
    // 用户手动改名 → 打标 manual(2026-11-13):后续多轮标题重估只碰 auto,绝不吞用户命名
    if (parsed.data.title !== undefined && updated.title !== owned.conversation.title) {
      // 创建时标题留档(2026-11-16 立,与 auto-title 同一口径):首次改名时,若此前没有
      // originalTitle,把改名前的标题记下来 —— 若改名前的还是默认「新对话」,则记新名字,
      // 保证侧栏悬停展示的"创建时标题"永远是一个有信息量的名字。
      const prevMeta = (owned.conversation.metadata ?? {}) as Record<string, unknown>
      const hasOriginalTitle =
        typeof prevMeta['originalTitle'] === 'string' &&
        (prevMeta['originalTitle'] as string).trim().length > 0
      await patchConversationMetadata(id, userId, {
        titleSource: 'manual',
        ...(hasOriginalTitle
          ? {}
          : {
              originalTitle:
                owned.conversation.title !== DEFAULT_CONVERSATION_TITLE
                  ? owned.conversation.title
                  : updated.title,
            }),
      })
    }
    // D153:写库成功后按"库里到底变了哪一列"广播(见 broadcastConversationMeta 判据②)
    broadcastConversationMeta(
      request,
      userId,
      id,
      diffConversationMetaFields(owned.conversation, updated),
      updated.updatedAt,
      conversationMetaValues(updated),
    )
    return reply.send(success({ conversation: serializeConversation(updated) }))
  })

  // POST /conversations/:id/auto-title - 会话标题自动生成(2026-09-15 立,四竞品对齐 V2 #15)
  // 首轮回复后由前端 fire-and-forget 调用;2026-11-13 扩为双策略:
  //  - first-turn:按首条用户消息生成(默认,行为与旧版一致);
  //  - conversation:服务端读最近 20 条消息重估(第 3 轮回复后由前端触发一次)。
  // 覆盖规则:默认标题恒可覆盖;非默认标题**仅当** metadata.titleSource === 'auto'
  // 且 overwriteAuto=true 时才重估 —— 用户手动改名永不被吞。
  // 失败(超时/stub/上游错误)一律 success({ok:true,updated:false}) 静默返回,保持原标题。
  const autoTitleSchema = z
    .object({
      /** 首条用户消息文本(first-turn 必填;conversation 策略由服务端读库,可省) */
      text: z.string().max(4_000).optional(),
      /** 当前会话模型(标题生成沿用,undefined 时用 LITELLM_MODEL 兜底) */
      model: z.string().max(200).optional(),
      strategy: z.enum(TITLE_STRATEGIES).default('first-turn'),
      /** 是否允许覆盖"自动生成但已不是默认值"的标题(多轮重估用) */
      overwriteAuto: z.boolean().default(false),
    })
    .refine((v) => v.strategy !== 'first-turn' || (v.text?.trim().length ?? 0) > 0, {
      message: '首轮标题生成需要 text',
      path: ['text'],
    })
  server.post('/conversations/:id/auto-title', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const parsed = autoTitleSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { text, model, strategy, overwriteAuto } = parsed.data

    const owned = await ensureOwnedConversation(id, userId, reply)
    if (!owned.conversation) return

    const currentTitle = owned.conversation.title
    const metadata = (owned.conversation.metadata ?? {}) as Record<string, unknown>
    const isDefaultTitle = currentTitle === DEFAULT_CONVERSATION_TITLE
    const isAutoTitle = metadata['titleSource'] === 'auto'
    // 默认标题 / 允许重估的自动标题 —— 其余(用户改名)一律原样返回
    if (!isDefaultTitle && !(overwriteAuto && isAutoTitle)) {
      return reply.send(success({ ok: true, title: currentTitle, updated: false }))
    }

    // 多轮策略的输入是"最近真实对话",不是客户端回传的文本
    const source =
      strategy === 'conversation'
        ? buildConversationTranscript(await findRecentMessagesForTitle(id, TITLE_CONTEXT_MESSAGES))
        : (text ?? '')
    if (!source.trim()) {
      return reply.send(success({ ok: true, updated: false }))
    }

    const title = await generateConversationTitle(request, source, model, strategy)
    if (!title) {
      // 生成失败:静默成功(前端保持原标题,不重试不报错)
      return reply.send(success({ ok: true, updated: false }))
    }
    // CAS:只在标题仍是本次读到的那一份时才写回。LLM 有 3 秒窗口,期间用户手动改名会
    // 命中 0 行 —— 自动标题绝不吞掉用户命名(2026-11-23 修)。
    const updated = await updateConversationTitle(id, userId, title, currentTitle)
    if (!updated) {
      // 未命中不是错误:对话被并发删除,或用户已手动改名 —— 两者都保持现状。
      return reply.send(success({ ok: true, updated: false }))
    }
    // 来源打标:后续多轮重估只覆盖自动标题,用户改名后不再被自动改
    // 创建时标题留档(2026-11-16 立):首个"有意义的标题"记入 metadata.originalTitle,
    // 之后重估只改 title —— 侧栏悬停据此同时展示「创建时 / 当前」两行,不再丢失任务初衷。
    const hasOriginalTitle =
      typeof metadata['originalTitle'] === 'string' &&
      (metadata['originalTitle'] as string).trim().length > 0
    await patchConversationMetadata(id, userId, {
      titleSource: 'auto',
      ...(hasOriginalTitle
        ? {}
        : { originalTitle: currentTitle !== DEFAULT_CONVERSATION_TITLE ? currentTitle : title }),
    })
    // D153:自动标题**也**要下行。这一型最容易漏,因为它是后台 fire-and-forget 写的,
    // 用户没在任何端按"重命名" —— 另一端侧栏于是长期挂着「新对话」而无人喊。
    broadcastConversationMeta(request, userId, id, ['title'], updated.updatedAt, {
      title: updated.title,
    })
    return reply.send(success({ ok: true, title, updated: true }))
  })

  // POST /follow-up-suggestions - 模型生成 2-4 条可直接发送的后续指令(2026-11-14 立)。
  // 非关键路径:超时/上游失败一律返回空数组,前端据此不渲染建议条。
  const followUpSchema = z.object({
    messages: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().max(20_000),
        }),
      )
      .max(50),
    model: z.string().max(200).optional(),
  })
  server.post('/follow-up-suggestions', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const parsed = followUpSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const suggestions = await generateFollowUpSuggestions(
      request,
      parsed.data.messages,
      parsed.data.model,
    )
    return reply.send(success({ suggestions }))
  })

  // POST /conversations/:id/agent-delete —— 供 AI 工具调用的删除端点(2026-12-03 立)
  // 与用户 JWT 的 DELETE /conversations/:id 同语义,差别只有两点:
  //   1) 鉴权走 checkAuthOrInternalService(ai-service 用内部票 + x-user-id,无用户 JWT);
  //   2) 归属校验前置,删不掉/不是本人的一律 404,不把"没删成"说成"删了"。
  server.post('/conversations/:id/agent-delete', async (request, reply) => {
    const authenticated = await checkAuthOrInternalService(request, reply)
    if (!authenticated) return
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const owned = await db
      .select({ id: chatConversations.id })
      .from(chatConversations)
      .where(and(eq(chatConversations.id, id), eq(chatConversations.userId, userId)))
    if (owned.length === 0) {
      return reply.status(404).send(error(404, '对话不存在或不属于当前用户'))
    }

    const removed = await deleteConversation(id)
    // 业务审计(2026-12-03 立):谁、通过哪条通道删了哪个对话。
    // logAction 自身吞异常,审计失败不影响删除结果。
    await logAction({
      userId,
      action: 'chat.conversation.delete',
      resourceType: 'conversation',
      resourceId: id,
      details: { via: 'ai-tool' },
    })
    return reply.send(
      success({
        deleted: removed.length > 0,
        conversationId: id,
      }),
    )
  })

  // POST /conversations/agent-delete-all —— 供 AI 工具调用的"清空全部"端点(2026-12-04 立)
  // 与单条 agent-delete 同一把尺子(归属只认承载层注入的 userId),差别是语义为"名下全删":
  //   1) keepConversationId 必须是本人真实存在的一条(通常=当前会话),否则 404 整单不删 ——
  //      这条不是可选优化,而是防止把正在写入的会话删掉、导致后续消息外键失败;
  //   2) 删前先收小程序回写引用(source_ref 删后查不到),与 POST /conversations/batch 同纪律;
  //   3) deleted 只报库侧 RETURNING 的条数,不拿"请求发出去"当"已经删掉"。
  server.post('/conversations/agent-delete-all', async (request, reply) => {
    const authenticated = await checkAuthOrInternalService(request, reply)
    if (!authenticated) return
    if (!request.userId) return
    const userId = request.userId

    const parsed = agentDeleteAllSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const keepConversationId = parsed.data.keepConversationId

    if (keepConversationId) {
      const owned = await db
        .select({ id: chatConversations.id })
        .from(chatConversations)
        .where(
          and(eq(chatConversations.id, keepConversationId), eq(chatConversations.userId, userId)),
        )
      if (owned.length === 0) {
        return reply.status(404).send(error(404, '要保留的对话不存在或不属于当前用户'))
      }
    }

    const ids = await listConversationIdsForUser(userId, keepConversationId)
    const miniappRefs = await collectMiniappRefs(userId, ids)
    const removed = await deleteAllConversations(userId, keepConversationId)
    const backflowed = await removeMiniappHistoryRows(userId, miniappRefs)
    if (backflowed < 0) {
      request.log.warn({ userId }, '清空全部对话后回写小程序历史失败')
    }
    // 业务审计:一次删掉整账号历史,必须留"谁、经哪条通道、删了多少、保留哪条"。
    await logAction({
      userId,
      action: 'chat.conversation.delete_all',
      resourceType: 'conversation',
      resourceId: keepConversationId,
      details: { via: 'ai-tool', deleted: removed.length, kept: keepConversationId ?? null },
    })
    return reply.send(
      success({
        deleted: removed.length,
        keptConversationId: keepConversationId ?? null,
      }),
    )
  })

  // DELETE /conversations/:id - 删除对话（级联删除消息）
  server.delete('/conversations/:id', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const owned = await ensureOwnedConversation(id, userId, reply)
    if (!owned.conversation) return

    // deleted 由库侧 RETURNING 派生,不是代码常量(2026-09-27):上面的归属预查与这次
    // 删除之间若有并发,行已不在 ⇒ 这里必须如实报 false,而不是照旧回 true。
    const removed = await deleteConversation(id)
    if (removed.length > 0) {
      const backflowed = await backflowMiniappRemove(userId, owned.conversation)
      if (backflowed < 0) {
        request.log.warn({ userId, conversationId: id }, '会话删除后回写小程序历史失败')
      }
    }
    return reply.send(success({ deleted: removed.length > 0 }))
  })

  // POST /conversations/batch - 批量操作对话(删除/收藏/取消收藏/归档/取消归档)
  // 用户归属校验由 DB 层 userId + inArray(ids) 一次过滤,防越权
  // 批量导出由前端循环单条 export + 逐个下载,不在此接口
  server.post('/conversations/batch', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const parsed = batchActionSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    const { action, ids } = parsed.data

    try {
      // 2026-09-26 修"改了 0 行"与"改成功"同形(现读实测:原第 619 行在 affected=0 时
      // 仍回 success(),客户端以为改成了而实际一行没动)。
      // 五个批量写的 where 条件都是 userId + inArray(ids),所以"哪些 id 根本没进这一次写"
      // 可由一次归属预查询逐条回答(别人的 id / 已删的 id / id 写错),而不是只给一个总数。
      // 兼容性:响应只**新增** missedIds 字段,既有 action/affected 语义与字段名逐字不变。
      // 已知粒度限制(如实登记):unfavorite 的 affected 计的是真删掉的收藏行数,
      // "属于本人但本就没收藏"的 id 不进 missedIds —— 那已是要达到的状态,不是未命中。
      const uniqueIds = dedupeIds(ids)
      const ownedRows = await db
        .select({ id: chatConversations.id })
        .from(chatConversations)
        .where(and(eq(chatConversations.userId, userId), inArray(chatConversations.id, uniqueIds)))
      const { missedIds } = batchWriteOutcome(
        uniqueIds,
        ownedRows.map((r) => r.id),
      )
      // 批量删除必须在统一表删掉之前收集 source_ref;删后再查恒得空集。
      const miniappRefsToRemove =
        action === 'delete'
          ? await collectMiniappRefs(
              userId,
              ownedRows.map((r) => r.id),
            )
          : []

      let affected = 0
      switch (action) {
        case 'delete':
          affected = await deleteConversationsBatch(userId, ids)
          break
        case 'favorite':
          affected = await favoriteConversationsBatch(userId, ids)
          break
        case 'unfavorite':
          affected = await unfavoriteConversationsBatch(userId, ids)
          break
        case 'archive':
          affected = await setConversationsArchivedBatch(userId, ids, true)
          break
        case 'unarchive':
          affected = await setConversationsArchivedBatch(userId, ids, false)
          break
      }
      if (action === 'delete') {
        const backflowed = await removeMiniappHistoryRows(userId, miniappRefsToRemove)
        if (backflowed < 0) {
          request.log.warn({ userId }, '批量删除后回写小程序历史失败')
        }
      }
      if (action === 'archive' || action === 'unarchive') {
        const backflowed = await backflowMiniappPatchMany(
          userId,
          ownedRows.map((r) => r.id),
          {
            archivedAt: action === 'archive' ? new Date() : null,
          },
        )
        if (backflowed < 0) {
          request.log.warn({ userId, action }, '批量归档回写小程序历史失败')
        }
      }
      // D153(2026-09-29):归档是"另一台设备最看不出来"的一类变更 —— 侧栏少一行没有报错,
      // 只有沉默分叉。所以只对**库里真的被这次写命中**的那些 id 发帧:上面的归属预查询
      // (ownedRows)就是命中集,别人的 id / 已删的 id / 写错的 id 一条都不推
      // (守门 134 的同一条判据:回报集合取库侧确认集,不取请求侧数组)。
      // 时机:写在 switch 之后 ⇒ 五个 action 的写链都已 await 完成。
      if (action === 'archive' || action === 'unarchive') {
        for (const row of ownedRows) {
          broadcastConversationMeta(request, userId, row.id, ['archive'], new Date(), {
            archive: action === 'archive',
          })
        }
      }
      return reply.send(success({ action, affected, missedIds }))
    } catch (err) {
      request.log.error({ err }, '批量操作失败')
      return reply.code(500).send(error(500, '批量操作失败,请稍后重试'))
    }
  })

  // GET /conversations/:id/messages - 消息列表（分页/游标，按时间正序）
  server.get(
    '/conversations/:id/messages',
    {
      schema: {
        summary: '消息列表',
        description: '获取指定对话的消息列表(分页/游标,按时间正序)',
        tags: ['chat'],
        params: {
          type: 'object',
          required: ['id'],
          properties: {
            // G-261:type-only,uuid 由 conversationIdParam(Zod)校验;format:'uuid' 走 ajv 先拒会被掩盖成 500
            id: { type: 'string', description: '对话 ID(UUID,服务端 Zod 校验)' },
          },
        },
        querystring: {
          type: 'object',
          properties: {
            // G-261:querystring 一律 type:'string'(传输线本就是字符串,ajv 的 integer 强转/minimum/
            // maximum/default/enum/format 同属校验行为,非法值走 ajv 先拒 ⇒ 500);
            // 真实校验一律 messageListSchema(Zod:page≥1 默认1,pageSize 1-100 默认20,before/after uuid,direction enum)。
            page: { type: 'string', description: '页码(整数,默认 1;服务端 Zod 校验)' },
            pageSize: {
              type: 'string',
              description: '每页条数(1-100,默认 20;服务端 Zod 校验)',
            },
            before: {
              type: 'string',
              description: '游标:返回该消息 ID 之前的记录(UUID,服务端 Zod 校验)',
            },
            after: {
              type: 'string',
              description: '游标:返回该消息 ID 之后的记录(UUID,服务端 Zod 校验)',
            },
            // 2026-09-16 P1 #24:keyset 复合游标(与旧 before/after 互斥但可并存,路由优先用 cursor)
            cursor: {
              type: 'string',
              description: 'keyset 复合游标(base64url JSON {createdAt,id}),与 direction 配合使用',
            },
            direction: {
              type: 'string',
              description: 'initial=取最新 N 条;older=在 cursor 之前取更早的消息(服务端 Zod 校验)',
            },
          },
        },
        response: buildResponseSchema(400, 401, 403, 404),
      },
    },
    async (request, reply) => {
      await requireAuth(request, reply)
      if (!request.userId) return
      const userId = request.userId

      const parsedId = conversationIdParam.safeParse(request.params)
      if (!parsedId.success) {
        return reply.status(400).send(error(400, parsedId.error.issues[0]?.message ?? '参数错误'))
      }
      const { id } = parsedId.data
      const owned = await ensureOwnedConversation(id, userId, reply)
      if (!owned.conversation) return

      const parsed = messageListSchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      const { page, pageSize, before, after, cursor, direction } = parsed.data

      // P1 #24(2026-09-16):keyset 复合游标模式。带 cursor 或显式 direction 时走
      // findMessagesCursor;否则走旧 findMessages(offset / before / after),保证旧调用方零感知。
      const useKeyset = cursor !== undefined || direction !== undefined
      if (useKeyset) {
        const decoded = cursor ? decodeMessageCursor(cursor) : null
        if (cursor && !decoded) {
          return reply.status(400).send(error(400, '游标格式非法'))
        }
        const dir: 'initial' | 'older' = direction ?? (decoded ? 'older' : 'initial')
        const result = await findMessagesCursor(id, {
          cursor: decoded,
          limit: pageSize,
          direction: dir,
        })
        // 2026-10-28:整页一次取票(键 = messageId),不做逐条回查;map 必须走显式箭头,
        // 直传 serializeMessage 会把 index 塞进第二个形参 —— 那等于给每条消息盖上假票。
        const ratings = await listMessageFeedbackRatings(
          userId,
          result.messages.map((m) => m.id),
        )
        return reply.send(
          success({
            messages: result.messages.map((m) =>
              serializeMessage(m, ratings.get(m.id) ?? null, 'summary'),
            ),
            page,
            pageSize,
            // keyset 模式无需总数,固定 0 保持响应结构稳定(前端以 hasMore/nextCursor 判定)
            total: 0,
            hasMore: result.hasMore,
            nextCursor: result.nextCursor ? encodeMessageCursor(result.nextCursor) : null,
          }),
        )
      }

      const { list, total, hasMore, nextCursor } = await findMessages(id, {
        page,
        pageSize,
        before,
        after,
      })

      const ratings = await listMessageFeedbackRatings(
        userId,
        list.map((m) => m.id),
      )

      return reply.send(
        success({
          messages: list.map((m) => serializeMessage(m, ratings.get(m.id) ?? null, 'summary')),
          page,
          pageSize,
          total,
          hasMore,
          nextCursor,
        }),
      )
    },
  )

  // GET /conversations/:id/messages/:messageId/sync-snapshot - B02 第三切片(2026-10-25)
  // resync 传输(契约 docs/chat-sync-contract.md §7 第 3 项):端侧判 gap 后拉权威快照的端点。
  // "rev=N 全量"语义:rev = 当前修订链头(0 = 链上无 patch,created 初面即权威),
  // content/reasoning = 链头时刻的全量自包含面 —— findChatSyncSnapshot 内容与 rev 同库同读,
  // 契约 §2 第 3 条"rev=N 的 snapshot 必须已包含 ≤N 的全部内容变更"由同库同读直接兑现。
  // 鉴权:requireAuth + 会话归属(ensureOwnedConversation)+ 消息归属(WHERE 谓词一查定案)。
  server.get(
    '/conversations/:id/messages/:messageId/sync-snapshot',
    {
      schema: {
        summary: '消息同步快照',
        description: 'resync 权威快照:返回该消息当前修订链头 rev 与链头时刻的全量内容',
        tags: ['chat'],
        params: {
          type: 'object',
          required: ['id', 'messageId'],
          properties: {
            // G-261:type-only,uuid 由 syncSnapshotParams(Zod)校验;format:'uuid' 走 ajv 先拒会被掩盖成 500
            id: { type: 'string', description: '对话 ID(UUID,服务端 Zod 校验)' },
            messageId: { type: 'string', description: '消息 ID(UUID,服务端 Zod 校验)' },
          },
        },
        response: buildResponseSchema(400, 401, 403, 404, 409),
      },
    },
    async (request, reply) => {
      await requireAuth(request, reply)
      if (!request.userId) return
      const userId = request.userId

      const parsed = syncSnapshotParams.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { id, messageId } = parsed.data
      const owned = await ensureOwnedConversation(id, userId, reply)
      if (!owned.conversation) return

      const snap = await findChatSyncSnapshot(id, messageId)
      if (!snap) return reply.status(404).send(error(404, '消息不存在'))

      // 角色不在契约封闭集 ⇒ 端侧无从把它折成 created/patched 喂内核,照发等于推一帧
      // 消费端必判"未判定"的载荷。409 显式点名(消息在、但契约面投影失败),不冒 200。
      const syncRole = isChatSyncRole(snap.role) ? snap.role : null
      if (!syncRole) {
        request.log.warn(
          { conversationId: id, messageId, role: snap.role },
          'chat 快照端点拒绝:角色不在契约封闭集内(消费端无从应用)',
        )
        return reply.status(409).send(error(409, '消息角色不可同步'))
      }

      const data: ChatSyncMessageSnapshot = {
        conversationId: snap.conversationId,
        messageId: snap.messageId,
        rev: snap.rev,
        role: syncRole,
        content: snap.content,
        // reasoning 空(null/'')= 无信息量,省略(契约:缺省 = 保持原值/无)。
        ...(snap.reasoning ? { reasoning: snap.reasoning } : {}),
        // 执行面从 metadata 取:落库形状由回调写入(工具/计划/终端),数组缺省即不带。
        ...(Array.isArray(snap.metadata?.toolCalls)
          ? { toolCalls: snap.metadata.toolCalls as ChatSyncMessageSnapshot['toolCalls'] }
          : {}),
        ...(Array.isArray(snap.metadata?.planSteps)
          ? { planSteps: snap.metadata.planSteps as ChatSyncMessageSnapshot['planSteps'] }
          : {}),
        ...(Array.isArray(snap.metadata?.terminalTasks)
          ? {
              terminalTasks: snap.metadata
                .terminalTasks as ChatSyncMessageSnapshot['terminalTasks'],
            }
          : {}),
      }
      return reply.send(success(data))
    },
  )

  // GET /conversations/:id/messages/:messageId/metadata - D35 懒取出口(2026-10-31)
  // 消息列表(含 keyset/offset 两分支)只回 metadata 摘要:九类过程信息
  // (plan/工具/终端/引用/计量/压缩/降级/记忆/队列)在列表面被投影成
  // `ChatMetadataKindSummary` 信封,正文只在这里按**单条消息**下发。
  // 鉴权与 sync-snapshot 同一把尺:requireAuth → 会话归属 → 消息归属(WHERE 谓词
  // 在本进程内比对 conversationId,不把"消息属于别的会话"当成"消息不存在"之外的东西)。
  server.get(
    '/conversations/:id/messages/:messageId/metadata',
    {
      schema: {
        summary: '单条消息完整元数据',
        description: 'D35 懒取出口:返回该消息的完整 metadata(列表读面只回九类摘要)',
        tags: ['chat'],
        params: {
          type: 'object',
          required: ['id', 'messageId'],
          properties: {
            // G-261:type-only,uuid 由 syncSnapshotParams(Zod)校验
            id: { type: 'string', description: '对话 ID(UUID,服务端 Zod 校验)' },
            messageId: { type: 'string', description: '消息 ID(UUID,服务端 Zod 校验)' },
          },
        },
        response: buildResponseSchema(400, 401, 403, 404),
      },
    },
    async (request, reply) => {
      await requireAuth(request, reply)
      if (!request.userId) return
      const userId = request.userId

      const parsed = syncSnapshotParams.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { id, messageId } = parsed.data
      const owned = await ensureOwnedConversation(id, userId, reply)
      if (!owned.conversation) return

      const msg = await findMessageById(messageId)
      // 消息不存在 与 消息不属于本会话 同一个 404:不向调用方泄露"该 id 在别处存在"。
      if (!msg || msg.conversationId !== id) {
        return reply.status(404).send(error(404, '消息不存在'))
      }
      return reply.send(success({ messageId: msg.id, metadata: msg.metadata ?? null }))
    },
  )

  // GET /conversations/:id/history - D35 turn 分片拉取(2026-09-24,增量回放数据面)
  // 每页 = N 个 turn(一轮 user→assistant 交互);cursor 为 base64url JSON {turnOrdinal}。
  // direction: newest=首屏取最新 N turn;older=断点之前(上翻,追加后旧 cursor 仍有效);
  // newer=断点之后(增量续读)。projectionState 透传会话的投影状态(可空=尚未投影)。
  server.get(
    '/conversations/:id/history',
    {
      schema: {
        summary: '会话历史 turn 分片',
        description: '按 turn 分片拉取会话历史(D35 分页投影/增量回放,时间正序)',
        tags: ['chat'],
        params: {
          type: 'object',
          required: ['id'],
          properties: {
            // G-261:type-only,uuid 由 conversationIdParam(Zod)校验(同 /messages)
            id: { type: 'string', description: '对话 ID(UUID,服务端 Zod 校验)' },
          },
        },
        querystring: {
          type: 'object',
          properties: {
            // G-261:querystring 一律 type:'string',真实校验一律 historyListSchema
            // (Zod:limit 1-100 默认 20,direction enum newest/older/newer)。
            limit: {
              type: 'string',
              description: '每页 turn 数(1-100,默认 20;非消息数,服务端 Zod 校验)',
            },
            cursor: {
              type: 'string',
              description: '回放断点(base64url JSON {turnOrdinal})',
            },
            direction: {
              type: 'string',
              description:
                'newest=取最新 N turn;older=断点之前;newer=断点之后(增量续读;服务端 Zod 校验)',
            },
            around: {
              type: 'string',
              description: '差距⑤:居中窗口中心 turnOrdinal(整数;服务端 Zod 校验;不存在回 404)',
            },
            window: {
              type: 'string',
              description: '差距⑤:around 前后各取几轮(1-50,默认 5;服务端 Zod 校验)',
            },
          },
        },
        response: buildResponseSchema(400, 401, 403, 404),
      },
    },
    async (request, reply) => {
      await requireAuth(request, reply)
      if (!request.userId) return
      const userId = request.userId

      const parsedId = conversationIdParam.safeParse(request.params)
      if (!parsedId.success) {
        return reply.status(400).send(error(400, parsedId.error.issues[0]?.message ?? '参数错误'))
      }
      const { id } = parsedId.data
      const owned = await ensureOwnedConversation(id, userId, reply)
      if (!owned.conversation) return

      const parsed = historyListSchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { limit, cursor, direction, around, window } = parsed.data

      // 差距⑤(2026-10-30 立):around 居中窗口 —— 优先于 cursor/direction 分页形态。
      // 响应复用既有分页形状:hasMore/nextCursor 保持「向上翻」口径(旧客户端拿
      // direction:'older' + nextCursor 可无缝续翻),向下断点经 prevCursor/hasMoreAfter
      // 表达(双向 cursor;prevCursor 字段名与 B 路客户端类型对齐)。
      // turn 不存在 ⇒ 404(客户端降级开会话顶部,不猜位置)。
      if (around !== undefined) {
        const win = await findHistoryTurnWindow(id, { around, window })
        if (!win) {
          return reply.status(404).send(error(404, 'turn 不存在'))
        }
        const aroundRatings = await listMessageFeedbackRatings(
          userId,
          win.turns.flatMap((t) => t.messages.map((m) => m.id)),
        )
        const beforeCursor = win.beforeCursor ? encodeHistoryCursor(win.beforeCursor) : null
        return reply.send(
          success({
            turns: win.turns.map((t) => ({
              turnOrdinal: t.turnOrdinal,
              messages: t.messages.map((m) => serializeMessage(m, aroundRatings.get(m.id) ?? null)),
            })),
            around,
            window,
            hasMore: win.hasMoreBefore,
            nextCursor: beforeCursor,
            beforeCursor,
            // 字段名与 B 路客户端 ConversationHistoryResult.prevCursor 对齐
            // (2026-10-30 集成裁定:反向/更新方向断点;值 = 窗口内最大轮,配 direction:'newer')
            prevCursor: win.afterCursor ? encodeHistoryCursor(win.afterCursor) : null,
            hasMoreBefore: win.hasMoreBefore,
            hasMoreAfter: win.hasMoreAfter,
            // 中心轮由锚点探测确认在场;本次不消费翻页游标 ⇒ 存续性语义恒 ok
            // (与 findHistoryTurnPage 的「未消费游标 ⇒ ok」同一口径,不是"断点已验")。
            cursorState: { status: 'ok' as const },
            projectionState: owned.conversation.historyProjectionState ?? null,
          }),
        )
      }

      let cursorTurnOrdinal: number | null = null
      if (cursor !== undefined) {
        const decoded = decodeHistoryCursor(cursor)
        if (!decoded) {
          return reply.status(400).send(error(400, '游标格式非法'))
        }
        cursorTurnOrdinal = decoded.turnOrdinal
      }

      const result = await findHistoryTurnPage(id, {
        limit,
        cursorTurnOrdinal,
        direction: direction ?? 'newest',
      })

      // 2026-10-28:history 是与 /messages 并列的第二个消息读面 —— 票必须同样从这里出来,
      // 否则"翻页历史"里的消息一律显示未表态,同一个会话在同一屏上会有两套回显。
      // 整页(各 turn 的消息拍平)一次取票,仍是一次查询。
      const historyRatings = await listMessageFeedbackRatings(
        userId,
        result.turns.flatMap((t) => t.messages.map((m) => m.id)),
      )

      return reply.send(
        success({
          turns: result.turns.map((t) => ({
            turnOrdinal: t.turnOrdinal,
            messages: t.messages.map((m) => serializeMessage(m, historyRatings.get(m.id) ?? null)),
          })),
          limit,
          hasMore: result.hasMore,
          nextCursor: result.nextCursor ? encodeHistoryCursor(result.nextCursor) : null,
          // 2026-11-24:普通分页也必须回 prevCursor —— 断线补增量消息走的就是这条
          // 分支(非 around),此前只有 around 回 ⇒ web hook 读到 undefined,第二半
          // 「断线全新消息」补拉永远降级空跑。值 = 页内最大轮(turns 恒升序,at(-1)),
          // 与 around 分支 afterCursor 同口径;stale 空页 turns=[] ⇒ null,交客户端整段重锚。
          prevCursor:
            result.turns.length > 0
              ? encodeHistoryCursor({ turnOrdinal: result.turns.at(-1)!.turnOrdinal })
              : null,
          // 断点存续性(stale = 游标那一轮已被删除/压缩重编号)。服务端在 stale 时给的是
          // 空页(见 findHistoryTurnPage),客户端据此重锚而不是把两段不相邻的窗口拼起来。
          cursorState: result.cursorState,
          // 投影状态透传(可空=尚未投影);写入侧见 chat-queries.rollHistoryProjection,
          // 由 createMessage / replaceMessages 在同一事务内推进断点后落库。
          projectionState: owned.conversation.historyProjectionState ?? null,
        }),
      )
    },
  )

  // POST /conversations/:id/messages - 发送消息（更新 last_message_at）
  server.post('/conversations/:id/messages', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    // D125 另批收口(2026-10-23,设计稿 §6):写锁地板门控 —— 同一时刻单写者。
    // 判据纯函数在 db/chat-collab-write-queries.ts(resolveFloorGate),这里只接线:
    //  - 他人持麦 ⇒ 409(属主也在内 —— 锁的意义就包括把属主也挡在麦外,
    //    属主想发言先显式 DELETE collab-lock 收麦,那是另一个动作);
    //  - 本人持麦且非属主 ⇒ 放行(跳过归属门是"接管发言"的全部特权);
    //  - 无锁 ⇒ 原属主独占语义,零行为差。
    const conversationForFloor = await findConversationById(id)
    if (!conversationForFloor) {
      return reply.status(404).send(error(404, '对话不存在'))
    }
    const floorGate = resolveFloorGate({
      lock: readCollabLock(conversationForFloor.metadata),
      userId,
      ownerId: conversationForFloor.userId,
    })
    if (floorGate === 'blocked') {
      return reply.status(409).send(error(409, '当前有其他协作者持麦,无法发言'))
    }
    if (floorGate !== 'floor-holder') {
      const owned = await ensureOwnedConversation(id, userId, reply)
      if (!owned.conversation) return
    }

    const parsed = createMessageSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    const message = await createMessage({
      conversationId: id,
      role: parsed.data.role,
      content: parsed.data.content,
      tokens: parsed.data.tokens,
      metadata: parsed.data.metadata,
      reasoning: parsed.data.reasoning,
    })

    // 2026-11-27 立(会话级文件上下文):把本轮文档附件的 fileId 索引挂到会话 metadata。
    // 只存“最近一次上传的附件数组”,不存正文;下一轮没有新附件时网关按 fileId 重新提正文。
    // 这里放会话级而不是只靠 chat_messages.metadata:上下文压缩会把旧消息整行替换,
    // 消息级 metadata 会随旧行一起消失,会话级索引仍能续读。
    const messageAttachments = collectPersistedAttachments([
      { role: parsed.data.role, metadata: parsed.data.metadata },
    ])
    if (messageAttachments.length > 0) {
      void patchConversationMetadata(id, userId, { recentAttachments: messageAttachments }).catch(
        (err: unknown) => {
          request.log.warn(
            { err: err instanceof Error ? err.message : String(err), conversationId: id },
            '[chat-attachment] 会话附件索引写入失败(不阻塞消息落库)',
          )
        },
      )
    }

    // 票71(V2 #23)第二切片:消息面房间广播(多端/多标签实时同步)。
    // 与下面那条 pushNotification 的分工:后者是"去轮询"的失效信号(旧信封、无幂等键),
    // 本帧带 (messageId, rev) — 端侧按契约内核去重,重复投递零变化。
    // 三条纪律与 broadcastConversationMeta 同源:写库成功之后发、失败不改响应、必须出声。
    // TODO(下一片):收件人扩到 accepted 协作者(listAcceptedCollaboratorUserIds),
    // 本片只发会话属主 —— 成员协议属契约 §7 第 2 项,与本帧形状无关。
    try {
      const syncRole = isChatSyncRole(message.role) ? message.role : null
      if (syncRole) {
        server.broadcastChatMessageCreated({
          conversationId: id,
          memberUserIds: [conversationForFloor.userId],
          messageId: message.id,
          role: syncRole,
          content: message.content,
          ...(message.reasoning ? { reasoning: message.reasoning } : {}),
          at: message.createdAt,
        })
      } else {
        request.log.warn(
          { conversationId: id, messageId: message.id, role: message.role },
          'chat 消息房间广播跳过:角色不在契约封闭集内(消费端无从应用)',
        )
      }
    } catch (err) {
      request.log.warn(
        { err, conversationId: id, messageId: message.id },
        'chat 消息房间广播发射失败(写库已成功,另一端退回打开会话时拉取)',
      )
    }

    // WebSocket 实时推送：新消息即时通知客户端刷新（多端同步）
    // 通过 server.pushNotification 自动处理本机 + 多实例广播
    try {
      server.pushNotification(userId, {
        type: 'chat_message',
        conversationId: id,
        message: serializeMessage(message),
      })
    } catch {
      // 推送失败不阻塞消息创建
    }

    return reply.status(201).send(success({ message: serializeMessage(message) }))
  })

  // DELETE /messages/:id - 删除单条消息
  server.delete('/messages/:id', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const message = await findMessageById(id)
    if (!message) {
      return reply.status(404).send(error(404, '消息不存在'))
    }

    // 校验消息所属对话属于当前用户
    const conversation = await findConversationById(message.conversationId)
    if (!conversation || conversation.userId !== userId) {
      return reply.status(403).send(error(403, '无权删除该消息'))
    }

    // deleted 由库侧 RETURNING 派生,不是代码常量(2026-09-27)
    const removed = await deleteMessage(id)
    return reply.send(success({ deleted: removed.length > 0 }))
  })

  // ── 票64(消息级 pin/书签 + AI 消息可编辑)的入站契约 ──
  // .strict():两把入口都只认这两个/一个具名维度,多给键一律拒(不得静默剥掉后放行);
  // 标记入口还要求"至少给一个维度"—— 空 body 若被当成"两个都清",点一下就把收藏顺手取消。
  const messageFlagsSchema = z
    .object({
      pinned: z.boolean().optional(),
      bookmarked: z.boolean().optional(),
    })
    .strict()
    .refine((v) => v.pinned !== undefined || v.bookmarked !== undefined, {
      message: '至少给出一个标记维度',
    })
  const editAiMessageSchema = z.object({ content: z.string().trim().min(1).max(200_000) }).strict()

  // PATCH /messages/:id/flags - 钉选/收藏一条消息(可撤销;仅本人会话内的消息)
  // 归属判据住在库层写链之前的预查询里(chat-queries 的 setMessageFlags),
  // 承载层只把请求主体显式入参传下去 —— 不丢弃、不从被操作记录反推、不信客户端自报。
  server.patch('/messages/:id/flags', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const parsed = messageFlagsSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const updated = await setMessageFlags({ messageId: id, userId, ...parsed.data })
    if (!updated) {
      const exists = await findMessageById(id)
      return reply
        .status(exists ? 403 : 404)
        .send(error(exists ? 403 : 404, exists ? '无权修改该消息' : '消息不存在'))
    }
    // 2026-10-28:这条响应会被客户端拿去**替换**本地那条消息,所以票必须取自库面 ——
    // 缺省 null 会把用户已有的点赞在"钉一下"之后洗掉(写路由不是读面,更不该拿缺省冒充结果)。
    const flagsRatings = await listMessageFeedbackRatings(userId, [updated.id])
    return reply.send(
      success({ message: serializeMessage(updated, flagsRatings.get(updated.id) ?? null) }),
    )
  })

  // POST /messages/:id/edit - 编辑一条 AI 消息 = 在同一版本族里落一个新 sibling 版本
  // 刻意不覆写原行(票59 定的存储模型):覆写就把"可回退的多版本"这一维抹成了单点历史。
  server.post('/messages/:id/edit', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const parsed = editAiMessageSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const result = await editAiMessageAsVersion({
        messageId: id,
        userId,
        content: parsed.data.content,
      })
      return reply.send(
        success({
          message: serializeMessage(result.message),
          rootId: result.rootId,
          siblingIndex: result.siblingIndex,
        }),
      )
    } catch (err) {
      // 拒绝身份按 code 分流(门 206):角色不符是调用方的输入错(400),主体不符是不存在(404),
      // 服务端故障才是 500 —— 三型不得混在一个码里,也不得靠错误文本互相认。
      if (err instanceof MessageEditRejectedError) {
        const status = err.code === 'not_assistant' ? 400 : 404
        return reply.status(status).send(error(status, err.message))
      }
      request.log.error({ err }, '编辑 AI 消息失败')
      return reply.status(500).send(error(500, '编辑失败'))
    }
  })

  // POST /conversations/:id/regenerate - 重新生成
  // 2026-08-30 立;票59(2026-10-07)改 sibling 语义:不再物理删除 —— 目标 AI 消息保留为
  // 版本族根,返回 rootId/nextSiblingIndex 供后续新回复以 sibling 身份入族
  // (createMessage 已放通 parentMessageId/siblingIndex),版本切换由前端复用 CanvasVersionMenu 交互(2/3、3/3)。
  server.post('/conversations/:id/regenerate', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const owned = await ensureOwnedConversation(id, userId, reply)
    if (!owned.conversation) return

    const parsed = regenerateSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    try {
      const result = await regenerateConversationMessages(id, parsed.data.messageId)
      return reply.send(success(result))
    } catch (err) {
      request.log.error({ err }, '重新生成失败')
      return reply.code(500).send(error(500, '重新生成失败,请稍后重试'))
    }
  })

  // POST /conversations/:id/edit-rerun - 编辑重跑(2026-09-12 立,四竞品对齐 P0-1)
  // 遵循统一工程规范),并删除其后的所有消息;
  // 前端随后以新内容复用 sendMessage(regenerate 模式)重新流式生成回复。
  // 2026-09-15 补回:被 65ecb9dd9 误删,而 api-client 的 editAndRerunConversation 仍在调用。
  server.post('/conversations/:id/edit-rerun', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const owned = await ensureOwnedConversation(id, userId, reply)
    if (!owned.conversation) return

    const parsed = editRerunSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    try {
      const message = await editMessageAndTruncateAfter(
        id,
        parsed.data.messageId,
        parsed.data.content,
      )
      // 票71 第二切片:编辑是**同一条消息的内容修订**(不是新版本行),故发 message:patched。
      // 载荷用 snapshot(全量自包含)—— 本路径的修订粒度是"整段重写",不是流式增量。
      // 刻意不 await:rev 分配要过 Redis,断网时 ioredis 会把命令排队 ⇒ 等它等于把
      // 一个下行信号的可用性绑到写接口的时延上。失败出声、不改响应(与 D153 同一条纪律)。
      void server
        .broadcastChatMessagePatched({
          conversationId: id,
          memberUserIds: [owned.conversation.userId],
          messageId: message.id,
          kind: 'snapshot',
          content: message.content,
          ...(message.reasoning ? { reasoning: message.reasoning } : {}),
          // 刻意不带 at:emittedAt 是"本次变更的生产时刻"(仅诊断),而 message.createdAt
          // 是这条消息的创建时刻 —— 拿它冒充修订时刻,诊断时会把"刚改的"读成"很久以前"。
        })
        .catch((err: unknown) => {
          request.log.warn(
            { err, conversationId: id, messageId: message.id },
            'chat 消息修订房间广播发射失败(写库已成功,另一端退回打开会话时拉取)',
          )
        })
      return reply.send(success({ message: serializeMessage(message) }))
    } catch (err) {
      request.log.error({ err }, '编辑重跑失败')
      const msg = err instanceof Error ? err.message : '编辑重跑失败'
      const isNotFound = msg.includes('不存在或不属于')
      return reply.code(isNotFound ? 404 : 500).send(error(isNotFound ? 404 : 500, msg))
    }
  })

  // POST /conversations/:id/branch - 分支/回退(票 60 服务端分叉的现行唯一端点)
  // 2026-08-30 立:基于指定消息(含该消息)之前的内容创建新会话,旧会话原样保留。
  // 票 60 收口(2026-10-25):响应补 fork 族信息;带 clientRequestId 时幂等(重放 → 200 + replayed);
  // 分叉点消息级越权/不存在 → 404,幂等键冲突 → 409(按错误类型分流,不比对文本)。
  server.post('/conversations/:id/branch', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    // 身份只来自令牌主体:body 里的任何 userId 字段都不参与分支的归属判定
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const owned = await ensureOwnedConversation(id, userId, reply)
    if (!owned.conversation) return

    const parsed = branchSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    try {
      const result = await branchConversationFrom(id, parsed.data.messageId, {
        userId,
        title: parsed.data.title,
        model: parsed.data.model,
        clientRequestId: parsed.data.clientRequestId,
      })
      return reply.status(result.replayed ? 200 : 201).send(
        success({
          conversation: serializeConversation(result.conversation),
          // 族信息:分叉点在源会话里的族根与版本号(与票59 sibling 语义同源)
          fork: {
            sourceConversationId: id,
            forkedFromMessageId: result.forkedFromMessageId,
            sourceRootId: result.sourceRootId,
            sourceSiblingIndex: result.sourceSiblingIndex,
            messageCount: result.copiedMessageCount,
          },
          replayed: result.replayed,
        }),
      )
    } catch (err) {
      if (err instanceof ForkIdempotencyConflictError) {
        return reply.status(409).send(error(409, err.message))
      }
      if (err instanceof ForkSourceRejectedError) {
        // 不区分"消息不存在"与"消息不属于该会话":对外一致 404,不泄露他人消息 id 有效性
        return reply.status(404).send(error(404, err.message))
      }
      request.log.error({ err }, '创建分支失败')
      return reply.code(500).send(error(500, '创建分支失败,请稍后重试'))
    }
  })

  // POST /conversations/:id/favorite - 收藏对话
  server.post('/conversations/:id/favorite', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const owned = await ensureOwnedConversation(id, userId, reply)
    if (!owned.conversation) return

    const created = await favoriteConversation(userId, id)
    return reply.status(created ? 201 : 200).send(success({ favorited: true, created }))
  })

  // DELETE /conversations/:id/favorite - 取消收藏
  server.delete('/conversations/:id/favorite', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    // 取消收藏前仍校验对话归属，避免越权操作
    const owned = await ensureOwnedConversation(id, userId, reply)
    if (!owned.conversation) return

    await unfavoriteConversation(userId, id)
    return reply.send(success({ unfavorited: true }))
  })

  // POST /messages/feedback - 消息点赞/点踩落库(D49①,2026-09-23):此前右键反馈仅 toast
  // D64⑤(2026-09-26):问卷化扩展 —— reason(五类原因)/comment(≤500)可选字段;
  // 旧载荷(仅 messageId+rating)完全兼容,未传扩展字段时行为不变。
  server.post('/messages/feedback', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const parsed = z
      .object({
        messageId: z.string().uuid(),
        rating: z.enum(['like', 'dislike']),
        // D64⑤ 可选扩展载荷:旧客户端不传 ⇒ 完全兼容
        reason: z.enum(['inaccurate', 'incomplete', 'offTopic', 'style', 'other']).optional(),
        comment: z.string().max(500).optional(),
      })
      .safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    // 问卷载荷:comment trim 后为空视同未填,不落脏数据;两者皆空 = 纯评分(D49① 原语义)
    const comment = parsed.data.comment?.trim() || undefined
    const survey =
      parsed.data.reason || comment ? { reason: parsed.data.reason, comment } : undefined

    const result = await rateChatMessage(userId, parsed.data.messageId, parsed.data.rating, survey)
    if (!result.ok) {
      // 不区分"不存在"与"无权":对外一致 404,不泄露他人消息 id 有效性
      return reply.status(404).send(error(404, '消息不存在或无权操作'))
    }
    return reply.send(success({ rated: true, rating: parsed.data.rating }))
  })

  // DELETE /messages/:id/feedback - 撤销一条消息的赞/踩(2026-10-28,读完回)
  //
  // 为什么需要它:rateChatMessage 是 upsert(一人一消息一票,改票覆盖),但"投了想收回"
  // 此前无门 —— 用户只能把 dislike 改成 like,永远回不到"未表态"。撤销 = 删票行 +
  // 连带撤回 D64⑤ 问卷附言(见 clearChatMessageRating 注释里的孤儿记录论证)。
  // 幂等:本来就无票也回 200 —— 界面上"再点一次已选中的键"必须安静成功,
  // 不能因为客户端时序撞了重复请求就把 404 顶给用户看(那不是"不存在",是"已经是目标态")。
  // 归属判据仍在库层(消息存在 ∧ 会话属主),路由只做入参形状;不存在与无权对外同为 404。
  server.delete('/messages/:id/feedback', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const { id } = idParam.parse(request.params)
    const result = await clearChatMessageRating(request.userId, id)
    if (!result.ok) return reply.status(404).send(error(404, '消息不存在或无权操作'))
    return reply.send(success({ rated: false, rating: null }))
  })

  // GET /favorites - 收藏对话列表
  server.get('/favorites', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const parsed = paginationSchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    const { list, total } = await findFavoriteConversations(userId, {
      page: parsed.data.page,
      pageSize: parsed.data.pageSize,
    })

    return reply.send(
      success({
        favorites: list.map((row) => ({
          ...serializeConversation(row),
          favoriteId: row.favoriteId,
          favoriteCreatedAt: row.favoriteCreatedAt,
        })),
        page: parsed.data.page,
        pageSize: parsed.data.pageSize,
        total,
      }),
    )
  })

  // POST /conversations/:id/clear - 清空对话消息（保留对话）
  server.post('/conversations/:id/clear', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const owned = await ensureOwnedConversation(id, userId, reply)
    if (!owned.conversation) return

    const cleared = await clearMessages(id)
    return reply.send(success({ cleared: cleared.length > 0 }))
  })

  // POST /conversations/:id/archive - 归档对话
  server.post('/conversations/:id/archive', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const owned = await ensureOwnedConversation(id, userId, reply)
    if (!owned.conversation) return

    const updated = await archiveConversation(id)
    // D153:归档态是沉默分叉最重的一型(另一端侧栏里这行还在,点开才发现已归档)
    broadcastConversationMeta(request, userId, id, ['archive'], updated.updatedAt, {
      archive: true,
    })
    return reply.send(success({ conversation: serializeConversation(updated) }))
  })

  // DELETE /conversations/:id/archive - 取消归档
  server.delete('/conversations/:id/archive', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const owned = await ensureOwnedConversation(id, userId, reply)
    if (!owned.conversation) return

    const updated = await unarchiveConversation(id)
    // D153:与归档同形 —— 取消归档同样是"另一端看不出来"的沉默变更
    broadcastConversationMeta(request, userId, id, ['archive'], updated.updatedAt, {
      archive: false,
    })
    return reply.send(success({ conversation: serializeConversation(updated) }))
  })

  // GET /conversations/:id/export - 导出对话消息(md/txt)
  server.get('/conversations/:id/export', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const owned = await ensureOwnedConversation(id, userId, reply)
    if (!owned.conversation) return

    const formatQuery = z.object({ format: z.enum(['txt', 'md', 'zip']).default('md') })
    const parsed = formatQuery.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const fmt = parsed.data.format

    const messages = await findMessagesForExport(id)
    const title = owned.conversation.title

    if (fmt === 'zip') {
      // 会话日志导出包:Markdown / 原始消息 JSON / manifest 三件套。
      // 序列化规则与 Web 端「复制为 Markdown」共用 @ihui/shared/chat 的同一份实现。
      const exportedAt = new Date().toISOString()
      const exportMessages: ConversationExportMessage[] = messages.map((m) => {
        const metadata = (m.metadata ?? {}) as Record<string, unknown>
        return {
          id: m.id,
          role: m.role,
          content: m.content,
          createdAt: m.createdAt instanceof Date ? m.createdAt.toISOString() : String(m.createdAt),
          model: typeof metadata.model === 'string' ? metadata.model : null,
          reasoning: m.reasoning ?? null,
          toolCalls: normalizeExportToolCalls(metadata.toolCalls),
        }
      })
      const mtime = new Date(exportedAt)
      const zip = buildZipStore(
        [
          {
            name: 'conversation.md',
            data: buildConversationMarkdown(title, exportMessages, {
              user: 'user',
              assistant: 'assistant',
              toolCalls: 'tool calls',
            }),
            mtime,
          },
          {
            name: 'messages.json',
            data: buildConversationMessagesJson(title, exportMessages, exportedAt),
            mtime,
          },
          {
            name: 'manifest.json',
            data: buildConversationExportManifestJson({
              conversationId: id,
              title,
              messages: exportMessages,
              exportedAt,
              model: typeof owned.conversation.model === 'string' ? owned.conversation.model : null,
              createdAt: owned.conversation.createdAt.toISOString(),
              updatedAt: owned.conversation.updatedAt.toISOString(),
            }),
            mtime,
          },
        ],
        { mtime },
      )
      reply
        .header(
          'Content-Disposition',
          `attachment; filename="conversation-${id}.zip"; filename*=UTF-8''${encodeURIComponent(
            `${sanitizeExportTitle(title)}.zip`,
          )}`,
        )
        .header('Content-Length', zip.length)
        .type('application/zip')
        .send(zip)
      return
    }

    if (fmt === 'md') {
      const parts = [`# ${plainTitleText(title, 255) ?? sanitizeExportTitle(title)}\n`]
      for (const m of messages) {
        parts.push(`## ${m.role} - ${new Date(m.createdAt).toISOString()}\n\n${m.content}\n`)
      }
      const content = parts.join('\n')
      reply
        .header('Content-Disposition', `attachment; filename="conversation-${id}.md"`)
        .type('text/markdown')
        .send(content)
    } else {
      const parts: string[] = []
      for (const m of messages) {
        parts.push(`[${m.role}] ${new Date(m.createdAt).toISOString()}\n${m.content}\n`)
      }
      const content = parts.join('\n')
      reply
        .header('Content-Disposition', `attachment; filename="conversation-${id}.txt"`)
        .type('text/plain')
        .send(content)
    }
  })

  // POST /conversations/:id/compress - 压缩对话上下文(调用 ai-service)
  server.post('/conversations/:id/compress', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const owned = await ensureOwnedConversation(id, userId, reply)
    if (!owned.conversation) return

    const parsed = compressSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { targetChars } = parsed.data

    const messages = await findMessagesForExport(id)
    const conversationText = messages.map((m) => `[${m.role}] ${m.content}`).join('\n\n')
    const llmMessages = [
      {
        role: 'system',
        content: `你是对话压缩助手。请把以下对话压缩到 ${targetChars} 字符以内,保留关键信息、用户意图、AI 回答要点,不要丢失重要上下文。直接输出压缩后的对话内容,不要附加说明。`,
      },
      { role: 'user', content: conversationText },
    ]

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 5 * 60 * 1000)
    // 2026-11-26:压缩也是真实 LLM 调用,且没有 conversationId/messageId 回调票,
    // 必须网关侧预扣 + 按 usage 结算;否则 /conversations/:id/compress 是免费模型口子。
    const compressModel = owned.conversation.model || FALLBACK_MODEL
    const compressPromptTokens = Math.max(1, estimateMessagesTokens(llmMessages as ChatMessage[]))
    const compressReference = `chat-compress:${id}:${request.id}`
    const compressAllowed = await ensureLlmPointsBalance(
      request,
      reply,
      compressModel,
      compressPromptTokens,
      readMaxCompletionTokens(request.body, 8192),
      { source: 'llm_chat', referenceId: compressReference },
    )
    if (!compressAllowed) {
      clearTimeout(timeout)
      return
    }
    let aiResult: {
      content?: string
      model?: string
      usage?: unknown
      stub?: boolean
      error?: string
    }
    try {
      // aiServiceFetch:透传用户 JWT(ai-service jwt_auth 强制鉴权,裸 fetch 恒 401)
      const resp = await aiServiceFetch(request, '/api/llm/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: llmMessages,
          // 优先对话配置的模型(请求上下文),回退环境变量默认(LITELLM_MODEL)
          model: owned.conversation.model || FALLBACK_MODEL,
        }),
        signal: controller.signal,
      })
      if (!resp.ok) {
        const errText = await resp.text().catch(() => '')
        request.log.warn(
          {
            upstreamStatus: resp.status,
            upstreamBody: truncateUpstreamLogBody(errText),
          },
          '对话压缩调用上游失败(原文仅写服务端日志,不回客户端)',
        )
        await releasePointsHold({
          userId,
          source: 'llm_chat',
          referenceId: compressReference,
        }).catch(() => undefined)
        return reply
          .status(502)
          .send(error(502, COMPRESS_FAILED_MESSAGE, COMPRESS_UPSTREAM_ERROR_CODE))
      }
      aiResult = (await resp.json()) as typeof aiResult
    } catch (e) {
      request.log.warn({ err: e }, '对话压缩调用上游异常(原文仅写服务端日志,不回客户端)')
      await releasePointsHold({ userId, source: 'llm_chat', referenceId: compressReference }).catch(
        () => undefined,
      )
      return reply
        .status(502)
        .send(error(502, COMPRESS_FAILED_MESSAGE, COMPRESS_UPSTREAM_ERROR_CODE))
    } finally {
      clearTimeout(timeout)
    }

    if (aiResult.error) {
      request.log.warn(
        { upstreamError: truncateUpstreamLogBody(String(aiResult.error)) },
        '对话压缩上游返回业务错误(原文仅写服务端日志,不回客户端)',
      )
      await releasePointsHold({ userId, source: 'llm_chat', referenceId: compressReference }).catch(
        () => undefined,
      )
      return reply
        .status(502)
        .send(error(502, COMPRESS_FAILED_MESSAGE, COMPRESS_UPSTREAM_ERROR_CODE))
    }

    const content = aiResult.content ?? ''
    const usageObj =
      typeof aiResult.usage === 'object' && aiResult.usage !== null
        ? (aiResult.usage as {
            prompt_tokens?: number
            completion_tokens?: number
            total_tokens?: number
          })
        : undefined
    const promptUsed = Math.max(
      0,
      Number(usageObj?.prompt_tokens ?? compressPromptTokens) || compressPromptTokens,
    )
    const completionUsed = Math.max(
      0,
      Number(usageObj?.completion_tokens ?? 0) ||
        (usageObj?.total_tokens ? Math.max(0, Number(usageObj.total_tokens) - promptUsed) : 0) ||
        Math.max(1, Math.ceil(content.length / 2)),
    )
    try {
      await settleLlmPointsUsage({
        userId,
        modelId: aiResult.model?.trim() || compressModel,
        promptTokens: promptUsed,
        completionTokens: completionUsed,
        source: 'llm_chat',
        description: `对话压缩 ${compressModel}`,
        referenceId: compressReference,
        holdReferenceId: compressReference,
      })
    } catch (e) {
      request.log.error({ err: e, userId, compressReference }, '[chat/compress] 积分结算失败')
    }
    await saveCompressedContext(id, content)

    return reply.send(
      success({
        content,
        model: aiResult.model,
        usage: aiResult.usage,
        originalChars: conversationText.length,
        compressedChars: content.length,
      }),
    )
  })

  // POST /compact — API 端手动压缩上下文(2026-09-02 立,对齐 CLI /compact + /chat/stream 自动压缩)
  // 契约:POST /api/chat/compact,body { conversationId }(web 端代理同构,字段命名保持驼峰)。
  // 语义:无视 88% 自动压缩触发阈值立即压缩,复用 /chat/stream 自动压缩同一套管线:
  // LLM 语义摘要(缓存命中优先)→ compressContextIfNeeded → 归档落库 → replaceMessages 持久化。
  // 手动压缩触发方式(CLI /compact 同构):伪造 contextLimit = max(2000, ceil(tokens / 0.87))
  // 并显式传 triggerRatio = 0.87 —— ceil(t/0.87)*0.87 ∈ [t, t+0.87) ⊂ [t, t+1),floor 后恰为 t,
  // 触发检查 originalTokens < triggerThreshold 恒不成立 → 必然进入压缩;
  // 压缩目标 targetRatio(0.6) × 伪造 limit ≈ 当前 ~69% tokens。
  // 响应 schema(success.data):
  //   - 压缩成功:{ compressed: true, originalTokens, compressedTokens, removedCount, trigger }
  //   - 消息太少:{ compressed: false, reason: 'too_few_messages', ... }(200,前端据此提示不报错)
  //   - 压不动:  { compressed: false, reason: 'incompressible', originalTokens, compressedTokens, ... }
  //   - 会话不存在/无权限:404(不泄露资源存在性);归档落库失败仅 console.warn 降级不阻塞。
  server.post('/compact', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const parsed = compactSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const conversationId = parsed.data.conversationId

    // 会话归属校验:不存在或非本人会话一律 404(与现有会话端点语义一致,不泄露存在性)
    const conversation = await findConversationById(conversationId)
    if (!conversation || conversation.userId !== userId) {
      return reply.status(404).send(error(404, '对话不存在或无权限'))
    }

    // 全量消息(findMessagesForExport 无分页上限),映射为压缩包 ChatMessage,
    // 与 /chat/stream 自动压缩的输入形态一致(仅 role/content,metadata 随压缩丢弃)
    const rows = await findMessagesForExport(conversationId)
    const messages: ChatMessage[] = rows.map((m) => ({
      role: m.role as ChatMessage['role'],
      content: m.content,
    }))

    // ① 消息太少,无压缩价值:200 + reason(不报错),token 字段保持响应 schema 统一
    if (messages.length < 3) {
      const tokens = Math.floor(estimateMessagesTokens(messages))
      return reply.send(
        success({
          compressed: false,
          reason: 'too_few_messages',
          originalTokens: tokens,
          compressedTokens: tokens,
          removedCount: 0,
        }),
      )
    }

    const conversationTail = conversationId.slice(-4)
    const forcedLimit = Math.max(
      2000,
      Math.ceil(Math.floor(estimateMessagesTokens(messages)) / 0.87),
    )

    // ② LLM 语义摘要(缓存命中优先,未命中实时生成;失败返回 null → 共享包静默降级规则摘要),
    //    与 /chat/stream 自动压缩同一套 [SemanticSummary] 管线。手动压缩立即执行,无需 70% 预热。
    let customSummary = getCachedSemanticSummary(conversationId, messages)
    if (customSummary !== null) {
      console.warn('[SemanticSummary] cache hit:', {
        conversationTail,
        summaryLength: customSummary.length,
      })
    } else {
      customSummary = await generateSemanticSummary(
        request,
        messages,
        conversation.model ?? undefined,
        conversationId,
      )
      console.warn(
        customSummary !== null ? '[SemanticSummary] generated:' : '[SemanticSummary] degraded:',
        { conversationTail, model: conversation.model ?? undefined },
      )
    }

    // ③ 手动压缩:伪造 contextLimit + triggerRatio 0.87 使触发检查自然通过(见函数头注释)
    const result = compressContextIfNeeded(messages, {
      contextLimit: forcedLimit,
      triggerRatio: 0.87,
      customSummary: customSummary ?? undefined,
    })
    console.warn('[Compaction][manual] result:', {
      conversationTail,
      compressed: result.compressed,
      trigger: result.trigger,
      originalTokens: result.originalTokens,
      compressedTokens: result.compressedTokens,
      removedCount: result.removedCount,
    })

    // ④ 无可压缩空间(trigger 'none':伪造阈值下 tokens 仍不足,如上下文本身很小;
    //    'incompressible':摘要/截断降级后仍压不动):200 + reason,保持原样
    if (!result.compressed) {
      return reply.send(
        success({
          compressed: false,
          reason: 'incompressible',
          originalTokens: result.originalTokens,
          compressedTokens: result.compressedTokens,
          removedCount: result.removedCount,
          trigger: result.trigger,
        }),
      )
    }

    // ⑤ 原子性持久化压缩结果(与 /chat/stream 自动压缩同一套 replaceMessages 管线):
    //    删除旧消息 + 批量插入压缩后消息。失败视为压缩未生效,返回 500 由前端提示重试
    try {
      await replaceMessages(conversationId, result.messages, request.userId)
    } catch (e) {
      request.log.error({ err: e, conversationId }, '手动压缩持久化失败')
      return reply.status(500).send(error(500, '压缩结果持久化失败'))
    }

    // ⑥ 归档记忆:被压缩的原始消息落库 conversation_message_archives,前端"查看原始消息"可查。
    //    旁路降级:persistMessageArchive 内部吞掉一切失败(console.warn),绝不阻塞压缩返回
    void persistMessageArchive(conversationId, messages)

    return reply.send(
      success({
        compressed: true,
        originalTokens: result.originalTokens,
        compressedTokens: result.compressedTokens,
        removedCount: result.removedCount,
        trigger: result.trigger,
      }),
    )
  })

  // POST /agent/stream — 智能体流式聊天 + conversation_id 自动管理
  // 迁移自 agent_zhs_py/api/chat.py stream_generator
  server.post('/agent/stream', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return

    const parsed = agentStreamSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { botId, userId: targetUserId, query, conversationId } = parsed.data

    // 安全校验:客户端可控的 targetUserId 必须与登录用户一致,防止越权访问他人 Agent 会话
    if (targetUserId !== request.userId)
      return reply.status(403).send(error(403, '无权操作其他用户的会话'))

    // 2026-11-28 完全弃用 Agent：本历史代理端点改为本地 LLM 执行（SSE 帧与 /ws/agent/chat 同构），
    // 不再要求 AGENT_API_KEY、不再访问 api.agent.cn；botId 既可传 Agent bot_id，也可传本地 agentId。
    const agent = (await findAgentByBotId(botId)) ?? (await findAgentByAgentId(botId))
    if (!agent) return reply.status(404).send(error(404, '智能体不存在或未上线'))

    const basePrompt = String(agent.agentPrompt ?? '').trim()
    const botName = String(agent.name ?? '').trim()
    const systemPrompt = botName
      ? `${basePrompt ? `${basePrompt}\n\n` : ''}你的名字是「${botName}」。回答时始终以「${botName}」的身份和口吻，不要自称其他 AI 产品或模型名。`
      : basePrompt
    const localModel = String(agent.agentModel ?? '').trim() || resolveDefaultChatModel()

    // 旧版会话 id 记录辅助函数依赖已不存在的 uuid 列（本路由此前必然 500），本地化后
    // 改为只认客户端传入的 conversation_id，缺省即新开本地会话。
    const localConvId = conversationId || `local_${randomUUID()}`
    const histKey = `${targetUserId}:${botId}`
    const hist = agentHttpHistories.get(histKey) ?? []
    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = []
    if (systemPrompt) messages.push({ role: 'system', content: systemPrompt })
    for (const h of hist.slice(-12)) messages.push(h)
    messages.push({ role: 'user', content: query })

    // P1 修复:补齐 SSE 连接清理 — hijack + AbortController + close 监听 + 超时兜底
    reply.hijack()
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    })

    const controller = new AbortController()
    const onClose = () => controller.abort()
    request.raw.on('close', onClose)

    // 5 分钟兜底超时,防止上游挂住导致连接泄漏
    const timeoutGuard = setTimeout(() => controller.abort(), 5 * 60 * 1000)

    // 本地计费与 /ws/agent/chat 同口径：预扣 → 结算，失败释放
    const billingReference = `chat-agent:${targetUserId}:${randomUUID()}`
    const billing = await reserveLlmPoints({
      userId: targetUserId,
      modelId: localModel,
      promptTokens: Math.max(1, estimateTokens(messages.map((m) => m.content).join('\n'))),
      maxCompletionTokens: DEFAULT_MAX_COMPLETION_TOKENS,
      source: 'llm_chat',
      referenceId: billingReference,
    }).catch(() => null)
    if (!billing?.ok) {
      reply.raw.write(
        `data: ${JSON.stringify({ error: billing?.message ?? '积分服务暂不可用,请稍后重试' })}\n\n`,
      )
      reply.raw.end()
      return
    }

    let fullAnswer = ''
    let usage: {
      prompt_tokens?: number
      completion_tokens?: number
      total_tokens?: number
    } | null = null
    try {
      // 传 null 让 aiServiceFetchStream 注入内部系统票据：本路由的鉴权主体是普通用户，
      // 若透传用户 JWT，ai-service 会按"该模型仅系统管理员可用"拒绝 403（WS 链路同样走系统票据）。
      const resp = await aiServiceFetchStream(null, '/api/llm/complete/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages,
          model: localModel,
          system_prompt: systemPrompt || undefined,
          metadata: { userId: targetUserId, provider: 'local' },
        }),
        signal: controller.signal,
      })
      if (!resp.ok || !resp.body) {
        const errText = await resp.text().catch(() => '')
        reply.raw.write(
          `data: ${JSON.stringify({ error: `本地模型服务 ${resp.status}: ${errText.slice(0, 120)}` })}\n\n`,
        )
        return
      }
      const reader = resp.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          const s = line.endsWith('\r') ? line.slice(0, -1) : line
          if (!s.startsWith('data:')) continue
          const jsonStr = s.slice(5).trim()
          if (!jsonStr) continue
          let ev: Record<string, unknown>
          try {
            ev = JSON.parse(jsonStr) as Record<string, unknown>
          } catch {
            continue
          }
          if (ev.type === 'chunk' && typeof ev.content === 'string' && ev.content) {
            fullAnswer += ev.content
            reply.raw.write(
              `data: ${JSON.stringify({
                event: 'conversation.message.delta',
                data: {
                  id: `local_${Date.now()}`,
                  conversation_id: localConvId,
                  bot_id: botId,
                  role: 'assistant',
                  type: 'answer',
                  content: ev.content,
                  content_type: 'text',
                },
              })}\n\n`,
            )
          } else if (ev.type === 'done') {
            if (typeof ev.usage === 'object' && ev.usage !== null) {
              usage = ev.usage as {
                prompt_tokens?: number
                completion_tokens?: number
                total_tokens?: number
              }
            }
          } else if (ev.type === 'error') {
            reply.raw.write(
              `data: ${JSON.stringify({ event: 'conversation.chat.failed', message: String(ev.message ?? '本地模型服务异常') })}\n\n`,
            )
            return
          }
        }
      }
      // 会话 id 随本轮 SSE 帧回传，前端下次原样带回即可
      hist.push({ role: 'user', content: query })
      if (fullAnswer) hist.push({ role: 'assistant', content: fullAnswer })
      agentHttpHistories.set(histKey, hist.slice(-24))
      // 与 /ws/agent/chat 同表落库，失败忽略
      try {
        await db.insert(agentChatHistory).values([
          { botId, conversationId: localConvId, role: 'user', content: query },
          {
            botId,
            conversationId: localConvId,
            role: 'assistant',
            content: fullAnswer || '(empty)',
          },
        ])
      } catch {
        /* 历史落库失败不影响本轮输出 */
      }
      await settleLlmPointsUsage({
        userId: targetUserId,
        modelId: localModel,
        promptTokens:
          Number(usage?.prompt_tokens ?? 0) ||
          Math.max(1, estimateTokens(messages.map((m) => m.content).join('\n'))),
        completionTokens:
          Number(usage?.completion_tokens ?? 0) || Math.max(1, estimateTokens(fullAnswer)),
        source: 'llm_chat',
        description: `HTTP agent-local ${localModel}`,
        referenceId: billingReference,
        holdReferenceId: billingReference,
      }).catch(() => undefined)
      reply.raw.write(
        `data: ${JSON.stringify({ event: 'conversation.chat.completed', data: { conversation_id: localConvId, bot_id: botId } })}\n\n`,
      )
    } catch (e) {
      await releasePointsHold({
        userId: targetUserId,
        source: 'llm_chat',
        referenceId: billingReference,
      }).catch(() => undefined)
      // 客户端断开导致的 AbortError 不写错误帧
      if (!(e instanceof Error && e.name === 'AbortError')) {
        // 2026-10-31 安全强化第 13 批:错误帧固定文案 —— fetch/上游错误原文可能带
        // 内网主机与上游响应片段,响应面不回传,细节进日志
        request.log.error({ err: e }, '[agent-local] 流式执行失败')
        reply.raw.write(`data: ${JSON.stringify({ error: '流式生成失败,请稍后重试' })}\n\n`)
      }
    } finally {
      clearTimeout(timeoutGuard)
      request.raw.removeListener('close', onClose)
      reply.raw.end()
    }
  })

  // POST /conversations/:id/share - 生成/获取分享token
  server.post('/conversations/:id/share', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId
    const { id } = idParam.parse(request.params)
    // BUG-50:分享有效期可选(默认 30 天),缺失或不合法时回退默认,避免前端误传导致拒绝。
    const body = z
      .object({ expiresInDays: z.number().int().min(1).max(365).optional() })
      .safeParse(request.body)
    const expiresInDays = body.success ? body.data.expiresInDays : undefined
    const conversation = await findConversationById(id)
    if (!conversation) {
      return reply.status(404).send(error(404, '对话不存在'))
    }
    if (conversation.userId !== userId) {
      return reply.status(403).send(error(403, '无权访问该对话'))
    }
    // 跳过响应脱敏：share token 字段名为 token，会被 response-sanitizer 改写为 ***
    request.skipResponseSanitization = true
    const result = await setConversationShareToken(id, userId, expiresInDays)
    return reply.send(success({ token: result.token, expiresAt: result.expiresAt }))
  })

  // DELETE /conversations/:id/share - 撤销分享(BUG-50:此前无撤销入口)
  server.delete('/conversations/:id/share', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId
    const { id } = idParam.parse(request.params)
    await removeConversationShareToken(id, userId)
    return reply.send(success({ revoked: true }))
  })

  // GET /conversations/share/:token - 公开查看分享对话
  server.get('/conversations/share/:token', async (request, reply) => {
    const { token } = z.object({ token: z.string() }).parse(request.params)
    const conversation = await findConversationByShareToken(token)
    if (!conversation) {
      return reply.status(404).send(error(404, '对话不存在或已删除'))
    }
    const messages = await findMessagesForShare(conversation.id)
    return reply.send(
      success({ conversation: serializeConversationPublic(conversation), messages }),
    )
  })

  // GET /conversations/:id/archives - 压缩归档列表(2026-09-01 立,"归档记忆"能力)
  // 列出该会话每次自动压缩落库的原始消息归档(id/message_count/created_at,不含 messages 大字段)。
  // 归属校验:不存在或不属于当前用户一律 404(不泄露会话存在性)。
  server.get('/conversations/:id/archives', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id } = idParam.parse(request.params)
    const conversation = await findConversationById(id)
    if (!conversation || conversation.userId !== userId) {
      return reply.status(404).send(error(404, '对话不存在'))
    }

    const archives = await listMessageArchives(id)
    return reply.send(success({ archives }))
  })

  // GET /conversations/:id/archives/:archiveId - 压缩归档详情(含被压缩的原始消息 messages)
  // 查询限定 conversationId + archiveId 双条件,防跨会话越权读取归档。
  server.get('/conversations/:id/archives/:archiveId', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId

    const { id, archiveId } = z
      .object({ id: z.string(), archiveId: z.string() })
      .parse(request.params)
    const conversation = await findConversationById(id)
    if (!conversation || conversation.userId !== userId) {
      return reply.status(404).send(error(404, '对话不存在'))
    }

    const archive = await findMessageArchive(id, archiveId)
    if (!archive) {
      return reply.status(404).send(error(404, '归档不存在'))
    }
    return reply.send(success({ archive }))
  })

  // =============================================================================
  // G-962 批 4a(C 组)#66-67:聊天设置(userPreferences group=preferences,键前缀 chat.settings.)
  // 消费方:apps/web (main)/chat/settings(PUT {model,temperature,maxTokens,systemPrompt?})
  //        apps/cli chat-subcommands(GET,校验 data.model)
  // =============================================================================

  const CHAT_SETTINGS_PREFIX = 'chat.settings.'
  const chatSettingsPutSchema = z.object({
    model: z.string().min(1).max(128),
    temperature: z.coerce.number().min(0).max(2),
    maxTokens: z.coerce.number().int().min(1).max(2_000_000),
    systemPrompt: z.string().max(20_000).optional(),
  })

  // GET /settings — 当前用户聊天设置(未配置的键回 null;model 兜底部署默认 LITELLM_MODEL)
  server.get('/settings', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const { list } = await findUserPreferences(request.userId, USER_PREFERENCE_GROUPS.preferences)
    const saved: Record<string, string> = {}
    for (const row of list) {
      if (row.key.startsWith(CHAT_SETTINGS_PREFIX) && row.value !== null) {
        saved[row.key.slice(CHAT_SETTINGS_PREFIX.length)] = row.value
      }
    }
    const parseNumber = (v: string | undefined): number | null => {
      if (v === undefined) return null
      const n = Number(v)
      return Number.isFinite(n) ? n : null
    }
    return reply.send(
      success({
        model: saved.model ?? FALLBACK_MODEL ?? null,
        temperature: parseNumber(saved.temperature),
        maxTokens: parseNumber(saved.maxTokens),
        systemPrompt: saved.systemPrompt ?? null,
      }),
    )
  })

  // PUT /settings — 保存聊天设置(4 键 upsert;systemPrompt 缺省 = 不修改)
  server.put('/settings', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId
    const parsed = chatSettingsPutSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { model, temperature, maxTokens, systemPrompt } = parsed.data
    await upsertUserPreference(
      userId,
      USER_PREFERENCE_GROUPS.preferences,
      `${CHAT_SETTINGS_PREFIX}model`,
      model,
    )
    await upsertUserPreference(
      userId,
      USER_PREFERENCE_GROUPS.preferences,
      `${CHAT_SETTINGS_PREFIX}temperature`,
      String(temperature),
    )
    await upsertUserPreference(
      userId,
      USER_PREFERENCE_GROUPS.preferences,
      `${CHAT_SETTINGS_PREFIX}maxTokens`,
      String(maxTokens),
    )
    if (systemPrompt !== undefined) {
      await upsertUserPreference(
        userId,
        USER_PREFERENCE_GROUPS.preferences,
        `${CHAT_SETTINGS_PREFIX}systemPrompt`,
        systemPrompt,
      )
    }
    return reply.send(
      success({ model, temperature, maxTokens, systemPrompt: systemPrompt ?? null }),
    )
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

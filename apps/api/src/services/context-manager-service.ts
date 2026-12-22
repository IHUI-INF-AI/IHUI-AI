import { and, desc, eq } from 'drizzle-orm'

import { dbRead } from '../db/index.js'

import { zhsUserAgentContext } from '@ihui/database';
import { logger } from '../utils/logger.js';

// =============================================================================
// 类型定义
// =============================================================================

/** 对话角色。 */
export type ChatRole = 'user' | 'assistant' | 'system' | 'tool'

/** 对话消息（模型可接受格式）。 */
export interface ChatMessage {
  role: ChatRole
  content: string
  /** 关联的会话 ID（可选） */
  chatId?: string | null
  /** 关联的 agent 资源 URL（可选） */
  agentUrl?: string | null
  /** 该消息的 token 数（可选，由估算填充） */
  totalTokens?: string | null
  /** 视频比例（可选） */
  videoRatio?: string | null
}

/** 保存对话入参。 */

/** 查询历史对话入参。 */
interface GetHistoryInput {
  userUuid: string
  modelName?: string | null
  chatId?: string | null
  /** 返回的最大消息条数，默认 5 */
  limit?: number
}

/** 上下文格式化选项。 */
interface FormatContextOptions {
  /** 最大 token 数，超限时截断保留最近 N 条 */
  maxTokens?: number
  /** 模型名称（用于选择格式化策略） */
  modelName?: string
}

// =============================================================================
// Token 估算
// =============================================================================

/**
 * 估算文本的 token 数。
 *
 * 启发式规则（近似）：
 * - 中文字符：约 1 token / 字
 * - 英文：约 1 token / 4 字符
 * - 混合文本：按字符类型加权平均
 *
 * 此估算用于上下文截断的粗略判断，不替代精确的 tokenizer。
 *
 * @param text 待估算的文本
 * @returns 估算的 token 数
 */
export function estimateTokens(text: string): number {
  if (!text) return 0

  let cjkCount = 0
  let asciiCount = 0
  let otherCount = 0

  for (const ch of text) {
    const code = ch.codePointAt(0)
    if (code === undefined) continue
    // CJK 统一表意文字 + 常见中文标点范围
    if (
      (code >= 0x4e00 && code <= 0x9fff) || // CJK 统一表意文字
      (code >= 0x3400 && code <= 0x4dbf) || // CJK 扩展 A
      (code >= 0x3000 && code <= 0x303f) || // CJK 标点
      (code >= 0xff00 && code <= 0xffef) // 全角字符
    ) {
      cjkCount++
    } else if (code < 0x80) {
      asciiCount++
    } else {
      otherCount++
    }
  }

  // 中文约 1 token/字，英文约 1 token/4 字符，其他约 1 token/2 字符
  return Math.ceil(cjkCount + asciiCount / 4 + otherCount / 2)
}

/**
 * 估算单条消息的 token 数。
 */
export function estimateMessageTokens(message: ChatMessage): number {
  const contentTokens = estimateTokens(message.content)
  // role 标签的开销（约 4 token）
  return contentTokens + 4
}

/**
 * 估算消息列表的总 token 数。
 */
export function estimateMessagesTokens(messages: ChatMessage[]): number {
  return messages.reduce((sum, m) => sum + estimateMessageTokens(m), 0)
}

// =============================================================================
// 上下文截断
// =============================================================================

/**
 * 按 token 上限截断消息列表，保留最近 N 条。
 *
 * 迁移自 Python _truncate_by_tokens。
 * 从最新消息开始向前累加，直到累计 token 超过 maxTokens 为止，
 * 保留未超限的所有消息（保持原始顺序）。
 *
 * @param messages 原始消息列表（按时间升序）
 * @param maxTokens 最大 token 数
 * @returns 截断后的消息列表（保持时间升序）
 */
function truncateByTokens(messages: ChatMessage[], maxTokens: number): ChatMessage[] {
  if (messages.length === 0) return []

  const result: ChatMessage[] = []
  let totalTokens = 0

  // 从最新消息开始向前遍历
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i]
    if (!msg) continue
    const msgTokens = estimateMessageTokens(msg)
    // 累加后超限则停止（至少保留 1 条最新消息）
    if (totalTokens + msgTokens > maxTokens && result.length > 0) {
      break
    }
    totalTokens += msgTokens
    result.unshift(msg)
  }

  return result
}

// =============================================================================
// 上下文格式化
// =============================================================================

/**
 * 将历史对话格式化为模型可接受的消息数组。
 *
 * 迁移自 Python ContextFormatter.format_context_for_model。
 * 根据模型名称选择格式化策略，并在 maxTokens 限制内截断。
 *
 * @param messages 原始消息列表
 * @param options 格式化选项
 * @returns 格式化后的消息列表
 */
function formatContextForModel(
  messages: ChatMessage[],
  options?: FormatContextOptions,
): ChatMessage[] {
  const maxTokens = options?.maxTokens

  // 过滤空内容
  let formatted = messages.filter((m) => m.content && m.content.length > 0)

  // 按模型选择截断策略（所有模型统一使用 _default_format 逻辑）
  if (maxTokens && maxTokens > 0) {
    formatted = truncateByTokens(formatted, maxTokens)
  }

  return formatted
}

// =============================================================================
// 对话持久化
// =============================================================================

/**
 * 保存一条对话记录到 zhs_user_agent_context 表。
 *
 * 迁移自 Python ConversationContextManager.save_conversation。
 *
 * @param input 对话入参
 * @returns 是否保存成功
 */

/**
 * 获取用户历史对话并格式化为模型可接受的消息数组。
 *
 * 迁移自 Python ConversationContextManager.get_conversation_history。
 * 查询 zhs_user_agent_context 表，按时间倒序取最近 limit 条，
 * 然后反转为时间升序，构建 user/assistant 交替的消息列表。
 *
 * @param input 查询入参
 * @returns 格式化后的消息列表（按时间升序）
 */
export async function getConversationHistory(input: GetHistoryInput): Promise<ChatMessage[]> {
  try {
    const limit = input.limit ?? 5

    const conds = [eq(zhsUserAgentContext.userUuid, input.userUuid)]
    if (input.modelName) {
      conds.push(eq(zhsUserAgentContext.contextKey, input.modelName))
    }
    if (input.chatId) {
      conds.push(eq(zhsUserAgentContext.sessionId, input.chatId))
    }

    const rows = await dbRead
      .select({
        content: zhsUserAgentContext.content,
        answer: zhsUserAgentContext.contextValue,
        chatId: zhsUserAgentContext.sessionId,
        tokens: zhsUserAgentContext.tokens,
      })
      .from(zhsUserAgentContext)
      .where(and(...conds))
      .orderBy(desc(zhsUserAgentContext.createTime))
      .limit(limit)

    const messages: ChatMessage[] = []
    // 必须先按行翻转为时间升序，再逐行展开 user/assistant；
    // 若对展平后的 messages 整体 reverse，每轮的 assistant 会跑到 user 之前。
    for (const row of [...rows].reverse()) {
      if (row.content) {
        messages.push({
          role: 'user',
          content: row.content,
          chatId: row.chatId,
        })
      }
      if (row.answer) {
        messages.push({
          role: 'assistant',
          content: row.answer,
          chatId: row.chatId,
          totalTokens: row.tokens ? String(row.tokens) : null,
        })
      }
    }

    return messages
  } catch (err) {
    logger.error('[context-manager] getConversationHistory failed', { error: err })
    return []
  }
}

/**
 * 获取用户使用历史记录（分页）。
 *
 * 迁移自 Python ConversationContextManager.get_user_history。
 *
 * @param userUuid 用户 UUID
 * @param timeType 时间范围：w=近7天 / m=近30天 / y=近365天 / a=全部
 * @param page 页码
 * @param pageSize 每页条数
 */

/**
 * 构建完整的对话上下文（历史 + 当前问题）。
 *
 * 便捷方法：查询历史对话 → 格式化 → 追加当前问题。
 *
 * @param userUuid 用户 UUID
 * @param modelName 模型名称
 * @param currentProblem 当前问题
 * @param options 选项（chatId / maxTokens / historyLimit）
 */
export async function buildContext(
  userUuid: string,
  modelName: string,
  currentProblem: string,
  options?: {
    chatId?: string | null
    maxTokens?: number
    historyLimit?: number
  },
): Promise<{
  messages: ChatMessage[]
  estimatedTokens: number
}> {
  const history = await getConversationHistory({
    userUuid,
    modelName,
    chatId: options?.chatId ?? null,
    limit: options?.historyLimit ?? 5,
  })

  const formatted = formatContextForModel(history, {
    maxTokens: options?.maxTokens,
    modelName,
  })

  // 追加当前问题
  const messages: ChatMessage[] = [...formatted, { role: 'user', content: currentProblem }]

  return {
    messages,
    estimatedTokens: estimateMessagesTokens(messages),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
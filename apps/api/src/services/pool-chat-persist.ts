// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池助手消息落库(2026-12-03 立)。
 *
 * 为什么必须单独有这一支:平台腿的助手消息由 ai-service 推理完成后回调
 * `/api/ai/callback` → BullMQ worker 落库;号池腿是 API 直接 forward,
 * 上游不会回调网关,若只把 SSE 写给客户端,刷新/换端后这一轮就消失。
 *
 * 本函数与 `ai-callback-worker.ts` 保持同一落库面:
 * - clientMessageId 是端侧占位 id,直接作为 DB 主键写入(同一 id 幂等);
 * - 已有占位行则更新,不存在则创建(带 userMessageId / parentMessageId / siblingIndex);
 * - metadata 浅合并,保留占位行已有的 pendingQuestion 等键。
 */
import type { CitationEntry } from '@ihui/types'
import { createMessage, findMessageById, updateMessage } from '../db/chat-queries.js'

export interface PoolAssistantToolCall {
  id: string
  name: string
  args: string
  result?: unknown
  isError?: boolean
}

export interface PersistPoolAssistantInput {
  conversationId: string
  userId: string
  /** 端侧占位消息 UUID(streamChat metadata.messageId) */
  messageId?: string
  userMessageId?: string
  parentMessageId?: string
  siblingIndex?: number
  content: string
  reasoning?: string
  tokens?: number
  modelId?: string
  /** 号池平台编码(如 workbuddy);不是具体账号 id */
  providerCode?: string
  toolCalls?: PoolAssistantToolCall[]
  /** 号池知识库/项目百科命中的引用;与平台腿 metadata.citations 同源同形 */
  citations?: CitationEntry[]
}

/**
 * 落库并返回保存后的消息。失败抛错由调用方决定是否吞掉 —— 流已经写给客户端,
 * 落库失败不能反向把已生成的回答抹掉。
 */
export async function persistPoolAssistantMessage(
  input: PersistPoolAssistantInput,
): Promise<unknown> {
  const metadata: Record<string, unknown> = {
    channel: 'pool',
    ...(input.modelId ? { modelId: input.modelId } : {}),
    ...(input.providerCode ? { poolProvider: input.providerCode } : {}),
    ...(input.toolCalls?.length ? { toolCalls: input.toolCalls } : {}),
    ...(input.citations?.length ? { citations: input.citations } : {}),
  }

  if (input.messageId) {
    let prevMeta: Record<string, unknown> | undefined
    try {
      const prev = await findMessageById(input.messageId)
      if (prev?.metadata && typeof prev.metadata === 'object') {
        prevMeta = prev.metadata as Record<string, unknown>
      }
    } catch {
      // 读旧 metadata 失败不阻塞落库,退化为整体覆盖(与 callback worker 同策略)
    }
    const mergedMetadata = { ...(prevMeta ?? {}), ...metadata }
    const updated = await updateMessage(input.messageId, input.userId, {
      content: input.content,
      reasoning: input.reasoning,
      tokens: input.tokens,
      metadata: mergedMetadata,
    })
    if (updated) return updated
  }

  return createMessage({
    id: input.messageId,
    conversationId: input.conversationId,
    role: 'assistant',
    content: input.content,
    reasoning: input.reasoning,
    tokens: input.tokens,
    userMessageId: input.userMessageId,
    parentMessageId: input.parentMessageId,
    siblingIndex: input.siblingIndex,
    metadata,
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

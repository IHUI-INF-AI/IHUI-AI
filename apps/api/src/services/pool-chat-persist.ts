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
import { estimateTokens } from '@ihui/shared/utils/token-estimate'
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
  /**
   * 消息级用量明细(2026-12-04 立):与平台腿 metadata.usageDetail 同键同形。
   * 号池上游不回调网关,不写这一份 ⇒ 刷新/重进会话后底部计量徽章整段消失
   * (usageByMessageId 只在流式内存里存在)。
   */
  usageDetail?: PoolUsageDetail
}

/** metadata.usageDetail 的号池落库形状(与平台腿 SSE usage 帧同源、扁平)。 */
export interface PoolUsageDetail {
  totalTokens: number
  promptTokens: number
  completionTokens: number
  /** 未知一律 null(不写 0 冒充"没有思考") */
  reasoningTokens: number | null
  /** 思考 token 是否由思考正文估算(上游未回分项时);不影响正文/总 token 与计费 */
  reasoningTokensEstimated?: boolean
  firstTokenMs: number
  durationMs: number
  model: string
  /** 号池是用户自己的账号,平台无美元成本;保持 null 与平台腿"未采到"同形 */
  costUsd: number | null
  /** 2026-12-05:落库时按当时生效 ai_pricing 算的人民币展示快照(参考费用,不是平台账单) */
  costCny?: number
  /** 快照命中的定价行生效时刻(ISO);价目后续调整不影响这条老消息 */
  pricingEffectiveAt?: string
  /** 快照来源;读侧据此知道 costCny 是按价目表算的,不是上游回传 */
  costSource?: 'ai_pricing'
}

export interface PoolUsageDetailInput {
  promptTokens: number
  completionTokens: number
  totalTokens: number
  reasoningTokens?: number | null
  /** 上游未回思考分项时,用本轮真实思考正文估算展示值(标记 estimated,不冒充上游计量) */
  reasoningText?: string
  firstTokenMs?: number
  durationMs?: number
  model: string
}

const nonNegativeInt = (value: number | undefined): number => {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : 0
  return n > 0 ? n : 0
}

/**
 * 从号池流终态组装 usageDetail。三项 token 全为 0 ⇒ 返回 undefined
 * (这一轮没有可交代的用量,不落空对象 —— 与前端"totalTokens<=0 不渲染"同判据)。
 */
export function buildPoolUsageDetail(
  input: PoolUsageDetailInput,
): PoolUsageDetail | undefined {
  const promptTokens = nonNegativeInt(input.promptTokens)
  const completionTokens = nonNegativeInt(input.completionTokens)
  const reportedTotal = nonNegativeInt(input.totalTokens)
  const totalTokens = reportedTotal > 0 ? reportedTotal : promptTokens + completionTokens
  if (totalTokens <= 0) return undefined
  const upstreamReasoning =
    typeof input.reasoningTokens === 'number' && Number.isFinite(input.reasoningTokens)
      ? nonNegativeInt(input.reasoningTokens)
      : null
  // 号池多数上游只给正文+思考文本、不回 reasoning_tokens 分项。这里只补“展示拆项”,
  // completionTokens/totalTokens 仍原样采用上游值,绝不把估算加进总量或计费。
  const estimatedReasoning =
    upstreamReasoning === null && input.reasoningText?.trim()
      ? estimateTokens(input.reasoningText)
      : null
  return {
    totalTokens,
    promptTokens,
    completionTokens,
    reasoningTokens: upstreamReasoning ?? estimatedReasoning,
    ...(estimatedReasoning !== null ? { reasoningTokensEstimated: true } : {}),
    firstTokenMs: nonNegativeInt(input.firstTokenMs),
    durationMs: nonNegativeInt(input.durationMs),
    model: input.model,
    costUsd: null,
  }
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
    ...(input.usageDetail ? { usageDetail: input.usageDetail } : {}),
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

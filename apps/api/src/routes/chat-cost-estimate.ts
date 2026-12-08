// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 聊天成本预估(2026-12-03 立)。
 *
 * 前端 `send-message.ts` 每轮发送前调 `POST /api/chat/cost-estimate` 拿
 * `{ estimatedTokensIn, estimatedTokensOut, estimatedCostUsd, priced }`,供
 * CostEstimateBar 做「发送前知情」。此前 api 侧没有这个端点(恒 404),前端
 * 静默跳过(r.success=false 不阻塞发送),成本预检等于整体空转。
 *
 * 口径与计费侧 relay-billing-service 同源:
 * - 单价取 `ai_model_config_models.input_price_per_1k / output_price_per_1k`,
 *   单位 **分/千 token**(售价,已含利润系数);
 * - 成本分 = (pricePer1k × tokens) / 1000,美元 = 分 / 100 / usdToCny();
 * - 模型没配价/查不到 → `priced: false`、costUsd=0,前端标注「仅供参考」;
 *   不拿 0 冒充「免费」。
 *
 * token 估算刻意用轻量启发式(真分词要引 tokenizer,预估精度不值这个成本):
 * CJK 一字 ≈ 一 token,其余 4 字符 ≈ 一 token,输出按输入半数估、夹在 256~1024。
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { and, desc, eq } from 'drizzle-orm'
import { aiModelConfigModels } from '@ihui/database'
import { db } from '../db/index.js'
import { checkAuth } from '../plugins/auth.js'
import { error, success } from '../utils/response.js'
import { usdToCny } from '../services/model-price-resolver.js'

const messageSchema = z.object({
  role: z.string().max(32),
  content: z.union([z.string(), z.array(z.unknown())]),
})

const bodySchema = z.object({
  model: z.string().min(1).max(128),
  messages: z.array(messageSchema).max(200).optional(),
})

/** CJK(汉字/日文假名/韩文/全角标点)按 1 字 1 token,其余按 4 字符 1 token */
function estimateTextTokens(text: string): number {
  let cjk = 0
  let other = 0
  for (const ch of text) {
    if (/[\u3000-\u303f\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(ch)) {
      cjk += 1
    } else {
      other += 1
    }
  }
  return Math.max(1, Math.round(cjk + other / 4))
}

/** content 可能是字符串或内容块数组(图文混排);非文本块只记少量固定开销 */
function estimateMessageTokens(content: string | unknown[]): number {
  if (typeof content === 'string') return estimateTextTokens(content)
  let total = 0
  for (const part of content) {
    if (part && typeof part === 'object' && 'text' in part) {
      const text = (part as { text?: unknown }).text
      if (typeof text === 'string') total += estimateTextTokens(text)
    } else {
      total += 85 // 一张图/一个附件块的粗估开销
    }
  }
  return Math.max(1, total)
}

export const chatCostEstimateRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', checkAuth)

  server.post('/cost-estimate', async (request, reply) => {
    const parsed = bodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, '参数不合法', 'INVALID_BODY'))
    }
    const { model, messages = [] } = parsed.data

    let tokensIn = 0
    for (const m of messages) {
      tokensIn += estimateMessageTokens(m.content) + 4 // 每条消息的角色/分隔开销
    }
    tokensIn = Math.max(1, tokensIn)
    const tokensOut = Math.min(1024, Math.max(256, Math.round(tokensIn / 2)))

    let priced = false
    let costUsd = 0
    try {
      const rows = await db
        .select({
          inputPricePer1k: aiModelConfigModels.inputPricePer1k,
          outputPricePer1k: aiModelConfigModels.outputPricePer1k,
        })
        .from(aiModelConfigModels)
        .where(
          and(eq(aiModelConfigModels.modelId, model), eq(aiModelConfigModels.enabled, true)),
        )
        .orderBy(desc(aiModelConfigModels.isDefault), desc(aiModelConfigModels.id))
        .limit(1)
      const row = rows[0]
      const inPrice = Number(row?.inputPricePer1k ?? 0)
      const outPrice = Number(row?.outputPricePer1k ?? 0)
      if (row && Number.isFinite(inPrice) && Number.isFinite(outPrice) && inPrice + outPrice > 0) {
        const costCents = (inPrice * tokensIn) / 1000 + (outPrice * tokensOut) / 1000
        costUsd = costCents / 100 / usdToCny()
        priced = true
      }
    } catch (e) {
      // 定价查询失败按未定价处理:估 tokens 照给,不冒绿也不冒红
      request.log.warn(e, '[chat-cost-estimate] 查模型单价失败,本次按未定价返回')
    }

    return reply.send(
      success({
        estimatedTokensIn: tokensIn,
        estimatedTokensOut: tokensOut,
        estimatedCostUsd: Math.round(costUsd * 1e6) / 1e6,
        priced,
      }),
    )
  })
}

export default chatCostEstimateRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

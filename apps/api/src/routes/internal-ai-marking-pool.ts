// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 教育 AI 批改「个人号池算力」内网端点（2026-12-22 立，李总定规：批改只用自己个人账户的算力）。
 *
 * 鉴权：内部短期票 scope=ai-marking-pool（主体 service:ai-service），只经 ai-service 调用。
 * 端点（均在 /api/internal/ai-marking 下）：
 * - GET  /pool-vision-models?userId=  该用户个人号池里可用的视觉模型（全局目录 + 本人可调度号）
 * - POST /pool-complete               用该用户个人号池跑一次 chat 补全
 *
 * 口径（硬约束）：
 * - 选号只走 forwardToChannel({ poolScope:'personal', userId })，即仅 owner_user_id=userId 的号；
 * - 不进入渠道 key 池（那是平台成本）、不回退 ai-service（防回环）、不写调用记录、不扣智汇值；
 * - 个人号池没有可用账号 / 视觉模型时返回明确原因，绝不静默改用运营池或官方 key；
 * - 模型/选号规则全部复用转发器既有实现（resolvePoolProviders / selectAccountCandidates），不另立第二套。
 */
import type { FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'
import { z } from 'zod'
import { and, eq, inArray, isNull, or } from 'drizzle-orm'
import { aiModelConfig, aiModelConfigModels, aiRelayAccountPool } from '@ihui/database'
import { dbRead } from '../db/index.js'
import { authorizeInternalSecretCall } from '../plugins/internal-secret-auth.js'
import { accountSchedulableCondition } from '../services/relay-account-pool-scheduler.js'
import { forwardToChannel } from '../services/relay-upstream-forwarder.js'

const poolVisionModelsQuerySchema = z.object({
  userId: z.string().uuid(),
  /** 默认 '1' = 只要视觉档；'0' = 本人号池里全部可用对话档（文字批改用）。 */
  visionOnly: z.enum(['0', '1']).optional(),
})

const poolCompleteBodySchema = z.object({
  userId: z.string().uuid(),
  model: z.string().min(1).max(160),
  messages: z
    .array(
      z
        .object({ role: z.string().min(1).max(32), content: z.unknown() })
        .passthrough(),
    )
    .min(1)
    .max(20),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().min(1).max(16000).optional(),
  responseFormat: z.unknown().optional(),
})

interface PersonalVisionModel {
  id: string
  name: string
  provider: string
  source: 'personal-pool'
}

/**
 * 实测能看图、但全局目录把 supports_vision 标成 false 的免费档（2026-12-22 实测：
 * WorkBuddy 的 hy4flash-free 传作业图 2.9 秒答对题数，返回 usage.credit=0、原价 0.02/0.03 被减免）。
 * 李总定规：批改统一先用免费档，所以视觉候选清单必须把它放行；仍要求最近探测 PASS。
 */
const PERSONAL_POOL_FREE_VISION_MODEL_IDS = ['hy4flash-free'] as const

/** 用户个人号池里可用的模型：有可调度账号 + 全局目录启用；visionOnly 时再要求标了视觉且最近一次探测 PASS。 */
async function listPersonalVisionModels(
  userId: string,
  visionOnly: boolean,
): Promise<PersonalVisionModel[]> {
  const accounts = await dbRead
    .select({ providerCode: aiRelayAccountPool.providerCode })
    .from(aiRelayAccountPool)
    .where(and(eq(aiRelayAccountPool.ownerUserId, userId), accountSchedulableCondition()))
  const providers = [...new Set(accounts.map((row) => row.providerCode).filter(Boolean))]
  if (providers.length === 0) return []
  const filters = [
    inArray(aiModelConfig.providerCode, providers),
    eq(aiModelConfig.enabled, true),
    isNull(aiModelConfig.ownerUuid),
    or(isNull(aiModelConfigModels.enabled), eq(aiModelConfigModels.enabled, true)),
  ]
  if (visionOnly) {
    const visionCond = or(
      eq(aiModelConfigModels.supportsVision, true),
      inArray(aiModelConfigModels.modelId, [...PERSONAL_POOL_FREE_VISION_MODEL_IDS]),
    )
    if (visionCond) filters.push(visionCond)
    filters.push(eq(aiModelConfigModels.lastTestStatus, 'PASS'))
  }
  const rows = await dbRead
    .select({
      providerCode: aiModelConfig.providerCode,
      modelId: aiModelConfigModels.modelId,
      displayName: aiModelConfigModels.displayName,
    })
    .from(aiModelConfigModels)
    .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
    .where(and(...filters))
    .orderBy(aiModelConfigModels.modelId)
  const seen = new Set<string>()
  const out: PersonalVisionModel[] = []
  for (const row of rows) {
    const modelId = String(row.modelId || '').trim()
    if (!modelId || seen.has(modelId)) continue
    seen.add(modelId)
    out.push({
      id: modelId,
      name: String(row.displayName || modelId),
      provider: String(row.providerCode || ''),
      source: 'personal-pool',
    })
  }
  return out
}

/** 把上游非流式响应里的 content 归一成纯文本（兼容字符串与分段数组两种形态）。 */
function contentToText(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  const parts: string[] = []
  for (const part of content) {
    if (typeof part === 'string') {
      parts.push(part)
    } else if (part && typeof part === 'object') {
      const text = (part as Record<string, unknown>)['text']
      if (typeof text === 'string') parts.push(text)
    }
  }
  return parts.join('')
}

const internalAiMarkingPoolRoutes: FastifyPluginAsync = async (server) => {
  server.get('/api/internal/ai-marking/pool-vision-models', async (request, reply) => {
    const auth = await authorizeInternalSecretCall(request, { scope: 'ai-marking-pool' })
    if (!auth.ok) {
      return reply.status(auth.status).send({ code: auth.status, message: auth.reason })
    }
    const parsed = poolVisionModelsQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send({ code: 400, message: 'userId 参数不合法' })
    }
    try {
      const models = await listPersonalVisionModels(
        parsed.data.userId,
        parsed.data.visionOnly !== '0',
      )
      return reply.send({ models })
    } catch (e) {
      request.log.error({ err: e }, '[ai-marking-pool] 读取个人号池视觉模型失败')
      return reply.status(500).send({ code: 500, message: '个人号池模型读取失败' })
    }
  })

  server.post('/api/internal/ai-marking/pool-complete', async (request, reply) => {
    const auth = await authorizeInternalSecretCall(request, { scope: 'ai-marking-pool' })
    if (!auth.ok) {
      return reply.status(auth.status).send({ code: auth.status, message: auth.reason })
    }
    const parsed = poolCompleteBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send({ code: 400, message: '补全参数不合法' })
    }
    const { userId, model, messages, temperature, maxTokens, responseFormat } = parsed.data
    try {
      const fwd = await forwardToChannel({
        model,
        messages: messages as Array<{ role: string; content?: unknown; [key: string]: unknown }>,
        stream: false,
        temperature,
        maxTokens,
        responseFormat,
        userId,
        poolScope: 'personal',
      })
      if (!fwd || !fwd.ok) {
        return reply.send({
          error: fwd?.reason || '个人号池没有返回可用结果',
          lastHttpStatus: fwd?.lastHttpStatus ?? null,
        })
      }
      let payload: Record<string, unknown> = {}
      try {
        payload = (await fwd.response.json()) as Record<string, unknown>
      } catch {
        payload = {}
      }
      const choices = Array.isArray(payload['choices']) ? payload['choices'] : []
      const first = (choices[0] ?? {}) as Record<string, unknown>
      const message = (first['message'] ?? {}) as Record<string, unknown>
      const content = contentToText(message['content'])
      if (!content) {
        return reply.send({ error: '个人号池模型返回了空内容', lastHttpStatus: fwd.response.status })
      }
      return reply.send({
        content,
        model: String(payload['model'] || fwd.channel?.upstreamModel || model),
        usage: payload['usage'] ?? null,
      })
    } catch (e) {
      request.log.error({ err: e }, '[ai-marking-pool] 个人号池补全失败')
      return reply.send({ error: `个人号池补全异常: ${(e as Error)?.message ?? 'unknown'}` })
    }
  })
}

export default fp(internalAiMarkingPoolRoutes, {
  name: 'internal-ai-marking-pool',
  fastify: '5.x',
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

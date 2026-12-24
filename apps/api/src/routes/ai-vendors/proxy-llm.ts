// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * LLM 代理子路由:Dashscope(10 端点)+ Doubao(9 端点)+ Gemini(8 端点)+ aiVendorV2Routes(新签名样板)。
 */
import { z } from 'zod'
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { success, error } from '../../utils/response.js'
import { estimateTextTokens } from '../../utils/token-estimate.js'
import { buildSchema } from '../../utils/swagger.js'
import { gcd } from '../../utils/math.js'
import { callVendor as newCallVendor } from '../../services/vendor-caller-service.js'
import {
  requireAuth,
  callVendor,
  recordUsage,
  createTask,
  genId,
  VENDORS,
  chatBody,
  imageBody,
  ttsBody,
  asrBody,
  promptModelBody,
  textModelBody,
  multimodalBody,
} from './_shared.js'

import {
  settleLlmPointsUsage,
  ensureLlmPointsBalance,
  readMaxCompletionTokens,
} from '../../services/ai-points-billing.js'
import { recordAiCost } from '../../plugins/ai-cost.js'
import {
  chargeMediaPoints as chargeMediaPointsRaw,
  ensureMediaPointsBalance as ensureMediaPointsBalanceRaw,
  releaseMediaPointsHold,
} from '../../services/media-billing.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import {
  seedancePromptDuration,
  seedancePromptResolution,
  stripSeedanceBillingDirectives,
  videoDurationSeconds,
  videoResolutionFactor,
} from '../../services/media-video-params.js'

/**
 * 仅 v1 网关（API Key 现金计费）内部转发携带该请求头；该请求的现金侧计费由 v1
 * （/v1/* 的 chargeMultimodal / recordCall）统一承担，这里不再重复扣智汇值。
 * 不能用 familyId=apikey-* 判断：mintInternalJwt 给所有内部服务调用都签了这个值，
 * 若按它跳过会把其它内部调用的智汇值计费一并放空。
 */
function isV1InternalBilling(request: FastifyRequest): boolean {
  // 两条件缺一不可：外部登录用户也能伪造请求头，但拿不到带 familyId=apikey-* 的内部 JWT；
  // 反过来，其它内部服务调用虽带 familyId=apikey-*，却没有这个显式头，照常扣智汇值。
  return (
    request.headers?.['x-ihui-billing-origin'] === 'v1-cash' &&
    request.jwtPayload?.familyId?.startsWith('apikey-') === true
  )
}

async function ensureMediaPointsBalance(
  request: FastifyRequest,
  reply: FastifyReply,
  modelId: string,
  category: 'image' | 'video' | 'audio' | 'voiceprint' | 'video_compose',
  units = 1,
): Promise<boolean> {
  if (isV1InternalBilling(request)) return true
  return ensureMediaPointsBalanceRaw(request, reply, modelId, category, units)
}

async function chargeMediaPoints(
  request: FastifyRequest,
  modelId: string,
  category: 'image' | 'video' | 'audio' | 'voiceprint' | 'video_compose',
  units: number,
  referenceId: string,
): Promise<number> {
  if (isV1InternalBilling(request)) return 0
  return chargeMediaPointsRaw(request, modelId, category, units, referenceId)
}
import { generateSwiftApiImage } from '../../services/swiftapi-image.js'
import {
  PaidChannelNotAuthorizedError,
  paidChannelDeniedResponse,
} from '../../services/ai-paid-channel-policy.js'
import { bareMediaModelId } from '@ihui/shared'
import { MEDIA_BASE64_BODY_LIMIT } from '../../config/body-limits.js'

// OpenAI messages → Gemini contents(官方 generateContent 协议转换)
function toGeminiContents(messages: unknown[] | undefined): unknown[] {
  if (!messages) return []
  return messages
    .filter((m): m is Record<string, unknown> => !!m && typeof m === 'object')
    .map((m) => {
      const role = m.role === 'assistant' ? 'model' : 'user'
      const content = m.content
      let parts: unknown[]
      if (typeof content === 'string') {
        parts = [{ text: content }]
      } else if (Array.isArray(content)) {
        parts = content.map((p) => {
          const part = (p ?? {}) as Record<string, unknown>
          if (typeof part.text === 'string') return { text: part.text }
          const imageUrl = (part.image_url as Record<string, unknown> | undefined)?.url
          if (typeof imageUrl === 'string') {
            if (imageUrl.startsWith('data:')) {
              const [meta, data] = imageUrl.split(',', 2)
              const mimeType = meta?.slice(5).split(';')[0] || 'image/png'
              return { inline_data: { mime_type: mimeType, data: data ?? '' } }
            }
            return { file_data: { file_uri: imageUrl } }
          }
          return { text: String(part.text ?? '') }
        })
      } else {
        parts = []
      }
      return { role, parts }
    })
}

// WxH 尺寸约分为最简比例(imagen aspectRatio)
function ratioFromSize(size: string): string {
  const m = /^(\d+)x(\d+)$/.exec(size)
  if (!m) return size
  const w = Number(m[1])
  const h = Number(m[2])
  const g = gcd(w, h) || 1
  return `${w / g}:${h / g}`
}

// Dashscope 图片编辑:qwen-image-edit/wanx 官方完整参数
const dashscopeImageEditBody = z.object({
  prompt: z.string().optional(),
  imageUrl: z.string().optional(),
  model: z.string().optional(),
  function: z.string().optional(),
  style: z.string().optional(),
  seed: z.number().optional(),
  watermark: z.boolean().optional(),
  n: z.number().int().min(1).max(10).optional(),
  negative_prompt: z.string().optional(),
})

// Dashscope 百炼智能体:agents/generation 官方完整参数
const dashscopeAgentBody = z.object({
  agentId: z.string().optional(),
  messages: z.array(z.unknown()).max(100).optional(),
  stream: z.boolean().optional(),
  session_id: z.string().optional(),
  memory_id: z.string().optional(),
  has_thoughts: z.boolean().optional(),
  incremental_output: z.boolean().optional(),
  parameters: z.record(z.string(), z.unknown()).optional(),
})

// Agnes 文生图:官方推荐 size 档位(1K/2K/3K/4K) + ratio 宽高比(1:1/16:9/9:16 等) + n 出图数量
const agnesImageBody = z.object({
  prompt: z.string().optional(),
  model: z.string().optional(),
  size: z.string().optional(),
  ratio: z.string().optional(),
  n: z.number().int().min(1).max(10).optional(),
})
// SwiftAPI 上游实现硬限制 n<=4；若放行 5~10 会导致按 10 张扣费、实际只出 4 张。
const swiftApiImageBody = agnesImageBody.extend({
  n: z.number().int().min(1).max(4).optional(),
})

// Doubao seededit 图片编辑:官方完整参数
const doubaoImageEditBody = z.object({
  prompt: z.string().optional(),
  image: z.string().optional(),
  model: z.string().optional(),
  size: z.string().optional(),
  strength: z.number().optional(),
  seed: z.number().optional(),
  guidance_scale: z.number().optional(),
  watermark: z.boolean().optional(),
  response_format: z.string().optional(),
})

/**
 * 倍数判定已抽到 services/points-multiplier.ts(2026-11-21):LLM 的按 token 计费与媒体的按张/次
 * 计费必须共用同一张档位表,不该有第二份实现。本文件保持原有导出面,调用方零改动。
 */

/** LLM token 用量(兼容 OpenAI usage 与 Gemini usageMetadata) */
interface TokenUsage {
  promptTokens: number
  completionTokens: number
  /** 部分网关只回 total_tokens;有它时至少不能按 0 结算 */
  totalTokens?: number
}

/** 从 LLM 响应中安全提取 token 用量(unknown + 类型守卫,禁用 any) */
function extractTokenUsage(data: unknown): TokenUsage {
  if (typeof data !== 'object' || data === null) return { promptTokens: 0, completionTokens: 0 }
  const obj = data as Record<string, unknown>
  // OpenAI 兼容格式:usage.prompt_tokens / usage.completion_tokens
  const usage = obj.usage
  if (typeof usage === 'object' && usage !== null) {
    const u = usage as Record<string, unknown>
    const total = typeof u.total_tokens === 'number' ? u.total_tokens : undefined
    return {
      promptTokens:
        typeof u.prompt_tokens === 'number'
          ? u.prompt_tokens
          : typeof u.input_tokens === 'number'
            ? u.input_tokens
            : 0,
      completionTokens:
        typeof u.completion_tokens === 'number'
          ? u.completion_tokens
          : typeof u.output_tokens === 'number'
            ? u.output_tokens
            : 0,
      totalTokens: total,
    }
  }
  // Gemini 格式:usageMetadata.promptTokenCount / candidatesTokenCount
  const meta = obj.usageMetadata
  if (typeof meta === 'object' && meta !== null) {
    const m = meta as Record<string, unknown>
    const total = typeof m.totalTokenCount === 'number' ? m.totalTokenCount : undefined
    return {
      promptTokens: typeof m.promptTokenCount === 'number' ? m.promptTokenCount : 0,
      completionTokens: typeof m.candidatesTokenCount === 'number' ? m.candidatesTokenCount : 0,
      totalTokens: total,
    }
  }
  return { promptTokens: 0, completionTokens: 0 }
}

/** 响应体按 CJK 感知估算输出 token;仅在网关不返回 usage 时兜底,宁高不低。 */
function estimateCompletionTokens(data: unknown): number {
  try {
    const raw = typeof data === 'string' ? data : JSON.stringify(data ?? '')
    return Math.max(1, estimateTextTokens(raw))
  } catch {
    return 1
  }
}

/** 请求体按 CJK 感知估算 prompt token;只用于开工前余额预检,不是最终账单。 */
function estimatePromptTokens(body: unknown): number {
  try {
    const raw = typeof body === 'string' ? body : JSON.stringify(body ?? '')
    return estimateTextTokens(raw)
  } catch {
    return 0
  }
}

/**
 * 调用前余额检查:按 prompt + max_tokens 冻结积分,余额不足 402;未定价 503。
 * 返回 false 表示已响应,调用方需 return。
 */
export async function ensurePointsBalance(
  request: FastifyRequest,
  reply: FastifyReply,
  modelId: string,
): Promise<boolean> {
  if (isV1InternalBilling(request)) return true
  const estimatedPromptTokens = estimatePromptTokens(request.body)
  return ensureLlmPointsBalance(
    request,
    reply,
    modelId,
    estimatedPromptTokens,
    readMaxCompletionTokens(request.body),
    { source: 'llm_chat', referenceId: request.id },
  )
}

/**
 * 调用后按实际 token 数扣 AI 积分;无 usage 时用请求/响应字符数估算兜底,
 * 绝不因为网关少回一个字段就整笔免单。
 * 统一走 ai-points-billing,与 Crew / 回调 / 股票 / 生涯 / Agent 同一份公式。
 */
export async function chargePointsForCall(
  request: FastifyRequest,
  modelId: string,
  data: unknown,
  referenceId: string,
): Promise<void> {
  if (isV1InternalBilling(request)) return
  const userId = request.userId
  if (!userId) return
  const usage = extractTokenUsage(data)
  let promptTokens = usage.promptTokens
  let completionTokens = usage.completionTokens
  let estimatedSide = false
  if (promptTokens + completionTokens <= 0) {
    // 网关只回 total_tokens 时按输出价结算(更贵的一侧),避免把成本按输入价贱卖。
    if (typeof usage.totalTokens === 'number' && usage.totalTokens > 0) {
      completionTokens = usage.totalTokens
    } else {
      promptTokens = estimatePromptTokens(request.body)
      completionTokens = estimateCompletionTokens(data)
      estimatedSide = true
    }
  } else {
    // 2026-11-26:上游只回一侧 usage 时,缺失侧独立估算。
    // 旧逻辑只在 prompt+completion 都为 0 时兜底,单边缺失会让该侧永久按 0 计费。
    if (promptTokens <= 0) {
      promptTokens = estimatePromptTokens(request.body)
      estimatedSide = true
    }
    if (completionTokens <= 0) {
      completionTokens = estimateCompletionTokens(data)
      estimatedSide = true
    }
  }

  // 平台真实成本与用户积分是两本账:成本先落 ai_cost_records,再结算用户积分。
  // 成本失败不阻塞积分,积分失败也不丢成本;两边各自留痕。
  try {
    await recordAiCost({
      userId,
      model: modelId || 'unknown',
      provider: modelId.includes('/') ? (modelId.split('/')[0] ?? 'llm-proxy') : 'llm-proxy',
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens,
      requestType: 'llm_chat',
      // 同一计费引用重试只落一条成本,避免回调重放/重试双记。
      idempotencyKey: `llm_cost:${referenceId}`,
      metadata: JSON.stringify({
        referenceId,
        source: 'proxy_llm',
        usageSource: estimatedSide
          ? 'partially_estimated'
          : usage.promptTokens + usage.completionTokens > 0
            ? 'upstream'
            : usage.totalTokens
              ? 'total_only'
              : 'estimated',
      }),
    })
  } catch (err) {
    request.log?.warn?.({ err, userId, modelId, referenceId }, '[proxy-llm] 平台成本落账失败')
  }
  try {
    const settlement = await settleLlmPointsUsage({
      userId,
      modelId,
      promptTokens,
      completionTokens,
      source: 'llm_chat',
      description: `LLM 调用扣智汇值(model=${modelId}, tokens=${promptTokens + completionTokens})`,
      referenceId,
      holdReferenceId: request.id,
      // 上方已单独落平台成本账,禁止结算函数再补一条 llm_chat 成本(否则一笔调用双记成本、利润被低估)。
      costRecordedByCaller: true,
    })
    if (settlement.shortfall > 0) {
      request.log.warn(
        { userId, modelId, referenceId, shortfall: settlement.shortfall },
        '[proxy-llm] 积分不足,已部分结算',
      )
    }
  } catch (err) {
    // 扣分失败不阻塞已生成的响应;平台成本已在上面独立落账,不受影响。
    // 预扣 hold 必须保留:上游成本已发生、响应已交付,释放 hold 等于这一单免费;
    // settleLlmPointsUsage 内部已把 hold 标成 settle_pending,由周期任务重试。
    request.log?.warn?.({ err, userId, modelId, referenceId }, '[proxy-llm] 积分结算失败')
  }
}

export const llmVendorRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    if (request.headers.upgrade === 'websocket') return
    if (!(await requireAuth(request, reply))) return
  })

  // 1. Dashscope(阿里通义)— 10 端点
  server.post(
    '/dashscope/chat',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: '通义千问对话补全',
        description: '代理调用 Dashscope 兼容模式 chat/completions 接口',
        tags: ['AI', 'Dashscope'],
        body: chatBody,
      }),
    },
    async (request, reply) => {
      const body = chatBody.parse(request.body)
      if (!(await ensurePointsBalance(request, reply, body.model ?? ''))) return
      const data = await callVendor(
        'dashscope',
        'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
        reply,
        { method: 'POST', body: JSON.stringify(body) },
      )
      if (data === null) return
      recordUsage(request.userId!, 'dashscope')
      await chargePointsForCall(request, body.model ?? '', data, request.id)
      return reply.send(success(data))
    },
  )

  server.post(
    '/dashscope/image',
    {
      schema: buildSchema({
        summary: '通义万相文生图',
        description: '代理调用 Dashscope text2image/image-synthesis 异步文生图接口',
        tags: ['AI', 'Dashscope'],
        body: imageBody,
      }),
    },
    async (request, reply) => {
      const body = imageBody.parse(request.body)
      const billingModel = bareMediaModelId(body.model ?? '') || 'wanx-v1'
      const billingUnits = body.n ?? 1
      if (!(await ensureMediaPointsBalance(request, reply, billingModel, 'image', billingUnits)))
        return
      const data = await callVendor(
        'dashscope',
        'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
        reply,
        { method: 'POST', body: JSON.stringify(body) },
      )
      if (data === null) {
        await releaseMediaPointsHold(request)
        return
      }
      const task = createTask(request.userId!, 'dashscope', 'image', data)
      recordUsage(request.userId!, 'dashscope')
      await chargeMediaPoints(request, billingModel, 'image', billingUnits, task.taskId)
      return reply.send(success({ taskId: task.taskId, status: task.status, raw: data }))
    },
  )

  server.post(
    '/agnes/chat',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: 'Agnes AI 对话补全',
        description:
          '代理调用 Agnes /v1/chat/completions(OpenAI 协议),支持模型: ' +
          'agnes-3.0-flash(当前代,快)/ agnes-3.0-pro(旗舰,额度不足时 403)/ ' +
          'agnes-2.5-flash / agnes-2.5-pro(历史代)',
        tags: ['AI', 'Agnes'],
        body: chatBody,
      }),
    },
    async (request, reply) => {
      const body = chatBody.parse(request.body)
      if (!(await ensurePointsBalance(request, reply, body.model ?? ''))) return
      const data = await callVendor('agnes', `${VENDORS.agnes!.baseUrl}/chat/completions`, reply, {
        method: 'POST',
        body: JSON.stringify(body),
      })
      if (data === null) return
      recordUsage(request.userId!, 'agnes')
      await chargePointsForCall(request, body.model ?? '', data, request.id)
      return reply.send(success(data))
    },
  )

  // 2026-12-14:SwiftAPI GPT Image 文生图(OpenAI images 协议)。
  // 与 /agnes/image 并行:前端按模型家族选端点;计费/任务落库口径完全一致。
  server.post(
    '/swiftapi/image',
    {
      schema: buildSchema({
        summary: '智汇AI 生图(GPT Image)',
        description:
          '代理调用 SwiftAPI /v1/images/generations(GPT Image 家族),' +
          '支持 gpt-image-2 / 2.5 / 2.5-flare / 2.5-sunburst / 2.6-sunburst / 2.6-flare（单次最多 4 张）。',
        tags: ['AI', 'SwiftAPI'],
        body: swiftApiImageBody,
      }),
    },
    async (request, reply) => {
      const body = swiftApiImageBody.parse(request.body)
      const prompt = body.prompt?.trim()
      if (!prompt) return reply.status(400).send(error(400, 'prompt 不能为空'))
      const bareModel = bareMediaModelId(body.model) || 'gpt-image-2.5'
      const billingUnits = body.n ?? 1
      if (!(await ensureMediaPointsBalance(request, reply, bareModel, 'image', billingUnits)))
        return
      const holdActive = !isV1InternalBilling(request)
      let raw: unknown
      try {
        const consentHeader = request.headers['x-ihui-paid-consent']
        const consentToken = Array.isArray(consentHeader) ? consentHeader[0] : consentHeader
        raw = await generateSwiftApiImage({
          model: bareModel,
          prompt,
          size: body.size,
          ratio: body.ratio,
          n: billingUnits,
          userId: request.userId,
          consentToken: typeof consentToken === 'string' ? consentToken : undefined,
        })
      } catch (e) {
        if (holdActive) await releaseMediaPointsHold(request)
        if (e instanceof PaidChannelNotAuthorizedError) {
          return reply
            .status(403)
            .send(
              paidChannelDeniedResponse(
                e.providerCode ?? 'swiftapi_image',
                e.modelId ?? 'gpt-image-2.5',
                e.message,
              ),
            )
        }
        const msg = e instanceof Error ? e.message : '智汇AI 生图失败'
        return reply.status(502).send(error(502, msg.slice(0, 300)))
      }
      const task = createTask(request.userId!, 'swiftapi_image', 'image', raw)
      task.status = 'succeeded'
      recordUsage(request.userId!, 'swiftapi_image')
      await chargeMediaPoints(request, bareModel, 'image', billingUnits, task.taskId)
      return reply.send(success({ taskId: task.taskId, status: task.status, raw }))
    },
  )

  server.post(
    '/agnes/image',
    {
      schema: buildSchema({
        summary: 'Agnes AI 文生图',
        description:
          '代理调用 Agnes /v1/images/generations 同步文生图接口(OpenAI images 协议),' +
          '支持模型: agnes-image-2.5-flash(最新,默认,2026-09-20 实测)/ agnes-image-2.1-flash;' +
          'size 推荐 1K/2K/3K/4K 档位,配合 ratio(1:1/16:9/9:16/4:3/3:4/3:2/2:3/21:9)',
        tags: ['AI', 'Agnes'],
        body: agnesImageBody,
      }),
    },
    async (request, reply) => {
      const body = agnesImageBody.parse(request.body)
      // 计费(2026-11-21):图像按张计分,n∈[1,10] 时必须按 n 计 —— 按 1 计会让 n=10 只扣一张的钱。
      // 预检同样按本次总张数判余额(见 services/media-billing.ts 口径)。
      // 目录 id 带 provider 前缀(`agnes/agnes-image-2.5-flash`),上游只认裸名 ⇒ 取裸名后
      // 回写进透传 body,否则上游 404 model_not_found(2026-11-21 实测:选择器选中却 400/404)。
      const bareModel = bareMediaModelId(body.model) || 'agnes-image-2.5-flash'
      const upstreamBody = { ...body, model: bareModel }
      const billingModel = bareModel
      const billingUnits = body.n ?? 1
      if (!(await ensureMediaPointsBalance(request, reply, billingModel, 'image', billingUnits)))
        return
      // Agnes 同步出图约 40-50s,timeout 90s 防误断(与 ai-service 侧一致)
      const data = await callVendor(
        'agnes',
        `${VENDORS.agnes!.baseUrl}/images/generations`,
        reply,
        { method: 'POST', body: JSON.stringify(upstreamBody) },
        90_000,
      )
      if (data === null) {
        await releaseMediaPointsHold(request)
        return
      }
      // 部分上游失败时仍返回 200 + body.error,需检查
      const errObj = (data as { error?: { message?: string } | string }).error
      if (errObj) {
        await releaseMediaPointsHold(request)
        const msg = typeof errObj === 'string' ? errObj : errObj.message || JSON.stringify(errObj)
        return reply.status(502).send(error(502, `Agnes 生图失败: ${msg.slice(0, 300)}`))
      }
      // 同步接口:任务创建后直接落终态 succeeded,前端复用 /tasks/:taskId 轮询模式
      const task = createTask(request.userId!, 'agnes', 'image', data)
      task.status = 'succeeded'
      recordUsage(request.userId!, 'agnes')
      // 上游已产出可渲染结果才扣分(失败分支在上方已 return),referenceId=任务 id ⇒ 幂等。
      await chargeMediaPoints(request, billingModel, 'image', billingUnits, task.taskId)
      return reply.send(success({ taskId: task.taskId, status: task.status, raw: data }))
    },
  )

  server.get(
    '/agnes/models',
    {
      schema: buildSchema({
        summary: 'Agnes AI 模型列表',
        description:
          '代理调用 Agnes /v1/models 接口动态获取官方全量模型(2026-10-10 实测 9 个:agnes-2.5/3.0 文本系列 + agnes-image 系列 + agnes-video 系列)',
        tags: ['AI', 'Agnes'],
      }),
    },
    async (_request, reply) => {
      const data = await callVendor('agnes', `${VENDORS.agnes!.baseUrl}/models`, reply, {
        method: 'GET',
      })
      if (data === null) return
      return reply.send(success(data))
    },
  )

  server.post(
    '/dashscope/image-edit',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: '通义万相图片编辑',
        description: '代理调用 Dashscope multimodal-generation/generation 接口进行图片编辑',
        tags: ['AI', 'Dashscope'],
        body: dashscopeImageEditBody,
      }),
    },
    async (request, reply) => {
      const body = dashscopeImageEditBody.parse(request.body)
      const billingModel = bareMediaModelId(body.model ?? '') || 'qwen-image-edit'
      const billingUnits = body.n ?? 1
      if (!(await ensureMediaPointsBalance(request, reply, billingModel, 'image', billingUnits)))
        return
      // 官方 multimodal-generation 格式:model + input + parameters
      const payload = {
        model: billingModel,
        input: {
          prompt: body.prompt ?? '',
          ...(body.imageUrl ? { image_url: body.imageUrl } : {}),
        },
        parameters: {
          ...(body.negative_prompt ? { negative_prompt: body.negative_prompt } : {}),
          ...(body.seed !== undefined ? { seed: body.seed } : {}),
          ...(body.watermark !== undefined ? { watermark: body.watermark } : {}),
          ...(body.n ? { n: body.n } : {}),
          ...(body.function ? { function: body.function } : {}),
          ...(body.style ? { style: body.style } : {}),
        },
      }
      const data = await callVendor(
        'dashscope',
        'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
        reply,
        { method: 'POST', body: JSON.stringify(payload) },
      )
      if (data === null) {
        await releaseMediaPointsHold(request)
        return
      }
      recordUsage(request.userId!, 'dashscope')
      await chargeMediaPoints(request, billingModel, 'image', billingUnits, request.id)
      return reply.send(success(data))
    },
  )

  server.post(
    '/dashscope/tts',
    {
      preHandler: requireAdmin,
      schema: buildSchema({
        summary: '通义千问语音合成',
        description:
          '代理调用 Dashscope text-to-audio 接口进行文本转语音(低层调试面，仅管理员可用)',
        tags: ['AI', 'Dashscope'],
        body: ttsBody,
      }),
    },
    async (request, reply) => {
      const body = ttsBody.parse(request.body)
      // 官方 CosyVoice 格式:model + input.text + parameters
      const payload = {
        model: body.model ?? 'cosyvoice-v1',
        input: { text: body.text ?? '' },
        parameters: {
          ...(body.voice ? { voice: body.voice } : {}),
          ...(body.speech_rate !== undefined ? { speech_rate: body.speech_rate } : {}),
          ...(body.volume !== undefined ? { volume: body.volume } : {}),
          ...(body.pitch_rate !== undefined ? { pitch_rate: body.pitch_rate } : {}),
          ...(body.rate !== undefined ? { rate: body.rate } : {}),
          ...(body.format ? { format: body.format } : {}),
          ...(body.sample_rate !== undefined ? { sample_rate: body.sample_rate } : {}),
          ...(body.language_type ? { language_type: body.language_type } : {}),
          ...(body.text_type ? { text_type: body.text_type } : {}),
        },
      }
      const data = await callVendor(
        'dashscope',
        'https://dashscope.aliyuncs.com/api/v1/services/audio/tts/text-to-audio',
        reply,
        { method: 'POST', body: JSON.stringify(payload) },
      )
      if (data === null) return
      recordUsage(request.userId!, 'dashscope')
      return reply.send(success(data))
    },
  )

  server.post(
    '/dashscope/asr',
    {
      preHandler: requireAdmin,
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: '通义千问语音识别',
        description:
          '代理调用 Dashscope audio/asr/transcription 接口进行语音转写(低层调试面，仅管理员可用)',
        tags: ['AI', 'Dashscope'],
        body: asrBody,
      }),
    },
    async (request, reply) => {
      const body = asrBody.parse(request.body)
      // 官方 Paraformer 录音文件识别格式:model + input[{file_urls}] + parameters
      const payload = {
        model: body.model ?? 'paraformer-v2',
        input: [{ file_urls: body.audioUrl ? [body.audioUrl] : [] }],
        parameters: {
          ...(body.language_hints ? { language_hints: body.language_hints } : {}),
          ...(body.disfluency_removal_enabled !== undefined
            ? { disfluency_removal_enabled: body.disfluency_removal_enabled }
            : {}),
          ...(body.vocabulary_id ? { vocabulary_id: body.vocabulary_id } : {}),
          ...(body.special_phrases ? { special_phrases: body.special_phrases } : {}),
        },
      }
      const data = await callVendor(
        'dashscope',
        'https://dashscope.aliyuncs.com/api/v1/services/audio/asr/transcription',
        reply,
        { method: 'POST', body: JSON.stringify(payload) },
      )
      if (data === null) return
      recordUsage(request.userId!, 'dashscope')
      return reply.send(success(data))
    },
  )

  server.get(
    '/dashscope/models',
    {
      schema: buildSchema({
        summary: '通义千问模型列表',
        description: '代理调用 Dashscope 兼容模式 /models 接口获取可用模型列表',
        tags: ['AI', 'Dashscope'],
      }),
    },
    async (_request, reply) => {
      const data = await callVendor(
        'dashscope',
        'https://dashscope.aliyuncs.com/compatible-mode/v1/models',
        reply,
        { method: 'GET' },
      )
      if (data === null) return
      return reply.send(success(data))
    },
  )

  server.post(
    '/dashscope/video',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: '通义万相视频生成',
        description: '代理调用 Dashscope video-synthesis 异步视频生成接口',
        tags: ['AI', 'Dashscope'],
        body: promptModelBody,
      }),
    },
    async (request, reply) => {
      const body = promptModelBody.parse(request.body)
      const billingModel = bareMediaModelId(body.model ?? '') || 'wan2.5-t2v-plus'
      const extraParams = body.parameters ?? {}
      // 把「最终真正发给上游的参数」作为计费唯一输入：此前先按外层 duration/resolution
      // 计费，再用 ...body.parameters 覆盖上游参数，客户端传外层 1 秒 + 嵌套 10 秒
      // 就能按 1 秒付款生成 10 秒视频。现在外层覆盖嵌套、双方共用同一份结果。
      const durationRaw = body.duration ?? extraParams.duration
      const effectiveResolution = body.resolution ?? extraParams.resolution
      const effectiveSize = body.aspect_ratio ?? body.size ?? extraParams.size
      const duration = videoDurationSeconds(durationRaw, 5)
      const defaultFactor = billingModel.startsWith('wanx2.1') ? 1 : 2
      // wanx2.1 官方 480P/720P 同价，不随分辨率翻倍；其余模型按 480P=1/720P=2/1080P=4 折算。
      const factor = billingModel.startsWith('wanx2.1')
        ? 1
        : videoResolutionFactor(effectiveResolution ?? effectiveSize, defaultFactor)
      const billingUnits = Math.max(1, Math.ceil(duration * factor))
      if (!(await ensureMediaPointsBalance(request, reply, billingModel, 'video', billingUnits)))
        return
      // 官方 wanx video-synthesis 格式:model + input{prompt,img_url,negative_prompt} + parameters
      const payload = {
        model: billingModel,
        input: {
          prompt: body.prompt ?? '',
          ...(body.imageUrl ? { img_url: body.imageUrl } : {}),
          ...(body.image ? { img_url: body.image } : {}),
          ...(body.negativePrompt ? { negative_prompt: body.negativePrompt } : {}),
        },
        parameters: {
          ...extraParams,
          ...(effectiveSize !== undefined ? { size: effectiveSize } : {}),
          // 始终显式下发归一后的秒数，避免省略时依赖上游默认时长而与计费不一致。
          duration,
          ...(body.fps !== undefined ? { fps: body.fps } : {}),
          ...(effectiveResolution !== undefined ? { resolution: effectiveResolution } : {}),
          ...(body.prompt_extend !== undefined ? { prompt_extend: body.prompt_extend } : {}),
          ...(body.watermark !== undefined ? { watermark: body.watermark } : {}),
          ...(body.seed !== undefined ? { seed: body.seed } : {}),
        },
      }
      const data = await callVendor(
        'dashscope',
        'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis',
        reply,
        { method: 'POST', body: JSON.stringify(payload) },
      )
      if (data === null) {
        await releaseMediaPointsHold(request)
        return
      }
      const task = createTask(request.userId!, 'dashscope', 'video', data)
      recordUsage(request.userId!, 'dashscope')
      await chargeMediaPoints(request, billingModel, 'video', billingUnits, task.taskId)
      return reply.send(success({ taskId: task.taskId, status: task.status, raw: data }))
    },
  )

  server.post(
    '/dashscope/embedding',
    {
      preHandler: requireAdmin,
      schema: buildSchema({
        summary: '通义千问文本向量化',
        description:
          '代理调用 Dashscope 兼容模式 /embeddings 接口生成文本向量(低层调试面，仅管理员可用)',
        tags: ['AI', 'Dashscope'],
        body: textModelBody,
      }),
    },
    async (request, reply) => {
      const body = textModelBody.parse(request.body)
      // 官方 compatible-mode /embeddings 格式(OpenAI 协议):model + input + 可选维度参数
      const payload = {
        model: body.model ?? 'text-embedding-v4',
        input: body.text ?? '',
        ...(body.dimensions !== undefined ? { dimensions: body.dimensions } : {}),
        ...(body.encoding_format ? { encoding_format: body.encoding_format } : {}),
        ...(body.user ? { user: body.user } : {}),
      }
      const data = await callVendor(
        'dashscope',
        'https://dashscope.aliyuncs.com/compatible-mode/v1/embeddings',
        reply,
        { method: 'POST', body: JSON.stringify(payload) },
      )
      if (data === null) return
      recordUsage(request.userId!, 'dashscope')
      return reply.send(success(data))
    },
  )

  server.post(
    '/dashscope/multimodal',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: '通义千问多模态生成',
        description: '代理调用 Dashscope multimodal-generation/generation 接口进行多模态生成',
        tags: ['AI', 'Dashscope'],
        body: multimodalBody,
      }),
    },
    async (request, reply) => {
      const body = multimodalBody.parse(request.body)
      const model = bareMediaModelId(body.model ?? '') || 'qwen-vl-max'
      if (!(await ensurePointsBalance(request, reply, model))) return
      // 官方 multimodal-generation 格式:model + input.messages + parameters(采样参数)
      const payload = {
        model,
        input: { messages: body.messages ?? [] },
        parameters: {
          ...(body.top_k !== undefined ? { top_k: body.top_k } : {}),
          ...(body.top_p !== undefined ? { top_p: body.top_p } : {}),
          ...(body.temperature !== undefined ? { temperature: body.temperature } : {}),
          ...(body.max_tokens !== undefined ? { max_tokens: body.max_tokens } : {}),
          ...(body.seed !== undefined ? { seed: body.seed } : {}),
          ...(body.result_format ? { result_format: body.result_format } : {}),
          ...(body.incremental_output !== undefined
            ? { incremental_output: body.incremental_output }
            : {}),
          ...(body.vl_high_resolution_images !== undefined
            ? { vl_high_resolution_images: body.vl_high_resolution_images }
            : {}),
          ...(body.stream !== undefined ? { stream: body.stream } : {}),
        },
      }
      const data = await callVendor(
        'dashscope',
        'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
        reply,
        { method: 'POST', body: JSON.stringify(payload) },
      )
      if (data === null) return
      recordUsage(request.userId!, 'dashscope')
      await chargePointsForCall(request, model, data, request.id)
      return reply.send(success(data))
    },
  )

  server.post(
    '/dashscope/agent',
    {
      preHandler: requireAdmin,
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: '通义千问智能体调用',
        description:
          '代理调用 Dashscope agents/generation 接口进行智能体调用(低层调试面，仅管理员可用)',
        tags: ['AI', 'Dashscope'],
        body: dashscopeAgentBody,
      }),
    },
    async (request, reply) => {
      const body = dashscopeAgentBody.parse(request.body)
      // 官方百炼 agents/generation 格式:model(agentId) + input.messages + parameters
      const payload = {
        ...(body.agentId ? { model: body.agentId } : {}),
        input: { messages: body.messages ?? [] },
        parameters: {
          ...(body.stream !== undefined ? { stream: body.stream } : {}),
          ...(body.session_id ? { session_id: body.session_id } : {}),
          ...(body.memory_id ? { memory_id: body.memory_id } : {}),
          ...(body.has_thoughts !== undefined ? { has_thoughts: body.has_thoughts } : {}),
          ...(body.incremental_output !== undefined
            ? { incremental_output: body.incremental_output }
            : {}),
          ...(body.parameters ?? {}),
        },
      }
      const data = await callVendor(
        'dashscope',
        'https://dashscope.aliyuncs.com/api/v1/services/aigc/agents/generation',
        reply,
        { method: 'POST', body: JSON.stringify(payload) },
      )
      if (data === null) return
      recordUsage(request.userId!, 'dashscope')
      return reply.send(success(data))
    },
  )

  // 2. Doubao(豆包/字节)— 9 端点
  server.post(
    '/doubao/chat',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: '豆包对话补全',
        description: '代理调用 Doubao(火山方舟)chat/completions 接口',
        tags: ['AI', 'Doubao'],
        body: chatBody,
      }),
    },
    async (request, reply) => {
      const body = chatBody.parse(request.body)
      if (!(await ensurePointsBalance(request, reply, body.model ?? ''))) return
      const data = await callVendor(
        'doubao',
        'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
        reply,
        { method: 'POST', body: JSON.stringify(body) },
      )
      if (data === null) return
      recordUsage(request.userId!, 'doubao')
      await chargePointsForCall(request, body.model ?? '', data, request.id)
      return reply.send(success(data))
    },
  )

  server.post(
    '/doubao/image',
    {
      schema: buildSchema({
        summary: '豆包文生图',
        description: '代理调用 Doubao images/generations 接口进行文生图',
        tags: ['AI', 'Doubao'],
        body: imageBody,
      }),
    },
    async (request, reply) => {
      const body = imageBody.parse(request.body)
      const billingModel = bareMediaModelId(body.model ?? '') || 'doubao-seedream-3-0-t2i-250415'
      const billingUnits = body.n ?? 1
      if (!(await ensureMediaPointsBalance(request, reply, billingModel, 'image', billingUnits)))
        return
      const data = await callVendor(
        'doubao',
        'https://ark.cn-beijing.volces.com/api/v3/images/generations',
        reply,
        { method: 'POST', body: JSON.stringify({ ...body, model: billingModel }) },
      )
      if (data === null) {
        await releaseMediaPointsHold(request)
        return
      }
      recordUsage(request.userId!, 'doubao')
      await chargeMediaPoints(request, billingModel, 'image', billingUnits, request.id)
      return reply.send(success(data))
    },
  )

  server.post(
    '/doubao/image-edit',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: '豆包图片编辑',
        description: '代理调用 Doubao images/generations 接口进行图片编辑(prompt+image 必填)',
        tags: ['AI', 'Doubao'],
        body: doubaoImageEditBody,
      }),
    },
    async (request, reply) => {
      const body = doubaoImageEditBody.parse(request.body)
      if (!body.prompt || !body.image) {
        return reply.status(400).send(error(400, 'prompt 和 image 为必填'))
      }
      const upstreamModel = body.model ?? 'doubao-seededit-3-0-i2i'
      const bareRequestedModel = bareMediaModelId(upstreamModel)
      // 缺省 seededit 没有独立定价行，沿用 image-edit 标准价；显式换用其它模型时
      // 必须按该模型真实定价预检与结算，不能再一律按 image-edit 占位价放行。
      const billingModel =
        !bareRequestedModel || bareRequestedModel === 'doubao-seededit-3-0-i2i'
          ? 'image-edit'
          : bareRequestedModel
      if (!(await ensureMediaPointsBalance(request, reply, billingModel, 'image', 1))) return
      const payload = {
        model: upstreamModel,
        prompt: body.prompt,
        image: body.image,
        ...(body.size ? { size: body.size } : {}),
        ...(body.strength !== undefined ? { strength: body.strength } : {}),
        ...(body.seed !== undefined ? { seed: body.seed } : {}),
        ...(body.guidance_scale !== undefined ? { guidance_scale: body.guidance_scale } : {}),
        ...(body.watermark !== undefined ? { watermark: body.watermark } : {}),
        ...(body.response_format ? { response_format: body.response_format } : {}),
      }
      const data = await callVendor(
        'doubao',
        'https://ark.cn-beijing.volces.com/api/v3/images/generations',
        reply,
        { method: 'POST', body: JSON.stringify(payload) },
      )
      if (data === null) {
        await releaseMediaPointsHold(request)
        return
      }
      recordUsage(request.userId!, 'doubao')
      await chargeMediaPoints(request, billingModel, 'image', 1, request.id)
      return reply.send(success(data))
    },
  )

  server.post(
    '/doubao/tts',
    {
      preHandler: requireAdmin,
      schema: buildSchema({
        summary: '豆包语音合成',
        description: '代理调用 Doubao openspeech text-to-speech 接口(低层调试面，仅管理员可用)',
        tags: ['AI', 'Doubao'],
        body: ttsBody,
      }),
    },
    async (request, reply) => {
      const body = ttsBody.parse(request.body)
      // 官方火山 openspeech TTS 格式:app + user + audio + request 四段结构
      const payload = {
        app: {
          appid: process.env.DOUBAO_TTS_APPID ?? '',
          token: 'access_token',
          cluster: process.env.DOUBAO_TTS_CLUSTER ?? 'volcano_tts',
        },
        user: { uid: request.userId ?? 'ihui-user' },
        audio: {
          voice_type: body.voice ?? body.model ?? 'zh_female_cancan_mars_bigtts',
          encoding: body.format ?? body.response_format ?? 'mp3',
          ...(body.speed !== undefined || body.speech_rate !== undefined
            ? { speed_ratio: body.speed ?? body.speech_rate }
            : {}),
          ...(body.volume !== undefined ? { volume_ratio: body.volume } : {}),
          ...(body.pitch_rate !== undefined ? { pitch_ratio: body.pitch_rate } : {}),
          ...(body.emotion ? { emotion: body.emotion } : {}),
          ...(body.enable_emotion !== undefined ? { enable_emotion: body.enable_emotion } : {}),
          ...(body.emotion_scale !== undefined ? { emotion_scale: body.emotion_scale } : {}),
        },
        request: {
          reqid: genId('tts'),
          text: body.text ?? '',
          text_type: body.text_type === 'ssml' ? 'ssml' : 'plain',
          operation: 'query',
        },
      }
      const data = await callVendor(
        'doubao',
        'https://openspeech.bytedance.com/api/v1/tts',
        reply,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      )
      if (data === null) return
      recordUsage(request.userId!, 'doubao')
      return reply.send(success(data))
    },
  )

  server.post(
    '/doubao/asr',
    {
      preHandler: requireAdmin,
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: '豆包语音识别',
        description: '代理调用 Doubao openspeech asr 接口进行语音转写(低层调试面，仅管理员可用)',
        tags: ['AI', 'Doubao'],
        body: asrBody,
      }),
    },
    async (request, reply) => {
      const body = asrBody.parse(request.body)
      // 官方火山大模型录音文件识别格式:user + audio + request 三段结构
      const payload = {
        user: { uid: request.userId ?? 'ihui-user' },
        audio: {
          url: body.audioUrl ?? '',
          ...(body.audio_format ? { format: body.audio_format } : {}),
        },
        request: {
          model_name: body.model ?? 'bigmodel',
          ...(body.language_hints ? { language: body.language_hints } : {}),
        },
      }
      const data = await callVendor(
        'doubao',
        'https://openspeech.bytedance.com/api/v1/asr',
        reply,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      )
      if (data === null) return
      recordUsage(request.userId!, 'doubao')
      return reply.send(success(data))
    },
  )

  server.get(
    '/doubao/models',
    {
      schema: buildSchema({
        summary: '豆包模型列表',
        description: '代理调用 Doubao(火山方舟)/models 接口获取可用模型列表',
        tags: ['AI', 'Doubao'],
      }),
    },
    async (_request, reply) => {
      const data = await callVendor(
        'doubao',
        'https://ark.cn-beijing.volces.com/api/v3/models',
        reply,
        { method: 'GET' },
      )
      if (data === null) return
      return reply.send(success(data))
    },
  )

  server.post(
    '/doubao/video',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: '豆包视频生成',
        description: '代理调用 Doubao contents/generations/tasks 异步视频生成接口',
        tags: ['AI', 'Doubao'],
        body: promptModelBody,
      }),
    },
    async (request, reply) => {
      const body = promptModelBody.parse(request.body)
      const billingModel = bareMediaModelId(body.model ?? '') || 'doubao-seedance-2-0'
      const rawPrompt = body.prompt ?? ''
      const durationRaw = body.duration ?? seedancePromptDuration(rawPrompt)
      const effectiveResolution = body.resolution ?? seedancePromptResolution(rawPrompt)
      const duration = videoDurationSeconds(durationRaw, 5)
      const billingUnits = Math.max(
        1,
        Math.ceil(duration * videoResolutionFactor(effectiveResolution, 1)),
      )
      if (!(await ensureMediaPointsBalance(request, reply, billingModel, 'video', billingUnits)))
        return
      // 官方方舟 contents/generations/tasks 格式:model + content[](seedance 指令式参数嵌入 prompt)
      const imageSource = body.imageUrl ?? body.image
      const cleanedPrompt = stripSeedanceBillingDirectives(rawPrompt)
      const directives = [
        effectiveResolution ? `--resolution ${effectiveResolution}` : '',
        // 始终显式带归一后的秒数，保证上游实际时长与计费同源。
        `--duration ${duration}`,
        body.aspect_ratio ? `--ratio ${body.aspect_ratio}` : '',
        body.fps !== undefined ? `--fps ${body.fps}` : '',
        body.seed !== undefined ? `--seed ${body.seed}` : '',
        body.watermark !== undefined ? `--watermark ${body.watermark}` : '',
      ].filter(Boolean)
      const textPart = directives.length
        ? [cleanedPrompt, directives.join(' ')].filter(Boolean).join(' ')
        : cleanedPrompt
      const payload = {
        model: billingModel,
        content: [
          { type: 'text', text: textPart },
          ...(imageSource ? [{ type: 'image_url', image_url: { url: imageSource } }] : []),
        ],
      }
      const data = await callVendor(
        'doubao',
        'https://ark.cn-beijing.volces.com/api/v3/contents/generations/tasks',
        reply,
        { method: 'POST', body: JSON.stringify(payload) },
      )
      if (data === null) {
        await releaseMediaPointsHold(request)
        return
      }
      const task = createTask(request.userId!, 'doubao', 'video', data)
      recordUsage(request.userId!, 'doubao')
      await chargeMediaPoints(request, billingModel, 'video', billingUnits, task.taskId)
      return reply.send(success({ taskId: task.taskId, status: task.status, raw: data }))
    },
  )

  server.post(
    '/doubao/embedding',
    {
      preHandler: requireAdmin,
      schema: buildSchema({
        summary: '豆包文本向量化',
        description:
          '代理调用 Doubao(火山方舟)/embeddings 接口生成文本向量(低层调试面，仅管理员可用)',
        tags: ['AI', 'Doubao'],
        body: textModelBody,
      }),
    },
    async (request, reply) => {
      const body = textModelBody.parse(request.body)
      // 官方方舟 /embeddings 格式(OpenAI 协议):model + input
      const payload = {
        model: body.model ?? 'doubao-embedding',
        input: body.text ?? '',
        ...(body.dimensions !== undefined ? { dimensions: body.dimensions } : {}),
        ...(body.encoding_format ? { encoding_format: body.encoding_format } : {}),
        ...(body.user ? { user: body.user } : {}),
      }
      const data = await callVendor(
        'doubao',
        'https://ark.cn-beijing.volces.com/api/v3/embeddings',
        reply,
        { method: 'POST', body: JSON.stringify(payload) },
      )
      if (data === null) return
      recordUsage(request.userId!, 'doubao')
      return reply.send(success(data))
    },
  )

  server.post(
    '/doubao/multimodal',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: '豆包多模态对话',
        description: '代理调用 Doubao(火山方舟)chat/completions 接口进行多模态对话',
        tags: ['AI', 'Doubao'],
        body: multimodalBody,
      }),
    },
    async (request, reply) => {
      const body = multimodalBody.parse(request.body)
      const model = bareMediaModelId(body.model ?? '') || 'doubao-vision-pro'
      if (!(await ensurePointsBalance(request, reply, model))) return
      // 官方方舟 chat/completions 为 OpenAI 协议:只透传协议内字段,不含 Dashscope 私有 parameters
      const payload = {
        model,
        messages: body.messages,
        ...(body.stream !== undefined ? { stream: body.stream } : {}),
        ...(body.temperature !== undefined ? { temperature: body.temperature } : {}),
        ...(body.top_p !== undefined ? { top_p: body.top_p } : {}),
        ...(body.max_tokens !== undefined ? { max_tokens: body.max_tokens } : {}),
        ...(body.seed !== undefined ? { seed: body.seed } : {}),
        ...(body.generationConfig ?? {}),
      }
      const data = await callVendor(
        'doubao',
        'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
        reply,
        { method: 'POST', body: JSON.stringify(payload) },
      )
      if (data === null) return
      recordUsage(request.userId!, 'doubao')
      await chargePointsForCall(request, model, data, request.id)
      return reply.send(success(data))
    },
  )

  // 3. Gemini(Google)— 8 端点
  server.post(
    '/gemini/chat',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: 'Gemini 对话生成',
        description: '代理调用 Gemini generateContent 接口进行对话生成(默认 gemini-2.0-flash)',
        tags: ['AI', 'Gemini'],
        body: multimodalBody,
      }),
    },
    async (request, reply) => {
      const body = multimodalBody.parse(request.body)
      const model = body.model ?? 'gemini-2.0-flash'
      if (!(await ensurePointsBalance(request, reply, model))) return
      // 官方 generateContent 格式:contents + systemInstruction + generationConfig + safetySettings + tools
      const genCfg: Record<string, unknown> = { ...(body.generationConfig ?? {}) }
      if (body.temperature !== undefined) genCfg.temperature = body.temperature
      if (body.top_p !== undefined) genCfg.topP = body.top_p
      if (body.max_tokens !== undefined) genCfg.maxOutputTokens = body.max_tokens
      if (body.seed !== undefined) genCfg.seed = body.seed
      const payload = {
        contents: toGeminiContents(body.messages),
        ...(body.systemInstruction !== undefined
          ? { systemInstruction: body.systemInstruction }
          : {}),
        ...(Object.keys(genCfg).length ? { generationConfig: genCfg } : {}),
        ...(body.safetySettings ? { safetySettings: body.safetySettings } : {}),
        ...(body.tools ? { tools: body.tools } : {}),
        ...(body.toolConfig ? { toolConfig: body.toolConfig } : {}),
      }
      const data = await callVendor(
        'gemini',
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        reply,
        { method: 'POST', body: JSON.stringify(payload) },
      )
      if (data === null) return
      recordUsage(request.userId!, 'gemini')
      await chargePointsForCall(request, model, data, request.id)
      return reply.send(success(data))
    },
  )

  server.post(
    '/gemini/image',
    {
      schema: buildSchema({
        summary: 'Gemini 图像生成',
        description: '代理调用 Gemini imagen-3.0 predict 接口进行文生图',
        tags: ['AI', 'Gemini'],
        body: imageBody,
      }),
    },
    async (request, reply) => {
      const body = imageBody.parse(request.body)
      const model = bareMediaModelId(body.model ?? '') || 'imagen-3.0-generate-002'
      const billingUnits = body.n ?? 1
      if (!(await ensureMediaPointsBalance(request, reply, model, 'image', billingUnits))) return
      // 官方 imagen predict 格式:instances + parameters(sampleCount/aspectRatio)
      const parameters: Record<string, unknown> = { sampleCount: billingUnits }
      if (body.size) parameters.aspectRatio = ratioFromSize(body.size)
      const data = await callVendor(
        'gemini',
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:predict`,
        reply,
        {
          method: 'POST',
          body: JSON.stringify({
            instances: [{ prompt: body.prompt }],
            parameters,
          }),
        },
      )
      if (data === null) {
        await releaseMediaPointsHold(request)
        return
      }
      recordUsage(request.userId!, 'gemini')
      await chargeMediaPoints(request, model, 'image', billingUnits, request.id)
      return reply.send(success(data))
    },
  )

  server.post(
    '/gemini/tts',
    {
      preHandler: requireAdmin,
      schema: buildSchema({
        summary: 'Gemini 语音合成',
        description:
          '代理调用 Google Text-to-Speech text:synthesize 接口(低层调试面，仅管理员可用)',
        tags: ['AI', 'Gemini'],
        body: ttsBody,
      }),
    },
    async (request, reply) => {
      const body = ttsBody.parse(request.body)
      // 官方 Google Cloud TTS 格式:input + voice + audioConfig(全部官方参数透传)
      const payload = {
        input: { text: body.text ?? '' },
        voice: {
          languageCode: body.languageCode ?? 'zh-CN',
          ...(body.voice ? { name: body.voice } : {}),
        },
        audioConfig: {
          audioEncoding: body.audioEncoding ?? body.format ?? 'MP3',
          ...(body.speakingRate !== undefined || body.speed !== undefined
            ? { speakingRate: body.speakingRate ?? body.speed }
            : {}),
          ...(body.pitch !== undefined ? { pitch: body.pitch } : {}),
          ...(body.effectsProfileId ? { effectsProfileId: [body.effectsProfileId] } : {}),
          ...(body.sample_rate !== undefined ? { sampleRateHertz: body.sample_rate } : {}),
        },
      }
      const data = await callVendor(
        'gemini',
        'https://texttospeech.googleapis.com/v1/text:synthesize',
        reply,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      )
      if (data === null) return
      recordUsage(request.userId!, 'gemini')
      return reply.send(success(data))
    },
  )

  server.post(
    '/gemini/asr',
    {
      preHandler: requireAdmin,
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: 'Gemini 语音识别',
        description:
          '代理调用 Google Cloud Speech-to-Text speech:recognize 接口(低层调试面，仅管理员可用)',
        tags: ['AI', 'Gemini'],
        body: asrBody,
      }),
    },
    async (request, reply) => {
      const body = asrBody.parse(request.body)
      // 官方 Google STT 格式:config + audio(uri 或 content)
      const payload = {
        config: {
          ...(body.encoding ? { encoding: body.encoding } : {}),
          ...(body.sampleRateHertz !== undefined ? { sampleRateHertz: body.sampleRateHertz } : {}),
          languageCode: body.languageCode ?? 'zh-CN',
          ...(body.audioChannelCount !== undefined
            ? { audioChannelCount: body.audioChannelCount }
            : {}),
          ...(body.enableWordTimeOffsets !== undefined
            ? { enableWordTimeOffsets: body.enableWordTimeOffsets }
            : {}),
        },
        audio: body.audioUrl
          ? { uri: body.audioUrl }
          : body.audioBase64
            ? { content: body.audioBase64 }
            : {},
      }
      const data = await callVendor(
        'gemini',
        'https://speech.googleapis.com/v1/speech:recognize',
        reply,
        { method: 'POST', body: JSON.stringify(payload) },
      )
      if (data === null) return
      recordUsage(request.userId!, 'gemini')
      return reply.send(success(data))
    },
  )

  server.get(
    '/gemini/models',
    {
      schema: buildSchema({
        summary: 'Gemini 模型列表',
        description: '代理调用 Gemini /v1beta/models 接口获取可用模型列表',
        tags: ['AI', 'Gemini'],
      }),
    },
    async (_request, reply) => {
      const data = await callVendor(
        'gemini',
        'https://generativelanguage.googleapis.com/v1beta/models',
        reply,
        { method: 'GET' },
      )
      if (data === null) return
      return reply.send(success(data))
    },
  )

  server.post(
    '/gemini/video',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: 'Gemini 视频生成',
        description: '代理调用 Gemini veo-3.1 predictLongRunning 异步视频生成接口',
        tags: ['AI', 'Gemini'],
        body: promptModelBody,
      }),
    },
    async (request, reply) => {
      const body = promptModelBody.parse(request.body)
      const model = bareMediaModelId(body.model ?? '') || 'veo-3.1-generate-preview'
      const extraParams = body.parameters ?? {}
      const rawSampleCount = Number(body.n ?? extraParams.sampleCount ?? 1)
      const sampleCount = Number.isFinite(rawSampleCount)
        ? Math.min(10, Math.max(1, Math.ceil(rawSampleCount)))
        : 1
      const durationRaw = body.duration ?? extraParams.durationSeconds ?? extraParams.duration
      const duration = videoDurationSeconds(durationRaw, 8)
      const effectiveResolution = body.resolution ?? extraParams.resolution
      const resRaw = String(effectiveResolution ?? '').toLowerCase()
      const resFactor = resRaw.includes('4k') ? 1.5 : 1
      const billingUnits = Math.max(1, Math.ceil(duration * sampleCount * resFactor))
      if (!(await ensureMediaPointsBalance(request, reply, model, 'video', billingUnits))) return
      // 官方 veo predictLongRunning 格式:instances(prompt/image) + parameters(sampleCount/aspectRatio/durationSeconds 等)
      const imageSource = body.imageUrl ?? body.image
      const instance: Record<string, unknown> = { prompt: body.prompt ?? '' }
      if (imageSource && !imageSource.startsWith('http')) {
        instance.image = {
          bytesBase64Encoded: imageSource.replace(/^data:[^,]+,/, ''),
          mimeType: 'image/png',
        }
      }
      const effectiveAspectRatio = body.size
        ? ratioFromSize(body.size)
        : (body.aspect_ratio ?? extraParams.aspectRatio)
      const parameters: Record<string, unknown> = {
        ...extraParams,
        // 外层参数优先，且 sampleCount / durationSeconds 始终显式归一，计费与上游同值。
        sampleCount,
        ...(effectiveAspectRatio !== undefined ? { aspectRatio: effectiveAspectRatio } : {}),
        ...(body.negativePrompt !== undefined ? { negativePrompt: body.negativePrompt } : {}),
        durationSeconds: duration,
        ...(effectiveResolution !== undefined ? { resolution: effectiveResolution } : {}),
        ...(body.seed !== undefined ? { seed: body.seed } : {}),
      }
      const data = await callVendor(
        'gemini',
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:predictLongRunning`,
        reply,
        {
          method: 'POST',
          body: JSON.stringify({
            instances: [instance],
            parameters,
          }),
        },
      )
      if (data === null) {
        await releaseMediaPointsHold(request)
        return
      }
      const task = createTask(request.userId!, 'gemini', 'video', data)
      recordUsage(request.userId!, 'gemini')
      await chargeMediaPoints(request, model, 'video', billingUnits, task.taskId)
      return reply.send(success({ taskId: task.taskId, status: task.status, raw: data }))
    },
  )

  server.post(
    '/gemini/embedding',
    {
      preHandler: requireAdmin,
      schema: buildSchema({
        summary: 'Gemini 文本向量化',
        description:
          '代理调用 Gemini embedContent 接口生成文本向量(默认 text-embedding-004)(低层调试面，仅管理员可用)',
        tags: ['AI', 'Gemini'],
        body: textModelBody,
      }),
    },
    async (request, reply) => {
      const body = textModelBody.parse(request.body)
      const model = body.model ?? 'text-embedding-004'
      // 官方 embedContent 格式:content + taskType + outputDimensionality + title
      const payload = {
        ...(body.task_type ? { taskType: body.task_type } : {}),
        ...(body.output_dimensionality !== undefined
          ? { outputDimensionality: body.output_dimensionality }
          : {}),
        ...(body.title ? { title: body.title } : {}),
        content: { parts: [{ text: body.text }] },
      }
      const data = await callVendor(
        'gemini',
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:embedContent`,
        reply,
        { method: 'POST', body: JSON.stringify(payload) },
      )
      if (data === null) return
      recordUsage(request.userId!, 'gemini')
      return reply.send(success(data))
    },
  )

  server.post(
    '/gemini/multimodal',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: 'Gemini 多模态生成',
        description: '代理调用 Gemini generateContent 接口进行多模态生成(默认 gemini-2.0-flash)',
        tags: ['AI', 'Gemini'],
        body: multimodalBody,
      }),
    },
    async (request, reply) => {
      const body = multimodalBody.parse(request.body)
      const model = body.model ?? 'gemini-2.0-flash'
      if (!(await ensurePointsBalance(request, reply, model))) return
      // 官方 generateContent 格式:contents + systemInstruction + generationConfig + safetySettings + tools
      const genCfg: Record<string, unknown> = { ...(body.generationConfig ?? {}) }
      if (body.temperature !== undefined) genCfg.temperature = body.temperature
      if (body.top_p !== undefined) genCfg.topP = body.top_p
      if (body.max_tokens !== undefined) genCfg.maxOutputTokens = body.max_tokens
      if (body.seed !== undefined) genCfg.seed = body.seed
      const payload = {
        contents: toGeminiContents(body.messages),
        ...(body.systemInstruction !== undefined
          ? { systemInstruction: body.systemInstruction }
          : {}),
        ...(Object.keys(genCfg).length ? { generationConfig: genCfg } : {}),
        ...(body.safetySettings ? { safetySettings: body.safetySettings } : {}),
        ...(body.tools ? { tools: body.tools } : {}),
        ...(body.toolConfig ? { toolConfig: body.toolConfig } : {}),
      }
      const data = await callVendor(
        'gemini',
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        reply,
        { method: 'POST', body: JSON.stringify(payload) },
      )
      if (data === null) return
      recordUsage(request.userId!, 'gemini')
      await chargePointsForCall(request, model, data, request.id)
      return reply.send(success(data))
    },
  )
}

// R4 重构样板:新签名 callVendor(vendor, ctx, reply) 业务路由
// 当前已迁移:DASHSCOPE(10 端点)、DOUBAO(8 端点)、GEMINI(8 端点)
export const llmVendorV2Routes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    if (request.headers.upgrade === 'websocket') return
    if (!(await requireAuth(request, reply))) return
  })

  server.post(
    '/v2/dashscope/chat',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: '[V2] 通义千问对话补全',
        description: 'V2 新签名样板:代理调用 Dashscope 兼容模式 chat/completions',
        tags: ['AI', 'V2'],
        body: chatBody,
      }),
    },
    async (request, reply) => {
      const body = chatBody.parse(request.body)
      if (!(await ensurePointsBalance(request, reply, body.model ?? ''))) return
      const data = await newCallVendor(
        'dashscope',
        { method: 'POST', endpoint: '/compatible-mode/v1/chat/completions', body },
        reply,
      )
      if (data === null) return
      recordUsage(request.userId!, 'dashscope')
      await chargePointsForCall(request, body.model ?? '', data, request.id)
      return reply.send(success(data))
    },
  )

  server.post(
    '/v2/dashscope/image',
    {
      schema: buildSchema({
        summary: '[V2] 通义万相文生图',
        description: 'V2 新签名样板:代理调用 Dashscope text2image/image-synthesis 异步文生图',
        tags: ['AI', 'V2'],
        body: imageBody,
      }),
    },
    async (request, reply) => {
      const body = imageBody.parse(request.body)
      const billingModel = bareMediaModelId(body.model ?? '') || 'wanx-v1'
      const billingUnits = body.n ?? 1
      if (!(await ensureMediaPointsBalance(request, reply, billingModel, 'image', billingUnits)))
        return
      const data = await newCallVendor(
        'dashscope',
        { method: 'POST', endpoint: '/api/v1/services/aigc/text2image/image-synthesis', body },
        reply,
      )
      if (data === null) {
        await releaseMediaPointsHold(request)
        return
      }
      const task = createTask(request.userId!, 'dashscope', 'image', data)
      recordUsage(request.userId!, 'dashscope')
      await chargeMediaPoints(request, billingModel, 'image', billingUnits, task.taskId)
      return reply.send(success({ taskId: task.taskId, status: task.status, raw: data }))
    },
  )

  server.post(
    '/v2/dashscope/tts',
    {
      preHandler: requireAdmin,
      schema: buildSchema({
        summary: '[V2] 通义千问语音合成',
        description:
          'V2 新签名样板:代理调用 Dashscope text-to-audio 接口(低层调试面，仅管理员可用)',
        tags: ['AI', 'V2'],
        body: ttsBody,
      }),
    },
    async (request, reply) => {
      const body = ttsBody.parse(request.body)
      // 官方 CosyVoice 格式:model + input.text + parameters(与 V1 /dashscope/tts 重组一致,平铺 body 直接透传必 400)
      const payload = {
        model: body.model ?? 'cosyvoice-v1',
        input: { text: body.text ?? '' },
        parameters: {
          ...(body.voice ? { voice: body.voice } : {}),
          ...(body.speech_rate !== undefined ? { speech_rate: body.speech_rate } : {}),
          ...(body.volume !== undefined ? { volume: body.volume } : {}),
          ...(body.pitch_rate !== undefined ? { pitch_rate: body.pitch_rate } : {}),
          ...(body.rate !== undefined ? { rate: body.rate } : {}),
          ...(body.format ? { format: body.format } : {}),
          ...(body.sample_rate !== undefined ? { sample_rate: body.sample_rate } : {}),
          ...(body.language_type ? { language_type: body.language_type } : {}),
          ...(body.text_type ? { text_type: body.text_type } : {}),
        },
      }
      const data = await newCallVendor(
        'dashscope',
        { method: 'POST', endpoint: '/api/v1/services/audio/tts/text-to-audio', body: payload },
        reply,
      )
      if (data === null) return
      recordUsage(request.userId!, 'dashscope')
      return reply.send(success(data))
    },
  )

  server.post(
    '/v2/dashscope/asr',
    {
      preHandler: requireAdmin,
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: '[V2] 通义千问语音识别',
        description:
          'V2 新签名样板:代理调用 Dashscope audio/asr/transcription 接口(低层调试面，仅管理员可用)',
        tags: ['AI', 'V2'],
        body: asrBody,
      }),
    },
    async (request, reply) => {
      const body = asrBody.parse(request.body)
      // 官方 Paraformer 录音文件识别格式:model + input[{file_urls}] + parameters(与 V1 /dashscope/asr 重组一致)
      const payload = {
        model: body.model ?? 'paraformer-v2',
        input: [{ file_urls: body.audioUrl ? [body.audioUrl] : [] }],
        parameters: {
          ...(body.language_hints ? { language_hints: body.language_hints } : {}),
          ...(body.disfluency_removal_enabled !== undefined
            ? { disfluency_removal_enabled: body.disfluency_removal_enabled }
            : {}),
          ...(body.vocabulary_id ? { vocabulary_id: body.vocabulary_id } : {}),
          ...(body.special_phrases ? { special_phrases: body.special_phrases } : {}),
        },
      }
      const data = await newCallVendor(
        'dashscope',
        { method: 'POST', endpoint: '/api/v1/services/audio/asr/transcription', body: payload },
        reply,
      )
      if (data === null) return
      recordUsage(request.userId!, 'dashscope')
      return reply.send(success(data))
    },
  )

  server.post(
    '/v2/doubao/chat',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: '[V2] 豆包对话补全',
        description: 'V2 新签名样板:代理调用 Doubao(火山方舟)chat/completions',
        tags: ['AI', 'V2'],
        body: chatBody,
      }),
    },
    async (request, reply) => {
      const body = chatBody.parse(request.body)
      if (!(await ensurePointsBalance(request, reply, body.model ?? ''))) return
      const data = await newCallVendor(
        'doubao',
        { method: 'POST', endpoint: '/api/v3/chat/completions', body },
        reply,
      )
      if (data === null) return
      recordUsage(request.userId!, 'doubao')
      await chargePointsForCall(request, body.model ?? '', data, request.id)
      return reply.send(success(data))
    },
  )

  server.post(
    '/v2/gemini/chat',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: '[V2] Gemini 对话生成',
        description: 'V2 新签名样板:代理调用 Gemini generateContent(默认 gemini-2.0-flash)',
        tags: ['AI', 'V2'],
        body: multimodalBody,
      }),
    },
    async (request, reply) => {
      const body = multimodalBody.parse(request.body)
      const model = body.model ?? 'gemini-2.0-flash'
      if (!(await ensurePointsBalance(request, reply, model))) return
      // 官方 generateContent 格式:contents + systemInstruction + generationConfig(与 V1 /gemini/chat 重组一致)
      const genCfg: Record<string, unknown> = { ...(body.generationConfig ?? {}) }
      if (body.temperature !== undefined) genCfg.temperature = body.temperature
      if (body.top_p !== undefined) genCfg.topP = body.top_p
      if (body.max_tokens !== undefined) genCfg.maxOutputTokens = body.max_tokens
      if (body.seed !== undefined) genCfg.seed = body.seed
      const payload = {
        contents: toGeminiContents(body.messages),
        ...(body.systemInstruction !== undefined
          ? { systemInstruction: body.systemInstruction }
          : {}),
        ...(Object.keys(genCfg).length ? { generationConfig: genCfg } : {}),
        ...(body.safetySettings ? { safetySettings: body.safetySettings } : {}),
        ...(body.tools ? { tools: body.tools } : {}),
        ...(body.toolConfig ? { toolConfig: body.toolConfig } : {}),
      }
      const data = await newCallVendor(
        'gemini',
        {
          method: 'POST',
          endpoint: `/v1beta/models/${encodeURIComponent(model)}:generateContent`,
          body: payload,
          configOverride: { headerName: 'x-goog-api-key' },
        },
        reply,
      )
      if (data === null) return
      recordUsage(request.userId!, 'gemini')
      await chargePointsForCall(request, model, data, request.id)
      return reply.send(success(data))
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /v1/rerank + /v1/moderations 路由(2026-07-31 立)。
 *
 * 补齐主流聚合网关(New API 等)已有但 IHUI-AI 缺失的两个 OpenAI/Cohere 兼容端点:
 * 1. POST /v1/rerank      — Cohere/Jina 兼容重排序(rerank-* 模型)
 * 2. POST /v1/moderations — OpenAI 兼容内容审核(text-moderation-* 模型)
 *
 * 鉴权:复用 plugins/api-key-auth.ts 的 requireApiKeyAuth(Bearer token + developer_api_keys 表)。
 *       模型白名单检查由 requireApiKeyAuth 内置 checkAllowedModels 完成(返回 403)。
 *       若需返回 New API 风格的 1003 业务码,需在 routes/index.ts 整合时
 *       替换为自定义 preHandler 或扩展 api-key-auth 支持 businessCode 映射。
 * 上游:fetch 调用 Cohere/Jina/OpenAI,rerank-* → UPSTREAM_RERANK_BASE/KEY,
 *       text-moderation-* → UPSTREAM_MODERATION_BASE/KEY,未配置返回 5013。
 *
 * 待主 agent 在 routes/index.ts 注册:
 *   import v1RerankModerations from './v1-rerank-moderations.js'
 *   server.register(v1RerankModerations, { prefix: '/v1' })
 *
 * 响应格式:OpenAI/Cohere 兼容(不套 { code, message, data } 壳,与 v1-public.ts 一致)。
 * 错误格式:{ code, message } + HTTP 状态码(400/401/403/502)。
 */
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { requireApiKeyAuth, requireApiKeyQuota } from '../plugins/api-key-auth.js'
import { requireCapabilityRules } from '../utils/capability-guard.js'
import { error } from '../utils/response.js'
// P0 第二批次(2026-07-31 立):rerank/moderations 计费集成
import { recordCall, modelToProviderCode } from '../services/relay-billing-service.js'
import {
  isPaidChannelRequestAllowed,
  paidChannelDeniedResponse,
} from '../services/ai-paid-channel-policy.js'
import {
  extractRetrievalUsage,
  forwardRetrievalViaGateway,
  parseUpstreamErrorBody,
  readRetrievalResponse,
} from '../services/relay-retrieval-service.js'

/** 鉴权后注入 request 的 API Key 上下文(与 v1-public.ts ApiKeyContext 结构一致) */
interface ApiKeyContext {
  id: string
  userId: string
  key: string
  permissions: string[]
  rateLimit: number
}

/** F-277:上游 rerank/moderations 请求超时 —— 上游挂起时按失败返回,不无限占用连接。 */
const RERANK_MODERATION_TIMEOUT_MS = 60_000

// =============================================================================
// 类型定义(OpenAI/Cohere 兼容响应类型,inline 定义避免污染 @ihui/types)
// =============================================================================

/** Cohere/Jina rerank 响应单个结果 */
interface RerankResult {
  index: number
  relevance_score: number
  document?: { text: string }
}

/** Cohere/Jina rerank 完整响应 */
interface RerankResponse {
  id: string
  results: RerankResult[]
  /** Voyage 形态：data 与 Cohere/Jina 的 results 同义。 */
  data?: RerankResult[]
  meta?: {
    tokens?: { input?: number; output?: number }
    billed_units?: { input?: number; output?: number }
  }
}

/** OpenAI moderation 单个结果 */
interface ModerationResult {
  flagged: boolean
  categories: Record<string, boolean>
  category_scores: Record<string, number>
}

/** OpenAI moderation 完整响应 */
interface ModerationResponse {
  id: string
  model: string
  results: ModerationResult[]
}

/** 上游渠道配置 */
interface UpstreamConfig {
  baseUrl: string
  apiKey: string
}

// =============================================================================
// Zod schemas(请求体校验)
// =============================================================================

const rerankSchema = z
  .object({
    model: z.string().min(1),
    query: z.string().min(1),
    documents: z
      .array(z.union([z.string().min(1), z.object({ text: z.string().min(1) }).passthrough()]))
      .min(1)
      .max(2048),
    top_n: z.number().int().positive().optional(),
    top_k: z.number().int().positive().optional(),
    return_documents: z.boolean().optional(),
  })
  .passthrough()

const moderationsSchema = z.object({
  model: z.string().optional().default('text-moderation-latest'),
  input: z.union([z.string(), z.array(z.string().min(1))]),
})

// =============================================================================
// 上游配置解析
// =============================================================================

/** 解析 rerank 上游配置(UPSTREAM_RERANK_BASE / UPSTREAM_RERANK_KEY) */
function getRerankUpstream(): UpstreamConfig | null {
  const baseUrl = process.env.UPSTREAM_RERANK_BASE
  const apiKey = process.env.UPSTREAM_RERANK_KEY
  if (!baseUrl || !apiKey) return null
  return { baseUrl: baseUrl.replace(/\/+$/, ''), apiKey }
}

/** 解析 moderations 上游配置(UPSTREAM_MODERATION_BASE / UPSTREAM_MODERATION_KEY) */
function getModerationUpstream(): UpstreamConfig | null {
  const baseUrl = process.env.UPSTREAM_MODERATION_BASE
  const apiKey = process.env.UPSTREAM_MODERATION_KEY
  if (!baseUrl || !apiKey) return null
  return { baseUrl: baseUrl.replace(/\/+$/, ''), apiKey }
}

// =============================================================================
// 路由插件
// =============================================================================

// O3 能力闸:rerank / moderations 各自独立 scope(此前只要有 key 即可调用)
const rerankCapabilityGate = requireCapabilityRules([
  { methods: ['POST'], pattern: /^\/v1\/rerank$/, scope: 'rerank:write' },
  { methods: ['POST'], pattern: /^\/v1\/moderations$/, scope: 'moderation:write' },
])

const v1RerankModerations: FastifyPluginAsync = async (server) => {
  // ===== 1. POST /rerank — Cohere/Jina 兼容重排序 =====
  server.post(
    '/rerank',
    {
      schema: {
        description: 'Cohere/Jina 兼容重排序(rerank-* 模型)',
        tags: ['Rerank'],
        body: {
          type: 'object',
          properties: {
            model: { type: 'string', description: '如 rerank-multilingual-v3.0' },
            query: { type: 'string' },
            documents: {
              type: 'array',
              items: {
                anyOf: [
                  { type: 'string' },
                  {
                    type: 'object',
                    properties: { text: { type: 'string' } },
                    required: ['text'],
                  },
                ],
              },
            },
            top_n: { type: 'integer', minimum: 1 },
            top_k: { type: 'integer', minimum: 1 },
            return_documents: { type: 'boolean' },
          },
          required: ['model', 'query', 'documents'],
          additionalProperties: true,
        },
      },
      // F-277:计费端点漏挂 ApiKeyQuota ⇒ 单 Key 无上限消耗平台额度
      preHandler: [requireApiKeyAuth, rerankCapabilityGate, requireApiKeyQuota()],
    },
    async (request, reply) => {
      const parsed = rerankSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { model, query, documents, top_n, return_documents } = parsed.data
      const rawBody = { ...(request.body as Record<string, unknown>) }
      const apiKey = (request as FastifyRequest & { apiKey?: ApiKeyContext }).apiKey
      const consentRaw = request.headers['x-ihui-paid-consent']
      const paidConsentToken = Array.isArray(consentRaw) ? consentRaw[0] : consentRaw

      // 2026-12-21（对标 Magpie）：先走统一网关的 /rerank 渠道路由，厂商响应（Cohere/Jina results
      // 或 Voyage data）原样透传；不支持检索的模型在服务层直接 404。
      const gateway = await forwardRetrievalViaGateway({
        kind: 'rerank',
        model,
        body: rawBody,
        ...(apiKey?.userId ? { userId: apiKey.userId } : {}),
        ...(apiKey?.id ? { apiKeyId: apiKey.id } : {}),
        ...(paidConsentToken ? { paidConsentToken } : {}),
      })
      if (gateway.ok) {
        const read = await readRetrievalResponse(gateway.response)
        if (!read.ok) return reply.status(502).send(error(502, read.message))
        const usage = extractRetrievalUsage('rerank', read.json, rawBody)
        if (apiKey) {
          void recordCall({
            apiKeyId: apiKey.id,
            userId: apiKey.userId,
            model,
            prompt: query.slice(0, 5000),
            response: read.text.slice(0, 5000),
            promptTokens: usage.promptTokens,
            completionTokens: 0,
            totalTokens: usage.totalTokens,
            latencyMs: Math.round(gateway.latencyMs ?? 0),
            status: 'success',
            providerCode: gateway.providerCode ?? modelToProviderCode(model),
            clientIp: request.ip,
            httpStatus: gateway.response.status,
            metadata: {
              endpoint: 'rerank',
              routedVia: 'gateway',
              documentsCount: documents.length,
              ...(gateway.channelGroup ? { channelGroup: gateway.channelGroup } : {}),
              ...(gateway.upstreamModel ? { upstreamModel: gateway.upstreamModel } : {}),
            },
          }).catch((e) => {
            console.error('[v1/rerank] recordCall FAIL', e?.message || e)
          })
        }
        return reply
          .status(gateway.response.status)
          .header(
            'content-type',
            gateway.response.headers?.get?.('content-type') ?? 'application/json; charset=utf-8',
          )
          .send(read.json)
      }
      if (gateway.notFound && gateway.invalid) {
        return reply.status(404).send(error(404, gateway.message))
      }
      if (!gateway.notFound) {
        if (gateway.errorCode === 'PAID_CHANNEL_NOT_AUTHORIZED') {
          return reply
            .status(403)
            .send(
              paidChannelDeniedResponse(
                gateway.providerCode ?? modelToProviderCode(model),
                gateway.modelId ?? model,
              ),
            )
        }
        if (gateway.retryAfter) reply.header('Retry-After', gateway.retryAfter)
        const raw = parseUpstreamErrorBody(gateway.upstreamError)
        if (raw) {
          return reply
            .status(gateway.status)
            .header('content-type', 'application/json; charset=utf-8')
            .send(raw)
        }
        return reply.status(gateway.status).send(error(gateway.code, gateway.message))
      }

      const upstream = getRerankUpstream()
      if (!upstream) {
        // 网关无渠道且未配置旧环境变量：按 Magpie 口径返回 404，而不是笼统 502。
        return reply.status(404).send(error(404, `模型 ${model} 未配置可用的重排渠道`))
      }
      const legacyProvider =
        model.includes('/') && !/^rerank/i.test(model)
          ? model.slice(0, model.indexOf('/'))
          : /jina/i.test(model)
            ? 'jina'
            : /voyage/i.test(model)
              ? 'voyage'
              : 'cohere'
      if (
        !(await isPaidChannelRequestAllowed(
          { userId: request.userId ?? apiKey?.userId, headers: request.headers },
          legacyProvider,
          model,
        ))
      ) {
        return reply.status(403).send(paidChannelDeniedResponse(legacyProvider, model))
      }

      try {
        const body: Record<string, unknown> = {
          ...rawBody,
          model,
          query,
          documents,
          return_documents: return_documents ?? true,
        }
        if (top_n !== undefined) body.top_n = top_n

        const resp = await fetch(`${upstream.baseUrl}/v1/rerank`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${upstream.apiKey}`,
          },
          body: JSON.stringify(body),
          // F-277:上游不响应时按超时失败,不再无限挂起
          signal: AbortSignal.timeout(RERANK_MODERATION_TIMEOUT_MS),
        })

        if (!resp.ok) {
          const errText = await resp.text().catch(() => '')
          return reply
            .status(502)
            .send(error(502, `上游 rerank 调用失败 (${resp.status}): ${errText.slice(0, 200)}`))
        }

        const rawData = (await resp.json()) as Partial<RerankResponse>
        const rawResults = Array.isArray(rawData.results)
          ? rawData.results
          : Array.isArray(rawData.data)
            ? rawData.data
            : []
        const result: RerankResponse = {
          id: rawData.id ?? `rerank-${randomUUID()}`,
          results: rawResults,
          meta: rawData.meta,
        }
        // P0 第二批次(2026-07-31 立):rerank 计费(按 input tokens 计费,output tokens 为 0)
        if (apiKey) {
          const usage = extractRetrievalUsage('rerank', rawData, rawBody)
          void recordCall({
            apiKeyId: apiKey.id,
            userId: apiKey.userId,
            model,
            prompt: query.slice(0, 5000),
            response: JSON.stringify(result.results.slice(0, 10)),
            promptTokens: usage.promptTokens,
            completionTokens: 0,
            totalTokens: usage.totalTokens,
            latencyMs: 0,
            status: 'success',
            providerCode: modelToProviderCode(model),
            clientIp: request.ip,
            httpStatus: resp.status,
            metadata: {
              endpoint: 'rerank',
              routedVia: 'legacy',
              documentsCount: documents.length,
            },
          }).catch((e) => {
            console.error('[v1/rerank] recordCall FAIL', e?.message || e)
          })
        }
        return reply.send(result)
      } catch (e) {
        return reply.status(502).send(error(502, (e as Error).message || '上游 rerank 调用失败'))
      }
    },
  )

  // ===== 2. POST /moderations — OpenAI 兼容内容审核 =====
  server.post(
    '/moderations',
    {
      schema: {
        description: 'OpenAI 兼容内容审核(text-moderation-* 模型)',
        tags: ['Moderations'],
        body: {
          type: 'object',
          properties: {
            model: {
              type: 'string',
              default: 'text-moderation-latest',
              description: 'text-moderation-latest / text-moderation-stable',
            },
            input: {
              anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
            },
          },
          required: ['input'],
        },
      },
      // F-277:计费端点漏挂 ApiKeyQuota ⇒ 单 Key 无上限消耗平台额度
      preHandler: [requireApiKeyAuth, rerankCapabilityGate, requireApiKeyQuota()],
    },
    async (request, reply) => {
      const parsed = moderationsSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { model, input } = parsed.data

      const upstream = getModerationUpstream()
      if (!upstream) {
        return reply.status(502).send(error(5013, '上游 moderations 渠道未配置'))
      }
      if (
        !(await isPaidChannelRequestAllowed(
          {
            userId: request.userId ?? (request as FastifyRequest & { apiKey?: ApiKeyContext }).apiKey?.userId,
            headers: request.headers,
          },
          'openai',
          model,
        ))
      ) {
        return reply.status(403).send(paidChannelDeniedResponse('openai', model))
      }

      try {
        const body: Record<string, unknown> = { input, model }

        const resp = await fetch(`${upstream.baseUrl}/v1/moderations`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${upstream.apiKey}`,
          },
          body: JSON.stringify(body),
          // F-277:上游不响应时按超时失败,不再无限挂起
          signal: AbortSignal.timeout(RERANK_MODERATION_TIMEOUT_MS),
        })

        if (!resp.ok) {
          const errText = await resp.text().catch(() => '')
          return reply
            .status(502)
            .send(
              error(502, `上游 moderations 调用失败 (${resp.status}): ${errText.slice(0, 200)}`),
            )
        }

        const data = (await resp.json()) as Partial<ModerationResponse>
        const result: ModerationResponse = {
          id: data.id ?? `modr-${randomUUID()}`,
          model: data.model ?? model,
          results: Array.isArray(data.results) ? data.results : [],
        }
        // P0 第二批次(2026-07-31 立):moderations 计费(按 input tokens 计费,output tokens 为 0)
        const apiKey = (request as FastifyRequest & { apiKey?: ApiKeyContext }).apiKey
        if (apiKey) {
          const inputText = Array.isArray(input) ? input.join('\n') : input
          const inputTokens = Math.ceil(inputText.length / 4)
          void recordCall({
            apiKeyId: apiKey.id,
            userId: apiKey.userId,
            model,
            prompt: inputText,
            response: JSON.stringify(result.results.slice(0, 10)),
            promptTokens: inputTokens,
            completionTokens: 0,
            totalTokens: inputTokens,
            latencyMs: 0,
            status: 'success',
            providerCode: modelToProviderCode(model),
            clientIp: request.ip,
            httpStatus: resp.status,
            metadata: { endpoint: 'moderations' },
          }).catch((e) => {
            console.error('[v1/moderations] recordCall FAIL', e?.message || e)
          })
        }
        return reply.send(result)
      } catch (e) {
        return reply
          .status(502)
          .send(error(502, (e as Error).message || '上游 moderations 调用失败'))
      }
    },
  )
}

export default v1RerankModerations
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

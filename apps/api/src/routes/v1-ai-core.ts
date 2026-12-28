// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /v1/* 对外开放 API — AI 核心类路由(2026-07-22 立)。
 *
 * 所有端点统一 requireApiKeyAuth + requireApiKeyPermission + requireApiKeyQuota 三重 preHandler。
 * 响应格式 OpenAI 兼容(不套 { code, message, data } 壳)。
 * 鉴权由 plugins/api-key-auth.ts 提供,契约类型由 @ihui/types 提供。
 *
 * 端点清单(20 个):
 * 1.  POST   /v1/embeddings                 — Embedding 向量生成(权限: embeddings:write)
 * 2.  POST   /v1/chat/vision                — 视觉理解(权限: chat:write)
 * 3.  POST   /v1/chat/moa                   — Mixture of Agents(权限: chat:write)
 * 4.  GET    /v1/moa-presets                — MoA 预设列表(权限: models:read)
 * 5.  POST   /v1/moa-presets                — 创建 MoA 预设(权限: models:write)
 * 6.  GET    /v1/models/:id                 — 模型详情(权限: models:read)
 * 7.  GET    /v1/vendors/:vendor/models     — 厂商模型列表(权限: models:read)
 * 8.  GET    /v1/user/models                — 用户模型列表(权限: models:read)
 * 9.  POST   /v1/user/models                — 创建用户模型(权限: models:write)
 * 10. PUT    /v1/user/models/:id            — 更新用户模型(权限: models:write)
 * 11. DELETE /v1/user/models/:id            — 删除用户模型(权限: models:write)
 * 12. POST   /v1/agents/execute             — Agent 高级执行(权限: agents:call)
 * 13. POST   /v1/agents/execute/stream     — Agent 流式执行(权限: agents:call)
 * 14. GET    /v1/agents/tasks/:id/status   — 任务状态(权限: agents:read)
 * 15. POST   /v1/agents/tasks/:id/cancel   — 取消任务(权限: agents:call)
 * 16. GET    /v1/agents/sessions           — 会话列表(权限: agents:read)
 * 17. DELETE /v1/agents/sessions/:id       — 删除会话(权限: agents:read)
 * 18. POST   /v1/agents/pipeline           — Pipeline 编排(权限: agents:call)
 * 19. POST   /v1/agents/parallel           — 并行执行(权限: agents:call)
 * 20. POST   /v1/agents/decompose          — 任务分解(权限: agents:call)
 */
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
// O4b 数据闸接线(2026-09-20):本文件里 `zhs_ai_user_model_chat_config`(用户自有模型
// 配置,含各家 apiKey)的读写一律改走受控出口 —— 机器凭据(models:write = scoped-write)
// 的语句必须自带 owner 谓词,否则出口即 403 DATA_SCOPE_DENIED。
// 例外:GET /v1/user/models 走 `dbRead`(原始出口)。该端点的能力是 models:read,
// 目录 dataClass=compute → 模式 self-metadata,按设计**不得触达任何业务表**(含本表),
// 接线会把一个"只返回调用方自有配置"的在用端点打死成恒定 403。正解在目录侧
// (重定 models:read 的 dataClass,或给"自有行读取"开白名单)—— 不在本次文件范围。
import { dbRead, dbScoped, dbReadScoped } from '../db/index.js'
import { zhsAiUserModelChatConfig } from '@ihui/database'
import { encryptCredential, decryptCredential } from '../utils/crypto.js'
import type {
  V1EmbeddingsResponse,
  V1ChatVisionRequest,
  V1ChatVisionResponse,
  V1ChatMoaRequest,
  V1ChatMoaResponse,
  V1MoaPresetsResponse,
  V1CreateMoaPresetRequest,
  V1ModelInfo,
  V1VendorModelsResponse,
  V1UserModelConfig,
  V1UserModelsResponse,
  V1CreateUserModelRequest,
  V1AgentExecuteRequest,
  V1AgentExecuteResponse,
  V1AgentSessionsResponse,
  V1AgentPipelineRequest,
  V1AgentPipelineResponse,
  V1AgentParallelRequest,
  V1AgentParallelResponse,
} from '@ihui/types'
// G-161:权限模式唯一真源(跨端 + 跨语言对账由 guardian 第 68 项守)
import { PERMISSION_MODES, normalizePermissionMode } from '@ihui/types'
import { requireApiKeyAuth, requireApiKeyQuota } from '../plugins/api-key-auth.js'
import { requireCapability } from '../utils/capability-guard.js'
import { error } from '../utils/response.js'
import { lookupRelayPublicModel } from './v1-public.js'
import {
  getUserId,
  maskKey,
  jsonInit,
  deriveModelCapabilities,
  type ApiKeyContext,
} from './v1-shared.js'
// /v1 网关专用:ai-service 调用注入系统 access token(2026-09-13 修 jwt_auth 401)
import { aiServiceSystemFetch } from '../utils/ai-service-fetch.js'
import { isUuidString } from '../utils/uuid.js'
import { recordCall, modelToProviderCode } from '../services/relay-billing-service.js'
import { paidChannelDeniedResponse } from '../services/ai-paid-channel-policy.js'
import {
  extractRetrievalUsage,
  forwardRetrievalViaGateway,
  parseUpstreamErrorBody,
  readRetrievalResponse,
} from '../services/relay-retrieval-service.js'

function paidConsentHeaderOf(
  headers: Record<string, string | string[] | undefined>,
): string | undefined {
  const raw = headers['x-ihui-paid-consent']
  return Array.isArray(raw) ? raw[0] : raw
}

function paidDeniedFromText(
  text: string,
): { providerCode?: string; modelId?: string; message?: string } | null {
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>
    if (parsed?.errorCode !== 'PAID_CHANNEL_NOT_AUTHORIZED') return null
    return {
      providerCode: typeof parsed.providerCode === 'string' ? parsed.providerCode : undefined,
      modelId: typeof parsed.modelId === 'string' ? parsed.modelId : undefined,
      message: typeof parsed.message === 'string' ? parsed.message : undefined,
    }
  } catch {
    return null
  }
}

/**
 * F-191(2026-11-08):系统 token 转发的 AI 调用此前只限流、不记账。
 * 这里按上游 usage 归账到发起调用的 Key/用户,避免白用平台系统 token。
 */
function recordAiCoreCall(
  request: FastifyRequest,
  endpoint: string,
  model: string,
  promptText: string,
  responseText: string,
  usage: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | undefined,
  extra?: Record<string, unknown>,
): void {
  const key = (request as unknown as { apiKey?: { id: string; userId: string } }).apiKey
  if (!key) return
  const promptTokens = usage?.prompt_tokens ?? Math.max(1, Math.ceil(promptText.length / 4))
  const completionTokens =
    usage?.completion_tokens ?? Math.max(0, Math.ceil(responseText.length / 4))
  const totalTokens = usage?.total_tokens ?? promptTokens + completionTokens
  void recordCall({
    apiKeyId: key.id,
    userId: key.userId,
    model,
    prompt: promptText.slice(0, 5000),
    response: responseText.slice(0, 5000),
    promptTokens,
    completionTokens,
    totalTokens,
    latencyMs: 0,
    status: 'success',
    providerCode: modelToProviderCode(model),
    clientIp: request.ip,
    httpStatus: 200,
    metadata: { endpoint, ...extra },
  }).catch((e: unknown) => {
    request.log.error({ err: e }, `[v1/${endpoint}] recordCall FAIL`)
  })
}

// =============================================================================
// Zod schemas
// =============================================================================

const embeddingsSchema = z
  .object({
    model: z.string().min(1),
    input: z.union([
      z.string().min(1),
      z
        .array(z.union([z.string().min(1), z.array(z.number().int())]))
        .min(1)
        .max(2048),
    ]),
    dimensions: z.number().int().positive().optional(),
  })
  .passthrough()

const chatVisionSchema = z.object({
  model: z.string().min(1),
  image: z.string().min(1),
  prompt: z.string().min(1),
  maxTokens: z.number().int().positive().optional(),
})

const chatMoaSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['system', 'user', 'assistant']),
        content: z.string(),
      }),
    )
    .min(1),
  presetId: z.string().optional(),
  stream: z.boolean().optional().default(false),
})

const createMoaPresetSchema = z.object({
  name: z.string().min(1),
  models: z.array(z.string()).min(1).max(100),
  strategy: z.string().min(1),
})

const createUserModelSchema = z.object({
  name: z.string().min(1).max(64),
  provider: z.string().min(1).max(64),
  model: z.string().min(1).max(128),
  apiKey: z.string().min(1).max(256),
  baseUrl: z.url().optional(),
})

const updateUserModelSchema = z.object({
  name: z.string().min(1).max(64).optional(),
  provider: z.string().min(1).max(64).optional(),
  model: z.string().min(1).max(128).optional(),
  apiKey: z.string().min(1).max(256).optional(),
  baseUrl: z.url().optional(),
})

export const agentExecuteSchema = z.object({
  agentId: z.string().min(1),
  input: z.string().min(1),
  sessionId: z.string().optional(),
  permissionMode: z.string().optional(),
  permissionPreset: z.string().optional(),
  agentPreset: z.string().min(1).optional(),
  maxIterations: z.number().int().positive().optional(),
})

/**
 * /v1/agents/execute(+ /stream)转发体装配 —— 两处原本各写一遍且都写错了:
 * ① ai-service 的请求模型字段名是 `goal`,这里过去只发 `input`,而 `goal` 是必填
 *    → 端点**每次**被 Pydantic 判 422(docs/developer/api/agents.md 承诺的对外能力从未通);
 * ② `permissionMode` 过去原样透传,而 ai-service 认不出即构造期 ValueError(→500)、
 *    或字段干脆不存在而被静默丢弃 → 在此边界归一到唯一真源,认不出直接 400。
 */
export function buildAgentExecuteBody(
  req: V1AgentExecuteRequest,
): { ok: true; body: Record<string, unknown> } | { ok: false; message: string } {
  const body: Record<string, unknown> = {
    agent_id: req.agentId,
    input: req.input,
    goal: req.input,
  }
  if (req.sessionId) body.session_id = req.sessionId
  if (req.agentPreset !== undefined) {
    if (
      req.permissionMode !== undefined ||
      req.permissionPreset !== undefined ||
      req.maxIterations !== undefined
    ) {
      return {
        ok: false,
        message: 'agentPreset 与 permissionMode / permissionPreset / maxIterations 互斥,不得同给',
      }
    }
    body.agent_preset = req.agentPreset
    return { ok: true, body }
  }
  if (req.maxIterations) body.max_iterations = req.maxIterations
  if (req.permissionMode !== undefined) {
    const mode = normalizePermissionMode(req.permissionMode)
    if (!mode) {
      return {
        ok: false,
        message: `非法 permissionMode:${req.permissionMode}(取值必须为 ${PERMISSION_MODES.join(' / ')} 或其别名)`,
      }
    }
    body.permission_mode = mode
  }
  if (req.permissionPreset !== undefined) body.permission_preset = req.permissionPreset
  return { ok: true, body }
}

const agentPipelineSchema = z.object({
  steps: z
    .array(
      z.object({
        agentId: z.string().min(1),
        input: z.string().min(1),
        dependsOn: z.array(z.number().int()).max(100).optional(),
      }),
    )
    .min(1)
    .max(100),
})

const agentParallelSchema = z.object({
  tasks: z
    .array(
      z.object({
        agentId: z.string().min(1),
        input: z.string().min(1),
      }),
    )
    .min(1)
    .max(100),
})

// =============================================================================
// Fastify OpenAPI schemas(共享)
// =============================================================================

const errorResponseSchema = {
  type: 'object',
  properties: { code: { type: 'number' }, message: { type: 'string' } },
}

// 检索网关可能把上游拒绝 JSON 原样交还客户端（字段形态由厂商决定，不做白名单剥离）。
const gatewayErrorResponseSchema = { type: 'object', additionalProperties: true }

// =============================================================================
// 辅助函数
// =============================================================================

/** 从 apiKey 上下文取 userId,失败 reply 401。 */

/** 屏蔽 API Key 中间部分,只保留首 4 + 末 4 字符。 */

/**
 * 通用 ai-service 转发(JSON 请求 + JSON 响应)。
 * 失败返回 503 + 错误信息,成功返回 ai-service 原始 JSON。
 */
async function forwardAiService(
  reply: FastifyReply,
  path: string,
  init: RequestInit,
): Promise<void> {
  try {
    const resp = await aiServiceSystemFetch(path, init)
    if (!resp.ok) {
      const txt = await resp.text().catch(() => '')
      return reply
        .status(503)
        .send(error(503, `AI service unavailable (${resp.status}): ${txt.slice(0, 200)}`))
    }
    const data = await resp.json()
    return reply.send(data)
  } catch (e) {
    return reply.status(503).send(error(503, (e as Error).message || 'AI service unavailable'))
  }
}

/** 构造 JSON 请求 init。 */

/**
 * 从 ai-service /api/llm/models 提取模型列表(兼容多种格式)。
 * 失败返回 null,由调用方决定降级策略。
 */
async function fetchAiServiceModels(): Promise<
  Array<{ id: string; ownedBy?: string; created?: number }>
> {
  const resp = await aiServiceSystemFetch('/api/llm/models', { method: 'GET' })
  if (!resp.ok) return []
  const data = (await resp.json()) as unknown
  let models: unknown[] = []
  if (Array.isArray(data)) {
    models = data
  } else if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>
    if (Array.isArray(obj.data)) models = obj.data
    else if (Array.isArray(obj.models)) models = obj.models
  }
  return models.map((m) => {
    const mo = (m ?? {}) as Record<string, unknown>
    const id =
      (typeof mo.id === 'string' && mo.id) ||
      (typeof mo.model === 'string' && mo.model) ||
      (typeof mo.code === 'string' && mo.code) ||
      (typeof mo.name === 'string' && mo.name) ||
      'unknown'
    const ownedBy =
      (typeof mo.owned_by === 'string' && mo.owned_by) ||
      (typeof mo.provider === 'string' && mo.provider) ||
      (typeof mo.manufacturer === 'string' && mo.manufacturer) ||
      undefined
    const created = typeof mo.created === 'number' ? mo.created : undefined
    return { id, ownedBy, created }
  })
}

/** 主流模型上下文窗口大小静态映射(未知模型返回 undefined)。 */
const CONTEXT_WINDOW_MAP: Record<string, number> = {
  'gpt-4o': 128000,
  'gpt-4o-mini': 128000,
  'gpt-4-turbo': 128000,
  'gpt-4': 8192,
  'gpt-3.5-turbo': 16385,
  'gpt-5': 256000,
  'claude-3-5-sonnet': 200000,
  'claude-3-5-haiku': 200000,
  'claude-3-opus': 200000,
  'claude-3-sonnet': 200000,
  'claude-3-haiku': 200000,
  'claude-4-opus': 200000,
  o1: 200000,
  'o1-mini': 128000,
  'o1-preview': 128000,
  o3: 200000,
  'o3-mini': 200000,
  'o4-mini': 200000,
  'gemini-1.5-pro': 2000000,
  'gemini-1.5-flash': 1000000,
  'gemini-2.0-flash': 1000000,
  'gemini-2.5-pro': 2000000,
  'glm-4': 128000,
  'glm-4-flash': 128000,
  'glm-4-plus': 128000,
  'glm-4v': 8192,
  'deepseek-chat': 64000,
  'deepseek-coder': 64000,
  'deepseek-reasoner': 64000,
  'qwen-plus': 131072,
  'qwen-max': 32768,
  'qwen-turbo': 8192,
  'moonshot-v1-8k': 8192,
  'moonshot-v1-32k': 32768,
  'moonshot-v1-128k': 131072,
}

/** 查模型上下文窗口大小(模糊匹配,unknown → undefined)。 */
function lookupContextWindow(modelName: string): number | undefined {
  const name = modelName.toLowerCase()
  if (CONTEXT_WINDOW_MAP[name] !== undefined) return CONTEXT_WINDOW_MAP[name]
  for (const key of Object.keys(CONTEXT_WINDOW_MAP)) {
    if (name.startsWith(key) || name.includes(key)) {
      return CONTEXT_WINDOW_MAP[key]!
    }
  }
  return undefined
}

/**
 * SSE 终止帧判定：payload 恰好为 `[DONE]`（正文里出现该字样不得误判）。
 *
 * 用于裸透传链路：流结束标记必须由本服务收尾统一发且只发一次。上游自带的
 * `data: [DONE]` 若也原样写下，客户端会收到**双终止帧**（严格实现提前截断或
 * 报协议错，宽松实现白跑一轮解析）。2026-10-23 修。
 */
function isSseDonePayload(line: string): boolean {
  const idx = line.indexOf(':')
  return idx >= 0 && line.slice(idx + 1).trim() === '[DONE]'
}

/**
 * 构造 OpenAI 风格模型对象(同时保留既有 `ownedBy` 字段,补齐标准 `owned_by`,老客户端零破坏)。
 */
function modelInfoOf(
  id: string,
  ownedBy: string,
  created?: number,
): V1ModelInfo & { owned_by: string } {
  return {
    id,
    object: 'model',
    created: created ?? Math.floor(Date.now() / 1000),
    ownedBy,
    owned_by: ownedBy,
    capabilities: deriveModelCapabilities(id),
    contextWindow: lookupContextWindow(id),
    supportsStream: true,
  }
}

/**
 * GET /v1/models/:id 的单一解析器:先查网关公开模型目录(含 doubao/trae/workbuddy 等带前缀 ID),
 * 未命中再回退 ai-service 模型目录;两处都无才判 404。
 */
async function resolveV1ModelInfo(
  id: string,
  userId?: string,
): Promise<(V1ModelInfo & { owned_by: string }) | null> {
  const relay = await lookupRelayPublicModel(id, userId)
  if (relay) {
    const ownedBy = typeof relay['owned_by'] === 'string' ? relay['owned_by'] : 'ihui'
    const created = typeof relay['created'] === 'number' ? relay['created'] : undefined
    return modelInfoOf(String(relay['id'] ?? id), ownedBy, created)
  }
  const models = await fetchAiServiceModels()
  const found = models.find((m) => m.id === id)
  if (!found) return null
  return modelInfoOf(found.id, found.ownedBy ?? 'ihui', found.created)
}

// =============================================================================
// 路由插件
// =============================================================================

const v1AiCoreRoutes: FastifyPluginAsync = async (server) => {
  // ===== 1. POST /embeddings — Embedding 向量生成 =====
  server.post(
    '/embeddings',
    {
      schema: {
        description: 'Embedding 向量生成',
        tags: ['AI Core'],
        body: {
          type: 'object',
          properties: {
            model: { type: 'string' },
            input: { type: ['string', 'array'] },
            dimensions: { type: 'number' },
          },
          required: ['model', 'input'],
          additionalProperties: true,
        },
        response: {
          // 统一网关路径按 Magpie 口径原样透传厂商响应（usage 可能是 snake_case、meta 等扩展键），
          // 并保留上游常见 4xx/5xx 拒绝状态与错误体。
          200: { type: 'object', additionalProperties: true },
          400: gatewayErrorResponseSchema,
          401: errorResponseSchema,
          403: gatewayErrorResponseSchema,
          404: gatewayErrorResponseSchema,
          405: gatewayErrorResponseSchema,
          408: gatewayErrorResponseSchema,
          409: gatewayErrorResponseSchema,
          413: gatewayErrorResponseSchema,
          415: gatewayErrorResponseSchema,
          422: gatewayErrorResponseSchema,
          429: gatewayErrorResponseSchema,
          500: gatewayErrorResponseSchema,
          502: gatewayErrorResponseSchema,
          503: gatewayErrorResponseSchema,
          504: gatewayErrorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('embeddings:write'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      const parsed = embeddingsSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { model, input, dimensions } = parsed.data
      const rawBody = { ...(request.body as Record<string, unknown>) }
      const apiKey = (request as FastifyRequest & { apiKey?: ApiKeyContext }).apiKey
      const consentRaw = request.headers['x-ihui-paid-consent']
      const paidConsentToken = Array.isArray(consentRaw) ? consentRaw[0] : consentRaw

      // 2026-12-21（对标 Magpie）：先走统一网关的 /embeddings 渠道路由，厂商响应原样透传。
      const gateway = await forwardRetrievalViaGateway({
        kind: 'embedding',
        model,
        body: rawBody,
        ...(apiKey?.userId ? { userId: apiKey.userId } : {}),
        ...(apiKey?.id ? { apiKeyId: apiKey.id } : {}),
        ...(paidConsentToken ? { paidConsentToken } : {}),
      })
      if (gateway.ok) {
        const read = await readRetrievalResponse(gateway.response)
        if (!read.ok) return reply.status(502).send(error(502, read.message))
        const usage = extractRetrievalUsage('embedding', read.json, rawBody)
        if (apiKey) {
          void recordCall({
            apiKeyId: apiKey.id,
            userId: apiKey.userId,
            model,
            prompt: JSON.stringify(rawBody['input'] ?? '').slice(0, 5000),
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
              endpoint: 'embeddings',
              routedVia: 'gateway',
              ...(gateway.channelGroup ? { channelGroup: gateway.channelGroup } : {}),
              ...(gateway.upstreamModel ? { upstreamModel: gateway.upstreamModel } : {}),
            },
          }).catch((e: unknown) => {
            request.log.error({ err: e }, '[v1/embeddings] recordCall FAIL')
          })
        }
        return reply
          .status(200)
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
        const status = gateway.status as
          400 | 401 | 403 | 404 | 405 | 408 | 409 | 413 | 415 | 422 | 429 | 500 | 502 | 503 | 504
        const raw = parseUpstreamErrorBody(gateway.upstreamError)
        if (raw) {
          return reply
            .status(status)
            .header('content-type', 'application/json; charset=utf-8')
            .send(raw)
        }
        return reply.status(status).send(error(gateway.code, gateway.message))
      }

      // 网关没有该模型渠道 → 保留既有 ai-service 兼容链路（零渠道站点不受影响）。
      try {
        const body: Record<string, unknown> = { model, input }
        if (dimensions !== undefined) body.dimensions = dimensions
        const resp = await aiServiceSystemFetch('/api/llm/embeddings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
        if (!resp.ok) {
          const txt = await resp.text().catch(() => '')
          if (resp.status === 403) {
            try {
              const denied = JSON.parse(txt) as {
                errorCode?: string
                providerCode?: string
                modelId?: string
                message?: string
              }
              if (denied?.errorCode === 'PAID_CHANNEL_NOT_AUTHORIZED') {
                return reply
                  .status(403)
                  .send(
                    paidChannelDeniedResponse(
                      denied.providerCode ?? modelToProviderCode(model),
                      denied.modelId ?? model,
                    ),
                  )
              }
            } catch {
              // 非结构化错误体走既有失败路径
            }
          }
          return reply
            .status(503)
            .send(
              error(503, `Embedding service unavailable (${resp.status}): ${txt.slice(0, 200)}`),
            )
        }
        const data = (await resp.json()) as {
          data?: Array<{ embedding?: number[] }>
          embedding?: number[]
          model?: string
          usage?: { prompt_tokens?: number; total_tokens?: number }
        }
        // 适配 LiteLLM / OpenAI 兼容格式
        const embeds =
          Array.isArray(data.data) && data.data.length > 0
            ? data.data.map((d, i) => ({
                object: 'embedding' as const,
                index: i,
                embedding: d.embedding ?? [],
              }))
            : data.embedding
              ? [{ object: 'embedding' as const, index: 0, embedding: data.embedding }]
              : []
        const result: V1EmbeddingsResponse = {
          object: 'list',
          data: embeds,
          model: data.model ?? model,
          usage: {
            promptTokens: data.usage?.prompt_tokens ?? 0,
            totalTokens: data.usage?.total_tokens ?? 0,
          },
        }
        // F-191:按上游 usage 归账到调用者
        recordAiCoreCall(
          request,
          'embeddings',
          result.model,
          JSON.stringify(input),
          '',
          {
            prompt_tokens: data.usage?.prompt_tokens,
            total_tokens: data.usage?.total_tokens,
          },
          { routedVia: 'legacy' },
        )
        return reply.send(result)
      } catch (e) {
        return reply
          .status(503)
          .send(error(503, (e as Error).message || 'Embedding service unavailable'))
      }
    },
  )

  // ===== 2. POST /chat/vision — 视觉理解 =====
  server.post(
    '/chat/vision',
    {
      schema: {
        description: '视觉理解',
        tags: ['AI Core'],
        body: {
          type: 'object',
          properties: {
            model: { type: 'string' },
            image: { type: 'string' },
            prompt: { type: 'string' },
            maxTokens: { type: 'number' },
          },
          required: ['model', 'image', 'prompt'],
        },
        response: {
          200: {
            type: 'object',
            properties: {
              description: { type: 'string' },
              model: { type: 'string' },
              usage: { type: 'object' },
            },
          },
          400: errorResponseSchema,
          401: errorResponseSchema,
          502: errorResponseSchema,
          503: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('chat:write'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      const parsed = chatVisionSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { model, image, prompt, maxTokens } = parsed.data as V1ChatVisionRequest

      // 转发到 ai-service /api/llm/vision(snake_case)
      const body: Record<string, unknown> = { model, image, prompt }
      if (maxTokens !== undefined) body.max_tokens = maxTokens
      try {
        const consent = paidConsentHeaderOf(request.headers)
        const init = jsonInit(body)
        const resp = await aiServiceSystemFetch('/api/llm/vision', {
          ...init,
          headers: {
            ...(init.headers as Record<string, string> | undefined),
            ...(consent ? { 'x-ihui-paid-consent': consent } : {}),
          },
        })
        if (!resp.ok) {
          const txt = await resp.text().catch(() => '')
          const paidDenied = resp.status === 403 ? paidDeniedFromText(txt) : null
          if (paidDenied) {
            return reply
              .status(403 as 502)
              .send(
                paidChannelDeniedResponse(
                  paidDenied.providerCode ?? modelToProviderCode(model),
                  paidDenied.modelId ?? model,
                  paidDenied.message,
                ),
              )
          }
          return reply
            .status(503)
            .send(error(503, `AI service unavailable (${resp.status}): ${txt.slice(0, 200)}`))
        }
        const data = (await resp.json()) as {
          description?: string
          content?: string
          model?: string
          usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
          error?: boolean
          error_message?: string
        }
        if (data.error) {
          return reply.status(502).send(error(502, data.error_message ?? 'AI service error'))
        }
        const result: V1ChatVisionResponse = {
          description: data.description ?? data.content ?? '',
          model: data.model ?? model,
          usage: {
            promptTokens: data.usage?.prompt_tokens ?? 0,
            completionTokens: data.usage?.completion_tokens ?? 0,
            totalTokens: data.usage?.total_tokens ?? 0,
          },
        }
        // F-191:按上游 usage 归账到调用者
        recordAiCoreCall(
          request,
          'chat/vision',
          result.model,
          prompt,
          result.description,
          data.usage,
        )
        return reply.send(result)
      } catch (e) {
        return reply.status(503).send(error(503, (e as Error).message || 'AI service unavailable'))
      }
    },
  )

  // ===== 3. POST /chat/moa — Mixture of Agents =====
  server.post(
    '/chat/moa',
    {
      schema: {
        description: 'Mixture of Agents 多智能体混合补全',
        tags: ['AI Core'],
        body: {
          type: 'object',
          properties: {
            messages: { type: 'array' },
            presetId: { type: 'string' },
            stream: { type: 'boolean' },
          },
          required: ['messages'],
        },
        response: {
          200: {
            type: 'object',
            properties: {
              output: { type: 'string' },
              presetId: { type: 'string' },
              model: { type: 'string' },
              usage: { type: 'object' },
            },
          },
          400: errorResponseSchema,
          401: errorResponseSchema,
          502: errorResponseSchema,
          503: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('chat:write'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      const parsed = chatMoaSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { messages, presetId, stream } = parsed.data as V1ChatMoaRequest

      if (stream) {
        // ai-service /api/llm/moa-complete 暂不支持 stream(2026-07-22):
        // 显式拒绝并返回 400 + stream_supported=false,避免默默降级为非流式误导客户端。
        // 建议客户端改用 POST /v1/chat/completions(stream=true)获取流式响应。
        return reply
          .status(400)
          .send(
            error(
              400,
              'stream=true is not supported by /v1/chat/moa (stream_supported=false). Use stream=false, or fall back to POST /v1/chat/completions with stream=true.',
            ),
          )
      }

      // 转发到 ai-service /api/llm/moa-complete(snake_case preset_name)
      const body: Record<string, unknown> = { messages }
      if (presetId) body.preset_name = presetId
      try {
        const consent = paidConsentHeaderOf(request.headers)
        const init = jsonInit(body)
        const resp = await aiServiceSystemFetch('/api/llm/moa-complete', {
          ...init,
          headers: {
            ...(init.headers as Record<string, string> | undefined),
            ...(consent ? { 'x-ihui-paid-consent': consent } : {}),
          },
        })
        if (!resp.ok) {
          const txt = await resp.text().catch(() => '')
          const paidDenied = resp.status === 403 ? paidDeniedFromText(txt) : null
          if (paidDenied) {
            return reply
              .status(403 as 502)
              .send(
                paidChannelDeniedResponse(
                  paidDenied.providerCode ?? 'moa',
                  paidDenied.modelId ?? presetId ?? 'moa',
                  paidDenied.message,
                ),
              )
          }
          return reply
            .status(503)
            .send(error(503, `AI service unavailable (${resp.status}): ${txt.slice(0, 200)}`))
        }
        const data = (await resp.json()) as {
          output?: string
          content?: string
          preset_id?: string
          preset_name?: string
          model?: string
          usage?: { total_tokens?: number }
          error?: boolean
          error_message?: string
        }
        if (data.error) {
          return reply.status(502).send(error(502, data.error_message ?? 'AI service error'))
        }
        const result: V1ChatMoaResponse = {
          output: data.output ?? data.content ?? '',
          presetId: data.preset_id ?? data.preset_name ?? presetId ?? '',
          model: data.model ?? '',
          usage: { totalTokens: data.usage?.total_tokens ?? 0 },
        }
        // F-191:按上游 usage 归账到调用者
        recordAiCoreCall(
          request,
          'chat/moa',
          result.model || (presetId ?? 'moa'),
          JSON.stringify(messages),
          result.output,
          data.usage,
        )
        return reply.send(result)
      } catch (e) {
        return reply.status(503).send(error(503, (e as Error).message || 'AI service unavailable'))
      }
    },
  )

  // ===== 4. GET /moa-presets — MoA 预设列表 =====
  server.get(
    '/moa-presets',
    {
      schema: {
        description: 'MoA 预设列表',
        tags: ['AI Core'],
        response: {
          200: {
            type: 'object',
            properties: {
              object: { type: 'string' },
              data: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    name: { type: 'string' },
                    models: { type: 'array', items: { type: 'string' } },
                    strategy: { type: 'string' },
                  },
                },
              },
            },
          },
          401: errorResponseSchema,
          503: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('models:read'), requireApiKeyQuota()],
    },
    async (_request, reply) => {
      try {
        const resp = await aiServiceSystemFetch('/api/llm/moa-presets', { method: 'GET' })
        if (!resp.ok) {
          const txt = await resp.text().catch(() => '')
          return reply
            .status(503)
            .send(error(503, `AI service unavailable (${resp.status}): ${txt.slice(0, 200)}`))
        }
        const data = (await resp.json()) as {
          data?: unknown
          presets?: unknown
        }
        // 适配 { data: [...] } / { presets: [...] } / 裸数组
        let presets: unknown[] = []
        if (Array.isArray(data.data)) presets = data.data
        else if (Array.isArray(data.presets)) presets = data.presets
        else if (Array.isArray(data)) presets = data

        const mapped = presets.map((p) => {
          const po = (p ?? {}) as Record<string, unknown>
          return {
            id:
              (typeof po.id === 'string' && po.id) ||
              (typeof po.name === 'string' && po.name) ||
              '',
            name: (typeof po.name === 'string' && po.name) || '',
            models: Array.isArray(po.models) ? (po.models as string[]) : [],
            strategy: (typeof po.strategy === 'string' && po.strategy) || 'moa',
          }
        })
        const result: V1MoaPresetsResponse = { object: 'list', data: mapped }
        return reply.send(result)
      } catch (e) {
        return reply.status(503).send(error(503, (e as Error).message || 'AI service unavailable'))
      }
    },
  )

  // ===== 5. POST /moa-presets — 创建 MoA 预设 =====
  server.post(
    '/moa-presets',
    {
      schema: {
        description: '创建 MoA 预设',
        tags: ['AI Core'],
        body: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            models: { type: 'array', items: { type: 'string' } },
            strategy: { type: 'string' },
          },
          required: ['name', 'models', 'strategy'],
        },
        response: {
          200: { type: 'object' },
          400: errorResponseSchema,
          401: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('models:write'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      const parsed = createMoaPresetSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { name, models, strategy } = parsed.data as V1CreateMoaPresetRequest
      // 转发到 ai-service /api/llm/moa-presets
      return forwardAiService(reply, '/api/llm/moa-presets', jsonInit({ name, models, strategy }))
    },
  )

  // ===== 6. GET /models/:id 与 /models/* — 模型详情 =====
  // OpenAI 兼容:模型 ID 可能含斜杠(如 doubao/person-qwen4-max)。`:id` 匹配单段(含 URL 编码的 %2F,
  // Fastify 会解码为完整 ID),`*` 通配匹配未编码的多段路径,两者共用同一解析器与同一份公开目录。
  const modelDetailResponseSchema = {
    type: 'object',
    properties: {
      id: { type: 'string' },
      object: { type: 'string' },
      created: { type: 'number' },
      ownedBy: { type: 'string' },
      owned_by: { type: 'string' },
      capabilities: { type: 'array', items: { type: 'string' } },
      contextWindow: { type: 'number' },
      supportsStream: { type: 'boolean' },
    },
  }
  const modelDetailHandler = async (
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const params = request.params as { id?: string; '*': string }
    const id = params.id ?? params['*'] ?? ''
    try {
      const apiKey = (request as FastifyRequest & { apiKey?: ApiKeyContext }).apiKey
      const info = await resolveV1ModelInfo(id, apiKey?.userId)
      if (!info) {
        return reply.status(404).send(error(404, `Model not found: ${id}`))
      }
      return reply.send(info)
    } catch (e) {
      return reply.status(503).send(error(503, (e as Error).message || 'AI service unavailable'))
    }
  }
  server.get(
    '/models/:id',
    {
      schema: {
        description: '模型详情',
        tags: ['AI Core'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        response: {
          200: modelDetailResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
          503: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('models:read'), requireApiKeyQuota()],
    },
    modelDetailHandler,
  )
  server.get(
    '/models/*',
    {
      schema: {
        description: '模型详情(支持带斜杠的网关模型 ID)',
        tags: ['AI Core'],
        params: {
          type: 'object',
          properties: { '*': { type: 'string' } },
          required: ['*'],
        },
        response: {
          200: modelDetailResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
          503: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('models:read'), requireApiKeyQuota()],
    },
    modelDetailHandler,
  )

  // ===== 7. GET /vendors/:vendor/models — 厂商模型列表 =====
  server.get(
    '/vendors/:vendor/models',
    {
      schema: {
        description: '厂商模型列表',
        tags: ['AI Core'],
        params: {
          type: 'object',
          properties: { vendor: { type: 'string' } },
          required: ['vendor'],
        },
        response: {
          200: {
            type: 'object',
            properties: {
              vendor: { type: 'string' },
              object: { type: 'string' },
              data: { type: 'array' },
            },
          },
          401: errorResponseSchema,
          503: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('models:read'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      const { vendor } = request.params as { vendor: string }
      try {
        const models = await fetchAiServiceModels()
        // 按 ownedBy / id 前缀过滤
        const filtered = models.filter(
          (m) =>
            (m.ownedBy && m.ownedBy.toLowerCase() === vendor.toLowerCase()) ||
            m.id.toLowerCase().startsWith(vendor.toLowerCase() + '/') ||
            m.id.toLowerCase().startsWith(vendor.toLowerCase() + '-'),
        )
        const result: V1VendorModelsResponse = {
          vendor,
          object: 'list',
          data: filtered.map((m) => ({ id: m.id, object: 'model' })),
        }
        return reply.send(result)
      } catch (e) {
        return reply.status(503).send(error(503, (e as Error).message || 'AI service unavailable'))
      }
    },
  )

  // ===== 8. GET /user/models — 用户自定义模型列表 =====
  server.get(
    '/user/models',
    {
      schema: {
        description: '用户自定义模型列表',
        tags: ['AI Core'],
        response: {
          200: {
            type: 'object',
            properties: {
              object: { type: 'string' },
              data: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    name: { type: 'string' },
                    provider: { type: 'string' },
                    model: { type: 'string' },
                    apiKey: { type: 'string' },
                    baseUrl: { type: 'string' },
                    createdAt: { type: 'string' },
                    updatedAt: { type: 'string' },
                  },
                },
              },
            },
          },
          401: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('models:read'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      const userId = getUserId(request, reply)
      if (!userId) return

      const rows = await dbRead
        .select()
        .from(zhsAiUserModelChatConfig)
        .where(eq(zhsAiUserModelChatConfig.userId, userId))

      const data: V1UserModelConfig[] = rows.map((r) => ({
        id: r.id,
        name: r.name,
        provider: r.vendor,
        model: r.modelId,
        // DB-35:落库是 enc:v1: 密文,先解密再 mask
        apiKey: maskKey(decryptCredential(r.apiKey)),
        baseUrl: r.baseUrl ?? undefined,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.createdAt.toISOString(),
      }))
      const result: V1UserModelsResponse = { object: 'list', data }
      return reply.send(result)
    },
  )

  // ===== 9. POST /user/models — 创建用户模型 =====
  server.post(
    '/user/models',
    {
      schema: {
        description: '创建用户模型',
        tags: ['AI Core'],
        body: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            provider: { type: 'string' },
            model: { type: 'string' },
            apiKey: { type: 'string' },
            baseUrl: { type: 'string' },
          },
          required: ['name', 'provider', 'model', 'apiKey'],
        },
        response: {
          201: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              provider: { type: 'string' },
              model: { type: 'string' },
              apiKey: { type: 'string' },
              baseUrl: { type: 'string' },
              createdAt: { type: 'string' },
              updatedAt: { type: 'string' },
            },
          },
          400: errorResponseSchema,
          401: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('models:write'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      const userId = getUserId(request, reply)
      if (!userId) return

      const parsed = createUserModelSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { name, provider, model, apiKey, baseUrl } = parsed.data as V1CreateUserModelRequest

      const [row] = await dbScoped
        .insert(zhsAiUserModelChatConfig)
        .values({
          userId,
          name,
          vendor: provider,
          modelId: model,
          // DB-35:上游计费密钥写库前加密(varchar(256) 上限)
          apiKey: encryptCredential(apiKey, 256),
          baseUrl: baseUrl ?? null,
        })
        .returning()

      const result: V1UserModelConfig = {
        id: row!.id,
        name: row!.name,
        provider: row!.vendor,
        model: row!.modelId,
        apiKey: maskKey(decryptCredential(row!.apiKey)),
        baseUrl: row!.baseUrl ?? undefined,
        createdAt: row!.createdAt.toISOString(),
        updatedAt: row!.createdAt.toISOString(),
      }
      return reply.status(201).send(result)
    },
  )

  // ===== 10. PUT /user/models/:id — 更新用户模型 =====
  server.put(
    '/user/models/:id',
    {
      schema: {
        description: '更新用户模型',
        tags: ['AI Core'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        body: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            provider: { type: 'string' },
            model: { type: 'string' },
            apiKey: { type: 'string' },
            baseUrl: { type: 'string' },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              provider: { type: 'string' },
              model: { type: 'string' },
              apiKey: { type: 'string' },
              baseUrl: { type: 'string' },
              createdAt: { type: 'string' },
              updatedAt: { type: 'string' },
            },
          },
          400: errorResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
          404: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('models:write'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      const userId = getUserId(request, reply)
      if (!userId) return

      const { id } = request.params as { id: string }
      if (!isUuidString(id)) return reply.status(400).send(error(400, 'id 格式不正确'))
      const parsed = updateUserModelSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      // O4b:owner 谓词进 WHERE —— 他人行在 SQL 层就取不到(不再"先读后比"),
      // 且这条读语句在受控出口上自带归属证据(models:write = scoped-write)。
      const [existing] = await dbReadScoped
        .select()
        .from(zhsAiUserModelChatConfig)
        .where(
          and(eq(zhsAiUserModelChatConfig.id, id), eq(zhsAiUserModelChatConfig.userId, userId)),
        )
        .limit(1)
      if (!existing) return reply.status(404).send(error(404, 'Model config not found'))

      const updates: Record<string, unknown> = {}
      if (parsed.data.name !== undefined) updates.name = parsed.data.name
      if (parsed.data.provider !== undefined) updates.vendor = parsed.data.provider
      if (parsed.data.model !== undefined) updates.modelId = parsed.data.model
      if (parsed.data.apiKey !== undefined)
        updates.apiKey = encryptCredential(parsed.data.apiKey, 256)
      if (parsed.data.baseUrl !== undefined) updates.baseUrl = parsed.data.baseUrl

      let row = existing
      if (Object.keys(updates).length > 0) {
        const [updated] = await dbScoped
          .update(zhsAiUserModelChatConfig)
          .set(updates)
          .where(
            and(eq(zhsAiUserModelChatConfig.id, id), eq(zhsAiUserModelChatConfig.userId, userId)),
          )
          .returning()
        row = updated ?? existing
      }

      const result: V1UserModelConfig = {
        id: row.id,
        name: row.name,
        provider: row.vendor,
        model: row.modelId,
        apiKey: maskKey(decryptCredential(row.apiKey)),
        baseUrl: row.baseUrl ?? undefined,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.createdAt.toISOString(),
      }
      return reply.send(result)
    },
  )

  // ===== 11. DELETE /user/models/:id — 删除用户模型 =====
  server.delete(
    '/user/models/:id',
    {
      schema: {
        description: '删除用户模型',
        tags: ['AI Core'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        response: {
          204: { type: 'null' },
          401: errorResponseSchema,
          403: errorResponseSchema,
          404: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('models:write'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      const userId = getUserId(request, reply)
      if (!userId) return

      const { id } = request.params as { id: string }
      // 形状闸(2026-09-28 普查收口):下面这些 :id 最终会被喂进 uuid 列,非 uuid 字面量让 Postgres
      // 抛 22P02 invalid input syntax for type uuid,而未被兜住就是 500 —— 于是"这条不存在"与
      // "服务坏了"在响应上完全同形。判据只有一份(utils/uuid.ts 的 isUuidString),闸必须在进 SQL 之前。
      // 这里回 404 而不是 400:本路由的 ResponseSchema 只声明了 204/401/403/404,加 400 等于改动
      // 已发布的 v1 对外契约(那属该路由持有者的决定),而 404 与读侧同形且不泄露存在性。
      if (!isUuidString(id)) return reply.status(404).send(error(404, 'id 格式不正确'))
      // O4b:归属由 SQL 谓词证明,不再依赖"先读后比"的应用层判断(读他人行本身即被出口拒绝)。
      const [existing] = await dbReadScoped
        .select({ id: zhsAiUserModelChatConfig.id })
        .from(zhsAiUserModelChatConfig)
        .where(
          and(eq(zhsAiUserModelChatConfig.id, id), eq(zhsAiUserModelChatConfig.userId, userId)),
        )
        .limit(1)
      if (!existing) return reply.status(404).send(error(404, 'Model config not found'))

      await dbScoped
        .delete(zhsAiUserModelChatConfig)
        .where(
          and(eq(zhsAiUserModelChatConfig.id, id), eq(zhsAiUserModelChatConfig.userId, userId)),
        )
      return reply.status(204).send()
    },
  )

  // ===== 12. POST /agents/execute — Agent 高级执行 =====
  server.post(
    '/agents/execute',
    {
      schema: {
        description: 'Agent 高级执行',
        tags: ['AI Core'],
        body: {
          type: 'object',
          properties: {
            agentId: { type: 'string' },
            input: { type: 'string' },
            sessionId: { type: 'string' },
            permissionMode: {
              type: 'string',
              description:
                '权限模式:default / acceptEdits / bypassPermissions / plan / manual(别名 auto、accept-edits、accept-all、read-only、plan-only 由网关归一)',
            },
            permissionPreset: {
              type: 'string',
              description:
                '命名权限预设(两轴捆绑):readOnly / auto / fullAccess;与显式沙箱/审批轴互斥',
            },
            agentPreset: {
              type: 'string',
              description:
                'Agent 组合预设:general / researcher / coder / reviewer / architect / debugger;与 permissionMode/permissionPreset/maxIterations 互斥',
            },
            maxIterations: { type: 'number' },
          },
          required: ['agentId', 'input'],
        },
        response: {
          200: {
            type: 'object',
            properties: {
              taskId: { type: 'string' },
              sessionId: { type: 'string' },
              status: { type: 'string' },
              output: { type: 'string' },
              iterations: { type: 'number' },
              usage: { type: 'object' },
            },
          },
          400: errorResponseSchema,
          401: errorResponseSchema,
          502: errorResponseSchema,
          503: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('agents:call'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      const parsed = agentExecuteSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { sessionId } = parsed.data as V1AgentExecuteRequest

      // 转发到 ai-service /api/agents/execute(snake_case + 权限模式归一)
      const built = buildAgentExecuteBody(parsed.data as V1AgentExecuteRequest)
      if (!built.ok) {
        return reply.status(400).send(error(400, built.message))
      }
      const body = built.body

      try {
        const resp = await aiServiceSystemFetch('/api/agents/execute', jsonInit(body))
        if (!resp.ok) {
          const txt = await resp.text().catch(() => '')
          return reply
            .status(503)
            .send(error(503, `AI service unavailable (${resp.status}): ${txt.slice(0, 200)}`))
        }
        const data = (await resp.json()) as {
          task_id?: string
          sessionId?: string
          session_id?: string
          status?: string
          output?: string
          iterations?: number
          usage?: { total_tokens?: number }
          error?: boolean
          error_message?: string
        }
        if (data.error) {
          return reply.status(502).send(error(502, data.error_message ?? 'AI service error'))
        }
        // 上游未返回 status(缺失或空串)时不得默认 completed:缺失即按 failed 记,并在 output 留痕。
        // V1AgentExecuteResponse 无 error 字段,故只写 output,不硬造字段。
        const upstreamStatus =
          typeof data.status === 'string' && data.status.trim()
            ? (data.status.trim() as V1AgentExecuteResponse['status'])
            : undefined
        const statusMissing = upstreamStatus === undefined
        const rawOutput = data.output ?? ''
        const result: V1AgentExecuteResponse = {
          taskId: data.task_id ?? '',
          sessionId: data.sessionId ?? data.session_id ?? sessionId ?? '',
          status: upstreamStatus ?? 'failed',
          output: statusMissing
            ? `${rawOutput}${rawOutput ? '\n' : ''}upstream-status-missing: 上游未返回 status，不按完成计`
            : rawOutput,
          iterations: data.iterations ?? 0,
          usage: { totalTokens: data.usage?.total_tokens ?? 0 },
        }
        // F-191:按上游 usage 归账到调用者
        const agentReq = parsed.data as V1AgentExecuteRequest
        recordAiCoreCall(
          request,
          'agents/execute',
          String(agentReq.agentId ?? 'agent'),
          String(agentReq.input ?? ''),
          result.output,
          { total_tokens: data.usage?.total_tokens },
        )
        return reply.send(result)
      } catch (e) {
        return reply.status(503).send(error(503, (e as Error).message || 'AI service unavailable'))
      }
    },
  )

  // ===== 13. POST /agents/execute/stream — Agent 流式执行(SSE) =====
  server.post(
    '/agents/execute/stream',
    {
      schema: {
        description: 'Agent 流式执行(SSE)',
        tags: ['AI Core'],
        body: {
          type: 'object',
          properties: {
            agentId: { type: 'string' },
            input: { type: 'string' },
            sessionId: { type: 'string' },
            permissionMode: {
              type: 'string',
              description:
                '权限模式:default / acceptEdits / bypassPermissions / plan / manual(别名 auto、accept-edits、accept-all、read-only、plan-only 由网关归一)',
            },
            permissionPreset: {
              type: 'string',
              description:
                '命名权限预设(两轴捆绑):readOnly / auto / fullAccess;与显式沙箱/审批轴互斥',
            },
            agentPreset: {
              type: 'string',
              description:
                'Agent 组合预设:general / researcher / coder / reviewer / architect / debugger;与 permissionMode/permissionPreset/maxIterations 互斥',
            },
            maxIterations: { type: 'number' },
          },
          required: ['agentId', 'input'],
        },
        response: {
          200: { type: 'string' },
          400: errorResponseSchema,
          401: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('agents:call'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      const parsed = agentExecuteSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const built = buildAgentExecuteBody(parsed.data as V1AgentExecuteRequest)
      if (!built.ok) {
        return reply.status(400).send(error(400, built.message))
      }
      const body = built.body

      reply.hijack()
      const raw = reply.raw
      raw.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      })

      const controller = new AbortController()
      const onClose = () => controller.abort()
      request.raw.on('close', onClose)

      // P3 修复:5 分钟超时兜底,防止上游 ai-service 卡死导致连接无限挂起
      const serverTimeout = setTimeout(() => controller.abort(), 5 * 60_000)

      try {
        const resp = await aiServiceSystemFetch('/api/agents/execute/stream', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'text/event-stream',
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        })

        if (!resp.ok || !resp.body) {
          const errText = await resp.text().catch(() => '')
          raw.write(
            `data: ${JSON.stringify({
              error: true,
              message: `upstream ${resp.status}: ${errText.slice(0, 200)}`,
            })}\n\n`,
          )
          raw.write('data: [DONE]\n\n')
          return
        }

        const reader = resp.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          let nl: number
          while ((nl = buffer.indexOf('\n')) !== -1) {
            const line = buffer.slice(0, nl).replace(/\r$/, '')
            buffer = buffer.slice(nl + 1)
            // 终止帧不透传:结束标记由下方收尾统一发一次(否则客户端收双 [DONE])
            if (isSseDonePayload(line)) continue
            // 透传 SSE 行(空行也保留以维持 SSE 帧结构)
            raw.write(`${line}\n`)
          }
        }
        if (buffer.trim() && !isSseDonePayload(buffer.trim())) raw.write(`${buffer}\n`)
        raw.write('data: [DONE]\n\n')
      } catch (e) {
        const msg =
          (e as Error).name === 'AbortError' ? 'client disconnected' : (e as Error).message
        raw.write(`data: ${JSON.stringify({ error: true, message: msg })}\n\n`)
        raw.write('data: [DONE]\n\n')
      } finally {
        clearTimeout(serverTimeout)
        request.raw.off('close', onClose)
        raw.end()
      }
    },
  )

  // ===== 14. GET /agents/tasks/:id/status — 任务状态 =====
  server.get(
    '/agents/tasks/:id/status',
    {
      schema: {
        description: '任务状态',
        tags: ['AI Core'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        response: {
          200: {
            type: 'object',
            properties: {
              taskId: { type: 'string' },
              status: { type: 'string' },
              progress: { type: 'number' },
              result: { type: 'string' },
              error: { type: 'string' },
              createdAt: { type: 'string' },
              updatedAt: { type: 'string' },
            },
          },
          401: errorResponseSchema,
          503: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('agents:read'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      try {
        const resp = await aiServiceSystemFetch(`/api/agents/${encodeURIComponent(id)}/status`, {
          method: 'GET',
        })
        if (!resp.ok) {
          const txt = await resp.text().catch(() => '')
          return reply
            .status(503)
            .send(error(503, `AI service unavailable (${resp.status}): ${txt.slice(0, 200)}`))
        }
        const data = (await resp.json()) as {
          task_id?: string
          status?: string
          progress?: number
          result?: string
          error?: string
          created_at?: string
          updated_at?: string
        }
        // 透传 + camelCase 映射
        return reply.send({
          taskId: data.task_id ?? id,
          status: data.status ?? 'unknown',
          ...(data.progress !== undefined ? { progress: data.progress } : {}),
          ...(data.result !== undefined ? { result: data.result } : {}),
          ...(data.error !== undefined ? { error: data.error } : {}),
          createdAt: data.created_at ?? new Date().toISOString(),
          updatedAt: data.updated_at ?? new Date().toISOString(),
        })
      } catch (e) {
        return reply.status(503).send(error(503, (e as Error).message || 'AI service unavailable'))
      }
    },
  )

  // ===== 15. POST /agents/tasks/:id/cancel — 取消任务 =====
  server.post(
    '/agents/tasks/:id/cancel',
    {
      schema: {
        description: '取消任务',
        tags: ['AI Core'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        response: {
          200: { type: 'object' },
          401: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('agents:call'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      return forwardAiService(reply, `/api/agents/${encodeURIComponent(id)}/cancel`, jsonInit({}))
    },
  )

  // ===== 16. GET /agents/sessions — 会话列表 =====
  server.get(
    '/agents/sessions',
    {
      schema: {
        description: '会话列表',
        tags: ['AI Core'],
        response: {
          200: {
            type: 'object',
            properties: {
              object: { type: 'string' },
              data: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    agentId: { type: 'string' },
                    title: { type: 'string' },
                    messageCount: { type: 'number' },
                    lastMessageAt: { type: 'string' },
                    createdAt: { type: 'string' },
                  },
                },
              },
            },
          },
          401: errorResponseSchema,
          503: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('agents:read'), requireApiKeyQuota()],
    },
    async (_request, reply) => {
      try {
        const resp = await aiServiceSystemFetch('/api/agents/sessions', { method: 'GET' })
        if (!resp.ok) {
          const txt = await resp.text().catch(() => '')
          return reply
            .status(503)
            .send(error(503, `AI service unavailable (${resp.status}): ${txt.slice(0, 200)}`))
        }
        const data = (await resp.json()) as {
          data?: unknown
          sessions?: unknown
        }
        let sessions: unknown[] = []
        if (Array.isArray(data.data)) sessions = data.data
        else if (Array.isArray(data.sessions)) sessions = data.sessions
        else if (Array.isArray(data)) sessions = data

        const mapped = sessions.map((s) => {
          const so = (s ?? {}) as Record<string, unknown>
          return {
            id:
              (typeof so.id === 'string' && so.id) ||
              (typeof so.session_id === 'string' && so.session_id) ||
              '',
            agentId:
              (typeof so.agent_id === 'string' && so.agent_id) ||
              (typeof so.agentId === 'string' && so.agentId) ||
              '',
            title: (typeof so.title === 'string' && so.title) || '',
            messageCount:
              (typeof so.message_count === 'number' && so.message_count) ||
              (typeof so.messageCount === 'number' && so.messageCount) ||
              0,
            lastMessageAt:
              (typeof so.last_message_at === 'string' && so.last_message_at) ||
              (typeof so.lastMessageAt === 'string' && so.lastMessageAt) ||
              new Date().toISOString(),
            createdAt:
              (typeof so.created_at === 'string' && so.created_at) ||
              (typeof so.createdAt === 'string' && so.createdAt) ||
              new Date().toISOString(),
          }
        })
        const result: V1AgentSessionsResponse = { object: 'list', data: mapped }
        return reply.send(result)
      } catch (e) {
        return reply.status(503).send(error(503, (e as Error).message || 'AI service unavailable'))
      }
    },
  )

  // ===== 17. DELETE /agents/sessions/:id — 删除会话 =====
  server.delete(
    '/agents/sessions/:id',
    {
      schema: {
        description: '删除会话',
        tags: ['AI Core'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        response: {
          200: { type: 'object' },
          204: { type: 'null' },
          401: errorResponseSchema,
          503: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('agents:read'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      try {
        const resp = await aiServiceSystemFetch(`/api/agents/sessions/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        })
        if (!resp.ok) {
          const txt = await resp.text().catch(() => '')
          return reply
            .status(503)
            .send(error(503, `AI service unavailable (${resp.status}): ${txt.slice(0, 200)}`))
        }
        // 204 No Content 或 200 + body
        if (resp.status === 204) return reply.status(204).send()
        const data = await resp.json().catch(() => ({}))
        return reply.send(data)
      } catch (e) {
        return reply.status(503).send(error(503, (e as Error).message || 'AI service unavailable'))
      }
    },
  )

  // ===== 18. POST /agents/pipeline — Pipeline 编排 =====
  server.post(
    '/agents/pipeline',
    {
      schema: {
        description: 'Pipeline 编排',
        tags: ['AI Core'],
        body: {
          type: 'object',
          properties: {
            steps: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  agentId: { type: 'string' },
                  input: { type: 'string' },
                  dependsOn: { type: 'array', items: { type: 'number' } },
                },
                required: ['agentId', 'input'],
              },
            },
          },
          required: ['steps'],
        },
        response: {
          200: {
            type: 'object',
            properties: {
              pipelineId: { type: 'string' },
              results: { type: 'array' },
            },
          },
          400: errorResponseSchema,
          401: errorResponseSchema,
          502: errorResponseSchema,
          503: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('agents:call'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      const parsed = agentPipelineSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { steps } = parsed.data as V1AgentPipelineRequest

      // 转发到 ai-service /api/v1/ai/agent/pipeline
      const body = {
        steps: steps.map((s) => ({
          agent_id: s.agentId,
          input: s.input,
          ...(s.dependsOn ? { depends_on: s.dependsOn } : {}),
        })),
      }
      try {
        const resp = await aiServiceSystemFetch('/api/v1/ai/agent/pipeline', jsonInit(body))
        if (!resp.ok) {
          const txt = await resp.text().catch(() => '')
          return reply
            .status(503)
            .send(error(503, `AI service unavailable (${resp.status}): ${txt.slice(0, 200)}`))
        }
        const data = (await resp.json()) as {
          pipeline_id?: string
          results?: Array<{
            step_index?: number
            stepIndex?: number
            status?: string
            output?: string
          }>
          error?: boolean
          error_message?: string
        }
        if (data.error) {
          return reply.status(502).send(error(502, data.error_message ?? 'AI service error'))
        }
        const result: V1AgentPipelineResponse = {
          pipelineId: data.pipeline_id ?? '',
          results: (data.results ?? []).map((r) => {
            // 上游未返回 status 时不得默认 completed:缺失即 failed,并在 output 留痕(该类型无 error 字段)。
            const upstreamStatus =
              typeof r.status === 'string' && r.status.trim() ? r.status.trim() : undefined
            const rawOutput = r.output ?? ''
            return {
              stepIndex: r.step_index ?? r.stepIndex ?? 0,
              status: (upstreamStatus as 'completed' | 'failed' | undefined) ?? 'failed',
              output:
                upstreamStatus === undefined
                  ? `${rawOutput}${rawOutput ? '\n' : ''}upstream-status-missing: 上游未返回 status，不按完成计`
                  : rawOutput,
            }
          }),
        }
        return reply.send(result)
      } catch (e) {
        return reply.status(503).send(error(503, (e as Error).message || 'AI service unavailable'))
      }
    },
  )

  // ===== 19. POST /agents/parallel — 并行执行 =====
  server.post(
    '/agents/parallel',
    {
      schema: {
        description: '并行执行',
        tags: ['AI Core'],
        body: {
          type: 'object',
          properties: {
            tasks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  agentId: { type: 'string' },
                  input: { type: 'string' },
                },
                required: ['agentId', 'input'],
              },
            },
          },
          required: ['tasks'],
        },
        response: {
          200: {
            type: 'object',
            properties: {
              batchId: { type: 'string' },
              results: { type: 'array' },
            },
          },
          400: errorResponseSchema,
          401: errorResponseSchema,
          502: errorResponseSchema,
          503: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('agents:call'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      const parsed = agentParallelSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { tasks } = parsed.data as V1AgentParallelRequest

      // 转发到 ai-service /api/v1/ai/agent/parallel
      const body = {
        tasks: tasks.map((t) => ({ agent_id: t.agentId, input: t.input })),
      }
      try {
        const resp = await aiServiceSystemFetch('/api/v1/ai/agent/parallel', jsonInit(body))
        if (!resp.ok) {
          const txt = await resp.text().catch(() => '')
          return reply
            .status(503)
            .send(error(503, `AI service unavailable (${resp.status}): ${txt.slice(0, 200)}`))
        }
        const data = (await resp.json()) as {
          batch_id?: string
          results?: Array<{ index?: number; status?: string; output?: string }>
          error?: boolean
          error_message?: string
        }
        if (data.error) {
          return reply.status(502).send(error(502, data.error_message ?? 'AI service error'))
        }
        const result: V1AgentParallelResponse = {
          batchId: data.batch_id ?? '',
          results: (data.results ?? []).map((r) => {
            // 上游未返回 status 时不得默认 completed:缺失即 failed,并在 output 留痕(该类型无 error 字段)。
            const upstreamStatus =
              typeof r.status === 'string' && r.status.trim() ? r.status.trim() : undefined
            const rawOutput = r.output ?? ''
            return {
              index: r.index ?? 0,
              status: (upstreamStatus as 'completed' | 'failed' | undefined) ?? 'failed',
              output:
                upstreamStatus === undefined
                  ? `${rawOutput}${rawOutput ? '\n' : ''}upstream-status-missing: 上游未返回 status，不按完成计`
                  : rawOutput,
            }
          }),
        }
        return reply.send(result)
      } catch (e) {
        return reply.status(503).send(error(503, (e as Error).message || 'AI service unavailable'))
      }
    },
  )

  // ===== 20. POST /agents/decompose — 任务分解 =====
  server.post(
    '/agents/decompose',
    {
      schema: {
        description: '任务分解',
        tags: ['AI Core'],
        body: { type: 'object' },
        response: {
          200: { type: 'object' },
          401: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('agents:call'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      // 转发到 ai-service /api/v1/ai/agent/decompose(透传 body)
      return forwardAiService(reply, '/api/v1/ai/agent/decompose', jsonInit(request.body ?? {}))
    },
  )
}

export default v1AiCoreRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

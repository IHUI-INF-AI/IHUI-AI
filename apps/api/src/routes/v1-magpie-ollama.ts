// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * Ollama 端点发现（2026-12-23 第 292 批）
 * 对齐上游 Magpie `internal/gateway/ollama.go`：给只接受「Ollama 服务器地址」的客户端
 * （VS Code Copilot 自定义模型、Visual Studio BYOK）提供 `/api/version`、`/api/tags`、`/api/show`，
 * 对话仍走共享的 OpenAI `/v1/chat/completions` 核。
 *
 * 本仓 `/api/tags` 已被社区标签路由占用，绝不能覆盖；因此整套端点挂在独立前缀 `/ollama` 下，
 * 同时提供 `/ollama/v1/chat/completions` 别名，客户端把地址填成 `http://宿主:端口/ollama` 即可。
 */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { createHash } from 'node:crypto'
import {
  requireApiKeyAuth,
  requireApiKeyQuota,
  checkAllowedModels,
} from '../plugins/api-key-auth.js'
import { acceptAccountPoolServiceTicket } from '../services/account-pool-gateway.js'
import { requireCapability } from '../utils/capability-guard.js'
import { chatCompletionSchema, fetchV1GatewayModelCatalog, getV1ChatCore } from './v1-public.js'

export const OLLAMA_VERSION = '0.12.6'
const OLLAMA_ARCH = 'magpie'
const OLLAMA_MODIFIED = '2025-01-01T00:00:00Z'

interface CatalogModel {
  id: string
  capabilities?: unknown
  context_window?: unknown
  context_windows?: unknown
  thinking?: { supported?: unknown } | null
  kind?: string
}

interface ApiKeyLike {
  id?: string
  userId?: string
  allowedModels?: string[] | null
}

function apiKeyOf(request: FastifyRequest): ApiKeyLike | undefined {
  return (request as FastifyRequest & { apiKey?: ApiKeyLike }).apiKey
}

function capabilitySet(entry: CatalogModel): Set<string> {
  const set = new Set<string>()
  if (Array.isArray(entry.capabilities)) {
    for (const cap of entry.capabilities) {
      if (typeof cap === 'string') set.add(cap.trim().toLowerCase())
    }
  }
  return set
}

/** 模型能力按 Ollama 词汇输出：对话与工具必选，视觉看 images，思考看 reasoning。 */
export function ollamaCapabilities(entry: CatalogModel): string[] {
  const caps = capabilitySet(entry)
  const out = ['completion', 'tools']
  if (caps.has('vision') || caps.has('image') || caps.has('images')) out.push('vision')
  if (caps.has('reasoning') || caps.has('thinking') || entry.thinking?.supported === true) {
    out.push('thinking')
  }
  return out
}

/** 上下文窗口：优先 context_window；多档时取最大已知值；未知则不编数字。 */
export function ollamaContextWindow(entry: CatalogModel): number | null {
  if (typeof entry.context_window === 'number' && entry.context_window > 0) {
    return entry.context_window
  }
  if (Array.isArray(entry.context_windows)) {
    let max = 0
    for (const value of entry.context_windows) {
      if (typeof value === 'number' && value > max) max = value
    }
    if (max > 0) return max
  }
  return null
}

export function ollamaDigest(id: string): string {
  return createHash('sha256').update(id).digest('hex')
}

export function ollamaDetails(entry: CatalogModel): Record<string, unknown> {
  const context = ollamaContextWindow(entry)
  return {
    parent_model: '',
    format: '',
    family: OLLAMA_ARCH,
    families: [OLLAMA_ARCH],
    parameter_size: '',
    quantization_level: '',
    ...(context !== null ? { context_length: context } : {}),
  }
}

export function toOllamaModel(entry: CatalogModel): Record<string, unknown> {
  return {
    name: entry.id,
    model: entry.id,
    modified_at: OLLAMA_MODIFIED,
    size: 0,
    digest: ollamaDigest(entry.id),
    details: ollamaDetails(entry),
    capabilities: ollamaCapabilities(entry),
  }
}

function bareModelId(id: string): string {
  const cut = id.indexOf('/')
  return cut === -1 ? id : id.slice(cut + 1)
}

/** 把模型名匹配到目录条目：先精确，再处理客户端自带 `:latest`，最后按裸名匹配。 */
export function resolveOllamaEntry(
  models: CatalogModel[],
  rawId: string,
): CatalogModel | undefined {
  const id = rawId.trim()
  const exact = models.find((entry) => entry.id === id)
  if (exact) return exact
  const candidates = id.endsWith(':latest') ? [id.slice(0, -7), id] : [id]
  for (const candidate of candidates) {
    const byExact = models.find((entry) => entry.id === candidate)
    if (byExact) return byExact
  }
  for (const candidate of candidates) {
    const byBare = models.find(
      (entry) => bareModelId(entry.id) === candidate || entry.id.split('/').pop() === candidate,
    )
    if (byBare) return byBare
  }
  return undefined
}

function visibleModels(request: FastifyRequest, models: CatalogModel[]): CatalogModel[] {
  const apiKey = apiKeyOf(request)
  const allowed = apiKey?.allowedModels ?? null
  return models.filter((entry) => checkAllowedModels(allowed, entry.id).ok)
}

export async function v1MagpieOllamaRoutes(server: FastifyInstance): Promise<void> {
  server.addHook('onRequest', async (_request, reply) => {
    reply.header('Cache-Control', 'no-store')
  })
  // 让格式错误 JSON 也按 Ollama 的 {error: "..."} 形状回，而不是 Fastify 默认信封。
  server.setErrorHandler((err, _request, reply) => {
    const error = err as { code?: string; message?: string }
    if (error.code === 'FST_ERR_CTP_INVALID_JSON_BODY') {
      return reply.status(400).send({ error: `invalid request: ${error.message}` })
    }
    return reply.send(err)
  })
  await server.register(async (scope) => {
    const discoveryOpts = {
      preHandler: [requireApiKeyAuth, requireCapability('models:read'), requireApiKeyQuota()],
    }

    scope.get('/api/version', discoveryOpts, async (_request, reply) => {
      return reply.send({ version: OLLAMA_VERSION })
    })

    scope.get('/api/tags', discoveryOpts, async (request, reply) => {
      const { body } = await fetchV1GatewayModelCatalog(apiKeyOf(request)?.userId)
      const models = visibleModels(request, (body.data ?? []) as CatalogModel[])
      return reply.send({ models: models.map((entry) => toOllamaModel(entry)) })
    })

    scope.post('/api/show', discoveryOpts, async (request, reply) => {
      const payload = request.body
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return reply.status(400).send({ error: 'invalid request: JSON object body required' })
      }
      const body = payload as Record<string, unknown>
      const rawModel =
        typeof body['model'] === 'string'
          ? body['model'].trim()
          : typeof body['name'] === 'string'
            ? body['name'].trim()
            : ''
      if (!rawModel) {
        return reply.status(400).send({ error: 'model is required' })
      }
      const { body: catalog } = await fetchV1GatewayModelCatalog(apiKeyOf(request)?.userId)
      const models = visibleModels(request, (catalog.data ?? []) as CatalogModel[])
      const entry = resolveOllamaEntry(models, rawModel)
      if (!entry) {
        return reply.status(404).send({ error: `model '${rawModel}' not found` })
      }
      const context = ollamaContextWindow(entry)
      const info: Record<string, unknown> = {
        'general.architecture': OLLAMA_ARCH,
        'general.basename': entry.id.split('/').pop() ?? entry.id,
        'general.parameter_count': 0,
        [`${OLLAMA_ARCH}.embedding_length`]: 0,
      }
      if (context !== null) info[`${OLLAMA_ARCH}.context_length`] = context
      return reply.send({
        modelfile: '',
        parameters: '',
        template: '',
        details: ollamaDetails(entry),
        model_info: info,
        capabilities: ollamaCapabilities(entry),
        modified_at: OLLAMA_MODIFIED,
      })
    })

    // 客户端若把前缀算进 OpenAI 接口地址，会请求 /ollama/v1/chat/completions；复用同一 chat 核。
    scope.post(
      '/v1/chat/completions',
      {
        preHandler: [
          acceptAccountPoolServiceTicket,
          requireApiKeyAuth,
          requireCapability('chat:write'),
          requireApiKeyQuota(),
        ],
      },
      async (request, reply) => {
        const parsed = chatCompletionSchema.safeParse(request.body)
        if (!parsed.success) {
          return reply.status(400).send({
            error: {
              message: parsed.error.issues[0]?.message ?? '参数错误',
              type: 'invalid_request_error',
            },
          })
        }
        return getV1ChatCore()(request, reply, parsed.data, 'chat')
      },
    )
  })
}

export default v1MagpieOllamaRoutes

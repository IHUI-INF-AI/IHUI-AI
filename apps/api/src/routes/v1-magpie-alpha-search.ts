// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * `POST /v1/alpha/search`（2026-12-23 第 296 批，对标 Magpie `codex_search.go`）。
 * 供应商 `search=yes` 时原样转发其 `/alpha/search`；失败或未启用时由本仓已有
 * `web_search`（插件搜索优先，ai-service 兜底）接管，始终用 200 工具输出把原因告诉模型。
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { requireApiKeyAuth } from '../plugins/api-key-auth.js'
import {
  MagpieGatewayApiError,
  assertMagpieFullAccess,
  type MagpieGatewayCaller,
} from '../services/relay-magpie-remote-serving.js'
import { getMagpieAlphaSearchTargets } from '../services/relay-magpie-admin-providers.js'
import { executeAlphaSearch } from '../services/relay-magpie-alpha-search.js'
import { searchWithEnabledPluginApis } from '../services/relay-plugin-search-service.js'
import { forwardToAiService } from './v1-mcp-gateway.js'
import { toMagpieMcpToolResult } from '../utils/magpie-tools-mcp.js'

const BODY_LIMIT = 1024 * 1024

function callerOf(request: FastifyRequest, reply: FastifyReply): MagpieGatewayCaller | null {
  const apiKey = (
    request as FastifyRequest & {
      apiKey?: {
        id: string
        userId: string
        key: string
        permissions: string[]
        allowedModels?: string[] | null
      }
    }
  ).apiKey
  if (!apiKey?.id) {
    reply.status(401).send({ code: 401, error: 'gateway_key_required', message: '需要网关 Key' })
    return null
  }
  return {
    id: apiKey.id,
    userId: apiKey.userId,
    key: apiKey.key,
    permissions: Array.isArray(apiKey.permissions) ? apiKey.permissions : [],
    allowedModels: apiKey.allowedModels ?? null,
  }
}

function errorOf(err: unknown): { status: number; code: string; message: string } {
  if (err instanceof MagpieGatewayApiError) {
    return { status: err.statusCode, code: err.code, message: err.message }
  }
  if (err && typeof err === 'object') {
    const e = err as { statusCode?: unknown; code?: unknown; message?: unknown }
    return {
      status: typeof e.statusCode === 'number' ? e.statusCode : 500,
      code: typeof e.code === 'string' && e.code ? e.code : 'alpha_search_failed',
      message: typeof e.message === 'string' && e.message ? e.message : '搜索处理失败',
    }
  }
  return { status: 500, code: 'alpha_search_failed', message: '搜索处理失败' }
}

function rawBodyOf(request: FastifyRequest): Buffer {
  const raw: unknown = request.body
  if (Buffer.isBuffer(raw)) return raw
  if (typeof raw === 'string') return Buffer.from(raw)
  return Buffer.alloc(0)
}

function formatPluginResults(results: unknown[]): string {
  return results
    .map((item) => {
      if (!item || typeof item !== 'object') return String(item)
      const r = item as Record<string, unknown>
      const title = typeof r.title === 'string' ? r.title : ''
      const url = typeof r.url === 'string' ? r.url : typeof r.link === 'string' ? r.link : ''
      const snippet =
        typeof r.snippet === 'string'
          ? r.snippet
          : typeof r.content === 'string'
            ? r.content
            : typeof r.description === 'string'
              ? r.description
              : ''
      return [title && `### ${title}`, url, snippet].filter(Boolean).join('\n')
    })
    .filter(Boolean)
    .join('\n\n')
}

async function localSearch(
  request: FastifyRequest,
  userId: string,
  query: string,
): Promise<string> {
  const plugin = await searchWithEnabledPluginApis(query, 5).catch(() => null)
  if (plugin && plugin.results.length > 0) return formatPluginResults(plugin.results)
  const r = await forwardToAiService(
    request,
    '/api/mcp/tools/call',
    'POST',
    { name: 'web_search', arguments: { query, max_results: 5 } },
    userId,
  )
  if (!r.ok) throw new Error(r.message || '联网搜索服务不可用')
  const mcp = toMagpieMcpToolResult(r.data)
  return mcp.content
    .map((part) => (typeof part.text === 'string' ? part.text : ''))
    .filter(Boolean)
    .join('\n')
}

async function handleAlphaSearch(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const caller = callerOf(request, reply)
  if (!caller) return
  try {
    await assertMagpieFullAccess(caller)
  } catch (err) {
    const { status, code, message } = errorOf(err)
    return reply.status(status).send({ code: status, error: code, errorCode: code, message })
  }
  const rawBody = rawBodyOf(request)
  let targets: Awaited<ReturnType<typeof getMagpieAlphaSearchTargets>> = []
  try {
    const parsed = JSON.parse(rawBody.toString('utf8')) as { model?: unknown }
    targets = await getMagpieAlphaSearchTargets(parsed?.model)
  } catch {
    targets = []
  }
  const outcome = await executeAlphaSearch({
    rawBody,
    incomingHeaders: request.headers as Record<string, string | string[] | number | undefined>,
    targets,
    searchLocal: (query) => localSearch(request, caller.userId, query),
    signal: request.raw.aborted ? AbortSignal.abort() : undefined,
  })
  if (outcome.kind === 'invalid') {
    return reply.status(outcome.status).send({
      code: outcome.status,
      error: 'alpha_search_invalid',
      errorCode: 'alpha_search_invalid',
      message: outcome.message,
    })
  }
  if (outcome.kind === 'upstream') {
    return reply
      .status(outcome.status)
      .header('content-type', outcome.contentType)
      .send(outcome.body)
  }
  return reply.status(outcome.status).send({ output: outcome.output })
}

export async function v1MagpieAlphaSearchRoutes(server: FastifyInstance): Promise<void> {
  await server.register(async (scope) => {
    const parserOpts = { parseAs: 'buffer' as const, bodyLimit: BODY_LIMIT }
    const bufferParser = (
      _request: FastifyRequest,
      body: Buffer,
      done: (err: Error | null, body?: unknown) => void,
    ) => {
      done(null, body)
    }
    scope.removeContentTypeParser('application/json')
    scope.addContentTypeParser('application/json', parserOpts, bufferParser)
    scope.addContentTypeParser('*', parserOpts, bufferParser)
    scope.post(
      '/alpha/search',
      { preHandler: [requireApiKeyAuth], bodyLimit: BODY_LIMIT },
      handleAlphaSearch,
    )
  })
}

export default v1MagpieAlphaSearchRoutes

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { requireApiKeyAuth } from '../plugins/api-key-auth.js'
import { forwardToAiService, isMcpToolsAllowed } from './v1-mcp-gateway.js'
import { requireEntryPermission, permissionDeniedMessage } from '../services/permission-entries.js'
import { recordCall } from '../services/relay-billing-service.js'
import { searchWithEnabledPluginApis } from '../services/relay-plugin-search-service.js'
import {
  buildMagpieMcpDispatchConfig,
  mapMagpieToolCall,
  toMagpieMcpToolResult,
  type MagpieMcpServerKind,
} from '../utils/magpie-tools-mcp.js'
import { dispatchMcpPayload, isMcpRecord } from '../utils/mcp-streamable.js'

interface ApiKeyContext {
  id: string | number
  userId: string
  allowedModels: string[] | null
}

function readApiKey(request: FastifyRequest): ApiKeyContext | null {
  const raw = (request as FastifyRequest & { apiKey?: Partial<ApiKeyContext> }).apiKey
  if (!raw || raw.userId === undefined || raw.userId === null) return null
  return {
    id: raw.id ?? '',
    userId: String(raw.userId),
    allowedModels: Array.isArray(raw.allowedModels) ? raw.allowedModels : null,
  }
}

function errorPayload(code: number, message: string) {
  return { code, message, data: null }
}

function errorText(result: { message?: string; code?: number }): string {
  return result.message || `工具调用失败(${result.code ?? 500})`
}

const magpieToolsMcpRoutes: FastifyPluginAsync = async (server) => {
  const registerServer = (kind: MagpieMcpServerKind, path: string) => {
    server.post(path, { preHandler: requireApiKeyAuth }, async (request, reply) => {
      const apiKey = readApiKey(request)
      if (!apiKey) return reply.status(401).send(errorPayload(401, '未授权'))

      if (!isMcpToolsAllowed(apiKey.allowedModels)) {
        return reply
          .status(403)
          .send(errorPayload(1003, '模型不在白名单,请添加 mcp-* 到 API Key 的 allowedModels'))
      }

      try {
        await requireEntryPermission({
          entry: 'mcp',
          sessionId: request.id,
          userId: apiKey.userId,
        })
      } catch (e) {
        const denied = permissionDeniedMessage(e)
        if (denied) return reply.status(403).send(errorPayload(403, denied))
        throw e
      }

      const config = buildMagpieMcpDispatchConfig(kind, async (name, args) => {
        const startedAt = Date.now()
        const invocation = mapMagpieToolCall(kind, name, args)

        if (kind === 'search' && name === 'web_search') {
          const query =
            typeof args.query === 'string' && args.query.trim()
              ? args.query.trim()
              : Array.isArray(args.queries) && typeof args.queries[0] === 'string'
                ? args.queries[0].trim()
                : ''
          const count = typeof args.max_results === 'number' ? args.max_results : 5
          const pluginHit = query ? await searchWithEnabledPluginApis(query, count) : null
          if (pluginHit) {
            const data = {
              tool: name,
              ok: true,
              source: `plugin:${pluginHit.source}`,
              results: pluginHit.results,
            }
            void recordCall({
              apiKeyId: String(apiKey.id),
              userId: apiKey.userId,
              model: `mcp-tool-${name}`,
              prompt: JSON.stringify(args).slice(0, 4000),
              response: JSON.stringify(data).slice(0, 4000),
              promptTokens: 0,
              completionTokens: 0,
              totalTokens: 0,
              latencyMs: Math.max(0, Date.now() - startedAt),
              status: 'success',
            }).catch(() => {})
            return toMagpieMcpToolResult(data)
          }
        }

        const forwarded = await forwardToAiService(
          request,
          '/api/mcp/tools/call',
          'POST',
          { name: invocation.internalTool, arguments: invocation.internalArgs },
          apiKey.userId,
        )

        if (!forwarded.ok) {
          return {
            content: [{ type: 'text', text: `工具执行失败: ${errorText(forwarded)}` }],
            isError: true,
          }
        }

        const data = forwarded.data
        void recordCall({
          apiKeyId: String(apiKey.id),
          userId: apiKey.userId,
          model: `mcp-tool-${name}`,
          prompt: JSON.stringify(args).slice(0, 4000),
          response: JSON.stringify(data ?? null).slice(0, 4000),
          promptTokens: 0,
          completionTokens: 0,
          totalTokens: 0,
          latencyMs: Math.max(0, Date.now() - startedAt),
          status: 'success',
        }).catch(() => {})

        if (isMcpRecord(data)) return toMagpieMcpToolResult(data)
        return { content: [{ type: 'text', text: typeof data === 'string' ? data : JSON.stringify(data ?? null) }] }
      })

      const result = await dispatchMcpPayload(request.body, config)
      if (result.status === 202) return reply.status(202).send()
      return reply.status(result.status).send(result.body)
    })
  }

  registerServer('search', '/mcp/magpie/search')
  registerServer('image', '/mcp/magpie/image')
}

export default magpieToolsMcpRoutes
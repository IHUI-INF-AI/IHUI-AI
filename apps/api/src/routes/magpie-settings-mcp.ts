/**
 * /mcp/magpie/settings — 设置 MCP 路由（2026-12-22 第 263 批）。
 *
 * 对齐 Magpie `settings_mcp.go` 的门禁：只回应本机回环请求、拒绝浏览器来源（Origin/Referer/
 * Sec-Fetch-*）与回环域名重绑定；要求完整权限网关 Key（受限/只读 Key 拒绝），再进入
 * `dispatchMcpPayload`（复用 mcp-streamable.ts，不另写 JSON-RPC 协议）。
 */
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { requireApiKeyAuth } from '../plugins/api-key-auth.js'
import {
  MagpieGatewayApiError,
  assertMagpieFullAccess,
  type MagpieGatewayCaller,
} from '../services/relay-magpie-remote-serving.js'
import {
  hasBrowserHeaders,
  isLoopbackHost,
  isLoopbackIp,
} from '../services/relay-magpie-admin-auth.js'
import {
  buildMagpieSettingsMcpDispatchConfig,
  buildMagpieSettingsMcpServerCard,
  MAGPIE_SETTINGS_ENDPOINT,
} from '../services/relay-magpie-settings-mcp.js'
import { dispatchMcpPayload } from '../utils/mcp-streamable.js'
import { permissionDeniedMessage, requireEntryPermission } from '../services/permission-entries.js'
import { recordCall } from '../services/relay-billing-service.js'
import { startStopwatch } from '../utils/elapsed-ms.js'
import { persistableLatency } from '../utils/latency-persistence.js'

interface ApiKeyLike {
  id: string
  userId: string
  key?: string
  permissions?: string[]
  allowedModels?: string[] | null
}

async function localSettingsGate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (!isLoopbackIp(request.ip)) {
    return void reply
      .status(403)
      .send({ error: 'IHUI AI 的设置 MCP 只回应本机上的 Agent 请求', code: 'local_only' })
  }
  const headers = (request.headers ?? {}) as Record<string, unknown>
  if (hasBrowserHeaders(headers) || headers.referer) {
    return void reply
      .status(403)
      .send({ error: '设置 MCP 不接受浏览器页面请求', code: 'browser_forbidden' })
  }
  if (!isLoopbackHost(String(headers.host ?? ''))) {
    return void reply
      .status(403)
      .send({ error: '回环访问必须使用本机 Host', code: 'gateway_key_rebind' })
  }
}

function callerOf(request: FastifyRequest): MagpieGatewayCaller | null {
  const apiKey = (request as FastifyRequest & { apiKey?: ApiKeyLike }).apiKey
  if (!apiKey?.id) return null
  return {
    id: String(apiKey.id),
    userId: String(apiKey.userId ?? ''),
    key: String(apiKey.key ?? ''),
    permissions: Array.isArray(apiKey.permissions) ? apiKey.permissions : [],
    allowedModels: apiKey.allowedModels ?? null,
  }
}

const magpieSettingsMcpRoutes: FastifyPluginAsync = async (server) => {
  const authChain = [localSettingsGate, requireApiKeyAuth]

  server.post(MAGPIE_SETTINGS_ENDPOINT, { preHandler: authChain }, async (request, reply) => {
    const apiKey = (request as FastifyRequest & { apiKey?: ApiKeyLike }).apiKey
    const caller = callerOf(request)
    if (!apiKey?.id || !caller) {
      return reply.status(401).send({ error: 'API key authentication required' })
    }
    try {
      await assertMagpieFullAccess(caller)
    } catch (err) {
      if (err instanceof MagpieGatewayApiError) {
        return reply.status(err.statusCode).send({ error: err.message, code: err.code })
      }
      throw err
    }
    try {
      await requireEntryPermission({ entry: 'mcp', sessionId: request.id, userId: apiKey.userId })
    } catch (e) {
      const denied = permissionDeniedMessage(e)
      if (denied) return reply.status(403).send({ error: denied })
      throw e
    }

    const cfg = buildMagpieSettingsMcpDispatchConfig()
    const baseRun = cfg.runTool
    cfg.runTool = async (toolName, args) => {
      const sw = startStopwatch()
      try {
        const result = await baseRun(toolName, args)
        const latency = persistableLatency(sw.stop())
        const isErr = result.isError === true
        void recordCall({
          apiKeyId: apiKey.id,
          userId: apiKey.userId,
          model: `mcp-tool-${toolName}`,
          prompt: JSON.stringify({ name: toolName, arguments: args }).slice(0, 4000),
          response: JSON.stringify(result).slice(0, 2000),
          promptTokens: 0,
          completionTokens: 0,
          totalTokens: 1000,
          latencyMs: latency.latencyMs,
          status: isErr ? 'error' : 'success',
          ...(isErr ? { errorMessage: '设置工具返回 isError' } : {}),
          metadata: {
            protocol: 'magpie-settings-mcp',
            server: 'settings',
            toolName,
            latencyTrusted: latency.latencyTrusted,
          },
          clientIp: request.ip,
        }).catch(() => {})
        return result
      } catch (e) {
        const latency = persistableLatency(sw.stop())
        const message = e instanceof Error ? e.message : '设置工具执行失败'
        void recordCall({
          apiKeyId: apiKey.id,
          userId: apiKey.userId,
          model: `mcp-tool-${toolName}`,
          prompt: JSON.stringify({ name: toolName, arguments: args }).slice(0, 4000),
          response: null,
          promptTokens: 0,
          completionTokens: 0,
          totalTokens: 1000,
          latencyMs: latency.latencyMs,
          status: 'error',
          errorMessage: message.slice(0, 500),
          metadata: {
            protocol: 'magpie-settings-mcp',
            server: 'settings',
            toolName,
            latencyTrusted: latency.latencyTrusted,
          },
          clientIp: request.ip,
        }).catch(() => {})
        throw e
      }
    }
    const { status, body } = await dispatchMcpPayload(request.body, cfg)
    reply.header('Cache-Control', 'no-store')
    reply.header('X-Content-Type-Options', 'nosniff')
    if (status === 202) return reply.status(202).send()
    return reply.status(200).send(body)
  })

  server.get(MAGPIE_SETTINGS_ENDPOINT, { preHandler: authChain }, async (_request, reply) => {
    return reply.header('Cache-Control', 'no-store').send(buildMagpieSettingsMcpServerCard())
  })
}

export default magpieSettingsMcpRoutes

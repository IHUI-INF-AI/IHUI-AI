// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /mcp/magpie/artifacts — 本机产物页 Artifacts MCP 路由（2026-12-23 第 301 批）。
 *
 * 对齐 Magpie `artifacts_mcp.go`：只回应本机回环 Agent 请求，拒绝浏览器来源与 Host 重绑定，
 * 要求完整权限网关 Key（受限/只读 Key 拒绝）；JSON-RPC 分发复用 mcp-streamable.ts。
 */
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { requireApiKeyAuth } from '../plugins/api-key-auth.js'
import {
  MagpieGatewayApiError,
  assertMagpieMcpRouteAccess,
  type MagpieGatewayCaller,
} from '../services/relay-magpie-remote-serving.js'
import { magpieLocalMcpGate } from '../services/relay-magpie-local-mcp-gate.js'
import {
  buildMagpieArtifactsMcpDispatchConfig,
  buildMagpieArtifactsMcpServerCard,
  ARTIFACTS_MCP_ENDPOINT,
  ARTIFACTS_MCP_SERVER_NAME,
  artifactsCallerFromHeaders,
  ARTIFACTS_MCP_BODY_LIMIT,
} from '../services/relay-magpie-artifacts-mcp.js'
import { applyKeyMcpPolicyToConfig, keyMcpServerGate } from '../services/relay-magpie-key-mcp.js'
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

function localArtifactsGate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  return magpieLocalMcpGate(request, reply, 'IHUI AI 的本机产物页 Artifacts MCP')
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

const magpieArtifactsMcpRoutes: FastifyPluginAsync = async (server) => {
  const authChain = [localArtifactsGate, requireApiKeyAuth]

  server.post(
    ARTIFACTS_MCP_ENDPOINT,
    { preHandler: authChain, bodyLimit: ARTIFACTS_MCP_BODY_LIMIT },
    async (request, reply) => {
      const apiKey = (request as FastifyRequest & { apiKey?: ApiKeyLike }).apiKey
      const caller = callerOf(request)
      if (!apiKey?.id || !caller) {
        return reply.status(401).send({ error: 'API key authentication required' })
      }
      if (!keyMcpServerGate(apiKey.permissions, ARTIFACTS_MCP_SERVER_NAME, reply, apiKey.name)) {
        return
      }
      try {
        await assertMagpieMcpRouteAccess(caller)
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

      const cfg = applyKeyMcpPolicyToConfig(
        buildMagpieArtifactsMcpDispatchConfig(() =>
          artifactsCallerFromHeaders(
            (request.headers ?? {}) as Record<string, unknown>,
            apiKey.userId,
          ),
        ),
        ARTIFACTS_MCP_SERVER_NAME,
        apiKey.permissions,
        apiKey.name,
      )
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
            ...(isErr ? { errorMessage: '产物工具返回 isError' } : {}),
            metadata: {
              protocol: 'magpie-artifacts-mcp',
              server: 'artifacts',
              toolName,
              latencyTrusted: latency.latencyTrusted,
            },
            clientIp: request.ip,
          }).catch(() => {})
          return result
        } catch (e) {
          const latency = persistableLatency(sw.stop())
          const message = e instanceof Error ? e.message : '产物工具执行失败'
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
              protocol: 'magpie-artifacts-mcp',
              server: 'artifacts',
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
    },
  )

  server.get(ARTIFACTS_MCP_ENDPOINT, { preHandler: authChain }, async (request, reply) => {
    const apiKey = request.apiKey
    if (!apiKey) return reply.status(401).send({ error: 'API key authentication required' })
    if (!keyMcpServerGate(apiKey.permissions, ARTIFACTS_MCP_SERVER_NAME, reply, apiKey.name)) {
      return
    }
    return reply.header('Cache-Control', 'no-store').send(buildMagpieArtifactsMcpServerCard())
  })
}

export default magpieArtifactsMcpRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

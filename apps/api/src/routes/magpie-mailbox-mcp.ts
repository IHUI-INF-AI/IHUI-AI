/**
 * /mcp/magpie/mailbox — 本机 Agent 信箱 MCP 路由（2026-12-23 第 299 批）。
 *
 * 对齐 Magpie `mailbox_mcp.go`：只回应本机回环 Agent 请求，拒绝浏览器来源与 Host 重绑定，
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
  buildMagpieMailboxMcpDispatchConfig,
  buildMagpieMailboxMcpServerCard,
  MAGPIE_MAILBOX_ENDPOINT,
  MAGPIE_MAILBOX_SERVER_NAME,
  callerFromMailboxHeaders,
  mailboxProgressFrame,
  mailboxProgressToken,
} from '../services/relay-magpie-mailbox-mcp.js'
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

function localMailboxGate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  return magpieLocalMcpGate(request, reply, 'IHUI AI 的本机 Agent 信箱 MCP')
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

const magpieMailboxMcpRoutes: FastifyPluginAsync = async (server) => {
  const authChain = [localMailboxGate, requireApiKeyAuth]

  server.post(MAGPIE_MAILBOX_ENDPOINT, { preHandler: authChain }, async (request, reply) => {
    const apiKey = (request as FastifyRequest & { apiKey?: ApiKeyLike }).apiKey
    const caller = callerOf(request)
    if (!apiKey?.id || !caller) {
      return reply.status(401).send({ error: 'API key authentication required' })
    }
    if (!keyMcpServerGate(apiKey.permissions, MAGPIE_MAILBOX_SERVER_NAME, reply, apiKey.name))
      return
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
      buildMagpieMailboxMcpDispatchConfig(() =>
        callerFromMailboxHeaders((request.headers ?? {}) as Record<string, unknown>),
      ),
      MAGPIE_MAILBOX_SERVER_NAME,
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
          ...(isErr ? { errorMessage: '信箱工具返回 isError' } : {}),
          metadata: {
            protocol: 'magpie-mailbox-mcp',
            server: 'mailbox',
            toolName,
            latencyTrusted: latency.latencyTrusted,
          },
          clientIp: request.ip,
        }).catch(() => {})
        return result
      } catch (e) {
        const latency = persistableLatency(sw.stop())
        const message = e instanceof Error ? e.message : '信箱工具执行失败'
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
            protocol: 'magpie-mailbox-mcp',
            server: 'mailbox',
            toolName,
            latencyTrusted: latency.latencyTrusted,
          },
          clientIp: request.ip,
        }).catch(() => {})
        throw e
      }
    }
    const progressToken = mailboxProgressToken(
      (request.headers ?? {}) as Record<string, unknown>,
      request.body,
    )
    if (progressToken !== null) {
      reply.hijack()
      const raw = reply.raw
      raw.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      })
      let closed = false
      let progress = 0
      let timer: NodeJS.Timeout | null = null
      const cleanup = () => {
        if (timer) {
          clearInterval(timer)
          timer = null
        }
        request.raw.off('close', onClose)
      }
      const onClose = () => {
        closed = true
        cleanup()
      }
      request.raw.on('close', onClose)
      const intervalMs = Math.min(
        60_000,
        Math.max(50, Number(process.env.MAGPIE_MAILBOX_PROGRESS_MS) || 5000),
      )
      timer = setInterval(() => {
        if (closed) return
        progress += 1
        try {
          raw.write(mailboxProgressFrame(progressToken, progress))
        } catch {
          closed = true
          cleanup()
        }
      }, intervalMs)
      timer.unref?.()
      try {
        const { status, body } = await dispatchMcpPayload(request.body, cfg)
        if (!closed) {
          if (status === 202) raw.end()
          else {
            raw.write(`event: message\ndata: ${JSON.stringify(body)}\n\n`)
            raw.end()
          }
        }
      } finally {
        cleanup()
      }
      return
    }
    const { status, body } = await dispatchMcpPayload(request.body, cfg)
    reply.header('Cache-Control', 'no-store')
    reply.header('X-Content-Type-Options', 'nosniff')
    if (status === 202) return reply.status(202).send()
    return reply.status(200).send(body)
  })

  server.get(MAGPIE_MAILBOX_ENDPOINT, { preHandler: authChain }, async (request, reply) => {
    const apiKey = request.apiKey
    if (!apiKey) return reply.status(401).send({ error: 'API key authentication required' })
    if (!keyMcpServerGate(apiKey.permissions, MAGPIE_MAILBOX_SERVER_NAME, reply, apiKey.name))
      return
    return reply.header('Cache-Control', 'no-store').send(buildMagpieMailboxMcpServerCard())
  })
}

export default magpieMailboxMcpRoutes

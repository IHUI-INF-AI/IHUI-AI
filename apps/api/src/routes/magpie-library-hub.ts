// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /mcp/magpie/hub 与 /mcp/magpie/hub/:agent — Library MCP router（2026-12-21）。
 *
 * 把 Library 中启用的 MCP 服务器聚合成一个 Streamable HTTP MCP；工具名 `<server>__<tool>`。
 * 守卫与 Magpie gateway 一致：本机回环请求直接放行，远程必须携带有效网关 API Key；
 * 普通网页（带 Origin/Referer）一律拒绝，避免被浏览器页面/跨站脚本滥用。
 */
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { authenticateApiKey } from '../plugins/api-key-auth.js'
import {
  McpInvalidParamsError,
  dispatchMcpPayload,
  negotiateMcpProtocolVersion,
  type StreamableMcpDispatchConfig,
} from '../utils/mcp-streamable.js'
import {
  callHubTool,
  listHubTools,
  McpHubDisabledError,
  readLibraryDocumentForHub,
  startMcpHubIdleReaper,
  type HubToolCatalog,
} from '../services/relay-mcp-hub.js'
import {
  filterHubToolsForKey,
  keyMcpNoMcp,
  keyMcpNoMcpMessage,
  keyMcpServerAllowed,
  keyMcpServerRefusedMessage,
  keyMcpToolAllowed,
  keyMcpToolRefusedMessage,
  readKeyMcpPolicy,
  type HubToolRef,
} from '../services/relay-magpie-key-mcp.js'

const AGENT_IDS = new Set(['claude-code', 'codex', 'gemini-cli', 'opencode', 'qwen-code'])

function isLoopback(ip: string): boolean {
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1'
}

function hasBrowserOrigin(request: FastifyRequest): boolean {
  return Boolean(request.headers.origin || request.headers.referer)
}

function extractCredential(request: FastifyRequest): string | null {
  const auth = request.headers.authorization
  if (auth && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim()
    if (token) return token
  }
  const xKey = request.headers['x-api-key']
  return typeof xKey === 'string' && xKey ? xKey : null
}

function hubAuthFails(request: FastifyRequest, reply: FastifyReply): boolean {
  if (hasBrowserOrigin(request)) {
    void reply.status(403).send({ error: 'MCP router 不接受浏览器页面请求' })
    return true
  }
  const cred = extractCredential(request)
  if (!cred) {
    if (isLoopback(request.ip)) return false
    void reply.status(401).send({ error: '远程访问 MCP router 需要网关 API Key' })
    return true
  }
  if (cred.startsWith('ihui_lib_')) {
    void reply.status(403).send({ error: 'Library 专用 Key 不能访问 MCP router' })
    return true
  }
  return false
}

async function authenticateRemote(request: FastifyRequest): Promise<boolean> {
  if (isLoopback(request.ip) && !extractCredential(request)) return true
  const cred = extractCredential(request)
  if (!cred) return false
  if (cred.startsWith('share_')) return false
  try {
    const ctx = await authenticateApiKey(request)
    return Boolean(ctx?.id)
  } catch {
    return false
  }
}

function hubToolRefsOf(catalog: HubToolCatalog): HubToolRef[] {
  return catalog.tools.map((def) => {
    const hit = catalog.byName.get(def.name)
    return { def, server: hit?.server.name ?? '', tool: hit?.toolName ?? def.name }
  })
}

function hubDispatchConfig(
  agentId: string | undefined,
  catalog: HubToolCatalog,
  permissions: readonly string[] | null | undefined,
  keyName?: string | null,
): StreamableMcpDispatchConfig {
  const policy = readKeyMcpPolicy(permissions)
  const refs = hubToolRefsOf(catalog)
  const tools = filterHubToolsForKey(refs, permissions)
  const refByName = new Map(refs.map((r) => [r.def.name, r]))
  return {
    tools,
    buildInitializeResult: (params) => {
      const p = (params && typeof params === 'object' ? params : {}) as Record<string, unknown>
      return {
        protocolVersion: negotiateMcpProtocolVersion(p.protocolVersion),
        capabilities: { tools: {} },
        serverInfo: { name: 'ihui-magpie-hub', version: '1.0.0' },
      }
    },
    runTool: (name, args) => {
      if (policy.held) {
        const ref = refByName.get(name)
        if (!ref) return callHubTool(name, args, agentId)
        if (keyMcpNoMcp(policy)) throw new McpInvalidParamsError(keyMcpNoMcpMessage(keyName))
        if (!keyMcpServerAllowed(policy, ref.server).ok) {
          throw new McpInvalidParamsError(keyMcpServerRefusedMessage(ref.server, keyName))
        }
        if (!keyMcpToolAllowed(policy, ref.server, ref.tool)) {
          throw new McpInvalidParamsError(keyMcpToolRefusedMessage(ref.server, ref.tool, keyName))
        }
      }
      return callHubTool(name, args, agentId)
    },
  }
}

const magpieLibraryHubRoutes: FastifyPluginAsync = async (server) => {
  startMcpHubIdleReaper()
  server.addHook('preHandler', async (request, reply) => {
    if (hubAuthFails(request, reply)) return reply
    const ok = await authenticateRemote(request)
    if (!ok) return reply.status(401).send({ error: '无效的网关 API Key' })
    const apiKey = request.apiKey
    if (apiKey && keyMcpNoMcp(readKeyMcpPolicy(apiKey.permissions))) {
      return reply
        .status(403)
        .header('Cache-Control', 'no-store')
        .send({ error: keyMcpNoMcpMessage(apiKey.name), code: 'gateway_key_no_mcp' })
    }
  })

  const handlePost = async (
    request: FastifyRequest<{ Params?: { agent?: string } }>,
    reply: FastifyReply,
  ) => {
    const agent = request.params?.agent
    if (agent !== undefined && !AGENT_IDS.has(agent)) {
      return reply.status(404).send({ error: `未知 Agent：${agent}` })
    }
    let catalog: HubToolCatalog
    try {
      catalog = await listHubTools(agent)
    } catch (e) {
      if (e instanceof McpHubDisabledError) return reply.status(403).send({ error: e.message })
      throw e
    }
    if (catalog.errors.length > 0) {
      request.log.warn({ errors: catalog.errors }, 'MCP hub 部分服务器不可用')
    }
    const apiKey = request.apiKey
    const { status, body } = await dispatchMcpPayload(
      request.body,
      hubDispatchConfig(agent, catalog, apiKey?.permissions, apiKey?.name),
    )
    reply.header('Cache-Control', 'no-store')
    reply.header('X-Content-Type-Options', 'nosniff')
    if (status === 202) return reply.status(202).send()
    return reply.status(200).send(body)
  }

  server.post('/mcp/magpie/hub', handlePost)
  server.post<{ Params: { agent: string } }>('/mcp/magpie/hub/:agent', handlePost)

  const handleGet = async (
    request: FastifyRequest<{ Params?: { agent?: string } }>,
    reply: FastifyReply,
  ) => {
    const agent = request.params?.agent
    if (agent !== undefined && !AGENT_IDS.has(agent)) {
      return reply.status(404).send({ error: `未知 Agent：${agent}` })
    }
    const doc = readLibraryDocumentForHub()
    if (!doc.mcpHub) {
      return reply.status(403).send({ error: new McpHubDisabledError().message })
    }
    const policy = readKeyMcpPolicy(request.apiKey?.permissions)
    const servers = doc.mcpServers
      .filter((s) => s.enabled !== false)
      .filter((s) => !agent || s.agents.length === 0 || s.agents.includes(agent))
      .filter((s) => keyMcpServerAllowed(policy, s.name).ok)
      .map((s) => ({ name: s.name, transport: s.transport }))
    return reply.header('Cache-Control', 'no-store').send({
      name: 'ihui-magpie-hub',
      protocol: 'streamable-http',
      endpoint: agent ? `/mcp/magpie/hub/${agent}` : '/mcp/magpie/hub',
      agent: agent || 'all',
      servers,
    })
  }

  server.get('/mcp/magpie/hub', handleGet)
  server.get<{ Params: { agent: string } }>('/mcp/magpie/hub/:agent', handleGet)
}

export default magpieLibraryHubRoutes

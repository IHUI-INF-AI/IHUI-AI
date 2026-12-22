// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * /mcp/magpie/* — Magpie 对齐的网关工具 MCP 服务（2026-12-20 立）。
 *
 * - POST /mcp/magpie/search：web_search + web_fetch（Streamable HTTP JSON-RPC 2.0）
 * - POST /mcp/magpie/image ：generate_image + analyze_image + generate_video + generation_result
 * - GET  同上路径返回自描述卡片
 *
 * 鉴权：Authorization: Bearer <网关 API Key>（requireApiKeyAuth，与 /v1/mcp 同一把尺）；
 * 执行：参数映射后转发到 ai-service 既有 MCP 工具（web_search / fetch_url / image_generation /
 * vision_analyze / video_generation），不复制任何能力实现；记录 mcp-tool-* 调用流水。
 */
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import { requireApiKeyAuth } from '../plugins/api-key-auth.js'
import { forwardToAiService, isMcpToolsAllowed, type ForwardResult } from './v1-mcp-gateway.js'
import { searchWithEnabledPluginApis } from '../services/relay-plugin-search-service.js'
import { recordCall } from '../services/relay-billing-service.js'
import { startStopwatch } from '../utils/elapsed-ms.js'
import { persistableLatency } from '../utils/latency-persistence.js'
import { permissionDeniedMessage, requireEntryPermission } from '../services/permission-entries.js'
import { dispatchMcpPayload, isMcpRecord } from '../utils/mcp-streamable.js'
import {
  buildMagpieMcpDispatchConfig,
  buildMagpieMcpServerCard,
  mapMagpieToolCall,
  toMagpieMcpToolResult,
  type MagpieMcpServerKind,
} from '../utils/magpie-tools-mcp.js'
import {
  buildPluginToolsMcpConfig,
  buildPluginToolsServerCard,
  listPluginTools,
} from '../services/relay-plugin-tools-service.js'
import { applyKeyMcpPolicyToConfig, keyMcpServerGate } from '../services/relay-magpie-key-mcp.js'

type ApiKeyContext = NonNullable<FastifyRequest['apiKey']>

async function callMagpieTool(
  request: FastifyRequest,
  apiKey: ApiKeyContext,
  kind: MagpieMcpServerKind,
  toolName: string,
  args: Record<string, unknown>,
) {
  const inv = mapMagpieToolCall(kind, toolName, args)
  await requireEntryPermission({ entry: 'mcp', sessionId: request.id, userId: apiKey.userId })
  const sw = startStopwatch()
  const repeat = inv.repeat ?? 1
  if (repeat > 1) {
    const parts: Array<{
      data: unknown
      content: Array<Record<string, unknown>>
      ok: boolean
      error?: string
    }> = []
    for (let i = 0; i < repeat; i++) {
      const r = await forwardToAiService(
        request,
        '/api/mcp/tools/call',
        'POST',
        {
          name: inv.internalTool,
          arguments: inv.internalArgs,
        },
        apiKey.userId,
      )
      if (!r.ok) {
        throw new Error(r.message)
      }
      const mcp = toMagpieMcpToolResult(r.data)
      parts.push({
        data: r.data,
        content: mcp.content,
        ok: !(isMcpRecord(r.data) && r.data.ok === false),
      })
    }
    const latency = persistableLatency(sw.stop())
    const allOk = parts.every((p) => p.ok)
    void recordCall({
      apiKeyId: apiKey.id,
      userId: apiKey.userId,
      model: `mcp-tool-${toolName}`,
      prompt: JSON.stringify({ name: toolName, arguments: args }).slice(0, 4000),
      response: `image_generation x${repeat}`,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 1000 * repeat,
      latencyMs: latency.latencyMs,
      status: allOk ? 'success' : 'error',
      ...(allOk ? {} : { errorMessage: '部分或全部图片生成失败' }),
      metadata: {
        protocol: 'magpie-tools-mcp',
        server: kind,
        toolName,
        internalTool: inv.internalTool,
        latencyTrusted: latency.latencyTrusted,
      },
      clientIp: request.ip,
    }).catch(() => {})
    const content = parts.flatMap((p) => p.content)
    return {
      content,
      structuredContent: {
        tool: 'generate_image',
        ok: allOk,
        n: repeat,
        results: parts.map((p) => p.data),
      },
      ...(allOk ? {} : { isError: true }),
    }
  }
  let pluginData: unknown
  // 插件 search hook：单 query 的 web_search 先试已启用插件搜索 API，无结果/失败自动回落 ai-service。
  if (
    inv.internalTool === 'web_search' &&
    typeof inv.internalArgs.query === 'string' &&
    !Array.isArray(inv.internalArgs.queries)
  ) {
    const pluginHit = await searchWithEnabledPluginApis(
      inv.internalArgs.query,
      typeof inv.internalArgs.max_results === 'number' ? inv.internalArgs.max_results : 5,
    ).catch(() => null)
    if (pluginHit) {
      pluginData = {
        tool: 'web_search',
        ok: true,
        source: `plugin:${pluginHit.source}`,
        results: pluginHit.results,
      }
    }
  }
  let r: ForwardResult
  if (pluginData !== undefined) {
    r = { ok: true, data: pluginData }
  } else {
    r = await forwardToAiService(
      request,
      '/api/mcp/tools/call',
      'POST',
      {
        name: inv.internalTool,
        arguments: inv.internalArgs,
      },
      apiKey.userId,
    )
  }
  const latency = persistableLatency(sw.stop())
  if (!r.ok) {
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
      errorMessage: r.message,
      metadata: {
        protocol: 'magpie-tools-mcp',
        server: kind,
        toolName,
        internalTool: inv.internalTool,
        latencyTrusted: latency.latencyTrusted,
      },
      clientIp: request.ip,
    }).catch(() => {})
    throw new Error(r.message)
  }
  const mcp = toMagpieMcpToolResult(r.data)
  const isErr = mcp.isError === true
  void recordCall({
    apiKeyId: apiKey.id,
    userId: apiKey.userId,
    model: `mcp-tool-${toolName}`,
    prompt: JSON.stringify({ name: toolName, arguments: args }).slice(0, 4000),
    response: JSON.stringify(r.data).slice(0, 2000),
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 1000,
    latencyMs: latency.latencyMs,
    status: isErr ? 'error' : 'success',
    ...(isErr ? { errorMessage: '工具返回 ok=false' } : {}),
    metadata: {
      protocol: 'magpie-tools-mcp',
      server: kind,
      toolName,
      internalTool: inv.internalTool,
      latencyTrusted: latency.latencyTrusted,
    },
    clientIp: request.ip,
  }).catch(() => {})
  return mcp
}

const magpieToolsMcpRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireApiKeyAuth)

  const registerServer = (kind: MagpieMcpServerKind) => {
    const endpoint = `/mcp/magpie/${kind}`
    const card = buildMagpieMcpServerCard(kind)
    const serverName = typeof card.name === 'string' ? card.name : `ihui-magpie-${kind}`
    server.post(endpoint, async (request, reply) => {
      const apiKey = request.apiKey
      if (!apiKey) return reply.status(401).send({ error: 'API key authentication required' })
      if (!keyMcpServerGate(apiKey.permissions, serverName, reply, apiKey.name)) return
      if (!isMcpToolsAllowed(apiKey.allowedModels)) {
        return reply
          .status(403)
          .send({ error: '模型不在白名单,请添加 mcp-* 到 API Key 的 allowedModels' })
      }
      try {
        await requireEntryPermission({ entry: 'mcp', sessionId: request.id, userId: apiKey.userId })
      } catch (e) {
        const denied = permissionDeniedMessage(e)
        if (denied) return reply.status(403).send({ error: denied })
        throw e
      }
      const cfg = applyKeyMcpPolicyToConfig(
        buildMagpieMcpDispatchConfig(kind, async (toolName, args) => {
          return await callMagpieTool(request, apiKey, kind, toolName, args)
        }),
        serverName,
        apiKey.permissions,
        apiKey.name,
      )
      const { status, body } = await dispatchMcpPayload(request.body, cfg)
      reply.header('Cache-Control', 'no-store')
      reply.header('X-Content-Type-Options', 'nosniff')
      if (status === 202) return reply.status(202).send()
      return reply.status(200).send(body)
    })
    server.get(endpoint, async (request, reply) => {
      const apiKey = request.apiKey
      if (!apiKey) return reply.status(401).send({ error: 'API key authentication required' })
      if (!keyMcpServerGate(apiKey.permissions, serverName, reply, apiKey.name)) return
      return reply.header('Cache-Control', 'no-store').send(card)
    })
  }

  registerServer('search')
  registerServer('image')

  const TOOLS_SERVER_NAME = 'ihui-magpie-tools'

  server.post('/mcp/magpie/tools', async (request, reply) => {
    const apiKey = request.apiKey
    if (!apiKey) return reply.status(401).send({ error: 'API key authentication required' })
    if (!keyMcpServerGate(apiKey.permissions, TOOLS_SERVER_NAME, reply, apiKey.name)) return
    if (!isMcpToolsAllowed(apiKey.allowedModels)) {
      return reply
        .status(403)
        .send({ error: '模型不在白名单,请添加 mcp-* 到 API Key 的 allowedModels' })
    }
    try {
      await requireEntryPermission({ entry: 'mcp', sessionId: request.id, userId: apiKey.userId })
    } catch (e) {
      const denied = permissionDeniedMessage(e)
      if (denied) return reply.status(403).send({ error: denied })
      throw e
    }
    const list = await listPluginTools()
    const cfg = applyKeyMcpPolicyToConfig(
      buildPluginToolsMcpConfig(list),
      TOOLS_SERVER_NAME,
      apiKey.permissions,
      apiKey.name,
    )
    const baseRun = cfg.runTool
    cfg.runTool = async (toolName, args) => {
      const sw = startStopwatch()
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
        ...(isErr ? { errorMessage: '插件工具返回 isError' } : {}),
        metadata: {
          protocol: 'magpie-tools-mcp',
          server: 'tools',
          toolName,
          latencyTrusted: latency.latencyTrusted,
        },
        clientIp: request.ip,
      }).catch(() => {})
      return result
    }
    const { status, body } = await dispatchMcpPayload(request.body, cfg)
    reply.header('Cache-Control', 'no-store')
    reply.header('X-Content-Type-Options', 'nosniff')
    if (status === 202) return reply.status(202).send()
    return reply.status(200).send(body)
  })
  server.get('/mcp/magpie/tools', async (request, reply) => {
    const apiKey = request.apiKey
    if (!apiKey) return reply.status(401).send({ error: 'API key authentication required' })
    if (!keyMcpServerGate(apiKey.permissions, TOOLS_SERVER_NAME, reply, apiKey.name)) return
    const list = await listPluginTools()
    return reply.header('Cache-Control', 'no-store').send(buildPluginToolsServerCard(list))
  })
}

export default magpieToolsMcpRoutes

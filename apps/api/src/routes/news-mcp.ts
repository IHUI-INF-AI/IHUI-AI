// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import {
  NewsMcpToolExecutionError,
  buildNewsMcpServerCard,
  buildNewsMcpToolRequest,
  dispatchNewsMcpPayload,
  type NewsMcpToolCallResult,
  type NewsMcpToolRunner,
} from '../utils/news-mcp.js'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * 站内 Agent JSON 接口统一返回 { code, message, data }；
 * snapshot / ledger 直接返回镜像载荷，这里统一拆出业务数据。
 */
function extractAgentData(payload: unknown): unknown {
  if (
    isRecord(payload) &&
    typeof payload.code === 'number' &&
    typeof payload.message === 'string' &&
    'data' in payload
  ) {
    return payload.data
  }
  return payload
}

function extractErrorMessage(payload: unknown, statusCode: number): string {
  if (isRecord(payload) && typeof payload.message === 'string' && payload.message.trim()) {
    return payload.message.trim()
  }
  if (typeof payload === 'string' && payload.trim()) return payload.trim().slice(0, 300)
  return `站内资讯接口返回 HTTP ${statusCode}`
}

export const newsMcpRoutes: FastifyPluginAsync = async (server) => {
  const runTool: NewsMcpToolRunner = async (name, args): Promise<NewsMcpToolCallResult> => {
    const toolRequest = buildNewsMcpToolRequest(name, args)
    const response = await server.inject({
      method: toolRequest.method,
      url: toolRequest.url,
      headers: { accept: 'application/json' },
    })
    let payload: unknown = null
    if (response.body) {
      try {
        payload = JSON.parse(response.body) as unknown
      } catch {
        payload = response.body
      }
    }
    if (response.statusCode >= 400) {
      throw new NewsMcpToolExecutionError(extractErrorMessage(payload, response.statusCode))
    }
    const data = extractAgentData(payload)
    const text = typeof data === 'string' ? data : JSON.stringify(data)
    return {
      content: [{ type: 'text', text: text ?? 'null' }],
      structuredContent: isRecord(data) ? data : { result: data ?? null },
      isError: false,
    }
  }

  // POST /api/news/mcp — 匿名只读 MCP Streamable HTTP 端点（JSON-RPC 2.0）
  server.post('/news/mcp', async (request, reply) => {
    const { status, body } = await dispatchNewsMcpPayload(request.body, runTool)
    reply.header('Cache-Control', 'no-store')
    reply.header('X-Content-Type-Options', 'nosniff')
    if (status === 202) {
      return reply.status(202).send()
    }
    return reply.status(200).send(body)
  })

  // GET /api/news/mcp — MCP 服务自描述卡片：传输方式、协议版本、工具清单与客户端接入示例
  server.get('/news/mcp', async (_request, reply) => {
    return reply
      .header('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=120')
      .send(buildNewsMcpServerCard())
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

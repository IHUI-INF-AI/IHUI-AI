// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管工具包转发（2027-01-02 Y1-Q4-01 补）。
 *
 * `tool_pack` 的 list/search/schema/call 原先只在总管对话工具面可用，Web 控制台与
 * 移动端工作台没有原生入口。执行与角色门槛全部留在 ai-service `master_tools/tool_pack.py`
 * 单一真相源，本层只做字段白名单、基础长度校验与身份透传，不另写第二套工具目录。
 */

import type { FastifyPluginAsync } from 'fastify'

import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { buildForwardHeaders } from '../utils/master-forward-headers.js'

const UPSTREAM_TOOL_PACK_PATH = '/api/v1/ai/master/tool-pack'
const ALLOWED_ACTIONS = new Set(['list', 'search', 'schema', 'call'])
const MAX_TEXT = { pack: 64, query: 500, tool: 128, session: 128 } as const

function trimmedOrUndefined(value: unknown, max: number): string | undefined | null {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return undefined
  if (trimmed.length > max) return null
  return trimmed
}

export const masterToolPackRoutes: FastifyPluginAsync = async (server) => {
  server.post('/tool-pack', async (request, reply) => {
    const raw =
      request.body && typeof request.body === 'object'
        ? (request.body as Record<string, unknown>)
        : {}
    const action = typeof raw.action === 'string' ? raw.action.trim() : ''
    if (!ALLOWED_ACTIONS.has(action)) {
      return reply
        .status(400)
        .send({ code: 400, message: 'action 必须是 list、search、schema 或 call', data: null })
    }
    const payload: Record<string, unknown> = { action }
    const pack = trimmedOrUndefined(raw.pack, MAX_TEXT.pack)
    const query = trimmedOrUndefined(raw.query, MAX_TEXT.query)
    const tool = trimmedOrUndefined(raw.tool, MAX_TEXT.tool)
    const sessionId = trimmedOrUndefined(raw.sessionId, MAX_TEXT.session)
    const masterSessionId = trimmedOrUndefined(raw.masterSessionId, MAX_TEXT.session)
    if (
      pack === null ||
      query === null ||
      tool === null ||
      sessionId === null ||
      masterSessionId === null
    ) {
      return reply
        .status(400)
        .send({ code: 400, message: '工具包参数格式或长度不合法', data: null })
    }
    if (pack !== undefined) payload.pack = pack
    if (query !== undefined) payload.query = query
    if (tool !== undefined) payload.tool = tool
    if (sessionId !== undefined) payload.sessionId = sessionId
    if (masterSessionId !== undefined) payload.masterSessionId = masterSessionId
    if (raw.arguments !== undefined) {
      if (
        typeof raw.arguments !== 'string' &&
        (typeof raw.arguments !== 'object' ||
          raw.arguments === null ||
          Array.isArray(raw.arguments))
      ) {
        return reply
          .status(400)
          .send({ code: 400, message: 'arguments 必须是对象或 JSON 字符串', data: null })
      }
      payload.arguments = raw.arguments
    }
    if (raw.limit !== undefined) {
      if (typeof raw.limit !== 'number' || !Number.isFinite(raw.limit)) {
        return reply
          .status(400)
          .send({ code: 400, message: 'limit 必须是 1-100 的整数', data: null })
      }
      payload.limit = Math.max(1, Math.min(100, Math.trunc(raw.limit)))
    }
    try {
      const upstream = await aiServiceFetch(request, UPSTREAM_TOOL_PACK_PATH, {
        method: 'POST',
        headers: { ...buildForwardHeaders(request), 'content-type': 'application/json' },
        body: JSON.stringify(payload),
        timeoutMs: 60_000,
      })
      const text = await upstream.text()
      reply.status(upstream.status)
      if (!text) return reply.send({ code: 0, message: 'ok', data: null })
      try {
        return reply.send(JSON.parse(text))
      } catch {
        return reply.type('text/plain').send(text)
      }
    } catch (err) {
      request.log.warn({ err }, 'master tool pack forward failed')
      return reply.status(502).send({ code: 502, message: '总管工具包面暂时不可达', data: null })
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

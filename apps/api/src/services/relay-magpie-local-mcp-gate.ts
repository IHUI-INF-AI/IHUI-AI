/**
 * 本机 Magpie MCP 入口共用的来源门禁（2026-12-22 第 264 批抽出）。
 *
 * 设置 MCP 与会话 MCP 共用同一套规则：
 * - 只接受回环地址请求（非回环 403 local_only）；
 * - 拒绝浏览器来源（Origin / Referer / Sec-Fetch-* 命中 403 browser_forbidden）；
 * - 回环访问必须使用本机 Host，防网关域名重绑定（403 gateway_key_rebind）。
 */
import type { FastifyReply, FastifyRequest } from 'fastify'
import { hasBrowserHeaders, isLoopbackHost, isLoopbackIp } from './relay-magpie-admin-auth.js'

export async function magpieLocalMcpGate(
  request: FastifyRequest,
  reply: FastifyReply,
  label = 'IHUI AI 的本机 MCP',
): Promise<void> {
  if (!isLoopbackIp(request.ip)) {
    return void reply
      .status(403)
      .send({ error: `${label} 只回应本机上的 Agent 请求`, code: 'local_only' })
  }
  const headers = (request.headers ?? {}) as Record<string, unknown>
  if (hasBrowserHeaders(headers) || headers.referer) {
    return void reply
      .status(403)
      .send({ error: `${label} 不接受浏览器页面请求`, code: 'browser_forbidden' })
  }
  if (!isLoopbackHost(String(headers.host ?? ''))) {
    return void reply
      .status(403)
      .send({ error: '回环访问必须使用本机 Host', code: 'gateway_key_rebind' })
  }
}

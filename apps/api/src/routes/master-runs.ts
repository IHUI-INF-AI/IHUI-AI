// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管运行控制转发（2026-12-09 立）。
 *
 * 背景(实测,不是推测)：Web 控制面板、RN 与小程序「我的任务」的暂停/继续/停止按钮
 * 都请求 `/api/master/runs/{runId}/{action}`，但这条路由此前从未在 Node 落过 ——
 * 本地与生产实测均 404（`Route POST:/api/master/runs/... not found`）。
 * 生产 `/api/*` 由 Cloudflare 直接送 Fastify，ai-service 的
 * `/api/v1/ai/master/runs/*` 又不在 Next 边缘白名单里，三端控制按钮等于死链。
 *
 * 本文件把它补成「同源转发腿」：鉴权、属主校验、pause/resume/talk/stop 的执行语义
 * 全部留在 ai-service 的 `master_runs.py`（单一真相源），这里只做三件事：
 * 1. 校验动作名与任务编号形态，避免把任意路径拼到上游；
 * 2. 透传身份（Bearer 由 aiServiceFetch 透传；Web 只有 cookie，需显式转发 Cookie 头）；
 * 3. 上游状态码与响应体原样回传，不翻译、不吞掉 detail.code。
 */

import type { FastifyPluginAsync, FastifyRequest } from 'fastify'

import { aiServiceFetch } from '../utils/ai-service-fetch.js'

/** 与 ai-service `master_runs.py` 的四条端点逐字对齐；多一个都会在源头 404。 */
const ALLOWED_ACTIONS = new Set(['pause', 'resume', 'stop', 'talk'])
const UPSTREAM_RUNS_PATH = '/api/v1/ai/master/runs'
/** runId 由 agent_ops 账本生成，形态是字母数字下划线短横；只做防拼接的最小校验。 */
const RUN_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/

/**
 * 出站头。
 *
 * ai-service 的 `require_request_user_id` 优先读 `Authorization: Bearer`，
 * 兜底读 HttpOnly cookie 的 `auth_token`（`jwt_auth.py` 195-201）。RN/小程序带 Bearer，
 * 浏览器只带 cookie —— 而 fetch 不会自动带 Cookie 头，必须在这里显式转过去。
 */
function buildForwardHeaders(request: FastifyRequest): Record<string, string> {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  const cookie = request.headers.cookie
  if (cookie) headers.cookie = cookie
  return headers
}

export const masterRunsRoutes: FastifyPluginAsync = async (server) => {
  server.post('/runs/:runId/:action', async (request, reply) => {
    const params = request.params as { runId?: string; action?: string }
    const runId = String(params.runId ?? '')
    const action = String(params.action ?? '')

    if (!ALLOWED_ACTIONS.has(action)) {
      return reply.status(404).send({ code: 404, message: '控制动作不存在', data: null })
    }
    if (!RUN_ID_PATTERN.test(runId)) {
      return reply.status(400).send({ code: 400, message: '任务编号不合法', data: null })
    }

    // 只有 talk 需要请求体；pause/resume/stop 不要凭空造一个空 body 给上游。
    const body = action === 'talk' ? JSON.stringify(request.body ?? {}) : undefined

    try {
      const upstream = await aiServiceFetch(
        request,
        `${UPSTREAM_RUNS_PATH}/${encodeURIComponent(runId)}/${action}`,
        {
          method: 'POST',
          headers: buildForwardHeaders(request),
          body,
          timeoutMs: 20_000,
        },
      )
      const text = await upstream.text()
      reply.status(upstream.status)
      if (!text) return reply.send({ code: 0, message: 'ok', data: {} })
      try {
        return reply.send(JSON.parse(text))
      } catch {
        // 上游极端情况下返回非 JSON（如网关错误页）：原样回传，前端会按 HTTP 状态判失败。
        return reply.type('text/plain').send(text)
      }
    } catch (err) {
      request.log.warn({ err, runId, action }, 'master run control forward failed')
      return reply.status(502).send({ code: 502, message: '总管控制面暂时不可达', data: null })
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

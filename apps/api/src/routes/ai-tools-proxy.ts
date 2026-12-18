// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { authenticate } from '../plugins/auth.js'
import { error } from '../utils/response.js'

/**
 * AI 高级工具转发代理(2026-12-14 立)。
 *
 * 背景:web 端 A2A / Personas 两个页面直连 ai-service(8803),移动端 fetchText
 * 只认 api(8802),导致这两页在 App 内此前没有原生承载。编排中心已有
 * `routes/orchestration.ts` 的正式转发层,不复用本文件。
 * 本路由在 api 暴露同名入口并原样透传状态码与响应体,鉴权仍走 api 登录态。
 *
 * 路径约定:`request.url` 已是 `/api/a2a/...`,与 ai-service 的 `/api` 前缀一致,
 * 因此直接透传,不做二次拼接。
 */
async function forward(request: FastifyRequest, reply: FastifyReply) {
  try {
    const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
    const resp = await aiServiceFetch(request, request.url, {
      method: request.method,
      headers: hasBody ? { 'Content-Type': 'application/json' } : undefined,
      body: hasBody && request.body !== undefined ? JSON.stringify(request.body) : undefined,
    })
    const body = await resp.text()
    return reply
      .status(resp.status)
      .header('content-type', resp.headers.get('content-type') ?? 'application/json; charset=utf-8')
      .send(body)
  } catch {
    return reply.status(502).send(error(502, 'AI 工具服务暂不可用'))
  }
}

export const aiToolsProxyRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request, reply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      return reply.status(statusCode).send(error(statusCode, (e as Error).message || '请先登录'))
    }
  })

  // A2A: /api/a2a/agents、/api/a2a/agents/register、/api/a2a/tasks、/api/a2a/tasks/:id/status
  server.all('/a2a/*', forward)
  // Personas: /api/personas、/api/personas/:name
  server.all('/personas', forward)
  server.all('/personas/*', forward)
  // 全活动时间线: GET /api/timeline?session_id=…(Web `/agent-timeline` 同源端点)
  server.all('/timeline', forward)
  // 步骤录制回放: /api/agent-recorder/runs/:id/{steps,replay,metrics}
  server.all('/agent-recorder/*', forward)
  // 模型评测台: /api/v1/ai/eval/{datasets,runs}(ai-service 自带 /api/v1/ai/eval 前缀)
  server.all('/v1/ai/eval/*', forward)
  // 云端浏览器: /api/computer-use/{open,snapshot,screenshot,extract-text,click,type,close}
  // 注意 `routes/workspace-ai.ts` 的同名族挂在 `/api/workspace` 前缀下(桌面截屏/鼠标键盘),
  // 与本族(服务端无头浏览器)不是同一套,这里按根路径透传不会撞车。
  server.all('/computer-use/*', forward)
  // 锻造台: /api/forge/{metrics,runs,runs/:id}(Web /forge 经 next rewrite 直连 8803)
  server.all('/forge/*', forward)
  // 设计稿转码: POST /api/figma/import(Web /figma-import 同源)
  server.all('/figma/*', forward)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

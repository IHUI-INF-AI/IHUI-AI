// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 总管项目档案转发（2026-12-19）。
 *
 * 背景：驾驶舱的「项目档案 / 项目切换」要列白名单项目、读只读项目摘要，
 * 而白名单（MASTER_PROJECT_ROOTS）与摘要生成都在 ai-service 的 `master_tools/memory.py`。
 * 本文件沿 `master-schedule.ts` 同一模式补一条转发腿：
 * 1. 校验 projectPath 必填与长度上限，避免任意超长串拼到上游；
 * 2. 透传身份（Bearer 由 aiServiceFetch 透传；Web 只有 cookie，需显式转发 Cookie 头）；
 * 3. 上游状态码与响应体原样回传（403 白名单拒绝 / 404 不存在 / 400 参数错都不翻译）。
 */

import type { FastifyPluginAsync, FastifyRequest } from 'fastify'

import { aiServiceFetch } from '../utils/ai-service-fetch.js'

const UPSTREAM_PROJECTS_PATH = '/api/v1/ai/master/projects'
const PROJECT_PATH_MAX = 512

/** 与 master-runs.ts / master-schedule.ts 同源：cookie 必须显式转给 ai-service 才是有效身份。 */
function buildForwardHeaders(request: FastifyRequest): Record<string, string> {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  const cookie = request.headers.cookie
  if (cookie) headers.cookie = cookie
  return headers
}

export const masterProjectsRoutes: FastifyPluginAsync = async (server) => {
  /** 白名单根内可被总管读取的项目列表（名称 / 路径 / Git / 包 / 计划计数）。 */
  server.get('/projects', async (request, reply) => {
    try {
      const upstream = await aiServiceFetch(request, UPSTREAM_PROJECTS_PATH, {
        method: 'GET',
        headers: buildForwardHeaders(request),
        timeoutMs: 15_000,
      })
      const text = await upstream.text()
      reply.status(upstream.status)
      if (!text) return reply.send({ code: 0, message: 'ok', data: { items: [], roots: [] } })
      try {
        return reply.send(JSON.parse(text))
      } catch {
        return reply.type('text/plain').send(text)
      }
    } catch (err) {
      request.log.warn({ err }, 'master projects list forward failed')
      return reply.status(502).send({ code: 502, message: '项目档案面暂时不可达', data: null })
    }
  })

  /** 单个项目的只读档案（与总管 project_brief 工具同一份摘要）。 */
  server.get('/projects/brief', async (request, reply) => {
    const query = request.query as { projectPath?: unknown }
    const projectPath = typeof query.projectPath === 'string' ? query.projectPath.trim() : ''
    if (!projectPath || projectPath.length > PROJECT_PATH_MAX) {
      return reply
        .status(400)
        .send({ code: 400, message: '请提供合法的项目路径（不超过 512 字）', data: null })
    }
    try {
      const upstream = await aiServiceFetch(
        request,
        `${UPSTREAM_PROJECTS_PATH}/brief?projectPath=${encodeURIComponent(projectPath)}`,
        {
          method: 'GET',
          headers: buildForwardHeaders(request),
          timeoutMs: 15_000,
        },
      )
      const text = await upstream.text()
      reply.status(upstream.status)
      if (!text) return reply.send({ code: 0, message: 'ok', data: null })
      try {
        return reply.send(JSON.parse(text))
      } catch {
        return reply.type('text/plain').send(text)
      }
    } catch (err) {
      request.log.warn({ err }, 'master project brief forward failed')
      return reply.status(502).send({ code: 502, message: '项目档案面暂时不可达', data: null })
    }
  })
}

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管定时任务转发（2026-12-11 立）。
 *
 * 背景：`master_schedule` 建出来的提醒/自动派活只活在 ai-service 的调度器里，
 * Web 控制台要看「我建了哪些、下次什么时候响、撤掉一条」时没有同源入口。
 * 本文件沿 `master-runs.ts` 同一模式补一条**转发腿**：归属过滤、stub 防御、
 * 配额全部留在 ai-service 的 `MasterScheduleTool`（单一真相源），这里只做三件事：
 * 1. 校验任务编号形态，避免把任意路径拼到上游；
 * 2. 透传身份（Bearer 由 aiServiceFetch 透传；Web 只有 cookie，需显式转发 Cookie 头）；
 * 3. 上游状态码与响应体原样回传，不翻译、不吞掉 detail.code。
 */

import type { FastifyPluginAsync, FastifyRequest } from 'fastify'

import { aiServiceFetch } from '../utils/ai-service-fetch.js'

const UPSTREAM_SCHEDULE_PATH = '/api/v1/ai/master/schedule'
/** 调度器 taskId 是 uuid4().hex 或调用方给的短名；只做防拼接的最小校验。 */
const TASK_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/

/** 与 master-runs.ts 同源：cookie 必须显式转给 ai-service 才是有效身份。 */
function buildForwardHeaders(request: FastifyRequest): Record<string, string> {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  const cookie = request.headers.cookie
  if (cookie) headers.cookie = cookie
  return headers
}

export const masterScheduleRoutes: FastifyPluginAsync = async (server) => {
  /**
   * 建一条定时任务（2026-12-11 补）。
   *
   * 此前只能让总管在对话里调工具建；控制台有列表却没入口，属于「能看不能加」。
   * 这里只做三件事：白名单透传字段、校验最小必要项、原样回传上游状态；
   * 语义校验（三选一触发、dispatchTo 与工作流互斥、配额）全在 ai-service 工具层，
   * 不在这一层再抄一份判据。
   */
  server.post('/schedule', async (request, reply) => {
    const raw = (request.body ?? {}) as Record<string, unknown>
    const allowed = [
      'text',
      'title',
      'dailyAt',
      'everyMinutes',
      'at',
      'dispatchTo',
      'task',
      'mode',
      'agents',
      'steps',
      'startNow',
    ]
    const payload: Record<string, unknown> = {}
    for (const key of allowed) {
      const value = raw[key]
      if (value === undefined || value === null) continue
      if (typeof value === 'string' && !value.trim()) continue
      // 空数组等于没给：透传上去会被工具层读成「声明了工作流却一个成员都没有」，
      // 报出与用户意图无关的 SCHEDULE_AGENTS_REQUIRED。
      if (Array.isArray(value) && value.length === 0) continue
      payload[key] = value
    }
    if (typeof payload.text !== 'string') {
      return reply
        .status(400)
        .send({ code: 400, message: '请先写清楚要提醒或派活的内容', data: null })
    }
    const hasTrigger = Boolean(payload.dailyAt || payload.everyMinutes || payload.at)
    if (!hasTrigger) {
      return reply
        .status(400)
        .send({
          code: 400,
          message: '要选一种触发方式：每天几点 / 每隔多久 / 某个时刻一次',
          data: null,
        })
    }
    try {
      const upstream = await aiServiceFetch(request, UPSTREAM_SCHEDULE_PATH, {
        method: 'POST',
        headers: buildForwardHeaders(request),
        body: JSON.stringify(payload),
        timeoutMs: 20_000,
      })
      const text = await upstream.text()
      reply.status(upstream.status)
      if (!text) return reply.send({ code: 0, message: 'ok', data: {} })
      try {
        return reply.send(JSON.parse(text))
      } catch {
        return reply.type('text/plain').send(text)
      }
    } catch (err) {
      request.log.warn({ err }, 'master schedule create forward failed')
      return reply.status(502).send({ code: 502, message: '定时任务面暂时不可达', data: null })
    }
  })

  server.get('/schedule', async (request, reply) => {
    try {
      const upstream = await aiServiceFetch(request, UPSTREAM_SCHEDULE_PATH, {
        method: 'GET',
        headers: buildForwardHeaders(request),
        timeoutMs: 15_000,
      })
      const text = await upstream.text()
      reply.status(upstream.status)
      if (!text)
        return reply.send({ code: 0, message: 'ok', data: { total: 0, count: 0, items: [] } })
      try {
        return reply.send(JSON.parse(text))
      } catch {
        return reply.type('text/plain').send(text)
      }
    } catch (err) {
      request.log.warn({ err }, 'master schedule list forward failed')
      return reply.status(502).send({ code: 502, message: '定时任务面暂时不可达', data: null })
    }
  })

  server.delete('/schedule/:taskId', async (request, reply) => {
    const params = request.params as { taskId?: string }
    const taskId = String(params.taskId ?? '')
    if (!TASK_ID_PATTERN.test(taskId)) {
      return reply.status(400).send({ code: 400, message: '任务编号不合法', data: null })
    }
    try {
      const upstream = await aiServiceFetch(
        request,
        `${UPSTREAM_SCHEDULE_PATH}/${encodeURIComponent(taskId)}`,
        {
          method: 'DELETE',
          headers: buildForwardHeaders(request),
          timeoutMs: 15_000,
        },
      )
      const text = await upstream.text()
      reply.status(upstream.status)
      if (!text) return reply.send({ code: 0, message: 'ok', data: {} })
      try {
        return reply.send(JSON.parse(text))
      } catch {
        return reply.type('text/plain').send(text)
      }
    } catch (err) {
      request.log.warn({ err, taskId }, 'master schedule cancel forward failed')
      return reply.status(502).send({ code: 502, message: '定时任务面暂时不可达', data: null })
    }
  })

  /**
   * 改一条（2026-12-11）：只给要改的字段。
   *
   * 与建一样只做白名单与形态校验；「改成派活还是改成纯提醒」的语义在 ai-service 判。
   * `dispatchTo` 的空串单独放行——它是「把这条改回纯提醒」的显式意图，
   * 其余字段的空串一律当成「没给」。
   */
  server.patch('/schedule/:taskId', async (request, reply) => {
    const params = request.params as { taskId?: string }
    const taskId = String(params.taskId ?? '')
    if (!TASK_ID_PATTERN.test(taskId)) {
      return reply.status(400).send({ code: 400, message: '任务编号不合法', data: null })
    }
    const raw = (request.body ?? {}) as Record<string, unknown>
    const allowed = [
      'text',
      'title',
      'dailyAt',
      'everyMinutes',
      'at',
      'dispatchTo',
      'task',
      'mode',
      'agents',
      'steps',
    ]
    const payload: Record<string, unknown> = {}
    for (const key of allowed) {
      const value = raw[key]
      if (value === undefined || value === null) continue
      if (typeof value === 'string') {
        const trimmed = value.trim()
        if (!trimmed && key !== 'dispatchTo') continue
        payload[key] = key === 'dispatchTo' ? trimmed : value
        continue
      }
      if (Array.isArray(value) && value.length === 0) continue
      payload[key] = value
    }
    if (Object.keys(payload).length === 0) {
      return reply.status(400).send({ code: 400, message: '没有要改的字段', data: null })
    }
    try {
      const upstream = await aiServiceFetch(
        request,
        `${UPSTREAM_SCHEDULE_PATH}/${encodeURIComponent(taskId)}`,
        {
          method: 'PATCH',
          headers: buildForwardHeaders(request),
          body: JSON.stringify(payload),
          timeoutMs: 20_000,
        },
      )
      const text = await upstream.text()
      reply.status(upstream.status)
      if (!text) return reply.send({ code: 0, message: 'ok', data: {} })
      try {
        return reply.send(JSON.parse(text))
      } catch {
        return reply.type('text/plain').send(text)
      }
    } catch (err) {
      request.log.warn({ err, taskId }, 'master schedule update forward failed')
      return reply.status(502).send({ code: 502, message: '定时任务面暂时不可达', data: null })
    }
  })

  /** 立刻试跑一次（2026-12-11）：到点之前先验证这条配置能不能真跑起来。 */
  server.post('/schedule/:taskId/run', async (request, reply) => {
    const params = request.params as { taskId?: string }
    const taskId = String(params.taskId ?? '')
    if (!TASK_ID_PATTERN.test(taskId)) {
      return reply.status(400).send({ code: 400, message: '任务编号不合法', data: null })
    }
    try {
      const upstream = await aiServiceFetch(
        request,
        `${UPSTREAM_SCHEDULE_PATH}/${encodeURIComponent(taskId)}/run`,
        {
          method: 'POST',
          headers: buildForwardHeaders(request),
          // 试跑可能要真跑一次派活，给足时间，别让转发层的 deadline 先掐断。
          timeoutMs: 120_000,
        },
      )
      const text = await upstream.text()
      reply.status(upstream.status)
      if (!text) return reply.send({ code: 0, message: 'ok', data: {} })
      try {
        return reply.send(JSON.parse(text))
      } catch {
        return reply.type('text/plain').send(text)
      }
    } catch (err) {
      request.log.warn({ err, taskId }, 'master schedule run forward failed')
      return reply.status(502).send({ code: 502, message: '定时任务面暂时不可达', data: null })
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

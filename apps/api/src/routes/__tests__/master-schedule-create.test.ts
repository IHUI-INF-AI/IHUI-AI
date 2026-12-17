// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 定时任务「建」转发腿的判据（2026-12-11 立）。
 *
 * 钉住五件事：最小必要项在本地就拒掉（不发上游）、只把工具认识的字段转过去、
 * 触发三选一缺一不可、上游状态码与响应体原样回传、上游连不上时给 502 而不是 500。
 * 只 mock 全局 fetch（aiServiceFetch 的实现面），不连真上游；语义校验（配额、互斥）
 * 归 ai-service 工具层，这里只验「转发面不多做也不少做」。
 */
import Fastify from 'fastify'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { masterScheduleRoutes } from '../master-schedule.js'

interface FetchCall {
  url: string
  init: { method?: string; headers?: Record<string, string>; body?: string }
}

async function buildApp() {
  const app = Fastify()
  await app.register(masterScheduleRoutes, { prefix: '/api/master' })
  return app
}

function stubFetch(calls: FetchCall[], response: Response) {
  vi.stubGlobal('fetch', async (url: string, init: FetchCall['init']) => {
    calls.push({ url, init })
    return response
  })
}

function post(app: Awaited<ReturnType<typeof buildApp>>, payload: unknown) {
  return app.inject({
    method: 'POST',
    url: '/api/master/schedule',
    headers: { cookie: 'auth_token=abc' },
    payload: payload as Record<string, unknown>,
  })
}

describe('POST /api/master/schedule', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('没有 text 就地 400，不打上游', async () => {
    const calls: FetchCall[] = []
    stubFetch(calls, new Response('{}', { status: 200 }))
    const app = await buildApp()
    const res = await post(app, { dailyAt: '09:00' })

    expect(res.statusCode).toBe(400)
    expect(JSON.parse(res.body).message).toContain('要提醒或派活的内容')
    expect(calls).toHaveLength(0)
    await app.close()
  })

  it('三种触发方式一个都没有时就地 400', async () => {
    const calls: FetchCall[] = []
    stubFetch(calls, new Response('{}', { status: 200 }))
    const app = await buildApp()
    const res = await post(app, { text: '看看昨天的复盘' })

    expect(res.statusCode).toBe(400)
    expect(JSON.parse(res.body).message).toContain('触发方式')
    expect(calls).toHaveLength(0)
    await app.close()
  })

  it('只转工具认识的字段，未知键和空串都不进 payload', async () => {
    const calls: FetchCall[] = []
    stubFetch(
      calls,
      new Response(JSON.stringify({ code: 0, data: { taskId: 'task-1' } }), { status: 200 }),
    )
    const app = await buildApp()
    const res = await post(app, {
      text: '  每天看一眼失败复盘  ',
      dailyAt: '09:00',
      title: '',
      dispatchTo: '   ',
      userId: 'should-not-pass',
      steps: [{ agent: 'x' }],
      agents: [],
    })

    expect(res.statusCode).toBe(200)
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url.endsWith('/api/v1/ai/master/schedule')).toBe(true)
    expect(calls[0]!.init.method).toBe('POST')
    const sent = JSON.parse(String(calls[0]!.init.body)) as Record<string, unknown>
    expect(Object.keys(sent).sort()).toEqual(['dailyAt', 'steps', 'text'])
    expect(sent.text).toBe('  每天看一眼失败复盘  ')
    await app.close()
  })

  it('上游的状态码与响应体原样回传（配额满也从 400 出）', async () => {
    const calls: FetchCall[] = []
    stubFetch(
      calls,
      new Response(
        JSON.stringify({
          code: 400,
          message: '定时任务数量已达上限',
          detail: { code: 'SCHEDULE_QUOTA_REACHED' },
        }),
        { status: 400, headers: { 'content-type': 'application/json' } },
      ),
    )
    const app = await buildApp()
    const res = await post(app, { text: '再来一条', everyMinutes: 30 })

    expect(res.statusCode).toBe(400)
    expect(JSON.parse(res.body).detail.code).toBe('SCHEDULE_QUOTA_REACHED')
    expect(calls).toHaveLength(1)
    await app.close()
  })

  it('上游连不上时给 502，不冒 500', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new Error('connect ECONNREFUSED 127.0.0.1:8803')
    })
    const app = await buildApp()
    const res = await post(app, { text: 'x', dailyAt: '09:00' })

    expect(res.statusCode).toBe(502)
    expect(JSON.parse(res.body).message).toContain('暂时不可达')
    await app.close()
  })
})

describe('PATCH /api/master/schedule/:taskId', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('只发改动的字段；dispatchTo 的空串是「改回纯提醒」，必须保留', async () => {
    const calls: FetchCall[] = []
    stubFetch(
      calls,
      new Response(JSON.stringify({ code: 0, data: { taskId: 'task 1' } }), { status: 200 }),
    )
    const app = await buildApp()
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/master/schedule/task-1',
      headers: { cookie: 'auth_token=abc' },
      payload: { text: '  ', dispatchTo: '   ', title: '', everyMinutes: 30, userId: 'nope' },
    })

    expect(res.statusCode).toBe(200)
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url.endsWith('/api/v1/ai/master/schedule/task-1')).toBe(true)
    expect(calls[0]!.init.method).toBe('PATCH')
    const sent = JSON.parse(String(calls[0]!.init.body)) as Record<string, unknown>
    expect(sent).toEqual({ dispatchTo: '', everyMinutes: 30 })
    await app.close()
  })

  it('暂停/恢复的 enabled=false/true 都要透传，不能被当成空值丢掉', async () => {
    const calls: FetchCall[] = []
    vi.stubGlobal('fetch', async (url: string, init: FetchCall['init']) => {
      calls.push({ url, init })
      const sent = JSON.parse(String(init.body)) as { enabled?: boolean }
      return new Response(
        JSON.stringify({ code: 0, data: { updated: { enabled: sent.enabled } } }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      )
    })
    const app = await buildApp()
    for (const enabled of [false, true]) {
      const res = await app.inject({
        method: 'PATCH',
        url: '/api/master/schedule/task-1',
        headers: { cookie: 'auth_token=abc' },
        payload: { enabled },
      })
      expect(res.statusCode).toBe(200)
      const sent = JSON.parse(String(calls.at(-1)!.init.body)) as Record<string, unknown>
      expect(sent).toEqual({ enabled })
    }
    expect(calls).toHaveLength(2)
    await app.close()
  })

  it('一个要改的字段都没有时就地 400，不打上游', async () => {
    const calls: FetchCall[] = []
    stubFetch(calls, new Response('{}', { status: 200 }))
    const app = await buildApp()
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/master/schedule/task-1',
      headers: { cookie: 'auth_token=abc' },
      payload: { text: '   ', title: null },
    })

    expect(res.statusCode).toBe(400)
    expect(JSON.parse(res.body).message).toContain('没有要改的字段')
    expect(calls).toHaveLength(0)
    await app.close()
  })
})

describe('POST /api/master/schedule/:taskId/run', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('转发到 /run，并把执行结果原样回传', async () => {
    const calls: FetchCall[] = []
    stubFetch(
      calls,
      new Response(
        JSON.stringify({ code: 0, data: { taskId: 'task-1', ranAt: '2026-12-11T05:00:00Z' } }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    )
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/master/schedule/task-1/run',
      headers: { cookie: 'auth_token=abc' },
    })

    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body).data.ranAt).toBe('2026-12-11T05:00:00Z')
    expect(calls[0]!.url.endsWith('/api/v1/ai/master/schedule/task-1/run')).toBe(true)
    expect(calls[0]!.init.method).toBe('POST')
    await app.close()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

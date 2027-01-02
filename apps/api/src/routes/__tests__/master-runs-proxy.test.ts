// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管运行控制转发腿的判据（2026-12-09 立）。
 *
 * 钉住四件事：路径拼到 ai-service 的 v1 控制面、身份头（Bearer/cookie）双向透传、
 * 上游状态码与响应体原样回传、以及「未知动作/畸形任务号」在本地就被拒掉。
 * 只 mock 全局 fetch（aiServiceFetch 的实现面），不连真上游。
 */
import Fastify from 'fastify'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { masterRunsRoutes } from '../master-runs.js'

interface FetchCall {
  url: string
  init: { method?: string; headers?: Record<string, string>; body?: string }
}

async function buildApp() {
  const app = Fastify()
  await app.register(masterRunsRoutes, { prefix: '/api/master' })
  return app
}

function stubFetch(calls: FetchCall[], response: Response) {
  vi.stubGlobal('fetch', async (url: string, init: FetchCall['init']) => {
    calls.push({ url, init })
    return response
  })
}

describe('POST /api/master/runs/:runId/:action', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('pause 转发到 v1 控制面，透传 Bearer 与 cookie，原样回传 data', async () => {
    const calls: FetchCall[] = []
    stubFetch(
      calls,
      new Response(JSON.stringify({ code: 0, message: 'ok', data: { outcome: 'paused' } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    )
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/master/runs/run-1/pause',
      headers: { cookie: 'auth_token=abc', authorization: 'Bearer test-token' },
    })

    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body)).toEqual({ code: 0, message: 'ok', data: { outcome: 'paused' } })
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url.endsWith('/api/v1/ai/master/runs/run-1/pause')).toBe(true)
    expect(calls[0]!.init.method).toBe('POST')
    expect(calls[0]!.init.headers?.cookie).toBe('auth_token=abc')
    expect(calls[0]!.init.headers?.Authorization).toBe('Bearer test-token')
    await app.close()
  })

  it('talk 把 message 原样带到上游', async () => {
    const calls: FetchCall[] = []
    stubFetch(
      calls,
      new Response(JSON.stringify({ code: 0, data: { outcome: 'steered' } }), { status: 200 }),
    )
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/master/runs/run-2/talk',
      headers: { authorization: 'Bearer test-token' },
      payload: { message: '别用旧方案，改走缓存层' },
    })

    expect(res.statusCode).toBe(200)
    expect(calls[0]!.url.endsWith('/api/v1/ai/master/runs/run-2/talk')).toBe(true)
    expect(JSON.parse(calls[0]!.init.body ?? '{}')).toEqual({ message: '别用旧方案，改走缓存层' })
    await app.close()
  })

  it('上游 401 原样回传（鉴权只在 ai-service 判，本层不复刻）', async () => {
    const calls: FetchCall[] = []
    stubFetch(
      calls,
      new Response(JSON.stringify({ code: 401, message: '请先登录' }), { status: 401 }),
    )
    const app = await buildApp()
    const res = await app.inject({ method: 'POST', url: '/api/master/runs/run-3/stop' })

    expect(res.statusCode).toBe(401)
    expect(JSON.parse(res.body).message).toBe('请先登录')
    await app.close()
  })

  it('未知动作 404、畸形任务号 400，且都不打上游', async () => {
    const calls: FetchCall[] = []
    stubFetch(calls, new Response('{}', { status: 200 }))
    const app = await buildApp()

    const unknown = await app.inject({ method: 'POST', url: '/api/master/runs/run-4/explode' })
    expect(unknown.statusCode).toBe(404)

    const badId = await app.inject({
      method: 'POST',
      url: `/api/master/runs/${encodeURIComponent('../etc')}/pause`,
    })
    expect(badId.statusCode).toBe(400)

    expect(calls).toHaveLength(0)
    await app.close()
  })

  it('cancel 走 run_cancel 同一条硬取消控制面', async () => {
    const calls: FetchCall[] = []
    stubFetch(
      calls,
      new Response(JSON.stringify({ code: 0, message: 'ok', data: { outcome: 'canceled' } }), {
        status: 200,
      }),
    )
    const app = await buildApp()
    const res = await app.inject({ method: 'POST', url: '/api/master/runs/run-6/cancel' })

    expect(res.statusCode).toBe(200)
    expect(calls[0]!.url.endsWith('/api/v1/ai/master/runs/run-6/cancel')).toBe(true)
    expect(calls[0]!.init.body).toBeUndefined()
    await app.close()
  })

  it('dispatch 只收单智能体目标并透传到 /runs/dispatch', async () => {
    const calls: FetchCall[] = []
    stubFetch(
      calls,
      new Response(JSON.stringify({ code: 0, message: 'ok', data: { runId: 'run-7', status: 'queued' } }), {
        status: 200,
      }),
    )
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/master/runs/dispatch',
      headers: { authorization: 'Bearer test-token' },
      payload: { definitionId: '11111111-1111-4111-8111-111111111111', goal: '整理本周巡检结论' },
    })

    expect(res.statusCode).toBe(200)
    expect(calls[0]!.url.endsWith('/api/v1/ai/master/runs/dispatch')).toBe(true)
    expect(JSON.parse(calls[0]!.init.body ?? '{}')).toEqual({
      definitionId: '11111111-1111-4111-8111-111111111111',
      goal: '整理本周巡检结论',
    })
    await app.close()
  })

  it('dispatch 空白目标 400 且不打上游', async () => {
    const calls: FetchCall[] = []
    stubFetch(calls, new Response('{}', { status: 200 }))
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/master/runs/dispatch',
      payload: { goal: '   ' },
    })

    expect(res.statusCode).toBe(400)
    expect(calls).toHaveLength(0)
    await app.close()
  })

  it('retry 原样重试不传 body，换人重跑只透传 trim 后的 reassignTo', async () => {
    const calls: FetchCall[] = []
    vi.stubGlobal('fetch', async (url: string, init: FetchCall['init']) => {
      calls.push({ url, init })
      return new Response(
        JSON.stringify({ code: 0, message: 'ok', data: { outcome: 'requeued' } }),
        { status: 200 },
      )
    })
    const app = await buildApp()
    const plain = await app.inject({ method: 'POST', url: '/api/master/runs/run-9/retry' })
    expect(plain.statusCode).toBe(200)
    expect(calls[0]!.url.endsWith('/api/v1/ai/master/runs/run-9/retry')).toBe(true)
    expect(calls[0]!.init.body).toBeUndefined()

    const reassigned = await app.inject({
      method: 'POST',
      url: '/api/master/runs/run-9/retry',
      payload: { reassignTo: '  分析员  ', extra: 'ignored' },
    })
    expect(reassigned.statusCode).toBe(200)
    expect(JSON.parse(calls[1]!.init.body ?? '{}')).toEqual({ reassignTo: '分析员' })
    await app.close()
  })

  it('retry 的 reassignTo 空白或超长时 400 且不打上游', async () => {
    const calls: FetchCall[] = []
    stubFetch(calls, new Response('{}', { status: 200 }))
    const app = await buildApp()
    const blank = await app.inject({
      method: 'POST',
      url: '/api/master/runs/run-9/retry',
      payload: { reassignTo: '   ' },
    })
    expect(blank.statusCode).toBe(400)
    const tooLong = await app.inject({
      method: 'POST',
      url: '/api/master/runs/run-9/retry',
      payload: { reassignTo: 'a'.repeat(129) },
    })
    expect(tooLong.statusCode).toBe(400)
    expect(calls).toHaveLength(0)
    await app.close()
  })

  it('上游不可达时返回 502 而不是挂住', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('fetch failed')
    })
    const app = await buildApp()
    const res = await app.inject({ method: 'POST', url: '/api/master/runs/run-5/resume' })

    expect(res.statusCode).toBe(502)
    expect(JSON.parse(res.body).message).toContain('不可达')
    await app.close()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

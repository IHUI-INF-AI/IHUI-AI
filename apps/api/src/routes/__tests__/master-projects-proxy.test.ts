// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 总管项目档案转发腿判据（2026-12-19）。
 *
 * 钉住四件事：路径拼到 ai-service 的 v1 项目面、身份头（cookie）透传、
 * 上游状态码与响应体原样回传、空白/超长 projectPath 在本地就被拒掉。
 * 只 mock 全局 fetch（aiServiceFetch 的实现面），不连真上游。
 */
import Fastify from 'fastify'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { masterProjectsRoutes } from '../master-projects.js'

interface FetchCall {
  url: string
  init: { method?: string; headers?: Record<string, string>; body?: string }
}

async function buildApp() {
  const app = Fastify()
  await app.register(masterProjectsRoutes, { prefix: '/api/master' })
  return app
}

function stubFetch(calls: FetchCall[], response: Response) {
  vi.stubGlobal('fetch', async (url: string, init: FetchCall['init']) => {
    calls.push({ url, init })
    return response
  })
}

describe('GET /api/master/projects', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('列出项目转发到 v1 项目面，透传 cookie 原样回传 data', async () => {
    const calls: FetchCall[] = []
    stubFetch(
      calls,
      new Response(
        JSON.stringify({
          code: 0,
          message: 'ok',
          data: { items: [{ name: 'demo', path: '/srv/demo' }], roots: ['/srv'], truncated: false },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    )
    const app = await buildApp()
    const res = await app.inject({
      method: 'GET',
      url: '/api/master/projects',
      headers: { cookie: 'auth_token=abc' },
    })

    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body).data.items[0].name).toBe('demo')
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url.endsWith('/api/v1/ai/master/projects')).toBe(true)
    expect(calls[0]!.init.method).toBe('GET')
    expect(calls[0]!.init.headers?.cookie).toBe('auth_token=abc')
    await app.close()
  })

  it('上游 403 白名单拒绝原样回传，不翻译状态码', async () => {
    const calls: FetchCall[] = []
    stubFetch(
      calls,
      new Response(
        JSON.stringify({ detail: { code: 'MEMORY_PROJECT_FORBIDDEN', message: '拒绝' } }),
        { status: 403, headers: { 'content-type': 'application/json' } },
      ),
    )
    const app = await buildApp()
    const res = await app.inject({
      method: 'GET',
      url: '/api/master/projects/brief?projectPath=%2Fetc',
    })

    expect(res.statusCode).toBe(403)
    expect(JSON.parse(res.body).detail.code).toBe('MEMORY_PROJECT_FORBIDDEN')
    expect(calls[0]!.url).toContain(
      `/api/v1/ai/master/projects/brief?projectPath=${encodeURIComponent('/etc')}`,
    )
    await app.close()
  })

  it('缺 projectPath 或不合法时本地 400，不打上游', async () => {
    const calls: FetchCall[] = []
    stubFetch(calls, new Response('{}', { status: 200 }))
    const app = await buildApp()

    const blank = await app.inject({
      method: 'GET',
      url: '/api/master/projects/brief?projectPath=%20',
    })
    const tooLong = await app.inject({
      method: 'GET',
      url: `/api/master/projects/brief?projectPath=${'a'.repeat(513)}`,
    })

    expect(blank.statusCode).toBe(400)
    expect(tooLong.statusCode).toBe(400)
    expect(calls).toHaveLength(0)
    await app.close()
  })

  it('上游不可达时回 502 而不是空数据装成功', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new Error('connect ECONNREFUSED')
    })
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/master/projects' })

    expect(res.statusCode).toBe(502)
    expect(JSON.parse(res.body).message).toContain('不可达')
    await app.close()
  })
})

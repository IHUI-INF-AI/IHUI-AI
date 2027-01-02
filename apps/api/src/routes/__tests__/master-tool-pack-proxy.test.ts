// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管工具包转发腿（2027-01-02 Y1-Q4-01）：白名单字段、参数校验、身份透传与 502 降级。
 * 执行与角色门槛都在 ai-service，本层不复刻第二套目录。
 */
import Fastify from 'fastify'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { masterToolPackRoutes } from '../master-tool-pack.js'

interface FetchCall {
  url: string
  init: { method?: string; headers?: Record<string, string>; body?: string }
}

async function buildApp() {
  const app = Fastify()
  await app.register(masterToolPackRoutes, { prefix: '/api/master' })
  return app
}

function stubFetch(calls: FetchCall[], response: Response) {
  vi.stubGlobal('fetch', async (url: string, init: FetchCall['init']) => {
    calls.push({ url, init })
    return response
  })
}

describe('POST /api/master/tool-pack', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('只把白名单字段转发到 v1 工具包面，保留身份头与上游状态', async () => {
    const calls: FetchCall[] = []
    stubFetch(
      calls,
      new Response(
        JSON.stringify({ code: 0, message: 'ok', data: { packs: { code: { count: 1 } } } }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      ),
    )
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/master/tool-pack',
      headers: { cookie: 'auth_token=abc', authorization: 'Bearer token-1' },
      payload: {
        action: ' list ',
        pack: ' code ',
        query: ' 命令 ',
        tool: ' run_command ',
        arguments: { command: 'pwd' },
        limit: 999,
        sessionId: ' s-1 ',
        masterSessionId: 'm-1',
        userId: 'forged',
        extra: 'drop-me',
      },
    })

    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body).data.packs.code.count).toBe(1)
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url.endsWith('/api/v1/ai/master/tool-pack')).toBe(true)
    expect(calls[0]!.init.method).toBe('POST')
    expect(calls[0]!.init.headers?.cookie).toBe('auth_token=abc')
    expect(calls[0]!.init.headers?.Authorization).toBe('Bearer token-1')
    expect(JSON.parse(calls[0]!.init.body ?? '{}')).toEqual({
      action: 'list',
      pack: 'code',
      query: '命令',
      tool: 'run_command',
      arguments: { command: 'pwd' },
      limit: 100,
      sessionId: 's-1',
      masterSessionId: 'm-1',
    })
    await app.close()
  })

  it.each([
    [{ action: 'explode' }, '未知 action'],
    [{ action: 'search', query: 123 }, 'query 非字符串'],
    [{ action: 'call', arguments: [1, 2] }, 'arguments 为数组'],
    [{ action: 'call', arguments: 'not-json-but-string-is-allowed' }, null],
    [{ action: 'list', limit: '10' }, 'limit 非数字'],
    [{ action: 'list', pack: 'x'.repeat(65) }, 'pack 超长'],
  ])('参数校验 %#：%s', async (payload, label) => {
    const calls: FetchCall[] = []
    stubFetch(calls, new Response('{}', { status: 200 }))
    const app = await buildApp()
    const res = await app.inject({ method: 'POST', url: '/api/master/tool-pack', payload })
    if (label === null) {
      expect(res.statusCode).toBe(200)
      expect(JSON.parse(calls[0]!.init.body ?? '{}').arguments).toBe(
        'not-json-but-string-is-allowed',
      )
    } else {
      expect(res.statusCode).toBe(400)
      expect(calls).toHaveLength(0)
    }
    await app.close()
  })

  it('上游 4xx/5xx 状态码与 JSON 体原样回传', async () => {
    const calls: FetchCall[] = []
    stubFetch(
      calls,
      new Response(
        JSON.stringify({ detail: { code: 'TOOL_PACK_TOOL_NOT_FOUND', message: '工具不存在' } }),
        { status: 404, headers: { 'content-type': 'application/json' } },
      ),
    )
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/master/tool-pack',
      payload: { action: 'schema', tool: 'missing' },
    })
    expect(res.statusCode).toBe(404)
    expect(JSON.parse(res.body).detail.code).toBe('TOOL_PACK_TOOL_NOT_FOUND')
    await app.close()
  })

  it('上游不可达时返回 502 与中文说明', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('fetch failed')
    })
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/master/tool-pack',
      payload: { action: 'list' },
    })
    expect(res.statusCode).toBe(502)
    expect(JSON.parse(res.body).message).toContain('不可达')
    await app.close()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

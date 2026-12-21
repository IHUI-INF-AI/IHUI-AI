// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import Fastify from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const spies = vi.hoisted(() => ({
  candidates: vi.fn(),
  systemOneUrl: vi.fn(),
  call: vi.fn(),
}))

vi.mock('../src/plugins/api-key-auth.js', () => ({
  requireApiKeyAuth: async (
    request: { headers: Record<string, unknown>; apiKey?: unknown },
    reply: { status: (n: number) => { send: (b: unknown) => unknown } },
  ) => {
    if (!request.headers['x-test-key']) {
      return reply.status(401).send({ code: 401, error: 'unauthorized', message: '需要 API Key' })
    }
    request.apiKey = {
      id: 'key-1',
      userId: 'user-1',
      key: 'sk-test',
      allowedModels: request.headers['x-held'] === '1' ? ['other-model'] : null,
    }
  },
}))
vi.mock('../src/services/relay-channel-router.js', () => ({
  selectChannelCandidates: spies.candidates,
}))
vi.mock('../src/services/relay-magpie-admin-providers.js', () => ({
  getProviderSystemOneUrl: spies.systemOneUrl,
}))
vi.mock('../src/services/relay-systemone.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, callSystemOne: spies.call }
})

import { SystemOneError } from '../src/services/relay-systemone.js'
import { v1SystemOneRoutes } from '../src/routes/v1-systemone.js'

describe('System One 路由（真实 Fastify 注入）', () => {
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    await server.register(v1SystemOneRoutes)
    await server.ready()
  })
  afterAll(async () => {
    await server.close()
  })
  beforeEach(() => {
    spies.candidates.mockReset()
    spies.systemOneUrl.mockReset()
    spies.call.mockReset()
  })

  const headers = { 'x-test-key': '1' }

  it('鉴权与参数校验：无 Key 401、缺 model 400、Key 受限 403、无渠道 404', async () => {
    const noKey = await server.inject({
      method: 'POST',
      url: '/v1/systemone',
      payload: { model: 'qwen-decision', state: {} },
    })
    expect(noKey.statusCode).toBe(401)

    const missing = await server.inject({
      method: 'POST',
      url: '/v1/decisions',
      headers,
      payload: { state: {} },
    })
    expect(missing.statusCode).toBe(400)
    expect(missing.json().errorCode).toBe('model_required')

    const held = await server.inject({
      method: 'POST',
      url: '/v1/systemone',
      headers: { ...headers, 'x-held': '1' },
      payload: { model: 'qwen-decision', state: {} },
    })
    expect(held.statusCode).toBe(403)
    expect(held.json().errorCode).toBe('gateway_key_held')

    spies.candidates.mockResolvedValueOnce([])
    const none = await server.inject({
      method: 'POST',
      url: '/v1/systemone',
      headers,
      payload: { model: 'qwen-decision', state: {} },
    })
    expect(none.statusCode).toBe(404)
    expect(none.json().errorCode).toBe('model_not_found')
    expect(spies.candidates).toHaveBeenCalledWith('qwen-decision', 'user-1', 'key-1', 3)
  })

  it('候选失败自动切换并改写上游模型名，成功返回 JSON 且 no-store', async () => {
    spies.candidates.mockResolvedValueOnce([
      {
        keyPoolId: 'k1',
        apiKey: 'sk-a',
        baseUrl: 'https://a.example/v1',
        providerCode: 'provider-a',
        upstreamModel: 'decision-model',
      },
      {
        keyPoolId: 'k2',
        apiKey: 'sk-b',
        baseUrl: 'https://b.example/v1',
        providerCode: 'provider-b',
        upstreamModel: 'provider-b/decision-model',
      },
    ])
    spies.systemOneUrl
      .mockResolvedValueOnce('')
      .mockResolvedValueOnce('https://b.example/v1/decisions')
    spies.call
      .mockRejectedValueOnce(new SystemOneError('上游 401', 502, 'systemone_upstream_failed'))
      .mockResolvedValueOnce({ answers: { intent: '退款' } })

    const res = await server.inject({
      method: 'POST',
      url: '/v1/systemone',
      headers,
      payload: {
        model: 'qwen-decision',
        state: { text: '我要退款' },
        questions: { intent: '是否退款' },
        images: ['https://example.com/a.png'],
      },
    })
    expect(res.statusCode).toBe(200)
    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.json()).toEqual({ answers: { intent: '退款' } })
    expect(spies.call).toHaveBeenCalledTimes(2)
    expect(spies.call.mock.calls[0][0]).toMatchObject({
      url: 'https://a.example/systemone',
      apiKey: 'sk-a',
      body: { model: 'decision-model', state: { text: '我要退款' } },
    })
    expect(spies.call.mock.calls[1][0]).toMatchObject({
      url: 'https://b.example/v1/decisions',
      apiKey: 'sk-b',
      body: { model: 'provider-b/decision-model' },
    })
  })

  it('全部候选失败透传最后一次 System One 错误码', async () => {
    spies.candidates.mockResolvedValueOnce([
      {
        keyPoolId: 'k1',
        apiKey: 'sk-a',
        baseUrl: 'https://a.example/v1',
        providerCode: 'provider-a',
        upstreamModel: 'decision-model',
      },
    ])
    spies.systemOneUrl.mockResolvedValueOnce('')
    spies.call.mockRejectedValueOnce(
      new SystemOneError('上游 500', 502, 'systemone_upstream_failed'),
    )
    const res = await server.inject({
      method: 'POST',
      url: '/v1/systemone',
      headers,
      payload: { model: 'qwen-decision', state: {} },
    })
    expect(res.statusCode).toBe(502)
    expect(res.json().errorCode).toBe('systemone_upstream_failed')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

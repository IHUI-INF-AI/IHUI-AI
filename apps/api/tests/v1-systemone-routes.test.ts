// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import Fastify from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const spies = vi.hoisted(() => ({
  candidates: vi.fn(),
  recordCall: vi.fn(),
  recordChannel: vi.fn(),
  decisionGroups: vi.fn(),
  systemOneUrl: vi.fn(),
  firstDecision: vi.fn(),
  call: vi.fn(),
  callDecisions: vi.fn(),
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
  recordChannelResult: spies.recordChannel,
}))
vi.mock('../src/services/relay-billing-service.js', () => ({
  recordCall: spies.recordCall,
}))
vi.mock('../src/services/relay-routing-group.js', () => ({
  parseRoutingGroupModel: (model: string) =>
    typeof model === 'string' && model.startsWith('group/') ? model.slice(6) : null,
  resolveDecisionRoutingGroup: spies.decisionGroups,
}))
vi.mock('../src/services/relay-magpie-admin-providers.js', () => ({
  getProviderSystemOneUrl: spies.systemOneUrl,
  getProviderFirstDecisionModel: spies.firstDecision,
}))
vi.mock('../src/services/relay-systemone.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, callSystemOne: spies.call, callOpenAIDecisions: spies.callDecisions }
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
    spies.candidates.mockResolvedValue([])
    spies.recordCall.mockReset()
    spies.recordCall.mockResolvedValue({ logId: 'log-1' })
    spies.recordChannel.mockReset()
    spies.recordChannel.mockResolvedValue(undefined)
    spies.decisionGroups.mockReset()
    spies.decisionGroups.mockResolvedValue(null)
    spies.systemOneUrl.mockReset()
    spies.call.mockReset()
    spies.callDecisions.mockReset()
    spies.firstDecision.mockReset()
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
        upstreamModel: 'provider-b/decision-model-preview',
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
    expect(spies.call.mock.calls[0]![0]).toMatchObject({
      url: 'https://a.example/v1/systemone',
      apiKey: 'sk-a',
      body: { model: 'decision-model', state: { text: '我要退款' } },
    })
    expect(spies.call.mock.calls[1]![0]).toMatchObject({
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

  it('OpenAI Decisions 请求命中决策模型：转 System One 并还原 Decisions 形状与 token', async () => {
    spies.candidates.mockResolvedValueOnce([
      {
        keyPoolId: 'k1',
        apiKey: 'sk-a',
        baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
        providerCode: 'provider-a',
        upstreamModel: 'decision-model',
      },
    ])
    spies.systemOneUrl.mockResolvedValueOnce('')
    spies.call.mockResolvedValueOnce({
      answers: { damaged: { probability: 0.82 }, level: { score: 2 } },
      usage: { input_tokens: 12, output_tokens: 3 },
    })
    const res = await server.inject({
      method: 'POST',
      url: '/v1/decisions',
      headers,
      payload: {
        model: 'qwen-decision',
        input: 'The parcel arrived torn open.',
        questions: [
          { type: 'predicate', name: 'damaged', instructions: 'Was it damaged?' },
          { type: 'score', name: 'level', levels: [{ value: 3 }, { value: 1 }, { value: 2 }] },
        ],
      },
    })
    expect(res.statusCode).toBe(200)
    expect(spies.call.mock.calls[0]![0]).toMatchObject({
      url: 'https://dashscope.aliyuncs.com/compatible-mode/v1/systemone',
      body: {
        model: 'decision-model',
        state: 'The parcel arrived torn open.',
        questions: {
          damaged: { type: 'noul', instructions: 'Was it damaged?' },
          level: { type: 'criteria', criteria: [{ value: 1 }, { value: 2 }, { value: 3 }] },
        },
      },
    })
    // 结果按问题原顺序还原成 Decisions 形状并带 token
    expect(res.json()).toEqual({
      object: 'decisions',
      model: 'decision-model',
      decisions: [
        { type: 'predicate', name: 'damaged', probability: 0.82 },
        { type: 'score', name: 'level', score: 2 },
      ],
      usage: { input_tokens: 12, output_tokens: 3 },
    })
    expect(spies.call).toHaveBeenCalledTimes(1)
  })

  it('OpenAI Decisions 请求命中 OpenAI 模型：原样直通并改写上游模型名；非支持 Provider 返回 400', async () => {
    spies.candidates.mockResolvedValueOnce([
      {
        keyPoolId: 'k1',
        apiKey: 'sk-openai',
        baseUrl: 'https://api.openai.com/v1',
        providerCode: 'openai',
        upstreamModel: 'gpt-6-luna',
      },
    ])
    spies.systemOneUrl.mockResolvedValueOnce('')
    spies.callDecisions.mockResolvedValueOnce({ object: 'decisions', decisions: [] })
    const ok = await server.inject({
      method: 'POST',
      url: '/v1/decisions',
      headers,
      payload: {
        model: 'gpt-6-luna',
        input: 'hello',
        questions: [{ type: 'predicate', name: 'ok' }],
      },
    })
    expect(ok.statusCode).toBe(200)
    expect(spies.callDecisions.mock.calls[0]![0]).toMatchObject({
      url: 'https://api.openai.com/v1/decisions',
      apiKey: 'sk-openai',
      body: { model: 'gpt-6-luna', input: 'hello' },
    })

    spies.candidates.mockResolvedValueOnce([
      {
        keyPoolId: 'k2',
        apiKey: 'sk-x',
        baseUrl: 'https://a.example/v1',
        providerCode: 'provider-a',
        upstreamModel: 'gpt-6-luna',
      },
    ])
    spies.systemOneUrl.mockResolvedValueOnce('')
    const bad = await server.inject({
      method: 'POST',
      url: '/v1/decisions',
      headers,
      payload: {
        model: 'openai/gpt-6-luna',
        input: 'hello',
        questions: [{ type: 'predicate', name: 'ok' }],
      },
    })
    expect(bad.statusCode).toBe(400)
    expect(bad.json().errorCode).toBe('decisions_provider_unsupported')
  })

  it('裸 Provider id 自动选第一个决策模型，且受限 Key 仍按原请求名拦截', async () => {
    spies.firstDecision.mockResolvedValueOnce('office/decision-model')
    spies.candidates.mockResolvedValueOnce([
      {
        keyPoolId: 'k1',
        apiKey: 'sk-office',
        baseUrl: 'http://192.168.1.20:3425/v1',
        providerCode: 'office',
        upstreamModel: 'office/decision-model',
      },
    ])
    spies.systemOneUrl.mockResolvedValueOnce('')
    spies.call.mockResolvedValueOnce({ answers: { intent: 'ok' } })
    const ok = await server.inject({
      method: 'POST',
      url: '/v1/systemone',
      headers,
      payload: { model: 'office', state: { text: 'hi' }, questions: { intent: 'ok?' } },
    })
    expect(ok.statusCode).toBe(200)
    expect(spies.firstDecision).toHaveBeenCalledWith('office')
    expect(spies.candidates).toHaveBeenCalledWith('office/decision-model', 'user-1', 'key-1', 3)
    expect(spies.call.mock.calls[0]![0]!.body.model).toBe('office/decision-model')

    const held = await server.inject({
      method: 'POST',
      url: '/v1/systemone',
      headers: { ...headers, 'x-held': '1' },
      payload: { model: 'office', state: {}, questions: { intent: 'ok?' } },
    })
    expect(held.statusCode).toBe(403)
    expect(held.json().errorCode).toBe('gateway_key_held')

    // Decisions 形状同样走裸 Provider id 解析
    spies.firstDecision.mockResolvedValueOnce('office/decision-model')
    spies.candidates.mockResolvedValueOnce([
      {
        keyPoolId: 'k1',
        apiKey: 'sk-office',
        baseUrl: 'http://192.168.1.20:3425/v1',
        providerCode: 'office',
        upstreamModel: 'office/decision-model',
      },
    ])
    spies.systemOneUrl.mockResolvedValueOnce('')
    spies.call.mockResolvedValueOnce({ answers: { ok: true } })
    const dec = await server.inject({
      method: 'POST',
      url: '/v1/decisions',
      headers,
      payload: {
        model: 'office',
        input: 'hi',
        questions: [{ type: 'predicate', name: 'ok' }],
      },
    })
    expect(dec.statusCode).toBe(200)
    expect(spies.call.mock.calls[1]![0]!.body.model).toBe('office/decision-model')
  })

  it('/v1/systemone 走仅 Decisions API 提供的模型：转换为 Decisions 请求并转回 System One 回答；远端 magpie 走兄弟 /decisions', async () => {
    spies.candidates.mockResolvedValueOnce([
      {
        keyPoolId: 'k-openai',
        apiKey: 'sk-openai',
        baseUrl: 'https://api.openai.com/v1',
        providerCode: 'openai',
        upstreamModel: 'gpt-6-luna',
      },
    ])
    spies.systemOneUrl.mockResolvedValueOnce('')
    spies.callDecisions.mockResolvedValueOnce({
      object: 'decisions',
      decisions: [
        { type: 'predicate', name: 'damaged', probability: 0.7 },
        { type: 'choice', name: 'severity', choice: 'high' },
      ],
      usage: { input_tokens: 5, output_tokens: 2 },
    })
    const res = await server.inject({
      method: 'POST',
      url: '/v1/systemone',
      headers,
      payload: {
        model: 'gpt-6-luna',
        state: { messages: [{ role: 'user', content: '包裹破了' }] },
        questions: {
          damaged: { type: 'noul', instructions: '是否破损？' },
          severity: { type: 'criteria', criteria: ['low', 'high'] },
        },
      },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({
      answers: {
        damaged: { probability: 0.7 },
        severity: { choice: 'high' },
      },
      usage: { input_tokens: 5, output_tokens: 2 },
    })
    expect(spies.call).not.toHaveBeenCalled()
    const call = spies.callDecisions.mock.calls[0]![0]
    expect(call.url).toBe('https://api.openai.com/v1/decisions')
    expect(call.body).toEqual({
      model: 'gpt-6-luna',
      input: [{ role: 'user', content: '包裹破了' }],
      questions: [
        { type: 'predicate', name: 'damaged', instructions: '是否破损？' },
        { type: 'choice', name: 'severity', values: ['low', 'high'] },
      ],
    })

    // System One 形状的请求打到 /v1/decisions 也按 System One 回答；远端 magpie 用 systemOneUrl 的兄弟 /decisions。
    spies.candidates.mockResolvedValueOnce([
      {
        keyPoolId: 'k-remote',
        apiKey: 'sk-remote',
        baseUrl: 'http://192.168.1.20:3425/v1',
        providerCode: 'office',
        upstreamModel: 'office/gpt-6-luna',
      },
    ])
    spies.systemOneUrl.mockResolvedValueOnce('http://192.168.1.20:3425/v1/systemone')
    spies.callDecisions.mockResolvedValueOnce({
      object: 'decisions',
      decisions: [{ type: 'predicate', name: 'ok', probability: 1 }],
    })
    const remote = await server.inject({
      method: 'POST',
      url: '/v1/decisions',
      headers,
      payload: {
        model: 'office/gpt-6-luna',
        input: 'hi',
        questions: [{ type: 'predicate', name: 'ok' }],
      },
    })
    expect(remote.statusCode).toBe(200)
    expect(spies.callDecisions.mock.calls[1]![0]!.url).toBe(
      'http://192.168.1.20:3425/v1/decisions',
    )
  })

  it('仅决策模型路由组：group/<slug> / 组展示名按 priority 逐成员逐 Key 尝试并自动切换', async () => {
    const group = {
      slug: 'triage',
      strategy: 'order',
      members: [
        { model: 'office/decision-model', weight: 1, priority: 0 },
        { model: 'office/decision-model-preview', weight: 1, priority: 1 },
      ],
    }
    spies.decisionGroups.mockResolvedValue(group)
    spies.candidates
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          keyPoolId: 'k1',
          apiKey: 'sk-a',
          baseUrl: 'https://a.example/v1',
          providerCode: 'provider-a',
          upstreamModel: 'papercup/decision-model-preview',
        },
        {
          keyPoolId: 'k2',
          apiKey: 'sk-b',
          baseUrl: 'https://b.example/v1',
          providerCode: 'provider-b',
          upstreamModel: 'decision-model-preview',
        },
      ])
    spies.systemOneUrl
      .mockResolvedValueOnce('https://a.example/v1/systemone')
      .mockResolvedValueOnce('https://b.example/v1/systemone')
    spies.call
      .mockRejectedValueOnce(new SystemOneError('上游 429', 502, 'systemone_upstream_failed'))
      .mockResolvedValueOnce({
        answers: { intent: '退款' },
        usage: { input_tokens: 4, output_tokens: 2, total_tokens: 6 },
      })

    const res = await server.inject({
      method: 'POST',
      url: '/v1/systemone',
      headers,
      payload: { model: 'group/triage', state: { text: '我要退款' }, questions: { intent: '?' } },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({
      answers: { intent: '退款' },
      usage: { input_tokens: 4, output_tokens: 2, total_tokens: 6 },
    })
    expect(spies.decisionGroups).toHaveBeenCalledWith('group/triage')
    expect(spies.candidates.mock.calls).toEqual([
      ['office/decision-model', 'user-1', 'key-1', Number.MAX_SAFE_INTEGER],
      ['office/decision-model-preview', 'user-1', 'key-1', Number.MAX_SAFE_INTEGER],
    ])
    expect(spies.call).toHaveBeenCalledTimes(2)
    expect(spies.call.mock.calls[0]![0]).toMatchObject({
      url: 'https://a.example/v1/systemone',
      apiKey: 'sk-a',
      body: { model: 'papercup/decision-model' },
    })
    expect(spies.call.mock.calls[1]![0]).toMatchObject({
      url: 'https://b.example/v1/systemone',
      apiKey: 'sk-b',
      body: { model: 'decision-model' },
    })
    // 失败 Key 记入渠道熔断（休息），成功后也会回报；4xx 参数错误不会冤枉 Key。
    expect(spies.recordChannel.mock.calls).toEqual([
      ['k1', false, expect.any(Number)],
      ['k2', true, expect.any(Number)],
    ])
    // 每次尝试都进调用账本：失败零计费、成功按 usage 计 token。
    expect(spies.recordCall.mock.calls[0]![0]).toMatchObject({
      apiKeyId: 'key-1',
      userId: 'user-1',
      model: 'papercup/decision-model',
      prompt: '',
      response: null,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      status: 'error',
      providerCode: 'provider-a',
      keyPoolId: 'k1',
      httpStatus: 502,
      metadata: {
        systemone: true,
        systemone_endpoint: 'systemone',
        requested_model: 'group/triage',
        group_member: 'office/decision-model-preview',
        error_code: 'systemone_upstream_failed',
      },
    })
    expect(spies.recordCall.mock.calls[1]![0]).toMatchObject({
      model: 'decision-model',
      promptTokens: 4,
      completionTokens: 2,
      totalTokens: 6,
      status: 'success',
      errorMessage: null,
      providerCode: 'provider-b',
      keyPoolId: 'k2',
      httpStatus: 200,
      metadata: {
        systemone: true,
        systemone_endpoint: 'systemone',
        requested_model: 'group/triage',
        upstream_model: 'decision-model',
        group_member: 'office/decision-model-preview',
      },
    })

    // 组展示名/id 作为 model 时：先试普通渠道，无候选再按组解析；/v1/decisions 同样支持。
    spies.decisionGroups.mockResolvedValueOnce(group)
    spies.candidates
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          keyPoolId: 'k3',
          apiKey: 'sk-c',
          baseUrl: 'https://c.example/v1',
          providerCode: 'provider-c',
          upstreamModel: 'office/decision-model',
        },
      ])
    spies.systemOneUrl.mockResolvedValueOnce('https://c.example/v1/systemone')
    spies.call.mockResolvedValueOnce({
      answers: { damaged: { probability: 0.9 } },
      usage: { input_tokens: 3, output_tokens: 1 },
    })
    const dec = await server.inject({
      method: 'POST',
      url: '/v1/decisions',
      headers,
      payload: {
        model: '智能分诊组',
        input: '包裹破了',
        questions: [{ type: 'predicate', name: 'damaged' }],
      },
    })
    expect(dec.statusCode).toBe(200)
    expect(dec.json()).toMatchObject({
      object: 'decisions',
      decisions: [{ type: 'predicate', name: 'damaged', probability: 0.9 }],
    })
    expect(spies.decisionGroups).toHaveBeenLastCalledWith('智能分诊组')
    expect(spies.recordCall.mock.calls[2]![0]).toMatchObject({
      model: 'office/decision-model',
      promptTokens: 3,
      completionTokens: 1,
      totalTokens: 4,
      status: 'success',
      httpStatus: 200,
      metadata: {
        systemone: true,
        systemone_endpoint: 'decisions',
        requested_model: '智能分诊组',
        upstream_model: 'office/decision-model',
        group_member: 'office/decision-model',
      },
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

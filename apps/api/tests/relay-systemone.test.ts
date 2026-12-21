// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'
import {
  SystemOneError,
  adaptSystemOneBodyForUrl,
  buildDecisionsPayload,
  buildSystemOnePayload,
  callOpenAIDecisions,
  callSystemOne,
  convertSystemOneToDecisions,
  resolveOpenAIDecisionsUrl,
  resolveSystemOneUrl,
  systemOneHeaders,
} from '../src/services/relay-systemone.js'

describe('System One 服务', () => {
  it('地址规范化：显式地址结尾 systemone/decisions 原样用，其余补 /systemone；baseUrl 去掉 /v1', () => {
    expect(resolveSystemOneUrl('https://ark.cn-beijing.volces.com/api/v1/systemone')).toBe(
      'https://ark.cn-beijing.volces.com/api/v1/systemone',
    )
    expect(resolveSystemOneUrl('https://api.perplexity.ai/v1/decisions/')).toBe(
      'https://api.perplexity.ai/v1/decisions',
    )
    expect(resolveSystemOneUrl('https://dashscope.aliyuncs.com/compatible-mode/v1')).toBe(
      'https://dashscope.aliyuncs.com/compatible-mode/v1/systemone',
    )
    expect(resolveSystemOneUrl('', 'https://dashscope.aliyuncs.com/compatible-mode/v1/')).toBe(
      'https://dashscope.aliyuncs.com/compatible-mode/v1/systemone',
    )
    expect(resolveSystemOneUrl('', 'https://example.com/custom/decisions')).toBe(
      'https://example.com/custom/decisions',
    )
    expect(() => resolveSystemOneUrl('', '')).toThrow(SystemOneError)
  })

  it('请求体校验：必须带 model 与 state/questions，克隆请求体并替换为上游模型名', () => {
    const raw = {
      model: 'qwen-decision',
      state: { text: '用户想退款' },
      questions: { intent: '是否退款' },
      images: ['https://example.com/a.png'],
    }
    const built = buildSystemOnePayload(raw, 'decision-model')
    expect(built).toEqual({
      model: 'decision-model',
      state: { text: '用户想退款' },
      questions: { intent: '是否退款' },
      images: ['https://example.com/a.png'],
    })
    expect(raw.model).toBe('qwen-decision')
    expect(() => buildSystemOnePayload(null, 'x')).toThrow('请求体必须是 JSON 对象')
    expect(() => buildSystemOnePayload({ state: {} }, 'x')).toThrow('缺少 model')
    expect(() => buildSystemOnePayload({ model: 'x' }, 'x')).toThrow('缺少 state 或 questions')
    expect(() => buildSystemOnePayload({ model: 'x', questions: [] }, 'x')).toThrow('questions')
    expect(buildSystemOnePayload({ model: 'x', state: 'hello' }, 'y')).toEqual({
      model: 'y',
      state: 'hello',
    })
  })

  it('请求头：Bearer Key + 火山方舟 beta 头', () => {
    const ark = systemOneHeaders('https://ark.cn-beijing.volces.com/api/v1/systemone', 'sk-ark')
    expect(ark.authorization).toBe('Bearer sk-ark')
    expect(ark['ark-beta-systemone-api']).toBe('true')
    const other = systemOneHeaders('https://api.perplexity.ai/v1/decisions', 'sk-pplx')
    expect(other.authorization).toBe('Bearer sk-pplx')
    expect(other['ark-beta-systemone-api']).toBeUndefined()
  })

  it('上游调用：解析 JSON、错误映射 502、拒绝非法 JSON 与超大响应', async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(JSON.stringify({ answers: { intent: '退款' } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    )
    const ok = await callSystemOne({
      url: 'https://example.com/v1/systemone',
      apiKey: 'sk-test',
      body: { model: 'decision', state: {} },
      fetcher: fetcher as never,
    })
    expect(ok).toEqual({ answers: { intent: '退款' } })
    expect(fetcher).toHaveBeenCalledWith(
      'https://example.com/v1/systemone',
      expect.objectContaining({ method: 'POST' }),
    )

    const badStatus = vi.fn(async () => new Response('boom', { status: 401 }))
    await expect(
      callSystemOne({
        url: 'https://example.com/v1/systemone',
        apiKey: 'sk-test',
        body: { model: 'decision', state: {} },
        fetcher: badStatus as never,
      }),
    ).rejects.toMatchObject({ statusCode: 502, code: 'systemone_upstream_failed' })

    const badJson = vi.fn(async () => new Response('not-json', { status: 200 }))
    await expect(
      callSystemOne({
        url: 'https://example.com/v1/systemone',
        apiKey: 'sk-test',
        body: { model: 'decision', state: {} },
        fetcher: badJson as never,
      }),
    ).rejects.toMatchObject({ statusCode: 502, code: 'systemone_invalid_response' })

    const huge = vi.fn(async () => new Response('x'.repeat(200), { status: 200 }))
    await expect(
      callSystemOne({
        url: 'https://example.com/v1/systemone',
        apiKey: 'sk-test',
        body: { model: 'decision', state: {} },
        fetcher: huge as never,
        maxBytes: 50,
      }),
    ).rejects.toMatchObject({ statusCode: 502, code: 'systemone_response_too_large' })
  })

  it('Decisions→System One：字符串/消息 input、choice 候选值、score 等级从小到大、重复名与缺候选拒绝', () => {
    const converted = buildDecisionsPayload(
      {
        model: 'gpt-6-luna',
        input: [{ role: 'user', content: '包裹破了' }],
        questions: [
          { type: 'predicate', name: 'damaged', instructions: '是否破损？' },
          { type: 'choice', name: 'severity', values: ['low', 'high'] },
          { type: 'score', name: 'risk', levels: [5, 1, 3] },
        ],
        images: ['https://example.com/a.png'],
      },
      'decision-model',
    )
    expect(converted.payload).toEqual({
      model: 'decision-model',
      state: { messages: [{ role: 'user', content: '包裹破了' }] },
      questions: {
        damaged: { type: 'noul', instructions: '是否破损？' },
        severity: { type: 'criteria', criteria: ['low', 'high'] },
        risk: { type: 'criteria', criteria: [1, 3, 5] },
      },
      images: ['https://example.com/a.png'],
    })
    expect(converted.questions.map((q) => q.name)).toEqual(['damaged', 'severity', 'risk'])
    expect(() =>
      buildDecisionsPayload(
        {
          model: 'x',
          input: 'hi',
          questions: [
            { type: 'predicate', name: 'a' },
            { type: 'predicate', name: 'a' },
          ],
        },
        'x',
      ),
    ).toThrow('问题名重复')
    expect(() =>
      buildDecisionsPayload(
        { model: 'x', input: 'hi', questions: [{ type: 'choice', name: 'c' }] },
        'x',
      ),
    ).toThrow('缺少候选值')
    expect(() =>
      buildDecisionsPayload(
        {
          model: 'x',
          input: [{ role: 'assistant', content: null, tool_calls: [{ id: 't1' }] }],
          questions: [{ type: 'predicate', name: 'ok' }],
        },
        'x',
      ),
    ).toThrow('input[0].tool_calls')
    expect(() =>
      buildDecisionsPayload(
        { model: 'x', input: 'hi', questions: [{ type: 'weird', name: 'w' }] },
        'x',
      ),
    ).toThrow('仅支持 predicate/choice/score')
  })

  it('System One 回答→Decisions：按问题顺序、数组回答按名匹配、缺字段保守为空并归一 usage', () => {
    const out = convertSystemOneToDecisions(
      {
        answers: [
          { name: 'severity', choice: 'high', reason: '明显破损' },
          { name: 'damaged', probability: 0.9 },
          { name: 'risk', score: 4 },
        ],
        usage: { prompt_tokens: 20, completion_tokens: 4 },
      },
      [
        { name: 'damaged', type: 'predicate' },
        { name: 'severity', type: 'choice' },
        { name: 'risk', type: 'score' },
      ],
      'decision-model',
    )
    expect(out).toEqual({
      object: 'decisions',
      model: 'decision-model',
      decisions: [
        { type: 'predicate', name: 'damaged', probability: 0.9 },
        { type: 'choice', name: 'severity', choice: 'high', reason: '明显破损' },
        { type: 'score', name: 'risk', score: 4 },
      ],
      usage: { input_tokens: 20, output_tokens: 4 },
    })
    const empty = convertSystemOneToDecisions({}, [{ name: 'ok', type: 'predicate' }], 'm')
    expect(empty.usage).toEqual({ input_tokens: 0, output_tokens: 0 })
    expect((empty.decisions as Array<Record<string, unknown>>)[0].probability).toBe(0)
  })

  it('OpenAI Decisions 地址解析与直通调用错误映射', async () => {
    expect(resolveOpenAIDecisionsUrl('https://api.openai.com/v1')).toBe(
      'https://api.openai.com/v1/decisions',
    )
    expect(resolveOpenAIDecisionsUrl('https://api.openai.com')).toBe(
      'https://api.openai.com/v1/decisions',
    )
    expect(resolveOpenAIDecisionsUrl('https://my.openai.azure.com')).toBe(
      'https://my.openai.azure.com/openai/v1/decisions',
    )
    expect(resolveOpenAIDecisionsUrl('https://my.openai.azure.com/openai/v1')).toBe(
      'https://my.openai.azure.com/openai/v1/decisions',
    )
    expect(
      resolveOpenAIDecisionsUrl('https://a.example/v1', 'https://shared.example/v1/decisions'),
    ).toBe('https://shared.example/v1/decisions')
    expect(() => resolveOpenAIDecisionsUrl('https://a.example/v1')).toThrow(SystemOneError)

    const badStatus = vi.fn(async () => new Response('nope', { status: 429 }))
    await expect(
      callOpenAIDecisions({
        url: 'https://api.openai.com/v1/decisions',
        apiKey: 'sk-test',
        body: { model: 'gpt-6-luna', input: 'hi' },
        fetcher: badStatus as never,
      }),
    ).rejects.toMatchObject({ statusCode: 502, code: 'decisions_upstream_failed' })
    const badJson = vi.fn(async () => new Response('x', { status: 200 }))
    await expect(
      callOpenAIDecisions({
        url: 'https://api.openai.com/v1/decisions',
        apiKey: 'sk-test',
        body: {},
        fetcher: badJson as never,
      }),
    ).rejects.toMatchObject({ code: 'decisions_invalid_response' })
  })

  it('Provider 适配：NVIDIA NIM 的对象 state 转 JSON 文本，其余地址原样透传', () => {
    const body = { model: 'perplexity-ai/pplx-decider-v1.3', state: { q: 'x' } }
    expect(adaptSystemOneBodyForUrl('https://integrate.api.nvidia.com/v1/decisions', body)).toEqual(
      {
        model: 'perplexity-ai/pplx-decider-v1.3',
        state: '{"q":"x"}',
      },
    )
    expect(
      adaptSystemOneBodyForUrl('https://integrate.api.nvidia.com/v1/decisions', {
        model: 'm',
        state: 'text',
      }).state,
    ).toBe('text')
    expect(adaptSystemOneBodyForUrl('https://api.perplexity.ai/v1/decisions', body)).toBe(body)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'
import {
  SystemOneError,
  buildSystemOnePayload,
  callSystemOne,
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
      'https://dashscope.aliyuncs.com/compatible-mode/systemone',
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
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

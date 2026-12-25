// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

const { aiServiceFetchMock } = vi.hoisted(() => ({ aiServiceFetchMock: vi.fn() }))

vi.mock('../../plugins/require-permission.js', () => ({
  requireAuth: async (request: { userId?: string }) => {
    request.userId = 'test-user'
  },
}))

vi.mock('../../utils/ai-service-fetch.js', () => ({
  aiServiceFetch: aiServiceFetchMock,
  aiServiceFetchStream: vi.fn(),
  AiServiceTimeoutError: class AiServiceTimeoutError extends Error {},
}))

import { officeAiRoutes } from '../office-ai.js'

function llmResponse(content: string): {
  ok: boolean
  status: number
  json: () => Promise<{ content: string; model: string }>
} {
  return {
    ok: true,
    status: 200,
    json: async () => ({ content, model: 'test-model' }),
  }
}

describe('POST /api/office/transform 选区 AI 改写', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })
    await app.register(officeAiRoutes, { prefix: '/api/office' })
    await app.ready()
  })

  beforeEach(() => {
    aiServiceFetchMock.mockReset()
  })

  afterAll(async () => {
    await app.close()
  })

  function transform(payload: unknown): ReturnType<FastifyInstance['inject']> {
    return app.inject({
      method: 'POST',
      url: '/api/office/transform',
      payload: payload as never,
    })
  }

  it('润色选区：带动作提示调用模型，去掉代码围栏和前言后返回正文', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse('以下是润色后的文字：\n\n```\n本方案将分阶段推进，确保交付质量。\n```'),
    )
    const res = await transform({ text: '这个方案就分阶段搞吧', action: 'polish' })

    expect(res.statusCode).toBe(200)
    const payload = res.json()
    expect(payload.code).toBe(0)
    expect(payload.data.action).toBe('polish')
    expect(payload.data.content).toBe('本方案将分阶段推进，确保交付质量。')
    expect(payload.data.model).toBe('test-model')

    const [, path, init] = aiServiceFetchMock.mock.calls[0]!
    expect(path).toBe('/api/llm/complete')
    const body = JSON.parse(String(init.body)) as {
      messages: Array<{ role: string; content: string }>
      temperature: number
      metadata: { source: string }
    }
    expect(body.temperature).toBe(0)
    expect(body.metadata.source).toBe('office-selection-transform')
    expect(body.messages[1]?.content).toContain('润色这段文字')
    expect(body.messages[1]?.content).toContain('这个方案就分阶段搞吧')
  })

  it('自定义改写：把要求带进模型并保留跨行结果', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(llmResponse('第一段新内容\n第二段新内容'))
    const res = await transform({
      text: '旧内容',
      action: 'custom',
      instruction: '改成两条要点',
    })

    expect(res.statusCode).toBe(200)
    expect(res.json().data.content).toBe('第一段新内容\n第二段新内容')
    const body = JSON.parse(String(aiServiceFetchMock.mock.calls[0]![2].body)) as {
      messages: Array<{ content: string }>
    }
    expect(body.messages[1]?.content).toContain('按用户要求改写这段文字：改成两条要点')
  })

  it('自定义改写缺少要求时直接拒绝，不调用模型', async () => {
    const res = await transform({ text: '旧内容', action: 'custom', instruction: '   ' })
    expect(res.statusCode).toBe(400)
    expect(res.json().message).toContain('自定义改写要求')
    expect(aiServiceFetchMock).not.toHaveBeenCalled()
  })

  it('空文本、非法动作与超长选区均拒绝且不调用模型', async () => {
    const empty = await transform({ text: '   ', action: 'polish' })
    expect(empty.statusCode).toBe(400)

    const invalid = await transform({ text: '内容', action: 'summarize' })
    expect(invalid.statusCode).toBe(400)

    const tooLong = await transform({ text: '字'.repeat(8001), action: 'shorten' })
    expect(tooLong.statusCode).toBe(413)
    expect(aiServiceFetchMock).not.toHaveBeenCalled()
  })

  it('上游无可用模型返回 503，上游标记错误返回 502', async () => {
    aiServiceFetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ stub: true }),
    })
    const noModel = await transform({ text: '需要改写的内容', action: 'expand' })
    expect(noModel.statusCode).toBe(503)
    expect(noModel.json().message).toContain('未配置可用模型')

    aiServiceFetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ error: true }),
    })
    const upstream = await transform({ text: '需要改写的内容', action: 'translate' })
    expect(upstream.statusCode).toBe(502)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

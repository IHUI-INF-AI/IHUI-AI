// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /api/gen-ui/generate-spec 路由测试
 *
 * 只测路由边界：参数校验、成功形状、上游失败映射。
 * 真实模型调用在 scripts 探针里验证过一次（agent 修复轮），不进单测，避免把 CI 变成付费调用。
 */

import { describe, expect, it, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

const { callRealLlmMock, aiServiceFetchStreamMock } = vi.hoisted(() => ({
  callRealLlmMock: vi.fn(),
  aiServiceFetchStreamMock: vi.fn(),
}))

vi.mock('../../services/crew-llm-adapter.js', () => ({
  callRealLlm: callRealLlmMock,
}))

vi.mock('../../utils/ai-service-fetch.js', () => ({
  aiServiceFetchStream: aiServiceFetchStreamMock,
}))

vi.mock('../../plugins/require-permission.js', () => ({
  requireAdmin: vi.fn(async () => {}),
  requireAuth: vi.fn(async () => {}),
  requirePermission: vi.fn(() => vi.fn(async () => {})),
  requireAnyPermission: vi.fn(() => vi.fn(async () => {})),
}))

import { genUiGenerateRoutes } from '../gen-ui.js'

let app: FastifyInstance

beforeAll(async () => {
  app = Fastify()
  await app.register(genUiGenerateRoutes, { prefix: '/api/gen-ui' })
  await app.ready()
})

afterAll(async () => {
  await app.close()
  delete process.env.GEN_UI_MODEL_CHAIN
})

beforeEach(() => {
  callRealLlmMock.mockReset()
  aiServiceFetchStreamMock.mockReset()
  // 固定计划：mock/primary → mock/backup → 末位 agnes，避免测试依赖本机 .env
  process.env.GEN_UI_MODEL_CHAIN = 'mock/primary,mock/backup'
})

const PROMPT = buildPrompt()

function buildPrompt(): string {
  return `把下面的需求翻译成 CrudSpec v1.0 JSON，只输出 JSON：\n做一个系统参数管理页（sys_config）。`
}

describe('POST /api/gen-ui/generate-spec', () => {
  it('缺少 prompt → 400', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/gen-ui/generate-spec', payload: {} })
    expect(res.statusCode).toBe(400)
    expect(res.json().code).toBe(400)
  })

  it('prompt 太短 → 400', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/generate-spec',
      payload: { prompt: '短' },
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().message).toContain('太短')
  })

  it('prompt 超长 → 400', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/generate-spec',
      payload: { prompt: 'a'.repeat(12_001) },
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().message).toContain('上限')
  })

  it('成功 → 返回 text/model/stub/usage/attempts，并按合同调用首个模型', async () => {
    callRealLlmMock.mockResolvedValueOnce({
      content: '{"version":"1.0"}',
      modelUsed: 'mock-model-1',
      usage: { promptTokens: 100, completionTokens: 20, totalTokens: 120 },
      stub: false,
    })

    const res = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/generate-spec',
      payload: { prompt: PROMPT },
    })

    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.code).toBe(0)
    expect(body.data).toMatchObject({
      text: '{"version":"1.0"}',
      model: 'mock-model-1',
      stub: false,
    })
    expect(body.data.usage.totalTokens).toBe(120)
    expect(body.data.attempts).toEqual([
      expect.objectContaining({ model: 'mock/primary', usedModel: 'mock-model-1', ok: true }),
    ])

    const args = callRealLlmMock.mock.calls[0]![0] as {
      modelId?: string
      messages: { role: string; content: string }[]
      temperature: number
      maxTokens: number
    }
    expect(args.modelId).toBe('mock/primary')
    expect(args.messages).toHaveLength(1)
    expect(args.messages[0]!.role).toBe('user')
    expect(args.messages[0]!.content).toBe(PROMPT)
    expect(args.temperature).toBe(0.2)
    expect(args.maxTokens).toBe(8192)
  })

  it('第一档失败、第二档成功 → 自动降级，attempts 留痕', async () => {
    callRealLlmMock.mockRejectedValueOnce(new Error('primary 502')).mockResolvedValueOnce({
      content: '{"version":"1.0"}',
      modelUsed: 'mock-model-2',
      usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
      stub: false,
    })

    const res = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/generate-spec',
      payload: { prompt: PROMPT },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json().data.model).toBe('mock-model-2')
    expect(res.json().data.attempts).toHaveLength(2)
    expect(res.json().data.attempts[0]).toMatchObject({ model: 'mock/primary', ok: false })
    expect(res.json().data.attempts[1]).toMatchObject({ model: 'mock/backup', ok: true })
  })

  it('指定模型 → 排在计划第一位', async () => {
    callRealLlmMock.mockResolvedValueOnce({
      content: '{"version":"1.0"}',
      modelUsed: 'explicit-model',
      usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
      stub: false,
    })

    const res = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/generate-spec',
      payload: { prompt: PROMPT, model: 'mock/explicit' },
    })

    expect(res.statusCode).toBe(200)
    expect((callRealLlmMock.mock.calls[0]![0] as { modelId?: string }).modelId).toBe(
      'mock/explicit',
    )
    expect(res.json().data.attempts[0]).toMatchObject({ model: 'mock/explicit', ok: true })
  })

  it('模型 id 非法 → 400', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/generate-spec',
      payload: { prompt: PROMPT, model: 'bad model!' },
    })
    expect(res.statusCode).toBe(400)
    expect(callRealLlmMock).not.toHaveBeenCalled()
  })

  it('上游全部抛错 → 502（不是 200 半成品）', async () => {
    callRealLlmMock.mockRejectedValue(new Error('ai-service /api/llm/complete HTTP 500: boom'))
    const res = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/generate-spec',
      payload: { prompt: PROMPT },
    })
    expect(res.statusCode).toBe(502)
    expect(res.json().message).toContain('boom')
    expect(res.json().message).toContain('已尝试 3 个模型')
  })

  it('上游全部返回空内容 → 502', async () => {
    callRealLlmMock.mockResolvedValue({
      content: '   ',
      modelUsed: 'mock-model-empty',
      usage: { promptTokens: 1, completionTokens: 0, totalTokens: 1 },
      stub: false,
    })
    const res = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/generate-spec',
      payload: { prompt: PROMPT },
    })
    expect(res.statusCode).toBe(502)
    expect(res.json().message).toContain('空内容')
  })

  it('全部模型未配置（stub）→ 保留 200 stub 响应，让前端提示而非硬失败', async () => {
    callRealLlmMock.mockResolvedValue({
      content: 'stub content',
      modelUsed: 'stub-model',
      usage: { promptTokens: 1, completionTokens: 0, totalTokens: 1 },
      stub: true,
    })
    const res = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/generate-spec',
      payload: { prompt: PROMPT },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data).toMatchObject({ text: 'stub content', stub: true })
    expect(res.json().data.attempts.every((attempt: { stub?: boolean }) => attempt.stub)).toBe(true)
  })
})

function upstreamSse(): string {
  return [
    'event: chunk',
    `data: ${JSON.stringify({ content: '{"version":"1.0"}' })}`,
    '',
    'event: done',
    `data: ${JSON.stringify({ model: 'mock-model-2', stub: false })}`,
    '',
  ].join('\n')
}

describe('POST /api/gen-ui/generate-spec/stream', () => {
  it('参数太短 → 400（不进入流）', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/generate-spec/stream',
      payload: { prompt: '短' },
    })
    expect(res.statusCode).toBe(400)
  })

  it('上游全部建连失败 → 502（JSON，不是半截流）', async () => {
    aiServiceFetchStreamMock.mockRejectedValue(new Error('ECONNREFUSED'))
    const res = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/generate-spec/stream',
      payload: { prompt: PROMPT },
    })
    expect(res.statusCode).toBe(502)
    expect(res.json().message).toContain('ECONNREFUSED')
    expect(res.json().message).toContain('已尝试 3 个模型')
  })

  it('上游全部拒绝（非 2xx）→ 502，带状态与原因', async () => {
    aiServiceFetchStreamMock.mockImplementation(
      async () => new Response('{"detail":"MODEL_NOT_CONFIGURED"}', { status: 422 }),
    )
    const res = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/generate-spec/stream',
      payload: { prompt: PROMPT },
    })
    expect(res.statusCode).toBe(502)
    expect(res.json().message).toContain('422')
    expect(res.json().message).toContain('MODEL_NOT_CONFIGURED')
  })

  it('第一档 503、第二档可读 → 200 SSE，start 帧标出换档', async () => {
    aiServiceFetchStreamMock
      .mockResolvedValueOnce(new Response('busy', { status: 503 }))
      .mockResolvedValueOnce(
        new Response(upstreamSse(), {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
        }),
      )

    const res = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/generate-spec/stream',
      payload: { prompt: PROMPT },
    })

    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toContain('text/event-stream')
    expect(res.body).toContain('"type":"start"')
    expect(res.body).toContain('"model":"mock/backup"')
    expect(res.body).toContain('"type":"delta"')
    expect(res.body).toContain('"type":"done"')
    expect(aiServiceFetchStreamMock).toHaveBeenCalledTimes(2)
  })

  it('第一档 200 但首帧 error、第二档正常 → 仍换档，start 标第二档', async () => {
    const errorSse = [
      'event: error',
      `data: ${JSON.stringify({ type: 'error', message: '模型不存在' })}`,
      '',
    ].join('\n')
    aiServiceFetchStreamMock
      .mockResolvedValueOnce(
        new Response(errorSse, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }),
      )
      .mockResolvedValueOnce(
        new Response(upstreamSse(), {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
        }),
      )

    const res = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/generate-spec/stream',
      payload: { prompt: PROMPT },
    })

    expect(res.statusCode).toBe(200)
    expect(res.body).toContain('"model":"mock/backup"')
    expect(res.body).toContain('模型不存在')
    expect(res.body).toContain('"type":"delta"')
    expect(aiServiceFetchStreamMock).toHaveBeenCalledTimes(2)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

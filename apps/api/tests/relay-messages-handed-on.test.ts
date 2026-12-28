// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  process.env.AI_SERVICE_URL ??= 'http://test-ai-service:8802'
})

vi.mock('../src/db/index.js', () => ({
  registerPoolTrackerCleanup: vi.fn(),
  db: {
    execute: vi.fn().mockResolvedValue([]),
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  dbRead: { select: vi.fn() },
}))

vi.mock('../src/services/relay-param-ops-config.js', () => ({
  applyParamOpsToBody: vi.fn(async (body: Record<string, unknown>) => ({
    body,
    appliedRules: [],
    modified: false,
  })),
}))

const MOCK_API_KEY = {
  id: 'ak_test_001',
  userId: 'user_test_001',
  key: 'ihui_test_key',
  permissions: ['chat:write', '*'],
  rateLimit: 100,
}
vi.mock('../src/plugins/api-key-auth.js', () => ({
  requireApiKeyAuth: vi.fn(async (request: { apiKey?: typeof MOCK_API_KEY }) => {
    request.apiKey = MOCK_API_KEY
  }),
  requireApiKeyPermission: vi.fn(() => async () => {}),
  requireApiKeyQuota: vi.fn(() => async () => {}),
}))

const { recordCalls, aiFetchMock, forwardMock } = vi.hoisted(() => ({
  recordCalls: [] as Array<Record<string, unknown>>,
  aiFetchMock: vi.fn(),
  forwardMock: vi.fn(),
}))

vi.mock('../src/services/relay-billing-service.js', () => ({
  checkQuota: vi.fn().mockResolvedValue({ allowed: true, reason: null }),
  recordCall: vi.fn(async (input: Record<string, unknown>) => {
    recordCalls.push(input)
    return { logId: 'x', costCents: 1, newTokenBalance: 1, newCostBalanceCents: 1 }
  }),
  isByokCall: vi.fn().mockResolvedValue(false),
  modelToProviderCode: vi.fn().mockReturnValue('anthropic'),
}))

vi.mock('../src/utils/ai-service-fetch.js', () => ({
  aiServiceSystemFetch: aiFetchMock,
}))

vi.mock('../src/services/relay-upstream-forwarder.js', () => ({
  forwardToChannel: forwardMock,
}))

import v1MessagesRoutes from '../src/routes/v1-messages.js'

async function boot(): Promise<FastifyInstance> {
  const server = Fastify({ logger: false })
  server.setErrorHandler((err: Error & { statusCode?: number }, _req, reply) => {
    const statusCode = err.statusCode ?? 500
    reply.status(statusCode).send({ code: statusCode, message: err.message })
  })
  await server.register(v1MessagesRoutes, { prefix: '/v1/anthropic' })
  await server.ready()
  return server
}

function jsonChannel(
  attempts: Array<Record<string, unknown>>,
  payload: Record<string, unknown> = {
    choices: [{ message: { role: 'assistant', content: '渠道回答' }, finish_reason: 'stop' }],
    usage: { prompt_tokens: 5, completion_tokens: 2, total_tokens: 7 },
    model: 'claude-3-5-sonnet',
  },
) {
  return {
    ok: true,
    attempts,
    response: new Response(JSON.stringify(payload), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
    channel: { providerCode: 'trae', upstreamModel: 'claude-3-5-sonnet' },
    latencyMs: 20,
    latencyTrusted: true,
  }
}

function sseChannel(attempts: Array<Record<string, unknown>>) {
  const body = [
    'data: {"choices":[{"index":0,"delta":{"content":"渠道流式回答"},"finish_reason":null}]}',
    'data: {"choices":[{"index":0,"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":6,"completion_tokens":3,"total_tokens":9}}',
    '',
  ].join('\n')
  return {
    ok: true,
    attempts,
    response: new Response(body, {
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
    }),
    channel: { providerCode: 'trae', upstreamModel: 'claude-3-5-sonnet' },
    latencyMs: 25,
    latencyTrusted: true,
  }
}

function aiFlatResponse(content = '回落回答') {
  return new Response(
    JSON.stringify({
      content,
      model: 'claude-3-5-sonnet',
      usage: { prompt_tokens: 4, completion_tokens: 2, total_tokens: 6 },
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  )
}

async function waitForRecordCalls(count: number): Promise<void> {
  await vi.waitFor(() => {
    expect(recordCalls.length).toBeGreaterThanOrEqual(count)
  })
  await new Promise((resolve) => setTimeout(resolve, 0))
}

beforeEach(() => {
  recordCalls.length = 0
  aiFetchMock.mockReset()
  forwardMock.mockReset()
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('v1/anthropic/messages 渠道路由与 handed_on 尝试证据', () => {
  it('非流式渠道失败回落 ai-service：渠道失败尝试写入 otel_attempts', async () => {
    const failed = {
      provider_code: 'trae',
      model: 'claude-3-5-sonnet',
      status: 'failed',
      http_status: 429,
      latency_ms: 12,
      error: 'rate limited',
    }
    forwardMock.mockResolvedValueOnce({
      ok: false,
      attempts: [failed],
      reason: 'all failed',
      lastHttpStatus: 429,
    })
    aiFetchMock.mockResolvedValueOnce(aiFlatResponse('回落回答'))
    const server = await boot()
    const res = await server.inject({
      method: 'POST',
      url: '/v1/anthropic/messages',
      headers: { 'x-api-key': 'ihui_test_key' },
      payload: {
        model: 'claude-3-5-sonnet',
        max_tokens: 64,
        messages: [{ role: 'user', content: '你好' }],
      },
    })
    await waitForRecordCalls(1)
    await server.close()

    expect(res.statusCode).toBe(200)
    expect(res.json().content).toEqual([{ type: 'text', text: '回落回答' }])
    expect(forwardMock).toHaveBeenCalledTimes(1)
    expect(aiFetchMock).toHaveBeenCalledTimes(1)
    const meta = recordCalls[0]!.metadata as Record<string, unknown>
    expect(meta.otel_attempts).toEqual([failed])
  })

  it('非流式渠道成功：OpenAI choices 形状归一成 Anthropic 响应并保留尝试历史', async () => {
    const attempts = [
      {
        provider_code: 'trae',
        model: 'claude-3-5-sonnet',
        status: 'failed',
        http_status: 503,
        latency_ms: 9,
        error: 'unavailable',
      },
      {
        provider_code: 'workbuddy',
        model: 'claude-3-5-sonnet',
        status: 'success',
        http_status: 200,
        latency_ms: 20,
      },
    ]
    forwardMock.mockResolvedValueOnce(jsonChannel(attempts))
    const server = await boot()
    const res = await server.inject({
      method: 'POST',
      url: '/v1/anthropic/messages',
      headers: { 'x-api-key': 'ihui_test_key' },
      payload: {
        model: 'claude-3-5-sonnet',
        max_tokens: 64,
        messages: [{ role: 'user', content: '你好' }],
      },
    })
    await waitForRecordCalls(1)
    await server.close()

    expect(res.statusCode).toBe(200)
    expect(res.json().content).toEqual([{ type: 'text', text: '渠道回答' }])
    expect(res.json().usage).toEqual({ input_tokens: 5, output_tokens: 2 })
    expect(aiFetchMock).not.toHaveBeenCalled()
    const meta = recordCalls[0]!.metadata as Record<string, unknown>
    expect(meta.otel_attempts).toEqual(attempts)
  })

  it('流式渠道成功：SSE 转 Anthropic 事件并写入完整尝试数组', async () => {
    const attempts = [
      {
        provider_code: 'trae',
        model: 'claude-3-5-sonnet',
        status: 'failed',
        http_status: 500,
        latency_ms: 8,
        error: 'boom',
      },
      {
        provider_code: 'trae',
        model: 'claude-3-5-sonnet',
        status: 'success',
        http_status: 200,
        latency_ms: 25,
      },
    ]
    forwardMock.mockResolvedValueOnce(sseChannel(attempts))
    const server = await boot()
    const res = await server.inject({
      method: 'POST',
      url: '/v1/anthropic/messages',
      headers: { 'x-api-key': 'ihui_test_key' },
      payload: {
        model: 'claude-3-5-sonnet',
        max_tokens: 64,
        stream: true,
        messages: [{ role: 'user', content: '你好' }],
      },
    })
    await waitForRecordCalls(1)
    await server.close()

    expect(res.statusCode).toBe(200)
    expect(res.body).toContain('渠道流式回答')
    expect(aiFetchMock).not.toHaveBeenCalled()
    const meta = recordCalls[0]!.metadata as Record<string, unknown>
    expect(meta.otel_attempts).toEqual(attempts)
  })

  it('流式渠道失败回落 ai-service SSE：渠道失败尝试仍写入 otel_attempts', async () => {
    const failed = {
      provider_code: 'trae',
      model: 'claude-3-5-sonnet',
      status: 'failed',
      http_status: 502,
      latency_ms: 11,
      error: 'bad gateway',
    }
    forwardMock.mockResolvedValueOnce({
      ok: false,
      attempts: [failed],
      reason: 'all failed',
      lastHttpStatus: 502,
    })
    const sseBody = [
      'data: {"choices":[{"index":0,"delta":{"content":"AI回落流式"},"finish_reason":null}]}',
      'data: {"choices":[{"index":0,"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":4,"completion_tokens":2,"total_tokens":6}}',
      '',
    ].join('\n')
    aiFetchMock.mockResolvedValueOnce(
      new Response(sseBody, { status: 200, headers: { 'content-type': 'text/event-stream' } }),
    )
    const server = await boot()
    const res = await server.inject({
      method: 'POST',
      url: '/v1/anthropic/messages',
      headers: { 'x-api-key': 'ihui_test_key' },
      payload: {
        model: 'claude-3-5-sonnet',
        max_tokens: 64,
        stream: true,
        messages: [{ role: 'user', content: '你好' }],
      },
    })
    await waitForRecordCalls(1)
    await server.close()

    expect(res.statusCode).toBe(200)
    expect(res.body).toContain('AI回落流式')
    expect(aiFetchMock).toHaveBeenCalledTimes(1)
    const meta = recordCalls[0]!.metadata as Record<string, unknown>
    expect(meta.otel_attempts).toEqual([failed])
  })
})

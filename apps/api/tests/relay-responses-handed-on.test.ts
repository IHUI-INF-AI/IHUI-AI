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
  permissions: ['chat:write', 'responses:write', '*'],
  rateLimit: 100,
}
vi.mock('../src/plugins/api-key-auth.js', () => ({
  requireApiKeyAuth: vi.fn(async (request: { apiKey?: typeof MOCK_API_KEY }) => {
    request.apiKey = MOCK_API_KEY
  }),
  requireApiKeyPermission: vi.fn(() => async () => {}),
  requireApiKeyQuota: vi.fn(() => async () => {}),
}))

const { recordCalls } = vi.hoisted(() => ({
  recordCalls: [] as Array<Record<string, unknown>>,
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

const { forwardMock } = vi.hoisted(() => ({
  forwardMock: vi.fn(),
}))
vi.mock('../src/services/relay-upstream-forwarder.js', () => ({
  forwardToChannel: forwardMock,
}))

import v1ResponsesRoutes from '../src/routes/v1-responses.js'

async function boot(): Promise<FastifyInstance> {
  const server = Fastify({ logger: false })
  server.setErrorHandler((err: Error & { statusCode?: number }, _req, reply) => {
    const statusCode = err.statusCode ?? 500
    reply.status(statusCode).send({ code: statusCode, message: err.message })
  })
  await server.register(v1ResponsesRoutes, { prefix: '/v1' })
  await server.ready()
  return server
}

function jsonForward(
  attempts: Array<Record<string, unknown>>,
  payload: Record<string, unknown> = {
    choices: [{ message: { content: 'ok' }, finish_reason: 'stop' }],
    usage: { prompt_tokens: 5, completion_tokens: 2, total_tokens: 7 },
  },
) {
  return {
    ok: true,
    attempts,
    response: new Response(JSON.stringify(payload), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
    channel: { providerCode: 'trae', upstreamModel: 'gpt-5' },
    latencyMs: 20,
    latencyTrusted: true,
  }
}

function sseForward(attempts: Array<Record<string, unknown>>) {
  const body = [
    'data: {"choices":[{"index":0,"delta":{"content":"hello"},"finish_reason":null}]}',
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
    channel: { providerCode: 'trae', upstreamModel: 'gpt-5' },
    latencyMs: 25,
    latencyTrusted: true,
  }
}

async function waitForRecordCalls(count: number): Promise<void> {
  await vi.waitFor(() => {
    expect(recordCalls.length).toBeGreaterThanOrEqual(count)
  })
  await new Promise((resolve) => setTimeout(resolve, 0))
}

beforeEach(() => {
  recordCalls.length = 0
  forwardMock.mockReset()
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('v1/responses 转发尝试 handed_on 证据', () => {
  it('非流式成功：路径尝试数组写入 metadata.otel_attempts', async () => {
    const attempts = [
      {
        provider_code: 'trae',
        model: 'gpt-5',
        status: 'failed',
        http_status: 429,
        latency_ms: 12,
        error: 'rate limited',
      },
      {
        provider_code: 'trae',
        model: 'gpt-5',
        status: 'success',
        http_status: 200,
        latency_ms: 20,
      },
    ]
    forwardMock.mockResolvedValueOnce(jsonForward(attempts))
    const server = await boot()
    const res = await server.inject({
      method: 'POST',
      url: '/v1/responses',
      headers: { authorization: 'Bearer ihui_test_key' },
      payload: { model: 'gpt-5', input: 'hello', stream: false },
    })
    await waitForRecordCalls(1)
    await server.close()

    expect(res.statusCode).toBe(200)
    const meta = recordCalls[0]!.metadata as Record<string, unknown>
    expect(meta.otel_attempts).toEqual(attempts)
  })

  it('非流式首腿失败后流式兜底成功：两腿尝试按顺序合并', async () => {
    const failedA = {
      provider_code: 'p1',
      model: 'gpt-5',
      status: 'failed',
      http_status: 400,
      latency_ms: 10,
      error: 'stream required',
    }
    const okB = {
      provider_code: 'p2',
      model: 'gpt-5',
      status: 'success',
      http_status: 200,
      latency_ms: 25,
    }
    forwardMock
      .mockResolvedValueOnce({ ok: false, attempts: [failedA], reason: 'bad', lastHttpStatus: 400 })
      .mockResolvedValueOnce(sseForward([okB]))
    const server = await boot()
    const res = await server.inject({
      method: 'POST',
      url: '/v1/responses',
      headers: { authorization: 'Bearer ihui_test_key' },
      payload: { model: 'gpt-5', input: 'hello', stream: false },
    })
    await waitForRecordCalls(1)
    await server.close()

    expect(res.statusCode).toBe(200)
    expect(forwardMock).toHaveBeenCalledTimes(2)
    const meta = recordCalls[0]!.metadata as Record<string, unknown>
    expect(meta.otel_attempts).toEqual([failedA, okB])
  })

  it('流式成功：转发尝试同样写入 metadata.otel_attempts', async () => {
    const attempts = [
      {
        provider_code: 'p1',
        model: 'gpt-5',
        status: 'failed',
        http_status: 503,
        latency_ms: 8,
        error: 'unavailable',
      },
      { provider_code: 'p2', model: 'gpt-5', status: 'success', http_status: 200, latency_ms: 20 },
    ]
    forwardMock.mockResolvedValueOnce(jsonForward(attempts))
    const server = await boot()
    const res = await server.inject({
      method: 'POST',
      url: '/v1/responses',
      headers: { authorization: 'Bearer ihui_test_key' },
      payload: { model: 'gpt-5', input: 'hello', stream: true },
    })
    await waitForRecordCalls(1)
    await server.close()

    expect(res.statusCode).toBe(200)
    expect(res.body).toContain('response.completed')
    const meta = recordCalls[0]!.metadata as Record<string, unknown>
    expect(meta.otel_attempts).toEqual(attempts)
  })
})

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).
import { beforeAll, afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify from 'fastify'

const KEY_ID = 'key-00000000-0000-4000-8000-000000000001'
const USER_ID = '00000000-0000-4000-8000-0000000000aa'

vi.mock('../src/plugins/api-key-auth.js', () => ({
  requireApiKeyAuth: async (request: { apiKey?: unknown }) => {
    request.apiKey = { id: KEY_ID, userId: USER_ID }
  },
  requireApiKeyQuota: () => async () => undefined,
}))
vi.mock('../src/utils/capability-guard.js', () => ({
  requireCapability: () => async () => undefined,
  requireCapabilityRules: () => async () => undefined,
}))
vi.mock('../src/db/index.js', () => ({ db: {}, dbRead: {}, dbScoped: {}, dbReadScoped: {} }))

const spies = vi.hoisted(() => ({
  forward: vi.fn(),
  recordCall: vi.fn(async () => ({
    logId: 'log-1',
    costCents: 1,
    newTokenBalance: 0,
    newCostBalanceCents: 0,
  })),
  aiServiceFetch: vi.fn(),
}))
vi.mock('../src/services/relay-billing-service.js', () => ({
  recordCall: spies.recordCall,
  modelToProviderCode: vi.fn(() => 'openai'),
}))
vi.mock('../src/utils/ai-service-fetch.js', () => ({
  aiServiceSystemFetch: spies.aiServiceFetch,
}))
vi.mock('../src/services/relay-retrieval-service.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, forwardRetrievalViaGateway: spies.forward }
})

import v1AiCoreRoutes from '../src/routes/v1-ai-core.js'
import v1RerankModerations from '../src/routes/v1-rerank-moderations.js'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('检索端点统一网关接线（对标 Magpie）', () => {
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    await server.register(v1AiCoreRoutes, { prefix: '/v1' })
    await server.register(v1RerankModerations, { prefix: '/v1' })
    await server.ready()
  })
  afterAll(async () => {
    await server.close()
  })
  beforeEach(() => {
    spies.forward.mockReset()
    spies.recordCall.mockClear()
    spies.aiServiceFetch.mockReset()
  })

  it('embeddings 走统一网关，保留 vendor 字段并原样透传厂商响应', async () => {
    spies.forward.mockResolvedValue({
      ok: true,
      response: jsonResponse({
        object: 'list',
        data: [{ object: 'embedding', index: 0, embedding: [0.1, 0.2] }],
        model: 'voyage-3-large',
        usage: { total_tokens: 9 },
      }),
      providerCode: 'voyage',
      channelGroup: 'default',
      upstreamModel: 'voyage-3-large',
      latencyMs: 18,
    })
    const res = await server.inject({
      method: 'POST',
      url: '/v1/embeddings',
      body: {
        model: 'voyage/voyage-3-large',
        input: 'hello',
        input_type: 'query',
        truncation: true,
        output_dimension: 512,
      },
    })
    expect(res.statusCode).toBe(200)
    const json = res.json()
    expect(json.usage).toEqual({ total_tokens: 9 })
    expect(json.data[0].embedding).toEqual([0.1, 0.2])
    expect(spies.forward).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'embedding',
        model: 'voyage/voyage-3-large',
        userId: USER_ID,
        apiKeyId: KEY_ID,
        body: expect.objectContaining({
          input_type: 'query',
          truncation: true,
          output_dimension: 512,
        }),
      }),
    )
    await vi.waitFor(() => expect(spies.recordCall).toHaveBeenCalledTimes(1))
    expect(spies.recordCall).toHaveBeenCalledWith(
      expect.objectContaining({
        apiKeyId: KEY_ID,
        userId: USER_ID,
        model: 'voyage/voyage-3-large',
        providerCode: 'voyage',
        totalTokens: 9,
        metadata: expect.objectContaining({
          endpoint: 'embeddings',
          routedVia: 'gateway',
          channelGroup: 'default',
          upstreamModel: 'voyage-3-large',
        }),
      }),
    )
  })

  it('embeddings 错类模型返回 404，不回落旧链路', async () => {
    spies.forward.mockResolvedValue({
      ok: false,
      notFound: true,
      invalid: true,
      message: '模型 voyage/rerank-3 是重排（rerank）模型，不能用于嵌入（embedding）接口',
    })
    const res = await server.inject({
      method: 'POST',
      url: '/v1/embeddings',
      body: { model: 'voyage/rerank-3', input: 'hello' },
    })
    expect(res.statusCode).toBe(404)
    expect(res.json().message).toContain('重排')
    expect(spies.aiServiceFetch).not.toHaveBeenCalled()
    expect(spies.recordCall).not.toHaveBeenCalled()
  })

  it('embeddings 上游 422 拒绝时原样透传 JSON 原文', async () => {
    spies.forward.mockResolvedValue({
      ok: false,
      notFound: false,
      status: 422,
      code: 422,
      message: '{"error":{"type":"invalid_request","message":"bad dims"}}',
      upstreamStatus: 422,
      upstreamError: '{"error":{"type":"invalid_request","message":"bad dims"}}',
    })
    const res = await server.inject({
      method: 'POST',
      url: '/v1/embeddings',
      body: { model: 'voyage/voyage-3-large', input: 'hello' },
    })
    expect(res.statusCode).toBe(422)
    expect(res.json()).toEqual({
      error: { type: 'invalid_request', message: 'bad dims' },
    })
  })

  it('rerank 走统一网关，Voyage data 响应原样透传并按 total_tokens 计费', async () => {
    spies.forward.mockResolvedValue({
      ok: true,
      response: jsonResponse({
        id: 'rerank-1',
        data: [{ index: 1, relevance_score: 0.88 }],
        usage: { total_tokens: 14 },
      }),
      providerCode: 'voyage',
      channelGroup: 'default',
      upstreamModel: 'rerank-3',
      latencyMs: 22,
    })
    const res = await server.inject({
      method: 'POST',
      url: '/v1/rerank',
      body: {
        model: 'voyage/rerank-3',
        query: 'q',
        documents: [{ text: 'a' }, 'b'],
        top_k: 1,
        return_documents: false,
        custom_vendor: 'keep',
      },
    })
    expect(res.statusCode).toBe(200)
    const json = res.json()
    expect(json.data).toEqual([{ index: 1, relevance_score: 0.88 }])
    expect(json.results).toBeUndefined()
    expect(spies.forward).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'rerank',
        model: 'voyage/rerank-3',
        body: expect.objectContaining({
          top_k: 1,
          return_documents: false,
          custom_vendor: 'keep',
        }),
      }),
    )
    await vi.waitFor(() => expect(spies.recordCall).toHaveBeenCalledTimes(1))
    expect(spies.recordCall).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'voyage/rerank-3',
        providerCode: 'voyage',
        promptTokens: 14,
        completionTokens: 0,
        totalTokens: 14,
        metadata: expect.objectContaining({
          endpoint: 'rerank',
          routedVia: 'gateway',
          documentsCount: 2,
        }),
      }),
    )
  })

  it('rerank 错类模型返回 404，不回落旧环境变量链路', async () => {
    spies.forward.mockResolvedValue({
      ok: false,
      notFound: true,
      invalid: true,
      message: '模型 text-embedding-3-small 是嵌入（embedding）模型，不能用于重排（rerank）接口',
    })
    const res = await server.inject({
      method: 'POST',
      url: '/v1/rerank',
      body: { model: 'text-embedding-3-small', query: 'q', documents: ['d'] },
    })
    expect(res.statusCode).toBe(404)
    expect(res.json().message).toContain('嵌入')
    expect(spies.aiServiceFetch).not.toHaveBeenCalled()
  })

  it('rerank 上游拒绝时把状态与原文交还调用方，429 带 Retry-After', async () => {
    spies.forward.mockResolvedValue({
      ok: false,
      notFound: false,
      status: 429,
      code: 429,
      message: 'rate limited by voyage',
      retryAfter: '12',
    })
    const res = await server.inject({
      method: 'POST',
      url: '/v1/rerank',
      body: { model: 'voyage/rerank-3', query: 'q', documents: ['d'] },
    })
    expect(res.statusCode).toBe(429)
    expect(res.headers['retry-after']).toBe('12')
    expect(res.json().message).toBe('rate limited by voyage')
  })
})

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 临时真实 HTTP 冒烟：真实 Fastify 端口 + 真实转发器 + 真实 Socket 到本地 mock 上游。
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import Fastify from 'fastify'

const spies = vi.hoisted(() => ({
  select: vi.fn(),
  recordResult: vi.fn(async () => undefined),
  recordCall: vi.fn(async () => ({
    logId: 'log-smoke',
    costCents: 1,
    newTokenBalance: 0,
    newCostBalanceCents: 0,
  })),
  aiServiceFetch: vi.fn(),
  upstreamCalls: [] as Array<{ url: string; body: Record<string, unknown> }>,
}))

vi.mock('../src/plugins/api-key-auth.js', () => ({
  requireApiKeyAuth: async (request: { apiKey?: unknown }) => {
    request.apiKey = { id: 'key-smoke', userId: 'user-smoke' }
  },
  requireApiKeyQuota: () => async () => undefined,
}))
vi.mock('../src/utils/capability-guard.js', () => ({
  requireCapability: () => async () => undefined,
  requireCapabilityRules: () => async () => undefined,
}))
vi.mock('../src/db/index.js', () => ({ db: {}, dbRead: {}, dbScoped: {}, dbReadScoped: {} }))
vi.mock('../src/services/relay-billing-service.js', () => ({
  recordCall: spies.recordCall,
  modelToProviderCode: vi.fn(() => 'voyage'),
}))
vi.mock('../src/utils/ai-service-fetch.js', () => ({ aiServiceSystemFetch: spies.aiServiceFetch }))
vi.mock('../src/services/relay-channel-router.js', () => ({
  selectChannelCandidates: spies.select,
  recordChannelResult: spies.recordResult,
}))
vi.mock('../src/services/relay-account-forwarder.js', () => ({
  forwardToAccountPool: vi.fn(async () => null),
  planRateBackoff: () => ({ ms: 60_000 }),
}))
vi.mock('../src/utils/relay-egress-guard.js', () => ({
  assertRelayEgressSafe: vi.fn(async () => undefined),
  directEgressDispatcher: () => undefined,
}))
vi.mock('../src/services/relay-outbound-proxy.js', () => ({
  isRelayOutboundProxyInstalled: () => false,
}))
vi.mock('../src/services/relay-plugins-service.js', () => ({
  getEnabledPlugins: async () => [],
  applyUpstreamHeaderPlugins: (_p: unknown, headers: Record<string, string>) => headers,
}))
vi.mock('../src/plugins/business-metrics.js', () => ({
  recordRelayUpstreamFallback: vi.fn(),
}))
vi.mock('../src/services/relay-pool-stats-service.js', () => ({
  getRelayPoolLiveSnapshot: async () => null,
}))
vi.mock('../src/services/relay-plugin-middleware.js', () => ({
  isRelayPluginMiddlewareEnabled: () => false,
  getActiveMiddlewarePlugins: async () => [],
  runRequestMiddleware: async () => undefined,
  runProviderMiddleware: async () => undefined,
  runAccountMiddleware: async () => undefined,
  MiddlewareRejectError: class extends Error {},
}))

vi.mock('../src/services/ai-paid-channel-policy.js', () => ({
  loadPaidChannelPolicy: vi.fn(async () => ({})),
  isPaidChannelCandidateAllowed: vi.fn(() => true),
}))
vi.mock('../src/services/relay-pi-provider-forward.js', () => ({
  forwardToPiProvider: vi.fn(async () => null),
}))
vi.mock('../src/services/ai-paid-channel-consent-token.js', () => ({
  verifyPaidChannelConsentToken: vi.fn(async () => ({ ok: true })),
}))

import v1AiCoreRoutes from '../src/routes/v1-ai-core.js'
import v1RerankModerations from '../src/routes/v1-rerank-moderations.js'

describe('真实 HTTP 冒烟：检索端点全链路', () => {
  const api = Fastify({ logger: false })
  let upstream: Server
  let apiBase = ''
  let upstreamBase = ''

  beforeAll(async () => {
    upstream = createServer((req, res) => {
      let raw = ''
      req.on('data', (chunk) => (raw += chunk))
      req.on('end', () => {
        const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
        spies.upstreamCalls.push({ url: req.url ?? '', body })
        if (req.url === '/v1/embeddings' && body.input === 'bad') {
          res.writeHead(422, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: { type: 'invalid_request', message: 'bad input' } }))
          return
        }
        if (req.url === '/v1/embeddings') {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              object: 'list',
              data: [{ object: 'embedding', index: 0, embedding: [0.5, 0.5] }],
              model: 'voyage-3-large',
              usage: { total_tokens: 4 },
              provider_extra: 'kept',
            }),
          )
          return
        }
        if (req.url === '/v1/rerank') {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              id: 'r1',
              data: [{ index: 0, relevance_score: 0.91 }],
              meta: { billed_units: { input: 10 } },
            }),
          )
          return
        }
        res.writeHead(404, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'not found' }))
      })
    })
    await new Promise<void>((resolve) => upstream.listen(0, '127.0.0.1', resolve))
    upstreamBase = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}/v1`
    spies.select.mockImplementation(async (model: string) => [
      {
        keyPoolId: model.includes('rerank') ? 'pool-r' : 'pool-e',
        providerCode: 'voyage',
        baseUrl: upstreamBase,
        apiKey: 'k',
        groupName: 'default',
        upstreamModel: model.includes('rerank') ? 'rerank-3' : 'voyage-3-large',
      },
    ])
    await api.register(v1AiCoreRoutes, { prefix: '/v1' })
    await api.register(v1RerankModerations, { prefix: '/v1' })
    await api.listen({ port: 0, host: '127.0.0.1' })
    const addr = api.server.address() as AddressInfo
    apiBase = `http://127.0.0.1:${addr.port}`
  })
  afterAll(async () => {
    await api.close()
    await new Promise<void>((resolve) => upstream.close(() => resolve()))
  })
  beforeEach(() => {
    spies.upstreamCalls.length = 0
    spies.recordCall.mockClear()
    spies.select.mockClear()
  })

  it('POST /v1/embeddings 真实 HTTP：保留 vendor 字段、原样透传响应与计费', async () => {
    const res = await fetch(`${apiBase}/v1/embeddings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer x' },
      body: JSON.stringify({
        model: 'voyage/voyage-3-large',
        input: 'hello',
        input_type: 'query',
        truncation: true,
      }),
    })
    expect(res.status).toBe(200)
    const json = (await res.json()) as Record<string, unknown>
    expect(json.provider_extra).toBe('kept')
    expect(json.usage).toEqual({ total_tokens: 4 })
    expect(spies.upstreamCalls).toHaveLength(1)
    expect(spies.upstreamCalls[0]?.url).toBe('/v1/embeddings')
    expect(spies.upstreamCalls[0]?.body).toMatchObject({
      model: 'voyage-3-large',
      input: 'hello',
      input_type: 'query',
      truncation: true,
    })
    expect(spies.upstreamCalls[0]?.body.stream).toBeUndefined()
    await vi.waitFor(() => expect(spies.recordCall).toHaveBeenCalledTimes(1))
  })

  it('POST /v1/rerank 真实 HTTP：top_k/vendor 字段到上游，Voyage data 原样返回', async () => {
    const res = await fetch(`${apiBase}/v1/rerank`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer x' },
      body: JSON.stringify({
        model: 'voyage/rerank-3',
        query: 'q',
        documents: ['d1', { text: 'd2' }],
        top_k: 1,
        return_documents: false,
        custom_vendor: 'keep',
      }),
    })
    expect(res.status).toBe(200)
    const json = (await res.json()) as Record<string, unknown>
    expect(json.data).toEqual([{ index: 0, relevance_score: 0.91 }])
    expect(json.meta).toEqual({ billed_units: { input: 10 } })
    expect(spies.upstreamCalls[0]?.url).toBe('/v1/rerank')
    expect(spies.upstreamCalls[0]?.body).toMatchObject({
      model: 'rerank-3',
      top_k: 1,
      return_documents: false,
      custom_vendor: 'keep',
    })
  })

  it('错类模型 404 且不打上游', async () => {
    const r1 = await fetch(`${apiBase}/v1/embeddings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'voyage/rerank-3', input: 'x' }),
    })
    expect(r1.status).toBe(404)
    expect(spies.upstreamCalls).toHaveLength(0)
    const r2 = await fetch(`${apiBase}/v1/rerank`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'text-embedding-3-small', query: 'q', documents: ['d'] }),
    })
    expect(r2.status).toBe(404)
    expect(spies.upstreamCalls).toHaveLength(0)
  })

  it('上游 422 拒绝时真实 HTTP 状态与 JSON 原文原样透传', async () => {
    const res = await fetch(`${apiBase}/v1/embeddings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'voyage/voyage-3-large', input: 'bad' }),
    })
    expect(res.status).toBe(422)
    expect(await res.json()).toEqual({
      error: { type: 'invalid_request', message: 'bad input' },
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  mockSelectChannelCandidates,
  mockRecordChannelResult,
  mockUndiciFetch,
  mockAssertRelayEgressSafe,
  mockForwardToAccountPool,
} = vi.hoisted(() => ({
  mockSelectChannelCandidates: vi.fn(),
  mockRecordChannelResult: vi.fn(),
  mockUndiciFetch: vi.fn(),
  mockAssertRelayEgressSafe: vi.fn(),
  mockForwardToAccountPool: vi.fn(),
}))

vi.mock('../src/services/relay-channel-router.js', () => ({
  selectChannelCandidates: mockSelectChannelCandidates,
  recordChannelResult: mockRecordChannelResult,
}))
vi.mock('../src/services/relay-account-forwarder.js', () => ({
  forwardToAccountPool: mockForwardToAccountPool,
  planRateBackoff: () => ({ ms: 60_000 }),
}))
vi.mock('../src/utils/relay-egress-guard.js', () => ({
  assertRelayEgressSafe: mockAssertRelayEgressSafe,
  directEgressDispatcher: () => ({ marker: 'direct-dispatcher' }),
}))
vi.mock('../src/services/relay-outbound-proxy.js', () => ({
  isRelayOutboundProxyInstalled: () => false,
}))
vi.mock('undici', () => ({
  fetch: mockUndiciFetch,
  Agent: class {
    close(): void {}
  },
}))
vi.mock('../src/services/relay-plugins-service.js', () => ({
  getEnabledPlugins: async () => [],
  applyUpstreamHeaderPlugins: (_plugins: unknown, headers: Record<string, string>) => headers,
}))
vi.mock('../src/plugins/business-metrics.js', () => ({
  recordRelayUpstreamFallback: vi.fn(),
}))
vi.mock('../src/services/relay-pool-stats-service.js', () => ({
  getRelayPoolLiveSnapshot: async () => null,
}))

vi.mock('../src/services/relay-plugin-middleware.js', () => ({
  isRelayPluginMiddlewareEnabled: vi.fn(() => false),
  runRequestMiddleware: vi.fn(async (body: unknown) => body),
  runProviderMiddleware: vi.fn(async (body: unknown) => ({
    ok: true,
    body,
    headers: {},
  })),
  runAccountMiddleware: vi.fn(async (body: unknown) => ({
    ok: true,
    body,
    headers: {},
  })),
  getActiveMiddlewarePlugins: vi.fn(async () => []),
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

import { forwardToChannel, upstreamEndpointUrl } from '../src/services/relay-upstream-forwarder.js'

function jsonResp(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mockAssertRelayEgressSafe.mockResolvedValue(undefined)
  mockRecordChannelResult.mockResolvedValue(undefined)
  mockForwardToAccountPool.mockResolvedValue(null)
})

describe('检索端点转发器扩展', () => {
  it('upstreamEndpointUrl 映射 embeddings/rerank，保留裸域名补 /v1', () => {
    expect(upstreamEndpointUrl('https://api.voyageai.com/v1', 'embeddings')).toBe(
      'https://api.voyageai.com/v1/embeddings',
    )
    expect(upstreamEndpointUrl('https://api.voyageai.com/v1', 'rerank')).toBe(
      'https://api.voyageai.com/v1/rerank',
    )
    expect(upstreamEndpointUrl('https://api.deepseek.com', 'embeddings')).toBe(
      'https://api.deepseek.com/v1/embeddings',
    )
    expect(upstreamEndpointUrl('https://jina.ai/v1/embeddings-path', 'rerank')).toBe(
      'https://jina.ai/v1/embeddings-path/rerank',
    )
  })

  it('embeddings 走通道直连：URL 正确、body 只回填 model 并保留 vendor 字段、不碰账号池', async () => {
    mockSelectChannelCandidates.mockResolvedValue([
      {
        keyPoolId: 'pool-v',
        providerCode: 'voyage',
        baseUrl: 'https://api.voyageai.com/v1',
        apiKey: 'k',
        groupName: 'default',
        upstreamModel: 'voyage-3-large',
      },
    ])
    let sentUrl = ''
    let sentBody: Record<string, unknown> = {}
    mockUndiciFetch.mockImplementation(async (url: string, init: { body?: unknown }) => {
      sentUrl = url
      sentBody = JSON.parse(String(init.body)) as Record<string, unknown>
      return jsonResp({
        object: 'list',
        data: [{ object: 'embedding', index: 0, embedding: [0.1] }],
        model: 'voyage-3-large',
        usage: { total_tokens: 3 },
      })
    })

    const res = await forwardToChannel({
      model: 'voyage/voyage-3-large',
      endpoint: 'embeddings',
      stream: false,
      bodyOverride: {
        model: 'voyage/voyage-3-large',
        input: 'hi',
        input_type: 'query',
        truncation: true,
      },
      providerCodeHint: 'voyage',
      userId: 'u-1',
    })
    expect(res && res.ok).toBe(true)
    if (res && res.ok) {
      expect(await res.response.json()).toMatchObject({ usage: { total_tokens: 3 } })
    }
    expect(mockSelectChannelCandidates).toHaveBeenCalledWith(
      'voyage/voyage-3-large',
      'u-1',
      undefined,
      3,
      { providerCode: 'voyage' },
    )
    expect(sentUrl).toBe('https://api.voyageai.com/v1/embeddings')
    expect(sentBody).toEqual({
      model: 'voyage-3-large',
      input: 'hi',
      input_type: 'query',
      truncation: true,
    })
    expect(sentBody.stream).toBeUndefined()
    expect(sentBody.messages).toBeUndefined()
    expect(mockForwardToAccountPool).not.toHaveBeenCalled()
  })

  it('rerank 走通道直连并保留 top_k/return_documents', async () => {
    mockSelectChannelCandidates.mockResolvedValue([
      {
        keyPoolId: 'pool-j',
        providerCode: 'jina',
        baseUrl: 'https://api.jina.ai/v1',
        apiKey: 'k',
        groupName: 'default',
        upstreamModel: 'jina-reranker-v2-base-multilingual',
      },
    ])
    let sentUrl = ''
    let sentBody: Record<string, unknown> = {}
    mockUndiciFetch.mockImplementation(async (url: string, init: { body?: unknown }) => {
      sentUrl = url
      sentBody = JSON.parse(String(init.body)) as Record<string, unknown>
      return jsonResp({ results: [{ index: 0, relevance_score: 0.9 }] })
    })
    const res = await forwardToChannel({
      model: 'jina-reranker-v2-base-multilingual',
      endpoint: 'rerank',
      stream: false,
      bodyOverride: {
        model: 'jina-reranker-v2-base-multilingual',
        query: 'q',
        documents: ['d'],
        top_k: 2,
        return_documents: false,
      },
    })
    expect(res && res.ok).toBe(true)
    expect(sentUrl).toBe('https://api.jina.ai/v1/rerank')
    expect(sentBody).toMatchObject({ top_k: 2, return_documents: false })
    expect(mockForwardToAccountPool).not.toHaveBeenCalled()
  })

  it('上游失败时留原文且不回落账号池（检索端点账号池仅支持 chat）', async () => {
    mockSelectChannelCandidates.mockResolvedValue([
      {
        keyPoolId: 'pool-v',
        providerCode: 'voyage',
        baseUrl: 'https://api.voyageai.com/v1',
        apiKey: 'k',
        groupName: 'default',
        upstreamModel: 'voyage-3-large',
      },
    ])
    mockUndiciFetch.mockResolvedValue(jsonResp({ error: 'bad input' }, 400))
    const res = await forwardToChannel({
      model: 'voyage/voyage-3-large',
      endpoint: 'embeddings',
      stream: false,
      bodyOverride: { input: 'x' },
    })
    expect(res).toMatchObject({
      ok: false,
      lastHttpStatus: 400,
      upstreamError: '{"error":"bad input"}',
    })
    expect(mockForwardToAccountPool).not.toHaveBeenCalled()
    expect(mockRecordChannelResult).not.toHaveBeenCalled()
  })

  it('200 但非 JSON/错误信封响应判坏渠道并 failover', async () => {
    mockSelectChannelCandidates.mockResolvedValue([
      {
        keyPoolId: 'pool-a',
        providerCode: 'voyage',
        baseUrl: 'https://api.voyageai.com/v1',
        apiKey: 'k',
        groupName: 'default',
        upstreamModel: 'voyage-3-large',
      },
    ])
    mockUndiciFetch.mockResolvedValue(
      new Response('<html>maintenance</html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      }),
    )
    const res = await forwardToChannel({
      model: 'voyage/voyage-3-large',
      endpoint: 'embeddings',
      stream: false,
      bodyOverride: { input: 'x' },
    })
    expect(res).toMatchObject({
      ok: false,
      reason: 'upstream invalid embeddings protocol body',
      lastHttpStatus: 502,
    })
    expect(mockRecordChannelResult).toHaveBeenCalledWith('pool-a', false, expect.anything())
    expect(mockForwardToAccountPool).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

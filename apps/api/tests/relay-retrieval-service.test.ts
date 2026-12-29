// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { mockForwardToChannel } = vi.hoisted(() => ({
  mockForwardToChannel: vi.fn(),
}))
vi.mock('../src/services/relay-upstream-forwarder.js', () => ({
  forwardToChannel: mockForwardToChannel,
}))

import {
  detectRetrievalKind,
  extractRetrievalUsage,
  forwardRetrievalViaGateway,
  modelMatchesKindFilter,
  parseUpstreamErrorBody,
  validateRetrievalModel,
} from '../src/services/relay-retrieval-service.js'

beforeEach(() => {
  vi.clearAllMocks()
  delete process.env.RELAY_RETRIEVAL_EMBEDDING_MODELS
  delete process.env.RELAY_RETRIEVAL_RERANK_MODELS
})

afterEach(() => {
  delete process.env.RELAY_RETRIEVAL_EMBEDDING_MODELS
  delete process.env.RELAY_RETRIEVAL_RERANK_MODELS
})

describe('检索模型类型识别与错类拒绝', () => {
  it('识别主流嵌入模型（含裸名与 provider/model）', () => {
    for (const id of [
      'text-embedding-3-small',
      'voyage-4-large',
      'voyage/voyage-3.5',
      'BAAI/bge-m3',
      'intfloat/e5-mistral-7b-instruct',
      'thenlper/gte-large',
      'jina-embeddings-v3',
      'cohere/embed-english-v3.0',
      'gemini-embedding-001',
      'qwen3-embedding-8b',
    ]) {
      expect(detectRetrievalKind(id), id).toBe('embedding')
    }
  })

  it('识别主流重排模型（含 Voyage/Cohere/Jina/BGE）', () => {
    for (const id of [
      'rerank-3',
      'voyage/rerank-3',
      'cohere/rerank-v3.5',
      'rerank-multilingual-v3.0',
      'jina-reranker-v2-base-multilingual',
      'bge-reranker-v2-m3',
    ]) {
      expect(detectRetrievalKind(id), id).toBe('rerank')
    }
  })

  it('对话模型与陌生名返回 null；环境变量可覆写陌生模型类型', () => {
    expect(detectRetrievalKind('gpt-4o')).toBeNull()
    expect(detectRetrievalKind('claude-sonnet-4')).toBeNull()
    expect(detectRetrievalKind('my-opaque-model')).toBeNull()
    process.env.RELAY_RETRIEVAL_EMBEDDING_MODELS = 'my-opaque-model'
    expect(detectRetrievalKind('my-opaque-model')).toBe('embedding')
  })

  it('错类与对话模型被拒绝，正类与陌生名放行给渠道表判定', () => {
    expect(validateRetrievalModel('embedding', 'text-embedding-3-small')).toBeNull()
    expect(validateRetrievalModel('rerank', 'voyage/rerank-3')).toBeNull()
    expect(validateRetrievalModel('embedding', 'voyage/rerank-3')).toContain('重排')
    expect(validateRetrievalModel('rerank', 'text-embedding-3-small')).toContain('嵌入')
    expect(validateRetrievalModel('embedding', 'gpt-4o')).toContain('不是')
    expect(validateRetrievalModel('rerank', 'my-opaque-model')).toBeNull()
  })
})

describe('/v1/models?kind= 目录过滤', () => {
  it('默认 chat 排除检索模型；embedding/rerank/retrieval/all 各取对应集合', () => {
    expect(modelMatchesKindFilter('text-embedding-3-small', 'chat')).toBe(false)
    expect(modelMatchesKindFilter('voyage/rerank-3', 'chat')).toBe(false)
    expect(modelMatchesKindFilter('gpt-4o', 'chat')).toBe(true)
    expect(modelMatchesKindFilter('text-embedding-3-small', 'embedding')).toBe(true)
    expect(modelMatchesKindFilter('voyage/rerank-3', 'embedding')).toBe(false)
    expect(modelMatchesKindFilter('voyage/rerank-3', 'rerank')).toBe(true)
    expect(modelMatchesKindFilter('BAAI/bge-m3', 'retrieval')).toBe(true)
    expect(modelMatchesKindFilter('gpt-4o', 'retrieval')).toBe(false)
    expect(modelMatchesKindFilter('gpt-4o', 'all')).toBe(true)
    expect(modelMatchesKindFilter('BAAI/bge-m3', 'all')).toBe(true)
  })
})

describe('检索 usage 提取', () => {
  it('OpenAI/Voyage/Jina/Cohere 4 种 usage 形态', () => {
    expect(
      extractRetrievalUsage('embedding', { usage: { prompt_tokens: 7, total_tokens: 7 } }, {}),
    ).toEqual({ promptTokens: 7, completionTokens: 0, totalTokens: 7 })
    // Magpie 口径：usage.total_tokens 优先于 prompt_tokens（计费按总 token）
    expect(
      extractRetrievalUsage('embedding', { usage: { prompt_tokens: 7, total_tokens: 9 } }, {}),
    ).toEqual({ promptTokens: 9, completionTokens: 0, totalTokens: 9 })
    expect(extractRetrievalUsage('embedding', { usage: { total_tokens: 19 } }, {})).toEqual({
      promptTokens: 19,
      completionTokens: 0,
      totalTokens: 19,
    })
    expect(
      extractRetrievalUsage(
        'embedding',
        { meta: { tokens: { input: 5 }, billed_units: { input_tokens: 11 } } },
        {},
      ),
    ).toEqual({ promptTokens: 5, completionTokens: 0, totalTokens: 5 })
    expect(extractRetrievalUsage('rerank', { meta: { billed_units: { input: 13 } } }, {})).toEqual({
      promptTokens: 13,
      completionTokens: 0,
      totalTokens: 13,
    })
  })

  it('上游拒绝原文：JSON 对象解析透传，非 JSON/数组返回 null', () => {
    expect(parseUpstreamErrorBody('{"error":{"message":"bad"}}')).toEqual({
      error: { message: 'bad' },
    })
    expect(parseUpstreamErrorBody('plain text error')).toBeNull()
    expect(parseUpstreamErrorBody('[1,2]')).toBeNull()
    expect(parseUpstreamErrorBody('{"broken"')).toBeNull()
    expect(parseUpstreamErrorBody(undefined)).toBeNull()
  })

  it('缺失 usage 时按输入/文档估算，且文档文本计入 rerank', () => {
    const emb = extractRetrievalUsage('embedding', { data: [] }, { input: '你好世界' })
    expect(emb.promptTokens).toBeGreaterThanOrEqual(4)
    expect(emb.totalTokens).toBe(emb.promptTokens)
    const short = extractRetrievalUsage('rerank', {}, { query: 'q', documents: ['a'] })
    const long = extractRetrievalUsage(
      'rerank',
      {},
      {
        query: 'solar panel installation cost in Changchun',
        documents: ['x'.repeat(2000)],
      },
    )
    expect(long.totalTokens).toBeGreaterThan(short.totalTokens + 300)
  })
})

describe('forwardRetrievalViaGateway', () => {
  it('错类模型直接 notFound:invalid，不调用转发', async () => {
    const result = await forwardRetrievalViaGateway({
      kind: 'embedding',
      model: 'voyage/rerank-3',
      body: { model: 'voyage/rerank-3', input: 'x' },
    })
    expect(result).toEqual({
      ok: false,
      notFound: true,
      invalid: true,
      message: expect.stringContaining('重排'),
    })
    expect(mockForwardToChannel).not.toHaveBeenCalled()
  })

  it('Voyage 前缀传给渠道筛选，endpoint 正确，保留 vendor 字段', async () => {
    const resp = new Response(JSON.stringify({ data: [{ index: 0, relevance_score: 0.9 }] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
    mockForwardToChannel.mockResolvedValue({
      ok: true,
      response: resp,
      channel: {
        keyPoolId: 'pool-1',
        providerCode: 'voyage',
        groupName: 'default',
        upstreamModel: 'rerank-3',
      },
      latencyMs: 35,
    })
    const result = await forwardRetrievalViaGateway({
      kind: 'rerank',
      model: 'voyage/rerank-3',
      body: {
        model: 'voyage/rerank-3',
        query: 'q',
        documents: ['d1'],
        top_k: 2,
        return_documents: false,
      },
      userId: 'u1',
      apiKeyId: 'k1',
    })
    expect(result.ok).toBe(true)
    expect(mockForwardToChannel).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'voyage/rerank-3',
        endpoint: 'rerank',
        stream: false,
        providerCodeHint: 'voyage',
        userId: 'u1',
        affinityKey: 'k1',
        bodyOverride: expect.objectContaining({ top_k: 2, return_documents: false }),
      }),
    )
    if (result.ok) {
      expect(result.providerCode).toBe('voyage')
      expect(result.upstreamModel).toBe('rerank-3')
      expect(result.latencyMs).toBe(35)
    }
  })

  it('无渠道返回 notFound（非 invalid）；失败映射 4xx 原文与 429 Retry-After', async () => {
    mockForwardToChannel.mockResolvedValueOnce(null)
    const missing = await forwardRetrievalViaGateway({
      kind: 'embedding',
      model: 'text-embedding-3-small',
      body: { model: 'text-embedding-3-small', input: 'x' },
    })
    expect(missing).toMatchObject({ ok: false, notFound: true })
    const missingFlags = missing as unknown as { notFound?: boolean; invalid?: boolean }
    expect(missingFlags.notFound && missingFlags.invalid).toBeFalsy()

    mockForwardToChannel.mockResolvedValueOnce({
      ok: false,
      reason: 'upstream 400 (client error)',
      lastHttpStatus: 400,
      upstreamError: '{"error":"bad dimensions"}',
    })
    const bad = await forwardRetrievalViaGateway({
      kind: 'embedding',
      model: 'text-embedding-3-small',
      body: { model: 'text-embedding-3-small', input: 'x' },
    })
    expect(bad).toMatchObject({
      ok: false,
      status: 400,
      message: '{"error":"bad dimensions"}',
      upstreamStatus: 400,
    })

    mockForwardToChannel.mockResolvedValueOnce({
      ok: false,
      reason: 'upstream 401 (client error)',
      lastHttpStatus: 401,
      upstreamError: 'invalid api key',
    })
    const unauthorized = await forwardRetrievalViaGateway({
      kind: 'embedding',
      model: 'text-embedding-3-small',
      body: { model: 'text-embedding-3-small', input: 'x' },
    })
    expect(unauthorized).toMatchObject({ ok: false, status: 502 })

    mockForwardToChannel.mockResolvedValueOnce({
      ok: false,
      reason: 'upstream 429',
      lastHttpStatus: 429,
      retryAfter: '12',
      upstreamError: 'rate limited',
    })
    const limited = await forwardRetrievalViaGateway({
      kind: 'rerank',
      model: 'rerank-3',
      body: { model: 'rerank-3', query: 'q', documents: ['d'] },
    })
    expect(limited).toMatchObject({
      ok: false,
      status: 429,
      retryAfter: '12',
      message: 'rate limited',
    })
  })
})

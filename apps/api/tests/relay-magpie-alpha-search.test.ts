import { describe, expect, it, vi } from 'vitest'
import {
  buildAlphaSearchQueries,
  buildAlphaSearchUpstreamUrl,
  executeAlphaSearch,
  type MagpieAlphaSearchTarget,
} from '../src/services/relay-magpie-alpha-search.js'

function bodyOf(value: unknown): Buffer {
  return Buffer.from(JSON.stringify(value), 'utf8')
}

function target(overrides: Partial<MagpieAlphaSearchTarget> = {}): MagpieAlphaSearchTarget {
  return {
    providerId: 'relay',
    providerName: 'Relay',
    baseUrl: 'https://relay.example.com/v1',
    apiKey: 'relay-secret-key',
    protocol: 'openai',
    search: true,
    ...overrides,
  }
}

describe('Magpie /v1/alpha/search 搜索转发与兜底', () => {
  it('把 search_query/image_query 与 domains 拼成检索文本', () => {
    expect(
      buildAlphaSearchQueries({
        commands: {
          search_query: [
            { q: '  go1.27.1 发布 ', domains: ['go.dev', ' example.org '] },
            { q: '' },
          ],
          image_query: [{ q: 'gopher' }],
        },
      }),
    ).toEqual(['go1.27.1 发布 site:go.dev site:example.org', 'gopher'])
  })

  it('上游地址挂在供应商 Responses 地址下，且不接受非法 URL', () => {
    expect(buildAlphaSearchUpstreamUrl('https://api.example.com/v1')).toBe(
      'https://api.example.com/v1/alpha/search',
    )
    expect(buildAlphaSearchUpstreamUrl('https://api.example.com/v1/responses')).toBe(
      'https://api.example.com/v1/alpha/search',
    )
    expect(buildAlphaSearchUpstreamUrl('https://api.example.com')).toBe(
      'https://api.example.com/alpha/search',
    )
    expect(buildAlphaSearchUpstreamUrl('file:///tmp/x')).toBeNull()
    expect(buildAlphaSearchUpstreamUrl('not a url')).toBeNull()
  })

  it('search=yes 时原请求体转发给供应商并原样返回响应，失败才回落本仓搜索', async () => {
    const rawBody = bodyOf({
      model: 'relay/gpt-5.5',
      commands: { search_query: [{ q: 'OpenAI news' }] },
    })
    const fetchImpl = vi.fn(async () => {
      return new Response(
        '{"output":"OpenAI news from the relay","results":[{"url":"https://example.com/r"}]}',
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      )
    }) as unknown as typeof fetch
    const searchLocal = vi.fn(async () => 'local should not run')
    const outcome = await executeAlphaSearch({
      rawBody,
      incomingHeaders: {
        authorization: 'Bearer gateway-key-must-drop',
        'x-api-key': 'gateway-key-must-drop',
        'x-custom': 'keep-me',
        cookie: 'a=b',
      },
      target: target(),
      searchLocal,
      fetchImpl,
    })
    expect(outcome.kind).toBe('upstream')
    if (outcome.kind !== 'upstream') return
    expect(outcome.contentType).toBe('application/json')
    expect(JSON.parse(outcome.body.toString('utf8')).output).toBe('OpenAI news from the relay')
    expect(searchLocal).not.toHaveBeenCalled()
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ]
    expect(url).toBe('https://relay.example.com/v1/alpha/search')
    expect(init.method).toBe('POST')
    expect(Buffer.from(init.body as Uint8Array).toString('utf8')).toBe(rawBody.toString('utf8'))
    const headers = init.headers as Record<string, string>
    expect(headers.authorization).toBe('Bearer relay-secret-key')
    expect(headers['x-api-key']).toBeUndefined()
    expect(headers.cookie).toBeUndefined()
    expect(headers['x-custom']).toBe('keep-me')
  })

  it('供应商搜索失败时不返回错误状态，带原因说明回落本仓搜索', async () => {
    const fetchImpl = vi.fn(async () => {
      return new Response('upstream exploded', { status: 502, statusText: 'Bad Gateway' })
    }) as unknown as typeof fetch
    const searchLocal = vi.fn(async (q: string) => `found for ${q}`)
    const outcome = await executeAlphaSearch({
      rawBody: bodyOf({ model: 'relay/gpt-5.5', commands: { search_query: [{ q: 'go1.27.1' }] } }),
      target: target(),
      searchLocal,
      fetchImpl,
    })
    expect(outcome.kind).toBe('local')
    if (outcome.kind !== 'local') return
    expect(outcome.status).toBe(200)
    expect(outcome.output).toContain(
      "Relay's web search failed (502 Bad Gateway: upstream exploded)",
    )
    expect(outcome.output).toContain('magpie searched in its place.')
    expect(outcome.output).toContain('found for go1.27.1')
    expect(outcome.failureReason).toContain('502')
    expect(searchLocal).toHaveBeenCalledWith('go1.27.1')
  })

  it('search=no 时直接用本仓搜索，不请求供应商', async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch
    const outcome = await executeAlphaSearch({
      rawBody: bodyOf({
        model: 'relay/gpt-5.5',
        commands: { search_query: [{ q: 'a' }, { q: 'b' }] },
      }),
      target: target({ search: false }),
      searchLocal: async (q) => `r:${q}`,
      fetchImpl,
    })
    expect(outcome.kind).toBe('local')
    if (outcome.kind !== 'local') return
    expect(outcome.output).toBe('Search: a\nr:a\n\nSearch: b\nr:b')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('没有查询时用 200 工具输出说明能做什么，非法请求才 4xx', async () => {
    const searchLocal = vi.fn(async () => '')
    const empty = await executeAlphaSearch({
      rawBody: bodyOf({ model: 'relay/gpt-5.5', commands: { open: [{ ref_id: '1' }] } }),
      target: null,
      searchLocal,
    })
    expect(empty.kind).toBe('local')
    if (empty.kind === 'local') {
      expect(empty.status).toBe(200)
      expect(empty.output).toContain('can only search the web for relay/gpt-5.5')
      expect(empty.output).toContain('give web.run a search_query')
    }
    expect(searchLocal).not.toHaveBeenCalled()

    const badJson = await executeAlphaSearch({
      rawBody: Buffer.from('{oops'),
      target: null,
      searchLocal,
    })
    expect(badJson).toMatchObject({ kind: 'invalid', status: 400 })
    const noModel = await executeAlphaSearch({
      rawBody: bodyOf({ commands: { search_query: [{ q: 'x' }] } }),
      target: null,
      searchLocal,
    })
    expect(noModel).toMatchObject({ kind: 'invalid', status: 400 })
    const disabled = await executeAlphaSearch({
      rawBody: bodyOf({ model: 'gpt-5.5', commands: { search_query: [{ q: 'x' }] } }),
      target: target({ disabledModels: ['gpt-5.5'] }),
      searchLocal,
    })
    expect(disabled).toMatchObject({ kind: 'invalid', status: 403 })
  })

  it('路由组候选按顺序逐级回退，前一个失败后一个成功即返回上游结果', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('first exploded', { status: 502, statusText: 'Bad Gateway' }),
      )
      .mockResolvedValueOnce(
        new Response('{"output":"second provider result"}', {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      ) as unknown as typeof fetch
    const searchLocal = vi.fn(async () => 'local should not run')
    const outcome = await executeAlphaSearch({
      rawBody: bodyOf({
        model: 'group/search',
        commands: { search_query: [{ q: 'today ai news' }] },
      }),
      targets: [
        target({
          providerId: 'first',
          providerName: 'First',
          baseUrl: 'https://first.example.com/v1',
        }),
        target({
          providerId: 'second',
          providerName: 'Second',
          baseUrl: 'https://second.example.com/v1',
        }),
      ],
      searchLocal,
      fetchImpl,
    })
    expect(outcome).toMatchObject({ kind: 'upstream', providerId: 'second', status: 200 })
    if (outcome.kind !== 'upstream') return
    expect(JSON.parse(outcome.body.toString('utf8')).output).toBe('second provider result')
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    const urls = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls.map(
      (call) => call[0],
    )
    expect(urls).toEqual([
      'https://first.example.com/v1/alpha/search',
      'https://second.example.com/v1/alpha/search',
    ])
    expect(searchLocal).not.toHaveBeenCalled()
  })

  it('路由组候选跳过未开启搜索的成员；全部失败才回落本仓搜索并带全部失败原因', async () => {
    const rawBody = bodyOf({
      model: 'group/search',
      commands: { search_query: [{ q: 'fallback check' }] },
    })
    const skippedFetch = vi.fn(async () => new Response('never', { status: 200 }))
    const skipped = await executeAlphaSearch({
      rawBody,
      targets: [
        target({ providerId: 'nosearch', providerName: 'NoSearch', search: false }),
        target({ providerId: 'searcher', providerName: 'Searcher' }),
      ],
      searchLocal: async () => 'unused',
      fetchImpl: skippedFetch as unknown as typeof fetch,
    })
    expect(skipped.kind).toBe('upstream')
    expect(skippedFetch).toHaveBeenCalledTimes(1)

    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response('boom one', { status: 500, statusText: 'Error' }))
      .mockResolvedValueOnce(new Response('boom two', { status: 503, statusText: 'Unavailable' }))
      .mockResolvedValueOnce(
        new Response('should not reach', { status: 200 }),
      ) as unknown as typeof fetch
    const searchLocal = vi.fn(async (q: string) => `found ${q}`)
    const outcome = await executeAlphaSearch({
      rawBody,
      targets: [
        target({ providerId: 'first', providerName: 'First' }),
        target({ providerId: 'second', providerName: 'Second' }),
        target({ providerId: 'off', providerName: 'Off', search: false }),
      ],
      searchLocal,
      fetchImpl,
    })
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    expect(outcome.kind).toBe('local')
    if (outcome.kind !== 'local') return
    expect(outcome.output).toContain("First's web search failed (500 Error: boom one)")
    expect(outcome.output).toContain("Second's web search failed (503 Unavailable: boom two)")
    expect(outcome.output).toContain('found fallback check')
    expect(outcome.failureReason).toContain('boom one')
    expect(outcome.failureReason).toContain('boom two')
    expect(searchLocal).toHaveBeenCalledWith('fallback check')
  })

  it('空的路由组候选列表等同没有候选，直接走本仓搜索', async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch
    const searchLocal = vi.fn(async (q: string) => `local:${q}`)
    const outcome = await executeAlphaSearch({
      rawBody: bodyOf({
        model: 'group/missing',
        commands: { search_query: [{ q: 'x' }] },
      }),
      targets: [],
      searchLocal,
      fetchImpl,
    })
    expect(outcome.kind).toBe('local')
    expect(searchLocal).toHaveBeenCalledWith('x')
    expect(fetchImpl).not.toHaveBeenCalled()
  })
})

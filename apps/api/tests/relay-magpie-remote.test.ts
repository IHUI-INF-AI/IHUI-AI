// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { describe, expect, it, vi } from 'vitest'
import {
  RemoteMagpieError,
  buildLanRediscoveryCandidates,
  discoverRemoteMagpieModels,
  discoverRemoteMagpieRoutingGroups,
  fetchRemoteMagpieQuotas,
  namespacedRemoteModelId,
  normalizeRemoteMagpieRoot,
  rediscoverRemoteMagpieOnLan,
  refreshRemoteMagpieQuotas,
  remoteMagpieSystemOneUrl,
} from '../src/services/relay-magpie-remote.js'
import type { ensureSafeFetchUrl, safeFetch } from '../src/utils/ssrf-guard.js'

describe('Remote magpie 地址规范化与模型探测', () => {
  it('规范化地址：允许 LAN http、剥掉尾部 /v1，公网 http 与带凭据地址拒绝', () => {
    expect(normalizeRemoteMagpieRoot('http://192.168.1.20:3425')).toBe('http://192.168.1.20:3425')
    expect(normalizeRemoteMagpieRoot('https://magpie.example.com/v1/')).toBe(
      'https://magpie.example.com',
    )
    expect(normalizeRemoteMagpieRoot('http://127.0.0.1:3425/v1')).toBe('http://127.0.0.1:3425')
    expect(() => normalizeRemoteMagpieRoot('http://magpie.example.com')).toThrow(RemoteMagpieError)
    expect(() => normalizeRemoteMagpieRoot('')).toThrow('缺少远程 Magpie 地址')
    expect(() => normalizeRemoteMagpieRoot('https://u:p@magpie.example.com')).toThrow(
      '不能包含用户名或密码',
    )
    expect(() => normalizeRemoteMagpieRoot('https://magpie.example.com?x=1')).toThrow(
      '不能包含查询参数或片段',
    )
    expect(() => normalizeRemoteMagpieRoot('ftp://magpie.example.com')).toThrow('只支持 http/https')
  })

  it('远端 System One 地址自动落在 /v1/systemone，尾斜杠不叠加', () => {
    expect(remoteMagpieSystemOneUrl('http://192.168.1.20:3425')).toBe(
      'http://192.168.1.20:3425/v1/systemone',
    )
    expect(remoteMagpieSystemOneUrl('https://magpie.example.com/')).toBe(
      'https://magpie.example.com/v1/systemone',
    )
  })

  it('远端模型 id 加 Provider 命名空间，已有前缀不重复叠加', () => {
    expect(namespacedRemoteModelId('office', 'relay-a/claude-sonnet-5')).toBe(
      'office/relay-a/claude-sonnet-5',
    )
    expect(namespacedRemoteModelId('office', 'office/relay-a/claude-sonnet-5')).toBe(
      'office/relay-a/claude-sonnet-5',
    )
    expect(namespacedRemoteModelId('office', 'gpt-5.5')).toBe('office/gpt-5.5')
    expect(namespacedRemoteModelId('', 'gpt-5.5')).toBe('gpt-5.5')
  })

  it('探测 /v1/magpie/routing-groups：解析并去重非法 slug，不支持或失败时回落空列表', async () => {
    const fetcher = vi.fn(
      async (..._args: any[]) =>
        new Response(
          JSON.stringify({
            groups: [
              {
                slug: 'daily',
                displayName: '日常',
                strategy: 'order',
                enabled: true,
                members: [{ model: 'relay-a/claude-sonnet-5', priority: 1 }],
              },
              { slug: 'daily' },
              { slug: 'Bad_Slug!' },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    )
    const ensureSafe = vi.fn(async () => undefined)
    const result = await discoverRemoteMagpieRoutingGroups(
      { rootUrl: 'http://192.168.1.20:3425', apiKey: 'sk-magpie-secret' },
      {
        fetcher: fetcher as unknown as typeof safeFetch,
        ensureSafe: ensureSafe as unknown as typeof ensureSafeFetchUrl,
      },
    )
    expect(result).toEqual([
      {
        slug: 'daily',
        displayName: '日常',
        strategy: 'order',
        enabled: true,
        members: [{ model: 'relay-a/claude-sonnet-5', priority: 1 }],
      },
    ])
    expect(fetcher.mock.calls[0]?.[0]).toBe('http://192.168.1.20:3425/v1/magpie/routing-groups')

    const notFound = vi.fn(async () => new Response('nope', { status: 404 }))
    await expect(
      discoverRemoteMagpieRoutingGroups(
        { rootUrl: 'http://192.168.1.20:3425', apiKey: 'sk-magpie-secret' },
        {
          fetcher: notFound as unknown as typeof safeFetch,
          ensureSafe: ensureSafe as unknown as typeof ensureSafeFetchUrl,
        },
      ),
    ).resolves.toEqual([])
  })

  it('探测 /v1/models：携带 Bearer、走允许局域网的安全校验并解析模型', async () => {
    const fetcher = vi.fn(
      async (..._args: any[]) =>
        new Response(
          JSON.stringify({
            data: [
              { id: 'claude-sonnet-5', name: 'Claude Sonnet 5' },
              { id: 'gpt-5.5' },
              { id: 'claude-sonnet-5' },
              { id: 'bailian/decision-model', kind: 'decision' },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    )
    const ensureSafe = vi.fn(async () => undefined)
    const result = await discoverRemoteMagpieModels(
      { rootUrl: 'http://192.168.1.20:3425/v1', apiKey: 'sk-magpie-secret' },
      {
        fetcher: fetcher as unknown as typeof safeFetch,
        ensureSafe: ensureSafe as unknown as typeof ensureSafeFetchUrl,
      },
    )
    expect(result).toEqual({
      rootUrl: 'http://192.168.1.20:3425',
      baseUrl: 'http://192.168.1.20:3425/v1',
      models: [
        { id: 'claude-sonnet-5', name: 'Claude Sonnet 5' },
        { id: 'gpt-5.5' },
        { id: 'bailian/decision-model', kind: 'decision' },
      ],
    })
    expect(ensureSafe).toHaveBeenCalledWith('http://192.168.1.20:3425/v1/models?kind=all', {
      allowPrivate: true,
      allowCustomPort: true,
    })
    const [url, init, opts] = fetcher.mock.calls[0] as unknown as [
      string,
      RequestInit,
      Record<string, unknown>,
    ]
    expect(url).toBe('http://192.168.1.20:3425/v1/models?kind=all')
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer sk-magpie-secret')
    expect(opts).toEqual({ allowPrivate: true, allowCustomPort: true })
  })

  it('探测失败：缺 Key、HTTP 非 2xx、非法 JSON、空模型列表均明确报错', async () => {
    const deps = {
      ensureSafe: vi.fn(async () => undefined) as unknown as typeof ensureSafeFetchUrl,
    }
    await expect(
      discoverRemoteMagpieModels({ rootUrl: 'https://magpie.example.com', apiKey: ' ' }, deps),
    ).rejects.toMatchObject({ statusCode: 400, code: 'remote_magpie_key_required' })

    await expect(
      discoverRemoteMagpieModels(
        { rootUrl: 'https://magpie.example.com', apiKey: 'k' },
        {
          ...deps,
          fetcher: (async () =>
            new Response('denied', { status: 401 })) as unknown as typeof safeFetch,
        },
      ),
    ).rejects.toMatchObject({ statusCode: 502, code: 'remote_magpie_unreachable' })

    await expect(
      discoverRemoteMagpieModels(
        { rootUrl: 'https://magpie.example.com', apiKey: 'k' },
        {
          ...deps,
          fetcher: (async () =>
            new Response('not-json', { status: 200 })) as unknown as typeof safeFetch,
        },
      ),
    ).rejects.toMatchObject({ statusCode: 502, code: 'remote_magpie_invalid_response' })

    await expect(
      discoverRemoteMagpieModels(
        { rootUrl: 'https://magpie.example.com', apiKey: 'k' },
        {
          ...deps,
          fetcher: (async () =>
            new Response(JSON.stringify({ data: [] }), {
              status: 200,
            })) as unknown as typeof safeFetch,
        },
      ),
    ).rejects.toMatchObject({ statusCode: 502, code: 'remote_magpie_no_models' })

    await expect(
      discoverRemoteMagpieModels(
        { rootUrl: 'https://magpie.example.com', apiKey: 'k' },
        {
          ensureSafe: vi.fn(async () => {
            throw new Error('SSRF blocked')
          }) as unknown as typeof ensureSafeFetchUrl,
        },
      ),
    ).rejects.toMatchObject({ statusCode: 502, code: 'remote_magpie_unreachable' })
  })

  it('配额卡片：白名单字段归一、clamp 百分比、忽略未知字段与重复 id', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = []
    const deps = {
      ensureSafe: vi.fn(async () => undefined) as unknown as typeof ensureSafeFetchUrl,
      fetcher: (async (url: string, init?: RequestInit) => {
        calls.push({ url, init })
        return new Response(
          JSON.stringify({
            cards: [
              {
                id: 'codex',
                name: 'Codex',
                provider: 'openai',
                plan: 'plus',
                status: 'ok',
                remainingPercent: 72.35,
                resetsAt: 1766300000,
                secretToken: 'should-be-dropped',
                windows: [{ usedPercent: 27.6, window: '5h' }],
              },
              { key: 'claude', vendor: 'anthropic', usedPercent: 140, nested: { a: 1 } },
              { id: 'codex', name: '重复的' },
              'invalid-row',
            ],
          }),
          { status: 200 },
        )
      }) as unknown as typeof safeFetch,
    }
    const result = await fetchRemoteMagpieQuotas(
      { rootUrl: 'http://192.168.1.20:3425/v1', apiKey: 'sk-magpie-q' },
      deps,
    )
    expect(result.rootUrl).toBe('http://192.168.1.20:3425')
    expect(result.cards).toEqual([
      {
        id: 'codex',
        name: 'Codex',
        provider: 'openai',
        kind: '',
        plan: 'plus',
        status: 'ok',
        remainingPercent: 72.4,
        usedPercent: 27.6,
        resetsAt: '1766300000',
        window: '5h',
        note: null,
      },
      {
        id: 'claude',
        name: 'claude',
        provider: 'anthropic',
        kind: '',
        plan: '',
        status: '',
        remainingPercent: null,
        usedPercent: 100,
        resetsAt: null,
        window: null,
        note: null,
      },
    ])
    expect(calls[0]?.url).toBe('http://192.168.1.20:3425/v1/magpie/quotas/cards')
    expect(calls[0]?.init?.method).toBe('GET')
    expect(JSON.stringify(result)).not.toContain('should-be-dropped')
  })

  it('刷新配额：POST refresh（可带 cardId）后回读 cards，超长 cardId 拒绝', async () => {
    const calls: Array<{ url: string; method?: string; body?: string }> = []
    const deps = {
      ensureSafe: vi.fn(async () => undefined) as unknown as typeof ensureSafeFetchUrl,
      fetcher: (async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method, body: String(init?.body ?? '') })
        if (url.endsWith('/quotas/refresh')) return new Response('{}', { status: 200 })
        return new Response(JSON.stringify([{ id: 'codex', remainingPercent: 80 }]), {
          status: 200,
        })
      }) as unknown as typeof safeFetch,
    }
    const result = await refreshRemoteMagpieQuotas(
      { rootUrl: 'https://magpie.example.com', apiKey: 'sk-magpie-q', cardId: 'codex' },
      deps,
    )
    expect(result.cards).toHaveLength(1)
    expect(result.cards[0]?.remainingPercent).toBe(80)
    expect(calls).toEqual([
      {
        url: 'https://magpie.example.com/v1/magpie/quotas/refresh',
        method: 'POST',
        body: JSON.stringify({ id: 'codex' }),
      },
      {
        url: 'https://magpie.example.com/v1/magpie/quotas/cards',
        method: 'GET',
        body: '',
      },
    ])
    await expect(
      refreshRemoteMagpieQuotas(
        { rootUrl: 'https://magpie.example.com', apiKey: 'k', cardId: 'x'.repeat(201) },
        deps,
      ),
    ).rejects.toMatchObject({ statusCode: 400, code: 'remote_magpie_card_id_invalid' })
    await expect(
      fetchRemoteMagpieQuotas({ rootUrl: 'https://magpie.example.com', apiKey: ' ' }, deps),
    ).rejects.toMatchObject({ statusCode: 400, code: 'remote_magpie_key_required' })
  })

  it('局域网重连：私网 IPv4 生成同网段候选（排除旧 IP），域名/Tailscale 不扫描', () => {
    const interfaces = {
      eth0: [
        {
          address: '192.168.1.50',
          netmask: '255.255.255.0',
          family: 'IPv4',
          mac: '00:00:00:00:00:00',
          internal: false,
          cidr: '192.168.1.50/24',
        },
      ],
      eth1: [
        {
          address: '10.0.0.7',
          netmask: '255.255.255.0',
          family: 'IPv4',
          mac: '00:00:00:00:00:01',
          internal: false,
          cidr: '10.0.0.7/24',
        },
      ],
      tailscale0: [
        {
          address: '100.64.1.2',
          netmask: '255.255.255.255',
          family: 'IPv4',
          mac: '00:00:00:00:00:02',
          internal: false,
          cidr: '100.64.1.2/32',
        },
      ],
    } as unknown as ReturnType<typeof import('node:os').networkInterfaces>
    const candidates = buildLanRediscoveryCandidates('http://192.168.1.20:3425', interfaces)
    expect(candidates).toHaveLength(505)
    expect(candidates).toContain('http://192.168.1.1:3425')
    expect(candidates).toContain('http://192.168.1.254:3425')
    expect(candidates).toContain('http://10.0.0.1:3425')
    expect(candidates).not.toContain('http://192.168.1.20:3425')
    expect(candidates).not.toContain('http://192.168.1.50:3425')
    expect(candidates).not.toContain('http://10.0.0.7:3425')
    expect(candidates.some((u) => u.includes('100.64.'))).toBe(false)
    expect(buildLanRediscoveryCandidates('http://office.local:3425', interfaces)).toEqual([])
    expect(buildLanRediscoveryCandidates('http://100.64.1.2:3425', interfaces)).toEqual([])
  })

  it('局域网重连：挑选唯一应答同一 Key 的新 IP，失败候选静默跳过', async () => {
    const interfaces = {
      eth0: [
        {
          address: '192.168.1.50',
          netmask: '255.255.255.0',
          family: 'IPv4',
          mac: '00:00:00:00:00:00',
          internal: false,
          cidr: '192.168.1.50/24',
        },
      ],
    } as unknown as ReturnType<typeof import('node:os').networkInterfaces>
    const calls: string[] = []
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push(url)
      const auth = (init?.headers as Record<string, string> | undefined)?.authorization
      if (
        url === 'http://192.168.1.42:3425/v1/models?kind=all' &&
        auth === 'Bearer sk-magpie-same'
      ) {
        return new Response(JSON.stringify({ data: [{ id: 'office/gpt-5.5' }] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response('unauthorized', { status: 401 })
    })
    const ensureSafe = vi.fn(async () => undefined)
    const result = await rediscoverRemoteMagpieOnLan(
      { rootUrl: 'http://192.168.1.20:3425', apiKey: 'sk-magpie-same' },
      {
        interfaces,
        concurrency: 8,
        timeoutMs: 300,
        fetcher: fetcher as unknown as typeof safeFetch,
        ensureSafe: ensureSafe as unknown as typeof ensureSafeFetchUrl,
      },
    )
    expect(result).toMatchObject({
      rootUrl: 'http://192.168.1.42:3425',
      baseUrl: 'http://192.168.1.42:3425/v1',
      models: [{ id: 'office/gpt-5.5' }],
    })
    expect(calls).toContain('http://192.168.1.42:3425/v1/models?kind=all')
    expect(calls.length).toBeLessThan(253)

    const none = await rediscoverRemoteMagpieOnLan(
      { rootUrl: 'http://office.local:3425', apiKey: 'sk-magpie-same' },
      { interfaces, fetcher: fetcher as unknown as typeof safeFetch },
    )
    expect(none).toBeNull()
  })
})

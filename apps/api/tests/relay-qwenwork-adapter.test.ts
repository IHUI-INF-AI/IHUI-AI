// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, vi } from 'vitest'
import {
  qwenworkAdapter,
  QWENWORK_CHAT_CONTRACT_UNVERIFIED,
  resolveQwenworkApiOrigin,
  __test__,
} from '../src/services/upstream-adapters/qwenwork-adapter.js'
import type { AdapterAccountContext } from '../src/services/relay-upstream-adapters.js'

function ctx(overrides: Partial<AdapterAccountContext['credentials']> = {}): AdapterAccountContext {
  return {
    row: {
      id: 'row-1',
      providerCode: 'qwenwork',
      uid: 'uid-1',
      secretsEnc: null,
      extraMetadata: {},
    } as AdapterAccountContext['row'],
    credentials: {
      token: 'tok-test',
      refreshToken: 'rt-test',
      cookies: [],
      secrets: { endpoints: { apiOrigin: 'https://gateway.qwenwork.cn' } },
      ...overrides,
    },
  }
}

describe('qwenwork adapter: 配额与健康检查', () => {
  it('account-context 的 data.quota.remaining 直接作为余量（0 是真实零额度）', async () => {
    const fetchImpl = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          data: {
            quota: { total: null, used: null, remaining: 0, exceeded: true },
            plan: { name: '个人免费版', next_refresh_date: null },
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )
    })
    const r = await qwenworkAdapter.getQuota!(ctx(), {
      fetchImpl: fetchImpl as unknown as typeof fetch,
    })
    expect(r.ok).toBe(true)
    expect(r.quota?.remaining).toBe(0)
    expect(r.quota?.subscriptionName).toBe('个人免费版')
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain('/api/v1/adapter/user/account-context?include=quota,plan')
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer tok-test')
  })

  it('响应缺 remaining 时不冒充零', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ data: {} }), { status: 200 }))
    const r = await qwenworkAdapter.getQuota!(ctx(), {
      fetchImpl: fetchImpl as unknown as typeof fetch,
    })
    expect(r.ok).toBe(false)
    expect(r.quota).toBeUndefined()
  })

  it('健康检查 401 判明确拒收，5xx 判未判定', async () => {
    const f401 = vi.fn(async () => new Response('unauthorized', { status: 401 }))
    const r401 = await qwenworkAdapter.checkHealth(ctx(), {
      fetchImpl: f401 as unknown as typeof fetch,
    })
    expect(r401.ok).toBe(false)
    expect(r401.authFailed).toBe(true)
    const f500 = vi.fn(async () => new Response('oops', { status: 500 }))
    const r500 = await qwenworkAdapter.checkHealth(ctx(), {
      fetchImpl: f500 as unknown as typeof fetch,
    })
    expect(r500.ok).toBe(false)
    expect(r500.indeterminate).toBe(true)
    expect(r500.authFailed).toBe(false)
  })
})

describe('qwenwork adapter: 刷新与失败分类', () => {
  it('刷新发 deviceToken/refresh，解析轮换后的 token/refreshToken/expiresAt', async () => {
    const fetchImpl = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          device_token: 'new-token',
          refresh_token: 'new-rt',
          expires_at: '2027-01-01T05:36:27.000Z',
        }),
        { status: 200 },
      )
    })
    const r = await qwenworkAdapter.refreshToken!(ctx(), {
      fetchImpl: fetchImpl as unknown as typeof fetch,
    })
    expect(r?.token).toBe('new-token')
    expect(r?.refreshToken).toBe('new-rt')
    expect(r?.expiresAt?.toISOString()).toBe('2027-01-01T05:36:27.000Z')
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://gateway.qwenwork.cn/api/v1/deviceToken/refresh')
    expect(JSON.parse(String(init.body))).toEqual({ refresh_token: 'rt-test' })
  })

  it('chat 直连契约未取证必须明确抛错，不伪造成功', () => {
    expect(() => qwenworkAdapter.buildChatRequest(ctx(), { model: 'qwen', messages: [] })).toThrow(
      QWENWORK_CHAT_CONTRACT_UNVERIFIED,
    )
  })

  it('402 与额度文案归 credit，401 归 session_dead', () => {
    const classify = qwenworkAdapter.classifyUpstreamFailure!
    expect(classify(402, '').kind).toBe('credit')
    expect(classify(403, '{"errorCode":"402_personal"}').kind).toBe('credit')
    expect(classify(401, 'invalid token').kind).toBe('session_dead')
    expect(classify(500, 'internal error').kind).toBe('server')
  })

  it('只接受 qwenwork.cn 的 HTTPS 端点', () => {
    expect(resolveQwenworkApiOrigin(ctx())).toBe('https://gateway.qwenwork.cn')
    const evil = ctx({ secrets: { endpoints: { apiOrigin: 'https://evil.example.com' } } })
    expect(resolveQwenworkApiOrigin(evil)).toBe('https://gateway.qwenwork.cn')
    expect(__test__.safeApiOrigin('http://gateway.qwenwork.cn')).toBeNull()
  })

  it('模型目录解析 chat-modes catalog 的 key/展示名/倍率/窗口/视觉能力', async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            schema_version: 2,
            catalog: [
              {
                key: 'flash',
                enable: true,
                format: 'openai/chat-completions',
                harness: 'oc',
                price_factor: 0.1,
                max_input_tokens: 1000000,
                is_vl: true,
                is_reasoning: true,
                i18n: { display_name: { zh: '标准', en: 'Standard' } },
                badges: [{ kind: 'promotion', labels: { zh: '会员限免', en: 'Free for Members' } }],
              },
              {
                key: 'pro',
                enable: true,
                price_factor: 1,
                max_input_tokens: 1000000,
                is_vl: false,
                i18n: { display_name: { en: 'Pro' } },
              },
              { key: 'disabled-one', enable: false, price_factor: 0 },
              { key: 'flash', enable: true, price_factor: 99 },
            ],
          }),
          { status: 200 },
        ),
    )
    const r = await qwenworkAdapter.listModelsDetailed!(ctx(), {
      fetchImpl: fetchImpl as unknown as typeof fetch,
    })
    expect(r.ok).toBe(true)
    expect(r.models).toHaveLength(2)
    expect(r.models![0]).toMatchObject({
      id: 'flash',
      name: '标准',
      pointsMultiplier: 0.1,
      contextLength: 1000000,
      supportsVision: true,
      rawMetadata: {
        display_name: { zh: '标准', en: 'Standard' },
        price_factor: 0.1,
        badges: [{ kind: 'promotion', labels: { zh: '会员限免', en: 'Free for Members' } }],
      },
    })
    expect(r.models![1]).toMatchObject({
      id: 'pro',
      name: 'Pro',
      pointsMultiplier: 1,
      supportsVision: false,
    })
    const [url] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://gateway.qwenwork.cn/api/desktop/chat-modes')
  })

  it('模型目录缺 catalog 或全禁用时返回 ok:false，不据此清空', async () => {
    const bad = vi.fn(async () => new Response('{}', { status: 200 }))
    const r1 = await qwenworkAdapter.listModelsDetailed!(ctx(), {
      fetchImpl: bad as unknown as typeof fetch,
    })
    expect(r1.ok).toBe(false)
    const empty = vi.fn(
      async () =>
        new Response(JSON.stringify({ catalog: [{ key: 'x', enable: false }] }), { status: 200 }),
    )
    const r2 = await qwenworkAdapter.listModelsDetailed!(ctx(), {
      fetchImpl: empty as unknown as typeof fetch,
    })
    expect(r2.ok).toBe(false)
  })

  it('extractContextQuota 解析套餐与余量', () => {
    const r = __test__.extractContextQuota({
      data: { quota: { remaining: 12, used: 3, total: 15 }, plan: { name: '个人标准版' } },
    })
    expect(r).toMatchObject({ remaining: 12, used: 3, total: 15, subscriptionName: '个人标准版' })
  })
})

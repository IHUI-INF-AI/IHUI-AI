// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import type { MagpieProviderView } from '../src/services/relay-magpie-admin-providers.js'
import {
  MagpieGatewayApiError,
  assertQuotaVisible,
  buildAccountRows,
  buildLimitPayload,
  buildMagpieStatusline,
  buildQuotaCards,
  buildRoutingGroupView,
  filterProvidersForQuotaScope,
  parseRoutingGroupMembersInput,
  parseRoutingGroupWriteBody,
  buildQuotaEntries,
  filterProvidersForQuotaScope,
  modelAllowed,
  normalizeQuotaWindows,
  QUOTA_REFRESH_COOLDOWN_MS,
  quotaRefreshDecision,
  shortQuotaWindowName,
  type GatewayKeyPolicyRow,
} from '../src/services/relay-magpie-remote-serving.js'

const provider = {
  id: 'acme',
  name: 'Acme',
  models: [
    { id: 'acme/chat-a', isRelayPublic: true, enabled: true },
    { id: 'chat-b', isRelayPublic: true, enabled: true },
    { id: 'hidden', isRelayPublic: false, enabled: true },
  ],
  accounts: [
    {
      id: 'a1',
      name: 'acct',
      user: 'u@example.com',
      alias: '主力',
      on: true,
      windows: [
        { name: '5 hours', used: 38, resetsAt: '2026-12-22T00:00:00Z' },
        { name: 'Weekly', used: 59 },
      ],
    },
  ],
  keyList: [
    { id: 'k1', name: 'key1', on: true, off: false, plan: 'pro', balance: 12.5 },
    { id: 'k2', name: 'key2', on: false, off: true },
  ],
} as unknown as MagpieProviderView

describe('Magpie 远端只读服务纯构造', () => {
  it('accounts 只输出标识与模型名，过滤未公开模型并按调用者白名单裁剪', () => {
    const rows = buildAccountRows([provider], { includeModels: true })
    expect(rows.map((r) => r.pin)).toEqual(['acme/a1', 'acme/k1', 'acme/k2'])
    expect(rows[0]).toMatchObject({
      provider: 'acme',
      id: 'a1',
      kind: 'account',
      label: '主力',
      user: 'u@example.com',
      on: true,
    })
    expect(rows[0]!.models).toEqual(['chat-a', 'chat-b'])
    expect(rows[1]).toMatchObject({ kind: 'key', on: true, models: ['chat-a', 'chat-b'] })
    expect(rows[2]).toMatchObject({ kind: 'key', on: false })
    expect(JSON.stringify(rows)).not.toContain('secret')
    const limited = buildAccountRows([provider], {
      includeModels: true,
      allowedModels: ['acme/chat-a'],
    })
    expect(limited[0]!.models).toEqual(['chat-a'])
    expect(modelAllowed('chat-a', ['acme/*'], 'acme')).toBe(true)
    expect(modelAllowed('chat-a', ['acme/chat-b'], 'acme')).toBe(false)
    const filtered = buildAccountRows([provider], { provider: 'nope' })
    expect(filtered).toEqual([])
  })

  it('limit 区分完整 Key 与受限 Key，输出窗口/余额/模型限制且无密钥', () => {
    const fullRow: GatewayKeyPolicyRow = {
      id: 'key-id',
      userId: 'u1',
      name: 'full',
      key: 'ihui_abc',
      permissions: [],
      allowedModels: null,
      tokenBalance: -1,
      tokenUsedTotal: 0,
      costBalanceCents: -1,
      costUsedTotalCents: 0,
    }
    const full = buildLimitPayload(fullRow, [provider])
    expect(full.full).toBe(true)
    expect(full.limited).toBe(false)
    expect(full.limits).toEqual([])
    expect((full.key as Record<string, unknown>).id).toBe('key-id')

    const restricted = buildLimitPayload(
      {
        ...fullRow,
        permissions: ['magpie:quotas'],
        allowedModels: ['acme/chat-a'],
        rateLimit5h: 100,
        rateLimit1d: 500,
        tokenBalance: 5000,
        tokenUsedTotal: 120,
        costBalanceCents: 12.5,
        costUsedTotalCents: 1.5,
        expiresAt: '2099-01-01T00:00:00Z',
      },
      [provider],
    )
    expect(restricted.full).toBe(false)
    expect(restricted.limited).toBe(true)
    expect(restricted.heldTo).toEqual(['budget', 'models'])
    expect(restricted.limits).toHaveLength(4)
    expect(restricted.models).toEqual(['acme/chat-a'])
    expect(JSON.stringify(restricted)).not.toContain('secret')
  })

  it('受限 Key 未开配额可见时 403 gateway_key_held，授权后可读', () => {
    const held: GatewayKeyPolicyRow = {
      id: 'k',
      userId: 'u',
      name: 'held',
      key: 'ihui_x',
      permissions: [],
      allowedModels: ['acme/chat-a'],
      tokenBalance: -1,
      tokenUsedTotal: 0,
      costBalanceCents: -1,
      costUsedTotalCents: 0,
    }
    try {
      assertQuotaVisible(held)
      throw new Error('应当被拒绝')
    } catch (e) {
      expect(e).toBeInstanceOf(MagpieGatewayApiError)
      expect((e as MagpieGatewayApiError).statusCode).toBe(403)
      expect((e as MagpieGatewayApiError).code).toBe('gateway_key_held')
    }
    expect(() => assertQuotaVisible({ ...held, permissions: ['magpie:quotas'] })).not.toThrow()
    expect(() => assertQuotaVisible({ ...held, allowedModels: null })).not.toThrow()
  })

  it('quotas 与 cards 归一窗口百分比，余额 Key 生成独立卡片，无凭据字段', () => {
    const windows = normalizeQuotaWindows([
      { name: '5 hours', usedPercent: 120 },
      { label: 'Weekly', remaining: 41 },
      { junk: true },
    ])
    expect(windows).toEqual([
      { name: '5 hours', used: 100, remaining: 0 },
      { name: 'Weekly', used: 59, remaining: 41 },
    ])
    const entries = buildQuotaEntries([provider])
    expect(entries).toHaveLength(2)
    expect(entries[0]).toMatchObject({
      provider: 'acme',
      kind: 'subscription',
      pin: 'acme/a1',
      on: true,
    })
    expect(entries[0]!.windows).toEqual([
      { name: '5 hours', used: 38, remaining: 62, resetsAt: '2026-12-22T00:00:00Z' },
      { name: 'Weekly', used: 59, remaining: 41 },
    ])
    expect(entries[1]).toMatchObject({ kind: 'key', balance: 12.5 })

    const cards = buildQuotaCards([provider])
    expect(cards).toHaveLength(2)
    expect(cards[0]).toMatchObject({
      id: 'acme/a1',
      provider: 'acme',
      usedPercent: 59,
      remainingPercent: 41,
      window: '5 hours',
      resetsAt: '2026-12-22T00:00:00Z',
    })
    expect(cards[1]).toMatchObject({
      id: 'acme/k1',
      kind: 'key',
      note: '余额 12.5',
    })
  })

  it('quotas 与 cards 透传 Key 余额趋势，不影响没有趋势的条目', () => {
    const trend = {
      points: [
        { at: '2026-12-21T00:00:00Z', amount: 12.5 },
        { at: '2026-12-22T00:00:00Z', amount: 10 },
      ],
    }
    const trends = new Map([['acme|k1', trend]])
    const entries = buildQuotaEntries([provider], { balanceTrends: trends })
    expect(entries[1]).toMatchObject({ kind: 'key', balance: 12.5, balanceTrend: trend })
    expect(entries[0]).not.toHaveProperty('balanceTrend')
    const cards = buildQuotaCards([provider], { balanceTrends: trends })
    expect(cards[1]).toMatchObject({
      id: 'acme/k1',
      kind: 'key',
      balance: 12.5,
      note: '余额 12.5',
      balanceTrend: trend,
    })
    expect(cards[0]).not.toHaveProperty('balanceTrend')
  })

  it('受限 Key 配额范围：只保留允许模型或点名路由组可用的 Provider 与账号', () => {
    const beta = {
      id: 'beta',
      name: 'Beta',
      models: [{ id: 'beta/model-b', isRelayPublic: true, enabled: true }],
      accounts: [{ id: 'b1', name: 'b', on: true, windows: [] }],
      keyList: [],
    } as unknown as MagpieProviderView
    const scopedProvider = {
      ...provider,
      accounts: [
        ...(provider.accounts ?? []),
        { id: 'a2', name: 'limited', on: true, allowedModels: ['acme/chat-b'], windows: [] },
      ],
    } as unknown as MagpieProviderView
    const providers = [scopedProvider, beta]
    expect(filterProvidersForQuotaScope(providers, ['acme/chat-a']).map((p) => p.id)).toEqual([
      'acme',
    ])
    expect(
      filterProvidersForQuotaScope(providers, ['acme/chat-a'])[0]!.accounts?.map((a) => a.id),
    ).toEqual(['a1'])
    expect(
      filterProvidersForQuotaScope(
        providers,
        ['group/daily'],
        [{ slug: 'daily', members: [{ model: 'beta/model-b' }] }],
      ).map((p) => p.id),
    ).toEqual(['beta'])
    expect(filterProvidersForQuotaScope(providers, ['acme/not-served'])).toEqual([])
    expect(filterProvidersForQuotaScope(providers, ['*']).map((p) => p.id)).toEqual([
      'acme',
      'beta',
    ])
    expect(filterProvidersForQuotaScope(providers, null).map((p) => p.id)).toEqual(['acme', 'beta'])
  })

  it('quotaRefreshDecision 同一张卡片 30 秒内节流、超时或首次放行', () => {
    expect(QUOTA_REFRESH_COOLDOWN_MS).toBe(30_000)
    expect(quotaRefreshDecision(undefined, 1000)).toBe('refresh')
    expect(quotaRefreshDecision(1000, 30_999)).toBe('throttled')
    expect(quotaRefreshDecision(1000, 31_000)).toBe('refresh')

    const cards = [
      {
        id: 'claude/a1',
        provider: 'claude',
        name: 'acct · claude',
        windows: [
          { name: '5 hours', used: 12 },
          { name: 'Weekly', used: 33 },
        ],
      },
      { id: 'relay/k1', provider: 'relay', name: 'k1 · relay', note: '余额 4.2' },
    ]
    expect(shortQuotaWindowName('5 hours')).toBe('5h')
    expect(shortQuotaWindowName('Weekly')).toBe('7d')
    const line = buildMagpieStatusline(cards)
    expect(line.model).toBeNull()
    expect(line.accounts).toEqual(cards)
    expect(line.text).toBe('claude acct 5h 12% 7d 33% | relay k1 余额 4.2')

    const withModel = buildMagpieStatusline(cards, {
      model: { display_name: 'Claude Opus 5', id: 'claude-opus-5' },
    })
    expect(withModel.model).toBe('Claude Opus 5')
    expect(withModel.text).toBe(line.text)
    expect(buildMagpieStatusline(cards, { model: 'gpt-6-luna' }).model).toBe('gpt-6-luna')
    expect(buildMagpieStatusline(cards, { session: { model: 'codex-5' } }).model).toBe('codex-5')
    expect(buildMagpieStatusline(cards, { model: { id: 'sonnet-6' } }).model).toBe('sonnet-6')
    expect(buildMagpieStatusline(cards, { model: { display_name: '  ' } }).model).toBeNull()
    expect(buildMagpieStatusline(cards, { model: 42 }).model).toBeNull()
    expect(buildMagpieStatusline(cards, { model: { name: '' } }).model).toBeNull()
  })

  it('路由组写入体解析：成员字符串/对象归一、字段校验、包裹解包与非法输入显式报错', () => {
    expect(
      parseRoutingGroupWriteBody(
        {
          group: {
            id: 'group/daily',
            displayName: ' 日常 ',
            strategy: 'order',
            enabled: false,
            stays: 'turn',
            classifier: 'claude',
            classifyPrompt: 'p',
            classifyImage: true,
            classifyTimeout: 999,
            rules: [{ when: 'x' }],
            members: [
              'gpt-6-luna',
              { model: 'group/sub', priority: 2.9, weight: 3, enabled: false },
            ],
          },
        },
        { requireSlug: true },
      ),
    ).toEqual({
      slug: 'daily',
      displayName: '日常',
      strategy: 'order',
      enabled: false,
      stays: 'turn',
      classifier: 'claude',
      classifyPrompt: 'p',
      classifyImage: true,
      classifyTimeout: 60,
      rules: [{ when: 'x' }],
      members: [
        { model: 'gpt-6-luna' },
        { model: 'group/sub', priority: 2, weight: 3, enabled: false },
      ],
    })

    expect(parseRoutingGroupMembersInput(['a', { model: 'b' }])).toEqual([
      { model: 'a' },
      { model: 'b' },
    ])
    expect(parseRoutingGroupMembersInput(['a', '', 'b'])).toBeNull()
    expect(parseRoutingGroupMembersInput([{ model: ' ' }])).toBeNull()
    expect(parseRoutingGroupMembersInput('a')).toBeNull()
    expect(() => parseRoutingGroupWriteBody({}, { requireSlug: true })).toThrow(/slug/)
    expect(() => parseRoutingGroupWriteBody({ slug: 'bad slug' })).toThrow(/slug/)
    expect(() => parseRoutingGroupWriteBody({ slug: 'ok', strategy: 1 })).toThrow(/strategy/)
    expect(() => parseRoutingGroupWriteBody({ slug: 'ok', enabled: 'yes' })).toThrow(/enabled/)
    expect(() => parseRoutingGroupWriteBody({ slug: 'ok', stays: 3 })).toThrow(/stays/)
    expect(() => parseRoutingGroupWriteBody({ slug: 'ok', classifyTimeout: 'x' })).toThrow(
      /classifyTimeout/,
    )
    expect(() => parseRoutingGroupWriteBody({ slug: 'ok', members: [{}] })).toThrow(/members/)
  })

  it('路由组投影：完整权限带策略字段与停用成员，受限 Key 裁剪允许模型并隐藏策略', () => {
    const group = {
      id: 'g1',
      slug: 'daily',
      displayName: '日常',
      strategy: 'order',
      enabled: true,
      remark: 'r',
      stays: 'turn',
      classifier: 'claude',
      classifyPrompt: 'secret',
      classifyImage: false,
      classifyTimeout: 12,
      rules: [{ when: 'x' }],
      members: [
        { model: 'gpt-6-luna', priority: 1, weight: 2, enabled: true },
        { model: 'group/sub', priority: 0, weight: 1, enabled: false },
      ],
    }
    const full = buildRoutingGroupView(group as never, true, null)
    expect(full).toMatchObject({
      id: 'daily',
      displayName: '日常',
      stays: 'turn',
      classifyPrompt: 'secret',
      rules: [{ when: 'x' }],
    })
    expect(full.members).toEqual([
      { model: 'gpt-6-luna', priority: 1, weight: 2, enabled: true },
      { model: 'group/sub', priority: 0, weight: 1, enabled: false },
    ])
    const restricted = buildRoutingGroupView(group as never, false, new Set(['gpt-6-luna']))
    expect(restricted.classifyPrompt).toBeUndefined()
    expect(restricted.classifyImage).toBeUndefined()
    expect(restricted.members).toEqual([{ model: 'gpt-6-luna', priority: 1, weight: 2 }])
    expect(buildRoutingGroupView(group as never, false, new Set(['other'])).members).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

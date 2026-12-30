// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 能力应用 · 只读能力运行时:三闸门 + 类型强转。
 *
 * 钉住的不是 happy path,而是"越权与漂移都过不去":
 *  - 白名单外的名字不执行;
 *  - 应用没声明的名字哪怕在白名单里也不执行;
 *  - 参数错一个键就整单拒绝,且 handler 一次都不被调用;
 *  - 字符串参数不会被"看起来像数字"误转(搜索词 "2024" 必须还是字符串)。
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findConversationsByUser: vi.fn(),
  countUnread: vi.fn(),
  findNotificationsByUser: vi.fn(),
  getDailyCreditsUsage: vi.fn(),
  listFiatRechargeChannels: vi.fn(),
  listUserUsdtPayments: vi.fn(),
  getFiatAccountSummary: vi.fn(),
}))

vi.mock('../src/db/chat-queries.js', () => ({
  findConversationsByUser: mocks.findConversationsByUser,
}))
vi.mock('../src/db/notification-queries.js', () => ({
  countUnread: mocks.countUnread,
  findNotificationsByUser: mocks.findNotificationsByUser,
}))
vi.mock('../src/services/credits-usage-service.js', () => ({
  getDailyCreditsUsage: mocks.getDailyCreditsUsage,
}))
vi.mock('../src/services/payment-channels.js', () => ({
  listFiatRechargeChannels: mocks.listFiatRechargeChannels,
}))
vi.mock('../src/services/payment-usdt-service.js', () => ({
  listUserUsdtPayments: mocks.listUserUsdtPayments,
}))
vi.mock('../src/services/fiat-account-service.js', () => ({
  getFiatAccountSummary: mocks.getFiatAccountSummary,
}))

import { coerceCallArgs, invokeCapabilityAppCall } from '../src/services/capability-app-actions.js'
import type { CapabilityAppCallName } from '@ihui/types'

const declaration = new Set<CapabilityAppCallName>([
  'conversations.recent',
  'notifications.recent',
  'usage.daily',
  'payments.rechargeRecommendation',
  'payments.recentOnchainOrders',
  'payments.fiatAccountSummary',
])

beforeEach(() => {
  vi.clearAllMocks()
})

describe('invokeCapabilityAppCall', () => {
  it('白名单外的能力名直接拒绝', async () => {
    const outcome = await invokeCapabilityAppCall({
      userId: 'u1',
      call: 'fs.readFile',
      args: { path: '/etc/passwd' },
      declaration,
    })
    expect(outcome.ok).toBe(false)
    if (!outcome.ok) expect(outcome.failure.code).toBe('unknown_call')
    expect(mocks.findConversationsByUser).not.toHaveBeenCalled()
  })

  it('应用未声明的能力即使白名单内也拒绝', async () => {
    const outcome = await invokeCapabilityAppCall({
      userId: 'u1',
      call: 'usage.daily',
      args: { days: '7' },
      declaration: new Set<CapabilityAppCallName>(['conversations.recent']),
    })
    expect(outcome.ok).toBe(false)
    if (!outcome.ok) expect(outcome.failure.code).toBe('undeclared_call')
    expect(mocks.getDailyCreditsUsage).not.toHaveBeenCalled()
  })

  it('参数不合法时整单拒绝,handler 不被调用', async () => {
    const outcome = await invokeCapabilityAppCall({
      userId: 'u1',
      call: 'conversations.recent',
      args: { limit: '999', userId: 'someone-else' },
      declaration,
    })
    expect(outcome.ok).toBe(false)
    if (!outcome.ok) expect(outcome.failure.code).toBe('invalid_args')
    expect(mocks.findConversationsByUser).not.toHaveBeenCalled()
  })

  it('成功时把用户作用域注入查询,并只回白名单字段', async () => {
    mocks.findConversationsByUser.mockResolvedValue({
      total: 3,
      list: [
        {
          id: 'c1',
          title: '会话一',
          model: 'gpt-5',
          messageCount: 4,
          lastMessageAt: new Date('2026-11-01T00:00:00.000Z'),
          updatedAt: new Date('2026-11-01T00:00:00.000Z'),
          createdAt: new Date('2026-10-01T00:00:00.000Z'),
        },
      ],
    })

    const outcome = await invokeCapabilityAppCall({
      userId: 'u1',
      call: 'conversations.recent',
      args: { limit: '5', search: '项目' },
      declaration,
    })

    expect(outcome.ok).toBe(true)
    const [userId, opts] = mocks.findConversationsByUser.mock.calls[0]!
    expect(userId).toBe('u1')
    expect(opts).toMatchObject({ page: 1, pageSize: 5, search: '项目' })
    if (outcome.ok) {
      const result = outcome.result as { total: number; items: Array<Record<string, unknown>> }
      expect(result.total).toBe(3)
      expect(result.items[0]).toMatchObject({ id: 'c1', title: '会话一', messageCount: 4 })
      expect(result.items[0]).not.toHaveProperty('systemPrompt')
    }
  })

  it('usage.daily 的 days 被夹到白名单范围', async () => {
    mocks.getDailyCreditsUsage.mockResolvedValue({
      days: 90,
      startDate: '2026-08-15',
      endDate: '2026-11-12',
      timezone: 'Asia/Shanghai',
      buckets: [{ date: '2026-11-12', count: 1, points: 10, sessions: 2 }],
    })

    const outcome = await invokeCapabilityAppCall({
      userId: 'u1',
      call: 'usage.daily',
      args: { days: '90' },
      declaration,
    })

    expect(outcome.ok).toBe(true)
    expect(mocks.getDailyCreditsUsage).toHaveBeenCalledWith({ userId: 'u1', days: 90 })
    if (outcome.ok) {
      const result = outcome.result as { buckets: Array<Record<string, unknown>> }
      expect(result.buckets[0]).toEqual({ date: '2026-11-12', count: 1, points: 10, sessions: 2 })
    }
  })

  it('payments.rechargeRecommendation 返回推荐与渠道摘要（只读，不下单）', async () => {
    mocks.listFiatRechargeChannels.mockResolvedValue([
      { code: 'alipay', name: '支付宝', kind: 'fiat', available: false, note: '未就绪' },
      { code: 'usdt_trc20', name: 'USDT（TRC20）', kind: 'crypto', available: true, note: '' },
    ])

    const outcome = await invokeCapabilityAppCall({
      userId: 'u1',
      call: 'payments.rechargeRecommendation',
      args: {},
      declaration,
    })

    expect(outcome.ok, JSON.stringify(outcome)).toBe(true)
    if (outcome.ok) {
      const result = outcome.result as {
        recommendation: { code: string; name: string; reason: string } | null
        channels: Array<Record<string, unknown>>
      }
      expect(result.recommendation?.code).toBe('usdt_trc20')
      expect(result.channels).toHaveLength(2)
      expect(result.channels[1]).toMatchObject({
        code: 'usdt_trc20',
        kind: 'crypto',
        available: true,
      })
    }
  })

  it('payments.recentOnchainOrders 返回用户最近链上订单（只读，不含地址，带浏览器链接）', async () => {
    mocks.listUserUsdtPayments.mockResolvedValue({
      total: 4,
      records: [
        {
          orderId: 'USDT-1',
          network: 'POLYGON_USDC',
          amount: '12.500000',
          amountPaid: '12.500000',
          status: 'confirmed',
          txHash: '0xabc',
          address: '0xshouldnotleak',
          createdAt: new Date('2026-12-30T01:00:00.000Z'),
          expiresAt: new Date('2026-12-30T01:30:00.000Z'),
        },
        {
          orderId: 'USDT-2',
          network: 'XLAYER_USDC',
          amount: '5.000000',
          amountPaid: '5.000000',
          status: 'confirmed',
          txHash: '0xdef',
          address: '0xshouldnotleak',
          createdAt: new Date('2026-12-30T01:01:00.000Z'),
          expiresAt: new Date('2026-12-30T01:31:00.000Z'),
        },
        {
          orderId: 'USDT-3',
          network: 'BSC_USDC',
          amount: '6.000000',
          amountPaid: '6.000000',
          status: 'confirmed',
          txHash: '0xghi',
          address: '0xshouldnotleak',
          createdAt: new Date('2026-12-30T01:02:00.000Z'),
          expiresAt: new Date('2026-12-30T01:32:00.000Z'),
        },
        {
          orderId: 'USDT-4',
          network: 'BSC_USDT',
          amount: '7.000000',
          amountPaid: '7.000000',
          status: 'pending',
          txHash: null,
          address: '0xshouldnotleak',
          createdAt: new Date('2026-12-30T01:03:00.000Z'),
          expiresAt: new Date('2026-12-30T01:33:00.000Z'),
        },
      ],
    })

    const outcome = await invokeCapabilityAppCall({
      userId: 'u1',
      call: 'payments.recentOnchainOrders',
      args: { limit: '10' },
      declaration,
    })

    expect(outcome.ok, JSON.stringify(outcome)).toBe(true)
    expect(mocks.listUserUsdtPayments).toHaveBeenCalledWith('u1', 1, 10)
    if (outcome.ok) {
      const result = outcome.result as { total: number; items: Array<Record<string, unknown>> }
      expect(result.total).toBe(4)
      expect(result.items[0]).toMatchObject({
        orderId: 'USDT-1',
        network: 'POLYGON_USDC',
        coin: 'USDC',
        status: 'confirmed',
        explorerUrl: 'https://polygonscan.com/tx/0xabc',
      })
      expect(result.items[1]).toMatchObject({
        orderId: 'USDT-2',
        network: 'XLAYER_USDC',
        coin: 'USDC',
        explorerUrl: 'https://www.oklink.com/x-layer/tx/0xdef',
      })
      expect(result.items[2]).toMatchObject({
        orderId: 'USDT-3',
        network: 'BSC_USDC',
        coin: 'USDC',
        explorerUrl: 'https://bscscan.com/tx/0xghi',
      })
      expect(result.items[3]).toMatchObject({
        orderId: 'USDT-4',
        network: 'BSC_USDT',
        coin: 'USDT',
        explorerUrl: null,
      })
      for (const item of result.items) expect(item).not.toHaveProperty('address')
    }
  })

  it('payments.fiatAccountSummary 返回账户与智汇值摘要（只读，白名单字段）', async () => {
    mocks.getFiatAccountSummary.mockResolvedValue({
      account: {
        availableCents: 1200,
        frozenCents: 0,
        principalCents: 1000,
        profitCents: 100,
        giftCents: 100,
        totalRechargedCents: 1000,
        totalWithdrawnCents: 0,
        totalExchangedCents: 500,
        updatedAt: new Date(),
      },
      zhihuiValue: { balanceCents: 3100, dailyCents: 100, reservedCents: 0, availableCents: 3000 },
      exchangeRate: 1,
      minExchangeCents: 100,
      minWithdrawCents: 1000,
      limits: { singleRechargeMaxCents: 50000 },
      channels: [{ code: 'alipay' }],
    })

    const outcome = await invokeCapabilityAppCall({
      userId: 'u1',
      call: 'payments.fiatAccountSummary',
      args: {},
      declaration,
    })

    expect(outcome.ok, JSON.stringify(outcome)).toBe(true)
    if (outcome.ok) {
      const result = outcome.result as Record<string, unknown>
      expect(result).toMatchObject({
        account: {
          availableCents: 1200,
          principalCents: 1000,
          profitCents: 100,
          giftCents: 100,
        },
        zhihuiValue: { balanceCents: 3100, dailyCents: 100, availableCents: 3000 },
        exchangeRate: 1,
        minExchangeCents: 100,
        minWithdrawCents: 1000,
      })
      expect(result).not.toHaveProperty('channels')
      expect(result).not.toHaveProperty('limits')
      expect(result.account).not.toHaveProperty('updatedAt')
    }
  })
})

describe('coerceCallArgs', () => {
  it('按参数元数据强转,搜索词里的数字仍是字符串', () => {
    const resolved = coerceCallArgs('conversations.recent', {
      limit: '20',
      search: '2024',
      includeArchived: 'true',
    })
    expect(resolved.limit).toBe(20)
    expect(resolved.search).toBe('2024')
    expect(resolved.includeArchived).toBe(true)
  })

  it('布尔 "false" 不被当成真值', () => {
    const resolved = coerceCallArgs('notifications.recent', { unreadOnly: 'false' })
    expect(resolved.unreadOnly).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

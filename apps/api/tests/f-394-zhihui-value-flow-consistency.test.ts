// F-394 回归锁（智汇值统一流水口径）。
//
// 旧 token_flows 的 op_type 正负号口径已随智汇值统一账本退役：
// 现在金额一律有符号（入账为正、出账为负），方向由 source 表达；
// 本文件锁住纯函数口径与后台资金列表 / 开发者收入看板的源码头，避免口径再次漂移。
import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
})

vi.mock('../src/config/index.js', () => ({
  isDevelopmentRuntime: false,
  isProductionRuntime: false,
  isTestRuntime: true,
  config: {
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
    REDIS_URL: 'redis://127.0.0.1:6399',
    JWT_SECRET: 'test-jwt-secret-at-least-32-characters-long!!!',
    AI_SERVICE_URL: 'http://localhost:8803',
  },
}))

vi.mock('../src/db/index.js', () => ({
  registerPoolTrackerCleanup: vi.fn(),
  db: { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn(), execute: vi.fn() },
  dbRead: { select: vi.fn() },
  dbClient: {},
}))

vi.mock('../src/services/api-key-group-service.js', () => ({
  getKeyGroup: vi.fn(async () => null),
}))
vi.mock('../src/services/relay-commission-service.js', () => ({
  recordRelayCommission: vi.fn(async () => undefined),
}))
vi.mock('../src/services/webhook-relay-notifier.js', () => ({
  notifyRelayEvent: vi.fn(async () => undefined),
}))
vi.mock('../src/services/tiered-pricing-service.js', () => ({
  getCurrentTierMultiplier: vi.fn(async () => ({ multiplier: 1 })),
}))
vi.mock('../src/services/peak-pricing-service.js', () => ({
  resolvePeakMultiplier: vi.fn(async () => ({ multiplier: 1, ruleId: null, ruleName: null })),
}))
vi.mock('../src/services/subscription-window-service.js', () => ({
  checkSubscriptionWindowQuota: vi.fn(async () => ({ allowed: true })),
  consumeSubscriptionWindowUsage: vi.fn(async () => false),
}))
vi.mock('../src/services/key-rate-window-service.js', () => ({
  checkKeyRateWindows: vi.fn(async () => ({ allowed: true })),
  incrKeyRateWindows: vi.fn(async () => undefined),
}))
vi.mock('../src/services/mail-relay-notifier.js', () => ({
  checkAndNotifyLowBalance: vi.fn(async () => false),
  sendLowBalanceMail: vi.fn(async () => false),
}))
vi.mock('../src/services/user-billing-group-service.js', () => ({
  getUserModelMultiplier: vi.fn(async () => 1),
}))
vi.mock('../src/services/api-key-share-service.js', () => ({
  incrementUsage: vi.fn(async () => undefined),
}))

import {
  ZHIHUI_VALUE_SOURCE,
  zhihuiValueFlowDelta,
  summarizeZhihuiValueFlows,
} from '../src/services/relay-billing-service.js'

describe('智汇值统一流水 function 口径', () => {
  it('来源枚举固定为九类，金额方向由有符号 amountCents 表达', () => {
    expect(ZHIHUI_VALUE_SOURCE).toEqual({
      RECHARGE: 'recharge',
      CONSUME: 'wallet_consume',
      API_KEY_TOPUP: 'api_key_topup',
      EXPIRE: 'wallet_expire',
      REFUND: 'wallet_refund',
      COMMISSION: 'commission',
      ADMIN_ADJUST: 'admin_adjust',
      WITHDRAW: 'withdraw',
      ORDER_REBATE: 'order_rebate',
    })
    expect(zhihuiValueFlowDelta({ source: ZHIHUI_VALUE_SOURCE.RECHARGE, amountCents: 1000 })).toBe(1000)
    expect(zhihuiValueFlowDelta({ source: ZHIHUI_VALUE_SOURCE.CONSUME, amountCents: -300 })).toBe(-300)
  })

  it('统计按 source 聚合，出账取绝对值累计，净变化保留符号', () => {
    const summary = summarizeZhihuiValueFlows([
      { source: ZHIHUI_VALUE_SOURCE.RECHARGE, amountCents: 1000 },
      { source: ZHIHUI_VALUE_SOURCE.CONSUME, amountCents: -300 },
      { source: ZHIHUI_VALUE_SOURCE.REFUND, amountCents: 100 },
      { source: ZHIHUI_VALUE_SOURCE.COMMISSION, amountCents: 80 },
      { source: ZHIHUI_VALUE_SOURCE.ADMIN_ADJUST, amountCents: -40 },
      { source: ZHIHUI_VALUE_SOURCE.WITHDRAW, amountCents: -200 },
    ])
    expect(summary).toEqual({
      totalRecharge: 1000,
      totalConsume: 300,
      totalRefund: 100,
      totalCommission: 80,
      totalAdminAdjust: -40,
      netChange: 640,
    })
  })

  it('消费类流水正负号混存时，消耗合计仍按绝对值之和（不被提现负号抵小）', () => {
    const summary = summarizeZhihuiValueFlows([
      { source: ZHIHUI_VALUE_SOURCE.CONSUME, amountCents: -300 },
      { source: ZHIHUI_VALUE_SOURCE.CONSUME, amountCents: -200 },
      { source: ZHIHUI_VALUE_SOURCE.API_KEY_TOPUP, amountCents: -50 },
    ])
    expect(summary.totalConsume).toBe(550)
    expect(summary.netChange).toBe(-550)
  })
})

const stripComments = (src: string): string =>
  src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')

const read = (rel: string): string => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8')

describe('智汇值流水源锁：读写点走统一来源枚举，聚合按绝对值', () => {
  it('admin-shop-routes.ts 资金列表使用 ZHIHUI_VALUE_SOURCE + abs 聚合', () => {
    const src = stripComments(read('src/routes/admin-shop-routes.ts'))
    const lineOf = (needle: string): string => src.split('\n').find((l) => l.includes(needle)) ?? ''
    const rechargeLine = lineOf('totalRecharge: sql<number>')
    const consumeLine = lineOf('totalConsume: sql<number>')
    expect(rechargeLine).toContain('ZHIHUI_VALUE_SOURCE.RECHARGE')
    expect(consumeLine).toContain('ZHIHUI_VALUE_SOURCE.CONSUME')
    expect(rechargeLine).toContain('abs(')
    expect(consumeLine).toContain('abs(')
  })

  it('developer.ts 收入/提现读写统一走 ZHIHUI_VALUE_SOURCE 枚举', () => {
    const src = stripComments(read('src/routes/developer.ts'))
    expect(src).toContain('ZHIHUI_VALUE_SOURCE.COMMISSION')
    expect(src).toContain('ZHIHUI_VALUE_SOURCE.WITHDRAW')
    expect(src).not.toMatch(/tokenFlows\.opType\}\s*=\s*\d+/)
  })
})
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  PAPER_INITIAL_CAPITAL_CENTS,
  decidePaperTrade,
  nextSimulatedPriceCents,
  paperEquityCents,
} from '../src/services/paper-trading-strategy.js'

const read = (rel: string) =>
  readFileSync(fileURLToPath(new URL(`../../../${rel}`, import.meta.url)), 'utf8')

describe('真钱账户与 AI 模拟盘 · 结构守护', () => {
  it('数据库 schema 与迁移包含真钱三表与模拟盘三表', () => {
    const schemaIndex = read('packages/database/src/schema/index.ts')
    expect(schemaIndex).toContain("export * from './fiat-account.js'")
    expect(schemaIndex).toContain("export * from './paper-trading.js'")
    const sql = read('packages/database/drizzle/20261219160000_fiat_account_paper_trading.sql')
    for (const table of [
      'fiat_accounts',
      'fiat_transactions',
      'fiat_withdrawals',
      'paper_trading_accounts',
      'paper_trading_orders',
      'paper_trading_runs',
    ]) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS "${table}"`)
    }
    expect(sql).toContain('ux_fiat_transactions_order_source')
    expect(sql).toContain('ux_fiat_transactions_user_source_ref')
    const journal = read('packages/database/drizzle/meta/_journal.json')
    expect(journal).toContain('20261219160000_fiat_account_paper_trading')
  })

  it('API 注册真钱账户、后台审核与模拟盘路由', () => {
    const routesIndex = read('apps/api/src/routes/index.ts')
    expect(routesIndex).toContain("from './fiat-account.js'")
    expect(routesIndex).toContain("from './paper-trading.js'")
    expect(routesIndex).toContain("prefix: '/api/fiat-account'")
    expect(routesIndex).toContain("prefix: '/api/admin/fiat-account'")
    expect(routesIndex).toContain("prefix: '/api/paper-trading'")
  })

  it('真钱充值订单类型 11 支付成功后只入真钱本金，不自动变智汇值', () => {
    const svc = read('apps/api/src/services/fiat-account-service.ts')
    expect(svc).toContain('FIAT_RECHARGE_ORDER_TYPE = 11')
    expect(svc).toContain('source: \'fiat_exchange\'')
    expect(svc).toContain('source: \'exchange_zhihui\'')
    expect(svc).toContain('withdrawal_refund')
    const orderSvc = read('apps/api/src/services/order-service.ts')
    expect(orderSvc).toContain('creditIfFiatRechargeOrder')
    expect(orderSvc).toContain('reverseFiatRecharge')
    expect(orderSvc).toContain('updated.orderType !== FIAT_RECHARGE_ORDER_TYPE')
    expect(orderSvc).toContain('order.orderType !== FIAT_RECHARGE_ORDER_TYPE &&')
  })

  it('真钱账户与模拟盘页面目录存在且模拟盘不读取真钱账户表', () => {
    expect(
      existsSync(
        fileURLToPath(
          new URL('../../../apps/web/src/features/assets/views/fiat-account/index.tsx', import.meta.url),
        ),
      ),
    ).toBe(true)
    expect(
      existsSync(
        fileURLToPath(
          new URL('../../../apps/web/src/features/assets/views/paper-trading/index.tsx', import.meta.url),
        ),
      ),
    ).toBe(true)
    const strategy = read('apps/api/src/services/paper-trading-strategy.ts')
    expect(strategy).not.toContain('fiatAccounts')
    expect(strategy).not.toContain('zhihuiValueAccounts')
    const priceSource = read('apps/api/src/services/paper-trading-service.ts')
    expect(priceSource).toContain('PAPER_PRICE_SOURCE')
    expect(strategy).toContain("PAPER_PRICE_SOURCE = 'simulated'")
  })
})

describe('AI 模拟盘策略纯函数', () => {
  it('模拟行情确定性且价格恒为正', () => {
    const a = nextSimulatedPriceCents(6_500_000, 3, 'user-a')
    const b = nextSimulatedPriceCents(6_500_000, 3, 'user-a')
    expect(a).toBe(b)
    expect(a).toBeGreaterThan(0)
    for (let i = 0; i < 100; i += 1) {
      expect(nextSimulatedPriceCents(1, i, 'u')).toBeGreaterThanOrEqual(100)
    }
  })

  it('样本不足时观望', () => {
    expect(
      decidePaperTrade({
        history: [100, 101, 102],
        priceCents: 102,
        cashCents: PAPER_INITIAL_CAPITAL_CENTS,
        positionQtySats: 0,
        avgCostCents: 0,
      }).signal,
    ).toBe('hold')
  })

  it('短期均线上穿长期均线时空仓买入', () => {
    const decision = decidePaperTrade({
      history: [100, 100, 100, 100, 100, 100, 130],
      priceCents: 130,
      cashCents: PAPER_INITIAL_CAPITAL_CENTS,
      positionQtySats: 0,
      avgCostCents: 0,
    })
    expect(decision.signal).toBe('buy')
  })

  it('短期均线下穿长期均线时清仓', () => {
    const decision = decidePaperTrade({
      history: [100, 100, 100, 100, 100, 100, 70],
      priceCents: 70,
      cashCents: 1_000_000,
      positionQtySats: 10_000_000,
      avgCostCents: 100,
    })
    expect(decision.signal).toBe('sell')
  })

  it('触发 -5% 止损与 +8% 止盈均清仓', () => {
    const flat = [100, 100, 100, 100, 100, 100, 100]
    const stopLoss = decidePaperTrade({
      history: flat,
      priceCents: 94,
      cashCents: 1_000_000,
      positionQtySats: 10_000_000,
      avgCostCents: 100,
    })
    expect(stopLoss.signal).toBe('sell')
    expect(stopLoss.reason).toContain('止损')
    const takeProfit = decidePaperTrade({
      history: flat,
      priceCents: 109,
      cashCents: 1_000_000,
      positionQtySats: 10_000_000,
      avgCostCents: 100,
    })
    expect(takeProfit.signal).toBe('sell')
    expect(takeProfit.reason).toContain('止盈')
  })

  it('权益 = 现金 + 持仓市值', () => {
    // 持仓单位为聪（1 亿聪 = 1 枚），价格按每枚计价：0.1 枚 × 6,000,000 分 = 600,000 分
    expect(paperEquityCents({ cashCents: 5_000_000, positionQtySats: 10_000_000 }, 6_000_000)).toBe(
      5_600_000,
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

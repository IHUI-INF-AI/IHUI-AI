import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  PAPER_INITIAL_CAPITAL_CENTS,
  PAPER_STOP_LOSS_PCT,
  PAPER_TAKE_PROFIT_PCT,
  decidePaperTrade,
  nextSimulatedPriceCents,
  paperEquityCents,
  replayPaperStrategy,
  type PaperCandle,
} from '../src/services/paper-trading-strategy.js'
import { parseBinanceKlines, parseGateCandles } from '../src/services/paper-trading-market.js'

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
    expect(svc).toContain("source: 'fiat_exchange'")
    expect(svc).toContain("source: 'exchange_zhihui'")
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
          new URL(
            '../../../apps/web/src/features/assets/views/fiat-account/index.tsx',
            import.meta.url,
          ),
        ),
      ),
    ).toBe(true)
    expect(
      existsSync(
        fileURLToPath(
          new URL(
            '../../../apps/web/src/features/assets/views/paper-trading/index.tsx',
            import.meta.url,
          ),
        ),
      ),
    ).toBe(true)
    const strategy = read('apps/api/src/services/paper-trading-strategy.ts')
    expect(strategy).not.toContain('fiatAccounts')
    expect(strategy).not.toContain('zhihuiValueAccounts')
    expect(strategy).toContain("PAPER_PRICE_SOURCE = 'binance_public'")
    const priceSource = read('apps/api/src/services/paper-trading-service.ts')
    expect(priceSource).toContain('PAPER_PRICE_SOURCE')
    expect(priceSource).toContain('fetchPaperMarketSnapshot')
    expect(priceSource).toContain('replayPaperStrategy')
    const market = read('apps/api/src/services/paper-trading-market.ts')
    expect(market).toContain('data-api.binance.vision')
    expect(market).toContain('api.gateio.ws')
  })
})

describe('AI 模拟盘策略纯函数', () => {
  it('离线兜底模拟行情确定性且价格恒为正', () => {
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

  it('短均线站上长均线且强弱指标、动量配合时空仓买入', () => {
    const history = [
      100, 100.2, 99.8, 100.1, 99.9, 100.3, 99.7, 100.2, 99.8, 100.1, 99.9, 100.4, 99.7, 100.2,
      99.9, 100.5, 100.8, 101.1, 101.4, 101.7,
    ]
    const decision = decidePaperTrade({
      history,
      priceCents: 101.7,
      cashCents: PAPER_INITIAL_CAPITAL_CENTS,
      positionQtySats: 0,
      avgCostCents: 0,
    })
    expect(decision.signal).toBe('buy')
    expect(decision.reason).toContain('20% 仓位')
  })

  it('追高与动量不足时不买入', () => {
    const hot = [
      100, 100.1, 100.2, 100.3, 100.4, 100.5, 100.6, 100.7, 100.8, 100.9, 101, 101.1, 101.2, 101.3,
      101.4, 101.5, 101.6, 101.7, 101.8, 101.9,
    ]
    expect(
      decidePaperTrade({
        history: hot,
        priceCents: 101.9,
        cashCents: PAPER_INITIAL_CAPITAL_CENTS,
        positionQtySats: 0,
        avgCostCents: 0,
      }).signal,
    ).toBe('hold')
  })

  it('触发 -2% 止损与 +3.5% 止盈均清仓', () => {
    const flat = Array.from({ length: 20 }, () => 100)
    const stopLoss = decidePaperTrade({
      history: flat,
      priceCents: 97,
      cashCents: 1_000_000,
      positionQtySats: 10_000_000,
      avgCostCents: 100,
    })
    expect(stopLoss.signal).toBe('sell')
    expect(stopLoss.reason).toContain('止损')
    expect(PAPER_STOP_LOSS_PCT).toBe(-0.02)

    const takeProfit = decidePaperTrade({
      history: flat,
      priceCents: 104,
      cashCents: 1_000_000,
      positionQtySats: 10_000_000,
      avgCostCents: 100,
    })
    expect(takeProfit.signal).toBe('sell')
    expect(takeProfit.reason).toContain('止盈')
    expect(PAPER_TAKE_PROFIT_PCT).toBe(0.035)
  })

  it('盈利后从高点回撤触发移动止盈', () => {
    const flat = Array.from({ length: 20 }, () => 102.3)
    const decision = decidePaperTrade({
      history: flat,
      priceCents: 102.3,
      cashCents: 1_000_000,
      positionQtySats: 10_000_000,
      avgCostCents: 100,
      peakPriceCents: 104,
    })
    expect(decision.signal).toBe('sell')
    expect(decision.reason).toContain('移动止盈')
  })

  it('权益 = 现金 + 持仓市值', () => {
    expect(paperEquityCents({ cashCents: 5_000_000, positionQtySats: 10_000_000 }, 6_000_000)).toBe(
      5_600_000,
    )
  })
})

describe('AI 模拟盘真实行情解析与回放', () => {
  it('解析币安与 Gate 公共 K 线并剔除未收盘的当前分钟', () => {
    const base = 1_797_713_880_000
    const nowMs = base + 180_000 + 5_000
    const binance = parseBinanceKlines(
      [
        [base, '100', '102', '99', '101.5', '10'],
        [base + 60_000, '101.5', '103', '100', '102.25', '12'],
        [base + 120_000, '102.25', '104', '101', '102.8', '9'],
        [base + 180_000, '102.8', '105', '102', '103.0', '5'],
      ],
      nowMs,
    )
    expect(binance).toHaveLength(3)
    expect(binance[0]).toEqual({ time: base, closeCents: 10_150 })
    expect(binance[2]?.closeCents).toBe(10_280)

    const gate = parseGateCandles(
      [
        [Math.floor((base + 60_000) / 1000), '1200', '102.25', '103', '100', '101.5', '12', 'true'],
        [Math.floor(base / 1000), '1000', '101.5', '102', '99', '100', '10', 'true'],
      ],
      nowMs,
    )
    expect(gate.map((c) => c.time)).toEqual([base, base + 60_000])
    expect(gate[0]?.closeCents).toBe(10_150)
    expect(gate[1]?.closeCents).toBe(10_225)
  })

  it('历史回放会生成模拟成交并保持账实一致', () => {
    const baseHistory = [
      100, 100.2, 99.8, 100.1, 99.9, 100.3, 99.7, 100.2, 99.8, 100.1, 99.9, 100.4, 99.7, 100.2,
      99.9, 100.5, 100.8, 101.1, 101.4, 101.7,
    ]
    const prices = [...baseHistory]
    for (let i = 0; i < 10; i += 1) prices.push(prices[prices.length - 1]! * 0.996)
    const candles: PaperCandle[] = prices.map((value, i) => ({
      time: 1_797_713_880_000 + i * 60_000,
      closeCents: Math.round(value * 100),
    }))
    const replay = replayPaperStrategy({ candles, priceSource: 'binance_public' })
    expect(replay).not.toBeNull()
    if (!replay) return
    expect(replay.runs.length).toBeGreaterThan(10)
    expect(replay.orders.length).toBeGreaterThan(0)
    expect(replay.orders[0]?.side).toBe('buy')
    expect(replay.orders.some((order) => order.side === 'sell')).toBe(true)
    expect(replay.runs.every((run) => run.reason?.startsWith('回放｜'))).toBe(true)
    expect(replay.orders.every((order) => order.priceSource === 'binance_public')).toBe(true)
    const lastEquity = paperEquityCents(
      { cashCents: replay.cashCents, positionQtySats: replay.positionQtySats },
      replay.lastPriceCents,
    )
    expect(replay.runs[replay.runs.length - 1]?.equityCents).toBe(lastEquity)
  })
})

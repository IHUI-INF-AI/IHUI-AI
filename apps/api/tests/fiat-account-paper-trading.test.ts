// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  PAPER_ATR_STOP_MULT,
  PAPER_EMA_FAST,
  PAPER_EMA_SLOW,
  PAPER_INITIAL_CAPITAL_CENTS,
  PAPER_POSITION_RATIO,
  decidePaperTrade,
  nextSimulatedPriceCents,
  paperAtr,
  paperEquityCents,
  replayPaperStrategy,
  type PaperCandle,
} from '../src/services/paper-trading-strategy.js'
import { buildPaperAnalytics, buildPaperDecisionAccuracy } from '../src/services/paper-trading-analytics.js'
import { parseBinanceKlines, parseGateCandles } from '../src/services/paper-trading-market.js'

const read = (rel: string) =>
  readFileSync(fileURLToPath(new URL(`../../../${rel}`, import.meta.url)), 'utf8')

const HOUR = 3_600_000

function flatCandles(count: number, closeCents = 10_000): PaperCandle[] {
  const start = 1_797_713_880_000
  return Array.from({ length: count }, (_, i) => ({
    time: start + i * HOUR,
    openCents: closeCents,
    highCents: closeCents + 200,
    lowCents: closeCents - 200,
    closeCents,
    volume: 1,
  }))
}

function waveCandles(): PaperCandle[] {
  const start = 1_797_713_880_000
  const closes: number[] = []
  for (let i = 0; i < 50; i += 1) closes.push(1_000_000 - i * 2_400)
  for (let i = 1; i <= 30; i += 1) closes.push(880_000 + i * 4_000)
  for (let i = 1; i <= 30; i += 1) closes.push(1_000_000 - i * 3_000)
  return closes.map((closeCents, i) => ({
    time: start + i * HOUR,
    openCents: closeCents,
    highCents: closeCents + 5_000,
    lowCents: closeCents - 5_000,
    closeCents,
    volume: 10 + i,
  }))
}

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
    expect(
      existsSync(
        fileURLToPath(
          new URL(
            '../../../apps/web/src/features/assets/views/paper-trading/big-screen.tsx',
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
    expect(priceSource).toContain('buildPaperAnalytics')
    const market = read('apps/api/src/services/paper-trading-market.ts')
    expect(market).toContain('data-api.binance.vision')
    expect(market).toContain('api.gateio.ws')
    expect(market).toContain('interval=1h')
  })

  it('模拟盘默认自动托管并后台持续运行，只有用户手动停止才会停', () => {
    const service = read('apps/api/src/services/paper-trading-service.ts')
    expect(service).toContain('autoEnabled: true')
    expect(service).toContain('直到用户手动停止')
    const routes = read('apps/api/src/routes/paper-trading.ts')
    expect(routes).toContain('自动托管：后台每 60 秒扫描')
    expect(routes).toContain('只有用户手动关闭才停止')
    expect(routes).toContain('void tick()')
    expect(routes).toContain('if (ticking) return')
    const view = read('apps/web/src/features/assets/views/paper-trading/index.tsx')
    expect(view).toContain('开启自动托管')
    expect(view).toContain('自动托管中（点击停止）')
    expect(view).toContain('window.setInterval(refresh, 6_000)')
    expect(view).toContain('关闭页面、重启服务或重新部署都不会停')
    expect(routes).toContain("server.get('/market'")
    const liveFloor = read('apps/web/src/features/assets/views/paper-trading/live-floor.tsx')
    expect(liveFloor).toContain('实时行情雷达')
    expect(liveFloor).toContain('实时决策流水')
    expect(liveFloor).toContain('/api/paper-trading/market')
    expect(liveFloor).toContain('window.setInterval(() => void load(), 4000)')
    expect(liveFloor).toContain('托管进程在线')
    expect(liveFloor).toContain('心跳 ')
    expect(liveFloor).toContain('1 USDT ≈ ¥')
    expect(liveFloor).toContain('判断正确')
    expect(liveFloor).toContain('判断错误')
    const css = read('apps/web/app/globals.css')
    const logKeyframes = css.match(/@keyframes quant-live-log-in \{[\s\S]*?\n\}/)?.[0] ?? ''
    expect(logKeyframes).not.toBe('')
    expect(logKeyframes).not.toContain('opacity: 0')
    expect(css).toContain('.quant-live-aura')
    expect(css).toContain('.quant-live-stream')
    expect(css).toContain('.quant-live-orbit')
    expect(css).toContain('.quant-live-ring')
    expect(css).toContain('.quant-live-agent-scan')
    const screen = read('apps/web/src/features/assets/views/paper-trading/big-screen.tsx')
    expect(screen).toContain('展开详细数据与记录')
    expect(screen).not.toContain('可点击上方「全屏展示」投屏')
    expect(screen).toContain('折合人民币约')
    expect(screen).toContain('决策正确率 / 错误率')
    expect(screen).toContain('决策对错复核')
    const types = read('apps/web/src/features/assets/views/paper-trading/types.ts')
    expect(types).toContain('fmtCny')
    const serviceText = read('apps/api/src/services/paper-trading-service.ts')
    expect(serviceText).toContain('getPaperSchedulerSnapshot')
    expect(serviceText).toContain('markPaperSchedulerTick')
    const routesText = read('apps/api/src/routes/paper-trading.ts')
    expect(routesText).toContain('markPaperSchedulerTick(total, Date.now() - startedAt)')
    const fxText = read('apps/api/src/services/paper-trading-fx.ts')
    expect(fxText).toContain('open.er-api.com')
    expect(fxText).toContain('frankfurter.app')
    expect(view).toContain('停止托管')
    expect(view).not.toContain('使用真实公共 1 小时 K 线回放')
    expect(view).toContain('返回资产总览')
    const assetsPage = read('apps/web/app/(main)/assets/page.tsx')
    expect(assetsPage).toContain("tab === 'paper-trading'")
    expect(assetsPage).toContain('flex min-h-0 flex-1 flex-col p-1.5')
    const familyNav = read('apps/web/src/components/layout/FamilyNavBar.tsx')
    expect(familyNav).toContain("pathname === '/assets'")
  })
})

describe('量化模拟盘策略纯函数', () => {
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

  it('快慢趋势线金叉且强弱指标未超买时模拟买入', () => {
    const closes: number[] = []
    for (let i = 0; i < 21; i += 1) closes.push(10_000 - i * 40)
    for (let i = 1; i <= 9; i += 1) closes.push(9_160 + i * 90)
    const candles = closes.map((closeCents, i) => ({
      time: i * HOUR,
      openCents: closeCents,
      highCents: closeCents + 20,
      lowCents: closeCents - 20,
      closeCents,
    }))
    const decision = decidePaperTrade({
      candles,
      priceCents: candles[candles.length - 1]!.closeCents,
      cashCents: PAPER_INITIAL_CAPITAL_CENTS,
      positionQtySats: 0,
      avgCostCents: 0,
    })
    expect(decision.signal).toBe('buy')
    expect(decision.reason).toContain('50% 仓位')
    expect(PAPER_EMA_FAST).toBe(12)
    expect(PAPER_EMA_SLOW).toBe(26)
    expect(PAPER_POSITION_RATIO).toBe(0.5)
  })

  it('持续上涨但未出现新金叉时不追高', () => {
    const candles = flatCandles(30).map((candle, i) => {
      const closeCents = 10_000 + i * 150
      return {
        ...candle,
        openCents: closeCents,
        closeCents,
        highCents: closeCents + 50,
        lowCents: closeCents - 50,
      }
    })
    const decision = decidePaperTrade({
      candles,
      priceCents: candles[candles.length - 1]!.closeCents,
      cashCents: PAPER_INITIAL_CAPITAL_CENTS,
      positionQtySats: 0,
      avgCostCents: 0,
    })
    expect(decision.signal).toBe('hold')
  })

  it('按波动率触发动态止损、止盈和移动止盈', () => {
    const candles = flatCandles(30)
    expect(paperAtr(candles)).toBeCloseTo(400, 0)
    expect(PAPER_ATR_STOP_MULT).toBe(2.5)

    const stopLoss = decidePaperTrade({
      candles,
      priceCents: 8_900,
      cashCents: 1_000_000,
      positionQtySats: 10_000_000,
      avgCostCents: 10_000,
    })
    expect(stopLoss.signal).toBe('sell')
    expect(stopLoss.reason).toContain('止损')

    const takeProfit = decidePaperTrade({
      candles,
      priceCents: 11_700,
      cashCents: 1_000_000,
      positionQtySats: 10_000_000,
      avgCostCents: 10_000,
    })
    expect(takeProfit.signal).toBe('sell')
    expect(takeProfit.reason).toContain('止盈')

    const trailing = decidePaperTrade({
      candles,
      priceCents: 11_100,
      cashCents: 1_000_000,
      positionQtySats: 10_000_000,
      avgCostCents: 10_000,
      peakPriceCents: 11_800,
    })
    expect(trailing.signal).toBe('sell')
    expect(trailing.reason).toContain('移动止盈')
  })

  it('权益 = 现金 + 持仓市值', () => {
    expect(paperEquityCents({ cashCents: 5_000_000, positionQtySats: 10_000_000 }, 6_000_000)).toBe(
      5_600_000,
    )
  })
})

describe('量化模拟盘真实行情解析、回放与量化指标', () => {
  it('解析币安与 Gate 1 小时公共 K 线并剔除未收盘的当前小时', () => {
    const base = 1_797_713_880_000
    const nowMs = base + 3 * HOUR + 5_000
    const binance = parseBinanceKlines(
      [
        [base, '100', '102', '99', '101.5', '10'],
        [base + HOUR, '101.5', '103', '100', '102.25', '12'],
        [base + 2 * HOUR, '102.25', '104', '101', '102.8', '9'],
        [base + 3 * HOUR, '102.8', '105', '102', '103.0', '5'],
      ],
      nowMs,
    )
    expect(binance).toHaveLength(3)
    expect(binance[0]).toMatchObject({
      time: base,
      openCents: 10_000,
      highCents: 10_200,
      lowCents: 9_900,
      closeCents: 10_150,
      volume: 10,
    })
    expect(binance[2]?.closeCents).toBe(10_280)

    const gate = parseGateCandles(
      [
        [Math.floor((base + HOUR) / 1000), '1200', '102.25', '103', '100', '101.5', '12', 'true'],
        [Math.floor(base / 1000), '1000', '101.5', '102', '99', '100', '10', 'true'],
      ],
      nowMs,
    )
    expect(gate.map((c) => c.time)).toEqual([base, base + HOUR])
    expect(gate[0]?.closeCents).toBe(10_150)
    expect(gate[1]?.closeCents).toBe(10_225)
  })

  it('历史回放会生成模拟成交并保持账实一致', () => {
    const candles = waveCandles()
    const replay = replayPaperStrategy({ candles, priceSource: 'binance_public' })
    expect(replay).not.toBeNull()
    if (!replay) return
    expect(replay.runs.length).toBeGreaterThan(60)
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

  it('量化大屏分析返回主策略指标、同场基准和净值曲线', () => {
    const candles = waveCandles()
    const replay = replayPaperStrategy({ candles, priceSource: 'binance_public' })
    expect(replay).not.toBeNull()
    if (!replay) return
    const analytics = buildPaperAnalytics({
      initialCapitalCents: replay.initialCapitalCents,
      feeCents: replay.feeCents,
      orders: replay.orders,
      runs: replay.runs,
      candles,
      priceSource: 'binance_public',
    })
    expect(analytics.strategy.rules.length).toBeGreaterThanOrEqual(4)
    expect(analytics.benchmarks.length).toBeGreaterThanOrEqual(4)
    expect(analytics.benchmarks[0]?.isPrimary).toBe(true)
    expect(analytics.benchmarks[0]?.key).toBe('ema-trend')
    expect(analytics.equityCurve.length).toBeGreaterThan(10)
    expect(analytics.equityCurve.length).toBeLessThanOrEqual(240)
    expect(analytics.metrics.tradeCount).toBeGreaterThan(0)
    expect(Number.isFinite(analytics.metrics.totalReturnPct)).toBe(true)
    expect(Number.isFinite(analytics.metrics.maxDrawdownPct)).toBe(true)
    expect(Number.isFinite(analytics.metrics.sharpe)).toBe(true)
    const primary = analytics.benchmarks.find((item) => item.key === 'ema-trend')
    expect(primary?.totalReturnPct).toBe(analytics.metrics.totalReturnPct)
    expect(analytics.period.candleCount).toBe(candles.length)
    expect(analytics.decisionAccuracy.evaluated).toBeGreaterThanOrEqual(0)
    expect(analytics.decisionAccuracy.accuracyPct + analytics.decisionAccuracy.errorRatePct).toBeCloseTo(
      analytics.decisionAccuracy.evaluated > 0 ? 100 : 0,
      5,
    )
  })

  it('决策对错统计按下一轮价格方向逐笔复核，观望不计对错', () => {
    const accuracy = buildPaperDecisionAccuracy([
      { createdAt: '2026-12-20T00:00:00.000Z', signal: 'hold', priceCents: 100, equityCents: 1, positionQtySats: 0 },
      { createdAt: '2026-12-20T00:01:00.000Z', signal: 'buy', priceCents: 100, equityCents: 1, positionQtySats: 1 },
      { createdAt: '2026-12-20T00:02:00.000Z', signal: 'sell', priceCents: 110, equityCents: 1, positionQtySats: 0 },
      { createdAt: '2026-12-20T00:03:00.000Z', signal: 'buy', priceCents: 100, equityCents: 1, positionQtySats: 1 },
      { createdAt: '2026-12-20T00:04:00.000Z', signal: 'sell', priceCents: 90, equityCents: 1, positionQtySats: 0 },
    ])
    expect(accuracy.evaluated).toBe(3)
    expect(accuracy.correct).toBe(2)
    expect(accuracy.wrong).toBe(1)
    expect(accuracy.accuracyPct).toBeCloseTo(66.67, 2)
    expect(accuracy.errorRatePct).toBeCloseTo(33.33, 2)
    expect(accuracy.pending).toBe(1)
    expect(accuracy.holdCount).toBe(1)
    expect(accuracy.recent[0]).toMatchObject({ signal: 'buy', correct: false, changePct: -10 })
  })
})

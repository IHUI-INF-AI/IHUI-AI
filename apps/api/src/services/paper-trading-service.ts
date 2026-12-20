// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { and, desc, eq, isNull, lt, or, sql } from 'drizzle-orm'
import {
  paperTradingAccounts,
  paperTradingOrders,
  paperTradingRuns,
  type PaperTradingAccount,
  type PaperTradingOrder,
  type PaperTradingRun,
} from '@ihui/database'
import { db } from '../db/index.js'
import { logger } from '../utils/logger.js'
import { fetchPaperMarketSnapshot, type PaperMarketSnapshot } from './paper-trading-market.js'
import { getUsdCnyRate, type PaperUsdCnyRate } from './paper-trading-fx.js'
import {
  PAPER_BASE_PRICE_CENTS,
  PAPER_FEE_BPS,
  PAPER_INITIAL_CAPITAL_CENTS,
  PAPER_MAX_QTY_SATS,
  PAPER_MIN_HISTORY,
  PAPER_POSITION_RATIO,
  PAPER_PRICE_SOURCE,
  PAPER_TIMEFRAME_MS,
  buildFallbackPaperCandles,
  decidePaperTrade,
  nextSimulatedPriceCents,
  paperEquityCents,
  replayPaperStrategy,
  type PaperCandle,
  type PaperPriceSource,
  type PaperReplayOrder,
  type PaperReplayResult,
  type PaperReplayRun,
  type PaperSignal,
} from './paper-trading-strategy.js'
import {
  buildPaperAnalytics,
  buildRunsAsFallbackCandles,
  type PaperAnalytics,
} from './paper-trading-analytics.js'

export {
  PAPER_BASE_PRICE_CENTS,
  PAPER_FEE_BPS,
  PAPER_INITIAL_CAPITAL_CENTS,
  PAPER_MAX_QTY_SATS,
  PAPER_MIN_HISTORY,
  PAPER_POSITION_RATIO,
  PAPER_PRICE_SOURCE,
  PAPER_TIMEFRAME_MS,
  buildFallbackPaperCandles,
  decidePaperTrade,
  nextSimulatedPriceCents,
  paperEquityCents,
  replayPaperStrategy,
} from './paper-trading-strategy.js'
export type {
  PaperAnalytics,
  PaperBenchmarkResult,
  PaperDecisionAccuracy,
  PaperDecisionRecord,
  PaperEquityPoint,
  PaperPerformanceMetrics,
} from './paper-trading-analytics.js'
export type {
  PaperDecision,
  PaperPriceSource,
  PaperReplayResult,
  PaperSignal,
} from './paper-trading-strategy.js'
export type { PaperMarketSnapshot } from './paper-trading-market.js'
export type { PaperUsdCnyRate } from './paper-trading-fx.js'

export interface PaperSchedulerSnapshot {
  startedAt: string | null
  lastTickAt: string | null
  lastTickDurationMs: number
  tickCount: number
  lastRan: number
  intervalMs: number
  online: boolean
}

const schedulerState: {
  startedAt: number | null
  lastTickAt: number | null
  lastTickDurationMs: number
  tickCount: number
  lastRan: number
} = {
  startedAt: null,
  lastTickAt: null,
  lastTickDurationMs: 0,
  tickCount: 0,
  lastRan: 0,
}

export function markPaperSchedulerStarted(): void {
  schedulerState.startedAt = Date.now()
  schedulerState.lastTickAt = Date.now()
}

export function markPaperSchedulerTick(ran: number, durationMs: number): void {
  schedulerState.lastTickAt = Date.now()
  schedulerState.lastTickDurationMs = Math.max(0, Math.round(durationMs))
  schedulerState.tickCount += 1
  schedulerState.lastRan = Math.max(0, Math.floor(ran))
}

export function getPaperSchedulerSnapshot(): PaperSchedulerSnapshot {
  const now = Date.now()
  const lastTick = schedulerState.lastTickAt
  return {
    startedAt: schedulerState.startedAt ? new Date(schedulerState.startedAt).toISOString() : null,
    lastTickAt: lastTick ? new Date(lastTick).toISOString() : null,
    lastTickDurationMs: schedulerState.lastTickDurationMs,
    tickCount: schedulerState.tickCount,
    lastRan: schedulerState.lastRan,
    intervalMs: 60_000,
    online: schedulerState.startedAt !== null && lastTick !== null && now - lastTick < 150_000,
  }
}

export class PaperTradingError extends Error {
  readonly statusCode: number
  readonly code: string

  constructor(message: string, statusCode = 400, code = 'paper_trading_error') {
    super(message)
    this.name = 'PaperTradingError'
    this.statusCode = statusCode
    this.code = code
  }
}

function normalizePriceSource(value: string | null | undefined): PaperPriceSource {
  if (value === 'binance_public' || value === 'gate_public' || value === 'simulated') return value
  return PAPER_PRICE_SOURCE
}

export function publicPaperAccount(
  account: PaperTradingAccount,
  priceCents?: number,
  priceSource?: string | null,
) {
  const lastPrice = priceCents ?? account.lastPriceCents
  const equityCents = paperEquityCents(account, lastPrice)
  const costBasisCents = Math.round((account.positionQtySats / 1e8) * account.avgCostCents)
  const unrealizedPnlCents =
    account.positionQtySats > 0
      ? paperEquityCents(account, lastPrice) - account.cashCents - costBasisCents
      : 0
  const returnPct =
    account.initialCapitalCents > 0
      ? ((equityCents - account.initialCapitalCents) / account.initialCapitalCents) * 100
      : 0
  return {
    id: account.id,
    baseAsset: 'BTC' as const,
    quoteCurrency: 'USDT' as const,
    tradingPair: 'BTC/USDT' as const,
    initialCapitalCents: account.initialCapitalCents,
    cashCents: account.cashCents,
    positionQtySats: account.positionQtySats,
    avgCostCents: account.avgCostCents,
    realizedPnlCents: account.realizedPnlCents,
    unrealizedPnlCents,
    feeCents: account.feeCents,
    equityCents,
    returnPct,
    autoEnabled: account.autoEnabled,
    runCount: account.runCount,
    lastRunAt: account.lastRunAt,
    lastPriceCents: account.lastPriceCents,
    lastSignal: account.lastSignal,
    lastSignalReason: account.lastSignalReason,
    priceHistory: account.priceHistory ?? [],
    priceSource: normalizePriceSource(priceSource),
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  }
}

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

async function lockOrCreatePaperAccount(tx: DbTx, userId: string): Promise<PaperTradingAccount> {
  await tx
    .insert(paperTradingAccounts)
    .values({
      userId,
      initialCapitalCents: PAPER_INITIAL_CAPITAL_CENTS,
      cashCents: PAPER_INITIAL_CAPITAL_CENTS,
      autoEnabled: true,
    })
    .onConflictDoNothing({ target: paperTradingAccounts.userId })
  const [row] = await tx
    .select()
    .from(paperTradingAccounts)
    .where(eq(paperTradingAccounts.userId, userId))
    .limit(1)
    .for('update')
  if (!row) throw new PaperTradingError('模拟盘账户初始化失败', 500)
  return row
}

async function latestPriceSource(tx: DbTx, accountId: string): Promise<PaperPriceSource> {
  const [run] = await tx
    .select({ priceSource: paperTradingRuns.priceSource })
    .from(paperTradingRuns)
    .where(eq(paperTradingRuns.accountId, accountId))
    .orderBy(desc(paperTradingRuns.createdAt))
    .limit(1)
  return normalizePriceSource(run?.priceSource)
}

async function insertReplayRows(
  tx: DbTx,
  userId: string,
  accountId: string,
  replay: PaperReplayResult,
): Promise<void> {
  if (replay.orders.length > 0) {
    await tx.insert(paperTradingOrders).values(
      replay.orders.map((order: PaperReplayOrder) => ({
        userId,
        accountId,
        side: order.side,
        qtySats: order.qtySats,
        priceCents: order.priceCents,
        amountCents: order.amountCents,
        feeCents: order.feeCents,
        pnlCents: order.pnlCents,
        signal: order.signal,
        reason: order.reason,
        priceSource: order.priceSource,
        createdAt: order.createdAt,
      })),
    )
  }
  if (replay.runs.length > 0) {
    await tx.insert(paperTradingRuns).values(
      replay.runs.map((run: PaperReplayRun) => ({
        userId,
        accountId,
        priceCents: run.priceCents,
        signal: run.signal,
        reason: run.reason,
        equityCents: run.equityCents,
        cashCents: run.cashCents,
        positionQtySats: run.positionQtySats,
        auto: run.auto,
        priceSource: run.priceSource,
        createdAt: run.createdAt,
      })),
    )
  }
}

async function buildSeedReplay(
  userId: string,
  now: Date,
): Promise<{ replay: PaperReplayResult | null; source: PaperPriceSource }> {
  const snapshot = await fetchPaperMarketSnapshot({ now })
  const source: PaperPriceSource = snapshot?.source ?? 'simulated'
  const candles = snapshot?.candles ?? buildFallbackPaperCandles(userId, now)
  return {
    replay: replayPaperStrategy({ candles, priceSource: source }),
    source,
  }
}

export async function openPaperAccount(userId: string) {
  const now = new Date()
  const { replay, source } = await buildSeedReplay(userId, now)
  return db.transaction(async (tx) => {
    const account = await lockOrCreatePaperAccount(tx, userId)
    if (account.runCount > 0) {
      return publicPaperAccount(account, undefined, await latestPriceSource(tx, account.id))
    }
    if (!replay) {
      return publicPaperAccount(account, undefined, source)
    }
    const [updated] = await tx
      .update(paperTradingAccounts)
      .set({
        initialCapitalCents: replay.initialCapitalCents,
        cashCents: replay.cashCents,
        positionQtySats: replay.positionQtySats,
        avgCostCents: replay.avgCostCents,
        realizedPnlCents: replay.realizedPnlCents,
        feeCents: replay.feeCents,
        runCount: replay.runCount,
        lastRunAt: replay.lastRunAt,
        lastPriceCents: replay.lastPriceCents,
        lastSignal: replay.lastSignal,
        lastSignalReason: replay.lastSignalReason,
        priceHistory: replay.priceHistory,
        updatedAt: now,
      })
      .where(eq(paperTradingAccounts.id, account.id))
      .returning()
    if (!updated) throw new PaperTradingError('模拟盘行情回放写入失败', 500)
    await insertReplayRows(tx, userId, account.id, replay)
    return publicPaperAccount(updated, undefined, source)
  })
}

export async function getPaperAccountState(userId: string) {
  const [account] = await db
    .select()
    .from(paperTradingAccounts)
    .where(eq(paperTradingAccounts.userId, userId))
    .limit(1)
  const fx: PaperUsdCnyRate = await getUsdCnyRate()
  const scheduler = getPaperSchedulerSnapshot()
  if (!account) {
    return {
      opened: false,
      account: null,
      orders: [] as PaperTradingOrder[],
      runs: [] as PaperTradingRun[],
      analytics: null as PaperAnalytics | null,
      scheduler,
      fx,
    }
  }
  const [ordersDesc, runsDesc, snapshot] = await Promise.all([
    db
      .select()
      .from(paperTradingOrders)
      .where(eq(paperTradingOrders.userId, userId))
      .orderBy(desc(paperTradingOrders.createdAt))
      .limit(300),
    db
      .select()
      .from(paperTradingRuns)
      .where(eq(paperTradingRuns.userId, userId))
      .orderBy(desc(paperTradingRuns.createdAt))
      .limit(1800),
    fetchPaperMarketSnapshot(),
  ])
  const source = normalizePriceSource(runsDesc[0]?.priceSource)
  const runsAsc = [...runsDesc].reverse()
  const candles =
    snapshot && snapshot.candles.length >= 2
      ? snapshot.candles
      : buildRunsAsFallbackCandles(runsAsc)
  const analytics = buildPaperAnalytics({
    initialCapitalCents: account.initialCapitalCents,
    feeCents: account.feeCents,
    orders: ordersDesc,
    runs: runsAsc,
    candles,
    priceSource: source,
  })
  return {
    opened: true,
    account: publicPaperAccount(account, undefined, source),
    orders: ordersDesc.slice(0, 120),
    runs: runsDesc.slice(0, 80),
    analytics,
    scheduler,
    fx,
  }
}

export async function resetPaperAccount(userId: string) {
  const now = new Date()
  const { replay, source } = await buildSeedReplay(userId, now)
  return db.transaction(async (tx) => {
    const account = await lockOrCreatePaperAccount(tx, userId)
    await tx.delete(paperTradingOrders).where(eq(paperTradingOrders.accountId, account.id))
    await tx.delete(paperTradingRuns).where(eq(paperTradingRuns.accountId, account.id))
    const [updated] = await tx
      .update(paperTradingAccounts)
      .set({
        initialCapitalCents: PAPER_INITIAL_CAPITAL_CENTS,
        cashCents: replay?.cashCents ?? PAPER_INITIAL_CAPITAL_CENTS,
        positionQtySats: replay?.positionQtySats ?? 0,
        avgCostCents: replay?.avgCostCents ?? 0,
        realizedPnlCents: replay?.realizedPnlCents ?? 0,
        feeCents: replay?.feeCents ?? 0,
        runCount: replay?.runCount ?? 0,
        lastRunAt: replay?.lastRunAt ?? null,
        lastPriceCents: replay?.lastPriceCents ?? 0,
        lastSignal: replay?.lastSignal ?? null,
        lastSignalReason: replay?.lastSignalReason ?? null,
        priceHistory: replay?.priceHistory ?? [],
        updatedAt: now,
      })
      .where(eq(paperTradingAccounts.id, account.id))
      .returning()
    if (!updated) throw new PaperTradingError('模拟盘重置失败', 500)
    if (replay) await insertReplayRows(tx, userId, account.id, replay)
    return publicPaperAccount(updated, undefined, source)
  })
}

export async function setPaperAutoEnabled(userId: string, enabled: boolean) {
  return db.transaction(async (tx) => {
    const account = await lockOrCreatePaperAccount(tx, userId)
    const changed = account.autoEnabled === enabled ? null : { autoEnabled: enabled }
    const [updated] = changed
      ? await tx
          .update(paperTradingAccounts)
          .set({ ...changed, updatedAt: new Date() })
          .where(eq(paperTradingAccounts.id, account.id))
          .returning()
      : [account]
    if (!updated) throw new PaperTradingError('模拟盘设置保存失败', 500)
    return publicPaperAccount(updated, undefined, await latestPriceSource(tx, account.id))
  })
}

export async function runPaperTradingCycle(
  userId: string,
  options: {
    auto?: boolean
    force?: boolean
    now?: Date
    snapshot?: PaperMarketSnapshot | null
  } = {},
) {
  const now = options.now ?? new Date()
  const auto = options.auto === true
  const snapshot =
    options.snapshot === undefined ? await fetchPaperMarketSnapshot({ now }) : options.snapshot
  return db.transaction(async (tx) => {
    const account = await lockOrCreatePaperAccount(tx, userId)
    if (
      auto &&
      !options.force &&
      account.lastRunAt &&
      now.getTime() - new Date(account.lastRunAt).getTime() < 50_000
    ) {
      return {
        skipped: true as const,
        reason: '本轮自动运行尚未到时间',
        account: publicPaperAccount(account, undefined, await latestPriceSource(tx, account.id)),
      }
    }
    const tickIndex = account.runCount + 1
    let priceCents: number
    let decisionCandles: PaperCandle[]
    let priceSource: PaperPriceSource
    if (snapshot && snapshot.candles.length >= PAPER_MIN_HISTORY) {
      priceSource = snapshot.source
      priceCents = Math.round(snapshot.priceCents)
      decisionCandles = snapshot.candles
    } else {
      priceSource = 'simulated'
      const previousPrice =
        account.lastPriceCents > 0 ? account.lastPriceCents : PAPER_BASE_PRICE_CENTS
      priceCents = nextSimulatedPriceCents(previousPrice, tickIndex, userId)
      const prior = (account.priceHistory ?? []).filter((value) => value > 0).slice(-59)
      const closes = [...prior, priceCents]
      decisionCandles = closes.map((closeCents, index) => ({
        time: now.getTime() - (closes.length - 1 - index) * PAPER_TIMEFRAME_MS,
        openCents: closeCents,
        highCents: closeCents,
        lowCents: closeCents,
        closeCents,
        volume: 0,
      }))
    }
    const history = decisionCandles.slice(-60).map((c) => Math.round(c.closeCents))

    const peakPriceCents =
      account.positionQtySats > 0
        ? Math.max(
            account.avgCostCents,
            ...decisionCandles
              .slice(-60)
              .map((c) => Math.max(c.highCents ?? c.closeCents, c.closeCents)),
            priceCents,
          )
        : 0
    const decision = decidePaperTrade({
      candles: decisionCandles,
      priceCents,
      cashCents: account.cashCents,
      positionQtySats: account.positionQtySats,
      avgCostCents: account.avgCostCents,
      peakPriceCents,
    })

    let cashCents = account.cashCents
    let positionQtySats = account.positionQtySats
    let avgCostCents = account.avgCostCents
    let realizedPnlCents = account.realizedPnlCents
    let feeCents = account.feeCents
    let order: PaperTradingOrder | null = null
    let executedSignal: PaperSignal = 'hold'
    let signalReason = decision.reason

    if (decision.signal === 'buy' && positionQtySats === 0) {
      const spendTarget = Math.floor(cashCents * PAPER_POSITION_RATIO)
      const qtySats = Math.min(Math.floor((spendTarget / priceCents) * 1e8), PAPER_MAX_QTY_SATS)
      if (qtySats > 0) {
        const amountCents = Math.round((qtySats / 1e8) * priceCents)
        const tradeFee = Math.floor((amountCents * PAPER_FEE_BPS) / 10_000)
        const totalCost = amountCents + tradeFee
        if (totalCost <= cashCents) {
          positionQtySats = qtySats
          avgCostCents = priceCents
          cashCents -= totalCost
          feeCents += tradeFee
          executedSignal = 'buy'
          const [inserted] = await tx
            .insert(paperTradingOrders)
            .values({
              userId,
              accountId: account.id,
              side: 'buy',
              qtySats,
              priceCents,
              amountCents,
              feeCents: tradeFee,
              pnlCents: 0,
              signal: 'buy',
              reason: decision.reason,
              priceSource,
              createdAt: now,
            })
            .returning()
          order = inserted ?? null
        } else {
          signalReason = '买入信号已出现，但可用模拟资金不足，未执行'
        }
      } else {
        signalReason = '买入信号已出现，但可买数量不足，未执行'
      }
    } else if (decision.signal === 'sell' && positionQtySats > 0) {
      const qtySats = positionQtySats
      const grossCents = Math.round((qtySats / 1e8) * priceCents)
      const tradeFee = Math.floor((grossCents * PAPER_FEE_BPS) / 10_000)
      const proceeds = grossCents - tradeFee
      const costBasis = Math.round((qtySats / 1e8) * avgCostCents)
      const pnlCents = proceeds - costBasis
      cashCents += proceeds
      realizedPnlCents += pnlCents
      feeCents += tradeFee
      positionQtySats = 0
      avgCostCents = 0
      executedSignal = 'sell'
      const [inserted] = await tx
        .insert(paperTradingOrders)
        .values({
          userId,
          accountId: account.id,
          side: 'sell',
          qtySats,
          priceCents,
          amountCents: grossCents,
          feeCents: tradeFee,
          pnlCents,
          signal: 'sell',
          reason: decision.reason,
          priceSource,
          createdAt: now,
        })
        .returning()
      order = inserted ?? null
    }

    const equityCents = paperEquityCents({ cashCents, positionQtySats }, priceCents)
    const [updated] = await tx
      .update(paperTradingAccounts)
      .set({
        cashCents,
        positionQtySats,
        avgCostCents,
        realizedPnlCents,
        feeCents,
        runCount: tickIndex,
        lastRunAt: now,
        lastPriceCents: priceCents,
        lastSignal: executedSignal,
        lastSignalReason: signalReason,
        priceHistory: history,
        updatedAt: now,
      })
      .where(eq(paperTradingAccounts.id, account.id))
      .returning()
    if (!updated) throw new PaperTradingError('模拟盘运行写入失败', 500)

    await tx.insert(paperTradingRuns).values({
      userId,
      accountId: account.id,
      priceCents,
      signal: executedSignal,
      reason: signalReason,
      equityCents,
      cashCents,
      positionQtySats,
      auto,
      priceSource,
      createdAt: now,
    })

    return {
      skipped: false as const,
      account: publicPaperAccount(updated, undefined, priceSource),
      order,
      decision: { signal: executedSignal, reason: signalReason },
      priceCents,
      priceSource,
    }
  })
}

/** 自动托管调度一轮：持续处理开启自动托管且到点的账户，直到用户手动停止。 */
export async function runDuePaperAccounts(limit = 50): Promise<number> {
  const threshold = new Date(Date.now() - 55_000)
  const due = await db
    .select({ userId: paperTradingAccounts.userId })
    .from(paperTradingAccounts)
    .where(
      and(
        eq(paperTradingAccounts.autoEnabled, true),
        or(isNull(paperTradingAccounts.lastRunAt), lt(paperTradingAccounts.lastRunAt, threshold)),
      ),
    )
    .limit(limit)
  const dueUsers = due ?? []
  let ran = 0
  for (const row of dueUsers) {
    try {
      const result = await runPaperTradingCycle(row.userId, { auto: true })
      if (!result.skipped) ran += 1
    } catch (e) {
      logger.warn('[paper-trading] auto cycle failed', { error: e, userId: row.userId })
    }
  }
  return ran
}

export async function countPaperAccounts(): Promise<number> {
  const [row] = await db.select({ total: sql<number>`count(*)::int` }).from(paperTradingAccounts)
  return Number(row?.total ?? 0)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

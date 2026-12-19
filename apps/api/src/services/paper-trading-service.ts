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
import {
  PAPER_BASE_PRICE_CENTS,
  PAPER_FEE_BPS,
  PAPER_INITIAL_CAPITAL_CENTS,
  PAPER_POSITION_RATIO,
  PAPER_PRICE_SOURCE,
  decidePaperTrade,
  nextSimulatedPriceCents,
  paperEquityCents,
} from './paper-trading-strategy.js'


export {
  PAPER_BASE_PRICE_CENTS,
  PAPER_FEE_BPS,
  PAPER_INITIAL_CAPITAL_CENTS,
  PAPER_MIN_HISTORY,
  PAPER_POSITION_RATIO,
  PAPER_PRICE_SOURCE,
  PAPER_STOP_LOSS_PCT,
  PAPER_TAKE_PROFIT_PCT,
  decidePaperTrade,
  nextSimulatedPriceCents,
  paperEquityCents,
} from './paper-trading-strategy.js'
export type { PaperDecision, PaperSignal } from './paper-trading-strategy.js'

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

export function publicPaperAccount(account: PaperTradingAccount, priceCents?: number) {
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
    priceSource: PAPER_PRICE_SOURCE,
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

export async function openPaperAccount(userId: string) {
  return db.transaction(async (tx) => {
    const account = await lockOrCreatePaperAccount(tx, userId)
    return publicPaperAccount(account)
  })
}

export async function getPaperAccountState(userId: string) {
  const [account] = await db
    .select()
    .from(paperTradingAccounts)
    .where(eq(paperTradingAccounts.userId, userId))
    .limit(1)
  if (!account) {
    return {
      opened: false,
      account: null,
      orders: [] as PaperTradingOrder[],
      runs: [] as PaperTradingRun[],
    }
  }
  const [orders, runs] = await Promise.all([
    db
      .select()
      .from(paperTradingOrders)
      .where(eq(paperTradingOrders.userId, userId))
      .orderBy(desc(paperTradingOrders.createdAt))
      .limit(30),
    db
      .select()
      .from(paperTradingRuns)
      .where(eq(paperTradingRuns.userId, userId))
      .orderBy(desc(paperTradingRuns.createdAt))
      .limit(30),
  ])
  return {
    opened: true,
    account: publicPaperAccount(account),
    orders,
    runs,
  }
}

export async function resetPaperAccount(userId: string) {
  return db.transaction(async (tx) => {
    const account = await lockOrCreatePaperAccount(tx, userId)
    await tx.delete(paperTradingOrders).where(eq(paperTradingOrders.accountId, account.id))
    await tx.delete(paperTradingRuns).where(eq(paperTradingRuns.accountId, account.id))
    const [updated] = await tx
      .update(paperTradingAccounts)
      .set({
        initialCapitalCents: PAPER_INITIAL_CAPITAL_CENTS,
        cashCents: PAPER_INITIAL_CAPITAL_CENTS,
        positionQtySats: 0,
        avgCostCents: 0,
        realizedPnlCents: 0,
        feeCents: 0,
        runCount: 0,
        lastRunAt: null,
        lastPriceCents: 0,
        lastSignal: null,
        lastSignalReason: null,
        priceHistory: [],
        updatedAt: new Date(),
      })
      .where(eq(paperTradingAccounts.id, account.id))
      .returning()
    if (!updated) throw new PaperTradingError('模拟盘重置失败', 500)
    return publicPaperAccount(updated)
  })
}

export async function setPaperAutoEnabled(userId: string, enabled: boolean) {
  return db.transaction(async (tx) => {
    const account = await lockOrCreatePaperAccount(tx, userId)
    const [updated] = await tx
      .update(paperTradingAccounts)
      .set({ autoEnabled: enabled, updatedAt: new Date() })
      .where(eq(paperTradingAccounts.id, account.id))
      .returning()
    if (!updated) throw new PaperTradingError('模拟盘设置保存失败', 500)
    return publicPaperAccount(updated)
  })
}

export async function runPaperTradingCycle(
  userId: string,
  options: { auto?: boolean; force?: boolean; now?: Date } = {},
) {
  const now = options.now ?? new Date()
  const auto = options.auto === true
  return db.transaction(async (tx) => {
    const account = await lockOrCreatePaperAccount(tx, userId)
    if (
      auto &&
      !options.force &&
      account.lastRunAt &&
      now.getTime() - new Date(account.lastRunAt).getTime() < 50_000
    ) {
      return { skipped: true as const, reason: '本轮自动运行尚未到时间', account: publicPaperAccount(account) }
    }
    const tickIndex = account.runCount + 1
    const previousPrice = account.lastPriceCents > 0 ? account.lastPriceCents : PAPER_BASE_PRICE_CENTS
    const priceCents = nextSimulatedPriceCents(previousPrice, tickIndex, userId)
    const history = [...(account.priceHistory ?? []), priceCents].slice(-60)
    const decision = decidePaperTrade({
      history,
      priceCents,
      cashCents: account.cashCents,
      positionQtySats: account.positionQtySats,
      avgCostCents: account.avgCostCents,
    })

    let cashCents = account.cashCents
    let positionQtySats = account.positionQtySats
    let avgCostCents = account.avgCostCents
    let realizedPnlCents = account.realizedPnlCents
    let feeCents = account.feeCents
    let order: PaperTradingOrder | null = null

    if (decision.signal === 'buy') {
      const spendTarget = Math.floor(cashCents * PAPER_POSITION_RATIO)
      const qtySats = Math.floor((spendTarget / priceCents) * 1e8)
      if (qtySats > 0) {
        const amountCents = Math.round((qtySats / 1e8) * priceCents)
        const tradeFee = Math.floor((amountCents * PAPER_FEE_BPS) / 10_000)
        const totalCost = amountCents + tradeFee
        if (totalCost <= cashCents) {
          const nextQty = positionQtySats + qtySats
          avgCostCents =
            nextQty > 0
              ? Math.round((avgCostCents * positionQtySats + priceCents * qtySats) / nextQty)
              : priceCents
          positionQtySats = nextQty
          cashCents -= totalCost
          feeCents += tradeFee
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
              priceSource: PAPER_PRICE_SOURCE,
              createdAt: now,
            })
            .returning()
          order = inserted ?? null
        }
      }
    } else if (decision.signal === 'sell' && positionQtySats > 0) {
      const qtySats = positionQtySats
      const grossCents = Math.round((qtySats / 1e8) * priceCents)
      const tradeFee = Math.floor((grossCents * PAPER_FEE_BPS) / 10_000)
      const proceeds = grossCents - tradeFee
      const costBasis = Math.round((qtySats / 1e8) * avgCostCents)
      const pnl = proceeds - costBasis
      cashCents += proceeds
      positionQtySats = 0
      avgCostCents = 0
      realizedPnlCents += pnl
      feeCents += tradeFee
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
          pnlCents: pnl,
          signal: 'sell',
          reason: decision.reason,
          priceSource: PAPER_PRICE_SOURCE,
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
        lastSignal: order ? order.side : 'hold',
        lastSignalReason: decision.reason,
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
      signal: order ? order.side : 'hold',
      reason: decision.reason,
      equityCents,
      cashCents,
      positionQtySats,
      auto,
      priceSource: PAPER_PRICE_SOURCE,
      createdAt: now,
    })

    return {
      skipped: false as const,
      account: publicPaperAccount(updated),
      order,
      decision,
      priceCents,
    }
  })
}

/** 自动运行调度一轮：仅处理开启自动运行且距上次运行超过 55 秒的账户。 */
export async function runDuePaperAccounts(limit = 20): Promise<number> {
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
  const [row] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(paperTradingAccounts)
  return Number(row?.total ?? 0)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

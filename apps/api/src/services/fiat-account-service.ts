// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import {
  fiatAccounts,
  fiatTransactions,
  fiatWithdrawals,
  orders,
  usdtPayments,
  zhihuiValueAccounts,
  zhihuiValueTransactions,
  type FiatAccount,
  type FiatWithdrawal,
} from '@ihui/database'
import { db } from '../db/index.js'
import { generateOrderNumber } from '../utils/crypto-random.js'
import { listStoredBankCards } from './bank-card-store.js'

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/** 真钱充值订单类型：与既有 1 会员 / 2 智汇值充值 / 9 学费 / 10 算力包等订单隔离。 */
export const FIAT_RECHARGE_ORDER_TYPE = 11
/** 真钱兑换智汇值：1 元真钱 = 1 元智汇值（账内均以分记账，1:1）。 */
export const FIAT_EXCHANGE_MIN_CENTS = 100
export const FIAT_WITHDRAW_MIN_CENTS = 100
export const FIAT_WITHDRAW_FEE_RATE = 0

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  alipay: '支付宝',
  wechat: '微信支付',
  wechat_native: '微信支付',
  wechat_android: '微信支付',
  usdt: 'USDT',
  usdt_trc20: 'USDT（TRC20）',
  usdt_erc20: 'USDT（ERC20）',
  paypal: 'PayPal',
}

export interface FiatRechargeChannel {
  code: string
  name: string
  available: boolean
  note: string
}

/**
 * 真钱充值渠道：微信/支付宝复用已配置商户；USDT 复用项目已配置的链上收款地址与汇率配置。
 * USDT 是否可用以既有 fail-closed 配置检查为准；ERC20 需要配置免费公共节点 ERC20_RPC_URL 或 Etherscan 查询密钥。
 */
export async function getFiatRechargeChannels(): Promise<FiatRechargeChannel[]> {
  let alipayAvailable = false
  let wechatAvailable = false
  try {
    const [{ isAlipayConfigured }, { isWechatPayConfigured, isCallbackSignatureVerificationReady }] =
      await Promise.all([import('./alipay.js'), import('./wechat-pay.js')])
    alipayAvailable = isAlipayConfigured()
    wechatAvailable = isWechatPayConfigured() && isCallbackSignatureVerificationReady()
  } catch {
    alipayAvailable = false
    wechatAvailable = false
  }
  const enabledNote = '支持支付宝及已绑定的银行卡、信用卡付款，支付成功后进入真钱账户本金'
  const channels: FiatRechargeChannel[] = [
    {
      code: 'alipay',
      name: '支付宝',
      available: alipayAvailable,
      note: alipayAvailable ? enabledNote : '支付宝商户配置或证书未就绪，请检查商户密钥文件',
    },
    {
      code: 'wechat',
      name: '微信支付',
      available: wechatAvailable,
      note: wechatAvailable ? '支持微信及已绑定的银行卡、信用卡付款，支付成功后进入真钱账户本金' : '微信支付商户配置或证书未就绪，请检查商户密钥文件',
    },
  ]
  try {
    const { getUsdtPaymentConfig, isTronAddress, isErc20Address, isErc20ChainQueryConfigured } =
      await import('./payment-usdt-service.js')
    const cfg = await getUsdtPaymentConfig()
    const trcAvailable =
      cfg.supportedNetworks.includes('TRC20') &&
      Boolean(cfg.trc20Address) &&
      isTronAddress(cfg.trc20Address as string)
    const ercAvailable =
      cfg.supportedNetworks.includes('ERC20') &&
      Boolean(cfg.erc20Address) &&
      isErc20Address(cfg.erc20Address as string) &&
      isErc20ChainQueryConfigured()
    const rate = Number.isFinite(cfg.rate) ? cfg.rate.toFixed(2) : String(cfg.rate)
    const note = `按当前 1 USDT = ${rate} 元折算，链上确认到账后进入真钱账户本金`
    channels.push({
      code: 'usdt_trc20',
      name: 'USDT（TRC20）',
      available: trcAvailable,
      note: trcAvailable ? note : 'USDT（TRC20）收款地址未配置或格式不正确',
    })
    channels.push({
      code: 'usdt_erc20',
      name: 'USDT（ERC20）',
      available: ercAvailable,
      note: ercAvailable ? note : 'USDT（ERC20）链上确认服务暂不可用，可先使用 TRC20',
    })
  } catch {
    channels.push({
      code: 'usdt_trc20',
      name: 'USDT（TRC20）',
      available: false,
      note: 'USDT 收款配置读取失败，请稍后重试',
    })
    channels.push({
      code: 'usdt_erc20',
      name: 'USDT（ERC20）',
      available: false,
      note: 'USDT 收款配置读取失败，请稍后重试',
    })
  }
  return channels
}

/** 创建真钱账户 USDT 充值单：USDT 订单 + 对应真钱充值订单（orderType=11）双向落库。 */
export async function createFiatUsdtRecharge(
  userId: string,
  amountCents: number,
  network: 'TRC20' | 'ERC20',
) {
  if (!Number.isInteger(amountCents) || amountCents < 100) {
    throw new FiatAccountError('充值金额至少 1 元')
  }
  const { createUsdtPayment } = await import('./payment-usdt-service.js')
  const result = await createUsdtPayment(userId, amountCents, network)
  try {
    await db.insert(orders).values({
      orderNo: result.orderId,
      userId,
      amount: amountCents,
      currency: 'CNY',
      status: 'pending',
      paymentMethod: network === 'TRC20' ? 'usdt_trc20' : 'usdt_erc20',
      orderType: FIAT_RECHARGE_ORDER_TYPE,
      targetTitle: `真钱账户充值（USDT ${network}）`,
    })
  } catch (e) {
    // 订单凭证落库失败则撤销刚创建的待支付 USDT 单，避免无凭证悬空单。
    await db
      .delete(usdtPayments)
      .where(and(eq(usdtPayments.orderId, result.orderId), eq(usdtPayments.status, 'pending')))
      .catch(() => undefined)
    throw e
  }
  return { ...result, amountCents }
}

export class FiatAccountError extends Error {
  readonly statusCode: number
  readonly code: string

  constructor(message: string, statusCode = 400, code = 'fiat_account_error') {
    super(message)
    this.name = 'FiatAccountError'
    this.statusCode = statusCode
    this.code = code
  }
}

function isUniqueViolation(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === 'object' &&
      'code' in error &&
      (error as { code?: unknown }).code === '23505',
  )
}

async function lockFiatAccount(tx: DbTx, userId: string): Promise<FiatAccount> {
  await tx
    .insert(fiatAccounts)
    .values({ userId })
    .onConflictDoNothing({ target: fiatAccounts.userId })
  const [row] = await tx
    .select()
    .from(fiatAccounts)
    .where(eq(fiatAccounts.userId, userId))
    .limit(1)
    .for('update')
  if (!row) throw new FiatAccountError('真钱账户初始化失败，请稍后重试', 500)
  return row
}

function publicAccount(row: FiatAccount) {
  return {
    availableCents: row.availableCents,
    frozenCents: row.frozenCents,
    principalCents: row.principalCents,
    profitCents: row.profitCents,
    giftCents: row.giftCents,
    totalRechargedCents: row.totalRechargedCents,
    totalWithdrawnCents: row.totalWithdrawnCents,
    totalExchangedCents: row.totalExchangedCents,
    updatedAt: row.updatedAt,
  }
}

export async function getFiatAccountSummary(userId: string) {
  const [account] = await db.select().from(fiatAccounts).where(eq(fiatAccounts.userId, userId)).limit(1)
  const [zhihui] = await db
    .select({
      balanceCents: zhihuiValueAccounts.balanceCents,
      dailyCents: zhihuiValueAccounts.dailyCents,
      reservedCents: zhihuiValueAccounts.reservedCents,
      frozenCents: zhihuiValueAccounts.frozenCents,
    })
    .from(zhihuiValueAccounts)
    .where(eq(zhihuiValueAccounts.userId, userId))
    .limit(1)
  return {
    account: account
      ? publicAccount(account)
      : {
          availableCents: 0,
          frozenCents: 0,
          principalCents: 0,
          profitCents: 0,
          giftCents: 0,
          totalRechargedCents: 0,
          totalWithdrawnCents: 0,
          totalExchangedCents: 0,
          updatedAt: null,
        },
    zhihuiValue: {
      balanceCents: zhihui?.balanceCents ?? 0,
      availableCents: Math.max(
        0,
        (zhihui?.balanceCents ?? 0) + (zhihui?.dailyCents ?? 0) - (zhihui?.reservedCents ?? 0),
      ),
    },
    exchangeRate: 1,
    minExchangeCents: FIAT_EXCHANGE_MIN_CENTS,
    minWithdrawCents: FIAT_WITHDRAW_MIN_CENTS,
    channels: await getFiatRechargeChannels(),
  }
}

export async function listFiatTransactions(userId: string, page = 1, pageSize = 20) {
  const offset = (page - 1) * pageSize
  const [rows, totalRow] = await Promise.all([
    db
      .select()
      .from(fiatTransactions)
      .where(eq(fiatTransactions.userId, userId))
      .orderBy(desc(fiatTransactions.createdAt))
      .limit(pageSize)
      .offset(offset),
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(fiatTransactions)
      .where(eq(fiatTransactions.userId, userId)),
  ])
  return { items: rows, total: Number(totalRow[0]?.total ?? 0), page, pageSize }
}

/**
 * 支付成功回调入账：只把真实支付金额记入真钱本金。
 * 幂等键 = (related_order_no, source='recharge')，重复回调/重放不会二次入账。
 */
export async function creditFiatRecharge(input: {
  userId: string
  amountCents: number
  orderNo: string
  payMethod: string
  outerTx?: DbTx
}): Promise<{ credited: boolean; account: FiatAccount }> {
  const { userId, amountCents, orderNo, payMethod, outerTx } = input
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new FiatAccountError('充值金额必须大于 0')
  }
  const run = async (tx: DbTx) => {
    const locked = await lockFiatAccount(tx, userId)
    const [existing] = await tx
      .select({ id: fiatTransactions.id })
      .from(fiatTransactions)
      .where(
        and(
          eq(fiatTransactions.relatedOrderNo, orderNo),
          eq(fiatTransactions.source, 'recharge'),
        ),
      )
      .limit(1)
    if (existing) return { credited: false, account: locked }

    const [updated] = await tx
      .update(fiatAccounts)
      .set({
        availableCents: sql`${fiatAccounts.availableCents} + ${amountCents}`,
        principalCents: sql`${fiatAccounts.principalCents} + ${amountCents}`,
        totalRechargedCents: sql`${fiatAccounts.totalRechargedCents} + ${amountCents}`,
        updatedAt: new Date(),
      })
      .where(eq(fiatAccounts.userId, userId))
      .returning()
    if (!updated) throw new FiatAccountError('真钱账户入账失败', 500)

    const methodLabel = PAYMENT_METHOD_LABELS[payMethod] ?? payMethod
    await tx.insert(fiatTransactions).values({
      userId,
      type: 'recharge',
      source: 'recharge',
      amountCents,
      principalDeltaCents: amountCents,
      balanceAfterCents: updated.availableCents,
      frozenAfterCents: updated.frozenCents,
      description: `真钱充值（${methodLabel}）`,
      referenceId: orderNo,
      relatedOrderNo: orderNo,
    })
    return { credited: true, account: updated }
  }
  if (outerTx) return run(outerTx)
  try {
    return await db.transaction(run)
  } catch (e) {
    if (isUniqueViolation(e)) {
      const [account] = await db
        .select()
        .from(fiatAccounts)
        .where(eq(fiatAccounts.userId, userId))
        .limit(1)
      if (account) return { credited: false, account }
    }
    throw e
  }
}

/** Saga 补偿：撤销刚入账的真钱充值（仅在支付事务回滚时使用）。 */
export async function reverseFiatRecharge(orderNo: string, reason: string): Promise<boolean> {
  try {
    return await db.transaction(async (tx) => {
      const [origin] = await tx
        .select()
        .from(fiatTransactions)
        .where(
          and(
            eq(fiatTransactions.relatedOrderNo, orderNo),
            eq(fiatTransactions.source, 'recharge'),
          ),
        )
        .limit(1)
      if (!origin) return false
      const [existing] = await tx
        .select({ id: fiatTransactions.id })
        .from(fiatTransactions)
        .where(
          and(
            eq(fiatTransactions.relatedOrderNo, orderNo),
            eq(fiatTransactions.source, 'recharge_reversal'),
          ),
        )
        .limit(1)
      if (existing) return false
      const locked = await lockFiatAccount(tx, origin.userId)
      const amount = origin.amountCents
      if (locked.principalCents < amount || locked.availableCents < amount) {
        throw new FiatAccountError(
          '真钱本金已使用，无法自动撤销本次充值，请人工核对处理',
          409,
          'fiat_reversal_unavailable',
        )
      }
      const [updated] = await tx
        .update(fiatAccounts)
        .set({
          availableCents: sql`${fiatAccounts.availableCents} - ${amount}`,
          principalCents: sql`${fiatAccounts.principalCents} - ${amount}`,
          totalRechargedCents: sql`${fiatAccounts.totalRechargedCents} - ${amount}`,
          updatedAt: new Date(),
        })
        .where(eq(fiatAccounts.userId, origin.userId))
        .returning()
      if (!updated) return false
      await tx.insert(fiatTransactions).values({
        userId: origin.userId,
        type: 'reversal',
        source: 'recharge_reversal',
        amountCents: -amount,
        principalDeltaCents: -amount,
        balanceAfterCents: updated.availableCents,
        frozenAfterCents: updated.frozenCents,
        description: reason.slice(0, 255),
        referenceId: `reversal:${orderNo}`,
        relatedOrderNo: orderNo,
      })
      void locked
      return true
    })
  } catch (e) {
    if (isUniqueViolation(e)) return false
    throw e
  }
}

export type FiatExchangeResult = {
  exchangeNo: string
  amountCents: number
  giftUsedCents: number
  profitUsedCents: number
  principalUsedCents: number
  zhihuiBalanceAfterCents: number
  account: ReturnType<typeof publicAccount>
}

/**
 * 用户主动把真钱账户余额按 1:1 手动兑换成智汇值。
 * 按「赠金 → 收益 → 本金」顺序扣减；兑换不可撤回，两边各留一条流水。
 */
export async function exchangeFiatToZhihui(
  userId: string,
  amountCents: number,
): Promise<FiatExchangeResult> {
  if (!Number.isInteger(amountCents) || amountCents < FIAT_EXCHANGE_MIN_CENTS) {
    throw new FiatAccountError(`兑换金额至少 ${FIAT_EXCHANGE_MIN_CENTS / 100} 元`)
  }
  const exchangeNo = generateOrderNumber('EX')
  return db.transaction(async (tx) => {
    const locked = await lockFiatAccount(tx, userId)
    if (locked.availableCents < amountCents) {
      throw new FiatAccountError('真钱账户可用余额不足', 400, 'insufficient_fiat_balance')
    }
    const giftUsedCents = Math.min(locked.giftCents, amountCents)
    const afterGift = amountCents - giftUsedCents
    const profitUsedCents = Math.min(locked.profitCents, afterGift)
    const principalUsedCents = afterGift - profitUsedCents
    if (principalUsedCents > locked.principalCents) {
      throw new FiatAccountError('真钱账户余额状态异常，请联系客服核对', 409)
    }

    const [fiatUpdated] = await tx
      .update(fiatAccounts)
      .set({
        availableCents: locked.availableCents - amountCents,
        principalCents: locked.principalCents - principalUsedCents,
        profitCents: locked.profitCents - profitUsedCents,
        giftCents: locked.giftCents - giftUsedCents,
        totalExchangedCents: locked.totalExchangedCents + amountCents,
        updatedAt: new Date(),
      })
      .where(eq(fiatAccounts.userId, userId))
      .returning()
    if (!fiatUpdated) throw new FiatAccountError('真钱账户扣减失败', 500)

    await tx
      .insert(zhihuiValueAccounts)
      .values({ userId })
      .onConflictDoNothing({ target: zhihuiValueAccounts.userId })
    const [zhihuiBefore] = await tx
      .select()
      .from(zhihuiValueAccounts)
      .where(eq(zhihuiValueAccounts.userId, userId))
      .limit(1)
      .for('update')
    if (!zhihuiBefore) throw new FiatAccountError('智汇值账户初始化失败', 500)

    const [zhihuiUpdated] = await tx
      .update(zhihuiValueAccounts)
      .set({
        balanceCents: sql`${zhihuiValueAccounts.balanceCents} + ${amountCents}`,
        totalEarnedCents: sql`${zhihuiValueAccounts.totalEarnedCents} + ${amountCents}`,
        updatedAt: new Date(),
      })
      .where(eq(zhihuiValueAccounts.userId, userId))
      .returning({ balanceCents: zhihuiValueAccounts.balanceCents })
    if (!zhihuiUpdated) throw new FiatAccountError('智汇值入账失败', 500)

    const description =
      `真钱账户兑换智汇值 1:1（赠金 ${giftUsedCents / 100} 元 / 收益 ${profitUsedCents / 100} 元 / 本金 ${principalUsedCents / 100} 元）`.slice(
        0,
        255,
      )
    await tx.insert(fiatTransactions).values({
      userId,
      type: 'exchange',
      source: 'exchange_zhihui',
      amountCents: -amountCents,
      principalDeltaCents: -principalUsedCents,
      profitDeltaCents: -profitUsedCents,
      giftDeltaCents: -giftUsedCents,
      balanceAfterCents: fiatUpdated.availableCents,
      frozenAfterCents: fiatUpdated.frozenCents,
      description,
      referenceId: exchangeNo,
      relatedOrderNo: exchangeNo,
    })
    await tx.insert(zhihuiValueTransactions).values({
      userId,
      type: 'earn',
      source: 'fiat_exchange',
      amountCents,
      balanceAfterCents: zhihuiUpdated.balanceCents,
      description: '真钱账户兑换智汇值（1:1）',
      referenceId: exchangeNo,
      relatedOrderNo: exchangeNo,
    })

    return {
      exchangeNo,
      amountCents,
      giftUsedCents,
      profitUsedCents,
      principalUsedCents,
      zhihuiBalanceAfterCents: zhihuiUpdated.balanceCents,
      account: publicAccount(fiatUpdated),
    }
  })
}

export async function listFiatRechargeOrders(userId: string) {
  const paid = await db
    .select({
      orderNo: orders.orderNo,
      amount: orders.amount,
      paymentMethod: orders.paymentMethod,
      paidAt: orders.paidAt,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .where(
      and(
        eq(orders.userId, userId),
        eq(orders.orderType, FIAT_RECHARGE_ORDER_TYPE),
        eq(orders.status, 'paid'),
      ),
    )
    .orderBy(desc(orders.paidAt))
    .limit(50)
  if (paid.length === 0) return []
  const orderNos = paid.map((o) => o.orderNo)
  const usedRows = await db
    .select({
      rechargeOrderNo: fiatWithdrawals.rechargeOrderNo,
      used: sql<number>`coalesce(sum(${fiatWithdrawals.amountCents}), 0)::bigint`,
    })
    .from(fiatWithdrawals)
    .where(
      and(
        eq(fiatWithdrawals.userId, userId),
        inArray(fiatWithdrawals.rechargeOrderNo, orderNos),
        inArray(fiatWithdrawals.status, ['pending', 'approved', 'completed']),
      ),
    )
    .groupBy(fiatWithdrawals.rechargeOrderNo)
  const usedMap = new Map(usedRows.map((r) => [r.rechargeOrderNo ?? '', Number(r.used ?? 0)]))
  return paid.map((o) => ({
    orderNo: o.orderNo,
    amountCents: o.amount,
    refundedCents: usedMap.get(o.orderNo) ?? 0,
    refundableCents: Math.max(0, o.amount - (usedMap.get(o.orderNo) ?? 0)),
    paymentMethod: o.paymentMethod,
    paymentMethodLabel: PAYMENT_METHOD_LABELS[o.paymentMethod ?? ''] ?? o.paymentMethod ?? '原支付渠道',
    paidAt: o.paidAt,
    createdAt: o.createdAt,
  }))
}

export async function createFiatWithdrawal(input: {
  userId: string
  amountCents: number
  source: 'principal' | 'profit'
  channel?: 'original' | 'bank_card'
  rechargeOrderNo?: string
  bankCardId?: string
}): Promise<FiatWithdrawal> {
  const { userId, amountCents, source } = input
  if (!Number.isInteger(amountCents) || amountCents < FIAT_WITHDRAW_MIN_CENTS) {
    throw new FiatAccountError(`提现金额至少 ${FIAT_WITHDRAW_MIN_CENTS / 100} 元`)
  }
  const withdrawalNo = generateOrderNumber('FD')
  let payoutAccount = ''
  let paymentMethod: string | null = null
  let rechargeOrderNo: string | null = null
  let bankCardId: string | null = null
  let channel: 'original' | 'bank_card'
  let orderAmountCents = 0

  if (source === 'principal') {
    channel = 'original'
    rechargeOrderNo = (input.rechargeOrderNo ?? '').trim()
    if (!rechargeOrderNo) throw new FiatAccountError('本金原路退回必须选择一笔充值订单')
    const [order] = await db
      .select({
        orderNo: orders.orderNo,
        amount: orders.amount,
        status: orders.status,
        orderType: orders.orderType,
        paymentMethod: orders.paymentMethod,
      })
      .from(orders)
      .where(and(eq(orders.orderNo, rechargeOrderNo), eq(orders.userId, userId)))
      .limit(1)
    if (!order || order.orderType !== FIAT_RECHARGE_ORDER_TYPE || order.status !== 'paid') {
      throw new FiatAccountError('找不到可原路退回的真钱充值订单')
    }
    if (!order.paymentMethod || !PAYMENT_METHOD_LABELS[order.paymentMethod]) {
      throw new FiatAccountError('该充值订单的支付渠道不支持原路退回')
    }
    paymentMethod = order.paymentMethod
    orderAmountCents = order.amount
    payoutAccount = `原路退回（${PAYMENT_METHOD_LABELS[paymentMethod]}）`
  } else if (source === 'profit') {
    channel = 'bank_card'
    bankCardId = (input.bankCardId ?? '').trim()
    if (!bankCardId) throw new FiatAccountError('收益提现请选择一张已绑定的银行卡')
    const cards = await listStoredBankCards(userId)
    const card = cards.find((c) => c.id === bankCardId)
    if (!card) throw new FiatAccountError('未找到该银行卡，请重新选择')
    const masked = card.number.replace(/\D/g, '').slice(-4)
    payoutAccount = `${card.bankName} 尾号 ${masked}`
  } else {
    throw new FiatAccountError('不支持的提现来源')
  }

  return db.transaction(async (tx) => {
    const locked = await lockFiatAccount(tx, userId)
    if (locked.availableCents < amountCents) {
      throw new FiatAccountError('真钱账户可用余额不足', 400, 'insufficient_fiat_balance')
    }
    if (source === 'principal') {
      if (locked.principalCents < amountCents) {
        throw new FiatAccountError('可原路退回的本金不足')
      }
      // 账户行锁内复核该笔充值订单的剩余可退金额，避免并发申请同一笔订单超额退回。
      const [usedRow] = await tx
        .select({ used: sql<number>`coalesce(sum(${fiatWithdrawals.amountCents}), 0)::bigint` })
        .from(fiatWithdrawals)
        .where(
          and(
            eq(fiatWithdrawals.userId, userId),
            eq(fiatWithdrawals.rechargeOrderNo, rechargeOrderNo as string),
            inArray(fiatWithdrawals.status, ['pending', 'approved', 'completed']),
          ),
        )
      const used = Number(usedRow?.used ?? 0)
      if (amountCents > Math.max(0, orderAmountCents - used)) {
        throw new FiatAccountError('超过该笔充值可原路退回的剩余金额')
      }
    }
    if (source === 'profit' && locked.profitCents < amountCents) {
      throw new FiatAccountError('可提现收益不足')
    }
    const feeCents = Math.floor(amountCents * FIAT_WITHDRAW_FEE_RATE)
    const actualAmountCents = amountCents - feeCents
    const [updated] = await tx
      .update(fiatAccounts)
      .set({
        availableCents: locked.availableCents - amountCents,
        frozenCents: locked.frozenCents + amountCents,
        ...(source === 'principal'
          ? { principalCents: locked.principalCents - amountCents }
          : { profitCents: locked.profitCents - amountCents }),
        updatedAt: new Date(),
      })
      .where(eq(fiatAccounts.userId, userId))
      .returning()
    if (!updated) throw new FiatAccountError('提现申请冻结失败', 500)

    const [withdrawal] = await tx
      .insert(fiatWithdrawals)
      .values({
        withdrawalNo,
        userId,
        amountCents,
        feeCents,
        actualAmountCents,
        source,
        channel,
        rechargeOrderNo,
        paymentMethod,
        bankCardId,
        payoutAccount,
        status: 'pending',
      })
      .returning()
    if (!withdrawal) throw new FiatAccountError('提现申请创建失败', 500)

    await tx.insert(fiatTransactions).values({
      userId,
      type: 'withdrawal',
      source: source === 'principal' ? 'withdrawal_principal' : 'withdrawal_profit',
      amountCents: -amountCents,
      ...(source === 'principal'
        ? { principalDeltaCents: -amountCents }
        : { profitDeltaCents: -amountCents }),
      balanceAfterCents: updated.availableCents,
      frozenAfterCents: updated.frozenCents,
      description:
        source === 'principal'
          ? `本金原路退回申请 ${withdrawalNo}（充值单 ${rechargeOrderNo}）`
          : `收益提现申请 ${withdrawalNo}`,
      referenceId: withdrawalNo,
    })
    return withdrawal
  })
}

export async function listFiatWithdrawals(userId: string) {
  return db
    .select()
    .from(fiatWithdrawals)
    .where(eq(fiatWithdrawals.userId, userId))
    .orderBy(desc(fiatWithdrawals.createdAt))
    .limit(100)
}

export async function listAdminFiatWithdrawals(input: {
  status?: string
  page?: number
  pageSize?: number
}) {
  const page = Math.max(1, input.page ?? 1)
  const pageSize = Math.min(100, Math.max(1, input.pageSize ?? 20))
  const where =
    input.status && input.status !== 'all' ? eq(fiatWithdrawals.status, input.status) : undefined
  const [items, totalRow] = await Promise.all([
    db
      .select()
      .from(fiatWithdrawals)
      .where(where)
      .orderBy(desc(fiatWithdrawals.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: sql<number>`count(*)::int` }).from(fiatWithdrawals).where(where),
  ])
  return { items, total: Number(totalRow[0]?.total ?? 0), page, pageSize }
}

export async function reviewFiatWithdrawal(input: {
  id: string
  action: 'approve' | 'reject' | 'complete'
  operatorId: string
  rejectReason?: string
  receiptNo?: string
}): Promise<FiatWithdrawal> {
  const { id, action, operatorId } = input
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(fiatWithdrawals)
      .where(eq(fiatWithdrawals.id, id))
      .limit(1)
      .for('update')
    if (!row) throw new FiatAccountError('提现申请不存在', 404)
    const now = new Date()

    if (action === 'approve') {
      if (row.status !== 'pending') throw new FiatAccountError('只有待审核申请可以审核通过', 409)
      const [updated] = await tx
        .update(fiatWithdrawals)
        .set({ status: 'approved', reviewedBy: operatorId, reviewedAt: now, updatedAt: now })
        .where(eq(fiatWithdrawals.id, id))
        .returning()
      if (!updated) throw new FiatAccountError('审核失败', 500)
      return updated
    }

    if (action === 'reject') {
      if (row.status !== 'pending' && row.status !== 'approved') {
        throw new FiatAccountError('该提现申请已结束，不能驳回', 409)
      }
      const reason = (input.rejectReason ?? '').trim() || '审核未通过'
      const locked = await lockFiatAccount(tx, row.userId)
      const [updatedAccount] = await tx
        .update(fiatAccounts)
        .set({
          availableCents: locked.availableCents + row.amountCents,
          frozenCents: sql`greatest(${fiatAccounts.frozenCents} - ${row.amountCents}, 0)`,
          ...(row.source === 'principal'
            ? { principalCents: locked.principalCents + row.amountCents }
            : { profitCents: locked.profitCents + row.amountCents }),
          updatedAt: now,
        })
        .where(eq(fiatAccounts.userId, row.userId))
        .returning()
      if (!updatedAccount) throw new FiatAccountError('提现驳回退回余额失败', 500)
      const [updated] = await tx
        .update(fiatWithdrawals)
        .set({
          status: 'rejected',
          rejectReason: reason.slice(0, 255),
          reviewedBy: operatorId,
          reviewedAt: now,
          updatedAt: now,
        })
        .where(eq(fiatWithdrawals.id, id))
        .returning()
      if (!updated) throw new FiatAccountError('驳回失败', 500)
      await tx.insert(fiatTransactions).values({
        userId: row.userId,
        type: 'refund',
        source: 'withdrawal_refund',
        amountCents: row.amountCents,
        ...(row.source === 'principal'
          ? { principalDeltaCents: row.amountCents }
          : { profitDeltaCents: row.amountCents }),
        balanceAfterCents: updatedAccount.availableCents,
        frozenAfterCents: updatedAccount.frozenCents,
        description: `提现驳回退回：${reason}`.slice(0, 255),
        referenceId: row.withdrawalNo,
        operatorId,
      })
      return updated
    }

    if (row.status !== 'approved') throw new FiatAccountError('只有已审核通过的申请可以登记完成', 409)
    const receiptNo = (input.receiptNo ?? '').trim()
    if (!receiptNo) throw new FiatAccountError('请填写打款或退款回单号')
    const locked = await lockFiatAccount(tx, row.userId)
    const [updatedAccount] = await tx
      .update(fiatAccounts)
      .set({
        frozenCents: sql`greatest(${fiatAccounts.frozenCents} - ${row.amountCents}, 0)`,
        totalWithdrawnCents: locked.totalWithdrawnCents + row.amountCents,
        updatedAt: now,
      })
      .where(eq(fiatAccounts.userId, row.userId))
      .returning()
    if (!updatedAccount) throw new FiatAccountError('提现完成记账失败', 500)
    const [updated] = await tx
      .update(fiatWithdrawals)
      .set({
        status: 'completed',
        receiptNo: receiptNo.slice(0, 128),
        completedAt: now,
        updatedAt: now,
      })
      .where(eq(fiatWithdrawals.id, id))
      .returning()
    if (!updated) throw new FiatAccountError('提现完成失败', 500)
    await tx.insert(fiatTransactions).values({
      userId: row.userId,
      type: 'withdrawal_complete',
      source: 'withdrawal_complete',
      amountCents: 0,
      balanceAfterCents: updatedAccount.availableCents,
      frozenAfterCents: updatedAccount.frozenCents,
      description: `提现已完成，回单号 ${receiptNo}`.slice(0, 255),
      referenceId: row.withdrawalNo,
      operatorId,
    })
    return updated
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

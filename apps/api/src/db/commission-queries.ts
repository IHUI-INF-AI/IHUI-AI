// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { randomUUID } from 'node:crypto'
import { eq, and, gte, desc, sql, inArray } from 'drizzle-orm'
import { db } from './index.js'
import {
  zhihuiValueAccounts,
  zhihuiValueTransactions,
  commissionFlows,
  withdrawalFlows,
  withdrawalPaymentConflicts,
  identityProportions,
  users,
  orders,
  type ZhihuiValueAccount,
  type CommissionFlow,
  type WithdrawalFlow,
} from '@ihui/database'
import { withAudit, withAuditBoth } from '../utils/audit.js'
import { toSafeCount } from '../utils/safe-count.js'
import type { DbTx } from './payment-queries.js'
import { creditFiatProfit } from '../services/fiat-account-service.js'

/**
 * F-458:金额/数量聚合一律在 SQL 侧强转 `bigint`。
 *
 * 聚合结果强转 `int4` 时,累计值越过 int4 上限(≈¥21,474,836.47 分)会抛 22003 → 整个接口 500。
 * PG 驱动把 int8 解码成字符串,故返回值必须经这里收敛回 number(保持 API 既有契约,
 * 不让字符串泄漏到前端);极端超出安全整数范围时饱和,而不是静默丢精度或抛错。
 */
export function toSafeAmount(value: unknown): number {
  const parsed =
    typeof value === 'bigint'
      ? Number(value)
      : typeof value === 'string'
        ? value.trim() === ''
          ? Number.NaN
          : Number(value)
        : value
  if (typeof parsed !== 'number' || !Number.isFinite(parsed)) return 0
  return Math.min(Number.MAX_SAFE_INTEGER, Math.max(Number.MIN_SAFE_INTEGER, parsed))
}

// ============================================================================
// Token 钱包
// ============================================================================

export async function getBalance(userId: string): Promise<number> {
  const rows = await db
    .select({ balanceCents: zhihuiValueAccounts.balanceCents })
    .from(zhihuiValueAccounts)
    .where(eq(zhihuiValueAccounts.userId, userId))
    .limit(1)
  return rows[0]?.balanceCents ?? 0
}

/**
 * 智汇值累计口径（供 `GET /api/user/token-balance` 与账户总览用）。
 * 统一流水后不再区分旧 op_type：正向金额累计获得，负向金额累计消耗（取绝对值）。
 */
export async function getTokenFlowTotals(
  userId: string,
): Promise<{ totalEarned: number; totalUsed: number }> {
  const rows = await db
    .select({
      totalEarned: sql<number>`COALESCE(sum(CASE WHEN ${zhihuiValueTransactions.amountCents} > 0 THEN ${zhihuiValueTransactions.amountCents} ELSE 0 END), 0)::bigint`,
      totalUsed: sql<number>`COALESCE(sum(CASE WHEN ${zhihuiValueTransactions.amountCents} < 0 THEN -${zhihuiValueTransactions.amountCents} ELSE 0 END), 0)::bigint`,
    })
    .from(zhihuiValueTransactions)
    .where(eq(zhihuiValueTransactions.userId, userId))
  return {
    totalEarned: toSafeCount(rows[0]?.totalEarned),
    totalUsed: toSafeCount(rows[0]?.totalUsed),
  }
}

export async function ensureMargin(userId: string): Promise<ZhihuiValueAccount> {
  const existing = await db
    .select()
    .from(zhihuiValueAccounts)
    .where(eq(zhihuiValueAccounts.userId, userId))
    .limit(1)
  if (existing[0]) return existing[0]
  const [created] = await db
    .insert(zhihuiValueAccounts)
    .values({ userId })
    .onConflictDoNothing()
    .returning()
  if (created) return created
  const [raced] = await db
    .select()
    .from(zhihuiValueAccounts)
    .where(eq(zhihuiValueAccounts.userId, userId))
    .limit(1)
  if (!raced) throw new Error('智汇值账户初始化失败')
  return raced
}

export async function rechargeToken(
  userId: string,
  quantity: number,
  orderNo?: string,
  remark?: string,
  outerTx?: DbTx,
): Promise<number> {
  await ensureMargin(userId)
  const run = async (tx: DbTx) => {
    const [updated] = await tx
      .update(zhihuiValueAccounts)
      .set({
        balanceCents: sql`${zhihuiValueAccounts.balanceCents} + ${quantity}`,
        totalEarnedCents: sql`${zhihuiValueAccounts.totalEarnedCents} + ${quantity}`,
        updatedAt: new Date(),
      })
      .where(eq(zhihuiValueAccounts.userId, userId))
      .returning({ balanceCents: zhihuiValueAccounts.balanceCents })
    const balanceAfter = updated?.balanceCents ?? quantity
    await tx.insert(zhihuiValueTransactions).values({
      userId,
      type: 'earn',
      source: 'recharge',
      amountCents: quantity,
      balanceAfterCents: balanceAfter,
      description: remark ?? '充值',
      relatedOrderNo: orderNo,
    })
    return balanceAfter
  }
  if (outerTx) return run(outerTx)
  try {
    return await db.transaction(run)
  } catch (e: unknown) {
    // PostgreSQL unique_violation (23505):幂等命中,重复充值被拦截,返回当前余额不重复加
    if (e && typeof e === 'object' && 'code' in e && e.code === '23505' && orderNo) {
      return getBalance(userId)
    }
    throw e
  }
}

export async function deductToken(
  userId: string,
  quantity: number,
  remark?: string,
  relatedOrderNo?: string,
): Promise<{ balanceAfter: number; flowId: string }> {
  await ensureMargin(userId)
  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(zhihuiValueAccounts)
      .set({
        balanceCents: sql`${zhihuiValueAccounts.balanceCents} - ${quantity}`,
        totalSpentCents: sql`${zhihuiValueAccounts.totalSpentCents} + ${quantity}`,
        updatedAt: new Date(),
      })
      .where(
        and(eq(zhihuiValueAccounts.userId, userId), sql`${zhihuiValueAccounts.balanceCents} >= ${quantity}`),
      )
      .returning({ balanceCents: zhihuiValueAccounts.balanceCents })
    if (!updated) throw new Error('智汇值余额不足')
    const [flowRow] = await tx
      .insert(zhihuiValueTransactions)
      .values({
        userId,
        type: 'spend',
        source: 'wallet_consume',
        amountCents: -quantity,
        balanceAfterCents: updated.balanceCents,
        description: remark ?? '扣减',
        ...(relatedOrderNo ? { relatedOrderNo } : {}),
      })
      .returning({ id: zhihuiValueTransactions.id })
    if (!flowRow) throw new Error('扣减流水写入失败')
    return { balanceAfter: updated.balanceCents, flowId: flowRow.id }
  })
}

export async function refundToken(
  userId: string,
  quantity: number,
  orderNo: string,
  remark?: string,
): Promise<number> {
  if (!orderNo) throw new Error('ORDER_NO_REQUIRED_FOR_REFUND')
  return rechargeToken(userId, quantity, orderNo, remark ?? `退款:${orderNo}`)
}

export async function refundTokenDeduct(
  userId: string,
  quantity: number,
  orderNo: string,
  remark?: string,
): Promise<number> {
  if (!orderNo) throw new Error('ORDER_NO_REQUIRED_FOR_REFUND')
  if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity <= 0) {
    throw Object.assign(new Error('退款扣回数量必须为正数'), { statusCode: 400 })
  }
  await ensureMargin(userId)
  try {
    return await db.transaction(async (tx) => {
      const [locked] = await tx
        .select({ balanceCents: zhihuiValueAccounts.balanceCents })
        .from(zhihuiValueAccounts)
        .where(eq(zhihuiValueAccounts.userId, userId))
        .for('update')
        .limit(1)
      if (!locked) throw new Error('用户不存在')
      const actualDeductQty = Math.min(locked.balanceCents, quantity)
      const newBalance = locked.balanceCents - actualDeductQty
      await tx
        .update(zhihuiValueAccounts)
        .set({ balanceCents: newBalance, updatedAt: new Date() })
        .where(eq(zhihuiValueAccounts.userId, userId))
      await tx.insert(zhihuiValueTransactions).values({
        userId,
        type: 'refund',
        source: 'wallet_refund',
        amountCents: -actualDeductQty,
        balanceAfterCents: newBalance,
        description: remark ?? `退款扣回:${orderNo}`,
        relatedOrderNo: `refund:${orderNo}`,
      })
      return newBalance
    })
  } catch (e: unknown) {
    if (e && typeof e === 'object' && 'code' in e && e.code === '23505') {
      return getBalance(userId)
    }
    throw e
  }
}

export async function expireToken(
  userId: string,
  quantity: number,
  source?: string,
): Promise<number> {
  await ensureMargin(userId)
  return db.transaction(async (tx) => {
    const [locked] = await tx
      .select({ balanceCents: zhihuiValueAccounts.balanceCents })
      .from(zhihuiValueAccounts)
      .where(eq(zhihuiValueAccounts.userId, userId))
      .for('update')
      .limit(1)
    if (!locked) return 0
    const actualDeductQty = Math.min(locked.balanceCents, quantity)
    if (actualDeductQty <= 0) return locked.balanceCents
    const newBalance = locked.balanceCents - actualDeductQty
    await tx
      .update(zhihuiValueAccounts)
      .set({ balanceCents: newBalance, updatedAt: new Date() })
      .where(eq(zhihuiValueAccounts.userId, userId))
    await tx.insert(zhihuiValueTransactions).values({
      userId,
      type: 'expire',
      source: 'wallet_expire',
      amountCents: -actualDeductQty,
      balanceAfterCents: newBalance,
      description: source ?? '到期清零',
    })
    return newBalance
  })
}

/**
 * 智汇值流水查询（统一流水表，可按类型/来源过滤）。
 * legacyOpType 仅兼容旧调用方：把旧的 token_flows.op_type 映射为新的 source 过滤。
 */
export async function listTokenFlows(
  userId: string,
  page: number,
  limit: number,
  legacyOpType?: number,
  moneyLedger = false,
  source?: string,
) {
  const conditions = [eq(zhihuiValueTransactions.userId, userId)]
  const legacySourceByOp: Record<number, string> = {
    0: 'recharge',
    1: 'wallet_consume',
    2: 'wallet_expire',
    3: 'wallet_refund',
    4: 'commission',
    5: 'admin_adjust',
    7: 'wallet_exchange_out',
  }
  if (source) conditions.push(eq(zhihuiValueTransactions.source, source))
  else if (legacyOpType !== undefined) {
    const mapped = legacySourceByOp[legacyOpType]
    if (!mapped) return { items: [], total: 0 }
    conditions.push(eq(zhihuiValueTransactions.source, mapped))
  } else if (moneyLedger) {
    // 新流水全部是钱流水，保留参数仅为兼容旧调用签名。
  }
  const where = and(...conditions)
  const rows = await db
    .select()
    .from(zhihuiValueTransactions)
    .where(where)
    .orderBy(desc(zhihuiValueTransactions.createdAt))
    .limit(limit)
    .offset((page - 1) * limit)
  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(zhihuiValueTransactions)
    .where(where)
  const count = countRows[0]?.count ?? 0
  return { items: rows, total: count }
}

// ============================================================================
// 佣金
// ============================================================================

export async function listCommissionFlows(beneficiaryId: string, page: number, limit: number) {
  const where = eq(commissionFlows.beneficiaryId, beneficiaryId)
  const rows = await db
    .select()
    .from(commissionFlows)
    .where(where)
    .orderBy(desc(commissionFlows.createdAt))
    .limit(limit)
    .offset((page - 1) * limit)
  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(commissionFlows)
    .where(where)
  const count = countRows[0]?.count ?? 0
  return { items: rows, total: count }
}

/**
 * 我的分销订单(2026-10-25 补建)。
 *
 * 为什么要有它:小程序「分销-我的订单」页一直在调 `GET /distribution/orders`,
 * 而这个路径**后端从未注册**(现读:routes/distribution.ts 只有 overview/invited-users/tree/
 * stats/commission-rates/levels/withdrawals/invite-info/list/withdraw-list/ranking/team/*),
 * 页面 `catch {}` 把 404 吞成"暂无订单" ⇒ 用户以为自己没有分销订单,实际是屏幕坏了。
 *
 * 口径:一行 = 我作为受益人(beneficiaryId)产生过的一条佣金流水所挂的订单。
 *  · 主体只取 `beneficiaryId = 调用者`,不接受任何客户端传的 userId(§5 认证不等于授权);
 *  · `orders.amount` 与 `commission_flows.amount` 单位都是**分**(schema 注释口径),
 *    由前端 formatPrice 统一转元,这里不做二次换算,免得两端各除一次 100;
 *  · 已退款/已取消的订单照常返回并带其订单状态,由前端按 tab 过滤(与 withdrawals 同形态)。
 */
export async function listDistributionOrders(
  beneficiaryId: string,
  page: number,
  limit: number,
  status?: string,
) {
  const conditions = [eq(commissionFlows.beneficiaryId, beneficiaryId)]
  if (status) conditions.push(eq(orders.status, status))
  const where = and(...conditions)
  const rows = await db
    .select({
      id: commissionFlows.id,
      orderId: orders.id,
      orderNo: orders.orderNo,
      product: orders.targetTitle,
      amount: orders.amount,
      commission: commissionFlows.amount,
      status: orders.status,
      orderType: orders.orderType,
      createdAt: commissionFlows.createdAt,
      paidAt: orders.paidAt,
    })
    .from(commissionFlows)
    .innerJoin(orders, eq(commissionFlows.orderId, orders.id))
    .where(where)
    .orderBy(desc(commissionFlows.createdAt))
    .limit(limit)
    .offset((page - 1) * limit)
  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(commissionFlows)
    .innerJoin(orders, eq(commissionFlows.orderId, orders.id))
    .where(where)
  return { items: rows, total: countRow?.count ?? 0 }
}

export async function commissionSummary(beneficiaryId: string, windowDays = 7) {
  const windowStart = new Date(Date.now() - windowDays * 86400_000)
  const rows = await db
    .select({
      totalAmount: sql<number>`coalesce(sum(${commissionFlows.amount}), 0)::bigint`,
      totalToken: sql<number>`coalesce(sum(${commissionFlows.token}), 0)::bigint`,
    })
    .from(commissionFlows)
    .where(
      and(
        eq(commissionFlows.beneficiaryId, beneficiaryId),
        eq(commissionFlows.status, 1),
        gte(commissionFlows.createdAt, windowStart),
      ),
    )
  return {
    totalAmount: toSafeAmount(rows[0]?.totalAmount),
    totalToken: toSafeCount(rows[0]?.totalToken),
    commissionDay: windowDays,
  }
}

/**
 * 记录佣金流水。
 *
 * P0 资金链路修复(2026-08-02 Bug A3):原实现只 INSERT commissionFlows,
 * 不更新 zhihuiValueAccounts.balanceCents,导致 token 类佣金(普通用户父级返佣)
 * 账面余额与实际流水对不上,用户永远看不到佣金到账。
 * 改为事务内 INSERT commissionFlows + UPSERT zhihuiValueAccounts(仅当 status=1 已发放
 * 且 token>0 时累加),事务保证原子性,异常自动回滚(配套 Bug A8)。
 *
 * @param operatorId 操作者 userId(用于 createdBy + updatedBy 审计)。route handler 传 request.userId ?? null;系统自动分佣传 null。
 */
export async function createCommissionFlow(
  input: {
    beneficiaryId: string
    invitedUserId?: string
    orderId?: string
    amount: number
    token: number
    type: number
    remark?: string
  },
  operatorId: string | null,
  /** F-436:调用方已开事务时并入外层,不再另开独立嵌套事务(内层提前提交会让外层回滚失效)。 */
  outerTx?: DbTx,
): Promise<CommissionFlow> {
  const run = async (tx: DbTx) => {
    const [flow] = await tx
      .insert(commissionFlows)
      .values(
        withAuditBoth(
          {
            beneficiaryId: input.beneficiaryId,
            invitedUserId: input.invitedUserId,
            orderId: input.orderId,
            amount: input.amount,
            token: input.token,
            type: input.type,
            status: 1,
            remark: input.remark,
          },
          operatorId,
        ),
      )
      .returning()
    // 仅当佣金状态为"已发放"(status=1)且 token 数量 > 0 时,同步到 zhihuiValueAccounts.balanceCents
    // amount 类佣金(现金)不入 token 钱包;token 类佣金(普通用户父级返佣)进 token 钱包
    // F-408:原实现只碰 zhihuiValueAccounts、不写 token_flows ⇒ 账实断链(getTokenFlowTotals 累计获得
    // 漏计、无 balanceAfter 无法对账)。改为 UPSERT 后同事务补 opType=4 流水(口径对齐
    // relay-billing-service API Key 充值的钱包转出记账),含 quantity 与 balanceAfter。
    // related_order_no 取订单 id:同单同 op_type 命中唯一索引 ⇒ 重复分佣整体回滚,不重复写流水。
    if (flow && input.token > 0) {
      const [margin] = await tx
        .insert(zhihuiValueAccounts)
        .values({ userId: input.beneficiaryId, balanceCents: input.token })
        .onConflictDoUpdate({
          target: zhihuiValueAccounts.userId,
          set: {
            balanceCents: sql`${zhihuiValueAccounts.balanceCents} + ${input.token}`,
            totalEarnedCents: sql`${zhihuiValueAccounts.totalEarnedCents} + ${input.token}`,
            updatedAt: new Date(),
          },
        })
        .returning({ balanceCents: zhihuiValueAccounts.balanceCents })
      await tx.insert(zhihuiValueTransactions).values({
        userId: input.beneficiaryId,
        type: 'earn',
        source: 'commission',
        amountCents: input.token,
        balanceAfterCents: margin?.balanceCents ?? input.token,
        description: `佣金入账${input.orderId ? `:${input.orderId}` : ''}`,
        relatedOrderNo: input.orderId ?? null,
      })
    }
    if (flow && input.amount > 0) {
      await creditFiatProfit({
        userId: input.beneficiaryId,
        amountCents: input.amount,
        referenceId: `commission:${flow.id}`,
        description: `佣金收益入账${input.remark ? `：${input.remark}` : ''}`,
        outerTx: tx,
      })
    }
    return flow!
  }
  if (outerTx) return run(outerTx)
  return db.transaction(run)
}

/** 递归查父链（最多 2 级） */
export async function getParentUsers(
  userId: string,
): Promise<Array<{ userId: string; isVip: number; level: number }>> {
  const user = await db.select().from(users).where(eq(users.id, userId)).limit(1)
  if (!user[0]?.parentId) return []
  const parent = await db.select().from(users).where(eq(users.id, user[0].parentId)).limit(1)
  if (!parent[0]) return []
  const result: Array<{ userId: string; isVip: number; level: number }> = [
    { userId: parent[0].id, isVip: parent[0].isVip, level: 1 },
  ]
  if (parent[0].parentId) {
    const grand = await db.select().from(users).where(eq(users.id, parent[0].parentId)).limit(1)
    if (grand[0] && grand[0].isVip === 2) {
      result.push({ userId: grand[0].id, isVip: grand[0].isVip, level: 2 })
    }
  }
  return result
}

export async function getActiveProportion() {
  const rows = await db
    .select()
    .from(identityProportions)
    .where(eq(identityProportions.status, 1))
    .limit(1)
  return rows[0]
}

// ============================================================================
// 提现
// ============================================================================

/**
 * 申请提现。
 *
 * P0 资金安全(2026-08-02):原实现只插 withdrawalFlows 流水不动 zhihuiValueAccounts,导致:
 * (1) getBalance 返回 tokenQuantity(不含 frozen),用户申请提现后余额未冻结可重复提现(资金超发);
 * (2) 上轮 payment-extended.ts 修复在提现失败时 frozen -= flow.amount,
 *     但 applyWithdrawal 未冻结过 → frozen_quantity 变负数。
 *
 * 修复:事务内原子冻结余额(token 按毛额扣减, frozen += actualAmount),
 * DB 级 WHERE token_quantity >= 毛额 检查防超发,0 行影响 = 余额不足或用户无 margin 记录。
 * 冻结量仍用 actualAmount(= flow.amount),与 payment-extended.ts 等释放冻结的既有口径严格配套,
 * 避免 frozen 永久泄漏 fee。
 *
 * F-406(2026-11-13):原实现 token 只扣 actualAmount(净额),fee 从未从余额扣除,
 * 而 availableWithdrawal 又按 flow.amount(净额)抵扣佣金额度 ⇒ 手续费额度永远留着,可反复提取。
 * 现改为:余额扣毛额 input.amount(= actualAmount + fee);佣金额度抵扣也按毛额 original_amount。
 * 手续费不冻结(frozen 只记净额),驳回时按毛额原路退回,资金守恒。
 *
 * @param operatorId 操作者 userId(用于 createdBy + updatedBy 审计)。route handler 传 request.userId ?? null。
 * @throws {Error & { statusCode: 400 }} 余额不足或用户无 margin 记录时抛出,Fastify 自动转 400 响应。
 */
export async function applyWithdrawal(
  input: {
    userId: string
    amount: number
    method: string
    accountInfo: Record<string, unknown>
    /**
     * F-63:是否要求"仅佣金可提现"(与 availableWithdrawal 同口径)。
     * 钱包提现入口必须传 true —— 否则充值/赠送/调整进 token_quantity 的余额也能按 98% 提走。
     * 校验必须在同一事务、并先对 margin 行加锁,否则并发请求会各自读到旧额度(TOCTOU)。
     */
    requireCommissionEligibility?: boolean
  },
  operatorId: string | null,
): Promise<WithdrawalFlow> {
  // P0-1 防御:负数/NaN/Infinity 提现直接拒绝(路由层 positive() 之外的第二道防线)
  if (typeof input.amount !== 'number' || !Number.isFinite(input.amount) || input.amount <= 0) {
    throw Object.assign(new Error('提现金额必须为正数'), { statusCode: 400 })
  }
  const fee = Math.floor(input.amount * 0.02)
  const actualAmount = input.amount - fee
  if (actualAmount <= 0) {
    throw Object.assign(new Error('提现金额过小'), { statusCode: 400 })
  }
  // F-406:手续费含在申请毛额内(original_amount = 到账额 + fee),余额必须按毛额扣减。
  const deductAmount = actualAmount + fee
  return await db.transaction(async (tx) => {
    if (input.requireCommissionEligibility) {
      // ① 先锁住该用户的 margin 行:同一用户的并发提现请求在此串行化,
      //    后到的请求在锁释放后重新读到的 withdrawal_flows 已包含前一笔。
      await tx.execute(sql`SELECT 1 FROM zhihui_value_accounts WHERE user_id = ${input.userId} FOR UPDATE`)
      // ② 与 availableWithdrawal 同口径:活跃佣金(status=1) - 在途/已完成提现(按毛额占用)。
      //    F-406:必须用 original_amount,否则手续费额度未被占用,可反复提取。
      const comm = await tx
        .select({ total: sql<number>`coalesce(sum(${commissionFlows.amount}), 0)::bigint` })
        .from(commissionFlows)
        .where(and(eq(commissionFlows.beneficiaryId, input.userId), eq(commissionFlows.status, 1)))
      const wd = await tx
        .select({ total: sql<number>`coalesce(sum(${withdrawalFlows.originalAmount}), 0)::bigint` })
        .from(withdrawalFlows)
        .where(
          and(eq(withdrawalFlows.userId, input.userId), inArray(withdrawalFlows.status, [0, 1, 2])),
        )
      const available = toSafeAmount(comm[0]?.total) - toSafeAmount(wd[0]?.total)
      if (input.amount > available) {
        throw Object.assign(new Error('可提现余额不足'), { statusCode: 400 })
      }
    }

    // ③ 原子冻结余额:DB 级 WHERE token_quantity >= 毛额 防超发(绕过应用层竞态)。
    //    F-406:扣减用 deductAmount(毛额),手续费不再留在余额里。
    const [updated] = await tx
      .update(zhihuiValueAccounts)
      .set({
        balanceCents: sql`${zhihuiValueAccounts.balanceCents} - ${deductAmount}`,
        frozenCents: sql`${zhihuiValueAccounts.frozenCents} + ${actualAmount}`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(zhihuiValueAccounts.userId, input.userId),
          sql`${zhihuiValueAccounts.balanceCents} >= ${deductAmount}`,
        ),
      )
      .returning()

    if (!updated) {
      // 0 行影响 = 余额不足 OR 用户无 margin 记录 → 拒绝提现申请
      // 抛带 statusCode 的错误,与 finance.ts 既有模式一致,Fastify 自动转 400 响应,调用方无需改动
      throw Object.assign(new Error('可提现余额不足'), { statusCode: 400 })
    }

    // ② 插入提现流水(冻结成功后才插,事务保证一致性)
    const [flow] = await tx
      .insert(withdrawalFlows)
      .values(
        withAuditBoth(
          {
            userId: input.userId,
            amount: actualAmount,
            fee,
            originalAmount: input.amount,
            status: 0,
            method: input.method,
            accountInfo: input.accountInfo,
            // BUG-49 根治:原 `WD${Date.now()}` 仅毫秒时间戳,同毫秒并发提现将生成重复单号,
            // 既撞唯一语义又会让 payment-extended 的 eq(partnerTradeNo) 对账回查命中多条/错行。
            // 拼接 randomUUID 后缀(总长 < 64)使单号在应用层即碰撞不可能,配合 DB 部分唯一索引兜底。
            partnerTradeNo: `WD${Date.now()}-${randomUUID()}`,
          },
          operatorId,
        ),
      )
      .returning()
    // 统一智汇值流水：提现申请按毛额记一笔转出（余额已在 ③ 扣除，冻结另记账户字段）。
    await tx.insert(zhihuiValueTransactions).values({
      userId: input.userId,
      type: 'transfer',
      source: 'withdraw',
      amountCents: -deductAmount,
      balanceAfterCents: updated.balanceCents,
      description: '提现申请',
      relatedOrderNo: flow!.partnerTradeNo,
      referenceId: flow!.id,
    })
    return flow!
  })
}

export async function listWithdrawals(userId: string, page: number, limit: number) {
  const where = eq(withdrawalFlows.userId, userId)
  const rows = await db
    .select()
    .from(withdrawalFlows)
    .where(where)
    .orderBy(desc(withdrawalFlows.createdAt))
    .limit(limit)
    .offset((page - 1) * limit)
  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(withdrawalFlows)
    .where(where)
  const count = countRows[0]?.count ?? 0
  return { items: rows, total: count }
}

export async function getWithdrawalById(id: string): Promise<WithdrawalFlow | undefined> {
  const rows = await db.select().from(withdrawalFlows).where(eq(withdrawalFlows.id, id)).limit(1)
  return rows[0]
}

/**
 * 审批通过提现。
 *
 * P0 状态机修复(2026-08-02 Bug A2):原实现 status 0→2(completed),
 * 跳过 1(processing),导致微信支付回调中的 "释放 frozen" 逻辑(status=1 时
 * 释放 frozen)永远不执行,frozen 永久沉淀。改为 status 0→1(processing),
 * 与 finance.ts 的 admin 审核路由一致;条件 UPDATE(status=0)防并发重复审批,
 * 0 行影响 = 已被处理或不存在,返回 undefined 让上层判断。
 *
 * @param operatorId 操作者 userId(用于 updatedBy 审计)。admin route handler 传 request.userId ?? null。
 */
export async function approveWithdrawal(
  id: string,
  operatorId: string | null,
): Promise<WithdrawalFlow | undefined> {
  const rows = await db
    .update(withdrawalFlows)
    .set(
      withAudit(
        {
          status: 1,
          updatedAt: new Date(),
        },
        operatorId,
      ),
    )
    .where(and(eq(withdrawalFlows.id, id), eq(withdrawalFlows.status, 0)))
    .returning()
  return rows[0]
}

/**
 * 驳回提现。
 *
 * P0 资金链路修复(2026-08-02 Bug A1):原实现只更新 withdrawalFlows.status=3,
 * 不退还 applyWithdrawal 已冻结的 tokenQuantity(applyWithdrawal 在申请阶段
 * token -= actualAmount, frozen += actualAmount),导致驳回后用户的 token
 * 永久卡在 frozenQuantity,既不能提现也不能消费。
 * 改为事务内:① 条件 UPDATE status=0→3(只能驳回 pending,防并发)② 同时
 * tokenQuantity += flow.amount,frozenQuantity -= flow.amount 退还冻结。
 * 0 行影响 = 已被处理或不存在,返回 undefined 让上层判断。
 *
 * @param operatorId 操作者 userId(用于 updatedBy 审计)。admin route handler 传 request.userId ?? null。
 */
export async function rejectWithdrawal(
  id: string,
  reason: string,
  operatorId: string | null,
): Promise<WithdrawalFlow | undefined> {
  return db.transaction(async (tx) => {
    // ① 条件 UPDATE pending→failed,RETURNING 拿到 flow 数据(防并发重复驳回)
    const rows = await tx
      .update(withdrawalFlows)
      .set(
        withAudit(
          {
            status: 3,
            rejectReason: reason,
            failureReason: null,
            failureKind: 'rejected',
            failedAt: new Date(),
            failedBy: operatorId,
            processedAt: new Date(),
            updatedAt: new Date(),
          },
          operatorId,
        ),
      )
      .where(and(eq(withdrawalFlows.id, id), eq(withdrawalFlows.status, 0)))
      .returning()
    const flow = rows[0]
    if (!flow) return undefined // 已被处理或不存在
    // ② 退还冻结余额到可用余额(tokenQuantity += 毛额, frozenQuantity -= 净额)
    // flow.userId 可空(用户删除时 SET NULL),null 时无法退还(资金沉淀 frozen 等待人工处理)
    if (flow.userId) {
      // F-406:申请时 token 按毛额(amount + fee)扣减,驳回必须原额退回;冻结只含净额。
      const refundAmount = flow.amount + flow.fee
      // 驳回即退钱:必须"冻结够才退"。此前只带 eq(userId),冻结不足时把 frozen 扣成负数、
      // 同时凭空给 token 加一笔(铸钱)。空集 ⇒ 抛带 statusCode 的错,事务回滚,
      // 审批不会留下"已驳回但账没退"的半截态(与本文件 428/444 行既有模式同口径)。
      const refunded = await tx
        .update(zhihuiValueAccounts)
        .set({
          balanceCents: sql`${zhihuiValueAccounts.balanceCents} + ${refundAmount}`,
          frozenCents: sql`${zhihuiValueAccounts.frozenCents} - ${flow.amount}`,
          updatedAt: new Date(),
        })
        .where(
          and(eq(zhihuiValueAccounts.userId, flow.userId), gte(zhihuiValueAccounts.frozenCents, flow.amount)),
        )
        .returning({ userId: zhihuiValueAccounts.userId, balanceCents: zhihuiValueAccounts.balanceCents })
      if (!refunded[0])
        throw Object.assign(new Error('冻结余额不足以退回提现金额,需人工对账'), { statusCode: 409 })
      await tx.insert(zhihuiValueTransactions).values({
        userId: flow.userId,
        type: 'refund',
        source: 'withdraw_refund',
        amountCents: refundAmount,
        balanceAfterCents: refunded[0].balanceCents,
        description: '提现驳回退回',
        relatedOrderNo: flow.partnerTradeNo,
        referenceId: flow.id,
      })
    }
    return flow
  })
}

/**
 * 标记已审批提现为打款失败，并把毛额退回作者可用余额。
 *
 * 审批(approved)时已释放冻结 frozen -= amount，因此失败不能再次释放冻结；
 * 只能 tokenQuantity += amount + fee，恢复申请时的扣款。若用户已注销或 margin 缺失，
 * 拒绝落失败态并抛 409，留人工对账，禁止“单已失败但钱没退”的半截态。
 */
export async function failWithdrawal(
  id: string,
  reason: string,
  operatorId: string | null,
  returnReference?: string | null,
): Promise<WithdrawalFlow | undefined> {
  return db.transaction(async (tx) => {
    const rows = await tx
      .update(withdrawalFlows)
      .set(
        withAudit(
          {
            status: 3,
            rejectReason: null,
            failureReason: reason,
            failureKind: 'payout_failed',
            failedAt: new Date(),
            failedBy: operatorId,
            returnReference: returnReference ?? null,
            processedAt: new Date(),
            updatedAt: new Date(),
          },
          operatorId,
        ),
      )
      .where(and(eq(withdrawalFlows.id, id), eq(withdrawalFlows.status, 1)))
      .returning()
    const flow = rows[0]
    if (!flow) return undefined // 已被处理/已完成/不存在
    if (!flow.userId)
      throw Object.assign(new Error('用户已注销，无法退回资金，需人工对账'), { statusCode: 409 })
    const refundGross = flow.amount + (flow.fee ?? 0)
    const refunded = await tx
      .update(zhihuiValueAccounts)
      .set({
        balanceCents: sql`${zhihuiValueAccounts.balanceCents} + ${refundGross}`,
        updatedAt: new Date(),
      })
      .where(eq(zhihuiValueAccounts.userId, flow.userId))
      .returning({ userId: zhihuiValueAccounts.userId, balanceCents: zhihuiValueAccounts.balanceCents })
    if (!refunded[0])
      throw Object.assign(new Error('作者账户不存在，无法退回资金，需人工对账'), { statusCode: 409 })
    await tx.insert(zhihuiValueTransactions).values({
      userId: flow.userId,
      type: 'refund',
      source: 'withdraw_refund',
      amountCents: refundGross,
      balanceAfterCents: refunded[0].balanceCents,
      description: '提现打款失败退回',
      relatedOrderNo: flow.partnerTradeNo,
      referenceId: flow.id,
    })
    return flow
  })
}

export interface WithdrawalPaymentConflictInput {
  /** 冲突来源；不传按微信回单兼容旧调用 */
  kind?: 'wechat_payment_no' | 'manual_payment_no' | 'return_reference'
  /** 本次操作的商户提现单号 */
  outBillNo: string
  /** 撞唯一约束的回单号/退回凭证号 */
  transferBillNo: string
  /** 回调报文或后台操作快照（不含签名头） */
  payload: Record<string, unknown>
  /** 原始错误摘要，截到 1000 字 */
  errorMessage: string
}

/**
 * 落一条提现回单号跨单冲突记录。
 *
 * 这一步必须放在 409 catch 之后、原业务事务已回滚的位置：
 * 如果写进原事务，撞唯一索引会让整笔事务回滚，冲突记录也跟着消失。
 * 同一 outBillNo + transferBillNo 的重投只累加次数并重新打开，不产生重复行。
 */
export async function recordWithdrawalPaymentConflict(
  input: WithdrawalPaymentConflictInput,
): Promise<void> {
  const kind = input.kind ?? 'wechat_payment_no'
  const ownerWhere =
    kind === 'return_reference'
      ? eq(withdrawalFlows.returnReference, input.transferBillNo)
      : eq(withdrawalFlows.paymentNo, input.transferBillNo)
  const [owner] = await db
    .select({ id: withdrawalFlows.id, partnerTradeNo: withdrawalFlows.partnerTradeNo })
    .from(withdrawalFlows)
    .where(ownerWhere)
    .limit(1)

  await db
    .insert(withdrawalPaymentConflicts)
    .values({
      kind,
      outBillNo: input.outBillNo,
      transferBillNo: input.transferBillNo,
      ownerFlowId: owner?.id ?? null,
      ownerPartnerTradeNo: owner?.partnerTradeNo ?? null,
      status: 'open',
      attemptCount: 1,
      lastError: input.errorMessage.slice(0, 1000),
      payload: input.payload,
    })
    .onConflictDoUpdate({
      target: [
        withdrawalPaymentConflicts.transferBillNo,
        withdrawalPaymentConflicts.outBillNo,
      ],
      set: {
        kind,
        ownerFlowId: owner?.id ?? null,
        ownerPartnerTradeNo: owner?.partnerTradeNo ?? null,
        status: 'open',
        attemptCount: sql`${withdrawalPaymentConflicts.attemptCount} + 1`,
        lastSeenAt: new Date(),
        lastError: input.errorMessage.slice(0, 1000),
        payload: input.payload,
        resolvedAt: null,
        resolvedBy: null,
        resolutionNote: null,
      },
    })
}

export async function withdrawalSummary(userId: string) {
  const completed = await db
    .select({ total: sql<number>`coalesce(sum(${withdrawalFlows.amount}), 0)::bigint` })
    .from(withdrawalFlows)
    .where(and(eq(withdrawalFlows.userId, userId), eq(withdrawalFlows.status, 2)))
  const pending = await db
    .select({ total: sql<number>`coalesce(sum(${withdrawalFlows.amount}), 0)::bigint` })
    .from(withdrawalFlows)
    .where(and(eq(withdrawalFlows.userId, userId), inArray(withdrawalFlows.status, [0, 1])))
  return {
    totalWithdrawn: toSafeAmount(completed[0]?.total),
    pendingAmount: toSafeAmount(pending[0]?.total),
  }
}

export async function availableWithdrawal(userId: string): Promise<number> {
  const comm = await db
    .select({ total: sql<number>`coalesce(sum(${commissionFlows.amount}), 0)::bigint` })
    .from(commissionFlows)
    .where(and(eq(commissionFlows.beneficiaryId, userId), eq(commissionFlows.status, 1)))
  // F-406:在途/已完成提现按毛额(original_amount = 到账额 + 手续费)占用额度,
  // 与 applyWithdrawal 的余额扣减口径一致;按 net amount 求和会把手续费额度留成可提现余额。
  const wd = await db
    .select({ total: sql<number>`coalesce(sum(${withdrawalFlows.originalAmount}), 0)::bigint` })
    .from(withdrawalFlows)
    .where(and(eq(withdrawalFlows.userId, userId), inArray(withdrawalFlows.status, [0, 1, 2])))
  const available = toSafeAmount(comm[0]?.total) - toSafeAmount(wd[0]?.total)
  return Math.max(0, available)
}

/**
 * 佣金账户总额（不做时间窗过滤）。
 *
 * `commissionSummary` 是按 7 天窗口的产品口径；统一账户总览需要「历史累计」
 * 与「可提现」并列，不能拿窗口值冒充总额，故单独给一条无窗口查询。
 */
export async function commissionTotals(userId: string): Promise<{
  totalCommissionCents: number
  totalCommissionTokens: number
}> {
  const rows = await db
    .select({
      totalCents: sql<number>`coalesce(sum(${commissionFlows.amount}), 0)::bigint`,
      totalTokens: sql<number>`coalesce(sum(${commissionFlows.token}), 0)::bigint`,
    })
    .from(commissionFlows)
    .where(and(eq(commissionFlows.beneficiaryId, userId), eq(commissionFlows.status, 1)))
  return {
    totalCommissionCents: toSafeAmount(rows[0]?.totalCents),
    totalCommissionTokens: toSafeCount(rows[0]?.totalTokens),
  }
}

// ============================================================================
// 分销关系
// ============================================================================

export async function listSubordinates(userId: string, page: number, limit: number) {
  const where = eq(users.parentId, userId)
  const rows = await db
    .select({
      id: users.id,
      nickname: users.nickname,
      avatar: users.avatar,
      isVip: users.isVip,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(where)
    .orderBy(desc(users.createdAt))
    .limit(limit)
    .offset((page - 1) * limit)
  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(users)
    .where(where)
  const count = countRows[0]?.count ?? 0
  return { items: rows, total: count }
}

export async function teamCenter(userId: string) {
  const subs = await db.select({ isVip: users.isVip }).from(users).where(eq(users.parentId, userId))
  const totalInvitees = subs.length
  const vipInvitees = subs.filter((s) => s.isVip >= 1).length
  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)
  const monthNew = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(users)
    .where(and(eq(users.parentId, userId), gte(users.createdAt, monthStart)))
  const comm = await commissionSummary(userId, 30)
  const wd = await withdrawalSummary(userId)
  return {
    totalInvitees,
    vipInvitees,
    monthNew: monthNew[0]?.count ?? 0,
    commissionTotal: comm.totalAmount,
    withdrawalTotal: wd.totalWithdrawn,
  }
}

// ============================================================================
// 分销团队(成员列表/详情,对齐 Uniapp distribution_personnel_list)
// ============================================================================

export interface TeamMemberRow {
  id: string
  nickname: string
  avatar: string | null
  phone: string | null
  isVip: number
  createdAt: Date
  /** 成交额(分,成员已支付订单 amount 之和) */
  transactionVolume: number
  /** 佣金(分,成员带来的 commission_flows amount 之和) */
  commission: number
  /** 订单数(成员已支付订单数) */
  orderNum: number
}

/** 单成员聚合字段(子查询,避免 N+1;导出供诊断/复用)
 * 注意:drizzle 在 sql 模板内渲染 ${users.id} 为裸 "id"(无表限定),
 * 子查询作用域内会歧义解析到最近 FROM(orders/commission_flows)的同名列 → 永不匹配。
 * 故子查询内用显式表限定字面量 "users"."id"(表名/列名为代码常量,无注入风险)。 */
export const memberSelect = {
  id: users.id,
  nickname: users.nickname,
  avatar: users.avatar,
  phone: users.phone,
  isVip: users.isVip,
  createdAt: users.createdAt,
  transactionVolume: sql<number>`coalesce((
    select sum(o.amount)::bigint from ${orders} o
    where o.user_id = "users"."id" and o.status = 'paid'
  ), 0)`,
  commission: sql<number>`coalesce((
    select sum(cf.amount)::bigint from ${commissionFlows} cf
    where cf.invited_user_id = "users"."id" and cf.status = 1
  ), 0)`,
  orderNum: sql<number>`coalesce((
    select count(*)::int from ${orders} o
    where o.user_id = "users"."id" and o.status = 'paid'
  ), 0)`,
}

/** F-458:上述两个金额子查询是 bigint(PG 驱动回字符串),统一收敛成 number。 */
function mapTeamMemberRow(row: TeamMemberRow): TeamMemberRow {
  return {
    ...row,
    transactionVolume: toSafeAmount(row.transactionVolume),
    commission: toSafeAmount(row.commission),
  }
}

/** 团队成员分页列表(直推下级) */
export async function listTeamMembers(
  userId: string,
  page: number,
  limit: number,
): Promise<{ items: TeamMemberRow[]; total: number }> {
  const where = eq(users.parentId, userId)
  const offset = (page - 1) * limit
  const [rows, countRows] = await Promise.all([
    db
      .select(memberSelect)
      .from(users)
      .where(where)
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(where),
  ])
  return {
    items: (rows as TeamMemberRow[]).map(mapTeamMemberRow),
    total: countRows[0]?.count ?? 0,
  }
}

/** 成员详情(校验归属:仅当前用户的直推下级可查) */
export async function getTeamMember(
  userId: string,
  memberId: string,
): Promise<TeamMemberRow | null> {
  const rows = await db
    .select(memberSelect)
    .from(users)
    .where(and(eq(users.id, memberId), eq(users.parentId, userId)))
    .limit(1)
  const row = rows[0] as TeamMemberRow | undefined
  return row ? mapTeamMemberRow(row) : null
}

// 数值兜底统一复用文件顶部的 `toSafeAmount`(F-458 版,已覆盖 string/null/undefined/
// bigint/number 且非有限值归 0),此处不再重复定义 —— 重复 export 曾致 esbuild 编译失败。
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

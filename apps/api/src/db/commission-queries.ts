// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { randomUUID } from 'node:crypto'
import { eq, and, gte, desc, sql, inArray, ne } from 'drizzle-orm'
import { db } from './index.js'
import {
  userMargins,
  tokenFlows,
  commissionFlows,
  withdrawalFlows,
  withdrawalPaymentConflicts,
  identityProportions,
  users,
  orders,
  type UserMargin,
  type CommissionFlow,
  type WithdrawalFlow,
} from '@ihui/database'
import { withAudit, withAuditBoth } from '../utils/audit.js'
import { toSafeCount } from '../utils/safe-count.js'
import type { DbTx } from './payment-queries.js'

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
  const rows = await db.select().from(userMargins).where(eq(userMargins.userId, userId)).limit(1)
  return rows[0]?.tokenQuantity ?? 0
}

/**
 * 智汇值累计口径(2026-09-27 立,供 `GET /api/user/token-balance` 用)。
 *
 * 为什么单独有一个出口:`packages/api-client` 的 `getTokenBalance()` 自写下起就打
 * `/api/user/token-balance`,而这条路由**从未存在过**(实测 404,同前缀兄弟路由回 401)
 * ⇒ RN/web 的"智汇值"卡读 `res.data.balance` 且失败保持 0,界面恒显 0 而守门全绿。
 * 分类按 `token_flows.op_type` 取,与既有小程序 compat 口径**不同**(那边读
 * `user_token_balance.balance` 单表余额),所以不复用它、也不去改它。
 *  - 累计获得 = op_type ∈ {0,3,4,5,6}
 *  - 累计消耗 = op_type = 1
 * 其余 op_type(2=冻结/过期等既非净增也非净耗)刻意**两边都不计**,不得为凑数塞进任一侧。
 */
export async function getTokenFlowTotals(
  userId: string,
): Promise<{ totalEarned: number; totalUsed: number }> {
  const rows = await db
    .select({
      totalEarned: sql<number>`COALESCE(sum(CASE WHEN ${tokenFlows.opType} IN (0,3,4,5,6) THEN ${tokenFlows.quantity} ELSE 0 END)::bigint, 0)`,
      totalUsed: sql<number>`COALESCE(sum(CASE WHEN ${tokenFlows.opType} = 1 THEN ${tokenFlows.quantity} ELSE 0 END)::bigint, 0)`,
    })
    .from(tokenFlows)
    .where(eq(tokenFlows.userId, userId))
  return {
    totalEarned: toSafeCount(rows[0]?.totalEarned),
    totalUsed: toSafeCount(rows[0]?.totalUsed),
  }
}

export async function ensureMargin(userId: string): Promise<UserMargin> {
  const existing = await db
    .select()
    .from(userMargins)
    .where(eq(userMargins.userId, userId))
    .limit(1)
  if (existing[0]) return existing[0]
  const [created] = await db
    .insert(userMargins)
    .values({ userId, tokenQuantity: 0, frozenQuantity: 0 })
    .returning()
  return created!
}

export async function rechargeToken(
  userId: string,
  quantity: number,
  orderNo?: string,
  remark?: string,
  outerTx?: DbTx,
): Promise<number> {
  await ensureMargin(userId)
  // P0 并发竞态修复(2026-08-01):原代码事务外 SELECT 旧余额 + 计算新余额 + 事务内 UPDATE,
  // 两个并发充值(不同 orderNo,绕过幂等索引)会丢失更新。改为事务内原子 UPDATE + RETURNING。
  const run = async (tx: DbTx) => {
    const [updated] = await tx
      .update(userMargins)
      .set({ tokenQuantity: sql`token_quantity + ${quantity}`, updatedAt: new Date() })
      .where(eq(userMargins.userId, userId))
      .returning()
    const balanceAfter = updated?.tokenQuantity ?? quantity
    await tx.insert(tokenFlows).values({
      userId,
      opType: 0,
      quantity,
      balanceAfter,
      remark: remark ?? '充值',
      relatedOrderNo: orderNo,
    })
    // P0-2 + P0-4 幂等:(related_order_no, op_type) unique 索引拦截重复回调,事务自动回滚
    return balanceAfter
  }
  // F-450:调用方已开事务时并入外层,不得再开独立事务(内层提前提交会让外层回滚失效)。
  // 此时 23505 不得在本层吞掉——事务已中止,只能冒泡由外层整体回滚后重试。
  if (outerTx) return run(outerTx)
  try {
    const newBalance = await db.transaction(run)
    return newBalance
  } catch (e: unknown) {
    // PostgreSQL unique_violation (23505):幂等命中,重复充值被拦截,返回当前余额不重复加
    if (e && typeof e === 'object' && 'code' in e && e.code === '23505' && orderNo) {
      const margin = await ensureMargin(userId)
      return margin.tokenQuantity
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
  // P1-1 行锁原子 UPDATE:WHERE 条件内联 token_quantity >= quantity,消除 SELECT→UPDATE 跨事务 TOCTOU
  const result = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(userMargins)
      .set({ tokenQuantity: sql`token_quantity - ${quantity}`, updatedAt: new Date() })
      .where(and(eq(userMargins.userId, userId), sql`token_quantity >= ${quantity}`))
      .returning()
    if (!updated) throw new Error('Token 余额不足')
    const [flowRow] = await tx
      .insert(tokenFlows)
      .values({
        userId,
        opType: 1,
        quantity,
        balanceAfter: updated.tokenQuantity,
        remark: remark ?? '扣减',
        // 关联单号透传:扣减流水若丢了订单号,支付历史就再也对不回那一单(下面这条链的调用方
        // 正是"支付历史"路由,它此前自己写了一份读-改-写实现,现改复用本函数,单号必须留住)
        ...(relatedOrderNo ? { relatedOrderNo } : {}),
      })
      .returning({ id: tokenFlows.id })
    if (!flowRow) throw new Error('扣减流水写入失败')
    return { balanceAfter: updated.tokenQuantity, flowId: flowRow.id }
  })
  return result
}

export async function refundToken(
  userId: string,
  quantity: number,
  orderNo: string,
  remark?: string,
): Promise<number> {
  // P1 幂等修复(2026-08-02 Bug A5):原签名 orderNo 缺失,rechargeToken 收到 undefined
  // 后 PostgreSQL unique 索引允许多个 NULL,导致重复退款不被拦截。
  // 改为强制 orderNo 必传,作为幂等键下推到 rechargeToken 的 related_order_no。
  if (!orderNo) throw new Error('ORDER_NO_REQUIRED_FOR_REFUND')
  return rechargeToken(userId, quantity, orderNo, remark ?? `退款:${orderNo}`)
}

/**
 * P0-2 退款扣回 token(2026-08-05):原 refundOrder 用 rechargeToken 再发一次 token
 * (related_order_no 不同绕过幂等索引),导致「购买→到账→退款→钱退+token 再入账」。
 *
 * 修复:退款改为尽力扣回 —— 事务内行锁 + 精确计算扣回量(余额不足扣到 0,不退负数),
 * 流水 opType=3 + related_order_no=`refund:${orderNo}` 作为幂等键,重复退款被 unique 索引拦截。
 *
 * @returns 扣回后的余额
 */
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
      // 行锁:串行化并发退款对同一用户的扣回,消除读改写竞态
      const [locked] = await tx
        .select()
        .from(userMargins)
        .where(eq(userMargins.userId, userId))
        .for('update')
        .limit(1)
      if (!locked) throw new Error('用户不存在')
      // 尽力扣回:余额不足时扣到 0,不产生负余额
      const actualDeductQty = Math.min(locked.tokenQuantity, quantity)
      const newBalance = locked.tokenQuantity - actualDeductQty
      await tx
        .update(userMargins)
        .set({ tokenQuantity: newBalance, updatedAt: new Date() })
        .where(eq(userMargins.userId, userId))
      await tx.insert(tokenFlows).values({
        userId,
        opType: 3,
        quantity: actualDeductQty,
        balanceAfter: newBalance,
        remark: remark ?? `退款扣回:${orderNo}`,
        relatedOrderNo: `refund:${orderNo}`,
      })
      return newBalance
    })
  } catch (e: unknown) {
    // PostgreSQL unique_violation (23505):幂等命中,重复退款被拦截,返回当前余额
    if (e && typeof e === 'object' && 'code' in e && e.code === '23505') {
      const margin = await ensureMargin(userId)
      return margin.tokenQuantity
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
  // P0 并发竞态修复(2026-08-01):原代码事务外 SELECT 旧余额 + 计算扣减量 + 事务内 UPDATE,
  // 并发到期清零会丢失更新。改为事务内 SELECT FOR UPDATE 锁定行 + 精确计算扣减量 + UPDATE,
  // 行锁保证并发安全,且流水 quantity 准确反映实际扣减量。
  return db.transaction(async (tx) => {
    const [locked] = await tx
      .select()
      .from(userMargins)
      .where(eq(userMargins.userId, userId))
      .for('update')
      .limit(1)
    if (!locked) return 0
    const actualDeductQty = Math.min(locked.tokenQuantity, quantity)
    if (actualDeductQty <= 0) return locked.tokenQuantity
    const newBalance = locked.tokenQuantity - actualDeductQty
    await tx
      .update(userMargins)
      .set({ tokenQuantity: newBalance, updatedAt: new Date() })
      .where(eq(userMargins.userId, userId))
    await tx.insert(tokenFlows).values({
      userId,
      opType: 2,
      quantity: actualDeductQty,
      balanceAfter: newBalance,
      remark: source ?? '到期清零',
    })
    return newBalance
  })
}

/**
 * 钱包流水查询。
 * opType 显式传入时按该类型查（op_type=6 返回的是 API 配额计数，非金额）；
 * moneyLedger=true 且未指定 opType 时排除 op_type=6，保证钱流水不含配额腿。
 */
export async function listTokenFlows(
  userId: string,
  page: number,
  limit: number,
  opType?: number,
  moneyLedger = false,
) {
  const conditions = [eq(tokenFlows.userId, userId)]
  if (opType !== undefined) conditions.push(eq(tokenFlows.opType, opType))
  else if (moneyLedger) conditions.push(ne(tokenFlows.opType, 6))
  const where = conditions.length === 1 ? conditions[0] : and(...conditions)
  const rows = await db
    .select()
    .from(tokenFlows)
    .where(where)
    .orderBy(desc(tokenFlows.createdAt))
    .limit(limit)
    .offset((page - 1) * limit)
  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(tokenFlows)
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
 * 不更新 userMargins.tokenQuantity,导致 token 类佣金(普通用户父级返佣)
 * 账面余额与实际流水对不上,用户永远看不到佣金到账。
 * 改为事务内 INSERT commissionFlows + UPSERT userMargins(仅当 status=1 已发放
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
    // 仅当佣金状态为"已发放"(status=1)且 token 数量 > 0 时,同步到 userMargins.tokenQuantity
    // amount 类佣金(现金)不入 token 钱包;token 类佣金(普通用户父级返佣)进 token 钱包
    // F-408:原实现只碰 userMargins、不写 token_flows ⇒ 账实断链(getTokenFlowTotals 累计获得
    // 漏计、无 balanceAfter 无法对账)。改为 UPSERT 后同事务补 opType=4 流水(口径对齐
    // relay-billing-service API Key 充值的钱包转出记账),含 quantity 与 balanceAfter。
    // related_order_no 取订单 id:同单同 op_type 命中唯一索引 ⇒ 重复分佣整体回滚,不重复写流水。
    if (flow && input.token > 0) {
      const [margin] = await tx
        .insert(userMargins)
        .values({
          userId: input.beneficiaryId,
          tokenQuantity: input.token,
          frozenQuantity: 0,
        })
        .onConflictDoUpdate({
          target: userMargins.userId,
          set: {
            tokenQuantity: sql`${userMargins.tokenQuantity} + ${input.token}`,
            updatedAt: new Date(),
          },
        })
        .returning({ tokenQuantity: userMargins.tokenQuantity })
      await tx.insert(tokenFlows).values({
        userId: input.beneficiaryId,
        opType: 4,
        quantity: input.token,
        balanceAfter: margin?.tokenQuantity ?? input.token,
        remark: `佣金入账${input.orderId ? `:${input.orderId}` : ''}`,
        relatedOrderNo: input.orderId ?? null,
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
 * P0 资金安全(2026-08-02):原实现只插 withdrawalFlows 流水不动 userMargins,导致:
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
      await tx.execute(sql`SELECT 1 FROM user_margins WHERE user_id = ${input.userId} FOR UPDATE`)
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
      .update(userMargins)
      .set({
        tokenQuantity: sql`token_quantity - ${deductAmount}`,
        frozenQuantity: sql`frozen_quantity + ${actualAmount}`,
        updatedAt: new Date(),
      })
      .where(and(eq(userMargins.userId, input.userId), sql`token_quantity >= ${deductAmount}`))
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
        .update(userMargins)
        .set({
          tokenQuantity: sql`${userMargins.tokenQuantity} + ${refundAmount}`,
          frozenQuantity: sql`${userMargins.frozenQuantity} - ${flow.amount}`,
          updatedAt: new Date(),
        })
        .where(
          and(eq(userMargins.userId, flow.userId), gte(userMargins.frozenQuantity, flow.amount)),
        )
        .returning({ userId: userMargins.userId })
      if (!refunded[0])
        throw Object.assign(new Error('冻结余额不足以退回提现金额,需人工对账'), { statusCode: 409 })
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
      .update(userMargins)
      .set({
        tokenQuantity: sql`${userMargins.tokenQuantity} + ${refundGross}`,
        updatedAt: new Date(),
      })
      .where(eq(userMargins.userId, flow.userId))
      .returning({ userId: userMargins.userId })
    if (!refunded[0])
      throw Object.assign(new Error('作者账户不存在，无法退回资金，需人工对账'), { statusCode: 409 })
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

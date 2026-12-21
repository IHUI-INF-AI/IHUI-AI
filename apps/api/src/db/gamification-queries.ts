// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { eq, and, desc, asc, gte, lte, lt, or, isNull, ne, sql } from 'drizzle-orm'
import { db } from './index.js'
import { shiftDate } from '../utils/checkin-helpers.js'
import { bizDayKey } from '../utils/biz-day.js'
import { DAILY_GRANT_POINTS, DAILY_GRANT_POINTS_MAX } from '../constants/daily-credits.js'
import {
  zhihuiValueAccounts,
  zhihuiValueTransactions,
  signInRecords,
  levels,
  users,
  userVips,
  vipLevels,
  type SignInRecord,
  type Level,
} from '@ihui/database'

/** 对外兼容的账户视图：列已迁到 zhihui_value_accounts，字段别名保持旧调用方口径。 */
export interface UserPointsRow {
  id: string
  userId: string
  points: number
  reservedPoints: number
  totalEarned: number
  totalSpent: number
  level: number
  experience: number
  dailyPoints: number
  dailyPointsDate: string | null
  updatedAt: Date
}

/** 对外兼容的流水视图：与账户视图同口径，金额单位均为“分”。 */
export interface ZhihuiValueTransactionRow {
  id: string
  userId: string
  type: string
  source: string
  amount: number
  balanceAfter: number
  description: string | null
  referenceId: string | null
  createdAt: Date
}

// =============================================================================
// 字段选择（与 $inferSelect 等价的完整列集合）
// =============================================================================

const userPointsFields = {
  id: zhihuiValueAccounts.id,
  userId: zhihuiValueAccounts.userId,
  points: zhihuiValueAccounts.balanceCents,
  reservedPoints: zhihuiValueAccounts.reservedCents,
  totalEarned: zhihuiValueAccounts.totalEarnedCents,
  totalSpent: zhihuiValueAccounts.totalSpentCents,
  level: zhihuiValueAccounts.level,
  experience: zhihuiValueAccounts.experience,
  dailyPoints: zhihuiValueAccounts.dailyCents,
  dailyPointsDate: zhihuiValueAccounts.dailyDate,
  updatedAt: zhihuiValueAccounts.updatedAt,
}

/** 供每日赠送服务复用同一份列清单(禁止各写一份,AGENTS §0.6)。 */
export { userPointsFields }

const transactionFields = {
  id: zhihuiValueTransactions.id,
  userId: zhihuiValueTransactions.userId,
  type: zhihuiValueTransactions.type,
  source: zhihuiValueTransactions.source,
  amount: zhihuiValueTransactions.amountCents,
  balanceAfter: zhihuiValueTransactions.balanceAfterCents,
  description: zhihuiValueTransactions.description,
  referenceId: zhihuiValueTransactions.referenceId,
  createdAt: zhihuiValueTransactions.createdAt,
}

const signInFields = {
  id: signInRecords.id,
  userId: signInRecords.userId,
  signInDate: signInRecords.signInDate,
  consecutiveDays: signInRecords.consecutiveDays,
  rewardPoints: signInRecords.rewardPoints,
  createdAt: signInRecords.createdAt,
}

const levelFields = {
  id: levels.id,
  level: levels.level,
  name: levels.name,
  minExperience: levels.minExperience,
  maxExperience: levels.maxExperience,
  icon: levels.icon,
  benefits: levels.benefits,
  createdAt: levels.createdAt,
}

// 等级默认配置（DB 未 seed 时使用，保证“可配置”同时具备开箱默认）
const DEFAULT_LEVELS: Level[] = [
  {
    id: 'default-1',
    level: 1,
    name: '新手',
    minExperience: 0,
    maxExperience: 99,
    icon: null,
    benefits: {},
    createdAt: new Date(0),
  },
  {
    id: 'default-2',
    level: 2,
    name: '学徒',
    minExperience: 100,
    maxExperience: 499,
    icon: null,
    benefits: {},
    createdAt: new Date(0),
  },
  {
    id: 'default-3',
    level: 3,
    name: '行家',
    minExperience: 500,
    maxExperience: 1499,
    icon: null,
    benefits: {},
    createdAt: new Date(0),
  },
  {
    id: 'default-4',
    level: 4,
    name: '专家',
    minExperience: 1500,
    maxExperience: 4999,
    icon: null,
    benefits: {},
    createdAt: new Date(0),
  },
  {
    id: 'default-5',
    level: 5,
    name: '大师',
    minExperience: 5000,
    maxExperience: Number.MAX_SAFE_INTEGER,
    icon: null,
    benefits: {},
    createdAt: new Date(0),
  },
]

// =============================================================================
// User Points
// =============================================================================

export async function findUserPoints(userId: string): Promise<UserPointsRow | undefined> {
  const rows = await db
    .select(userPointsFields)
    .from(zhihuiValueAccounts)
    .where(eq(zhihuiValueAccounts.userId, userId))
    .limit(1)
  return rows[0]
}

/** 确保用户积分行存在，不存在则按默认值创建。 */
export async function ensureUserPoints(userId: string): Promise<UserPointsRow> {
  const existing = await findUserPoints(userId)
  if (existing) return existing
  try {
    const rows = await db.insert(zhihuiValueAccounts).values({ userId }).returning(userPointsFields)
    const inserted = rows[0]
    if (inserted) return inserted
  } catch {
    // 并发插入冲突 → 回退查询
  }
  const fallback = await findUserPoints(userId)
  if (!fallback) throw new Error('初始化用户智汇值失败')
  return fallback
}

/** 仅更新用户等级字段（由 points-service.updateLevel 调用）。 */
export async function setUserLevel(userId: string, level: number): Promise<void> {
  await db
    .update(zhihuiValueAccounts)
    .set({ level, updatedAt: new Date() })
    .where(eq(zhihuiValueAccounts.userId, userId))
}

/**
 * 当前用户的每日赠送额度（2026-12-09 定价重构）。
 *
 * 口径：免费用户 = DAILY_GRANT_POINTS(20)；生效会员按 vip_levels.ai_budget_defaults.dailyPoints
 * 取值（创作者 100 / 专业 300 / 操盘手·企业 500）。查不到、非数字、≤0 一律回落免费默认，
 * 脏数据抬到超过 DAILY_GRANT_POINTS_MAX 时夹住——额度是钱，不能被一行坏 jsonb 放大。
 *
 * 只在“跨日首次对齐”时被调用一次（热点路径当日已对齐直接返回，不产生额外查询）。
 */
export async function resolveDailyGrantPoints(
  userId: string,
  at: Date = new Date(),
): Promise<number> {
  const [vip] = await db
    .select({ levelId: userVips.vipLevelId })
    .from(userVips)
    .where(and(eq(userVips.userId, userId), eq(userVips.status, 1), gte(userVips.endTime, at)))
    .orderBy(desc(userVips.endTime))
    .limit(1)
  if (!vip?.levelId) return DAILY_GRANT_POINTS

  const [level] = await db
    .select({ aiBudgetDefaults: vipLevels.aiBudgetDefaults })
    .from(vipLevels)
    .where(eq(vipLevels.id, vip.levelId))
    .limit(1)
  const raw = (level?.aiBudgetDefaults as Record<string, unknown> | undefined)?.dailyPoints
  const parsed = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(parsed) || parsed <= 0) return DAILY_GRANT_POINTS
  return Math.min(DAILY_GRANT_POINTS_MAX, Math.floor(parsed))
}

/**
 * 把 user_points 的每日赠送额度对齐到 at 所在的业务日（Asia/Shanghai）。
 *
 * - 当天已对齐 ⇒ 直接返回，零写入（余额查询与扣费的热点路径都走这一支）；
 * - 跨日 ⇒ 条件式原子 UPDATE 覆盖为“当前档位额度”，昨日剩余不结转；
 * - 只改 daily_points / daily_points_date，绝不动 points / total_* / experience ——
 *   每日白送不是“获得”，不能拿来刷等级或抬累计获得。
 *
 * 不挂定时任务批量扫全表：任何人第一次读余额或花积分前就先对齐，
 * 等价于“当天首次访问发放”，离线用户不会平白多领，也不会漏发。
 */
export async function ensureDailyCreditRow(
  userId: string,
  at: Date = new Date(),
): Promise<UserPointsRow> {
  const today = bizDayKey(at)
  const current = await ensureUserPoints(userId)
  if (current.dailyPointsDate === today) return current

  const grantPoints = await resolveDailyGrantPoints(userId, at)
  const granted = await db
    .update(zhihuiValueAccounts)
    .set({
      // 负 points 是已发生但未补缴的欠费。每日赠送按“赠送先抵消欠费”口径,
      // 先补平负余额,剩余部分才进入当天可花额度;否则赠送跨日作废后欠费仍在,
      // 用户会白丢这份抵消权。
      balanceCents: sql`${zhihuiValueAccounts.balanceCents} + LEAST(${grantPoints}, GREATEST(0, -${zhihuiValueAccounts.balanceCents}))`,
      dailyCents: sql`${grantPoints} - LEAST(${grantPoints}, GREATEST(0, -${zhihuiValueAccounts.balanceCents}))`,
      dailyDate: today,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(zhihuiValueAccounts.userId, userId),
        or(isNull(zhihuiValueAccounts.dailyDate), ne(zhihuiValueAccounts.dailyDate, today)),
      ),
    )
    .returning(userPointsFields)
  if (granted[0]) return granted[0]

  // 0 行 = 并发下另一请求已完成今天的重置：回读它写下的那一份，绝不二次发放。
  const fallback = await findUserPoints(userId)
  if (!fallback) throw new Error('初始化每日赠送额度失败')
  return fallback
}

// =============================================================================
// Point Transactions
// =============================================================================

export interface CreateTransactionInput {
  userId: string
  type: 'earn' | 'spend'
  source: string
  amount: number
  balanceAfter: number
  description?: string
  referenceId?: string
}

export async function createPointTransaction(
  data: CreateTransactionInput,
): Promise<ZhihuiValueTransactionRow> {
  const rows = await db
    .insert(zhihuiValueTransactions)
    .values({
      userId: data.userId,
      type: data.type,
      source: data.source,
      amountCents: data.amount,
      balanceAfterCents: data.balanceAfter,
      description: data.description,
      referenceId: data.referenceId,
    })
    .returning(transactionFields)
  const row = rows[0]
  if (!row) throw new Error('创建智汇值流水失败')
  return row
}

export interface AdjustPointsInput {
  userId: string
  type: 'earn' | 'spend'
  amount: number // 正数
  source: string
  description?: string
  referenceId?: string
}

/**
 * 调整积分：更新 user_points 余额/累计/经验（仅 earn 增长经验），并写入流水。
 * 使用 DB 事务包裹更新与流水写入，并在 earn 时同步更新等级，保证三者原子性。
 * 可传入外部事务句柄 tx，与调用方（如签到）的其他写操作组成同一原子事务。
 *
 * 余额口径：points 是永久/充值余额，daily_points 是当日赠送剩余。
 * 写流水时 balance_after 记“总可用”= points + daily_points，与余额页展示一致；
 * 历史行（只有 points 口径）不做回算。
 */
type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]
export type { DbTx }

export async function adjustPoints(
  data: AdjustPointsInput,
  tx?: DbTx,
): Promise<{ points: UserPointsRow; transaction: ZhihuiValueTransactionRow }> {
  const amount = Math.abs(data.amount)
  if (amount === 0) throw new Error('调整智汇值数量不能为 0')

  // 先对齐当日赠送额度,再做增减:消费必须优先花掉今天这份(过期作废),不能先吃永久余额。
  // 内部只用全局 db 的原子 UPDATE(ensureUserPoints),不会拿并发首建的唯一冲突中止外层事务。
  await ensureDailyCreditRow(data.userId)

  if (tx) return adjustPointsInTx(tx, data, amount)
  return db.transaction((innerTx) => adjustPointsInTx(innerTx, data, amount))
}

async function adjustPointsInTx(
  tx: DbTx,
  data: AdjustPointsInput,
  amount: number,
): Promise<{ points: UserPointsRow; transaction: ZhihuiValueTransactionRow }> {
  if (data.type === 'earn') {
    // earn 路径:原子 UPDATE 累加 points/totalEarned/experience,DB 级串行执行无 lost update
    const updated = await tx
      .update(zhihuiValueAccounts)
      .set({
        balanceCents: sql`${zhihuiValueAccounts.balanceCents} + ${amount}`,
        totalEarnedCents: sql`${zhihuiValueAccounts.totalEarnedCents} + ${amount}`,
        experience: sql`${zhihuiValueAccounts.experience} + ${amount}`,
        updatedAt: new Date(),
      })
      .where(eq(zhihuiValueAccounts.userId, data.userId))
      .returning(userPointsFields)
    const pointsRow = updated[0]
    if (!pointsRow) throw new Error('用户智汇值记录不存在')

    // 等级更新:用 RETURNING 拿到新 experience 再查 levels 表,避免内存计算脏读
    const levelRow = await findLevelByExperience(pointsRow.experience)
    let finalPoints = pointsRow
    if (levelRow.level !== pointsRow.level) {
      const reUpdated = await tx
        .update(zhihuiValueAccounts)
        .set({ level: levelRow.level, updatedAt: new Date() })
        .where(eq(zhihuiValueAccounts.userId, data.userId))
        .returning(userPointsFields)
      finalPoints = reUpdated[0] ?? pointsRow
    }

    const transaction = await tx
      .insert(zhihuiValueTransactions)
      .values({
        userId: data.userId,
        type: data.type,
        source: data.source,
        amountCents: amount,
        balanceAfterCents:
          finalPoints.points +
          (finalPoints.dailyPointsDate === bizDayKey() ? finalPoints.dailyPoints : 0) -
          finalPoints.reservedPoints,
        description: data.description,
        referenceId: data.referenceId,
      })
      .returning(transactionFields)
    const txRow = transaction[0]
    if (!txRow) throw new Error('创建智汇值流水失败')

    return { points: finalPoints, transaction: txRow }
  }

  // spend 路径:一条原子 UPDATE 同时完成“先扣当日赠送、再扣永久余额”,WHERE 保证总可用足够。
  // PostgreSQL 的 SET 子句里引用的列一律取更新前的行值,三个表达式互不污染,
  // 因此并发扣费不会出现“两头都只扣了一部分”的中间态(0 行影响 = 总可用不足或用户不存在)。
  // total_spent 只累计永久余额扣减:每日赠送是平台补贴,不进财务口径的“累计消费”。
  const updated = await tx
    .update(zhihuiValueAccounts)
    .set({
      dailyCents: sql`GREATEST(${zhihuiValueAccounts.dailyCents} - ${amount}, 0)`,
      balanceCents: sql`${zhihuiValueAccounts.balanceCents} - GREATEST(${amount} - ${zhihuiValueAccounts.dailyCents}, 0)`,
      totalSpentCents: sql`${zhihuiValueAccounts.totalSpentCents} + GREATEST(${amount} - ${zhihuiValueAccounts.dailyCents}, 0)`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(zhihuiValueAccounts.userId, data.userId),
        sql`${zhihuiValueAccounts.dailyCents} + ${zhihuiValueAccounts.balanceCents} - ${zhihuiValueAccounts.reservedCents} >= ${amount}`,
      ),
    )
    .returning(userPointsFields)
  const pointsRow = updated[0]
  if (!pointsRow) {
    const [existing] = await tx
      .select(userPointsFields)
      .from(zhihuiValueAccounts)
      .where(eq(zhihuiValueAccounts.userId, data.userId))
      .limit(1)
    if (!existing) throw new Error('用户智汇值记录不存在')
    throw new Error('智汇值余额不足')
  }

  const transaction = await tx
    .insert(zhihuiValueTransactions)
    .values({
      userId: data.userId,
      type: data.type,
      source: data.source,
      amountCents: -amount,
      balanceAfterCents: pointsRow.points + pointsRow.dailyPoints - pointsRow.reservedPoints,
      description: data.description,
      referenceId: data.referenceId,
    })
    .returning(transactionFields)
  const txRow = transaction[0]
  if (!txRow) throw new Error('创建智汇值流水失败')

  return { points: pointsRow, transaction: txRow }
}

/**
 * 只扣永久余额,不碰当日赠送额度 —— 管理端扣减/纠错专用。
 *
 * 为什么必须单开一条通道:`spend` 分支的语义是"用户花积分",按设计先花掉今天这份补贴
 * (过期作废)。管理员扣分是**惩罚/纠错**,若走同一条,扣的是平台当天送的 100,
 * 明天又照发 ⇒ 惩罚第二天自动消失,而 `total_spent` 还记不到这笔(它只累计永久扣减)。
 * 所以这里直接扣 `points`,`daily_points` / `daily_points_date` 一律不动;
 * 永久余额不足时整笔拒绝(不允许靠赠送额兜底)。
 */
export async function deductPermanentPoints(data: {
  userId: string
  amount: number
  source: string
  description?: string
  referenceId?: string
  at?: Date
}): Promise<{ points: UserPointsRow; transaction: ZhihuiValueTransactionRow }> {
  const amount = Math.abs(data.amount)
  if (amount === 0) throw new Error('扣减智汇值数量不能为 0')
  await ensureDailyCreditRow(data.userId, data.at)

  return db.transaction(async (tx) => {
    const updated = await tx
      .update(zhihuiValueAccounts)
      .set({
        balanceCents: sql`${zhihuiValueAccounts.balanceCents} - ${amount}`,
        totalSpentCents: sql`${zhihuiValueAccounts.totalSpentCents} + ${amount}`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(zhihuiValueAccounts.userId, data.userId),
          sql`${zhihuiValueAccounts.balanceCents} - ${zhihuiValueAccounts.reservedCents} >= ${amount}`,
        ),
      )
      .returning(userPointsFields)
    const pointsRow = updated[0]
    if (!pointsRow) throw new Error('智汇值余额不足')

    const transaction = await tx
      .insert(zhihuiValueTransactions)
      .values({
        userId: data.userId,
        type: 'spend',
        source: data.source,
        amountCents: -amount,
        // 与余额页同口径:总可用 = 永久余额 + 当日仍然有效的赠送额。
        // 这里不引 services/daily-credits 的 availableOf —— 那一层反向 import 本文件,
        // 互相 import 会形成环,故按同一判据就地算(跨日未刷新的赠送额不计入)。
        balanceAfterCents:
          Math.max(0, pointsRow.points) +
          (pointsRow.dailyPointsDate === bizDayKey(data.at)
            ? Math.max(0, pointsRow.dailyPoints)
            : 0) -
          Math.max(0, pointsRow.reservedPoints),
        description: data.description,
        referenceId: data.referenceId,
      })
      .returning(transactionFields)
    const txRow = transaction[0]
    if (!txRow) throw new Error('创建智汇值流水失败')

    return { points: pointsRow, transaction: txRow }
  })
}

export interface FindTransactionsInput {
  userId: string
  page: number
  pageSize: number
  type?: string
  source?: string
}

export async function findPointTransactions(
  input: FindTransactionsInput,
): Promise<{ list: ZhihuiValueTransactionRow[]; total: number }> {
  const conds = [eq(zhihuiValueTransactions.userId, input.userId)]
  if (input.type) conds.push(eq(zhihuiValueTransactions.type, input.type))
  if (input.source) conds.push(eq(zhihuiValueTransactions.source, input.source))
  const where = and(...conds)
  const [list, totalRows] = await Promise.all([
    db
      .select(transactionFields)
      .from(zhihuiValueTransactions)
      .where(where)
      .orderBy(desc(zhihuiValueTransactions.createdAt))
      .limit(input.pageSize)
      .offset((input.page - 1) * input.pageSize),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(zhihuiValueTransactions)
      .where(where),
  ])
  return { list, total: Number(totalRows[0]?.count ?? 0) }
}

// =============================================================================
// Sign-in
// =============================================================================

/** 按 (userId, signInDate) 查找签到记录。signInDate 为 'YYYY-MM-DD'。 */
export async function findSignInRecord(
  userId: string,
  signInDate: string,
): Promise<SignInRecord | undefined> {
  const rows = await db
    .select(signInFields)
    .from(signInRecords)
    .where(and(eq(signInRecords.userId, userId), eq(signInRecords.signInDate, signInDate)))
    .limit(1)
  return rows[0]
}

/** 今日是否已签到。 */
export async function findTodaySignIn(
  userId: string,
  today: string,
): Promise<SignInRecord | undefined> {
  return findSignInRecord(userId, today)
}

export interface CreateSignInInput {
  userId: string
  signInDate: string
  consecutiveDays: number
  rewardPoints: number
}

/**
 * 签到 + 发积分原子事务：签到记录与积分发放在同一 DB 事务内完成。
 * 发积分失败则签到一并回滚，避免"已签到但永久丢积分"的状态不一致。
 * 并发双击时 (userId, signInDate) 唯一约束兜底，抛出 unique violation。
 */
/**
 * 签到等“当日有效”奖励入当日额度（dailyCents），不写永久余额、累计获得与经验。
 * 次日由 ensureDailyCreditRow 重置，昨日剩余不结转。
 */
async function creditDailyExpiringPointsInTx(
  tx: DbTx,
  data: Omit<AdjustPointsInput, 'type'>,
  amount: number,
): Promise<{ points: UserPointsRow; transaction: ZhihuiValueTransactionRow }> {
  const today = bizDayKey()
  const updated = await tx
    .update(zhihuiValueAccounts)
    .set({
      dailyCents: sql`CASE WHEN ${zhihuiValueAccounts.dailyDate} = ${today} THEN ${zhihuiValueAccounts.dailyCents} + ${amount} ELSE ${amount} END`,
      dailyDate: today,
      updatedAt: new Date(),
    })
    .where(eq(zhihuiValueAccounts.userId, data.userId))
    .returning(userPointsFields)
  const pointsRow = updated[0]
  if (!pointsRow) throw new Error('用户智汇值记录不存在')

  const transaction = await tx
    .insert(zhihuiValueTransactions)
    .values({
      userId: data.userId,
      type: 'earn',
      source: data.source,
      amountCents: amount,
      balanceAfterCents:
        pointsRow.points +
        (pointsRow.dailyPointsDate === today ? pointsRow.dailyPoints : 0) -
        pointsRow.reservedPoints,
      description: data.description,
      referenceId: data.referenceId,
    })
    .returning(transactionFields)
  const txRow = transaction[0]
  if (!txRow) throw new Error('创建智汇值流水失败')
  return { points: pointsRow, transaction: txRow }
}

export async function signInWithPoints(
  data: CreateSignInInput,
  rewardDescription: string,
): Promise<{ record: SignInRecord; points: UserPointsRow; transaction: ZhihuiValueTransactionRow }> {
  const amount = Math.abs(data.rewardPoints)
  if (amount === 0) throw new Error('签到奖励数量不能为 0')
  // 先对齐当日额度（含每日赠送），签到奖励在此基础上叠加到当日额度，次日随日切一起清零。
  await ensureDailyCreditRow(data.userId)
  return db.transaction(async (tx) => {
    const record = await createSignInRecord(data, tx)
    const { points, transaction } = await creditDailyExpiringPointsInTx(
      tx,
      {
        userId: data.userId,
        amount,
        source: 'signin',
        description: rewardDescription,
        referenceId: record.id,
      },
      amount,
    )
    return { record, points, transaction }
  })
}

export async function createSignInRecord(
  data: CreateSignInInput,
  tx?: DbTx,
): Promise<SignInRecord> {
  const rows = await (tx ?? db)
    .insert(signInRecords)
    .values({
      userId: data.userId,
      signInDate: data.signInDate,
      consecutiveDays: data.consecutiveDays,
      rewardPoints: data.rewardPoints,
    })
    .returning(signInFields)
  const row = rows[0]
  if (!row) throw new Error('创建签到记录失败')
  return row
}

/**
 * 计算连续签到天数：查询昨日记录，若存在则 +1，否则重置为 1。
 */
export async function calculateConsecutiveDays(userId: string, today: string): Promise<number> {
  const yesterday = shiftDate(today, -1)
  const yesterdayRecord = await findSignInRecord(userId, yesterday)
  if (yesterdayRecord) return yesterdayRecord.consecutiveDays + 1
  return 1
}

export interface FindSignInHistoryInput {
  userId: string
  page: number
  pageSize: number
  yearMonth?: string // 'YYYY-MM'
}

export async function findSignInHistory(
  input: FindSignInHistoryInput,
): Promise<{ list: SignInRecord[]; total: number }> {
  const conds = [eq(signInRecords.userId, input.userId)]
  if (input.yearMonth) {
    // 以月份区间过滤：[月初, 下月初)
    conds.push(gte(signInRecords.signInDate, input.yearMonth + '-01'))
    conds.push(lt(signInRecords.signInDate, nextMonthStart(input.yearMonth)))
  }
  const where = and(...conds)
  const [list, totalRows] = await Promise.all([
    db
      .select(signInFields)
      .from(signInRecords)
      .where(where)
      .orderBy(desc(signInRecords.signInDate))
      .limit(input.pageSize)
      .offset((input.page - 1) * input.pageSize),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(signInRecords)
      .where(where),
  ])
  return { list, total: Number(totalRows[0]?.count ?? 0) }
}

/** 查询最近 N 天的签到记录（含今天），按 signInDate 升序。 */
export async function findRecentSignInRecords(
  userId: string,
  startDate: string,
  endDate: string,
): Promise<SignInRecord[]> {
  return db
    .select(signInFields)
    .from(signInRecords)
    .where(
      and(
        eq(signInRecords.userId, userId),
        gte(signInRecords.signInDate, startDate),
        lte(signInRecords.signInDate, endDate),
      ),
    )
    .orderBy(asc(signInRecords.signInDate))
}

// =============================================================================
// Levels
// =============================================================================

export async function findLevels(): Promise<Level[]> {
  const rows = await db.select(levelFields).from(levels).orderBy(asc(levels.level))
  return rows.length > 0 ? rows : DEFAULT_LEVELS
}

/** 根据经验值返回对应等级（min_experience <= experience 的最高等级）。 */
export async function findLevelByExperience(experience: number): Promise<Level> {
  const all = await findLevels()
  const first = all[0]
  if (!first) throw new Error('等级配置为空')
  let matched = first
  for (const lv of all) {
    if (lv.minExperience <= experience) matched = lv
    else break
  }
  return matched
}

export interface CurrentLevelInfo {
  current: Level
  next: Level | null
  experience: number
  progress: number // 0 ~ 1，到下一等级的进度
}

export async function findCurrentLevel(experience: number): Promise<CurrentLevelInfo> {
  const all = await findLevels()
  const first = all[0]
  if (!first) throw new Error('等级配置为空')
  let current = first
  let next: Level | null = null
  for (const lv of all) {
    if (lv.minExperience <= experience) {
      current = lv
    } else {
      next = lv
      break
    }
  }
  const span = next
    ? next.minExperience - current.minExperience
    : Math.max(0, current.maxExperience - current.minExperience)
  const done = experience - current.minExperience
  const progress = span > 0 ? Math.min(1, Math.max(0, done / span)) : 1
  return { current, next, experience, progress }
}

// =============================================================================
// Leaderboard
// =============================================================================

export interface LeaderboardRow {
  userId: string
  nickname: string | null
  avatar: string | null
  points: number
  level: number
  experience: number
}

export async function findLeaderboard(limit = 100): Promise<LeaderboardRow[]> {
  return db
    .select({
      userId: zhihuiValueAccounts.userId,
      nickname: users.nickname,
      avatar: users.avatar,
      points: zhihuiValueAccounts.balanceCents,
      level: zhihuiValueAccounts.level,
      experience: zhihuiValueAccounts.experience,
    })
    .from(zhihuiValueAccounts)
    .leftJoin(users, eq(zhihuiValueAccounts.userId, users.id))
    .orderBy(desc(zhihuiValueAccounts.balanceCents), desc(zhihuiValueAccounts.experience))
    .limit(limit)
}

// =============================================================================
// 日期辅助
// =============================================================================

/** 由 'YYYY-MM' 计算下个月月初的 'YYYY-MM-DD'。 */
function nextMonthStart(yearMonth: string): string {
  const parts = yearMonth.split('-').map(Number)
  const y = parts[0]
  const m = parts[1]
  if (y === undefined || m === undefined) throw new Error('yearMonth 格式错误')
  const d = new Date(Date.UTC(y, m - 1, 1))
  d.setUTCMonth(d.getUTCMonth() + 1)
  return d.toISOString().slice(0, 10)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

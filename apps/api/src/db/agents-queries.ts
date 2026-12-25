// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { eq, and, ne, desc, asc, sql, ilike, inArray } from 'drizzle-orm'
import { db, dbRead } from './index.js'
import { toSafeAmount } from './commission-queries.js'
import {
  agents,
  agentCategories,
  agentDefinitions,
  agentSettlements,
  zhsAgentBuy,
  agentExamines,
  agentThumbs,
  agentCollects,
  agentUseDetails,
  type Agent,
  type AgentCategory,
  type AgentSettlement,
  type AgentExamine,
} from '@ihui/database'
// 拉取详情只允许刷新 Agent 缓存列；avatar / agent_model / cover 的保留理由见映射源。
import type { AgentAgentPatch } from '../lib/agent-bot-config.js'
import { notInternalUserSql } from '../services/external-business-scope.js'

// =============================================================================
// Agents 智能体
// =============================================================================

export interface AgentListQuery {
  page?: number
  pageSize?: number
  status?: string
  /** 总管对话的“我有哪些智能体”默认不把回收站里的已删除草稿算进来。 */
  excludeDeleted?: boolean
  categoryId?: string
  userId?: string
  keyword?: string
}

export async function findAgentsList(
  query: AgentListQuery,
): Promise<{ list: Agent[]; total: number; page: number; pageSize: number }> {
  const page = query.page ?? 1
  const pageSize = query.pageSize ?? 20
  const conds = []
  if (query.status) conds.push(eq(agents.status, query.status))
  if (query.excludeDeleted && query.status !== 'deleted') conds.push(ne(agents.status, 'deleted'))
  if (query.categoryId) conds.push(eq(agents.categoryId, query.categoryId))
  if (query.userId) conds.push(eq(agents.userId, query.userId))
  if (query.keyword) {
    conds.push(ilike(agents.name, `%${query.keyword}%`))
  }
  const where = conds.length ? and(...conds) : undefined
  const [list, totalRows] = await Promise.all([
    dbRead
      .select()
      .from(agents)
      .where(where)
      .orderBy(asc(agents.sort), desc(agents.updatedAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    dbRead
      .select({ count: sql<number>`count(*)::int` })
      .from(agents)
      .where(where),
  ])
  return { list, total: totalRows[0]?.count ?? 0, page, pageSize }
}

export async function findAgentById(agentId: string): Promise<Agent | undefined> {
  const rows = await dbRead.select().from(agents).where(eq(agents.agentId, agentId)).limit(1)
  return rows[0]
}

export interface CreateAgentInput {
  name: string
  description?: string | null
  avatar?: string | null
  cover?: string | null
  categoryId?: string | null
  userId?: string | null
  workspaceId?: string | null
  status?: string
  price?: number
  isFree?: boolean
  sort?: number
  publishedAt?: Date | null
  remark?: string | null
  /** 2026-12-06：总管对话里新建智能体时可带提示词与模型（agents 表 H-3 字段）。 */
  agentPrompt?: string | null
  agentModel?: string | null
}

export async function createAgent(data: CreateAgentInput): Promise<Agent | undefined> {
  const rows = await db
    .insert(agents)
    .values({
      name: data.name,
      description: data.description,
      avatar: data.avatar,
      cover: data.cover,
      categoryId: data.categoryId,
      userId: data.userId,
      workspaceId: data.workspaceId,
      status: data.status,
      price: data.price,
      isFree: data.isFree,
      sort: data.sort,
      publishedAt: data.publishedAt,
      remark: data.remark,
      agentPrompt: data.agentPrompt,
      agentModel: data.agentModel,
    })
    .returning()
  return rows[0]
}

export interface UpdateAgentInput {
  name?: string
  description?: string | null
  avatar?: string | null
  cover?: string | null
  categoryId?: string | null
  userId?: string | null
  workspaceId?: string | null
  status?: string
  price?: number
  isFree?: boolean
  sort?: number
  publishedAt?: Date | null
  remark?: string | null
  /** 2026-12-11：总管对话里改提示词/模型（与 CreateAgentInput 的 H-3 字段对齐）。 */
  agentPrompt?: string | null
  agentModel?: string | null
}

export async function updateAgent(
  agentId: string,
  patch: UpdateAgentInput,
  userId?: string,
): Promise<Agent | undefined> {
  // 发布时若未显式提供 publishedAt，则自动填充当前时间
  const extra: Partial<UpdateAgentInput> = {}
  if (patch.status === 'published' && patch.publishedAt === undefined) {
    extra.publishedAt = new Date()
  }
  const conds = [eq(agents.agentId, agentId)]
  if (userId) conds.push(eq(agents.userId, userId))
  const rows = await db
    .update(agents)
    .set({ ...patch, ...extra, updatedAt: new Date() })
    .where(and(...conds))
    .returning()
  return rows[0]
}

export async function deleteAgent(agentId: string, userId?: string): Promise<Agent | undefined> {
  const conds = [eq(agents.agentId, agentId)]
  if (userId) conds.push(eq(agents.userId, userId))
  const rows = await db
    .delete(agents)
    .where(and(...conds))
    .returning()
  return rows[0]
}

/**
 * 删除工作台智能体前，把挂在它上面的调度定义一并停用（2026-12-06）。
 *
 * 为什么不止 SET NULL：`agent_resolver` 只跳过 `status != 'active'` 的定义，
 * 不看 `is_dispatchable`。只靠外键解链，那条定义仍会按名字解析到 —— 用户以为删了，
 * 总管还能找到它派活。置 `disabled` 保留行做追溯，同时关掉派活面；不置 `deleted`
 * 是因为表内 CHECK 要求 `deleted_at/purge_after` 同非空，这里没有回收站语义，
 * 不走那套。必须在 `deleteAgent` 之前调用 —— 删完 `market_agent_id` 就解链了。
 */
export async function disableLinkedDefinitions(agentId: string): Promise<string[]> {
  const rows = await db
    .update(agentDefinitions)
    .set({ status: 'disabled', isDispatchable: false, updatedAt: new Date() })
    .where(and(eq(agentDefinitions.marketAgentId, agentId), eq(agentDefinitions.status, 'active')))
    .returning({ id: agentDefinitions.id })
  return rows.map((row) => row.id)
}

// =============================================================================
// Agent Categories 分类
// =============================================================================

interface CategoryListQuery {
  page?: number
  pageSize?: number
  status?: string
  isPaid?: boolean
  keyword?: string
}

export async function findCategoryList(
  query: CategoryListQuery,
): Promise<{ list: AgentCategory[]; total: number; page: number; pageSize: number }> {
  const page = query.page ?? 1
  const pageSize = query.pageSize ?? 50
  const conds = []
  if (query.status) conds.push(eq(agentCategories.status, query.status))
  if (query.isPaid !== undefined) conds.push(eq(agentCategories.isPaid, query.isPaid))
  if (query.keyword) conds.push(ilike(agentCategories.name, `%${query.keyword}%`))
  const where = conds.length ? and(...conds) : undefined
  const [list, totalRows] = await Promise.all([
    dbRead
      .select()
      .from(agentCategories)
      .where(where)
      .orderBy(asc(agentCategories.sort), desc(agentCategories.updatedAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    dbRead
      .select({ count: sql<number>`count(*)::int` })
      .from(agentCategories)
      .where(where),
  ])
  return { list, total: totalRows[0]?.count ?? 0, page, pageSize }
}

export async function findCategoryById(categoryId: string): Promise<AgentCategory | undefined> {
  const rows = await dbRead
    .select()
    .from(agentCategories)
    .where(eq(agentCategories.categoryId, categoryId))
    .limit(1)
  return rows[0]
}

export async function findCategoriesByIds(ids: string[]): Promise<AgentCategory[]> {
  if (ids.length === 0) return []
  return dbRead.select().from(agentCategories).where(inArray(agentCategories.categoryId, ids))
}

/** 按智能体 ID 查其所属分类（基于 agents.categoryId）。 */
export async function findCategoryByAgentId(agentId: string): Promise<AgentCategory | undefined> {
  const rows = await dbRead
    .select({ category: agentCategories })
    .from(agentCategories)
    .innerJoin(agents, eq(agents.categoryId, agentCategories.categoryId))
    .where(eq(agents.agentId, agentId))
    .limit(1)
  return rows[0]?.category
}

export interface CreateCategoryInput {
  name: string
  description?: string | null
  icon?: string | null
  sort?: number
  status?: string
  isPaid?: boolean
}

export async function createCategory(
  data: CreateCategoryInput,
): Promise<AgentCategory | undefined> {
  const rows = await db
    .insert(agentCategories)
    .values({
      name: data.name,
      description: data.description,
      icon: data.icon,
      sort: data.sort,
      status: data.status,
      isPaid: data.isPaid,
    })
    .returning()
  return rows[0]
}

interface UpdateCategoryInput {
  name?: string
  description?: string | null
  icon?: string | null
  sort?: number
  status?: string
  isPaid?: boolean
}

export async function updateCategory(
  categoryId: string,
  patch: UpdateCategoryInput,
): Promise<AgentCategory | undefined> {
  const rows = await db
    .update(agentCategories)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(agentCategories.categoryId, categoryId))
    .returning()
  return rows[0]
}

export async function deleteCategory(categoryId: string): Promise<AgentCategory | undefined> {
  const rows = await db
    .delete(agentCategories)
    .where(eq(agentCategories.categoryId, categoryId))
    .returning()
  return rows[0]
}

// =============================================================================
// Agent Settlements 结算
// =============================================================================

interface SettlementListQuery {
  page?: number
  pageSize?: number
  agentId?: string
  status?: string
  orderNo?: string
}

export async function findSettlementList(
  query: SettlementListQuery,
): Promise<{ list: AgentSettlement[]; total: number; page: number; pageSize: number }> {
  const page = query.page ?? 1
  const pageSize = query.pageSize ?? 20
  const conds = []
  if (query.agentId) conds.push(eq(agentSettlements.agentId, query.agentId))
  if (query.status) conds.push(eq(agentSettlements.status, query.status))
  if (query.orderNo) conds.push(eq(agentSettlements.orderNo, query.orderNo))
  const where = conds.length ? and(...conds) : undefined
  const [list, totalRows] = await Promise.all([
    dbRead
      .select()
      .from(agentSettlements)
      .where(where)
      .orderBy(desc(agentSettlements.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    dbRead
      .select({ count: sql<number>`count(*)::int` })
      .from(agentSettlements)
      .where(where),
  ])
  return { list, total: totalRows[0]?.count ?? 0, page, pageSize }
}

/** 结算汇总排除内部自用账号购买的订单；未关联购买记录的旧台账仍保留。 */
const externalSettlementCondition = sql`not exists (
  select 1 from zhs_agent_buy
  where zhs_agent_buy.id = ${agentSettlements.buyRecordId}
    and not ${notInternalUserSql(zhsAgentBuy.userId)}
)`

/** 结算汇总：总金额、已结算金额、未结算金额、记录数（仅对外口径）。 */
export async function findSettlementSummary(): Promise<{
  totalAmount: number
  settledAmount: number
  unsettledAmount: number
  totalCount: number
  settledCount: number
  unsettledCount: number
}> {
  const rows = await dbRead
    .select({
      totalAmount: sql<number>`coalesce(sum(${agentSettlements.amount}), 0)::bigint`,
      settledAmount: sql<number>`coalesce(sum(${agentSettlements.amount}) filter (where ${agentSettlements.status} = 'settled'), 0)::bigint`,
      unsettledAmount: sql<number>`coalesce(sum(${agentSettlements.amount}) filter (where ${agentSettlements.status} = 'unsettled'), 0)::bigint`,
      totalCount: sql<number>`count(*)::int`,
      settledCount: sql<number>`count(*) filter (where ${agentSettlements.status} = 'settled')::int`,
      unsettledCount: sql<number>`count(*) filter (where ${agentSettlements.status} = 'unsettled')::int`,
    })
    .from(agentSettlements)
    .where(externalSettlementCondition)
  const r = rows[0]
  return {
    totalAmount: toSafeAmount(r?.totalAmount),
    settledAmount: toSafeAmount(r?.settledAmount),
    unsettledAmount: toSafeAmount(r?.unsettledAmount),
    totalCount: r?.totalCount ?? 0,
    settledCount: r?.settledCount ?? 0,
    unsettledCount: r?.unsettledCount ?? 0,
  }
}

/** 按订单号汇总结算。 */
export async function findSettlementByOrder(orderNo: string): Promise<{
  orderNo: string
  totalAmount: number
  commissionAmount: number
  count: number
}> {
  const rows = await dbRead
    .select({
      totalAmount: sql<number>`coalesce(sum(${agentSettlements.amount}), 0)::bigint`,
      commissionAmount: sql<number>`coalesce(sum(${agentSettlements.commissionAmount}), 0)::bigint`,
      count: sql<number>`count(*)::int`,
    })
    .from(agentSettlements)
    .where(eq(agentSettlements.orderNo, orderNo))
  const r = rows[0]
  return {
    orderNo,
    totalAmount: toSafeAmount(r?.totalAmount),
    commissionAmount: toSafeAmount(r?.commissionAmount),
    count: r?.count ?? 0,
  }
}

export interface CreateSettlementInput {
  agentId?: string | null
  buyRecordId?: string | null
  orderNo?: string | null
  amount?: number
  commissionRate?: number
  commissionAmount?: number
  status?: string
}

export async function createSettlement(
  data: CreateSettlementInput,
): Promise<AgentSettlement | undefined> {
  const rows = await db
    .insert(agentSettlements)
    .values({
      agentId: data.agentId,
      buyRecordId: data.buyRecordId,
      orderNo: data.orderNo,
      amount: data.amount,
      commissionRate: data.commissionRate,
      commissionAmount: data.commissionAmount,
      status: data.status,
    })
    .returning()
  return rows[0]
}

/**
 * 将指定结算记录置为已结算。
 *
 * 终态不可逆出:where 带 `status != 'settled'` 守卫 —— 已 settled 的行拒绝二次迁移,
 * DB 级拦截重复核写(否则并发/迟到调用会覆盖 settledAt)。返回 undefined 表示
 * "这次迁移没发生"(行不存在或已是终态),调用方据此丢弃迟到结果。
 * 同型纪律见 order-queries.ts cancelPayment 的条件 UPDATE(status 守卫防 TOCTOU)。
 */
export async function settleSettlement(id: string): Promise<AgentSettlement | undefined> {
  const rows = await db
    .update(agentSettlements)
    .set({ status: 'settled', settledAt: new Date(), updatedAt: new Date() })
    .where(and(eq(agentSettlements.id, id), ne(agentSettlements.status, 'settled')))
    .returning()
  return rows[0]
}

export async function deleteSettlements(ids: string[]): Promise<number> {
  if (ids.length === 0) return 0
  const rows = await db
    .delete(agentSettlements)
    .where(inArray(agentSettlements.id, ids))
    .returning()
  return rows.length
}

// =============================================================================
// Agent Examines 审核
// =============================================================================

interface ExamineListQuery {
  page?: number
  pageSize?: number
  agentId?: string
  userId?: string
  status?: string
}

export async function findExamineList(
  query: ExamineListQuery,
): Promise<{ list: AgentExamine[]; total: number; page: number; pageSize: number }> {
  const page = query.page ?? 1
  const pageSize = query.pageSize ?? 20
  const conds = []
  if (query.agentId) conds.push(eq(agentExamines.agentId, query.agentId))
  if (query.userId) conds.push(eq(agentExamines.userId, query.userId))
  if (query.status) conds.push(eq(agentExamines.status, query.status))
  const where = conds.length ? and(...conds) : undefined
  const [list, totalRows] = await Promise.all([
    dbRead
      .select()
      .from(agentExamines)
      .where(where)
      .orderBy(desc(agentExamines.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    dbRead
      .select({ count: sql<number>`count(*)::int` })
      .from(agentExamines)
      .where(where),
  ])
  return { list, total: totalRows[0]?.count ?? 0, page, pageSize }
}

/** 审核统计：各状态记录数。 */
export async function findExamineStats(): Promise<{
  totalCount: number
  pendingCount: number
  approvedCount: number
  rejectedCount: number
}> {
  const rows = await dbRead
    .select({
      totalCount: sql<number>`count(*)::int`,
      pendingCount: sql<number>`count(*) filter (where ${agentExamines.status} = 'pending')::int`,
      approvedCount: sql<number>`count(*) filter (where ${agentExamines.status} = 'approved')::int`,
      rejectedCount: sql<number>`count(*) filter (where ${agentExamines.status} = 'rejected')::int`,
    })
    .from(agentExamines)
  const r = rows[0]
  return {
    totalCount: r?.totalCount ?? 0,
    pendingCount: r?.pendingCount ?? 0,
    approvedCount: r?.approvedCount ?? 0,
    rejectedCount: r?.rejectedCount ?? 0,
  }
}

export async function findExamineById(id: string): Promise<AgentExamine | undefined> {
  const rows = await dbRead.select().from(agentExamines).where(eq(agentExamines.id, id)).limit(1)
  return rows[0]
}

interface CreateExamineInput {
  agentId?: string | null
  userId?: string | null
  status?: string
  reason?: string | null
}

export async function createExamine(data: CreateExamineInput): Promise<AgentExamine | undefined> {
  const rows = await db
    .insert(agentExamines)
    .values({
      agentId: data.agentId,
      userId: data.userId,
      status: data.status,
      reason: data.reason,
    })
    .returning()
  return rows[0]
}

export interface UpdateExamineInput {
  agentId?: string | null
  userId?: string | null
  status?: string
  reason?: string | null
}

export async function updateExamine(
  id: string,
  patch: UpdateExamineInput,
): Promise<AgentExamine | undefined> {
  const rows = await db
    .update(agentExamines)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(agentExamines.id, id))
    .returning()
  return rows[0]
}

/**
 * 删除审核记录的**属主口径**(2026-09-27 补「agents category/examine 删除的属主闸」):
 * 属主一律取**令牌主体**(agent_examines.user_id 是提交人),管理员分支显式声明且
 * 结构上不需要 userId —— 禁止调用方把"已登录"当"可以动这条数据"。
 * 归属条件必须落在**被发出的那条 SQL** 上(不得只在路由 `if` 里判):`if` 判得了"存在",
 * 判不了"命中",别人持有的行被删了响应还回 deleted:true。
 */
type ExamineDeletePrincipal = { isAdmin: true } | { isAdmin: false; userId: string }

/**
 * 删除审核记录(提交人删自己的记录;管理员删任意)。
 * 与同文件 deleteAgent 同一口径:归属过滤写在 where,回报由 DELETE 链自己的
 * RETURNING 给出 —— 删 0 行(不是本人 / 已被并发删除)返回 undefined。
 */
export async function deleteExamine(
  id: string,
  principal: ExamineDeletePrincipal,
): Promise<AgentExamine | undefined> {
  const where = principal.isAdmin
    ? eq(agentExamines.id, id)
    : and(eq(agentExamines.id, id), eq(agentExamines.userId, principal.userId))
  if (!where) return undefined
  const rows = await db.delete(agentExamines).where(where).returning()
  return rows[0]
}

// =============================================================================
// thumbs / collect / use / unpublish
// =============================================================================

/**
 * 点赞/收藏切换(返回切换后是否已点赞/已收藏)。
 *
 * 「判存在 → 增删明细 → 改计数」必须在**同一事务**内,并持同键
 * `pg_advisory_xact_lock` 串行化:否则并发双击时两个请求同时判空,
 * 各插一行、各 +1;删除按**实际删行数**递减,历史遗留的同键重复行
 * 也能一次收回(此前固定 -1 与删除行数脱钩,计数永久漂移)。
 * 锁序与写法复用 `agent-chat-queries.ts` 的既有模式。
 */
export async function toggleThumb(uuid: string, botId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`agent_thumb:${uuid}:${botId}`}))`)
    const removed = await tx
      .delete(agentThumbs)
      .where(and(eq(agentThumbs.uuid, uuid), eq(agentThumbs.botId, botId)))
      .returning({ id: agentThumbs.id })
    if (removed.length > 0) {
      await tx
        .update(agents)
        .set({
          likeCount: sql`GREATEST(COALESCE(${agents.likeCount}, 0) - ${removed.length}, 0)`,
          updatedAt: new Date(),
        })
        .where(eq(agents.botId, botId))
      return false
    }
    await tx.insert(agentThumbs).values({ uuid, botId })
    await tx
      .update(agents)
      .set({ likeCount: sql`COALESCE(${agents.likeCount}, 0) + 1`, updatedAt: new Date() })
      .where(eq(agents.botId, botId))
    return true
  })
}

export async function toggleCollect(uuid: string, botId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext(${`agent_collect:${uuid}:${botId}`}))`,
    )
    const removed = await tx
      .delete(agentCollects)
      .where(and(eq(agentCollects.uuid, uuid), eq(agentCollects.botId, botId)))
      .returning({ id: agentCollects.id })
    if (removed.length > 0) {
      await tx
        .update(agents)
        .set({
          collectCount: sql`GREATEST(COALESCE(${agents.collectCount}, 0) - ${removed.length}, 0)`,
          updatedAt: new Date(),
        })
        .where(eq(agents.botId, botId))
      return false
    }
    await tx.insert(agentCollects).values({ uuid, botId })
    await tx
      .update(agents)
      .set({ collectCount: sql`COALESCE(${agents.collectCount}, 0) + 1`, updatedAt: new Date() })
      .where(eq(agents.botId, botId))
    return true
  })
}

export async function recordAgentUse(uuid: string, botId: string): Promise<void> {
  await db.insert(agentUseDetails).values({ uuid, botId })
  await db
    .update(agents)
    .set({ usageCount: sql`${agents.usageCount} + 1`, updatedAt: new Date() })
    .where(eq(agents.botId, botId))
}

export async function findAgentByBotId(botId: string): Promise<Agent | undefined> {
  const rows = await dbRead.select().from(agents).where(eq(agents.botId, botId)).limit(1)
  return rows[0]
}

export async function findAgentByAgentId(agentId: string): Promise<Agent | undefined> {
  const rows = await dbRead.select().from(agents).where(eq(agents.agentId, agentId)).limit(1)
  return rows[0]
}

export async function unpublishAgentByAgentId(
  agentId: string,
  reason: string,
): Promise<Agent | undefined> {
  void reason
  const rows = await db
    .update(agents)
    .set({
      publishStatus: 'unpublished',
      status: 'offline',
      updatedAt: new Date(),
    })
    .where(eq(agents.agentId, agentId))
    .returning()

  await db
    .update(agentExamines)
    .set({
      status: 'rejected',
      reason: `智能体已下架 - ${reason}`,
      updatedAt: new Date(),
    })
    .where(eq(agentExamines.agentId, agentId))

  return rows[0]
}

export async function findAgentSuggestions(botId: string): Promise<string[] | null> {
  const rows = await dbRead
    .select({ sq: agents.suggestedQuestions })
    .from(agents)
    .where(eq(agents.botId, botId))
    .limit(1)
  const sq = rows[0]?.sq
  if (!sq) return null
  try {
    const parsed = JSON.parse(sq)
    return Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

export async function updateAgentDetails(
  agentId: string,
  details: AgentAgentPatch,
): Promise<Agent | undefined> {
  const current = await dbRead.select().from(agents).where(eq(agents.agentId, agentId)).limit(1)
  const existing = current[0]
  if (!existing) return undefined
  // 先取现值按键比较，只有真变化的字段才进 set；无变化不发 UPDATE、不盖 updatedAt。
  const changed: AgentAgentPatch = {}
  const currentRecord = existing as unknown as Record<string, unknown>
  for (const [key, value] of Object.entries(details)) {
    if (value === undefined) continue
    const prev = currentRecord[key]
    const same =
      Object.is(prev, value) ||
      (typeof prev === 'object' &&
        prev !== null &&
        typeof value === 'object' &&
        value !== null &&
        JSON.stringify(prev) === JSON.stringify(value))
    if (!same) (changed as Record<string, unknown>)[key] = value
  }
  if (Object.keys(changed).length === 0) return existing
  const rows = await db
    .update(agents)
    .set({ ...changed, updatedAt: new Date() })
    .where(eq(agents.agentId, agentId))
    .returning()
  return rows[0]
}

/** 批准审核：置为 approved 并记录审核人。 */
export async function approveExamine(
  id: string,
  reviewerId: string,
): Promise<AgentExamine | undefined> {
  const rows = await db
    .update(agentExamines)
    .set({
      status: 'approved',
      reviewerId,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(agentExamines.id, id))
    .returning()
  return rows[0]
}

/** 驳回审核：置为 rejected 并记录审核人与原因。 */
export async function rejectExamine(
  id: string,
  reviewerId: string,
  reason: string,
): Promise<AgentExamine | undefined> {
  const rows = await db
    .update(agentExamines)
    .set({
      status: 'rejected',
      reviewerId,
      reason,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(agentExamines.id, id))
    .returning()
  return rows[0]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { padNumber } from '@ihui/shared/utils/pad'
import type { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { eq, desc, sql, and, type SQL } from 'drizzle-orm'
import { db } from '../db/index.js'
import { success, error } from '../utils/response.js'
import { notInternalUserSql } from '../services/external-business-scope.js'
import {
  zhsAgentBuy,
  zhsAgentWithdrawalDetail,
  agentRule,
  agentRuleLink,
  agentRuleParam,
  agentHeatStats,
  agents,
} from '@ihui/database'
import {
  isSystemAdmin,
  requireAdmin,
  requireAuth,
  isJwtSystemAdmin,
} from '../plugins/require-permission.js'
import { requireActiveUser } from '../plugins/auth.js'
import { calculateAgentPermission } from '../services/agent-service.js'
import { calculateNextChargeTimeFrom } from '../services/subscription-service.js'
// requireStepUpForTwoFactorUser 的唯一消费点(/withdrawal/create)已在 2026-10-31
// 安全强化第 10 批 R10 随该端点下线一并移除 —— 提现资金动作现只走 /api/zhihui-value/withdraw,
// 那里有同源的 step-up 闸。此处不再 import（保留这行注释是为了让后来者知道它没被"漏掉"）。
import { getConversationHistory } from '../services/context-manager-service.js'
import { generateOrderNumber } from '../utils/crypto-random.js'
import { isUuidString } from '../utils/uuid.js'

const idParamSchema = z.object({ id: z.string().min(1) })

/** 购买/续费时长上限(天),防止用极小单价一次性买断十年以上权益。 */
const MAX_AGENT_DURATION_DAYS = 3650

/**
 * F-135/F-136:智能体价格只能取服务端配置。
 * agents.price 以"分"存储,zhs_agent_buy.price 以"元"的十进制字符串存储。
 * 返回 null 表示智能体不存在。
 */
async function resolveAgentPriceCents(agentId: string): Promise<number | null> {
  const [row] = await db
    .select({ price: agents.price, isFree: agents.isFree })
    .from(agents)
    .where(eq(agents.agentId, agentId))
    .limit(1)
  if (!row) return null
  return row.isFree ? 0 : row.price
}

/**
 * F-228:客户端不得传价。zod 默认会静默剥离未知字段,客户端无法得知 price 未生效;
 * 这里显式识别并返回 400,避免“以为按 21000 计价、实际按服务端价下单价”的错觉。
 */
function rejectsClientPrice(body: unknown): boolean {
  return typeof body === 'object' && body !== null && 'price' in body
}

const CLIENT_PRICE_REJECTED = {
  code: 400,
  message: '不接受客户端传价:单价由服务端智能体定价决定',
  data: null,
} as const

// =============================================================================
// 通用 raw SQL 辅助（适用于尚未迁移到 Drizzle schema 的旧表）
// =============================================================================

// 允许访问的表名白名单（防止 sql.raw 拼接 table 参数时引入注入风险）
const ALLOWED_TABLES = new Set([
  'zhs_agent_need_task',
  'agent_upload',
  'zhs_agent_buy',
  'zhs_agent_withdrawal_detail',
  'zhs_agent_use_detail',
  'agent_rule',
  'agent_rule_param',
  'agent_heat_stats',
  'zhs_developer_link',
  'zhs_link_developer',
])

function assertTable(table: string): void {
  if (!ALLOWED_TABLES.has(table)) {
    throw new Error(`Table not in allowlist: ${table}`)
  }
}

// 允许的 ORDER BY 白名单（key → 安全 SQL 片段，防止 sql.raw(order) 注入）
const ALLOWED_ORDERS: Record<string, string> = {
  id_desc: '"id" DESC',
  id_asc: '"id" ASC',
  priority_desc_id_desc: '"priority" DESC, "id" DESC',
  created_desc: '"created_at" DESC',
  created_asc: '"created_at" ASC',
  updated_desc: '"updated_at" DESC',
  updated_asc: '"updated_at" ASC',
}

/**
 * DB-46:旧表的显式读列白名单。
 *
 * `SELECT *` 会在表新增内部列时自动把该列出参（且列宽漂移不可控）。列集合来自
 * 各端点既有的写入/筛选契约；未迁入 Drizzle 的旧表以仓内代码列名为准。
 * `zhs_agent_use_detail` 在仓内无 DDL/写入契约，这里只列筛选与排序真正用到的列。
 */
const READ_COLUMNS: Record<string, readonly string[]> = {
  zhs_agent_need_task: [
    'id',
    'user_id',
    'user_name',
    'agent_id',
    'agent_name',
    'title',
    'description',
    'type',
    'priority',
    'budget',
    'deadline',
    'status',
    'developer_id',
    'developer_name',
    'accept_time',
    'complete_time',
    'deliverable',
    'remark',
    'created_at',
    'updated_at',
  ],
  agent_upload: [
    'id',
    'user_id',
    'user_name',
    'agent_id',
    'agent_name',
    'file_name',
    'file_url',
    'file_type',
    'file_size',
    'mime_type',
    'ext',
    'biz_type',
    'status',
    'created_at',
    'updated_at',
  ],
  zhs_agent_use_detail: ['id', 'user_id', 'agent_id', 'biz_type'],
  agent_rule_param: [
    'id',
    'agent_rule_id',
    'param_name',
    'param_code',
    'param_type',
    'param_value',
    'description',
    'status',
    'created_at',
    'updated_at',
  ],
  zhs_agent_buy: [
    'id',
    'agent_id',
    'user_id',
    'price',
    'duration',
    'expires_at',
    'status',
    'payment_method',
    'payment_id',
    'created_at',
    'updated_at',
  ],
  zhs_developer_link: [
    'id',
    'user_id',
    'user_name',
    'creator_id',
    'creator_name',
    'type',
    'count',
    'order_no',
    'expires_at',
    'status',
    'created_at',
    'updated_at',
  ],
}

/** 列表页码上限：page 只有下界时 (page-1)*pageSize 可无限大（DB-46）。 */
const MAX_LIST_PAGE = 1000
/** 列表单页上限（与 parsePaging 的 PAGE_SIZE_MAX 同口径）。 */
const MAX_LIST_PAGE_SIZE = 100

/** 取旧表的显式投影（缺列清单即失败，绝不回退 SELECT *）。 */
function readProjection(table: string): string {
  assertTable(table)
  const cols = READ_COLUMNS[table]
  if (!cols) throw new Error(`Table not in read-column allowlist: ${table}`)
  return cols.map((c) => `"${c}"`).join(', ')
}

import { parsePaging } from '../utils/paging.js'

async function rawList(
  table: string,
  opts: { page: number; pageSize: number; conds?: SQL[]; orderBy?: string },
) {
  const projection = readProjection(table)
  const where =
    opts.conds && opts.conds.length > 0 ? sql`WHERE ${sql.join(opts.conds, sql` AND `)}` : sql``
  const order = (opts.orderBy ? ALLOWED_ORDERS[opts.orderBy] : undefined) ?? '"id" DESC'
  const page = Math.min(Math.max(1, opts.page), MAX_LIST_PAGE)
  const pageSize = Math.min(Math.max(1, opts.pageSize), MAX_LIST_PAGE_SIZE)
  const offset = (page - 1) * pageSize
  const rows = await db.execute(
    sql`SELECT ${sql.raw(projection)} FROM ${sql.raw(`"${table}"`)} ${where} ORDER BY ${sql.raw(order)} LIMIT ${pageSize} OFFSET ${offset}`,
  )
  const countRows = await db.execute(
    sql`SELECT count(*)::int AS count FROM ${sql.raw(`"${table}"`)} ${where}`,
  )
  const total = (countRows[0] as { count?: number } | undefined)?.count ?? 0
  return {
    list: rows as Record<string, unknown>[],
    total,
    page,
    pageSize,
  }
}

/**
 * zhs_developer_link 的归属闸(2026-11-01 安全强化)。
 *
 * 这一族此前**只按 id 取行**:任何登录用户拿别人的 id 就能读/改/删他人的开发者绑定
 * (agent 账号、到期时间、状态),而 `GET /developer/list?user_id=X` 还把"查谁的"交给查询串。
 * 表自带 `user_id`(packages/database/src/schema/zhs-full.ts:168 notNull)⇒ 不需要迁移就能收。
 *
 * 三条口径:
 *  - 管理员 ⇒ 返回 undefined(不加属主条件):这一族有运营侧管理需要,收死会挡掉正当操作;
 *    特权判定走集中谓词 isSystemAdmin,不在这里抄第二份 roleId 比较(门 53 RULE-1);
 *  - 取不到主体 ⇒ `sql`false``,一行都不给(fail-closed,绝不"读不到就放行");
 *  - 越权命中一律 **404 而不是 403**:旧行为是"按 id 一定能问到",回 403 等于承认
 *    "这枚 id 存在",把枚举面白送出去。
 */
function developerOwnerScope(request: FastifyRequest): SQL | undefined {
  if (isJwtSystemAdmin(request)) return undefined
  const me = request.userId
  return me ? sql`"user_id" = ${me}` : sql`false`
}

async function rawById(table: string, id: string, extraCond?: SQL) {
  const projection = readProjection(table)
  const scope = extraCond ? sql`"id"::text = ${id} AND ${extraCond}` : sql`"id"::text = ${id}`
  const rows = await db.execute(
    sql`SELECT ${sql.raw(projection)} FROM ${sql.raw(`"${table}"`)} WHERE ${scope} LIMIT 1`,
  )
  return (rows as Record<string, unknown>[])[0]
}

async function rawInsert(
  table: string,
  columns: string[],
  body: Record<string, unknown>,
  reply: FastifyReply,
): Promise<Record<string, unknown> | null> {
  assertTable(table)
  const cols: string[] = []
  const vals: unknown[] = []
  for (const c of columns) {
    if (body[c] !== undefined) {
      cols.push(c)
      vals.push(body[c])
    }
  }
  if (cols.length === 0) {
    reply.status(400).send(error(400, '无可写入字段'))
    return null
  }
  const colList = sql.join(
    cols.map((c) => sql.raw(`"${c}"`)),
    sql`, `,
  )
  const valList = sql.join(
    vals.map((v) => sql`${v}`),
    sql`, `,
  )
  const rows = await db.execute(
    sql`INSERT INTO ${sql.raw(`"${table}"`)} (${colList}) VALUES (${valList}) RETURNING *`,
  )
  return (rows as Record<string, unknown>[])[0] ?? null
}

async function rawUpdate(
  table: string,
  columns: string[],
  id: string,
  body: Record<string, unknown>,
  extraCond?: SQL,
) {
  assertTable(table)
  const sets: SQL[] = []
  for (const c of columns) {
    if (body[c] !== undefined) sets.push(sql`${sql.raw(`"${c}"`)} = ${body[c]}`)
  }
  if (sets.length === 0) return undefined
  const scope = extraCond ? sql`"id"::text = ${id} AND ${extraCond}` : sql`"id"::text = ${id}`
  const rows = await db.execute(
    sql`UPDATE ${sql.raw(`"${table}"`)} SET ${sql.join(sets, sql`, `)} WHERE ${scope} RETURNING *`,
  )
  return (rows as Record<string, unknown>[])[0]
}

async function rawDelete(
  table: string,
  id: string,
  extraCond?: SQL,
): Promise<Record<string, unknown>[]> {
  assertTable(table)
  const scope = extraCond ? sql`"id"::text = ${id} AND ${extraCond}` : sql`"id"::text = ${id}`
  const rows = await db.execute(
    sql`DELETE FROM ${sql.raw(`"${table}"`)} WHERE ${scope} RETURNING id`,
  )
  return rows as Record<string, unknown>[]
}

// P1 安全修复(2026-08-02):基于列白名单构建插入 Zod schema,strip 非白名单字段
// rawInsert 已有列白名单,此处为双重保险 + 统一校验入口,防止客户端注入非白名单字段
function buildInsertSchema(
  columns: readonly string[],
): z.ZodType<Record<string, unknown>, Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {}
  for (const col of columns) {
    shape[col] = z.unknown().optional()
  }
  return z.object(shape) as z.ZodType<Record<string, unknown>, Record<string, unknown>>
}

// P1 安全修复(2026-08-02):agent rule create/update body schema,strip 非白名单字段
const createRuleSchema = z.object({
  agentId: z.string().min(1),
  ruleName: z.string().min(1),
  ruleCode: z.string().min(1),
  ruleType: z.string().max(32).optional(),
  priority: z.coerce.number().int().optional(),
  description: z.string().optional(),
})
const updateRuleSchema = z.object({
  agentId: z.string().min(1).optional(),
  ruleName: z.string().min(1).optional(),
  ruleCode: z.string().min(1).optional(),
  ruleType: z.string().max(32).optional(),
  priority: z.coerce.number().int().optional(),
  status: z.coerce.number().int().optional(),
  description: z.string().optional(),
})

// P1 安全修复(2026-08-02):personality update body schema
// F-133:personality 是直接落进 prompt 的注入面,补 8000 字上限拒绝超大注入体
// (只收紧上限,字段仍为原有可选/必填语义,不改变既有成功路径)。
const personalityUpdateSchema = z.object({ personality: z.string().max(8000) })

// F-133:raw SQL 取回的 user_id 可能是 null;统一收敛成 string|null 再比对
const asOwnerId = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null)

const plugin: FastifyPluginAsync = async (server: FastifyInstance) => {
  // P0 安全修复:所有路由默认要求登录;admin-only 端点在路由级用 requireAdmin 覆盖
  // P2 安全修复(2026-08-02):requireAuth 后追加 requireActiveUser,拦截已注销账号(status=3)
  server.addHook('preHandler', async (request, reply) => {
    await requireAuth(request, reply)
    if (reply.sent) return
    try {
      await requireActiveUser(request)
    } catch (e) {
      const err = e as Error & { statusCode?: number; errorCode?: string }
      // 票「非会话 401 被当成会话死亡」(2026-10-30 按 §24 代裁落地,原"须用户确认"流程已作废):
      // 这一格此前是 `(e).statusCode ?? 401` 的双通道 catch —— 把"没查明原因"(内部异常、
      // 依赖故障、requireActiveUser 未来新增的未标注抛出)一路盖成 401。而 api-client 的会话
      // 判定只看 HTTP 401(client.ts 的 `result.status === 401 && !isAuthEndpoint(...)` →
      // 静默续期 → notifyUnauthorized),于是端上弹「登录已过期,请重新登录」并清登录态,
      // 真实原因却在我方服务侧。口径与 plugins/auth.ts 的 authenticate / requireActiveUser
      // 完全一致:显式带 statusCode 的才是**鉴权结论**,按原状态与原文案逐字出栈;
      // 不带的一律"未判定" ⇒ 502 + 具名 errorCode(与 requireActiveUser 查状态失败同桶),
      // 原文只进日志不进响应体(防把 SQL/依赖细节带进 body,先例见 auth.ts O17 注)。
      if (typeof err.statusCode !== 'number') {
        request.log.error({ err }, 'agent-extended 账号状态校验未判定(已脱敏为 502)')
        return reply
          .status(502)
          .send(error(502, '操作失败,请稍后重试', 'ACCOUNT_STATE_CHECK_FAILED'))
      }
      // errorCode 此前在这一步被剥掉(error 只传两参),端上只能按 HTTP 状态猜"是哪种失败";
      // 按 utils/response.ts 的三参形状透传 ⇒ 真 401 仍是真 401,502 那族带上可分型的稳定码。
      return reply
        .status(err.statusCode)
        .send(error(err.statusCode, err.message || '账号已注销', err.errorCode))
    }
  })

  const buyListQuery = z.object({
    userId: z.string().optional(),
    agentId: z.string().optional(),
    page: z.coerce.number().optional().default(1),
    // P1 修复(2026-08-06): 分页 pageSize 补上限
    pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
  })
  const renewBody = z.object({
    agentId: z.string(),
    userId: z.string(),
    // F-136:续费时长同样必须有限,且不再立即延长权益(见下方改为待支付订单)
    duration: z.number().int().min(1).max(MAX_AGENT_DURATION_DAYS),
  })
  const withdrawalListQuery = z.object({
    userId: z.string().optional(),
    page: z.coerce.number().optional().default(1),
    // P1 修复(2026-08-06): 分页 pageSize 补上限
    pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
  })
  const optionalUserIdQuery = z.object({ userId: z.string().optional() })
  const optionalUserIdAgentIdQuery = z.object({
    userId: z.string().optional(),
    agentId: z.string().optional(),
  })
  const optionalAgentIdUserIdQuery = z.object({
    agentId: z.string().optional(),
    userId: z.string().optional(),
  })
  const validateOrderBody = z.object({
    orderNo: z.string().optional(),
    id: z.string().optional(),
  })
  // -------------------------------------------------------------------------
  // agent_need_task — Agent 需求任务市场（表 zhs_agent_need_task，尚未迁移为 Drizzle schema）
  // -------------------------------------------------------------------------
  const needTaskCols = [
    'user_id',
    'user_name',
    'agent_id',
    'agent_name',
    'title',
    'description',
    'type',
    'priority',
    'budget',
    'deadline',
    'status',
    'developer_id',
    'developer_name',
    'accept_time',
    'complete_time',
    'deliverable',
    'remark',
  ]
  const needTaskCreateSchema = buildInsertSchema(needTaskCols)
  server.get('/need-task/list', async (req, reply) => {
    const q = req.query as {
      page?: string
      pageSize?: string
      status?: string
      type?: string
      user_id?: string
      developer_id?: string
      keyword?: string
    }
    const { page, pageSize } = parsePaging(q)
    const conds: SQL[] = []
    if (q.status !== undefined) conds.push(sql`"status" = ${Number(q.status)}`)
    if (q.type) conds.push(sql`"type" = ${q.type}`)
    if (q.user_id) conds.push(sql`"user_id" = ${q.user_id}`)
    if (q.developer_id) conds.push(sql`"developer_id" = ${q.developer_id}`)
    if (q.keyword) conds.push(sql`"title" ILIKE ${`%${q.keyword}%`}`)
    try {
      const result = await rawList('zhs_agent_need_task', {
        page,
        pageSize,
        conds,
        orderBy: 'priority_desc_id_desc',
      })
      return reply.send(success(result))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '查询需求任务失败'))
    }
  })
  server.get('/need-task/:id', async (req, reply) => {
    const parsed = idParamSchema.safeParse(req.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
    try {
      const row = await rawById('zhs_agent_need_task', parsed.data.id)
      if (!row) return reply.status(404).send(error(404, '需求任务不存在'))
      // P1 安全修复(2026-08-02):IDOR 防护,非本人记录禁止访问(管理员 roleId >= 1 豁免)
      const isAdmin = (req.jwtPayload?.roleId ?? 0) >= 1
      if (!isAdmin && row['user_id'] !== req.userId) {
        return reply.status(403).send(error(403, '无权访问他人记录'))
      }
      return reply.send(success(row))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '查询需求任务失败'))
    }
  })
  server.post('/need-task', async (req, reply) => {
    try {
      // P1 安全修复(2026-08-02):Zod schema strip 非白名单字段 + 强制 user_id 防欺骗
      const body = needTaskCreateSchema.parse(req.body)
      body.user_id = req.userId
      if (body.status === undefined) body.status = 0
      const row = await rawInsert('zhs_agent_need_task', needTaskCols, body, reply)
      if (!row) return
      return reply.status(201).send(success(row))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '创建需求任务失败'))
    }
  })
  server.put('/need-task/:id', async (req, reply) => {
    const parsed = idParamSchema.safeParse(req.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
    const bodyParsed = needTaskCreateSchema.safeParse(req.body ?? {})
    if (!bodyParsed.success) {
      return reply.status(400).send(error(400, '参数校验失败'))
    }
    try {
      // P1 安全修复(2026-08-02):IDOR 防护,更新前校验 ownership
      const existing = await rawById('zhs_agent_need_task', parsed.data.id)
      if (!existing) return reply.status(404).send(error(404, '需求任务不存在'))
      const isAdmin = (req.jwtPayload?.roleId ?? 0) >= 1
      if (!isAdmin && existing['user_id'] !== req.userId) {
        return reply.status(403).send(error(403, '无权操作他人记录'))
      }
      const row = await rawUpdate(
        'zhs_agent_need_task',
        needTaskCols,
        parsed.data.id,
        bodyParsed.data,
      )
      // updated 由库侧 RETURNING 派生(守门 134):旧形态无条件回 true,零命中与真改一行同形。
      return reply.send(
        success(row ? { ...row, updated: true } : { id: parsed.data.id, updated: false }),
      )
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '更新需求任务失败'))
    }
  })
  server.delete('/need-task/:id', async (req, reply) => {
    const parsed = idParamSchema.safeParse(req.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
    try {
      // P1 安全修复(2026-08-02):IDOR 防护,删除前校验 ownership
      const existing = await rawById('zhs_agent_need_task', parsed.data.id)
      if (!existing) return reply.status(404).send(error(404, '需求任务不存在'))
      const isAdmin = (req.jwtPayload?.roleId ?? 0) >= 1
      if (!isAdmin && existing['user_id'] !== req.userId) {
        return reply.status(403).send(error(403, '无权操作他人记录'))
      }
      const removed = await rawDelete('zhs_agent_need_task', parsed.data.id)
      return reply.send(success({ id: parsed.data.id, deleted: removed.length > 0 }))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '删除需求任务失败'))
    }
  })

  // -------------------------------------------------------------------------
  // agent_upload — Agent 资源上传管理（表 agent_upload，尚未迁移为 Drizzle schema）
  // 旧逻辑：删除为软删除（status=0），列表仅返回 status=1
  // -------------------------------------------------------------------------
  const uploadCols = [
    'user_id',
    'user_name',
    'agent_id',
    'agent_name',
    'file_name',
    'file_url',
    'file_type',
    'file_size',
    'mime_type',
    'ext',
    'biz_type',
    'status',
  ]
  const uploadCreateSchema = buildInsertSchema(uploadCols)
  server.get('/upload/list', async (req, reply) => {
    const q = req.query as {
      page?: string
      pageSize?: string
      agent_id?: string
      biz_type?: string
      file_type?: string
      user_id?: string
    }
    const { page, pageSize } = parsePaging(q)
    const conds: SQL[] = [sql`"status" = '1'`]
    if (q.agent_id) conds.push(sql`"agent_id" = ${q.agent_id}`)
    if (q.biz_type) conds.push(sql`"biz_type" = ${q.biz_type}`)
    if (q.file_type) conds.push(sql`"file_type" = ${q.file_type}`)
    // 2026-10-31 安全强化第 14 批:与 /usedetail/list 的 Bug 7 同型 —— 此前 user_id 直接
    // 进条件,任何登录用户传别人的 user_id 就能列出他人上传记录(file_url/文件名/归属)。
    // 非 admin 强制按承载层主体过滤,忽略传入值(admin 才可指定)。
    const isAdminUpload = (req.jwtPayload?.roleId ?? 0) >= 1
    const effectiveUploadUserId = isAdminUpload ? (q.user_id ?? req.userId) : req.userId
    if (effectiveUploadUserId) conds.push(sql`"user_id" = ${effectiveUploadUserId}`)
    try {
      const result = await rawList('agent_upload', { page, pageSize, conds })
      return reply.send(success(result))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '查询上传记录失败'))
    }
  })
  server.get('/usedetail/list', async (req, reply) => {
    const q = req.query as {
      page?: string
      pageSize?: string
      user_id?: string
      agent_id?: string
      biz_type?: string
    }
    const { page, pageSize } = parsePaging(q)
    const conds: SQL[] = []
    // Bug 7 IDOR 防护(2026-09-01 补实现):非 admin 强制按 req.userId 过滤,
    // 忽略传入 user_id(防横向越权);admin 可传 user_id 按指定过滤(特权放行)
    const isAdmin = (req.jwtPayload?.roleId ?? 0) >= 1
    const effectiveUserId = isAdmin ? (q.user_id ?? req.userId) : req.userId
    if (effectiveUserId) conds.push(sql`"user_id" = ${effectiveUserId}`)
    if (q.agent_id) conds.push(sql`"agent_id" = ${q.agent_id}`)
    if (q.biz_type) conds.push(sql`"biz_type" = ${q.biz_type}`)
    try {
      const result = await rawList('zhs_agent_use_detail', {
        page,
        pageSize,
        conds,
        orderBy: 'id_desc',
      })
      return reply.send(success(result))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '查询使用明细失败'))
    }
  })
  server.get('/upload/:id', async (req, reply) => {
    const parsed = idParamSchema.safeParse(req.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
    try {
      const row = await rawById('agent_upload', parsed.data.id)
      if (!row) return reply.status(404).send(error(404, '上传记录不存在'))
      // P1 安全修复(2026-08-02):IDOR 防护,非本人记录禁止访问(管理员 roleId >= 1 豁免)
      const isAdmin = (req.jwtPayload?.roleId ?? 0) >= 1
      if (!isAdmin && row['user_id'] !== req.userId) {
        return reply.status(403).send(error(403, '无权访问他人记录'))
      }
      return reply.send(success(row))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '查询上传记录失败'))
    }
  })
  server.post('/upload', async (req, reply) => {
    try {
      // P1 安全修复(2026-08-02):Zod schema strip 非白名单字段 + 强制 user_id 防欺骗
      const body = uploadCreateSchema.parse(req.body)
      body.user_id = req.userId
      if (body.status === undefined) body.status = '1'
      const row = await rawInsert('agent_upload', uploadCols, body, reply)
      if (!row) return
      return reply.status(201).send(success(row))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '创建上传记录失败'))
    }
  })
  server.put('/upload/:id', async (req, reply) => {
    const parsed = idParamSchema.safeParse(req.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
    const bodyParsed = uploadCreateSchema.safeParse(req.body ?? {})
    if (!bodyParsed.success) {
      return reply.status(400).send(error(400, '参数校验失败'))
    }
    try {
      // P1 安全修复(2026-08-02):IDOR 防护,更新前校验 ownership
      const existing = await rawById('agent_upload', parsed.data.id)
      if (!existing) return reply.status(404).send(error(404, '上传记录不存在'))
      const isAdmin = (req.jwtPayload?.roleId ?? 0) >= 1
      if (!isAdmin && existing['user_id'] !== req.userId) {
        return reply.status(403).send(error(403, '无权操作他人记录'))
      }
      const row = await rawUpdate('agent_upload', uploadCols, parsed.data.id, bodyParsed.data)
      // updated 由库侧 RETURNING 派生(守门 134):旧形态无条件回 true,零命中与真改一行同形。
      return reply.send(
        success(row ? { ...row, updated: true } : { id: parsed.data.id, updated: false }),
      )
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '更新上传记录失败'))
    }
  })
  server.delete('/upload/:id', async (req, reply) => {
    const parsed = idParamSchema.safeParse(req.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
    try {
      // P1 安全修复(2026-08-02):IDOR 防护,删除前校验 ownership
      const existing = await rawById('agent_upload', parsed.data.id)
      if (!existing) return reply.status(404).send(error(404, '上传记录不存在'))
      const isAdmin = (req.jwtPayload?.roleId ?? 0) >= 1
      if (!isAdmin && existing['user_id'] !== req.userId) {
        return reply.status(403).send(error(403, '无权操作他人记录'))
      }
      // 软删除：status=0（与旧架构一致）
      const removed = (await db.execute(
        sql`UPDATE ${sql.raw('"agent_upload"')} SET "status" = 0 WHERE "id"::text = ${parsed.data.id} RETURNING id`,
      )) as Record<string, unknown>[]
      return reply.send(success({ id: parsed.data.id, deleted: removed.length > 0 }))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '删除上传记录失败'))
    }
  })

  // -------------------------------------------------------------------------
  // 智能体商业化（购买/续费/提现）
  // -------------------------------------------------------------------------

  const agentBuySchema = z.object({
    agentId: z.uuid(),
    userId: z.uuid(),
    // F-135:价格只能由服务端 agents 配置决定,客户端传价一律忽略
    duration: z.number().int().min(1).max(MAX_AGENT_DURATION_DAYS), // 购买时长（天）
    paymentMethod: z.string().max(32).optional(),
  })

  // 创建购买订单
  server.post('/buy/create', async (request, reply) => {
    if (rejectsClientPrice(request.body)) {
      return reply.code(400).send(CLIENT_PRICE_REJECTED)
    }
    const body = agentBuySchema.parse(request.body)
    // P0 安全修复:禁止用其他用户 ID 创建订单(IDOR)
    if (body.userId !== request.userId) {
      return reply.code(403).send({ code: 403, message: '无权为其他用户创建订单', data: null })
    }
    // VIP 权限校验:VIP 专享智能体仅 VIP 用户可购买（对齐旧架构 group==1 && is_vip==0 拒绝）
    const permission = await calculateAgentPermission(body.agentId, body.userId)
    if (!permission.hasPermission) {
      return reply
        .code(403)
        .send({ code: 403, message: permission.reason ?? '无权购买', data: null })
    }
    const priceCents = await resolveAgentPriceCents(body.agentId)
    if (priceCents === null) {
      return reply.code(404).send({ code: 404, message: '智能体不存在', data: null })
    }
    const expiresAt = new Date(Date.now() + body.duration * 86400000)
    const [order] = await db
      .insert(zhsAgentBuy)
      .values({
        agentId: body.agentId,
        userId: body.userId,
        price: (priceCents / 100).toFixed(2),
        duration: body.duration,
        expiresAt,
        status: 'pending',
      })
      .returning()
    if (!order) {
      return reply.code(500).send({ code: 1, message: '创建订单失败', data: null })
    }
    // F-135/F-228:订单此刻是 pending(未支付),不得生成结算记录;
    // 结算在权威支付事件(扣币成功激活)后由 syncAgentBuyToSettlement 生成。
    return reply.code(201).send(order)
  })

  // 查询用户对指定智能体的访问权限（VIP 专享/免费/付费/已购买）
  server.get('/permission/:agentId', async (request, reply) => {
    const params = z.object({ agentId: z.string().min(1) }).parse(request.params)
    const query = z.object({ userId: z.uuid().optional() }).parse(request.query)
    // F-07 同族(2026-11-08):归属主体只取认证身份。此前 `request.userId ?? query.userId`
    // 是客户端可整写的身份回落 —— 登录态缺失时 `?userId=` 能决定"我看得到什么";
    // 现在显式 401,且指定他人一律 403(与 F-04/F-05 同口径)。
    const subjectId = request.userId
    if (!subjectId) return reply.status(401).send(error(401, '未授权'))
    if (query.userId && query.userId !== subjectId) {
      return reply.status(403).send(error(403, '无权查询他人的智能体权限'))
    }
    const permission = await calculateAgentPermission(params.agentId, subjectId)
    return { code: 0, message: 'ok', data: permission }
  })

  // 购买记录列表(管理员看所有;普通用户应通过自己的 userId 查询,由 requireAdmin 守门)
  server.get('/buy/list', { preHandler: requireAdmin }, async (request) => {
    const { userId, agentId, page, pageSize } = buyListQuery.parse(request.query)
    const offset = (page - 1) * pageSize
    const conditions: SQL[] = []
    if (userId) conditions.push(eq(zhsAgentBuy.userId, userId))
    if (agentId) conditions.push(eq(zhsAgentBuy.agentId, agentId))
    const where = conditions.length ? sql.join(conditions, sql` AND `) : sql`TRUE`
    const list = await db.select().from(zhsAgentBuy).where(where).limit(pageSize).offset(offset)
    const total = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(zhsAgentBuy)
      .where(where)
    return { list, total: total[0]?.count ?? 0, page, pageSize }
  })

  // 购买记录详情
  server.get('/buy/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params)
    const result = await db.select().from(zhsAgentBuy).where(eq(zhsAgentBuy.id, id)).limit(1)
    if (!result[0]) return reply.code(404).send({ error: '购买记录不存在' })
    // P1 安全修复(2026-08-02):IDOR 防护,非本人记录禁止访问(管理员 roleId >= 1 豁免)
    const isAdmin = (request.jwtPayload?.roleId ?? 0) >= 1
    if (!isAdmin && result[0].userId !== request.userId) {
      return reply.code(403).send({ code: 403, message: '无权访问他人购买记录', data: null })
    }
    return result[0]
  })

  // 续费
  server.post('/developer/renew', async (request, reply) => {
    if (rejectsClientPrice(request.body)) {
      return reply.code(400).send(CLIENT_PRICE_REJECTED)
    }
    const { agentId, userId, duration } = renewBody.parse(request.body)
    // P0 安全修复:禁止为其他用户续费(IDOR)
    if (userId !== request.userId) {
      return reply.code(403).send({ code: 403, message: '无权为其他用户续费', data: null })
    }
    const existing = await db
      .select()
      .from(zhsAgentBuy)
      .where(
        sql`${zhsAgentBuy.agentId} = ${agentId} AND ${zhsAgentBuy.userId} = ${userId} AND ${zhsAgentBuy.status} = 'active'`,
      )
      .limit(1)
    const existingRow = existing[0]
    if (!existingRow) return reply.code(404).send({ error: '无有效订阅记录' })
    const priceCents = await resolveAgentPriceCents(agentId)
    if (priceCents === null) {
      return reply.code(404).send({ code: 404, message: '智能体不存在', data: null })
    }
    // F-136:原实现收到请求就直接延长 expiresAt —— 等于免费续期。
    // 改为生成待支付续费订单(服务端定价),由支付成功事件激活后再延长权益。
    const baseMs = Math.max(existingRow.expiresAt?.getTime() ?? Date.now(), Date.now())
    const [renewal] = await db
      .insert(zhsAgentBuy)
      .values({
        agentId,
        userId,
        price: (priceCents / 100).toFixed(2),
        duration,
        expiresAt: new Date(baseMs + duration * 86400000),
        status: 'pending',
      })
      .returning()
    if (!renewal) {
      return reply.code(500).send({ code: 1, message: '创建续费订单失败', data: null })
    }
    return reply.code(201).send(renewal)
  })

  // 提现明细列表(管理员看所有;由 requireAdmin 守门)
  server.get('/withdrawal/list', { preHandler: requireAdmin }, async (request) => {
    const { userId, page, pageSize } = withdrawalListQuery.parse(request.query)
    const offset = (page - 1) * pageSize
    const conditions: SQL[] = []
    if (userId) conditions.push(eq(zhsAgentWithdrawalDetail.userId, userId))
    const where = conditions.length ? sql.join(conditions, sql` AND `) : sql`TRUE`
    const list = await db
      .select()
      .from(zhsAgentWithdrawalDetail)
      .where(where)
      .limit(pageSize)
      .offset(offset)
    const total = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(zhsAgentWithdrawalDetail)
      .where(where)
    return { list, total: total[0]?.count ?? 0, page, pageSize }
  })

  // 提现明细统计(支持不传 userId 查所有,属管理员能力,由 requireAdmin 守门)
  server.get('/withdrawal/summary', { preHandler: requireAdmin }, async (request) => {
    const { userId } = optionalUserIdQuery.parse(request.query)
    const result = await db
      .select({
        totalAmount: sql<number>`COALESCE(SUM(${zhsAgentWithdrawalDetail.amount}::numeric), 0)::float8`,
        totalCount: sql<number>`count(*)::int`,
        pendingCount: sql<number>`count(*) FILTER (WHERE ${zhsAgentWithdrawalDetail.status} = 'pending')::int`,
        completedCount: sql<number>`count(*) FILTER (WHERE ${zhsAgentWithdrawalDetail.status} = 'completed')::int`,
      })
      .from(zhsAgentWithdrawalDetail)
      .where(
        userId
          ? and(
              eq(zhsAgentWithdrawalDetail.userId, userId),
              notInternalUserSql(zhsAgentWithdrawalDetail.userId),
            )
          : notInternalUserSql(zhsAgentWithdrawalDetail.userId),
      )
    return result[0] ?? { totalAmount: 0, totalCount: 0, pendingCount: 0, completedCount: 0 }
  })

  // 创建提现申请
  const withdrawalCreateSchema = z.object({
    userId: z.uuid(),
    agentId: z.uuid().optional(),
    amount: z.number().min(0.01).max(100000),
    type: z.number().int().min(1).max(3),
    outBillNo: z.string().max(255).optional(),
    orderIds: z.string().optional(),
    bankInfo: z.string().optional(),
  })
  server.post('/withdrawal/create', async (request, reply) => {
    // 2026-10-31 安全强化第 10 批 R10：**下线该创建端点**。
    //
    // 它是一张没有资金侧对应的孤岛：`zhs_agent_withdrawal_detail` 全仓只有本文件读写，
    // 没有任何代理商余额表 / 冻结 / 扣减链路（grep agentBalance / commissionBalance 零命中）。
    // 也就是说这张单子既不校验可提现余额、也不冻结任何资金 —— 提交即"凭空生成待审提现单"，
    // 上限 10 万，安全性完全押在"审批人不会误批"上。此前只有 IDOR 闸 + step-up，
    // 挡得住"替别人提"，挡不住"给自己凭空提"。
    //
    // 无产品链路可破坏：`packages/api-client` 的 createAgentWithdrawal 封装零调用点
    // （实测 grep），已随本端点下线一并移除，从未接过 UI。
    //
    // 保留 410 而非 404：调用方拿到明确语义（能力已移除），而不是"路由不存在"的迷雾。
    // 正规通道 = POST /api/zhihui-value/withdraw（applyWithdrawal 在事务内原子执行
    // token -= amount / frozen += amount / INSERT withdrawal_flows，资金链路完整）。
    void withdrawalCreateSchema
    request.log.warn(
      { userId: request.userId, body: request.body },
      'agent-ext/withdrawal/create 已下线（无资金侧校验），请求被拒',
    )
    return reply.code(410).send({
      code: 410,
      message:
        '该提现入口已下线：它不校验可提现余额、也不冻结资金。请使用 POST /api/zhihui-value/withdraw（资金在事务内原子扣减与冻结）。',
      data: null,
    })
  })

  // 提现明细详情
  server.get('/withdrawal/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params)
    const rows = await db
      .select()
      .from(zhsAgentWithdrawalDetail)
      .where(eq(zhsAgentWithdrawalDetail.id, id))
      .limit(1)
    if (!rows[0]) return reply.code(404).send({ error: '提现记录不存在' })
    // P1 安全修复(2026-08-02):IDOR 防护,非本人记录禁止访问(管理员 roleId >= 1 豁免)
    const isAdmin = (request.jwtPayload?.roleId ?? 0) >= 1
    if (!isAdmin && rows[0].userId !== request.userId) {
      return reply.code(403).send({ code: 403, message: '无权访问他人提现记录', data: null })
    }
    return rows[0]
  })

  // 更新提现明细
  //
  // 2026-10-31 安全强化第 10 批 R10：**amount / type 在创建后不可改**。
  //
  // 此前 owner 可 `PUT /withdrawal/:id` 把待审单的金额从 1 元改成 10 万（或改 type），
  // 而审批人看到的正是改后的行 —— 等于让申请人自己决定打款金额。金额只应在创建时
  // 由服务端按余额定死；要改就撤销重提（重新走一次余额校验）。
  // bankInfo（收款账户）仍允许本人更正：它不改变金额，改错账户本来就是常见需求。
  const withdrawalUpdateSchema = z.object({
    // amount / type 刻意不在此列（不是"暂时注释掉"，是结构性移除）
    bankInfo: z.string().optional(),
  })
  server.put('/withdrawal/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params)
    const body = withdrawalUpdateSchema.parse(request.body)
    // P0 安全修复(2026-08-02):IDOR 防护,更新前校验 ownership(管理员 roleId >= 1 豁免)
    const existing = await db
      .select({ userId: zhsAgentWithdrawalDetail.userId })
      .from(zhsAgentWithdrawalDetail)
      .where(eq(zhsAgentWithdrawalDetail.id, id))
      .limit(1)
    if (!existing[0]) return reply.code(404).send({ error: '提现记录不存在' })
    const isAdmin = (request.jwtPayload?.roleId ?? 0) >= 1
    if (!isAdmin && existing[0].userId !== request.userId) {
      return reply.code(403).send({ code: 403, message: '无权操作他人提现记录', data: null })
    }
    const [row] = await db
      .update(zhsAgentWithdrawalDetail)
      .set({
        // amount / type 结构性不可改（见上面 schema 注释）
        ...(body.bankInfo !== undefined && { bankInfo: body.bankInfo }),
        updatedAt: new Date(),
      })
      .where(eq(zhsAgentWithdrawalDetail.id, id))
      .returning()
    if (!row) return reply.code(404).send({ error: '提现记录不存在' })
    return row
  })

  // 删除提现明细(仅 pending 可删)
  server.delete('/withdrawal/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params)
    const rows = await db
      .select()
      .from(zhsAgentWithdrawalDetail)
      .where(eq(zhsAgentWithdrawalDetail.id, id))
      .limit(1)
    if (!rows[0]) return reply.code(404).send({ error: '提现记录不存在' })
    // P1 安全修复(2026-08-02):IDOR 防护,非本人记录禁止删除(管理员 roleId >= 1 豁免)
    const isAdmin = (request.jwtPayload?.roleId ?? 0) >= 1
    if (!isAdmin && rows[0].userId !== request.userId) {
      return reply.code(403).send({ code: 403, message: '无权删除他人提现记录', data: null })
    }
    if (rows[0].status !== 'pending') {
      return reply.code(400).send({ error: '仅待审核状态可删除' })
    }
    await db.delete(zhsAgentWithdrawalDetail).where(eq(zhsAgentWithdrawalDetail.id, id))
    return { id, message: '已删除' }
  })

  // 审核提现申请(status: approved/rejected) — 仅管理员
  const withdrawalReviewSchema = z.object({
    status: z.enum(['approved', 'rejected']),
    rejectReason: z.string().optional(),
  })
  server.post('/withdrawal/:id/review', { preHandler: requireAdmin }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params)
    const body = withdrawalReviewSchema.parse(request.body)
    // 2026-11-01 安全强化:`reviewer` 此前住在请求体(`reviewer: z.uuid()`),也就是
    // "谁批准了这笔试款"这条**审计主体**由客户端自报 —— 任何管理员都能把别人的 id 盖上去,
    // 事后无从追责。AGENTS §5「身份不得住客户端可整写字段」在这一格的形状就是:
    // 主体只从承载层取(requireAdmin 里 authenticate 已写入 request.userId)。
    // 键从 schema 里删掉而不是"收下但忽略":本仓记过"可传而忽略 = 没修"那一型
    // (见 apps/ai-service/tests/test_rules_authz.py 的结构用例),而且 zod 默认剥未知键,
    // 老客户端继续传 reviewer 也不会 400 —— 只是那个值不再进库。
    const reviewer = request.userId
    if (!reviewer) return reply.code(401).send({ error: '未登录' })
    const rows = await db
      .select()
      .from(zhsAgentWithdrawalDetail)
      .where(eq(zhsAgentWithdrawalDetail.id, id))
      .limit(1)
    if (!rows[0]) return reply.code(404).send({ error: '提现记录不存在' })
    if (rows[0].status !== 'pending') {
      return reply.code(400).send({ error: '仅待审核状态可审核' })
    }
    const [row] = await db
      .update(zhsAgentWithdrawalDetail)
      .set({
        status: body.status,
        reviewer,
        reviewedAt: new Date(),
        ...(body.status === 'rejected' && body.rejectReason && { rejectReason: body.rejectReason }),
        updatedAt: new Date(),
      })
      .where(eq(zhsAgentWithdrawalDetail.id, id))
      .returning()
    return row
  })

  // 处理提现申请(status: processing/completed/failed) — 仅管理员
  const withdrawalProcessSchema = z.object({
    status: z.enum(['processing', 'completed', 'failed']),
    rejectReason: z.string().optional(),
  })
  server.post('/withdrawal/:id/process', { preHandler: requireAdmin }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params)
    const body = withdrawalProcessSchema.parse(request.body)
    const rows = await db
      .select()
      .from(zhsAgentWithdrawalDetail)
      .where(eq(zhsAgentWithdrawalDetail.id, id))
      .limit(1)
    if (!rows[0]) return reply.code(404).send({ error: '提现记录不存在' })
    if (!['approved', 'processing'].includes(rows[0].status)) {
      return reply.code(400).send({ error: '仅已审核或处理中状态可处理' })
    }
    const [row] = await db
      .update(zhsAgentWithdrawalDetail)
      .set({
        status: body.status,
        processedAt: new Date(),
        ...(body.status === 'failed' && body.rejectReason && { rejectReason: body.rejectReason }),
        updatedAt: new Date(),
      })
      .where(eq(zhsAgentWithdrawalDetail.id, id))
      .returning()
    return row
  })

  // 批量删除提现明细(仅 pending 可删)
  const withdrawalBatchDeleteSchema = z.object({
    ids: z.array(z.uuid()).min(1).max(100),
  })
  server.post('/withdrawal/batch-delete', async (request) => {
    const { ids } = withdrawalBatchDeleteSchema.parse(request.body)
    // P1 安全修复(2026-08-02):IDOR 防护,非管理员仅删本人 pending 记录(管理员可删任意 pending)
    const isAdmin = (request.jwtPayload?.roleId ?? 0) >= 1
    const idList = sql.join(
      ids.map((id) => sql`${id}::uuid`),
      sql`,`,
    )
    const whereSql = isAdmin
      ? sql`${zhsAgentWithdrawalDetail.id} IN (${idList}) AND ${zhsAgentWithdrawalDetail.status} = 'pending'`
      : sql`${zhsAgentWithdrawalDetail.id} IN (${idList}) AND ${zhsAgentWithdrawalDetail.status} = 'pending' AND ${zhsAgentWithdrawalDetail.userId} = ${request.userId}`
    const result = await db
      .delete(zhsAgentWithdrawalDetail)
      .where(whereSql)
      .returning({ id: zhsAgentWithdrawalDetail.id })
    return { deletedCount: result.length, deletedIds: result.map((r) => r.id) }
  })

  // 提现统计概览(支持不传 userId 查所有,属管理员能力,由 requireAdmin 守门)
  server.get('/withdrawal/stats/overview', { preHandler: requireAdmin }, async (request) => {
    const { userId } = optionalUserIdQuery.parse(request.query)
    const where = userId
      ? and(
          eq(zhsAgentWithdrawalDetail.userId, userId),
          notInternalUserSql(zhsAgentWithdrawalDetail.userId),
        )
      : notInternalUserSql(zhsAgentWithdrawalDetail.userId)
    const result = await db
      .select({
        totalCount: sql<number>`count(*)::int`,
        pendingCount: sql<number>`count(*) FILTER (WHERE ${zhsAgentWithdrawalDetail.status} = 'pending')::int`,
        approvedCount: sql<number>`count(*) FILTER (WHERE ${zhsAgentWithdrawalDetail.status} = 'approved')::int`,
        processingCount: sql<number>`count(*) FILTER (WHERE ${zhsAgentWithdrawalDetail.status} = 'processing')::int`,
        completedCount: sql<number>`count(*) FILTER (WHERE ${zhsAgentWithdrawalDetail.status} = 'completed')::int`,
        failedCount: sql<number>`count(*) FILTER (WHERE ${zhsAgentWithdrawalDetail.status} = 'failed')::int`,
        rejectedCount: sql<number>`count(*) FILTER (WHERE ${zhsAgentWithdrawalDetail.status} = 'rejected')::int`,
        totalAmount: sql<number>`COALESCE(SUM(${zhsAgentWithdrawalDetail.amount}::numeric), 0)::float8`,
        completedAmount: sql<number>`COALESCE(SUM(${zhsAgentWithdrawalDetail.amount}::numeric) FILTER (WHERE ${zhsAgentWithdrawalDetail.status} = 'completed'), 0)::float8`,
        pendingAmount: sql<number>`COALESCE(SUM(${zhsAgentWithdrawalDetail.amount}::numeric) FILTER (WHERE ${zhsAgentWithdrawalDetail.status} = 'pending'), 0)::float8`,
      })
      .from(zhsAgentWithdrawalDetail)
      .where(where)
    return (
      result[0] ?? {
        totalCount: 0,
        pendingCount: 0,
        approvedCount: 0,
        processingCount: 0,
        completedCount: 0,
        failedCount: 0,
        rejectedCount: 0,
        totalAmount: 0,
        completedAmount: 0,
        pendingAmount: 0,
      }
    )
  })

  // -------------------------------------------------------------------------
  // agent_buy 扩展端点（raw SQL 操作 zhs_agent_buy 表）
  // -------------------------------------------------------------------------
  const buyCols = [
    'agent_id',
    'user_id',
    'price',
    'duration',
    'expires_at',
    'status',
    'payment_method',
    'payment_id',
  ]
  const buyUpdateSchema = buildInsertSchema(buyCols)

  /**
   * 购买统计摘要(支持不传 userId 查所有,属管理员能力,由 requireAdmin 守门)。
   * @query userId, agentId 可选过滤条件
   * @returns { total_count, total_amount, active_count, pending_count, expired_count, cancelled_count }
   */
  server.get('/buy/stats/summary', { preHandler: requireAdmin }, async (request, reply) => {
    const { userId, agentId } = optionalUserIdAgentIdQuery.parse(request.query)
    try {
      const conds: SQL[] = [notInternalUserSql(sql`"user_id"`)]
      if (userId) conds.push(sql`"user_id" = ${userId}`)
      if (agentId) conds.push(sql`"agent_id" = ${agentId}`)
      const where = conds.length > 0 ? sql`WHERE ${sql.join(conds, sql` AND `)}` : sql``
      const rows = await db.execute(
        sql`SELECT
          count(*)::int AS total_count,
          COALESCE(SUM("price"::numeric), 0)::float8 AS total_amount,
          count(*) FILTER (WHERE "status" = 'active')::int AS active_count,
          count(*) FILTER (WHERE "status" = 'pending')::int AS pending_count,
          count(*) FILTER (WHERE "status" = 'expired')::int AS expired_count,
          count(*) FILTER (WHERE "status" = 'cancelled')::int AS cancelled_count
        FROM ${sql.raw('"zhs_agent_buy"')} ${where}`,
      )
      const row = (rows as Record<string, unknown>[])[0]
      return reply.send(success(row ?? {}))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询购买统计失败'))
    }
  })

  /**
   * 生成订单号。
   * @query agentId, userId 可选关联信息
   * @returns { orderNo, generatedAt }
   */
  server.get('/buy/order/generate', async (request, reply) => {
    const { agentId, userId } = optionalAgentIdUserIdQuery.parse(request.query)
    const now = new Date()
    // 2026-07-21 安全审计加固:用 CSPRNG 替换 Math.random 生成订单号
    // 风险:Math.random 可预测 → 攻击者可枚举其他用户订单号 → 订单查询/支付绕过
    const orderNo = generateOrderNumber('BUY')
    return reply.send(success({ orderNo, generatedAt: now, agentId, userId }))
  })

  /**
   * 校验订单。
   * @body { orderNo?, id? } 至少提供一个
   * @returns { valid, order }
   */
  server.post('/buy/order/validate', async (request, reply) => {
    const { orderNo, id } = validateOrderBody.parse(request.body)
    if (!orderNo && !id) return reply.status(400).send(error(400, '需要提供 orderNo 或 id'))
    try {
      let row: Record<string, unknown> | undefined
      if (id) {
        row = await rawById('zhs_agent_buy', id)
      }
      if (!row && orderNo) {
        const rows = await db.execute(
          sql`SELECT ${sql.raw(readProjection('zhs_agent_buy'))} FROM ${sql.raw('"zhs_agent_buy"')} WHERE "payment_id" = ${orderNo} LIMIT 1`,
        )
        row = (rows as Record<string, unknown>[])[0]
      }
      if (!row) return reply.status(404).send(error(404, '订单不存在'))
      const status = row['status'] as string | undefined
      const valid = status === 'active' || status === 'pending'
      return reply.send(success({ valid, order: row }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '校验订单失败'))
    }
  })

  /**
   * 更新购买记录。
   * @params id 购买记录 ID
   * @body 可更新字段: agent_id, user_id, price, duration, expires_at, status, payment_method, payment_id
   * @returns 更新后的记录
   */
  server.put('/buy/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
    const bodyParsed = buyUpdateSchema.safeParse(request.body ?? {})
    if (!bodyParsed.success) {
      return reply.status(400).send(error(400, '参数校验失败'))
    }
    try {
      const row = await rawUpdate('zhs_agent_buy', buyCols, parsed.data.id, bodyParsed.data)
      if (!row) return reply.status(404).send(error(404, '购买记录不存在或无可更新字段'))
      return reply.send(success(row))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '更新购买记录失败'))
    }
  })

  /**
   * 删除购买记录。
   * @params id 购买记录 ID
   * @returns { id, deleted }
   */
  server.delete('/buy/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
    try {
      const existing = await rawById('zhs_agent_buy', parsed.data.id)
      if (!existing) return reply.status(404).send(error(404, '购买记录不存在'))
      const removed = await rawDelete('zhs_agent_buy', parsed.data.id)
      return reply.send(success({ id: parsed.data.id, deleted: removed.length > 0 }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '删除购买记录失败'))
    }
  })

  /**
   * 重新计算到期时间。
   * 基于 created_at + duration（天）重新计算 expires_at。
   * @params id 购买记录 ID
   * @returns { recalculated, expiresAt, order }
   */
  server.post(
    '/buy/:id/recalculate-expiration',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
      try {
        const row = await rawById('zhs_agent_buy', parsed.data.id)
        if (!row) return reply.status(404).send(error(404, '购买记录不存在'))
        const duration = Number(row['duration']) || 0
        const createdAtRaw = row['created_at']
        const createdAt =
          createdAtRaw instanceof Date ? createdAtRaw : new Date(String(createdAtRaw))
        const newExpiresAt = new Date(createdAt.getTime() + duration * 86400000)
        const rows = await db.execute(
          sql`UPDATE ${sql.raw('"zhs_agent_buy"')} SET "expires_at" = ${newExpiresAt}, "updated_at" = NOW() WHERE "id"::text = ${parsed.data.id} RETURNING *`,
        )
        const updated = (rows as Record<string, unknown>[])[0]
        return reply.send(success({ recalculated: true, expiresAt: newExpiresAt, order: updated }))
      } catch (e) {
        request.log.error(e)
        return reply.status(500).send(error(500, '重新计算到期时间失败'))
      }
    },
  )

  // -------------------------------------------------------------------------
  // Agent 规则 CRUD (Drizzle schema agent_rule)
  // -------------------------------------------------------------------------
  server.get('/rules/list', async (req, reply) => {
    const q = req.query as {
      page?: string
      pageSize?: string
      agentId?: string
      status?: string
      keyword?: string
    }
    const { page, pageSize } = parsePaging(q)
    const offset = (page - 1) * pageSize
    const conditions: SQL[] = []
    if (q.agentId) conditions.push(eq(agentRule.agentId, q.agentId))
    if (q.status !== undefined) conditions.push(eq(agentRule.status, Number(q.status)))
    if (q.keyword) conditions.push(sql`${agentRule.ruleName} ILIKE ${`%${q.keyword}%`}`)
    const where = conditions.length ? sql.join(conditions, sql` AND `) : sql`TRUE`
    try {
      const list = await db
        .select()
        .from(agentRule)
        .where(where)
        .orderBy(desc(agentRule.priority), desc(agentRule.createdAt))
        .limit(pageSize)
        .offset(offset)
      const totalRows = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(agentRule)
        .where(where)
      return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '查询规则列表失败'))
    }
  })

  server.get('/rules/by-agent/:agentId', async (req, reply) => {
    const parsed = z.object({ agentId: z.string().min(1) }).safeParse(req.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 agentId'))
    try {
      const records = await db
        .select()
        .from(agentRule)
        .where(eq(agentRule.agentId, parsed.data.agentId))
      return reply.send(success(records))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '按 Agent 查询规则失败'))
    }
  })

  server.get('/rules/:id', async (req, reply) => {
    const parsed = idParamSchema.safeParse(req.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
    if (!isUuidString(parsed.data.id)) return reply.status(404).send(error(404, '规则不存在'))
    try {
      const rows = await db
        .select()
        .from(agentRule)
        .where(eq(agentRule.id, parsed.data.id))
        .limit(1)
      if (!rows[0]) return reply.status(404).send(error(404, '规则不存在'))
      return reply.send(success(rows[0]))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '查询规则失败'))
    }
  })

  // 创建规则 — 仅管理员
  server.post('/rules', { preHandler: requireAdmin }, async (req, reply) => {
    const bodyParsed = createRuleSchema.safeParse(req.body)
    if (!bodyParsed.success) {
      return reply.status(400).send(error(400, '参数校验失败'))
    }
    try {
      const body = bodyParsed.data
      const [row] = await db
        .insert(agentRule)
        .values({
          agentId: body.agentId,
          ruleName: body.ruleName,
          ruleCode: body.ruleCode,
          ruleType: body.ruleType ?? 'text',
          priority: body.priority ?? 0,
          description: body.description ?? '',
          status: 1,
        })
        .returning()
      return reply.status(201).send(success(row))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '创建规则失败'))
    }
  })

  // 更新规则 — 仅管理员
  server.put('/rules/:id', { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = idParamSchema.safeParse(req.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
    if (!isUuidString(parsed.data.id)) return reply.status(400).send(error(400, 'id 格式不正确'))
    const bodyParsed = updateRuleSchema.safeParse(req.body ?? {})
    if (!bodyParsed.success) {
      return reply.status(400).send(error(400, '参数校验失败'))
    }
    try {
      const body = bodyParsed.data
      const sets: Record<string, unknown> = { updatedAt: new Date() }
      if (body.agentId !== undefined) sets.agentId = body.agentId
      if (body.ruleName !== undefined) sets.ruleName = body.ruleName
      if (body.ruleCode !== undefined) sets.ruleCode = body.ruleCode
      if (body.ruleType !== undefined) sets.ruleType = body.ruleType
      if (body.priority !== undefined) sets.priority = body.priority
      if (body.status !== undefined) sets.status = body.status
      if (body.description !== undefined) sets.description = body.description
      const [row] = await db
        .update(agentRule)
        .set(sets)
        .where(eq(agentRule.id, parsed.data.id))
        .returning()
      if (!row) return reply.status(404).send(error(404, '规则不存在'))
      return reply.send(success(row))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '更新规则失败'))
    }
  })

  // 删除规则 — 仅管理员
  server.delete('/rules/:id', { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = idParamSchema.safeParse(req.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
    if (!isUuidString(parsed.data.id)) return reply.status(400).send(error(400, 'id 格式不正确'))
    try {
      const removed = await db
        .delete(agentRule)
        .where(eq(agentRule.id, parsed.data.id))
        .returning({ id: agentRule.id })
      return reply.send(success({ id: parsed.data.id, deleted: removed.length > 0 }))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '删除规则失败'))
    }
  })

  // -------------------------------------------------------------------------
  // Agent 规则参数 CRUD (raw SQL, legacy 表 agent_rule_param)
  // -------------------------------------------------------------------------
  const ruleParamCols = [
    'agent_rule_id',
    'param_name',
    'param_code',
    'param_type',
    'param_value',
    'description',
    'status',
  ]
  const ruleParamCreateSchema = buildInsertSchema(ruleParamCols)
  server.get('/rule-params/list', async (req, reply) => {
    const q = req.query as {
      page?: string
      pageSize?: string
      agent_rule_id?: string
      status?: string
    }
    const { page, pageSize } = parsePaging(q)
    const conds: SQL[] = []
    if (q.agent_rule_id) conds.push(sql`"agent_rule_id" = ${q.agent_rule_id}`)
    if (q.status !== undefined) conds.push(sql`"status" = ${Number(q.status)}`)
    try {
      const result = await rawList('agent_rule_param', { page, pageSize, conds })
      return reply.send(success(result))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '查询规则参数失败'))
    }
  })
  server.get('/rule-params/:id', async (req, reply) => {
    const parsed = idParamSchema.safeParse(req.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
    try {
      const row = await rawById('agent_rule_param', parsed.data.id)
      if (!row) return reply.status(404).send(error(404, '规则参数不存在'))
      return reply.send(success(row))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '查询规则参数失败'))
    }
  })
  server.post('/rule-params', { preHandler: requireAdmin }, async (req, reply) => {
    const bodyParsed = ruleParamCreateSchema.safeParse(req.body ?? {})
    if (!bodyParsed.success) {
      return reply.status(400).send(error(400, '参数校验失败'))
    }
    try {
      const body = bodyParsed.data
      if (body.status === undefined) body.status = 1
      const row = await rawInsert('agent_rule_param', ruleParamCols, body, reply)
      if (!row) return
      return reply.status(201).send(success(row))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '创建规则参数失败'))
    }
  })
  server.put('/rule-params/:id', { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = idParamSchema.safeParse(req.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
    const bodyParsed = ruleParamCreateSchema.safeParse(req.body ?? {})
    if (!bodyParsed.success) {
      return reply.status(400).send(error(400, '参数校验失败'))
    }
    try {
      const row = await rawUpdate(
        'agent_rule_param',
        ruleParamCols,
        parsed.data.id,
        bodyParsed.data,
      )
      // updated 由库侧 RETURNING 派生(守门 134):旧形态无条件回 true,零命中与真改一行同形。
      return reply.send(
        success(row ? { ...row, updated: true } : { id: parsed.data.id, updated: false }),
      )
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '更新规则参数失败'))
    }
  })
  server.delete('/rule-params/:id', { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = idParamSchema.safeParse(req.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
    try {
      const removed = await rawDelete('agent_rule_param', parsed.data.id)
      return reply.send(success({ id: parsed.data.id, deleted: removed.length > 0 }))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '删除规则参数失败'))
    }
  })

  // -------------------------------------------------------------------------
  // Agent 热度统计 (Drizzle schema agent_heat_stats)
  // -------------------------------------------------------------------------
  server.get('/heat/list', async (req, reply) => {
    const q = req.query as {
      page?: string
      pageSize?: string
      agentId?: string
      dateStr?: string
    }
    // agentId 是可选筛选位,缺席时照常列全量;只在"给了值但不是 uuid"时拦,
    // 否则 Postgres 会对非 uuid 串抛 22P02 而这里会变成 500。
    if (q.agentId && !isUuidString(q.agentId))
      return reply.status(400).send(error(400, 'agentId 格式不正确'))
    const { page, pageSize } = parsePaging(q)
    const offset = (page - 1) * pageSize
    const conditions: SQL[] = []
    if (q.agentId) conditions.push(eq(agentHeatStats.agentId, q.agentId))
    if (q.dateStr) conditions.push(eq(agentHeatStats.dateStr, q.dateStr))
    const where = conditions.length ? sql.join(conditions, sql` AND `) : sql`TRUE`
    try {
      const list = await db
        .select()
        .from(agentHeatStats)
        .where(where)
        .orderBy(desc(agentHeatStats.createdAt))
        .limit(pageSize)
        .offset(offset)
      const totalRows = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(agentHeatStats)
        .where(where)
      return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '查询热度统计失败'))
    }
  })

  server.get('/heat/summary', async (req, reply) => {
    const { agentId } = req.query as { agentId: string }
    // 形状闸(2026-09-28 普查收口):下面这些 :id 最终会被喂进 uuid 列,非 uuid 字面量让 Postgres
    // 抛 22P02 invalid input syntax for type uuid,而未被兜住就是 500 —— 于是"这条不存在"与
    // "服务坏了"在响应上完全同形。判据只有一份(utils/uuid.ts 的 isUuidString),闸必须在进 SQL 之前。
    if (!isUuidString(agentId)) return reply.status(404).send(error(404, '记录不存在'))
    if (!agentId) return reply.status(400).send(error(400, '缺少 agentId 参数'))
    try {
      const totalRows = await db
        .select({ totalHits: sql<number>`COALESCE(SUM(${agentHeatStats.hitCount}), 0)::int` })
        .from(agentHeatStats)
        .where(eq(agentHeatStats.agentId, agentId))
      const now = new Date()
      const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000)
      const startDate = `${sevenDaysAgo.getFullYear()}-${padNumber(sevenDaysAgo.getMonth() + 1)}-${padNumber(sevenDaysAgo.getDate())}`
      const trendRows = await db
        .select({
          dateStr: agentHeatStats.dateStr,
          hitCount: sql<number>`COALESCE(SUM(${agentHeatStats.hitCount}), 0)::int`,
        })
        .from(agentHeatStats)
        .where(
          sql`${agentHeatStats.agentId} = ${agentId} AND ${agentHeatStats.dateStr} >= ${startDate}`,
        )
        .groupBy(agentHeatStats.dateStr)
        .orderBy(agentHeatStats.dateStr)
      return reply.send(
        success({
          agentId,
          totalHits: totalRows[0]?.totalHits ?? 0,
          trend: trendRows,
        }),
      )
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '查询热度汇总失败'))
    }
  })

  server.get('/heat/top', async (req, reply) => {
    try {
      const rows = await db
        .select({
          agentId: agentHeatStats.agentId,
          totalHits: sql<number>`COALESCE(SUM(${agentHeatStats.hitCount}), 0)::int`,
        })
        .from(agentHeatStats)
        .groupBy(agentHeatStats.agentId)
        .orderBy(sql`SUM(${agentHeatStats.hitCount}) DESC`)
        .limit(10)
      return reply.send(success(rows))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '查询热度排行失败'))
    }
  })

  // -------------------------------------------------------------------------
  // 开发者链接管理 (raw SQL, legacy 表 zhs_developer_link)
  // -------------------------------------------------------------------------
  const developerLinkCols = [
    'user_id',
    'user_name',
    'creator_id',
    'creator_name',
    'type',
    'count',
    'order_no',
    'expires_at',
    'status',
  ]
  const developerLinkCreateSchema = buildInsertSchema(developerLinkCols)
  server.get('/developer/list', async (req, reply) => {
    const q = req.query as {
      page?: string
      pageSize?: string
      user_id?: string
      status?: string
    }
    const { page, pageSize } = parsePaging(q)
    const conds: SQL[] = []
    // 归属(2026-11-01):`?user_id=` 是查询串,原先直接被拼进 WHERE ⇒ 任何人可列他人的绑定。
    // 非管理员**强制**只看自己(客户端那个键就此失效),管理员保留按 user_id 筛的运营能力。
    const scope = developerOwnerScope(req)
    if (scope) conds.push(scope)
    else if (q.user_id) conds.push(sql`"user_id" = ${q.user_id}`)
    if (q.status !== undefined) conds.push(sql`"status" = ${Number(q.status)}`)
    try {
      const result = await rawList('zhs_developer_link', { page, pageSize, conds })
      return reply.send(success(result))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '查询开发者链接失败'))
    }
  })
  server.get('/developer/:id', async (req, reply) => {
    const parsed = idParamSchema.safeParse(req.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
    try {
      const row = await rawById('zhs_developer_link', parsed.data.id, developerOwnerScope(req))
      if (!row) return reply.status(404).send(error(404, '开发者链接不存在'))
      return reply.send(success(row))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '查询开发者链接失败'))
    }
  })
  server.put('/developer/:id', async (req, reply) => {
    const parsed = idParamSchema.safeParse(req.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
    const bodyParsed = developerLinkCreateSchema.safeParse(req.body ?? {})
    if (!bodyParsed.success) {
      return reply.status(400).send(error(400, '参数校验失败'))
    }
    try {
      const row = await rawUpdate(
        'zhs_developer_link',
        developerLinkCols,
        parsed.data.id,
        bodyParsed.data,
        developerOwnerScope(req),
      )
      if (!row) return reply.status(404).send(error(404, '开发者链接不存在或无可更新字段'))
      return reply.send(success(row))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '更新开发者链接失败'))
    }
  })
  server.delete('/developer/:id', async (req, reply) => {
    const parsed = idParamSchema.safeParse(req.params)
    if (!parsed.success) return reply.status(400).send(error(400, '无效的 ID'))
    try {
      const scope = developerOwnerScope(req)
      const existing = await rawById('zhs_developer_link', parsed.data.id, scope)
      if (!existing) return reply.status(404).send(error(404, '开发者链接不存在'))
      const removed = await rawDelete('zhs_developer_link', parsed.data.id, scope)
      return reply.send(success({ deleted: removed.length > 0 }))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '删除开发者链接失败'))
    }
  })
  server.get('/developer/order/:orderNo', async (req, reply) => {
    const { orderNo } = req.params as { orderNo: string }
    try {
      const rows = await db.execute(
        sql`SELECT ${sql.raw(readProjection('zhs_developer_link'))} FROM ${sql.raw('"zhs_developer_link"')} WHERE "order_no" = ${orderNo} AND ${
          developerOwnerScope(req) ?? sql`true`
        } LIMIT 1`,
      )
      const row = (rows as Record<string, unknown>[])[0]
      if (!row) return reply.status(404).send(error(404, '开发者链接不存在'))
      return reply.send(success(row))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '查询开发者链接失败'))
    }
  })
  server.post('/developer', async (req, reply) => {
    const bodyParsed = developerLinkCreateSchema.safeParse(req.body ?? {})
    if (!bodyParsed.success) {
      return reply.status(400).send(error(400, '参数校验失败'))
    }
    try {
      // F-138 写归属(2026-11-08):developer_link 的 user_id/creator_id 一律取令牌主体。
      // 同文件的 /upload、/need-task 也在插入前无条件覆盖 user_id(管理员侧同样按本人落库),
      // 这里沿用同一口径;若采信 body,任意登录用户都能把绑定记录写到他人名下。
      const body: Record<string, unknown> = {
        ...bodyParsed.data,
        user_id: req.userId,
        creator_id: req.userId,
      }
      const type = Number(body.type ?? 0)
      const count = Math.max(1, Number(body.count ?? 1))
      // RP-23:到期时间按 Asia/Shanghai 日历累加(与计费周期唯一实现同源),
      // 宿主本地 setFullYear/setMonth 在非 +8 时区会把到期日拨偏一天/一小时。
      body.expires_at = calculateNextChargeTimeFrom(
        type === 1 ? 'year' : 'month',
        new Date(),
        count,
      )
      if (body.status === undefined) body.status = 1
      if (!body.order_no) {
        // 2026-07-21 安全审计加固:用 CSPRNG 替换 Math.random 生成开发者链接 order_no
        // 原实现 6 位数字熵 10^6 = 20 位,攻击者枚举其他开发者链接 → 订单查询/支付绕过
        body.order_no = generateOrderNumber('DEV')
      }
      const row = await rawInsert('zhs_developer_link', developerLinkCols, body, reply)
      if (!row) return
      return reply.status(201).send(success(row))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '创建开发者链接失败'))
    }
  })
  server.post('/developer/generate-order-no', async (_req, reply) => {
    // 2026-07-21 安全审计加固:用 CSPRNG 替换 Math.random 生成开发者订单号
    const orderNo = generateOrderNumber('DEV')
    return reply.send(success({ orderNo, generatedAt: new Date() }))
  })

  // -------------------------------------------------------------------------
  // 代理人设管理 (raw SQL, agents 表 agent_prompt 字段)
  // -------------------------------------------------------------------------
  server.get('/personality/:agentId', async (req, reply) => {
    const { agentId } = req.params as { agentId: string }
    try {
      const rows = await db.execute(
        sql`SELECT "agent_id", "agent_prompt", "user_id", "status" FROM ${sql.raw('"agents"')} WHERE "agent_id"::text = ${agentId} LIMIT 1`,
      )
      const row = (rows as Record<string, unknown>[])[0]
      if (!row) return reply.status(404).send(error(404, '智能体不存在'))
      // F-133:未发布智能体的人设属私有配置,仅属主/系统管理员可读;
      // 已发布的才对外公开(下游 mobile-chat / v1-public 以 system 使用)。
      // 非授权一律 404,不暴露该 agentId 是否存在。
      if (row['status'] !== 'published') {
        const owner = asOwnerId(row['user_id'])
        const privileged =
          owner !== null &&
          (owner === req.userId || isSystemAdmin(req, { includeInternalChannel: false }))
        if (!privileged) return reply.status(404).send(error(404, '智能体不存在'))
      }
      return reply.send(success({ agentId: row['agent_id'], personality: row['agent_prompt'] }))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '查询人设失败'))
    }
  })
  server.put('/personality/:agentId', async (req, reply) => {
    const { agentId } = req.params as { agentId: string }
    const bodyParsed = personalityUpdateSchema.safeParse(req.body)
    if (!bodyParsed.success) {
      return reply.status(400).send(error(400, '参数校验失败'))
    }
    const { personality } = bodyParsed.data
    try {
      // F-133 归属闸:与 GET 同口径 —— 非属主且非管理员一律 404,不暴露存在性。
      const ownerRows = await db.execute(
        sql`SELECT "agent_id", "user_id" FROM ${sql.raw('"agents"')} WHERE "agent_id"::text = ${agentId} LIMIT 1`,
      )
      const ownerRow = (ownerRows as Record<string, unknown>[])[0]
      if (!ownerRow) return reply.status(404).send(error(404, '智能体不存在'))
      const ownerId = ownerRow['user_id']
      const isOwner = typeof ownerId === 'string' && ownerId === req.userId
      const isAdmin = isSystemAdmin(req, { includeInternalChannel: false })
      if (!isOwner && !isAdmin) {
        return reply.status(404).send(error(404, '智能体不存在'))
      }
      // 管理面放行任意属主;普通用户把归属条件同时下推到 UPDATE,避免检查与写入之间的竞态。
      const ownership = isAdmin ? sql`` : sql` AND "user_id"::text = ${req.userId!}`
      const rows = await db.execute(
        sql`UPDATE ${sql.raw('"agents"')} SET "agent_prompt" = ${personality}, "updated_at" = NOW() WHERE "agent_id"::text = ${agentId}${ownership} RETURNING "agent_id", "agent_prompt"`,
      )
      const row = (rows as Record<string, unknown>[])[0]
      if (!row) return reply.status(404).send(error(404, '智能体不存在'))
      return reply.send(success({ agentId: row['agent_id'], personality: row['agent_prompt'] }))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '更新人设失败'))
    }
  })

  // -------------------------------------------------------------------------
  // 用户智能体上下文查询 (调用 context-manager-service.ts 现有方法)
  //   GET /agents/:agentId/context?limit=5
  //   注: service 现有 getConversationHistory 按 userUuid 查询,
  //       agentId 用于响应回显与未来扩展, 当前不参与数据库过滤。
  // -------------------------------------------------------------------------
  const contextAgentIdParam = z.object({ agentId: z.string().min(1) })
  const contextQuerySchema = z.object({
    limit: z.coerce.number().int().min(1).max(100).optional().default(5),
  })

  server.get('/agents/:agentId/context', { preHandler: requireAuth }, async (request, reply) => {
    const paramParsed = contextAgentIdParam.safeParse(request.params)
    if (!paramParsed.success) return reply.status(400).send(error(400, '无效的 agentId'))
    const queryParsed = contextQuerySchema.safeParse(request.query)
    if (!queryParsed.success) {
      return reply.status(400).send(error(400, queryParsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userUuid = request.userId
    if (!userUuid) return reply.status(401).send(error(401, '操作失败,请稍后重试'))
    try {
      const messages = await getConversationHistory({
        userUuid,
        limit: queryParsed.data.limit,
      })
      return reply.send(success({ agentId: paramParsed.data.agentId, messages }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询智能体上下文失败'))
    }
  })

  // -------------------------------------------------------------------------
  // Agent 规则关联 (Drizzle schema agent_rule_link) + 规则参数按 rule 查询
  // schema 字段: agent_rule_link { id, rule_id, target_type, target_id, created_at }
  //             target_type='agent' 时 target_id 即 agentId(uuid)
  // -------------------------------------------------------------------------
  const ruleLinkAgentIdParam = z.object({ agentId: z.uuid() })
  const ruleIdParam = z.object({ ruleId: z.uuid() })
  const createRuleLinkBody = z.object({
    ruleId: z.uuid(),
    targetType: z.string().max(32).optional().default('agent'),
    targetId: z.uuid().optional(),
  })

  /**
   * 创建 Agent 与 Rule 的关联。
   * @params agentId Agent ID(uuid),作为 target_id 默认值(target_type='agent')
   * @body { ruleId, targetType?, targetId? }
   * @鉴权 authenticate + requireAdmin
   */
  server.post(
    '/developer/:agentId/rule-links',
    { preHandler: requireAdmin },
    async (req, reply) => {
      const paramParsed = ruleLinkAgentIdParam.safeParse(req.params)
      if (!paramParsed.success) return reply.status(400).send(error(400, '无效的 agentId'))
      const bodyParsed = createRuleLinkBody.safeParse(req.body)
      if (!bodyParsed.success) {
        return reply.status(400).send(error(400, bodyParsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { ruleId, targetType, targetId } = bodyParsed.data
      try {
        const [row] = await db
          .insert(agentRuleLink)
          .values({
            ruleId,
            targetType,
            targetId: targetId ?? paramParsed.data.agentId,
          })
          .returning()
        return reply.status(201).send(success(row))
      } catch (e) {
        req.log.error(e)
        return reply.status(500).send(error(500, '创建规则关联失败'))
      }
    },
  )

  /**
   * 列出某 Agent 的所有 Rule 关联(含 Rule 基本信息)。
   * @params agentId Agent ID(uuid)
   * @query status?, type? 按 rule.status / rule.rule_type 筛选
   * @鉴权 authenticate
   */
  server.get('/developer/:agentId/rule-links', { preHandler: requireAuth }, async (req, reply) => {
    const paramParsed = ruleLinkAgentIdParam.safeParse(req.params)
    if (!paramParsed.success) return reply.status(400).send(error(400, '无效的 agentId'))
    const q = req.query as { status?: string; type?: string }
    const conds: SQL[] = [
      eq(agentRuleLink.targetType, 'agent'),
      eq(agentRuleLink.targetId, paramParsed.data.agentId),
    ]
    if (q.status !== undefined) conds.push(eq(agentRule.status, Number(q.status)))
    if (q.type) conds.push(eq(agentRule.ruleType, q.type))
    const where = sql.join(conds, sql` AND `)
    try {
      const rows = await db
        .select({ link: agentRuleLink, rule: agentRule })
        .from(agentRuleLink)
        .innerJoin(agentRule, eq(agentRuleLink.ruleId, agentRule.id))
        .where(where)
        .orderBy(desc(agentRule.priority), desc(agentRuleLink.createdAt))
      return reply.send(success(rows))
    } catch (e) {
      req.log.error(e)
      return reply.status(500).send(error(500, '查询规则关联失败'))
    }
  })

  /**
   * 查询某 Rule 的所有参数。
   * @params ruleId Rule ID(uuid)
   * @鉴权 authenticate
   */
  server.get(
    '/developer/rule-params/by-rule/:ruleId',
    { preHandler: requireAuth },
    async (req, reply) => {
      const paramParsed = ruleIdParam.safeParse(req.params)
      if (!paramParsed.success) return reply.status(400).send(error(400, '无效的 ruleId'))
      try {
        const rows = await db
          .select()
          .from(agentRuleParam)
          .where(eq(agentRuleParam.ruleId, paramParsed.data.ruleId))
          .orderBy(desc(agentRuleParam.sort), desc(agentRuleParam.createdAt))
        return reply.send(success(rows))
      } catch (e) {
        req.log.error(e)
        return reply.status(500).send(error(500, '查询规则参数失败'))
      }
    },
  )
}

export default plugin
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

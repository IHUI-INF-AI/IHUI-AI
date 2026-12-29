// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 用户侧 Agent 定时自动化路由(2026-09-07 立)。
 *
 * 路由前缀由主控注册为 /api/automations(文件内写相对路径):
 *   - POST /automations            创建
 *   - GET  /automations            列表(按当前用户过滤,updatedAt desc,limit/offset)
 *   - GET  /automations/:id        详情
 *   - PATCH /automations/:id       部分更新(name/prompt/rrule/scheduledAt/status)
 *   - DELETE /automations/:id      删除
 *   - POST /automations/:id/run-now 立即执行一次(复用调度器 executeAutomation;
 *     G-241 ①:先做行级 CAS 认领,已被执行体持有 ⇒ 409,不再重复起一次执行)
 *
 * 所有查询强制 where userId = req.userId 防越权。
 */
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import type { Redis } from 'ioredis'
import { z } from 'zod'
import { and, desc, eq, sql } from 'drizzle-orm'
import { db } from '../db/index.js'
import { userAutomations, chatConversations } from '@ihui/database'
import type { AutomationLastResult, AutomationTerminalReason } from '@ihui/database'
import { authenticate } from '../plugins/auth.js'
import {
  checkInternalServiceToken,
  hasInternalServiceToken,
} from '../plugins/internal-service-token.js'
import { success, error } from '../utils/response.js'
import {
  DEFAULT_SCHEDULE_TIMEZONE,
  parseNextRun,
  executeAutomation,
  claimAutomationRun,
} from '../services/agent-automation-scheduler.js'
import { GOAL_DEFAULT_MAX_RUNS, GOAL_MAX_RUNS_CAP } from '../services/automations/goal-loop.js'
import type { AutomationRepairService } from '../services/automation-repair-service.js'
import { buildRepairService } from '../services/automation-repair-service.js'
import { describeScanItemKeyIssue } from '../services/automations/scan-item-key.js'

// =============================================================================
// Zod schemas
// =============================================================================

const uuidParamSchema = z.object({ id: z.uuid({ error: '无效的 ID' }) })

const rruleSchema = z
  .string()
  .min(1)
  .max(500)
  // 这里只判"结构上能不能算出下一次"(null ⇔ FREQ/BY* 非法),与墙钟时区无关,
  // 故 timezone 传 null 走默认档即可;真正按行 timezone 算的是 create/patch/run-now 三处。
  .refine((v) => parseNextRun(v, new Date(), null) !== null, { message: 'rrule 格式不支持' })

const createSchema = z
  .object({
    name: z.string().min(1, '名称不能为空').max(200),
    prompt: z.string().min(1, '提示词不能为空').max(8000),
    scheduleType: z.enum(['once', 'recurring']),
    rrule: z.string().max(500).optional(),
    scheduledAt: z.iso.datetime({ offset: true }).optional(),
    timezone: z.string().max(64).optional(),
    /** D12:可选绑定聊天会话(执行复用该线程;须为当前用户自己的会话) */
    conversationId: z.string().uuid().nullable().optional(),
    /** G2(2026-10-30 立):可选 Goal 自评迭代配置。存 last_result jsonb 的 goal 键
     *  (schema 冻结零迁移);maxRuns 默认 3、硬上限 10,越界直接 400(拒收比静默收窄诚实)。 */
    goal: z
      .object({
        target: z.string().min(1, '目标描述不能为空').max(2000),
        maxRuns: z.number().int().min(1).max(GOAL_MAX_RUNS_CAP).optional(),
      })
      .optional(),
  })
  .refine((v) => (v.scheduleType === 'once' ? v.scheduledAt !== undefined : true), {
    message: '一次性计划必须提供 scheduledAt',
  })
  .refine((v) => (v.scheduleType === 'recurring' ? v.rrule !== undefined : true), {
    message: '重复计划必须提供 rrule',
  })
  // b76-12e(G-998161):互斥的调度 carrier 在协议边界直接拒,不靠读取优先级兜底
  // (computeNextRunAt 里"带 rrule 就忽略 scheduledAt"的兜底仍保留,但矛盾组合
  // 不应再流到读取侧)。以下两条反向 refine 与上面两条正向 refine 配对:
  // 一次性/周期性两种 carrier 互斥,多字段矛盾组合一律 400。
  .refine((v) => (v.scheduleType === 'once' ? v.rrule === undefined : true), {
    message: '周期与一次性互斥:一次性计划不得携带 rrule',
  })
  .refine((v) => (v.scheduleType === 'recurring' ? v.scheduledAt === undefined : true), {
    message: '周期与一次性互斥:重复计划不得携带 scheduledAt',
  })

const updateSchema = z
  .object({
    name: z.string().min(1).max(200).optional(),
    prompt: z.string().min(1).max(8000).optional(),
    rrule: rruleSchema.optional(),
    scheduledAt: z.iso.datetime({ offset: true }).nullable().optional(),
    timezone: z.string().max(64).optional(),
    status: z.enum(['active', 'paused']).optional(),
    /** D12:可选绑定/解绑聊天会话(null 解绑;须为当前用户自己的会话) */
    conversationId: z.string().uuid().nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: '至少提供一个更新字段' })
  // b76-12e(G-998161):一个 PATCH 只允许改一种调度 carrier —— rrule 与 scheduledAt
  // 同传即是矛盾组合(行上 scheduleType 只会是两者之一),协议边界直接拒。
  .refine((v) => !(v.rrule !== undefined && v.scheduledAt !== undefined), {
    message: '周期与一次性互斥:rrule 与 scheduledAt 不得同传',
  })

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
})

interface CreateInput {
  name: string
  prompt: string
  scheduleType: 'once' | 'recurring'
  rrule?: string
  scheduledAt?: string
  timezone?: string
  /** D12:可选绑定聊天会话 */
  conversationId?: string | null
  /** G2:可选 Goal 自评迭代配置(maxRuns 已在 zod 边界缺省为 undefined,落库时补默认) */
  goal?: { target: string; maxRuns?: number }
}

/**
 * 按计划类型计算 nextRunAt:once=scheduledAt;recurring=parseNextRun。
 * timezone 必须是**这一行生效的那份** timezone —— RRULE 的 BYHOUR 是那个时区的墙钟
 * 时刻,不是宿主的(宿主被改成 UTC 的 25 天里全体用户任务错点即此成因)。
 */
function computeNextRunAt(input: {
  scheduleType: string
  rrule?: string | null
  scheduledAt?: string | null
  timezone?: string | null
}): Date | null {
  if (input.scheduleType === 'once') {
    return input.scheduledAt ? new Date(input.scheduledAt) : null
  }
  if (input.rrule) return parseNextRun(input.rrule, new Date(), input.timezone)
  return null
}

// =============================================================================
// D30 无人值守修复闭环 admin 面(2026-09-26 立,G-36)
// =============================================================================
//
// 与上面用户侧 CRUD 隔离为**独立 encapsulated 插件**,单一集中 admin 闸门
// (requireAdmin,roleId >= 1;懒加载避免把 auth/rbac/db 静态链拖进本文件加载面)。
// 路径全部显式列举,不引任何 `[^/]+` 兜底参数路由 —— 整族路由默认需要 admin,
// 新登记的 /repair/<静态段> 天然在闸门后,不存在"新增静态段被当游客详情放行"的洞。
//
// 服务未启用(IHUI_AUTOMATIONS_ENABLED !== 'true')/ 装配失败 ⇒ 一律 503 明确原因,
// 不静默退化(无人值守 = 高危面,fail-closed)。

const repairListQuerySchema = z.object({
  state: z.enum(['pending', 'claimed', 'running', 'fixed', 'failed']).optional(),
})

const repairKeyParamSchema = z.object({
  /**
   * 任务键:格式见 services/automations/scan-item-key.ts 的 SCAN_ITEM_KEY_FORMAT(此处不另抄一份)。
   * G-1058624:本 schema **只管长度**(URL 边界防护),不再自带第二份格式正则 ——
   * 形态判据只住协议层一处,否则 `foo:1` / `issue:abc` 会过路由校验却在协议层被拒,
   * 错误从「400 明确拒绝」退化成「跑起来才炸」。真正的形态校验在下面的 handler 里
   * 调 describeScanItemKeyIssue(与 parseScanItemKey 同一份实现)。
   */
  key: z.string().min(3, '任务键过短').max(120, '任务键过长'),
})

interface RepairAdminRoutesOptions {
  /** 注入式服务(测试用);缺省按 env 懒装配一次并缓存 */
  service?: AutomationRepairService | null
  /** 覆盖 admin 闸门(测试注入);缺省懒加载 require-permission 的 requireAdmin */
  guard?: (request: FastifyRequest, reply: FastifyReply) => Promise<void>
}

/** requireAdminGuardLazy 的唯一实现住在 plugins/lazy-admin-guard.ts(§0.6) */
import { requireAdminGuardLazy } from '../plugins/lazy-admin-guard.js'

export const repairAdminRoutes: FastifyPluginAsync<RepairAdminRoutesOptions> = async (
  server,
  opts,
) => {
  const guard = opts.guard ?? requireAdminGuardLazy
  server.addHook('preHandler', async (request, reply) => {
    await guard(request, reply)
  })

  let cached: AutomationRepairService | null | undefined = opts.service ?? undefined
  const resolveService = async (): Promise<AutomationRepairService | null> => {
    if (cached !== undefined) return cached
    // server.redis 由 plugins/redis.ts 装饰;缺省时服务层落 fail-closed 锁(拒认领)
    const redis = (server as unknown as { redis?: Redis }).redis ?? null
    cached = await buildRepairService({ redis })
    return cached
  }

  // GET /repair/tasks — 任务列表(可按状态过滤)
  server.get('/repair/tasks', async (request, reply) => {
    const service = await resolveService()
    if (!service)
      return reply.status(503).send(error(503, '无人值守修复闭环未启用或装配失败(fail-closed)'))
    const parsed = repairListQuerySchema.safeParse(request.query)
    if (!parsed.success) return reply.status(400).send(error(400, 'state 参数非法'))
    return reply.send(success({ items: service.listTasks(parsed.data.state) }))
  })

  // GET /repair/tasks/:key — 单任务详情(含迁移审计流水)
  server.get('/repair/tasks/:key', async (request, reply) => {
    // 输入校验先于后端可用性:任务键形态不合法一律 400,与修复闭环是否启停无关
    // (否则形如 "list" 的占位参数会先撞 503,把「参数错」误报成「服务不可用」)。
    const parsed = repairKeyParamSchema.safeParse(request.params)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    // G-1058624:形态判据复用协议层解析器(不另写正则)。400 文案必须点名拒绝类别 ——
    // 未知前缀 / 序号非数字 分开说,调用方才知道是换前缀还是改序号。
    const keyIssue = describeScanItemKeyIssue(parsed.data.key)
    if (keyIssue !== null) return reply.status(400).send(error(400, keyIssue))
    const service = await resolveService()
    if (!service)
      return reply.status(503).send(error(503, '无人值守修复闭环未启用或装配失败(fail-closed)'))
    const task = service.getTask(parsed.data.key)
    if (!task) return reply.status(404).send(error(404, '修复任务不存在'))
    return reply.send(success(task))
  })

  // POST /repair/cycle — 手动触发一轮(摄入 → 认领 → 执行 → 回帖),返回逐任务报告
  server.post('/repair/cycle', async (_request, reply) => {
    const service = await resolveService()
    if (!service)
      return reply.status(503).send(error(503, '无人值守修复闭环未启用或装配失败(fail-closed)'))
    const result = await service.runCycle()
    return reply.send(success(result))
  })
}

// =============================================================================
// 路由(用户侧自动化 CRUD + D30 修复闭环 admin 面)
// =============================================================================

const automationsRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request, reply) => {
    // G2(2026-10-30 立)对话式创建:ai-service create_automation 工具经内部凭证腿调用本端点
    // (edu 工具先例)。带 X-Internal-Service-Token/Ticket 任一头即走内部校验并注入
    // request.userId(checkInternalServiceToken 的 injectVerifiedUser 语义);
    // 不带 ⇒ 人 JWT 链路原样不变。checkInternalServiceToken 失败自行发 401,这里直接 return。
    if (hasInternalServiceToken(request)) {
      await checkInternalServiceToken(request, reply)
      return
    }
    await authenticate(request)
  })

  /** D12:校验 conversationId 归属当前用户(防跨会话上下文泄露);null/undefined 放行 */
  const assertConversationOwnership = async (
    userId: string,
    conversationId: string | null | undefined,
  ): Promise<boolean> => {
    if (conversationId === null || conversationId === undefined) return true
    const [conv] = await db
      .select({ id: chatConversations.id })
      .from(chatConversations)
      .where(and(eq(chatConversations.id, conversationId), eq(chatConversations.userId, userId)))
      .limit(1)
    return conv !== undefined
  }

  // POST / — 创建
  server.post('/', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))

    const parsed = createSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const input = parsed.data as CreateInput

    if (!(await assertConversationOwnership(userId, input.conversationId))) {
      return reply.status(400).send(error(400, '会话不存在或无权绑定'))
    }

    const timezone = input.timezone ?? DEFAULT_SCHEDULE_TIMEZONE
    const nextRunAt = computeNextRunAt({ ...input, timezone })
    if (input.scheduleType === 'recurring' && !nextRunAt) {
      return reply.status(400).send(error(400, 'rrule 无法计算出下次执行时间'))
    }

    const [row] = await db
      .insert(userAutomations)
      .values({
        userId,
        name: input.name,
        prompt: input.prompt,
        scheduleType: input.scheduleType,
        rrule: input.rrule ?? null,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        timezone,
        status: 'active',
        nextRunAt,
        ...(input.conversationId !== undefined ? { conversationId: input.conversationId } : {}),
        // G2:goal 配置嵌 last_result jsonb 的 goal 键(schema 冻结零迁移);
        // 形状与 services/automations/goal-loop.ts 的 readGoalState 解析器严格对齐。
        ...(input.goal
          ? {
              lastResult: {
                goal: {
                  config: {
                    target: input.goal.target,
                    maxRuns: input.goal.maxRuns ?? GOAL_DEFAULT_MAX_RUNS,
                  },
                  runs: 0,
                },
              } as unknown as AutomationLastResult,
            }
          : {}),
      })
      .returning()
    return reply.status(201).send(success(row))
  })

  // GET / — 列表(当前用户)
  server.get('/', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))

    const parsed = listQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { limit, offset } = parsed.data

    const rows = await db
      .select()
      .from(userAutomations)
      .where(eq(userAutomations.userId, userId))
      .orderBy(desc(userAutomations.updatedAt))
      .limit(limit)
      .offset(offset)
    const [countRow] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(userAutomations)
      .where(eq(userAutomations.userId, userId))
    return reply.send(success({ items: rows, total: countRow?.total ?? 0 }))
  })

  // GET /:id — 详情(仅本人)
  server.get('/:id', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))

    const parsed = uuidParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const [row] = await db
      .select()
      .from(userAutomations)
      .where(and(eq(userAutomations.id, parsed.data.id), eq(userAutomations.userId, userId)))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, '自动化不存在'))
    return reply.send(success(row))
  })

  // PATCH /:id — 部分更新(重算 nextRunAt)
  server.patch('/:id', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))

    const parsedParams = uuidParamSchema.safeParse(request.params)
    if (!parsedParams.success) {
      return reply.status(400).send(error(400, parsedParams.error.issues[0]?.message ?? '参数错误'))
    }
    const parsed = updateSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const input = parsed.data

    const [existing] = await db
      .select()
      .from(userAutomations)
      .where(and(eq(userAutomations.id, parsedParams.data.id), eq(userAutomations.userId, userId)))
      .limit(1)
    if (!existing) return reply.status(404).send(error(404, '自动化不存在'))

    // b76-12e(G-998161):互斥的调度 carrier 在协议边界直接拒 —— 往一次性行上挂
    // rrule / 往周期行上挂 scheduledAt 都是矛盾组合,不靠"读取侧优先级兜底"消化。
    if (existing.scheduleType === 'once' && input.rrule !== undefined) {
      return reply.status(400).send(error(400, '周期与一次性互斥:一次性计划不得设置 rrule'))
    }
    if (existing.scheduleType === 'recurring' && input.scheduledAt !== undefined) {
      return reply.status(400).send(error(400, '周期与一次性互斥:重复计划不得设置 scheduledAt'))
    }

    // D12:绑定/解绑会话时校验归属
    if (!(await assertConversationOwnership(userId, input.conversationId))) {
      return reply.status(400).send(error(400, '会话不存在或无权绑定'))
    }

    // 合并更新后的完整计划态再重算 nextRunAt
    const scheduleType = existing.scheduleType
    const rrule = input.rrule !== undefined ? input.rrule : existing.rrule
    const scheduledAt =
      input.scheduledAt !== undefined ? input.scheduledAt : existing.scheduledAt?.toISOString()
    // 本次 PATCH 同时改 timezone 时,新时刻必须按**更新后那一份** timezone 算,
    // 否则"把 09:00 从 Beijing 改到 New York"会先按旧档落库一次再自己否决自己。
    const timezone = input.timezone ?? existing.timezone
    // SDB-54:一次性计划没有执行时刻就不能启用 —— 否则永远等不到下一次触发。
    if (
      scheduleType === 'once' &&
      input.status === 'active' &&
      (scheduledAt === null || scheduledAt === undefined || scheduledAt === '')
    ) {
      return reply
        .status(400)
        .send(error(400, '一次性计划缺少 scheduledAt,无法启用(请先补执行时刻)'))
    }
    let nextRunAt = computeNextRunAt({ scheduleType, rrule, scheduledAt, timezone })
    if (scheduleType === 'recurring' && input.rrule !== undefined && !nextRunAt) {
      return reply.status(400).send(error(400, 'rrule 无法计算出下次执行时间'))
    }
    // 恢复 active 且 recurring 下无有效 nextRunAt 时重算(暂停期间过期的时间已无意义)
    if (input.status === 'active' && scheduleType === 'recurring' && !nextRunAt && rrule) {
      nextRunAt = parseNextRun(rrule, new Date(), timezone)
    }

    // G-241 ②(2026-10-26 立):终态成因跟着**人的动作**走。
    // 机器那三档由调度器的结算出口写(services/agent-automation-scheduler.ts),这里只写人这一档:
    //  · 人把行按停 ⇒ 'manual_pause'(它与"永久失败"过去在库里是同一个 paused,读不出来);
    //  · 人把行恢复 ⇒ 终态结清(置 null)并清掉上一轮的失败文案;
    //  · 人改排程把 once 行重新武装 ⇒ 'completed' 那档不得粘着(它还会再跑,不是已完成)。
    const manualPaused = input.status === 'paused' && existing.status !== 'paused'
    const resumedToActive = input.status === 'active' && existing.status !== 'active'
    const reArmedOnce = existing.scheduleType === 'once' && input.scheduledAt !== undefined
    let terminalReasonPatch: AutomationTerminalReason | null | undefined
    if (manualPaused) terminalReasonPatch = 'manual_pause'
    else if (resumedToActive || reArmedOnce) terminalReasonPatch = null

    // 失败终态被人为恢复 ⇒ 必须重开重试预算。否则一枚刚撞到 MAX_TRANSIENT_ATTEMPTS 的行
    // 在恢复后的**第一次**抖动(attempt+1 仍 > 上限)就被立刻判回终态,用户的"再试一次"等于没试。
    // once 行要留 attempt=1 而不是 0:到期判据的重试分支(automationDueConditions 分支②)
    // 认的就是 attempt>0 —— 归零会让恢复后的 once 行永远不再到期(那是另一种静默停摆)。
    const wasFailureTerminal =
      existing.terminalReason === 'failed_permanent' ||
      existing.terminalReason === 'failed_retries_exhausted'
    const reopenRetryBudget = resumedToActive && wasFailureTerminal

    const [row] = await db
      .update(userAutomations)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.prompt !== undefined ? { prompt: input.prompt } : {}),
        ...(input.rrule !== undefined ? { rrule: input.rrule } : {}),
        ...(input.scheduledAt !== undefined
          ? { scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null }
          : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(terminalReasonPatch !== undefined ? { terminalReason: terminalReasonPatch } : {}),
        ...(resumedToActive ? { lastError: null } : {}),
        ...(reopenRetryBudget ? { attempt: existing.scheduleType === 'once' ? 1 : 0 } : {}),
        ...(input.conversationId !== undefined ? { conversationId: input.conversationId } : {}),
        ...(nextRunAt ? { nextRunAt } : {}),
        updatedAt: new Date(),
      })
      .where(eq(userAutomations.id, parsedParams.data.id))
      .returning()
    return reply.send(success(row))
  })

  // DELETE /:id — 删除(仅本人)
  server.delete('/:id', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))

    const parsed = uuidParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const deleted = await db
      .delete(userAutomations)
      .where(and(eq(userAutomations.id, parsed.data.id), eq(userAutomations.userId, userId)))
      .returning({ id: userAutomations.id })
    if (deleted.length === 0) return reply.status(404).send(error(404, '自动化不存在'))
    return reply.send(success({ id: parsed.data.id, deleted: deleted.length > 0 }))
  })

  // POST /:id/run-now — 立即执行一次(复用调度器执行函数)
  server.post('/:id/run-now', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))

    const parsed = uuidParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const [row] = await db
      .select()
      .from(userAutomations)
      .where(and(eq(userAutomations.id, parsed.data.id), eq(userAutomations.userId, userId)))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, '自动化不存在'))

    // G-241 ①(2026-10-26 立):run-now 也必须先**原子认领**再执行。
    // 原先这里是 select → execute 两步,与调度器 tick 之间零互斥:同一次触发可以既被 tick 取走、
    // 又被用户点一次"立即运行",两个执行体各打一次上游(会话产出重复、算力双扣)。
    // requireDue=false:立即运行的语义就是"不到点也跑",但它不得抢正在被跑的那一行。
    // 认领未命中(行正被执行体持有,或这一路已被别的请求抢先认领)⇒ 409,不重复起一次执行。
    const claimToken = await claimAutomationRun(row.id, { requireDue: false })
    if (claimToken === null) {
      return reply
        .status(409)
        .send(error(409, '该自动化正在执行中(已被调度器或另一次立即运行认领),请等本轮结束'))
    }

    const summary = await executeAutomation(row, request)
    if (summary === null) {
      return reply.status(502).send(error(502, '执行失败,请查看服务端日志'))
    }
    return reply.send(success({ id: row.id, summary }))
  })

  // D30 修复闭环 admin 面:作为子插件注册,继承本插件的 authenticate,
  // 再叠加集中 requireAdmin 闸门(双闸,任何一道失效另一道仍拦)。
  void server.register(repairAdminRoutes)
}

export default automationsRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
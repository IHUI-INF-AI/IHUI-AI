// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { type SQL as DrizzleSQL, sql, and, eq, gte, lt, asc, ilike } from 'drizzle-orm'
import { z } from 'zod'
import { requireAdminRouteGuard } from '../plugins/require-permission.js'
import {
  countUsers,
  countProjects,
  countActiveSessions,
  findUsers,
  findUserByIdAdmin,
  updateUserRole,
  updateUserStatus,
  updateUserDept,
  findProjectsWithOwner,
  findProjectByIdWithOwner,
  createProjectAdmin,
  updateProjectAdmin,
  deleteProjectAdmin,
} from '../db/admin-queries.js'
import {
  createUser,
  isSystemAdminUser,
  revokeAllUserRefreshTokens,
  type CreateUserInput,
} from '../db/queries.js'
import { success, error, emptyToUndefined } from '../utils/response.js'
import { rejectSystemAdminPasswordChange } from '../utils/system-admin-password-guard.js'
import { syncLiteLLMPricing } from '../services/litellm-price-sync.js'
import { upsertPricing } from '../services/pricing-service.js'
import {
  getPricingOverview,
  getProfitReport,
  type ProfitGroupBy,
  backfillCostPrices,
  backfillCallCosts,
  getChannelCostReport,
  getUnpricedAlerts,
  getMissingCostModels,
  syncConfigPricesFromPricing,
  type ChannelGroupBy,
  listModelPricing,
  listPriceAudits,
  sweepNow,
  syncPublicCatalog,
  updateModelPrice,
} from '../services/model-pricing-admin.js'
import { booleanStringSchemaOptional } from '../utils/parse-boolean.js'
import { repricePlaceholderModels } from '../services/model-price-resolver.js'
import { cleanupPointHolds, getPointHoldHealth } from '../services/points-service.js'
import { quarantineMissingCostModels } from '../services/model-quarantine.js'
import { hashPassword } from '../utils/password-crypto.js'
import { db } from '../db/index.js'
import { orders, users, projects, aiPricing } from '@ihui/database'
import { toUserFriendlyMessage } from '@ihui/shared'

// =============================================================================
// Zod schemas
// =============================================================================

const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.transform(emptyToUndefined).pipe(z.string().trim().optional()),
  role: z.transform(emptyToUndefined).pipe(z.coerce.number().int().optional()),
  status: z.transform(emptyToUndefined).pipe(z.coerce.number().int().optional()),
  // P1 修复(2026-08-06):z.coerce.boolean() 将 "false"/"0" 解析为 true,改用严格布尔 schema
  includeDeleted: booleanStringSchemaOptional,
  deptId: z.transform(emptyToUndefined).pipe(z.coerce.number().int().optional()),
  level: z.transform(emptyToUndefined).pipe(z.coerce.number().int().min(0).max(3).optional()),
})
import { buildResponseSchema, paginationQuerySchema } from '../utils/api-schemas.js'
import { toSafeMoneyInt } from './admin/stats.js'
import { notInternalUserSql } from '../services/external-business-scope.js'

const listProjectsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

const projectIdParamSchema = z.object({
  id: z.uuid({ error: '无效的项目 ID' }),
})

const createProjectBodySchema = z.object({
  userId: z.uuid({ error: '请指定项目所有者' }),
  name: z.string().min(1, '项目名不能为空').max(128, '项目名最多 128 字符'),
  description: z.string().max(2000).nullable().optional(),
  status: z.number().int().min(0).optional(),
})

const updateProjectBodySchema = z.object({
  name: z.string().min(1).max(128).optional(),
  description: z.string().max(2000).nullable().optional(),
  status: z.number().int().min(0).optional(),
})

const idParamSchema = z.object({
  id: z.uuid({ error: '无效的用户 ID' }),
})

const updateUserBodySchema = z
  .object({
    role: z.number().int().min(0).optional(),
    status: z.number().int().min(0).optional(),
    deptId: z.number().int().nullable().optional(),
  })
  .refine((d) => d.role !== undefined || d.status !== undefined || d.deptId !== undefined, {
    message: 'role、status 或 deptId 至少需提供一个',
  })

const createUserBodySchema = z.object({
  phone: z.transform(emptyToUndefined).pipe(z.string().trim().optional()),
  email: z.transform(emptyToUndefined).pipe(z.email().optional()),
  password: z.string().min(6, '密码至少 6 位'),
  nickname: z.string().trim().min(1, '昵称不能为空'),
  roleId: z.number().int().min(0).optional(),
  status: z.number().int().min(0).optional(),
  level: z.number().int().min(0).max(3).optional(),
})

// =============================================================================
// 路由
// =============================================================================

export const adminRoutes: FastifyPluginAsync = async (server) => {
  // admin 用户列表/详情/创建响应含 phone/email,需跳过响应脱敏
  // 防止 response-sanitizer 把敏感字段误伤为 '***'
  server.addHook('onRequest', async (request) => {
    request.skipResponseSanitization = true
  })

  // 统一 admin 鉴权:authenticate + requireActiveUser + admin 判定。
  // O13b-⑤ 已把这段判定收编进 plugins/require-permission.ts 的 requireAdminRouteGuard,
  // 本文件不再自带裸 roleId 比较(收编前三条契约由 o13b-batch4-admin-route-guard 钉住)。
  server.addHook('preHandler', requireAdminRouteGuard)

  // POST /ai-pricing/sync-litellm - 手动触发 LiteLLM 真网价表同步(GAP-PLAN P3-9)
  server.post(
    '/ai-pricing/sync-litellm',
    {
      schema: {
        summary: '手动触发 LiteLLM 真网 AI 价表同步',
        description: '从 LiteLLM 公开价表拉取模型单价并写入 ai_pricing(分/千 token, CNY)',
        tags: ['admin'],
      },
    },
    async (_request, reply) => {
      const stats = await syncLiteLLMPricing()
      if (stats.error) {
        return reply.status(502).send(error(502, `LiteLLM 价表同步失败: ${stats.error}`))
      }
      return reply.send(success(stats))
    },
  )

  // ===== 模型定价管理面(2026-11-13 立) =====
  // 动机:定价从"一次性脚本"转为可持续管理 —— 可查、可筛、可调、可审计、可巡检。
  // 所有价格单位统一为 分/千 token;返回里额外给 元/百万 token(×10)方便运营核对。

  // GET /ai-pricing/overview - 定价概览(零价/兜底/未留痕一眼可见)
  server.get(
    '/ai-pricing/overview',
    {
      schema: {
        summary: '模型定价概览',
        description: '返回启用模型总数、零价数、兜底猜价数、未留痕数,以及按档位/渠道分布',
        tags: ['admin'],
      },
    },
    async (_request, reply) => {
      const data = await getPricingOverview()
      return reply.send(success(data))
    },
  )

  // GET /ai-pricing/point-holds - 积分冻结健康(2026-11-26 立)
  // held 总量/最老冻结/stale 未回收/24h 终态/reserved 账面偏差,全部只读聚合。
  server.get(
    '/ai-pricing/point-holds',
    {
      schema: {
        summary: '智汇值冻结健康大盘',
        description:
          '返回当前 held 智汇值数、过期未回收数、近 24 小时结算/释放/过期数、按 source 分布,以及 reserved_points 账面偏差。',
        tags: ['admin'],
      },
    },
    async (_request, reply) => {
      const data = await getPointHoldHealth()
      return reply.send(success(data))
    },
  )

  // POST /ai-pricing/point-holds/cleanup - 手动回收过期冻结(每日任务外的运维兜底)
  server.post(
    '/ai-pricing/point-holds/cleanup',
    {
      schema: {
        summary: '手动回收过期智汇值冻结',
        description:
          '立即把过期 held 置 expired 并回退 reserved_points,同时清理超过保留期的历史行。',
        tags: ['admin'],
      },
    },
    async (request, reply) => {
      const body = (request.body ?? {}) as { retentionDays?: unknown }
      const raw = Number(body.retentionDays)
      const retentionDays = Number.isFinite(raw) ? Math.trunc(raw) : undefined
      const result = await cleanupPointHolds({ retentionDays })
      return reply.send(success(result))
    },
  )

  // GET /ai-pricing/profit - 利润看板(收入/成本/毛利/毛利率,2026-11-14 立)
  // 口径:成本只统计 metadata.providerCostCents 已落账的调用;成本未知行只计收入、
  // 不计利润,并用 costCoverage 暴露覆盖度,避免"未知成本当零成本"虚增毛利。
  server.get(
    '/ai-pricing/profit',
    {
      schema: {
        summary: '模型调用利润看板',
        description:
          '按天/模型/渠道聚合 llm_call_logs;默认最近 30 天,groupBy=day。' +
          'costCoverage<1 表示部分调用缺成本留痕,毛利仅代表已留痕部分。',
        tags: ['admin'],
      },
    },
    async (request, reply) => {
      const q = request.query as Record<string, string | undefined>
      const isoDate = /^\d{4}-\d{2}-\d{2}$/
      const now = new Date()
      const fmt = (d: Date) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      const to = q['to'] ?? fmt(now)
      const from = q['from'] ?? fmt(new Date(now.getTime() - 29 * 24 * 3600_000))
      if (!isoDate.test(from) || !isoDate.test(to)) {
        return reply.status(400).send(error(400, 'from/to 必须是 YYYY-MM-DD', 'VALIDATION_FAILED'))
      }
      if (from > to) {
        return reply.status(400).send(error(400, 'from 不能晚于 to', 'VALIDATION_FAILED'))
      }
      const rawGroupBy = q['groupBy']
      const groupBy: ProfitGroupBy =
        rawGroupBy === 'model' || rawGroupBy === 'provider' ? rawGroupBy : 'day'
      const rawLimit = q['limit'] ? Number(q['limit']) : undefined
      const data = await getProfitReport({
        from,
        to,
        groupBy,
        limit: Number.isFinite(rawLimit) ? rawLimit : undefined,
      })
      return reply.send(success(data))
    },
  )

  // GET /ai-pricing/live - 模型经营实时大屏已迁至 routes/admin/relay-pricing.ts
  // (平台定价/运营面按 2026-12-22 机主决定走 requireAdminWithoutTotp,不强制 TOTP)。

  // POST /ai-pricing/backfill-cost - 回填模型采购成本列(幂等,2026-11-14 立)
  // 两段:先按 metadata.priceSource.profitFactor 反推;再用 ai_pricing 同模型 token
  // 公示价 / PROFIT_FACTOR 兜底。只碰 cost_* 仍为空的行,已有成本不动。
  server.post(
    '/ai-pricing/backfill-cost',
    {
      schema: {
        summary: '回填模型采购成本列',
        description:
          '按历史 profitFactor 或同模型 token 公示价反推采购成本;幂等,已有成本的行不动。' +
          '仍无公示价的模型保持 null,LLM 调用继续 fail-closed。',
        tags: ['admin'],
      },
    },
    async (_request, reply) => {
      const result = await backfillCostPrices()
      return reply.send(success(result))
    },
  )

  // POST /ai-pricing/backfill-call-cost - 回填历史调用的成本/毛利(幂等,2026-11-14 立)
  // 只补 metadata 尚无 providerCostCents 的成功/部分成功行;dryRun=true 只统计不写。
  server.post(
    '/ai-pricing/backfill-call-cost',
    {
      schema: {
        summary: '回填历史调用的采购成本与毛利',
        description:
          '按模型 cost_* 采购价反推 llm_call_logs.metadata.providerCostCents / profitCents / costBasis;' +
          '幂等,已有成本留痕的调用不动。body: { from?, to?, dryRun? }',
        tags: ['admin'],
      },
    },
    async (request, reply) => {
      const b = (request.body ?? {}) as { from?: string; to?: string; dryRun?: boolean }
      const isoDate = /^\d{4}-\d{2}-\d{2}$/
      if (b.from !== undefined && !isoDate.test(b.from)) {
        return reply.status(400).send(error(400, 'from 必须是 YYYY-MM-DD', 'VALIDATION_FAILED'))
      }
      if (b.to !== undefined && !isoDate.test(b.to)) {
        return reply.status(400).send(error(400, 'to 必须是 YYYY-MM-DD', 'VALIDATION_FAILED'))
      }
      if (b.from && b.to && b.from > b.to) {
        return reply.status(400).send(error(400, 'from 不能晚于 to', 'VALIDATION_FAILED'))
      }
      const result = await backfillCallCosts({ from: b.from, to: b.to, dryRun: b.dryRun === true })
      return reply.send(success(result))
    },
  )

  // POST /ai-pricing/sync-config-prices - 以 ai_pricing 权威价回填配置零价行(2026-11-14 立)
  // 只填零价、不覆盖手工价、不做插值;:free 模型永不回填。
  server.post(
    '/ai-pricing/sync-config-prices',
    {
      schema: {
        summary: '同步 ai_pricing 权威价到配置表',
        description:
          '把 ai_pricing 里非零的 input/output_token_price 回填到 ai_model_config_models 的零价行;' +
          '幂等,已有价的行不动,上游 :free 免费模型跳过。',
        tags: ['admin'],
      },
    },
    async (_request, reply) => {
      const result = await syncConfigPricesFromPricing()
      return reply.send(success(result))
    },
  )

  // POST /ai-pricing/reprice-placeholders - 占位价重定价(2026-11-14 立)
  // 只接受三源价表 exact/alias 命中;动态路由与无权威价的模型一律下架,禁止插值/中位数。
  server.post(
    '/ai-pricing/reprice-placeholders',
    {
      schema: {
        summary: '占位价重定价(权威命中或下架)',
        description:
          '修复 ai_pricing 里 1分/2分 占位价与 -100000 哨兵价:三源价表 exact/alias 命中则写入' +
          '权威价(成本×3),否则下架并删除占位定价行。dryRun=true 只看不写。',
        tags: ['admin'],
      },
    },
    async (request, reply) => {
      const b = (request.body ?? {}) as { dryRun?: boolean }
      const data = await repricePlaceholderModels(
        db as unknown as { execute: (q: unknown) => Promise<unknown> },
        upsertPricing,
        { dryRun: b.dryRun === true },
      )
      return reply.send(success(data))
    },
  )

  // GET /ai-pricing/channel-cost - 渠道成本报表 + 扣费对账(2026-11-14 立)
  // groupBy=provider(默认)/keypool;对账是生命周期口径(见 reconciliation.scope)。
  server.get(
    '/ai-pricing/channel-cost',
    {
      schema: {
        summary: '渠道成本报表与扣费对账',
        description:
          '按上游渠道或上游 Key 池聚合调用量/实收/采购成本/毛利/失败率,并给出' +
          'llm_call_logs 累计实收与 developer_api_keys 累计已用的生命周期对账。默认最近 30 天。',
        tags: ['admin'],
      },
    },
    async (request, reply) => {
      const q = request.query as Record<string, string | undefined>
      const isoDate = /^\d{4}-\d{2}-\d{2}$/
      const now = new Date()
      const fmt = (d: Date) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      const to = q['to'] ?? fmt(now)
      const from = q['from'] ?? fmt(new Date(now.getTime() - 29 * 24 * 3600_000))
      if (!isoDate.test(from) || !isoDate.test(to)) {
        return reply.status(400).send(error(400, 'from/to 必须是 YYYY-MM-DD', 'VALIDATION_FAILED'))
      }
      if (from > to) {
        return reply.status(400).send(error(400, 'from 不能晚于 to', 'VALIDATION_FAILED'))
      }
      const rawGroupBy = q['groupBy']
      const groupBy: ChannelGroupBy = rawGroupBy === 'keypool' ? 'keypool' : 'provider'
      const rawLimit = q['limit'] ? Number(q['limit']) : undefined
      const data = await getChannelCostReport({
        from,
        to,
        groupBy,
        limit: Number.isFinite(rawLimit) ? rawLimit : undefined,
      })
      return reply.send(success(data))
    },
  )

  // GET /ai-pricing/unpriced-alerts - 零价模型巡检(2026-11-14 立)
  // 「已上架但零价」+「近 N 天有调用但零价」,按漏计费金额排序;与每日 cron 同源。
  server.get(
    '/ai-pricing/unpriced-alerts',
    {
      schema: {
        summary: '零价模型巡检告警',
        description:
          '列出已上架但售价为 0、以及近 N 天有调用但售价为 0 的模型,并按当前价重算漏计费金额。' +
          '上架接口已加定价护栏,本接口用于发现历史遗留的零价在架模型。',
        tags: ['admin'],
      },
    },
    async (request, reply) => {
      const q = request.query as Record<string, string | undefined>
      const rawDays = q['days'] ? Number(q['days']) : 30
      const data = await getUnpricedAlerts(Number.isFinite(rawDays) ? rawDays : 30)
      return reply.send(success(data))
    },
  )

  // GET /ai-pricing/missing-costs - 缺上游成本价的启用模型清单(2026-11-26 立)
  // 这些模型会被 LLM 计费层 fail-closed(503);按近 N 天调用量排序,供运营补价。
  server.get(
    '/ai-pricing/missing-costs',
    {
      schema: {
        summary: '缺成本价的启用模型清单',
        description:
          '列出 cost_input/output_price_per_1k 任一为 null 的启用模型。缺成本价时 LLM 计费 fail-closed,调用会返回 503。',
        tags: ['admin'],
      },
    },
    async (request, reply) => {
      const q = request.query as Record<string, string | undefined>
      const days = q['days'] ? Number(q['days']) : 30
      const limit = q['limit'] ? Number(q['limit']) : 500
      const data = await getMissingCostModels({
        days: Number.isFinite(days) ? days : 30,
        limit: Number.isFinite(limit) ? limit : 500,
      })
      return reply.send(success(data))
    },
  )

  // POST /ai-pricing/missing-costs/quarantine - 按类型隔离缺成本模型(2026-11-26 立)
  // 默认 dryRun=true;运营确认后传 { dryRun: false } 才写库。
  // 非聊天模型与 free 变体下架;别名仅取消公开;真实聊天模型先取消公开,补价后再上架。
  server.post(
    '/ai-pricing/missing-costs/quarantine',
    {
      schema: {
        summary: '按类型隔离缺成本模型',
        description:
          '非聊天模型(embedding/rerank/图像/视频/音频/翻译/审核)下架,free 变体下架,合作方/数字/测试别名仅取消公开,真实聊天模型取消公开等待补价。默认 dryRun=true。',
        tags: ['admin'],
      },
    },
    async (request, reply) => {
      const body = (request.body ?? {}) as { dryRun?: boolean }
      const data = await quarantineMissingCostModels({ dryRun: body.dryRun !== false })
      return reply.send(success(data))
    },
  )

  // GET /ai-pricing/models - 定价列表(问题行优先排序)
  server.get(
    '/ai-pricing/models',
    {
      schema: {
        summary: '模型定价列表(支持筛选)',
        tags: ['admin'],
      },
    },
    async (request, reply) => {
      const q = request.query as Record<string, string | undefined>
      const data = await listModelPricing({
        q: q['q'],
        providerCode: q['providerCode'],
        tier: q['tier'],
        onlyProblems: q['onlyProblems'] === 'true' || q['onlyProblems'] === '1',
        enabled:
          q['enabled'] === undefined ? undefined : q['enabled'] === 'true' || q['enabled'] === '1',
        limit: q['limit'] ? Number(q['limit']) : undefined,
        offset: q['offset'] ? Number(q['offset']) : undefined,
      })
      return reply.send(success(data))
    },
  )

  // PATCH /ai-pricing/models/:id - 人工调价(同步写 ai_pricing + config + 审计)
  server.patch(
    '/ai-pricing/models/:id',
    {
      schema: {
        summary: '人工调价(分/千 token,写审计)',
        tags: ['admin'],
      },
    },
    async (request, reply) => {
      const params = request.params as { id: string }
      const b = request.body as {
        configId?: number
        modelId?: string
        inputPer1k?: number
        outputPer1k?: number
        note?: string
      }
      if (!b || typeof b.configId !== 'number' || !b.modelId) {
        return reply.status(400).send(error(400, 'configId 与 modelId 必填'))
      }
      if (typeof b.inputPer1k !== 'number' || typeof b.outputPer1k !== 'number') {
        return reply.status(400).send(error(400, 'inputPer1k / outputPer1k 必填(分/千 token)'))
      }
      if (b.inputPer1k < 0 || b.outputPer1k < 0) {
        return reply.status(400).send(error(400, '价格不能为负'))
      }
      if (!(b.inputPer1k > 0) || !(b.outputPer1k > 0)) {
        return reply
          .status(400)
          .send(error(400, '人工调价必须同时给出大于 0 的输入/输出价;免费模型不再允许'))
      }
      const result = await updateModelPrice({
        modelRowId: Number(params.id),
        configId: b.configId,
        modelId: b.modelId,
        inputPer1k: b.inputPer1k,
        outputPer1k: b.outputPer1k,
        operatorId: request.userId ?? null,
        note: b.note ?? null,
        applyPricing: upsertPricing,
      })
      return reply.send(success(result))
    },
  )

  // POST /ai-pricing/sweep - 手动触发零价巡检(dryRun=true 只看不写)
  server.post(
    '/ai-pricing/sweep',
    {
      schema: {
        summary: '零价模型巡检(自动定价/下架)',
        tags: ['admin'],
      },
    },
    async (request, reply) => {
      const b = (request.body ?? {}) as { dryRun?: boolean }
      const data = await sweepNow({ dryRun: b.dryRun === true, applyPricing: upsertPricing })
      return reply.send(success(data))
    },
  )

  // GET /ai-pricing/audits - 调价历史
  server.get(
    '/ai-pricing/audits',
    {
      schema: {
        summary: '调价审计历史',
        tags: ['admin'],
      },
    },
    async (request, reply) => {
      const q = request.query as Record<string, string | undefined>
      const data = await listPriceAudits({
        modelId: q['modelId'],
        limit: q['limit'] ? Number(q['limit']) : undefined,
        offset: q['offset'] ? Number(q['offset']) : undefined,
      })
      return reply.send(success(data))
    },
  )

  // POST /ai-pricing/sync-catalog - 公示表(zhs_ai_model_info)增量同步
  server.post(
    '/ai-pricing/sync-catalog',
    {
      schema: {
        summary: '公示表同步(只补缺失,不改已有行)',
        tags: ['admin'],
      },
    },
    async (_request, reply) => {
      const data = await syncPublicCatalog()
      return reply.send(success(data))
    },
  )

  // GET /ai-pricing/list - 管理端定价列表(含平台成本价,禁止走公开 /api/ai-pricing)
  server.get(
    '/ai-pricing/list',
    {
      schema: {
        summary: '管理端定价列表(含平台成本价)',
        description: '仅管理员可见:costUnitPrice 属于内部成本,不得出现在公开定价接口。',
        tags: ['admin'],
      },
    },
    async (request, reply) => {
      const parsed = z
        .object({
          page: z.coerce.number().int().min(1).default(1),
          pageSize: z.coerce.number().int().min(1).max(100).default(20),
          search: z.transform(emptyToUndefined).pipe(z.string().trim().optional()),
        })
        .safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { page, pageSize, search } = parsed.data
      const offset = (page - 1) * pageSize
      const where = search ? ilike(aiPricing.modelId, `%${search}%`) : undefined
      const rows = await db
        .select({
          id: aiPricing.id,
          modelId: aiPricing.modelId,
          inputTokenPrice: aiPricing.inputTokenPrice,
          outputTokenPrice: aiPricing.outputTokenPrice,
          billingMode: aiPricing.billingMode,
          perUnitPrice: aiPricing.perUnitPrice,
          costUnitPrice: aiPricing.costUnitPrice,
          tieredCallPrices: aiPricing.tieredCallPrices,
          videoUnit: aiPricing.videoUnit,
          currency: aiPricing.currency,
          effectiveAt: aiPricing.effectiveAt,
        })
        .from(aiPricing)
        .where(where)
        .orderBy(asc(aiPricing.modelId))
        .limit(pageSize)
        .offset(offset)
      const countRows = await db
        .select({ c: sql<number>`count(*)::int` })
        .from(aiPricing)
        .where(where)
      const total = countRows[0]?.c ?? 0
      return reply.send(success({ items: rows, total, page, pageSize }))
    },
  )

  // POST /ai-pricing/upsert - 模型定价写入(多模态计费 2026-09-13:四模式全字段)
  server.post(
    '/ai-pricing/upsert',
    {
      schema: {
        summary: '写入/更新模型定价(支持 token/按次/按张/按视频四种计费模式)',
        description:
          'billingMode=token 时用 input/outputTokenPrice(分/千token);' +
          'per_call 用 tieredCallPrices 三档(分/次);' +
          'per_image 用 perUnitPrice(分/张);per_video 用 perUnitPrice(分/次或分/秒,videoUnit);' +
          '媒体行的 costUnitPrice 是平台上游成本价(分/单位),不填则不写成本账',
        tags: ['admin'],
        body: {
          type: 'object',
          required: ['modelId'],
          properties: {
            modelId: { type: 'string', maxLength: 128 },
            inputTokenPrice: { type: 'number', minimum: 0 },
            outputTokenPrice: { type: 'number', minimum: 0 },
            billingMode: {
              type: 'string',
              enum: ['token', 'per_call', 'per_image', 'per_video'],
            },
            perUnitPrice: { type: ['number', 'null'], minimum: 0 },
            costUnitPrice: { type: ['number', 'null'], minimum: 0 },
            tieredCallPrices: {
              type: ['object', 'null'],
              properties: {
                le256k: { type: 'number', minimum: 0 },
                mid: { type: 'number', minimum: 0 },
                gt512k: { type: 'number', minimum: 0 },
              },
              required: ['le256k', 'mid', 'gt512k'],
              additionalProperties: false,
            },
            videoUnit: { type: ['string', 'null'], enum: ['call', 'second', null] },
            currency: { type: 'string', maxLength: 8 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      try {
        const b = request.body as {
          modelId: string
          inputTokenPrice?: number
          outputTokenPrice?: number
          billingMode?: 'token' | 'per_call' | 'per_image' | 'per_video'
          perUnitPrice?: number | null
          costUnitPrice?: number | null
          tieredCallPrices?: { le256k: number; mid: number; gt512k: number } | null
          videoUnit?: 'call' | 'second' | null
          currency?: string
        }
        const billingMode = b.billingMode ?? 'token'
        // 模式校验:各模式必填的单价字段缺一不可,防止写出"声明了模式却无价可算"的死配置
        if (billingMode === 'per_image' || billingMode === 'per_video') {
          const per = b.perUnitPrice
          if (typeof per !== 'number' || per <= 0) {
            return reply
              .status(400)
              .send(error(400, `${billingMode} 模式必须提供大于 0 的 perUnitPrice`))
          }
        }
        if (billingMode === 'per_call') {
          const t = b.tieredCallPrices
          if (!t || [t.le256k, t.mid, t.gt512k].some((v) => typeof v !== 'number' || v <= 0)) {
            return reply
              .status(400)
              .send(error(400, 'per_call 模式必须提供完整 tieredCallPrices 三档(均大于 0)'))
          }
        }
        // 成本加成底线:成本已知时,任何一档零售价都不得低于成本 ×3;
        // 否则后台可以把媒体价改成负毛利,预扣时看着有价、实际每单赔钱。
        const costUnit = b.costUnitPrice
        if (typeof costUnit === 'number' && Number.isFinite(costUnit) && costUnit > 0) {
          const floor = costUnit * 3
          let lowest: number | null = null
          if (billingMode === 'per_image' || billingMode === 'per_video') {
            lowest = typeof b.perUnitPrice === 'number' ? b.perUnitPrice : null
          } else if (billingMode === 'per_call' && b.tieredCallPrices) {
            lowest = Math.min(
              b.tieredCallPrices.le256k,
              b.tieredCallPrices.mid,
              b.tieredCallPrices.gt512k,
            )
          }
          if (lowest !== null && lowest < floor) {
            return reply
              .status(400)
              .send(
                error(
                  400,
                  `零售价不能低于成本×3(成本 ${costUnit} 分/单位,最低 ${floor} 分/单位);请提高售价或修正成本价`,
                ),
              )
          }
        }
        // token 模式从 2026-11-26 起强制双价大于 0:系统内不再保留免费模型。
        if (billingMode === 'token') {
          const pin = b.inputTokenPrice
          const pout = b.outputTokenPrice
          if (typeof pin !== 'number' || typeof pout !== 'number' || pin <= 0 || pout <= 0) {
            return reply
              .status(400)
              .send(
                error(
                  400,
                  'token 模式必须提供大于 0 的 inputTokenPrice / outputTokenPrice;不再允许免费模型,输出不适用请改用 per_call',
                ),
              )
          }
        }
        const row = await upsertPricing({
          modelId: b.modelId,
          inputTokenPrice: b.inputTokenPrice ?? 0,
          outputTokenPrice: b.outputTokenPrice ?? 0,
          billingMode,
          perUnitPrice: b.perUnitPrice ?? null,
          costUnitPrice: b.costUnitPrice === undefined ? undefined : b.costUnitPrice,
          tieredCallPrices: b.tieredCallPrices ?? null,
          videoUnit: b.videoUnit ?? null,
          currency: b.currency,
        })
        return reply.send(success(row))
      } catch (e) {
        return reply.status(500).send(error(500, `定价写入失败: ${toUserFriendlyMessage(e)}`))
      }
    },
  )

  // GET /stats - Dashboard 统计卡片
  server.get(
    '/stats',
    {
      schema: {
        summary: 'Dashboard 统计卡片',
        description: '返回用户数、项目数、活跃会话数等概览统计',
        tags: ['admin'],
        response: buildResponseSchema(401, 403, 500),
      },
    },
    async (request, reply) => {
      try {
        const now = new Date()
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        const yesterdayStart = new Date(todayStart.getTime() - 86400000)

        const [
          totalUsers,
          totalProjects,
          activeSessions,
          todayNewUsers,
          yesterdayNewUsers,
          todayRevenueRow,
          todayNewProjects,
          yesterdayNewProjects,
        ] = await Promise.all([
          countUsers(),
          countProjects(),
          countActiveSessions(),
          db
            .select({ c: sql<number>`count(*)::int` })
            .from(users)
            .where(and(gte(users.createdAt, todayStart), notInternalUserSql(users.id))),
          db
            .select({ c: sql<number>`count(*)::int` })
            .from(users)
            .where(
              and(
                gte(users.createdAt, yesterdayStart),
                lt(users.createdAt, todayStart),
                notInternalUserSql(users.id),
              ),
            ),
          db
            .select({ total: sql<number>`coalesce(sum(amount), 0)::bigint` })
            .from(orders)
            .where(
              and(
                eq(orders.status, 'paid'),
                gte(orders.createdAt, todayStart),
                notInternalUserSql(orders.userId),
              ),
            ),
          db
            .select({ c: sql<number>`count(*)::int` })
            .from(projects)
            .where(and(gte(projects.createdAt, todayStart), notInternalUserSql(projects.userId))),
          db
            .select({ c: sql<number>`count(*)::int` })
            .from(projects)
            .where(
              and(
                gte(projects.createdAt, yesterdayStart),
                lt(projects.createdAt, todayStart),
                notInternalUserSql(projects.userId),
              ),
            ),
        ])

        const todayUsers = todayNewUsers[0]?.c ?? 0
        const yesterdayUsers = yesterdayNewUsers[0]?.c ?? 0
        const todayProjects = todayNewProjects[0]?.c ?? 0
        const yesterdayProjects = yesterdayNewProjects[0]?.c ?? 0
        const todayRevenue = Number((toSafeMoneyInt(todayRevenueRow[0]?.total) / 100).toFixed(2))

        // 昨日营收(单独查询,避免 Promise.all 过长)
        const yesterdayRevenueRow = await db
          .select({ total: sql<number>`coalesce(sum(amount), 0)::bigint` })
          .from(orders)
          .where(
            and(
              eq(orders.status, 'paid'),
              gte(orders.createdAt, yesterdayStart),
              lt(orders.createdAt, todayStart),
              notInternalUserSql(orders.userId),
            ),
          )
        const yesterdayRevenue = Number(
          (toSafeMoneyInt(yesterdayRevenueRow[0]?.total) / 100).toFixed(2),
        )

        return reply.send(
          success({
            totalUsers,
            totalProjects,
            todayRevenue,
            activeSessions,
            totalUsersChange: todayUsers - yesterdayUsers,
            totalProjectsChange: todayProjects - yesterdayProjects,
            todayRevenueChange: Number((todayRevenue - yesterdayRevenue).toFixed(2)),
            activeSessionsChange: 0, // 活跃会话变化率计算复杂,保持 0
          }),
        )
      } catch (e) {
        request.log.error({ err: e }, 'admin /stats 查询失败')
        return reply.status(500).send(error(500, '服务器内部错误'))
      }
    },
  )

  // GET /users - 分页查询用户（支持 search/role/status 筛选）
  server.get(
    '/users',
    {
      schema: {
        summary: '获取用户列表',
        description: '分页查询用户,支持 search/role/status/level 筛选',
        tags: ['admin'],
        querystring: {
          type: 'object',
          properties: {
            ...paginationQuerySchema,
            search: { type: 'string', description: '搜索关键词(可选)' },
            role: { type: 'integer', description: '角色 ID 筛选(可选)' },
            status: { type: 'integer', description: '状态筛选(可选)' },
            deptId: { type: 'integer', description: '部门 ID 筛选(可选)' },
            level: { type: 'integer', description: '会员等级筛选(可选 0-3)' },
          },
        },
        response: buildResponseSchema(400, 401, 403),
      },
    },
    async (request, reply) => {
      const parsed = listUsersQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { page, pageSize, search, role, status, includeDeleted, deptId, level } =
        parsed.data
      const { list, total } = await findUsers(
        page,
        pageSize,
        search,
        role,
        status,
        includeDeleted === true,
        deptId,
        level,
      )
      return reply.send(success({ list, total, page, pageSize }))
    },
  )

  // GET /users/:id - 单个用户详情
  server.get(
    '/users/:id',
    {
      schema: {
        summary: '获取用户详情',
        description: '获取单个用户详细信息',
        tags: ['admin'],
        params: {
          type: 'object',
          required: ['id'],
          properties: {
            // G-261(同 G-257 口径):JSON Schema 只声明类型,uuid 校验一律由 idParamSchema(Zod)做。
            // 此前 format:'uuid' 让 ajv 先拒,Fastify 默认错误体的 code 是字符串,与本路由 400 响应
            // schema(code:number)序列化不匹配 ⇒ 客户端错误被掩盖成 500(探针已证:
            // tests/g261-validation.test.ts 修复前 GET/PATCH/DELETE /users/not-a-uuid 实得 500)。
            id: { type: 'string', description: '用户 ID(UUID,服务端 Zod 校验)' },
          },
        },
        response: buildResponseSchema(400, 401, 403, 404),
      },
    },
    async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const user = await findUserByIdAdmin(parsed.data.id)
      if (!user) {
        return reply.status(404).send(error(404, '用户不存在'))
      }
      return reply.send(success({ user }))
    },
  )

  // PATCH /users/:id - 更新用户角色/状态/部门
  server.patch(
    '/users/:id',
    {
      schema: {
        summary: '更新用户角色/状态/部门',
        description: '更新用户角色(role)、状态(status)或部门(deptId),至少需提供一个',
        tags: ['admin'],
        params: {
          type: 'object',
          required: ['id'],
          properties: {
            // G-261:type-only,uuid 由 idParamSchema(Zod)校验(同 GET /users/:id)
            id: { type: 'string', description: '用户 ID(UUID,服务端 Zod 校验)' },
          },
        },
        body: {
          type: 'object',
          properties: {
            // G-261:minimum 属校验型约束(非法值走 ajv 先拒 ⇒ 500),一律交 updateUserBodySchema(Zod,int+min0)
            role: { type: 'integer', description: '角色 ID(服务端 Zod 校验)' },
            status: { type: 'integer', description: '用户状态(服务端 Zod 校验)' },
            deptId: { type: 'integer', nullable: true, description: '部门 ID' },
          },
        },
        response: buildResponseSchema(400, 401, 403, 404),
      },
    },
    async (request, reply) => {
      const parsedParams = idParamSchema.safeParse(request.params)
      if (!parsedParams.success) {
        return reply
          .status(400)
          .send(error(400, parsedParams.error.issues[0]?.message ?? '参数错误'))
      }

      const parsedBody = updateUserBodySchema.safeParse(request.body)
      if (!parsedBody.success) {
        return reply.status(400).send(error(400, parsedBody.error.issues[0]?.message ?? '参数错误'))
      }

      if (await isSystemAdminUser(parsedParams.data.id)) {
        return reply.status(403).send(error(403, '系统内置管理员不可修改'))
      }

      const existing = await findUserByIdAdmin(parsedParams.data.id)
      if (!existing) {
        return reply.status(404).send(error(404, '用户不存在'))
      }

      let updated = existing
      if (parsedBody.data.role !== undefined) {
        const r = await updateUserRole(parsedParams.data.id, parsedBody.data.role)
        if (r) updated = r
      }
      if (parsedBody.data.status !== undefined) {
        const r = await updateUserStatus(parsedParams.data.id, parsedBody.data.status)
        if (r) updated = r
      }
      if (parsedBody.data.deptId !== undefined) {
        const r = await updateUserDept(parsedParams.data.id, parsedBody.data.deptId)
        if (r) updated = r
      }

      return reply.send(success({ user: updated }))
    },
  )

  // POST /users - 管理员创建用户(需 nickname + password)
  //
  // F-132:schema 与 handler 曾互斥 —— JSON Schema 要求 `passwordHash` 且不含 `password`,
  // 而 handler 用 zod 的 `createUserBodySchema`(`password` 必填)并二次 `hashPassword`。
  // 结果:照文档传 passwordHash ⇒ zod 拒(zod 侧无该键);传 password ⇒ ajv 先拒(缺
  // passwordHash)⇒ **按文档创建用户必然 400**,而"传 passwordHash 以为存的是自己的哈希"
  // 则会被静默忽略。现统一为 `password`(明文入参、服务端哈希),`passwordHash` 不再接受 ——
  // 让客户端送预哈希值等于把"哈希由谁算"这条安全边界交给调用方,不接受。
  server.post(
    '/users',
    {
      schema: {
        summary: '管理员创建用户',
        description: '由管理员创建用户账号,需提供 nickname + password(服务端哈希);phone/email 可选',
        tags: ['admin'],
        body: {
          type: 'object',
          required: ['password', 'nickname'],
          additionalProperties: false,
          properties: {
            phone: { type: 'string', description: '手机号(可选,唯一)' },
            email: { type: 'string', format: 'email', description: '邮箱(可选,唯一)' },
            password: {
              type: 'string',
              minLength: 6,
              description: '登录密码(明文,服务端 bcrypt 哈希)',
            },
            nickname: { type: 'string', minLength: 1, description: '昵称' },
            roleId: { type: 'integer', minimum: 0, description: '角色 ID(可选,默认 0)' },
            status: { type: 'integer', minimum: 0, description: '状态(可选,默认 1)' },
            level: { type: 'integer', minimum: 0, maximum: 3, description: '会员等级(可选 0-3,默认 0)' },
          },
        },
        response: {
          201: {
            type: 'object',
            properties: {
              code: { type: 'number' },
              message: { type: 'string' },
              data: { type: 'object', additionalProperties: true },
            },
          },
          400: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
        },
      },
    },
    async (request, reply) => {
      const parsed = createUserBodySchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      if (!parsed.data.phone && !parsed.data.email) {
        return reply.status(400).send(error(400, 'phone 与 email 至少需提供一个'))
      }
      const user = await createUser({
        phone: parsed.data.phone,
        email: parsed.data.email,
        passwordHash: await hashPassword(parsed.data.password),
        nickname: parsed.data.nickname,
        roleId: parsed.data.roleId,
        status: parsed.data.status,
        level: parsed.data.level,
      } as CreateUserInput)
      return reply.status(201).send(success({ user }))
    },
  )

  // DELETE /users/:id - 软删除用户(status=3 注销,保留审计追溯)
  server.delete(
    '/users/:id',
    {
      schema: {
        summary: '软删除用户',
        description: '将用户 status 置为 3(注销),保留记录用于审计,可由管理员恢复',
        tags: ['admin'],
        params: {
          type: 'object',
          required: ['id'],
          properties: {
            // G-261:type-only,uuid 由 idParamSchema(Zod)校验(同 GET /users/:id)
            id: { type: 'string', description: '用户 ID(UUID,服务端 Zod 校验)' },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              code: { type: 'number' },
              message: { type: 'string' },
              data: {
                type: 'object',
                properties: {
                  user: { type: 'object', additionalProperties: true },
                },
              },
            },
          },
          400: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          403: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          404: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
        },
      },
    },
    async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      if (await isSystemAdminUser(parsed.data.id)) {
        return reply.status(403).send(error(403, '系统内置管理员不可删除'))
      }
      const user = await updateUserStatus(parsed.data.id, 3)
      if (!user) {
        return reply.status(404).send(error(404, '用户不存在'))
      }
      return reply.send(success({ user }))
    },
  )

  // GET /projects - 分页查询所有项目（含 owner 信息）
  server.get(
    '/projects',
    {
      schema: {
        summary: '获取项目列表',
        description: '分页查询所有项目(含 owner 信息)',
        tags: ['admin'],
        querystring: {
          type: 'object',
          properties: {
            ...paginationQuerySchema,
          },
        },
        response: buildResponseSchema(400, 401, 403),
      },
    },
    async (request, reply) => {
      const parsed = listProjectsQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { page, pageSize } = parsed.data
      const { list, total } = await findProjectsWithOwner(page, pageSize)
      return reply.send(success({ list, total, page, pageSize }))
    },
  )

  // GET /projects/:id - 项目详情(含 owner 信息)
  server.get('/projects/:id', async (request, reply) => {
    const parsed = projectIdParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const project = await findProjectByIdWithOwner(parsed.data.id)
    if (!project) return reply.status(404).send(error(404, '项目不存在'))
    return reply.send(success({ project }))
  })

  // POST /projects - 管理员创建项目(需指定 userId)
  server.post('/projects', async (request, reply) => {
    const parsed = createProjectBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const project = await createProjectAdmin(parsed.data)
    return reply.status(201).send(success({ project }))
  })

  // PATCH /projects/:id - 更新项目(name/description/status)
  server.patch('/projects/:id', async (request, reply) => {
    const paramParsed = projectIdParamSchema.safeParse(request.params)
    if (!paramParsed.success) {
      return reply.status(400).send(error(400, paramParsed.error.issues[0]?.message ?? '参数错误'))
    }
    const bodyParsed = updateProjectBodySchema.safeParse(request.body)
    if (!bodyParsed.success) {
      return reply.status(400).send(error(400, bodyParsed.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findProjectByIdWithOwner(paramParsed.data.id)
    if (!existing) return reply.status(404).send(error(404, '项目不存在'))
    const project = await updateProjectAdmin(paramParsed.data.id, bodyParsed.data)
    return reply.send(success({ project }))
  })

  // DELETE /projects/:id - 删除项目(级联删除项目下文件)
  server.delete('/projects/:id', async (request, reply) => {
    const paramParsed = projectIdParamSchema.safeParse(request.params)
    if (!paramParsed.success) {
      return reply.status(400).send(error(400, paramParsed.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findProjectByIdWithOwner(paramParsed.data.id)
    if (!existing) return reply.status(404).send(error(404, '项目不存在'))
    const removed = await deleteProjectAdmin(paramParsed.data.id)
    return reply.send(success({ id: paramParsed.data.id, deleted: removed }))
  })

  // ============================================================================
  // R77 真实补建:Top 5 最高 ROI 缺失端点(admin-audit-report.md)
  // ============================================================================

  // POST /users/:id/resetPwd - 管理员重置用户密码(前端 ResetPasswordDialog 使用)
  // R78 修复: 此前引用未定义的 userIdParamSchema, 改用已定义的 idParamSchema (L64)
  server.post('/users/:id/resetPwd', async (request, reply) => {
    const paramParsed = idParamSchema.safeParse(request.params)
    if (!paramParsed.success) {
      return reply.status(400).send(error(400, paramParsed.error.issues[0]?.message ?? '参数错误'))
    }
    const bodyParsed = z
      .object({ newPassword: z.string().min(6, '新密码至少 6 位') })
      .safeParse(request.body)
    if (!bodyParsed.success) {
      return reply.status(400).send(error(400, bodyParsed.error.issues[0]?.message ?? '参数错误'))
    }
    const user = await findUserByIdAdmin(paramParsed.data.id)
    if (!user) return reply.status(404).send(error(404, '用户不存在'))
    // 2026-12-22 根治:内置管理员密码只能由 reset:admin-password 运维命令轮换,
    // 任何管理端接口(包括内置管理员本人调用)都不得改其 password_hash。
    if (await rejectSystemAdminPasswordChange(paramParsed.data.id, reply)) return
    const passwordHash = await hashPassword(bodyParsed.data.newPassword)
    const { db } = await import('../db/index.js')
    const { users } = await import('@ihui/database')
    const { eq } = await import('drizzle-orm')
    await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, paramParsed.data.id))
    // 改密后旧 refresh token 仍可续签,必须与自助改密(auth.ts)同一出口统一吊销。
    await revokeAllUserRefreshTokens(paramParsed.data.id)
    return reply.send(success({ id: paramParsed.data.id, reset: true }))
  })

  // 注: GET /dept/list 已在 routes/admin-sys.ts adminSysRoutes 的 /dept 子前缀中定义
  // 此处历史简化版于 R83 删除, 解决 FST_ERR_DUPLICATED_ROUTE 启动崩溃

  // 注: GET /agreements 已在 routes/admin-agreements.ts adminAgreementsRoutes 中定义
  // 此处历史简化版于 R83 删除, 解决 FST_ERR_DUPLICATED_ROUTE 启动崩溃

  // 注: GET /advertise 已在 routes/admin-content-routes.ts adminContentRoutes 中定义
  // 此处历史简化版于 R83 删除, 解决 FST_ERR_DUPLICATED_ROUTE 启动崩溃

  // GET /article - 文章分页列表(前端 articles 页面使用)
  server.get('/article', async (request, reply) => {
    try {
      const { findArticles } = await import('../db/admin-queries.js')
      const q = (request.query ?? {}) as { page?: string; pageSize?: string; status?: string }
      const page = Math.max(1, Math.floor(Number(q.page) || 1))
      const pageSize = Math.min(100, Math.max(1, Math.floor(Number(q.pageSize) || 20)))
      const { list, total } = await findArticles({
        page,
        pageSize,
        ...(q.status ? { status: Number(q.status) } : {}),
      })
      return reply.send(success({ list, total, page, pageSize }))
    } catch (e) {
      return reply.status(500).send(error(500, `文章列表查询失败: ${toUserFriendlyMessage(e)}`))
    }
  })

  // ============================================================================
  // R78 真实补建:Top 6-15 缺失端点(admin-audit-report.md)
  // ============================================================================

  // GET /agent-rule - 智能体规则列表(前端 admin/agent-rule/ 使用,原后端仅有 POST/PUT/DELETE)
  server.get('/agent-rule', async (request, reply) => {
    try {
      const q = (request.query ?? {}) as {
        page?: string
        pageSize?: string
        agentId?: string
        status?: string
      }
      const page = Math.max(1, Math.floor(Number(q.page) || 1))
      const pageSize = Math.min(100, Math.max(1, Math.floor(Number(q.pageSize) || 20)))
      const { db } = await import('../db/index.js')
      const { agentRule } = await import('@ihui/database')
      const { and, eq, desc, sql } = await import('drizzle-orm')
      const conds: DrizzleSQL[] = []
      if (q.agentId) conds.push(eq(agentRule.agentId, q.agentId))
      if (q.status !== undefined && q.status !== '')
        conds.push(eq(agentRule.status, Number(q.status)))
      const where = conds.length ? and(...conds) : undefined
      const [list, totalRows] = await Promise.all([
        db
          .select()
          .from(agentRule)
          .where(where)
          .orderBy(desc(agentRule.createdAt))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(agentRule)
          .where(where),
      ])
      return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
    } catch (e) {
      return reply
        .status(500)
        .send(error(500, `智能体规则列表查询失败: ${toUserFriendlyMessage(e)}`))
    }
  })

  // GET /agent-task - 智能体任务列表(前端 admin/agent-task/ 使用)
  server.get('/agent-task', async (request, reply) => {
    try {
      const q = (request.query ?? {}) as {
        page?: string
        pageSize?: string
        agentId?: string
        status?: string
      }
      const page = Math.max(1, Math.floor(Number(q.page) || 1))
      const pageSize = Math.min(100, Math.max(1, Math.floor(Number(q.pageSize) || 20)))
      const { db } = await import('../db/index.js')
      const { agentTasks } = await import('@ihui/database')
      const { and, eq, desc, sql } = await import('drizzle-orm')
      const conds: DrizzleSQL[] = []
      if (q.agentId) conds.push(eq(agentTasks.agentId, q.agentId))
      if (q.status) conds.push(eq(agentTasks.status, q.status))
      const where = conds.length ? and(...conds) : undefined
      const [list, totalRows] = await Promise.all([
        db
          .select()
          .from(agentTasks)
          .where(where)
          .orderBy(desc(agentTasks.createdAt))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(agentTasks)
          .where(where),
      ])
      return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
    } catch (e) {
      return reply
        .status(500)
        .send(error(500, `智能体任务列表查询失败: ${toUserFriendlyMessage(e)}`))
    }
  })

  // 注: GET /edu/classes/schedules 已在 routes/admin-auth-edu-routes.ts adminAuthEduRoutes 中定义
  // 此处历史简化版于 R83 删除, 解决 FST_ERR_DUPLICATED_ROUTE 启动崩溃

  // 注: GET /certificates + GET /certificates/templates 已在 routes/certificate.ts adminCertificateRoutes 中定义
  // 此处历史简化版于 R83 删除, 解决 FST_ERR_DUPLICATED_ROUTE 启动崩溃

  // GET /edu/classes/:id/members - 班级成员列表(前端 admin/edu/ 使用, R81 真实化)
  // 真实查 edu_classes_members 表(关联 users 取昵称/邮箱)
  server.get('/edu/classes/:id/members', async (request, reply) => {
    try {
      const idParsed = z
        .object({ id: z.uuid({ error: '无效的班级 ID' }) })
        .safeParse(request.params)
      if (!idParsed.success) {
        return reply.status(400).send(error(400, idParsed.error.issues[0]?.message ?? '参数错误'))
      }
      const rawQuery = (request.query ?? {}) as { page?: string | number; pageSize?: string | number }
      const page = Math.max(1, Math.floor(Number(rawQuery.page) || 1))
      const pageSize = Math.min(100, Math.max(1, Math.floor(Number(rawQuery.pageSize) || 10)))
      const { eduClassesMembers, users } = await import('@ihui/database')
      const { dbRead } = await import('../db/index.js')
      const { eq, desc, sql } = await import('drizzle-orm')
      const [list, totalRows] = await Promise.all([
        dbRead
          .select({
            id: eduClassesMembers.id,
            classId: eduClassesMembers.classId,
            userId: eduClassesMembers.userId,
            role: eduClassesMembers.role,
            joinedAt: eduClassesMembers.joinedAt,
            status: eduClassesMembers.status,
            userNickname: users.nickname,
            userEmail: users.email,
          })
          .from(eduClassesMembers)
          .leftJoin(users, eq(eduClassesMembers.userId, users.id))
          .where(eq(eduClassesMembers.classId, idParsed.data.id))
          .orderBy(desc(eduClassesMembers.joinedAt))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
        dbRead
          .select({ count: sql<number>`count(*)::int` })
          .from(eduClassesMembers)
          .where(eq(eduClassesMembers.classId, idParsed.data.id)),
      ])
      return reply.send(
        success({
          list,
          total: totalRows[0]?.count ?? 0,
          page,
          pageSize,
          classId: idParsed.data.id,
        }),
      )
    } catch (e) {
      return reply.status(500).send(error(500, `班级成员查询失败: ${toUserFriendlyMessage(e)}`))
    }
  })

  // 注: GET /learn/signups 已在 routes/learn.ts adminLearnRoutes 中定义(zod 严格验证版)
  // 此处历史简化版于 R83 删除, 解决 FST_ERR_DUPLICATED_ROUTE 启动崩溃

  // 注: GET /learn/invoices 已在 routes/learn.ts adminLearnRoutes 中定义
  // 此处历史简化版于 R83 删除, 解决 FST_ERR_DUPLICATED_ROUTE 启动崩溃

  // 注: GET /course/pay-logs 已在 routes/zhs-course.ts adminZhsCourseRoutes
  // (通过 fastify.register(zhsCourseRoutes) 嵌套引入 /pay-logs at L541) 中定义
  // 此处历史简化版于 R83 删除, 解决 FST_ERR_DUPLICATED_ROUTE 启动崩溃

  // GET /reports/signup - 报名统计报表(前端 admin/reports/ 使用,基于 lessonSignUps 聚合)
  server.get('/reports/signup', async (request, reply) => {
    try {
      const q = (request.query ?? {}) as { startDate?: string; endDate?: string }
      const { getLessonSignReport } = await import('../db/learn-queries.js')
      const data = await getLessonSignReport({
        ...(q.startDate ? { startDate: q.startDate } : {}),
        ...(q.endDate ? { endDate: q.endDate } : {}),
      })
      return reply.send(success({ report: data }))
    } catch (e) {
      return reply.status(500).send(error(500, `报名报表查询失败: ${toUserFriendlyMessage(e)}`))
    }
  })

  // GET /token-balance/metrics 由 token-balance-service.ts 注册(真实实现,VIP 折扣实时计数器)
  // 此处原 501 stub 已删除,避免与 token-balance-service.ts:267 路由重复声明冲突
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

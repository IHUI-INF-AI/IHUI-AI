// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /api/admin/relay/pricing 模型价格历史 + 限时折扣调度 + 动态调价建议
 * (2026-08-01 立,P0 网关造血能力对齐批次)。
 *
 * 端点清单:
 * 1. GET    /admin/relay/pricing/history         — 价格历史(趋势曲线,?modelId=xxx&days=30)
 * 2. POST   /admin/relay/pricing/history         — 记录调价(改倍率时调,写历史快照)
 * 3. GET    /api/admin/relay/pricing/discounts     — 列限时折扣(?enabled=&modelId=)
 * 4. POST   /api/admin/relay/pricing/discounts     — 建折扣(预设)
 * 5. PATCH  /api/admin/relay/pricing/discounts/:id — 改折扣
 * 6. DELETE /api/admin/relay/pricing/discounts/:id — 删折扣
 * 7. GET    /admin/relay/pricing/suggestions     — 动态调价建议(按 7d 利润率)
 *
 * 全部 requireAdmin。复用 model_price_history + price_discount_schedules 表 +
 * price-history-service.ts。
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { success, error, emptyToUndefined } from '../../utils/response.js'
import { booleanStringSchemaOptional } from '../../utils/parse-boolean.js'
import { requireAdminWithoutTotp } from '../../plugins/require-permission.js'
import { idParamSchema } from './_shared.js'
import { isUuidString } from '../../utils/uuid.js'
import {
  recordPriceChange,
  getPriceHistory,
  listDiscountSchedules,
  createDiscountSchedule,
  updateDiscountSchedule,
  deleteDiscountSchedule,
  getPricingSuggestions,
} from '../../services/price-history-service.js'
import { invalidatePointsPromotions } from '../../services/points-promotion-resolver.js'
import {
  getLiveProfitReport,
  resolveLiveProfitRange,
  type LiveProfitWindow,
} from '../../services/model-pricing-admin.js'
import {
  buildMonitorInsights,
  collectModelMultiplierAnalysis,
} from '../../services/model-live-analysis.js'
import { collectLiveModelConnectivity } from '../../services/ai-model-telemetry-v2.js'
import { buildLiveReconciliation } from '../../services/model-live-reconciliation.js'
import {
  MAX_PROMOTION_DISCOUNT_MULTIPLIER,
  MIN_PROMOTION_DISCOUNT_MULTIPLIER,
} from '../../services/points-promotion.js'

// =============================================================================
// Zod 校验 schema
// =============================================================================

const historyQuerySchema = z.object({
  modelId: z.transform(emptyToUndefined).pipe(z.string().min(1).max(128)),
  days: z.transform(emptyToUndefined).pipe(z.coerce.number().int().min(0).max(365).optional()),
})

const recordHistoryBodySchema = z.object({
  modelId: z.string().min(1, 'model_id 不能为空').max(128),
  inputTokenPriceCents: z.number().int().min(0, '输入单价不能为负'),
  outputTokenPriceCents: z.number().int().min(0, '输出单价不能为负'),
  relayMultiplier: z.number().min(0.01, '倍率必须 > 0').max(99.99, '倍率不能超过 99.99'),
  reason: z.string().max(256).optional(),
  changedBy: z.uuid().optional(),
})

const listDiscountsQuerySchema = z.object({
  // P1 修复(2026-08-06):z.coerce.boolean() 将 "false"/"0" 解析为 true,改用严格布尔 schema
  enabled: booleanStringSchemaOptional,
  modelId: z.transform(emptyToUndefined).pipe(z.string().max(128).optional()),
})

/**
 * 限时活动折扣只允许 0.60~1.00:日常倍率=成本×3,最低 6 折后仍为成本×1.8,
 * 保留正毛利;活动价展示与实际扣费同源。
 */
const discountMultiplierSchema = z
  .number()
  .min(MIN_PROMOTION_DISCOUNT_MULTIPLIER, '活动折扣最低 0.60(6 折,成本×1.8 毛利保护线)')
  .max(MAX_PROMOTION_DISCOUNT_MULTIPLIER, '活动折扣不能超过 1.00(不允许活动加价)')

const createDiscountBodySchema = z.object({
  name: z.string().min(1, '名称不能为空').max(128),
  /** null=全部模型,不传默认 null */
  modelId: z.string().max(128).nullable().optional(),
  /** 0.80 = 8 折,允许区间 0.60~1.00 */
  discountMultiplier: discountMultiplierSchema,
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  enabled: z.boolean().optional(),
  createdBy: z.uuid().optional(),
})

const updateDiscountBodySchema = z.object({
  name: z.string().min(1).max(128).optional(),
  modelId: z.string().max(128).nullable().optional(),
  discountMultiplier: discountMultiplierSchema.optional(),
  startsAt: z.transform(emptyToUndefined).pipe(z.iso.datetime().optional()),
  endsAt: z.transform(emptyToUndefined).pipe(z.iso.datetime().optional()),
  enabled: z.boolean().optional(),
})

// =============================================================================
// 路由
// =============================================================================

const LIVE_WINDOWS: readonly LiveProfitWindow[] = ['1h', 'today', '24h', '7d', '30d']
// 同一窗口 2 秒短缓存 + 并发合并：页面 5 秒轮询且多管理员同时打开时不重复扫全表。
const livePayloadCache = new Map<string, { expiresAt: number; payload: unknown }>()
const livePayloadPending = new Map<string, Promise<unknown>>()

const adminRelayPricingRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdminWithoutTotp)

  // ===== 0. GET /api/admin/ai-pricing/live — 模型成本利润实时监控 =====
  // 平台运维的模型与定价运营面,走 requireAdminWithoutTotp(2026-12-22 机主决定),
  // 与下方价格/折扣管理同权限口径;原先挂在 routes/admin.ts 会被全局 TOTP 闸 403 挡住。
  server.get(
    '/ai-pricing/live',
    {
      schema: {
        summary: '模型成本利润实时监控',
        description:
          '按窗口 1h/today/24h/7d/30d 实时聚合:LLM 中转实收与留痕参考成本（真实成本仅计入已核验来源）、平台网关上游成本、媒体实收与成本、消费端 AI 积分收支;' +
          '已退款调用不计入实收/成本/毛利并单独列示;成本未知部分只计收入不计毛利,明示全量成本留痕率与缺口。',
        tags: ['admin'],
      },
    },
    async (request, reply) => {
      const q = request.query as Record<string, string | undefined>
      const raw = q['window']
      if (raw !== undefined && !LIVE_WINDOWS.includes(raw as LiveProfitWindow)) {
        return reply
          .status(400)
          .send(error(400, 'window 仅支持 1h/today/24h/7d/30d', 'VALIDATION_FAILED'))
      }
      const window: LiveProfitWindow = (raw as LiveProfitWindow | undefined) ?? 'today'
      const rawLimit = q['limit'] ? Number(q['limit']) : undefined
      const limit = Number.isFinite(rawLimit) ? rawLimit : undefined
      const cacheKey = `${window}:${limit ?? 'all'}`
      const hit = livePayloadCache.get(cacheKey)
      if (hit && hit.expiresAt > Date.now()) return reply.send(success(hit.payload))
      const buildPayload = async (): Promise<unknown> => {
        const range = resolveLiveProfitRange(window)
        const [profit, connectivity, allTraffic] = await Promise.all([
          getLiveProfitReport({ window, limit, until: range.until }),
          collectLiveModelConnectivity(range),
          collectLiveModelConnectivity(range, { includeInternal: true }),
        ])
        const multiplierAnalysis = await collectModelMultiplierAnalysis({
          range,
          rows: profit.rows,
        })
        const insights = buildMonitorInsights({
          profit,
          multiplier: multiplierAnalysis,
          connectivity,
        })
        const reconciliation = buildLiveReconciliation({
          generatedAt: profit.generatedAt,
          profit,
          allTraffic,
        })
        if (!reconciliation.ok) {
          request.log.error(
            { anomalies: reconciliation.anomalies, window },
            '[model-live-reconciliation] 实时监控数据对账发现异常',
          )
        }
        return {
          ...profit,
          multiplierAnalysis,
          connectivity,
          allTraffic,
          reconciliation,
          insights,
          monitorUrl: `/admin/monitor/panels?view=pnl&window=${window}`,
        }
      }
      let pending = limit === undefined ? livePayloadPending.get(cacheKey) : undefined
      if (!pending) {
        pending = buildPayload()
        if (limit === undefined) {
          livePayloadPending.set(cacheKey, pending)
          void pending
            .finally(() => {
              if (livePayloadPending.get(cacheKey) === pending) livePayloadPending.delete(cacheKey)
            })
            .catch(() => {})
        }
      }
      try {
        const payload = await pending
        if (limit === undefined) {
          livePayloadCache.set(cacheKey, { expiresAt: Date.now() + 2000, payload })
        }
        return reply.send(success(payload))
      } catch (e) {
        request.log.error(e)
        return reply.status(500).send(error(500, '查询模型经营实时监控失败'))
      }
    },
  )

  // ===== 1. GET /admin/relay/pricing/history — 价格历史 =====
  server.get('/relay/pricing/history', async (request, reply) => {
    const q = historyQuerySchema.safeParse(request.query)
    if (!q.success) {
      return reply.status(400).send(error(400, q.error.issues[0]?.message ?? '参数错误'))
    }

    try {
      const list = await getPriceHistory(q.data.modelId, q.data.days)
      return reply.send(success({ list, total: list.length }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询价格历史失败'))
    }
  })

  // ===== 2. POST /admin/relay/pricing/history — 记录调价 =====
  server.post('/relay/pricing/history', async (request, reply) => {
    const parsed = recordHistoryBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    try {
      await recordPriceChange({
        modelId: parsed.data.modelId,
        inputTokenPriceCents: parsed.data.inputTokenPriceCents,
        outputTokenPriceCents: parsed.data.outputTokenPriceCents,
        relayMultiplier: parsed.data.relayMultiplier,
        reason: parsed.data.reason,
        changedBy: parsed.data.changedBy,
      })
      return reply.status(201).send(success({ recorded: true }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '记录调价历史失败'))
    }
  })

  // ===== 3. GET /admin/relay/pricing/discounts — 列限时折扣 =====
  server.get('/relay/pricing/discounts', async (request, reply) => {
    const q = listDiscountsQuerySchema.safeParse(request.query)
    if (!q.success) {
      return reply.status(400).send(error(400, q.error.issues[0]?.message ?? '参数错误'))
    }

    try {
      const list = await listDiscountSchedules({
        enabled: q.data.enabled,
        modelId: q.data.modelId,
      })
      return reply.send(success({ list, total: list.length }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询限时折扣失败'))
    }
  })

  // ===== 4. POST /admin/relay/pricing/discounts — 建折扣 =====
  server.post('/relay/pricing/discounts', async (request, reply) => {
    const parsed = createDiscountBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    // 校验时间窗口
    const startsAt = new Date(parsed.data.startsAt)
    const endsAt = new Date(parsed.data.endsAt)
    if (endsAt <= startsAt) {
      return reply.status(400).send(error(400, 'endsAt 必须晚于 startsAt'))
    }

    try {
      const row = await createDiscountSchedule({
        name: parsed.data.name,
        modelId: parsed.data.modelId ?? null,
        discountMultiplier: parsed.data.discountMultiplier,
        startsAt,
        endsAt,
        enabled: parsed.data.enabled ?? true,
        createdBy: parsed.data.createdBy,
      })
      invalidatePointsPromotions()
      return reply.status(201).send(success(row))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '创建限时折扣失败'))
    }
  })

  // ===== 5. PATCH /admin/relay/pricing/discounts/:id — 改折扣 =====
  server.patch('/relay/pricing/discounts/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '无效的 ID'))
    if (!isUuidString(p.data.id)) return reply.status(400).send(error(400, 'id 格式不正确'))
    const parsed = updateDiscountBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    if (Object.keys(parsed.data).length === 0) {
      return reply.status(400).send(error(400, '至少更新一个字段'))
    }

    // 校验时间窗口(若同时传了 startsAt/endsAt)
    const startsAt = parsed.data.startsAt ? new Date(parsed.data.startsAt) : undefined
    const endsAt = parsed.data.endsAt ? new Date(parsed.data.endsAt) : undefined
    if (startsAt && endsAt && endsAt <= startsAt) {
      return reply.status(400).send(error(400, 'endsAt 必须晚于 startsAt'))
    }

    try {
      const row = await updateDiscountSchedule(p.data.id, {
        name: parsed.data.name,
        modelId: parsed.data.modelId,
        discountMultiplier: parsed.data.discountMultiplier,
        startsAt,
        endsAt,
        enabled: parsed.data.enabled,
      })
      if (!row) return reply.status(404).send(error(404, '折扣不存在'))
      invalidatePointsPromotions()
      return reply.send(success(row))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '更新限时折扣失败'))
    }
  })

  // ===== 6. DELETE /admin/relay/pricing/discounts/:id — 删折扣 =====
  server.delete('/relay/pricing/discounts/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '无效的 ID'))
    // 形状闸(2026-09-28 普查收口):下面这些 :id 最终会被喂进 uuid 列,非 uuid 字面量让 Postgres
    // 抛 22P02 invalid input syntax for type uuid,而未被兜住就是 500 —— 于是"这条不存在"与
    // "服务坏了"在响应上完全同形。判据只有一份(utils/uuid.ts 的 isUuidString),闸必须在进 SQL 之前。
    if (!isUuidString(p.data.id)) return reply.status(400).send(error(400, 'id 格式不正确'))

    try {
      const deleted = await deleteDiscountSchedule(p.data.id)
      if (!deleted) return reply.status(404).send(error(404, '折扣不存在'))
      invalidatePointsPromotions()
      return reply.send(success({ id: p.data.id, deleted: true }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '删除限时折扣失败'))
    }
  })

  // ===== 7. GET /admin/relay/pricing/suggestions — 动态调价建议 =====
  server.get('/relay/pricing/suggestions', async (request, reply) => {
    try {
      const list = await getPricingSuggestions()
      return reply.send(success({ list, total: list.length }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '生成调价建议失败'))
    }
  })
}

export default adminRelayPricingRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

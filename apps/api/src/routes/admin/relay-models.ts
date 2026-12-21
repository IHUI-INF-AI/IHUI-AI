// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /api/admin/relay/models 网关模型管理(P0-5b,2026-07-29 立)。
 *
 * 端点清单:
 * 1. GET    /admin/relay/models         — 网关模型列表(分页 + 筛选上架/厂商/搜索)
 * 2. POST   /admin/relay/models         — 添加模型到网关(关联 aiModelConfigModels)
 * 3. PUT    /admin/relay/models/:id     — 更新定价倍率/上下架/可见性/排序
 * 4. DELETE /admin/relay/models/:id     — 下架模型(isRelayPublic=false,不删行)
 * 5. POST   /admin/relay/models/:id/toggle — 快速上下架切换
 * 6. GET    /admin/relay/models/stats   — 统计(总模型数/上架数/厂商分布/近 30 天调用量)
 *
 * 复用 ai_model_config_models 表 + isRelayPublic/relayPriceMultiplier/relaySortOrder/relayDisplayName 字段。
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { eq, and, or, ilike, desc, sql, gte, isNull, inArray, type SQL } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { dbRead } from '../../db/index.js'
import { aiModelConfigModels, aiModelConfig, llmCallLogs } from '@ihui/database'
import { success, error, emptyToUndefined } from '../../utils/response.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import { paginationSchema, idParamSchema } from './_shared.js'
import { isRelayProviderCode } from '../../services/relay-account-format.js'
import { ensureProviderConfigRow } from '../../jobs/relay-models-sync.js'
import {
  invalidatePointsMultiplierOverrides,
  loadPointsMultiplierOverrides,
  lookupPointsMultiplierOverride,
} from '../../services/points-multiplier-resolver.js'
import {
  findPointsMultiplierGroupMembers,
  fromDisplayPointsMultiplier,
  inferPointsMultiplier,
  parsePointsMultiplierOverride,
  toDisplayPointsMultiplier,
} from '../../services/points-multiplier.js'
import { assertPricedForPublish } from '../../services/model-pricing-admin.js'

const listQuerySchema = paginationSchema.extend({
  /** 上架状态:all / public / private */
  status: z.transform(emptyToUndefined).pipe(z.enum(['all', 'public', 'private']).optional()),
  /** 厂商筛选(providerCode) */
  provider: z.transform(emptyToUndefined).pipe(z.string().max(64).optional()),
  /** configId 筛选(关联到指定 ai_model_config) */
  configId: z.transform(emptyToUndefined).pipe(z.coerce.number().int().optional()),
})

const createBodySchema = z.object({
  /** 关联 aiModelConfigModels.id(将现有模型上架到网关) */
  modelRowId: z.number().int().positive(),
  /** 网关定价倍率(1.0=原价,1.2=加价 20%) */
  relayPriceMultiplier: z.string().max(20).optional(),
  /** 网关展示排序(越小越靠前) */
  relaySortOrder: z.number().int().optional(),
  /** 网关展示名(为空用 displayName/modelId) */
  relayDisplayName: z.string().max(256).optional(),
})

const updateBodySchema = z.object({
  isRelayPublic: z.boolean().optional(),
  relayPriceMultiplier: z.string().max(20).optional(),
  pointsMultiplier: z.number().min(0).max(100000).optional(),
  relaySortOrder: z.number().int().optional(),
  relayDisplayName: z.string().max(256).nullable().optional(),
})

/**
 * 上架前置校验(2026-11-23):只有全局配置(owner_uuid IS NULL)下的模型行
 * 才允许 is_relay_public=true。owner 名下的 BYOK/号池行即使被历史数据标成
 * public,也必须在所有公开目录/路由被过滤掉;这里从写入侧堵住复发。
 */
async function isGlobalConfigModelRow(modelRowId: number): Promise<boolean> {
  const [row] = await dbRead
    .select({ ownerUuid: aiModelConfig.ownerUuid })
    .from(aiModelConfigModels)
    .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
    .where(eq(aiModelConfigModels.id, modelRowId))
    .limit(1)
  return row?.ownerUuid === null
}

/**
 * 上架前价格闸门(2026-11-26 全收费):
 * 任何把 isRelayPublic 从 false 翻到 true 的入口都必须先过这里。
 * 未定价模型即使被手动点「上架」也拒绝,避免零价/缺价模型进入售卖面。
 */
async function publishPriceError(modelRowId: number): Promise<string | null> {
  const check = await assertPricedForPublish(modelRowId)
  return check.ok ? null : (check.reason ?? '模型未定价,不能上架')
}

/** BYOK 抽成率更新(0~1,3 位小数;0.10=10%) */
const commissionUpdateSchema = z.object({
  byokCommissionRate: z
    .number()
    .min(0, '抽成率不能小于 0')
    .max(1, '抽成率不能大于 1')
    .refine((v) => Math.round(v * 1000) === v * 1000, '最多 3 位小数'),
})

/** 全局 provider BYOK 抽成配置行(owner_uuid IS NULL) */
interface CommissionRow {
  providerCode: string
  byokCommissionRate: number
  isEnabled: boolean
}

const relayModelsRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  // ===== 1. GET /admin/relay/models — 网关模型列表 =====
  server.get('/admin/relay/models', async (request, reply) => {
    const q = listQuerySchema.safeParse(request.query)
    if (!q.success)
      return reply.status(400).send(error(400, q.error.issues[0]?.message ?? '参数错误'))
    const { page, pageSize, search, status, provider, configId } = q.data

    const conds: SQL[] = []
    if (status === 'public') conds.push(eq(aiModelConfigModels.isRelayPublic, true))
    if (status === 'private') conds.push(eq(aiModelConfigModels.isRelayPublic, false))
    if (configId) conds.push(eq(aiModelConfigModels.configId, configId))
    if (provider) conds.push(eq(aiModelConfig.providerCode, provider))
    const where = conds.length > 0 ? and(...conds) : undefined

    const searchCond = search
      ? or(
          ilike(aiModelConfigModels.modelId, `%${search}%`),
          ilike(aiModelConfigModels.displayName, `%${search}%`),
          ilike(aiModelConfigModels.relayDisplayName, `%${search}%`),
        )
      : undefined

    const finalWhere = searchCond && where ? and(where, searchCond) : (where ?? searchCond)

    try {
      const [list, totalRows] = await Promise.all([
        dbRead
          .select({
            id: aiModelConfigModels.id,
            configId: aiModelConfigModels.configId,
            modelId: aiModelConfigModels.modelId,
            displayName: aiModelConfigModels.displayName,
            enabled: aiModelConfigModels.enabled,
            inputPricePer1k: aiModelConfigModels.inputPricePer1k,
            outputPricePer1k: aiModelConfigModels.outputPricePer1k,
            contextLength: aiModelConfigModels.contextLength,
            isRelayPublic: aiModelConfigModels.isRelayPublic,
            pointsMultiplier: aiModelConfigModels.pointsMultiplier,
            relayPriceMultiplier: aiModelConfigModels.relayPriceMultiplier,
            relaySortOrder: aiModelConfigModels.relaySortOrder,
            relayDisplayName: aiModelConfigModels.relayDisplayName,
            updatedAt: aiModelConfigModels.updatedAt,
            providerCode: aiModelConfig.providerCode,
            configName: aiModelConfig.name,
            configEnabled: aiModelConfig.enabled,
          })
          .from(aiModelConfigModels)
          .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
          .where(finalWhere)
          .orderBy(
            desc(aiModelConfigModels.isRelayPublic),
            aiModelConfigModels.relaySortOrder,
            aiModelConfigModels.modelId,
          )
          .limit(pageSize)
          .offset((page - 1) * pageSize),
        dbRead
          .select({ c: sql<number>`count(*)::int` })
          .from(aiModelConfigModels)
          .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
          .where(finalWhere),
      ])
      // 2026-12-21:平台运维列表与用户选择器、扣费同源——同逻辑模型全渠道显示同一基准倍率，
      // 不再把各通道原始/遗留 1.00x 直接暴露成不同价格。
      const overrides = await loadPointsMultiplierOverrides()
      const hydrated = list.map((row) => {
        const canonical = lookupPointsMultiplierOverride(overrides, row.modelId, row.displayName)
        const value =
          canonical ??
          parsePointsMultiplierOverride(row.pointsMultiplier) ??
          inferPointsMultiplier(row.modelId)
        // 2026-12-21:列表与用户选择器同一展示刻度（扣费口径 ÷ 30），后台改价按同一刻度写回。
        return { ...row, pointsMultiplier: toDisplayPointsMultiplier(value).toFixed(4) }
      })
      return reply.send(success({ list: hydrated, total: totalRows[0]?.c ?? 0, page, pageSize }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询网关模型列表失败'))
    }
  })

  // ===== 6. GET /admin/relay/models/stats — 统计(放在 :id 之前避免路由冲突) =====
  server.get('/admin/relay/models/stats', async (_request, reply) => {
    try {
      const [totalRow] = await dbRead
        .select({ total: sql<number>`count(*)::int` })
        .from(aiModelConfigModels)
      const [publicRow] = await dbRead
        .select({ total: sql<number>`count(*)::int` })
        .from(aiModelConfigModels)
        .where(eq(aiModelConfigModels.isRelayPublic, true))

      // 厂商分布
      const providerDist = await dbRead
        .select({
          providerCode: aiModelConfig.providerCode,
          count: sql<number>`count(*)::int`,
        })
        .from(aiModelConfigModels)
        .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
        .where(eq(aiModelConfigModels.isRelayPublic, true))
        .groupBy(aiModelConfig.providerCode)
        .orderBy(desc(sql`count(*)::int`))

      // 近 30 天调用量
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      const [callRow] = await dbRead
        .select({
          callCount: sql<number>`count(*)::int`,
          totalTokens: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}), 0)::bigint::int`,
        })
        .from(llmCallLogs)
        .where(gte(llmCallLogs.createdAt, thirtyDaysAgo))

      return reply.send(
        success({
          totalModels: totalRow?.total ?? 0,
          publicModels: publicRow?.total ?? 0,
          privateModels: (totalRow?.total ?? 0) - (publicRow?.total ?? 0),
          providerDistribution: providerDist,
          last30dCalls: callRow?.callCount ?? 0,
          last30dTokens: callRow?.totalTokens ?? 0,
        }),
      )
    } catch (e) {
      _request.log.error(e)
      return reply.status(500).send(error(500, '查询网关统计失败'))
    }
  })

  // ===== 2. POST /admin/relay/models — 添加模型到网关(上架现有 modelRowId) =====
  server.post('/admin/relay/models', async (request, reply) => {
    const parsed = createBodySchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const { modelRowId, relayPriceMultiplier, relaySortOrder, relayDisplayName } = parsed.data

    try {
      if (!(await isGlobalConfigModelRow(modelRowId))) {
        return reply
          .status(400)
          .send(error(400, '只有全局配置(owner_uuid 为空)下的模型才能上架到公开运营池'))
      }
      const priceErr = await publishPriceError(modelRowId)
      if (priceErr) return reply.status(400).send(error(400, priceErr))
      const [updated] = await db
        .update(aiModelConfigModels)
        .set({
          isRelayPublic: true,
          relayPriceMultiplier: relayPriceMultiplier ?? '1.0000',
          relaySortOrder: relaySortOrder ?? 0,
          relayDisplayName: relayDisplayName ?? null,
          updatedAt: new Date(),
        })
        .where(eq(aiModelConfigModels.id, modelRowId))
        .returning()
      if (!updated) return reply.status(404).send(error(404, '模型行不存在'))
      return reply.status(201).send(success(updated))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '添加网关模型失败'))
    }
  })

  // ===== 3. PUT /admin/relay/models/:id — 更新定价倍率/上下架/可见性/排序 =====
  server.put('/admin/relay/models/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    const parsed = updateBodySchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))

    const setData: Record<string, unknown> = { updatedAt: new Date() }
    const d = parsed.data
    const rowId = Number(p.data.id)
    if (d.isRelayPublic === true && !(await isGlobalConfigModelRow(rowId))) {
      return reply
        .status(400)
        .send(error(400, '只有全局配置(owner_uuid 为空)下的模型才能上架到公开运营池'))
    }
    if (d.isRelayPublic === true) {
      const priceErr = await publishPriceError(rowId)
      if (priceErr) return reply.status(400).send(error(400, priceErr))
    }
    if (d.isRelayPublic !== undefined) setData.isRelayPublic = d.isRelayPublic
    if (d.relayPriceMultiplier !== undefined) setData.relayPriceMultiplier = d.relayPriceMultiplier
    if (d.relaySortOrder !== undefined) setData.relaySortOrder = d.relaySortOrder
    if (d.relayDisplayName !== undefined) setData.relayDisplayName = d.relayDisplayName

    try {
      let updated: typeof aiModelConfigModels.$inferSelect | undefined
      if (d.pointsMultiplier !== undefined) {
        const targetSelect = {
          id: aiModelConfigModels.id,
          modelId: aiModelConfigModels.modelId,
          displayName: aiModelConfigModels.displayName,
          providerCode: aiModelConfig.providerCode,
          pointsMultiplier: aiModelConfigModels.pointsMultiplier,
          isRelayPublic: aiModelConfigModels.isRelayPublic,
          ownerUuid: aiModelConfig.ownerUuid,
        }
        const [target] = await dbRead
          .select(targetSelect)
          .from(aiModelConfigModels)
          .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
          .where(eq(aiModelConfigModels.id, rowId))
          .limit(1)
        if (!target) return reply.status(404).send(error(404, '模型行不存在'))
        // 后台表单展示的是对外倍率（÷30），写入数据库前还原为实际扣费倍率（×30）。
        setData.pointsMultiplier = fromDisplayPointsMultiplier(d.pointsMultiplier).toFixed(2)

        if (target.ownerUuid === null) {
          // 2026-12-21:一个模型全渠道统一——后台改某个渠道的倍率时，
          // 同逻辑模型的所有启用全局渠道一起更新并锁定，避免出现各渠道价格分裂。
          const globalRows = await dbRead
            .select(targetSelect)
            .from(aiModelConfigModels)
            .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
            .where(
              and(
                isNull(aiModelConfig.ownerUuid),
                eq(aiModelConfig.enabled, true),
                eq(aiModelConfigModels.enabled, true),
              ),
            )
          const members = findPointsMultiplierGroupMembers(globalRows, target)
          const ids = [...new Set([rowId, ...members.map((m) => m.id)])]
          setData.metadata = sql`COALESCE(${aiModelConfigModels.metadata}, '{}'::jsonb) || '{"pointsMultiplierLocked":true}'::jsonb`
          const updatedRows = await db
            .update(aiModelConfigModels)
            .set(setData)
            .where(inArray(aiModelConfigModels.id, ids))
            .returning()
          updated = updatedRows.find((r) => r.id === rowId) ?? updatedRows[0]
        } else {
          const [row] = await db
            .update(aiModelConfigModels)
            .set(setData)
            .where(eq(aiModelConfigModels.id, rowId))
            .returning()
          updated = row
        }
      } else {
        const [row] = await db
          .update(aiModelConfigModels)
          .set(setData)
          .where(eq(aiModelConfigModels.id, rowId))
          .returning()
        updated = row
      }
      if (!updated) return reply.status(404).send(error(404, '模型行不存在'))
      if (d.pointsMultiplier !== undefined) invalidatePointsMultiplierOverrides()
      return reply.send(success(updated))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '更新网关模型失败'))
    }
  })

  // ===== 4. DELETE /admin/relay/models/:id — 下架模型(isRelayPublic=false,不删行) =====
  server.delete('/admin/relay/models/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    try {
      const [updated] = await db
        .update(aiModelConfigModels)
        .set({ isRelayPublic: false, updatedAt: new Date() })
        .where(eq(aiModelConfigModels.id, Number(p.data.id)))
        .returning({ id: aiModelConfigModels.id })
      if (!updated) return reply.status(404).send(error(404, '模型行不存在'))
      return reply.send(success({ id: updated.id, unpublished: true }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '下架网关模型失败'))
    }
  })

  // ===== 5. POST /admin/relay/models/:id/toggle — 快速上下架切换 =====
  server.post('/admin/relay/models/:id/toggle', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    try {
      const [existing] = await dbRead
        .select({ isRelayPublic: aiModelConfigModels.isRelayPublic })
        .from(aiModelConfigModels)
        .where(eq(aiModelConfigModels.id, Number(p.data.id)))
        .limit(1)
      if (!existing) return reply.status(404).send(error(404, '模型行不存在'))
      // 2026-11-23:从上架切到下架永远允许;反向(下架→上架)必须是全局配置
      if (!existing.isRelayPublic && !(await isGlobalConfigModelRow(Number(p.data.id)))) {
        return reply
          .status(400)
          .send(error(400, '只有全局配置(owner_uuid 为空)下的模型才能上架到公开运营池'))
      }
      // 下架→上架:必须已有正价(2026-11-26 全收费闸门)
      if (!existing.isRelayPublic) {
        const priceErr = await publishPriceError(Number(p.data.id))
        if (priceErr) return reply.status(400).send(error(400, priceErr))
      }

      const [updated] = await db
        .update(aiModelConfigModels)
        .set({ isRelayPublic: !existing.isRelayPublic, updatedAt: new Date() })
        .where(eq(aiModelConfigModels.id, Number(p.data.id)))
        .returning({
          id: aiModelConfigModels.id,
          isRelayPublic: aiModelConfigModels.isRelayPublic,
        })
      return reply.send(success(updated))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '切换上下架失败'))
    }
  })

  // ===== 9. POST /admin/relay/models/manual — 从零手动登记模型行 =====
  // 立因:codex/doubao 适配器无 listModels(上游无列模型端点),同步 job 拉不到清单 ⇒
  //       永远不会自动建模型行;而端点 2(POST /admin/relay/models)只接受「已存在的 modelRowId」
  //       做 UPDATE 上架 ⇒ 无行可上架,死锁。本端点补齐「从零 INSERT」这条腿,使这两个平台
  //       (及任何无 listModels 平台)也能由 admin 手动登记模型行。
  //      登记后不自动上架:必须先补价,再走 toggle(价格闸门在那里)。
  // 转发安全:缺父表行时复用同步 job 的 ensureProviderConfigRow 建(base_url 仅登记字段,
  //          转发恒走适配器,不影响真实路由);codex/doubao 转发不消费 model 名(见各自适配器头注)。
  // 幂等:按 (config_id, model_id) 唯一约束 onConflictDoNothing,重复登记不报错。
  const manualBodySchema = z.object({
    /** 目标中继平台(如 codex / doubao);必须是已知中继平台码 */
    providerCode: z.string().max(64),
    /** 上游模型标识(转发层原样透传;doubao 忽略 model 名走内部 key,仅作展示) */
    modelId: z.string().min(1).max(200),
    /** 展示名(为空用 modelId) */
    displayName: z.string().max(256).optional(),
  })
  server.post('/admin/relay/models/manual', async (request, reply) => {
    const parsed = manualBodySchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const { providerCode, modelId, displayName } = parsed.data
    if (!isRelayProviderCode(providerCode))
      return reply.status(400).send(error(400, `未知中继平台: ${providerCode}`))

    try {
      // 1) 父表行(缺则自动建,复用同步 job 单一真相源)
      const { configId, created } = await ensureProviderConfigRow(providerCode)

      // 2) 子行 upsert(按 config_id+model_id 幂等;不覆盖既有行,避免抹掉 admin 手置字段)
      // 2026-11-26 全收费:手动登记也只登记,不自动上架。缺价模型若直接公开,
      // 用户调用会 503;必须先补成本价/售价,再走 toggle 上架(那里还有价格闸门)。
      const rows = await db
        .insert(aiModelConfigModels)
        .values({
          configId,
          modelId,
          displayName: displayName ?? modelId,
          enabled: false,
          isRelayPublic: false,
          pointsMultiplier: inferPointsMultiplier(modelId).toFixed(2),
        })
        .onConflictDoNothing({
          target: [aiModelConfigModels.configId, aiModelConfigModels.modelId],
        })
        .returning({ id: aiModelConfigModels.id })

      return reply.status(201).send(
        success({
          configId,
          configRowCreated: created,
          modelRowId: rows[0]?.id ?? null,
          inserted: rows.length > 0,
          /** inserted=false = 该 (config_id, model_id) 已存在,未改动既有行 */
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '手动登记模型失败'))
    }
  })

  // ===== 7. GET /admin/relay/commission — 全局 provider 的 BYOK 抽成率列表 =====
  server.get('/admin/relay/commission', async (_request, reply) => {
    try {
      const rows = await dbRead
        .select({
          providerCode: aiModelConfig.providerCode,
          byokCommissionRate: aiModelConfig.byokCommissionRate,
          isEnabled: aiModelConfig.enabled,
        })
        .from(aiModelConfig)
        .where(isNull(aiModelConfig.ownerUuid))
        .orderBy(aiModelConfig.providerCode)
      const providers: CommissionRow[] = rows.map((r) => ({
        providerCode: r.providerCode,
        byokCommissionRate: Number(r.byokCommissionRate ?? '0.1000'),
        isEnabled: r.isEnabled,
      }))
      return reply.send(success({ providers }))
    } catch (e) {
      _request.log.error(e)
      return reply.status(500).send(error(500, '查询 BYOK 抽成列表失败'))
    }
  })

  // ===== 8. PATCH /admin/relay/commission/:providerCode — upsert BYOK 抽成率 =====
  // 行为:全局配置行(provider_code=X AND owner_uuid IS NULL)存在则 UPDATE,
  //       不存在则 INSERT 一行新的全局配置行(owner_uuid=NULL, enabled=true)
  // 响应:HTTP 200(update) / 201(insert),body 保持 { providerCode, byokCommissionRate }
  // 原因:ai_model_config 无 (providerCode, ownerUuid) 联合唯一约束,无法走 onConflictDoUpdate
  server.patch('/admin/relay/commission/:providerCode', async (request, reply) => {
    const providerCode = (request.params as { providerCode?: string }).providerCode ?? ''
    if (!providerCode) return reply.status(400).send(error(400, 'providerCode 不能为空'))
    const parsed = commissionUpdateSchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const { byokCommissionRate } = parsed.data

    try {
      const result = await db.transaction(async (tx) => {
        // 1) SELECT 全局配置行(LIMIT 1;表无联合唯一约束,需应用层兜底)
        const [existing] = await tx
          .select({ id: aiModelConfig.id })
          .from(aiModelConfig)
          .where(and(eq(aiModelConfig.providerCode, providerCode), isNull(aiModelConfig.ownerUuid)))
          .limit(1)

        if (existing) {
          // 2a) 存在 → UPDATE 抽成率
          const [updated] = await tx
            .update(aiModelConfig)
            .set({
              byokCommissionRate: byokCommissionRate.toFixed(4),
              updatedAt: new Date(),
            })
            .where(eq(aiModelConfig.id, existing.id))
            .returning({
              providerCode: aiModelConfig.providerCode,
              byokCommissionRate: aiModelConfig.byokCommissionRate,
            })
          if (!updated) throw new Error('UPDATE returned no row (concurrent delete?)')
          return { row: updated, created: false as const }
        }

        // 2b) 不存在 → INSERT 新全局配置行
        const [inserted] = await tx
          .insert(aiModelConfig)
          .values({
            name: providerCode,
            providerCode,
            isBuiltin: false,
            baseUrl: '',
            apiFormat: 'openai_chat',
            enabled: true,
            ownerUuid: null,
            byokCommissionRate: byokCommissionRate.toFixed(4),
          })
          .returning({
            providerCode: aiModelConfig.providerCode,
            byokCommissionRate: aiModelConfig.byokCommissionRate,
          })
        if (!inserted) throw new Error('INSERT returned no row')
        return { row: inserted, created: true as const }
      })

      return reply.status(result.created ? 201 : 200).send(
        success({
          providerCode: result.row.providerCode,
          byokCommissionRate: Number(result.row.byokCommissionRate ?? '0.1000'),
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '更新 BYOK 抽成率失败'))
    }
  })
}

export default relayModelsRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

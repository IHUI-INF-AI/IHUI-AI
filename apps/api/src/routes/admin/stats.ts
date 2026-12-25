// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /api/admin/stats 路由(从 admin-missing-routes.ts 拆分)。
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { db } from '../../db/index.js'
import { success, error } from '../../utils/response.js'
import { encryptJSON } from '../../utils/crypto.js'
import { isSpecEventConfigKey } from '../../utils/spec-audit.js'
import { RELAY_PROVIDERS } from '../../services/relay-account-format.js'
import {
  roles,
  users,
  withdrawalFlows,
  productIdentities,
  statisticsSnapshots,
  aiModelConfig,
  aiModelConfigModels,
  llmCallLogs,
  systemConfigs,
  // P3-1 三聚合统计端点所需表
  examPapers,
  examRecords,
  examQuestions,
  circles,
  circlePosts,
  circlePostLikes,
  circlePostComments,
  docs,
  newsArticles,
  resources,
  // 营收 / 仪表板统计所需表(2026-07-26 补建)
  orders,
  eduRefunds,
  visitLogs,
  userRoles,
} from '@ihui/database'
import {
  eq,
  ilike,
  desc,
  sql,
  and,
  gte,
  lte,
  lt,
  notInArray,
  exists,
  notExists,
  inArray,
  isNull,
} from 'drizzle-orm'
import { paginationSchema, idParamSchema, registerCrud, fields } from './_shared.js'

import { requireAdmin } from '../../plugins/require-permission.js'
import { testLlmConnectivity } from '../../services/llm-connectivity-test.js'
import {
  isNonPaidProviderCode,
  isPaidChannelCandidateAllowed,
  loadPaidChannelPolicy,
  mergePlatformDirectPaidChannels,
  savePaidChannelPolicy,
} from '../../services/ai-paid-channel-policy.js'
import { isUuidString } from '../../utils/uuid.js'
import { bizDayKey, BIZ_TIMEZONE as BIZ_TZ } from '../../utils/biz-day.js'
import { notInternalUserSql } from '../../services/external-business-scope.js'
// DB-35:phone/email 列存密文;角色用户列表的 phone 筛选降级为 lookup 精确匹配,列表读出后解密
import { contactLookupForSearch, decryptPublicContact } from '../../utils/user-contact.js'

const EXTERNAL_USER = notInternalUserSql(users.id)
const EXTERNAL_ORDER_USER = notInternalUserSql(orders.userId)
const EXTERNAL_VISIT_USER = notInternalUserSql(visitLogs.userId)

/**
 * F-22: 金额聚合(bigint/numeric)安全转 number。
 * sum(int4) 在 PG 里是 bigint,驱动以 string 返回;直接 `::int` 会在 2^31 分(约 2147 万元)处抛 22003。
 * 这里统一在应用层转:无法解析/非有限值 → 0;超出 Number.MAX_SAFE_INTEGER → 钳制并告警(不抛)。
 */
export function toSafeMoneyInt(value: unknown): number {
  if (value === null || value === undefined || value === '') return 0
  const raw = typeof value === 'bigint' ? value.toString() : String(value)
  const n = Number(raw)
  if (!Number.isFinite(n)) return 0
  const truncated = Math.trunc(n)
  if (truncated > Number.MAX_SAFE_INTEGER) {
    console.warn(`[admin/stats] 金额聚合超出 Number.MAX_SAFE_INTEGER,已钳制:${raw}`)
    return Number.MAX_SAFE_INTEGER
  }
  if (truncated < -Number.MAX_SAFE_INTEGER) {
    console.warn(`[admin/stats] 金额聚合低于 -Number.MAX_SAFE_INTEGER,已钳制:${raw}`)
    return -Number.MAX_SAFE_INTEGER
  }
  return truncated
}

/**
 * 号池反代平台白名单的 Set 视图。
 * 直接 `RELAY_PROVIDERS.includes(row.providerCode)` 会因字面量联合类型收窄而报错;
 * Set 保持单一真相源,同时让列表接口能给前端一个明确的 isRelayProvider 标记,
 * 不依赖 `name` 里有没有手写“(反代)”。
 */
const RELAY_PROVIDER_SET: ReadonlySet<string> = new Set(RELAY_PROVIDERS)

const statsRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)
  // ===========================================================================
  // 7. 商城模块 — 路由已迁移至 admin-shop-routes.ts
  // ===========================================================================
  // /shop/funds/accounts, /shop/products, PATCH /shop/products/:id/status — 已迁移至 admin-shop-routes.ts
  registerCrud(server, '/shop/withdrawal-flow', withdrawalFlows, {
    searchField: withdrawalFlows.method,
    map: fields({
      userId: 'string',
      amount: 'number',
      fee: 'number',
      originalAmount: 'number',
      status: 'number',
      method: 'string',
      accountInfo: 'json',
      partnerTradeNo: 'string',
      paymentNo: 'string',
      rejectReason: 'string',
      processedAt: 'date',
    }),
  })
  // /shop/withdrawals — 已迁移至 admin-shop-routes.ts

  // ===========================================================================
  // 8. 相对路径模块 — 无表路由（空数据桩，2 个）
  // ===========================================================================
  registerCrud(server, '/products', productIdentities, {
    searchField: productIdentities.name,
    map: fields({
      name: 'string',
      code: 'string',
      type: 'string',
      value: 'string',
      description: 'string',
      status: 'string',
    }),
  })
  registerCrud(server, '/statistics', statisticsSnapshots, {
    searchField: statisticsSnapshots.type,
    hasUpdatedAt: false,
    map: fields({ type: 'string', data: 'json', createdBy: 'string' }),
  })

  // ===========================================================================
  // 8.5 AI 模型配置 — aiModelConfig 表(加密 CRUD + 测试连通,6 个端点)
  // ===========================================================================
  // apiKeyEnc 字段 AES-256-GCM 加密(与 utils/crypto.ts 一致)
  // GET 不返回 apiKeyEnc,仅返回 hasApiKey 布尔;POST/PUT 接收 body.apiKey 明文加密入库

  server.get('/ai-model-config', async (request, reply) => {
    const q = paginationSchema
      .merge(
        z.object({
          provider: z.string().trim().max(64).optional(),
          enabled: z.enum(['true', 'false']).optional(),
          public: z.enum(['true', 'false']).optional(),
        }),
      )
      .safeParse(request.query)
    if (!q.success) return reply.status(400).send(error(400, '参数错误'))
    const { page, pageSize, search, provider, enabled, public: relayPublic } = q.data
    const conditions = []
    if (search) conditions.push(ilike(aiModelConfig.name, `%${search}%`))
    if (provider) conditions.push(eq(aiModelConfig.providerCode, provider))
    if (enabled) conditions.push(eq(aiModelConfig.enabled, enabled === 'true'))
    if (relayPublic) {
      const publicModels = db
        .select({ one: sql`1` })
        .from(aiModelConfigModels)
        .where(
          and(
            eq(aiModelConfigModels.configId, aiModelConfig.id),
            eq(aiModelConfigModels.isRelayPublic, true),
          ),
        )
      conditions.push(relayPublic === 'true' ? exists(publicModels) : notExists(publicModels))
    }
    const where = conditions.length > 0 ? and(...conditions) : undefined
    const rows = await db
      .select({
        id: aiModelConfig.id,
        name: aiModelConfig.name,
        providerCode: aiModelConfig.providerCode,
        isBuiltin: aiModelConfig.isBuiltin,
        baseUrl: aiModelConfig.baseUrl,
        apiFormat: aiModelConfig.apiFormat,
        modelIdForTest: aiModelConfig.modelIdForTest,
        enabled: aiModelConfig.enabled,
        description: aiModelConfig.description,
        sortOrder: aiModelConfig.sortOrder,
        ownerUuid: aiModelConfig.ownerUuid,
        lastTestStatus: aiModelConfig.lastTestStatus,
        lastTestResponseMs: aiModelConfig.lastTestResponseMs,
        lastTestedAt: aiModelConfig.lastTestedAt,
        lastTestError: aiModelConfig.lastTestError,
        hasApiKey: sql<boolean>`${aiModelConfig.apiKeyEnc} IS NOT NULL`,
        createdAt: aiModelConfig.createdAt,
        updatedAt: aiModelConfig.updatedAt,
      })
      .from(aiModelConfig)
      .where(where)
      .orderBy(desc(aiModelConfig.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize)
    const total =
      (
        await db
          .select({ c: sql<number>`count(*)::int` })
          .from(aiModelConfig)
          .where(where)
      )[0]?.c ?? 0
    const list = rows.map((row) => ({
      ...row,
      isRelayProvider: RELAY_PROVIDER_SET.has(row.providerCode),
    }))
    return reply.send(success({ list, total, page, pageSize }))
  })

  server.get('/ai-model-config/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    const id = Number(p.data.id)
    const [row] = await db
      .select({
        id: aiModelConfig.id,
        name: aiModelConfig.name,
        providerCode: aiModelConfig.providerCode,
        isBuiltin: aiModelConfig.isBuiltin,
        baseUrl: aiModelConfig.baseUrl,
        apiFormat: aiModelConfig.apiFormat,
        modelIdForTest: aiModelConfig.modelIdForTest,
        enabled: aiModelConfig.enabled,
        description: aiModelConfig.description,
        sortOrder: aiModelConfig.sortOrder,
        ownerUuid: aiModelConfig.ownerUuid,
        lastTestStatus: aiModelConfig.lastTestStatus,
        lastTestResponseMs: aiModelConfig.lastTestResponseMs,
        lastTestedAt: aiModelConfig.lastTestedAt,
        lastTestError: aiModelConfig.lastTestError,
        hasApiKey: sql<boolean>`${aiModelConfig.apiKeyEnc} IS NOT NULL`,
        extraConfig: aiModelConfig.extraConfig,
        createdAt: aiModelConfig.createdAt,
        updatedAt: aiModelConfig.updatedAt,
      })
      .from(aiModelConfig)
      .where(eq(aiModelConfig.id, id))
    if (!row) return reply.status(404).send(error(404, '记录不存在'))
    return reply.send(success(row))
  })

  server.post('/ai-model-config', async (request, reply) => {
    const body = (request.body ?? {}) as Record<string, unknown>
    const apiKey = typeof body.apiKey === 'string' ? body.apiKey : ''
    const insertData: Record<string, unknown> = {
      name: String(body.name ?? ''),
      providerCode: String(body.providerCode ?? ''),
      isBuiltin: Boolean(body.isBuiltin ?? false),
      baseUrl: String(body.baseUrl ?? ''),
      apiFormat: String(body.apiFormat ?? 'openai_chat'),
      modelIdForTest: body.modelIdForTest ? String(body.modelIdForTest) : null,
      enabled: Boolean(body.enabled ?? true),
      description: body.description ? String(body.description) : null,
      sortOrder: Number(body.sortOrder ?? 0),
      ownerUuid: body.ownerUuid ? String(body.ownerUuid) : null,
      extraConfig: body.extraConfig ? String(body.extraConfig) : null,
    }
    if (apiKey) {
      insertData.apiKeyEnc = JSON.stringify(encryptJSON(apiKey))
    }
    const [row] = await db
      .insert(aiModelConfig)
      .values(insertData as never)
      .returning({ id: aiModelConfig.id })
    if (!row) return reply.status(500).send(error(500, '创建失败'))
    return reply.status(201).send(success({ id: row.id, created: true }))
  })

  server.put('/ai-model-config/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    const id = Number(p.data.id)
    const body = (request.body ?? {}) as Record<string, unknown>
    const updateData: Record<string, unknown> = { updatedAt: new Date() }
    for (const k of [
      'name',
      'providerCode',
      'baseUrl',
      'apiFormat',
      'modelIdForTest',
      'description',
      'ownerUuid',
      'extraConfig',
    ]) {
      if (body[k] !== undefined) updateData[k] = body[k] === null ? null : String(body[k])
    }
    for (const k of ['isBuiltin', 'enabled']) {
      if (body[k] !== undefined) updateData[k] = Boolean(body[k])
    }
    if (body.sortOrder !== undefined) updateData.sortOrder = Number(body.sortOrder)
    if (typeof body.apiKey === 'string' && body.apiKey) {
      updateData.apiKeyEnc = JSON.stringify(encryptJSON(body.apiKey))
    }
    const [row] = await db
      .update(aiModelConfig)
      .set(updateData as never)
      .where(eq(aiModelConfig.id, id))
      .returning({ id: aiModelConfig.id })
    if (!row) return reply.status(404).send(error(404, '记录不存在'))
    return reply.send(success({ id: row.id, updated: true }))
  })

  server.delete('/ai-model-config/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    const id = Number(p.data.id)
    // 父行删除前先看引用:模型行/调用流水还挂在这条配置上时直接删会留下孤儿,
    // 或让历史遥测失去归属;这与"配置可归档(停用)"的产品语义冲突,先拒绝并给出处置建议。
    const [modelCount, callCount] = await Promise.all([
      db
        .select({ c: sql<number>`count(*)::int` })
        .from(aiModelConfigModels)
        .where(eq(aiModelConfigModels.configId, id)),
      db
        .select({ c: sql<number>`count(*)::int` })
        .from(llmCallLogs)
        .where(eq(llmCallLogs.configId, id)),
    ])
    const models = modelCount[0]?.c ?? 0
    const calls = callCount[0]?.c ?? 0
    if (models > 0 || calls > 0) {
      return reply
        .status(409)
        .send(
          error(
            409,
            `配置仍被引用(${models} 条模型行 / ${calls} 条调用流水);请先迁移模型或停用归档,不能直接删除父行`,
          ),
        )
    }
    const removed = await db
      .delete(aiModelConfig)
      .where(eq(aiModelConfig.id, id))
      .returning({ id: aiModelConfig.id })
    return reply.send(success({ id, deleted: removed.length > 0 }))
  })

  server.post('/ai-model-config/:id/test', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    const id = Number(p.data.id)
    const [row] = await db.select().from(aiModelConfig).where(eq(aiModelConfig.id, id))
    if (!row) return reply.status(404).send(error(404, '记录不存在'))

    // 2026-11-27: 测试必须锁定到「当前配置行」自己的 Key/BaseUrl/模型。
    // 旧实现只把 model 传给 ai-service,网关按 provider_code 取第一行配置,
    // 会把 A 配置的结果写进 B 配置的 lastTestStatus。这里改为本地直连探测。
    const [firstModel] = await db
      .select({ modelId: aiModelConfigModels.modelId })
      .from(aiModelConfigModels)
      .where(and(eq(aiModelConfigModels.configId, id), eq(aiModelConfigModels.enabled, true)))
      .orderBy(desc(aiModelConfigModels.isDefault), aiModelConfigModels.sortOrder)
      .limit(1)

    const startTime = Date.now()
    const targetModel = row.modelIdForTest || row.defaultModelId || firstModel?.modelId || null
    // 平台付费通道连通性测试同样受授权门约束，避免管理员手动测试成为绕过通道。
    if (row.ownerUuid === null && targetModel) {
      const policy = await loadPaidChannelPolicy()
      if (!isPaidChannelCandidateAllowed(policy, row.providerCode, targetModel)) {
        return reply
          .status(403)
          .send(
            error(403, '该模型未在付费通道授权名单内，请先在「付费通道授权」中开启并勾选该模型'),
          )
      }
    }
    const result = await testLlmConnectivity({
      baseUrl: row.baseUrl ?? '',
      apiKeyEnc: row.apiKeyEnc ?? null,
      providerCode: row.providerCode,
      apiFormat: row.apiFormat ?? null,
      modelId: targetModel,
      fallbackModelId: firstModel?.modelId ?? null,
    })
    const elapsed = result.responseMs ?? Date.now() - startTime
    const status = result.ok ? 'success' : 'failed'
    const testError = result.ok ? null : (result.error ?? '连通测试失败')

    await db
      .update(aiModelConfig)
      .set({
        lastTestStatus: status,
        lastTestResponseMs: elapsed,
        lastTestedAt: new Date().toISOString(),
        lastTestError: testError,
        updatedAt: new Date(),
      })
      .where(eq(aiModelConfig.id, id))

    if (!result.ok) {
      return reply.send(
        success({
          status,
          responseMs: elapsed,
          error: testError,
          code: result.code ?? null,
        }),
      )
    }
    return reply.send(
      success({
        status,
        responseMs: elapsed,
        model: result.modelEcho ?? null,
        message: `连通成功 (${elapsed}ms)${result.modelEcho ? ` · ${result.modelEcho}` : ''}`,
      }),
    )
  })

  // ===========================================================================
  // 9. 补充端点 — 管理员角色/配置
  // ===========================================================================
  const roleCreateSchema = z.object({
    name: z.string().min(1).max(64),
    displayName: z.string().min(1).max(128).optional(),
    description: z.string().nullable().optional(),
    scope: z.string().max(16).optional(),
  })
  const configUpsertSchema = z.object({
    key: z.string().min(1).max(128),
    value: z.string(),
    category: z.string().max(32).optional(),
    description: z.string().nullable().optional(),
    isPublic: z.boolean().optional(),
  })

  server.get('/roles', async (request, reply) => {
    const q = paginationSchema.safeParse(request.query)
    if (!q.success) return reply.status(400).send(error(400, '参数错误'))
    const { page, pageSize, search } = q.data
    try {
      const where = search ? ilike(roles.name, `%${search}%`) : undefined
      const [list, totalRows] = await Promise.all([
        db
          .select()
          .from(roles)
          .where(where)
          .orderBy(desc(roles.createdAt))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(roles)
          .where(where),
      ])
      return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询角色列表失败'))
    }
  })

  server.post('/roles', async (request, reply) => {
    const b = roleCreateSchema.safeParse(request.body)
    if (!b.success) return reply.status(400).send(error(400, '参数错误'))
    try {
      const [row] = await db
        .insert(roles)
        .values({
          name: b.data.name,
          displayName: b.data.displayName ?? b.data.name,
          description: b.data.description ?? null,
          scope: b.data.scope ?? 'self',
        })
        .returning()
      if (!row) return reply.status(500).send(error(500, '创建角色失败'))
      return reply.status(201).send(success(row))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '创建角色失败'))
    }
  })

  // 注: /logs GET/PATCH /configs 已由 system.ts adminSystemRoutes 实现;此处仅保留 PUT /configs 按 key upsert

  server.put('/configs', async (request, reply) => {
    const b = configUpsertSchema.safeParse(request.body)
    if (!b.success) return reply.status(400).send(error(400, '参数错误'))
    if (isSpecEventConfigKey(b.data.key)) {
      return reply
        .status(403)
        .send(
          error(403, '审计事件 key 为保留 key，只能由 gen-ui 审计路由追加，不能通过 configs 写入'),
        )
    }
    try {
      const [existing] = await db
        .select()
        .from(systemConfigs)
        .where(eq(systemConfigs.key, b.data.key))
        .limit(1)
      if (existing) {
        const [row] = await db
          .update(systemConfigs)
          .set({
            value: b.data.value,
            description: b.data.description,
            isPublic: b.data.isPublic,
            updatedAt: new Date(),
          })
          .where(eq(systemConfigs.key, b.data.key))
          .returning()
        return reply.send(success(row))
      }
      const [row] = await db
        .insert(systemConfigs)
        .values({
          key: b.data.key,
          value: b.data.value,
          category: b.data.category ?? 'general',
          type: 'string',
          description: b.data.description,
          isPublic: b.data.isPublic ?? false,
        })
        .returning()
      return reply.status(201).send(success(row))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '更新系统配置失败'))
    }
  })

  // ===========================================================================
  // 平台付费模型通道授权门（2026-12-22 立）
  // 默认拒绝所有平台付费通道；只有管理员显式开启并选中「渠道 + 模型」才允许。
  // ===========================================================================
  const aiPaidPolicySchema = z.object({
    allowPaidChannels: z.boolean(),
    allowedModels: z
      .array(
        z.object({
          providerCode: z.string().trim().min(1).max(64),
          modelId: z.string().trim().min(1).max(128),
        }),
      )
      .max(500),
    note: z.string().max(500).optional(),
  })

  server.get('/ai-paid-channel-policy', async (request, reply) => {
    try {
      const policy = await loadPaidChannelPolicy()
      const configs = await db
        .select({
          id: aiModelConfig.id,
          name: aiModelConfig.name,
          providerCode: aiModelConfig.providerCode,
          apiKeyEnc: aiModelConfig.apiKeyEnc,
          defaultModelId: aiModelConfig.defaultModelId,
        })
        .from(aiModelConfig)
        .where(and(isNull(aiModelConfig.ownerUuid), eq(aiModelConfig.enabled, true)))
        .orderBy(aiModelConfig.sortOrder, aiModelConfig.id)
      const paidConfigs = configs.filter(
        (cfg) => Boolean(cfg.apiKeyEnc) && !isNonPaidProviderCode(cfg.providerCode),
      )
      const ids = paidConfigs.map((cfg) => cfg.id)
      const modelRows = ids.length
        ? await db
            .select({
              configId: aiModelConfigModels.configId,
              modelId: aiModelConfigModels.modelId,
              displayName: aiModelConfigModels.displayName,
            })
            .from(aiModelConfigModels)
            .where(inArray(aiModelConfigModels.configId, ids))
            .orderBy(aiModelConfigModels.modelId)
        : []
      const modelsByConfig = new Map<
        number,
        Array<{ modelId: string; displayName: string | null }>
      >()
      for (const row of modelRows) {
        const list = modelsByConfig.get(row.configId) ?? []
        list.push({ modelId: row.modelId, displayName: row.displayName })
        modelsByConfig.set(row.configId, list)
      }
      const channels = paidConfigs.map((cfg) => {
        const models = modelsByConfig.get(cfg.id) ?? []
        if (models.length === 0 && cfg.defaultModelId) {
          models.push({ modelId: cfg.defaultModelId, displayName: null })
        }
        return {
          id: cfg.id,
          name: cfg.name,
          providerCode: cfg.providerCode,
          models,
        }
      })
      mergePlatformDirectPaidChannels(channels)
      return reply.send(success({ policy, channels }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '加载付费通道授权失败'))
    }
  })

  server.put('/ai-paid-channel-policy', async (request, reply) => {
    const parsed = aiPaidPolicySchema.safeParse(request.body)
    if (!parsed.success) return reply.status(400).send(error(400, '参数错误'))
    try {
      const policy = await savePaidChannelPolicy({
        allowPaidChannels: parsed.data.allowPaidChannels,
        allowedModels: parsed.data.allowedModels,
        note: parsed.data.note,
        updatedBy: 'admin',
      })
      return reply.send(success(policy))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '保存付费通道授权失败'))
    }
  })

  // ===========================================================================
  // 10. 统计聚合端点 — dashboard / revenue / users
  // dashboard / revenue: 2026-07-26 从空数据桩升级为真实 DB 聚合(orders/visitLogs/eduRefunds)
  // ===========================================================================
  server.get('/stats/dashboard', async (request, reply) => {
    try {
      const sevenDaysAgo = sql`now() - interval '7 days'`

      const [pvRow, uvRow, ordersRow, revenueRow] = await Promise.all([
        db
          .select({ c: sql<number>`count(*)::int` })
          .from(visitLogs)
          .where(EXTERNAL_VISIT_USER),
        db
          .select({ c: sql<number>`count(distinct coalesce(session_id, ip))::int` })
          .from(visitLogs)
          .where(EXTERNAL_VISIT_USER),
        db
          .select({ c: sql<number>`count(*)::int` })
          .from(orders)
          .where(EXTERNAL_ORDER_USER),
        db
          .select({
            total: sql<number>`coalesce(sum(amount), 0)::bigint`,
          })
          .from(orders)
          .where(and(eq(orders.status, 'paid'), EXTERNAL_ORDER_USER)),
      ])

      const pv = pvRow[0]?.c ?? 0
      const uv = uvRow[0]?.c ?? 0
      const ordersCount = ordersRow[0]?.c ?? 0
      // orders.amount 以分为单位,转换为元(保留 2 位小数);bigint 经 toSafeMoneyInt 转 number
      const revenueCents = toSafeMoneyInt(revenueRow[0]?.total)
      const revenue = Number((revenueCents / 100).toFixed(2))

      // 7 日访问趋势(按天聚合 visitLogs count)
      const trendRows = await db
        .select({
          label: sql<string>`to_char(${visitLogs.createdAt}, 'MM-DD')`,
          value: sql<number>`count(*)::int`,
        })
        .from(visitLogs)
        .where(and(gte(visitLogs.createdAt, sevenDaysAgo), EXTERNAL_VISIT_USER))
        .groupBy(sql`to_char(${visitLogs.createdAt}, 'YYYY-MM-DD')`)
        .orderBy(sql`to_char(${visitLogs.createdAt}, 'YYYY-MM-DD')`)

      // 订单状态占比
      const ratioRows = await db
        .select({
          label: sql<string>`coalesce(${orders.status}, 'unknown')`,
          value: sql<number>`count(*)::int`,
        })
        .from(orders)
        .where(EXTERNAL_ORDER_USER)
        .groupBy(orders.status)

      return reply.send(
        success({
          overview: { pv, uv, orders: ordersCount, revenue },
          trend: trendRows.map((r) => ({ label: r.label, value: Number(r.value) })),
          metrics: [
            { label: 'PV', value: pv },
            { label: 'UV', value: uv },
            { label: '订单', value: ordersCount },
            { label: '营收', value: revenue },
          ],
          ratios: ratioRows.map((r) => ({ label: r.label, value: Number(r.value) })),
        }),
      )
    } catch (e) {
      request.log.error({ err: e }, 'stats/dashboard 查询失败')
      // F-22: 查询失败不再伪装成「全 0 看板」;无数据由 SQL coalesce 与 `?? 0` 表达为 0
      return reply.status(500).send(error(500, '统计看板查询失败'))
    }
  })

  server.get('/stats/revenue', async (request, reply) => {
    try {
      const now = new Date()
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

      const [totalRow, monthRow, todayRow, totalOrdersRow, paidOrdersRow, refundRow] =
        await Promise.all([
          db
            .select({ total: sql<number>`coalesce(sum(amount), 0)::bigint` })
            .from(orders)
            .where(and(eq(orders.status, 'paid'), EXTERNAL_ORDER_USER)),
          db
            .select({ total: sql<number>`coalesce(sum(amount), 0)::bigint` })
            .from(orders)
            .where(
              and(
                eq(orders.status, 'paid'),
                gte(orders.createdAt, monthStart),
                EXTERNAL_ORDER_USER,
              ),
            ),
          db
            .select({ total: sql<number>`coalesce(sum(amount), 0)::bigint` })
            .from(orders)
            .where(
              and(
                eq(orders.status, 'paid'),
                gte(orders.createdAt, todayStart),
                EXTERNAL_ORDER_USER,
              ),
            ),
          db
            .select({ c: sql<number>`count(*)::int` })
            .from(orders)
            .where(EXTERNAL_ORDER_USER),
          db
            .select({ c: sql<number>`count(*)::int` })
            .from(orders)
            .where(and(eq(orders.status, 'paid'), EXTERNAL_ORDER_USER)),
          db
            .select({
              amount: sql<number>`coalesce(sum(refund_amount), 0)::numeric(12,2)::float8`,
              count: sql<number>`count(*)::int`,
            })
            .from(eduRefunds)
            .where(and(eq(eduRefunds.status, 'completed'), notInternalUserSql(eduRefunds.userId))),
        ])

      const totalRevenueCents = toSafeMoneyInt(totalRow[0]?.total)
      const monthRevenueCents = toSafeMoneyInt(monthRow[0]?.total)
      const todayRevenueCents = toSafeMoneyInt(todayRow[0]?.total)
      const totalOrders = totalOrdersRow[0]?.c ?? 0
      const paidOrders = paidOrdersRow[0]?.c ?? 0
      const refundAmount = Number(refundRow[0]?.amount ?? 0)
      const refundCount = refundRow[0]?.count ?? 0

      const totalRevenue = Number((totalRevenueCents / 100).toFixed(2))
      const monthRevenue = Number((monthRevenueCents / 100).toFixed(2))
      const todayRevenue = Number((todayRevenueCents / 100).toFixed(2))
      const netRevenue = Number((totalRevenue - refundAmount).toFixed(2))
      const arpu = paidOrders > 0 ? Number((totalRevenue / paidOrders).toFixed(2)) : 0

      // 营收趋势(最近 30 天按天分组,amount 单位:分)
      const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      const trendRows = await db
        .select({
          label: sql<string>`to_char(${orders.createdAt}, 'MM-DD')`,
          value: sql<number>`coalesce(sum(${orders.amount}), 0)::bigint`,
        })
        .from(orders)
        .where(and(eq(orders.status, 'paid'), gte(orders.createdAt, since30d), EXTERNAL_ORDER_USER))
        .groupBy(sql`to_char(${orders.createdAt}, 'YYYY-MM-DD')`)
        .orderBy(sql`to_char(${orders.createdAt}, 'YYYY-MM-DD')`)

      return reply.send(
        success({
          overview: {
            totalRevenue,
            monthRevenue,
            todayRevenue,
            totalOrders,
            paidOrders,
            refundAmount,
            refundCount,
            netRevenue,
            arpu,
          },
          trend: trendRows.map((r) => ({ label: r.label, value: toSafeMoneyInt(r.value) })),
          byChannel: [], // orders 表无 channel 字段,暂保持空
          byProduct: [], // orders 表无商品维度聚合字段,暂保持空
        }),
      )
    } catch (e) {
      request.log.error({ err: e }, 'stats/revenue 查询失败')
      // F-22: 查询失败不再伪装成「全 0 看板」;无数据由 SQL coalesce 与 `?? 0` 表达为 0
      return reply.status(500).send(error(500, '营收统计查询失败'))
    }
  })

  server.get('/stats/users', async (request, reply) => {
    try {
      const now = new Date()
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      const weekStart = new Date(todayStart)
      weekStart.setDate(weekStart.getDate() - 7)
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
      const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)

      const [totalRow, todayRow, weekRow, monthRow, dauRow, mauRow, byRoleRows, growthRows] =
        await Promise.all([
          // totalUsers: users 表总数
          db
            .select({ c: sql<number>`count(*)::int` })
            .from(users)
            .where(EXTERNAL_USER),
          // todayNew: 今日新增(users.createdAt >= todayStart)
          db
            .select({ c: sql<number>`count(*)::int` })
            .from(users)
            .where(and(gte(users.createdAt, todayStart), EXTERNAL_USER)),
          // weekNew: 本周新增(users.createdAt >= weekStart)
          db
            .select({ c: sql<number>`count(*)::int` })
            .from(users)
            .where(and(gte(users.createdAt, weekStart), EXTERNAL_USER)),
          // monthNew: 本月新增(users.createdAt >= monthStart)
          db
            .select({ c: sql<number>`count(*)::int` })
            .from(users)
            .where(and(gte(users.createdAt, monthStart), EXTERNAL_USER)),
          // dau: 日活(visitLogs.userId 去重,排除 null,今日)
          db
            .select({
              c: sql<number>`count(distinct user_id) filter (where user_id is not null)::int`,
            })
            .from(visitLogs)
            .where(and(gte(visitLogs.createdAt, todayStart), EXTERNAL_VISIT_USER)),
          // mau: 月活(visitLogs.userId 去重,排除 null,本月)
          db
            .select({
              c: sql<number>`count(distinct user_id) filter (where user_id is not null)::int`,
            })
            .from(visitLogs)
            .where(and(gte(visitLogs.createdAt, monthStart), EXTERNAL_VISIT_USER)),
          // byRole: 按 users.roleId 分组计数(legacy 数值角色)
          db
            .select({ roleId: users.roleId, count: sql<number>`count(*)::int` })
            .from(users)
            .where(EXTERNAL_USER)
            .groupBy(users.roleId),
          // growth: 按天分组,最近 30 天新增(users.createdAt 分组)
          db
            .select({
              day: sql<string>`to_char(created_at, 'YYYY-MM-DD')`,
              count: sql<number>`count(*)::int`,
            })
            .from(users)
            .where(and(gte(users.createdAt, since30d), EXTERNAL_USER))
            .groupBy(sql`to_char(created_at, 'YYYY-MM-DD')`)
            .orderBy(sql`to_char(created_at, 'YYYY-MM-DD')`),
        ])

      const totalUsers = totalRow[0]?.c ?? 0
      const todayNew = todayRow[0]?.c ?? 0
      const weekNew = weekRow[0]?.c ?? 0
      const monthNew = monthRow[0]?.c ?? 0
      const dau = dauRow[0]?.c ?? 0
      const mau = mauRow[0]?.c ?? 0

      // 留存率:7天/30天前注册的同期用户中,今日有 visitLogs 记录的占比(%)
      const retention7dCohortStart = new Date(todayStart.getTime() - 8 * 24 * 60 * 60 * 1000)
      const retention7dCohortEnd = new Date(todayStart.getTime() - 7 * 24 * 60 * 60 * 1000)
      const retention30dCohortStart = new Date(todayStart.getTime() - 31 * 24 * 60 * 60 * 1000)
      const retention30dCohortEnd = new Date(todayStart.getTime() - 30 * 24 * 60 * 60 * 1000)

      const [retention7dRow, retention7dBaseRow, retention30dRow, retention30dBaseRow] =
        await Promise.all([
          db
            .select({ c: sql<number>`count(distinct ${visitLogs.userId})::int` })
            .from(visitLogs)
            .innerJoin(users, eq(users.id, visitLogs.userId))
            .where(
              and(
                gte(users.createdAt, retention7dCohortStart),
                lt(users.createdAt, retention7dCohortEnd),
                gte(visitLogs.createdAt, todayStart),
                EXTERNAL_USER,
                EXTERNAL_VISIT_USER,
              ),
            ),
          db
            .select({ c: sql<number>`count(*)::int` })
            .from(users)
            .where(
              and(
                gte(users.createdAt, retention7dCohortStart),
                lt(users.createdAt, retention7dCohortEnd),
                EXTERNAL_USER,
              ),
            ),
          db
            .select({ c: sql<number>`count(distinct ${visitLogs.userId})::int` })
            .from(visitLogs)
            .innerJoin(users, eq(users.id, visitLogs.userId))
            .where(
              and(
                gte(users.createdAt, retention30dCohortStart),
                lt(users.createdAt, retention30dCohortEnd),
                gte(visitLogs.createdAt, todayStart),
                EXTERNAL_USER,
                EXTERNAL_VISIT_USER,
              ),
            ),
          db
            .select({ c: sql<number>`count(*)::int` })
            .from(users)
            .where(
              and(
                gte(users.createdAt, retention30dCohortStart),
                lt(users.createdAt, retention30dCohortEnd),
                EXTERNAL_USER,
              ),
            ),
        ])

      const retention7d = retention7dBaseRow[0]?.c
        ? Number((((retention7dRow[0]?.c ?? 0) / retention7dBaseRow[0].c) * 100).toFixed(2))
        : 0
      const retention30d = retention30dBaseRow[0]?.c
        ? Number((((retention30dRow[0]?.c ?? 0) / retention30dBaseRow[0].c) * 100).toFixed(2))
        : 0

      return reply.send(
        success({
          overview: {
            totalUsers,
            todayNew,
            weekNew,
            monthNew,
            dau,
            mau,
            retention7d,
            retention30d,
          },
          growth: growthRows.map((r) => ({ day: r.day, count: r.count })),
          byRole: byRoleRows.map((r) => ({ roleId: r.roleId, count: r.count })),
          byRegion: [], // users 表无地区字段,visitLogs.city 可作为近似但语义不同,留空
        }),
      )
    } catch (e) {
      request.log.error({ err: e }, 'stats/users 查询失败')
      // 表不存在或查询异常时返回零值,避免阻塞 admin 看板
      return reply.send(
        success({
          overview: {
            totalUsers: 0,
            todayNew: 0,
            weekNew: 0,
            monthNew: 0,
            dau: 0,
            mau: 0,
            retention7d: 0,
            retention30d: 0,
          },
          growth: [],
          byRole: [],
          byRegion: [],
        }),
      )
    }
  })

  // ===========================================================================
  // 11. 三聚合统计端点 — exam / circle / content(P3-1,迁移 D6 ZHS StatisticsController)
  // 数据来源:packages/database schema(exam/community/circle-extra/news/resource/content)
  // ===========================================================================

  /**
   * GET /api/admin/stats/exam — 考试统计聚合
   * - totalExams: 总考试数(examPapers)
   * - totalParticipations: 总参与人次(examRecords)
   * - averageScore: 平均分(examRecords.score,numeric(6,2) → numeric(10,2))
   * - passRate: 通过率(examRecords.isPassed=true 占比,0-1,保留 4 位)
   * - byQuestionType: 按题型分布(examQuestions.type 分组计数)
   * - byTime: 按天分布(examRecords.createdAt 分组,支持 startDate/endDate 过滤)
   * - query: startDate/endDate(可选,ISO date,如 2026-01-01)
   */
  const examStatsQuerySchema = z.object({
    startDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    endDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
  })
  server.get('/stats/exam', async (request, reply) => {
    const q = examStatsQuerySchema.safeParse(request.query)
    if (!q.success) return reply.status(400).send(error(400, '参数错误'))
    const startDate = q.data.startDate ? new Date(q.data.startDate) : undefined
    const endDate = q.data.endDate ? new Date(q.data.endDate + 'T23:59:59.999Z') : undefined
    const rangeWhere =
      startDate && endDate
        ? and(gte(examRecords.createdAt, startDate), lte(examRecords.createdAt, endDate))
        : undefined

    const [examCountRow, recordAggRow, typeRows, timeRows] = await Promise.all([
      db.select({ c: sql<number>`count(*)::int` }).from(examPapers),
      db
        .select({
          total: sql<number>`count(*)::int`,
          passed: sql<number>`count(*) filter (where is_passed = true)::int`,
          avgScore: sql<string>`coalesce(avg(score), 0)::numeric(10,2)::text`,
        })
        .from(examRecords)
        .where(rangeWhere),
      db
        .select({ type: examQuestions.type, count: sql<number>`count(*)::int` })
        .from(examQuestions)
        .groupBy(examQuestions.type),
      db
        .select({
          day: sql<string>`to_char(created_at, 'YYYY-MM-DD')`,
          count: sql<number>`count(*)::int`,
        })
        .from(examRecords)
        .where(rangeWhere)
        .groupBy(sql`to_char(created_at, 'YYYY-MM-DD')`)
        .orderBy(sql`to_char(created_at, 'YYYY-MM-DD')`),
    ])

    const totalParticipations = recordAggRow[0]?.total ?? 0
    const passed = recordAggRow[0]?.passed ?? 0
    const passRate = totalParticipations > 0 ? Number((passed / totalParticipations).toFixed(4)) : 0

    return reply.send(
      success({
        overview: {
          totalExams: examCountRow[0]?.c ?? 0,
          totalParticipations,
          averageScore: Number(recordAggRow[0]?.avgScore ?? '0'),
          passRate,
        },
        byQuestionType: typeRows.map((r) => ({ type: r.type, count: r.count })),
        byTime: timeRows.map((r) => ({ day: r.day, count: r.count })),
      }),
    )
  })

  /**
   * GET /api/admin/stats/circle — 圈子统计聚合
   * - totalCircles: 总圈子数(circles)
   * - totalMembers: 总成员数(SUM(circles.memberCount 冗余计数))
   * - totalPosts: 总动态数(circlePosts)
   * - totalInteractions: 总互动数(点赞 circlePostLikes + 评论 circlePostComments)
   * - topCircles: 活跃圈子 Top10(按 circles.postCount 冗余计数降序)
   * - byTime: 按天分布(circlePosts.createdAt 分组,默认最近 30 天)
   */
  server.get('/stats/circle', async (_request, reply) => {
    const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const [
      circleCountRow,
      memberSumRow,
      postCountRow,
      likeCountRow,
      commentCountRow,
      topCircles,
      timeRows,
    ] = await Promise.all([
      db.select({ c: sql<number>`count(*)::int` }).from(circles),
      db.select({ c: sql<number>`coalesce(sum(member_count), 0)::int` }).from(circles),
      db.select({ c: sql<number>`count(*)::int` }).from(circlePosts),
      db.select({ c: sql<number>`count(*)::int` }).from(circlePostLikes),
      db.select({ c: sql<number>`count(*)::int` }).from(circlePostComments),
      db
        .select({
          id: circles.id,
          name: circles.name,
          slug: circles.slug,
          postCount: circles.postCount,
          memberCount: circles.memberCount,
        })
        .from(circles)
        .orderBy(desc(circles.postCount))
        .limit(10),
      db
        .select({
          day: sql<string>`to_char(created_at, 'YYYY-MM-DD')`,
          count: sql<number>`count(*)::int`,
        })
        .from(circlePosts)
        .where(gte(circlePosts.createdAt, since30d))
        .groupBy(sql`to_char(created_at, 'YYYY-MM-DD')`)
        .orderBy(sql`to_char(created_at, 'YYYY-MM-DD')`),
    ])

    const totalLikes = likeCountRow[0]?.c ?? 0
    const totalComments = commentCountRow[0]?.c ?? 0

    return reply.send(
      success({
        overview: {
          totalCircles: circleCountRow[0]?.c ?? 0,
          totalMembers: memberSumRow[0]?.c ?? 0,
          totalPosts: postCountRow[0]?.c ?? 0,
          totalInteractions: totalLikes + totalComments,
          totalLikes,
          totalComments,
        },
        topCircles,
        byTime: timeRows.map((r) => ({ day: r.day, count: r.count })),
      }),
    )
  })

  /**
   * GET /api/admin/stats/content — 内容统计聚合
   * - totalArticles: 总文章数(docs)
   * - totalResources: 总资源数(resources)
   * - totalNews: 总资讯数(newsArticles)
   * - byCategory: 按分类分布(newsArticles.categoryId + resources.categoryId 分组计数)
   * - byStatus: 按状态分布(newsArticles.status 0=草稿/1=已发布 + resources.isPublished)
   * - byTime: 按天分布(三个表 createdAt 分组,默认最近 30 天)
   */
  server.get('/stats/content', async (_request, reply) => {
    const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const [
      articleCountRow,
      resourceCountRow,
      newsCountRow,
      newsByCategoryRows,
      resourceByCategoryRows,
      newsByStatusRows,
      resourceByPublishedRows,
      articleTimeRows,
      newsTimeRows,
      resourceTimeRows,
    ] = await Promise.all([
      db.select({ c: sql<number>`count(*)::int` }).from(docs),
      db.select({ c: sql<number>`count(*)::int` }).from(resources),
      db.select({ c: sql<number>`count(*)::int` }).from(newsArticles),
      db
        .select({ categoryId: newsArticles.categoryId, count: sql<number>`count(*)::int` })
        .from(newsArticles)
        .groupBy(newsArticles.categoryId),
      db
        .select({ categoryId: resources.categoryId, count: sql<number>`count(*)::int` })
        .from(resources)
        .groupBy(resources.categoryId),
      db
        .select({ status: newsArticles.status, count: sql<number>`count(*)::int` })
        .from(newsArticles)
        .groupBy(newsArticles.status),
      db
        .select({ isPublished: resources.isPublished, count: sql<number>`count(*)::int` })
        .from(resources)
        .groupBy(resources.isPublished),
      db
        .select({
          day: sql<string>`to_char(created_at, 'YYYY-MM-DD')`,
          count: sql<number>`count(*)::int`,
        })
        .from(docs)
        .where(gte(docs.createdAt, since30d))
        .groupBy(sql`to_char(created_at, 'YYYY-MM-DD')`)
        .orderBy(sql`to_char(created_at, 'YYYY-MM-DD')`),
      db
        .select({
          day: sql<string>`to_char(created_at, 'YYYY-MM-DD')`,
          count: sql<number>`count(*)::int`,
        })
        .from(newsArticles)
        .where(gte(newsArticles.createdAt, since30d))
        .groupBy(sql`to_char(created_at, 'YYYY-MM-DD')`)
        .orderBy(sql`to_char(created_at, 'YYYY-MM-DD')`),
      db
        .select({
          day: sql<string>`to_char(created_at, 'YYYY-MM-DD')`,
          count: sql<number>`count(*)::int`,
        })
        .from(resources)
        .where(gte(resources.createdAt, since30d))
        .groupBy(sql`to_char(created_at, 'YYYY-MM-DD')`)
        .orderBy(sql`to_char(created_at, 'YYYY-MM-DD')`),
    ])

    return reply.send(
      success({
        overview: {
          totalArticles: articleCountRow[0]?.c ?? 0,
          totalResources: resourceCountRow[0]?.c ?? 0,
          totalNews: newsCountRow[0]?.c ?? 0,
        },
        byCategory: {
          news: newsByCategoryRows.map((r) => ({ categoryId: r.categoryId, count: r.count })),
          resources: resourceByCategoryRows.map((r) => ({
            categoryId: r.categoryId,
            count: r.count,
          })),
        },
        byStatus: {
          // newsArticles.status: 0=草稿 1=已发布
          news: newsByStatusRows.map((r) => ({ status: r.status, count: r.count })),
          // resources.isPublished: true=已发布 false=未发布
          resources: resourceByPublishedRows.map((r) => ({
            isPublished: r.isPublished,
            count: r.count,
          })),
        },
        byTime: {
          articles: articleTimeRows.map((r) => ({ day: r.day, count: r.count })),
          news: newsTimeRows.map((r) => ({ day: r.day, count: r.count })),
          resources: resourceTimeRows.map((r) => ({ day: r.day, count: r.count })),
        },
      }),
    )
  })

  // ===========================================================================
  // 11. 访问趋势(2026-09-17,4-4-14):基于 visit_logs 真实字段聚合
  // 可算指标:PV/UV/新增访客(会话首访)/来源(referer 域名)/热门页面/覆盖城市。
  // duration / bounceRate 数据源不存在,不做假指标。
  // ===========================================================================
  const visitTrendQuerySchema = z.object({
    granularity: z.enum(['day', 'week', 'month']).default('day'),
  })

  server.get('/stats/visit-trend', async (request, reply) => {
    const q = visitTrendQuerySchema.safeParse(request.query)
    if (!q.success) return reply.status(400).send(error(400, '参数错误'))
    const gran = q.data.granularity
    const spanDays = gran === 'day' ? 30 : gran === 'week' ? 84 : 365
    // F-578:窗口端点是**业务日**(Asia/Shanghai),与写入端 visit_date 的 bizDayKey 同源。
    // 旧写法 toISOString().slice(0,10) 按 UTC 切:上海 00:00–08:00 整体偏移一天,
    // 且 start = now - spanDays 让「30 天窗口」实际带 31 个自然日(含当日 = spanDays-1 个回看)。
    const now = new Date()
    const end = bizDayKey(now)
    const start = bizDayKey(new Date(now.getTime() - (spanDays - 1) * 86400000))
    // 访客身份:登录用户 > 会话 > IP;日期列 visit_date(YYYY-MM-DD 字符串)缺失时回退 created_at
    const bucketExpr =
      gran === 'day'
        ? sql`d`
        : gran === 'week'
          ? sql`to_char(date_trunc('week', d::date), 'YYYY-MM-DD')`
          : sql`to_char(date_trunc('month', d::date), 'YYYY-MM-DD')`
    // 回退列也必须折成同一个业务日:裸 to_char(created_at) 跟随 DB 会话时区,与 visit_date 不同源
    const dateCol = sql`coalesce(visit_date, to_char(created_at AT TIME ZONE ${sql.raw(`'${BIZ_TZ}'`)}, 'YYYY-MM-DD'))`
    const visitorCol = sql`coalesce(user_id::text, session_id, ip, id::text)`
    try {
      const trendRows = (await db.execute(sql`
        SELECT ${bucketExpr} AS bucket,
               count(*)::int AS pv,
               count(DISTINCT ${visitorCol})::int AS uv
        FROM visit_logs WHERE ${dateCol} >= ${start} AND ${notInternalUserSql(sql`visit_logs.user_id`)}
        GROUP BY 1 ORDER BY 1
      `)) as Array<{ bucket: string; pv: number; uv: number }>
      const newUvRows = (await db.execute(sql`
        SELECT ${bucketExpr} AS bucket, count(*)::int AS uv FROM (
          SELECT ${visitorCol} AS vid, min(${dateCol}) AS fd
          FROM visit_logs WHERE ${dateCol} >= ${start} AND ${notInternalUserSql(sql`visit_logs.user_id`)}
          GROUP BY 1
        ) t GROUP BY 1 ORDER BY 1
      `)) as Array<{ bucket: string; uv: number }>
      const newUvMap = new Map(newUvRows.map((r) => [r.bucket, r.uv]))
      const totalRows = (await db.execute(sql`
        SELECT count(*)::int AS pv,
               count(DISTINCT ${visitorCol})::int AS uv,
               count(DISTINCT nullif(city, ''))::int AS cities
        FROM visit_logs WHERE ${dateCol} >= ${start} AND ${notInternalUserSql(sql`visit_logs.user_id`)}
      `)) as Array<{ pv: number; uv: number; cities: number }>
      const sourceRows = (await db.execute(sql`
        SELECT coalesce(nullif(substring(referer from '//([^/]+)'), ''), '直接访问') AS source,
               count(*)::int AS pv,
               count(DISTINCT ${visitorCol})::int AS uv
        FROM visit_logs WHERE ${dateCol} >= ${start} AND ${notInternalUserSql(sql`visit_logs.user_id`)}
        GROUP BY 1 ORDER BY pv DESC LIMIT 8
      `)) as Array<{ source: string; pv: number; uv: number }>
      const pageRows = (await db.execute(sql`
        SELECT coalesce(nullif(url, ''), '/') AS path,
               count(*)::int AS pv,
               count(DISTINCT ${visitorCol})::int AS uv
        FROM visit_logs WHERE ${dateCol} >= ${start} AND ${notInternalUserSql(sql`visit_logs.user_id`)}
        GROUP BY 1 ORDER BY pv DESC LIMIT 8
      `)) as Array<{ path: string; pv: number; uv: number }>
      const total = totalRows[0] ?? { pv: 0, uv: 0, cities: 0 }
      return reply.send(
        success({
          granularity: gran,
          range: { start, end },
          totalPv: total.pv,
          totalUv: total.uv,
          newUv: newUvRows.reduce((s, r) => s + r.uv, 0),
          cityCount: total.cities,
          trend: trendRows.map((r) => ({
            date: r.bucket,
            pv: r.pv,
            uv: r.uv,
            newUv: newUvMap.get(r.bucket) ?? 0,
          })),
          bySource: sourceRows,
          topPages: pageRows,
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '访问趋势查询失败'))
    }
  })

  // ===========================================================================
  // 12. 角色授权用户(2026-09-17,4-4-14):已授权/未分配用户列表 + 批量授权/取消
  // 字段对齐 users 真实列:username/nickname/email/phone/status(0=禁用 1=正常 3=注销)
  // ===========================================================================
  const roleUsersQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(15),
    username: z.string().max(64).optional(),
    phone: z.string().max(20).optional(),
  })
  const userCols = {
    id: users.id,
    username: users.username,
    nickname: users.nickname,
    email: users.email,
    phone: users.phone,
    status: users.status,
    createdAt: users.createdAt,
  }

  server.get('/roles/:id/users', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    if (!isUuidString(p.data.id)) return reply.status(404).send(error(404, '记录不存在'))
    const q = roleUsersQuerySchema.safeParse(request.query)
    if (!q.success) return reply.status(400).send(error(400, '参数错误'))
    const { page, pageSize, username, phone } = q.data
    try {
      const conds = [eq(userRoles.roleId, p.data.id)]
      if (username) conds.push(ilike(users.username, `%${username}%`))
      // DB-35:phone 存密文,ilike 中缀不可用;降级为 phone_lookup 精确匹配。
      if (phone) {
        const phoneLookup = contactLookupForSearch('phone', phone)
        if (phoneLookup) conds.push(eq(users.phoneLookup, phoneLookup))
        else conds.push(sql`false`)
      }
      const where = and(...conds)
      const [list, totalRows] = await Promise.all([
        db
          .select(userCols)
          .from(userRoles)
          .innerJoin(users, eq(users.id, userRoles.userId))
          .where(where)
          .orderBy(desc(userRoles.createdAt))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(userRoles)
          .innerJoin(users, eq(users.id, userRoles.userId))
          .where(where),
      ])
      return reply.send(
        success({
          list: list.map((r) => decryptPublicContact(r)),
          total: totalRows[0]?.count ?? 0,
          page,
          pageSize,
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询授权用户失败'))
    }
  })

  server.get('/roles/:id/unallocated-users', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    // 形状闸(2026-09-28 普查收口):下面这些 :id 最终会被喂进 uuid 列,非 uuid 字面量让 Postgres
    // 抛 22P02 invalid input syntax for type uuid,而未被兜住就是 500 —— 于是"这条不存在"与
    // "服务坏了"在响应上完全同形。判据只有一份(utils/uuid.ts 的 isUuidString),闸必须在进 SQL 之前。
    if (!isUuidString(p.data.id)) return reply.status(404).send(error(404, '记录不存在'))
    const q = roleUsersQuerySchema.safeParse(request.query)
    if (!q.success) return reply.status(400).send(error(400, '参数错误'))
    const { page, pageSize, username, phone } = q.data
    try {
      const allocated = db
        .select({ id: userRoles.userId })
        .from(userRoles)
        .where(eq(userRoles.roleId, p.data.id))
      const conds = [notInArray(users.id, allocated)]
      if (username) conds.push(ilike(users.username, `%${username}%`))
      // DB-35:phone 存密文,ilike 中缀不可用;降级为 phone_lookup 精确匹配。
      if (phone) {
        const phoneLookup = contactLookupForSearch('phone', phone)
        if (phoneLookup) conds.push(eq(users.phoneLookup, phoneLookup))
        else conds.push(sql`false`)
      }
      const where = and(...conds)
      const [list, totalRows] = await Promise.all([
        db
          .select(userCols)
          .from(users)
          .where(where)
          .orderBy(desc(users.createdAt))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(users)
          .where(where),
      ])
      return reply.send(
        success({
          list: list.map((r) => decryptPublicContact(r)),
          total: totalRows[0]?.count ?? 0,
          page,
          pageSize,
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询未授权用户失败'))
    }
  })

  // POST /roles/:id/users(授权,兼容单个/批量)、DELETE /roles/:id/users/:userId(单个取消)、
  // DELETE /roles/:id/users(批量取消)全部由 admin-extended/role-routes.ts 提供实现——
  // 此处不得重复注册,否则 Fastify FST_ERR_DUPLICATED_ROUTE 会在启动时炸掉整个服务
  // (2026-09-17 生产事故实证)。
}

export default statsRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

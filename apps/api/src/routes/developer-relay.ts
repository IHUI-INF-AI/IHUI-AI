// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /api/developer/relay 网关用户侧端点(P0-5f 配套,2026-07-29 立)。
 *
 * 端点清单:
 * 1. GET   /developer/relay/keys     — 当前用户的 API Key 列表(含 tokenBalance/costBalanceCents 余额)
 * 2. POST  /developer/relay/keys     — 创建 API Key(P0-7 支持 4 安全字段)
 * 3. PATCH /developer/relay/keys/:id — 更新 API Key(P0-7 支持 4 安全字段)
 * 4. GET   /developer/relay/usage    — 当前用户的用量明细(按模型/按日 聚合)
 * 5. GET   /developer/relay/logs     — 当前用户的调用日志(分页)
 * 6. POST  /developer/relay/keys/:id/recharge — 充值(用钱包余额充值 API Key 余额,生产环境需接支付)
 * 7. POST  /developer/relay/redeem   — 兑换码充值
 * 8. POST  /developer/relay/keys/:id/reset — 重置 secret(轮换,新 secret 仅此一次返回)
 *
 * 复用 developerApiKeys + llmCallLogs 表。
 */
import type { FastifyPluginAsync, FastifyReply } from 'fastify'
import { z } from 'zod'
import { appendFile, readFile } from 'node:fs/promises'
import path from 'node:path'
import { eq, and, gte, lte, desc, sql, like, isNotNull, type SQL } from 'drizzle-orm'
import { dbRead } from '../db/index.js'
import { db } from '../db/index.js'
import { developerApiKeys, llmCallLogs, aiModelMappings } from '@ihui/database'
import { success, error, emptyToUndefined } from '../utils/response.js'
import { composeApiCredential } from '../utils/api-key-credential.js'
import { requireAuth } from '../plugins/require-permission.js'
import { paginationSchema } from './admin/_shared.js'
import { rechargeApiKeyFromWallet } from '../services/relay-billing-service.js'
import { sumRelayCostCentsSql } from '../services/relay-cost.js'
import { createMapping, listMappings } from '../services/model-mapping-service.js'
import { redeemCode } from '../services/redemption-code-service.js'
import { requireStepUpForTwoFactorUser } from '../services/two-factor-step-up-store.js'
import { idParamSchema } from './admin/_shared.js'
import {
  createKey,
  updateKey,
  rotateSecret,
  revokeKey,
  deleteKey,
} from '../services/developer-api-keys-service.js'
import { claimCoupon, listUserCoupons } from '../services/coupon-service.js'
import { listUserCommissions } from '../services/relay-commission-service.js'
import { getTieredProgress } from '../services/tiered-pricing-service.js'
import {
  listApiSubscriptionPlans,
  getUserSubscriptionStatus,
} from '../services/api-subscription-service.js'
import { placeOrder } from '../services/order-service.js'
import { isUuidString } from '../utils/uuid.js'
<<<<<<< 9ef38e5282eb2a6fb7cdb2b79a4e741ece98ecce
import { gatewayKeyMcpSettings, listMagpieKeyMcp } from '../services/relay-magpie-gateway-keys.js'
=======
import { MagpieAdminError } from '../services/relay-magpie-admin-auth.js'
import { MagpieGatewayApiError } from '../services/relay-magpie-remote-serving.js'
import {
  listMagpieGatewayKeys,
  listMagpieKeyMcp,
  setMagpieGatewayKeyListSetting,
} from '../services/relay-magpie-gateway-keys.js'
import {
  buildGatewayKeyWebCaller,
  gatewayKeyMcpBodySchema,
  sanitizeGatewayKeyView,
} from '../services/relay-magpie-gateway-key-view.js'
import {
  buildUserUsageCaller,
  getMagpieUsageRequestsForCaller,
  getMagpieUsageSummaryForCaller,
  parseUsageRequestQuery,
} from '../services/relay-magpie-usage.js'
import { getContextBreakdownView } from '../services/relay-context-breakdown.js'
>>>>>>> c25e63be62b2597f96bd882a754f3fd43c9132d5

/** 2026-12-06:接入成功率埋点存储——JSONL 追加(不建表、不动生产 schema,零迁移风险)。
 *  每行 {ts,userId,keyId,ok,failed[]};读写都按 userId 过滤,单行 <512B 追加写原子。 */
const PROBE_LOG_PATH =
  process.env.IHUI_PROBE_LOG_PATH ||
  path.join('D:\\DevEnv\\ihui-prod', 'deploy', 'run', 'probe-events.jsonl')

async function recordProbeEvent(entry: {
  userId: string
  keyId: string
  ok: boolean
  failed: string[]
}): Promise<void> {
  try {
    await appendFile(PROBE_LOG_PATH, JSON.stringify({ ts: Date.now(), ...entry }) + '\n', 'utf8')
  } catch {
    /* 埋点失败绝不影响自检主流程 */
  }
}

const usageQuerySchema = z.object({
  /** 起始日期 YYYY-MM-DD(默认近 30 天) */
  startDate: z.transform(emptyToUndefined).pipe(
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
  ),
  /** 分组维度:model / day(默认 model) */
  groupBy: z.enum(['model', 'day']).default('model'),
  /** 调用模式筛选:all=全部 / relay=网关 / byok=BYOK(默认 all) */
  mode: z.enum(['all', 'relay', 'byok']).default('all'),
})

const logsQuerySchema = paginationSchema.extend({
  model: z.transform(emptyToUndefined).pipe(z.string().max(100).optional()),
  status: z.transform(emptyToUndefined).pipe(z.enum(['success', 'error', 'partial']).optional()),
  /** API Key 筛选(仅当前用户名下的 Key)*/
  apiKeyId: z.transform(emptyToUndefined).pipe(z.uuid().optional()),
  /** 渠道筛选,精确匹配 provider_code */
  provider: z.transform(emptyToUndefined).pipe(z.string().max(100).optional()),
  /** 客户端 IP 筛选,支持 LIKE 通配符(如 '192.168.%')*/
  clientIp: z.transform(emptyToUndefined).pipe(z.string().max(100).optional()),
  /** 最小耗时毫秒,筛选 latency_ms >= minLatency(慢调用分析)*/
  minLatency: z.transform(emptyToUndefined).pipe(z.coerce.number().int().min(0).optional()),
  /** 最大耗时毫秒 */
  maxLatency: z.transform(emptyToUndefined).pipe(z.coerce.number().int().min(0).optional()),
  /** HTTP 状态码筛选(如 429 限流/500 错误专项)*/
  httpStatus: z
    .transform(emptyToUndefined)
    .pipe(z.coerce.number().int().min(100).max(599).optional()),
  /** 最小成本分 */
  minCost: z.transform(emptyToUndefined).pipe(z.coerce.number().int().min(0).optional()),
  /** 最大成本分 */
  maxCost: z.transform(emptyToUndefined).pipe(z.coerce.number().int().min(0).optional()),
})

const rechargeBodySchema = z
  .object({
    /** 充值 token 数(必须为正整数,P0-7 防负数/0 刷余额) */
    tokenDelta: z.number().int().positive().optional(),
    /** 充值成本额度(分,必须为正整数) */
    costDeltaCents: z.number().int().positive().optional(),
  })
  .refine((d) => d.tokenDelta !== undefined || d.costDeltaCents !== undefined, {
    message: 'tokenDelta 或 costDeltaCents 至少填一个',
  })

/**
 * F-576:充值成功邮件的展示口径。
 *
 * 金额只有一个来源 = 订单金额 `costDeltaCents`(分→元,两位小数);
 * `tokenDelta` 是到账额度条数,量纲不同,只作为独立的「到账额度」文案,绝不参与金额加法。
 */
export function buildWalletRechargeMailAmounts(input: {
  costDeltaCents?: number
  tokenDelta?: number
}): { costYuan: string; creditTokens: number } {
  return {
    costYuan: ((input.costDeltaCents ?? 0) / 100).toFixed(2),
    creditTokens: input.tokenDelta ?? 0,
  }
}

/** 兑换码兑换 body(P0-5 刮刮卡式裂变充值,2026-07-31 立) */
const redeemBodySchema = z.object({
  /** 兑换码(IHUI-XXXX-XXXX-XXXX,自动 normalize 去空格/转大写) */
  code: z.string().min(1, '兑换码不能为空').max(64),
  /** 可选:指定充值到哪个 API Key;未传则用用户最新 active Key */
  apiKeyId: z.transform(emptyToUndefined).pipe(z.uuid().optional()),
})

// --- P0-7 安全字段 schema 片段(创建/更新共用)---
const securityFieldsSchema = {
  /** 过期时间(ISO 字符串,null = 永不过期) */
  expiresAt: z.string().nullable().optional(),
  /** IP 白名单(null/空 = 不限制),支持 CIDR */
  allowedIps: z.array(z.string()).nullable().optional(),
  /** 模型白名单(null/空 = 不限制),支持通配符 gpt-4* */
  allowedModels: z.array(z.string()).nullable().optional(),
  /** 单次请求 token 上限(null = 不限制) */
  maxTokensPerReq: z.number().int().positive().nullable().optional(),
}

/** 创建 API Key body(P0-7 支持安全字段) */
const createKeyBodySchema = z.object({
  name: z.string().min(1, '名称不能为空').max(100),
  permissions: z.array(z.string()).optional(),
  rateLimit: z.number().int().min(1).max(10000).optional(),
  ...securityFieldsSchema,
})

/** 更新 API Key body(P0-7 支持安全字段,所有字段可选) */
const updateKeyBodySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  permissions: z.array(z.string()).optional(),
  rateLimit: z.number().int().min(1).max(10000).optional(),
  status: z.enum(['active', 'revoked']).optional(),
  ...securityFieldsSchema,
})

/** 优惠券查询 query(2026-07-31 立) */
const couponsQuerySchema = z.object({
  status: z.transform(emptyToUndefined).pipe(z.enum(['unused', 'used', 'expired']).optional()),
})

/** 优惠券领取 body(2026-07-31 立,用户输入券码领取) */
const couponClaimBodySchema = z.object({
  /** 券码(IHUI-COUPON-XXXXXXXXXXXX,自动 normalize 去空格/转大写) */
  code: z.string().min(1, '券码不能为空').max(64),
  /** 裂变券专属:分享人的 user_coupon.id(通过分享链接领取时传入) */
  referrerUserCouponId: z.transform(emptyToUndefined).pipe(z.uuid().optional()),
})

function replyGatewayKeyError(reply: FastifyReply, err: unknown): FastifyReply | null {
  if (err instanceof MagpieAdminError || err instanceof MagpieGatewayApiError) {
    return reply.status(err.statusCode).send(error(err.statusCode, err.message, err.code))
  }
  return null
}

const developerRelayRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAuth)

  // ===== 1. GET /developer/relay/keys — API Key 列表(含余额,脱敏 secret) =====
  server.get('/developer/relay/keys', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    try {
      const rows = await dbRead
        .select({
          id: developerApiKeys.id,
          name: developerApiKeys.name,
          key: developerApiKeys.key,
          permissions: developerApiKeys.permissions,
          status: developerApiKeys.status,
          rateLimit: developerApiKeys.rateLimit,
          tokenBalance: developerApiKeys.tokenBalance,
          costBalanceCents: developerApiKeys.costBalanceCents,
          tokenUsedTotal: developerApiKeys.tokenUsedTotal,
          costUsedTotalCents: developerApiKeys.costUsedTotalCents,
          // P0-7 安全粒度字段
          expiresAt: developerApiKeys.expiresAt,
          allowedIps: developerApiKeys.allowedIps,
          allowedModels: developerApiKeys.allowedModels,
          maxTokensPerReq: developerApiKeys.maxTokensPerReq,
          lastUsedAt: developerApiKeys.lastUsedAt,
          createdAt: developerApiKeys.createdAt,
          updatedAt: developerApiKeys.updatedAt,
        })
        .from(developerApiKeys)
        .where(eq(developerApiKeys.userId, userId))
        .orderBy(desc(developerApiKeys.createdAt))
      return reply.send(
        success({
          list: rows.map((row) => ({ ...row, ...gatewayKeyMcpSettings(row.permissions) })),
          servers: (await listMagpieKeyMcp()).servers,
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询 API Key 列表失败'))
    }
  })

  // ===== 1b. POST /developer/relay/keys — 创建 API Key(P0-7 支持安全字段) =====
  server.post('/developer/relay/keys', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    // F-391:创建 API Key 会下发明文 secret,与轮换同级敏感操作,已开 2FA 的账号须先完成 step-up
    const stepUp = await requireStepUpForTwoFactorUser({ userId, redis: request.server.redis })
    if (!stepUp.ok) {
      return reply
        .status(401)
        .send(
          error(
            401,
            stepUp.code === 'STEP_UP_REQUIRED'
              ? '该操作需要二次验证：请先调用 POST /auth/2fa/step-up 提交当前 TOTP 验证码（5 分钟内有效）'
              : '暂时无法确认该账号的两步验证状态，请稍后重试',
            stepUp.code,
          ),
        )
    }
    const parsed = createKeyBodySchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))

    try {
      const d = parsed.data
      const result = await createKey(userId, {
        name: d.name,
        permissions: d.permissions,
        rateLimit: d.rateLimit,
        // ISO 字符串 → Date;null → null(永不过期);undefined → undefined(默认)
        expiresAt: typeof d.expiresAt === 'string' ? new Date(d.expiresAt) : d.expiresAt,
        allowedIps: d.allowedIps,
        allowedModels: d.allowedModels,
        maxTokensPerReq: d.maxTokensPerReq,
      })
      // 脱敏:不返回 secret 哈希,仅返回明文 secret(仅此一次)
      // 跳过响应脱敏(2026-09-13 修复):否则 response-sanitizer 把 apiKey/secret
      // 字段打成 '***',开发者永远拿不到明文 key,key 创建即作废
      request.skipResponseSanitization = true
      const { secret: _s, ...safe } = result.apiKey
      // credential = 单凭据组合形态 `<ihui_key>.<sk_secret>`（2026-10-23 加）：
      // 绝大多数 OpenAI 兼容客户端只有一个 "API Key" 输入框，没有地方填 X-Api-Secret。
      // 直接把这一串粘进去即可同时携带两因子，避免用户拿 sk_ 当 Bearer 撞 403。
      return reply.status(201).send(
        success({
          apiKey: safe,
          secret: result.secret,
          credential: composeApiCredential(result.apiKey.key, result.secret),
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '创建 API Key 失败'))
    }
  })

  // ===== 1c. PATCH /developer/relay/keys/:id — 更新 API Key(P0-7 支持安全字段) =====
  server.patch('/developer/relay/keys/:id', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    if (!isUuidString(p.data.id)) return reply.status(400).send(error(400, 'id 格式不正确'))
    const parsed = updateKeyBodySchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))

    try {
      const d = parsed.data
      const updated = await updateKey(p.data.id, userId, {
        name: d.name,
        permissions: d.permissions,
        rateLimit: d.rateLimit,
        status: d.status,
        expiresAt: typeof d.expiresAt === 'string' ? new Date(d.expiresAt) : d.expiresAt,
        allowedIps: d.allowedIps,
        allowedModels: d.allowedModels,
        maxTokensPerReq: d.maxTokensPerReq,
      })
      if (!updated) return reply.status(404).send(error(404, 'API Key 不存在或无权操作'))
      // 脱敏:不返回 secret 哈希
      const { secret: _s, ...safe } = updated
      return reply.send(success(safe))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '更新 API Key 失败'))
    }
  })

  // ===== 1d. POST /developer/relay/keys/:id/reset — 重置 secret(轮换) =====
  // 2026-09-13 新增:此前前端「重置」按钮调用的 /api/developer/keys/:id/reset 属兼容路由,
  // 网关用户侧无对应端点。轮换后新 secret 仅此一次返回(跳过响应脱敏)。
  server.post('/developer/relay/keys/:id/reset', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    // 2FA step-up 闸：已开 2FA 的账号，轮换并重新下发 secret 前须有窗内二次验证
    const stepUp = await requireStepUpForTwoFactorUser({ userId, redis: request.server.redis })
    if (!stepUp.ok) {
      return reply
        .status(401)
        .send(
          error(
            401,
            stepUp.code === 'STEP_UP_REQUIRED'
              ? '该操作需要二次验证：请先调用 POST /auth/2fa/step-up 提交当前 TOTP 验证码（5 分钟内有效）'
              : '暂时无法确认该账号的两步验证状态，请稍后重试',
            stepUp.code,
          ),
        )
    }
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    try {
      const result = await rotateSecret(p.data.id, userId)
      if (!result) return reply.status(404).send(error(404, 'API Key 不存在或无权操作'))
      request.skipResponseSanitization = true
      const { secret: _s, ...safe } = result.apiKey
      // credential 同创建端点：轮换后同样下发可直接粘贴的单凭据组合形态
      return reply.send(
        success({
          apiKey: safe,
          secret: result.secret,
          credential: composeApiCredential(result.apiKey.key, result.secret),
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '重置 API Key 失败'))
    }
  })

  // ===== 1e. POST /developer/relay/keys/:id/revoke — 吊销 Key(软操作,2026-09-16 立) =====
  // 与 PATCH status 的区别:吊销是显式业务动作,语义独立、幂等(重复吊销返回成功)、
  // 只做 status='revoked' 单向迁移;恢复走 PATCH status='active'。
  // 吊销后 checkQuota(status !== 'active')立即拒绝,llm_call_logs 关联记录保留。
  server.post('/developer/relay/keys/:id/revoke', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    try {
      // revoked 由 revokeKey 的库侧回报派生(2026-09-27):旧形态拿 okRevoked 只做 404 闸,
      // 过了闸再回常量 true —— 而写链无 RETURNING 时"UPDATE 命中 0 行"也算过了闸。
      const okRevoked = await revokeKey(p.data.id, userId)
      if (!okRevoked) return reply.status(404).send(error(404, 'API Key 不存在或无权操作'))
      return reply.send(success({ revoked: okRevoked }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '吊销 API Key 失败'))
    }
  })

  // ===== 1c. DELETE /developer/relay/keys/:id — 彻底删除 Key =====
  // 2026-12-05:与吊销(revoked,可重新启用)不同,删除是不可恢复的整行移除。
  // 前端已有二次确认弹窗(「删除后不可恢复」),后端只做归属校验后直删。
  server.delete('/developer/relay/keys/:id', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    // 2026-12-05:id 是 uuid 列,非 uuid 字符串会让 DB 抛 22P02 变 500;
    // 对客户端来说「这个 id 没有对应 Key」就是 404,不能让格式错误升级成服务端错误。
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(p.data.id)) {
      return reply.status(404).send(error(404, 'API Key 不存在或无权操作'))
    }
    try {
      const okDeleted = await deleteKey(p.data.id, userId)
      if (!okDeleted) return reply.status(404).send(error(404, 'API Key 不存在或无权操作'))
      return reply.send(success({ deleted: true }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '删除 API Key 失败'))
    }
  })

  // ===== 1g. POST /developer/relay/keys/:id/probe — 列表页「测试连接」服务端自检 =====
  // 2026-12-06:列表页拿不到明文 secret(库里只存哈希),无法像创建弹窗那样用完整凭证实调。
  // 服务端按「密钥可用性」四查:状态 / 有效期 / 余额 / 权限 —— 把客户最常卡住的
  // 「余额为 0(调用必 402)」「已吊销」「已过期」「权限为空」在点按钮时一次说清。
  server.post('/developer/relay/keys/:id/probe', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    if (!isUuidString(p.data.id))
      return reply.status(404).send(error(404, 'API Key 不存在或无权操作'))
    try {
      const rows = await dbRead
        .select({
          id: developerApiKeys.id,
          name: developerApiKeys.name,
          status: developerApiKeys.status,
          permissions: developerApiKeys.permissions,
          tokenBalance: developerApiKeys.tokenBalance,
          costBalanceCents: developerApiKeys.costBalanceCents,
          expiresAt: developerApiKeys.expiresAt,
          allowedModels: developerApiKeys.allowedModels,
        })
        .from(developerApiKeys)
        .where(and(eq(developerApiKeys.id, p.data.id), eq(developerApiKeys.userId, userId)))
        .limit(1)
      const k = rows[0]
      if (!k) return reply.status(404).send(error(404, 'API Key 不存在或无权操作'))

      const checks: Array<{ name: string; pass: boolean; message: string }> = []

      // 1) 状态
      const active = k.status === 'active'
      checks.push({
        name: '状态',
        pass: active,
        message: active ? '已启用' : `当前状态为「${k.status}」，请先启用`,
      })
      // 2) 有效期
      const expired = k.expiresAt ? new Date(k.expiresAt).getTime() <= Date.now() : false
      checks.push({
        name: '有效期',
        pass: !expired,
        message: expired ? '已过期，请重新设置有效期' : '有效',
      })
      // 3) 余额(-1 = 不限额度)
      const tokenBal = Number(k.tokenBalance ?? 0)
      const costBal = Number(k.costBalanceCents ?? 0)
      const balanceOk = tokenBal > 0 || costBal > 0
      checks.push({
        name: '余额',
        pass: balanceOk,
        message: balanceOk
          ? tokenBal === -1 || costBal === -1
            ? '不限额度'
            : `可用（Token ${tokenBal} / 成本 ${(costBal / 100).toFixed(2)} 元）`
          : '余额为 0：直接调用网关会提示「余额不足」，请先点「充值」',
      })
      // 4) 权限
      const perms = Array.isArray(k.permissions) ? (k.permissions as string[]) : []
      const permOk = perms.length > 0
      checks.push({
        name: '权限',
        pass: permOk,
        message: permOk ? `已授权：${perms.join('、')}` : '未配置任何权限，请重新创建或联系客服',
      })

      const ok = checks.every((c) => c.pass)
      // 埋点:成功/失败 + 失败项名称,供「近 7 天接入成功率」看板统计
      void recordProbeEvent({
        userId,
        keyId: k.id,
        ok,
        failed: checks.filter((c) => !c.pass).map((c) => c.name),
      })
      return reply.send(
        success({
          ok,
          checks,
          summary: ok ? '连接正常：状态、有效期、余额、权限均就绪' : '存在未就绪项，见下方说明',
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '测试连接失败'))
    }
  })
  // ===== 1h. GET /developer/relay/probe-stats — 近 N 天「测试连接」自检成功率 =====
  // 2026-12-06:数据来自 probe 埋点 JSONL,按 userId 隔离;无记录时 rate=null 由前端显示「暂无数据」。
  server.get('/developer/relay/probe-stats', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const q = request.query as { days?: string } | undefined
    const days = Math.min(90, Math.max(1, Number(q?.days ?? 7) || 7))
    const since = Date.now() - days * 24 * 60 * 60 * 1000
    let lines: string[] = []
    try {
      const raw = await readFile(PROBE_LOG_PATH, 'utf8')
      lines = raw.split('\n')
    } catch {
      /* 文件不存在 = 尚无自检记录 */
    }
    let total = 0
    let okCount = 0
    const failReasons = new Map<string, number>()
    for (const line of lines) {
      if (!line) continue
      let e: { ts?: number; userId?: string; ok?: boolean; failed?: string[] } | null = null
      try {
        e = JSON.parse(line)
      } catch {
        continue
      }
      if (!e || e.userId !== userId || typeof e.ts !== 'number' || e.ts < since) continue
      total++
      if (e.ok) okCount++
      else for (const f of e.failed ?? []) failReasons.set(f, (failReasons.get(f) ?? 0) + 1)
    }
    const fail = total - okCount
    return reply.send(
      success({
        days,
        total,
        ok: okCount,
        fail,
        rate: total > 0 ? Math.round((okCount * 1000) / total) / 10 : null,
        failReasons: [...failReasons.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4)
          .map(([name, count]) => ({ name, count })),
      }),
    )
  })
  // ===== 2. GET /developer/relay/usage — 用量明细(按模型/按日 聚合) =====
  server.get('/developer/relay/usage', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const q = usageQuerySchema.safeParse(request.query)
    if (!q.success)
      return reply.status(400).send(error(400, q.error.issues[0]?.message ?? '参数错误'))
    const { startDate, groupBy, mode } = q.data

    const conds: ReturnType<typeof eq>[] = [eq(llmCallLogs.userId, userId)]
    if (startDate) {
      conds.push(gte(llmCallLogs.createdAt, new Date(`${startDate}T00:00:00Z`)))
    } else {
      // 默认近 30 天
      conds.push(gte(llmCallLogs.createdAt, new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)))
    }
    // BYOK 模式筛选:byokMode=true 表示 BYOK 调用,其余为网关调用。
    //
    // G-790(2026-10-05):**JSON 内容过滤必须与独立判别条件同谓词**。`byokMode` 这个顶层键
    // 今天只由 `relay-billing-service.recordCall` 写进 metadata,而该入口的
    // `apiKeyId: string` 是必填项并原样落 `api_key_id` 列 ⇒ 加下面这条对**现存行是 no-op**;
    // 但"只有这一族会写这个键"是今天的巧合而不是约束(上游同型论证:「今天 payload 里只有
    // artifact-published,它带的是嵌套的 artifact.id 而不是顶层 artifactId,但明天未必」)。
    // 明天任何别的写入者(内部任务 / 系统调用 / 新端点)给 metadata 打上顶层 `byokMode`,
    // 这张用量表就会混入无关条目,而**条数与分页都"看起来正常"** —— 所以条件不能省。
    //
    // 如实登记的边界:`llm_call_logs` **没有** byok 判别列,`api_key_id IS NOT NULL` 是
    // "该行是 API Key 计费流水"这一既有独立列给出的最强约束,不是 byok 本身的列。
    // 真正的收口是加 `byok_mode` 列(属迁移票,有严格规程,本票不建列),见
    // `routes/__tests__/README-g790-json-filter-inventory.md` 的「待迁移」格。
    if (mode === 'byok' || mode === 'relay') {
      conds.push(isNotNull(llmCallLogs.apiKeyId))
    }
    if (mode === 'byok') {
      conds.push(sql`${llmCallLogs.metadata}->>'byokMode' = 'true'`)
    } else if (mode === 'relay') {
      conds.push(
        sql`${llmCallLogs.metadata}->>'byokMode' IS NULL OR ${llmCallLogs.metadata}->>'byokMode' != 'true'`,
      )
    }
    const where = and(...conds)

    try {
      const groupCol =
        groupBy === 'day'
          ? sql<string>`to_char(${llmCallLogs.createdAt} at time zone 'Asia/Shanghai', 'YYYY-MM-DD')`
          : sql<string>`${llmCallLogs.model}`

      const rows = await dbRead
        .select({
          groupKey: groupCol.as('group_key'),
          callCount: sql<number>`count(*)::int`,
          totalTokens: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}), 0)::bigint::int`,
          promptTokens: sql<number>`coalesce(sum(${llmCallLogs.promptTokens}), 0)::bigint::int`,
          completionTokens: sql<number>`coalesce(sum(${llmCallLogs.completionTokens}), 0)::bigint::int`,
          successCount: sql<number>`count(*) filter (where ${llmCallLogs.status} = 'success')::int`,
          errorCount: sql<number>`count(*) filter (where ${llmCallLogs.status} = 'error')::int`,
          totalCostCents: sumRelayCostCentsSql(),
          // BYOK 调用次数(metadata->>'byokMode'='true')
          byokCallCount: sql<number>`count(*) filter (where ${llmCallLogs.metadata}->>'byokMode' = 'true')::int`,
          // 网关调用次数
          relayCallCount: sql<number>`count(*) filter (where ${llmCallLogs.metadata}->>'byokMode' IS NULL OR ${llmCallLogs.metadata}->>'byokMode' != 'true')::int`,
          // BYOK 上游成本合计(分)
          upstreamCostCents: sql<number>`coalesce(sum(((${llmCallLogs.metadata}->>'upstreamCostCents')::numeric)::bigint), 0)::bigint::int`,
          // BYOK 平台服务费合计(分)
          platformFeeCents: sql<number>`coalesce(sum(((${llmCallLogs.metadata}->>'platformFeeCents')::numeric)::bigint), 0)::bigint::int`,
        })
        .from(llmCallLogs)
        .where(where)
        .groupBy(groupCol)
        .orderBy(desc(sql`count(*)::int`))
        .limit(100)

      // 汇总
      const [summary] = await dbRead
        .select({
          totalCalls: sql<number>`count(*)::int`,
          totalTokens: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}), 0)::bigint::int`,
          totalCostCents: sumRelayCostCentsSql(),
          byokCallCount: sql<number>`count(*) filter (where ${llmCallLogs.metadata}->>'byokMode' = 'true')::int`,
          relayCallCount: sql<number>`count(*) filter (where ${llmCallLogs.metadata}->>'byokMode' IS NULL OR ${llmCallLogs.metadata}->>'byokMode' != 'true')::int`,
          upstreamCostCents: sql<number>`coalesce(sum(((${llmCallLogs.metadata}->>'upstreamCostCents')::numeric)::bigint), 0)::bigint::int`,
          platformFeeCents: sql<number>`coalesce(sum(((${llmCallLogs.metadata}->>'platformFeeCents')::numeric)::bigint), 0)::bigint::int`,
        })
        .from(llmCallLogs)
        .where(where)

      return reply.send(
        success({
          groupBy,
          mode,
          // ::bigint 在 postgres.js 下是字符串,出口统一转 number。
          rows: rows.map((r) => ({ ...r, totalCostCents: Number(r.totalCostCents) })),
          summary: {
            totalCalls: summary?.totalCalls ?? 0,
            totalTokens: summary?.totalTokens ?? 0,
            totalCostCents: Number(summary?.totalCostCents ?? 0),
            byokCallCount: summary?.byokCallCount ?? 0,
            relayCallCount: summary?.relayCallCount ?? 0,
            upstreamCostCents: summary?.upstreamCostCents ?? 0,
            platformFeeCents: summary?.platformFeeCents ?? 0,
          },
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询用量明细失败'))
    }
  })

  // ===== 3. GET /developer/relay/logs — 调用日志(分页) =====
  server.get('/developer/relay/logs', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const q = logsQuerySchema.safeParse(request.query)
    if (!q.success)
      return reply.status(400).send(error(400, q.error.issues[0]?.message ?? '参数错误'))
    const {
      page,
      pageSize,
      model,
      status,
      apiKeyId,
      provider,
      clientIp,
      minLatency,
      maxLatency,
      httpStatus,
      minCost,
      maxCost,
    } = q.data

    // 强制 userId 隔离:用户只能查自己的日志
    const conds: SQL[] = [eq(llmCallLogs.userId, userId)]
    if (model) conds.push(eq(llmCallLogs.model, model))
    if (status) conds.push(eq(llmCallLogs.status, status))
    if (apiKeyId) conds.push(eq(llmCallLogs.apiKeyId, apiKeyId))
    if (provider) conds.push(eq(llmCallLogs.providerCode, provider))
    if (clientIp) conds.push(like(llmCallLogs.clientIp, clientIp))
    if (minLatency !== undefined) conds.push(gte(llmCallLogs.latencyMs, minLatency))
    if (maxLatency !== undefined) conds.push(lte(llmCallLogs.latencyMs, maxLatency))
    if (httpStatus !== undefined) conds.push(eq(llmCallLogs.httpStatus, httpStatus))
    if (minCost !== undefined) conds.push(gte(llmCallLogs.costCents, minCost))
    if (maxCost !== undefined) conds.push(lte(llmCallLogs.costCents, maxCost))
    const where = and(...conds)

    try {
      const [list, totalRows] = await Promise.all([
        dbRead
          .select({
            id: llmCallLogs.id,
            model: llmCallLogs.model,
            promptTokens: llmCallLogs.promptTokens,
            completionTokens: llmCallLogs.completionTokens,
            totalTokens: llmCallLogs.totalTokens,
            latencyMs: llmCallLogs.latencyMs,
            status: llmCallLogs.status,
            errorMessage: llmCallLogs.errorMessage,
            metadata: llmCallLogs.metadata,
            createdAt: llmCallLogs.createdAt,
            // 高级筛选配套返回字段(字段由 schema subagent 同步添加)
            apiKeyId: llmCallLogs.apiKeyId,
            providerCode: llmCallLogs.providerCode,
            clientIp: llmCallLogs.clientIp,
            costCents: llmCallLogs.costCents,
            httpStatus: llmCallLogs.httpStatus,
            ttftMs: llmCallLogs.ttftMs,
          })
          .from(llmCallLogs)
          .where(where)
          .orderBy(desc(llmCallLogs.createdAt))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
        dbRead
          .select({ c: sql<number>`count(*)::int` })
          .from(llmCallLogs)
          .where(where),
      ])
      return reply.send(success({ list, total: totalRows[0]?.c ?? 0, page, pageSize }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询调用日志失败'))
    }
  })

  // ===== 4. POST /developer/relay/keys/:id/recharge — 充值 API Key 余额 =====
  // P0-7 修复(2026-08-05):原实现 adjustBalance 无成本直加余额(免费无限额度),
  // 改为钱包转账(扣 user_margins.tokenQuantity → Key 加余额 → token_flows 流水)。
  server.post('/developer/relay/keys/:id/recharge', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    // F-391:充值是钱包转账类资金操作,已开 2FA 的账号须先完成 step-up(与创建/轮换同一闸)
    const stepUp = await requireStepUpForTwoFactorUser({ userId, redis: request.server.redis })
    if (!stepUp.ok) {
      return reply
        .status(401)
        .send(
          error(
            401,
            stepUp.code === 'STEP_UP_REQUIRED'
              ? '该操作需要二次验证：请先调用 POST /auth/2fa/step-up 提交当前 TOTP 验证码（5 分钟内有效）'
              : '暂时无法确认该账号的两步验证状态，请稍后重试',
            stepUp.code,
          ),
        )
    }
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    const parsed = rechargeBodySchema.safeParse(request.body ?? {})
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))

    // 校验 Key 归属权
    const [existing] = await dbRead
      .select({
        id: developerApiKeys.id,
        userId: developerApiKeys.userId,
        name: developerApiKeys.name,
      })
      .from(developerApiKeys)
      .where(eq(developerApiKeys.id, p.data.id))
      .limit(1)
    if (!existing || existing.userId !== userId)
      return reply.status(404).send(error(404, 'API Key 不存在或无权操作'))

    try {
      const result = await rechargeApiKeyFromWallet(
        userId,
        p.data.id,
        parsed.data.tokenDelta ?? 0,
        parsed.data.costDeltaCents ?? 0,
      )
      if (!result) return reply.status(404).send(error(404, 'API Key 不存在'))
      // 钱包充值成功邮件通知(fire-and-forget,失败不阻塞充值)
      try {
        const [{ findUserById }, { sendEmail }, { renderWalletRechargeEmail, resolveWebOrigin }] =
          await Promise.all([
            import('../db/queries.js'),
            import('../services/email-service.js'),
            import('../services/email-templates.js'),
          ])
        const user = await findUserById(userId)
        if (user?.email) {
          const mailAmounts = buildWalletRechargeMailAmounts(parsed.data)
          const mail = renderWalletRechargeEmail({
            userName: user.nickname ?? undefined,
            keyName: existing.name,
            costYuan: mailAmounts.costYuan,
            creditTokens: mailAmounts.creditTokens,
            newTokenBalance: result.tokenBalance,
            keysUrl: `${resolveWebOrigin()}/models/keys`,
          })
          void sendEmail({
            to: user.email,
            subject: mail.subject,
            html: mail.html,
            text: mail.text,
            scene: 'notification',
            userId,
          }).catch(() => {})
        }
      } catch {
        /* 充值成功邮件失败不阻塞充值 */
      }
      return reply.send(success({ id: p.data.id, ...result }))
    } catch (e) {
      if (
        e &&
        typeof e === 'object' &&
        'statusCode' in e &&
        (e as { statusCode: number }).statusCode
      ) {
        const status = (e as { statusCode: number }).statusCode
        const msg = e instanceof Error ? e.message : '充值失败'
        return reply.status(status).send(error(status, msg))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '充值失败'))
    }
  })

  // ===== 5. POST /developer/relay/redeem — 兑换码充值(P0-5 刮刮卡式裂变充值) =====
  server.post('/developer/relay/redeem', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const parsed = redeemBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    try {
      const result = await redeemCode(parsed.data.code, userId, parsed.data.apiKeyId)
      if (!result.success) {
        // 兑换失败:根据 reason 返回不同状态码
        const reasonMap: Record<string, { status: number; msg: string }> = {
          code_not_found: { status: 404, msg: '兑换码不存在' },
          already_used: { status: 409, msg: '兑换码已被使用' },
          expired: { status: 410, msg: '兑换码已过期' },
          disabled: { status: 403, msg: '兑换码已被禁用' },
          not_unused: { status: 409, msg: '兑换码状态异常' },
          no_active_key: { status: 404, msg: '您还没有可用的 API Key,请先创建' },
          // F-396:不存在与不属于当前用户统一文案,不泄露他人 Key 是否存在
          key_not_found: { status: 404, msg: '指定的 API Key 不存在或无权操作' },
        }
        const mapped = reasonMap[result.reason ?? ''] ?? {
          status: 400,
          msg: result.reason ?? '兑换失败',
        }
        return reply.status(mapped.status).send(error(mapped.status, mapped.msg))
      }
      // 兑换成功邮件通知(fire-and-forget,失败不阻塞兑换)
      try {
        const [{ findUserById }, { sendEmail }, { renderRedeemSuccessEmail, resolveWebOrigin }] =
          await Promise.all([
            import('../db/queries.js'),
            import('../services/email-service.js'),
            import('../services/email-templates.js'),
          ])
        const user = await findUserById(userId)
        if (user?.email) {
          const mail = renderRedeemSuccessEmail({
            userName: user.nickname ?? undefined,
            code: parsed.data.code,
            tokenAmount: result.tokenAmount ?? 0,
            newTokenBalance: result.newTokenBalance ?? 0,
            keysUrl: `${resolveWebOrigin()}/models/keys`,
          })
          void sendEmail({
            to: user.email,
            subject: mail.subject,
            html: mail.html,
            text: mail.text,
            scene: 'notification',
            userId,
          }).catch(() => {})
        }
      } catch {
        /* 兑换成功邮件失败不阻塞兑换 */
      }
      return reply.send(
        success({
          tokenAmount: result.tokenAmount,
          newTokenBalance: result.newTokenBalance,
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '兑换失败'))
    }
  })

  // ===== P0-4 模型映射端点(2026-07-31 立,降本神器:用户配 gpt-4o → deepseek-chat)=====

  const createMappingBodySchema = z.object({
    /** 指定则创建 Key 级映射,不指定则创建用户级映射(userId 自动取当前用户) */
    apiKeyId: z.uuid().nullable().optional(),
    sourceModel: z.string().min(1, 'source_model 不能为空').max(128),
    targetModel: z.string().min(1, 'target_model 不能为空').max(128),
    priority: z.number().int().optional(),
    enabled: z.boolean().optional(),
  })

  // 5. GET /developer/relay/model-mappings — 当前用户的模型映射列表(含全局映射)
  server.get('/developer/relay/model-mappings', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    // 返回当前用户级 + Key 级 + 全局映射(用户能看到全局映射以便了解生效规则)
    const [userMappings, globalMappings] = await Promise.all([
      listMappings({ userId }),
      listMappings({ userId: null, apiKeyId: null }),
    ])
    return reply.send(
      success({
        list: [...userMappings, ...globalMappings],
        total: userMappings.length + globalMappings.length,
      }),
    )
  })

  // 6. POST /developer/relay/model-mappings — 创建用户级或 Key 级映射
  server.post('/developer/relay/model-mappings', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const parsed = createMappingBodySchema.safeParse(request.body ?? {})
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const { apiKeyId, sourceModel, targetModel, priority, enabled } = parsed.data

    // 如果指定 apiKeyId,校验 Key 归属权
    if (apiKeyId) {
      const [existing] = await dbRead
        .select({ id: developerApiKeys.id, userId: developerApiKeys.userId })
        .from(developerApiKeys)
        .where(eq(developerApiKeys.id, apiKeyId))
        .limit(1)
      if (!existing || existing.userId !== userId)
        return reply.status(404).send(error(404, 'API Key 不存在或无权操作'))
    }

    try {
      const row = await createMapping({
        userId,
        apiKeyId: apiKeyId ?? null,
        sourceModel,
        targetModel,
        priority: priority ?? 0,
        enabled: enabled ?? true,
      })
      return reply.send(success(row))
    } catch (e) {
      request.log.error(e)
      const msg = e instanceof Error ? e.message : '创建失败'
      if (msg.includes('unique') || msg.includes('duplicate') || msg.includes('冲突')) {
        return reply.status(409).send(error(409, '该作用域内 source_model 已存在映射'))
      }
      return reply.status(500).send(error(500, '创建映射失败,请稍后重试'))
    }
  })

  // 7. DELETE /developer/relay/model-mappings/:id — 删除映射(ownership 校验)
  server.delete('/developer/relay/model-mappings/:id', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    // 形状闸(2026-09-28 普查收口):下面这些 :id 最终会被喂进 uuid 列,非 uuid 字面量让 Postgres
    // 抛 22P02 invalid input syntax for type uuid,而未被兜住就是 500 —— 于是"这条不存在"与
    // "服务坏了"在响应上完全同形。判据只有一份(utils/uuid.ts 的 isUuidString),闸必须在进 SQL 之前。
    if (!isUuidString(p.data.id)) return reply.status(400).send(error(400, 'id 格式不正确'))

    // 查映射行 + ownership 校验
    const [existing] = await dbRead
      .select()
      .from(aiModelMappings)
      .where(eq(aiModelMappings.id, p.data.id))
      .limit(1)
    if (!existing) return reply.status(404).send(error(404, '映射不存在'))

    // ownership:映射 userId === 当前用户,或映射 apiKeyId 属于当前用户
    if (existing.userId !== userId) {
      if (existing.apiKeyId) {
        const [key] = await dbRead
          .select({ userId: developerApiKeys.userId })
          .from(developerApiKeys)
          .where(eq(developerApiKeys.id, existing.apiKeyId))
          .limit(1)
        if (!key || key.userId !== userId)
          return reply.status(403).send(error(403, '无权删除该映射'))
      } else {
        // 全局映射或他人的用户级映射,用户无权删
        return reply.status(403).send(error(403, '无权删除全局或其他用户的映射'))
      }
    }

    const [deleted] = await db
      .delete(aiModelMappings)
      .where(eq(aiModelMappings.id, p.data.id))
      .returning({ id: aiModelMappings.id })
    if (!deleted) return reply.status(404).send(error(404, '映射不存在'))
    return reply.send(success({ id: deleted.id }))
  })

  // ===== 8. GET /developer/relay/commission-records — 当前用户的返佣记录(作为 beneficiary) =====
  // 查自己作为邀请人收到的返佣流水,强制 beneficiaryUserId = 当前用户(用户只能查自己的返佣收入)
  server.get('/developer/relay/commission-records', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const q = paginationSchema.safeParse(request.query)
    if (!q.success) {
      return reply.status(400).send(error(400, q.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const result = await listUserCommissions(userId, q.data.page, q.data.pageSize)
      return reply.send(
        success({
          records: result.records,
          total: result.total,
          page: q.data.page,
          pageSize: q.data.pageSize,
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询返佣记录失败'))
    }
  })

  // ===== 9. GET /developer/relay/coupons — 查自己可用券(2026-07-31 立) =====
  server.get('/developer/relay/coupons', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const q = couponsQuerySchema.safeParse(request.query)
    if (!q.success) {
      return reply.status(400).send(error(400, q.error.issues[0]?.message ?? '参数错误'))
    }

    try {
      const list = await listUserCoupons(userId, q.data.status)
      return reply.send(success({ list, total: list.length }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询优惠券失败'))
    }
  })

  // ===== 10. POST /developer/relay/coupons/redeem — 领券(用户输入码领取) =====
  server.post('/developer/relay/coupons/redeem', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const parsed = couponClaimBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    try {
      const result = await claimCoupon(userId, parsed.data.code, parsed.data.referrerUserCouponId)
      if (!result.success) {
        const reasonMap: Record<string, { status: number; msg: string }> = {
          code_not_found: { status: 404, msg: '优惠券码不存在' },
          disabled: { status: 403, msg: '优惠券已被禁用' },
          not_started: { status: 410, msg: '优惠券活动尚未开始' },
          expired: { status: 410, msg: '优惠券已过期' },
          sold_out: { status: 410, msg: '优惠券已发放完毕' },
          per_user_limit_exceeded: { status: 409, msg: '已超过每人限领数量' },
          insert_failed: { status: 500, msg: '领取失败' },
        }
        const mapped = reasonMap[result.reason ?? ''] ?? {
          status: 400,
          msg: result.reason ?? '领取失败',
        }
        return reply.status(mapped.status).send(error(mapped.status, mapped.msg))
      }
      return reply.send(success(result.userCoupon))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '领取优惠券失败'))
    }
  })

  // ===== 11. GET /developer/relay/tiered-progress — 当月阶梯计价进度(前端进度条用) =====
  // 返回当前用户指定模型的当月累计 token + 阶梯列表 + 下一阶梯信息
  // 强制 userId = 当前用户(用户只能查自己的阶梯进度)
  server.get('/developer/relay/tiered-progress', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const q = z
      .object({
        model: z.string().min(1, 'model 不能为空').max(128),
      })
      .safeParse(request.query)
    if (!q.success)
      return reply.status(400).send(error(400, q.error.issues[0]?.message ?? '参数错误'))

    try {
      const progress = await getTieredProgress(userId, q.data.model)
      return reply.send(success(progress))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询阶梯计价进度失败'))
    }
  })

  // ===== 12. GET /developer/relay/subscriptions — 当前用户订阅状态 + 可订阅方案 =====
  // 返回 { status: UserSubscriptionStatus, plans: PlanInfo[] }
  // 复用 api-subscription-service 的 getUserSubscriptionStatus + listApiSubscriptionPlans
  server.get('/developer/relay/subscriptions', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    try {
      const [status, planList] = await Promise.all([
        getUserSubscriptionStatus(userId),
        listApiSubscriptionPlans(),
      ])
      return reply.send(success({ status, plans: planList }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询订阅状态失败'))
    }
  })

  // ===== 13. POST /developer/relay/subscriptions/subscribe — 创建订阅订单 =====
  // body: { planId: string, payMethod: string }
  // 返回: { orderNo, amount, planId, planName, payMethod, checkoutUrl }
  // 流程:创建 pending 订单(orderType=6) → 前端跳转 checkoutUrl 支付 →
  //       支付回调触发 completeOrderWithSaga → activateOrderSubscription → activateApiSubscription
  // (支付激活链路已在 order-service + api-subscription-service 中实现)
  const subscribeBodySchema = z.object({
    planId: z.string().min(1, 'planId 不能为空'),
    payMethod: z.string().min(1, 'payMethod 不能为空'),
  })
  server.post('/developer/relay/subscriptions/subscribe', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const parsed = subscribeBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { planId, payMethod } = parsed.data

    try {
      // 校验 plan 存在且为 API 订阅方案(复用 listApiSubscriptionPlans 避免直接 import plans 表)
      const planList = await listApiSubscriptionPlans()
      const plan = planList.find((p) => p.id === planId)
      if (!plan) {
        return reply.status(404).send(error(404, '订阅方案不存在或不可用'))
      }

      // 创建 pending 订单(orderType=6 = API 订阅,productId=planId)
      const order = await placeOrder(
        {
          userId,
          amount: plan.price,
          orderType: 6,
          productId: planId,
          payType: payMethod,
          description: `API 订阅 - ${plan.name}`,
        },
        userId,
      )

      return reply.status(201).send(
        success({
          orderNo: order.orderNo,
          amount: order.amount,
          planId,
          planName: plan.name,
          payMethod,
          checkoutUrl: `/payment/checkout?orderNo=${encodeURIComponent(order.orderNo)}`,
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '创建订阅订单失败'))
    }
  })

  // ===== P14 用户自助：网关 Key MCP 白名单、用量账本、上下文拆解 =====
  server.get('/developer/relay/magpie-gateway-keys', async (request, reply) => {
    reply.header('cache-control', 'no-store')
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    try {
      const caller = buildGatewayKeyWebCaller(userId, 'developer-web')
      const [keys, servers] = await Promise.all([
        listMagpieGatewayKeys(caller),
        listMagpieKeyMcp().then((x) => x.servers),
      ])
      return reply.send(
        success({
          keys: keys.map(sanitizeGatewayKeyView),
          servers,
        }),
      )
    } catch (err) {
      const mapped = replyGatewayKeyError(reply, err)
      if (mapped) return mapped
      request.log.error(err)
      return reply.status(500).send(error(500, '列出网关 Key 失败'))
    }
  })

  server.post('/developer/relay/magpie-gateway-keys/:id/mcp', async (request, reply) => {
    reply.header('cache-control', 'no-store')
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const id = String((request.params as { id?: string }).id ?? '').trim()
    if (!id) return reply.status(400).send(error(400, '缺少网关 Key id'))
    const parsed = gatewayKeyMcpBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const caller = buildGatewayKeyWebCaller(userId, 'developer-web')
      const updated = await setMagpieGatewayKeyListSetting(
        caller,
        { id, mcp: parsed.data.mcp },
        'mcp',
      )
      const servers = (await listMagpieKeyMcp()).servers
      return reply.send(
        success({
          key: sanitizeGatewayKeyView(updated),
          servers,
        }),
      )
    } catch (err) {
      const mapped = replyGatewayKeyError(reply, err)
      if (mapped) return mapped
      request.log.error(err)
      return reply.status(500).send(error(500, '保存 MCP 白名单失败'))
    }
  })

  server.get('/developer/relay/magpie/usage', async (request, reply) => {
    reply.header('cache-control', 'no-store')
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    try {
      const q = parseUsageRequestQuery(request.query)
      const summary = await getMagpieUsageSummaryForCaller(buildUserUsageCaller(userId), {
        period: q.period,
        fullAccess: true,
      })
      return reply.send(success(summary))
    } catch (err) {
      const mapped = replyGatewayKeyError(reply, err)
      if (mapped) return mapped
      request.log.error(err)
      return reply.status(500).send(error(500, '读取用量汇总失败'))
    }
  })

  server.get('/developer/relay/magpie/usage/requests', async (request, reply) => {
    reply.header('cache-control', 'no-store')
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    try {
      const page = await getMagpieUsageRequestsForCaller(
        buildUserUsageCaller(userId),
        parseUsageRequestQuery(request.query),
        Date.now(),
        { fullAccess: true, requireOwnedExtras: true },
      )
      return reply.send(success(page))
    } catch (err) {
      const mapped = replyGatewayKeyError(reply, err)
      if (mapped) return mapped
      request.log.error(err)
      return reply.status(500).send(error(500, '读取请求账本失败'))
    }
  })

  server.get('/developer/relay/context-breakdown', async (request, reply) => {
    reply.header('cache-control', 'no-store')
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    return reply.send(success(getContextBreakdownView({ userId })))
  })
}

export default developerRelayRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

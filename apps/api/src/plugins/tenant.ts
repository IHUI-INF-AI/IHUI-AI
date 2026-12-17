// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyInstance, FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import fp from 'fastify-plugin'
import { eq, sql } from 'drizzle-orm'
import { db, dbRead } from '../db/index.js'
import { tenants, tenantMembers, tenantQuotas, type Tenant } from '@ihui/database'
import { normalizeHeaderStrict, parsePath } from '../utils/http-normalize.js'
// BUG-4:公开面清单与匹配收归单一真相源(plugins/public-paths.ts),租户隔离绕过与它共用同一把尺。
import { isTenantBypassPath as sharedIsPublicPath } from './public-paths.js'
// ihui_tenant_api_calls_total:与配额自增同一 onResponse 收口(setImmediate 内,标签白名单洗)
import { recordTenantApiCall } from './business-metrics.js'

declare module 'fastify' {
  interface FastifyRequest {
    tenantId?: string
    tenant?: Tenant
  }
}

const DEFAULT_TENANT_HEADER = 'x-tenant-id'

/** 从 header / subdomain 解析租户标识。 */
export function resolveTenantIdentifier(request: FastifyRequest): string | null {
  // 1. X-Tenant-Id header (UUID 或 slug，字符集校验防注入)
  const headerVal = normalizeHeaderStrict(request.headers[DEFAULT_TENANT_HEADER])
  if (headerVal) {
    return headerVal
  }
  // 2. 子域名: <slug>.host.com
  const host = request.hostname.split(':')[0] ?? ''
  // IP 地址不作为租户标识符（避免 127.0.0.1 被误解析为 slug "127"）
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return null
  const parts = host.split('.')
  const firstPart = parts[0]
  // 2026-08-27 扩展保留子域:平台自有服务/资产子域不被解析为租户 slug。
  // file.aizhs.top = 图片/文件 CDN(经 web 反向代理到 8802 /uploads);
  // bsm.aizhs.top = web 备用入口; ai.aizhs.top = AI 服务(云端直指 8803,本地经 8802 时也需放行);
  // api-direct.aizhs.top = RN 端 IPv6 直连入口(2026-12-17 立),漏登记会让它被误当租户 slug
  // "api-direct" → lookupTenant 查无此租户 → 所有非免租户端点 404「租户不存在」。
  // fast.aizhs.top(8443) = Web 公网直连边缘; direct.aizhs.top = RN 端 Web 前门直连入口。
  // 平台自有直连入口一律放行,避免被当作租户 slug 返回 404「租户不存在」。
  const RESERVED_SUBDOMAINS = ['www', 'api', 'admin', 'file', 'bsm', 'ai', 'fast', 'direct', 'api-direct']
  if (parts.length >= 3 && firstPart && !RESERVED_SUBDOMAINS.includes(firstPart)) {
    return firstPart
  }
  return null
}

export function isPublicPath(url: string): boolean {
  return sharedIsPublicPath(parsePath(url))
}

/** 租户缓存：slug/uuid -> { tenant, expiredAt }，避免每请求查 DB。 */
const tenantCache = new Map<string, { tenant: Tenant | null; expiredAt: number }>()
const CACHE_TTL_MS = 60_000

export async function lookupTenant(identifier: string): Promise<Tenant | null> {
  const now = Date.now()
  const cached = tenantCache.get(identifier)
  if (cached && now < cached.expiredAt) {
    return cached.tenant
  }
  let tenant: Tenant | undefined
  // UUID 格式直接按 id 查，否则按 slug
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier)) {
    ;[tenant] = await db.select().from(tenants).where(eq(tenants.id, identifier)).limit(1)
  } else {
    ;[tenant] = await db.select().from(tenants).where(eq(tenants.slug, identifier)).limit(1)
  }
  const result = tenant ?? null
  tenantCache.set(identifier, { tenant: result, expiredAt: now + CACHE_TTL_MS })
  return result
}

/** F-209：用户 -> 成员校验后的租户归属缓存（见 resolveVerifiedTenantIdForUser）。 */
const memberTenantCache = new Map<string, { tenantId: string | null; expiredAt: number }>()
const MEMBER_TENANT_TTL_MS = 60_000
const MEMBER_TENANT_CACHE_MAX = 5_000

/** 清空租户缓存（租户变更后调用）。 */
export function clearTenantCache(): void {
  tenantCache.clear()
  memberTenantCache.clear()
}

/**
 * 公开面/登录链路按请求解析租户：不依赖 tenantPlugin 是否已注入 request.tenantId。
 * 返回 null = 没有租户上下文（单租户/主域），由调用方决定是否回退环境凭据。
 * 租户存在但 status=0 仍返回对象，调用方自行返回 403，避免把"停用"误判成"不存在"。
 */
export async function resolveRequestTenant(request: FastifyRequest): Promise<Tenant | null> {
  const identifier = resolveTenantIdentifier(request)
  if (!identifier) return null
  return lookupTenant(identifier)
}

/**
 * F-209:解析某个用户**成员校验后**的租户归属（服务端可信）。
 *
 * 与 `resolveTenantIdentifier()` 的区别：后者采信请求头/子域名（客户端可控），
 * 这里只按 `tenant_members.user_id` 反查，请求头完全不参与。
 * 一个用户可能属于多个租户（联合唯一是 `(tenant_id, user_id)`），取最早加入的，
 * 与 `plugins/ai-cost.ts` 的 resolveTenantIdForUser 同口径。
 *
 * 60s 进程内缓存：限流热路径不能每个请求打一次库；查不到/查询异常一律返回 null，
 * 由调用方退化为 userId/IP 分桶（DB 故障不得放大成共享桶）。
 */
export async function resolveVerifiedTenantIdForUser(userId: string): Promise<string | null> {
  const now = Date.now()
  const cached = memberTenantCache.get(userId)
  if (cached && now < cached.expiredAt) return cached.tenantId

  let tenantId: string | null = null
  try {
    const [member] = await dbRead
      .select({ tenantId: tenantMembers.tenantId })
      .from(tenantMembers)
      .where(eq(tenantMembers.userId, userId))
      .orderBy(tenantMembers.joinedAt)
      .limit(1)
    tenantId = member?.tenantId ?? null
  } catch {
    tenantId = null
  }

  if (memberTenantCache.size >= MEMBER_TENANT_CACHE_MAX) {
    let evicted = 0
    for (const key of memberTenantCache.keys()) {
      memberTenantCache.delete(key)
      if (++evicted >= 500) break
    }
  }
  memberTenantCache.set(userId, { tenantId, expiredAt: now + MEMBER_TENANT_TTL_MS })
  return tenantId
}

/**
 * 无租户标识时是否拒绝。
 * 缺省、空串，以及除显式 `false` 以外的任何值都是严格模式（fail-closed）。
 * 单租户兼容必须显式 `TENANT_STRICT_MODE=false`，不能靠「没配」绕过隔离。
 */
export function isTenantStrictMode(
  raw: string | undefined = process.env.TENANT_STRICT_MODE,
): boolean {
  if (raw === undefined) return true
  return raw.trim().toLowerCase() !== 'false'
}

/**
 * 多租户中间件：
 * - 从 header/subdomain 解析租户标识并校验存在性 + 状态
 * - 装饰 request.tenantId / request.tenant
 * - 行级过滤：下游查询通过 request.tenantId 隔离数据
 * - 配额检查：API 调用计数自增，超额拒绝
 */
const tenantPlugin: FastifyPluginAsync = async (server: FastifyInstance) => {
  server.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
    if (isPublicPath(request.url)) return

    const identifier = resolveTenantIdentifier(request)
    if (!identifier) {
      // 缺省即严格:未携带租户标识 → 401。只有显式 TENANT_STRICT_MODE=false 才放行单租户。
      if (isTenantStrictMode()) {
        // 2026-11-11 排障加固:带上被拒的具体路径。此前 message 不含路径,线上出现
        // "客户端启动即调的公开面漏登记进 TENANT_BYPASS" 这类 401 时,只能靠猜测
        // 哪条路径没豁免(2026-11-11 /api/app-version/latest 实测:加错清单,排障数小时)。
        // 列出路径后,一眼即可对照 plugins/public-paths.ts 的清单定位漏登记项。
        return reply.status(401).send({
          code: 401,
          message: `多租户严格模式已启用,请求必须携带租户标识(X-Tenant-Id 或 Authorization);path=${parsePath(request.url)}`,
          // 机器可读分型(2026-11-23):401 不等于"access token 失效"。客户端 401 续期腿
          // 必须据此跳过 refresh,否则一个漏登记租户豁免的端点会把 refresh token 每 10s
          // 轮转一次,最终触发整族 reuse 吊销(桌面端"登录态莫名消失"的真实根因)。
          errorCode: 'TENANT_REQUIRED',
        })
      }
      return
    }

    const tenant = await lookupTenant(identifier)
    if (!tenant) {
      return reply.status(404).send({ code: 404, message: '租户不存在' })
    }
    if (tenant.status === 0) {
      return reply.status(403).send({ code: 403, message: '租户已停用' })
    }

    request.tenantId = tenant.id
    request.tenant = tenant
  })

  // onResponse: 对 /api 写请求做 API 调用配额计数（异步，不阻塞响应）
  server.addHook('onResponse', async (request: FastifyRequest, _reply: FastifyReply) => {
    if (!request.tenantId) return
    const url = request.url.split('?')[0] ?? ''
    if (!url.startsWith('/api/')) return
    setImmediate(() => {
      // ihui_tenant_api_calls_total:tenant_id 白名单洗 + 基数上限(防恶意 header 炸基数)
      recordTenantApiCall(request.tenantId!)
      db.update(tenantQuotas)
        .set({ apiCallsUsed: sql`${tenantQuotas.apiCallsUsed} + 1` })
        .where(eq(tenantQuotas.tenantId, request.tenantId!))
        .catch(() => {
          /* 配额计数失败不影响业务 */
        })
    })
  })
}

export default fp(tenantPlugin, {
  name: 'tenant-plugin',
  fastify: '5.x',
})

/** 检查租户配额，超额抛错。供路由层显式调用。 */
export async function checkQuota(
  tenantId: string,
  dimension: 'apiCalls' | 'storage' | 'users',
  increment = 0,
): Promise<void> {
  const [quota] = await db
    .select()
    .from(tenantQuotas)
    .where(eq(tenantQuotas.tenantId, tenantId))
    .limit(1)
  if (!quota) return

  if (dimension === 'apiCalls' && quota.apiCallsUsed + increment > quota.apiCallsLimit) {
    const err = new Error('API 调用配额已用尽')
    ;(err as Error & { statusCode: number }).statusCode = 429
    throw err
  }
  if (dimension === 'storage' && quota.storageUsedMb + increment > quota.storageLimitMb) {
    const err = new Error('存储配额已用尽')
    ;(err as Error & { statusCode: number }).statusCode = 429
    throw err
  }
  if (dimension === 'users' && quota.userCount + increment > quota.userLimit) {
    const err = new Error('用户数配额已用尽')
    ;(err as Error & { statusCode: number }).statusCode = 429
    throw err
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

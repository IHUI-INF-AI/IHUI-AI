// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type {
  FastifyInstance,
  FastifyPluginAsync,
  FastifyRequest,
  FastifyReply,
  preHandlerAsyncHookHandler,
} from 'fastify'
import fp from 'fastify-plugin'
import jwtPlugin from '@fastify/jwt'
import { decodeJwt } from 'jose'
import { verifyAccessToken, createBlacklist, type JWTPayload } from '@ihui/auth'
import IORedis from 'ioredis'
import { FAST_FAIL_REDIS_OPTIONS } from './redis.js'
import type { InternalTicketScope } from './internal-service-ticket.js'
import type { AuthenticatedApiKey } from '@ihui/types'
import { config } from '../config/index.js'
import { AppError } from '../errors/AppError.js'
import { getUserStatus } from '../db/usercenter-queries.js'
import { isUuidString } from '../utils/uuid.js'
import { error } from '../utils/response.js'
import { hasApiKeyCredential } from '../utils/capability-guard.js'
import { logger } from '../utils/logger.js'
import { checkUserRateLimit } from '../services/user-rate-limit.js'
import type { OpenCapabilityGrant } from '../config/open-capability-registry.js'

declare module 'fastify' {
  interface FastifyRequest {
    userId?: string
    jwtPayload?: JWTPayload
    /** internal token 鉴权后注入的 legacy 数值角色(来自 users.roleId,由 plugins/internal-service-token.ts 设置)。
     *  与 jwtPayload.roleId 同源同语义,供 requireAnyPermission 管理员豁免判定,使 AI 对话链与 JWT 链路行为一致。 */
    internalUserRoleId?: number
    /** API Key 鉴权后注入的上下文(由 plugins/api-key-auth.ts 设置)。与 JWT 鉴权独立。 */
    apiKey?: AuthenticatedApiKey
    /** ai-service 用内部短期票打 /v1 选运营账号池。为真时不再要求用户 API Key。 */
    accountPoolServiceCall?: boolean
    /** O6 开放能力闸的放行凭据(由 utils/open-capability-gate.ts 注入)。
     *  缺失 = 本请求未走登记表通道,`authenticate()` 保持完全原始的人 JWT 语义。 */
    openCapability?: OpenCapabilityGrant
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: JWTPayload
  }
}

/**
 * access token 吊销(2026-10-30 立)。
 *
 * 缺陷:登出/踢下线只吊销 refresh,access token 在剩余 15 分钟内仍可调用全部接口 ——
 * 被偷的 token 等于没被吊销。这里补 Redis 黑名单(`@ihui/auth` 的 TokenBlacklist):
 * 每个请求一次 EXISTS(单次 RTT),命中即 401。
 *
 * 失败方向:**拒绝**(fail-closed)。`TokenBlacklist.has` 默认在 Redis 抛错或 exists
 * 不是 0/1 时视为已吊销;黑名单对象本身建不起来时,在调用 has 之前同样视为已吊销,
 * 不放行。已吊销 token 不得因 Redis 或初始化故障复活。
 * 多实例:键在共享 Redis,天然一致。
 */
let tokenBlacklist: ReturnType<typeof createBlacklist> | null = null
let tokenBlacklistInitFailed = false

/**
 * 供 logout / OAuth 授权面等共享吊销视图。
 * F-56:OAuth authorize/userinfo 过去只做 introspect(纯验签+过期),登出后仍能换新牌;
 * 这里把同一份 Redis 黑名单出口暴露出去,避免第二套实现漂移。
 */
export function getTokenBlacklist(): ReturnType<typeof createBlacklist> | null {
  if (tokenBlacklist) return tokenBlacklist
  if (tokenBlacklistInitFailed) return null
  try {
    const redis = new IORedis(config.REDIS_URL, FAST_FAIL_REDIS_OPTIONS)
    redis.on('error', (err) => {
      logger.error('[auth] blacklist redis error', { err: (err as Error).message })
    })
    tokenBlacklist = createBlacklist(redis)
    // 订阅跨实例吊销广播（Blue/Green 互相失效本地未吊销缓存）；测试替身缺该方法自动跳过
    const maybe = tokenBlacklist as unknown as { enableRemoteInvalidation?: () => void }
    maybe.enableRemoteInvalidation?.()
    return tokenBlacklist
  } catch (e) {
    tokenBlacklistInitFailed = true
    logger.error('[auth] blacklist 初始化失败,access 按已吊销拒绝', { err: (e as Error).message })
    return null
  }
}

/** 供 logout / 踢下线调用:把一枚 access token 加入黑名单(TTL = 剩余有效期,过期自动清理)。 */
export async function revokeAccessToken(token: string, expiresAt: Date): Promise<void> {
  const blacklist = getTokenBlacklist()
  if (!blacklist) return
  try {
    await blacklist.add(token, expiresAt)
  } catch (e) {
    logger.error('[auth] 写 access 黑名单失败', { err: (e as Error).message })
  }
}

/**
 * F-56(2026-11-08):OAuth 授权面(userinfo / authorize 的 Bearer 推断)只做 JWT 验签,
 * 不经过 authenticate(),因此登出/踢下线后的 access token 仍能换 code、拉 userinfo。
 * 这里复用同一份 Redis 黑名单做吊销判定,语义与 authenticate() 的内联检查一致。
 */
export async function isAccessTokenRevoked(token: string): Promise<boolean> {
  if (!token) return false
  const blacklist = getTokenBlacklist()
  // 对象建不起来:与 has() 默认 fail-closed 一致,视为已吊销,不放行。
  if (!blacklist) return true
  return blacklist.has(token)
}

/**
 * 从 Authorization header 提取 Bearer token 并验证。
 * 使用 @ihui/auth 的 jose verifyAccessToken，拒绝 refresh token 被当作 access token 使用。
 * 失败时抛出带 statusCode 的错误，由全局错误处理器统一返回 401。
 *
 * 2026-07-21 安全审计加固:同时支持 cookie 鉴权(auth_token)
 * 原因:前端 auth store 禁止把 token 持久化到 localStorage(XSS 风险),
 * 改为依赖 auth_token cookie 作为 token 持久化介质。
 * 顺序:Authorization header 优先(显式传 token 的场景),cookie 兜底
 * (浏览器同源请求自动附带,用于页面刷新后无 in-memory token 的场景)
 *
 * O6(2026-09-21):函数体首行新增一条**仅在显式打标时才生效**的机器凭据分支 ——
 * `request.openCapability` 只由 `utils/open-capability-gate.ts` 在「路由命中能力开放
 * 登记表 + API Key 鉴权通过 + scope 授权通过」后注入。全站存量调用一律形如
 * `authenticate(request)` 且不带该字段,判定恒为 false,下方 JWT 链路(含 CSRF、
 * challenge 拒绝、用户状态检查、错误码与消息)逐字节不变。
 */
export async function authenticate(request: FastifyRequest): Promise<JWTPayload> {
  try {
    return await authenticateInner(request)
  } catch (e) {
    const err = e as Error & { statusCode?: number }
    // 已标 statusCode 的是鉴权结论(401/403 + 面向人的文案),原样抛,行为逐字节不变。
    // 未标的只可能是内部异常(DB / 依赖服务 / 驱动),它的 message 会把 SQL 原文与
    // 语句里的凭据带进响应体 —— O17 三通道实跑在私有实例上抓到过(缺表 ⇒ 401 回显
    // SQL)。这里统一收敛成通用文案,原文只进日志:72 处 `statusCode ?? 401` 的双通道
    // catch 因此一次性安全,不必逐处打补丁。
    if (typeof err.statusCode !== 'number') {
      request.log.error({ err }, 'authenticate 内部异常(已脱敏为通用鉴权失败)')
      // 机主拍板 2026-10-07(票 G-396 / G-765 / G-357):"没查明原因"不是会话死亡。
      // 这里此前盖 401,而全仓约百处 `(e).statusCode ?? 401` 的双通道 catch 于是把 DB /
      // 依赖服务故障一路读成"你要重新登录"。改 502 + 独立 errorCode 之后,那些兜底点不必
      // 逐处打补丁就各自落到正确状态码;带显式 statusCode 的鉴权结论(401/403)仍原样抛。
      throw new AppError('操作失败,请稍后重试', 502, 'AUTH_BACKEND_UNAVAILABLE')
    }
    throw err
  }
}

/**
 * jose 抛出的"签名 / 过期 / claim"类错误 code。这些是真鉴权结论,收紧之后仍必须走 401 ——
 * 否则真过期的 token 会变成 502,用户永远等不到"请重新登录"那一屏(比原缺陷更坏)。
 */
const JOSE_SESSION_CODES = new Set([
  'ERR_JWT_EXPIRED',
  'ERR_JWT_INVALID',
  'ERR_JWT_CLAIM_INVALID',
  'ERR_JWS_INVALID',
  'ERR_JWS_VERIFICATION_FAILED',
  'ERR_JWS_SIGNATURE_VERIFICATION_FAILED',
  'ERR_JWS_SIGNATURE_INVALID',
])

/** 归一为面向人的 401 结论:自带 statusCode 的原样抛(文案逐字不变),jose 抛的换通用文案。 */
function asSessionRejection(
  inner: Error & { statusCode?: number },
): Error & { statusCode: number } {
  if (typeof inner.statusCode === 'number') return inner as Error & { statusCode: number }
  const err = new Error('Invalid or expired token') as Error & { statusCode: number }
  err.statusCode = 401
  return err
}

async function authenticateInner(request: FastifyRequest): Promise<JWTPayload> {
  const grant = request.openCapability
  if (grant) {
    const userId = request.apiKey?.userId ?? request.userId
    if (!userId) {
      const err = new Error('Open capability grant missing owning principal')
      ;(err as Error & { statusCode: number }).statusCode = 401
      throw err
    }
    request.userId = userId
    // 刻意不写 request.jwtPayload:O4 的 buildPrincipal 以 apiKey 优先归一为机器主体,
    // 伪造一个 JWT 形态的 payload 反而会让数据闸/审计把机器调用误判成人调用。
    // roleId 恒 0(最小权限):机器凭据不得借"归属人是管理员"这条路径提权。
    return { userId, phone: '', familyId: `open-capability:${grant.key}`, roleId: 0 }
  }

  let token: string | null = null
  const header = request.headers.authorization
  if (header && header.startsWith('Bearer ')) {
    token = header.slice('Bearer '.length).trim()
  } else {
    // 兜底:从 auth_token cookie 读 token(浏览器同源请求自动附带)
    const cookieToken = (request as unknown as { cookies?: Record<string, string> }).cookies
      ?.auth_token
    if (cookieToken && cookieToken.length > 0) {
      // 2026-08-02 修复:Cookie 认证路径加 CSRF 防护
      // 状态变更方法(POST/PUT/DELETE/PATCH)用 Cookie 认证时,要求 X-Requested-With header
      // Bearer token 认证不受影响(Bearer header 已显式传 token,无 CSRF 风险)
      const isStateChange = ['POST', 'PUT', 'DELETE', 'PATCH'].includes(request.method)
      if (isStateChange) {
        const xRequestedWith = request.headers['x-requested-with'] as string | undefined
        if (xRequestedWith !== 'XMLHttpRequest') {
          const err = new Error('CSRF 校验失败')
          ;(err as Error & { statusCode: number }).statusCode = 403
          throw err
        }
      }
      token = cookieToken
    }
  }
  if (!token) {
    const err = new Error('Authentication required')
    ;(err as Error & { statusCode: number }).statusCode = 401
    throw err
  }

  let payload: JWTPayload
  try {
    payload = await verifyAccessToken(token)
  } catch (e) {
    // 机主拍板 2026-10-07(票 G-396 / G-765 / G-357):"没验成"与"验了但确实失效"必须分离。
    // 这里此前对所有抛出统一盖 401「Invalid or expired token」,于是驱动 / 依赖 / 配置故障
    // 会被端上读成"你要重新登录"(而真实原因是服务端)。分离口径三条:
    //   ① 带显式 statusCode 的是 verifyAccessToken 自己给的鉴权结论 ⇒ 原样抛(行为逐字不变);
    //   ② jose 的签名/过期/claim 类 code 也是鉴权结论 ⇒ 仍 401,收紧不得把真会话失效改掉;
    //   ③ 其余(无名异常)⇒ 502 + 独立 errorCode,原文只进日志,不进响应体。
    const inner = e as Error & { statusCode?: number; code?: string }
    if (typeof inner.statusCode === 'number' || JOSE_SESSION_CODES.has(inner.code ?? '')) {
      throw asSessionRejection(inner)
    }
    request.log.error({ err: e }, 'verifyAccessToken 异常(非鉴权结论,已脱敏为 502)')
    throw new AppError('操作失败,请稍后重试', 502, 'AUTH_BACKEND_UNAVAILABLE')
  }

  // 2FA 安全加固(Wave 10, 2026-07-22):拒绝 challenge token 用作普通 access token。
  // challenge token (type='challenge') 是登录 2FA 流程的短期 JWT (5min),
  // 只能用于 POST /auth/2fa/login-verify 端点,不能访问其他受 authenticate() 保护的端点。
  // verifyAccessToken 只拒绝 type='refresh',不拒绝 type='challenge'(因 @ihui/auth 不感知 2FA 语义),
  // 此处补充检查:验签通过后 decode payload 检 type 字段。
  // 安全性:token 已由 verifyAccessToken 验签,decodeJwt 仅读取(不重新验签),无伪造风险。
  const rawPayload = decodeJwt(token)
  if (rawPayload.type === 'challenge') {
    const err = new Error('Challenge token cannot be used for this endpoint')
    ;(err as Error & { statusCode: number }).statusCode = 401
    throw err
  }

  // 2026-10-30:吊销检查 —— 登出/踢下线后 access token 必须立即失效,不等自然过期。
  // 放在验签与 challenge 闸之后:前面已经否掉的 token 不必再查 Redis。
  // 黑名单对象建不起来与 has() 默认一样失败闭合:视为已吊销,不在调用 has 之前放行。
  const blacklist = getTokenBlacklist()
  if (!blacklist || (await blacklist.has(token))) {
    const err = new Error('Token has been revoked')
    ;(err as Error & { statusCode: number }).statusCode = 401
    throw err
  }

  // 形状闸(2026-10-28 立,与 internal-service 腿 `injectVerifiedUser` 同型、同判据):
  // `users.id` 是 uuid 列,非 uuid 主体(如 utils/system-access-token.ts 铸的
  // `sub='system-worker'`)会让 `eq(users.id, …)` 在 Postgres 抛 22P02
  // invalid input syntax for type uuid;下面 try/catch 会把这枚"结构上不可能存在的
  // 主体"读成 502 ACCOUNT_STATE_CHECK_FAILED —— 与"真数据库坏了"同桶、无法追责
  // (memory 腿 500 事故的 JWT 同型残留)。闸必须在**发出 SQL 之前**;判据唯一出口
  // = utils/uuid.ts 的 isUuidString(§0.6,禁止在此复制正则)。
  // 真实 DB 故障(连接/超时/权限)仍落到下面 catch 归 502,本闸不洗 DB 故障。
  // 长度在收窄**之前**取:isUuidString 声明 `value is string`,对已是 string 的入参做否定
  // 判断时 TS 把分支内收窄成 never,分支里取 .length 会报 TS2339(与 internal 腿同坑同解);
  // 这里再带 typeof 兜底,是为了 `sub` 缺失的畸形 token(userId 运行时为 undefined)也走
  // 本闸归 401,而不是在取长度时 TypeError 被外层读成 502。
  const subjectLength = typeof payload.userId === 'string' ? payload.userId.length : 0
  if (!isUuidString(payload.userId)) {
    // 不打印主体原文:与 internal 腿同口径,外来自由串只留长度指标进日志。
    request.log.warn(
      { subjectLength, ip: request.ip, endpoint: request.url },
      'authenticate 主体非 uuid 形态,零查询归位 401',
    )
    const err = new Error('Verified UUID principal required')
    ;(err as Error & { statusCode: number }).statusCode = 401
    throw err
  }

  // P2-14 修复(2026-08-06):原 authenticate 只验 token 不查用户状态,
  // 封禁(status=0)/注销(status=3)用户在 access token 15 分钟有效期内仍可调用全部业务接口。
  // 现在:验签后查一次用户状态(主键索引查询,毫秒级),封禁 403 / 注销 401 / 不存在 401。
  // 内部系统凭证路径不受影响(不走本函数,见 internal-service-token 中间件)。
  let userStatus: number | undefined
  try {
    userStatus = await getUserStatus(payload.userId)
  } catch (e) {
    // 同 verifyAccessToken 那一条:查状态失败是"没查成",不是账号语义结论。
    request.log.error({ err: e }, 'authenticate 查用户状态失败(已脱敏为 502)')
    throw new AppError('操作失败,请稍后重试', 502, 'ACCOUNT_STATE_CHECK_FAILED')
  }
  if (userStatus === undefined) {
    const err = new Error('用户不存在')
    ;(err as Error & { statusCode: number }).statusCode = 401
    throw err
  }
  if (userStatus === 0) {
    const err = new Error('账号已被封禁')
    ;(err as Error & { statusCode: number }).statusCode = 403
    throw err
  }
  if (userStatus === 3) {
    const err = new Error('账号已注销')
    ;(err as Error & { statusCode: number }).statusCode = 401
    throw err
  }

  request.userId = payload.userId
  request.jwtPayload = payload

  // 2026-10-30:按用户再计一层(补 IP 桶在 NAT/回环下的失真,见 services/user-rate-limit.ts)。
  // 放在最后:只有真正通过全部校验的请求才计数,失败请求不占额度。
  if (!(await checkUserRateLimit(payload.userId))) {
    throw new AppError('请求过于频繁,请稍后再试', 429, 'USER_RATE_LIMITED')
  }

  return payload
}

/**
 * 强制鉴权(handler 内控制流版):失败时发送 401 并返回 false,成功返回 true。
 * 用于 handler 内部 `if (!(await checkAuth(request, reply))) return` 模式。
 * 与 plugins/require-permission.ts 的 requireAuth(preHandler void 版)语义不同,不可混用。
 */
export async function checkAuth(request: FastifyRequest, reply: FastifyReply): Promise<boolean> {
  try {
    await authenticate(request)
    return true
  } catch (e) {
    const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
    const message = (e as Error).message || 'Authentication required'
    reply.status(statusCode).send(error(statusCode, message))
    return false
  }
}

/**
 * 人用 JWT 凭据是否存在(Bearer 且非 `ihui_` 前缀,或 auth_token cookie)。
 *
 * 用途:开放能力闸据此判定「本请求是不是人」。人凭据在场时**一律优先按人处理**,
 * 保证浏览器/小程序存量登录态即便额外带了 x-api-key,也不会改走机器通道。
 */
export function hasHumanJwtCredential(request: FastifyRequest): boolean {
  const header = request.headers.authorization
  if (
    typeof header === 'string' &&
    header.startsWith('Bearer ') &&
    !header.startsWith('Bearer ihui_')
  ) {
    return true
  }
  const cookieToken = (request as unknown as { cookies?: Record<string, string> }).cookies
    ?.auth_token
  return typeof cookieToken === 'string' && cookieToken.length > 0
}

/**
 * 双通道 preHandler:机器凭据走调用方注入的能力闸,人凭据走原 `checkAuth`。
 *
 * 端点自身已经不需要再写 `hasApiKeyCredential` 分支样板(现仅
 * `routes/v1-codebase-search.ts` 手抄了一份,后续可切到此工厂)。
 * 注意:`/api` 面的常规接线用 `utils/open-capability-gate.ts` 的根级
 * {@link openCapabilityGateway},本工厂留给需要就地声明双通道的端点。
 *
 * 行为保证:未携带机器凭据时,与 `checkAuth` 完全一致(含 CSRF、用户状态检查)。
 */
export function requireApiKeyOrJwt(
  apiKeyGate: preHandlerAsyncHookHandler,
): preHandlerAsyncHookHandler {
  return async (request, reply) => {
    if (
      !request.openCapability &&
      hasApiKeyCredential(request) &&
      !hasHumanJwtCredential(request)
    ) {
      await apiKeyGate.call(request.server, request, reply)
      return
    }
    await checkAuth(request, reply)
  }
}

/**
 * 混合鉴权:JWT 优先,失败降级为 internal service token(2026-07-24 立)。
 *
 * 用途:ai-service 等内部服务通过 HTTP 调用 API 端点(如 /api/memory)时,
 * 无用户 JWT,改用 X-Internal-Service-Token + X-User-Id 头鉴权。
 *
 * 流程:
 * 1. 检测是否携带 X-Internal-Service-Token header
 * 2. 是 → 走 internal service token 鉴权(注入 userId)
 * 3. 否 → 走标准 JWT 鉴权(checkAuth)
 *
 * 两者均失败返回 401。
 */
export async function checkAuthOrInternalService(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<boolean> {
  return checkAuthOrInternalServiceWithScope(request, reply)
}

/**
 * 带用途绑定的混合鉴权。
 *
 * 与两参版本分开导出，而不是给原函数加第三参：原函数被直接当 Fastify preHandler
 * 使用，加可选第三参会与 hook 的 done 回调签名不兼容（mail.ts 曾因此整片类型报错）。
 * 内部票调用点用本函数显式声明 scope，普通 JWT 路径行为不变。
 */
export async function checkAuthOrInternalServiceWithScope(
  request: FastifyRequest,
  reply: FastifyReply,
  scope?: InternalTicketScope,
): Promise<boolean> {
  // 延迟导入避免循环依赖
  const { hasInternalServiceToken, checkInternalServiceToken } =
    await import('./internal-service-token.js')

  if (hasInternalServiceToken(request)) {
    return checkInternalServiceToken(request, reply, { scope })
  }

  return checkAuth(request, reply)
}

/**
 * Opt-in 中间件：校验当前用户 status !== 3(已注销)。
 * 必须在 authenticate 之后运行(从 request.userId 取 userId)。
 * 适用场景：admin 路由等需要确保账号未注销的敏感端点。
 * 设计权衡：放在独立中间件而非合并到 authenticate,避免破坏现有大量使用 mocked DB 的集成测试。
 */
export async function requireActiveUser(request: FastifyRequest): Promise<void> {
  const userId = request.userId
  if (!userId) {
    const err = new Error('Authentication required')
    ;(err as Error & { statusCode: number }).statusCode = 401
    throw err
  }
  let status: number | undefined
  try {
    status = await getUserStatus(userId)
  } catch (e) {
    // 同 authenticate 的那一条:查状态失败(DB / 驱动 / 依赖)不是"账号语义结论"。
    // 让它原样上抛会被约百处 `statusCode ?? 401` 的兜底 catch 读成会话死亡,
    // 所以在这里就地标成 502 + 独立 errorCode(原文只进日志,不进响应体)。
    request.log.error({ err: e }, 'requireActiveUser 查用户状态失败(已脱敏为 502)')
    throw new AppError('操作失败,请稍后重试', 502, 'ACCOUNT_STATE_CHECK_FAILED')
  }
  if (status === undefined) {
    const err = new Error('User not found')
    ;(err as Error & { statusCode: number }).statusCode = 401
    throw err
  }
  if (status === 3) {
    const err = new Error('账号已注销')
    ;(err as Error & { statusCode: number }).statusCode = 401
    throw err
  }
}

/**
 * 启动期预热黑名单连接。
 *
 * 黑名单 IORedis 是懒建的（第一次 has() 才 new），且这条连接用 FAST_FAIL 档：
 * 冷启动后第一个带 token 的请求会与建连竞速，撞上 'connecting' 就被 fail-closed
 * 读成「已吊销」⇒ 假 401（现象：刚起服务点第一下提示请先登录，刷新一次就好）。
 * 插件注册时先触发一次建连，把这 1 个请求的窗口让给启动阶段。不阻塞启动：
 * has() 内部最多等 800ms 就会返回，Redis 真挂也不会拖住 listen。
 */
export async function prewarmTokenBlacklist(): Promise<void> {
  const blacklist = getTokenBlacklist()
  if (!blacklist) return
  await blacklist.has('prewarm-probe')
}

/**
 * Fastify 插件：注册 @fastify/jwt（secret 从 config.JWT_SECRET），
 * 并注册 authenticate 相关的 request 装饰器。
 *
 * 注意：authenticate 函数实际调用 @ihui/auth.verifyAccessToken (jose)，
 * 以确保 refresh/access token 类型隔离；@fastify/jwt 在此注册以便后续扩展使用。
 */
const authPlugin: FastifyPluginAsync = async (server: FastifyInstance) => {
  await server.register(jwtPlugin, {
    secret: config.JWT_SECRET,
    sign: { algorithm: 'HS256' },
  })
  server.decorateRequest('userId', undefined)
  server.decorateRequest('jwtPayload', undefined)
  // 预热黑名单连接（见函数注释）：不 await，避免 Redis 慢时拖住启动。
  void prewarmTokenBlacklist()
}

export default fp(authPlugin, {
  name: 'auth-plugin',
  fastify: '5.x',
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

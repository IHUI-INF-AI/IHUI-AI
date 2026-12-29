// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { getServerRedis } from '../utils/server-redis.js'

import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'

import { z } from 'zod'

import { hashPassword, verifyPassword, verifyPasswordStrict } from '../utils/password-crypto.js'
import { rejectSystemAdminPasswordChange } from '../utils/system-admin-password-guard.js'

import { verifyLoginPassword } from '../utils/login-verify.js'

import { loginRateLimit } from '../services/account-lockout.js'

import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

import { secretsEqual } from '../plugins/internal-service-token.js'

import { eq, and } from 'drizzle-orm'

import { generateShortCode } from '../utils/crypto-random.js'

import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  createFamilyId,
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
  type JWTPayload,
  createOidcProvider,
  createDiscordProvider,
  createTelegramProvider,
  isOidcConfigured,
  isDiscordConfigured,
  isTelegramConfigured,
  buildOidcAuthorizationUrl,
  generateTelegramAuthToken,
  evaluatePkce,
  extractClientCredentials,
  isPublicClientApp,
  isModernOAuthClientApp,
  pkcePolicyFromEnv,
  resolveGrantedScopes,
  validatePkceChallenge,
  verifyClientSecret,
  isRefreshTokenReused,
  isRefreshTokenExpired,
  signM2MAccessToken,
} from '@ihui/auth'

import { authenticate } from '../plugins/auth.js'

import { CHALLENGE_TOKEN_TTL_SECONDS, signChallengeToken } from '../services/totp-service.js'

import { success, error } from '../utils/response.js'

import { setAuthCookies } from '../utils/auth-cookies.js'

import { encryptJSON, decryptJSON } from '../utils/crypto.js'

import { db } from '../db/index.js'

import { recordSecurityEvent } from '../db/security-logs-queries.js'
import { recordLoginDevice } from '../utils/login-device.js'

import { config } from '../config/index.js'

import { users } from '@ihui/database'

import { toUserFriendlyMessage } from '@ihui/shared'

import { publicUser, resolveUserPermissions } from './auth.js'

import {
  generateSecret,
  verifyTotp,
  verifyTotpCounter,
  buildOtpauthUri,
  generateQrCodeDataUrl,
  generateBackupCodes,
  hashBackupCode,
  verifyBackupCode,
  base32Encode,
  verifyChallengeToken,
} from '../services/totp-service.js'

import {
  recordLoginFailure,
  clearLoginFailures,
  getLockRemainingMs,
  ACCOUNT_LOCKOUT_CONFIG,
} from '../services/account-lockout.js'

import {
  STEP_UP_WINDOW_SEC,
  recordTwoFactorStepUp,
  consumeTotpCounter,
} from '../services/two-factor-step-up-store.js'

import { transparentlyUpgradePasswordHash } from '../services/login-hash-upgrade.js'

import {
  findUserByPhone,
  findUserByEmail,
  findUserByUsername,
  findUserById,
  createUser,
  updateUser,
  isSystemAdminUser,
  revokeAllUserRefreshTokens,
  checkPhoneExists,
  checkEmailExists,
  cancelUserAccount,
  saveRefreshToken,
  findRefreshToken,
  revokeRefreshToken,
  revokeRefreshTokenFamily,
} from '../db/queries.js'

import {
  findOAuthAppByClientId,
  createOAuthApp,
  listOAuthApps,
  deleteOAuthApp,
  createOAuthSession,
  findSessionByCode,
  markSessionUsed,
  listUserSessions,
  deleteSession,
  listActiveScopeMeta,
  findThirdPartyAccount,
  adoptLegacyTenantBinding,
  listUserBindings,
  createThirdPartyBinding,
  removeBinding,
  removeBindingByPlatform,
  createUserSk,
  listUserSk,
  updateUserSk,
  deleteUserSk,
  createAuditLog,
} from '../db/oauth-queries.js'

import { claimAuthorizationCode } from '../db/oauth-token-queries.js'

import { sendSmsCode, isSmsConfigured, extractSmsSendGuard } from '../services/sms.js'

import { sendNoticeSmsToUser } from '../services/sms-notify.js'

import { assessRefreshReplay } from '../services/refresh-replay-policy.js'

import {
  OAUTH_AGREEMENT_REQUIRED,
  OAUTH_CONSENT_KEY_PREFIX,
  OAUTH_CONSENT_TTL_SECONDS,
  isOAuthConsentRecorded,
  type OAuthConsentState,
} from '../services/oauth-consent.js'

import { resolveLoginRegion } from '../services/login-region.js'

import { verifyAppleIdToken } from '../services/apple-id-token.js'

import { sendVerificationEmail, type EmailCodeScene } from '../services/email-service.js'

import {
  getCodeEntry,
  putCodeEntry,
  generateCode,
  verifyCode,
  CODE_TTL_MS,
  CODE_RESEND_INTERVAL_MS,
} from '../utils/code-store.js'

import {
  generateCaptchaKey,
  generateCaptchaCode,
  generateCaptchaImage,
  verifyCaptcha,
} from '../services/captcha.js'

import { saveCaptcha, findCaptcha, deleteCaptcha } from '../db/captcha-queries.js'

import {
  exchangeGoogleCode,
  verifyGoogleIdToken,
  isGoogleConfigured,
  jscode2session,
  getPhoneNumber,
  isWechatMiniConfigured,
  wecomCode2session,
  wecomPcCode2session,
  isWecomSuiteConfigured,
  resolveWecomTenant,
  buildDingtalkAuthUrl,
  exchangeDingtalkCode,
  getDingtalkUserInfo,
  isAlipayLoginConfigured,
  exchangeAlipayCode,
  getAlipayUserInfo,
  getFeishuAccessToken,
  getFeishuUserInfo,
  generateState,
  generateAuthCode,
  generateClientId,
  generateClientSecret,
  generateUserSk,
} from '../services/oauth-providers.js'

import type { WecomAppCredentials } from '../services/oauth-providers.js'

import { resolveRequestTenant } from '../plugins/tenant.js'

import {
  buildTenantPlatformStatuses,
  listTenantPlatformApps,
  resolveTenantPlatformCredentials,
  TenantPlatformAppError,
  type TenantPlatformId,
} from '../services/tenant-platform-apps.js'

import { buildResponseSchema } from '../utils/api-schemas.js'

import { sanitizeUgcInput } from '../db/sensitive-words-queries.js'

// ihui_auth_* 指标:buildTokenPair 是模块级函数(不持 server),走模块级桥接
import {
  recordAuthJwtIssued,
  recordAuthLoginAttempt,
  recordAuthLoginSuccess,
  recordAuthLoginFailed,
  recordAuth2faUsed,
} from '../plugins/business-metrics.js'

import { gateLoginIpWhitelist } from './user/ip-whitelist-guard.js'

import { UPSTREAM_API_BASE } from '../lib/upstream-config.js'

/**
 * 登录链路按请求所属租户取平台应用凭据（2026-11-23）。
 *
 * 公开登录路由不走 tenantPlugin（`/api/auth/` 是免租户面），因此必须在这里
 * 用 hostname/X-Tenant-Id 现解析租户，不能读一个永远为空的 request.tenantId。
 * 没有租户上下文 = 单租户/主域，由 service 决定是否回退进程环境凭据。
 */
class LoginTenantDisabledError extends Error {}

async function resolveLoginCredentials(
  request: FastifyRequest,
  platform: TenantPlatformId,
): Promise<{
  tenantId: string | null
  creds: Awaited<ReturnType<typeof resolveTenantPlatformCredentials>>
}> {
  const tenant = await resolveRequestTenant(request)
  if (tenant?.status === 0) throw new LoginTenantDisabledError('租户已停用')
  const tenantId = tenant?.id ?? null
  const creds = await resolveTenantPlatformCredentials(tenantId, platform)
  return { tenantId, creds }
}

function sendLoginCredentialError(reply: FastifyReply, err: unknown) {
  if (err instanceof LoginTenantDisabledError) {
    reply.status(403).send(error(403, '租户已停用'))
    return
  }
  if (err instanceof TenantPlatformAppError) {
    // 契约(2026-11-27):认证类端点遇到“凭据缺失/损坏”一律 503,与 thirdPartyUnavailable 同形;
    // 平台被显式停用是权限态,给 403;其余配置用法错误(平台非法/缺 secret/跨租户环境键)仍 400。
    const status =
      err.code === 'CREDENTIALS_DISABLED'
        ? 403
        : err.code === 'CREDENTIALS_MISSING' || err.code === 'CREDENTIALS_CORRUPTED'
          ? 503
          : 400
    reply.status(status).send(error(status, err.message))
    return
  }
  throw err
}

// Token TTL 复用 @ihui/auth 的统一常量(2026-07-22 修复一致性)
// - ACCESS_TOKEN_TTL_SECONDS 默认 15min(env.JWT_ACCESS_TTL_SECONDS 可覆盖)
// - REFRESH_TOKEN_TTL_SECONDS 默认 30d(env.JWT_REFRESH_TTL_SECONDS 可覆盖)
// 之前硬编码 7d 与 jwt.ts 实际 15min 不符,返回给客户端的 expiresIn 撒谎,
// 导致前端 tokenUtils.startAutoRefresh 提前 5min 续期时 token 已失效 14min45s。

// 注:旧版"模拟二维码登录"(qrStore + /auth/qr/generate + /auth/qr/status + /auth/qr/confirm)
// 已移除(2026-07-22),改为前端内嵌各厂商官方扫码 SDK(微信 WxLogin / 企业微信 wwLogin /
// 钉钉 DTFrameLogin / 飞书 QRLogin),扫码成功后走标准 OAuth callback:POST /api/auth/:platform/callback

/** 签发 access+refresh 双 token 并落库(O7 起 export:根级 /oauth/token 复用同一签发口径)。 */
// @token-issue-exempt: 定义行本身,不是调用点
export async function buildTokenPair(
  user: {
    id: string
    phone: string | null
    roleId: number | null
    familyId: string | null
  },
  reply?: FastifyReply,
  options?: {
    /**
     * 仅"续期"这一条腿显式传入:沿用旧 refresh token 的 family,轮转不换链。
     * 登录型入口(密码/验证码/邮箱/手机一键/SSO/OAuth 换码/扫码/passkey/2FA 完成)
     * 一律不传 ⇒ 每次新登录签发独立 family。
     */
    reuseFamilyId?: string | null
  },
): Promise<{
  accessToken: string
  refreshToken: string
  expiresIn: number
  refreshExpiresIn: number
}> {
  /**
   * 2026-12-08 机主定案(李总):"登录态绝不允许再自己掉"——
   * 每次新登录签发**独立 family**,不再沿用 `users.family_id`。
   *
   * 病灶实测:users.family_id 是用户级唯一,App / Web / App 内 WebView / 多设备所有
   * 会话共享同一条 refresh 链。任一端轮转后,另一端的旧 refresh token 迟到重放会按
   * RFC 6749 §10.4 被判 reuse 并 `revokeRefreshTokenFamily(familyId)` 整族吊销 ⇒
   * 全部端同时 401 ⇒ App 的 401 出口打开登录页(tenant.ts:172 记的"桌面端登录态莫名
   * 消失"同根)。独立 family 后,一次 reuse 吊销最多影响发起轮转的那一台设备自己的
   * 链,跨端/跨设备不再互相作废;且攻击者偷到某一端的 refresh token 也无法波及其它端
   * (横向扩散面反而比"用户级共享"更小,不是以安全换体验)。
   *
   * `user.familyId` 保留在入参形状里(20+ 个登录调用点都传它)→ **本函数不再读取**,
   * 它只作 users 表历史字段与展示用途保留。
   */
  const familyId = options?.reuseFamilyId || createFamilyId()
  const payload: JWTPayload = {
    userId: user.id,
    phone: user.phone ?? '',
    familyId,
    roleId: user.roleId ?? 0,
  }
  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken(payload),
    signRefreshToken(payload),
  ])
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000)
  await saveRefreshToken(refreshToken, user.id, familyId, expiresAt)
  // ihui_auth_jwt_issued_total:全部 token 对签发(登录/刷新/SSO/OIDC/M2M)集中收口于此
  recordAuthJwtIssued()
  // P2-18:签发成功后设置 httpOnly auth cookie(浏览器场景;OAuth 客户端/非浏览器调用不传 reply)
  if (reply) setAuthCookies(reply, { accessToken, refreshToken }, true)
  return {
    accessToken,
    refreshToken,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    refreshExpiresIn: REFRESH_TOKEN_TTL_SECONDS,
  }
}

// ============================================================
// O7:OAuth2.1 / OIDC 授权服务器共用 helper(2026-09-21 立)
// ============================================================
// 所有"授权码换 token / 客户端凭证校验"的入口都必须走这里,避免再出现
// "某个 token 端点忘了校验 PKCE"这类逐个端点漏接的安全断层。

/** oauth_apps 行类型(findOAuthAppByClientId 的返回,去掉 undefined)。 */
export type OAuthAppRow = NonNullable<Awaited<ReturnType<typeof findOAuthAppByClientId>>>

/** bcrypt($2*)/argon2($argon2*) 形态摘要 —— 这两个 KDF 的依赖在 apps/api,故本分支不下沉到 @ihui/auth。 */
function looksLikeKdfHash(stored: string | null | undefined): stored is string {
  return typeof stored === 'string' && (stored.startsWith('$2') || stored.startsWith('$argon2'))
}

/** 把 oauth_apps 行映射为 @ihui/auth 的 OAuth2Client 视图。 */

type OAuthClientAuth =
  | { ok: true; app: OAuthAppRow; publicClient: boolean }
  | { ok: false; status: number; error: string; description: string }
/**
 * app 记录与出示的 secret 是否匹配。
 * 摘要优先(v1hmac / bcrypt / argon2),最后才回退 legacy 明文恒定比较。
 */
export async function matchesOAuthAppSecret(
  app: { clientSecret?: string | null; clientSecretHash?: string | null },
  presented: string,
): Promise<boolean> {
  if (verifyClientSecret(app, presented)) return true
  const kdfStored = [app.clientSecretHash, app.clientSecret].find(looksLikeKdfHash)
  // 2026-12-04:走**严格**校验 —— client_secret 是程序生成的机器秘密,不是人在密码框里敲的,
  // 没有"粘贴多带一个空格"这回事。verifyPassword 对首尾空白宽容(为真人登录),拿它校 secret
  // 等于平白削掉现实存在的熵,故此处显式用 strict 版。
  return Boolean(kdfStored && (await verifyPasswordStrict(presented, kdfStored)))
}

/**
 * 客户端认证:支持 client_secret_post(表单/JSON)与 client_secret_basic(Basic),
 * 公开客户端(token_endpoint_auth_method=none)允许不带 secret。
 * 不区分"应用不存在"与"secret 错误"(统一 invalid_client + 同一文案),防客户端枚举。
 */
export async function authenticateOAuthClient(
  request: FastifyRequest,
  body: { client_id?: string | undefined; client_secret?: string | undefined },
): Promise<OAuthClientAuth> {
  const presented = extractClientCredentials({
    authorizationHeader: request.headers.authorization ?? null,
    body: { client_id: body.client_id, client_secret: body.client_secret },
  })
  if (!presented.clientId) {
    return { ok: false, status: 401, error: 'invalid_client', description: '缺少 client_id' }
  }
  const app = await findOAuthAppByClientId(presented.clientId)
  if (!app || app.isActive !== 1) {
    return { ok: false, status: 401, error: 'invalid_client', description: '应用凭证错误' }
  }
  if (isPublicClientApp(app)) {
    if (presented.clientSecret) {
      return {
        ok: false,
        status: 401,
        error: 'invalid_client',
        description: '公开客户端不得使用 client_secret,必须使用 PKCE',
      }
    }
    return { ok: true, app, publicClient: true }
  }
  if (!presented.clientSecret) {
    return { ok: false, status: 401, error: 'invalid_client', description: '缺少 client_secret' }
  }
  if (await matchesOAuthAppSecret(app, presented.clientSecret)) {
    return { ok: true, app, publicClient: false }
  }
  return { ok: false, status: 401, error: 'invalid_client', description: '应用凭证错误' }
}

type OAuthPkceGate =
  { ok: true } | { ok: false; status: number; error: string; description: string }

/**
 * 授权码链路的 PKCE 闸门(session = oauth_sessions 行)。
 * 公开客户端 / DCR 注册的现代客户端强制 PKCE;存量机密客户端由 OAUTH_REQUIRE_PKCE 控制。
 */
export function gatePkceForSession(params: {
  session: { codeChallenge: string | null; codeChallengeMethod: string | null }
  codeVerifier?: string | null
  app: OAuthAppRow
  publicClient: boolean
}): OAuthPkceGate {
  const result = evaluatePkce({
    session: params.session,
    codeVerifier: params.codeVerifier,
    isPublicClient: params.publicClient,
    policy: pkcePolicyFromEnv(),
    requirePkceForClient: isModernOAuthClientApp(params.app),
  })
  if (result.ok) return { ok: true }
  return {
    ok: false,
    status: result.error === 'invalid_client' ? 401 : 400,
    error: result.error,
    description: result.description,
  }
}

/**
 * authorize 端点侧 PKCE 前置校验(形状 + 公开/现代客户端必须带 challenge)。
 * @returns 错误描述;null = 通过
 */
export function precheckAuthorizePkce(params: {
  codeChallenge?: string | null
  codeChallengeMethod?: string | null
  app: OAuthAppRow
  publicClient: boolean
}): string | null {
  const shapeError = validatePkceChallenge(params.codeChallenge, params.codeChallengeMethod)
  if (shapeError) return shapeError
  const policy = pkcePolicyFromEnv()
  const mustHave =
    params.publicClient ||
    isModernOAuthClientApp(params.app) ||
    policy.requirePkceForConfidentialClients
  if (mustHave && !params.codeChallenge) {
    return '该客户端必须使用 PKCE:缺少 code_challenge(RFC 7636 / OAuth 2.1)'
  }
  return null
}

type RefreshFlowResult =
  | {
      ok: true
      userId: string
      tokens: {
        accessToken: string
        refreshToken: string
        expiresIn: number
        refreshExpiresIn: number
      }
    }
  | {
      ok: false
      status: number
      message: string
      /**
       * 机器可读错误码(2026-12-08 立)。当前只有 `REFRESH_TOKEN_REUSED`
       * 一个取值:reuse 被判守时客户端必须知道"这是链被打断,不是用户凭据过期",
       * access token 仍有效时不得结束会话(App RootNavigator 401 出口消费)。
       */
      errorCode?: string
    }

/**
 * refresh token 轮转 + 重用检测(RFC 6749 §10.4 / OAuth 2.1 §4.3.1)。
 *
 * 关键修正:原各 device、web、pkce 三条 refresh 端点只撤销单条 token,
 * 重用已吊销 token 时不会撤销同 family 的其他活跃 token —— 攻击者偷到一份
 * refresh token 可与受害者长期并存。现按 family 撤销(重放即全族失效,
 * 迫使合法用户重新登录),并把新 token 续在同一 family 上(buildTokenPair 原本
 * 会改用 user.familyId,导致 family 每次刷新都漂移、重用检测形同虚设)。
 */
export async function rotateRefreshTokenFlow(rawRefreshToken: string): Promise<RefreshFlowResult> {
  let payload: JWTPayload
  try {
    payload = await verifyRefreshToken(rawRefreshToken)
  } catch {
    return { ok: false, status: 400, message: 'refresh_token 无效或已过期' }
  }
  const stored = await findRefreshToken(rawRefreshToken)
  if (!stored) return { ok: false, status: 400, message: 'refresh_token 无效' }
  if (isRefreshTokenReused(stored)) {
    // 两档裁决的唯一出口在 services/refresh-replay-policy.ts(与 routes/auth.ts 的
    // /refresh 同一把尺子):race 放行轮转 / reuse 吊销整族。
    // F-268:原 stale-sibling(超宽限但族内仍有活 token 就放行)已删除 —— 它让攻击者的
    // 首次重放换到新的活 token,此后再也不会命中 reuse。
    const revokedAt = stored.revokedAt ? new Date(stored.revokedAt) : null
    if (revokedAt) {
      const replay = await assessRefreshReplay(revokedAt, payload.familyId)
      if (replay.verdict === 'reuse') {
        if (payload.familyId) await revokeRefreshTokenFamily(payload.familyId)
        return {
          ok: false,
          status: 400,
          message: 'refresh_token 已被重用,该 token family 已全部撤销',
          errorCode: 'REFRESH_TOKEN_REUSED',
        }
      }
      // race(宽限期内并发重放):放行正常轮转。
    }
  }
  if (isRefreshTokenExpired(stored))
    return { ok: false, status: 400, message: 'refresh_token 无效或已过期' }
  const user = await findUserById(payload.userId)
  if (!user) return { ok: false, status: 404, message: '用户不存在' }
  // 2026-10-26:禁用账号不得经 OAuth 刷新通道续命。此前这条腿只判"用户存在",
  // 而 POST /auth/refresh 判 status !== 1 —— 两套口径下被禁用的账号仍能换新 access token,
  // 等于绕过登录侧的禁用判定(AGENTS §5「认证不等于授权」)。与 /auth/refresh 同口径拒绝。
  if (user.status !== 1) return { ok: false, status: 403, message: '账号已被禁用' }
  // 已是吊销态(race / stale-sibling 放行)不再重复 revoke:否则 revokedAt 被刷成 now,
  // 30s 窗口随每次重放滑动 —— 与 /auth/refresh 第 4 步同一条纪律。
  if (!stored.revokedAt) await revokeRefreshToken(rawRefreshToken)
  // @token-issue-exempt: refresh-grant: 凭 refresh_token 续期,不是新登录(登录期已过 2FA)
  // 2026-12-08:续期必须显式沿用原 family(链不换),不能走 buildTokenPair 的"每次新建"默认。
  const tokens = await buildTokenPair(user, undefined, {
    reuseFamilyId: payload.familyId || user.familyId,
  })
  return { ok: true, userId: user.id, tokens }
}

type M2MMintResult =
  | {
      ok: true
      accessToken: string
      expiresIn: number
      scope: string
      clientId: string
      /** = oauth_apps.owner_uuid,进 token 的 sub */
      sub: string
    }
  | { ok: false; status: number; error: string; description: string }

/**
 * client_credentials M2M 令牌签发(RFC 6749 §4.4 / OAuth 2.1 §1.3)。
 *
 * 绑定关系(供 O4/O6 判 principal.kind):
 *  - sub   = oauth_apps.owner_uuid(应用归属人,业务侧数据归属锚点)
 *  - claims = principal_kind:'client' + grant_type:'client_credentials' + client_id + scope
 *  - roleId 恒为 0:M2M 令牌绝不继承 owner 的管理员角色(权限最小化)
 *  - 不签发 refresh_token(RFC 6749 §4.4.3:该 grant 不应带 refresh token)
 *
 * 拒绝面:公开客户端(无 secret)、无 owner_uuid 的 DCR 自助注册客户端、
 * 请求了应用未被授予的 scope。
 */
export async function mintClientCredentialsToken(
  app: OAuthAppRow,
  requestedScope?: string,
): Promise<M2MMintResult> {
  if (isPublicClientApp(app)) {
    return {
      ok: false,
      status: 401,
      error: 'unauthorized_client',
      description: '公开客户端不得使用 client_credentials(RFC 6749 §4.4.2)',
    }
  }
  if (!app.ownerUuid) {
    // RFC 6749 §5.2:`invalid_client` 的 HTTP 状态**必须**是 401(此前回 400,与
    // "请求形状错"的 400 混在一起,排查时看不出是客户端身份问题 —— O17b-④ 定位真因
    // 就在这里绕了弯)。2026-09-21 起 DCR 已不再受理 client_credentials 声明,
    // 这条分支只覆盖"控制台建的空壳应用"这类存量,仍是失败关闭,不静默签发。
    return {
      ok: false,
      status: 401,
      error: 'invalid_client',
      description: '该客户端未绑定用户(owner_uuid 为空),不可签发 M2M 令牌',
    }
  }
  const appScopes = (app.scopes as string[]) ?? []
  // 机器对机器只放行"非 profile 类"scope 由能力目录侧决定;这里只做 app scope 白名单收敛
  const { granted, rejected } = resolveGrantedScopes(requestedScope, appScopes)
  if (rejected.length > 0) {
    return {
      ok: false,
      status: 400,
      error: 'invalid_scope',
      description: `scope 未被该应用授权: ${rejected.join(' ')}`,
    }
  }
  const accessToken = await signM2MAccessToken({
    sub: app.ownerUuid,
    clientId: app.clientId,
    scopes: granted,
  })
  await createAuditLog({
    event: 'client_credentials_token',
    clientId: app.clientId,
    userId: app.ownerUuid,
    status: 'success',
  })
  return {
    ok: true,
    accessToken,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    scope: granted.join(' '),
    clientId: app.clientId,
    sub: app.ownerUuid,
  }
}

// ============================================================
// 3 个社交登录(OIDC + Discord + Telegram)共用 helper
// ============================================================
// 复用现有 findThirdPartyAccount/createThirdPartyBinding(userThirdPartyAccounts 表)
// + buildTokenPair 颁发 JWT。platform 参数为 'oidc' | 'discord' | 'telegram'。
// 主 agent 后续如需独立 oauth_accounts 表再迁移。

async function loginWithOAuthAccount(params: {
  request: FastifyRequest
  reply: FastifyReply
  platform: 'oidc' | 'discord' | 'telegram'
  openId: string
  unionId?: string
  nickname?: string
  avatar?: string
  email?: string
  /** IdP 是否确认了该邮箱归属(oidc: email_verified / discord: verified);缺省按未验证处理 */
  emailVerified?: boolean
}): Promise<
  | { blocked: true }
  | { blocked: false; emailUnverified: true; email: string }
  | { blocked: false; twoFactorRequired: true; challengeToken: string; expiresIn: number }
  | {
      blocked: false
      accessToken: string
      refreshToken: string
      expiresIn: number
      refreshExpiresIn: number
      userId: string
      isNewUser: boolean
    }
> {
  const { request, reply, platform, openId, unionId, nickname, avatar, email, emailVerified } =
    params
  const binding = await findThirdPartyAccount(platform, openId)
  let user: NonNullable<Awaited<ReturnType<typeof findUserById>>>
  let isNewUser = false
  if (binding) {
    const existing = await findUserById(binding.userId)
    if (!existing) throw new Error('用户不存在')
    if (existing.status !== 1) throw new Error('账号已被禁用')
    // F-126 ③:内置管理员不认第三方登录 —— 即使库里存在历史绑定,也不得凭 openId 换取 token。
    if (existing.isSystemAdmin) {
      reply.status(403).send(error(403, '系统内置管理员不支持第三方账号登录'))
      return { blocked: true }
    }
    user = existing
  } else {
    // 同邮箱已注册用户 → 自动关联绑定(对齐邮箱验证码登录的既有语义,
    // 避免 users_email_unique 唯一约束冲突导致 SSO 首登 500)
    const existingByEmail = email ? await findUserByEmail(email) : undefined
    if (existingByEmail) {
      // 2026-10-27 接管链封堵:自动关联的前提是 IdP 确认了邮箱归属(email_verified)。
      // 此前不看验证位 —— 攻击者在自己控制的 IdP 上把邮箱声明成受害者邮箱,首登即绑定
      // 进受害者账号并拿到完整 token(免密码账号接管)。未验证一律拒绝,让用户用密码
      // 登录后在设置里手动绑定。
      if (emailVerified !== true) {
        return { blocked: false, emailUnverified: true, email: email ?? '' }
      }
      if (existingByEmail.status !== 1) throw new Error('账号已被禁用')
      // F-126 ③:同邮箱自动关联也不得落到内置管理员账号上(否则仍是一条提权入口)。
      if (existingByEmail.isSystemAdmin) {
        reply.status(403).send(error(403, '系统内置管理员不支持第三方账号登录'))
        return { blocked: true }
      }
      user = existingByEmail
      await createThirdPartyBinding({ userId: user.id, openId, unionId, platform })
    } else {
      user = await createUser({
        email,
        nickname: nickname ?? `用户${openId.slice(-6)}`,
        avatar,
        roleId: 0,
        status: 1,
      })
      isNewUser = true
      await createThirdPartyBinding({ userId: user.id, openId, unionId, platform })
    }
  }
  // 2026-10-27 2FA 一致性(修旁路):三条密码/验证码登录路均已要求已开 TOTP 的账号过
  // login-verify,社交登录此前漏了 —— IdP 会话失窃即可在无第二因子的情况下直接拿 token
  // 对。现与 /login 密码路同一状态机:签发 5min challengeToken,由调用方交前端走
  // /auth/2fa/login-verify,不在此处直接下发可用凭据。
  if (user.twoFactorEnabled) {
    const challengeToken = await signChallengeToken({
      userId: user.id,
      phone: user.phone ?? '',
      familyId: '',
      roleId: user.roleId ?? 0,
    })
    return {
      blocked: false,
      twoFactorRequired: true,
      challengeToken,
      expiresIn: CHALLENGE_TOKEN_TTL_SECONDS,
    }
  }
  const gate = await gateLoginIpWhitelist(request, reply, user.id)
  if (!gate.allowed) return { blocked: true }
  const tokens = await buildTokenPair(user)
  return {
    blocked: false,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresIn: tokens.expiresIn,
    refreshExpiresIn: tokens.refreshExpiresIn,
    userId: user.id,
    isNewUser,
  }
}

// __test__ 导出(§22c 模式):社交登录 2FA/邮箱验证位两道闸的契约测试从这里进,
// 不复制判据。
export const __test__ = { loginWithOAuthAccount }

// 共用 callback 响应格式(与现有 /auth/:platform/callback 一致)
function buildOAuthCallbackResponse(result: {
  accessToken: string
  refreshToken: string
  expiresIn: number
  refreshExpiresIn: number
  userId: string
  isNewUser: boolean
}) {
  return success({
    token: result.accessToken,
    refreshToken: result.refreshToken,
    accessToken: result.accessToken,
    expiresIn: result.expiresIn,
    refreshExpiresIn: result.refreshExpiresIn,
    userId: result.userId,
    isNewUser: result.isNewUser,
    tokenType: 'Bearer',
  })
}

// ============================================================
// 2FA (TOTP RFC 6238) 辅助
// ============================================================
// 密钥存储方案:20 字节原始 secret → base64 字符串 → encryptJSON (AES-256-GCM)
// → EncryptedPayload {iv,ciphertext,tag} → JSON 序列化为 Buffer → bytea 列
// 解密时反向:bytea → Buffer → JSON.parse → EncryptedPayload → decryptJSON → base64 → Buffer
// 复用 apps/api/src/utils/crypto.ts 的 AES-256-GCM 实现,key 来自 CREDENTIALS_ENCRYPTION_KEY env。

function encryptTwoFactorSecret(secret: Buffer): Buffer {
  const encrypted = encryptJSON(secret.toString('base64'))
  return Buffer.from(JSON.stringify(encrypted), 'utf8')
}

function decryptTwoFactorSecret(stored: Buffer | null): Buffer | null {
  if (!stored || stored.length === 0) return null
  try {
    const payload = JSON.parse(stored.toString('utf8'))
    const base64 = decryptJSON(payload) as string
    return Buffer.from(base64, 'base64')
  } catch {
    return null
  }
}

// Challenge token 签发/校验由 totp-service.ts 统一实现:
// - signChallengeToken(payload) → 5min 短期 JWT,type='challenge'
// - verifyChallengeToken(token) → 校验 type='challenge',返回 {userId,...} 或 null
// challenge token 只能用于 /auth/2fa/login-verify,其他端点由 plugins/auth.ts 拒绝。

/**
 * 登录第二因子闸 —— **所有登录支路的唯一入口**（2026-10-31 安全强化第 10 批 R10）。
 *
 * 语义：已启用 TOTP 的账号，任何登录方式（密码 / 短信 / 邮箱码 / 社交 IdP / 扫码 /
 * 小程序）都**不得直接下发可用凭据**，只能拿到 5min challengeToken，由前端走
 * `POST /auth/2fa/login-verify` 完成第二因子。返回 `null` = 放行；返回 reply = 已发送
 * challenge 响应，调用方 `return` 即可。
 *
 * 立因（真实的旁路，不是理论）：2FA 分支此前被逐路手抄，只有 4 条支路有、6 条没有 ——
 * `/auth/:platform/callback`（覆盖 google/github/wechat/apple/alipay/feishu/企微/钉钉）、
 * `/auth/login/phone-code`（短信登录）、企微扫码、钉钉扫码、微信小程序 ×2。
 * 也就是说：攻击者拿到受害者的 IdP 会话或一条短信码，就能**完全绕过 TOTP** 拿到 token
 * —— 恰恰是 2FA 存在的意义所在。手抄型判据必然漂移（§0.6），故收成这一份。
 *
 * 新支路只能接这里，不得再自己写 `if (user.twoFactorEnabled)`。
 */
export async function twoFactorLoginGate(
  user: {
    id: string
    phone?: string | null
    roleId?: number | null
    twoFactorEnabled?: boolean | null
  },
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<FastifyReply | null> {
  if (!user.twoFactorEnabled) return null
  const challengeToken = await signChallengeToken({
    userId: user.id,
    phone: user.phone ?? '',
    familyId: '',
    roleId: user.roleId ?? 0,
  })
  // 必须 skipResponseSanitization：challengeToken 是 JWT，响应脱敏层会把长串改写成 ***
  request.skipResponseSanitization = true
  return reply.send(
    success({
      twoFactorRequired: true,
      challengeToken,
      expiresIn: CHALLENGE_TOKEN_TTL_SECONDS,
    }),
  )
}

const loginByEmailSchema = z.object({
  email: z.email(),
  code: z.string().length(6),
})

const loginByUsernameSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
})

const emailCodeSchema = z.object({
  email: z.email(),
  scene: z.enum(['register', 'login', 'reset', 'bind']).default('login'),
})

const smsCodeSchema = z.object({
  phone: z.string().min(1),
})

const smsVerifySchema = z.object({
  phone: z.string().min(1),
  code: z.string().length(6),
})

const smsRegisterSchema = z.object({
  phone: z.string().min(1),
  code: z.string().length(6),
  password: z.string().min(6),
  nickname: z.string().min(1).max(50).optional(),
})

const captchaVerifySchema = z.object({
  captchaKey: z.string().min(1),
  code: z.string().min(1),
})

const oauthAppCreateSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  redirectUris: z.array(z.url()).min(1).max(20),
  scopes: z.array(z.string()).max(100).optional(),
  icon: z.string().optional(),
})

const bindingRemoveSchema = z.object({
  uuid: z.string().min(1),
  platform: z.string().min(1),
})

const codeQuery = z.object({ code: z.string() })

/**
 * 第三方通道未配置时认证类端点的**唯一**合法答复:503 + 点名缺哪几个键。
 *
 * 旧写法回 `success({ mock: true, msg: '…未配置' })` —— HTTP 200、信封与真登录完全同形,
 * 消费方(小程序 `api.openId`、web `third-party-config`、RN)看不出失败:`openid` 是 undefined,
 * 而 `code:0` 让它按"成功"往下走 ⇒ "没接通"被读成"登录过了"。
 * 本文件 1164 行那条注释已经认过这一次(一键登录就是按 503 写的),
 * 但同一族剩下 9 处一直留着 —— 2026-10-22 把支付宝的"配置"判据修诚实(私钥文件真读得到才算配好)
 * 之后,支付宝当场掉进这一支,等于把 500 换成假成功登录。**判据变严必须同时收口兜底分支**,
 * 否则修的是账面、放开的是鉴权(§0.10:失效方向只能是多要一次说明,不能是多放一次成功)。
 */
function thirdPartyUnavailable(reply: FastifyReply, platform: string, missingKeys: string[]) {
  return reply
    .status(503)
    .send(error(503, `${platform} 未配置:缺 ${missingKeys.join(' / ')} ⇒ 该登录方式当前不可用`))
}

/** 厂商换码失败的可诊断答复:一次性 code 过期/用错是用户侧必然事件,不许冒成服务器故障。 */
const vendorCodeRejected = (platform: string) =>
  error(401, `${platform}授权已失效,请重新发起(一次性 code 过期或已被使用)`)
/** 微信手机号一键登录入参。strictObject:多带字段一律拒,不接受客户端夹带的自报手机号/身份
 *  (§5「认证不等于授权」—— 手机号只能由 phoneCode 经微信侧换回,不能从 body 读)。 */
const oneTapLoginSchema = z.strictObject({
  loginCode: z.string().min(1).max(256),
  phoneCode: z.string().min(1).max(256),
})
const pageLimitQuery = z.object({
  // P1 修复(2026-08-06): 分页 limit 补上限
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
})
const skIdParam = z.object({ skId: z.string() })

// ============================================================================
// 已登录用户第三方账号绑定(OAuth 授权 + 签名 state)
// ============================================================================
// 登录态回调走 /auth/:platform/callback,会检查协议同意并直接换 JWT —— 不能复用为绑定:
// 绑定必须确认「当前已登录用户主动发起」且不能签发新会话。这里用 HMAC 签名 state 绑定
// 用户与平台,回调完成端点只在当前登录用户与 state 用户一致时写入 user_third_party_accounts。
const BIND_OAUTH_PLATFORMS = ['google', 'github', 'wechat'] as const
type BindOAuthPlatform = (typeof BIND_OAUTH_PLATFORMS)[number]
type BindOAuthClient = 'web' | 'mobile-rn'
const BIND_OAUTH_STATE_TTL_MS = 10 * 60_000

interface BindOAuthStatePayload {
  u: string
  p: BindOAuthPlatform
  c: BindOAuthClient
  e: number
  n: string
}

function signBindOAuthState(
  userId: string,
  platform: BindOAuthPlatform,
  client: BindOAuthClient,
): string {
  const payload: BindOAuthStatePayload = {
    u: userId,
    p: platform,
    c: client,
    e: Date.now() + BIND_OAUTH_STATE_TTL_MS,
    n: randomBytes(8).toString('hex'),
  }
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = createHmac('sha256', config.JWT_SECRET)
    .update(`oauth-bind:${body}`)
    .digest('base64url')
  return `bind.${body}.${sig}`
}

function verifyBindOAuthState(state: string): BindOAuthStatePayload | null {
  const parts = state.split('.')
  if (parts.length !== 3 || parts[0] !== 'bind') return null
  const body = parts[1]
  const sig = parts[2]
  if (!body || !sig) return null
  const expected = createHmac('sha256', config.JWT_SECRET)
    .update(`oauth-bind:${body}`)
    .digest('base64url')
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const parsed = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8'),
    ) as Partial<BindOAuthStatePayload>
    if (typeof parsed.u !== 'string' || !parsed.u) return null
    if (!BIND_OAUTH_PLATFORMS.includes(parsed.p as BindOAuthPlatform)) return null
    if (parsed.c !== 'web' && parsed.c !== 'mobile-rn') return null
    if (typeof parsed.e !== 'number' || parsed.e <= Date.now()) return null
    if (typeof parsed.n !== 'string' || !parsed.n) return null
    return parsed as BindOAuthStatePayload
  } catch {
    return null
  }
}

/** 校验客户端上报的站点 origin:只允许配置白名单 / 回调域 / 本机开发域。 */
function resolveBindClientOrigin(raw: string | undefined): string | null {
  if (!raw) return null
  try {
    const u = new URL(raw.trim())
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    const host = u.hostname.toLowerCase()
    if (host === 'localhost' || host === '127.0.0.1') return u.origin
    const allowed = new Set<string>()
    for (const item of config.CORS_ORIGIN.split(',')) {
      try {
        const parsed = new URL(item.trim())
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          allowed.add(parsed.hostname.toLowerCase())
        }
      } catch {
        // 忽略无效白名单项
      }
    }
    for (const key of [
      'GOOGLE_PC_REDIRECT_URI',
      'GITHUB_REDIRECT_URI',
      'WECHAT_REDIRECT_URI',
      'WEB_ORIGIN',
    ]) {
      const value = (process.env[key] ?? '').trim()
      if (!value) continue
      try {
        allowed.add(new URL(value).hostname.toLowerCase())
      } catch {
        // 忽略无效配置
      }
    }
    if (allowed.has(host) || host === 'aizhs.top' || host.endsWith('.aizhs.top')) {
      return u.origin
    }
  } catch {
    return null
  }
  return null
}

function withMobileOAuthRedirect(uri: string): string {
  try {
    const u = new URL(uri)
    u.searchParams.set('redirect', 'mobile-rn')
    return u.toString()
  } catch {
    return uri
  }
}

type BindIdentityOutcome =
  | {
      ok: true
      openId: string
      unionId?: string
      email?: string
      nickname?: string
      avatar?: string
    }
  | { ok: false; status: number; message: string }

/**
 * 用一次性授权码换取第三方身份。登录回调与「已登录绑定」共用这一份交换逻辑,
 * 避免 Google / GitHub / 微信 三套换码实现各自漂移。
 */
async function exchangeBindIdentity(
  platform: BindOAuthPlatform,
  code: string,
  request: FastifyRequest,
): Promise<BindIdentityOutcome> {
  switch (platform) {
    case 'google': {
      if (!isGoogleConfigured()) {
        return {
          ok: false,
          status: 503,
          message: 'Google OAuth 未配置:缺 GOOGLE_APP_ID / GOOGLE_SECRET ⇒ 该登录方式当前不可用',
        }
      }
      const info = await exchangeGoogleCode(code)
      return {
        ok: true,
        openId: info.openId,
        email: info.email,
        nickname: info.name,
        avatar: info.picture,
      }
    }
    case 'github': {
      const ghClientId = process.env.GITHUB_CLIENT_ID
      const ghSecret = process.env.GITHUB_CLIENT_SECRET
      if (!ghClientId || !ghSecret) {
        return {
          ok: false,
          status: 503,
          message:
            'GitHub OAuth 未配置:缺 GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET ⇒ 该登录方式当前不可用',
        }
      }
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: ghClientId,
          client_secret: ghSecret,
          code,
        }).toString(),
        signal: AbortSignal.timeout(10_000),
      })
      const tokenData = (await tokenRes.json()) as { access_token?: string; error?: string }
      if (!tokenData.access_token) {
        return { ok: false, status: 400, message: 'GitHub 授权码无效' }
      }
      const userRes = await fetch('https://api.github.com/user', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
        signal: AbortSignal.timeout(10_000),
      })
      if (!userRes.ok) {
        return { ok: false, status: 502, message: 'GitHub 用户信息获取失败' }
      }
      const ghUser = (await userRes.json()) as {
        id: number
        login: string
        avatar_url: string
        email: string | null
      }
      if (!ghUser?.id) {
        return { ok: false, status: 400, message: 'GitHub 授权返回异常,请重新发起' }
      }
      return {
        ok: true,
        openId: String(ghUser.id),
        nickname: ghUser.login,
        avatar: ghUser.avatar_url,
        email: ghUser.email ?? undefined,
      }
    }
    case 'wechat': {
      let creds: Awaited<ReturnType<typeof resolveLoginCredentials>>['creds']
      try {
        creds = (await resolveLoginCredentials(request, 'wechat')).creds
      } catch (err) {
        if (err instanceof LoginTenantDisabledError) {
          return { ok: false, status: 403, message: '租户已停用' }
        }
        if (err instanceof TenantPlatformAppError) {
          const status =
            err.code === 'CREDENTIALS_DISABLED'
              ? 403
              : err.code === 'CREDENTIALS_MISSING' || err.code === 'CREDENTIALS_CORRUPTED'
                ? 503
                : 400
          return { ok: false, status, message: err.message }
        }
        throw err
      }
      const wxAppId = creds.appId
      const wxSecret = creds.appSecret
      const tokenRes = await fetch(
        `https://api.weixin.qq.com/sns/oauth2/access_token?appid=${wxAppId}&secret=${wxSecret}&code=${code}&grant_type=authorization_code`,
        { signal: AbortSignal.timeout(10_000) },
      )
      const tokenData = (await tokenRes.json()) as {
        access_token?: string
        openid?: string
        unionid?: string
        errcode?: number
      }
      if (!tokenData.access_token || !tokenData.openid) {
        return { ok: false, status: 400, message: '微信授权码无效' }
      }
      const userRes = await fetch(
        `https://api.weixin.qq.com/sns/userinfo?access_token=${tokenData.access_token}&openid=${tokenData.openid}`,
        { signal: AbortSignal.timeout(10_000) },
      )
      const wxUser = (await userRes.json()) as {
        openid?: string
        unionid?: string
        nickname?: string
        headimgurl?: string
      }
      if (!wxUser?.openid) {
        return { ok: false, status: 400, message: 'wechat 授权返回异常,请重新登录' }
      }
      return {
        ok: true,
        openId: wxUser.openid,
        unionId: wxUser.unionid,
        nickname: wxUser.nickname,
        avatar: wxUser.headimgurl,
      }
    }
  }
}

export const authExtendedRoutes: FastifyPluginAsync = async (server) => {
  // 所有 auth-extended 端点响应中携带 accessToken/refreshToken/access_token/refresh_token
  // 必须跳过响应脱敏,否则会被 response-sanitizer 的 'token' 子串匹配误伤为 '***'
  server.addHook('onRequest', async (request) => {
    request.skipResponseSanitization = true
  })

  // 邮箱登录
  server.post(
    '/auth/login/email',
    {
      config: { rateLimit: loginRateLimit(10, '1 minute') },
    },
    async (request, reply) => {
      recordAuthLoginAttempt()
      const parsed = loginByEmailSchema.safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const { email, code } = parsed.data
      const { verifyCode } = await import('../utils/code-store.js')
      if (!(await verifyCode(email, code))) {
        recordAuthLoginFailed(request.ip)
        return reply.status(400).send(error(400, '验证码错误或已过期'))
      }
      let user = await findUserByEmail(email)
      if (!user) {
        const emailPrefix = email.split('@')[0] ?? 'user'
        user = await createUser({
          email,
          nickname: `用户${emailPrefix.slice(0, 20)}`,
          roleId: 0,
          status: 1,
        })
      } else if (user.status !== 1) {
        recordAuthLoginFailed(request.ip)
        return reply.status(403).send(error(403, '账号已被禁用'))
      }
      // 2FA 一致性(2026-10-27 修旁路):与 /login 密码路同一状态机 —— 开启 TOTP 的账号
      // 走邮箱验证码登录同样必须过 login-verify,否则"仅需邮箱验证码"即完全绕过 TOTP。
      if (user.twoFactorEnabled) {
        const challengeToken = await signChallengeToken({
          userId: user.id,
          phone: user.phone ?? '',
          familyId: '',
          roleId: user.roleId ?? 0,
        })
        request.skipResponseSanitization = true
        return reply.send(
          success({
            twoFactorRequired: true,
            challengeToken,
            expiresIn: CHALLENGE_TOKEN_TTL_SECONDS,
          }),
        )
      }
      const gate = await gateLoginIpWhitelist(request, reply, user.id)
      if (!gate.allowed) return gate.reply
      const { accessToken, refreshToken } = await buildTokenPair(user, reply)
      await recordLoginDevice(request, user.id)
      await recordSecurityEvent(
        request,
        'login_success',
        { method: 'email' },
        { principalUserId: user.id },
      )
      recordAuthLoginSuccess()
      return reply.send(
        success({ userId: user.id, accessToken, refreshToken, tokenType: 'Bearer' }),
      )
    },
  )

  // 用户名登录
  server.post(
    '/auth/login/username',
    {
      config: { rateLimit: loginRateLimit(10, '1 minute') },
    },
    async (request, reply) => {
      recordAuthLoginAttempt()
      const parsed = loginByUsernameSchema.safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const { username, password } = parsed.data
      const ip = request.ip

      // F-556:先解析用户 —— 同一用户的用户名/手机号/邮箱共享同一份锁定配额。
      const user = await findUserByUsername(username)

      const lockRemaining = await getLockRemainingMs(username, ip, user?.id)
      if (lockRemaining > 0) {
        recordAuthLoginFailed(ip)
        return reply
          .status(429)
          .header('Retry-After', String(Math.ceil(lockRemaining / 1000)))
          .send(
            error(
              429,
              `登录失败次数过多，账号已被临时锁定 ${Math.ceil(lockRemaining / 60000)} 分钟后重试`,
            ),
          )
      }

      // 等代价校验(防账号枚举,CWE-204):原先的 `!user || !user.passwordHash || !(await
      // verifyPassword(...))` 在"账号不存在"这一支短路掉了 argon2id —— 文案是统一的,
      // 但耗时差几十到几百毫秒,掐表就能列账号。判据与出路见 password-crypto 的
      // verifyLoginPassword 注释。
      const passwordMatches = await verifyLoginPassword(user, password)
      // `!user.passwordHash` 只做类型收窄(下面透明升级要非空哈希):等代价校验已在
      // 上一行无条件跑过,这里不再产生第二条可分辨的出口。
      if (!user || !user.passwordHash || !passwordMatches) {
        const remaining = await recordLoginFailure(username, ip, user?.id)
        recordAuthLoginFailed(ip)
        if (remaining === 0) {
          const lockDurationMs = ACCOUNT_LOCKOUT_CONFIG.lockDurationSec * 1000
          return reply
            .status(429)
            .header('Retry-After', String(Math.ceil(lockDurationMs / 1000)))
            .send(
              error(
                429,
                `登录失败次数过多，账号已被临时锁定 ${Math.ceil(lockDurationMs / 60000)} 分钟`,
              ),
            )
        }
        return reply
          .status(401)
          .send(error(401, `用户名或密码错误（剩余 ${remaining} 次重试机会）`))
      }
      if (user.status !== 1) {
        recordAuthLoginFailed(ip)
        return reply.status(403).send(error(403, '账号已被禁用'))
      }
      await clearLoginFailures(username, ip, user.id)
      // 2026-10-28 普查发现：本入口此前只 verify 不升级哈希，与 /auth/login 不一致
      // （弱哈希账户若经此路登录就永远升不上 argon2id）。补同一出口调用，三入口行为齐平。
      await transparentlyUpgradePasswordHash({
        userId: String(user.id),
        password,
        currentHash: user.passwordHash,
        log: request.log,
      })
      // 2FA 一致性(2026-10-27 修旁路):用户名+密码登录同样必须过 TOTP,
      // 否则攻击者拿到密码后走此路即可完全绕过两步验证(P0)。
      if (user.twoFactorEnabled) {
        const challengeToken = await signChallengeToken({
          userId: user.id,
          phone: user.phone ?? '',
          familyId: '',
          roleId: user.roleId ?? 0,
        })
        request.skipResponseSanitization = true
        return reply.send(
          success({
            twoFactorRequired: true,
            challengeToken,
            expiresIn: CHALLENGE_TOKEN_TTL_SECONDS,
          }),
        )
      }
      const gate = await gateLoginIpWhitelist(request, reply, user.id)
      if (!gate.allowed) return gate.reply
      const { accessToken, refreshToken } = await buildTokenPair(user, reply)
      await recordLoginDevice(request, user.id)
      await recordSecurityEvent(
        request,
        'login_success',
        { method: 'username' },
        { principalUserId: user.id },
      )
      recordAuthLoginSuccess()
      return reply.send(
        success({ userId: user.id, accessToken, refreshToken, tokenType: 'Bearer' }),
      )
    },
  )

  // 邮箱验证码
  server.post(
    '/auth/email/code',
    {
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const parsed = emailCodeSchema.safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const { email, scene } = parsed.data
      const existing = await getCodeEntry(email)
      if (existing && Date.now() - existing.sentAt < CODE_RESEND_INTERVAL_MS) {
        return reply.status(429).send(error(429, '请稍候再试'))
      }
      const code = generateCode()
      const result = await sendVerificationEmail(email, code, scene as EmailCodeScene)
      if (!result.sent && !result.stub) {
        // 2026-11-11:旧实现先写码(带 sentAt)再发信,投递失败仍占住 60s 重发窗口
        // ⇒ 用户重试一律 429「请稍候再试」,「点了没反应」被固化整整一分钟。
        // 没发出去就不该写码,让用户能立刻重试(失败原因由上面的 500 明示)。
        return reply.status(500).send(error(500, '验证码发送失败'))
      }
      // 投递成功(或 dev stub 联调)才落码:expiresAt / sentAt 从此刻起算,与邮件到达时刻一致
      await putCodeEntry(email, {
        code,
        expiresAt: Date.now() + CODE_TTL_MS,
        sentAt: Date.now(),
      })
      // dev stub 模式下回传验证码,便于本地联调(生产环境 stub 不会触发,因为生产应配置真实 provider)
      // G-998138:档位经 config 唯一出口(旧写法在部署链漏设 NODE_ENV 时把 devCode 静默放给生产;
      // 旧测试 mock 的 config 缺 isProductionGuard ⇒ 旧判据回退)
      const isDev = !(config.isProductionGuard ?? config.NODE_ENV === 'production')
      return reply.send(
        success(isDev && result.stub ? { sent: true, devCode: code } : { sent: true }),
      )
    },
  )

  // 邮箱注册新用户
  server.post(
    '/auth/register/email',
    {
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const bodySchema = z.object({
        email: z.email(),
        code: z.string().length(6),
        password: z.string().min(6).max(64),
        nickname: z.string().min(1).max(50).optional(),
      })
      const parsed = bodySchema.safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const { email, code, password, nickname } = parsed.data
      if (!(await verifyCode(email, code))) {
        return reply.status(400).send(error(400, '验证码错误或已过期'))
      }
      if (await checkEmailExists(email)) {
        return reply.status(409).send(error(409, '该邮箱已注册'))
      }
      const emailPrefix = email.split('@')[0] ?? 'user'
      const user = await createUser({
        email,
        passwordHash: await hashPassword(password),
        nickname: nickname ?? `用户${emailPrefix.slice(0, 12)}`,
        roleId: 0,
        status: 1,
      })
      // business_funnel_total{stage="register"}:邮箱注册端点(验证码已在上面验过)。
      server.recordFunnel('register')
      // 欢迎邮件(异步入队,失败静默 — 绝不阻断注册主流程)
      try {
        const { queueWelcomeEmail } = await import('../services/email-service.js')
        const maskedId = `${emailPrefix.slice(0, 2)}****${emailPrefix.slice(-2)}@${email.split('@')[1] ?? ''}`
        await queueWelcomeEmail(
          request.server,
          user.email ?? email,
          user.nickname ?? emailPrefix,
          maskedId,
          100,
        )
      } catch {
        // 欢迎信失败不影响注册结果
      }
      return reply.status(201).send(
        success({
          userId: user.id,
          email: user.email,
          message: '注册成功,请登录',
        }),
      )
    },
  )

  // 检查手机号（加 rateLimit 防枚举）
  server.get(
    '/auth/exist/:phone',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const { phone } = z.object({ phone: z.string() }).parse(request.params)
      // 2026-10-27 收窄:只应答合法手机号 —— 该端点是小程序注册预检,公开 exists 探针
      // 配 10/min/IP 限速后枚举成本已不可行(手机号空间 10^10 ⇒ 14400 次/天),但
      // "任意字符串都查"的形态会让它被当免费的任意存在性查询代理用。无效号一律 400。
      if (!/^1[3-9]\d{9}$/.test(phone)) {
        return reply.status(400).send(error(400, '手机号格式不正确'))
      }
      return reply.send(success({ exists: await checkPhoneExists(phone) }))
    },
  )

  // 登录页这两支"配置状态"查询必须**有界**:Redis / PG 连接半开时底层 await 可能无限排队,
  // 表现就是登录框一个第三方按钮都不渲染(2026-12-07 实测挂死 20s+ ⇒ CF 524)。
  // 这里给每个外部依赖加软超时 + 明确降级值:宁可退回进程环境凭据,也不让登录页空着。
  const withSoftTimeout = <T>(p: Promise<T>, ms: number, fallback: T): Promise<T> =>
    new Promise<T>((resolve) => {
      let settled = false
      const timer = setTimeout(() => {
        if (settled) return
        settled = true
        resolve(fallback)
      }, ms)
      const done = (value: T) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(value)
      }
      void p.then(done, () => done(fallback))
    })

  // 第三方登录配置状态(公开端点,登录页用于显示哪些平台可用)
  // 返回 8 平台 true/false,与 .env 凭据配置实时一致;
  // 外加 loginRegion —— 按**请求来源 IP** 判的国内/海外,登录窗据此排登录方式优先级。
  // 判据与「为什么它不得用于鉴权/风控」住在 services/login-region.ts。
  //
  // 为什么必须显式 no-store:响应里现在带一条「随访客 IP 而变」的字段,而这条响应
  // 原本是**可被边缘缓存的公共 GET**(2026-10-26 实测 api.aizhs.top 那腿回
  // `Cache-Control: max-age=14400` 且 `cf-cache-status` 存在)。一旦缓存住,首个访客的
  // 地区会被钉在边缘上发给后面所有人 —— 国内用户收到海外的排法、反之亦然,而两个状态
  // 各自看都"正常",没人能从账面发现。
  server.get('/auth/oauth-status', async (request, reply) => {
    const loginRegion = await withSoftTimeout(resolveLoginRegion(request), 1200, {
      region: null,
      source: 'undetermined',
    } as Awaited<ReturnType<typeof resolveLoginRegion>>)
    // 判定结果进请求日志:线上排"为什么这位访客看到的是另一套排法"时,这是不依赖
    // 让访客配合 curl 的唯一取证面(响应里那份 loginRegionSource 只在被请求那一刻可见)。
    request.log.info(
      { loginRegion: loginRegion.region, loginRegionSource: loginRegion.source },
      '登录呈现地区判定',
    )
    // 多企业 SaaS(2026-11-23):平台可用性按**请求所属租户**判,不再只看进程环境。
    // 单租户/主域没有租户上下文时,service 会回退环境凭据,行为与改造前一致。
    const requestTenant = await withSoftTimeout(resolveRequestTenant(request), 1200, null)
    if (requestTenant?.status === 0) {
      return reply.status(403).send(error(403, '租户已停用'))
    }
    const apps = await withSoftTimeout(
      listTenantPlatformApps(requestTenant?.id ?? null),
      1500,
      buildTenantPlatformStatuses([], true),
    )
    const byPlatform = Object.fromEntries(apps.map((app) => [app.platform, app]))
    reply.header('Cache-Control', 'no-store')
    return reply.send(
      success({
        google: isGoogleConfigured(),
        apple: Boolean(
          process.env.APPLE_CLIENT_ID &&
          process.env.APPLE_TEAM_ID &&
          process.env.APPLE_KEY_ID &&
          process.env.APPLE_PRIVATE_KEY,
        ),
        dingtalk: Boolean(byPlatform.dingtalk?.enabled && byPlatform.dingtalk.configured),
        enterpriseWechat: Boolean(
          (byPlatform.wecom?.enabled && byPlatform.wecom.configured) || isWecomSuiteConfigured(),
        ),
        wechat: Boolean(byPlatform.wechat?.enabled && byPlatform.wechat.configured),
        feishu: Boolean(byPlatform.feishu?.enabled && byPlatform.feishu.configured),
        github: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
        alipay: isAlipayLoginConfigured(),
        loginRegion: loginRegion.region,
        loginRegionSource: loginRegion.source,
        tenant: requestTenant
          ? { id: requestTenant.id, slug: requestTenant.slug, name: requestTenant.name }
          : null,
        // 登录页运行时 appId：与 /auth/tenant-providers 同源，secret 已剥掉。
        providers: apps.map(({ appSecretMasked: _appSecretMasked, ...rest }) => rest),
      }),
    )
  })

  // 登录页运行时第三方配置（2026-11-23）。
  // 只回 appId/redirectUri/agentId/scope 等公开字段，secret 永不出现在响应里。
  // 一套 Web/RN 镜像据此按租户切换 appId，不再依赖编译期 NEXT_PUBLIC_*。
  server.get('/auth/tenant-providers', async (request, reply) => {
    const requestTenant = await withSoftTimeout(resolveRequestTenant(request), 1200, null)
    if (requestTenant?.status === 0) {
      return reply.status(403).send(error(403, '租户已停用'))
    }
    const apps = await withSoftTimeout(
      listTenantPlatformApps(requestTenant?.id ?? null),
      1500,
      buildTenantPlatformStatuses([], true),
    )
    reply.header('Cache-Control', 'no-store')
    return reply.send(
      success({
        tenant: requestTenant
          ? { id: requestTenant.id, slug: requestTenant.slug, name: requestTenant.name }
          : null,
        providers: apps.map(({ appSecretMasked: _appSecretMasked, ...rest }) => rest),
      }),
    )
  })

  // 用户信息
  server.get('/auth/info', async (request, reply) => {
    await authenticate(request)
    const user = await findUserById(request.userId!)
    if (!user) return reply.status(404).send(error(404, '用户不存在'))
    return reply.send(
      success({
        id: user.id,
        phone: user.phone,
        email: user.email,
        nickname: user.nickname,
        avatar: user.avatar,
        gender: user.gender,
        isVip: user.isVip,
      }),
    )
  })

  // 更新资料 (Phase 5 P0 修复:接受前端 api-client 全部字段)
  server.put(
    '/auth/profile',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      await authenticate(request)
      const parsed = z
        .object({
          // 兼容两种风格:后端原 snake_case (nickname/email/gender) + 前端 camelCase (avatar/bio/birthday)
          nickname: z.string().min(1).max(64).optional(),
          email: z.email().optional(),
          gender: z.number().int().min(0).max(2).optional(),
          avatar: z
            .string()
            .max(500)
            .refine(
              (s) => s.startsWith('/') || s.startsWith('http://') || s.startsWith('https://'),
              {
                message: 'avatar 必须是 URL 或以 / 开头的相对路径',
              },
            )
            .optional(),
          bio: z.string().max(500).optional(),
          birthday: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}/, 'birthday 格式应为 YYYY-MM-DD')
            .optional()
            .nullable(),
        })
        .safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const d = parsed.data
      const { nickname, email, gender, avatar, bio, birthday } = d
      if (
        nickname === undefined &&
        email === undefined &&
        gender === undefined &&
        avatar === undefined &&
        bio === undefined &&
        birthday === undefined
      ) {
        return reply.status(400).send(error(400, '至少提供一个要更新的字段'))
      }
      // 2026-12-06:系统内置管理员只放行头像自助更换(数据库触发器已同步放行 avatar),
      // 昵称/邮箱/性别/简介/生日仍完全不可变。此处在写库前显式拦截,避免落到触发器变 500。
      if (await isSystemAdminUser(request.userId!)) {
        const nonAvatarFields = [nickname, email, gender, bio, birthday].some(
          (value) => value !== undefined,
        )
        if (nonAvatarFields) {
          return reply.status(403).send(error(403, '系统内置管理员仅头像可修改'))
        }
      }
      // 安全加固(F-53):邮箱是登录凭据。本端点只做资料更新,若仅凭会话即可改绑,
      // 会形成「改邮箱 → 邮箱验证码登录」的持久接管链(临时会话/XSS 即可完成)。
      // 改绑统一收敛到 /api/auth/me:当前密码校验 + 唯一性校验 + 吊销全部 refresh token + 安全事件。
      if (email !== undefined) {
        const current = await findUserById(request.userId!)
        if (!current) return reply.status(404).send(error(404, '用户不存在'))
        // 大小写不敏感比较:邮箱域名与本地部大小写不影响归属,仅大小写变化视为同值(幂等)。
        if (email.toLowerCase() !== (current.email ?? '').toLowerCase()) {
          return reply
            .status(403)
            .send(
              error(
                403,
                '邮箱改绑需通过 /api/auth/me 校验当前密码后操作',
                'EMAIL_REBIND_REQUIRES_ME',
              ),
            )
        }
      }
      // 基础字段走 users 表
      // P0 合规:昵称/简介等个人资料 UGC 敏感词过滤
      const toCheck: Record<string, string> = {}
      if (nickname !== undefined) toCheck.nickname = nickname
      if (bio !== undefined && bio !== null) toCheck.bio = bio
      let nicknameSafe = nickname
      let bioSafe = bio
      if (Object.keys(toCheck).length > 0) {
        const filtered = await sanitizeUgcInput(toCheck, {
          action: 'ugc.profile.update',
          resourceType: 'user_profile',
          userId: request.userId,
          ip: request.ip,
          userAgent: request.headers['user-agent'] as string | undefined,
        })
        if (!filtered.ok) {
          return reply.status(400).send(error(400, '昵称/简介含违规词,修改失败'))
        }
        if (filtered.fields.nickname) nicknameSafe = filtered.fields.nickname.text
        if (filtered.fields.bio) bioSafe = filtered.fields.bio.text
      }
      // 仅更新基础字段时才走 updateUser;avatar-only 场景直接走下面的扩展字段更新,
      // 避免先单独刷新 updated_at 触发系统管理员不可变触发器。
      if (nicknameSafe !== undefined || email !== undefined) {
        await updateUser(request.userId!, {
          ...(nicknameSafe !== undefined ? { nickname: nicknameSafe } : {}),
          ...(email !== undefined ? { email } : {}),
        })
      }
      // 扩展字段直写 users (avatar/bio/birthday/gender)
      const { db } = await import('../db/index.js')
      const { users } = await import('@ihui/database')
      const { eq } = await import('drizzle-orm')
      const updates: Record<string, unknown> = { updatedAt: new Date() }
      if (avatar !== undefined) updates.avatar = avatar
      if (bioSafe !== undefined) updates.bio = bioSafe
      if (birthday !== undefined) updates.birthday = birthday ? new Date(birthday) : null
      if (gender !== undefined) updates.gender = gender
      // updated 由库侧 RETURNING 派生(守门 134):旧形态无条件回 true,零命中与真改一行同形。
      const updatedRows =
        Object.keys(updates).length > 0
          ? await db
              .update(users)
              .set(updates)
              .where(eq(users.id, request.userId!))
              .returning({ id: users.id })
          : []
      // 拉取最新用户信息
      const fresh = await findUserById(request.userId!)
      return reply.send(
        success({
          id: fresh?.id,
          nickname: fresh?.nickname ?? nickname ?? null,
          avatar: fresh?.avatar ?? avatar ?? null,
          email: fresh?.email ?? email ?? null,
          bio: fresh?.bio ?? bio ?? null,
          gender: fresh?.gender ?? gender ?? null,
          birthday: fresh?.birthday ?? (birthday ? new Date(birthday).toISOString() : null),
          updated: updatedRows.length > 0,
        }),
      )
    },
  )

  // 修改密码 (Phase 5 P0 修复:同时接受 camelCase 与 snake_case 字段)
  server.put(
    '/auth/profile/password',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      await authenticate(request)
      if (await rejectSystemAdminPasswordChange(request.userId!, reply)) return
      const parsed = z
        .object({
          // 前端 api-client 使用 camelCase
          oldPassword: z.string().min(1).max(128).optional(),
          newPassword: z.string().min(6).max(128).optional(),
          // 兼容旧接口 snake_case
          old_password: z.string().min(1).max(128).optional(),
          new_password: z.string().min(6).max(128).optional(),
        })
        .safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const oldPwd = parsed.data.oldPassword ?? parsed.data.old_password
      const newPwd = parsed.data.newPassword ?? parsed.data.new_password
      if (!oldPwd || !newPwd) {
        return reply.status(400).send(error(400, '缺少 oldPassword/newPassword'))
      }
      if (newPwd.length < 6) return reply.status(400).send(error(400, '新密码至少 6 位'))
      const user = await findUserById(request.userId!)
      if (!user?.passwordHash || !(await verifyPassword(oldPwd, user.passwordHash))) {
        return reply.status(400).send(error(400, '旧密码错误'))
      }
      const updatedUser = await updateUser(request.userId!, {
        passwordHash: await hashPassword(newPwd),
      })
      // 2026-10-26:改密必须吊销该用户全部 refresh token。此前只有"重置密码"
      // (usercenter.ts)与小程序改密(routes/auth.ts)吊销,而 web 这条改密路径改完
      // 旧会话照旧在线 —— 密码变更在会话面上等于什么都没发生(拿到过旧凭据的设备
      // 继续续签)。与重置密码同一出口、同一口径:已签出的 access token 仍在
      // 15 分钟自然过期窗口内,之后必须重新登录。
      await revokeAllUserRefreshTokens(request.userId!)
      await recordSecurityEvent(request, 'password_change')
      // updated 由委托侧 UPDATE … RETURNING 的命中行存在性派生(守门 134),不再回字面量 true。
      return reply.send(success({ success: true, updated: Boolean(updatedUser.id) }))
    },
  )

  // 注销
  server.delete(
    '/auth/cancel',
    { config: { rateLimit: { max: 3, timeWindow: '1 hour' } } },
    async (request, reply) => {
      await authenticate(request)
      await cancelUserAccount(request.userId!)
      return reply.send(success({ cancelled: true }))
    },
  )

  // Google OAuth
  server.get('/auth/google/pc/wxCode', async (request, reply) => {
    const { code } = codeQuery.parse(request.query)
    if (!isGoogleConfigured())
      return thirdPartyUnavailable(reply, 'Google OAuth', ['GOOGLE_APP_ID', 'GOOGLE_SECRET'])
    const info = await exchangeGoogleCode(code)
    return reply.send(success(info))
  })

  server.get('/auth/google/android/wxCode', async (request, reply) => {
    const { id_token } = z.object({ id_token: z.string() }).parse(request.query)
    if (!isGoogleConfigured())
      return thirdPartyUnavailable(reply, 'Google OAuth', ['GOOGLE_APP_ID', 'GOOGLE_SECRET'])
    const info = await verifyGoogleIdToken(id_token)
    return reply.send(success(info))
  })

  // 支付宝登录（auth_code → access_token + user_id）
  // 与 Google /auth/google/pc/wxCode 风格一致,前端 GET /auth/alipay/pc/wxCode?code=xxx
  server.get('/auth/alipay/pc/wxCode', async (request, reply) => {
    // 登录按钮的前端配置在构建期没烘进 NEXT_PUBLIC_ALIPAY_APP_ID 时会回落到本代理入口,
    // 且只带 state(不带 code)。这种「发起授权」语义必须 302 去官方授权页,
    // 否则用户会停在本端点的 400「参数错误」页 —— 支付宝登录整条通道等于死的。
    const q = request.query as { code?: string; state?: string }
    if (!q.code && q.state) {
      const appId = (process.env.ALIPAY_APP_ID ?? '').trim()
      if (!appId) return thirdPartyUnavailable(reply, 'Alipay OAuth', ['ALIPAY_APP_ID'])
      const redirectUri = (
        process.env.ALIPAY_LOGIN_REDIRECT_URI ?? 'https://aizhs.top/callback?platform=alipay'
      ).trim()
      const authorizeUrl =
        'https://openauth.alipay.com/oauth2/publicAppAuthorize.htm?app_id=' +
        encodeURIComponent(appId) +
        '&scope=' +
        encodeURIComponent('auth_user') +
        '&redirect_uri=' +
        encodeURIComponent(redirectUri) +
        '&state=' +
        encodeURIComponent(q.state)
      return reply.code(302).header('Location', authorizeUrl).send()
    }
    const { code } = codeQuery.parse(request.query)
    if (!isAlipayLoginConfigured())
      return thirdPartyUnavailable(reply, 'Alipay OAuth', [
        'ALIPAY_APP_ID',
        'ALIPAY_PRIVATE_KEY(或 ALIPAY_PRIVATE_KEY_PATH 指向的私钥文件必须真读得到)',
      ])
    const token = await exchangeAlipayCode(code)
    let info: { nick: string; avatar: string } = { nick: '', avatar: '' }
    try {
      const user = await getAlipayUserInfo(token.accessToken)
      info = { nick: user.nick, avatar: user.avatar }
    } catch {
      // user.info.share 失败不影响主流程,用 user_id 作为兜底
    }
    return reply.send(
      success({
        userId: token.userId,
        openId: token.openId,
        unionId: token.unionId,
        accessToken: token.accessToken,
        nick: info.nick || `支付宝用户${token.userId.slice(-4)}`,
        avatar: info.avatar,
      }),
    )
  })

  server.get('/auth/alipay/config', async (_request, reply) => {
    return reply.send(success({ configured: isAlipayLoginConfigured() }))
  })

  // 微信小程序登录
  server.get('/auth/wechat/mini/login', async (request, reply) => {
    const { code } = codeQuery.parse(request.query)
    if (!isWechatMiniConfigured())
      return thirdPartyUnavailable(reply, '微信小程序', ['WX_MINI_APPID', 'WX_MINI_SECRET'])
    // 同钉钉那一格:一次性 code 过期是常规事件,不许冒成 500「服务器错误」。
    let session: Awaited<ReturnType<typeof jscode2session>>
    try {
      session = await jscode2session(code)
    } catch (e) {
      request.log.warn({ err: (e as Error).message }, '小程序 jscode2session 失败')
      return reply.status(401).send(vendorCodeRejected('微信'))
    }
    const binding = await findThirdPartyAccount('wechat', session.openId)
    if (!binding) {
      return reply.send(
        success({ needPhone: true, openId: session.openId, unionId: session.unionId }),
      )
    }
    const user = await findUserById(binding.userId)
    if (!user) return reply.status(404).send(error(404, '用户不存在'))
    if (user.status !== 1) return reply.status(403).send(error(403, '账号已被禁用'))
    // F-126 ③:内置管理员不认第三方登录(含历史绑定),同一路径封死提权入口。
    if (user.isSystemAdmin) {
      return reply.status(403).send(error(403, '系统内置管理员不支持第三方账号登录'))
    }
    // 2026-10-31 安全强化第 10 批 R10：第二因子闸（单源）。此前本支路直接发 token，
    // 已开 TOTP 的账号可被 IdP 会话/短信码失窃完全绕过 2FA。
    const twoFactorReply = await twoFactorLoginGate(user, request, reply)
    if (twoFactorReply) return twoFactorReply

    const gate = await gateLoginIpWhitelist(request, reply, user.id)
    if (!gate.allowed) return gate.reply
    const tokens = await buildTokenPair(user, reply)
    // 响应形状与 /auth/wechat/mini/one-tap-login、/auth/login/sms 对齐({...tokens, user: publicUser(...)}):
    // 只回 userId 的话,端内 miniAppLogin 会去读 result.user.nickname 当场 TypeError ——
    // 2026-10-23 真机实测:传输层修好之后,这一腿才第一次真正走到"已绑定用户拿 token"这一步。
    const permissions = await resolveUserPermissions(user.id, user.roleId)
    return reply.send(success({ ...tokens, user: publicUser(user, permissions) }))
  })

  // POST /api/auth/wechat/mini/one-tap-login — 微信手机号一键登录(免鉴权)
  //
  // 为什么要新开端点,而不是复用下面的 /auth/wechat/mini/phone:
  // 那支第 1145 行 `await authenticate(request)` 要求**已登录**,而上面的 /mini/login 对新用户
  // 只回 `{needPhone:true, openId}` 且**不发 token** ⇒ 新用户拿着一键验证按钮走进 /mini/phone
  // 是结构性死路;而且 /mini/phone 既不绑 openId 也不回 token,端内 pages/user/index.tsx 读
  // `phoneRes.token` 恒为空。这条链从来没通过。
  //
  // 安全依据:手机号不是客户端自报的,而是用微信侧签发的一次性 code 经 getuserphonenumber
  // 换回来的(§5「不得信客户端自报」)。两个 code 都是一次性、由微信服务端校验,不可伪造重放。
  server.post(
    '/auth/wechat/mini/one-tap-login',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = oneTapLoginSchema.safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      // 未配置时不得像 /mini/login 那样回 `success({mock:true})` —— 那等于把"没接通"
      // 伪装成登录成功,前端拿着一个不存在的会话跳首页。
      if (!isWechatMiniConfigured())
        return reply.status(503).send(error(503, '微信小程序未配置,暂不支持一键登录'))

      let phone: string
      let session: Awaited<ReturnType<typeof jscode2session>>
      try {
        phone = await getPhoneNumber(parsed.data.phoneCode)
        session = await jscode2session(parsed.data.loginCode)
      } catch (e) {
        // 微信原文不进对外 message 也不进日志(守门 67);只留 HTTP 状态码这一个机器可读量
        request.log.warn(
          { status: (e as { cause?: { status?: number } })?.cause?.status ?? 'unknown' },
          '微信一键登录换码失败',
        )
        return reply.status(401).send(error(401, '微信授权已失效,请重新尝试'))
      }

      let user = await findUserByPhone(phone)
      if (!user) {
        user = await createUser({
          phone,
          nickname: `用户${phone.slice(-4)}`,
          roleId: 0,
          status: 1,
        })
      }
      if (user.status !== 1) return reply.status(403).send(error(403, '账号已被禁用'))

      // openId 已绑到**另一个**用户 ⇒ 409,不得静默改绑(与 /mini/rebind 同口径)
      const binding = await findThirdPartyAccount('wechat', session.openId)
      if (binding && binding.userId !== user.id) {
        return reply.status(409).send(error(409, '该微信已绑定其他账号'))
      }
      if (!binding) {
        await createThirdPartyBinding({
          userId: user.id,
          openId: session.openId,
          unionId: session.unionId,
          platform: 'wechat',
        })
      }

      // 2026-10-31 安全强化第 10 批 R10：第二因子闸（单源）。此前本支路直接发 token，
      // 已开 TOTP 的账号可被 IdP 会话/短信码失窃完全绕过 2FA。
      const twoFactorReply = await twoFactorLoginGate(user, request, reply)
      if (twoFactorReply) return twoFactorReply

      const gate = await gateLoginIpWhitelist(request, reply, user.id)
      if (!gate.allowed) return gate.reply
      const tokens = await buildTokenPair(user, reply)
      // 响应形状对齐 /auth/login/sms 等既有登录端点({...tokens, user: publicUser(...)}):
      // 小程序登录页拿 res.user 填昵称头像,只回 userId 的话前端还得再打一次 profile。
      const permissions = await resolveUserPermissions(user.id, user.roleId)
      return reply.send(success({ ...tokens, user: publicUser(user, permissions) }))
    },
  )

  server.post(
    '/auth/wechat/mini/phone',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      await authenticate(request)
      const { code } = codeQuery.parse(request.query)
      if (!isWechatMiniConfigured())
        return thirdPartyUnavailable(reply, '微信小程序', ['WX_MINI_APPID', 'WX_MINI_SECRET'])
      const phone = await getPhoneNumber(code)
      let user = await findUserByPhone(phone)
      if (!user) {
        user = await createUser({
          phone,
          nickname: `用户${phone.slice(-4)}`,
          roleId: 0,
          status: 1,
        })
      }
      return reply.send(success({ userId: user.id, phone }))
    },
  )

  server.post(
    '/auth/wechat/mini/rebind',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      await authenticate(request)
      const { code } = codeQuery.parse(request.query)
      if (!isWechatMiniConfigured())
        return thirdPartyUnavailable(reply, '微信小程序', ['WX_MINI_APPID', 'WX_MINI_SECRET'])
      const session = await jscode2session(code)
      const existing = await findThirdPartyAccount('wechat', session.openId)
      if (existing && existing.userId !== request.userId) {
        return reply.status(409).send(error(409, '该微信已绑定其他账号'))
      }
      await removeBindingByPlatform(request.userId!, 'wechat')
      await createThirdPartyBinding({
        userId: request.userId!,
        openId: session.openId,
        unionId: session.unionId,
        platform: 'wechat',
      })
      return reply.send(success({ rebound: true }))
    },
  )

  // POST /auth/bind-user — 绑定/更新用户信息(前端 bindUser)
  // 入参:nickname / phone / avatar / openId;nickname→users.nickname,openId→userThirdPartyAccounts
  server.post('/auth/bind-user', { bodyLimit: 1024 * 16 }, async (request, reply) => {
    await authenticate(request)
    const userId = request.userId!
    const body = (request.body ?? {}) as {
      nickname?: string
      phone?: string
      avatar?: string
      openId?: string
    }

    const updateData: { nickname?: string; phone?: string; avatar?: string } = {}
    if (body.nickname) updateData.nickname = body.nickname
    // 2026-10-31 安全强化第 10 批 R10：**手机号不得由本端点改写**。
    //
    // 此前 `if (body.phone) updateData.phone = body.phone` 直落 `updateUser` —— 无验证码、
    // 无唯一性预检。任取一个有效会话（被盗 access token / cookie，或经上面刚修的 2FA
    // 旁路拿到的会话）把手机号改成攻击者的号，之后 `/auth/send-code` + `/auth/reset-password`
    // 全部改道攻击者手机，受害者连"改密码踢掉对方"都做不到（短信登录同样走新号）
    // —— 这是持久化接管，比一次性会话劫持严重得多。
    //
    // 唯一合法通道是 `/auth/change-phone/confirm`（要求新号 6 位短信码 + 号码未被占用
    // 预检 + 成功后给用户发安全通知短信）。这里明确拒绝并给出出路，不静默丢弃
    // （静默丢弃会让调用方以为改成功）。
    if (body.phone) {
      return reply
        .status(400)
        .send(
          error(
            400,
            '手机号不能通过此接口修改。请先向新号码发送验证码，再调用 POST /auth/change-phone/confirm（需要 code）。',
          ),
        )
    }
    if (body.avatar) updateData.avatar = body.avatar

    if (Object.keys(updateData).length === 0 && !body.openId) {
      return reply.send(success({ bound: true, userId, message: '无更新字段' }))
    }

    if (Object.keys(updateData).length > 0) {
      await updateUser(userId, updateData)
    }

    if (body.openId) {
      const existing = await findThirdPartyAccount('wechat', body.openId)
      if (existing && existing.userId !== userId) {
        return reply.status(409).send(error(409, '该微信已绑定其他账号'))
      }
      if (!existing) {
        await createThirdPartyBinding({
          userId,
          openId: body.openId,
          platform: 'wechat',
        })
      }
    }

    return reply.send(success({ bound: true, userId, updated: Object.keys(updateData) }))
  })

  // 企业微信扫码登录 — code 换 session → 查 binding → 查/建用户 → 颁发 JWT
  server.get('/auth/login/enterprise/pc/wxCode', async (request, reply) => {
    const { code } = codeQuery.parse(request.query)
    let resolved: Awaited<ReturnType<typeof resolveLoginCredentials>> | null = null
    try {
      resolved = await resolveLoginCredentials(request, 'wecom')
    } catch (err) {
      if (!(err instanceof TenantPlatformAppError && isWecomSuiteConfigured())) {
        return sendLoginCredentialError(reply, err)
      }
    }
    const wecomCreds: WecomAppCredentials | undefined = resolved
      ? {
          corpId: resolved.creds.appId,
          secret: resolved.creds.appSecret,
          agentId: resolved.creds.extra.agent_id,
        }
      : undefined
    if (!wecomCreds && !isWecomSuiteConfigured())
      return thirdPartyUnavailable(reply, '企业微信', [
        'WECOM_CORP_ID/WECOM_SECRET/WECOM_AGENT_ID',
        '或套件三件套 WECOM_SECRET+WECOM_SUITE_ID+WECOM_SUITE_TICKET',
      ])
    try {
      const session = wecomCreds
        ? await wecomPcCode2session(code, wecomCreds)
        : await wecomCode2session(code)
      // F-271:绑定键必须带租户(corpId)。suite 模式下 open_userid 只在**本企业内**唯一,
      // 只按 open_userid 查绑定 ⇒ B 企业同值用户可登入 A 企业的本地账号。
      // 租户判据(含白名单/空值拒绝)单源在 services/oauth-providers.resolveWecomTenant。
      // 租户级自建应用额外传 expectedCorpId:只认该租户自己的 corpId。
      const tenantId = resolveWecomTenant(session.corpId, wecomCreds?.corpId)
      if (!tenantId) {
        request.log.warn(
          { corpId: session.corpId, mode: wecomCreds ? 'self-built' : 'suite' },
          '企微登录租户校验失败 ⇒ 拒绝签发会话',
        )
        return reply.status(403).send(error(403, '企业微信租户校验失败'))
      }
      let binding = await findThirdPartyAccount('enterpriseWechat', session.openUserId, tenantId)
      if (!binding && wecomCreds && !resolved?.tenantId) {
        // 单租户部署:把 tenant_id='' 的存量绑定改判为当前 corpId 后再查。
        // 多租户租户级凭据不走这一步(否则 A 企业的老行会被 B 企业抢走)。
        await adoptLegacyTenantBinding('enterpriseWechat', session.openUserId, tenantId)
        binding = await findThirdPartyAccount('enterpriseWechat', session.openUserId, tenantId)
      }
      if (!binding) {
        return reply.send(
          success({
            needPhone: true,
            openId: session.openUserId,
            unionId: session.openUserId,
            nick: `企微用户${session.userId.slice(-4)}`,
            // 绑定侧要把它落进 user_third_party_accounts.tenant_id,否则下一次登录查不到自己
            corpId: tenantId,
          }),
        )
      }
      const user = await findUserById(binding.userId)
      if (!user) return reply.status(404).send(error(404, '用户不存在'))
      if (user.status !== 1) return reply.status(403).send(error(403, '账号已被禁用'))
      // 2026-10-31 安全强化第 10 批 R10：第二因子闸（单源）。此前本支路直接发 token，
      // 已开 TOTP 的账号可被 IdP 会话/短信码失窃完全绕过 2FA。
      const twoFactorReply = await twoFactorLoginGate(user, request, reply)
      if (twoFactorReply) return twoFactorReply

      const gate = await gateLoginIpWhitelist(request, reply, user.id)
      if (!gate.allowed) return gate.reply
      const { accessToken, refreshToken, expiresIn, refreshExpiresIn } = await buildTokenPair(
        user,
        reply,
      )
      return reply.send(
        success({
          accessToken,
          refreshToken,
          expiresIn,
          refreshExpiresIn,
          user: {
            id: user.id,
            phone: user.phone ?? undefined,
            email: user.email ?? undefined,
            username: user.username ?? undefined,
            nickname: user.nickname ?? undefined,
            avatar: user.avatar ?? undefined,
            bio: user.bio ?? undefined,
            gender: user.gender,
            birthday: user.birthday ?? undefined,
            familyId: user.familyId ?? undefined,
            roleId: user.roleId ?? 0,
            status: user.status,
            isVip: user.isVip,
            level: user.level,
            inviteCode: user.inviteCode ?? undefined,
            parentId: user.parentId ?? undefined,
            createdAt: user.createdAt?.toISOString() ?? undefined,
            updatedAt: user.updatedAt?.toISOString() ?? undefined,
          },
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '企微登录失败'))
    }
  })

  // 钉钉扫码登录 — 授权 URL
  server.get('/auth/dingtalk/auth-url', async (request, reply) => {
    let creds: Awaited<ReturnType<typeof resolveTenantPlatformCredentials>>
    try {
      creds = (await resolveLoginCredentials(request, 'dingtalk')).creds
    } catch (err) {
      return sendLoginCredentialError(reply, err)
    }
    const state = generateState()
    const authUrl = buildDingtalkAuthUrl(state, {
      appKey: creds.appId,
      appSecret: creds.appSecret,
      redirectUri: creds.extra.redirect_uri ?? '',
    })
    return reply.send(success({ authUrl, state }))
  })

  // 钉钉扫码登录 — code 换用户信息 → 查/建用户 → 颁发 JWT
  server.get('/auth/dingtalk/login', async (request, reply) => {
    const { code } = codeQuery.parse(request.query)
    let creds: Awaited<ReturnType<typeof resolveTenantPlatformCredentials>>
    try {
      creds = (await resolveLoginCredentials(request, 'dingtalk')).creds
    } catch (err) {
      return sendLoginCredentialError(reply, err)
    }
    // 一次性 code 用错/过期是扫码流程里的**常规事件**(用户在手机上多等了一会儿),
    // 旧写法让它一路冒成 500「服务器错误」⇒ 前端与客服都无从判断该重试还是该报修。
    let dingtalkToken: string
    let info: Awaited<ReturnType<typeof getDingtalkUserInfo>>
    try {
      dingtalkToken = await exchangeDingtalkCode(code, {
        appKey: creds.appId,
        appSecret: creds.appSecret,
        redirectUri: creds.extra.redirect_uri ?? '',
      })
      info = await getDingtalkUserInfo(dingtalkToken)
    } catch (e) {
      request.log.warn(
        { err: (e as Error).message },
        '钉钉换码失败(一次性 code 过期/已用/凭据不对)',
      )
      return reply.status(401).send(vendorCodeRejected('钉钉'))
    }
    const binding = await findThirdPartyAccount('dingtalk', info.openId)
    if (!binding) {
      return reply.send(
        success({
          needPhone: true,
          openId: info.openId,
          unionId: info.unionId,
          nick: info.nick,
          avatar: info.avatarUrl,
        }),
      )
    }
    const user = await findUserById(binding.userId)
    if (!user) return reply.status(404).send(error(404, '用户不存在'))
    if (user.status !== 1) return reply.status(403).send(error(403, '账号已被禁用'))
    // F-126 ③:内置管理员不认第三方登录(含历史绑定),同一路径封死提权入口。
    if (user.isSystemAdmin) {
      return reply.status(403).send(error(403, '系统内置管理员不支持第三方账号登录'))
    }
    // 2026-10-31 安全强化第 10 批 R10：第二因子闸（单源）。此前本支路直接发 token，
    // 已开 TOTP 的账号可被 IdP 会话/短信码失窃完全绕过 2FA。
    const twoFactorReply = await twoFactorLoginGate(user, request, reply)
    if (twoFactorReply) return twoFactorReply

    const gate = await gateLoginIpWhitelist(request, reply, user.id)
    if (!gate.allowed) return gate.reply
    const { accessToken, refreshToken, expiresIn, refreshExpiresIn } = await buildTokenPair(
      user,
      reply,
    )
    return reply.send(
      success({
        accessToken,
        refreshToken,
        expiresIn,
        refreshExpiresIn,
        user: {
          id: user.id,
          phone: user.phone ?? undefined,
          email: user.email ?? undefined,
          username: user.username ?? undefined,
          nickname: user.nickname ?? undefined,
          avatar: user.avatar ?? undefined,
          bio: user.bio ?? undefined,
          gender: user.gender,
          birthday: user.birthday ?? undefined,
          familyId: user.familyId ?? undefined,
          roleId: user.roleId ?? 0,
          status: user.status,
          isVip: user.isVip,
          level: user.level,
          inviteCode: user.inviteCode ?? undefined,
          parentId: user.parentId ?? undefined,
          createdAt: user.createdAt?.toISOString() ?? undefined,
          updatedAt: user.updatedAt?.toISOString() ?? undefined,
        },
      }),
    )
  })

  // 图形验证码
  server.get('/auth/captcha', async (_request, reply) => {
    const captchaKey = generateCaptchaKey()
    const code = generateCaptchaCode()
    const img = generateCaptchaImage(code)
    await saveCaptcha(captchaKey, code)
    return reply.send(success({ captchaKey, img }))
  })

  server.post(
    '/auth/captcha/verify',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const parsed = captchaVerifySchema.safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const stored = await findCaptcha(parsed.data.captchaKey)
      if (!stored) return reply.status(400).send(error(400, '验证码不存在或已过期'))
      const ok = verifyCaptcha(stored.code, parsed.data.code)
      await deleteCaptcha(parsed.data.captchaKey)
      if (!ok) return reply.status(400).send(error(400, '验证码错误'))
      return reply.send(success({ verified: true }))
    },
  )

  // SMS
  server.post(
    '/auth/sms/code',
    {
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const parsed = smsCodeSchema.safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const result = await sendSmsCode(
        parsed.data.phone,
        undefined,
        extractSmsSendGuard(request.headers, request.ip),
      )
      if (!result.success) {
        // 限速 → 429;云侧没发出去 → 502。两者不能同形:把欠费读成"慢点再试"没人会去查账户。
        const status = result.failure === 'delivery_failed' ? 502 : 429
        return reply.status(status).send(error(status, result.msg))
      }
      return reply.send(success({ sent: true }))
    },
  )

  // SMS Proxy — 独立短信代理端点（解决旧前端 CORS 直连问题）
  // P0 安全修复(2026-08-02):公开短信端点无限流可被刷短信轰炸,1 次/分钟/IP。
  server.post(
    '/sms-proxy/send',
    { config: { rateLimit: { max: 1, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = smsCodeSchema.safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const result = await sendSmsCode(
        parsed.data.phone,
        undefined,
        extractSmsSendGuard(request.headers, request.ip),
      )
      if (!result.success) {
        // 限速 → 429;云侧没发出去 → 502。两者不能同形:把欠费读成"慢点再试"没人会去查账户。
        const status = result.failure === 'delivery_failed' ? 502 : 429
        return reply.status(status).send(error(status, result.msg))
      }
      return reply.send(success({ sent: true }))
    },
  )

  /**
   * 校验短信验证码。
   * @body { phone: string, code: string }
   * @returns { valid: boolean } 验证通过返回 true，否则 false（验证码一次性使用）
   */
  server.post(
    '/sms-proxy/verify',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = smsVerifySchema.safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const { verifyCode } = await import('../utils/code-store.js')
      const valid = await verifyCode(parsed.data.phone, parsed.data.code)
      if (!valid) return reply.status(400).send(error(400, '验证码错误或已过期'))
      return reply.send(success({ valid: true }))
    },
  )

  /**
   * 短信验证码注册新用户。
   * @body { phone: string, code: string, password: string, nickname?: string }
   * @returns 创建的用户信息（不含密码哈希）
   */
  server.post(
    '/sms-proxy/register',
    {
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const parsed = smsRegisterSchema.safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const { phone, code, password, nickname } = parsed.data
      const { verifyCode } = await import('../utils/code-store.js')
      if (!(await verifyCode(phone, code))) {
        return reply.status(400).send(error(400, '验证码错误或已过期'))
      }
      if (await checkPhoneExists(phone)) {
        return reply.status(409).send(error(409, '该手机号已注册'))
      }
      const user = await createUser({
        phone,
        passwordHash: await hashPassword(password),
        nickname: nickname ?? `用户${phone.slice(-4)}`,
        roleId: 0,
        status: 1,
      })
      // business_funnel_total{stage="register"}:短信代注册端点。
      server.recordFunnel('register')
      return reply.status(201).send(
        success({
          id: user.id,
          phone: user.phone,
          nickname: user.nickname,
        }),
      )
    },
  )

  /**
   * 获取短信服务配置信息（不含密钥）。
   * @returns { configured, provider, apiBaseUrlSet }
   */
  server.get('/sms-proxy/config', async (_request, reply) => {
    const provider =
      process.env.ALI_SMS_ACCESS_KEY_ID && process.env.ALI_SMS_ACCESS_KEY_SECRET
        ? 'aliyun'
        : process.env.SMS_API_BASE_URL
          ? 'proxy'
          : 'dev'
    return reply.send(
      success({
        configured: isSmsConfigured(),
        provider,
        apiBaseUrlSet: Boolean(process.env.SMS_API_BASE_URL),
      }),
    )
  })

  // OAuth2 授权
  server.get('/auth/oauth/authorize', async (request, reply) => {
    await authenticate(request)
    const { client_id, redirect_uri, state, scope, code_challenge, code_challenge_method } = z
      .object({
        client_id: z.string(),
        redirect_uri: z.string(),
        state: z.string(),
        scope: z.string().optional(),
        code_challenge: z.string().optional(),
        code_challenge_method: z.string().optional(),
      })
      .parse(request.query)
    if (!state) return reply.status(400).send(error(400, 'state 不能为空'))
    const app = await findOAuthAppByClientId(client_id)
    if (!app || app.isActive !== 1) return reply.status(404).send(error(404, '应用不存在或已禁用'))
    const redirectUris = (app.redirectUris as string[]) ?? []
    if (!redirectUris.includes(redirect_uri))
      return reply.status(400).send(error(400, 'redirect_uri 不在白名单'))
    // O7 加固(2026-09-21):requested scope ⊆ app.scopes;PKCE 形状 + 公开/现代客户端强制
    const { granted, rejected } = resolveGrantedScopes(scope, (app.scopes as string[]) ?? [])
    if (rejected.length > 0)
      return reply.status(400).send(error(400, `scope 未被该应用授权: ${rejected.join(' ')}`))
    const pkceError = precheckAuthorizePkce({
      codeChallenge: code_challenge,
      codeChallengeMethod: code_challenge_method,
      app,
      publicClient: isPublicClientApp(app),
    })
    if (pkceError) return reply.status(400).send(error(400, pkceError))
    const code = generateAuthCode()
    await createOAuthSession({
      code,
      clientId: client_id,
      userId: request.userId!,
      state,
      scope: scope ?? (granted.length > 0 ? granted.join(' ') : undefined),
      codeChallenge: code_challenge,
      codeChallengeMethod: code_challenge_method,
    })
    await createAuditLog({
      event: 'authorize',
      clientId: client_id,
      userId: request.userId!,
      status: 'success',
    })
    const sep = redirect_uri.includes('?') ? '&' : '?'
    return reply.send(
      success({ code, state, redirect_uri: `${redirect_uri}${sep}code=${code}&state=${state}` }),
    )
  })

  server.post(
    '/auth/oauth/token',
    {
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const parsed = z
        .object({
          code: z.string(),
          client_id: z.string(),
          // 公开客户端(PKCE-only)不带 secret:O7 起允许缺省
          client_secret: z.string().optional(),
          state: z.string().optional(),
          code_verifier: z.string().optional(),
          redirect_uri: z.string().optional(),
        })
        .safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const { code, client_id, client_secret, state, code_verifier, redirect_uri } = parsed.data
      // O7 安全修复(2026-09-21):此端点历史上只比 client_secret + code/state,
      // 完全不校验 authorize 时存进 oauth_sessions.codeChallenge 的 PKCE challenge
      // —— 授权码被注入后,攻击者只要再掌握 client 凭证即可换 token。现统一走
      // authenticateOAuthClient + gatePkceForSession(与根级 /oauth/token 同一真相源)。
      const client = await authenticateOAuthClient(request, {
        client_id,
        client_secret,
      })
      if (!client.ok)
        return reply.status(client.status).send(error(client.status, client.description))
      const session = await findSessionByCode(code)
      if (!session || session.isUsed || session.expiresAt < new Date()) {
        return reply.status(400).send(error(400, '授权码无效或已过期'))
      }
      if (session.clientId !== client_id)
        return reply.status(400).send(error(400, '授权码与 client_id 不匹配'))
      if (state && session.state !== state)
        return reply.status(400).send(error(400, 'state 不匹配'))
      if (redirect_uri) {
        // oauth_sessions 未落 redirect_uri 列,故只能退化为"仍在该 app 白名单内"的校验
        // (补齐为严格一致需要加列,SQL 见 O7 交付说明)。
        const uris = (client.app.redirectUris as string[]) ?? []
        if (!uris.includes(redirect_uri))
          return reply.status(400).send(error(400, 'redirect_uri 与授权时不一致'))
      }
      const pkce = gatePkceForSession({
        session: {
          codeChallenge: session.codeChallenge ?? null,
          codeChallengeMethod: session.codeChallengeMethod ?? null,
        },
        codeVerifier: code_verifier,
        app: client.app,
        publicClient: client.publicClient,
      })
      if (!pkce.ok) return reply.status(pkce.status).send(error(pkce.status, pkce.description))
      if (!(await markSessionUsed(code))) {
        return reply.status(400).send(error(400, '授权码无效或已被使用'))
      }
      const user = await findUserById(session.userId)
      if (!user) return reply.status(404).send(error(404, '用户不存在'))
      // @token-issue-exempt: oauth-code-exchange: session 由 /auth/oauth/authorize 的已认证会话创建
      const { accessToken, refreshToken, expiresIn } = await buildTokenPair(user, reply)
      await createAuditLog({
        event: 'token',
        clientId: client_id,
        userId: user.id,
        status: 'success',
      })
      return reply.send(
        success({
          access_token: accessToken,
          refresh_token: refreshToken,
          token_type: 'Bearer',
          expires_in: expiresIn,
          scope: session.scope ?? undefined,
        }),
      )
    },
  )

  /**
   * POST /auth/oauth/client-credentials — M2M(RFC 6749 §4.4)在 /api 前缀下的别名端点。
   * 标准发现链路走根级 `POST /oauth/token`(grant_type=client_credentials);
   * 本别名仅供存量 /api 内部调用方使用,响应沿用项目 `{code,message,data}` 形状。
   */
  server.post(
    '/auth/oauth/client-credentials',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = z
        .object({
          client_id: z.string().min(1),
          client_secret: z.string().min(1),
          scope: z.string().optional(),
        })
        .safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const client = await authenticateOAuthClient(request, parsed.data)
      if (!client.ok)
        return reply.status(client.status).send(error(client.status, client.description))
      const mint = await mintClientCredentialsToken(client.app, parsed.data.scope)
      if (!mint.ok) return reply.status(mint.status).send(error(mint.status, mint.description))
      return reply.send(
        success({
          access_token: mint.accessToken,
          token_type: 'Bearer',
          expires_in: mint.expiresIn,
          scope: mint.scope,
        }),
      )
    },
  )

  // OAuth2 应用管理
  server.post('/auth/oauth/apps/create', async (request, reply) => {
    await authenticate(request)
    const parsed = oauthAppCreateSchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const clientId = generateClientId()
    const clientSecret = generateClientSecret()
    const app = await createOAuthApp({
      clientId,
      clientSecret,
      name: parsed.data.name,
      description: parsed.data.description,
      redirectUris: parsed.data.redirectUris,
      scopes: parsed.data.scopes,
      icon: parsed.data.icon,
      ownerUuid: request.userId!,
    })
    return reply.send(success(app))
  })

  server.get('/auth/oauth/apps/list', async (request, reply) => {
    await authenticate(request)
    const { page, limit } = pageLimitQuery.parse(request.query)
    const result = await listOAuthApps(request.userId!, page, limit)
    return reply.send(success(result))
  })

  // O13c(2026-09-23):自助删除三闸 —— 参数先行校验 + 存在性 + 所有权。
  //此前直调 deleteOAuthApp:跨 owner / 不存在的 clientId 都恒返 200 fail-open
  //（谎报 deleted:true,实际 0 行变更);且 .parse 抛 ZodError 要依赖全局
  // errorHandler 才变 400,语义不自洽。现与 agents.ts 同族端点同口径:
  // 不存在 → 404,非 owner → 403。owner_uuid 为 NULL 的 DCR 应用走
  // RFC 7592 DELETE /oauth/register/:clientId(客户端凭证),本面一律 403。
  server.delete('/auth/oauth/apps/:clientId', async (request, reply) => {
    await authenticate(request)
    const paramParsed = z.object({ clientId: z.string().min(1).max(100) }).safeParse(request.params)
    if (!paramParsed.success) {
      return reply.status(400).send(error(400, paramParsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { clientId } = paramParsed.data
    const existing = await findOAuthAppByClientId(clientId)
    if (!existing) return reply.status(404).send(error(404, 'OAuth 应用不存在'))
    if (existing.ownerUuid !== request.userId) {
      return reply.status(403).send(error(403, '无权删除此应用'))
    }
    const removedIds = await deleteOAuthApp(clientId, request.userId!)
    return reply.send(success({ deleted: removedIds.length > 0, clientId }))
  })

  // 已授权应用
  server.get('/auth/oauth/my-authorized', async (request, reply) => {
    await authenticate(request)
    const sessions = await listUserSessions(request.userId!)
    return reply.send(success({ items: sessions }))
  })

  server.delete('/auth/oauth/my-authorized/:sessionId', async (request, reply) => {
    await authenticate(request)
    const { sessionId } = z.object({ sessionId: z.string() }).parse(request.params)
    // deleted 由库侧 RETURNING 派生,不是代码常量(2026-09-27);
    // 同批把属主一并交给 SQL 层 —— 别人的 sessionId 在这里是"0 命中 ⇒ deleted:false",
    // 不再是"删掉了别人的授权 ⇒ deleted:true"。
    const removed = await deleteSession(sessionId, request.userId!)
    return reply.send(success({ deleted: removed.length > 0 }))
  })

  // Scope 元数据
  server.get('/auth/oauth/scope-meta', async (_request, reply) => {
    const scopes = await listActiveScopeMeta()
    return reply.send(success({ items: scopes }))
  })

  // 第三方绑定
  server.get('/auth/bindings', async (request, reply) => {
    await authenticate(request)
    const bindings = await listUserBindings(request.userId!)
    return reply.send(success({ items: bindings }))
  })

  server.delete('/auth/bindings/:id', async (request, reply) => {
    await authenticate(request)
    const { id } = z.object({ id: z.string() }).parse(request.params)
    // deleted 由库侧 RETURNING 派生(2026-09-27):removeBinding 的 where 带 userId 归属过滤,
    // 解绑别人的行在旧形态下也回 true。
    const removed = await removeBinding(id, request.userId!)
    return reply.send(success({ deleted: removed.length > 0 }))
  })

  server.post('/auth/bindings/remove', async (request, reply) => {
    await authenticate(request)
    const parsed = bindingRemoveSchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    if (parsed.data.uuid !== request.userId) {
      return reply.status(403).send(error(403, '无权操作此绑定'))
    }
    // removed 由库侧 RETURNING 派生(2026-09-27):旧形态写链返回 void,常量 true 冒充解绑成功。
    const removed = await removeBindingByPlatform(parsed.data.uuid, parsed.data.platform)
    return reply.send(success({ removed: removed.length > 0 }))
  })

  // 发起「当前登录用户绑定新第三方账号」:返回厂商授权地址(含签名 state)。
  // state 同时记录发起用户、平台与客户端类型(web/mobile-rn),回调完成时逐项核对。
  server.post('/auth/bindings/oauth/start', async (request, reply) => {
    await authenticate(request)
    const parsed = z
      .object({
        platform: z.enum(BIND_OAUTH_PLATFORMS),
        client: z.enum(['web', 'mobile-rn']).optional().default('web'),
        origin: z.string().optional(),
      })
      .safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { platform, client } = parsed.data
    const origin = resolveBindClientOrigin(parsed.data.origin)
    if (!origin) return reply.status(400).send(error(400, '回调来源不在允许列表中'))

    const state = signBindOAuthState(request.userId!, platform, client)
    let authUrl: string
    if (platform === 'google') {
      if (!isGoogleConfigured()) {
        return thirdPartyUnavailable(reply, 'Google OAuth', ['GOOGLE_APP_ID', 'GOOGLE_SECRET'])
      }
      const redirectUri = (process.env.GOOGLE_PC_REDIRECT_URI ?? '').trim()
      if (!redirectUri) {
        return thirdPartyUnavailable(reply, 'Google OAuth', ['GOOGLE_PC_REDIRECT_URI'])
      }
      // Google 换 token 要求 redirect_uri 与发起授权逐字符一致 ⇒ 不追加 redirect 参数,
      // 回 App 由回调页读取 state 里的 client 标记后跳 ihui:// 深链。
      const u = new URL('https://accounts.google.com/o/oauth2/v2/auth')
      u.searchParams.set('client_id', process.env.GOOGLE_APP_ID ?? '')
      u.searchParams.set('redirect_uri', redirectUri)
      u.searchParams.set('response_type', 'code')
      u.searchParams.set('scope', 'openid email profile')
      u.searchParams.set('access_type', 'online')
      u.searchParams.set('prompt', 'select_account')
      u.searchParams.set('state', state)
      authUrl = u.toString()
    } else if (platform === 'github') {
      const ghClientId = process.env.GITHUB_CLIENT_ID
      const ghSecret = process.env.GITHUB_CLIENT_SECRET
      if (!ghClientId || !ghSecret) {
        return thirdPartyUnavailable(reply, 'GitHub OAuth', [
          'GITHUB_CLIENT_ID',
          'GITHUB_CLIENT_SECRET',
        ])
      }
      const base =
        (process.env.GITHUB_REDIRECT_URI ?? '').trim() || `${origin}/callback?platform=github`
      const redirectUri = client === 'mobile-rn' ? withMobileOAuthRedirect(base) : base
      const u = new URL('https://github.com/login/oauth/authorize')
      u.searchParams.set('client_id', ghClientId)
      u.searchParams.set('redirect_uri', redirectUri)
      u.searchParams.set('response_type', 'code')
      u.searchParams.set('scope', 'read:user user:email')
      u.searchParams.set('state', state)
      authUrl = u.toString()
    } else {
      let creds: Awaited<ReturnType<typeof resolveLoginCredentials>>['creds']
      try {
        creds = (await resolveLoginCredentials(request, 'wechat')).creds
      } catch (err) {
        return sendLoginCredentialError(reply, err)
      }
      const base = (creds.extra.redirect_uri ?? '').trim() || `${origin}/callback?platform=wechat`
      const redirectUri = client === 'mobile-rn' ? withMobileOAuthRedirect(base) : base
      const u = new URL('https://open.weixin.qq.com/connect/qrconnect')
      u.searchParams.set('appid', creds.appId)
      u.searchParams.set('redirect_uri', redirectUri)
      u.searchParams.set('response_type', 'code')
      u.searchParams.set('scope', 'snsapi_login')
      u.searchParams.set('state', state)
      authUrl = `${u.toString()}#wechat_redirect`
    }
    return reply.send(success({ authUrl, state }))
  })

  // 完成绑定:校验签名 state 与当前登录用户/平台一致,再用一次性 code 换第三方身份并落绑定。
  // 第三方账号已属于其他用户时返回 409;已属于当前用户时幂等返回成功。
  server.post('/auth/bindings/oauth/complete', async (request, reply) => {
    await authenticate(request)
    const parsed = z
      .object({
        platform: z.enum(BIND_OAUTH_PLATFORMS),
        code: z.string().min(1),
        state: z.string().min(1),
      })
      .safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { platform, code, state } = parsed.data
    const payload = verifyBindOAuthState(state)
    if (!payload) {
      return reply.status(400).send(error(400, '授权状态无效或已过期，请重新发起绑定'))
    }
    if (payload.u !== request.userId) {
      return reply.status(403).send(error(403, '授权用户与当前登录账号不一致'))
    }
    if (payload.p !== platform) {
      return reply.status(400).send(error(400, '授权平台与发起时不一致'))
    }
    let identity: BindIdentityOutcome
    try {
      identity = await exchangeBindIdentity(platform, code, request)
    } catch (e) {
      return reply
        .status(500)
        .send(
          error(
            500,
            `${platform} 绑定失败: ${e instanceof Error ? toUserFriendlyMessage(e) : String(e)}`,
          ),
        )
    }
    if (!identity.ok) {
      return reply.status(identity.status).send(error(identity.status, identity.message))
    }
    const existing = await findThirdPartyAccount(platform, identity.openId)
    if (existing) {
      if (existing.userId !== request.userId) {
        return reply.status(409).send(error(409, '该第三方账号已绑定其他账号，请先解绑后再试'))
      }
      return reply.send(success({ bound: true, alreadyBound: true, platform }))
    }
    await createThirdPartyBinding({
      userId: request.userId!,
      openId: identity.openId,
      unionId: identity.unionId,
      platform,
    })
    return reply.send(success({ bound: true, alreadyBound: false, platform }))
  })

  // 用户 SK
  server.post('/auth/user-sk/create', async (request, reply) => {
    await authenticate(request)
    const key = generateUserSk()
    const sk = await createUserSk(request.userId!, key)
    return reply.send(success(sk))
  })

  server.get('/auth/user-sk/list', async (request, reply) => {
    await authenticate(request)
    const { page, limit } = pageLimitQuery.parse(request.query)
    const result = await listUserSk(request.userId!, page, limit)
    return reply.send(success(result))
  })

  server.put('/auth/user-sk/:skId', async (request, reply) => {
    await authenticate(request)
    const { skId } = skIdParam.parse(request.params)
    const { status } = z.object({ status: z.number() }).parse(request.body)
    const rows = await updateUserSk(skId, request.userId!, status)
    return reply.send(success({ updated: rows.length > 0 }))
  })

  server.delete('/auth/user-sk/:skId', async (request, reply) => {
    await authenticate(request)
    const { skId } = skIdParam.parse(request.params)
    // deleted 由库侧 RETURNING 派生(2026-09-27):deleteUserSk 的 where 带 userId 归属过滤。
    const removed = await deleteUserSk(skId, request.userId!)
    return reply.send(success({ deleted: removed.length > 0 }))
  })

  // 注：实名认证端点已迁移到独立路由文件 auth-identity.ts（M-67）

  // ============================================================================
  // OAuth 核心端点（迁移自 agent_zhs_py oauth_auth.py，共 20 端点）
  // 已有: GET /auth/oauth/authorize（授权页面）、POST /auth/oauth/token（令牌交换）
  // 以下补齐缺失的 18 个端点
  // ============================================================================

  // --- 设备码流程（device_code → user_code → 授权 → token）---
  // 设备码映射存储（内存,带 TTL。单实例足够；多实例可改 Redis）
  const DEVICE_CODE_TTL_MS = 15 * 60 * 1000
  const deviceCodeStore = new Map<
    string,
    {
      userCode: string
      clientId: string
      userId: string | null
      expiresAt: number
    }
  >()

  const oauthDeviceSchema = z.object({
    client_id: z.string().min(1),
    client_secret: z.string().optional(),
    scope: z.string().optional(),
  })

  // POST /oauth/device — 设备码授权
  server.post('/oauth/device', async (request, reply) => {
    const parsed = oauthDeviceSchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const app = await findOAuthAppByClientId(parsed.data.client_id)
    if (!app || app.isActive !== 1) return reply.status(404).send(error(404, '应用不存在或已禁用'))
    const deviceCode = randomBytes(16).toString('hex')
    // 2026-07-21 安全审计加固:用 CSPRNG 替换 Math.random 生成设备授权 userCode,
    // userCode 可预测 -> 攻击者可劫持 OAuth 设备授权流程
    const userCode = generateShortCode(6)
    // 摊销清理过期条目:此前过期码**只在被轮询到那一次**才删,弃用的设备授权会永久驻留
    // (这个 Map 没有上限,而创建入口每次请求都 set 一条)。刻意不加定时器 —— 定时器要
    // 管测试生命周期与多实例重复清扫,收益不值;每次新建前扫一遍把上界收敛到"TTL 窗口内
    // 且有人来创建过"。
    const nowMs = Date.now()
    for (const [staleCode, staleEntry] of deviceCodeStore) {
      if (nowMs > staleEntry.expiresAt) deviceCodeStore.delete(staleCode)
    }
    deviceCodeStore.set(deviceCode, {
      userCode,
      clientId: parsed.data.client_id,
      userId: null,
      expiresAt: Date.now() + DEVICE_CODE_TTL_MS,
    })
    return reply.send(
      success({
        device_code: deviceCode,
        user_code: userCode,
        verification_uri: '/oauth/sms-login',
        expires_in: DEVICE_CODE_TTL_MS / 1000,
        interval: 5,
      }),
    )
  })

  const oauthDeviceTokenSchema = z.object({
    device_code: z.string().min(1),
    client_id: z.string().min(1),
  })

  // POST /oauth/device/token — 设备码换 token（轮询）
  server.post('/oauth/device/token', async (request, reply) => {
    const parsed = oauthDeviceTokenSchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const entry = deviceCodeStore.get(parsed.data.device_code)
    if (!entry) return reply.status(400).send(error(400, 'device_code 无效'))
    if (Date.now() > entry.expiresAt) {
      deviceCodeStore.delete(parsed.data.device_code)
      return reply.status(400).send(error(400, 'device_code 已过期'))
    }
    // RFC 8628 §3.4:换 token 的这一侧必须证明是**发起那条流程的同一个 client**。
    // schema 一直强制 body.client_id 存在,但此前从不与 entry.clientId 比对 —— 于是任何
    // 拿到别人 device_code 的客户端都能换走那条流程的 token:device_code 是"把手",不是"身份"。
    // 回包与"device_code 不存在"**刻意同形同码**,并顺手作废该码 —— 否则这个端点就成了
    // device_code 的存在性预言机(区分"没有"与"不是你的"等于免费给攻击者回表)。
    if (entry.clientId !== parsed.data.client_id) {
      deviceCodeStore.delete(parsed.data.device_code)
      return reply.status(400).send(error(400, 'device_code 无效'))
    }
    if (!entry.userId) return reply.status(428).send(error(428, 'authorization_pending'))
    const user = await findUserById(entry.userId)
    if (!user) return reply.status(404).send(error(404, '用户不存在'))
    deviceCodeStore.delete(parsed.data.device_code)
    // @token-issue-exempt: oauth-device-token: device flow 的用户确认发生在已认证浏览器会话
    const { accessToken, refreshToken, expiresIn } = await buildTokenPair(user, reply)
    await createAuditLog({
      event: 'device_token',
      clientId: entry.clientId,
      userId: user.id,
      status: 'success',
    })
    return reply.send(
      success({
        access_token: accessToken,
        refresh_token: refreshToken,
        token_type: 'Bearer',
        expires_in: expiresIn,
      }),
    )
  })

  const oauthRefreshSchema = z.object({
    refresh_token: z.string().min(1),
    client_id: z.string().optional(),
  })

  // POST /oauth/device/refresh — 刷新设备 token（O7:统一走 family 重用检测）
  server.post('/oauth/device/refresh', async (request, reply) => {
    const parsed = oauthRefreshSchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const result = await rotateRefreshTokenFlow(parsed.data.refresh_token)
    if (!result.ok)
      return reply
        .status(result.status)
        .send(error(result.status, result.message, result.errorCode))
    await createAuditLog({ event: 'device_refresh', userId: result.userId, status: 'success' })
    return reply.send(
      success({
        access_token: result.tokens.accessToken,
        refresh_token: result.tokens.refreshToken,
        token_type: 'Bearer',
        expires_in: result.tokens.expiresIn,
      }),
    )
  })

  // --- Web 授权流程（POST 版本，与已有 GET /auth/oauth/authorize 互补）---

  const oauthWebAuthorizeSchema = z.object({
    client_id: z.string().min(1),
    redirect_uri: z.url(),
    state: z.string().min(1),
    scope: z.string().optional(),
    code_challenge: z.string().optional(),
    code_challenge_method: z.string().optional(),
  })

  // POST /oauth/web/authorize — Web 授权
  server.post('/oauth/web/authorize', async (request, reply) => {
    await authenticate(request)
    const parsed = oauthWebAuthorizeSchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const app = await findOAuthAppByClientId(parsed.data.client_id)
    if (!app || app.isActive !== 1) return reply.status(404).send(error(404, '应用不存在或已禁用'))
    const redirectUris = (app.redirectUris as string[]) ?? []
    if (!redirectUris.includes(parsed.data.redirect_uri))
      return reply.status(400).send(error(400, 'redirect_uri 不在白名单'))
    // O7:与 GET /auth/oauth/authorize 同规则(scope 收敛 + PKCE 前置校验)
    const { rejected } = resolveGrantedScopes(parsed.data.scope, (app.scopes as string[]) ?? [])
    if (rejected.length > 0)
      return reply.status(400).send(error(400, `scope 未被该应用授权: ${rejected.join(' ')}`))
    const pkceError = precheckAuthorizePkce({
      codeChallenge: parsed.data.code_challenge,
      codeChallengeMethod: parsed.data.code_challenge_method,
      app,
      publicClient: isPublicClientApp(app),
    })
    if (pkceError) return reply.status(400).send(error(400, pkceError))
    const code = generateAuthCode()
    await createOAuthSession({
      code,
      clientId: parsed.data.client_id,
      userId: request.userId!,
      state: parsed.data.state,
      scope: parsed.data.scope,
      codeChallenge: parsed.data.code_challenge,
      codeChallengeMethod: parsed.data.code_challenge_method,
    })
    const sep = parsed.data.redirect_uri.includes('?') ? '&' : '?'
    return reply.send(
      success({
        code,
        state: parsed.data.state,
        redirect_uri: `${parsed.data.redirect_uri}${sep}code=${code}&state=${parsed.data.state}`,
      }),
    )
  })

  const oauthTokenExchangeSchema = z.object({
    code: z.string().min(1),
    client_id: z.string().min(1),
    client_secret: z.string().min(1).optional(),
    state: z.string().optional(),
    code_verifier: z.string().optional(),
  })

  // POST /oauth/web/token — Web 换 token
  server.post('/oauth/web/token', async (request, reply) => {
    const parsed = oauthTokenExchangeSchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const client = await authenticateOAuthClient(request, parsed.data)
    if (!client.ok)
      return reply.status(client.status).send(error(client.status, client.description))
    // F-244:授权码一次性消费必须原子(条件 UPDATE ... WHERE is_used = FALSE RETURNING)。
    // 先 SELECT 再无条件 UPDATE 的旧写法在并发下两请求都读到未使用 → 同一 code 换出两套 token。
    // 现在只有真正抢到那一行(返回非 null)才继续签发;0 行一律 400,不吞错。
    const session = await claimAuthorizationCode(parsed.data.code)
    if (!session || session.expiresAt < new Date())
      return reply.status(400).send(error(400, '授权码无效或已过期'))
    // F-57:授权码必须由签发它的那个客户端兑换(与 /auth/oauth/token 同一判据)。
    // 比的是**认证通过的应用**而不是 body.client_id —— Basic 认证头优先于 body,
    // 只比 body 会让"自有凭证 + 别人的 client_id"绕过这道闸。
    if (session.clientId !== client.app.clientId)
      return reply.status(400).send(error(400, '授权码与 client_id 不匹配'))
    const pkce = gatePkceForSession({
      session: {
        codeChallenge: session.codeChallenge ?? null,
        codeChallengeMethod: session.codeChallengeMethod ?? null,
      },
      codeVerifier: parsed.data.code_verifier,
      app: client.app,
      publicClient: client.publicClient,
    })
    if (!pkce.ok) return reply.status(pkce.status).send(error(pkce.status, pkce.description))
    const user = await findUserById(session.userId)
    if (!user) return reply.status(404).send(error(404, '用户不存在'))
    // @token-issue-exempt: oauth-web-token: 同上,凭一次性 session 换 token
    const { accessToken, refreshToken, expiresIn } = await buildTokenPair(user, reply)
    await createAuditLog({
      event: 'web_token',
      clientId: parsed.data.client_id,
      userId: user.id,
      status: 'success',
    })
    return reply.send(
      success({
        access_token: accessToken,
        refresh_token: refreshToken,
        token_type: 'Bearer',
        expires_in: expiresIn,
      }),
    )
  })

  // POST /oauth/web/refresh — 刷新 Web token（O7:统一走 family 重用检测）
  server.post('/oauth/web/refresh', async (request, reply) => {
    const parsed = oauthRefreshSchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const result = await rotateRefreshTokenFlow(parsed.data.refresh_token)
    if (!result.ok)
      return reply
        .status(result.status)
        .send(error(result.status, result.message, result.errorCode))
    return reply.send(
      success({
        access_token: result.tokens.accessToken,
        refresh_token: result.tokens.refreshToken,
        token_type: 'Bearer',
        expires_in: result.tokens.expiresIn,
      }),
    )
  })

  // --- PKCE 授权流程 ---

  const oauthPkceAuthorizeSchema = z.object({
    client_id: z.string().min(1),
    redirect_uri: z.url(),
    state: z.string().min(1),
    scope: z.string().optional(),
    code_challenge: z.string().min(1),
    code_challenge_method: z.literal('S256'),
  })

  // POST /oauth/pkce/authorize — PKCE 授权
  server.post('/oauth/pkce/authorize', async (request, reply) => {
    await authenticate(request)
    const parsed = oauthPkceAuthorizeSchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const app = await findOAuthAppByClientId(parsed.data.client_id)
    if (!app || app.isActive !== 1) return reply.status(404).send(error(404, '应用不存在或已禁用'))
    const redirectUris = (app.redirectUris as string[]) ?? []
    if (!redirectUris.includes(parsed.data.redirect_uri))
      return reply.status(400).send(error(400, 'redirect_uri 不在白名单'))
    const code = generateAuthCode()
    await createOAuthSession({
      code,
      clientId: parsed.data.client_id,
      userId: request.userId!,
      state: parsed.data.state,
      scope: parsed.data.scope,
      codeChallenge: parsed.data.code_challenge,
      codeChallengeMethod: parsed.data.code_challenge_method,
    })
    const sep = parsed.data.redirect_uri.includes('?') ? '&' : '?'
    return reply.send(
      success({
        code,
        state: parsed.data.state,
        redirect_uri: `${parsed.data.redirect_uri}${sep}code=${code}&state=${parsed.data.state}`,
      }),
    )
  })

  const oauthPkceTokenSchema = z.object({
    code: z.string().min(1),
    client_id: z.string().min(1),
    code_verifier: z.string().min(1),
  })

  // POST /oauth/pkce/token — PKCE 换 token(公开客户端专用,不做 client_secret 校验)
  server.post('/oauth/pkce/token', async (request, reply) => {
    const parsed = oauthPkceTokenSchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const session = await findSessionByCode(parsed.data.code)
    if (!session || session.isUsed || session.expiresAt < new Date())
      return reply.status(400).send(error(400, '授权码无效或已过期'))
    if (session.clientId !== parsed.data.client_id)
      return reply.status(400).send(error(400, '授权码与 client_id 不匹配'))
    // O7:inline sha256 比对 → 收敛到 evaluatePkce(唯一真相源,公开客户端强制 PKCE,
    // 并拒绝 S256 之外的 code_challenge_method)
    const pkce = evaluatePkce({
      session: {
        codeChallenge: session.codeChallenge ?? null,
        codeChallengeMethod: session.codeChallengeMethod ?? null,
      },
      codeVerifier: parsed.data.code_verifier,
      isPublicClient: true,
      policy: pkcePolicyFromEnv(),
      requirePkceForClient: true,
    })
    if (!pkce.ok) return reply.status(400).send(error(400, pkce.description))
    if (!(await markSessionUsed(parsed.data.code))) {
      return reply.status(400).send(error(400, '授权码无效或已被使用'))
    }
    const user = await findUserById(session.userId)
    if (!user) return reply.status(404).send(error(404, '用户不存在'))
    // @token-issue-exempt: oauth-pkce-token: 同上,PKCE 只证明发起方一致,不替代登录
    const { accessToken, refreshToken, expiresIn } = await buildTokenPair(user, reply)
    await createAuditLog({
      event: 'pkce_token',
      clientId: parsed.data.client_id,
      userId: user.id,
      status: 'success',
    })
    return reply.send(
      success({
        access_token: accessToken,
        refresh_token: refreshToken,
        token_type: 'Bearer',
        expires_in: expiresIn,
      }),
    )
  })

  // POST /oauth/pkce/refresh — 刷新 PKCE token（O7:统一走 family 重用检测）
  server.post('/oauth/pkce/refresh', async (request, reply) => {
    const parsed = oauthRefreshSchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const result = await rotateRefreshTokenFlow(parsed.data.refresh_token)
    if (!result.ok)
      return reply
        .status(result.status)
        .send(error(result.status, result.message, result.errorCode))
    return reply.send(
      success({
        access_token: result.tokens.accessToken,
        refresh_token: result.tokens.refreshToken,
        token_type: 'Bearer',
        expires_in: result.tokens.expiresIn,
      }),
    )
  })

  // --- JWT 授权 ---

  const oauthJwtTokenSchema = z.object({
    client_id: z.string().min(1),
    client_secret: z.string().optional(),
    assertion: z.string().min(1),
    grant_type: z.literal('urn:ietf:params:oauth:grant-type:jwt-bearer'),
  })

  // POST /oauth/jwt/token — JWT 授权（private_key_jwt）【2026-10-31 安全强化第 10 批 R10：已下线】
  //
  // 下线理由（不是临时禁用，是能力缺失）：
  // RFC 7523 的 jwt-bearer 语义要求资源方用 **客户端注册的公钥** 验签 assertion，
  // 而本仓 oauth_apps 表只有 client_id / client_secret(+bcrypt hash)，**没有任何公钥或
  // JWKS 字段**（packages/database/src/schema/oauth.ts:31-59）。没有验签材料 ⇒ 该端点
  // 只能"解 payload 取 sub"，等价于：任何匿名者注册一个 OAuth app 后，提交
  // `a.<b64url({"sub":"<任意用户 uuid>"})>.c` 即换到该用户的 access+refresh 全量令牌
  // —— 含管理员，直接账号接管。此前 client_secret 还是 optional，连"知道密钥"这个
  // 最低门槛都不存在。
  //
  // 为什么不是"补验签"：验签需要先有公钥注册通道（DCR 时上传 JWKS + 轮转 + 撤销），
  // 那是新功能而非修 bug；在没有可信公钥来源时任何"看起来在验签"的实现都只是
  // 把同一把钥匙换到另一处。仓库内也无任何消费者（唯一 jwt-bearer 引用在
  // services/agent-auth-utils.ts，那是**出站**调 Agent，方向相反）。
  //
  // 保留路由形状（而非删掉）是为了给旧调用方一个可诊断的 501 而不是 404 迷雾；
  // 审计日志照记，用于取证谁还在试。恢复条件：oauth_apps 增加 jwks/public_key 列
  // 且 DCR 流程支持公钥登记之后，按 RFC 7523 重写本端点。
  server.post('/oauth/jwt/token', async (request, reply) => {
    const parsed = oauthJwtTokenSchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const app = await findOAuthAppByClientId(parsed.data.client_id)
    if (app) {
      // 只记 clientId 与来源，**绝不**读取 assertion 的 sub —— 未验签的 sub 不可信，
      // 记进审计会污染取证（把攻击者自选 uuid 写成"某人尝试登录"）。
      await createAuditLog({
        event: 'jwt_token',
        clientId: parsed.data.client_id,
        status: 'blocked',
        detail: 'jwt_bearer_unsupported_no_client_jwks',
      }).catch(() => undefined)
    }
    return reply
      .status(501)
      .send(
        error(
          501,
          'jwt-bearer 授权未启用：本服务未提供客户端公钥登记，无法验签 assertion。请改用 authorization_code + PKCE 流程。',
        ),
      )
  })

  // --- 确认授权 / 多路径兼容 / 调试 ---

  const oauthConfirmSchema = z.object({
    user_code: z.string().min(1),
  })

  // POST /oauth/authorize/confirm — 确认授权（设备码流程用户确认）
  server.post('/oauth/authorize/confirm', async (request, reply) => {
    await authenticate(request)
    const parsed = oauthConfirmSchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    let deviceEntry: {
      key: string
      value: { userCode: string; clientId: string; userId: string | null; expiresAt: number }
    } | null = null
    for (const [key, value] of deviceCodeStore) {
      if (value.userCode === parsed.data.user_code) {
        deviceEntry = { key, value }
        break
      }
    }
    if (!deviceEntry) return reply.status(404).send(error(404, 'user_code 无效'))
    if (Date.now() > deviceEntry.value.expiresAt) {
      deviceCodeStore.delete(deviceEntry.key)
      return reply.status(400).send(error(400, 'user_code 已过期'))
    }
    deviceEntry.value.userId = request.userId!
    return reply.send(success({ confirmed: true, user_code: parsed.data.user_code }))
  })

  const oauthAccessTokenSchema = z.object({
    client_id: z.string().min(1),
    client_secret: z.string().min(1).optional(),
    code: z.string().min(1),
    code_verifier: z.string().optional(),
  })

  // POST /oauth/access_token — 访问令牌（多路径兼容，同 /auth/oauth/token）
  server.post('/oauth/access_token', async (request, reply) => {
    const parsed = oauthAccessTokenSchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const client = await authenticateOAuthClient(request, parsed.data)
    if (!client.ok)
      return reply.status(client.status).send(error(client.status, client.description))
    const session = await findSessionByCode(parsed.data.code)
    if (!session || session.isUsed || session.expiresAt < new Date())
      return reply.status(400).send(error(400, '授权码无效或已过期'))
    // F-57:同 /auth/oauth/token —— 授权码与认证通过的客户端不一致即拒绝(400 invalid_grant 形状)
    if (session.clientId !== client.app.clientId)
      return reply.status(400).send(error(400, '授权码与 client_id 不匹配'))
    const pkce = gatePkceForSession({
      session: {
        codeChallenge: session.codeChallenge ?? null,
        codeChallengeMethod: session.codeChallengeMethod ?? null,
      },
      codeVerifier: parsed.data.code_verifier,
      app: client.app,
      publicClient: client.publicClient,
    })
    if (!pkce.ok) return reply.status(pkce.status).send(error(pkce.status, pkce.description))
    if (!(await markSessionUsed(parsed.data.code))) {
      return reply.status(400).send(error(400, '授权码无效或已被使用'))
    }
    const user = await findUserById(session.userId)
    if (!user) return reply.status(404).send(error(404, '用户不存在'))
    // @token-issue-exempt: oauth-access-token: authorization_code 换 token 的兼容路径
    const { accessToken, expiresIn } = await buildTokenPair(user, reply)
    await createAuditLog({
      event: 'access_token',
      clientId: parsed.data.client_id,
      userId: user.id,
      status: 'success',
    })
    return reply.send(
      success({ access_token: accessToken, token_type: 'Bearer', expires_in: expiresIn }),
    )
  })

  // POST /oauth/token/exchange — 令牌交换（多路径兼容）
  server.post('/oauth/token/exchange', async (request, reply) => {
    const body = request.body as Record<string, string | undefined>
    const grantType = body.grant_type
    // authorization_code 流程
    if (grantType === 'authorization_code' || body.code) {
      const parsed = oauthTokenExchangeSchema.safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const client = await authenticateOAuthClient(request, parsed.data)
      if (!client.ok)
        return reply.status(client.status).send(error(client.status, client.description))
      const session = await findSessionByCode(parsed.data.code)
      if (!session || session.isUsed || session.expiresAt < new Date())
        return reply.status(400).send(error(400, '授权码无效或已过期'))
      // F-57:同 /auth/oauth/token —— 授权码与认证通过的客户端不一致即拒绝(400 invalid_grant 形状)
      if (session.clientId !== client.app.clientId)
        return reply.status(400).send(error(400, '授权码与 client_id 不匹配'))
      const pkce = gatePkceForSession({
        session: {
          codeChallenge: session.codeChallenge ?? null,
          codeChallengeMethod: session.codeChallengeMethod ?? null,
        },
        codeVerifier: parsed.data.code_verifier,
        app: client.app,
        publicClient: client.publicClient,
      })
      if (!pkce.ok) return reply.status(pkce.status).send(error(pkce.status, pkce.description))
      if (!(await markSessionUsed(parsed.data.code))) {
        return reply.status(400).send(error(400, '授权码无效或已被使用'))
      }
      const user = await findUserById(session.userId)
      if (!user) return reply.status(404).send(error(404, '用户不存在'))
      // @token-issue-exempt: oauth-token-exchange: 同上,令牌交换不是新登录
      const { accessToken, refreshToken, expiresIn } = await buildTokenPair(user, reply)
      return reply.send(
        success({
          access_token: accessToken,
          refresh_token: refreshToken,
          token_type: 'Bearer',
          expires_in: expiresIn,
        }),
      )
    }
    // refresh_token 流程
    if (grantType === 'refresh_token' || body.refresh_token) {
      const parsed = oauthRefreshSchema.safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      // F-57:refresh token 不是"谁拿到都能续"的公共凭据(RFC 6749 §6),先认证出示它的客户端。
      // 复用 authenticateOAuthClient:公开客户端(无 secret)与 legacy 机密客户端走各自既有分支,
      // 不在这里一刀切要求 secret。认证不过 → 既有 401 invalid_client 形状。
      // 注:oauthRefreshSchema 只声明 refresh_token/client_id,client_secret 从原始 body 取,
      // 否则 client_secret_post 被 Zod 剥掉、机密客户端只剩 Basic 一种写法。
      const client = await authenticateOAuthClient(request, {
        client_id: parsed.data.client_id,
        client_secret: body.client_secret,
      })
      if (!client.ok)
        return reply.status(client.status).send(error(client.status, client.description))
      const result = await rotateRefreshTokenFlow(parsed.data.refresh_token)
      if (!result.ok)
        return reply
          .status(result.status)
          .send(error(result.status, result.message, result.errorCode))
      return reply.send(
        success({
          access_token: result.tokens.accessToken,
          refresh_token: result.tokens.refreshToken,
          token_type: 'Bearer',
          expires_in: result.tokens.expiresIn,
        }),
      )
    }
    return reply.status(400).send(error(400, '不支持的 grant_type'))
  })

  // GET /oauth/token/test — 测试令牌
  server.get('/oauth/token/test', async (request, reply) => {
    const authHeader = request.headers.authorization
    if (!authHeader?.startsWith('Bearer '))
      return reply.status(401).send(error(401, '缺少 Bearer token'))
    const token = authHeader.slice(7)
    try {
      const { verifyAccessToken } = await import('@ihui/auth')
      const payload = await verifyAccessToken(token)
      return reply.send(success({ valid: true, userId: payload.userId, roleId: payload.roleId }))
    } catch {
      return reply.status(401).send(error(401, 'token 无效或已过期'))
    }
  })

  // POST /oauth/debug/callback — 调试回调（生产环境禁止）
  server.post('/oauth/debug/callback', async (request, reply) => {
    // G-998138:档位经 config 唯一出口(旧写法在部署链漏设 NODE_ENV 时调试端点静默放行;
    // 旧测试 mock 的 config 缺 isProductionGuard ⇒ 旧判据回退)
    if (config.isProductionGuard ?? config.NODE_ENV === 'production')
      return reply.status(403).send(error(403, '生产环境禁止调试端点'))
    const body = request.body as Record<string, unknown>
    await createAuditLog({
      event: 'debug_callback',
      status: 'success',
      detail: JSON.stringify(body),
    })
    return reply.send(success({ received: true, echoed: body }))
  })

  // GET /oauth/sms-config — 短信配置（同 /sms-proxy/config，多路径兼容）
  server.get('/oauth/sms-config', async (_request, reply) => {
    const provider =
      process.env.ALI_SMS_ACCESS_KEY_ID && process.env.ALI_SMS_ACCESS_KEY_SECRET
        ? 'aliyun'
        : process.env.SMS_API_BASE_URL
          ? 'proxy'
          : 'dev'
    return reply.send(
      success({
        configured: isSmsConfigured(),
        provider,
        apiBaseUrlSet: Boolean(process.env.SMS_API_BASE_URL),
      }),
    )
  })

  // POST /oauth/debug/create-test-session — 创建测试会话
  server.post('/oauth/debug/create-test-session', async (request, reply) => {
    // G-998138:档位经 config 唯一出口(同上,漏设变量不得静默放行)
    if (config.isProductionGuard ?? config.NODE_ENV === 'production')
      return reply.status(403).send(error(403, '生产环境禁止调试端点'))
    await authenticate(request)
    const { client_id } = z.object({ client_id: z.string().optional() }).parse(request.body)
    const code = generateAuthCode()
    await createOAuthSession({
      code,
      clientId: client_id ?? 'test_client',
      userId: request.userId!,
      state: 'test_state',
    })
    return reply.send(success({ code, state: 'test_state', message: '测试会话已创建,5分钟内有效' }))
  })

  // GET /oauth/sms-login — 短信登录页（返回页面配置信息,前端渲染）
  server.get('/oauth/sms-login', async (_request, reply) => {
    return reply.send(
      success({
        page: 'sms-login',
        smsConfigured: isSmsConfigured(),
        sendCodeEndpoint: '/api/auth/sms/code',
        verifyEndpoint: '/api/sms-proxy/verify',
      }),
    )
  })

  // ========== 历史补齐:Agent PAT（个人访问令牌）端点 ==========
  // 迁移自 agent_zhs_py/api/auth.py 的 /pat + /pat/async。
  // 新架构不依赖 agent-py SDK，直接 HTTP 调用 Agent /v1/users/me。
  const patRequestSchema = z.object({
    token: z.string().min(1),
    baseUrl: z.url().optional(),
  })

  const AGENT_DEFAULT_BASE_URL = UPSTREAM_API_BASE

  /**
   * POST /auth/pat — 使用 Agent PAT 验证身份（同步）。
   * @body { token: string, baseUrl?: string }
   * @returns { success: true, user: { name, ... } }
   */
  server.post(
    '/auth/pat',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = patRequestSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { token, baseUrl } = parsed.data
      const apiUrl = `${baseUrl ?? AGENT_DEFAULT_BASE_URL}/v1/users/me`
      try {
        const res = await fetch(apiUrl, {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        })
        if (!res.ok) {
          return reply.status(401).send(error(401, `Agent 认证失败: HTTP ${res.status}`))
        }
        const data = (await res.json()) as {
          code?: number
          msg?: string
          data?: { user_name?: string; nickname?: string; user_id?: string }
        }
        if (data.code !== 0) {
          return reply.status(401).send(error(401, data.msg ?? 'Agent 认证失败'))
        }
        const user = data.data ?? {}
        return reply.send(
          success({
            authenticated: true,
            user: { name: user.user_name ?? user.nickname ?? '', userId: user.user_id ?? null },
          }),
        )
      } catch (e) {
        return reply
          .status(401)
          .send(
            error(401, `认证失败: ${e instanceof Error ? toUserFriendlyMessage(e) : String(e)}`),
          )
      }
    },
  )

  /**
   * POST /auth/pat/async — 使用 Agent PAT 验证身份（异步,语义与 /pat 一致,保留端点兼容）。
   * @body { token: string, baseUrl?: string }
   */
  server.post(
    '/auth/pat/async',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = patRequestSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { token, baseUrl } = parsed.data
      const apiUrl = `${baseUrl ?? AGENT_DEFAULT_BASE_URL}/v1/users/me`
      try {
        const res = await fetch(apiUrl, {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        })
        if (!res.ok) {
          return reply.status(401).send(error(401, `Agent 异步认证失败: HTTP ${res.status}`))
        }
        const data = (await res.json()) as {
          code?: number
          msg?: string
          data?: { user_name?: string; nickname?: string; user_id?: string }
        }
        if (data.code !== 0) {
          return reply.status(401).send(error(401, data.msg ?? 'Agent 异步认证失败'))
        }
        const user = data.data ?? {}
        return reply.send(
          success({
            authenticated: true,
            user: { name: user.user_name ?? user.nickname ?? '', userId: user.user_id ?? null },
          }),
        )
      } catch (e) {
        return reply
          .status(401)
          .send(
            error(
              401,
              `异步认证失败: ${e instanceof Error ? toUserFriendlyMessage(e) : String(e)}`,
            ),
          )
      }
    },
  )

  // ============================================================================
  // 换手机号四步流程（前端 auth-api.ts 调用 /api/auth/change-phone/*）
  // ============================================================================

  // POST /auth/change-phone/send-old-code — 向当前手机号发送验证码
  // P0 安全修复(2026-08-02):换号短信验证码端点限流 1 次/分钟,防刷短信。
  server.post(
    '/auth/change-phone/send-old-code',
    { config: { rateLimit: { max: 1, timeWindow: '1 minute' } } },
    async (request, reply) => {
      await authenticate(request)
      const user = await findUserById(request.userId!)
      if (!user?.phone) return reply.status(400).send(error(400, '当前账号未绑定手机号'))
      const result = await sendSmsCode(
        user.phone,
        undefined,
        extractSmsSendGuard(request.headers, request.ip),
      )
      if (!result.success) return reply.status(429).send(error(429, result.msg))
      return reply.send(success({ sent: true }))
    },
  )

  // POST /auth/change-phone/verify-old-code — 校验当前手机号验证码
  const oldCodeSchema = z.object({ code: z.string().length(6) })
  server.post(
    '/auth/change-phone/verify-old-code',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      await authenticate(request)
      const user = await findUserById(request.userId!)
      if (!user?.phone) return reply.status(400).send(error(400, '当前账号未绑定手机号'))
      const parsed = oldCodeSchema.safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const { verifyCode } = await import('../utils/code-store.js')
      if (!(await verifyCode(user.phone, parsed.data.code))) {
        return reply.status(400).send(error(400, '验证码错误或已过期'))
      }
      return reply.send(success({ verified: true }))
    },
  )

  // POST /auth/change-phone/send-new-code — 向新手机号发送验证码
  const newPhoneSchema = z.object({
    newPhone: z
      .string()
      .length(11, '手机号必须为 11 位')
      .regex(/^1[3-9]\d{9}$/, '手机号格式不正确'),
  })
  server.post(
    '/auth/change-phone/send-new-code',
    { config: { rateLimit: { max: 1, timeWindow: '1 minute' } } },
    async (request, reply) => {
      await authenticate(request)
      const parsed = newPhoneSchema.safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const { newPhone } = parsed.data
      // 号码是否已被他人绑定只在 confirm 阶段裁决:发码前预检会把“该号是否注册”直接回给调用方,
      // 等于开放手机号枚举。发码本身无害,先发再在确认时 409。
      const result = await sendSmsCode(
        newPhone,
        undefined,
        extractSmsSendGuard(request.headers, request.ip),
      )
      if (!result.success) return reply.status(429).send(error(429, result.msg))
      return reply.send(success({ sent: true }))
    },
  )

  // POST /auth/change-phone/confirm — 确认换号（校验新手机号验证码并更新）
  const confirmSchema = z.object({
    newPhone: z
      .string()
      .length(11, '手机号必须为 11 位')
      .regex(/^1[3-9]\d{9}$/, '手机号格式不正确'),
    code: z.string().length(6, '验证码必须为 6 位'),
  })
  server.post(
    '/auth/change-phone/confirm',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      await authenticate(request)
      const parsed = confirmSchema.safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const { newPhone, code } = parsed.data
      const { verifyCode } = await import('../utils/code-store.js')
      if (!(await verifyCode(newPhone, code))) {
        return reply.status(400).send(error(400, '验证码错误或已过期'))
      }
      const existing = await findUserByPhone(newPhone)
      if (existing && existing.id !== request.userId) {
        return reply.status(409).send(error(409, '该手机号已被其他账号绑定'))
      }
      const updated = await updateUser(request.userId!, { phone: newPhone })
      // 安全类短信:换绑成功必须让用户知道,失败不影响换绑结果。
      // bizId 用完整号码的短摘要(不落裸号、同一新号重试键相同),不再掺 Date.now()。
      void sendNoticeSmsToUser(request.userId!, 'binding-success', {
        bizType: 'auth',
        bizId: `bind:${request.userId!}:${createHash('sha256').update(newPhone).digest('hex').slice(0, 12)}`,
      })
      return reply.send(success({ user: { id: updated.id, phone: updated.phone ?? '' } }))
    },
  )

  // ============================================================================
  // 第三方登录统一回调 POST /auth/:platform/callback
  // 前端 use-third-party-auth.ts handleCallback 调用,接收 { code, state },
  // 按 platform 分发到各厂商 API 换取用户信息,查/建用户,返回 token+user。
  // ============================================================================

  const platformCallbackParam = z.object({
    platform: z.enum([
      'google',
      'apple',
      'dingtalk',
      'enterpriseWechat',
      'wechat',
      'feishu',
      'github',
      'alipay',
    ]),
  })
  const platformCallbackBody = z.object({
    code: z.string().min(1),
    state: z.string().min(1),
  })

  server.post('/auth/:platform/callback', async (request, reply) => {
    const paramParsed = platformCallbackParam.safeParse(request.params)
    if (!paramParsed.success) return reply.status(400).send(error(400, '不支持的平台'))
    const bodyParsed = platformCallbackBody.safeParse(request.body)
    if (!bodyParsed.success)
      return reply.status(400).send(error(400, bodyParsed.error.issues[0]?.message ?? '参数错误'))
    const { platform } = paramParsed.data
    const { code, state } = bodyParsed.data

    // 用户协议同意闸:本次回调的 state 必须在发起期留下过同意记录。
    // 位置刻意放在厂商 code 交换与查/建用户之前 —— 未同意就不得换取 token;
    // 也放在 switch 之前,保证下面对各平台的提前 return 都无法绕过这道闸。
    // 判据单源 services/oauth-consent.ts,Redis I/O 复用本文件 getServerRedis(server)。
    {
      const redis = getServerRedis(server)
      const key = OAUTH_CONSENT_KEY_PREFIX + state
      let raw: string | null = null
      if (redis) {
        try {
          raw = await redis.get(key)
        } catch (e) {
          request.log.warn({ err: e, platform }, '[oauth-consent] redis get 失败 ⇒ 按未同意拒绝')
        }
        // 一次性消费:无论判据结果如何都删除,同一 state 第二次回调必然被拒。
        try {
          await redis.del(key)
        } catch (e) {
          request.log.warn({ err: e, platform }, '[oauth-consent] redis del 失败(非致命)')
        }
      }
      let consent: OAuthConsentState | null = null
      if (raw) {
        try {
          consent = JSON.parse(raw) as OAuthConsentState
        } catch {
          // 存储内容损坏与"没有记录"同级处理
        }
      }
      if (!isOAuthConsentRecorded(consent, platform)) {
        request.log.warn({ platform }, '[oauth-consent] 无有效的发起期同意记录 ⇒ 拒绝回调')
        return reply
          .status(403)
          .send(error(403, '请先同意用户协议与隐私政策', OAUTH_AGREEMENT_REQUIRED))
      }
    }

    let openId: string
    let unionId: string | undefined
    let nickname: string | undefined
    let avatar: string | undefined
    let email: string | undefined
    /** F-271:租户维度。只有企业微信会填(corpId),其余平台保持 undefined ⇒ 旧绑定键语义不变。 */
    let tenantId: string | undefined

    try {
      switch (platform) {
        case 'google': {
          const ident = await exchangeBindIdentity('google', code, request)
          if (!ident.ok) return reply.status(ident.status).send(error(ident.status, ident.message))
          openId = ident.openId
          email = ident.email
          nickname = ident.nickname
          avatar = ident.avatar
          break
        }
        case 'github': {
          const ident = await exchangeBindIdentity('github', code, request)
          if (!ident.ok) return reply.status(ident.status).send(error(ident.status, ident.message))
          openId = ident.openId
          email = ident.email
          nickname = ident.nickname
          avatar = ident.avatar
          break
        }
        case 'dingtalk': {
          let creds: Awaited<ReturnType<typeof resolveTenantPlatformCredentials>>
          try {
            creds = (await resolveLoginCredentials(request, 'dingtalk')).creds
          } catch (err) {
            return sendLoginCredentialError(reply, err)
          }
          const dt = await exchangeDingtalkCode(code, {
            appKey: creds.appId,
            appSecret: creds.appSecret,
            redirectUri: creds.extra.redirect_uri ?? '',
          })
          const info = await getDingtalkUserInfo(dt)
          openId = info.openId
          unionId = info.unionId
          nickname = info.nick
          avatar = info.avatarUrl
          break
        }
        case 'enterpriseWechat': {
          // 优先租户自己的自建应用凭据；没有租户行时回退环境凭据；
          // suite 模式(第三方应用服务商,仅小程序场景)保留为最后回退。
          let resolved: Awaited<ReturnType<typeof resolveLoginCredentials>> | null = null
          try {
            resolved = await resolveLoginCredentials(request, 'wecom')
          } catch (err) {
            if (!(err instanceof TenantPlatformAppError && isWecomSuiteConfigured())) {
              return sendLoginCredentialError(reply, err)
            }
          }
          const wecomCreds: WecomAppCredentials | undefined = resolved
            ? {
                corpId: resolved.creds.appId,
                secret: resolved.creds.appSecret,
                agentId: resolved.creds.extra.agent_id,
              }
            : undefined
          if (!wecomCreds && !isWecomSuiteConfigured())
            return thirdPartyUnavailable(reply, '企业微信', [
              'WECOM_CORP_ID',
              'WECOM_SECRET',
              'WECOM_SUITE_ID',
            ])
          const session = wecomCreds
            ? await wecomPcCode2session(code, wecomCreds)
            : await wecomCode2session(code)
          // F-271:租户维度进绑定键(与 /auth/login/enterprise/pc/wxCode 同一判据)。
          // 租户级自建应用额外传 expectedCorpId:只认该租户自己的 corpId。
          const tenant = resolveWecomTenant(session.corpId, wecomCreds?.corpId)
          if (!tenant) {
            request.log.warn(
              { platform, corpId: session.corpId },
              '[oauth/enterpriseWechat] 租户校验失败 ⇒ 拒绝',
            )
            return reply.status(403).send(error(403, '企业微信租户校验失败'))
          }
          tenantId = tenant
          openId = session.openUserId || session.userId
          break
        }
        case 'feishu': {
          let creds: Awaited<ReturnType<typeof resolveTenantPlatformCredentials>>
          try {
            creds = (await resolveLoginCredentials(request, 'feishu')).creds
          } catch (err) {
            return sendLoginCredentialError(reply, err)
          }
          const feishuToken = await getFeishuAccessToken(code, {
            appId: creds.appId,
            appSecret: creds.appSecret,
            redirectUri: creds.extra.redirect_uri ?? '',
          })
          const feishuInfo = await getFeishuUserInfo(feishuToken.accessToken)
          openId = feishuInfo.openId
          unionId = feishuInfo.unionId
          nickname = feishuInfo.name
          avatar = feishuInfo.avatar
          break
        }
        case 'wechat': {
          const ident = await exchangeBindIdentity('wechat', code, request)
          if (!ident.ok) return reply.status(ident.status).send(error(ident.status, ident.message))
          openId = ident.openId
          unionId = ident.unionId
          nickname = ident.nickname
          avatar = ident.avatar
          break
        }
        case 'apple': {
          // Apple OAuth 框架实现:接收 code/state,尝试用预签名 client_secret 换取 token。
          // 完整实现需用 Apple 私钥签名 client_secret JWT,此处支持两种模式:
          //   1) APPLE_CLIENT_SECRET 已为签名后的 JWT → 真实交换并解码 id_token
          //   2) 未配置 client_secret → 503 点名缺键(不再是 200 框架成功)
          const appleClientId = process.env.APPLE_CLIENT_ID
          const appleClientSecret = process.env.APPLE_CLIENT_SECRET
          if (!appleClientId) {
            return thirdPartyUnavailable(reply, 'Apple OAuth', ['APPLE_CLIENT_ID'])
          }
          if (appleClientSecret) {
            const tokenRes = await fetch('https://appleid.apple.com/auth/token', {
              method: 'POST',
              headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
              body: new URLSearchParams({
                client_id: appleClientId,
                client_secret: appleClientSecret,
                code,
                grant_type: 'authorization_code',
              }),
              signal: AbortSignal.timeout(10_000),
            })
            const tokenData = (await tokenRes.json()) as {
              access_token?: string
              id_token?: string
              refresh_token?: string
              error?: string
              error_description?: string
            }
            if (!tokenData.id_token) {
              return reply
                .status(400)
                .send(
                  error(
                    400,
                    `Apple token 交换失败: ${tokenData.error ?? '未知错误'}${tokenData.error_description ? ` — ${tokenData.error_description}` : ''}`,
                  ),
                )
            }
            // 2026-11-08 P0:Apple id_token 必须验签。旧实现只 base64 解 payload
            // 取 sub,攻击者本地自签 JWT 即可冒充任意 Apple 账号。验签失败一律
            // fail-closed,不得落到查/建用户与签发 token。
            let appleClaims: { sub: string; email?: string }
            try {
              appleClaims = await verifyAppleIdToken(tokenData.id_token, appleClientId)
            } catch (e) {
              request.log.warn({ err: e }, '[oauth/apple] id_token 验签失败 ⇒ 拒绝登录')
              return reply.status(400).send(error(400, 'Apple id_token 校验失败'))
            }
            openId = appleClaims.sub
            email = appleClaims.email
            break
          }
          // 2026-11-27 契约统一:未配置私钥不是“回调已接收”的成功态,一律 503 点名缺键。
          // 旧版回 200 success({status:'apple_callback_received'}) 与真登录同信封,消费方会误读为成功。
          return thirdPartyUnavailable(reply, 'Apple OAuth', ['APPLE_CLIENT_SECRET'])
        }
        case 'alipay': {
          // 支付宝使用 auth_code → access_token 模式(与 Google/微信一致,但需在请求体
          // 用 auth_code 字段而非 code 字段——前端 ThirdPartyLoginButtons 已做区分)。
          // 这里兼容两种字段名以提升韧性。
          const alipayAuthCode = (request.body as { auth_code?: string }).auth_code ?? code
          if (!isAlipayLoginConfigured())
            return thirdPartyUnavailable(reply, '支付宝 OAuth', [
              'ALIPAY_APP_ID',
              'ALIPAY_PRIVATE_KEY',
            ])
          const token = await exchangeAlipayCode(alipayAuthCode)
          let info: { nick?: string; avatar?: string } = {}
          try {
            const user = await getAlipayUserInfo(token.accessToken)
            info = { nick: user.nick, avatar: user.avatar }
          } catch {
            // user.info.share 失败不影响主流程,用 user_id 兜底
          }
          openId = token.userId
          unionId = token.unionId
          nickname = info.nick || `支付宝用户${token.userId.slice(-4)}`
          avatar = info.avatar
          break
        }
      }
    } catch (e) {
      return reply
        .status(500)
        .send(
          error(
            500,
            `${platform} 登录失败: ${e instanceof Error ? toUserFriendlyMessage(e) : String(e)}`,
          ),
        )
    }

    /**
     * 身份不变量:落到查/建之前,主体标识必须是非空字符串。
     * (§5「认证不等于授权」—— 归属型记录的主体不得住在可缺省字段里。)
     *
     * 为什么必须有这一道:上面那段 switch 里,只有移动应用那一支显式验了
     * `access_token/openid`;网站应用那一支验了换 token 那一步,但**没验第二段
     * `sns/userinfo` 的返回** —— 微信在这个接口上同样回 HTTP 200 + `errcode`
     * (40001/40003 等),于是 `openId` 会是 undefined。此前它之所以没造成事故,
     * 纯粹是因为 `用户${openId.slice(-6)}` 恰好先抛了 TypeError ——
     * **不变量靠求值顺序兜住,等于没有不变量**:哪天昵称字段有值(或有人把模板挪走),
     * 就会静默造出一个 `open_id` 为空的用户 + 空绑定,而且当场拿到合法 token。
     */
    if (typeof openId !== 'string' || openId.length === 0) {
      request.log.warn({ platform }, 'OAuth 回调未取到非空主体标识 ⇒ 拒绝建/查绑定')
      return reply.status(400).send(error(400, `${platform} 授权返回异常,请重新登录`))
    }

    // F-271:查/建绑定都必须带租户(tenantId 仅企业微信有值;其余平台 undefined ⇒ 旧口径)。
    const binding = await findThirdPartyAccount(platform, openId, tenantId)
    let user
    if (binding) {
      user = await findUserById(binding.userId)
      if (!user) return reply.status(404).send(error(404, '用户不存在'))
      if (user.status !== 1) return reply.status(403).send(error(403, '账号已被禁用'))
    } else {
      user = await createUser({
        email,
        nickname: nickname ?? `用户${openId.slice(-6)}`,
        avatar,
        roleId: 0,
        status: 1,
      })
      await createThirdPartyBinding({ userId: user.id, openId, unionId, platform, tenantId })
    }

    // 2026-10-31 安全强化第 10 批 R10：第二因子闸（单源）。此前本支路直接发 token，
    // 已开 TOTP 的账号可被 IdP 会话/短信码失窃完全绕过 2FA。
    const twoFactorReply = await twoFactorLoginGate(user, request, reply)
    if (twoFactorReply) return twoFactorReply

    const gate = await gateLoginIpWhitelist(request, reply, user.id)
    if (!gate.allowed) return gate.reply
    const { accessToken, refreshToken } = await buildTokenPair(user, reply)
    return reply.send(
      success({
        token: accessToken,
        refreshToken,
        user: {
          id: user.id,
          username: user.username ?? '',
          email: user.email ?? '',
          nickname: user.nickname ?? '',
          avatar: user.avatar ?? '',
          isVip: Boolean(user.isVip),
          inviteCode: user.inviteCode ?? '',
          createTime: user.createdAt?.toISOString() ?? '',
        },
      }),
    )
  })

  // ============================================================================
  // 前端 API 路由扫描兼容：OAuth provider 重定向通常为 GET，前端对象字面量路径
  // 也被脚本扫描为 GET。这里提供 GET 版本并内部转发到 POST handler。
  // ============================================================================

  server.get('/auth/:platform/callback', async (request, reply) => {
    const { platform } = z.object({ platform: z.string() }).parse(request.params)
    const { code, state } = z
      .object({ code: z.string(), state: z.string().optional() })
      .parse(request.query)
    // 转 inject 会把来源 IP 洗成 127.0.0.1，而白名单判的正是来源 IP ⇒ 必须把真实来源带过去
    const res = await server.inject({
      method: 'POST',
      url: `/api/auth/${platform}/callback`,
      remoteAddress: request.ip,
      payload: { code, state },
    })
    return reply.status(res.statusCode).send(res.json())
  })

  server.get('/auth/callback/wechat', async (request, reply) => {
    const { code, state } = z
      .object({ code: z.string(), state: z.string().optional() })
      .parse(request.query)
    const res = await server.inject({
      method: 'POST',
      url: '/api/auth/wechat/callback',
      remoteAddress: request.ip,
      payload: { code, state },
    })
    return reply.status(res.statusCode).send(res.json())
  })

  // 手机短信验证码登录
  server.post(
    '/auth/login/phone-code',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      // 2026-10-26 海外登录策略:手机验证码登录仅限中国大陆号码,海外用户走 Google 授权。
      const parsed = z
        .object({
          phone: z
            .string()
            .regex(/^1[3-9]\d{9}$/, '仅支持中国大陆手机号登录，海外用户请使用 Google 登录'),
          code: z.string().length(6),
        })
        .safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const { phone, code } = parsed.data
      const { verifyCode } = await import('../utils/code-store.js')
      if (!(await verifyCode(phone, code)))
        return reply.status(400).send(error(400, '验证码错误或已过期'))
      let user = await findUserByPhone(phone)
      if (!user) {
        user = await createUser({
          phone,
          nickname: `用户${phone.slice(-4)}`,
          roleId: 0,
          status: 1,
        })
      }
      if (user.status !== 1) return reply.status(403).send(error(403, '账号已被禁用'))
      // 2026-10-31 安全强化第 10 批 R10：第二因子闸（单源）。此前本支路直接发 token，
      // 已开 TOTP 的账号可被 IdP 会话/短信码失窃完全绕过 2FA。
      const twoFactorReply = await twoFactorLoginGate(user, request, reply)
      if (twoFactorReply) return twoFactorReply

      const gate = await gateLoginIpWhitelist(request, reply, user.id)
      if (!gate.allowed) return gate.reply
      const tokens = await buildTokenPair(user, reply)
      return reply.send(success({ userId: user.id, ...tokens, tokenType: 'Bearer' }))
    },
  )

  // ============================================================
  // 双因素认证 (2FA/MFA) - TOTP (RFC 6238)
  // ============================================================
  // 启用流程:setup(生成密钥+QR) → verify(输入 6 位码,启用 + 返回 backup codes 明文,只此一次)
  // 登录流程:密码校验通过 + twoFactorEnabled=true → 返回 challengeToken(5min)
  //         前端用 challengeToken 调 /auth/2fa/login-verify(POST,接收 TOTP 或 backup code)

  // GET /api/auth/2fa/status — 查询当前用户 2FA 状态
  server.get(
    '/auth/2fa/status',
    {
      preHandler: [authenticate],
      schema: {
        summary: '查询 2FA 状态',
        tags: ['auth', '2fa'],
        response: {
          200: {
            type: 'object',
            properties: {
              code: { type: 'number' },
              message: { type: 'string' },
              data: {
                type: 'object',
                properties: {
                  enabled: { type: 'boolean' },
                  hasBackupCodes: { type: 'boolean' },
                  enabledAt: { type: 'string', nullable: true },
                },
              },
            },
          },
          404: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
        },
      },
    },
    async (request, reply) => {
      const user = await findUserById(request.userId!)
      if (!user) return reply.status(404).send(error(404, '用户不存在'))
      return reply.send(
        success({
          enabled: user.twoFactorEnabled,
          hasBackupCodes: (user.twoFactorBackupCodes?.length ?? 0) > 0,
          enabledAt: user.twoFactorEnabledAt ? user.twoFactorEnabledAt.toISOString() : null,
        }),
      )
    },
  )

  // POST /api/auth/2fa/setup — 生成 TOTP 密钥 + QR 码(扫码确认前 enabled 仍为 false)
  server.post(
    '/auth/2fa/setup',
    {
      preHandler: [authenticate],
      schema: {
        summary: '生成 2FA 密钥 + QR 码',
        tags: ['auth', '2fa'],
        body: {
          type: 'object',
          properties: {
            accountName: {
              type: 'string',
              description: 'Authenticator 显示的账号名(可选,默认用 email/phone)',
            },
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
                  secret: { type: 'string', description: 'Base32 编码的密钥(可手动输入)' },
                  uri: { type: 'string', description: 'otpauth:// URI' },
                  qrCode: { type: 'string', description: 'data:image/png;base64,... QR 码' },
                },
              },
            },
          },
          400: {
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
      const userId = request.userId!
      const user = await findUserById(userId)
      if (!user) return reply.status(404).send(error(404, '用户不存在'))
      if (user.twoFactorEnabled) {
        return reply.status(400).send(error(400, '2FA 已启用,如需重置请先禁用'))
      }

      const secret = generateSecret() // 20 bytes CSPRNG
      const accountName =
        (request.body as { accountName?: string } | null)?.accountName ??
        user.email ??
        user.phone ??
        userId
      const uri = buildOtpauthUri({ secret, accountName, issuer: 'IHUI-AI' })
      const qrCode = await generateQrCodeDataUrl(uri)

      // 加密存储 secret 到 bytea(此时 twoFactorEnabled 仍为 false,等 /verify 确认后才置 true)
      const encryptedBuf = encryptTwoFactorSecret(secret)
      await db
        .update(users)
        .set({
          twoFactorSecret: encryptedBuf,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId))

      return reply.send(
        success({
          secret: base32Encode(secret),
          uri,
          qrCode,
        }),
      )
    },
  )

  // POST /api/auth/2fa/verify — 校验 TOTP 6 位码,启用 2FA + 返回 backup codes(明文,只此一次)
  server.post(
    '/auth/2fa/verify',
    {
      preHandler: [authenticate],
      schema: {
        summary: '校验 TOTP 并启用 2FA',
        tags: ['auth', '2fa'],
        body: {
          type: 'object',
          required: ['code'],
          properties: { code: { type: 'string', description: '6 位 TOTP 码' } },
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
                  verified: { type: 'boolean' },
                  backupCodes: {
                    type: 'array',
                    items: { type: 'string' },
                    description: '10 个 backup code(明文,只此一次)',
                  },
                },
              },
            },
          },
          400: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          401: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          404: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          500: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
        },
      },
    },
    async (request, reply) => {
      const parsed = z.object({ code: z.string().length(6) }).safeParse(request.body)
      if (!parsed.success) {
        return reply
          .status(400)
          .send(error(400, parsed.error.issues[0]?.message ?? '验证码必须为 6 位数字'))
      }
      const userId = request.userId!
      const user = await findUserById(userId)
      if (!user) return reply.status(404).send(error(404, '用户不存在'))
      if (!user.twoFactorSecret) {
        return reply.status(400).send(error(400, '请先调用 /auth/2fa/setup 生成密钥'))
      }
      if (user.twoFactorEnabled) {
        return reply.status(400).send(error(400, '2FA 已启用,如需重新启用请先禁用'))
      }

      const secret = decryptTwoFactorSecret(user.twoFactorSecret)
      if (!secret) {
        return reply.status(500).send(error(500, '密钥解密失败,请重新 setup'))
      }
      if (!verifyTotp(parsed.data.code, secret)) {
        return reply.status(401).send(error(401, '验证码错误或已过期'))
      }

      // 启用 2FA + 生成 10 个 backup code(明文返回一次,sha256 hash 存库)
      const backupCodes = generateBackupCodes(10)
      const hashes = backupCodes.map(hashBackupCode)
      await db
        .update(users)
        .set({
          twoFactorEnabled: true,
          twoFactorEnabledAt: new Date(),
          twoFactorBackupCodes: hashes,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId))

      await recordSecurityEvent(request, 'two_factor_enable')
      return reply.send(
        success({
          verified: true,
          backupCodes,
        }),
      )
    },
  )

  // POST /auth/2fa/step-up — 敏感动作前置的二次验证。
  // 与 /auth/2fa/verify 的区别:那一枚是"开启 2FA"的入伙校验(会改库置 twoFactorEnabled);
  // 这一枚**只验不写开关**,给提现这类高敏动作当第二因子用。校验出口仍复用本文件的
  // decryptTwoFactorSecret + verifyTotp,新鲜度记账住在 two-factor-step-up-store.ts(单源)。
  server.post(
    '/auth/2fa/step-up',
    {
      preHandler: [authenticate],
      schema: {
        summary: '敏感操作二次验证（TOTP，仅记账）',
        tags: ['auth', '2fa'],
        body: {
          type: 'object',
          required: ['code'],
          properties: { code: { type: 'string', pattern: '^[0-9]{6}$', description: '6 位 TOTP' } },
        },
      },
    },
    async (request, reply) => {
      const parsed = z
        .object({ code: z.string().regex(/^[0-9]{6}$/, '验证码必须为 6 位数字') })
        .safeParse(request.body)
      if (!parsed.success) {
        return reply
          .status(400)
          .send(error(400, parsed.error.issues[0]?.message ?? '验证码必须为 6 位数字'))
      }
      const userId = request.userId!
      const user = await findUserById(userId)
      if (!user) return reply.status(404).send(error(404, '用户不存在'))
      if (!user.twoFactorEnabled || !user.twoFactorSecret) {
        return reply.status(400).send(error(400, '该账号未启用 2FA，无需二次验证'))
      }
      const secret = decryptTwoFactorSecret(user.twoFactorSecret)
      if (!secret) {
        return reply.status(500).send(error(500, '密钥解密失败，请重新 setup'))
      }
      // F-272:与登录 2FA 兑付点同一口径 —— 必须消费 TOTP counter,同一 6 位码在
      // ±1 step 窗口内不能反复刷新 step-up(否则重放一次码就能无限续窗)。
      const totpStep = verifyTotpCounter(parsed.data.code, secret)
      const consumed =
        totpStep !== null && (await consumeTotpCounter(userId, totpStep, request.server.redis))
      if (!consumed) {
        // 「码正确但已用过」与「码错」共用同一句文案:不给重放探测留差分。
        await recordSecurityEvent(request, 'two_factor_step_up_failed')
        return reply.status(401).send(error(401, '验证码错误或已过期'))
      }
      await recordTwoFactorStepUp(userId, request.server.redis)
      await recordSecurityEvent(request, 'two_factor_step_up')
      return reply.send(success({ verified: true, windowSec: STEP_UP_WINDOW_SEC }))
    },
  )

  // POST /api/auth/2fa/disable — 禁用 2FA(需密码二次确认)
  server.post(
    '/auth/2fa/disable',
    {
      preHandler: [authenticate],
      schema: {
        summary: '禁用 2FA(需密码二次确认)',
        tags: ['auth', '2fa'],
        body: {
          type: 'object',
          required: ['password'],
          properties: { password: { type: 'string', description: '当前密码(二次确认)' } },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              code: { type: 'number' },
              message: { type: 'string' },
              data: { type: 'object', properties: { disabled: { type: 'boolean' } } },
            },
          },
          400: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          401: {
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
      const parsed = z.object({ password: z.string().min(1) }).safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '密码不能为空'))
      }
      const userId = request.userId!
      const user = await findUserById(userId)
      if (!user) return reply.status(404).send(error(404, '用户不存在'))
      if (!user.twoFactorEnabled) {
        return reply.status(400).send(error(400, '2FA 未启用'))
      }
      if (!user.passwordHash || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
        return reply.status(401).send(error(401, '密码错误'))
      }

      await db
        .update(users)
        .set({
          twoFactorEnabled: false,
          twoFactorSecret: null,
          twoFactorBackupCodes: [],
          twoFactorEnabledAt: null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId))

      await recordSecurityEvent(request, 'two_factor_disable')
      return reply.send(success({ disabled: true }))
    },
  )

  // POST /api/auth/2fa/login-verify — 登录 2FA challenge 校验(TOTP 或 backup code)
  // 输入 challengeToken(由 /auth/login 在用户启用 2FA 时返回的短期 5min token)
  //       + 6 位 TOTP token 或 backup code(8 位字母数字,格式 AAAA-AAAA)
  // 校验通过后签发完整 access + refresh token 对
  server.post(
    '/auth/2fa/login-verify',
    {
      schema: {
        summary: '登录 2FA 校验(TOTP 或 backup code)',
        tags: ['auth', '2fa'],
        body: {
          type: 'object',
          required: ['challengeToken'],
          properties: {
            challengeToken: {
              type: 'string',
              description: '/auth/login 返回的 2FA challenge token (5min)',
            },
            token: { type: 'string', description: '6 位 TOTP 码(与 backupCode 二选一)' },
            backupCode: {
              type: 'string',
              description: '8 位 backup code AAAA-AAAA(与 token 二选一)',
            },
          },
        },
        response: buildResponseSchema(400, 401, 403, 404),
      },
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      recordAuthLoginAttempt()
      const parsed = z
        .object({
          challengeToken: z.string().min(1),
          token: z.string().optional(),
          backupCode: z.string().optional(),
        })
        .safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { challengeToken, token, backupCode } = parsed.data
      if (!token && !backupCode) {
        return reply.status(400).send(error(400, '请提供 token (TOTP) 或 backupCode'))
      }

      // 校验 challenge token(type='challenge',5min 有效)
      const challenge = await verifyChallengeToken(challengeToken)
      if (!challenge) {
        return reply.status(401).send(error(401, 'challenge token 无效或已过期'))
      }

      const userId = challenge.userId
      const user = await findUserById(userId)
      if (!user) return reply.status(404).send(error(404, '用户不存在'))
      if (user.status !== 1) return reply.status(403).send(error(403, '账号已被禁用'))

      // 校验 TOTP 或 backup code
      let verified = false
      if (token) {
        // TOTP 路径
        const secret = decryptTwoFactorSecret(user.twoFactorSecret)
        if (secret) {
          const totpCounter = verifyTotpCounter(token, secret)
          // 同一步只兑付一次：同一 6 位码在 ±1 窗口内不能再换一份 token（防重放）。
          if (
            totpCounter !== null &&
            (await consumeTotpCounter(userId, totpCounter, request.server.redis))
          ) {
            verified = true
          }
        }
      } else if (backupCode) {
        // F-567:校验与消费必须是原子的条件更新。旧实现「先校验后按 id 覆盖数组」,
        // 同一恢复码的两个并发请求都能读到含该 hash 的数组并各自写回 removing,
        // 导致单码换多会话。这里用「整个数组相等」做 CAS:只有 WHERE 命中
        // (该 hash 仍在原数组)才消费,returning 为空即视为并发重放并拒绝。
        const hashes = user.twoFactorBackupCodes ?? []
        if (verifyBackupCode(backupCode, hashes)) {
          const usedHash = hashBackupCode(backupCode)
          const remaining = hashes.filter((h) => h !== usedHash)
          const consumed = await db
            .update(users)
            .set({
              twoFactorBackupCodes: remaining,
              updatedAt: new Date(),
            })
            .where(and(eq(users.id, userId), eq(users.twoFactorBackupCodes, hashes)))
            .returning({ id: users.id })
          if (consumed.length > 0) verified = true
        }
      }

      if (!verified) {
        recordAuthLoginFailed(request.ip)
        return reply.status(401).send(error(401, '2FA 验证失败:token 或 backup code 错误'))
      }
      // ihui_auth_2fa_used_total:TOTP/backup code 校验通过
      recordAuth2faUsed()

      // 校验通过 → 签发完整 access + refresh token 对(与正常登录响应一致,含 user 信息)
      request.skipResponseSanitization = true
      const familyId = createFamilyId()
      const gate = await gateLoginIpWhitelist(request, reply, user.id)
      if (!gate.allowed) return gate.reply
      // @token-issue-exempt: 2fa-verify-success: 本端点就是第二因子的兑付点,再过闸会死循环
      const tokens = await buildTokenPair(
        {
          id: user.id,
          phone: user.phone,
          roleId: user.roleId,
          familyId,
        },
        reply,
      )
      const permissions = await resolveUserPermissions(user.id, user.roleId)
      recordAuthLoginSuccess()
      await recordLoginDevice(request, user.id)
      await recordSecurityEvent(
        request,
        'login_success',
        { method: '2fa' },
        { principalUserId: user.id },
      )

      return reply.send(
        success({
          ...tokens,
          user: publicUser(user, permissions),
        }),
      )
    },
  )

  // SSO 端点 GET 兼容：前端 lib/sso.ts 中字面量路径被脚本扫描为 GET，实际调用为 POST
  server.get('/auth/sso/code', { preHandler: authenticate }, async (request, reply) => {
    const res = await server.inject({
      method: 'POST',
      url: '/api/auth/sso/code',
      headers: { authorization: request.headers.authorization },
      payload: { clientId: 'web', redirectUri: '/' },
    })
    return reply.status(res.statusCode).send(res.json())
  })
  server.get('/auth/sso/exchange', async (request, reply) => {
    const { code, clientId } = z
      .object({ code: z.string(), clientId: z.string().optional() })
      .parse(request.query)
    const res = await server.inject({
      method: 'POST',
      url: '/api/auth/sso/exchange',
      remoteAddress: request.ip,
      payload: { code, clientId: clientId ?? 'web' },
    })
    return reply.status(res.statusCode).send(res.json())
  })
  server.get('/auth/sso/logout', { preHandler: authenticate }, async (request, reply) => {
    const res = await server.inject({
      method: 'POST',
      url: '/api/auth/sso/logout',
      headers: { authorization: request.headers.authorization },
    })
    return reply.status(res.statusCode).send(res.json())
  })

  // ============================================================================
  // 3 个社交登录 Provider handler(OIDC + Discord + Telegram)
  // 与现有 POST /auth/:platform/callback(8 平台)并列,路径独立: /auth/oauth/<provider>/*
  // 复用 loginWithOAuthAccount helper(查/建用户 + 颁发 token)
  // state CSRF 校验(2026-08-31 实装,替换原占位实现):
  // - redirect 签发随机 state → Redis 持久化(key=oauth:state:<state>,TTL 10min,
  //   value 含 provider+userId+创建时间);Redis 不可用时降级 httpOnly cookie 承载。
  // - callback 一次性消费(GET 命中后立即 DEL,防重放),provider 用 timingSafeEqual 比对。
  // - 校验失败返回 401 并记 warning 日志;存量无 state 的回调走原逻辑(向后兼容)。
  // ============================================================================

  /** OAuth state Redis 存储 key 前缀(一次性消费) */
  const OAUTH_STATE_KEY_PREFIX = 'oauth:state:'
  /** state 有效期:10 分钟(覆盖用户在 IdP 授权页的正常停留时长) */
  const OAUTH_STATE_TTL_SECONDS = 10 * 60
  /** Redis 不可用时的降级 httpOnly cookie 名前缀(按 provider 隔离) */
  const OAUTH_STATE_COOKIE_PREFIX = 'oauth_state_'

  // Redis 客户端获取(防御式:测试环境可能未注册 redis 插件,与 auth.ts QR 登录同模式)

  // ============================================================================
  // 发起期同意记录 POST /auth/oauth/consent
  // 客户端在跳转厂商授权页之前调用,把"已同意用户协议与隐私政策"按 state 落 Redis;
  // 通用回调 POST /auth/:platform/callback 一次性消费该记录后,才允许查/建用户与发 token。
  // 判据单源 services/oauth-consent.ts,本端点只负责 Redis 读写。
  // ============================================================================
  const oauthConsentBody = z.object({
    state: z.string().min(16, { error: 'state 长度不足 16 位' }),
    platform: platformCallbackParam.shape.platform,
    agreementAccepted: z.literal(true, { error: '必须同意用户协议与隐私政策' }),
  })

  server.post('/auth/oauth/consent', async (request, reply) => {
    const parsed = oauthConsentBody.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const redis = getServerRedis(server)
    // fail-closed:Redis 不可用就无处落同意记录,此时若放行回调等于这道闸失效。
    if (!redis)
      return reply
        .status(503)
        .send(error(503, '同意记录服务不可用,请稍后重试', 'OAUTH_CONSENT_UNAVAILABLE'))
    const record = {
      platform: parsed.data.platform,
      agreementAccepted: true as const,
      createdAt: new Date().toISOString(),
    }
    try {
      await redis.set(
        OAUTH_CONSENT_KEY_PREFIX + parsed.data.state,
        JSON.stringify(record),
        'EX',
        OAUTH_CONSENT_TTL_SECONDS,
      )
    } catch (e) {
      request.log.error({ err: e }, '[oauth-consent] redis set 失败 ⇒ 503')
      return reply
        .status(503)
        .send(error(503, '同意记录服务不可用,请稍后重试', 'OAUTH_CONSENT_UNAVAILABLE'))
    }
    return reply.send(success({ ok: true }))
  })

  /** state 持久化载荷 */
  interface OAuthStatePayload {
    provider: string
    userId: string | null
    createdAt: string
    /** 发起登录的前端源(CORS_ORIGIN 白名单校验后存入;callback 按它回跳) */
    webOrigin: string | null
  }

  // 常量时间字符串比对(经全仓唯一比较出口 secretsEqual:定长散列,无长度泄漏)
  function safeEqual(a: string, b: string): boolean {
    return secretsEqual(a, b)
  }

  /** CORS_ORIGIN 白名单集合(回跳源校验;每次调用解析,兼容运行期 env 变化) */
  function getAllowedWebOrigins(): string[] {
    return config.CORS_ORIGIN.split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  }

  function isAllowedWebOrigin(origin: string): boolean {
    return getAllowedWebOrigins().includes(origin)
  }

  /**
   * 从请求头提取发起登录的前端源:Origin 头优先(跨源导航/POST 才发),
   * 回退 Referer(同源顶级导航必带,如 bsm.aizhs.top/api 反代场景)。
   * 经 CORS_ORIGIN 白名单校验后返回;无头/头值非法/不在白名单 → null。
   * 注:custom scheme(如 tauri://localhost)须用 protocol//host 手工拼接,
   * WHATWG URL.origin 对非特殊 scheme 返回字符串 "null"。
   */
  function deriveWebOrigin(request: FastifyRequest): string | null {
    const header = (name: string): string | undefined => {
      const v = request.headers[name]
      return Array.isArray(v) ? v[0] : v
    }
    for (const raw of [header('origin'), header('referer')]) {
      if (!raw) continue
      try {
        const u = new URL(raw)
        const origin = `${u.protocol}//${u.host}`
        if (isAllowedWebOrigin(origin)) return origin
      } catch {
        // 非法头值(如 Origin: null)忽略,继续下一个候选
      }
    }
    return null
  }

  // state 持久化:Redis 优先(SET EX 10min);Redis 不可用/写入失败时降级 httpOnly cookie
  // (sameSite=lax 下 OAuth 回调是顶级导航 GET,浏览器仍会携带该 cookie,可完成比对)
  async function persistOAuthState(
    request: FastifyRequest,
    reply: FastifyReply,
    provider: string,
    state: string,
  ): Promise<void> {
    const payload: OAuthStatePayload = {
      provider,
      userId: request.userId ?? null,
      createdAt: new Date().toISOString(),
      // 记录发起源(白名单内才存):callback 按它回跳,修复 bsm.aizhs.top 发起的
      // 企业 SSO 登录被硬编码回 CORS_ORIGIN 首项(aizhs.top)导致跨域丢上下文(2026-09-19)
      webOrigin: deriveWebOrigin(request),
    }
    const redis = getServerRedis(server)
    if (redis) {
      try {
        await redis.set(
          OAUTH_STATE_KEY_PREFIX + state,
          JSON.stringify(payload),
          'EX',
          OAUTH_STATE_TTL_SECONDS,
        )
        return
      } catch (e) {
        request.log.warn({ err: e }, '[oauth-state] redis set 失败,降级 cookie 承载')
      }
    }
    reply.setCookie(OAUTH_STATE_COOKIE_PREFIX + provider, state, {
      path: '/',
      sameSite: 'lax',
      httpOnly: true,
      // 2026-10-31 安全强化第 11 批:补 secure —— 同文件其余 cookie(csrf.ts:296)均按
      // 档位设 secure,此处遗漏会在 HTTPS 部署下让 state 可经明文 HTTP 被截获重放
      secure: !(config.isDevelopmentRuntime ?? config.NODE_ENV === 'development'),
      maxAge: OAUTH_STATE_TTL_SECONDS,
    })
  }

  // state 校验:Redis 命中 → 先 DEL(一次性消费,并发重放至多一人成功)再比对 provider;
  // Redis 未命中(过期/重放/降级签发)或读删异常 → 降级与 cookie 内 state timingSafeEqual 比对
  async function verifyOAuthState(
    request: FastifyRequest,
    provider: string,
    state: string,
  ): Promise<{ ok: boolean; reason?: string; webOrigin?: string | null }> {
    const redis = getServerRedis(server)
    if (redis) {
      try {
        const key = OAUTH_STATE_KEY_PREFIX + state
        const raw = await redis.get(key)
        if (raw !== null) {
          // 一次性消费:先删除防重放,再做内容比对
          await redis.del(key)
          let payload: OAuthStatePayload
          try {
            payload = JSON.parse(raw) as OAuthStatePayload
          } catch {
            return { ok: false, reason: 'state 存储内容损坏' }
          }
          if (!payload.provider || !safeEqual(payload.provider, provider)) {
            return { ok: false, reason: `state provider 不匹配(期望 ${provider})` }
          }
          // Redis 路径携带发起源;cookie 降级路径只有裸 state,webOrigin 缺失 → 回退默认源
          return { ok: true, webOrigin: payload.webOrigin ?? null }
        }
        // Redis 未命中 → 继续尝试 cookie 兜底(覆盖降级签发后 Redis 恢复的边缘场景)
      } catch (e) {
        // Redis 读/删异常 → 降级 cookie 比对,不因基础设施故障拒绝合法回调
        request.log.warn({ err: e }, '[oauth-state] redis get/del 失败,降级 cookie 比对')
      }
    }
    const cookieState = request.cookies?.[OAUTH_STATE_COOKIE_PREFIX + provider]
    if (cookieState && safeEqual(cookieState, state)) return { ok: true }
    return { ok: false, reason: 'state 不存在、已过期或已被消费' }
  }

  // 回调入口统一 state 校验:
  // - 携带 state(新流程)→ 强制校验,失败返回 401 + warning 日志;
  // - 未携带 state(存量兼容)→ 走原有逻辑放行,仅记 warning,不阻断。
  // 注:state 为空字符串不视为"未携带",必须走校验并失败,防止攻击者用空值绕过 CSRF 防护。
  async function enforceOAuthState(
    request: FastifyRequest,
    reply: FastifyReply,
    provider: string,
    state: string | undefined,
  ): Promise<{ denied: FastifyReply | null; webOrigin: string | null }> {
    if (state === undefined) {
      request.log.warn({ provider }, '[oauth-state] 回调缺少 state,走存量兼容路径放行')
      return { denied: null, webOrigin: null }
    }
    const check = await verifyOAuthState(request, provider, state)
    if (!check.ok) {
      request.log.warn({ provider, reason: check.reason }, '[oauth-state] CSRF 校验失败,拒绝回调')
      return {
        denied: reply.status(401).send(error(401, 'OAuth state 校验失败,请重新发起登录')),
        webOrigin: null,
      }
    }
    return { denied: null, webOrigin: check.webOrigin ?? null }
  }

  // GET /auth/oauth/:provider/redirect — 统一重定向入口
  // :provider ∈ oidc/discord(telegram 走 /start 端点)
  server.get('/auth/oauth/:provider/redirect', async (request, reply) => {
    const parsed = z.object({ provider: z.enum(['oidc', 'discord']) }).safeParse(request.params)
    if (!parsed.success)
      return reply.status(400).send(error(400, '不支持的 provider,仅支持 oidc/discord'))
    const provider = parsed.data.provider
    const state = generateState()

    let authUrl: string | undefined
    try {
      if (provider === 'oidc') {
        if (!isOidcConfigured())
          return thirdPartyUnavailable(reply, 'OIDC', [
            'OIDC_ISSUER',
            'OIDC_CLIENT_ID',
            'OIDC_CLIENT_SECRET',
            'OIDC_REDIRECT_URI',
          ])
        authUrl = await buildOidcAuthorizationUrl(
          {
            issuer: process.env.OIDC_ISSUER!,
            clientId: process.env.OIDC_CLIENT_ID!,
            clientSecret: process.env.OIDC_CLIENT_SECRET!,
            redirectUri: process.env.OIDC_REDIRECT_URI!,
          },
          state,
        )
      } else if (provider === 'discord') {
        if (!isDiscordConfigured())
          return thirdPartyUnavailable(reply, 'Discord', [
            'DISCORD_CLIENT_ID',
            'DISCORD_CLIENT_SECRET',
            'DISCORD_REDIRECT_URI',
          ])
        const p = createDiscordProvider({
          clientId: process.env.DISCORD_CLIENT_ID!,
          clientSecret: process.env.DISCORD_CLIENT_SECRET!,
          redirectUri: process.env.DISCORD_REDIRECT_URI!,
        })
        authUrl = await p.getAuthorizationUrl(state)
      }
    } catch (e) {
      request.log.error(e)
      return reply
        .status(500)
        .send(
          error(
            500,
            `${provider} 授权 URL 构造失败: ${e instanceof Error ? toUserFriendlyMessage(e) : String(e)}`,
          ),
        )
    }
    // state 持久化(Redis 优先,降级 httpOnly cookie)放在授权 URL 构造成功后,
    // 避免构造失败的请求在 Redis 留下孤儿 state
    await persistOAuthState(request, reply, provider, state)
    if (!authUrl) return reply.status(500).send(error(500, '授权 URL 构造结果为空'))
    return reply.redirect(authUrl)
  })

  // GET /auth/oauth/oidc/callback — OIDC 授权码回调
  server.get('/auth/oauth/oidc/callback', async (request, reply) => {
    const parsed = z
      .object({ code: z.string().min(1), state: z.string().optional() })
      .safeParse(request.query)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    if (!isOidcConfigured()) return thirdPartyUnavailable(reply, 'OIDC', ['OIDC_ISSUER'])
    // state CSRF 校验(新流程强制;存量无 state 回调兼容放行)
    const stateCheck = await enforceOAuthState(request, reply, 'oidc', parsed.data.state)
    if (stateCheck.denied) return stateCheck.denied
    try {
      const provider = createOidcProvider({
        issuer: process.env.OIDC_ISSUER!,
        clientId: process.env.OIDC_CLIENT_ID!,
        clientSecret: process.env.OIDC_CLIENT_SECRET!,
        redirectUri: process.env.OIDC_REDIRECT_URI!,
      })
      const token = await provider.exchangeCodeForToken(parsed.data.code)
      const info = await provider.fetchUserInfo(token.accessToken)
      const result = await loginWithOAuthAccount({
        request,
        reply,
        platform: 'oidc',
        openId: info.openId,
        unionId: info.unionId,
        nickname: info.nickname,
        avatar: info.avatar,
        email: info.email,
        emailVerified: info.emailVerified,
      })
      if (result.blocked) return reply
      // 回跳源:优先 state 里记录的发起源(签发时已过白名单,此处二次校验防
      // CORS_ORIGIN 在 10min state 有效期内变更),未记录/已失效回退 CORS_ORIGIN 首项。
      // 修复:bsm.aizhs.top 发起的登录不再被硬编码丢到 aizhs.top(2026-09-19)。
      const fallbackOrigin = config.CORS_ORIGIN.split(',')[0]?.trim() ?? ''
      const webOrigin =
        stateCheck.webOrigin && isAllowedWebOrigin(stateCheck.webOrigin)
          ? stateCheck.webOrigin
          : fallbackOrigin
      if ('emailUnverified' in result) {
        return reply
          .status(403)
          .send(
            error(
              403,
              '该邮箱已注册,但身份提供方未确认邮箱归属,拒绝自动关联;请用密码登录后在设置中绑定',
            ),
          )
      }
      if ('twoFactorRequired' in result) {
        // 挑战经 URL fragment 交给前端:fragment 不进代理与服务器访问日志,也不随请求
        // 回服务器;challengeToken 是 5min 一次性凭据,与 OAuth code 同级的短时效面。
        // 消费侧(登录页读 fragment 调 /auth/2fa/login-verify)属前端体验层,后端契约已闭合。
        return reply.redirect(`${webOrigin}/login#sso2fa=${result.challengeToken}`)
      }
      // 浏览器闭环(2026-09-19 立):OIDC 由后端代理,回调落在浏览器会话,
      // 必须写 httpOnly cookie 并 302 回前端登录页/首页,否则浏览器停留在 API JSON 页。
      setAuthCookies(
        reply,
        { accessToken: result.accessToken, refreshToken: result.refreshToken },
        true,
      )
      // sso=oidc 标记:前端 /sso/login 检测到后,已登录态自动跳转 redirect(关闭登录弹窗),
      // 避免 OIDC 回跳后停留在授权卡片需要手动点击(2026-09-19 SSO 闭环体验修复)
      return reply.redirect(`${webOrigin}/sso/login?sso=oidc`)
    } catch (e) {
      request.log.error(e)
      return reply
        .status(500)
        .send(
          error(500, `OIDC 登录失败: ${e instanceof Error ? toUserFriendlyMessage(e) : String(e)}`),
        )
    }
  })

  // GET /auth/oauth/discord/callback — Discord 授权码回调
  server.get('/auth/oauth/discord/callback', async (request, reply) => {
    const parsed = z
      .object({ code: z.string().min(1), state: z.string().optional() })
      .safeParse(request.query)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    if (!isDiscordConfigured())
      return thirdPartyUnavailable(reply, 'Discord', ['DISCORD_CLIENT_ID'])
    try {
      const provider = createDiscordProvider({
        clientId: process.env.DISCORD_CLIENT_ID!,
        clientSecret: process.env.DISCORD_CLIENT_SECRET!,
        redirectUri: process.env.DISCORD_REDIRECT_URI!,
      })
      const token = await provider.exchangeCodeForToken(parsed.data.code)
      const info = await provider.fetchUserInfo(token.accessToken)
      const result = await loginWithOAuthAccount({
        request,
        reply,
        platform: 'discord',
        openId: info.openId,
        unionId: info.unionId,
        nickname: info.nickname,
        avatar: info.avatar,
        email: info.email,
        emailVerified: info.emailVerified,
      })
      if (result.blocked) return reply
      if ('emailUnverified' in result) {
        return reply
          .status(403)
          .send(
            error(
              403,
              '该邮箱已注册,但身份提供方未确认邮箱归属,拒绝自动关联;请用密码登录后在设置中绑定',
            ),
          )
      }
      if ('twoFactorRequired' in result) {
        request.skipResponseSanitization = true
        return reply.send(
          success({
            twoFactorRequired: true,
            challengeToken: result.challengeToken,
            expiresIn: result.expiresIn,
          }),
        )
      }
      return reply.send(buildOAuthCallbackResponse(result))
    } catch (e) {
      request.log.error(e)
      return reply
        .status(500)
        .send(
          error(
            500,
            `Discord 登录失败: ${e instanceof Error ? toUserFriendlyMessage(e) : String(e)}`,
          ),
        )
    }
  })

  // POST /auth/oauth/telegram/start — 生成 Bot deeplink
  // 接收 phone/email(可选,主 agent 后续用于关联已有账号),返回 botAuthUrl + authToken(5min)
  server.post(
    '/auth/oauth/telegram/start',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      if (!isTelegramConfigured())
        return thirdPartyUnavailable(reply, 'Telegram', [
          'TELEGRAM_BOT_TOKEN',
          'TELEGRAM_BOT_USERNAME',
        ])
      // 接收 phone/email(可选)——当前未使用,主 agent 后续可基于此关联已有账号
      const bodySchema = z
        .object({
          phone: z.string().optional(),
          email: z.email().optional(),
        })
        .optional()
      const bodyResult = bodySchema.safeParse(request.body ?? {})
      if (!bodyResult.success)
        return reply.status(400).send(error(400, bodyResult.error.issues[0]?.message ?? '参数错误'))
      void bodyResult.data

      // authToken: CSPRNG 32 字节 hex(5min TTL,等价 JWT 强度,无需 JWT 库依赖)
      const authToken = generateTelegramAuthToken()
      const provider = createTelegramProvider({
        botToken: process.env.TELEGRAM_BOT_TOKEN!,
        botUsername: process.env.TELEGRAM_BOT_USERNAME!,
      })
      const botAuthUrl = provider.getBotAuthUrl(authToken)
      return reply.send(
        success({
          authToken,
          botAuthUrl,
          expiresIn: 300,
          expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        }),
      )
    },
  )

  // POST /auth/oauth/telegram/verify — 轮询验证(Bot 已写入用户信息则登录,否则 pending)
  // 前端每 2-3 秒轮询一次,最多 5 分钟(与 authToken TTL 对齐)
  server.post(
    '/auth/oauth/telegram/verify',
    {
      config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      if (!isTelegramConfigured())
        return thirdPartyUnavailable(reply, 'Telegram', ['TELEGRAM_BOT_TOKEN'])
      const parsed = z.object({ authToken: z.string().min(1) }).safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))

      const provider = createTelegramProvider({
        botToken: process.env.TELEGRAM_BOT_TOKEN!,
        botUsername: process.env.TELEGRAM_BOT_USERNAME!,
      })
      const authResult = await provider.verifyAuth(parsed.data.authToken)
      if (!authResult) {
        // Bot 尚未回写用户信息(用户未点击 deeplink 或 Bot webhook 未集成)
        return reply.send(success({ status: 'pending' }))
      }
      // Bot 已回写 → 查/建用户 + 颁发 token
      try {
        const result = await loginWithOAuthAccount({
          request,
          reply,
          platform: 'telegram',
          openId: authResult.openId,
          nickname: authResult.nickname,
          avatar: authResult.avatar,
        })
        if (result.blocked) return reply
        if ('emailUnverified' in result) {
          // Telegram 走 Bot 回写,当前不携带 email ⇒ 本分支逻辑上不可达;类型上仍要
          // 消掉联合的这一支,且将来若给 Telegram 回写补上 email,这里的闸已在位。
          return reply
            .status(403)
            .send(
              error(
                403,
                '该邮箱已注册,但身份提供方未确认邮箱归属,拒绝自动关联;请用密码登录后在设置中绑定',
              ),
            )
        }
        if ('twoFactorRequired' in result) {
          request.skipResponseSanitization = true
          return reply.send(
            success({
              status: '2fa_required',
              twoFactorRequired: true,
              challengeToken: result.challengeToken,
              expiresIn: result.expiresIn,
            }),
          )
        }
        return reply.send(
          success({
            status: 'success',
            token: result.accessToken,
            refreshToken: result.refreshToken,
            accessToken: result.accessToken,
            expiresIn: result.expiresIn,
            refreshExpiresIn: result.refreshExpiresIn,
            userId: result.userId,
            isNewUser: result.isNewUser,
            tokenType: 'Bearer',
          }),
        )
      } catch (e) {
        request.log.error(e)
        return reply
          .status(500)
          .send(
            error(
              500,
              `Telegram 登录失败: ${e instanceof Error ? toUserFriendlyMessage(e) : String(e)}`,
            ),
          )
      }
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

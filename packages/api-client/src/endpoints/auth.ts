// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ApiResult } from '@ihui/types'

import { fetchApi } from '../client.js'

// =============================================================================
// 认证核心类型
// =============================================================================

export interface AuthUser {
  id: string
  phone?: string
  email?: string
  username?: string
  nickname?: string
  avatar?: string
  bio?: string
  gender?: number
  birthday?: string
  familyId?: string
  roleId?: number
  status?: number
  isVip?: number
  /** 身份类型:normal 普通 / vip 会员 / trader 操盘手(操盘手充值档位高亮用) */
  identityType?: string
  level?: number
  inviteCode?: string
  parentId?: string
  createdAt?: string
  updatedAt?: string
  permissions?: string[]
}

export interface LoginResult {
  accessToken: string
  refreshToken: string
  expiresIn: number
  refreshExpiresIn: number
  user: AuthUser
}

export type SmsScene = 'register' | 'login' | 'reset' | 'phone-binding'

// =============================================================================
// OAuth 平台类型(8 平台第三方登录,mobile-rn 原生 SDK 授权配套)
// =============================================================================

/** OAuth 平台枚举(对齐后端 apps/api/src/routes/auth-extended.ts 第 2047 行 8 平台回调) */
export type OAuthPlatform =
  'google' | 'apple' | 'dingtalk' | 'enterpriseWechat' | 'wechat' | 'feishu' | 'github' | 'alipay'

/** 各 OAuth 平台配置状态(GET /auth/oauth-status 返回体) */
export interface OAuthStatus {
  google: boolean
  apple: boolean
  dingtalk: boolean
  enterpriseWechat: boolean
  wechat: boolean
  feishu: boolean
  github: boolean
  alipay: boolean
  /**
   * 服务器按**请求来源 IP** 判出的登录呈现地区(2026-10-27 立)。
   * 值域与判据权威住在 apps/api/src/services/login-region.ts(本包零依赖,不 import 它);
   * null / 缺键 = 未判定,消费方必须回落到更粗的判据(界面语言),不得当成海外或国内。
   * 用途只有一个:登录界面把哪几种方式排在前面。不得用于鉴权、限流或风控。
   */
  loginRegion?: 'domestic' | 'overseas' | null
}

/** Google Android id_token 验证返回的用户信息 */
export interface GoogleUserInfo {
  openId: string
  email?: string
  name?: string
  picture?: string
}

// =============================================================================
// 运营商一键登录
// =============================================================================

/** 运营商(一键登录通道)枚举:flashverify 闪验 / cmcc 移动 / cucc 联通 / ctcc 电信 */
export type CarrierOperator = 'flashverify' | 'cmcc' | 'cucc' | 'ctcc'

export interface CarrierOneClickLoginParams {
  /** 运营商 SDK 校验成功后下发的 accessCode(闪验) 或 网关 token */
  accessToken: string
  /** 通道运营商:flashverify 闪验 / cmcc 移动 / cucc 联通 / ctcc 电信 */
  operator: CarrierOperator
  /** 场景标识,默认 one_click_login(一键登录) */
  sceneType?: 'one_click_login'
}

// =============================================================================
// 登录(3 种方式 + 别名兼容)
// =============================================================================

/** 账号密码登录(手机号/邮箱/用户名) — POST /auth/login
 *  turnstileToken 为 Cloudflare Turnstile 人机验证 token(可选,后端未配置 TURNSTILE_SECRET_KEY 时放行)。
 *  2026-08-01 P0 契约修复:原字段名 captcha 与后端 preHandler 期望的 turnstileToken 不一致,导致验证码无效。
 */
export async function loginByAccount(
  account: string,
  password: string,
  turnstileToken?: string,
): Promise<ApiResult<LoginResult>> {
  const body: Record<string, string> = { account, password }
  if (turnstileToken) body.turnstileToken = turnstileToken
  return withTransientLoginRetry(() =>
    fetchApi<LoginResult>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  )
}

/**
 * 登录只在「服务端没有给出任何认证结论」时补打一次：5xx / 网关裸错 / 网络中断。
 *
 * 2026-12-01 2× 真机：公网域名偶发命中坏边缘，App 登录横幅直接「服务器错误」；
 * 同一秒从主机 curl 同一接口 200，说明账号与密码无问题，是入口瞬时故障。
 * 401/403/429 等带认证或限流结论的响应**绝不重试**——重试只会多消耗密码尝试次数、
 * 把「密码错」伪装成「网络抖动」，这里只对 5xx 与无 status 的传输失败补一次。
 */
async function withTransientLoginRetry(
  run: () => Promise<ApiResult<LoginResult>>,
): Promise<ApiResult<LoginResult>> {
  const first = await run()
  if (first.success) return first
  const transient =
    (typeof first.status === 'number' && first.status >= 500) ||
    (first.status === undefined &&
      /网络|超时|服务暂不可用|服务器开小差|网关|failed to fetch|timeout|error code:\s*5\d\d/i.test(
        first.error ?? '',
      ))
  if (!transient) return first
  await new Promise((resolve) => setTimeout(resolve, 700))
  return run()
}

/** 手机号密码登录(小程序别名) — POST /auth/login/password */
export async function loginByPhone(
  phone: string,
  password: string,
): Promise<ApiResult<LoginResult>> {
  return withTransientLoginRetry(() =>
    fetchApi<LoginResult>('/api/auth/login/password', {
      method: 'POST',
      body: JSON.stringify({ phone, password }),
    }),
  )
}

/** 手机号验证码登录 — POST /auth/login/sms */
export async function loginBySms(phone: string, code: string): Promise<ApiResult<LoginResult>> {
  return fetchApi<LoginResult>('/api/auth/login/sms', {
    method: 'POST',
    body: JSON.stringify({ phone, code }),
  })
}

/** 微信登录 — POST /auth/login/wechat(需配置 WECHAT_APPID/SECRET) */
export async function loginByWechat(code: string): Promise<ApiResult<LoginResult>> {
  return fetchApi<LoginResult>('/api/auth/login/wechat', {
    method: 'POST',
    body: JSON.stringify({ code }),
  })
}

/**
 * 登录 2FA 二次校验 — POST /auth/2fa/login-verify(2026-08-06 立)
 * 用户启用 2FA 时,/auth/login 返回 { twoFactorRequired:true, challengeToken },
 * 前端收集 TOTP(6 位)或备用码(AAAA-AAAA)后调用本接口完成登录。
 * code 为 6 位数字 → token;否则按备用码处理(8 位字母数字,可含连字符)。
 */
export async function verifyTwoFactorLogin(
  challengeToken: string,
  code: string,
): Promise<ApiResult<LoginResult>> {
  const trimmed = code.trim()
  const isTotp = /^\d{6}$/.test(trimmed)
  return fetchApi<LoginResult>('/api/auth/2fa/login-verify', {
    method: 'POST',
    body: JSON.stringify(
      isTotp
        ? { challengeToken, token: trimmed }
        : { challengeToken, backupCode: trimmed.toUpperCase() },
    ),
  })
}

/** 运营商一键登录 — POST /auth/login/carrier
 *  客户端(如 mobile-rn 闪验/网关 SDK)完成本机手机号校验后,携带运营商下发的
 *  accessToken / operator 换取 JWT(返回结构与其它登录函数一致:token + user)。
 */
export async function loginByCarrierOneClick(
  params: CarrierOneClickLoginParams,
): Promise<ApiResult<LoginResult>> {
  const body: CarrierOneClickLoginParams = {
    accessToken: params.accessToken,
    operator: params.operator,
    sceneType: params.sceneType ?? 'one_click_login',
  }
  return fetchApi<LoginResult>('/api/auth/login/carrier', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

// =============================================================================
// 注册 / 登出 / 刷新 / 验证码
// =============================================================================

/** 注册 — POST /auth/register
 *  2026-08-01 P0 契约修复:captcha → turnstileToken,对齐后端 Turnstile preHandler 字段名。
 */
export async function register(
  phone: string,
  password: string,
  code?: string,
  invitationCode?: string,
  account?: string,
  turnstileToken?: string,
): Promise<ApiResult<LoginResult>> {
  const body: Record<string, string | undefined> = { phone, password, code, invitationCode }
  if (account) body.account = account
  if (turnstileToken) body.turnstileToken = turnstileToken
  return fetchApi<LoginResult>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

/**
 * 登出(吊销 refreshToken) — POST /auth/logout
 *
 * G-1058614(2026-10-05):形参由必选改可选 —— P2-18 cookie 化后浏览器端读不到
 * refresh_token,共享层 `use-auth` 原先因此**整个跳过**这次调用(见该文件的注记),
 * 服务端会话登出后仍可续签。缺省即 cookie 模式:**不带 refreshToken 字段**。
 *
 * 为什么缺省时发 `{}` 而不是像 `refresh` 那样发空字符串:后端 `logoutSchema` 是
 * `z.string().min(1).optional()` —— 空串会被 `min(1)` 判失败 ⇒ 400,反而把 cookie 兜底
 * 挡在门外;`{}`(optional 缺席)才走到 `bodyToken = undefined` 的 cookie 分支。
 * 而 /refresh 那条空串绕行是**后端路由 schema 仍 required** 时期的产物,不要照抄到这里。
 */
export async function logout(refreshToken?: string): Promise<ApiResult<{ revoked: boolean }>> {
  const body: { refreshToken?: string } = refreshToken ? { refreshToken } : {}
  return fetchApi<{ revoked: boolean }>('/api/auth/logout', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

/** 刷新 accessToken — POST /auth/refresh
 *  P2-18 修复(2026-08-06):refreshToken 参数改为可选。
 *  - 传入 refreshToken:body 携带(兼容旧调用方,如 tokenUtils 自动续期)
 *  - 不传:body 传空字符串 refreshToken,由后端判空后回退到 httpOnly refresh_token cookie
 *    (浏览器自动附带),用于页面刷新后静默恢复登录态(use-auth-bootstrap)。
 *    说明:不传空对象 `{}` 是因为后端路由 schema 仍声明 required:['refreshToken']
 *    (apps/api/src/routes/auth.ts:1138),空对象会被 Fastify 400 拦截;
 *    空字符串能通过路由 schema(string 无 minLength),再由 handler 的 zod(min(1)) 判空
 *    走到 cookie 兜底分支。
 *
 * @deprecated 2026-09-04 起,客户端续期请改用 `refreshAccessTokenOnce`(@ihui/api-client
 *   全局单例)。本函数是裸 endpoint 调用,绕过单例去重,并发 401 时各发一次 /auth/refresh
 *   会触发后端 refresh token 单次轮转 + RFC 6749 §10.4 family 吊销 → 登录态静默丢失
 *   (刷新风暴)。仅保留给无单例机制的独立端(如 extension 的 chrome.alarms 定时器续期,
 *   其 doRefresh 内部已有独立 inFlight 去重)。其余调用点见
 *   scripts/check-auth-refresh-singleton.mjs 静态守门拦截。
 */
export async function refreshAccessToken(refreshToken?: string): Promise<ApiResult<LoginResult>> {
  return fetchApi<LoginResult>('/api/auth/refresh', {
    method: 'POST',
    body: JSON.stringify(refreshToken ? { refreshToken } : { refreshToken: '' }),
  })
}

/** 发送短信验证码 — POST /auth/sms/send */
export async function sendSmsCode(
  phone: string,
  scene: SmsScene = 'login',
): Promise<ApiResult<{ sent: boolean; expiresIn?: number; code?: string }>> {
  return fetchApi<{ sent: boolean; expiresIn?: number; code?: string }>('/api/auth/sms/send', {
    method: 'POST',
    body: JSON.stringify({ phone, scene }),
  })
}

/** 获取当前用户信息 — GET /auth/me */
export async function getMe(): Promise<ApiResult<{ user: AuthUser }>> {
  return fetchApi<{ user: AuthUser }>('/api/auth/me', {
    method: 'GET',
  })
}

// =============================================================================
// 换绑手机(已有功能)
// =============================================================================

export async function sendChangePhoneOldCode(): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>('/api/auth/change-phone/send-old-code', {
    method: 'POST',
  })
}

export async function verifyChangePhoneOldCode(
  code: string,
): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>('/api/auth/change-phone/verify-old-code', {
    method: 'POST',
    body: JSON.stringify({ code }),
  })
}

export async function sendChangePhoneNewCode(
  phone: string,
): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>('/api/auth/change-phone/send-new-code', {
    method: 'POST',
    body: JSON.stringify({ phone }),
  })
}

export async function changePhone(
  phone: string,
  code: string,
): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>('/api/auth/change-phone/confirm', {
    method: 'POST',
    body: JSON.stringify({ phone, code }),
  })
}

// =============================================================================
// 钉钉 / 企业微信 扫码登录
// =============================================================================

export async function getDingtalkAuthUrl(): Promise<ApiResult<{ authUrl: string }>> {
  return fetchApi<{ authUrl: string }>('/api/auth/dingtalk/auth-url')
}

export async function dingtalkLogin(code: string): Promise<ApiResult<LoginResult>> {
  return fetchApi<LoginResult>(`/api/auth/dingtalk/login?code=${encodeURIComponent(code)}`)
}

export async function wecomLogin(code: string): Promise<ApiResult<LoginResult>> {
  return fetchApi<LoginResult>(
    `/api/auth/login/enterprise/pc/wxCode?code=${encodeURIComponent(code)}`,
  )
}

/**
 * 本站 App 扫码登录 — 手机端确认(需已登录态)。
 *
 * PC 展示二维码 → 手机扫码拿到 ticket → 调本端点把 ticket 置为 confirmed,
 * PC 轮询 /auth/qr/status 取 token 对。ticket 的解析判据走
 * `@ihui/shared/auth/qr-login-ticket` 的 parseQrLoginTicket,端内不另写正则。
 */
export async function confirmQrLogin(ticket: string): Promise<ApiResult<{ confirmed: boolean }>> {
  return fetchApi<{ confirmed: boolean }>('/api/auth/qr/confirm', {
    method: 'POST',
    body: JSON.stringify({ ticket }),
  })
}

// =============================================================================
// 用户名登录 / 邮箱验证码 / 重置密码 / 注册邮箱
// (2026-07-27 补建:消除 web 端 login 表单直 fetch,统一走 api-client)
// =============================================================================

/** 用户名密码登录 — POST /auth/login/username */
export async function loginByUsername(
  username: string,
  password: string,
): Promise<ApiResult<LoginResult>> {
  return fetchApi<LoginResult>('/api/auth/login/username', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  })
}

/**
 * 发送验证码(手机/邮箱通用) — POST /auth/send-code
 * body 字段名按 method 动态决定(phone → {phone, scene} / email → {email, scene})
 *
 * 2026-10-27:支持携带人机验证 token(turnstileToken = Cloudflare Turnstile,
 * captchaToken = /api/security/challenge 挑战换的一次性 token)。
 * 服务端 escalate 模式下超频后强制要求;带 token 即校验,无效必拒。
 */
export async function sendCode(
  method: 'phone' | 'email',
  target: string,
  scene: SmsScene = 'login',
  options?: { turnstileToken?: string; captchaToken?: string },
): Promise<ApiResult<{ sent: boolean }>> {
  const turnstileToken = options?.turnstileToken
  const captchaToken = options?.captchaToken
  // 空串不当作"已带 token":服务端 escalate 档是"带 token 即校验、无效必拒",
  // 把 '' 透上去只会让正常用户收到一个无法自助的人机验证失败。
  const tokenFields =
    typeof turnstileToken === 'string' && turnstileToken.length > 0
      ? { turnstileToken }
      : typeof captchaToken === 'string' && captchaToken.length > 0
        ? { captchaToken }
        : {}
  return fetchApi<{ sent: boolean }>('/api/auth/send-code', {
    method: 'POST',
    body: JSON.stringify({ [method]: target, scene, ...tokenFields }),
  })
}

/** 重置密码 — POST /auth/reset-password */
export async function resetPassword(input: {
  method: 'phone' | 'email'
  target: string
  code: string
  newPassword: string
}): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 发送邮箱验证码 — POST /auth/email/code */
export async function sendEmailCode(
  email: string,
  scene: SmsScene = 'register',
): Promise<ApiResult<{ sent: boolean }>> {
  return fetchApi<{ sent: boolean }>('/api/auth/email/code', {
    method: 'POST',
    body: JSON.stringify({ email, scene }),
  })
}

/** 邮箱验证码登录 — POST /auth/login/email(对齐 ui-react LoginApiClient 契约) */
export async function loginByEmailCode(
  email: string,
  code: string,
): Promise<ApiResult<LoginResult>> {
  return fetchApi<LoginResult>('/api/auth/login/email', {
    method: 'POST',
    body: JSON.stringify({ email, code }),
  })
}

/** 邮箱注册 — POST /auth/register/email(只发送后端必需字段,confirmPassword 由前端校验) */
export async function registerByEmail(
  email: string,
  code: string,
  password: string,
): Promise<ApiResult<LoginResult>> {
  return fetchApi<LoginResult>('/api/auth/register/email', {
    method: 'POST',
    body: JSON.stringify({ email, code, password }),
  })
}

// =============================================================================
// OAuth 第三方登录(8 平台统一回调 + Google Android id_token 验证)
// 对接 apps/api/src/routes/auth-extended.ts,mobile-rn 原生 SDK 授权配套
// =============================================================================

/** 查询各 OAuth 平台配置状态 — GET /auth/oauth-status
 *  返回 8 平台(google/apple/dingtalk/enterpriseWechat/wechat/feishu/github/alipay)的启用状态,
 *  前端按需渲染登录按钮(后端未配置 client_id/secret 的平台返回 false)。
 */
export async function getOAuthStatus(): Promise<ApiResult<OAuthStatus>> {
  return fetchApi<OAuthStatus>('/api/auth/oauth-status', { method: 'GET' })
}

/** OAuth 通用回调 — POST /auth/:platform/callback
 *  支持 8 平台:google/apple/dingtalk/enterpriseWechat/wechat/feishu/github/alipay。
 *  前端通过 expo-web-browser 或原生 SDK 拿到授权 code 后调用此端点换取 JWT。
 *  body: { code: string, state: string },返回 LoginResult(accessToken/refreshToken/user)。
 */
export async function oauthCallback(
  platform: OAuthPlatform,
  code: string,
  state: string,
): Promise<ApiResult<LoginResult>> {
  return fetchApi<LoginResult>(`/api/auth/${platform}/callback`, {
    method: 'POST',
    body: JSON.stringify({ code, state }),
  })
}

/** OAuth 发起期协议同意记录 — POST /auth/oauth/consent
 *  服务端对通用回调 `POST /auth/:platform/callback` 是 fail-closed 闸:只认发起期已落 Redis
 *  且绑定 state 的同意记录(回调时一次性消费)。各端在**打开授权会话前**必须先调本端点;
 *  返回非 ok 即中止授权,不得先开浏览器再补记录。
 *  body: { state, platform, agreementAccepted: true };成功 { ok: true };Redis 不可用 503。
 */
export async function recordOAuthConsent(
  platform: OAuthPlatform,
  state: string,
  agreementAccepted: boolean,
): Promise<ApiResult<{ ok: boolean }>> {
  return fetchApi<{ ok: boolean }>('/api/auth/oauth/consent', {
    method: 'POST',
    body: JSON.stringify({ state, platform, agreementAccepted }),
  })
}

/** Google Android id_token 验证 — GET /auth/google/android/wxCode?id_token=xxx
 *  Android 端通过 @react-native-google-signin/google-signin 拿到 id_token 后调此端点,
 *  后端调用 Google OAuth2 tokeninfo 验证并返回 GoogleUserInfo(openId/email/name/picture)。
 */
export async function verifyGoogleIdToken(idToken: string): Promise<ApiResult<GoogleUserInfo>> {
  return fetchApi<GoogleUserInfo>(
    `/api/auth/google/android/wxCode?id_token=${encodeURIComponent(idToken)}`,
    { method: 'GET' },
  )
}

// ===================== SSO 授权码(2026-08-27 立,App→Web 会话打通) =====================

/** 生成 SSO 一次性授权码(30s 有效,已登录用户调用,跨端共享登录态) */
export async function generateSsoCode(
  clientId: string,
  redirectUri: string,
): Promise<ApiResult<{ code: string; redirectUri: string; expiresIn: number }>> {
  return fetchApi('/api/auth/sso/code', {
    method: 'POST',
    body: JSON.stringify({ clientId, redirectUri }),
  })
}

/** 消费 SSO 授权码换 token(web 端 mobile-auth 页使用;响应自动 Set-Cookie auth_token) */
export async function exchangeSsoCode(
  code: string,
  clientId: string,
): Promise<ApiResult<LoginResult>> {
  return fetchApi('/api/auth/sso/exchange', {
    method: 'POST',
    body: JSON.stringify({ code, clientId }),
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

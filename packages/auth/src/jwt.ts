// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { SignJWT, jwtVerify } from 'jose'
import { randomUUID } from 'node:crypto'

/**
 * JWT payload 结构。
 * - userId: 用户 UUID
 * - phone: 手机号（可能为空字符串）
 * - familyId: refresh token family 标识（用于 token 重放检测）
 * - roleId: 角色ID（0 = 普通用户）
 */
export interface JWTPayload {
  userId: string
  phone: string
  familyId: string
  roleId: number
}

const ISSUER = 'ihui-ai'
export const AUDIENCE = 'ihui-ai-users'
const ALG = 'HS256'

/**
 * Access Token TTL（秒）。
 *
 * 2026-07-22 鲁棒性加固:7d → 15min,符合 OAuth2 安全基线(短 TTL + refresh token 轮换)。
 * - 短 TTL 让被泄露的 access token 快速失效
 * - roleId 等敏感 claim 写入 JWT,管理员降级用户角色后最多 15 分钟生效
 * - 可通过 env.JWT_ACCESS_TTL_SECONDS 覆盖(单位秒)
 *
 * 2026-12-08 机主定案(李总):登录态至少 30 天不用重新登录 —— access TTL 从 15 分钟上调为 30 天,
 * 与 refresh token 同档。缘由不是"图省事",是实测病灶:15 分钟短 TTL 依赖 refresh 轮换稳定工作,
 * 而 App 与 WebView 里的 Web 端共享同一 refresh family,两条腿各自轮换会互相作废 ⇒ 401 ⇒
 * App 的 401 出口直接打开登录页,正在跑的远控会话被中途踢掉(2026-12-08 模拟器复现)。
 * 延长 access 后 30 天内不再触发 refresh,冲突面消失。
 * 代价(必须知道):access 无状态不可撤销,roleId 等 claim 变更最多 30 天生效;泄露的 token 30 天内可用。
 * 需要缩短的部署显式设 env.JWT_ACCESS_TTL_SECONDS(60 秒 ~ 90 天)。
 *
 * 破坏性:升级后旧 token 仍按原 15 分钟过期,用户需重新登录一次才能拿到 30 天的新凭证。
 */
export const ACCESS_TOKEN_TTL_SECONDS = (() => {
  const envVal = process.env.JWT_ACCESS_TTL_SECONDS
  if (envVal) {
    const n = Number(envVal)
    if (Number.isFinite(n) && n >= 60 && n <= 90 * 86400) return n
  }
  return 30 * 24 * 60 * 60 // 默认 30 天
})()

/**
 * Refresh Token TTL（秒）。
 * 30 天,与 legacy 行为一致;可通过 env.JWT_REFRESH_TTL_SECONDS 覆盖。
 */
export const REFRESH_TOKEN_TTL_SECONDS = (() => {
  const envVal = process.env.JWT_REFRESH_TTL_SECONDS
  if (envVal) {
    const n = Number(envVal)
    if (Number.isFinite(n) && n >= 3600 && n <= 90 * 86400) return n
  }
  return 30 * 24 * 60 * 60
})()

/** 将秒数转换为 jose setExpirationTime 接受的字符串(<=1 天用 'Nm' 格式,>1 天用 'Nd' 格式) */
function ttlToExpirationString(seconds: number): string {
  if (seconds % 86400 === 0 && seconds >= 86400) return `${seconds / 86400}d`
  return `${seconds}s`
}

/**
 * 读取 JWT 密钥（Uint8Array）。
 *  - 强制校验: JWT_SECRET 必须 >= 32 字符且不能为弱默认值
 *  - 导出供 ws-auth.ts / OAuth2 等同源模块复用，避免重复实现
 */
export function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET
  const weakValues = new Set(['', 'change-me-to-a-random-256-bit-key', 'secret', 'changeme'])
  if (!secret || weakValues.has(secret) || secret.length < 32) {
    const err = new Error(
      'JWT_SECRET 未设置或强度不足 (>=32 字符，不可为默认值)，请在环境变量中配置强随机密钥后重启。',
    )
    ;(err as Error & { statusCode: number }).statusCode = 500
    throw err
  }
  return new TextEncoder().encode(secret)
}

/**
 * 签发 access token (HS256, 默认 15min 过期,可经 env.JWT_ACCESS_TTL_SECONDS 覆盖)。
 */
export function signAccessToken(payload: JWTPayload): Promise<string> {
  return new SignJWT({
    phone: payload.phone,
    familyId: payload.familyId,
    roleId: payload.roleId,
  })
    .setProtectedHeader({ alg: ALG })
    .setSubject(payload.userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE) // 2026-07-24 安全加固:加 aud claim 防跨服务 token 误用
    .setIssuedAt()
    .setExpirationTime(ttlToExpirationString(ACCESS_TOKEN_TTL_SECONDS))
    .sign(getJwtSecret())
}

/**
 * 签发 refresh token (HS256, 默认 30d 过期,可经 env.JWT_REFRESH_TTL_SECONDS 覆盖)。
 * 与 access token 共享同样的 payload，但通过 type 字段区分。
 *
 * 2026-08-01 修复(refresh_tokens_token_unique 唯一约束冲突):
 *   旧版未带 jti claim,理论上 jose 的 setIssuedAt() 已含秒级时间戳,
 *   但当两次 signRefreshToken 在同一秒内对同一 user 调用时,
 *   payload + iat 完全相同 → 签出的 token 字符串完全相同 →
 *   写库时违反 refresh_tokens.token unique 约束(500 错误)。
 *   加 randomUUID() 作为 jti claim 保证每次签发都唯一,
 *   同时符合 RFC 7519 §4.1.7 jti 防重放语义。
 */
export function signRefreshToken(payload: JWTPayload): Promise<string> {
  return new SignJWT({
    phone: payload.phone,
    familyId: payload.familyId,
    roleId: payload.roleId,
    type: 'refresh',
    jti: randomUUID(),
  })
    .setProtectedHeader({ alg: ALG })
    .setSubject(payload.userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE) // 2026-07-24 安全加固:加 aud claim 防跨服务 token 误用
    .setIssuedAt()
    .setExpirationTime(ttlToExpirationString(REFRESH_TOKEN_TTL_SECONDS))
    .sign(getJwtSecret())
}

/**
 * 验证 access token，返回解码后的 payload。
 * 拒绝 refresh token 被当作 access token 使用。
 */
export async function verifyAccessToken(token: string): Promise<JWTPayload> {
  const { payload } = await jwtVerify(token, getJwtSecret(), {
    issuer: ISSUER,
    audience: AUDIENCE, // 2026-07-24 安全加固:校验 aud claim
    algorithms: [ALG],
  })

  if (payload.type === 'refresh') {
    const err = new Error('refresh token 不能用作 access token')
    ;(err as Error & { statusCode: number }).statusCode = 401
    throw err
  }

  // 2026-10-31 安全强化第 18 批(F3):type='ws' 的 5 分钟 WS ticket 同样拒绝 ——
  // ws-auth 的隔离声明是双向的(access 被盗不能连 WS ⇔ ticket 泄漏不能打全 REST);
  // 此前只拒 refresh,ticket 经 URL query 泄漏(WS 平台约束)后可在 TTL 内当
  // Authorization: Bearer 打任意 REST 端点,危害面从 WS 扩大到全 REST。
  if (payload.type === 'ws' || payload.type === 'host') {
    const err = new Error('ws ticket 不能用作 access token')
    ;(err as Error & { statusCode: number }).statusCode = 401
    throw err
  }

  // sub 是签发时 setSubject(userId) 写入,缺失说明 token 被篡改或格式错误,拒绝
  if (!payload.sub) {
    const err = new Error('invalid access token: missing subject')
    ;(err as Error & { statusCode: number }).statusCode = 401
    throw err
  }

  return {
    userId: payload.sub,
    phone: String(payload.phone ?? ''),
    familyId: String(payload.familyId ?? ''),
    roleId: Number(payload.roleId ?? 0),
  }
}

/**
 * 验证 refresh token，返回解码后的 payload。
 * 仅接受 type=refresh 的 token。
 */
export async function verifyRefreshToken(token: string): Promise<JWTPayload> {
  const { payload } = await jwtVerify(token, getJwtSecret(), {
    issuer: ISSUER,
    audience: AUDIENCE, // 2026-07-24 安全加固:校验 aud claim
    algorithms: [ALG],
  })

  if (payload.type !== 'refresh') {
    const err = new Error('无效的 refresh token')
    ;(err as Error & { statusCode: number }).statusCode = 401
    throw err
  }

  // sub 是签发时 setSubject(userId) 写入,缺失说明 token 被篡改或格式错误,拒绝
  if (!payload.sub) {
    const err = new Error('invalid refresh token: missing subject')
    ;(err as Error & { statusCode: number }).statusCode = 401
    throw err
  }

  return {
    userId: payload.sub,
    phone: String(payload.phone ?? ''),
    familyId: String(payload.familyId ?? ''),
    roleId: Number(payload.roleId ?? 0),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

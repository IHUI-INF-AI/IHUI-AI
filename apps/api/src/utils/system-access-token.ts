// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 系统级 access token 签发(后台任务调用 ai-service 用)。
 *
 * 背景:ai-service 的 JWT 中间件(Shared JWT_SECRET)验证所有非白名单请求,
 * 后台任务(jobs/ai-feed-collect 的 LLM 分类、ai-world-sync 的摘要改写等)没有
 * 用户上下文,aiServiceFetch(null, ...) 不带 Authorization → 401 → LLM 功能静默失效。
 *
 * 方案:用与 ai-service 共享的 JWT_SECRET 签发一个固定 sub 的短时 access token,
 * issuer 对齐 ai-service settings.jwt_issuer('ihui-ai'),type='access'。
 * 10 分钟有效 + 模块级缓存(到期前 1 分钟自动重签),避免每次调用都签名。
 */
import { SignJWT } from 'jose'
import { config } from '../config/index.js'

const SUBJECT = 'system-worker'
const TTL_MS = 10 * 60_000

let cached: { token: string; exp: number } | null = null

export async function getSystemAccessToken(): Promise<string> {
  const now = Date.now()
  if (cached && cached.exp > now + 60_000) return cached.token
  const secret = new TextEncoder().encode(config.JWT_SECRET)
  const token = await new SignJWT({ userId: SUBJECT, roleId: 0, type: 'access' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer('ihui-ai')
    // 必须与 ai-service JWT 中间件的 audience 校验一致(硬编码 'ihui-ai-users'),
    // 否则 ai-service 返回 401(Invalid or expired token)。
    .setAudience('ihui-ai-users')
    .setSubject(SUBJECT)
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(secret)
  cached = { token, exp: now + TTL_MS }
  return token
}

/** 后台工作流 worker 以真实工作流属主身份调用 ai-service，保留其数据归属与权限边界。 */
const userTokenCache = new Map<string, { token: string; exp: number }>()
const MAX_USER_TOKEN_CACHE = 200

export async function getUserAccessToken(userId: string, roleId: number): Promise<string> {
  const now = Date.now()
  const key = `${userId}:${roleId}`
  const hit = userTokenCache.get(key)
  if (hit && hit.exp > now + 60_000) return hit.token
  const secret = new TextEncoder().encode(config.JWT_SECRET)
  const token = await new SignJWT({ userId, roleId, type: 'access' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer('ihui-ai')
    .setAudience('ihui-ai-users')
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(secret)
  userTokenCache.set(key, { token, exp: now + TTL_MS })
  if (userTokenCache.size > MAX_USER_TOKEN_CACHE) {
    const oldest = userTokenCache.keys().next().value
    if (oldest !== undefined) userTokenCache.delete(oldest)
  }
  return token
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

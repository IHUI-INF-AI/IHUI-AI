import { signAccessToken, signRefreshToken, verifyAccessToken, ACCESS_TOKEN_TTL_SECONDS, REFRESH_TOKEN_TTL_SECONDS, type JWTPayload, type TokenBlacklist } from '@ihui/auth';
import { type TokenPair } from '@ihui/types';
import { saveRefreshToken } from '../db/queries.js';


/** access token TTL(毫秒),从 @ihui/auth 同步,默认 15min。 */
const ACCESS_TTL_MS = ACCESS_TOKEN_TTL_SECONDS * 1000
/** refresh token TTL(毫秒),从 @ihui/auth 同步,默认 30d。 */
const REFRESH_TTL_MS = REFRESH_TOKEN_TTL_SECONDS * 1000

/** api 端 token-service 始终签发完整 token 对(三字段必填),用 Required 收窄共享 TokenPair */
type RequiredTokenPair = Required<TokenPair>

/**
 * 签发 token 对：access + refresh。
 * 同时将 refresh token 持久化到 DB（refresh_tokens 表）并跟踪到黑名单集合（便于踢下线）。
 *
 * @param blacklist 可选，传入后跟踪 token 以支持 revokeUserTokens
 */
export async function issueTokenPair(
  payload: JWTPayload,
  blacklist?: TokenBlacklist,
): Promise<RequiredTokenPair> {
  const accessToken = await signAccessToken(payload)
  const refreshToken = await signRefreshToken(payload)

  const refreshExpiresAt = new Date(Date.now() + REFRESH_TTL_MS)
  await saveRefreshToken(refreshToken, payload.userId, payload.familyId, refreshExpiresAt)

  if (blacklist) {
    await blacklist.trackUserToken(payload.userId, refreshToken, refreshExpiresAt)
  }

  return { accessToken, refreshToken, expiresIn: Math.floor(ACCESS_TTL_MS / 1000) }
}

/**
 * 验证 access token：先验签，再查黑名单。
 * 黑名单未传入时跳过黑名单检查（fail-open，由调用方保证已鉴权）。
 * 2026-10-31 安全强化第 18 批(F4):传入黑名单时改 fail-closed(blacklist.has 的
 * failClosed 参数本就是为认证场景造的,注释明言"认证场景应传 true",主链路此前
 * 却用默认 fail-open —— 半成品防护对齐)。Redis 故障 ⇒ 已吊销 token(登出/踢线/
 * 重放吊销)在故障窗口内不再可用,代价是可用性短暂下降 —— 认证语义宁拒勿放。
 */
export async function verifyToken(token: string, blacklist?: TokenBlacklist): Promise<JWTPayload> {
  const payload = await verifyAccessToken(token)
  if (blacklist && (await blacklist.has(token, true))) {
    throw new Error('Token 已被吊销')
  }
  return payload
}

/**
 * 吊销单个 access token（登出）。
 * 将 token 加入黑名单，TTL 取其剩余有效期。
 */
export async function revokeToken(
  token: string,
  expiresAt: Date,
  blacklist: TokenBlacklist,
): Promise<void> {
  await blacklist.add(token, expiresAt)
}

/**
 * 吊销某用户的所有 token（踢下线）。
 * 需配合 TokenBlacklist.trackUserToken 使用。
 */
export async function revokeUserTokens(userId: string, blacklist: TokenBlacklist): Promise<void> {
  await blacklist.revokeUserTokens(userId)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
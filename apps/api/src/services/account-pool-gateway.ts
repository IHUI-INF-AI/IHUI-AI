// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * admin 账号池反代的「只走账号池」标记。
 *
 * ai-service 把官方厂商形态的模型改写到本网关 /v1 时带上这个头，并附一枚
 * 内部短期票（用途 account-pool-chat，主体 service:ai-service）。
 * 验票通过后本请求不再要用户 API Key，选号只走运营号池。
 * 账号池选号失败后不得再回打 ai-service，否则 api → ai-service → api 回环。
 * 头名与 apps/ai-service/app/core/account_pool_route.py 的
 * ACCOUNT_POOL_ONLY_HEADER 逐字相同（HTTP 不区分大小写，入站按小写读）。
 */
import type { preHandlerAsyncHookHandler } from 'fastify'

import {
  createRedisReplayStore,
  INTERNAL_TICKET_HEADER,
  verifyInternalServiceTicket,
} from '../plugins/internal-service-ticket.js'
import type { RedisSetNxLike } from '../plugins/internal-service-ticket.js'
import { error } from '../utils/response.js'

export const ACCOUNT_POOL_ONLY_HEADER = 'x-ihui-account-pool-only'
/** 与 apps/ai-service/app/core/account_pool_route.py 的 NO_AI_FALLBACK_HEADER 逐字相同。 */
export const NO_AI_FALLBACK_HEADER = 'x-ihui-no-ai-fallback'
/** 与 internal_ticket.ACCOUNT_POOL_CHAT_SCOPE / INTERNAL_TICKET_SCOPES 同笔。 */
export const ACCOUNT_POOL_CHAT_SCOPE = 'account-pool-chat' as const
/** 与 app/core/internal_ticket.py 的 INTERNAL_SERVICE_PRINCIPAL_AI 逐字相同。 */
export const ACCOUNT_POOL_SERVICE_SUBJECT = 'service:ai-service'

export function isAccountPoolOnly(headers: object | null | undefined): boolean {
  if (!headers) return false
  const raw = (headers as Record<string, unknown>)[ACCOUNT_POOL_ONLY_HEADER]
  const value = Array.isArray(raw) ? raw[0] : raw
  return value === '1'
}

/**
 * relay 通道请求禁止"账号池失败后再回打 ai-service"。
 *
 * 与 ACCOUNT_POOL_ONLY_HEADER 分开：relay 带真实 API key 鉴权，仍要保留用户身份
 * 来选号；只走运营池的头会要求内部票并跳过 API key，不能给 relay 用。
 */
export function isNoAiFallback(headers: object | null | undefined): boolean {
  if (!headers) return false
  const raw = (headers as Record<string, unknown>)[NO_AI_FALLBACK_HEADER]
  const value = Array.isArray(raw) ? raw[0] : raw
  return value === '1'
}

/**
 * 挂在 /v1/chat/completions 的 preHandler 最前面。
 * 没有「只走账号池」头时什么都不做，后面的 API Key 鉴权照旧。
 * 有这个头却没有合法的 ai-service 票时直接 401，不改认 Bearer。
 */
export const acceptAccountPoolServiceTicket: preHandlerAsyncHookHandler = async (
  request,
  reply,
) => {
  if (!isAccountPoolOnly(request.headers)) return
  const raw = request.headers[INTERNAL_TICKET_HEADER]
  const ticket = Array.isArray(raw) ? raw[0] : raw
  if (typeof ticket !== 'string' || ticket.length === 0) {
    return reply.status(401).send(error(401, '账号池反代需要内部服务票'))
  }
  const redis = (request.server as unknown as { redis?: RedisSetNxLike }).redis
  const store = redis && typeof redis.set === 'function' ? createRedisReplayStore(redis) : null
  const verdict = await verifyInternalServiceTicket(ticket, {
    store,
    expectedScope: ACCOUNT_POOL_CHAT_SCOPE,
  })
  if (!verdict.ok || verdict.userId !== ACCOUNT_POOL_SERVICE_SUBJECT) {
    request.log.warn(
      { reason: verdict.ok ? 'subject' : verdict.reason, endpoint: request.url },
      '[account-pool] 内部服务票未通过',
    )
    return reply.status(401).send(error(401, '账号池反代的内部服务票无效'))
  }
  request.accountPoolServiceCall = true
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ai-service fetch helper（2026-07-22 立，跨服务 traceparent 透传）。
 *
 * 封装 fetch(${config.AI_SERVICE_URL}...) 调用，自动：
 * - 从当前 Fastify request 解析或生成 traceparent（W3C 格式）
 * - 注入到出站 fetch headers `traceparent`（生成 child，保持同一 trace_id）
 * - 透传原始 `Authorization` 头（若 request 提供）
 *
 * 行为：
 * - request 非 null 且有 traceparent 头：生成 child traceparent（保持同一 trace）
 * - request 非 null 但无 traceparent 头：生成 root traceparent（新 trace）
 * - request 为 null（jobs 后台任务）：生成 root traceparent（新 trace）
 *
 * 复用 utils/trace-context.ts 的 generateTraceparent / getTraceparentFromRequest / childTraceparent。
 */

import type { FastifyRequest } from 'fastify'
import { config } from '../config/index.js'
import {
  generateTraceparent,
  getTraceparentFromRequest,
  childTraceparent,
} from './trace-context.js'
import { getSystemAccessToken } from './system-access-token.js'
import { mintInternalJwt } from './internal-jwt.js'
import { currentPrincipalScope } from '../plugins/principal.js'

export interface AiServiceFetchOptions extends Omit<RequestInit, 'headers'> {
  /** 额外 headers，会与 traceparent 头合并（traceparent / X-Trace-Id 优先级最高，不被覆盖）。 */
  headers?: Record<string, string>
  /**
   * 覆盖默认 deadline（毫秒）。显式 `signal` 优先：传了 signal 就不再另起 deadline。
   * 长耗时非流式调用（如长文 LLM 补全）可据此抬高超时，避免被默认值截断。
   */
  timeoutMs?: number
}

/**
 * 默认 deadline（2026-11-08, F-38）：此前 aiServiceFetch 直接裸调 fetch，上游不回时
 * 调用方会无限挂起（无日志、无错误、连接占着不放）。默认值与仓内 LLM 调用点既有
 * `AbortSignal.timeout(60_000)` 同档。
 *
 * 注意这是「等响应头」的 deadline，不是「整条流必须在此刻前结束」：响应到手后定时器立即
 * 清掉（见 fetchWithDeadline），否则复用同一实现的 SSE 长连接会在 60s 处被拦腰 abort。
 */
export const DEFAULT_AI_SERVICE_TIMEOUT_MS = 60_000

/**
 * 可识别的 ai-service 超时错误(F-38)。调用方据此把「上游没在 deadline 内响应」与业务错误、
 * 以及「上游 5xx」区分开：5xx 依旧是正常 Response（status>=500），本类只在本地 deadline
 * 到点时抛出，绝不把超时混写成上游故障，也不让 catch-all 把它读成业务兜底。
 */
export class AiServiceTimeoutError extends Error {
  readonly code = 'AI_SERVICE_TIMEOUT'
  readonly path: string
  readonly timeoutMs: number

  constructor(path: string, timeoutMs: number) {
    super(`ai-service 调用超时(${timeoutMs}ms): ${path}`)
    this.name = 'AiServiceTimeoutError'
    this.path = path
    this.timeoutMs = timeoutMs
  }
}

/**
 * 带默认 deadline 的 fetch。
 * - 调用方显式 `signal` → 原样交给 fetch，不另起 deadline，abort 的原始错误原样上抛；
 * - 否则装 AbortController + 定时器，到点 abort 并抛 AiServiceTimeoutError；
 * - 响应到手即清定时器（等响应头语义，不掐断后续流式 body）。
 */
async function fetchWithDeadline(
  path: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const url = `${config.AI_SERVICE_URL}${path}`
  if (init.signal) {
    return fetch(url, init)
  }
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  // 不因一个 pending deadline 拖住进程退出（与 unref 后台任务的惯例一致）
  timer.unref()
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } catch (err) {
    if (timedOut) throw new AiServiceTimeoutError(path, timeoutMs)
    throw err
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 构造出站 traceparent + X-Trace-Id 头。
 * - 有 parent context：生成 child traceparent（保持同一 trace_id，新 parent_id）
 * - 无 parent：生成 root traceparent（新 trace）
 */
function buildTraceHeaders(request: FastifyRequest | null): {
  traceparent: string
  traceId: string
} {
  const parent = request ? getTraceparentFromRequest(request) : null
  if (parent) {
    const child = childTraceparent(parent)
    return { traceparent: child, traceId: parent.traceId }
  }
  const root = generateTraceparent()
  // root 格式：version-trace_id-parent_id-flags，取 trace_id（第 2 段）
  const parts = root.split('-')
  const traceId = parts[1] ?? ''
  return { traceparent: root, traceId }
}

function buildPaidConsentHeader(request: FastifyRequest | null): string | undefined {
  const raw = request
    ? request.headers['x-ihui-paid-consent']
    : currentPrincipalScope()?.request?.headers['x-ihui-paid-consent']
  return Array.isArray(raw) ? raw[0] : raw
}

/**
 * 调用 ai-service 的 helper，自动注入 traceparent 头。
 *
 * @param request 当前 Fastify request（用于解析 parent traceparent）；jobs 后台任务传 null
 * @param path 相对 ai-service 的路径（如 '/api/llm/complete'）
 * @param init 标准 fetch init，headers 字段限制为 Record<string, string>
 */
export async function aiServiceFetch(
  request: FastifyRequest | null,
  path: string,
  init: AiServiceFetchOptions = {},
): Promise<Response> {
  const { timeoutMs, ...fetchInit } = init
  const { traceparent, traceId } = buildTraceHeaders(request)
  const userHeaders: Record<string, string> = fetchInit.headers ?? {}
  // traceparent / X-Trace-Id 优先级最高，确保不被用户 headers 覆盖
  const headers: Record<string, string> = {
    ...userHeaders,
    traceparent,
    'X-Trace-Id': traceId,
  }
  // 透传鉴权凭证给 ai-service：
  // - HTTP 场景:透传 request.headers.authorization
  // - WS 场景:鉴权 token 位于 query 参数(query.token),它是 ws 专用票据(type='ws'),
  //   ai-service 的 JWT 中间件只接受 type='access' 且 aud='ihui-ai-users' 的 token,
  //   直接透传会被 401。改用内部系统 token 调用 ai-service;真实 userId 已通过
  //   请求体(user_id)透传(见 ws-ai.ts),身份语义不丢失。
  // - 后台任务(request 为 null)且调用方未显式提供凭证:注入系统 access token。
  //   2026-09-04:ai-service jwt_auth 上线后,无凭证调用一律 401,后台任务的
  //   LLM/上下文/OpenCompass 抓取等调用全部静默失效;系统 token 身份为
  //   agent='system',与后台任务语义一致(此前仅 ai-feed-service 自行修复过)。
  if (!userHeaders.Authorization && !userHeaders.authorization) {
    if (request) {
      const authHeader = request.headers.authorization
      // F-193: /v1/* 网关以开发者 API Key(ihui_...)鉴权,该值不是用户 JWT;
      // ai-service 的 jwt_auth 只接受 JWT,原样透传会恒定 401/502(Assistants
      // /v1/threads/:id/runs 链路曾因此整体不可用)。改为注入内部系统票据
      // (与 aiServiceSystemFetch 同语义,真实 userId 由调用方经请求体透传),
      // 用户 JWT 仍按原样透传,不受影响。
      if (authHeader) {
        const bearer = authHeader.replace(/^Bearer\s+/i, '').trim()
        headers.Authorization = bearer.startsWith('ihui_')
          ? `Bearer ${await getSystemAccessToken()}`
          : authHeader
      } else {
        const queryToken = (request.query as Record<string, unknown> | undefined)?.token
        if (typeof queryToken === 'string' && queryToken.length > 0) {
          headers.Authorization = `Bearer ${await getSystemAccessToken()}`
        } else if (request.userId) {
          // 浏览器走 HttpOnly Cookie 鉴权时原始请求不带 Authorization 头;
          // 用当前请求已认证的 userId 现签短期内部 JWT,让 ai-service 仍按真实用户身份鉴权。
          headers.Authorization = `Bearer ${await mintInternalJwt(request.userId)}`
        }
      }
    } else {
      headers.Authorization = `Bearer ${await getSystemAccessToken()}`
    }
  }
  // 把边缘层(router)验证后的真实客户端 IP 透传给 ai-service,使其能做 per-user 连接/握手
  // 限流(ai-service 的 conn_guard 只在 x-ihui-edge-verified==1 时采信 x-ihui-client-ip)。
  // 这两个头由 router 注入且不可伪造:未经验证时 router 会重写为 TCP 对端且不带 verified
  // 标记,故此处只在「确实带了 verified 标记」时才透传,绝不把客户端自带的值转出去。
  if (request) {
    const edgeVerified = request.headers['x-ihui-edge-verified']
    const edgeIp = request.headers['x-ihui-client-ip']
    if (edgeVerified === '1' && typeof edgeIp === 'string' && edgeIp) {
      headers['x-ihui-client-ip'] = edgeIp
      headers['x-ihui-edge-verified'] = '1'
    }
    // 付费通道单次同意短票随用户请求透传到 ai-service；未授权时由 Python 侧
    // paid_channel_policy 统一拦截，避免中间层丢失短票导致已同意的调用仍被拒。
    const paidConsentValue = buildPaidConsentHeader(request)
    if (paidConsentValue && !headers['x-ihui-paid-consent']) {
      headers['x-ihui-paid-consent'] = paidConsentValue
    }
  }
  return fetchWithDeadline(
    path,
    {
      ...fetchInit,
      headers,
    },
    timeoutMs ?? DEFAULT_AI_SERVICE_TIMEOUT_MS,
  )
}

/**
 * SSE 流式 fetch，返回标准 Response（调用方自行 resp.body.getReader() 消费）。
 *
 * 行为与 aiServiceFetch 完全一致，只是语义上明确用于 SSE 流式调用，
 * 便于调用方意图明确 + 后续可能扩展流式专用逻辑。
 */
export async function aiServiceFetchStream(
  request: FastifyRequest | null,
  path: string,
  init: AiServiceFetchOptions = {},
): Promise<Response> {
  return aiServiceFetch(request, path, init)
}

/**
 * /v1 OpenAI 兼容网关专用:无用户 JWT 上下文的 ai-service 调用,注入系统 access token。
 *
 * 背景(2026-09-13 修):ai-service jwt_auth 上线后,所有非白名单请求必须携带有效
 * JWT。/v1* 网关端点的调用方用 API Key(ihui_xxx)鉴权,request 里的
 * Authorization 是 API Key 而非用户 JWT——既不能透传(会被 ai-service 401),
 * 也没有用户上下文可透传。与后台任务同语义,统一注入系统 access token
 * (sub='system-worker');真实 userId 已通过请求体 metadata.userId 透传,
 * 身份语义不丢失(与 ws-ai.ts 同约定)。
 */
export async function aiServiceSystemFetch(
  path: string,
  init: RequestInit = {},
  timeoutMs: number = DEFAULT_AI_SERVICE_TIMEOUT_MS,
): Promise<Response> {
  const headers = new Headers(init.headers ?? {})
  headers.set('Authorization', `Bearer ${await getSystemAccessToken()}`)
  const paidConsentValue = buildPaidConsentHeader(null)
  if (paidConsentValue && !headers.has('x-ihui-paid-consent')) {
    headers.set('x-ihui-paid-consent', paidConsentValue)
  }
  return fetchWithDeadline(path, { ...init, headers }, timeoutMs)
}

/**
 * /v1 网关用户主体版(2026-09-25 v1 租户隔离收口):与 aiServiceSystemFetch 同构,
 * 但注入调用方签发的用户 JWT(sub = apiKey.userId,由 routes/v1-shared.ts 的
 * mintInternalJwt 签发后传入 —— 放参数而非本模块内签,避免 utils→routes 反向依赖)。
 *
 * 供 ai-service 已按 require_request_user_id 收属主的面(memory 族)使用:
 * system-worker 会被 ai-service 当作普通 principal ⇒ 所有 v1 API-key 租户
 * 共享同一个 system-worker 桶(v1 租户互见)。
 */
export async function aiServiceUserFetch(
  path: string,
  init: RequestInit,
  token: string,
  timeoutMs: number = DEFAULT_AI_SERVICE_TIMEOUT_MS,
): Promise<Response> {
  const headers = new Headers(init.headers ?? {})
  headers.set('Authorization', `Bearer ${token}`)
  const paidConsentValue = buildPaidConsentHeader(null)
  if (paidConsentValue && !headers.has('x-ihui-paid-consent')) {
    headers.set('x-ihui-paid-consent', paidConsentValue)
  }
  return fetchWithDeadline(path, { ...init, headers }, timeoutMs)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

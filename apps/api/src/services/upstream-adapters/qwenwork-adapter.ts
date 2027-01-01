// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 千问办公(QwenWork CN)上游适配器(2026-12-30 接入)。
 *
 * 契约实证(本机已登录账号 + 真实网关,2026-12-30):
 * - 凭证:本机 %APPDATA%\QwenWorkCN\auth-v2.dat(Chromium v10 + DPAPI/AES-256-GCM),
 *   token/refreshToken 为 opaque 单段串,refreshToken 为轮换式;
 * - 网关基址:登录态 endpoints.apiOrigin(默认 https://gateway.qwenwork.cn);
 * - 配额:GET /api/v1/adapter/user/account-context?include=quota,plan
 *   → data.quota.remaining(积分余量,数字,0 为真实零额度)与 data.plan.name;
 * - 健康检查:GET /api/v2/quota/usage(200 = 凭据有效,不消耗对话配额);
 * - 刷新:POST /api/v1/deviceToken/refresh,body {refresh_token},返回 device_token/
 *   refresh_token/expires_at(无效 refresh_token 实测 401 INVALID_REFRESH_TOKEN);
 * - 模型清单:GET /api/desktop/chat-modes(真实令牌实测 200,16 个模型,catalog[].key/
 *   i18n.display_name/price_factor/max_input_tokens/is_vl/format/harness)。
 * - 多端共用同一枚轮换 refreshToken:号池登记为 client-first,不抢刷;本机客户端续期后
 *   重新捕获回灌(见 relay-account-pool-scheduler.ts 与 relay-client-session-mirror.ts)。
 *
 * chat 直连契约实证(本机已登录账号 + 真实网关,2027-01-01):
 * - 第一步:POST {apiOrigin}/api/desktop-sessions,带桌面端通用头(x-qwenwork-channel/
 *   app-mode)与设备 token,body {session_id: UUID},返回 {access_token,expires_at_ms,
 *   ttl_ms,session_id,base_url};access_token 默认 2 小时有效,只在进程内缓存;
 * - 第二步:POST {base_url}/v1/chat/completions,Authorization Bearer access_token,
 *   OpenAI 兼容(实测 model=flash,流式 SSE 与 stream_options.include_usage 均 200,
 *   返回含 reasoning_content 与 usage);因此实现 executeChat 两段式协议。
 */
import { createHash, randomUUID } from 'node:crypto'
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { resolveFetchImpl } from './proxy-fetch.js'
import { extractTokenExpiry } from '../relay-account-format.js'
import { isCreditFailure } from './failure-classify.js'
import type {
  AdapterAccountContext,
  AdapterCallOptions,
  ChatExecuteOptions,
  ModelListCallOptions,
  NormalizedChatRequest,
  QuotaCallOptions,
  RelayModelListResult,
  RelayQuotaResult,
  RelayUpstreamAdapter,
  StreamState,
  TokenRefreshResult,
  TranslatedChunk,
  UpstreamChatResult,
  UpstreamHttpRequest,
} from '../relay-upstream-adapters.js'

const DEFAULT_API_ORIGIN = 'https://gateway.qwenwork.cn'
const PATH_ACCOUNT_CONTEXT = '/api/v1/adapter/user/account-context'
const PATH_QUOTA = '/api/v2/quota/usage'
const PATH_REFRESH = '/api/v1/deviceToken/refresh'
const PATH_CHAT_MODES = '/api/desktop/chat-modes'
const PATH_DESKTOP_SESSIONS = '/api/desktop-sessions'
const DEFAULT_MAAS_API_BASE = 'https://api9.qwenwork.cn/v1'
const USER_AGENT = 'qoderwork/2.9.4'
const CLIENT_VERSION = '2.9.4'
const QUOTA_FAILURE_PATTERN = /402_personal|is_quota_exceeded|quota_exceeded/i
const DESKTOP_SESSION_CACHE_MAX = 200
const DESKTOP_SESSION_REFRESH_MARGIN_MS = 60_000

export const QWENWORK_CHAT_EXECUTE_ONLY =
  'QWENWORK_CHAT_EXECUTE_ONLY: 千问办公对话走两段式 executeChat(先换桌面会话 access_token，再调 MaaS /v1/chat/completions)，不走单请求 buildChatRequest'

class QwenworkUpstreamError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message)
    this.name = 'QwenworkUpstreamError'
  }
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null
}

/** 只接受 qwenwork.cn 域名的 HTTPS 基址,避免把导入载荷里的任意 URL 当上游 */
function safeApiOrigin(v: unknown): string | null {
  if (typeof v !== 'string' || v.trim() === '') return null
  try {
    const url = new URL(v.trim())
    if (url.protocol !== 'https:') return null
    const host = url.hostname.toLowerCase()
    if (host !== 'qwenwork.cn' && !host.endsWith('.qwenwork.cn')) return null
    return url.origin
  } catch {
    return null
  }
}

/** 从 secrets.endpoints.apiOrigin 取基址,缺省回落已实证网关 */
export function resolveQwenworkApiOrigin(ctx: AdapterAccountContext): string {
  const secrets = asRecord(ctx.credentials.secrets)
  const endpoints = asRecord(secrets?.['endpoints'])
  return safeApiOrigin(endpoints?.['apiOrigin']) ?? DEFAULT_API_ORIGIN
}

function buildHeaders(
  ctx: AdapterAccountContext,
  extra?: Record<string, string>,
): Record<string, string> {
  const headers: Record<string, string> = {
    accept: 'application/json',
    'user-agent': USER_AGENT,
    authorization: `Bearer ${ctx.credentials.token}`,
    'x-request-id': randomUUID(),
    'x-qwenwork-version': CLIENT_VERSION,
    'x-qwenwork-platform': process.platform === 'win32' ? 'win32' : process.platform,
    'x-qwenwork-arch': process.arch === 'x64' ? 'x64' : process.arch,
  }
  if (extra) Object.assign(headers, extra)
  return headers
}

function buildDesktopSessionHeaders(ctx: AdapterAccountContext): Record<string, string> {
  return buildHeaders(ctx, {
    accept: 'application/json',
    'content-type': 'application/json',
    'x-qwenwork-channel': 'website',
    'x-qwenwork-app-mode': 'qwork',
  })
}

/** 只接受 qwenwork.cn 的 HTTPS MaaS 基址，并归一化到 /v1 */
function normalizeMaasApiBaseUrl(v: unknown): string {
  if (typeof v !== 'string' || v.trim() === '') return DEFAULT_MAAS_API_BASE
  try {
    const url = new URL(v.trim())
    if (url.protocol !== 'https:') return DEFAULT_MAAS_API_BASE
    const host = url.hostname.toLowerCase()
    if (host !== 'qwenwork.cn' && !host.endsWith('.qwenwork.cn')) return DEFAULT_MAAS_API_BASE
    const path = url.pathname.replace(/\/+$/, '')
    return `${url.origin}${path.endsWith('/v1') ? path : `${path}/v1`}`
  } catch {
    return DEFAULT_MAAS_API_BASE
  }
}

interface DesktopSession {
  accessToken: string
  apiBaseUrl: string
  expiresAtMs: number
}

/** 从 POST /api/desktop-sessions 响应解析 access_token/base_url/过期时刻 */
function extractDesktopSession(body: unknown): DesktopSession | null {
  const root = asRecord(body)
  const data = asRecord(root?.['data']) ?? root
  const accessToken =
    (typeof data?.['access_token'] === 'string' && data['access_token'].trim()) ||
    (typeof data?.['accessToken'] === 'string' && data['accessToken'].trim()) ||
    pickTokenField(body, ['access_token', 'accessToken'])
  if (!accessToken) return null
  const baseRaw = data?.['base_url'] ?? data?.['baseUrl'] ?? root?.['base_url'] ?? root?.['baseUrl']
  const apiBaseUrl = normalizeMaasApiBaseUrl(baseRaw)
  const now = Date.now()
  const expRaw = data?.['expires_at_ms'] ?? data?.['expiresAtMs'] ?? root?.['expires_at_ms']
  const ttlRaw = data?.['ttl_ms'] ?? data?.['ttlMs'] ?? root?.['ttl_ms']
  let expiresAtMs: number
  if (typeof expRaw === 'number' && Number.isFinite(expRaw) && expRaw > 0) {
    expiresAtMs = expRaw > 1e12 ? expRaw : expRaw * 1000
  } else if (typeof ttlRaw === 'number' && Number.isFinite(ttlRaw) && ttlRaw > 0) {
    expiresAtMs = now + ttlRaw
  } else {
    expiresAtMs = now + 2 * 60 * 60 * 1000
  }
  return { accessToken, apiBaseUrl, expiresAtMs }
}

const desktopSessionCache = new Map<string, DesktopSession>()
const desktopSessionInFlight = new Map<string, Promise<DesktopSession>>()

function desktopSessionCacheKey(ctx: AdapterAccountContext, origin: string): string {
  const tokenFingerprint = createHash('sha256')
    .update(ctx.credentials.token)
    .digest('hex')
    .slice(0, 16)
  return `${String((ctx.row as { id?: unknown }).id ?? '')}:${origin}:${tokenFingerprint}`
}

function trimDesktopSessionCache(): void {
  if (desktopSessionCache.size <= DESKTOP_SESSION_CACHE_MAX) return
  const now = Date.now()
  for (const [k, v] of desktopSessionCache) {
    if (v.expiresAtMs <= now) desktopSessionCache.delete(k)
  }
  while (desktopSessionCache.size > DESKTOP_SESSION_CACHE_MAX) {
    const first = desktopSessionCache.keys().next().value
    if (first === undefined) break
    desktopSessionCache.delete(first)
  }
}

function clearDesktopSessionCache(ctx: AdapterAccountContext): void {
  const origin = resolveQwenworkApiOrigin(ctx)
  const key = desktopSessionCacheKey(ctx, origin)
  desktopSessionCache.delete(key)
  desktopSessionInFlight.delete(key)
}

/** 两段式第一步：用设备 token 换 2 小时有效的桌面会话 access_token（进程内缓存） */
async function getDesktopSession(
  ctx: AdapterAccountContext,
  opts: ChatExecuteOptions,
): Promise<DesktopSession> {
  const origin = resolveQwenworkApiOrigin(ctx)
  const key = desktopSessionCacheKey(ctx, origin)
  const cached = desktopSessionCache.get(key)
  if (cached && cached.expiresAtMs - Date.now() > DESKTOP_SESSION_REFRESH_MARGIN_MS) return cached
  const inflight = desktopSessionInFlight.get(key)
  if (inflight) return inflight
  const pending = (async (): Promise<DesktopSession> => {
    const fetchImpl = resolveFetchImpl(opts)
    let res: Response
    try {
      res = await fetchImpl(`${origin}${PATH_DESKTOP_SESSIONS}`, {
        method: 'POST',
        headers: buildDesktopSessionHeaders(ctx),
        body: JSON.stringify({ session_id: randomUUID() }),
        ...(opts.signal ? { signal: opts.signal } : {}),
      })
    } catch (e) {
      throw new QwenworkUpstreamError(0, `Qwenwork desktop-sessions 网络错误: ${errorMessage(e)}`)
    }
    const text = await res.text().catch(() => '')
    if (!res.ok) {
      throw new QwenworkUpstreamError(
        res.status,
        `Qwenwork desktop-sessions HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ''}`,
      )
    }
    let parsed: unknown
    try {
      parsed = text ? JSON.parse(text) : null
    } catch {
      throw new QwenworkUpstreamError(502, 'Qwenwork desktop-sessions 响应不是合法 JSON')
    }
    const session = extractDesktopSession(parsed)
    if (!session)
      throw new QwenworkUpstreamError(502, 'Qwenwork desktop-sessions 响应缺少 access_token')
    desktopSessionCache.set(key, session)
    trimDesktopSessionCache()
    return session
  })().finally(() => {
    desktopSessionInFlight.delete(key)
  })
  desktopSessionInFlight.set(key, pending)
  return pending
}

/** 归一化 chat 请求体为 MaaS OpenAI 兼容格式（不把内部字段漏给上游） */
function buildQwenworkChatBody(req: NormalizedChatRequest): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model: req.model,
    messages: req.messages,
    stream: req.stream,
  }
  if (req.maxTokens !== undefined) body['max_tokens'] = req.maxTokens
  if (req.temperature !== undefined) body['temperature'] = req.temperature
  if (req.topP !== undefined) body['top_p'] = req.topP
  if (req.seed !== undefined) body['seed'] = req.seed
  if (req.stop !== undefined && req.stop.length > 0) body['stop'] = req.stop
  if (req.tools !== undefined) body['tools'] = req.tools
  if (req.toolChoice !== undefined) body['tool_choice'] = req.toolChoice
  if (req.parallelToolCalls !== undefined) body['parallel_tool_calls'] = req.parallelToolCalls
  if (req.responseFormat !== undefined) body['response_format'] = req.responseFormat
  if (req.presencePenalty !== undefined) body['presence_penalty'] = req.presencePenalty
  if (req.frequencyPenalty !== undefined) body['frequency_penalty'] = req.frequencyPenalty
  if (req.logitBias !== undefined) body['logit_bias'] = req.logitBias
  if (req.user !== undefined) body['user'] = req.user
  if (req.reasoningEffort !== undefined) body['reasoning_effort'] = req.reasoningEffort
  if (req.stream) body['stream_options'] = { include_usage: true }
  return body
}

function chatHeaders(accessToken: string, stream: boolean): Record<string, string> {
  return {
    accept: stream ? 'text/event-stream' : 'application/json',
    'content-type': 'application/json',
    authorization: `Bearer ${accessToken}`,
    'user-agent': USER_AGENT,
    'x-qwenwork-version': CLIENT_VERSION,
    'x-qwenwork-platform': process.platform === 'win32' ? 'win32' : process.platform,
    'x-qwenwork-arch': process.arch === 'x64' ? 'x64' : process.arch,
  }
}

function errorSummaryFromBody(parsed: unknown, fallback: string): string {
  const root = asRecord(parsed)
  const err = asRecord(root?.['error'])
  const message =
    (typeof err?.['message'] === 'string' && err['message']) ||
    (typeof root?.['message'] === 'string' && root['message']) ||
    (typeof root?.['msg'] === 'string' && root['msg']) ||
    ''
  const code = err?.['code'] ?? root?.['code'] ?? root?.['errorCode']
  const codePart = code !== undefined && code !== null ? ` [code=${String(code)}]` : ''
  return `${fallback}${message ? `: ${message}` : ''}${codePart}`.slice(0, 400)
}

/** 解析上游 OpenAI 兼容 SSE（逐 data 行 JSON），交给转发层 chunksToSseResponse */
async function* streamQwenworkChatSse(res: Response): AsyncIterable<Record<string, unknown>> {
  if (!res.body) throw new QwenworkUpstreamError(502, 'Qwenwork chat 流式响应无 body')
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let finished = false
  const parseFrame = (line: string): Record<string, unknown> | null => {
    let raw = line
    if (raw.endsWith('\r')) raw = raw.slice(0, -1)
    if (!raw.startsWith('data:')) return null
    const payload = raw.slice(5).trim()
    if (!payload) return null
    if (payload === '[DONE]') {
      finished = true
      return null
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(payload)
    } catch {
      throw new QwenworkUpstreamError(502, `Qwenwork chat SSE 非 JSON 帧: ${payload.slice(0, 160)}`)
    }
    const rec = asRecord(parsed)
    return rec ?? null
  }
  try {
    while (!finished) {
      const { done, value } = await reader.read()
      if (done) {
        buffer += decoder.decode()
      } else {
        buffer += decoder.decode(value, { stream: true })
      }
      let newlineAt = buffer.indexOf('\n')
      while (newlineAt >= 0) {
        const line = buffer.slice(0, newlineAt)
        buffer = buffer.slice(newlineAt + 1)
        const chunk = parseFrame(line)
        if (chunk) yield chunk
        if (finished) return
        newlineAt = buffer.indexOf('\n')
      }
      if (done) break
    }
    if (buffer.trim() && !finished) {
      const chunk = parseFrame(buffer)
      if (chunk) yield chunk
    }
  } finally {
    try {
      await reader.cancel()
    } catch {
      /* 流已结束或已取消 */
    }
  }
}

function pickTokenField(body: unknown, keys: readonly string[]): string {
  const o = asRecord(body)
  if (!o) return ''
  for (const k of keys) {
    const v = o[k]
    if (typeof v === 'string' && v.trim()) return v.trim()
  }
  return pickTokenField(o['data'], keys)
}

function parseDate(v: unknown): Date | null {
  if (typeof v === 'number' && Number.isFinite(v)) {
    const d = new Date(v > 1e12 ? v : v * 1000)
    return Number.isNaN(d.getTime()) ? null : d
  }
  if (typeof v === 'string' && v.trim()) {
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? null : d
  }
  return null
}

function extractContextQuota(body: unknown): {
  remaining: number | null
  used?: number
  total?: number
  subscriptionName?: string
  resetsAt?: string
  planName?: string
} {
  const root = asRecord(body)
  const data = asRecord(root?.['data']) ?? root
  const quota = asRecord(data?.['quota'])
  const plan = asRecord(data?.['plan'])
  const remainingRaw = quota?.['remaining']
  const remaining =
    typeof remainingRaw === 'number' && Number.isFinite(remainingRaw)
      ? Math.trunc(remainingRaw)
      : null
  const usedRaw = quota?.['used']
  const totalRaw = quota?.['total']
  const out: {
    remaining: number | null
    used?: number
    total?: number
    subscriptionName?: string
    resetsAt?: string
    planName?: string
  } = { remaining }
  if (typeof usedRaw === 'number' && Number.isFinite(usedRaw)) out.used = Math.trunc(usedRaw)
  if (typeof totalRaw === 'number' && Number.isFinite(totalRaw)) out.total = Math.trunc(totalRaw)
  const planName =
    (typeof plan?.['name'] === 'string' && plan['name'].trim()) ||
    (typeof data?.['planName'] === 'string' && data['planName'].trim()) ||
    ''
  if (planName) {
    out.subscriptionName = planName
    out.planName = planName
  }
  const nextRefresh = plan?.['next_refresh_date'] ?? plan?.['nextRefreshDate']
  const dt = parseDate(nextRefresh)
  if (dt) out.resetsAt = dt.toISOString()
  return out
}

export const qwenworkAdapter: RelayUpstreamAdapter = {
  providerCode: 'qwenwork',

  buildChatRequest(_ctx: AdapterAccountContext, _req: NormalizedChatRequest): UpstreamHttpRequest {
    throw new Error(QWENWORK_CHAT_EXECUTE_ONLY)
  },

  translateStreamChunk(
    _ctx: AdapterAccountContext,
    _rawFrame: string,
    _state: StreamState,
  ): TranslatedChunk | null {
    throw new Error(QWENWORK_CHAT_EXECUTE_ONLY)
  },

  translateNonStream(_ctx: AdapterAccountContext, _responseBody: unknown): Record<string, unknown> {
    throw new Error(QWENWORK_CHAT_EXECUTE_ONLY)
  },

  /**
   * 两段式对话入口：
   * 1) POST {apiOrigin}/api/desktop-sessions 换 access_token（进程内缓存 2h）；
   * 2) POST {base_url}/v1/chat/completions，OpenAI 兼容，流式直接解析 SSE JSON 帧。
   * 异常统一带 statusCode，供转发层走既有失败分类/401 刷新自愈。
   */
  async executeChat(
    ctx: AdapterAccountContext,
    req: NormalizedChatRequest,
    opts: ChatExecuteOptions,
  ): Promise<UpstreamChatResult> {
    const session = await getDesktopSession(ctx, opts)
    const fetchImpl = resolveFetchImpl(opts)
    const url = `${session.apiBaseUrl}/chat/completions`
    const body = buildQwenworkChatBody(req)
    let res: Response
    try {
      res = await fetchImpl(url, {
        method: 'POST',
        headers: chatHeaders(session.accessToken, req.stream),
        body: JSON.stringify(body),
        ...(opts.signal ? { signal: opts.signal } : {}),
      })
    } catch (e) {
      throw new QwenworkUpstreamError(0, `Qwenwork chat 网络错误: ${errorMessage(e)}`)
    }
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      if (res.status === 401 || res.status === 403) clearDesktopSessionCache(ctx)
      let summary = ''
      try {
        summary = errorSummaryFromBody(text ? JSON.parse(text) : null, '')
      } catch {
        summary = ''
      }
      const detail = (summary || text || '').slice(0, 300)
      throw new QwenworkUpstreamError(
        res.status,
        `Qwenwork chat HTTP ${res.status}${detail ? `: ${detail}` : ''}`,
      )
    }
    const contentType = (res.headers.get('content-type') ?? '').toLowerCase()
    if (req.stream && contentType.includes('text/event-stream')) {
      return { stream: streamQwenworkChatSse(res) }
    }
    const text = await res.text().catch(() => '')
    let parsed: unknown
    try {
      parsed = text ? JSON.parse(text) : null
    } catch {
      throw new QwenworkUpstreamError(502, `Qwenwork chat 响应不是合法 JSON: ${text.slice(0, 160)}`)
    }
    const rec = asRecord(parsed)
    if (!rec || Object.prototype.hasOwnProperty.call(rec, 'error')) {
      throw new QwenworkUpstreamError(502, errorSummaryFromBody(rec, 'Qwenwork chat 上游返回错误'))
    }
    if (req.stream) {
      // 极少数网关忽略 stream=true 直接回完整 completion：包装成单帧 chunk，保持协议一致
      const choices = Array.isArray(rec['choices']) ? rec['choices'] : []
      const first = asRecord(choices[0])
      const message = asRecord(first?.['message'])
      const delta: Record<string, unknown> = {}
      if (typeof message?.['content'] === 'string') delta['content'] = message['content']
      if (message?.['reasoning_content'] !== undefined)
        delta['reasoning_content'] = message['reasoning_content']
      if (message?.['tool_calls'] !== undefined) delta['tool_calls'] = message['tool_calls']
      const chunk: Record<string, unknown> = {
        id: rec['id'] ?? `chatcmpl-${randomUUID()}`,
        object: 'chat.completion.chunk',
        created: rec['created'] ?? Math.floor(Date.now() / 1000),
        model: rec['model'] ?? req.model,
        choices: [
          {
            index: asRecord(first)?.['index'] ?? 0,
            delta,
            finish_reason: asRecord(first)?.['finish_reason'] ?? 'stop',
          },
        ],
      }
      if (rec['usage'] !== undefined) chunk['usage'] = rec['usage']
      return {
        stream: (async function* () {
          yield chunk
        })(),
      }
    }
    if (!Array.isArray(rec['choices'])) {
      throw new QwenworkUpstreamError(502, 'Qwenwork chat 响应缺少 choices 数组')
    }
    return { completion: rec }
  },

  isAuthError(err: unknown): boolean {
    if (!(err instanceof QwenworkUpstreamError)) return false
    if (err.statusCode === 401) return true
    if (err.statusCode !== 403) return false
    // 个人版积分耗尽也会 HTTP 403 + 402_personal：那是额度失败，不是凭据失效
    return !QUOTA_FAILURE_PATTERN.test(err.message)
  },

  /** 健康检查:配额用量端点 200 = 凭据有效;401/403 = 明确拒收 */
  async checkHealth(
    ctx: AdapterAccountContext,
    opts?: AdapterCallOptions,
  ): Promise<{ ok: boolean; error?: string; indeterminate?: boolean; authFailed?: boolean }> {
    try {
      const res = await resolveFetchImpl(opts ?? {})(
        `${resolveQwenworkApiOrigin(ctx)}${PATH_QUOTA}`,
        {
          method: 'GET',
          headers: buildHeaders(ctx),
          ...(opts?.signal ? { signal: opts.signal } : {}),
        },
      )
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        const rejected = res.status === 401 || res.status === 403
        return {
          ok: false,
          indeterminate: !rejected,
          authFailed: rejected,
          error: `quota HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ''}${
            rejected ? '' : '(未判定)'
          }`,
        }
      }
      return { ok: true }
    } catch (e) {
      return {
        ok: false,
        indeterminate: true,
        error: `${errorMessage(e)}(未判定)`,
      }
    }
  },

  /** 积分余量查询:account-context 的 data.quota.remaining 为上游当场真值 */
  async getQuota(ctx: AdapterAccountContext, opts?: QuotaCallOptions): Promise<RelayQuotaResult> {
    try {
      const url = `${resolveQwenworkApiOrigin(ctx)}${PATH_ACCOUNT_CONTEXT}?include=quota,plan`
      const res = await resolveFetchImpl(opts ?? {})(url, {
        method: 'GET',
        headers: buildHeaders(ctx),
        ...(opts?.signal ? { signal: opts.signal } : {}),
      })
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        return {
          ok: false,
          authFailed: res.status === 401 || res.status === 403,
          error: `quota HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ''}`,
        }
      }
      const body: unknown = await res.json().catch(() => null)
      const parsed = extractContextQuota(body)
      if (parsed.remaining === null) {
        return { ok: false, error: 'quota 响应未含 data.quota.remaining ⇒ 未判定(不读成零)' }
      }
      return {
        ok: true,
        quota: {
          remaining: parsed.remaining,
          ...(parsed.used !== undefined ? { used: parsed.used } : {}),
          ...(parsed.total !== undefined ? { total: parsed.total } : {}),
          unit: '千问办公积分',
          ...(parsed.subscriptionName ? { subscriptionName: parsed.subscriptionName } : {}),
          ...(parsed.resetsAt ? { resetsAt: parsed.resetsAt } : {}),
        },
      }
    } catch (e) {
      return { ok: false, error: errorMessage(e) }
    }
  },

  refreshTokenSupported: true,
  quotaSupported: true,

  /**
   * 模型目录:GET /api/desktop/chat-modes(桌面端 chat-modes-v2 同一接口)。
   * 实测返回 {schema_version:2, catalog:[{key,i18n.display_name{zh,en},enable,format,
   * harness,price_factor,max_input_tokens,is_vl,is_reasoning,source,tags,...}]}。
   * 永不抛,取不到/结构不符归 ok:false;上游 enable=false 的条目跳过。
   */
  async listModelsDetailed(
    ctx: AdapterAccountContext,
    opts?: ModelListCallOptions,
  ): Promise<RelayModelListResult> {
    if (!ctx.credentials.token) return { ok: false, error: '千问办公账号缺少访问令牌' }
    try {
      const res = await resolveFetchImpl(opts ?? {})(
        `${resolveQwenworkApiOrigin(ctx)}${PATH_CHAT_MODES}`,
        {
          method: 'GET',
          headers: buildHeaders(ctx),
          ...(opts?.signal ? { signal: opts.signal } : {}),
        },
      )
      const text = await res.text().catch(() => '')
      if (!res.ok) {
        return {
          ok: false,
          error: `千问办公模型目录 HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ''}`,
        }
      }
      let parsed: unknown
      try {
        parsed = JSON.parse(text)
      } catch {
        return { ok: false, error: '千问办公模型目录响应不是合法 JSON' }
      }
      const root = asRecord(parsed)
      const catalog = Array.isArray(root?.['catalog']) ? (root!['catalog'] as unknown[]) : null
      if (!catalog) return { ok: false, error: '千问办公模型目录响应缺少 catalog 数组' }
      const models: NonNullable<RelayModelListResult['models']> = []
      const seen = new Set<string>()
      for (const item of catalog) {
        const rec = asRecord(item)
        if (!rec || rec['enable'] === false) continue
        const id = typeof rec['key'] === 'string' ? rec['key'].trim() : ''
        if (!id || seen.has(id)) continue
        seen.add(id)
        const i18n = asRecord(rec['i18n'])
        const displayName = asRecord(i18n?.['display_name'])
        const zh = typeof displayName?.['zh'] === 'string' ? displayName['zh'].trim() : ''
        const en = typeof displayName?.['en'] === 'string' ? displayName['en'].trim() : ''
        const entry: NonNullable<RelayModelListResult['models']>[number] = {
          id,
          name: zh || en || id,
        }
        const factor = rec['price_factor']
        if (typeof factor === 'number' && Number.isFinite(factor) && factor >= 0) {
          entry.pointsMultiplier = factor
        }
        const ctxLen = rec['max_input_tokens']
        if (typeof ctxLen === 'number' && Number.isFinite(ctxLen) && ctxLen > 0) {
          entry.contextLength = Math.trunc(ctxLen)
        }
        if (typeof rec['is_vl'] === 'boolean') entry.supportsVision = rec['is_vl']
        const rawMeta = Object.fromEntries(
          Object.entries({
            display_name: i18n?.['display_name'],
            description: rec['description'],
            badges: rec['badges'],
            promotion: rec['promotion'],
            format: rec['format'],
            harness: rec['harness'],
            price_factor: rec['price_factor'],
            max_input_tokens: rec['max_input_tokens'],
            is_reasoning: rec['is_reasoning'],
            is_vl: rec['is_vl'],
            source: rec['source'],
            tags: rec['tags'],
            context_config: rec['context_config'],
            model_params: rec['model_params'],
            mode_revision: rec['mode_revision'],
          }).filter(([, v]) => v !== undefined),
        )
        if (Object.keys(rawMeta).length > 0) entry.rawMetadata = rawMeta
        models.push(entry)
      }
      if (models.length === 0) {
        return { ok: false, error: '千问办公模型目录没有可用(enabled)模型，拒绝据此清空' }
      }
      return { ok: true, scope: 'upstream-account', models }
    } catch (e) {
      return { ok: false, error: `千问办公模型目录取不到: ${errorMessage(e)}` }
    }
  },

  /** 刷新令牌:POST /api/v1/deviceToken/refresh(响应轮换 refresh_token) */
  async refreshToken(
    ctx: AdapterAccountContext,
    opts?: AdapterCallOptions,
  ): Promise<TokenRefreshResult | null> {
    const rt = ctx.credentials.refreshToken
    if (!rt) return null
    const res = await resolveFetchImpl(opts ?? {})(
      `${resolveQwenworkApiOrigin(ctx)}${PATH_REFRESH}`,
      {
        method: 'POST',
        headers: buildHeaders(ctx, { 'content-type': 'application/json' }),
        body: JSON.stringify({ refresh_token: rt }),
        ...(opts?.signal ? { signal: opts.signal } : {}),
      },
    )
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new QwenworkUpstreamError(
        res.status,
        `Qwenwork deviceToken/refresh HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ''}`,
      )
    }
    const body: unknown = await res.json().catch(() => null)
    const token = pickTokenField(body, ['device_token', 'token', 'accessToken', 'access_token'])
    if (!token) throw new QwenworkUpstreamError(0, 'Qwenwork refresh 响应无 token')
    const newRt = pickTokenField(body, ['refresh_token', 'refreshToken']) || rt
    const bodyRec = asRecord(body)
    const expRaw =
      bodyRec?.['expires_at'] ??
      bodyRec?.['expiresAt'] ??
      asRecord(bodyRec?.['data'])?.['expires_at']
    const expiresAt = parseDate(expRaw) ?? extractTokenExpiry(token)
    return { token, refreshToken: newRt, expiresAt }
  },

  isAuthFailure(statusCode: number, _bodyText: string): boolean {
    return statusCode === 401 || statusCode === 403
  },

  classifyUpstreamFailure(statusCode: number, bodyText: string) {
    if (statusCode === 401) return { kind: 'session_dead' as const }
    // 千问办公个人版配额耗尽会以 HTTP 403 + errorCode "402_personal" 返回，不能误判成普通 client 错误
    if (
      statusCode === 402 ||
      isCreditFailure(statusCode, bodyText) ||
      /402_personal|is_quota_exceeded|quota_exceeded/i.test(bodyText)
    )
      return { kind: 'credit' as const }
    if (statusCode === 429) return { kind: 'rate' as const }
    if (statusCode === 404) return { kind: 'not_found' as const }
    if (statusCode >= 500 && statusCode <= 599) return { kind: 'server' as const }
    if (statusCode === 400 || statusCode === 413 || statusCode === 422)
      return { kind: 'request' as const }
    return { kind: 'client' as const }
  },
}

export const __test__ = {
  QwenworkUpstreamError,
  extractContextQuota,
  safeApiOrigin,
  pickTokenField,
  normalizeMaasApiBaseUrl,
  extractDesktopSession,
  buildQwenworkChatBody,
  clearDesktopSessionCache,
}

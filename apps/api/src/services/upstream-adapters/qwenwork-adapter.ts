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
 * chat 直连契约尚未取证(千问办公桌面端走官方 Agent SDK jobToken,不是 OpenAI HTTP),
 * 因此 buildChatRequest/translate* 明确抛错,绝不伪造成功;账号仍可入池做配额查询、
 * 健康检查与客户端为主续期的凭证保管。
 */
import { randomUUID } from 'node:crypto'
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { resolveFetchImpl } from './proxy-fetch.js'
import { extractTokenExpiry } from '../relay-account-format.js'
import { isCreditFailure } from './failure-classify.js'
import type {
  AdapterAccountContext,
  AdapterCallOptions,
  ModelListCallOptions,
  NormalizedChatRequest,
  QuotaCallOptions,
  RelayModelListResult,
  RelayQuotaResult,
  RelayUpstreamAdapter,
  StreamState,
  TokenRefreshResult,
  TranslatedChunk,
  UpstreamHttpRequest,
} from '../relay-upstream-adapters.js'

const DEFAULT_API_ORIGIN = 'https://gateway.qwenwork.cn'
const PATH_ACCOUNT_CONTEXT = '/api/v1/adapter/user/account-context'
const PATH_QUOTA = '/api/v2/quota/usage'
const PATH_REFRESH = '/api/v1/deviceToken/refresh'
const PATH_CHAT_MODES = '/api/desktop/chat-modes'
const USER_AGENT = 'qoderwork/2.9.4'
const CLIENT_VERSION = '2.9.4'

export const QWENWORK_CHAT_CONTRACT_UNVERIFIED =
  'QWENWORK_CHAT_CONTRACT_UNVERIFIED: 千问办公对话走官方 Agent SDK/桌面端,HTTP 直连契约尚未取证,不伪造成功'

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
    throw new Error(QWENWORK_CHAT_CONTRACT_UNVERIFIED)
  },

  translateStreamChunk(
    _ctx: AdapterAccountContext,
    _rawFrame: string,
    _state: StreamState,
  ): TranslatedChunk | null {
    throw new Error(QWENWORK_CHAT_CONTRACT_UNVERIFIED)
  },

  translateNonStream(_ctx: AdapterAccountContext, _responseBody: unknown): Record<string, unknown> {
    throw new Error(QWENWORK_CHAT_CONTRACT_UNVERIFIED)
  },

  isAuthError(err: unknown): boolean {
    return (
      err instanceof QwenworkUpstreamError && (err.statusCode === 401 || err.statusCode === 403)
    )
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
}

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * WorkBuddy/CodeBuddy(腾讯 AI IDE)上游适配器(2026-10-22 立)。
 *
 * 上游是 OpenAI 兼容的单段式协议(POST /v2/chat/completions,SSE 标准 chunk),
 * 因此走通用链路:buildChatRequest → 转发层 fetch → translateStreamChunk,
 * 不实现 executeChat。协议纯计算全部在 workbuddy-protocol.ts,本文件只做编排:
 * - realm(CN copilot.tencent.com / global www.workbuddy.ai)按账号 domain 判定;
 * - 身份头(X-User-Id/X-Enterprise-Id/X-Domain)从 extraMetadata > JWT claims > row.uid 解析,
 *   缺字段用 X-No-* 显式声明;chat 请求绝不携带 X-Refresh-Token(红线);
 * - 凭据双格式兼容:tokenEnc 可为裸 JWT/opaque、token JSON({"accessToken":…})或 cookie 串
 *   ("token=…; refresh_token=…"),parseLoginState 在 resolveAccount 统一归一后再建请求;
 * - refreshToken() 主端点 /v2/plugin/auth/token/refresh(POST 无 body,不带 Authorization),
 *   失败按序回退备用端点 /v2/auth/token/refresh 与备用凭据字段(登录态内嵌 refresh),
 *   全部失败抛最后一次错误走既有错误分类;
 * - checkHealth()/listModels() 共用 /console/enterprises/personal/models(进程内缓存 1h);
 * - getQuota() 走用户中心权益接口(POST /billing/meter/get-user-resource-summary,
 *   取不到资源包才补 paid/free 明细;基址随 realm/domain 变、Origin 必须等于请求 host);
 * - classifyUpstreamFailure() 实现接口可选的富错误分类(返回 {kind}),
 *   区分 credit/session_dead/auth/rate/request 等,供转发层决定罚不罚号。
 *
 * 安全红线:凭证/token 一律不进日志与抛错 message。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { resolveFetchImpl } from './proxy-fetch.js'
import { logger } from '../../utils/logger.js'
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
import { parseJwtClaims } from '../relay-account-format.js'
import { preferredFreeUpstreamModel } from '../pool-model-identity.js'
import { normalizeStopList } from '../relay-stop-truncate.js'
import {
  billingBaseUrl,
  billingPathCandidates,
  buildBillingHeaders,
  buildChatHeaders,
  buildHealthHeaders,
  buildRefreshHeaders,
  chatBaseUrl,
  classifyUpstreamFailure,
  deriveConversationRequestId,
  extractResourceList,
  extractSubscriptionInfo,
  isAuthFailureCore,
  isResourceSuccess,
  isResourceUnauthorized,
  normalizeCompletion,
  normalizeResourcePackage,
  normalizeStreamChunk,
  parseEnvelope,
  parseLoginState,
  prepareChatBody,
  randomHex32,
  REFRESH_ENDPOINT_PATHS,
  RESOURCE_SUMMARY_PATH,
  resolveIdentity,
  resolveRealmFor,
  resolveRefreshSessionDomain,
  resourceErrorMessage,
  type UpstreamFailureKind,
  type WorkBuddyIdentity,
  type WorkBuddyLoginState,
  type WorkBuddyRealm,
  type WorkBuddyResourcePackage,
} from './workbuddy-protocol.js'
import { getWorkbuddyDeviceToken, isWorkbuddyDeviceTokenError } from './workbuddy-device-token.js'

/** listModels 进程内缓存:按 realm 分 key,TTL 1h(模型目录变化慢,健康检查不重复打上游) */
const MODELS_CACHE_TTL_MS = 60 * 60 * 1000
const modelsCache = new Map<WorkBuddyRealm, { ids: string[]; at: number }>()

// =============================================================================
// 国内版设备令牌(2026-12-31 立)
// =============================================================================

/**
 * 国内版所有出站请求(chat / refresh / models / billing)都要带官方 Turing Shield 设备令牌;
 * 全球版(.ai)本次未纳入该强制面,不发送国内 channelId 生成的令牌,避免跨区错配。
 */
async function deviceTokenForRealm(realm: WorkBuddyRealm): Promise<string | undefined> {
  if (realm !== 'cn') return undefined
  return getWorkbuddyDeviceToken()
}

// =============================================================================
// fetch 解析(测试缝 > 账号级代理 > 全局直连;与 trae-adapter 同款)
// =============================================================================

/** proxyUrl → ProxyAgent 进程内缓存(每账号代理一个连接池,避免重复建 agent) */

/** 优先级:opts.fetchImpl(测试打桩)> opts.proxyUrl(账号级代理)> 全局直连 */

/** 账号上下文解析出的 realm + 身份 + 登录材料(每请求一次;凭据双格式在此归一) */
interface ResolvedAccount {
  realm: WorkBuddyRealm
  identity: WorkBuddyIdentity
  login: WorkBuddyLoginState
  /** 刷新目标 origin 与 X-Domain:X-Domain 必须与令牌签发方同站(见 resolveRefreshSessionDomain) */
  refreshOrigin: string
  refreshDomain: string
}

function resolveAccount(ctx: AdapterAccountContext): ResolvedAccount {
  const login = parseLoginState(ctx.credentials)
  const claims = login.accessToken ? parseJwtClaims(login.accessToken) : null
  const identity = resolveIdentity({
    extraMetadata: ctx.row.extraMetadata,
    claims,
    rowUid: ctx.row.uid,
  })
  const realm = resolveRealmFor(identity.domain, claims)
  const refreshDomain = resolveRefreshSessionDomain(realm, identity.domain, claims)
  return { realm, identity, login, refreshDomain, refreshOrigin: `https://${refreshDomain}` }
}

/** 统一信封 GET(模型目录);返回 {status, text} 供健康检查/列表复用 */
async function fetchModels(
  ctx: AdapterAccountContext,
  opts?: AdapterCallOptions,
): Promise<{ status: number; text: string }> {
  const { realm, login } = resolveAccount(ctx)
  const deviceToken = await deviceTokenForRealm(realm)
  const url = `${chatBaseUrl(realm)}/console/enterprises/personal/models`
  const res = await resolveFetchImpl(opts)(url, {
    method: 'GET',
    headers: buildHealthHeaders({ realm, accessToken: login.accessToken, deviceToken }),
  })
  const text = await res.text().catch(() => '')
  return { status: res.status, text }
}

/** userinfo 判活端点:优先 JWT 自证的 `iss`(issuer 就是 realm 权威来源),解析不了才回落 realm base */
function userInfoUrl(accessToken: string, realm: WorkBuddyRealm): string {
  const iss = parseJwtClaims(accessToken)?.['iss']
  if (typeof iss === 'string' && iss.trim()) {
    try {
      const u = new URL(iss.trim())
      return `${u.origin}${u.pathname.replace(/\/+$/, '')}/protocol/openid-connect/userinfo`
    } catch {
      /* iss 不是合法 URL → 走回落 */
    }
  }
  return `${chatBaseUrl(realm)}/auth/realms/copilot/protocol/openid-connect/userinfo`
}

/**
 * 判活兜底(2026-11-12 实证立):模型目录端点自身故障时,回 realm 自证的 userinfo 校验凭据。
 *
 * 实证:global(.ai) 的 `/console/enterprises/personal/models` 恒 HTTP 500(不带票时另回
 * 400 "Client not found"),而同一张票打 userinfo 回 200 + `sub` 自证、`/v2/chat/completions`
 * 真实出字 ⇒ 500 是上游**目录**故障,不是凭据问题;不兜底就把一枚活着的好号按在「未判定/摘除」上。
 * 判据:userinfo 200 且 sub 与行内身份对得上 ⇒ ok;401/403 ⇒ 照样判死;其余 ⇒ 保持未判定。
 */
async function userInfoVerdict(
  ctx: AdapterAccountContext,
  opts: AdapterCallOptions | undefined,
  priorError: string,
): Promise<{ ok: boolean; error?: string; indeterminate?: boolean; authFailed?: boolean }> {
  const { realm, identity, login } = resolveAccount(ctx)
  if (!login.accessToken) return { ok: false, indeterminate: true, error: priorError }
  const url = userInfoUrl(login.accessToken, realm)
  try {
    const res = await resolveFetchImpl(opts)(url, {
      method: 'GET',
      headers: { Accept: 'application/json', Authorization: `Bearer ${login.accessToken}` },
    })
    const status = res.status
    if (status === 401 || status === 403)
      return { ok: false, authFailed: true, error: `HTTP ${status} 鉴权失效(userinfo 自证)` }
    if (status < 200 || status >= 300)
      return {
        ok: false,
        indeterminate: true,
        error: `${priorError};userinfo HTTP ${status}(未判定)`,
      }
    const text = await res.text().catch(() => '')
    let sub = ''
    try {
      const j = JSON.parse(text) as Record<string, unknown>
      if (typeof j['sub'] === 'string') sub = j['sub'].trim()
    } catch {
      /* 非 JSON → 当无 sub */
    }
    if (!sub)
      return { ok: false, indeterminate: true, error: `${priorError};userinfo 无 sub(未判定)` }
    const mine = [
      identity.uid,
      String(parseJwtClaims(login.accessToken)?.['sub'] ?? ''),
      ctx.row.uid,
    ]
    if (!mine.some((v) => v && v === sub))
      return {
        ok: false,
        indeterminate: true,
        error: `${priorError};userinfo sub 与行内身份不符(未判定)`,
      }
    return { ok: true }
  } catch (e) {
    return {
      ok: false,
      indeterminate: true,
      error: `${priorError};userinfo ${e instanceof Error ? e.message.slice(0, 80) : '请求失败'}(未判定)`,
    }
  }
}

/** 从信封 data.models 提取模型 id 数组;非法结构 → null */
function extractModelIds(envelopeText: string): string[] | null {
  const env = parseEnvelope(envelopeText)
  if (!env || env.code !== 0) return null
  const data = env.data
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  const models = (data as Record<string, unknown>)['models']
  if (!Array.isArray(models)) return null
  const ids: string[] = []
  for (const m of models) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) continue
    const id = (m as Record<string, unknown>)['id']
    if (typeof id === 'string' && id) ids.push(id)
  }
  return ids
}

function positiveNumber(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined
}

function parseCreditsMultiplier(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return v
  if (typeof v !== 'string') return undefined
  const m = v.match(/(-?\d+(?:\.\d+)?)/)
  if (!m) return undefined
  const n = Number(m[1])
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

/** 真实上游模型目录解析(data.models 全字段):倍率来自 credits、窗口/输出/能力取上游明示字段。
 *  2026-12-20 实弹:WorkBuddy 的 console/enterprises/personal/models 就返回这些字段,
 *  旧 listModels 只抽 id 把富信息全丢了。导出供单测钉死。 */
export function parseWorkbuddyModelEntries(
  envelopeText: string,
): NonNullable<RelayModelListResult['models']> | null {
  const env = parseEnvelope(envelopeText)
  if (!env || env.code !== 0) return null
  const data = env.data
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  const models = (data as Record<string, unknown>)['models']
  if (!Array.isArray(models)) return null
  const out: NonNullable<RelayModelListResult['models']> = []
  const seen = new Set<string>()
  for (const m of models) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) continue
    const rec = m as Record<string, unknown>
    const id = typeof rec['id'] === 'string' ? rec['id'].trim() : ''
    if (!id || seen.has(id)) continue
    seen.add(id)
    const name = typeof rec['name'] === 'string' && rec['name'].trim() ? rec['name'].trim() : id
    const entry: NonNullable<RelayModelListResult['models']>[number] = { id, name }
    const multiplier = parseCreditsMultiplier(rec['credits'])
    if (multiplier !== undefined) entry.pointsMultiplier = multiplier
    const contextLength =
      positiveNumber(rec['maxInputTokens']) ?? positiveNumber(rec['contextWindow'])
    if (contextLength !== undefined) entry.contextLength = contextLength
    const maxOutputTokens = positiveNumber(rec['maxOutputTokens'])
    if (maxOutputTokens !== undefined) entry.maxOutputTokens = maxOutputTokens
    if (typeof rec['supportsImages'] === 'boolean') entry.supportsVision = rec['supportsImages']
    if (typeof rec['supportsToolCall'] === 'boolean') {
      entry.supportsToolCall = rec['supportsToolCall']
    }
    entry.rawMetadata = Object.fromEntries(
      Object.entries({
        credits: rec['credits'],
        maxInputTokens: rec['maxInputTokens'],
        maxOutputTokens: rec['maxOutputTokens'],
        contextWindow: rec['contextWindow'],
        maxAllowedSize: rec['maxAllowedSize'],
        supportsReasoning: rec['supportsReasoning'],
        vendor: rec['vendor'],
        tags: rec['tags'],
        aliases: rec['aliases'],
        modelPromotions: rec['modelPromotions'],
      }).filter(([, v]) => v !== undefined),
    )
    out.push(entry)
  }
  return out
}

// =============================================================================
// 权益/余额点查(上游用户中心 billing 接口)
// =============================================================================

interface BillingResponse {
  status: number
  url: string
  root: unknown
}

/** 解析回包 JSON(非法体 → null,不抛;原文不外泄) */
function parseJsonLoose(text: string): unknown {
  if (!text) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

/**
 * 权益接口单次 POST,按 realm 走路径候选。
 * **只有 404 换下一个候选**;401/403/WAF 10085 一律原样返回 —— 把它们当"路径不对"
 * 会掩盖真因,也会让承载层误判可重试。
 */
async function postBilling(
  fetchImpl: typeof fetch,
  base: string,
  realm: WorkBuddyRealm,
  path: string,
  body: unknown,
  headers: Record<string, string>,
): Promise<BillingResponse> {
  const candidates = billingPathCandidates(realm, path)
  let last: BillingResponse = { status: 0, url: `${base}${candidates[0]}`, root: null }
  for (let i = 0; i < candidates.length; i += 1) {
    const url = `${base}${candidates[i]}`
    const res = await fetchImpl(url, { method: 'POST', headers, body: JSON.stringify(body) })
    const text = await res.text().catch(() => '')
    last = { status: res.status, url, root: parseJsonLoose(text) }
    if (res.status !== 404 || i + 1 === candidates.length) return last
  }
  return last
}

/**
 * 从一路回包里取资源包并归一。
 * HTTP 非 2xx / 信封失败 / 列表缺失 / 包内无任何数字 —— 一律返回空数组(不补 0)。
 */
function packagesFrom(
  res: BillingResponse,
  key: 'Packages' | 'Accounts',
  now: number,
): WorkBuddyResourcePackage[] {
  if (res.status < 200 || res.status >= 300) return []
  if (!isResourceSuccess(res.root)) return []
  const list = extractResourceList(res.root, key)
  if (!list) return []
  const out: WorkBuddyResourcePackage[] = []
  for (const item of list) {
    const pkg = normalizeResourcePackage(item, now)
    if (pkg) out.push(pkg)
  }
  return out
}

/** 刷新端点的 HTTP 失败(保留状态码与上游 code/msg,供调用方定位 12153/404 等) */
class WorkbuddyRefreshHttpError extends Error {
  readonly status: number
  readonly upstreamCode: number | null
  constructor(status: number, upstreamCode: number | null = null, upstreamMsg = '') {
    const parts = [`HTTP ${status}`]
    if (upstreamCode !== null) parts.push(`code=${upstreamCode}`)
    if (upstreamMsg.trim()) parts.push(upstreamMsg.trim().slice(0, 120))
    super(`workbuddy refresh 失败: ${parts.join(' ')}`)
    this.name = 'WorkbuddyRefreshHttpError'
    this.status = status
    this.upstreamCode = upstreamCode
  }
}

/** 从错误响应体里只摘 code/msg(不回显整包、绝不带凭证) */
function parseErrorEnvelope(text: string): { code: number | null; msg: string } {
  try {
    const j = JSON.parse(text) as Record<string, unknown>
    const directCode = typeof j['code'] === 'number' ? j['code'] : null
    const data =
      j['data'] && typeof j['data'] === 'object' && !Array.isArray(j['data'])
        ? (j['data'] as Record<string, unknown>)
        : null
    const nestedCode = data && typeof data['code'] === 'number' ? data['code'] : null
    const rawMsg = j['msg'] ?? j['message'] ?? data?.['msg'] ?? data?.['message'] ?? ''
    return {
      code: directCode ?? nestedCode,
      msg: typeof rawMsg === 'string' ? rawMsg : '',
    }
  } catch {
    return { code: null, msg: '' }
  }
}

/** 单次刷新尝试(一个端点 × 一个刷新凭证);失败抛错,message 不带凭证 */
async function attemptRefresh(
  fetchImpl: typeof fetch,
  url: string,
  refreshToken: string,
  account: {
    realm: WorkBuddyRealm
    refreshDomain: string
    deviceToken?: string
  },
): Promise<TokenRefreshResult> {
  const headers = buildRefreshHeaders({
    realm: account.realm,
    refreshToken,
    domain: account.refreshDomain,
    deviceToken: account.deviceToken,
  })
  // 官方 axios post(url, {}) 会发送 JSON 空对象体;对齐官方行为
  const res = await fetchImpl(url, { method: 'POST', headers, body: '{}' })
  const text = await res.text().catch(() => '')
  // 抛错 message 只带状态码/信封 code/msg,绝不带 body(可能含凭证)
  if (res.status >= 400) {
    const env = parseErrorEnvelope(text)
    throw new WorkbuddyRefreshHttpError(res.status, env.code, env.msg)
  }
  const env = parseEnvelope(text)
  if (!env) throw new Error('workbuddy refresh 失败: 响应信封非法')
  if (env.code !== 0) throw new Error(`workbuddy refresh 失败: code=${env.code}`)
  const data =
    env.data && typeof env.data === 'object' && !Array.isArray(env.data)
      ? (env.data as Record<string, unknown>)
      : {}
  const accessToken = typeof data['accessToken'] === 'string' ? data['accessToken'].trim() : ''
  if (!accessToken)
    throw new Error('workbuddy refresh 失败: 上游未返回 accessToken(会话已死,需重新登录)')
  // 缺省 → null,由 scheduler 按"不改写"保留旧值
  const newRefresh =
    typeof data['refreshToken'] === 'string' && data['refreshToken'].trim()
      ? data['refreshToken'].trim()
      : null
  const expiresIn = typeof data['expiresIn'] === 'number' ? data['expiresIn'] : NaN
  const refreshExpiresIn =
    typeof data['refreshExpiresIn'] === 'number' ? data['refreshExpiresIn'] : NaN
  let expiresAt: Date | null
  if (Number.isFinite(expiresIn) && expiresIn > 0) {
    expiresAt = new Date(Date.now() + expiresIn * 1000)
  } else {
    // 上游没给到期 ⇒ null(未知)。不沿用旧值:旧值可能已被收敛到过去(上游拒收),
    // 沿用它会让"换票成功"当场又变成"已过期",也会把编造的未来时刻写回库里。
    expiresAt = null
  }
  return {
    token: accessToken,
    refreshToken: newRefresh,
    expiresAt,
    // 相对秒数原样上交,缺失 = 不带该键(不编造);调度器据此落 refresh_expires_at。
    ...(Number.isFinite(expiresIn) && expiresIn > 0 ? { expiresIn } : {}),
    ...(Number.isFinite(refreshExpiresIn) && refreshExpiresIn > 0 ? { refreshExpiresIn } : {}),
  }
}

/**
 * 上游硬约束:首条消息必须是 system prompt(实测 code=11128「first message is not system prompt」,
 * 2026-11-17 由 3 个号连败 38 次暴露)。调用方已带 system 时原样放行,只补缺口,不改后续消息。
 */
const DEFAULT_WORKBUDDY_SYSTEM_PROMPT = '你是 WorkBuddy 助手，请用简体中文回答用户的问题。'

function ensureLeadingSystem(
  messages: Array<{ role: string; content: unknown }> | undefined,
): Array<{ role: string; content: unknown }> {
  const arr = Array.isArray(messages) ? messages : []
  const first = arr[0]
  const role =
    first && typeof first === 'object'
      ? String((first as { role?: unknown }).role ?? '').toLowerCase()
      : ''
  if (role === 'system') return arr
  return [{ role: 'system', content: DEFAULT_WORKBUDDY_SYSTEM_PROMPT }, ...arr]
}

/**
 * 上游模型 id 归一:上游只认自己的 id(如 minimax-m3),而调用方可能发规范名
 * (MiniMax-M3 ⇒ code=11102「model [MiniMax-M3] service info not found」)。
 * 目录缓存(1h,由 listModels/checkHealth 填充)里有上游 id 时,按忽略大小写/下划线匹配;
 * 缓存为空或匹配不上则原样上交(不猜、不编造,让上游错误语义保持可见)。
 */
function alignModelToUpstream(realm: WorkBuddyRealm, model: string): string {
  const ids = modelsCache.get(realm)?.ids ?? []
  let aligned = model
  if (ids.length > 0 && !ids.includes(aligned)) {
    const norm = (s: string) => s.toLowerCase().replace(/[_\s]+/g, '-')
    const hit = ids.find((id) => norm(id) === norm(aligned))
    if (hit) aligned = hit
  }
  // 2026-12-22 李总定规:对外统一按正常模型名与正常倍率,内部优先走 WorkBuddy 限免路由省成本。
  const preferredFree = preferredFreeUpstreamModel('workbuddy', aligned)
  if (preferredFree) return preferredFree
  return aligned
}

export const workbuddyAdapter: RelayUpstreamAdapter = {
  providerCode: 'workbuddy',

  async buildChatRequest(
    ctx: AdapterAccountContext,
    req: NormalizedChatRequest,
  ): Promise<UpstreamHttpRequest> {
    const { realm, identity, login } = resolveAccount(ctx)
    const deviceToken = await deviceTokenForRealm(realm)
    const conversationRequestId = deriveConversationRequestId(req.conversationId)
    const messageRequestId = randomHex32()
    const headers = buildChatHeaders({
      realm,
      accessToken: login.accessToken,
      uid: identity.uid,
      enterpriseId: identity.enterpriseId,
      domain: identity.domain,
      conversationRequestId,
      messageRequestId,
      deviceToken,
    })
    const raw: Record<string, unknown> = {
      model: alignModelToUpstream(realm, req.model),
      messages: ensureLeadingSystem(req.messages),
      stream: true,
    }
    if (typeof req.temperature === 'number') raw['temperature'] = req.temperature
    if (typeof req.maxTokens === 'number') raw['max_tokens'] = req.maxTokens
    // reasoning_effort 原样透传(上游接受 OpenAI 语义 low/medium/high;不做本地值域裁剪)
    if (req.reasoningEffort !== undefined) raw['reasoning_effort'] = req.reasoningEffort
    // 采样面与工具开关(2026-10-23 实测上游均接受)
    if (req.topP !== undefined) raw['top_p'] = req.topP
    if (req.presencePenalty !== undefined) raw['presence_penalty'] = req.presencePenalty
    if (req.frequencyPenalty !== undefined) raw['frequency_penalty'] = req.frequencyPenalty
    if (req.parallelToolCalls !== undefined) raw['parallel_tool_calls'] = req.parallelToolCalls
    if (req.user !== undefined) raw['user'] = req.user
    if (req.serviceTier !== undefined) raw['service_tier'] = req.serviceTier
    if (req.topK !== undefined) raw['top_k'] = req.topK
    if (req.repetitionPenalty !== undefined) raw['repetition_penalty'] = req.repetitionPenalty
    if (req.logitBias !== undefined) raw['logit_bias'] = req.logitBias
    // stop 必须数组:上游 Go 服务对字符串形态直接 400(实测 code=11101)
    const stops = normalizeStopList(req.stop)
    if (stops.length > 0) raw['stop'] = stops
    // function-calling 透传:prepareChatBody 内 normalizeToolChoice 会做上游 string 形态归一
    if (req.tools !== undefined) raw['tools'] = req.tools
    if (req.toolChoice !== undefined) raw['tool_choice'] = req.toolChoice
    // OpenAI 兼容面透传:JSON mode / 确定性采样
    if (req.responseFormat !== undefined) raw['response_format'] = req.responseFormat
    if (req.seed !== undefined) raw['seed'] = req.seed
    return {
      url: `${chatBaseUrl(realm)}/v2/chat/completions`,
      method: 'POST',
      headers,
      body: prepareChatBody(raw),
    }
  },

  translateStreamChunk(
    _ctx: AdapterAccountContext,
    rawFrame: string,
    _state: StreamState,
  ): TranslatedChunk | null {
    // 帧可能是单行 data: 或含多行元数据的 SSE 事件块;取第一个 data: 载荷
    let payload: string | null = null
    for (const line of rawFrame.split('\n')) {
      const t = line.trim()
      if (t.startsWith('data:')) {
        payload = t.slice(5).trim()
        break
      }
    }
    if (payload === null || payload === '[DONE]') return null
    let parsed: unknown
    try {
      parsed = JSON.parse(payload)
    } catch {
      return null
    }
    const chunk = normalizeStreamChunk(parsed)
    if (!chunk) return null
    return { openaiChunk: chunk }
  },

  translateNonStream(_ctx: AdapterAccountContext, responseBody: unknown): Record<string, unknown> {
    return normalizeCompletion(responseBody)
  },

  /**
   * 刷新(带回退):首选 refreshToken × [主端点, 备用端点] → 备用凭据字段(登录态内嵌
   * refresh,来自 token JSON / cookie 串 / cookies 数组)× [主端点, 备用端点]。
   * 全部失败抛最后一次错误(message 只带状态码/信封 code,不带凭证),仍走既有错误分类。
   */
  async refreshToken(
    ctx: AdapterAccountContext,
    opts?: AdapterCallOptions,
  ): Promise<TokenRefreshResult | null> {
    const { realm, login, refreshOrigin, refreshDomain } = resolveAccount(ctx)
    let deviceToken: string | undefined
    try {
      deviceToken = await deviceTokenForRealm(realm)
    } catch (e) {
      if (!isWorkbuddyDeviceTokenError(e)) throw e
      // 设备令牌属基础设施能力:拿不到时绝不能裸发刷新(裸刷新会被上游吊销 RT),
      // 也不能记成账号刷新失败。返回 null = 本轮跳过,不消耗 refresh token。
      logger.warn('[workbuddy] 设备令牌暂不可用,跳过本轮刷新(不消耗 refresh token)', {
        provider: 'workbuddy',
        accountId: ctx.row.id,
        error: e instanceof Error ? e.message.slice(0, 160) : String(e).slice(0, 160),
      })
      return null
    }
    const candidates: string[] = []
    for (const rt of [
      ctx.credentials.refreshToken ?? '',
      login.refreshToken,
      login.embeddedRefreshToken,
    ]) {
      const v = rt.trim()
      if (v && !candidates.includes(v)) candidates.push(v)
    }
    if (candidates.length === 0) throw new Error('workbuddy refresh 失败: 账号缺少 refreshToken')
    const fetchImpl = resolveFetchImpl(opts)
    let lastErr: Error = new Error('workbuddy refresh 失败: 未知错误')
    for (const refreshToken of candidates) {
      for (const path of REFRESH_ENDPOINT_PATHS) {
        try {
          return await attemptRefresh(fetchImpl, `${refreshOrigin}${path}`, refreshToken, {
            realm,
            refreshDomain,
            deviceToken,
          })
        } catch (e) {
          lastErr = e instanceof Error ? e : new Error(String(e))
          // rt 是轮换型:只有「端点不存在(404)」才换下一个候选端点;其他失败
          // (5xx/网络/信封非法)用同一枚 rt 重放只会把它烧掉并累加失败计数 ⇒ 直接抛。
          if (!(e instanceof WorkbuddyRefreshHttpError) || e.status !== 404) throw lastErr
        }
      }
    }
    throw lastErr
  },

  /**
   * 判活:模型目录端点是主判面;它自身故障(5xx / 404 / 信封非法 / 请求抛错)说明
   * 「判不了」而不是「死了」⇒ 交给 userinfo 兜底(见 userInfoVerdict)。
   * 401/403 不兜底:真死要照样判死,不给二次机会。
   */
  async checkHealth(
    ctx: AdapterAccountContext,
    opts?: AdapterCallOptions,
  ): Promise<{ ok: boolean; error?: string; indeterminate?: boolean; authFailed?: boolean }> {
    try {
      const { status, text } = await fetchModels(ctx, opts)
      if (status === 401 || status === 403) {
        const env = parseEnvelope(text)
        const brief = env ? `: code=${env.code}${env.msg ? ` ${env.msg.slice(0, 80)}` : ''}` : ''
        return { ok: false, authFailed: true, error: `HTTP ${status} 鉴权失效${brief}` }
      }
      if (status >= 400) return await userInfoVerdict(ctx, opts, `HTTP ${status}(未判定)`)
      const env = parseEnvelope(text)
      if (!env) return await userInfoVerdict(ctx, opts, '响应信封非法(未判定)')
      if (env.code !== 0) {
        const brief = env.msg ? `: ${env.msg.slice(0, 80)}` : ''
        return { ok: false, error: `code=${env.code}${brief}` }
      }
      const ids = extractModelIds(text)
      if (!ids || ids.length === 0) return { ok: false, error: 'models 列表为空' }
      return { ok: true }
    } catch (e) {
      if (isWorkbuddyDeviceTokenError(e)) {
        return {
          ok: false,
          indeterminate: true,
          error: e instanceof Error ? e.message.slice(0, 160) : '设备令牌不可用(未判定)',
        }
      }
      return await userInfoVerdict(
        ctx,
        opts,
        `${e instanceof Error ? e.message.slice(0, 120) : '健康检查请求失败'}(未判定)`,
      )
    }
  },

  async listModels(ctx: AdapterAccountContext, opts?: AdapterCallOptions): Promise<string[]> {
    const { realm } = resolveAccount(ctx)
    const hit = modelsCache.get(realm)
    if (hit && Date.now() - hit.at < MODELS_CACHE_TTL_MS) return hit.ids
    const { status, text } = await fetchModels(ctx, opts)
    if (status >= 400) throw new Error(`workbuddy listModels 失败: HTTP ${status}`)
    const env = parseEnvelope(text)
    if (!env || env.code !== 0) throw new Error('workbuddy listModels 失败: 响应信封非法')
    const ids = extractModelIds(text)
    if (!ids) throw new Error('workbuddy listModels 失败: models 结构非法')
    modelsCache.set(realm, { ids, at: Date.now() })
    return ids
  },

  async listModelsDetailed(
    ctx: AdapterAccountContext,
    opts?: ModelListCallOptions,
  ): Promise<RelayModelListResult> {
    try {
      const { status, text } = await fetchModels(ctx, opts)
      if (status >= 400) return { ok: false, error: `workbuddy listModels 失败: HTTP ${status}` }
      const models = parseWorkbuddyModelEntries(text)
      if (!models) return { ok: false, error: 'workbuddy listModels 失败: models 结构非法' }
      return { ok: true, scope: 'upstream-account', models }
    } catch (e) {
      return { ok: false, error: errorMessage(e) }
    }
  },

  /**
   * 余额/权益按需点查(管理面点查;不进健康检查轮询,不消耗对话配额)。
   *
   * 上游证据(2026-10-27 真号实弹):summary 单请求带回全部资源包的容量/用量
   * (字符串数字,协议层已归一),包级人名与到期字段上游不给 ⇒ packs 名如实用包码,
   * 套餐语义取 data.SubscriptionPackageName;paid/free 明细接口对无官方码集的
   * 请求体回 400 code 10001,不接(码集是官方客户端硬编码清单,不复制该脆弱面)。
   * 基址随 realm/domain 变(global=www.workbuddy.ai,CN 按 domain 在
   * codebuddy.cn / workbuddy.cn 之间二选一),Origin 必须等于本次请求 host。
   * 永不抛:一切失败归 ok:false —— "取不到"不得被读成"余额为零"。
   */
  async getQuota(ctx: AdapterAccountContext, opts?: QuotaCallOptions): Promise<RelayQuotaResult> {
    try {
      const { realm, identity, login } = resolveAccount(ctx)
      if (!login.accessToken) return { ok: false, error: '账号无可用访问令牌(需重新登录)' }
      const deviceToken = await deviceTokenForRealm(realm)
      const base = billingBaseUrl(realm, identity.domain)
      const headers = buildBillingHeaders({
        realm,
        accessToken: login.accessToken,
        uid: identity.uid,
        enterpriseId: identity.enterpriseId,
        domain: identity.domain,
        origin: base,
        deviceToken,
      })
      const fetchImpl = resolveFetchImpl(opts)
      const now = Date.now()

      // 单请求 summary(2026-10-27 真号实证:paid/free 明细对无官方码集的请求体回
      // HTTP 400 code 10001,码集是官方客户端硬编码清单,不复制该脆弱面;
      // summary 的数字是字符串容量键、无包级人名与时间字段 ⇒ packs 名如实用包码,
      // 面板套餐语义由 data.SubscriptionPackageName 提供)
      const summaryRes = await postBilling(
        fetchImpl,
        base,
        realm,
        RESOURCE_SUMMARY_PATH,
        {},
        headers,
      )
      const responses: BillingResponse[] = [summaryRes]
      const pkgs = packagesFrom(summaryRes, 'Packages', now)

      if (pkgs.length === 0) {
        // 鉴权失效按适配器自己量到的状态码/信封 code 判(10085 WAF 不算),供承载层自愈
        const authFailed = responses.some(
          (r) => r.status === 401 || r.status === 403 || isResourceUnauthorized(r.root),
        )
        const detail = responses
          .map((r) => {
            const msg = resourceErrorMessage(r.root)
            return msg ? `${r.status}:${msg}` : `HTTP ${r.status}`
          })
          .join(' / ')
        const hint =
          identity.enterpriseId && !authFailed ? ';该账号带企业 ID,企业配额端点形状未取证' : ''
        return {
          ok: false,
          ...(authFailed ? { authFailed: true } : {}),
          error: `权益接口未给出可解析的资源包(${detail})${hint}`,
        }
      }

      const sum = (pick: (p: WorkBuddyResourcePackage) => number | undefined): number =>
        pkgs.reduce((acc, p) => acc + (pick(p) ?? 0), 0)
      const total = sum((p) => p.total)
      const remaining = sum((p) => p.remaining)
      const used = sum((p) => p.used)
      // resetsAt = 还有余量的包里最早到期的那个(不是第一枚 ⇒ 排序必须真做)
      const resetsAt = pkgs
        .filter((p) => (p.remaining ?? 0) > 0 && p.endAt)
        .map((p) => p.endAt as string)
        .sort()[0]
      const sub = extractSubscriptionInfo(summaryRes.root)

      return {
        ok: true,
        quota: {
          total,
          remaining,
          used,
          ...(total > 0 ? { ratio: Math.min(1, Math.max(0, used / total)) } : {}),
          unit: 'WorkBuddy 积分',
          ...(resetsAt ? { resetsAt } : {}),
          ...(sub.subscriptionName ? { subscriptionName: sub.subscriptionName } : {}),
          packs: pkgs.map((p) => ({
            ...(p.name || p.code ? { name: p.name ?? p.code } : {}),
            limit: p.total,
            remaining: p.remaining,
            ...(p.endAt ? { endAt: p.endAt } : {}),
          })),
        },
      }
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message.slice(0, 160) : '余额查询请求失败' }
    }
  },

  isAuthFailure(statusCode: number, bodyText: string): boolean {
    return isAuthFailureCore(statusCode, bodyText)
  },

  isAuthError(err: unknown): boolean {
    const message = err instanceof Error ? err.message : typeof err === 'string' ? err : ''
    // 本模块自产的刷新错误 message 固定形如 "…code=12153";这里只认这一种自有格式,
    // 不扫上游响应体(响应体含随机 requestId,裸子串会误杀)。
    if (/\bcode=12153\b/.test(message)) return true
    // 刷新/上游抛错 message 里的 "HTTP 401/403" 还原成状态码判定(401 自愈依赖)
    const m = message.match(/HTTP\s+(\d{3})/i)
    const status = m ? Number(m[1]) : 0
    return isAuthFailureCore(status, message)
  },

  classifyUpstreamFailure(statusCode: number, bodyText: string): { kind: UpstreamFailureKind } {
    return { kind: classifyUpstreamFailure(statusCode, bodyText) }
  },
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

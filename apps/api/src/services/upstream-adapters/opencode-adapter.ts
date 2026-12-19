// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * OpenCode(sst/opencode)上游适配器(2026-10-27 立)。
 *
 * 平台说明:**国际产品,无国内/国际分线**(无站点点位区分,导入面同线)。
 *
 * 上游协议要点(出处:sst/opencode 公开文档;端点形状**未实弹取证**,§0.3 处均已点名):
 * - OpenCode 本体是 provider 聚合客户端:auth.json 每个 providerID 存 { type: "oauth"|"api",
 *   key/access/refresh/… },号池导入哪个 provider 的凭据,chat 面就用哪个凭据打该 provider
 *   的网关;OpenCode Zen 官方网关(OpenAI chat.completions 兼容形状)按公开文档写实,
 *   端点/路径未实弹复核前不冒绿;
 * - 鉴权:Bearer(type:"api" 用 key;type:"oauth" 用 access token —— 由服务端导入映射层
 *   决定哪个字段落 tokenEnc,本适配器只读 ctx.credentials.token);
 * - OAuth refresh 端点/客户端参数未实证 ⇒ **不实现 refreshToken**(宁缺勿猜,
 *   401 自愈由承载层按 isAuthFailure 落 down)。
 *
 * 凭证映射(服务端导入层负责,本文件只读):tokenEnc←auth.key 或 auth.access(按 type);
 * refreshTokenEnc←auth.refresh;secretsEnc←JSON{providerID, authType}。
 */
import type {
  AdapterAccountContext,
  AdapterCallOptions,
  NormalizedChatRequest,
  QuotaCallOptions,
  ModelListCallOptions,
  RelayModelListResult,
  RelayQuotaResult,
  RelayUpstreamAdapter,
  StreamState,
  TranslatedChunk,
  UpstreamHttpRequest,
} from '../relay-upstream-adapters.js'
import type { RelayProviderCode } from '../relay-account-format.js'
import { normalizeStopSequences } from '../relay-upstream-adapters.js'
import { isCreditFailure } from './failure-classify.js'

// =============================================================================
// 端点与常量(改端点只改这里)
// =============================================================================

/** OpenCode Zen 官方网关(OpenAI chat.completions 兼容;路径未实弹复核,抓包后可调) */
const CHAT_URL = 'https://opencode.ai/zen/v1/chat/completions'
/**
 * 轻量健康检查端点(2026-10-27 实弹取证):GET /zen/v1/models 存在且鉴权面与 chat 同一
 * (实弹:过期 key → 401 {"error":{"type":"authentication_error","code":"api_key_expired",
 * "message":"…Create a new API key in OpenCode Console…Signing in again will not renew
 * this key."}})。GET 零配额消耗,可作健康检查;usage 端点实弹 404 不存在。
 */
const MODELS_URL = 'https://opencode.ai/zen/v1/models'

// =============================================================================
// fetch 缝(测试打桩 > 全局直连;对齐 codearts/minimax 同款做法)
// =============================================================================

function resolveFetchImpl(opts: AdapterCallOptions): typeof fetch {
  if (opts.fetchImpl) return opts.fetchImpl
  return globalThis.fetch.bind(globalThis)
}

// =============================================================================
// chat 请求构造(OpenAI 兼容形状,body 透传)
// =============================================================================

function buildChatRequest(
  ctx: AdapterAccountContext,
  req: NormalizedChatRequest,
): UpstreamHttpRequest {
  const body: Record<string, unknown> = {
    model: req.model,
    messages: req.messages,
    stream: req.stream,
  }
  if (typeof req.temperature === 'number') body['temperature'] = req.temperature
  if (typeof req.topP === 'number') body['top_p'] = req.topP
  if (typeof req.maxTokens === 'number') body['max_tokens'] = req.maxTokens
  if (req.tools !== undefined) body['tools'] = req.tools
  if (req.toolChoice !== undefined) body['tool_choice'] = req.toolChoice
  if (req.responseFormat !== undefined) body['response_format'] = req.responseFormat
  if (req.seed !== undefined) body['seed'] = req.seed
  const stop = normalizeStopSequences(req.stop)
  if (stop) body['stop'] = stop
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    accept: req.stream ? 'text/event-stream' : 'application/json',
    authorization: `Bearer ${ctx.credentials.token}`,
  }
  return { url: CHAT_URL, method: 'POST', headers, body }
}

// =============================================================================
// 流式/非流式翻译(上游 OpenAI 兼容,帧 JSON 原样透传;error 帧识别为终止失败)
// =============================================================================

/** {"error":…} 帧(HTTP 200 也可能带):识别为终止帧,由转发层转成失败,不得当成功 */
function extractErrorFrame(obj: Record<string, unknown>): TranslatedChunk | null {
  const err = obj['error']
  if (err === undefined || err === null) return null
  const message =
    err && typeof err === 'object'
      ? String((err as Record<string, unknown>)['message'] ?? '')
      : String(err)
  return {
    openaiChunk: { error: { message, type: 'upstream_error' } },
    done: true,
  }
}

function translateStreamChunk(
  _ctx: AdapterAccountContext,
  rawFrame: string,
  _state: StreamState,
): TranslatedChunk | null {
  let s = rawFrame.trim()
  if (s.startsWith('data:')) s = s.slice(5).trim()
  if (!s || s === '[DONE]') return null // [DONE] 由转发层统一补发
  let obj: unknown
  try {
    obj = JSON.parse(s)
  } catch {
    return null // 心跳/注释等非 JSON 帧:忽略
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null
  const rec = obj as Record<string, unknown>
  return extractErrorFrame(rec) ?? { openaiChunk: rec }
}

function translateNonStream(
  _ctx: AdapterAccountContext,
  responseBody: unknown,
): Record<string, unknown> {
  if (responseBody && typeof responseBody === 'object' && !Array.isArray(responseBody)) {
    const rec = responseBody as Record<string, unknown>
    const err = extractErrorFrame(rec)
    if (err) {
      const e = err.openaiChunk['error'] as { message: string }
      throw new Error(`OpenCode 上游业务错误: ${e.message}`)
    }
  }
  return responseBody as Record<string, unknown>
}

// =============================================================================
// 健康检查 / 余额(无已实证端点 ⇒ 一律如实未判定,不冒绿不编数)
// =============================================================================

/**
 * 轻量健康检查(2026-10-27 实弹实证):GET /zen/v1/models —— 鉴权面与 chat 同一、
 * 零配额消耗。200 ⇒ ok;401/403 ⇒ authFailed(key 过期,重登不续期须 Console 新建);
 * 其余 ⇒ 未判定。
 */
async function checkHealth(
  ctx: AdapterAccountContext,
  opts?: AdapterCallOptions,
): Promise<{ ok: boolean; error?: string; indeterminate?: boolean; authFailed?: boolean }> {
  try {
    const res = await resolveFetchImpl(opts ?? {})(MODELS_URL, {
      method: 'GET',
      headers: { accept: 'application/json', authorization: `Bearer ${ctx.credentials.token}` },
    })
    const text = await res.text().catch(() => '')
    if (res.ok) return { ok: true }
    const rejected = opencodeAdapter.isAuthFailure(res.status, text)
    return {
      ok: false,
      indeterminate: !rejected,
      authFailed: rejected,
      error: `zen/v1/models HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ''}${
        rejected ? '' : '(未判定)'
      }`,
    }
  } catch (e) {
    return {
      ok: false,
      indeterminate: true,
      error: `${e instanceof Error ? e.message : String(e)}(未判定)`,
    }
  }
}

/**
 * 上游模型清单(2026-11-10 实弹实证):GET /zen/v1/models + 账号 API key ⇒ 200,
 * 形状 `{object:"list",data:[{id,name,type:"chat",…}]}`(OpenAI /v1/models 同构)。
 * 只收 type=chat 的项(该端点也可能列非对话模型);非 2xx / 解析失败 ⇒ 空数组
 * (取不到 ≠ 没模型,由调用方按预置登记兜底)。
 */
async function listModels(
  ctx: AdapterAccountContext,
  opts?: AdapterCallOptions,
): Promise<string[]> {
  try {
    const res = await resolveFetchImpl(opts ?? {})(MODELS_URL, {
      method: 'GET',
      headers: { accept: 'application/json', authorization: `Bearer ${ctx.credentials.token}` },
    })
    if (!res.ok) return []
    const json = (await res.json()) as { data?: unknown }
    if (!Array.isArray(json?.data)) return []
    const out: string[] = []
    for (const item of json.data) {
      if (!item || typeof item !== 'object') continue
      const rec = item as Record<string, unknown>
      const type = typeof rec['type'] === 'string' ? rec['type'] : ''
      if (type && type !== 'chat') continue
      const id = typeof rec['id'] === 'string' ? rec['id'].trim() : ''
      if (id) out.push(id)
    }
    return out
  } catch {
    return []
  }
}

/**
 * 富模型清单契约(2026-11-24 补):listModels 无成败标志,失败返 [] 会被服务层误判
 * 「明确报空」。本方法给同一端点加 ok 标志:非 2xx / 形状非法 / 网络异常 ⇒ ok=false
 * (取不到 ≠ 没模型),同步器据此整块跳过,不把"接不到"当"该号没模型"。
 * 永不抛,与 listModels 共用 MODELS_URL 与 type=chat 过滤判据(§0.6 不复制)。
 */
async function listModelsDetailed(
  ctx: AdapterAccountContext,
  opts?: ModelListCallOptions,
): Promise<RelayModelListResult> {
  try {
    const res = await resolveFetchImpl(opts ?? {})(MODELS_URL, {
      method: 'GET',
      headers: { accept: 'application/json', authorization: `Bearer ${ctx.credentials.token}` },
    })
    if (!res.ok) return { ok: false, error: `上游返回 ${res.status}` }
    const json = (await res.json()) as { data?: unknown }
    if (!Array.isArray(json?.data)) return { ok: false, error: '清单形状非法(data 非数组)' }
    const models: NonNullable<RelayModelListResult['models']> = []
    for (const item of json.data) {
      if (!item || typeof item !== 'object') continue
      const rec = item as Record<string, unknown>
      const type = typeof rec['type'] === 'string' ? rec['type'] : ''
      if (type && type !== 'chat') continue
      const id = typeof rec['id'] === 'string' ? rec['id'].trim() : ''
      if (!id) continue
      const name =
        typeof rec['name'] === 'string' && rec['name'].trim() ? rec['name'].trim() : id
      const entry: NonNullable<RelayModelListResult['models']>[number] = { id, name }
      const limit = rec['limit'] && typeof rec['limit'] === 'object'
        ? (rec['limit'] as Record<string, unknown>)
        : null
      if (limit) {
        const ctxLen = limit['context']
        if (typeof ctxLen === 'number' && ctxLen > 0) entry.contextLength = ctxLen
        const outLen = limit['output']
        if (typeof outLen === 'number' && outLen > 0) entry.maxOutputTokens = outLen
      }
      const caps = rec['capabilities'] && typeof rec['capabilities'] === 'object'
        ? (rec['capabilities'] as Record<string, unknown>)
        : null
      const tools = caps?.['tools'] && typeof caps['tools'] === 'object'
        ? (caps['tools'] as Record<string, unknown>)
        : null
      if (typeof tools?.['supported'] === 'boolean') entry.supportsToolCall = tools['supported']
      const modalities = rec['modalities'] && typeof rec['modalities'] === 'object'
        ? (rec['modalities'] as Record<string, unknown>)
        : null
      const inputs = Array.isArray(modalities?.['input']) ? modalities['input'] : []
      if (inputs.some((x) => typeof x === 'string' && /image|vision|visual/i.test(x))) {
        entry.supportsVision = true
      } else if (inputs.length > 0) {
        entry.supportsVision = false
      }
      const cost = rec['cost'] && typeof rec['cost'] === 'object'
        ? (rec['cost'] as Record<string, unknown>)
        : null
      const textCost = cost?.['text'] && typeof cost['text'] === 'object'
        ? (cost['text'] as Record<string, unknown>)
        : null
      const inputNode = textCost?.['input'] && typeof textCost['input'] === 'object'
        ? (textCost['input'] as Record<string, unknown>)
        : null
      const outputNode = textCost?.['output'] && typeof textCost['output'] === 'object'
        ? (textCost['output'] as Record<string, unknown>)
        : null
      const price = textCost?.['price'] && typeof textCost['price'] === 'object'
        ? (textCost['price'] as Record<string, unknown>)
        : null
      const inPrice =
        typeof inputNode?.['price'] === 'number'
          ? inputNode['price']
          : typeof price?.['input'] === 'number'
            ? price['input']
            : undefined
      const outPrice =
        typeof outputNode?.['price'] === 'number'
          ? outputNode['price']
          : typeof price?.['output'] === 'number'
            ? price['output']
            : undefined
      if (inPrice === 0 && outPrice === 0) entry.pointsMultiplier = 0
      const rawMeta = Object.fromEntries(
        Object.entries({
          family: rec['family'],
          api: rec['api'],
          limit: rec['limit'],
          capabilities: rec['capabilities'],
          modalities: rec['modalities'],
          cost: rec['cost'],
        }).filter(([, v]) => v !== undefined),
      )
      if (Object.keys(rawMeta).length > 0) entry.rawMetadata = rawMeta
      models.push(entry)
    }
    return { ok: true, scope: 'upstream-account', models }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

/**
 * 余额点查(§0.3 如实未判定):OpenCode **无公开额度端点**(2026-10-27 实弹复核:
 * zen/v1/usage 404 不存在;models 只回模型清单不含用量)。额度在各个底层 provider,
 * 聚合面不可查。不发请求、不编数字;凭据是否失效由 chat 面实测 401 时按
 * isAuthFailure 判定。
 */
async function getQuota(
  _ctx: AdapterAccountContext,
  _opts?: QuotaCallOptions,
): Promise<RelayQuotaResult> {
  return {
    ok: false,
    error:
      '无公开额度端点(2026-10-27 实弹:zen/v1/usage 404)⇒ 未判定(额度在各底层 provider,聚合面不可查;不猜字段读成数字)',
  }
}

// =============================================================================
// 认证失败判定
// =============================================================================

/** 常见认证失效文案标记(OpenAI 兼容网关的典型 4xx 体;大小写不敏感子串) */
const AUTH_BODY_MARKERS = [
  'unauthorized',
  'invalid_api_key',
  'invalid api key',
  'invalid token',
  'token expired',
  'token has expired',
  'session expired',
  'authentication',
]

/** 非 200 HTML 登录墙(上游风控跳转登录页):识别为认证失效形态 */
function looksLikeHtmlLoginPage(bodyText: string): boolean {
  const s = bodyText.slice(0, 2048).toLowerCase()
  if (!s.includes('<html') && !s.includes('<!doctype html')) return false
  return s.includes('login') || s.includes('sign in') || s.includes('signin')
}

/**
 * 401/403,或响应体带凭证失效文案 / HTML 登录墙 → true(转发层 401 自愈依赖判真)。
 * 429 / 5xx 一律 false(临时故障,走退避)。
 */
function isAuthFailure(statusCode: number, bodyText: string): boolean {
  if (statusCode === 401 || statusCode === 403) return true
  const lower = bodyText.toLowerCase()
  if (AUTH_BODY_MARKERS.some((m) => lower.includes(m))) return true
  return looksLikeHtmlLoginPage(bodyText)
}

/**
 * 富错误分级(2026-12-05 补:此前本平台没有这一层,只靠状态码粗分类)。
 *
 * 为什么必须有:OpenCode Zen 是预付费聚合网关,余额耗尽时回 402,或把耗尽话术塞进
 * 429/5xx 正文。旧路径落到"5xx = server"⇒ 不罚号、不冷却 ⇒ 选号每轮都挑中同一个
 * 空钱包账号,每个请求白跑一趟(Qoder 侧 2026-12-05 实测过同一形状)。
 * 配额判据先于 429/5xx:耗尽不是抖动,不该 60 秒后重试。
 */
function classifyUpstreamFailure(
  statusCode: number,
  bodyText: string,
): {
  kind: 'auth' | 'credit' | 'session_dead' | 'rate' | 'not_found' | 'request' | 'server' | 'client'
} {
  if (isAuthFailure(statusCode, bodyText)) return { kind: 'auth' }
  if (isCreditFailure(statusCode, bodyText)) return { kind: 'credit' }
  if (statusCode === 429) return { kind: 'rate' }
  if (statusCode === 404) return { kind: 'not_found' }
  if (statusCode >= 500) return { kind: 'server' }
  return { kind: 'client' }
}

// =============================================================================
// 导出
// =============================================================================

// 注:'opencode' 尚未列入 relay-account-format.ts 的 RELAY_PROVIDERS(共享文件,主会话
// 统一集成时加入);此处 cast 保持 RelayUpstreamAdapter 契约形状,集成后即可去掉。
export const opencodeAdapter: RelayUpstreamAdapter = {
  providerCode: 'opencode' as RelayProviderCode,
  // 额度能力:zen/v1/usage 实弹 404,聚合面无公开余额端点;getQuota 恒如实未判定。
  // 声明 false ⇒ 承载层直接标"未支持",零探测、零假数(§0.3)。
  quotaSupported: false,
  buildChatRequest,
  translateStreamChunk,
  translateNonStream,
  checkHealth,
  listModels,
  listModelsDetailed,
  getQuota,
  isAuthFailure,
  classifyUpstreamFailure,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

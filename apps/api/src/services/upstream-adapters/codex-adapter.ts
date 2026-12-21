// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Codex(OpenAI Codex CLI)上游适配器(2026-10-27 立)。
 *
 * 平台说明:**国际产品,无国内/国际分线**(chatgpt.com 单线,导入面无需区分站点点位)。
 *
 * 上游协议要点(出处:openai/codex 公开文档与仓库;端点/形状**未实弹取证** —— 本机
 * %USERPROFILE%\.codex 无 auth.json,以实弹抓包复核为准,§0.3 未判定处均已点名):
 * - ChatGPT 登录态走 chatgpt.com backend-api,POST {BACKEND}/codex/responses,
 *   OpenAI **Responses API** 形状(model/input/stream),store:false 不留副本;
 * - 鉴权:Bearer access_token(auth.json tokens.access_token)+ chatgpt-account-id 头;
 * - access token 90 天,CLI 到期前自动刷新;但 refresh 端点/客户端参数未实证 ⇒
 *   **不实现 refreshToken**(宁缺勿猜,401 自愈由承载层按 isAuthFailure 落 down)。
 *
 * 凭证映射(服务端导入层负责,本文件只读):tokenEnc←tokens.access_token;
 * refreshTokenEnc←tokens.refresh_token;secretsEnc←JSON{accountId}(tokens.account_id)。
 */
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
  TranslatedChunk,
  UpstreamHttpRequest,
} from '../relay-upstream-adapters.js'
import type { RelayProviderCode } from '../relay-account-format.js'
import { isCreditFailure } from './failure-classify.js'

// =============================================================================
// 端点与常量(改端点只改这里)
// =============================================================================

const CHATGPT_BACKEND = 'https://chatgpt.com/backend-api'
const CHAT_URL = `${CHATGPT_BACKEND}/codex/responses`
/** 已认证身份探测端点(chatgpt web 同源;形状未实证,仅用于鉴权判定) */
const IDENTITY_URL = `${CHATGPT_BACKEND}/me`

/**
 * Codex 官方模型目录端点(2026-11-24 立)。
 * 一手依据:OpenAI 官方帮助文档 help.openai.com/articles/20001607 明确 Codex CLI 用
 * `model_catalog_url = "https://chatgpt.com/backend-api/codex/models"` 拉取模型目录;
 * developers.openai.com 的 litellm 文档片段给出 `GET .../codex/models?client_version=<ver>`
 * + `Authorization: Bearer <token>`(`models` 顶层数组,`client_version` 影响返回条数)。
 * 鉴权与 chat 完全同构:Bearer tokens.access_token + chatgpt-account-id + originator。
 * 本机能见性:号池当前零 codex 号 + 直连超时/代理 502 ⇒ 未实弹,按官方契约实现 + 测试锁,
 * 判据留 §0.3「未判定」;有真号即自动生效,不冒绿。
 */
const MODELS_URL = `${CHATGPT_BACKEND}/codex/models`
/** Codex 额度窗口端点（与 reset credit 同属 wham 系列；用于读取套餐剩余比例与重置时间） */
const USAGE_URL = `${CHATGPT_BACKEND}/wham/usage`
/** 对齐官方示例的 CLI 版本;client_version 影响目录条数,后续可随 CLI 升级收口 */
const MODELS_CLIENT_VERSION = '0.162.1'

// =============================================================================
// secrets 读取
// =============================================================================

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : ''
}

/** account_id 非密钥(会随 tokens raw 直通入库),缺省不带头(上游可能拒绝,由健康检查暴露) */
function readAccountId(ctx: AdapterAccountContext): string {
  return str(ctx.credentials.secrets['accountId'])
}

// =============================================================================
// chat 请求构造(Responses API 形状;body 键按公开文档写实)
// =============================================================================

/** OpenAI chat 消息 → Responses input item(content 非字符串时 JSON 串化,不做深度翻译) */
function toInputItem(m: { role: string; content: unknown }): Record<string, unknown> {
  const text = typeof m.content === 'string' ? m.content : (JSON.stringify(m.content) ?? '')
  const itemType = m.role === 'assistant' ? 'output_text' : 'input_text'
  return { type: 'message', role: m.role, content: [{ type: itemType, text }] }
}

function buildChatRequest(
  ctx: AdapterAccountContext,
  req: NormalizedChatRequest,
): UpstreamHttpRequest {
  const body: Record<string, unknown> = {
    model: req.model,
    input: req.messages.map(toInputItem),
    stream: req.stream,
    store: false, // ChatGPT backend 不落会话副本(Codex CLI 同款)
  }
  if (typeof req.temperature === 'number') body['temperature'] = req.temperature
  if (typeof req.topP === 'number') body['top_p'] = req.topP
  if (typeof req.maxTokens === 'number') body['max_output_tokens'] = req.maxTokens
  if (req.tools !== undefined) body['tools'] = req.tools
  if (req.toolChoice !== undefined) body['tool_choice'] = req.toolChoice
  if (req.parallelToolCalls !== undefined) body['parallel_tool_calls'] = req.parallelToolCalls
  if (typeof req.reasoningEffort === 'string') body['reasoning'] = { effort: req.reasoningEffort }
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    accept: req.stream ? 'text/event-stream' : 'application/json',
    authorization: `Bearer ${ctx.credentials.token}`,
    // Codex CLI 身份头(公开仓库 originator 常量;形状未实证,抓包复核后可调)
    originator: 'codex_cli_rs',
  }
  const accountId = readAccountId(ctx)
  if (accountId) headers['chatgpt-account-id'] = accountId
  return { url: CHAT_URL, method: 'POST', headers, body }
}

// =============================================================================
// 流式/非流式翻译(上游为 Responses API SSE 事件帧;事件名按公开文档,未实弹复核)
// =============================================================================

/**
 * Responses SSE → OpenAI chunk 的最小映射(事件名来自 OpenAI Responses API 公开文档):
 * - response.output_text.delta → delta.content 文本帧
 * - response.completed → usage 终帧(done)
 * - response.failed / error → 终止失败帧
 * 认不出的帧一律忽略(null)—— 不猜帧形,宁丢帧不编帧。
 */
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
  const type = typeof rec['type'] === 'string' ? rec['type'] : ''
  if (type === 'response.output_text.delta' && typeof rec['delta'] === 'string') {
    return {
      openaiChunk: {
        object: 'chat.completion.chunk',
        choices: [{ index: 0, delta: { content: rec['delta'] }, finish_reason: null }],
      },
    }
  }
  if (type === 'response.completed') {
    const response = rec['response'] as Record<string, unknown> | undefined
    const usage = response && typeof response === 'object' ? response['usage'] : undefined
    return {
      openaiChunk: {
        object: 'chat.completion.chunk',
        choices: [],
        ...(usage && typeof usage === 'object' ? { usage } : {}),
      },
      done: true,
    }
  }
  if (type === 'response.failed' || type === 'error' || rec['error'] !== undefined) {
    const err = rec['error'] as Record<string, unknown> | undefined
    return {
      openaiChunk: {
        error: {
          code: type || 'upstream_error',
          message: err && typeof err === 'object' ? String(err['message'] ?? '') : type,
          type: 'upstream_error',
        },
      },
      done: true,
    }
  }
  return null
}

/**
 * 上游 error 对象 → 有界描述(该文案会进持久记录:字符串按码点截断、数组只报条数、
 * 其余只报类型/键数,绝不把整块对象 JSON 展开进去)。
 */
function describeUpstreamError(err: Record<string, unknown>): string {
  const msg = err['message']
  if (typeof msg === 'string') return Array.from(msg).slice(0, 200).join('')
  if (Array.isArray(msg)) return `array (${msg.length} items)`
  if (msg !== undefined) return typeof msg
  return `object(keys=${Object.keys(err).length})`
}

/** Responses 非流式响应 → 最小 OpenAI completion;认不出形状 ⇒ 抛错未判定(不编造) */
function translateNonStream(
  _ctx: AdapterAccountContext,
  responseBody: unknown,
): Record<string, unknown> {
  if (!responseBody || typeof responseBody !== 'object' || Array.isArray(responseBody)) {
    throw new Error('Codex 上游响应形状非法 ⇒ 未判定')
  }
  const rec = responseBody as Record<string, unknown>
  if (rec['error'] !== undefined) {
    const err = rec['error'] as Record<string, unknown>
    throw new Error(`Codex 上游业务错误: ${describeUpstreamError(err)}`)
  }
  const output = Array.isArray(rec['output']) ? rec['output'] : null
  if (!output) {
    throw new Error(
      `Codex 上游响应缺 output 数组(键=[${Object.keys(rec).join(',')}])⇒ 未判定(不猜字段)`,
    )
  }
  let text = ''
  for (const item of output) {
    if (!item || typeof item !== 'object') continue
    const o = item as Record<string, unknown>
    if (o['type'] !== 'message') continue
    const content = Array.isArray(o['content']) ? o['content'] : []
    for (const part of content) {
      if (
        part &&
        typeof part === 'object' &&
        (part as Record<string, unknown>)['type'] === 'output_text'
      ) {
        text += String((part as Record<string, unknown>)['text'] ?? '')
      }
    }
  }
  return {
    id: typeof rec['id'] === 'string' ? rec['id'] : '',
    object: 'chat.completion',
    model: typeof rec['model'] === 'string' ? rec['model'] : '',
    choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }],
    ...(rec['usage'] && typeof rec['usage'] === 'object' ? { usage: rec['usage'] } : {}),
  }
}

// =============================================================================
// 健康检查 / 余额(探测已认证身份端点;形状未实证 ⇒ 200 也未判定)
// =============================================================================

interface ProbeResult {
  status: number
  bodyKeys: string[]
  networkError?: string
}

/**
 * Codex 模型目录(detailed):GET /backend-api/codex/models?client_version=...,鉴权与 chat 同构。
 * 响应顶层 `models` 数组,每项取 `slug` 为 id(官方 litellm 文档口径);兼容 `id`/`name` 字段。
 * 取不到/空/形状非法一律 ok:false,永不抛。scope 如实标 'upstream-account'(官方目录,未实弹)。
 */
async function listModelsDetailed(
  ctx: AdapterAccountContext,
  opts?: ModelListCallOptions,
): Promise<RelayModelListResult> {
  const fetchImpl = opts?.fetchImpl ?? globalThis.fetch.bind(globalThis)
  const headers: Record<string, string> = {
    accept: 'application/json',
    authorization: `Bearer ${ctx.credentials.token}`,
    originator: 'codex_cli_rs',
  }
  const accountId = readAccountId(ctx)
  if (accountId) headers['chatgpt-account-id'] = accountId
  try {
    const url = `${MODELS_URL}?client_version=${encodeURIComponent(MODELS_CLIENT_VERSION)}`
    const res = await fetchImpl(url, { method: 'GET', headers })
    if (!res.ok) return { ok: false, error: `上游返回 ${res.status}` }
    const body: unknown = JSON.parse(await res.text())
    const arr =
      body && typeof body === 'object' ? (body as Record<string, unknown>)['models'] : undefined
    if (!Array.isArray(arr)) return { ok: false, error: '目录形状非法(models 非数组)' }
    const models: RelayModelListResult['models'] = []
    const seen = new Set<string>()
    for (const item of arr) {
      if (!item || typeof item !== 'object') continue
      const rec = item as Record<string, unknown>
      const id = (
        typeof rec['slug'] === 'string'
          ? rec['slug']
          : typeof rec['id'] === 'string'
            ? rec['id']
            : ''
      ).trim()
      if (!id || seen.has(id)) continue
      seen.add(id)
      const name = typeof rec['name'] === 'string' && rec['name'].trim() ? rec['name'].trim() : id
      const entry: NonNullable<RelayModelListResult['models']>[number] = { id, name }
      const ctxLen = rec['context_window'] ?? rec['context_length'] ?? rec['max_context_length']
      if (typeof ctxLen === 'number' && ctxLen > 0) entry.contextLength = ctxLen
      const maxOut = rec['max_output_tokens'] ?? rec['max_tokens']
      if (typeof maxOut === 'number' && maxOut > 0) entry.maxOutputTokens = maxOut
      if (typeof rec['supports_vision'] === 'boolean') entry.supportsVision = rec['supports_vision']
      const toolFlag =
        rec['supports_tool_call'] ?? rec['supports_function_calling'] ?? rec['supports_tools']
      if (typeof toolFlag === 'boolean') entry.supportsToolCall = toolFlag
      const rawMeta = Object.fromEntries(
        Object.entries({
          context_window: rec['context_window'],
          context_length: rec['context_length'],
          max_output_tokens: rec['max_output_tokens'],
          supports_reasoning: rec['supports_reasoning'],
          priority: rec['priority'],
          visibility: rec['visibility'],
        }).filter(([, v]) => v !== undefined),
      )
      if (Object.keys(rawMeta).length > 0) entry.rawMetadata = rawMeta
      models.push(entry)
    }
    return models.length > 0
      ? { ok: true, scope: 'upstream-account', models }
      : { ok: false, error: '目录 models 为空' }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

async function probeIdentity(
  ctx: AdapterAccountContext,
  opts?: AdapterCallOptions,
): Promise<ProbeResult> {
  const fetchImpl = opts?.fetchImpl ?? globalThis.fetch.bind(globalThis)
  const headers: Record<string, string> = {
    accept: 'application/json',
    authorization: `Bearer ${ctx.credentials.token}`,
  }
  const accountId = readAccountId(ctx)
  if (accountId) headers['chatgpt-account-id'] = accountId
  try {
    const res = await fetchImpl(IDENTITY_URL, { method: 'GET', headers })
    const text = await res.text().catch(() => '')
    let keys: string[] = []
    try {
      const obj: unknown = JSON.parse(text)
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        keys = Object.keys(obj as Record<string, unknown>)
      }
    } catch {
      /* 非 JSON 也如实报 */
    }
    return { status: res.status, bodyKeys: keys }
  } catch (e) {
    return { status: 0, bodyKeys: [], networkError: e instanceof Error ? e.message : String(e) }
  }
}

async function checkHealth(
  ctx: AdapterAccountContext,
  opts?: AdapterCallOptions,
): Promise<{ ok: boolean; error?: string; indeterminate?: boolean; authFailed?: boolean }> {
  const probe = await probeIdentity(ctx, opts)
  if (probe.networkError !== undefined) {
    return { ok: false, indeterminate: true, error: `探测网络异常: ${probe.networkError}(未判定)` }
  }
  if (probe.status === 401 || probe.status === 403) {
    return { ok: false, authFailed: true, error: `探测 HTTP ${probe.status}:上游明确拒收凭据` }
  }
  if (probe.status >= 200 && probe.status < 300) {
    // 通过鉴权但身份/可用性形状未实证 ⇒ 不冒绿,保留 unknown 待实弹取证后补判定
    return {
      ok: false,
      indeterminate: true,
      error: `探测端点 200,响应键=[${probe.bodyKeys.join(',') || '(空)'}],形状未实证 ⇒ 未判定`,
    }
  }
  return { ok: false, indeterminate: true, error: `探测 HTTP ${probe.status}(未判定)` }
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function windowUsedPercent(win: Record<string, unknown>): number | null {
  const raw = win['used_percent'] ?? win['usedPercent'] ?? win['used']
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.min(100, Math.max(0, raw))
  return null
}

function windowResetAt(win: Record<string, unknown>, now: number): string | undefined {
  const at = win['reset_at'] ?? win['resets_at'] ?? win['resetAt']
  if (typeof at === 'number' && Number.isFinite(at)) {
    const ms = at < 1e12 ? at * 1000 : at
    const dt = new Date(ms)
    if (Number.isFinite(dt.getTime())) return dt.toISOString()
  }
  if (typeof at === 'string' && at.trim()) {
    const parsed = Date.parse(at)
    if (Number.isFinite(parsed)) return new Date(parsed).toISOString()
  }
  const after = win['reset_after_seconds'] ?? win['resetAfterSeconds']
  if (typeof after === 'number' && Number.isFinite(after) && after >= 0) {
    return new Date(now + after * 1000).toISOString()
  }
  return undefined
}

/**
 * 解析 `/wham/usage` 的额度窗口（printf 百分比口径）。
 * 找不到任何可读 `used_percent` 窗口时返回 null（未判定），不拿 0 冒充额度用尽。
 */
export function parseCodexUsageQuota(
  payload: unknown,
  now: number = Date.now(),
): NonNullable<RelayQuotaResult['quota']> | null {
  const root = asObject(payload)
  const data = asObject(root['data'])
  const rate = asObject(
    root['rate_limit'] ?? root['rateLimit'] ?? data['rate_limit'] ?? data['rateLimit'],
  )
  const candidates: Record<string, unknown>[] = []
  for (const raw of [
    rate['primary_window'],
    rate['primary'],
    rate['secondary_window'],
    rate['secondary'],
    root['primary_window'],
    root['secondary_window'],
    data['primary_window'],
    data['secondary_window'],
  ]) {
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      candidates.push(raw as Record<string, unknown>)
    }
  }
  for (const raw of [rate['windows'], root['windows'], data['windows']]) {
    if (Array.isArray(raw)) {
      for (const item of raw) {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          candidates.push(item as Record<string, unknown>)
        }
      }
    } else if (raw && typeof raw === 'object') {
      for (const item of Object.values(raw as Record<string, unknown>)) {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          candidates.push(item as Record<string, unknown>)
        }
      }
    }
  }
  const primary = candidates.find((win) => windowUsedPercent(win) !== null)
  if (!primary) return null
  const used = windowUsedPercent(primary)!
  const resetsAt = windowResetAt(primary, now)
  const planRaw =
    root['plan_type'] ??
    root['planType'] ??
    root['plan_name'] ??
    data['plan_type'] ??
    data['planType'] ??
    data['plan_name']
  const subscriptionName =
    typeof planRaw === 'string' && planRaw.trim() ? planRaw.trim() : undefined
  return {
    used,
    total: 100,
    remaining: Math.max(0, 100 - used),
    ratio: used / 100,
    unit: '%',
    ...(resetsAt ? { resetsAt } : {}),
    ...(subscriptionName ? { subscriptionName } : {}),
  }
}

/**
 * 额度点查：读取 `/wham/usage` 的套餐窗口（优先下发的 primary 窗口）。
 * 401/403 标 authFailed；网络异常、非 2xx 或读不懂形状一律未判定，绝不猜数字。
 */
async function getQuota(
  ctx: AdapterAccountContext,
  opts?: QuotaCallOptions,
): Promise<RelayQuotaResult> {
  const fetchImpl = opts?.fetchImpl ?? globalThis.fetch.bind(globalThis)
  const headers: Record<string, string> = {
    accept: 'application/json',
    authorization: `Bearer ${ctx.credentials.token}`,
    originator: 'codex_cli_rs',
  }
  const accountId = readAccountId(ctx)
  if (accountId) headers['chatgpt-account-id'] = accountId
  let res: Response
  try {
    res = await fetchImpl(USAGE_URL, {
      method: 'GET',
      headers,
      ...(opts?.signal ? { signal: opts.signal } : {}),
    })
  } catch (e) {
    return {
      ok: false,
      error: `额度点查网络异常: ${e instanceof Error ? e.message : String(e)} ⇒ 未判定`,
    }
  }
  const bodyText = await res.text().catch(() => '')
  if (res.status === 401 || res.status === 403) {
    return { ok: false, authFailed: true, error: `额度点查 HTTP ${res.status}:凭据被拒` }
  }
  if (!res.ok) {
    return { ok: false, error: `额度点查 HTTP ${res.status} ⇒ 未判定` }
  }
  let payload: unknown
  try {
    payload = JSON.parse(bodyText)
  } catch {
    return { ok: false, error: '额度响应非 JSON ⇒ 未判定' }
  }
  const quota = parseCodexUsageQuota(payload)
  if (!quota) {
    return { ok: false, error: '额度响应未发现可用 used_percent 窗口 ⇒ 未判定' }
  }
  return { ok: true, quota }
}

// =============================================================================
// 认证失败判定
// =============================================================================

/** 常见认证失效文案标记(Bearer 过期/被吊销的典型响应;大小写不敏感子串) */
const AUTH_BODY_MARKERS = [
  'unauthorized',
  'invalid_token',
  'invalid token',
  'token expired',
  'token has expired',
  'session expired',
  'please sign in',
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
 * 为什么必须有:Codex 的额度是**周窗/套餐窗**,耗尽时上游回 429 并在正文写
 * 「You've reached your usage limit」/「usage limit reached」。旧路径按 429 = rate
 * 只罚 60 秒,下一分钟又把这个耗尽账号挑中,整轮请求全部白跑。
 * 现在配额判据先于 429:命中即 credit ⇒ 12h 冷却 + 选号排除,且换票成功后自动解摘可逆。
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

// 注:'codex' 尚未列入 relay-account-format.ts 的 RELAY_PROVIDERS(共享文件,主会话统一集成
// 时加入);此处 cast 保持 RelayUpstreamAdapter 契约形状,集成后即可去掉。
export const codexAdapter: RelayUpstreamAdapter = {
  providerCode: 'codex' as RelayProviderCode,
  // 额度能力：读取 `/wham/usage` 套餐窗口（primary window 的 used_percent/resetsAt）。
  // 401/403 标 authFailed；形状读不懂时如实未判定，不猜数字。
  quotaSupported: true,
  listModelsDetailed,
  buildChatRequest,
  translateStreamChunk,
  translateNonStream,
  checkHealth,
  getQuota,
  isAuthFailure,
  classifyUpstreamFailure,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

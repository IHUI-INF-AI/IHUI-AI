// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 商汤小浣熊（Raccoon Work）上游适配器(2026-11-11 立)。
 *
 * 取证链(详见 docs/raccoon-relay-api.md,全部本机实测):
 * - 鉴权:Authorization: Bearer <JWT>(cookie 形态实证 401 AUTH_ACCESS_TOKEN_MISSING);
 * - 余额:GET /api/web/points/v1/balance → code:0 + available_points(真弹 200);
 * - 任务:GET /api/web/points/v1/tasks(真弹 200);
 * - 对话:POST /api/web/llm/v2/chat/completions —— 端点与 origin 实证(asar 字面量 +
 *   桌面启动日志),**逐帧响应形状未实弹** ⇒ translate 按 OpenAI 兼容透传,
 *   业务错误形状 {code,message} 按 IAM 实证面识别;首呼由 forwarder 真弹定形。
 * - 续期(2026-12-07 三次取证,含内置浏览器真机):
 *   ① 桌面链路签发的 IAM access_token 在**客户端**没有 refresh grant(refresh() 首行
 *      对 iss=/iam 硬拒),auth.json 也不落 RT;
 *   ② 但刷新端点 `POST /api/web/auth/v1/refresh` 对桌面 IAM token 与网页 `xhx_token`
 *      **都回 200**;当前票未临期时同票返回、不延长,属于校验/回显而非 grant。
 *      网页端设计另有 1 年 `raccoon_refresh_token` Cookie,本机内置浏览器 SSO 会话
 *      只落了 30 天 `xhx_token`,未拿到该 RT;
 *   ③ 现行落地:把 `xhx_token`(或同账号桌面 token)同时作为 access_token 与
 *      refresh_token 入池;适配器在 7 天窗口内按 6h 冷却重试,最后 10 分钟逐轮尝试。
 *      没有 RT 的行 refreshToken() 返回 null,不计失败、不误摘除。
 *   详见 docs/raccoon-relay-api.md §2。
 */
import { ProxyAgent, fetch as undiciFetch } from 'undici'
import type {
  AdapterAccountContext,
  AdapterCallOptions,
  NormalizedChatRequest,
  QuotaCallOptions,
  RelayQuotaResult,
  RelayUpstreamAdapter,
  StreamState,
  TokenRefreshResult,
  TranslatedChunk,
  UpstreamHttpRequest,
} from '../relay-upstream-adapters.js'
import { isCreditFailure } from './failure-classify.js'

const RACCOON_API_BASE = 'https://xiaohuanxiong.com'
const CHAT_PATH = '/api/web/llm/v2/chat/completions'
const MODELS_PATH = '/api/web/llm/v2/model_catalog'
const BALANCE_PATH = '/api/web/points/v1/balance'
/**
 * 网页登录态刷新腿。
 *
 * 2026-12-07 真机复核:`POST /api/web/auth/v1/refresh` 对网页 `xhx_token` 与桌面 IAM
 * access_token **都返回 200**,返回体里的 `access_token`/`refresh_token` 与入参同值;
 * Chrome 手机号/短信登录同样只写 30 天 `xhx_token`,**不写** `raccoon_refresh_token`。
 * 即:平台实际不发 1 年 RT,刷新端点只是校验/回显,不是 grant。本适配器在 7 天窗口内
 * 按 6h 冷却重试、最后 10 分钟逐轮尝试;若回票未延长有效期则显式报错,不把同票当成功。
 */
const REFRESH_PATH = '/api/web/auth/v1/refresh'

// =============================================================================
// fetch 解析(测试缝 > 账号级代理 > 全局直连;与 grokbot/codearts 同款)
// =============================================================================

const proxyAgentCache = new Map<string, ProxyAgent>()

function makeProxiedFetch(proxyUrl: string): typeof fetch {
  let agent = proxyAgentCache.get(proxyUrl)
  if (!agent) {
    agent = new ProxyAgent(proxyUrl)
    proxyAgentCache.set(proxyUrl, agent)
  }
  return ((input: string | URL, init?: RequestInit) =>
    undiciFetch(
      input as never,
      { ...(init ?? {}), dispatcher: agent } as never,
    ) as unknown as Promise<Response>) as unknown as typeof fetch
}

function resolveFetchImpl(opts: AdapterCallOptions): typeof fetch {
  if (opts.fetchImpl) return opts.fetchImpl
  if (opts.proxyUrl) return makeProxiedFetch(opts.proxyUrl)
  return globalThis.fetch.bind(globalThis)
}

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : ''
}

function readToken(ctx: AdapterAccountContext): string {
  const token = str(ctx.credentials.token)
  if (!token) throw new Error('raccoon 账号缺少 token(auth.json access_token 未导入或未解密)')
  return token
}

/** 从 JWT payload 取 exp(毫秒);取不到返回 null,不猜有效期 */
function jwtExpiresAt(token: string): Date | null {
  try {
    const part = token.split('.')[1]
    if (!part) return null
    const padded = part.replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as {
      exp?: unknown
    }
    return typeof payload.exp === 'number' && Number.isFinite(payload.exp)
      ? new Date(payload.exp * 1000)
      : null
  } catch {
    return null
  }
}

/**
 * 网页刷新换票(2026-12-07 实证端点)。
 *
 * `credentials.refreshToken` 可以来自网页 `raccoon_refresh_token`,也可以来自同一枚
 * `xhx_token`/桌面 IAM access_token(实测端点对两者都回 200,同票则原样返回)。
 * 距到期 >10 分钟时按 6h 冷却重试;进入最后 10 分钟才逐轮尝试。这样既不会在 7 天
 * 保活窗口里每 10 分钟空撞上游,也不会在真 RT 只在临期轮换时错过窗口。
 */
async function refreshToken(
  ctx: AdapterAccountContext,
  opts: AdapterCallOptions = {},
): Promise<TokenRefreshResult | null> {
  const rt = str(ctx.credentials.refreshToken)
  if (!rt) return null
  const currentToken = str(ctx.credentials.token)
  const currentExpiresAt = jwtExpiresAt(currentToken)
  // 当前票离到期还远时不做无意义轮询:7 天保活窗口内每 6h 试一次,进入最后 10 分钟
  // 才恢复逐轮尝试。上游对同票返回同票,密集空撞只会触发限流。
  if (currentExpiresAt) {
    const msLeft = currentExpiresAt.getTime() - Date.now()
    const last = ctx.row.lastRefreshAt ? new Date(ctx.row.lastRefreshAt).getTime() : 0
    if (msLeft > 10 * 60_000 && last > 0 && Date.now() - last < 6 * 60 * 60_000) return null
  }
  const doFetch = resolveFetchImpl(opts)
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept-Language': 'zh-Hans',
    Origin: RACCOON_API_BASE,
    Referer: `${RACCOON_API_BASE}/`,
  }
  // 网页端刷新时带当前 access_token 作 Bearer;它过期也不影响 RT 主体,但服务端中间件
  // 可能先校验 Authorization,所以有票就带上。
  if (currentToken) headers['Authorization'] = `Bearer ${currentToken}`
  const res = await doFetch(`${RACCOON_API_BASE}${REFRESH_PATH}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ refresh_token: rt }),
  })
  const text = await res.text().catch(() => '')
  if (!res.ok) {
    throw new Error(`raccoon 刷新失败(HTTP ${res.status})${text ? `: ${text.slice(0, 300)}` : ''}`)
  }
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    throw new Error('raccoon 刷新响应不是 JSON')
  }
  const envelope = body as { data?: unknown; access_token?: unknown; refresh_token?: unknown }
  const data = (envelope?.data ?? envelope) as {
    access_token?: unknown
    refresh_token?: unknown
  }
  const nextToken = str(data?.access_token)
  if (!nextToken) throw new Error('raccoon 刷新响应无 access_token')
  const nextExpiresAt = jwtExpiresAt(nextToken)
  // 真机判据:上游对同票原样回显。若只校验"新票还没过期",同票在临期窗口仍会被
  // 当成功(10 分钟后才到期 > now+60s),号到期后既不重试也不告警。这里以旧票 exp
  // 为基线:新 exp 必须比旧 exp 至少多 60 秒,否则判"未延长"。
  const extended =
    nextExpiresAt !== null &&
    (currentExpiresAt
      ? nextExpiresAt.getTime() > currentExpiresAt.getTime() + 60_000
      : nextExpiresAt.getTime() > Date.now() + 60_000)
  if (!extended) {
    throw new Error('raccoon 刷新未延长有效期(服务端只回同票,平台无 1 年 RT)')
  }
  const nextRt = str(data?.refresh_token)
  return {
    token: nextToken,
    // 上游未轮换时返回 undefined,调度器保留原 RT;给了新 RT 才覆盖
    ...(nextRt ? { refreshToken: nextRt } : {}),
    expiresAt: nextExpiresAt,
  }
}

// =============================================================================
// chat 请求构造(Bearer + OpenAI body 透传)
// =============================================================================

function buildChatRequest(
  ctx: AdapterAccountContext,
  req: NormalizedChatRequest,
): UpstreamHttpRequest {
  const token = readToken(ctx)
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
  if (req.stop !== undefined) body['stop'] = req.stop
  if (typeof req.presencePenalty === 'number') body['presence_penalty'] = req.presencePenalty
  if (typeof req.frequencyPenalty === 'number') body['frequency_penalty'] = req.frequencyPenalty
  if (req.user !== undefined) body['user'] = req.user
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    accept: req.stream ? 'text/event-stream' : 'application/json',
    authorization: `Bearer ${token}`,
  }
  return {
    url: `${RACCOON_API_BASE}${CHAT_PATH}`,
    method: 'POST',
    headers,
    rawBody: JSON.stringify(body),
  }
}

// =============================================================================
// 流式/非流式翻译(OpenAI 兼容透传;业务错误形状 {code,message} 按 IAM 实证面识别)
// =============================================================================

/** 业务错误识别:code 非 0/OK 数字且带 message ⇒ 视为错误帧(上游两态之一) */
function businessError(rec: Record<string, unknown>): TranslatedChunk | null {
  const code = rec['code']
  const message = rec['message']
  if (typeof code === 'string' && code !== '' && code !== 'OK' && typeof message === 'string') {
    return { openaiChunk: { error: { code, message, type: 'upstream_error' } }, done: true }
  }
  if (typeof code === 'number' && code !== 0 && typeof message === 'string') {
    return {
      openaiChunk: { error: { code: String(code), message, type: 'upstream_error' } },
      done: true,
    }
  }
  return null
}

function extractErrorFrame(rec: Record<string, unknown>): TranslatedChunk | null {
  const err = rec['error']
  if (err && typeof err === 'object' && !Array.isArray(err)) {
    const e = err as Record<string, unknown>
    const code = typeof e['code'] === 'string' ? e['code'] : 'upstream_error'
    const message = typeof e['message'] === 'string' ? e['message'] : ''
    return { openaiChunk: { error: { code, message, type: 'upstream_error' } }, done: true }
  }
  return businessError(rec)
}

function translateStreamChunk(
  _ctx: AdapterAccountContext,
  rawFrame: string,
  _state: StreamState,
): TranslatedChunk | null {
  let s = rawFrame.trim()
  if (s.startsWith('data:')) s = s.slice(5).trim()
  if (!s || s === '[DONE]') return null
  let obj: unknown
  try {
    obj = JSON.parse(s)
  } catch {
    return null
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null
  const rec = obj as Record<string, unknown>
  const err = extractErrorFrame(rec)
  if (err) return err
  return { openaiChunk: rec }
}

function translateNonStream(
  _ctx: AdapterAccountContext,
  responseBody: unknown,
): Record<string, unknown> {
  if (!responseBody || typeof responseBody !== 'object' || Array.isArray(responseBody)) {
    return {
      choices: [],
      error: { code: 'bad_response_shape', message: '非对象响应 ⇒ 未判定', type: 'upstream_error' },
    }
  }
  const rec = responseBody as Record<string, unknown>
  const err = extractErrorFrame(rec)
  if (err) return err.openaiChunk
  return rec
}

// =============================================================================
// 健康检查 / 余额(balance 真弹实证端点)
// =============================================================================

async function fetchBalance(
  ctx: AdapterAccountContext,
  opts?: AdapterCallOptions,
): Promise<{ status: number; body: Record<string, unknown> | null; text: string }> {
  const token = readToken(ctx)
  const res = await resolveFetchImpl(opts ?? {})(`${RACCOON_API_BASE}${BALANCE_PATH}`, {
    method: 'GET',
    headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
  })
  const text = await res.text().catch(() => '')
  let body: Record<string, unknown> | null = null
  try {
    const parsed = JSON.parse(text)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed))
      body = parsed as Record<string, unknown>
  } catch {}
  return { status: res.status, body, text }
}

async function checkHealth(
  ctx: AdapterAccountContext,
  opts?: AdapterCallOptions,
): Promise<{ ok: boolean; error?: string; indeterminate?: boolean; authFailed?: boolean }> {
  try {
    const { status, body, text } = await fetchBalance(ctx, opts)
    if (status === 401 || status === 403)
      return { ok: false, authFailed: true, error: `balance HTTP ${status}` }
    if (status >= 500 || status === 0)
      return { ok: false, indeterminate: true, error: `balance HTTP ${status}` }
    // 其余 4xx(404/400/405 等)多为端点改版或网关应答,不是鉴权结论;
    // 未种入网页 RT 的行一旦写 down 就不可恢复 ⇒ 一律按未判定
    if (status !== 200)
      return {
        ok: false,
        indeterminate: true,
        error: `balance HTTP ${status}: ${text.slice(0, 160)}`,
      }
    if (!body || typeof body['code'] !== 'number') {
      return {
        ok: false,
        indeterminate: true,
        error: 'balance 200 但形状不符(缺 code) ⇒ 未判定,不猜字段',
      }
    }
    // 业务码先判:非 0 是**明确结论**(上游自己说的),不能因为同时缺 data 就退成"未判定"
    if (Number(body['code']) !== 0) {
      return {
        ok: false,
        error: `balance 业务码 ${body['code']}: ${String(body['message'] ?? '').slice(0, 160)}`,
      }
    }
    if (!body['data']) {
      return { ok: false, indeterminate: true, error: 'balance code:0 但缺 data ⇒ 未判定,不猜字段' }
    }
    return { ok: true }
  } catch (e) {
    return {
      ok: false,
      indeterminate: true,
      error: `健康检查异常: ${e instanceof Error ? e.message : String(e)}`,
    }
  }
}

async function getQuota(
  ctx: AdapterAccountContext,
  opts?: QuotaCallOptions,
): Promise<RelayQuotaResult> {
  try {
    const { status, body, text } = await fetchBalance(ctx, opts)
    if (status === 401 || status === 403)
      return { ok: false, authFailed: true, error: `balance HTTP ${status}` }
    if (status !== 200) return { ok: false, error: `balance HTTP ${status}: ${text.slice(0, 200)}` }
    // 业务码先判:非 0 是明确结论,不能因为同时缺 data 就退成"未判定"
    const bizCode = body?.['code']
    if (typeof bizCode === 'number' && bizCode !== 0) {
      return {
        ok: false,
        error: `balance 业务码 ${bizCode}: ${String(body?.['message'] ?? '').slice(0, 200)}`,
      }
    }
    const data = body?.['data']
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, error: 'balance 200 但 data 非对象 ⇒ 未判定(不猜字段)' }
    }
    const d = data as Record<string, unknown>
    const available = d['available_points']
    if (typeof available !== 'number' || !Number.isFinite(available)) {
      return {
        ok: false,
        error: `balance 200 但 available_points 非数字(键=[${Object.keys(d).join(',')}]) ⇒ 未判定`,
      }
    }
    const daily = typeof d['daily_points'] === 'number' ? d['daily_points'] : undefined
    const reward = typeof d['reward_points'] === 'number' ? d['reward_points'] : undefined
    const packs: NonNullable<RelayQuotaResult['quota']>['packs'] = []
    if (typeof daily === 'number') packs.push({ name: 'daily(每日登录发放)', remaining: daily })
    if (typeof reward === 'number') packs.push({ name: 'reward(任务奖励)', remaining: reward })
    return {
      ok: true,
      quota: {
        remaining: available,
        unit: '小浣熊积分 available_points',
        ...(packs.length ? { packs } : {}),
      },
    }
  } catch (e) {
    return { ok: false, error: `余额点查失败: ${e instanceof Error ? e.message : String(e)}` }
  }
}

/**
 * 模型清单(GET model_catalog)。
 *
 * 2026-11-25 实弹(本机已登录桌面端 + 号池 token 双证):真实形状是
 *   data.categories[] → { type, default_model, models[] }
 * 每条模型的可传 key 在 `name`/`model_name`(两者同值),另有 `visible`。
 * 旧解析只认 data.models / data.data / 顶层数组三种容器 ⇒ 线上 HTTP 200 却抛
 * "形状未实证",整平台被 fail-closed 隐藏(选择器 0 条)。本器补上 categories 容器。
 */
async function listModels(
  ctx: AdapterAccountContext,
  opts?: AdapterCallOptions,
): Promise<string[]> {
  const token = readToken(ctx)
  const res = await resolveFetchImpl(opts ?? {})(`${RACCOON_API_BASE}${MODELS_PATH}`, {
    method: 'GET',
    headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
  })
  const text = await res.text().catch(() => '')
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  let json: Record<string, unknown> | null = null
  try {
    const parsed = JSON.parse(text)
    if (parsed && typeof parsed === 'object') json = parsed as Record<string, unknown>
  } catch {}
  const container =
    json && typeof json['data'] === 'object' && json['data'] !== null
      ? (json['data'] as Record<string, unknown>)
      : json
  const categories =
    container && Array.isArray(container['categories']) ? container['categories'] : null
  // categories 容器:一平台多分类(chat/image/...),逐类展开 models[]。
  let arr: unknown[] | null = null
  if (categories) {
    const flat: unknown[] = []
    for (const c of categories) {
      if (!c || typeof c !== 'object') continue
      const models = (c as Record<string, unknown>)['models']
      if (Array.isArray(models)) flat.push(...models)
    }
    if (flat.length > 0) arr = flat
  }
  if (!arr) {
    arr =
      container && Array.isArray(container['models'])
        ? container['models']
        : container && Array.isArray(container['data'])
          ? container['data']
          : Array.isArray(container)
            ? container
            : null
  }
  if (!arr || arr.length === 0) {
    throw new Error(
      `HTTP 200 但清单形状未实证(键=[${container ? Object.keys(container).join(',') : '(非对象)'}]) ⇒ 未判定`,
    )
  }
  const out: string[] = []
  const seen = new Set<string>()
  // visible=false 的是产品内不展示的内部路由(如 raccoon-090dd3);优先只收可见模型,
  // 若上游整份清单都标了不可见,则全量返回(不伪造空清单)。
  const visibleOnly: string[] = []
  for (const m of arr) {
    if (!m || typeof m !== 'object') continue
    const rec = m as Record<string, unknown>
    const id =
      typeof rec['model_name'] === 'string' && rec['model_name'].trim()
        ? rec['model_name'].trim()
        : typeof rec['name'] === 'string' && rec['name'].trim()
          ? rec['name'].trim()
          : typeof rec['id'] === 'string'
            ? rec['id']
            : typeof rec['model_id'] === 'string'
              ? rec['model_id']
              : ''
    if (!id || seen.has(id)) continue
    seen.add(id)
    out.push(id)
    if (rec['visible'] !== false) visibleOnly.push(id)
  }
  if (out.length === 0) {
    // 容器认出来了但一条 model_name/name/id 都取不到 ⇒ 仍是"未判定",不得返回空数组
    // 让上层记成 ok=true、ids=[] —— 那会把解析失败冒充成"上游没有模型"(2026-11-25 安全线点名)。
    throw new Error(
      `HTTP 200 但清单条目无可传 key(name/model_name/id 全缺) ⇒ 未判定(键=[${Object.keys(arr[0] as Record<string, unknown>).join(',')}])`,
    )
  }
  return visibleOnly.length > 0 ? visibleOnly : out
}

// =============================================================================
// 认证失败判定与错误分级
// =============================================================================

const AUTH_BODY_MARKERS = [
  'unauthorized',
  'authentication failed',
  'token expired',
  'access token missing',
  'auth_access_token_missing',
  'auth_refresh_token',
]

function isAuthFailure(statusCode: number, bodyText: string): boolean {
  if (statusCode === 401 || statusCode === 403) return true
  const lower = bodyText.toLowerCase()
  return AUTH_BODY_MARKERS.some((m) => lower.includes(m))
}

function isAuthError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : typeof err === 'string' ? err : ''
  const m = message.match(/HTTP\s+(\d{3})/i)
  const status = m ? Number(m[1]) : 0
  return isAuthFailure(status, message)
}

function classifyUpstreamFailure(
  statusCode: number,
  bodyText: string,
): {
  kind: 'auth' | 'credit' | 'session_dead' | 'rate' | 'not_found' | 'request' | 'server' | 'client'
} {
  // 配额先于 429:上游常把耗尽包成 429,先判限流会让耗尽号 60 秒后又被挑中
  if (isCreditFailure(statusCode, bodyText)) return { kind: 'credit' }
  if (statusCode === 429) return { kind: 'rate' }
  if (isAuthFailure(statusCode, bodyText)) return { kind: 'auth' }
  if (statusCode === 404) return { kind: 'not_found' }
  if (statusCode >= 500) return { kind: 'server' }
  return { kind: 'client' }
}

// =============================================================================
// 导出
// =============================================================================

export const raccoonAdapter: RelayUpstreamAdapter = {
  providerCode: 'raccoon',
  buildChatRequest,
  translateStreamChunk,
  translateNonStream,
  checkHealth,
  getQuota,
  listModels,
  isAuthFailure,
  isAuthError,
  classifyUpstreamFailure,
  // 网页 RT 换票(种入一次 raccoon_refresh_token 后永久轮换;无 RT 行返回 null 不误伤)
  refreshToken,
  // balance/tasks 真弹实证 ⇒ 余额能力为真
  quotaSupported: true,
  // 有网页 RT 即可续;无 RT 的行由 refreshToken() 返回 null,调度器不计失败
  refreshTokenSupported: true,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

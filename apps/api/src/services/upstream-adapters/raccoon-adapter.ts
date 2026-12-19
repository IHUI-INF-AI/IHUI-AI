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
 *   ② 刷新端点 `POST /api/web/auth/v1/refresh` 对桌面 IAM token 与网页 `xhx_token`
 *      **都回 200**;当前票未临期时同票返回、不延长,属于校验/回显而非 grant。
 *      平台不发 1 年 `raccoon_refresh_token`;网页/桌面票据都是 30 天 IAM。
 *   ③ 永久保活不靠 refresh,靠滚动授权:任意有效 `xhx_token` 走
 *      `/authorize?login_source=desktop&desktop_callback=loopback` → 一次性 code →
 *      `POST /api/web/auth/v1/login_with_authorization_code`,换一张新的 30 天票。
 *      落地 `scripts/raccoon-keepalive/`,计划任务每天检查、到期前 8 天自动换票并写回号池。
 *      适配器仍保留 refresh 腿,只作到期前校验/告警;同票未延长会显式拒绝,不把回显当续期。
 *   详见 docs/raccoon-relay-api.md §2 与 §2.1。
 */
import { ProxyAgent, fetch as undiciFetch } from 'undici'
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
 * 即:平台实际不发 1 年 RT,刷新端点只是校验/回显,不是 grant。本适配器只在最后
 * 10 分钟才打刷新端点;若回票未延长有效期则显式报错,不把同票当成功。提前不发请求,
 * 避免同票回显在到期前几十天就把号记成连败。
 */
const REFRESH_PATH = '/api/web/auth/v1/refresh'

// =============================================================================
// 官方 Web 客户端指纹(2026-12-12 立)
// =============================================================================

/**
 * 立因(实测):此前四个端点的请求头只有 content-type / accept / authorization,
 * undici 默认 `User-Agent: undici` 就是一枚机器人签名。上游风控直接判
 * 「检测到异常调用或非官方客户端访问」(429 code 200109),三个号分别在
 * 873 / 899 / 50 次调用内全部被软封。这不是模型、账号或协议能力问题,
 * 是传输层身份不像浏览器。
 *
 * 本层只补**传输身份**,不改 body 契约(那是 11-11 取证的
 * `/api/web/llm/v2/chat/completions` 形状):UA 用与 sec-ch-ua 同版本的
 * Chrome/Windows 真实串,Origin/Referer 指向对话页,补齐 sec-fetch-* 与
 * Accept-Language —— 浏览器发什么,我们发什么。
 */
const RACCOON_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'

/** 浏览器级公共头(不含鉴权);鉴权由调用方按需补 */
function browserHeaders(accept: string): Record<string, string> {
  return {
    'user-agent': RACCOON_UA,
    origin: RACCOON_API_BASE,
    referer: `${RACCOON_API_BASE}/chat`,
    'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8',
    'sec-ch-ua': '"Chromium";v="140", "Not?A_Brand";v="24", "Google Chrome";v="140"',
    'sec-ch-ua-mobile': '?0',
    'sec-ch-ua-platform': '"Windows"',
    'sec-fetch-dest': 'empty',
    'sec-fetch-mode': 'cors',
    'sec-fetch-site': 'same-origin',
    accept,
  }
}

/** Bearer 鉴权 + 浏览器公共头(写操作) */
function authBrowserHeaders(token: string, accept: string): Record<string, string> {
  return { ...browserHeaders(accept), authorization: `Bearer ${token}` }
}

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
  // 平台没有真 RT:任何"提前刷新"都只会拿回同票。只在最后 10 分钟才打端点,
  // 避免把同票回显判成失败、在到期前几十天就把号记成连败。
  if (currentExpiresAt) {
    const msLeft = currentExpiresAt.getTime() - Date.now()
    if (msLeft > 10 * 60_000) return null
  }
  const doFetch = resolveFetchImpl(opts)
  const headers: Record<string, string> = {
    ...browserHeaders('application/json'),
    'Content-Type': 'application/json',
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
    ...authBrowserHeaders(token, req.stream ? 'text/event-stream' : 'application/json'),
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
    headers: authBrowserHeaders(token, 'application/json'),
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
    headers: authBrowserHeaders(token, 'application/json'),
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

function raccoonRecordId(rec: Record<string, unknown>): string {
  if (typeof rec['model_name'] === 'string' && rec['model_name'].trim()) {
    return rec['model_name'].trim()
  }
  if (typeof rec['name'] === 'string' && rec['name'].trim()) return rec['name'].trim()
  if (typeof rec['id'] === 'string') return rec['id']
  if (typeof rec['model_id'] === 'string') return rec['model_id']
  return ''
}

function raccoonNumber(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return v
  if (typeof v === 'string' && v.trim() && Number.isFinite(Number(v))) {
    const n = Number(v)
    return n >= 0 ? n : undefined
  }
  return undefined
}

/** 解析真实 model_catalog:倍率取 billing_effective_multiplier(缺省回 billing_multiplier),
 *  上下文/输出取 params.context_window / params.max_tokens,视觉按 tags/文案判。 */
export function parseRaccoonModelEntries(
  json: Record<string, unknown> | null,
): NonNullable<RelayModelListResult['models']> | null {
  if (!json) return null
  const container =
    json['data'] && typeof json['data'] === 'object' && !Array.isArray(json['data'])
      ? (json['data'] as Record<string, unknown>)
      : json
  const categories = Array.isArray(container['categories']) ? container['categories'] : null
  const flat: Record<string, unknown>[] = []
  if (categories) {
    for (const c of categories) {
      if (!c || typeof c !== 'object') continue
      const models = (c as Record<string, unknown>)['models']
      if (Array.isArray(models)) {
        for (const m of models) {
          if (m && typeof m === 'object' && !Array.isArray(m)) {
            flat.push(m as Record<string, unknown>)
          }
        }
      }
    }
  }
  let arr: unknown[] | null = flat.length > 0 ? flat : null
  if (!arr) {
    arr = Array.isArray(container['models'])
      ? container['models']
      : Array.isArray(container['data'])
        ? container['data']
        : Array.isArray(json)
          ? (json as unknown[])
          : null
  }
  if (!arr || arr.length === 0) return null
  const records = arr.filter(
    (m): m is Record<string, unknown> => !!m && typeof m === 'object' && !Array.isArray(m),
  )
  const visibleRecords = records.filter((r) => r['visible'] !== false)
  const chosen = visibleRecords.length > 0 ? visibleRecords : records
  const out: NonNullable<RelayModelListResult['models']> = []
  const seen = new Set<string>()
  for (const rec of chosen) {
    const id = raccoonRecordId(rec)
    if (!id || seen.has(id)) continue
    seen.add(id)
    // description 是模型展示名(如 GLM-5.4),display_description 是中文用途说明;
    // 展示名必须优先取 description,否则会把一整句能力介绍写进 display_name。
    const display =
      (typeof rec['description'] === 'string' && rec['description'].trim()) ||
      (typeof rec['display_description'] === 'string' && rec['display_description'].trim()) ||
      id
    const entry: NonNullable<RelayModelListResult['models']>[number] = { id, name: display }
    const effective = raccoonNumber(rec['billing_effective_multiplier'])
    const base = raccoonNumber(rec['billing_multiplier'])
    const multiplier = effective ?? base
    if (multiplier !== undefined) entry.pointsMultiplier = multiplier
    const params =
      rec['params'] && typeof rec['params'] === 'object'
        ? (rec['params'] as Record<string, unknown>)
        : null
    const ctxLen = raccoonNumber(params?.['context_window'])
    if (ctxLen && ctxLen > 0) entry.contextLength = ctxLen
    const maxOut = raccoonNumber(params?.['max_tokens'])
    if (maxOut && maxOut > 0) entry.maxOutputTokens = maxOut
    const tags = Array.isArray(rec['tags']) ? rec['tags'].filter((t): t is string => typeof t === 'string') : []
    if (tags.some((t) => /vision|image/i.test(t))) entry.supportsVision = true
    else if (typeof rec['supports_vision'] === 'boolean') entry.supportsVision = rec['supports_vision']
    const toolFlag = rec['supports_tool_call'] ?? rec['supports_function_call']
    if (typeof toolFlag === 'boolean') entry.supportsToolCall = toolFlag
    entry.rawMetadata = Object.fromEntries(
      Object.entries({
        billing_multiplier: rec['billing_multiplier'],
        billing_effective_multiplier: rec['billing_effective_multiplier'],
        billing_status: rec['billing_status'],
        billing_discounts: rec['billing_discounts'],
        tags: rec['tags'],
        ability_level: rec['ability_level'],
        api_protocol: rec['api_protocol'],
        params: rec['params'],
      }).filter(([, v]) => v !== undefined),
    )
    out.push(entry)
  }
  return out
}

async function listModelsDetailed(
  ctx: AdapterAccountContext,
  opts?: ModelListCallOptions,
): Promise<RelayModelListResult> {
  try {
    const token = readToken(ctx)
    const res = await resolveFetchImpl(opts ?? {})(`${RACCOON_API_BASE}${MODELS_PATH}`, {
      method: 'GET',
      headers: authBrowserHeaders(token, 'application/json'),
    })
    const text = await res.text().catch(() => '')
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}${text ? `: ${text.slice(0, 160)}` : ''}` }
    let json: Record<string, unknown> | null = null
    try {
      const parsed = JSON.parse(text)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        json = parsed as Record<string, unknown>
      }
    } catch {
      /* 非 JSON */
    }
    const models = parseRaccoonModelEntries(json)
    if (!models) return { ok: false, error: 'HTTP 200 但清单形状未实证 ⇒ 未判定' }
    return { ok: true, scope: 'upstream-account', models }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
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

/**
 * 账号级临时封禁话术（2026-12-11 立）。
 *
 * 现网实测：小浣熊把「检测到异常调用或非官方客户端访问，账号已临时限制使用，
 * 限制将在几小时后自动恢复」包成 429 + `code: 200109`。它不是普通限流：
 *  - 普通限流几秒/几分钟就恢复，这个要几小时；
 *  - 若判成 `rate`，只冷却几分钟 ⇒ 冷却到期又挑中同一封禁号、继续累积风控，
 *    甚至延长封禁（现网两个账号已连续失败 41/42 次）；
 *  - 且 `rate` 不降健康度 ⇒ 管理员面板永远显示 healthy，看不见问题。
 *
 * 判成 `risk`：30 分钟起线性翻倍、封顶 6 小时，并把 `health_status` 降为 `degraded`。
 */
const RACCOON_RISK_BODY_RE = /200109|检测到异常调用|非官方客户端访问|账号已临时限制/

function classifyUpstreamFailure(
  statusCode: number,
  bodyText: string,
): {
  kind:
    | 'auth'
    | 'credit'
    | 'session_dead'
    | 'risk'
    | 'rate'
    | 'not_found'
    | 'request'
    | 'server'
    | 'client'
} {
  // 配额先于 429:上游常把耗尽包成 429,先判限流会让耗尽号 60 秒后又被挑中
  if (isCreditFailure(statusCode, bodyText)) return { kind: 'credit' }
  // 账号级临时封禁先于普通 429:冷却要按小时量级,健康度要降级
  if (RACCOON_RISK_BODY_RE.test(bodyText)) return { kind: 'risk' }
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
  listModelsDetailed,
  isAuthFailure,
  isAuthError,
  classifyUpstreamFailure,
  // 刷新腿只作到期前校验/告警；永久保活由 scripts/raccoon-keepalive 滚动授权完成
  refreshToken,
  // balance/tasks 真弹实证 ⇒ 余额能力为真
  quotaSupported: true,
  // 刷新端点只回同票；保活任务每 25 天左右换新 30 天票
  refreshTokenSupported: true,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

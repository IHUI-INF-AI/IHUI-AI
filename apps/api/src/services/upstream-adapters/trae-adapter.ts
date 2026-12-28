// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Trae CN(字节 AI IDE)上游适配器(2026-10-22 立)。
 *
 * 主路线:remote chat_sessions 两步会话(web 渠道,账号池友好)——
 *   1. POST {base}/chat_sessions           创建回合 → chat_session_id / message_id
 *   2. GET  {base}/chat_sessions/{id}/events?reply_to_message_id={mid}   SSE 拉流
 *   收尾 POST {base}/chat_sessions/{id}/stop 尽力而为,失败忽略(不阻塞主链路)
 *
 * Trae 是多段式协议 → 走 executeChat 整体执行入口(自管 fetch);
 * 单段式三件套(buildChatRequest/translateStreamChunk/translateNonStream)保留但直接抛错,
 * 转发层检测到 executeChat 存在就不会调它们。
 *
 * 401/403 自愈:创建/拉流任一请求命中鉴权失败 → 抛 TraeAuthFailureError,
 * 由转发层触发 refreshToken 后重试;适配器内部不循环重试。
 *
 * 协议字段实证(2026-10-22,反解 solo.trae.cn 线上 bundle `8974.b76c7073.js`):
 * - 创建体含 `custom_model` 描述符与 `query: JSON.stringify(块数组)`,见 buildCreatePayload
 * - 采样参数 `temperature/top_p/presence_penalty/frequency_penalty/seed/stop/
 *   response_format/max_output_tokens` 在整份 web bundle 中零出现 → 服务端固定,
 *   协议层无可发字段;其中 json mode 与 stop 由网关侧模拟(提示词 / 流式截断)
 * - `reasoning_effort_level` 是协议内真实字段,落在 `custom_model` 上,
 *   合法枚举由 model_list 的 `reasoning_effort_config.options` 给出
 */
import { ProxyAgent, fetch as undiciFetch } from 'undici'
import { isProductionGuard } from '../../config/index.js'
import { redactCredentialText } from '../../utils/redact-credential-text.js'
import type {
  AdapterAccountContext,
  AdapterCallOptions,
  ChatExecuteOptions,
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
import {
  buildExchangeTokenBody,
  buildExchangeTokenProofBody,
  deviceMaterialFromSecrets,
  TRAE_EXCHANGE_TOKEN_COMBOS,
  TRAE_EXCHANGE_TOKEN_PROOF_URL as TRAE_EXCHANGE_TOKEN_PROOF_URL_DEFAULT,
  buildQueryBlocks,
  buildTraeCustomModel,
  createStopSequenceFilter,
  contentToText,
  deriveBizSessionId,
  extractEntUsage,
  extractErrorInfo,
  extractTraePlanId,
  extractGetUserTokenPayload,
  extractReasoningDelta,
  extractTextDelta,
  extractThoughtSnapshot,
  extractTokenPayload,
  extractUsage,
  flattenQuery,
  iterateSseEvents,
  normalizeEventName,
  responseFormatHint,
  sanitizeToolModeSystem,
  SSE_IDLE_TIMEOUT_MS,
  TERMINAL_EVENT_NAMES,
  type OpenAiUsage,
} from './trae-protocol.js'
import {
  fetchTraeUpstreamCatalog,
  type TraeUpstreamModelEntry,
} from './trae-upstream-catalog.js'
import {
  buildTraeToolProtocolHint,
  extractTraeFinalSummary,
  extractTraeToolSpecs,
  parseTraeToolCalls,
  type TraeParsedToolCall,
} from './trae-tool-protocol.js'
import { buildCookieHeader } from '../relay-account-format.js'
import { getExactModelContextCapacity } from '@ihui/api-client/model-context-capacity'

// =============================================================================
// 上游端点与 web 渠道指纹常量
// =============================================================================

/**
 * 端点可覆写档(2026-10-23 立):默认值 = 线上实证值,非生产档下允许用环境变量指到
 * 本机假上游,以便真跑协议线(见 tests/relay-trae-adapter-http.test.ts)。
 * 生产(NODE_ENV=production)一律吃死默认值 —— 环境变量不得把线上流量指走。
 */
function endpoint(name: string, fallback: string): string {
  if (isProductionGuard) return fallback
  const v = process.env[name]?.trim()
  if (!v || !/^https?:\/\//.test(v)) return fallback
  return v.replace(/\/$/, '')
}

/** remote 会话 API 基址(web 渠道,solo.trae.cn 前端同款) */
const TRAE_REMOTE_BASE = endpoint(
  'TRAE_REMOTE_BASE',
  'https://trae-api-cn.mchost.guru/api/remote/v1',
)
/** OAuth token 交换端点(无需 Authorization) */
const TRAE_EXCHANGE_TOKEN_URL = endpoint(
  'TRAE_EXCHANGE_TOKEN_URL',
  'https://api.trae.cn/cloudide/api/v3/trae/oauth/ExchangeToken',
)
/** 新版(设备证明)ExchangeToken 端点;可经 env 覆写供本机假上游联调 */
const TRAE_EXCHANGE_TOKEN_PROOF_URL = endpoint(
  'TRAE_EXCHANGE_TOKEN_PROOF_URL',
  TRAE_EXCHANGE_TOKEN_PROOF_URL_DEFAULT,
)
/** web 官网 cookie 换票端点(线上实证:credentials:'include' 纯靠 HttpOnly cookie,
 * 返回 Result{Token,ExpiredAt};web 号无 refreshToken 时的自动续票唯一通道) */
const TRAE_GET_USER_TOKEN_URL = endpoint(
  'TRAE_GET_USER_TOKEN_URL',
  'https://api.trae.cn/cloudide/api/v3/common/GetUserToken',
)
/** 换票请求的站点身份(请求出自 work.trae.cn 页面,与 chat 的 solo.trae.cn 不同源) */
const WEB_LOGIN_ORIGIN = 'https://work.trae.cn'
/** 积分余额端点(线上实证 2026-10-23:带 `Authorization: Cloud-IDE-JWT` ⇒ 200 且回
 *  usage_summary;无凭据 ⇒ 401 body.code=1001。只读,不进调度轮询) */
const TRAE_ENT_USAGE_URL = endpoint(
  'TRAE_ENT_USAGE_URL',
  'https://api.trae.cn/trae/api/v2/pay/web_user_ent_usage',
)

const WEB_ORIGIN = 'https://solo.trae.cn'
const WEB_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36'
/** 线上 web 客户端版本(index.html 的 window.gfdatav1.ver;bundle 展示层从未硬编码) */
const WEB_APP_VERSION = process.env.TRAE_WEB_APP_VERSION?.trim() || '1.0.0.315'
/** web 客户端上报的浏览器时区(Intl 结果;容器无 tzdata 时回落 CN 默认值) */
const WEB_TIMEZONE =
  process.env.TRAE_USER_TIMEZONE?.trim() ||
  Intl.DateTimeFormat().resolvedOptions().timeZone ||
  'Asia/Shanghai'
/** 收尾 stop 的兜底超时(ms):上游 stop 端点慢/挂起时最多等这么久,否则生成器
 *  finally 永不返回 ⇒ SSE 悬挂、账号并发槽位(每账号上限 3)被长期占用(SDB-20) */
const STOP_TIMEOUT_MS = 15_000

/**
 * web 渠道请求头(线上实证:solo.trae.cn main bundle 858726/857014)。
 * - CN 配置 `includeUserRegionHeader:false` ⇒ 不发 `x-user-region`(多发即指纹偏差)
 * - `X-Trae-User-Timezone` 是浏览器 Intl 实时值,固定为 Asia/Shanghai 属可接受近似
 * - `X-Trae-Authorized-Services` 只在账号有 LINKED provider 时发送;本网关无此概念 ⇒ 不发
 * - 全链路无签名/nonce/hmac,设备头只出现在企业 frontier 链路,web chat 零 device-id
 */
function buildWebHeaders(jwt: string, accept: 'json' | 'sse'): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Cloud-IDE-JWT ${jwt}`,
    'X-Trae-Client-Type': 'web',
    'X-Preferenced-Language': 'zh-CN',
    'X-Trae-User-Timezone': WEB_TIMEZONE,
    Origin: WEB_ORIGIN,
    Referer: `${WEB_ORIGIN}/`,
    'User-Agent': WEB_USER_AGENT,
  }
  if (accept === 'json') headers['Content-Type'] = 'application/json'
  else headers['Accept'] = 'text/event-stream'
  return headers
}

// =============================================================================
// 鉴权失败错误(转发层据此触发 refreshToken 重试)
// =============================================================================

/** Trae 上游 401/403 鉴权失败(跨 realm 判定用 name,不依赖 instanceof 唯一途径)
 * @public 仅测试钉住(判据先行族,G-1200042):生产面暂无消费方,单测直接 import;若日后有生产消费方应删本标注
 */
export class TraeAuthFailureError extends Error {
  readonly statusCode: number
  constructor(statusCode: number, detail?: string) {
    super(
      `Trae 上游鉴权失败(HTTP ${statusCode})${detail ? `: ${redactUpstreamSummary(detail).slice(0, 300)}` : ''}`,
    )
    this.name = 'TraeAuthFailureError'
    this.statusCode = statusCode
  }
}

/** 是否为 Trae 鉴权失败错误(供转发层/测试判定) */
export function isTraeAuthFailure(e: unknown): boolean {
  if (e instanceof TraeAuthFailureError) return true
  return (
    typeof e === 'object' && e !== null && (e as { name?: unknown }).name === 'TraeAuthFailureError'
  )
}

/**
 * 账号套餐不包含当前模型(目录 access.data.identity_list 不含账号套餐)。
 * 属于账号×模型的能力不匹配,不是账号失效,也不该等上游 SSE 回 1005 才换号——
 * 提前快速失败,转发层不罚号,继续找同平台有资格的其他套餐账号或其他平台。
 */
export class TraePlanRestrictedError extends Error {
  readonly model: string
  readonly accountPlanId: number
  readonly allowedPlanIds: number[]
  constructor(model: string, accountPlanId: number, allowedPlanIds: number[]) {
    super(
      `Trae 账号套餐(${accountPlanId})不包含模型 ${model}(可选套餐:${allowedPlanIds.join('/')})`,
    )
    this.name = 'TraePlanRestrictedError'
    this.model = model
    this.accountPlanId = accountPlanId
    this.allowedPlanIds = allowedPlanIds
  }
}

export function isTraePlanRestrictedError(e: unknown): boolean {
  if (e instanceof TraePlanRestrictedError) return true
  return (
    typeof e === 'object' && e !== null && (e as { name?: unknown }).name === 'TraePlanRestrictedError'
  )
}

// =============================================================================
// fetch 解析(测试缝 > 账号级代理 > 全局直连)
// =============================================================================

/** proxyUrl → ProxyAgent 进程内缓存(每账号代理一个连接池,避免重复建 agent) */
const proxyAgentCache = new Map<string, ProxyAgent>()

function makeProxiedFetch(proxyUrl: string): typeof fetch {
  let agent = proxyAgentCache.get(proxyUrl)
  if (!agent) {
    agent = new ProxyAgent(proxyUrl)
    proxyAgentCache.set(proxyUrl, agent)
  }
  const dispatcher = agent
  // 必须用 npm undici 自身的 fetch:Node 内置 fetch 与 npm undici 的 Dispatcher 不互通(见 utils/proxy-dispatcher.ts 同款教训)
  return ((input: string | URL, init?: RequestInit) =>
    undiciFetch(
      input as never,
      { ...(init ?? {}), dispatcher } as never,
    ) as unknown as Promise<Response>) as unknown as typeof fetch
}

/** 优先级:opts.fetchImpl(测试打桩)> opts.proxyUrl(账号级代理)> 全局直连 */
function resolveFetchImpl(opts: ChatExecuteOptions): typeof fetch {
  if (opts.fetchImpl) return opts.fetchImpl
  if (opts.proxyUrl) return makeProxiedFetch(opts.proxyUrl)
  return globalThis.fetch.bind(globalThis)
}

// =============================================================================
// 创建会话请求体
// =============================================================================

/**
 * 工具模式下 messages 预处理(2026-12-09 立)。
 *
 * 旧行为(drop)整体丢弃 system,把行为约束一起丢掉了 —— 实测 Doubao-Seed-2.1-Pro
 * 在「同一件事不要重复创建两次」缺席时,对同一张表连续 create 三次。
 * 现默认 background:system 清洗后保留,由 flattenQuery 以 [Task Background] 注入。
 * 回退开关:TRAE_TOOL_SYSTEM_MODE=drop(旧行为) / raw(原样透传)。
 */
function resolveToolModeMessages(
  messages: Parameters<typeof flattenQuery>[0],
): Parameters<typeof flattenQuery>[0] {
  const mode = (process.env['TRAE_TOOL_SYSTEM_MODE'] ?? 'background').trim().toLowerCase()
  if (mode === 'drop') return messages.filter((m) => m.role !== 'system')
  if (mode === 'raw') return messages
  const out: Parameters<typeof flattenQuery>[0] = []
  for (const m of messages) {
    if (m.role !== 'system') {
      out.push(m)
      continue
    }
    const cleaned = sanitizeToolModeSystem(contentToText(m.content))
    if (cleaned !== '') out.push({ ...m, content: cleaned })
  }
  return out
}

/**
 * 组装 chat_sessions 创建请求体(字段面对齐线上 web 客户端 `buildSendMessageRequest`)。
 * - model="auto" → model_selection_strategy:"auto" 且 model_name 留空、不带 custom_model
 * - 手动选模 → 附 `custom_model` 描述符(reasoning_effort_level / prompt_max_tokens 的载体)
 * - model 以 "-work" 结尾 → solo_work_remote 智能体 + mode:"work"
 * - query 用 JSON.stringify(块数组) 而非裸文本(线上实证形状)
 * - biz_session_id 用账号+模型恒定派生值(上游按会话做风控/配额,严禁随机)
 */
function buildCreatePayload(
  accountId: string,
  req: NormalizedChatRequest,
  modelConfig?: Record<string, unknown> | null,
): Record<string, unknown> {
  const model = req.model ?? ''
  const isWork = model.endsWith('-work')
  const isAuto = model === 'auto'
  // 2026-12-01:Trae 协议体没有 tools 字段,工具调用走网关侧受控 JSON 协议。
  // 工具清单与输出规则注入 query;模型返回 JSON 后由 executeChat 解析成 tool_calls。
  // tool_choice='none' 或无合法工具时不注入,原请求语义完全不变。
  const toolHint = buildTraeToolProtocolHint(req.tools, req.toolChoice, req.parallelToolCalls)
  // 登录态标识:uid 由导入时从 JWT `data.id` 解析;`auto:` 前缀 = 解不出(未登录形态)⇒ 不发
  const userId = accountId.startsWith('auto:') ? '' : accountId
  const commonParams: Record<string, unknown> = {
    language: 'zh-cn',
    app_language: 'zh-cn',
    quality: 'stable',
    app_version: WEB_APP_VERSION,
    user_identity: 'Free',
    is_freshman: '0',
    // CN 配置 teaScope/teaTenant 均为 marscode(8974:22591);旧值 marscode-cn 不存在于 bundle
    scope: 'marscode',
    tenant: 'marscode',
    region: 'cn',
    aiRegion: 'CN',
    is_privacy_mode: 0,
    privacy_mode: 'off',
    // 线上 `solo_chat_mode:(t=d.mode)?t:""` —— 跟随 code/work;chat 模式当前上游
    // 不接受 chat_sessions 两步会话(创建后事件流无字节,且会在账号上留 operation_in_progress)
    solo_chat_mode: isWork ? 'work' : 'code',
    biz_session_id: deriveBizSessionId(accountId, model, req.conversationId || ''),
  }
  if (userId) {
    // 登录用户上下文(main bundle 890993):biz_user_id / user_unique_id 同源 userId
    commonParams.biz_user_id = userId
    commonParams.user_unique_id = userId
  }

  // response_format 兜底:上游无此字段。json_schema 已由网关注入过同文案提示,
  // 这里用 includes 去重,避免同一 schema 提示出现两次;json_object 在此首次注入。
  //
  // 2026-12-01:Trae 协议体没有 tools 字段,工具调用走网关侧受控 JSON 协议。
  // 工具清单与输出规则注入 query;模型返回 JSON 后由 executeChat 解析成 tool_calls。
  // tool_choice='none' 或无合法工具时不注入,原请求语义完全不变。
  // 2026-12-09:工具模式下不再整体丢弃 system。旧行为把「同一件事不要重复创建两次」
  // 「同名对象先读取确认」等行为约束一起丢掉,实测导致同一表格被连续创建三次;
  // 现改为清洗后以 [Task Background] 降级注入(见 resolveToolModeMessages)。
  const queryMessages = toolHint === null ? req.messages : resolveToolModeMessages(req.messages)
  // 2026-12-15:maxChars 不再写死 32000。32000 是抓取占位值,GLM-5.4 官方窗口
  // 1,048,576 token;写死 32K 字符会把历史压到三万多字符,模型再大也用不上。
  // 精确表命中的模型按窗口给字符预算(中文按 1 token≈1 字符保守估),
  // 未登记模型仍守旧的 32K 字符,避免未知上游被大请求打崩。
  const officialContext = getExactModelContextCapacity(req.model ?? '')
  const maxQueryChars = officialContext
    ? Math.min(officialContext, 1_000_000)
    : 32_000
  const baseQuery = flattenQuery(queryMessages, {
    maxChars: maxQueryChars,
    toolResultMaxChars: 20000,
    // 工具模式下 system 标签降级为任务背景;非工具路径保持原标签。
    systemLabel: toolHint !== null ? '[Task Background]' : undefined,
  })
  const instructions: string[] = []
  const hint = responseFormatHint(req.responseFormat)
  if (hint !== null && !baseQuery.includes(hint)) instructions.push(hint)
  if (toolHint !== null && !baseQuery.includes(toolHint)) instructions.push(toolHint)
  const queryText =
    instructions.length === 0
      ? baseQuery
      : baseQuery === ''
        ? `[System Instructions]\n${instructions.join('\n\n')}`
        : `[System Instructions]\n${instructions.join('\n\n')}\n\n${baseQuery}`

  const initialMessage: Record<string, unknown> = {
    chat_session_id: '',
    content: [],
    query: JSON.stringify(buildQueryBlocks(queryText)),
    model_name: isAuto ? '' : model,
    agent_type: isWork ? 'solo_work_remote' : 'solo_agent_remote',
    agent_id: isWork ? 'solo_work_remote' : 'solo_agent_remote',
    model_selection_strategy: isAuto ? 'auto' : 'manual',
    common_params: JSON.stringify(commonParams),
  }

  const customModel = buildTraeCustomModel(model, modelConfig, req.reasoningEffort)
  if (customModel) initialMessage.custom_model = customModel

  return {
    mode: isWork ? 'work' : 'code',
    environment_id: 'default',
    env: 'remote',
    auto_create_project: false,
    origin: 'web',
    initial_message: initialMessage,
  }
}

// =============================================================================
// model_list 模型元数据缓存(custom_model / reasoning 枚举的权威来源)
// =============================================================================

type TraeModelConfig = Record<string, unknown>

const MODEL_CONFIG_TTL_MS = 5 * 60_000
const modelConfigCache = new Map<string, { at: number; configs: TraeModelConfig[] }>()

/** 缓存键 = 账号 uid + token(换 token 即失效,避免跨账号串数据) */
function modelConfigCacheKey(ctx: AdapterAccountContext): string {
  return `${ctx.row.uid}\x1f${ctx.credentials.token}`
}

/** 命中缓存(不论是否过期都返回,过期标记供调用方决定是否刷新) */
function readModelConfigCache(
  ctx: AdapterAccountContext,
): { fresh: boolean; configs: TraeModelConfig[] } | null {
  const entry = modelConfigCache.get(modelConfigCacheKey(ctx))
  if (!entry) return null
  return { fresh: Date.now() - entry.at <= MODEL_CONFIG_TTL_MS, configs: entry.configs }
}

function rememberModelConfigs(ctx: AdapterAccountContext, configs: TraeModelConfig[]): void {
  modelConfigCache.set(modelConfigCacheKey(ctx), { at: Date.now(), configs })
}

/** 拉取 Trae 云端模型目录并归一成 model_configs 形状;失败抛错(调用方降级,绝不阻断 chat) */
async function fetchModelConfigs(
  ctx: AdapterAccountContext,
  fetchImpl: typeof fetch,
  jwt: string,
  signal?: AbortSignal,
): Promise<TraeModelConfig[]> {
  const catalog = await fetchTraeUpstreamCatalog(
    {
      uid: ctx.row.uid,
      token: jwt,
      deviceId: ctx.row.deviceId ?? null,
      machineId: ctx.row.machineId ?? null,
    },
    { fetchImpl, signal },
  )
  return catalog.configs
}

/**
 * 取模型元数据:新鲜缓存 → 直用;否则刷新,失败回退过期缓存(可用性优先)。
 * 典型场景:首个 chat 请求触发一次云端目录(轻量不耗配额),之后 5 分钟内复用。
 */
async function ensureModelConfigs(
  ctx: AdapterAccountContext,
  fetchImpl: typeof fetch,
  jwt: string,
  signal?: AbortSignal,
): Promise<TraeModelConfig[]> {
  const cached = readModelConfigCache(ctx)
  if (cached?.fresh) return cached.configs
  try {
    const configs = await fetchModelConfigs(ctx, fetchImpl, jwt, signal)
    rememberModelConfigs(ctx, configs)
    return configs
  } catch {
    return cached?.configs ?? []
  }
}

/** 按模型名挑 model_config(兼容 name / config_name;`-work` 后缀剥离) */
function pickModelConfig(configs: TraeModelConfig[], model: string): TraeModelConfig | null {
  const name = (model.endsWith('-work') ? model.slice(0, -5) : model).toLowerCase()
  for (const c of configs) {
    const candidates = [c.name, c.config_name]
    if (candidates.some((v) => typeof v === 'string' && v.toLowerCase() === name)) return c
  }
  return null
}

// -----------------------------------------------------------------------------
// 账号套餐识别(2026-12-21):目录里每个模型都带 access.data.identity_list(可用的套餐 ID),
// 但同一平台账号套餐不同 —— Free 号请求 Lite/Pro 专属模型时上游会在 SSE 里回
// code=1005 {plan:5}。旧路径每个号都要建会话、拉事件流才失败,11 个号白等十几秒。
// 这里按账号缓存套餐 ID(10 分钟),发会话前先比对,不匹配则毫秒级快速换号且不罚号。
// -----------------------------------------------------------------------------

const ACCOUNT_PLAN_TTL_MS = 10 * 60_000
const ACCOUNT_PLAN_MAX = 500
const accountPlanCache = new Map<string, { at: number; planId: number | null }>()

function accountPlanCacheKey(ctx: AdapterAccountContext): string {
  return `${ctx.row.uid}\x1f${ctx.credentials.token}`
}

async function resolveTraeAccountPlanId(
  ctx: AdapterAccountContext,
  fetchImpl: typeof fetch,
  jwt: string,
  signal?: AbortSignal,
): Promise<number | null> {
  const key = accountPlanCacheKey(ctx)
  const cached = accountPlanCache.get(key)
  if (cached && Date.now() - cached.at <= ACCOUNT_PLAN_TTL_MS) return cached.planId
  const cookieHeader = buildCookieHeader(ctx.credentials.cookies)
  const timeoutSignal = AbortSignal.timeout(5_000)
  const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal
  try {
    const res = await fetchImpl(TRAE_ENT_USAGE_URL, {
      method: 'GET',
      headers: {
        Authorization: `Cloud-IDE-JWT ${jwt}`,
        Accept: 'application/json',
        Origin: WEB_LOGIN_ORIGIN,
        Referer: `${WEB_LOGIN_ORIGIN}/`,
        'User-Agent': WEB_USER_AGENT,
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      },
      signal: combinedSignal,
    })
    if (!res.ok) return cached?.planId ?? null
    const planId = extractTraePlanId(await res.json().catch(() => null))
    if (planId !== null) {
      if (!accountPlanCache.has(key) && accountPlanCache.size >= ACCOUNT_PLAN_MAX) {
        const oldest = accountPlanCache.keys().next().value
        if (oldest !== undefined) accountPlanCache.delete(oldest)
      }
      accountPlanCache.set(key, { at: Date.now(), planId })
    }
    return planId ?? cached?.planId ?? null
  } catch {
    return cached?.planId ?? null
  }
}

async function assertTraeModelPlanAllowed(
  ctx: AdapterAccountContext,
  modelConfig: TraeModelConfig | null,
  modelName: string,
  fetchImpl: typeof fetch,
  jwt: string,
  signal?: AbortSignal,
): Promise<void> {
  if (!modelConfig) return
  const rawAllowed = modelConfig.allowed_plan_ids
  if (!Array.isArray(rawAllowed)) return // 目录未给套餐约束 ⇒ 无法判定,放行
  const allowedPlanIds = rawAllowed
    .map((v) => Number(v))
    .filter((v) => Number.isInteger(v))
  if (allowedPlanIds.length === 0) {
    throw new TraePlanRestrictedError(modelName, -1, [])
  }
  const accountPlanId = await resolveTraeAccountPlanId(ctx, fetchImpl, jwt, signal)
  if (accountPlanId === null) return // 套餐查不到 ⇒ 未判定,交给上游兜底
  if (!allowedPlanIds.includes(accountPlanId)) {
    throw new TraePlanRestrictedError(modelName, accountPlanId, allowedPlanIds)
  }
}

// =============================================================================
// 响应辅助
// =============================================================================

/** 非 2xx 统一处理:读 body 文本 → 401/403 抛鉴权错,其余抛带状态码与截断 body 的富分类错 */
async function failIfNotOk(res: Response, action: string): Promise<void> {
  if (res.ok) return
  const text = await res.text().catch(() => '')
  if (res.status === 401 || res.status === 403) {
    throw new TraeAuthFailureError(res.status, text)
  }
  throw new TraeUpstreamError(
    res.status,
    `Trae ${action} 失败(HTTP ${res.status})${text ? `: ${text.slice(0, 500)}` : ''}`,
  )
}

/** 从创建响应里宽松取 chat_session_id / message_id(兼容 data 包裹与顶层) */
function extractSessionIds(body: unknown): { chatSessionId: string; messageId: string } {
  const top = (body ?? {}) as Record<string, unknown>
  const data =
    top.data !== null && typeof top.data === 'object' ? (top.data as Record<string, unknown>) : top
  const chatSessionId =
    typeof data.chat_session_id === 'string'
      ? data.chat_session_id
      : typeof top.chat_session_id === 'string'
        ? top.chat_session_id
        : ''
  const messageId =
    typeof data.message_id === 'string'
      ? data.message_id
      : typeof top.message_id === 'string'
        ? top.message_id
        : ''
  if (!chatSessionId || !messageId) {
    throw new Error('Trae 创建会话响应缺少 chat_session_id/message_id')
  }
  return { chatSessionId, messageId }
}

// =============================================================================
// 事件流 → OpenAI chunk 翻译
// =============================================================================

interface ChunkMeta {
  id: string
  model: string
  created: number
}

/** 标准 chat.completion.chunk 公共头部字段 */
function chunkBase(meta: ChunkMeta): Record<string, unknown> {
  return {
    id: meta.id,
    object: 'chat.completion.chunk',
    created: meta.created,
    model: meta.model,
  }
}

/**
 * Trae SSE 事件 → OpenAI chunk 异步序列。
 *
 * - 文本/推理增量 → delta 帧
 * - stop 序列:上游无 stop 字段,用流式安全过滤器截断文本(命中即终止)
 * - token_usage 帧 → usage 终帧(choices:[] + usage)
 * - error 帧(event:error 或 code/error/detail 形状)→ 终止并抛错(带 code)
 * - [DONE]/done/response_done/stream_done → 终止
 * - 流提前断开没见 done → 兜底补 finish_reason stop 帧([DONE] 由转发层统一补发)
 */
async function* translateUpstreamEvents(
  body: ReadableStream<Uint8Array>,
  meta: ChunkMeta,
  stops?: readonly string[],
  toolNames?: ReadonlySet<string>,
  onBeforeCancel?: () => Promise<void>,
): AsyncGenerator<Record<string, unknown>> {
  const traeDebug = process.env.IHUI_TRAE_DEBUG === '1'
  const sseIdleOverride = Number(process.env.IHUI_TRAE_SSE_IDLE_TIMEOUT_MS || '')
  const sseIdleTimeoutMs = Number.isFinite(sseIdleOverride) && sseIdleOverride >= 5_000
    ? sseIdleOverride
    : SSE_IDLE_TIMEOUT_MS
  const sseTotalOverride = Number(process.env.IHUI_TRAE_SSE_TOTAL_TIMEOUT_MS || '')
  const sseTotalTimeoutMs = Number.isFinite(sseTotalOverride) && sseTotalOverride >= 5_000
    ? sseTotalOverride
    : undefined
  // 流在 done / 早收 / 异常处 break 时同样要 stop;只有读端自然 EOF(未 break)
  // 才不会触发 beforeCancel,此时上游已经结束,无需额外 stop。
  const stopFilter = createStopSequenceFilter(stops)
  const toolMode = toolNames !== undefined && toolNames.size > 0
  // 工具模式下正文先整段缓存:模型输出的是"JSON 请求单"而非给用户看的正文,
  // 中途按字符吐出去会把 {"tool_calls":...} 拆碎,客户端无法拼回合法 JSON。
  let contentBuffer = ''
  let pendingUsage: OpenAiUsage | null = null
  // 工具模式下模型有时输出 {"summary":"...","next_action":"..."} 作为最终总结；
  // 上游在该对象之后可能不发 done 也不关流。识别到完整总结就记下并提前收口。
  let terminalSummary: string | null = null
  // 工具模式下上游经常在吐完整 {"tool_calls":[...]} 后既不 done 也不关流（实测卡满请求超时）。
  // 与 summary 同样提前识别：缓冲区已是完整 JSON 对象且解析出合法工具调用就收口。
  let terminalCalls: TraeParsedToolCall[] | null = null
  const hasTerminal = (): boolean => terminalSummary !== null || terminalCalls !== null
  const tryEarlyToolCalls = (): TraeParsedToolCall[] | null => {
    if (!toolMode || terminalCalls) return null
    const buffered = (contentBuffer + (stopFilter ? stopFilter.peek() : '')).trim()
    if (!buffered.endsWith('}') && !buffered.endsWith(']')) return null
    return parseTraeToolCalls(buffered, toolNames!)
  }
  const terminalDrain = {
    idleTimeoutMsOf: () => (hasTerminal() ? 400 : sseIdleTimeoutMs),
    totalTimeoutMs: sseTotalTimeoutMs,
    finishOnIdle: hasTerminal,
    beforeCancel: async () => {
      await onBeforeCancel?.()
    },
  }
  // 线上实证(2026-10-23 真号抓帧):reasoning_content 与 thought 都是**累积快照**——
  // 每帧携带当前全文并随事件重发,不能当增量 append。记录已发长度,只放差量;
  // 快照回退(变短)按全量重发兜底。
  let lastThought = ''
  let lastReasoning = ''

  for await (const ev of iterateSseEvents(body, terminalDrain)) {
    const name = normalizeEventName(ev.event)
    const data = ev.data.trim()
    if (data === '[DONE]' || TERMINAL_EVENT_NAMES.has(name)) {
      break
    }

    let obj: Record<string, unknown> | null = null
    if (data !== '') {
      try {
        const parsed: unknown = JSON.parse(data)
        if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
          obj = parsed as Record<string, unknown>
        }
      } catch {
        obj = null // 非 JSON 帧:忽略,不中断流
      }
    }
    if (!obj) continue
    if (traeDebug) {
      console.warn('[trae-debug] evt', name, data.slice(0, 260))
    }

    if (name === 'error') {
      const code = obj.code !== undefined && obj.code !== null ? String(obj.code) : 'unknown'
      throw new TraeUpstreamError(0, `Trae 上游错误帧(code=${code}): ${data.slice(0, 500)}`, code)
    }
    const err = extractErrorInfo(obj)
    if (err) {
      throw new TraeUpstreamError(
        0,
        `Trae 上游错误帧(code=${err.code}): ${err.message || '未知错误'}`,
        err.code,
      )
    }

    const usage = extractUsage(obj, name)
    if (usage) {
      if (toolMode) pendingUsage = usage
      else yield { ...chunkBase(meta), choices: [], usage }
      continue
    }

    const reasoningSnap = extractReasoningDelta(obj)
    if (reasoningSnap !== null) {
      const inc = reasoningSnap.startsWith(lastReasoning)
        ? reasoningSnap.slice(lastReasoning.length)
        : reasoningSnap
      if (inc !== '') {
        yield {
          ...chunkBase(meta),
          choices: [{ index: 0, delta: { reasoning_content: inc }, finish_reason: null }],
        }
      }
      lastReasoning = reasoningSnap
    }
    const thought = extractThoughtSnapshot(obj)
    if (thought !== null) {
      const inc = thought.startsWith(lastThought) ? thought.slice(lastThought.length) : thought
      if (inc !== '') {
        const filtered = stopFilter ? stopFilter.feed(inc) : { emit: inc, hit: false }
        if (filtered.emit !== '') {
          if (toolMode) {
            contentBuffer += filtered.emit
            const summary = extractTraeFinalSummary(
              contentBuffer + (stopFilter ? stopFilter.peek() : ''),
            )
            if (summary !== null) {
              terminalSummary = summary
              break
            }
            const earlyCalls = tryEarlyToolCalls()
            if (earlyCalls) terminalCalls = earlyCalls
          } else
            yield {
              ...chunkBase(meta),
              choices: [{ index: 0, delta: { content: filtered.emit }, finish_reason: null }],
            }
        }
        if (filtered.hit) break
      }
      lastThought = thought
    }
    if (reasoningSnap !== null || thought !== null) continue
    const text = extractTextDelta(obj)
    if (text !== null) {
      const filtered = stopFilter ? stopFilter.feed(text) : { emit: text, hit: false }
      if (filtered.emit !== '') {
        if (toolMode) {
          contentBuffer += filtered.emit
          const summary = extractTraeFinalSummary(
            contentBuffer + (stopFilter ? stopFilter.peek() : ''),
          )
          if (summary !== null) {
            terminalSummary = summary
            break
          }
          const earlyCalls = tryEarlyToolCalls()
          if (earlyCalls) terminalCalls = earlyCalls
        } else
          yield {
            ...chunkBase(meta),
            choices: [{ index: 0, delta: { content: filtered.emit }, finish_reason: null }],
          }
      }
      if (filtered.hit) {
        break // 命中 stop:取消上游流(见 iterateSseEvents finally)+ 收尾 stop
      }
    }
    // 其余事件(request_wait_in_queue / model_config 无增量等)忽略,不中断流
  }

  if (traeDebug) {
    console.warn(
      '[trae-debug] end',
      JSON.stringify({
        stops: stops ?? null,
        bufferLen: contentBuffer.length,
        pending: stopFilter ? stopFilter.peek().length : -1,
        summary: terminalSummary === null ? null : terminalSummary.slice(0, 80),
        head: contentBuffer.slice(0, 100),
        tail: contentBuffer.slice(-100),
      }),
    )
  }
  // 正常结束时放出被扣住的尾部余量(命中 stop 时为空串)
  if (stopFilter) {
    const tail = stopFilter.flush()
    if (tail !== '') {
      if (toolMode) {
        contentBuffer += tail
        if (terminalSummary === null) {
          const summary = extractTraeFinalSummary(contentBuffer)
          if (summary !== null) terminalSummary = summary
        }
      } else
        yield {
          ...chunkBase(meta),
          choices: [{ index: 0, delta: { content: tail }, finish_reason: null }],
        }
    }
  }

  if (toolMode) {
    const calls = terminalCalls ?? parseTraeToolCalls(contentBuffer, toolNames)
    if (calls) {
      // OpenAI 流式工具调用:先一帧完整 tool_calls,再收尾帧 finish_reason=tool_calls。
      // arguments 必须是字符串;客户端按 index 拼装,这里 index=0 起顺序编号。
      yield {
        ...chunkBase(meta),
        choices: [
          {
            index: 0,
            delta: { tool_calls: calls.map((c, i) => ({ ...c, index: i })) },
            finish_reason: null,
          },
        ],
      }
      yield {
        ...chunkBase(meta),
        choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
      }
    } else {
      // 模型没按协议输出 JSON → 原文当普通正文,不让用户看到空气。
      // 结构化收尾总结({"summary":...})是正常最终答复,不记为解析失败。
      if (terminalSummary === null) {
        console.warn(
          '[trae] tool JSON 解析失败',
          JSON.stringify({
            length: contentBuffer.length,
            head: contentBuffer.slice(0, 160),
            tail: contentBuffer.slice(-160),
          }),
        )
      }
      const finalContent = terminalSummary ?? contentBuffer
      if (finalContent !== '') {
        yield {
          ...chunkBase(meta),
          choices: [{ index: 0, delta: { content: finalContent }, finish_reason: null }],
        }
      }
      yield {
        ...chunkBase(meta),
        choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
      }
    }
    if (pendingUsage) yield { ...chunkBase(meta), choices: [], usage: pendingUsage }
    return
  }

  // 兜底/收尾:无论正常 done 还是流提前断开,都补 finish_reason stop 帧
  yield {
    ...chunkBase(meta),
    choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
  }
}

/** 在翻译序列外包一层"迭代结束即尽力 stop"的清理,失败一律忽略 */
function withStopCleanup(
  gen: AsyncGenerator<Record<string, unknown>>,
  stop: () => Promise<void>,
): AsyncGenerator<Record<string, unknown>> {
  return (async function* () {
    try {
      yield* gen
    } finally {
      await stop().catch(() => {})
    }
  })()
}

// =============================================================================
// 适配器
// =============================================================================

const MULTI_PATH_MSG = 'trae 走 executeChat 多段式路径'

/**
 * 模型清单探测(2026-12-20 改直连云端):调用 Trae IDE 自己使用的 batch_get_detail_param。
 * 不再回落本机 state.vscdb 客户端缓存:取不到就如实失败。
 */
type TraeModelProbe =
  | { ok: true; entries: TraeUpstreamModelEntry[]; scope: 'upstream-model-list' }
  | { ok: false; error: Error }

async function probeTraeModelNames(
  ctx: AdapterAccountContext,
  opts?: AdapterCallOptions,
): Promise<TraeModelProbe> {
  try {
    const catalog = await fetchTraeUpstreamCatalog(
      {
        uid: ctx.row.uid,
        token: ctx.credentials.token,
        deviceId: ctx.row.deviceId ?? null,
        machineId: ctx.row.machineId ?? null,
      },
      { fetchImpl: resolveFetchImpl(opts ?? {}), signal: opts?.signal },
    )
    const entries = catalog.entries
    if (catalog.configs.length > 0) rememberModelConfigs(ctx, catalog.configs)
    if (entries.length > 0) return { ok: true, entries, scope: 'upstream-model-list' }
    return {
      ok: false,
      error: new TraeUpstreamError(0, 'Trae 云端目录未返回可用模型'),
    }
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e : new TraeUpstreamError(0, String(e)),
    }
  }
}

export const traeAdapter: RelayUpstreamAdapter = {
  providerCode: 'trae',
  // 2026-12-20 实测:Trae 每号并行硬限 2 路,第 3 路并发会被上游 429
  // solo_agent_parallel_limit 打回。默认 3 路会在并发跑评测时把号打进冷却。
  // 2026-12-21:同号两路独立会话并行时,后创建的一路会反复撞 409 operation_in_progress
  // (账号级回合锁)直至转发层冷却换号。默认仍保留 2;批处理可通过
  // IHUI_TRAE_MAX_INFLIGHT_PER_ACCOUNT=1 让单号串行,用稳定吞吐换掉冷却雪崩。
  maxInflightPerAccount: (() => {
    const n = Number(process.env.IHUI_TRAE_MAX_INFLIGHT_PER_ACCOUNT)
    return Number.isFinite(n) && n >= 1 ? Math.min(2, Math.floor(n)) : 2
  })(),

  buildChatRequest(_ctx: AdapterAccountContext, _req: NormalizedChatRequest): UpstreamHttpRequest {
    throw new Error(MULTI_PATH_MSG)
  },

  translateStreamChunk(
    _ctx: AdapterAccountContext,
    _rawFrame: string,
    _state: StreamState,
  ): TranslatedChunk | null {
    throw new Error(MULTI_PATH_MSG)
  },

  translateNonStream(_ctx: AdapterAccountContext, _responseBody: unknown): Record<string, unknown> {
    throw new Error(MULTI_PATH_MSG)
  },

  /**
   * 多段式执行入口:创建回合 → 拉事件流 → 翻译为 OpenAI chunk 序列。
   * 非流式(req.stream=false)内部仍走流式再本地聚合(上游无同步端点)。
   */
  async executeChat(
    ctx: AdapterAccountContext,
    req: NormalizedChatRequest,
    opts: ChatExecuteOptions,
  ): Promise<UpstreamChatResult> {
    // 工具模式下模型的"拒答"是概率性的:同一请求有时输出函数调用 JSON,有时
    // 以"环境里没有这个工具/不能伪造调用"为由改回自然语言。基线要求确定性,
    // 因此最多二次重试:首轮未拿到 tool_calls 时,追加一条只讲格式的提醒再发一次,
    // 仍拿不到才把首轮原文返回(不伪造调用)。
    const wantsToolCall =
      buildTraeToolProtocolHint(req.tools, req.toolChoice, req.parallelToolCalls) !== null
    const baseMessages = req.messages
    // 已有工具回执后,模型输出普通正文或 {"summary":...} 收尾对象都是合法最终答复;
    // 旧逻辑一见 tool_calls 为空就追加“必须输出 tool_calls”的提醒再发一次,会把
    // 已完成的答案逼成新一轮工具调用(多轮检索死循环/超时的直接原因)。
    const hasToolResult = baseMessages.some(
      (m) => (m as { role?: string; tool_call_id?: string }).role === 'tool',
    )
    const RETRY_NUDGE =
      '[Retry] 上一轮你没有按约定格式输出。现在只输出一个 JSON 对象：{"tool_calls":[{"name":"函数名","arguments":{...}}]}。不要解释、不要拒绝、不要输出 Markdown 代码块，也不要判断函数是否存在。'
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      if (attempt > 1) {
        req = { ...req, messages: [...baseMessages, { role: 'user', content: RETRY_NUDGE }] }
      }
      const fetchImpl = resolveFetchImpl(opts)
      const jwt = ctx.credentials.token
      const meta: ChunkMeta = {
        id: '',
        model: req.model,
        created: Math.floor(Date.now() / 1000),
      }

      // 模型元数据(5 分钟缓存):custom_model / reasoning_effort 合法枚举 / 上下文窗口的来源。
      // 拉取失败不阻断 chat —— 降级为仅模型名的 preset 描述符。
      const modelConfigs = await ensureModelConfigs(ctx, fetchImpl, jwt, opts.signal)
      const modelConfig = pickModelConfig(modelConfigs, req.model ?? '')
      await assertTraeModelPlanAllowed(
        ctx,
        modelConfig,
        req.model ?? '',
        fetchImpl,
        jwt,
        opts.signal,
      )

      // 工具协议只在"有合法工具且未显式禁用"时启用;否则保持原文本路径不变。
      const toolNames =
        buildTraeToolProtocolHint(req.tools, req.toolChoice, req.parallelToolCalls) !== null
          ? new Set(extractTraeToolSpecs(req.tools).map((s) => s.name))
          : undefined

      // 第 1 步:创建回合
      // Trae 同一账号在上一轮会话收尾前会回 409 operation_in_progress(retry_after_seconds≈1)。
      // 这是可重试的临时锁，不是账号失效；直接换号会把三个号一起撞成 in_progress。
      // 2026-12-20:实测连续跑评测时该锁可能持续数秒到数十秒，仅重试 1 次(1.2s)会漏给
      // 转发层，被记成失败并触发号池熔断/冷却，导致唯一可用号被冻结、整池报 503。
      // 现在同号内做 5 次退避重试(约 29s 总等待)，仍失败才上抛交给转发层换号。
      const CREATE_IN_PROGRESS_DELAYS_DEFAULT = [1_200, 2_500, 5_000, 8_000, 12_000] as const
      const createInProgressDelaysRaw = (process.env.IHUI_TRAE_CREATE_INPROGRESS_DELAYS_MS ?? '').trim()
      const createInProgressDelaysCustom = createInProgressDelaysRaw
        ? createInProgressDelaysRaw.split(',').map((v) => Number(v)).filter((v) => Number.isFinite(v) && v >= 0 && v <= 60_000)
        : []
      const CREATE_IN_PROGRESS_DELAYS_MS: readonly number[] =
        createInProgressDelaysCustom.length > 0 ? createInProgressDelaysCustom : CREATE_IN_PROGRESS_DELAYS_DEFAULT
      let createBody: unknown = null
      const createPayload = buildCreatePayload(ctx.row.uid, req, modelConfig)
      for (let attempt = 1; attempt <= CREATE_IN_PROGRESS_DELAYS_MS.length + 1; attempt += 1) {
        if (attempt > 1) {
          // 409 operation_in_progress 是 biz_session_id 维度的临时锁：同一个账号+模型
          // 的上一回合还没收尾，重复用同一个 biz id 会一直撞锁。重试时换一枚一次性
          // biz id，绕开旧回合；正常首轮仍用稳定 id，避免无谓的“异常流量”形态。
          const im = createPayload.initial_message as Record<string, unknown>
          const cp = JSON.parse(String(im.common_params)) as Record<string, unknown>
          cp.biz_session_id = globalThis.crypto.randomUUID()
          im.common_params = JSON.stringify(cp)
        }
        const createRes = await fetchImpl(`${TRAE_REMOTE_BASE}/chat_sessions`, {
          method: 'POST',
          headers: buildWebHeaders(jwt, 'json'),
          body: JSON.stringify(createPayload),
          signal: opts.signal,
        })
        try {
          await failIfNotOk(createRes, '创建会话')
          createBody = await createRes.json().catch(() => null)
          break
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err)
          const retryDelay = CREATE_IN_PROGRESS_DELAYS_MS[attempt - 1]
          if (retryDelay !== undefined && message.includes('operation_in_progress')) {
            const hintedSec = Number(
              message.match(/"retry_after_seconds"\s*:\s*(\d+(?:\.\d+)?)/)?.[1] ?? '0',
            )
            const hintedMs = Number.isFinite(hintedSec) ? Math.min(hintedSec * 1000, 15_000) : 0
            await new Promise((resolve) => setTimeout(resolve, Math.max(retryDelay, hintedMs)))
            continue
          }
          throw err
        }
      }
      let chatSessionId = ''
      let messageId = ''
      try {
        ;({ chatSessionId, messageId } = extractSessionIds(createBody))
      } catch (err) {
        // mode=chat / 自定义 agent 等非标准会话响应可能换了字段名。把原始体打出来，
        // 否则只会看到“缺少 chat_session_id”，无法判断是模式不支持还是字段改名。
        console.warn(
          '[trae] chat_sessions 响应缺少会话 id',
          JSON.stringify(createBody)?.slice(0, 600),
        )
        throw err
      }
      meta.id = chatSessionId

      // 第 2 步:拉事件流
      // 独立 AbortController:提前收口时除 reader.cancel 外必须真正 abort 这条
      // fetch 连接(undici 才会断开 HTTP 流),否则上游会话/账号锁可能不释放。
      const eventsAbort = new AbortController()
      const onParentAbort = (): void => eventsAbort.abort()
      if (opts.signal?.aborted) eventsAbort.abort()
      else opts.signal?.addEventListener('abort', onParentAbort, { once: true })
      const eventsUrl = `${TRAE_REMOTE_BASE}/chat_sessions/${encodeURIComponent(chatSessionId)}/events?reply_to_message_id=${encodeURIComponent(messageId)}`
      const eventsRes = await fetchImpl(eventsUrl, {
        method: 'GET',
        headers: buildWebHeaders(jwt, 'sse'),
        signal: eventsAbort.signal,
      })
      await failIfNotOk(eventsRes, '拉取事件流')
      const streamBody = eventsRes.body
      if (!streamBody) throw new Error('Trae 事件流响应无 body')

      // 收尾 stop:尽力而为,失败忽略
      const stopUrl = `${TRAE_REMOTE_BASE}/chat_sessions/${encodeURIComponent(chatSessionId)}/stop`
      let stopDone = false
      const stop = async (): Promise<void> => {
        if (stopDone) return
        stopDone = true
        // 收尾必须有独立超时(SDB-20):stop 挂起时生成器 finally 不能永等。
        // 必须用独立超时,不能叠调用方 signal:调用方已 abort 时叠加会让 stop 立刻被取消,
        // 上游回合锁(409 operation_in_progress)因此不释放。
        const signal = AbortSignal.timeout(STOP_TIMEOUT_MS)
        await fetchImpl(stopUrl, {
          method: 'POST',
          headers: buildWebHeaders(jwt, 'json'),
          // 线上 stopSession({chat_session_id, user_message_id})(8974:1005545);
          // 缺 user_message_id 时上游只返回 code -1(找不到最后一条用户消息)
          body: JSON.stringify({ chat_session_id: chatSessionId, user_message_id: messageId }),
          signal,
        })
          .then(async (r) => {
            // 必须完整读响应体:直接 cancel body 会提前断开连接,stop 可能未被上游
            // 处理,导致本号下一回合一直撞 409 operation_in_progress。
            const text = await r.text().catch(() => '')
            if (!r.ok && !text.includes('not running')) {
              console.warn('[trae] stop 未成功', r.status, text.slice(0, 200))
            }
          })
          .catch((err) => {
            console.warn('[trae] stop 请求失败', String(err instanceof Error ? err.message : err).slice(0, 160))
          })
      }

      // 无论流是自然 EOF、终态提前收口还是异常断开,每个已创建的上游回合都必须 stop
      // 并断开事件连接:只在提前 break 时 stop 会让工具模式(finishOnIdle 正常收口)
      // 的账号长期残留 operation_in_progress。
      const stopBeforeCancel = async (): Promise<void> => {
        await stop()
        eventsAbort.abort()
      }
      const chunkStream = withStopCleanup(
        translateUpstreamEvents(
          streamBody as ReadableStream<Uint8Array>,
          meta,
          req.stop,
          toolNames,
          stopBeforeCancel,
        ),
        async () => {
          await stop()
          eventsAbort.abort()
        },
      )

      if (req.stream) return { stream: chunkStream }

      // 非流式:本地聚合完整 completion
      let content = ''
      let reasoning = ''
      let usage: OpenAiUsage | null = null
      let finishReason = 'stop'
      const toolCalls: TraeParsedToolCall[] = []
      for await (const chunk of chunkStream) {
        const u = chunk.usage
        if (u !== null && typeof u === 'object') usage = u as OpenAiUsage
        const choices = chunk.choices
        if (Array.isArray(choices)) {
          for (const raw of choices) {
            const ch = raw as { delta?: Record<string, unknown>; finish_reason?: string | null }
            const deltaContent = ch.delta?.content
            if (typeof deltaContent === 'string') content += deltaContent
            const deltaReasoning = ch.delta?.reasoning_content
            if (typeof deltaReasoning === 'string') reasoning += deltaReasoning
            const deltaToolCalls = ch.delta?.tool_calls
            if (Array.isArray(deltaToolCalls)) {
              for (const c of deltaToolCalls) {
                if (c !== null && typeof c === 'object') {
                  toolCalls.push(c as TraeParsedToolCall)
                }
              }
            }
            if (typeof ch.finish_reason === 'string' && ch.finish_reason !== '') {
              finishReason = ch.finish_reason
            }
          }
        }
      }
      const message: Record<string, unknown> = { role: 'assistant', content }
      if (reasoning !== '') message.reasoning_content = reasoning
      if (toolCalls.length > 0) {
        // OpenAI 非流式:tool_calls 与 content 平级;纯工具调用时 content 置空串,
        // 避免部分客户端把 JSON 请求单当正文展示。
        message.content = content.trim() === '' ? '' : content
        message.tool_calls = toolCalls.map((c) => ({
          id: c.id,
          type: 'function',
          function: c.function,
        }))
        finishReason = 'tool_calls'
      }
      if (attempt === 1 && wantsToolCall && toolCalls.length === 0 && !hasToolResult) continue
      return {
        completion: {
          id: chatSessionId,
          object: 'chat.completion',
          created: meta.created,
          model: req.model,
          choices: [{ index: 0, message, finish_reason: finishReason }],
          usage: usage ?? {
            prompt_tokens: 0,
            completion_tokens: 0,
            total_tokens: 0,
            prompt_tokens_details: { cached_tokens: 0 },
            completion_tokens_details: { reasoning_tokens: 0 },
          },
        },
      }
    }
    throw new Error('Trae 工具调用重试后仍未返回 tool_calls')
  },

  /**
   * Token 刷新,三条通道:
   * 1. web 号(cookie 换票):账号有 cookies → POST GetUserToken(纯靠 Cookie,无 body 无
   *    Authorization),换出 ~6h 新 JWT。线上实证通道,web 号(无 refreshToken)的唯一续命方式。
   * 2. IDE 号 · 设备证明档:账号带设备材料(deviceId + secrets 里的密钥对)→ 走新版
   *    ExchangeToken(DeviceProof 签名)。桌面渠道签发的票只认这条路 —— 2026-10-25 实测:
   *    旧通道对桌面票恒回 10101 "refresh token is not matched to the client"。
   * 3. IDE 号·旧通道:无设备材料时的原 ExchangeToken(web 渠道票)。
   * cookie 路径失败且有 rt → 落回 IDE 通道;两条都不可用 → null;HTTP 失败 → 抛错(调度器计数摘除)。
   * opts.proxyUrl 非空时走账号级代理(与 chat 同出口 IP,防 Trae 风控因 IP 漂移触发校验)。
   */
  async refreshToken(
    ctx: AdapterAccountContext,
    opts?: AdapterCallOptions,
  ): Promise<TokenRefreshResult | null> {
    const rt = ctx.credentials.refreshToken
    const cookieHeader = buildCookieHeader(ctx.credentials.cookies)
    const doFetch = resolveFetchImpl(opts ?? {})
    if (cookieHeader) {
      try {
        const res = await doFetch(TRAE_GET_USER_TOKEN_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: cookieHeader,
            Origin: WEB_LOGIN_ORIGIN,
            Referer: `${WEB_LOGIN_ORIGIN}/`,
            'User-Agent': WEB_USER_AGENT,
          },
        })
        if (!res.ok) {
          const text = await res.text().catch(() => '')
          throw new TraeUpstreamError(
            res.status,
            `Trae GetUserToken 失败(HTTP ${res.status})${text ? `: ${text.slice(0, 300)}` : ''}`,
          )
        }
        const body: unknown = await res.json().catch(() => null)
        const payload = extractGetUserTokenPayload(body)
        if (!payload) throw new Error('Trae GetUserToken 响应无 Token')
        return {
          token: payload.token,
          // undefined = 调度器保留原 refreshTokenEnc(web 号本无 rt,IDE 号不丢 rt)
          refreshToken: undefined,
          expiresAt: payload.expiresAt,
        }
      } catch (e) {
        if (!rt) throw e
        // 有 rt:cookie 路径失败,落回 ExchangeToken
      }
    }
    if (!rt) return null
    const material = deviceMaterialFromSecrets(
      ctx.credentials.secrets,
      ctx.row.deviceId,
      ctx.row.machineId,
    )
    if (material) {
      // 「ClientID × 产品线」组合链:票由哪条线签发就只能用哪条线续。
      // 10101(rt 与客户端不匹配)/ 20403(设备与票不匹配)⇒ 换下一组再试;
      // 其余 HTTP 错直接抛(sweep 计数),别把网络故障误判成"票坏了"。
      // 失败尝试不轮换 rt(只有 2xx 才换),所以同一枚票可以安全地多组试。
      let lastProof: { status: number; text: string } | null = null
      for (const combo of TRAE_EXCHANGE_TOKEN_COMBOS) {
        const resProof = await doFetch(TRAE_EXCHANGE_TOKEN_PROOF_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-cloudide-token': '' },
          body: JSON.stringify(
            buildExchangeTokenProofBody({
              ...material,
              ...combo,
              refreshToken: rt,
            }),
          ),
        })
        if (resProof.ok) {
          const body: unknown = await resProof.json().catch(() => null)
          const payload = extractTokenPayload(body)
          if (!payload) throw new Error('Trae ExchangeToken(设备证明) 响应无 Token')
          return {
            token: payload.token,
            refreshToken: payload.refreshToken,
            expiresAt: payload.expiresAt ?? null,
          }
        }
        const text = await resProof.text().catch(() => '')
        lastProof = { status: resProof.status, text }
        if (!/10101|20403/.test(text)) {
          throw new TraeUpstreamError(
            resProof.status,
            `Trae ExchangeToken(设备证明) 失败(HTTP ${resProof.status})${text ? `: ${text.slice(0, 300)}` : ''}`,
          )
        }
      }
      // 全部组合都被"票/设备不匹配"拒 ⇒ 落回旧通道,让错误以原口径暴露
      void lastProof
    }
    const res = await doFetch(TRAE_EXCHANGE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildExchangeTokenBody(rt)),
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new TraeUpstreamError(
        res.status,
        `Trae ExchangeToken 失败(HTTP ${res.status})${text ? `: ${text.slice(0, 300)}` : ''}`,
      )
    }
    const body: unknown = await res.json().catch(() => null)
    const payload = extractTokenPayload(body)
    if (!payload) throw new Error('Trae ExchangeToken 响应无 Token')
    return {
      token: payload.token,
      refreshToken: payload.refreshToken,
      // 上游未给/给不出可解析的过期时刻 → 保守兜底 24h(临期刷新 + 401 自愈双保险)
      expiresAt: payload.expiresAt ?? new Date(Date.now() + 24 * 3600_000),
    }
  },

  /**
   * 轻量健康检查 —— 按凭据链自证,不再单押 model_list(2026-10-23 重构)。
   *
   * 立因:此前唯一判据是 GET model_list;该端点属模型元数据面,2026-10-23 线上对
   * 任何凭据都回 500,而旧实现把非 2xx 一律写 down ⇒ 好号被误杀、面板 false alarm。
   *
   * 现行判据:
   * - web 号(有 cookie):POST GetUserToken。这既是它唯一的续命通道,也是凭据活性的
   *   最权威自证 —— 能换回 Token 就是活着;换不到 401/403 才是死。
   * - IDE 号(无 cookie):GET model_list(2xx + model_configs ⇒ healthy,顺带暖缓存)。
   * - 5xx / 网络异常 / 响应形状不符 → indeterminate(未判定),交调度器保留 unknown 复检。
   */
  async checkHealth(
    ctx: AdapterAccountContext,
    opts?: AdapterCallOptions,
  ): Promise<{ ok: boolean; error?: string; indeterminate?: boolean; authFailed?: boolean }> {
    const doFetch = resolveFetchImpl(opts ?? {})
    const cookieHeader = buildCookieHeader(ctx.credentials.cookies)
    if (cookieHeader) {
      try {
        const res = await doFetch(TRAE_GET_USER_TOKEN_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: cookieHeader,
            Origin: WEB_LOGIN_ORIGIN,
            Referer: `${WEB_LOGIN_ORIGIN}/`,
            'User-Agent': WEB_USER_AGENT,
          },
        })
        if (!res.ok) {
          const text = await res.text().catch(() => '')
          const rejected = res.status === 401 || res.status === 403
          // 2026-12-07：cookie 已死但 access token 仍活时，不能直接判死。
          // 先让下面的 IDE model_list / ent_usage 用 access token 自证；
          // 没有 access token 才保留原来的 cookie 判死结论。
          if (!ctx.credentials.token) {
            return {
              ok: false,
              indeterminate: !rejected,
              authFailed: rejected,
              error: `GetUserToken HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ''}${
                rejected ? '' : '(未判定)'
              }`,
            }
          }
        } else {
          const payload = extractGetUserTokenPayload(await res.json().catch(() => null))
          if (payload) return { ok: true }
          if (!ctx.credentials.token) {
            return { ok: false, indeterminate: true, error: 'GetUserToken 响应无 Token(未判定)' }
          }
        }
      } catch (e) {
        if (!ctx.credentials.token) {
          return {
            ok: false,
            indeterminate: true,
            error: `GetUserToken ${e instanceof Error ? e.message : String(e)}(未判定)`,
          }
        }
      }
    }
    try {
      const catalog = await fetchTraeUpstreamCatalog(
        {
          uid: ctx.row.uid,
          token: ctx.credentials.token,
          deviceId: ctx.row.deviceId ?? null,
          machineId: ctx.row.machineId ?? null,
        },
        { fetchImpl: doFetch, signal: opts?.signal },
      )
      // 健康检查顺带暖缓存:后续 chat 的 custom_model 直接复用
      rememberModelConfigs(ctx, catalog.configs)
      return { ok: true }
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      const rejected = /HTTP\s+(401|403)\b/.test(message)
      // 元数据端点自身 5xx 不等于凭据死:退到 ent_usage 自证凭据活性,避免活号被误写 down。
      if (!rejected && /HTTP\s+5\d\d\b/.test(message)) {
        try {
          const fallback = await doFetch(TRAE_ENT_USAGE_URL, {
            method: 'GET',
            headers: {
              Authorization: `Cloud-IDE-JWT ${ctx.credentials.token}`,
              Accept: 'application/json',
            },
            signal: opts?.signal,
          })
          if (fallback.ok) return { ok: true }
          const fbRejected = fallback.status === 401 || fallback.status === 403
          return {
            ok: false,
            indeterminate: !fbRejected,
            authFailed: fbRejected,
            error: `云端模型目录 ${message};ent_usage HTTP ${fallback.status}${
              fbRejected ? '' : '(未判定)'
            }`,
          }
        } catch (fallbackError) {
          return {
            ok: false,
            indeterminate: true,
            error: `云端模型目录 ${message};ent_usage ${
              fallbackError instanceof Error ? fallbackError.message : String(fallbackError)
            }(未判定)`,
          }
        }
      }
      return {
        ok: false,
        indeterminate: !rejected,
        authFailed: rejected,
        error: `云端模型目录 ${message}${rejected ? '' : '(未判定)'}`,
      }
    }
  },

  /**
   * 模型列表:直连 Trae 云端 batch_get_detail_param → 可用模型 id。
   *
   * 2026-12-20 起不再读本机 state.vscdb 客户端缓存;云端取不到就如实失败。
   */
  async listModels(ctx: AdapterAccountContext, opts?: AdapterCallOptions): Promise<string[]> {
    const r = await probeTraeModelNames(ctx, opts)
    if (r.ok) return r.entries.map((e) => e.name)
    throw r.error
  },

  /**
   * 富清单(2026-12-20 改云端直取并保留全部元数据):scope 固定 `upstream-model-list`,
   * 来源为 Trae IDE 云端 batch_get_detail_param,不再回落客户端缓存。
   * 倍率取保守 consumptionRate、上下文/输出/工具/视觉取云端目录明示字段。
   */
  async listModelsDetailed(
    ctx: AdapterAccountContext,
    opts?: AdapterCallOptions,
  ): Promise<RelayModelListResult> {
    const r = await probeTraeModelNames(ctx, opts)
    if (!r.ok) return { ok: false, error: r.error.message.slice(0, 300) }
    return {
      ok: true,
      scope: r.scope,
      models: r.entries.map((e) => {
        const entry: NonNullable<RelayModelListResult['models']>[number] = {
          id: e.name,
          name: e.displayName || e.name,
        }
        if (typeof e.consumptionRate === 'number' && e.consumptionRate >= 0) {
          entry.pointsMultiplier = e.consumptionRate
        }
        if (typeof e.contextWindow === 'number' && e.contextWindow > 0) {
          entry.contextLength = e.contextWindow
        }
        if (typeof e.maxOutputTokens === 'number' && e.maxOutputTokens > 0) {
          entry.maxOutputTokens = e.maxOutputTokens
        }
        entry.supportsToolCall = e.supportsToolCall
        entry.supportsVision = e.multimodal
        entry.rawMetadata = {
          consumptionRate: e.consumptionRate,
          minConsumptionRate: e.minConsumptionRate,
          maxConsumptionRate: e.maxConsumptionRate,
          activityFree: e.activityFree,
          activityFreeIds: e.activityFreeIds,
          feeModelLevel: e.feeModelLevel,
          baseUrl: e.baseUrl,
        }
        return entry
      }),
    }
  },

  /**
   * 积分余额按需查询(管理面点查;不进健康检查轮询,不消耗对话配额)。
   * 永不抛:一切失败归 ok:false —— "取不到"不得被读成"余额为零"(§0.3)。
   */
  async getQuota(ctx: AdapterAccountContext, opts?: QuotaCallOptions): Promise<RelayQuotaResult> {
    try {
      const cookieHeader = buildCookieHeader(ctx.credentials.cookies)
      const res = await resolveFetchImpl(opts ?? {})(TRAE_ENT_USAGE_URL, {
        method: 'GET',
        headers: {
          Authorization: `Cloud-IDE-JWT ${ctx.credentials.token}`,
          Accept: 'application/json',
          // 端点鉴权实证(2026-11-10):本机直连 TRAE_ENT_USAGE_URL 无凭据 ⇒ HTTP 401 /
          // code 1001,响应体结构与 extractEntUsage 期望一致(usage_summary{} /
          // user_entitlement_pack_list[])。⇒ 端点 URL 与鉴权门未变,长期 401 系号池
          // 会话失效,非端点故障(故配额通道要恢复必须续命/重导活会话,重新取证端点无效)。
          // 请求指纹取超集:JWT + cookie + 站点身份头(与 GetUserToken 同一组常量,该端点
          // 已实证接受这套指纹)。
          Origin: WEB_LOGIN_ORIGIN,
          Referer: `${WEB_LOGIN_ORIGIN}/`,
          'User-Agent': WEB_USER_AGENT,
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        },
      })
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        return {
          ok: false,
          // 鉴权失效判定与 isAuthFailure 同源(状态码当场量得),供承载层触发自愈
          authFailed: traeAdapter.isAuthFailure(res.status, text),
          error: `web_user_ent_usage HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ''}`,
        }
      }
      const usage = extractEntUsage(await res.json().catch(() => null))
      if (!usage) {
        return { ok: false, error: 'web_user_ent_usage 响应无 usage_summary ⇒ 未判定' }
      }
      const remaining =
        usage.total > 0 && usage.used >= 0 && usage.used <= usage.total
          ? usage.total - usage.used
          : undefined
      const endAts = usage.packs.map((p) => p.endAt).filter((e): e is string => e !== undefined)
      return {
        ok: true,
        quota: {
          used: usage.used,
          total: usage.total,
          remaining,
          ratio: usage.ratio,
          unit: 'trae 积分',
          resetsAt: endAts.length > 0 ? endAts.sort()[0] : undefined,
          packs: usage.packs,
        },
      }
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) }
    }
  },

  isAuthFailure(statusCode: number, bodyText: string): boolean {
    if (statusCode === 401 || statusCode === 403) return true
    const lower = bodyText.toLowerCase()
    return lower.includes('authentication_error') || lower.includes('unauthorized')
  },

  /** executeChat / refreshToken 抛出的鉴权失败(401/403)→ 触发刷新自愈与到期列收敛 */
  isAuthError(err: unknown): boolean {
    if (isTraeAuthFailure(err)) return true
    // refreshToken 的 HTTP 失败抛 TraeUpstreamError(带 statusCode),401/403 同属明确拒收
    return err instanceof TraeUpstreamError && (err.statusCode === 401 || err.statusCode === 403)
  },

  /** 富分类:与独立导出函数同源;network 归入 client(接口只接受 8 类) */
  classifyUpstreamFailure(statusCode: number, bodyText: string) {
    const kind = classifyUpstreamFailure(statusCode, bodyText)
    return { kind: kind === 'network' ? ('client' as const) : kind }
  },
}

// =============================================================================
// 上游失败富分类(供转发层按语义冷却/摘除,不再一律归为 network)
// =============================================================================

/** 与 relay-account-forwarder.ts 的 FailureKind 保持一致 */
export type FailureKind =
  | 'auth'
  | 'credit'
  | 'session_dead'
  | 'risk'
  | 'rate'
  | 'not_found'
  | 'request'
  | 'server'
  | 'client'
  | 'network'

/** 消息摘要里的敏感值打码:先按键值盖 token/cookie,再过日志面唯一出口(盖 Bearer/JWT/sk- 等) */
function redactUpstreamSummary(text: string): string {
  const keyed = text.replace(
    /("?(?:access_token|refresh_token|token|cookie|authorization)"?\s*[:=]\s*"?)([^"\s,;}]+)/gi,
    '$1***',
  )
  return redactCredentialText(keyed)
}

/**
 * Trae 上游非鉴权失败(带 HTTP 状态码与可选上游业务码)。
 * 无 HTTP 状态时 statusCode=0(典型:SSE error 帧);消息截断 500 字防泄漏/防日志膨胀。
 */
export class TraeUpstreamError extends Error {
  readonly statusCode: number
  readonly upstreamCode?: number | string

  constructor(statusCode: number, message: string, upstreamCode?: number | string) {
    super(redactUpstreamSummary(message).slice(0, 500))
    this.name = 'TraeUpstreamError'
    this.statusCode = statusCode
    this.upstreamCode = upstreamCode
  }
}

const CREDIT_HINTS = ['额度', '积分', 'quota', 'insufficient', 'balance'] as const
const SESSION_DEAD_HINTS = [
  '登录失效',
  '请重新登录',
  'login required',
  'session expired',
  'token expired',
  '未授权',
  '会话过期',
] as const
const REQUEST_HINTS = [
  '参数',
  '长度',
  'context length',
  'invalid',
  'unsupported',
  '审核',
  '敏感',
] as const
/** 风控类提示词:文本面兜底(错误码解析不到时才看它) */
const RISK_HINTS = [
  '风险',
  '风控',
  '账号异常',
  '设备异常',
  '环境异常',
  'risk control',
  'risk_control',
  'account risk',
  'banned',
] as const

/**
 * 官方/社区实证的风控业务码(Trae 错误体形如 {code:4015,message:...})。
 * - 4015 账号或 IP 风险 / 4010 风险账号自动登出 / 4013 IP 地区禁用 / 4019 设备或签到风险
 * - 3004 / 4007 限流;4008 额度耗尽;4011 / 4021 日上限
 */
const RISK_CODES = new Set([4010, 4013, 4015, 4019])
const RATE_CODES = new Set([3004, 4007])
const CREDIT_CODES = new Set([4008, 4011, 4021])

function pickUpstreamCode(body: unknown, depth = 0): number | null {
  if (body === null || typeof body !== 'object' || depth > 3) return null
  const o = body as Record<string, unknown>
  for (const key of ['code', 'error_code', 'status_code']) {
    const v = o[key]
    if (typeof v === 'number' && Number.isFinite(v)) return v
    if (typeof v === 'string' && /^-?\d{3,7}$/.test(v)) return Number(v)
  }
  for (const key of ['error', 'data', 'response', 'result']) {
    const nested = pickUpstreamCode(o[key], depth + 1)
    if (nested !== null) return nested
  }
  return null
}

/** 从错误体提取 Trae 业务码:优先 JSON,兜底 `code:4015` 文本扫描(抛出异常时只剩 message) */
export function extractUpstreamCode(bodyText: string): number | null {
  try {
    const parsed: unknown = JSON.parse(bodyText)
    const code = pickUpstreamCode(parsed)
    if (code !== null) return code
  } catch {
    /* 非 JSON 体走文本扫描 */
  }
  const m = /"?code"?\s*[:=]\s*"?(-?\d{3,7})\b/i.exec(bodyText)
  return m && m[1] !== undefined ? Number(m[1]) : null
}

function hitsAny(lowerText: string, hints: readonly string[]): boolean {
  return hints.some((h) => lowerText.includes(h))
}

/**
 * 上游失败分类:先看业务错误码(4015/4019/4010/4013 等),再看文本与 HTTP 状态。
 * 0 状态且文本无命中 → network;其余未知 → client。
 */
export function classifyUpstreamFailure(status: number, bodyText: string): FailureKind {
  const lower = bodyText.toLowerCase()
  const code = extractUpstreamCode(bodyText)
  if (code !== null) {
    if (RISK_CODES.has(code)) return 'risk'
    if (RATE_CODES.has(code)) return 'rate'
    if (CREDIT_CODES.has(code)) return 'credit'
  }
  if (hitsAny(lower, RISK_HINTS)) return 'risk'
  if (hitsAny(lower, CREDIT_HINTS)) return 'credit'
  if (hitsAny(lower, SESSION_DEAD_HINTS)) return 'session_dead'

  if (status === 401 || status === 403) return 'auth'
  if (status === 429) return 'rate'
  if (status === 404) return 'not_found'
  if (status === 402) return 'credit'
  if (status >= 500 && status <= 599) return 'server'
  if (status === 400 || status === 413 || status === 422) return 'request'
  if (hitsAny(lower, REQUEST_HINTS)) return 'request'
  if (status === 0) return 'network'
  return 'client'
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

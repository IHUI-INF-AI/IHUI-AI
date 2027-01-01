// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 反代号池「真上游联调探针」实现(2026-10-22 立,env-gated)。
 *
 * 背景:现有单测全部 mock fetch,从未打过真实上游;示例号已全部过期。
 * 本模块提供有真号时逐平台验证连通性的探针:
 *   checkHealth → 最小 chat 非流式往返(1 token)→ 流式 SSE 首包。
 * 无 RELAY_LIVE_PROBE=1 时零影响:模块导入不产生任何网络调用,
 * runLiveProbe 也只读 env 做门控判断。
 *
 * 复用契约:scripts/relay-live-probe.ts(CLI)与 tests/relay-live-probe.test.ts
 * (vitest)都 import 本文件,不复制探针逻辑。
 *
 * 探针只按 RelayUpstreamAdapter 接口契约调用(checkHealth / buildChatRequest /
 * executeChat / translateStreamChunk / translateNonStream / isAuthFailure /
 * classifyUpstreamFailure),不依赖任何适配器内部实现细节:
 * - 定义了 executeChat 的平台(Trae 多段式)→ 直接走 executeChat;
 * - 否则走通用单请求路径 buildChatRequest → fetch → 翻译(与转发层同款分流)。
 *
 * 安全红线:凭证 JSON 只从环境变量读、只在内存里用;探针输出与错误信息
 * 一律不回显 token / AK / SK / DPoP 私钥(上游 body 截断透传,与转发层同口径)。
 */
import { truncateOneLine } from '@ihui/shared/utils/truncate'
import { errorMessage } from '@ihui/shared/utils/error-messages'
import type { AiRelayAccountPool } from '@ihui/database'
import {
  getRelayAdapter,
  type AdapterAccountContext,
  type NormalizedChatRequest,
  type RelayUpstreamAdapter,
  type StreamState,
} from './relay-upstream-adapters.js'
import { registerAllRelayAdapters } from './upstream-adapters/index.js'
import { resolveFetchImpl } from './upstream-adapters/proxy-fetch.js'
import type { AccountCredentials } from './relay-account-pool-service.js'
import { isModelNotFoundSignal } from './relay-pool-model-health.js'

// =============================================================================
// 环境变量与门控
// =============================================================================

export const PROBE_PROVIDERS = ['trae', 'workbuddy', 'codearts'] as const
type ProbeProvider = (typeof PROBE_PROVIDERS)[number]

/** 总开关:必须显式 =1 才运行 */
export const PROBE_ENABLE_ENV = 'RELAY_LIVE_PROBE'
/** 每请求超时上限(ms,缺省 20000;假凭据下保证快速失败不挂死) */
export const PROBE_TIMEOUT_ENV = 'RELAY_PROBE_TIMEOUT_MS'
/** 各平台凭据 env(值为凭据 JSON 串;缺该变量的平台跳过并提示) */
export const PROBE_CRED_ENV: Record<ProbeProvider, string> = {
  trae: 'RELAY_PROBE_TRAE_CRED',
  workbuddy: 'RELAY_PROBE_WORKBUDDY_CRED',
  codearts: 'RELAY_PROBE_CODEARTS_CRED',
}

const DEFAULT_TIMEOUT_MS = 20_000

/** Trae 上游支持 model="auto";WorkBuddy/CodeArts 无通用缺省,凭据必须自带 model */
const DEFAULT_MODELS: Record<ProbeProvider, string> = {
  trae: 'auto',
  workbuddy: '',
  codearts: '',
}

export function isProbeEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env[PROBE_ENABLE_ENV] === '1'
}

export function probeTimeoutMs(env: NodeJS.ProcessEnv = process.env): number {
  const n = Number(env[PROBE_TIMEOUT_ENV])
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_TIMEOUT_MS
}

// =============================================================================
// 凭据 JSON → 适配器上下文
// =============================================================================

/**
 * 凭据 JSON 形状(token 必填,其余可选):
 * { token, uid?, name?, refreshToken?, cookies?, secrets?, extraMetadata?, proxyUrl?, model?, tokenExpiresAt? }
 * - Trae: token=Cloud-IDE-JWT;model 缺省 "auto";web 号须带 cookies(含 sessionid)才测得全链路
 * - WorkBuddy: token=access token;extraMetadata.domain 决定 CN/global realm;model 必填
 * - CodeArts: token=security_token;secrets 需 accessKeyId/secretAccessKey/dpopPrivateKeyJwk/
 *   codeVerifier/domainId 等;model 必填(大小写敏感)
 */
interface ProbeCredential {
  token: string
  uid?: string
  name?: string
  refreshToken?: string | null
  cookies?: Array<Record<string, unknown>>
  secrets?: Record<string, unknown>
  extraMetadata?: Record<string, unknown>
  proxyUrl?: string | null
  model?: string
  tokenExpiresAt?: string
}

export function parseProbeCredential(raw: string, provider: ProbeProvider): ProbeCredential {
  const envName = PROBE_CRED_ENV[provider]
  let obj: unknown
  try {
    obj = JSON.parse(raw)
  } catch {
    throw new Error(`${envName} 不是合法 JSON 凭据串`)
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    throw new Error(`${envName} 必须是凭据 JSON 对象`)
  }
  const cred = obj as ProbeCredential
  if (typeof cred.token !== 'string' || cred.token.trim() === '') {
    throw new Error(`${envName} 缺少非空 token 字段`)
  }
  return cred
}

/** 凭据 → 最小可用 AdapterAccountContext(row 只填适配器会读的字段) */
export function buildAccountContext(
  provider: ProbeProvider,
  cred: ProbeCredential,
): AdapterAccountContext {
  const row = {
    providerCode: provider,
    uid: typeof cred.uid === 'string' && cred.uid.trim() ? cred.uid.trim() : `probe-${provider}`,
    name: cred.name ?? `live-probe-${provider}`,
    extraMetadata: cred.extraMetadata ?? {},
    proxyUrl: cred.proxyUrl ?? null,
    tokenExpiresAt: cred.tokenExpiresAt ? new Date(cred.tokenExpiresAt) : null,
  } as unknown as AiRelayAccountPool
  return {
    row,
    credentials: {
      token: cred.token.trim(),
      refreshToken: cred.refreshToken ?? null,
      // web 号(cookie 换票)必须带上 cookies,否则测不到续票/带 cookie 的转发全链路
      cookies: Array.isArray(cred.cookies)
        ? cred.cookies.filter((c) => c && typeof c === 'object')
        : [],
      secrets: cred.secrets ?? {},
    },
  }
}

function resolveProbeModel(provider: ProbeProvider, cred: ProbeCredential): string {
  const m = typeof cred.model === 'string' ? cred.model.trim() : ''
  if (m) return m
  const d = DEFAULT_MODELS[provider]
  if (d) return d
  throw new Error(
    `${PROBE_CRED_ENV[provider]} 凭据缺少 model(${provider} 探针必须指定探测用模型 id)`,
  )
}

// =============================================================================
// 结果类型
// =============================================================================

type ProbeStepStatus = 'pass' | 'fail' | 'skip'

/** 探针步骤的错误分类:适配器富分类 + 探针自身的 timeout/network/parse/empty */
export type ProbeFailureKind =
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
  | 'timeout'
  | 'parse'
  | 'empty'
  | 'none'

export interface ProbeStepOutcome {
  status: ProbeStepStatus
  ms: number
  kind: ProbeFailureKind
  error?: string
  detail?: string
}

export interface ProbeResult {
  provider: ProbeProvider
  credEnv: string
  note?: string
  health: ProbeStepOutcome
  nonStream: ProbeStepOutcome
  stream: ProbeStepOutcome
  overall: ProbeStepStatus
}

export interface ProbeReport {
  enabled: boolean
  timeoutMs: number
  results: ProbeResult[]
}

export interface ProbeOptions {
  timeoutMs?: number
}

function passStep(ms: number, detail?: string): ProbeStepOutcome {
  return { status: 'pass', ms, kind: 'none', detail }
}
function failStep(ms: number, kind: ProbeFailureKind, error: string): ProbeStepOutcome {
  return { status: 'fail', ms, kind, error }
}
function skipStep(detail: string): ProbeStepOutcome {
  return { status: 'skip', ms: 0, kind: 'none', detail }
}

function skipResult(provider: ProbeProvider, note: string): ProbeResult {
  return {
    provider,
    credEnv: PROBE_CRED_ENV[provider],
    note,
    health: skipStep(note),
    nonStream: skipStep(note),
    stream: skipStep(note),
    overall: 'skip',
  }
}

// =============================================================================
// 错误与超时
// =============================================================================

class ProbeTimeoutError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ProbeTimeoutError'
  }
}

/** 带分类的探针业务失败(HTTP 非 2xx / 空结果 / 解析失败等) */
class ProbeFailError extends Error {
  readonly kind: ProbeFailureKind
  constructor(kind: ProbeFailureKind, message: string) {
    super(message)
    this.name = 'ProbeFailError'
    this.kind = kind
  }
}

async function withTimeout<T>(
  p: Promise<T>,
  ms: number,
  label: string,
  controller?: AbortController,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      p,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          // 放弃等待前先中止底层请求:否则 fetch 句柄滞留,探针结果与真实状态错位
          controller?.abort()
          reject(new ProbeTimeoutError(`${label} 超时(>${ms}ms)`))
        }, ms)
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

function errorToStep(ms: number, err: unknown, adapter?: RelayUpstreamAdapter): ProbeStepOutcome {
  if (err instanceof ProbeFailError) return failStep(ms, err.kind, err.message)
  if (err instanceof ProbeTimeoutError) return failStep(ms, 'timeout', err.message)
  const name = (err as { name?: unknown })?.name
  if (name === 'AbortError') return failStep(ms, 'timeout', '请求被超时中止(AbortError)')
  const msg = errorMessage(err)
  // executeChat 路径抛出的鉴权异常(Trae 等)按契约 isAuthError 归入 auth,而非笼统 network
  if (adapter?.isAuthError?.(err)) return failStep(ms, 'auth', msg.slice(0, 300))
  // 适配器直接抛出的模型不存在文本同样归 not_found,避免复测被误判为临时网络而每 5 分钟空转
  if (isModelNotFoundSignal(msg)) return failStep(ms, 'not_found', msg.slice(0, 300))
  return failStep(ms, 'network', msg.slice(0, 300))
}

/** HTTP 失败分类:优先适配器富分类 → isAuthFailure → 状态码粗分(同转发层回退口径) */
function classifyHttpFailure(
  adapter: RelayUpstreamAdapter,
  status: number,
  bodyText: string,
): ProbeFailureKind {
  const rich = adapter.classifyUpstreamFailure?.(status, bodyText)
  if (rich) return rich.kind
  if (adapter.isAuthFailure(status, bodyText)) return 'auth'
  if (status === 404) return 'not_found'
  if (status === 429) return 'rate'
  if (status >= 500) return 'server'
  return 'client'
}

/** checkHealth 无状态码可分类:按错误文案做最小启发(auth 类走自愈语义,其余 server) */
function classifyHealthErrorText(text: string): ProbeFailureKind {
  return /401|403|unauthor|authentication|鉴权|token/i.test(text) ? 'auth' : 'server'
}

// =============================================================================
// SSE 行读取(探针自带最小实现,语义对齐转发层 readSseDataLines)
// =============================================================================

async function* readSseDataLines(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let nl: number
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).replace(/\r$/, '')
        buffer = buffer.slice(nl + 1)
        if (line.trimStart().startsWith('data:')) yield line
      }
    }
    buffer += decoder.decode()
    const tail = buffer.replace(/\r$/, '').trimStart()
    if (tail.startsWith('data:')) yield tail
  } finally {
    reader.releaseLock()
  }
}

// =============================================================================
// 结果摘要(不回显任何凭证)
// =============================================================================

function firstChoice(chunk: Record<string, unknown>): Record<string, unknown> | null {
  const choices = Array.isArray(chunk.choices) ? chunk.choices : []
  const first = choices[0]
  return first && typeof first === 'object' && !Array.isArray(first)
    ? (first as Record<string, unknown>)
    : null
}

const EMPTY_CHUNK_PREVIEW = '(无增量首帧)'
const EMPTY_COMPLETION_PREVIEW = '(空 completion)'

function chunkPreview(chunk: Record<string, unknown>): string {
  const choice = firstChoice(chunk)
  const delta =
    choice && typeof choice.delta === 'object' && choice.delta !== null
      ? (choice.delta as Record<string, unknown>)
      : null
  const content = typeof delta?.content === 'string' ? delta.content : ''
  const reasoning = typeof delta?.reasoning_content === 'string' ? delta.reasoning_content : ''
  const finish = typeof choice?.finish_reason === 'string' ? choice.finish_reason : ''
  const hasToolCalls = Array.isArray(delta?.tool_calls) && delta.tool_calls.length > 0
  const parts: string[] = []
  const text = content || reasoning
  if (text) parts.push(`content="${text.slice(0, 60)}"`)
  if (hasToolCalls) parts.push('tool_calls=有')
  if (finish && finish !== 'error') parts.push(`finish=${finish}`)
  // 2027-01-01:仅 usage 帧(没有内容/工具调用/finish)不算有效进展;否则上游错误后
  // 补发的 usage 帧或适配器注入的空 usage 对象会被预览成有效帧,把不可用误判为通过。
  if (parts.length === 0) return EMPTY_CHUNK_PREVIEW
  if (chunk.usage && typeof chunk.usage === 'object' && Object.keys(chunk.usage).length > 0) {
    parts.push('usage=有')
  }
  return parts.join(' ')
}

function completionPreview(completion: Record<string, unknown>): string {
  const choice = firstChoice(completion)
  const message =
    choice && typeof choice.message === 'object' && choice.message !== null
      ? (choice.message as Record<string, unknown>)
      : null
  const content = typeof message?.content === 'string' ? message.content : ''
  const reasoning = typeof message?.reasoning_content === 'string' ? message.reasoning_content : ''
  const finish = typeof choice?.finish_reason === 'string' ? choice.finish_reason : ''
  const hasToolCalls = Array.isArray(message?.tool_calls) && message.tool_calls.length > 0
  const parts: string[] = []
  const text = content || reasoning
  if (text) parts.push(`content="${text.slice(0, 60)}"`)
  if (hasToolCalls) parts.push('tool_calls=有')
  if (finish && finish !== 'error') parts.push(`finish=${finish}`)
  // 同 chunkPreview:空 choices + 适配器归一化补出的 usage:{} 不能算成功 completion;
  // WorkBuddy 的 HTTP 200 JSON 错误信封正会被 normalizeCompletion 补成这种形状。
  if (parts.length === 0) return EMPTY_COMPLETION_PREVIEW
  if (
    completion.usage &&
    typeof completion.usage === 'object' &&
    Object.keys(completion.usage).length > 0
  ) {
    parts.push('usage=有')
  }
  return parts.join(' ')
}

/**
 * 2027-01-01:探针帧里出现 `error` 字段(OpenAI/WorkBuddy 风格错误帧)一律判失败,
 * 不能因为帧里带了 content/finish 字段就被当有效内容放行;模型不存在信号归 not_found。
 */
function probeFrameErrorFromChunk(chunk: Record<string, unknown>): ProbeFailError | null {
  if (!Object.prototype.hasOwnProperty.call(chunk, 'error')) return null
  const raw = chunk['error']
  if (raw === null || raw === undefined || raw === '') return null
  let code = ''
  let message = ''
  if (typeof raw === 'string') {
    message = raw
  } else if (typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>
    const codeField = obj['code'] ?? obj['type']
    if (typeof codeField === 'string' || typeof codeField === 'number') code = String(codeField)
    const text = obj['message'] ?? obj['msg'] ?? obj['error'] ?? obj['detail']
    if (typeof text === 'string') message = text
    else if (text !== undefined) message = JSON.stringify(text).slice(0, 300)
    else message = JSON.stringify(raw).slice(0, 300)
  } else {
    message = String(raw)
  }
  const detail = `${code ? `[${code}] ` : ''}${message || '上游错误帧'}`.slice(0, 300)
  const kind: ProbeFailureKind = isModelNotFoundSignal(detail) ? 'not_found' : 'server'
  return new ProbeFailError(kind, `上游错误帧: ${detail}`)
}

// =============================================================================
// 单平台探针
// =============================================================================

function makeProbeRequest(model: string, stream: boolean): NormalizedChatRequest {
  return {
    model,
    messages: [{ role: 'user', content: 'ping' }],
    stream,
    maxTokens: 1,
  }
}

/** 通用单请求路径(WorkBuddy/CodeArts):buildChatRequest → fetch → 翻译(导出供探针单测) */
export async function chatViaSingleRequest(
  adapter: RelayUpstreamAdapter,
  ctx: AdapterAccountContext,
  model: string,
  stream: boolean,
  timeoutMs: number,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<string> {
  const httpReq = await adapter.buildChatRequest(ctx, makeProbeRequest(model, stream))
  const timeoutSignal = AbortSignal.timeout(timeoutMs)
  const res = await fetchImpl(httpReq.url, {
    method: httpReq.method,
    headers: httpReq.headers,
    body:
      httpReq.rawBody ?? (httpReq.body !== undefined ? JSON.stringify(httpReq.body) : undefined),
    signal: signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal,
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new ProbeFailError(
      classifyHttpFailure(adapter, res.status, text),
      `上游 HTTP ${res.status}: ${text.slice(0, 200) || '(空响应体)'}`,
    )
  }
  const ct = res.headers.get('content-type') ?? ''

  if (stream) {
    if (!res.body) throw new ProbeFailError('empty', '流式响应无 body')
    const state: StreamState = {}
    let preview = ''
    let sawTranslated = false
    let lastNonContent = ''
    try {
      for await (const line of readSseDataLines(res.body)) {
        if (line.includes('[DONE]')) break
        const translated = adapter.translateStreamChunk(ctx, line, state)
        if (!translated) continue
        sawTranslated = true
        const frameError = probeFrameErrorFromChunk(translated.openaiChunk)
        if (frameError) throw frameError
        // 2027-01-01:只有角色/错误信封的非内容帧不能算通过;继续读到有效内容帧或流结束。
        // 旧实现一见 translateStreamChunk 有返回就 break,WorkBuddy HTTP 200 错误帧会被
        // 预览成 (无增量首帧) 并直接判 PASS,把不可用模型/凭据误报成可用。
        const framePreview = chunkPreview(translated.openaiChunk)
        if (framePreview !== EMPTY_CHUNK_PREVIEW) {
          preview = framePreview
          break
        }
        lastNonContent = JSON.stringify(translated.openaiChunk).slice(0, 200)
        if (translated.done) break
      }
    } finally {
      await res.body.cancel().catch(() => {})
    }
    if (!preview) {
      throw new ProbeFailError(
        'empty',
        sawTranslated
          ? `SSE 流未产生有效内容帧: ${lastNonContent || '(空帧)'}`
          : 'SSE 流未产生任何可翻译帧',
      )
    }
    return `首帧 ${preview}`
  }

  // 非流式:上游强制流式(WorkBuddy)时聚合到首个有结论的帧即可
  if (ct.includes('text/event-stream')) {
    if (!res.body) throw new ProbeFailError('empty', '流式响应无 body')
    const state: StreamState = {}
    let content = ''
    let reasoning = ''
    let finish = ''
    let hasToolCalls = false
    let lastNonContent = ''
    try {
      for await (const line of readSseDataLines(res.body)) {
        if (line.includes('[DONE]')) break
        const translated = adapter.translateStreamChunk(ctx, line, state)
        if (!translated) continue
        // 2027-01-01:错误帧优先判失败,不能因为 finish_reason="error" 或带内容字段被当成功聚合。
        const frameError = probeFrameErrorFromChunk(translated.openaiChunk)
        if (frameError) throw frameError
        const choice = firstChoice(translated.openaiChunk)
        const delta =
          choice && typeof choice.delta === 'object' && choice.delta !== null
            ? (choice.delta as Record<string, unknown>)
            : null
        if (typeof delta?.content === 'string') content += delta.content
        if (typeof delta?.reasoning_content === 'string') reasoning += delta.reasoning_content
        if (Array.isArray(delta?.tool_calls) && delta.tool_calls.length > 0) hasToolCalls = true
        const finishReason = typeof choice?.finish_reason === 'string' ? choice.finish_reason : ''
        if (finishReason === 'error') {
          throw new ProbeFailError(
            'server',
            `强制流式响应返回 error finish_reason: ${JSON.stringify(translated.openaiChunk).slice(0, 200)}`,
          )
        }
        if (finishReason) finish = finishReason
        const framePreview = chunkPreview(translated.openaiChunk)
        if (framePreview === EMPTY_CHUNK_PREVIEW) {
          lastNonContent = JSON.stringify(translated.openaiChunk).slice(0, 200)
        }
        if (translated.done || finish) break
      }
    } finally {
      await res.body.cancel().catch(() => {})
    }
    if (!content && !reasoning && !hasToolCalls && !finish) {
      throw new ProbeFailError(
        'empty',
        `强制流式响应未聚合出有效内容${lastNonContent ? `: ${lastNonContent}` : ''}`,
      )
    }
    return `聚合(SSE→completion) content="${content.slice(0, 60)}"${
      reasoning ? ` reasoning="${reasoning.slice(0, 30)}"` : ''
    }${hasToolCalls ? ' tool_calls=有' : ''}${finish ? ` finish=${finish}` : ''}`
  }

  let json: unknown
  try {
    json = await res.json()
  } catch (err) {
    throw new ProbeFailError('parse', `上游 JSON 解析失败: ${errorMessage(err)}`)
  }
  const rawRecord =
    json && typeof json === 'object' && !Array.isArray(json)
      ? (json as Record<string, unknown>)
      : null
  if (rawRecord && !Array.isArray(rawRecord['choices'])) {
    const envelopeError = probeFrameErrorFromChunk(rawRecord)
    if (envelopeError) throw envelopeError
  }
  const completion = adapter.translateNonStream(ctx, json)
  const completionError = probeFrameErrorFromChunk(completion)
  if (completionError) throw completionError
  const preview = completionPreview(completion)
  if (preview === EMPTY_COMPLETION_PREVIEW) {
    const rawText = JSON.stringify(json).slice(0, 300)
    if (isModelNotFoundSignal(rawText)) {
      throw new ProbeFailError('not_found', `上游返回空 completion(模型不存在): ${rawText}`)
    }
    throw new ProbeFailError(
      'empty',
      `上游返回${EMPTY_COMPLETION_PREVIEW}: ${rawText || '(空响应体)'}`,
    )
  }
  return preview
}

/** 多段式路径(Trae):executeChat 整体执行(导出供探针单测) */
export async function chatViaExecuteChat(
  adapter: RelayUpstreamAdapter,
  ctx: AdapterAccountContext,
  model: string,
  stream: boolean,
  timeoutMs: number,
  signal?: AbortSignal,
  fetchImpl?: typeof fetch,
): Promise<string> {
  const executeChat = adapter.executeChat
  if (!executeChat) throw new ProbeFailError('server', '适配器未实现 executeChat')
  const timeoutSignal = AbortSignal.timeout(timeoutMs)
  const result = await executeChat.call(adapter, ctx, makeProbeRequest(model, stream), {
    signal: signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal,
    proxyUrl: ctx.row.proxyUrl,
    ...(fetchImpl ? { fetchImpl } : {}),
  })
  if (stream) {
    if (!result.stream) throw new ProbeFailError('empty', 'executeChat 未返回流式序列')
    let preview = ''
    let sawChunk = false
    let lastNonContent = ''
    for await (const chunk of result.stream) {
      sawChunk = true
      const frameError = probeFrameErrorFromChunk(chunk)
      if (frameError) throw frameError
      // 2027-01-01:同单请求路径,跳过错把占位预览当真判 PASS 的非内容帧(角色帧/错误帧),
      // 读到首个有效内容/finish 帧再收尾;始终没有有效帧就按空流失败。
      const framePreview = chunkPreview(chunk)
      if (framePreview !== EMPTY_CHUNK_PREVIEW) {
        preview = framePreview
        break // for-await 提前 break 会触发 generator.return → 适配器收尾(如 Trae stop)
      }
      lastNonContent = JSON.stringify(chunk).slice(0, 200)
    }
    if (!preview) {
      throw new ProbeFailError(
        'empty',
        sawChunk
          ? `流式序列未产生有效内容帧: ${lastNonContent || '(空帧)'}`
          : '流式序列未产生任何 chunk',
      )
    }
    return `首帧 ${preview}`
  }
  if (!result.completion) throw new ProbeFailError('empty', 'executeChat 未返回 completion')
  const completionError = probeFrameErrorFromChunk(result.completion)
  if (completionError) throw completionError
  const preview = completionPreview(result.completion)
  if (preview === EMPTY_COMPLETION_PREVIEW) {
    throw new ProbeFailError(
      'empty',
      `executeChat 返回${EMPTY_COMPLETION_PREVIEW}: ${JSON.stringify(result.completion).slice(0, 300)}`,
    )
  }
  return preview
}

async function probeChat(
  adapter: RelayUpstreamAdapter,
  ctx: AdapterAccountContext,
  model: string,
  stream: boolean,
  timeoutMs: number,
): Promise<ProbeStepOutcome> {
  const t0 = Date.now()
  const label = stream ? '流式 SSE 首包' : '非流式 chat'
  const controller = new AbortController()
  try {
    const detail = await withTimeout(
      adapter.executeChat
        ? chatViaExecuteChat(adapter, ctx, model, stream, timeoutMs, controller.signal)
        : chatViaSingleRequest(adapter, ctx, model, stream, timeoutMs, controller.signal),
      timeoutMs + 5_000, // 兜底:覆盖收尾(如 Trae stop)不受 signal 约束的等待
      label,
      controller,
    )
    return passStep(Date.now() - t0, detail)
  } catch (err) {
    return errorToStep(Date.now() - t0, err, adapter)
  }
}

export interface PoolModelProbeResult {
  ok: boolean
  kind: ProbeFailureKind | 'none'
  error?: string
}

/**
 * 号池模型低频复测:复用真实转发适配器的非流式最小 chat(maxTokens=1),
 * 不走转发器记账/罚号链路,避免探测本身污染账号健康或用量台账。
 * 只有 2xx 且非空 completion 才算成功;任何异常/空回包均按未通过处理,保留 down。
 */
export async function probePoolModelOnAccount(
  providerCode: string,
  row: AiRelayAccountPool,
  credentials: AccountCredentials,
  model: string,
  opts: { timeoutMs?: number; proxyUrl?: string | null; fetchImpl?: typeof fetch } = {},
): Promise<PoolModelProbeResult> {
  registerAllRelayAdapters()
  const adapter = getRelayAdapter(providerCode)
  if (!adapter) {
    return { ok: false, kind: 'server', error: `平台 ${providerCode} 适配器未注册` }
  }
  const timeoutMs = opts.timeoutMs ?? 15_000
  const controller = new AbortController()
  const fetchImpl = resolveFetchImpl({
    fetchImpl: opts.fetchImpl,
    proxyUrl: opts.proxyUrl ?? null,
  })
  const safeRow = { ...row, proxyUrl: opts.proxyUrl ?? null } as AiRelayAccountPool
  const ctx: AdapterAccountContext = { row: safeRow, credentials }
  try {
    const detail = await withTimeout(
      adapter.executeChat
        ? chatViaExecuteChat(adapter, ctx, model, false, timeoutMs, controller.signal, fetchImpl)
        : chatViaSingleRequest(adapter, ctx, model, false, timeoutMs, controller.signal, fetchImpl),
      timeoutMs + 5_000,
      '号池模型复测',
      controller,
    )
    if (detail.includes('(空 completion)')) {
      return { ok: false, kind: 'empty', error: '上游返回空 completion' }
    }
    return { ok: true, kind: 'none' }
  } catch (err) {
    const step = errorToStep(0, err, adapter)
    // 只有明确的模型不存在文本才归 not_found(决定复测节奏);裸 404/空响应体属于上游通道
    // 临时不可判定,按 server 归类 5 分钟内重试,不能让网关抖动一直把模型按「不存在」长藏。
    const kind =
      step.kind === 'not_found' && !isModelNotFoundSignal(step.error ?? '') ? 'server' : step.kind
    return { ok: false, kind, error: step.error }
  }
}

async function probeHealth(
  adapter: RelayUpstreamAdapter,
  ctx: AdapterAccountContext,
  timeoutMs: number,
): Promise<ProbeStepOutcome> {
  const t0 = Date.now()
  const controller = new AbortController()
  try {
    // checkHealth 契约新增可选 signal:超时即中止底层 fetch,不留悬挂句柄
    const res = await withTimeout(
      adapter.checkHealth(ctx, { proxyUrl: ctx.row.proxyUrl, signal: controller.signal }),
      timeoutMs,
      '健康检查',
      controller,
    )
    const ms = Date.now() - t0
    if (!res.ok) {
      // 未判定(上游 5xx/网络)不等于凭据失效:探针标 skip,不判 fail
      if (res.indeterminate === true) {
        return skipStep(`健康检查未判定(上游取不到): ${res.error ?? '无判定依据'}`)
      }
      return failStep(ms, classifyHealthErrorText(res.error ?? ''), res.error ?? '健康检查失败')
    }
    return passStep(ms)
  } catch (err) {
    return errorToStep(Date.now() - t0, err)
  }
}

/** 对单平台执行完整探针(健康 → 非流式 → 流式);任何一步失败不中断后续诊断 */
export async function probeProvider(
  provider: ProbeProvider,
  cred: ProbeCredential,
  opts: ProbeOptions = {},
): Promise<ProbeResult> {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS
  registerAllRelayAdapters()
  const base: ProbeResult = {
    provider,
    credEnv: PROBE_CRED_ENV[provider],
    health: skipStep('未执行'),
    nonStream: skipStep('未执行'),
    stream: skipStep('未执行'),
    overall: 'fail',
  }
  const adapter = getRelayAdapter(provider)
  if (!adapter) {
    const step = failStep(0, 'server', `适配器 ${provider} 未注册`)
    return { ...base, health: step, nonStream: step, stream: step }
  }
  let ctx: AdapterAccountContext
  let model: string
  try {
    ctx = buildAccountContext(provider, cred)
    model = resolveProbeModel(provider, cred)
  } catch (err) {
    const step = failStep(0, 'request', errorMessage(err))
    return { ...base, health: step, nonStream: step, stream: step }
  }
  const health = await probeHealth(adapter, ctx, timeoutMs)
  const nonStream = await probeChat(adapter, ctx, model, false, timeoutMs)
  const stream = await probeChat(adapter, ctx, model, true, timeoutMs)
  const overall: ProbeStepStatus = [health, nonStream, stream].every((s) => s.status !== 'fail')
    ? 'pass'
    : 'fail'
  return { provider, credEnv: PROBE_CRED_ENV[provider], health, nonStream, stream, overall }
}

// =============================================================================
// 全平台编排
// =============================================================================

/**
 * 读 env 编排全平台探针。未开启 RELAY_LIVE_PROBE=1 → 直接返回空报告(零网络)。
 * 缺凭据 env 的平台标记 skip 并在报告中提示。
 */
export async function runLiveProbe(
  env: NodeJS.ProcessEnv = process.env,
  opts: ProbeOptions = {},
): Promise<ProbeReport> {
  const timeoutMs = opts.timeoutMs ?? probeTimeoutMs(env)
  if (!isProbeEnabled(env)) return { enabled: false, timeoutMs, results: [] }
  const results: ProbeResult[] = []
  for (const provider of PROBE_PROVIDERS) {
    const raw = env[PROBE_CRED_ENV[provider]]
    if (!raw) {
      results.push(skipResult(provider, `未设置 ${PROBE_CRED_ENV[provider]},跳过`))
      continue
    }
    try {
      const cred = parseProbeCredential(raw, provider)
      results.push(await probeProvider(provider, cred, { timeoutMs }))
    } catch (err) {
      const step = failStep(0, 'request', errorMessage(err))
      results.push({
        provider,
        credEnv: PROBE_CRED_ENV[provider],
        health: step,
        nonStream: step,
        stream: step,
        overall: 'fail',
      })
    }
  }
  return { enabled: true, timeoutMs, results }
}

// =============================================================================
// 报告输出(纯函数,便于测试)
// =============================================================================

function stepCell(s: ProbeStepOutcome): string {
  if (s.status === 'skip') return 'SKIP'
  return `${s.status.toUpperCase()}(${s.ms}ms)`
}

function firstProblem(result: ProbeResult): ProbeStepOutcome | null {
  for (const s of [result.health, result.nonStream, result.stream]) {
    if (s.status === 'fail') return s
  }
  return null
}

export function formatProbeReport(report: ProbeReport): string {
  const lines: string[] = []
  lines.push('== 反代号池真上游联调探针(relay-live-probe)==')
  lines.push(
    `探针开关: ${report.enabled ? '已开启' : '未开启'} | 每请求超时: ${report.timeoutMs}ms`,
  )
  if (!report.enabled) {
    lines.push(
      `提示: 设置 ${PROBE_ENABLE_ENV}=1 并按平台设置 ${Object.values(PROBE_CRED_ENV).join(' / ')} 后重试。`,
    )
    return lines.join('\n')
  }
  const header = ['平台', '健康', '非流式', '流式', '错误分类', '说明'].map((h) => h.padEnd(12))
  lines.push(header.join(' | ').trimEnd())
  lines.push('-'.repeat(96))
  let passed = 0
  let failed = 0
  let skipped = 0
  for (const r of report.results) {
    if (r.overall === 'skip') skipped += 1
    else if (r.overall === 'pass') passed += 1
    else failed += 1
    const problem = firstProblem(r)
    const note =
      r.note ?? problem?.error ?? r.nonStream.detail ?? r.stream.detail ?? r.health.detail ?? ''
    const cells = [
      r.provider.padEnd(12),
      stepCell(r.health).padEnd(12),
      stepCell(r.nonStream).padEnd(12),
      stepCell(r.stream).padEnd(12),
      (problem ? problem.kind : r.overall === 'skip' ? '-' : 'none').padEnd(12),
      truncateOneLine(note, 100),
    ]
    lines.push(cells.join(' | ').trimEnd())
  }
  lines.push('-'.repeat(96))
  lines.push(`总体: ${passed} 平台通过 / ${failed} 失败 / ${skipped} 跳过(缺凭据)`)
  if (skipped > 0) {
    lines.push(
      `跳过的平台凭据 env: ${report.results
        .filter((r) => r.overall === 'skip')
        .map((r) => r.credEnv)
        .join(', ')}`,
    )
  }
  return lines.join('\n')
}

/** 退出码:任一执行平台失败 → 1;全通过或全跳过/未开启 → 0 */
export function probeExitCode(report: ProbeReport): number {
  if (!report.enabled) return 0
  return report.results.some((r) => r.overall === 'fail') ? 1 : 0
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

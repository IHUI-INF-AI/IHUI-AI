// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * OpenAI 兼容 Bearer 上游适配器共用工厂(2026-12-20 抽自 grokbot/lingma 两份复制实现)。
 *
 * 两份适配器的请求体透传、错误帧翻译、模型清单、三态健康检查、鉴权判定与失败分级完全同形,
 * 差异仅在基础地址、鉴权文案标记、错误帧补充形状、配额能力与少量错误提示。这里收敛共同协议,
 * 各厂商只保留差异配置与各自的余额点查实现,避免判据各写一份后漂移。
 */
import { createOpenAiStreamChunkTranslator } from './openai-stream-frames.js'
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { resolveFetchImpl } from './proxy-fetch.js'
import { asTrimmedString as str } from '@ihui/shared/utils/trim-string'
import type { RelayProviderCode } from '../relay-account-format.js'
import type {
  AdapterAccountContext,
  AdapterCallOptions,
  NormalizedChatRequest,
  QuotaCallOptions,
  RelayQuotaResult,
  RelayUpstreamAdapter,
  TranslatedChunk,
  UpstreamHttpRequest,
} from '../relay-upstream-adapters.js'
import { isCreditFailure } from './failure-classify.js'
import { isAuthFailureBy, isAuthErrorBy } from './auth-failure.js'

export interface OpenAiBearerAdapterConfig {
  providerCode: string
  /** 中文厂商短名,拼接缺 token / 业务错误 / 余额失败提示 */
  label: string
  /** 缺 token 时的完整说明(含账号导入/密封包提示) */
  missingTokenMessage: string
  /** 基础地址(按账号地域等选择;不含路径) */
  resolveBaseUrl: (ctx: AdapterAccountContext) => string
  chatPath: string
  modelsPath: string
  /** OpenAI 形 error 帧之外的补充错误帧(如 DashScope 原生 code/message) */
  extractErrorFrame: (rec: Record<string, unknown>) => TranslatedChunk | null
  /** 模型清单缺 data 数组时的未判定说明 */
  shapeMismatchError: string
  /** 鉴权失效文案/错误码标记(小写比对) */
  authBodyMarkers: string[]
  /** 除 429 外的限流文案(可选) */
  extraRatePattern?: RegExp
  /** 余额查询;工厂传入本适配器统一的鉴权判定供实现复用 */
  getQuota: (
    ctx: AdapterAccountContext,
    opts: QuotaCallOptions | undefined,
    isAuthFailure: (statusCode: number, bodyText: string) => boolean,
  ) => Promise<RelayQuotaResult>
  /** 显式声明是否支持配额查询(缺省沿用适配器默认) */
  quotaSupported?: boolean
}

const TOKEN_BAD_RE = /token.{0,40}(expired|invalid)/i

/** OpenAI 兼容形错误帧:{"error":{code?,message?}}(HTTP 200 也可能出现) */
export function openAiErrorFrame(rec: Record<string, unknown>): TranslatedChunk | null {
  const err = rec['error']
  if (!err || typeof err !== 'object' || Array.isArray(err)) return null
  const e = err as Record<string, unknown>
  const code = typeof e['code'] === 'string' ? e['code'] : 'upstream_error'
  const message = typeof e['message'] === 'string' ? e['message'] : ''
  return { openaiChunk: { error: { code, message, type: 'upstream_error' } }, done: true }
}

export function createOpenAiBearerAdapter(config: OpenAiBearerAdapterConfig): RelayUpstreamAdapter {
  const { providerCode, label, resolveBaseUrl, chatPath, modelsPath, extractErrorFrame } = config

  function readToken(ctx: AdapterAccountContext): string {
    const token = str(ctx.credentials.token)
    if (!token) throw new Error(config.missingTokenMessage)
    return token
  }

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
    const rawBody = JSON.stringify(body)
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      accept: req.stream ? 'text/event-stream' : 'application/json',
      authorization: `Bearer ${token}`,
    }
    return { url: `${resolveBaseUrl(ctx)}${chatPath}`, method: 'POST', headers, rawBody }
  }

  const translateStreamChunk = createOpenAiStreamChunkTranslator(extractErrorFrame)

  function translateNonStream(
    _ctx: AdapterAccountContext,
    responseBody: unknown,
  ): Record<string, unknown> {
    if (responseBody && typeof responseBody === 'object' && !Array.isArray(responseBody)) {
      const rec = responseBody as Record<string, unknown>
      const err = extractErrorFrame(rec)
      if (err) {
        const e = err.openaiChunk['error'] as { code: string; message: string }
        throw new Error(`${label} 上游业务错误 ${e.code}: ${e.message}`)
      }
    }
    return responseBody as Record<string, unknown>
  }

  /** 构造并发起 models GET;返回解析后的 JSON 对象(非 2xx/解析失败/非对象抛错) */
  async function fetchModels(
    ctx: AdapterAccountContext,
    opts?: AdapterCallOptions,
  ): Promise<Record<string, unknown>> {
    const token = readToken(ctx)
    const url = `${resolveBaseUrl(ctx)}${modelsPath}`
    const res = await resolveFetchImpl(opts ?? {})(url, {
      method: 'GET',
      headers: { accept: 'application/json', authorization: `Bearer ${token}` },
    })
    const text = await res.text()
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`)
    let obj: unknown
    try {
      obj = JSON.parse(text)
    } catch {
      throw new Error(`响应解析失败: ${text.slice(0, 200)}`)
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('响应形状非法')
    return obj as Record<string, unknown>
  }

  /**
   * 三态健康检查(契约语义):ok / ok:false+indeterminate(5xx/网络/形状不符,不写 down)/
   * ok:false+authFailed(401/403,明确拒收)。形状不符点名「未判定」,不冒绿。
   */
  async function checkHealth(
    ctx: AdapterAccountContext,
    opts?: AdapterCallOptions,
  ): Promise<{ ok: boolean; error?: string; indeterminate?: boolean; authFailed?: boolean }> {
    try {
      const json = await fetchModels(ctx, opts)
      if (!Array.isArray(json['data'])) {
        return { ok: false, indeterminate: true, error: config.shapeMismatchError }
      }
      return { ok: true }
    } catch (e) {
      const msg = errorMessage(e)
      const m = msg.match(/^HTTP\s+(\d{3})/)
      const status = m ? Number(m[1]) : 0
      if (status === 401 || status === 403) return { ok: false, authFailed: true, error: msg }
      // 5xx/网络异常与其余 4xx(429/404 等)都不是鉴权结论:按未判定,避免一次抖动写 down
      return { ok: false, indeterminate: true, error: msg }
    }
  }

  /** 模型列表(推断 {data:[{id}]} OpenAI 形状;id 非字符串的项跳过) */
  async function listModels(
    ctx: AdapterAccountContext,
    opts?: AdapterCallOptions,
  ): Promise<string[]> {
    const json = await fetchModels(ctx, opts)
    const models = Array.isArray(json['data']) ? json['data'] : []
    const out: string[] = []
    for (const m of models) {
      if (!m || typeof m !== 'object') continue
      const id = (m as Record<string, unknown>)['id']
      if (typeof id === 'string' && id !== '') out.push(id)
    }
    return out
  }

  /**
   * 401/403,或响应体带鉴权失效文案 → true(forwarder 的 401 自愈依赖判真)。
   * 429/5xx/参数错一律 false。
   */
  function isAuthFailure(statusCode: number, bodyText: string): boolean {
    return isAuthFailureBy(statusCode, bodyText, {
      markers: config.authBodyMarkers,
      tokenBadRe: TOKEN_BAD_RE,
      htmlLogin: false,
    })
  }

  /** 异常形态判定(message 里的 "HTTP 401/403" 还原成状态码判定) */
  function isAuthError(err: unknown): boolean {
    return isAuthErrorBy(err, isAuthFailure)
  }

  /**
   * 错误分级:额度套餐文案 → credit(先于 429,上游会把耗尽包成 429);
   * 429(及配置的补充限流文案)→ rate(退避不罚号);401/403 与鉴权文案 → auth(401 自愈);
   * 404 → not_found;5xx → server;其他 4xx → client。
   */
  function classifyUpstreamFailure(
    statusCode: number,
    bodyText: string,
  ): {
    kind:
      'auth' | 'credit' | 'session_dead' | 'rate' | 'not_found' | 'request' | 'server' | 'client'
  } {
    if (isCreditFailure(statusCode, bodyText)) return { kind: 'credit' }
    if (
      statusCode === 429 ||
      (config.extraRatePattern !== undefined && config.extraRatePattern.test(bodyText))
    ) {
      return { kind: 'rate' }
    }
    if (isAuthFailure(statusCode, bodyText)) return { kind: 'auth' }
    if (statusCode === 404) return { kind: 'not_found' }
    if (statusCode >= 500) return { kind: 'server' }
    if (statusCode >= 400) return { kind: 'client' }
    return { kind: 'client' }
  }

  const adapter: RelayUpstreamAdapter = {
    providerCode: providerCode as unknown as RelayProviderCode,
    ...(config.quotaSupported === undefined ? {} : { quotaSupported: config.quotaSupported }),
    buildChatRequest,
    translateStreamChunk,
    translateNonStream,
    checkHealth,
    getQuota: (ctx, opts) => config.getQuota(ctx, opts, isAuthFailure),
    listModels,
    isAuthFailure,
    isAuthError,
    classifyUpstreamFailure,
  }
  return adapter
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

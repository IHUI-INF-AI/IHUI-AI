// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * Magpie 原生接口透传（2026-12-22 第 262 批，对标 Magpie `/v1/magpie/native/<provider>/<path>`）。
 *
 * 把调用方的请求按原方法、原路径、原查询串、原请求体送到供应商自己的主机，
 * 用平台保存的该供应商 API Key 重新签名，响应原样流式返回。
 * 只做“网关自己的事”：路径合法性、鉴权头剥离与重签、Ark 短路径兼容、用量提取与调用流水。
 */

export const MAGPIE_NATIVE_PREFIX = '/v1/magpie/native/'
export const MAGPIE_NATIVE_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const
export type MagpieNativeMethod = (typeof MAGPIE_NATIVE_METHODS)[number]
export const MAGPIE_NATIVE_BODY_LIMIT = 32 * 1024 * 1024

export type MagpieNativeProtocol = 'openai' | 'anthropic' | 'gemini'

export interface MagpieNativeRawRequest {
  provider: string
  rawPath: string
  rawQuery: string
}

export function isMagpieNativeMethod(method: string): method is MagpieNativeMethod {
  return (MAGPIE_NATIVE_METHODS as readonly string[]).includes(method.toUpperCase())
}

/** 从原始请求 URL 切出 provider、未解码路径与查询串；格式不对返回 null。 */
export function parseMagpieNativeRawUrl(rawUrl: string): MagpieNativeRawRequest | null {
  const q = rawUrl.indexOf('?')
  const pathPart = q >= 0 ? rawUrl.slice(0, q) : rawUrl
  const rawQuery = q >= 0 ? rawUrl.slice(q + 1) : ''
  if (!pathPart.startsWith(MAGPIE_NATIVE_PREFIX)) return null
  const rest = pathPart.slice(MAGPIE_NATIVE_PREFIX.length)
  const slash = rest.indexOf('/')
  const rawProvider = slash >= 0 ? rest.slice(0, slash) : rest
  const rawPath = slash >= 0 ? rest.slice(slash + 1) : ''
  if (!rawProvider) return null
  let provider: string
  try {
    provider = decodeURIComponent(rawProvider)
  } catch {
    return null
  }
  if (!provider || provider.includes('/') || provider.includes('\\')) return null
  return { provider, rawPath, rawQuery }
}

export interface MagpieNativeDecodedPath {
  path: string | null
  error: string | null
}

/**
 * 校验并解码 `<path>`：禁止空路径、开头斜杠、反斜杠/NUL、URL scheme、`.`/`..` 段
 * （编码形式同样先解码再判），拒绝任何想逃出供应商主机的写法。
 */
export function decodeMagpieNativePath(rawPath: string): MagpieNativeDecodedPath {
  if (!rawPath) return { path: null, error: '缺少要转发的路径' }
  let path: string
  try {
    path = decodeURIComponent(rawPath)
  } catch {
    return { path: null, error: '路径的百分号编码不合法' }
  }
  if (!path || path.startsWith('/') || /[\\\x00-\x1f\x7f]/.test(path) || path.includes('://')) {
    return {
      path: null,
      error: '路径必须是供应商主机后的相对路径，不能以斜杠开头或包含反斜杠 / 协议名',
    }
  }
  const segments = path.split('/')
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(segments[0] ?? '')) {
    return { path: null, error: '路径不能是绝对 URL' }
  }
  if (segments.some((seg) => seg === '.' || seg === '..')) {
    return { path: null, error: '路径不能包含 "." 或 ".." 段' }
  }
  return { path, error: null }
}

/** 调用方查询串原样保留，但把其中的网关 key 参数（?key=）去掉。 */
export function nativeQueryWithoutGatewayKey(rawQuery: string): string {
  if (!rawQuery) return ''
  const kept: string[] = []
  for (const kv of rawQuery.split('&')) {
    const nameRaw = kv.split('=', 1)[0] ?? ''
    let name = nameRaw.replace(/\+/g, ' ')
    try {
      name = decodeURIComponent(name)
    } catch {
      name = nameRaw
    }
    if (name === 'key') continue
    kept.push(kv)
  }
  return kept.join('&')
}

const ARK_MEDIA_ID_RE = /^[A-Za-z0-9_.:-]+$/

/** Ark 的图片 / 视频任务短路径（仍在 Key 的 base 下转发）。 */
export function isArkNativeShortPath(method: string, decodedPath: string): boolean {
  const m = method.toUpperCase()
  if (decodedPath === 'images/generations') return m === 'POST'
  if (decodedPath === 'contents/generations/tasks') return m === 'POST' || m === 'GET'
  const prefix = 'contents/generations/tasks/'
  if (decodedPath.startsWith(prefix)) {
    const id = decodedPath.slice(prefix.length)
    return (m === 'GET' || m === 'DELETE') && ARK_MEDIA_ID_RE.test(id)
  }
  return false
}

/**
 * 拼上游目标地址：普通路径只取 baseUrl 的协议+主机，再拼 `/` + 原始路径；
 * Ark 短路径保留 baseUrl 的路径部分。查询串去掉网关 key 后原样附上。
 */
export function buildMagpieNativeTargetUrl(
  baseUrl: string,
  rawPath: string,
  rawQuery: string,
  arkShort: boolean,
): string | null {
  if (rawQuery && /[#\x00-\x1f\x7f]/.test(rawQuery)) return null
  let base: URL
  try {
    base = new URL(baseUrl)
  } catch {
    return null
  }
  if ((base.protocol !== 'http:' && base.protocol !== 'https:') || !base.host) return null
  const query = nativeQueryWithoutGatewayKey(rawQuery)
  const basePath = base.pathname.replace(/\/+$/, '')
  const root = arkShort
    ? `${base.protocol}//${base.host}${basePath === '/' ? '' : basePath}`
    : `${base.protocol}//${base.host}`
  try {
    const target = new URL(`${root}/${rawPath}${query ? `?${query}` : ''}`)
    if (target.protocol !== base.protocol || target.host !== base.host) return null
    return target.toString()
  } catch {
    return null
  }
}

const NATIVE_DROPPED_HEADERS = new Set([
  'authorization',
  'proxy-authorization',
  'x-api-key',
  'api-key',
  'x-goog-api-key',
  'cookie',
  'host',
  'origin',
  'referer',
  'connection',
  'proxy-connection',
  'keep-alive',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'content-length',
  'accept-encoding',
  'user-agent',
  'forwarded',
  'via',
  'x-real-ip',
  'true-client-ip',
  'x-client-ip',
  'x-original-forwarded-for',
])

/** 这些请求头绝不带给供应商：调用方凭据、浏览器与代理身份、逐跳头、Magpie 内部头。 */
export function isNativeRequestHeaderDropped(name: string): boolean {
  const k = name.toLowerCase()
  if (NATIVE_DROPPED_HEADERS.has(k)) return true
  return (
    k.startsWith('x-magpie-') ||
    k.startsWith('sec-') ||
    k.startsWith('x-forwarded-') ||
    k.startsWith('cf-') ||
    k.startsWith('tailscale-') ||
    k.startsWith('x-hc-')
  )
}

export function filterNativeRequestHeaders(
  headers: Record<string, string | string[] | number | undefined>,
): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [name, value] of Object.entries(headers)) {
    if (value === undefined) continue
    if (isNativeRequestHeaderDropped(name)) continue
    out[name.toLowerCase()] = Array.isArray(value) ? value.join(', ') : String(value)
  }
  return out
}

/** 用供应商自己的 Key 按其协议重签请求头，并补平台自己的 UA。 */
export function signNativeRequestHeaders(
  headers: Record<string, string>,
  apiKey: string,
  protocol: MagpieNativeProtocol,
): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [name, value] of Object.entries(headers)) {
    const k = name.toLowerCase()
    if (k === 'authorization' || k === 'x-api-key' || k === 'api-key' || k === 'x-goog-api-key') {
      continue
    }
    out[k] = value
  }
  if (protocol === 'anthropic') out['x-api-key'] = apiKey
  else if (protocol === 'gemini') out['x-goog-api-key'] = apiKey
  else out.authorization = `Bearer ${apiKey}`
  out['user-agent'] = 'ihui-ai-magpie-native/1.0'
  return out
}

const NATIVE_RESPONSE_DROPPED_HEADERS = new Set([
  'connection',
  'keep-alive',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'proxy-authenticate',
  'set-cookie',
  'alt-svc',
  'strict-transport-security',
  // fetch 已自动解压，再带这两个头会让客户端二次解码或长度不符
  'content-encoding',
  'content-length',
])

export function isNativeResponseHeaderDropped(name: string): boolean {
  return NATIVE_RESPONSE_DROPPED_HEADERS.has(name.toLowerCase())
}

/** 仅当请求体是 JSON 对象时取其中的 model 字段，用于停用模型判定与用量归因。 */
export function extractNativeModelFromBody(body: Buffer | undefined | null): string | null {
  if (!body || body.length === 0 || body.length > MAGPIE_NATIVE_BODY_LIMIT) return null
  const text = body.toString('utf8').trim()
  if (!text.startsWith('{')) return null
  try {
    const parsed: unknown = JSON.parse(text)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    const model = (parsed as Record<string, unknown>).model
    return typeof model === 'string' && model.trim() ? model.trim() : null
  } catch {
    return null
  }
}

export interface NativeUsage {
  input: number
  output: number
  total: number
  cacheRead: number
  cacheWrite: number
  reasoning: number
}

const ZERO_USAGE: NativeUsage = {
  input: 0,
  output: 0,
  total: 0,
  cacheRead: 0,
  cacheWrite: 0,
  reasoning: 0,
}

const INT32_MAX = 2_000_000_000

function usageNumber(value: unknown): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.min(Math.floor(n), INT32_MAX)
}

function recordOf(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

const USAGE_KEYS = new Set([
  'prompt_tokens',
  'completion_tokens',
  'total_tokens',
  'input_tokens',
  'output_tokens',
  'promptTokenCount',
  'candidatesTokenCount',
  'totalTokenCount',
  'prompt_token_count',
  'candidates_token_count',
  'total_token_count',
  'inputTokenCount',
  'outputTokenCount',
  'cache_read_input_tokens',
  'cache_creation_input_tokens',
  'cachedContentTokenCount',
  'cached_tokens',
  'reasoning_tokens',
  'thoughtsTokenCount',
])

const USAGE_DETAIL_KEYS = new Set([
  'input_tokens_details',
  'prompt_tokens_details',
  'output_tokens_details',
  'completion_tokens_details',
])

function usageFieldsOf(obj: Record<string, unknown>): NativeUsage | null {
  const hasFields =
    Object.keys(obj).some((k) => USAGE_KEYS.has(k) || USAGE_DETAIL_KEYS.has(k)) ||
    recordOf(obj.usage) !== null ||
    recordOf(obj.usageMetadata) !== null ||
    recordOf(obj.usage_metadata) !== null
  if (!hasFields) return null
  const inputDetails =
    recordOf(obj.input_tokens_details) ?? recordOf(obj.prompt_tokens_details) ?? {}
  const outputDetails =
    recordOf(obj.output_tokens_details) ?? recordOf(obj.completion_tokens_details) ?? {}
  const input =
    usageNumber(obj.prompt_tokens) ||
    usageNumber(obj.input_tokens) ||
    usageNumber(obj.promptTokenCount) ||
    usageNumber(obj.prompt_token_count) ||
    usageNumber(obj.inputTokenCount)
  const output =
    usageNumber(obj.completion_tokens) ||
    usageNumber(obj.output_tokens) ||
    usageNumber(obj.candidatesTokenCount) ||
    usageNumber(obj.candidates_token_count) ||
    usageNumber(obj.outputTokenCount)
  const cacheRead =
    usageNumber(obj.cache_read_input_tokens) ||
    usageNumber(obj.cachedContentTokenCount) ||
    usageNumber(obj.cached_tokens) ||
    usageNumber(inputDetails.cached_tokens)
  const cacheWrite =
    usageNumber(obj.cache_creation_input_tokens) || usageNumber(obj.cacheWriteInputTokens)
  const reasoning =
    usageNumber(obj.reasoning_tokens) ||
    usageNumber(outputDetails.reasoning_tokens) ||
    usageNumber(obj.thoughtsTokenCount)
  const total =
    usageNumber(obj.total_tokens) ||
    usageNumber(obj.totalTokenCount) ||
    usageNumber(obj.total_token_count) ||
    input + output
  if (!input && !output && !total && !cacheRead && !cacheWrite && !reasoning) return null
  return { input, output, total, cacheRead, cacheWrite, reasoning }
}

function collectUsage(value: unknown, out: NativeUsage[], depth = 0): void {
  if (depth > 8 || value == null) return
  if (Array.isArray(value)) {
    for (const item of value) collectUsage(item, out, depth + 1)
    return
  }
  const obj = recordOf(value)
  if (!obj) return
  const fields = usageFieldsOf(obj)
  if (fields) out.push(fields)
  for (const [key, child] of Object.entries(obj)) {
    if (
      key === 'usage' ||
      key === 'usageMetadata' ||
      key === 'usage_metadata' ||
      key === 'token_usage'
    ) {
      const usageObj = recordOf(child)
      if (usageObj) {
        const nested = usageFieldsOf(usageObj)
        if (nested) out.push(nested)
      }
    }
    if (child && typeof child === 'object') collectUsage(child, out, depth + 1)
  }
}

function mergeNativeUsage(usages: NativeUsage[]): NativeUsage {
  if (usages.length === 0) return { ...ZERO_USAGE }
  const merged = { ...ZERO_USAGE }
  for (const u of usages) {
    merged.input = Math.max(merged.input, u.input)
    merged.output = Math.max(merged.output, u.output)
    merged.total = Math.max(merged.total, u.total)
    merged.cacheRead = Math.max(merged.cacheRead, u.cacheRead)
    merged.cacheWrite = Math.max(merged.cacheWrite, u.cacheWrite)
    merged.reasoning = Math.max(merged.reasoning, u.reasoning)
  }
  if (merged.total === 0) merged.total = merged.input + merged.output
  merged.total = Math.max(merged.total, merged.input + merged.output)
  return merged
}

function usageFromJsonValue(value: unknown): NativeUsage {
  const out: NativeUsage[] = []
  collectUsage(value, out)
  return mergeNativeUsage(out)
}

/** 从供应商响应（JSON 或 SSE）里提取 token 用量；识别 OpenAI / Anthropic / Gemini / Ark 字段。 */
export function extractNativeUsage(contentType: string, body: Buffer): NativeUsage {
  if (!body || body.length === 0) return { ...ZERO_USAGE }
  const ct = (contentType || '').toLowerCase()
  const text = body.toString('utf8')
  if (ct.includes('text/event-stream')) {
    const usages: NativeUsage[] = []
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data:')) continue
      const raw = trimmed.slice(5).trim()
      if (!raw || raw === '[DONE]') continue
      try {
        const parsed: unknown = JSON.parse(raw)
        const u = usageFieldsOf(parsed as Record<string, unknown>)
        if (u) usages.push(u)
        if (recordOf(parsed)) collectUsage(parsed, usages)
      } catch {
        // 非 JSON 的 SSE 片段忽略
      }
    }
    return mergeNativeUsage(usages)
  }
  try {
    return usageFromJsonValue(JSON.parse(text))
  } catch {
    return { ...ZERO_USAGE }
  }
}

/** 流式响应边转发边收集尾部字节，供流结束后提取用量（内存有上限）。 */
export class NativeUsageCapture {
  private chunks: Buffer[] = []
  private size = 0
  private readonly maxBytes: number

  constructor(maxBytes = 4 * 1024 * 1024) {
    this.maxBytes = maxBytes
  }

  push(chunk: Buffer): void {
    if (chunk.length === 0) return
    if (chunk.length >= this.maxBytes) {
      this.chunks = [Buffer.from(chunk.subarray(chunk.length - this.maxBytes))]
      this.size = this.maxBytes
      return
    }
    this.chunks.push(chunk)
    this.size += chunk.length
    while (this.size > this.maxBytes && this.chunks.length > 1) {
      const dropped = this.chunks.shift()
      this.size -= dropped?.length ?? 0
    }
  }

  snapshot(): Buffer {
    return Buffer.concat(this.chunks)
  }
}

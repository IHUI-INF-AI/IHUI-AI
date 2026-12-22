// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * Magpie 原生接口透传（2026-12-22 第 262 批，对标 Magpie `/v1/magpie/native/<provider>/<path>`）。
 *
 * 把调用方的请求按原方法、原路径、原查询串、原请求体送到供应商自己的主机，
 * 用平台保存的该供应商 API Key 重新签名，响应原样流式返回。
 * 只做“网关自己的事”：路径合法性、鉴权头剥离与重签、Ark 短路径兼容、用量提取与调用流水。
 */
import { PlaceholderStreamUnmasker, type PrivacyMaskSession } from './relay-privacy-mask.js'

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

/** 解析原生透传的 JSON 请求体；屏蔽开启时非 JSON 体必须被拒绝（上游语义）。 */
export function parseNativeJsonBody(
  body: Buffer | undefined,
): { ok: true; value: unknown } | { ok: false } {
  if (!body || body.length === 0) return { ok: true, value: undefined }
  try {
    return { ok: true, value: JSON.parse(body.toString('utf8')) }
  } catch {
    return { ok: false }
  }
}

/** 把隐私掩码后的值编码回供应商可接收的 JSON 字节（等价于原 JSON，仅字符串内容替成占位符）。 */
export function encodeNativeJsonBody(value: unknown): Buffer {
  return Buffer.from(JSON.stringify(value), 'utf8')
}

type StreamKeyKind =
  | 'oa:content'
  | 'oa:reasoning_content'
  | 'oa:reasoning'
  | 'oa:tool'
  | 'an:text'
  | 'an:thinking'
  | 'an:tool'
  | 'gm:text'

interface StreamerEntry {
  kind: StreamKeyKind
  index: number
  subIndex?: number
  unmasker: PlaceholderStreamUnmasker
}

/**
 * 原生透传流式响应的隐私占位符还原器：按 OpenAI / Anthropic / Gemini 的 SSE 增量字段
 * 各维护一个 PlaceholderStreamUnmasker，允许占位符跨多个 SSE 事件被逐字吐回；
 * 其他字符串字段按整串 unmaskText 兜底。流收尾时把被扣留的占位符尾巴按同协议事件吐出。
 */
export class NativeSsePrivacyUnmasker {
  private readonly entries = new Map<string, StreamerEntry>()
  private pending = ''

  constructor(
    private readonly session: PrivacyMaskSession,
    private readonly protocol: MagpieNativeProtocol,
  ) {}

  private streamer(kind: StreamKeyKind, index: number, subIndex = 0): PlaceholderStreamUnmasker {
    const key = `${kind}:${index}:${subIndex}`
    let entry = this.entries.get(key)
    if (!entry) {
      entry = {
        kind,
        index,
        ...(subIndex ? { subIndex } : {}),
        unmasker: new PlaceholderStreamUnmasker((ph) => this.session.lookupPlaceholder(ph)),
      }
      this.entries.set(key, entry)
    }
    return entry.unmasker
  }

  private processOpenAi(root: Record<string, unknown>): void {
    const choices = root['choices']
    if (!Array.isArray(choices)) return
    for (let i = 0; i < choices.length; i += 1) {
      const c = choices[i]
      if (!c || typeof c !== 'object') continue
      const delta = (c as Record<string, unknown>)['delta']
      if (!delta || typeof delta !== 'object') continue
      const d = delta as Record<string, unknown>
      if (typeof d['content'] === 'string' && d['content'].length > 0) {
        d['content'] = this.streamer('oa:content', i).push(d['content'])
      }
      for (const key of ['reasoning_content', 'reasoning'] as const) {
        if (typeof d[key] === 'string' && (d[key] as string).length > 0) {
          const kind = key === 'reasoning' ? 'oa:reasoning' : 'oa:reasoning_content'
          d[key] = this.streamer(kind, i).push(d[key] as string)
        }
      }
      const tcs = d['tool_calls']
      if (Array.isArray(tcs)) {
        for (let j = 0; j < tcs.length; j += 1) {
          const tc = tcs[j]
          if (!tc || typeof tc !== 'object') continue
          const fn = (tc as Record<string, unknown>)['function']
          if (!fn || typeof fn !== 'object') continue
          const f = fn as Record<string, unknown>
          if (typeof f['arguments'] !== 'string' || f['arguments'].length === 0) continue
          const toolIndex =
            typeof (tc as Record<string, unknown>)['index'] === 'number'
              ? ((tc as Record<string, unknown>)['index'] as number)
              : j
          f['arguments'] = this.streamer('oa:tool', i, toolIndex).push(f['arguments'])
        }
      }
    }
  }

  private processAnthropic(root: Record<string, unknown>): void {
    if (root['type'] !== 'content_block_delta') return
    const delta = root['delta']
    if (!delta || typeof delta !== 'object') return
    const d = delta as Record<string, unknown>
    const idx = typeof root['index'] === 'number' ? root['index'] : 0
    if (typeof d['text'] === 'string' && d['text'].length > 0) {
      d['text'] = this.streamer('an:text', idx).push(d['text'])
    }
    if (typeof d['thinking'] === 'string' && d['thinking'].length > 0) {
      d['thinking'] = this.streamer('an:thinking', idx).push(d['thinking'])
    }
    if (typeof d['partial_json'] === 'string' && d['partial_json'].length > 0) {
      d['partial_json'] = this.streamer('an:tool', idx).push(d['partial_json'])
    }
  }

  private processGemini(root: Record<string, unknown>): void {
    const candidates = root['candidates']
    if (!Array.isArray(candidates)) return
    for (let i = 0; i < candidates.length; i += 1) {
      const c = candidates[i]
      if (!c || typeof c !== 'object') continue
      const content = (c as Record<string, unknown>)['content']
      if (!content || typeof content !== 'object') continue
      const parts = (content as Record<string, unknown>)['parts']
      if (!Array.isArray(parts)) continue
      for (let j = 0; j < parts.length; j += 1) {
        const p = parts[j]
        if (!p || typeof p !== 'object') continue
        const pr = p as Record<string, unknown>
        if (typeof pr['text'] === 'string' && pr['text'].length > 0) {
          pr['text'] = this.streamer('gm:text', i, j).push(pr['text'])
        }
      }
    }
  }

  private processLine(line: string): string {
    const stripped = line.replace(/\r?\n+$/, '')
    const ending = line.slice(stripped.length)
    if (!stripped.startsWith('data:')) return this.session.unmaskText(line)
    const payload = stripped.slice(5).trim()
    if (!payload || payload === '[DONE]') return line
    let parsed: unknown
    try {
      parsed = JSON.parse(payload)
    } catch {
      return this.session.unmaskText(line)
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return this.session.unmaskText(line)
    }
    const root = parsed as Record<string, unknown>
    // 先按整串兜底还原非流式字段（如错误消息/echo 字段），再处理增量字段。
    if (typeof root['error'] === 'object' && root['error'])
      root['error'] = this.session.unmaskValue(root['error'])
    if (this.protocol === 'openai') this.processOpenAi(root)
    else if (this.protocol === 'anthropic') this.processAnthropic(root)
    else this.processGemini(root)
    return `data: ${JSON.stringify(root)}${ending || '\n'}`
  }

  push(text: string): string {
    if (!text) return ''
    this.pending += text
    let out = ''
    for (;;) {
      const nl = this.pending.indexOf('\n')
      if (nl === -1) break
      const line = this.pending.slice(0, nl + 1)
      this.pending = this.pending.slice(nl + 1)
      out += this.processLine(line)
    }
    return out
  }

  private flushLineForEntry(entry: StreamerEntry, rest: string): string {
    const data = JSON.stringify(rest)
    if (entry.kind === 'oa:content') {
      return `data: {"choices":[{"index":${entry.index},"delta":{"content":${data}}}]}\n\n`
    }
    if (entry.kind === 'oa:reasoning_content' || entry.kind === 'oa:reasoning') {
      return `data: {"choices":[{"index":${entry.index},"delta":{"${entry.kind === 'oa:reasoning' ? 'reasoning' : 'reasoning_content'}":${data}}}]}\n\n`
    }
    if (entry.kind === 'oa:tool') {
      return `data: {"choices":[{"index":${entry.index},"delta":{"tool_calls":[{"index":${entry.subIndex ?? 0},"function":{"arguments":${data}}}]}}]}\n\n`
    }
    if (entry.kind === 'an:text') {
      return `data: {"type":"content_block_delta","index":${entry.index},"delta":{"type":"text_delta","text":${data}}}\n\n`
    }
    if (entry.kind === 'an:thinking') {
      return `data: {"type":"content_block_delta","index":${entry.index},"delta":{"type":"thinking_delta","thinking":${data}}}\n\n`
    }
    if (entry.kind === 'an:tool') {
      return `data: {"type":"content_block_delta","index":${entry.index},"delta":{"type":"input_json_delta","partial_json":${data}}}\n\n`
    }
    return `data: {"candidates":[{"content":{"parts":[{"text":${data}}],"role":"model"}}]}\n\n`
  }

  flush(): string {
    let out = this.pending ? this.processLine(this.pending) : ''
    this.pending = ''
    for (const entry of this.entries.values()) {
      const rest = entry.unmasker.flush()
      if (rest) out += this.flushLineForEntry(entry, rest)
    }
    return out
  }
}

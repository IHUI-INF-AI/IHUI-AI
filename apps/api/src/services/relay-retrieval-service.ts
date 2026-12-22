/**
 * 检索端点统一转发服务（2026-12-21，对标 Magpie 的 /v1/embeddings 与 /v1/rerank）。
 *
 * 职责：
 * - 识别模型属于 embedding / rerank，拒绝把两类模型混用到另一条路由，或把对话模型塞进检索路由。
 * - 解析 provider/model（如 voyage/rerank-3）与裸 model id（如 BAAI/bge-m3）。
 * - 走统一 forwardToChannel（渠道候选 failover、熔断、路由组、插件中间件），不走账号池。
 * - 把厂商响应原样交还，按厂商 usage 提取 token；缺失时按输入文本兜底估算。
 */
import { estimateTextTokens } from '../utils/token-estimate.js'
import { forwardToChannel, type UpstreamForwardRequest } from './relay-upstream-forwarder.js'
import type { RelayMiddlewareCaller } from './relay-plugin-middleware.js'
import { detectDecisionModel } from './relay-decision-models.js'

type RetrievalKind = 'embedding' | 'rerank'
export type ModelsKindFilter = 'chat' | 'embedding' | 'rerank' | 'retrieval' | 'decision' | 'all'

/** /v1/models?kind= 的目录过滤口径（默认 chat 目录不出现检索/决策模型）。 */
export function modelMatchesKindFilter(id: string, kindFilter: ModelsKindFilter): boolean {
  const decision = detectDecisionModel(id)
  const kind = decision ? null : detectRetrievalKind(id)
  if (kindFilter === 'decision') return decision
  if (kindFilter === 'embedding') return kind === 'embedding'
  if (kindFilter === 'rerank') return kind === 'rerank'
  if (kindFilter === 'retrieval') return kind !== null
  if (kindFilter === 'chat') return kind === null && !decision
  return true
}

interface RetrievalGatewayInput {
  kind: RetrievalKind
  model: string
  body: Record<string, unknown>
  userId?: string
  apiKeyId?: string
  paidConsentToken?: string
  caller?: RelayMiddlewareCaller
  signal?: AbortSignal
}

type RetrievalGatewayResult =
  | {
      ok: true
      response: Response
      providerCode?: string
      channelGroup?: string
      upstreamModel?: string
      keyPoolId?: string
      latencyMs?: number
    }
  | { ok: false; notFound: true; invalid?: boolean; message: string }
  | {
      ok: false
      notFound?: false
      status: number
      code: number
      message: string
      retryAfter?: string
      upstreamStatus?: number
      upstreamError?: string
      errorCode?: string
      providerCode?: string
      modelId?: string
    }

interface RetrievalUsage {
  promptTokens: number
  completionTokens: 0
  totalTokens: number
}

const RERANK_HINT =
  /rerank|re[-_ ]?rank|cross[-_ ]?encoder|bge-reranker|jina-reranker|voyage[-_/]rerank/i
// 嵌入模型命名面：OpenAI text-embedding-*、BGE、E5、GTE、Voyage、Jina、Nomic、Arctic、CLIP 等。
const EMBEDDING_HINT =
  /embed|(?:^|[\/_-])bge(?:$|[\/_-])|(?:^|[\/_-])e5(?:$|[\/_-])|(?:^|[\/_-])gte(?:$|[\/_-])|(?:^|[\/])voyage[-_/]|nomic|(?:^|[\/_-])clip(?:$|[\/_-])/i
// 明确是对话模型、却被问到检索路由上的主流命名面（自定义陌生名不在此列，交给渠道表定）。
const CHAT_HINT =
  /(?:^|[\/])(?:gpt-|claude|gemini|gemma|deepseek|qwen|llama|mixtral|mistral|glm|kimi|moonshot|doubao|ernie|hunyuan|grok|command|chatglm|phi-|sonar-|o[134]-)/i

function splitModelName(model: string): { full: string; bare: string; providerPrefix?: string } {
  const full = model.trim()
  const slash = full.indexOf('/')
  if (slash <= 0) return { full, bare: full }
  return {
    full,
    bare: full.slice(full.lastIndexOf('/') + 1),
    providerPrefix: full.slice(0, slash),
  }
}

function envModelList(name: string): string[] {
  const raw = process.env[name]
  if (!raw) return []
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
}

/** 识别检索模型类型；无法判断返回 null（由渠道表是否存在候选决定）。 */
export function detectRetrievalKind(model: string): RetrievalKind | null {
  const { full, bare } = splitModelName(model)
  const lowerFull = full.toLowerCase()
  const lowerBare = bare.toLowerCase()
  const overridesRerank = envModelList('RELAY_RETRIEVAL_RERANK_MODELS')
  const overridesEmbedding = envModelList('RELAY_RETRIEVAL_EMBEDDING_MODELS')
  if (overridesRerank.includes(lowerFull) || overridesRerank.includes(lowerBare)) return 'rerank'
  if (overridesEmbedding.includes(lowerFull) || overridesEmbedding.includes(lowerBare))
    return 'embedding'
  if (RERANK_HINT.test(lowerFull)) return 'rerank'
  if (EMBEDDING_HINT.test(lowerFull)) return 'embedding'
  return null
}

function looksLikeChatModel(model: string): boolean {
  return CHAT_HINT.test(model.trim())
}

/** 校验模型与端点是否匹配；返回中文拒绝原因，null = 可继续（可能由后续渠道表判定 404）。 */
export function validateRetrievalModel(kind: RetrievalKind, model: string): string | null {
  const detected = detectRetrievalKind(model)
  if (detected === kind) return null
  if (detected && detected !== kind) {
    const expected = kind === 'embedding' ? '嵌入（embedding）' : '重排（rerank）'
    const actual = detected === 'embedding' ? '嵌入（embedding）' : '重排（rerank）'
    return `模型 ${model} 是${actual}模型，不能用于${expected}接口`
  }
  if (looksLikeChatModel(model)) {
    const expected = kind === 'embedding' ? '嵌入（embedding）' : '重排（rerank）'
    return `模型 ${model} 不是${expected}模型`
  }
  return null
}

/** 调用统一网关转发检索请求；无渠道返回 notFound，上游失败返回可映射的状态与原文。 */
export async function forwardRetrievalViaGateway(
  input: RetrievalGatewayInput,
): Promise<RetrievalGatewayResult> {
  const invalid = validateRetrievalModel(input.kind, input.model)
  if (invalid) return { ok: false, notFound: true, invalid: true, message: invalid }

  const { providerPrefix } = splitModelName(input.model)
  const hint =
    providerPrefix && !/^(group|auto|pi)$/i.test(providerPrefix) ? providerPrefix : undefined
  const endpoint = input.kind === 'embedding' ? 'embeddings' : 'rerank'
  const req: UpstreamForwardRequest = {
    model: input.model,
    endpoint,
    stream: false,
    bodyOverride: { ...input.body },
    ...(input.userId ? { userId: input.userId } : {}),
    ...(input.apiKeyId ? { affinityKey: input.apiKeyId } : {}),
    ...(input.paidConsentToken ? { paidConsentToken: input.paidConsentToken } : {}),
    ...(hint ? { providerCodeHint: hint } : {}),
    ...(input.caller ? { caller: input.caller } : {}),
    ...(input.signal ? { signal: input.signal } : {}),
  }

  let result: Awaited<ReturnType<typeof forwardToChannel>>
  try {
    result = await forwardToChannel(req)
  } catch (err) {
    return {
      ok: false,
      status: 503,
      code: 503,
      message: `检索网关暂不可用：${err instanceof Error ? err.message : String(err)}`,
    }
  }
  if (result === null) {
    return {
      ok: false,
      notFound: true,
      message: `模型 ${input.model} 未配置可用的${input.kind === 'embedding' ? '嵌入' : '重排'}渠道`,
    }
  }
  if (result.ok) {
    return {
      ok: true,
      response: result.response,
      providerCode: result.channel.providerCode,
      channelGroup: result.channel.groupName,
      upstreamModel: result.channel.upstreamModel,
      keyPoolId: result.channel.keyPoolId,
      latencyMs: result.latencyMs,
    }
  }

  const up = result.lastHttpStatus
  if (result.errorCode === 'PAID_CHANNEL_NOT_AUTHORIZED') {
    return {
      ok: false,
      status: 403,
      code: 403,
      message: result.reason,
      errorCode: result.errorCode,
      ...(result.providerCode ? { providerCode: result.providerCode } : {}),
      modelId: result.modelId || input.model,
      ...(up ? { upstreamStatus: up } : {}),
    }
  }
  const status =
    up === 429 ? 429 : up && up >= 400 && up < 500 && up !== 401 && up !== 403 ? up : 502
  return {
    ok: false,
    status,
    code: status,
    message:
      result.upstreamError ||
      `上游${input.kind === 'embedding' ? '嵌入' : '重排'}调用失败：${result.reason}`,
    ...(result.retryAfter ? { retryAfter: result.retryAfter } : {}),
    ...(up ? { upstreamStatus: up } : {}),
    ...(result.upstreamError ? { upstreamError: result.upstreamError } : {}),
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function firstPositive(values: unknown[]): number | null {
  for (const value of values) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      return Math.floor(value)
    }
  }
  return null
}

/** 把上游拒绝原文解析成可原样透传的 JSON 对象；非 JSON/数组/标量返回 null（调用方退回中文错误壳）。 */
export function parseUpstreamErrorBody(upstreamError?: string): Record<string, unknown> | null {
  if (!upstreamError) return null
  const trimmed = upstreamError.trim()
  if (!trimmed.startsWith('{')) return null
  try {
    const parsed = JSON.parse(trimmed) as unknown
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

/** 读取厂商响应原文并解析 JSON；解析失败返回中文原因。 */
export async function readRetrievalResponse(
  response: Response,
): Promise<{ ok: true; text: string; json: unknown } | { ok: false; message: string }> {
  const text = await response.text().catch(() => '')
  if (!text.trim()) return { ok: false, message: '上游检索响应为空' }
  try {
    return { ok: true, text, json: JSON.parse(text) as unknown }
  } catch {
    return { ok: false, message: '上游检索响应不是合法 JSON' }
  }
}

/** 从厂商响应 usage/meta 提取 token；缺失时按请求输入估算（CJK 1 字=1 token）。 */
export function extractRetrievalUsage(
  kind: RetrievalKind,
  responseJson: unknown,
  requestBody: Record<string, unknown>,
): RetrievalUsage {
  const root = asRecord(responseJson)
  const usage = asRecord(root?.['usage'])
  const meta = asRecord(root?.['meta'])
  const metaTokens = asRecord(meta?.['tokens'])
  const billed = asRecord(meta?.['billed_units'])
  // Magpie 口径：计费 token 以厂商 usage.total_tokens 为准；没有 total 时再退回输入/计费单位。
  const total = firstPositive([usage?.['total_tokens'], billed?.['total_tokens']])
  if (total !== null) {
    return { promptTokens: total, completionTokens: 0, totalTokens: total }
  }
  const input = firstPositive([
    usage?.['prompt_tokens'],
    usage?.['input_tokens'],
    metaTokens?.['input'],
    billed?.['input'],
    billed?.['input_tokens'],
  ])
  if (input !== null) {
    return { promptTokens: input, completionTokens: 0, totalTokens: input }
  }

  if (kind === 'rerank') {
    const query = typeof requestBody['query'] === 'string' ? requestBody['query'] : ''
    const docs = Array.isArray(requestBody['documents']) ? requestBody['documents'] : []
    const docText = docs
      .map((d) => {
        if (typeof d === 'string') return d
        const rec = asRecord(d)
        return typeof rec?.['text'] === 'string' ? rec['text'] : ''
      })
      .join('\n')
    const estimated = Math.max(1, estimateTextTokens(`${query}\n${docText}`))
    return { promptTokens: estimated, completionTokens: 0, totalTokens: estimated }
  }

  const rawInput = requestBody['input']
  const inputText = Array.isArray(rawInput)
    ? rawInput.map((item) => (typeof item === 'string' ? item : JSON.stringify(item))).join('\n')
    : typeof rawInput === 'string'
      ? rawInput
      : JSON.stringify(rawInput ?? '')
  const estimated = Math.max(1, estimateTextTokens(inputText))
  return { promptTokens: estimated, completionTokens: 0, totalTokens: estimated }
}
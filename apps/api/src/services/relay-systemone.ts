// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie System One 决策接口（2026-12-22 第 178 批，补齐 `/v1/systemone` 与 `/v1/decisions`）。
 *
 * 决策模型在厂商侧使用独立的 System One / Decisions 地址：Provider 可单独配置
 * `systemOneUrl`（结尾是 `/systemone` 或 `/decisions` 原样使用，否则自动补 `/systemone`）；
 * 未配置时从 Provider 的对话接口地址推导（去掉末尾 `/v1` 或直接补 `/systemone`）。
 * 请求体保留调用方的 state / questions / images / audio，仅把 model 换成上游真实模型名。
 */
import { safeFetch } from '../utils/ssrf-guard.js'

export class SystemOneError extends Error {
  statusCode: number
  code: string
  constructor(message: string, statusCode: number, code: string) {
    super(message)
    this.name = 'SystemOneError'
    this.statusCode = statusCode
    this.code = code
  }
}

export interface SystemOneCallOptions {
  url: string
  apiKey: string
  body: Record<string, unknown>
  timeoutMs?: number
  fetcher?: typeof safeFetch
  maxBytes?: number
}

const MAX_RESPONSE_BYTES = 4 * 1024 * 1024

/** 把 Provider 配置的 System One 地址/对话地址规范成最终请求地址。 */
export function resolveSystemOneUrl(systemOneUrl: string | null | undefined, baseUrl = ''): string {
  const explicit = typeof systemOneUrl === 'string' ? systemOneUrl.trim() : ''
  if (explicit) {
    const cleaned = explicit.replace(/\/+$/, '')
    if (/\/systemone$/i.test(cleaned) || /\/decisions$/i.test(cleaned)) return cleaned
    return `${cleaned}/systemone`
  }
  const base = baseUrl.trim().replace(/\/+$/, '')
  if (!base)
    throw new SystemOneError('Provider 未配置 System One 地址', 400, 'systemone_not_configured')
  if (/\/systemone$/i.test(base) || /\/decisions$/i.test(base)) return base
  // Magpie 口径：不是 /systemone 或 /decisions 结尾的地址一律直接追加 /systemone；
  // 不能剥掉 /v1（百炼 /compatible-mode/v1/systemone 就带 /v1）。
  return `${base}/systemone`
}

/** 校验并克隆请求体：必须指定模型，state/questions 至少有一个对象；不改调用方原对象。 */
export function buildSystemOnePayload(
  raw: unknown,
  upstreamModel: string,
): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new SystemOneError('System One 请求体必须是 JSON 对象', 400, 'invalid_systemone_request')
  }
  const body = { ...(raw as Record<string, unknown>) }
  const model = typeof body.model === 'string' ? body.model.trim() : ''
  if (!model) throw new SystemOneError('缺少 model', 400, 'model_required')
  const hasState = body.state !== undefined && body.state !== null
  const hasQuestions = body.questions !== undefined && body.questions !== null
  if (!hasState && !hasQuestions) {
    throw new SystemOneError('缺少 state 或 questions', 400, 'invalid_systemone_request')
  }
  if (
    body.questions !== undefined &&
    (typeof body.questions !== 'object' || Array.isArray(body.questions))
  ) {
    throw new SystemOneError('questions 必须是对象映射', 400, 'invalid_systemone_request')
  }
  body.model = upstreamModel.trim() || model
  return body
}

/** 构造发往厂商的头；火山方舟 System One 需要额外 beta 头（与参考行为一致）。 */
export function systemOneHeaders(url: string, apiKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    authorization: `Bearer ${apiKey}`,
    'content-type': 'application/json',
    accept: 'application/json',
  }
  try {
    const host = new URL(url).hostname.toLowerCase()
    if (host === 'ark.cn-beijing.volces.com') headers['ark-beta-systemone-api'] = 'true'
  } catch {
    // URL 合法性由上游安全校验负责，这里只做可选头判断。
  }
  return headers
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

/** 请求体是 System One 原生形状：`state` + `questions` 对象映射。 */
export function isSystemOneShapeRequest(raw: unknown): boolean {
  return (
    isPlainObject(raw) &&
    raw.state !== undefined &&
    raw.state !== null &&
    isPlainObject(raw.questions)
  )
}

/** 请求体是 OpenAI Decisions 形状：`input` + `questions` 数组。 */
export function isOpenAIDecisionsShapeRequest(raw: unknown): boolean {
  return (
    isPlainObject(raw) &&
    raw.input !== undefined &&
    raw.input !== null &&
    Array.isArray(raw.questions)
  )
}

const UNSUPPORTED_DECISIONS_FIELDS = new Set([
  'tool_calls',
  'tool_call',
  'function_call',
  'tool_call_id',
  'reasoning',
  'reasoning_content',
])

function findUnsupportedDecisionsField(value: unknown, fieldPath = ''): string | null {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const hit = findUnsupportedDecisionsField(value[i], `${fieldPath}[${i}]`)
      if (hit) return hit
    }
    return null
  }
  if (!isPlainObject(value)) return null
  for (const [key, child] of Object.entries(value)) {
    const path = fieldPath ? `${fieldPath}.${key}` : key
    if (UNSUPPORTED_DECISIONS_FIELDS.has(key)) return path
    const hit = findUnsupportedDecisionsField(child, path)
    if (hit) return hit
  }
  return null
}

function normalizeDecisionsInput(input: unknown): unknown {
  const unsupported = findUnsupportedDecisionsField(input, 'input')
  if (unsupported) {
    throw new SystemOneError(
      `Decisions 的 input 含有 System One 无法表达的内容：${unsupported}`,
      400,
      'decisions_unsupported_field',
    )
  }
  if (typeof input === 'string') return input
  if (Array.isArray(input)) return { messages: JSON.parse(JSON.stringify(input)) as unknown }
  if (isPlainObject(input) && Array.isArray(input.messages)) {
    return { messages: JSON.parse(JSON.stringify(input.messages)) as unknown }
  }
  return JSON.parse(JSON.stringify(input)) as unknown
}

function criteriaValuesOf(question: Record<string, unknown>): unknown[] {
  for (const key of ['values', 'choices', 'options', 'criteria', 'levels']) {
    const value = question[key]
    if (Array.isArray(value)) return [...value]
  }
  return []
}

function scoreNumber(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (isPlainObject(v)) {
    for (const key of ['value', 'score', 'level', 'amount']) {
      const n = v[key]
      if (typeof n === 'number' && Number.isFinite(n)) return n
    }
  }
  return null
}

function sortScoreLevels(levels: unknown[]): unknown[] {
  const allNumeric = levels.every((v) => scoreNumber(v) !== null)
  if (!allNumeric) return levels
  return levels
    .map((v, index) => ({ v, index, n: scoreNumber(v) as number }))
    .sort((a, b) => a.n - b.n || a.index - b.index)
    .map((item) => item.v)
}

export interface DecisionsQuestionMeta {
  name: string
  type: 'predicate' | 'choice' | 'score'
}

export interface DecisionsConversion {
  payload: Record<string, unknown>
  questions: DecisionsQuestionMeta[]
}

/**
 * OpenAI Decisions → System One：predicate 转 noul；choice 的候选值、score 的等级
 * 按从小到大转 criteria；input 作为 state（字符串原样，消息数组包成 `{messages}`）。
 */
export function buildDecisionsPayload(raw: unknown, upstreamModel: string): DecisionsConversion {
  if (!isPlainObject(raw)) {
    throw new SystemOneError('Decisions 请求体必须是 JSON 对象', 400, 'invalid_decisions_request')
  }
  const model = typeof raw.model === 'string' ? raw.model.trim() : ''
  if (!model) throw new SystemOneError('缺少 model', 400, 'model_required')
  if (raw.input === undefined || raw.input === null) {
    throw new SystemOneError('缺少 input', 400, 'invalid_decisions_request')
  }
  if (!Array.isArray(raw.questions) || raw.questions.length === 0) {
    throw new SystemOneError('questions 必须是非空数组', 400, 'invalid_decisions_request')
  }
  const state = normalizeDecisionsInput(raw.input)
  const systemOneQuestions: Record<string, unknown> = {}
  const questions: DecisionsQuestionMeta[] = []
  raw.questions.forEach((item, index) => {
    if (!isPlainObject(item)) {
      throw new SystemOneError(
        `第 ${index + 1} 个问题必须是 JSON 对象`,
        400,
        'invalid_decisions_request',
      )
    }
    const type = typeof item.type === 'string' ? item.type.trim().toLowerCase() : ''
    if (type !== 'predicate' && type !== 'choice' && type !== 'score') {
      throw new SystemOneError(
        `第 ${index + 1} 个问题 type 仅支持 predicate/choice/score`,
        400,
        'invalid_decisions_request',
      )
    }
    const rawName = typeof item.name === 'string' ? item.name.trim() : ''
    const name = rawName || `question_${index + 1}`
    if (systemOneQuestions[name] !== undefined) {
      throw new SystemOneError(`问题名重复：${name}`, 400, 'invalid_decisions_request')
    }
    const instructions =
      typeof item.instructions === 'string'
        ? item.instructions
        : typeof item.prompt === 'string'
          ? item.prompt
          : ''
    if (type === 'predicate') {
      systemOneQuestions[name] = {
        type: 'noul',
        ...(instructions ? { instructions } : {}),
      }
    } else if (type === 'choice') {
      const values = criteriaValuesOf(item)
      if (values.length === 0) {
        throw new SystemOneError(`choice 问题 ${name} 缺少候选值`, 400, 'invalid_decisions_request')
      }
      systemOneQuestions[name] = {
        type: 'criteria',
        criteria: values,
        ...(instructions ? { instructions } : {}),
      }
    } else {
      const levels = criteriaValuesOf(item)
      const sorted = sortScoreLevels(levels)
      if (sorted.length === 0) {
        throw new SystemOneError(
          `score 问题 ${name} 缺少评分等级`,
          400,
          'invalid_decisions_request',
        )
      }
      systemOneQuestions[name] = {
        type: 'criteria',
        criteria: sorted,
        ...(instructions ? { instructions } : {}),
      }
    }
    questions.push({ name, type })
  })
  const payload: Record<string, unknown> = {
    model: upstreamModel.trim() || model,
    state,
    questions: systemOneQuestions,
  }
  if (Array.isArray(raw.images)) payload.images = raw.images
  if (Array.isArray(raw.audio)) payload.audio = raw.audio
  return { payload, questions }
}

function decisionsInputOfState(state: unknown): unknown {
  if (
    isPlainObject(state) &&
    Array.isArray(state.messages) &&
    Object.keys(state).length === 1
  ) {
    return state.messages
  }
  return state
}

/**
 * System One 原生请求 → OpenAI Decisions 请求（对标 `/v1/systemone` 使用仅 Decisions API 提供的模型）：
 * `noul` 转 predicate，`criteria` 全数值转 score（等级升序）、其余转 choice（values），
 * `state` 转 `input`（`{messages:[...]}` 单键形态还原成消息数组），顶层 `images` 保留，`audio` 显式拒绝。
 */
export function buildSystemOneToDecisionsPayload(
  raw: unknown,
  upstreamModel: string,
): DecisionsConversion {
  if (!isPlainObject(raw)) {
    throw new SystemOneError('System One 请求体必须是 JSON 对象', 400, 'invalid_systemone_request')
  }
  const model = typeof raw.model === 'string' ? raw.model.trim() : ''
  if (!model) throw new SystemOneError('缺少 model', 400, 'model_required')
  if (raw.state === undefined || raw.state === null) {
    throw new SystemOneError('缺少 state', 400, 'invalid_systemone_request')
  }
  if (!isPlainObject(raw.questions)) {
    throw new SystemOneError('questions 必须是对象映射', 400, 'invalid_systemone_request')
  }
  if (Array.isArray(raw.audio) && raw.audio.length > 0) {
    throw new SystemOneError(
      'OpenAI Decisions API 不接受音频输入（audio）',
      400,
      'decisions_unsupported_field',
    )
  }
  const entries = Object.entries(raw.questions)
  if (entries.length === 0) {
    throw new SystemOneError('questions 不能为空', 400, 'invalid_systemone_request')
  }
  const decisions: Array<Record<string, unknown>> = []
  const questions: DecisionsQuestionMeta[] = []
  const seen = new Set<string>()
  entries.forEach(([rawName, rawQuestion], index) => {
    if (!isPlainObject(rawQuestion)) {
      throw new SystemOneError(
        `第 ${index + 1} 个问题必须是 JSON 对象`,
        400,
        'invalid_systemone_request',
      )
    }
    const name = rawName.trim() || `question_${index + 1}`
    if (seen.has(name)) {
      throw new SystemOneError(`问题名重复：${name}`, 400, 'invalid_systemone_request')
    }
    seen.add(name)
    const kind = typeof rawQuestion.type === 'string' ? rawQuestion.type.trim().toLowerCase() : ''
    const instructions =
      typeof rawQuestion.instructions === 'string' ? rawQuestion.instructions : ''
    if (kind === 'noul' || kind === 'predicate') {
      decisions.push({
        type: 'predicate',
        name,
        ...(instructions ? { instructions } : {}),
      })
      questions.push({ name, type: 'predicate' })
      return
    }
    if (kind === 'criteria' || kind === 'choice' || kind === 'score') {
      const criteria = criteriaValuesOf(rawQuestion)
      if (criteria.length === 0) {
        throw new SystemOneError(`问题 ${name} 缺少 criteria`, 400, 'invalid_systemone_request')
      }
      const isScore =
        kind === 'score' ||
        (kind === 'criteria' && criteria.every((value) => scoreNumber(value) !== null))
      if (isScore) {
        decisions.push({
          type: 'score',
          name,
          levels: sortScoreLevels(criteria),
          ...(instructions ? { instructions } : {}),
        })
        questions.push({ name, type: 'score' })
      } else {
        decisions.push({
          type: 'choice',
          name,
          values: criteria,
          ...(instructions ? { instructions } : {}),
        })
        questions.push({ name, type: 'choice' })
      }
      return
    }
    throw new SystemOneError(
      `问题 ${name} 的 type 仅支持 noul/criteria`,
      400,
      'invalid_systemone_request',
    )
  })
  const payload: Record<string, unknown> = {
    model: upstreamModel.trim() || model,
    input: decisionsInputOfState(raw.state),
    questions: decisions,
  }
  if (Array.isArray(raw.images) && raw.images.length > 0) payload.images = raw.images
  return { payload, questions }
}

/** OpenAI Decisions 回答 → System One 回答（`answers` 按问题名映射，保留 reason 与输入/输出 token）。 */
export function convertDecisionsToSystemOne(
  result: unknown,
  questions: DecisionsQuestionMeta[],
): Record<string, unknown> {
  const source = isPlainObject(result) ? result : {}
  const list = Array.isArray(source.decisions) ? source.decisions : null
  if (!list) return source
  const answers: Record<string, unknown> = {}
  list.forEach((item, index) => {
    if (!isPlainObject(item)) return
    const meta = questions.find((q) => q.name === item.name) ?? questions[index]
    const name =
      (typeof item.name === 'string' && item.name.trim()) || meta?.name || `question_${index + 1}`
    const type = typeof item.type === 'string' ? item.type : (meta?.type ?? 'predicate')
    const reason = typeof item.reason === 'string' && item.reason ? { reason: item.reason } : {}
    if (type === 'predicate') {
      answers[name] = {
        probability: decisionProbability(item.probability ?? item),
        ...reason,
      }
    } else if (type === 'choice') {
      const choice = item.choice ?? item.value ?? null
      const probabilities = isPlainObject(item.probabilities) ? item.probabilities : undefined
      answers[name] = {
        choice,
        ...(probabilities ? { probabilities } : {}),
        ...reason,
      }
    } else {
      const score = item.score ?? item.value
      answers[name] = {
        score: typeof score === 'number' && Number.isFinite(score) ? score : null,
        ...reason,
      }
    }
  })
  const out: Record<string, unknown> = { answers }
  const usage = normalizeUsage(source.usage)
  if (source.usage) out.usage = usage
  return out
}

function normalizeUsage(usage: unknown): Record<string, number> {
  const out: Record<string, number> = { input_tokens: 0, output_tokens: 0 }
  if (!isPlainObject(usage)) return out
  const pick = (...keys: string[]): number | null => {
    for (const key of keys) {
      const n = usage[key]
      if (typeof n === 'number' && Number.isFinite(n)) return n
    }
    return null
  }
  out.input_tokens = pick('input_tokens', 'prompt_tokens', 'inputTokens') ?? 0
  out.output_tokens = pick('output_tokens', 'completion_tokens', 'outputTokens') ?? 0
  return out
}

function decisionProbability(answer: unknown): number {
  if (typeof answer === 'boolean') return answer ? 1 : 0
  if (typeof answer === 'number' && Number.isFinite(answer)) return answer
  if (isPlainObject(answer)) {
    for (const key of ['probability', 'score', 'value', 'confidence']) {
      const n = answer[key]
      if (typeof n === 'number' && Number.isFinite(n)) return n
      if (typeof n === 'boolean') return n ? 1 : 0
    }
  }
  return 0
}

function decisionAnswerOf(answers: unknown, meta: DecisionsQuestionMeta, index: number): unknown {
  if (Array.isArray(answers)) {
    const byName = answers.find((item) => isPlainObject(item) && item.name === meta.name)
    return byName ?? answers[index]
  }
  if (isPlainObject(answers)) return answers[meta.name]
  return undefined
}

/** System One 回答 → OpenAI Decisions 形状，按问题原顺序输出并带输入/输出 token。 */
export function convertSystemOneToDecisions(
  result: unknown,
  questions: DecisionsQuestionMeta[],
  model: string,
): Record<string, unknown> {
  const source = isPlainObject(result) ? result : {}
  const answers = source.answers ?? source.decisions ?? source.results ?? source.outputs
  const decisions = questions.map((meta, index) => {
    const answer = decisionAnswerOf(answers, meta, index)
    const base = isPlainObject(answer) ? answer : {}
    const reason = typeof base.reason === 'string' ? base.reason : undefined
    if (meta.type === 'predicate') {
      return {
        type: 'predicate',
        name: meta.name,
        probability: decisionProbability(answer),
        ...(reason ? { reason } : {}),
      }
    }
    if (meta.type === 'choice') {
      const choice =
        base.choice ??
        base.value ??
        base.answer ??
        (typeof answer === 'string' || typeof answer === 'number' ? answer : null)
      const probabilities = isPlainObject(base.probabilities) ? base.probabilities : undefined
      return {
        type: 'choice',
        name: meta.name,
        choice,
        ...(probabilities ? { probabilities } : {}),
        ...(reason ? { reason } : {}),
      }
    }
    const scoreRaw = base.score ?? base.value ?? answer
    return {
      type: 'score',
      name: meta.name,
      score: typeof scoreRaw === 'number' && Number.isFinite(scoreRaw) ? scoreRaw : null,
      ...(reason ? { reason } : {}),
    }
  })
  return {
    object: 'decisions',
    model,
    decisions,
    usage: normalizeUsage(source.usage),
  }
}

/** OpenAI / Azure / 显式 `/decisions` 地址解析；其他 Provider 按 Magpie 口径拒绝 400。 */
export function resolveOpenAIDecisionsUrl(
  baseUrl: string,
  explicitUrl: string | null | undefined = '',
): string {
  const explicit = typeof explicitUrl === 'string' ? explicitUrl.trim().replace(/\/+$/, '') : ''
  if (explicit && /\/decisions$/i.test(explicit)) return explicit
  // Remote magpie 同时提供 /v1/systemone 与 /v1/decisions：显式 System One 地址可按兄弟路径直达。
  if (explicit && /\/systemone$/i.test(explicit)) return explicit.replace(/\/systemone$/i, '/decisions')
  const base = baseUrl.trim().replace(/\/+$/, '')
  if (!base)
    throw new SystemOneError('Provider 未配置 Decisions 地址', 400, 'decisions_not_configured')
  let parsed: URL
  try {
    parsed = new URL(base)
  } catch {
    throw new SystemOneError('Provider 地址非法', 400, 'decisions_provider_unsupported')
  }
  const host = parsed.hostname.toLowerCase()
  const isOpenAI = host === 'api.openai.com'
  const isAzure =
    host.endsWith('.openai.azure.com') || host.endsWith('.cognitiveservices.azure.com')
  if (!isOpenAI && !isAzure) {
    throw new SystemOneError(
      `该 Provider（${host}）不支持 OpenAI Decisions 直通，请改用决策模型或 OpenAI/Azure`,
      400,
      'decisions_provider_unsupported',
    )
  }
  if (/\/decisions$/i.test(base)) return base
  if (/\/v1$/i.test(base) || /\/openai\/v1$/i.test(base)) return `${base}/decisions`
  return isAzure ? `${base}/openai/v1/decisions` : `${base}/v1/decisions`
}

/** OpenAI / Azure Decisions 直通调用（保持请求体原样，仅 model 已替换）。 */
export async function callOpenAIDecisions(options: SystemOneCallOptions): Promise<unknown> {
  const { url, apiKey, body } = options
  if (!apiKey.trim())
    throw new SystemOneError('Provider 缺少可用 Key', 503, 'decisions_key_missing')
  const fetcher = options.fetcher ?? safeFetch
  const timeoutMs = options.timeoutMs ?? 30_000
  const maxBytes = options.maxBytes ?? MAX_RESPONSE_BYTES
  let res: Response
  try {
    res = await fetcher(url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiKey}`,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    throw new SystemOneError(
      `Decisions 上游请求失败：${message}`,
      502,
      'decisions_upstream_unreachable',
    )
  }
  const text = await res.text()
  if (Buffer.byteLength(text, 'utf8') > maxBytes) {
    throw new SystemOneError('Decisions 上游响应过大', 502, 'decisions_response_too_large')
  }
  if (!res.ok) {
    const snippet = text.slice(0, 300)
    throw new SystemOneError(
      `Decisions 上游返回 HTTP ${res.status}${snippet ? `：${snippet}` : ''}`,
      502,
      'decisions_upstream_failed',
    )
  }
  try {
    return JSON.parse(text)
  } catch {
    throw new SystemOneError('Decisions 上游返回了非法 JSON', 502, 'decisions_invalid_response')
  }
}

/** Provider 专属 System One 请求体适配：只收文本的决策接口把对象 state 转 JSON 字符串并拒绝音频。 */
export function adaptSystemOneBodyForUrl(
  url: string,
  body: Record<string, unknown>,
): Record<string, unknown> {
  try {
    const host = new URL(url).hostname.toLowerCase()
    const textOnly = host === 'integrate.api.nvidia.com' || host === 'api.perplexity.ai'
    if (!textOnly) return body
    if (Array.isArray(body.audio) && body.audio.length > 0) {
      throw new SystemOneError(
        '该决策模型仅支持文本，不接受音频输入（audio）',
        400,
        'systemone_audio_unsupported',
      )
    }
    if (body.state !== undefined && body.state !== null && typeof body.state === 'object') {
      return { ...body, state: JSON.stringify(body.state) }
    }
  } catch (err) {
    if (err instanceof SystemOneError) throw err
    // URL 合法性由上游安全校验负责；这里只做可选适配。
  }
  return body
}

function systemOneRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function systemOneString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function systemOneContentText(content: unknown): string {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part
        const rec = systemOneRecord(part)
        if (!rec) return ''
        return (
          systemOneString(rec.text) ||
          systemOneString(rec.content) ||
          systemOneContentText(rec.parts)
        )
      })
      .join('')
  }
  const rec = systemOneRecord(content)
  if (rec) {
    return (
      systemOneString(rec.text) || systemOneString(rec.content) || systemOneContentText(rec.parts)
    )
  }
  return ''
}

/**
 * 从各厂商非标准响应中抽取文本：OpenAI Chat（choices[].message/delta）、
 * OpenAI Responses（output_text / output[].content）、Gemini（candidates[].content.parts）、
 * Anthropic（content[].text / delta.text）与通用 text/result/response 字段。
 */
export function extractSystemOneText(raw: unknown): string {
  const root = systemOneRecord(raw)
  if (!root) return typeof raw === 'string' ? raw : ''
  if (Array.isArray(root.answers)) return ''
  const direct = systemOneString(root.output_text) || systemOneString(root.text)
  if (direct) return direct
  if (Array.isArray(root.choices) && root.choices.length > 0) {
    const choice = systemOneRecord(root.choices[0])
    if (choice) {
      const message = systemOneRecord(choice.message) ?? systemOneRecord(choice.delta)
      const text = message
        ? systemOneContentText(message.content) ||
          systemOneString(message.text) ||
          systemOneString(message.reasoning_content)
        : systemOneContentText(choice.text)
      if (text) return text
    }
  }
  if (Array.isArray(root.candidates) && root.candidates.length > 0) {
    const candidate = systemOneRecord(root.candidates[0])
    const content = candidate ? systemOneRecord(candidate.content) : null
    const parts = content && Array.isArray(content.parts) ? content.parts : []
    const text = parts
      .map((part) => systemOneString(systemOneRecord(part)?.text))
      .filter(Boolean)
      .join('')
    if (text) return text
  }
  if (Array.isArray(root.output) && root.output.length > 0) {
    const text = root.output
      .map((item) => {
        const rec = systemOneRecord(item)
        return rec ? systemOneContentText(rec.content) || systemOneString(rec.text) : ''
      })
      .filter(Boolean)
      .join('')
    if (text) return text
  }
  if (Array.isArray(root.content)) {
    const text = systemOneContentText(root.content)
    if (text) return text
  }
  const delta = systemOneRecord(root.delta)
  if (delta) {
    const text = systemOneString(delta.text) || systemOneContentText(delta.content)
    if (text) return text
  }
  return (
    systemOneString(root.result) || systemOneString(root.response) || systemOneString(root.answer)
  )
}

/** 把各厂商 usage 字段归一成 `{input_tokens, output_tokens, total_tokens}`。 */
export function normalizeSystemOneUsage(raw: unknown): Record<string, number> | undefined {
  const root = systemOneRecord(raw)
  const usage = root ? (systemOneRecord(root.usage) ?? root) : null
  if (!usage) return undefined
  const pick = (...keys: string[]): number | undefined => {
    for (const key of keys) {
      const value = usage[key]
      if (typeof value === 'number' && Number.isFinite(value)) return value
    }
    return undefined
  }
  const input = pick('prompt_tokens', 'input_tokens')
  const output = pick('completion_tokens', 'output_tokens')
  const total = pick('total_tokens')
  if (input === undefined && output === undefined && total === undefined) return undefined
  const out: Record<string, number> = {}
  if (input !== undefined) out.input_tokens = input
  if (output !== undefined) out.output_tokens = output
  if (total !== undefined) out.total_tokens = total
  return out
}

function parseJsonLoose(text: string): unknown {
  const trimmed = text.trim()
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  const candidate = fenced ? fenced[1].trim() : trimmed
  if (!candidate.startsWith('{') && !candidate.startsWith('[')) return undefined
  try {
    return JSON.parse(candidate)
  } catch {
    return undefined
  }
}

function addSystemOneMedia(
  media: Record<string, unknown>,
  key: 'images' | 'audio' | 'audio_base64' | 'b64_json',
  value: unknown,
): void {
  if (value === undefined || value === null || value === '') return
  if (key === 'audio_base64' || key === 'b64_json') {
    if (!(key in media)) media[key] = value
    return
  }
  const list: unknown[] =
    key in media ? (Array.isArray(media[key]) ? [...(media[key] as unknown[])] : [media[key]]) : []
  if (Array.isArray(value)) list.push(...value)
  else list.push(value)
  media[key] = list
}

/**
 * 从各厂商响应的媒体载体中抽取图片/音频（Gemini inlineData/fileData、OpenAI Chat message.images/audio、
 * Responses image_generation_call 与顶层媒体字段），统一成 System One 可消费的 `images` / `audio` 等字段。
 */
function collectSystemOneMedia(root: Record<string, unknown>): Record<string, unknown> {
  const media: Record<string, unknown> = {}
  for (const key of ['images', 'audio', 'audio_base64', 'b64_json'] as const) {
    if (key in root) media[key] = root[key]
  }
  if (Array.isArray(root.choices)) {
    for (const item of root.choices) {
      const choice = systemOneRecord(item)
      if (!choice) continue
      const message = systemOneRecord(choice.message) ?? systemOneRecord(choice.delta)
      if (!message) continue
      const images = message.images
      if (Array.isArray(images)) {
        for (const image of images) {
          if (typeof image === 'string') addSystemOneMedia(media, 'images', image)
          else {
            const rec = systemOneRecord(image)
            if (!rec) continue
            const urlObj = systemOneRecord(rec.image_url)
            const url =
              systemOneString(rec.image_url) ||
              systemOneString(urlObj?.url) ||
              systemOneString(rec.url) ||
              systemOneString(rec.data)
            if (url) addSystemOneMedia(media, 'images', url)
          }
        }
      } else if (typeof images === 'string') {
        addSystemOneMedia(media, 'images', images)
      }
      const audio = systemOneRecord(message.audio)
      if (audio && typeof audio.data === 'string' && audio.data) {
        const format = systemOneString(audio.format) || 'wav'
        addSystemOneMedia(media, 'audio', `data:audio/${format};base64,${audio.data}`)
      }
      if (typeof message.audio_base64 === 'string') {
        addSystemOneMedia(media, 'audio_base64', message.audio_base64)
      }
    }
  }
  if (Array.isArray(root.candidates)) {
    for (const candidateItem of root.candidates) {
      const candidate = systemOneRecord(candidateItem)
      const content = candidate ? systemOneRecord(candidate.content) : null
      const parts = content && Array.isArray(content.parts) ? content.parts : []
      for (const partItem of parts) {
        const part = systemOneRecord(partItem)
        if (!part) continue
        const inline = systemOneRecord(part.inlineData) ?? systemOneRecord(part.inline_data)
        if (inline) {
          const mime = systemOneString(inline.mimeType) || systemOneString(inline.mime_type)
          const data = systemOneString(inline.data)
          if (data) {
            const kind: 'images' | 'audio' = mime.toLowerCase().startsWith('audio/')
              ? 'audio'
              : 'images'
            const safeMime = mime || 'image/png'
            addSystemOneMedia(media, kind, `data:${safeMime};base64,${data}`)
          }
        }
        const file = systemOneRecord(part.fileData) ?? systemOneRecord(part.file_data)
        if (file) {
          const mime = systemOneString(file.mimeType) || systemOneString(file.mime_type)
          const uri = systemOneString(file.fileUri) || systemOneString(file.file_uri)
          if (uri) {
            const kind: 'images' | 'audio' = mime.toLowerCase().startsWith('audio/')
              ? 'audio'
              : 'images'
            addSystemOneMedia(media, kind, uri)
          }
        }
      }
    }
  }
  if (Array.isArray(root.output)) {
    for (const item of root.output) {
      const rec = systemOneRecord(item)
      if (!rec) continue
      if (rec.type === 'image_generation_call' && typeof rec.result === 'string' && rec.result) {
        const value = /^(?:data:|https?:\/\/)/i.test(rec.result)
          ? rec.result
          : `data:image/png;base64,${rec.result}`
        addSystemOneMedia(media, 'images', value)
      }
    }
  }
  return media
}

/**
 * 把厂商响应归一成 System One 可消费结构：已有 answers/decisions 的原样返回；
 * 文本响应若包裹了 JSON 决策对象则合并 usage 后返回；其余包装为 `{ answers: { answer } }`。
 * 图片/音频等附加字段原样保留（`images` / `audio` / `audio_base64` 等），不丢厂商媒体结果。
 */
export function normalizeSystemOneResponse(raw: unknown): unknown {
  const root = systemOneRecord(raw)
  if (!root) return raw
  if (Array.isArray(root.answers) || Array.isArray(root.decisions)) return raw
  if (root.answers && typeof root.answers === 'object') return raw
  const text = extractSystemOneText(raw).trim()
  const usage = normalizeSystemOneUsage(root)
  const media = collectSystemOneMedia(root)
  const hasMedia = Object.keys(media).length > 0
  if (text) {
    const parsed = systemOneRecord(parseJsonLoose(text))
    if (
      parsed &&
      ('answers' in parsed ||
        'decisions' in parsed ||
        'score' in parsed ||
        'probability' in parsed ||
        'choice' in parsed ||
        'label' in parsed)
    ) {
      const base = usage && !parsed.usage ? { ...parsed, usage } : parsed
      return hasMedia ? { ...base, ...media } : base
    }
  }
  if (!text && !hasMedia) return raw
  const result: Record<string, unknown> = { answers: { answer: text }, text }
  if (usage) result.usage = usage
  if (hasMedia) Object.assign(result, media)
  return result
}

/** 汇总 System One 上游 SSE 流：拼接增量文本、记录 usage，遇到完整 answers/decisions 帧优先采用。 */
export function collectSystemOneSse(text: string): unknown {
  let accumulated = ''
  let lastStructured: Record<string, unknown> | null = null
  let usage: unknown
  const media: Record<string, unknown> = {}
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('data:')) continue
    const data = trimmed.slice(5).trim()
    if (!data || data === '[DONE]') continue
    let parsed: unknown
    try {
      parsed = JSON.parse(data)
    } catch {
      continue
    }
    const rec = systemOneRecord(parsed)
    if (!rec) continue
    if (rec.usage) usage = rec.usage
    const frameMedia = collectSystemOneMedia(rec)
    for (const key of Object.keys(frameMedia)) {
      if (key === 'images' || key === 'audio') {
        addSystemOneMedia(media, key, frameMedia[key])
      } else {
        media[key] = frameMedia[key]
      }
    }
    if (rec.answers || rec.decisions) {
      lastStructured = rec
      continue
    }
    const delta = extractSystemOneText(rec)
    if (delta) accumulated += delta
  }
  const hasMedia = Object.keys(media).length > 0
  if (lastStructured) {
    const base = usage && !lastStructured.usage ? { ...lastStructured, usage } : lastStructured
    return hasMedia ? { ...base, ...media } : base
  }
  if (!accumulated && !hasMedia) {
    throw new SystemOneError('System One 上游返回了空的流式响应', 502, 'systemone_invalid_response')
  }
  const parsedObject = systemOneRecord(parseJsonLoose(accumulated))
  if (
    parsedObject &&
    ('answers' in parsedObject ||
      'decisions' in parsedObject ||
      'score' in parsedObject ||
      'probability' in parsedObject ||
      'choice' in parsedObject ||
      'label' in parsedObject)
  ) {
    const base = usage && !parsedObject.usage ? { ...parsedObject, usage } : parsedObject
    return hasMedia ? { ...base, ...media } : base
  }
  const result: Record<string, unknown> = {
    answers: { answer: accumulated },
    text: accumulated,
  }
  if (usage) result.usage = usage
  if (hasMedia) Object.assign(result, media)
  return result
}

/** 调用上游 System One / Decisions 接口，返回解析后的 JSON（响应上限 4MB；SSE 自动汇总）。 */
export async function callSystemOne(options: SystemOneCallOptions): Promise<unknown> {
  const { url, apiKey } = options
  const body = adaptSystemOneBodyForUrl(url, options.body)
  if (!apiKey.trim())
    throw new SystemOneError('Provider 缺少可用 Key', 503, 'systemone_key_missing')
  const fetcher = options.fetcher ?? safeFetch
  const timeoutMs = options.timeoutMs ?? 30_000
  const maxBytes = options.maxBytes ?? MAX_RESPONSE_BYTES
  let res: Response
  try {
    res = await fetcher(url, {
      method: 'POST',
      headers: systemOneHeaders(url, apiKey),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    throw new SystemOneError(
      `System One 上游请求失败：${message}`,
      502,
      'systemone_upstream_unreachable',
    )
  }
  const text = await res.text()
  if (Buffer.byteLength(text, 'utf8') > maxBytes) {
    throw new SystemOneError('System One 上游响应过大', 502, 'systemone_response_too_large')
  }
  if (!res.ok) {
    const snippet = text.slice(0, 300)
    throw new SystemOneError(
      `System One 上游返回 HTTP ${res.status}${snippet ? `：${snippet}` : ''}`,
      502,
      'systemone_upstream_failed',
    )
  }
  const contentType = (res.headers.get('content-type') ?? '').toLowerCase()
  if (contentType.includes('text/event-stream') || /^\s*(?:data|event):/m.test(text)) {
    return collectSystemOneSse(text)
  }
  try {
    return normalizeSystemOneResponse(JSON.parse(text))
  } catch {
    throw new SystemOneError('System One 上游返回了非法 JSON', 502, 'systemone_invalid_response')
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

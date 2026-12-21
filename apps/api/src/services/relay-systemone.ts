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
  const withoutV1 = base.replace(/\/v1$/i, '')
  return `${withoutV1}/systemone`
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

/** 调用上游 System One / Decisions 接口，返回解析后的 JSON（响应上限 4MB）。 */
export async function callSystemOne(options: SystemOneCallOptions): Promise<unknown> {
  const { url, apiKey, body } = options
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
  try {
    return JSON.parse(text)
  } catch {
    throw new SystemOneError('System One 上游返回了非法 JSON', 502, 'systemone_invalid_response')
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

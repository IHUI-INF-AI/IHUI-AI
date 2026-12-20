// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 隐私脱敏本地模型挖掘（2026-12-20，对标 Magpie Privacy Filter / AstrLink 本地模型）。
 *
 * 规则版覆盖结构化凭据/证件/号码；人名、住址、无格式密码等上下文敏感隐私交给
 * 本机部署的 OpenAI 兼容或 Ollama 模型补充挖掘。零付费、零外部云调用：
 * - RELAY_PRIVACY_LOCAL_MODEL_URL：本机模型地址（如 http://127.0.0.1:11434/api/chat
 *   或 http://127.0.0.1:8080/v1；缺省不启用）
 * - RELAY_PRIVACY_LOCAL_MODEL_NAME：模型名（缺省 privacy-filter）
 * - RELAY_PRIVACY_LOCAL_MODEL_API_KEY：可选 Bearer Key（本机模型通常不需要）
 * - RELAY_PRIVACY_LOCAL_MODEL_TIMEOUT_MS：请求超时（默认 4000ms）
 *
 * 只返回原文中真实出现的逐字片段；模型不可用/输出非法直接抛错，由调用方按
 * 隐私脱敏既有 fail-closed 口径返回 503，绝不静默放行原文。
 */

export type LocalPrivacyEntityKind = 'person' | 'address' | 'password' | 'other'

export interface PrivacyLocalEntity {
  kind: LocalPrivacyEntityKind
  text: string
}

export interface LocalPrivacyModelConfig {
  url: string
  model: string
  apiKey?: string
  timeoutMs: number
}

const SYSTEM_PROMPT = [
  '你是隐私信息抽取器。只从用户给定文本中找出正则规则容易漏掉的敏感隐私片段：',
  '人名、住址、密码、账号/工号/客户号等其它敏感实体。',
  '只输出严格 JSON，不要解释：{"entities":[{"kind":"person|address|password|other","text":"原文逐字片段"}]}。',
  'text 必须逐字出现在原文中，不要改写、不要翻译、不要编造；没有敏感实体返回 {"entities":[]}。',
].join('')

function envValue(env: Record<string, string | undefined>, key: string): string {
  return String(env[key] ?? '').trim()
}

/** 读取本地隐私模型配置；未配置 URL 返回 null（规则版照常工作）。 */
export function loadLocalPrivacyModelConfig(
  env: Record<string, string | undefined> = process.env,
): LocalPrivacyModelConfig | null {
  const rawUrl = envValue(env, 'RELAY_PRIVACY_LOCAL_MODEL_URL')
  if (!rawUrl) return null
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new Error('RELAY_PRIVACY_LOCAL_MODEL_URL 不是合法 URL')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('RELAY_PRIVACY_LOCAL_MODEL_URL 只支持 http/https')
  }
  const timeoutRaw = Number(envValue(env, 'RELAY_PRIVACY_LOCAL_MODEL_TIMEOUT_MS') || '4000')
  const timeoutMs = Number.isFinite(timeoutRaw) ? Math.min(60000, Math.max(500, Math.trunc(timeoutRaw))) : 4000
  const apiKey = envValue(env, 'RELAY_PRIVACY_LOCAL_MODEL_API_KEY')
  return {
    url: rawUrl,
    model: envValue(env, 'RELAY_PRIVACY_LOCAL_MODEL_NAME') || 'privacy-filter',
    ...(apiKey ? { apiKey } : {}),
    timeoutMs,
  }
}

export function isLocalPrivacyModelConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(envValue(env, 'RELAY_PRIVACY_LOCAL_MODEL_URL'))
}

type WireFormat = 'openai' | 'ollama'

function resolveWireEndpoint(rawUrl: string): { endpoint: string; format: WireFormat } {
  const u = new URL(rawUrl)
  const p = u.pathname.replace(/\/+$/, '')
  if (/\/api\/chat$/.test(p)) {
    return { endpoint: u.toString(), format: 'ollama' }
  }
  if (/\/chat\/completions$/.test(p)) {
    return { endpoint: u.toString(), format: 'openai' }
  }
  if (/\/v1$/.test(p)) {
    u.pathname = `${p}/chat/completions`
    return { endpoint: u.toString(), format: 'openai' }
  }
  u.pathname = `${p}/v1/chat/completions`
  return { endpoint: u.toString(), format: 'openai' }
}

function stripCodeFence(raw: string): string {
  const trimmed = raw.trim()
  const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed)
  return fence ? fence[1].trim() : trimmed
}

function normalizeKind(raw: unknown): LocalPrivacyEntityKind {
  const v = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  if (v === 'person' || v === 'name' || v === '姓名' || v === '人名') return 'person'
  if (v === 'address' || v === 'addr' || v === '地址' || v === '住址') return 'address'
  if (v === 'password' || v === 'passwd' || v === 'pwd' || v === '密码') return 'password'
  return 'other'
}

/** 从模型返回文本里解析实体；只保留逐字出现在原文中的片段并去重。 */
export function parseLocalPrivacyEntities(rawContent: string, sourceText: string): PrivacyLocalEntity[] {
  const cleaned = stripCodeFence(rawContent)
  let parsed: unknown
  try {
    parsed = JSON.parse(cleaned)
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start < 0 || end <= start) throw new Error('本地隐私模型返回不是合法 JSON')
    try {
      parsed = JSON.parse(cleaned.slice(start, end + 1))
    } catch {
      throw new Error('本地隐私模型返回不是合法 JSON')
    }
  }
  const listRaw =
    parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>)['entities'] ?? (parsed as Record<string, unknown>)['items']
      : null
  if (!Array.isArray(listRaw)) throw new Error('本地隐私模型返回缺少 entities 数组')
  const out: PrivacyLocalEntity[] = []
  const seen = new Set<string>()
  for (const item of listRaw.slice(0, 200)) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const text = typeof rec['text'] === 'string' ? rec['text'] : ''
    if (!text || text.length > 1000 || !sourceText.includes(text)) continue
    const kind = normalizeKind(rec['kind'])
    const key = `${kind}\u0000${text}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ kind, text })
  }
  return out
}

/** 调用本机模型挖掘规则未覆盖的隐私实体；未配置返回空数组。 */
export async function minePrivacyWithLocalModel(
  text: string,
  options: {
    env?: Record<string, string | undefined>
    fetchImpl?: typeof fetch
  } = {},
): Promise<PrivacyLocalEntity[]> {
  const cfg = loadLocalPrivacyModelConfig(options.env ?? process.env)
  if (!cfg) return []
  if (!text.trim()) return []
  const { endpoint, format } = resolveWireEndpoint(cfg.url)
  const doFetch = options.fetchImpl ?? fetch
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (cfg.apiKey) headers.authorization = `Bearer ${cfg.apiKey}`
  const body = {
    model: cfg.model,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: text },
    ],
    stream: false,
  }
  let res: Response
  try {
    res = await doFetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(cfg.timeoutMs),
    })
  } catch (e) {
    throw new Error(`本地隐私模型不可用: ${e instanceof Error ? e.message : String(e)}`)
  }
  if (!res.ok) throw new Error(`本地隐私模型返回状态 ${res.status}`)
  let data: unknown
  try {
    data = await res.json()
  } catch {
    throw new Error('本地隐私模型响应不是合法 JSON')
  }
  const rec = data && typeof data === 'object' ? (data as Record<string, unknown>) : {}
  let content: unknown
  if (format === 'ollama') {
    const msg = rec['message'] as Record<string, unknown> | undefined
    content = msg?.['content']
  } else {
    const choices = rec['choices']
    const first = Array.isArray(choices) ? (choices[0] as Record<string, unknown> | undefined) : undefined
    const msg = first?.['message'] as Record<string, unknown> | undefined
    content = msg?.['content'] ?? (rec['message'] as Record<string, unknown> | undefined)?.['content']
  }
  if (typeof content !== 'string') throw new Error('本地隐私模型响应缺少 message.content')
  return parseLocalPrivacyEntities(content, text)
}

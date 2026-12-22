// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 平台付费模型通道授权门（2026-12-22 立）。
 *
 * 默认禁止使用任何平台付费通道；只有管理员在后台明确开启总开关，并列出
 * 「渠道 + 模型」白名单后才放行。评测/自动化请求永远只能走免费模型或本地模拟。
 * 策略存 system_configs.key = 'ai_paid_channel_policy'，与 ai-service 的
 * app/core/paid_channel_policy.py 共用同一份 JSON 结构。
 */
import { eq } from 'drizzle-orm'
import { systemConfigs } from '@ihui/database'
import { db } from '../db/index.js'
import { isFreeProviderModel } from './free-provider-prefixes.js'

export const AI_PAID_CHANNEL_POLICY_KEY = 'ai_paid_channel_policy'

export interface PaidChannelAllowEntry {
  providerCode: string
  modelId: string
}

export interface PaidChannelPolicy {
  allowPaidChannels: boolean
  allowedModels: PaidChannelAllowEntry[]
  note: string
  updatedAt: string
  updatedBy: string
}

export class PaidChannelNotAuthorizedError extends Error {
  readonly code = 'PAID_CHANNEL_NOT_AUTHORIZED'
  readonly statusCode = 403
  constructor(message: string) {
    super(message)
    this.name = 'PaidChannelNotAuthorizedError'
  }
}

/** 明确零成本 / 本地 / 账号池类 provider：不触发付费授权门（与 ai-service 同表）。 */
const NON_PAID_PROVIDER_CODES = new Set([
  'agnes',
  'aihorde',
  'cloudflare',
  'cloudflare_workers_ai',
  'custom',
  'github_models',
  'huggingface',
  'llamacpp',
  'llm7',
  'lmstudio',
  'mock',
  'ollama',
  'opencode',
  'opencode_zen',
  'pollinations',
  'qoder',
  'vllm',
  'xinference',
  'reka',
  'routeway',
  'bazaarlink',
  'ainative',
  'ovh',
  'nlpcloud',
  'scaleway',
  'alibaba-intl',
  // 账号池反代（免用户 key，零平台付费开销）
  'codearts',
  'cursor',
  'ihui',
  'ihui_relay',
  'loomy',
  'raccoon',
  'trae',
  'workbuddy',
  'workbuddy_relay',
  'zcode',
])

/** 评测/自动化允许的免费模型前缀（含账号池句柄）。 */
const AUTOMATION_FREE_MODEL_PREFIXES = [
  'workbuddy/',
  'trae/',
  'codearts/',
  'qoder/',
  'opencode/',
  'cursor/',
  'loomy/',
  'zcode/',
  'raccoon/',
  'doubao/',
  'minimax/',
  'ihui/',
  'ihui_relay/',
  'account-pool:',
  'agnes/',
]

export function defaultPaidChannelPolicy(): PaidChannelPolicy {
  return {
    allowPaidChannels: false,
    allowedModels: [],
    note: '',
    updatedAt: '',
    updatedBy: '',
  }
}

export function parsePaidChannelPolicy(value: unknown): PaidChannelPolicy {
  const fallback = defaultPaidChannelPolicy()
  if (value === null || value === undefined) return fallback
  let raw: unknown = value
  if (typeof value === 'string') {
    if (!value.trim()) return fallback
    try {
      raw = JSON.parse(value)
    } catch {
      return fallback
    }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fallback
  const data = raw as Record<string, unknown>
  const allowed: PaidChannelAllowEntry[] = []
  const seen = new Set<string>()
  if (Array.isArray(data.allowedModels)) {
    for (const item of data.allowedModels) {
      if (!item || typeof item !== 'object') continue
      const obj = item as Record<string, unknown>
      const providerCode = String(obj.providerCode ?? '')
        .trim()
        .toLowerCase()
      const modelId = String(obj.modelId ?? '').trim()
      if (!providerCode || !modelId) continue
      const key = `${providerCode}\u0000${modelId.toLowerCase()}`
      if (seen.has(key)) continue
      seen.add(key)
      allowed.push({ providerCode, modelId })
    }
  }
  return {
    allowPaidChannels: data.allowPaidChannels === true,
    allowedModels: allowed,
    note: String(data.note ?? '').slice(0, 500),
    updatedAt: String(data.updatedAt ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
  }
}

export async function loadPaidChannelPolicy(): Promise<PaidChannelPolicy> {
  try {
    const [row] = await db
      .select({ value: systemConfigs.value })
      .from(systemConfigs)
      .where(eq(systemConfigs.key, AI_PAID_CHANNEL_POLICY_KEY))
      .limit(1)
    return parsePaidChannelPolicy(row?.value ?? null)
  } catch (e) {
    console.warn('[paid-policy] 读取授权配置失败，按全部拒绝处理:', e)
    return defaultPaidChannelPolicy()
  }
}

export async function savePaidChannelPolicy(input: {
  allowPaidChannels: boolean
  allowedModels: PaidChannelAllowEntry[]
  note?: string
  updatedBy?: string
}): Promise<PaidChannelPolicy> {
  const policy = parsePaidChannelPolicy({
    allowPaidChannels: input.allowPaidChannels,
    allowedModels: input.allowedModels,
    note: input.note ?? '',
    updatedAt: new Date().toISOString(),
    updatedBy: input.updatedBy ?? 'admin',
  })
  const value = JSON.stringify(policy)
  const description = '平台付费模型通道授权门：默认拒绝，仅白名单内渠道+模型可被调用'
  const [existing] = await db
    .select({ id: systemConfigs.id })
    .from(systemConfigs)
    .where(eq(systemConfigs.key, AI_PAID_CHANNEL_POLICY_KEY))
    .limit(1)
  if (existing) {
    await db
      .update(systemConfigs)
      .set({ value, type: 'json', category: 'ai-policy', description, updatedAt: new Date() })
      .where(eq(systemConfigs.key, AI_PAID_CHANNEL_POLICY_KEY))
  } else {
    await db.insert(systemConfigs).values({
      key: AI_PAID_CHANNEL_POLICY_KEY,
      value,
      type: 'json',
      category: 'ai-policy',
      description,
      isPublic: false,
    })
  }
  return policy
}

/** 是否属于不花钱的 provider（免费/本地/账号池句柄）。 */
export function isNonPaidProviderCode(providerCode: string, model = ''): boolean {
  const code = (providerCode ?? '').trim().toLowerCase()
  if (NON_PAID_PROVIDER_CODES.has(code)) return true
  const m = (model ?? '').trim().toLowerCase()
  if (m && isFreeProviderModel(m)) return true
  if (m.includes('/') && NON_PAID_PROVIDER_CODES.has(m.slice(0, m.indexOf('/')))) return true
  return false
}

function normalizedModelNames(model: string): Set<string> {
  const raw = (model ?? '').trim().toLowerCase()
  const names = new Set<string>()
  if (!raw) return names
  names.add(raw)
  if (raw.includes('/')) names.add(raw.slice(raw.lastIndexOf('/') + 1))
  return names
}

export function isModelInPaidAllowlist(
  policy: PaidChannelPolicy,
  providerCode: string,
  model: string,
): boolean {
  const provider = (providerCode ?? '').trim().toLowerCase()
  if (!provider) return false
  const candidates = normalizedModelNames(model)
  if (candidates.size === 0) return false
  return policy.allowedModels.some((entry) => {
    if (entry.providerCode.toLowerCase() !== provider) return false
    const allowed = normalizedModelNames(entry.modelId)
    for (const name of allowed) {
      if (candidates.has(name)) return true
    }
    return false
  })
}

/** 评测/自动化可以无成本使用的模型（免费 provider 或账号池句柄）。 */
export function isAutomationFreeModel(model: string): boolean {
  const m = (model ?? '').trim().toLowerCase()
  if (!m) return false
  if (isFreeProviderModel(m)) return true
  return AUTOMATION_FREE_MODEL_PREFIXES.some((prefix) => m.startsWith(prefix))
}

/** API 渠道候选过滤：付费渠道必须命中管理员白名单。 */
export function isPaidChannelCandidateAllowed(
  policy: PaidChannelPolicy,
  providerCode: string,
  model: string,
): boolean {
  if (isNonPaidProviderCode(providerCode, model)) return true
  return policy.allowPaidChannels && isModelInPaidAllowlist(policy, providerCode, model)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

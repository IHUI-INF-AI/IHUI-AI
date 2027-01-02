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
import { verifyPaidChannelConsentToken } from './ai-paid-channel-consent-token.js'

const AI_PAID_CHANNEL_POLICY_KEY = 'ai_paid_channel_policy'

interface PaidChannelAllowEntry {
  providerCode: string
  modelId: string
}

interface PaidChannelPolicy {
  allowPaidChannels: boolean
  allowedModels: PaidChannelAllowEntry[]
  note: string
  updatedAt: string
  updatedBy: string
}

export class PaidChannelNotAuthorizedError extends Error {
  readonly code = 'PAID_CHANNEL_NOT_AUTHORIZED'
  readonly statusCode = 403
  readonly providerCode?: string
  readonly modelId?: string
  constructor(message: string, providerCode?: string, modelId?: string) {
    super(message)
    this.name = 'PaidChannelNotAuthorizedError'
    this.providerCode = providerCode
    this.modelId = modelId
  }
}

/** 统一 403 响应体：调用端据此弹出授权确认并预选模型。 */
interface PaidChannelDeniedModel {
  providerCode: string
  modelId: string
}

export function paidChannelDeniedResponse(
  providerCode: string,
  modelId: string,
  message?: string,
  requiredModels?: PaidChannelDeniedModel[],
): {
  code: number
  message: string
  errorCode: string
  providerCode: string
  modelId: string
  requiredModels?: PaidChannelDeniedModel[]
} {
  const models = requiredModels?.filter((entry) => entry.providerCode && entry.modelId)
  return {
    code: 403,
    message: message ?? `平台付费模型「${modelId}」尚未获得管理员授权，已拦截`,
    errorCode: 'PAID_CHANNEL_NOT_AUTHORIZED',
    providerCode,
    modelId,
    ...(models && models.length > 0 ? { requiredModels: models } : {}),
  }
}

interface PaidChannelCatalogEntry {
  id: number
  name: string
  providerCode: string
  models: Array<{ modelId: string; displayName: string | null }>
}

/** 平台直连（不走 ai_model_configs）但会产生真实付费的模型清单。 */
function platformDirectPaidChannels(): PaidChannelCatalogEntry[] {
  const channels: PaidChannelCatalogEntry[] = []
  if (process.env.TENCENT_SECRET_ID && process.env.TENCENT_SECRET_KEY) {
    channels.push({
      id: -1,
      name: '腾讯混元 3D（平台直连）',
      providerCode: 'tencent',
      models: [{ modelId: 'hunyuan3d', displayName: '混元 3D 模型生成' }],
    })
  }
  if (process.env.DASHSCOPE_API_KEY) {
    channels.push({
      id: -2,
      name: '通义千问 / 万相（平台直连）',
      providerCode: 'dashscope',
      models: [
        { modelId: 'paraformer-v2', displayName: '语音识别' },
        { modelId: 'cosyvoice-v2', displayName: '语音合成' },
        { modelId: 'watermark-image', displayName: '图片水印' },
        { modelId: 'watermark-video', displayName: '视频水印' },
        { modelId: 'qwen-turbo', displayName: '通义千问 Turbo' },
        { modelId: 'text-embedding-v3', displayName: '文本向量' },
        { modelId: 'wanx-v1', displayName: '通义万相生图' },
        { modelId: 'wanx-image-edit', displayName: '通义万相图片编辑' },
        { modelId: 'wan2.5-t2v-plus', displayName: '通义万相视频生成' },
      ],
    })
  }
  if (process.env.OPENAI_API_KEY) {
    channels.push({
      id: -3,
      name: 'OpenAI（平台直连）',
      providerCode: 'openai',
      models: [
        { modelId: 'omni-moderation-latest', displayName: '内容审核' },
        { modelId: 'text-embedding-3-small', displayName: '文本向量' },
        { modelId: 'whisper-1', displayName: '语音转写' },
        { modelId: 'tts-1', displayName: '语音合成' },
        { modelId: 'dall-e-2', displayName: '图片生成' },
      ],
    })
  }
  if (process.env.LUYALA_API_KEY) {
    channels.push({
      id: -4,
      name: '鹿芽视频（平台直连）',
      providerCode: 'luyala',
      models: [
        { modelId: 'luyala-video', displayName: '视频生成' },
        { modelId: 'luyala-voice', displayName: '语音合成' },
      ],
    })
  }
  if (process.env.MIDJOURNEY_PROXY_API_KEY && process.env.MIDJOURNEY_PROXY_BASE) {
    channels.push({
      id: -5,
      name: 'Midjourney（平台直连）',
      providerCode: 'midjourney',
      models: [{ modelId: 'midjourney', displayName: 'Midjourney 图片生成' }],
    })
  }
  return channels
}

/** 把平台直连付费模型并入渠道清单（同一渠道去重后补齐模型）。 */
export function mergePlatformDirectPaidChannels(
  channels: PaidChannelCatalogEntry[],
): PaidChannelCatalogEntry[] {
  for (const extra of platformDirectPaidChannels()) {
    const existing = channels.find(
      (channel) => channel.providerCode.toLowerCase() === extra.providerCode.toLowerCase(),
    )
    if (!existing) {
      channels.push(extra)
      continue
    }
    for (const model of extra.models) {
      if (!existing.models.some((item) => item.modelId === model.modelId)) {
        existing.models.push(model)
      }
    }
  }
  return channels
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

/** 请求级付费通道授权：管理员白名单 或 本次请求携带的单次同意短票二选一。 */
export async function isPaidChannelRequestAllowed(
  request: {
    userId?: string
    headers?: Record<string, string | string[] | undefined>
  },
  providerCode: string,
  model: string,
): Promise<boolean> {
  if (isNonPaidProviderCode(providerCode, model)) return true
  if (process.env.AGENT_EVAL_SHADOW === '1' || process.env.IHUI_AGENT_EVAL_SHADOW === '1') {
    return false
  }
  const policy = await loadPaidChannelPolicy()
  if (isPaidChannelCandidateAllowed(policy, providerCode, model)) return true
  if (!request.userId) return false
  const rawHeader = request.headers?.['x-ihui-paid-consent']
  const token = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader
  if (!token) return false
  return verifyPaidChannelConsentToken(token, request.userId, providerCode, model)
}

export async function assertPaidChannelRequestAllowed(
  request: {
    userId?: string
    headers?: Record<string, string | string[] | undefined>
  },
  providerCode: string,
  model: string,
): Promise<void> {
  if (await isPaidChannelRequestAllowed(request, providerCode, model)) return
  throw new PaidChannelNotAuthorizedError(
    `平台付费模型「${model}」尚未获得管理员授权，已拦截`,
    providerCode,
    model,
  )
}

/**
 * 2027-01-03 立:聊天链路发送前「平台付费模型授权」自检。
 * - 仅对带 `<provider>/` 前缀的平台句柄判定(如 swiftapi_claude/claude-sonnet-5-5);
 * - 免费/本地/账号池 provider 直接放行;
 * - 管理员白名单或本次同意短票任一命中即放行;
 * - 供应商可能按平台总名(swiftapi)或子渠道名(swiftapi_claude)登记,任一命中都算已授权。
 * 返回 true 表示「被付费授权门拦住」,调用方应后台降级而不是把 403 甩给用户。
 */
export async function isPaidModelBlockedForChat(
  request: {
    userId?: string
    headers?: Record<string, string | string[] | undefined>
  },
  model: string,
): Promise<boolean> {
  const raw = (model ?? '').trim()
  const slash = raw.indexOf('/')
  if (slash <= 0) return false
  const prefix = raw.slice(0, slash)
  if (isNonPaidProviderCode(prefix, raw)) return false
  const providers = new Set<string>([prefix])
  const head = prefix.split('_')[0]
  if (head) providers.add(head)
  for (const providerCode of providers) {
    if (await isPaidChannelRequestAllowed(request, providerCode, raw)) return false
  }
  return true
}

interface PaidRouteRequestLike {
  method?: string
  url?: string
  params?: unknown
  body?: unknown
}

/**
 * 从 `/api/ai/*` 厂商代理路由推导「渠道 + 模型」，供统一授权门使用。
 * 读接口/任务查询/本地工具路由不在此列；无法确定模型的生成接口会回落到稳定的动作名，
 * 仍按 fail-closed 拦截，由管理员在确认弹窗勾选后才能使用。
 */
export function resolveVendorRoutePaidTarget(
  request: PaidRouteRequestLike,
): { providerCode: string; modelId: string } | null {
  const method = (request.method ?? 'GET').toUpperCase()
  if (method !== 'POST' && method !== 'PUT' && method !== 'PATCH') return null
  const pathOnly = (request.url ?? '').split('?')[0]
  if (!pathOnly) return null
  let rest = pathOnly
  for (const prefix of ['/api/admin/ai', '/api/ai', '/api/chat']) {
    if (rest === prefix || rest.startsWith(`${prefix}/`)) {
      rest = rest.slice(prefix.length)
      break
    }
  }
  const segments = rest.split('/').filter(Boolean)
  if (segments.length === 0) return null

  const skipFirst = new Set([
    'tasks',
    'vendors',
    'usage',
    'watermark',
    'aigc',
    'health',
    'models',
    'history',
  ])
  if (skipFirst.has(segments[0] ?? '')) return null

  let provider = segments[0] ?? ''
  let actionSegments = segments.slice(1)
  if (provider === 'v2') {
    provider = segments[1] ?? ''
    actionSegments = segments.slice(2)
  } else if (provider === 'proxy') {
    const params = (request.params ?? {}) as Record<string, unknown>
    const body = (request.body ?? {}) as Record<string, unknown>
    provider = String(params.vendor ?? body.vendor ?? '').trim()
    actionSegments = segments.slice(2)
  } else if (provider === 'multi') {
    const params = (request.params ?? {}) as Record<string, unknown>
    const vendor = String(params.vendor ?? '').trim()
    if (!vendor) return null
    provider = vendor
  } else if (provider === 'qwen') {
    provider = 'dashscope'
  }
  if (!provider) return null
  if (provider === 'swiftapi') return null
  if (provider === 'volcengine' && actionSegments[0] === 'ping') return null
  if (actionSegments.some((part) => part === 'query')) return null

  const body =
    request.body && typeof request.body === 'object'
      ? (request.body as Record<string, unknown>)
      : {}
  const rawModel =
    body.model ?? body.model_name ?? body.modelId ?? body.model_id ?? body.engine ?? ''
  const explicitModel = typeof rawModel === 'string' ? rawModel.trim() : ''
  const action =
    actionSegments.filter((part) => part && !part.startsWith(':')).join('/') || 'default'
  if (explicitModel) return { providerCode: provider, modelId: explicitModel }

  if (provider === 'tencent' && action.includes('hunyuan3d')) {
    return { providerCode: 'tencent', modelId: 'hunyuan3d' }
  }
  const actionHead = actionSegments[0] ?? 'default'
  // 与各厂商代理处理器的缺省模型保持一致，避免授权弹窗里出现「provider-action」
  // 这类伪模型名，导致管理员以为授权了 A、实际调用却落到了默认模型 B。
  const defaultModelsByProvider: Record<string, Record<string, string>> = {
    dashscope: {
      chat: 'qwen-plus',
      image: 'wanx-v1',
      'image-edit': 'wanx-image-edit',
      tts: 'cosyvoice-v1',
      asr: 'paraformer-v2',
      video: 'wan2.5-t2v-plus',
      embedding: 'text-embedding-v4',
      multimodal: 'qwen-omni-turbo',
      agent: 'qwen-max',
    },
    doubao: {
      chat: 'doubao-seed-1-6',
      image: 'doubao-seedream-3-0-t2i-250415',
      'image-edit': 'doubao-seededit-3-0-i2i',
      video: 'doubao-seedance-1-0-pro',
      tts: 'zh_female_cancan_mars_bigtts',
      asr: 'bigmodel',
      embedding: 'doubao-embedding',
    },
    anthropic: { chat: 'claude-sonnet-4-5' },
    gemini: {
      chat: 'gemini-2.0-flash',
      embedding: 'text-embedding-004',
      multimodal: 'gemini-2.0-flash',
    },
    openai: {
      speech: 'gpt-4o-mini-tts',
      transcriptions: 'whisper-1',
      images: 'openai-image',
    },
    stability: { generate: 'core' },
    flux: { generate: 'flux-pro-1.1' },
    runway: { generate: 'gen4_turbo' },
    luma: { generate: 'ray-2' },
    minimax: { video: 'T2V-01', tts: 'speech-02-hd' },
    elevenlabs: {
      tts: 'eleven_multilingual_v2',
      music: 'music_v1',
      transcribe: 'scribe_v1',
    },
    ideogram: { generate: 'V_3' },
    recraft: { generate: 'recraftv3' },
    vidu: { generate: 'viduq1' },
    pixverse: { generate: 'v4.5' },
    'stability-audio': { generate: 'stable-audio-2.5' },
    zhipu: { video: 'cogvideox-3' },
    leonardo: { generate: 'leonardo' },
    deepgram: { transcribe: 'nova-3', tts: 'aura-2-thalia-en' },
    jina: { rerank: 'jina-reranker-v2-base-multilingual' },
    mureka: { generate: 'mureka-6' },
    hume: { tts: 'OCTAVE_V2' },
    soniox: { transcribe: 'soniox' },
    gladia: { transcribe: 'gladia' },
  }
  const defaultModel = defaultModelsByProvider[provider]?.[actionHead]
  if (defaultModel) return { providerCode: provider, modelId: defaultModel }
  if (provider === 'kling') return { providerCode: provider, modelId: 'kling-v3' }
  if (provider === 'suno') return { providerCode: provider, modelId: 'suno' }
  if (provider === 'sora2') return { providerCode: provider, modelId: 'sora-2' }
  if (provider === 'jimeng4') {
    return {
      providerCode: provider,
      modelId: action.includes('image') ? 'jimeng-image' : 'jimeng-video',
    }
  }
  return {
    providerCode: provider,
    modelId: `${provider}-${action.replace(/[^a-zA-Z0-9]+/g, '-') || 'default'}`,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

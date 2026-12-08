// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序侧「模型采样参数」纯数据 + 存储适配(2026-12-07 接活)。
 *
 * 语义与 RN `apps/mobile-rn/src/lib/model-config.ts` + `stores/model-config-store.ts`
 * 逐字段对齐:
 * - `defaults` = 全局默认覆盖;`byConversation[conversationId]` = 该会话显式改过的键;
 * - 未出现的键回落到 `DEFAULT_MODEL_CONFIG`,不靠 undefined 遮蔽;
 * - 某个键被清空(undefined / 空串 / NaN)就从覆盖里 delete,自然回落默认。
 *
 * 存储载体:Taro 同步存储(键见 `@/constants/storage` 的 MODEL_CONFIG_STORAGE_KEY),
 * 载荷形状 `{ defaults, byConversation }`,与 RN AsyncStorage 同键同格式。
 */
import Taro from '@tarojs/taro'
import { MODEL_CONFIG_STORAGE_KEY } from '@/constants/storage'
import { SAMPLING_FALLBACK_VALUES } from '@ihui/shared/ui/sampling-params-spec'

export interface ModelConfig {
  temperature: number
  maxTokens: number
  topP: number
  topK: number
  systemPrompt: string
  /** 知识库增强:true = 默认开(不落盘),false = 显式关闭 */
  knowledgeContext: boolean
  /** 历史字段:发送链恒为流式,弹窗已不渲染该开关;保留兼容旧持久化 */
  streamEnabled: boolean
  /** 媒体模型参数(仅 aigc 弹窗使用,不随文本采样参数上行) */
  aspectRatio?: string
  resolution?: string
  frameCount?: number
  timbre?: string
}

/** 可被用户覆盖、随请求上行的字段(streamEnabled 是端内开关,不发给上游) */
export type ModelConfigOverrideKey =
  | 'temperature'
  | 'maxTokens'
  | 'topP'
  | 'topK'
  | 'systemPrompt'
  | 'knowledgeContext'

/** 只保存用户显式改过的键;未出现的键回落到模型默认 */
export type ModelConfigOverrides = Partial<Pick<ModelConfig, ModelConfigOverrideKey>>

export const DEFAULT_MODEL_CONFIG: ModelConfig = {
  temperature: SAMPLING_FALLBACK_VALUES.temperature,
  maxTokens: SAMPLING_FALLBACK_VALUES.maxTokens,
  topP: SAMPLING_FALLBACK_VALUES.topP,
  topK: SAMPLING_FALLBACK_VALUES.topK,
  systemPrompt: '',
  knowledgeContext: SAMPLING_FALLBACK_VALUES.knowledgeContext,
  streamEnabled: true,
}

export const MODEL_CONFIG_OVERRIDE_KEYS: readonly ModelConfigOverrideKey[] = [
  'temperature',
  'maxTokens',
  'topP',
  'topK',
  'systemPrompt',
  'knowledgeContext',
]

/** 把全局默认 + 会话覆盖叠成弹窗要展示的完整配置 */
export function resolveModelConfig(
  defaults: ModelConfigOverrides,
  conversationOverrides?: ModelConfigOverrides,
): ModelConfig {
  return { ...DEFAULT_MODEL_CONFIG, ...defaults, ...(conversationOverrides ?? {}) }
}

/** 判断某个键是否真的从当前值被改成了新值(避免把展示默认值当覆盖写盘) */
export function changedModelConfigKeys(
  prev: ModelConfig,
  next: ModelConfig,
): ModelConfigOverrideKey[] {
  return MODEL_CONFIG_OVERRIDE_KEYS.filter((key) => prev[key] !== next[key])
}

interface PersistedModelConfigState {
  defaults: ModelConfigOverrides
  byConversation: Record<string, ModelConfigOverrides>
}

type ParamValue = number | string | boolean | undefined

/** undefined / 空串 / NaN / true 开关一律视为「未设置」,从覆盖里删除 */
function normalizeValue(key: ModelConfigOverrideKey, value: ParamValue): ParamValue {
  if (value === undefined || value === null) return undefined
  if (key === 'knowledgeContext') {
    if (typeof value !== 'boolean') return undefined
    return value ? undefined : false
  }
  if (key === 'systemPrompt') {
    if (typeof value !== 'string') return undefined
    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : undefined
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined
  return value
}

function applyParam(
  target: ModelConfigOverrides,
  key: ModelConfigOverrideKey,
  value: ParamValue,
): ModelConfigOverrides {
  const next: ModelConfigOverrides = { ...target }
  const normalized = normalizeValue(key, value)
  if (normalized === undefined) {
    delete next[key]
  } else {
    // key 与 value 的联合类型在这里无法被 TS 收窄到同一字段,按已知键表写入。
    ;(next as Record<string, number | string | boolean>)[key] = normalized
  }
  return next
}

export const applyModelConfigParam = applyParam

function isOverrides(value: unknown): value is ModelConfigOverrides {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

interface RawPersistedState {
  defaults?: unknown
  byConversation?: unknown
}

/** 读取持久化状态;脏类型 / 解析失败一律回落空态,不把坏数据当真相源 */
export function loadModelConfigState(): PersistedModelConfigState {
  const empty: PersistedModelConfigState = { defaults: {}, byConversation: {} }
  try {
    const raw: unknown = Taro.getStorageSync(MODEL_CONFIG_STORAGE_KEY)
    if (raw === '' || raw === null || raw === undefined) return empty
    const parsed: unknown = typeof raw === 'string' && raw !== '' ? JSON.parse(raw) : raw
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return empty
    const rawState = parsed as RawPersistedState
    const defaults = isOverrides(rawState.defaults) ? rawState.defaults : {}
    const byConversationRaw = rawState.byConversation
    const byConversation: Record<string, ModelConfigOverrides> = {}
    if (isOverrides(byConversationRaw)) {
      for (const [cid, scoped] of Object.entries(byConversationRaw)) {
        if (isOverrides(scoped)) byConversation[cid] = scoped
      }
    }
    return { defaults, byConversation }
  } catch {
    return empty
  }
}

/** 写回持久化状态(同步存储;写失败不吞,交由上层栈自然抛) */
export function saveModelConfigState(state: PersistedModelConfigState): void {
  Taro.setStorageSync(MODEL_CONFIG_STORAGE_KEY, JSON.stringify(state))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

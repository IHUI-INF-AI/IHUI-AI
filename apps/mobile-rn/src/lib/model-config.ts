// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型配置的唯一类型与默认值（2026-12-06 从 ModelConfigDialog 抽出）。
 *
 * 抽出的原因：采样参数要按会话持久化，store 不能反向 import 一个 React Native
 * 组件文件（会把弹窗依赖带进 store / 单测）。本文件只放纯数据与纯函数。
 */
import type { ReasoningEffort } from '@ihui/types'
export interface ModelConfig {
  temperature: number
  maxTokens: number
  topP: number
  /** Top-K 采样；undefined = 不向上游注入该键，沿用模型默认 */
  topK?: number
  /** 会话级上下文窗口档位(token)；undefined = 自动跟随模型容量 */
  contextLimit?: number
  /** 推理强度档位；undefined = 默认档（与 Web reasoningEffort 同契约） */
  reasoningEffort?: ReasoningEffort
  systemPrompt: string
  /** 历史字段：当前发送链恒为流式，弹窗已不渲染该开关（避免假可操作）；保留字段兼容旧持久化 */
  streamEnabled: boolean
  /** 媒体模型参数（仅 image/video/audio 弹窗使用，不随文本采样参数上行） */
  aspectRatio?: string
  resolution?: string
  frameCount?: number
  timbre?: string
}

/** 可被用户覆盖、随请求上行的字段（streamEnabled 是端内开关，不发给上游） */
export type ModelConfigOverrideKey =
  | 'temperature'
  | 'maxTokens'
  | 'topP'
  | 'topK'
  | 'systemPrompt'
  | 'contextLimit'
  | 'reasoningEffort'

/** 只保存用户显式改过的键；未出现的键回落到模型默认 */
export type ModelConfigOverrides = Partial<Pick<ModelConfig, ModelConfigOverrideKey>>

export const DEFAULT_MODEL_CONFIG: ModelConfig = {
  temperature: 0.7,
  maxTokens: 2048,
  topP: 0.9,
  systemPrompt: '',
  streamEnabled: true,
}

export const MODEL_CONFIG_OVERRIDE_KEYS: readonly ModelConfigOverrideKey[] = [
  'temperature',
  'maxTokens',
  'topP',
  'topK',
  'systemPrompt',
  'contextLimit',
  'reasoningEffort',
]

/** 把全局默认 + 会话覆盖叠成弹窗要展示的完整配置 */
export function resolveModelConfig(
  defaults: ModelConfigOverrides,
  conversationOverrides?: ModelConfigOverrides,
): ModelConfig {
  return { ...DEFAULT_MODEL_CONFIG, ...defaults, ...(conversationOverrides ?? {}) }
}

/**
 * 判断某个键是否真的从当前值被改成了新值。
 * 用于把弹窗的整表单 diff 成「用户实际碰过的字段」，避免把展示默认值当覆盖写盘。
 */
export function changedModelConfigKeys(
  prev: ModelConfig,
  next: ModelConfig,
): ModelConfigOverrideKey[] {
  return MODEL_CONFIG_OVERRIDE_KEYS.filter((key) => prev[key] !== next[key])
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

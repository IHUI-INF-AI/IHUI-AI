// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { resolveModelVendor } from '@ihui/shared/model-vendor'
import { resolveVendorBrand } from '@/lib/vendor-brand'

export type PromptPresetModelIcon = { kind: 'asset'; src: string }

/** 网关提示词覆盖插件的固定标识(与生产 installed 列表里的插件名一致) */
export const PROMPT_OVERRIDE_PLUGIN = 'magpie-middleware-prompt-override'
/** 智汇AI 自己的客户端标识:插件按此标识走 append,保留程序原系统提示词并追加预设 */
export const PROMPT_OVERRIDE_AGENT = 'ihui-app'

type JsonRecord = Record<string, unknown>

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonRecord) : {}
}

function appOverride(options: unknown): JsonRecord {
  const byAgent = asRecord(asRecord(options).prompts_by_agent)
  return asRecord(byAgent[PROMPT_OVERRIDE_AGENT])
}

/**
 * 生成保存给预设提示词覆盖插件的新 options:
 * - 选预设:写入 system_prompt / preset_id 并启用，本应用(ihui-app)走 append 继承公共预设；
 * - 不设置:只清掉本应用的提示词覆盖(写入空 system_prompt)，插件公共预设与 WorkBuddy 保持不动；
 * - 保留原有其他字段与 agents 白名单;若原来限定了客户端名单,把 ihui-app 补进名单避免被挡。
 */
export function buildPromptOverrideOptions(
  prevOptions: unknown,
  preset: { id: string; text: string } | null,
): JsonRecord {
  const prev = asRecord(prevOptions)
  const prevByAgent = asRecord(prev.prompts_by_agent)
  const prevSelf = asRecord(prevByAgent[PROMPT_OVERRIDE_AGENT])
  const nextSelf: JsonRecord = { ...prevSelf, mode: 'append' }
  if (preset) {
    delete nextSelf.system_prompt
  } else {
    nextSelf.system_prompt = ''
  }
  const promptsByAgent: JsonRecord = {
    ...prevByAgent,
    [PROMPT_OVERRIDE_AGENT]: nextSelf,
  }
  const prevAgents = Array.isArray(prev.agents) ? prev.agents : []
  const agents =
    prevAgents.length > 0 && !prevAgents.includes(PROMPT_OVERRIDE_AGENT)
      ? [...prevAgents, PROMPT_OVERRIDE_AGENT]
      : prev.agents
  const base: JsonRecord = {
    ...prev,
    ...(agents !== undefined ? { agents } : {}),
    prompts_by_agent: promptsByAgent,
  }
  if (!preset) {
    return base
  }
  return {
    ...base,
    system_prompt: preset.text,
    preset_id: preset.id,
    enabled: true,
  }
}

/** 本应用是否明确选择了「不设置预设提示词」 */
export function isPromptPresetUnset(options: unknown): boolean {
  const self = appOverride(options)
  return (
    Object.prototype.hasOwnProperty.call(self, 'system_prompt') &&
    typeof self.system_prompt === 'string' &&
    self.system_prompt.trim() === ''
  )
}

/** 从插件 options 读出当前选中的预设提示词 id;未启用或本应用选择「不设置」返回空串 */
export function activePromptPresetId(options: unknown, enabled: boolean): string {
  if (!enabled || isPromptPresetUnset(options)) return ''
  const value = asRecord(options).preset_id
  return typeof value === 'string' ? value : ''
}

/**
 * 预设提示词文件名 → 模型品牌厂商代码。
 *
 * 预设库里有大量按模型命名的提示词（deepseek v4、Gemini、GLM、Kimi、Sonnet 等），
 * 统一复用共享的模型厂商识别规则；识别不到的通用人格预设返回 undefined，由界面显示
 * 通用提示词图标，不硬套某个模型 logo。
 */
export function resolvePromptPresetModelVendor(preset: {
  id: string
  name: string
}): string | undefined {
  const base = preset.name
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/^\d+[-_.\s]+/, '')
    .trim()
  const vendor = resolveModelVendor({ id: preset.id, name: base })
  if (vendor) return vendor
  if (/claude/i.test(base) || /^(?:sonnet|opus|haiku)(?:[\s._-]|$)/i.test(base)) {
    return 'anthropic'
  }
  return undefined
}

/** 预设提示词对应的模型品牌静态图标（复用 /brands/models 现成资产，不出现加载占位）。 */
export function resolvePromptPresetModelIcon(preset: {
  id: string
  name: string
}): PromptPresetModelIcon | undefined {
  const vendor = resolvePromptPresetModelVendor(preset)
  if (!vendor) return undefined
  const brand = resolveVendorBrand(vendor === 'xiaomi_mimo' ? 'xiaomi' : vendor, preset.name)
  return brand.key === 'generic' ? undefined : { kind: 'asset', src: brand.src }
}

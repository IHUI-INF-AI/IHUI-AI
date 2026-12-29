// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/** 网关提示词覆盖插件的固定标识(与生产 installed 列表里的插件名一致) */
export const PROMPT_OVERRIDE_PLUGIN = 'magpie-middleware-prompt-override'
/** 智汇AI 自己的客户端标识:插件按此标识走 append,保留程序原系统提示词并追加预设 */
export const PROMPT_OVERRIDE_AGENT = 'ihui-app'

type JsonRecord = Record<string, unknown>

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonRecord)
    : {}
}

/**
 * 生成保存给提示词覆盖插件的新 options:
 * - 选预设:写入 system_prompt / preset_id 并启用;关闭:只把 enabled 置 false;
 * - 为本应用(ihui-app)固定写入 mode: append,WorkBuddy 等其它客户端仍沿用公共 mode(replace);
 * - 保留原有其他字段与 agents 白名单;若原来限定了客户端名单,把 ihui-app 补进名单避免被挡。
 */
export function buildPromptOverrideOptions(
  prevOptions: unknown,
  preset: { id: string; text: string } | null,
): JsonRecord {
  const prev = asRecord(prevOptions)
  const prevByAgent = asRecord(prev.prompts_by_agent)
  const prevSelf = asRecord(prevByAgent[PROMPT_OVERRIDE_AGENT])
  const promptsByAgent: JsonRecord = {
    ...prevByAgent,
    [PROMPT_OVERRIDE_AGENT]: { ...prevSelf, mode: 'append' },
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
    return { ...base, enabled: false }
  }
  return {
    ...base,
    system_prompt: preset.text,
    preset_id: preset.id,
    enabled: true,
  }
}

/** 从插件 options 读出当前选中的提示词预设 id;未启用返回空串 */
export function activePromptPresetId(options: unknown, enabled: boolean): string {
  if (!enabled) return ''
  const value = asRecord(options).preset_id
  return typeof value === 'string' ? value : ''
}
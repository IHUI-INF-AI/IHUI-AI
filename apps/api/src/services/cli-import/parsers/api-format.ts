import type { CliApiFormat } from '@ihui/types'

/** 将各 CLI 配置来源里的接口格式名称归一为统一的接口格式枚举。 */
export function normalizeApiFormat(raw?: string): CliApiFormat {
  if (!raw) return 'openai_chat'
  const r = raw.toLowerCase()
  if (r === 'anthropic' || r === 'anthropic_messages') return 'anthropic_messages'
  if (r === 'responses' || r === 'openai_responses') return 'openai_responses'
  if (r === 'gemini' || r === 'gemini_native') return 'gemini_native'
  return 'openai_chat'
}

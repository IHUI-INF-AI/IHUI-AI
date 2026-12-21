// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ImportSource } from './provenance'

/** 会话导入文件大小上限(四端一致:20MB) */
export const CONVERSATION_IMPORT_MAX_FILE_SIZE = 20 * 1024 * 1024

/** 各导入来源可接受的导出文件后缀(唯一真相源) */
export const CONVERSATION_IMPORT_EXTENSIONS: Record<ImportSource, readonly string[]> = {
  claude_code: ['.jsonl', '.json'],
  codex: ['.jsonl', '.json'],
  cursor: ['.json', '.jsonl', '.vscdb', '.db', '.sqlite'],
  aider: ['.md', '.json', '.jsonl'],
  chatgpt: ['.json'],
  claude_ai: ['.json'],
  wechat: ['.zip', '.txt'],
}

/** 各端导入面板共用的五源(小程序 / RN / 扩展同一口径;Web 设置页另含 chatgpt / claude_ai)。 */
export const CONVERSATION_IMPORT_PANEL_SOURCE_VALUES = [
  'claude_code',
  'codex',
  'cursor',
  'aider',
  'wechat',
] as const
export type ConversationImportPanelSource = (typeof CONVERSATION_IMPORT_PANEL_SOURCE_VALUES)[number]

/** 文件选择器 accept 属性(由唯一后缀清单派生,避免各端手写两套) */
export const CONVERSATION_IMPORT_ACCEPT: Record<ImportSource, string> = {
  claude_code: CONVERSATION_IMPORT_EXTENSIONS.claude_code.join(','),
  codex: CONVERSATION_IMPORT_EXTENSIONS.codex.join(','),
  cursor: CONVERSATION_IMPORT_EXTENSIONS.cursor.join(','),
  aider: CONVERSATION_IMPORT_EXTENSIONS.aider.join(','),
  chatgpt: CONVERSATION_IMPORT_EXTENSIONS.chatgpt.join(','),
  claude_ai: CONVERSATION_IMPORT_EXTENSIONS.claude_ai.join(','),
  wechat: CONVERSATION_IMPORT_EXTENSIONS.wechat.join(','),
}

export interface ConversationImportPanelSourceSpec {
  value: ConversationImportPanelSource
  labelKey: string
  hintKey: string
  extensions: readonly string[]
  accept: string
}

/** 导入面板来源卡片词表(价值/词条键/后缀/accept 同源;各端只做取用不再手抄)。 */
export const CONVERSATION_IMPORT_PANEL_SOURCES: readonly ConversationImportPanelSourceSpec[] = [
  {
    value: 'claude_code',
    labelKey: 'conversationImport.sourceClaudeCode',
    hintKey: 'conversationImport.sourceClaudeCodeHint',
    extensions: CONVERSATION_IMPORT_EXTENSIONS.claude_code,
    accept: CONVERSATION_IMPORT_ACCEPT.claude_code,
  },
  {
    value: 'codex',
    labelKey: 'conversationImport.sourceCodex',
    hintKey: 'conversationImport.sourceCodexHint',
    extensions: CONVERSATION_IMPORT_EXTENSIONS.codex,
    accept: CONVERSATION_IMPORT_ACCEPT.codex,
  },
  {
    value: 'cursor',
    labelKey: 'conversationImport.sourceCursor',
    hintKey: 'conversationImport.sourceCursorHint',
    extensions: CONVERSATION_IMPORT_EXTENSIONS.cursor,
    accept: CONVERSATION_IMPORT_ACCEPT.cursor,
  },
  {
    value: 'aider',
    labelKey: 'conversationImport.sourceAider',
    hintKey: 'conversationImport.sourceAiderHint',
    extensions: CONVERSATION_IMPORT_EXTENSIONS.aider,
    accept: CONVERSATION_IMPORT_ACCEPT.aider,
  },
  {
    value: 'wechat',
    labelKey: 'conversationImport.sourceWechat',
    hintKey: 'conversationImport.sourceWechatHint',
    extensions: CONVERSATION_IMPORT_EXTENSIONS.wechat,
    accept: CONVERSATION_IMPORT_ACCEPT.wechat,
  },
]

/** 字符串 → 面板来源枚举(穷举收窄,未知值一律 undefined)。 */
export function toConversationImportPanelSource(
  value: string,
): ConversationImportPanelSource | undefined {
  switch (value) {
    case 'claude_code':
    case 'codex':
    case 'cursor':
    case 'aider':
    case 'wechat':
      return value
    default:
      return undefined
  }
}

/** 后端批次状态 → 展示态(未知状态保留 unknown,由页面原文展示)。 */
export function toConversationImportHistoryStatus(
  status: string,
): 'success' | 'partial' | 'failed' | 'unknown' {
  switch (status) {
    case 'success':
    case 'partial':
    case 'failed':
      return status
    default:
      return 'unknown'
  }
}

/** ISO 时间 → YYYY-MM-DD(不可解析时退化为原串前 10 位,避免抛 Invalid Date)。 */
export function formatConversationImportDateLabel(value?: string | null): string {
  if (!value) return ''
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value.slice(0, 10) : parsed.toISOString().slice(0, 10)
}

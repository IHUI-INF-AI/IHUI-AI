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

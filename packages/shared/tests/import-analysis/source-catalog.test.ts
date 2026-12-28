// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  CONVERSATION_IMPORT_ACCEPT,
  CONVERSATION_IMPORT_EXTENSIONS,
  CONVERSATION_IMPORT_MAX_FILE_SIZE,
  CONVERSATION_IMPORT_PANEL_SOURCES,
  formatConversationImportDateLabel,
  toConversationImportHistoryStatus,
  toConversationImportPanelSource,
} from '../../src/import-analysis/source-catalog'

describe('import-analysis source-catalog', () => {
  it('accept 与后缀清单同源,微信/数据库后缀不漂移', () => {
    expect(CONVERSATION_IMPORT_ACCEPT.wechat).toBe('.zip,.txt')
    expect(CONVERSATION_IMPORT_ACCEPT.cursor).toBe('.json,.jsonl,.vscdb,.db,.sqlite')
    for (const [source, exts] of Object.entries(CONVERSATION_IMPORT_EXTENSIONS)) {
      expect(CONVERSATION_IMPORT_ACCEPT[source as keyof typeof CONVERSATION_IMPORT_ACCEPT]).toBe(
        exts.join(','),
      )
    }
  })

  it('文件上限固定 20MB', () => {
    expect(CONVERSATION_IMPORT_MAX_FILE_SIZE).toBe(20 * 1024 * 1024)
  })

  it('面板来源词表五源齐备且与后缀/accept 同源', () => {
    expect(CONVERSATION_IMPORT_PANEL_SOURCES.map((s) => s.value)).toEqual([
      'claude_code',
      'codex',
      'cursor',
      'aider',
      'wechat',
    ])
    for (const spec of CONVERSATION_IMPORT_PANEL_SOURCES) {
      expect(spec.labelKey).toMatch(/^conversationImport\.source/)
      expect(spec.hintKey).toMatch(/^conversationImport\.source/)
      expect(spec.extensions).toEqual(CONVERSATION_IMPORT_EXTENSIONS[spec.value])
      expect(spec.accept).toBe(spec.extensions.join(','))
    }
  })

  it('来源收窄/状态归一/日期标签共用同一判据', () => {
    expect(toConversationImportPanelSource('wechat')).toBe('wechat')
    expect(toConversationImportPanelSource('chatgpt')).toBeUndefined()
    expect(toConversationImportHistoryStatus('partial')).toBe('partial')
    expect(toConversationImportHistoryStatus('weird')).toBe('unknown')
    expect(formatConversationImportDateLabel('2026-09-20T10:00:00.000Z')).toBe('2026-09-20')
    expect(formatConversationImportDateLabel('not-a-date-xxxxx')).toBe('not-a-date')
    expect(formatConversationImportDateLabel(null)).toBe('')
  })
})

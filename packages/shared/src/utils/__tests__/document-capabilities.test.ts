// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  AI_ANALYZE_EXTS,
  EDITABLE_COPY_INPUT_EXTS,
  EDITABLE_COPY_TARGET_EXTS,
  LIBREOFFICE_INPUT_EXTS,
  TEXT_REVISION_EXTS,
} from '../document-capabilities'

describe('document-capabilities — AI 正文分析与统一查看器格式对齐', () => {
  it('LibreOffice 可转换的 Office 宏/模板/旧版放映档全部可做 AI 正文分析', () => {
    for (const ext of LIBREOFFICE_INPUT_EXTS) {
      expect(AI_ANALYZE_EXTS.has(ext), `缺少 ${ext}`).toBe(true)
    }
    for (const ext of ['xlsm', 'docm', 'dotx', 'xltm', 'ppsm', 'eml', 'yaml', 'log']) {
      expect(AI_ANALYZE_EXTS.has(ext)).toBe(true)
    }
    expect(TEXT_REVISION_EXTS.has('md')).toBe(true)
  })
})

describe('document-capabilities — 旧格式转可编辑副本目标映射', () => {
  it('Writer 族转 docx,Calc 族转 xlsx,Impress 族转 pptx', () => {
    expect(EDITABLE_COPY_TARGET_EXTS.get('doc')).toBe('docx')
    expect(EDITABLE_COPY_TARGET_EXTS.get('rtf')).toBe('docx')
    expect(EDITABLE_COPY_TARGET_EXTS.get('odt')).toBe('docx')
    expect(EDITABLE_COPY_TARGET_EXTS.get('xls')).toBe('xlsx')
    expect(EDITABLE_COPY_TARGET_EXTS.get('xlsb')).toBe('xlsx')
    expect(EDITABLE_COPY_TARGET_EXTS.get('ods')).toBe('xlsx')
    expect(EDITABLE_COPY_TARGET_EXTS.get('ppt')).toBe('pptx')
    expect(EDITABLE_COPY_TARGET_EXTS.get('pptm')).toBe('pptx')
    expect(EDITABLE_COPY_TARGET_EXTS.get('odp')).toBe('pptx')
    expect(EDITABLE_COPY_INPUT_EXTS.has('doc')).toBe(true)
    expect(EDITABLE_COPY_INPUT_EXTS.has('ods')).toBe(true)
  })

  it('已经是可编辑 OOXML 的格式本身不入表', () => {
    expect(EDITABLE_COPY_TARGET_EXTS.has('docx')).toBe(false)
    expect(EDITABLE_COPY_TARGET_EXTS.has('xlsx')).toBe(false)
    expect(EDITABLE_COPY_TARGET_EXTS.has('pptx')).toBe(false)
    expect(EDITABLE_COPY_INPUT_EXTS.has('docx')).toBe(false)
    expect(EDITABLE_COPY_INPUT_EXTS.has('xlsx')).toBe(false)
    expect(EDITABLE_COPY_INPUT_EXTS.has('pptx')).toBe(false)
  })
})

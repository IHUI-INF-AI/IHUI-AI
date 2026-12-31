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
  /** 三族全量扩展名矩阵:Writer→docx,Calc→xlsx,Impress→pptx。 */
  const FAMILY_MATRIX: Array<[string[], 'docx' | 'xlsx' | 'pptx']> = [
    [['doc', 'docm', 'dot', 'dotx', 'dotm', 'rtf', 'odt'], 'docx'],
    [['xls', 'xlsm', 'xlsb', 'xlt', 'xltx', 'xltm', 'ods'], 'xlsx'],
    [['ppt', 'pptm', 'pot', 'potx', 'potm', 'pps', 'ppsx', 'ppsm', 'odp'], 'pptx'],
  ]

  it('全量矩阵:每个旧格式扩展名都映射到本族可编辑 OOXML 目标', () => {
    for (const [exts, target] of FAMILY_MATRIX) {
      for (const ext of exts) {
        expect(EDITABLE_COPY_TARGET_EXTS.get(ext), `${ext} 应映射 ${target}`).toBe(target)
        expect(EDITABLE_COPY_INPUT_EXTS.has(ext), `${ext} 应在可编辑副本输入集`).toBe(true)
      }
    }
  })

  it('映射表键集与输入派生集完全一致(无游离项)', () => {
    expect([...EDITABLE_COPY_TARGET_EXTS.keys()].sort()).toEqual(
      [...EDITABLE_COPY_INPUT_EXTS].sort(),
    )
  })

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

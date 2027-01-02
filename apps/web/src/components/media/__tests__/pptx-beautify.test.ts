// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import type { PptxTableCellStyle, PptxTextStyleState } from '@/lib/pptx-revision'
import {
  PPTX_BEAUTIFY_THEMES,
  PPTX_SLIDE_TEMPLATES,
  beautifyCellStyle,
  beautifyTextStyle,
  beautifyThemeOf,
  buildSlideBeautifyPlan,
} from '../pptx-beautify'

const baseText: PptxTextStyleState = {
  fontSizePt: 10,
  bold: false,
  italic: true,
  underline: true,
  strike: true,
  fontFamily: '',
  letterSpacingPt: 0,
  color: '#000000',
  highlight: '#FFF176',
  align: 'left',
  verticalAlign: 'top',
  lineSpacing: 100,
  bullet: 'dot',
}

const baseCell: PptxTableCellStyle = {
  fontSizePt: 18,
  bold: false,
  italic: false,
  underline: false,
  color: '#111827',
  align: 'left',
  fill: null,
  borderWidthPt: null,
  borderColor: null,
}

describe('演示模板与一键美化纯函数', () => {
  it('主题与模板清单完整且编号唯一', () => {
    expect(PPTX_BEAUTIFY_THEMES).toHaveLength(4)
    expect(new Set(PPTX_BEAUTIFY_THEMES.map((theme) => theme.id)).size).toBe(4)
    expect(PPTX_SLIDE_TEMPLATES.length).toBeGreaterThanOrEqual(6)
    expect(new Set(PPTX_SLIDE_TEMPLATES.map((template) => template.id)).size).toBe(
      PPTX_SLIDE_TEMPLATES.length,
    )
    for (const template of PPTX_SLIDE_TEMPLATES) {
      expect(template.title.trim().length).toBeGreaterThan(0)
      expect(template.body.trim().length).toBeGreaterThan(0)
    }
    expect(beautifyThemeOf('fresh').primary).toBe('#0F766E')
  })

  it('标题规范为 28-44 字号、主色加粗；正文规范为 14-22 字号、正文字色', () => {
    const theme = beautifyThemeOf('business')
    const title = beautifyTextStyle(baseText, 'title', theme)
    expect(title.fontSizePt).toBe(32)
    expect(title.bold).toBe(true)
    expect(title.italic).toBe(false)
    expect(title.underline).toBe(false)
    expect(title.strike).toBe(false)
    expect(title.color).toBe(theme.primary)
    expect(title.fontFamily).toBe('HarmonyOS Sans SC')
    expect(title.highlight).toBeNull()
    expect(title.lineSpacing).toBe(110)
    expect(title.align).toBe('left')

    const body = beautifyTextStyle(baseText, 'body', theme)
    expect(body.fontSizePt).toBe(18)
    expect(body.bold).toBe(false)
    expect(body.color).toBe(theme.text)
    expect(body.lineSpacing).toBe(125)
    expect(body.bullet).toBe('dot')

    expect(beautifyTextStyle({ ...baseText, fontSizePt: 36 }, 'title', theme).fontSizePt).toBe(36)
    expect(beautifyTextStyle({ ...baseText, fontSizePt: 60 }, 'title', theme).fontSizePt).toBe(32)
    expect(beautifyTextStyle({ ...baseText, fontSizePt: 16 }, 'body', theme).fontSizePt).toBe(16)
    expect(beautifyTextStyle({ ...baseText, fontSizePt: 8 }, 'body', theme).fontSizePt).toBe(18)
  })

  it('表头主色底白字加粗，数据行隔行浅底并统一细边框', () => {
    const theme = beautifyThemeOf('fresh')
    const header = beautifyCellStyle(baseCell, 0, theme)
    expect(header.fill).toBe(theme.primary)
    expect(header.color).toBe('#FFFFFF')
    expect(header.bold).toBe(true)
    expect(header.borderWidthPt).toBe(0.75)
    expect(header.borderColor).toBe(theme.lineColor)
    expect(header.fontFamily).toBe('HarmonyOS Sans SC')

    const even = beautifyCellStyle(baseCell, 1, theme)
    expect(even.fill).toBe(theme.surface)
    expect(even.color).toBe(theme.text)
    expect(even.bold).toBe(false)

    const odd = beautifyCellStyle(baseCell, 2, theme)
    expect(odd.fill).toBe('#FFFFFF')
  })

  it('整页计划覆盖文字块、表格单元格与背景色', () => {
    const theme = beautifyThemeOf('warm')
    const plan = buildSlideBeautifyPlan(
      {
        blocks: [
          { id: 'title', style: baseText },
          { id: 'body', style: baseText },
        ],
        tables: [
          {
            cells: [
              { id: 'c0', row: 0, style: baseCell },
              { id: 'c1', row: 1, style: baseCell },
            ],
          },
        ],
      },
      theme,
    )
    expect(plan.background).toBe(theme.background)
    expect(plan.accentFill).toBe(theme.primary)
    expect(plan.blocks.title?.bold).toBe(true)
    expect(plan.blocks.body?.bold).toBe(false)
    expect(plan.cells.c0?.fill).toBe(theme.primary)
    expect(plan.cells.c1?.fill).toBe(theme.surface)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

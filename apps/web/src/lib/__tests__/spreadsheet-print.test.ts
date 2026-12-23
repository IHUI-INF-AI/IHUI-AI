// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildSpreadsheetPrintHtml,
  DEFAULT_SPREADSHEET_PRINT_OPTIONS,
  type SpreadsheetPrintInput,
} from '../spreadsheet-print'

const INPUT: SpreadsheetPrintInput = {
  title: '预算 <2026>',
  activeSheetName: '预算表',
  sheets: [
    {
      name: '预算表',
      rows: [
        ['项目', '金额'],
        ['办公用品', '1200'],
      ],
      startRow: 0,
      startCol: 0,
      merges: ['A1:B1'],
      styles: {
        A1: { bold: true, fill: '#FFF2CC', align: 'center', wrap: true },
        B2: { color: '#FF0000', fontSize: 14 },
      },
      colWidths: { 0: 180, 1: 120 },
    },
    {
      name: '明细',
      rows: [['说明']],
      startRow: 0,
      startCol: 0,
      merges: [],
      styles: {},
      colWidths: {},
    },
  ],
}

describe('表格打印文档生成', () => {
  it('当前工作表模式只打印当前表，并输出纸张、方向、边距与网格线', () => {
    const html = buildSpreadsheetPrintHtml(INPUT, {
      ...DEFAULT_SPREADSHEET_PRINT_OPTIONS,
      paper: 'A4',
      orientation: 'landscape',
      margins: 'narrow',
      gridlines: true,
      header: '{title}',
      footer: '{sheet} · 第 {page} 页',
    })
    expect(html).toContain('@page{size:A4 landscape;margin:7mm;}')
    expect(html).toContain('class="sheet-table gridlines"')
    expect(html).toContain('预算 &lt;2026&gt;')
    expect(html).not.toContain('预算 <2026>')
    expect(html).toContain('预算表 · 第 1 页')
    expect(html).not.toContain('明细')
    expect(html).not.toContain('说明')
    expect(html).toContain('办公用品')
    expect(html).toContain('1200')
  })

  it('全部工作表模式包含每张表，并保留合并单元格与样式', () => {
    const html = buildSpreadsheetPrintHtml(INPUT, {
      ...DEFAULT_SPREADSHEET_PRINT_OPTIONS,
      scope: 'all',
      gridlines: false,
      fitToWidth: true,
      header: '',
      footer: '',
    })
    expect(html).toContain('预算表')
    expect(html).toContain('明细')
    expect(html).toContain('>说明</td>')
    expect(html).toContain('colspan="2"')
    expect(html).toContain('font-weight:700')
    expect(html).toContain('background-color:#FFF2CC')
    expect(html).toContain('text-align:center')
    expect(html).toContain('color:#FF0000')
    expect(html).toContain('font-size:14pt')
    expect(html).toContain('.sheet-table{width:100%!important;}')
    expect(html).toContain('page-break-after:always;')
    expect(html).not.toContain('class="sheet-table gridlines"')
    expect(html).not.toContain('<div class="print-header">')
    expect(html).not.toContain('<div class="print-footer">')
  })

  it('默认设置关闭页眉页脚时不留空行，适应页宽可通过选项关闭', () => {
    const html = buildSpreadsheetPrintHtml(INPUT, {
      ...DEFAULT_SPREADSHEET_PRINT_OPTIONS,
      fitToWidth: false,
      header: '',
      footer: '',
    })
    expect(html).not.toContain('<div class="print-header">')
    expect(html).toContain('.sheet-table{width:auto;}')
    expect(html).toContain('data-width="300"')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

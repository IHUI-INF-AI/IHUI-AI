// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IHUI_STATIC_FONT_STACK } from '@ihui/shared/design/static-html-fonts'
import {
  buildSpreadsheetPrintHtml,
  DEFAULT_SPREADSHEET_PRINT_OPTIONS,
  parseSpreadsheetPrintRange,
  PRINT_ROOT_ID,
  printHtmlDocument,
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
    expect(html).toContain('data-ihui-fonts="v1"')
    expect(html).toContain(`font-family:${IHUI_STATIC_FONT_STACK};`)
    expect(html).toContain('class="sheet-table gridlines"')
    expect(html).toContain('预算 &lt;2026&gt;')
    expect(html).not.toContain('预算 <2026>')
    expect(html).toContain('预算表 · 第 1 页')
    expect(html).not.toContain('明细')
    expect(html).not.toContain('说明')
    expect(html).toContain('办公用品')
    expect(html).toContain('1200')
    expect(html).not.toContain('<thead>')
  })

  it('重复标题行开启后表头放入 thead，正文从第二行起', () => {
    const html = buildSpreadsheetPrintHtml(INPUT, {
      ...DEFAULT_SPREADSHEET_PRINT_OPTIONS,
      repeatHeaderRows: 1,
      header: '',
      footer: '',
    })
    expect(html).toContain('<thead><tr')
    expect(html).toContain('项目')
    expect(html).toContain('colspan="2"')
    expect(html).toContain('</thead><tbody><tr')
    expect(html).toContain('办公用品')
    expect(html).toContain('.sheet-table thead{display:table-header-group;}')
    const unmerged = buildSpreadsheetPrintHtml(
      {
        ...INPUT,
        sheets: [{ ...INPUT.sheets[0]!, merges: [] }],
      },
      { ...DEFAULT_SPREADSHEET_PRINT_OPTIONS, repeatHeaderRows: 1, header: '', footer: '' },
    )
    expect(unmerged).toContain('<thead><tr><td style=')
    expect(unmerged).toContain('>金额</td></tr></thead>')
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
    expect(html).toContain('.sheet-table{width:100%!important;') // -- ihui-allow-important: 断言独立打印稿表格满宽规则
    expect(html).toContain('page-break-after:always;')
    expect(html).not.toContain('class="sheet-table gridlines"')
    expect(html).not.toContain('<div class="print-header">')
    expect(html).not.toContain('<div class="print-footer">')
  })

  it('黑白打印按灰度输出，并可关闭工作表名称标题', () => {
    const html = buildSpreadsheetPrintHtml(INPUT, {
      ...DEFAULT_SPREADSHEET_PRINT_OPTIONS,
      colorMode: 'mono',
      showSheetTitle: false,
      header: '',
      footer: '',
    })
    expect(html).toContain('body{filter:grayscale(1);-webkit-filter:grayscale(1);}')
    expect(html).not.toContain('class="sheet-title"')
    const color = buildSpreadsheetPrintHtml(INPUT, DEFAULT_SPREADSHEET_PRINT_OPTIONS)
    expect(color).not.toContain('grayscale(1)')
    expect(color).toContain('class="sheet-title"')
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

  it('按打印区域裁剪行列并保留区域内合并与样式，非法区域退回实际内容范围', () => {
    expect(parseSpreadsheetPrintRange('a1:c3')).toEqual({
      startRow: 0,
      endRow: 2,
      startCol: 0,
      endCol: 2,
    })
    expect(parseSpreadsheetPrintRange('$C$3:$A$1')).toEqual({
      startRow: 0,
      endRow: 2,
      startCol: 0,
      endCol: 2,
    })
    expect(parseSpreadsheetPrintRange('A1:')).toBeNull()
    expect(parseSpreadsheetPrintRange('1A:2B')).toBeNull()
    expect(parseSpreadsheetPrintRange('')).toBeNull()

    const input: SpreadsheetPrintInput = {
      title: '裁剪测试',
      activeSheetName: '数据',
      sheets: [
        {
          name: '数据',
          rows: [
            ['甲', '乙', '丙'],
            ['一', '二', '三'],
            ['四', '五', '六'],
          ],
          startRow: 0,
          startCol: 0,
          merges: ['B2:C2'],
          styles: { B2: { bold: true, fill: '#EEEEEE' } },
          colWidths: { 0: 90, 1: 110, 2: 130 },
        },
      ],
    }
    const html = buildSpreadsheetPrintHtml(input, {
      ...DEFAULT_SPREADSHEET_PRINT_OPTIONS,
      printRange: 'B2:C3',
      header: '',
      footer: '',
    })
    expect(html).not.toContain('>甲</td>')
    expect(html).not.toContain('>丙</td>')
    expect(html).not.toContain('>四</td>')
    expect(html).toContain('colspan="2"')
    expect(html).toContain('>二</td>')
    expect(html).not.toContain('>三</td>')
    expect(html).toContain('>五</td>')
    expect(html).toContain('>六</td>')
    expect(html).toContain('font-weight:700')
    expect(html).toContain('background-color:#EEEEEE')
    expect(html).toContain('data-width="240"')

    const invalid = buildSpreadsheetPrintHtml(input, {
      ...DEFAULT_SPREADSHEET_PRINT_OPTIONS,
      printRange: 'not-a-range',
      header: '',
      footer: '',
    })
    expect(invalid).toContain('>甲</td>')
    expect(invalid).toContain('>六</td>')
  })
})

describe('统一打印稿隔离应用界面', () => {
  beforeEach(() => {
    document.getElementById(PRINT_ROOT_ID)?.remove()
    document.querySelectorAll('style[data-ihui-print-style]').forEach((node) => node.remove())
    document.documentElement.removeAttribute('data-ihui-print-mode')
  })

  afterEach(() => {
    window.dispatchEvent(new Event('afterprint'))
    document.getElementById(PRINT_ROOT_ID)?.remove()
    document.querySelectorAll('style[data-ihui-print-style]').forEach((node) => node.remove())
    document.documentElement.removeAttribute('data-ihui-print-mode')
    vi.restoreAllMocks()
  })

  it('打印期间只挂载独立打印稿，顶层打印结束后清理干净', async () => {
    const shell = document.createElement('div')
    shell.setAttribute('data-global-shell', '')
    shell.textContent = '应用侧边栏与 AI 面板'
    document.body.appendChild(shell)
    const previousTitle = document.title
    const printDescriptor = Object.getOwnPropertyDescriptor(window, 'print')
    let snapshot: {
      mode: string | null
      rootText: string
      styleMedia: string | null
      title: string
    } | null = null
    const printSpy = vi.fn(() => {
      snapshot = {
        mode: document.documentElement.getAttribute('data-ihui-print-mode'),
        rootText: document.getElementById(PRINT_ROOT_ID)?.textContent ?? '',
        styleMedia:
          document.querySelector('style[data-ihui-print-style]')?.getAttribute('media') ?? null,
        title: document.title,
      }
    })
    Object.defineProperty(window, 'print', {
      configurable: true,
      writable: true,
      value: printSpy,
    })
    try {
      const started = await printHtmlDocument(
        '<!doctype html><html><head><style>@page{size:A4 portrait;margin:10mm;} section.sheet{color:#111;}</style></head><body><section class="sheet">预算表内容</section></body></html>',
        '预算表 · 打印',
      )
      expect(started).toBe(true)
      expect(printSpy).toHaveBeenCalledTimes(1)
      expect(snapshot).toEqual({
        mode: 'html',
        rootText: '预算表内容',
        styleMedia: 'print',
        title: '预算表 · 打印',
      })
      expect(document.getElementById(PRINT_ROOT_ID)?.parentElement).toBe(document.body)

      window.dispatchEvent(new Event('afterprint'))
      expect(document.getElementById(PRINT_ROOT_ID)).toBeNull()
      expect(document.querySelector('style[data-ihui-print-style]')).toBeNull()
      expect(document.documentElement.hasAttribute('data-ihui-print-mode')).toBe(false)
      expect(document.title).toBe(previousTitle)
    } finally {
      if (printDescriptor) Object.defineProperty(window, 'print', printDescriptor)
      else Reflect.deleteProperty(window, 'print')
      shell.remove()
    }
  })

  it('全局打印样式隐藏侧边栏、顶栏与 AI 面板，并只显示独立打印根节点', () => {
    const css = readFileSync(path.resolve(process.cwd(), 'app/globals.css'), 'utf8')
    expect(css).toContain('#ihui-print-root')
    expect(css).toContain("html[data-ihui-print-mode='html'] body > *:not(#ihui-print-root)")
    expect(css).toContain("html[data-ihui-print-mode='html'] body > #ihui-print-root")
    expect(css).toContain("[data-testid='ai-panel-root']")
    expect(css).toContain('aside[data-main-sidebar]')
    expect(css).toContain('[data-global-topbar]')
    expect(css).toContain('[data-file-viewer-header]')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

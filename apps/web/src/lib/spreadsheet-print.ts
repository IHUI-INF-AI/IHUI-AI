// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  buildGridMergeMaps,
  parseCellRefAbs,
  styleToCss,
  type SpreadsheetCellStyle,
} from './spreadsheet-workbook'

export type SpreadsheetPaper = 'A4' | 'A3' | 'Letter'
export type SpreadsheetOrientation = 'portrait' | 'landscape'
export type SpreadsheetMargin = 'narrow' | 'normal' | 'wide'

export interface SpreadsheetPrintOptions {
  readonly paper: SpreadsheetPaper
  readonly orientation: SpreadsheetOrientation
  readonly fitToWidth: boolean
  readonly gridlines: boolean
  readonly margins: SpreadsheetMargin
  readonly scope: 'active' | 'all'
  readonly header: string
  readonly footer: string
}

export const DEFAULT_SPREADSHEET_PRINT_OPTIONS: SpreadsheetPrintOptions = {
  paper: 'A4',
  orientation: 'portrait',
  fitToWidth: true,
  gridlines: true,
  margins: 'normal',
  scope: 'active',
  header: '{title}',
  footer: '{sheet} · 第 {page} 页',
}

export interface SpreadsheetPrintSheet {
  readonly name: string
  readonly rows: readonly (readonly string[])[]
  readonly startRow: number
  readonly startCol: number
  readonly merges: readonly string[]
  readonly styles: Readonly<Record<string, SpreadsheetCellStyle>>
  readonly colWidths: Readonly<Record<number, number>>
  readonly rowHeights?: Readonly<Record<number, number>>
}

export interface SpreadsheetPrintInput {
  readonly title: string
  readonly sheets: readonly SpreadsheetPrintSheet[]
  readonly activeSheetName?: string
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function marginMm(margin: SpreadsheetMargin): number {
  switch (margin) {
    case 'narrow':
      return 7
    case 'wide':
      return 18
    default:
      return 12
  }
}

function camelToKebab(name: string): string {
  return name.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`)
}

function inlineStyleText(style: SpreadsheetCellStyle | undefined): string {
  const css = styleToCss(style, true)
  return Object.entries(css)
    .map(([key, value]) => `${camelToKebab(key)}:${String(value)}`)
    .join(';')
}

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? `{${key}}`)
}

function colLettersOf(col: number): string {
  let n = col + 1
  let out = ''
  while (n > 0) {
    const rest = (n - 1) % 26
    out = String.fromCharCode(65 + rest) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

function trimSheetBounds(sheet: SpreadsheetPrintSheet): {
  lastRow: number
  lastCol: number
} {
  let lastRow = 0
  let lastCol = 0
  for (let r = 0; r < sheet.rows.length; r += 1) {
    const row = sheet.rows[r] ?? []
    for (let c = 0; c < row.length; c += 1) {
      const styleRef = `${colLettersOf(sheet.startCol + c)}${sheet.startRow + r + 1}`
      if (String(row[c] ?? '').trim().length > 0 || sheet.styles[styleRef]) {
        lastRow = Math.max(lastRow, r)
        lastCol = Math.max(lastCol, c)
      }
    }
  }
  for (const ref of sheet.merges) {
    const end = ref.split(':')[1]
    const parsed = end ? parseCellRefAbs(end) : null
    if (!parsed) continue
    lastRow = Math.max(lastRow, parsed.row - 1 - sheet.startRow)
    lastCol = Math.max(lastCol, parsed.col - sheet.startCol)
  }
  return { lastRow, lastCol }
}

function renderSheetTable(sheet: SpreadsheetPrintSheet, gridlines: boolean): string {
  const { lastRow, lastCol } = trimSheetBounds(sheet)
  const rowCount = Math.max(1, lastRow + 1)
  const colCount = Math.max(1, lastCol + 1)
  const mergeMaps = buildGridMergeMaps(
    sheet.merges,
    sheet.startRow,
    sheet.startCol,
    rowCount,
    colCount,
  )
  const colgroup: string[] = []
  let totalWidth = 0
  for (let c = 0; c < colCount; c += 1) {
    const width = sheet.colWidths[sheet.startCol + c] ?? 104
    totalWidth += width
    colgroup.push(`<col style="width:${width}px"/>`)
  }
  const bodyRows: string[] = []
  for (let r = 0; r < rowCount; r += 1) {
    const cells: string[] = []
    for (let c = 0; c < colCount; c += 1) {
      const key = `${r}:${c}`
      if (mergeMaps.covered.has(key)) continue
      const span = mergeMaps.starts.get(key)
      const col = sheet.startCol + c
      const row = sheet.startRow + r + 1
      const ref = `${colLettersOf(col)}${row}`
      const style = sheet.styles[ref]
      const text = String(sheet.rows[r]?.[c] ?? '')
      const attrs: string[] = []
      if (span && span.colSpan > 1) attrs.push(`colspan="${span.colSpan}"`)
      if (span && span.rowSpan > 1) attrs.push(`rowspan="${span.rowSpan}"`)
      const rowHeight = sheet.rowHeights?.[row]
      if (rowHeight) attrs.push(`data-row-height="${rowHeight}"`)
      const styleText = inlineStyleText(style)
      if (styleText) attrs.push(`style="${styleText}"`)
      cells.push(`<td ${attrs.join(' ')}>${escapeHtml(text).replace(/\n/g, '<br/>')}</td>`)
    }
    const rowHeight = sheet.rowHeights?.[sheet.startRow + r + 1]
    bodyRows.push(`<tr${rowHeight ? ` style="height:${rowHeight}px"` : ''}>${cells.join('')}</tr>`)
  }
  return (
    `<table class="sheet-table${gridlines ? ' gridlines' : ''}" data-width="${totalWidth}">` +
    `<colgroup>${colgroup.join('')}</colgroup><tbody>${bodyRows.join('')}</tbody></table>`
  )
}

/** 生成独立打印文档：只含当前选择的工作表、可选页眉页脚与纸张方向，不依赖主页面 DOM。 */
export function buildSpreadsheetPrintHtml(
  input: SpreadsheetPrintInput,
  options: SpreadsheetPrintOptions,
): string {
  const selected =
    options.scope === 'active'
      ? input.sheets.filter((sheet) => sheet.name === input.activeSheetName).slice(0, 1)
      : input.sheets
  const sheets = selected.length > 0 ? selected : input.sheets.slice(0, 1)
  const margin = marginMm(options.margins)
  const pageSize = `${options.paper} ${options.orientation}`
  const dateText = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  const sections = sheets
    .map((sheet, index) => {
      const vars = {
        title: input.title,
        sheet: sheet.name,
        date: dateText,
        page: String(index + 1),
      }
      const header = options.header.trim() ? fillTemplate(options.header, vars) : ''
      const footer = options.footer.trim() ? fillTemplate(options.footer, vars) : ''
      const breakStyle = index < sheets.length - 1 ? 'page-break-after:always;' : ''
      return (
        `<section class="sheet" style="${breakStyle}">` +
        (header ? `<div class="print-header">${escapeHtml(header)}</div>` : '') +
        `<div class="sheet-title">${escapeHtml(sheet.name)}</div>` +
        renderSheetTable(sheet, options.gridlines) +
        (footer ? `<div class="print-footer">${escapeHtml(footer)}</div>` : '') +
        `</section>`
      )
    })
    .join('')
  const fitCss = options.fitToWidth
    ? `.sheet-table{width:100%!important;}`
    : `.sheet-table{width:auto;}`
  return (
    `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/>` +
    `<title>${escapeHtml(input.title)}</title><style>` +
    `@page{size:${pageSize};margin:${margin}mm;}` +
    `*{box-sizing:border-box;}` +
    `html,body{margin:0;padding:0;color:#111827;font-family:"Microsoft YaHei","PingFang SC",Arial,sans-serif;font-size:10.5pt;}` +
    `body{-webkit-print-color-adjust:exact;print-color-adjust:exact;}` +
    `section.sheet{width:100%;}` +
    `.print-header{font-size:9pt;color:#4b5563;border-bottom:0.5pt solid #9ca3af;padding-bottom:4px;margin-bottom:8px;}` +
    `.print-footer{font-size:9pt;color:#6b7280;border-top:0.5pt solid #d1d5db;padding-top:4px;margin-top:8px;text-align:right;}` +
    `.sheet-title{font-size:12pt;font-weight:700;margin:0 0 6px 0;}` +
    `.sheet-table{border-collapse:collapse;table-layout:fixed;page-break-inside:auto;}` +
    `.sheet-table tr{page-break-inside:avoid;break-inside:avoid;}` +
    `.sheet-table td{padding:4px 6px;vertical-align:middle;overflow:hidden;word-break:break-word;white-space:pre-wrap;}` +
    `.sheet-table.gridlines td{border:0.5pt solid #9ca3af;}` +
    `@media print{section.sheet:last-child{page-break-after:auto;}}` +
    fitCss +
    `</style></head><body>${sections}</body></html>`
  )
}

/**
 * 用隐藏 iframe 打印生成的 HTML，避免影响主页面布局或依赖第三方打印库。
 * 返回 false 仅代表当前环境无法发起打印（例如服务端渲染 / 无 document）。
 */
export function printHtmlDocument(html: string, title = '表格打印'): boolean {
  if (typeof document === 'undefined') return false
  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  iframe.setAttribute('aria-label', title)
  let cleaned = false
  const cleanup = (): void => {
    if (cleaned) return
    cleaned = true
    iframe.remove()
  }
  iframe.onload = () => {
    window.setTimeout(() => {
      const target = iframe.contentWindow
      if (!target) {
        cleanup()
        return
      }
      try {
        target.focus()
        target.print()
      } catch {
        cleanup()
        return
      }
      window.setTimeout(cleanup, 60_000)
    }, 80)
  }
  iframe.srcdoc = html
  document.body.appendChild(iframe)
  return true
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

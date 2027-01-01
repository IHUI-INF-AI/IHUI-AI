// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// @font-doc — 表格打印按工作表原始字体/字号保真，不套界面字号档
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  IHUI_STATIC_FONT_STACK,
  ihuiStaticFontsStyleTag,
} from '@ihui/shared/design/static-html-fonts'
import {
  buildGridMergeMaps,
  cellRotationCss,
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
  /** 每页重复打印的表头行数（从表格首行起算），0 表示不重复。 */
  readonly repeatHeaderRows: number
  readonly margins: SpreadsheetMargin
  readonly scope: 'active' | 'all'
  readonly header: string
  readonly footer: string
  /** 彩色或黑白打印：黑白时整张打印稿按灰度输出。 */
  readonly colorMode?: 'color' | 'mono'
  /** 是否在工作表上方打印工作表名称标题。 */
  readonly showSheetTitle?: boolean
  /** 可选打印区域（如 A1:F20）；留空时按实际内容范围打印。 */
  readonly printRange?: string
}

export interface SpreadsheetPrintCellRange {
  /** 0 起始的绝对行号。 */
  readonly startRow: number
  readonly endRow: number
  /** 0 起始的绝对列号。 */
  readonly startCol: number
  readonly endCol: number
}

/** 解析 A1:F20（支持 $ 绝对引用、倒序区域自动归一）；无效返回 null。 */
export function parseSpreadsheetPrintRange(
  raw: string | undefined,
): SpreadsheetPrintCellRange | null {
  const normalized = (raw ?? '').trim().replace(/\$/g, '')
  if (!normalized) return null
  const parts = normalized.split(':')
  if (parts.length > 2) return null
  const start = parseCellRefAbs(parts[0] ?? '')
  const end = parts.length === 2 ? parseCellRefAbs(parts[1] ?? '') : start
  if (!start || !end) return null
  return {
    startRow: Math.min(start.row, end.row) - 1,
    endRow: Math.max(start.row, end.row) - 1,
    startCol: Math.min(start.col, end.col),
    endCol: Math.max(start.col, end.col),
  }
}

export const DEFAULT_SPREADSHEET_PRINT_OPTIONS: SpreadsheetPrintOptions = {
  paper: 'A4',
  orientation: 'portrait',
  fitToWidth: true,
  gridlines: true,
  repeatHeaderRows: 0,
  margins: 'normal',
  scope: 'active',
  header: '{title}',
  footer: '{sheet} · 第 {page} 页',
  colorMode: 'color',
  showSheetTitle: true,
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

function cssRecordToInline(css: Record<string, string | number>): string {
  return Object.entries(css)
    .map(([key, value]) => `${camelToKebab(key)}:${String(value)}`)
    .join(';')
}

function inlineStyleText(style: SpreadsheetCellStyle | undefined): string {
  return cssRecordToInline(styleToCss(style, true))
}

function inlineRotationText(style: SpreadsheetCellStyle | undefined): string {
  return cssRecordToInline(cellRotationCss(style))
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

function renderSheetTable(
  sheet: SpreadsheetPrintSheet,
  gridlines: boolean,
  repeatHeaderRows: number,
  printRange?: string,
): string {
  const used = trimSheetBounds(sheet)
  const range = parseSpreadsheetPrintRange(printRange)
  const rangeStartRow = range ? Math.max(sheet.startRow, range.startRow) : sheet.startRow
  const rangeStartCol = range ? Math.max(sheet.startCol, range.startCol) : sheet.startCol
  const usedEndRow = used.lastRow + sheet.startRow
  const usedEndCol = used.lastCol + sheet.startCol
  const rangeEndRow = range
    ? Math.max(rangeStartRow, Math.min(range.endRow, usedEndRow))
    : usedEndRow
  const rangeEndCol = range
    ? Math.max(rangeStartCol, Math.min(range.endCol, usedEndCol))
    : usedEndCol
  const baseRow = rangeStartRow
  const baseCol = rangeStartCol
  const rowCount = Math.max(1, rangeEndRow - baseRow + 1)
  const colCount = Math.max(1, rangeEndCol - baseCol + 1)
  const mergeMaps = buildGridMergeMaps(sheet.merges, baseRow, baseCol, rowCount, colCount)
  const colgroup: string[] = []
  let totalWidth = 0
  for (let c = 0; c < colCount; c += 1) {
    const width = sheet.colWidths[baseCol + c] ?? 104
    totalWidth += width
    colgroup.push(`<col style="width:${width}px"/>`)
  }
  const renderBodyRow = (r: number): string => {
    const cells: string[] = []
    for (let c = 0; c < colCount; c += 1) {
      const key = `${r}:${c}`
      if (mergeMaps.covered.has(key)) continue
      const span = mergeMaps.starts.get(key)
      const col = baseCol + c
      const row = baseRow + r + 1
      const ref = `${colLettersOf(col)}${row}`
      const style = sheet.styles[ref]
      const dataRow = baseRow + r - sheet.startRow
      const dataCol = baseCol + c - sheet.startCol
      const text = String(sheet.rows[dataRow]?.[dataCol] ?? '')
      const attrs: string[] = []
      if (span && span.colSpan > 1) attrs.push(`colspan="${span.colSpan}"`)
      if (span && span.rowSpan > 1) attrs.push(`rowspan="${span.rowSpan}"`)
      const rowHeight = sheet.rowHeights?.[row]
      if (rowHeight) attrs.push(`data-row-height="${rowHeight}"`)
      const styleText = inlineStyleText(style)
      if (styleText) attrs.push(`style="${styleText}"`)
      const cellText = escapeHtml(text).replace(/\n/g, '<br/>')
      const rotationText = inlineRotationText(style)
      const content = rotationText ? `<span style="${rotationText}">${cellText}</span>` : cellText
      cells.push(`<td ${attrs.join(' ')}>${content}</td>`)
    }
    const rowHeight = sheet.rowHeights?.[baseRow + r + 1]
    return `<tr${rowHeight ? ` style="height:${rowHeight}px"` : ''}>${cells.join('')}</tr>`
  }
  const headerCount = Math.min(
    rowCount,
    Math.max(0, Math.min(3, Math.trunc(repeatHeaderRows) || 0)),
  )
  const headRows: string[] = []
  for (let r = 0; r < headerCount; r += 1) headRows.push(renderBodyRow(r))
  const bodyRows: string[] = []
  for (let r = headerCount; r < rowCount; r += 1) bodyRows.push(renderBodyRow(r))
  const thead = headRows.length > 0 ? `<thead>${headRows.join('')}</thead>` : ''
  return (
    `<table class="sheet-table${gridlines ? ' gridlines' : ''}" data-width="${totalWidth}">` +
    `<colgroup>${colgroup.join('')}</colgroup>${thead}<tbody>${bodyRows.join('')}</tbody></table>`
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
        (options.showSheetTitle === false
          ? ''
          : `<div class="sheet-title">${escapeHtml(sheet.name)}</div>`) +
        renderSheetTable(
          sheet,
          options.gridlines,
          options.repeatHeaderRows ?? 0,
          options.printRange,
        ) +
        (footer ? `<div class="print-footer">${escapeHtml(footer)}</div>` : '') +
        `</section>`
      )
    })
    .join('')
  const monoCss =
    options.colorMode === 'mono' ? `body{filter:grayscale(1);-webkit-filter:grayscale(1);}` : ''
  const fitCss = options.fitToWidth
    ? `.sheet-table{width:100%!important;/* -- ihui-allow-important: 独立打印稿需压过列内联宽度，撑满纸张 */}`
    : `.sheet-table{width:auto;}`
  return (
    `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/>` +
    `<title>${escapeHtml(input.title)}</title>${ihuiStaticFontsStyleTag()}<style>` +
    `@page{size:${pageSize};margin:${margin}mm;}` +
    `*{box-sizing:border-box;}` +
    `html,body{margin:0;padding:0;color:#111827;font-family:${IHUI_STATIC_FONT_STACK};font-size:10.5pt;}` +
    `body{-webkit-print-color-adjust:exact;print-color-adjust:exact;}` +
    `section.sheet{width:100%;}` +
    `.print-header{font-size:9pt;color:#4b5563;border-bottom:1px solid currentColor;padding-bottom:4px;margin-bottom:8px;}` +
    `.print-footer{font-size:9pt;color:#6b7280;border-top:1px solid currentColor;padding-top:4px;margin-top:8px;text-align:right;}` +
    `.sheet-title{font-size:12pt;font-weight:700;margin:0 0 6px 0;}` +
    `.sheet-table{border-collapse:collapse;table-layout:fixed;page-break-inside:auto;}` +
    `.sheet-table tr{page-break-inside:avoid;break-inside:avoid;}` +
    `.sheet-table thead{display:table-header-group;}` +
    `.sheet-table td{padding:4px 6px;vertical-align:middle;overflow:hidden;word-break:break-word;white-space:pre-wrap;}` +
    `.sheet-table.gridlines td{border:1px solid currentColor;}` +
    `@media print{section.sheet:last-child{page-break-after:auto;}}` +
    fitCss +
    monoCss +
    `</style></head><body>${sections}</body></html>`
  )
}

/** 打印稿挂载点：打印期间只显示这个根节点，应用壳（侧边栏、顶栏、AI 面板）一律不参与分页。 */
export const PRINT_ROOT_ID = 'ihui-print-root'

let activePrintCleanup: (() => void) | null = null

function waitForPrintImages(root: HTMLElement): Promise<void> {
  const images = Array.from(root.querySelectorAll('img'))
  if (images.length === 0) return Promise.resolve()
  return Promise.race([
    Promise.all(
      images.map((img) => {
        if (img.complete) return Promise.resolve()
        return new Promise<void>((resolve) => {
          img.addEventListener('load', () => resolve(), { once: true })
          img.addEventListener('error', () => resolve(), { once: true })
        })
      }),
    ),
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, 1500)
    }),
  ]).then(() => undefined)
}

function waitForPrintPaint(): Promise<void> {
  return new Promise<void>((resolve) => {
    let settled = false
    const done = (): void => {
      if (settled) return
      settled = true
      resolve()
    }
    requestAnimationFrame(() => requestAnimationFrame(done))
    window.setTimeout(done, 120)
  })
}

/**
 * 把独立打印 HTML 挂到当前页面唯一的打印根节点，再由顶层 window.print() 打印。
 * 不使用隐藏 iframe 调 print()：部分 WebView（如桌面端 WebView2）会把 iframe 的打印
 * 委托给顶层页面，导致系统打印预览把侧边栏、顶栏和 AI 面板一并印出来。
 * 打印期间 html[data-ihui-print-mode='html'] 配合全局打印样式隐藏其余应用界面。
 * 返回 false 仅代表当前环境无法发起打印（例如服务端渲染 / 无 document）。
 */
export async function printHtmlDocument(html: string, title = '表格打印'): Promise<boolean> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false
  if (typeof window.print !== 'function') return false
  activePrintCleanup?.()

  const parsed = new DOMParser().parseFromString(html, 'text/html')
  if (!parsed.body) return false
  const root = document.createElement('div')
  root.id = PRINT_ROOT_ID
  root.setAttribute('aria-hidden', 'true')
  for (const node of Array.from(parsed.body.childNodes)) {
    root.appendChild(document.importNode(node, true))
  }
  if (root.childNodes.length === 0) return false

  const injectedStyles: HTMLStyleElement[] = []
  for (const source of Array.from(parsed.head.querySelectorAll('style'))) {
    const css = source.textContent?.trim()
    if (!css) continue
    const style = document.createElement('style')
    style.setAttribute('media', 'print')
    style.setAttribute('data-ihui-print-style', '')
    style.textContent = css
    document.head.appendChild(style)
    injectedStyles.push(style)
  }

  const previousTitle = document.title
  document.body.appendChild(root)
  if (title) document.title = title
  document.documentElement.setAttribute('data-ihui-print-mode', 'html')

  let cleaned = false
  let fallbackTimer: number | null = null
  const cleanup = (): void => {
    if (cleaned) return
    cleaned = true
    window.removeEventListener('afterprint', cleanup)
    if (fallbackTimer !== null) window.clearTimeout(fallbackTimer)
    root.remove()
    for (const style of injectedStyles) style.remove()
    document.documentElement.removeAttribute('data-ihui-print-mode')
    if (title && document.title === title) document.title = previousTitle
    if (activePrintCleanup === cleanup) activePrintCleanup = null
  }
  activePrintCleanup = cleanup
  window.addEventListener('afterprint', cleanup)
  fallbackTimer = window.setTimeout(cleanup, 300_000)

  try {
    await waitForPrintImages(root)
    await waitForPrintPaint()
    window.print()
    return true
  } catch {
    cleanup()
    return false
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

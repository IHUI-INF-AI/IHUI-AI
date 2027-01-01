// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type JSZip from 'jszip'
import type { XlsxPatchResult } from './xlsx-revision'

export type XlsxChartType =
  | 'bar'
  | 'barH'
  | 'line'
  | 'pie'
  | 'area'
  | 'doughnut'
  | 'scatter'
  | 'bubble'
  | 'radar'
  | 'waterfall'

export interface XlsxChartAnchor {
  /** 图表左上角所在列（0 基）。 */
  readonly col: number
  /** 图表左上角所在行（0 基）。 */
  readonly row: number
}

export interface XlsxChartDraft {
  readonly id: string
  readonly sheetName: string
  readonly type: XlsxChartType
  readonly title: string
  /** 数据区域（如 A1:C6），第一行为系列标题、第一列为分类名称。 */
  readonly range: string
  readonly anchor: XlsxChartAnchor
  readonly widthCols: number
  readonly heightRows: number
  /** 已有图表的工作簿部件路径；新增图表留空。 */
  readonly chartPath?: string
  readonly drawingPath?: string
  /** 绘图关系中指向该图表的关系标识。 */
  readonly chartRid?: string
}

/** 待从工作簿中移除的已有图表。 */
export interface XlsxChartRemoval {
  readonly chartPath: string
  readonly drawingPath: string
  readonly chartRid: string
}

export interface XlsxChartPreviewSeries {
  readonly name: string
  readonly values: readonly number[]
}

export interface XlsxChartPreviewData {
  readonly categories: readonly string[]
  readonly series: readonly XlsxChartPreviewSeries[]
}

interface RangeRect {
  readonly c1: number
  readonly r1: number
  readonly c2: number
  readonly r2: number
  readonly normalized: string
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function colIndex(letters: string): number {
  let value = 0
  for (const char of letters.toUpperCase()) value = value * 26 + (char.charCodeAt(0) - 64)
  return value - 1
}

function colLetters(col: number): string {
  let n = col + 1
  let result = ''
  while (n > 0) {
    const rest = (n - 1) % 26
    result = String.fromCharCode(65 + rest) + result
    n = Math.floor((n - 1) / 26)
  }
  return result
}

function parseRef(ref: string): { col: number; row: number } | null {
  const match = /^\$?([A-Z]{1,3})\$?([1-9]\d*)$/i.exec(ref.trim())
  if (!match) return null
  const col = colIndex(match[1]!)
  const row = Number(match[2]) - 1
  if (col < 0 || !Number.isInteger(row) || row < 0) return null
  return { col, row }
}

/** 解析图表数据区域（A1:C6 或 A1:C6 带 $），返回 0 基矩形。 */
export function parseXlsxChartRange(range: string): RangeRect | null {
  const parts = range.trim().replace(/\$/g, '').split(':')
  if (parts.length !== 2) return null
  const a = parseRef(parts[0]!)
  const b = parseRef(parts[1]!)
  if (!a || !b) return null
  const c1 = Math.min(a.col, b.col)
  const c2 = Math.max(a.col, b.col)
  const r1 = Math.min(a.row, b.row)
  const r2 = Math.max(a.row, b.row)
  if (r2 - r1 < 1 || c2 - c1 < 1) return null
  if (r2 - r1 > 500 || c2 - c1 > 30) return null
  return { c1, r1, c2, r2, normalized: `${colLetters(c1)}${r1 + 1}:${colLetters(c2)}${r2 + 1}` }
}

/** 解析图表锚点单元格（如 D2），返回 0 基列行。 */
export function parseXlsxChartAnchor(ref: string): { col: number; row: number } | null {
  return parseRef(ref)
}

function cellAt(rows: readonly (readonly string[])[], row: number, col: number): string {
  return rows[row]?.[col] ?? ''
}

/** 从工作表当前显示行与区域提取图表分类与系列数值，供插入前实时预览。 */
export function xlsxChartPreviewData(
  rows: readonly (readonly string[])[],
  range: string,
  type: XlsxChartType,
  startRow = 0,
  startCol = 0,
): XlsxChartPreviewData | null {
  const rect = parseXlsxChartRange(range)
  if (!rect) return null
  const localRows: string[][] = rows.map((row) => [...row])
  const cell = (row: number, col: number): string =>
    cellAt(localRows, row - startRow, col - startCol)
  const categories: string[] = []
  for (let row = rect.r1 + 1; row <= rect.r2; row += 1) {
    categories.push(cell(row, rect.c1).trim() || String(row - rect.r1))
  }
  const series: XlsxChartPreviewSeries[] = []
  for (let col = rect.c1 + 1; col <= rect.c2; col += 1) {
    const values: number[] = []
    for (let row = rect.r1 + 1; row <= rect.r2; row += 1) {
      const raw = cell(row, col).trim()
      const parsed = Number(raw.replace(/,/g, ''))
      values.push(Number.isFinite(parsed) && raw !== '' ? parsed : 0)
    }
    series.push({
      name: cell(rect.r1, col).trim() || `系列 ${col - rect.c1}`,
      values,
    })
    if (type === 'pie' || type === 'doughnut') break
  }
  return { categories, series }
}

function quotedSheet(sheetName: string): string {
  return `'${sheetName.replace(/'/g, "''")}'`
}

function readSheetNumericValues(sheetXml: string, rect: RangeRect): number[] {
  const values = new Map<string, number>()
  for (const match of sheetXml.matchAll(
    /<c\b[^>]*\br="([A-Z]{1,3}[1-9]\d*)"[^>]*>([\s\S]*?)<\/c>/g,
  )) {
    const tag = match[0]
    const ref = match[1]!
    const body = match[2]!
    if (/\bt="(?:s|inlineStr|str)"/.test(tag)) continue
    const num = /<v>([^<]+)<\/v>/.exec(body)?.[1]
    if (!num) continue
    const parsed = Number(num.replace(/,/g, ''))
    if (Number.isFinite(parsed)) values.set(ref.toUpperCase(), parsed)
  }
  const result: number[] = []
  for (let row = rect.r1 + 1; row <= rect.r2; row += 1) {
    result.push(values.get(`${colLetters(rect.c1 + 1)}${row + 1}`) ?? 0)
  }
  return result
}

function buildWaterfallChartXml(
  chart: XlsxChartDraft,
  rect: RangeRect,
  values: readonly number[],
  titleXml: string,
): string {
  const sheet = quotedSheet(chart.sheetName)
  const colName = colLetters(rect.c1 + 1)
  const catRef = `${sheet}!$${colLetters(rect.c1)}$${rect.r1 + 2}:$${colLetters(rect.c1)}$${rect.r2 + 1}`
  const nameRef = `${sheet}!$${colName}$${rect.r1 + 1}`
  const bases: number[] = []
  const deltas: number[] = []
  let cumulative = 0
  for (const value of values) {
    if (value >= 0) {
      bases.push(cumulative)
      deltas.push(value)
      cumulative += value
    } else {
      cumulative += value
      bases.push(cumulative)
      deltas.push(-value)
    }
  }
  const literal = (items: readonly number[]) =>
    `<c:numLit><c:formatCode>General</c:formatCode><c:ptCount val="${items.length}"/>${items
      .map((value, index) => `<c:pt idx="${index}"><c:v>${value}</c:v></c:pt>`)
      .join('')}</c:numLit>`
  const baseSer = `<c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:strRef><c:f>${escapeXml(nameRef)}</c:f></c:strRef></c:tx><c:cat><c:strRef><c:f>${escapeXml(catRef)}</c:f></c:strRef></c:cat><c:val>${literal(bases)}</c:val><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr></c:ser>`
  const deltaSer = `<c:ser><c:idx val="1"/><c:order val="1"/><c:val>${literal(deltas)}</c:val></c:ser>`
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:lang val="zh-CN"/><c:roundedCorners val="0"/><c:chart>${titleXml}<c:plotArea><c:layout/><c:barChart><c:barDir val="col"/><c:grouping val="stacked"/><c:varyColors val="0"/>${baseSer}${deltaSer}<c:axId val="1001"/><c:axId val="1002"/></c:barChart><c:catAx><c:axId val="1001"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:crossAx val="1002"/></c:catAx><c:valAx><c:axId val="1002"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:crossAx val="1001"/></c:valAx></c:plotArea><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`
}

function buildChartXml(
  chart: XlsxChartDraft,
  rect: RangeRect,
  waterfallValues?: readonly number[] | null,
): string {
  const sheet = quotedSheet(chart.sheetName)
  const seriesXml: string[] = []
  const lastCol = chart.type === 'pie' || chart.type === 'doughnut' ? rect.c1 + 1 : rect.c2
  const firstColRef = `${sheet}!$${colLetters(rect.c1)}$${rect.r1 + 2}:$${colLetters(rect.c1)}$${rect.r2 + 1}`
  if (chart.type === 'bubble' && rect.c2 >= rect.c1 + 1) {
    const yCol = colLetters(rect.c1 + 1)
    const sizeCol = colLetters(Math.min(rect.c2, rect.c1 + 2))
    const yRef = `${sheet}!$${yCol}$${rect.r1 + 2}:$${yCol}$${rect.r2 + 1}`
    const sizeRef = `${sheet}!$${sizeCol}$${rect.r1 + 2}:$${sizeCol}$${rect.r2 + 1}`
    seriesXml.push(
      `<c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:strRef><c:f>${escapeXml(`${sheet}!$${yCol}$${rect.r1 + 1}`)}</c:f></c:strRef></c:tx><c:xVal><c:numRef><c:f>${escapeXml(firstColRef)}</c:f></c:numRef></c:xVal><c:yVal><c:numRef><c:f>${escapeXml(yRef)}</c:f></c:numRef></c:yVal><c:bubbleSize><c:numRef><c:f>${escapeXml(sizeRef)}</c:f></c:numRef></c:bubbleSize></c:ser>`,
    )
  } else {
    for (let col = rect.c1 + 1; col <= lastCol; col += 1) {
      const index = col - rect.c1 - 1
      const colName = colLetters(col)
      const nameRef = `${sheet}!$${colName}$${rect.r1 + 1}`
      const catRef = `${sheet}!$${colLetters(rect.c1)}$${rect.r1 + 2}:$${colLetters(rect.c1)}$${rect.r2 + 1}`
      const valRef = `${sheet}!$${colName}$${rect.r1 + 2}:$${colName}$${rect.r2 + 1}`
      if (chart.type === 'scatter') {
        seriesXml.push(
          `<c:ser><c:idx val="${index}"/><c:order val="${index}"/><c:tx><c:strRef><c:f>${escapeXml(nameRef)}</c:f></c:strRef></c:tx><c:xVal><c:numRef><c:f>${escapeXml(catRef)}</c:f></c:numRef></c:xVal><c:yVal><c:numRef><c:f>${escapeXml(valRef)}</c:f></c:numRef></c:yVal></c:ser>`,
        )
        continue
      }
      seriesXml.push(
        `<c:ser><c:idx val="${index}"/><c:order val="${index}"/><c:tx><c:strRef><c:f>${escapeXml(nameRef)}</c:f></c:strRef></c:tx><c:cat><c:strRef><c:f>${escapeXml(catRef)}</c:f></c:strRef></c:cat><c:val><c:numRef><c:f>${escapeXml(valRef)}</c:f></c:numRef></c:val></c:ser>`,
      )
    }
  }
  const titleXml = chart.title.trim()
    ? `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="zh-CN"/><a:t>${escapeXml(chart.title.trim())}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>`
    : '<c:autoTitleDeleted val="1"/>'
  if (chart.type === 'waterfall' && waterfallValues && waterfallValues.length > 0) {
    return buildWaterfallChartXml(chart, rect, waterfallValues, titleXml)
  }
  const chartTypeXml =
    chart.type === 'radar'
      ? `<c:radarChart><c:radarStyle val="marker"/><c:varyColors val="0"/>${seriesXml.join('')}<c:axId val="1001"/><c:axId val="1002"/></c:radarChart>`
      : chart.type === 'bubble'
        ? `<c:bubbleChart><c:varyColors val="0"/>${seriesXml.join('')}<c:axId val="1001"/><c:axId val="1002"/></c:bubbleChart>`
        : chart.type === 'scatter'
          ? `<c:scatterChart><c:scatterStyle val="lineMarker"/><c:varyColors val="0"/>${seriesXml.join('')}<c:axId val="1001"/><c:axId val="1002"/></c:scatterChart>`
          : chart.type === 'line'
            ? `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${seriesXml.join('')}<c:axId val="1001"/><c:axId val="1002"/></c:lineChart>`
            : chart.type === 'pie'
              ? `<c:pieChart><c:varyColors val="1"/>${seriesXml.join('')}</c:pieChart>`
              : chart.type === 'doughnut'
                ? `<c:doughnutChart><c:varyColors val="1"/>${seriesXml.join('')}<c:holeSize val="50"/></c:doughnutChart>`
                : chart.type === 'area'
                  ? `<c:areaChart><c:grouping val="standard"/><c:varyColors val="0"/>${seriesXml.join('')}<c:axId val="1001"/><c:axId val="1002"/></c:areaChart>`
                  : `<c:barChart><c:barDir val="${chart.type === 'barH' ? 'bar' : 'col'}"/><c:grouping val="clustered"/><c:varyColors val="0"/>${seriesXml.join('')}<c:axId val="1001"/><c:axId val="1002"/></c:barChart>`
  const axesXml =
    chart.type === 'pie' || chart.type === 'doughnut'
      ? ''
      : chart.type === 'scatter' || chart.type === 'bubble'
        ? `<c:valAx><c:axId val="1001"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:crossAx val="1002"/></c:valAx><c:valAx><c:axId val="1002"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:crossAx val="1001"/></c:valAx>`
        : `<c:catAx><c:axId val="1001"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:crossAx val="1002"/></c:catAx><c:valAx><c:axId val="1002"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:crossAx val="1001"/></c:valAx>`
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:lang val="zh-CN"/><c:roundedCorners val="0"/><c:chart>${titleXml}<c:plotArea><c:layout/>${chartTypeXml}${axesXml}</c:plotArea><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`
}

function anchorXml(chart: XlsxChartDraft, chartRid: string, shapeId: number): string {
  const fromCol = Math.max(0, Math.floor(chart.anchor.col))
  const fromRow = Math.max(0, Math.floor(chart.anchor.row))
  const widthCols = Math.max(3, Math.floor(chart.widthCols))
  const heightRows = Math.max(4, Math.floor(chart.heightRows))
  return `<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>${fromCol}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${fromRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${fromCol + widthCols}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${fromRow + heightRows}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${shapeId}" name="${escapeXml(chart.title.trim() || '图表')}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="${chartRid}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`
}

function drawingXml(anchors: string[]): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${anchors.join('')}</xdr:wsDr>`
}

function relationshipsXml(items: string[]): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items.join('')}</Relationships>`
}

function relsMap(xml: string): Map<string, string> {
  const map = new Map<string, string>()
  for (const match of xml.matchAll(/<Relationship\b[^>]*>/g)) {
    const tag = match[0]
    const id = /\bId="([^"]+)"/.exec(tag)?.[1]
    const target = /\bTarget="([^"]+)"/.exec(tag)?.[1]
    if (id && target) map.set(id, target.replace(/&amp;/g, '&'))
  }
  return map
}

function normalizePath(path: string): string {
  const parts: string[] = []
  for (const part of path.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') parts.pop()
    else parts.push(part)
  }
  return parts.join('/')
}

function resolveTarget(sourceDir: string, target: string): string {
  if (target.startsWith('/')) return normalizePath(target.slice(1))
  return normalizePath(`${sourceDir}/${target}`)
}

function nextPartIndex(zip: JSZip, prefix: string, suffix: string): number {
  let max = 0
  for (const name of Object.keys(zip.files)) {
    const match = new RegExp(`^${prefix}(\\d+)${suffix}$`).exec(name)
    if (match) max = Math.max(max, Number(match[1]))
  }
  return max + 1
}

function sheetPathsMap(workbookXml: string, workbookRels: string): Map<string, string> {
  const rels = relsMap(workbookRels)
  const map = new Map<string, string>()
  let index = 0
  for (const match of workbookXml.matchAll(/<sheet\b[^>]*>/g)) {
    index += 1
    const tag = match[0]
    const nameRaw = /\bname="([^"]*)"/.exec(tag)?.[1]
    const rid = /\br:id="([^"]*)"/.exec(tag)?.[1]
    if (!nameRaw) continue
    const name = nameRaw
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&')
    const target = (rid ? rels.get(rid) : undefined) ?? `worksheets/sheet${index}.xml`
    map.set(name, resolveTarget('xl', target))
  }
  return map
}

function ensureDrawingOnSheet(sheetXml: string, drawingRid: string): string {
  if (/<drawing\b/.test(sheetXml)) return sheetXml
  const node = `<drawing r:id="${drawingRid}"/>`
  let next = sheetXml
  let position = next.length
  for (const tag of [
    '<legacyDrawing',
    '<legacyDrawingHF',
    '<picture',
    '<oleObjects',
    '<controls',
    '<webPublishItems',
    '<tableParts',
    '<extLst',
    '</worksheet>',
  ]) {
    const index = next.indexOf(tag)
    if (index >= 0 && index < position) position = index
  }
  if (!/xmlns:r=/.test(next.slice(0, next.indexOf('>') + 1))) {
    next = next.replace(
      /<worksheet\b/,
      '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"',
    )
  }
  return next.slice(0, position) + node + next.slice(position)
}

function addContentType(xml: string, partPath: string, contentType: string): string {
  if (xml.includes(`PartName="/${partPath}"`)) return xml
  return xml.replace(
    '</Types>',
    `<Override PartName="/${partPath}" ContentType="${contentType}"/></Types>`,
  )
}

function decodeXml(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function chartTypeOfXml(xml: string): XlsxChartType | null {
  const has = (tag: string) => new RegExp(`<(?:[A-Za-z0-9_]+:)?${tag}\\b`).test(xml)
  if (has('scatterChart')) return 'scatter'
  if (has('doughnutChart')) return 'doughnut'
  if (has('bubbleChart')) return 'bubble'
  if (has('radarChart')) return 'radar'
  if (has('pieChart')) return 'pie'
  if (has('lineChart')) return 'line'
  if (has('areaChart')) return 'area'
  if (has('barChart')) {
    if (/<c:grouping\b[^>]*\bval="stacked"/.test(xml)) return 'waterfall'
    return /<c:barDir\b[^>]*\bval="bar"/.test(xml) ? 'barH' : 'bar'
  }
  return null
}

function chartTitleOfXml(xml: string): string {
  const block = /<(?:[A-Za-z0-9_]+:)?title\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_]+:)?title>/.exec(
    xml,
  )?.[1]
  if (!block) return ''
  const parts: string[] = []
  for (const match of block.matchAll(
    /<(?:[A-Za-z0-9_]+:)?t\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_]+:)?t>/g,
  )) {
    parts.push(decodeXml(match[1] ?? ''))
  }
  return parts.join('').trim()
}

/** 从图表 XML 的系列公式恢复数据区域（含表头行与分类列）。 */
function chartRangeOfXml(xml: string): string | null {
  let minCol = Infinity
  let maxCol = -1
  let minRow = Infinity
  let maxRow = -1
  let singleRow = -1
  for (const match of xml.matchAll(
    /<(?:[A-Za-z0-9_]+:)?f\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_]+:)?f>/g,
  )) {
    const formula = decodeXml(match[1] ?? '').trim()
    const refPattern =
      /(?:'((?:[^']|'')+)'|([^!,()\s]+))!\s*(\$?[A-Z]{1,3}\$?\d+)(?::(\$?[A-Z]{1,3}\$?\d+))?/gi
    for (const ref of formula.matchAll(refPattern)) {
      const start = parseRef(ref[3] ?? '')
      const end = ref[4] ? parseRef(ref[4]) : start
      if (!start || !end) continue
      const c1 = Math.min(start.col, end.col)
      const c2 = Math.max(start.col, end.col)
      const r1 = Math.min(start.row, end.row)
      const r2 = Math.max(start.row, end.row)
      minCol = Math.min(minCol, c1)
      maxCol = Math.max(maxCol, c2)
      minRow = Math.min(minRow, r1)
      maxRow = Math.max(maxRow, r2)
      if (start.col === end.col && start.row === end.row) singleRow = Math.max(singleRow, start.row)
    }
  }
  if (!Number.isFinite(minCol) || !Number.isFinite(minRow) || maxCol < minCol || maxRow < minRow) {
    return null
  }
  // 系列名称可能写字面量而非单元格，此时把数据区上一行还原为表头行。
  if (singleRow !== minRow && maxRow > minRow) minRow = Math.max(0, minRow - 1)
  const normalized = `${colLetters(minCol)}${minRow + 1}:${colLetters(maxCol)}${maxRow + 1}`
  return parseXlsxChartRange(normalized)?.normalized ?? null
}

function anchorBoundsOfXml(anchorXmlText: string): {
  col: number
  row: number
  widthCols: number
  heightRows: number
} {
  const from =
    /<(?:[A-Za-z0-9_]+:)?from\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_]+:)?from>/.exec(
      anchorXmlText,
    )?.[1] ?? ''
  const to =
    /<(?:[A-Za-z0-9_]+:)?to\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_]+:)?to>/.exec(anchorXmlText)?.[1] ??
    ''
  const num = (xml: string, tag: string): number | null => {
    const raw = new RegExp(`<(?:[A-Za-z0-9_]+:)?${tag}>\\s*(-?\\d+)\\s*<`).exec(xml)?.[1]
    if (raw === undefined) return null
    const value = Number(raw)
    return Number.isFinite(value) ? value : null
  }
  const col = Math.max(0, num(from, 'col') ?? 0)
  const row = Math.max(0, num(from, 'row') ?? 0)
  const toCol = num(to, 'col')
  const toRow = num(to, 'row')
  return {
    col,
    row,
    widthCols: toCol !== null && toCol > col ? toCol - col : 10,
    heightRows: toRow !== null && toRow > row ? toRow - row : 16,
  }
}

const ANCHOR_PATTERN =
  /<[A-Za-z0-9_:]*(?:twoCellAnchor|oneCellAnchor)\b[^>]*>[\s\S]*?<\/[A-Za-z0-9_:]*(?:twoCellAnchor|oneCellAnchor)>/g

function hasRelationId(block: string, rid: string): boolean {
  return new RegExp(`\\br:id=["']${escapeRegExp(rid)}["']`).test(block)
}

function anchorRangeOf(
  xml: string,
  rid: string,
): { start: number; end: number; block: string } | null {
  ANCHOR_PATTERN.lastIndex = 0
  for (const match of xml.matchAll(ANCHOR_PATTERN)) {
    if (match.index === undefined) continue
    if (!hasRelationId(match[0], rid)) continue
    return { start: match.index, end: match.index + match[0].length, block: match[0] }
  }
  return null
}

function removeRelationship(relsXml: string, rid: string): string {
  return relsXml.replace(
    new RegExp(`<Relationship\\b[^>]*\\bId=["']${escapeRegExp(rid)}["'][^>]*/>`, 'g'),
    '',
  )
}

function removeContentTypeOverride(xml: string, partPath: string): string {
  return xml.replace(
    new RegExp(`<Override\\b[^>]*\\bPartName=["']/${escapeRegExp(partPath)}["'][^>]*/>`, 'g'),
    '',
  )
}

/** 读取工作簿中已有的基础类型图表（柱/折线/饼/面积），供在线编辑与删除。 */
export async function readXlsxCharts(data: Uint8Array): Promise<XlsxChartDraft[]> {
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return []
  }
  const workbookEntry = zip.file('xl/workbook.xml')
  if (!workbookEntry) return []
  const workbookXml = await workbookEntry.async('string')
  const workbookRelsEntry = zip.file('xl/_rels/workbook.xml.rels')
  const sheetPaths = sheetPathsMap(
    workbookXml,
    workbookRelsEntry ? await workbookRelsEntry.async('string') : '',
  )
  const drafts: XlsxChartDraft[] = []
  for (const [sheetName, sheetPath] of sheetPaths) {
    const sheetEntry = zip.file(sheetPath)
    if (!sheetEntry) continue
    const sheetXml = await sheetEntry.async('string')
    const sheetDir = sheetPath.slice(0, sheetPath.lastIndexOf('/'))
    const sheetBase = sheetPath.slice(sheetPath.lastIndexOf('/') + 1)
    const sheetRelsEntry = zip.file(`${sheetDir}/_rels/${sheetBase}.rels`)
    if (!sheetRelsEntry) continue
    const sheetRels = relsMap(await sheetRelsEntry.async('string'))
    const drawingRef = /<drawing\b[^>]*\br:id=["']([^"']+)["']/.exec(sheetXml)
    const drawingTarget = drawingRef?.[1] ? sheetRels.get(drawingRef[1]) : undefined
    if (!drawingTarget) continue
    const drawingPath = resolveTarget(sheetDir, drawingTarget)
    const drawingEntry = zip.file(drawingPath)
    if (!drawingEntry) continue
    const drawingXml = await drawingEntry.async('string')
    const drawingDir = drawingPath.slice(0, drawingPath.lastIndexOf('/'))
    const drawingBase = drawingPath.slice(drawingPath.lastIndexOf('/') + 1)
    const drawingRelsEntry = zip.file(`${drawingDir}/_rels/${drawingBase}.rels`)
    if (!drawingRelsEntry) continue
    const drawingRels = relsMap(await drawingRelsEntry.async('string'))
    ANCHOR_PATTERN.lastIndex = 0
    for (const match of drawingXml.matchAll(ANCHOR_PATTERN)) {
      const block = match[0]
      const chartRef = /<(?:[A-Za-z0-9_]+:)?chart\b[^>]*\br:id=["']([^"']+)["']/.exec(block)
      const chartRid = chartRef?.[1]
      const chartTarget = chartRid ? drawingRels.get(chartRid) : undefined
      if (!chartRid || !chartTarget) continue
      const chartPath = resolveTarget(drawingDir, chartTarget)
      const chartEntry = zip.file(chartPath)
      if (!chartEntry) continue
      const chartXml = await chartEntry.async('string')
      const type = chartTypeOfXml(chartXml)
      const range = chartRangeOfXml(chartXml)
      if (!type || !range) continue
      drafts.push({
        id: `chart-existing-${chartPath}`,
        sheetName,
        type,
        title: chartTitleOfXml(chartXml),
        range,
        ...(() => {
          const bounds = anchorBoundsOfXml(block)
          return {
            anchor: { col: bounds.col, row: bounds.row },
            widthCols: bounds.widthCols,
            heightRows: bounds.heightRows,
          }
        })(),
        chartPath,
        drawingPath,
        chartRid,
      })
    }
  }
  return drafts
}

/** 把新增图表写入 xlsx：生成 chart 与 drawing 部件，并同步工作表关系、绘图锚点与内容类型。 */
export async function patchXlsxCharts(
  data: Uint8Array,
  charts: readonly XlsxChartDraft[],
  removed: readonly XlsxChartRemoval[] = [],
): Promise<XlsxPatchResult & { readonly changedCharts?: number }> {
  if (charts.length === 0 && removed.length === 0) {
    return { bytes: data, changedCells: 0, changedCharts: 0 }
  }
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { bytes: null, reason: 'not-xlsx' }
  }
  const workbookEntry = zip.file('xl/workbook.xml')
  if (!workbookEntry) return { bytes: null, reason: 'no-workbook' }
  const workbookXml = await workbookEntry.async('string')
  const workbookRelsEntry = zip.file('xl/_rels/workbook.xml.rels')
  const sheetPaths = sheetPathsMap(
    workbookXml,
    workbookRelsEntry ? await workbookRelsEntry.async('string') : '',
  )
  const contentTypesEntry = zip.file('[Content_Types].xml')
  let contentTypesXml = contentTypesEntry ? await contentTypesEntry.async('string') : ''
  const validCharts: { chart: XlsxChartDraft; rect: RangeRect; sheetPath: string }[] = []
  for (const chart of charts) {
    const sheetPath = sheetPaths.get(chart.sheetName)
    if (!sheetPath) return { bytes: null, reason: 'no-sheet' }
    const rect = parseXlsxChartRange(chart.range)
    if (!rect) return { bytes: null, reason: 'invalid-cell' }
    if (
      !Number.isFinite(chart.anchor.col) ||
      !Number.isFinite(chart.anchor.row) ||
      chart.anchor.col < 0 ||
      chart.anchor.row < 0
    ) {
      return { bytes: null, reason: 'invalid-cell' }
    }
    validCharts.push({ chart, rect, sheetPath })
  }
  try {
    for (const { chart, rect, sheetPath } of validCharts) {
      let waterfallValues: number[] | null = null
      if (chart.type === 'waterfall') {
        const sheetEntry = zip.file(sheetPath)
        if (sheetEntry)
          waterfallValues = readSheetNumericValues(await sheetEntry.async('string'), rect)
      }
      if (chart.chartPath && chart.drawingPath && chart.chartRid) {
        const chartEntry = zip.file(chart.chartPath)
        const drawingEntry = zip.file(chart.drawingPath)
        if (!chartEntry || !drawingEntry) return { bytes: null, reason: 'no-chart' }
        const currentDrawing = await drawingEntry.async('string')
        const anchorRange = anchorRangeOf(currentDrawing, chart.chartRid)
        if (!anchorRange) return { bytes: null, reason: 'no-chart' }
        const shapeIdMatch = /<(?:[A-Za-z0-9_]+:)?cNvPr\b[^>]*\bid=["'](\d+)["']/.exec(
          anchorRange.block,
        )
        const shapeId = shapeIdMatch ? Number(shapeIdMatch[1]) : 2
        const nextAnchor = anchorXml(chart, chart.chartRid, Number.isFinite(shapeId) ? shapeId : 2)
        zip.file(chart.chartPath, buildChartXml(chart, rect, waterfallValues))
        zip.file(
          chart.drawingPath,
          `${currentDrawing.slice(0, anchorRange.start)}${nextAnchor}${currentDrawing.slice(anchorRange.end)}`,
        )
        continue
      }
      const sheetEntry = zip.file(sheetPath)
      if (!sheetEntry) return { bytes: null, reason: 'no-sheet' }
      let sheetXml = await sheetEntry.async('string')
      const sheetDir = sheetPath.slice(0, sheetPath.lastIndexOf('/'))
      const sheetRelsPath = normalizePath(
        `${sheetDir}/_rels/${sheetPath.slice(sheetPath.lastIndexOf('/') + 1)}.rels`,
      )
      const sheetRelsEntry = zip.file(sheetRelsPath)
      let sheetRelsXml = sheetRelsEntry
        ? await sheetRelsEntry.async('string')
        : relationshipsXml([])
      const sheetRels = relsMap(sheetRelsXml)
      let drawingPath: string | null = null
      let drawingRid: string | null = null
      const existingDrawingRef = /<drawing\b[^>]*\br:id="([^"]+)"[^>]*\/?>/.exec(sheetXml)
      if (existingDrawingRef) {
        drawingRid = existingDrawingRef[1] ?? null
        const target = drawingRid ? sheetRels.get(drawingRid) : undefined
        if (target) drawingPath = resolveTarget(sheetDir, target)
      }
      if (!drawingPath) {
        const drawingIndex = nextPartIndex(zip, 'xl/drawings/drawing', '.xml')
        drawingPath = `xl/drawings/drawing${drawingIndex}.xml`
        const relId = nextRelationshipId(sheetRelsXml)
        drawingRid = relId
        sheetRelsXml = sheetRelsXml.replace(
          '</Relationships>',
          `<Relationship Id="${relId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${drawingIndex}.xml"/></Relationships>`,
        )
        zip.file(sheetRelsPath, sheetRelsXml)
        sheetXml = ensureDrawingOnSheet(sheetXml, relId)
        zip.file(sheetPath, sheetXml)
        zip.file(drawingPath, drawingXml([]))
        if (contentTypesXml) {
          contentTypesXml = addContentType(
            contentTypesXml,
            drawingPath,
            'application/vnd.openxmlformats-officedocument.drawing+xml',
          )
        }
      }
      const chartIndex = nextPartIndex(zip, 'xl/charts/chart', '.xml')
      const chartPath = `xl/charts/chart${chartIndex}.xml`
      const drawingDir = drawingPath.slice(0, drawingPath.lastIndexOf('/'))
      const drawingRelsPath = normalizePath(
        `${drawingDir}/_rels/${drawingPath.slice(drawingPath.lastIndexOf('/') + 1)}.rels`,
      )
      const drawingRelsEntry = zip.file(drawingRelsPath)
      const drawingRelsXml = drawingRelsEntry
        ? await drawingRelsEntry.async('string')
        : relationshipsXml([])
      const chartRid = nextRelationshipId(drawingRelsXml)
      const existingDrawing = await zip.file(drawingPath)!.async('string')
      const shapeId = 2 + (existingDrawing.match(/<xdr:twoCellAnchor\b/g)?.length ?? 0)
      const anchor = anchorXml(chart, chartRid, shapeId)
      const nextDrawing = existingDrawing.replace('</xdr:wsDr>', `${anchor}</xdr:wsDr>`)
      zip.file(drawingPath, nextDrawing)
      zip.file(
        drawingRelsPath,
        drawingRelsXml.replace(
          '</Relationships>',
          `<Relationship Id="${chartRid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${chartIndex}.xml"/></Relationships>`,
        ),
      )
      zip.file(chartPath, buildChartXml(chart, rect, waterfallValues))
      if (contentTypesXml) {
        contentTypesXml = addContentType(
          contentTypesXml,
          chartPath,
          'application/vnd.openxmlformats-officedocument.drawingml.chart+xml',
        )
      }
    }
    for (const item of removed) {
      const drawingEntry = zip.file(item.drawingPath)
      if (drawingEntry) {
        const currentDrawing = await drawingEntry.async('string')
        const anchorRange = anchorRangeOf(currentDrawing, item.chartRid)
        if (anchorRange) {
          zip.file(
            item.drawingPath,
            `${currentDrawing.slice(0, anchorRange.start)}${currentDrawing.slice(anchorRange.end)}`,
          )
        }
        const drawingDir = item.drawingPath.slice(0, item.drawingPath.lastIndexOf('/'))
        const drawingBase = item.drawingPath.slice(item.drawingPath.lastIndexOf('/') + 1)
        const relsPath = normalizePath(`${drawingDir}/_rels/${drawingBase}.rels`)
        const relsEntry = zip.file(relsPath)
        if (relsEntry) {
          zip.file(relsPath, removeRelationship(await relsEntry.async('string'), item.chartRid))
        }
      }
      zip.remove(item.chartPath)
      if (contentTypesXml)
        contentTypesXml = removeContentTypeOverride(contentTypesXml, item.chartPath)
    }
    if (contentTypesEntry && contentTypesXml) zip.file('[Content_Types].xml', contentTypesXml)
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return {
      bytes,
      changedCells: validCharts.length + removed.length,
      changedCharts: validCharts.length + removed.length,
    }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

function nextRelationshipId(relsXml: string): string {
  let max = 0
  for (const match of relsXml.matchAll(/\bId="rId(\d+)"/g)) max = Math.max(max, Number(match[1]))
  return `rId${max + 1}`
}

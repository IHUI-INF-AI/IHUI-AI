// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type JSZip from 'jszip'
import type { XlsxPatchResult } from './xlsx-revision'

export type XlsxChartType = 'bar' | 'line' | 'pie' | 'area'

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
    if (type === 'pie') break
  }
  return { categories, series }
}

function quotedSheet(sheetName: string): string {
  return `'${sheetName.replace(/'/g, "''")}'`
}

function buildChartXml(chart: XlsxChartDraft, rect: RangeRect): string {
  const sheet = quotedSheet(chart.sheetName)
  const seriesXml: string[] = []
  const lastCol = chart.type === 'pie' ? rect.c1 + 1 : rect.c2
  for (let col = rect.c1 + 1; col <= lastCol; col += 1) {
    const index = col - rect.c1 - 1
    const colName = colLetters(col)
    const nameRef = `${sheet}!$${colName}$${rect.r1 + 1}`
    const catRef = `${sheet}!$${colLetters(rect.c1)}$${rect.r1 + 2}:$${colLetters(rect.c1)}$${rect.r2 + 1}`
    const valRef = `${sheet}!$${colName}$${rect.r1 + 2}:$${colName}$${rect.r2 + 1}`
    seriesXml.push(
      `<c:ser><c:idx val="${index}"/><c:order val="${index}"/><c:tx><c:strRef><c:f>${escapeXml(nameRef)}</c:f></c:strRef></c:tx><c:cat><c:strRef><c:f>${escapeXml(catRef)}</c:f></c:strRef></c:cat><c:val><c:numRef><c:f>${escapeXml(valRef)}</c:f></c:numRef></c:val></c:ser>`,
    )
  }
  const titleXml = chart.title.trim()
    ? `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="zh-CN"/><a:t>${escapeXml(chart.title.trim())}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>`
    : '<c:autoTitleDeleted val="1"/>'
  const chartTypeXml =
    chart.type === 'line'
      ? `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${seriesXml.join('')}<c:axId val="1001"/><c:axId val="1002"/></c:lineChart>`
      : chart.type === 'pie'
        ? `<c:pieChart><c:varyColors val="1"/>${seriesXml.join('')}</c:pieChart>`
        : chart.type === 'area'
          ? `<c:areaChart><c:grouping val="standard"/><c:varyColors val="0"/>${seriesXml.join('')}<c:axId val="1001"/><c:axId val="1002"/></c:areaChart>`
          : `<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>${seriesXml.join('')}<c:axId val="1001"/><c:axId val="1002"/></c:barChart>`
  const axesXml =
    chart.type === 'pie'
      ? ''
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

function sheetPathsMap(zip: JSZip, workbookXml: string, workbookRels: string): Map<string, string> {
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

/** 把新增图表写入 xlsx：生成 chart 与 drawing 部件，并同步工作表关系、绘图锚点与内容类型。 */
export async function patchXlsxCharts(
  data: Uint8Array,
  charts: readonly XlsxChartDraft[],
): Promise<XlsxPatchResult & { readonly changedCharts?: number }> {
  if (charts.length === 0) return { bytes: data, changedCells: 0, changedCharts: 0 }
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
    zip,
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
      zip.file(chartPath, buildChartXml(chart, rect))
      if (contentTypesXml) {
        contentTypesXml = addContentType(
          contentTypesXml,
          chartPath,
          'application/vnd.openxmlformats-officedocument.drawingml.chart+xml',
        )
      }
    }
    if (contentTypesEntry && contentTypesXml) zip.file('[Content_Types].xml', contentTypesXml)
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedCells: validCharts.length, changedCharts: validCharts.length }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

function nextRelationshipId(relsXml: string): string {
  let max = 0
  for (const match of relsXml.matchAll(/\bId="rId(\d+)"/g)) max = Math.max(max, Number(match[1]))
  return `rId${max + 1}`
}

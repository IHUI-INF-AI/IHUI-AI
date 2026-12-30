// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export type PptxChartType =
  'bar' | 'line' | 'pie' | 'doughnut' | 'area' | 'scatter' | 'radar' | 'bubble' | 'unknown'

export interface PptxChartSeries {
  readonly name: string
  readonly values: readonly number[]
}

/** PPTX 图表缓存数据；编辑写回时同步更新图表 XML 中的分类、系列名与数值缓存。 */
export interface PptxChartData {
  readonly chartType: PptxChartType
  readonly title: string
  readonly categories: readonly string[]
  readonly series: readonly PptxChartSeries[]
}

export interface PptxChartEdit {
  /** 图表部件在 pptx 包内的 XML 路径，例如 ppt/charts/chart1.xml。 */
  readonly chartPath: string
  readonly data: PptxChartData
}

export type PptxChartPatchReason = 'zip-failed' | 'chart-missing' | 'xml-failed' | 'invalid-data'

const CHART_TYPE_RE =
  /<c:(bar3DChart|barChart|lineChart|pieChart|doughnutChart|areaChart|scatterChart|radarChart|bubbleChart)\b/

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function escapeXmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function chartTypeOf(xml: string): PptxChartType {
  const raw = CHART_TYPE_RE.exec(xml)?.[1] ?? ''
  if (raw === 'bar3DChart') return 'bar'
  if (
    raw === 'barChart' ||
    raw === 'lineChart' ||
    raw === 'pieChart' ||
    raw === 'doughnutChart' ||
    raw === 'areaChart' ||
    raw === 'scatterChart' ||
    raw === 'radarChart' ||
    raw === 'bubbleChart'
  ) {
    return raw.replace('Chart', '') as PptxChartType
  }
  return 'unknown'
}

function pointValuesOf(block: string): string[] {
  const cache =
    /<c:(?:strCache|numCache|strLit|numLit)\b[^>]*>([\s\S]*?)<\/c:(?:strCache|numCache|strLit|numLit)>/.exec(
      block,
    )?.[1] ?? ''
  const values: string[] = []
  for (const match of cache.matchAll(
    /<c:pt\b[^>]*\bidx="(\d+)"[^>]*>[\s\S]*?<c:v>([\s\S]*?)<\/c:v>/g,
  )) {
    const index = Number(match[1])
    if (!Number.isFinite(index) || index < 0 || index > 10000) continue
    values[index] = decodeXmlEntities(match[2] ?? '')
  }
  for (let index = 0; index < values.length; index += 1) {
    if (values[index] === undefined) values[index] = ''
  }
  return values
}

function tagBlock(xml: string, tag: string): string {
  return new RegExp(`<c:${tag}\\b[^>]*>[\\s\\S]*?<\\/c:${tag}>`).exec(xml)?.[0] ?? ''
}

/** 解析 ppt/charts/chartN.xml 的标题、类型、类别与各系列缓存值。 */
export function parsePptxChartXml(xml: string): PptxChartData | null {
  if (!xml || !/<c:chartSpace\b/.test(xml)) return null
  const titleBlock = tagBlock(xml, 'title')
  const titleMatch = titleBlock.match(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/)
  const title = titleMatch ? decodeXmlEntities(titleMatch[1] ?? '').trim() : ''
  const seriesBlocks = xml.match(/<c:ser\b[^>]*>[\s\S]*?<\/c:ser>/g) ?? []
  const series: PptxChartSeries[] = []
  let categories: string[] = []
  for (const [index, seriesBlock] of seriesBlocks.entries()) {
    const tx = tagBlock(seriesBlock, 'tx')
    const nameMatch = tx.match(/<c:v>([\s\S]*?)<\/c:v>/)
    const valueBlock = tagBlock(seriesBlock, 'val') || tagBlock(seriesBlock, 'yVal')
    const values = pointValuesOf(valueBlock)
      .map((value) => Number(value))
      .map((value) => (Number.isFinite(value) ? value : 0))
    if (index === 0) {
      const catBlock = tagBlock(seriesBlock, 'cat') || tagBlock(seriesBlock, 'xVal')
      categories = pointValuesOf(catBlock)
      if (categories.length === 0 && values.length > 0) {
        categories = values.map((_, valueIndex) => String(valueIndex + 1))
      }
    }
    series.push({
      name: nameMatch ? decodeXmlEntities(nameMatch[1] ?? '').trim() : `系列 ${index + 1}`,
      values,
    })
  }
  if (series.length === 0) return null
  return { chartType: chartTypeOf(xml), title, categories, series }
}

function buildCacheXml(
  cacheTag: 'strCache' | 'numCache',
  values: readonly string[],
  preserve: string,
): string {
  const formatCode = /<c:formatCode>[\s\S]*?<\/c:formatCode>/.exec(preserve)?.[0] ?? ''
  const points = values
    .map((value, index) => `<c:pt idx="${index}"><c:v>${escapeXmlText(value)}</c:v></c:pt>`)
    .join('')
  return `<c:${cacheTag}>${formatCode}<c:ptCount val="${values.length}"/>${points}</c:${cacheTag}>`
}

function replaceCacheBlock(
  block: string,
  cacheTag: 'strCache' | 'numCache',
  values: readonly string[],
): string | null {
  const cacheRe = /<c:(strCache|numCache)\b[^>]*>[\s\S]*?<\/c:\1>/
  const match = cacheRe.exec(block)
  if (!match) return null
  return block.replace(match[0], buildCacheXml(cacheTag, values, match[0]))
}

/** 把新的标题、分类与系列数值写回图表 XML；仅支持编辑已有系列，不新增或删除系列。 */
export function patchPptxChartXml(xml: string, data: PptxChartData): string | null {
  if (!xml || !/<c:chartSpace\b/.test(xml)) return null
  if (!Array.isArray(data.categories) || !Array.isArray(data.series)) return null
  if (data.categories.length === 0 || data.categories.length > 10000) return null
  const originalSeries = xml.match(/<c:ser\b[^>]*>[\s\S]*?<\/c:ser>/g) ?? []
  if (originalSeries.length === 0 || originalSeries.length !== data.series.length) return null
  for (const series of data.series) {
    if (
      !series ||
      typeof series.name !== 'string' ||
      !Array.isArray(series.values) ||
      series.values.length !== data.categories.length ||
      series.values.some((value: unknown) => typeof value !== 'number' || !Number.isFinite(value))
    ) {
      return null
    }
  }
  let next = xml
  let seriesIndex = 0
  next = next.replace(/<c:ser\b[^>]*>[\s\S]*?<\/c:ser>/g, (seriesBlock) => {
    const target = data.series[seriesIndex]!
    seriesIndex += 1
    let updated = seriesBlock
    // 系列名称：保留原 strRef/strCache 结构，只替换缓存文本。
    updated = updated.replace(/(<c:tx\b[^>]*>[\s\S]*?<\/c:tx>)/, (txBlock) => {
      if (!/<c:v>[\s\S]*?<\/c:v>/.test(txBlock)) return txBlock
      let replaced = false
      return txBlock.replace(/<c:v>[\s\S]*?<\/c:v>/, () => {
        if (replaced) return `<c:v>${escapeXmlText(target.name)}</c:v>`
        replaced = true
        return `<c:v>${escapeXmlText(target.name)}</c:v>`
      })
    })
    if (seriesIndex === 1) {
      const catMatch = /(<c:(?:cat|xVal)\b[^>]*>)([\s\S]*?)(<\/c:(?:cat|xVal)>)/.exec(updated)
      if (!catMatch) return seriesBlock
      const inner = catMatch[2] ?? ''
      const cacheTag: 'strCache' | 'numCache' = /<c:numCache\b/.test(inner)
        ? 'numCache'
        : 'strCache'
      const categoryValues =
        cacheTag === 'numCache'
          ? data.categories.map((value) => {
              const numeric = Number(value)
              return Number.isFinite(numeric) ? String(numeric) : '0'
            })
          : data.categories
      const replaced = replaceCacheBlock(inner, cacheTag, categoryValues)
      if (!replaced) return seriesBlock
      updated =
        updated.slice(0, catMatch.index) +
        `${catMatch[1]}${replaced}${catMatch[3]}` +
        updated.slice(catMatch.index + catMatch[0].length)
    }
    const valMatch = /(<c:(?:val|yVal)\b[^>]*>)([\s\S]*?)(<\/c:(?:val|yVal)>)/.exec(updated)
    if (!valMatch) return seriesBlock
    const valInner = valMatch[2] ?? ''
    const replacedVal = replaceCacheBlock(
      valInner,
      'numCache',
      target.values.map((value) => String(Number(value.toFixed(10)))),
    )
    if (!replacedVal) return seriesBlock
    return (
      updated.slice(0, valMatch.index) +
      `${valMatch[1]}${replacedVal}${valMatch[3]}` +
      updated.slice(valMatch.index + valMatch[0].length)
    )
  })
  if (data.title.trim()) {
    if (/<c:title\b[^>]*>[\s\S]*?<\/c:title>/.test(next)) {
      next = next.replace(/(<c:title\b[^>]*>[\s\S]*?<\/c:title>)/, (titleBlock) =>
        titleBlock.replace(
          /(<a:t(?:\s[^>]*)?>)[\s\S]*?(<\/a:t>)/,
          (_, open, close) => `${open}${escapeXmlText(data.title.trim())}${close}`,
        ),
      )
    } else {
      // 原本无标题时在绘图区之前补一个标准标题节点，保证新填标题能真正写入图表。
      next = next.replace(
        /(<c:chart\b[^>]*>)([\s\S]*?)(<c:plotArea\b)/,
        (_, open: string, middle: string, plotArea: string) =>
          `${open}${middle}<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="zh-CN"/><a:t>${escapeXmlText(data.title.trim())}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>${plotArea}`,
      )
    }
  }
  return next
}

async function loadZipCtor() {
  const mod = await import('jszip')
  return mod.default
}

/** 批量写回 PPTX 图表数据；返回更新后的完整 pptx 字节。 */
export async function patchPptxChartData(
  buffer: ArrayBuffer | Uint8Array,
  edits: readonly PptxChartEdit[],
): Promise<{
  readonly bytes: Uint8Array | null
  readonly changed: number
  readonly reason?: PptxChartPatchReason
}> {
  if (edits.length === 0) {
    const bytes = buffer instanceof Uint8Array ? new Uint8Array(buffer) : new Uint8Array(buffer)
    return { bytes, changed: 0 }
  }
  let JSZipCtor
  try {
    JSZipCtor = await loadZipCtor()
  } catch {
    return { bytes: null, changed: 0, reason: 'zip-failed' }
  }
  let zip
  try {
    zip = await JSZipCtor.loadAsync(buffer)
  } catch {
    return { bytes: null, changed: 0, reason: 'zip-failed' }
  }
  let changed = 0
  for (const edit of edits) {
    const file = zip.file(edit.chartPath)
    if (!file) return { bytes: null, changed: 0, reason: 'chart-missing' }
    const xml = await file.async('string')
    const next = patchPptxChartXml(xml, edit.data)
    if (!next) return { bytes: null, changed: 0, reason: 'invalid-data' }
    if (next !== xml) {
      zip.file(edit.chartPath, next)
      changed += 1
    }
  }
  try {
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changed }
  } catch {
    return { bytes: null, changed: 0, reason: 'zip-failed' }
  }
}

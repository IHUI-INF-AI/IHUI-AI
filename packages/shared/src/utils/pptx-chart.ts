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

/** 把新的标题、分类与系列写回图表 XML；支持增删系列（新增系列沿用末尾系列模板并补零值）。 */
export function patchPptxChartXml(xml: string, data: PptxChartData): string | null {
  if (!xml || !/<c:chartSpace\b/.test(xml)) return null
  if (!Array.isArray(data.categories) || !Array.isArray(data.series)) return null
  if (data.categories.length === 0 || data.categories.length > 10000) return null
  if (data.series.length === 0 || data.series.length > 100) return null
  const originalSeries = xml.match(/<c:ser\b[^>]*>[\s\S]*?<\/c:ser>/g) ?? []
  if (originalSeries.length === 0) return null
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
  if (data.series.length > originalSeries.length) {
    const template = originalSeries[originalSeries.length - 1]!
    let extra = ''
    for (let index = originalSeries.length; index < data.series.length; index += 1) {
      let block = template
      block = block.replace(
        /<c:idx\b[^>]*\/>/,
        `<c:idx val="${index}"/>`,
      ).replace(/<c:order\b[^>]*\/>/, `<c:order val="${index}"/>`)
      block = block.replace(/(<c:tx\b[^>]*>[\s\S]*?<\/c:tx>)/, (txBlock) =>
        txBlock.replace(/<c:v>[\s\S]*?<\/c:v>/, `<c:v>${escapeXmlText(data.series[index]!.name)}</c:v>`),
      )
      const catMatch = /(<c:(?:cat|xVal)\b[^>]*>)([\s\S]*?)(<\/c:(?:cat|xVal)>)/.exec(block)
      if (catMatch) {
        const inner = catMatch[2] ?? ''
        const cacheTag: 'strCache' | 'numCache' = /<c:numCache\b/.test(inner) ? 'numCache' : 'strCache'
        const cats =
          cacheTag === 'numCache'
            ? data.categories.map((value) => {
                const numeric = Number(value)
                return Number.isFinite(numeric) ? String(numeric) : '0'
              })
            : data.categories
        const replacedCat = replaceCacheBlock(inner, cacheTag, cats)
        if (replacedCat) {
          block =
            block.slice(0, catMatch.index) +
            `${catMatch[1]}${replacedCat}${catMatch[3]}` +
            block.slice(catMatch.index + catMatch[0].length)
        }
      }
      const valMatch = /(<c:(?:val|yVal)\b[^>]*>)([\s\S]*?)(<\/c:(?:val|yVal)>)/.exec(block)
      if (valMatch) {
        const replacedVal = replaceCacheBlock(
          valMatch[2] ?? '',
          'numCache',
          data.categories.map(() => '0'),
        )
        if (replacedVal) {
          block =
            block.slice(0, valMatch.index) +
            `${valMatch[1]}${replacedVal}${valMatch[3]}` +
            block.slice(valMatch.index + valMatch[0].length)
        }
      }
      extra += block
    }
    const lastSeries = originalSeries[originalSeries.length - 1]!
    const at = next.lastIndexOf(lastSeries) + lastSeries.length
    next = next.slice(0, at) + extra + next.slice(at)
  } else if (data.series.length < originalSeries.length) {
    const drop = new Set(originalSeries.slice(data.series.length))
    next = next.replace(/<c:ser\b[^>]*>[\s\S]*?<\/c:ser>/g, (block) =>
      drop.has(block) ? '' : block,
    )
  }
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

function chartSeriesBlockXml(name: string, values: readonly number[]): string {
  const points = values
    .map((value, index) => `<c:pt idx="${index}"><c:v>${value}</c:v></c:pt>`)
    .join('')
  return `<c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:strRef><c:f>Sheet1!$B$1</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${escapeXmlText(name)}</c:v></c:pt></c:strCache></c:strRef></c:tx><c:cat><c:strRef><c:f>Sheet1!$A$2:$A$${values.length + 1}</c:f><c:strCache><c:ptCount val="${values.length}"/></c:strCache></c:strRef></c:cat><c:val><c:numRef><c:f>Sheet1!$B$2:$B$${values.length + 1}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${values.length}"/>${points}</c:numCache></c:numRef></c:val></c:ser>`
}

/** 从零构造可直接嵌入 pptx 的柱形图 XML（含缓存数据，无需嵌入工作簿即可显示）。 */
export function buildPptxChartXml(data: PptxChartData): string | null {
  if (!data.categories || data.categories.length === 0) return null
  if (!data.series || data.series.length === 0) return null
  for (const series of data.series) {
    if (!series || !series.values || series.values.length !== data.categories.length) return null
    if (series.values.some((value) => !Number.isFinite(value))) return null
  }
  const categories = data.categories
    .map((value, index) => `<c:pt idx="${index}"><c:v>${escapeXmlText(value)}</c:v></c:pt>`)
    .join('')
  const series = data.series
    .map((item, index) => {
      const block = chartSeriesBlockXml(item.name, item.values)
      return block
        .replace('<c:idx val="0"/>', `<c:idx val="${index}"/>`)
        .replace('<c:order val="0"/>', `<c:order val="${index}"/>`)
        .replace(
          /(<c:cat>[\s\S]*?<c:ptCount val="\d+"\/>)/,
          `$1${categories}`,
        )
    })
    .join('')
  const title = data.title.trim()
    ? `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${escapeXmlText(data.title.trim())}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>`
    : ''
  const chartType =
    data.chartType === 'line' ||
    data.chartType === 'area' ||
    data.chartType === 'radar' ||
    data.chartType === 'pie' ||
    data.chartType === 'doughnut'
      ? data.chartType
      : 'bar'
  const tag =
    chartType === 'bar'
      ? 'barChart'
      : chartType === 'line'
        ? 'lineChart'
        : chartType === 'area'
          ? 'areaChart'
          : chartType === 'radar'
            ? 'radarChart'
            : chartType === 'pie'
              ? 'pieChart'
              : 'doughnutChart'
  const isPie = chartType === 'pie' || chartType === 'doughnut'
  const groupAttrs =
    chartType === 'bar'
      ? '<c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>'
      : chartType === 'line'
        ? '<c:grouping val="standard"/><c:varyColors val="0"/>'
        : chartType === 'area'
          ? '<c:grouping val="standard"/><c:varyColors val="0"/>'
          : chartType === 'radar'
            ? '<c:radarStyle val="marker"/><c:varyColors val="0"/>'
            : '<c:varyColors val="0"/>'
  const axes = isPie
    ? ''
    : '<c:axId val="111111111"/><c:axId val="222222222"/>'
  const axisBlocks = isPie
    ? ''
    : '<c:catAx><c:axId val="111111111"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:crossAx val="222222222"/></c:catAx><c:valAx><c:axId val="222222222"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:crossAx val="111111111"/></c:valAx>'
  return `<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:chart>${title}<c:plotArea><c:layout/><c:${tag}>${groupAttrs}${series}${axes}</c:${tag}>${axisBlocks}</c:plotArea></c:chart></c:chartSpace>`
}

function chartBodyTypeBlock(xml: string): { tag: string; block: string } | null {
  const match = /<c:(barChart|bar3DChart|lineChart|pieChart|doughnutChart|areaChart|scatterChart|radarChart|bubbleChart)\b[^>]*>[\s\S]*?<\/c:\1>/.exec(
    xml,
  )
  return match ? { tag: match[1]!, block: match[0] } : null
}

/** 仅改图表类型：保留系列、标题与缓存数据，重建绘图区图表节点。 */
export function patchPptxChartTypeXml(xml: string, type: PptxChartType): string | null {
  if (!xml || !/<c:chartSpace\b/.test(xml) || type === 'unknown') return null
  const current = parsePptxChartXml(xml)
  if (!current) return null
  if (current.chartType === type) return xml
  const body = chartBodyTypeBlock(xml)
  if (!body) return null
  const seriesBlocks = body.block.match(/<c:ser\b[^>]*>[\s\S]*?<\/c:ser>/g) ?? []
  if (seriesBlocks.length === 0) return null
  const rebuilt = buildPptxChartXml({ ...current, chartType: type })
  if (!rebuilt) return null
  const rebuiltBody = chartBodyTypeBlock(rebuilt)
  if (!rebuiltBody) return null
  let nextBody = rebuiltBody.block
  const rebuiltSeries = nextBody.match(/<c:ser\b[^>]*>[\s\S]*?<\/c:ser>/g) ?? []
  let index = 0
  nextBody = nextBody.replace(/<c:ser\b[^>]*>[\s\S]*?<\/c:ser>/g, () => {
    const original = seriesBlocks[index]
    index += 1
    return original ?? rebuiltSeries[index - 1] ?? ''
  })
  return xml.replace(body.block, nextBody)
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

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import {
  parseXlsxChartAnchor,
  parseXlsxChartRange,
  patchXlsxCharts,
  readXlsxCharts,
  xlsxChartPreviewData,
  type XlsxChartDraft,
} from '../xlsx-chart'

async function makeWorkbook(options: { existingDrawing?: boolean } = {}): Promise<Uint8Array> {
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
  )
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="销售表" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  )
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
  )
  const drawingTag = options.existingDrawing ? '<drawing r:id="rId7"/>' : ''
  zip.file(
    'xl/worksheets/sheet1.xml',
    `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>月份</t></is></c><c r="B1" t="inlineStr"><is><t>销量</t></is></c></row></sheetData>${drawingTag}</worksheet>`,
  )
  if (options.existingDrawing) {
    zip.file(
      'xl/worksheets/_rels/sheet1.xml.rels',
      `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId7" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>`,
    )
    zip.file(
      'xl/drawings/drawing1.xml',
      `<?xml version="1.0" encoding="UTF-8"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"><xdr:twoCellAnchor/></xdr:wsDr>`,
    )
    zip.file(
      'xl/drawings/_rels/drawing1.xml.rels',
      `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`,
    )
  }
  return zip.generateAsync({ type: 'uint8array' })
}

const barChart: XlsxChartDraft = {
  id: 'chart-1',
  sheetName: '销售表',
  type: 'bar',
  title: '季度销量',
  range: 'A1:B4',
  anchor: { col: 4, row: 1 },
  widthCols: 10,
  heightRows: 16,
}

describe('xlsx-chart', () => {
  it('解析区域、锚点并生成图表预览数据', () => {
    expect(parseXlsxChartRange('a1:c4')?.normalized).toBe('A1:C4')
    expect(parseXlsxChartRange('A1:A4')).toBeNull()
    expect(parseXlsxChartAnchor('e2')).toEqual({ col: 4, row: 1 })
    expect(parseXlsxChartAnchor('bad')).toBeNull()
    const rows = [
      ['月份', '销量', '利润'],
      ['一月', '100', '30'],
      ['二月', '200', '50'],
    ]
    expect(xlsxChartPreviewData(rows, 'A1:C3', 'bar')).toEqual({
      categories: ['一月', '二月'],
      series: [
        { name: '销量', values: [100, 200] },
        { name: '利润', values: [30, 50] },
      ],
    })
    expect(xlsxChartPreviewData(rows, 'A1:C3', 'pie')?.series).toHaveLength(1)
    expect(xlsxChartPreviewData(rows, 'A1:C3', 'doughnut')?.series).toHaveLength(1)
  })

  it('为工作表生成图表、绘图、关系与内容类型并支持同一工作表添加多个图表', async () => {
    const original = await makeWorkbook()
    const first = await patchXlsxCharts(original, [barChart])
    expect(first.reason).toBeUndefined()
    expect(first.changedCharts).toBe(1)
    const zip = await JSZip.loadAsync(first.bytes!)
    const chartXml = await zip.file('xl/charts/chart1.xml')!.async('string')
    expect(chartXml).toContain('<c:barChart>')
    expect(chartXml).toContain('&apos;销售表&apos;!$B$2:$B$4')
    expect(chartXml).toContain('季度销量')
    const drawingXml = await zip.file('xl/drawings/drawing1.xml')!.async('string')
    expect(drawingXml).toContain('<xdr:col>4</xdr:col>')
    expect(drawingXml).toContain('<xdr:row>1</xdr:row>')
    expect(drawingXml).toContain('r:id="rId1"')
    const sheetXml = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
    expect(sheetXml).toContain('<drawing r:id="rId1"/>')
    expect(await zip.file('xl/worksheets/_rels/sheet1.xml.rels')!.async('string')).toContain(
      'Target="../drawings/drawing1.xml"',
    )
    expect(await zip.file('xl/drawings/_rels/drawing1.xml.rels')!.async('string')).toContain(
      'Target="../charts/chart1.xml"',
    )
    const types = await zip.file('[Content_Types].xml')!.async('string')
    expect(types).toContain('/xl/charts/chart1.xml')
    expect(types).toContain('/xl/drawings/drawing1.xml')

    const second = await patchXlsxCharts(first.bytes!, [
      { ...barChart, id: 'chart-2', type: 'line', title: '销量趋势', range: 'A1:B3' },
    ])
    expect(second.reason).toBeUndefined()
    const zip2 = await JSZip.loadAsync(second.bytes!)
    expect(zip2.file('xl/drawings/drawing2.xml')).toBeNull()
    const drawing2 = await zip2.file('xl/drawings/drawing1.xml')!.async('string')
    expect(drawing2.match(/<xdr:twoCellAnchor\b/g)).toHaveLength(2)
    expect(drawing2).toContain('r:id="rId2"')
    expect(await zip2.file('xl/drawings/_rels/drawing1.xml.rels')!.async('string')).toContain(
      'Target="../charts/chart2.xml"',
    )
    expect(await zip2.file('xl/worksheets/sheet1.xml')!.async('string')).toContain(
      '<drawing r:id="rId1"/>',
    )
  })

  it('复用工作表已有绘图部件追加图表，不重复挂接 drawing 标签', async () => {
    const original = await makeWorkbook({ existingDrawing: true })
    const result = await patchXlsxCharts(original, [barChart])
    expect(result.reason).toBeUndefined()
    const zip = await JSZip.loadAsync(result.bytes!)
    expect(zip.file('xl/drawings/drawing2.xml')).toBeNull()
    const drawing = await zip.file('xl/drawings/drawing1.xml')!.async('string')
    expect(drawing.match(/<xdr:twoCellAnchor\b/g)).toHaveLength(2)
    expect(await zip.file('xl/drawings/_rels/drawing1.xml.rels')!.async('string')).toContain(
      'Target="../charts/chart1.xml"',
    )
    const sheet = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
    expect(sheet.match(/<drawing\b/g)).toHaveLength(1)
    expect(sheet).toContain('r:id="rId7"')
  })

  it('读取并更新已有图表：类型、标题、区域与锚点写回原图表部件', async () => {
    const original = await makeWorkbook()
    const added = await patchXlsxCharts(original, [barChart])
    const drafts = await readXlsxCharts(added.bytes!)
    expect(drafts).toHaveLength(1)
    const existing = drafts[0]!
    expect(existing).toMatchObject({
      sheetName: '销售表',
      type: 'bar',
      title: '季度销量',
      range: 'A1:B4',
      anchor: { col: 4, row: 1 },
      chartPath: 'xl/charts/chart1.xml',
      drawingPath: 'xl/drawings/drawing1.xml',
      chartRid: 'rId1',
    })

    const updated = await patchXlsxCharts(added.bytes!, [
      {
        ...existing,
        type: 'line',
        title: '销量趋势',
        range: 'A1:B3',
        anchor: { col: 1, row: 6 },
        widthCols: 8,
        heightRows: 12,
      },
    ])
    expect(updated.reason).toBeUndefined()
    expect(updated.changedCharts).toBe(1)
    const zip = await JSZip.loadAsync(updated.bytes!)
    expect(zip.file('xl/charts/chart2.xml')).toBeNull()
    const chartXml = await zip.file('xl/charts/chart1.xml')!.async('string')
    expect(chartXml).toContain('<c:lineChart>')
    expect(chartXml).toContain('销量趋势')
    expect(chartXml).toContain('&apos;销售表&apos;!$B$2:$B$3')
    const drawing = await zip.file('xl/drawings/drawing1.xml')!.async('string')
    expect(drawing.match(/<xdr:twoCellAnchor\b/g)).toHaveLength(1)
    expect(drawing).toContain('<xdr:col>1</xdr:col>')
    expect(drawing).toContain('<xdr:row>6</xdr:row>')
    expect(drawing).toContain('name="销量趋势"')
    const reread = await readXlsxCharts(updated.bytes!)
    expect(reread[0]).toMatchObject({
      type: 'line',
      title: '销量趋势',
      range: 'A1:B3',
      anchor: { col: 1, row: 6 },
      widthCols: 8,
      heightRows: 12,
    })
  })

  it('删除已有图表时清理绘图锚点、关系与图表部件', async () => {
    const original = await makeWorkbook()
    const added = await patchXlsxCharts(original, [barChart])
    const existing = (await readXlsxCharts(added.bytes!))[0]!
    const removed = await patchXlsxCharts(
      added.bytes!,
      [],
      [
        {
          chartPath: existing.chartPath!,
          drawingPath: existing.drawingPath!,
          chartRid: existing.chartRid!,
        },
      ],
    )
    expect(removed.reason).toBeUndefined()
    expect(removed.changedCharts).toBe(1)
    const zip = await JSZip.loadAsync(removed.bytes!)
    expect(zip.file('xl/charts/chart1.xml')).toBeNull()
    const drawing = await zip.file('xl/drawings/drawing1.xml')!.async('string')
    expect(drawing).not.toContain('<xdr:twoCellAnchor')
    const rels = await zip.file('xl/drawings/_rels/drawing1.xml.rels')!.async('string')
    expect(rels).not.toContain('charts/chart1.xml')
    const types = await zip.file('[Content_Types].xml')!.async('string')
    expect(types).not.toContain('/xl/charts/chart1.xml')
    expect(await readXlsxCharts(removed.bytes!)).toEqual([])
  })

  it('环形图生成 doughnutChart 且仅取单系列，读取回类型并支持改回柱状图', async () => {
    const original = await makeWorkbook()
    const added = await patchXlsxCharts(original, [
      { ...barChart, type: 'doughnut', title: '销量占比' },
    ])
    expect(added.reason).toBeUndefined()
    const zip = await JSZip.loadAsync(added.bytes!)
    const chartXml = await zip.file('xl/charts/chart1.xml')!.async('string')
    expect(chartXml).toContain('<c:doughnutChart>')
    expect(chartXml).toContain('<c:holeSize val="50"/>')
    expect(chartXml).not.toContain('<c:catAx>')
    expect(chartXml.match(/<c:ser\b/g)).toHaveLength(1)
    const drafts = await readXlsxCharts(added.bytes!)
    expect(drafts[0]).toMatchObject({ type: 'doughnut', title: '销量占比' })

    const updated = await patchXlsxCharts(added.bytes!, [
      { ...drafts[0]!, type: 'bar', title: '销量占比' },
    ])
    expect(updated.reason).toBeUndefined()
    const zip2 = await JSZip.loadAsync(updated.bytes!)
    const chartXml2 = await zip2.file('xl/charts/chart1.xml')!.async('string')
    expect(chartXml2).toContain('<c:barChart>')
    expect(chartXml2).not.toContain('<c:doughnutChart>')
  })

  it('瀑布图生成堆叠柱双系列并可读回 waterfall 类型', async () => {
    const original = await makeWorkbook()
    const result = await patchXlsxCharts(original, [
      { ...barChart, type: 'waterfall', title: '累计销量', anchor: { col: 4, row: 1 } },
    ])
    expect(result.reason).toBeUndefined()
    const zip = await JSZip.loadAsync(result.bytes!)
    const chartXml = await zip.file('xl/charts/chart1.xml')!.async('string')
    expect(chartXml).toContain('<c:barChart><c:barDir val="col"/><c:grouping val="stacked"/>')
    expect(chartXml.match(/<c:ser>/g)).toHaveLength(2)
    expect(chartXml).toContain('<c:numLit>')
    const drafts = await readXlsxCharts(result.bytes!)
    expect(drafts[0]).toMatchObject({ type: 'waterfall', title: '累计销量' })
  })

  it('横向条形图/散点图/气泡图/雷达图生成对应图表 XML 并可读回类型', async () => {
    const original = await makeWorkbook()
    const cases = [
      { type: 'barH' as const, range: 'A1:B4', expectTag: '<c:barChart><c:barDir val="bar"/>' },
      { type: 'scatter' as const, range: 'A1:C4', expectTag: '<c:scatterChart>' },
      { type: 'bubble' as const, range: 'A1:C4', expectTag: '<c:bubbleChart>' },
      { type: 'radar' as const, range: 'A1:B4', expectTag: '<c:radarChart>' },
    ]
    for (const item of cases) {
      const result = await patchXlsxCharts(original, [
        {
          ...barChart,
          type: item.type,
          range: item.range,
          title: item.type,
          anchor: { col: 4, row: 1 },
        },
      ])
      expect(result.reason).toBeUndefined()
      const zip = await JSZip.loadAsync(result.bytes!)
      const chartXml = await zip.file('xl/charts/chart1.xml')!.async('string')
      expect(chartXml).toContain(item.expectTag)
      if (item.type === 'bubble') expect(chartXml).toContain('<c:bubbleSize>')
      if (item.type === 'scatter' || item.type === 'bubble') {
        expect(chartXml).not.toContain('<c:catAx>')
        expect(chartXml.match(/<c:valAx>/g)).toHaveLength(2)
      }
      const drafts = await readXlsxCharts(result.bytes!)
      expect(drafts[0]).toMatchObject({ type: item.type, title: item.type })
    }
  })

  it('拒绝非法数据区域且不破坏工作簿', async () => {
    const original = await makeWorkbook()
    const result = await patchXlsxCharts(original, [{ ...barChart, range: 'bad' }])
    expect(result.bytes).toBeNull()
    expect(result.reason).toBe('invalid-cell')
  })
})

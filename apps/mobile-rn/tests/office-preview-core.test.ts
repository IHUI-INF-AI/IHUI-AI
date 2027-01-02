// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * RN 办公只读预览纯函数层回归：A4 分页、查找高亮分段、三种格式只读模型与缩放规则单一来源。
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  buildDocxPreviewModel,
  buildPptxPreviewModel,
  buildXlsxPreviewModel,
  normalizePreviewColor,
  type PptxPreviewModel,
} from '../src/components/office-preview/office-preview-model'
import {
  docxPageMetrics,
  docxPaperSizePt,
  estimateTextWidthPt,
  pageIndexForParagraphOffset,
  pageIndexForTableRow,
  paginateDocxDocument,
  type DocxPageItem,
} from '../src/components/office-preview/office-preview-pagination'
import {
  findDocxMatches,
  findPptxMatches,
  findTextOccurrences,
  findXlsxMatches,
  splitTextByHighlights,
} from '../src/components/office-preview/office-preview-find'
import {
  OFFICE_PREVIEW_ZOOM_DEFAULT,
  OFFICE_PREVIEW_ZOOM_MAX,
  OFFICE_PREVIEW_ZOOM_MIN,
  clampOfficePreviewZoom,
  officePreviewZoomStorageKey,
} from '@ihui/shared/utils/office-preview-zoom'
import type { DocxPageLayout } from '@ihui/shared/utils/docx-revision'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..', '..')
const FIXTURES = join(HERE, '__fixtures__')

function fixtureBytes(name: string): Uint8Array {
  const base64 = readFileSync(join(FIXTURES, name), 'utf8').trim()
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}

const A4_LAYOUT: DocxPageLayout = {
  paper: 'A4',
  orientation: 'portrait',
  margin: 'normal',
  margins: { top: 1440, right: 1800, bottom: 1440, left: 1800 },
  backgroundColor: null,
  pageBorders: null,
  header: '',
  footer: '',
  pageNumber: false,
  pageNumberFormat: 'decimal',
  pageNumberStart: null,
  differentFirstPage: false,
  firstHeader: '',
  firstFooter: '',
  differentOddEvenPages: false,
  evenHeader: '',
  evenFooter: '',
  verticalAlignment: 'top',
  mirrorMargins: false,
  gutter: 0,
  headerDistance: 851,
  footerDistance: 992,
  lineNumbering: null,
  watermark: '',
  columns: 1,
  sections: [],
}

describe('DOCX A4 纸面与分页', () => {
  it('A4/A3/Letter 与横向按磅换算，保留页边距（缇 ÷ 20）', () => {
    expect(docxPaperSizePt(A4_LAYOUT)).toEqual({ width: 595.28, height: 841.89 })
    expect(docxPaperSizePt({ ...A4_LAYOUT, orientation: 'landscape' })).toEqual({
      width: 841.89,
      height: 595.28,
    })
    expect(docxPaperSizePt({ ...A4_LAYOUT, paper: 'Letter' })).toEqual({ width: 612, height: 792 })
    const metrics = docxPageMetrics(A4_LAYOUT)
    expect(metrics.marginTopPt).toBe(72)
    expect(metrics.marginLeftPt).toBe(90)
    expect(metrics.contentWidthPt).toBeCloseTo(415.28, 2)
    expect(metrics.contentHeightPt).toBeCloseTo(697.89, 2)
  })

  it('异常页边距回落到 Word 中文默认，不会算出负的内容区', () => {
    const metrics = docxPageMetrics({
      ...A4_LAYOUT,
      margins: { top: 40000, right: 40000, bottom: 40000, left: 40000 },
    })
    expect(metrics.marginLeftPt).toBe(90)
    expect(metrics.contentWidthPt).toBeGreaterThan(300)
  })

  it('字符宽度估算：中文按 1 个字号、拉丁按 0.55、空格 0.3', () => {
    expect(estimateTextWidthPt('中', 10)).toBe(10)
    expect(estimateTextWidthPt('ab', 10)).toBeCloseTo(11, 5)
    expect(estimateTextWidthPt('a b', 10)).toBeCloseTo(14, 5)
    expect(estimateTextWidthPt('', 10)).toBe(0)
  })

  it('从真实 DOCX 样本构建只读模型：正文段落、run 样式、A4 页面设置与表格', async () => {
    const model = await buildDocxPreviewModel(fixtureBytes('office-preview-sample.docx.b64'))
    expect(model.kind).toBe('docx')
    expect(model.pageLayout.paper).toBe('A4')
    expect(model.bodyParagraphIndexes.length).toBe(27)
    const title = model.paragraphByIndex.get(0)!
    expect(title.text).toBe('季度经营报告')
    expect(title.bold).toBe(true)
    expect(title.fontSizePt).toBe(16)
    expect(title.runs[0]?.text).toBe('季度经营报告')
    expect(model.tables).toHaveLength(1)
    expect(model.tables[0]?.rows[0]).toEqual(['项目', '金额'])
    expect(model.tables[0]?.rows[1]).toEqual(['查找目标', '1200'])
  })

  it('多页分页：页数大于 1，正文每段逐字符完整且只出现一次，表格行不丢不重', async () => {
    const model = await buildDocxPreviewModel(fixtureBytes('office-preview-sample.docx.b64'))
    const { pages, metrics } = paginateDocxDocument(model)
    expect(pages.length).toBeGreaterThan(1)
    expect(metrics.pageWidthPt).toBeCloseTo(595.28, 2)

    const paragraphText = new Map<number, string>()
    const tableRows = new Set<string>()
    for (const page of pages) {
      for (const item of page) {
        if (item.type === 'paragraph') {
          const paragraph = model.paragraphByIndex.get(item.paragraphIndex)!
          expect(item.textEnd).toBeGreaterThan(item.textStart)
          paragraphText.set(
            item.paragraphIndex,
            (paragraphText.get(item.paragraphIndex) ?? '') +
              paragraph.text.slice(item.textStart, item.textEnd),
          )
        } else {
          for (let row = item.rowStart; row < item.rowEnd; row += 1) {
            const key = `${item.tableIndex}:${row}`
            expect(tableRows.has(key)).toBe(false)
            tableRows.add(key)
          }
        }
      }
    }
    for (const paragraphIndex of model.bodyParagraphIndexes) {
      expect(paragraphText.get(paragraphIndex)).toBe(
        model.paragraphByIndex.get(paragraphIndex)?.text,
      )
    }
    expect(tableRows.size).toBe(model.tables[0]?.rows.length)
    expect(pageIndexForParagraphOffset(pages, 0, 0)).toBe(0)
    expect(pageIndexForTableRow(pages, 0, 1)).toBe(pages.length - 1)
  })

  it('超长单段在空页上按可容纳行数切开，跨页续排', async () => {
    const model = await buildDocxPreviewModel(fixtureBytes('office-preview-sample.docx.b64'))
    const longParagraph = { ...model.paragraphs[1]!, text: '测试段落内容。'.repeat(400) }
    const synthetic = {
      ...model,
      paragraphs: [longParagraph],
      paragraphByIndex: new Map([[0, { ...longParagraph, paragraphIndex: 0 }]]),
      bodyParagraphIndexes: [0],
      tables: [],
    }
    const { pages } = paginateDocxDocument(synthetic)
    expect(pages.length).toBeGreaterThan(1)
    const slices: DocxPageItem[] = pages.flat()
    const rejoined = slices
      .filter(
        (item): item is Extract<DocxPageItem, { type: 'paragraph' }> => item.type === 'paragraph',
      )
      .map((item) => longParagraph.text.slice(item.textStart, item.textEnd))
      .join('')
    expect(rejoined).toBe(longParagraph.text)
  })
})

describe('预览内查找与分段高亮', () => {
  it('大小写不敏感、互不重叠地定位全部出现', () => {
    expect(findTextOccurrences('Abc abc ABC', 'abc')).toEqual([
      { start: 0, end: 3 },
      { start: 4, end: 7 },
      { start: 8, end: 11 },
    ])
    expect(findTextOccurrences('abc', '   ')).toEqual([])
    expect(findTextOccurrences('abc', 'zzz')).toEqual([])
  })

  it('按命中区间把文本切成普通/命中/当前命中片段', () => {
    expect(
      splitTextByHighlights('hello world', [
        { start: 0, end: 5 },
        { start: 6, end: 11, active: true },
      ]),
    ).toEqual([
      { text: 'hello', highlight: 'match' },
      { text: ' ', highlight: 'none' },
      { text: 'world', highlight: 'active' },
    ])
    expect(splitTextByHighlights('plain', [])).toEqual([{ text: 'plain', highlight: 'none' }])
    expect(splitTextByHighlights('', [{ start: 0, end: 1 }])).toEqual([])
  })

  it('DOCX 查找：命中表格中的关键词并定位到所在页；正文关键词可上一条/下一条遍历', async () => {
    const model = await buildDocxPreviewModel(fixtureBytes('office-preview-sample.docx.b64'))
    const { pages } = paginateDocxDocument(model)
    const tableMatches = findDocxMatches(model, pages, '查找目标')
    expect(tableMatches).toHaveLength(1)
    expect(tableMatches[0]).toMatchObject({ source: 'table', tableIndex: 0, row: 1, col: 0 })
    expect(tableMatches[0]!.pageIndex).toBe(pages.length - 1)

    const bodyMatches = findDocxMatches(model, pages, '正文内容')
    expect(bodyMatches).toHaveLength(26)
    expect(bodyMatches[0]!.pageIndex).toBe(0)
    expect(bodyMatches[bodyMatches.length - 1]!.pageIndex).toBeGreaterThanOrEqual(
      bodyMatches[0]!.pageIndex,
    )
  })

  it('PPTX / XLSX 只读模型与查找：幻灯片文本块、工作表单元格', async () => {
    const pptxModel: PptxPreviewModel = await buildPptxPreviewModel(
      fixtureBytes('office-preview-sample.pptx.b64'),
    )
    expect(pptxModel.kind).toBe('pptx')
    expect(pptxModel.slides).toHaveLength(2)
    expect(pptxModel.slides[0]?.blocks.map((block) => block.text)).toEqual(['旧标题', '旧正文'])
    expect(pptxModel.slides[1]?.blocks.map((block) => block.text)).toEqual(['第二页内容'])
    expect(pptxModel.slides[0]?.blocks[0]?.key).toBe('pptx:0:block:0')
    const pptxMatches = findPptxMatches(pptxModel, '正文')
    expect(pptxMatches).toHaveLength(1)
    expect(pptxMatches[0]).toMatchObject({
      pageIndex: 0,
      blockKey: 'pptx:0:block:1',
      start: 1,
      end: 3,
    })

    const xlsxModel = await buildXlsxPreviewModel(fixtureBytes('office-preview-sample.xlsx.b64'))
    expect(xlsxModel.kind).toBe('xlsx')
    expect(xlsxModel.sheets.map((sheet) => sheet.name)).toEqual(['销售表', '库存表'])
    expect(xlsxModel.sheets[0]?.rows[0]).toEqual(['产品', '销量'])
    expect(xlsxModel.sheets[0]?.rows[2]).toEqual(['查找目标', '88'])
    const xlsxMatches = findXlsxMatches(xlsxModel, '查找目标')
    expect(xlsxMatches).toHaveLength(1)
    expect(xlsxMatches[0]).toMatchObject({ pageIndex: 0, row: 2, col: 0 })
  })

  it('颜色归一化：#RRGGBB 大写，非法值丢弃', () => {
    expect(normalizePreviewColor('ff0000')).toBe('#FF0000')
    expect(normalizePreviewColor('#2563eb')).toBe('#2563EB')
    expect(normalizePreviewColor(null)).toBeUndefined()
    expect(normalizePreviewColor('red')).toBeUndefined()
  })
})

describe('缩放规则单一来源（Web 与 RN 共用 packages/shared）', () => {
  it('共享常量：40%–200%、10% 步进、默认 100%，按文件记忆的存储键两端同源', () => {
    expect(OFFICE_PREVIEW_ZOOM_MIN).toBe(0.4)
    expect(OFFICE_PREVIEW_ZOOM_MAX).toBe(2)
    expect(OFFICE_PREVIEW_ZOOM_DEFAULT).toBe(1)
    expect(clampOfficePreviewZoom(9)).toBe(2)
    expect(clampOfficePreviewZoom(0.01)).toBe(0.4)
    expect(officePreviewZoomStorageKey('docx', 'file-1')).toBe('ihui:file-viewer:docx-zoom:file-1')
    expect(officePreviewZoomStorageKey('office', 'file-1')).toBe(
      'ihui:file-viewer:office-zoom:file-1',
    )
  })

  it('Web 缩放条与查看器都从共享模块取规则，不再各写一份常量/存储键', () => {
    const webZoomBar = readFileSync(
      join(ROOT, 'apps/web/src/components/media/docx-zoom-bar.tsx'),
      'utf8',
    )
    const webViewer = readFileSync(
      join(ROOT, 'apps/web/src/components/media/file-viewer-dialog.tsx'),
      'utf8',
    )
    expect(webZoomBar).toContain("from '@ihui/shared/utils/office-preview-zoom'")
    expect(webZoomBar).not.toMatch(/export const DOCX_ZOOM_MIN = 0\.4/)
    expect(webZoomBar).not.toMatch(/Math\.min\(DOCX_ZOOM_MAX, Math\.max\(DOCX_ZOOM_MIN/)
    expect(webViewer).toContain("from '@ihui/shared/utils/office-preview-zoom'")
    expect(webViewer).toContain("officePreviewZoomStorageKey('docx'")
    expect(webViewer).toContain("officePreviewZoomStorageKey('office'")
    expect(webViewer).not.toContain('`ihui:file-viewer:docx-zoom:')
    expect(webViewer).not.toContain('`ihui:file-viewer:office-zoom:')
  })

  it('RN 只读预览的缩放条、记忆 Hook 与共享模块同源', () => {
    const zoomBar = readFileSync(
      join(HERE, '../src/components/office-preview/OfficePreviewZoomBar.tsx'),
      'utf8',
    )
    const zoomHook = readFileSync(
      join(HERE, '../src/components/office-preview/useOfficePreviewZoom.ts'),
      'utf8',
    )
    const preview = readFileSync(
      join(HERE, '../src/components/office-preview/OfficeReadOnlyPreview.tsx'),
      'utf8',
    )
    expect(zoomBar).toContain("from '@ihui/shared/utils/office-preview-zoom'")
    expect(zoomBar).not.toMatch(/export const OFFICE_PREVIEW_ZOOM_MIN = 0\.4/)
    expect(zoomHook).toContain('officePreviewZoomStorageKey')
    expect(zoomHook).toContain('clampOfficePreviewZoom')
    expect(preview).toContain('computeOfficePreviewPresetZoom')
    // 双指捏合换算统一走共享 pinchOfficePreviewZoom（内部 clamp 到 40%–200%），组件内不自己算
    expect(preview).toContain('pinchOfficePreviewZoom')
  })
})

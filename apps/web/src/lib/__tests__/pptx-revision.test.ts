// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { parsePptx, parsePptxVisual } from '@/components/media/pptx-visual-parser'
import { extractPptxEditorSeed, patchPptxEdits, patchPptxText } from '../pptx-revision'

function textShapeXml(id: number, name: string, text: string, size = 2000): string {
  return `<p:sp>
    <p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
    <p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="12192000" cy="6858000"/></a:xfrm></p:spPr>
    <p:txBody><a:bodyPr/><a:lstStyle/><a:p>
      <a:r><a:rPr lang="zh-CN" sz="${size}" b="1"/><a:t>${text}</a:t></a:r>
    </a:p></p:txBody>
  </p:sp>`
}

function slideXml(shapes: string): string {
  return `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
    xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
    xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
    <p:cSld><p:spTree>${shapes}</p:spTree></p:cSld>
  </p:sld>`
}

function tableCellXml(text: string, attrs = 'lang="zh-CN" sz="1400"'): string {
  return `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr ${attrs}/><a:t>${text}</a:t></a:r></a:p></a:txBody><a:tcPr/></a:tc>`
}

function tableXml(): string {
  return `<p:graphicFrame>
    <p:nvGraphicFramePr><p:cNvPr id="9" name="销售表"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>
    <p:xfrm><a:off x="1000000" y="2400000"/><a:ext cx="6000000" cy="2000000"/></p:xfrm>
    <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">
      <a:tbl>
        <a:tblPr firstRow="1"/>
        <a:tblGrid><a:gridCol w="3000000"/><a:gridCol w="3000000"/></a:tblGrid>
        <a:tr h="1000000">
          ${tableCellXml('季度', 'lang="zh-CN" sz="1400" b="1"')}
          ${tableCellXml('销售额', 'lang="zh-CN" sz="1400" b="1"')}
        </a:tr>
        <a:tr h="1000000">
          ${tableCellXml('一季度')}
          ${tableCellXml('1200', 'lang="zh-CN" sz="1100" i="1"')}
        </a:tr>
      </a:tbl>
    </a:graphicData></a:graphic>
  </p:graphicFrame>`
}

async function makeTablePptx(): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file(
    'ppt/presentation.xml',
    `<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
      xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
      <p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst>
      <p:sldSz cx="12192000" cy="6858000"/>
    </p:presentation>`,
  )
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
    </Relationships>`,
  )
  zip.file(
    'ppt/slides/slide1.xml',
    slideXml(`${textShapeXml(2, '标题 1', '销售概览', 3200)}${tableXml()}`),
  )
  return zip.generateAsync({ type: 'arraybuffer' })
}

async function makePptx(): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file(
    'ppt/presentation.xml',
    `<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
      xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
      <p:sldIdLst><p:sldId id="256" r:id="rId1"/><p:sldId id="257" r:id="rId2"/></p:sldIdLst>
      <p:sldSz cx="12192000" cy="6858000"/>
    </p:presentation>`,
  )
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
      <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/>
    </Relationships>`,
  )
  zip.file(
    'ppt/slides/slide1.xml',
    slideXml(`${textShapeXml(2, '标题 1', '旧标题', 3600)}${textShapeXml(3, '正文 1', '旧正文')}`),
  )
  zip.file('ppt/slides/slide2.xml', slideXml(textShapeXml(2, '正文 1', '第二页内容')))
  return zip.generateAsync({ type: 'arraybuffer' })
}

describe('pptx-revision', () => {
  it('提取每页文本框与段落文本，缺失文本框时用默认名兜底', async () => {
    const seed = await extractPptxEditorSeed(await makePptx())
    expect(seed.reason).toBeUndefined()
    expect(seed.slides).toHaveLength(2)
    expect(seed.slides[0]?.blocks.map((block) => block.name)).toEqual(['标题 1', '正文 1'])
    expect(seed.slides[0]?.blocks[0]?.text).toBe('旧标题')
    expect(seed.slides[0]?.blocks[0]?.style).toEqual({
      fontSizePt: 36,
      bold: true,
      italic: false,
      underline: false,
      color: '#111827',
      align: 'left',
    })
    expect(seed.slides[0]?.title).toBe('旧标题')
    expect(seed.slides[1]?.blocks[0]?.text).toBe('第二页内容')
  })

  it('写回多段文本并保留首个 run 的字号与加粗，其他文本框不变', async () => {
    const original = await makePptx()
    const result = await patchPptxText(original, [
      { slideIndex: 1, sourceIndex: 0, text: '新标题\n第二段' },
    ])
    expect(result.reason).toBeUndefined()
    expect(result.changed).toBe(1)
    expect(result.bytes).toBeInstanceOf(Uint8Array)

    const deck = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    const title = deck.slides[0]?.shapes[0]
    expect(title?.kind).toBe('text')
    if (title?.kind !== 'text') return
    expect(title.paragraphs.map((p) => p.runs.map((r) => r.text).join(''))).toEqual([
      '新标题',
      '第二段',
    ])
    expect(title.paragraphs[0]?.runs[0]?.sizePt).toBe(36)
    expect(title.paragraphs[0]?.runs[0]?.bold).toBe(true)
    const body = deck.slides[0]?.shapes[1]
    expect(body?.kind === 'text' && body.paragraphs[0]?.runs[0]?.text).toBe('旧正文')

    const zip = await JSZip.loadAsync(result.bytes!)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('sz="3600"')
    expect(slideXml).toContain('b="1"')
    expect(slideXml).toContain('新标题')
    expect(slideXml).not.toContain('xml:space')
    const outline = await parsePptx(result.bytes!.buffer as ArrayBuffer)
    expect(outline[0]?.text).toContain('新标题')
    expect(outline[0]?.text).toContain('第二段')
  })

  it('写回字号、加粗、斜体、下划线与颜色，未改的文本框保持原样', async () => {
    const original = await makePptx()
    const result = await patchPptxEdits(original, {
      textEdits: [
        {
          slideIndex: 1,
          sourceIndex: 0,
          text: '新标题',
          style: {
            fontSizePt: 28,
            bold: false,
            italic: true,
            underline: true,
            color: '#c00000',
            align: 'center',
          },
        },
      ],
    })
    expect(result.reason).toBeUndefined()
    expect(result.changed).toBe(1)

    const deck = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    const title = deck.slides[0]?.shapes[0]
    expect(title?.kind).toBe('text')
    if (title?.kind !== 'text') return
    const paragraph = title.paragraphs[0]
    expect(paragraph?.align).toBe('center')
    expect(paragraph?.runs[0]).toMatchObject({
      text: '新标题',
      sizePt: 28,
      bold: false,
      italic: true,
      underline: true,
      color: '#C00000',
    })
    const body = deck.slides[0]?.shapes[1]
    expect(body?.kind === 'text' && body.paragraphs[0]?.runs[0]?.text).toBe('旧正文')

    const zip = await JSZip.loadAsync(result.bytes!)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('sz="2800"')
    expect(slideXml).toContain('b="0"')
    expect(slideXml).toContain('i="1"')
    expect(slideXml).toContain('u="sng"')
    expect(slideXml).toContain('val="C00000"')
    expect(slideXml).toContain('algn="ctr"')
  })

  it('只改段落对齐时保留原字号与加粗，不影响其他文本框', async () => {
    const original = await makePptx()
    const result = await patchPptxEdits(original, {
      textEdits: [{ slideIndex: 1, sourceIndex: 0, text: '旧标题', style: { align: 'right' } }],
    })
    expect(result.reason).toBeUndefined()

    const deck = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    const title = deck.slides[0]?.shapes[0]
    expect(title?.kind).toBe('text')
    if (title?.kind !== 'text') return
    expect(title.paragraphs[0]?.align).toBe('right')
    expect(title.paragraphs[0]?.runs[0]).toMatchObject({
      text: '旧标题',
      sizePt: 36,
      bold: true,
    })
    const zip = await JSZip.loadAsync(result.bytes!)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('sz="3600"')
    expect(slideXml).toContain('b="1"')
    expect(slideXml).toContain('algn="r"')
    expect(slideXml).not.toContain('xml:space')
  })

  it('空编辑不计变更，结构错误返回可读原因', async () => {
    const original = await makePptx()
    const noop = await patchPptxText(original, [])
    expect(noop.changed).toBe(0)
    expect(noop.bytes?.byteLength).toBe(original.byteLength)
    const missing = await patchPptxText(original, [
      { slideIndex: 9, sourceIndex: 0, text: '不存在' },
    ])
    expect(missing.reason).toBe('slide-missing')
    expect(missing.bytes).toBeUndefined()
    const broken = await extractPptxEditorSeed(new ArrayBuffer(8))
    expect(broken.reason).toBe('zip-failed')
  })

  it('提取表格行列与单元格段落文本，和文本框一起进入编辑种子', async () => {
    const seed = await extractPptxEditorSeed(await makeTablePptx())
    expect(seed.reason).toBeUndefined()
    expect(seed.slides).toHaveLength(1)
    expect(seed.slides[0]?.blocks[0]?.text).toBe('销售概览')
    const table = seed.slides[0]?.tables[0]
    expect(table?.name).toBe('销售表')
    expect(table?.rowCount).toBe(2)
    expect(table?.colCount).toBe(2)
    expect(table?.cells.map((cell) => cell.text)).toEqual(['季度', '销售额', '一季度', '1200'])
    expect(table?.cells[3]?.name).toBe('第 2 行第 2 列')
    expect(seed.slides[0]?.otherShapeCount).toBe(0)
  })

  it('同一页同时写回文本框与表格单元格，保留单元格字体样式且其他单元格不变', async () => {
    const original = await makeTablePptx()
    const result = await patchPptxEdits(original, {
      textEdits: [{ slideIndex: 1, sourceIndex: 0, text: '销售概览（修订）' }],
      cellEdits: [{ slideIndex: 1, sourceIndex: 0, row: 1, col: 1, text: '二季度\n2400' }],
    })
    expect(result.reason).toBeUndefined()
    expect(result.changed).toBe(2)

    const deck = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    const table = deck.slides[0]?.shapes.find((shape) => shape.kind === 'table')
    expect(table?.kind).toBe('table')
    if (table?.kind !== 'table') return
    expect(table.cellTexts?.[0]).toEqual(['季度', '销售额'])
    expect(table.cellTexts?.[1]).toEqual(['一季度', '二季度\n2400'])
    const heading = deck.slides[0]?.shapes.find((shape) => shape.kind === 'text')
    expect(heading?.kind === 'text' && heading.paragraphs[0]?.runs[0]?.text).toBe(
      '销售概览（修订）',
    )

    const zip = await JSZip.loadAsync(result.bytes!)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('sz="1100"')
    expect(slideXml).toContain('i="1"')
    expect(slideXml).toContain('二季度')
    expect(slideXml).toContain('2400')
    expect(slideXml).toContain('一季度')
  })

  it('表格消失或单元格越界时返回可读原因', async () => {
    const original = await makeTablePptx()
    const noTable = await patchPptxEdits(original, {
      cellEdits: [{ slideIndex: 1, sourceIndex: 5, row: 0, col: 0, text: '不存在' }],
    })
    expect(noTable.reason).toBe('table-missing')
    expect(noTable.bytes).toBeUndefined()
    const noRow = await patchPptxEdits(original, {
      cellEdits: [{ slideIndex: 1, sourceIndex: 0, row: 9, col: 0, text: '不存在' }],
    })
    expect(noRow.reason).toBe('cell-missing')
    const noCol = await patchPptxEdits(original, {
      cellEdits: [{ slideIndex: 1, sourceIndex: 0, row: 0, col: 9, text: '不存在' }],
    })
    expect(noCol.reason).toBe('cell-missing')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

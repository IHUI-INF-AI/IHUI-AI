// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import {
  addPptxBlankSlide,
  appendPptxTextBoxes,
  duplicatePptxSlide,
  extractPptxChartSeed,
  extractPptxAnimationSeed,
  extractPptxImageSeed,
  extractPptxLayoutSeed,
  extractPptxRichTextSeed,
  patchPptxAnimations,
  patchPptxChartObjects,
  patchPptxImageLifecycle,
  patchPptxImageGeometry,
  patchPptxRichTextRuns,
  patchPptxSlideLayouts,
  extractPptxShapeColorSeed,
  extractPptxShapeGeometrySeed,
  extractPptxShapeGroupSeed,
  extractPptxSlideSizeSeed,
  extractPptxSlideHiddenSeed,
  extractPptxSlideTransitionSeed,
  extractPptxSpeakerNotesSeed,
  extractPptxTableCellStyleSeed,
  extractPptxTableMergeSeed,
  extractPptxTextSeed,
  extractPptxTextStyleSeed,
  patchPptxImages,
  patchPptxImageTransform,
  patchPptxShapeColors,
  patchPptxShapeGeometry,
  patchPptxShapeGroup,
  patchPptxShapeLayer,
  patchPptxSlideSize,
  patchPptxSlideHidden,
  patchPptxSlideTransitions,
  patchPptxSpeakerNotes,
  patchPptxTableCellStyles,
  patchPptxTableMerges,
  patchPptxTableStructure,
  patchPptxTableCells,
  patchPptxTextBlocks,
  patchPptxTextStyles,
  removePptxShapes,
  removePptxSlide,
  reorderPptxSlides,
} from '@ihui/shared/utils/pptx-text-model'
import { patchPptxChartData } from '@ihui/shared/utils/pptx-chart'

function textShapeXml(id: number, name: string, paragraphs: readonly string[], size = 2000): string {
  const ps = paragraphs
    .map((text) => `<a:p><a:r><a:rPr lang="zh-CN" sz="${size}" b="1"/><a:t>${text}</a:t></a:r></a:p>`)
    .join('')
  return `<p:sp>
    <p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
    <p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="12192000" cy="6858000"/></a:xfrm></p:spPr>
    <p:txBody><a:bodyPr/><a:lstStyle/>${ps}</p:txBody>
  </p:sp>`
}

function plainShapeXml(id: number, name: string): string {
  return `<p:sp>
    <p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
    <p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1000000" cy="1000000"/></a:xfrm>
      <a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom></p:spPr>
  </p:sp>`
}

function slideXml(shapes: string): string {
  return `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
    xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
    xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
    <p:cSld><p:spTree>${shapes}</p:spTree></p:cSld>
  </p:sld>`
}

function pictureXml(id: number, name: string): string {
  return `<p:pic>
    <p:nvPicPr><p:cNvPr id="${id}" name="${name}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
    <p:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>
    <p:spPr><a:xfrm><a:off x="914400" y="914400"/><a:ext cx="1828800" cy="1828800"/></a:xfrm>
      <a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
  </p:pic>`
}

function chartFrameXml(id: number, name: string): string {
  return `<p:graphicFrame>
    <p:nvGraphicFramePr><p:cNvPr id="${id}" name="${name}"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>
    <p:xfrm><a:off x="0" y="0"/><a:ext cx="6000000" cy="3000000"/></p:xfrm>
    <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
      <c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"
        xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rIdChart"/>
    </a:graphicData></a:graphic>
  </p:graphicFrame>`
}

function chartSeriesXml(name: string, values: readonly number[]): string {
  const points = values.map((value, index) => `<c:pt idx="${index}"><c:v>${value}</c:v></c:pt>`).join('')
  return `<c:ser>
    <c:idx val="0"/><c:order val="0"/>
    <c:tx><c:strRef><c:f>Sheet1!$B$1</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${name}</c:v></c:pt></c:strCache></c:strRef></c:tx>
    <c:cat><c:strRef><c:f>Sheet1!$A$2:$A$3</c:f><c:strCache><c:ptCount val="2"/><c:pt idx="0"><c:v>一月</c:v></c:pt><c:pt idx="1"><c:v>二月</c:v></c:pt></c:strCache></c:strRef></c:cat>
    <c:val><c:numRef><c:f>Sheet1!$B$2:$B$3</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${values.length}"/>${points}</c:numCache></c:numRef></c:val>
  </c:ser>`
}

function chartXml(): string {
  return `<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"
    xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
    <c:chart>
      <c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>销售趋势</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>
      <c:plotArea><c:layout/><c:barChart><c:barDir val="col"/><c:grouping val="clustered"/>
        ${chartSeriesXml('一季度', [10, 20])}
        ${chartSeriesXml('二季度', [30, 40])}
      </c:barChart></c:plotArea>
    </c:chart>
  </c:chartSpace>`
}

function tableCellXml(text: string): string {
  return `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="zh-CN" sz="1400"/><a:t>${text}</a:t></a:r></a:p></a:txBody><a:tcPr/></a:tc>`
}

function tableXml(): string {
  return `<p:graphicFrame>
    <p:nvGraphicFramePr><p:cNvPr id="9" name="数据表"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>
    <p:xfrm><a:off x="1000000" y="2400000"/><a:ext cx="6000000" cy="2000000"/></p:xfrm>
    <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">
      <a:tbl>
        <a:tblPr firstRow="1"/>
        <a:tblGrid><a:gridCol w="3000000"/><a:gridCol w="3000000"/></a:tblGrid>
        <a:tr h="1000000">${tableCellXml('季度')}${tableCellXml('销售额')}</a:tr>
        <a:tr h="1000000">${tableCellXml('一季度')}${tableCellXml('100')}</a:tr>
      </a:tbl>
    </a:graphicData></a:graphic>
  </p:graphicFrame>`
}

async function makePptx(): Promise<Uint8Array> {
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
    slideXml(
      `${plainShapeXml(1, '色块')}${textShapeXml(2, '标题 1', ['旧标题'], 3600)}${textShapeXml(3, '正文 1', ['第一段', '第二段'])}${tableXml()}`,
    ),
  )
  zip.file(
    'ppt/slides/slide2.xml',
    slideXml(
      `${textShapeXml(2, '正文 1', ['第二页内容'])}${pictureXml(5, '示例图')}${chartFrameXml(6, '销售图表')}`,
    ),
  )
  zip.file(
    'ppt/slides/_rels/slide2.xml.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/>
      <Relationship Id="rIdChart" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/>
      <Relationship Id="rIdLayout" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
    </Relationships>`,
  )
  zip.file('ppt/charts/chart1.xml', chartXml())
  zip.file(
    'ppt/slides/_rels/slide1.xml.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide1.xml"/>
      <Relationship Id="rIdLayout" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
    </Relationships>`,
  )
  zip.file(
    'ppt/slideLayouts/slideLayout1.xml',
    `<p:sldLayout xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld name="标题版式"><p:spTree><p:sp><p:nvSpPr><p:cNvPr id="2" name="标题占位符"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="838200" y="365125"/><a:ext cx="10515600" cy="1325563"/></a:xfrm></p:spPr></p:sp></p:spTree></p:cSld></p:sldLayout>`,
  )
  zip.file(
    'ppt/slideLayouts/slideLayout2.xml',
    `<p:sldLayout xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld name="内容版式"><p:spTree/></p:cSld></p:sldLayout>`,
  )
  zip.file(
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>`,
  )
  zip.file('ppt/slideMasters/slideMaster1.xml', '<p:sldMaster xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>')
  zip.file(
    '[Content_Types].xml',
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>`,
  )
  zip.file(
    'ppt/notesSlides/notesSlide1.xml',
    `<p:notes xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
      xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
      xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
      <p:cSld><p:spTree>
        <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>
        <p:sp><p:nvSpPr><p:cNvPr id="2" name="备注占位符"/><p:cNvSpPr/><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr>
          <p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="zh-CN"/><a:t>旧备注内容</a:t></a:r></a:p></p:txBody></p:sp>
      </p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
    </p:notes>`,
  )
  zip.file('ppt/media/image1.png', new Uint8Array([0x89, 0x50, 0x4e, 0x47]))
  return zip.generateAsync({ type: 'uint8array' })
}

describe('pptx-text-model 无 DOM 文本读写', () => {
  it('按幻灯片顺序读取文本块，sourceIndex 与全量 sp 顺序对齐', async () => {
    const seed = await extractPptxTextSeed(await makePptx())
    expect(seed.reason).toBeUndefined()
    expect(seed.slides).toHaveLength(2)
    expect(seed.slides[0]!.blocks).toEqual([
      { sourceIndex: 1, text: '旧标题' },
      { sourceIndex: 2, text: '第一段\n第二段' },
    ])
    expect(seed.slides[1]!.blocks).toEqual([{ sourceIndex: 0, text: '第二页内容' }])
    expect(seed.slides[0]!.tables).toEqual([
      {
        sourceIndex: 0,
        cells: [
          { row: 0, col: 0, text: '季度' },
          { row: 0, col: 1, text: '销售额' },
          { row: 1, col: 0, text: '一季度' },
          { row: 1, col: 1, text: '100' },
        ],
      },
    ])
    expect(seed.slides[1]!.tables).toEqual([])
  })

  it('改写表格单元格并保留其他单元格与样式，可与文本块写回串联', async () => {
    const original = await makePptx()
    const textPatched = await patchPptxTextBlocks(original, [
      { slideIndex: 0, sourceIndex: 1, text: '新标题' },
    ])
    expect(textPatched.bytes).toBeTruthy()
    const cellPatched = await patchPptxTableCells(textPatched.bytes!, [
      { slideIndex: 0, sourceIndex: 0, row: 1, col: 1, text: '200 & <增>' },
    ])
    expect(cellPatched.reason).toBeUndefined()
    expect(cellPatched.changedCells).toBe(1)

    const seed = await extractPptxTextSeed(cellPatched.bytes!)
    expect(seed.slides[0]!.blocks[0]?.text).toBe('新标题')
    expect(seed.slides[0]!.tables[0]?.cells).toEqual([
      { row: 0, col: 0, text: '季度' },
      { row: 0, col: 1, text: '销售额' },
      { row: 1, col: 0, text: '一季度' },
      { row: 1, col: 1, text: '200 & <增>' },
    ])
    const zip = await JSZip.loadAsync(cellPatched.bytes!)
    const xml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(xml).toContain('200 &amp; &lt;增&gt;')
  })

  it('表格编辑的非法索引返回明确原因', async () => {
    const original = await makePptx()
    const badTable = await patchPptxTableCells(original, [
      { slideIndex: 0, sourceIndex: 9, row: 0, col: 0, text: 'x' },
    ])
    expect(badTable.bytes).toBeNull()
    expect(badTable.reason).toBe('table-missing')
    const badCell = await patchPptxTableCells(original, [
      { slideIndex: 0, sourceIndex: 0, row: 9, col: 0, text: 'x' },
    ])
    expect(badCell.bytes).toBeNull()
    expect(badCell.reason).toBe('cell-missing')
    const noop = await patchPptxTableCells(original, [])
    expect(noop.bytes).toBe(original)
    expect(noop.changedCells).toBe(0)
  })

  it('改写指定文本块后保留其他页与样式属性，并正确转义 XML', async () => {
    const original = await makePptx()
    const patched = await patchPptxTextBlocks(original, [
      { slideIndex: 0, sourceIndex: 1, text: '新标题' },
      { slideIndex: 0, sourceIndex: 2, text: '改 & <第一段>\n第二段留' },
    ])
    expect(patched.reason).toBeUndefined()
    expect(patched.changedBlocks).toBe(2)
    expect(patched.bytes).toBeTruthy()

    const seed = await extractPptxTextSeed(patched.bytes!)
    expect(seed.slides[0]!.blocks).toEqual([
      { sourceIndex: 1, text: '新标题' },
      { sourceIndex: 2, text: '改 & <第一段>\n第二段留' },
    ])
    expect(seed.slides[1]!.blocks).toEqual([{ sourceIndex: 0, text: '第二页内容' }])

    const zip = await JSZip.loadAsync(patched.bytes!)
    const xml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(xml).toContain('<a:t>新标题</a:t>')
    expect(xml).toContain('sz="3600"')
    expect(xml).toContain('改 &amp; &lt;第一段&gt;')
    expect(xml).toContain('色块')
  })

  it('非法索引与非 pptx 字节返回明确原因', async () => {
    const original = await makePptx()
    const badSlide = await patchPptxTextBlocks(original, [
      { slideIndex: 9, sourceIndex: 0, text: 'x' },
    ])
    expect(badSlide.bytes).toBeNull()
    expect(badSlide.reason).toBe('slide-missing')

    const badShape = await patchPptxTextBlocks(original, [
      { slideIndex: 0, sourceIndex: 9, text: 'x' },
    ])
    expect(badShape.bytes).toBeNull()
    expect(badShape.reason).toBe('shape-missing')

    const badData = await extractPptxTextSeed(new Uint8Array([1, 2, 3]))
    expect(badData.slides).toEqual([])
    expect(badData.reason).toBe('not-pptx')

    const noop = await patchPptxTextBlocks(original, [])
    expect(noop.bytes).toBe(original)
    expect(noop.changedBlocks).toBe(0)
  })

  it('缺 presentation.xml 时按文件名序号回退读取', async () => {
    const zip = new JSZip()
    zip.file('ppt/slides/slide2.xml', slideXml(textShapeXml(2, '第二页', ['二'])))
    zip.file('ppt/slides/slide1.xml', slideXml(textShapeXml(2, '第一页', ['一'])))
    const bytes = await zip.generateAsync({ type: 'uint8array' })
    const seed = await extractPptxTextSeed(bytes)
    expect(seed.slides.map((slide) => slide.blocks[0]?.text)).toEqual(['一', '二'])
  })

  it('追加文本框后重新提取种子包含新文本块，且不破坏既有形状与表格', async () => {
    const original = await makePptx()
    const appended = await appendPptxTextBoxes(original, [
      { slideIndex: 0, text: '新文本框 & <x>' },
      { slideIndex: 0, text: '第二个\n多行' },
      { slideIndex: 1, text: '第二页新增' },
    ])
    expect(appended.reason).toBeUndefined()
    expect(appended.addedBoxes).toBe(3)
    expect(appended.bytes).toBeTruthy()
    const seed = await extractPptxTextSeed(appended.bytes!)
    expect(seed.slides[0]!.blocks).toEqual([
      { sourceIndex: 1, text: '旧标题' },
      { sourceIndex: 2, text: '第一段\n第二段' },
      { sourceIndex: 3, text: '新文本框 & <x>' },
      { sourceIndex: 4, text: '第二个\n多行' },
    ])
    expect(seed.slides[1]!.blocks).toEqual([
      { sourceIndex: 0, text: '第二页内容' },
      { sourceIndex: 1, text: '第二页新增' },
    ])
    expect(seed.slides[0]!.tables[0]!.cells).toHaveLength(4)
    const zip = await JSZip.loadAsync(appended.bytes!)
    const xml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(xml).toContain('name="文本框 10"')
    expect(xml).toContain('name="文本框 11"')
    expect(xml).toContain('新文本框 &amp; &lt;x&gt;')
    expect(xml.indexOf('</p:spTree>')).toBeGreaterThan(xml.lastIndexOf('</p:sp>'))
  })

  it('追加文本框的非法索引返回明确原因，空列表原样返回', async () => {
    const original = await makePptx()
    const badSlide = await appendPptxTextBoxes(original, [{ slideIndex: 9, text: 'x' }])
    expect(badSlide.bytes).toBeNull()
    expect(badSlide.reason).toBe('slide-missing')
    const noop = await appendPptxTextBoxes(original, [])
    expect(noop.bytes).toBe(original)
    expect(noop.addedBoxes).toBe(0)
    const notPptx = await appendPptxTextBoxes(new Uint8Array([1, 2, 3]), [
      { slideIndex: 0, text: 'x' },
    ])
    expect(notPptx.bytes).toBeNull()
    expect(notPptx.reason).toBe('not-pptx')
  })

  it('删除文本块后重新提取种子不再包含该块，其他块与表格保留', async () => {
    const original = await makePptx()
    const removed = await removePptxShapes(original, [{ slideIndex: 0, sourceIndex: 1 }])
    expect(removed.reason).toBeUndefined()
    expect(removed.removedShapes).toBe(1)
    expect(removed.bytes).toBeTruthy()
    const seed = await extractPptxTextSeed(removed.bytes!)
    expect(seed.slides[0]!.blocks).toEqual([{ sourceIndex: 1, text: '第一段\n第二段' }])
    expect(seed.slides[0]!.tables[0]!.cells).toHaveLength(4)
    expect(seed.slides[1]!.blocks).toEqual([{ sourceIndex: 0, text: '第二页内容' }])
  })

  it('删除多个文本块按原索引一起生效，非法索引返回原因，空列表原样返回', async () => {
    const original = await makePptx()
    const removed = await removePptxShapes(original, [
      { slideIndex: 0, sourceIndex: 1 },
      { slideIndex: 0, sourceIndex: 2 },
    ])
    expect(removed.reason).toBeUndefined()
    expect(removed.removedShapes).toBe(2)
    const seed = await extractPptxTextSeed(removed.bytes!)
    expect(seed.slides[0]!.blocks).toEqual([])
    expect(seed.slides[0]!.tables[0]!.cells).toHaveLength(4)
    expect(seed.slides[1]!.blocks).toEqual([{ sourceIndex: 0, text: '第二页内容' }])
    const bad = await removePptxShapes(original, [{ slideIndex: 0, sourceIndex: 9 }])
    expect(bad.bytes).toBeNull()
    expect(bad.reason).toBe('shape-missing')
    const noop = await removePptxShapes(original, [])
    expect(noop.bytes).toBe(original)
    expect(noop.removedShapes).toBe(0)
  })

  it('调整幻灯片顺序后重新提取种子按新顺序呈现，文本与表格不丢', async () => {
    const original = await makePptx()
    const reordered = await reorderPptxSlides(original, [1, 0])
    expect(reordered.reason).toBeUndefined()
    expect(reordered.reordered).toBe(true)
    expect(reordered.bytes).toBeTruthy()
    const seed = await extractPptxTextSeed(reordered.bytes!)
    expect(seed.slides.map((slide) => slide.blocks[0]?.text)).toEqual(['第二页内容', '旧标题'])
    expect(seed.slides[1]!.tables[0]!.cells).toHaveLength(4)
    const zip = await JSZip.loadAsync(reordered.bytes!)
    const xml = await zip.file('ppt/presentation.xml')!.async('string')
    expect(xml.indexOf('r:id="rId2"')).toBeLessThan(xml.indexOf('r:id="rId1"'))
  })

  it('调整幻灯片顺序的非法参数返回原因，原顺序原样返回', async () => {
    const original = await makePptx()
    const bad = await reorderPptxSlides(original, [1, 1])
    expect(bad.bytes).toBeNull()
    expect(bad.reason).toBe('slide-missing')
    const wrongLength = await reorderPptxSlides(original, [0])
    expect(wrongLength.bytes).toBeNull()
    expect(wrongLength.reason).toBe('slide-missing')
    const noop = await reorderPptxSlides(original, [0, 1])
    expect(noop.bytes).toBe(original)
    expect(noop.reordered).toBe(false)
  })

  it('复制幻灯片后在末尾追加同内容新页，原有页与关系保留', async () => {
    const original = await makePptx()
    const duplicated = await duplicatePptxSlide(original, 1)
    expect(duplicated.reason).toBeUndefined()
    expect(duplicated.newSlideIndex).toBe(2)
    expect(duplicated.bytes).toBeTruthy()
    const seed = await extractPptxTextSeed(duplicated.bytes!)
    expect(seed.slides).toHaveLength(3)
    expect(seed.slides[2]!.blocks).toEqual([{ sourceIndex: 0, text: '第二页内容' }])
    expect(seed.slides[0]!.blocks[0]?.text).toBe('旧标题')
    const zip = await JSZip.loadAsync(duplicated.bytes!)
    const pres = await zip.file('ppt/presentation.xml')!.async('string')
    expect(pres).toContain('r:id="rId3"')
    const rels = await zip.file('ppt/_rels/presentation.xml.rels')!.async('string')
    expect(rels).toContain('Target="slides/slide3.xml"')
    expect(zip.file('ppt/slides/slide3.xml')).toBeTruthy()
  })

  it('复制幻灯片的非法页索引返回明确原因', async () => {
    const original = await makePptx()
    const bad = await duplicatePptxSlide(original, 9)
    expect(bad.bytes).toBeNull()
    expect(bad.reason).toBe('slide-missing')
  })

  it('删除幻灯片后剩余页顺序不变，条目、关系与文件一并移除', async () => {
    const original = await makePptx()
    const removed = await removePptxSlide(original, 0)
    expect(removed.reason).toBeUndefined()
    expect(removed.removedSlideIndex).toBe(0)
    expect(removed.bytes).toBeTruthy()
    const seed = await extractPptxTextSeed(removed.bytes!)
    expect(seed.slides).toHaveLength(1)
    expect(seed.slides[0]!.blocks).toEqual([{ sourceIndex: 0, text: '第二页内容' }])
    const zip = await JSZip.loadAsync(removed.bytes!)
    expect(zip.file('ppt/slides/slide1.xml')).toBeNull()
    expect(zip.file('ppt/slides/slide2.xml')).toBeTruthy()
    const pres = await zip.file('ppt/presentation.xml')!.async('string')
    expect(pres).not.toContain('r:id="rId1"')
    expect(pres).toContain('r:id="rId2"')
    const rels = await zip.file('ppt/_rels/presentation.xml.rels')!.async('string')
    expect(rels).not.toContain('Id="rId1"')
    expect(rels).toContain('Id="rId2"')
  })

  it('删除最后一页与非法页索引返回明确原因', async () => {
    const original = await makePptx()
    const oneLeft = await removePptxSlide(original, 0)
    expect(oneLeft.bytes).toBeTruthy()
    const last = await removePptxSlide(oneLeft.bytes!, 0)
    expect(last.bytes).toBeNull()
    expect(last.reason).toBe('last-slide')
    const bad = await removePptxSlide(original, 9)
    expect(bad.bytes).toBeNull()
    expect(bad.reason).toBe('slide-missing')
  })

  it('新增空白页后在末尾多出一页无文本页面，并登记关系与条目', async () => {
    const original = await makePptx()
    const added = await addPptxBlankSlide(original)
    expect(added.reason).toBeUndefined()
    expect(added.newSlideIndex).toBe(2)
    expect(added.bytes).toBeTruthy()
    const seed = await extractPptxTextSeed(added.bytes!)
    expect(seed.slides).toHaveLength(3)
    expect(seed.slides[2]!.blocks).toEqual([])
    expect(seed.slides[2]!.tables).toEqual([])
    const zip = await JSZip.loadAsync(added.bytes!)
    expect(zip.file('ppt/slides/slide3.xml')).toBeTruthy()
    const pres = await zip.file('ppt/presentation.xml')!.async('string')
    expect(pres).toContain('id="258"')
    expect(pres).toContain('r:id="rId3"')
    const rels = await zip.file('ppt/_rels/presentation.xml.rels')!.async('string')
    expect(rels).toContain('Target="slides/slide3.xml"')
  })

  it('新增空白页继承现有页的版式关系', async () => {
    const original = await makePptx()
    const zip = await JSZip.loadAsync(original)
    zip.file(
      'ppt/slides/_rels/slide2.xml.rels',
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" ' +
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" ' +
        'Target="../slideLayouts/slideLayout1.xml"/></Relationships>',
    )
    const withLayout = await zip.generateAsync({ type: 'uint8array' })
    const added = await addPptxBlankSlide(withLayout)
    expect(added.bytes).toBeTruthy()
    const next = await JSZip.loadAsync(added.bytes!)
    const rels = await next.file('ppt/slides/_rels/slide3.xml.rels')?.async('string')
    expect(rels).toContain('slideLayout1.xml')
  })

  it('读取并改写文本块字号/加粗/颜色，保留文字与其他段落', async () => {
    const original = await makePptx()
    const styleSeed = await extractPptxTextStyleSeed(original)
    expect(styleSeed.slides[0]!.shapes).toEqual([
      { sourceIndex: 1, fontSizePt: 36, bold: true },
      { sourceIndex: 2, fontSizePt: 20, bold: true },
    ])
    expect(styleSeed.slides[1]!.shapes).toEqual([{ sourceIndex: 0, fontSizePt: 20, bold: true }])
    const patched = await patchPptxTextStyles(original, [
      { slideIndex: 0, sourceIndex: 1, fontSizePt: 24, bold: false, color: 'FF0000' },
      { slideIndex: 1, sourceIndex: 0, color: '2563EB' },
    ])
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedShapes).toBe(2)
    const round = await extractPptxTextStyleSeed(patched.bytes!)
    expect(round.slides[0]!.shapes).toEqual([
      { sourceIndex: 1, fontSizePt: 24, bold: false, color: 'FF0000' },
      { sourceIndex: 2, fontSizePt: 20, bold: true },
    ])
    expect(round.slides[1]!.shapes).toEqual([
      { sourceIndex: 0, fontSizePt: 20, bold: true, color: '2563EB' },
    ])
    const textSeed = await extractPptxTextSeed(patched.bytes!)
    expect(textSeed.slides[0]!.blocks[0]!.text).toBe('旧标题')
    const cleared = await patchPptxTextStyles(patched.bytes!, [
      { slideIndex: 0, sourceIndex: 1, color: null, bold: null, fontSizePt: null },
    ])
    const round2 = await extractPptxTextStyleSeed(cleared.bytes!)
    expect(round2.slides[0]!.shapes[0]).toEqual({ sourceIndex: 1 })
    const bad = await patchPptxTextStyles(original, [{ slideIndex: 0, sourceIndex: 9, bold: true }])
    expect(bad.bytes).toBeNull()
    expect(bad.reason).toBe('shape-missing')
    const badColor = await patchPptxTextStyles(original, [
      { slideIndex: 0, sourceIndex: 1, color: 'zzz' },
    ])
    expect(badColor.bytes).toBeNull()
    expect(badColor.reason).toBe('invalid-style')
  })

  it('读取并改写形状位置与尺寸，保留文字与其他形状', async () => {
    const original = await makePptx()
    const seed = await extractPptxShapeGeometrySeed(original)
    expect(seed.slides[0]!.shapes).toEqual([
      { sourceIndex: 0, x: 0, y: 0, width: 1000000, height: 1000000 },
      { sourceIndex: 1, x: 0, y: 0, width: 12192000, height: 6858000 },
      { sourceIndex: 2, x: 0, y: 0, width: 12192000, height: 6858000 },
    ])
    expect(seed.slides[1]!.shapes).toEqual([
      { sourceIndex: 0, x: 0, y: 0, width: 12192000, height: 6858000 },
    ])
    const patched = await patchPptxShapeGeometry(original, [
      { slideIndex: 0, sourceIndex: 0, x: 100000, y: 200000, width: 800000, height: 600000 },
      { slideIndex: 1, sourceIndex: 0, x: 50 },
    ])
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedShapes).toBe(2)
    const round = await extractPptxShapeGeometrySeed(patched.bytes!)
    expect(round.slides[0]!.shapes[0]).toEqual({
      sourceIndex: 0,
      x: 100000,
      y: 200000,
      width: 800000,
      height: 600000,
    })
    expect(round.slides[1]!.shapes[0]).toEqual({
      sourceIndex: 0,
      x: 50,
      y: 0,
      width: 12192000,
      height: 6858000,
    })
    const textSeed = await extractPptxTextSeed(patched.bytes!)
    expect(textSeed.slides[0]!.blocks[0]!.text).toBe('旧标题')
    expect(textSeed.slides[1]!.blocks[0]!.text).toBe('第二页内容')
    const badShape = await patchPptxShapeGeometry(original, [
      { slideIndex: 0, sourceIndex: 9, x: 0 },
    ])
    expect(badShape.bytes).toBeNull()
    expect(badShape.reason).toBe('shape-missing')
    const badGeometry = await patchPptxShapeGeometry(original, [
      { slideIndex: 0, sourceIndex: 0, width: -5 },
    ])
    expect(badGeometry.bytes).toBeNull()
    expect(badGeometry.reason).toBe('invalid-geometry')
    const badSlide = await patchPptxShapeGeometry(original, [
      { slideIndex: 9, sourceIndex: 0, x: 0 },
    ])
    expect(badSlide.bytes).toBeNull()
    expect(badSlide.reason).toBe('slide-missing')
  })

  it('读取并改写形状填充与轮廓颜色，可清除', async () => {
    const original = await makePptx()
    const seed0 = await extractPptxShapeColorSeed(original)
    expect(seed0.slides[0]!.shapes).toEqual([])
    const patched = await patchPptxShapeColors(original, [
      { slideIndex: 0, sourceIndex: 0, fill: 'FF0000', line: '2563EB' },
      { slideIndex: 0, sourceIndex: 1, fill: 'F97316' },
      { slideIndex: 1, sourceIndex: 0, line: '16A34A' },
    ])
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedShapes).toBe(3)
    const round = await extractPptxShapeColorSeed(patched.bytes!)
    expect(round.slides[0]!.shapes).toEqual([
      { sourceIndex: 0, fill: 'FF0000', line: '2563EB' },
      { sourceIndex: 1, fill: 'F97316' },
    ])
    expect(round.slides[1]!.shapes).toEqual([{ sourceIndex: 0, line: '16A34A' }])
    const textSeed = await extractPptxTextSeed(patched.bytes!)
    expect(textSeed.slides[0]!.blocks[0]!.text).toBe('旧标题')
    const cleared = await patchPptxShapeColors(patched.bytes!, [
      { slideIndex: 0, sourceIndex: 0, fill: null, line: null },
    ])
    expect(cleared.bytes).toBeTruthy()
    const round2 = await extractPptxShapeColorSeed(cleared.bytes!)
    expect(round2.slides[0]!.shapes).toEqual([{ sourceIndex: 1, fill: 'F97316' }])
    const badColor = await patchPptxShapeColors(original, [
      { slideIndex: 0, sourceIndex: 0, fill: 'zzz' },
    ])
    expect(badColor.bytes).toBeNull()
    expect(badColor.reason).toBe('invalid-color')
    const badShape = await patchPptxShapeColors(original, [
      { slideIndex: 0, sourceIndex: 9, fill: 'FF0000' },
    ])
    expect(badShape.bytes).toBeNull()
    expect(badShape.reason).toBe('shape-missing')
  })

  it('读取幻灯片图片并替换为新图片（追加媒体与独立关系，不影响其他图片）', async () => {
    const original = await makePptx()
    const seed = await extractPptxImageSeed(original)
    expect(seed.slides[0]!.images).toEqual([])
    expect(seed.slides[1]!.images).toEqual([
      {
        imageIndex: 0,
        name: '示例图',
        mediaPath: 'ppt/media/image1.png',
        format: 'png',
        x: 914400,
        y: 914400,
        width: 1828800,
        height: 1828800,
        previewDataUrl: expect.stringMatching(/^data:image\/png;base64,/),
      },
    ])
    const pngDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    const patched = await patchPptxImages(original, [
      { slideIndex: 1, imageIndex: 0, dataUrl: pngDataUrl },
    ])
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedImages).toBe(1)
    const round = await extractPptxImageSeed(patched.bytes!)
    expect(round.slides[1]!.images[0]).toMatchObject({
      imageIndex: 0,
      name: '示例图',
      mediaPath: 'ppt/media/image2.png',
      format: 'png',
      x: 914400,
      width: 1828800,
    })
    const zip = await JSZip.loadAsync(patched.bytes!)
    expect(zip.file('ppt/media/image2.png')).toBeTruthy()
    const rels = await zip.file('ppt/slides/_rels/slide2.xml.rels')!.async('string')
    expect(rels).toContain('Id="rId2"')
    expect(rels).toContain('Target="../media/image2.png"')
    const slide2Xml = await zip.file('ppt/slides/slide2.xml')!.async('string')
    expect(slide2Xml).toContain('r:embed="rId2"')
    expect(slide2Xml).toContain('第二页内容')
    const badImage = await patchPptxImages(original, [
      { slideIndex: 1, imageIndex: 0, dataUrl: 'data:image/webp;base64,AAAA' },
    ])
    expect(badImage.bytes).toBeNull()
    expect(badImage.reason).toBe('invalid-image')
    const badIndex = await patchPptxImages(original, [
      { slideIndex: 1, imageIndex: 5, dataUrl: pngDataUrl },
    ])
    expect(badIndex.bytes).toBeNull()
    expect(badIndex.reason).toBe('image-missing')
  })

  it('调整形状层级顺序（上移/下移一层，可与图片交换且保留文本内容）', async () => {
    const original = await makePptx()
    const moved = await patchPptxShapeLayer(original, [
      { slideIndex: 0, sourceIndex: 1, delta: 1 },
    ])
    expect(moved.bytes).toBeTruthy()
    expect(moved.changedShapes).toBe(1)
    const seed1 = await extractPptxTextSeed(moved.bytes!)
    expect(seed1.slides[0]!.blocks).toEqual([
      { sourceIndex: 1, text: '第一段\n第二段' },
      { sourceIndex: 2, text: '旧标题' },
    ])
    const movedTwo = await patchPptxShapeLayer(original, [
      { slideIndex: 0, sourceIndex: 0, delta: 2 },
      { slideIndex: 1, sourceIndex: 0, delta: 1 },
    ])
    expect(movedTwo.bytes).toBeTruthy()
    const seed2 = await extractPptxTextSeed(movedTwo.bytes!)
    expect(seed2.slides[0]!.blocks).toEqual([
      { sourceIndex: 0, text: '旧标题' },
      { sourceIndex: 1, text: '第一段\n第二段' },
    ])
    expect(seed2.slides[1]!.blocks).toEqual([{ sourceIndex: 0, text: '第二页内容' }])
    const zip = await JSZip.loadAsync(movedTwo.bytes!)
    const slide2Xml = await zip.file('ppt/slides/slide2.xml')!.async('string')
    expect(slide2Xml.indexOf('<p:pic>')).toBeLessThan(slide2Xml.indexOf('<p:sp>'))
    const images = await extractPptxImageSeed(movedTwo.bytes!)
    expect(images.slides[1]!.images[0]?.name).toBe('示例图')
    const badSlide = await patchPptxShapeLayer(original, [
      { slideIndex: 9, sourceIndex: 0, delta: 1 },
    ])
    expect(badSlide.bytes).toBeNull()
    expect(badSlide.reason).toBe('slide-missing')
    const badShape = await patchPptxShapeLayer(original, [
      { slideIndex: 0, sourceIndex: 9, delta: 1 },
    ])
    expect(badShape.bytes).toBeNull()
    expect(badShape.reason).toBe('shape-missing')
  })

  it('读取并改写幻灯片尺寸，缺失 sldSz 时自动补齐', async () => {
    const original = await makePptx()
    const seed = await extractPptxSlideSizeSeed(original)
    expect(seed.reason).toBeUndefined()
    expect(seed.size).toEqual({ cx: 12192000, cy: 6858000 })
    const patched = await patchPptxSlideSize(original, { cx: 9144000, cy: 6858000 })
    expect(patched.bytes).toBeTruthy()
    const round = await extractPptxSlideSizeSeed(patched.bytes!)
    expect(round.size).toEqual({ cx: 9144000, cy: 6858000 })
    const textSeed = await extractPptxTextSeed(patched.bytes!)
    expect(textSeed.slides[0]!.blocks[0]?.text).toBe('旧标题')
    const zip = await JSZip.loadAsync(patched.bytes!)
    const presentation = await zip.file('ppt/presentation.xml')!.async('string')
    expect(presentation).toContain('cx="9144000"')
    expect(presentation).toContain('cy="6858000"')
    const zipNoSize = await JSZip.loadAsync(original)
    const originalPresentation = await zipNoSize.file('ppt/presentation.xml')!.async('string')
    zipNoSize.file(
      'ppt/presentation.xml',
      originalPresentation.replace(/<p:sldSz\b[^>]*\/>/, ''),
    )
    const noSizeBytes = await zipNoSize.generateAsync({ type: 'uint8array' })
    const missing = await extractPptxSlideSizeSeed(noSizeBytes)
    expect(missing.size).toBeNull()
    expect(missing.reason).toBe('slide-size-missing')
    const inserted = await patchPptxSlideSize(noSizeBytes, { cx: 12192000, cy: 7620000 })
    expect(inserted.bytes).toBeTruthy()
    expect((await extractPptxSlideSizeSeed(inserted.bytes!)).size).toEqual({
      cx: 12192000,
      cy: 7620000,
    })
    const bad = await patchPptxSlideSize(original, { cx: 0, cy: 6858000 })
    expect(bad.bytes).toBeNull()
    expect(bad.reason).toBe('invalid-size')
  })

  it('读取幻灯片图表缓存并通过共享 pptx-chart 改写标题与系列数值', async () => {
    const original = await makePptx()
    const seed = await extractPptxChartSeed(original)
    expect(seed.slides[0]!.charts).toEqual([])
    expect(seed.slides[1]!.charts).toHaveLength(1)
    const chart = seed.slides[1]!.charts[0]!
    expect(chart.chartPath).toBe('ppt/charts/chart1.xml')
    expect(chart.data).toEqual({
      chartType: 'bar',
      title: '销售趋势',
      categories: ['一月', '二月'],
      series: [
        { name: '一季度', values: [10, 20] },
        { name: '二季度', values: [30, 40] },
      ],
    })
    const edited = {
      ...chart.data,
      title: '新销售趋势',
      series: [
        { name: '一季度', values: [15, 25] },
        { name: '二季度', values: [35, 50] },
      ],
    }
    const patched = await patchPptxChartData(original, [
      { chartPath: chart.chartPath, data: edited },
    ])
    expect(patched.bytes).toBeTruthy()
    expect(patched.changed).toBe(1)
    const round = await extractPptxChartSeed(patched.bytes!)
    expect(round.slides[1]!.charts[0]!.data).toEqual(edited)
    const textSeed = await extractPptxTextSeed(patched.bytes!)
    expect(textSeed.slides[1]!.blocks).toEqual([{ sourceIndex: 0, text: '第二页内容' }])
    const badLength = await patchPptxChartData(original, [
      {
        chartPath: chart.chartPath,
        data: { ...edited, series: [{ name: '一季度', values: [1] }] },
      },
    ])
    expect(badLength.bytes).toBeNull()
    expect(badLength.reason).toBe('invalid-data')
    const missing = await patchPptxChartData(original, [
      { chartPath: 'ppt/charts/nope.xml', data: edited },
    ])
    expect(missing.bytes).toBeNull()
    expect(missing.reason).toBe('chart-missing')
  })

  it('读取并改写演讲者备注，无备注页时自动创建备注页与备注母版', async () => {
    const original = await makePptx()
    const seed = await extractPptxSpeakerNotesSeed(original)
    expect(seed.slides[0]).toEqual({
      slideIndex: 0,
      notesPath: 'ppt/notesSlides/notesSlide1.xml',
      text: '旧备注内容',
    })
    expect(seed.slides[1]).toEqual({ slideIndex: 1, notesPath: null, text: '' })
    const patched = await patchPptxSpeakerNotes(original, [
      { slideIndex: 0, text: '新备注第一行\n第二行' },
      { slideIndex: 1, text: '第二页新备注' },
    ])
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedNotes).toBe(2)
    const round = await extractPptxSpeakerNotesSeed(patched.bytes!)
    expect(round.slides[0]!.text).toBe('新备注第一行\n第二行')
    expect(round.slides[1]!.notesPath).toBe('ppt/notesSlides/notesSlide2.xml')
    expect(round.slides[1]!.text).toBe('第二页新备注')
    const zip = await JSZip.loadAsync(patched.bytes!)
    const slide2Rels = await zip.file('ppt/slides/_rels/slide2.xml.rels')!.async('string')
    expect(slide2Rels).toContain('notesSlide2.xml')
    expect(zip.file('ppt/notesSlides/_rels/notesSlide2.xml.rels')).toBeTruthy()
    expect(zip.file('ppt/notesMasters/notesMaster1.xml')).toBeTruthy()
    const presentationRels = await zip.file('ppt/_rels/presentation.xml.rels')!.async('string')
    expect(presentationRels).toContain('notesMaster1.xml')
    const presentation = await zip.file('ppt/presentation.xml')!.async('string')
    expect(presentation).toContain('notesMasterIdLst')
    const textSeed = await extractPptxTextSeed(patched.bytes!)
    expect(textSeed.slides[0]!.blocks[0]?.text).toBe('旧标题')
    const cleared = await patchPptxSpeakerNotes(patched.bytes!, [{ slideIndex: 1, text: '' }])
    expect((await extractPptxSpeakerNotesSeed(cleared.bytes!)).slides[1]!.text).toBe('')
    const bad = await patchPptxSpeakerNotes(original, [{ slideIndex: 9, text: 'x' }])
    expect(bad.bytes).toBeNull()
    expect(bad.reason).toBe('slide-missing')
  })

  it('增删表格行列并保留模板样式与清空新单元格文字', async () => {
    const original = await makePptx()
    const insertedRow = await patchPptxTableStructure(original, [
      { slideIndex: 0, sourceIndex: 0, ops: [{ kind: 'insertRow', index: 1 }] },
    ])
    expect(insertedRow.bytes).toBeTruthy()
    expect(insertedRow.changedTables).toBe(1)
    const rowSeed = await extractPptxTextSeed(insertedRow.bytes!)
    expect(rowSeed.slides[0]!.tables![0]!.cells).toEqual([
      { row: 0, col: 0, text: '季度' },
      { row: 0, col: 1, text: '销售额' },
      { row: 1, col: 0, text: '' },
      { row: 1, col: 1, text: '' },
      { row: 2, col: 0, text: '一季度' },
      { row: 2, col: 1, text: '100' },
    ])
    const insertedCol = await patchPptxTableStructure(original, [
      { slideIndex: 0, sourceIndex: 0, ops: [{ kind: 'insertCol', index: 1 }] },
    ])
    expect(insertedCol.bytes).toBeTruthy()
    const colSeed = await extractPptxTextSeed(insertedCol.bytes!)
    expect(colSeed.slides[0]!.tables![0]!.cells).toEqual([
      { row: 0, col: 0, text: '季度' },
      { row: 0, col: 1, text: '' },
      { row: 0, col: 2, text: '销售额' },
      { row: 1, col: 0, text: '一季度' },
      { row: 1, col: 1, text: '' },
      { row: 1, col: 2, text: '100' },
    ])
    const zipCol = await JSZip.loadAsync(insertedCol.bytes!)
    const slideCol = await zipCol.file('ppt/slides/slide1.xml')!.async('string')
    expect((slideCol.match(/<a:gridCol\b/g) ?? []).length).toBe(3)
    const deleted = await patchPptxTableStructure(original, [
      {
        slideIndex: 0,
        sourceIndex: 0,
        ops: [
          { kind: 'deleteRow', index: 0 },
          { kind: 'deleteCol', index: 0 },
        ],
      },
    ])
    expect(deleted.bytes).toBeTruthy()
    const delSeed = await extractPptxTextSeed(deleted.bytes!)
    expect(delSeed.slides[0]!.tables![0]!.cells).toEqual([{ row: 0, col: 0, text: '100' }])
    const lastRow = await patchPptxTableStructure(deleted.bytes!, [
      { slideIndex: 0, sourceIndex: 0, ops: [{ kind: 'deleteRow', index: 0 }] },
    ])
    expect(lastRow.bytes).toBeNull()
    expect(lastRow.reason).toBe('invalid-structure')
    const badTable = await patchPptxTableStructure(original, [
      { slideIndex: 0, sourceIndex: 9, ops: [{ kind: 'insertRow', index: 0 }] },
    ])
    expect(badTable.reason).toBe('table-missing')
  })

  it('改写表格单元格填充色与水平对齐并可清除', async () => {
    const original = await makePptx()
    const initial = await extractPptxTableCellStyleSeed(original)
    expect(initial.slides[0]!.tables![0]!.cells).toEqual([])
    const patched = await patchPptxTableCellStyles(original, [
      { slideIndex: 0, sourceIndex: 0, row: 0, col: 0, fill: 'FFD966', align: 'center' },
      { slideIndex: 0, sourceIndex: 0, row: 1, col: 1, fill: '2563eb', align: 'right' },
    ])
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedCells).toBe(2)
    const seed = await extractPptxTableCellStyleSeed(patched.bytes!)
    expect(seed.slides[0]!.tables![0]!.cells).toEqual([
      { row: 0, col: 0, fill: 'FFD966', align: 'center' },
      { row: 1, col: 1, fill: '2563EB', align: 'right' },
    ])
    const zip = await JSZip.loadAsync(patched.bytes!)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('<a:srgbClr val="FFD966"/>')
    expect(slideXml).toContain('algn="ctr"')
    const textSeed = await extractPptxTextSeed(patched.bytes!)
    expect(textSeed.slides[0]!.tables![0]!.cells[1]).toEqual({ row: 0, col: 1, text: '销售额' })
    const cleared = await patchPptxTableCellStyles(patched.bytes!, [
      { slideIndex: 0, sourceIndex: 0, row: 0, col: 0, fill: null, align: null },
    ])
    const round = await extractPptxTableCellStyleSeed(cleared.bytes!)
    expect(round.slides[0]!.tables![0]!.cells).toEqual([
      { row: 1, col: 1, fill: '2563EB', align: 'right' },
    ])
    const badColor = await patchPptxTableCellStyles(original, [
      { slideIndex: 0, sourceIndex: 0, row: 0, col: 0, fill: 'red' },
    ])
    expect(badColor.bytes).toBeNull()
    expect(badColor.reason).toBe('invalid-color')
    const badCell = await patchPptxTableCellStyles(original, [
      { slideIndex: 0, sourceIndex: 0, row: 9, col: 0, fill: 'FFD966' },
    ])
    expect(badCell.bytes).toBeNull()
    expect(badCell.reason).toBe('cell-missing')
  })

  it('改写图片旋转角度与裁剪范围并可清除', async () => {
    const original = await makePptx()
    const patched = await patchPptxImageTransform(original, [
      { slideIndex: 1, imageIndex: 0, rotation: 45, crop: { left: 0.1, top: 0.05 } },
    ])
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedImages).toBe(1)
    let image = (await extractPptxImageSeed(patched.bytes!)).slides[1]!.images[0]!
    expect(image.rotation).toBe(45)
    expect(image.crop).toEqual({ left: 0.1, top: 0.05, right: 0, bottom: 0 })
    const zip = await JSZip.loadAsync(patched.bytes!)
    const xml = await zip.file('ppt/slides/slide2.xml')!.async('string')
    expect(xml).toContain('rot="2700000"')
    expect(xml).toContain('l="10000"')
    expect(xml).toContain('t="5000"')
    const updated = await patchPptxImageTransform(patched.bytes!, [
      { slideIndex: 1, imageIndex: 0, rotation: 0, crop: { right: 0.2 } },
    ])
    image = (await extractPptxImageSeed(updated.bytes!)).slides[1]!.images[0]!
    expect(image.rotation).toBeUndefined()
    expect(image.crop).toEqual({ left: 0.1, top: 0.05, right: 0.2, bottom: 0 })
    const cleared = await patchPptxImageTransform(updated.bytes!, [
      { slideIndex: 1, imageIndex: 0, crop: null },
    ])
    image = (await extractPptxImageSeed(cleared.bytes!)).slides[1]!.images[0]!
    expect(image.crop).toBeUndefined()
    const badRotation = await patchPptxImageTransform(original, [
      { slideIndex: 1, imageIndex: 0, rotation: Number.NaN },
    ])
    expect(badRotation.bytes).toBeNull()
    expect(badRotation.reason).toBe('invalid-transform')
    const badImage = await patchPptxImageTransform(original, [
      { slideIndex: 1, imageIndex: 9, rotation: 15 },
    ])
    expect(badImage.bytes).toBeNull()
    expect(badImage.reason).toBe('image-missing')
  })

  it('组合与取消组合第一层形状并保留文字与位置尺寸', async () => {
    const original = await makePptx()
    const initial = await extractPptxShapeGroupSeed(original)
    expect(initial.slides[0]!.groups).toEqual([])
    const grouped = await patchPptxShapeGroup(original, [
      { slideIndex: 0, ops: [{ kind: 'group', sourceIndexes: [0, 1] }] },
    ])
    expect(grouped.bytes).toBeTruthy()
    expect(grouped.changedGroups).toBe(1)
    const seed = await extractPptxShapeGroupSeed(grouped.bytes!)
    expect(seed.slides[0]!.groups).toHaveLength(1)
    expect(seed.slides[0]!.groups[0]!.childCount).toBe(2)
    const zip = await JSZip.loadAsync(grouped.bytes!)
    const xml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(xml).toContain('<p:grpSp>')
    expect(xml).toContain('<a:chOff x="0" y="0"/>')
    expect(xml).toContain('<a:chExt cx="12192000" cy="6858000"/>')
    const textSeed = await extractPptxTextSeed(grouped.bytes!)
    expect(textSeed.slides[0]!.blocks).toEqual([
      { sourceIndex: 1, text: '旧标题' },
      { sourceIndex: 2, text: '第一段\n第二段' },
    ])
    const ungrouped = await patchPptxShapeGroup(grouped.bytes!, [
      { slideIndex: 0, ops: [{ kind: 'ungroup', groupIndex: 0 }] },
    ])
    expect(ungrouped.bytes).toBeTruthy()
    expect((await extractPptxShapeGroupSeed(ungrouped.bytes!)).slides[0]!.groups).toEqual([])
    const ungroupedXml = await (await JSZip.loadAsync(ungrouped.bytes!))
      .file('ppt/slides/slide1.xml')!
      .async('string')
    expect(ungroupedXml).not.toContain('<p:grpSp>')
    expect(ungroupedXml).toContain('<a:off x="0" y="0"/>')
    const one = await patchPptxShapeGroup(original, [
      { slideIndex: 0, ops: [{ kind: 'group', sourceIndexes: [0] }] },
    ])
    expect(one.bytes).toBeNull()
    expect(one.reason).toBe('invalid-group')
    const noGroup = await patchPptxShapeGroup(original, [
      { slideIndex: 0, ops: [{ kind: 'ungroup', groupIndex: 0 }] },
    ])
    expect(noGroup.bytes).toBeNull()
    expect(noGroup.reason).toBe('invalid-group')
  })

  it('设置、读取并移除幻灯片切换效果', async () => {
    const original = await makePptx()
    const initial = await extractPptxSlideTransitionSeed(original)
    expect(initial.slides).toEqual([
      { slideIndex: 0, transition: null },
      { slideIndex: 1, transition: null },
    ])
    const patched = await patchPptxSlideTransitions(original, [
      { slideIndex: 0, transition: { effect: 'fade', speed: 'slow', advanceMs: 3000 } },
      { slideIndex: 1, transition: { effect: 'push', speed: 'med' } },
    ])
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedSlides).toBe(2)
    const round = await extractPptxSlideTransitionSeed(patched.bytes!)
    expect(round.slides).toEqual([
      { slideIndex: 0, transition: { effect: 'fade', speed: 'slow', advanceMs: 3000 } },
      { slideIndex: 1, transition: { effect: 'push', speed: 'med' } },
    ])
    const zip = await JSZip.loadAsync(patched.bytes!)
    const xml0 = await zip.file('ppt/slides/slide1.xml')!.async('string')
    const xml1 = await zip.file('ppt/slides/slide2.xml')!.async('string')
    expect(xml0).toContain('<p:transition spd="slow" advTm="3000"><p:fade/></p:transition>')
    expect(xml1).toContain('<p:transition spd="med"><p:push dir="l"/></p:transition>')
    const cleared = await patchPptxSlideTransitions(patched.bytes!, [
      { slideIndex: 0, transition: null },
    ])
    const round2 = await extractPptxSlideTransitionSeed(cleared.bytes!)
    expect(round2.slides[0]!.transition).toBeNull()
    expect(round2.slides[1]!.transition?.effect).toBe('push')
    const bad = await patchPptxSlideTransitions(original, [
      { slideIndex: 0, transition: { effect: 'zoom' as never } },
    ])
    expect(bad.bytes).toBeNull()
    expect(bad.reason).toBe('invalid-transition')
    const badSlide = await patchPptxSlideTransitions(original, [
      { slideIndex: 9, transition: null },
    ])
    expect(badSlide.bytes).toBeNull()
    expect(badSlide.reason).toBe('slide-missing')
  })

  it('合并与取消合并表格单元格', async () => {
    const original = await makePptx()
    const initial = await extractPptxTableMergeSeed(original)
    expect(initial.slides[0]!.tables).toEqual([])
    const merged = await patchPptxTableMerges(original, [
      { slideIndex: 0, sourceIndex: 0, ops: [{ kind: 'merge', row: 0, col: 0, rowSpan: 2, colSpan: 2 }] },
    ])
    expect(merged.bytes).toBeTruthy()
    expect(merged.changedTables).toBe(1)
    const seed = await extractPptxTableMergeSeed(merged.bytes!)
    expect(seed.slides[0]!.tables).toEqual([
      { sourceIndex: 0, merges: [{ row: 0, col: 0, rowSpan: 2, colSpan: 2 }] },
    ])
    const zip = await JSZip.loadAsync(merged.bytes!)
    const xml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(xml).toContain('gridSpan="2"')
    expect(xml).toContain('rowSpan="2"')
    expect(xml).toContain('hMerge="1"')
    expect(xml).toContain('vMerge="1"')
    const unmerged = await patchPptxTableMerges(merged.bytes!, [
      { slideIndex: 0, sourceIndex: 0, ops: [{ kind: 'unmerge', row: 1, col: 1 }] },
    ])
    expect(unmerged.bytes).toBeTruthy()
    expect((await extractPptxTableMergeSeed(unmerged.bytes!)).slides[0]!.tables).toEqual([])
    const bad = await patchPptxTableMerges(original, [
      { slideIndex: 0, sourceIndex: 0, ops: [{ kind: 'merge', row: 0, col: 0, rowSpan: 1, colSpan: 1 }] },
    ])
    expect(bad.bytes).toBeNull()
    expect(bad.reason).toBe('invalid-merge')
    const noMerge = await patchPptxTableMerges(original, [
      { slideIndex: 0, sourceIndex: 0, ops: [{ kind: 'unmerge', row: 0, col: 0 }] },
    ])
    expect(noMerge.bytes).toBeNull()
    expect(noMerge.reason).toBe('invalid-merge')
  })

  it('设置与读取幻灯片隐藏状态', async () => {
    const original = await makePptx()
    expect((await extractPptxSlideHiddenSeed(original)).slides).toEqual([
      { slideIndex: 0, hidden: false },
      { slideIndex: 1, hidden: false },
    ])
    const hidden = await patchPptxSlideHidden(original, [{ slideIndex: 1, hidden: true }])
    expect(hidden.bytes).toBeTruthy()
    expect((await extractPptxSlideHiddenSeed(hidden.bytes!)).slides[1]!.hidden).toBe(true)
    const zip = await JSZip.loadAsync(hidden.bytes!)
    const xml = await zip.file('ppt/slides/slide2.xml')!.async('string')
    expect(xml).toContain('show="0"')
    const shown = await patchPptxSlideHidden(hidden.bytes!, [{ slideIndex: 1, hidden: false }])
    expect((await extractPptxSlideHiddenSeed(shown.bytes!)).slides[1]!.hidden).toBe(false)
  })

  it('读取并改写局部文字 run 的字号/加粗/斜体/下划线/颜色/字体', async () => {
    const original = await makePptx()
    const zip = await JSZip.loadAsync(original)
    const xml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    zip.file(
      'ppt/slides/slide1.xml',
      xml.replace(
        '<a:r><a:rPr lang="zh-CN" sz="3600" b="1"/><a:t>旧标题</a:t></a:r>',
        '<a:r><a:rPr lang="zh-CN" sz="3600" b="1"/><a:t>旧</a:t></a:r><a:r><a:rPr lang="zh-CN" sz="2000"/><a:t>标题</a:t></a:r>',
      ),
    )
    const withRuns = await zip.generateAsync({ type: 'uint8array' })
    const seed = await extractPptxRichTextSeed(withRuns)
    const runs = seed.slides[0]!.runs.filter((run) => run.sourceIndex === 1)
    expect(runs).toEqual([
      { sourceIndex: 1, paragraphIndex: 0, runIndex: 0, text: '旧', bold: true, fontSizePt: 36 },
      { sourceIndex: 1, paragraphIndex: 0, runIndex: 1, text: '标题', fontSizePt: 20 },
    ])
    const patched = await patchPptxRichTextRuns(withRuns, [
      {
        slideIndex: 0,
        sourceIndex: 1,
        paragraphIndex: 0,
        runIndex: 1,
        italic: true,
        underline: true,
        fontSizePt: 24,
        color: 'ff0000',
        fontFace: '黑体',
      },
    ])
    expect(patched.reason).toBeUndefined()
    expect(patched.changedRuns).toBe(1)
    const round = (await extractPptxRichTextSeed(patched.bytes!)).slides[0]!.runs.filter(
      (run) => run.sourceIndex === 1,
    )
    expect(round[0]).toMatchObject({ text: '旧', bold: true, fontSizePt: 36 })
    expect(round[1]).toMatchObject({
      text: '标题',
      italic: true,
      underline: true,
      fontSizePt: 24,
      color: 'FF0000',
      fontFace: '黑体',
    })
    const bad = await patchPptxRichTextRuns(withRuns, [
      { slideIndex: 0, sourceIndex: 1, paragraphIndex: 0, runIndex: 1, color: '红' },
    ])
    expect(bad.reason).toBe('invalid-style')
  })

  it('新增与删除图片并支持 SVG/WebP 等格式', async () => {
    const original = await makePptx()
    const svgUrl = `data:image/svg+xml;base64,${btoa('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60"></svg>')}`
    const added = await patchPptxImageLifecycle(original, [
      { kind: 'add', slideIndex: 0, dataUrl: svgUrl, name: '新图' },
    ])
    expect(added.reason).toBeUndefined()
    expect(added.changedImages).toBe(1)
    const seed = await extractPptxImageSeed(added.bytes!)
    expect(seed.slides[0]!.images).toHaveLength(1)
    expect(seed.slides[0]!.images[0]).toMatchObject({
      name: '新图',
      format: 'svg',
      width: 120 * 9525,
      height: 60 * 9525,
    })
    const zip = await JSZip.loadAsync(added.bytes!)
    const types = await zip.file('[Content_Types].xml')!.async('string')
    expect(types).toContain('Extension="svg"')
    const removed = await patchPptxImageLifecycle(added.bytes!, [
      { kind: 'remove', slideIndex: 0, imageIndex: 0 },
    ])
    expect((await extractPptxImageSeed(removed.bytes!)).slides[0]!.images).toEqual([])
    expect((await extractPptxImageSeed(removed.bytes!)).slides[1]!.images).toHaveLength(1)
  })

  it('图表支持增删系列、切换类型以及新增/删除图表对象', async () => {
    const original = await makePptx()
    const seed = await extractPptxChartSeed(original)
    const base = seed.slides[1]!.charts[0]!
    const addedSeries = await patchPptxChartData(original, [
      {
        chartPath: base.chartPath,
        data: {
          ...base.data,
          series: [...base.data.series, { name: '三季度', values: [0, 0] }],
        },
      },
    ])
    expect(addedSeries.reason).toBeUndefined()
    const round = await extractPptxChartSeed(addedSeries.bytes!)
    expect(round.slides[1]!.charts[0]!.data.series.map((item) => item.name)).toEqual([
      '一季度',
      '二季度',
      '三季度',
    ])
    expect(round.slides[1]!.charts[0]!.data.series[2]!.values).toEqual([0, 0])
    const removedSeries = await patchPptxChartData(addedSeries.bytes!, [
      {
        chartPath: base.chartPath,
        data: { ...base.data, series: [base.data.series[0]!] },
      },
    ])
    expect(
      (await extractPptxChartSeed(removedSeries.bytes!)).slides[1]!.charts[0]!.data.series,
    ).toHaveLength(1)

    const addedChart = await patchPptxChartObjects(original, [
      { kind: 'add', slideIndex: 0, data: base.data },
    ])
    expect(addedChart.reason).toBeUndefined()
    const slide0Charts = (await extractPptxChartSeed(addedChart.bytes!)).slides[0]!.charts
    expect(slide0Charts).toHaveLength(1)
    const typed = await patchPptxChartObjects(addedChart.bytes!, [
      { kind: 'type', slideIndex: 0, chartIndex: 0, chartType: 'line' },
    ])
    expect((await extractPptxChartSeed(typed.bytes!)).slides[0]!.charts[0]!.data.chartType).toBe(
      'line',
    )
    const removed = await patchPptxChartObjects(typed.bytes!, [
      { kind: 'remove', slideIndex: 0, chartIndex: 0 },
    ])
    expect((await extractPptxChartSeed(removed.bytes!)).slides[0]!.charts).toEqual([])
  })

  it('读取版式列表并切换幻灯片版式', async () => {
    const original = await makePptx()
    const seed = await extractPptxLayoutSeed(original)
    expect(seed.layouts.map((item) => item.name)).toEqual(['标题版式', '内容版式'])
    expect(seed.layouts[0]!.masterPath).toBe('ppt/slideMasters/slideMaster1.xml')
    expect(seed.layouts[0]!.placeholderCount).toBe(1)
    expect(seed.layouts[0]!.placeholders[0]).toEqual({
      type: 'title',
      name: '标题占位符',
      x: 838200,
      y: 365125,
      width: 10515600,
      height: 1325563,
    })
    expect(seed.slides[0]!.currentLayoutPath).toBe('ppt/slideLayouts/slideLayout1.xml')
    const switched = await patchPptxSlideLayouts(original, [
      { slideIndex: 0, layoutPath: 'ppt/slideLayouts/slideLayout2.xml' },
    ])
    expect(switched.reason).toBeUndefined()
    expect(switched.changedSlides).toBe(1)
    expect((await extractPptxLayoutSeed(switched.bytes!)).slides[0]!.currentLayoutPath).toBe(
      'ppt/slideLayouts/slideLayout2.xml',
    )
    expect((await extractPptxTextSeed(switched.bytes!)).slides[0]!.blocks[0]!.text).toBe('旧标题')
    const missing = await patchPptxSlideLayouts(original, [
      { slideIndex: 0, layoutPath: 'ppt/slideLayouts/slideLayout9.xml' },
    ])
    expect(missing.reason).toBe('layout-missing')
  })

  it('读取版式母版主题字体、配色与纯色背景', async () => {
    const original = await makePptx()
    const zip = await JSZip.loadAsync(original)
    const layout = await zip.file('ppt/slideLayouts/slideLayout1.xml')!.async('string')
    zip.file(
      'ppt/slideLayouts/slideLayout1.xml',
      layout.replace(
        '<p:cSld name="标题版式">',
        '<p:cSld name="标题版式"><p:bg><p:bgPr><a:solidFill><a:srgbClr val="F0F4FF"/></a:solidFill></p:bgPr></p:bg>',
      ),
    )
    zip.file(
      'ppt/slideMasters/slideMaster1.xml',
      `<p:sldMaster xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:cSld><p:bg><p:bgPr><a:blipFill><a:blip r:embed="rIdBg"/></a:blipFill></p:bgPr></p:bg></p:cSld></p:sldMaster>`,
    )
    zip.file(
      'ppt/slideMasters/_rels/slideMaster1.xml.rels',
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdTheme" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/><Relationship Id="rIdBg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/bg.png"/></Relationships>`,
    )
    zip.file('ppt/media/bg.png', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]))
    zip.file(
      'ppt/theme/theme1.xml',
      `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:themeElements><a:clrScheme name="测试"><a:dk1><a:srgbClr val="111111"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1><a:accent1><a:srgbClr val="336699"/></a:accent1></a:clrScheme><a:fontScheme name="测试"><a:majorFont><a:latin typeface="等线 Light"/></a:majorFont><a:minorFont><a:latin typeface="等线"/></a:minorFont></a:fontScheme><a:fmtScheme name="测试"><a:effectStyleLst><a:effectStyle><a:effectLst><a:outerShdw/><a:glow/></a:effectLst></a:effectStyle></a:effectStyleLst></a:fmtScheme></a:themeElements></a:theme>`,
    )
    const themed = await zip.generateAsync({ type: 'uint8array' })
    const seed = await extractPptxLayoutSeed(themed)
    const info = seed.layouts[0]!
    expect(info.themeMajorFont).toBe('等线 Light')
    expect(info.themeMinorFont).toBe('等线')
    expect(info.themeColors).toMatchObject({ dk1: '111111', lt1: 'FFFFFF', accent1: '336699' })
    expect(info.background).toBe('F0F4FF')
    expect(info.backgroundImageDataUrl).toMatch(/^data:image\/png;base64,/)
    expect(info.themeEffectStyles).toEqual(['外阴影', '发光'])
    const gradZip = await JSZip.loadAsync(themed)
    const gradLayout = await gradZip.file('ppt/slideLayouts/slideLayout1.xml')!.async('string')
    gradZip.file(
      'ppt/slideLayouts/slideLayout1.xml',
      gradLayout.replace(
        /<p:bg>[\s\S]*?<\/p:bg>/,
        '<p:bg><p:bgPr><a:gradFill><a:gsLst><a:gs pos="0"><a:srgbClr val="112233"/></a:gs><a:gs pos="100000"><a:srgbClr val="445566"/></a:gs></a:gsLst></a:gradFill></p:bgPr></p:bg>',
      ),
    )
    const gradSeed = await extractPptxLayoutSeed(await gradZip.generateAsync({ type: 'uint8array' }))
    expect(gradSeed.layouts[0]!.backgroundGradient).toEqual(['112233', '445566'])
  })

  it('设置、读取与清除幻灯片对象动画时间轴', async () => {
    const original = await makePptx()
    const patched = await patchPptxAnimations(original, [
      {
        slideIndex: 0,
        animations: [
          { sourceIndex: 1, effect: 'fade', trigger: 'afterPrevious', durationMs: 800 },
          { sourceIndex: 0, effect: 'dissolve', trigger: 'afterPrevious', durationMs: 500 },
          { sourceIndex: 0, effect: 'bounce', trigger: 'afterPrevious', durationMs: 500 },
          {
            sourceIndex: 1,
            effect: 'path',
            trigger: 'afterPrevious',
            durationMs: 1200,
            pathDx: 0.25,
            pathDy: 0.5,
            easing: 'easeInOut',
          },
          {
            sourceIndex: 2,
            effect: 'spin',
            trigger: 'withPrevious',
            durationMs: 400,
            delayMs: 1500,
            repeatCount: 3,
          },
        ],
      },
    ])
    expect(patched.reason).toBeUndefined()
    expect(patched.changedSlides).toBe(1)
    const patchedZip = await JSZip.loadAsync(patched.bytes!)
    const patchedXml = await patchedZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(patchedXml).toContain('delay="201500"')
    expect(patchedXml).toContain('repeatCount="3000"')
    expect(patchedXml).toContain('presetID="9"')
    expect(patchedXml).toContain('presetID="26"')
    expect(patchedXml).toContain('presetClass="path"')
    expect(patchedXml).toContain('path="M 0 0 L 0.25 0.5 E"')
    expect(patchedXml).toContain('accel="50000" decel="50000"')
    expect((await extractPptxAnimationSeed(patched.bytes!)).slides[0]!.animations).toEqual([
      { sourceIndex: 1, effect: 'fade', trigger: 'afterPrevious', durationMs: 800 },
      { sourceIndex: 0, effect: 'dissolve', trigger: 'afterPrevious', durationMs: 500 },
      { sourceIndex: 0, effect: 'bounce', trigger: 'afterPrevious', durationMs: 500 },
      {
        sourceIndex: 1,
        effect: 'path',
        trigger: 'afterPrevious',
        durationMs: 1200,
        pathDx: 0.25,
        pathDy: 0.5,
        easing: 'easeInOut',
      },
      {
        sourceIndex: 2,
        effect: 'spin',
        trigger: 'withPrevious',
        durationMs: 400,
        delayMs: 1500,
        repeatCount: 3,
      },
    ])
    const cleared = await patchPptxAnimations(patched.bytes!, [{ slideIndex: 0, animations: [] }])
    expect((await extractPptxAnimationSeed(cleared.bytes!)).slides[0]!.animations).toEqual([])
    const bad = await patchPptxAnimations(original, [
      { slideIndex: 0, animations: [{ sourceIndex: 1, effect: 'fade', trigger: 'onClick', durationMs: 1 }] },
    ])
    expect(bad.reason).toBe('invalid-animation')
  })

  it('仅改写文字后原切换、动画时间轴、备注与版式母版节点完整存活', async () => {
    const original = await makePptx()
    const seedZip = await JSZip.loadAsync(original)
    const slide1Xml = await seedZip.file('ppt/slides/slide1.xml')!.async('string')
    const preserved =
      '<p:transition spd="slow"><p:fade/></p:transition>' +
      '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" fill="hold"><p:childTnLst><p:par><p:cTn id="2" presetID="9" presetClass="entr"/></p:par></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>'
    seedZip.file('ppt/slides/slide1.xml', slide1Xml.replace('</p:sld>', `${preserved}</p:sld>`))
    const withDecor = await seedZip.generateAsync({ type: 'uint8array' })

    const patched = await patchPptxTextBlocks(withDecor, [
      { slideIndex: 0, sourceIndex: 1, text: '保真新标题' },
    ])
    expect(patched.bytes).toBeTruthy()

    const outZip = await JSZip.loadAsync(patched.bytes!)
    const outSlide1 = await outZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(outSlide1).toContain('<p:transition spd="slow"><p:fade/></p:transition>')
    expect(outSlide1).toContain('<p:timing>')
    expect(outSlide1).toContain('presetID="9"')
    expect(outSlide1).toContain('保真新标题')

    const notes = await outZip.file('ppt/notesSlides/notesSlide1.xml')!.async('string')
    expect(notes).toContain('旧备注内容')
    expect(outZip.file('ppt/slideLayouts/slideLayout1.xml')).toBeTruthy()
    expect(outZip.file('ppt/slideMasters/slideMaster1.xml')).toBeTruthy()

    const round = await extractPptxTextSeed(patched.bytes!)
    expect(round.slides[0]!.blocks.find((block) => block.text === '保真新标题')).toBeTruthy()
  })

  it('组合内嵌套形状可在组内调整层级并保留组结构', async () => {
    const original = await makePptx()
    const zip = await JSZip.loadAsync(original)
    const xml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    const group = `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="20" name="组合 20"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="4000000" cy="2000000"/><a:chOff x="0" y="0"/><a:chExt cx="4000000" cy="2000000"/></a:xfrm></p:grpSpPr>${textShapeXml(21, '组内甲', ['甲'])}${textShapeXml(22, '组内乙', ['乙'])}</p:grpSp>`
    zip.file('ppt/slides/slide1.xml', xml.replace('</p:spTree>', `${group}</p:spTree>`))
    const withGroup = await zip.generateAsync({ type: 'uint8array' })
    const before = await extractPptxTextSeed(withGroup)
    const beforeBlocks = before.slides[0]!.blocks
    expect(beforeBlocks.find((block) => block.text === '甲')?.sourceIndex).toBe(3)
    expect(beforeBlocks.find((block) => block.text === '乙')?.sourceIndex).toBe(4)
    const moved = await patchPptxShapeLayer(withGroup, [
      { slideIndex: 0, sourceIndex: 4, delta: -1 },
    ])
    expect(moved.reason).toBeUndefined()
    const after = await extractPptxTextSeed(moved.bytes!)
    expect(after.slides[0]!.blocks.find((block) => block.text === '乙')?.sourceIndex).toBe(3)
    expect(after.slides[0]!.blocks.find((block) => block.text === '甲')?.sourceIndex).toBe(4)
  })

  it('取消嵌套组合时递归展开子组合并保留形状与文字', async () => {
    const original = await makePptx()
    const zip = await JSZip.loadAsync(original)
    const xml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    const innerGroup = `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="23" name="子组合"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="2000000" cy="1000000"/><a:chOff x="0" y="0"/><a:chExt cx="2000000" cy="1000000"/></a:xfrm></p:grpSpPr>${textShapeXml(21, '组内甲', ['甲'])}${textShapeXml(22, '组内乙', ['乙'])}</p:grpSp>`
    const outerGroup = `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="20" name="外层组合"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="100000" y="100000"/><a:ext cx="4000000" cy="2000000"/><a:chOff x="0" y="0"/><a:chExt cx="2000000" cy="1000000"/></a:xfrm></p:grpSpPr>${innerGroup}</p:grpSp>`
    zip.file('ppt/slides/slide1.xml', xml.replace('</p:spTree>', `${outerGroup}</p:spTree>`))
    const withGroups = await zip.generateAsync({ type: 'uint8array' })
    const seed = await extractPptxShapeGroupSeed(withGroups)
    expect(seed.slides[0]!.groups).toHaveLength(1)
    const ungrouped = await patchPptxShapeGroup(withGroups, [
      { slideIndex: 0, ops: [{ kind: 'ungroup', groupIndex: 0 }] },
    ])
    expect(ungrouped.reason).toBeUndefined()
    const roundZip = await JSZip.loadAsync(ungrouped.bytes!)
    const roundXml = await roundZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(roundXml).not.toContain('<p:grpSp>')
    const blocks = (await extractPptxTextSeed(ungrouped.bytes!)).slides[0]!.blocks
    expect(blocks.map((block) => block.text)).toContain('甲')
    expect(blocks.map((block) => block.text)).toContain('乙')
  })

  it('改写图片位置与尺寸并保留旋转裁剪', async () => {
    const original = await makePptx()
    const transformed = await patchPptxImageTransform(original, [
      { slideIndex: 1, imageIndex: 0, rotation: 30, crop: { left: 0.1, top: 0.2 } },
    ])
    const moved = await patchPptxImageGeometry(transformed.bytes!, [
      { slideIndex: 1, imageIndex: 0, x: 1234567, y: 2345678, width: 3000000, height: 2000000 },
    ])
    expect(moved.reason).toBeUndefined()
    expect(moved.changedImages).toBe(1)
    const round = (await extractPptxImageSeed(moved.bytes!)).slides[1]!.images[0]!
    expect(round).toMatchObject({
      x: 1234567,
      y: 2345678,
      width: 3000000,
      height: 2000000,
      rotation: 30,
      crop: { left: 0.1, top: 0.2, right: 0, bottom: 0 },
    })
    const bad = await patchPptxImageGeometry(original, [
      { slideIndex: 1, imageIndex: 0, width: 0 },
    ])
    expect(bad.reason).toBe('invalid-geometry')
  })
})
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { parsePptx, parsePptxVisual } from '@/components/media/pptx-visual-parser'
import { extractPptxEditorSeed, patchPptxEdits, patchPptxText, type PptxTableCellStyle } from '../pptx-revision'

function bytesBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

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

async function makeChartPptx(): Promise<ArrayBuffer> {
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
    'ppt/slides/_rels/slide1.xml.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/>
    </Relationships>`,
  )
  zip.file(
    'ppt/slides/slide1.xml',
    slideXml(
      `${textShapeXml(2, '标题 1', '销售概览', 3200)}
      <p:graphicFrame>
        <p:nvGraphicFramePr><p:cNvPr id="10" name="季度图表"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>
        <p:xfrm><a:off x="1000000" y="1800000"/><a:ext cx="7000000" cy="3200000"/></p:xfrm>
        <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
          <c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId3"/>
        </a:graphicData></a:graphic>
      </p:graphicFrame>`,
    ),
  )
  zip.file(
    'ppt/charts/chart1.xml',
    `<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"
      xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
      <c:chart>
        <c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>季度销量</a:t></a:r></a:p></c:rich></c:tx></c:title>
        <c:plotArea><c:barChart><c:barDir val="col"/>
          <c:ser><c:idx val="0"/><c:order val="0"/>
            <c:tx><c:strRef><c:f>Sheet1!$B$1</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>销售额</c:v></c:pt></c:strCache></c:strRef></c:tx>
            <c:cat><c:strRef><c:f>Sheet1!$A$2:$A$3</c:f><c:strCache><c:ptCount val="2"/><c:pt idx="0"><c:v>一季度</c:v></c:pt><c:pt idx="1"><c:v>二季度</c:v></c:pt></c:strCache></c:strRef></c:cat>
            <c:val><c:numRef><c:f>Sheet1!$B$2:$B$3</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="2"/><c:pt idx="0"><c:v>100</c:v></c:pt><c:pt idx="1"><c:v>200</c:v></c:pt></c:numCache></c:numRef></c:val>
          </c:ser>
        </c:barChart></c:plotArea>
      </c:chart>
    </c:chartSpace>`,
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

function basicShapeXml(): string {
  return `<p:sp>
    <p:nvSpPr><p:cNvPr id="5" name="椭圆色块"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
    <p:spPr>
      <a:xfrm rot="1800000"><a:off x="2000000" y="1500000"/><a:ext cx="3000000" cy="2000000"/></a:xfrm>
      <a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>
      <a:solidFill><a:srgbClr val="FFE4B5"/></a:solidFill>
      <a:ln w="25400"><a:solidFill><a:srgbClr val="2563EB"/></a:solidFill></a:ln>
    </p:spPr>
  </p:sp>`
}

async function makeShapePptx(): Promise<ArrayBuffer> {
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
    slideXml(`${textShapeXml(2, '标题 1', '形状页', 3200)}${basicShapeXml()}`),
  )
  return zip.generateAsync({ type: 'arraybuffer' })
}

async function makeStructuralPptx(): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
      <Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
      <Override PartName="/ppt/slides/slide2.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
      <Override PartName="/ppt/notesSlides/notesSlide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>
    </Types>`,
  )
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
      <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/presProps" Target="presProps.xml"/>
    </Relationships>`,
  )
  zip.file(
    'ppt/presProps.xml',
    '<p:presentationPr xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>',
  )
  zip.file(
    'ppt/slides/slide1.xml',
    slideXml(`${textShapeXml(2, '标题 1', '旧标题', 3600)}${textShapeXml(3, '正文 1', '旧正文')}`),
  )
  zip.file(
    'ppt/slides/_rels/slide1.xml.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
      <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide1.xml"/>
    </Relationships>`,
  )
  zip.file('ppt/slides/slide2.xml', slideXml(textShapeXml(2, '正文 1', '第二页内容')))
  zip.file(
    'ppt/notesSlides/notesSlide1.xml',
    '<p:notes xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>',
  )
  return zip.generateAsync({ type: 'arraybuffer' })
}

const PNG_A_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
const PNG_B_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
const PNG_A_URL = `data:image/png;base64,${PNG_A_BASE64}`
const PNG_B_URL = `data:image/png;base64,${PNG_B_BASE64}`

function pictureXml(id: number, name: string, rid: string): string {
  return `<p:pic>
    <p:nvPicPr><p:cNvPr id="${id}" name="${name}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>
    <p:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>
    <p:spPr><a:xfrm><a:off x="1000000" y="2000000"/><a:ext cx="3000000" cy="2000000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
  </p:pic>`
}

async function makeImagePptx(): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
      <Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
    </Types>`,
  )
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
    slideXml(`${textShapeXml(2, '标题 1', '图片页')}${pictureXml(3, '原有图', 'rId2')}`),
  )
  zip.file(
    'ppt/slides/_rels/slide1.xml.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
      <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/>
    </Relationships>`,
  )
  zip.file('ppt/media/image1.png', PNG_A_BASE64, { base64: true })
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
      strike: false,
      fontFamily: '',
      letterSpacingPt: 0,
      color: '#111827',
      highlight: null,
      align: 'left',
      verticalAlign: 'top',
      lineSpacing: 100,
      bullet: 'none',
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

  it('写回文本字体与字符间距并支持恢复标准间距和默认字体', async () => {
    const original = await makePptx()
    const styled = await patchPptxEdits(original, {
      textEdits: [
        {
          slideIndex: 1,
          sourceIndex: 0,
          text: '新标题',
          style: { fontFamily: 'Microsoft YaHei', letterSpacingPt: 2 },
        },
      ],
    })
    expect(styled.reason).toBeUndefined()
    expect(styled.changed).toBe(1)
    const deck = await parsePptxVisual(styled.bytes!.buffer as ArrayBuffer)
    const title = deck.slides[0]?.shapes[0]
    expect(title?.kind).toBe('text')
    if (title?.kind !== 'text') return
    expect(title.paragraphs[0]?.runs[0]).toMatchObject({
      text: '新标题',
      fontFamily: 'Microsoft YaHei',
      letterSpacingPt: 2,
    })
    const zip = await JSZip.loadAsync(styled.bytes!)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('spc="200"')
    expect(slideXml).toContain('<a:latin typeface="Microsoft YaHei"/>')
    expect(slideXml).toContain('<a:ea typeface="Microsoft YaHei"/>')

    const reverted = await patchPptxEdits(styled.bytes!.buffer as ArrayBuffer, {
      textEdits: [
        {
          slideIndex: 1,
          sourceIndex: 0,
          text: '新标题',
          style: { fontFamily: '', letterSpacingPt: 0 },
        },
      ],
    })
    expect(reverted.reason).toBeUndefined()
    const revertedDeck = await parsePptxVisual(reverted.bytes!.buffer as ArrayBuffer)
    const revertedTitle = revertedDeck.slides[0]?.shapes[0]
    expect(revertedTitle?.kind).toBe('text')
    if (revertedTitle?.kind !== 'text') return
    expect(revertedTitle.paragraphs[0]?.runs[0]?.fontFamily).toBeUndefined()
    expect(revertedTitle.paragraphs[0]?.runs[0]?.letterSpacingPt).toBeUndefined()
    const revertedZip = await JSZip.loadAsync(reverted.bytes!)
    const revertedXml = await revertedZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(revertedXml).toContain('spc="0"')
    expect(revertedXml).not.toContain('Microsoft YaHei')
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

  it('写回文本高亮底色并支持清除高亮', async () => {
    const original = await makePptx()
    const highlighted = await patchPptxEdits(original, {
      textEdits: [
        {
          slideIndex: 1,
          sourceIndex: 0,
          text: '高亮标题',
          style: { highlight: '#fff176' },
        },
      ],
    })
    expect(highlighted.reason).toBeUndefined()
    expect(highlighted.changed).toBe(1)
    const highlightedDeck = await parsePptxVisual(highlighted.bytes!.buffer as ArrayBuffer)
    const highlightedTitle = highlightedDeck.slides[0]?.shapes[0]
    expect(highlightedTitle?.kind).toBe('text')
    if (highlightedTitle?.kind !== 'text') return
    expect(highlightedTitle.paragraphs[0]?.runs[0]?.highlight).toBe('#FFF176')
    const highlightedZip = await JSZip.loadAsync(highlighted.bytes!)
    const highlightedXml = await highlightedZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(highlightedXml).toContain('<a:highlight><a:srgbClr val="FFF176"/></a:highlight>')

    const cleared = await patchPptxEdits(highlighted.bytes!.buffer as ArrayBuffer, {
      textEdits: [
        {
          slideIndex: 1,
          sourceIndex: 0,
          text: '高亮标题',
          style: { highlight: null },
        },
      ],
    })
    expect(cleared.reason).toBeUndefined()
    expect(cleared.changed).toBe(1)
    const clearedDeck = await parsePptxVisual(cleared.bytes!.buffer as ArrayBuffer)
    const clearedTitle = clearedDeck.slides[0]?.shapes[0]
    expect(
      clearedTitle?.kind === 'text' && clearedTitle.paragraphs[0]?.runs[0]?.highlight,
    ).toBeUndefined()
    const clearedZip = await JSZip.loadAsync(cleared.bytes!)
    const clearedXml = await clearedZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(clearedXml).not.toContain('<a:highlight')
  })

  it('写回文本删除线并支持取消删除线', async () => {
    const original = await makePptx()
    const struck = await patchPptxEdits(original, {
      textEdits: [
        {
          slideIndex: 1,
          sourceIndex: 0,
          text: '删除线标题',
          style: { strike: true },
        },
      ],
    })
    expect(struck.reason).toBeUndefined()
    expect(struck.changed).toBe(1)
    const struckDeck = await parsePptxVisual(struck.bytes!.buffer as ArrayBuffer)
    const struckTitle = struckDeck.slides[0]?.shapes[0]
    expect(struckTitle?.kind).toBe('text')
    if (struckTitle?.kind !== 'text') return
    expect(struckTitle.paragraphs[0]?.runs[0]?.strike).toBe(true)
    const struckZip = await JSZip.loadAsync(struck.bytes!)
    const struckXml = await struckZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(struckXml).toContain('strike="sngStrike"')

    const cleared = await patchPptxEdits(struck.bytes!.buffer as ArrayBuffer, {
      textEdits: [
        {
          slideIndex: 1,
          sourceIndex: 0,
          text: '删除线标题',
          style: { strike: false },
        },
      ],
    })
    expect(cleared.reason).toBeUndefined()
    expect(cleared.changed).toBe(1)
    const clearedDeck = await parsePptxVisual(cleared.bytes!.buffer as ArrayBuffer)
    const clearedTitle = clearedDeck.slides[0]?.shapes[0]
    expect(clearedTitle?.kind === 'text' && clearedTitle.paragraphs[0]?.runs[0]?.strike).toBe(false)
    const clearedZip = await JSZip.loadAsync(cleared.bytes!)
    const clearedXml = await clearedZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(clearedXml).toContain('strike="noStrike"')
  })

  it('调整段落行距与项目符号并写回段落属性', async () => {
    const original = await makePptx()
    const result = await patchPptxEdits(original, {
      textEdits: [
        {
          slideIndex: 1,
          sourceIndex: 0,
          text: '旧标题',
          style: { lineSpacing: 150, bullet: 'dot' },
        },
        {
          slideIndex: 1,
          sourceIndex: 1,
          text: '旧正文',
          style: { bullet: 'dash' },
        },
      ],
    })
    expect(result.reason).toBeUndefined()
    expect(result.changed).toBe(2)
    const deck = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    const title = deck.slides[0]?.shapes[0]
    const body = deck.slides[0]?.shapes[1]
    expect(title?.kind === 'text' && title.paragraphs[0]).toMatchObject({
      lineSpacing: 150,
      bulletStyle: 'dot',
      bullet: '• ',
    })
    expect(body?.kind === 'text' && body.paragraphs[0]).toMatchObject({
      lineSpacing: 100,
      bulletStyle: 'dash',
      bullet: '– ',
    })
    const zip = await JSZip.loadAsync(result.bytes!)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('<a:lnSpc><a:spcPct val="150000"/></a:lnSpc>')
    expect(slideXml).toContain('<a:buChar char="•"/>')
    expect(slideXml).toContain('<a:buChar char="–"/>')
    expect(slideXml).toContain('marL="342900"')
    expect(slideXml).toContain('indent="-342900"')

    const cleared = await patchPptxEdits(bytesBuffer(result.bytes!), {
      textEdits: [{ slideIndex: 1, sourceIndex: 0, text: '旧标题', style: { bullet: 'none' } }],
    })
    expect(cleared.reason).toBeUndefined()
    const clearedDeck = await parsePptxVisual(cleared.bytes!.buffer as ArrayBuffer)
    const clearedTitle = clearedDeck.slides[0]?.shapes[0]
    expect(clearedTitle?.kind === 'text' && clearedTitle.paragraphs[0]?.bulletStyle).toBe('none')
    const zipCleared = await JSZip.loadAsync(cleared.bytes!)
    const clearedXml = await zipCleared.file('ppt/slides/slide1.xml')!.async('string')
    expect(clearedXml).toContain('<a:buNone/>')
    expect(clearedXml).toContain('val="150000"')
  })

  it('写回文本框垂直对齐并支持切换为顶部、居中、底部', async () => {
    const original = await makePptx()
    const centered = await patchPptxEdits(original, {
      textEdits: [
        { slideIndex: 1, sourceIndex: 0, text: '旧标题', style: { verticalAlign: 'center' } },
      ],
    })
    expect(centered.reason).toBeUndefined()
    const centeredDeck = await parsePptxVisual(centered.bytes!.buffer as ArrayBuffer)
    const centeredTitle = centeredDeck.slides[0]?.shapes[0]
    expect(centeredTitle?.kind === 'text' && centeredTitle.alignY).toBe('center')
    const zip = await JSZip.loadAsync(centered.bytes!)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('anchor="ctr"')

    const bottom = await patchPptxEdits(bytesBuffer(centered.bytes!), {
      textEdits: [
        { slideIndex: 1, sourceIndex: 0, text: '旧标题', style: { verticalAlign: 'bottom' } },
      ],
    })
    const bottomDeck = await parsePptxVisual(bottom.bytes!.buffer as ArrayBuffer)
    const bottomTitle = bottomDeck.slides[0]?.shapes[0]
    expect(bottomTitle?.kind === 'text' && bottomTitle.alignY).toBe('bottom')

    const top = await patchPptxEdits(bytesBuffer(bottom.bytes!), {
      textEdits: [
        { slideIndex: 1, sourceIndex: 0, text: '旧标题', style: { verticalAlign: 'top' } },
      ],
    })
    const topDeck = await parsePptxVisual(top.bytes!.buffer as ArrayBuffer)
    const topTitle = topDeck.slides[0]?.shapes[0]
    expect(topTitle?.kind === 'text' && topTitle.alignY).toBe('top')
    const topZip = await JSZip.loadAsync(top.bytes!)
    const topXml = await topZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(topXml).toContain('anchor="t"')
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

  it('写回表格合并单元格并支持拆分为普通单元格', async () => {
    const original = await makeTablePptx()
    const merged = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          tableMerges: [
            {
              sourceIndex: 0,
              merges: [{ row: 0, col: 0, rowSpan: 2, colSpan: 2 }],
            },
          ],
        },
      ],
    })
    expect(merged.reason).toBeUndefined()
    expect(merged.changed).toBe(1)
    const mergedDeck = await parsePptxVisual(merged.bytes!.buffer as ArrayBuffer)
    const mergedTable = mergedDeck.slides[0]?.shapes.find((shape) => shape.kind === 'table')
    expect(mergedTable?.kind === 'table' && mergedTable.merges).toEqual([
      { row: 0, col: 0, rowSpan: 2, colSpan: 2 },
    ])
    const mergedSeed = await extractPptxEditorSeed(merged.bytes!.buffer as ArrayBuffer)
    expect(mergedSeed.slides[0]?.tables[0]?.merges).toEqual([
      { row: 0, col: 0, rowSpan: 2, colSpan: 2 },
    ])
    const mergedZip = await JSZip.loadAsync(merged.bytes!)
    const mergedXml = await mergedZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(mergedXml).toContain('gridSpan="2"')
    expect(mergedXml).toContain('rowSpan="2"')
    expect(mergedXml).toContain('hMerge="1"')
    expect(mergedXml).toContain('vMerge="1"')

    const split = await patchPptxEdits(merged.bytes!.buffer as ArrayBuffer, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          tableMerges: [{ sourceIndex: 0, merges: [] }],
        },
      ],
    })
    expect(split.reason).toBeUndefined()
    expect(split.changed).toBe(1)
    const splitDeck = await parsePptxVisual(split.bytes!.buffer as ArrayBuffer)
    const splitTable = splitDeck.slides[0]?.shapes.find((shape) => shape.kind === 'table')
    expect(splitTable?.kind === 'table' && splitTable.merges).toBeUndefined()
    const splitZip = await JSZip.loadAsync(split.bytes!)
    const splitXml = await splitZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(splitXml).not.toContain('gridSpan=')
    expect(splitXml).not.toContain('rowSpan=')
    expect(splitXml).not.toContain('hMerge=')
    expect(splitXml).not.toContain('vMerge=')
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

  it('表格支持插入删除行列并同步更新网格、外框尺寸与单元格编辑', async () => {
    const original = await makeTablePptx()
    const added = await patchPptxEdits(original, {
      tableStructures: [
        {
          slideIndex: 1,
          sourceIndex: 0,
          ops: [
            { kind: 'insertRow', index: 2 },
            { kind: 'insertCol', index: 1 },
          ],
        },
      ],
      cellEdits: [{ slideIndex: 1, sourceIndex: 0, row: 2, col: 2, text: '新增合计' }],
    })
    expect(added.reason).toBeUndefined()
    expect(added.changed).toBe(3)
    const seed = await extractPptxEditorSeed(added.bytes!.buffer as ArrayBuffer)
    const table = seed.slides[0]?.tables[0]
    expect(table?.rowCount).toBe(3)
    expect(table?.colCount).toBe(3)
    expect(table?.cells.map((cell) => cell.text)).toEqual([
      '季度',
      '',
      '销售额',
      '一季度',
      '',
      '1200',
      '',
      '',
      '新增合计',
    ])
    const zip = await JSZip.loadAsync(added.bytes!)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain(
      '<a:gridCol w="3000000"/><a:gridCol w="3000000"/><a:gridCol w="3000000"/>',
    )
    expect(slideXml).toContain('cx="9000000" cy="3000000"')

    const removed = await patchPptxEdits(original, {
      tableStructures: [
        {
          slideIndex: 1,
          sourceIndex: 0,
          ops: [
            { kind: 'deleteRow', index: 0 },
            { kind: 'deleteCol', index: 0 },
          ],
        },
      ],
    })
    expect(removed.reason).toBeUndefined()
    expect(removed.changed).toBe(2)
    const removedSeed = await extractPptxEditorSeed(removed.bytes!.buffer as ArrayBuffer)
    const shrunk = removedSeed.slides[0]?.tables[0]
    expect(shrunk?.rowCount).toBe(1)
    expect(shrunk?.colCount).toBe(1)
    expect(shrunk?.cells.map((cell) => cell.text)).toEqual(['1200'])
    const removedZip = await JSZip.loadAsync(removed.bytes!)
    const removedXml = await removedZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(removedXml).toContain('<a:gridCol w="3000000"/>')
    expect(removedXml).toContain('cx="3000000" cy="1000000"')
  })

  it('写回表格单元格加粗斜体下划线、对齐、字号、文字色与底纹', async () => {
    const original = await makeTablePptx()
    const result = await patchPptxEdits(original, {
      cellStyleEdits: [
        {
          slideIndex: 1,
          sourceIndex: 0,
          row: 0,
          col: 1,
          style: {
            fontSizePt: 16,
            bold: true,
            italic: true,
            underline: true,
            color: '#C00000',
            align: 'center',
            fill: '#FDE68A',
            borderWidthPt: 1.5,
            borderColor: '#2563EB',
          },
        },
      ],
    })
    expect(result.reason).toBeUndefined()
    expect(result.changed).toBe(1)
    const deck = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    const table = deck.slides[0]?.shapes.find((shape) => shape.kind === 'table')
    expect(table?.kind).toBe('table')
    if (table?.kind !== 'table') return
    expect(table.cellStyles?.[0]?.[1]).toEqual({
      fontSizePt: 16,
      bold: true,
      italic: true,
      underline: true,
      color: '#C00000',
      align: 'center',
      fill: '#FDE68A',
      borderWidthPt: 1.5,
      borderColor: '#2563EB',
    })
    expect(table.cellStyles?.[1]?.[0]).toMatchObject({
      fontSizePt: 14,
      bold: false,
      fill: null,
      borderWidthPt: null,
      borderColor: null,
    })
    const zip = await JSZip.loadAsync(result.bytes!)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('val="FDE68A"')
    expect(slideXml).toContain('sz="1600"')
    expect(slideXml).toContain('b="1"')
    expect(slideXml).toContain('i="1"')
    expect(slideXml).toContain('u="sng"')
    expect(slideXml).toContain('algn="ctr"')
    expect(slideXml).toContain('val="C00000"')
    expect(slideXml).toContain('a:lnL w="19050"')
    expect(slideXml).toContain('a:lnB w="19050"')
    expect(slideXml).toContain('val="2563EB"')
  })

  it('写回表格单元格删除线与文字高亮并支持取消', async () => {
    const original = await makeTablePptx()
    const result = await patchPptxEdits(original, {
      cellStyleEdits: [
        {
          slideIndex: 1,
          sourceIndex: 0,
          row: 0,
          col: 0,
          style: {
            fontSizePt: 14,
            bold: true,
            italic: false,
            underline: false,
            strike: true,
            highlight: '#BBF7D0',
            fontFamily: 'SimSun',
            letterSpacingPt: 1.5,
            color: '#111827',
            align: 'center',
            fill: null,
            borderWidthPt: null,
            borderColor: null,
          },
        },
      ],
    })
    expect(result.reason).toBeUndefined()
    expect(result.changed).toBe(1)
    const deck = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    const table = deck.slides[0]?.shapes.find((shape) => shape.kind === 'table')
    expect(table?.kind).toBe('table')
    if (table?.kind !== 'table') return
    expect(table.cellStyles?.[0]?.[0]).toMatchObject({
      strike: true,
      highlight: '#BBF7D0',
      fontFamily: 'SimSun',
      letterSpacingPt: 1.5,
    })
    const zip = await JSZip.loadAsync(result.bytes!)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('spc="150"')
    expect(slideXml).toContain('<a:ea typeface="SimSun"/>')

    const cleared = await patchPptxEdits(result.bytes!.buffer as ArrayBuffer, {
      cellStyleEdits: [
        {
          slideIndex: 1,
          sourceIndex: 0,
          row: 0,
          col: 0,
          style: {
            fontSizePt: 14,
            bold: true,
            italic: false,
            underline: false,
            strike: false,
            highlight: null,
            fontFamily: '',
            letterSpacingPt: 0,
            color: '#111827',
            align: 'center',
            fill: null,
            borderWidthPt: null,
            borderColor: null,
          },
        },
      ],
    })
    expect(cleared.reason).toBeUndefined()
    const clearedDeck = await parsePptxVisual(cleared.bytes!.buffer as ArrayBuffer)
    const clearedTable = clearedDeck.slides[0]?.shapes.find((shape) => shape.kind === 'table')
    expect(clearedTable?.kind).toBe('table')
    if (clearedTable?.kind !== 'table') return
    expect(clearedTable.cellStyles?.[0]?.[0]?.strike).toBeUndefined()
    expect(clearedTable.cellStyles?.[0]?.[0]?.highlight).toBeUndefined()
    expect(clearedTable.cellStyles?.[0]?.[0]?.fontFamily).toBeUndefined()
    expect(clearedTable.cellStyles?.[0]?.[0]?.letterSpacingPt).toBeUndefined()
    const clearedZip = await JSZip.loadAsync(cleared.bytes!)
    const clearedXml = await clearedZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(clearedXml).toContain('strike="noStrike"')
    expect(clearedXml).toContain('spc="0"')
    expect(clearedXml).not.toContain('SimSun')
  })

  it('写回幻灯片背景色并支持恢复跟随母版背景', async () => {
    const original = await makePptx()
    const colored = await patchPptxEdits(original, {
      deck: [
        { kind: 'keep', sourceIndex: 1, background: '#DBEAFE' },
        { kind: 'keep', sourceIndex: 2 },
      ],
    })
    expect(colored.reason).toBeUndefined()
    expect(colored.changed).toBe(1)
    const coloredDeck = await parsePptxVisual(colored.bytes!.buffer as ArrayBuffer)
    expect(coloredDeck.slides[0]?.backgroundOverride).toBe('#DBEAFE')
    expect(coloredDeck.slides[0]?.background).toBe('#DBEAFE')
    const coloredZip = await JSZip.loadAsync(colored.bytes!)
    const coloredXml = await coloredZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(coloredXml).toContain('<p:bg><p:bgPr>')
    expect(coloredXml).toContain('val="DBEAFE"')

    const cleared = await patchPptxEdits(colored.bytes!.buffer as ArrayBuffer, {
      deck: [{ kind: 'keep', sourceIndex: 1, background: null }],
    })
    expect(cleared.reason).toBeUndefined()
    const clearedDeck = await parsePptxVisual(cleared.bytes!.buffer as ArrayBuffer)
    expect(clearedDeck.slides[0]?.backgroundOverride).toBeNull()
    const clearedZip = await JSZip.loadAsync(cleared.bytes!)
    const clearedXml = await clearedZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(clearedXml).not.toContain('<p:bg>')
  })

  it('写回幻灯片切换效果并支持取消', async () => {
    const original = await makePptx()
    const applied = await patchPptxEdits(original, {
      deck: [
        { kind: 'keep', sourceIndex: 1, transition: { effect: 'push', speed: 'slow' } },
        { kind: 'keep', sourceIndex: 2 },
      ],
    })
    expect(applied.reason).toBeUndefined()
    expect(applied.changed).toBe(1)
    const appliedDeck = await parsePptxVisual(applied.bytes!.buffer as ArrayBuffer)
    expect(appliedDeck.slides[0]?.transition).toEqual({ effect: 'push', speed: 'slow' })
    const appliedZip = await JSZip.loadAsync(applied.bytes!)
    const appliedXml = await appliedZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(appliedXml).toContain('<p:transition spd="slow"><p:push dir="l"/></p:transition>')

    const timed = await patchPptxEdits(applied.bytes!.buffer as ArrayBuffer, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          transition: { effect: 'fade', speed: 'fast', advanceMs: 5000 },
        },
        { kind: 'keep', sourceIndex: 2 },
      ],
    })
    expect(timed.reason).toBeUndefined()
    const timedDeck = await parsePptxVisual(timed.bytes!.buffer as ArrayBuffer)
    expect(timedDeck.slides[0]?.transition).toEqual({
      effect: 'fade',
      speed: 'fast',
      advanceMs: 5000,
    })
    const timedZip = await JSZip.loadAsync(timed.bytes!)
    const timedXml = await timedZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(timedXml).toContain('<p:transition spd="fast" advTm="5000"><p:fade/></p:transition>')

    const cleared = await patchPptxEdits(applied.bytes!.buffer as ArrayBuffer, {
      deck: [
        { kind: 'keep', sourceIndex: 1, transition: null },
        { kind: 'keep', sourceIndex: 2 },
      ],
    })
    expect(cleared.reason).toBeUndefined()
    expect(cleared.changed).toBe(1)
    const clearedDeck = await parsePptxVisual(cleared.bytes!.buffer as ArrayBuffer)
    expect(clearedDeck.slides[0]?.transition).toBeNull()
    const clearedZip = await JSZip.loadAsync(cleared.bytes!)
    const clearedXml = await clearedZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(clearedXml).not.toContain('<p:transition')
  })

  it('在已有幻灯片末尾插入新表格并写回单元格文字与样式', async () => {
    const original = await makeTablePptx()
    const bold: PptxTableCellStyle = {
      fontSizePt: 16,
      bold: true,
      italic: false,
      underline: false,
      color: '#1D4ED8',
      align: 'center',
      fill: '#DBEAFE',
      borderWidthPt: 1,
      borderColor: '#1D4ED8',
    }
    const result = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          addedTables: [
            {
              name: '汇总表',
              rowCount: 2,
              colCount: 2,
              columnWidths: [2000000, 2500000],
              rowHeights: [500000, 600000],
              cells: [
                { row: 0, col: 0, text: '项目', style: bold },
                { row: 0, col: 1, text: '合计' },
                { row: 1, col: 0, text: '一季度' },
                { row: 1, col: 1, text: '& <900>' },
              ],
            },
          ],
        },
      ],
    })
    expect(result.reason).toBeUndefined()
    expect(result.changed).toBe(1)
    const deck = await extractPptxEditorSeed(result.bytes!.buffer as ArrayBuffer)
    expect(deck.slides[0]?.tables).toHaveLength(2)
    const added = deck.slides[0]?.tables[1]
    expect(added?.name).toBe('汇总表')
    expect(added?.rowCount).toBe(2)
    expect(added?.colCount).toBe(2)
    expect(added?.cells.map((cell) => cell.text)).toEqual(['项目', '合计', '一季度', '& <900>'])
    expect(added?.cells[0]?.style.bold).toBe(true)
    expect(added?.cells[0]?.style.color).toBe('#1D4ED8')
    expect(added?.cells[0]?.style.fill).toBe('#DBEAFE')
    const zip = await JSZip.loadAsync(result.bytes!)
    const xml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(xml).toContain('name="汇总表"')
    expect(xml).toContain('&amp; &lt;900&gt;')
  })

  it('新增表格支持外部超链接并在普通页与空白页写回关系', async () => {
    const original = await makePptx()
    const result = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          addedTables: [
            {
              name: '链接表',
              rowCount: 1,
              colCount: 1,
              cells: [{ row: 0, col: 0, text: '单元格' }],
              hyperlink: 'https://example.com/new-table',
            },
          ],
        },
        { kind: 'keep', sourceIndex: 2 },
        {
          kind: 'blank',
          title: '链接表格页',
          addedTables: [
            {
              name: '空白页表',
              rowCount: 1,
              colCount: 1,
              cells: [{ row: 0, col: 0, text: '空白页' }],
              hyperlink: 'mailto:blank-table@example.com',
            },
          ],
        },
      ],
    })
    expect(result.reason).toBeUndefined()
    const seed = await extractPptxEditorSeed(result.bytes!.buffer as ArrayBuffer)
    expect(seed.slides[0]?.tables.find((table) => table.name === '链接表')?.hyperlink).toBe(
      'https://example.com/new-table',
    )
    expect(seed.slides[2]?.tables.find((table) => table.name === '空白页表')?.hyperlink).toBe(
      'mailto:blank-table@example.com',
    )
    const zip = await JSZip.loadAsync(result.bytes!)
    expect(await zip.file('ppt/slides/_rels/slide1.xml.rels')!.async('string')).toContain(
      'relationships/hyperlink',
    )

    const invalid = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          addedTables: [
            {
              rowCount: 1,
              colCount: 1,
              cells: [{ row: 0, col: 0, text: '坏链接' }],
              hyperlink: 'javascript:alert(1)',
            },
          ],
        },
      ],
    })
    expect(invalid.changed).toBe(0)
    expect(invalid.reason).toBe('hyperlink-invalid')
  })

  it('在新增空白幻灯片中插入表格并写回合并单元格', async () => {
    const original = await makePptx()
    const result = await patchPptxEdits(original, {
      deck: [
        { kind: 'keep', sourceIndex: 1 },
        { kind: 'keep', sourceIndex: 2 },
        {
          kind: 'blank',
          title: '新建页',
          body: '',
          addedTables: [
            {
              name: '合并表',
              rowCount: 2,
              colCount: 2,
              merges: [{ row: 0, col: 0, rowSpan: 1, colSpan: 2 }],
              cells: [
                { row: 0, col: 0, text: '横向合并' },
                { row: 1, col: 0, text: '左' },
                { row: 1, col: 1, text: '右' },
              ],
            },
          ],
        },
      ],
    })
    expect(result.reason).toBeUndefined()
    const deck = await extractPptxEditorSeed(result.bytes!.buffer as ArrayBuffer)
    expect(deck.slides).toHaveLength(3)
    const table = deck.slides[2]?.tables[0]
    expect(table?.name).toBe('合并表')
    expect(table?.merges).toEqual([{ row: 0, col: 0, rowSpan: 1, colSpan: 2 }])
    expect(table?.cells.find((cell) => cell.row === 0 && cell.col === 0)?.text).toBe('横向合并')
  })

  it('写回幻灯片放映隐藏状态并支持取消隐藏', async () => {
    const original = await makePptx()
    const originalDeck = await parsePptxVisual(original)
    expect(originalDeck.slides[0]?.hidden).toBe(false)
    const applied = await patchPptxEdits(original, {
      deck: [
        { kind: 'keep', sourceIndex: 1, hidden: true },
        { kind: 'keep', sourceIndex: 2 },
      ],
    })
    expect(applied.reason).toBeUndefined()
    expect(applied.changed).toBe(1)
    const appliedDeck = await parsePptxVisual(applied.bytes!.buffer as ArrayBuffer)
    expect(appliedDeck.slides[0]?.hidden).toBe(true)
    const appliedZip = await JSZip.loadAsync(applied.bytes!)
    const appliedXml = await appliedZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(appliedXml).toContain('show="0"')
    expect(appliedDeck.slides[1]?.hidden).toBe(false)

    const cleared = await patchPptxEdits(applied.bytes!.buffer as ArrayBuffer, {
      deck: [
        { kind: 'keep', sourceIndex: 1, hidden: false },
        { kind: 'keep', sourceIndex: 2 },
      ],
    })
    expect(cleared.reason).toBeUndefined()
    expect(cleared.changed).toBe(1)
    const clearedDeck = await parsePptxVisual(cleared.bytes!.buffer as ArrayBuffer)
    expect(clearedDeck.slides[0]?.hidden).toBe(false)
    const clearedZip = await JSZip.loadAsync(cleared.bytes!)
    const clearedXml = await clearedZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(clearedXml).not.toContain('show="0"')
  })

  it('写回表格列宽与行高，并同步调整表格外框尺寸', async () => {
    const original = await makeTablePptx()
    const result = await patchPptxEdits(original, {
      tableGeometry: [
        {
          slideIndex: 1,
          sourceIndex: 0,
          columnWidths: [1800000, 3600000],
          rowHeights: [1600000, 600000],
        },
      ],
    })
    expect(result.reason).toBeUndefined()
    expect(result.changed).toBe(1)
    const deck = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    const table = deck.slides[0]?.shapes.find((shape) => shape.kind === 'table')
    expect(table?.kind).toBe('table')
    if (table?.kind !== 'table') return
    expect(table.columnWidths).toEqual([1800000, 3600000])
    expect(table.rowHeights).toEqual([1600000, 600000])
    const zip = await JSZip.loadAsync(result.bytes!)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('a:gridCol w="1800000"')
    expect(slideXml).toContain('a:gridCol w="3600000"')
    expect(slideXml).toContain('<a:tr h="1600000"')
    expect(slideXml).toContain('<a:tr h="600000"')
    expect(slideXml).toContain('cx="5400000"')
    expect(slideXml).toContain('cy="2200000"')
  })

  it('表格行列几何数量不匹配时拒绝写回', async () => {
    const original = await makeTablePptx()
    const result = await patchPptxEdits(original, {
      tableGeometry: [{ slideIndex: 1, sourceIndex: 0, columnWidths: [3000000] }],
    })
    expect(result.changed).toBe(0)
    expect(result.reason).toBe('cell-missing')
  })

  it('写回表格对象外部超链接，支持读取、清除并拒绝非法地址', async () => {
    const original = await makeTablePptx()
    const linked = await patchPptxEdits(original, {
      tableGeometry: [
        {
          slideIndex: 1,
          sourceIndex: 0,
          hyperlink: 'https://example.com/table?a=1&b=2',
        },
      ],
    })
    expect(linked.reason).toBeUndefined()
    expect(linked.changed).toBe(1)
    const linkedDeck = await parsePptxVisual(linked.bytes!.buffer as ArrayBuffer)
    const linkedTable = linkedDeck.slides[0]?.shapes.find((shape) => shape.kind === 'table')
    expect(linkedTable?.hyperlink).toBe('https://example.com/table?a=1&b=2')
    const linkedZip = await JSZip.loadAsync(linked.bytes!)
    const linkedRels = await linkedZip.file('ppt/slides/_rels/slide1.xml.rels')!.async('string')
    expect(linkedRels).toContain('relationships/hyperlink')
    const linkedXml = await linkedZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(linkedXml).toContain('a:hlinkClick')

    const cleared = await patchPptxEdits(linked.bytes!.buffer as ArrayBuffer, {
      tableGeometry: [{ slideIndex: 1, sourceIndex: 0, hyperlink: null }],
    })
    expect(cleared.reason).toBeUndefined()
    expect(cleared.changed).toBe(1)
    const clearedDeck = await parsePptxVisual(cleared.bytes!.buffer as ArrayBuffer)
    expect(clearedDeck.slides[0]?.shapes.find((shape) => shape.kind === 'table')?.hyperlink).toBe(
      undefined,
    )

    const invalid = await patchPptxEdits(original, {
      tableGeometry: [{ slideIndex: 1, sourceIndex: 0, hyperlink: 'javascript:alert(1)' }],
    })
    expect(invalid.changed).toBe(0)
    expect(invalid.reason).toBe('hyperlink-invalid')
  })

  it('表格至少保留一行一列，越界结构操作返回可读原因', async () => {
    const original = await makeTablePptx()
    const tooFew = await patchPptxEdits(original, {
      tableStructures: [
        {
          slideIndex: 1,
          sourceIndex: 0,
          ops: [
            { kind: 'deleteRow', index: 0 },
            { kind: 'deleteRow', index: 0 },
          ],
        },
      ],
    })
    expect(tooFew.reason).toBe('table-last-cell')
    expect(tooFew.bytes).toBeUndefined()
    const badCol = await patchPptxEdits(original, {
      tableStructures: [{ slideIndex: 1, sourceIndex: 0, ops: [{ kind: 'deleteCol', index: 9 }] }],
    })
    expect(badCol.reason).toBe('cell-missing')
  })

  it('复制幻灯片并调整顺序，复制页可单独改名与改样式且保留版式关系', async () => {
    const original = await makeStructuralPptx()
    const result = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'copy',
          sourceIndex: 1,
          textEdits: [
            {
              sourceIndex: 0,
              text: '复制后的标题',
              style: { bold: false, align: 'center' },
            },
          ],
        },
        { kind: 'keep', sourceIndex: 2 },
        { kind: 'keep', sourceIndex: 1 },
      ],
    })
    expect(result.reason).toBeUndefined()
    expect(result.changed).toBeGreaterThan(0)
    const deck = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    expect(deck.slides).toHaveLength(3)
    const copiedTitle = deck.slides[0]?.shapes[0]
    expect(copiedTitle?.kind).toBe('text')
    if (copiedTitle?.kind !== 'text') return
    expect(copiedTitle.paragraphs[0]?.runs[0]?.text).toBe('复制后的标题')
    expect(copiedTitle.paragraphs[0]?.runs[0]).toMatchObject({
      bold: false,
      sizePt: 36,
    })
    expect(copiedTitle.paragraphs[0]?.align).toBe('center')
    expect(
      deck.slides[1]?.shapes[0]?.kind === 'text' &&
        deck.slides[1].shapes[0].paragraphs[0]?.runs[0]?.text,
    ).toBe('第二页内容')
    expect(
      deck.slides[2]?.shapes[0]?.kind === 'text' &&
        deck.slides[2].shapes[0].paragraphs[0]?.runs[0]?.text,
    ).toBe('旧标题')

    const zip = await JSZip.loadAsync(result.bytes!)
    const presXml = await zip.file('ppt/presentation.xml')!.async('string')
    const presRels = await zip.file('ppt/_rels/presentation.xml.rels')!.async('string')
    const orderedTargets = [...presXml.matchAll(/<p:sldId[^>]*r:id="([^"]+)"/g)].map((match) => {
      const rid = match[1] ?? ''
      const rel = new RegExp(`<Relationship[^>]*Id="${rid}"[^>]*Target="([^"]+)"`).exec(presRels)
      return rel?.[1]
    })
    expect(orderedTargets).toEqual(['slides/slide3.xml', 'slides/slide2.xml', 'slides/slide1.xml'])
    expect(presRels).toContain('Target="slides/slide3.xml"')
    expect(presRels).toContain('Target="presProps.xml"')
    const copyRels = await zip.file('ppt/slides/_rels/slide3.xml.rels')!.async('string')
    expect(copyRels).toContain('slideLayout1.xml')
    expect(copyRels).not.toContain('notesSlide')
    const contentTypes = await zip.file('[Content_Types].xml')!.async('string')
    expect(contentTypes).toContain('/ppt/slides/slide3.xml')
  })

  it('新增空白幻灯片并删除原页，生成可编辑标题正文且清理已删页面与备注', async () => {
    const original = await makeStructuralPptx()
    const result = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'blank',
          title: '季度复盘',
          body: '第一行\n第二行',
          titleStyle: { color: '#C00000', align: 'center', fontSizePt: 28 },
          bodyStyle: { fontSizePt: 20 },
        },
        { kind: 'keep', sourceIndex: 2 },
      ],
    })
    expect(result.reason).toBeUndefined()
    const deck = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    expect(deck.slides).toHaveLength(2)
    const title = deck.slides[0]?.shapes[0]
    expect(title?.kind).toBe('text')
    if (title?.kind !== 'text') return
    expect(title.paragraphs[0]?.runs[0]).toMatchObject({
      text: '季度复盘',
      color: '#C00000',
      sizePt: 28,
    })
    expect(title.paragraphs[0]?.align).toBe('center')
    const body = deck.slides[0]?.shapes[1]
    expect(body?.kind).toBe('text')
    if (body?.kind !== 'text') return
    expect(body.paragraphs.map((p) => p.runs[0]?.text)).toEqual(['第一行', '第二行'])
    expect(body.paragraphs[0]?.runs[0]?.sizePt).toBe(20)
    expect(
      deck.slides[1]?.shapes[0]?.kind === 'text' &&
        deck.slides[1].shapes[0].paragraphs[0]?.runs[0]?.text,
    ).toBe('第二页内容')

    const zip = await JSZip.loadAsync(result.bytes!)
    expect(zip.file('ppt/slides/slide1.xml')).toBeNull()
    expect(zip.file('ppt/slides/_rels/slide1.xml.rels')).toBeNull()
    expect(zip.file('ppt/notesSlides/notesSlide1.xml')).toBeNull()
    const contentTypes = await zip.file('[Content_Types].xml')!.async('string')
    expect(contentTypes).not.toContain('/ppt/slides/slide1.xml')
    expect(contentTypes).not.toContain('/ppt/notesSlides/notesSlide1.xml')
    expect(contentTypes).toContain('/ppt/slides/slide3.xml')
    const presXml = await zip.file('ppt/presentation.xml')!.async('string')
    expect(presXml.match(/<p:sldId\b/g)).toHaveLength(2)
  })

  it('结构计划为空、源页缺失或重复保留同一页时返回可读原因', async () => {
    const original = await makeStructuralPptx()
    const empty = await patchPptxEdits(original, { deck: [] })
    expect(empty.reason).toBe('no-slides')
    const missing = await patchPptxEdits(original, {
      deck: [{ kind: 'keep', sourceIndex: 9 }],
    })
    expect(missing.reason).toBe('slide-missing')
    const duplicate = await patchPptxEdits(original, {
      deck: [
        { kind: 'keep', sourceIndex: 1 },
        { kind: 'keep', sourceIndex: 1 },
      ],
    })
    expect(duplicate.reason).toBe('deck-failed')
  })

  it('新增与删除文本框：保留其余文本框、新文本框带样式，并可追加到空白页', async () => {
    const original = await makeStructuralPptx()
    const result = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          deletedTextSources: [1],
          addedTextBoxes: [
            {
              name: '补充说明',
              text: '新增说明\n第二行',
              style: {
                fontSizePt: 20,
                bold: true,
                color: '#C00000',
                align: 'center',
              },
            },
          ],
        },
        {
          kind: 'blank',
          title: '新页',
          body: '正文',
          extraTextBoxes: [{ text: '额外文本框', style: { italic: true, underline: true } }],
        },
      ],
    })
    expect(result.reason).toBeUndefined()
    expect(result.changed).toBeGreaterThan(0)

    const deck = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    expect(deck.slides).toHaveLength(2)
    const firstShapes = deck.slides[0]?.shapes ?? []
    expect(firstShapes).toHaveLength(2)
    const kept = firstShapes[0]
    expect(kept?.kind === 'text' && kept.paragraphs[0]?.runs[0]?.text).toBe('旧标题')
    const added = firstShapes[1]
    expect(added?.kind).toBe('text')
    if (added?.kind !== 'text') return
    expect(added.name).toBe('补充说明')
    expect(added.paragraphs.map((p) => p.runs.map((r) => r.text).join(''))).toEqual([
      '新增说明',
      '第二行',
    ])
    expect(added.paragraphs[0]?.align).toBe('center')
    expect(added.paragraphs[0]?.runs[0]).toMatchObject({
      sizePt: 20,
      bold: true,
      color: '#C00000',
    })

    const secondShapes = deck.slides[1]?.shapes ?? []
    expect(secondShapes).toHaveLength(3)
    expect(secondShapes[2]?.kind === 'text' && secondShapes[2].paragraphs[0]?.runs[0]?.text).toBe(
      '额外文本框',
    )
    const extra = secondShapes[2]
    if (extra?.kind !== 'text') return
    expect(extra.paragraphs[0]?.runs[0]).toMatchObject({
      italic: true,
      underline: true,
    })

    const zip = await JSZip.loadAsync(result.bytes!)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).not.toContain('旧正文')
    expect(slideXml).toContain('补充说明')
    const ids = [...slideXml.matchAll(/<p:cNvPr id="(\d+)"/g)].map((m) => m[1])
    expect(new Set(ids).size).toBe(ids.length)

    const missingDelete = await patchPptxEdits(original, {
      deck: [{ kind: 'keep', sourceIndex: 1, deletedTextSources: [9] }],
    })
    expect(missingDelete.reason).toBe('slide-missing')
    expect(missingDelete.bytes).toBeUndefined()
  })

  it('新增文本框与空白页文本框支持外部超链接并写回关系', async () => {
    const original = await makeStructuralPptx()
    const result = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          addedTextBoxes: [
            {
              name: '链接文本',
              text: '访问官网',
              hyperlink: 'https://example.com/new-text',
            },
          ],
        },
        {
          kind: 'blank',
          title: '链接页',
          extraTextBoxes: [{ text: '空白页链接', hyperlink: 'mailto:blank@example.com' }],
        },
      ],
    })
    expect(result.reason).toBeUndefined()
    const deck = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    const addedText = deck.slides[0]?.shapes.find((shape) => shape.name === '链接文本')
    expect(addedText?.hyperlink).toBe('https://example.com/new-text')
    const blankExtra = deck.slides[1]?.shapes.find(
      (shape) =>
        shape.kind === 'text' &&
        shape.paragraphs.some((p) => p.runs.some((run) => run.text === '空白页链接')),
    )
    expect(blankExtra?.hyperlink).toBe('mailto:blank@example.com')
    const zip = await JSZip.loadAsync(result.bytes!)
    expect(await zip.file('ppt/slides/_rels/slide1.xml.rels')!.async('string')).toContain(
      'relationships/hyperlink',
    )
    const blankPath = deck.slides[1]?.slidePath ?? ''
    const blankBase = blankPath.slice(blankPath.lastIndexOf('/') + 1)
    expect(blankPath).not.toBe('')
    expect(await zip.file(`ppt/slides/_rels/${blankBase}.rels`)!.async('string')).toContain(
      'relationships/hyperlink',
    )
    expect(await zip.file(blankPath)!.async('string')).toContain('a:hlinkClick')

    const invalid = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          addedTextBoxes: [{ text: '坏链接', hyperlink: 'javascript:alert(1)' }],
        },
      ],
    })
    expect(invalid.changed).toBe(0)
    expect(invalid.reason).toBe('hyperlink-invalid')
  })

  it('调整文本框位置与尺寸：只改几何不改文字格式，新增文本框也可指定位置尺寸', async () => {
    const original = await makeStructuralPptx()
    const result = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          boxEdits: [{ sourceIndex: 0, box: { x: 0.12, y: 0.18, w: 0.55, h: 0.25 } }],
          addedTextBoxes: [{ text: '定位文本框', box: { x: 0.2, y: 0.62, w: 0.5, h: 0.12 } }],
        },
        { kind: 'keep', sourceIndex: 2 },
      ],
    })
    expect(result.reason).toBeUndefined()
    expect(result.changed).toBeGreaterThan(0)

    const deck = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    const title = deck.slides[0]?.shapes[0]
    expect(title?.kind).toBe('text')
    if (title?.kind !== 'text') return
    expect(title.x).toBeCloseTo(0.12, 3)
    expect(title.y).toBeCloseTo(0.18, 3)
    expect(title.w).toBeCloseTo(0.55, 3)
    expect(title.h).toBeCloseTo(0.25, 3)
    expect(title.paragraphs[0]?.runs[0]).toMatchObject({
      text: '旧标题',
      sizePt: 36,
      bold: true,
    })

    const added = deck.slides[0]?.shapes[2]
    expect(added?.kind).toBe('text')
    if (added?.kind !== 'text') return
    expect(added.x).toBeCloseTo(0.2, 3)
    expect(added.y).toBeCloseTo(0.62, 3)
    expect(added.w).toBeCloseTo(0.5, 3)
    expect(added.h).toBeCloseTo(0.12, 3)

    const zip = await JSZip.loadAsync(result.bytes!)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('定位文本框')

    const missingBox = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          boxEdits: [{ sourceIndex: 9, box: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 } }],
        },
      ],
    })
    expect(missingBox.reason).toBe('slide-missing')
  })

  it('支持编辑已有演讲备注、为无备注页新增备注，并复制到副本页', async () => {
    const original = await makeStructuralPptx()
    const added = await patchPptxEdits(original, {
      deck: [
        { kind: 'keep', sourceIndex: 1, notes: '第一页备注\n讲解要点' },
        { kind: 'keep', sourceIndex: 2, notes: '第二页新增备注' },
      ],
    })
    expect(added.reason).toBeUndefined()
    expect(added.changed).toBeGreaterThanOrEqual(2)

    const deck = await parsePptxVisual(added.bytes!.buffer as ArrayBuffer)
    expect(deck.slides[0]?.notes).toBe('第一页备注 讲解要点')
    expect(deck.slides[1]?.notes).toBe('第二页新增备注')

    const zip = await JSZip.loadAsync(added.bytes!)
    expect(zip.file('ppt/notesSlides/notesSlide1.xml')).toBeTruthy()
    expect(zip.file('ppt/notesSlides/notesSlide2.xml')).toBeTruthy()
    expect(zip.file('ppt/notesSlides/_rels/notesSlide2.xml.rels')).toBeTruthy()
    expect(zip.file('ppt/notesMasters/notesMaster1.xml')).toBeTruthy()
    const slide2Rels = await zip.file('ppt/slides/_rels/slide2.xml.rels')!.async('string')
    expect(slide2Rels).toContain('notesSlide2.xml')
    const notes2Rels = await zip.file('ppt/notesSlides/_rels/notesSlide2.xml.rels')!.async('string')
    expect(notes2Rels).toContain('../slides/slide2.xml')
    expect(notes2Rels).toContain('../notesMasters/notesMaster1.xml')
    const presRels = await zip.file('ppt/_rels/presentation.xml.rels')!.async('string')
    expect(presRels).toContain('notesMasters/notesMaster1.xml')
    const presXml = await zip.file('ppt/presentation.xml')!.async('string')
    expect(presXml).toContain('notesMasterIdLst')
    const contentTypes = await zip.file('[Content_Types].xml')!.async('string')
    expect(contentTypes).toContain('/ppt/notesSlides/notesSlide2.xml')
    expect(contentTypes).toContain('/ppt/notesMasters/notesMaster1.xml')

    const revised = await patchPptxEdits(added.bytes!.buffer as ArrayBuffer, {
      deck: [
        { kind: 'keep', sourceIndex: 1, notes: '修订备注\n第二段' },
        { kind: 'keep', sourceIndex: 2 },
      ],
    })
    expect(revised.reason).toBeUndefined()
    const revisedDeck = await parsePptxVisual(revised.bytes!.buffer as ArrayBuffer)
    expect(revisedDeck.slides[0]?.notes).toBe('修订备注 第二段')
    expect(revisedDeck.slides[1]?.notes).toBe('第二页新增备注')
    const revisedZip = await JSZip.loadAsync(revised.bytes!)
    const revisedNotes = await revisedZip.file('ppt/notesSlides/notesSlide1.xml')!.async('string')
    expect(revisedNotes).toContain('sz="1200"')
    expect(revisedNotes).toContain('修订备注')

    const copied = await patchPptxEdits(original, {
      deck: [
        { kind: 'keep', sourceIndex: 1, notes: '原页备注' },
        { kind: 'copy', sourceIndex: 1, notes: '副本备注' },
      ],
    })
    expect(copied.reason).toBeUndefined()
    const copiedDeck = await parsePptxVisual(copied.bytes!.buffer as ArrayBuffer)
    expect(copiedDeck.slides).toHaveLength(2)
    expect(copiedDeck.slides[0]?.notes).toBe('原页备注')
    expect(copiedDeck.slides[1]?.notes).toBe('副本备注')

    const cleared = await patchPptxEdits(original, {
      deck: [
        { kind: 'keep', sourceIndex: 1, notes: '' },
        { kind: 'keep', sourceIndex: 2 },
      ],
    })
    expect(cleared.reason).toBeUndefined()
    const clearedDeck = await parsePptxVisual(cleared.bytes!.buffer as ArrayBuffer)
    expect(clearedDeck.slides[0]?.notes).toBeNull()
  })

  it('调整已有图片旋转、裁剪与层级，并为新增图片写回旋转裁剪', async () => {
    const original = await makeImagePptx()
    const revised = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          imageBoxEdits: [
            {
              sourceIndex: 0,
              rotation: 45,
              crop: { left: 0.1, top: 0.05, right: 0.15, bottom: 0 },
            },
          ],
          imageLayerMoves: [{ sourceIndex: 0, to: 'back' }],
        },
      ],
    })
    expect(revised.reason).toBeUndefined()
    expect(revised.changed).toBe(2)
    const deck = await parsePptxVisual(revised.bytes!.buffer as ArrayBuffer)
    const image = deck.slides[0]?.shapes.find((shape) => shape.kind === 'image')
    expect(image?.kind === 'image' && image.rotation).toBe(45)
    if (image?.kind !== 'image') return
    expect(image.crop?.left).toBeCloseTo(0.1, 3)
    expect(image.crop?.top).toBeCloseTo(0.05, 3)
    expect(image.crop?.right).toBeCloseTo(0.15, 3)
    const zip = await JSZip.loadAsync(revised.bytes!)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('rot="2700000"')
    expect(slideXml).toContain('srcRect')
    expect(slideXml).toContain('l="10000"')
    expect(slideXml.indexOf('原有图')).toBeLessThan(slideXml.indexOf('图片页'))

    const added = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          addedImages: [
            {
              name: '旋转新图',
              dataUrl: PNG_B_URL,
              box: { x: 0.2, y: 0.2, w: 0.3, h: 0.3 },
              rotation: -15,
              crop: { left: 0.05, top: 0, right: 0.05, bottom: 0.1 },
            },
          ],
        },
      ],
    })
    expect(added.reason).toBeUndefined()
    const addedDeck = await parsePptxVisual(added.bytes!.buffer as ArrayBuffer)
    const addedImage = addedDeck.slides[0]?.shapes.find(
      (shape) => shape.kind === 'image' && shape.name === '旋转新图',
    )
    expect(addedImage?.kind === 'image' && addedImage.rotation).toBe(-15)
    if (addedImage?.kind !== 'image') return
    expect(addedImage.crop?.left).toBeCloseTo(0.05, 3)
    expect(addedImage.crop?.bottom).toBeCloseTo(0.1, 3)
  })

  it('支持给图片设置外部超链接、读取还原、清除并拒绝非法地址', async () => {
    const original = await makeImagePptx()
    const linked = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          imageBoxEdits: [{ sourceIndex: 0, hyperlink: 'https://example.com/pic?a=1&b=2' }],
        },
      ],
    })
    expect(linked.reason).toBeUndefined()
    const linkedZip = await JSZip.loadAsync(linked.bytes!)
    const relsXml = await linkedZip.file('ppt/slides/_rels/slide1.xml.rels')!.async('string')
    expect(relsXml).toMatch(/relationships\/hyperlink"/)
    expect(relsXml).toMatch(/Target="https:\/\/example\.com\/pic\?a=1&amp;b=2"/)
    expect(relsXml).toMatch(/TargetMode="External"/)
    const linkedSeed = await extractPptxEditorSeed(linked.bytes!.buffer as ArrayBuffer)
    expect(linkedSeed.slides[0]?.images[0]?.hyperlink).toBe('https://example.com/pic?a=1&b=2')
    const linkedDeck = await parsePptxVisual(linked.bytes!.buffer as ArrayBuffer)
    expect(linkedDeck.slides[0]?.shapes.find((shape) => shape.kind === 'image')?.hyperlink).toBe(
      'https://example.com/pic?a=1&b=2',
    )

    const cleared = await patchPptxEdits(bytesBuffer(linked.bytes!), {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          imageBoxEdits: [{ sourceIndex: 0, hyperlink: null }],
        },
      ],
    })
    expect(cleared.reason).toBeUndefined()
    const clearedSeed = await extractPptxEditorSeed(cleared.bytes!.buffer as ArrayBuffer)
    expect(clearedSeed.slides[0]?.images[0]?.hyperlink).toBeUndefined()

    const added = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          addedImages: [
            {
              name: '链接新图',
              dataUrl: PNG_B_URL,
              box: { x: 0.2, y: 0.2, w: 0.3, h: 0.3 },
              hyperlink: 'mailto:pic@example.com',
            },
          ],
        },
      ],
    })
    expect(added.reason).toBeUndefined()
    const addedDeck = await parsePptxVisual(added.bytes!.buffer as ArrayBuffer)
    expect(
      addedDeck.slides[0]?.shapes.find(
        (shape) => shape.kind === 'image' && shape.name === '链接新图',
      )?.hyperlink,
    ).toBe('mailto:pic@example.com')

    const invalid = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          imageBoxEdits: [{ sourceIndex: 0, hyperlink: 'javascript:alert(1)' }],
        },
      ],
    })
    expect(invalid.bytes).toBeUndefined()
    expect(invalid.reason).toBe('hyperlink-invalid')
  })

  it('提取幻灯片图片、位置尺寸与原始序号，不再计入其他元素', async () => {
    const seed = await extractPptxEditorSeed(await makeImagePptx())
    expect(seed.reason).toBeUndefined()
    const image = seed.slides[0]?.images[0]
    expect(seed.slides[0]?.images).toHaveLength(1)
    expect(image?.name).toBe('原有图')
    expect(image?.sourceIndex).toBe(0)
    expect(image?.src).toBe(PNG_A_URL)
    expect(image?.box.x).toBeCloseTo(1000000 / 12192000, 3)
    expect(image?.box.y).toBeCloseTo(2000000 / 6858000, 3)
    expect(image?.box.w).toBeCloseTo(3000000 / 12192000, 3)
    expect(image?.box.h).toBeCloseTo(2000000 / 6858000, 3)
    expect(seed.slides[0]?.otherShapeCount).toBe(0)
  })

  it('替换已有图片并调整位置尺寸，写入新媒体、关系与图片类型声明', async () => {
    const original = await makeImagePptx()
    const result = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          imageEdits: [{ sourceIndex: 0, dataUrl: PNG_B_URL }],
          imageBoxEdits: [{ sourceIndex: 0, box: { x: 0.2, y: 0.15, w: 0.4, h: 0.3 } }],
        },
      ],
    })
    expect(result.reason).toBeUndefined()
    expect(result.changed).toBe(2)

    const deck = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    const image = deck.slides[0]?.shapes.find((shape) => shape.kind === 'image')
    expect(image?.kind).toBe('image')
    if (image?.kind !== 'image') return
    expect(image.src).toBe(PNG_B_URL)
    expect(image.x).toBeCloseTo(0.2, 3)
    expect(image.y).toBeCloseTo(0.15, 3)
    expect(image.w).toBeCloseTo(0.4, 3)
    expect(image.h).toBeCloseTo(0.3, 3)

    const zip = await JSZip.loadAsync(result.bytes!)
    expect(zip.file('ppt/media/image2.png')).toBeTruthy()
    const rels = await zip.file('ppt/slides/_rels/slide1.xml.rels')!.async('string')
    expect(rels).toContain('image2.png')
    const ct = await zip.file('[Content_Types].xml')!.async('string')
    expect(ct.match(/Extension="png"/g)).toHaveLength(1)
    const slide = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slide).toContain('r:embed')
  })

  it('删除原有图片并追加新图片，保持文本内容与其他图片不变', async () => {
    const original = await makeImagePptx()
    const result = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          deletedImageSources: [0],
          addedImages: [
            { name: '新图', dataUrl: PNG_B_URL, box: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 } },
          ],
        },
      ],
    })
    expect(result.reason).toBeUndefined()
    expect(result.changed).toBe(2)

    const deck = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    const images = deck.slides[0]?.shapes.filter((shape) => shape.kind === 'image') ?? []
    expect(images).toHaveLength(1)
    const added = images[0]
    expect(added?.kind).toBe('image')
    if (added?.kind !== 'image') return
    expect(added.name).toBe('新图')
    expect(added.src).toBe(PNG_B_URL)
    expect(added.x).toBeCloseTo(0.1, 3)
    expect(added.y).toBeCloseTo(0.2, 3)
    expect(added.w).toBeCloseTo(0.3, 3)
    expect(added.h).toBeCloseTo(0.4, 3)
    const heading = deck.slides[0]?.shapes.find((shape) => shape.kind === 'text')
    expect(heading?.kind === 'text' && heading.paragraphs[0]?.runs[0]?.text).toBe('图片页')

    const zip = await JSZip.loadAsync(result.bytes!)
    expect(zip.file('ppt/media/image2.png')).toBeTruthy()
    const slide = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slide).not.toContain('原有图')
    expect(slide).toContain('新图')
    const ct = await zip.file('[Content_Types].xml')!.async('string')
    expect(ct.match(/Extension="png"/g)).toHaveLength(1)
  })

  it('复制幻灯片时图片关系独立保留，原页与副本页可分别改图与改位置', async () => {
    const original = await makeImagePptx()
    const result = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          imageBoxEdits: [{ sourceIndex: 0, box: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 } }],
        },
        {
          kind: 'copy',
          sourceIndex: 1,
          imageEdits: [{ sourceIndex: 0, dataUrl: PNG_B_URL }],
        },
      ],
    })
    expect(result.reason).toBeUndefined()
    const deck = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    expect(deck.slides).toHaveLength(2)
    const firstImage = deck.slides[0]?.shapes.find((shape) => shape.kind === 'image')
    const secondImage = deck.slides[1]?.shapes.find((shape) => shape.kind === 'image')
    expect(firstImage?.kind === 'image' && firstImage.src).toBe(PNG_A_URL)
    expect(secondImage?.kind === 'image' && secondImage.src).toBe(PNG_B_URL)
    expect(firstImage?.x).toBeCloseTo(0.1, 3)
    const zip = await JSZip.loadAsync(result.bytes!)
    expect(zip.file('ppt/slides/slide2.xml')).toBeTruthy()
    expect(zip.file('ppt/slides/_rels/slide2.xml.rels')).toBeTruthy()
    expect(zip.file('ppt/media/image2.png')).toBeTruthy()
  })

  it('解析基础形状的几何、填充、边框与旋转并进入可编辑种子', async () => {
    const original = await makeShapePptx()
    const deck = await parsePptxVisual(original)
    const shapes = deck.slides[0]?.shapes.filter((shape) => shape.kind === 'shape') ?? []
    expect(shapes).toHaveLength(1)
    const shape = shapes[0]
    expect(shape?.kind).toBe('shape')
    if (shape?.kind !== 'shape') return
    expect(shape.preset).toBe('ellipse')
    expect(shape.name).toBe('椭圆色块')
    expect(shape.fill?.toLowerCase()).toBe('#ffe4b5')
    expect(shape.line?.toLowerCase()).toBe('#2563eb')
    expect(shape.lineWidth).toBe(2)
    expect(shape.rotation).toBe(30)
    expect(shape.x).toBeCloseTo(2_000_000 / 12_192_000, 3)
    expect(shape.w).toBeCloseTo(3_000_000 / 12_192_000, 3)

    const seed = await extractPptxEditorSeed(original)
    expect(seed.slides[0]?.shapes).toHaveLength(1)
    expect(seed.slides[0]?.shapes[0]).toMatchObject({
      sourceIndex: 1,
      preset: 'ellipse',
      name: '椭圆色块',
      rotation: 30,
      lineWidth: 2,
    })
    expect(seed.slides[0]?.shapes[0]?.fill?.toLowerCase()).toBe('#ffe4b5')
    expect(seed.slides[0]?.otherShapeCount).toBe(0)
  })

  it('写回形状样式、位置旋转，支持新增形状与置底层级', async () => {
    const original = await makeShapePptx()
    const result = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          shapeEdits: [
            {
              sourceIndex: 1,
              preset: 'roundRect',
              fill: '#22C55E',
              line: '#111827',
              lineWidth: 3,
              lineDash: 'dash',
              lineHead: 'arrow',
              lineTail: 'dot',
              shadow: true,
              rotation: -15,
              opacity: 60,
              flipH: true,
              flipV: true,
              box: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 },
            },
          ],
          addedShapes: [
            {
              preset: 'rightArrow',
              name: '新箭头',
              fill: '#F59E0B',
              fillGradient: { from: '#38BDF8', to: '#1D4ED8', angle: 0 },
              line: '#DC2626',
              lineWidth: 2,
              lineDash: 'dot',
              lineHead: 'triangle',
              lineTail: 'arrow',
              shadow: true,
              rotation: 0,
              flipV: true,
              box: { x: 0.55, y: 0.6, w: 0.3, h: 0.15 },
            },
            {
              preset: 'star5',
              name: '新星标',
              fill: '#3B82F6',
              opacity: 40,
              line: null,
              lineWidth: 1,
              rotation: 0,
              box: { x: 0.1, y: 0.7, w: 0.2, h: 0.2 },
            },
          ],
          shapeLayerMoves: [{ sourceIndex: 1, to: 'back' }],
        },
      ],
    })
    expect(result.reason).toBeUndefined()
    expect(result.bytes).toBeTruthy()
    expect(result.changed).toBeGreaterThanOrEqual(2)

    const deck = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    const shapes = deck.slides[0]?.shapes.filter((shape) => shape.kind === 'shape') ?? []
    expect(shapes).toHaveLength(3)
    const edited = shapes.find((shape) => shape.kind === 'shape' && shape.name === '椭圆色块')
    expect(edited?.kind).toBe('shape')
    if (edited?.kind !== 'shape') return
    expect(edited.preset).toBe('roundRect')
    expect(edited.fill?.toLowerCase()).toBe('#22c55e')
    expect(edited.line?.toLowerCase()).toBe('#111827')
    expect(edited.lineWidth).toBe(3)
    expect(edited.lineDash).toBe('dash')
    expect(edited.lineHead).toBe('arrow')
    expect(edited.lineTail).toBe('dot')
    expect(edited.shadow).toBe(true)
    expect(edited.rotation).toBe(-15)
    expect(edited.opacity).toBe(60)
    expect(edited.flipH).toBe(true)
    expect(edited.flipV).toBe(true)
    expect(edited.x).toBeCloseTo(0.1, 3)
    expect(edited.y).toBeCloseTo(0.2, 3)
    expect(edited.w).toBeCloseTo(0.3, 3)
    expect(edited.h).toBeCloseTo(0.4, 3)

    const added = shapes.find((shape) => shape.kind === 'shape' && shape.name === '新箭头')
    expect(added?.kind).toBe('shape')
    if (added?.kind !== 'shape') return
    expect(added.preset).toBe('rightArrow')
    expect(added.fill).toContain('linear-gradient(')
    expect(added.fillGradient).toEqual({ from: '#38BDF8', to: '#1D4ED8', angle: 0 })
    expect(added.line?.toLowerCase()).toBe('#dc2626')
    expect(added.lineDash).toBe('dot')
    expect(added.lineHead).toBe('triangle')
    expect(added.lineTail).toBe('arrow')
    expect(added.shadow).toBe(true)
    expect(added.flipH).toBeUndefined()
    expect(added.flipV).toBe(true)
    expect(added.x).toBeCloseTo(0.55, 3)
    expect(added.h).toBeCloseTo(0.15, 3)

    const star = shapes.find((shape) => shape.kind === 'shape' && shape.name === '新星标')
    expect(star?.kind).toBe('shape')
    if (star?.kind !== 'shape') return
    expect(star.preset).toBe('star5')
    expect(star.fill?.toLowerCase()).toBe('#3b82f6')
    expect(star.opacity).toBe(40)

    const zip = await JSZip.loadAsync(result.bytes!)
    const slide = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slide).toContain('<a:alpha val="60000"/>')
    expect(slide).toMatch(/<(?:a:)?alpha val="40000"\s*\/>/)
    expect(slide).toMatch(/prstDash val="dash"/)
    expect(slide).toMatch(/prstDash val="dot"/)
    expect(slide.match(/outerShdw\s+blurRad/g)).toHaveLength(2)
    expect(slide.match(/flipH="1"/g)).toHaveLength(1)
    expect(slide.match(/flipV="1"/g)).toHaveLength(2)
    expect(slide).toMatch(/<a:headEnd type="arrow"\s*\/>/)
    expect(slide).toMatch(/<(?:a:)?headEnd type="triangle"\s*\/>/)
    expect(slide).toMatch(/<a:tailEnd type="oval"\s*\/>/)
    expect(slide).toMatch(/<(?:a:)?tailEnd type="arrow"\s*\/>/)
    expect(slide.indexOf('椭圆色块')).toBeLessThan(slide.indexOf('标题 1'))
    expect(slide.indexOf('标题 1')).toBeLessThan(slide.indexOf('新箭头'))

    const flipped = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          shapeEdits: [{ sourceIndex: 1, flipH: true, flipV: true }],
        },
      ],
    })
    expect(flipped.reason).toBeUndefined()
    const unflipped = await patchPptxEdits(bytesBuffer(flipped.bytes!), {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          shapeEdits: [{ sourceIndex: 1, flipH: false, flipV: false }],
        },
      ],
    })
    expect(unflipped.reason).toBeUndefined()
    const unflippedDeck = await parsePptxVisual(unflipped.bytes!.buffer as ArrayBuffer)
    const unflippedShape = unflippedDeck.slides[0]?.shapes.find(
      (shape) => shape.kind === 'shape' && shape.name === '椭圆色块',
    )
    expect(unflippedShape?.kind).toBe('shape')
    if (unflippedShape?.kind !== 'shape') return
    expect(unflippedShape.flipH).toBeUndefined()
    expect(unflippedShape.flipV).toBeUndefined()

    const withEnds = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          shapeEdits: [{ sourceIndex: 1, lineHead: 'dot', lineTail: 'arrow' }],
        },
      ],
    })
    expect(withEnds.reason).toBeUndefined()
    const clearedEnds = await patchPptxEdits(bytesBuffer(withEnds.bytes!), {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          shapeEdits: [{ sourceIndex: 1, lineHead: null, lineTail: null }],
        },
      ],
    })
    expect(clearedEnds.reason).toBeUndefined()
    const clearedDeck = await parsePptxVisual(clearedEnds.bytes!.buffer as ArrayBuffer)
    const clearedShape = clearedDeck.slides[0]?.shapes.find(
      (shape) => shape.kind === 'shape' && shape.name === '椭圆色块',
    )
    expect(clearedShape?.kind).toBe('shape')
    if (clearedShape?.kind !== 'shape') return
    expect(clearedShape.lineHead).toBeUndefined()
    expect(clearedShape.lineTail).toBeUndefined()
  })

  it('支持给形状设置外部超链接、读取还原与清除，并拒绝非法地址', async () => {
    const original = await makeShapePptx()
    const linked = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          shapeEdits: [{ sourceIndex: 1, hyperlink: 'https://example.com/a?x=1&y=2' }],
        },
      ],
    })
    expect(linked.reason).toBeUndefined()
    const linkedZip = await JSZip.loadAsync(linked.bytes!)
    const relsXml = await linkedZip.file('ppt/slides/_rels/slide1.xml.rels')!.async('string')
    expect(relsXml).toMatch(/relationships\/hyperlink"/)
    expect(relsXml).toMatch(/Target="https:\/\/example\.com\/a\?x=1&amp;y=2"/)
    expect(relsXml).toMatch(/TargetMode="External"/)
    const linkedDeck = await parsePptxVisual(linked.bytes!.buffer as ArrayBuffer)
    const linkedShape = linkedDeck.slides[0]?.shapes.find((shape) => shape.name === '椭圆色块')
    expect(linkedShape?.hyperlink).toBe('https://example.com/a?x=1&y=2')

    const cleared = await patchPptxEdits(bytesBuffer(linked.bytes!), {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          shapeEdits: [{ sourceIndex: 1, hyperlink: null }],
        },
      ],
    })
    expect(cleared.reason).toBeUndefined()
    const clearedDeck = await parsePptxVisual(cleared.bytes!.buffer as ArrayBuffer)
    expect(
      clearedDeck.slides[0]?.shapes.find((shape) => shape.name === '椭圆色块')?.hyperlink,
    ).toBeUndefined()

    const invalid = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          shapeEdits: [{ sourceIndex: 1, hyperlink: 'javascript:alert(1)' }],
        },
      ],
    })
    expect(invalid.bytes).toBeUndefined()
    expect(invalid.reason).toBe('hyperlink-invalid')

    const blank = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'blank',
          title: '链接页',
          body: '',
          extraShapes: [
            {
              preset: 'roundRect',
              name: '链接按钮',
              box: { x: 0.1, y: 0.2, w: 0.3, h: 0.15 },
              hyperlink: 'https://example.com/blank',
            },
          ],
        },
      ],
    })
    expect(blank.reason).toBeUndefined()
    const blankDeck = await parsePptxVisual(blank.bytes!.buffer as ArrayBuffer)
    expect(blankDeck.slides[0]?.shapes.find((shape) => shape.name === '链接按钮')?.hyperlink).toBe(
      'https://example.com/blank',
    )
  })

  it('支持给文本框设置外部超链接、读取还原、清除并拒绝非法地址', async () => {
    const original = await makePptx()
    const linked = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          textEdits: [
            {
              sourceIndex: 0,
              text: '旧标题',
              hyperlink: 'https://example.com/text?a=1&b=2',
            },
          ],
        },
      ],
    })
    expect(linked.reason).toBeUndefined()
    const linkedZip = await JSZip.loadAsync(linked.bytes!)
    const relsXml = await linkedZip.file('ppt/slides/_rels/slide1.xml.rels')!.async('string')
    expect(relsXml).toMatch(/relationships\/hyperlink"/)
    expect(relsXml).toMatch(/Target="https:\/\/example\.com\/text\?a=1&amp;b=2"/)
    expect(relsXml).toMatch(/TargetMode="External"/)
    const linkedSeed = await extractPptxEditorSeed(linked.bytes!.buffer as ArrayBuffer)
    expect(linkedSeed.slides[0]?.blocks.find((block) => block.name === '标题 1')?.hyperlink).toBe(
      'https://example.com/text?a=1&b=2',
    )

    const updated = await patchPptxEdits(bytesBuffer(linked.bytes!), {
      textEdits: [
        {
          slideIndex: 1,
          sourceIndex: 0,
          text: '旧标题',
          hyperlink: 'mailto:hello@example.com',
        },
      ],
    })
    expect(updated.reason).toBeUndefined()
    const updatedDeck = await parsePptxVisual(updated.bytes!.buffer as ArrayBuffer)
    expect(updatedDeck.slides[0]?.shapes.find((shape) => shape.name === '标题 1')?.hyperlink).toBe(
      'mailto:hello@example.com',
    )

    const cleared = await patchPptxEdits(bytesBuffer(updated.bytes!), {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          textEdits: [{ sourceIndex: 0, text: '旧标题', hyperlink: null }],
        },
      ],
    })
    expect(cleared.reason).toBeUndefined()
    const clearedSeed = await extractPptxEditorSeed(cleared.bytes!.buffer as ArrayBuffer)
    expect(
      clearedSeed.slides[0]?.blocks.find((block) => block.name === '标题 1')?.hyperlink,
    ).toBeUndefined()

    const invalid = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          textEdits: [{ sourceIndex: 0, text: '旧标题', hyperlink: 'javascript:alert(1)' }],
        },
      ],
    })
    expect(invalid.bytes).toBeUndefined()
    expect(invalid.reason).toBe('hyperlink-invalid')
  })

  it('支持给已有形状设置渐变填充并切回纯色', async () => {
    const original = await makeShapePptx()
    const gradientResult = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          shapeEdits: [
            {
              sourceIndex: 1,
              fillGradient: { from: '#FDE68A', to: '#EA580C', angle: 45 },
            },
          ],
        },
      ],
    })
    expect(gradientResult.reason).toBeUndefined()
    const gradientDeck = await parsePptxVisual(gradientResult.bytes!.buffer as ArrayBuffer)
    const gradientShape = gradientDeck.slides[0]?.shapes.find(
      (shape) => shape.kind === 'shape' && shape.name === '椭圆色块',
    )
    expect(gradientShape?.kind).toBe('shape')
    if (gradientShape?.kind !== 'shape') return
    expect(gradientShape.fill).toContain('linear-gradient(')
    expect(gradientShape.fillGradient).toEqual({ from: '#FDE68A', to: '#EA580C', angle: 45 })
    const gradientZip = await JSZip.loadAsync(gradientResult.bytes!)
    const gradientSlide = await gradientZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(gradientSlide).toContain('<a:gradFill rotWithShape="1">')
    expect(gradientSlide).toContain('<a:lin ang="2700000" scaled="1"/>')

    const solidResult = await patchPptxEdits(bytesBuffer(gradientResult.bytes!), {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          shapeEdits: [{ sourceIndex: 1, fill: '#22C55E', fillGradient: null }],
        },
      ],
    })
    expect(solidResult.reason).toBeUndefined()
    const solidDeck = await parsePptxVisual(solidResult.bytes!.buffer as ArrayBuffer)
    const solidShape = solidDeck.slides[0]?.shapes.find(
      (shape) => shape.kind === 'shape' && shape.name === '椭圆色块',
    )
    expect(solidShape?.kind).toBe('shape')
    if (solidShape?.kind !== 'shape') return
    expect(solidShape.fill?.toLowerCase()).toBe('#22c55e')
    expect(solidShape.fillGradient).toBeUndefined()
    const solidZip = await JSZip.loadAsync(solidResult.bytes!)
    expect(await solidZip.file('ppt/slides/slide1.xml')!.async('string')).not.toContain('gradFill')
  })

  it('可移除已有形状的外阴影', async () => {
    const original = await makeShapePptx()
    const withShadow = await patchPptxEdits(original, {
      deck: [{ kind: 'keep', sourceIndex: 1, shapeEdits: [{ sourceIndex: 1, shadow: true }] }],
    })
    expect(withShadow.reason).toBeUndefined()
    const shadowDeck = await parsePptxVisual(withShadow.bytes!.buffer as ArrayBuffer)
    const shadowShape = shadowDeck.slides[0]?.shapes.find(
      (shape) => shape.kind === 'shape' && shape.name === '椭圆色块',
    )
    expect(shadowShape?.kind === 'shape' && shadowShape.shadow).toBe(true)

    const withoutShadow = await patchPptxEdits(bytesBuffer(withShadow.bytes!), {
      deck: [{ kind: 'keep', sourceIndex: 1, shapeEdits: [{ sourceIndex: 1, shadow: false }] }],
    })
    expect(withoutShadow.reason).toBeUndefined()
    const plainDeck = await parsePptxVisual(withoutShadow.bytes!.buffer as ArrayBuffer)
    const plainShape = plainDeck.slides[0]?.shapes.find(
      (shape) => shape.kind === 'shape' && shape.name === '椭圆色块',
    )
    expect(plainShape?.kind === 'shape' ? plainShape.shadow : undefined).toBeUndefined()
    const zip = await JSZip.loadAsync(withoutShadow.bytes!)
    expect(await zip.file('ppt/slides/slide1.xml')!.async('string')).not.toContain('outerShdw')
  })

  it('删除原有形状并在空白幻灯片追加形状，可完整往返读写', async () => {
    const original = await makeShapePptx()
    const removed = await patchPptxEdits(original, {
      deck: [{ kind: 'keep', sourceIndex: 1, deletedShapeSources: [1] }],
    })
    expect(removed.reason).toBeUndefined()
    const removedDeck = await parsePptxVisual(removed.bytes!.buffer as ArrayBuffer)
    expect(removedDeck.slides[0]?.shapes.filter((shape) => shape.kind === 'shape')).toHaveLength(0)
    const removedZip = await JSZip.loadAsync(removed.bytes!)
    expect(await removedZip.file('ppt/slides/slide1.xml')!.async('string')).not.toContain(
      '椭圆色块',
    )

    const blankResult = await patchPptxEdits(original, {
      deck: [
        { kind: 'keep', sourceIndex: 1 },
        {
          kind: 'blank',
          title: '形状新页',
          body: '',
          extraShapes: [
            {
              preset: 'ellipse',
              name: '新圆形',
              fill: '#DBEAFE',
              line: '#2563EB',
              lineWidth: 4,
              rotation: 20,
              box: { x: 0.15, y: 0.25, w: 0.25, h: 0.3 },
            },
          ],
        },
      ],
    })
    expect(blankResult.reason).toBeUndefined()
    const blankDeck = await parsePptxVisual(blankResult.bytes!.buffer as ArrayBuffer)
    expect(blankDeck.slides).toHaveLength(2)
    const newShapes = blankDeck.slides[1]?.shapes.filter((shape) => shape.kind === 'shape') ?? []
    expect(newShapes).toHaveLength(1)
    const added = newShapes[0]
    expect(added?.kind).toBe('shape')
    if (added?.kind !== 'shape') return
    expect(added.preset).toBe('ellipse')
    expect(added.name).toBe('新圆形')
    expect(added.fill?.toLowerCase()).toBe('#dbeafe')
    expect(added.line?.toLowerCase()).toBe('#2563eb')
    expect(added.lineWidth).toBe(4)
    expect(added.rotation).toBe(20)
  })

  it('非法图片内容与不存在的图片序号返回可读原因', async () => {
    const original = await makeImagePptx()
    const invalid = await patchPptxEdits(original, {
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          imageEdits: [{ sourceIndex: 0, dataUrl: 'data:image/png;base64,AAAA' }],
        },
      ],
    })
    expect(invalid.reason).toBe('image-invalid')
    expect(invalid.bytes).toBeUndefined()
    const missing = await patchPptxEdits(original, {
      deck: [{ kind: 'keep', sourceIndex: 1, deletedImageSources: [9] }],
    })
    expect(missing.reason).toBe('image-missing')
  })

  it('支持切换幻灯片页面尺寸并按比例缩放全部页面内容', async () => {
    const original = await makeTablePptx()
    const originalDeck = await parsePptxVisual(original)
    const result = await patchPptxEdits(original, {
      slideSize: { cx: 9144000, cy: 6858000 },
      deck: originalDeck.slides.map((slide) => ({
        kind: 'keep' as const,
        sourceIndex: slide.index,
      })),
    })
    expect(result.reason).toBeUndefined()
    expect(result.changed).toBe(1)
    const resized = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    expect(resized.cx).toBe(9144000)
    expect(resized.cy).toBe(6858000)
    const zip = await JSZip.loadAsync(result.bytes!)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('cx="9144000"')
    expect(slideXml).not.toContain('cx="12192000"')
    expect(slideXml).toContain('w="2250000"')
    const headings = resized.slides[0]?.shapes.find((shape) => shape.kind === 'text')
    expect(headings?.kind === 'text' && headings.w).toBeCloseTo(1, 5)
  })

  it('整稿计划内同时修改文字与页面尺寸时两项改动都会保留', async () => {
    const original = await makePptx()
    const result = await patchPptxEdits(original, {
      slideSize: { cx: 12192000, cy: 7620000 },
      deck: [
        {
          kind: 'keep',
          sourceIndex: 1,
          textEdits: [{ sourceIndex: 0, text: '新标题' }],
        },
        { kind: 'keep', sourceIndex: 2 },
      ],
    })
    expect(result.reason).toBeUndefined()
    const resized = await parsePptxVisual(result.bytes!.buffer as ArrayBuffer)
    expect(resized.cy).toBe(7620000)
    const zip = await JSZip.loadAsync(result.bytes!)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('新标题')
    expect(slideXml).toContain('cy="7620000"')
  })

  it('解析并读写 PPTX 图表标题、分类与系列数值', async () => {
    const original = await makeChartPptx()
    const deck = await parsePptxVisual(original)
    const chartShape = deck.slides[0]?.shapes.find((shape) => shape.kind === 'chart')
    expect(chartShape?.kind).toBe('chart')
    if (chartShape?.kind === 'chart') {
      expect(chartShape.chartPath).toBe('ppt/charts/chart1.xml')
      expect(chartShape.data.chartType).toBe('bar')
      expect(chartShape.data.title).toBe('季度销量')
      expect(chartShape.data.categories).toEqual(['一季度', '二季度'])
      expect(chartShape.data.series[0]?.name).toBe('销售额')
      expect(chartShape.data.series[0]?.values).toEqual([100, 200])
    }

    const seed = await extractPptxEditorSeed(original)
    expect(seed.slides[0]?.otherShapeCount).toBe(0)
    expect(seed.slides[0]?.charts).toHaveLength(1)
    expect(seed.slides[0]?.charts[0]?.chartPath).toBe('ppt/charts/chart1.xml')

    const result = await patchPptxEdits(original, {
      chartEdits: [
        {
          chartPath: 'ppt/charts/chart1.xml',
          data: {
            chartType: 'bar',
            title: '区域销量',
            categories: ['华东', '华南', '华北'],
            series: [{ name: '销量', values: [320.5, 410, 288] }],
          },
        },
      ],
    })
    expect(result.reason).toBeUndefined()
    expect(result.changed).toBe(1)
    const updated = await extractPptxEditorSeed(result.bytes!.buffer as ArrayBuffer)
    const chart = updated.slides[0]?.charts[0]
    expect(chart?.data.title).toBe('区域销量')
    expect(chart?.data.categories).toEqual(['华东', '华南', '华北'])
    expect(chart?.data.series[0]?.name).toBe('销量')
    expect(chart?.data.series[0]?.values).toEqual([320.5, 410, 288])
    const zip = await JSZip.loadAsync(result.bytes!)
    const xml = await zip.file('ppt/charts/chart1.xml')!.async('string')
    expect(xml).toContain('Sheet1!$A$2:$A$3')
    expect(xml).toContain('<c:ptCount val="3"/>')
  })

  it('图表数据无效时返回明确错误而不破坏原文件', async () => {
    const original = await makeChartPptx()
    const badSeries = await patchPptxEdits(original, {
      chartEdits: [
        {
          chartPath: 'ppt/charts/chart1.xml',
          data: {
            chartType: 'bar',
            title: '错误',
            categories: ['一', '二'],
            series: [],
          },
        },
      ],
    })
    expect(badSeries.bytes).toBeUndefined()
    expect(badSeries.reason).toBe('chart-invalid')
    const missing = await patchPptxEdits(original, {
      chartEdits: [
        {
          chartPath: 'ppt/charts/chart9.xml',
          data: {
            chartType: 'bar',
            title: '错误',
            categories: ['一'],
            series: [{ name: '销量', values: [1] }],
          },
        },
      ],
    })
    expect(missing.reason).toBe('chart-missing')
  })

  it('原本没有标题的图表补写标题后能重新解析出来', async () => {
    const original = await makeChartPptx()
    const zip = await JSZip.loadAsync(original)
    const xml = await zip.file('ppt/charts/chart1.xml')!.async('string')
    zip.file('ppt/charts/chart1.xml', xml.replace(/<c:title>[\s\S]*?<\/c:title>/, ''))
    const noTitle = await zip.generateAsync({ type: 'arraybuffer' })
    const before = await extractPptxEditorSeed(noTitle)
    expect(before.slides[0]?.charts[0]?.data.title).toBe('')
    const result = await patchPptxEdits(noTitle, {
      chartEdits: [
        {
          chartPath: 'ppt/charts/chart1.xml',
          data: {
            ...before.slides[0]!.charts[0]!.data,
            title: '新增标题',
          },
        },
      ],
    })
    expect(result.reason).toBeUndefined()
    const after = await extractPptxEditorSeed(result.bytes!.buffer as ArrayBuffer)
    expect(after.slides[0]?.charts[0]?.data.title).toBe('新增标题')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

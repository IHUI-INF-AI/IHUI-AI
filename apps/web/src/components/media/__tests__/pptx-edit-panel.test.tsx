// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import JSZip from 'jszip'
import { afterEach, describe, expect, it, vi } from 'vitest'

const downloadBlobMock = vi.fn()
const fetchApiMock = vi.fn()
const confirmDialogMock = vi.hoisted(() => vi.fn())
vi.mock('@/components/feedback', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/feedback')>()
  return { ...actual, confirmDialog: confirmDialogMock }
})
vi.mock('@/lib/download', () => ({
  downloadBlob: (...args: unknown[]) => downloadBlobMock(...args),
}))
vi.mock('@/lib/api', () => ({
  fetchApi: (...args: unknown[]) => fetchApiMock(...args),
  fetchRaw: vi.fn(),
}))
vi.mock('@/components/common', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock('next-intl', async () => {
  const mod = await import('@ihui/i18n/messages/web/zh-CN.json')
  const data = (mod.default ?? mod) as Record<string, unknown>
  const localFallback: Record<string, string> = { 'pptxEdit.editedSuffix': '编辑稿' }
  const lookup = (ns: string, key: string): string => {
    let cur: unknown = data
    for (const part of `${ns}.${key}`.split('.')) {
      if (cur && typeof cur === 'object' && part in cur)
        cur = (cur as Record<string, unknown>)[part]
      else return localFallback[`${ns}.${key}`] ?? `${ns}.${key}`
    }
    return typeof cur === 'string' ? cur : (localFallback[`${ns}.${key}`] ?? `${ns}.${key}`)
  }
  const cache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  return {
    useTranslations: (ns: string) => {
      let cached = cache.get(ns)
      if (!cached) {
        cached = (key: string, values?: Record<string, unknown>) => {
          const tpl = lookup(ns, key)
          return values
            ? tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`))
            : tpl
        }
        cache.set(ns, cached)
      }
      return cached
    },
  }
})

import { parsePptxVisual } from '../pptx-visual-parser'
import { PptxEditPanel } from '../pptx-edit-panel'

function textShapeXml(id: number, name: string, text: string): string {
  return `<p:sp>
    <p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
    <p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="12192000" cy="6858000"/></a:xfrm></p:spPr>
    <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="zh-CN" sz="2000"/><a:t>${text}</a:t></a:r></a:p></p:txBody>
  </p:sp>`
}

function slideXml(text: string): string {
  return `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:cSld><p:spTree>${textShapeXml(2, '标题 1', text)}</p:spTree></p:cSld></p:sld>`
}

async function makePptx(): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
      <Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
      <Override PartName="/ppt/slides/slide2.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
    </Types>`,
  )
  zip.file(
    'ppt/presentation.xml',
    `<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:sldIdLst><p:sldId id="256" r:id="rId1"/><p:sldId id="257" r:id="rId2"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`,
  )
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
      <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/>
    </Relationships>`,
  )
  zip.file('ppt/slides/slide1.xml', slideXml('第一页标题'))
  zip.file('ppt/slides/slide2.xml', slideXml('第二页标题'))
  return zip.generateAsync({ type: 'arraybuffer' })
}

function tableCellXml(text: string): string {
  return `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="zh-CN" sz="1400"/><a:t>${text}</a:t></a:r></a:p></a:txBody><a:tcPr/></a:tc>`
}

function tableXml(): string {
  return `<p:graphicFrame>
    <p:nvGraphicFramePr><p:cNvPr id="9" name="销售表"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>
    <p:xfrm><a:off x="1000000" y="2400000"/><a:ext cx="6000000" cy="2000000"/></p:xfrm>
    <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">
      <a:tbl>
        <a:tblPr firstRow="1"/>
        <a:tblGrid><a:gridCol w="3000000"/><a:gridCol w="3000000"/></a:tblGrid>
        <a:tr h="1000000">${tableCellXml('季度')}${tableCellXml('销售额')}</a:tr>
        <a:tr h="1000000">${tableCellXml('一季度')}${tableCellXml('1200')}</a:tr>
      </a:tbl>
    </a:graphicData></a:graphic>
  </p:graphicFrame>`
}

async function makeTablePptx(): Promise<ArrayBuffer> {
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
    `<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`,
  )
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
    </Relationships>`,
  )
  zip.file(
    'ppt/slides/slide1.xml',
    `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:cSld><p:spTree>${textShapeXml(2, '标题 1', '销售概览')}${tableXml()}</p:spTree></p:cSld></p:sld>`,
  )
  return zip.generateAsync({ type: 'arraybuffer' })
}

async function makeChartPptx(): Promise<ArrayBuffer> {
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
    `<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`,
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
    `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:cSld><p:spTree>${textShapeXml(2, '标题 1', '图表页')}<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="10" name="季度图表"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="1000000" y="1800000"/><a:ext cx="7000000" cy="3200000"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="rId3"/></a:graphicData></a:graphic></p:graphicFrame></p:spTree></p:cSld></p:sld>`,
  )
  zip.file(
    'ppt/charts/chart1.xml',
    `<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>季度销量</a:t></a:r></a:p></c:rich></c:tx></c:title><c:plotArea><c:barChart><c:barDir val="col"/><c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:strRef><c:f>Sheet1!$B$1</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>销售额</c:v></c:pt></c:strCache></c:strRef></c:tx><c:cat><c:strRef><c:f>Sheet1!$A$2:$A$3</c:f><c:strCache><c:ptCount val="2"/><c:pt idx="0"><c:v>一季度</c:v></c:pt><c:pt idx="1"><c:v>二季度</c:v></c:pt></c:strCache></c:strRef></c:cat><c:val><c:numRef><c:f>Sheet1!$B$2:$B$3</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="2"/><c:pt idx="0"><c:v>100</c:v></c:pt><c:pt idx="1"><c:v>200</c:v></c:pt></c:numCache></c:numRef></c:val></c:ser></c:barChart></c:plotArea></c:chart></c:chartSpace>`,
  )
  return zip.generateAsync({ type: 'arraybuffer' })
}

const PNG_A_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
const PNG_B_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
const PNG_A_URL = `data:image/png;base64,${PNG_A_BASE64}`
const PNG_B_URL = `data:image/png;base64,${PNG_B_BASE64}`

function pngFile(base64: string, name: string): File {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return new File([bytes], name, { type: 'image/png' })
}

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
    `<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`,
  )
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
    </Relationships>`,
  )
  zip.file(
    'ppt/slides/slide1.xml',
    `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:cSld><p:spTree>${textShapeXml(2, '标题 1', '图片页')}${pictureXml(3, '原有图', 'rId2')}</p:spTree></p:cSld></p:sld>`,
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

afterEach(() => {
  cleanup()
  downloadBlobMock.mockReset()
  fetchApiMock.mockReset()
  confirmDialogMock.mockReset()
})


function layoutXml(name: string): string {
  return `<p:sldLayout xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:cSld name="${name}"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld></p:sldLayout>`
}

async function makeLayoutPptx(): Promise<ArrayBuffer> {
  const zip = await JSZip.loadAsync(await makePptx())
  const slideRels = (layoutFile: string) =>
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/${layoutFile}"/></Relationships>`
  zip.file('ppt/slides/_rels/slide1.xml.rels', slideRels('slideLayout1.xml'))
  zip.file('ppt/slides/_rels/slide2.xml.rels', slideRels('slideLayout1.xml'))
  zip.file('ppt/slideLayouts/slideLayout1.xml', layoutXml('标题版式'))
  zip.file('ppt/slideLayouts/slideLayout2.xml', layoutXml('两栏内容版式'))
  return zip.generateAsync({ type: 'arraybuffer' })
}


function groupRectXml(id: number, name: string, x: number): string {
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="1000000"/><a:ext cx="1000000" cy="800000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:sp>`
}

async function makeShapeGroupPptx(): Promise<ArrayBuffer> {
  const zip = await JSZip.loadAsync(await makePptx())
  const xml = `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${groupRectXml(11, '矩形 1', 100000)}${groupRectXml(12, '矩形 2', 1500000)}</p:spTree></p:cSld></p:sld>`
  zip.file('ppt/slides/slide1.xml', xml)
  return zip.generateAsync({ type: 'arraybuffer' })
}


async function makeThemeLayoutPptx(): Promise<ArrayBuffer> {
  const zip = await JSZip.loadAsync(await makeLayoutPptx())
  const relsHead = 'xmlns="http://schemas.openxmlformats.org/package/2006/relationships"'
  zip.file(
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    `<Relationships ${relsHead}><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>`,
  )
  zip.file(
    'ppt/slideMasters/slideMaster1.xml',
    '<p:sldMaster xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld></p:sldMaster>',
  )
  zip.file(
    'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    `<Relationships ${relsHead}><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>`,
  )
  zip.file(
    'ppt/theme/theme1.xml',
    '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="验收主题"><a:themeElements><a:clrScheme name="验收主题"><a:dk1><a:srgbClr val="111827"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:accent1><a:srgbClr val="2563EB"/></a:accent1></a:clrScheme><a:fontScheme name="验收主题"><a:majorFont><a:latin typeface="HarmonyOS Sans SC"/></a:majorFont><a:minorFont><a:latin typeface="Microsoft YaHei"/></a:minorFont></a:fontScheme><a:fmtScheme name="验收主题"><a:effectStyleLst><a:effectStyle><a:effectLst><a:outerShdw blurRad="40000" dist="20000" dir="5400000"><a:srgbClr val="000000"/></a:outerShdw></a:effectLst></a:effectStyle><a:effectStyle><a:effectLst><a:glow rad="63500"><a:srgbClr val="2563EB"/></a:glow></a:effectLst></a:effectStyle></a:effectStyleLst></a:fmtScheme></a:themeElements></a:theme>',
  )
  return zip.generateAsync({ type: 'arraybuffer' })
}

describe('PptxEditPanel 幻灯片结构编辑', () => {
  it('支持复制、上移、新增空白页、删除与保存导出', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="结构验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-2')
    fireEvent.click(screen.getByTestId('pptx-edit-slide-2'))
    fireEvent.click(screen.getByTestId('pptx-edit-duplicate-slide'))
    expect(screen.getByTestId('pptx-edit-slide-3')).toBeTruthy()
    expect(screen.getByText('副本')).toBeTruthy()

    fireEvent.click(screen.getByTestId('pptx-edit-move-up'))
    expect(screen.getByText('第 2 张幻灯片')).toBeTruthy()

    fireEvent.click(screen.getByTestId('pptx-edit-add-slide'))
    expect(screen.getByText('第 3 张幻灯片')).toBeTruthy()
    fireEvent.change(screen.getByTestId('pptx-edit-textarea-3-0'), {
      target: { value: '新增页标题' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-textarea-3-1'), {
      target: { value: '正文一\n正文二' },
    })

    fireEvent.click(screen.getByTestId('pptx-edit-slide-1'))
    confirmDialogMock.mockResolvedValueOnce(true)
    fireEvent.click(screen.getByTestId('pptx-edit-delete-slide'))
    await waitFor(() =>
      expect(screen.getAllByTestId(/^pptx-edit-slide-\d+$/)).toHaveLength(3),
    )

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(downloadBlobMock).toHaveBeenCalledTimes(1)
    expect(saved[0]?.name).toBe('结构验证-编辑稿.pptx')

    const buffer = await saved[0]!.blob.arrayBuffer()
    const deck = await parsePptxVisual(buffer)
    expect(deck.slides).toHaveLength(3)
    const first = deck.slides[0]?.shapes[0]
    expect(first?.kind === 'text' && first.paragraphs[0]?.runs[0]?.text).toBe('第二页标题')
    const title = deck.slides[1]?.shapes[0]
    expect(title?.kind === 'text' && title.paragraphs[0]?.runs[0]?.text).toBe('新增页标题')
    const body = deck.slides[1]?.shapes[1]
    expect(body?.kind).toBe('text')
    if (body?.kind === 'text') {
      expect(body.paragraphs.map((paragraph) => paragraph.runs[0]?.text)).toEqual([
        '正文一',
        '正文二',
      ])
    }
    const last = deck.slides[2]?.shapes[0]
    expect(last?.kind === 'text' && last.paragraphs[0]?.runs[0]?.text).toBe('第二页标题')
  })

  it('删除幻灯片前弹出二次确认，取消后保留当前页', async () => {
    const bytes = await makePptx()
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="删除确认.pptx"
        onClose={() => {}}
        onSaved={() => {}}
      />,
    )
    await screen.findByTestId('pptx-edit-slide-2')
    fireEvent.click(screen.getByTestId('pptx-edit-slide-1'))
    confirmDialogMock.mockResolvedValueOnce(false)
    fireEvent.click(screen.getByTestId('pptx-edit-delete-slide'))
    expect(confirmDialogMock).toHaveBeenCalledTimes(1)
    await waitFor(() =>
      expect(screen.getAllByTestId(/^pptx-edit-slide-\d+$/)).toHaveLength(2),
    )
  })

  it('支持撤销与重做幻灯片结构及文本修改，并支持快捷键', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="撤销重做验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => saved.push({ blob, name })}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-2')
    const undoButton = screen.getByTestId('pptx-edit-undo') as HTMLButtonElement
    const redoButton = screen.getByTestId('pptx-edit-redo') as HTMLButtonElement
    await waitFor(() => expect(undoButton.disabled).toBe(true))
    expect(redoButton.disabled).toBe(true)

    fireEvent.click(screen.getByTestId('pptx-edit-add-slide'))
    await screen.findByTestId('pptx-edit-slide-3')
    await waitFor(() => expect(undoButton.disabled).toBe(false))
    expect(redoButton.disabled).toBe(true)

    fireEvent.click(undoButton)
    await waitFor(() => expect(screen.queryByTestId('pptx-edit-slide-3')).toBeNull())
    expect(undoButton.disabled).toBe(true)
    expect(redoButton.disabled).toBe(false)

    fireEvent.click(redoButton)
    await screen.findByTestId('pptx-edit-slide-3')
    expect(undoButton.disabled).toBe(false)
    expect(redoButton.disabled).toBe(true)

    fireEvent.click(screen.getByTestId('pptx-edit-slide-1'))
    const titleInput = screen.getByTestId('pptx-edit-textarea-1-0') as HTMLTextAreaElement
    expect(titleInput.value).toBe('第一页标题')
    fireEvent.change(titleInput, { target: { value: '改后的标题' } })
    await waitFor(() => expect(titleInput.value).toBe('改后的标题'))

    fireEvent.click(undoButton)
    await waitFor(() =>
      expect((screen.getByTestId('pptx-edit-textarea-1-0') as HTMLTextAreaElement).value).toBe(
        '第一页标题',
      ),
    )
    fireEvent.click(redoButton)
    await waitFor(() =>
      expect((screen.getByTestId('pptx-edit-textarea-1-0') as HTMLTextAreaElement).value).toBe(
        '改后的标题',
      ),
    )

    const panel = screen.getByTestId('pptx-edit-panel')
    fireEvent.keyDown(panel, { key: 'z', ctrlKey: true })
    await waitFor(() =>
      expect((screen.getByTestId('pptx-edit-textarea-1-0') as HTMLTextAreaElement).value).toBe(
        '第一页标题',
      ),
    )
    fireEvent.keyDown(panel, { key: 'z', ctrlKey: true, shiftKey: true })
    await waitFor(() =>
      expect((screen.getByTestId('pptx-edit-textarea-1-0') as HTMLTextAreaElement).value).toBe(
        '改后的标题',
      ),
    )
    fireEvent.keyDown(panel, { key: 'z', metaKey: true })
    await waitFor(() =>
      expect((screen.getByTestId('pptx-edit-textarea-1-0') as HTMLTextAreaElement).value).toBe(
        '第一页标题',
      ),
    )
    fireEvent.keyDown(panel, { key: 'y', ctrlKey: true })
    await waitFor(() =>
      expect((screen.getByTestId('pptx-edit-textarea-1-0') as HTMLTextAreaElement).value).toBe(
        '改后的标题',
      ),
    )
    fireEvent.keyDown(panel, { key: 's', ctrlKey: true })
    await waitFor(() => expect(saved).toHaveLength(1))
  })

  it('AI 生成大纲插入为可编辑幻灯片并可写回演示文稿', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    fetchApiMock.mockResolvedValueOnce({
      success: true,
      data: {
        slides: [
          { title: 'AI 第一页', points: ['要点甲', '要点乙'] },
          { title: 'AI 第二页', points: ['行动项'] },
        ],
        slideCount: 2,
      },
    })
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="AI 生成验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-2')
    fireEvent.click(screen.getByTestId('pptx-ai-outline-toggle'))
    expect(screen.getByTestId('pptx-ai-outline-panel')).toBeTruthy()
    fireEvent.change(screen.getByTestId('pptx-ai-outline-input'), {
      target: { value: '季度复盘演示' },
    })
    fireEvent.click(screen.getByTestId('pptx-ai-outline-run'))

    await screen.findByTestId('pptx-ai-outline-result')
    fireEvent.click(screen.getByTestId('pptx-ai-outline-insert'))

    expect(screen.queryByTestId('pptx-ai-outline-panel')).toBeNull()
    await waitFor(() => expect(screen.getAllByTestId(/^pptx-edit-slide-\d+$/)).toHaveLength(4))
    expect(screen.getAllByText('AI 第一页').length).toBeGreaterThan(0)
    expect(screen.getByTestId('pptx-edit-textarea-3-0')).toHaveProperty('value', 'AI 第一页')
    expect(screen.getByTestId('pptx-edit-textarea-3-1')).toHaveProperty(
      'value',
      '• 要点甲\n• 要点乙',
    )

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    expect(deck.slides).toHaveLength(4)
    const generatedTitle = deck.slides[2]?.shapes[0]
    expect(generatedTitle?.kind === 'text' && generatedTitle.paragraphs[0]?.runs[0]?.text).toBe(
      'AI 第一页',
    )
    const generatedBody = deck.slides[2]?.shapes[1]
    expect(generatedBody?.kind).toBe('text')
    if (generatedBody?.kind === 'text') {
      expect(generatedBody.paragraphs.map((paragraph) => paragraph.runs[0]?.text)).toEqual([
        '• 要点甲',
        '• 要点乙',
      ])
    }
    const lastTitle = deck.slides[3]?.shapes[0]
    expect(lastTitle?.kind === 'text' && lastTitle.paragraphs[0]?.runs[0]?.text).toBe('AI 第二页')
  })

  it('支持合并与拆分表格单元格并写回演示文稿', async () => {
    const bytes = await makeTablePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="合并验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-table-1-0')
    fireEvent.click(screen.getByTestId('pptx-edit-cell-1-0-0-0'))
    fireEvent.click(screen.getByTestId('pptx-edit-merge-right-1-0'))
    expect(screen.queryByTestId('pptx-edit-cell-1-0-0-1')).toBeNull()
    fireEvent.click(screen.getByTestId('pptx-edit-split-cell-1-0'))
    expect(screen.getByTestId('pptx-edit-cell-1-0-0-1')).toBeTruthy()
    fireEvent.click(screen.getByTestId('pptx-edit-merge-right-1-0'))
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    const table = deck.slides[0]?.shapes.find((shape) => shape.kind === 'table')
    expect(table?.kind === 'table' && table.merges).toEqual([
      { row: 0, col: 0, rowSpan: 1, colSpan: 2 },
    ])
  })

  it('支持在选中单元格上方插入行、右侧插入列、删除行并同步单元格编辑写回', async () => {
    const bytes = await makeTablePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="表格结构验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-table-1-0')
    fireEvent.click(screen.getByTestId('pptx-edit-cell-1-0-0-1'))
    fireEvent.click(screen.getByTestId('pptx-edit-insert-row-above-1-0'))
    expect(screen.getByTestId('pptx-edit-cell-1-0-0-0')).toBeTruthy()
    expect(screen.getByTestId('pptx-edit-cell-1-0-2-1')).toBeTruthy()
    fireEvent.click(screen.getByTestId('pptx-edit-insert-col-right-1-0'))
    expect(screen.getByTestId('pptx-edit-cell-1-0-1-2')).toBeTruthy()
    fireEvent.click(screen.getByTestId('pptx-edit-cell-1-0-2-0'))
    fireEvent.click(screen.getByTestId('pptx-edit-delete-row-1-0'))
    expect(screen.queryByTestId('pptx-edit-cell-1-0-2-0')).toBeNull()
    fireEvent.change(screen.getByTestId('pptx-edit-cell-1-0-1-2'), {
      target: { value: '备注' },
    })

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]?.name).toBe('表格结构验证-编辑稿.pptx')

    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    const table = deck.slides[0]?.shapes.find((shape) => shape.kind === 'table')
    expect(table?.kind).toBe('table')
    if (table?.kind !== 'table') return
    expect(table.cellTexts).toEqual([
      ['', '', ''],
      ['季度', '销售额', '备注'],
    ])
    const zip = await JSZip.loadAsync(await saved[0]!.blob.arrayBuffer())
    const savedXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(savedXml).toContain('cx="9000000" cy="2000000"')
  })

  it('支持设置选中表格单元格样式、列宽与行高并写回', async () => {
    const bytes = await makeTablePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="表格样式验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-table-1-0')
    fireEvent.click(screen.getByTestId('pptx-edit-cell-1-0-0-1'))
    fireEvent.click(screen.getByTestId('pptx-edit-cell-bold-1-0'))
    fireEvent.click(screen.getByTestId('pptx-edit-cell-italic-1-0'))
    fireEvent.click(screen.getByTestId('pptx-edit-cell-align-center-1-0'))
    fireEvent.click(screen.getByTestId('pptx-edit-cell-strike-1-0'))
    expect(screen.getByTestId('pptx-edit-cell-strike-1-0').getAttribute('aria-pressed')).toBe(
      'true',
    )
    fireEvent.change(screen.getByTestId('pptx-edit-cell-highlight-1-0'), {
      target: { value: '#BBF7D0' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-cell-fontsize-1-0'), {
      target: { value: '20' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-cell-fontfamily-1-0'), {
      target: { value: 'SimSun' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-cell-letterspacing-1-0'), {
      target: { value: '1' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-cell-fill-1-0'), {
      target: { value: '#DBEAFE' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-cell-color-1-0'), {
      target: { value: '#c00000' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-cell-borderwidth-1-0'), {
      target: { value: '1.5' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-cell-bordercolor-1-0'), {
      target: { value: '#2563eb' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-table-colwidth-1-0'), {
      target: { value: '5' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-table-rowheight-1-0'), {
      target: { value: '3' },
    })

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    const table = deck.slides[0]?.shapes.find((shape) => shape.kind === 'table')
    expect(table?.kind).toBe('table')
    if (table?.kind !== 'table') return
    expect(table.cellStyles?.[0]?.[1]).toMatchObject({
      fontSizePt: 20,
      bold: true,
      italic: true,
      underline: false,
      strike: true,
      highlight: '#BBF7D0',
      fontFamily: 'SimSun',
      letterSpacingPt: 1,
      color: '#C00000',
      align: 'center',
      fill: '#DBEAFE',
      borderWidthPt: 1.5,
      borderColor: '#2563EB',
    })
    expect(table.cellStyles?.[0]?.[0]).toMatchObject({
      bold: false,
      fill: null,
      borderWidthPt: null,
      borderColor: null,
    })
    expect(table.columnWidths).toEqual([3000000, 1800000])
    expect(table.rowHeights).toEqual([1080000, 1000000])
  })

  it('支持设置表格对象超链接并随复制幻灯片一并写回', async () => {
    const bytes = await makeTablePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="表格链接验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    const linkInput = await screen.findByTestId('pptx-edit-table-link-1-0')
    fireEvent.change(linkInput, { target: { value: 'https://example.com/table' } })
    expect(screen.getByText('已修改')).toBeTruthy()
    fireEvent.click(screen.getByTestId('pptx-edit-duplicate-slide'))
    expect(screen.getByTestId('pptx-edit-table-link-2-0')).toBeTruthy()

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    expect(deck.slides).toHaveLength(2)
    for (const slide of deck.slides) {
      const table = slide.shapes.find((shape) => shape.kind === 'table')
      expect(table?.hyperlink).toBe('https://example.com/table')
    }
  })

  it('支持修改当前幻灯片切换效果与速度并写回演示文稿', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="切换验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-transition-card-1')
    fireEvent.change(screen.getByTestId('pptx-edit-transition-select-1'), {
      target: { value: 'fade' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-transition-speed-1'), {
      target: { value: 'fast' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-transition-advance-1'), {
      target: { value: '3.5' },
    })
    expect(screen.getByTestId('pptx-edit-transition-reset-1')).toBeTruthy()
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    expect(deck.slides[0]?.transition).toEqual({
      effect: 'fade',
      speed: 'fast',
      advanceMs: 3500,
    })
  })

  it('支持修改当前幻灯片背景色并写回演示文稿', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="背景验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-background-card-1')
    fireEvent.change(screen.getByTestId('pptx-edit-background-select-1'), {
      target: { value: '#DBEAFE' },
    })
    expect(screen.getByTestId('pptx-edit-background-reset-1')).toBeTruthy()
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    expect(deck.slides[0]?.backgroundOverride).toBe('#DBEAFE')
    expect(deck.slides[0]?.background).toBe('#DBEAFE')
  })

  it('支持插入新表格并编辑单元格后保存写回', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="插入表格验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-add-table')
    fireEvent.click(screen.getByTestId('pptx-edit-add-table'))
    const firstCell = (await screen.findByTestId(
      'pptx-edit-cell-1-1000-0-0',
    )) as HTMLTextAreaElement
    fireEvent.change(firstCell, { target: { value: '新表格内容' } })
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    const tableShape = deck.slides[0]?.shapes.find(
      (shape) => shape.kind === 'table' && shape.name === '表格 1',
    )
    expect(tableShape?.kind).toBe('table')
    if (tableShape?.kind !== 'table') return
    expect(tableShape.rows).toHaveLength(3)
    expect(tableShape.rows[0]).toHaveLength(3)
    expect(tableShape.cellTexts?.[0]?.[0]).toBe('新表格内容')
  })

  it('支持为新增表格设置外部超链接并写回编辑稿', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="新增表格链接.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-add-table')
    fireEvent.click(screen.getByTestId('pptx-edit-add-table'))
    const linkInput = await screen.findByTestId('pptx-edit-table-link-1-1000')
    fireEvent.change(linkInput, { target: { value: 'https://example.com/new-table' } })
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    const tableShape = deck.slides[0]?.shapes.find(
      (shape) => shape.kind === 'table' && shape.name === '表格 1',
    )
    expect(tableShape?.hyperlink).toBe('https://example.com/new-table')
  })

  it('支持将当前幻灯片设为放映时隐藏并写回演示文稿', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="隐藏验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-slideshow-card-1')
    const checkbox = screen.getByTestId('pptx-edit-hidden-1')
    expect(checkbox.getAttribute('data-state')).toBe('unchecked')
    fireEvent.click(checkbox)
    expect(checkbox.getAttribute('data-state')).toBe('checked')
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    expect(deck.slides[0]?.hidden).toBe(true)
    expect(deck.slides[1]?.hidden).toBe(false)
  })

  it('支持新增文本框、修改样式、删除原有文本框并写回编辑稿', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="文本框验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-1')
    fireEvent.click(screen.getByTestId('pptx-edit-add-textbox'))
    expect(screen.getByText('文本框 1')).toBeTruthy()

    fireEvent.change(screen.getByTestId('pptx-edit-textarea-1-1000'), {
      target: { value: '补充说明' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-bold-1-1000'))
    fireEvent.change(screen.getByTestId('pptx-edit-highlight-1-1000'), {
      target: { value: '#FFF176' },
    })
    expect(screen.getByTestId('pptx-edit-highlight-clear-1-1000')).toBeTruthy()
    fireEvent.click(screen.getByTestId('pptx-edit-strike-1-1000'))
    expect(screen.getByTestId('pptx-edit-strike-1-1000').getAttribute('aria-pressed')).toBe('true')
    fireEvent.change(screen.getByTestId('pptx-edit-fontfamily-1-1000'), {
      target: { value: 'Microsoft YaHei' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-letterspacing-1-1000'), {
      target: { value: '2' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-linespacing-1-1000'), {
      target: { value: '150' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-bullet-1-1000'), {
      target: { value: 'dash' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-delete-block-1-0'))
    expect(screen.queryByTestId('pptx-edit-block-1-0')).toBeNull()
    expect(screen.getByTestId('pptx-edit-block-1-1000')).toBeTruthy()

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]?.name).toBe('文本框验证-编辑稿.pptx')

    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    expect(deck.slides).toHaveLength(2)
    expect(deck.slides[0]?.shapes).toHaveLength(1)
    const added = deck.slides[0]?.shapes[0]
    expect(added?.kind).toBe('text')
    if (added?.kind !== 'text') return
    expect(added.name).toBe('文本框 1')
    expect(added.paragraphs[0]?.runs[0]).toMatchObject({
      text: '补充说明',
      bold: true,
      highlight: '#FFF176',
      strike: true,
      fontFamily: 'Microsoft YaHei',
      letterSpacingPt: 2,
    })
    expect(added.paragraphs[0]).toMatchObject({
      lineSpacing: 150,
      bulletStyle: 'dash',
      bullet: '– ',
    })
    const untouched = deck.slides[1]?.shapes[0]
    expect(untouched?.kind === 'text' && untouched.paragraphs[0]?.runs[0]?.text).toBe('第二页标题')
  })

  it('支持复制文本样式并粘贴到其他文本', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="样式复制验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-1')
    fireEvent.change(screen.getByTestId('pptx-edit-fontsize-1-0'), {
      target: { value: '48' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-bold-1-0'))
    fireEvent.click(screen.getByTestId('pptx-edit-copy-style-1-0'))
    fireEvent.click(screen.getByTestId('pptx-edit-slide-2'))
    expect((screen.getByTestId('pptx-edit-fontsize-2-0') as HTMLSelectElement).value).not.toBe('48')
    fireEvent.click(screen.getByTestId('pptx-edit-paste-style-2-0'))
    expect((screen.getByTestId('pptx-edit-fontsize-2-0') as HTMLSelectElement).value).toBe('48')
    expect(screen.getByTestId('pptx-edit-bold-2-0').getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    const target = deck.slides[1]?.shapes[0]
    expect(target?.kind).toBe('text')
    if (target?.kind !== 'text') return
    expect(target.paragraphs[0]?.runs[0]).toMatchObject({
      text: '第二页标题',
      sizePt: 48,
      bold: true,
    })
  })

  it('支持锁定文本宽高比并在调整尺寸时保持比例', async () => {
    const bytes = await makePptx()
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="比例锁定验证.pptx"
        onClose={() => {}}
        onSaved={() => {}}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-1')
    const widthInput = screen.getByTestId('pptx-edit-geometry-w-1-0') as HTMLInputElement
    const heightInput = screen.getByTestId('pptx-edit-geometry-h-1-0') as HTMLInputElement
    expect(widthInput.value).toBe('100')
    expect(heightInput.value).toBe('100')
    fireEvent.click(screen.getByTestId('pptx-edit-aspect-lock-1-0'))
    fireEvent.change(widthInput, { target: { value: '50' } })
    expect(widthInput.value).toBe('50')
    expect(heightInput.value).toBe('50')
    fireEvent.click(screen.getByTestId('pptx-edit-aspect-lock-1-0'))
    fireEvent.change(widthInput, { target: { value: '30' } })
    expect(widthInput.value).toBe('30')
    expect(heightInput.value).toBe('50')
  })

  it('支持为新增文本框设置外部超链接并写回编辑稿', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="新增文本框链接.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-1')
    fireEvent.click(screen.getByTestId('pptx-edit-add-textbox'))
    const linkInput = await screen.findByTestId('pptx-edit-text-link-1-1000')
    fireEvent.change(linkInput, { target: { value: 'https://example.com/added-text' } })
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    const added = deck.slides[0]?.shapes.find((shape) => shape.name === '文本框 1')
    expect(added?.hyperlink).toBe('https://example.com/added-text')
  })

  it('支持调整文本框位置与尺寸，并写回新增文本框的自定义位置', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="版式验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-1')
    fireEvent.change(screen.getByTestId('pptx-edit-geometry-x-1-0'), {
      target: { value: '20' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-geometry-y-1-0'), {
      target: { value: '15' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-geometry-w-1-0'), {
      target: { value: '50' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-geometry-h-1-0'), {
      target: { value: '30' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-add-textbox'))
    fireEvent.change(screen.getByTestId('pptx-edit-geometry-x-1-1000'), {
      target: { value: '30' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-geometry-w-1-1000'), {
      target: { value: '40' },
    })

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]?.name).toBe('版式验证-编辑稿.pptx')

    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    expect(deck.slides).toHaveLength(2)
    const title = deck.slides[0]?.shapes[0]
    expect(title?.kind).toBe('text')
    if (title?.kind !== 'text') return
    expect(title.x).toBeCloseTo(0.2, 3)
    expect(title.y).toBeCloseTo(0.15, 3)
    expect(title.w).toBeCloseTo(0.5, 3)
    expect(title.h).toBeCloseTo(0.3, 3)
    expect(title.paragraphs[0]?.runs[0]?.text).toBe('第一页标题')

    const added = deck.slides[0]?.shapes[1]
    expect(added?.kind).toBe('text')
    if (added?.kind !== 'text') return
    expect(added.x).toBeCloseTo(0.3, 3)
    expect(added.w).toBeCloseTo(0.4, 3)
    expect(added.y).toBeCloseTo(0.58, 3)
    expect(added.h).toBeCloseTo(0.36, 3)

    const second = deck.slides[1]?.shapes[0]
    expect(second?.kind === 'text' ? second.x : null).toBeCloseTo(0, 3)
  })

  it('AI 写演讲稿按当前页生成并追加到备注后写回演示文稿', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    fetchApiMock.mockResolvedValueOnce({
      success: true,
      data: {
        script: '各位好，今天先介绍第一页标题。',
        deliveryTips: ['开场稍作停顿'],
      },
    })
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="演讲稿验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-1')
    fireEvent.change(screen.getByTestId('pptx-edit-notes-1'), {
      target: { value: '已有备注' },
    })
    fireEvent.click(screen.getByTestId('pptx-speaker-toggle'))
    expect(screen.getByTestId('pptx-speaker-notes-panel')).toBeTruthy()
    fireEvent.change(screen.getByTestId('pptx-speaker-style'), {
      target: { value: 'lively' },
    })
    fireEvent.change(screen.getByTestId('pptx-speaker-duration'), {
      target: { value: '30' },
    })
    fireEvent.click(screen.getByTestId('pptx-speaker-run'))

    await screen.findByTestId('pptx-speaker-result')
    expect(fetchApiMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchApiMock.mock.calls[0] as [string, { body: string }]
    expect(url).toBe('/api/office/speaker-notes')
    expect(JSON.parse(init.body)).toEqual({
      slideNumber: 1,
      slideTitle: '第一页标题',
      points: [],
      style: 'lively',
      durationSeconds: 30,
    })

    fireEvent.click(screen.getByTestId('pptx-speaker-append'))
    expect(screen.queryByTestId('pptx-speaker-notes-panel')).toBeNull()
    expect((screen.getByTestId('pptx-edit-notes-1') as HTMLTextAreaElement).value).toBe(
      '已有备注\n\n各位好，今天先介绍第一页标题。',
    )

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    expect(deck.slides[0]?.notes).toContain('已有备注')
    expect(deck.slides[0]?.notes).toContain('各位好，今天先介绍第一页标题。')
  })

  it('AI 改写本页按当前页标题与要点生成结果，应用后写入页面并保存', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    fetchApiMock
      .mockResolvedValueOnce({
        success: true,
        data: {
          slides: [
            { title: 'AI 第一页', points: ['要点甲', '要点乙'] },
            { title: 'AI 第二页', points: ['行动项'] },
          ],
          slideCount: 2,
        },
      })
      .mockResolvedValueOnce({
        success: true,
        data: { title: '改写后的标题', points: ['新要点一', '新要点二'] },
      })
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="改写验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-1')
    fireEvent.click(screen.getByTestId('pptx-ai-outline-toggle'))
    fireEvent.change(screen.getByTestId('pptx-ai-outline-input'), {
      target: { value: '季度复盘演示' },
    })
    fireEvent.click(screen.getByTestId('pptx-ai-outline-run'))
    await screen.findByTestId('pptx-ai-outline-result')
    fireEvent.click(screen.getByTestId('pptx-ai-outline-insert'))
    await waitFor(() => expect(screen.getAllByTestId(/^pptx-edit-slide-\d+$/)).toHaveLength(4))

    fireEvent.click(screen.getByTestId('pptx-speaker-toggle'))
    expect(screen.getByTestId('pptx-speaker-notes-panel')).toBeTruthy()
    fireEvent.click(screen.getByTestId('pptx-ai-rewrite-toggle'))
    expect(screen.queryByTestId('pptx-speaker-notes-panel')).toBeNull()
    expect(screen.getByTestId('pptx-slide-rewrite-panel')).toBeTruthy()
    fireEvent.change(screen.getByTestId('pptx-rewrite-tone'), {
      target: { value: 'formal' },
    })
    fireEvent.change(screen.getByTestId('pptx-rewrite-instruction'), {
      target: { value: '更突出增长' },
    })
    fireEvent.click(screen.getByTestId('pptx-rewrite-run'))

    await screen.findByTestId('pptx-rewrite-result')
    const [url, init] = fetchApiMock.mock.calls[1] as [string, { body: string }]
    expect(url).toBe('/api/office/slide-rewrite')
    expect(JSON.parse(init.body)).toEqual({
      slideNumber: 3,
      title: 'AI 第一页',
      points: ['要点甲', '要点乙'],
      tone: 'formal',
      instruction: '更突出增长',
    })

    fireEvent.click(screen.getByTestId('pptx-rewrite-apply'))
    expect(screen.queryByTestId('pptx-slide-rewrite-panel')).toBeNull()
    expect(screen.getByTestId('pptx-edit-textarea-3-0')).toHaveProperty('value', '改写后的标题')
    expect(screen.getByTestId('pptx-edit-textarea-3-1')).toHaveProperty(
      'value',
      '• 新要点一\n• 新要点二',
    )

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    expect(deck.slides).toHaveLength(4)
    const rewrittenTitle = deck.slides[2]?.shapes[0]
    expect(rewrittenTitle?.kind === 'text' && rewrittenTitle.paragraphs[0]?.runs[0]?.text).toBe(
      '改写后的标题',
    )
    const rewrittenBody = deck.slides[2]?.shapes[1]
    expect(rewrittenBody?.kind).toBe('text')
    if (rewrittenBody?.kind === 'text') {
      expect(rewrittenBody.paragraphs.map((paragraph) => paragraph.runs[0]?.text)).toEqual([
        '• 新要点一',
        '• 新要点二',
      ])
    }
  })

  it('AI 改写仅有标题的原页时自动补建正文文本框并随编辑稿保存', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    fetchApiMock.mockResolvedValueOnce({
      success: true,
      data: { title: '改写后的标题', points: ['新要点一', '新要点二'] },
    })
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="补建正文验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-1')
    fireEvent.click(screen.getByTestId('pptx-ai-rewrite-toggle'))
    fireEvent.click(screen.getByTestId('pptx-rewrite-run'))
    await screen.findByTestId('pptx-rewrite-result')
    fireEvent.click(screen.getByTestId('pptx-rewrite-apply'))

    expect(screen.getByTestId('pptx-edit-textarea-1-0')).toHaveProperty('value', '改写后的标题')
    expect(screen.getByTestId('pptx-edit-textarea-1-1000')).toHaveProperty(
      'value',
      '• 新要点一\n• 新要点二',
    )

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    expect(deck.slides[0]?.shapes[0]?.kind).toBe('text')
    const addedBody = deck.slides[0]?.shapes[1]
    expect(addedBody?.kind).toBe('text')
    if (addedBody?.kind === 'text') {
      expect(addedBody.paragraphs.map((paragraph) => paragraph.runs[0]?.text)).toEqual([
        '• 新要点一',
        '• 新要点二',
      ])
    }
  })

  it('支持编辑与复制演讲备注，并写回编辑稿备注页', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="备注验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-1')
    fireEvent.change(screen.getByTestId('pptx-edit-notes-1'), {
      target: { value: '第一页备注\n讲解重点' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-duplicate-slide'))
    expect((screen.getByTestId('pptx-edit-notes-2') as HTMLTextAreaElement).value).toBe(
      '第一页备注\n讲解重点',
    )
    fireEvent.change(screen.getByTestId('pptx-edit-notes-2'), {
      target: { value: '副本备注' },
    })

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]?.name).toBe('备注验证-编辑稿.pptx')

    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    expect(deck.slides).toHaveLength(3)
    expect(deck.slides[0]?.notes).toBe('第一页备注 讲解重点')
    expect(deck.slides[1]?.notes).toBe('副本备注')
    expect(deck.slides[2]?.notes).toBeNull()
  })

  it('支持替换图片并调整位置尺寸，保存后写回图片关系与类型声明', async () => {
    const bytes = await makeImagePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="图片验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-image-1-0')
    const preview = screen.getByTestId('pptx-edit-image-preview-1-0')
    expect(preview.getAttribute('src')).toBe(PNG_A_URL)
    expect(screen.getByText('原有图')).toBeTruthy()

    fireEvent.change(screen.getByTestId('pptx-edit-image-geometry-x-1-0'), {
      target: { value: '20' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-image-geometry-y-1-0'), {
      target: { value: '15' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-image-geometry-w-1-0'), {
      target: { value: '50' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-image-geometry-h-1-0'), {
      target: { value: '30' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-image-replace-1-0'))
    fireEvent.change(screen.getByTestId('pptx-edit-image-input'), {
      target: { files: [pngFile(PNG_B_BASE64, '替换.png')] },
    })
    await waitFor(() =>
      expect(screen.getByTestId('pptx-edit-image-preview-1-0').getAttribute('src')).toBe(PNG_B_URL),
    )

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]?.name).toBe('图片验证-编辑稿.pptx')

    const buffer = await saved[0]!.blob.arrayBuffer()
    const deck = await parsePptxVisual(buffer)
    const image = deck.slides[0]?.shapes.find((shape) => shape.kind === 'image')
    expect(image?.kind).toBe('image')
    if (image?.kind !== 'image') return
    expect(image.src).toBe(PNG_B_URL)
    expect(image.x).toBeCloseTo(0.2, 3)
    expect(image.y).toBeCloseTo(0.15, 3)
    expect(image.w).toBeCloseTo(0.5, 3)
    expect(image.h).toBeCloseTo(0.3, 3)
    const zip = await JSZip.loadAsync(buffer)
    const ct = await zip.file('[Content_Types].xml')!.async('string')
    expect(ct.match(/Extension="png"/g)).toHaveLength(1)
    expect(zip.file('ppt/media/image2.png')).toBeTruthy()
  })

  it('支持调整图片旋转、四边裁剪与前后层级并写回编辑稿', async () => {
    const bytes = await makeImagePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="图片样式.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-image-1-0')
    fireEvent.change(screen.getByTestId('pptx-edit-image-rotation-1-0'), {
      target: { value: '30' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-image-crop-left-1-0'), {
      target: { value: '10' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-image-crop-top-1-0'), {
      target: { value: '5' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-image-crop-right-1-0'), {
      target: { value: '15' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-image-link-1-0'), {
      target: { value: 'https://example.com/pic' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-image-back-1-0'))
    expect(screen.getByText('已修改')).toBeTruthy()

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const buffer = await saved[0]!.blob.arrayBuffer()
    const deck = await parsePptxVisual(buffer)
    const image = deck.slides[0]?.shapes.find((shape) => shape.kind === 'image')
    expect(image?.kind === 'image' && image.rotation).toBe(30)
    if (image?.kind !== 'image') return
    expect(image.crop?.left).toBeCloseTo(0.1, 3)
    expect(image.crop?.top).toBeCloseTo(0.05, 3)
    expect(image.crop?.right).toBeCloseTo(0.15, 3)
    expect(image.hyperlink).toBe('https://example.com/pic')
    const zip = await JSZip.loadAsync(buffer)
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('rot="1800000"')
    expect(slideXml).toContain('l="10000"')
    expect(slideXml).toContain('t="5000"')
    expect(slideXml.indexOf('原有图')).toBeLessThan(slideXml.indexOf('图片页'))
  })

  it('支持插入图片、随页复制图片、删除原有图片并写回编辑稿', async () => {
    const bytes = await makeImagePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="插图验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-image-1-0')
    fireEvent.click(screen.getByTestId('pptx-edit-add-image'))
    fireEvent.change(screen.getByTestId('pptx-edit-image-input'), {
      target: { files: [pngFile(PNG_B_BASE64, '新图.png')] },
    })
    await screen.findByTestId('pptx-edit-image-1-1000')
    expect(screen.getByText('图片 1')).toBeTruthy()

    fireEvent.change(screen.getByTestId('pptx-edit-image-geometry-x-1-1000'), {
      target: { value: '10' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-duplicate-slide'))
    expect(screen.getByTestId('pptx-edit-image-2-1000')).toBeTruthy()
    fireEvent.click(screen.getByTestId('pptx-edit-slide-1'))
    fireEvent.click(screen.getByTestId('pptx-edit-image-delete-1-0'))
    expect(screen.queryByTestId('pptx-edit-image-1-0')).toBeNull()

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]?.name).toBe('插图验证-编辑稿.pptx')

    const buffer = await saved[0]!.blob.arrayBuffer()
    const deck = await parsePptxVisual(buffer)
    expect(deck.slides).toHaveLength(2)
    const firstImages = deck.slides[0]?.shapes.filter((shape) => shape.kind === 'image') ?? []
    expect(firstImages).toHaveLength(1)
    expect(firstImages[0]?.kind === 'image' && firstImages[0].src).toBe(PNG_B_URL)
    expect(firstImages[0]?.kind === 'image' ? firstImages[0].x : null).toBeCloseTo(0.1, 3)
    const secondImages = deck.slides[1]?.shapes.filter((shape) => shape.kind === 'image') ?? []
    expect(secondImages).toHaveLength(2)
    expect(secondImages.map((shape) => (shape.kind === 'image' ? shape.src : ''))).toEqual([
      PNG_A_URL,
      PNG_B_URL,
    ])
    const zip = await JSZip.loadAsync(buffer)
    const ct = await zip.file('[Content_Types].xml')!.async('string')
    expect(ct.match(/Extension="png"/g)).toHaveLength(1)
    const firstSlide = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(firstSlide).not.toContain('原有图')
  })

  it('支持插入形状、调整类型填充边框旋转与位置，并随页复制和保存', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="形状验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-2')
    fireEvent.click(screen.getByTestId('pptx-edit-add-shape'))
    await screen.findByTestId('pptx-edit-shape-1-1000')
    expect(screen.getByText('形状 1')).toBeTruthy()

    fireEvent.change(screen.getByTestId('pptx-edit-shape-preset-1-1000'), {
      target: { value: 'line' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-shape-line-head-1-1000'), {
      target: { value: 'arrow' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-shape-line-tail-1-1000'), {
      target: { value: 'dot' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-shape-preset-1-1000'), {
      target: { value: 'rightArrow' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-shape-fill-1-1000'), {
      target: { value: '#F59E0B' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-shape-gradient-1-1000'), {
      target: { value: 'ocean' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-shape-line-1-1000'), {
      target: { value: '#DC2626' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-shape-width-1-1000'), {
      target: { value: '4' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-shape-dash-1-1000'), {
      target: { value: 'dashDot' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-shape-shadow-1-1000'), {
      target: { value: 'outer' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-shape-rotation-1-1000'), {
      target: { value: '25' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-shape-flip-h-1-1000'))
    fireEvent.click(screen.getByTestId('pptx-edit-shape-flip-v-1-1000'))
    fireEvent.change(screen.getByTestId('pptx-edit-shape-geometry-x-1-1000'), {
      target: { value: '15' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-shape-geometry-y-1-1000'), {
      target: { value: '20' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-shape-geometry-w-1-1000'), {
      target: { value: '30' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-shape-geometry-h-1-1000'), {
      target: { value: '18' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-shape-link-1-1000'), {
      target: { value: 'https://example.com/demo' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-duplicate-slide'))
    expect(screen.getByTestId('pptx-edit-shape-2-1000')).toBeTruthy()

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]?.name).toBe('形状验证-编辑稿.pptx')

    const buffer = await saved[0]!.blob.arrayBuffer()
    const deck = await parsePptxVisual(buffer)
    expect(deck.slides).toHaveLength(3)
    for (const slide of deck.slides.slice(0, 2)) {
      const shapes = slide.shapes.filter((shape) => shape.kind === 'shape')
      expect(shapes).toHaveLength(1)
      const shape = shapes[0]
      expect(shape?.kind).toBe('shape')
      if (shape?.kind !== 'shape') return
      expect(shape.name).toBe('形状 1')
      expect(shape.preset).toBe('rightArrow')
      expect(shape.fill).toContain('linear-gradient(')
      expect(shape.fillGradient).toEqual({ from: '#38BDF8', to: '#1D4ED8', angle: 0 })
      expect(shape.line?.toLowerCase()).toBe('#dc2626')
      expect(shape.lineWidth).toBe(4)
      expect(shape.lineDash).toBe('dashDot')
      expect(shape.lineHead).toBe('arrow')
      expect(shape.lineTail).toBe('dot')
      expect(shape.shadow).toBe(true)
      expect(shape.rotation).toBe(25)
      expect(shape.flipH).toBe(true)
      expect(shape.flipV).toBe(true)
      expect(shape.hyperlink).toBe('https://example.com/demo')
      expect(shape.x).toBeCloseTo(0.15, 3)
      expect(shape.y).toBeCloseTo(0.2, 3)
      expect(shape.w).toBeCloseTo(0.3, 3)
      expect(shape.h).toBeCloseTo(0.18, 3)
    }
  })

  it('支持复制粘贴形状样式并锁定形状与图片的宽高比', async () => {
    const bytes = await makeImagePptx()
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="形状样式验证.pptx"
        onClose={() => {}}
        onSaved={() => {}}
      />,
    )

    await screen.findByTestId('pptx-edit-slide-1')
    const imgW = screen.getByTestId('pptx-edit-image-geometry-w-1-0') as HTMLInputElement
    const imgH = screen.getByTestId('pptx-edit-image-geometry-h-1-0') as HTMLInputElement
    const beforeW = Number(imgW.value)
    const beforeH = Number(imgH.value)
    fireEvent.click(screen.getByTestId('pptx-edit-image-aspect-lock-1-0'))
    fireEvent.change(imgW, { target: { value: String(Math.round(beforeW / 2)) } })
    expect(Number(imgW.value)).toBe(Math.round(beforeW / 2))
    expect(Math.abs(Number(imgH.value) - beforeH / 2)).toBeLessThanOrEqual(2)

    fireEvent.click(screen.getByTestId('pptx-edit-add-shape'))
    fireEvent.click(screen.getByTestId('pptx-edit-add-shape'))
    await screen.findByTestId('pptx-edit-shape-1-1000')
    fireEvent.change(screen.getByTestId('pptx-edit-shape-fill-1-1000'), {
      target: { value: '#F59E0B' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-shape-line-1-1000'), {
      target: { value: '#DC2626' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-shape-copy-style-1-1000'))
    fireEvent.click(screen.getByTestId('pptx-edit-shape-paste-style-1-1001'))
    expect(
      (screen.getByTestId('pptx-edit-shape-fill-1-1001') as HTMLInputElement).value.toLowerCase(),
    ).toBe('#f59e0b')
    expect(
      (screen.getByTestId('pptx-edit-shape-line-1-1001') as HTMLInputElement).value.toLowerCase(),
    ).toBe('#dc2626')

    const shapeW = screen.getByTestId('pptx-edit-shape-geometry-w-1-1001') as HTMLInputElement
    const shapeH = screen.getByTestId('pptx-edit-shape-geometry-h-1-1001') as HTMLInputElement
    const initialW = Number(shapeW.value)
    const initialH = Number(shapeH.value)
    fireEvent.click(screen.getByTestId('pptx-edit-shape-aspect-lock-1-1001'))
    fireEvent.change(shapeW, { target: { value: String(Math.round(initialW / 2)) } })
    expect(Number(shapeW.value)).toBe(Math.round(initialW / 2))
    expect(Math.abs(Number(shapeH.value) - initialH / 2)).toBeLessThanOrEqual(2)
  })

  it('支持为文本框设置外部超链接并在复制幻灯片后保留', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="文本链接.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    const linkInput = await screen.findByTestId('pptx-edit-text-link-1-0')
    fireEvent.change(linkInput, { target: { value: 'https://example.com/text' } })
    fireEvent.click(screen.getByTestId('pptx-edit-duplicate-slide'))
    expect(screen.getByTestId('pptx-edit-text-link-2-0')).toBeTruthy()

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    expect(deck.slides).toHaveLength(3)
    for (const slide of deck.slides.slice(0, 2)) {
      expect(slide.shapes.find((shape) => shape.name === '标题 1')?.hyperlink).toBe(
        'https://example.com/text',
      )
    }
  })

  it('支持在编辑面板修改图表标题、分类与数值并保存写回', async () => {
    const bytes = await makeChartPptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="图表验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )

    await screen.findByTestId('pptx-edit-chart-1-0')
    fireEvent.change(screen.getByTestId('pptx-edit-chart-title-1-0'), {
      target: { value: '区域销量' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-chart-cat-1-0-0'), {
      target: { value: '华东' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-chart-series-name-1-0-0'), {
      target: { value: '实际销量' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-chart-value-1-0-0-1'), {
      target: { value: '365' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    const chart = deck.slides[0]?.shapes.find((shape) => shape.kind === 'chart')
    expect(chart?.kind).toBe('chart')
    if (chart?.kind === 'chart') {
      expect(chart.data.title).toBe('区域销量')
      expect(chart.data.categories).toEqual(['华东', '二季度'])
      expect(chart.data.series[0]?.name).toBe('实际销量')
      expect(chart.data.series[0]?.values).toEqual([100, 365])
    }
  })

  it('支持套用演示主题一键美化并写回背景色、标题样式与主题装饰条', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="美化验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )
    await screen.findByTestId('pptx-edit-slide-1')
    const toggle = screen.getByTestId('pptx-beautify-toggle') as HTMLButtonElement
    await waitFor(() => expect(toggle.disabled).toBe(false))
    fireEvent.click(toggle)
    expect(screen.getByTestId('pptx-beautify-panel')).toBeTruthy()
    fireEvent.click(screen.getByTestId('pptx-beautify-theme-fresh'))
    fireEvent.click(screen.getByTestId('pptx-beautify-apply'))

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    expect(deck.slides[0]?.backgroundOverride).toBe('#F0FDFA')
    const title = deck.slides[0]?.shapes.find((shape) => shape.kind === 'text')
    expect(title?.kind).toBe('text')
    if (title?.kind === 'text') {
      expect(title.paragraphs[0]?.runs[0]).toMatchObject({
        text: '第一页标题',
        color: '#0F766E',
        bold: true,
      })
      expect(title.paragraphs[0]?.runs[0]?.sizePt).toBeGreaterThanOrEqual(28)
    }
    expect(deck.slides[0]?.shapes.some((shape) => shape.name === '主题装饰条')).toBe(true)
  })

  it('支持按主题插入演示模板页并写回标题、正文与主题背景', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="模板验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )
    await screen.findByTestId('pptx-edit-slide-1')
    const toggle = screen.getByTestId('pptx-beautify-toggle') as HTMLButtonElement
    await waitFor(() => expect(toggle.disabled).toBe(false))
    fireEvent.click(toggle)
    fireEvent.click(screen.getByTestId('pptx-beautify-theme-warm'))
    fireEvent.click(screen.getByTestId('pptx-template-points'))
    expect(screen.getAllByTestId(/^pptx-edit-slide-\d+$/)).toHaveLength(3)

    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    expect(deck.slides).toHaveLength(3)
    const slide = deck.slides[1]
    expect(slide?.backgroundOverride).toBe('#FFFBEB')
    const texts = (slide?.shapes ?? []).filter((shape) => shape.kind === 'text')
    expect(texts[0]?.kind === 'text' && texts[0].paragraphs[0]?.runs[0]?.text).toBe('核心要点')
    expect(texts[1]?.kind === 'text' && texts[1].paragraphs[0]?.runs[0]?.text).toBe('• 要点一')
    expect(slide?.shapes.some((shape) => shape.name === '主题装饰条')).toBe(true)
  })

  it('支持复制文本框：副本带偏移且保留文案与样式，保存写回新增文本框', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="复制文本框.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )
    await screen.findByTestId('pptx-edit-slide-1')
    fireEvent.click(screen.getByTestId('pptx-edit-add-textbox'))
    fireEvent.change(screen.getByTestId('pptx-edit-textarea-1-1000'), {
      target: { value: '复制源文本' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-duplicate-block-1-1000'))
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    const slide = deck.slides[0]!
    const copies = slide.shapes.filter(
      (shape) => shape.kind === 'text' && shape.paragraphs[0]?.runs[0]?.text === '复制源文本',
    )
    expect(copies).toHaveLength(2)
    const original = copies[0]!
    const copy = copies[1]!
    expect(copy.x).toBeGreaterThan(original.x)
    expect(copy.y).toBeGreaterThan(original.y)
    expect(copy.w).toBe(original.w)
    expect(copy.name ?? '').toContain('副本')
  })

  it('支持复制形状：副本保留样式并自动偏移，保存写回新增形状', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="复制形状.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )
    await screen.findByTestId('pptx-edit-slide-1')
    fireEvent.click(screen.getByTestId('pptx-edit-add-shape'))
    await screen.findByTestId('pptx-edit-shape-1-1000')
    fireEvent.change(screen.getByTestId('pptx-edit-shape-fill-1-1000'), {
      target: { value: '#F59E0B' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-shape-duplicate-1-1000'))
    await screen.findByTestId('pptx-edit-shape-1-1001')
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    const shapes = deck.slides[0]!.shapes.filter((shape) => shape.kind === 'shape')
    expect(shapes).toHaveLength(2)
    expect(shapes[1]!.x).toBeGreaterThan(shapes[0]!.x)
    expect(shapes[1]!.y).toBeGreaterThan(shapes[0]!.y)
    expect((shapes[1]!.name ?? '').includes('副本')).toBe(true)
  })

  it('支持复制表格：副本保留表格结构与单元格文本并写回', async () => {
    const bytes = await makeTablePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="复制表格.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )
    await screen.findByTestId('pptx-edit-table-1-0')
    fireEvent.click(screen.getByTestId('pptx-edit-table-duplicate-1-0'))
    await screen.findByTestId('pptx-edit-table-1-1000')
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const deck = await parsePptxVisual(await saved[0]!.blob.arrayBuffer())
    const tables = deck.slides[0]!.shapes.filter((shape) => shape.kind === 'table')
    expect(tables).toHaveLength(2)
    expect((tables[1]!.name ?? '').includes('副本')).toBe(true)
  })

  it('Ctrl+F 聚焦查找框、Esc 退出查找输入', async () => {
    const bytes = await makePptx()
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="查找验证.pptx"
        onClose={() => {}}
      />,
    )
    const panel = await screen.findByTestId('pptx-edit-panel')
    await screen.findByTestId('pptx-edit-slide-1')
    fireEvent.keyDown(panel, { key: 'f', ctrlKey: true })
    const input = screen.getByTestId('pptx-edit-find-input')
    await waitFor(() => expect(document.activeElement).toBe(input))
    fireEvent.keyDown(input, { key: 'Escape' })
    await waitFor(() => expect(document.activeElement).not.toBe(input))
  })

  it('支持切换当前幻灯片使用的版式并写回演示文稿', async () => {
    const bytes = await makeLayoutPptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="版式验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )
    await screen.findByTestId('pptx-edit-slide-layout-card')
    const select = screen.getByLabelText('幻灯片版式') as HTMLSelectElement
    await waitFor(() => expect(select.disabled).toBe(false))
    const target = Array.from(select.options)
      .map((item) => item.value)
      .find((value) => value.endsWith('slideLayout2.xml'))
    expect(target).toBeTruthy()
    fireEvent.change(select, { target: { value: target! } })
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const outZip = await JSZip.loadAsync(await saved[0]!.blob.arrayBuffer())
    const rels = await outZip.file('ppt/slides/_rels/slide1.xml.rels')!.async('string')
    expect(rels).toContain('slideLayout2.xml')
  })


  it('支持选择多个基础形状组合并写回演示文稿，重新打开后可取消组合', async () => {
    const bytes = await makeShapeGroupPptx()
    const saved: { blob: Blob; name: string }[] = []
    const first = render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="形状组合验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )
    const toggle0 = await screen.findByTestId('pptx-edit-shape-group-toggle-1-0')
    const toggle1 = screen.getByTestId('pptx-edit-shape-group-toggle-1-1')
    fireEvent.click(toggle0)
    fireEvent.click(toggle1)
    fireEvent.click(await screen.findByTestId('pptx-edit-shape-group-apply'))
    expect(screen.getByTestId('pptx-edit-shape-group-undo')).toBeTruthy()
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const groupedZip = await JSZip.loadAsync(await saved[0]!.blob.arrayBuffer())
    const groupedXml = await groupedZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(groupedXml).toContain('<p:grpSp>')
    first.unmount()

    const savedBytes = await saved[0]!.blob.arrayBuffer()
    render(
      <PptxEditPanel
        file={
          new Blob([savedBytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="形状组合验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )
    fireEvent.click(await screen.findByTestId('pptx-edit-shape-ungroup-1-0'))
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(2))
    const ungroupedZip = await JSZip.loadAsync(await saved[1]!.blob.arrayBuffer())
    const ungroupedXml = await ungroupedZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(ungroupedXml).not.toContain('<p:grpSp>')
  })


  it('支持对同页多个形状左对齐并写回演示文稿', async () => {
    const bytes = await makeShapeGroupPptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="形状对齐验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )
    await screen.findByTestId('pptx-edit-shapes-1')
    fireEvent.click(screen.getByTestId('pptx-edit-align-left'))
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const zip = await JSZip.loadAsync(await saved[0]!.blob.arrayBuffer())
    const xml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    const offsets = [...xml.matchAll(/<a:off x="(\d+)" y="(\d+)"\/>/g)].map((match) => match[1])
    expect(offsets.length).toBeGreaterThanOrEqual(2)
    expect(offsets[0]).toBe(offsets[1])
  })


  it('版式卡片展示母版主题字体、配色色块与效果样式', async () => {
    const bytes = await makeThemeLayoutPptx()
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="主题展示验证.pptx"
        onClose={() => {}}
      />,
    )
    await screen.findByTestId('pptx-edit-slide-layout-card')
    expect(
      await screen.findByText('母版主题字体：标题 HarmonyOS Sans SC，正文 Microsoft YaHei'),
    ).toBeTruthy()
    expect(screen.getByLabelText('accent1 #2563EB')).toBeTruthy()
    expect(screen.getByText('母版主题效果：外阴影、发光')).toBeTruthy()
  })


  it('切换幻灯片版式后可撤销与重做，版式下拉随历史恢复', async () => {
    const bytes = await makeLayoutPptx()
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="版式撤销验证.pptx"
        onClose={() => {}}
      />,
    )
    await screen.findByTestId('pptx-edit-slide-layout-card')
    const select = screen.getByLabelText('幻灯片版式') as HTMLSelectElement
    await waitFor(() => expect(select.disabled).toBe(false))
    const target = Array.from(select.options)
      .map((item) => item.value)
      .find((value) => value.endsWith('slideLayout2.xml'))!
    fireEvent.change(select, { target: { value: target } })
    await waitFor(() =>
      expect((screen.getByLabelText('幻灯片版式') as HTMLSelectElement).value).toBe(target),
    )
    fireEvent.click(screen.getByTestId('pptx-edit-undo'))
    await waitFor(() =>
      expect((screen.getByLabelText('幻灯片版式') as HTMLSelectElement).value).toBe(
        'ppt/slideLayouts/slideLayout1.xml',
      ),
    )
    fireEvent.click(screen.getByTestId('pptx-edit-redo'))
    await waitFor(() =>
      expect((screen.getByLabelText('幻灯片版式') as HTMLSelectElement).value).toBe(target),
    )
  })


  it('复制出来的幻灯片可另选版式，保存后副本版式与原件不同', async () => {
    const bytes = await makeLayoutPptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="复制页版式验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )
    await screen.findByTestId('pptx-edit-slide-2')
    fireEvent.click(screen.getByTestId('pptx-edit-slide-2'))
    fireEvent.click(screen.getByTestId('pptx-edit-duplicate-slide'))
    expect(screen.getByTestId('pptx-edit-slide-3')).toBeTruthy()
    fireEvent.click(screen.getByTestId('pptx-edit-slide-3'))
    const select = (await screen.findByLabelText('幻灯片版式')) as HTMLSelectElement
    await waitFor(() => expect(select.disabled).toBe(false))
    const target = Array.from(select.options)
      .map((item) => item.value)
      .find((value) => value.endsWith('slideLayout2.xml'))!
    fireEvent.change(select, { target: { value: target } })
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const zip = await JSZip.loadAsync(await saved[0]!.blob.arrayBuffer())
    const relsFiles = Object.keys(zip.files).filter((name) =>
      /^ppt\/slides\/_rels\/slide\d+\.xml\.rels$/.test(name),
    )
    let switched = 0
    for (const file of relsFiles) {
      const xml = await zip.file(file)!.async('string')
      if (xml.includes('slideLayout2.xml')) switched += 1
    }
    expect(switched).toBe(1)
  })


  it('新建空白页可另选版式，保存后新页版式与原来默认版式不同', async () => {
    const bytes = await makeLayoutPptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="空白页版式验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )
    await screen.findByTestId('pptx-edit-slide-2')
    fireEvent.click(screen.getByTestId('pptx-edit-add-slide'))
    expect(screen.getByTestId('pptx-edit-slide-3')).toBeTruthy()
    const select = (await screen.findByLabelText('幻灯片版式')) as HTMLSelectElement
    await waitFor(() => expect(select.disabled).toBe(false))
    const target = Array.from(select.options)
      .map((item) => item.value)
      .find((value) => value.endsWith('slideLayout2.xml'))!
    fireEvent.change(select, { target: { value: target } })
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const zip = await JSZip.loadAsync(await saved[0]!.blob.arrayBuffer())
    const relsFiles = Object.keys(zip.files).filter((name) =>
      /^ppt\/slides\/_rels\/slide\d+\.xml\.rels$/.test(name),
    )
    let switched = 0
    for (const file of relsFiles) {
      const xml = await zip.file(file)!.async('string')
      if (xml.includes('slideLayout2.xml')) switched += 1
    }
    expect(switched).toBe(1)
  })


  it('写回保真基线：仅改文字时母版主题与版式部件保持原样', async () => {
    const bytes = await makeThemeLayoutPptx()
    const originalZip = await JSZip.loadAsync(bytes.slice(0))
    const preservedParts = [
      'ppt/theme/theme1.xml',
      'ppt/slideMasters/slideMaster1.xml',
      'ppt/slideMasters/_rels/slideMaster1.xml.rels',
      'ppt/slideLayouts/slideLayout1.xml',
      'ppt/slideLayouts/slideLayout2.xml',
      'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    ]
    const before: Record<string, string> = {}
    for (const part of preservedParts) {
      before[part] = await originalZip.file(part)!.async('string')
    }
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="写回保真验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )
    const titleInput = (await screen.findByTestId('pptx-edit-textarea-1-0')) as HTMLTextAreaElement
    fireEvent.change(titleInput, { target: { value: '保真验证标题' } })
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const outZip = await JSZip.loadAsync(await saved[0]!.blob.arrayBuffer())
    const slide1Xml = await outZip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slide1Xml).toContain('保真验证标题')
    for (const part of preservedParts) {
      expect(await outZip.file(part)!.async('string'), part).toBe(before[part])
    }
  })


  it('可为原有幻灯片添加对象动画并在保存时写回时间轴', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="动画验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )
    await screen.findByTestId('pptx-edit-animation-card-1')
    fireEvent.click(screen.getByTestId('pptx-edit-animation-add'))
    expect(await screen.findByTestId('pptx-edit-animation-row-0')).toBeTruthy()
    fireEvent.change(screen.getByTestId('pptx-edit-animation-effect-0'), {
      target: { value: 'zoom' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-animation-trigger-0'), {
      target: { value: 'afterPrevious' },
    })
    fireEvent.change(screen.getByTestId('pptx-edit-animation-duration-0'), {
      target: { value: '1200' },
    })
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const zip = await JSZip.loadAsync(await saved[0]!.blob.arrayBuffer())
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('<p:timing')
    expect(slideXml).toContain('1200')
  })


  it('文本框自动适配可选溢出时缩小字号并写回 normAutofit', async () => {
    const bytes = await makePptx()
    const saved: { blob: Blob; name: string }[] = []
    render(
      <PptxEditPanel
        file={
          new Blob([bytes], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          })
        }
        name="自动适配验证.pptx"
        onClose={() => {}}
        onSaved={(blob, name) => {
          saved.push({ blob, name })
        }}
      />,
    )
    const select = (await screen.findByTestId('pptx-edit-autofit-1-0')) as HTMLSelectElement
    fireEvent.change(select, { target: { value: 'shrink' } })
    fireEvent.click(screen.getByTestId('pptx-edit-save'))
    await waitFor(() => expect(saved).toHaveLength(1))
    const zip = await JSZip.loadAsync(await saved[0]!.blob.arrayBuffer())
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string')
    expect(slideXml).toContain('<a:normAutofit')
    expect(slideXml).not.toContain('<a:spAutoFit')
  })

})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

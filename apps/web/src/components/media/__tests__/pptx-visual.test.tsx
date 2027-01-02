// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import JSZip from 'jszip'
import { afterEach, describe, expect, it, vi } from 'vitest'

const downloadBlobMock = vi.fn()
vi.mock('@/lib/download', () => ({
  downloadBlob: (...args: unknown[]) => downloadBlobMock(...args),
}))
const html2canvasMock = vi.fn()
vi.mock('html2canvas', () => ({
  default: (...args: unknown[]) => html2canvasMock(...args),
}))
vi.mock('next-intl', async () => {
  const mod = await import('@ihui/i18n/messages/web/zh-CN.json')
  const data = (mod.default ?? mod) as Record<string, unknown>
  const lookup = (ns: string, key: string): string => {
    let cur: unknown = data
    for (const part of `${ns}.${key}`.split('.')) {
      if (cur && typeof cur === 'object' && part in cur)
        cur = (cur as Record<string, unknown>)[part]
      else return `${ns}.${key}`
    }
    return typeof cur === 'string' ? cur : `${ns}.${key}`
  }
  return {
    useTranslations: (ns: string) => (key: string, values?: Record<string, unknown>) => {
      const tpl = lookup(ns, key)
      return values
        ? tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`))
        : tpl
    },
    useLocale: () => 'zh-CN',
  }
})

import {
  ADD_TEXT_REFERENCE_EVENT,
  type AnchorReferenceDetail,
} from '@/components/chat/annotation-anchor'
import { PptxPreview } from '../pptx-visual'
import { parsePptxVisual } from '../pptx-visual-parser'

const NS =
  'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" ' +
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'

function shapeXml(options: {
  readonly name: string
  readonly id?: number
  readonly type?: string
  readonly x: number
  readonly y: number
  readonly cx: number
  readonly cy: number
  readonly text: string
  readonly size?: number
  readonly fill?: string
  readonly color?: string
  readonly scheme?: string
  readonly gradient?: boolean
  readonly rot?: number
}): string {
  const ph = options.type ? `<p:nvPr><p:ph type="${options.type}"/></p:nvPr>` : ''
  const rot = options.rot !== undefined ? ` rot="${options.rot}"` : ''
  const fill = options.gradient
    ? `<a:gradFill><a:gsLst><a:gs pos="0"><a:srgbClr val="FF0000"/></a:gs><a:gs pos="100000"><a:srgbClr val="0000FF"/></a:gs></a:gsLst><a:lin ang="0"/></a:gradFill>`
    : options.fill
      ? `<a:solidFill><a:srgbClr val="${options.fill}"/></a:solidFill>`
      : ''
  const color = options.color
    ? `<a:solidFill><a:srgbClr val="${options.color}"/></a:solidFill>`
    : options.scheme
      ? `<a:solidFill><a:schemeClr val="${options.scheme}"/></a:solidFill>`
      : ''
  return `<p:sp>
    <p:nvSpPr><p:cNvPr id="${options.id ?? 2}" name="${options.name}"/><p:cNvSpPr/>${ph}</p:nvSpPr>
    <p:spPr><a:xfrm${rot}><a:off x="${options.x}" y="${options.y}"/><a:ext cx="${options.cx}" cy="${options.cy}"/></a:xfrm>${fill}</p:spPr>
    <p:txBody><a:bodyPr anchor="ctr"/><a:lstStyle/>
      <a:p><a:pPr algn="ctr"/><a:r><a:rPr sz="${options.size ?? 1800}" b="1">${color}</a:rPr><a:t>${options.text}</a:t></a:r></a:p>
    </p:txBody>
  </p:sp>`
}

async function makePptx(
  options: {
    readonly gradient?: boolean
    readonly hideSlide1?: boolean
    readonly slide2Transition?: string
    readonly firstSlideNotes?: string
  } = {},
): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0"?><p:presentation ${NS}>
      <p:sldIdLst><p:sldId id="256" r:id="rId1"/><p:sldId id="257" r:id="rId2"/></p:sldIdLst>
      <p:sldSz cx="12192000" cy="6858000"/>
    </p:presentation>`,
  )
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/>
      <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
    </Relationships>`,
  )
  zip.file(
    'ppt/slides/slide1.xml',
    `<?xml version="1.0"?><p:sld ${NS}${options.hideSlide1 ? ' show="0"' : ''}><p:cSld>
      <p:bg><p:bgPr><a:blipFill><a:blip r:embed="rIdBg"/></a:blipFill></p:bgPr></p:bg>
      <p:spTree>${shapeXml({
        name: '标题 1',
        type: 'title',
        x: 914400,
        y: 457200,
        cx: 7315200,
        cy: 914400,
        text: '视觉标题',
        size: 4000,
        fill: '1F4E79',
        gradient: options.gradient,
        scheme: 'accent1',
        rot: 2700000,
      })}</p:spTree>
    </p:cSld></p:sld>`,
  )
  zip.file(
    'ppt/slides/_rels/slide1.xml.rels',
    `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rIdBg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/bg.png"/>
    </Relationships>`,
  )
  zip.file(
    'ppt/media/bg.png',
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    { base64: true },
  )
  zip.file(
    'ppt/theme/theme1.xml',
    `<?xml version="1.0"?><a:theme ${NS}><a:themeElements><a:clrScheme name="测试主题">
      <a:dk1><a:srgbClr val="111827"/></a:dk1>
      <a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="374151"/></a:dk2>
      <a:lt2><a:srgbClr val="F3F4F6"/></a:lt2>
      <a:accent1><a:srgbClr val="FF0000"/></a:accent1>
      <a:accent2><a:srgbClr val="00AA00"/></a:accent2>
      <a:accent3><a:srgbClr val="0000AA"/></a:accent3>
      <a:accent4><a:srgbClr val="AAAA00"/></a:accent4>
      <a:accent5><a:srgbClr val="AA00AA"/></a:accent5>
      <a:accent6><a:srgbClr val="00AAAA"/></a:accent6>
      <a:hlink><a:srgbClr val="0000FF"/></a:hlink>
      <a:folHlink><a:srgbClr val="800080"/></a:folHlink>
    </a:clrScheme></a:themeElements></a:theme>`,
  )
  zip.file(
    'ppt/slides/slide2.xml',
    `<?xml version="1.0"?><p:sld ${NS}><p:cSld><p:spTree>${shapeXml({
      name: '正文 1',
      type: 'body',
      x: 914400,
      y: 2286000,
      cx: 10058400,
      cy: 2746388,
      text: '第二页正文',
      size: 2000,
    })}</p:spTree></p:cSld>${options.slide2Transition ?? ''}</p:sld>`,
  )
  if (options.firstSlideNotes) {
    zip.file(
      'ppt/slides/_rels/slide2.xml.rels',
      `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
        <Relationship Id="rIdNotes" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide1.xml"/>
      </Relationships>`,
    )
    zip.file(
      'ppt/notesSlides/notesSlide1.xml',
      `<?xml version="1.0"?><p:notes ${NS}><p:cSld><p:spTree><p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Notes"/><p:cNvSpPr/><p:nvPr><p:ph type="body"/></p:nvPr></p:nvSpPr>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${options.firstSlideNotes}</a:t></a:r></a:p></p:txBody>
      </p:sp></p:spTree></p:cSld></p:notes>`,
    )
  }
  return zip.generateAsync({ type: 'arraybuffer' })
}

async function makeSmartArtPptx(): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0"?><p:presentation ${NS}>
      <p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst>
      <p:sldSz cx="12192000" cy="6858000"/>
    </p:presentation>`,
  )
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
    </Relationships>`,
  )
  zip.file(
    'ppt/slides/slide1.xml',
    `<?xml version="1.0"?><p:sld ${NS} xmlns:dgm="http://schemas.openxmlformats.org/drawingml/2006/diagram"><p:cSld><p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      <p:graphicFrame>
        <p:nvGraphicFramePr><p:cNvPr id="4" name="SmartArt 1"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>
        <p:xfrm><a:off x="914400" y="914400"/><a:ext cx="7315200" cy="4572000"/></p:xfrm>
        <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/diagram">
          <dgm:relIds r:dm="rId2" r:lo="rId3" r:qs="rId4" r:cs="rId5"/>
        </a:graphicData></a:graphic>
      </p:graphicFrame>
    </p:spTree></p:cSld></p:sld>`,
  )
  zip.file(
    'ppt/slides/_rels/slide1.xml.rels',
    `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/diagramData" Target="../diagrams/data1.xml"/>
    </Relationships>`,
  )
  zip.file(
    'ppt/diagrams/data1.xml',
    `<?xml version="1.0"?><dgm:dataModel xmlns:dgm="http://schemas.openxmlformats.org/drawingml/2006/diagram" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><dgm:ptLst>
      <dgm:pt modelId="1" type="node"><dgm:t><a:p><a:r><a:t>发现问题</a:t></a:r></a:p></dgm:t></dgm:pt>
      <dgm:pt modelId="2" type="parTrans"><dgm:t><a:p><a:r><a:t>忽略文本</a:t></a:r></a:p></dgm:t></dgm:pt>
      <dgm:pt modelId="3" type="node"><dgm:t><a:p><a:r><a:t>分析原因</a:t></a:r></a:p></dgm:t></dgm:pt>
      <dgm:pt modelId="4" type="node"><dgm:t><a:p><a:r><a:t>验证方案</a:t></a:r></a:p></dgm:t></dgm:pt>
    </dgm:ptLst></dgm:dataModel>`,
  )
  return zip.generateAsync({ type: 'arraybuffer' })
}

async function makeMasterThemePptx(): Promise<ArrayBuffer> {
  const zip = new JSZip()
  const decorative = (id: number, name: string, fill: string) =>
    `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="914400" cy="914400"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${fill}"/></a:solidFill></p:spPr></p:sp>`
  const placeholder = (id: number, text: string) =>
    `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="占位符 ${id}"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp>`
  const tree = (inner: string) =>
    `<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${inner}</p:spTree>`
  const theme = (accent: string) =>
    `<?xml version="1.0"?><a:theme ${NS}><a:themeElements><a:clrScheme name="主题"><a:dk1><a:srgbClr val="111827"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="374151"/></a:dk2><a:lt2><a:srgbClr val="F3F4F6"/></a:lt2><a:accent1><a:srgbClr val="${accent}"/></a:accent1><a:accent2><a:srgbClr val="DC2626"/></a:accent2><a:accent3><a:srgbClr val="16A34A"/></a:accent3><a:accent4><a:srgbClr val="F59E0B"/></a:accent4><a:accent5><a:srgbClr val="7C3AED"/></a:accent5><a:accent6><a:srgbClr val="0891B2"/></a:accent6><a:hlink><a:srgbClr val="2563EB"/></a:hlink><a:folHlink><a:srgbClr val="7C3AED"/></a:folHlink></a:clrScheme><a:fontScheme name="主题字体"><a:majorFont><a:latin typeface="MajorLatin"/><a:ea typeface=""/><a:font script="Hans" typeface="MajorCJK"/></a:majorFont><a:minorFont><a:latin typeface="MinorLatin"/><a:ea typeface=""/><a:font script="Hans" typeface="MinorCJK"/></a:minorFont></a:fontScheme></a:themeElements></a:theme>`
  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0"?><p:presentation ${NS}>
      <p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst>
      <p:sldSz cx="12192000" cy="6858000"/>
    </p:presentation>`,
  )
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
    </Relationships>`,
  )
  zip.file(
    'ppt/slides/slide1.xml',
    `<?xml version="1.0"?><p:sld ${NS}><p:cSld>${tree(
      shapeXml({
        name: '页面文本框',
        x: 914400,
        y: 1828800,
        cx: 6096000,
        cy: 914400,
        text: '页面正文',
        scheme: 'accent1',
      }) +
        shapeXml({
          name: '页面标题',
          type: 'title',
          x: 914400,
          y: 457200,
          cx: 6096000,
          cy: 914400,
          text: '页面标题',
          scheme: 'accent1',
        }),
    )}</p:cSld></p:sld>`,
  )
  zip.file(
    'ppt/slides/_rels/slide1.xml.rels',
    `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
    </Relationships>`,
  )
  zip.file(
    'ppt/slideLayouts/slideLayout1.xml',
    `<?xml version="1.0"?><p:sldLayout ${NS}><p:cSld>${tree(
      `${decorative(2, '版式装饰', '123456')}${placeholder(3, '版式占位符提示')}`,
    )}</p:cSld></p:sldLayout>`,
  )
  zip.file(
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
    </Relationships>`,
  )
  zip.file(
    'ppt/slideMasters/slideMaster1.xml',
    `<?xml version="1.0"?><p:sldMaster ${NS}><p:cSld>${tree(
      `${decorative(4, '母版徽标', 'ABCDEF')}${placeholder(5, '母版占位符提示')}`,
    )}</p:cSld></p:sldMaster>`,
  )
  zip.file(
    'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme2.xml"/>
    </Relationships>`,
  )
  zip.file('ppt/theme/theme1.xml', theme('00FF00'))
  zip.file('ppt/theme/theme2.xml', theme('FF0000'))
  return zip.generateAsync({ type: 'arraybuffer' })
}

async function makeAnimatedPptx(): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0"?><p:presentation ${NS}>
      <p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst>
      <p:sldSz cx="12192000" cy="6858000"/>
    </p:presentation>`,
  )
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
    </Relationships>`,
  )
  const shapes = [
    shapeXml({
      id: 2,
      name: '第一项',
      x: 914400,
      y: 914400,
      cx: 6096000,
      cy: 914400,
      text: '第一项',
    }),
    shapeXml({
      id: 3,
      name: '第二项',
      x: 914400,
      y: 2011680,
      cx: 6096000,
      cy: 914400,
      text: '第二项',
    }),
    shapeXml({
      id: 4,
      name: '第三项',
      x: 914400,
      y: 3108960,
      cx: 6096000,
      cy: 914400,
      text: '第三项',
    }),
  ].join('')
  zip.file(
    'ppt/slides/slide1.xml',
    `<?xml version="1.0"?><p:sld ${NS}><p:cSld><p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      ${shapes}
    </p:spTree></p:cSld>
    <p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" nodeType="tmRoot"><p:childTnLst><p:seq>
      <p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>
        <p:par><p:cTn id="3" nodeType="clickEffect" presetClass="entr" presetID="10">
          <p:stCondLst><p:cond delay="0"/></p:stCondLst>
          <p:childTnLst><p:animEffect transition="in" filter="fade"><p:cBhvr>
            <p:cTn id="4" dur="600"/><p:tgtEl><p:spTgt spid="2"/></p:tgtEl>
          </p:cBhvr></p:animEffect></p:childTnLst>
        </p:cTn></p:par>
        <p:par><p:cTn id="5" nodeType="clickEffect" presetClass="entr" presetID="22">
          <p:stCondLst><p:cond delay="0"/></p:stCondLst>
          <p:childTnLst><p:animEffect transition="in" filter="wipe(left)"><p:cBhvr>
            <p:cTn id="6" dur="800"/><p:tgtEl><p:spTgt spid="3"/></p:tgtEl>
          </p:cBhvr></p:animEffect></p:childTnLst>
        </p:cTn></p:par>
        <p:par><p:cTn id="7" nodeType="withEffect" presetClass="entr" presetID="1">
          <p:stCondLst><p:cond delay="200"/></p:stCondLst>
          <p:childTnLst><p:set><p:cBhvr><p:cTn id="8" dur="1"/>
            <p:tgtEl><p:spTgt spid="4"/></p:tgtEl>
          </p:cBhvr></p:set></p:childTnLst>
        </p:cTn></p:par>
      </p:childTnLst></p:cTn>
    </p:seq></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>
  </p:sld>`,
  )
  zip.file(
    'ppt/slides/_rels/slide1.xml.rels',
    '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>',
  )
  return zip.generateAsync({ type: 'arraybuffer' })
}

/** PowerPoint 默认模板常见形态:正文占位符只写 idx、type 省略且无 xfrm。 */
async function makePptxIdxOnlyPlaceholder(): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0"?><p:presentation ${NS}>
      <p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst>
      <p:sldSz cx="12192000" cy="6858000"/>
    </p:presentation>`,
  )
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
    </Relationships>`,
  )
  zip.file(
    'ppt/slides/slide1.xml',
    `<?xml version="1.0"?><p:sld ${NS}><p:cSld><p:spTree>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Content Placeholder 2"/><p:cNvSpPr/><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr>
        <p:spPr/>
        <p:txBody><a:bodyPr/><a:lstStyle/>
          <a:p><a:r><a:t>正文占位符只写 idx 时也必须保留文字，不能被整页吞掉</a:t></a:r></a:p>
        </p:txBody>
      </p:sp>
    </p:spTree></p:cSld></p:sld>`,
  )
  return zip.generateAsync({ type: 'arraybuffer' })
}

afterEach(() => {
  cleanup()
  downloadBlobMock.mockReset()
  html2canvasMock.mockReset()
})

describe('parsePptxVisual', () => {
  it('正文占位符省略 type 且没有 xfrm 时仍解析出正文', async () => {
    const deck = await parsePptxVisual(await makePptxIdxOnlyPlaceholder())

    expect(deck.slides).toHaveLength(1)
    const body = deck.slides[0]?.shapes[0]
    if (!body || body.kind !== 'text') throw new Error('body shape must be text')
    expect(body.paragraphs[0]?.runs[0]?.text).toContain('正文占位符只写 idx')
    expect(body.w).toBeGreaterThan(0.5)
  })

  it('按 sldIdLst 关系顺序解析,还原位置/字号/填充', async () => {
    const deck = await parsePptxVisual(await makePptx())

    expect(deck.cx).toBe(12192000)
    expect(deck.cy).toBe(6858000)
    expect(deck.slides).toHaveLength(2)
    expect(deck.slides[0]?.shapes[0]?.kind).toBe('text')

    const first = deck.slides[0]?.shapes[0]
    if (!first || first.kind !== 'text') throw new Error('first shape must be text')
    expect(first.paragraphs[0]?.runs[0]?.text).toBe('第二页正文')
    expect(first.paragraphs[0]?.runs[0]?.sizePt).toBe(20)

    const second = deck.slides[1]?.shapes[0]
    if (!second || second.kind !== 'text') throw new Error('second shape must be text')
    expect(second.paragraphs[0]?.runs[0]?.text).toBe('视觉标题')
    expect(second.paragraphs[0]?.runs[0]?.sizePt).toBe(40)
    expect(second.fill).toBe('#1F4E79')
    expect(second.paragraphs[0]?.runs[0]?.color).toBe('#FF0000')
    expect(second.rotation).toBe(45)
    expect(second.x).toBeCloseTo(0.075, 3)
    expect(second.w).toBeCloseTo(0.6, 3)
    expect(deck.slides[1]?.backgroundImage).toContain('data:image/png;base64,')
  })

  it('把 gradFill 转成 CSS 渐变,而不是丢掉填充', async () => {
    const deck = await parsePptxVisual(await makePptx({ gradient: true }))
    const title = deck.slides[1]?.shapes[0]
    if (!title || title.kind !== 'text') throw new Error('title shape must be text')
    expect(title.fill).toContain('linear-gradient(')
    expect(title.fill).toContain('#FF0000')
    expect(title.fill).toContain('#0000FF')
  })

  it('渲染成幻灯片卡片,同时保留文字大纲入口', async () => {
    render(<PptxPreview data={await makePptx()} />)

    expect(await screen.findByTestId('pptx-visual-deck')).toBeTruthy()
    expect(screen.getByText('视觉标题')).toBeTruthy()
    expect(screen.getAllByTestId('pptx-visual-slide')).toHaveLength(2)
    const cards = screen.getAllByTestId('pptx-visual-slide')
    const bgCard = cards[1]?.firstElementChild as HTMLElement | null
    expect(bgCard?.style.backgroundImage).toContain('data:image/png;base64,')
    await waitFor(() => expect(screen.getByTestId('pptx-outline')).toBeTruthy())
    expect(screen.getByTestId('pptx-outline').textContent).toContain('第二页正文')
  })

  it('点击版式元素出 PPTX 批注采集卡,并派发 slide/element 结构化锚点', async () => {
    render(<PptxPreview data={await makePptx()} />)
    const hits = await screen.findAllByTestId('pptx-shape-hit')
    expect(hits.length).toBeGreaterThan(0)
    fireEvent.click(hits[0] as HTMLElement)

    const card = screen.getByTestId('pptx-anchor-capture')
    expect(card.querySelector('[data-anchor-kind="pptx"]')).toBeTruthy()

    const note = card.querySelector('[data-testid="annotation-anchor-note"]') as HTMLTextAreaElement
    fireEvent.change(note, { target: { value: '把正文换成结论' } })
    const received: AnchorReferenceDetail[] = []
    const listener = (e: Event): void => {
      received.push((e as CustomEvent<AnchorReferenceDetail>).detail)
    }
    window.addEventListener(ADD_TEXT_REFERENCE_EVENT, listener)
    fireEvent.click(card.querySelector('[data-action="add"]') as HTMLButtonElement)
    window.removeEventListener(ADD_TEXT_REFERENCE_EVENT, listener)

    expect(received).toHaveLength(1)
    expect(received[0]?.source).toBe('pptx-element')
    expect(received[0]?.anchor).toEqual({ kind: 'pptx', slide: 1, element: '正文 1' })
    expect(received[0]?.slide).toBe(1)
    expect(received[0]?.element).toBe('正文 1')
  })

  it('已有线程按 slide/element 落到 shape 上,pin 点击回传线程 id', async () => {
    const onSelect = vi.fn()
    render(
      <PptxPreview
        data={await makePptx()}
        annotationPins={[
          {
            id: 'pin-1',
            kind: 'pptx',
            label: '第 2 张 · 标题 1',
            body: '把标题改成年度合规总结',
            excerpt: null,
            status: 'open',
            slide: 2,
            element: '标题 1',
          },
        ]}
        onAnnotationSelect={onSelect}
      />,
    )

    const pin = await screen.findByTestId('pptx-annotation-pin')
    expect(pin.getAttribute('data-annotation-id')).toBe('pin-1')
    expect(pin.getAttribute('data-annotation-status')).toBe('open')
    expect(screen.getAllByTestId('pptx-annotation-shape')).toHaveLength(1)
    fireEvent.click(pin)
    expect(onSelect).toHaveBeenCalledWith('pin-1')
  })

  it('文档中心场景给每张幻灯片 AI 预审入口,聊天附件不出现', async () => {
    const data = await makePptx()
    render(<PptxPreview data={data} documentId="file:developer/demo.pptx" />)
    await screen.findByTestId('pptx-visual-deck')
    expect(screen.getAllByRole('button', { name: /AI 预审第/ })).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'AI 全文预审' })).toBeTruthy()

    cleanup()
    render(<PptxPreview data={data} />)
    await screen.findByTestId('pptx-visual-deck')
    expect(screen.queryByRole('button', { name: /AI 预审第/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'AI 全文预审' })).toBeNull()
  })

  it('解析并展示 SmartArt 结构图节点文本，忽略辅助节点', async () => {
    const deck = await parsePptxVisual(await makeSmartArtPptx())
    const diagram = deck.slides[0]?.shapes.find((shape) => shape.kind === 'diagram')
    expect(diagram).toMatchObject({
      kind: 'diagram',
      diagramPath: 'ppt/diagrams/data1.xml',
      items: ['发现问题', '分析原因', '验证方案'],
    })
    cleanup()
    render(<PptxPreview data={await makeSmartArtPptx()} />)
    await screen.findByTestId('pptx-visual-deck')
    const view = await screen.findByTestId('pptx-smartart-shape')
    expect(view.textContent).toContain('发现问题')
    expect(view.textContent).toContain('分析原因')
    expect(view.textContent).toContain('验证方案')
    expect(view.textContent).not.toContain('忽略文本')
  })

  it('渲染母版与版式装饰形状并采用母版主题色', async () => {
    const deck = await parsePptxVisual(await makeMasterThemePptx())
    const shapes = deck.slides[0]?.shapes ?? []
    const master = shapes.find((shape) => shape.kind === 'shape' && shape.fill === '#ABCDEF')
    const layout = shapes.find((shape) => shape.kind === 'shape' && shape.fill === '#123456')
    expect(master).toBeTruthy()
    expect(layout).toBeTruthy()
    expect(JSON.stringify(shapes)).not.toContain('占位符提示')
    const pageText = shapes.find(
      (shape) =>
        shape.kind === 'text' &&
        shape.paragraphs.some((paragraph) => paragraph.runs.some((run) => run.text === '页面正文')),
    )
    expect(pageText).toBeTruthy()
    if (pageText?.kind !== 'text') throw new Error('missing text shape')
    expect(pageText.paragraphs[0]?.runs[0]?.color).toBe('#FF0000')
    expect(pageText.paragraphs[0]?.runs[0]?.fontFamily).toBe('MinorCJK')
    const titleText = shapes.find(
      (shape) =>
        shape.kind === 'text' &&
        shape.paragraphs.some((paragraph) => paragraph.runs.some((run) => run.text === '页面标题')),
    )
    expect(titleText?.kind === 'text' ? titleText.paragraphs[0]?.runs[0]?.fontFamily : null).toBe(
      'MajorCJK',
    )
    const masterIndex = shapes.indexOf(master!)
    const layoutIndex = shapes.indexOf(layout!)
    const pageIndex = shapes.indexOf(pageText)
    expect(masterIndex).toBeLessThan(layoutIndex)
    expect(layoutIndex).toBeLessThan(pageIndex)
  })

  it('解析对象动画时间轴并按点击分组', async () => {
    const deck = await parsePptxVisual(await makeAnimatedPptx())
    const slide = deck.slides[0]
    expect(slide?.shapes.map((shape) => shape.shapeId)).toEqual(['2', '3', '4'])
    expect(slide?.animations).toEqual([
      {
        steps: [
          {
            trigger: 'click',
            effect: 'fade-in',
            shapeIndexes: [0],
            durationMs: 600,
            delayMs: 0,
          },
        ],
      },
      {
        steps: [
          {
            trigger: 'click',
            effect: 'wipe-in',
            shapeIndexes: [1],
            durationMs: 800,
            delayMs: 0,
          },
          {
            trigger: 'with',
            effect: 'appear',
            shapeIndexes: [2],
            durationMs: 1,
            delayMs: 200,
          },
        ],
      },
    ])
  })

  it('放映时按点击逐步播放入场动画并支持回退重置', async () => {
    render(<PptxPreview data={await makeAnimatedPptx()} />)
    await screen.findByTestId('pptx-visual-deck')
    fireEvent.click(screen.getByTestId('pptx-slideshow-start'))
    const stage = screen.getByTestId('pptx-slideshow-slide')
    expect(stage.getAttribute('data-animation-groups')).toBe('2')
    expect(stage.getAttribute('data-animation-shown')).toBe('0')
    const animatedShape = (text: string): HTMLElement | null =>
      within(stage).getByText(text).closest('[data-testid="pptx-animated-shape"]')
    expect(animatedShape('第一项')?.getAttribute('data-animation-phase')).toBe('pending')
    expect(animatedShape('第一项')?.style.opacity).toBe('0')
    expect(animatedShape('第三项')?.getAttribute('data-animation-phase')).toBe('pending')

    fireEvent.click(screen.getByTestId('pptx-slideshow-next'))
    expect(stage.getAttribute('data-animation-shown')).toBe('1')
    expect(animatedShape('第一项')?.getAttribute('data-animation-phase')).toBe('playing')
    expect(animatedShape('第一项')?.style.animation).toContain('pptx-anim-fade-in 600ms')
    expect(animatedShape('第二项')?.getAttribute('data-animation-phase')).toBe('pending')

    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(stage.getAttribute('data-animation-shown')).toBe('2')
    expect(animatedShape('第二项')?.style.animation).toContain('pptx-anim-wipe-in 800ms')
    expect(animatedShape('第三项')?.style.animation).toContain('pptx-anim-appear 1ms')
    expect(animatedShape('第三项')?.style.animation).toContain('200ms both')
    expect((screen.getByTestId('pptx-slideshow-next') as HTMLButtonElement).disabled).toBe(true)

    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(stage.getAttribute('data-animation-shown')).toBe('1')
    expect(animatedShape('第二项')?.getAttribute('data-animation-phase')).toBe('pending')

    fireEvent.click(screen.getByTestId('pptx-slideshow-exit'))
    fireEvent.click(screen.getByTestId('pptx-slideshow-start'))
    expect(screen.getByTestId('pptx-slideshow-slide').getAttribute('data-animation-shown')).toBe(
      '0',
    )
  })

  it('支持全屏幻灯片放映,方向键切页、按钮切页并可退出', async () => {
    render(<PptxPreview data={await makePptx()} />)
    await screen.findByTestId('pptx-visual-deck')
    fireEvent.click(screen.getByTestId('pptx-slideshow-start'))

    const overlay = screen.getByTestId('pptx-slideshow-overlay')
    expect(overlay).toBeTruthy()
    expect(screen.getByTestId('pptx-slideshow-counter').textContent).toBe('1 / 2')
    const stage = screen.getByTestId('pptx-slideshow-slide')
    expect(stage.textContent).toContain('第二页正文')

    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(screen.getByTestId('pptx-slideshow-counter').textContent).toBe('2 / 2')
    expect(stage.textContent).toContain('视觉标题')
    expect((screen.getByTestId('pptx-slideshow-next') as HTMLButtonElement).disabled).toBe(true)

    fireEvent.click(screen.getByTestId('pptx-slideshow-prev'))
    expect(screen.getByTestId('pptx-slideshow-counter').textContent).toBe('1 / 2')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByTestId('pptx-slideshow-overlay')).toBeNull()
  })

  it('放映时跳过隐藏页并应用切换动画', async () => {
    render(
      <PptxPreview
        data={await makePptx({
          hideSlide1: true,
          slide2Transition: '<p:transition spd="fast"><p:fade/></p:transition>',
        })}
      />,
    )
    await screen.findByTestId('pptx-visual-deck')
    fireEvent.click(screen.getByTestId('pptx-slideshow-start'))
    expect(screen.getByTestId('pptx-slideshow-counter').textContent).toBe('1 / 1')
    const stage = screen.getByTestId('pptx-slideshow-slide')
    expect(stage.textContent).toContain('第二页正文')
    expect(stage.getAttribute('data-transition')).toBe('fade')
    expect(screen.getByTestId('pptx-slideshow-animation').style.animation).toContain(
      'pptx-slide-fade 200ms',
    )
    expect((screen.getByTestId('pptx-slideshow-next') as HTMLButtonElement).disabled).toBe(true)
  })

  it('设置自动换片时间后放映会按设定秒数自动切到下一页', async () => {
    render(
      <PptxPreview
        data={await makePptx({
          slide2Transition: '<p:transition advTm="50"><p:cut/></p:transition>',
        })}
      />,
    )
    await screen.findByTestId('pptx-visual-deck')
    fireEvent.click(screen.getByTestId('pptx-slideshow-start'))
    expect(screen.getByTestId('pptx-slideshow-counter').textContent).toBe('1 / 2')
    await waitFor(
      () => expect(screen.getByTestId('pptx-slideshow-counter').textContent).toBe('2 / 2'),
      { timeout: 1500 },
    )
    expect(screen.getByTestId('pptx-slideshow-slide').textContent).toContain('视觉标题')
  })

  it('退出放映按钮可关闭放映层', async () => {
    render(<PptxPreview data={await makePptx()} />)
    await screen.findByTestId('pptx-visual-deck')
    fireEvent.click(screen.getByTestId('pptx-slideshow-start'))
    fireEvent.click(screen.getByTestId('pptx-slideshow-exit'))
    expect(screen.queryByTestId('pptx-slideshow-overlay')).toBeNull()
  })

  it('放映时可切换演讲者视图，显示当前页、下一页预览、备注与计时', async () => {
    render(<PptxPreview data={await makePptx({ firstSlideNotes: '第一页演讲备注' })} />)
    await screen.findByTestId('pptx-visual-deck')
    fireEvent.click(screen.getByTestId('pptx-slideshow-start'))
    fireEvent.click(screen.getByTestId('pptx-slideshow-presenter-toggle'))
    expect(screen.getByTestId('pptx-presenter-view')).toBeTruthy()
    expect(screen.getByTestId('pptx-presenter-counter').textContent).toContain('1 / 2')
    expect(screen.getByTestId('pptx-presenter-timer').textContent).toMatch(/00:0\d/)
    expect(screen.getByTestId('pptx-presenter-notes').textContent).toContain('第一页演讲备注')
    expect(screen.getByTestId('pptx-presenter-next').textContent).toContain('视觉标题')
    expect(screen.getByTestId('pptx-slideshow-slide').textContent).toContain('第二页正文')
    fireEvent.click(screen.getByTestId('pptx-slideshow-next'))
    expect(screen.getByTestId('pptx-presenter-counter').textContent).toContain('2 / 2')
    expect(screen.getByTestId('pptx-presenter-last')).toBeTruthy()
    expect(screen.getByTestId('pptx-presenter-notes').textContent).toContain('本页暂无演讲者备注')
    fireEvent.click(screen.getByTestId('pptx-slideshow-presenter-toggle'))
    expect(screen.queryByTestId('pptx-presenter-view')).toBeNull()
  })

  it('每页幻灯片可导出为 PNG 图片', async () => {
    html2canvasMock.mockResolvedValue({
      toBlob: (callback: (blob: Blob | null) => void) =>
        callback(new Blob(['png-bytes'], { type: 'image/png' })),
    })
    render(<PptxPreview data={await makePptx()} documentName="方案.pptx" />)
    await screen.findByTestId('pptx-visual-deck')
    const buttons = await screen.findAllByTestId('pptx-export-slide-image')
    expect(buttons).toHaveLength(2)
    fireEvent.click(buttons[1]!)
    await waitFor(() => expect(downloadBlobMock).toHaveBeenCalledTimes(1))
    expect(downloadBlobMock.mock.calls[0]![1]).toBe('方案-第2页.png')
    const blob = downloadBlobMock.mock.calls[0]![0] as Blob
    expect(blob.type).toBe('image/png')
    expect(html2canvasMock).toHaveBeenCalledTimes(1)
  })


  it('预览可一键导出全部幻灯片为 PDF', async () => {
    html2canvasMock.mockResolvedValue({
      width: 800,
      height: 600,
      toDataURL: () => 'data:image/jpeg;base64,/9j/4AAQ',
    })
    render(<PptxPreview data={await makePptx()} documentName="方案.pptx" />)
    await screen.findByTestId('pptx-visual-deck')
    fireEvent.click(screen.getByTestId('pptx-export-pdf'))
    await waitFor(() => expect(downloadBlobMock).toHaveBeenCalledTimes(1))
    expect(downloadBlobMock.mock.calls[0]![1]).toBe('方案.pdf')
    const blob = downloadBlobMock.mock.calls[0]![0] as Blob
    expect(blob.type).toBe('application/pdf')
    const bytes = new Uint8Array(await blob.arrayBuffer())
    const text = new TextDecoder('latin1').decode(bytes)
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text).toContain('/Count 2')
    expect(html2canvasMock).toHaveBeenCalledTimes(2)
  })


  it('预览可一键导出全部幻灯片图片打包为 ZIP', async () => {
    html2canvasMock.mockResolvedValue({
      width: 800,
      height: 600,
      toBlob: (callback: (blob: Blob | null) => void) =>
        callback(new Blob(['png-bytes'], { type: 'image/png' })),
    })
    render(<PptxPreview data={await makePptx()} documentName="方案.pptx" />)
    await screen.findByTestId('pptx-visual-deck')
    await screen.findAllByTestId('pptx-export-slide-image')
    fireEvent.click(screen.getByTestId('pptx-export-all-images'))
    await waitFor(() => expect(downloadBlobMock).toHaveBeenCalledTimes(1))
    expect(downloadBlobMock.mock.calls[0]![1]).toBe('方案-全部图片.zip')
    const blob = downloadBlobMock.mock.calls[0]![0] as Blob
    const zip = await JSZip.loadAsync(await blob.arrayBuffer())
    const names = Object.keys(zip.files).filter((name) => name.endsWith('.png'))
    expect(names.sort()).toEqual(['第1页.png', '第2页.png'])
    expect(html2canvasMock).toHaveBeenCalledTimes(2)
  })

})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

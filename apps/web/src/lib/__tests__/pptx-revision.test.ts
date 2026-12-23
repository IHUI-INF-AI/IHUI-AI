// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { parsePptx, parsePptxVisual } from '@/components/media/pptx-visual-parser'
import { extractPptxEditorSeed, patchPptxText } from '../pptx-revision'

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
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

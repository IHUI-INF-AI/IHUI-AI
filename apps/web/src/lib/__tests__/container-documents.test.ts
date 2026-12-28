// @vitest-environment jsdom
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { openXps } from '@/lib/xps-reader'
import { openIworkPreview } from '@/lib/iwork-reader'
import { containerDocumentKindOf, previewKindOf } from '@/lib/file-preview-kind'

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lh3cWQAAAABJRU5ErkJggg==',
  'base64',
)

async function buildXpsZip(): Promise<Uint8Array> {
  const zip = new JSZip()
  zip.file(
    'FixedDocumentSequence.fdseq',
    `<?xml version="1.0" encoding="utf-8"?>
<FixedDocumentSequence xmlns="http://schemas.microsoft.com/xps/2005/06">
  <FixedDocumentReference Source="/Documents/1/FixedDocument.fdoc" />
</FixedDocumentSequence>`,
  )
  zip.file(
    'Documents/1/FixedDocument.fdoc',
    `<?xml version="1.0" encoding="utf-8"?>
<FixedDocument xmlns="http://schemas.microsoft.com/xps/2005/06">
  <PageContent Source="Pages/1.fpage" />
  <PageContent Source="Pages/2.fpage" />
</FixedDocument>`,
  )
  zip.file(
    'Documents/1/Pages/1.fpage',
    `<?xml version="1.0" encoding="utf-8"?>
<FixedPage xmlns="http://schemas.microsoft.com/xps/2005/06" Width="816" Height="1056">
  <Glyphs Origin="72,96" FontRenderingEmSize="24" Fill="#FF336699" UnicodeString="智汇AI XPS 第一页" />
  <Canvas RenderTransform="1,0,0,1,10,20">
    <Path Data="F1 M 0,0 L 200,0 L 200,80 L 0,80 Z" Fill="#FFFF0000" />
    <Path Data="F0 M 0,100 L 120,100 L 120,160 L 0,160 Z" Fill="#FF00AA00" RenderTransform="1,0,0,1,5,5">
      <Path.Fill>
        <ImageBrush ImageSource="/Documents/1/Resources/Images/pic.png" />
      </Path.Fill>
    </Path>
    <Glyphs Origin="10,240" FontRenderingEmSize="14" StyleSimulations="BoldSimulation,ItalicSimulation" UnicodeString="第二段 &amp; 粗斜体" />
  </Canvas>
</FixedPage>`,
  )
  zip.file(
    'Documents/1/Pages/2.fpage',
    `<?xml version="1.0" encoding="utf-8"?>
<FixedPage xmlns="http://schemas.microsoft.com/xps/2005/06" Width="612" Height="792">
  <Glyphs Origin="50,80" FontRenderingEmSize="18" UnicodeString="Page Two" />
</FixedPage>`,
  )
  zip.file('Documents/1/Resources/Images/pic.png', PNG_1X1)
  return zip.generateAsync({ type: 'uint8array' })
}

describe('XPS/OXPS 分页解析', () => {
  it('按 fdseq → fdoc → fpage 顺序解析文本、矢量、变换与内嵌位图', async () => {
    const doc = await openXps(await buildXpsZip())
    expect(doc.pages).toHaveLength(2)
    expect(doc.pages[0]?.width).toBe(816)
    expect(doc.pages[1]?.width).toBe(612)
    const page1 = doc.pages[0]
    expect(page1?.text).toContain('智汇AI XPS 第一页')
    expect(page1?.text).toContain('第二段 & 粗斜体')

    const firstText = page1?.items.find((item) => item.kind === 'text')
    expect(firstText).toMatchObject({
      kind: 'text',
      x: 72,
      y: 96,
      fontSize: 24,
      fill: '#336699',
    })

    const redRect = page1?.items.find((item) => item.kind === 'path')
    expect(redRect).toMatchObject({
      kind: 'path',
      fill: '#ff0000',
      transform: 'matrix(1 0 0 1 10 20)',
    })

    const image = page1?.items.find((item) => item.kind === 'image')
    expect(image).toMatchObject({
      kind: 'image',
      x: 0,
      y: 100,
      width: 120,
      height: 60,
      transform: 'matrix(1 0 0 1 15 25)',
    })
    if (image?.kind === 'image') {
      expect(image.href.startsWith('data:image/png;base64,')).toBe(true)
    }

    const boldItalic = page1?.items.find(
      (item) => item.kind === 'text' && item.text.includes('粗斜体'),
    )
    expect(boldItalic).toMatchObject({
      kind: 'text',
      fontWeight: 'bold',
      fontStyle: 'italic',
      transform: 'matrix(1 0 0 1 10 20)',
    })

    const page2Text = doc.pages[1]?.items.find((item) => item.kind === 'text')
    expect(page2Text).toMatchObject({ kind: 'text', text: 'Page Two', x: 50, y: 80 })
    expect(doc.note).toContain('共 2 页')
  })

  it('缺少序列文件时按 .fpage 自然顺序回退，并拒绝非 ZIP 数据', async () => {
    const zip = new JSZip()
    zip.file(
      'Pages/10.fpage',
      '<FixedPage xmlns="http://schemas.microsoft.com/xps/2005/06" Width="100" Height="100"><Glyphs Origin="1,2" FontRenderingEmSize="10" UnicodeString="第十页" /></FixedPage>',
    )
    zip.file(
      'Pages/2.fpage',
      '<FixedPage xmlns="http://schemas.microsoft.com/xps/2005/06" Width="100" Height="100"><Glyphs Origin="1,2" FontRenderingEmSize="10" UnicodeString="第二页" /></FixedPage>',
    )
    const bytes = await zip.generateAsync({ type: 'uint8array' })
    const doc = await openXps(bytes)
    expect(doc.pages.map((page) => page.text)).toEqual(['第二页', '第十页'])
    await expect(openXps(new Uint8Array([1, 2, 3, 4]))).rejects.toThrow(/XPS/)
  })
})

describe('iWork 内嵌 QuickLook 预览', () => {
  it('优先读取 QuickLook/Preview.pdf', async () => {
    const zip = new JSZip()
    zip.file('Index/Document.iwa', new Uint8Array([1, 2, 3]))
    zip.file('QuickLook/Thumbnail.png', PNG_1X1)
    zip.file('QuickLook/Preview.pdf', '%PDF-1.4\n%fake preview\n')
    const result = await openIworkPreview(await zip.generateAsync({ type: 'uint8array' }))
    expect(result.kind).toBe('pdf')
    expect(result.path).toBe('QuickLook/Preview.pdf')
    expect(result.mime).toBe('application/pdf')
    expect(new TextDecoder().decode(result.bytes)).toContain('%PDF-1.4')
  })

  it('只有缩略图时回退图片预览，没有任何预览时返回 none', async () => {
    const withThumb = new JSZip()
    withThumb.file('Index/Document.iwa', new Uint8Array([1, 2, 3]))
    withThumb.file('QuickLook/Thumbnail.jpg', new Uint8Array([0xff, 0xd8, 0xff]))
    const image = await openIworkPreview(await withThumb.generateAsync({ type: 'uint8array' }))
    expect(image.kind).toBe('image')
    expect(image.mime).toBe('image/jpeg')
    expect(image.path).toBe('QuickLook/Thumbnail.jpg')

    const noPreview = new JSZip()
    noPreview.file('Index/Document.iwa', new Uint8Array([1, 2, 3]))
    const none = await openIworkPreview(await noPreview.generateAsync({ type: 'uint8array' }))
    expect(none.kind).toBe('none')
    expect(none.note).toContain('未内嵌快速查看预览')
    await expect(openIworkPreview(new Uint8Array([1, 2, 3]))).rejects.toThrow(/iWork/)
  })
})

describe('容器文档分型单一来源', () => {
  it('xps/oxps 与 pages/numbers/key 仍属 archive 大类但可分流到专用预览', () => {
    expect(previewKindOf('xps')).toBe('archive')
    expect(previewKindOf('oxps')).toBe('archive')
    expect(previewKindOf('pages')).toBe('archive')
    expect(previewKindOf('numbers')).toBe('archive')
    expect(previewKindOf('key')).toBe('archive')
    expect(containerDocumentKindOf('XPS')).toBe('xps')
    expect(containerDocumentKindOf('.oxps')).toBe('xps')
    expect(containerDocumentKindOf('pages')).toBe('iwork')
    expect(containerDocumentKindOf('numbers')).toBe('iwork')
    expect(containerDocumentKindOf('key')).toBe('iwork')
    expect(containerDocumentKindOf('zip')).toBeNull()
  })
})

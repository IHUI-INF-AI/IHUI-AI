// @vitest-environment jsdom
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { openEpub, resolveEpubHref } from '@/lib/epub-reader'

async function buildEpub(): Promise<Uint8Array> {
  const zip = new JSZip()
  zip.file('mimetype', 'application/epub+zip')
  zip.file(
    'META-INF/container.xml',
    '<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
  )
  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>测试电子书</dc:title><dc:creator>李总</dc:creator><dc:language>zh-CN</dc:language>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="c1" href="text/ch1.xhtml" media-type="application/xhtml+xml"/>
    <item id="c2" href="text/ch2.xhtml" media-type="application/xhtml+xml"/>
    <item id="img" href="images/pic.png" media-type="image/png"/>
  </manifest>
  <spine><itemref idref="c1"/><itemref idref="c2"/></spine>
</package>`,
  )
  zip.file(
    'OEBPS/nav.xhtml',
    '<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol><li><a href="text/ch1.xhtml">第一章 开始</a></li><li><a href="text/ch2.xhtml">第二章 继续</a></li></ol></nav></body></html>',
  )
  zip.file('OEBPS/text/ch1.xhtml', '<html><body><h1>开始</h1><p>正文一</p></body></html>')
  zip.file('OEBPS/text/ch2.xhtml', '<html><body><h1>继续</h1><p>正文二</p></body></html>')
  zip.file('OEBPS/images/pic.png', new Uint8Array([0x89, 0x50, 0x4e, 0x47]))
  return zip.generateAsync({ type: 'uint8array' })
}

describe('epub-reader', () => {
  it('解析 OPF 元数据、spine 章节与 nav 目录标签', async () => {
    const book = await openEpub(await buildEpub())
    expect(book.title).toBe('测试电子书')
    expect(book.author).toBe('李总')
    expect(book.language).toBe('zh-CN')
    expect(book.chapters.map((c) => c.title)).toEqual(['第一章 开始', '第二章 继续'])
    expect(book.chapters[0]?.path).toBe('OEBPS/text/ch1.xhtml')
    expect(await book.readChapterText('OEBPS/text/ch1.xhtml')).toContain('正文一')
    const image = await book.readResource('OEBPS/images/pic.png')
    expect(image?.byteLength).toBe(4)
    expect(await book.readResource('OEBPS/missing.png')).toBeNull()
  })

  it('相对路径解析折叠 .. 并去掉 fragment', () => {
    expect(resolveEpubHref('OEBPS/text/ch1.xhtml', '../images/pic.png#x')).toBe(
      'OEBPS/images/pic.png',
    )
    expect(resolveEpubHref('OEBPS/text/ch1.xhtml', 'ch2.xhtml')).toBe('OEBPS/text/ch2.xhtml')
    expect(resolveEpubHref('OEBPS/content.opf', './text/ch1.xhtml')).toBe('OEBPS/text/ch1.xhtml')
  })
})

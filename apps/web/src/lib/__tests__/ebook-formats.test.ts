// @vitest-environment jsdom
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { decompressPalmDoc, openEbook, openFb2, openMobi } from '@/lib/ebook-formats'

function makeFb2(): Uint8Array {
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0" xmlns:l="http://www.w3.org/1999/xlink">
  <description><title-info>
    <book-title>FB2 测试书</book-title>
    <author><first-name>李</first-name><last-name>总</last-name></author>
    <lang>zh-CN</lang>
  </title-info></description>
  <body>
    <title><p>FB2 测试书</p></title>
    <section><title><p>第一章</p></title><p>这是 <emphasis>FB2</emphasis> 正文。</p>
      <image l:href="#pic"/></section>
    <section><title><p>第二章</p></title><p>内容 &lt;安全&gt;。</p></section>
  </body>
  <binary id="pic" content-type="image/png">iVBORw0KGgo=</binary>
</FictionBook>`
  return new TextEncoder().encode(xml)
}

function makePdb(records: Uint8Array[], title = 'MOBI'): Uint8Array {
  const header = new Uint8Array(78 + records.length * 8)
  for (let i = 0; i < 32; i++) header[i] = i < title.length ? title.charCodeAt(i) : 0
  const magic = 'BOOKMOBI'
  for (let i = 0; i < 8; i++) header[60 + i] = magic.charCodeAt(i)
  header[76] = (records.length >> 8) & 0xff
  header[77] = records.length & 0xff
  let offset = header.length
  for (let i = 0; i < records.length; i++) {
    const p = 78 + i * 8
    header[p] = (offset >>> 24) & 0xff
    header[p + 1] = (offset >>> 16) & 0xff
    header[p + 2] = (offset >>> 8) & 0xff
    header[p + 3] = offset & 0xff
    offset += records[i]?.length ?? 0
  }
  const out = new Uint8Array(offset)
  out.set(header, 0)
  let cursor = header.length
  for (const record of records) {
    out.set(record, cursor)
    cursor += record.length
  }
  return out
}

function makeMobiRecord0(text: Uint8Array, compression = 1, encryption = 0): Uint8Array {
  const title = new TextEncoder().encode('MOBI 示例')
  const rec0 = new Uint8Array(16 + 232 + title.length)
  const view = new DataView(rec0.buffer)
  view.setUint16(0, compression, false)
  view.setUint32(4, text.length, false)
  view.setUint16(8, 1, false)
  view.setUint16(10, 4096, false)
  view.setUint16(12, encryption, false)
  rec0.set(new TextEncoder().encode('MOBI'), 16)
  view.setUint32(20, 232, false)
  view.setUint32(24, 2, false)
  view.setUint32(28, 65001, false)
  view.setUint32(84, 16 + 232, false)
  view.setUint32(88, title.length, false)
  rec0.set(title, 16 + 232)
  return rec0
}

describe('ebook-formats', () => {
  it('FB2 解析书名作者、分节章节、内嵌图片与转义正文', async () => {
    const book = openFb2(makeFb2())
    expect(book.title).toBe('FB2 测试书')
    expect(book.author).toBe('李 总')
    expect(book.language).toBe('zh-CN')
    expect(book.chapters.map((c) => c.title)).toEqual(['第一章', '第二章'])
    const first = await book.readChapterText(book.chapters[0]!.path)
    expect(first).toContain('FB2')
    expect(first).toContain('data:image/png;base64,iVBORw0KGgo=')
    const second = await book.readChapterText(book.chapters[1]!.path)
    expect(second).toContain('&lt;安全&gt;')
    expect(await book.readResource('any')).toBeNull()
  })

  it('MOBI/AZW 读取 PalmDOC 未压缩正文与书名(UTF-8)', async () => {
    const html = '<html><body><h1>你好 MOBI</h1><p>正文内容</p></body></html>'
    const text = new TextEncoder().encode(html)
    const pdb = makePdb([makeMobiRecord0(text, 1), text])
    const book = await openEbook(pdb, 'azw3')
    expect(book.title).toBe('MOBI 示例')
    expect(book.chapters).toHaveLength(1)
    expect(await book.readChapterText('mobi:0')).toContain('你好 MOBI')
  })

  it('MOBI 支持 PalmDOC 压缩并拒绝 DRM 加密', async () => {
    const text = new TextEncoder().encode('Hello MOBI')
    const compressed = makePdb([makeMobiRecord0(text, 2), text])
    const book = await openEbook(compressed, 'mobi')
    expect(await book.readChapterText('mobi:0')).toContain('Hello MOBI')

    const drm = makePdb([makeMobiRecord0(text, 1, 2), text])
    expect(() => openMobi(drm)).toThrow(/DRM/)
  })

  it('PalmDOC 解压支持字面量、回引与空格压缩', () => {
    const literal = decompressPalmDoc(new Uint8Array([0x61, 0x62, 0x63, 0x80, 0x18]), 16)
    expect(new TextDecoder().decode(literal)).toBe('abcabc')
    const mixed = decompressPalmDoc(new Uint8Array([0x02, 0x41, 0x42, 0xe1]), 16)
    expect(new TextDecoder().decode(mixed)).toBe('AB a')
  })
})

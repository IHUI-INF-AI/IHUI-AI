// @vitest-environment jsdom
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { buildChmDocument, decodeChmHtml, htmlToText, parseChmTocTitles } from '@/lib/chm-reader'
import { deobfuscateOdttf, openXps } from '@/lib/xps-reader'

const GUID = '12345678-9ABC-DEF0-1234-56789ABCDEF0'

function guidKey(guid: string): Uint8Array {
  const compact = guid.replace(/[{}]/g, '').replace(/-/g, '')
  const key = new Uint8Array(16)
  for (let i = 0; i < 16; i++) key[i] = parseInt(compact.slice(i * 2, i * 2 + 2), 16)
  return key
}

function obfuscateFont(font: Uint8Array, guid: string): Uint8Array {
  const key = guidKey(guid)
  const out = font.slice()
  for (let i = 0; i < Math.min(32, out.length); i++) {
    out[i] = (out[i] ?? 0) ^ (key[15 - (i % 16)] ?? 0)
  }
  return out
}

function fakeTtf(): Uint8Array {
  const bytes = new Uint8Array(96)
  bytes.set([0x00, 0x01, 0x00, 0x00, 0x00, 0x10, 0x00, 0x80])
  for (let i = 8; i < bytes.length; i++) bytes[i] = i & 0xff
  return bytes
}

function encode(text: string): Uint8Array {
  return new TextEncoder().encode(text)
}

async function buildFontXps(): Promise<Uint8Array> {
  const zip = new JSZip()
  const ttf = fakeTtf()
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
</FixedDocument>`,
  )
  zip.file(
    'Documents/1/Pages/1.fpage',
    `<?xml version="1.0" encoding="utf-8"?>
<FixedPage xmlns="http://schemas.microsoft.com/xps/2005/06" Width="816" Height="1056">
  <Glyphs Origin="72,96" FontRenderingEmSize="32" FontUri="/Resources/Fonts/${GUID}.odttf" UnicodeString="Comic Sans XPS Font" />
  <Glyphs Origin="72,160" FontRenderingEmSize="18" FontUri="/Resources/Fonts/00000000-0000-0000-0000-000000000000.odttf" UnicodeString="Missing Font" />
</FixedPage>`,
  )
  zip.file(`Resources/Fonts/${GUID}.odttf`, obfuscateFont(ttf, GUID))
  return zip.generateAsync({ type: 'uint8array' })
}

describe('XPS .odttf 内嵌字体还原', () => {
  it('按 GUID 逆序循环 XOR 前 32 字节并识别合法字体头', () => {
    const ttf = fakeTtf()
    const restored = deobfuscateOdttf(obfuscateFont(ttf, GUID), `Resources/Fonts/${GUID}.odttf`)
    expect(restored).not.toBeNull()
    expect(Array.from(restored ?? [])).toEqual(Array.from(ttf))
    expect(deobfuscateOdttf(ttf, 'not-a-guid.odttf')).toBeNull()
    expect(deobfuscateOdttf(ttf, '11111111-2222-3333-4444-555555555555.odttf')).toBeNull()
  })

  it('openXps 还原内嵌字体并给 Glyphs 关联 FontFamily', async () => {
    const doc = await openXps(await buildFontXps())
    expect(doc.fonts).toHaveLength(1)
    expect(doc.fonts[0]).toMatchObject({
      family: 'IHUI-XPS-Font-0',
      sourceName: `Resources/Fonts/${GUID}.odttf`,
      mime: 'font/ttf',
    })
    expect(Array.from(doc.fonts[0]?.bytes.slice(0, 4) ?? [])).toEqual([0, 1, 0, 0])
    expect(doc.note).toContain('内嵌字体 1 个已还原')

    const withFont = doc.pages[0]?.items.find(
      (item) => item.kind === 'text' && item.text === 'Comic Sans XPS Font',
    )
    expect(withFont).toMatchObject({ fontFamily: 'IHUI-XPS-Font-0' })
    const missing = doc.pages[0]?.items.find(
      (item) => item.kind === 'text' && item.text === 'Missing Font',
    )
    expect(missing && missing.kind === 'text' ? missing.fontFamily : 'missing').toBeUndefined()
  })
})

describe('CHM 正文与目录解析', () => {
  it('解析 .hhc 标题映射，跳过框架页并优选首页主题', () => {
    const toc = `<html><body><UL>
      <LI><OBJECT type="text/sitemap"><param name="Name" value="欢迎使用"><param name="Local" value="welcome.htm"></OBJECT></LI>
      <LI><OBJECT type="text/sitemap"><param name="Name" value="快速开始"><param name="Local" value="guide/start.html"></OBJECT></LI>
    </UL></body></html>`
    const files = new Map<string, Uint8Array>([
      ['toc.hhc', encode(toc)],
      [
        'index.htm',
        encode(
          '<html><head><title>帮助框架</title></head><frameset cols="25%,75%"><frame src="toc.htm"><frame src="welcome.htm"></frameset></html>',
        ),
      ],
      [
        'welcome.htm',
        encode(`<html><head><meta charset="utf-8"><title>首页</title></head><body>
          <h1>欢迎使用智汇AI CHM</h1><p>第一段正文。<br>第二行 &amp; 转义</p>
          <script>window.alert('不应出现')</script><style>.x{color:red}</style>
        </body></html>`),
      ],
      ['guide/start.html', encode('<html><body><h2>快速开始</h2><p>第一步</p></body></html>')],
    ])
    expect(parseChmTocTitles(files).get('welcome.htm')).toBe('欢迎使用')
    const doc = buildChmDocument(files)
    expect(doc.topics).toHaveLength(2)
    expect(doc.defaultPath).toBe('welcome.htm')
    const welcome = doc.topics.find((topic) => topic.path === 'welcome.htm')
    expect(welcome?.title).toBe('欢迎使用')
    expect(welcome?.text).toContain('欢迎使用智汇AI CHM')
    expect(welcome?.text).toContain('第二行 & 转义')
    expect(welcome?.text).not.toContain('不应出现')
    expect(welcome?.text).not.toContain('color:red')
    expect(doc.topics.find((topic) => topic.path === 'guide/start.html')?.title).toBe('快速开始')
    expect(doc.note).toContain('共 2 个帮助主题')
    expect(doc.note).toContain('4 个归档文件')
  })

  it('无声明字符集时 GBK 回退解码，且空主题文档显式报错', () => {
    expect(decodeChmHtml(new Uint8Array([0xb0, 0xef, 0xd6, 0xfa]))).toBe('帮助')
    expect(htmlToText('<p>甲<br>乙</p>').text).toBe('甲\n乙')
    expect(() => buildChmDocument(new Map([['readme.txt', encode('no html')]]))).toThrow(
      /没有可预览的 HTML/,
    )
  })
})

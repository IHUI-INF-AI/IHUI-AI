// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import {
  applyAllDocxRevisions,
  applyDocxRevisionAt,
  compareDocxDocuments,
  readDocxRevisions,
} from '../docx-track-changes'
import {
  extractDocxEditorSeed,
  parseEditorHtmlToParagraphs,
  patchDocxRichParagraphs,
} from '../docx-revision'
import { makeDocx as makeFixtureDocx, readDocumentXml } from './fixtures/make-docx'

function p(text: string): string {
  return `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`
}

async function makeDocx(body: string): Promise<Uint8Array> {
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
  )
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
  )
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr/></w:body></w:document>`,
  )
  return zip.generateAsync({ type: 'uint8array' })
}

async function xmlOf(bytes: Uint8Array): Promise<string> {
  const zip = await JSZip.loadAsync(bytes)
  return zip.file('word/document.xml')!.async('string')
}

const trackedBody =
  `<w:p>` +
  `<w:r><w:t>Hello </w:t></w:r>` +
  `<w:ins w:id="1" w:author="李总" w:date="2026-12-25T00:00:00Z"><w:r><w:t>world</w:t></w:r></w:ins>` +
  `<w:del w:id="2" w:author="李总" w:date="2026-12-25T00:00:00Z"><w:r><w:delText>old</w:delText></w:r></w:del>` +
  `</w:p>`

describe('docx-track-changes', () => {
  it('读取修订作者、类型与文字，支持全部接受与全部拒绝', async () => {
    const bytes = await makeDocx(trackedBody)
    const summary = await readDocxRevisions(bytes)
    expect(summary.insertCount).toBe(1)
    expect(summary.deleteCount).toBe(1)
    expect(summary.authors).toEqual(['李总'])
    expect(summary.revisions.map((item) => item.text)).toEqual(['world', 'old'])
    expect(summary.revisions[0]?.kind).toBe('insert')
    expect(summary.revisions[1]?.kind).toBe('delete')

    const accepted = await applyAllDocxRevisions(bytes, 'accept')
    expect(accepted.applied).toBe(2)
    const acceptedXml = await xmlOf(accepted.bytes!)
    expect(acceptedXml).toContain('Hello ')
    expect(acceptedXml).toContain('world')
    expect(acceptedXml).not.toContain('old')
    expect(acceptedXml).not.toContain('<w:ins')
    expect(acceptedXml).not.toContain('<w:del')

    const rejected = await applyAllDocxRevisions(bytes, 'reject')
    const rejectedXml = await xmlOf(rejected.bytes!)
    expect(rejectedXml).toContain('Hello ')
    expect(rejectedXml).toContain('<w:t>old</w:t>')
    expect(rejectedXml).not.toContain('world')
    expect(rejectedXml).not.toContain('<w:ins')
    expect(rejectedXml).not.toContain('<w:delText')
  })

  it('逐条接受/拒绝指定修订，其余修订保持原样', async () => {
    const mixedBody =
      `<w:p>` +
      `<w:r><w:t>前文</w:t></w:r>` +
      `<w:ins w:id="1" w:author="李总" w:date="2026-12-25T00:00:00Z"><w:r><w:t>甲</w:t></w:r></w:ins>` +
      `<w:del w:id="2" w:author="李总" w:date="2026-12-25T00:00:00Z"><w:r><w:delText>乙</w:delText></w:r></w:del>` +
      `<w:ins w:id="3" w:author="李总" w:date="2026-12-25T00:00:00Z"><w:r><w:t>丙</w:t></w:r></w:ins>` +
      `</w:p>`
    const bytes = await makeDocx(mixedBody)
    const summary = await readDocxRevisions(bytes)
    expect(summary.revisions.map((item) => item.text)).toEqual(['甲', '乙', '丙'])

    // 接受第 2 条（删除修订 乙）：乙移除，两条插入修订连同原标记原样保留
    const acceptedOne = await applyDocxRevisionAt(bytes, 'accept', 1)
    expect(acceptedOne.applied).toBe(1)
    const acceptedXml = await xmlOf(acceptedOne.bytes!)
    expect(acceptedXml).toContain('甲')
    expect(acceptedXml).toContain('丙')
    expect(acceptedXml).not.toContain('乙')
    expect((acceptedXml.match(/<w:ins\b/g) ?? []).length).toBe(2)
    expect(acceptedXml).toContain('w:id="1"')
    expect(acceptedXml).toContain('w:id="3"')

    // 拒绝第 1 条（插入修订 甲）：甲移除，其余删除修订保持待审状态，丙保留
    const rejectedOne = await applyDocxRevisionAt(bytes, 'reject', 0)
    expect(rejectedOne.applied).toBe(1)
    const rejectedXml = await xmlOf(rejectedOne.bytes!)
    expect(rejectedXml).not.toContain('甲')
    expect(rejectedXml).toContain('<w:delText>乙</w:delText>')
    expect(rejectedXml).toContain('丙')
    expect((rejectedXml.match(/<w:ins\b/g) ?? []).length).toBe(1)

    // 序号越界时原样返回输入字节
    const missing = await applyDocxRevisionAt(bytes, 'accept', 99)
    expect(missing.applied).toBe(0)
    expect(missing.reason).toBe('revision-not-found')
    expect(missing.bytes).toBe(bytes)
  })

  it('对比两份文档生成带修订标记的比较稿，接受后等于修订稿、拒绝后等于原稿', async () => {
    const original = await makeDocx(p('第一段') + p('旧内容') + p('保留段落'))
    const revised = await makeDocx(p('第一段') + p('新内容') + p('保留段落') + p('新增段落'))
    const result = await compareDocxDocuments(original, revised, {
      author: '审阅人',
      date: '2026-12-25T10:00:00Z',
    })
    expect(result.reason).toBeUndefined()
    expect(result.inserted).toBe(2)
    expect(result.deleted).toBe(1)
    expect(result.unchanged).toBe(2)
    expect(
      result.changes.filter((item) => item.kind === 'insert').map((item) => item.text),
    ).toEqual(['新内容', '新增段落'])
    expect(
      result.changes.filter((item) => item.kind === 'delete').map((item) => item.text),
    ).toEqual(['旧内容'])
    const compareXml = await xmlOf(result.bytes!)
    expect(compareXml).toContain('<w:ins')
    expect(compareXml).toContain('w:author="审阅人"')
    expect(compareXml).toContain('<w:delText>旧内容</w:delText>')
    expect(compareXml).toContain('保留段落')
    expect((compareXml.match(/<w:t>保留段落<\/w:t>/g) ?? []).length).toBe(1)

    const accepted = await applyAllDocxRevisions(result.bytes!, 'accept')
    const acceptedXml = await xmlOf(accepted.bytes!)
    expect(acceptedXml).toContain('第一段')
    expect(acceptedXml).toContain('新内容')
    expect(acceptedXml).toContain('保留段落')
    expect(acceptedXml).toContain('新增段落')
    expect(acceptedXml).not.toContain('旧内容')

    const rejected = await applyAllDocxRevisions(result.bytes!, 'reject')
    const rejectedXml = await xmlOf(rejected.bytes!)
    expect(rejectedXml).toContain('第一段')
    expect(rejectedXml).toContain('旧内容')
    expect(rejectedXml).toContain('保留段落')
    expect(rejectedXml).not.toContain('新内容')
    expect(rejectedXml).not.toContain('新增段落')
  })

  it('内容相同的两份文档不产生差异', async () => {
    const original = await makeDocx(p('相同内容'))
    const revised = await makeDocx(p('相同内容'))
    const result = await compareDocxDocuments(original, revised)
    expect(result.reason).toBeUndefined()
    expect(result.changes).toHaveLength(0)
    expect(result.inserted).toBe(0)
    expect(result.deleted).toBe(0)
    expect((await readDocxRevisions(result.bytes!)).revisions).toHaveLength(0)
  })

  it('编辑面板开启修订模式后，文字修改写回为插入/删除修订', async () => {
    const bytes = await makeFixtureDocx(['第一段', '第二段'])
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.reason).toBeUndefined()
    const paragraphs = parseEditorHtmlToParagraphs('<p>第一段</p><p>第二段（改）</p>')
    const patched = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      undefined,
      { author: '李总', date: '2026-12-25T10:00:00Z' },
    )
    expect(patched.bytes).toBeTruthy()
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml).toContain('<w:ins')
    expect(xml).toContain('<w:delText')
    expect(xml).toContain('w:author="李总"')
    expect(xml).toContain('第二段（改）')
    expect((await readDocxRevisions(patched.bytes!)).revisions.length).toBeGreaterThanOrEqual(2)

    const accepted = await applyAllDocxRevisions(patched.bytes!, 'accept')
    const acceptedXml = await readDocumentXml(accepted.bytes!)
    expect(acceptedXml).toContain('第二段（改）')
    expect(acceptedXml).not.toContain('w:delText')

    const rejected = await applyAllDocxRevisions(patched.bytes!, 'reject')
    const rejectedXml = await readDocumentXml(rejected.bytes!)
    expect(rejectedXml).toContain('第二段')
    expect(rejectedXml).not.toContain('第二段（改）')
  })
})

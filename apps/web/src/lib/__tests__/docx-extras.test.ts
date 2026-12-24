// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// 统一办公链 Word 批注、脚注与目录域测试。
import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { makeDocx, readDocumentXml } from './fixtures/make-docx'
import { extractDocxExtras, patchDocxExtras } from '../docx-extras'

describe('docx 批注、脚注与目录域', () => {
  it('支持新增和删除批注并写回批注部件与关系', async () => {
    const bytes = await makeDocx(['第一段内容', '第二段内容'], { stylePerParagraph: true })
    const added = await patchDocxExtras(bytes, {
      commentsToAdd: [{ paragraphIndex: 1, text: '请确认这句话', author: '李总' }],
    })
    expect(added.bytes).toBeTruthy()
    const afterAdd = await extractDocxExtras(added.bytes!)
    expect(afterAdd.comments).toHaveLength(1)
    expect(afterAdd.comments[0]).toMatchObject({
      author: '李总',
      text: '请确认这句话',
      paragraphIndex: 1,
    })
    const xml = await readDocumentXml(added.bytes!)
    expect(xml).toContain('w:commentRangeStart')
    expect(xml).toContain('w:commentReference')
    expect(xml).toMatch(/<\/w:pPr><w:commentRangeStart/)
    const zip = await JSZip.loadAsync(added.bytes!)
    expect(await zip.file('word/comments.xml')?.async('string')).toContain('请确认这句话')
    expect(await zip.file('word/_rels/document.xml.rels')?.async('string')).toContain(
      'comments.xml',
    )
    expect(await zip.file('[Content_Types].xml')?.async('string')).toContain('/word/comments.xml')

    const deleted = await patchDocxExtras(added.bytes!, {
      deletedCommentIds: [afterAdd.comments[0]!.id],
    })
    expect(deleted.bytes).toBeTruthy()
    const afterDelete = await extractDocxExtras(deleted.bytes!)
    expect(afterDelete.comments).toEqual([])
    const deleteXml = await readDocumentXml(deleted.bytes!)
    expect(deleteXml).not.toContain('w:commentRangeStart')
    const deletedZip = await JSZip.loadAsync(deleted.bytes!)
    expect(deletedZip.file('word/comments.xml')).toBeNull()
  })

  it('支持新增脚注并写回脚注部件与引用', async () => {
    const bytes = await makeDocx(['第一段内容', '第二段内容'])
    const patched = await patchDocxExtras(bytes, {
      footnotesToAdd: [{ paragraphIndex: 0, text: '这里是脚注说明' }],
    })
    expect(patched.bytes).toBeTruthy()
    const extras = await extractDocxExtras(patched.bytes!)
    expect(extras.footnotes).toEqual([{ id: 1, text: '这里是脚注说明' }])
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml).toContain('w:footnoteReference w:id="1"')
    const zip = await JSZip.loadAsync(patched.bytes!)
    const footnotesXml = await zip.file('word/footnotes.xml')?.async('string')
    expect(footnotesXml).toContain('w:type="separator"')
    expect(footnotesXml).toContain('这里是脚注说明')
    expect(await zip.file('word/_rels/document.xml.rels')?.async('string')).toContain(
      'footnotes.xml',
    )
    expect(await zip.file('[Content_Types].xml')?.async('string')).toContain('/word/footnotes.xml')
  })

  it('支持插入和移除自动目录域', async () => {
    const bytes = await makeDocx(['第一章 总则', '正文内容'])
    const inserted = await patchDocxExtras(bytes, { insertToc: true })
    expect(inserted.bytes).toBeTruthy()
    expect(inserted.changedToc).toBe(true)
    const withToc = await extractDocxExtras(inserted.bytes!)
    expect(withToc.hasToc).toBe(true)
    const xml = await readDocumentXml(inserted.bytes!)
    expect(xml).toContain('TOC \\o "1-3"')
    expect(xml.indexOf('w:instrText')).toBeLessThan(xml.indexOf('第一章 总则'))

    const removed = await patchDocxExtras(inserted.bytes!, { removeToc: true })
    expect(removed.bytes).toBeTruthy()
    const withoutToc = await extractDocxExtras(removed.bytes!)
    expect(withoutToc.hasToc).toBe(false)
    const removedXml = await readDocumentXml(removed.bytes!)
    expect(removedXml).not.toContain('w:instrText')
    expect(removedXml).toContain('第一章 总则')
  })
})

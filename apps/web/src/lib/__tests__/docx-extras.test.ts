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

  it('按标题样式与分页标记生成目录条目和页码，并可重复更新不累积目录', async () => {
    const bytes = await makeDocx([], {
      rawParagraphs: [
        '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>第一章 总则</w:t></w:r></w:p>',
        '<w:p><w:r><w:t>正文内容</w:t></w:r></w:p>',
        '<w:p><w:r><w:br w:type="page"/></w:r></w:p>',
        '<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>第一节 范围</w:t></w:r></w:p>',
        '<w:p><w:r><w:t>范围说明内容</w:t></w:r></w:p>',
        '<w:p><w:pPr><w:pStyle w:val="Heading3"/><w:pageBreakBefore/></w:pPr><w:r><w:t>1.1 细则</w:t></w:r></w:p>',
        '<w:p><w:r><w:t>细则内容</w:t></w:r></w:p>',
      ],
    })
    const inserted = await patchDocxExtras(bytes, { insertToc: true })
    expect(inserted.bytes).toBeTruthy()
    const xml = await readDocumentXml(inserted.bytes!)
    expect(xml).toMatch(/<w:pStyle w:val="TOC1"\/>[\s\S]*?第一章 总则[\s\S]*?<w:t>1<\/w:t><\/w:r>/)
    expect(xml).toMatch(/<w:pStyle w:val="TOC2"\/>[\s\S]*?第一节 范围[\s\S]*?<w:t>2<\/w:t><\/w:r>/)
    expect(xml).toMatch(/<w:pStyle w:val="TOC3"\/>[\s\S]*?1\.1 细则[\s\S]*?<w:t>3<\/w:t><\/w:r>/)
    const updated = await patchDocxExtras(inserted.bytes!, { updateToc: true })
    expect(updated.bytes).toBeTruthy()
    expect(updated.changedToc).toBe(true)
    const updatedXml = await readDocumentXml(updated.bytes!)
    expect(updatedXml.match(/<w:instrText\b/g) ?? []).toHaveLength(1)
    expect(updatedXml.match(/w:pStyle w:val="TOCHeading"/g) ?? []).toHaveLength(1)
    expect(updatedXml.match(/第一节 范围/g) ?? []).toHaveLength(2)

    const removed = await patchDocxExtras(updated.bytes!, { removeToc: true })
    expect(removed.bytes).toBeTruthy()
    const removedXml = await readDocumentXml(removed.bytes!)
    expect(removedXml).not.toContain('w:instrText')
    expect(removedXml).not.toContain('TOCHeading')
    expect(removedXml.match(/第一节 范围/g) ?? []).toHaveLength(1)
  })

  it('支持编辑已有批注与脚注，并删除脚注引用及部件', async () => {
    const bytes = await makeDocx(['第一段内容', '第二段内容'])
    const seeded = await patchDocxExtras(bytes, {
      commentsToAdd: [{ paragraphIndex: 0, text: '原始批注', author: '李总' }],
      footnotesToAdd: [
        { paragraphIndex: 0, text: '第一条脚注' },
        { paragraphIndex: 1, text: '第二条脚注' },
      ],
    })
    const before = await extractDocxExtras(seeded.bytes!)
    const commentId = before.comments[0]!.id
    const firstFootnoteId = before.footnotes[0]!.id
    const secondFootnoteId = before.footnotes[1]!.id

    const edited = await patchDocxExtras(seeded.bytes!, {
      commentsToUpdate: [{ id: commentId, text: '已修改的批注', author: '审阅人' }],
      footnotesToUpdate: [{ id: firstFootnoteId, text: '已修改的脚注' }],
    })
    expect(edited.bytes).toBeTruthy()
    const afterEdit = await extractDocxExtras(edited.bytes!)
    expect(afterEdit.comments[0]).toMatchObject({
      id: commentId,
      author: '审阅人',
      text: '已修改的批注',
    })
    expect(afterEdit.footnotes).toEqual([
      { id: firstFootnoteId, text: '已修改的脚注' },
      { id: secondFootnoteId, text: '第二条脚注' },
    ])

    const deletedOne = await patchDocxExtras(edited.bytes!, {
      deletedFootnoteIds: [firstFootnoteId],
    })
    const afterDeleteOne = await extractDocxExtras(deletedOne.bytes!)
    expect(afterDeleteOne.footnotes).toEqual([{ id: secondFootnoteId, text: '第二条脚注' }])
    const xmlAfterOne = await readDocumentXml(deletedOne.bytes!)
    expect(xmlAfterOne).not.toContain(`w:footnoteReference w:id="${firstFootnoteId}"`)
    expect(xmlAfterOne).toContain(`w:footnoteReference w:id="${secondFootnoteId}"`)

    const deletedAll = await patchDocxExtras(deletedOne.bytes!, {
      deletedFootnoteIds: [secondFootnoteId],
    })
    const afterDeleteAll = await extractDocxExtras(deletedAll.bytes!)
    expect(afterDeleteAll.footnotes).toEqual([])
    const xmlAfterAll = await readDocumentXml(deletedAll.bytes!)
    expect(xmlAfterAll).not.toContain('w:footnoteReference')
    const zip = await JSZip.loadAsync(deletedAll.bytes!)
    expect(zip.file('word/footnotes.xml')).toBeNull()
    expect(await zip.file('word/_rels/document.xml.rels')?.async('string')).not.toContain(
      'footnotes.xml',
    )
    expect(await zip.file('[Content_Types].xml')?.async('string')).not.toContain(
      '/word/footnotes.xml',
    )
  })
})

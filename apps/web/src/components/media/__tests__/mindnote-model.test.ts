import { describe, expect, it } from 'vitest'
import {
  addMindNoteChild,
  createMindNoteDoc,
  flattenMindNoteOutline,
  indentMindNoteNode,
  mindNoteToMarkdown,
  outdentMindNoteNode,
  parseMindNote,
  removeMindNoteNode,
  serializeMindNote,
  toggleMindNoteCollapsed,
  updateMindNoteText,
} from '../mindnote-model'

describe('思维笔记模型', () => {
  it('创建/编辑/缩进反缩进/折叠/删除/序列化往返', () => {
    let doc = createMindNoteDoc('周会纪要')
    const rootId = doc.root.id
    doc = addMindNoteChild(doc, rootId, '议题一')
    const a = doc.root.children[0]!
    doc = addMindNoteChild(doc, rootId, '议题二')
    const b = doc.root.children[1]!

    doc = indentMindNoteNode(doc, b.id)
    expect(doc.root.children).toHaveLength(1)
    expect(doc.root.children[0]!.children.map((n) => n.id)).toEqual([b.id])

    doc = outdentMindNoteNode(doc, b.id)
    expect(doc.root.children.map((n) => n.id)).toEqual([a.id, b.id])

    doc = addMindNoteChild(doc, a.id, '子项')
    doc = toggleMindNoteCollapsed(doc, a.id)
    expect(flattenMindNoteOutline(doc).some((item) => item.depth === 2)).toBe(false)
    doc = toggleMindNoteCollapsed(doc, a.id)
    expect(flattenMindNoteOutline(doc).some((item) => item.depth === 2)).toBe(true)

    doc = updateMindNoteText(doc, a.id, '议题一（改）')
    expect(doc.root.children[0]!.text).toBe('议题一（改）')

    const round = parseMindNote(serializeMindNote(doc))
    expect(round.title).toBe('周会纪要')
    expect(round.root.children.map((n) => n.text)).toEqual(['议题一（改）', '议题二'])

    const removed = removeMindNoteNode(round, a.id)
    expect(removed.root.children.map((n) => n.id)).toEqual([b.id])
    expect(removeMindNoteNode(removed, removed.root.id)).toBe(removed)
  })

  it('mindNoteToMarkdown 导出标题与层级无序列表，折叠不影响导出', () => {
    let doc = createMindNoteDoc('周会纪要')
    const rootId = doc.root.id
    doc = addMindNoteChild(doc, rootId, '议题一')
    const a = doc.root.children[0]!
    doc = addMindNoteChild(doc, a.id, '子项')
    doc = addMindNoteChild(doc, rootId, '议题二')
    doc = toggleMindNoteCollapsed(doc, a.id)
    expect(mindNoteToMarkdown(doc)).toBe('# 周会纪要\n- 议题一\n  - 子项\n- 议题二\n')
  })
})

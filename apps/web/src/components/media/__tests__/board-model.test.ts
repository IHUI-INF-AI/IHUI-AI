

import { describe, expect, it } from 'vitest'
import {
  addBoardElement,
  bringBoardElementToFront,
  createBoardDoc,
  createBoardElement,
  findBoardElement,
  parseBoard,
  removeBoardElement,
  serializeBoard,
  updateBoardElement,
} from '../board-model'

describe('画板模型', () => {
  it('创建/添加/更新/置顶/删除/序列化往返', () => {
    let doc = createBoardDoc('产品脑图')
    const note = createBoardElement('note', { x: 10, y: 20, text: '需求' })
    doc = addBoardElement(doc, note)
    const rect = createBoardElement('rect', { w: 200, h: 100 })
    doc = addBoardElement(doc, rect)
    expect(doc.elements.length).toBe(2)
    expect(addBoardElement(doc, note)).toBe(doc)

    doc = updateBoardElement(doc, note.id, { text: '需求 v2', x: 30 })
    expect(findBoardElement(doc, note.id)?.text).toBe('需求 v2')
    expect(findBoardElement(doc, note.id)?.x).toBe(30)

    doc = bringBoardElementToFront(doc, note.id)
    expect(doc.elements[doc.elements.length - 1]!.id).toBe(note.id)

    const round = parseBoard(serializeBoard(doc))
    expect(round.name).toBe('产品脑图')
    expect(round.elements.map((e) => e.id)).toContain(note.id)

    const removed = removeBoardElement(round, rect.id)
    expect(removed.elements.length).toBe(1)
  })
})
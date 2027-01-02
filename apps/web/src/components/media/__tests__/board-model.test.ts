// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { IHUI_STATIC_FONT_STACK } from '@ihui/shared/design/static-html-fonts'
import {
  addBoardConnector,
  addBoardElement,
  sendBoardElementToBack,
  updateBoardConnectorLabel,
  boardConnectorEndpoints,
  boardToSvg,
  bringBoardElementToFront,
  createBoardDoc,
  createBoardElement,
  duplicateBoardElement,
  findBoardElement,
  parseBoard,
  removeBoardConnector,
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

  it('连线：添加去重/端点中心坐标/删除元素级联清理/序列化往返', () => {
    let doc = createBoardDoc('连线测试')
    const a = createBoardElement('note', { x: 0, y: 0, w: 100, h: 40 })
    const b = createBoardElement('rect', { x: 200, y: 100, w: 100, h: 40 })
    doc = addBoardElement(addBoardElement(doc, a), b)

    doc = addBoardConnector(doc, a.id, b.id, '流向')
    expect(doc.connectors?.length).toBe(1)
    // 自连 / 重复 / 不存在元素都不新增
    expect(addBoardConnector(doc, a.id, a.id)).toBe(doc)
    expect(addBoardConnector(doc, a.id, b.id)).toBe(doc)
    expect(addBoardConnector(doc, a.id, 'missing')).toBe(doc)

    const connector = doc.connectors![0]!
    const endpoints = boardConnectorEndpoints(doc, connector)
    expect(endpoints).toEqual({ x1: 50, y1: 20, x2: 250, y2: 120 })

    const round = parseBoard(serializeBoard(doc))
    expect(round.connectors?.length).toBe(1)
    expect(round.connectors?.[0]?.label).toBe('流向')

    const detached = removeBoardConnector(round, connector.id)
    expect(detached.connectors).toBeUndefined()

    const withRemoved = removeBoardElement(round, b.id)
    expect(withRemoved.connectors).toBeUndefined()

    const labelled = updateBoardConnectorLabel(round, connector.id, '新标签')
    expect(labelled.connectors?.[0]?.label).toBe('新标签')
    expect(updateBoardConnectorLabel(labelled, connector.id, '新标签')).toBe(labelled)
    const cleared = updateBoardConnectorLabel(labelled, connector.id, ' ')
    expect(cleared.connectors?.[0]?.label).toBeUndefined()

    const back = sendBoardElementToBack(doc, b.id)
    expect(back.elements[0]!.id).toBe(b.id)

    const copied = duplicateBoardElement(back, a.id)
    expect(copied.elements.length).toBe(back.elements.length + 1)
    const copy = copied.elements[copied.elements.length - 1]!
    expect(copy.id).not.toBe(a.id)
    expect(copy.x).toBe(a.x + 20)
    expect(copy.text).toBe(a.text)
    expect(duplicateBoardElement(copied, 'missing')).toBe(copied)
  })

  it('导出 SVG：画布按内容自适应、元素配色/文本转义/连线标签与箭头齐全', () => {
    let doc = createBoardDoc('<产品&脑图>')
    const note = createBoardElement('note', {
      x: 10,
      y: 20,
      w: 100,
      h: 60,
      text: '需求 <A>\n第二行',
    })
    const rect = createBoardElement('rect', { x: 200, y: 100, w: 100, h: 40, color: '#FFE4E6' })
    doc = addBoardElement(addBoardElement(doc, note), rect)
    doc = addBoardConnector(doc, note.id, rect.id, '流向 & 依赖')
    const svg = boardToSvg(doc)
    expect(svg).toContain('<?xml version="1.0" encoding="UTF-8"?>')
    expect(svg).toContain('viewBox="-14 -4 338 168"')
    expect(svg).toContain('width="338" height="168"')
    expect(svg).toContain('<title>&lt;产品&amp;脑图&gt;</title>')
    expect(svg).toContain('@font-face')
    expect(svg).toContain(`font-family="${IHUI_STATIC_FONT_STACK}"`)
    expect(svg).toContain('fill="#FEF3C7"')
    expect(svg).toContain('fill="#FFE4E6"')
    expect(svg).toContain('需求 &lt;A&gt;')
    expect(svg).toContain('第二行')
    expect(svg).toContain('marker-end="url(#board-arrow)"')
    expect(svg).toContain('流向 &amp; 依赖')
    expect(svg).toContain('<line x1="60" y1="50" x2="250" y2="120"')
  })

  it('导出空画板返回 320×160 空白画布', () => {
    const svg = boardToSvg(createBoardDoc('空'))
    expect(svg).toContain('width="320" height="160"')
    expect(svg).toContain('viewBox="0 0 320 160"')
    expect(svg).not.toContain('<g>')
  })
})

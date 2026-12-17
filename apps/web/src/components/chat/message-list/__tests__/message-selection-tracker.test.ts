// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerMessageSelectionListener } from '../message-selection-tracker'

function stubSelection(anchorNode: Node | null, text: string): void {
  vi.spyOn(window, 'getSelection').mockReturnValue({
    isCollapsed: anchorNode === null,
    anchorNode,
    toString: () => text,
  } as unknown as Selection)
}

function mountArea(text = '正文内容') {
  const area = document.createElement('div')
  const leaf = document.createElement('span')
  leaf.textContent = text
  area.appendChild(leaf)
  document.body.appendChild(area)
  return { area, leaf }
}

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('消息选区追踪器(全局单监听)', () => {
  it('多条消息只挂一个 document selectionchange,且只通知当前归属与上一个归属', () => {
    const addSpy = vi.spyOn(document, 'addEventListener')
    const removeSpy = vi.spyOn(document, 'removeEventListener')
    const a = mountArea('A 正文')
    const b = mountArea('B 正文')
    const c = mountArea('C 正文')
    const seenA: Array<string | null> = []
    const seenB: Array<string | null> = []
    const seenC: Array<string | null> = []

    const offA = registerMessageSelectionListener(a.area, (text) => seenA.push(text))
    const offB = registerMessageSelectionListener(b.area, (text) => seenB.push(text))
    const offC = registerMessageSelectionListener(c.area, (text) => seenC.push(text))

    expect(
      addSpy.mock.calls.filter(([type]) => type === 'selectionchange'),
    ).toHaveLength(1)

    stubSelection(b.leaf.firstChild, '选中的 B 文本')
    document.dispatchEvent(new Event('selectionchange'))
    expect(seenB).toEqual(['选中的 B 文本'])
    expect(seenA).toEqual([])
    expect(seenC).toEqual([])

    // 同一归属内文本变化:只更新 B,不再扫/唤醒其它消息
    stubSelection(b.leaf, '选中的 B 更长文本')
    document.dispatchEvent(new Event('selectionchange'))
    expect(seenB).toEqual(['选中的 B 文本', '选中的 B 更长文本'])
    expect(seenA).toEqual([])
    expect(seenC).toEqual([])

    // 移到 A:先清空旧归属 B,再设置新归属 A
    stubSelection(a.leaf.firstChild, 'A 的一段')
    document.dispatchEvent(new Event('selectionchange'))
    expect(seenB).toEqual(['选中的 B 文本', '选中的 B 更长文本', null])
    expect(seenA).toEqual(['A 的一段'])

    // 选区折叠/离开所有消息:只清空 A;再触发空选区不再通知任何消息
    stubSelection(null, '')
    document.dispatchEvent(new Event('selectionchange'))
    document.dispatchEvent(new Event('selectionchange'))
    expect(seenA).toEqual(['A 的一段', null])
    expect(seenB.filter((x) => x === null)).toHaveLength(1)
    expect(seenC).toEqual([])

    offA()
    offB()
    offC()
    expect(
      removeSpy.mock.calls.filter(([type]) => type === 'selectionchange'),
    ).toHaveLength(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

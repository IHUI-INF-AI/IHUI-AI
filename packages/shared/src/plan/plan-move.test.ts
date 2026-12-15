// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { moveStepInList } from './index'

describe('moveStepInList（Web/RN 共用一份）', () => {
  it('下移一位：与后一项交换', () => {
    expect(moveStepInList(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c'])
  })

  it('上移一位：与前一项交换', () => {
    expect(moveStepInList(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b'])
  })

  it('首项上移与末项下移都原样返回（不抛错）', () => {
    const list = ['a', 'b', 'c']
    expect(moveStepInList(list, 0, -1)).toBe(list)
    expect(moveStepInList(list, 2, 1)).toBe(list)
  })

  it('越界下标原样返回', () => {
    const list = ['a', 'b']
    expect(moveStepInList(list, 5, -1)).toBe(list)
    expect(moveStepInList(list, -1, 1)).toBe(list)
  })

  it('不修改入参数组（返回新数组）', () => {
    const list = ['a', 'b', 'c']
    const next = moveStepInList(list, 1, 1)
    expect(list).toEqual(['a', 'b', 'c'])
    expect(next).not.toBe(list)
    expect(next).toEqual(['a', 'c', 'b'])
  })

  it('对象元素按引用交换，不做深拷贝', () => {
    const first = { id: '1' }
    const second = { id: '2' }
    const next = moveStepInList([first, second], 0, 1)
    expect(next[0]).toBe(second)
    expect(next[1]).toBe(first)
  })
})

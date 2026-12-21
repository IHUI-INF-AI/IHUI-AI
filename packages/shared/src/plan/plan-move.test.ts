// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { addStepToList, moveStepInList, removeStepFromList, updateStepInList } from './index'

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

describe('步骤列表增删改（Web/RN 共用一份）', () => {
  it('追加步骤返回新数组且不改原数组', () => {
    const list = [{ title: 'a' }]
    const next = addStepToList(list, { title: 'b' })
    expect(next).toEqual([{ title: 'a' }, { title: 'b' }])
    expect(list).toEqual([{ title: 'a' }])
  })
  it('移除步骤按下标过滤，越界原样返回', () => {
    expect(removeStepFromList(['a', 'b', 'c'], 1)).toEqual(['a', 'c'])
    const list = ['a']
    expect(removeStepFromList(list, 5)).toBe(list)
  })
  it('更新步骤只合并目标下标且不改原对象', () => {
    const list = [
      { title: 'a', done: false },
      { title: 'b', done: false },
    ]
    const next = updateStepInList(list, 1, { done: true })
    expect(next).toEqual([
      { title: 'a', done: false },
      { title: 'b', done: true },
    ])
    expect(list[1]?.done).toBe(false)
    expect(updateStepInList(list, 9, { done: true })).toBe(list)
  })
})

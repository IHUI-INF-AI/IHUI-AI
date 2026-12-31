// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍‌‌​​‌‌‌​‌​​‌​‌‌‌​‍‍​‌‌​‌‌‌‌‍‍​‌​‌​​‌‌‍‍​‌​​‌​​‌‍‍​‌​​‌‌‌‌‍‍​‌‍‍‌​‌‌‌​‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌​​‌‌‌‌‍‍​‌​​‌​‍‍​‌‌‌​‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​‌‌‌‌‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌‌‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  canRedo,
  canUndo,
  DEFAULT_HISTORY_LIMIT,
  emptyHistoryStack,
  pushHistory,
  redoHistory,
  undoHistory,
} from '../history-stack'

describe('historyStack', () => {
  it('空栈不可撤销 / 重做', () => {
    const stack = emptyHistoryStack<string>()
    expect(canUndo(stack)).toBe(false)
    expect(canRedo(stack)).toBe(false)
    expect(undoHistory(stack, 'x')).toBeNull()
    expect(redoHistory(stack, 'x')).toBeNull()
  })

  it('提交变更:前一快照入 past,清空 future', () => {
    let stack = emptyHistoryStack<string>()
    stack = pushHistory(stack, 'v1')
    stack = pushHistory(stack, 'v2')
    expect(stack.past).toEqual(['v1', 'v2'])
    expect(stack.future).toEqual([])
    expect(canUndo(stack)).toBe(true)
    expect(canRedo(stack)).toBe(false)
  })

  it('撤销回到上一状态,当前快照进 future;再重做前进', () => {
    let stack = emptyHistoryStack<string>()
    stack = pushHistory(stack, 'v1')
    stack = pushHistory(stack, 'v2')

    const undo1 = undoHistory(stack, 'v3')
    expect(undo1?.state).toBe('v2')
    expect(undo1?.stack.future).toEqual(['v3'])

    const redo1 = redoHistory(undo1!.stack, 'v2')
    expect(redo1?.state).toBe('v3')
    expect(redo1?.stack.future).toEqual([])
    expect(redo1?.stack.past).toEqual(['v1', 'v2'])
  })

  it('连续撤销与重做的快照顺序正确', () => {
    let stack = emptyHistoryStack<number>()
    for (let v = 1; v <= 4; v += 1) stack = pushHistory(stack, v)

    const u1 = undoHistory(stack, 5)
    expect(u1!.state).toBe(4)
    const u2 = undoHistory(u1!.stack, 4)
    expect(u2!.state).toBe(3)
    expect(u2!.stack.past).toEqual([1, 2])
    expect(u2!.stack.future).toEqual([4, 5])

    const r1 = redoHistory(u2!.stack, 3)
    expect(r1!.state).toBe(4)
    const r2 = redoHistory(r1!.stack, 4)
    expect(r2!.state).toBe(5)
  })

  it('新分支提交后清空旧重做历史', () => {
    let stack = emptyHistoryStack<string>()
    stack = pushHistory(stack, 'v1')
    stack = pushHistory(stack, 'v2')
    const undo = undoHistory(stack, 'v3')
    // 在撤销后的分支上继续编辑,旧 future 被清空
    const next = pushHistory(undo!.stack, 'v2')
    expect(next.future).toEqual([])
    expect(canRedo(next)).toBe(false)
  })

  it('past 条数受上限约束,超出丢弃最早快照', () => {
    let stack = emptyHistoryStack<number>()
    for (let v = 1; v <= 8; v += 1) stack = pushHistory(stack, v, 3)
    // 上限 3:past 保留最近 2 条(plus 当前压入位)
    expect(stack.past).toEqual([6, 7, 8])
    expect(canUndo(stack)).toBe(true)
  })

  it('默认上限与既有面板口径一致', () => {
    expect(DEFAULT_HISTORY_LIMIT).toBe(50)
  })
})

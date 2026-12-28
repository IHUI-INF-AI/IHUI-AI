// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { toMasterRunSteps, type RunLogItemLike } from '../run-steps'

describe('toMasterRunSteps（运行日志 → 执行步骤，三端单一映射）', () => {
  it('只认 type=step：其他类型一律跳过；空/缺失输入返回空数组', () => {
    expect(toMasterRunSteps(undefined)).toEqual([])
    expect(toMasterRunSteps(null)).toEqual([])
    expect(toMasterRunSteps([])).toEqual([])
    const items: RunLogItemLike[] = [
      { type: 'started', payload: { agent: 'a1' } },
      { type: 'artifact', payload: { agent: 'a2' } },
      { type: 'error', payload: { agent: 'a3' } },
    ]
    expect(toMasterRunSteps(items)).toEqual([])
  })

  it('坏载荷不冒充：null / 数组 / 字符串跳过；空对象仍是发生过的一步，保留', () => {
    const items: RunLogItemLike[] = [
      { type: 'step', payload: null },
      { type: 'step', payload: ['not', 'an', 'object'] },
      { type: 'step', payload: 'oops' },
      { type: 'step', payload: {} },
      { type: 'step', payload: { agent: 'ok' } },
    ]
    // `{}` 不丢：日志里这一步确实发生过，只是没有可展示的字段（屏内按「步骤 N」兜底）。
    expect(toMasterRunSteps(items)).toEqual([{}, { agent: 'ok' }])
  })

  it('完整字段映射并保持原序', () => {
    const items: RunLogItemLike[] = [
      {
        type: 'step',
        payload: { agent: '甲', status: 'succeeded', durationMs: 1200, runId: 'r-1' },
      },
      { type: 'step', payload: { agent: '乙', status: 'running', runId: 'r-2' } },
    ]
    expect(toMasterRunSteps(items)).toEqual([
      { agent: '甲', status: 'succeeded', durationMs: 1200, runId: 'r-1' },
      { agent: '乙', status: 'running', runId: 'r-2' },
    ])
  })

  it('durationMs 只收非负有限数：负数 / NaN / Infinity / 字符串都丢弃', () => {
    const items: RunLogItemLike[] = [
      { type: 'step', payload: { durationMs: -1 } },
      { type: 'step', payload: { durationMs: Number.NaN } },
      { type: 'step', payload: { durationMs: Number.POSITIVE_INFINITY } },
      { type: 'step', payload: { durationMs: '800' } },
      { type: 'step', payload: { durationMs: 0 } },
    ]
    expect(toMasterRunSteps(items)).toEqual([{}, {}, {}, {}, { durationMs: 0 }])
  })

  it('字符串字段空串/纯空白丢弃，不写入视图', () => {
    const items: RunLogItemLike[] = [
      { type: 'step', payload: { agent: '', status: '   ', runId: '  ' } },
    ]
    expect(toMasterRunSteps(items)).toEqual([{}])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

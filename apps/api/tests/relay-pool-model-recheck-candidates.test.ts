// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * 号池 down 模型复测候选过滤单测(2027-01-01):
 * 处于共享冷却(通用/额度)中的账号不能参与复测,否则会拿注定失败的号探测,
 * 把本来可用的模型继续判 down 再隐藏 20 分钟。
 */
import { describe, expect, it } from 'vitest'
import { excludeCoolingRecheckRows } from '../src/services/relay-pool-model-recheck.js'

describe('excludeCoolingRecheckRows', () => {
  it('剔除通用冷却与额度冷却中的账号,保留可探测账号', () => {
    const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]
    const future = Date.now() + 60_000
    const kept = excludeCoolingRecheckRows(rows, {
      account: new Map([['a', future]]),
      credit: new Map([['b', future]]),
    })
    expect(kept.map((r) => r.id)).toEqual(['c', 'd'])
  })

  it('全员冷却时返回空数组(本轮不探测)', () => {
    const rows = [{ id: 'a' }, { id: 'b' }]
    const future = Date.now() + 60_000
    const kept = excludeCoolingRecheckRows(rows, {
      account: new Map([['a', future]]),
      credit: new Map([['b', future]]),
    })
    expect(kept).toEqual([])
  })
})

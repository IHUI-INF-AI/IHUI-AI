// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 全员体检的结论口径：只测 verdictOf 这一枚纯函数。
 *
 * 为什么单拎出来测：红黄绿三档一旦算错，用户看到的「一切正常」就是假的。
 * 四档的边界（零运行、连续失败、成功率 60% 线）必须逐条钉死。
 */
import { describe, expect, it } from 'vitest'

import { verdictOf } from '../agent-registry-runs-service.js'

describe('verdictOf — 四档体检结论', () => {
  it('窗口内一次没跑 → idle，不能算健康', () => {
    const r = verdictOf({ total: 0, succeeded: 0, failed: 0, recent: [] })
    expect(r.verdict).toBe('idle')
    expect(r.reason).toContain('没派过活')
  })

  it('零失败 → healthy，并带出跑了几次', () => {
    const r = verdictOf({ total: 4, succeeded: 4, failed: 0, recent: ['succeeded', 'succeeded'] })
    expect(r.verdict).toBe('healthy')
    expect(r.reason).toBe('4 次全成')
  })

  it('最近两次连着失败 → critical', () => {
    const r = verdictOf({
      total: 5,
      succeeded: 3,
      failed: 2,
      recent: ['failed', 'failed', 'succeeded'],
    })
    expect(r.verdict).toBe('critical')
    expect(r.reason).toContain('连着没成')
  })

  it('成功率 60% 是分水岭：低于它才判 critical', () => {
    const below = verdictOf({
      total: 5,
      succeeded: 2,
      failed: 3,
      recent: ['failed', 'succeeded', 'succeeded'],
    })
    expect(below.verdict).toBe('critical')

    const at = verdictOf({
      total: 5,
      succeeded: 3,
      failed: 2,
      recent: ['failed', 'succeeded', 'succeeded'],
    })
    expect(at.verdict).toBe('watch')
  })

  it('中途取消不算失败，不触发连败判据', () => {
    const r = verdictOf({
      total: 4,
      succeeded: 1,
      failed: 1,
      recent: ['canceled', 'failed', 'succeeded'],
    })
    // 去掉取消后是 [failed, succeeded] → 不是连败；成功率 50% < 60% → critical
    expect(r.verdict).toBe('critical')
    expect(r.reason).toContain('成功率')
  })

  it('有失败但整体撑得住 → watch，不写成 critical', () => {
    const r = verdictOf({
      total: 10,
      succeeded: 9,
      failed: 1,
      recent: ['failed', 'succeeded', 'succeeded'],
    })
    expect(r.verdict).toBe('watch')
    expect(r.reason).toContain('90%')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

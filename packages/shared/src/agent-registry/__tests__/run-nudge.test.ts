// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'

import { pickFinishedRunsSince, pickRecentFailedRun } from '../run-nudge'

describe('run-nudge', () => {
  it('水位之后终态的顶层运行新到旧排，子运行/未终态/旧水位都不算', () => {
    const runs = [
      { id: 'old', status: 'succeeded', endedAt: '2026-12-16T01:00:00.000Z' },
      { id: 'new1', status: 'failed', endedAt: '2026-12-16T03:00:00.000Z' },
      { id: 'new2', status: 'succeeded', endedAt: '2026-12-16T04:00:00.000Z' },
      { id: 'child', status: 'succeeded', endedAt: '2026-12-16T05:00:00.000Z', parentRunId: 'p1' },
      { id: 'run', status: 'running', endedAt: null },
    ]
    const since = Date.parse('2026-12-16T02:00:00.000Z')
    expect(pickFinishedRunsSince(runs, since).map((run) => run.id)).toEqual(['new2', 'new1'])
  })

  it('最近失败只挑 24 小时内的顶层 failed，endedAt 缺失退到 createdAt', () => {
    const now = Date.parse('2026-12-17T09:00:00.000Z')
    const recent = pickRecentFailedRun(
      [
        { id: 'child', status: 'failed', parentRunId: 'p1', endedAt: '2026-12-17T08:00:00.000Z' },
        { id: 'old', status: 'failed', endedAt: '2026-12-15T08:00:00.000Z' },
        { id: 'fallback', status: 'failed', createdAt: '2026-12-17T08:00:00.000Z' },
      ],
      now,
    )
    expect(recent?.id).toBe('fallback')
    expect(
      pickRecentFailedRun(
        [{ id: 'ok', status: 'succeeded', endedAt: '2026-12-17T08:00:00.000Z' }],
        now,
      ),
    ).toBeNull()
  })
})

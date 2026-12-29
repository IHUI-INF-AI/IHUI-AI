// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'

import {
  computeMorningBriefStats,
  MORNING_BRIEF_ALL_OK_KEY,
  MORNING_BRIEF_FAILED_KEY,
  morningBriefDetail,
  morningDayKey,
} from '../morning-brief'

describe('morning-brief', () => {
  const now = new Date(2026, 11, 17, 9, 0, 0)
  const yesterday = new Date(2026, 11, 16, 15, 0, 0).toISOString()
  const today = new Date(2026, 11, 17, 8, 0, 0).toISOString()

  it('只统计昨天结束的顶层运行，子运行 / 今天 / 无效时间都不算', () => {
    const stats = computeMorningBriefStats(
      [
        { status: 'succeeded', endedAt: yesterday },
        { status: 'failed', endedAt: yesterday },
        { status: 'succeeded', endedAt: yesterday, parentRunId: 'parent-1' },
        { status: 'succeeded', endedAt: today },
        { status: 'succeeded', endedAt: 'not-a-date' },
        { status: 'running', endedAt: null },
      ],
      now,
    )
    expect(stats).toEqual({ total: 2, failed: 1 })
  })

  it('昨天一件没跑返回 null（不拿 0 冒充很平静）', () => {
    expect(computeMorningBriefStats([{ status: 'succeeded', endedAt: today }], now)).toBeNull()
    expect(computeMorningBriefStats([], now)).toBeNull()
  })

  it('正文把总数与失败数交给当前语言词条，有失败与全成走不同键', () => {
    const calls: Array<[string, Record<string, string | number> | undefined]> = []
    const t = (key: string, values?: Record<string, string | number>) => {
      calls.push([key, values])
      return key
    }
    expect(morningBriefDetail({ total: 3, failed: 1 }, t)).toBe(MORNING_BRIEF_FAILED_KEY)
    expect(morningBriefDetail({ total: 3, failed: 0 }, t)).toBe(MORNING_BRIEF_ALL_OK_KEY)
    expect(calls).toEqual([
      [MORNING_BRIEF_FAILED_KEY, { total: 3, failed: 1 }],
      [MORNING_BRIEF_ALL_OK_KEY, { total: 3 }],
    ])
  })

  it('本地自然日键为 年-月-日', () => {
    expect(morningDayKey(new Date(2026, 0, 5))).toBe('2026-1-5')
  })
})

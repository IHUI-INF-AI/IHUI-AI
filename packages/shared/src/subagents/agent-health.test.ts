// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 智能体体检判据钉（2026-12-07 跨端单源）。
 * 边界逐条钉住：样本不足不判病、刚好达阈值才判、从未派单不评价。
 */
import { describe, expect, it } from 'vitest'

import { DORMANT_MIN_DAYS, WATCH_MIN_RUNS_7D, judgeAgentHealth } from '../super-agent/agent-health'
const NOW = Date.parse('2026-12-07T12:00:00.000Z')
const DAY = 86_400_000

function isoDaysAgo(days: number): string {
  return new Date(NOW - days * DAY).toISOString()
}

describe('judgeAgentHealth', () => {
  it('从未派过单：返回 null，不硬塞标签', () => {
    expect(
      judgeAgentHealth({
        runsTotal: 0,
        runs7d: 0,
        successRate: null,
        lastRunAt: null,
        now: NOW,
      }),
    ).toBeNull()
  })

  it('样本不足（近 7 天 2 次全败）不判病', () => {
    expect(
      judgeAgentHealth({
        runsTotal: 2,
        runs7d: WATCH_MIN_RUNS_7D - 1,
        successRate: 0,
        lastRunAt: isoDaysAgo(0),
        now: NOW,
      }),
    ).toBeNull()
  })

  it('刚好达样本门槛且成功率不足一半：判需关注并带百分比', () => {
    const health = judgeAgentHealth({
      runsTotal: 5,
      runs7d: WATCH_MIN_RUNS_7D,
      successRate: 0.33,
      lastRunAt: isoDaysAgo(0),
      now: NOW,
    })
    expect(health?.level).toBe('watch')
    expect(health?.label).toContain('33%')
    expect(health?.successPct).toBe(33)
    expect(health?.runs7d).toBe(WATCH_MIN_RUNS_7D)
  })

  it('成功率为一半不判病（严格小于阈值）', () => {
    expect(
      judgeAgentHealth({
        runsTotal: 8,
        runs7d: 6,
        successRate: 0.5,
        lastRunAt: isoDaysAgo(1),
        now: NOW,
      }),
    ).toBeNull()
  })

  it('需关注优先于沉睡（两条都命中时报更急的）', () => {
    const health = judgeAgentHealth({
      runsTotal: 10,
      runs7d: 4,
      successRate: 0.2,
      lastRunAt: isoDaysAgo(DORMANT_MIN_DAYS + 5),
      now: NOW,
    })
    expect(health?.level).toBe('watch')
  })

  it('刚好达沉睡门槛算沉睡，差一天不算', () => {
    const dormant = judgeAgentHealth({
      runsTotal: 3,
      runs7d: 0,
      successRate: 1,
      lastRunAt: isoDaysAgo(DORMANT_MIN_DAYS),
      now: NOW,
    })
    expect(dormant?.level).toBe('dormant')
    expect(dormant?.label).toContain(String(DORMANT_MIN_DAYS))
    expect(dormant?.dormantDays).toBe(DORMANT_MIN_DAYS)

    expect(
      judgeAgentHealth({
        runsTotal: 3,
        runs7d: 0,
        successRate: 1,
        lastRunAt: isoDaysAgo(DORMANT_MIN_DAYS - 1),
        now: NOW,
      }),
    ).toBeNull()
  })

  it('最近派单时间非法：当作未判定，不判沉睡', () => {
    expect(
      judgeAgentHealth({
        runsTotal: 3,
        runs7d: 0,
        successRate: 1,
        lastRunAt: 'broken-date',
        now: NOW,
      }),
    ).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

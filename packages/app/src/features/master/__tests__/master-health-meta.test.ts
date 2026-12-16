// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  formatHealthRate,
  parseMasterHealthPayload,
  sortMasterHealthRows,
  type MasterHealthRow,
} from '../master-health-meta'

function row(patch: Partial<MasterHealthRow>): MasterHealthRow {
  return {
    definitionId: 'd1',
    displayName: '代码助手',
    name: 'coder',
    scope: 'user',
    definitionStatus: 'active',
    total: 0,
    succeeded: 0,
    failed: 0,
    inFlight: 0,
    successRate: 0,
    avgDurationMs: null,
    lastRunAt: null,
    lastFailedAt: null,
    lastErrorCode: null,
    lastErrorMessage: null,
    verdict: 'idle',
    reason: '还没派过活',
    ...patch,
  }
}

describe('master-health-meta', () => {
  it('parseMasterHealthPayload 收窄合法返回体', () => {
    const parsed = parseMasterHealthPayload({
      windowDays: 7,
      since: '2026-12-09',
      generatedAt: '2026-12-16T00:00:00Z',
      counts: { agents: 1, healthy: 0, watch: 1, critical: 0, idle: 0 },
      rows: [row({ verdict: 'watch', total: 5 })],
    })
    expect(parsed?.windowDays).toBe(7)
    expect(parsed?.counts.watch).toBe(1)
    expect(parsed?.rows).toHaveLength(1)
  })

  it('parseMasterHealthPayload 形状不对时返回 null（按读不到处理）', () => {
    expect(parseMasterHealthPayload(null)).toBeNull()
    expect(parseMasterHealthPayload({ counts: { agents: 0 } })).toBeNull()
    expect(parseMasterHealthPayload({ rows: [] })).toBeNull()
  })

  it('sortMasterHealthRows 按需处置→留意→正常→未参战排序，同级失败多者靠前', () => {
    const sorted = sortMasterHealthRows([
      row({ definitionId: 'idle', verdict: 'idle' }),
      row({ definitionId: 'ok', verdict: 'healthy' }),
      row({ definitionId: 'w1', verdict: 'watch', failed: 1 }),
      row({ definitionId: 'c1', verdict: 'critical', failed: 2 }),
      row({ definitionId: 'w2', verdict: 'watch', failed: 3 }),
    ])
    expect(sorted.map((item) => item.definitionId)).toEqual(['c1', 'w2', 'w1', 'ok', 'idle'])
  })

  it('formatHealthRate 没跑过不给百分比，跑过才换算', () => {
    expect(formatHealthRate(row({ total: 0 }))).toBe('')
    expect(formatHealthRate(row({ total: 4, successRate: 0.75 }))).toBe('75%')
    expect(formatHealthRate(row({ total: 4, successRate: 75 }))).toBe('75%')
  })
})
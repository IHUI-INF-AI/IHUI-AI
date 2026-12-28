// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 卡片战绩行判据（2026-12-14）。
 *
 * 一句话的事也要钉住：这里的每个字都直接来自接口数字，
 * 一旦把 0..1 的成功率当百分数算，卡片上会长期挂着「成功率 0%」的假数据。
 */
import { describe, expect, it } from 'vitest'

import { statsLineOf as statsLineOfRaw } from '../created-agents-card-meta'

// 2026-12-18 收编：statsLineOf 已迁 i18n（第二参 t）。判据面不变（仍逐字钉中文输出），
// 这里给一枚与线上 zh-CN 同文案的替身，避免用例缺第二参编译不过。
const ZH_STATS: Record<string, string> = {
  statsNever: '还没派过活',
  stats7d: '7 天 {count} 次',
  statsSuccess: '成功率 {pct}%',
  statsLast: '最近 {time}',
  lastSucceeded: '上次跑成了',
  lastFailed: '上次没跑成',
  lastTimeout: '上次超时',
  lastCanceled: '上次被取消',
  lastPaused: '上次停在半路',
  lastBlocked: '上次卡在等你确认',
}
const tCard = (key: string, values?: Record<string, string | number>): string =>
  (ZH_STATS[key] ?? key).replace(/\{(\w+)\}/g, (_m, k: string) => String(values?.[k] ?? ''))
const statsLineOf = (stats: Parameters<typeof statsLineOfRaw>[0]): string => statsLineOfRaw(stats, tCard)

const lastRunAt = '2026-12-13T22:29:20.060Z'

describe('statsLineOf', () => {
  it('没有战绩不说话，但也不冒充 0%', () => {
    expect(statsLineOf(undefined)).toBe('还没派过活')
    expect(statsLineOf(null)).toBe('还没派过活')
  })

  it('一次都没跑过等于还没派过活', () => {
    expect(
      statsLineOf({ runs7d: 0, runsTotal: 0, successRate: 0, lastRunAt: null }),
    ).toBe('还没派过活')
  })

  it('成功率按 0..1 小数换算成百分数', () => {
    const line = statsLineOf({ runs7d: 5, runsTotal: 5, successRate: 0.2, lastRunAt })
    expect(line).toBe('7 天 5 次 · 成功率 20% · 最近 12/14')
  })

  it('100% 不写成 1%', () => {
    const line = statsLineOf({ runs7d: 3, runsTotal: 9, successRate: 1, lastRunAt })
    expect(line).toContain('成功率 100%')
  })

  it('最近一次时间缺失就只报次数与成功率', () => {
    const line = statsLineOf({ runs7d: 2, runsTotal: 2, successRate: 0.5, lastRunAt: null })
    expect(line).toBe('7 天 2 次 · 成功率 50%')
  })

  it('时间戳不合法时不拼出「最近 」这种半句', () => {
    const line = statsLineOf({ runs7d: 1, runsTotal: 1, successRate: 0, lastRunAt: 'not-a-date' })
    expect(line).toBe('7 天 1 次 · 成功率 0%')
  })

  it('上次结局是要紧的一句话，跑没跑成直接写出来', () => {
    expect(
      statsLineOf({
        runs7d: 5,
        runsTotal: 5,
        successRate: 0.8,
        lastRunAt,
        lastRunStatus: 'failed',
      }),
    ).toBe('7 天 5 次 · 成功率 80% · 最近 12/14 · 上次没跑成')
    expect(
      statsLineOf({ runs7d: 5, runsTotal: 5, successRate: 1, lastRunAt, lastRunStatus: 'succeeded' }),
    ).toContain('上次跑成了')
    expect(
      statsLineOf({ runs7d: 2, runsTotal: 2, successRate: 1, lastRunAt, lastRunStatus: 'timeout' }),
    ).toContain('上次超时')
  })

  it('还在跑或状态没回时不抢话，也不猜结局', () => {
    expect(
      statsLineOf({ runs7d: 2, runsTotal: 2, successRate: 1, lastRunAt, lastRunStatus: 'running' }),
    ).toBe('7 天 2 次 · 成功率 100% · 最近 12/14')
    expect(
      statsLineOf({ runs7d: 2, runsTotal: 2, successRate: 1, lastRunAt, lastRunStatus: null }),
    ).toBe('7 天 2 次 · 成功率 100% · 最近 12/14')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

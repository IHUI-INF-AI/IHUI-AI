// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  NEWS_ADAPTIVE_WINDOW_DAYS,
  computeAdaptiveFetchIntervalMinutes,
  computeNewsAdaptiveFetchDecision,
} from '../source-adaptive'

describe('信源自适应抓取频率 2.0', () => {
  it('普通编辑信源按近 7 天产出分三档，最短 15 分钟、最长 60 分钟', () => {
    const high = computeNewsAdaptiveFetchDecision({
      kind: 'rss',
      participationMode: 'editorial',
      articles7d: 20,
      activeDays7d: 6,
    })
    expect(high).toMatchObject({ intervalMinutes: 15, bucket: 'high', windowDays: 7, minMinutes: 15, maxMinutes: 60 })
    expect(high.reason).toContain('近 7 天产出 20 篇')

    const byActiveDays = computeNewsAdaptiveFetchDecision({
      kind: 'rss',
      articles7d: 10,
      activeDays7d: 5,
    })
    expect(byActiveDays.intervalMinutes).toBe(15)

    expect(computeNewsAdaptiveFetchDecision({ kind: 'rss', articles7d: 4, activeDays7d: 2 }).intervalMinutes).toBe(30)
    expect(computeNewsAdaptiveFetchDecision({ kind: 'json_list', articles7d: 1, activeDays7d: 1 })).toMatchObject({
      intervalMinutes: 60,
      bucket: 'low',
    })
    expect(computeNewsAdaptiveFetchDecision({ kind: 'rss', articles7d: 0, activeDays7d: 0 })).toMatchObject({
      intervalMinutes: 60,
      bucket: 'quiet',
    })
  })

  it('网页列表抓取成本更高，最短 30 分钟', () => {
    const decision = computeNewsAdaptiveFetchDecision({
      kind: 'web_list',
      articles7d: 30,
      activeDays7d: 7,
    })
    expect(decision.intervalMinutes).toBe(30)
    expect(decision.reason).toContain('30 分钟')
  })

  it('热度信号信源按 60 / 120 / 180 分钟低频抓取', () => {
    expect(computeNewsAdaptiveFetchDecision({ kind: 'json_list', participationMode: 'hot_signal', articles7d: 0 })).toMatchObject({
      intervalMinutes: 180,
      bucket: 'hot',
    })
    expect(computeNewsAdaptiveFetchDecision({ kind: 'json_list', participationMode: 'hot_signal', articles7d: 1 }).intervalMinutes).toBe(120)
    expect(computeNewsAdaptiveFetchDecision({ kind: 'json_list', participationMode: 'hot_signal', articles7d: 4 }).intervalMinutes).toBe(60)
    expect(computeNewsAdaptiveFetchDecision({ kind: 'x_search', articles7d: 0 }).intervalMinutes).toBe(180)
  })

  it('抓取失败固定 60 分钟重试；缺少 7 日统计时回退单轮新增量', () => {
    expect(computeNewsAdaptiveFetchDecision({ fetchFailed: true, articles7d: 99 })).toMatchObject({
      intervalMinutes: 60,
      bucket: 'failed',
    })
    expect(computeAdaptiveFetchIntervalMinutes({ inserted: 5 })).toBe(15)
    expect(computeAdaptiveFetchIntervalMinutes({ inserted: 2 })).toBe(30)
    expect(computeAdaptiveFetchIntervalMinutes({ inserted: 1 })).toBe(60)
    expect(computeAdaptiveFetchIntervalMinutes({ inserted: 0 })).toBe(60)
    expect(NEWS_ADAPTIVE_WINDOW_DAYS).toBe(7)
  })
})

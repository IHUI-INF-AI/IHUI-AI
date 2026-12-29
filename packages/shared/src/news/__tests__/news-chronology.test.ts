// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  NEWS_CHRONOLOGY_OPTIONS,
  orderNewsStoryDevelopments,
  orderNewsStoryTimeline,
} from '../intelligence'

type TimelineFixture = { id: string; publishedAt: string | null }
type DevelopmentFixture = { id: string; firstReportAt: string | null }

describe('资讯事件双时间线排序', () => {
  it('报道时间线稳定排序：缺时间与非法时间沉底，且不修改原数组', () => {
    const items: TimelineFixture[] = [
      { id: 'latest-a', publishedAt: '2026-12-20T10:00:00.000Z' },
      { id: 'missing', publishedAt: null },
      { id: 'older', publishedAt: '2026-12-18T10:00:00.000Z' },
      { id: 'latest-b', publishedAt: '2026-12-20T10:00:00.000Z' },
      { id: 'invalid', publishedAt: 'not-a-date' },
      { id: 'middle', publishedAt: '2026-12-19T10:00:00.000Z' },
    ]
    const snapshot = items.map((item) => item.id)

    expect(orderNewsStoryTimeline(items, 'newest').map((item) => item.id)).toEqual([
      'latest-a',
      'latest-b',
      'middle',
      'older',
      'missing',
      'invalid',
    ])
    expect(orderNewsStoryTimeline(items, 'oldest').map((item) => item.id)).toEqual([
      'older',
      'middle',
      'latest-a',
      'latest-b',
      'missing',
      'invalid',
    ])
    expect(items.map((item) => item.id)).toEqual(snapshot)
  })

  it('核心进展按首次报道时间同步正序/倒序，同时间保持原顺序', () => {
    const items: DevelopmentFixture[] = [
      { id: 'dev-new-1', firstReportAt: '2026-12-20T08:00:00.000Z' },
      { id: 'dev-null', firstReportAt: null },
      { id: 'dev-old', firstReportAt: '2026-12-17T08:00:00.000Z' },
      { id: 'dev-new-2', firstReportAt: '2026-12-20T08:00:00.000Z' },
    ]

    expect(orderNewsStoryDevelopments(items, 'newest').map((item) => item.id)).toEqual([
      'dev-new-1',
      'dev-new-2',
      'dev-old',
      'dev-null',
    ])
    expect(orderNewsStoryDevelopments(items, 'oldest').map((item) => item.id)).toEqual([
      'dev-old',
      'dev-new-1',
      'dev-new-2',
      'dev-null',
    ])
  })

  it('排序选项口径唯一且与默认方向一致', () => {
    expect(NEWS_CHRONOLOGY_OPTIONS).toEqual([
      { value: 'newest', label: '最新在前' },
      { value: 'oldest', label: '最早在前' },
    ])
    const items: TimelineFixture[] = [
      { id: 'old', publishedAt: '2026-12-18T00:00:00.000Z' },
      { id: 'new', publishedAt: '2026-12-20T00:00:00.000Z' },
    ]
    expect(orderNewsStoryTimeline(items).map((item) => item.id)).toEqual(['new', 'old'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

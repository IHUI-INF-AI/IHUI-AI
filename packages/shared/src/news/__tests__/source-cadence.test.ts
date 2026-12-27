// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildNewsSourceWeeklyReport,
  evaluateNewsSourceCadence,
  type NewsSourceWeeklyItem,
} from '../source-cadence'

const NOW = '2026-12-21T10:00:00+08:00'

function dayIso(offsetDays: number): string {
  // 北京时间每天中午 12:00，避免跨日边界歧义
  return new Date(Date.UTC(2026, 11, 21 - offsetDays, 4, 0, 0)).toISOString()
}

function article(offsetDays: number, extra: { publishedOffset?: number | null; firstImportBatch?: boolean } = {}) {
  return {
    publishedAt: extra.publishedOffset === null ? null : dayIso(extra.publishedOffset ?? offsetDays),
    fetchedAt: dayIso(offsetDays),
    firstImportBatch: extra.firstImportBatch,
  }
}

describe('信源自身更新节奏与 7 天无新内容分类', () => {
  it('静默天数超过自身节奏 4 倍判为超出节奏，并排在周报最前', () => {
    const result = evaluateNewsSourceCadence({
      now: NOW,
      totalArticles: 4,
      articles: [30, 27, 25, 22].map((offset) => article(offset)),
    })
    expect(result.status).toBe('overdue')
    expect(result.silent7d).toBe(true)
    expect(result.listed).toBe(true)
    expect(result.productionDays90d).toBe(4)
    expect(result.cadenceDays).toBe(3)
    expect(result.overdueThresholdDays).toBe(12)
    expect(result.silentDays).toBe(22)
    expect(result.overdueRatio).toBe(1.83)
    expect(result.reason).toContain('已静默 22 天')
  })

  it('静默但在自身节奏 4 倍阈值内不列出；近 7 天有更新判为活跃', () => {
    const within = evaluateNewsSourceCadence({
      now: NOW,
      totalArticles: 4,
      articles: [17, 14, 12, 9].map((offset) => article(offset)),
    })
    expect(within).toMatchObject({ status: 'within_rhythm', silent7d: true, listed: false, cadenceDays: 3, silentDays: 9 })

    const active = evaluateNewsSourceCadence({
      now: NOW,
      totalArticles: 4,
      articles: [16, 13, 11, 6].map((offset) => article(offset)),
    })
    expect(active.status).toBe('active')
    expect(active.silent7d).toBe(false)
    expect(active.listed).toBe(false)
  })

  it('首次导入只算发现当天一天，不按发布时间往回铺成多次产出', () => {
    const result = evaluateNewsSourceCadence({
      now: NOW,
      totalArticles: 4,
      articles: [80, 60, 40, 20].map((offset) => article(10, { publishedOffset: offset, firstImportBatch: true })),
    })
    expect(result.status).toBe('insufficient_history')
    expect(result.productionDays90d).toBe(1)
    expect(result.cadenceDays).toBeNull()
    expect(result.silentDays).toBe(10)
    expect(result.listed).toBe(true)
    expect(result.reason).toContain('非故障')
  })

  it('90 天窗口按发布时间或发现时间任一落在窗口内读取，并把产出日夹回窗口', () => {
    const result = evaluateNewsSourceCadence({
      now: NOW,
      totalArticles: 2,
      articles: [
        article(100, { publishedOffset: 20 }), // 发现时间在窗口外、发布时间在窗口内
        article(10, { publishedOffset: 120 }), // 发现时间在窗口内、发布时间在窗口外，产出日夹到窗口起点
      ],
    })
    expect(result.productionDays90d).toBe(2)
    expect(result.lastProductionDate).toBe('2026-12-01')
    expect(result.status).toBe('insufficient_history')
    expect(result.silentDays).toBe(20)
    expect(result.listed).toBe(true)
  })

  it('从未收到内容与窗口内无产出分别归类，均列出但不当作故障', () => {
    const never = evaluateNewsSourceCadence({ now: NOW, totalArticles: 0, articles: [] })
    expect(never).toMatchObject({ status: 'never_received', listed: true, silent7d: true, productionDays90d: 0 })

    const outside = evaluateNewsSourceCadence({ now: NOW, totalArticles: 12, articles: [] })
    expect(outside).toMatchObject({ status: 'outside_window', listed: true, silentDays: null })
    expect(outside.reason).toContain('无法判断自身节奏')
  })

  it('周报按超出节奏优先排序、列出无法判断与抓取失败，并生成 Markdown', () => {
    const make = (
      sourceName: string,
      cadence: ReturnType<typeof evaluateNewsSourceCadence>,
      overrides: Partial<NewsSourceWeeklyItem> = {},
    ): NewsSourceWeeklyItem => ({
      sourceId: sourceName,
      sourceName,
      sourceType: 'rss',
      enabled: true,
      lastFetchStatus: 'ok',
      lastFetchError: null,
      lastFetchAt: dayIso(0),
      articles7d: 0,
      totalArticles: 4,
      cadence,
      ...overrides,
    })
    const overdueSlow = evaluateNewsSourceCadence({ now: NOW, totalArticles: 4, articles: [30, 27, 25, 22].map((offset) => article(offset)) })
    const overdueVerySlow = evaluateNewsSourceCadence({
      now: NOW,
      totalArticles: 4,
      articles: [70, 67, 65, 62].map((offset) => article(offset)),
    })
    const outside = evaluateNewsSourceCadence({ now: NOW, totalArticles: 12, articles: [] })
    const never = evaluateNewsSourceCadence({ now: NOW, totalArticles: 0, articles: [] })
    const within = evaluateNewsSourceCadence({ now: NOW, totalArticles: 4, articles: [17, 14, 12, 9].map((offset) => article(offset)) })
    const active = evaluateNewsSourceCadence({ now: NOW, totalArticles: 4, articles: [16, 13, 11, 6].map((offset) => article(offset)) })
    const report = buildNewsSourceWeeklyReport({
      generatedAt: NOW,
      sources: [
        make('活跃源', active),
        make('节奏内源', within),
        make('无法判断源', outside),
        make('从未收到源', never),
        make('普通超期源', overdueSlow),
        make('严重超期源', overdueVerySlow),
        make('失败源', active, { lastFetchStatus: 'error', lastFetchError: 'HTTP 503' }),
        make('停用源', never, { enabled: false }),
      ],
    })
    expect(report.periodFrom).toBe('2026-12-15')
    expect(report.periodTo).toBe('2026-12-21')
    expect(report.summary).toMatchObject({
      totalSources: 8,
      enabledSources: 7,
      active: 2,
      overdue: 2,
      uncertain: 1,
      neverReceived: 1,
      withinRhythm: 1,
      failing: 1,
    })
    expect(report.silentItems.map((item) => item.sourceName)).toEqual([
      '严重超期源',
      '普通超期源',
      '无法判断源',
      '从未收到源',
    ])
    expect(report.failingItems.map((item) => item.sourceName)).toEqual(['失败源'])
    expect(report.markdown).toContain('# 信源周报（2026-12-15 至 2026-12-21）')
    expect(report.markdown).toContain('超出自身节奏（优先对照原站核查）')
    expect(report.markdown.indexOf('严重超期源')).toBeLessThan(report.markdown.indexOf('普通超期源'))
    expect(report.markdown).toContain('失败源**：HTTP 503')
    expect(report.markdown).not.toContain('节奏内源')
  })
})

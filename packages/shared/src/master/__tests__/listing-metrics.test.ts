// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'

import {
  applyListingMetric,
  buildMetricsPrompt,
  EMPTY_LISTING_METRICS,
  LISTING_METRICS_MAX,
  metricPercentText,
  metricsSummaryText,
  normalizeListingMetrics,
  removeListingMetric,
  summarizeListingMetrics,
  toMetricNumber,
  yuanText,
  type ListingMetricsStore,
} from '../listing-metrics'

function save(
  store: ListingMetricsStore,
  name: string,
  e: string,
  i: string,
  o: string,
  r: string,
) {
  const res = applyListingMetric(
    store,
    { name, exposure: e, inquiries: i, orders: o, revenueYuan: r },
    '2026-12-17T12:00:00.000Z',
  )
  if (!res.ok) throw new Error(res.error)
  return res.store
}

describe('上架后真实数据回填（共享层）', () => {
  it('空账：比例是 — 不是 0%，汇总话术提示先记一笔', () => {
    const t = summarizeListingMetrics(EMPTY_LISTING_METRICS)
    expect(t).toMatchObject({ listings: 0, exposure: 0, inquiries: 0, orders: 0, revenueYuan: 0 })
    expect(t.conversionRate).toBeNull()
    expect(t.inquiryRate).toBeNull()
    expect(t.revenuePerOrderYuan).toBeNull()
    expect(metricPercentText(null)).toBe('—')
    expect(metricsSummaryText(EMPTY_LISTING_METRICS)).toContain('还没记过真实数据')
  })

  it('数字解析：容忍逗号/货币符/元，拒绝负数、乱码与 Infinity', () => {
    expect(toMetricNumber('1,200', 0)).toBe(1200)
    expect(toMetricNumber('￥58.5元', 2)).toBe(58.5)
    expect(toMetricNumber('¥ 29', 2)).toBe(29)
    expect(toMetricNumber('', 0)).toBeNull()
    expect(toMetricNumber('-3', 0)).toBeNull()
    expect(toMetricNumber('12abc', 0)).toBeNull()
    expect(toMetricNumber(Infinity, 0)).toBeNull()
    expect(toMetricNumber(Number.NaN, 0)).toBeNull()
  })

  it('记一笔：空值按 0 收下，非数字或负数明确报错，不改 store', () => {
    const ok = applyListingMetric(
      EMPTY_LISTING_METRICS,
      {
        name: ' 口播稿代写助手 ',
        exposure: '1200',
        inquiries: '15',
        orders: '2',
        revenueYuan: '58',
      },
      '2026-12-17T12:00:00.000Z',
    )
    expect(ok.ok).toBe(true)
    if (!ok.ok) return
    expect(ok.entry).toMatchObject({
      name: '口播稿代写助手',
      exposure: 1200,
      inquiries: 15,
      orders: 2,
      revenueYuan: 58,
      recordedAt: '2026-12-17T12:00:00.000Z',
    })

    const blank = applyListingMetric(
      ok.store,
      { name: '报价单', exposure: '', inquiries: '', orders: '', revenueYuan: '' },
      '2026-12-17T12:00:00.000Z',
    )
    expect(blank.ok).toBe(true)
    if (blank.ok) expect(blank.entry).toMatchObject({ exposure: 0, orders: 0, revenueYuan: 0 })

    const badName = applyListingMetric(
      ok.store,
      { name: '  ', exposure: '1', inquiries: '0', orders: '0', revenueYuan: '0' },
      '2026-12-17T12:00:00.000Z',
    )
    expect(badName.ok).toBe(false)
    if (!badName.ok) expect(badName.error).toContain('哪一件')

    const badNum = applyListingMetric(
      ok.store,
      { name: '报价单', exposure: '-1', inquiries: '0', orders: '0', revenueYuan: '0' },
      '2026-12-17T12:00:00.000Z',
    )
    expect(badNum.ok).toBe(false)
    if (!badNum.ok) {
      expect(badNum.error).toContain('曝光')
      expect(badNum.store.items).toHaveLength(1)
    }
  })

  it('同名覆盖、删一条、上限内保留最新在前', () => {
    let store = EMPTY_LISTING_METRICS
    store = save(store, 'A', '100', '5', '1', '9.9')
    store = save(store, 'B', '200', '8', '2', '30')
    store = save(store, 'A', '150', '6', '2', '19.8')
    expect(store.items.map((x) => x.name)).toEqual(['A', 'B'])
    expect(store.items[0]).toMatchObject({ exposure: 150, orders: 2, revenueYuan: 19.8 })
    expect(removeListingMetric(store, 'A').items.map((x) => x.name)).toEqual(['B'])
    expect(removeListingMetric(store, '不存在').items).toHaveLength(2)
    for (let i = 0; i < LISTING_METRICS_MAX + 5; i += 1) {
      store = save(store, `L${i}`, '1', '0', '0', '0')
    }
    expect(store.items).toHaveLength(LISTING_METRICS_MAX)
    expect(store.items[0]?.name).toBe(`L${LISTING_METRICS_MAX + 4}`)
  })

  it('汇总：比例与客单价由真实录入值现算', () => {
    let store = EMPTY_LISTING_METRICS
    store = save(store, 'A', '1000', '20', '2', '58.5')
    store = save(store, 'B', '1000', '30', '3', '120')
    const t = summarizeListingMetrics(store)
    expect(t).toMatchObject({
      listings: 2,
      exposure: 2000,
      inquiries: 50,
      orders: 5,
      revenueYuan: 178.5,
    })
    expect(t.inquiryRate).toBeCloseTo(0.025)
    expect(t.conversionRate).toBeCloseTo(0.1)
    expect(t.revenuePerOrderYuan).toBeCloseTo(35.7)
    expect(metricPercentText(t.conversionRate)).toBe('10.0%')
    expect(metricPercentText(0.0005)).toBe('<0.1%')
    expect(yuanText(58)).toBe('¥58')
    expect(yuanText(58.5)).toBe('¥58.50')
    expect(metricsSummaryText(store)).toContain('咨询转成交 10.0%')
  })

  it('清洗存储值：坏 JSON、坏条目、重复名字都不崩；字符串输入也能读', () => {
    expect(normalizeListingMetrics(null)).toEqual({ version: 1, items: [] })
    expect(normalizeListingMetrics('{坏')).toEqual({ version: 1, items: [] })
    const parsed = normalizeListingMetrics(
      JSON.stringify({
        items: [
          { name: 'A', exposure: '100', inquiries: 3, orders: 1, revenueYuan: '9.9' },
          { name: 'B', exposure: -5, inquiries: 0, orders: 0, revenueYuan: 0 },
          { name: '', exposure: 1, inquiries: 0, orders: 0, revenueYuan: 0 },
          { name: 'A', exposure: 200, inquiries: 4, orders: 2, revenueYuan: 19.8 },
          'garbage',
        ],
      }),
    )
    expect(parsed.items).toHaveLength(1)
    expect(parsed.items[0]).toMatchObject({
      name: 'A',
      exposure: 200,
      orders: 2,
      revenueYuan: 19.8,
    })
  })

  it('递给总管的话术：写清手工记的、真实数字、重点条目和不许越界', () => {
    let store = EMPTY_LISTING_METRICS
    store = save(store, '口播稿代写助手', '1200', '15', '2', '58')
    store = save(store, '报价单', '300', '5', '0', '0')
    const prompt = buildMetricsPrompt(store, '报价单')
    expect(prompt).toContain('不是平台后台自动同步的')
    expect(prompt).toContain('《口播稿代写助手》：曝光 1200、咨询 15、成交 2、收入 ¥58')
    expect(prompt).toContain('合计：曝光 1500、咨询 20、成交 2、收入 ¥58')
    expect(prompt).toContain('今天重点看《报价单》')
    expect(prompt).toContain('别替我对外发送或改价')
    expect(prompt).toContain('2026-12-17')
    // 不在 store 里的主推名不硬塞进去
    expect(buildMetricsPrompt(store, '没记过的')).not.toContain('今天重点看')
  })
})

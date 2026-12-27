// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getFxHistory,
  __resetFxHistoryCacheForTest,
  __setFxHistoryDepsForTest,
} from '../fx-history-service.js'

const NOW = Date.parse('2026-12-12T12:00:00Z')

const HISTORY_OK = {
  amount: 1,
  base: 'USD',
  start_date: '2026-11-10',
  end_date: '2026-12-11',
  rates: {
    '2026-11-11': { CNY: 6.6707 },
    '2026-11-10': { CNY: 6.68 },
    '2026-12-11': { CNY: 6.6806 },
  },
}

beforeEach(() => {
  __resetFxHistoryCacheForTest()
})

afterEach(() => {
  __resetFxHistoryCacheForTest()
  vi.restoreAllMocks()
})

describe('fx-history-service', () => {
  it('解析日线并按日期升序返回', async () => {
    const fetchJson = vi.fn(async (_url: string) => HISTORY_OK)
    __setFxHistoryDepsForTest({ fetchJson, now: () => NOW })

    const data = await getFxHistory('usd', 'cny', 30)
    expect(data).not.toBeNull()
    expect(data?.base).toBe('USD')
    expect(data?.quote).toBe('CNY')
    expect(data?.days).toBe(30)
    expect(data?.points.map((p) => p.date)).toEqual(['2026-11-10', '2026-11-11', '2026-12-11'])
    expect(data?.points[2]?.rate).toBe(6.6806)
    expect(data?.source).toBe('frankfurter.app')
    expect(data?.fetchedAt).toBe('2026-12-12T12:00:00.000Z')
    expect(fetchJson).toHaveBeenCalledTimes(1)
  })

  it('天数夹到 7~365，结束日期取 UTC 昨天', async () => {
    const fetchJson = vi.fn(async (_url: string) => HISTORY_OK)
    __setFxHistoryDepsForTest({ fetchJson, now: () => NOW })

    await getFxHistory('USD', 'CNY', 1)
    const url = String(fetchJson.mock.calls[0]?.[0] ?? '')
    expect(url).toContain('2026-12-11')
    expect(url).toContain('from=USD')
    expect(url).toContain('to=CNY')

    await getFxHistory('USD', 'CNY', 9999)
    const data = await getFxHistory('USD', 'CNY', 9999)
    expect(data?.days).toBe(365)
  })

  it('缓存命中后不再请求上游', async () => {
    const fetchJson = vi.fn(async (_url: string) => HISTORY_OK)
    __setFxHistoryDepsForTest({ fetchJson, now: () => NOW })

    await getFxHistory('USD', 'CNY', 30)
    await getFxHistory('USD', 'CNY', 30)
    expect(fetchJson).toHaveBeenCalledTimes(1)
  })

  it('同一币种/稳定币/无历史覆盖的币种直接返回 null，不请求上游', async () => {
    const fetchJson = vi.fn(async (_url: string) => HISTORY_OK)
    __setFxHistoryDepsForTest({ fetchJson, now: () => NOW })

    expect(await getFxHistory('USD', 'USD', 30)).toBeNull()
    expect(await getFxHistory('USDT', 'CNY', 30)).toBeNull()
    expect(await getFxHistory('ABC', 'CNY', 30)).toBeNull()
    expect(fetchJson).not.toHaveBeenCalled()
  })

  it('上游失败时返回 null，不抛错', async () => {
    __setFxHistoryDepsForTest({
      fetchJson: async () => {
        throw new Error('network down')
      },
      now: () => NOW,
    })

    expect(await getFxHistory('USD', 'CNY', 30)).toBeNull()
  })

  it('有效点少于两个时返回 null', async () => {
    __setFxHistoryDepsForTest({
      fetchJson: async () => ({ rates: { '2026-12-11': { CNY: 6.68 } } }),
      now: () => NOW,
    })

    expect(await getFxHistory('USD', 'CNY', 30)).toBeNull()
  })
})


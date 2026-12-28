// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  GLOBAL_STOCK_MARKETS,
  GlobalStockDataError,
  __resetGlobalStockCacheForTest,
  getGlobalStockOverview,
  listGlobalStocks,
  parseEastmoneyList,
  parseEastmoneyQuote,
  searchGlobalStocks,
} from '../src/services/global-stock-service.js'

function jsonResponse(payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
}

const listPayload = {
  data: {
    total: 5525,
    diff: [
      {
        f12: 'AAPL',
        f13: 105,
        f14: '苹果',
        f2: 337.76,
        f3: 2.75,
        f4: 9.03,
        f5: 146212118,
        f6: 49235017728,
        f7: 3.79,
        f8: 0,
        f15: 338.8,
        f16: 326.33,
        f17: 331.72,
        f18: 328.73,
        f20: 4908389792320,
      },
      {
        f12: '7203',
        f13: 176,
        f14: '丰田汽车',
        f2: 3314,
        f3: 1.25,
        f4: 41,
        f5: 23897200,
        f6: '-',
        f7: 1.74,
        f8: '-',
        f15: 3314,
        f16: 3257,
        f17: 3268,
        f18: 3273,
        f20: 38883427825882,
      },
    ],
  },
}

beforeEach(() => {
  __resetGlobalStockCacheForTest()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('全球真实股票行情解析', () => {
  it('覆盖九大真实股票市场定义与 A 股北交所', () => {
    expect(GLOBAL_STOCK_MARKETS.map((m) => m.key)).toEqual([
      'cn',
      'hk',
      'us',
      'jp',
      'kr',
      'tw',
      'uk',
      'de',
      'otc',
    ])
    const cn = GLOBAL_STOCK_MARKETS.find((m) => m.key === 'cn')
    expect(cn?.fs).toContain('m:0+t:81+s:2048')
    const uk = GLOBAL_STOCK_MARKETS.find((m) => m.key === 'uk')
    expect(uk?.fs).toBe('m:155+t:1')
  })

  it('解析美股与日股报价，兼容金额缺失的短横线', () => {
    const parsed = parseEastmoneyList(listPayload)
    expect(parsed.total).toBe(5525)
    expect(parsed.quotes).toHaveLength(2)
    const [aapl, toyota] = parsed.quotes
    expect(aapl).toMatchObject({
      secid: '105.AAPL',
      code: 'AAPL',
      name: '苹果',
      marketKey: 'us',
      currency: 'USD',
      price: 337.76,
      changePct: 2.75,
      amount: 49235017728,
    })
    expect(toyota).toMatchObject({
      secid: '176.7203',
      marketKey: 'jp',
      currency: 'JPY',
      price: 3314,
      amount: null,
      turnoverPct: null,
    })
  })

  it('解析 A 股与全球指数，拒绝未知市场前缀', () => {
    const aShare = parseEastmoneyQuote({
      f12: '600519',
      f13: 1,
      f14: '贵州茅台',
      f2: 1516.44,
      f3: 2.02,
    })
    expect(aShare).toMatchObject({ secid: '1.600519', marketKey: 'cn', currency: 'CNY' })
    const index = parseEastmoneyQuote({
      f12: 'NDX',
      f13: 100,
      f14: '纳斯达克100',
      f2: 20000,
      f3: -0.5,
    })
    expect(index).toMatchObject({ secid: '100.NDX', marketKey: 'index', marketName: '全球指数' })
    expect(parseEastmoneyQuote({ f12: 'X', f13: 999, f14: '未知', f2: 1, f3: 1 })).toBeNull()
    expect(parseEastmoneyQuote({ f12: '', f13: 105, f14: '空代码' })).toBeNull()
  })

  it('榜单请求带上市场过滤、排序字段与分页参数', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(listPayload))
    vi.stubGlobal('fetch', fetchMock)
    const result = await listGlobalStocks({
      market: 'us',
      sort: 'change',
      order: 'desc',
      page: 2,
      pageSize: 99,
    })
    expect(result.total).toBe(5525)
    expect(result.pageSize).toBe(50)
    expect(result.quotes[0]?.code).toBe('AAPL')
    const calledUrl = String((fetchMock.mock.calls[0] as unknown[])[0])
    const url = new URL(calledUrl)
    expect(url.pathname).toBe('/api/qt/clist/get')
    expect(url.searchParams.get('fs')).toBe('m:105+t:1,m:106+t:1,m:107+t:1')
    expect(url.searchParams.get('fid')).toBe('f3')
    expect(url.searchParams.get('po')).toBe('1')
    expect(url.searchParams.get('pn')).toBe('2')
    expect(url.searchParams.get('pz')).toBe('50')
  })

  it('无缓存且上游异常时抛出可直接提示的行情错误', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('bad gateway', { status: 502 })),
    )
    await expect(listGlobalStocks({ market: 'hk' })).rejects.toBeInstanceOf(GlobalStockDataError)
  })

  it('搜索会过滤债券基金并批量回填真实报价', async () => {
    const calls: string[] = []
    const fetchMock = vi.fn(async (input: unknown) => {
      const url = String(input)
      calls.push(url)
      if (url.includes('searchapi.eastmoney.com')) {
        return jsonResponse({
          QuotationCodeTable: {
            Data: [
              { QuoteID: '185.SAP', Code: 'SAP', Name: 'SAP公司', SecurityTypeName: '德股' },
              {
                QuoteID: '155.35BZ',
                Code: '35BZ',
                Name: 'ASTRAZENECA 债券',
                SecurityTypeName: '债券',
              },
              { QuoteID: '105.AAPL', Code: 'AAPL', Name: '苹果', SecurityTypeName: '美股' },
              { QuoteID: '185.SAP', Code: 'SAP', Name: 'SAP公司', SecurityTypeName: '德股' },
            ],
          },
        })
      }
      return jsonResponse({
        data: {
          total: 2,
          diff: [
            { f12: 'SAP', f13: 185, f14: 'SAP公司', f2: 187.2, f3: 2.11, f4: 3.86 },
            { f12: 'AAPL', f13: 105, f14: '苹果', f2: 337.76, f3: 2.75, f4: 9.03 },
          ],
        },
      })
    })
    vi.stubGlobal('fetch', fetchMock)
    const result = await searchGlobalStocks('SAP', 8)
    expect(result.quotes.map((q) => q.secid)).toEqual(['185.SAP', '105.AAPL'])
    expect(calls[0]).toContain('searchapi.eastmoney.com')
    expect(calls[1]).toContain('secids=185.SAP%2C105.AAPL')
  })

  it('总览聚合九大市场家数、涨幅榜首与全球指数', async () => {
    const fetchMock = vi.fn(async (input: unknown) => {
      const url = new URL(String(input))
      const fs = url.searchParams.get('fs') ?? ''
      if (fs === 'm:100') {
        return jsonResponse({
          data: {
            total: 63,
            diff: [{ f12: 'NDX', f13: 100, f14: '纳斯达克100', f2: 20000, f3: 1.2, f4: 240 }],
          },
        })
      }
      const market = GLOBAL_STOCK_MARKETS.find((item) => item.fs === fs)
      const totalMap: Record<string, number> = {
        cn: 5937,
        hk: 2939,
        us: 5525,
        jp: 3752,
        kr: 4051,
        tw: 2322,
        uk: 4577,
        de: 1422,
        otc: 739,
      }
      return jsonResponse({
        data: {
          total: totalMap[market?.key ?? ''] ?? 0,
          diff: [{ f12: 'TOP', f13: 105, f14: '榜首', f2: 10, f3: 9.9, f4: 1 }],
        },
      })
    })
    vi.stubGlobal('fetch', fetchMock)
    const overview = await getGlobalStockOverview()
    expect(overview.markets).toHaveLength(9)
    expect(overview.totals.marketCount).toBe(9)
    expect(overview.totals.securityCount).toBe(
      5937 + 2939 + 5525 + 3752 + 4051 + 2322 + 4577 + 1422 + 739,
    )
    expect(overview.totals.indexCount).toBe(1)
    expect(overview.indices[0]).toMatchObject({ secid: '100.NDX', name: '纳斯达克100' })
    expect(overview.markets.find((m) => m.key === 'cn')?.total).toBe(5937)
  })
})

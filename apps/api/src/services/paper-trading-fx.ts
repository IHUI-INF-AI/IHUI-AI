// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

export interface PaperUsdCnyRate {
  /** 1 美元折合人民币 */
  rate: number
  base: 'USD'
  quote: 'CNY'
  source: string
  sourceUrl: string
  fetchedAt: string
  stale: boolean
}

interface RateCache {
  rate: number
  source: string
  sourceUrl: string
  fetchedAt: number
}

const TTL_MS = 10 * 60_000
let cache: RateCache | null = null
let inflight: Promise<RateCache | null> | null = null

async function fetchJsonRate(url: string, pick: (payload: unknown) => number): Promise<number> {
  const response = await fetch(url, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(4_500),
  })
  if (!response.ok) throw new Error(`http ${response.status}`)
  const payload: unknown = await response.json()
  const rate = pick(payload)
  if (!Number.isFinite(rate) || rate <= 0 || rate > 20) throw new Error('invalid rate')
  return rate
}

async function loadRate(): Promise<RateCache | null> {
  const sources: Array<{ url: string; name: string; pick: (payload: unknown) => number }> = [
    {
      url: 'https://open.er-api.com/v6/latest/USD',
      name: '公开汇率接口 · 美元兑人民币',
      pick: (payload) => Number((payload as { rates?: Record<string, unknown> })?.rates?.CNY),
    },
    {
      url: 'https://api.frankfurter.app/latest?from=USD&to=CNY',
      name: '公开汇率接口 · 欧洲央行参考价',
      pick: (payload) => Number((payload as { rates?: Record<string, unknown> })?.rates?.CNY),
    },
  ]
  for (const source of sources) {
    try {
      const rate = await fetchJsonRate(source.url, source.pick)
      return { rate, source: source.name, sourceUrl: source.url, fetchedAt: Date.now() }
    } catch {
      // 换下一个免费公开源；全部失败时回落到上一次缓存。
    }
  }
  return null
}

/** 读取免费公开的美元兑人民币参考汇率（缓存 10 分钟，失败时沿用上一份缓存）。 */
export async function getUsdCnyRate(): Promise<PaperUsdCnyRate> {
  const now = Date.now()
  if (cache && now - cache.fetchedAt < TTL_MS) {
    return { ...cache, base: 'USD', quote: 'CNY', fetchedAt: new Date(cache.fetchedAt).toISOString(), stale: false }
  }
  if (!inflight) {
    inflight = loadRate().finally(() => {
      inflight = null
    })
  }
  const fresh = await inflight
  if (fresh) {
    cache = fresh
    return {
      ...fresh,
      base: 'USD',
      quote: 'CNY',
      fetchedAt: new Date(fresh.fetchedAt).toISOString(),
      stale: false,
    }
  }
  if (cache) {
    return {
      ...cache,
      base: 'USD',
      quote: 'CNY',
      fetchedAt: new Date(cache.fetchedAt).toISOString(),
      stale: true,
    }
  }
  return {
    rate: 0,
    base: 'USD',
    quote: 'CNY',
    source: '公开汇率暂不可用',
    sourceUrl: '',
    fetchedAt: new Date().toISOString(),
    stale: true,
  }
}
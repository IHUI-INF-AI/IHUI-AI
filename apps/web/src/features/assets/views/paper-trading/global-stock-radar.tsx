// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { fetchApi } from '@/lib/api'
import { CyberCrystalIcon, CyberGlobeIcon } from './cyber-icons'
import { createNumberFormatter } from '@/lib/format'

type MarketKey = 'cn' | 'hk' | 'us' | 'jp' | 'kr' | 'tw' | 'uk' | 'de' | 'otc'

interface GlobalQuote {
  secid: string
  code: string
  name: string
  marketKey: MarketKey | 'index'
  marketName: string
  currency: string
  currencySymbol: string
  price: number
  changePct: number
}

interface MarketSummary {
  key: MarketKey
  name: string
  exchange: string
  total: number
}

interface Overview {
  markets: MarketSummary[]
  indices: GlobalQuote[]
  totals: {
    marketCount: number
    securityCount: number
    indexCount: number
  }
  source: string
  updatedAt: string
  stale: boolean
}

interface ListResult {
  market: { key: MarketKey; name: string }
  total: number
  quotes: GlobalQuote[]
  updatedAt: string
  stale: boolean
}

interface SearchResult {
  query: string
  quotes: GlobalQuote[]
  updatedAt: string
}

const MARKET_LABELS: Array<{ key: MarketKey; name: string }> = [
  { key: 'cn', name: 'A股' },
  { key: 'hk', name: '港股' },
  { key: 'us', name: '美股' },
  { key: 'jp', name: '日股' },
  { key: 'kr', name: '韩股' },
  { key: 'tw', name: '台股' },
  { key: 'uk', name: '英股' },
  { key: 'de', name: '德股' },
  { key: 'otc', name: '粉单' },
]

const CLOCK_FORMAT = new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

function fmtPrice(quote: GlobalQuote): string {
  if (!Number.isFinite(quote.price) || quote.price <= 0) return '—'
  const abs = Math.abs(quote.price)
  const fractionDigits = abs >= 100 ? 2 : abs >= 1 ? 2 : 4
  const text = createNumberFormatter('zh-CN', {
    minimumFractionDigits: abs >= 100 ? 0 : 2,
    maximumFractionDigits: fractionDigits,
  }).format(quote.price)
  return `${quote.currencySymbol}${text}`
}

function fmtPct(value: number): string {
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(2)}%`
}

function fmtIndexValue(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '—'
  return createNumberFormatter('zh-CN', { maximumFractionDigits: 2 }).format(value)
}

function SearchGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
      aria-hidden="true"
    >
      <circle cx="10.5" cy="10.5" r="6.2" />
      <path d="m15.2 15.2 5 5" strokeLinecap="round" />
    </svg>
  )
}

function QuoteRow({
  rank,
  quote,
  tone,
}: {
  rank: number
  quote: GlobalQuote
  tone: 'up' | 'down'
}) {
  const pctClass = tone === 'up' ? 'text-emerald-300' : 'text-rose-300'
  return (
    <div className="flex items-center gap-2 rounded-md bg-white/[0.03] px-2 py-1.5 text-label">
      <span className="w-4 shrink-0 text-center text-[10px] tabular-nums text-slate-500">
        {rank}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-slate-100">{quote.name}</span>
        <span className="block truncate text-[10px] text-slate-500">
          {quote.marketName} · {quote.code}
        </span>
      </span>
      <span className="shrink-0 text-right tabular-nums">
        <span className="block text-slate-200">{fmtPrice(quote)}</span>
        <span className={`block text-[10px] ${pctClass}`}>{fmtPct(quote.changePct)}</span>
      </span>
    </div>
  )
}

export function GlobalStockRadar() {
  const [overview, setOverview] = React.useState<Overview | null>(null)
  const [overviewError, setOverviewError] = React.useState('')
  const [activeMarket, setActiveMarket] = React.useState<MarketKey>('cn')
  const [gainers, setGainers] = React.useState<GlobalQuote[]>([])
  const [losers, setLosers] = React.useState<GlobalQuote[]>([])
  const [listLoading, setListLoading] = React.useState(true)
  const [listError, setListError] = React.useState('')
  const [updatedAt, setUpdatedAt] = React.useState('')
  const [query, setQuery] = React.useState('')
  const [results, setResults] = React.useState<GlobalQuote[] | null>(null)
  const [searching, setSearching] = React.useState(false)
  const [searchError, setSearchError] = React.useState('')

  React.useEffect(() => {
    let stopped = false
    const loadOverview = async () => {
      try {
        const res = await fetchApi<Overview>('/api/stock/market/overview')
        if (stopped || !res.success || !res.data) return
        setOverview(res.data)
        setOverviewError('')
      } catch (err) {
        if (!stopped) setOverviewError((err as Error).message || '全球股票总览暂不可用')
      }
    }
    void loadOverview()
    const timer = window.setInterval(() => void loadOverview(), 20_000)
    return () => {
      stopped = true
      window.clearInterval(timer)
    }
  }, [])

  React.useEffect(() => {
    let stopped = false
    const loadMarket = async () => {
      try {
        const [upRes, downRes] = await Promise.all([
          fetchApi<ListResult>(
            `/api/stock/market/list?market=${activeMarket}&sort=change&order=desc&page=1&pageSize=5`,
          ),
          fetchApi<ListResult>(
            `/api/stock/market/list?market=${activeMarket}&sort=change&order=asc&page=1&pageSize=5`,
          ),
        ])
        if (stopped) return
        if (upRes.success && upRes.data) {
          setGainers(upRes.data.quotes.filter((item) => item.price > 0))
          setUpdatedAt(upRes.data.updatedAt)
          setListError('')
        } else if (!upRes.success) {
          setListError(upRes.error || '行情加载失败')
        }
        if (downRes.success && downRes.data) {
          setLosers(downRes.data.quotes.filter((item) => item.price > 0))
        }
      } catch (err) {
        if (!stopped) setListError((err as Error).message || '行情加载失败')
      } finally {
        if (!stopped) setListLoading(false)
      }
    }
    setListLoading(true)
    void loadMarket()
    const timer = window.setInterval(() => void loadMarket(), 12_000)
    return () => {
      stopped = true
      window.clearInterval(timer)
    }
  }, [activeMarket])

  React.useEffect(() => {
    const trimmed = query.trim()
    if (!trimmed) {
      setResults(null)
      setSearchError('')
      setSearching(false)
      return
    }
    let stopped = false
    setSearching(true)
    const timer = window.setTimeout(() => {
      const run = async () => {
        try {
          const res = await fetchApi<SearchResult>(
            `/api/stock/market/search?q=${encodeURIComponent(trimmed)}&limit=10`,
          )
          if (stopped) return
          if (res.success && res.data) {
            setResults(res.data.quotes)
            setSearchError('')
          } else if (!res.success) {
            setSearchError(res.error || '搜索失败')
            setResults([])
          }
        } catch (err) {
          if (!stopped) {
            setSearchError((err as Error).message || '搜索失败')
            setResults([])
          }
        } finally {
          if (!stopped) setSearching(false)
        }
      }
      void run()
    }, 320)
    return () => {
      stopped = true
      window.clearTimeout(timer)
    }
  }, [query])

  const indexMovers = React.useMemo(
    () =>
      [...(overview?.indices ?? [])]
        .filter((item) => item.price > 0)
        .sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct))
        .slice(0, 14),
    [overview?.indices],
  )

  const countOf = (key: MarketKey) => overview?.markets.find((item) => item.key === key)?.total ?? 0
  const searchingActive = query.trim().length > 0
  const updatedClock = updatedAt ? CLOCK_FORMAT.format(new Date(updatedAt)) : ''

  return (
    <section className="quant-stock-radar relative overflow-hidden rounded-xl bg-[#040d1a] p-3 text-slate-100">
      <div className="quant-live-grid-bg pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="relative space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-cyan-400/10 text-cyan-300">
              <CyberGlobeIcon className="h-4 w-4" />
            </span>
            <span className="text-label font-semibold text-slate-50">全球真股票 · 实时行情</span>
            <span className="quant-stock-overview items-center gap-1 rounded bg-fuchsia-400/10 px-1.5 py-0.5 text-[10px] text-fuchsia-300">
              <CyberCrystalIcon className="h-3 w-3" />
              {overview
                ? `${overview.totals.marketCount} 大市场 · ${overview.totals.securityCount.toLocaleString('zh-CN')} 只股票 · ${overview.totals.indexCount} 个全球指数`
                : '正在连接全球市场'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[10px] text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="quant-live-live-dot h-1.5 w-1.5 rounded-full bg-cyan-300" />
              {overview?.source || '免费公开行情'}
            </span>
            {updatedClock ? <span className="tabular-nums">刷新 {updatedClock}</span> : null}
          </div>
        </div>

        {indexMovers.length > 0 ? (
          <div className="relative overflow-hidden rounded-lg bg-white/[0.035] py-1.5">
            <div className="quant-live-marquee flex w-max items-center gap-5 px-3">
              {[...indexMovers, ...indexMovers].map((item, index) => {
                const up = item.changePct >= 0
                return (
                  <span
                    key={`${item.secid}-${index}`}
                    className="flex shrink-0 items-center gap-1.5 text-[10px]"
                  >
                    <span className="text-slate-400">{item.name}</span>
                    <span className="tabular-nums text-slate-200">{fmtIndexValue(item.price)}</span>
                    <span className={`tabular-nums ${up ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {fmtPct(item.changePct)}
                    </span>
                  </span>
                )
              })}
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1 overflow-x-auto pb-0.5">
            {MARKET_LABELS.map((item) => {
              const active = item.key === activeMarket && !searchingActive
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setActiveMarket(item.key)
                  }}
                  className={`flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] transition-colors ${
                    active
                      ? 'quant-stock-tab-active bg-cyan-400/20 font-semibold text-cyan-100'
                      : 'bg-white/[0.04] text-slate-400 hover:bg-white/[0.09] hover:text-slate-200'
                  }`}
                >
                  {item.name}
                  <span
                    className={`text-[10px] tabular-nums ${active ? 'text-cyan-300' : 'text-slate-600'}`}
                  >
                    {countOf(item.key) > 0 ? countOf(item.key).toLocaleString('zh-CN') : '—'}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="flex items-center gap-1.5 rounded-md bg-white/[0.06] px-2 py-1">
            <SearchGlyph className="h-3.5 w-3.5 shrink-0 text-cyan-300/80" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜全球股票：代码或名称"
              aria-label="搜索全球真实股票"
              className="quant-stock-search-input bg-transparent text-[11px] text-slate-100 outline-none placeholder:text-slate-500"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-[10px] text-slate-400 hover:text-slate-200"
                aria-label="清除搜索"
              >
                清除
              </button>
            ) : null}
          </div>
        </div>

        {overviewError && !overview ? (
          <p className="rounded-md bg-rose-400/10 px-2.5 py-1.5 text-label text-rose-300">
            {overviewError}
          </p>
        ) : null}

        {searchingActive ? (
          <div className="min-h-[132px]">
            {searching ? (
              <p className="py-8 text-center text-label text-cyan-300/80">
                正在全球市场搜索「{query.trim()}」…
              </p>
            ) : searchError ? (
              <p className="rounded-md bg-rose-400/10 px-2.5 py-1.5 text-label text-rose-300">
                {searchError}
              </p>
            ) : results && results.length > 0 ? (
              <div className="quant-stock-results-grid grid gap-1.5">
                {results.map((quote) => {
                  const up = quote.changePct >= 0
                  return (
                    <div
                      key={quote.secid}
                      className="flex items-center justify-between gap-2 rounded-md bg-white/[0.035] px-2 py-1.5 text-label"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-slate-100">
                          {quote.name}
                        </span>
                        <span className="block truncate text-[10px] text-slate-500">
                          {quote.marketName} · {quote.code}
                        </span>
                      </span>
                      <span className="shrink-0 text-right tabular-nums">
                        <span className="block text-slate-200">{fmtPrice(quote)}</span>
                        <span
                          className={`block text-[10px] ${up ? 'text-emerald-300' : 'text-rose-300'}`}
                        >
                          {fmtPct(quote.changePct)}
                        </span>
                      </span>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="py-8 text-center text-label text-slate-500">
                没有找到「{query.trim()}」，可试试股票代码（如 AAPL、600519、0700.HK）或公司名称
              </p>
            )}
          </div>
        ) : (
          <div className="quant-stock-movers-grid grid gap-2.5">
            <div className="min-w-0">
              <div className="mb-1.5 flex items-center justify-between text-[10px]">
                <span className="font-medium text-emerald-300">
                  {MARKET_LABELS.find((m) => m.key === activeMarket)?.name} · 涨幅榜
                </span>
                <span className="text-slate-500">
                  {listLoading && gainers.length === 0 ? '加载中…' : '实时前 5'}
                </span>
              </div>
              <div className="space-y-1">
                {gainers.length > 0 ? (
                  gainers.map((quote, index) => (
                    <QuoteRow key={quote.secid} rank={index + 1} quote={quote} tone="up" />
                  ))
                ) : (
                  <p className="rounded-md bg-white/[0.03] px-2 py-6 text-center text-label text-slate-500">
                    {listError || '正在接入真实股票行情…'}
                  </p>
                )}
              </div>
            </div>
            <div className="min-w-0">
              <div className="mb-1.5 flex items-center justify-between text-[10px]">
                <span className="font-medium text-rose-300">
                  {MARKET_LABELS.find((m) => m.key === activeMarket)?.name} · 跌幅榜
                </span>
                <span className="text-slate-500">
                  {listLoading && losers.length === 0 ? '加载中…' : '实时前 5'}
                </span>
              </div>
              <div className="space-y-1">
                {losers.length > 0 ? (
                  losers.map((quote, index) => (
                    <QuoteRow key={quote.secid} rank={index + 1} quote={quote} tone="down" />
                  ))
                ) : (
                  <p className="rounded-md bg-white/[0.03] px-2 py-6 text-center text-label text-slate-500">
                    {listError || '正在接入真实股票行情…'}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

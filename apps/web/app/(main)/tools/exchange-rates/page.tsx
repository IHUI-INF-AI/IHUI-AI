// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeftRight, ChevronRight, Coins, Info, RefreshCw, Search } from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from '@ihui/ui-react'

import { apiOrThrow } from '@/lib/api'

/**
 * 汇率参考与换算（2026-12-12 立）。
 *
 * 定位：把后端 25 个法币 + USDT 的参考汇率做成一个可用的站内工具，
 * 让用户能查“有哪些币、中文叫什么、1 个单位换多少”，而不是只看三个展示币种。
 *
 * 纪律：所有数字都来自 `/api/exchange-rates/*`，本页不写死汇率；
 * 页面只做展示与换算，不提供真实兑换、下单或结算入口。
 */

interface FxCurrencyMeta {
  code: string
  nameZh: string
  nameEn: string
  symbol: string
  decimals: number
  stablecoin?: boolean
}

interface FxLive {
  cnyPer: { USD: number; USDT: number }
  usdPer?: Record<string, number>
  effectiveAt?: string
  fetchedAt: string
  ageSeconds?: number
  marketStatus?: 'open' | 'closed_weekend' | 'unknown'
  stale: boolean
  staleReasons?: string[]
  refreshing?: boolean
}

interface FxQuote {
  from: string
  to: string
  rate: number
  inverse: number | null
  amount: number
  converted: number
  source: string
  effectiveAt: string | null
  asOf: string | null
  ageSeconds: number | null
  marketStatus: 'open' | 'closed_weekend' | 'unknown'
  stale: boolean
  staleReasons: string[]
  disclaimer: string
}

const DEFAULT_FROM = 'USD'
const DEFAULT_TO = 'CNY'
const DEFAULT_AMOUNT = '100'

const STATUS_TEXT: Record<string, string> = {
  open: '参考汇率',
  closed_weekend: '周末休市',
  unknown: '参考汇率',
}

const REASON_TEXT: Record<string, string> = {
  source_fallback: '上游不可用，已用兜底价',
  source_divergence: '两个汇率源偏差较大',
  rate_aged: '汇率已过期',
  refresh_failed: '后台刷新失败，展示上次可用价',
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso.replace(/-/g, '/')
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d)
}

function formatRate(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  if (value >= 1000) return value.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
  if (value >= 1) return value.toFixed(4)
  return value.toFixed(6)
}

function formatAmount(value: number | null | undefined, decimals: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  return value.toLocaleString('zh-CN', {
    minimumFractionDigits: Math.min(2, Math.max(0, decimals)),
    maximumFractionDigits: Math.max(2, decimals),
  })
}

function statusLine(live: FxLive | undefined, quote: FxQuote | undefined): string {
  if (quote?.stale && quote.staleReasons.length > 0) {
    return quote.staleReasons.map((r) => REASON_TEXT[r] ?? r).join('；')
  }
  if (live?.refreshing) return '后台更新中，当前展示上次可用价'
  return STATUS_TEXT[quote?.marketStatus ?? live?.marketStatus ?? 'unknown'] ?? '参考汇率'
}

function sourceLabel(source: string | undefined): string {
  if (!source) return '公开汇率源'
  if (source.includes('frankfurter')) return '公开汇率源 B'
  if (source.includes('er-api')) return '公开汇率源 A'
  if (source.includes('coingecko')) return 'USDT 参考源'
  if (source.includes('db:')) return '平台兜底价'
  return '公开汇率源'
}

export default function ExchangeRatesToolPage() {
  const [from, setFrom] = React.useState(DEFAULT_FROM)
  const [to, setTo] = React.useState(DEFAULT_TO)
  const [amount, setAmount] = React.useState(DEFAULT_AMOUNT)
  const [keyword, setKeyword] = React.useState('')

  const currenciesQuery = useQuery({
    queryKey: ['fx-currencies'],
    queryFn: () => apiOrThrow<{ list: FxCurrencyMeta[] }>('/api/exchange-rates/currencies'),
    staleTime: 60 * 60_000,
  })

  const liveQuery = useQuery({
    queryKey: ['fx-live-reference'],
    queryFn: () => apiOrThrow<FxLive>('/api/exchange-rates/live'),
    staleTime: 5 * 60_000,
    refetchInterval: 10 * 60_000,
  })

  const amountNumber = Number(amount.replace(/,/g, ''))
  const amountValid = Number.isFinite(amountNumber) && amountNumber > 0

  const convertQuery = useQuery({
    queryKey: ['fx-convert', from, to, amountNumber],
    queryFn: () => {
      const params = new URLSearchParams({
        from,
        to,
        amount: String(amountNumber),
      })
      return apiOrThrow<FxQuote>(`/api/exchange-rates/convert?${params.toString()}`)
    },
    enabled: amountValid,
    staleTime: 30_000,
  })

  const currencies = React.useMemo(() => currenciesQuery.data?.list ?? [], [currenciesQuery.data?.list])
  const metaMap = React.useMemo(
    () => new Map(currencies.map((item) => [item.code, item])),
    [currencies],
  )
  const toMeta = metaMap.get(to)
  const quote = convertQuery.data
  const live = liveQuery.data

  const filtered = React.useMemo(() => {
    const q = keyword.trim().toLowerCase()
    if (!q) return currencies
    return currencies.filter(
      (item) =>
        item.code.toLowerCase().includes(q) ||
        item.nameZh.includes(keyword.trim()) ||
        item.nameEn.toLowerCase().includes(q),
    )
  }, [currencies, keyword])

  const swap = () => {
    setFrom(to)
    setTo(from)
  }

  const pickFrom = (code: string) => {
    setFrom(code)
    if (code === to) setTo(from)
  }

  const status = statusLine(live, quote)

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 pb-6 pt-4">
      <nav className="flex items-center gap-1 text-body text-muted-foreground">
        <Link href="/tools" className="transition-colors hover:text-foreground">
          工具
        </Link>
        <ChevronRight className="h-4 w-4" />
        <span className="text-foreground">汇率参考</span>
      </nav>

      <header className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Coins className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h1 className="text-display font-bold tracking-tight">汇率参考与换算</h1>
          <p className="text-label text-muted-foreground">
            25 个法币 + USDT · 参考汇率，不是交易报价
          </p>
        </div>
      </header>

      <div className="grid gap-4 min-[900px]:grid-cols-[1.15fr_0.85fr]">
        <Card>
          <CardHeader>
            <CardTitle>金额换算</CardTitle>
            <CardDescription>选择币种并输入金额，按服务端参考汇率换算</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid items-end gap-3 min-[560px]:grid-cols-[1fr_auto_1fr]">
              <label className="space-y-1.5">
                <span className="text-label text-muted-foreground">从</span>
                <div className="flex gap-2">
                  <Input
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    inputMode="decimal"
                    aria-label="金额"
                    className="min-w-0 flex-1"
                  />
                  <select
                    value={from}
                    onChange={(event) => setFrom(event.target.value)}
                    aria-label="源币种"
                    className="h-10 w-28 shrink-0 rounded-md border border-input bg-background px-2 text-body"
                  >
                    {currencies.map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.code}
                      </option>
                    ))}
                  </select>
                </div>
              </label>

              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={swap}
                aria-label="交换币种"
                title="交换币种"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </Button>

              <label className="space-y-1.5">
                <span className="text-label text-muted-foreground">到</span>
                <select
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  aria-label="目标币种"
                  className="h-10 w-full rounded-md border border-input bg-background px-2 text-body"
                >
                  {currencies.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.code}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="rounded-lg bg-muted/40 p-4" aria-live="polite">
              <div className="text-label text-muted-foreground">
                {amountValid ? `${amountNumber} ${from} ≈` : '请输入有效金额'}
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="text-display font-bold tabular-nums tracking-tight">
                  {toMeta?.symbol ?? ''}
                  {formatAmount(quote?.converted, toMeta?.decimals ?? 2)}
                </span>
                <span className="text-body text-muted-foreground">{to}</span>
                {convertQuery.isFetching ? (
                  <RefreshCw className="h-4 w-4 animate-spin text-muted-foreground" />
                ) : null}
              </div>
              <div className="mt-2 text-label text-muted-foreground">
                1 {from} = {formatRate(quote?.rate)} {to}
                {quote?.inverse ? ` · 1 ${to} = ${formatRate(quote.inverse)} ${from}` : ''}
              </div>
              {convertQuery.isError ? (
                <p className="mt-2 text-label text-destructive">
                  换算失败：{(convertQuery.error as Error).message}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Info className="h-3.5 w-3.5" />
                {status}
              </span>
              <span>生效时间：{formatDateTime(quote?.effectiveAt ?? live?.effectiveAt)}</span>
              <span>来源：{sourceLabel(quote?.source)}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>当前口径</CardTitle>
            <CardDescription>平台扣费仍以人民币结算，这里只影响展示与参考换算</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-muted/40 p-3">
                <div className="text-label text-muted-foreground">1 美元</div>
                <div className="mt-1 text-title font-semibold tabular-nums">
                  ¥{formatRate(live?.cnyPer.USD)}
                </div>
              </div>
              <div className="rounded-lg bg-muted/40 p-3">
                <div className="text-label text-muted-foreground">1 USDT</div>
                <div className="mt-1 text-title font-semibold tabular-nums">
                  ¥{formatRate(live?.cnyPer.USDT)}
                </div>
              </div>
            </div>
            <div className="space-y-1 text-label text-muted-foreground">
              <p>市场状态：{STATUS_TEXT[quote?.marketStatus ?? live?.marketStatus ?? 'unknown']}</p>
              <p>快照时间：{formatDateTime(live?.fetchedAt)}</p>
              <p>支持币种：{currencies.length || '—'} 个（含 USDT）</p>
            </div>
            <p className="rounded-md bg-muted/40 p-3 text-label leading-relaxed text-muted-foreground">
              参考汇率来自公开市场数据，可能延迟或偏离成交价；不构成交易报价，也不提供人民币与虚拟币兑换。
              USDT 是稳定币，价格可能脱锚，不等同于美元存款。
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="gap-3 min-[640px]:flex-row min-[640px]:items-center min-[640px]:justify-between">
          <div>
            <CardTitle>全部参考币种</CardTitle>
            <CardDescription>点任一币种，把它设为换算源；中文名、符号和小数位来自服务端</CardDescription>
          </div>
          <div className="relative w-full min-[640px]:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="搜索币种 / 中文名"
              aria-label="搜索币种"
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent>
          {currenciesQuery.isLoading ? (
            <p className="py-8 text-center text-label text-muted-foreground">正在加载币种…</p>
          ) : currenciesQuery.isError ? (
            <p className="py-8 text-center text-label text-destructive">
              币种加载失败：{(currenciesQuery.error as Error).message}
            </p>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-label text-muted-foreground">没有匹配的币种</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 min-[560px]:grid-cols-2 min-[900px]:grid-cols-3">
              {filtered.map((item) => {
                const perUsd = item.code === 'USD' ? 1 : live?.usdPer?.[item.code]
                const active = item.code === from
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => pickFrom(item.code)}
                    aria-pressed={active}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      active
                        ? 'border-primary bg-primary/5'
                        : 'border-border bg-background hover:bg-accent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-body font-semibold">{item.nameZh}</span>
                      <span className="text-label tabular-nums text-muted-foreground">
                        {item.code}
                      </span>
                    </div>
                    <div className="mt-1 text-label text-muted-foreground">
                      {item.symbol} · {item.stablecoin ? '稳定币' : '法币'}
                    </div>
                    <div className="mt-2 text-label tabular-nums text-muted-foreground">
                      1 USD = {formatRate(perUsd)} {item.code}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-center text-label text-muted-foreground">
        参考汇率，非交易报价 · 不提供人民币与虚拟币兑换 · 数据源可能延迟
      </p>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

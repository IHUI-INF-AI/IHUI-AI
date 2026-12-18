// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import {
  ArrowLeftRight,
  Check,
  ChevronRight,
  Coins,
  Download,
  Info,
  Link2,
  RefreshCw,
  Timer,
} from 'lucide-react'
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, SelectableCard, NativeSelect } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'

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
  sourceDivergencePercent?: number | null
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

/** 历史参考汇率的单个交易日 */
interface FxHistoryPoint {
  date: string
  rate: number
}

/** 一对法币的日线参考汇率 */
interface FxHistory {
  base: string
  quote: string
  days: number
  points: FxHistoryPoint[]
  source: string
  fetchedAt: string
  disclaimer: string
}
const DEFAULT_FROM = 'USD'
const DEFAULT_TO = 'CNY'
const DEFAULT_AMOUNT = '100'

/** 历史走势可选区间；后端支持 7–365 天 */
const HISTORY_RANGES = [
  { days: 7, labelKey: 'range7' },
  { days: 30, labelKey: 'range30' },
  { days: 90, labelKey: 'range90' },
  { days: 365, labelKey: 'range365' },
] as const

const QUICK_CODES = ['USD', 'CNY', 'EUR', 'GBP', 'JPY', 'HKD', 'AUD', 'CAD'] as const

const STATUS_KEYS: Record<string, string> = {
  open: 'statusReference',
  closed_weekend: 'statusWeekend',
  unknown: 'statusReference',
}

const REASON_KEYS: Record<string, string> = {
  source_fallback: 'reasonSourceFallback',
  source_divergence: 'reasonSourceDivergence',
  rate_aged: 'reasonRateAged',
  refresh_failed: 'reasonRefreshFailed',
}

type RatesTranslate = ReturnType<typeof useTranslations>

function formatDateTime(iso: string | null | undefined, locale: string): string {
  if (!iso) return '—'
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso.replace(/-/g, '/')
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d)
}

function formatRate(value: number | null | undefined, locale: string): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  if (value >= 1000) return value.toLocaleString(locale, { maximumFractionDigits: 2 })
  if (value >= 1) return value.toFixed(4)
  return value.toFixed(6)
}

function formatAmount(value: number | null | undefined, decimals: number, locale: string): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  return value.toLocaleString(locale, {
    minimumFractionDigits: Math.min(2, Math.max(0, decimals)),
    maximumFractionDigits: Math.max(2, decimals),
  })
}

function statusLine(
  live: FxLive | undefined,
  quote: FxQuote | undefined,
  t: RatesTranslate,
): string {
  if (quote?.stale && quote.staleReasons?.length) {
    return quote.staleReasons.map((r) => (REASON_KEYS[r] ? t(REASON_KEYS[r]!) : t('dataStatusError'))).join('；')
  }
  if (live?.stale && live.staleReasons?.length) {
    return live.staleReasons.map((r) => (REASON_KEYS[r] ? t(REASON_KEYS[r]!) : t('dataStatusError'))).join('；')
  }
  return t(STATUS_KEYS[quote?.marketStatus ?? live?.marketStatus ?? 'unknown'] ?? 'statusReference')
}

function sourceLabel(source: string | undefined, t: RatesTranslate): string {
  if (!source) return t('sourcePublic')
  if (source.includes('frankfurter')) return t('sourcePublicB')
  if (source.includes('er-api')) return t('sourcePublicA')
  if (source.includes('coingecko')) return t('sourceUsdt')
  if (source.includes('db:')) return t('sourcePlatformFallback')
  return t('sourcePublic')
}

function csvCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? '' : String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function formatDay(date: string): string {
  return date.replace(/-/g, '/')
}

function HistoryChart({ data }: { data: FxHistory }) {
  const t = useTranslations('exchangeRates')
  const locale = useLocale()
  const gradientId = React.useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const [activeIndex, setActiveIndex] = React.useState<number | null>(null)
  const width = 640
  const height = 180
  const padX = 6
  const padY = 14
  const rates = data.points.map((point) => point.rate)
  const low = Math.min(...rates)
  const high = Math.max(...rates)
  const span = high - low || Math.max(Math.abs(high) * 0.001, 0.000001)
  const x = (index: number) =>
    padX + (index * (width - padX * 2)) / Math.max(1, data.points.length - 1)
  const y = (value: number) => height - padY - ((value - low) / span) * (height - padY * 2)
  const line = data.points
    .map(
      (point, index) =>
        `${index === 0 ? 'M' : 'L'}${x(index).toFixed(2)},${y(point.rate).toFixed(2)}`,
    )
    .join(' ')
  const area = `${line} L${x(data.points.length - 1).toFixed(2)},${height - padY} L${padX},${height - padY} Z`
  const first = data.points[0]
  const last = data.points[data.points.length - 1]
  const previous = data.points.length > 1 ? data.points[data.points.length - 2] : null
  const active = activeIndex === null ? null : data.points[activeIndex]
  const change = first && first.rate > 0 ? ((last!.rate - first.rate) / first.rate) * 100 : 0
  const dailyChange =
    previous && last && previous.rate > 0
      ? ((last.rate - previous.rate) / previous.rate) * 100
      : null

  const selectPoint = (event: React.PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width <= 0) return
    const plotRatio =
      (((event.clientX - rect.left) / rect.width) * width - padX) / (width - padX * 2)
    const index = Math.round(Math.max(0, Math.min(1, plotRatio)) * (data.points.length - 1))
    setActiveIndex(index)
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="text-body" aria-live="polite">
          1 {data.base} ={' '}
          <span className="font-semibold tabular-nums">
            {formatRate(active?.rate ?? last?.rate, locale)}
          </span>{' '}
          {data.quote}
          {active ? (
            <span className="ml-2 text-label text-muted-foreground">{formatDay(active.date)}</span>
          ) : null}
        </div>
        <div
          className={`text-label font-medium tabular-nums ${
            change >= 0 ? 'text-emerald-600' : 'text-rose-600'
          }`}
        >
          {change >= 0 ? '+' : ''}
          {change.toFixed(2)}% · {t('chartChangeDays', { days: data.days })}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="h-44 w-full touch-pan-y text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-line-focus"
        role="img"
        tabIndex={0}
        aria-label={t('chartAria', { base: data.base, quote: data.quote, days: data.days })}
        onPointerMove={selectPoint}
        onPointerDown={selectPoint}
        onPointerLeave={(event) => {
          if (event.pointerType !== 'touch') setActiveIndex(null)
        }}
        onBlur={() => setActiveIndex(null)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          event.preventDefault()
          setActiveIndex((current) => {
            const base = current ?? data.points.length - 1
            const delta = event.key === 'ArrowRight' ? 1 : -1
            return Math.max(0, Math.min(data.points.length - 1, base + delta))
          })
        }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#${gradientId})`} />
        <path
          d={line}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        {activeIndex !== null && active ? (
          <>
            <line
              x1={x(activeIndex)}
              x2={x(activeIndex)}
              y1={padY}
              y2={height - padY}
              stroke="currentColor"
              strokeOpacity="0.28"
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
            <circle cx={x(activeIndex)} cy={y(active.rate)} r="4" fill="currentColor" />
          </>
        ) : (
          <circle
            cx={x(data.points.length - 1)}
            cy={y(last?.rate ?? 0)}
            r="3.5"
            fill="currentColor"
          />
        )}
      </svg>

      <div className="flex justify-between text-label text-muted-foreground">
        <span>{formatDay(first?.date ?? '')}</span>
        <span>{formatDay(last?.date ?? '')}</span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-label min-[560px]:grid-cols-4">
        <div className="rounded-md bg-muted/40 p-2">
          <div className="text-muted-foreground">{t('rangeLow')}</div>
          <div className="mt-0.5 font-medium tabular-nums">{formatRate(low, locale)}</div>
        </div>
        <div className="rounded-md bg-muted/40 p-2">
          <div className="text-muted-foreground">{t('rangeHigh')}</div>
          <div className="mt-0.5 font-medium tabular-nums">{formatRate(high, locale)}</div>
        </div>
        <div className="rounded-md bg-muted/40 p-2">
          <div className="text-muted-foreground">{t('tradingDays')}</div>
          <div className="mt-0.5 font-medium tabular-nums">
            {t('tradingDaysValue', { days: data.points.length })}
          </div>
        </div>
        <div className="rounded-md bg-muted/40 p-2">
          <div className="text-muted-foreground">{t('vsPrevDay')}</div>
          <div
            className={`mt-0.5 font-medium tabular-nums ${
              dailyChange === null ? '' : dailyChange >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {dailyChange === null
              ? '—'
              : `${dailyChange >= 0 ? '+' : ''}${dailyChange.toFixed(2)}%`}
          </div>
        </div>
      </div>

      <p className="text-label leading-relaxed text-muted-foreground">
        {t('historyFooter', { disclaimer: data.disclaimer })}
      </p>
    </div>
  )
}
export default function ExchangeRatesToolPage() {
  const t = useTranslations('exchangeRates')
  const locale = useLocale()
  const [from, setFrom] = React.useState(DEFAULT_FROM)
  const [to, setTo] = React.useState(DEFAULT_TO)
  const [amount, setAmount] = React.useState(DEFAULT_AMOUNT)
  const [keyword, setKeyword] = React.useState('')
  const [historyDays, setHistoryDays] = React.useState<number>(30)
  const [copied, setCopied] = React.useState(false)
  const [autoRefresh, setAutoRefresh] = React.useState(false)

  React.useEffect(() => {
    try {
      if (window.localStorage.getItem('ihui:fx:auto-refresh') === '1') {
        setAutoRefresh(true)
      }
    } catch {
      // 浏览器禁用本地存储时保持默认关闭
    }
  }, [])

  React.useEffect(() => {
    try {
      window.localStorage.setItem('ihui:fx:auto-refresh', autoRefresh ? '1' : '0')
    } catch {
      // 浏览器禁用本地存储时不影响手动刷新
    }
  }, [autoRefresh])

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const rawDays = Number(params.get('days'))
    if (HISTORY_RANGES.some((range) => range.days === rawDays)) {
      setHistoryDays(rawDays)
    }
    const rawFrom = params.get('from')?.trim().toUpperCase()
    const rawTo = params.get('to')?.trim().toUpperCase()
    if (rawFrom) setFrom(rawFrom)
    if (rawTo) setTo(rawTo)
    const rawAmount = params.get('amount')?.trim()
    if (rawAmount && Number.isFinite(Number(rawAmount)) && Number(rawAmount) > 0) {
      setAmount(rawAmount)
    }
  }, [])

  React.useEffect(() => {
    document.title = t('docTitle')
  }, [t])

  React.useEffect(() => {
    const url = new URL(window.location.href)
    const setOrDelete = (key: string, value: string, fallback: string) => {
      if (!value || value === fallback) {
        url.searchParams.delete(key)
      } else {
        url.searchParams.set(key, value)
      }
    }
    setOrDelete('from', from, DEFAULT_FROM)
    setOrDelete('to', to, DEFAULT_TO)
    setOrDelete('amount', amount.trim(), DEFAULT_AMOUNT)
    setOrDelete('days', String(historyDays), '30')
    window.history.replaceState(window.history.state, '', url.toString())
  }, [from, to, amount, historyDays])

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

  const currencies = React.useMemo(
    () => currenciesQuery.data?.list ?? [],
    [currenciesQuery.data?.list],
  )
  const metaMap = React.useMemo(
    () => new Map(currencies.map((item) => [item.code, item])),
    [currencies],
  )
  const toMeta = metaMap.get(to)
  const quote = convertQuery.data
  const live = liveQuery.data
  const fromMeta = metaMap.get(from)

  React.useEffect(() => {
    if (currencies.length === 0) return
    const codes = new Set(currencies.map((item) => item.code))
    if (!codes.has(from)) setFrom(DEFAULT_FROM)
    if (!codes.has(to)) setTo(DEFAULT_TO)
  }, [currencies, from, to])

  const historyEnabled = Boolean(
    fromMeta && toMeta && !fromMeta.stablecoin && !toMeta.stablecoin && from !== to,
  )
  const historyQuery = useQuery({
    queryKey: ['fx-history', from, to, historyDays],
    queryFn: () =>
      apiOrThrow<FxHistory>(
        `/api/exchange-rates/history?from=${from}&to=${to}&days=${historyDays}`,
      ),
    enabled: historyEnabled,
    staleTime: 60 * 60_000,
    retry: false,
  })
  const historyErrorStatus = (historyQuery.error as { status?: number } | null)?.status

  const quickRows = React.useMemo(() => {
    if (!amountValid || !live?.usdPer || !fromMeta || fromMeta.stablecoin) return []
    const fromUsd = live.usdPer[from]
    if (typeof fromUsd !== 'number' || !Number.isFinite(fromUsd) || fromUsd <= 0) return []
    const rows: Array<{
      code: string
      nameZh: string
      symbol: string
      decimals: number
      value: number
    }> = []
    for (const code of QUICK_CODES) {
      if (code === from) continue
      const perUsd = live.usdPer[code]
      const meta = metaMap.get(code)
      if (typeof perUsd !== 'number' || !Number.isFinite(perUsd)) continue
      rows.push({
        code,
        nameZh: meta?.nameZh ?? code,
        symbol: meta?.symbol ?? '',
        decimals: meta?.decimals ?? 2,
        value: (amountNumber / fromUsd) * perUsd,
      })
    }
    return rows
  }, [amountNumber, amountValid, from, fromMeta, live, metaMap])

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

  const refreshing =
    currenciesQuery.isFetching ||
    liveQuery.isFetching ||
    convertQuery.isFetching ||
    historyQuery.isFetching

  const refreshAll = () => {
    void currenciesQuery.refetch()
    void liveQuery.refetch()
    if (amountValid) void convertQuery.refetch()
    if (historyEnabled) void historyQuery.refetch()
  }

  const refreshAllRef = React.useRef(refreshAll)
  refreshAllRef.current = refreshAll

  React.useEffect(() => {
    if (!autoRefresh) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshAllRef.current()
      }
    }, 60_000)
    return () => window.clearInterval(timer)
  }, [autoRefresh])

  const copyLink = async () => {
    const url = window.location.href
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      window.prompt(t('promptCopyLink'), url)
    }
  }

  const exportRates = () => {
    const usdPer = live?.usdPer
    const cnyPerUsd = live?.cnyPer.USD
    if (!usdPer || typeof cnyPerUsd !== 'number' || currencies.length === 0) return
    const rows: Array<Array<string | number>> = [
      [
        t('csvCode'),
        t('csvNameZh'),
        t('csvNameEn'),
        t('csvSymbol'),
        t('csvDecimals'),
        t('csvUsdRate'),
        t('csvCnyPerUnit'),
      ],
    ]
    for (const item of currencies) {
      const perUsd = usdPer[item.code]
      const cny =
        typeof perUsd === 'number' && Number.isFinite(perUsd) && perUsd > 0
          ? cnyPerUsd / perUsd
          : null
      rows.push([
        item.code,
        item.nameZh,
        item.nameEn,
        item.symbol,
        item.decimals,
        typeof perUsd === 'number' && Number.isFinite(perUsd) ? perUsd.toFixed(6) : '',
        cny === null ? '' : cny.toFixed(6),
      ])
    }
    rows.push([])
    rows.push([t('csvGeneratedAt'), formatDateTime(live?.fetchedAt, locale)])
    rows.push([t('csvNoteLabel'), t('csvNoteValue')])
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    const stamp = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
    anchor.download = t('csvFileName', { stamp })
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const status = statusLine(live, quote, t)

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 pb-6 pt-4">
      <nav className="flex items-center gap-1 text-body text-muted-foreground">
        <Link href="/tools" className="transition-colors hover:text-foreground">
          {t('breadcrumbTools')}
        </Link>
        <ChevronRight className="h-4 w-4" />
        <span className="text-foreground">{t('breadcrumbRates')}</span>
      </nav>

      <header className="flex flex-wrap items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Coins className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h1 className="page-title">{t('pageTitle')}</h1>
          <p className="text-label text-muted-foreground">
            {t('pageSubtitle')}
          </p>
        </div>
        <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={exportRates}
            disabled={!live?.usdPer || currencies.length === 0}
            aria-label={t('exportAria')}
            title={t('exportTitle')}
          >
            <Download className="h-4 w-4" />
            {t('export')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void copyLink()
            }}
            aria-label={t('copyLinkAria')}
          >
            {copied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
            {copied ? t('copied') : t('copyLink')}
          </Button>
          <Button
            type="button"
            variant={autoRefresh ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => {
              const next = !autoRefresh
              setAutoRefresh(next)
              if (next) refreshAll()
            }}
            aria-pressed={autoRefresh}
            aria-label={t('autoRefreshAria')}
            title={t('autoRefreshTitle')}
          >
            <Timer className="h-4 w-4" />
            {t('autoRefresh')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={refreshAll}
            disabled={refreshing}
            aria-label={t('refreshAria')}
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? t('refreshing') : t('refresh')}
          </Button>
        </div>
      </header>

      {liveQuery.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-label text-amber-900"
        >
          <Info className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1">{t('snapshotUnavailable')}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void liveQuery.refetch()}
            disabled={liveQuery.isFetching}
          >
            {liveQuery.isFetching ? t('reloading') : t('reload')}
          </Button>
        </div>
      ) : null}

      <div className="grid gap-4 min-[900px]:grid-cols-[1.15fr_0.85fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t('amountTitle')}</CardTitle>
            <CardDescription>{t('amountDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid items-end gap-3 min-[560px]:grid-cols-[1fr_auto_1fr]">
              <label className="space-y-1.5">
                <span className="text-label text-muted-foreground">{t('from')}</span>
                <div className="flex gap-2">
                  <Input
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    inputMode="decimal"
                    aria-label={t('amountAria')}
                    className="min-w-0 flex-1"
                  />
                  <NativeSelect
                    value={from}
                    onChange={(event) => setFrom(event.target.value)}
                    aria-label={t('sourceCurrencyAria')}
                    className="h-10 w-28 shrink-0 rounded-md border border-line-container bg-background px-2 text-body"
                  >
                    {currencies.map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.code}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              </label>

              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={swap}
                aria-label={t('swapAria')}
                title={t('swapAria')}
              >
                <ArrowLeftRight className="h-4 w-4" />
              </Button>

              <label className="space-y-1.5">
                <span className="text-label text-muted-foreground">{t('to')}</span>
                <NativeSelect
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  aria-label={t('targetCurrencyAria')}
                  className="h-10 w-full rounded-md border border-line-container bg-background px-2 text-body"
                >
                  {currencies.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.code}
                    </option>
                  ))}
                </NativeSelect>
              </label>
            </div>

            <div className="rounded-lg bg-muted/40 p-4" aria-live="polite">
              <div className="text-label text-muted-foreground">
                {amountValid ? `${amountNumber} ${from} ≈` : t('invalidAmount')}
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="text-display font-bold tabular-nums tracking-tight">
                  {toMeta?.symbol ?? ''}
                  {formatAmount(quote?.converted, toMeta?.decimals ?? 2, locale)}
                </span>
                <span className="text-body text-muted-foreground">{to}</span>
                {convertQuery.isFetching ? (
                  <RefreshCw className="h-4 w-4 animate-spin text-muted-foreground" />
                ) : null}
              </div>
              <div className="mt-2 text-label text-muted-foreground">
                1 {from} = {formatRate(quote?.rate, locale)} {to}
                {quote?.inverse
                  ? ` · 1 ${to} = ${formatRate(quote.inverse, locale)} ${from}`
                  : ''}
              </div>
              {convertQuery.isError ? (
                <p className="mt-2 text-label text-destructive">
                  {t('rateUnavailable')}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Info className="h-3.5 w-3.5" />
                {status}
              </span>
              <span>{t('effectiveAt', { time: formatDateTime(quote?.effectiveAt ?? live?.effectiveAt, locale) })}</span>
              <span>{t('sourcePrefix', { source: sourceLabel(quote?.source, t) })}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('currentBasisTitle')}</CardTitle>
            <CardDescription>{t('currentBasisDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-muted/40 p-3">
                <div className="text-label text-muted-foreground">{t('usdOne')}</div>
                <div className="mt-1 text-title font-semibold tabular-nums">
                  ¥{formatRate(live?.cnyPer.USD, locale)}
                </div>
              </div>
              <div className="rounded-lg bg-muted/40 p-3">
                <div className="text-label text-muted-foreground">{t('usdtOne')}</div>
                <div className="mt-1 text-title font-semibold tabular-nums">
                  ¥{formatRate(live?.cnyPer.USDT, locale)}
                </div>
              </div>
            </div>
            <div className="space-y-1 text-label text-muted-foreground">
              <p>
                {t('marketStatus', {
                  status: t(STATUS_KEYS[quote?.marketStatus ?? live?.marketStatus ?? 'unknown'] ?? 'statusReference'),
                })}
              </p>
              <p>{t('snapshotTime', { time: formatDateTime(live?.fetchedAt, locale) })}</p>
              {typeof live?.sourceDivergencePercent === 'number' ? (
                <p>
                  {t('sourceDivergence', {
                    pct: live.sourceDivergencePercent.toFixed(2),
                    state:
                      live.sourceDivergencePercent <= 2
                        ? t('divergenceNormal')
                        : t('divergenceOver'),
                  })}
                </p>
              ) : null}
              <p>{t('supportedCurrencies', { count: currencies.length || '—' })}</p>
              {autoRefresh ? <p>{t('autoRefreshOn')}</p> : null}
            </div>
            <p className="rounded-md bg-muted/40 p-3 text-label leading-relaxed text-muted-foreground">
              {t('disclaimer')}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('quickTitle')}</CardTitle>
          <CardDescription>
            {amountValid && fromMeta
              ? t('quickDescAmount', { amount: amountNumber, currency: from })
              : t('quickDescEmpty')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {quickRows.length === 0 ? (
            <p className="py-4 text-center text-label text-muted-foreground">
              {t('noQuick')}
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2 min-[560px]:grid-cols-4 min-[900px]:grid-cols-8">
              {quickRows.map((row) => (
                <Button
                  variant="bare"
                  key={row.code}
                  type="button"
                  onClick={() => setTo(row.code)}
                  aria-label={t('quickSwitchAria', { name: row.nameZh })}
                  aria-pressed={row.code === to}
                  className={`h-auto rounded-md p-2 text-left transition-colors ${
                    row.code === to
                      ? 'bg-primary/10 ring-1 ring-line-selected'
                      : 'bg-muted/40 hover:bg-muted/60'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-1 text-label text-muted-foreground">
                    <span>{row.code}</span>
                    <span className="truncate">{row.nameZh}</span>
                  </div>
                  <div className="mt-1 truncate font-semibold tabular-nums">
                    {row.symbol}
                    {formatAmount(row.value, row.decimals, locale)}
                  </div>
                </Button>
              ))}
            </div>
          )}
          <p className="mt-2 text-label text-muted-foreground">
            {t('quickNote')}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="gap-3 min-[640px]:flex-row min-[640px]:items-start min-[640px]:justify-between">
          <div>
            <CardTitle>
              {t('historyTitle', {
                period: historyDays === 365 ? t('oneYear') : t('daysN', { days: historyDays }),
              })}
            </CardTitle>
            <CardDescription>
              {historyEnabled
                ? t('historyDescActive', { from, to })
                : t('historyDescDisabled')}
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label={t('historyRangeAria')}>
            {HISTORY_RANGES.map((range) => {
              const active = historyDays === range.days
              return (
                <Button
                  key={range.days}
                  type="button"
                  size="sm"
                  variant={active ? 'secondary' : 'ghost'}
                  aria-pressed={active}
                  disabled={!historyEnabled}
                  onClick={() => setHistoryDays(range.days)}
                >
                  {t(range.labelKey)}
                </Button>
              )
            })}
          </div>
        </CardHeader>
        <CardContent>
          {!historyEnabled ? (
            <p className="py-6 text-center text-label text-muted-foreground">
              {t('noHistoryPair')}
            </p>
          ) : historyQuery.isLoading ? (
            <p className="py-6 text-center text-label text-muted-foreground">{t('historyLoading')}</p>
          ) : historyQuery.isError && historyErrorStatus === 404 ? (
            <p className="py-6 text-center text-label text-muted-foreground">
              {t('noFreeHistory')}
            </p>
          ) : historyQuery.isError ? (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <p className="text-label text-muted-foreground">{t('historyLoadFailed')}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void historyQuery.refetch()}
                disabled={historyQuery.isFetching}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${historyQuery.isFetching ? 'animate-spin' : ''}`}
                />
                {t('reload')}
              </Button>
            </div>
          ) : !historyQuery.data ? (
            <p className="py-6 text-center text-label text-muted-foreground">
              {t('noFreeHistory')}
            </p>
          ) : (
            <HistoryChart data={historyQuery.data} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="gap-3 min-[640px]:flex-row min-[640px]:items-center min-[640px]:justify-between">
          <div>
            <CardTitle>{t('allCurrenciesTitle')}</CardTitle>
            <CardDescription>
              {t('allCurrenciesDesc')}
            </CardDescription>
          </div>
          <SearchInput
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchAria')}
            wrapperClassName="w-full min-[640px]:w-64"
          />
        </CardHeader>
        <CardContent>
          {currenciesQuery.isLoading ? (
            <p className="py-8 text-center text-label text-muted-foreground">{t('loadingCurrencies')}</p>
          ) : currenciesQuery.isError ? (
            <div className="py-8 text-center">
              <p className="text-label text-destructive">{t('currenciesUnavailable')}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={refreshAll}
              >
                {t('reload')}
              </Button>
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-label text-muted-foreground">{t('noMatch')}</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 min-[560px]:grid-cols-2 min-[900px]:grid-cols-3">
              {filtered.map((item) => {
                const perUsd = item.code === 'USD' ? 1 : live?.usdPer?.[item.code]
                const active = item.code === from
                return (
                  <SelectableCard
                    key={item.code}
                    layout="block"
                    variant="outline"
                    selected={active}
                    onClick={() => pickFrom(item.code)}
                    className={cn(
                      'rounded-lg',
                      active
                        ? 'bg-primary/5'
                        : 'border-line-container bg-background hover:bg-accent',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="section-title-sm">
                        {locale.startsWith('zh') ? item.nameZh : item.nameEn || item.nameZh}
                      </span>
                      <span className="text-label tabular-nums text-muted-foreground">
                        {item.code}
                      </span>
                    </div>
                    <div className="mt-1 text-label text-muted-foreground">
                      {item.symbol} · {item.stablecoin ? t('stablecoin') : t('fiat')}
                    </div>
                    <div className="mt-2 text-label tabular-nums text-muted-foreground">
                      {t('usdRateLine', { rate: formatRate(perUsd, locale), code: item.code })}
                    </div>
                  </SelectableCard>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-center text-label text-muted-foreground">
        {t('footer')}
      </p>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

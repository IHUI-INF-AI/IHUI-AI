// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeftRight,
  Check,
  ChevronRight,
  Coins,
  Download,
  Info,
  Link2,
  RefreshCw,
  Search,
  Timer,
} from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  SelectableCard,
  NativeSelect,
} from '@ihui/ui-react'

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

import {
  FxCurrencyMeta,
  FxLive,
  FxQuote,
  FxHistory,
  DEFAULT_FROM,
  DEFAULT_TO,
  DEFAULT_AMOUNT,
  HISTORY_RANGES,
  QUICK_CODES,
  STATUS_TEXT,
  formatDateTime,
  formatRate,
  formatAmount,
  statusLine,
  sourceLabel,
  csvCell,
  HistoryChart,
} from './exchange-rates-shared'

export default function ExchangeRatesToolPage() {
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
    document.title = '汇率参考与换算 · IHUI AI'
  }, [])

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
      window.prompt('请复制当前链接', url)
    }
  }

  const exportRates = () => {
    const usdPer = live?.usdPer
    const cnyPerUsd = live?.cnyPer.USD
    if (!usdPer || typeof cnyPerUsd !== 'number' || currencies.length === 0) return
    const rows: Array<Array<string | number>> = [
      ['代码', '中文名', '英文名', '符号', '小数位', '1 美元等于', '1 单位折人民币'],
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
    rows.push(['生成时间', formatDateTime(live?.fetchedAt)])
    rows.push(['说明', '参考汇率，非交易报价；不提供人民币与虚拟币兑换。'])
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
    anchor.download = `参考汇率-${stamp}.csv`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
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

      <header className="flex flex-wrap items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Coins className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h1 className="page-title">汇率参考与换算</h1>
          <p className="text-label text-muted-foreground">
            25 个法币 + USDT · 参考汇率，不是交易报价
          </p>
        </div>
        <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={exportRates}
            disabled={!live?.usdPer || currencies.length === 0}
            aria-label="导出参考汇率表"
            title="导出 26 个参考币种的 CSV 表"
          >
            <Download className="h-4 w-4" />
            导出
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void copyLink()
            }}
            aria-label="复制当前换算链接"
          >
            {copied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
            {copied ? '已复制' : '复制链接'}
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
            aria-label="自动刷新参考汇率"
            title="开启后每 60 秒自动刷新一次"
          >
            <Timer className="h-4 w-4" />
            自动刷新
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={refreshAll}
            disabled={refreshing}
            aria-label="刷新汇率参考"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? '刷新中' : '刷新'}
          </Button>
        </div>
      </header>

      {liveQuery.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 rounded-lg border border-stroke-warning/70 bg-amber-50 px-3 py-2 text-label text-amber-900"
        >
          <Info className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1">参考快照暂时不可用；金额换算仍会尝试实时报价。</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void liveQuery.refetch()}
            disabled={liveQuery.isFetching}
          >
            {liveQuery.isFetching ? '重新加载中' : '重新加载'}
          </Button>
        </div>
      ) : null}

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
                  <NativeSelect
                    value={from}
                    onChange={(event) => setFrom(event.target.value)}
                    aria-label="源币种"
                    className="h-10 w-28 shrink-0 rounded-md border border-stroke-field bg-background px-2 text-body"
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
                aria-label="交换币种"
                title="交换币种"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </Button>

              <label className="space-y-1.5">
                <span className="text-label text-muted-foreground">到</span>
                <NativeSelect
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  aria-label="目标币种"
                  className="h-10 w-full rounded-md border border-stroke-field bg-background px-2 text-body"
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
                  当前参考价暂时不可用，请稍后重试。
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
              {typeof live?.sourceDivergencePercent === 'number' ? (
                <p>
                  源间校验：{live.sourceDivergencePercent.toFixed(2)}% 偏差，
                  {live.sourceDivergencePercent <= 2 ? '正常' : '超过阈值'}
                </p>
              ) : null}
              <p>支持币种：{currencies.length || '—'} 个（含 USDT）</p>
              {autoRefresh ? <p>自动刷新：已开启（60 秒）</p> : null}
            </div>
            <p className="rounded-md bg-muted/40 p-3 text-label leading-relaxed text-muted-foreground">
              参考汇率来自公开市场数据，可能延迟或偏离成交价；不构成交易报价，也不提供人民币与虚拟币兑换。
              USDT 是稳定币，价格可能脱锚，不等同于美元存款。
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>同一金额速查</CardTitle>
          <CardDescription>
            {amountValid && fromMeta
              ? `${amountNumber} ${from} 按美元基准折算`
              : '输入有效金额后显示主要币种参考值'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {quickRows.length === 0 ? (
            <p className="py-4 text-center text-label text-muted-foreground">
              暂无可用的交叉参考价
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2 min-[560px]:grid-cols-4 min-[900px]:grid-cols-8">
              {quickRows.map((row) => (
                <Button
                  variant="bare"
                  key={row.code}
                  type="button"
                  onClick={() => setTo(row.code)}
                  aria-label={`将目标币种切换为 ${row.nameZh}`}
                  aria-pressed={row.code === to}
                  className={`h-auto rounded-md p-2 text-left transition-colors ${
                    row.code === to
                      ? 'bg-primary/10 ring-1 ring-stroke-selected/30'
                      : 'bg-muted/40 hover:bg-muted/60'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-1 text-label text-muted-foreground">
                    <span>{row.code}</span>
                    <span className="truncate">{row.nameZh}</span>
                  </div>
                  <div className="mt-1 truncate font-semibold tabular-nums">
                    {row.symbol}
                    {formatAmount(row.value, row.decimals)}
                  </div>
                </Button>
              ))}
            </div>
          )}
          <p className="mt-2 text-label text-muted-foreground">
            按美元基准交叉计算，仅作参考；不含兑换手续费、价差和税费。
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="gap-3 min-[640px]:flex-row min-[640px]:items-start min-[640px]:justify-between">
          <div>
            <CardTitle>近 {historyDays === 365 ? '1 年' : `${historyDays} 天`}参考走势</CardTitle>
            <CardDescription>
              {historyEnabled
                ? `${from} → ${to} · 按交易日展示`
                : 'USDT 与部分币种暂无免费日线数据，只提供当前参考价'}
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label="历史走势区间">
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
                  {range.label}
                </Button>
              )
            })}
          </div>
        </CardHeader>
        <CardContent>
          {!historyEnabled ? (
            <p className="py-6 text-center text-label text-muted-foreground">
              该币种对暂无历史参考；当前换算仍可用。
            </p>
          ) : historyQuery.isLoading ? (
            <p className="py-6 text-center text-label text-muted-foreground">正在加载历史参考…</p>
          ) : historyQuery.isError && historyErrorStatus === 404 ? (
            <p className="py-6 text-center text-label text-muted-foreground">
              该币种对暂无免费历史参考，可能不在公开日线源的覆盖范围内。
            </p>
          ) : historyQuery.isError ? (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <p className="text-label text-muted-foreground">历史参考暂时加载失败，请稍后重试。</p>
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
                重新加载
              </Button>
            </div>
          ) : !historyQuery.data ? (
            <p className="py-6 text-center text-label text-muted-foreground">
              该币种对暂无免费历史参考，可能不在公开日线源的覆盖范围内。
            </p>
          ) : (
            <HistoryChart data={historyQuery.data} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="gap-3 min-[640px]:flex-row min-[640px]:items-center min-[640px]:justify-between">
          <div>
            <CardTitle>全部参考币种</CardTitle>
            <CardDescription>
              点任一币种，把它设为换算源；中文名、符号和小数位来自服务端
            </CardDescription>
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
            <div className="py-8 text-center">
              <p className="text-label text-destructive">币种目录暂时不可用，请稍后重试。</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={refreshAll}
              >
                重新加载
              </Button>
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-label text-muted-foreground">没有匹配的币种</p>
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
                        : 'border-stroke-default bg-background hover:bg-accent',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="section-title-sm">{item.nameZh}</span>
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
                  </SelectableCard>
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

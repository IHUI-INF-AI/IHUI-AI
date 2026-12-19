// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 汇率工具共享类型与格式化助手(2026-12-19 页面治理：自 page.tsx 拆出)
import type { useTranslations } from 'next-intl'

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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

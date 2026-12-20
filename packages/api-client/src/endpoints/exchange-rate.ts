// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 实时汇率端点封装(2026-11-14 立)。
 *
 * 后端:apps/api/src/routes/admin-exchange-rate.ts 的 GET /api/exchange-rates/live。
 * 用途:模型价格 / 聊天成本等展示层按「即时汇率」在 USD / CNY / USDT 之间换算;
 * 扣费仍以 CNY 为基准,本接口不参与计费。
 */
import { fetchApi } from '../client.js'

/** 实时汇率快照(1 外币 = cnyPer[币种] CNY;usdPer[币种] = 1 USD 可换多少该币种) */
export interface LiveFxRates {
  base: 'CNY'
  cnyPer: { USD: number; USDT: number }
  perCny: { USD: number; USDT: number }
  /** 全部支持币种相对 USD 的参考价(2026-12-12 扩到 26 法币 + USDT) */
  usdPer?: Record<string, number>
  /** 各货币对来源(审计/悬浮提示用) */
  sources: { usdCny: string; usdtCny: string }
  fetchedAt: string
  /** 汇率生效时间(上游报价时间,不是抓取时间) */
  effectiveAt?: string
  /** 快照年龄(秒) */
  ageSeconds?: number
  /** 外汇市场状态:open / closed_weekend / unknown */
  marketStatus?: 'open' | 'closed_weekend' | 'unknown'
  /** 上游不可用时为 true(前端仍可展示,但提示非实时) */
  stale: boolean
  /** 降级原因(rate_aged / refresh_failed / clock_skew / source_fallback ...) */
  staleReasons?: string[]
  /** 主备源 USD/CNY 偏离百分比(超过 2% 会告警) */
  sourceDivergencePercent?: number | null
  /** 是否正在后台刷新(此时返回的是上一份可用快照) */
  refreshing?: boolean
  ttlSeconds: number
}

/** 单对货币参考报价 */
export interface FxRateQuote {
  fromCurrency: string
  toCurrency: string
  rate: number
  inverse: number | null
  source: string
  effectiveAt: string | null
  asOf: string | null
  ageSeconds: number | null
  marketStatus: 'open' | 'closed_weekend' | 'unknown'
  stale: boolean
  staleReasons: string[]
  kind: 'reference'
  disclaimer: string
}

/** 金额换算结果 */
export interface FxConvertResult extends Omit<FxRateQuote, 'fromCurrency' | 'toCurrency'> {
  from: string
  to: string
  amount: number
  converted: number
}

/** 汇率币种元数据 */
export interface FxCurrencyMeta {
  code: string
  nameZh: string
  nameEn: string
  symbol: string
  decimals: number
  stablecoin: boolean
}

// 首屏 CurrencyRuntime 与货币选择器可能同时挂载;共享在途请求,只发一条汇率查询。
let liveExchangeRatesInflight: Promise<LiveFxRates | null> | null = null

/** 拉取实时汇率快照;接口不可用时返回 null(调用方降级为 CNY 展示) */
export function getLiveExchangeRates(): Promise<LiveFxRates | null> {
  if (!liveExchangeRatesInflight) {
    liveExchangeRatesInflight = fetchApi<LiveFxRates>('/api/exchange-rates/live')
      .then((res) => normalizeLiveFxRates(res.success ? res.data : null))
      .finally(() => {
        liveExchangeRatesInflight = null
      })
  }
  return liveExchangeRatesInflight
}

/**
 * 查询单对货币参考汇率(26 法币 + USDT)。
 *
 * 与 `/live` 的区别:这里由服务端做交叉汇率,端上不用自己算;找不到时返回 null,
 * 调用方可回退到静态汇率表或直接展示原币金额。
 */
export async function getExchangeRateQuote(
  from: string,
  to: string,
): Promise<FxRateQuote | null> {
  const params = new URLSearchParams({ from, to })
  const res = await fetchApi<FxRateQuote>(`/api/exchange-rates/rate?${params.toString()}`)
  return res.success ? res.data : null
}

/** 金额换算(参考汇率,非交易报价);失败返回 null */
export async function convertCurrency(
  from: string,
  to: string,
  amount: number,
): Promise<FxConvertResult | null> {
  const params = new URLSearchParams({ from, to, amount: String(amount) })
  const res = await fetchApi<FxConvertResult>(`/api/exchange-rates/convert?${params.toString()}`)
  return res.success ? res.data : null
}

/** 拉取支持币种元数据(含中文名);失败返回空数组,不阻塞页面 */
export async function listFxCurrencies(): Promise<FxCurrencyMeta[]> {
  const res = await fetchApi<{ list: FxCurrencyMeta[] }>('/api/exchange-rates/currencies')
  return res.success && Array.isArray(res.data?.list) ? res.data.list : []
}

/** 历史参考汇率的单个交易日 */
export interface FxHistoryPoint {
  /** YYYY-MM-DD（UTC） */
  date: string
  rate: number
}

/** 一对法币的日线参考汇率（只做展示，不是交易报价） */
export interface FxHistoryResult {
  base: string
  quote: string
  days: number
  points: FxHistoryPoint[]
  source: string
  fetchedAt: string
  disclaimer: string
}

/**
 * 取一对法币的日线参考汇率（默认 30 天）。
 * 没有免费历史覆盖的币种返回 null，调用方展示“暂无历史参考”即可。
 */
export async function getExchangeRateHistory(
  from: string,
  to: string,
  days = 30,
): Promise<FxHistoryResult | null> {
  const params = new URLSearchParams({ from, to, days: String(days) })
  const res = await fetchApi<FxHistoryResult>(`/api/exchange-rates/history?${params.toString()}`)
  return res.success ? res.data : null
}
function normalizeLiveFxRates(d: LiveFxRates | null | undefined): LiveFxRates | null {
  if (!d) return null
  if (
    typeof d.cnyPer?.USD !== 'number' ||
    typeof d.cnyPer?.USDT !== 'number' ||
    !(d.cnyPer.USD > 0) ||
    !(d.cnyPer.USDT > 0)
  ) {
    return null
  }
  return d
}

/**
 * 服务端(Next SSR)取汇率:显式基址 + 数据缓存窗口。
 *
 * 为什么单独一条(2026-11-19,守门 73 收口):SSR 里模块级 `setBaseUrl()` 的注入顺序
 * 不由请求方保证,`fetchApi` 的同源相对 URL 在 Node 侧没有 origin 可依;而端内自己拼
 * `${API_URL}/api/...` 直连又是"端内绕过 api-client"(门 73 明确要拦的那一型)。
 * 因此把这条 fetch 留在传输层:调用方只传基址,URL 拼接、响应壳解包、异常归一都在这里。
 */
export async function getLiveExchangeRatesAt(
  baseUrl: string,
  revalidateSeconds = 300,
): Promise<LiveFxRates | null> {
  const base = String(baseUrl ?? '').replace(/\/$/, '')
  try {
    const res = await fetch(`${base}/api/exchange-rates/live`, {
      // Next 的 data cache 字段;非 Next 运行时(纯 Node fetch)会忽略未知属性
      next: { revalidate: revalidateSeconds },
    } as RequestInit)
    if (!res.ok) return null
    const json = (await res.json()) as { success?: boolean; code?: number; data?: LiveFxRates }
    if (json.success !== true && json.code !== 0) return null
    return normalizeLiveFxRates(json.data)
  } catch {
    return null
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

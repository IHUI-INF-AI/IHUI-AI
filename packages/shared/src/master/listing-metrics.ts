// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 上架后真实数据回填的共享纯逻辑（2026-12-17 立）。
 *
 * 变现路径里「让总管写方案」解决从 0 到 1 上架；上架之后到底有没有曝光、有没有人问、
 * 成交几单，此前只靠总管每天 20:00 提醒、老板自己口头说 —— 数字没有一个能跨端留下来的地方。
 * 这里补上「记一笔」的单一真相源：
 *  - 数据结构与清洗：`normalizeListingMetrics`（读坏数据不崩、不把读不到画成 0）；
 *  - 记一笔/删一条：`applyListingMetric` / `removeListingMetric`；
 *  - 汇总：`summarizeListingMetrics`（咨询率、客单价均由真实录入值现算，不估算）；
 *  - 递给总管的话术：`buildMetricsPrompt`（只读真实录入值，要求给下一步动作，不替老板对外动作）。
 *
 * 存储位置：user_preferences(group='master_monetize_metrics', key='store')，零新表。
 */

import { resolveMasterText, type MasterTextFn } from './i18n'

const LISTING_METRICS_VERSION = 1
/** 最多记多少条在售记录（防止偏好值无限膨胀）。 */
export const LISTING_METRICS_MAX = 30
const MAX_COUNT = 9_999_999_999
const MAX_NAME = 120

interface ListingMetricEntry {
  name: string
  exposure: number
  inquiries: number
  orders: number
  revenueYuan: number
  /** ISO 时间：老板最后一次填入/修改这笔数据的时刻。 */
  recordedAt: string
}

export interface ListingMetricsStore {
  version: number
  items: ListingMetricEntry[]
}

interface ListingMetricsTotals {
  /** 记了数据的在售条目数 */
  listings: number
  exposure: number
  inquiries: number
  orders: number
  revenueYuan: number
  /** 咨询转成交率（0–1）；没有咨询记录时为 null，不用 0 冒充。 */
  conversionRate: number | null
  /** 每单平均收入（元）；没有成交时为 null。 */
  revenuePerOrderYuan: number | null
  /** 曝光转咨询率（0–1）；没有曝光时为 null。 */
  inquiryRate: number | null
}

export const EMPTY_LISTING_METRICS: ListingMetricsStore = {
  version: LISTING_METRICS_VERSION,
  items: [],
}

/** 把界面输入/接口值换算成非负数字；空串、乱码、负数、Infinity 一律返回 null。 */
export function toMetricNumber(value: unknown, decimals = 0): number | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) return null
    return clampMetricNumber(value, decimals)
  }
  if (typeof value !== 'string') return null
  const cleaned = value
    .trim()
    .replace(/[,，\s]/g, '')
    .replace(/^(?:¥|￥|元)+/, '')
    .replace(/元$/, '')
  if (!cleaned) return null
  if (!/^\d+(?:\.\d+)?$/.test(cleaned)) return null
  const n = Number(cleaned)
  if (!Number.isFinite(n) || n < 0) return null
  return clampMetricNumber(n, decimals)
}

function clampMetricNumber(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.min(MAX_COUNT, Math.round(value * factor) / factor)
}

function cleanName(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, MAX_NAME) : ''
}

/**
 * 把存储里读出来的任意值清洗成合法 store。
 * 坏条目直接丢（不补 0 冒充）；同名条目后者覆盖前者；最多保留 LISTING_METRICS_MAX 条。
 */
export function normalizeListingMetrics(raw: unknown): ListingMetricsStore {
  let source: unknown = raw
  if (typeof source === 'string') {
    if (!source.trim()) return { ...EMPTY_LISTING_METRICS, items: [] }
    try {
      source = JSON.parse(source)
    } catch {
      return { ...EMPTY_LISTING_METRICS, items: [] }
    }
  }
  const itemsRaw =
    source && typeof source === 'object' && Array.isArray((source as { items?: unknown }).items)
      ? (source as { items: unknown[] }).items
      : Array.isArray(source)
        ? source
        : []
  const byName = new Map<string, ListingMetricEntry>()
  for (const item of itemsRaw) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const name = cleanName(row.name)
    if (!name) continue
    const exposure = toMetricNumber(row.exposure, 0)
    const inquiries = toMetricNumber(row.inquiries, 0)
    const orders = toMetricNumber(row.orders, 0)
    const revenueYuan = toMetricNumber(row.revenueYuan, 2)
    if (exposure === null || inquiries === null || orders === null || revenueYuan === null) continue
    const recordedAt =
      typeof row.recordedAt === 'string' && row.recordedAt.trim()
        ? row.recordedAt.trim().slice(0, 40)
        : ''
    byName.set(name, { name, exposure, inquiries, orders, revenueYuan, recordedAt })
  }
  return {
    version: LISTING_METRICS_VERSION,
    items: Array.from(byName.values()).slice(0, LISTING_METRICS_MAX),
  }
}

interface ListingMetricDraft {
  name: string
  exposure: string
  inquiries: string
  orders: string
  revenueYuan: string
}

type ListingMetricSaveResult =
  | { ok: true; store: ListingMetricsStore; entry: ListingMetricEntry }
  | { ok: false; error: string; store: ListingMetricsStore }

/**
 * 记一笔（同名覆盖）。空白的曝光/咨询/成交/收入按 0 收下 —— 这些格子老板没填就是 0；
 * 非数字或负数明确报错，不悄悄改成 0。
 */
export function applyListingMetric(
  store: ListingMetricsStore,
  draft: ListingMetricDraft,
  nowIso = new Date().toISOString(),
  t?: MasterTextFn,
): ListingMetricSaveResult {
  const tr = resolveMasterText(t)
  const name = cleanName(draft.name)
  if (!name) return { ok: false, error: tr('master.shared.metricErrName'), store }
  const exposure = toMetricNumber(draft.exposure || '0', 0)
  if (exposure === null) return { ok: false, error: tr('master.shared.metricErrExposure'), store }
  const inquiries = toMetricNumber(draft.inquiries || '0', 0)
  if (inquiries === null) return { ok: false, error: tr('master.shared.metricErrInquiries'), store }
  const orders = toMetricNumber(draft.orders || '0', 0)
  if (orders === null) return { ok: false, error: tr('master.shared.metricErrOrders'), store }
  const revenueYuan = toMetricNumber(draft.revenueYuan || '0', 2)
  if (revenueYuan === null) return { ok: false, error: tr('master.shared.metricErrRevenue'), store }
  const entry: ListingMetricEntry = {
    name,
    exposure,
    inquiries,
    orders,
    revenueYuan,
    recordedAt: nowIso,
  }
  const rest = store.items.filter((item) => item.name !== name)
  return {
    ok: true,
    store: {
      version: LISTING_METRICS_VERSION,
      items: [entry, ...rest].slice(0, LISTING_METRICS_MAX),
    },
    entry,
  }
}

export function removeListingMetric(store: ListingMetricsStore, name: string): ListingMetricsStore {
  return {
    version: LISTING_METRICS_VERSION,
    items: store.items.filter((item) => item.name !== name),
  }
}

export function summarizeListingMetrics(store: ListingMetricsStore): ListingMetricsTotals {
  let exposure = 0
  let inquiries = 0
  let orders = 0
  let revenueYuan = 0
  for (const item of store.items) {
    exposure += item.exposure
    inquiries += item.inquiries
    orders += item.orders
    revenueYuan += item.revenueYuan
  }
  revenueYuan = Math.round(revenueYuan * 100) / 100
  return {
    listings: store.items.length,
    exposure,
    inquiries,
    orders,
    revenueYuan,
    inquiryRate: exposure > 0 ? inquiries / exposure : null,
    conversionRate: inquiries > 0 ? orders / inquiries : null,
    revenuePerOrderYuan: orders > 0 ? revenueYuan / orders : null,
  }
}

/** 百分比文本；null（没有分母）返回「—」，不写 0%。 */
export function metricPercentText(rate: number | null): string {
  if (rate === null || !Number.isFinite(rate)) return '—'
  const pct = rate * 100
  if (pct > 0 && pct < 0.1) return '<0.1%'
  return `${pct.toFixed(1)}%`
}

/** 金额文本：整数不带小数，非整数保留两位。 */
export function yuanText(value: number): string {
  if (!Number.isFinite(value)) return '—'
  return Number.isInteger(value) ? `¥${value}` : `¥${value.toFixed(2)}`
}

/** 面板上那行汇总文案（三端共用）。 */
export function metricsSummaryText(store: ListingMetricsStore, t?: MasterTextFn): string {
  const tr = resolveMasterText(t)
  if (store.items.length === 0) return tr('master.shared.metricEmpty')
  const total = summarizeListingMetrics(store)
  return tr('master.shared.metricSummary', {
    listings: total.listings,
    exposure: total.exposure,
    inquiries: total.inquiries,
    orders: total.orders,
    revenue: yuanText(total.revenueYuan),
    rate: metricPercentText(total.conversionRate),
  })
}

/**
 * 让总管按真实录入数据给下一步。明确写「老板手工记的」与记录日期，
 * 不许模型把它当成后台自动同步的数据；空 store 不调用（界面不显示按钮）。
 */
export function buildMetricsPrompt(
  store: ListingMetricsStore,
  focusName?: string,
  t?: MasterTextFn,
): string {
  const tr =
    t && t('master.monetizeDraft.metricsPromptIntro') !== 'master.monetizeDraft.metricsPromptIntro'
      ? t
      : undefined
  const fill = (template: string, params?: Record<string, string | number>) =>
    params
      ? template.replace(/\{(\w+)\}/g, (match, name: string) =>
          Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
        )
      : template
  const say = (key: string, fallback: string, params?: Record<string, string | number>) => {
    if (!tr) return fill(fallback, params)
    const fullKey = `master.monetizeDraft.${key}`
    const out = tr(fullKey, params)
    return out && out !== fullKey ? out : fill(fallback, params)
  }
  const total = summarizeListingMetrics(store)
  const lines = store.items.map((item) => {
    const day = item.recordedAt
      ? item.recordedAt.slice(0, 10)
      : say('metricsPromptNoDate', '未记日期')
    return say(
      'metricsPromptLine',
      `- 《${item.name}》：曝光 ${item.exposure}、咨询 ${item.inquiries}、成交 ${item.orders}、收入 ${yuanText(item.revenueYuan)}（最近记录 ${day}）`,
      {
        name: item.name,
        exposure: item.exposure,
        inquiries: item.inquiries,
        orders: item.orders,
        revenue: yuanText(item.revenueYuan),
        day,
      },
    )
  })
  const focus = focusName && store.items.some((item) => item.name === focusName) ? focusName : ''
  const avg =
    total.revenuePerOrderYuan !== null
      ? yuanText(Math.round(total.revenuePerOrderYuan * 100) / 100)
      : ''
  const totals = say(
    avg ? 'metricsPromptTotalWithAvg' : 'metricsPromptTotal',
    `合计：曝光 ${total.exposure}、咨询 ${total.inquiries}、成交 ${total.orders}、收入 ${yuanText(total.revenueYuan)}；曝光转咨询 ${metricPercentText(total.inquiryRate)}，咨询转成交 ${metricPercentText(total.conversionRate)}${avg ? `，平均每单 ${avg}` : ''}。`,
    {
      exposure: total.exposure,
      inquiries: total.inquiries,
      orders: total.orders,
      revenue: yuanText(total.revenueYuan),
      inquiryRate: metricPercentText(total.inquiryRate),
      conversionRate: metricPercentText(total.conversionRate),
      avg,
    },
  )
  return [
    say(
      'metricsPromptIntro',
      '这是我上架后自己一笔一笔记下的真实数据（不是平台后台自动同步的，只有我填过的条目）：',
    ),
    ...lines,
    totals,
    focus ? say('metricsPromptFocus', `今天重点看《${focus}》。`, { focus }) : '',
    say(
      'metricsPromptAsk',
      '请按这些真实数字帮我判断：问题更可能卡在曝光、咨询还是成交？今天只给 1 个最值得先做的改进动作；如果该改标题/定价/发布文案，直接给我能复制去改的版本。别编我没记过的数据，也别替我对外发送或改价。',
    ),
  ]
    .filter(Boolean)
    .join('\n')
}

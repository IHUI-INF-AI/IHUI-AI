// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Compact 数字格式化工具(跨端共享,2026-08-01 P3-4.2 批次5 立,从 apps/web/src/lib/number-format.ts 下沉)。
 *
 * locale-aware:en → 1.2M / 12K,zh-CN → 1.2 亿 / 1.2 万,ja → 1.2 億 / 1.2 万,ko → 1.2억 / 1.2만
 *
 * 注:getLocale(SSR 安全读 document.documentElement.lang)留在各端实现,
 * 因为它依赖 DOM API,各端可自行注入 locale(如 RN 端从 i18n state 读取)。
 */

/**
 * compact 数字格式化(< 10000 时返回原数字字符串,>= 10000 时用 Intl compact)。
 * - HotRanking / AiFeedTimeline 热度值
 * - TrendChartDialog Y 轴刻度
 *
 * 调用方负责传入 locale(如 web 端从 document.documentElement.lang 读取,RN 端从 i18n state 读取)。
 *
 * BUG-28⑤:只有 null/undefined(缺席)返回空串。真实 0 是有效值,必须渲染成 "0",
 * 与「0 与缺席不可互换」(packages/types/src/api-contracts.ts)一致 —— 旧实现把
 * n === 0 一并归入空值,会把真实的 0 热度 / 0 刻度静默抹成空白。
 */
export function formatCompact(n: number | null | undefined, locale: string): string {
  if (n === null || n === undefined) return ''
  if (n < 10000) return String(n)
  return new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(n)
}
/** 构造数字格式化器；不传 locale/options 时与原生 Intl.NumberFormat 默认行为一致（最多三位小数）。 */
export function createNumberFormatter(
  locale?: string | null,
  options?: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  return new Intl.NumberFormat(locale ?? undefined, options)
}

/**
 * 创建可复用的金额格式化器，供同一渲染周期内多处金额展示共用，避免每页重复声明 Intl 配置。
 * 默认人民币、两位小数、带千分位。
 */
export function createCurrencyFormatter(
  locale: string = 'zh-CN',
  currency: string = 'CNY',
): Intl.NumberFormat {
  return createNumberFormatter(locale, { style: 'currency', currency })
}

/** 按指定小数位四舍五入（默认两位；金额/坐标/缩放同一口径）。 */
export function roundTo(value: number, digits = 2): number {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

/** 分 → 元字符串（9900 → "99.00"；空值按 0 处理）。 */
export function centsToYuanString(cents: number | null | undefined): string {
  return ((cents ?? 0) / 100).toFixed(2)
}

/** 基点（1% = 100bp）→ 百分比数值（500 → 5），用于费率表单回填。 */
export function basisPointsToPercent(basisPoints: number): number {
  const n = Number(basisPoints)
  return Number.isFinite(n) ? n / 100 : 0
}

/** 基点（1% = 100bp）→ 百分比展示串（500 → "5.00%"）。 */
export function formatBasisPointsPercent(basisPoints: number, fractionDigits = 2): string {
  return `${basisPointsToPercent(basisPoints).toFixed(fractionDigits)}%`
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

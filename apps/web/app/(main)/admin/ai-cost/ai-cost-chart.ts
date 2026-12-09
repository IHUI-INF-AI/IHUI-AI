// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-12-07:从 app/(main)/admin/ai-cost/page.tsx 抽出。Next 16 构建期会校验页面文件的导出集合,
// 页面里再 export 这些常量/函数会直接判构建失败(TS2344)。本文件不参与页面导出校验。
import type { ByModel } from './page'

/** "按模型"图最多单独呈现的行数;超出部分折叠成一条"其他"余量片(总数仍如实标出)。 */
export const MODEL_CHART_ROW_LIMIT = 10

/** 非有限数(NaN / ±Infinity)的读数占位 —— 绝不把 `NaN` / `∞` 打进界面。 */
export const NUM_FALLBACK = '--'

/** 余量片在列表里的 React key(与任何真实模型名都不会撞,故不必加前缀消毒)。 */
export const OTHER_SLICE_KEY = '\u0000other'

/**
 * API 侧 cost 是 `string | number`(Drizzle numeric 直出),tokens/calls 是 number;
 * 任何非有限值都归 0,这样它既不进求和也不炸读数。
 */
export function toFiniteNumber(value: string | number | null | undefined): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : 0
}

/** 数值读数:有限数交给 formatter,非有限数一律 `--`(而非 formatter 打出的 `NaN`/`∞`)。 */
export function formatFiniteNumber(fmt: Intl.NumberFormat, value: number): string {
  return Number.isFinite(value) ? fmt.format(value) : NUM_FALLBACK
}

/**
 * dateKey → 日轴标签。
 * 解析不出(脏值)时**原样返回 dateKey**,而不是抛 RangeError 把整屏炸掉 ——
 * 把没认出的值显示出来,永远比让它消失(或让页面崩)更可诊断。
 */
export function formatDayLabel(fmt: Intl.DateTimeFormat, dateKey: string): string {
  const ts = Date.parse(dateKey)
  return Number.isFinite(ts) ? fmt.format(new Date(ts)) : dateKey
}

/** 图表的一行。`isOther` 为真的那一行是被折叠出来的"其他"余量片。 */
export interface ModelChartRow {
  readonly model: string
  /** 费用,单位分(与 API 原值同单位,渲染时再 /100)。 */
  readonly cost: number
  readonly tokens: number
  readonly calls: number
  readonly isOther: boolean
  /** 这片折叠掉了几个模型;非余量片为 0。 */
  readonly mergedCount: number
}

export interface ModelChartData {
  readonly rows: readonly ModelChartRow[]
  /** 全母:参与统计的模型总数(含被折叠进"其他"的那些)。 */
  readonly totalModelCount: number
  /** 全母费用(分),等于 rows 各行 cost 之和 —— 这条恒等式是本票的验收断言。 */
  readonly totalCost: number
  readonly totalTokens: number
}

/**
 * 把"按模型"原始行折成展示行:超过 `limit` 时保留前 `limit` 条 + 一条"其他"余量片。
 *
 * 三条不可漂的写法:
 *  - 余量片是**真累加**剩余各项,不是 `total − head` 的减法 —— 减法会把求和误差
 *    和任何后来的过滤规则都吞进"其他"里,读起来对得上但算不出来源。
 *  - 先过滤 0 值项(cost 与 tokens 皆为 0),它们不贡献任何读数却会占掉展示名额,
 *    把有效模型挤出图表。带 cost 的行永不因 tokens=0 被丢。过滤 0 值不破坏求和恒等式。
 *  - 按 cost 降序取"前 N 大"(V8 的 sort 稳定 ⇒ API 已排序时同值行保持原序)。
 */
export function buildModelChartData(
  source: readonly ByModel[],
  limit: number = MODEL_CHART_ROW_LIMIT,
): ModelChartData {
  const normalized = source
    .map((m) => ({
      model: m.model,
      cost: toFiniteNumber(m.cost),
      tokens: toFiniteNumber(m.tokens),
      calls: toFiniteNumber(m.calls),
    }))
    .filter((m) => m.cost !== 0 || m.tokens !== 0)
    .sort((a, b) => b.cost - a.cost)

  const totalCost = normalized.reduce((sum, m) => sum + m.cost, 0)
  const totalTokens = normalized.reduce((sum, m) => sum + m.tokens, 0)

  if (normalized.length <= limit) {
    return {
      rows: normalized.map((m) => ({ ...m, isOther: false, mergedCount: 0 })),
      totalModelCount: normalized.length,
      totalCost,
      totalTokens,
    }
  }

  const head = normalized.slice(0, limit)
  const tail = normalized.slice(limit)
  const otherRow: ModelChartRow = {
    // 展示文案由渲染处取词表(本函数不碰 i18n),故 model 留空。
    model: '',
    cost: tail.reduce((sum, m) => sum + m.cost, 0),
    tokens: tail.reduce((sum, m) => sum + m.tokens, 0),
    calls: tail.reduce((sum, m) => sum + m.calls, 0),
    isOther: true,
    mergedCount: tail.length,
  }
  return {
    rows: [...head.map((m) => ({ ...m, isOther: false, mergedCount: 0 })), otherRow],
    totalModelCount: normalized.length,
    totalCost,
    totalTokens,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

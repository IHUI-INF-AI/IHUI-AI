// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​‌​‌​‌‍‍‌​‌‌‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌​‌‌​‌​​‌​‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌​‌‌​‌​​‌​‌‌‍‍‌‌​‌‌‌​‌‌‌‍‌‌​​‌‌​​⁠

/**
 * 金额数字动效单一真相源（2026-12-24 李总定稿方案 A）。
 *
 * 全项目「金额数字」的入场滚动、逐位纵向滚轮、高亮语义都只认这一份：
 * - 首次进入：0 → 实际金额，约 800ms 缓出；
 * - 金额刷新：逐位纵向滚轮约 600ms，随后一次轻微高亮（仅 money 语义启用）；
 * - neutral（积分、次数、普通统计等）：只滚数字，不允许金色扫光；
 * - 不翻牌、不做第二套并行实现；RN / Web 各自原生渲染时统一 import 本 spec。
 */

import { formatPrice, formatZhihui } from '../utils/format'

export type MoneyNumberTone = 'money' | 'neutral'

export const MONEY_NUMBER_SPEC = {
  /** 入场 0 → 目标金额时长（毫秒） */
  enterMs: 800,
  /** 余额刷新逐位滚轮时长（毫秒） */
  rollMs: 600,
  /** 金色高亮进入时长（毫秒） */
  highlightInMs: 220,
  /** 金色高亮退场时长（毫秒） */
  highlightOutMs: 380,
} as const

export type MoneyNumberRollState = {
  from: string
  to: string
  direction: 1 | -1
}

/** 只有「钱」语义才允许金色高亮；默认 neutral，调用方必须显式声明 money。 */
export function moneyNumberHighlightEnabled(tone: MoneyNumberTone): boolean {
  return tone === 'money'
}

/** 缓出曲线：与入场/滚轮共用的唯一时间函数。 */
export function moneyNumberEaseOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t))
  return 1 - (1 - clamped) ** 3
}

export function moneyNumberIsDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9'
}

/** 生成从 old 滚到 next 的数字序列（进位/退位按 0-9 环形）；方向与金额增减一致。 */
export function moneyNumberRollSequence(from: number, to: number, direction: 1 | -1): number[] {
  const seq = [from]
  let cur = from
  for (let guard = 0; guard < 10 && cur !== to; guard += 1) {
    cur = (cur + direction + 10) % 10
    seq.push(cur)
  }
  return seq
}

/** 同形数字（长度一致，非数字字符保持不变）才走逐位滚轮；否则回退到数值滚动。 */
export function moneyNumberCanRollDigitByDigit(from: string, to: string): boolean {
  const a = Array.from(from)
  const b = Array.from(to)
  if (a.length !== b.length) return false
  return a.every((ch, index) => {
    const next = b[index]
    if (next === undefined) return false
    return ch === next || (moneyNumberIsDigit(ch) && moneyNumberIsDigit(next))
  })
}
/** 元值 → 两位小数纯文本（不带货币符号；非有限值显示占位符）。 */
export function moneyNumberFormatYuan(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return '—'
  return formatPrice(Math.round(value * 100))
}

/** 元值滚动中格式化（两位小数、不带货币符号）。 */
export function moneyNumberFormatYuanCount(value: number): string {
  return formatPrice(Math.round(value * 100))
}

/** 分 → 人民币文本（带 ¥，两位小数）；统一给 RN/Web 的 MoneyNumberText 当 format。 */
export function moneyNumberFormatMoney(
  cents: number | undefined,
  options: { currency?: boolean; empty?: string } = {},
): string {
  if (cents === undefined || !Number.isFinite(cents)) return options.empty ?? '—'
  const text = formatPrice(Math.round(cents))
  return options.currency === false ? text : `¥${text}`
}

/** 滚动过程中的分值格式化（与最终值同口径，保证滚轮逐位对齐）。 */
export function moneyNumberFormatMoneyCount(
  cents: number,
  options: { currency?: boolean } = {},
): string {
  const text = formatPrice(Math.round(cents))
  return options.currency === false ? text : `¥${text}`
}

/** 智汇值文本（整数、可带单位后缀）；非有限值显示占位符。 */
export function moneyNumberFormatPoints(
  points: number | undefined,
  options: { unit?: string; empty?: string } = {},
): string {
  if (points === undefined || !Number.isFinite(points)) return options.empty ?? '—'
  const text = formatZhihui(points)
  return options.unit ? `${text} ${options.unit}` : text
}

export function moneyNumberFormatPointsCount(
  points: number,
  options: { unit?: string } = {},
): string {
  const text = formatZhihui(points)
  return options.unit ? `${text} ${options.unit}` : text
}
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 仅保留字符串值并去掉首尾空白，非字符串回空串。 */
export function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** 仅保留字符串值（不裁剪空白），非字符串回空串。 */
export function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

/** 仅保留非空字符串（不裁剪空白），其余回 undefined。 */
export function asNonEmptyStringOrUndefined(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

/** 仅保留非空字符串（不裁剪空白），其余回 null。 */
export function asNonEmptyString(value: unknown): string | null {
  return asNonEmptyStringOrUndefined(value) ?? null
}

export interface ToStringArrayOptions {
  /** 最多保留的条目数，不传不限制。 */
  max?: number
  /** 是否裁剪每条首尾空白，默认裁剪。 */
  trim?: boolean
  /** 是否跳过空白条目，默认跳过。 */
  skipBlank?: boolean
}

/** 把未知值收成字符串数组：可控制裁剪、空白过滤与条数上限，供各业务统一使用。 */
export function toStringArray(value: unknown, options: ToStringArrayOptions = {}): string[] {
  if (!Array.isArray(value)) return []
  const { max = Number.POSITIVE_INFINITY, trim = true, skipBlank = true } = options
  const out: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') continue
    const text = trim ? item.trim() : item
    if (skipBlank && text.trim().length === 0) continue
    out.push(text)
    if (out.length >= max) break
  }
  return out
}

/** 把任意文本折叠为单行（连续空白压成一个空格并裁剪首尾），可按长度截断。 */
export function normalizeSingleLineText(value: unknown, max = Number.POSITIVE_INFINITY): string {
  const text = (typeof value === 'string' ? value : '').replace(/\s+/g, ' ').trim()
  return text.length > max ? text.slice(0, max) : text
}

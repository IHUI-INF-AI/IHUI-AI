// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { zhihuiValueSourceLabel } from '@ihui/api-client'

/** 智汇值：账内整数「分」存储，对外显示两位小数（1 元 = 1 智汇值 = 100 分）。 */
export function formatZhihui(cents: number | null | undefined): string {
  const v = Number(cents ?? 0)
  if (!Number.isFinite(v)) return '0.00'
  return (v / 100).toFixed(2)
}

/** 带正负号的智汇值金额（流水用）。 */
export function formatZhihuiSigned(cents: number | null | undefined): string {
  const v = Number(cents ?? 0)
  if (!Number.isFinite(v)) return '0.00'
  return `${v >= 0 ? '+' : '-'}${(Math.abs(v) / 100).toFixed(2)}`
}

/** 统一流水来源 → 业务中文（单一来源：@ihui/api-client，Web 与 App 共用）。 */
export function zhihuiSourceLabel(source: string): string {
  return zhihuiValueSourceLabel(source)
}
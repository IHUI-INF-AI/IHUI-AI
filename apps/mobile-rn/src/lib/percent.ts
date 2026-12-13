// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 百分比展示(预算条 / 上下文账本共用)。
 *
 * 整数不带小数位、非整数保留一位 —— 两处原本各写一份逐字相同的实现,
 * 收在这一处,避免一边改一边漏。
 */
export function formatPercent(percent: number): string {
  return Number.isInteger(percent) ? `${percent}%` : `${percent.toFixed(1)}%`
}

/** 金额统一展示：非数字回退破折号，数字保留两位小数。 */
export function formatMoney(value: number | null | undefined): string {
  if (typeof value !== 'number') return '—'
  return value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

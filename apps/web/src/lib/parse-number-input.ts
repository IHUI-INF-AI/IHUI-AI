/** 将表单输入字符串解析为有限非负数;空串或非法值回退 null(防御 NaN/负数)。 */
export function parseNonNegativeNumberInput(value: string): number | null {
  if (value === '') return null
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : null
}

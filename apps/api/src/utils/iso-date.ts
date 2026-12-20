/** 将未知时间输入解析为 ISO 字符串；空值与无效日期返回 null。 */
export function toIso(value: unknown): string | null {
  if (value === null || value === undefined) return null
  const date = value instanceof Date ? value : new Date(String(value))
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

/** 按字段顺序取记录中第一个非空展示值；全部为空时回退指定占位符。 */
export function firstDisplayText(
  row: Record<string, unknown>,
  keys: readonly string[],
  fallback = '—',
): string {
  for (const key of keys) {
    const value = row[key]
    if (value === null || value === undefined || value === '') continue
    return String(value)
  }
  return fallback
}

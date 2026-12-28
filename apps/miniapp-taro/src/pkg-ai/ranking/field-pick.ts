/** 取字段值,兼容后端返回的多种命名:按 keys 顺序取第一个非空值并转字符串,无命中返回空串。 */
export function pickField(obj: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    const v = obj[k]
    if (v !== undefined && v !== null && v !== '') return String(v)
  }
  return ''
}

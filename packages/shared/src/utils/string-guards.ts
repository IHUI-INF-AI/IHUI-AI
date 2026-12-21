/** 可选字符串守卫:仅接受 string,其余返回 undefined。 */
export function asOptionalString(v: unknown): string | undefined {
  return typeof v === 'string' ? v : undefined
}

/** 字符串兜底:仅接受 string,其余返回空串。 */
export function asStringOrEmpty(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

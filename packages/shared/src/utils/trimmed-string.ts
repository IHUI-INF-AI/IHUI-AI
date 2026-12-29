/** 把未知值归一为两端去空白的字符串；非字符串一律返回空串（Web / RN / API 共用）。 */
export function trimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}
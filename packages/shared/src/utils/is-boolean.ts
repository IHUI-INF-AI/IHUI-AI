/** 严格判断值是否为 boolean(排除字符串/数字等真值伪装)。 */
export function isBoolean(v: unknown): v is boolean {
  return typeof v === 'boolean'
}

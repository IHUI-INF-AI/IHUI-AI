/**
 * 把未知输入压成去首尾空白的标量文本。
 * 注意:对象按 String(obj) 归一,不做 JSON 展开;这是部署台账历史口径。
 */
export function scalarText(value) {
  if (typeof value === 'string') return value.trim()
  if (value === null || value === undefined) return ''
  return String(value).trim()
}

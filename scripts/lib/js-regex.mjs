/**
 * 从正则字面量起始斜杠(s[i] === '/')找到结束斜杠位置;
 * 处理转义与字符类;遇到换行或未闭合返回 -1。
 * 路由事实提取等词法器共用,禁止再各抄一份。
 */
export function regexLiteralEnd(s, i) {
  let j = i + 1
  let inClass = false
  for (; j < s.length; j++) {
    const c = s[j]
    if (c === '\n') return -1
    if (c === '\\') {
      j++
      continue
    }
    if (c === '[') inClass = true
    else if (c === ']') inClass = false
    else if (c === '/' && !inClass) return j
  }
  return -1
}

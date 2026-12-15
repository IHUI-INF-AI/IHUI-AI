/**
 * 从开括号位置起读一段配平片段(跳过字符串里的括号),返回 `{ end, inner }`;未配平返回 null。
 *
 * 立因(2026-12-15,§0.6):benchmarks/lib/dry-judge 与 benchmarks/lib/test-author-judge
 * 各写一份 readBalanced,逐字同体。
 * @param {string} code
 * @param {number} openIdx 开括号下标
 * @param {string} openCh 例 `(`
 * @param {string} closeCh 例 `)`
 */
export function readBalanced(code, openIdx, openCh, closeCh) {
  let depth = 0
  for (let i = openIdx; i < code.length; i += 1) {
    const c = code[i]
    if (c === "'" || c === '"' || c === '`') {
      const q = c
      i += 1
      while (i < code.length && code[i] !== q) {
        if (code[i] === '\\') i += 1
        i += 1
      }
      continue
    }
    if (c === openCh) depth += 1
    else if (c === closeCh) {
      depth -= 1
      if (depth === 0) return { end: i, inner: code.slice(openIdx + 1, i) }
    }
  }
  return null
}
/**
 * Python 源码扫描的小工具:剥行注释(保留字符串里的 `#`)。
 *
 * 立因(2026-12-15,§0.6):check-capability-matrix 与 check-tool-registry-integrity
 * 各写一份 stripPyLineComments,逐字同体。只处理单行注释;三引号块注释不在此列
 * (两门判的是「代码里有没有这个标识符」,块注释里的文档串按原文保留更保守)。
 */
export function stripPyLineComments(src) {
  const out = []
  for (const line of src.split('\n')) {
    let buf = ''
    let quote = null
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (quote) {
        if (ch === '\\') {
          buf += ch + (line[i + 1] ?? '')
          i++
          continue
        }
        if (ch === quote) quote = null
        buf += ch
        continue
      }
      if (ch === '"' || ch === "'") {
        quote = ch
        buf += ch
        continue
      }
      if (ch === '#') break
      buf += ch
    }
    out.push(buf)
  }
  return out.join('\n')
}
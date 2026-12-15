/**
 * 文本摘要取用 —— 单一真相源(2026-12-15,§0.6)。
 *
 * 立因:audit-decision-chain 与 feedback-loop-status 各写一份 textOf,逐字同体。
 * 保留原语义:数组/对象/标量一律压成一个短串,超长截断加省略号。
 */
export function textSummary(v, max) {
  if (v === null || v === undefined) return ''
  let s
  if (Array.isArray(v)) s = v.map((x) => textSummary(x, max)).filter(Boolean).join(', ')
  else if (typeof v === 'object') s = JSON.stringify(v)
  else s = String(v)
  s = s.replace(/\s+/g, ' ').trim()
  return s.length > max ? `${s.slice(0, max)}…` : s
}
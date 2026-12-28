// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 存量棘轮锚点的三件纯函数 —— 门里只留判据,账本算术全在这里。
 *
 * 立因(2026-12-15,§0.6):
 * - `tightenAnchors` / `anchorRegression` 在 check-button-border-color 与
 *   check-radius-role-conformance 里各写一份(逐字同体);
 * - `applyRatchet` 在 check-grafana-metric-exists 与 check-panel-metric-exists 里各写一份。
 * 三件都是「锚点怎么收紧、怎么判回潮、超了怎么报」,同类判据全仓一份(§0.6)。
 */

/**
 * 把锚点台账按本面实测收紧(只下调,不上升)。
 * @param {Record<string, number>} anchors 键形 `file|规则`
 * @param {Array<{file: string, counts?: Record<string, number>}>} perFile 本面逐文件计数
 */
export function tightenAnchors(anchors, perFile) {
  const out = { ...(anchors || {}) }
  const tightened = []
  const knownFiles = new Set((perFile || []).map((e) => e.file))
  for (const e of perFile || []) {
    for (const [key, ledgerCap] of Object.entries(anchors || {})) {
      const [file] = key.split('|')
      if (file !== e.file) continue
      const cap = Number(e.counts?.[key] ?? 0)
      if (cap < Number(ledgerCap)) {
        tightened.push({ key, was: Number(ledgerCap), now: cap })
        out[key] = cap
      }
    }
  }
  return { anchors: out, tightened, files: [...knownFiles] }
}

/**
 * 判锚点回潮:旧键消失、旧键上升、新键带账,三种都算红。
 * @returns {string[]} 中文说明(空数组 = 无回潮)
 */
export function anchorRegression(prev, next) {
  const had = Object.keys(prev || {}).length > 0
  if (!had) return []
  const bad = []
  for (const [k, cap] of Object.entries(prev || {})) {
    const n = Number(next?.[k])
    if (!Number.isFinite(n)) bad.push(`${k}:锚点消失(旧 ${cap})`)
    else if (n > cap) bad.push(`${k}:锚点上升 ${cap} → ${n}`)
  }
  for (const [k, n] of Object.entries(next || {})) {
    if (k in prev) continue
    if (Number(n) > 0)
      bad.push(`${k}:新键带账(${n})—— 台账一经建立只许下调,存量要纳管请人工改并写明理由`)
  }
  return bad
}

/**
 * 差值棘轮:本次计数超锚点的项,按超出量降序(超出量相同按 key 升序)。
 * @param {Record<string, number>} counts
 * @param {Record<string, number>} anchors
 */
export function applyRatchet(counts, anchors) {
  const red = []
  for (const [key, n] of Object.entries(counts)) {
    const cap = Number(anchors?.[key] ?? 0)
    if (n > cap) red.push({ key, count: n, cap })
  }
  return red.sort((a, b) => b.count - b.cap - (a.count - a.cap) || a.key.localeCompare(b.key))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

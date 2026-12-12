// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * path-value-loss.mjs —— **路径值级丢弃判据**(2026-12-12 立,判据单源 §0.6)。
 *
 * ## 为什么内容级闸看不见它
 *
 * `content-loss-gate.mjs` 判的是**存在性**:`scripts/data/**` 的键还在不在、活文档的行还在不在。
 * 它判不出「键都还在、行都还在,但整条路径的 blob 被退回了基线版本」——2026-12 实测的形态:
 * 一次 sync merge(`35e4abf6275`)丢了 11 条路径,8 个 RN 组件的**行都还在**(旧版也有那些行),
 * 内容闸判绿、事故照发生。存在性与值回退是两件事,必须两把尺。
 *
 * ## 判据
 *
 * 四元组 `<基线 base, 我方 ours, 对侧 theirs, 结果 merged>` 的每一条路径:
 *
 *   · **硬(red)**:`blob(ours) ≠ blob(base)`(我方改过,含我方删了:null ≠ 基线)
 *                 ∧ `blob(theirs) == blob(base)`(对侧根本没碰这条路径)
 *                 ∧ `blob(merged) ≠ blob(ours)`(结果没保住我方)
 *     —— 对侧没碰、我方改了、结果却不是我方,没有任何可辩解的理由。它既不是冲突裁决
 *     (对侧没参与),也不是正当取对侧(没声明过)。
 *
 *   · **软(soft)**:`blob(ours) ≠ blob(base)` ∧ `blob(theirs) ≠ blob(base)` ∧ 结果不是我方。
 *     双方都改过、结果取了对侧 —— 可能是正当冲突裁决,也可能是裁决时把我方改丢了。
 *     **只报数、不拦**,交人工;但必须报出来,否则「双方都改」就成了静默丢失的藏身处。
 *
 *   · **跳过**:我方相对基线没改过(与我无关的路径,不承担判据成本与误报风险)。
 *
 * ## 免责与豁免
 *
 * `waivedPaths`:调用方把**已声明**的取对侧 / 人工归并逐条端进来(union-converge 的
 * `keptTheirs` / `humanResolved` / `takeTheirsDocCredits` 等),本层只免这些路径。
 * 声明面没覆盖到的路径一分不放 —— 失效方向是「多要一次定向说明」,不是「多放一次跳门」。
 *
 * `undetermined`:任一面取不到(ls-tree 失败)⇒ 该面整轮记未判定,既不绿也不红(§0.3)。
 *
 * ## 与 `check-merge-drop.mjs` 的关系
 *
 * 那把尺判的是**已经发生的合并提交**(M vs p1/p2/merge-base),本模块判的是**待落地的合并结果**
 * (merged tree vs ours/theirs/base)。判据核心完全相同,故判据只有这一份:那把尺 import 本模块,
 * `union-converge` 的落地前闸也 import 本模块 —— 两处不再各写一份(§0.6 单一真相源)。
 */
import { gitRaw } from './face-reader.mjs'

/**
 * 一次 `ls-tree -r -z --full-tree` 拿全表 `Map<path, blobOid>`。
 * 只收 `type=blob` 的记录(子模块 gitlink 是 `commit`,不进射程 —— 它的值比较要走另一套)。
 * 取不到返回 `null`(调用方按未判定处理,不静默当空表)。
 *
 * @param {string} root 仓库根
 * @param {string} rev 任意 tree-ish(commit / tree / tag 解引用后)
 * @returns {Map<string,string>|null}
 */
export function treeOidMap(root, rev) {
  let out
  try {
    out = gitRaw(['ls-tree', '-r', '-z', '--full-tree', rev], root, { timeout: 120_000 })
  } catch {
    return null
  }
  const map = new Map()
  for (const rec of out.split('\0')) {
    if (!rec) continue
    const tab = rec.indexOf('\t')
    if (tab < 0) continue
    const meta = rec.slice(0, tab).split(' ')
    if (meta[1] !== 'blob') continue
    map.set(rec.slice(tab + 1), meta[2])
  }
  return map
}

/**
 * 单条路径的分类(纯函数,零 IO —— 自检与两个调用方共用这一份)。
 *
 * @param {string|null|undefined} bBase 基线 blob(路径不存在 = null)
 * @param {string|null|undefined} bOurs 我方 blob
 * @param {string|null|undefined} bTheirs 对侧 blob
 * @param {string|null|undefined} bMerged 结果 blob
 * @returns {'absent'|'unrelated'|'ok'|'drop'|'soft'}
 *   · `absent`    四边都没有
 *   · `unrelated` 我方相对基线没改(不管对侧和结果怎么变,都不该由这条判据负责)
 *   · `ok`        结果保住了我方
 *   · `drop`      硬丢弃(对侧没碰、我方改了、结果不是我方)
 *   · `soft`      双方都改、结果取了对侧
 */
export function classifyPathValue(bBase, bOurs, bTheirs, bMerged) {
  const base = bBase ?? null
  const ours = bOurs ?? null
  const theirs = bTheirs ?? null
  const merged = bMerged ?? null
  if (base === null && ours === null && theirs === null && merged === null) return 'absent'
  if (ours === base) return 'unrelated'
  if (merged === ours) return 'ok'
  if (theirs === base) return 'drop'
  return 'soft'
}

/**
 * 判一轮合并的路径值级丢弃。
 *
 * @param {{baseMap:Map<string,string>, oursMap:Map<string,string>,
 *          theirsMap:Map<string,string>, mergedMap:Map<string,string>,
 *          waivedPaths?:Set<string>|string[]|null, paths?:string[]|null}} a
 * @returns {{ok:boolean, dropped:Array<{path:string,base:string|null,ours:string|null,
 *           theirs:string|null,merged:string|null}>, soft:Array<{path:string,...}>,
 *           waived:Array<{path:string}>, checked:number}}
 *   `ok=false` 只由 `dropped` 决定;`soft` 与 `waived` 只报名,不影响 `ok`。
 */
export function judgePathValueLoss({ baseMap, oursMap, theirsMap, mergedMap, waivedPaths = null, paths = null }) {
  const waivedSet = waivedPaths instanceof Set ? waivedPaths : new Set((waivedPaths ?? []).map(String))
  const keys = paths ? [...new Set(paths)] : [...new Set([...oursMap.keys(), ...theirsMap.keys(), ...baseMap.keys()])]
  const dropped = []
  const soft = []
  const waived = []
  let checked = 0
  for (const p of keys) {
    const b = baseMap.get(p) ?? null
    const o = oursMap.get(p) ?? null
    const t = theirsMap.get(p) ?? null
    const m = mergedMap.get(p) ?? null
    const verdict = classifyPathValue(b, o, t, m)
    if (verdict === 'absent' || verdict === 'unrelated') continue
    checked++
    if (waivedSet.has(p)) {
      waived.push({ path: p })
      continue
    }
    if (verdict === 'drop') dropped.push({ path: p, base: b, ours: o, theirs: t, merged: m })
    else if (verdict === 'soft') soft.push({ path: p, base: b, ours: o, theirs: t, merged: m })
  }
  return { ok: dropped.length === 0, dropped, soft, waived, checked }
}

/** 人读报告(两个调用方共用同一份措辞,避免同一事故两种说法)。 */
export function formatPathValueLossReport(result, { max = 40 } = {}) {
  const lines = []
  const shown = result.dropped.slice(0, max)
  for (const d of shown) {
    lines.push(
      `  · ${d.path} (我方 ${String(d.ours).slice(0, 8)} → 结果回到基线 ${String(d.base).slice(0, 8)},对侧未改过)`,
    )
  }
  if (result.dropped.length > shown.length) lines.push(`  … 其余 ${result.dropped.length - shown.length} 条略`)
  if (result.soft.length) lines.push(`  · 双方都改、结果取对侧(只报数,交人工): ${result.soft.length} 条`)
  if (result.waived.length) lines.push(`  · 已声明豁免: ${result.waived.length} 条`)
  return lines.join('\n')
}

export const __test__ = { treeOidMap, classifyPathValue, judgePathValueLoss, formatPathValueLossReport }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

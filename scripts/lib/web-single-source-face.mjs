// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「Web 单源门」族的取材与基线判定基座。
 *
 * 立因（2026-12-15 重复实现治理·第 55 批）：check-web-empty-state-single-source 与
 * check-web-form-controls-single-source 是一对结构相同的门，各自带一份逐字相同的
 * repoRoot / faceRelPaths / loadFaceTexts / readBaseline / judge。这两个门的价值恰恰
 * 在于「同一套取材口径、不同套规则」——取材一漂，两门就会对同一棵树给出不同的事实。
 *
 * 本模块只出「怎么取材、怎么按基线与规则判新增」，不出任何一条规则本身：
 * 空态词族与表单控件判据仍各留在自己的门里。
 */
import { makeFaceRelPaths } from './face-rel-paths.mjs'
import { judgeAddedByRule, readBaselineJson } from './single-source-ratchet.mjs'

import { Undetermined, catBatch, gitRaw, listFaceFiles, readWorktreeFile } from './face-reader.mjs'

/** 两个单源门扫的是同一批 Web 源码。 */
export const SCAN_ROOTS = ['apps/web/app', 'apps/web/src']
export const CODE_RE = /\.tsx$/

export function repoRoot() {
  return String(gitRaw(['rev-parse', '--show-toplevel'], process.cwd(), { timeout: 30_000 })).trim()
}

export const faceRelPaths = makeFaceRelPaths({
  scanRoots: SCAN_ROOTS,
  codeRe: CODE_RE,
  isTestPath: (p) => p.includes('/__tests__/') || p.includes('/tests/'),
})

export function loadFaceTexts(root, face) {
  const rels = faceRelPaths(root, face)
  if (rels.length === 0) {
    throw new Undetermined(`面 ${face} 在 ${SCAN_ROOTS.join(' / ')} 下枚举到 0 个 tsx`)
  }
  const texts = {}
  let missing = 0
  if (face === 'worktree') {
    for (const rel of rels) {
      const t = readWorktreeFile(root, rel)
      if (t === null || t === undefined) missing += 1
      else texts[rel] = t
    }
  } else {
    const specs = rels.map((rel) => (face === 'head' ? `HEAD:${rel}` : `:${rel}`))
    const got = catBatch(root, specs)
    rels.forEach((rel, i) => {
      const v = got.get(specs[i])
      if (typeof v === 'string') texts[rel] = v
      else missing += 1
    })
  }
  if (missing > 0) {
    console.error(`⚠️  面 ${face}:${missing} 个文件取不到正文,按缺省不计入(不当作 0 违规)`)
  }
  if (Object.keys(texts).length === 0) {
    throw new Undetermined(`面 ${face} 一个文件都没读到`)
  }
  return texts
}

export function readBaseline(root, baselinePath) {
  return readBaselineJson(root, baselinePath)
}

/** 只拦「本次比基线多出来的」：基线里已有的计数不判红（§12e 差值棘轮）。 */
export function judge(current, baseline, rules) {
  return judgeAddedByRule(current, baseline, rules)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

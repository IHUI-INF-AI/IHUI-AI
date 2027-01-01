#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * check-i18n-value-regressions.mjs — i18n 词条"值被改回上一版旧值"回退守门（推送接收端硬拦）
 *
 * 立因(2027-01-01 实测,三起同型真实丢失):
 *   ① 7141d30e2a「对话页对账卡」功能提交把 Web 五语 eduAi.marking.chatQuickPrompt 从「批改」改回长句;
 *   ② fe3d94e484 同步合并把 0e3c031dd7 已上线的三端短文案再次改回长句;
 *   ③ 38e2189eff「去除 Web 五语词条同层重复键」清理重复键时保留了旧的一份同层键，把
 *      5c2e4116ed / e98719eb5e 已恢复的 USDT/USDC 标题、{rate} 汇率行、总管筛选提示、读屏文案等
 *      15 处新文案改回旧值，其中 {{rate}} 双花括号会让汇率行占位符无法替换。
 *   这些提交都只改了 JSON 文本，既有整文件 blob 回滚审计看不见，duplicate-keys 门只查重复键不查值，
 *   于是"值被改回上一版旧值"一路静默进入 main。
 *   同型补充(2027-01-01):38e2189eff 删掉的 paymentMethodsToday 等词条也是靠人工善后才补回;
 *   推送接收端的键引用门只查被代码引用的键,零引用词条被整段删除会静默丢失,因此本门同时拦
 *   "删除既有词条/整份语言包"——合法清理必须预先写入 scripts/data/i18n-key-removals.json 台账
 *   (按 文件::键路径 精确匹配，且台账 until 到期日必须 >= 提交日期；过期豁免不再放行),
 *   或在提交信息正文写 `i18n-key-removal-ok: <至少4字说明>`。
 *   合并丢弃盲区(2027-01-02 补):若分支把词条改成全新文案/新增词条,合并时选了第一父旧文件导致
 *   该改动消失,结果相对第一父无 diff、新文案也从未出现过,旧判据看不见;现对每个合并提交做三路
 *   核对(merge-base vs 两父 vs 合并结果),父分支相对 base 的改动/新增被合并结果丢掉即判红——
 *   确属有意取舍需提交信息正文写 `i18n-merge-drop-ok: <至少4字说明>`。
 *
 * 判据:某个多语词条 JSON 文件的某个已有键，从父提交的值 A 改成新值 B，
 *   而 B 恰好等于沿第一父链回溯最近 maxHistory(40) 个触碰该文件版本里出现过的任意历史旧值
 *   ⇒ 视为回退（覆盖跨多个版本的整文件抄旧版）。
 *   - 新文案/首次出现的译文不会命中(它不等于历史旧值);
 *   - 有意还原被误删/误改的旧值:在提交信息(任一被扫到的提交)正文写一行
 *       `i18n-value-revert-ok: <定向说明,至少 4 个字>`
 *     即整提交放行(声明会逐条打印并写入输出,失效方向 = 多要一次定向说明);
 *   - 同一提交内同一 JSON 出现同层重复键也一并判红(复用 check-i18n-duplicate-namespaces 扫描器,零复算)。
 *
 * 用法:
 *   node scripts/check-i18n-value-regressions.mjs --base <oldrev> --head <newrev>
 * 退出码: 0 通过 / 1 发现回退 / 2 未判定(取不到对象/解析失败/参数错)
 * 传送: 推送中继 pre-receive 的 scripts/lib/push-gate-check.mjs 调用,绕不过 --no-verify;
 *       本门不设任何 HUSKY_SKIP_* 环境变量出口,防止推送进程继承环境变量绕过接收端硬拦。
 */
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { __test__ as dupNs } from './check-i18n-duplicate-namespaces.mjs'

const { findDuplicateKeys } = dupNs
const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))

function runGit(args, { allowFail = false } = {}) {
  const r = spawnSync('git', args, { cwd: process.cwd(), env: process.env, encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true })
  if (r.error) throw new Error(`git ${args[0]} 执行失败: ${r.error.message}`)
  if (r.status !== 0 && !allowFail) throw new Error(`git ${args.join(' ')} exit=${r.status}: ${String(r.stderr || '').trim().slice(0, 200)}`)
  return r
}
function gitText(args, opts) {
  const r = runGit(args, { allowFail: true, ...(opts || {}) })
  return r.status === 0 ? String(r.stdout || '') : null
}
function flatten(obj, prefix = '', out = new Map()) {
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) flatten(v, prefix ? `${prefix}.${k}` : k, out)
  } else {
    out.set(prefix, JSON.stringify(obj))
  }
  return out
}
function parseJson(text, label) {
  try {
    return JSON.parse(text)
  } catch (e) {
    throw new Error(`${label} JSON 解析失败: ${String(e.message || e).slice(0, 160)}`)
  }
}

/**
 * 扫描 base..head 间触碰 packages/i18n/messages 下 JSON 的每个提交(含合并提交，按其第一父提交比)，
 * 返回 { ok, violations, waived, scannedCommits, scannedFiles, undetermined? }。
 */
export function checkRange({ base, head, maxHistory = 40 }) {
  const violations = []
  const waived = []
  const headFull = gitText(['rev-parse', '--verify', `${head}^{commit}`])
  const baseFull = gitText(['rev-parse', '--verify', `${base}^{commit}`])
  if (!headFull || !baseFull) return { undetermined: `取不到提交对象(base=${String(base).slice(0, 12)}, head=${String(head).slice(0, 12)})` }
  const commitsOut = gitText(['rev-list', '--full-history', '--reverse', '--topo-order', `${base}..${head}`, '--', 'packages/i18n/messages'])
  if (commitsOut === null) return { undetermined: 'git rev-list 取不到改动提交清单' }
  const commits = commitsOut.split('\n').map((s) => s.trim()).filter(Boolean)
  let scannedFiles = 0
  const treeCache = new Map()
  const loadTree = (rev, file) => {
    const key = `${rev}|${file}`
    if (treeCache.has(key)) return treeCache.get(key)
    const text = gitText(['show', `${rev}:${file}`])
    let val
    if (text === null) val = { missing: true }
    else val = { text, map: flatten(parseJson(text, `${rev.slice(0, 10)}:${file}`)) }
    treeCache.set(key, val)
    return val
  }
  for (const sha of commits) {
    const parentsLine = gitText(['rev-list', '--parents', '-n', '1', sha]) || ''
    const parents = parentsLine.trim().split(/\s+/).slice(1)
    if (!parents.length) continue
    const parent = parents[0]
    const fileSet = new Set()
    for (const p of parents) {
      const changedOut = gitText(['diff', '--name-only', p, sha, '--', 'packages/i18n/messages'])
      if (changedOut === null) throw new Error(`git diff ${p.slice(0, 10)}..${sha.slice(0, 10)} 取不到改动文件`)
      for (const f of changedOut.split('\n').map((s) => s.trim()).filter((x) => x.endsWith('.json'))) fileSet.add(f)
    }
    const files = [...fileSet]
    if (!files.length) continue
    let msgCache = null
    const commitMsg = () => {
      if (msgCache === null) msgCache = gitText(['log', '-1', '--format=%B', sha]) || ''
      return msgCache
    }
    const isWaived = () => {
      const m = commitMsg().match(/i18n-value-revert-ok:\s*([^\n\r]*)/)
      return Boolean(m && m[1].trim().length >= 4)
    }
    const isKeyRemovalWaived = () => {
      const m = commitMsg().match(/i18n-key-removal-ok:\s*([^\n\r]*)/)
      return Boolean(m && m[1].trim().length >= 4)
    }
    const isMergeDropWaived = () => {
      const m = commitMsg().match(/i18n-merge-drop-ok:\s*([^\n\r]*)/)
      return Boolean(m && m[1].trim().length >= 4)
    }
    let dayCache = null
    const commitDay = () => {
      if (dayCache !== null) return dayCache
      dayCache = (gitText(['show', '-s', '--format=%cs', sha]) || '').trim()
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dayCache)) {
        throw new Error(`${sha.slice(0, 10)} 取不到提交日期，无法校验删键台账有效期`)
      }
      return dayCache
    }
    let ledgerCache = null
    const removedByLedger = () => {
      if (ledgerCache !== null) return ledgerCache
      ledgerCache = new Set()
      const txt = gitText(['show', `${sha}:scripts/data/i18n-key-removals.json`])
      if (txt) {
        let parsed
        try {
          parsed = JSON.parse(txt)
        } catch (e) {
          throw new Error(`${sha.slice(0, 10)} i18n-key-removals.json 解析失败: ${String(e.message || e).slice(0, 160)}`)
        }
        const today = commitDay()
        for (const entry of Array.isArray(parsed.removals) ? parsed.removals : []) {
          if (!entry || typeof entry.file !== 'string') continue
          const until = typeof entry.until === 'string' ? entry.until : ''
          if (!/^\d{4}-\d{2}-\d{2}$/.test(until)) continue
          if (until < today) continue // 过期豁免失效，不能用于删键
          const keys = Array.isArray(entry.keys) ? entry.keys : entry.key ? [entry.key] : []
          for (const k of keys) if (typeof k === 'string' && k) ledgerCache.add(`${entry.file}::${k}`)
        }
      }
      return ledgerCache
    }
    for (const file of files) {
      scannedFiles++
      const cur = loadTree(sha, file)
      const prev = loadTree(parent, file)
      if (cur.missing) {
        if (!prev.missing) {
          const keyCount = prev.map.size
          const item = { sha, file, kind: 'file-removed', detail: `整份 i18n 语言包被删除（原含 ${keyCount} 个词条）` }
          const allInLedger = keyCount > 0 && [...prev.map.keys()].every((k) => removedByLedger().has(`${file}::${k}`))
          if (isKeyRemovalWaived() || allInLedger) waived.push(item)
          else violations.push(item)
        } else if (parents.length > 1) {
          const baseLine = gitText(['merge-base', parents[0], parents[1]])
          if (baseLine) {
            const baseRev = baseLine.trim().split(/\s+/)[0]
            const baseTree = loadTree(baseRev, file)
            const otherTree = loadTree(parents[1], file)
            if (baseTree.missing && !otherTree.missing) {
              const item = {
                sha,
                file,
                kind: 'merge-dropped-change',
                detail: `合并丢弃第二父新增的整份语言包（原含 ${otherTree.map.size} 个词条）`,
              }
              if (isMergeDropWaived()) waived.push(item)
              else violations.push(item)
            }
          }
        }
        continue
      }
      // ① 同层重复键(值回退的温床)
      const dups = findDuplicateKeys(cur.text)
      if (dups.length) {
        if (isWaived()) waived.push({ sha, file, kind: 'duplicate-keys', count: dups.length })
        else violations.push({ sha, file, kind: 'duplicate-keys', detail: `重复键 ${dups.length} 处: ${dups.slice(0, 6).map((d) => `${d.key}@L${d.line}`).join(', ')}` })
      }
      // ①b 合并提交三路核对：父分支相对 merge-base 的近期改动/新增词条被合并结果丢掉 ⇒ 回退
      if (parents.length > 1) {
        const baseLine = gitText(['merge-base', parents[0], parents[1]])
        if (baseLine) {
          const baseRev = baseLine.trim().split(/\s+/)[0]
          const baseTree = loadTree(baseRev, file)
          const otherTree = loadTree(parents[1], file)
          const bm = baseTree.missing ? new Map() : baseTree.map
          const m1 = prev.missing ? new Map() : prev.map
          const m2 = otherTree.missing ? new Map() : otherTree.map
          const cm = cur.map
          const dropped = []
          for (const k of new Set([...m1.keys(), ...m2.keys()])) {
            const vb = bm.get(k)
            const v1 = m1.get(k)
            const v2 = m2.get(k)
            const vm = cm.get(k)
            if (vb === v1 && v2 !== undefined && v2 !== vb && vm !== v2) {
              dropped.push({ key: k, side: '第二父', expected: v2 })
            } else if (vb === v2 && v1 !== undefined && v1 !== vb && vm !== v1) {
              dropped.push({ key: k, side: '第一父', expected: v1 })
            } else if (v1 === v2 && v1 !== undefined && v1 !== vb && vm !== v1) {
              dropped.push({ key: k, side: '双父一致', expected: v1 })
            }
          }
          if (dropped.length) {
            const detail = `合并丢弃父提交近期改动 ${dropped.length} 个词条: ${dropped
              .slice(0, 6)
              .map((d) => `${d.key}(${d.side}:${String(d.expected).slice(0, 28)})`)
              .join(', ')}`
            const item = { sha, file, kind: 'merge-dropped-change', detail }
            if (isMergeDropWaived()) waived.push(item)
            else violations.push(item)
          }
        }
      }
      if (prev.missing) continue
      // ①d 合并提交整份取自第二父：该文件在合并提交上的差异就是第二父分支自己的改动，
      //    由第二父分支的提交负责判（那边已按声明/台账放行或拦下），合并提交不重复判。
      //    2027-01-02 立：b5a6dac8f0 并入 e7e6990b61（该枚已在正文写 i18n-key-removal-ok）时，
      //    合并提交按第一父比又把这 5 条删键判红一遍 ⇒ 部署环推送门预检死锁「等待主线修复」。
      //    只在「合并结果==第二父 且 != 第一父（纯取分支版）」时跳 ②③；①重复键检查照旧。
      if (parents.length > 1) {
        const blobOf = (r) => (gitText(['rev-parse', `${r}:${file}`]) || '').trim()
        const bm = blobOf(sha)
        if (bm && bm === blobOf(parents[1]) && bm !== blobOf(parent)) continue
      }
      // ② 键被删除(未被删键台账/提交声明覆盖的视为静默丢键)
      const removedKeys = [...prev.map.keys()].filter((k) => !cur.map.has(k))
      if (removedKeys.length) {
        if (isKeyRemovalWaived()) waived.push({ sha, file, kind: 'key-removal', count: removedKeys.length })
        else {
          const ledger = removedByLedger()
          const unaccounted = removedKeys.filter((k) => !ledger.has(`${file}::${k}`))
          if (unaccounted.length) {
            violations.push({
              sha,
              file,
              kind: 'key-removal',
              keys: unaccounted.slice(0, 8),
              detail: `删除 ${unaccounted.length} 个未声明词条: ${unaccounted.slice(0, 8).join(', ')}${unaccounted.length > 8 ? ' …' : ''}`,
            })
          } else {
            waived.push({ sha, file, kind: 'key-removal-ledger', count: removedKeys.length })
          }
        }
      }
      // ③ 已有键的值被改回历史旧值（沿第一父链回溯最近 maxHistory 个触碰该文件的版本，
      //    只要新值在任一旧版本里出现过就算回退候选——支持跨多个版本整文件抄旧版）
      const changed = []
      for (const [k, v] of cur.map) {
        if (!prev.map.has(k)) continue
        const oldV = prev.map.get(k)
        if (oldV !== v) changed.push({ key: k, from: oldV, to: v })
      }
      if (!changed.length) continue
      const histOut = gitText(['rev-list', '--first-parent', '--full-history', '-n', String(maxHistory), parent, '--', file])
      if (histOut === null) throw new Error(`git rev-list --first-parent ${parent.slice(0, 10)} -- ${file} 失败`)
      const hist = histOut.split('\n').map((s) => s.trim()).filter(Boolean)
      const pending = new Map(changed.map((c) => [c.key, c]))
      const matchedOld = new Map()
      for (let i = 1; i < hist.length && pending.size; i++) {
        const oldRev = hist[i]
        let oldMap
        try {
          oldMap = loadTree(oldRev, file).map
        } catch {
          continue
        }
        if (!oldMap) continue
        for (const [k, c] of [...pending.entries()]) {
          if (!oldMap.has(k)) continue
          if (oldMap.get(k) === c.to) {
            matchedOld.set(k, oldRev)
            pending.delete(k)
          }
        }
      }
      for (const c of changed) {
        const oldSha = matchedOld.get(c.key)
        if (!oldSha) continue
        const item = { sha, file, kind: 'value-revert', key: c.key, from: c.from, to: c.to, prevDistinctAt: oldSha }
        if (isWaived()) waived.push(item)
        else violations.push(item)
      }
    }
  }
  return { ok: violations.length === 0, violations, waived, scannedCommits: commits.length, scannedFiles }
}

function parseArgs(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--base=')) out.base = a.slice(7)
    else if (a === '--base') out.base = argv[++i]
    else if (a.startsWith('--head=')) out.head = a.slice(7)
    else if (a === '--head') out.head = argv[++i]
    else if (a === '--help' || a === '-h') out.help = true
    else return { error: `未知参数: ${a}` }
  }
  return out
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.error) {
    console.error(`❌ ${args.error}`)
    process.exit(2)
  }
  if (args.help) {
    console.log('用法: node scripts/check-i18n-value-regressions.mjs --base <oldrev> --head <newrev>')
    process.exit(0)
  }
  if (!args.base || !args.head) {
    console.error('❌ 缺 --base 或 --head ⇒ 未判定')
    process.exit(2)
  }
  let r
  try {
    r = checkRange({ base: args.base, head: args.head })
  } catch (e) {
    console.error(`❌ i18n 词条值回退守门未判定: ${String(e && e.message ? e.message : e).slice(0, 260)}`)
    process.exit(2)
  }
  if (r.undetermined) {
    console.error(`❌ i18n 词条值回退守门未判定: ${r.undetermined}`)
    process.exit(2)
  }
  for (const w of r.waived) {
    console.log(`ℹ️ 已按提交声明/删键台账放行 (${w.kind}): ${w.sha.slice(0, 10)} ${w.file}${w.key ? ` ${w.key}` : ''}`)
  }
  if (r.violations.length) {
    console.error(`❌ i18n 词条守门判红：${r.violations.length} 处改动把已上线文案改回旧值/引入同层重复键/删除未声明词条/合并丢弃父分支改动`)
    for (const v of r.violations.slice(0, 30)) {
      if (
        v.kind === 'duplicate-keys' ||
        v.kind === 'key-removal' ||
        v.kind === 'file-removed' ||
        v.kind === 'merge-dropped-change'
      ) {
        console.error(`   - ${v.sha.slice(0, 10)} ${v.file}: ${v.detail}`)
      } else {
        console.error(`   - ${v.sha.slice(0, 10)} ${v.file} :: ${v.key}: ${String(v.from).slice(0, 60)} → ${String(v.to).slice(0, 60)} (历史旧值见 ${String(v.prevDistinctAt).slice(0, 10)})`)
      }
    }
    if (r.violations.length > 30) console.error(`   … 另有 ${r.violations.length - 30} 处`)
    console.error('修法:① 以父提交为基准重新施加本次改动，不要整文件抄旧版本;② 确属有意还原旧文案，在提交信息正文写一行 `i18n-value-revert-ok: <定向说明，至少4字>`;③ 确属有意删键/删除语言包，先登记 scripts/data/i18n-key-removals.json 或在提交信息正文写 `i18n-key-removal-ok: <定向说明，至少4字>`;④ 确属合并有意舍弃父分支文案，在提交信息正文写 `i18n-merge-drop-ok: <定向说明，至少4字>` 后重新推送。')
    console.error(`[i18n-value-regress] scanned commits=${r.scannedCommits} files=${r.scannedFiles} violations=${r.violations.length}`)
    process.exit(1)
  }
  console.log(`✅ i18n 词条守门通过（scanned commits=${r.scannedCommits}, files=${r.scannedFiles}, waived=${r.waived.length}）`)
  process.exit(0)
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) main()

export const __test__ = { checkRange, flatten, findDuplicateKeys, SCRIPT_DIR }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

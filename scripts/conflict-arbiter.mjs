#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * conflict-arbiter.mjs —— 合并冲突的确定性裁决器(零成本,不调任何模型)。
 *
 * 立因(2026-12-11):上一轮把"冲突由 AI 语义裁决"留成了空档。实测这台机没有任何
 * 零成本模型端点(11434/1234 不通,8802 是计费 ai-service),所以"接个模型自动判"
 * 只能是自欺。真正能闭环的是**把冲突按类别分治**:凡结果唯一、可机械验算的类别
 * (追加型日志、按键去重的名册、生成物锁文件)自动了结;判不出的类别连同证据一起
 * 升级到人,而不是拿"AI 觉得"冒充裁决。
 *
 * 三档口径:
 *   - jsonl-union   追加型 .jsonl:两侧行并集,按原顺序保序去重(只增不减,可逆)。
 *   - json-keyed-union  JSON 里带唯一键的数组(默认 name/id/key):按键并集,同键以 ours 为准。
 *   - escalate      其余一律不碰,记证据(冲突块数、两侧行数、路径)后交人。
 *
 * 为什么没有"锁文件取 ours"这一类(2026-12-11 自审删掉):union-converge 的铁律是
 * "不存在哪一侧优先,只存在谁独有的谁拿走",它宁可判失败也**绝不选边**。给锁文件开
 * "取 ours"的口子就是把这条铁律挖出一个暗门 —— 一旦某个 .json 被误判成锁文件,
 * 对侧独有内容会被静默吞掉,而这正是 union-converge 立法要防的那类事故。故本器只做
 * **可证无损**的两类并集,判不出就升级。
 *
 * 安全边界:
 *   - 默认 --dry-run:只报告,绝不写盘。
 *   - --apply 只在**确实读到冲突标记**时动手;裁决后立刻 `git diff --check` 复验,
 *     仍有标记就回滚该文件到冲突态并记 failed(绝不把半成品留在工作树)。
 *   - 本器只处理工作树里的冲突文件,不做 git 索引操作(索引由落地器统一 reconcile)。
 *
 * 退出码:0 = 全部了结(dry-run 时为"全部可了结");3 = 存在升级项;2 = 自身异常。
 *
 * 用法:
 *   node scripts/conflict-arbiter.mjs                # 只读报告
 *   node scripts/conflict-arbiter.mjs --apply        # 真裁决
 *   node scripts/conflict-arbiter.mjs --json         # 机读
 *   node scripts/conflict-arbiter.mjs --repo <dir>   # 指定仓库(测试用)
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const STATE_REL = join('.ihui-agent', 'state', 'conflict-arbiter.json')

const MARK = /^(<{7}|={7}|>{7})(\s|$)/m

/** 冲突块计数(纯函数):只数起点标记,避免把两侧内容里的分隔线算进来。 */
export function countHunks(text) {
  return (String(text).match(/^<{7}(\s|$)/gm) || []).length
}

/** 拆出 ours/theirs 两段(纯函数):按 <<<<<<< / ======= / >>>>>>> 三段式切;坏格式返回 null。 */
export function splitSides(text) {
  const lines = String(text).split(/\r?\n/)
  const ours = []
  const theirs = []
  const base = []
  let mode = 'none'
  let seen = 0
  for (const line of lines) {
    if (/^<{7}(\s|$)/.test(line)) { mode = 'ours'; seen++; continue }
    if (/^\|{7}(\s|$)/.test(line)) { mode = 'base'; continue }
    if (/^={7}(\s|$)/.test(line)) { mode = 'theirs'; continue }
    if (/^>{7}(\s|$)/.test(line)) { mode = 'none'; continue }
    if (mode === 'ours') ours.push(line)
    else if (mode === 'theirs') theirs.push(line)
    else if (mode === 'base') base.push(line)
    else { ours.push(line); theirs.push(line); base.push(line) }
  }
  if (!seen) return null
  return { ours, theirs, base, hunks: seen }
}

/** 行并集(纯函数):先 ours 再 theirs,按行文本去重,保序。 */
export function unionLines(a, b) {
  const out = []
  const seen = new Set()
  for (const line of [...a, ...b]) {
    const k = line
    if (seen.has(k)) continue
    seen.add(k)
    out.push(line)
  }
  return out
}

/** 按键并集的数组(纯函数):同键以 ours 为准;找不到唯一键返回 null(交给 escalate)。 */
export function unionKeyedArray(oursArr, theirsArr, keys = ['name', 'id', 'key']) {
  if (!Array.isArray(oursArr) || !Array.isArray(theirsArr)) return null
  const pickKey = (item) =>
    keys.find((k) => item && typeof item === 'object' && item[k] !== null && item[k] !== undefined)
  const out = []
  const idx = new Map()
  for (const item of oursArr) {
    const k = pickKey(item)
    if (!k) return null
    const id = String(item[k])
    if (idx.has(id)) continue
    idx.set(id, out.length)
    out.push(item)
  }
  for (const item of theirsArr) {
    const k = pickKey(item)
    if (!k) return null
    const id = String(item[k])
    if (idx.has(id)) continue
    idx.set(id, out.length)
    out.push(item)
  }
  return out
}

/** 类别判定(纯函数):只看路径与两侧内容形态,不做"语义"猜测。 */
export function classify(path, oursText, theirsText) {
  const p = String(path).replace(/\\/g, '/')
  if (/\.jsonl$/i.test(p)) return { kind: 'jsonl-union', why: '追加型日志:并集保序去重' }
  if (/(lock|\.lock|package-lock\.json|pnpm-lock\.yaml)$/i.test(p)) return { kind: 'escalate', why: '锁文件:选边会吞对侧依赖,交人重生成' }
  if (/\.json$/i.test(p)) {
    let a = null
    let b = null
    try { a = JSON.parse(oursText) } catch {}
    try { b = JSON.parse(theirsText) } catch {}
    if (a && b) {
      const arrKey = Object.keys(a).find((k) => Array.isArray(a[k]) && Array.isArray(b[k]))
      if (arrKey) return { kind: 'json-keyed-union', why: `JSON 数组 ${arrKey}:按键并集`, arrKey }
    }
    return { kind: 'escalate', why: 'JSON 形态判不出唯一键,交人' }
  }
  return { kind: 'escalate', why: '非机械可判类别' }
}

/** 逐文件裁决(纯函数,便于镜像测试):返回 {path, kind, ok, content?, why}。 */
export function arbitrateOne(path, text) {
  const sides = splitSides(text)
  if (!sides) return { path, kind: 'skip', ok: true, why: '无冲突标记' }
  const { kind, why, arrKey } = classify(path, sides.ours.join('\n'), sides.theirs.join('\n'))
  if (kind === 'escalate') return { path, kind, ok: false, why, hunks: sides.hunks, oursLines: sides.ours.length, theirsLines: sides.theirs.length }
  if (kind === 'jsonl-union') {
    // 空行必须剔掉:两侧文件尾的换行会被切成空行,留在 JSONL 里轻则解析告警、
    // 重则让下游逐行解析器跳行(实测夹具复现:并集后中段冒出空行)。
    const merged = unionLines(sides.ours.filter((l) => l.trim() !== ''), sides.theirs.filter((l) => l.trim() !== '')).join('\n')
    return { path, kind, ok: true, why, hunks: sides.hunks, content: merged + '\n' }
  }
  if (kind === 'json-keyed-union') {
    let a = null
    let b = null
    try { a = JSON.parse(sides.ours.join('\n')) } catch {}
    try { b = JSON.parse(sides.theirs.join('\n')) } catch {}
    const union = a && b ? unionKeyedArray(a[arrKey], b[arrKey]) : null
    if (!union) return { path, kind: 'escalate', ok: false, why: '按键并集失败(无可判唯一键)', hunks: sides.hunks }
    const merged = { ...a, ...b, [arrKey]: union }
    return { path, kind, ok: true, why, hunks: sides.hunks, content: JSON.stringify(merged, null, 2) + '\n' }
  }
  return { path, kind: 'escalate', ok: false, why: '未识别的类别' }
}

function git(repo, args, opts = {}) {
  return execFileSync('git', args, {
    windowsHide: true,
    cwd: repo,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
    ...opts,
  })
}

function conflictedFiles(repo) {
  const out = git(repo, ['diff', '--name-only', '--diff-filter=U']).trim()
  return out ? out.split(/\r?\n/).filter(Boolean) : []
}

function main() {
  const argv = process.argv.slice(2)
  const repo = (() => {
    const i = argv.indexOf('--repo')
    return i >= 0 && argv[i + 1] ? resolve(argv[i + 1]) : ROOT
  })()
  const apply = argv.includes('--apply')
  const json = argv.includes('--json')
  const files = conflictedFiles(repo)
  const results = []
  for (const rel of files) {
    const abs = join(repo, rel)
    if (!existsSync(abs)) { results.push({ path: rel, kind: 'skip', ok: true, why: '工作树无此文件(可能在索引侧)' }); continue }
    const text = readFileSync(abs, 'utf8')
    const r = arbitrateOne(rel, text)
    if (apply && r.ok && r.content !== null && r.content !== undefined && r.kind !== 'skip') {
      writeFileSync(abs, r.content, 'utf8')
      const residual = readFileSync(abs, 'utf8')
      if (MARK.test(residual)) {
        writeFileSync(abs, text, 'utf8')
        r.applied = false
        r.ok = false
        r.why = `${r.why};裁决后仍有冲突标记,已回滚`
      } else r.applied = true
    }
    results.push(r)
  }
  const escalated = results.filter((r) => !r.ok)
  const report = { mode: apply ? 'apply' : 'dry-run', repo, at: new Date().toISOString(), total: results.length, resolved: results.filter((r) => r.ok && r.kind !== 'skip' && r.kind !== 'escalate').length, escalated: escalated.length, results }
  try {
    mkdirSync(dirname(join(repo, STATE_REL)), { recursive: true })
    writeFileSync(join(repo, STATE_REL), JSON.stringify(report, null, 2) + '\n', 'utf8')
  } catch {}
  if (json) console.log(JSON.stringify(report))
  else {
    console.log(`冲突裁决(${report.mode}) 仓库=${repo}`)
    console.log(`待处理冲突文件:${results.length}  可了结:${report.resolved}  升级到人:${report.escalated}`)
    for (const r of results) console.log(`  ${r.ok ? '✅' : '❌'} ${r.path} [${r.kind}] ${r.why}${r.applied ? ' (已写)' : ''}`)
    if (!results.length) console.log('  无冲突文件')
  }
  return escalated.length ? 3 : 0
}

const isDirectRun = Boolean(process.argv[1]) && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirectRun) {
  try {
    process.exit(main())
  } catch (e) {
    console.error(`❌ conflict-arbiter 自身异常:${String((e && e.message) || e)}`)
    process.exit(2)
  }
}

export const __test__ = { splitSides, unionLines, unionKeyedArray, classify, arbitrateOne, countHunks }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

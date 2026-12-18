#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 工作区滞后对齐器（2026-12-06 立）。
//
// 背景（实测，不是推断）：
//   多 agent 并发写同一个共享工作树，HEAD 被别的落地器（object-space-land /
//   commit-tree 旁路）一路推进，而磁盘副本停在旧版。实测一次体检里同时出现
//   198 个被删跟踪文件、82 件「磁盘 == 祖先 blob」的旧检出档、以及 7 件 stat
//   缓存旧档 —— 门 298 每轮都拦，提交永远过不去。
//
// 本器只做一件事：把**确定是旧档**的文件对齐回 HEAD，别的一概不碰。
//
// 判据（三条同时成立才动，缺一条就跳过并点名）：
//   1. 该路径在 HEAD 里有 blob（HEAD 面存在）；
//   2. 磁盘内容与该路径的某个祖先 blob 逐字相等（= 旧档，不是新改动）；
//   3. 该路径在索引里的 blob 与 HEAD 相同或索引里没有（= 没有别人暂存的在飞改动）。
//      索引与 HEAD 不同 ⇒ 归属他人，跳过并点名（§12 不替别人落地）。
//
// 失效方向恒为「多留一次」：判不准就不动。
//
// 用法：
//   node scripts/worktree-align.mjs                 # 只报数（默认）
//   node scripts/worktree-align.mjs --apply         # 实际对齐
//   node scripts/worktree-align.mjs --apply --json  # 机器可读
//   node scripts/worktree-align.mjs --limit 500     # 单次最多处理 N 个（默认 2000）
//
// 退出码：0 = 无待对齐或已对齐；1 = 有跳过（归属他人/未判定）；2 = 执行故障。

import { execFileSync } from 'node:child_process'
import { existsSync, appendFileSync, mkdirSync, statSync, renameSync } from 'node:fs'
import { join, dirname } from 'node:path'

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], {
  encoding: 'utf8',
  windowsHide: true,
  stdio: ['ignore', 'pipe', 'pipe'],
}).trim()
const args = process.argv.slice(2)
const APPLY = args.includes('--apply')
const JSON_OUT = args.includes('--json')
const LIMIT = (() => {
  const i = args.indexOf('--limit')
  if (i >= 0 && args[i + 1]) {
    const n = Number(args[i + 1])
    if (Number.isFinite(n) && n > 0) return Math.floor(n)
  }
  return 2000
})()

function git(argv, opts = {}) {
  return execFileSync('git', ['-c', 'safe.directory=*', '-c', 'core.quotePath=false', ...argv], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    ...opts,
  })
}

function gitMaybe(argv) {
  try {
    return git(argv)
  } catch {
    return null
  }
}

// ── 2. 批量取三面。逐文件起进程在本仓实测 264s，改批量后秒级 ──────────────
//    HEAD 面：ls-tree -r HEAD（一次）
//    索引面 + 工作区面：git diff --raw（git 自己算工作区 blob，无需 hash-object）
const DEPTH = (() => {
  const i = args.indexOf('--depth')
  if (i >= 0 && args[i + 1]) {
    const n = Number(args[i + 1])
    if (Number.isFinite(n) && n > 0) return Math.floor(n)
  }
  return 60
})()

const rawDiff = gitMaybe(['diff', '--raw', '-z', '--no-abbrev', '--no-renames', '--diff-filter=M'])
if (rawDiff === null) {
  console.error('[align] git diff --raw 取不到 ⇒ 未判定，不动作')
  process.exit(2)
}

// 形态：":<oldmode> <newmode> <oldsha> <newsha> <status>\0<path>\0"
const indexBlobOf = new Map() // 索引面（diff 的 oldsha）
const diskBlobOf = new Map() // 工作区面（diff 的 newsha）
const modified = []
{
  const segs = rawDiff.split('\u0000')
  for (let i = 0; i < segs.length; i += 1) {
    const m = segs[i].match(/^:(\d+)\s+(\d+)\s+([0-9a-f]+)\s+([0-9a-f]+)\s+([A-Z]\d*)$/)
    if (!m) continue
    const p = segs[i + 1]
    if (!p) continue
    i += 1
    modified.push(p)
    indexBlobOf.set(p, m[3])
    diskBlobOf.set(p, m[4])
  }
}
if (!modified.length) {
  console.log('[align] 无内容变更的跟踪文件，无事可做')
  process.exit(0)
}

const cand = new Set(modified.slice(0, Math.max(LIMIT * 4, 4000)))
const headBlobOf = new Map()
{
  const out = gitMaybe(['ls-tree', '-r', '-z', '--full-tree', 'HEAD']) || ''
  for (const rec of out.split('\u0000')) {
    if (!rec) continue
    const tab = rec.indexOf('\t')
    if (tab < 0) continue
    const meta = rec.slice(0, tab).split(' ')
    const p = rec.slice(tab + 1)
    if (!cand.has(p)) continue
    headBlobOf.set(p, meta[2])
  }
}

// ── 3. 先按三面分档，只有「盘 != HEAD 且索引没拦住」的才需要翻历史 ────────
const headShaFull = git(['rev-parse', 'HEAD']).trim()
const stale = []
const theirs = []
const unjudged = []
const needHist = []
const scanned = modified.length

for (const p of modified) {
  const hb = headBlobOf.get(p)
  if (!hb) {
    unjudged.push({ path: p, why: 'HEAD 面不存在' })
    continue
  }
  if (!existsSync(`${ROOT}/${p}`)) {
    unjudged.push({ path: p, why: '磁盘不存在（删除面不归本器）' })
    continue
  }
  const ib = indexBlobOf.get(p)
  if (ib && ib !== hb) {
    theirs.push({ path: p, why: '索引与 HEAD 不同 ⇒ 归属他人暂存' })
    continue
  }
  const db = diskBlobOf.get(p)
  if (!db) {
    unjudged.push({ path: p, why: '磁盘 blob 取不到' })
    continue
  }
  if (db === hb) continue // 已经对齐，无事
  needHist.push({ path: p, disk: db, head: hb })
}

// ── 4. 一次 git log --raw -z 建「路径 → 该路径历史上出现过的全部 blob」 ────
const histByPath = new Map()
if (needHist.length) {
  const raw = gitMaybe([
    'log',
    '--raw',
    '--no-abbrev',
    '--no-renames',
    '-z',
    '--format=%x01%H',
    '-n',
    String(DEPTH),
    '--',
    ...needHist.map((x) => x.path),
  ])
  if (raw === null) {
    for (const x of needHist) unjudged.push({ path: x.path, why: '历史面取不到' })
  } else {
    for (const blk of raw.split('\u0001')) {
      if (!blk) continue
      const nl = blk.indexOf('\n')
      const body = nl >= 0 ? blk.slice(nl + 1) : blk
      const segs = body.split('\u0000')
      for (let i = 0; i < segs.length; i += 1) {
        const m = segs[i].match(/^:(\d+)\s+(\d+)\s+([0-9a-f]+)\s+([0-9a-f]+)\s+([A-Z]\d*)$/)
        if (!m) continue
        const p = segs[i + 1]
        if (!p) continue
        i += 1
        if (!histByPath.has(p)) histByPath.set(p, new Set())
        const set = histByPath.get(p)
        if (m[3] && !/^0+$/.test(m[3])) set.add(m[3])
        if (m[4] && !/^0+$/.test(m[4])) set.add(m[4])
      }
    }
  }
}

for (const x of needHist) {
  let set = histByPath.get(x.path)
  // 深度内没翻到 ⇒ 逐个补扫到 400 版。本仓单个路径 400 版的成本可忽略（毫秒级），
  // 比"判不准就放过"更彻底；仍翻不到才按未判定报出。
  if (!set || !set.size) {
    const deep = gitMaybe([
      'log',
      '--raw',
      '--no-abbrev',
      '--no-renames',
      '-z',
      '--format=%x01%H',
      '-n',
      '400',
      '--',
      x.path,
    ])
    if (deep) {
      const s2 = new Set()
      for (const blk of deep.split('\u0001')) {
        if (!blk) continue
        const nl = blk.indexOf('\n')
        const body = nl >= 0 ? blk.slice(nl + 1) : blk
        const segs = body.split('\u0000')
        for (let i = 0; i < segs.length; i += 1) {
          const m = segs[i].match(/^:(\d+)\s+(\d+)\s+([0-9a-f]+)\s+([0-9a-f]+)\s+([A-Z]\d*)$/)
          if (!m) continue
          i += 1
          if (m[3] && !/^0+$/.test(m[3])) s2.add(m[3])
          if (m[4] && !/^0+$/.test(m[4])) s2.add(m[4])
        }
      }
      if (s2.size) {
        set = s2
        histByPath.set(x.path, s2)
      }
    }
  }
  if (!set || !set.size) {
    unjudged.push({ path: x.path, why: '历史面取不到该路径的 blob' })
    continue
  }
  if (set.has(x.disk)) {
    stale.push({ path: x.path, disk: x.disk.slice(0, 10), head: x.head.slice(0, 10) })
  }
  // 既不是 HEAD 也不是任何历史版本 ⇒ 真改动，本器不碰（不入任何档）
}
if (stale.length > LIMIT) stale.length = LIMIT

// ── 3. 执行对齐 ───────────────────────────────────────────────────────────
let applied = 0
const failed = []
if (APPLY && stale.length) {
  const CHUNK = 40
  for (let i = 0; i < stale.length; i += CHUNK) {
    const batch = stale.slice(i, i + CHUNK).map((x) => x.path)
    try {
      git(['checkout', '-f', 'HEAD', '--', ...batch])
      applied += batch.length
    } catch {
      for (const p of batch) {
        try {
          git(['checkout', '-f', 'HEAD', '--', p])
          applied += 1
        } catch (e) {
          failed.push({ path: p, why: String(e?.message ?? e).slice(0, 120) })
        }
      }
    }
  }
}

// ── 4. 输出（SYSTEM 计划任务无控制台 ⇒ 同时落盘，带 2MB 轮转） ────────────
function appendLog(text) {
  try {
    const file = join(ROOT, '.ihui-agent', 'state', 'worktree-align.log')
    mkdirSync(dirname(file), { recursive: true })
    try {
      if (statSync(file).size > 2 * 1024 * 1024) renameSync(file, `${file}.1`)
    } catch {
      /* 首次写或轮转失败都不影响本次落盘 */
    }
    appendFileSync(file, `[${new Date().toISOString()}] ${text}\n`, 'utf8')
  } catch {
    /* 日志写不进去不能影响对齐本身 */
  }
}

const report = {
  at: new Date().toISOString(),
  mode: APPLY ? 'apply' : 'report-only',
  head: headShaFull.slice(0, 12),
  scanned,
  staleCount: stale.length,
  applied,
  theirsCount: theirs.length,
  unjudgedCount: unjudged.length,
  failedCount: failed.length,
  stale: stale.slice(0, 200),
  theirs: theirs.slice(0, 100),
  unjudged: unjudged.slice(0, 100),
  failed,
}

// 每次运行都落一行摘要（含 report-only），供计划任务事后审计「到底跑没跑」
appendLog(
  `${report.mode} head=${report.head} 扫描=${scanned} 旧档=${stale.length} 对齐=${applied} 他人=${theirs.length} 未判定=${unjudged.length} 失败=${failed.length}` +
    (stale.length ? ` | ${stale.slice(0, 20).map((s) => s.path).join(', ')}${stale.length > 20 ? ` …+${stale.length - 20}` : ''}` : ''),
)

if (JSON_OUT) {
  console.log(JSON.stringify(report, null, 2))
} else {
  console.log(`[align] ${report.mode} head=${report.head} 扫描=${scanned}`)
  console.log(`[align] 旧档 ${stale.length} 件${APPLY ? `，已对齐 ${applied} 件` : '（未 apply，只报数）'}`)
  if (theirs.length) console.log(`[align] 归属他人暂存 ${theirs.length} 件（不动，逐条见 --json）`)
  if (unjudged.length) console.log(`[align] 未判定 ${unjudged.length} 件（不动，逐条见 --json）`)
  if (failed.length) {
    console.log(`[align] 对齐失败 ${failed.length} 件:`)
    for (const f of failed.slice(0, 10)) console.log(`  ✗ ${f.path} :: ${f.why}`)
  }
  for (const s of stale.slice(0, 20)) console.log(`  · ${s.path}  盘=${s.disk} → HEAD=${s.head}`)
  if (stale.length > 20) console.log(`  … 其余 ${stale.length - 20} 件见 --json`)
}

if (failed.length) process.exit(2)
process.exit(unjudged.length ? 1 : 0) // 他人暂存是常态(多 agent 并行),不是故障;只让未判定触发告警
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

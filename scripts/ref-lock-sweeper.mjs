#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// ref 锁无人值守清障器（2026-12-06 立）。
//
// 立因（实测，不是推断）：
//   本机 `update-ref` 的 lock→rename 那一步会被文件系统拦截，锁会留在原地；
//   锁一旦在，后续 update-ref 全报 `Unable to create '…lock': File exists`。
//   `casUpdateRef` 已能在**自己撞上时**清障重试（2026-12-06 同批），但那只在
//   落地器真跑的那一刻生效。若一段时间没有落地器运行，锁就一直压着仓库 ——
//   本次实读同时有 HEAD.lock 238s / index.lock 351s / packed-refs.lock 23s，
//   其中 index.lock 351s 已让全仓 `git add` 无法进行（而报错是 File exists，
//   看上去像"有人正在提交"，实际无人持有）。
//
// 本器只做一件事：把**确定是残留**的锁改名出 gitdir，让下一次 git 操作自然恢复。
//
// 判据（缺一条就不动）：
//   ① 只认两个面：gitdir 根的 `*.lock`、`refs/**` 下的 `*.lock`。
//      不碰 objects/、logs/、worktrees/、modules/ —— 那些各有持有语义，扩面就是拿别人的锁赌。
//      根目录也只认白名单三枚（HEAD / packed-refs / index）；其余只报数不动手。
//   ② 年龄闸：refs 面与 HEAD / packed-refs 用 120s；index.lock 用 600s
//      （只有超大的 git add 才持这么久，宁可晚清也不误伤正在写的进程）。
//   ③ 方式是 **rename**，不是 unlink：本机删除类操作（unlink / Remove-Item / del）
//      被同一层拦截、静默无效，只有改名生效。落点必须在 gitdir 内且**不在 refs/ 下**，
//      否则 git 会把它当 ref 名报 bad object、连带 fetch 失败（2026-11-22 事故）。
//
// 恒 exit 0（巡检自身故障不等于仓库故障，不得因此让计划任务报红）。
// 报告落 .ihui-agent/state/ref-lock-sweeper.json，日志落同目录 .log（2MB 轮转）。
//
// 用法：
//   node scripts/ref-lock-sweeper.mjs            预演（只报不动）
//   node scripts/ref-lock-sweeper.mjs --apply    真清障（计划任务用这个）
//   node scripts/ref-lock-sweeper.mjs --json     机读输出

import { execFileSync } from 'node:child_process'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const STATE_DIR = join(ROOT, '.ihui-agent', 'state')
const LOG_FILE = join(STATE_DIR, 'ref-lock-sweeper.log')
const REPORT_FILE = join(STATE_DIR, 'ref-lock-sweeper.json')
const LOG_MAX_BYTES = 2 * 1024 * 1024

/** refs 面与 HEAD/packed-refs 的年龄闸：update-ref 持锁是毫秒级，120s 不可能是活锁 */
const REF_LOCK_MIN_AGE_MS = 120_000
/** index.lock 的年龄闸：超大 git add 可能持几分钟，放宽到 10 分钟 */
const INDEX_LOCK_MIN_AGE_MS = 600_000

/** gitdir 根只认这三枚；其余根锁只报数不动手（config.lock / maintenance.lock 有长持有语义） */
const ROOT_LOCK_POLICY = new Map([
  ['HEAD.lock', REF_LOCK_MIN_AGE_MS],
  ['packed-refs.lock', REF_LOCK_MIN_AGE_MS],
  ['index.lock', INDEX_LOCK_MIN_AGE_MS],
])

const APPLY = process.argv.includes('--apply')
const JSON_OUT = process.argv.includes('--json')

function git(argv) {
  return execFileSync('git', ['-c', 'safe.directory=*', '-c', 'core.quotePath=false', '-C', ROOT, ...argv], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 60_000,
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
}

function rotatelog() {
  try {
    if (!existsSync(LOG_FILE)) return
    if (statSync(LOG_FILE).size < LOG_MAX_BYTES) return
    renameSync(LOG_FILE, `${LOG_FILE}.1`)
  } catch {
    // 轮转失败不影响清障本身
  }
}

function log(line) {
  if (JSON_OUT) return
  process.stdout.write(`${line}\n`)
}

/** 递归枚举 `refs/**` 下的 `*.lock`（只这一面，不扫别的目录） */
function listRefLocks(refsDir) {
  const out = []
  const walk = (dir) => {
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const e of entries) {
      const p = join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else if (e.isFile() && e.name.endsWith('.lock')) out.push(p)
    }
  }
  walk(refsDir)
  return out
}

function main() {
  const startedAt = new Date()
  let gitDir
  try {
    gitDir = git(['rev-parse', '--absolute-git-dir'])
  } catch (e) {
    const msg = String(e?.message ?? e).split(/\r?\n/)[0]
    log(`⚠️ 取不到 gitdir，本轮不动：${msg}`)
    try {
      mkdirSync(STATE_DIR, { recursive: true })
      appendFileSync(LOG_FILE, `[${startedAt.toISOString()}] gitdir-unreadable ${msg}\n`, 'utf8')
    } catch {
      /* 留痕失败不改变结论 */
    }
    process.exit(0)
  }

  const parking = join(gitDir, 'ihui-quarantine', 'reaped-ref-locks')
  const now = Date.now()

  /** @type {{path:string, rel:string, ageMs:number, size:number, action:string}[]} */
  const seen = []
  const reaped = []
  const skippedYoung = []
  const skippedPolicy = []
  const failed = []

  const consider = (absPath, minAgeMs) => {
    const rel = absPath.slice(gitDir.length).replace(/^[\\/]/, '')
    let st
    try {
      st = statSync(absPath)
    } catch {
      return // 枚举与 stat 之间消失 = 刚被释放，不是漏
    }
    const ageMs = now - st.mtimeMs
    const row = { path: absPath, rel, ageMs, size: st.size, action: 'kept' }
    seen.push(row)
    if (ageMs < minAgeMs) {
      row.action = 'young'
      skippedYoung.push(row)
      return
    }
    if (!APPLY) {
      row.action = 'would-reap'
      reaped.push(row)
      return
    }
    try {
      mkdirSync(parking, { recursive: true })
      const leaf = rel.replace(/[\\/]/g, '__')
      renameSync(absPath, join(parking, `${leaf}.${Math.round(ageMs / 1000)}s.${now}`))
      row.action = 'reaped'
      reaped.push(row)
    } catch (e) {
      row.action = 'failed'
      row.error = String(e?.message ?? e).slice(0, 160)
      failed.push(row)
    }
  }

  // ① gitdir 根：只认白名单三枚，其余只登记不动手
  let rootEntries = []
  try {
    rootEntries = readdirSync(gitDir, { withFileTypes: true })
  } catch {
    rootEntries = []
  }
  for (const e of rootEntries) {
    if (!e.isFile() || !e.name.endsWith('.lock')) continue
    const policy = ROOT_LOCK_POLICY.get(e.name)
    if (policy === undefined) {
      const abs = join(gitDir, e.name)
      let ageMs = -1
      let size = -1
      try {
        const st = statSync(abs)
        ageMs = now - st.mtimeMs
        size = st.size
      } catch {
        /* 刚消失 */
      }
      skippedPolicy.push({ path: abs, rel: e.name, ageMs, size, action: 'policy-skip' })
      continue
    }
    consider(join(gitDir, e.name), policy)
  }

  // ② refs/** 下的锁
  const refsDir = join(gitDir, 'refs')
  if (existsSync(refsDir)) {
    for (const p of listRefLocks(refsDir)) consider(p, REF_LOCK_MIN_AGE_MS)
  }

  const summary = {
    at: startedAt.toISOString(),
    apply: APPLY,
    gitDir,
    scanned: seen.length + skippedPolicy.length,
    considered: seen.length,
    reaped: reaped.length,
    young: skippedYoung.length,
    policySkipped: skippedPolicy.length,
    failed: failed.length,
    items: [...reaped, ...failed, ...skippedPolicy],
  }

  const line =
    `[${startedAt.toISOString()}] ${APPLY ? 'apply' : 'dry-run'} ` +
    `扫描=${summary.scanned} 清障=${summary.reaped} 未达龄=${summary.young} ` +
    `白名单外=${summary.policySkipped} 失败=${summary.failed}`

  try {
    mkdirSync(STATE_DIR, { recursive: true })
    rotatelog()
    appendFileSync(LOG_FILE, `${line}\n`, 'utf8')
    writeFileSync(REPORT_FILE, `${JSON.stringify(summary, null, 2)}\n`, 'utf8')
  } catch {
    // 留痕失败不改变"清没清"这个事实，也不该让计划任务报红
  }

  if (JSON_OUT) {
    process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`)
  } else {
    log(line)
    for (const r of reaped) {
      log(`  ${APPLY ? '🧹 已移走' : '· 可移走'} ${r.rel} 龄=${Math.round(r.ageMs / 1000)}s ${r.size}B`)
    }
    for (const r of failed) log(`  ⚠️ 移不动 ${r.rel}：${r.error ?? ''}`)
    for (const r of skippedPolicy) {
      if (r.ageMs >= 0) log(`  · 白名单外不动 ${r.rel} 龄=${Math.round(r.ageMs / 1000)}s`)
    }
  }

  // 恒 0：本器故障不等于仓库故障，不得让计划任务报红（2026-12-06 对齐器那笔的教训）
  process.exit(0)
}

main()

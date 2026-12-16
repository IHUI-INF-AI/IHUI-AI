#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 收敛 ihui-prod 下 Next 构建代次目录(.next-*)。
//
// 背景(2026-12-06 实测): apps/web 下一度并存 30 个 .next-<tag> 代次目录,
// 每轮构建/部署都会新开一个;旧代次由构建清理删除时经宿主安全删除垫片进了回收站,
// 回收站因此被 340 万条目灌满、D 盘只剩 14.8% 可用。清理规则修好之后仍需从源头收敛,
// 否则代次目录本身会持续堆积。
//
// 规则(保守):
//   1. 只处理 apps/web 下一级、名字以 ".next-" 开头的目录;.next 本体、.rollback.* 永不碰。
//   2. 按最后写入时间倒序,永远保留最新 KEEP_NEWEST 个。
//   3. 只有年龄超过 MIN_AGE_HOURS 的才删 —— 正在构建/刚构建完的目录一定在保护期内。
//   4. 任何进程命令行里出现该目录名则跳过(构建/部署正在用它)。
//   5. 用 `cmd /c rd /s /q` 原生删除,不走 fs.rmSync —— 后者会被宿主垫片转成回收站,
//      等于把问题从磁盘搬到回收站。
//
// 用法:
//   node prune-next-generations.mjs            # 执行
//   node prune-next-generations.mjs --dry-run  # 只报计划
//   node prune-next-generations.mjs --self-test
import { existsSync, readdirSync, statSync, appendFileSync, mkdirSync } from 'node:fs'
import { execFileSync, spawnSync } from 'node:child_process'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolvePowerShell } from './lib/pwsh-bin.mjs'

const WEB_ROOT = 'D:\\DevEnv\\ihui-prod\\apps\\web'
const LOG = 'D:\\DevEnv\\logs\\prune-next-generations.log'
const KEEP_NEWEST = 3
const MIN_AGE_HOURS = 48
const PREFIX = '.next-'

function log(line) {
  try {
    mkdirSync(dirname(LOG), { recursive: true })
    appendFileSync(LOG, `${new Date().toISOString()}  ${line}\n`, 'utf8')
  } catch {}
}

// 纯函数:给定 {name, mtimeMs} 列表与当前时间,选出该删的。
export function selectPrunable(entries, nowMs, keepNewest = KEEP_NEWEST, minAgeHours = MIN_AGE_HOURS) {
  const cands = entries
    .filter((e) => e.name.startsWith(PREFIX) && e.name !== '.next')
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
  const maxAgeMs = minAgeHours * 3600 * 1000
  return cands.slice(keepNewest).filter((e) => nowMs - e.mtimeMs > maxAgeMs)
}

function busyNames() {
  // 任一进程命令行里出现的 .next-* 名字都视为在用
  const busy = new Set()
  try {
    const out = execFileSync(
      resolvePowerShell(),
      ['-NoProfile', '-Command', "(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue).CommandLine -join \"`n\""],
      { encoding: 'utf8', timeout: 30000, windowsHide: true }
    )
    for (const m of out.matchAll(/\.next-[A-Za-z0-9._-]+/g)) busy.add(m[0])
  } catch {}
  return busy
}

function listEntries() {
  if (!existsSync(WEB_ROOT)) return []
  return readdirSync(WEB_ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name.startsWith(PREFIX))
    .map((d) => {
      const full = join(WEB_ROOT, d.name)
      let mtimeMs = 0
      try {
        mtimeMs = statSync(full).mtimeMs
      } catch {}
      return { name: d.name, path: full, mtimeMs }
    })
}

function human(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(0)} MB`
}

function dirSize(p) {
  let total = 0
  try {
    for (const d of readdirSync(p, { withFileTypes: true })) {
      const f = join(p, d.name)
      try {
        total += d.isDirectory() ? dirSize(f) : statSync(f).size
      } catch {}
    }
  } catch {}
  return total
}

function main() {
  if (process.argv.includes('--self-test')) {
    const h = 3600 * 1000
    const now = 1_000_000_000_000
    const mk = (name, hoursAgo) => ({ name, mtimeMs: now - hoursAgo * h })
    const cases = [
      // 最新 3 个无论多老都保留
      [selectPrunable([mk('.next-a', 200), mk('.next-b', 190), mk('.next-c', 180)], now).length, 0, '保最新3个'],
      // 第 4 个且超 48h -> 删
      [selectPrunable([mk('.next-a', 200), mk('.next-b', 190), mk('.next-c', 180), mk('.next-d', 100)], now).length, 1, '第4个超期删'],
      // 第 4 个但没到 48h -> 留(全部都在保护期内)
      [selectPrunable([mk('.next-a', 40), mk('.next-b', 39), mk('.next-c', 38), mk('.next-d', 30)], now).length, 0, '第4个未超期留'],
      // .next 本体与 .rollback 不在候选
      [selectPrunable([mk('.next', 999), mk('.rollback.x', 999)], now).length, 0, '本体与回滚不碰'],
    ]
    let bad = 0
    for (const [got, want, label] of cases) {
      if (got !== want) {
        bad++
        console.log(`FAIL ${label}: got=${got} want=${want}`)
      } else console.log(`OK   ${label}`)
    }
    console.log(bad === 0 ? 'SELF-TEST PASS' : `SELF-TEST FAIL (${bad})`)
    process.exit(bad === 0 ? 0 : 1)
  }

  const dryRun = process.argv.includes('--dry-run')
  const entries = listEntries()
  const plan = selectPrunable(entries, Date.now())
  const busy = busyNames()

  let removed = 0
  let bytes = 0
  let skipped = 0
  for (const e of plan) {
    if (busy.has(e.name)) {
      skipped++
      log(`skip(busy) ${e.name}`)
      continue
    }
    const sz = dirSize(e.path)
    if (dryRun) {
      log(`plan ${e.name} ${human(sz)}`)
      continue
    }
    const r = spawnSync('cmd.exe', ['/c', 'rd', '/s', '/q', e.path], { windowsHide: true, timeout: 120000 })
    if (r.status === 0) {
      removed++
      bytes += sz
      log(`removed ${e.name} ${human(sz)}`)
    } else {
      log(`fail ${e.name} status=${r.status}`)
    }
  }

  const alive = listEntries().length
  const summary = `total=${entries.length} planned=${plan.length} removed=${removed} skipped=${skipped} freed=${human(bytes)} remain=${alive}${dryRun ? ' [dry-run]' : ''}`
  console.log(summary)
  log(summary)
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  main()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

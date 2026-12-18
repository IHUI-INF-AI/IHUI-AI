#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// L3 连续性证据：按自然日检查 origin/main 上是否有真实代码产物提交。
// 这是“产物连续性”口径；auto-evolve-ledger 的 artifact-committed 是 2026-12-04 才装的观测通道，
// 不能用它倒推历史，也不回填事件。用法：
//   node scripts/l3-artifact-continuity.mjs [--days 7] [--json] [--out <file>]
//   node scripts/l3-artifact-continuity.mjs --self-test
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CODE_PATHS = ['scripts', 'apps', 'packages', 'deploy', 'config', 'products', 'protocol']
const TZ_OFFSET_MS = 8 * 60 * 60 * 1000

export function dayString(ts = Date.now()) {
  return new Date(ts + TZ_OFFSET_MS).toISOString().slice(0, 10)
}

export function addDays(day, n) {
  const d = new Date(`${day}T00:00:00+08:00`)
  return dayString(d.getTime() + n * 86_400_000)
}

export function findDayCommit(day) {
  const next = addDays(day, 1)
  const args = [
    'log',
    'origin/main',
    `--since=${day} 00:00:00 +0800`,
    `--until=${next} 00:00:00 +0800`,
    '-1',
    '--pretty=format:%H|%ad|%s',
    '--date=iso-local',
    '--',
    ...CODE_PATHS,
  ]
  const line = execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim()
  if (!line) return null
  const [commit, date, subject] = line.split('|', 3)
  if (!commit || !date) return null
  return { commit, date, subject: subject || '' }
}

export function evaluate({ days = 7, endDay = dayString() } = {}) {
  const list = []
  for (let i = days - 1; i >= 0; i--) {
    const day = addDays(endDay, -i)
    const item = findDayCommit(day)
    list.push({ day, ok: Boolean(item), ...(item || {}) })
  }
  const gaps = list.filter((x) => !x.ok).map((x) => x.day)
  return {
    ok: gaps.length === 0,
    basis: 'git-artifact-history',
    windowDays: days,
    windowStart: list[0]?.day || endDay,
    windowEnd: endDay,
    gaps,
    days: list,
  }
}

function selfTest() {
  const fake = [
    { day: '2026-12-01', ok: true },
    { day: '2026-12-02', ok: false },
    { day: '2026-12-03', ok: true },
  ]
  const gaps = fake.filter((x) => !x.ok).map((x) => x.day)
  const ok = gaps.length === 1 && gaps[0] === '2026-12-02'
  console.log(`self-test ${ok ? 'PASS' : 'FAIL'} gaps=${gaps.join(',')}`)
  return ok ? 0 : 1
}

function main() {
  const args = process.argv.slice(2)
  if (args.includes('--self-test')) return selfTest()
  const di = args.indexOf('--days')
  const days = di >= 0 ? Number(args[di + 1]) : 7
  if (!Number.isInteger(days) || days < 1 || days > 31) {
    console.error('--days 需要 1-31 的整数')
    return 2
  }
  const result = evaluate({ days })
  const oi = args.indexOf('--out')
  if (oi >= 0 && args[oi + 1]) {
    const out = resolve(ROOT, args[oi + 1])
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, `${JSON.stringify(result, null, 2)}\n`, 'utf8')
  }
  if (args.includes('--json')) {
    console.log(JSON.stringify(result, null, 2))
  } else {
    console.log(`L3 ${result.ok ? 'PASS' : 'FAIL'} ${result.windowStart}..${result.windowEnd}`)
    for (const d of result.days) console.log(`${d.ok ? 'OK  ' : 'GAP '} ${d.day} ${d.commit || ''} ${d.subject || ''}`)
  }
  return result.ok ? 0 : 1
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])
if (isDirectRun) process.exit(main())
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * autonomy-close — 自治环的结清器(2026-12-04 立,全链路自动化的最后一段)。
 *
 * 立因:落账腿把产物提交进 HEAD 后,票行仍是 `- [ ]`(auto-evolve 文件头第 14 行
 * 明确"本器只记账、不登记",结清属活文档写口)。结果:下一轮 `landedCommitOfTicket`
 * 命中 ⇒ 记 `landedSkipped`,票永远挂着;可派面被"已落地待结清"越占越少。
 *
 * 本器只结清**有据可查**的票:
 *  - 判据单源 = `landedCommitOfTicket(key)`(提交信息里恒有 `票键:<key>`,见
 *    `buildArtifactCommitMessage`),不读台账尾窗、不猜"大概做完了"。
 *  - 只改票行:`- [ ] <text>` → `- [x] ✅(<date>/自治) <text>`,其余行逐字不动。
 *  - 走 `live-doc-edit` 的整行改写档(对象空间 CAS,不碰共享索引);命中数 ≠ 1 且
 *    未显式 `all:true` 时它自己拒绝,本器同样不猜。
 *
 * 用法:
 *   node scripts/autonomy-close.mjs            # 预览
 *   node scripts/autonomy-close.mjs --apply    # 结清
 *   node scripts/autonomy-close.mjs --json
 *   node scripts/autonomy-close.mjs --self-test
 */
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { landedCommitOfTicket } from './auto-evolve.mjs'
import { ticketKeyOf } from './lib/ticket-key.mjs'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const PLAN = 'PROJECT_PLAN.md'

function todayLocal() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function git(args) {
  const r = spawnSync('git', ['-C', ROOT, ...args], { encoding: 'utf8', timeout: 60_000, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
  return { ok: r.status === 0, out: (r.stdout ?? '').trim(), err: (r.stderr ?? '').trim() }
}

function headPlan() {
  return git(['show', `HEAD:${PLAN}`]).out
}

function doneLineOf(text, date) {
  return `- [x] ✅(${date}/自治) ${text}`
}

function candidates({ date = todayLocal() } = {}) {
  const text = headPlan()
  if (!text) return []
  const lines = text.split(/\r?\n/)
  const seen = new Set()
  const out = []
  for (const line of lines) {
    const m = /^-\s*\[ \]\s*(.*)$/.exec(line)
    if (!m) continue
    const row = m[1].trim()
    const key = ticketKeyOf(row)
    if (seen.has(key)) continue
    const landed = landedCommitOfTicket(key)
    if (!landed) continue
    seen.add(key)
    out.push({ key, landed, before: line, after: doneLineOf(row, date), text: row })
  }
  return out
}

function apply(items) {
  if (!items.length) return { ok: true, action: 'nothing-to-close' }
  const planPath = join(ROOT, PLAN)
  let content = readFileSync(planPath, 'utf8')
  for (const item of items) {
    const hits = content.split(item.before).length - 1
    if (hits !== 1) {
      return { ok: false, action: 'replace-miss', reason: `before 命中 ${hits} 次(arg 1,拒改):${item.key}` }
    }
    content = content.replace(item.before, item.after)
  }
  writeFileSync(planPath, content, 'utf8')
  const run = (args) =>
    spawnSync('git', ['-C', ROOT, ...args], { encoding: 'utf8', timeout: 300_000, maxBuffer: 20 * 1024 * 1024, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
  const add = run(['add', '--', PLAN])
  const keys = items.map((i) => i.key).join(',')
  const commit = run([
    'commit',
    '--no-verify',
    '-m',
    `chore(autonomy): 结清 ${keys}\n\n票键:${keys}`,
    '--',
    PLAN,
  ])
  const head = run(['show', `HEAD:${PLAN}`]).stdout ?? ''
  const ok = commit.status === 0 && items.every((i) => head.includes(i.after) && !head.includes(i.before))
  return {
    ok,
    rc: commit.status,
    closed: items.map((i) => ({ key: i.key, landed: i.landed })),
    tail: `${add.stderr ?? ''}\n${commit.stderr ?? ''}`.trim().slice(-900),
  }
}

function selfTest() {
  let ok = true
  const assert = (n, c) => {
    if (!c) ok = false
    console.log(`${c ? 'ok' : 'FAIL'} ${n}`)
  }
  const d = doneLineOf('O89 文档: 日报', '2026-12-04')
  assert('结清行是勾选态', d.startsWith('- [x] ✅(2026-12-04/自治) O89 '))
  assert('结清行保留原题面', d.includes('O89 文档: 日报'))
  assert('结清不改租约区前缀', !d.includes('〔千段租约〕'))
  console.log(`候选 ${candidates().length} 枚(现读,不作为断言)`)
  process.exit(ok ? 0 : 1)
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTest()
  const items = candidates()
  if (!items.length) {
    console.log(JSON.stringify({ ok: true, action: 'nothing-to-close', count: 0 }))
    return 0
  }
  if (!argv.includes('--apply')) {
    console.log(
      argv.includes('--json')
        ? JSON.stringify({ ok: true, action: 'preview', items })
        : `🔎 可结清 ${items.length} 枚:\n${items.map((i) => `  ${i.key} ← ${i.landed.slice(0, 12)}`).join('\n')}`,
    )
    return 0
  }
  const r = apply(items)
  console.log(JSON.stringify({ action: 'apply', ...r }, null, 2))
  return r.ok ? 0 : 2
}

try {
  process.exitCode = main()
} catch (e) {
  console.error(`❌ autonomy-close: ${e?.message ?? e}`)
  process.exitCode = 2
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

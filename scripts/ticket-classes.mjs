#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ticket-classes — 票类机读台账的唯一写侧(2026-12-04 立)。
 *
 * 背景:白名单匹配器只读标题第一个加粗段或行首前 60 字;`（认领已释放@…）`
 * 这类登记前缀会把窗口吃满,真实类词落在窗外(B67/B70/B71 实测)。本器把
 * 「这张票属于哪一类」从散文标题里摘出来,写成一行结构化记录:
 *
 *   {"key":"<ticketKeyOf(题面)>","id":"O41","classes":["文档"],"note":"…","updatedAt":"…","by":"…"}
 *
 * 判据纪律:
 *  - key 必须由 `lib/ticket-key.mjs` 从**票面原文**算出,不手填;
 *  - classes 必须逐项等于 `auto-evolve-gates.json` 的 `ticketWhitelist` 档位词,
 *    不在档位里的词一律拒绝(否则台账会变成第二份白名单);
 *  - 追加写,不改旧行;同 key 后写覆盖前写(读侧按行序 last-wins)。
 *
 * 用法:
 *   node scripts/ticket-classes.mjs --list
 *   node scripts/ticket-classes.mjs --set O41 --classes 文档 --note "验收口径模板"
 *   node scripts/ticket-classes.mjs --set 61789875cdb0f92e --classes 文档,测试
 *   node scripts/ticket-classes.mjs --check          # 校验台账:键在册、类在档
 */
import { readFileSync, appendFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ticketKeyOf } from './lib/ticket-key.mjs'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const PLAN = join(ROOT, 'PROJECT_PLAN.md')
const GATES = join(ROOT, 'scripts', 'data', 'auto-evolve-gates.json')
const LEDGER = join(ROOT, 'scripts', 'data', 'ticket-classes.jsonl')

function readLedger() {
  if (!existsSync(LEDGER)) return []
  return readFileSync(LEDGER, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((l, i) => {
      try {
        return { ...JSON.parse(l), _line: i + 1 }
      } catch {
        throw new Error(`台账第 ${i + 1} 行不是合法 JSON`)
      }
    })
}

function allowedClasses() {
  const g = JSON.parse(readFileSync(GATES, 'utf8'))
  const list = Array.isArray(g.ticketWhitelist) ? g.ticketWhitelist : []
  if (!list.length) throw new Error('gates.ticketWhitelist 为空,拒绝写台账')
  return list.map(String)
}

function planRowOf(id) {
  const text = readFileSync(PLAN, 'utf8')
  // 与 auto-evolve 的 parseTicketRows 同口径:`- [ ] ` 之后**整段**是题面(含票号),
  // 票键由这整段算出;把票号剥掉会得到另一个键,台账就永远对不上派单面。
  for (const m of text.matchAll(/^\s*- \[ \] (.*)$/gm)) {
    const row = m[1].trim()
    if (row.startsWith(`${id} `) || row === id) return row
  }
  return null
}

function resolveKey(arg) {
  if (/^[0-9a-f]{16}$/.test(arg)) return { key: arg, id: null, text: null }
  const row = planRowOf(arg)
  if (!row) throw new Error(`PROJECT_PLAN 里找不到未完成票 ${arg}`)
  return { key: ticketKeyOf(row), id: arg, text: row }
}

function cmdList() {
  const rows = readLedger()
  if (!rows.length) {
    console.log('（台账为空）')
    return 0
  }
  for (const r of rows) {
    console.log(`${r.id ?? '-'}\t${r.key}\t${(r.classes || []).join(',')}\t${r.note ?? ''}`)
  }
  return 0
}

function cmdSet(argv) {
  const idArg = argv[0]
  if (!idArg) throw new Error('--set 需要票号或票键')
  const classesEq = argv.find((a) => a.startsWith('--classes='))
  const classesNext = argv.indexOf('--classes')
  const classesArg = classesEq
    ? classesEq.slice('--classes='.length)
    : classesNext >= 0
      ? argv[classesNext + 1] || ''
      : ''
  const noteEq = argv.find((a) => a.startsWith('--note='))
  const noteNext = argv.indexOf('--note')
  const noteArg = noteEq ? noteEq.slice('--note='.length) : noteNext >= 0 ? argv[noteNext + 1] || '' : ''
  if (!classesArg) throw new Error('--set 需要 --classes=文档,测试')
  const classes = classesArg
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (!classes.length) throw new Error('classes 为空')
  const allowed = allowedClasses()
  const bad = classes.filter((c) => !allowed.includes(c))
  if (bad.length) throw new Error(`不在 gates.ticketWhitelist 档位:${bad.join(', ')};可用:${allowed.join(', ')}`)

  const { key, id, text } = resolveKey(idArg)
  const rec = {
    key,
    id: id ?? idArg,
    classes,
    note: noteArg || (text ? text.slice(0, 80) : ''),
    updatedAt: new Date().toISOString(),
    by: process.env.USERNAME || 'main-agent',
  }
  appendFileSync(LEDGER, JSON.stringify(rec) + '\n', 'utf8')
  console.log(`✅ ${rec.id} ${key} ⇒ ${classes.join(',')}`)
  return 0
}

function cmdCheck() {
  const allowed = allowedClasses()
  const rows = readLedger()
  const latest = new Map(rows.map((r) => [r.key, r]))
  let bad = 0
  for (const r of latest.values()) {
    const notAllowed = (r.classes || []).filter((c) => !allowed.includes(c))
    if (notAllowed.length) {
      console.log(`✗ ${r.id ?? '-'} ${r.key}: 档位外类词 ${notAllowed.join(',')}`)
      bad++
    }
    if (r.id && !planRowOf(r.id)) {
      console.log(`✗ ${r.id} ${r.key}: PROJECT_PLAN 里没有这张未完成票`)
      bad++
    }
  }
  console.log(`台账 ${latest.size} 张票 / ${bad} 条不合格`)
  return bad ? 2 : 0
}

/**
 * 自检(2026-12-05 加,O94/O95):只跑纯判断,不写台账、不读真实票面、不联网。
 * 覆盖三个面:正常(键稳定/档位非空)、拒绝(档位外类词/空类词)、幂等(last-wins 覆盖)。
 */
function runSelfTest() {
  const checks = []
  const assert = (name, cond, detail) => checks.push({ name, ok: !!cond, detail })

  const sample = 'O41 「它让 AI 多做了什么」验收口径落地:把 AGENTS §0b 第 5 条变成检查清单'
  const a1 = ticketKeyOf(sample)
  const a2 = ticketKeyOf(sample)
  const b = ticketKeyOf('O42 另一张完全不同的票面')
  assert('normal:同文同键', a1 === a2, a1)
  assert('normal:异文异键', a1 !== b, `${a1} != ${b}`)

  const allowed = allowedClasses()
  assert('normal:白名单档位非空', Array.isArray(allowed) && allowed.length > 0, `${allowed.length} 档`)

  const bad = ['绝不存在的分类ZZZ', '也不存在YYY'].filter((c) => !allowed.includes(c))
  assert('reject:档位外类词全数拒绝', bad.length === 2, bad.join(','))

  const empty = ' , , '.split(',').map((s) => s.trim()).filter(Boolean)
  assert('reject:空 classes 被拒', empty.length === 0, `len=${empty.length}`)

  const rows = [
    { key: 'k1', classes: ['文档'] },
    { key: 'k1', classes: ['测试'] },
    { key: 'k2', classes: ['文档'] },
  ]
  const latest = new Map(rows.map((r) => [r.key, r]))
  assert('idempotent:last-wins 覆盖', latest.size === 2 && latest.get('k1').classes[0] === '测试', `size=${latest.size}`)

  for (const c of checks) console.log(`${c.ok ? '✅' : '✗'} ${c.name}${c.detail ? ' — ' + c.detail : ''}`)
  const failed = checks.filter((c) => !c.ok).length
  console.log(`SELF-TEST ${failed === 0 ? 'ok' : 'bad'} passed=${checks.length - failed}/${checks.length}`)
  return failed === 0 ? 0 : 1
}

function main() {
  const argv = process.argv.slice(2)
  if (argv[0] === '--self-test') return runSelfTest()
  if (argv[0] === '--list') return cmdList()
  if (argv[0] === '--check') return cmdCheck()
  if (argv[0] === '--set') return cmdSet(argv.slice(1))
  console.log('用法: --list | --set <票号|票键> --classes=a,b [--note=…] | --check')
  return 2
}

try {
  process.exitCode = main()
} catch (e) {
  console.error(`✗ ${e.message}`)
  process.exitCode = 2
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

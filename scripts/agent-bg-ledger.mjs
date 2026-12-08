#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * agent-bg-ledger — Agent 后台任务台账(2026-12-05 立)
 * 根因:工具级 run_in_background 任务不在项目任务列表里,会话结束无人收 ⇒ 进程泄漏。
 * 单一事实源:.ihui-agent/state/agent-background-ledger.jsonl
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function ledgerPath() {
  return process.env.IHUI_BG_LEDGER_PATH
    ? resolve(process.env.IHUI_BG_LEDGER_PATH)
    : join(ROOT, '.ihui-agent', 'state', 'agent-background-ledger.jsonl')
}

function load() {
  const LEDGER = ledgerPath()
  if (!existsSync(LEDGER)) return []
  return readFileSync(LEDGER, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      try { return JSON.parse(line) } catch { return null }
    })
    .filter(Boolean)
}

function save(rows) {
  const LEDGER = ledgerPath()
  mkdirSync(dirname(LEDGER), { recursive: true })
  writeFileSync(LEDGER, rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''))
}

function kv(rest) {
  const out = {}
  const positional = []
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]
    if (a.startsWith('--')) {
      const [key, inline] = a.slice(2).split('=', 2)
      out[key] = inline !== undefined ? inline : rest[++i] ?? ''
    } else positional.push(a)
  }
  return { out, positional }
}

function usage() {
  return [
    '用法: node scripts/agent-bg-ledger.mjs <命令> [参数]',
    '  open --id <任务ID> --command <命令> --owner <agent> [--ttl-min 60]',
    '  close <任务ID> | --id <任务ID>',
    '  list',
    '  check [--strict] [--max-age-min N]   (有未关闭条目即 exit 1)',
    '  self-test                            (用临时台账自证 open/close/check)',
    '  --help',
    '环境变量 IHUI_BG_LEDGER_PATH 可覆盖台账路径(测试用)。',
  ].join('\n')
}

function fail(msg) {
  console.error(`[agent-bg-ledger] ${msg}`)
  process.exit(1)
}

const [cmd, ...rest] = process.argv.slice(2)
if (!cmd || cmd === '--help' || cmd === '-h') {
  console.log(usage())
  process.exit(0)
}

const { out, positional } = kv(rest)

if (cmd === 'open') {
  const id = out.id || positional[0]
  const command = out.command || ''
  const owner = out.owner || ''
  if (!id || !command || !owner) fail('open 需要 --id / --command / --owner')
  const ttlMin = Number(out['ttl-min'] ?? 60)
  if (!Number.isFinite(ttlMin) || ttlMin <= 0) fail('--ttl-min 必须是正数')
  const rows = load()
  if (rows.some((r) => r.id === id && r.status === 'open')) fail(`任务 ${id} 已 open,禁止重复登记`)
  rows.push({ id, command, owner, ttlMin, openedAt: new Date().toISOString(), status: 'open' })
  save(rows)
  console.log(`[agent-bg-ledger] open ${id} owner=${owner} ttl=${ttlMin}min`)
  process.exit(0)
}

if (cmd === 'close') {
  const id = out.id || positional[0]
  if (!id) fail('close 需要任务 ID')
  const rows = load()
  const hit = rows.find((r) => r.id === id && r.status === 'open')
  if (!hit) fail(`任务 ${id} 未处于 open 态`)
  hit.status = 'closed'
  hit.closedAt = new Date().toISOString()
  save(rows)
  console.log(`[agent-bg-ledger] close ${id}`)
  process.exit(0)
}

if (cmd === 'list') {
  const rows = load()
  if (!rows.length) console.log('[agent-bg-ledger] 台账为空')
  else for (const r of rows) console.log(JSON.stringify(r))
  process.exit(0)
}

if (cmd === 'check') {
  const strict = out.strict !== undefined || positional.includes('--strict')
  const maxAgeMin = Number(out['max-age-min'] ?? 0)
  const now = Date.now()
  const leaks = load().filter((r) => {
    if (r.status !== 'open') return false
    if (!strict && maxAgeMin > 0) {
      const age = (now - Date.parse(r.openedAt)) / 60000
      return age > maxAgeMin
    }
    return true
  })
  if (leaks.length) {
    console.error(`[agent-bg-ledger] ❌ 未关闭后台任务 ${leaks.length} 项:`)
    for (const r of leaks) console.error(`  - ${r.id} owner=${r.owner} cmd=${r.command} opened=${r.openedAt}`)
    console.error('  收尾动作: TaskOutput 用不存在的 id 列出全部在跑任务 → TaskStop 逐项停 → close <id>')
    process.exit(1)
  }
  console.log(`[agent-bg-ledger] ✅ 后台任务台账干净(${ledgerPath()})`)
  process.exit(0)
}

if (cmd === 'self-test') {
  const tmp = join(ROOT, '.ihui-agent', 'tmp', `bg-ledger-selftest-${process.pid}.jsonl`)
  const prev = process.env.IHUI_BG_LEDGER_PATH
  process.env.IHUI_BG_LEDGER_PATH = tmp
  try {
    const id = `selftest-${process.pid}`
    load()
    save([{ id, command: 'noop', owner: 'self-test', ttlMin: 60, openedAt: new Date().toISOString(), status: 'open' }])
    if (load()[0].status !== 'open') throw new Error('open 态不可读')
    const rows = load()
    rows[0].status = 'closed'
    rows[0].closedAt = new Date().toISOString()
    save(rows)
    if (load()[0].status !== 'closed') throw new Error('close 态不可读')
    console.log('[agent-bg-ledger] self-test 通过(open→close→load 闭环)')
  } finally {
    if (prev === undefined) delete process.env.IHUI_BG_LEDGER_PATH
    else process.env.IHUI_BG_LEDGER_PATH = prev
    try { const { unlinkSync } = await import('node:fs'); unlinkSync(tmp) } catch {}
  }
  process.exit(0)
}

fail(`未知命令: ${cmd}\n${usage()}`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// P5 KPI 看板：从 auto-evolve / ops 台账算 6 个指标；只读，不改台账。
//
// 用法：
//   node scripts/autonomy-kpi.mjs [--days 7] [--json]
//   node scripts/autonomy-kpi.mjs --self-test
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const LEDGER = join(ROOT, '.ihui-agent/state/auto-evolve-ledger.jsonl')
const OPS = join(ROOT, '.ihui-agent/state/ops-incidents.jsonl')

export function parseJsonl(text) {
  const rows = []
  let bad = 0
  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line.trim()) continue
    try {
      rows.push(JSON.parse(line))
    } catch {
      bad++
    }
  }
  return { rows, bad }
}

export function computeKpi(rows = [], { now = Date.now(), days = 7 } = {}) {
  const since = now - days * 86_400_000
  const inWindow = rows.filter((r) => {
    const ts = Date.parse(r?.ts || r?.at || '')
    return !Number.isFinite(ts) || ts >= since
  })
  const has = (r, a) => String(r?.action || '') === a
  const committed = inWindow.filter((r) => has(r, 'artifact-committed')).length
  const firstPassOk = inWindow.filter((r) => has(r, 'code-ruler-ok')).length
  const firstPassBad = inWindow.filter((r) => has(r, 'code-ruler-regression')).length
  const undetermined = inWindow.filter((r) => String(r?.action || '').includes('undetermined')).length
  const rollbacks = inWindow.filter((r) => String(r?.action || '').includes('rollback')).length
  const deploys = inWindow.filter((r) => /deploy|release|push/.test(String(r?.mode || r?.action || ''))).length
  const falseAlarms = inWindow.filter((r) => r?.falseAlarm === true).length
  const mttrSamples = inWindow
    .filter((r) => Number.isFinite(Date.parse(r?.openedAt)) && Number.isFinite(Date.parse(r?.closedAt)))
    .map((r) => (Date.parse(r.closedAt) - Date.parse(r.openedAt)) / 60_000)
  return {
    windowDays: days,
    rows: inWindow.length,
    artifactCommitted: committed,
    artifactCommittedPerDay: Number((committed / days).toFixed(2)),
    firstPassYield: firstPassOk + firstPassBad ? Number((firstPassOk / (firstPassOk + firstPassBad)).toFixed(3)) : null,
    gateUndeterminedRate: inWindow.length ? Number((undetermined / inWindow.length).toFixed(3)) : null,
    rollbackRate: deploys ? Number((rollbacks / deploys).toFixed(3)) : null,
    mttrMinutes: mttrSamples.length ? Number((mttrSamples.reduce((a, b) => a + b, 0) / mttrSamples.length).toFixed(1)) : null,
    falseAlarmCount: falseAlarms,
  }
}

export function renderKpi(k) {
  return [
    `KPI window=${k.windowDays}d rows=${k.rows}`,
    `artifact-committed/day=${k.artifactCommittedPerDay} (${k.artifactCommitted})`,
    `first-pass-yield=${k.firstPassYield ?? '未判定'}`,
    `gate-undetermined-rate=${k.gateUndeterminedRate ?? '未判定'}`,
    `rollback-rate=${k.rollbackRate ?? '未判定'}`,
    `MTTR=${k.mttrMinutes ?? '未判定'}min`,
    `false-alarm=${k.falseAlarmCount}`,
  ].join('\n')
}

function selfTest() {
  let failed = 0
  let total = 0
  const ok = (name, cond) => {
    total++
    if (!cond) {
      failed++
      console.error(`❌ ${name}`)
    } else console.log(`✅ ${name}`)
  }
  const now = 1_800_000_000_000
  const rows = [
    { ts: new Date(now - 1000).toISOString(), action: 'artifact-committed' },
    { ts: new Date(now - 2000).toISOString(), action: 'code-ruler-ok' },
    { ts: new Date(now - 3000).toISOString(), action: 'code-ruler-regression' },
    { ts: new Date(now - 4000).toISOString(), action: 'code-ruler-undetermined' },
    { ts: new Date(now - 5000).toISOString(), mode: 'deploy', action: 'rollback' },
    { ts: new Date(now - 6000).toISOString(), action: 'artifact-committed', openedAt: new Date(now - 600_000).toISOString(), closedAt: new Date(now - 60_000).toISOString() },
    { ts: new Date(now - 7000).toISOString(), action: 'x', falseAlarm: true },
  ]
  const k = computeKpi(rows, { now, days: 7 })
  ok('artifact 计数与日均', k.artifactCommitted === 2 && k.artifactCommittedPerDay === 0.29)
  ok('首过率=1/2', k.firstPassYield === 0.5)
  ok('门未判定率=1/7', k.gateUndeterminedRate === 0.143)
  ok('回滚率=1/1', k.rollbackRate === 1)
  ok('MTTR=9min', k.mttrMinutes === 9)
  ok('误报数=1', k.falseAlarmCount === 1)
  ok('空账不造数', computeKpi([], { now }).firstPassYield === null)
  if (failed) {
    console.error(`self-test: ${failed}/${total} 红`)
    process.exitCode = 1
  } else console.log(`SELF-TEST OK: ${total}/${total} 条断言全绿（6 指标/空账三态）`)
}

function main() {
  const args = process.argv.slice(2)
  if (args.includes('--self-test')) return selfTest()
  const di = args.indexOf('--days')
  const days = di >= 0 ? Number(args[di + 1]) : 7
  if (!Number.isFinite(days) || days <= 0) {
    console.error('--days 需要正整数')
    process.exitCode = 2
    return
  }
  const ledger = existsSync(LEDGER) ? parseJsonl(readFileSync(LEDGER, 'utf8')) : { rows: [], bad: 0 }
  const ops = existsSync(OPS) ? parseJsonl(readFileSync(OPS, 'utf8')) : { rows: [], bad: 0 }
  const k = computeKpi([...ledger.rows, ...ops.rows], { days })
  if (args.includes('--json')) console.log(JSON.stringify({ ...k, badLines: ledger.bad + ops.bad }, null, 2))
  else console.log(renderKpi(k))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}

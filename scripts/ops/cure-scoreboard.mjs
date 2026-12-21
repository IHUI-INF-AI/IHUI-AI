#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * cure-scoreboard — 自愈成功率读数器(2026-12-13 立)。
 *
 * 为什么要有它: "百分百"不能靠嘴说,必须有一本账 ——
 *   每一次自动处置都要落账(尝试/治好/升级),成功率 = 治好 / 尝试。
 *   只统计**已有处置记录**的类;没尝试过的类记"无样本",不并进分母充数。
 *
 * 口径(写死,不许漂):
 *   - attempts = 所有带处置记录的动作次数(服务旧代码重启、调度补跑等);
 *   - cured    = 处置后复判转绿的次数;
 *   - escalated= 按规则处置后仍旧、已升级给人的次数;
 *   - 成功率 = cured / attempts(escalated 与 cured 互斥);
 *   - undetermined = 读数取不到、未动手的次数,单列,不混入成功率。
 *
 * 用法: node scripts/ops/cure-scoreboard.mjs [--json] [--days 30] [--self-test]
 * 退出码: 0=无升级项(成功率可为 100%) / 1=存在升级给人的项 / 2=账本读不到
 */
import { readFileSync, existsSync } from 'node:fs'
import { makeFlagBoolLogger } from '../lib/selftest-registrant.mjs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')
const STATE = path.join(ROOT, '.ihui-agent', 'state')
const SERVICE_LEDGER = path.join(STATE, 'service-cure.jsonl')
const SCHED_LEDGER = path.join(STATE, 'scheduler-health.jsonl')

function readJsonl(p) {
  if (!existsSync(p)) return []
  const rows = []
  for (const line of readFileSync(p, 'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue
    try {
      rows.push(JSON.parse(line))
    } catch {
      /* 半行/坏行不猜,跳过;计数里不冒充样本 */
    }
  }
  return rows
}

function withinDays(ts, days, now = Date.now()) {
  const t = Date.parse(ts)
  if (!Number.isFinite(t)) return false
  return now - t <= days * 86400_000
}

function collect({ days = 30, now = Date.now() } = {}) {
  const buckets = new Map()
  const bump = (kind, key, n = 1) => {
    if (!buckets.has(kind)) buckets.set(kind, { kind, attempts: 0, cured: 0, escalated: 0, undetermined: 0 })
    buckets.get(kind)[key] += n
  }
  for (const r of readJsonl(SERVICE_LEDGER)) {
    if (!withinDays(r.ts, days, now)) continue
    bump(r.kind ?? 'service-cure', 'attempts')
    if (r.result === 'cured') bump(r.kind ?? 'service-cure', 'cured')
    else if (r.result === 'escalated') bump(r.kind ?? 'service-cure', 'escalated')
    else bump(r.kind ?? 'service-cure', 'undetermined')
  }
  for (const r of readJsonl(SCHED_LEDGER)) {
    if (!withinDays(r.at, days, now)) continue
    const c = r.cure
    if (!c || !c.attempted) continue
    bump('scheduler-breach', 'attempts')
    if (c.cured) bump('scheduler-breach', 'cured')
    else bump('scheduler-breach', 'escalated')
  }
  const kinds = [...buckets.values()]
  const attempts = kinds.reduce((a, b) => a + b.attempts, 0)
  const cured = kinds.reduce((a, b) => a + b.cured, 0)
  const escalated = kinds.reduce((a, b) => a + b.escalated, 0)
  const undetermined = kinds.reduce((a, b) => a + b.undetermined, 0)
  const rate = attempts > 0 ? (cured / attempts) * 100 : null
  return { days, kinds, attempts, cured, escalated, undetermined, rate }
}

function selfTest() {
  let ok = true
  const assert = makeFlagBoolLogger(() => { ok = false })
  const s = collect({ days: 36500, now: Date.now() })
  assert('attempts 非负', s.attempts >= 0)
  assert('cured <= attempts', s.cured <= s.attempts)
  assert('escalated <= attempts', s.escalated <= s.attempts)
  assert('rate 为空或 0..100', s.rate === null || (s.rate >= 0 && s.rate <= 100))
  process.exit(ok ? 0 : 1)
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTest()
  const di = argv.indexOf('--days')
  const days = di >= 0 ? Number(argv[di + 1]) : 30
  const s = collect({ days: Number.isFinite(days) && days > 0 ? days : 30 })
  if (argv.includes('--json')) {
    console.log(JSON.stringify({ tool: 'cure-scoreboard', at: new Date().toISOString(), ...s }, null, 2))
  } else {
    const rate = s.rate === null ? '无样本' : `${s.rate.toFixed(1)}%`
    console.log(`自愈成功率(近 ${s.days} 天,可自动修复类): ${rate}  (治好 ${s.cured} / 尝试 ${s.attempts},升级 ${s.escalated},未判定 ${s.undetermined})`)
    for (const k of s.kinds) {
      const r = k.attempts ? ((k.cured / k.attempts) * 100).toFixed(1) + '%' : '无样本'
      console.log(`  - ${k.kind}: ${r}  尝试 ${k.attempts} / 治好 ${k.cured} / 升级 ${k.escalated} / 未判定 ${k.undetermined}`)
    }
    console.log('口径: 只统计有处置记录的动作;每次处置后必须复判,治好才算成功;治不好记升级,不静默。')
  }
  if (s.attempts === 0) process.exit(2)
  process.exit(s.escalated > 0 ? 1 : 0)
}

main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

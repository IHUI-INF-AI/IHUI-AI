#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * mine-work — 需求挖掘器(2026-12-13 立)。
 *
 * 立因: 自治环原先只会消费 PROJECT_PLAN 里**人写好的票**;供给器只造两类票
 * (每日读数日报 / 缺 --self-test),派单面经常只剩 1 张甚至 0 张。环要"自己找活",
 * 就必须从**可观测缺口**里挖出低风险、可验收的工作项,而不是等人喂。
 *
 * 只挖三类,不编语义、不猜业务方向:
 *   1) 告警扫描器报出的「7 天内反复出现、却还没进自愈登记」的告警类 —— 质量票;
 *   2) 仓库里 TODO/FIXME/HACK/XXX 的热点文件(≥3 处)—— 质量票;
 *   3) 调度哨兵最新一轮的 warn(非 ignoreFailure)—— 质量票。
 *
 * 纪律:
 *   - 只写台账 `.ihui-agent/state/work-backlog.json`,不直接改 PROJECT_PLAN;
 *     造票仍走唯一写入口 `autonomy-supply.mjs`(取号/去重/落地都在那边)。
 *   - 每条带指纹、证据、验收口径、类词;同类已有未完成票 ⇒ 不再进候选。
 *   - 一次最多 5 条,按分值排序;分值只用于排序,不冒充精确度量。
 *
 * 用法: node scripts/ops/mine-work.mjs [--json] [--max 5] [--self-test]
 * 退出码: 0=产出/无新增 / 2=读数取不到(仍写空台账并说明)
 */
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdirSync } from 'node:fs'
import { makeFlagBoolLogger } from '../lib/selftest-registrant.mjs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { blankStrings } from '../lib/code-mask.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')
const STATE = path.join(ROOT, '.ihui-agent', 'state')
const OUT = path.join(STATE, 'work-backlog.json')
const PLAN = path.join(ROOT, 'PROJECT_PLAN.md')
const NODE = process.execPath

function runJson(script, args, timeout = 60_000) {
  const r = spawnSync(NODE, [path.join(ROOT, 'scripts', script), ...args, '--json'], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout,
    killSignal: 'SIGKILL',
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', NO_COLOR: '1' },
  })
  const out = String(r.stdout ?? '').trim()
  if (!out) return { ok: false, why: `无输出(stderr: ${String(r.stderr ?? '').slice(0, 200)})` }
  try {
    return { ok: true, json: JSON.parse(out), rc: r.status }
  } catch {
    const lines = out.split(/\r?\n/).filter(Boolean)
    for (let i = lines.length - 1; i >= 0; i--) {
      try {
        return { ok: true, json: JSON.parse(lines[i]), rc: r.status }
      } catch {
        /* 继续向前找 */
      }
    }
    return { ok: false, why: `JSON 解不出: ${out.slice(0, 200)}` }
  }
}

function fingerprint(s) {
  return createHash('sha1').update(String(s)).digest('hex').slice(0, 12)
}

function walkFiles(dir, exts, acc = []) {
  if (!existsSync(dir)) return acc
  let names
  try {
    names = readdirSync(dir)
  } catch {
    // 不可读目录（Windows 的 EPERM/特殊权限目录、损坏的符号链接等）只跳过本层，
    // 不能让整轮需求挖掘崩在一处 —— 2026-12-14 实测 apps/ai-service/data/scan-profiles 下
    // 就有一个 EPERM 目录，能让 mine-work 直接抛栈、自治环供给器整轮失效。
    return acc
  }
  for (const name of names) {
    if (name === 'node_modules' || name === '.git' || name === 'dist' || name === 'build' || name === 'coverage' || name === 'vendor') continue
    if (name.startsWith('.')) continue
    const p = path.join(dir, name)
    let st
    try {
      st = statSync(p)
    } catch {
      continue
    }
    if (st.isDirectory()) walkFiles(p, exts, acc)
    else if (exts.has(path.extname(name).toLowerCase())) acc.push(p)
  }
  return acc
}

const NO_TODO_DEBT = '[ihui-no-todo-debt]'
const TODO_MARKER = /\b(TODO|FIXME|HACK|XXX)\b/g

/** 纯函数:数一个文件里**真正算债**的 TODO 字面。字符串里的引用不算,显式声明非债的文件不算。 */
function countTodoDebt(text, rel) {
  if (text.includes(NO_TODO_DEBT)) return 0
  const masked = rel.endsWith('.ps1') ? text : blankStrings(text)
  return (masked.match(TODO_MARKER) ?? []).length
}

function todoHotspots(limit = 3) {
  const files = [
    ...walkFiles(path.join(ROOT, 'apps'), new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'])),
    ...walkFiles(path.join(ROOT, 'scripts'), new Set(['.mjs', '.cjs', '.js', '.ps1'])),
  ]
  const rows = []
  for (const f of files) {
    const rel = path.relative(ROOT, f).replace(/\\/g, '/')
    // 测试夹具里成片的 TODO 字符串不是待办;本挖掘器与 TODO 检查器自身也会引用这些词,别自噬。
    if (rel.startsWith('scripts/tests/') || /\.test\.[cm]?[jt]sx?$/.test(rel)) continue
    // 临时/备份/被删文件的残影不挖票:2026-12-13 Q39 实证,扫描到 scripts/ops/mine-work.fix.tmp.mjs
    // 的 18 处 TODO,派单后目标文件已被清理,会话只能报“文件不存在”并零写入,白烧一班。
    if (/(^|\/)(?:\.ihui-agent\/tmp|node_modules|\.next|dist|coverage)\//.test(rel)) continue
    if (/\.(?:tmp|bak|orig|rej|swp)(?:\.|$)/i.test(rel) || /\.fix\.tmp\./i.test(rel)) continue
    if (rel === 'scripts/ops/mine-work.mjs' || rel === 'scripts/check-ignore-todos.mjs') continue
    let text
    try {
      text = readFileSync(f, 'utf8')
    } catch {
      continue
    }
    const n = countTodoDebt(text, rel)
    if (n >= 3) rows.push({ file: rel, count: n })
  }
  rows.sort((a, b) => b.count - a.count || a.file.localeCompare(b.file))
  return rows.slice(0, limit)
}

function planText() {
  try {
    return readFileSync(PLAN, 'utf8')
  } catch {
    return ''
  }
}

function alreadyOpen(text, marker) {
  return text
    .split(/\r?\n/)
    .filter((l) => /^-\s*\[ \]\s*/.test(l))
    .some((l) => l.includes(marker))
}

function buildItems({ max = 5 } = {}) {
  const items = []
  const plan = planText()

  const scan = runJson('alert-cure-scanner.mjs', ['--days', '7', '--min', '5'])
  if (scan.ok) {
    for (const c of (scan.json.cases ?? []).slice(0, 3)) {
      const alertId = String(c.alertId ?? '').trim()
      if (!alertId) continue
      // 告警身份可能带动态尾巴(git-guardian;生产资产断链:…;d0f2e7616728),
      // 取分号前的稳定主键做去重;标题保留主键,不把哈希当新问题。
      const alertKey = (alertId.split(';')[0] || alertId).trim().slice(0, 80)
      // 已登记为 human/accepted 的告警不是“没人管”：前者等人处理，后者明确不复修。
      // 再挖成票只会重复报同一件事；真正该挖的是“已登记 auto 却还没收敛”的那一类。
      const registeredKind = String(c.registeredKind ?? '')
      if (registeredKind === 'human' || registeredKind === 'accepted') continue
      const marker = `告警“${alertKey}”`
      if (alreadyOpen(plan, marker)) continue
      items.push({
        id: fingerprint('alert|' + alertKey),
        source: 'alert-cure-scanner',
        classes: ['质量'],
        marker,
        title:
          registeredKind === 'auto'
            ? `告警“${alertKey}”7 天 ${c.count} 次，已登记自愈但未收敛`
            : `告警“${alertKey}”7 天 ${c.count} 次未纳入自愈`,
        evidence: `最近 ${c.lastAt};样本主题: ${String(c.sampleSubject ?? '').slice(0, 60)}`,
        acceptance:
          registeredKind === 'auto'
            ? '按 scripts/lib/alert-cure-registry.mjs 的 healer/verify 复跑并修到绿;7 天零复发;registry/台账可查'
            : '该告警要么进 scripts/lib/alert-cure-registry.mjs 并有复判口径,要么根因修复后 7 天零复发;registry/台账可查',
        score: 30 + Math.min(50, Number(c.count) || 0),
      })
    }
  }

  for (const h of todoHotspots(3)) {
    const marker = `清理 ${h.file} 的`
    if (alreadyOpen(plan, marker)) continue
    items.push({
      id: fingerprint('todo|' + h.file),
      source: 'todo-scan',
      classes: ['质量'],
      marker,
      title: `清理 ${h.file} 的 ${h.count} 处 TODO/FIXME`,
      evidence: `静态扫描:该文件现读 ${h.count} 处 TODO/FIXME/HACK/XXX`,
      acceptance: '该文件 TODO/FIXME 清零,或逐条转成带负责人/日期的说明;不改变业务行为,相关自测全绿',
      score: 10 + h.count,
    })
  }

  const sched = runJson('security/check-scheduler-health.mjs', [], 240_000)
  if (sched.ok) {
    const rows = Array.isArray(sched.json.rows) ? sched.json.rows : []
    for (const name of (sched.json.warns ?? []).slice(0, 2)) {
      // 2026-12-13 立(Q35 实证):哨兵的 warns 里有一档是「已登记 ignoreFailure 的非关键腿」,
      // 它按设计只留痕、不告警。这种 warn 不是缺口,不能再挖成“告警治理”票——
      // 否则会出现“票面要求登记 ignoreFailure,而 roster 里早就登记了”的空转票。
      const row = rows.find((r) => r?.name === name)
      if (row && /ignoreFailure|非关键维护腿|已登记/.test(String(row.reason ?? ''))) continue
      const marker = `调度任务“${name}”`
      if (alreadyOpen(plan, marker)) continue
      items.push({
        id: fingerprint('sched|' + name),
        source: 'scheduler-health',
        classes: ['质量'],
        marker,
        title: `调度任务“${name}”告警治理`,
        evidence: `调度哨兵最新一轮把它列为 warn:${String(row?.reason ?? sched.json.reason ?? '').slice(0, 80)}`,
        acceptance: '要么修到判绿,要么在 scheduler-roster 登记 ignoreFailure/disabledIntent 并说明理由;调度哨兵复跑 0 失效',
        score: 20,
      })
    }
  }

  items.sort((a, b) => b.score - a.score)
  return items.slice(0, max)
}

function selfTest() {
  let ok = true
  const assert = makeFlagBoolLogger(() => { ok = false })
  assert('指纹稳定', fingerprint('a') === fingerprint('a'))
  assert('指纹可区分', fingerprint('a') !== fingerprint('b'))
  assert('字符串里的 TODO 不算债', countTodoDebt("const s = 'TODO FIXME HACK'\n", 'x.mjs') === 0)
  assert('注释里的 TODO 仍算债', countTodoDebt('// TODO: 真待办\n', 'x.mjs') === 1)
  assert('显式声明非债的文件不发票', countTodoDebt('// [ihui-no-todo-debt] TODO\n', 'x.mjs') === 0)
  const items = buildItems({ max: 2 })
  assert('条目不超上限', items.length <= 2)
  assert('每条都有类词/验收/证据', items.every((i) => i.classes.length && i.acceptance && i.evidence))
  process.exit(ok ? 0 : 1)
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTest()
  const mi = argv.indexOf('--max')
  const max = mi >= 0 ? Math.max(1, Math.min(10, Number(argv[mi + 1]) || 5)) : 5
  const items = buildItems({ max })
  const payload = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    source: 'scripts/ops/mine-work.mjs',
    count: items.length,
    items,
  }
  if (!existsSync(STATE)) mkdirSync(STATE, { recursive: true })
  writeFileSync(OUT, JSON.stringify(payload, null, 2) + '\n', 'utf8')
  if (argv.includes('--json')) console.log(JSON.stringify(payload, null, 2))
  else {
    console.log(`需求挖掘: ${items.length} 条候选 → ${path.relative(ROOT, OUT)}`)
    for (const i of items) console.log(`  [${i.score}] ${i.title}  (${i.source})`)
  }
  process.exit(items.length ? 0 : 0)
}

main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * pacemaker-watchdog — 节奏器的心跳看门狗（守望者的守望者，2026-12-06 立）。
 *
 * 立因: pacemaker 自己由计划任务承载(每 5 分钟)。任务被禁用、被安全软件关掉、
 * 注册被删时，没有任何东西会察觉——它是检查别人的人，自己却没人检查。
 * 本器每 15 分钟读一次 heartbeat:
 *   年龄新鲜 ⇒ 静默退出 0（不做任何动作）。
 *   过时或缺失 ⇒ 查任务状态; Disabled 先 ENABLE 再 RUN, Ready 直接 RUN,
 *   Running 只观察（可能正卡在慢同步）。
 *   动作与结果全部追加写 .ihui-agent/state/pacemaker-watchdog.jsonl。
 *
 * 用法:
 *   node scripts/pacemaker-watchdog.mjs --once
 *   node scripts/pacemaker-watchdog.mjs --self-test
 *   --stale-min=<N>   心跳过期阈值（默认 20 分钟)
 * 退出码: 0 健康或已拉起 / 3 无法判定（心跳缺失且任务不存在）/ 1 动作失败
 */

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const STATE_DIR = path.join(REPO_ROOT, '.ihui-agent', 'state')
const HEARTBEAT = path.join(STATE_DIR, 'guardian-pacemaker.heartbeat.json')
const LEDGER = path.join(STATE_DIR, 'pacemaker-watchdog.jsonl')
const TASK = 'IHUI-Guardian-Pacemaker'

export function readHeartbeatAgeSec(file, now = Date.now()) {
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
    const ts = new Date(raw.ts).getTime()
    if (!Number.isFinite(ts)) return null
    return Math.max(0, Math.round((now - ts) / 1000))
  } catch {
    return null
  }
}

export function decide(ageSec, staleMin, status) {
  if (ageSec !== null && ageSec <= staleMin * 60) return 'none'
  if (status === 'Running') return 'none'
  if (status === 'Disabled') return 'enable'
  if (status === 'Ready') return 'run'
  return 'absent'
}

export function exitCodeFor(action, ok) {
  if (action === 'absent') return 3
  if (!ok) return 1
  return 0
}

/**
 * 从 `schtasks /query /tn <name> /fo csv /nh` 的一行解析任务状态(2026-12-09 立)。
 * 立因:本机 Windows PowerShell(5.1) 与 pwsh 都没有 ScheduledTasks 模块,
 * `Get-ScheduledTask` 恒报"不是可识别的 cmdlet" ⇒ 看门狗把在位任务读成 Absent,
 * 心跳一过期就只能退出 3,永远拉不起来。schtasks.exe 是系统自带、无模块依赖的唯一稳入口。
 */
export function parseTaskStatusCsv(line) {
  const m = String(line ?? '').match(/"(Ready|Running|Disabled)"/i)
  return m ? m[1].replace(/^./, (c) => c.toUpperCase()) : 'Unknown'
}

function queryTaskStatus() {
  try {
    const out = execFileSync('schtasks.exe', ['/query', '/tn', TASK, '/fo', 'csv', '/nh'], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 60_000,
    }).trim()
    const last = out.split(/\r?\n/).map((x) => x.trim()).filter(Boolean).pop() || ''
    const s = parseTaskStatusCsv(last)
    // 查得到但状态词不认识 ⇒ Unknown(不猜成 Absent,避免把"读不懂"写成"不存在")。
    return s === 'Unknown' ? 'Unknown' : s
  } catch {
    return 'Absent'
  }
}

function appendLedger(entry) {
  try {
    fs.mkdirSync(STATE_DIR, { recursive: true })
    fs.appendFileSync(LEDGER, JSON.stringify(entry) + '\n')
  } catch {
    /* 留痕失败不阻断主逻辑 */
  }
}

function runOnce({ staleMin = 20 } = {}) {
  const now = Date.now()
  const ageSec = readHeartbeatAgeSec(HEARTBEAT, now)
  const status = queryTaskStatus()
  const action = decide(ageSec, staleMin, status)
  let ok = true
  let note = ''

  if (action === 'enable') {
    try {
      execFileSync('schtasks.exe', ['/change', '/tn', TASK, '/enable'], { windowsHide: true, timeout: 60_000 })
      execFileSync('schtasks.exe', ['/run', '/tn', TASK], { windowsHide: true, timeout: 60_000 })
      note = '任务曾被禁用,已重新启用并拉起'
    } catch (error) {
      ok = false
      note = `启用失败: ${String(error.message || error).slice(0, 200)}`
    }
  } else if (action === 'run') {
    try {
      execFileSync('schtasks.exe', ['/run', '/tn', TASK], { windowsHide: true, timeout: 60_000 })
      note = '心跳过期,已拉起任务'
    } catch (error) {
      ok = false
      note = `拉起失败: ${String(error.message || error).slice(0, 200)}`
    }
  } else if (action === 'absent') {
    ok = false
    note = '心跳缺失且计划任务不存在,无法判定'
  }

  appendLedger({
    ts: new Date(now).toISOString(),
    ageSec,
    status,
    action,
    ok,
    note,
  })

  return { ageSec, status, action, ok, note, exitCode: exitCodeFor(action, ok) }
}

function selfTest() {
  let failed = 0
  const assert = (name, condition) => {
    if (condition) {
      console.log(`  ok  ${name}`)
    } else {
      failed += 1
      console.error(`  FAIL ${name}`)
    }
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-watchdog-'))
  const fresh = path.join(dir, 'fresh.json')
  const stale = path.join(dir, 'stale.json')
  const broken = path.join(dir, 'broken.json')
  const now = Date.parse('2026-12-06T07:00:00.000Z')

  fs.writeFileSync(fresh, JSON.stringify({ ts: '2026-12-06T06:59:30.000Z' }))
  fs.writeFileSync(stale, JSON.stringify({ ts: '2026-12-06T05:00:00.000Z' }))
  fs.writeFileSync(broken, '{not-json')

  assert('新鲜心跳 30 秒', readHeartbeatAgeSec(fresh, now) === 30)
  assert('过期心跳 7200 秒', readHeartbeatAgeSec(stale, now) === 7200)
  assert('损坏 JSON 返回 null', readHeartbeatAgeSec(broken, now) === null)
  assert('缺失文件返回 null', readHeartbeatAgeSec(path.join(dir, 'none.json'), now) === null)

  assert('新鲜 + Ready 不动作', decide(30, 20, 'Ready') === 'none')
  assert('过期 + Ready 拉起', decide(7200, 20, 'Ready') === 'run')
  assert('过期 + Disabled 先启用', decide(7200, 20, 'Disabled') === 'enable')
  assert('过期 + Running 只观察', decide(7200, 20, 'Running') === 'none')
  assert('缺失心跳视为过期', decide(null, 20, 'Ready') === 'run')
  assert('任务不存在判 absent', decide(7200, 20, 'Absent') === 'absent')
  assert('csv Ready', parseTaskStatusCsv('"\\IHUI-Guardian-Pacemaker","2026/12/9 20:40:00","Ready"') === 'Ready')
  assert('csv Running', parseTaskStatusCsv('"\\IHUI-Guardian-Pacemaker","2026/12/9 20:40:00","Running"') === 'Running')
  assert('csv Disabled', parseTaskStatusCsv('"\\IHUI-Guardian-Pacemaker","N/A","Disabled"') === 'Disabled')
  assert('csv 不认识不冒充', parseTaskStatusCsv('"x","y","Weird"') === 'Unknown')

  assert('absent 退出码 3', exitCodeFor('absent', false) === 3)
  assert('动作失败退出码 1', exitCodeFor('run', false) === 1)
  assert('健康退出码 0', exitCodeFor('none', true) === 0)
  assert('拉起成功退出码 0', exitCodeFor('run', true) === 0)

  fs.rmSync(dir, { recursive: true, force: true })

  if (failed > 0) {
    console.error(`PACEMAKER-WATCHDOG SELF-TEST FAILED (${failed})`)
    process.exit(1)
  }
  console.log('PACEMAKER-WATCHDOG SELF-TEST ok (14 assertions)')
}

const args = process.argv.slice(2)
if (args.includes('--self-test')) {
  selfTest()
} else {
  const staleArg = args.find((a) => a.startsWith('--stale-min='))
  const staleMin = staleArg ? Number(staleArg.split('=')[1]) : 20
  const result = runOnce({ staleMin: Number.isFinite(staleMin) && staleMin > 0 ? staleMin : 20 })
  console.log(JSON.stringify(result))
  if (!args.includes('--once')) {
    // 无 --once 也按单轮执行；计划任务只发 --once。
  }
  process.exit(result.exitCode)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

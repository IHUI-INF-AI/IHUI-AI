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
import { resolvePowerShell } from './lib/pwsh-bin.mjs'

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
 * 计划任务状态码 → 语义(2026-12-09 二修)。
 * 一修用 schtasks CSV,实测 Node 按 UTF-8 解 GBK 控制台输出 ⇒ 状态词被打成"����",
 * 正则恒不中(本机实测 status 读成 Unknown)。Task Scheduler COM 的 State 是**整数枚举**,
 * 与语言/代码页/模块安装都无关:0 Unknown / 1 Disabled / 2 Queued / 3 Ready / 4 Running。
 * 本机没有 ScheduledTasks 模块是事实,但 COM 在 Windows PowerShell 5.1 与 pwsh 都可用。
 */
export const TASK_STATE_MAP = {
  0: 'Unknown',
  1: 'Disabled',
  2: 'Queued',
  3: 'Ready',
  4: 'Running',
}

export function mapTaskStateCode(code) {
  return TASK_STATE_MAP[Number(code)] ?? 'Unknown'
}

function queryTaskStatus() {
  try {
    const out = execFileSync(
      resolvePowerShell(),
      [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-Command',
        `$s=New-Object -ComObject Schedule.Service; $s.Connect(); $s.GetFolder("\\").GetTask("${TASK}").State`,
      ],
      { encoding: 'utf8', windowsHide: true, timeout: 60_000 },
    ).trim()
    const code = out.split(/\r?\n/).pop()
    // 读不到整数 ⇒ Unknown(不猜 Absent,避免把"读不懂"写成"不存在")。
    if (!/^\d+$/.test(String(code))) return 'Unknown'
    return mapTaskStateCode(code)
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
  assert('COM 3=Ready', mapTaskStateCode(3) === 'Ready')
  assert('COM 4=Running', mapTaskStateCode(4) === 'Running')
  assert('COM 1=Disabled', mapTaskStateCode(1) === 'Disabled')
  assert('COM 0=Unknown', mapTaskStateCode(0) === 'Unknown')
  assert('COM 未知码不冒充', mapTaskStateCode(99) === 'Unknown')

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

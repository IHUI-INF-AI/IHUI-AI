#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * guardian-pacemaker.mjs — 守护者起搏器（独立于被守护进程）
 *
 * 每轮做三件事：
 *   1. 看 `IHUI-GIT-GUARD` 服务是否在跑；不在就拉起。
 *   2. 看 `git-guardian.log` 心跳；服务在跑但日志静默超过 `--stale-min`（默认 10 分钟）
 *      就重启服务（先 stop 再 start），并记冷却，避免重启风暴。
 *   3. 调 `mainline-sync.mjs --once`，把本地/origin/gitee 拉成逐 sha 一致。
 *
 * 双承载（外部安装）：
 *   - Windows 服务 `IHUI-GUARD-PACEMAKER`：`node scripts/guardian-pacemaker.mjs --loop`
 *   - 计划任务 `IHUI-Guardian-Pacemaker`：每 5 分钟 `node scripts/guardian-pacemaker.mjs --once`
 * 两者都靠 mainline-sync/自己的锁互斥，谁死了另一个还在。
 *
 * 用法：
 *   node scripts/guardian-pacemaker.mjs --once
 *   node scripts/guardian-pacemaker.mjs --loop [--interval=60] [--stale-min=10]
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..')
const STATE_DIR = join(REPO, '.ihui-agent', 'state')
const LOG = join(STATE_DIR, 'git-guardian.log')
/**
 * 真心跳面(2026-12-04 修正):守护者的活证是 `git-guardian.lock` 的 mtime,
 * 由 `heartbeatGuardianLock` 每轮续写;`git-guardian.log` 只在**有动作**时落行,
 * 安静夜里可以几十分钟零行。拿日志当心跳会把健康且空闲的守护者每 10 分钟杀一次
 * (实测 16:59 后日志静默 454s 而锁 mtime 01:09:01 仍在续)。
 * 锁缺失才退回日志 mtime;两者都没有 ⇒ null(未判定,不重启)。
 */
const LOCK = join(STATE_DIR, 'git-guardian.lock')
const HEARTBEAT = join(STATE_DIR, 'guardian-pacemaker.heartbeat.json')
const LEDGER = join(STATE_DIR, 'guardian-pacemaker.jsonl')
const SERVICE = 'IHUI-GIT-GUARD'
const SYNC = join(HERE, 'mainline-sync.mjs')
const SYNC_HB = join(STATE_DIR, 'mainline-sync.heartbeat.json')
mkdirSync(STATE_DIR, { recursive: true })

function run(cmd, args, timeout = 120_000) {
  return spawnSync(cmd, args, { cwd: REPO, encoding: 'utf8', windowsHide: true, timeout, maxBuffer: 20 * 1024 * 1024 })
}
const out = (r) => ((r.stdout ?? '') + '\n' + (r.stderr ?? '')).toString().trim()

function serviceState() {
  const r = run('sc.exe', ['query', SERVICE])
  return { ...parseServiceState(r.status, out(r)), raw: out(r) }
}

function startService() {
  const r = run('sc.exe', ['start', SERVICE], 60_000)
  return { ok: r.status === 0 || /already/i.test(out(r)), detail: out(r).slice(-300) }
}

function stopService() {
  const r = run('sc.exe', ['stop', SERVICE], 60_000)
  return { ok: r.status === 0 || /not started/i.test(out(r)), detail: out(r).slice(-300) }
}

/**
 * 心跳档名（降级链单源）：锁在 ⇒ 锁；锁缺 ⇒ 日志；都没有 ⇒ null（未判定，不重启）。
 * 自检用：pickHeartbeatFile(true/false, true/false)。
 */
function pickHeartbeatFile(hasLock, hasLog, lockPath = LOCK, logPath = LOG) {
  if (hasLock) return lockPath
  if (hasLog) return logPath
  return null
}

/**
 * sc.exe 输出解析（纯函数，自检可喂样例）：退出码非 0 ⇒ missing；
 * 认中英文 STATE/状态 行；解析不出 ⇒ unknown(-1)（未判定，不据此重启）。
 */
function parseServiceState(status, text) {
  const t = String(text ?? '')
  if (status !== 0) return { state: 'missing', code: -1 }
  const m = t.match(/(?:STATE|状态)\s*:\s*(\d+)/i)
  const code = m ? Number(m[1]) : -1
  const map = { 1: 'stopped', 2: 'start-pending', 3: 'stop-pending', 4: 'running', 5: 'continue-pending', 6: 'pause-pending', 7: 'paused' }
  return { state: map[code] ?? `unknown(${code})`, code }
}

/**
 * 重启决策（纯函数）：只有「服务在跑 ∧ 心跳年龄超阈 ∧ 冷却已过」三件同时成立才重启。
 * 心跳 null（未判定）一律不重启 —— 这是 2026-12-04 修正的核心语义，不能回退。
 */
function restartDecision({ service, ageSec, staleMin, lastRestartAt, nowMs = Date.now() }) {
  const staleSec = staleMin * 60
  const lastRestart = lastRestartAt ? Date.parse(lastRestartAt) : 0
  const cooldownOk = nowMs - lastRestart > 5 * 60 * 1000
  if (service !== 'running') return { restart: false, cooldownOk, why: 'service-not-running' }
  if (ageSec === null || ageSec === undefined) return { restart: false, cooldownOk, why: 'heartbeat-unknown' }
  if (!(ageSec > staleSec)) return { restart: false, cooldownOk, why: 'heartbeat-fresh' }
  if (!cooldownOk) return { restart: false, cooldownOk, why: 'cooldown' }
  return { restart: true, cooldownOk, why: 'stale' }
}

function logAgeSec(files = { lock: LOCK, log: LOG }) {
  const f = pickHeartbeatFile(existsSync(files.lock), existsSync(files.log), files.lock, files.log)
  if (!f) return null
  return Math.round((Date.now() - statSync(f).mtimeMs) / 1000)
}

function runSync() {
  if (!existsSync(SYNC)) return { ok: false, why: 'mainline-sync.mjs missing' }
  const r = run(process.execPath, [SYNC, '--once'], 300_000)
  let hb = null
  try {
    hb = JSON.parse(readFileSync(SYNC_HB, 'utf8'))
  } catch {
    /* 无心跳按失败 */
  }
  const good = ['in-sync', 'remote-synced-local-lag'].includes(hb?.status)
  return { ok: r.status === 0 && good, rc: r.status, status: hb?.status, tail: out(r).slice(-900) }
}

function readPrev() {
  try {
    return JSON.parse(readFileSync(HEARTBEAT, 'utf8'))
  } catch {
    return {}
  }
}

function tick(staleMin, doSync) {
  const prev = readPrev()
  const actions = []
  let svc = serviceState()
  if (svc.state === 'stopped' || svc.state === 'missing') {
    const s = startService()
    actions.push({ action: 'start-service', ok: s.ok, detail: s.detail })
    svc = serviceState()
  }

  const age = logAgeSec()
  const decision = restartDecision({ service: svc.state, ageSec: age, staleMin, lastRestartAt: prev.lastRestartAt })

  let lastRestartAt = prev.lastRestartAt || null
  if (decision.restart) {
    const st = stopService()
    actions.push({ action: 'restart-stop', ok: st.ok, detail: st.detail })
    const started = startService()
    actions.push({ action: 'restart-start', ok: started.ok, detail: started.detail })
    lastRestartAt = new Date().toISOString()
  }

  let sync = null
  if (doSync) sync = runSync()

  const after = serviceState()
  const payload = {
    ts: new Date().toISOString(),
    pid: process.pid,
    service: after.state,
    guardianLogAgeSec: logAgeSec(),
    staleMin,
    actions,
    lastRestartAt,
    sync,
  }
  writeFileSync(HEARTBEAT, JSON.stringify(payload, null, 2))
  appendFileSync(LEDGER, JSON.stringify(payload) + '\n')
  return payload
}

/**
 * --self-test：不联网、不碰服务、不写生产台账。覆盖正常/拒绝/幂等三类。
 * 拒绝臂钉住 2026-12-04 修正的核心语义：心跳未判定(null) 一律不重启。
 */
function selfTest() {
  const rows = []
  const assert = (cond, msg) => {
    if (!cond) throw new Error(msg)
  }
  const t = (name, fn) => {
    const t0 = Date.now()
    try {
      fn()
      rows.push({ name, ok: true, ms: Date.now() - t0 })
    } catch (e) {
      rows.push({ name, ok: false, ms: Date.now() - t0, why: e?.message ?? String(e) })
    }
  }

  t('正常/心跳降级链 锁→日志→null', () => {
    assert(pickHeartbeatFile(true, true) === LOCK, '锁在应取锁')
    assert(pickHeartbeatFile(false, true) === LOG, '锁缺应退日志')
    assert(pickHeartbeatFile(false, false) === null, '都无应为 null')
  })

  t('拒绝/sc 状态解析 中英文与坏档', () => {
    assert(parseServiceState(1, '').state === 'missing', '非零退出码应判 missing')
    assert(parseServiceState(0, 'STATE : 4').state === 'running', '英文 running 解析失败')
    assert(parseServiceState(0, '        状态              : 1').state === 'stopped', '中文 stopped 解析失败')
    assert(parseServiceState(0, '没有任何状态行').state === 'unknown(-1)', '解析不出应判 unknown(-1)')
  })

  t('拒绝/心跳未判定(null)绝不重启', () => {
    const d = restartDecision({ service: 'running', ageSec: null, staleMin: 10, lastRestartAt: null })
    assert(d.restart === false && d.why === 'heartbeat-unknown', `null 心跳应拒重启: ${JSON.stringify(d)}`)
  })

  t('拒绝/新鲜心跳与冷却期内都不重启', () => {
    const fresh = restartDecision({ service: 'running', ageSec: 100, staleMin: 10, lastRestartAt: null })
    assert(fresh.restart === false && fresh.why === 'heartbeat-fresh', '新鲜心跳不应重启')
    const now = Date.now()
    const cooling = restartDecision({ service: 'running', ageSec: 9999, staleMin: 10, lastRestartAt: new Date(now - 60_000).toISOString(), nowMs: now })
    assert(cooling.restart === false && cooling.why === 'cooldown', '冷却期内不应重启')
  })

  t('正常/超阈且冷却已过才重启', () => {
    const now = Date.now()
    const d = restartDecision({ service: 'running', ageSec: 601, staleMin: 10, lastRestartAt: new Date(now - 10 * 60_000).toISOString(), nowMs: now })
    assert(d.restart === true && d.why === 'stale', `应重启: ${JSON.stringify(d)}`)
    const notRunning = restartDecision({ service: 'stopped', ageSec: 99999, staleMin: 10, lastRestartAt: null, nowMs: now })
    assert(notRunning.restart === false, '服务未跑时重启由 start-service 负责，不应走 restart 臂')
  })

  t('幂等/同一输入两次决策逐字段同形', () => {
    const input = { service: 'running', ageSec: 700, staleMin: 10, lastRestartAt: null, nowMs: 1_700_000_000_000 }
    const a = JSON.stringify(restartDecision(input))
    const b = JSON.stringify(restartDecision(input))
    assert(a === b, `两次决策应同形: ${a} vs ${b}`)
  })

  t('正常/文件年龄读数 缺失为 null、存在为非负', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'ihui-pacemaker-'))
    try {
      const lock = join(tmp, 'a.lock')
      const log = join(tmp, 'a.log')
      assert(logAgeSec({ lock, log }) === null, '都不存在应 null')
      writeFileSync(log, 'x')
      const v = logAgeSec({ lock, log })
      assert(Number.isFinite(v) && v >= 0, `日志在时应返回非负秒数: ${v}`)
      writeFileSync(lock, '{}')
      const v2 = logAgeSec({ lock, log })
      assert(Number.isFinite(v2) && v2 >= 0, `锁在时应返回非负秒数: ${v2}`)
    } finally {
      try {
        rmSync(tmp, { recursive: true, force: true })
      } catch {
        /* 清理失败不影响读数 */
      }
    }
  })

  for (const r of rows) console.log(`${r.ok ? '✅' : '❌'} ${r.name}${r.why ? ` —— ${r.why}` : ''} (${r.ms}ms)`)
  const bad = rows.filter((r) => !r.ok)
  console.log(`SELF-TEST ${bad.length === 0 ? 'ok' : 'bad'} pass=${rows.length - bad.length} fail=${bad.length} total=${rows.length}`)
  return bad.length === 0 ? 0 : 1
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) process.exit(selfTest())
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log('用法: node scripts/guardian-pacemaker.mjs [--once] | --loop [--interval=60] [--stale-min=10] [--sync-every=5] [--no-sync] | --self-test')
    process.exit(0)
  }
  const loop = argv.includes('--loop')
  const interval = Math.max(20, Number(argv.find((a) => a.startsWith('--interval='))?.split('=')[1] ?? 60) || 60)
  const staleMin = Math.max(3, Number(argv.find((a) => a.startsWith('--stale-min='))?.split('=')[1] ?? 10) || 10)
  const syncEvery = Math.max(1, Number(argv.find((a) => a.startsWith('--sync-every='))?.split('=')[1] ?? 5) || 5)
  const syncEnabled = !argv.includes('--no-sync')

  if (!loop) {
    const p = tick(staleMin, syncEnabled)
    console.log(JSON.stringify(p, null, 2))
    process.exit(p.service === 'running' ? 0 : 1)
  }

  let stopping = false
  process.on('SIGINT', () => (stopping = true))
  process.on('SIGTERM', () => (stopping = true))
  let n = 0
  const next = () => {
    if (stopping) process.exit(0)
    try {
      const p = tick(staleMin, n % syncEvery === 0)
      console.log(`[pacemaker] ${p.ts} service=${p.service} logAge=${p.guardianLogAgeSec}s sync=${p.sync?.ok}`)
    } catch (e) {
      console.error('[pacemaker] cycle error', e && e.stack ? e.stack : e)
    }
    n++
    setTimeout(next, interval * 1000)
  }
  next()
}

const DIRECT_RUN = (() => {
  const a = process.argv[1]
  if (!a) return false
  try {
    return resolve(a).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()
  } catch {
    return false
  }
})()

if (DIRECT_RUN) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

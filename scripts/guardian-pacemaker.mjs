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
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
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
  const text = out(r)
  if (r.status !== 0) return { state: 'missing', raw: text }
  const m = text.match(/(?:STATE|状态)\s*:\s*(\d+)/i)
  const code = m ? Number(m[1]) : -1
  const map = { 1: 'stopped', 2: 'start-pending', 3: 'stop-pending', 4: 'running', 5: 'continue-pending', 6: 'pause-pending', 7: 'paused' }
  return { state: map[code] ?? `unknown(${code})`, raw: text }
}

function startService() {
  const r = run('sc.exe', ['start', SERVICE], 60_000)
  return { ok: r.status === 0 || /already/i.test(out(r)), detail: out(r).slice(-300) }
}

function stopService() {
  const r = run('sc.exe', ['stop', SERVICE], 60_000)
  return { ok: r.status === 0 || /not started/i.test(out(r)), detail: out(r).slice(-300) }
}

function logAgeSec() {
  const f = existsSync(LOCK) ? LOCK : LOG
  if (!existsSync(f)) return null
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
  const staleSec = staleMin * 60
  const lastRestart = prev.lastRestartAt ? Date.parse(prev.lastRestartAt) : 0
  const cooldownOk = Date.now() - lastRestart > 5 * 60 * 1000

  let lastRestartAt = prev.lastRestartAt || null
  if (svc.state === 'running' && age !== null && age > staleSec && cooldownOk) {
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

function main() {
  const argv = process.argv.slice(2)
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

main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

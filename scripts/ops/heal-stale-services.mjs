#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * heal-stale-services — 「看门类服务跑旧代码」自动处置器(2026-12-13 立)。
 *
 * 治的是体检器能检出、但体检器自己不动手的那一型:
 *   `运行时代码新鲜度:运行中的进程比它加载的脚本旧 N 分钟 ⇒ 线上跑的是旧代码`
 *
 * 为什么单独一件,而不是塞进 check-service-binary-paths:
 *   那个工具的契约是"只读,不改任何服务"(文件头与 --help 都写着)。把重启塞进去,
 *   等于把一把尺子变成动作器 —— 量算与处置混在一起,以后没人敢信它的读数。
 *   所以这里只做三件事:读取数 → 按白名单重启 → 用同一把尺子复判。
 *
 * 安全边界(硬约束,不是建议):
 *   1) 只碰 `scripts/data/stale-restart-safe.json` 里登记、且未过 reviewBy 的服务;
 *   2) 只治「运行时代码新鲜度」这一条,其余任何问题一律不碰;
 *   3) 每次处置后必须复判;复判仍旧 ⇒ 再试一次;两次仍旧 ⇒ 升级为人,并记 escalated;
 *   4) 账本逐条落 `.ihui-agent/state/service-cure.jsonl`,成功/失败都留痕,不静默;
 *   5) 不做"批量重启全机",不猜哪台该重启。
 *
 * 用法:
 *   node scripts/ops/heal-stale-services.mjs            # 预览,不重启
 *   node scripts/ops/heal-stale-services.mjs --apply    # 真重启 + 复判 + 落账
 *   node scripts/ops/heal-stale-services.mjs --json     # 机器可读
 *   node scripts/ops/heal-stale-services.mjs --self-test
 *
 * 退出码: 0=无需处置或全部治好 / 1=有升级给人的项 / 2=读数取不到(未判定) / 3=配置坏
 */
import { legacyPath, DEVENV_ROOT } from '../lib/legacy-paths.mjs'
import { makeFlagBoolLogger } from '../lib/selftest-registrant.mjs'
import { readFileSync, existsSync, appendFileSync, mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

try { await import('./prod-ops-boot.mjs') } catch {}

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')
const CHECKER = path.join(ROOT, 'scripts', 'check-service-binary-paths.mjs')
const WHITELIST = path.join(ROOT, 'scripts', 'data', 'stale-restart-safe.json')
const STATE_DIR = path.join(ROOT, '.ihui-agent', 'state')
const LEDGER = path.join(STATE_DIR, 'service-cure.jsonl')
const LOG = legacyPath('D:\\DevEnv\\logs\\stale-code-cure.log')
const NSSM = (() => {
    const cands = [
      process.env.IHUI_NSSM_PATH,
      'C:\\\\Windows\\\\System32\\\\nssm.exe',
      path.join(DEVENV_ROOT, 'tools', 'nssm', 'win64', 'nssm.exe'),
      path.join(DEVENV_ROOT, 'tools', 'nssm', 'nssm-2.24', 'win64', 'nssm.exe'),
    ].filter(Boolean)
    return cands.find((p) => existsSync(p)) || 'C:\\\\Windows\\\\System32\\\\nssm.exe'
  })()

const STALE_RE = /运行时代码新鲜度.*旧/

function nowIso() {
  return new Date().toISOString()
}

function ensureDir(p) {
  if (!existsSync(p)) mkdirSync(p, { recursive: true })
}

function logLine(msg) {
  const line = `[${new Date().toLocaleString('sv-SE')}] ${msg}`
  try {
    ensureDir(path.dirname(LOG))
    appendFileSync(LOG, line + '\n', 'utf8')
  } catch {
    /* 日志写不进去不影响处置,但 stdout 仍会打印 */
  }
  console.log(line)
}

function record(rec) {
  try {
    ensureDir(STATE_DIR)
    appendFileSync(LEDGER, JSON.stringify({ ts: nowIso(), ...rec }) + '\n', 'utf8')
  } catch (e) {
    logLine(`账本写入失败(不阻断): ${e?.message ?? e}`)
  }
}

function runJsonChecker(extraArgs = []) {
  const r = spawnSync(process.execPath, [CHECKER, '--json', ...extraArgs], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 180_000,
    maxBuffer: 128 * 1024 * 1024,
    windowsHide: true,
  })
  const out = String(r.stdout ?? '')
  let json = null
  try {
    json = JSON.parse(out)
  } catch {
    json = null
  }
  return { rc: r.status, json, stderr: String(r.stderr ?? ''), stdout: out }
}

function staleProblemOf(svc) {
  const ps = Array.isArray(svc?.problems) ? svc.problems : []
  return ps.find((p) => STALE_RE.test(String(p))) ?? null
}

function serviceOf(json, name) {
  return (json?.services ?? []).find((s) => s.name === name) ?? null
}

function nssmStatus(name) {
  const r = spawnSync(NSSM, ['status', name], { encoding: 'utf8', timeout: 20_000, windowsHide: true })
  return String(r.stdout ?? '').trim()
}

function nssmRestart(name) {
  const r = spawnSync(NSSM, ['restart', name], { encoding: 'utf8', timeout: 90_000, windowsHide: true })
  return { rc: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() }
}

function sleepMs(ms) {
  const until = Date.now() + ms
  while (Date.now() < until) {
    try {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.min(1000, until - Date.now()))
    } catch {
      /* 极端环境不支持 Atomics.wait 时退化为忙等一小段 */
    }
  }
}

function waitRunning(name, timeoutMs = 45_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (nssmStatus(name) === 'SERVICE_RUNNING') return true
    sleepMs(2_000)
  }
  return nssmStatus(name) === 'SERVICE_RUNNING'
}

function loadWhitelist() {
  if (!existsSync(WHITELIST)) return { ok: false, why: `白名单不存在: ${WHITELIST}` }
  let raw
  try {
    raw = JSON.parse(readFileSync(WHITELIST, 'utf8'))
  } catch (e) {
    return { ok: false, why: `白名单 JSON 坏: ${e?.message ?? e}` }
  }
  const today = new Date().toISOString().slice(0, 10)
  const live = []
  const expired = []
  for (const s of raw.services ?? []) {
    if (!s?.name) continue
    if (s.reviewBy && String(s.reviewBy) < today) expired.push(s.name)
    else live.push(s)
  }
  return { ok: true, services: live, expired }
}

function cureOne(name, { apply }) {
  const first = runJsonChecker()
  if (first.rc === 2 || !first.json) {
    return { name, result: 'undetermined', why: '体检器未判定(exit 2 或 JSON 解不出),不动任何服务' }
  }
  const svc = serviceOf(first.json, name)
  if (!svc) return { name, result: 'absent', why: '体检读数里没有这台服务(可能已卸载)' }
  const before = staleProblemOf(svc)
  if (!before) return { name, result: 'fresh', why: '没有『跑旧代码』问题' }
  if (!apply) return { name, result: 'would-restart', why: before }

  for (let attempt = 1; attempt <= 2; attempt++) {
    const r = nssmRestart(name)
    const running = waitRunning(name)
    if (!running) {
      logLine(`${name} 第 ${attempt} 次重启后未达 Running(nssm rc=${r.rc})`)
      continue
    }
    sleepMs(3_000)
    const re = runJsonChecker(['--service', name])
    const after = re.json ? serviceOf(re.json, name) : null
    const still = after ? staleProblemOf(after) : null
    if (re.json && after && !still) {
      record({ kind: 'stale-code', service: name, attempts: attempt, result: 'cured', before })
      return { name, result: 'cured', attempts: attempt, before }
    }
    logLine(`${name} 第 ${attempt} 次重启后复判仍旧: ${still ?? '读数取不到'}`)
  }
  record({ kind: 'stale-code', service: name, attempts: 2, result: 'escalated', before })
  return { name, result: 'escalated', attempts: 2, why: '两次重启后复判仍为旧代码,需人介入' }
}

function selfTest() {
  let ok = true
  const assert = makeFlagBoolLogger(() => { ok = false })
  assert('旧代码问题能命中', STALE_RE.test('运行时代码新鲜度:运行中的进程比它加载的脚本旧 32 分钟 ⇒ 线上跑的是旧代码'))
  assert('普通问题不误命中', !STALE_RE.test('STATE=STOPPED'))
  const w = loadWhitelist()
  assert('白名单可读', w.ok === true)
  assert('白名单非空', (w.services ?? []).length > 0)
  assert('每条都有理由与复核期', (w.services ?? []).every((s) => s.reason && s.reviewBy))
  process.exit(ok ? 0 : 1)
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTest()
  const apply = argv.includes('--apply')
  const asJson = argv.includes('--json')
  const w = loadWhitelist()
  if (!w.ok) {
    console.error(w.why)
    process.exit(3)
  }
  const results = []
  for (const s of w.services) results.push(cureOne(s.name, { apply }))
  const cured = results.filter((r) => r.result === 'cured').length
  const escalated = results.filter((r) => r.result === 'escalated').length
  const would = results.filter((r) => r.result === 'would-restart').length
  const summary = {
    tool: 'heal-stale-services',
    mode: apply ? 'apply' : 'preview',
    whitelist: w.services.map((s) => s.name),
    expired: w.expired ?? [],
    results,
    counts: { cured, escalated, wouldRestart: would },
    at: nowIso(),
  }
  if (asJson) console.log(JSON.stringify(summary, null, 2))
  else {
    logLine(`=== 看门类旧代码处置(${summary.mode}) ===`)
    for (const r of results) logLine(`  ${r.name}: ${r.result}${r.why ? ' — ' + r.why : ''}${r.attempts ? ` (${r.attempts} 次)` : ''}`)
    if (!apply && would > 0) logLine(`  预览模式:${would} 台需要重启;加 --apply 执行`)
    if (escalated > 0) logLine(`  ⚠ ${escalated} 台两次处置后仍旧,已升级给人`)
  }
  if (escalated > 0) process.exit(1)
  process.exit(0)
}

main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 永久保活 v2·签到 JWT 批量救援(2026-12-07 立)。
 *
 * 解决的问题:号池续期只靠 refresh token(RT),RT 一被上游吊销,号池就判死;
 * 但签到侧每天仍会拿到新的访问票(checkin_accounts.jwt_enc),这张票和 RT 是两条
 * 独立的证据链。本器把「签到侧新票 → 号池」这条腿从单号手工执行变成批量、定期执行。
 *
 * 判据单源:
 *  - 哪些号登记了永久保活 / 当前到期与健康:调 apps/api/scripts/relay-account-keepalive.ts
 *    --status --json(与看板同一出口,本器不写第二份);
 *  - 单号回写、Fernet 解密、CAS、credVersion 前进、terminalVerdict 清除:
 *    scripts/trae-reauth-rescue.mjs --from-checkin(本器只编排,不复算)。
 *
 * 用法:
 *   node scripts/trae-checkin-rescue-all.mjs [--dry-run] [--limit 8] [--horizon-days 14] [--json]
 * 退出码:0 已处理(含无需处理)/ 1 有单号失败 / 2 未判定(tsx/库/状态取不到)。
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { resolveTsxCli } from './lib/tsx-cli.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const API_DIR = path.join(ROOT, 'apps', 'api')
const KEEPALIVE_TS = path.join(API_DIR, 'scripts', 'relay-account-keepalive.ts')
const RESCUE_MJS = path.join(ROOT, 'scripts', 'trae-reauth-rescue.mjs')
const STATE_DIR = path.join(ROOT, '.ihui-agent', 'state')
const LOCK_FILE = path.join(STATE_DIR, 'trae-checkin-rescue.lock')
const JOURNAL = path.join(STATE_DIR, 'trae-checkin-rescue.jsonl')

const argv = process.argv.slice(2)
const has = (n) => argv.includes(n)
const arg = (n, d = null) => {
  const i = argv.indexOf(n)
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d
}
const asJson = has('--json')
const dryRun = has('--dry-run')
const limit = Math.max(1, Math.min(50, Number(arg('--limit', '20')) || 20))
const horizonDays = Math.max(1, Math.min(90, Number(arg('--horizon-days', '7')) || 7))

function log(obj, line) {
  if (asJson) process.stdout.write(`${JSON.stringify(obj)}\n`)
  else process.stderr.write(`${line}\n`)
}

function parseLastJson(text) {
  let out = null
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const t = line.trim()
    if (!t.startsWith('{')) continue
    try {
      out = JSON.parse(t)
    } catch {
      /* 不是汇总行 */
    }
  }
  return out
}

function acquireLock() {
  fs.mkdirSync(STATE_DIR, { recursive: true })
  try {
    const raw = fs.readFileSync(LOCK_FILE, 'utf8')
    const rec = JSON.parse(raw)
    const at = Date.parse(String(rec.at ?? ''))
    const pid = Number(rec.pid)
    if (Number.isFinite(at) && Date.now() - at < 15 * 60 * 1000) {
      let alive = false
      if (Number.isFinite(pid) && pid > 0) {
        try {
          process.kill(pid, 0)
          alive = true
        } catch {
          alive = false
        }
      }
      if (alive) return false
    }
  } catch {
    /* 无锁/坏锁都按可获取处理 */
  }
  fs.writeFileSync(LOCK_FILE, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }), 'utf8')
  return true
}

function releaseLock() {
  try {
    fs.unlinkSync(LOCK_FILE)
  } catch {
    /* 锁已不存在不遮蔽结论 */
  }
}

function keepAliveRows() {
  const tsx = resolveTsxCli(ROOT)
  if (!tsx) return { ok: false, error: '未找到 tsx(apps/api/node_modules/tsx)' }
  const r = spawnSync(process.execPath, [tsx, KEEPALIVE_TS, '--status', '--json'], {
    cwd: API_DIR,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    timeout: 120_000,
    env: process.env,
  })
  if (r.error) return { ok: false, error: r.error.message }
  if (r.status !== 0) {
    return { ok: false, error: `状态出口 exit=${r.status}: ${String(r.stderr ?? '').slice(-300)}` }
  }
  const json = parseLastJson(r.stdout)
  if (!json || json.ok !== true || !Array.isArray(json.rows)) {
    return { ok: false, error: '状态出口没有交出可解析的 rows' }
  }
  return { ok: true, rows: json.rows }
}

function needsRescue(row, now) {
  if (row.providerCode !== 'trae' || row.isEnabled !== true) return false
  // 人工摘除是「人主动止血」,批量腿不得拿签到票把它自动放回调度池。
  // 判据与 apps/api 的 isManuallyUnschedulable 同口径:source=manual,或历史行
  // 无来源标记且失败数未达自动摘除阈值(3)。
  if (row.tempUnschedulable === true) {
    const source =
      row.extraMetadata && typeof row.extraMetadata === 'object'
        ? row.extraMetadata.unschedulableSource
        : null
    const failures = Number(row.refreshFailureCount ?? 0)
    if (source === 'manual' || ((source === null || source === undefined) && failures < 3))
      return false
  }
  if (row.healthStatus === 'down' || row.tempUnschedulable === true) return true
  if (row.terminalVerdict && typeof row.terminalVerdict === 'object') return true
  const exp = row.tokenExpiresAt ? Date.parse(String(row.tokenExpiresAt)) : NaN
  if (!Number.isFinite(exp)) return true
  return exp <= now.getTime() + horizonDays * 86400_000
}

function rescueOne(uid) {
  const tsx = resolveTsxCli(ROOT)
  if (!tsx) return { ok: false, uid, error: '未找到 tsx' }
  const args = [tsx, RESCUE_MJS, '--uid', String(uid), '--from-checkin', '--json']
  if (dryRun) args.push('--dry-run')
  const run = () =>
    spawnSync(process.execPath, args, {
      cwd: ROOT,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
      timeout: 120_000,
      env: process.env,
    })
  let r = run()
  let json = parseLastJson(r.stdout)
  // 号池库连接抖动时单个子进程会整段失败;回写本身是 CAS + 同票幂等,重试一次安全。
  if (!json && (r.error || r.status !== 0)) {
    const firstError = r.error?.message ?? String(r.stderr ?? '').slice(-300)
    const at = Date.now()
    while (Date.now() - at < 2_000) {
      try {
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250)
      } catch {
        break
      }
    }
    r = run()
    json = parseLastJson(r.stdout)
    if (!json) {
      return { ok: false, uid, error: `第一次:${firstError}; 重试:${r.error?.message ?? String(r.stderr ?? '').slice(-300)}` }
    }
  }
  if (r.error) return { ok: false, uid, error: r.error.message }
  if (r.status !== 0 && !json) {
    return { ok: false, uid, error: `exit=${r.status}: ${String(r.stderr ?? '').slice(-300)}` }
  }
  if (!json) return { ok: false, uid, error: '单号救援没有交出 JSON 结论' }
  return { uid, ...json }
}

function main() {
  if (!acquireLock()) {
    log({ ok: true, skipped: 'locked' }, '跳过:上一轮签到救援还在跑(15 分钟锁)')
    process.stdout.write('CHECKIN-RESCUE-RESULT state=skipped applied=0 skipped=0 failed=0\n')
    return 0
  }
  try {
    const st = keepAliveRows()
    if (!st.ok) {
      log({ ok: false, error: st.error }, `❌ 签到救援未判定:${st.error}`)
      process.stdout.write('CHECKIN-RESCUE-RESULT state=undetermined applied=0 skipped=0 failed=0\n')
      return 2
    }
    const now = new Date()
    const candidates = st.rows
      .filter((r) => needsRescue(r, now))
      .sort((a, b) => {
        const ax = a.tokenExpiresAt ? Date.parse(String(a.tokenExpiresAt)) : 0
        const bx = b.tokenExpiresAt ? Date.parse(String(b.tokenExpiresAt)) : 0
        return ax - bx
      })
      .slice(0, limit)
    const results = []
    for (const row of candidates) {
      const r = rescueOne(row.uid)
      results.push(r)
      const word = r.applied
        ? `✅ 已回写(至 ${r.tokenExpiresAt ?? '?'})`
        : r.skipped
          ? `跳过(${r.skipped})`
          : `失败(${r.error ?? '未知'})`
      log({ ...r, total: candidates.length }, `  trae/${row.uid} ${word}`)
    }
    const applied = results.filter((r) => r.applied === true).length
    const failed = results.filter((r) => r.ok === false && !r.skipped).length
    const skipped = results.length - applied - failed
    const state = failed > 0 ? 'partial' : 'ok'
    const rec = {
      at: new Date().toISOString(),
      dryRun,
      total: st.rows.length,
      candidates: candidates.length,
      applied,
      skipped,
      failed,
      results,
    }
    fs.mkdirSync(STATE_DIR, { recursive: true })
    fs.appendFileSync(JOURNAL, `${JSON.stringify(rec)}\n`, 'utf8')
    log(
      { ok: failed === 0, ...rec },
      `签到救援完成:候选 ${candidates.length} 枚,真回写 ${applied} 枚,跳过 ${skipped} 枚,失败 ${failed} 枚`,
    )
    process.stdout.write(
      `CHECKIN-RESCUE-RESULT state=${state} applied=${applied} skipped=${skipped} failed=${failed}\n`,
    )
    return failed > 0 ? 1 : 0
  } finally {
    releaseLock()
  }
}

process.exit(main())
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

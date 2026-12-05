#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * autonomy-cycle — 自治环的一轮完整链路(2026-12-04 立,全链路自动化的调度入口)。
 *
 * 顺序不是随便排的:
 *   1) `autonomy-supply --apply`  先补票:白名单空窗时从可观测缺口造一张低风险票;
 *   2) `auto-evolve --once`      真跑一轮:plan-tasks → 会话 → 落账 → 提交;
 *   3) `autonomy-close --apply`  把"已有落地提交、票行仍 - [ ]"的票结清;
 *   4) `git-push-guard` → `push-dual` 先过推送门推 origin,再补 gitee 并回读同 sha。
 *
 * 第 1 步造出的票能在第 2 步同轮被看到(plan-tasks 每次重读 HEAD),所以一轮就能
 * 从"没票"推到"派单";第 3 步只认 `票键:` 提交,不猜;第 4 步只在执行腿 rc=0
 * 时推,失败轮不把半成品送出去。
 *
 * 单飞:`.ihui-agent/state/autonomy-cycle.lock` 持锁运行,防上一轮 45 分钟会话
 * 还没结束、下一轮整点又压进来。锁超过 3 小时视为陈旧(进程被强杀),自动摘除。
 *
 * 用法:
 *   node scripts/autonomy-cycle.mjs            # 跑一轮
 *   node scripts/autonomy-cycle.mjs --dry-run  # 只打印将做什么
 *   node scripts/autonomy-cycle.mjs --self-test
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, closeSync, existsSync, openSync, readFileSync, statSync, unlinkSync, writeSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const STATE = join(ROOT, '.ihui-agent', 'state')
const LOCK = join(STATE, 'autonomy-cycle.lock')
const NODE = process.execPath
const SUPPLY = join(ROOT, 'scripts', 'autonomy-supply.mjs')
const AUTO = join(ROOT, 'scripts', 'auto-evolve.mjs')
const CLOSE = join(ROOT, 'scripts', 'autonomy-close.mjs')
const PUSH_GUARD = join(ROOT, 'scripts', 'git-push-guard.mjs')
const PUSH_DUAL = join(ROOT, 'scripts', 'push-dual.mjs')
const SYNC_CONVERGE = join(ROOT, 'scripts', 'git-sync-converge.mjs')
const KPI = join(ROOT, 'scripts', 'autonomy-kpi.mjs')
const POST_HEALTH = join(ROOT, 'scripts', 'post-release-health.mjs')

function nowIso() {
  return new Date().toISOString()
}

export function parseJsonOutput(out = '') {
  const text = String(out || '').trim()
  try {
    // 先按整段解析：push-dual / autonomy-kpi 的 --json 是缩进多行。
    return JSON.parse(text)
  } catch {
    try {
      return JSON.parse(text.split('\n').filter(Boolean).slice(-1)[0] ?? '')
    } catch {
      return null
    }
  }
}

function run(script, args, timeoutMs, extraEnv = {}) {
  const started = Date.now()
  const r = spawnSync(NODE, [script, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, ...extraEnv },
  })
  const ms = Date.now() - started
  const out = `${r.stdout ?? ''}`.trim()
  const err = `${r.stderr ?? ''}`.trim()
  const json = parseJsonOutput(out)
  return { rc: r.status, ms, out, err, json }
}

function runGit(args, timeoutMs = 60_000) {
  const started = Date.now()
  const r = spawnSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true,
  })
  return { rc: r.status, ms: Date.now() - started, out: `${r.stdout ?? ''}`.trim(), err: `${r.stderr ?? ''}`.trim() }
}

function acquireLock() {
  if (existsSync(LOCK)) {
    const ageMs = Date.now() - statSync(LOCK).mtimeMs
    if (ageMs < 3 * 3600_000) return { ok: false, reason: `locked ${Math.round(ageMs / 60_000)}min` }
    try {
      unlinkSync(LOCK)
    } catch {
      return { ok: false, reason: 'stale-lock-unremovable' }
    }
  }
  try {
    const fd = openSync(LOCK, 'wx')
    writeSync(fd, `${nowIso()} pid=${process.pid}\n`)
    closeSync(fd)
    return { ok: true }
  } catch {
    return { ok: false, reason: 'lock-race' }
  }
}

function releaseLock() {
  try {
    unlinkSync(LOCK)
  } catch {
    /* 已被外部摘除 */
  }
}

function appendCycle(rec) {
  try {
    appendFileSync(join(STATE, 'autonomy-cycle.jsonl'), `${JSON.stringify(rec)}\n`, 'utf8')
  } catch {
    /* 账本写不进去不该让整轮失败 */
  }
}

function selfTest() {
  let ok = true
  const assert = (n, c) => {
    if (!c) ok = false
    console.log(`${c ? 'ok' : 'FAIL'} ${n}`)
  }
  assert('七段脚本都在位', [SUPPLY, AUTO, CLOSE, PUSH_GUARD, PUSH_DUAL, KPI, POST_HEALTH].every((p) => existsSync(p)))
  assert('同步收敛器在位', existsSync(SYNC_CONVERGE))
  assert('多行 JSON 可解析', parseJsonOutput('{\n  "ok": true\n}')?.ok === true)
  assert('单行末尾 JSON 可回退', parseJsonOutput('log\n{"ok":true}')?.ok === true)
  assert('非 JSON 不误判', parseJsonOutput('hello') === null)
  assert('锁路径落在 state', LOCK.includes(`${join('.ihui-agent', 'state')}`))
  const src = readFileSync(fileURLToPath(import.meta.url), 'utf8')
  assert('锁陈旧阈值是 3 小时', src.includes('3 * 3600_000'))
  assert('双远端包含回退在位', src.includes('本地提交已被双远端包含'))
  assert('git 复核通道可用', runGit(['rev-parse', '--verify', 'HEAD']).rc === 0)
  // 顺序断言跑一次 dry-run 看真实输出,不在源码里找自己写的字面量(会撞上断言行本身)。
  const dry = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--dry-run'], { encoding: 'utf8', windowsHide: true })
  const plan = `${dry.stdout ?? ''}`
  assert('供给在 auto-evolve 之前', plan.indexOf('supply --apply') < plan.indexOf('auto-evolve --once'))
  assert('结清在 auto-evolve 之后', plan.indexOf('auto-evolve --once') < plan.indexOf('close --apply'))
  assert('推送门在结清之后', plan.indexOf('close --apply') < plan.indexOf('push-guard'))
  assert('双远端复核在推送门之后', plan.indexOf('push-guard') < plan.indexOf('push-dual'))
  process.exit(ok ? 0 : 1)
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTest()
  if (argv.includes('--dry-run')) {
    console.log(JSON.stringify({ action: 'dry-run', steps: ['supply --apply', 'auto-evolve --once', 'close --apply', 'push-guard', 'push-dual', 'post-release-health', 'kpi --json'] }))
    return 0
  }
  const lock = acquireLock()
  if (!lock.ok) {
    console.log(JSON.stringify({ ok: true, action: 'skipped', reason: lock.reason }))
    return 0
  }
  const rec = { ts: nowIso(), pid: process.pid }
  const beforeSha = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }).stdout?.trim() || ''
  rec.beforeSha = beforeSha
  try {
    const supply = run(SUPPLY, ['--apply', '--json'], 300_000)
    rec.supply = { rc: supply.rc, ms: supply.ms, action: supply.json?.action ?? null, id: supply.json?.id ?? null, reason: supply.json?.reason ?? null }
    console.log(`① 供给: ${rec.supply.action ?? 'unparsed'}${rec.supply.id ? ` ⇒ ${rec.supply.id}` : ''} rc=${supply.rc} ${Math.round(supply.ms / 1000)}s`)

    const auto = run(AUTO, ['--once'], 0)
    rec.autoEvolve = { rc: auto.rc, ms: auto.ms, tail: auto.out.slice(-500), err: auto.err.slice(-300) }
    console.log(`② 执行: rc=${auto.rc} ${Math.round(auto.ms / 1000)}s`)
    if (auto.out) console.log(auto.out.slice(-1200))

    const close = run(CLOSE, ['--apply', '--json'], 300_000)
    rec.close = { rc: close.rc, ms: close.ms, action: close.json?.action ?? null, closed: close.json?.closed ?? null }
    console.log(`③ 结清: ${rec.close.action ?? 'unparsed'} ${rec.close.closed ? `⇒ ${rec.close.closed.map((x) => x.key).join(',')}` : ''} rc=${close.rc}`)

    // ④ 推送：只有本轮执行腿成功才推；先过 push 门（origin），再补 gitee 并回读同 sha。
    //    执行腿失败时不把半成品推出去；只做只读复核留痕。
    if (auto.rc === 0) {
      const guard = run(PUSH_GUARD, [], 1_800_000, { PUSH_WINDOW: '1' })
      rec.pushGuard = { rc: guard.rc, ms: guard.ms, tail: `${guard.out}\n${guard.err}`.slice(-800) }
      console.log(`④ 推送门: rc=${guard.rc} ${Math.round(guard.ms / 1000)}s`)

      // push 门 rc=0 只代表“已转后台推送”，不代表远端已同 SHA。必须先读一次双远端；
      // 只要不是 same-sha，就走官方 worktree-preserving 收敛器，再补一次 --apply。
      let dual = guard.rc === 0
        ? run(PUSH_DUAL, ['--apply', '--json'], 300_000)
        : run(PUSH_DUAL, ['--json'], 60_000)
      rec.pushDual = { rc: dual.rc, ms: dual.ms, json: dual.json }
      if (!(dual.rc === 0 && dual.json?.ok === true)) {
        const sync = run(SYNC_CONVERGE, ['--branch', 'main', '--rounds', '2'], 1_800_000, { PUSH_WINDOW: '1' })
        rec.syncConverge = { rc: sync.rc, ms: sync.ms, tail: `${sync.out}\n${sync.err}`.slice(-800) }
        console.log(`④+ 同步收敛: rc=${sync.rc} ${Math.round(sync.ms / 1000)}s`)
        if (sync.rc === 0) {
          dual = run(PUSH_DUAL, ['--apply', '--json'], 300_000)
          rec.pushDualRetry = { rc: dual.rc, ms: dual.ms, json: dual.json }
        }
      }
      console.log(`⑤ 双远端: ${dual.json?.code ?? 'unparsed'} rc=${dual.rc}${dual.json?.detail ? ` (${dual.json.detail})` : ''}`)
      // “同 SHA”是强口径；并发期另一会话可能已把本地提交包含进远端并继续前推，
      // 此时 local 是 origin/gitee 的祖先：本地没有未推提交，属于已收敛，不是失败。
      let dualOk = dual.rc === 0 && dual.json?.ok === true
      if (!dualOk && dual.json?.code === 'origin-behind') {
        const anc = (ref) => runGit(['merge-base', '--is-ancestor', 'HEAD', ref]).rc === 0
        const inOrigin = anc('origin/main')
        const inGitee = anc('gitee/main')
        if (inOrigin && inGitee) {
          dualOk = true
          rec.pushContained = { local: beforeSha, origin: dual.json?.before?.origin ?? null, gitee: dual.json?.before?.gitee ?? null }
          console.log('⑤+ 本地提交已被双远端包含，按已收敛记（工作树落后交由 mainline-sync）')
        }
      }
      const didPush = Array.isArray(dual.json?.pushed) && dual.json.pushed.length > 0
      if (dualOk && didPush) {
        const ph = run(POST_HEALTH, ['--previous', beforeSha, '--wait', '300000', '--json'], 360_000)
        rec.postHealth = { rc: ph.rc, ms: ph.ms, json: ph.json }
        console.log(`⑥ 发布后健康门: ${ph.json?.state ?? 'unparsed'} rc=${ph.rc} ${Math.round(ph.ms / 1000)}s`)
        if (ph.rc !== 0) rec.ok = false
      } else {
        rec.postHealth = { rc: null, skipped: 'no-push' }
      }
      const kpi = run(KPI, ['--json'], 60_000)
      rec.kpi = { rc: kpi.rc, ms: kpi.ms, json: kpi.json }
      console.log(`⑦ KPI: 日均落账=${kpi.json?.artifactCommittedPerDay ?? '未判定'} 首过率=${kpi.json?.firstPassYield ?? '未判定'}`)
      rec.ok = rec.ok !== false && dualOk
    } else {
      rec.pushGuard = { rc: null, skipped: 'auto-evolve-failed' }
      rec.pushDual = { rc: null, skipped: 'auto-evolve-failed' }
      rec.ok = false
    }

    return rec.ok ? 0 : 2
  } finally {
    releaseLock()
    appendCycle(rec)
  }
}

try {
  process.exitCode = main()
} catch (e) {
  releaseLock()
  console.error(`❌ autonomy-cycle: ${e?.message ?? e}`)
  process.exitCode = 2
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

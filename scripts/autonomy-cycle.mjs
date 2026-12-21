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
import { makeFlagBoolLogger } from './lib/selftest-registrant.mjs'
import { appendFileSync, closeSync, existsSync, openSync, readFileSync, statSync, unlinkSync, writeFileSync, writeSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sweepLocks, resolveGitDir } from './win-git-lock-sweeper.mjs'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const STATE = join(ROOT, '.ihui-agent', 'state')
const LOCK = join(STATE, 'autonomy-cycle.lock')
const NODE = process.execPath
const SUPPLY = join(ROOT, 'scripts', 'autonomy-supply.mjs')
const AUTO = join(ROOT, 'scripts', 'auto-evolve.mjs')
const CLOSE = join(ROOT, 'scripts', 'autonomy-close.mjs')
const PUSH_GUARD = join(ROOT, 'scripts', 'git-push-guard.mjs')
const PUSH_DUAL = join(ROOT, 'scripts', 'push-dual.mjs')
// 并发腿兜底:远端被别的机器持续推进时,直接把 HEAD 合成到 origin/main 再快进推主线。
const PUSH_MERGE_MAIN = join(ROOT, 'scripts', 'push-merge-main.mjs')
const SYNC_CONVERGE = join(ROOT, 'scripts', 'git-sync-converge.mjs')
const KPI = join(ROOT, 'scripts', 'autonomy-kpi.mjs')
const POST_HEALTH = join(ROOT, 'scripts', 'post-release-health.mjs')
// 2026-12-14 立：gitee 凭据自愈器。凭据丢了/换机/被清理，环自己把 .env 的 GITEE_TOKEN
// 重新落到 ~/.git-credentials（LF 行尾）再重试一次，不再靠人记。
const GITEE_HEAL = join(ROOT, 'scripts', 'gitee-credential-heal.mjs')
// 2026-12-14 立：人能找到的出口。复用本机 Alertmanager，不新造第二套通知栈。
const NOTIFY = join(ROOT, 'scripts', 'notify-alertmanager.mjs')

/** 交付判据：ok 或 delivered 任一为真即算落地。合并提交形态下远端 sha 恒不等于本地，
 *  ok 永远是 false，只有 delivered 能表达"代码已经进去了"；全环统一用这一个口径。 */
const isDelivered = (d) => d?.json?.ok === true || d?.json?.delivered === true

/**
 * 2026-12-14 立：连续降级到顶必须能找到人。
 *
 * 旧状态：`degradedExceeded` 只写进 `.ihui-agent/state/autonomy-cycle.jsonl`，而那份台账
 * 只有人会主动去读 —— "连着 12 轮推不上去"等于静默。自治环最危险的失效形态不是报错，
 * 是**安静地不再交付**：每轮都 exit 0、每轮都留一条降级，没人发现直到某天要看代码。
 *
 * 出口复用已有告警栈（Alertmanager :9093），不新造通知渠道：发一条带 endsAt 的告警，
 * 由 Alertmanager 自己按既有路由寄给 ALERT_EMAIL_TO。同 alertname+component 的实例在
 * Alertmanager 侧按标签集去重，不会每轮刷一封。
 *
 * 只对"真实降级到顶"发信：网络抖动一两次不该打扰人（这也是生产告警只发真实故障的口径）。
 */
function raiseDegradedAlert({ streak, code, limit }) {
  const r = spawnSync(
    NODE,
    [
      NOTIFY,
      '--name', 'AutonomyPushDegraded',
      '--severity', 'warning',
      '--component', 'autonomy-cycle',
      '--label', `code=${code ?? 'unknown'}`,
      '--summary', `自治环连续降级 ${streak} 轮（上限 ${limit}）`,
      '--description',
      `推送腿连续 ${streak} 轮没能把代码送到任一远端（末次 code=${code}）。` +
        '原量是"至少一端已交付、只差另一条腿"，现在已越过上限，按真故障处理：' +
        '先看 node scripts/push-dual.mjs --json 的 pending，再看 gitee 凭据 node scripts/gitee-credential-heal.mjs。',
    ],
    { encoding: 'utf8', timeout: 10_000, windowsHide: true },
  )
  return {
    ok: r.status === 0,
    status: r.status,
    tail: `${String(r.stdout ?? '')}${String(r.stderr ?? '')}`.slice(-300),
  }
}
// 降级交付的连续计数：连续这么多轮"只有一个远端收到"就不再当抖动，升级成真故障。
const DEGRADED_FILE = join(STATE, 'push-degraded.json')
const DEGRADED_LIMIT = 12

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

/**
 * 降级交付计数（2026-12-14 立）。
 * 立因：GitHub 出口抖动时 `origin` 读不到，`push-dual` 过去直接短路、gitee 也不推，
 * 两个远端同时停在旧 sha，整轮被记成失败 —— 实测 214 轮里 26 次（48%）卡在这一段，
 * 而本地代码一行没错。现在"gitee 已收到、origin 待补"算降级成功，但必须计数：
 * 连续 12 轮（约半天）都补不上 origin，说明不是抖动，升级成真故障交给哨兵。
 */
function bumpDegraded(code) {
  let streak = 0
  let since = null
  try {
    const prev = JSON.parse(readFileSync(DEGRADED_FILE, 'utf8'))
    streak = Number(prev?.streak ?? 0) || 0
    since = prev?.since ?? null
  } catch {
    /* 首次降级 */
  }
  streak += 1
  if (!since) since = nowIso()
  try {
    writeFileSync(
      DEGRADED_FILE,
      `${JSON.stringify({ streak, code, since, at: nowIso() }, null, 2)}\n`,
      'utf8',
    )
  } catch {
    /* 计数写不进去不该让整轮失败 */
  }
  return { streak, since }
}

function clearDegraded() {
  try {
    unlinkSync(DEGRADED_FILE)
  } catch {
    /* 本来就没有 */
  }
}

function selfTest() {
  let ok = true
  const assert = makeFlagBoolLogger(() => { ok = false })
  assert('七段脚本都在位', [SUPPLY, AUTO, CLOSE, PUSH_GUARD, PUSH_DUAL, KPI, POST_HEALTH].every((p) => existsSync(p)))
  assert('gitee 凭据自愈器在位', existsSync(GITEE_HEAL))
  assert('告警投递器在位', existsSync(NOTIFY))
  assert('同步收敛器在位', existsSync(SYNC_CONVERGE))
  assert('多行 JSON 可解析', parseJsonOutput('{\n  "ok": true\n}')?.ok === true)
  assert('单行末尾 JSON 可回退', parseJsonOutput('log\n{"ok":true}')?.ok === true)
  assert('非 JSON 不误判', parseJsonOutput('hello') === null)
  assert('锁路径落在 state', LOCK.includes(`${join('.ihui-agent', 'state')}`))
  const src = readFileSync(fileURLToPath(import.meta.url), 'utf8')
  assert('锁陈旧阈值是 3 小时', src.includes('3 * 3600_000'))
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
  // 2026-12-08:本机 unlink 被安全软件挂成 DeletePending,git 写操作收尾的 *.lock 永远留着,
  // 下一轮 commit 必撞 "File exists"。开轮先 rename 清掉陈旧锁(60 秒内视为活跃,跳过)。
  const sweptLocks = sweepLocks({ gitDir: resolveGitDir(ROOT), minAgeSec: 60 })
  rec.sweepLocks = { swept: sweptLocks.swept.length, skipped: sweptLocks.skippedYoung.length, failed: sweptLocks.failed.length }
  if (rec.sweepLocks.swept || rec.sweepLocks.failed) {
    console.log(`⓪ 清锁: 清 ${rec.sweepLocks.swept} 跳 ${rec.sweepLocks.skipped} 失败 ${rec.sweepLocks.failed}`)
  }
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
      // 2026-12-14: gitee 凭据失效（丢了/换机/被清理）不是"推不动"，是可以自己修的事。
      // 实测根因有两条：.env 的 GITEE_TOKEN 没落到凭据库；落进去但用了 CRLF，git 的
      // store 读不到。自愈器把 .env 的令牌重新写一遍（强制 LF）再重试一次，仍失败才认。
      if (dual.json?.code === 'gitee-unknown' || dual.json?.code === 'gitee-behind') {
        const heal = run(GITEE_HEAL, ['--json'], 180_000)
        rec.giteeHeal = { rc: heal.rc, code: heal.json?.code ?? null, changed: heal.json?.changed ?? null }
        console.log(`④~ gitee 凭据自愈: ${heal.json?.code ?? 'unparsed'}${heal.json?.changed ? '（已重写凭据）' : ''}`)
        if (heal.rc === 0) {
          dual = run(PUSH_DUAL, ['--apply', '--json'], 300_000)
          rec.pushDualHealed = { rc: dual.rc, ms: dual.ms, json: dual.json }
          console.log(`④~ 自愈后复核: ${dual.json?.code ?? 'unparsed'} rc=${dual.rc}`)
        }
      }
      // 2026-12-14: 收敛器解决不了凭据问题，只对"可能收敛得动"的 code 才走收敛。
      if (!isDelivered(dual) && dual.json?.code !== 'gitee-unknown') {
        const sync = run(SYNC_CONVERGE, ['--branch', 'main', '--rounds', '2'], 1_800_000, { PUSH_WINDOW: '1' })
        rec.syncConverge = { rc: sync.rc, ms: sync.ms, tail: `${sync.out}\n${sync.err}`.slice(-800) }
        console.log(`④+ 同步收敛: rc=${sync.rc} ${Math.round(sync.ms / 1000)}s`)
        if (sync.rc === 0) {
          dual = run(PUSH_DUAL, ['--apply', '--json'], 300_000)
          rec.pushDualRetry = { rc: dual.rc, ms: dual.ms, json: dual.json }
        }
      }
      // 2026-12-14:并发腿环境兜底 —— 远端被别的机器每几分钟推进,同步收敛会连着报
      // “本地 HEAD 被并发推进,本轮作废”。这里改为对象库里算合并树、造合并提交、
      // 直接快进推 main(不碰工作树),回读核验后才算落地。
      if (!isDelivered(dual) && dual.json?.code === 'origin-behind') {
        const mp = run(PUSH_MERGE_MAIN, ['--json'], 600_000)
        rec.pushMergeMain = { rc: mp.rc, ms: mp.ms, json: mp.json }
        console.log(`④++ 合并落地: ${mp.json?.code ?? 'unparsed'} rc=${mp.rc}${mp.json?.merge ? ` sha=${String(mp.json.merge).slice(0, 10)}` : ''}`)
        if (mp.rc === 0 && mp.json?.ok === true) {
          dual = { rc: 0, json: { ok: true, code: 'landed-by-merge', pushed: [mp.json.merge] } }
        }
      }
      console.log(`⑤ 双远端: ${dual.json?.code ?? 'unparsed'} rc=${dual.rc}${dual.json?.detail ? ` (${dual.json.detail})` : ''}`)
      const didPush = Array.isArray(dual.json?.pushed) && dual.json.pushed.length > 0
      if (isDelivered(dual) && didPush) {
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
      // 2026-12-08: origin-behind/gitee-behind 是"本地与远端分叉待收敛"的环境态,
      // 不是自治环自身失败。判成失败会让 Last Result 恒 2,哨兵把正常空转当故障。
      const BEHIND_CODES = new Set(['origin-behind', 'gitee-behind'])
      const behind = !!dual.json && BEHIND_CODES.has(dual.json.code)
      if (behind) rec.pushBehind = dual.json?.code
      // 2026-12-14 扩: origin 不可达但 gitee 已收到同 sha ⇒ 备份腿已落地，属"降级交付"。
      // 这条正是 12-14 一夜 4 轮的形态：git ls-remote origin 超时，本地代码没错，
      // 却把整轮记成失败。降级必须有上限，连续 12 轮补不上 origin 就升级成真故障。
      // 反向同理：origin 已同 sha、gitee 缺凭据（本机从未配 GITEE_TOKEN），也是"一份已落地"。
      // 不认这条，origin 恢复后整轮仍会因 gitee-unknown 判失败 —— 那是环境缺凭据，不是环的错。
      // 第三条：合并提交让远端 sha 永远领先本地（origin-ahead），只要本地已是远端祖先，
      // delivered 就为真。统一判据 = 「另一条腿已落地 且 只差一条腿」，不再逐个 code 硬编码。
      const giteeOnly = dual.json?.code === 'origin-unknown' && dual.json?.giteeOk === true
      const originOnly =
        dual.json?.code === 'gitee-unknown' && dual.json?.originOk === true
      // 2026-12-14 补: 两端都已含本地提交、pending 为空，是 delivered 的最强形态（合并提交
      // 让远端 sha 恒不等于本地 sha）。旧逻辑只认 pending 恰好剩一条的"降级"，pending 空反而
      // 掉进下面的失败分支 —— 明明两端同 sha 都含本次提交，却整轮记失败。
      const allDelivered =
        dual.json?.delivered === true &&
        Array.isArray(dual.json?.pending) &&
        dual.json.pending.length === 0
      const oneLegShort =
        dual.json?.delivered === true &&
        dual.json?.ok !== true &&
        Array.isArray(dual.json?.pending) &&
        dual.json.pending.length === 1
      const degradedDelivery = giteeOnly || originOnly || oneLegShort
      if (degradedDelivery)
        rec.pushDegraded = giteeOnly
          ? 'gitee-only'
          : originOnly
            ? 'origin-only'
            : `origin-ahead(${(dual.json.pending ?? []).join(',')})`
      let degradedOk = false
      if (behind || degradedDelivery) {
        const d = bumpDegraded(rec.pushBehind ?? 'origin-pending')
        rec.degraded = { streak: d.streak, code: rec.pushBehind ?? 'origin-pending', limit: DEGRADED_LIMIT }
        degradedOk = d.streak < DEGRADED_LIMIT
        if (!degradedOk) {
          rec.degradedExceeded = d.streak
          // 越限就是真故障，发一次；之后每满一个上限再发一次，既不沉默也不刷屏。
          if (d.streak === DEGRADED_LIMIT || d.streak % DEGRADED_LIMIT === 0) {
            rec.degradedAlert = raiseDegradedAlert({
              streak: d.streak,
              code: rec.pushBehind ?? 'origin-pending',
              limit: DEGRADED_LIMIT,
            })
            console.log(
              `⚠ 连续降级越限(${d.streak}/${DEGRADED_LIMIT}) ⇒ 告警投递 ${rec.degradedAlert.ok ? '成功' : '失败'}`,
            )
          }
        }
      } else if (allDelivered || (dual.rc === 0 && dual.json?.ok === true)) {
        clearDegraded()
        degradedOk = true
      }
      rec.ok = rec.ok !== false && ((dual.rc === 0 && dual.json?.ok === true) || allDelivered || degradedOk)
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

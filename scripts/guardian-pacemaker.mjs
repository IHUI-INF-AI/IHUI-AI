#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * guardian-pacemaker.mjs — 守护者起搏器（独立于被守护进程）
 *
 * 每轮做三件事：
 *   1. 看 `IHUI-GIT-GUARD` 服务是否在跑；不在就拉起。
 *      服务未安装时以计划任务 `IHUI-AI git-guardian` 存在当替身判据（本机就是这一形态，2026-12-06 立）。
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
 *   node scripts/guardian-pacemaker.mjs --self-test   # 纯函数自检：零网络、零子进程、不写盘；失败退出码 1
 */
import { spawnSync } from 'node:child_process'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs'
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
// 守护失联的显式状态(2026-12-09 立):本机删除类操作会被系统层静默拦掉(见 AGENTS §5),
// 所以"恢复"只能把状态改写成 ok,不能靠删文件。
const DOWN = join(STATE_DIR, 'guardian-down.json')
const SERVICE = 'IHUI-GIT-GUARD'
const SYNC = join(HERE, 'mainline-sync.mjs')
const SYNC_HB = join(STATE_DIR, 'mainline-sync.heartbeat.json')
// 额度暂停号复检:脚本早已存在,但此前没有任何调度器真正调用它 —— 号一旦因
// 429/额度置 paused 就永久留在暂停池,调度面只能反复撞剩余号。这里由常驻起搏器
// 每 30 分钟真跑一次(--apply),额度回补即放回 unknown,重新参与选号。
const PAUSED_RECHECK = join(REPO, 'apps', 'api', 'scripts', 'paused-account-recheck.ts')
const PAUSED_RECHECK_STAMP = join(STATE_DIR, 'paused-recheck.heartbeat.json')
const PAUSED_RECHECK_INTERVAL_MS = 30 * 60 * 1000
// 2026-12-09 互看门:起搏器盯看门狗的台账,看门狗盯起搏器的心跳;任一方死,另一方拉它。
 // 台账 15 分钟一条,30 分钟没新行才算失联,避开任务正在跑/机器短暂休眠的误判。
const WATCHDOG_LEDGER = join(STATE_DIR, 'pacemaker-watchdog.jsonl')
const WATCHDOG_TASK = 'IHUI-Guardian-Pacemaker-Watchdog'
const WATCHDOG_STALE_SEC = 30 * 60
// 自检面零副作用：`--self-test` 只跑纯函数，不建目录、不写状态盘（AGENTS §3：判不了就不写）。
if (!process.argv.includes('--self-test')) mkdirSync(STATE_DIR, { recursive: true })

// ── 纯判据（供 --self-test 断言，被生产路径真实复用）──────────────
/** sc.exe 状态码 → 语义状态。未知码不猜，原样标注。 */
const SVC_STATE_MAP = {
  1: 'stopped',
  2: 'start-pending',
  3: 'stop-pending',
  4: 'running',
  5: 'continue-pending',
  6: 'pause-pending',
  7: 'paused',
}

function mapStateCode(code) {
  return SVC_STATE_MAP[code] ?? `unknown(${code})`
}

/** 从 `sc query` 文本取状态码；取不到返回 null（未判定，不猜 0）。 */
function parseStateCode(text) {
  const m = String(text ?? '').match(/(?:STATE|状态)\s*:\s*(\d+)/i)
  return m ? Number(m[1]) : null
}

/** 心跳年龄（秒）。取不到 mtime 返回 null = 未判定。 */
function heartbeatAgeSec(nowMs, mtimeMs) {
  if (!Number.isFinite(nowMs) || !Number.isFinite(mtimeMs)) return null
  return Math.round((nowMs - mtimeMs) / 1000)
}

/**
 * 重启判据（纯函数）。四个条件全真才重启：
 * 服务在跑 ∧ 心跳可判（非 null）∧ 已超 staleSec ∧ 冷却已过。
 * 任一不成立即拒绝重启 —— 取不到输入时宁可不动（AGENTS §3）。
 */
function shouldRestart({ svcState, ageSec, staleSec, cooldownOk }) {
  if (svcState !== 'running') return false
  if (ageSec === null || !Number.isFinite(ageSec)) return false
  if (!Number.isFinite(staleSec)) return false
  if (!cooldownOk) return false
  return ageSec > staleSec
}

/**
 * 启动类型归一判据(2026-12-09 立)。
 * 4=禁用:sc start 恒返 1058,不改成 auto 就永远拉不起来(今天实测的死因)。
 * 3=手动:能拉起来,但重启后不会自启,守护会空窗到下一个 5 分钟任务 —— 对"常驻自愈"来说同一型。
 * 2=自动/1=系统:不动。取不到:不动,宁可少写一次服务配置(§3)。
 */
function shouldNormalizeStartType(startType) {
  return startType === '3' || startType === '4'
}

/**
 * 守护在位的两个合法态:服务 running,或本机以计划任务当替身(task)。
 * 2026-12-23 补:计划任务存在不等于守护活着 —— 任务型还必须有新鲜心跳,
 * 否则任务壳每次启动即因旧版依赖崩掉、台账却一直写"在位"(实测日志静默 31h)。
 */
function isGuardianUp(state) {
  return state === 'running' || state === 'task'
}

function guardianEffectiveUp(state, ageSec, staleSec) {
  if (state === 'running') return true
  if (state !== 'task') return false
  if (ageSec === null || !Number.isFinite(ageSec) || !Number.isFinite(staleSec)) return false
  return ageSec <= staleSec
}

/** 同步睡眠:tick 是同步函数,不引入 async 传染。 */
function sleepSync(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

// ── 自检（--self-test）：纯函数断言，零网络、不起子进程、不动状态目录 ──
/**
 * 断言器工厂（单一真相源）：自检本体与"失败通路"元断言共用这一份。
 * 禁止在自检里另抄一套探测器 —— 抄出来的探测器全绿，也证明不了真断言器会记失败（AGENTS §0）。
 * `failed` 非空 ⇒ selfTest 返回 1（失败退出码非 0 的落地处）。
 */
function createChecker() {
  const failed = []
  const counts = { normal: 0, reject: 0, idempotent: 0 }
  let group = 'normal'
  const bump = () => {
    counts[group]++
  }
  return {
    failed,
    counts,
    setGroup: (next) => {
      group = next
    },
    eq: (name, actual, expected) => {
      if (actual !== expected)
        failed.push(`${name}: 期望 ${JSON.stringify(expected)} 实得 ${JSON.stringify(actual)}`)
      bump()
    },
    ok: (name, cond) => {
      if (!cond) failed.push(`${name}: 断言不成立`)
      bump()
    },
  }
}

function selfTest() {
  const check = createChecker()
  const { failed, counts, eq, ok } = check
  const setGroup = check.setGroup

  // 1) 正常路径：状态码映射、心跳年龄、健康判定
  eq('mapStateCode(4)', mapStateCode(4), 'running')
  eq('mapStateCode(1)', mapStateCode(1), 'stopped')
  eq('mapStateCode(99)', mapStateCode(99), 'unknown(99)')
  eq('parseStateCode(英文)', parseStateCode('  STATE : 4  RUNNING'), 4)
  eq('parseStateCode(中文)', parseStateCode('  状态 : 1  STOPPED'), 1)
  eq('parseStateCode(无状态)', parseStateCode('garbage'), null)
  eq('heartbeatAgeSec(60s)', heartbeatAgeSec(600_000, 540_000), 60)
  eq('heartbeatAgeSec(取不到)', heartbeatAgeSec(NaN, 1), null)
  eq(
    'shouldRestart(超时)',
    shouldRestart({ svcState: 'running', ageSec: 700, staleSec: 600, cooldownOk: true }),
    true,
  )
  eq(
    'shouldRestart(未超时)',
    shouldRestart({ svcState: 'running', ageSec: 100, staleSec: 600, cooldownOk: true }),
    false,
  )
  eq('shouldRestart(空入参不抛)', shouldRestart({}), false)
  eq('mapStateCode(7)', mapStateCode(7), 'paused')
  eq('mapStateCode(2)', mapStateCode(2), 'start-pending')
  eq('shouldNormalizeStartType(4=禁用)', shouldNormalizeStartType('4'), true)
  eq('shouldNormalizeStartType(3=手动)', shouldNormalizeStartType('3'), true)
  eq('shouldNormalizeStartType(2=自动)', shouldNormalizeStartType('2'), false)
  eq('shouldNormalizeStartType(取不到)', shouldNormalizeStartType(undefined), false)
  eq('isGuardianUp(running)', isGuardianUp('running'), true)
  eq('isGuardianUp(task)', isGuardianUp('task'), true)
  eq('isGuardianUp(stopped)', isGuardianUp('stopped'), false)
  eq('guardianEffectiveUp(服务在跑)', guardianEffectiveUp('running', 99999, 600), true)
  eq('guardianEffectiveUp(任务+新鲜心跳)', guardianEffectiveUp('task', 60, 600), true)
  eq('guardianEffectiveUp(任务+心跳超时)', guardianEffectiveUp('task', 601, 600), false)
  eq('guardianEffectiveUp(任务+无心跳未判定)', guardianEffectiveUp('task', null, 600), false)

  // 2) 拒绝路径：未判定 / 冷却中 / 服务不在跑 —— 一律不重启
  setGroup('reject')
  eq(
    '拒绝:年龄未判定',
    shouldRestart({ svcState: 'running', ageSec: null, staleSec: 600, cooldownOk: true }),
    false,
  )
  eq(
    '拒绝:冷却中',
    shouldRestart({ svcState: 'running', ageSec: 999, staleSec: 600, cooldownOk: false }),
    false,
  )
  eq(
    '拒绝:服务已停',
    shouldRestart({ svcState: 'stopped', ageSec: 999, staleSec: 600, cooldownOk: true }),
    false,
  )
  eq(
    '拒绝:staleSec 非数',
    shouldRestart({ svcState: 'running', ageSec: 999, staleSec: NaN, cooldownOk: true }),
    false,
  )
  eq('拒绝:年龄未判定不猜 0', heartbeatAgeSec(undefined, undefined), null)
  eq(
    '拒绝:未知状态码不重启',
    shouldRestart({ svcState: mapStateCode(99), ageSec: 999, staleSec: 600, cooldownOk: true }),
    false,
  )
  eq('拒绝:start-pending 不判在位', isGuardianUp('start-pending'), false)
  eq('拒绝:unknown 不判在位', isGuardianUp('unknown(99)'), false)
  eq(
    '拒绝:等号边界不重启(严格大于才重启)',
    shouldRestart({ svcState: 'running', ageSec: 600, staleSec: 600, cooldownOk: true }),
    false,
  )
  eq(
    '拒绝:年龄非有限值不重启',
    shouldRestart({ svcState: 'running', ageSec: Infinity, staleSec: 600, cooldownOk: true }),
    false,
  )
  eq(
    '拒绝:冷却标志缺省不重启',
    shouldRestart({ svcState: 'running', ageSec: 999, staleSec: 600 }),
    false,
  )
  // 失败通路自证：把故意的假期望喂给**同一个** createChecker（不是另抄的探测器），
  // 它必须把 eq 不匹配与 ok 条件不成立都记入 failed ⇒ `failed.length > 0` ⇒ selfTest 返回 1。
  const probeChecker = createChecker()
  probeChecker.eq('故意的假期望', 1, 2)
  probeChecker.ok('故意的假条件', false)
  ok('机制:真断言器记录不匹配', probeChecker.failed.length === 2)

  // 3) 幂等：同一输入重复求值结果逐次相同（无隐藏状态）
  setGroup('idempotent')
  const probe = { svcState: 'running', ageSec: 700, staleSec: 600, cooldownOk: true }
  ok(
    '幂等:shouldRestart',
    shouldRestart(probe) === shouldRestart(probe) && shouldRestart(probe) === true,
  )
  ok('幂等:mapStateCode', mapStateCode(4) === mapStateCode(4))
  ok(
    '幂等:heartbeatAgeSec',
    heartbeatAgeSec(1_000_000, 940_000) === heartbeatAgeSec(1_000_000, 940_000),
  )
  ok('幂等:parseStateCode', parseStateCode('STATE : 4') === parseStateCode('状态 : 4'))
  ok(
    '幂等:纯函数不改入参',
    JSON.stringify(probe) ===
      JSON.stringify({ svcState: 'running', ageSec: 700, staleSec: 600, cooldownOk: true }),
  )

  // 4) 元断言：条数与分族下限 —— 防"断言被删空仍打印全绿"的失效形态
  const preTotal = counts.normal + counts.reject + counts.idempotent
  ok(
    '元:断言条数与分族下限',
    preTotal >= 32 && counts.normal >= 17 && counts.reject >= 10 && counts.idempotent >= 5,
  )

  const total = counts.normal + counts.reject + counts.idempotent
  if (failed.length) {
    console.error(`SELF-TEST FAIL (${failed.length}/${total})`)
    for (const f of failed) console.error('  - ' + f)
    return 1
  }
  console.log(
    `SELF-TEST OK: ${total} 条断言全绿（正常 ${counts.normal} / 拒绝 ${counts.reject} / 幂等 ${counts.idempotent}），未联网、未起子进程`,
  )
  return 0
}

if (process.argv.includes('--self-test')) process.exit(selfTest())

function run(cmd, args, timeout = 120_000) {
  return spawnSync(cmd, args, {
    cwd: REPO,
    encoding: 'utf8',
    windowsHide: true,
    timeout,
    maxBuffer: 20 * 1024 * 1024,
  })
}
const out = (r) => ((r.stdout ?? '') + '\n' + (r.stderr ?? '')).toString().trim()

function serviceState() {
  const r = run('sc.exe', ['query', SERVICE])
  const text = out(r)
  if (r.status !== 0) {
    // 服务未安装:本机守护者承载是计划任务形态(`IHUI-AI git-guardian`,每 2 分钟)。
    // 以任务存在当替身判据 —— 否则每轮都 sc start 一个不存在的服务、以 1060 判失败,
    // 而心跳与主线同步明明成功、退出码却是 1(2026-12-06 实测:sync=in-sync 而 RC=1)。
    const t = run('schtasks.exe', ['/Query', '/TN', 'IHUI-AI git-guardian'], 30_000)
    if (t.status === 0) return { state: 'task', raw: text.slice(-300) }
    return { state: 'missing', raw: text }
  }
  const code = parseStateCode(text) ?? -1
  return { state: mapStateCode(code), raw: text }
}

function startService() {
  // 2026-12-09:实测停机 13 小时的真正死因不是"进程崩了",而是服务被置成**禁用**
  // (HKLM ...\IHUI-GIT-GUARD\Start=4)。禁用态 sc start 恒返 1058,pacemaker 每 60s 重试
  // 也永远拉不起来 —— 表现成"守护失联 + 恢复后存量告警齐响"的邮件风暴。
  // 这里在拉起之前先确认启动类型;被禁用就地改回 auto(改了才算真的能自愈),再 start。
  const qc = run('sc.exe', ['qc', SERVICE], 30_000)
  const qcText = out(qc)
  const startType = (qcText.match(/START_TYPE\s*:\s*(\d+)\s*([A-Z_]+)?/i) || [])[1]
  if (shouldNormalizeStartType(startType)) {
    const fix = run('sc.exe', ['config', SERVICE, 'start=', 'auto'], 30_000)
    if (fix.status !== 0) {
      return {
        ok: false,
        detail: `服务处禁用态(Start=4),改 auto 失败:${out(fix).slice(-300)}`,
      }
    }
  }
  const r = run('sc.exe', ['start', SERVICE], 60_000)
  return { ok: r.status === 0 || /already/i.test(out(r)), detail: out(r).slice(-300) }
}

function stopService() {
  const r = run('sc.exe', ['stop', SERVICE], 60_000)
  return { ok: r.status === 0 || /not started/i.test(out(r)), detail: out(r).slice(-300) }
}

/**
 * 守护自身被旧版 lib 卡死时的最小自举(2026-12-23 立)。
 * 共享工作区的 lib 文件落后 HEAD 时,git-guardian 会在 import 期就因缺具名导出崩掉,
 * 根本走不到它自己的 healWorktreeTracked —— 形成"自愈器被漂移打死、漂移永远没人修"的死锁。
 * 这里只恢复报错链点名的那个相对导入目标,且必须先证明磁盘 blob 是历史旧版(零独有改动),
 * 才允许 `git restore --source=HEAD --worktree`;证据不足一律不动并如实带回。
 */
function repairGuardianImports(maxSteps = 8) {
  const steps = []
  for (let i = 0; i < maxSteps; i++) {
    const probe = run(process.execPath, [join(HERE, 'git-guardian.mjs'), '--status'], 30_000)
    if (probe.status === 0) return { ok: true, steps, detail: 'guardian --status ok' }
    const text = out(probe)
    const m = text.match(
      /file:\/\/([A-Za-z]:\/[^\r\n:]+):\d+\s*\r?\n[^\r\n]*from\s+'(\.[^']+)'/,
    )
    if (!m) return { ok: false, steps, detail: text.slice(-300) || '无报错文本' }
    const importer = m[1].replace(/\//g, '\\')
    const target = resolve(dirname(importer), m[2].replace(/\//g, '\\'))
    const repoPrefix = (REPO.endsWith('\\') ? REPO : REPO + '\\').toLowerCase()
    if (!target.toLowerCase().startsWith(repoPrefix)) {
      return { ok: false, steps, detail: `导入目标越出仓库:${target}` }
    }
    const rel = target.slice(REPO.length + 1).replace(/\\/g, '/')
    if (steps.some((s) => s.path === rel)) return { ok: false, steps, detail: `恢复后仍报同文件:${rel}` }
    const hash = run('git', ['-C', REPO, 'hash-object', rel], 30_000)
    const blob = (hash.stdout ?? '').trim()
    if (hash.status !== 0 || !/^[0-9a-f]{40}$/.test(blob)) {
      return { ok: false, steps, detail: `取不到旧版 blob:${rel}` }
    }
    const hist = run(
      'git',
      ['-C', REPO, 'log', '--all', '--format=%h', `--find-object=${blob}`, '--', rel],
      120_000,
    )
    const proof = (hist.stdout ?? '').trim().split(/\r?\n/).filter(Boolean)[0]
    if (hist.status !== 0 || !proof) {
      return { ok: false, steps, detail: `${rel} 非历史旧版(有独有改动),不代恢复` }
    }
    const restored = run(
      'git',
      ['-C', REPO, 'restore', '--source=HEAD', '--worktree', '--', rel],
      30_000,
    )
    if (restored.status !== 0) {
      return { ok: false, steps, detail: `恢复 ${rel} 失败:${out(restored).slice(-200)}` }
    }
    steps.push({ path: rel, old: blob.slice(0, 10), proof })
  }
  return { ok: false, steps, detail: `超过 ${maxSteps} 步仍未恢复` }
}

function runGuardianTask() {
  const r = run('schtasks.exe', ['/run', '/tn', 'IHUI-AI git-guardian'], 30_000)
  return { ok: r.status === 0, detail: out(r).slice(-300) }
}

function waitForFreshHeartbeat(timeoutMs, stepMs, maxAgeSec = 60) {
  const t0 = Date.now()
  while (Date.now() - t0 < timeoutMs) {
    const age = logAgeSec()
    if (age !== null && age <= maxAgeSec) return { ok: true, age }
    sleepSync(stepMs)
  }
  return { ok: false, age: logAgeSec() }
}

/**
 * 心跳状态目录候选(2026-12-08 修):GIT-GUARD 服务跑在别的仓库根时(本机 nssm AppDirectory
 * 是 D:\DevEnv\ihui-prod),它续写的是**那个根**的 .ihui-agent/state/git-guardian.lock;
 * 只认本脚本所在仓库,会把活守护读成 19 小时前的心跳 ⇒ 每轮误判 stale、反复 stop/start,
 * 重启瞬间抢 git index 锁,主仓提交/同步恒 converge-failed、skip-locked。
 * 修法:显式覆盖 → 服务实际 AppDirectory → 本仓库根,全部候选取最新 mtime;全缺才 null(不猜)。
 */
function guardStateDirs() {
  const dirs = []
  if (process.env.IHUI_GIT_GUARD_STATE_DIR) dirs.push(process.env.IHUI_GIT_GUARD_STATE_DIR)
  try {
    const r = spawnSync(
      'reg',
      ['query', `HKLM\\SYSTEM\\CurrentControlSet\\Services\\${SERVICE}\\Parameters`, '/v', 'AppDirectory'],
      { windowsHide: true, encoding: 'utf8' },
    )
    const m = String(r.stdout ?? '').match(/AppDirectory\s+REG_\w+\s+([^\r\n]+)/i)
    if (m?.[1]) dirs.push(join(m[1].trim(), '.ihui-agent', 'state'))
  } catch {
    /* 取不到就跳过:只是少一个候选,不影响本仓库根判活 */
  }
  dirs.push(STATE_DIR)
  return [...new Set(dirs)]
}

function logAgeSec() {
  let newest = null
  for (const dir of guardStateDirs()) {
    const lock = join(dir, 'git-guardian.lock')
    const log = join(dir, 'git-guardian.log')
    const f = existsSync(lock) ? lock : existsSync(log) ? log : null
    if (!f) continue
    try {
      const t = statSync(f).mtimeMs
      if (newest === null || t > newest) newest = t
    } catch {
      /* 单个候选读失败不影响其余候选 */
    }
  }
  return newest === null ? null : heartbeatAgeSec(Date.now(), newest)
}

/**
 * 看门狗台账最后一条的时间年龄;文件缺失/无有效行返回 null(未判定,按"需要拉一把"处理)。
 * 台账由 pacemaker-watchdog.mjs 每次运行追加,字段 ts 是 ISO 时间。
 */
function watchdogAgeSec() {
  if (!existsSync(WATCHDOG_LEDGER)) return null
  try {
    const lines = readFileSync(WATCHDOG_LEDGER, 'utf8').trim().split(/\r?\n/)
    for (let i = lines.length - 1; i >= 0; i--) {
      try {
        const t = Date.parse(JSON.parse(lines[i]).ts)
        if (Number.isFinite(t)) return heartbeatAgeSec(Date.now(), t)
      } catch {
        /* 坏行跳过,继续往前找 */
      }
    }
  } catch {
    /* 读不到按未判定 */
  }
  return null
}

/** 拉起看门狗:先直接 run;失败则先 enable 再 run;计划任务本身坏了就退回 VBS 直接跑一次。 */
function rescueWatchdog() {
  const first = run('schtasks.exe', ['/run', '/tn', WATCHDOG_TASK], 30_000)
  if (first.status === 0) return { ok: true, detail: 'schtasks-run' }
  const enable = run('schtasks.exe', ['/change', '/tn', WATCHDOG_TASK, '/enable'], 30_000)
  const again = run('schtasks.exe', ['/run', '/tn', WATCHDOG_TASK], 30_000)
  if (again.status === 0) return { ok: true, detail: 'enable+run' }
  const vbs = join(HERE, 'pacemaker-watchdog-hidden.vbs')
  if (existsSync(vbs)) {
    const direct = run('wscript.exe', ['//B', vbs], 60_000)
    return { ok: direct.status === 0, detail: `direct-vbs rc=${direct.status}` }
  }
  return {
    ok: false,
    detail: `run rc=${first.status} enable rc=${enable.status} again rc=${again.status}`,
  }
}

function runSync() {
  if (!existsSync(SYNC)) return { ok: false, why: 'mainline-sync.mjs missing' }
  // 2026-12-07 根因修复：这里原来只传 --once，mainline-sync 在“本地领先/分叉”时
  // 只记 local-diverged-skip 而不合并，导致 23 个本地提交长期滞留、远端与生产看不到。
  // 守护的职责就是把本地与双远端收敛，必须显式带 --local-merge。
  // 2026-12-09:mainline-sync 现在一轮允许 20 分钟(收敛器内部跑归并/守门/推送),
  // 这里必须比它长,否则父进程 5 分钟就把子进程杀掉,子进程的"两轮重试"永远跑不到。
  const r = run(process.execPath, [SYNC, '--once', '--local-merge'], 1_800_000)
  let hb = null
  try {
    hb = JSON.parse(readFileSync(SYNC_HB, 'utf8'))
  } catch {
    /* 无心跳按失败 */
  }
  const good = ['in-sync', 'remote-synced-local-lag'].includes(hb?.status)
  return { ok: r.status === 0 && good, rc: r.status, status: hb?.status, tail: out(r).slice(-900) }
}

function runPausedRecheck() {
  if (!existsSync(PAUSED_RECHECK)) return { ok: false, why: 'paused-account-recheck.ts missing' }
  try {
    const prev = JSON.parse(readFileSync(PAUSED_RECHECK_STAMP, 'utf8'))
    if (Date.now() - Date.parse(prev?.at ?? 0) < PAUSED_RECHECK_INTERVAL_MS) {
      return { ok: true, skipped: 'fresh', at: prev?.at ?? null }
    }
  } catch {
    /* 无心跳:本轮真跑 */
  }
  const r = run(
    process.execPath,
    ['--import', 'tsx', PAUSED_RECHECK, '--apply', '--classify-down'],
    8 * 60_000,
  )
  const payload = {
    at: new Date().toISOString(),
    rc: r.status,
    ok: r.status === 0,
    tail: out(r).slice(-1200),
  }
  try {
    writeFileSync(PAUSED_RECHECK_STAMP, JSON.stringify(payload, null, 2))
  } catch {
    /* 心跳写不进去不改变本轮已发生的复检 */
  }
  return payload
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
    // 2026-12-09 补:sc start 返回 0 不等于真的起来了 —— 服务可能停在 start-pending、
    // 或被 nssm 崩溃节流又按回去。给 8 秒复核窗口,并把"拉不起来"单独记成一档,
    // 作为 guardian-down.json 的唯一写入条件(避免把瞬时 start-pending 也写成失联)。
    const verify = waitForGuardian(8_000, 2_000)
    actions.push({ action: 'start-service-verify', ok: verify.ok, detail: verify.detail })
    svc = serviceState()
    writeDownState(verify.ok, { actions, state: svc.state, detail: verify.detail })
  } else if (svc.state === 'running') {
    // 已在位:把上一轮可能留下的失联状态改写成 ok(不删文件,理由见 DOWN 定义)。
    writeDownState(true, { actions, state: svc.state })
  }

  const age = logAgeSec()
  const staleSec = staleMin * 60
  const lastRestart = prev.lastRestartAt ? Date.parse(prev.lastRestartAt) : 0
  const cooldownOk = Date.now() - lastRestart > 5 * 60 * 1000

  let lastRestartAt = prev.lastRestartAt || null
  // 任务型承载:任务存在≠守护活着。心跳过期时先自举修复 import 依赖,再真正跑一次任务。
  if (svc.state === 'task' && !guardianEffectiveUp('task', age, staleSec) && cooldownOk) {
    const repair = repairGuardianImports()
    actions.push({
      action: 'bootstrap-repair-guardian-imports',
      ok: repair.ok,
      paths: repair.steps.map((s) => s.path),
      detail: repair.detail,
    })
    const runTask = runGuardianTask()
    actions.push({ action: 'task-run', ok: runTask.ok, detail: runTask.detail })
    const verified = runTask.ok && waitForFreshHeartbeat(15_000, 1_000, 60)
    actions.push({ action: 'task-verify', ok: Boolean(verified.ok), ageSec: verified.age })
    if (verified.ok) lastRestartAt = new Date().toISOString()
    else writeDownState(false, { actions, state: 'task', detail: `心跳仍超时 age=${verified.age}` })
  }
  if (shouldRestart({ svcState: svc.state, ageSec: age, staleSec, cooldownOk })) {
    const st = stopService()
    actions.push({ action: 'restart-stop', ok: st.ok, detail: st.detail })
    const started = startService()
    actions.push({ action: 'restart-start', ok: started.ok, detail: started.detail })
    const verify = waitForGuardian(8_000, 2_000)
    actions.push({ action: 'restart-verify', ok: verify.ok, detail: verify.detail })
    lastRestartAt = new Date().toISOString()
    if (!verify.ok) writeDownState(false, { actions, state: verify.state, detail: verify.detail })
  }

  let sync = null
  // 互看门:看门狗台账 30 分钟没新行(或文件缺失) ⇒ 由起搏器拉它;它活着时也会反过来拉起搏器。
  const wdAge = watchdogAgeSec()
  if (wdAge === null || wdAge > WATCHDOG_STALE_SEC) {
    const wr = rescueWatchdog()
    actions.push({ action: 'rescue-watchdog', ok: wr.ok, detail: wr.detail, ageSec: wdAge })
  }

  if (doSync) sync = runSync()
  // 与 doSync 解耦:当前常驻起搏器以 --no-sync 运行,但额度复检仍必须每 30 分钟发生。
  const pausedRecheck = runPausedRecheck()
  actions.push({
    action: 'paused-account-recheck',
    ok: pausedRecheck.ok,
    detail: pausedRecheck.skipped ?? `rc=${pausedRecheck.rc}`,
  })

  const after = serviceState()
  const afterAge = logAgeSec()
  if (!guardianEffectiveUp(after.state, afterAge, staleSec)) {
    writeDownState(false, { actions, state: after.state })
  }
  const payload = {
    ts: new Date().toISOString(),
    pid: process.pid,
    service: after.state,
    guardianLogAgeSec: afterAge,
    staleMin,
    actions,
    lastRestartAt,
    guardianDown: !guardianEffectiveUp(after.state, afterAge, staleSec),
    sync,
    pausedRecheck,
  }
  writeFileSync(HEARTBEAT, JSON.stringify(payload, null, 2))
  appendFileSync(LEDGER, JSON.stringify(payload) + '\n')
  return payload
}

/** 复核守护是否真的在位;取不到状态按 false(但 detail 带原始读数,不冒充"已起来")。 */
function waitForGuardian(timeoutMs, stepMs) {
  const t0 = Date.now()
  let st = serviceState()
  while (Date.now() - t0 < timeoutMs) {
    if (isGuardianUp(st.state)) return { ok: true, state: st.state, detail: `state=${st.state}` }
    sleepSync(stepMs)
    st = serviceState()
  }
  return {
    ok: false,
    state: st.state,
    detail: `state=${st.state} raw=${String(st.raw ?? '').slice(-200)}`,
  }
}

/** 失联状态只写两种结论:ok=在位 / down=不在位。写失败不阻断主流程。 */
function writeDownState(up, extra) {
  try {
    writeFileSync(DOWN, JSON.stringify({ ts: new Date().toISOString(), status: up ? 'ok' : 'down', ...extra }, null, 2))
  } catch {
    /* 状态盘写失败不阻断心跳 */
  }
}

function main() {
  const argv = process.argv.slice(2)
  const loop = argv.includes('--loop')
  const interval = Math.max(
    20,
    Number(argv.find((a) => a.startsWith('--interval='))?.split('=')[1] ?? 60) || 60,
  )
  const staleMin = Math.max(
    3,
    Number(argv.find((a) => a.startsWith('--stale-min='))?.split('=')[1] ?? 10) || 10,
  )
  const syncEvery = Math.max(
    1,
    Number(argv.find((a) => a.startsWith('--sync-every='))?.split('=')[1] ?? 5) || 5,
  )
  const syncEnabled = !argv.includes('--no-sync')

  if (!loop) {
    const p = tick(staleMin, syncEnabled)
    console.log(JSON.stringify(p, null, 2))
    process.exit(p.guardianDown ? 1 : 0)
  }

  let stopping = false
  process.on('SIGINT', () => (stopping = true))
  process.on('SIGTERM', () => (stopping = true))
  let n = 0
  const next = () => {
    if (stopping) process.exit(0)
    try {
      const p = tick(staleMin, n % syncEvery === 0)
      console.log(
        `[pacemaker] ${p.ts} service=${p.service} logAge=${p.guardianLogAgeSec}s sync=${p.sync?.ok}`,
      )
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

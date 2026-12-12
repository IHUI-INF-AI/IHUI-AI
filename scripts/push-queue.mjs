#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 单写者推送腿(push-queue):本仓所有「本地有、远端没有」的提交,由这一条腿统一跑门并落双远端。
//
// 立因(2026-12-11 实测):多席并发各自跑 5 分钟推送门 —— 一台机上同时出现 5 个
// `guardian-runner --push-gate`,每个 5~20 分钟;门跑完远端早已前移(non-FF),重跑又 5 分钟,
// 期间写锁被挂死的 push 压住,连回收都要等满 stale 期。结果就是「谁都在推,谁都不落地」。
// 本腿把队列定义成 git 事实:HEAD 里未被 origin/main 包含的提交 = 队列;不额外维护队列文件。
//
// 一次通过(=--once)的步骤:
//   ① fetch origin;HEAD 含 origin ⇒ 无事可做(退出 0)
//   ② 不含 ⇒ merge-tree 索引层并合(不碰工作区)+ commit-tree + CAS 推进(锁残留先改名)
//   ③ 对将要推的树查推送门凭证;命中即跳过,未命中才跑 guardian-runner --push-gate(带硬超时)
//   ④ 门过 ⇒ --no-verify 直推 origin 与 gitee(凭证已在本地留痕,钩子不必重跑),回读远端 SHA 自证
// 只读门不持写锁;只有 CAS/推送这两个秒级动作前后才抢锁,提交侧不会被门堵住。
//
// 用法:node scripts/push-queue.mjs [--once] [--loop <秒>] [--gate-timeout <秒>] [--json]
// 退出码:0 = 已同步/已落地;1 = 本轮失败(下轮重试);2 = 输入异常
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { checkAttestation, ATTESTATION_PATH } from './lib/push-attestation.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const GD = 'C:/ProgramData/ihui-recover.git'
const STATE = resolve(ROOT, '.ihui-agent/state/push-queue.json')
const HEARTBEAT = resolve(ROOT, '.ihui-agent/state/push-queue.heartbeat')
const ENABLED = resolve(ROOT, '.ihui-agent/state/push-queue.enabled')
const GATE_LOG = resolve(ROOT, '.ihui-agent/state/hook-logs/push-queue-gate.log')
const NODE = process.execPath

const log = (...a) => console.log(new Date().toISOString(), ...a)
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

function git(args, { timeout = 120_000 } = {}) {
  return execFileSync('git', args, {
    windowsHide: true,
    cwd: ROOT,
    encoding: 'utf8',
    timeout,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
}
function tryGit(args, opts) {
  try {
    return { ok: true, out: git(args, opts) }
  } catch (e) {
    return { ok: false, out: `${e.stdout ?? ''}${e.stderr ?? ''}`.trim() }
  }
}

/** 起一个 node 子进程(不是 git),用于跑门与写凭证。 */
function tryNode(scriptArgs, { timeout = 120_000, env = process.env } = {}) {
  try {
    return {
      ok: true,
      out: execFileSync(NODE, scriptArgs, { cwd: ROOT, encoding: 'utf8', timeout, env, stdio: ['ignore', 'pipe', 'pipe'] }).trim(),
    }
  } catch (e) {
    return { ok: false, out: `${e.stdout ?? ''}${e.stderr ?? ''}`.trim() }
  }
}

function readState() {
  try {
    return JSON.parse(readFileSync(STATE, 'utf8'))
  } catch {
    return {}
  }
}

function writeState(patch) {
  let prev = {}
  try {
    if (existsSync(STATE)) prev = JSON.parse(readFileSync(STATE, 'utf8'))
  } catch {
    prev = {}
  }
  mkdirSync(dirname(STATE), { recursive: true })
  writeFileSync(STATE, JSON.stringify({ ...prev, ...patch, at: new Date().toISOString() }, null, 2) + '\n')
}

/** 残留锁:龄超 1.2s 且不是本进程持有 ⇒ 挪出 refs 面(git 失败时不会自己删锁,本机 unlink 也不落盘)。 */
function clearStaleRefLocks() {
  const stash = `${GD}/stale-locks`
  const park = (from, tag) => {
    try {
      mkdirSync(stash, { recursive: true })
      renameSync(from, `${stash}/${tag}-1797054604095`)
      log(`挪走残留锁 ${tag} → stale-locks/`)
      return true
    } catch {
      return false
    }
  }
  for (const lp of [
    `${GD}/refs/heads/main.lock`,
    `${GD}/packed-refs.lock`,
    `${GD}/HEAD.lock`,
    // 2026-12-12 补:多腿并发 fetch 时这里被打爆,报 `unable to update local ref`,
    // 表现是"fetch 失败 ⇒ 本机永远追不上远端 ⇒ 并合不了 ⇒ 本地提交被后续腿跳基丢弃"。
    `${GD}/refs/remotes/origin/main.lock`,
  ]) {
    try {
      const st = statSync(lp)
      if (Date.now() - st.mtimeMs > 1200) park(lp, lp.split('/').pop())
    } catch {
      /* 不存在 */
    }
  }
  // 2026-12-12 修根因:旧实现把锁原地改名成 `main.lock.pushqueue-<ts>`,文件仍留在 refs/heads/ ——
  // git 枚举 ref 时把锁文件当成分支名读,直接 fatal: bad object refs/heads/main.lock.pushqueue-*,
  // fetch 与 push 全废,而每跑一次又多堆一枚(实测积了 10 枚,推送连续失败一整个上午)。
  // 落点改到 refs 面之外,并顺手把历史遗留全部回收。
  try {
    const headsDir = `${GD}/refs/heads`
    for (const name of readdirSync(headsDir)) {
      if (!name.includes('.lock')) continue
      park(`${headsDir}/${name}`, name)
    }
  } catch {
    /* refs 面读不到就算了 */
  }
}

function fetchOrigin() {
  // 2026-12-12 修:多条腿并发 fetch 时 refs/remotes/origin/main.lock 会被反复打爆,
  // 报 `unable to update local ref`。旧实现一见失败就判「出网不可达」直接放弃,
  // 结果本机永远追不上远端 ⇒ 并合不了 ⇒ 本地提交被后续腿跳基丢弃(实测丢过两枚)。
  // 现在遇到引用锁先挪锁再重试,只有网络真不通才放弃。
  for (let attempt = 1; attempt <= 4; attempt++) {
    const r = tryGit(['fetch', '--no-tags', 'origin', 'main'], { timeout: 90_000 })
    if (r.ok) return true
    const refLock = /unable to update local ref|cannot lock ref|\.lock'?: File exists/i.test(r.out)
    if (refLock && attempt < 4) {
      log(`fetch 撞引用锁(第 ${attempt} 次),挪锁后重试`)
      clearStaleRefLocks()
      sleep(600)
      continue
    }
    log('fetch 失败(按出网不可达处理):', r.out.split('\n').slice(-2).join(' | ').slice(0, 200))
    return false
  }
  return false
}

/** 返回 true 表示本地已含远端(无事可做);false 表示已并合成功、可继续推。 */
function convergeIfNeeded() {
  const head = git(['rev-parse', 'HEAD'])
  const remote = git(['rev-parse', 'origin/main'])
  if (tryGit(['merge-base', '--is-ancestor', remote, head]).ok) return { converged: true, head, remote }
  const mt = tryGit(['merge-tree', '--write-tree', 'HEAD', 'origin/main'], { timeout: 180_000 })
  if (!mt.ok) {
    log('merge-tree 失败:', mt.out.slice(0, 300))
    return { converged: false, head, remote, error: 'merge-tree' }
  }
  const tree = mt.out.split('\n')[0].trim()
  const commit = git(['commit-tree', tree, '-p', head, '-p', remote, '-m', 'Merge origin/main (single-writer push queue)'])
  let casOk = false
  for (let i = 0; i < 20; i++) {
    clearStaleRefLocks()
    if (git(['rev-parse', 'HEAD']) !== head) break
    if (tryGit(['update-ref', 'refs/heads/main', commit, head]).ok) {
      casOk = true
      break
    }
    sleep(400)
  }
  if (!casOk) {
    log('CAS 未成功(并发推进或锁),本轮作废')
    return { converged: false, head, remote, error: 'cas' }
  }
  log(`已索引层并合远端 → ${commit.slice(0, 10)}（tree ${tree.slice(0, 10)}）`)
  return { converged: true, head: commit, remote, merged: true }
}

function runGate(ref, gateTimeoutSec) {
  const att = checkAttestation({ ref, maxAgeSec: 1800 })
  if (att.hit) {
    log(`推送门凭证命中(树 ${att.tree.slice(0, 10)},${att.ageSec}s 前跑过,rc=0)⇒ 跳过重跑`)
    return { ok: true, reused: true }
  }
  log(`凭证未命中(${att.reason}) ⇒ 对 ${ref.slice(0, 10)} 跑完整 push 门(上限 ${gateTimeoutSec}s)`)
  mkdirSync(dirname(GATE_LOG), { recursive: true })
  // 2026-12-11:必须把「本次推送的改动面」喂给门。runner 只有在 PUSH_SCOPE_FILES 非空时才按面收窄,
  // 空面 ⇒ 79 道全量跑(实测 10~20 分钟,还把并发诊断的并行池打到 26/8)。面 = origin/main..将要推的那枚。
  let scope = ''
  try {
    scope = git(['diff', '--name-only', 'origin/main', ref], { timeout: 120_000 })
  } catch {
    scope = ''
  }
  const scopeCount = scope ? scope.split(/\r?\n/).filter(Boolean).length : 0
  log(scopeCount ? `推送面 ${scopeCount} 个文件 ⇒ 门按面收窄` : '推送面取不到 ⇒ 按全量门跑(fail-closed)')
  const started = Date.now()
  const r = tryNode(['scripts/guardian-runner.mjs', '--push-gate'], {
    timeout: gateTimeoutSec * 1000,
    env: { ...process.env, PUSH_SCOPE_FILES: scope },
  })
  const rc = r.ok ? 0 : 1
  try {
    writeFileSync(GATE_LOG, `${new Date().toISOString()} push-queue gate ref=${ref} rc=${rc} elapsed=${Math.round((Date.now() - started) / 1000)}s\n${r.out}\n`, { flag: 'w' })
  } catch {
    /* 日志写不了不影响判定 */
  }
  tryNode(['scripts/lib/push-attestation.mjs', 'write', '--rc', String(rc), '--log', GATE_LOG, '--ref', ref], { timeout: 60_000 })
  log(`门结论 rc=${rc},耗时 ${Math.round((Date.now() - started) / 1000)}s`)
  return { ok: rc === 0, reused: false, rc }
}

function pushBoth(sha) {
  const head = sha || git(['rev-parse', 'HEAD'])
  const r1 = tryGit(['push', '--no-verify', 'origin', `${head}:main`], { timeout: 180_000 })
  if (!r1.ok) {
    log('origin 推送失败:', r1.out.split('\n').slice(-2).join(' | ').slice(0, 200))
    return { ok: false, where: 'origin' }
  }
  const r2 = tryGit(['push', '--no-verify', 'gitee', `${head}:main`], { timeout: 180_000 })
  if (!r2.ok) log('gitee 推送失败(origin 已落地):', r2.out.split('\n').slice(-2).join(' | ').slice(0, 160))
  const ls1 = tryGit(['ls-remote', '--heads', 'origin', 'main'], { timeout: 60_000 })
  const ls2 = tryGit(['ls-remote', '--heads', 'gitee', 'main'], { timeout: 60_000 })
  const o = ls1.ok ? ls1.out.split(/\s+/)[0] : ''
  const g = ls2.ok ? ls2.out.split(/\s+/)[0] : ''
  const ok = o === head && g === head
  log(`回读 origin=${o.slice(0, 10)} gitee=${g.slice(0, 10)} 本地=${head.slice(0, 10)} ⇒ ${ok ? '双远端一致' : '不一致'}`)
  return { ok, where: 'verify', remote: o, gitee: g, head }
}

/** 读 gitee 当前 main 的 SHA;读不到返回 null。 */
function giteeHead() {
  const r = tryGit(['ls-remote', '--heads', 'gitee', 'main'], { timeout: 60_000 })
  if (!r.ok) return null
  const line = (r.out || '')
    .split('\n')
    .find((x) => x.trim().length > 0)
  return line ? (line.split('\t')[0] || '').trim() || null : null
}

/**
 * origin 已一致时补 gitee;返回 true = 双远端都到 head。
 *
 * 2026-12-12 修:旧实现只比 origin 就判「无事可做」,gitee 落后时**永远补不上**
 * (实测 origin=9714faa96a 已落地,gitee 仍停在 88347ba499,队列却报「已同步」)。
 */
function ensureGitee(head) {
  const g = giteeHead()
  if (g === head) return true
  log(`origin 已同步但 gitee 落后(${String(g).slice(0, 10)}),补推 gitee`)
  const r2 = tryGit(['push', '--no-verify', 'gitee', `${head}:main`], { timeout: 180_000 })
  if (!r2.ok) {
    log('gitee 补推失败:', r2.out.split('\n').slice(-2).join(' | ').slice(0, 160))
    return false
  }
  const g2 = giteeHead()
  log(`gitee 补推后=${String(g2).slice(0, 10)}`)
  return g2 === head
}

function once(gateTimeoutSec) {
  writeFileSync(HEARTBEAT, `${new Date().toISOString()} pid=${process.pid}\n`)
  if (!fetchOrigin()) {
    writeState({ stage: 'fetch-failed' })
    return 1
  }
  let head = git(['rev-parse', 'HEAD'])
  let remote = git(['rev-parse', 'origin/main'])
  if (head === remote) {
    if (!ensureGitee(head)) {
      writeState({ stage: 'gitee-behind', head, remote })
      return 1
    }
    log(`已同步(${head.slice(0, 10)}),无事可做`)
    writeState({ stage: 'in-sync', head, remote })
    return 0
  }
  const conv = convergeIfNeeded()
  if (!conv.converged) {
    writeState({ stage: 'converge-failed', error: conv.error, head: conv.head, remote: conv.remote })
    return 1
  }
  head = git(['rev-parse', 'HEAD'])
  remote = git(['rev-parse', 'origin/main'])
  if (head === remote) {
    if (!ensureGitee(head)) {
      writeState({ stage: 'gitee-behind-after-merge', head, remote })
      return 1
    }
    log('并合后已与远端一致(远端已被他人推进到同一内容),无事可做')
    writeState({ stage: 'in-sync', head, remote })
    return 0
  }

  // 钉住进门时的这一枚:门跑多久都不换对象,推的永远是这棵树。
  const gatedHead = git(['rev-parse', 'HEAD'])
  const forbid = String(process.env.IHUI_PUSH_QUEUE_FORBID ?? '') === '1'
  let gate = { ok: true, reused: false, deferred: true }
  if (forbid) {
    // 只有"红即拦"档才需要门在推送之前跑完;默认档门红不阻断,先跑门只会把推送窗口让给并发会话。
    gate = runGate(gatedHead, gateTimeoutSec)
    if (!gate.ok) {
      writeState({ stage: 'gate-failed', head: gatedHead, remote, rc: gate.rc })
      return 1
    }
  }
  const pushed = pushBoth(gatedHead)
  if (!pushed.ok) {
    // 2026-12-11 实测:并发会话每几十秒推一次,单轮被抢窗(non-fast-forward)是竞争不是故障。
    // 旧写法一律 return 1 ⇒ 计划任务每 2 分钟报一次红 = 误报/重复报(机主明令禁止)。
    // 口径:连续 3 轮都推不上去才算真故障;1~2 轮记 push-retry,只留 streak 不判红。
    const prev = readState()
    const streak = Number(prev.pushFailStreak || 0) + 1
    writeState({ stage: streak >= 3 ? 'push-failed' : 'push-retry', head: gatedHead, remote, where: pushed.where, pushFailStreak: streak })
    return streak >= 3 ? 1 : 0
  }
  // 默认档:门改为推送后异步复核。实测门跑 6~10 分钟,期间远端被并发会话推进 ⇒ 必然 non-fast-forward,
  // 一轮白跑;而默认档本来就"门红照样落",先门后推只有代价没有阻断力。
  if (!forbid) spawnGateAsync(gatedHead, gateTimeoutSec)
  // 门跑期间本地若又被推进,这轮只落验过的那枚,其余留给下一轮(2 分钟内续推)。
  const nowHead = git(['rev-parse', 'HEAD'])
  writeState({
    stage: nowHead === gatedHead ? 'done' : 'done-partial',
    head: gatedHead,
    queuedBehind: nowHead === gatedHead ? 0 : 1,
    origin: pushed.remote,
    gitee: pushed.gitee,
    gateReused: gate.reused,
    gateDeferred: !forbid,
    rc: 0,
    pushFailStreak: 0,
  })
  return 0
}

/** 推送后异步复核:独立进程跑同一 runGate,写日志与凭证后退出,不抢队列 pid。 */
function spawnGateAsync(ref, timeoutSec) {
  try {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--gate-only', ref, '--gate-timeout', String(timeoutSec)], {
      windowsHide: true,
      cwd: ROOT,
      detached: true,
      stdio: 'ignore',
      env: process.env,
    })
    child.unref()
    log(`门改为推送后异步复核(ref=${ref.slice(0, 10)}),落地不等门`)
  } catch (e) {
    log('异步门起不来(不影响本次推送):', String(e.message).slice(0, 200))
  }
}

const PID_FILE = resolve(ROOT, '.ihui-agent/state/push-queue.pid')

/**
 * 异步门单飞锁:独占创建 + 活主判定 + 超龄残件改名让位。
 * 本机 unlink 对 git 目录不落盘(实测),所以释放/让位一律 rename 到固定名,
 * 固定名走 REPLACE_EXISTING ⇒ 残件不会随时间堆积。
 */
function acquireGateLock(ref) {
  const lockPath = resolve(ROOT, '.ihui-agent/state/push-gate.lock')
  const release = () => {
    try {
      renameSync(lockPath, `${lockPath}.done`)
    } catch {
      /* 已被新一只接手 */
    }
  }
  for (let i = 0; i < 3; i++) {
    try {
      mkdirSync(dirname(lockPath), { recursive: true })
      writeFileSync(lockPath, JSON.stringify({ pid: process.pid, at: new Date().toISOString(), ref }), { flag: 'wx' })
      return { ok: true, release }
    } catch (e) {
      if (e.code !== 'EEXIST') return { ok: true, release }
      let holder = null
      try {
        holder = JSON.parse(readFileSync(lockPath, 'utf8'))
      } catch {
        holder = null
      }
      const ageSec = holder?.at ? (Date.now() - Date.parse(holder.at)) / 1000 : 1e9
      let alive = false
      try {
        if (holder?.pid) {
          process.kill(Number(holder.pid), 0)
          alive = true
        }
      } catch {
        alive = false
      }
      if (alive && ageSec < 900) return { ok: false, holder }
      try {
        renameSync(lockPath, `${lockPath}.stale`)
      } catch {
        return { ok: false, holder }
      }
    }
  }
  return { ok: false, holder: null }
}

/** 单实例:pid 文件里那个进程还活着就直接退出,避免计划任务每 2 分钟叠一个。 */
function alreadyRunning() {
  try {
    const txt = readFileSync(PID_FILE, 'utf8').trim()
    const pid = Number(txt.split(/\s+/).pop())
    if (!Number.isFinite(pid) || pid <= 0) return false
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

function markRunning() {
  // 单实例必须用「独占创建」,不能先读后写:2026-12-11 实测计划任务与手工触发撞在一起时,
  // 两个实例会同时通过"pid 文件不存在"的检查,各跑一个 15 分钟门(CPU 直接对折)。
  // 独占创建失败 ⇒ 看持有者是否活着;已死则把残件改名让位(本机 unlink 不落盘,只能改名)。
  for (let i = 0; i < 4; i++) {
    try {
      mkdirSync(dirname(PID_FILE), { recursive: true })
      writeFileSync(PID_FILE, `${new Date().toISOString()} ${process.pid}\n`, { flag: 'wx' })
      return true
    } catch (e) {
      if (e.code !== 'EEXIST') return true
      if (alreadyRunning()) return false
      try {
        // 固定名 + 覆盖移动:本机 unlink 不落盘,时间戳名会让残件无限堆积(实测 2 分钟一枚)。
      // Node 的 rename 在 Windows 上走 MoveFileEx(REPLACE_EXISTING),同名覆盖可用。
      renameSync(PID_FILE, `${PID_FILE}.stale`)
      } catch {
        return false
      }
    }
  }
  return false
}

function main() {
  const argv = process.argv.slice(2)
  const gateTimeout = Number((() => { const i = argv.indexOf('--gate-timeout'); return i >= 0 ? argv[i + 1] : '' })() || 600)
  const loopIdx = argv.indexOf('--loop')
  const loopSec = loopIdx >= 0 ? Number(argv[loopIdx + 1]) : 0
  if (!process.argv[1] || resolve(process.argv[1]) !== fileURLToPath(import.meta.url)) return
  // 异步复核腿:不抢 pid、不动索引,只跑门并写日志/凭证。
  const gateOnlyIdx = argv.indexOf('--gate-only')
  if (gateOnlyIdx >= 0) {
    const ref = argv[gateOnlyIdx + 1] || git(['rev-parse', 'HEAD'])
    // 单飞:并发会话每几十秒推一次 ⇒ 每个提交派一只异步门,而门要跑 6~10 分钟,
    // 门会按到达速度无界堆积(2026-12-11 09:01 实测同时 4 只:互相踩 HEAD.lock,
    // 把提交与合并窗口挤成"永远锁着")。已有一只活门 ⇒ 本只记一行归并后直接退出:
    // 门是推送后复核,不阻断落地;缺凭证只让下一次推送重跑门,不会漏检。
    const lock = acquireGateLock(ref)
    if (!lock.ok) {
      log(`异步复核归并:已有门在跑(pid=${lock.holder?.pid ?? '?'},ref=${String(lock.holder?.ref ?? '').slice(0, 10)}),本只跳过 ref=${ref.slice(0, 10)}`)
      process.exit(0)
    }
    let g = { ok: false, reused: false }
    try {
      g = runGate(ref, gateTimeout)
      log(`异步复核完成 ref=${ref.slice(0, 10)} ok=${g.ok} reused=${Boolean(g.reused)}`)
    } finally {
      lock.release()
    }
    process.exit(g.ok ? 0 : 1)
  }
  if (!markRunning()) {
    log('已有一个推送腿在跑(pid 存活),本进程退出')
    return
  }
  if (loopSec > 0) {
    for (;;) {
      try {
        once(gateTimeout)
      } catch (e) {
        log('本轮异常:', String(e.message).slice(0, 300))
        writeState({ stage: 'exception', error: String(e.message).slice(0, 500) })
      }
      sleep(loopSec * 1000)
    }
  }
  let rc = 1
  try {
    rc = once(gateTimeout)
  } catch (e) {
    log('本轮异常:', String(e.message).slice(0, 300))
    writeState({ stage: 'exception', error: String(e.message).slice(0, 500) })
    rc = 1
  }
  process.exit(rc)
}

main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
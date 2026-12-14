#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * push-dual — 双远端同 SHA 收口（2026-12-05 立，P2-2/P2-3）。
 *
 * 立因：`git-push-guard` 只认 origin。L3 的判定是「提交→结票→双远端」，
 * 只推 origin 时 gitee 仍是旧 sha，账面上却会写成推送成功。本器把
 * 「origin 已推」当作前置，只补 gitee，并在推送后回读两端，逐 sha 相等
 * 才写回执；不等则重试一轮，仍不等记 `push-blocked`，不冒充成功。
 *
 * 边界：本器不跑提交门（门在 `git-push-guard` 里），也不强推、不改写历史。
 * 非快进由远端自己拒绝，本器只如实记 blocked。
 *
 * 用法：
 *   node scripts/push-dual.mjs --verify          # 只读两端，不推
 *   node scripts/push-dual.mjs --apply [--json]  # origin 已推时补 gitee，写回执
 *   node scripts/push-dual.mjs --self-test
 * 退出码：0=两端与本地同 sha / 3=push-blocked / 2=未判定（取不到 sha）
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { acquireSync, releaseSync } from './git-write-lock.mjs'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const RECEIPT_DIR = join(ROOT, '.ihui-agent', 'state', 'push-receipts')
const PENDING_DIR = join(ROOT, '.ihui-agent', 'state', 'push-pending')
const BLOCKED_FILE = join(ROOT, '.ihui-agent', 'state', 'push-blocked.json')

export function parseLsRemote(text = '') {
  const line = String(text)
    .split('\n')
    .map((x) => x.trim())
    .find((x) => x.endsWith('\trefs/heads/main'))
  if (!line) return null
  const sha = line.split('\t')[0]
  return /^[0-9a-f]{40}$/.test(sha) ? sha : null
}

/**
 * 纯判据：不给结论留模糊地带。
 *
 * 2026-12-14 扩字段（不改 ok 语义）：`ok` 仍然只在两端同 sha 时为 true，
 * 但额外给出 `delivered`（至少一个远端已收到 local）与 `pending`（还差谁）。
 * 立因（实测 12-03~12-14，54 次失败里 26 次卡在推送）：GitHub 出口一抖，
 * `origin` 读不到 ⇒ 旧逻辑直接短路，连 gitee 一次都不推 ⇒ 两个远端同时停在旧 sha，
 * 代码只剩本机一份，却把整轮记成"自治环失败"。判据要能区分"交付没达成"与
 * "一个远端不可达、另一个已收"，否则备份腿被最脆弱的那条腿拖着一起死。
 */
export function judgeDual({ local, origin, gitee } = {}) {
  const pendingOf = (o, g) => [...(o === local ? [] : ['origin']), ...(g === local ? [] : ['gitee'])]
  if (!local)
    return { ok: false, code: 'local-unknown', delivered: false, pending: ['origin', 'gitee'] }
  if (!origin)
    return {
      ok: false,
      code: 'origin-unknown',
      delivered: gitee === local,
      pending: pendingOf(null, gitee),
    }
  if (!gitee)
    return {
      ok: false,
      code: 'gitee-unknown',
      delivered: origin === local,
      pending: pendingOf(origin, null),
    }
  if (origin !== local)
    return {
      ok: false,
      code: 'origin-behind',
      detail: `${origin.slice(0, 12)} != ${local.slice(0, 12)}`,
      delivered: gitee === local,
      pending: pendingOf(origin, gitee),
    }
  if (gitee !== local)
    return {
      ok: false,
      code: 'gitee-behind',
      detail: `${gitee.slice(0, 12)} != ${local.slice(0, 12)}`,
      delivered: origin === local,
      pending: pendingOf(origin, gitee),
    }
  return { ok: true, code: 'same-sha', delivered: true, pending: [] }
}

function defaultRun(args, { env = {}, timeoutMs = 120_000 } = {}) {
  const r = spawnSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: timeoutMs,
    windowsHide: true,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  return {
    status: r.status,
    stdout: r.stdout ?? '',
    stderr: r.stderr ?? '',
    error: r.error ?? null,
  }
}

function readLocal(run) {
  // 2026-12-08 修:判据基准恒为「推送目标」refs/heads/main,不再读 HEAD。
  // 立因(现读实测):本机工作区自 2026-12-07 22:53 起停在 wip/local-dirty-20261207-225357
  // 隔离分支,而 push-dual 的推送目标恒为 main ⇒ HEAD(wip) ≠ main ⇒ judgeDual 每一轮
  // 都判 origin-behind,autonomy-cycle 便一路"整环成功",实际上一个提交都没推上去 ——
  // 这就是 12-08 多轮空转、改动永远到不了线上的物理原因。
  // main 尚未建立(全新仓库首次推送)时才回落 HEAD,避免把首次推送判成 local-unknown。
  const ref = run(['rev-parse', '--verify', 'refs/heads/main'])
  const shaRef = String(ref.stdout).trim()
  if (ref.status === 0 && /^[0-9a-f]{40}$/.test(shaRef)) return shaRef
  const r = run(['rev-parse', 'HEAD'])
  const sha = String(r.stdout).trim()
  return r.status === 0 && /^[0-9a-f]{40}$/.test(sha) ? sha : null
}

/**
 * 读远端 tip。
 *
 * 2026-12-14 加重试：原来一次 `git ls-remote` 超时就判 "读不到"，而 GitHub 出口
 * 的抖动是秒级的 —— 实测同一分钟内 `ls-remote origin` 先成功(返回 82a1794)、
 * 紧接着 push-dual 里再读就是 null。一次抖动就被当成"远端不可达"，会把整轮
 * 记成失败。现在 3 次、间隔 2s/5s；仍读不到才返回 null（真不可达）。
 * 判据不变：拿不到 sha 就是拿不到，不猜、不拿上次的值冒充。
 */
function readRemote(run, remote, { attempts = 3, waits = [2000, 5000] } = {}) {
  for (let i = 0; i < attempts; i++) {
    const r = run(['ls-remote', remote, 'refs/heads/main'], { timeoutMs: 60_000 })
    if (r.status === 0) return parseLsRemote(r.stdout)
    if (i < attempts - 1) {
      const ms = Number(waits[i] ?? waits[waits.length - 1]) || 0
      if (ms > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
    }
  }
  return null
}

/**
 * 本地提交是否已全部进远端历史。
 *
 * 2026-12-14 立（实测）：`push-merge-main` 在远端造的合并提交会让 origin 的 sha
 * 永远不等于本地 HEAD —— 12-14 22:33 实跑就是 `local=797f0fd / origin=18daf391`。
 * 只比 sha 相等，合并落地后每一轮都会被判"origin 落后"，而降级判定又要求
 * `originOk` ⇒ 死循环。判"代码有没有进去"才是对的：local 是 origin 的祖先，
 * 说明本地每一条提交都已在远端历史里，远端只是多了合并/别人的提交。
 */
function isAncestor(run, ancestor, descendant) {
  if (!ancestor || !descendant || ancestor === descendant) return false
  // 2026-12-14 补：远端 sha 往往还没进本地对象库（并发腿刚推的，实测 15 秒内
  // origin 从 9f81a0d 跳到 38b3ed9），此时 `merge-base` 直接报 Not a valid commit name
  // ⇒ 返回非 0 ⇒ 被误判成"不是祖先"。先 cat-file 探一次，缺了就 fetch 一次再判。
  // fetch 是只读的、幂等的，不改工作树、不改本地分支。
  const has = run(['cat-file', '-e', descendant], { timeoutMs: 15_000 })
  if (has.status !== 0) {
    run(['fetch', 'origin', 'main'], { timeoutMs: 120_000 })
  }
  const r = run(['merge-base', '--is-ancestor', ancestor, descendant], { timeoutMs: 30_000 })
  return r.status === 0
}

function writeReceipt(sha, payload, dir = RECEIPT_DIR) {
  mkdirSync(dir, { recursive: true })
  const file = join(dir, `dual-${sha.slice(0, 12)}.json`)
  writeFileSync(file, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
  return file
}

function writeBlocked(payload, file = BLOCKED_FILE) {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
}

/**
 * 待补队列：交付已达成（至少一个远端同 sha），但有远端没收到。
 * 与 blocked 的区别是「要不要人管」——blocked 是"一个都没推出去"，要人看；
 * pending 是"备份已落地、差一条腿"，等出口恢复自动补推即可。
 */
function writePending(sha, payload, dir = PENDING_DIR) {
  mkdirSync(dir, { recursive: true })
  const file = join(dir, `pending-${sha.slice(0, 12)}.json`)
  writeFileSync(file, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
  return file
}

/**
 * 复核+补推。`run` 可注入，自检不碰真远端。
 * 前置：origin 必须已等于 local；否则说明调用方没跑推送门，直接 blocked。
 */
export function applyDual({
  run = defaultRun,
  now = () => new Date().toISOString(),
  retryWaitMs = 0,
  receiptDir = RECEIPT_DIR,
  pendingDir = PENDING_DIR,
  blockedFile = BLOCKED_FILE,
} = {}) {
  const local = readLocal(run)
  if (!local) return { ok: false, code: 'local-unknown' }
  const before = { local, origin: readRemote(run, 'origin'), gitee: readRemote(run, 'gitee') }
  const first = judgeDual(before)
  const pushed = []
  // 2026-12-14: gitee 是独立备份腿，不再挂在 origin 的结论上。
  // 旧逻辑只在 `gitee-behind` 时推 gitee；一旦 origin 不可达（origin-unknown）或落后
  // （origin-behind）就提前返回，gitee 一次都不推 ⇒ 两个远端同时停在旧 sha。
  // 现口径：只要 gitee 还没到 local 就先推；origin 那条腿走它自己的收敛器。
  if (before.gitee !== local) {
    const r = run(['push', 'gitee', 'main'], { env: { PUSH_WINDOW: '1' }, timeoutMs: 180_000 })
    pushed.push({ remote: 'gitee', status: r.status, tail: `${r.stderr || r.stdout}`.slice(-400) })
  }
  // 合并提交形态：远端 sha 领先，但本地每条提交都已在远端历史里 ⇒ 不是"落后"，继续走正常回读。
  const originContainsLocal =
    first.code === 'origin-behind' && isAncestor(run, local, before.origin)
  if (first.code === 'origin-behind' && !originContainsLocal) {
    const giteeNow = readRemote(run, 'gitee')
    writeBlocked({ ts: now(), ...before, code: first.code, detail: first.detail }, blockedFile)
    return {
      ok: false,
      code: first.code,
      detail: first.detail,
      before,
      pushed,
      giteeOk: giteeNow === local,
      delivered: giteeNow === local,
      pending: giteeNow === local ? ['origin'] : ['origin', 'gitee'],
    }
  }

  const readBack = () => ({
    local,
    origin: readRemote(run, 'origin'),
    gitee: readRemote(run, 'gitee'),
  })
  let after = readBack()
  let verdict = judgeDual(after)
  let attempts = 1
  if (!verdict.ok && retryWaitMs > 0) {
    const until = Date.now() + retryWaitMs
    while (!verdict.ok && Date.now() < until) {
      // 远端回读有传播延迟，等的是读一致，不是再推一次。
      const wait = Math.min(3000, until - Date.now())
      if (wait > 0) {
        const t = Date.now() + wait
        while (Date.now() < t) {
          // 自检注入 retryWaitMs=0，不会走到这里；生产只做短睡。
          Atomics.wait(
            new Int32Array(new SharedArrayBuffer(4)),
            0,
            0,
            Math.min(200, t - Date.now()),
          )
        }
      }
      after = readBack()
      verdict = judgeDual(after)
      attempts += 1
    }
  }

  // 判据统一（2026-12-14 实测踩到）：远端被并发腿推进出合并提交后，远端 sha 永远不等于
  // 本地 sha，但本地每条提交都已在远端历史里。旧代码只给 origin 做了祖先判定，gitee 仍用
  // 等值判定 ⇒ 两端其实同 sha 且都含本次提交时，回执仍报 giteeOk=false + pending:['gitee']，
  // 上层按"没交付"记一次失败。两端必须同一口径。
  const aheadOf = (sha) => Boolean(sha) && isAncestor(run, local, String(sha))
  let giteeOk = after.gitee === local || aheadOf(after.gitee)
  let originOk = after.origin === local || aheadOf(after.origin)
  if (!verdict.ok && originOk) {
    verdict = {
      ok: false,
      code: 'origin-ahead',
      detail: `${String(after.origin).slice(0, 12)} 已含 ${local.slice(0, 12)}`,
      delivered: true,
      pending: giteeOk ? [] : ['gitee'],
    }
  } else if (!verdict.ok && giteeOk) {
    verdict = {
      ok: false,
      code: 'gitee-ahead',
      detail: `${String(after.gitee).slice(0, 12)} 已含 ${local.slice(0, 12)}`,
      delivered: true,
      pending: ['origin'],
    }
  }
  const receipt = {
    ts: now(),
    kind: 'dual-remote-receipt/v1',
    ...after,
    ok: verdict.ok,
    code: verdict.code,
    detail: verdict.detail ?? null,
    delivered: giteeOk || originOk,
    giteeOk,
    originOk,
    pending: [...(originOk ? [] : ['origin']), ...(giteeOk ? [] : ['gitee'])],
    pushed,
    attempts,
  }
  // 2026-12-14: 交付已达成（至少一个远端同 sha）就留回执，只差的那条腿挂 pending 等补推；
  // 一个远端都没收到才写 blocked。旧口径只在 ok=true 时写回执，于是 origin 一断就把
  // "gitee 已经收到、代码有两份"也记成一次失败。
  if (verdict.ok || receipt.delivered) {
    receipt.receiptPath = writeReceipt(after.local, receipt, receiptDir)
    if (!verdict.ok && receipt.pending.length) {
      receipt.pendingPath = writePending(after.local, receipt, pendingDir)
    }
  } else {
    writeBlocked(receipt, blockedFile)
  }
  return { ...receipt, before }
}

function selfTest() {
  const cases = []
  const assert = (name, cond) => {
    cases.push({ name, ok: Boolean(cond) })
    console.log(`${cond ? 'ok' : 'FAIL'} ${name}`)
  }
  const sha = (n) => String(n).repeat(40).slice(0, 40)
  const a = sha('a')
  const b = sha('b')
  assert('两端同 sha ⇒ same-sha', judgeDual({ local: a, origin: a, gitee: a }).code === 'same-sha')
  assert(
    'origin 落后 ⇒ origin-behind',
    judgeDual({ local: a, origin: b, gitee: a }).code === 'origin-behind',
  )
  assert(
    'gitee 落后 ⇒ gitee-behind',
    judgeDual({ local: a, origin: a, gitee: b }).code === 'gitee-behind',
  )
  assert(
    '空 sha ⇒ 未判定',
    judgeDual({ local: a, origin: null, gitee: a }).code === 'origin-unknown',
  )
  assert('ls-remote 行解析', parseLsRemote(`${a}\trefs/heads/main\n`) === a)
  assert('畸形 sha 不冒充', parseLsRemote(`zzz\trefs/heads/main\n`) === null)

  // 注入 runner：origin 已同、gitee 落后一次，push 后回读同 sha。
  const state = { origin: a, gitee: b, pushes: 0 }
  const fake = (args) => {
    if (args[0] === 'rev-parse') return { status: 0, stdout: `${a}\n`, stderr: '' }
    if (args[0] === 'ls-remote') {
      const remote = args[1]
      return { status: 0, stdout: `${state[remote]}\trefs/heads/main\n`, stderr: '' }
    }
    if (args[0] === 'push' && args[1] === 'gitee') {
      state.pushes += 1
      state.gitee = a
      return { status: 0, stdout: '', stderr: '' }
    }
    return { status: 1, stdout: '', stderr: 'unexpected' }
  }
  const tmp = mkdtempSync(join(tmpdir(), 'push-dual-selftest-'))
  const receiptDir = join(tmp, 'receipts')
  const blockedFile = join(tmp, 'blocked.json')
  const r = applyDual({ run: fake, now: () => '2026-12-05T00:00:00.000Z', receiptDir, blockedFile })
  assert('gitee 落后 ⇒ 补推一次后同 sha', r.ok && state.pushes === 1 && r.code === 'same-sha')
  assert('回执路径按 sha 命名', String(r.receiptPath).includes(`dual-${a.slice(0, 12)}.json`))

  // origin 落后 ⇒ 不补 gitee、直接 blocked。
  const fake2 = (args) => {
    if (args[0] === 'rev-parse') return { status: 0, stdout: `${a}\n`, stderr: '' }
    if (args[0] === 'ls-remote') return { status: 0, stdout: `${b}\trefs/heads/main\n`, stderr: '' }
    // 关键：新加的祖先判定必须拿到"不是祖先"的答案。旧写的兜底 `status: 0`
    // 会让 merge-base 一律返回 0，把"远端落后"误读成"远端已包含"。
    if (args[0] === 'merge-base') return { status: 1, stdout: '', stderr: '' }
    return { status: 0, stdout: '', stderr: '' }
  }
  const r2 = applyDual({
    run: fake2,
    now: () => '2026-12-05T00:00:00.000Z',
    receiptDir,
    blockedFile,
  })
  assert('origin 落后 ⇒ 不越推、判 blocked', r2.ok === false && r2.code === 'origin-behind')

  // 合并提交形态（2026-12-14 实跑 797f0fd vs 18daf391）：远端 sha 领先，但本地已是其祖先
  // ⇒ 交付已达成，判 origin-ahead + delivered，不再每轮被"sha 不相等"卡死。
  const fake3 = (args) => {
    if (args[0] === 'rev-parse') return { status: 0, stdout: `${a}\n`, stderr: '' }
    if (args[0] === 'ls-remote') return { status: 0, stdout: `${b}\trefs/heads/main\n`, stderr: '' }
    if (args[0] === 'merge-base') return { status: 0, stdout: '', stderr: '' }
    return { status: 0, stdout: '', stderr: '' }
  }
  const r3 = applyDual({
    run: fake3,
    now: () => '2026-12-05T00:00:00.000Z',
    receiptDir,
    blockedFile,
  })
  assert(
    '合并提交 ⇒ origin-ahead 且 delivered',
    r3.code === 'origin-ahead' && r3.delivered === true && r3.originOk === true,
  )

  const bad = cases.filter((c) => !c.ok)
  rmSync(tmp, { recursive: true, force: true })
  console.log(
    `\npush-dual self-test: ${bad.length === 0 ? '全绿' : `${bad.length} 红`} (${cases.length - bad.length}/${cases.length})`,
  )
  return bad.length === 0 ? 0 : 1
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTest()
  // 2026-12-15 接线：--apply 会对 gitee 做真实推送（ls-remote + push），
  // 与另几条自动同步腿抢 ref 锁；统一走仓库写锁，只读模式（--verify）不拿锁。
  if (argv.includes('--apply')) {
    try {
      acquireSync('push-dual', { waitMs: 150_000 })
    } catch (e) {
      console.error(`[push-dual] ${e.message}`)
      process.exitCode = 2
      return
    }
    process.on('exit', () => releaseSync())
  }
  const apply = argv.includes('--apply')
  const json = argv.includes('--json')
  const result = apply
    ? applyDual({ retryWaitMs: 15_000 })
    : (() => {
        const local = readLocal(defaultRun)
        const origin = local ? readRemote(defaultRun, 'origin') : null
        const gitee = local ? readRemote(defaultRun, 'gitee') : null
        return { ...judgeDual({ local, origin, gitee }), local, origin, gitee, applied: false }
      })()
  if (json) console.log(JSON.stringify(result, null, 2))
  else console.log(`push-dual: ${result.code}${result.detail ? ` (${result.detail})` : ''}`)
  if (result.ok) return 0
  return result.code === 'origin-unknown' ||
    result.code === 'gitee-unknown' ||
    result.code === 'local-unknown'
    ? 2
    : 3
}

try {
  process.exitCode = main()
} catch (e) {
  console.error(`❌ push-dual: ${e?.message ?? e}`)
  process.exitCode = 2
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

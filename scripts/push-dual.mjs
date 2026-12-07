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

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const RECEIPT_DIR = join(ROOT, '.ihui-agent', 'state', 'push-receipts')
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

/** 纯判据：不给结论留模糊地带。 */
export function judgeDual({ local, origin, gitee } = {}) {
  if (!local) return { ok: false, code: 'local-unknown' }
  if (!origin) return { ok: false, code: 'origin-unknown' }
  if (!gitee) return { ok: false, code: 'gitee-unknown' }
  if (origin !== local)
    return {
      ok: false,
      code: 'origin-behind',
      detail: `${origin.slice(0, 12)} != ${local.slice(0, 12)}`,
    }
  if (gitee !== local)
    return {
      ok: false,
      code: 'gitee-behind',
      detail: `${gitee.slice(0, 12)} != ${local.slice(0, 12)}`,
    }
  return { ok: true, code: 'same-sha' }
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

function readRemote(run, remote) {
  const r = run(['ls-remote', remote, 'refs/heads/main'], { timeoutMs: 60_000 })
  return r.status === 0 ? parseLsRemote(r.stdout) : null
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
 * 复核+补推。`run` 可注入，自检不碰真远端。
 * 前置：origin 必须已等于 local；否则说明调用方没跑推送门，直接 blocked。
 */
export function applyDual({
  run = defaultRun,
  now = () => new Date().toISOString(),
  retryWaitMs = 0,
  receiptDir = RECEIPT_DIR,
  blockedFile = BLOCKED_FILE,
} = {}) {
  const local = readLocal(run)
  if (!local) return { ok: false, code: 'local-unknown' }
  const before = { local, origin: readRemote(run, 'origin'), gitee: readRemote(run, 'gitee') }
  const first = judgeDual(before)
  const pushed = []
  if (first.code === 'origin-behind') {
    writeBlocked({ ts: now(), ...before, code: first.code, detail: first.detail }, blockedFile)
    return { ok: false, code: first.code, detail: first.detail, before, pushed }
  }
  if (first.code === 'gitee-behind') {
    const r = run(['push', 'gitee', 'main'], { env: { PUSH_WINDOW: '1' }, timeoutMs: 180_000 })
    pushed.push({ remote: 'gitee', status: r.status, tail: `${r.stderr || r.stdout}`.slice(-400) })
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

  const receipt = {
    ts: now(),
    kind: 'dual-remote-receipt/v1',
    ...after,
    ok: verdict.ok,
    code: verdict.code,
    detail: verdict.detail ?? null,
    pushed,
    attempts,
  }
  if (verdict.ok) {
    receipt.receiptPath = writeReceipt(after.local, receipt, receiptDir)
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
    return { status: 0, stdout: '', stderr: '' }
  }
  const r2 = applyDual({
    run: fake2,
    now: () => '2026-12-05T00:00:00.000Z',
    receiptDir,
    blockedFile,
  })
  assert('origin 落后 ⇒ 不越推、判 blocked', r2.ok === false && r2.code === 'origin-behind')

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

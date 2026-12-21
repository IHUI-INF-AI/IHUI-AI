#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * mainline-sync.mjs — 单一主线同步器（对象空间，不碰工作区）
 *
 * 目标：先让 `origin/main` 与 `gitee/main` 逐 sha 相等（远端镜像），再处理本地：
 *   - 本地落后 ⇒ 只记账（工作区脏时绝不 checkout，避免拽走活跃改动）
 *   - 本地领先 ⇒ 推 origin + gitee
 *   - 本地分叉 ⇒ 交 `git-sync-converge.mjs`（仓内唯一合并器）
 * 远端两边分叉时，用 merge-tree 在对象空间合并后同时推两边；有真冲突就判 needs-human。
 *
 * 用法：
 *   node scripts/mainline-sync.mjs --once
 *   node scripts/mainline-sync.mjs --loop --interval=60
 *
 * 心跳：.ihui-agent/state/mainline-sync.heartbeat.json
 * 台账：.ihui-agent/state/mainline-sync.jsonl
 */
import { sleepSync } from './lib/script-utils.mjs'
import { spawnSync } from 'node:child_process'
import {
  appendFileSync,
  closeSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
// 仓库写锁（2026-12-15 接入）：本脚本原先只用自己的 mainline-sync.lock，
// 与人工腿的 land-file / push-dual 之间没有互斥，两者并发时仍会撞 index.lock
// 与 refs/*.lock（实测表现为 push 报 "Another git process seems to be running"）。
// 口径：推送这一段必须拿全仓写锁；拿不到就让出本轮，由下一轮 60 秒后重试。
import { acquireSync, releaseSync } from './git-write-lock.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..')
const BRANCH = 'main'
const REMOTES = ['origin', 'gitee']
const STATE_DIR = join(REPO, '.ihui-agent', 'state')
const LOCK = join(STATE_DIR, 'mainline-sync.lock')
const HEARTBEAT = join(STATE_DIR, 'mainline-sync.heartbeat.json')
const LEDGER = join(STATE_DIR, 'mainline-sync.jsonl')
const STALE_MS = 15 * 60 * 1000
// 2026-12-09:收敛器内部要跑归并/守门/推送等待,300s 是旧口径,实测常被 timeout 杀掉后
// 记成 converge-failed(rc=-1),而合并提交其实已经推进了本地 main —— 表现成"每 5 分钟失败一次、
// 本地永远领先远端"。上限抬到 20 分钟(env 可覆盖),并允许一轮失败后再重试一次。
const CONVERGE_TIMEOUT_MS = Math.max(
  300_000,
  Number(process.env.IHUI_MAINLINE_CONVERGE_TIMEOUT_MS ?? 1_200_000) || 1_200_000,
)
const CONVERGE_MAX_ATTEMPTS = 2
mkdirSync(STATE_DIR, { recursive: true })

function sh(cmd, args, timeout = 180_000) {
  return spawnSync(cmd, args, {
    cwd: REPO,
    encoding: 'utf8',
    windowsHide: true,
    timeout,
    maxBuffer: 30 * 1024 * 1024,
  })
}
const git = (args, timeout = 180_000) => sh('git', ['-C', REPO, ...args], timeout)
const out = (r) => ((r.stdout ?? '') + '\n' + (r.stderr ?? '')).toString().trim()

function pidAlive(pid) {
  if (!Number.isFinite(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return e.code === 'EPERM'
  }
}

function acquireLock(lockPath = LOCK) {
  if (existsSync(lockPath)) {
    const age = Date.now() - statSync(lockPath).mtimeMs
    let holder = {}
    try {
      holder = JSON.parse(readFileSync(lockPath, 'utf8'))
    } catch {
      /* 坏档按 stale */
    }
    if (holder.pid && pidAlive(Number(holder.pid)) && age < STALE_MS) {
      return { ok: false, why: `held by pid=${holder.pid} age=${Math.round(age / 1000)}s` }
    }
    try {
      unlinkSync(lockPath)
    } catch {
      /* 下轮再抢 */
    }
  }
  try {
    const fd = openSync(lockPath, 'wx')
    writeFileSync(
      lockPath,
      JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }),
    )
    closeSync(fd)
  } catch (e) {
    return { ok: false, why: `lock create failed: ${e.message}` }
  }
  return { ok: true }
}

function releaseLock(lockPath = LOCK) {
  try {
    const holder = JSON.parse(readFileSync(lockPath, 'utf8'))
    if (Number(holder.pid) === process.pid) unlinkSync(lockPath)
  } catch {
    /* 已被回收 */
  }
}

function commit(payload) {
  writeFileSync(
    HEARTBEAT,
    JSON.stringify({ ts: new Date().toISOString(), pid: process.pid, ...payload }, null, 2),
  )
  appendFileSync(LEDGER, JSON.stringify({ ts: new Date().toISOString(), ...payload }) + '\n')
}

function rev(revspec) {
  const r = git(['rev-parse', '--verify', '-q', revspec])
  return r.status === 0 ? out(r) : null
}

function isAncestor(a, b) {
  if (!a || !b) return false
  return git(['merge-base', '--is-ancestor', a, b], 60_000).status === 0
}

/**
 * 收敛重试判据(2026-12-09 立)。
 * 只回答"本轮退出后还要不要再跑一次":rc=0 不重试;已到上限不重试;其余重试一次。
 * 真正的失败归因(冲突/门红/超时)仍由 git-sync-converge 自己打印,本层零复算。
 */
function shouldRetryConverge({ rc, attempt, maxAttempts }) {
  if (rc === 0) return false
  if (!Number.isFinite(attempt) || !Number.isFinite(maxAttempts)) return false
  return attempt < maxAttempts
}

function fetchRemote(remote) {
  const r = git(['fetch', '--prune', remote, BRANCH], 240_000)
  return { remote, ok: r.status === 0, error: r.status === 0 ? undefined : out(r).slice(-400) }
}

/** 镜像推送：目标提交已在另一远端验过内容，这里只补镜像，不重复跑门。 */
function pushSha(remote, sha) {
  // 2026-12-15 接入全仓写锁：等 45 秒拿不到就放弃本轮（下一轮 60 秒后再来），
  // 绝不在人工腿持锁时硬撞 git。放弃只影响本轮时效，不影响正确性。
  try {
    acquireSync('mainline-sync:push', { repoRoot: REPO, waitMs: 45_000 })
  } catch (e) {
    return { remote, sha, ok: false, detail: `写锁等待超时，本轮跳过推送：${e.message}` }
  }
  try {
    const r = git(
      ['push', '--no-verify', '--porcelain', remote, `${sha}:refs/heads/${BRANCH}`],
      300_000,
    )
    return { remote, sha, ok: r.status === 0, detail: out(r).slice(-500) }
  } finally {
    releaseSync(REPO)
  }
}

function mergeRemoteTips(a, b) {
  let treeRaw = ''
  try {
    treeRaw = out(git(['merge-tree', '--write-tree', a, b], 120_000))
  } catch {
    treeRaw = ''
  }
  const tree = treeRaw.split(/\r?\n/)[0].trim()
  if (!/^[0-9a-f]{40,64}$/.test(tree)) {
    return { ok: false, conflict: true, detail: treeRaw.slice(0, 600) }
  }
  const m = out(
    git(
      ['commit-tree', tree, '-p', a, '-p', b, '-m', 'mirror: 双远端主线合一（对象空间）'],
      60_000,
    ),
  ).trim()
  if (!m) return { ok: false, conflict: false, detail: 'commit-tree failed' }
  return { ok: true, sha: m }
}

function remoteTips() {
  return {
    origin: rev(`refs/remotes/origin/${BRANCH}`),
    gitee: rev(`refs/remotes/gitee/${BRANCH}`),
  }
}

function syncRemotePair() {
  const acts = []
  for (let attempt = 0; attempt < 3; attempt++) {
    const tips = remoteTips()
    if (!tips.origin || !tips.gitee) return { acts, tips, ok: false }
    if (tips.origin === tips.gitee) return { acts, tips, ok: true }

    if (isAncestor(tips.gitee, tips.origin)) {
      const p = pushSha('gitee', tips.origin)
      acts.push({ action: 'mirror-origin->gitee', attempt, ...p })
      if (p.ok) continue
      fetchRemote('gitee')
      continue
    }
    if (isAncestor(tips.origin, tips.gitee)) {
      const p = pushSha('origin', tips.gitee)
      acts.push({ action: 'mirror-gitee->origin', attempt, ...p })
      if (p.ok) continue
      fetchRemote('origin')
      continue
    }

    const m = mergeRemoteTips(tips.origin, tips.gitee)
    if (!m.ok) return { acts, tips, ok: false, conflict: true, detail: m.detail }
    const pushed = [pushSha('origin', m.sha), pushSha('gitee', m.sha)]
    acts.push({ action: 'mirror-merge', attempt, sha: m.sha, pushed })
    if (pushed.every((p) => p.ok)) continue
    fetchRemote('origin')
    fetchRemote('gitee')
  }
  const tips = remoteTips()
  return { acts, tips, ok: tips.origin && tips.gitee && tips.origin === tips.gitee }
}

function runOnce(localMerge = false) {
  const t0 = Date.now()
  const lock = acquireLock()
  if (!lock.ok) {
    commit({ status: 'skip-locked', why: lock.why })
    return { status: 'skip-locked', why: lock.why }
  }
  try {
    const fetches = REMOTES.map(fetchRemote)
    let tips = remoteTips()
    // 2026-12-07 根因修复：主线同步的对象是 `main` 分支，不是当前工作树 HEAD。
    // 之前用 HEAD，工作树一旦停在 wip/* 分支，就会把 WIP 当成“本地主线”判成分叉并跳过，
    // 真正领先的 main 反而永远不被推送。这里固定读 refs/heads/main，缺失才退回 HEAD。
    let local = rev(`refs/heads/${BRANCH}`) || rev('HEAD')
    const dirty = (() => {
      const r = git(['status', '--porcelain', '-uno'], 60_000)
      return out(r) ? out(r).split(/\r?\n/).length : 0
    })()
    const payload = { local, dirty, remotes: tips, fetch: fetches }
    const actions = []

    // 1) 双远端逐 sha：先做远端镜像，不受本地工作区影响
    if (tips.origin && tips.gitee && tips.origin !== tips.gitee) {
      const pair = syncRemotePair()
      actions.push(...pair.acts)
      if (pair.conflict) {
        const res = {
          ...payload,
          actions,
          status: 'remote-diverged-needs-human',
          detail: pair.detail,
        }
        commit(res)
        return res
      }
      tips = pair.tips
    }

    // 2) 本地与远端
    if (local && tips.origin && local !== tips.origin) {
      if (isAncestor(local, tips.origin)) {
        // 2026-12-08 补:本地落后的处置分两种,不能一律只记账。
        // 工作树停在 main 上时才怕 checkout 拽走活跃改动;停在 wip/* 等别的分支时,
        // 移动 refs/heads/main 不碰任何文件、不改 HEAD,可以安全快进。
        // 只记账的旧行为会让本地 main 永久滞后远端——工作树长期停在 WIP 分支的机器上,
        // 表现为“远端有、本地 main 没有”,看起来就像提交丢了。
        const headBranch = out(git(['rev-parse', '--abbrev-ref', 'HEAD'], 30_000))
        if (headBranch && headBranch !== BRANCH) {
          const u = git(['update-ref', `refs/heads/${BRANCH}`, tips.origin], 30_000)
          if (u.status === 0) {
            local = tips.origin
            actions.push({
              action: 'local-fast-forward',
              to: tips.origin,
              note: `工作树在 ${headBranch},只移动 ${BRANCH} 引用,不 checkout`,
            })
          } else {
            actions.push({
              action: 'local-behind',
              note: `fast-forward 失败 rc=${u.status}`,
              to: tips.origin,
            })
          }
        } else {
          actions.push({
            action: 'local-behind',
            note: dirty > 0 ? `dirty=${dirty}，不改 HEAD` : 'main 已检出，留给部署/人工 ff',
            to: tips.origin,
          })
        }
      } else if (isAncestor(tips.origin, local)) {
        actions.push({
          action: 'push-local',
          origin: pushSha('origin', local),
          gitee: pushSha('gitee', local),
        })
      } else {
        if (!localMerge) {
          actions.push({
            action: 'local-diverged-skip',
            note: '默认只守远端镜像；本地合并走 --local-merge',
          })
        } else {
          // 2026-12-08 实测事故: 本地 main 有一枚未推提交时收敛器把 main 直接挪到 origin,
          // 那枚提交只留在 reflog 里(01:55:24 提交 de11fb3286 → 01:55:36 被挪回 471109910b)。
          // 这正是"提交白干"的现场,所以收敛后必须校验:本地旧 tip 若不在新 tip 的祖先链上,
          // 就先给它钉一条 rescue 分支(仓库禁止历史 tag,改用分支保住对象),再记账告警。
          const mainBefore = local
          let conv = null
          for (let attempt = 1; attempt <= CONVERGE_MAX_ATTEMPTS; attempt++) {
            const t0 = Date.now()
            const r = sh(
              process.execPath,
              ['scripts/git-sync-converge.mjs', '--branch', BRANCH, '--rounds', '2'],
              CONVERGE_TIMEOUT_MS,
            )
            conv = r
            actions.push({
              action: 'converge-local-origin',
              attempt,
              rc: r.status,
              signal: r.signal ?? null,
              errorCode: r.error?.code ?? null,
              elapsedMs: Date.now() - t0,
              tail: out(r).slice(-800),
            })
            if (!shouldRetryConverge({ rc: r.status, attempt, maxAttempts: CONVERGE_MAX_ATTEMPTS }))
              break
            actions.push({
              action: 'converge-retry',
              attempt,
              why: `首轮未收敛(rc=${r.status}${r.error?.code ? `/${r.error.code}` : ''}),退避 5s 后重跑`,
            })
            console.error(`⚠ 收敛第 ${attempt} 轮未成功(rc=${r.status}) ⇒ 5s 后重试一次`)
            sleepSync(5_000)
          }
          const mainAfter = rev(`refs/heads/${BRANCH}`)
          if (
            mainBefore &&
            mainAfter &&
            mainBefore !== mainAfter &&
            !isAncestor(mainBefore, mainAfter)
          ) {
            const rescueRef = `refs/heads/rescue/main-dropped-${mainBefore.slice(0, 12)}`
            const r = git(['update-ref', rescueRef, mainBefore], 30_000)
            actions.push({
              action: 'converge-dropped-local-main',
              from: mainBefore,
              to: mainAfter,
              rescued: r.status === 0 ? rescueRef : '',
              note: '收敛把本地 main 的未推提交丢在 reflog 外;已用 rescue 分支保住,须人工挑回主线',
            })
          }
          if (conv?.status !== 0) {
            const res = {
              ...payload,
              actions,
              status: 'converge-failed',
              convergeFailure: {
                rc: conv?.status ?? null,
                signal: conv?.signal ?? null,
                errorCode: conv?.error?.code ?? null,
                attempts: actions.filter((a) => a.action === 'converge-local-origin').length,
              },
            }
            commit(res)
            return res
          }
          tips = remoteTips()
          if (tips.origin && tips.gitee && tips.origin !== tips.gitee) {
            actions.push({ action: 'gitee-after-converge', ...pushSha('gitee', tips.origin) })
          }
        }
      }
    }

    tips = remoteTips()
    const remoteParity = tips.origin && tips.gitee && tips.origin === tips.gitee
    const localParity = local && tips.origin && local === tips.origin
    const res = {
      ...payload,
      remotes: tips,
      actions,
      status:
        remoteParity && localParity
          ? 'in-sync'
          : remoteParity
            ? 'remote-synced-local-lag'
            : 'remote-out-of-sync',
      elapsedMs: Date.now() - t0,
    }
    commit(res)
    return res
  } finally {
    releaseLock()
  }
}

/**
 * --self-test：纯离线自检锁语义（正常/拒绝/幂等），不联网、不碰工作区。
 * 正常(锁定→拒绝→释放→再锁成功) / 幂等(重复释放不抛) / stale 回收(死 pid) / 坏档容错。
 * 任一断言失败 ⇒ 进程退出码 1；全绿 ⇒ 0。
 */
function runSelfTest() {
  const results = []
  const ok = (name, cond, detail) => results.push({ name, pass: !!cond, detail: detail ?? '' })
  const tmp = mkdtempSync(join(tmpdir(), 'mainline-sync-selftest-'))
  const lockPath = join(tmp, 'test.lock')
  try {
    // 1) 正常：首次获取成功，且锁落盘带有本进程 pid
    const first = acquireLock(lockPath)
    ok('acquire-fresh-succeeds', first.ok === true, JSON.stringify(first))
    ok('lock-file-created', existsSync(lockPath), lockPath)
    let holder = {}
    try {
      holder = JSON.parse(readFileSync(lockPath, 'utf8'))
    } catch {
      holder = {}
    }
    ok(
      'lock-records-own-pid',
      Number(holder.pid) === process.pid,
      `pid=${holder.pid} expected=${process.pid}`,
    )

    // 2) 拒绝：锁被同一存活 pid 持有时不得重复获取
    const second = acquireLock(lockPath)
    ok(
      'acquire-when-held-rejected',
      second.ok === false && /held by pid=/.test(second.why || ''),
      JSON.stringify(second),
    )

    // 3) 幂等：释放锁后文件消失；重复释放不抛异常；释放后再次获取成功
    releaseLock(lockPath)
    ok('release-removes-lock', !existsSync(lockPath), 'after release')
    let repeatThrew = false
    try {
      releaseLock(lockPath)
    } catch {
      repeatThrew = true
    }
    ok('release-idempotent-no-throw', repeatThrew === false, 'second release')
    const third = acquireLock(lockPath)
    ok('reacquire-after-release-succeeds', third.ok === true, JSON.stringify(third))
    releaseLock(lockPath)

    // 4) stale 回收：死 pid(极大且不存活) 的锁应被回收并可重新获取
    writeFileSync(
      lockPath,
      JSON.stringify({ pid: 2147483646, startedAt: new Date(0).toISOString() }),
    )
    ok('stale-pid-not-alive', pidAlive(2147483646) === false, 'sanity')
    const stale = acquireLock(lockPath)
    ok('stale-lock-reclaimed', stale.ok === true, JSON.stringify(stale))
    releaseLock(lockPath)

    // 5) 坏档容错：非法 JSON 视作 stale，可重新获取
    writeFileSync(lockPath, '{ not-json')
    const broken = acquireLock(lockPath)
    ok('corrupt-lock-reclaimed', broken.ok === true, JSON.stringify(broken))
    releaseLock(lockPath)
    // 6) 收敛重试判据(2026-12-09):成功不重试 / 失败在额度内重试 / 到上限不重试
    ok(
      'converge-retry-success-no',
      shouldRetryConverge({ rc: 0, attempt: 1, maxAttempts: 2 }) === false,
    )
    ok(
      'converge-retry-fail-yes',
      shouldRetryConverge({ rc: 1, attempt: 1, maxAttempts: 2 }) === true,
    )
    ok(
      'converge-retry-limit-no',
      shouldRetryConverge({ rc: 1, attempt: 2, maxAttempts: 2 }) === false,
    )
    ok(
      'converge-retry-nan-no',
      shouldRetryConverge({ rc: null, attempt: 'x', maxAttempts: 2 }) === false,
    )
  } catch (e) {
    ok('no-unexpected-throw', false, e && e.stack ? e.stack : String(e))
  } finally {
    try {
      rmSync(tmp, { recursive: true, force: true })
    } catch {
      /* 清理失败不影响判定 */
    }
  }
  const failed = results.filter((r) => !r.pass)
  for (const r of results) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ' :: ' + r.detail : ''}`)
  }
  console.log(
    `\n${failed.length === 0 ? 'ALL GREEN' : 'FAILED'} ${results.length - failed.length}/${results.length}`,
  )
  return failed.length === 0 ? 0 : 1
}

function main() {
  const argv = process.argv.slice(2)
  const loop = argv.includes('--loop')
  const localMerge = argv.includes('--local-merge')
  const interval = Math.max(
    20,
    Number(argv.find((a) => a.startsWith('--interval='))?.split('=')[1] ?? 60) || 60,
  )
  if (argv.includes('--self-test')) process.exit(runSelfTest())
  if (!loop) {
    const res = runOnce(localMerge)
    console.log(JSON.stringify(res, null, 2))
    process.exit(['converge-failed', 'remote-diverged-needs-human'].includes(res.status) ? 1 : 0)
  }
  let stopping = false
  process.on('SIGINT', () => (stopping = true))
  process.on('SIGTERM', () => (stopping = true))
  const tick = () => {
    if (stopping) process.exit(0)
    try {
      const res = runOnce(localMerge)
      console.log(`[mainline-sync] ${new Date().toISOString()} ${res.status}`)
    } catch (e) {
      console.error('[mainline-sync] cycle error', e && e.stack ? e.stack : e)
    }
    setTimeout(tick, interval * 1000)
  }
  tick()
}

main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

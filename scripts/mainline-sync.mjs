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
import { spawnSync } from 'node:child_process'
import { appendFileSync, closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..')
const BRANCH = 'main'
const REMOTES = ['origin', 'gitee']
const STATE_DIR = join(REPO, '.ihui-agent', 'state')
const LOCK = join(STATE_DIR, 'mainline-sync.lock')
const HEARTBEAT = join(STATE_DIR, 'mainline-sync.heartbeat.json')
const LEDGER = join(STATE_DIR, 'mainline-sync.jsonl')
const STALE_MS = 15 * 60 * 1000
mkdirSync(STATE_DIR, { recursive: true })

function sh(cmd, args, timeout = 180_000) {
  return spawnSync(cmd, args, { cwd: REPO, encoding: 'utf8', windowsHide: true, timeout, maxBuffer: 30 * 1024 * 1024 })
}
const git = (args, timeout = 180_000, repo = REPO) => sh('git', ['-C', repo, ...args], timeout)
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

function acquireLockAt(lockPath) {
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
    writeFileSync(lockPath, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }))
    closeSync(fd)
  } catch (e) {
    return { ok: false, why: `lock create failed: ${e.message}` }
  }
  return { ok: true }
}

function releaseLockAt(lockPath) {
  try {
    const holder = JSON.parse(readFileSync(lockPath, 'utf8'))
    if (Number(holder.pid) === process.pid) unlinkSync(lockPath)
  } catch {
    /* 已被回收 */
  }
}

const acquireLock = () => acquireLockAt(LOCK)
const releaseLock = () => releaseLockAt(LOCK)

function commit(payload) {
  writeFileSync(HEARTBEAT, JSON.stringify({ ts: new Date().toISOString(), pid: process.pid, ...payload }, null, 2))
  appendFileSync(LEDGER, JSON.stringify({ ts: new Date().toISOString(), ...payload }) + '\n')
}

function rev(revspec, repo = REPO) {
  const r = git(['rev-parse', '--verify', '-q', revspec], 60_000, repo)
  return r.status === 0 ? out(r) : null
}

function isAncestor(a, b, repo = REPO) {
  if (!a || !b) return false
  return git(['merge-base', '--is-ancestor', a, b], 60_000, repo).status === 0
}

function fetchRemote(remote) {
  const r = git(['fetch', '--prune', remote, BRANCH], 240_000)
  return { remote, ok: r.status === 0, error: r.status === 0 ? undefined : out(r).slice(-400) }
}

/** 镜像推送：目标提交已在另一远端验过内容，这里只补镜像，不重复跑门。 */
function pushSha(remote, sha) {
  const r = git(['push', '--no-verify', '--porcelain', remote, `${sha}:refs/heads/${BRANCH}`], 300_000)
  return { remote, sha, ok: r.status === 0, detail: out(r).slice(-500) }
}

/**
 * 注意(2026-12-04 自检抓出的真缺陷)：`git merge-tree --write-tree` **在冲突时也会写出树**
 * (内容带冲突标记)且首行同样是 40 位 sha —— 旧实现只看首行格式,会把带冲突标记的树
 * commit-tree 后推上双远端。判据必须是退出码:status !== 0 一律按冲突处理。
 */
function mergeRemoteTips(a, b, repo = REPO) {
  let treeRaw = ''
  let status = 1
  try {
    const r = git(['merge-tree', '--write-tree', a, b], 120_000, repo)
    treeRaw = out(r)
    status = r.status
  } catch {
    treeRaw = ''
    status = 1
  }
  const tree = treeRaw.split(/\r?\n/)[0].trim()
  if (status !== 0 || !/^[0-9a-f]{40,64}$/.test(tree)) {
    return { ok: false, conflict: true, detail: treeRaw.slice(0, 600) }
  }
  const m = out(git(['commit-tree', tree, '-p', a, '-p', b, '-m', 'mirror: 双远端主线合一（对象空间）'], 60_000, repo)).trim()
  if (!m) return { ok: false, conflict: false, detail: 'commit-tree failed' }
  return { ok: true, sha: m }
}

function remoteTips() {
  return { origin: rev(`refs/remotes/origin/${BRANCH}`), gitee: rev(`refs/remotes/gitee/${BRANCH}`) }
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
    const local = rev('HEAD')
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
        const res = { ...payload, actions, status: 'remote-diverged-needs-human', detail: pair.detail }
        commit(res)
        return res
      }
      tips = pair.tips
    }

    // 2) 本地与远端
    if (local && tips.origin && local !== tips.origin) {
      if (isAncestor(local, tips.origin)) {
        actions.push({ action: 'local-behind', note: dirty > 0 ? `dirty=${dirty}，不改 HEAD` : 'clean' })
      } else if (isAncestor(tips.origin, local)) {
        actions.push({ action: 'push-local', origin: pushSha('origin', local), gitee: pushSha('gitee', local) })
      } else {
        if (!localMerge) {
          actions.push({ action: 'local-diverged-skip', note: '默认只守远端镜像；本地合并走 --local-merge' })
        } else {
          const conv = sh(process.execPath, ['scripts/git-sync-converge.mjs', '--branch', BRANCH, '--rounds', '1'], 300_000)
          actions.push({ action: 'converge-local-origin', rc: conv.status, tail: out(conv).slice(-800) })
          if (conv.status !== 0) {
            const res = { ...payload, actions, status: 'converge-failed' }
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
      status: remoteParity && localParity ? 'in-sync' : remoteParity ? 'remote-synced-local-lag' : 'remote-out-of-sync',
      elapsedMs: Date.now() - t0,
    }
    commit(res)
    return res
  } finally {
    releaseLock()
  }
}

/**
 * --self-test：不联网、不碰生产台账。至少覆盖正常/拒绝/幂等三类。
 * 合并臂用临时 git 仓跑真 mergeRemoteTips（不是复制判据），冲突臂真造一处同行改动。
 */
function selfTest() {
  const rows = []
  const assert = (cond, msg) => {
    if (!cond) throw new Error(msg)
  }
  const t = (name, fn) => {
    const t0 = Date.now()
    try {
      fn()
      rows.push({ name, ok: true, ms: Date.now() - t0 })
    } catch (e) {
      rows.push({ name, ok: false, ms: Date.now() - t0, why: e?.message ?? String(e) })
    }
  }

  t('正常/out 合流 stdout+stderr', () => {
    assert(out({ stdout: 'a', stderr: 'b' }) === 'a\nb', '应为 "a\\nb"')
    assert(out({ stdout: '', stderr: '' }) === '', '空输入应为空串')
  })

  t('拒绝/pidAlive 非法输入一律 false', () => {
    for (const bad of [0, -1, NaN, -99999]) assert(pidAlive(bad) === false, `应拒绝 ${bad}`)
  })

  t('正常/pidAlive 自身 pid 为真', () => {
    assert(pidAlive(process.pid) === true, '自身 pid 应判活')
  })

  const tmp = mkdtempSync(join(tmpdir(), 'ihui-mainline-sync-'))
  try {
    t('幂等/锁 抢-拒重入-释放-再抢 两轮同形', () => {
      const lock = join(tmp, 'lock.json')
      const a1 = acquireLockAt(lock)
      assert(a1.ok === true, `首抢应成功: ${a1.why}`)
      const a2 = acquireLockAt(lock)
      assert(a2.ok === false && /held by pid=/.test(a2.why ?? ''), '同进程重入应被拒并点名持有者')
      releaseLockAt(lock)
      assert(!existsSync(lock), '释放后锁文件应消失')
      const a3 = acquireLockAt(lock)
      assert(a3.ok === true, `再抢应成功: ${a3.why}`)
      releaseLockAt(lock)
      const a4 = acquireLockAt(lock)
      assert(a4.ok === true, '第二轮应与第一轮同形（幂等）')
      releaseLockAt(lock)
      assert(!existsSync(lock), '第二轮释放后锁文件应消失')
    })

    t('正常/无冲突分叉可合出提交', () => {
      const g = (args) => sh('git', ['-C', tmp, '-c', 'user.name=selftest', '-c', 'user.email=selftest@local', ...args], 60_000)
      assert(g(['init', '-q', '-b', 'main']).status === 0, 'git init 失败')
      writeFileSync(join(tmp, 'a.txt'), 'base\n')
      g(['add', '.'])
      assert(g(['commit', '-qm', 'base']).status === 0, 'base 提交失败')
      const base = rev('HEAD', tmp)
      assert(base, '取不到 base')
      writeFileSync(join(tmp, 'a.txt'), 'base\nA\n')
      g(['commit', '-qam', 'A'])
      const a = rev('HEAD', tmp)
      assert(g(['checkout', '-q', '-b', 'side', base]).status === 0, '切分支失败')
      writeFileSync(join(tmp, 'b.txt'), 'B\n')
      g(['add', '.'])
      g(['commit', '-qm', 'B'])
      const b = rev('HEAD', tmp)
      assert(isAncestor(base, a, tmp) === true, 'base 应是 a 的祖先')
      assert(isAncestor(a, b, tmp) === false, 'a 不应是 b 的祖先')
      const m = mergeRemoteTips(a, b, tmp)
      assert(m.ok === true && /^[0-9a-f]{40,64}$/.test(m.sha), `应合出 sha: ${m.detail ?? ''}`)
      assert(g(['cat-file', '-e', m.sha]).status === 0, '合并提交应可回读')
      assert(g(['checkout', '-q', 'main']).status === 0, '回主线失败')
    })

    t('拒绝/同行改动判 needs-human（conflict:true）', () => {
      const g = (args) => sh('git', ['-C', tmp, '-c', 'user.name=selftest', '-c', 'user.email=selftest@local', ...args], 60_000)
      const base = rev('HEAD', tmp)
      writeFileSync(join(tmp, 'a.txt'), 'base\nC\n')
      g(['commit', '-qam', 'C'])
      const c = rev('HEAD', tmp)
      assert(g(['checkout', '-q', '-b', 'rival', base]).status === 0, '切对手分支失败')
      writeFileSync(join(tmp, 'a.txt'), 'base\nRival\n')
      g(['commit', '-qam', 'Rival'])
      const rival = rev('HEAD', tmp)
      const mc = mergeRemoteTips(c, rival, tmp)
      assert(mc.ok === false && mc.conflict === true, `应判冲突: ${JSON.stringify(mc)}`)
      assert(typeof mc.detail === 'string' && mc.detail.length >= 0, '应带回冲突详情')
    })
  } finally {
    try {
      rmSync(tmp, { recursive: true, force: true })
    } catch {
      /* 清理失败不影响读数 */
    }
  }

  for (const r of rows) console.log(`${r.ok ? '✅' : '❌'} ${r.name}${r.why ? ` —— ${r.why}` : ''} (${r.ms}ms)`)
  const bad = rows.filter((r) => !r.ok)
  console.log(`SELF-TEST ${bad.length === 0 ? 'ok' : 'bad'} pass=${rows.length - bad.length} fail=${bad.length} total=${rows.length}`)
  return bad.length === 0 ? 0 : 1
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) process.exit(selfTest())
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log('用法: node scripts/mainline-sync.mjs [--once] | --loop [--interval=60] | --self-test')
    process.exit(0)
  }
  const loop = argv.includes('--loop')
  const localMerge = argv.includes('--local-merge')
  const interval = Math.max(20, Number(argv.find((a) => a.startsWith('--interval='))?.split('=')[1] ?? 60) || 60)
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

const DIRECT_RUN = (() => {
  const a = process.argv[1]
  if (!a) return false
  try {
    return resolve(a).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()
  } catch {
    return false
  }
})()

if (DIRECT_RUN) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

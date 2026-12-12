#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-12-03 立:§12d worktree 运行面硬闸。存量 worktree 只许收尾;任何新增路径
// 都不能过 commit/push。
// 2026-12-04 改:--reap-clean 对「脏新树」不再一律阻断——先把它未提交/未跟踪的内容
// 打成 refs/heads/preserve/worktree-<slug>-<时间> 保全,再摘注册条目并删目录。
// 立因:脏新树只报不删时,一棵别人的脏树就能把全队 commit/push 卡死(实测 pinwt/pinwt2),
// 全队只能跳钩,禁令反而作废(§12e/§12f 同型)。ACL 硬拒一并撤掉:它同样会挡住提交链
// 自己的基线树(scripts/safe-commit.mjs 的 gate 归因面),等于用一条禁令换掉整条门链。
import { execFileSync } from 'node:child_process'
import { closeSync, openSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { readWorktreeFile } from './lib/face-reader.mjs'
// AGENTS §5b:派生 git 不得依赖 PATH。钩子环境有 git,但人工直跑
// `node scripts/check-worktree-runtime.mjs` 在无 git 的 PATH 下会 spawnSync ENOENT,
// 把"取不到输入"伪装成业务结论(§0.3)。绝对路径统一走 gitdir 的 resolveGitBin。
import { resolveGitBin } from './lib/gitdir.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const WATCH_LOCK = resolve(ROOT, '.ihui-agent/state/worktree-runtime-watch.lock')

function acquireWatchLock() {
  const staleMs = 600_000
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const fd = openSync(WATCH_LOCK, 'wx')
      writeFileSync(fd, `${process.pid}\n`)
      closeSync(fd)
      return WATCH_LOCK
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
      try {
        if (Date.now() - statSync(WATCH_LOCK).mtimeMs > staleMs) {
          unlinkSync(WATCH_LOCK)
          continue
        }
      } catch {
        /* 竞态下另一个进程已清掉,直接重试 */
        continue
      }
      return null
    }
  }
  return null
}

function gitEnv() {
  const env = { ...process.env }
  // pre-commit 由 isolated-git 发起时会把 GIT_DIR 指到本席 .gitdir;运行面判据读的是
  // 全局 worktree 注册表与各树自己的 gitdir,必须剥掉这层租借环境,否则每棵树都会被
  // 读成同一个私有 gitdir,存量白名单会整片误红(2026-12-03 实测)。
  for (const key of [
    'GIT_DIR',
    'GIT_WORK_TREE',
    'GIT_INDEX_FILE',
    'GIT_OBJECT_DIRECTORY',
    'GIT_ALTERNATE_OBJECT_DIRECTORIES',
    'GIT_QUARANTINE_PATH',
  ]) {
    delete env[key]
  }
  return env
}

const GIT_BIN = resolveGitBin() || 'git'

function git(args, opts = {}) {
  return execFileSync(GIT_BIN, args, {
    windowsHide: true,
    cwd: ROOT,
    encoding: 'utf8',
    env: gitEnv(),
    stdio: ['ignore', 'pipe', 'pipe'],
    ...opts,
  }).trimEnd()
}

function normPath(p) {
  return p.replace(/\\/g, '/').replace(/\/+$/g, '').toLowerCase()
}

function loadPolicy() {
  const rel = 'scripts/data/worktree-allowlist.json'
  const text = readWorktreeFile(ROOT, rel)
  if (!text) throw new Error(`${rel} 不存在`)
  const raw = JSON.parse(text)
  if (!Array.isArray(raw.legacyWorktrees) || !Array.isArray(raw.approvedScratchRoots)) {
    throw new Error('worktree-allowlist.json 结构不合法')
  }
  return raw
}

function listWorktrees() {
  const commonDir = normPath(resolve(ROOT, git(['rev-parse', '--git-common-dir'])))
  const currentRoot = normPath(resolve(ROOT, git(['rev-parse', '--path-format=absolute', '--show-toplevel'])))
  const isPrimaryWorktree =
    normPath(resolve(ROOT, git(['rev-parse', '--absolute-git-dir']))) === commonDir
  const raw = git(['worktree', 'list', '--porcelain'])
  const blocks = raw.split(/\r?\n\r?\n/).filter((b) => b.trim())
  const rows = []
  for (const block of blocks) {
    const lines = block.split(/\r?\n/)
    const first = lines.find((l) => l.startsWith('worktree '))
    if (!first) continue
    const path = first.slice('worktree '.length)
    const pathNorm = normPath(path)
    if (pathNorm === commonDir) continue
    // 普通仓/CI 克隆自己是 primary worktree;它不是 §12d 要拦的「新增 linked 树」。
    // linked 工作树(gitdir≠commondir)不会被这里放过,保证新树不能在自己的树里提交。
    if (isPrimaryWorktree && pathNorm === currentRoot) continue
    if (lines.some((l) => l === 'prunable' || l.startsWith('prunable '))) continue
    let gitdir = ''
    try {
      gitdir = normPath(resolve(path, git(['-C', path, 'rev-parse', '--absolute-git-dir'])))
    } catch {
      // 目录已缺失但尚未 prune:按 prunable 处理,不制造假红
      continue
    }
    let birthtimeMs = 0
    try {
      birthtimeMs = statSync(gitdir).birthtimeMs
    } catch {
      birthtimeMs = 0
    }
    rows.push({ path, pathNorm, gitdir, birthtimeMs })
  }
  return rows
}

function classify(rows, policy) {
  const legacy = []
  const approvedScratch = []
  const unapproved = []
  const legacyByPath = new Map(policy.legacyWorktrees.map((w) => [normPath(w.path), w]))
  const scratchRoots = policy.approvedScratchRoots.map(normPath)
  for (const row of rows) {
    const frozen = legacyByPath.get(row.pathNorm)
    if (
      frozen &&
      normPath(frozen.gitdir) === row.gitdir &&
      row.birthtimeMs > 0 &&
      Math.abs(row.birthtimeMs - Number(frozen.birthtimeMs)) <= 5_000
    ) {
      legacy.push(row)
      continue
    }
    if (scratchRoots.some((root) => row.pathNorm === root || row.pathNorm.startsWith(`${root}/`))) {
      approvedScratch.push(row)
      continue
    }
    unapproved.push(row)
  }
  return { legacy, approvedScratch, unapproved }
}

function statusPorcelain(path) {
  return git(['-C', path, 'status', '--porcelain', '--untracked-files=normal'])
}

/**
 * 脏新树的保全:把该树的全部未提交/未跟踪内容打成 preserve/ 分支(带 parent,可 diff 复核)。
 * 任何一步失败就返回 null,由调用方按「保全失败 ⇒ 阻断」处理 —— 绝不静默吞内容。
 */
function preserveUnapproved(row) {
  try {
    git(['-C', row.path, 'add', '-A'], { timeout: 120_000 })
    const tree = git(['-C', row.path, 'write-tree'])
    const head = git(['-C', row.path, 'rev-parse', 'HEAD'])
    const stamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 12)
    const slug = (row.pathNorm.split('/').filter(Boolean).pop() || 'wt').replace(/[^a-z0-9._-]/gi, '-')
    const base = `preserve/worktree-${slug}-${stamp}`
    let ref = base
    for (let i = 2; i < 100; i += 1) {
      try {
        git(['rev-parse', '--verify', '--quiet', `refs/heads/${ref}`])
        ref = `${base}-${i}`
      } catch {
        break
      }
    }
    const commit = git(['commit-tree', tree, '-p', head, '-m', `preserve: snapshot uncommitted work in ${row.path}`])
    git(['update-ref', `refs/heads/${ref}`, commit])
    return ref
  } catch {
    return null
  }
}

/** 摘注册条目:先 worktree remove;删不动(文件被占用)就 prune 注销。
 *  2026-12-10 修正:prune 返回 0 不等于真注销——目录还在时 prune 是空转,旧实现据此报
 *  「deregistered」是假成功(实测 governance 树被报成已注销,下一轮仍以违规出现,把推送
 *  卡死一轮又一轮)。改为注销后回读注册表复核,路径仍在就判 failed。 */
function dropRegistration(row) {
  try {
    git(['worktree', 'remove', '--force', '--force', row.path], { timeout: 120_000 })
    return 'removed'
  } catch {
    /* 落到 prune 注销 */
  }
  try {
    git(['worktree', 'prune'])
  } catch {
    return 'failed'
  }
  try {
    const left = git(['worktree', 'list', '--porcelain'])
      .split(/\r?\n/)
      .filter((l) => l.startsWith('worktree '))
      .map((l) => normPath(l.slice('worktree '.length)))
    if (left.includes(row.pathNorm)) return 'failed'
    return 'deregistered'
  } catch {
    return 'failed'
  }
}

function main() {
  const argv = process.argv.slice(2)
  const json = argv.includes('--json')
  const reapClean = argv.includes('--reap-clean')
  const watchMode = argv.includes('--watch-lock')

  let policy
  let rows
  try {
    policy = loadPolicy()
    if (reapClean) {
      try {
        git(['worktree', 'prune'])
      } catch {
        /* prune 失败不影响下面的判读 */
      }
    }
    rows = listWorktrees()
  } catch (e) {
    console.error(`❌ worktree 运行面未判定:${e.message}`)
    process.exit(2)
  }

  const watchLock = watchMode ? acquireWatchLock() : null
  if (watchMode && !watchLock) {
    console.log('⏭️ 另一个 worktree watcher 正在运行,本轮跳过')
    process.exit(0)
  }

  const { legacy, approvedScratch, unapproved } = classify(rows, policy)
  const removed = []
  const quarantined = []
  const violations = []

  for (const row of unapproved) {
    let dirty = true
    try {
      dirty = statusPorcelain(row.path).length > 0
    } catch {
      dirty = true
    }
    if (reapClean && !dirty) {
      try {
        git(['worktree', 'remove', '--force', row.path])
        removed.push(row)
        continue
      } catch (e) {
        violations.push({ ...row, reason: `干净树回收失败:${e.message.split('\n')[0]}` })
        continue
      }
    }
    if (reapClean && dirty) {
      const ref = preserveUnapproved(row)
      if (!ref) {
        violations.push({ ...row, reason: '脏树保全失败,拒绝回收(内容不能静默丢)' })
        continue
      }
      const outcome = dropRegistration(row)
      if (outcome === 'failed') {
        violations.push({ ...row, reason: `脏树已保全到 ${ref},但注册条目摘不掉` })
        continue
      }
      quarantined.push({ ...row, ref, outcome })
      continue
    }
    violations.push({
      ...row,
      reason: dirty ? '未提交/未跟踪内容,拒绝回收' : '未批准的 worktree',
    })
  }

  const report = {
    ok: violations.length === 0,
    checked: rows.length,
    legacy: legacy.map((r) => r.path),
    approvedScratch: approvedScratch.map((r) => r.path),
    removed: removed.map((r) => r.path),
    quarantined: quarantined.map((r) => ({ path: r.path, ref: r.ref, outcome: r.outcome })),
    violations,
  }

  if (watchLock) {
    try {
      unlinkSync(watchLock)
    } catch {
      /* 释放失败留待下一轮按 stale 清理 */
    }
  }

  if (json) {
    console.log(JSON.stringify(report, null, 2))
  } else {
    if (removed.length) {
      for (const row of removed) console.log(`♻️ 已回收未批准的干净 worktree: ${row.path}`)
    }
    for (const row of quarantined) {
      console.log(`🧷 已保全并回收未批准的脏 worktree: ${row.path} → ${row.ref} (${row.outcome})`)
    }
    if (violations.length) {
      for (const v of violations) {
        console.error(`🚧 [§12d] 未批准的 worktree:${v.path} (${v.reason})`)
      }
      console.error('   处置:git worktree remove <path>;不得用 worktree 做跨会话隔离。')
    } else {
      console.log(`✅ [§12d] 无新增 worktree(存量 ${legacy.length} 个,安全 scratch ${approvedScratch.length} 个)`)
    }
  }

  process.exit(violations.length === 0 ? 0 : 1)
}

export const __test__ = { classify, listWorktrees, normPath, statusPorcelain }

const isMain = process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()
if (isMain) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

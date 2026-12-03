#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-12-03 立:§12d worktree 运行面硬闸。存量 worktree 只许收尾;任何新增路径
// 都不能过 commit/push;--reap-clean 只回收「无任何未提交/未跟踪文件」的新树,脏树不碰。
import { execFileSync } from 'node:child_process'
import { closeSync, mkdirSync, openSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { readWorktreeFile } from './lib/face-reader.mjs'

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

function git(args, opts = {}) {
  return execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    env: gitEnv(),
    stdio: ['ignore', 'pipe', 'pipe'],
    ...opts,
  }).trimEnd()
}

/**
 * 2026-12-04 实测的根因补丁:worktrees 空目录会被 `git worktree prune` 整个删掉,
 * 挂在上面的 `Everyone:(AD)` 拒写 ACE 随之消失 —— 下一棵树就能建进来(pinwt/pinwt2
 * 即此型,建完还是脏树,把全队 commit/push 一起卡住)。
 * 改成 `(D,AD)`:DENY(D) 让 prune 删不掉目录本身,目录永存 ⇒ ACE 永存;
 * DENY(AD) 让任何进程建不出子目录 ⇒ `git worktree add` 直接 Permission denied。
 * 每次 --reap-clean 顺手自愈一次(先 remove:d 再 deny,防 ACE 累积)。
 * 非 Windows(CI/Linux)没有这套 ACL,直接跳过;任何一步失败都不阻断判读。
 */
function ensureWorktreesDirGuard() {
  if (process.platform !== 'win32') return
  let dir
  try {
    dir = resolve(ROOT, git(['rev-parse', '--git-common-dir']), 'worktrees')
  } catch {
    return
  }
  try {
    mkdirSync(dir, { recursive: true })
  } catch {
    /* 已存在或权限不足:交给后面的 icacls 判 */
  }
  for (const args of [
    [dir, '/remove:d', '*S-1-1-0'],
    [dir, '/deny', '*S-1-1-0:(D,AD)'],
  ]) {
    try {
      execFileSync('icacls', args, { stdio: 'ignore', windowsHide: true })
    } catch {
      /* icacls 不可用/无权限:不阻断判读 */
    }
  }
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
      ensureWorktreesDirGuard()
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

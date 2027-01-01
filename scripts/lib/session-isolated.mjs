#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * session-isolated.mjs —— 给自治会话一个隔离的工作区（固定池复用）。
 *
 * 立因（2026-12-12 实测）：多个 AI 会话共用一棵工作树时，任何一条腿做
 * `git stash` / `checkout` / `reset`，其它腿尚未入库的改动就消失。探针实测 72 秒内
 * 文件没被删，但 HEAD 在 4 秒内跳了两次 —— 是事件驱动，加锁防不住。
 *
 * 为什么不每次新建 worktree：本仓 28903 个文件，`worktree add` 一次要 40 秒；
 * 而 Windows 上深长路径常删不干净（实测 `git worktree remove` 报
 * "The handle is invalid" / "Directory not empty"），每会话建一个会稳定堆积。
 * 因此改为**固定池**：池成员只建一次，用完归位，下次借出时同步到最新 HEAD。
 *
 * 归位手法：`checkout -f --detach <HEAD>` 抹平已跟踪文件 + `clean -fd` 清未跟踪文件。
 * **不带 `-x`** —— ignored 的 node_modules 因此不受影响，无需每次重挂 junction。
 *
 * 池大小由 IHUI_SESSION_POOL 控制（默认 3）。并发的自治会话各借一格，互不干扰。
 *
 * 用法（由 scripts/data/auto-evolve-gates.json 的 sessionCommandTemplate 调用）：
 *   node scripts/lib/session-isolated.mjs --repo <仓根> <原始 CLI 全部参数...>
 *
 * 退出码：透传 CLI 的退出码；包装层自身失败用 90+ 段（不与 CLI 语义混淆）。
 */

import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

const GIT = process.env.IHUI_GIT_BIN || 'C:\\Program Files\\Git\\cmd\\git.exe'
const POOL_SIZE = Math.max(1, Math.min(8, Number(process.env.IHUI_SESSION_POOL || 3)))
/** 锁超过这个时长视为僵尸（会话上限 45 分钟，留足余量） */
const STALE_LOCK_MS = 3 * 60 * 60 * 1000

function log(msg) {
  console.log(`[isolated] ${msg}`)
}

function git(args, opts = {}) {
  return spawnSync(GIT, args, { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts })
}

/**
 * 把主仓里所有 node_modules 在 worktree 对应位置做成 junction。
 * node_modules 是 gitignored，worktree 从 HEAD 检出，里面一个依赖都没有；
 * 实测直接跑 `--import tsx apps/cli/src/index.ts` 报 ERR_MODULE_NOT_FOUND。
 */
function linkNodeModules(repo, worktree) {
  const found = []
  const walk = (dir, depth) => {
    if (depth > 3) return
    let ents
    try {
      ents = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const e of ents) {
      if (!e.isDirectory()) continue
      if (e.name === 'node_modules') {
        found.push(join(dir, e.name))
        continue
      }
      if (e.name.startsWith('.') || e.name === 'dist' || e.name === 'build') continue
      walk(join(dir, e.name), depth + 1)
    }
  }
  walk(repo, 0)

  let linked = 0
  const failed = []
  for (const src of found) {
    const rel = relative(repo, src)
    const dst = join(worktree, rel)
    if (existsSync(dst)) continue
    try {
      mkdirSync(dirname(dst), { recursive: true })
    } catch {
      continue
    }
    const r = spawnSync('cmd', ['/c', 'mklink', '/J', dst, src], {
      encoding: 'utf8',
      windowsHide: true,
    })
    if (r.status === 0) linked += 1
    else failed.push(`${rel}: ${(r.stderr || r.stdout || '').trim().slice(0, 120)}`)
  }
  return { total: found.length, linked, failed }
}

/**
 * 锁是否已失效。
 *
 * 只按时间戳判定，不做 `process.kill(pid, 0)` 那份探测：
 * Windows 上 pid 会被复用，探测存活并不可靠（实测把已退出的锁判成"仍在用"，
 * 导致整池永久卡死）。会话墙钟上限 45 分钟，这里给 75 分钟余量：
 * 真出现僵尸锁，最多等一个周期自愈，也比误判成"占着不给"强。
 */
function isStaleLock(lockPath) {
  let raw = ''
  try {
    raw = readFileSync(lockPath, 'utf8')
  } catch {
    return true
  }
  let meta = null
  try {
    meta = JSON.parse(raw)
  } catch {
    return true
  }
  if (!meta || typeof meta.at !== 'number') return true
  return Date.now() - meta.at > STALE_LOCK_MS
}

/** 确保池成员存在且与 HEAD 一致 */
function ensureSlot(repo, dir, headSha) {
  if (!existsSync(dir)) {
    const add = git(['-C', repo, 'worktree', 'add', '--detach', dir, headSha])
    if (add.status !== 0) return { ok: false, why: `add 失败: ${(add.stderr || '').trim().slice(0, 200)}` }
    git(['-C', repo, 'worktree', 'unlock', dir])
    const link = linkNodeModules(repo, dir)
    return { ok: true, fresh: true, linked: link.linked, total: link.total }
  }
  // 已存在：硬归位到 HEAD。
  // 用 reset --hard 而不是 checkout -f：worktree 被 move 过之后索引缓存与磁盘易脱节，
  // checkout 会报 "unable to create file X: File exists"（实测 pool-0/pool-1 均如此），
  // reset --hard 直接把索引与工作树一起对齐，不依赖旧缓存是否自洽。
  const rs = git(['-C', dir, 'reset', '--hard', headSha])
  if (rs.status !== 0) return { ok: false, why: `reset 失败: ${(rs.stderr || '').trim().slice(0, 200)}` }
  const cl = git(['-C', dir, 'clean', '-fd'])
  if (cl.status !== 0) return { ok: false, why: `clean 失败: ${(cl.stderr || '').trim().slice(0, 200)}` }
  // 复用旧成员时依赖可能缺（历史成员未必挂过），幂等补齐；
  // linkNodeModules 内部对已存在的目标直接跳过，所以重复调用只是几十次 stat。
  const relink = linkNodeModules(repo, dir)
  return { ok: true, fresh: false, linked: relink.linked, total: relink.total }
}

/** 借一格；拿不到返回 null */
function acquire(repo, wtRoot, headSha) {
  mkdirSync(wtRoot, { recursive: true })
  for (let i = 0; i < POOL_SIZE; i += 1) {
    const dir = join(wtRoot, `pool-${i}`)
    const lock = join(wtRoot, `pool-${i}.lock`)
    let got = false
    try {
      writeFileSync(lock, JSON.stringify({ pid: process.pid, at: Date.now() }), { flag: 'wx' })
      got = true
    } catch {
      if (isStaleLock(lock)) {
        try {
          unlinkSync(lock)
        } catch {
          /* 别人刚删掉 */
        }
        try {
          writeFileSync(lock, JSON.stringify({ pid: process.pid, at: Date.now() }), { flag: 'wx' })
          got = true
        } catch {
          got = false
        }
      }
    }
    if (!got) continue
    const prep = ensureSlot(repo, dir, headSha)
    if (!prep.ok) {
      try {
        unlinkSync(lock)
      } catch {
        /* ignore */
      }
      log(`pool-${i} 准备失败: ${prep.why}`)
      continue
    }
    if (prep.fresh) log(`pool-${i} 新建成（依赖链接 ${prep.linked}/${prep.total}）`)
    else log(`pool-${i} 复用（补链 ${prep.linked}/${prep.total}）`)
    return { dir, lock, index: i }
  }
  return null
}

function release(slot) {
  try {
    unlinkSync(slot.lock)
  } catch {
    /* 已被清掉也无妨 */
  }
}

function parseArgs(argv) {
  const rest = []
  let repo = null
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--repo') {
      repo = argv[i + 1]
      i += 1
      continue
    }
    if (a.startsWith('--repo=')) {
      repo = a.slice('--repo='.length)
      continue
    }
    rest.push(a)
  }
  return { repo, rest }
}

function rewriteWorkspace(args, worktree) {
  const out = []
  let replaced = false
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i]
    if (a === '--workspace') {
      out.push('--workspace', worktree)
      i += 1
      replaced = true
      continue
    }
    if (a.startsWith('--workspace=')) {
      out.push(`--workspace=${worktree}`)
      replaced = true
      continue
    }
    out.push(a)
  }
  if (!replaced) out.push('--workspace', worktree)
  return out
}

function findEntry(args) {
  for (let i = 0; i < args.length; i += 1) {
    if (/\.(ts|js|mjs|cjs)$/.test(args[i])) return args[i]
  }
  return null
}

function main() {
  const { repo: repoArg, rest } = parseArgs(process.argv.slice(2))
  const repo = resolve(repoArg || process.cwd())
  if (!existsSync(repo)) {
    log(`仓根不存在: ${repo}`)
    return 91
  }
  const entry = findEntry(rest)
  if (!entry) {
    log('参数里找不到 CLI 入口（*.ts/js/mjs）⇒ 拒绝执行，避免空跑')
    return 92
  }

  const headRes = git(['-C', repo, 'rev-parse', 'HEAD'])
  const headSha = (headRes.stdout || '').trim()
  if (!/^[0-9a-f]{40}$/.test(headSha)) {
    log(`取不到 HEAD: ${(headRes.stderr || '').trim().slice(0, 160)}`)
    return 94
  }

  const wtRoot = join(repo, '.ihui-agent', 'worktrees')
  const slot = acquire(repo, wtRoot, headSha)
  if (!slot) {
    log(`池已满（${POOL_SIZE} 格全在用）⇒ 拒绝执行，避免挤进主工作树`)
    return 95
  }
  log(`借出 pool-${slot.index} @ ${headSha.slice(0, 10)}`)

  try {
    const cliArgs = rewriteWorkspace(rest, slot.dir)
    const run = spawnSync(process.execPath, cliArgs, {
      cwd: slot.dir,
      stdio: 'inherit',
      env: { ...process.env, IHUI_AUTO_LAND: process.env.IHUI_AUTO_LAND ?? '1' },
      windowsHide: true,
    })
    const cliStatus = run.status ?? 1
    log(`会话退出码=${cliStatus}`)

    // 收尾：会话若漏了 auto-land，把剩余改动逐文件补落（land 直写 refs/heads/main）
    const st = git(['-C', slot.dir, 'status', '--porcelain'])
    const dirty = (st.stdout || '').split('\n').map((l) => l.trim()).filter(Boolean)
    if (dirty.length > 0) {
      log(`发现 ${dirty.length} 条未入库改动 ⇒ 逐文件补落`)
      const landed = []
      const failed = []
      for (const line of dirty) {
        const m = /^([ MADRCU?!]{2})\s+(.+)$/.exec(line)
        if (!m) continue
        const status = m[1]
        const rel = m[2].replace(/^"|"$/g, '')
        if (rel.startsWith('.ihui-agent/')) continue // 内部快照不落库
        const abs = join(slot.dir, rel)
        if (status.includes('D')) {
          const del = spawnSync(
            process.execPath,
            [join(repo, 'scripts', 'land-file.mjs'), '--delete', rel, '-m', `chore: 会话收尾删除 ${rel}`],
            { cwd: repo, encoding: 'utf8', windowsHide: true },
          )
          if (del.status === 0) landed.push(rel)
          else failed.push(`${rel}: ${(del.stderr || del.stdout || '').trim().slice(0, 160)}`)
          continue
        }
        if (!existsSync(abs)) continue
        const ld = spawnSync(
          process.execPath,
          [join(repo, 'scripts', 'land-file.mjs'), '--from', abs, rel, '-m', `chore: 会话收尾补落 ${rel}`],
          { cwd: repo, encoding: 'utf8', windowsHide: true },
        )
        if (ld.status === 0) landed.push(rel)
        else failed.push(`${rel}: ${(ld.stderr || ld.stdout || '').trim().slice(0, 160)}`)
      }
      log(`补落成功 ${landed.length} 个${failed.length ? `，失败 ${failed.length} 个` : ''}`)
      for (const f of failed) log(`  补落失败 ${f}`)
    } else {
      log('会话已自行 auto-land，无需补落')
    }
    return cliStatus
  } finally {
    release(slot)
    log(`归还 pool-${slot.index}`)
  }
}

process.exit(main())
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

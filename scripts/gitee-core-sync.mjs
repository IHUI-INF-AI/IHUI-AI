#!/usr/bin/env node
/**
 * Gitee 核心代码快照同步器（默认 dry-run）。
 *
 * 规则唯一真相源：scripts/data/gitee-core-manifest.json。
 * - 只从指定源提交读取核心路径，不 checkout、不复制工作树；
 * - 生成一个无父提交的单提交快照（不带历史、分支、标签）；
 * - 核心树哈希与上次同步状态一致时跳过；
 * - 推送前做黑名单/体积门禁，推送使用 --force-with-lease；
 * - 失败只返回非零，不影响本机部署与 GitHub 备份。
 *
 * 用法：
 *   node scripts/gitee-core-sync.mjs --source HEAD --dry-run
 *   node scripts/gitee-core-sync.mjs --source HEAD --apply
 */
import { execFileSync, spawn } from 'node:child_process'
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveKeyDir } from './lib/key-dir.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const MANIFEST_PATH = join(ROOT, 'scripts', 'data', 'gitee-core-manifest.json')
const STATE_PATH = join(ROOT, '.cache', 'gitee-core-sync-state.json')
const DEFAULT_REMOTE = 'https://gitee.com/JLSLSSZWHYXGS_0/IHUI-AI.git'
const GIT_ENV = { ...process.env, GIT_TERMINAL_PROMPT: '0' }

function parseArgs(argv) {
  const out = { source: 'HEAD', apply: false, remote: DEFAULT_REMOTE, maxMb: null, state: STATE_PATH, help: false, force: false, drainPending: false }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--source') out.source = String(argv[(i += 1)] || '')
    else if (a === '--apply') out.apply = true
    else if (a === '--dry-run') out.apply = false
    else if (a === '--remote') out.remote = String(argv[(i += 1)] || '')
    else if (a === '--max-mb') out.maxMb = Number(argv[(i += 1)] || '')
    else if (a === '--state') out.state = String(argv[(i += 1)] || '')
    else if (a === '--force') out.force = true
    else if (a === '--drain-pending') out.drainPending = true
    else if (a === '--help') out.help = true
  }
  return out
}

let AUTH_SECRET = ''
function sanitize(text) {
  const s = String(text || '')
  return AUTH_SECRET ? s.split(AUTH_SECRET).join('***') : s
}

function runGit(args, opts = {}) {
  try {
    const res = execFileSync('git', args, {
      cwd: ROOT,
      env: { ...GIT_ENV, ...(opts.env || {}) },
      encoding: opts.encoding === 'buffer' ? 'buffer' : 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      input: opts.input,
    })
    return res
  } catch (e) {
    throw new Error(sanitize(e?.message || e))
  }
}

function readGiteeToken() {
  if (process.env.GITEE_TOKEN) return process.env.GITEE_TOKEN.trim()
  try {
    const d = resolveKeyDir('git仓库')
    const p = d ? join(d, 'gitee apikey.txt') : ''
    if (p && existsSync(p)) return readFileSync(p, 'utf8').trim()
  } catch {}
  return ''
}

function authRemote(remote) {
  try {
    const u = new URL(remote)
    if (u.hostname.toLowerCase() === 'gitee.com') {
      const t = process.env.GITEE_TOKEN || readGiteeToken()
      if (t) {
        AUTH_SECRET = t
        u.username = 'JLSLSSZWHYXGS_0'
        u.password = t
        return u.toString()
      }
    }
  } catch {}
  return remote
}

function allowPath(p, manifest) {
  const norm = p.replace(/\\/g, '/')
  if (manifest.excludePrefixes.some((x) => norm === x.replace(/\/$/, '') || norm.startsWith(x))) return false
  if ((manifest.excludeExtensions || []).some((ext) => norm.toLowerCase().endsWith(ext.toLowerCase()))) return false
  if (manifest.excludeRegex.some((re) => new RegExp(re).test(norm))) return false
  if (manifest.includeFiles.includes(norm)) return true
  return manifest.includeDirs.some((d) => norm === d || norm.startsWith(d + '/'))
}

function readManifest() {
  const m = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'))
  if (!Array.isArray(m.includeDirs) || !Array.isArray(m.includeFiles)) throw new Error('manifest 缺少 includeDirs/includeFiles')
  return m
}

function parseTree(commit, manifest) {
  const raw = runGit(['ls-tree', '-r', '-z', commit], { encoding: 'buffer' }).toString('utf8')
  const entries = []
  for (const part of raw.split('\0')) {
    if (!part) continue
    const tab = part.indexOf('\t')
    if (tab < 0) continue
    const meta = part.slice(0, tab).split(' ')
    const pathText = part.slice(tab + 1)
    if (meta.length < 3) continue
    if (meta[1] !== 'blob') continue
    if (!allowPath(pathText, manifest)) continue
    entries.push({ mode: meta[0], sha: meta[2], path: pathText })
  }
  entries.sort((a, b) => a.path.localeCompare(b.path))
  if (entries.length === 0) throw new Error('白名单过滤后 0 个文件，拒绝生成空快照')
  const bad = entries.filter((e) => manifest.excludePrefixes.some((x) => e.path === x.replace(/\/$/, '') || e.path.startsWith(x)))
  if (bad.length) throw new Error(`黑名单门禁失败: ${bad.slice(0, 3).map((x) => x.path).join(', ')}`)
  return entries
}

function buildSnapshot(commit, entries, manifest, maxMb) {
  const tmp = mkdtempSync(join(tmpdir(), 'ihui-gitee-core-'))
  const idx = join(tmp, 'index')
  try {
    const lines = entries.map((e) => `${e.mode} ${e.sha}\t${e.path}`).join('\n') + '\n'
    runGit(['update-index', '--index-info'], { env: { GIT_INDEX_FILE: idx }, input: lines })
    const tree = runGit(['write-tree'], { env: { GIT_INDEX_FILE: idx } }).trim()
    const sized = runGit(['ls-tree', '-r', '-l', tree]).trim().split('\n').filter(Boolean)
    let bytes = 0
    for (const line of sized) {
      const m = /^\d+ blob [0-9a-f]+\s+(\d+)\t/.exec(line)
      if (m) bytes += Number(m[1])
    }
    const mb = bytes / 1024 / 1024
    const limit = maxMb || Number(manifest.maxUncompressedMB || 160)
    if (!Number.isFinite(mb) || mb > limit) {
      throw new Error(`体积门禁失败: 核心快照 ${mb.toFixed(1)}MB > 上限 ${limit}MB`)
    }
    const fmt = runGit(['show', '-s', '--format=%an%n%ae%n%cn%n%ce%n%aI%n%cI', commit]).trim().split('\n')
    const msg = `chore(gitee-mirror): 核心源码快照\n\nsource_sha=${commit}\ncore_tree=${tree}`
    const commitOut = runGit(['commit-tree', tree, '-m', msg], {
      env: {
        GIT_AUTHOR_NAME: fmt[0] || 'IHUI',
        GIT_AUTHOR_EMAIL: fmt[1] || 'noreply@aizhs.top',
        GIT_COMMITTER_NAME: fmt[2] || fmt[0] || 'IHUI',
        GIT_COMMITTER_EMAIL: fmt[3] || fmt[1] || 'noreply@aizhs.top',
        GIT_AUTHOR_DATE: fmt[4] || '',
        GIT_COMMITTER_DATE: fmt[5] || '',
      },
    }).trim()
    return { tree, commit: commitOut, files: entries.length, bytes, mb }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

function readState(statePath = STATE_PATH) {
  try { return JSON.parse(readFileSync(statePath, 'utf8')) } catch { return null }
}

function sleepSync(ms) {
  try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms) } catch { /* fall through */ }
}

function pidAlive(pid) {
  if (!Number.isFinite(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return e && e.code === 'EPERM'
  }
}

function acquireSyncLock(lockPath, waitMs) {
  const deadline = Date.now() + Math.max(0, Number(waitMs) || 0)
  for (;;) {
    try {
      const fd = openSync(lockPath, 'wx')
      writeFileSync(fd, String(process.pid))
      return fd
    } catch (e) {
      if (!e || e.code !== 'EEXIST') throw e
      let pid = 0
      try { pid = Number(readFileSync(lockPath, 'utf8').trim()) } catch {}
      // 持锁进程已退出（崩溃/被杀/系统重启）时立即回收陈旧锁，不再让后续同步永久被门禁挡住。
      if (pid > 0 && !pidAlive(pid)) {
        try { unlinkSync(lockPath); continue } catch {}
      }
      if (Date.now() >= deadline) {
        throw new Error(`同步锁等待超时（单写入者门禁，${waitMs}ms）: ${lockPath}`)
      }
      sleepSync(500)
    }
  }
}

function isAncestor(older, newer) {
  try {
    runGit(['merge-base', '--is-ancestor', older, newer])
    return true
  } catch {
    return false
  }
}

function readJsonFile(filePath) {
  try { return JSON.parse(readFileSync(filePath, 'utf8')) } catch { return null }
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.help) {
    console.log('用法: node scripts/gitee-core-sync.mjs [--source HEAD] [--dry-run|--apply] [--force] [--remote URL] [--max-mb N]')
    return 0
  }
  const pendingPath = `${args.state}.pending.json`
  if (args.drainPending) {
    // 给父进程留出写入 workerPid 的时间，避免刚 spawn 就误读旧 pending / 抢走新 worker 的任务。
    sleepSync(200)
    let pending = readJsonFile(pendingPath)
    if (!pending || !pending.source) {
      try { unlinkSync(pendingPath) } catch {}
      return 0
    }
    const waitMs = Math.max(0, Number(pending.dueAt) - Date.now())
    if (waitMs > 0) sleepSync(Math.min(waitMs, 15 * 60 * 1000))
    pending = readJsonFile(pendingPath) || pending
    // 老补尾进程醒来时若 pending 已归属新 worker（例如 force 同步后又有新推送），直接退出，不抢任务。
    const ownerPid = Number(pending.workerPid) || 0
    if (ownerPid > 0 && ownerPid !== process.pid) return 0
    try { unlinkSync(pendingPath) } catch {}
    args.source = String(pending.source)
    args.apply = true
    args.force = false
    args.drainPending = false
  }
  const manifest = readManifest()
  const commit = runGit(['rev-parse', `${args.source}^{commit}`]).trim()
  const entries = parseTree(commit, manifest)
  const snap = buildSnapshot(commit, entries, manifest, args.maxMb)
  const summary = {
    source: commit,
    coreTree: snap.tree,
    snapshotCommit: snap.commit,
    files: snap.files,
    uncompressedMB: Number(snap.mb.toFixed(2)),
    apply: args.apply,
  }
  if (!args.apply) {
    console.log(JSON.stringify({ ok: true, dryRun: true, ...summary }, null, 2))
    return 0
  }
  const lockPath = `${args.state}.lock`
  mkdirSync(dirname(args.state), { recursive: true })
  const lockWaitMs = Math.max(0, Number(process.env.GITEE_CORE_SYNC_LOCK_WAIT_MS ?? 120000) || 0)
  let lockFd = null
  try {
    lockFd = acquireSyncLock(lockPath, lockWaitMs)
    const prev = readState(args.state)
    if (prev && prev.source && prev.source !== commit && isAncestor(commit, prev.source)) {
      console.log(JSON.stringify({ ok: true, skipped: 'superseded-by-newer-source', ...summary, currentSource: prev.source }, null, 2))
      return 0
    }
    return applySnapshot(args, commit, snap, summary)
  } finally {
    try { if (lockFd !== null) closeSync(lockFd) } catch {}
    if (lockFd !== null) { try { unlinkSync(lockPath) } catch {} }
  }
}

function applySnapshot(args, commit, snap, summary) {
  const prev = readState(args.state)
  if (prev && prev.source === commit && prev.snapshotCommit === snap.commit) {
    console.log(JSON.stringify({ ok: true, skipped: 'same-source-and-snapshot', ...summary }, null, 2))
    return 0
  }
  if (prev && prev.coreTree === snap.tree) {
    console.log(JSON.stringify({ ok: true, skipped: 'same-core-tree', ...summary }, null, 2))
    return 0
  }
  const minIntervalMs = Math.max(0, Number(process.env.GITEE_CORE_SYNC_MIN_INTERVAL_MS ?? 600000) || 0)
  const pendingPath = `${args.state}.pending.json`
  if (!args.force && minIntervalMs > 0 && prev && prev.updatedAt) {
    const prevMs = Date.parse(prev.updatedAt)
    if (Number.isFinite(prevMs) && Date.now() - prevMs >= 0 && Date.now() - prevMs < minIntervalMs) {
      const dueAt = prevMs + minIntervalMs
      const existing = readJsonFile(pendingPath)
      const workerAlive = existing && Number(existing.workerPid) > 0 && pidAlive(Number(existing.workerPid))
      if (workerAlive) {
        try {
          writeFileSync(pendingPath, JSON.stringify({ source: commit, dueAt: Math.max(Number(existing.dueAt) || 0, dueAt), workerPid: Number(existing.workerPid), updatedAt: new Date().toISOString() }, null, 2))
        } catch {}
        console.log(JSON.stringify({ ok: true, skipped: 'throttled-min-interval-deferred', ...summary, dueAt: new Date(dueAt).toISOString() }, null, 2))
        return 0
      }
      try {
        writeFileSync(pendingPath, JSON.stringify({ source: commit, dueAt, workerPid: 0, updatedAt: new Date().toISOString() }, null, 2))
      } catch {}
      try {
        const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--drain-pending', '--state', args.state, '--remote', args.remote], {
          cwd: ROOT,
          detached: true,
          stdio: 'ignore',
          windowsHide: true,
        })
        child.unref()
        writeFileSync(pendingPath, JSON.stringify({ source: commit, dueAt, workerPid: child.pid || 0, updatedAt: new Date().toISOString() }, null, 2))
        console.log(JSON.stringify({ ok: true, skipped: 'throttled-min-interval-deferred', ...summary, dueAt: new Date(dueAt).toISOString(), workerPid: child.pid || 0 }, null, 2))
        return 0
      } catch (e) {
        try { unlinkSync(pendingPath) } catch {}
        throw e
      }
    }
  }
  const backoffPath = `${args.state}.quota-backoff.json`
  if (!args.force) {
    try {
      const b = JSON.parse(readFileSync(backoffPath, 'utf8'))
      if (b && Number(b.until) > Date.now()) {
        console.log(JSON.stringify({ ok: true, skipped: 'quota-backoff', ...summary, until: new Date(Number(b.until)).toISOString() }, null, 2))
        return 0
      }
    } catch {}
  }
  const pushRemote = authRemote(args.remote)
  const remoteRef = runGit(['ls-remote', pushRemote, 'refs/heads/main']).trim()
  const remoteSha = remoteRef ? remoteRef.split(/\s+/)[0] : ''
  const pushArgs = ['push', '--no-verify', pushRemote, `${snap.commit}:refs/heads/main`]
  if (remoteSha) pushArgs.push(`--force-with-lease=refs/heads/main:${remoteSha}`)
  try {
    runGit(pushArgs)
  } catch (e) {
    const msg = String(e?.message || e)
    if (/exceeds quota|size exceeds limit/i.test(msg)) {
      try {
        writeFileSync(backoffPath, JSON.stringify({ until: Date.now() + 30 * 60 * 1000, reason: 'gitee-quota', at: new Date().toISOString() }, null, 2))
      } catch {}
    }
    throw e
  }
  try { unlinkSync(backoffPath) } catch {}
  try { unlinkSync(pendingPath) } catch {}
  writeFileSync(args.state, JSON.stringify({ ...summary, remoteBefore: remoteSha, updatedAt: new Date().toISOString() }, null, 2))
  console.log(JSON.stringify({ ok: true, pushed: snap.commit, ...summary }, null, 2))
  return 0
}

try {
  process.exitCode = main()
} catch (err) {
  console.error(JSON.stringify({ ok: false, error: String(err?.message || err) }))
  process.exitCode = 1
}

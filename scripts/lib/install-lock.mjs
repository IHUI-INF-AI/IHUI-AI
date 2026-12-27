// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * pnpm 安装单例锁(单一真相源)。
 *
 * 背景:同机多个会话同时 `pnpm install` 时,pnpm 自身没有跨进程安装锁;一个进程刚链好
 * `.pnpm`,另一个又把 `node_modules` 清空重建,最终留下 100+ 个残缺包实体、所有端类型检查
 * 假错、dev server 500。2026-12-04 的 `scripts/install-guard.mjs` 挂在 preinstall 上,
 * 但实测 pnpm 9/11 的 preinstall 在 node_modules 已被 purge/relink 之后才执行,挡不住清空。
 *
 * 现在真正的闸门放在 pnpm 入口(`scripts/lib/pnpm-entry-guard.mjs`,由
 * `scripts/install-pnpm-guard-shim.mjs` 幂等注入 corepack 缓存的 pnpm 入口):任何会改动
 * node_modules 的命令(add/install/remove/update/...)在 pnpm 清理/重链之前先抢锁;
 * 拿不到锁直接退出,连 purge 都不会发生。
 *
 * 锁文件固定为 `.ihui-agent/state/install-guard/install.lock`,用 `wx` 原子创建;
 * 进程存活时锁永不自动过期,只有持有者进程已死才回收,避免长安装被误判超时。
 */

import fs from 'node:fs'
import path from 'node:path'

const TTL_MS = 45 * 60 * 1000

const MUTATING_COMMANDS = new Set([
  'install',
  'i',
  'install-test',
  'it',
  'add',
  'remove',
  'rm',
  'uninstall',
  'un',
  'update',
  'up',
  'upgrade',
  'dedupe',
  'rebuild',
  'rb',
  'fetch',
  'prune',
  'clean',
  'link',
  'ln',
  'unlink',
  'patch',
  'patch-commit',
  'patch-remove',
  'approve-builds',
  'deploy',
  'import',
])

// 会吃掉后一个参数的全局选项(分类命令时必须跳过它们的值,否则 `--filter install` 会被误判为 install 命令)
const VALUE_FLAGS = new Set([
  '-C',
  '--dir',
  '-F',
  '--filter',
  '--workspace',
  '--config',
  '--reporter',
  '--loglevel',
  '--package',
  '--registry',
  '--store-dir',
  '--virtual-store-dir',
  '--modules-dir',
  '--test-pattern',
  '--changed-files-ignore-pattern',
  '--resume-from',
  '--output',
  '--stream',
  '--tag',
  '--access',
])

/**
 * 判断一次 pnpm 调用是否会改动项目 node_modules。
 * @param {string[]} args process.argv.slice(2)
 * @returns {{ mutating: boolean, command: string }}
 */
function classifyPnpmCommand(args) {
  const list = Array.isArray(args) ? args : []
  const positional = []
  for (let i = 0; i < list.length; i += 1) {
    const arg = String(list[i] ?? '')
    if (VALUE_FLAGS.has(arg)) {
      i += 1
      continue
    }
    if (arg.startsWith('-')) {
      if (arg === '--version' || arg === '-v' || arg === '--help' || arg === '-h') {
        return { mutating: false, command: 'help' }
      }
      continue
    }
    positional.push(arg)
  }
  const command = (positional[0] ?? '').toLowerCase()
  if (positional.length === 0) {
    // 不带任何子命令的 `pnpm`(或只带 --frozen-lockfile/--offline 等安装选项)等价于 install
    return { mutating: true, command: 'install' }
  }
  if (MUTATING_COMMANDS.has(command)) return { mutating: true, command }
  // store prune / store add 会改全局内容寻址仓库;audit --fix 会改 lockfile 与 node_modules
  if (command === 'store' && (positional[1] === 'prune' || positional[1] === 'add')) {
    return { mutating: true, command: `store ${positional[1]}` }
  }
  if (command === 'audit' && list.some((arg) => String(arg) === '--fix')) {
    return { mutating: true, command: 'audit --fix' }
  }
  return { mutating: false, command }
}

/**
 * 从参数里提取 -C/--dir 指定的目录(可能没有)。
 * @param {string[]} args
 * @returns {string | null}
 */
function dirArgOf(args) {
  const list = Array.isArray(args) ? args : []
  for (let i = 0; i < list.length; i += 1) {
    const arg = String(list[i] ?? '')
    if (arg === '-C' || arg === '--dir') return i + 1 < list.length ? String(list[i + 1]) : null
    if (arg.startsWith('--dir=')) return arg.slice('--dir='.length)
    if (arg.startsWith('-C=')) return arg.slice('-C='.length)
  }
  return null
}

/**
 * 从起始目录向上找到 IHUI-AI 仓库根(必须有 package.json、pnpm-workspace.yaml 与本锁库)。
 * @param {string} startDir
 * @returns {string | null}
 */
function findRepoRoot(startDir) {
  let dir = path.resolve(startDir || process.cwd())
  for (let depth = 0; depth < 40; depth += 1) {
    try {
      const pkgPath = path.join(dir, 'package.json')
      if (
        fs.existsSync(pkgPath) &&
        fs.existsSync(path.join(dir, 'pnpm-workspace.yaml')) &&
        fs.existsSync(path.join(dir, 'scripts', 'lib', 'install-lock.mjs'))
      ) {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
        if (pkg && pkg.name === 'ihui-ai') return dir
      }
    } catch {
      /* 向上继续找 */
    }
    const parent = path.dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return null
}

function lockDirOf(root) {
  return path.join(root, '.ihui-agent', 'state', 'install-guard')
}

function lockFileOf(root) {
  return path.join(lockDirOf(root), 'install.lock')
}

function isProcessAlive(pid) {
  const n = Number(pid)
  if (!Number.isFinite(n) || n <= 0) return false
  try {
    process.kill(n, 0)
    return true
  } catch (err) {
    return err && err.code === 'EPERM'
  }
}

function readLock(root) {
  const file = lockFileOf(root)
  if (!fs.existsSync(file)) return null
  try {
    const stat = fs.statSync(file)
    const meta = JSON.parse(fs.readFileSync(file, 'utf8'))
    return {
      file,
      pid: Number(meta.pid ?? 0),
      startedAt: Number(meta.startedAt ?? stat.mtimeMs),
      mtimeMs: stat.mtimeMs,
      cwd: String(meta.cwd ?? ''),
      argv: Array.isArray(meta.argv) ? meta.argv : [],
      command: String(meta.command ?? ''),
      kind: String(meta.kind ?? ''),
    }
  } catch {
    return { file, pid: 0, startedAt: 0, mtimeMs: 0, cwd: '', argv: [], command: '', kind: '', corrupt: true }
  }
}

function removeLegacyLocks(root) {
  const dir = lockDirOf(root)
  if (!fs.existsSync(dir)) return 0
  let count = 0
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith('.lock') || name === 'install.lock') continue
    try {
      fs.rmSync(path.join(dir, name), { force: true })
      count += 1
    } catch {
      /* 别人先删也无妨 */
    }
  }
  return count
}

/**
 * 回收失效锁:持有者进程已死 / 锁内容损坏 / 无主且超时。
 * 持有者进程仍存活时绝不自动回收(哪怕超过 TTL),防止长安装期间被第二个进程插队。
 * @returns {{ removed: boolean, reason?: string, holder?: object | null }}
 */
function pruneStaleLock(root) {
  const holder = readLock(root)
  if (!holder) return { removed: false, holder: null }
  const now = Date.now()
  const alive = isProcessAlive(holder.pid)
  if (alive) return { removed: false, holder }
  let reason = 'dead'
  if (holder.corrupt) reason = 'corrupt'
  else if (!holder.pid) reason = 'invalid-pid'
  else if (now - (holder.startedAt || holder.mtimeMs) > TTL_MS) reason = 'dead+expired'
  try {
    fs.rmSync(holder.file, { force: true })
    return { removed: true, reason, holder }
  } catch {
    return { removed: false, holder }
  }
}

/**
 * 原子抢锁。成功返回 { ok: true, holder };失败返回 { ok: false, holder: 当前持有者 }。
 * @param {string} root
 * @param {{ pid?: number, cwd?: string, argv?: string[], command?: string, kind?: string }} [meta]
 */
function acquireLock(root, meta = {}) {
  fs.mkdirSync(lockDirOf(root), { recursive: true })
  removeLegacyLocks(root)
  const stale = pruneStaleLock(root)
  if (stale.holder && !stale.removed && isProcessAlive(stale.holder.pid)) {
    return { ok: false, holder: stale.holder }
  }
  const pid = Number(meta.pid ?? process.pid)
  const payload = {
    pid,
    startedAt: Date.now(),
    cwd: String(meta.cwd ?? process.cwd()),
    argv: Array.isArray(meta.argv) ? meta.argv : [],
    command: String(meta.command ?? ''),
    kind: String(meta.kind ?? ''),
    hostname: process.env.COMPUTERNAME || process.env.HOSTNAME || '',
  }
  const file = lockFileOf(root)
  try {
    fs.writeFileSync(file, JSON.stringify(payload, null, 2), { flag: 'wx' })
    return { ok: true, holder: { ...payload, file } }
  } catch (err) {
    if (err && err.code === 'EEXIST') {
      const holder = readLock(root)
      if (holder && isProcessAlive(holder.pid)) return { ok: false, holder }
      // 并发回收后可能刚被释放,再试一次;仍失败则把当前持有者交给调用方报告
      try {
        fs.writeFileSync(file, JSON.stringify(payload, null, 2), { flag: 'wx' })
        return { ok: true, holder: { ...payload, file } }
      } catch {
        return { ok: false, holder: readLock(root) }
      }
    }
    throw err
  }
}

/**
 * 只释放自己持有的锁。
 * @returns {boolean}
 */
function releaseLock(root, pid = process.pid) {
  const holder = readLock(root)
  if (!holder) return false
  if (Number(holder.pid) !== Number(pid)) return false
  try {
    fs.rmSync(holder.file, { force: true })
    return true
  } catch {
    return false
  }
}

function describeHolder(holder) {
  if (!holder) return '无持有者'
  const when = holder.startedAt ? new Date(holder.startedAt).toLocaleString('zh-CN') : '未知时间'
  const alive = isProcessAlive(holder.pid)
  const cmd = holder.command ? ` command=${holder.command}` : ''
  const argv = holder.argv && holder.argv.length > 0 ? ` argv=${holder.argv.join(' ').slice(0, 160)}` : ''
  const cwd = holder.cwd ? ` cwd=${holder.cwd}` : ''
  return `pid=${holder.pid} alive=${alive} since=${when} kind=${holder.kind || 'unknown'}${cmd}${cwd}${argv}`
}

export {
  TTL_MS,
  MUTATING_COMMANDS,
  classifyPnpmCommand,
  dirArgOf,
  findRepoRoot,
  lockDirOf,
  lockFileOf,
  isProcessAlive,
  readLock,
  removeLegacyLocks,
  pruneStaleLock,
  acquireLock,
  releaseLock,
  describeHolder,
}

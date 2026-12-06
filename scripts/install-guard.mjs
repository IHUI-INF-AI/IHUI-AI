#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 安装单例守卫(install singleton guard)。
 *
 * 背景(2026-12-04 实测):同机上三个 `pnpm install` 并发时会把 `.pnpm` 互相清空 ——
 * 一个死在 194 秒 CPU 冻结,另两个推进中途互相删目录,结果 150+ 个包实体残缺,
 * 四端类型检查凭空报出几千个假错。pnpm 自身在本机没有可用的跨进程安装锁。
 *
 * 机制:锁目录 + 存活进程复核。
 *   preinstall  -> `node scripts/install-guard.mjs`          抢占锁(记 pnpm 主进程 pid)
 *   postinstall -> `node scripts/install-guard.mjs --release` 安装结束释放
 *   --status     只读查看当前持有者
 *   --prune      回收"进程已死 / 超过 TTL"的过期锁
 *
 * 关键:锁里记的是 **pnpm 主进程** 的 pid(process.ppid),不是本脚本自己的 pid ——
 * 本脚本在 preinstall 阶段执行完就退出,若记自己的 pid 会被下一次检查误判为"持有者已死"。
 */
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const REPO_ROOT = path.resolve(import.meta.dirname, '..')
const LOCK_DIR = path.join(REPO_ROOT, '.ihui-agent', 'state', 'install-guard')
const TTL_MS = 45 * 60 * 1000

function readHolders() {
  if (!fs.existsSync(LOCK_DIR)) return []
  return fs
    .readdirSync(LOCK_DIR)
    .filter((f) => f.endsWith('.lock'))
    .map((f) => {
      const p = path.join(LOCK_DIR, f)
      let meta = {}
      try {
        meta = JSON.parse(fs.readFileSync(p, 'utf8'))
      } catch {
        meta = { pid: 0, startedAt: 0 }
      }
      const st = fs.statSync(p)
      return { file: p, pid: Number(meta.pid ?? 0), startedAt: Number(meta.startedAt ?? 0), mtimeMs: st.mtimeMs, cwd: meta.cwd ?? '' }
    })
}

function isAlive(pid) {
  if (!pid || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (err) {
    return err.code === 'EPERM'
  }
}

function pruneStale() {
  const now = Date.now()
  const removed = []
  for (const h of readHolders()) {
    const expired = now - (h.startedAt || h.mtimeMs) > TTL_MS
    if (!isAlive(h.pid) || expired) {
      try {
        fs.rmSync(h.file, { force: true })
        removed.push({ pid: h.pid, reason: isAlive(h.pid) ? 'expired' : 'dead' })
      } catch {
        /* 并发下别人先回收也算成功 */
      }
    }
  }
  return removed
}

const ownerPid = Number(process.ppid) || process.pid
const mode = process.argv.includes('--status')
  ? 'status'
  : process.argv.includes('--prune')
    ? 'prune'
    : process.argv.includes('--release')
      ? 'release'
      : 'acquire'

if (mode === 'status') {
  const holders = readHolders()
  if (holders.length === 0) {
    console.log('[install-guard] 无持有者,可以开始安装')
    process.exit(0)
  }
  for (const h of holders) {
    console.log(
      `[install-guard] 持有中 pnpm-pid=${h.pid} alive=${isAlive(h.pid)} since=${new Date(h.startedAt || h.mtimeMs).toISOString()} cwd=${h.cwd}`,
    )
  }
  process.exit(2)
}

if (mode === 'prune') {
  const removed = pruneStale()
  console.log(`[install-guard] 回收 ${removed.length} 个过期/失效锁`)
  for (const r of removed) console.log(`  - pid=${r.pid} (${r.reason})`)
  process.exit(0)
}

if (mode === 'release') {
  const target = path.join(LOCK_DIR, `${ownerPid}.lock`)
  let released = false
  if (fs.existsSync(target)) {
    fs.rmSync(target, { force: true })
    released = true
  }
  console.log(`[install-guard] 释放 pnpm-pid=${ownerPid} 的锁 released=${released}`)
  process.exit(0)
}

// acquire:先回收过期锁,再抢占
fs.mkdirSync(LOCK_DIR, { recursive: true })
const pruned = pruneStale()
for (const r of pruned) console.log(`[install-guard] 回收过期锁 pnpm-pid=${r.pid} (${r.reason})`)

const held = readHolders().filter((h) => isAlive(h.pid) && h.pid !== ownerPid)
if (held.length > 0) {
  const who = held.map((h) => `pnpm-pid=${h.pid}(起于 ${new Date(h.startedAt || h.mtimeMs).toLocaleString('zh-CN')})`).join('; ')
  console.error(
    [
      '[install-guard] 拒绝并发安装:已有 install 在跑。',
      `  持有者:${who}`,
      '  原因:同机多个 pnpm install 会互相清空 node_modules/.pnpm,实测造成 150+ 个包实体残缺。',
      '  下一步:等对方结束后重跑;若确认对方已死,执行 node scripts/install-guard.mjs --prune 再重试。',
    ].join('\n'),
  )
  process.exit(1)
}

const lockFile = path.join(LOCK_DIR, `${ownerPid}.lock`)
if (fs.existsSync(lockFile)) {
  console.log(`[install-guard] 本项目 pnpm-pid=${ownerPid} 已持锁(嵌套 install),放行`)
  process.exit(0)
}

try {
  fs.writeFileSync(
    lockFile,
    JSON.stringify({ pid: ownerPid, startedAt: Date.now(), cwd: process.cwd(), argv: process.argv.slice(2) }),
    { flag: 'wx' },
  )
} catch (err) {
  if (err.code === 'EEXIST') {
    console.error('[install-guard] 抢占锁失败(与他人同时创建),请稍后重试或先跑 --status 查看。')
    process.exit(1)
  }
  throw err
}

console.log(`[install-guard] 已获得安装锁 pnpm-pid=${ownerPid}`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * i18n-write-lock.mjs — 语言包写盘互斥锁的**唯一实现**(2026-12-24 立)。
 *
 * 立因(当天实测):多个会话同时补词条/跑翻译流水线,`i18n-add-keys` / `i18n-apply`
 * 各自"读整份 JSON → 内存里改 → 整文件写回",既无互斥也无原子替换。A 先读、B 先写、
 * A 后写 ⇒ B 刚补的词条被 A 的旧快照整份盖掉,同一批标签被并发覆盖四次。
 *
 * 纪律与 worktree-write-lease 同向:
 *  - 原子创建(open 'wx'),不做"先读再写"的竞态;
 *  - 只有 pid 活着才算持有;pid 死了/文件内容坏且够旧 = 陈旧锁,可抢占;
 *  - 抢不到就等(默认最多 120s,`IHUI_I18N_LOCK_WAIT_MS` 可调),等不到返回 ok:false,
 *    调用方必须 exit 2 且一个字节都不写,绝不静默跳过锁;
 *  - 抢占陈旧锁只 rename 到本进程专属墓碑再删,避免两个抢占者互删对方刚建的新锁。
 */
import {
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { sleepSync } from './script-utils.mjs'
import { pidAlive } from './home-heal-lock.mjs'

const LOCK_REL = '.ihui-agent/state/i18n-write.lock'
const DEFAULT_WAIT_MS = 120_000
const DEFAULT_POLL_MS = 100
const FRESH_EMPTY_GUARD_MS = 10_000

export function i18nWriteLockPath(root = process.cwd()) {
  return join(root, LOCK_REL)
}

function lockBody(owner) {
  return `${process.pid}\n${Date.now()}\n${String(owner || 'i18n-writer').replace(/[\r\n]+/g, ' ')}\n`
}

function readLock(path) {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return null
  }
}

/** 锁当前是否被活进程持有。空内容/坏内容按新鲜度保护写入窗口。 */
export function readI18nWriteLock({ root = process.cwd(), path } = {}) {
  const lockPath = path ?? i18nWriteLockPath(root)
  const raw = readLock(lockPath)
  if (raw === null) return { active: false, stale: false, raw: null, path: lockPath }
  const lines = raw.split(/\r?\n/)
  const pid = Number(lines[0])
  if (!Number.isInteger(pid) || pid <= 0) {
    let fresh = false
    try {
      fresh = Date.now() - statSync(lockPath).mtimeMs < FRESH_EMPTY_GUARD_MS
    } catch {
      fresh = false
    }
    return { active: fresh, stale: !fresh, raw, path: lockPath, holderPid: null, owner: lines[2] || '' }
  }
  const active = pidAlive(pid)
  return {
    active,
    stale: !active,
    raw,
    path: lockPath,
    holderPid: pid,
    owner: lines[2] || '',
    startedAt: Number(lines[1]) || 0,
  }
}

export function releaseI18nWriteLock({ root = process.cwd(), path, pid = process.pid } = {}) {
  const lockPath = path ?? i18nWriteLockPath(root)
  const raw = readLock(lockPath)
  if (raw === null) return { ok: true, released: false, why: 'absent' }
  const holderPid = Number(String(raw).split(/\r?\n/)[0])
  if (holderPid !== pid) return { ok: false, released: false, why: 'not-owner' }
  const retired = `${lockPath}.released-${pid}-${Date.now()}-${randomBytes(4).toString('hex')}`
  try {
    renameSync(lockPath, retired)
  } catch (e) {
    return { ok: false, released: false, why: `rename-failed:${e?.code ?? e?.message ?? e}` }
  }
  try {
    unlinkSync(retired)
  } catch {
    /* 活锁名字已腾空;墓碑清理失败不影响互斥语义 */
  }
  return { ok: true, released: true }
}

/**
 * 获取语言包写锁。成功返回 { ok:true, path, release() };失败 { ok:false, why, holder }。
 */
export function acquireI18nWriteLock({
  root = process.cwd(),
  owner = 'i18n-writer',
  waitMs,
  pollMs = DEFAULT_POLL_MS,
  path,
} = {}) {
  const lockPath = path ?? i18nWriteLockPath(root)
  const envWait = Number(process.env.IHUI_I18N_LOCK_WAIT_MS)
  const timeout =
    Number.isFinite(waitMs) && waitMs >= 0
      ? waitMs
      : Number.isFinite(envWait) && envWait >= 0
        ? envWait
        : DEFAULT_WAIT_MS
  try {
    mkdirSync(dirname(lockPath), { recursive: true })
  } catch (e) {
    return { ok: false, why: `mkdir-failed:${e?.message ?? e}`, path: lockPath, holder: null }
  }
  const started = Date.now()
  let holder = null
  for (;;) {
    try {
      const fd = openSync(lockPath, 'wx')
      try {
        writeFileSync(fd, lockBody(owner), 'utf8')
      } finally {
        closeSync(fd)
      }
      return {
        ok: true,
        path: lockPath,
        owner,
        pid: process.pid,
        release: () => releaseI18nWriteLock({ path: lockPath, pid: process.pid }),
      }
    } catch (e) {
      if (e?.code !== 'EEXIST') {
        return { ok: false, why: `create-failed:${e?.message ?? e}`, path: lockPath, holder }
      }
    }
    const cur = readI18nWriteLock({ path: lockPath })
    holder = cur.raw
    if (!cur.active) {
      const stalePath = `${lockPath}.stale-${process.pid}-${Date.now()}-${randomBytes(4).toString('hex')}`
      try {
        renameSync(lockPath, stalePath)
      } catch {
        // 已被别的等待者抢先清走或刚好被释放 ⇒ 立刻回环重试,绝不误删新锁
        continue
      }
      try {
        unlinkSync(stalePath)
      } catch {
        /* 墓碑清理失败无碍 */
      }
      continue
    }
    if (Date.now() - started >= timeout) {
      return {
        ok: false,
        why: `timeout(${timeout}ms)`,
        path: lockPath,
        holder,
      }
    }
    sleepSync(pollMs)
  }
}

export const __test__ = { LOCK_REL, lockBody, FRESH_EMPTY_GUARD_MS }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

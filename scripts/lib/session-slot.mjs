// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 会话单通道排队闸(2026-12-06 立)
 *
 * 背景:上游账号的并发会话上限是**全账号**口径 —— 实测报错
 * `TM.00001041 并发会话数已达上限(3个)`。本机同时开两个会话只会互相撞墙,
 * 撞出来的那一班会被记成票的失败,好票被一步步封掉(近 30 天 session-failed 94 笔
 * 里有明确的上游类)。这里在 spawn 会话前抢一个跨进程槽位:抢到就跑,抢不到排队等,
 * 等不到就按施工级故障返回(不占票额、不算票连败)。
 *
 * 本机文件系统硬约束:**unlink / Remove-Item 静默无效**(返回成功但文件还在),
 * 所以"释放锁"只能 rename 走,落到 `.ihui-agent/state/session-slot.released/`。
 * 与 ref-lock-sweeper 同一套规矩:只 rename,不删除。
 *
 * 判活口径(§0.3 取不到不冒充):
 * - 持有者进程不在 ⇒ 立刻判残留(最可靠的一档);
 * - 锁龄超过 staleMs ⇒ 兜底判残留(pid 复用 / 进程被挂起时仍能自愈);
 * - 读不出来(半截 JSON) ⇒ 按残留处理,但要求锁龄 > 30s,避免把刚建的一瞬当残留。
 */
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  statSync,
  writeSync,
} from 'node:fs'
import { randomBytes } from 'node:crypto'
import { dirname, join } from 'node:path'

const STATE_PARTS = ['.ihui-agent', 'state']
const CORRUPT_MIN_AGE_MS = 30_000

/** 槽位锁文件路径(与台账同目录,巡检一眼能看见)。 */
export function sessionSlotPath(root) {
  return join(root, ...STATE_PARTS, 'session-slot.lock')
}

/** 释放/清障的落点(本机删不掉文件,只能移走)。 */
export function sessionSlotReleasedDir(root) {
  return join(root, ...STATE_PARTS, 'session-slot.released')
}

/** 进程是否还活着。EPERM 说明进程在、只是没权限发信号 ⇒ 仍算活着。 */
export function isPidAlive(pid) {
  const n = Number(pid)
  if (!Number.isInteger(n) || n <= 0) return false
  try {
    process.kill(n, 0)
    return true
  } catch (e) {
    return e && e.code === 'EPERM'
  }
}

/** 当前持有者(读不到 ⇒ null,不代表没锁)。 */
export function readSessionSlot(root) {
  return readHolder(sessionSlotPath(root))
}

function readHolder(path) {
  try {
    const raw = readFileSync(path, 'utf8')
    const j = JSON.parse(raw)
    return j && typeof j === 'object' ? j : null
  } catch {
    return null
  }
}

function sleepSync(ms) {
  if (!(ms > 0)) return
  const sab = new Int32Array(new SharedArrayBuffer(4))
  Atomics.wait(sab, 0, 0, ms)
}

function quarantine(root, path) {
  try {
    if (!existsSync(path)) return true
    const dir = sessionSlotReleasedDir(root)
    mkdirSync(dir, { recursive: true })
    const to = join(dir, `${Date.now()}-${randomBytes(4).toString('hex')}.lock`)
    renameSync(path, to)
    return true
  } catch {
    return false
  }
}

/**
 * 抢槽位。返回 `{ ok:true, handle, waitedMs }` 或 `{ ok:false, holder, waitedMs, why }`。
 * 同步实现:调用方(auto-evolve 的 dispatchSession)本身就是同步 spawn 的形态,
 * 引入异步会把整条落地链改成 Promise,收益不抵风险。
 */
export function acquireSessionSlot({
  root,
  owner = 'unknown',
  maxWaitMs = 15 * 60_000,
  staleMs = 60 * 60_000,
  pollMs = 2000,
  now = () => Date.now(),
} = {}) {
  if (!root) throw new Error('acquireSessionSlot 需要 root')
  const path = sessionSlotPath(root)
  mkdirSync(dirname(path), { recursive: true })
  const token = randomBytes(8).toString('hex')
  const startedAt = now()
  const stamp = new Date(startedAt).toISOString()

  const tryCreate = () => {
    let fd
    try {
      fd = openSync(path, 'wx')
    } catch (e) {
      if (e && e.code === 'EEXIST') return false
      throw e
    }
    try {
      writeSync(fd, JSON.stringify({ token, pid: process.pid, owner, at: stamp }))
    } finally {
      closeSync(fd)
    }
    return true
  }

  for (;;) {
    if (tryCreate()) {
      return {
        ok: true,
        waitedMs: now() - startedAt,
        handle: { root, path, token, owner, at: stamp },
      }
    }

    const holder = readHolder(path)
    let ageMs = 0
    try {
      ageMs = now() - statSync(path).mtimeMs
    } catch {
      /* 刚被释放:下一圈直接重抢 */
    }
    const corrupt = !holder
    const stale =
      (holder && !isPidAlive(holder.pid)) ||
      ageMs > staleMs ||
      (corrupt && ageMs > CORRUPT_MIN_AGE_MS)

    if (stale) {
      // 判残留后再复核一次持有者身份,避免把别人刚重建的新锁当成旧锁移走(移走 = 放行两个会话)。
      const sigOf = (h) => (h ? `${h.token ?? ''}|${h.pid ?? ''}|${h.at ?? ''}` : 'corrupt')
      const before = sigOf(holder)
      if (sigOf(readHolder(path)) === before) {
        if (quarantine(root, path)) continue
      }
    }

    const waited = now() - startedAt
    if (waited >= maxWaitMs) {
      return {
        ok: false,
        waitedMs: waited,
        holder,
        why: `等待 ${Math.round(waited / 1000)}s 仍未轮上(上限 ${Math.round(maxWaitMs / 1000)}s)`,
      }
    }
    sleepSync(Math.min(pollMs, maxWaitMs - waited))
  }
}

/** 释放槽位;只放自己那把(token 对不上就不动,防止误放别人的锁)。 */
export function releaseSessionSlot(handle) {
  if (!handle || !handle.path || !handle.token) return false
  const holder = readHolder(handle.path)
  if (!holder && !existsSync(handle.path)) return true
  if (holder && holder.token !== handle.token) return false
  return quarantine(handle.root, handle.path)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

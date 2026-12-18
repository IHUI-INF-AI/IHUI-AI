// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工作树写租约(2026-12-13 立,G-67 回退事故的最后一格)。
 *
 * 事实依据:20:17 的自治会话已经把 pnpm-lock.yaml 改成 vm2 3.12.2,不到一分钟被并发
 * git-sync-converge/checkout 回退成 3.11.7;会话清单还在,产物却没了。根因不是模型,
 * 是**工作树没有互斥写窗口**。本租约只做一件事:自治会话写文件 -> 落账提交期间,
 * 所有会 checkout/merge 的自动化必须先读这份租约;活着且未过期就让路。
 *
 * 纪律:
 *  - 原子创建(open 'wx'),不做“先读再写”的竞态;
 *  - 只有 pid 活着且未过期才算 active;pid 死了/过期 = stale,可抢占;
 *  - 同一 nonce(通过环境变量传给子进程)视为持有者,允许它自己的落账/推送腿通过;
 *  - 不猜、不静默:抢不到就返回 holder,调用方记 deferred,不冒充拿到锁。
 */
import { closeSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'

export const LEASE_REL = '.ihui-agent/state/worktree-write.lease.json'
export const DEFAULT_TTL_MS = 45 * 60_000

function leasePath(root) {
  return join(root, LEASE_REL)
}

function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

export function readWorktreeLease({ root = process.cwd(), now = Date.now() } = {}) {
  const path = leasePath(root)
  let raw
  try {
    raw = readFileSync(path, 'utf8')
  } catch {
    return { active: false, stale: false, holder: null, path }
  }
  let holder
  try {
    holder = JSON.parse(raw)
  } catch {
    return { active: false, stale: true, holder: null, path, why: 'lease-json-invalid' }
  }
  const alive = pidAlive(Number(holder.pid))
  const expired = !Number.isFinite(Number(holder.expiresAt)) || Number(holder.expiresAt) <= now
  const active = alive && !expired
  return {
    active,
    stale: !active,
    holder,
    path,
    why: active ? 'held' : !alive ? 'pid-dead' : 'expired',
  }
}

export function acquireWorktreeLease({
  root = process.cwd(),
  owner = 'auto-evolve',
  ticketKey = '',
  ttlMs = DEFAULT_TTL_MS,
  nonce = randomBytes(12).toString('hex'),
  now = Date.now(),
} = {}) {
  const path = leasePath(root)
  const body = JSON.stringify(
    {
      v: 1,
      pid: process.pid,
      owner,
      ticketKey,
      nonce,
      startedAt: new Date(now).toISOString(),
      expiresAt: now + ttlMs,
      host: process.env.COMPUTERNAME ?? '',
    },
    null,
    2,
  )
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fd = openSync(path, 'wx')
      writeFileSync(fd, body, 'utf8')
      closeSync(fd)
      return { ok: true, nonce, path, holder: JSON.parse(body) }
    } catch (e) {
      if (e?.code !== 'EEXIST') return { ok: false, why: `create-failed:${e?.message ?? e}`, path }
      const cur = readWorktreeLease({ root, now })
      if (cur.active) return { ok: false, why: 'held', holder: cur.holder, path }
      // stale:先 rename 再删,避免和另一个抢占者同时 unlink 同一个 inode。
      const stalePath = `${path}.stale-${process.pid}-${Date.now()}`
      try {
        renameSync(path, stalePath)
        unlinkSync(stalePath)
      } catch {
        try {
          unlinkSync(path)
        } catch {
          /* 下一轮重试 */
        }
      }
    }
  }
  return { ok: false, why: 'contended', path }
}

export function releaseWorktreeLease({ root = process.cwd(), nonce } = {}) {
  const cur = readWorktreeLease({ root })
  if (!cur.holder) return { ok: true, released: false, why: 'no-lease' }
  if (nonce && cur.holder.nonce !== nonce) return { ok: false, released: false, why: 'not-owner' }
  // Windows 上本机某些安全/同步进程会短暂持有 lease 文件句柄,unlink 报成功但名字仍可读;
  // 先 rename 把“活锁路径”腾空,rename 也不行才退到写 expiresAt=0 的墓碑。
  const retired = `${cur.path}.released-${process.pid}-${Date.now()}`
  try {
    renameSync(cur.path, retired)
    return { ok: true, released: true, retired }
  } catch {
    try {
      writeFileSync(
        cur.path,
        JSON.stringify({ ...cur.holder, expiresAt: 0, releasedAt: new Date().toISOString() }, null, 2),
        'utf8',
      )
      return { ok: true, released: true, tombstone: true }
    } catch (e) {
      return { ok: false, released: false, why: String(e?.message ?? e) }
    }
  }
}

/**
 * 供 git-sync-converge 等写树腿使用:同一 nonce 放行,否则 active 就让路。
 * 返回 {allow:boolean, reason, holder}
 */
export function checkWorktreeLeaseForWriter({ root = process.cwd(), envNonce = process.env.IHUI_WRITE_LEASE_NONCE } = {}) {
  const cur = readWorktreeLease({ root })
  if (!cur.active) return { allow: true, reason: cur.stale ? `stale:${cur.why}` : 'free', holder: cur.holder }
  if (envNonce && cur.holder?.nonce === envNonce) return { allow: true, reason: 'owner', holder: cur.holder }
  return { allow: false, reason: 'held', holder: cur.holder }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

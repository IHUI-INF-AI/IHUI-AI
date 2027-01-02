// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  clearRemoteSessionPresence,
  countActiveRemoteViewers,
  isRemoteSessionActive,
  listActiveRemoteSessions,
  pruneStaleRemoteSessionFiles,
  waitForRemoteSessionsIdle,
  writeRemoteSessionPresence,
} from '../remote-session-guard.mjs'

function withTempDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-remote-guard-'))
  const prev = process.env.IHUI_REMOTE_SESSION_DIR
  process.env.IHUI_REMOTE_SESSION_DIR = dir
  return Promise.resolve()
    .then(() => fn(dir))
    .finally(() => {
      if (prev === undefined) delete process.env.IHUI_REMOTE_SESSION_DIR
      else process.env.IHUI_REMOTE_SESSION_DIR = prev
      rmSync(dir, { recursive: true, force: true })
    })
}

test('无在场文件或 count=0 视为空闲', () =>
  withTempDir(() => {
    assert.equal(isRemoteSessionActive(), false)
    writeRemoteSessionPresence('edge-1', 0)
    assert.equal(isRemoteSessionActive(), false)
    assert.equal(countActiveRemoteViewers(), 0)
  }))

test('多个边缘实例按 viewer 总数汇总，清除后立即空闲', () =>
  withTempDir(() => {
    writeRemoteSessionPresence('edge-a', 1)
    writeRemoteSessionPresence('edge-b', 2)
    assert.equal(countActiveRemoteViewers(), 3)
    assert.equal(listActiveRemoteSessions().length, 2)
    clearRemoteSessionPresence('edge-a')
    clearRemoteSessionPresence('edge-b')
    assert.equal(isRemoteSessionActive(), false)
  }))

test('过期在场记录不阻塞部署（边缘崩溃/强杀兜底）', () =>
  withTempDir(() => {
    const staleAt = Date.now() - 60_000
    writeRemoteSessionPresence('edge-crashed', 3, staleAt)
    assert.equal(isRemoteSessionActive(), false)
    writeRemoteSessionPresence('edge-live', 1, Date.now())
    assert.equal(countActiveRemoteViewers(), 1)
  }))

test('waitForRemoteSessionsIdle 等会话结束且连续静默 quietMs 才放行', () =>
  withTempDir(async () => {
    writeRemoteSessionPresence('edge-x', 1)
    const logs = []
    const started = Date.now()
    const wait = waitForRemoteSessionsIdle({
      quietMs: 150,
      pollMs: 20,
      logEveryMs: 0,
      log: (m) => logs.push(m),
    })
    await new Promise((r) => setTimeout(r, 80))
    clearRemoteSessionPresence('edge-x')
    await wait
    const elapsed = Date.now() - started
    assert.ok(elapsed >= 220, `elapsed=${elapsed}ms 应包含等待会话结束 + 静默窗`)
    assert.ok(logs.some((m) => m.includes('viewer=1') && m.includes('edge-x')))
  }))

test('pruneStaleRemoteSessionFiles 清过期 10 分钟以上的在场文件与残写 tmp，有效文件不动', () =>
  withTempDir((dir) => {
    const now = Date.now()
    writeRemoteSessionPresence('edge-old', 2, now - 30 * 60_000) // expiresAt 已过期 20+ 分钟
    writeRemoteSessionPresence('edge-live', 1, now) // 仍在有效期
    const tmpName = 'edge-dead.json.tmp-1-abc'
    writeFileSync(join(dir, tmpName), '{}')
    const oldT = new Date(now - 30 * 60_000)
    utimesSync(join(dir, tmpName), oldT, oldT)
    const removed = pruneStaleRemoteSessionFiles(now)
    assert.equal(removed, 2)
    assert.equal(existsSync(join(dir, 'edge-old.json')), false)
    assert.equal(existsSync(join(dir, 'edge-live.json')), true)
    assert.equal(existsSync(join(dir, tmpName)), false)
  }))

test('waitForRemoteSessionsIdle 超过 maxWaitMs 不再无限等(返回 false 且留日志)', () =>
  withTempDir(async () => {
    writeRemoteSessionPresence('edge-y', 1)
    let t = 1_000_000
    const logs = []
    const ok = await waitForRemoteSessionsIdle({
      quietMs: 100,
      pollMs: 10,
      maxWaitMs: 1000,
      logEveryMs: 0,
      log: (m) => logs.push(m),
      now: () => t,
      sleep: async () => {
        t += 200
      },
    })
    assert.equal(ok, false, '到等待上限应返回 false(不再等,按原计划继续)')
    assert.ok(logs.some((m) => m.includes('等待上限')), '应留一条到上限不再等的日志')
  }))
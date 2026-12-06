// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, utimesSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import os from 'node:os'

import {
  acquireSessionSlot,
  readSessionSlot,
  releaseSessionSlot,
  sessionSlotPath,
  sessionSlotReleasedDir,
} from '../lib/session-slot.mjs'

const freshRoot = () => mkdtempSync(join(os.tmpdir(), 'ihui-slot-'))

test('① 抢到即独占:第二个人等不到就拿不到,且看得见持有者', () => {
  const root = freshRoot()
  const a = acquireSessionSlot({ root, owner: '甲', maxWaitMs: 0 })
  assert.equal(a.ok, true, '第一个人必须抢到')
  const b = acquireSessionSlot({ root, owner: '乙', maxWaitMs: 0 })
  assert.equal(b.ok, false, '第二个人不得同时拿到')
  assert.equal(b.holder?.owner, '甲', '拿不到时必须点名持有者,否则排队的人不知道在等谁')
  assert.equal(releaseSessionSlot(a.handle), true, '自己那把必须放得掉')
  const c = acquireSessionSlot({ root, owner: '丙', maxWaitMs: 0 })
  assert.equal(c.ok, true, '释放后必须立刻可抢')
  releaseSessionSlot(c.handle)
})

test('② 持有者进程不在 ⇒ 立即判残留,且是移进隔离目录而不是删除', () => {
  const root = freshRoot()
  const path = sessionSlotPath(root)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(
    path,
    JSON.stringify({ token: 'ghost', pid: 999999, owner: '已死的班', at: '2026-12-06T00:00:00.000Z' }),
    'utf8',
  )
  const r = acquireSessionSlot({ root, owner: '接班的班', maxWaitMs: 0 })
  assert.equal(r.ok, true, '死进程的锁必须被当场判残留')
  assert.equal(readSessionSlot(root)?.owner, '接班的班')
  const released = readdirSync(sessionSlotReleasedDir(root))
  assert.equal(released.length, 1, '旧锁必须留档在隔离目录(本机删不掉文件,只许移走)')
  releaseSessionSlot(r.handle)
})

test('③ 锁龄超过阈值也算残留(pid 复用的兜底)', () => {
  const root = freshRoot()
  const a = acquireSessionSlot({ root, owner: '老锁', maxWaitMs: 0 })
  assert.equal(a.ok, true)
  const old = new Date(Date.now() - 2 * 60 * 60_000)
  utimesSync(sessionSlotPath(root), old, old)
  const b = acquireSessionSlot({ root, owner: '新锁', maxWaitMs: 0, staleMs: 60_000 })
  assert.equal(b.ok, true, '超龄的锁必须能自愈,否则一次崩溃就永久堵死整条会话通道')
  assert.equal(readSessionSlot(root)?.owner, '新锁')
  releaseSessionSlot(b.handle)
})

test('④ 别人的锁不能被误放(token 对不上就不动)', () => {
  const root = freshRoot()
  const a = acquireSessionSlot({ root, owner: '甲', maxWaitMs: 0 })
  const foreign = { root, path: sessionSlotPath(root), token: 'not-mine', owner: '乙' }
  assert.equal(releaseSessionSlot(foreign), false, '误放等于同时放行两个会话')
  assert.equal(readSessionSlot(root)?.owner, '甲', '原锁必须原样还在')
  assert.equal(existsSync(sessionSlotPath(root)), true)
  releaseSessionSlot(a.handle)
  assert.equal(existsSync(sessionSlotPath(root)), false, '自己释放后锁文件应当已移走')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

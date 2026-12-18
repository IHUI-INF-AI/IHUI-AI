// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 工作树写租约回归:自治会话写窗口内必须挡住并发 checkout/merge,且释放后必须真放行。
// 2026-12-13 立。跑法:node --test scripts/tests/worktree-write-lease.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  acquireWorktreeLease,
  releaseWorktreeLease,
  checkWorktreeLeaseForWriter,
  readWorktreeLease,
} from '../lib/worktree-write-lease.mjs'

function freshRoot() {
  const root = mkdtempSync(join(tmpdir(), 'ihui-lease-'))
  mkdirSync(join(root, '.ihui-agent', 'state'), { recursive: true })
  return root
}

test('互斥:第二个写者被拒,释放后放行', () => {
  const root = freshRoot()
  try {
    const a = acquireWorktreeLease({ root, owner: 'test-a', ttlMs: 60_000 })
    assert.equal(a.ok, true)
    const b = acquireWorktreeLease({ root, owner: 'test-b', ttlMs: 60_000 })
    assert.equal(b.ok, false)
    assert.equal(b.why, 'held')
    assert.equal(checkWorktreeLeaseForWriter({ root, envNonce: 'other' }).allow, false)
    assert.equal(checkWorktreeLeaseForWriter({ root, envNonce: a.nonce }).allow, true)
    const rel = releaseWorktreeLease({ root, nonce: a.nonce })
    assert.equal(rel.released, true)
    assert.equal(checkWorktreeLeaseForWriter({ root }).allow, true)
    assert.equal(readWorktreeLease({ root }).active, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('非持有者不能释放', () => {
  const root = freshRoot()
  try {
    const a = acquireWorktreeLease({ root, owner: 'test-a', ttlMs: 60_000 })
    assert.equal(a.ok, true)
    const rel = releaseWorktreeLease({ root, nonce: 'not-owner' })
    assert.equal(rel.released, false)
    assert.equal(rel.why, 'not-owner')
    assert.equal(checkWorktreeLeaseForWriter({ root, envNonce: a.nonce }).allow, true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('过期租约可被抢占', () => {
  const root = freshRoot()
  try {
    const leasePath = join(root, '.ihui-agent', 'state', 'worktree-write.lease.json')
    writeFileSync(
      leasePath,
      JSON.stringify({
        v: 1,
        pid: process.pid,
        owner: 'dead-run',
        nonce: 'stale',
        startedAt: new Date(Date.now() - 120_000).toISOString(),
        expiresAt: Date.now() - 60_000,
        host: 'test',
      }),
      'utf8',
    )
    const a = acquireWorktreeLease({ root, owner: 'test-a', ttlMs: 60_000 })
    assert.equal(a.ok, true)
    assert.equal(readWorktreeLease({ root }).holder?.owner, 'test-a')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

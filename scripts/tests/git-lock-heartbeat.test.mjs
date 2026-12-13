import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { __test__ as lock } from '../git-lock.mjs'

function withLock(meta) {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-hb-'))
  writeFileSync(join(dir, 'meta.json'), JSON.stringify(meta), 'utf8')
  return dir
}

test('heartbeatOnce:只推 ts,原样保留 host/pidStart/leaseToken', () => {
  const dir = withLock({
    unitId: 'u-1',
    pid: 12345,
    ts: 1,
    host: 'HOST-A',
    pidStart: 'start-1',
    leaseToken: 'lease-secret',
  })
  try {
    assert.equal(lock.heartbeatOnce({ unitId: 'u-1', dir }), true)
    const meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'))
    assert.ok(meta.ts > 1, 'ts 应被推进')
    assert.equal(meta.unitId, 'u-1')
    assert.equal(meta.pid, 12345)
    assert.equal(meta.host, 'HOST-A')
    assert.equal(meta.pidStart, 'start-1')
    assert.equal(meta.leaseToken, 'lease-secret')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('heartbeatOnce:unitId 不符不续期、不改 meta', () => {
  const dir = withLock({ unitId: 'other', pid: 1, ts: 7 })
  try {
    assert.equal(lock.heartbeatOnce({ unitId: 'u-1', dir }), false)
    const meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'))
    assert.equal(meta.ts, 7)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('heartbeatOnce:锁目录已消失返回 false 且不抛', () => {
  const dir = join(tmpdir(), `ihui-hb-missing-${process.pid}-${Date.now()}`)
  assert.equal(existsSync(dir), false)
  assert.equal(lock.heartbeatOnce({ unitId: 'u-1', dir }), false)
})

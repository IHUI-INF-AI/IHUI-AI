#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * prune-desktop-update-assets.mjs 的回归锁(2027-01-01 立):
 * 只留线上 desktop-feed.json 指向的当前版;未判定一个不删;6 小时内新上传的保留。
 */
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import {
  extractFeedVersion,
  planDesktopUpdatePrune,
  sweepDesktopUpdateAssets,
} from '../prune-desktop-update-assets.mjs'

const HOUR = 3600 * 1000

test('extractFeedVersion 从 live feed 的 payload.url 取版本', () => {
  assert.equal(
    extractFeedVersion({ payload: { url: 'https://www.aizhs.top/dl/update?file=ihui-1.49.8-windows-x86_64.zip' } }),
    '1.49.8',
  )
  assert.equal(extractFeedVersion({}), '')
})

test('plan: 保留当前版,删旧版 zip 与 sig,6 小时内新上传的保留', () => {
  const now = 1_800_000_000_000
  const files = [
    { name: 'ihui-1.49.6-windows-x86_64.zip', mtimeMs: now - 40 * HOUR, size: 100 },
    { name: 'ihui-1.49.6-windows-x86_64.zip.sig', mtimeMs: now - 40 * HOUR, size: 1 },
    { name: 'ihui-1.49.7-windows-x86_64.zip', mtimeMs: now - 20 * HOUR, size: 100 },
    { name: 'ihui-1.49.8-windows-x86_64.zip', mtimeMs: now - 10 * HOUR, size: 100 },
    { name: 'ihui-1.49.8-windows-x86_64.zip.sig', mtimeMs: now - 10 * HOUR, size: 1 },
    { name: 'ihui-1.49.9-windows-x86_64.zip', mtimeMs: now - 1 * HOUR, size: 100 },
    { name: 'other.txt', mtimeMs: now - 99 * HOUR, size: 1 },
  ]
  const p = planDesktopUpdatePrune({ files, keepVersion: '1.49.8', now, graceMs: 6 * HOUR })
  assert.equal(p.ok, true)
  const removed = p.removed.map((f) => f.name).sort()
  assert.deepEqual(removed, [
    'ihui-1.49.6-windows-x86_64.zip',
    'ihui-1.49.6-windows-x86_64.zip.sig',
    'ihui-1.49.7-windows-x86_64.zip',
  ])
  assert.ok(p.keep.some((f) => f.name === 'ihui-1.49.8-windows-x86_64.zip'))
  assert.ok(p.keep.some((f) => f.name === 'ihui-1.49.9-windows-x86_64.zip'), '灰度中的新包不得被删')
})

test('plan: 线上版本号缺失或文件不在目录 ⇒ 未判定,一个不删', () => {
  const files = [{ name: 'ihui-1.49.7-windows-x86_64.zip', mtimeMs: 0, size: 1 }]
  assert.equal(planDesktopUpdatePrune({ files, keepVersion: '', now: 1e15 }).ok, false)
  const p = planDesktopUpdatePrune({ files, keepVersion: '1.49.8', now: 1e15 })
  assert.equal(p.ok, false)
  assert.equal(p.removed.length, 0)
})

test('sweep: 删除旧版保留当前版;目录不存在时不发请求', async () => {
  const root = mkdtempSync(join(tmpdir(), 'desktop-update-gc-'))
  try {
    const dir = join(root, 'apps', 'web', 'updates')
    mkdirSync(dir, { recursive: true })
    for (const name of ['ihui-1.49.6-windows-x86_64.zip', 'ihui-1.49.7-windows-x86_64.zip', 'ihui-1.49.7-windows-x86_64.zip.sig']) {
      writeFileSync(join(dir, name), 'x')
      const old = new Date(Date.now() - 24 * HOUR)
      utimesSync(join(dir, name), old, old)
    }
    let fetched = 0
    const res = await sweepDesktopUpdateAssets({
      repoRoot: root,
      out: () => {},
      fetchImpl: async () => {
        fetched++
        return { ok: true, json: async () => ({ payload: { url: 'https://x/dl/update?file=ihui-1.49.7-windows-x86_64.zip' } }) }
      },
    })
    assert.equal(fetched, 1)
    assert.equal(res.ok, true)
    assert.equal(existsSync(join(dir, 'ihui-1.49.6-windows-x86_64.zip')), false)
    assert.equal(existsSync(join(dir, 'ihui-1.49.7-windows-x86_64.zip')), true)
    assert.equal(existsSync(join(dir, 'ihui-1.49.7-windows-x86_64.zip.sig')), true)

    const empty = mkdtempSync(join(tmpdir(), 'desktop-update-gc-empty-'))
    try {
      let called = false
      const r2 = await sweepDesktopUpdateAssets({
        repoRoot: empty,
        fetchImpl: async () => {
          called = true
          throw new Error('不该发请求')
        },
      })
      assert.equal(r2.ok, true)
      assert.equal(called, false)
    } finally {
      rmSync(empty, { recursive: true, force: true })
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

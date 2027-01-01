// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * `scripts/publish-mobile-apk-npm.mjs` 临时打包目录的回归锁。
 *
 * 立因:默认 outDir 曾是固定目录 os.tmpdir()/ihui-apk-npm-mirror,每发一版就往里堆一个 ~70MB 的 tgz,
 * 实测本机 831.5MB、生产机 424.1MB 历史包没人清。现在的契约:
 *   - 未传 --out-dir ⇒ 每次给独立临时目录,进程退出整目录删除;
 *   - 显式传 --out-dir ⇒ 原样保留,方便排障留档。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { resolveScratchOutDir, cleanupScratchDir } from '../publish-mobile-apk-npm.mjs'

test('未指定 --out-dir:每次给独立临时目录且可整目录清掉', () => {
  const a = resolveScratchOutDir('')
  const b = resolveScratchOutDir('')
  try {
    assert.equal(a.ephemeral, true)
    assert.notEqual(a.outDir, b.outDir, '两次必须落到不同目录,不能往固定目录累积')
    assert.ok(a.outDir.startsWith(os.tmpdir()))
    fs.writeFileSync(path.join(a.outDir, 'ihui-ai-mobile-apk-9.9.9.tgz'), 'x')
    cleanupScratchDir(a.outDir)
    assert.equal(fs.existsSync(a.outDir), false, '清理后目录必须消失')
  } finally {
    cleanupScratchDir(a.outDir)
    cleanupScratchDir(b.outDir)
  }
})

test('显式指定 --out-dir:按用户目录落盘且不标为临时', () => {
  const dir = path.join(os.tmpdir(), 'ihui-apk-npm-explicit-test')
  const r = resolveScratchOutDir(dir)
  assert.equal(r.ephemeral, false)
  assert.equal(r.outDir, path.resolve(dir))
})

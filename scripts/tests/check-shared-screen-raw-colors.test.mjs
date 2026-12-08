#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 共享屏裸色值门禁判据：
 * - 真实共享屏 0 裸 hex ⇒ 绿；
 * - 样式属性写 '#fff' ⇒ 红；
 * - 注释里的历史色值不算；
 * - 目标目录不存在 ⇒ 未判定（error）。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { scanRawColors } from '../check-shared-screen-raw-colors.mjs'

function tempRoot(t) {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-raw-colors-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('真实共享屏 0 裸 hex ⇒ 绿', () => {
  const result = scanRawColors()
  assert.equal(result.ok, true)
  assert.equal(result.error, undefined)
  assert.ok(result.scannedFiles > 0)
  assert.deepEqual(result.violations, [])
})

test('样式属性写裸 hex ⇒ 红，注释里的不算', (t) => {
  const root = tempRoot(t)
  const features = join(root, 'packages', 'app', 'src', 'features')
  mkdirSync(features, { recursive: true })
  writeFileSync(
    join(features, 'Sample.tsx'),
    [
      'const styles = {',
      "  color: '#fff',",
      "  backgroundColor: 'rgba(0,0,0,0.2)',",
      '  // color: \'#000\'',
      '  /* color: \'#abc\' */',
      '}',
      '',
    ].join('\n'),
    'utf8',
  )

  const result = scanRawColors({ target: features })
  assert.equal(result.ok, false)
  assert.equal(result.violations.length, 1)
  assert.equal(result.violations[0].hex, '#fff')
  assert.equal(result.violations[0].line, 2)
})

test('只有 rgba/transparent ⇒ 不判', (t) => {
  const root = tempRoot(t)
  const features = join(root, 'packages', 'app', 'src', 'features')
  mkdirSync(features, { recursive: true })
  writeFileSync(
    join(features, 'Clean.tsx'),
    [
      'const styles = {',
      "  backgroundColor: 'rgba(0,0,0,0.2)',",
      "  color: 'transparent',",
      '}',
      '',
    ].join('\n'),
    'utf8',
  )

  const result = scanRawColors({ target: features })
  assert.equal(result.ok, true)
  assert.deepEqual(result.violations, [])
})

test('目标目录不存在 ⇒ 未判定（error=target-missing）', () => {
  const result = scanRawColors({ target: join(tmpdir(), '__ihui_missing_features__') })
  assert.equal(result.ok, false)
  assert.equal(result.error, 'target-missing')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

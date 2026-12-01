#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 200% 字号静态裁字判据:
 * - 真实 features 目录无写死 width+height+fontSize+overflow:hidden 的文字盒;
 * - 无被 <Text> 使用且写死 height+fontSize 的样式;
 * - 固定文字盒 / 文本固定高度 ⇒ 红;
 * - minHeight 兜底、仅 View 固定高度 ⇒ 通过。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { checkSharedScreenTextBox } from '../check-shared-screen-text-box.mjs'

function fixture(t, sample) {
  const root = mkdtempSync(join(tmpdir(), 'ihui-text-box-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const dir = join(root, 'features')
  mkdirSync(join(dir, 'demo'), { recursive: true })
  writeFileSync(join(dir, 'demo/Screen.tsx'), sample, 'utf8')
  return dir
}

function screen(styleBlock, usage = '<Text style={styles.badge}>微信</Text>') {
  return [
    'const styles = StyleSheet.create({',
    `  badge: { ${styleBlock} },`,
    '})',
    usage,
    '',
  ].join('\n')
}

test('真实全量共享屏无固定文字盒', () => {
  const result = checkSharedScreenTextBox()
  assert.equal(result.error, undefined)
  assert.equal(result.ok, true)
  assert.ok(result.files >= 323, `files=${result.files}`)
  assert.ok(result.styles >= 6942, `styles=${result.styles}`)
  assert.deepEqual(result.violations, [])
})

test('width+height+fontSize+overflow:hidden 的文字盒 ⇒ 红', (t) => {
  const dir = fixture(t, screen("width: 36, height: 36, fontSize: 12, overflow: 'hidden'"))
  const result = checkSharedScreenTextBox({ dir })
  assert.equal(result.ok, false)
  assert.ok(result.violations.some((v) => v.kind === 'fixed-text-box'))
})

test('Text 样式写死 height+fontSize ⇒ 红', (t) => {
  const dir = fixture(t, screen('height: 36, fontSize: 12'))
  const result = checkSharedScreenTextBox({ dir })
  assert.equal(result.ok, false)
  assert.deepEqual(result.violations.map((v) => v.kind), ['text-fixed-height'])
})

test('Text 样式用 minHeight 兜底 ⇒ 通过', (t) => {
  const dir = fixture(t, screen('minHeight: 36, fontSize: 12, paddingVertical: 3'))
  const result = checkSharedScreenTextBox({ dir })
  assert.equal(result.ok, true)
})

test('固定高度只用在 View、不用于 Text ⇒ 通过', (t) => {
  const dir = fixture(t, screen('height: 36, fontSize: 12', '<View style={styles.badge} />'))
  const result = checkSharedScreenTextBox({ dir })
  assert.equal(result.ok, true)
})

test('features 目录缺失 ⇒ 未判定', () => {
  const result = checkSharedScreenTextBox({ dir: 'Z:/definitely-missing/features' })
  assert.equal(result.ok, false)
  assert.equal(result.error, 'features-dir-missing')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 输入框 200% 字号判据:
 * - 真实 features 目录所有 TextInput/TextField 样式无写死 height+fontSize;
 * - TextField/TextInput 固定高度 ⇒ 红;
 * - minHeight 兜底、仅 View 固定高度 ⇒ 通过。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { checkSharedScreenTextInputHeight } from '../check-shared-screen-text-input-height.mjs'

function fixture(t, sample) {
  const root = mkdtempSync(join(tmpdir(), 'ihui-input-height-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const dir = join(root, 'features')
  mkdirSync(join(dir, 'demo'), { recursive: true })
  writeFileSync(join(dir, 'demo/Screen.tsx'), sample, 'utf8')
  return dir
}

function screen(styleBlock, usage) {
  return [
    'const styles = StyleSheet.create({',
    `  input: { ${styleBlock} },`,
    '})',
    usage,
    '',
  ].join('\n')
}

test('真实全量共享屏输入框无固定高度', () => {
  const result = checkSharedScreenTextInputHeight()
  assert.equal(result.error, undefined)
  assert.equal(result.ok, true)
  assert.ok(result.files >= 323, `files=${result.files}`)
  assert.ok(result.inputTags >= 225, `inputTags=${result.inputTags}`)
  assert.deepEqual(result.violations, [])
})

test('TextField 样式写死 height+fontSize ⇒ 红', (t) => {
  const dir = fixture(t, screen('height: 44, fontSize: 16', '<TextField style={styles.input} />'))
  const result = checkSharedScreenTextInputHeight({ dir })
  assert.equal(result.ok, false)
  assert.deepEqual(result.violations.map((v) => v.kind), ['input-fixed-height'])
})

test('TextInput 样式写死 height+fontSize ⇒ 红', (t) => {
  const dir = fixture(t, screen('height: 44, fontSize: 16', '<TextInput style={styles.input} />'))
  const result = checkSharedScreenTextInputHeight({ dir })
  assert.equal(result.ok, false)
  assert.deepEqual(result.violations.map((v) => v.kind), ['input-fixed-height'])
})

test('输入框样式用 minHeight 兜底 ⇒ 通过', (t) => {
  const dir = fixture(t, screen('minHeight: 44, fontSize: 16, paddingHorizontal: 12', '<TextField style={styles.input} />'))
  const result = checkSharedScreenTextInputHeight({ dir })
  assert.equal(result.ok, true)
})

test('固定高度只用在 View、不用于输入框 ⇒ 通过', (t) => {
  const dir = fixture(t, screen('height: 44, fontSize: 16', '<View style={styles.input} />'))
  const result = checkSharedScreenTextInputHeight({ dir })
  assert.equal(result.ok, true)
})

test('features 目录缺失 ⇒ 未判定', () => {
  const result = checkSharedScreenTextInputHeight({ dir: 'Z:/definitely-missing/features' })
  assert.equal(result.ok, false)
  assert.equal(result.error, 'features-dir-missing')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

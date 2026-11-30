#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 共享组件读屏契约判据:
 * - 真实组件库 7 个可点元素、2 个输入框全部有名称与角色；
 * - 缺 role / 缺 label / TextInput 无名称 ⇒ 红；
 * - onPress 里带 `=>` 不得把开标签截断；
 * - 目录缺失 ⇒ 未判定。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { checkComponentA11y } from '../check-shared-component-a11y.mjs'

function fixture(t, sample) {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-component-a11y-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'Sample.tsx'), sample, 'utf8')
  return dir
}

test('真实共享组件库全部命名', () => {
  const result = checkComponentA11y()
  assert.equal(result.error, undefined)
  assert.equal(result.ok, true)
  assert.equal(result.files, 13)
  assert.equal(result.touchables, 7)
  assert.equal(result.textInputs, 2)
  assert.deepEqual(result.violations, [])
})

test('带 role + label 的可点元素与有 placeholder 的输入框 ⇒ 通过', (t) => {
  const dir = fixture(
    t,
    [
      '<Pressable onPress={() => onPress(item)} accessibilityRole="button" accessibilityLabel="打开">',
      '  <Text>打开</Text>',
      '</Pressable>',
      '<TextInput placeholder="搜索" />',
      '',
    ].join('\n'),
  )
  const result = checkComponentA11y({ dir })
  assert.equal(result.ok, true)
  assert.equal(result.touchables, 1)
  assert.equal(result.textInputs, 1)
})

test('可点元素缺 role ⇒ 红', (t) => {
  const dir = fixture(t, '<Pressable accessibilityLabel="打开"><Text>打开</Text></Pressable>\n')
  const result = checkComponentA11y({ dir })
  assert.equal(result.ok, false)
  assert.ok(result.violations.some((v) => v.kind === 'touchable-without-role'))
})

test('可点元素缺 label ⇒ 红', (t) => {
  const dir = fixture(t, '<TouchableOpacity accessibilityRole="button"><Text>打开</Text></TouchableOpacity>\n')
  const result = checkComponentA11y({ dir })
  assert.equal(result.ok, false)
  assert.ok(result.violations.some((v) => v.kind === 'touchable-without-label'))
})

test('TextInput 无 label / placeholder / rest 透传 ⇒ 红', (t) => {
  const dir = fixture(t, '<TextInput value={v} />\n')
  const result = checkComponentA11y({ dir })
  assert.equal(result.ok, false)
  assert.ok(result.violations.some((v) => v.kind === 'textinput-without-name'))
})

test('目录缺失 ⇒ 未判定', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-component-a11y-missing-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const result = checkComponentA11y({ dir: join(dir, 'nope') })
  assert.equal(result.ok, false)
  assert.equal(result.error, 'components-dir-missing')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 全量共享屏读屏契约判据:
 * - 真实 features 目录全部业务屏通过,可点元素 100% 有 role 与可读名称;
 * - 缺 role / 纯图标按钮无 label / TextInput 无名称 ⇒ 红;
 * - 可点元素自带文字(Text)可当名称;
 * - 目录缺失 / 扫到 0 文件 ⇒ 未判定。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { checkSharedScreenA11y } from '../check-shared-screen-a11y.mjs'

function fixture(t, sample) {
  const root = mkdtempSync(join(tmpdir(), 'ihui-shared-a11y-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const dir = join(root, 'features')
  mkdirSync(join(dir, 'demo'), { recursive: true })
  writeFileSync(join(dir, 'demo/Screen.tsx'), sample, 'utf8')
  return dir
}

test('真实全量共享屏全部命名', () => {
  const result = checkSharedScreenA11y()
  assert.equal(result.error, undefined)
  assert.equal(result.ok, true)
  assert.ok(result.files >= 323, `files=${result.files}`)
  assert.ok(result.touchables >= 900, `touchables=${result.touchables}`)
  assert.ok(result.textInputs >= 13, `textinputs=${result.textInputs}`)
  assert.equal(result.named, result.touchables)
  assert.deepEqual(result.violations, [])
})

test('有 role + 文字的可点元素与有 placeholder 的输入框 ⇒ 通过', (t) => {
  const dir = fixture(
    t,
    [
      '<Pressable accessibilityRole="button" onPress={() => open(item)}>',
      '  <Text>打开</Text>',
      '</Pressable>',
      '<TextInput placeholder="搜索" />',
      '',
    ].join('\n'),
  )
  const result = checkSharedScreenA11y({ dir })
  assert.equal(result.ok, true)
  assert.equal(result.touchables, 1)
  assert.equal(result.textInputs, 1)
  assert.equal(result.named, 1)
})

test('显式 accessibilityLabel 的纯图标按钮 ⇒ 通过', (t) => {
  const dir = fixture(t, '<Pressable accessibilityRole="button" accessibilityLabel="分享"><Icon name="share" /></Pressable>\n')
  const result = checkSharedScreenA11y({ dir })
  assert.equal(result.ok, true)
  assert.equal(result.named, 1)
})

test('可点元素缺 role ⇒ 红', (t) => {
  const dir = fixture(t, '<Pressable accessibilityLabel="打开"><Text>打开</Text></Pressable>\n')
  const result = checkSharedScreenA11y({ dir })
  assert.equal(result.ok, false)
  assert.deepEqual(result.violations.map((v) => v.kind), ['touchable-without-role'])
})

test('纯图标按钮无 label ⇒ 红', (t) => {
  const dir = fixture(t, '<Pressable accessibilityRole="button"><Icon name="share" /></Pressable>\n')
  const result = checkSharedScreenA11y({ dir })
  assert.equal(result.ok, false)
  assert.deepEqual(result.violations.map((v) => v.kind), ['touchable-without-name'])
})

test('TextInput 无 label / placeholder / rest 透传 ⇒ 红', (t) => {
  const dir = fixture(t, '<TextInput value={v} />\n')
  const result = checkSharedScreenA11y({ dir })
  assert.equal(result.ok, false)
  assert.deepEqual(result.violations.map((v) => v.kind), ['textinput-without-name'])
})

test('TextInput 透传 {...rest} ⇒ 通过', (t) => {
  const dir = fixture(t, '<TextInput value={v} {...rest} />\n')
  const result = checkSharedScreenA11y({ dir })
  assert.equal(result.ok, true)
  assert.equal(result.textInputs, 1)
})

test('features 目录缺失 ⇒ 未判定', () => {
  const result = checkSharedScreenA11y({ dir: 'Z:/definitely-missing/features' })
  assert.equal(result.ok, false)
  assert.equal(result.error, 'features-dir-missing')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

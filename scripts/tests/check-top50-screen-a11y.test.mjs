#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Top 50 屏无障碍静态体检判据:
 * - 真实点名表 50 屏,可点元素全部带 role 与可读名称(标签原语已收口到共享组件,
 *   裸 Pressable 数量随重构变化,以「已命名数=可点数」且 0 违规为准);
 * - 缺 role / 纯图标按钮无 label / TextInput 无名称 ⇒ 红;
 * - 可点元素自带文字(Text)可当名称;
 * - 点名表条目数不是 50 / 屏文件缺失 ⇒ 未判定。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { checkTop50A11y } from '../check-top50-screen-a11y.mjs'

function fixture(t, sample) {
  const root = mkdtempSync(join(tmpdir(), 'ihui-top50-a11y-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'src'))
  writeFileSync(join(root, 'src/Screen.tsx'), sample, 'utf8')
  const entries = Array.from({ length: 50 }, (_, i) => ({
    id: `screen-${i + 1}`,
    name: `屏 ${i + 1}`,
    journey: '测试',
    shared: 'src/Screen.tsx',
    reason: '夹具',
  }))
  const manifestPath = join(root, 'manifest.json')
  writeFileSync(manifestPath, JSON.stringify({ schemaVersion: 1, entries }), 'utf8')
  return { root, manifestPath }
}

test('真实 Top 50 屏全部命名', () => {
  const result = checkTop50A11y()
  assert.equal(result.error, undefined)
  assert.equal(result.ok, true)
  assert.equal(result.screens, 50)
  assert.equal(result.touchables, 75)
  assert.equal(result.textInputs, 0)
  assert.equal(result.labeledTouchables, 75)
  assert.deepEqual(result.violations, [])
})

test('有 role + 文字的可点元素与有 placeholder 的输入框 ⇒ 通过', (t) => {
  const fx = fixture(
    t,
    [
      '<Pressable accessibilityRole="button" onPress={() => open(item)}>',
      '  <Text>打开</Text>',
      '</Pressable>',
      '<TextInput placeholder="搜索" />',
      '',
    ].join('\n'),
  )
  const result = checkTop50A11y(fx)
  assert.equal(result.ok, true)
  assert.equal(result.touchables, 50)
  assert.equal(result.textInputs, 50)
})

test('可点元素缺 role ⇒ 红', (t) => {
  const fx = fixture(t, '<Pressable accessibilityLabel="打开"><Text>打开</Text></Pressable>\n')
  const result = checkTop50A11y(fx)
  assert.equal(result.ok, false)
  assert.ok(result.violations.every((v) => v.kind === 'touchable-without-role'))
})

test('纯图标按钮无 label ⇒ 红', (t) => {
  const fx = fixture(t, '<Pressable accessibilityRole="button"><Icon name="share" /></Pressable>\n')
  const result = checkTop50A11y(fx)
  assert.equal(result.ok, false)
  assert.ok(result.violations.every((v) => v.kind === 'touchable-without-name'))
})

test('TextInput 无 label / placeholder / rest 透传 ⇒ 红', (t) => {
  const fx = fixture(t, '<TextInput value={v} />\n')
  const result = checkTop50A11y(fx)
  assert.equal(result.ok, false)
  assert.ok(result.violations.every((v) => v.kind === 'textinput-without-name'))
})

test('点名表不是 50 条 ⇒ 未判定', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'ihui-top50-a11y-count-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const manifestPath = join(root, 'manifest.json')
  writeFileSync(manifestPath, JSON.stringify({ schemaVersion: 1, entries: [] }), 'utf8')
  const result = checkTop50A11y({ root, manifestPath })
  assert.equal(result.ok, false)
  assert.equal(result.error, 'manifest-count-0')
})

test('点名屏文件缺失 ⇒ 未判定', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'ihui-top50-a11y-missing-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const entries = Array.from({ length: 50 }, (_, i) => ({
    id: `screen-${i + 1}`,
    shared: 'src/Nope.tsx',
  }))
  const manifestPath = join(root, 'manifest.json')
  writeFileSync(manifestPath, JSON.stringify({ schemaVersion: 1, entries }), 'utf8')
  const result = checkTop50A11y({ root, manifestPath })
  assert.equal(result.ok, false)
  assert.equal(result.error, 'missing-screen:src/Nope.tsx')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

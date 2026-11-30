#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 弹层焦点契约判据:
 * - 真实 features 目录全部 Modal 有 onRequestClose、内容节点有 accessibilityViewIsModal 与 onAccessibilityEscape;
 * - 缺返回键关闭 / 缺焦点限制 / 缺逃逸 / 无内容节点 ⇒ 红;
 * - 目录缺失 / 0 文件 ⇒ 未判定。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { checkSharedScreenFocus } from '../check-shared-screen-focus.mjs'

function fixture(t, sample) {
  const root = mkdtempSync(join(tmpdir(), 'ihui-focus-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const dir = join(root, 'features')
  mkdirSync(join(dir, 'demo'), { recursive: true })
  writeFileSync(join(dir, 'demo/Screen.tsx'), sample, 'utf8')
  return dir
}

const GOOD = [
  '<Modal visible={open} transparent onRequestClose={onClose}>',
  '  <View accessibilityViewIsModal onAccessibilityEscape={onClose}>',
  '    <Text>标题</Text>',
  '  </View>',
  '</Modal>',
  '',
].join('\n')

test('真实全量共享屏弹层焦点契约', () => {
  const result = checkSharedScreenFocus()
  assert.equal(result.error, undefined)
  assert.equal(result.ok, true)
  assert.ok(result.files >= 323, `files=${result.files}`)
  assert.ok(result.modals >= 32, `modals=${result.modals}`)
  assert.equal(result.requestClose, result.modals)
  assert.equal(result.modalView, result.modals)
  assert.equal(result.escape, result.modals)
  assert.deepEqual(result.violations, [])
})

test('onRequestClose + modal view + escape ⇒ 通过', (t) => {
  const dir = fixture(t, GOOD)
  const result = checkSharedScreenFocus({ dir })
  assert.equal(result.ok, true)
  assert.equal(result.modals, 1)
})

test('Modal 缺 onRequestClose ⇒ 红', (t) => {
  const dir = fixture(t, GOOD.replace(' onRequestClose={onClose}', ''))
  const result = checkSharedScreenFocus({ dir })
  assert.equal(result.ok, false)
  assert.ok(result.violations.some((v) => v.kind === 'modal-without-request-close'))
})

test('内容节点缺 accessibilityViewIsModal ⇒ 红', (t) => {
  const dir = fixture(t, GOOD.replace(' accessibilityViewIsModal', ''))
  const result = checkSharedScreenFocus({ dir })
  assert.equal(result.ok, false)
  assert.deepEqual(result.violations.map((v) => v.kind), ['modal-content-without-modal-view'])
})

test('内容节点缺 onAccessibilityEscape ⇒ 红', (t) => {
  const dir = fixture(t, GOOD.replace(' onAccessibilityEscape={onClose}', ''))
  const result = checkSharedScreenFocus({ dir })
  assert.equal(result.ok, false)
  assert.deepEqual(result.violations.map((v) => v.kind), ['modal-content-without-escape'])
})

test('Modal 无内容节点 ⇒ 红', (t) => {
  const dir = fixture(t, '<Modal visible onRequestClose={onClose}></Modal>\n')
  const result = checkSharedScreenFocus({ dir })
  assert.equal(result.ok, false)
  assert.deepEqual(result.violations.map((v) => v.kind), ['modal-without-content'])
})

test('features 目录缺失 ⇒ 未判定', () => {
  const result = checkSharedScreenFocus({ dir: 'Z:/definitely-missing/features' })
  assert.equal(result.ok, false)
  assert.equal(result.error, 'features-dir-missing')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

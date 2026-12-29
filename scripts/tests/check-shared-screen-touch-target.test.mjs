#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 共享屏触控目标门禁判据:
 * - 真实共享屏 0 个小于 44 的可测触控件 ⇒ 绿;
 * - 16×16 无 hitSlop ⇒ 红;数字 hitSlop 补到 44 ⇒ 绿;四向对象同判;
 * - 只给 padding、无法测宽高的按钮 ⇒ 跳过(不猜、不假绿);
 * - 目标目录不存在 ⇒ 未判定(error)。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { scanTouchTargets } from '../check-shared-screen-touch-target.mjs'

function featuresDir(root) {
  const features = join(root, 'packages', 'app', 'src', 'features')
  mkdirSync(features, { recursive: true })
  return features
}

function tempRoot(t) {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-touch-target-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function write(features, name, lines) {
  writeFileSync(join(features, name), lines.join('\n'), 'utf8')
}

test('真实共享屏 0 个过小触控件 ⇒ 绿', () => {
  const result = scanTouchTargets()
  assert.equal(result.ok, true)
  assert.equal(result.error, undefined)
  assert.ok(result.scannedFiles > 0)
  assert.ok(result.touchables > 0)
  assert.deepEqual(result.violations, [])
})

test('16×16 无 hitSlop ⇒ 红', (t) => {
  const features = featuresDir(tempRoot(t))
  write(features, 'Small.tsx', [
    'const styles = StyleSheet.create({',
    '  checkbox: { width: 16, height: 16 },',
    '})',
    'export function Small() {',
    '  return (',
    '    <TouchableOpacity',
    '      style={styles.checkbox}',
    '      onPress={() => onClick()}',
    '      accessibilityRole="checkbox"',
    '    />',
    '  )',
    '}',
  ])

  const result = scanTouchTargets({ target: features })
  assert.equal(result.ok, false)
  assert.equal(result.violations.length, 1)
  assert.equal(result.violations[0].style, 'checkbox')
  assert.equal(result.violations[0].effectiveWidth, 16)
  assert.equal(result.violations[0].effectiveHeight, 16)
})

test('数字 hitSlop 补到 44 ⇒ 绿', (t) => {
  const features = featuresDir(tempRoot(t))
  write(features, 'Numeric.tsx', [
    'const styles = StyleSheet.create({',
    '  checkbox: { width: 16, height: 16 },',
    '})',
    'export function Numeric() {',
    '  return (',
    '    <TouchableOpacity',
    '      style={styles.checkbox}',
    '      hitSlop={14}',
    '      onPress={() => onClick()}',
    '    />',
    '  )',
    '}',
  ])

  const result = scanTouchTargets({ target: features })
  assert.equal(result.ok, true)
  assert.equal(result.violations.length, 0)
})

test('四向 hitSlop 对象同判,且箭头函数里的 > 不截断标签', (t) => {
  const features = featuresDir(tempRoot(t))
  write(features, 'Object.tsx', [
    'const styles = StyleSheet.create({',
    '  remove: { width: 20, height: 20 },',
    '})',
    'export function ObjectSlop() {',
    '  return (',
    '    <TouchableOpacity',
    '      style={styles.remove}',
    '      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}',
    '      onPress={() => onRemove(index)}',
    '    />',
    '  )',
    '}',
  ])

  const result = scanTouchTargets({ target: features })
  assert.equal(result.ok, true)
  assert.equal(result.measurable, 1)
})

test('只有 padding、无法测宽高 ⇒ 跳过', (t) => {
  const features = featuresDir(tempRoot(t))
  write(features, 'Padding.tsx', [
    'const styles = StyleSheet.create({',
    '  pill: { paddingHorizontal: 12, paddingVertical: 6 },',
    '})',
    'export function Padding() {',
    '  return <Pressable style={styles.pill} onPress={() => go()} />',
    '}',
  ])

  const result = scanTouchTargets({ target: features })
  assert.equal(result.ok, true)
  assert.equal(result.measurable, 0)
})

test('目标目录不存在 ⇒ 未判定(error=target-missing)', () => {
  const result = scanTouchTargets({ target: join(tmpdir(), '__ihui_missing_features__') })
  assert.equal(result.ok, false)
  assert.equal(result.error, 'target-missing')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

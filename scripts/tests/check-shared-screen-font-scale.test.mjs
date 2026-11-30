#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 200% 字号门判据:
 * - 真实共享屏 cap=2.0，7 处 allowFontScaling=false 全部配 scaleText；
 * - 只关缩放不补 scaleText ⇒ 红；
 * - cap < 2.0 或 maxFontSizeMultiplier 写死 < 2 ⇒ 红；
 * - 目标缺失 ⇒ 未判定。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { checkFontScale } from '../check-shared-screen-font-scale.mjs'

function fixture(t, { cap = '2', sample }) {
  const appRoot = mkdtempSync(join(tmpdir(), 'ihui-font-scale-'))
  t.after(() => rmSync(appRoot, { recursive: true, force: true }))
  mkdirSync(join(appRoot, 'components'), { recursive: true })
  mkdirSync(join(appRoot, 'features'), { recursive: true })
  writeFileSync(
    join(appRoot, 'components', 'MoreLink.tsx'),
    `const MAX_FONT_MULTIPLIER = ${cap}\n`,
    'utf8',
  )
  if (sample !== undefined) {
    writeFileSync(join(appRoot, 'features', 'Sample.tsx'), sample, 'utf8')
  }
  return appRoot
}

test('真实共享屏 200% 通道通过', () => {
  const result = checkFontScale()
  assert.equal(result.error, undefined)
  assert.equal(result.ok, true)
  assert.equal(result.cap, 2)
  assert.equal(result.optOuts, 7)
  assert.deepEqual(result.violations, [])
})

test('allowFontScaling=false 同时配 scaleText ⇒ 通过', (t) => {
  const appRoot = fixture(t, {
    sample: [
      'const A = () => (',
      '  <Text',
      '    style={[styles.label, scaleText(styles.label)]}',
      '    allowFontScaling={false}',
      '  >',
      '    hi',
      '  </Text>',
      ')',
      '',
    ].join('\n'),
  })
  const result = checkFontScale({ appRoot })
  assert.equal(result.ok, true)
  assert.equal(result.optOuts, 1)
})

test('allowFontScaling=false 没有 scaleText ⇒ 红', (t) => {
  const appRoot = fixture(t, {
    sample: '<Text allowFontScaling={false}>永远不放大</Text>\n',
  })
  const result = checkFontScale({ appRoot })
  assert.equal(result.ok, false)
  assert.equal(result.violations.length, 1)
  assert.equal(result.violations[0].kind, 'opt-out-without-scaleText')
})

test('上限仍是 1.4 ⇒ 红', (t) => {
  const appRoot = fixture(t, { cap: '1.4', sample: '' })
  const result = checkFontScale({ appRoot })
  assert.equal(result.ok, false)
  assert.ok(result.violations.some((v) => v.kind === 'cap-below-200'))
})

test('maxFontSizeMultiplier 写死 1.4 ⇒ 红', (t) => {
  const appRoot = fixture(t, {
    sample: '<Text maxFontSizeMultiplier={1.4}>hi</Text>\n',
  })
  const result = checkFontScale({ appRoot })
  assert.equal(result.ok, false)
  assert.ok(result.violations.some((v) => v.kind === 'max-multiplier-below-200'))
})

test('MoreLink 缺失 ⇒ 未判定', (t) => {
  const appRoot = mkdtempSync(join(tmpdir(), 'ihui-font-scale-missing-'))
  t.after(() => rmSync(appRoot, { recursive: true, force: true }))
  mkdirSync(join(appRoot, 'features'), { recursive: true })
  const result = checkFontScale({ appRoot })
  assert.equal(result.ok, false)
  assert.equal(result.error, 'morelink-missing')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

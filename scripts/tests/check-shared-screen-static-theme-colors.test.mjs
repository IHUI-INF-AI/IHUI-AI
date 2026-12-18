#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 共享屏静态明暗色档门禁判据:
 * - 真实共享屏 0 静态语义色档 ⇒ 绿;
 * - `rnCssLight.cta` / `rnCssDark.strokeSubtle` ⇒ 红;
 * - 白/黑透明度、排行榜、VIP 浅底等绝对媒体色 ⇒ 放行;
 * - 注释里的写法不算;
 * - 目标目录不存在 ⇒ 未判定(error)。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { scanStaticThemeColors } from '../check-shared-screen-static-theme-colors.mjs'

function tempRoot(t) {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-static-theme-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function featuresDir(root) {
  const features = join(root, 'packages', 'app', 'src', 'features')
  mkdirSync(features, { recursive: true })
  return features
}

test('真实共享屏 0 静态语义色档 ⇒ 绿', () => {
  const result = scanStaticThemeColors()
  assert.equal(result.ok, true)
  assert.equal(result.error, undefined)
  assert.ok(result.scannedFiles > 0)
  assert.deepEqual(result.violations, [])
})

test('静态亮档 CTA / 暗档描边 ⇒ 红', (t) => {
  const features = featuresDir(tempRoot(t))
  writeFileSync(
    join(features, 'Sample.tsx'),
    [
      'const styles = {',
      '  backgroundColor: rnCssLight.cta,',
      '  borderColor: rnCssDark.strokeSubtle,',
      '}',
      '',
    ].join('\n'),
    'utf8',
  )

  const result = scanStaticThemeColors({ target: features })
  assert.equal(result.ok, false)
  assert.equal(result.violations.length, 2)
  assert.equal(result.violations[0].key, 'cta')
  assert.equal(result.violations[1].key, 'strokeSubtle')
})

test('绝对媒体色放行:white/black/rank/vipGoldTint/strokeInverse', (t) => {
  const features = featuresDir(tempRoot(t))
  writeFileSync(
    join(features, 'Media.tsx'),
    [
      'const styles = {',
      '  color: rnCssLight.white95,',
      '  backgroundColor: rnCssLight.black50,',
      '  color: rnCssLight.rankGold,',
      '  backgroundColor: rnCssLight.vipGoldTint,',
      '  borderColor: rnCssLight.strokeInverse,',
      '}',
      '',
    ].join('\n'),
    'utf8',
  )

  const result = scanStaticThemeColors({ target: features })
  assert.equal(result.ok, true)
  assert.equal(result.absoluteMediaUses, 5)
  assert.deepEqual(result.violations, [])
})

test('注释里的静态色档不算', (t) => {
  const features = featuresDir(tempRoot(t))
  writeFileSync(
    join(features, 'Comment.tsx'),
    [
      'const styles = {',
      '  // backgroundColor: rnCssLight.cta',
      "  /* borderColor: rnCssDark.strokeSubtle */",
      '}',
      '',
    ].join('\n'),
    'utf8',
  )

  const result = scanStaticThemeColors({ target: features })
  assert.equal(result.ok, true)
  assert.equal(result.absoluteMediaUses, 0)
})

test('二维码底板样式键上的 surfaceLight 放行(qrImg/qrImage/qrcode/qrCode)', (t) => {
  const features = featuresDir(tempRoot(t))
  writeFileSync(
    join(features, 'Qr.tsx'),
    [
      'const styles = StyleSheet.create({',
      '  qrImg: { width: 48, height: 48, backgroundColor: rnCssLight.surfaceLight },',
      '  qrImage: {',
      '    width: 180,',
      '    height: 180,',
      '    backgroundColor: rnCssLight.surfaceLight,',
      '  },',
      '  qrcode: { width: 176, height: 176, backgroundColor: rnCssLight.surfaceLight },',
      '  qrCode: { width: 200, height: 200, backgroundColor: rnCssLight.surfaceLight },',
      '})',
      '',
    ].join('\n'),
    'utf8',
  )

  const result = scanStaticThemeColors({ target: features })
  assert.equal(result.ok, true)
  assert.equal(result.qrPlateUses, 4)
  assert.deepEqual(result.violations, [])
})

test('非二维码样式键上的 surfaceLight 仍判红(例外不得外溢)', (t) => {
  const features = featuresDir(tempRoot(t))
  writeFileSync(
    join(features, 'Card.tsx'),
    [
      'const styles = StyleSheet.create({',
      '  cardBox: { backgroundColor: rnCssLight.surfaceLight },',
      '  qrHint: {', // 键名以 qr 开头但不是底板属性的写法同样不豁免(取的是非 surfaceLight 也判红)
      '    color: rnCssLight.surfaceLight,',
      '  },',
      '})',
      '',
    ].join('\n'),
    'utf8',
  )

  const result = scanStaticThemeColors({ target: features })
  assert.equal(result.ok, false)
  assert.equal(result.violations.length, 2)
  assert.equal(result.qrPlateUses, 0)
  for (const v of result.violations) assert.equal(v.key, 'surfaceLight')
})

test('目标目录不存在 ⇒ 未判定(error=target-missing)', () => {
  const result = scanStaticThemeColors({ target: join(tmpdir(), '__ihui_missing_features__') })
  assert.equal(result.ok, false)
  assert.equal(result.error, 'target-missing')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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

test('目标目录不存在 ⇒ 未判定(error=target-missing)', () => {
  const result = scanStaticThemeColors({ target: join(tmpdir(), '__ihui_missing_features__') })
  assert.equal(result.ok, false)
  assert.equal(result.error, 'target-missing')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

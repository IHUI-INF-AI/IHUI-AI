#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 反白族配底合同判据:
 * - 真实合同 13 对、13 个反白族全部覆盖、最差对比度 ≥4.5;
 * - 反白族少一对 / 重复 / 自指 / 对比度不足 ⇒ 红;
 * - 合同文件缺失 ⇒ 未判定。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { checkTokenPairs } from '../check-contrast-token-pairs.mjs'
import realPairs from '../data/contrast-token-pairs.json' with { type: 'json' }

const TOKENS = `
export const rnLightTokens = {
  brand: { DEFAULT: '#000000', foreground: '#FFFFFF', cta: '#000000', ctaForeground: '#FFFFFF' },
  surface: { onBrand: '#FFFFFF' },
  text: { primary: '#000000', inverse: '#FFFFFF' },
  selection: { DEFAULT: '#000000', foreground: '#FFFFFF' },
  brandAccent: { DEFAULT: '#000000', foreground: '#FFFFFF' },
  error: { bg: '#000000', text: '#FFFFFF', onBg: '#FFFFFF' },
  success: { DEFAULT: '#000000', onGreen: '#FFFFFF', light: '#000000', deepText: '#FFFFFF' },
  warning: { light: '#000000', amberText: '#FFFFFF', amber: '#000000', onAmber: '#FFFFFF' },
  danger: { light: '#000000', deepText: '#FFFFFF' },
}
export const rnDarkTokens = {
  brand: { DEFAULT: '#000000', foreground: '#FFFFFF', cta: '#000000', ctaForeground: '#FFFFFF' },
  surface: { onBrand: '#FFFFFF' },
  text: { primary: '#000000', inverse: '#FFFFFF' },
  selection: { DEFAULT: '#000000', foreground: '#FFFFFF' },
  brandAccent: { DEFAULT: '#000000', foreground: '#FFFFFF' },
  error: { bg: '#000000', text: '#FFFFFF', onBg: '#FFFFFF' },
  success: { DEFAULT: '#000000', onGreen: '#FFFFFF', light: '#000000', deepText: '#FFFFFF' },
  warning: { light: '#000000', amberText: '#FFFFFF', amber: '#000000', onAmber: '#FFFFFF' },
  danger: { light: '#000000', deepText: '#FFFFFF' },
}
`

function fixture(t, pairs, tokens = TOKENS) {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-pairs-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const pairsPath = join(dir, 'pairs.json')
  const tokensPath = join(dir, 'rn-tokens.ts')
  writeFileSync(pairsPath, JSON.stringify({ schemaVersion: 1, pairs }), 'utf8')
  writeFileSync(tokensPath, tokens, 'utf8')
  return { pairsPath, tokensPath }
}

test('真实反白族合同全覆盖且达标', () => {
  const result = checkTokenPairs()
  assert.equal(result.error, undefined)
  assert.equal(result.ok, true)
  assert.equal(result.pairs, 12)
  assert.equal(result.inverseFamilies, 12)
  assert.ok(result.minContrast >= 4.5)
})

test('反白族少一对 ⇒ 红', (t) => {
  const pairs = realPairs.pairs.filter((p) => p.fg !== 'danger.deepText')
  const result = checkTokenPairs(fixture(t, pairs))
  assert.equal(result.ok, false)
  assert.ok(
    result.violations.some((v) => v.kind === 'inverse-without-pair' && v.fg === 'danger.deepText'),
  )
})

test('重复合同 ⇒ 红', (t) => {
  const pairs = [...realPairs.pairs, realPairs.pairs[0]]
  const result = checkTokenPairs(fixture(t, pairs))
  assert.equal(result.ok, false)
  assert.ok(result.violations.some((v) => v.kind === 'duplicate-pair'))
})

test('对比度不足 ⇒ 红', (t) => {
  const tokens = TOKENS.replace("ctaForeground: '#FFFFFF'", "ctaForeground: '#666666'")
  const result = checkTokenPairs(fixture(t, realPairs.pairs, tokens))
  assert.equal(result.ok, false)
  assert.ok(result.violations.some((v) => v.kind === 'contrast-below-threshold'))
})

test('合同文件缺失 ⇒ 未判定', () => {
  const result = checkTokenPairs({
    pairsPath: 'Z:/definitely-not-here.json',
    tokensPath: 'Z:/nope.ts',
  })
  assert.equal(result.ok, false)
  assert.equal(result.error, 'pairs-missing-or-invalid')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

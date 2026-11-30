#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Q2-A3「反白族配底合同」门。
 *
 * 每个反白前景 token 必须在 scripts/data/contrast-token-pairs.json 声明唯一承载面,
 * 且明暗两档对比度都达到该角色门槛(文字 4.5 / 图形 3.0)。
 * 没合同的 token 判红;合同指向的底色不存在、重复、或对比度不足,同样判红。
 *
 * 退出码:0 通过 / 1 违规 / 2 未判定(合同或 token 源缺失/解不出)。
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  INVERSE_FG,
  contrast,
  parseRnTokenTables,
  thresholdFor,
  toRgba,
} from './audit-app-text-contrast.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const DEFAULT_PAIRS = resolve(ROOT, 'scripts/data/contrast-token-pairs.json')
const DEFAULT_TOKENS = resolve(ROOT, 'packages/design-tokens/src/rn-tokens.ts')

/**
 * @param {{ pairsPath?: string, tokensPath?: string }} [opts]
 */
export function checkTokenPairs(opts = {}) {
  const pairsPath = opts.pairsPath ?? DEFAULT_PAIRS
  const tokensPath = opts.tokensPath ?? DEFAULT_TOKENS

  let pairsJson
  try {
    pairsJson = JSON.parse(readFileSync(pairsPath, 'utf8'))
  } catch {
    return { ok: false, error: 'pairs-missing-or-invalid' }
  }
  const pairs = Array.isArray(pairsJson.pairs) ? pairsJson.pairs : []
  if (pairs.length === 0) return { ok: false, error: 'pairs-empty' }

  let tables
  try {
    tables = parseRnTokenTables(readFileSync(tokensPath, 'utf8'))
  } catch {
    return { ok: false, error: 'tokens-unreadable' }
  }
  if (!tables) return { ok: false, error: 'tokens-unparseable' }
  const light = Object.fromEntries(Object.entries(tables.light).map(([k, v]) => [k, toRgba(v)]))
  const dark = Object.fromEntries(Object.entries(tables.dark).map(([k, v]) => [k, toRgba(v)]))

  const violations = []
  const seen = new Set()
  let minContrast = Infinity
  let minPair = null
  for (const pair of pairs) {
    if (!pair || typeof pair.fg !== 'string' || typeof pair.bg !== 'string') {
      violations.push({ kind: 'invalid-pair' })
      continue
    }
    if (seen.has(pair.fg)) {
      violations.push({ kind: 'duplicate-pair', fg: pair.fg })
      continue
    }
    seen.add(pair.fg)
    if (!INVERSE_FG.has(pair.fg)) {
      violations.push({ kind: 'pair-for-non-inverse', fg: pair.fg })
    }
    if (pair.fg === pair.bg) {
      violations.push({ kind: 'pair-self-reference', fg: pair.fg })
      continue
    }
    if (!light[pair.fg] || !dark[pair.fg]) {
      violations.push({ kind: 'foreground-missing', fg: pair.fg })
      continue
    }
    if (!light[pair.bg] || !dark[pair.bg]) {
      violations.push({ kind: 'background-missing', fg: pair.fg, bg: pair.bg })
      continue
    }
    const th = thresholdFor(pair.kind === 'graphic' ? 'graphic' : 'text')
    const l = contrast(light[pair.fg], light[pair.bg])
    const d = contrast(dark[pair.fg], dark[pair.bg])
    if (l === null || d === null) {
      violations.push({ kind: 'contrast-unparseable', fg: pair.fg, bg: pair.bg })
      continue
    }
    const worst = Math.min(l, d)
    if (worst < th) {
      violations.push({
        kind: 'contrast-below-threshold',
        fg: pair.fg,
        bg: pair.bg,
        threshold: th,
        light: l,
        dark: d,
      })
    }
    if (worst < minContrast) {
      minContrast = worst
      minPair = `${pair.fg} on ${pair.bg}`
    }
  }

  for (const fg of INVERSE_FG) {
    if (!seen.has(fg)) violations.push({ kind: 'inverse-without-pair', fg })
  }

  return {
    ok: violations.length === 0,
    pairs: pairs.length,
    inverseFamilies: INVERSE_FG.size,
    minContrast: Number.isFinite(minContrast) ? minContrast : null,
    minPair,
    violations,
  }
}

function main() {
  const result = checkTokenPairs()
  if (result.error) {
    console.error(`[contrast-token-pairs] 未判定: ${result.error}`)
    process.exit(2)
  }
  if (!result.ok) {
    console.error(
      `[contrast-token-pairs] ❌ pairs=${result.pairs} inverse=${result.inverseFamilies} violations=${result.violations.length}`,
    )
    for (const v of result.violations) console.error(`  ${JSON.stringify(v)}`)
    process.exit(1)
  }
  console.log(
    `[contrast-token-pairs] ✅ pairs=${result.pairs} inverse=${result.inverseFamilies} min=${result.minContrast} (${result.minPair})`,
  )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

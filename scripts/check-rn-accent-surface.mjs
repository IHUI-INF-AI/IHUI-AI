#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 背景(2026-12-09 用户二次定案):浅蓝档 brandAccent.light / brandAccent.DEFAULT 一律不得出现在任何 RN
 * 样式里 —— 容器、按钮、徽章、选中态、图标底、进度条全都不行。强调只允许 brandAccent.deep 做文字/描边,
 * 容器走 surface.*,主按钮走 brand.cta。
 *
 * 判据:命中即违规,零容忍;确属无法替换的历史位才可用行内 `rn-accent-ok: <原因>` 豁免(逐行生效)。
 *
 * 用法:
 *   node scripts/check-rn-accent-surface.mjs           # 判仓库
 *   node scripts/check-rn-accent-surface.mjs --verbose  # 附命中明细
 *   node scripts/check-rn-accent-surface.mjs --self-test
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')
const ROOTS = [
  path.join(repoRoot, 'packages/app/src'),
  path.join(repoRoot, 'apps/mobile-rn/src'),
]

/** 跨端(小程序/Web/ui 库)同类浅蓝用法的零容忍面:变量名与类名两种形态都拦。 */
const CROSS_ROOTS = [
  path.join(repoRoot, 'apps/miniapp-taro/src'),
  path.join(repoRoot, 'apps/web/app'),
  path.join(repoRoot, 'apps/web/src'),
  path.join(repoRoot, 'packages/ui-react/src'),
  path.join(repoRoot, 'packages/ui-native/src'),
]
const CROSS_BAD_RE =
 /var\(--color-brand-accent-light\)|bg-brand-accent(?!-deep)|border-brand-accent(?!-deep)|bg-\[var\(--color-brand-accent\)\]|text-\[var\(--color-brand-accent\)\]/
const CROSS_SKIP_RE = /(^|\/)(app\.css|tokens\.css|token-registry\.ts|tailwind-preset\.ts|shell\.css)$/

/** 零容忍:任何键名(容器、按钮、徽章、选中态、图标底)都不得再用浅蓝档做背景。 */
export function classifyKey() {
  return 'violation'
}

const BG_RE = /(?:backgroundColor|background|bg|borderColor|fill)\s*[:=][^\n]*(?:tk|tokens)\.brandAccent\.(?:light|DEFAULT)\b/
const RETURN_RE = /return\s+(?:tk|tokens)\.brandAccent\.(?:light|DEFAULT)\b/
const WAIVER_RE = /rn-accent-ok/
const KEY_RE = /^\s*([A-Za-z0-9_]+)\s*:\s*\{/
const INLINE_KEY_RE = /([A-Za-z0-9_]+)\s*:\s*\{[^}]*backgroundColor\s*:\s*(?:tk|tokens)\.brandAccent/

function walk(dir, out) {
  if (!fs.existsSync(dir)) return
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '__tests__' || entry.name === 'dist') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full)
  }
}

function findKey(lines, index) {
  const line = lines[index]
  const inline = line.match(INLINE_KEY_RE)
  if (inline) return inline[1]
  for (let i = index; i >= Math.max(0, index - 10); i--) {
    const m = lines[i].match(KEY_RE)
    if (m) return m[1]
  }
  return ''
}

function scan() {
  const files = []
  for (const root of ROOTS) walk(root, files)
  const violations = []
  const unclassified = []
  const waived = []
  for (const file of files) {
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
    for (let i = 0; i < lines.length; i++) {
      if (!BG_RE.test(lines[i]) && !RETURN_RE.test(lines[i])) continue
      const key = findKey(lines, i)
      const verdict = classifyKey(key)
      const item = {
        file: path.relative(repoRoot, file).replaceAll('\\', '/'),
        line: i + 1,
        key: key || '(inline)',
        text: lines[i].trim(),
      }
      if (WAIVER_RE.test(lines[i]) || (i > 0 && WAIVER_RE.test(lines[i - 1]))) {
        waived.push(item)
      } else if (verdict === 'violation') violations.push(item)
      else if (verdict === 'unclassified') unclassified.push(item)
    }
  }
  return { files: files.length, violations, unclassified, waived }
}

function scanCross() {
  const files = []
  for (const root of CROSS_ROOTS) walk(root, files)
  const violations = []
  for (const file of files) {
    const rel = path.relative(repoRoot, file).replaceAll('\\', '/')
    if (CROSS_SKIP_RE.test('/' + rel)) continue
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
    for (let i = 0; i < lines.length; i++) {
      if (!CROSS_BAD_RE.test(lines[i])) continue
      if (WAIVER_RE.test(lines[i]) || (i > 0 && WAIVER_RE.test(lines[i - 1]))) continue
      violations.push({ file: rel, line: i + 1, key: '(cross-end)', text: lines[i].trim() })
    }
  }
  return violations
}

function selfTest() {
  const cases = [
    ['card', 'violation'],
    ['cover', 'violation'],
    ['emptyCard', 'violation'],
    ['fileBox', 'violation'],
    ['copyBtn', 'violation'],
    ['primaryButton', 'violation'],
    ['identityBtnPrimary', 'violation'],
    ['levelBannerFace', 'violation'],
    ['tabActive', 'violation'],
    ['optionActive', 'violation'],
    ['levelItemSelected', 'violation'],
    ['pinnedBadge', 'violation'],
    ['iconBox', 'violation'],
    ['quickIconBox', 'violation'],
    ['assistantAvatar', 'violation'],
    ['growthBarFill', 'violation'],
    ['pinDotOn', 'violation'],
    ['trialTag', 'violation'],
    ['', 'violation'],
  ]
  let failed = 0
  for (const [key, expected] of cases) {
    const actual = classifyKey(key)
    if (actual !== expected) {
      failed++
      console.error(`[self-test] FAIL key=${key || '(empty)'} expected=${expected} actual=${actual}`)
    }
  }
  if (failed > 0) {
    console.error(`[self-test] ${failed} case(s) failed`)
    process.exit(1)
  }
  console.log(`[self-test] PASS ${cases.length} cases`)
}

function main() {
  const argv = new Set(process.argv.slice(2))
  if (argv.has('--self-test')) {
    selfTest()
    return
  }
  const verbose = argv.has('--verbose')
  const { files, violations, unclassified, waived } = scan()
  const crossViolations = scanCross()
  console.log(`[rn-accent-surface] scanned ${files} files (+ cross-end)`)
  if (waived.length > 0) {
    console.log(`[rn-accent-surface] ${waived.length} waived by rn-accent-ok`)
  }
  if (violations.length > 0 || crossViolations.length > 0) {
    const all = [...violations, ...crossViolations]
    console.error(`[rn-accent-surface] ${all.length} violation(s): 浅蓝档不得出现在任何端`)
    for (const v of all) {
      console.error(`  ${v.file}:${v.line}  [${v.key}]  ${v.text}`)
    }
    process.exit(1)
  }
  if (unclassified.length > 0) {
    const lines = [`[rn-accent-surface] ${unclassified.length} unclassified (informational)`]
    if (verbose) {
      for (const u of unclassified) lines.push(`  ${u.file}:${u.line}  [${u.key}]  ${u.text}`)
    }
    console.log(lines.join('\n'))
    console.log('  hint: 确认是状态强调就用 active/selected/badge/chip/icon 等语义键命名;若是容器请改 surface。')
  }
  if (violations.length > 0) process.exit(1)
  console.log('[rn-accent-surface] PASS: 未发现把品牌强调色当容器/按钮底')
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  try {
    main()
  } catch (e) {
    console.error(`❌ ${e?.message ?? e}`)
    process.exit(2)
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

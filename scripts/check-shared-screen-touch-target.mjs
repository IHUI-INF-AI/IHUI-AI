#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * check-shared-screen-touch-target.mjs — 共享屏触控目标尺寸只读门禁(Q2-A3 第十三片)。
 *
 * 判据:`packages/app/src/features/**` 中可静态解析的 Pressable / Touchable*,
 * 若具名样式同时给出宽高,则「视觉尺寸 + hitSlop」不得小于 44×44(iOS HIG / Android 48dp
 * 的保守共同下限;WCAG 2.5.8 AA 只要求 24×24,44 是更严格的产品口径)。
 *
 * 只判**宽高都可测**的触控件:只给宽度或只给 padding 的按钮无法从源码证明实际命中区,
 * 不猜、不假绿。命中区按 `hitSlop` 数字或四向对象相加;缺失按 0 计。
 *
 * 用法:
 *   node scripts/check-shared-screen-touch-target.mjs
 *   node scripts/check-shared-screen-touch-target.mjs --json
 *   node scripts/check-shared-screen-touch-target.mjs --root <dir>
 *
 * 退出码:0=无过小触控件;1=有;2=目标目录不存在(未判定)。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
export const REPO = resolve(HERE, '..')
const DEFAULT_TARGET = join(REPO, 'packages', 'app', 'src', 'features')
export const MIN_TOUCH_TARGET = 44
const TAGS = ['Pressable', 'TouchableOpacity', 'TouchableHighlight', 'TouchableWithoutFeedback']

function stripBlockComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, ' '))
}

function stripLineComment(line) {
  const idx = line.indexOf('//')
  return idx >= 0 ? line.slice(0, idx) : line
}

function collectSourceFiles(root) {
  const out = []
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name === '__tests__' || name === '__snapshots__') continue
      const abs = join(dir, name)
      const stat = statSync(abs)
      if (stat.isDirectory()) walk(abs)
      else if (/\.tsx?$/.test(name)) out.push(abs)
    }
  }
  walk(root)
  return out
}

/** 从 start 的 `<` 扫到与 attr 花括号深度匹配的 `>`;跳过字符串里的 >。 */
function readJsxTag(source, start) {
  let depth = 0
  let quote = null
  for (let i = start; i < source.length; i += 1) {
    const ch = source[i]
    if (quote) {
      if (ch === '\\') i += 1
      else if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '{') depth += 1
    else if (ch === '}') depth -= 1
    else if (ch === '>' && depth === 0) return source.slice(start, i + 1)
  }
  return null
}

/** 取 `prefix{` 后的配对花括号内容(含花括号)。 */
function readBraceBlock(source, openIndex) {
  let depth = 0
  for (let i = openIndex; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1
    else if (source[i] === '}') {
      depth -= 1
      if (depth === 0) return source.slice(openIndex, i + 1)
    }
  }
  return null
}

function readStyleBlock(source, name) {
  const re = new RegExp(`\\n\\s+${name}:\\s*{`)
  const match = re.exec(source)
  if (!match) return null
  return readBraceBlock(source, source.indexOf('{', match.index))
}

function pickNumber(block, key) {
  const match = new RegExp(`(?:^|[,{\\s])${key}:\\s*([0-9]+(?:\\.[0-9]+)?)`).exec(block)
  return match ? Number(match[1]) : null
}

function readHitSlop(tag) {
  const match = /hitSlop=\{([^}]*)\}/s.exec(tag)
  if (!match) return { width: 0, height: 0 }
  const expr = match[1].trim()
  if (/^[0-9]+(?:\.[0-9]+)?$/.test(expr)) {
    const value = Number(expr)
    return { width: value * 2, height: value * 2 }
  }
  const pick = (key) => {
    const m = new RegExp(`${key}:\\s*([0-9]+(?:\\.[0-9]+)?)`).exec(expr)
    return m ? Number(m[1]) : 0
  }
  return { width: pick('left') + pick('right'), height: pick('top') + pick('bottom') }
}

/**
 * @param {{ target?: string }} [options]
 */
export function scanTouchTargets(options = {}) {
  const target = options.target ?? DEFAULT_TARGET
  try {
    if (!statSync(target).isDirectory()) {
      return { ok: false, scannedFiles: 0, touchables: 0, measurable: 0, violations: [], error: 'target-not-directory' }
    }
  } catch {
    return { ok: false, scannedFiles: 0, touchables: 0, measurable: 0, violations: [], error: 'target-missing' }
  }

  const files = collectSourceFiles(target)
  const violations = []
  let touchables = 0
  let measurable = 0

  for (const file of files) {
    const source = stripBlockComments(readFileSync(file, 'utf8'))
    for (const tagName of TAGS) {
      const openRe = new RegExp(`<${tagName}\\b`, 'g')
      let open
      while ((open = openRe.exec(source))) {
        const tag = readJsxTag(source, open.index)
        if (!tag) continue
        touchables += 1

        const styleMatch = /style=\{/.exec(tag)
        if (!styleMatch) continue
        const styleExpr = readBraceBlock(tag, styleMatch.index + 'style='.length)
        if (!styleExpr) continue

        const refs = [...styleExpr.matchAll(/styles\.([A-Za-z0-9_]+)/g)].map((m) => m[1])
        if (refs.length === 0) continue

        let width = null
        let height = null
        for (const ref of refs) {
          const block = readStyleBlock(source, ref)
          if (!block) continue
          const w = Math.max(pickNumber(block, 'width') ?? -1, pickNumber(block, 'minWidth') ?? -1)
          const h = Math.max(pickNumber(block, 'height') ?? -1, pickNumber(block, 'minHeight') ?? -1)
          if (w > 0) width = width === null ? w : Math.max(width, w)
          if (h > 0) height = height === null ? h : Math.max(height, h)
        }
        if (width === null || height === null) continue
        measurable += 1

        const slop = readHitSlop(tag)
        const effectiveWidth = width + slop.width
        const effectiveHeight = height + slop.height
        if (effectiveWidth >= MIN_TOUCH_TARGET && effectiveHeight >= MIN_TOUCH_TARGET) continue

        const line = source.slice(0, open.index).split('\n').length
        violations.push({
          file: file.replace(/\\/g, '/').replace(`${REPO.replace(/\\/g, '/')}/`, ''),
          line,
          tag: tagName,
          style: refs.join(','),
          width,
          height,
          effectiveWidth,
          effectiveHeight,
          snippet: tag.replace(/\s+/g, ' ').trim().slice(0, 180),
        })
      }
    }
  }

  return { ok: violations.length === 0, scannedFiles: files.length, touchables, measurable, violations }
}

export function formatReport(result) {
  if (result.error) {
    return `[shared-screen-touch-target] ❌ 未判定：${result.error}（target=${DEFAULT_TARGET}）`
  }
  if (result.ok) {
    return `[shared-screen-touch-target] ✅ files=${result.scannedFiles} touchables=${result.touchables} measurable=${result.measurable} small=0 min=${MIN_TOUCH_TARGET}`
  }
  const lines = [
    `[shared-screen-touch-target] ❌ files=${result.scannedFiles} small=${result.violations.length} min=${MIN_TOUCH_TARGET}`,
  ]
  for (const v of result.violations) {
    lines.push(`  - ${v.file}:${v.line} <${v.tag}> style=${v.style} ${v.width}x${v.height} → ${v.effectiveWidth}x${v.effectiveHeight}`)
  }
  return lines.join('\n')
}

export const __test__ = { scanTouchTargets, formatReport, DEFAULT_TARGET, MIN_TOUCH_TARGET }

function parseArgs(argv) {
  const options = { json: false, root: undefined }
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--json') options.json = true
    else if (argv[i] === '--root') options.root = argv[++i]
  }
  return options
}

const isMain =
  process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))

if (isMain) {
  const options = parseArgs(process.argv.slice(2))
  const result = scanTouchTargets({
    target: options.root ? join(resolve(options.root), 'packages', 'app', 'src', 'features') : DEFAULT_TARGET,
  })

  if (options.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
  } else {
    process.stdout.write(`${formatReport(result)}\n`)
  }

  if (result.error) process.exit(2)
  process.exit(result.ok ? 0 : 1)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

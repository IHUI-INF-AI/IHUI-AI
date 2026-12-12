#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * check-shared-screen-raw-colors.mjs — 共享屏裸色值只读门禁（Q2-A3 第一片）。
 *
 * 判据：`packages/app/src/features/**` 的样式对象里，颜色属性不得直接写 `#RRGGBB`/`#RGB`
 * 字面量。颜色必须走 `tk.*` 语义 token，才能随明暗主题切换；裸 hex 会把亮色值带进暗色。
 *
 * 只抓「属性名 : '#hex'」这种真实样式赋值；注释里的历史色值、`transparent`、
 * `rgba(...)` 不判（rgba 常用于遮罩/阴影，本轮只收口裸 hex）。
 *
 * 用法：
 *   node scripts/check-shared-screen-raw-colors.mjs
 *   node scripts/check-shared-screen-raw-colors.mjs --json
 *   node scripts/check-shared-screen-raw-colors.mjs --root <dir>
 *
 * 退出码：0=无裸 hex；1=有裸 hex；2=目标目录不存在（未判定）。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
export const REPO = resolve(HERE, '..')
const DEFAULT_TARGET = join(REPO, 'packages', 'app', 'src', 'features')

const COLOR_PROPS = [
  'color',
  'backgroundColor',
  'borderColor',
  'borderTopColor',
  'borderBottomColor',
  'borderLeftColor',
  'borderRightColor',
  // shadowColor 不在射程(2026-12-13):RN 阴影色是平台材质常量(只有黑有意义),不参与主题令牌;
  // 头注早已把 rgba(...) 阴影排除在外,把 '#000000' 阴影判成"裸语义色"是同一语义一半判一半不判。
  'fill',
  'stroke',
]

/** 把块注释替换成等量空格（保留换行与行号），避免注释里的历史色值误报。 */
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
      else if (/\.(tsx?|jsx?)$/.test(name)) out.push(abs)
    }
  }
  walk(root)
  return out
}

/**
 * @param {{ target?: string, root?: string }} [options]
 */
export function scanRawColors(options = {}) {
  const target = options.target ?? DEFAULT_TARGET
  try {
    if (!statSync(target).isDirectory()) {
      return { ok: false, scannedFiles: 0, violations: [], error: 'target-not-directory' }
    }
  } catch {
    return { ok: false, scannedFiles: 0, violations: [], error: 'target-missing' }
  }

  const files = collectSourceFiles(target)
  const violations = []
  const propPattern = new RegExp(
    `(?:${COLOR_PROPS.join('|')})\\s*:\\s*['"](?<hex>#[0-9a-fA-F]{3,8})['"]`,
    'g',
  )

  for (const file of files) {
    const source = stripBlockComments(readFileSync(file, 'utf8'))
    const lines = source.split(/\r?\n/)
    lines.forEach((rawLine, index) => {
      const line = stripLineComment(rawLine)
      propPattern.lastIndex = 0
      let match
      while ((match = propPattern.exec(line))) {
        violations.push({
          file: file.replace(/\\/g, '/').replace(`${REPO.replace(/\\/g, '/')}/`, ''),
          line: index + 1,
          hex: match.groups?.hex ?? match[1],
          snippet: line.trim().slice(0, 160),
        })
      }
    })
  }

  return {
    ok: violations.length === 0,
    scannedFiles: files.length,
    violations,
  }
}

export function formatReport(result) {
  if (result.error) {
    return `[shared-screen-raw-colors] ❌ 未判定：${result.error}（target=${DEFAULT_TARGET}）`
  }
  if (result.ok) {
    return `[shared-screen-raw-colors] ✅ files=${result.scannedFiles} raw-hex=0`
  }
  const lines = [
    `[shared-screen-raw-colors] ❌ files=${result.scannedFiles} raw-hex=${result.violations.length}`,
  ]
  for (const v of result.violations) {
    lines.push(`  - ${v.file}:${v.line} ${v.hex}  ${v.snippet}`)
  }
  return lines.join('\n')
}

export const __test__ = { scanRawColors, formatReport, DEFAULT_TARGET }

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
  const result = scanRawColors({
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

#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * check-shared-screen-static-theme-colors.mjs — 共享屏静态明暗色档只读门禁(Q2-A3 第十一片)。
 *
 * 判据:`packages/app/src/features/**` 里不得直接消费 `rnCssLight.*` / `rnCssDark.*`
 * 中**会随主题翻转**的语义色档。共享屏应按 `getTokens(colorScheme)` 取 `tk.*`;
 * 静态取亮档会把黑色 CTA / 黑色描边带进暗色,静态取暗档会把白字带进亮色 ——
 * 这类颜色不是裸 hex,裸色门抓不到,但暗色模式下会直接不可读。
 *
 * 例外只放**绝对媒体色**:白/黑透明度档、排行榜金银铜、VIP 金色浅底、反白描边。
 * 它们本来就用于图片/视频/深色运营图之上,不随主题翻转;其余键一律要求动态 token。
 *
 * 用法:
 *   node scripts/check-shared-screen-static-theme-colors.mjs
 *   node scripts/check-shared-screen-static-theme-colors.mjs --json
 *   node scripts/check-shared-screen-static-theme-colors.mjs --root <dir>
 *
 * 退出码:0=无静态语义色档;1=有;2=目标目录不存在(未判定)。
 */
import { parseJsonRootArgs } from './lib/dash-args.mjs'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { collectSourceFiles } from './lib/scan-utils.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
export const REPO = resolve(HERE, '..')
const DEFAULT_TARGET = join(REPO, 'packages', 'app', 'src', 'features')

/** 绝对媒体色:在所有主题下都保持同一值,允许静态引用。 */
const ABSOLUTE_MEDIA_KEYS = new Set(['strokeInverse'])
const ABSOLUTE_MEDIA_PREFIXES = ['white', 'black', 'rank', 'vipGoldTint']

function isAbsoluteMediaKey(key) {
  if (ABSOLUTE_MEDIA_KEYS.has(key)) return true
  return ABSOLUTE_MEDIA_PREFIXES.some((prefix) => key.startsWith(prefix))
}

/**
 * 二维码底板(surfaceLight)例外(2026-12-18 页面治理)。
 *
 * 立因:两条门禁在二维码这一格正面对撞 ——
 *  - `check-image-border-single-source.mjs`(I5)要求二维码底板必须是不透明的
 *    `rnCssLight.surfaceLight`(或 card),半透明 white98 会让二维码静区透底、扫不出来;
 *  - 本门把 `surfaceLight` 当"会随主题翻转的语义色档"判红。
 * 结果:五处二维码恒白底同时踩两条门,HEAD 两条门必有一条红(实测本门 5 处红)。
 *
 * 判定口径:只有当静态档落在**二维码底板样式键**上才放行,样式键名必须以 `qr` 开头
 * (qrImg / qrImage / qrcode / qrCode / qrWrap…)。其他样式键上取 surfaceLight 仍判红 ——
 * 二维码底板本来就是"绝对媒体色"(恒白),不随主题翻转,与本门设立的初衷一致。
 */
const QR_PLATE_TOKEN_KEYS = new Set(['surfaceLight'])
const QR_PLATE_STYLE_KEY_RE = /^qr[A-Za-z0-9_]*$/
/** 样式键行:缩进 + 键名 + `:` + `{`(允许同行带属性,如 `qrImg: { width: 48 }`)。 */
const STYLE_KEY_LINE_RE = /^(\s*)([A-Za-z0-9_]+)\s*:\s*\{/

/** 向上回溯找包住当前行的样式键名;找不到返回空串。 */
function enclosingStyleKey(lines, index) {
  const line = lines[index]
  const indent = line.length - line.trimStart().length
  for (let i = index; i >= 0 && i >= index - 20; i -= 1) {
    const candidate = lines[i]
    if (!candidate.trim()) continue
    const ownIndent = candidate.length - candidate.trimStart().length
    if (i !== index && ownIndent >= indent) continue
    const m = STYLE_KEY_LINE_RE.exec(candidate)
    if (m) return m[2]
  }
  return ''
}

/**
 * 二维码底板判定:样式键以 `qr` 开头 **且** 该枚静态档落在 `backgroundColor` 属性上。
 * 只放背景色 —— `qrHint: { color: rnCssLight.surfaceLight }` 这种把白底档当文字色的仍判红。
 */
function isQrPlateBackground(lines, index, line, tokenIndex) {
  if (!QR_PLATE_STYLE_KEY_RE.test(enclosingStyleKey(lines, index))) return false
  const beforeToken = line.slice(0, tokenIndex)
  const prop = /\b(backgroundColor)\s*:[^:]*$/.exec(beforeToken)
  return Boolean(prop)
}

/** 把块注释替换成等量空格(保留换行与行号),避免注释里的历史写法误报。 */
function stripBlockComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, ' '))
}

function stripLineComment(line) {
  const idx = line.indexOf('//')
  return idx >= 0 ? line.slice(0, idx) : line
}

/**
 * @param {{ target?: string }} [options]
 */
export function scanStaticThemeColors(options = {}) {
  const target = options.target ?? DEFAULT_TARGET
  try {
    if (!statSync(target).isDirectory()) {
      return { ok: false, scannedFiles: 0, absoluteMediaUses: 0, violations: [], error: 'target-not-directory' }
    }
  } catch {
    return { ok: false, scannedFiles: 0, absoluteMediaUses: 0, violations: [], error: 'target-missing' }
  }

  const files = collectSourceFiles(target)
  const violations = []
  let absoluteMediaUses = 0
  let qrPlateUses = 0
  const pattern = /\brnCss(?:Light|Dark)\.([A-Za-z0-9_]+)/g

  for (const file of files) {
    const source = stripBlockComments(readFileSync(file, 'utf8'))
    const lines = source.split(/\r?\n/)
    lines.forEach((rawLine, index) => {
      const line = stripLineComment(rawLine)
      pattern.lastIndex = 0
      let match
      while ((match = pattern.exec(line))) {
        const key = match[1]
        if (isAbsoluteMediaKey(key)) {
          absoluteMediaUses += 1
          continue
        }
        if (QR_PLATE_TOKEN_KEYS.has(key) && isQrPlateBackground(lines, index, line, match.index)) {
          qrPlateUses += 1
          continue
        }
        violations.push({
          file: file.replace(/\\/g, '/').replace(`${REPO.replace(/\\/g, '/')}/`, ''),
          line: index + 1,
          key,
          snippet: line.trim().slice(0, 160),
        })
      }
    })
  }

  return {
    ok: violations.length === 0,
    scannedFiles: files.length,
    absoluteMediaUses,
    qrPlateUses,
    violations,
  }
}

export function formatReport(result) {
  if (result.error) {
    return `[shared-screen-static-theme] ❌ 未判定：${result.error}（target=${DEFAULT_TARGET}）`
  }
  if (result.ok) {
    return `[shared-screen-static-theme] ✅ files=${result.scannedFiles} absolute-media=${result.absoluteMediaUses} qr-plate=${result.qrPlateUses ?? 0} static-theme=0`
  }
  const lines = [
    `[shared-screen-static-theme] ❌ files=${result.scannedFiles} static-theme=${result.violations.length}`,
  ]
  for (const v of result.violations) {
    lines.push(`  - ${v.file}:${v.line} rnCssLight/Dark.${v.key}  ${v.snippet}`)
  }
  return lines.join('\n')
}

export const __test__ = { scanStaticThemeColors, formatReport, DEFAULT_TARGET }

// 参数解析走 scripts/lib/dash-args.mjs(单一真相源,2026-12-15 三族 20 份副本收成一份)
const parseArgs = (argv) => parseJsonRootArgs(argv)

const isMain =
  process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))

if (isMain) {
  const options = parseArgs(process.argv.slice(2))
  const result = scanStaticThemeColors({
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

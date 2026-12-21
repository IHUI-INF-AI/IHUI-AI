#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * check-marketing-visual-language.mjs — 官网营销页视觉语言守门(2026-12-21 李总定规)
 *
 * 立因(真实事故):能力全景改版时把「美化」当成自由创作,在 TSX 里引入 violet/indigo 极光、
 * 渐变文字、彩色光晕,与项目 compact/elegant、语义令牌、品牌黑白 CTA 的设计语言冲突,被李总否掉。
 * 旧守门只管圆角/描边/令牌同步与 .css 文件验证,TSX 里的 Tailwind 彩色渐变类无人拦;
 * land-file 又绕过 git 钩子,且 --no-guard 能跳过它仅有的两道检查 —— 等于全程裸奔。
 *
 * 规则(适用范围:官网营销页 `apps/web/src/components/marketing/**`、`apps/web/app/(marketing)/**`、英文官网 `apps/web/app/en/**` 与 `apps/web/app/(main)/en/**`、企业官网落地页 `apps/web/app/(main)/enterprise/**`):
 *   1. 新增/改动的代码行不得使用品牌外 Tailwind 调色板(violet/indigo/fuchsia/blue/emerald/amber…,
 *      含 border-t-/ring-offset-/divide-y- 等侧边变体与 hover:/dark:/max-lg: 等变体)。
 *   2. 不得写任意色值类(bg-[#xxx] / from-[rgb(...)] / bg-[linear-gradient(...)] / bg-[purple] /
 *      彩色阴影等),也不得用硬编码颜色字面量(CSS/TSX/SVG 里的非中性 #hex、rgb()/hsl()/oklch()、
 *      CSS 颜色名、彩色内联渐变)。
 *   3. 不得做渐变文字(bg-clip-text + text-transparent)。
 *   4. 不得用 blur-2xl / blur-3xl / 大尺寸 blur-[Npx] / CSS filter:blur() 做极光/光晕氛围块。
 *   5. 允许语义令牌(bg-card / text-foreground / bg-secondary / border-line-* / bg-primary 等)
 *      与中性/语义渐变(如 from-card/70 via-transparent to-transparent)、中性灰阶点阵/蒙版(#000/#fff)。
 *      不得删已有功能。
 *   6. 已有历史彩色装饰不因本门重写(§0.2:存量只报数),但本次新增/改动行一律判红。
 *      若某天把旧文件改好使存量下降,可运行 --update-baseline 缩表(只减不增)。
 *
 * 视觉方向流程(AGENTS.md §4):「美化/优化」不等于自由创作授权;涉及官网视觉风格方向变更,
 * 必须先向李总说明方案并经明确同意,不得先斩后奏。
 *
 * 不可绕过接线:
 *   - scripts/lib/pre-commit-hook.js 直调 --staged(无跳过变量)
 *   - scripts/land-file.mjs 在 `if (!noGuard)` 之前无条件调用 --staged(`--no-guard` 也绕不过)
 *   - scripts/object-space-land.mjs onTree 调 `--rev <tree> --base <head> --only <paths> --root <root>`
 *   - scripts/lib/push-gate-check.mjs 在推送中继接收端对 oldrev..newrev 调 checkMarketingRange
 *     (客户端 --no-verify 跳不过服务端 pre-receive)
 *
 * 用法:
 *   node scripts/check-marketing-visual-language.mjs --staged          # 索引面(提交/land-file 必跑)
 *   node scripts/check-marketing-visual-language.mjs                   # HEAD 面全量对基线(只拦增量)
 *   node scripts/check-marketing-visual-language.mjs --update-baseline # 按 HEAD 现读重锚基线
 *   node scripts/check-marketing-visual-language.mjs --self-test       # 纯函数自检
 *   node scripts/check-marketing-visual-language.mjs --rev <target> [--base <base>] [--only <a;b>] [--root <dir>]
 *                                                                      # 审两修订之间的新增行(旁路/推送侧)
 *
 * 退出码:0 通过;1 真违规;2 未判定(git 取不到 / 基线缺失 / 枚举为空)。
 */
import { makeStrictTupleCasePusher } from './lib/selftest-registrant.mjs'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const DEFAULT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
let ROOT = DEFAULT_ROOT
const SCOPE_PREFIXES = ['apps/web/src/components/marketing/', 'apps/web/app/(marketing)/', 'apps/web/app/en/', 'apps/web/app/(main)/en/', 'apps/web/app/(main)/enterprise/']
const SCOPE_EXTS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs', '.css', '.scss', '.mdx', '.json', '.svg']
const BASELINE_REL = 'scripts/data/marketing-visual-language-baseline.json'
const EMPTY_TREE_SHA = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'

const PALETTE_COLORS = [
  'violet', 'indigo', 'fuchsia', 'purple', 'pink', 'rose', 'lime', 'emerald', 'teal',
  'cyan', 'sky', 'blue', 'amber', 'orange', 'yellow', 'red', 'green', 'slate', 'gray',
  'zinc', 'neutral', 'stone',
]
const CHROMATIC_NAMED = [
  'violet', 'indigo', 'fuchsia', 'purple', 'pink', 'rose', 'lime', 'emerald', 'teal',
  'cyan', 'sky', 'blue', 'amber', 'orange', 'yellow', 'red', 'green', 'magenta', 'maroon',
  'navy', 'olive', 'aqua', 'crimson', 'orchid', 'plum', 'salmon', 'tomato', 'turquoise', 'gold',
]
const UTILITY_PREFIX =
  '(?:^|[^a-zA-Z0-9-])(?:[a-z0-9-]+:)*(?:bg|text|border(?:-[trblxyse])?|from|via|to|ring(?:-offset)?|fill|stroke|shadow|outline|decoration|accent|caret|divide(?:-[xy])?|placeholder)'
const CHROMATIC_UTILITY_RE = new RegExp(
  `${UTILITY_PREFIX}-(?:${PALETTE_COLORS.join('|')})(?:-(?:50|[1-9]00|950))?(?:\\/\\d+)?\\b`,
)
const ARBITRARY_VALUE_COLOR_RE = new RegExp(
  `${UTILITY_PREFIX}-\\[[^\\]]*(?:#(?:[0-9a-fA-F]{3,8})\\b|(?:rgba?|hsla?|oklch|oklab|color-mix)\\(|(?:linear|radial|conic)-gradient\\()`,
)
const ARBITRARY_NAMED_COLOR_RE = new RegExp(`${UTILITY_PREFIX}-\\[(?:${CHROMATIC_NAMED.join('|')})\\]`, 'i')
const NAMED_COLOR_DECL_RE = new RegExp(
  `(?:^|[;{,\\s])(?:color|background(?:-color|-image)?|border(?:-[a-z]+)?(?:-color)?|fill|stroke|outline-color|box-shadow|text-shadow|--[a-z0-9-]+)\\s*:\\s*[^;{}]*\\b(?:${CHROMATIC_NAMED.join('|')})\\b`,
  'i',
)
const HEX_TOKEN_RE = /#([0-9a-fA-F]{3,8})\b/g
const COLOR_FN_RE = /(rgba?|hsla?|hwb|lab|lch|oklch|oklab|color)\(([^)]*)\)/gi
const JSX_COLOR_ATTR_RE = /(?:color|fill|stroke|stopColor|stop-color|floodColor|flood-color|lightingColor|lighting-color)\s*=\s*["']([^"']*)["']/gi
const GRADIENT_FN_RE = /(?:linear|radial|conic)-gradient\(([^)]*)\)/gi
const LARGE_BLUR_RE = /\bblur-(?:2xl|3xl|4xl)\b/
const ARBITRARY_BLUR_RE = /\bblur-\[([^\]]+)\]/g
const CSS_FILTER_BLUR_RE = /filter\s*:\s*[^;{}]*blur\(\s*([0-9.]+)(px|rem|em)\s*\)/gi

/** 判断十六进制颜色是否为中性灰阶(#000/#fff/#333 等);蒙版径向渐变常用 #000 不属自创彩色。 */
function isNeutralHexColor(hex) {
  let h = String(hex ?? '').replace(/^#/, '')
  if (h.length === 3 || h.length === 4) h = h.slice(0, 3).split('').map((c) => c + c).join('')
  if (h.length !== 6 && h.length !== 8) return false
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return Number.isFinite(r) && r === g && g === b
}

function rgbArgsAreNeutral(args) {
  const parts = String(args ?? '')
    .split(/[,/\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => parseFloat(s))
    .filter((n) => Number.isFinite(n))
  if (parts.length < 3) return false
  return parts[0] === parts[1] && parts[1] === parts[2]
}

/** 任意位置的彩色硬编码 #hex(排除中性灰阶与 href/url/id 片段)。 */
function hasChromaticHex(line) {
  for (const m of String(line).matchAll(HEX_TOKEN_RE)) {
    const before = line.slice(0, m.index)
    if (/(?:href|src|xlink:href|id)\s*=\s*['"`]?$/.test(before)) continue
    if (/(?:url|href)\(\s*['"`]?$/.test(before)) continue
    if (!isNeutralHexColor(m[0])) return true
  }
  return false
}

/** 任意位置的彩色硬编码 rgb()/hsl()/oklch()/oklab();纯中性灰阶(0,0,0)/(255,255,255)放行。 */
function hasChromaticColorFunction(line) {
  for (const m of String(line).matchAll(COLOR_FN_RE)) {
    const fn = m[1].toLowerCase()
    if (fn === 'rgb' || fn === 'rgba') {
      if (!rgbArgsAreNeutral(m[2])) return true
    } else {
      return true
    }
  }
  return false
}

/** 彩色渐变里用 CSS 颜色名硬编码(linear-gradient(90deg, red, blue))。 */
function hasChromaticGradientNamedColor(line) {
  const namedRe = new RegExp(`\\b(?:${CHROMATIC_NAMED.join('|')})\\b`, 'i')
  for (const m of String(line).matchAll(GRADIENT_FN_RE)) {
    if (namedRe.test(m[1])) return true
  }
  return false
}

function blurValueIsLarge(value) {
  const m = /^\s*([0-9.]+)(px|rem|em)?\s*$/.exec(String(value ?? ''))
  if (!m) return false
  const n = Number(m[1])
  const unit = (m[2] || 'px').toLowerCase()
  if (!Number.isFinite(n)) return false
  if (unit === 'px') return n >= 24
  return n >= 1.5
}

function hasLargeGlow(line) {
  if (LARGE_BLUR_RE.test(line)) return true
  for (const m of line.matchAll(ARBITRARY_BLUR_RE)) {
    if (blurValueIsLarge(m[1])) return true
  }
  for (const m of line.matchAll(CSS_FILTER_BLUR_RE)) {
    const n = Number(m[1])
    const unit = String(m[2] || 'px').toLowerCase()
    if (Number.isFinite(n) && (unit === 'px' ? n >= 24 : n >= 1.5)) return true
  }
  return false
}

/** JSX/HTML 里的 color/fill/stroke 等属性写 CSS 颜色名(如 fill="tomato");url(#...) 引用不算。 */
function hasChromaticSvgAttrColor(line) {
  const namedRe = new RegExp(`\\b(?:${CHROMATIC_NAMED.join('|')})\\b`, 'i')
  for (const m of String(line).matchAll(JSX_COLOR_ATTR_RE)) {
    if (!/url\(/i.test(m[1]) && namedRe.test(m[1])) return true
  }
  return false
}

function hasRawChromaticColor(line) {
  return (
    hasChromaticHex(line) ||
    hasChromaticColorFunction(line) ||
    hasChromaticGradientNamedColor(line) ||
    hasChromaticSvgAttrColor(line) ||
    NAMED_COLOR_DECL_RE.test(line)
  )
}

const RULES = [
  {
    id: 'chromatic-palette',
    label: '品牌外彩色调色板类(应改用 foreground/card/secondary/muted/success/warning/destructive 等语义令牌)',
    test: (line) => CHROMATIC_UTILITY_RE.test(line),
  },
  {
    id: 'arbitrary-color',
    label: '任意色值类(禁止 bg-[#xxx] / from-[rgb(...)] / bg-[linear-gradient(...)] / 彩色阴影等自创色值)',
    test: (line) => ARBITRARY_VALUE_COLOR_RE.test(line) || ARBITRARY_NAMED_COLOR_RE.test(line),
  },
  {
    id: 'raw-color',
    label: '硬编码颜色(禁止在营销页 CSS/TSX/SVG 里直接写 #hex、rgb()/hsl()/oklch()、颜色名或彩色渐变)',
    test: (line) => hasRawChromaticColor(line),
  },
  {
    id: 'gradient-glow',
    label: '大范围光晕块(禁止 blur-2xl / blur-3xl / 大尺寸 blur-[...] / filter:blur() 极光氛围)',
    test: (line) => hasLargeGlow(line),
  },
  {
    id: 'gradient-text',
    label: '渐变文字(禁止 bg-clip-text + text-transparent)',
    test: (line) => /\bbg-clip-text\b/.test(line) && /\btext-transparent\b/.test(line),
  },
]

/** 纯函数:判断单行是否违反官网营销页视觉语言(注释行不算)。第二参可选传文件路径。 */
export function findViolationsInLine(line, file = '') {
  let trimmed = String(line ?? '').trim()
  if (!trimmed) return []
  if (/^(\/\/|\/\*|\*|\{\/\*|<!--)/.test(trimmed)) return []
  if (/\.(?:css|scss)$/i.test(String(file))) trimmed = trimmed.replace(/\/\*.*?\*\//g, '').trim()
  if (!trimmed) return []
  return RULES.filter((rule) => rule.test(trimmed)).map((rule) => ({
    rule: rule.id,
    label: rule.label,
  }))
}

/** 纯函数:扫描整份文件内容,返回 [{line, rule, label, code}]。 */
export function findViolationsInContent(file, text) {
  const out = []
  const lines = String(text ?? '').split(/\r?\n/)
  for (let i = 0; i < lines.length; i += 1) {
    for (const v of findViolationsInLine(lines[i], file)) {
      out.push({ file, line: i + 1, rule: v.rule, label: v.label, code: lines[i].trim().slice(0, 180) })
    }
  }
  return out
}

export function isInScope(filePath) {
  const f = String(filePath ?? '').replace(/\\/g, '/')
  return SCOPE_PREFIXES.some((p) => f.startsWith(p)) && SCOPE_EXTS.some((ext) => f.endsWith(ext))
}

/** 纯函数:解析 `git diff -U0` 的新增行,返回 [{line, content}]。 */
export function parseAddedLines(diffText) {
  const out = []
  let nextLine = 0
  let inHunk = false
  for (const raw of String(diffText ?? '').split('\n')) {
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(raw)
    if (hunk) {
      nextLine = Number(hunk[1])
      inHunk = true
      continue
    }
    if (!inHunk) continue
    if (raw.startsWith('+++') || raw.startsWith('---')) continue
    if (raw.startsWith('+')) {
      out.push({ line: nextLine, content: raw.slice(1) })
      nextLine += 1
    } else if (raw.startsWith(' ')) {
      nextLine += 1
    }
  }
  return out
}

/** 纯函数:HEAD 全量计数与基线的差值棘轮判定。 */
export function compareToBaseline(counts, baselineFiles) {
  const reds = []
  const improved = []
  for (const [file, count] of Object.entries(counts)) {
    if (count <= 0) continue
    const allowed = Number(baselineFiles?.[file] ?? 0)
    if (count > allowed) {
      reds.push({
        kind: allowed === 0 ? 'new-file-violation' : 'baseline-increase',
        file,
        count,
        allowed,
      })
    }
  }
  for (const [file, allowed] of Object.entries(baselineFiles ?? {})) {
    const cur = Number(counts[file] ?? 0)
    if (cur < Number(allowed)) improved.push({ file, from: Number(allowed), to: cur })
  }
  return { reds, improved }
}

function runGit(args, { env = process.env, root = ROOT } = {}) {
  return execFileSync('git', args, {
    cwd: root,
    env,
    encoding: 'utf8',
    maxBuffer: 128 * 1024 * 1024,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

/**
 * 纯函数式区间审计(供推送中继 pre-receive 与旁路入库器直接 import):
 * 审 base..target 两个修订之间,营销页范围内新增行是否违反视觉语言。
 * 返回 {ok, violations, scanned, error}; git 取不到时 error 非空 ⇒ 调用方必须按未判定拦截。
 */
export function checkMarketingRange({ root = DEFAULT_ROOT, base, target, only = null, env = process.env } = {}) {
  const violations = []
  if (!base || !target) {
    return { ok: false, violations, scanned: 0, error: '缺少 base/target 修订' }
  }
  const onlySet = Array.isArray(only)
    ? new Set(only.map((p) => String(p).replace(/\\/g, '/')))
    : typeof only === 'string' && only.trim()
      ? new Set(only.split(';').map((p) => p.trim().replace(/\\/g, '/')).filter(Boolean))
      : null
  try {
    let changed = []
    if (base === EMPTY_TREE_SHA) {
      const raw = runGit(['ls-tree', '-r', '--name-only', target], { root, env })
      changed = raw
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter((f) => f && isInScope(f) && (!onlySet || onlySet.has(f)))
      if (changed.length === 0) return { ok: true, violations, scanned: 0, error: null }
      for (const file of changed) {
        const text = runGit(['show', `${target}:${file}`], { root, env })
        for (const v of findViolationsInContent(file, text)) violations.push(v)
      }
      return { ok: violations.length === 0, violations, scanned: changed.length, error: null }
    }
    const raw = runGit(['diff', '--name-only', '--diff-filter=ACMR', '--no-renames', base, target, '--'], { root, env })
    changed = raw.split(/\r?\n/).map((s) => s.trim()).filter((f) => f && isInScope(f) && (!onlySet || onlySet.has(f)))
    if (changed.length === 0) return { ok: true, violations, scanned: 0, error: null }
    for (const file of changed) {
      const diff = runGit(
        ['diff', '--unified=0', '--no-color', '--no-renames', base, target, '--', file],
        { root, env },
      )
      for (const { line, content } of parseAddedLines(diff)) {
        for (const v of findViolationsInLine(content, file)) {
          violations.push({ file, line, rule: v.rule, label: v.label, code: content.trim().slice(0, 180) })
        }
      }
    }
    return { ok: violations.length === 0, violations, scanned: changed.length, error: null }
  } catch (e) {
    const detail = String(e?.stderr || e?.message || e).trim().slice(0, 500)
    return { ok: false, violations, scanned: 0, error: detail || 'git 区间审计失败' }
  }
}

function selfTest() {
  const out = []
  const t = makeStrictTupleCasePusher(out)
  const rulesOf = (line, file = '') => findViolationsInLine(line, file).map((v) => v.rule)
  t('S1 语义令牌放行', rulesOf('className="bg-card text-foreground border-line-divider"').length === 0)
  t('S2 中性/语义渐变放行', rulesOf('className="bg-gradient-to-b from-card/70 via-transparent to-transparent"').length === 0)
  t('S3 拦截彩色渐变卡片', rulesOf("'bg-gradient-to-br from-violet-500/15 via-violet-500/5 to-transparent'").includes('chromatic-palette'))
  t('S4 拦截彩色能力标签', rulesOf("'bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/25'").includes('chromatic-palette'))
  t('S5 拦截渐变文字', rulesOf('className="bg-gradient-to-r from-primary to-violet-600 bg-clip-text text-transparent"').includes('gradient-text'))
  t('S6 拦截任意色值', rulesOf('className="bg-[#7c3aed] text-white"').includes('arbitrary-color'))
  t('S7 拦截彩色阴影', rulesOf('className="shadow-[0_0_40px_rgba(139,92,246,0.3)]"').includes('arbitrary-color'))
  t('S8 拦截极光光晕', rulesOf('className="bg-violet-500/20 blur-3xl"').includes('gradient-glow'))
  t('S9 拦截硬编码颜色', rulesOf("const bg = '#7c3aed'").includes('raw-color'))
  t('S10 拦截内联彩色渐变', rulesOf("style={{ background: 'linear-gradient(90deg, #a855f7, #22d3ee)' }}").includes('raw-color'))
  t('S11 注释行放行', rulesOf('// 禁止 bg-violet-500 这类自创颜色').length === 0)
  t('S12 中性蒙版径向渐变放行', rulesOf("maskImage: 'radial-gradient(ellipse 68% 60% at 50% 45%, #000 25%, transparent 100%)'").length === 0)
  t('S13 作用域只认官网营销页(含英文官网与企业落地页)', isInScope('apps/web/src/components/marketing/HomeCapabilityAtlas.tsx') && isInScope('apps/web/app/en/page.tsx') && isInScope('apps/web/app/(main)/enterprise/EnterpriseContent.tsx') && !isInScope('apps/web/src/components/chat/Foo.tsx'))
  const parsed = parseAddedLines('@@ -1,0 +2,2 @@\n+bg-violet-500\n+text-card\n-old\n@@ -9 +10 @@\n+blur-3xl\n')
  t('S14 解析新增行号与内容', parsed.length === 3 && parsed[0].line === 2 && parsed[1].line === 3 && parsed[2].line === 10)
  const cmp = compareToBaseline({ a: 2, b: 0, c: 1 }, { a: 1, b: 0, c: 1 })
  t('S15 基线只拦增量/新增', cmp.reds.length === 1 && cmp.reds[0].file === 'a' && cmp.reds[0].kind === 'baseline-increase')
  const imp = compareToBaseline({ a: 0 }, { a: 3 })
  t('S16 存量下降只报可缩表', imp.reds.length === 0 && imp.improved.length === 1)
  t('S17 拦截 CSS 裸色值', rulesOf('  color: #7c3aed;', 'apps/web/src/components/marketing/x.css').includes('raw-color'))
  t('S18 CSS 中性色与变量放行', rulesOf('  box-shadow: 0 0 0 1px rgba(0,0,0,0.1); color: var(--color-foreground);', 'apps/web/src/components/marketing/x.css').length === 0)
  t('S19 拦截内联 SVG fill 颜色', rulesOf('<path fill="#22d3ee" d="M0 0" />').includes('raw-color'))
  t('S20 拦截任意渐变背景', rulesOf('className="bg-[linear-gradient(90deg,#7c3aed,#22d3ee)]"').includes('arbitrary-color'))
  t('S21 拦截侧边/变体调色板类', rulesOf('className="dark:hover:border-t-emerald-500 ring-offset-blue-500"').includes('chromatic-palette'))
  t('S22 拦截任意命名颜色', rulesOf('className="from-[purple] to-[pink]"').includes('arbitrary-color'))
  t('S23 拦截大尺寸任意光晕', rulesOf('className="blur-[80px]"').includes('gradient-glow'))
  t('S24 放行锚点链接', rulesOf('<a href="#fade">跳转</a>').length === 0)
  t('S25 拦截 CSS 颜色名', rulesOf('  background: linear-gradient(90deg, purple, pink);', 'apps/web/src/components/marketing/x.css').includes('raw-color'))
  t('S26 拦截彩色 rgb', rulesOf('style={{ color: "rgb(139, 92, 246)" }}').includes('raw-color'))
  t('S27 排放中性 rgba', rulesOf("boxShadow: '0 2px 8px rgba(0,0,0,0.08)'").length === 0)
  t('S28 拦截 SVG 属性里的颜色名', rulesOf('<path fill="none" stroke="tomato" />').includes('raw-color'))
  t('S29 拦截 CSS hwb/lab/lch/color 函数', rulesOf('  background: hwb(262 20% 30%);', 'apps/web/src/components/marketing/x.css').includes('raw-color'))
  t('S30 放行 SVG currentColor 与 url 引用', rulesOf('<path fill="currentColor" stroke="url(#red)" />').length === 0)

  const pass = out.filter(([, v]) => v).length
  for (const [name, ok] of out) console.log(`${ok ? '✅' : '❌'} ${name}`)
  console.log(`自检:${pass}/${out.length} 通过`)
  return pass === out.length
}

function formatViolations(violations) {
  for (const v of violations) {
    console.error(`  - ${v.file}:${v.line} [${v.rule}] ${v.label}`)
    console.error(`    ${String(v.code ?? '').slice(0, 180)}`)
  }
}

function scanStaged() {
  let changed = []
  try {
    changed = runGit(['diff', '--cached', '--name-only', '--diff-filter=ACMR'])
      .split('\n')
      .map((s) => s.trim())
      .filter((f) => f && isInScope(f))
  } catch (e) {
    console.error(`❌ 未判定:取不到暂存区(git diff --cached 失败):${e?.message ?? e}`)
    return 2
  }
  if (changed.length === 0) {
    console.log('✅ 官网营销页视觉语言守门通过:本次无营销页改动')
    return 0
  }
  const violations = []
  for (const file of changed) {
    let diff
    try {
      diff = runGit(['diff', '--cached', '--unified=0', '--no-color', '--', file])
    } catch (e) {
      console.error(`❌ 未判定:取不到 ${file} 的暂存区差异:${e?.message ?? e}`)
      return 2
    }
    for (const { line, content } of parseAddedLines(diff)) {
      for (const v of findViolationsInLine(content, file)) {
        violations.push({ file, line, rule: v.rule, label: v.label, code: content.trim() })
      }
    }
  }
  if (violations.length === 0) {
    console.log(`✅ 官网营销页视觉语言守门通过:${changed.length} 个改动文件未新增违规`)
    return 0
  }
  console.error('')
  console.error(`❌ 官网营销页视觉语言守门拦下本次提交:新增 ${violations.length} 处违规`)
  formatViolations(violations)
  console.error('')
  console.error('官网营销页必须沿用项目既有设计语言:只用语义令牌(foreground/card/secondary/muted/line-*/primary)')
  console.error('与品牌黑白 CTA;禁止自创彩色渐变、极光光晕、渐变文字与任意色值。')
  console.error('若属视觉风格方向调整,先按 AGENTS.md §4 向李总说明方案并获明确同意;修改后重试。')
  return 1
}

function scanRange({ root, base, target, only }) {
  const res = checkMarketingRange({ root, base, target, only })
  if (res.error) {
    console.error(`❌ 未判定:${res.error}`)
    return 2
  }
  if (res.ok) {
    console.log(`✅ 官网营销页视觉语言守门通过:${base}..${target} 营销页改动 ${res.scanned} 个文件未新增违规`)
    return 0
  }
  console.error(`❌ 官网营销页视觉语言守门拦下 ${base}..${target}:新增 ${res.violations.length} 处违规`)
  formatViolations(res.violations)
  console.error('处置:把新增的彩色渐变/极光/渐变文字改回语义令牌与品牌黑白语言;风格方向调整须先获李总明确同意。')
  return 1
}

function scanHead(updateBaseline) {
  let files = []
  try {
    files = runGit(['ls-tree', '-r', '--name-only', 'HEAD'])
      .split('\n')
      .map((s) => s.trim())
      .filter((f) => f && isInScope(f))
  } catch (e) {
    console.error(`❌ 未判定:取不到 HEAD 文件清单:${e?.message ?? e}`)
    return 2
  }
  if (files.length === 0) {
    console.error('❌ 未判定:HEAD 面官网营销页枚举到 0 个文件')
    return 2
  }
  const counts = {}
  for (const file of files) {
    let text
    try {
      text = runGit(['show', `HEAD:${file}`])
    } catch (e) {
      console.error(`❌ 未判定:取不到 HEAD:${file}:${e?.message ?? e}`)
      return 2
    }
    const lines = text.split(/\r?\n/)
    let count = 0
    for (const line of lines) if (findViolationsInLine(line, file).length > 0) count += 1
    if (count > 0) counts[file] = count
  }
  const totalViolations = Object.values(counts).reduce((a, b) => a + b, 0)
  if (updateBaseline) {
    const out = {
      version: 1,
      generatedAt: new Date().toISOString().slice(0, 10),
      note: '官网营销页历史彩色装饰存量基线(只减不增);新增/改动行由 check-marketing-visual-language.mjs --staged 直接拦,基线只服务 HEAD 全量扫描。',
      files: Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b))),
    }
    writeFileSync(join(ROOT, BASELINE_REL), JSON.stringify(out, null, 2) + '\n', 'utf8')
    console.log(`✅ 已按 HEAD 重锚 ${BASELINE_REL}:${Object.keys(counts).length} 个存量文件 / ${totalViolations} 行`)
    return 0
  }
  let baseline
  try {
    baseline = JSON.parse(runGit(['show', `HEAD:${BASELINE_REL}`]))
  } catch (e) {
    console.error(`❌ 未判定:取不到 HEAD 面的基线 ${BASELINE_REL}:${e?.message ?? e}`)
    return 2
  }
  const baselineFiles = baseline?.files ?? {}
  const { reds, improved } = compareToBaseline(counts, baselineFiles)
  const baseTotal = Object.values(baselineFiles).reduce((a, b) => a + Number(b || 0), 0)
  if (reds.length === 0) {
    console.log(
      `✅ 官网营销页视觉语言守门通过:HEAD 存量 ${totalViolations}/${baseTotal} 行,未超过基线` +
        (improved.length ? `(存量已下降可缩表:${improved.map((i) => `${i.file} ${i.from}→${i.to}`).join(', ')})` : ''),
    )
    return 0
  }
  console.error(`❌ 官网营销页视觉语言守门:HEAD 面新增/增量 ${reds.length} 个文件超过基线`)
  for (const r of reds) {
    console.error(`  - ${r.file}: 现读 ${r.count} 行,基线允许 ${r.allowed} 行 [${r.kind}]`)
  }
  console.error('处置:把本次新增的彩色渐变/极光/渐变文字改回语义令牌;若存量下降可跑 --update-baseline 缩表。')
  return 1
}

function argValue(argv, flag) {
  const idx = argv.indexOf(flag)
  if (idx < 0 || idx + 1 >= argv.length) return null
  return argv[idx + 1]
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) process.exit(selfTest() ? 0 : 1)
  const rootArg = argValue(argv, '--root')
  if (rootArg) ROOT = resolve(rootArg)
  try {
    runGit(['rev-parse', '--git-dir'])
  } catch {
    console.error('❌ 未判定:当前目录不是 git 仓库')
    process.exit(2)
  }
  if (argv.includes('--rev')) {
    const target = argValue(argv, '--rev')
    if (!target) {
      console.error('❌ --rev 需要目标修订/树对象')
      process.exit(2)
    }
    const base = argValue(argv, '--base') || 'HEAD'
    const only = argValue(argv, '--only') || null
    process.exit(scanRange({ root: ROOT, base, target, only }))
  }
  if (argv.includes('--staged')) process.exit(scanStaged())
  process.exit(scanHead(argv.includes('--update-baseline')))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}
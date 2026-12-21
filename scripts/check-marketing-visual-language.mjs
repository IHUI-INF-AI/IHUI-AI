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
 * 规则(适用范围:官网营销页 `apps/web/src/components/marketing/**` 与 `apps/web/app/(marketing)/**`):
 *   1. 新增/改动的代码行不得使用品牌外 Tailwind 调色板(violet/indigo/fuchsia/blue/emerald/amber…)。
 *   2. 不得写任意色值类(bg-[#xxx] / from-[rgb(...)] / shadow-[0_0_...#...])或字符串硬编码颜色。
 *   3. 不得做渐变文字(bg-clip-text + text-transparent)。
 *   4. 不得用 blur-2xl / blur-3xl 做极光/光晕氛围块。
 *   5. 允许语义令牌(bg-card / text-foreground / bg-secondary / border-line-* / bg-primary 等)
 *      与中性/语义渐变(如 from-card/70 via-transparent to-transparent),不得删已有功能。
 *   6. 已有历史彩色装饰不因本门重写(§0.2:存量只报数),但本次新增/改动行一律判红。
 *      若某天把旧文件改好使存量下降,可运行 --update-baseline 缩表(只减不增)。
 *
 * 视觉方向流程(AGENTS.md §4):「美化/优化」不等于自由创作授权;涉及官网视觉风格方向变更,
 * 必须先向李总说明方案并经明确同意,不得先斩后奏。
 *
 * 用法:
 *   node scripts/check-marketing-visual-language.mjs --staged          # 索引面(提交/land-file 必跑)
 *   node scripts/check-marketing-visual-language.mjs                   # HEAD 面全量对基线(只拦增量)
 *   node scripts/check-marketing-visual-language.mjs --update-baseline # 按 HEAD 现读重锚基线
 *   node scripts/check-marketing-visual-language.mjs --self-test       # 纯函数自检
 *
 * 退出码:0 通过;1 真违规;2 未判定(git 取不到 / 基线缺失 / 枚举为空)。
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SCOPE_PREFIXES = ['apps/web/src/components/marketing/', 'apps/web/app/(marketing)/']
const SCOPE_EXTS = ['.ts', '.tsx', '.js', '.jsx', '.css', '.scss']
const BASELINE_REL = 'scripts/data/marketing-visual-language-baseline.json'

const CHROMATIC_UTILITY_RE =
  /(?:^|[^a-zA-Z0-9-])(?:[a-z0-9-]+:)*(?:bg|text|border|from|via|to|ring|fill|stroke|shadow|outline|decoration|accent|caret|divide|placeholder)-(?:violet|indigo|fuchsia|purple|pink|rose|lime|emerald|teal|cyan|sky|blue|amber|orange|yellow|red|green|slate|gray|zinc|neutral|stone)-(?:50|[1-9]00)(?:\/\d+)?\b/
const ARBITRARY_COLOR_RE =
  /(?:bg|text|border|from|via|to|ring|fill|stroke|shadow|outline|decoration|accent|caret|divide|placeholder)-\[(?:#(?:[0-9a-fA-F]{3,8})|(?:rgb|hsl|oklch|oklab|color-mix)\()/
const ARBITRARY_SHADOW_COLOR_RE = /\bshadow-\[[^\]]*(?:#(?:[0-9a-fA-F]{3,8})\b|rgba?\(|hsla?\(|oklch\()/
const RAW_COLOR_LITERAL_RE =
  /(['"`])(?:#(?:[0-9a-fA-F]{3,8})|rgba?\([^)]*\)|hsla?\([^)]*\)|oklch\([^)]*\))\1/
const GRADIENT_RAW_COLOR_RE =
  /(?:linear|radial|conic)-gradient\([^)]*(?:#(?:[0-9a-fA-F]{3,8})\b|rgba?\(|hsla?\(|oklch\()/
const LARGE_BLUR_RE = /\bblur-(?:2xl|3xl)\b/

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

/** 只拦截渐变里的「彩色」硬编码值;中性墨色 #000/#fff 蒙版放行。 */
function hasChromaticRawColorInGradient(line) {
  if (!GRADIENT_RAW_COLOR_RE.test(line)) return false
  const gradients = String(line).match(/(?:linear|radial|conic)-gradient\([^)]*\)/g) ?? []
  for (const seg of gradients) {
    for (const m of seg.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
      if (!isNeutralHexColor(m[0])) return true
    }
    for (const m of seg.matchAll(/rgba?\(([^)]+)\)/g)) {
      const parts = m[1].split(/[,/]/).map((s) => parseFloat(s.trim())).filter((n) => Number.isFinite(n))
      if (parts.length >= 3 && !(parts[0] === parts[1] && parts[1] === parts[2])) return true
    }
    if (/(?:hsla?|oklch|oklab|color-mix)\(/.test(seg)) return true
  }
  return false
}

const RULES = [
  {
    id: 'chromatic-palette',
    label: '品牌外彩色调色板类(应改用 foreground/card/secondary/muted/success/warning/destructive 等语义令牌)',
    test: (line) => CHROMATIC_UTILITY_RE.test(line),
  },
  {
    id: 'arbitrary-color',
    label: '任意色值类(禁止 bg-[#xxx] / from-[rgb(...)] / 彩色阴影等自创色值)',
    test: (line) => ARBITRARY_COLOR_RE.test(line) || ARBITRARY_SHADOW_COLOR_RE.test(line),
  },
  {
    id: 'raw-color',
    label: '硬编码颜色字面量(禁止在营销页字符串/内联渐变里直接写 #hex 或 rgb()/hsl())',
    test: (line) => RAW_COLOR_LITERAL_RE.test(line) || hasChromaticRawColorInGradient(line),
  },
  {
    id: 'gradient-glow',
    label: '大范围光晕块(禁止 blur-2xl / blur-3xl 极光氛围)',
    test: (line) => LARGE_BLUR_RE.test(line),
  },
  {
    id: 'gradient-text',
    label: '渐变文字(禁止 bg-clip-text + text-transparent)',
    test: (line) => /\bbg-clip-text\b/.test(line) && /\btext-transparent\b/.test(line),
  },
]

/** 纯函数:判断单行是否违反官网营销页视觉语言(注释行不算)。 */
export function findViolationsInLine(line) {
  const trimmed = String(line ?? '').trim()
  if (!trimmed) return []
  if (/^(\/\/|\/\*|\*|\{\/\*)/.test(trimmed)) return []
  return RULES.filter((rule) => rule.test(trimmed)).map((rule) => ({
    rule: rule.id,
    label: rule.label,
  }))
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

function runGit(args) {
  return execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 128 * 1024 * 1024,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function selfTest() {
  const out = []
  const t = (name, cond) => out.push([name, cond === true])
  const rulesOf = (line) => findViolationsInLine(line).map((v) => v.rule)
  t('S1 语义令牌放行', rulesOf('className="bg-card text-foreground border-line-divider"').length === 0)
  t(
    'S2 中性/语义渐变放行',
    rulesOf('className="bg-gradient-to-b from-card/70 via-transparent to-transparent"').length === 0,
  )
  t('S3 拦截彩色渐变卡片', rulesOf("'bg-gradient-to-br from-violet-500/15 via-violet-500/5 to-transparent'").includes('chromatic-palette'))
  t('S4 拦截彩色能力标签', rulesOf("'bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/25'").includes('chromatic-palette'))
  t('S5 拦截渐变文字', rulesOf('className="bg-gradient-to-r from-primary to-violet-600 bg-clip-text text-transparent"').includes('gradient-text'))
  t('S6 拦截任意色值', rulesOf('className="bg-[#7c3aed] text-white"').includes('arbitrary-color'))
  t('S7 拦截彩色阴影', rulesOf('className="shadow-[0_0_40px_rgba(139,92,246,0.3)]"').includes('arbitrary-color'))
  t('S8 拦截极光光晕', rulesOf('className="bg-violet-500/20 blur-3xl"').includes('gradient-glow'))
  t('S9 拦截硬编码颜色', rulesOf("const bg = '#7c3aed'").includes('raw-color'))
  t('S10 拦截内联彩色渐变', rulesOf("style={{ background: 'linear-gradient(90deg, #a855f7, #22d3ee)' }}").includes('raw-color'))
  t('S11 注释行放行', rulesOf('// 禁止 bg-violet-500 这类自创颜色').length === 0)
  t(
    'S12 中性蒙版径向渐变放行',
    rulesOf("maskImage: 'radial-gradient(ellipse 68% 60% at 50% 45%, #000 25%, transparent 100%)'").length === 0,
  )
  t('S13 作用域只认官网营销页', isInScope('apps/web/src/components/marketing/HomeCapabilityAtlas.tsx') && !isInScope('apps/web/src/components/chat/Foo.tsx'))
  const parsed = parseAddedLines('@@ -1,0 +2,2 @@\n+bg-violet-500\n+text-card\n-old\n@@ -9 +10 @@\n+blur-3xl\n')
  t('S14 解析新增行号与内容', parsed.length === 3 && parsed[0].line === 2 && parsed[1].line === 3 && parsed[2].line === 10)
  const cmp = compareToBaseline({ a: 2, b: 0, c: 1 }, { a: 1, b: 0, c: 1 })
  t('S15 基线只拦增量/新增', cmp.reds.length === 1 && cmp.reds[0].file === 'a' && cmp.reds[0].kind === 'baseline-increase')
  const imp = compareToBaseline({ a: 0 }, { a: 3 })
  t('S16 存量下降只报可缩表', imp.reds.length === 0 && imp.improved.length === 1)

  const pass = out.filter(([, v]) => v).length
  for (const [name, ok] of out) console.log(`${ok ? '✅' : '❌'} ${name}`)
  console.log(`自检:${pass}/${out.length} 通过`)
  return pass === out.length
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
      for (const v of findViolationsInLine(content)) {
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
  for (const v of violations) {
    console.error(`  - ${v.file}:${v.line} [${v.rule}] ${v.label}`)
    console.error(`    ${v.code.slice(0, 180)}`)
  }
  console.error('')
  console.error('官网营销页必须沿用项目既有设计语言:只用语义令牌(foreground/card/secondary/muted/line-*/primary)')
  console.error('与品牌黑白 CTA;禁止自创彩色渐变、极光光晕、渐变文字与任意色值。')
  console.error('若属视觉风格方向调整,先按 AGENTS.md §4 向李总说明方案并获明确同意;修改后重试。')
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
    let count = 0
    for (const line of text.split(/\r?\n/)) if (findViolationsInLine(line).length > 0) count += 1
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

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) process.exit(selfTest() ? 0 : 1)
  let inside = false
  try {
    inside = runGit(['rev-parse', '--is-inside-work-tree']).trim() === 'true'
  } catch {
    inside = false
  }
  if (!inside) {
    console.error('❌ 未判定:当前目录不是 git 工作树')
    process.exit(2)
  }
  if (argv.includes('--staged')) process.exit(scanStaged())
  process.exit(scanHead(argv.includes('--update-baseline')))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}
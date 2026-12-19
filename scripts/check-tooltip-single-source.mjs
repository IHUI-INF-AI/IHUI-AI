#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * 守门:全项目提示气泡(Tooltip)单源(只拦新增)
 *
 * 立因(2026-12-19 李总现读):鼠标移入容器区域冒出的提示窗样式不统一 ——
 *   apps/web/src/components/feedback/Tooltip.tsx 与 packages/ui-react/src/components/tooltip.tsx
 *   各写了一套 Radix 实现(内边距 8/4 vs 12/6、进退场动画不同、是否吞点击不同);
 *   另有进度条/拓扑图/页脚手写 role="tooltip" 气泡各写外观,以及 163 处浏览器原生 title。
 * 收口后唯一实现 = packages/ui-react/src/components/tooltip.tsx(全端 tooltip-spec 单源薄壳,
 * 含 `Tooltip` 单行形态 + Radix 原语形态);入口文件只转出;自定位气泡复用 TOOLTIP_SURFACE_CLASS。
 *
 * 判据:
 *   T1 Web 唯一实现:apps/web/src/components/feedback/Tooltip.tsx 必须只做
 *      `export { Tooltip, TooltipProvider } from '@ihui/ui-react/tooltip'`,
 *      不得出现 @radix-ui/react-tooltip / TooltipPrimitive 第二套实现
 *   T2 Web/扩展生产代码不得直连 @radix-ui/react-tooltip(唯一实现只在 packages/ui-react)
 *   T3 手写提示气泡(role="tooltip",canonical 除外)必须复用 TOOLTIP_SURFACE_CLASS,
 *      否则必须写 `tooltip-exempt: <原因>` 豁免(仅允许非文字气泡等特例)
 *   T4 禁止在 apps/web、packages/ui-react、apps/extension 新增第二个 *tooltip* 组件文件
 *   T5 禁止在非唯一实现文件内再声明名为 Tooltip 的本地组件(典型:为绕开统一实现
 *      手写 function Tooltip(...) 的悬浮气泡;一律改用 @ihui/ui-react/tooltip)
 *   T6 Recharts 的 Tooltip 必须经唯一薄壳 apps/web/src/components/charts/ChartTip.tsx
 *      (直接 import { Tooltip } from 'recharts' 会落成 Recharts 默认皮肤,与全站不一致)
 *   T7 ECharts 实例必须经唯一包装 apps/web/src/components/charts/EChart.tsx
 *      (绕开它会丢掉统一提示皮肤;禁止直接 import 'echarts-for-react')
 *   T8 禁止在 JSX 中写 SVG 原生 <title>(浏览器原生提示,样式不统一;改用统一 <Tooltip>)
 *   T9 手写 role="tooltip" 气泡必须复用统一动效常量(TOOLTIP_MOTION_CLASS /
 *      TOOLTIP_HOVER_MOTION_CLASS),或经 PortalPanel(role="tooltip") 统一补动效
 *   T10 直接使用 <TooltipContent className="..."> 只允许调宽度/换行/对齐,禁止覆盖
 *      统一外观与排版(leading/text 字号/font/bg/border/rounded/shadow/padding 等),
 *      防止局部 className 把全站提示气泡改回另一套样式
 * 原生 HTML title 提示窗由 scripts/check-native-title-tooltip.mjs 另门看管。
 *
 * 取材纪律:--staged 判索引面(pre-commit)、默认判 HEAD、--worktree 仅本地人工自检。
 * 用法:
 *   node scripts/check-tooltip-single-source.mjs [--staged|--worktree|--report|--self-test]
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const ROOT = process.cwd()
const STAGED = process.argv.includes('--staged')
const WORKTREE = process.argv.includes('--worktree')
const REPORT = process.argv.includes('--report')
const SELF_TEST = process.argv.includes('--self-test')

const SHIM = 'apps/web/src/components/feedback/Tooltip.tsx'
const CANONICAL = 'packages/ui-react/src/components/tooltip.tsx'
const ALLOWED_IMPL = new Set([SHIM, CANONICAL])
const SCAN_ROOTS = ['apps/web', 'packages/ui-react/src', 'apps/extension']
const CODE_RE = /\.(tsx?|jsx?)$/
const TOOLTIP_FILE_RE = /tooltip/i
const RADIX_IMPORT_RE =
  /from\s+['"]@radix-ui\/react-tooltip['"]|require\(\s*['"]@radix-ui\/react-tooltip['"]\s*\)/
const ROLE_TOOLTIP_RE = /role\s*=\s*["']tooltip["']/
const SURFACE_RE = /\bTOOLTIP_SURFACE_CLASS\b/
const TOOLTIP_MOTION_RE = /\bTOOLTIP_(?:HOVER_)?MOTION_CLASS\b/
const PORTAL_TOOLTIP_RE = /<PortalPanel[\s\S]*?role\s*=\s*["']tooltip["']/
const EXEMPT_RE = /tooltip-exempt:\s*\S+/
const SHIM_RE = /export\s*\{[^}]*\bTooltip\b[^}]*\}\s*from\s*['"]@ihui\/ui-react\/tooltip['"]/
const INLINE_TOOLTIP_DECL_RE = /\b(?:function|const|let|var)\s+Tooltip\b/
const CHART_TIP = 'apps/web/src/components/charts/ChartTip.tsx'
const ECHART_WRAPPER = 'apps/web/src/components/charts/EChart.tsx'
const RECHARTS_TOOLTIP_IMPORT_RE = /import\s*\{[^}]*\bTooltip\b[^}]*\}\s*from\s*['"]recharts['"]/
const ECHARTS_REACT_IMPORT_RE =
  /from\s*['"]echarts-for-react['"]|require\(\s*['"]echarts-for-react['"]\s*\)|import\(\s*['"]echarts-for-react['"]\s*\)/
const NATIVE_SVG_TITLE_RE = /^<title(?:\s|>)/
const TOOLTIP_CONTENT_TAG_RE = /<TooltipContent\b[^>]*>/g
const TOOLTIP_CONTENT_CLASS_RE = /\bclassName\s*=\s*(?:"([^"]*)"|'([^']*)')/
const TOOLTIP_CLASS_OVERRIDE_RE =
  /^(?:leading-|tracking-|font-|text-(?:xs|sm|base|lg|xl|[2-9]xl|label|title|body|caption|micro|\[)|bg-|border(?:-|$)|rounded(?:-|$)|shadow(?:-|$)|ring(?:-|$)|outline(?:-|$)|opacity-|p[xytblr]?-|m[xytblr]?-|gap-|animate-|duration-|ease-|transition|backdrop-|blur(?:-|$))/

function git(args) {
  return execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
  })
}

function isTestPath(p) {
  return (
    p.includes('/tests/') ||
    p.includes('/__tests__/') ||
    /\.(test|spec)\.(tsx?|jsx?)$/.test(p) ||
    /\.(md|json|css|mjs|cjs)$/.test(p)
  )
}

function isConfigPath(p) {
  return /(next|vitest|tailwind|playwright|eslint)\.config\./.test(p)
}

function isCandidate(p) {
  return (
    SCAN_ROOTS.some((root) => p.startsWith(`${root}/`)) &&
    CODE_RE.test(p) &&
    !isTestPath(p) &&
    !isConfigPath(p)
  )
}

/** 去掉整行注释(判据只看真实代码;行尾注释与字符串里的字样不参与 T2/T3 误判) */
function stripLineComments(src) {
  return src
    .split(/\r?\n/)
    .filter((line) => {
      const t = line.trim()
      return !(t.startsWith('//') || t.startsWith('/*') || t.startsWith('*'))
    })
    .join('\n')
}

// ─── 纯判据(自检复用同一把尺子)────────────────────────────────
function shimProblems(src) {
  const code = stripLineComments(src)
  const out = []
  if (code.includes('@radix-ui/react-tooltip') || code.includes('TooltipPrimitive')) {
    out.push('重新出现了第二套 Radix 实现(应只做 @ihui/ui-react/tooltip 转出)')
  }
  if (!SHIM_RE.test(code)) {
    out.push("缺少 `export { Tooltip, TooltipProvider } from '@ihui/ui-react/tooltip'` 统一转出")
  }
  return out
}

function directRadixProblems(src) {
  return RADIX_IMPORT_RE.test(stripLineComments(src))
    ? [
        'Web/扩展生产代码直连 @radix-ui/react-tooltip(必须从 @ihui/ui-react/tooltip 或 @/components/feedback 走唯一实现)',
      ]
    : []
}

function handwrittenProblems(src, file) {
  if (file === CANONICAL || file === SHIM) return []
  const code = stripLineComments(src)
  if (!ROLE_TOOLTIP_RE.test(code)) return []
  if (SURFACE_RE.test(code) || EXEMPT_RE.test(src)) return []
  return [
    '手写提示气泡未复用统一外观:改用 <Tooltip> 或复用 TOOLTIP_SURFACE_CLASS(@ihui/ui-react/tooltip);确属特例写 tooltip-exempt: <原因>',
  ]
}

function handwrittenMotionProblems(src, file) {
  if (file === CANONICAL || file === SHIM) return []
  const code = stripLineComments(src)
  if (!ROLE_TOOLTIP_RE.test(code)) return []
  if (TOOLTIP_MOTION_RE.test(code) || PORTAL_TOOLTIP_RE.test(code)) return []
  return [
    '手写提示气泡缺少统一动效:复用 TOOLTIP_MOTION_CLASS / TOOLTIP_HOVER_MOTION_CLASS,或经 PortalPanel(role="tooltip") 渲染',
  ]
}

function inlineTooltipProblems(src, file) {
  if (file === CANONICAL || file === SHIM) return []
  if (!INLINE_TOOLTIP_DECL_RE.test(stripLineComments(src))) return []
  return [
    '声明了本地 Tooltip 组件(绕开全站唯一实现):删除本地组件,改用 @ihui/ui-react/tooltip 或 @/components/feedback 的 Tooltip',
  ]
}

function rechartsTooltipProblems(src, file) {
  if (file === CHART_TIP) return []
  return RECHARTS_TOOLTIP_IMPORT_RE.test(stripLineComments(src))
    ? [
        '直接从 recharts 导入 Tooltip(默认皮肤不进统一规范):改用 apps/web/src/components/charts/ChartTip.tsx',
      ]
    : []
}

function echartsReactProblems(src, file) {
  if (file === ECHART_WRAPPER) return []
  return ECHARTS_REACT_IMPORT_RE.test(stripLineComments(src))
    ? [
        '绕过统一 EChart 包装直接引入 echarts-for-react(会丢失统一提示气泡皮肤):改用 @/components/charts/EChart',
      ]
    : []
}

function nativeSvgTitleProblems(src, file = 'x.tsx') {
  // 只在 JSX 文件里判:route.ts 等字符串里拼的 XML/HTML 文档标题不是 hover 提示
  if (!/\.(tsx|jsx)$/.test(file)) return []
  const hits = []
  const lines = src.split(/\r?\n/)
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim()
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*'))
      continue
    if (trimmed.includes('${')) continue // 模板字符串里的 HTML 文档标题(打印模板等),不是 JSX hover 提示
    if (NATIVE_SVG_TITLE_RE.test(trimmed)) {
      hits.push('JSX 中使用了 SVG 原生 <title>(浏览器原生提示):改用统一 <Tooltip> 包裹 SVG 图形')
    }
  }
  return hits
}

function tooltipContentOverrideProblems(src) {
  const code = stripLineComments(src)
  const hits = []
  for (const match of code.matchAll(TOOLTIP_CONTENT_TAG_RE)) {
    const tag = match[0]
    const classMatch = tag.match(TOOLTIP_CONTENT_CLASS_RE)
    if (!classMatch) continue
    const raw = classMatch[1] ?? classMatch[2] ?? ''
    const forbidden = raw
      .split(/\s+/)
      .filter((token) => token && TOOLTIP_CLASS_OVERRIDE_RE.test(token))
    if (forbidden.length > 0) {
      hits.push(
        `TooltipContent 的 className 覆盖了统一外观/排版(${forbidden.join(' ')}):只允许调宽度、换行与对齐,样式一律由 TOOLTIP_SURFACE_CLASS 决定`,
      )
    }
  }
  return hits
}

// ─── 自检 ─────────────────────────────────────────────────────
function selfTest() {
  const cases = [
    [
      'T1 正例:纯转出',
      shimProblems("export { Tooltip, TooltipProvider } from '@ihui/ui-react/tooltip'").length ===
        0,
    ],
    [
      'T1 反例:偷偷带回 Radix 实现',
      shimProblems(
        "import * as TooltipPrimitive from '@radix-ui/react-tooltip'\nexport { Tooltip, TooltipProvider } from '@ihui/ui-react/tooltip'",
      ).length > 0,
    ],
    [
      'T2 反例:直连 Radix',
      directRadixProblems("import * as T from '@radix-ui/react-tooltip'").length > 0,
    ],
    [
      'T3 正例:复用统一表面',
      handwrittenProblems(
        '<div role="tooltip" className={TOOLTIP_SURFACE_CLASS} />',
        'apps/web/x.tsx',
      ).length === 0,
    ],
    [
      'T3 正例:特例豁免',
      handwrittenProblems('<div role="tooltip" /> // tooltip-exempt: 图片卡预览', 'apps/web/x.tsx')
        .length === 0,
    ],
    [
      'T3 反例:另写一套外观',
      handwrittenProblems(
        '<div role="tooltip" className="rounded-xl bg-popover" />',
        'apps/web/x.tsx',
      ).length > 0,
    ],
    [
      'T5 反例:本地自建 Tooltip 组件',
      inlineTooltipProblems(
        'function Tooltip({ label }: { label: string }) { return <div>{label}</div> }',
        'apps/web/x.tsx',
      ).length > 0,
    ],
    [
      'T5 正例:普通提示内容组件不叫 Tooltip',
      inlineTooltipProblems(
        'function ShortcutHint({ label }: { label: string }) { return <span>{label}</span> }',
        'apps/web/x.tsx',
      ).length === 0,
    ],
    [
      'T6 反例:直接从 recharts 导入 Tooltip',
      rechartsTooltipProblems("import { BarChart, Tooltip } from 'recharts'", 'apps/web/x.tsx')
        .length > 0,
    ],
    [
      'T6 正例:统一薄壳 ChartTip 内部可导入',
      rechartsTooltipProblems("import { Tooltip as RechartsTooltip } from 'recharts'", CHART_TIP)
        .length === 0,
    ],
    [
      'T7 反例:绕过 EChart 直接引入 echarts-for-react',
      echartsReactProblems(
        "const ReactECharts = dynamic(() => import('echarts-for-react'))",
        'apps/web/x.tsx',
      ).length > 0,
    ],
    [
      'T7 正例:统一包装 EChart 内部可导入',
      echartsReactProblems(
        "const ReactECharts = dynamic(() => import('echarts-for-react'))",
        ECHART_WRAPPER,
      ).length === 0,
    ],
    [
      'T8 反例:JSX 中 SVG 原生 <title>',
      nativeSvgTitleProblems('  <title>{label}</title>', 'apps/web/x.tsx').length > 0,
    ],
    [
      'T8 正例:打印模板字符串里的 HTML title 不算',
      nativeSvgTitleProblems('  <title>${escapeHtml(cert.name)}</title>', 'apps/web/x.tsx')
        .length === 0,
    ],
    [
      'T9 正例:手写 tooltip 复用统一动效常量',
      handwrittenMotionProblems(
        '<div role="tooltip" className={TOOLTIP_MOTION_CLASS} />',
        'apps/web/x.tsx',
      ).length === 0,
    ],
    [
      'T9 正例:PortalPanel 统一补动效',
      handwrittenMotionProblems(
        '<PortalPanel open role="tooltip" className={TOOLTIP_SURFACE_CLASS} />',
        'apps/web/x.tsx',
      ).length === 0,
    ],
    [
      'T9 反例:手写 tooltip 只有表面没有动效',
      handwrittenMotionProblems(
        '<div role="tooltip" className={TOOLTIP_SURFACE_CLASS} />',
        'apps/web/x.tsx',
      ).length > 0,
    ],
    [
      'T10 正例:TooltipContent 只调宽度/对齐/换行',
      tooltipContentOverrideProblems(
        '<TooltipContent side="bottom" className="max-w-xs text-left break-words">说明</TooltipContent>',
      ).length === 0,
    ],
    [
      'T10 反例:TooltipContent 覆盖行高',
      tooltipContentOverrideProblems(
        '<TooltipContent className="max-w-xs text-left leading-relaxed">说明</TooltipContent>',
      ).length > 0,
    ],
    [
      'T10 反例:TooltipContent 覆盖底色与圆角',
      tooltipContentOverrideProblems(
        '<TooltipContent className="bg-card rounded-xl">说明</TooltipContent>',
      ).length > 0,
    ],
  ]
  let failed = 0
  for (const [name, ok] of cases) {
    console.log(`  ${ok ? '✓' : '✗'} ${name}`)
    if (!ok) failed += 1
  }
  console.log(`[tooltip-single-source --self-test] ${cases.length - failed}/${cases.length} 通过`)
  process.exit(failed ? 1 : 0)
}

if (SELF_TEST) selfTest()

// ─── 取材 ─────────────────────────────────────────────────────
const violations = []
function add(rule, file, detail) {
  violations.push({ rule, file, detail })
}

function readFromFace(file) {
  try {
    if (WORKTREE) return readFileSync(`${ROOT}/${file}`, 'utf8')
    if (STAGED) return git(['show', `:${file}`])
    return git(['show', `HEAD:${file}`])
  } catch {
    return null
  }
}

function listStagedFiles() {
  return git(['diff', '--cached', '--name-only', '--diff-filter=ACM'])
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
}

function listCandidateFiles() {
  if (STAGED) return listStagedFiles().filter(isCandidate)
  if (WORKTREE) {
    return git(['ls-files', ...SCAN_ROOTS])
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((p) => p && isCandidate(p))
  }
  // HEAD 面:先用 git grep 窄化候选,只对命中文件 git show,避免 1 万+ 文件逐个起进程
  let grepOut = ''
  try {
    grepOut = git([
      'grep',
      '-l',
      '-E',
      'role[[:space:]]*=[[:space:]]*["\x27]tooltip["\x27]|@radix-ui/react-tooltip|TOOLTIP_SURFACE_CLASS|tooltip-exempt:|(function|const|let|var)[[:space:]]+Tooltip|TooltipContent|from[[:space:]]*[{][^}]*recharts|echarts-for-react',
      'HEAD',
      '--',
      ...SCAN_ROOTS,
    ])
  } catch {
    grepOut = '' // 无命中时 git grep 退出码 1
  }
  const fromGrep = grepOut
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^HEAD:/, ''))
    .filter((p) => p && isCandidate(p))
  return Array.from(new Set([...fromGrep, SHIM, CANONICAL])).filter(isCandidate)
}

const files = listCandidateFiles()

// T1:Web 端唯一转出口
if (!STAGED || listStagedFiles().includes(SHIM)) {
  const src = readFromFace(SHIM)
  if (src === null) add('T1', SHIM, '缺少 Web 端 Tooltip 统一转出口文件')
  else for (const detail of shimProblems(src)) add('T1', SHIM, detail)
}

// T4:第二个 *tooltip* 实现文件(判全量时看全仓文件表,staged 只看本次暂存)
const tooltipFiles = STAGED
  ? listStagedFiles()
  : WORKTREE
    ? git(['ls-files', ...SCAN_ROOTS])
        .split(/\r?\n/)
        .map((s) => s.trim())
    : git(['ls-tree', '-r', '--name-only', 'HEAD', '--', ...SCAN_ROOTS])
        .split(/\r?\n/)
        .map((s) => s.trim())
for (const file of tooltipFiles) {
  if (!isCandidate(file)) continue
  const base = file.split('/').pop() ?? ''
  if (TOOLTIP_FILE_RE.test(base) && !ALLOWED_IMPL.has(file)) {
    add(
      'T4',
      file,
      '新增了第二个 Tooltip 实现文件(唯一实现 = packages/ui-react/src/components/tooltip.tsx)',
    )
  }
}

// T2 / T3
for (const file of files) {
  if (!isCandidate(file)) continue
  const src = readFromFace(file)
  if (src === null) continue
  // 唯一实现 packages/ui-react/src/components/tooltip.tsx 是唯一允许直连 Radix 的文件
  if (file !== CANONICAL) {
    for (const detail of directRadixProblems(src)) add('T2', file, detail)
  }
  for (const detail of handwrittenProblems(src, file)) add('T3', file, detail)
  for (const detail of inlineTooltipProblems(src, file)) add('T5', file, detail)
  for (const detail of rechartsTooltipProblems(src, file)) add('T6', file, detail)
  for (const detail of echartsReactProblems(src, file)) add('T7', file, detail)
  for (const detail of nativeSvgTitleProblems(src, file)) add('T8', file, detail)
  for (const detail of handwrittenMotionProblems(src, file)) add('T9', file, detail)
  for (const detail of tooltipContentOverrideProblems(src)) add('T10', file, detail)
}

// ─── 报告 ─────────────────────────────────────────────────────
const faceName = STAGED ? '索引面(--staged)' : WORKTREE ? '工作区(--worktree)' : 'HEAD 面'
console.log(
  `[tooltip-single-source] 提示气泡单源守门 · 取材=${faceName} · 候选文件=${files.length}`,
)
if (violations.length === 0) {
  console.log('✅ 未发现新增违规:提示气泡唯一实现与统一外观约束通过')
  process.exit(0)
}
console.error(`❌ 发现 ${violations.length} 处提示气泡单源违规:`)
for (const v of violations) {
  console.error(`  [${v.rule}] ${v.file}\n    ${v.detail}`)
}
if (REPORT) process.exit(0)
console.error(
  '修复出口:T1/T4/T5 改回 packages/ui-react/src/components/tooltip.tsx 唯一实现;T2 改从 @ihui/ui-react/tooltip 或 @/components/feedback 导入;T3 复用 TOOLTIP_SURFACE_CLASS 或写 tooltip-exempt: <原因>;T6 改用 ChartTip;T7 改用 EChart;T8 改用统一 <Tooltip> 包裹 SVG 图形;T9 复用 TOOLTIP_MOTION_CLASS / TOOLTIP_HOVER_MOTION_CLASS 或改走 PortalPanel;T10 删除 TooltipContent 上覆盖外观/排版的 className,只保留宽度、换行与对齐',
)
process.exit(1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

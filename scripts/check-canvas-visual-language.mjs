#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * check-canvas-visual-language.mjs — 无限画布视觉语言守门
 *
 * 立因(2026-12-29 李总定规): 无限画布视觉重做中, AI 面板总览预览占位把紫色示意块
 * 换成 bg-foreground / text-foreground / bg-muted-foreground 的全黑填充, 节点卡片里
 * 出现刺眼黑横条、黑实心圆和黑块; 同时画布组件仍散落 Tailwind 彩色名调色板(如
 * bg-sky-500 / text-amber-600), 绕开全局语义 token。李总当场否决:
 * 「他妈的都有全局 token 为啥还要自己瞎搞? 没规范吗? 没记忆吗?」
 *
 * 统一规范(docs/UI_GUIDELINES.md §14.1):
 *   - foreground / primary 只用于正文、主图标、主按钮、选中/聚焦态;
 *   - 禁止把 foreground / primary 当装饰占位的大面积填充或粗描边;
 *   - 总览占位/骨架图一律用中性灰弱对比语义令牌: bg-muted / bg-muted-soft /
 *     bg-muted-foreground/15~55 / text-muted-foreground/... / border-line-divider;
 *   - 所有 Web 画布组件禁止 Tailwind 彩色名调色板, 改用全局语义 token 或全局 CSS 变量;
 *   - RN 画布预览的 toneHex 必须传中性文字令牌 tk.text.tertiary, 不得传 tk.text.primary;
 *   - 预览占位文件禁止 Tailwind 彩色名调色板、任意色值类、硬编码 #hex / rgb()/hsl()。
 *
 * 适用文件:
 *   - apps/web/src/components/canvas/ 下全部生产 .ts/.tsx(排除 __tests__、*.test.*、
 *     以及自身就是多色插画资产的 canvas-ai-cursor.tsx)
 *   - apps/mobile-rn/src/components/canvas/CanvasNodePreview.tsx
 *   - apps/mobile-rn/src/components/canvas/CanvasNodeCard.tsx (只检 toneHex 传参)
 *
 * 用法:
 *   node scripts/check-canvas-visual-language.mjs --staged   # 索引面(提交钩子必跑)
 *   node scripts/check-canvas-visual-language.mjs --all      # 工作树画布文件全检
 *   node scripts/check-canvas-visual-language.mjs --self-test # 纯函数自检
 *
 * 退出码: 0 通过; 1 真违规; 2 未判定(git 取不到内容)。
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const DEFAULT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const WEB_CANVAS_DIR = 'apps/web/src/components/canvas'
const WEB_CURSOR = `${WEB_CANVAS_DIR}/canvas-ai-cursor.tsx`
const WEB_PREVIEW = `${WEB_CANVAS_DIR}/canvas-ai-panel-preview.tsx`
const RN_PREVIEW = 'apps/mobile-rn/src/components/canvas/CanvasNodePreview.tsx'
const RN_CARD = 'apps/mobile-rn/src/components/canvas/CanvasNodeCard.tsx'
const PREVIEW_FILES = new Set([WEB_PREVIEW, RN_PREVIEW])
const SCOPED_FILES = new Set([WEB_PREVIEW, RN_PREVIEW, RN_CARD])

const CHROMATIC_PALETTE = [
  'violet',
  'indigo',
  'fuchsia',
  'purple',
  'pink',
  'rose',
  'lime',
  'emerald',
  'teal',
  'cyan',
  'sky',
  'blue',
  'amber',
  'orange',
  'yellow',
  'red',
  'green',
  'slate',
  'gray',
  'zinc',
  'neutral',
  'stone',
]
const CHROMATIC_CLASS_RE = new RegExp(
  `(?:^|[^a-zA-Z0-9-])(?:[a-z0-9-]+:)*(?:bg|text|border(?:-[trblxyse])?|from|via|to|ring(?:-offset)?|fill|stroke|shadow|outline)-(${CHROMATIC_PALETTE.join('|')})(?:-(?:50|[1-9]00|950))?(?:\\/\\d+)?\\b`,
)
const RAW_COLOR_RE = /(?:#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|hwb|lab|lch)\s*\()/i
// 预览占位禁止把前景色/主色当装饰填充; 低透明度也不放行, 统一用 muted 灰阶。
const FOREGROUND_FILL_RE = /\b(?:bg|text|fill|stroke|border|ring)-(?:foreground|primary)\b/
const FULL_MUTED_FOREGROUND_RE = /\b(?:bg|text)-muted-foreground(?![/\w-])/
const RN_PRIMARY_TONE_RE = /toneHex=\{\s*tk\.text\.(?:primary|secondary)\b/

function isCommentLine(line) {
  const t = String(line ?? '').trim()
  return !t || t.startsWith('//') || t.startsWith('/*') || t.startsWith('*') || t.startsWith('<!--')
}

/**
 * 是否属于需要接受画布视觉规则约束的 Web 画布生产组件。
 * 排除测试、多色 AI 光标插画资产和无关文件。
 * @param {string} file 仓库相对路径(posix 斜杠)
 */
export function isWebCanvasUiFile(file) {
  const normalized = String(file ?? '').replace(/\\/g, '/')
  if (!normalized.startsWith(`${WEB_CANVAS_DIR}/`)) return false
  if (normalized === WEB_CURSOR) return false
  if (!/\.(ts|tsx)$/.test(normalized)) return false
  if (normalized.includes('/__tests__/') || /\.test\.(ts|tsx)$/.test(normalized)) return false
  return true
}

function isScopedFile(file) {
  return SCOPED_FILES.has(file) || isWebCanvasUiFile(file)
}

/**
 * 画布生产组件禁止自造彩色色值;中性灰 rgba(如遮罩)允许保留。
 * @param {string} line
 */
export function hasDisallowedRawColor(line) {
  if (/#[0-9a-fA-F]{3,8}\b/.test(line)) return true
  if (/\b(?:hsla?|oklch|oklab|hwb|lab|lch)\s*\(/i.test(line)) return true
  const rgbRe = /\brgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/gi
  let match = rgbRe.exec(line)
  while (match) {
    if (!(match[1] === match[2] && match[2] === match[3])) return true
    match = rgbRe.exec(line)
  }
  return false
}

/**
 * 纯函数: 判断单行是否违反无限画布视觉语言。
 * @param {string} line
 * @param {string} file 仓库相对路径
 * @returns {{id:string,label:string}[]}
 */
export function findViolationsInLine(line, file = '') {
  if (isCommentLine(line) || !isScopedFile(file)) return []
  const violations = []

  if (PREVIEW_FILES.has(file)) {
    if (FOREGROUND_FILL_RE.test(line)) {
      violations.push({
        id: 'decorative-foreground-fill',
        label:
          '预览占位禁止用 foreground/primary 纯黑填充或描边,请改用 muted/muted-foreground 低对比灰阶',
      })
    }
    if (FULL_MUTED_FOREGROUND_RE.test(line)) {
      violations.push({
        id: 'full-muted-foreground',
        label:
          '预览占位禁止全浓度 muted-foreground,请带 /15~/55 透明度或改用 bg-muted / line-divider',
      })
    }
    if (CHROMATIC_CLASS_RE.test(line)) {
      violations.push({
        id: 'chromatic-palette',
        label: '预览占位禁止使用彩色名调色板,请改用全局语义灰阶令牌',
      })
    }
    if (RAW_COLOR_RE.test(line)) {
      violations.push({
        id: 'raw-color',
        label: '预览占位禁止硬编码 #hex / rgb() / hsl() 颜色,请改用语义令牌',
      })
    }
  } else if (isWebCanvasUiFile(file)) {
    if (CHROMATIC_CLASS_RE.test(line)) {
      violations.push({
        id: 'canvas-chromatic-palette',
        label:
          '画布组件禁止使用 Tailwind 彩色名调色板,请改用全局语义令牌(如 text-warning-text / bg-info)或全局 CSS 变量',
      })
    }
    if (hasDisallowedRawColor(line)) {
      violations.push({
        id: 'canvas-raw-color',
        label:
          '画布组件禁止硬编码彩色 #hex / rgb() / hsl(),请改用全局语义令牌或全局 CSS 变量(中性灰 rgba 遮罩除外)',
      })
    }
  }

  if (file === RN_CARD && RN_PRIMARY_TONE_RE.test(line)) {
    violations.push({
      id: 'rn-preview-tone',
      label:
        'RN 画布预览 toneHex 禁止传 tk.text.primary/secondary 纯黑前景色,请传 tk.text.tertiary',
    })
  }

  return violations
}

function checkContent(content, file) {
  const hits = []
  const lines = String(content).split(/\r?\n/)
  lines.forEach((line, index) => {
    for (const v of findViolationsInLine(line, file)) {
      hits.push({ file, line: index + 1, ...v, text: line.trim().slice(0, 200) })
    }
  })
  return hits
}

function collectWebCanvasFiles(root) {
  const base = join(root, WEB_CANVAS_DIR)
  if (!existsSync(base)) return []
  const out = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        if (entry.name === '__tests__') continue
        walk(full)
        continue
      }
      if (!entry.isFile() || !statSync(full).isFile()) continue
      const rel = relative(root, full).replace(/\\/g, '/')
      if (isWebCanvasUiFile(rel)) out.push(rel)
    }
  }
  walk(base)
  return out
}

function runSelfTest() {
  const nodeCard = `${WEB_CANVAS_DIR}/canvas-node-card.tsx`
  const toolbar = `${WEB_CANVAS_DIR}/canvas-toolbar.tsx`
  const cases = [
    [WEB_PREVIEW, '<span className="h-1.5 bg-foreground" />', ['decorative-foreground-fill']],
    [WEB_PREVIEW, '<span className="h-1.5 text-foreground/20" />', ['decorative-foreground-fill']],
    [WEB_PREVIEW, '<span className="bg-primary" />', ['decorative-foreground-fill']],
    [WEB_PREVIEW, '<span className="h-1.5 bg-muted-foreground" />', ['full-muted-foreground']],
    [WEB_PREVIEW, '<span className="h-1.5 bg-muted-foreground/35" />', []],
    [WEB_PREVIEW, '<span className="h-1.5 bg-muted" />', []],
    [WEB_PREVIEW, '<div className="bg-violet-500/15" />', ['chromatic-palette']],
    [WEB_PREVIEW, '<span style={{ color: "#7c3aed" }} />', ['raw-color']],
    [WEB_PREVIEW, '// bg-foreground 注释不算', []],
    [RN_PREVIEW, '<View style={{ backgroundColor: toneHex }} />', []],
    [
      RN_CARD,
      '<CanvasNodePreview type={node.type} toneHex={tk.text.primary} tk={tk} />',
      ['rn-preview-tone'],
    ],
    [RN_CARD, '<CanvasNodePreview type={node.type} toneHex={tk.text.tertiary} tk={tk} />', []],
    [RN_CARD, 'backgroundColor: isAiPanel ? tk.text.primary : tk.surface.muted', []],
    [nodeCard, '<span className="bg-foreground" />', []],
    [nodeCard, '<span className="bg-sky-500" />', ['canvas-chromatic-palette']],
    [toolbar, "tone: 'text-amber-600 dark:text-amber-400'", ['canvas-chromatic-palette']],
    [nodeCard, '<span className="bg-info text-warning-text" />', []],
    [nodeCard, '<div style={{ color: "#7c3aed" }} />', ['canvas-raw-color']],
    [
      `${WEB_CANVAS_DIR}/infinite-canvas-workbench.tsx`,
      '<ReactFlow maskColor="rgba(127,127,127,0.14)" />',
      [],
    ],
    [
      `${WEB_CANVAS_DIR}/infinite-canvas-workbench.tsx`,
      '<div style={{ background: "rgba(124,58,237,0.2)" }} />',
      ['canvas-raw-color'],
    ],
    [WEB_CURSOR, '<stop stopColor="#38bdf8" />', []],
    [`${WEB_CANVAS_DIR}/__tests__/canvas-node-card.test.tsx`, '<div className="bg-sky-500" />', []],
  ]
  let failed = 0
  for (const [file, line, expected] of cases) {
    const actual = findViolationsInLine(line, file).map((v) => v.id)
    const ok = JSON.stringify(actual) === JSON.stringify(expected)
    if (!ok) {
      failed += 1
      console.error(
        `FAIL ${file} :: ${line}\n  期望 ${JSON.stringify(expected)} 实际 ${JSON.stringify(actual)}`,
      )
    }
  }
  if (failed) {
    console.error(`canvas-visual-language self-test 失败 ${failed}/${cases.length}`)
    return 1
  }
  console.log(`canvas-visual-language self-test 通过 ${cases.length}/${cases.length}`)
  return 0
}

function readFileFromIndex(root, file) {
  return execFileSync('git', ['show', `:${file}`], {
    cwd: root,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 8 * 1024 * 1024,
  })
}

function main(argv) {
  if (argv.includes('--self-test')) return runSelfTest()
  const rootArg = argv.find((arg) => arg.startsWith('--root='))
  const root = resolve(rootArg ? rootArg.slice('--root='.length) : process.cwd() || DEFAULT_ROOT)

  const staged = argv.includes('--staged') || !argv.includes('--all')
  let files = []
  let getContent
  try {
    if (staged) {
      const changed = execFileSync(
        'git',
        ['diff', '--cached', '--name-only', '--diff-filter=ACMR'],
        {
          cwd: root,
          encoding: 'utf8',
          windowsHide: true,
        },
      )
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .filter(isScopedFile)
      files = changed
      getContent = (file) => readFileFromIndex(root, file)
    } else {
      files = [...new Set([...SCOPED_FILES, ...collectWebCanvasFiles(root)])]
      getContent = (file) => readFileSync(join(root, file), 'utf8')
    }
  } catch (error) {
    console.error(`canvas-visual-language 未判定: 无法读取待检查内容 (${error?.message ?? error})`)
    return 2
  }

  if (!files.length) return 0

  const allHits = []
  for (const file of files) {
    let content
    try {
      content = getContent(file)
    } catch (error) {
      console.error(`canvas-visual-language 未判定: 无法读取 ${file} (${error?.message ?? error})`)
      return 2
    }
    allHits.push(...checkContent(content, file))
  }

  if (allHits.length) {
    console.error(`❌ 无限画布视觉语言违规 ${allHits.length} 处:`)
    for (const hit of allHits) {
      console.error(`  ${hit.file}:${hit.line} [${hit.id}] ${hit.label}`)
      console.error(`     ${hit.text}`)
    }
    console.error(
      '规范: docs/UI_GUIDELINES.md §14.1; foreground/primary 只用于正文/图标/交互态,所有画布组件一律使用全局语义 token 或全局 CSS 变量。',
    )
    return 1
  }
  return 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)))
}

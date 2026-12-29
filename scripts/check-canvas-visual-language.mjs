#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * check-canvas-visual-language.mjs — 无限画布 / AI 面板总览预览视觉语言守门
 *
 * 立因(2026-12-29 李总定规): 无限画布视觉重做中, AI 面板总览预览占位把紫色示意块
 * 统一换成 bg-foreground / text-foreground / bg-muted-foreground 的全黑填充,
 * 节点卡片内出现刺眼黑横条、黑实心圆和黑块, 被李总当场否决:
 * 「他妈的都有全局 token 为啥还要自己瞎搞? 没规范吗? 没记忆吗?」
 *
 * 统一规范(docs/UI_GUIDELINES.md §14.1):
 *   - foreground / primary 只用于正文、主图标、主按钮、选中/聚焦态;
 *   - 禁止把 foreground / primary 当装饰占位的大面积填充或粗描边;
 *   - 总览占位/骨架图一律用中性灰弱对比语义令牌: bg-muted / bg-muted-soft /
 *     bg-muted-foreground/15~55 / text-muted-foreground/... / border-line-divider;
 *   - RN 画布预览的 toneHex 必须传中性文字令牌 tk.text.tertiary, 不得传 tk.text.primary;
 *   - 预览占位文件禁止 Tailwind 彩色名色调色板、任意色值类、硬编码 #hex / rgb()/hsl()。
 *
 * 适用文件:
 *   - apps/web/src/components/canvas/canvas-ai-panel-preview.tsx
 *   - apps/mobile-rn/src/components/canvas/CanvasNodePreview.tsx
 *   - apps/mobile-rn/src/components/canvas/CanvasNodeCard.tsx (只检 toneHex 传参)
 *
 * 用法:
 *   node scripts/check-canvas-visual-language.mjs --staged   # 索引面(提交钩子必跑)
 *   node scripts/check-canvas-visual-language.mjs --all      # 工作树三份文件全检
 *   node scripts/check-canvas-visual-language.mjs --self-test # 纯函数自检
 *
 * 退出码: 0 通过; 1 真违规; 2 未判定(git 取不到内容)。
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const DEFAULT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const WEB_PREVIEW = 'apps/web/src/components/canvas/canvas-ai-panel-preview.tsx'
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
 * 纯函数: 判断单行是否违反无限画布预览视觉语言。
 * @param {string} line
 * @param {string} file 仓库相对路径
 * @returns {{id:string,label:string}[]}
 */
export function findViolationsInLine(line, file = '') {
  if (isCommentLine(line) || !SCOPED_FILES.has(file)) return []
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

function runSelfTest() {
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
    [
      'apps/web/src/components/canvas/canvas-node-card.tsx',
      '<span className="bg-foreground" />',
      [],
    ],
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
        .filter((file) => SCOPED_FILES.has(file))
      files = changed
      getContent = (file) => readFileFromIndex(root, file)
    } else {
      files = [...SCOPED_FILES]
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
    console.error(`❌ 无限画布预览视觉语言违规 ${allHits.length} 处:`)
    for (const hit of allHits) {
      console.error(`  ${hit.file}:${hit.line} [${hit.id}] ${hit.label}`)
      console.error(`     ${hit.text}`)
    }
    console.error(
      '规范: docs/UI_GUIDELINES.md §14.1; foreground/primary 只用于正文/图标/交互态,总览占位一律用中性灰语义令牌。',
    )
    return 1
  }
  return 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)))
}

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
 *   - 无限画布工作台外框与画布视口底色必须与工作区底卡同源, 唯一使用 bg-shell-panel,
 *     禁止 bg-card / bg-background / bg-master-canvas / bg-muted-soft 或内联背景色覆盖;
 *   - 右下角画布概览图由 canvas-minimap.tsx 唯一承载并复用 React Flow MiniMap, 默认隐藏为
 *     右下角淡色小圆点, 鼠标靠近/键盘聚焦淡入无标题栏实色悬浮小窗(禁液态玻璃)、移开延迟收起, 点击可固定;
 *     必须保留触发点/悬浮小窗/悬停与延迟收起控制; 缩略节点只用中性灰弱对比令牌,
 *     禁止 foreground/primary 变量填充; 工作台禁止回退裸 MiniMap;
 *   - Web 画布生产组件禁止 backdrop-blur* / backdrop-filter / backdropFilter / BlurView / expo-blur:
 *     Chromium 对 backdrop-filter 按方形边界建立合成层, 写在圆角元素同层会让四个圆角漏出方形灰块
 *     并被容器直边裁切; 2026-12-14 李总定案液态玻璃零残留, 悬浮条/概览窗/选区栏统一用实色
 *     bg-card / bg-shell-panel / bg-background, 由 canvas-backdrop-glass 判红;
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
const WEB_MINIMAP = `${WEB_CANVAS_DIR}/canvas-minimap.tsx`
const RN_PREVIEW = 'apps/mobile-rn/src/components/canvas/CanvasNodePreview.tsx'
const RN_CARD = 'apps/mobile-rn/src/components/canvas/CanvasNodeCard.tsx'
const WORKBENCH_FILE = `${WEB_CANVAS_DIR}/infinite-canvas-workbench.tsx`
const WORKSPACE_BACKGROUND_CLASS = 'bg-shell-panel'
const CANVAS_BACKGROUND_TARGETS = [
  { testId: 'ai-panel-infinite-canvas', label: '无限画布工作台外框' },
  { testId: 'infinite-canvas', label: '无限画布视口' },
]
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
const MINIMAP_FOREGROUND_VAR_RE = /var\(--color-(?:foreground|primary)\)/
const CANVAS_BACKDROP_GLASS_RE = /backdrop-blur|backdropFilter\s*:|backdrop-filter\s*:|<BlurView\b|from\s+['"]expo-blur['"]/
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
    if (CANVAS_BACKDROP_GLASS_RE.test(line)) {
      violations.push({
        id: 'canvas-backdrop-glass',
        label:
          '画布组件禁止液态玻璃/backdrop 背景模糊(2026-12-14 李总定案一律纯色);Chromium 按方形边界裁剪背景模糊,圆角四角会漏出方形灰块被容器直边裁切,请改用实色 bg-card / bg-shell-panel / bg-background',
      })
    }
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

  if (file === WEB_MINIMAP && MINIMAP_FOREGROUND_VAR_RE.test(line)) {
    violations.push({
      id: 'minimap-foreground-fill',
      label:
        '画布概览图缩略节点禁止使用 foreground/primary 变量填充,请改用 line-container-strong / muted-foreground 中性灰',
    })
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

function findJsxOpeningTag(content, testId) {
  const marker = `data-testid="${testId}"`
  const markerIndex = content.indexOf(marker)
  if (markerIndex < 0) return null
  const start = content.lastIndexOf('<', markerIndex)
  if (start < 0) return null
  let braceDepth = 0
  let quote = null
  for (let i = start + 1; i < content.length; i += 1) {
    const ch = content[i]
    if (quote) {
      if (ch === '\\') {
        i += 1
      } else if (ch === quote) {
        quote = null
      }
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '{') {
      braceDepth += 1
      continue
    }
    if (ch === '}') {
      braceDepth = Math.max(0, braceDepth - 1)
      continue
    }
    if (ch === '>' && braceDepth === 0) {
      return { tag: content.slice(start, i + 1), start }
    }
  }
  return null
}

function lineOfIndex(content, index) {
  let line = 1
  for (let i = 0; i < index && i < content.length; i += 1) {
    if (content[i] === '\n') line += 1
  }
  return line
}

/**
 * 无限画布工作台外框与画布视口底色必须与工作区底卡同源: 唯一 bg-shell-panel。
 * 其它背景类(含透明度/变体/内联样式)一律判违规, 防止后续开发再自选第二套画布底色。
 * @param {string} content 整个 infinite-canvas-workbench.tsx 源码
 * @param {string} file 仓库相对路径
 * @returns {{line:number,id:string,label:string,text:string}[]}
 */
export function findCanvasBackgroundViolations(content, file = WORKBENCH_FILE) {
  if (file !== WORKBENCH_FILE) return []
  const source = String(content ?? '')
  const hits = []
  for (const target of CANVAS_BACKGROUND_TARGETS) {
    const marker = `data-testid="${target.testId}"`
    const found = findJsxOpeningTag(source, target.testId)
    if (!found) {
      hits.push({
        line: 1,
        id: 'canvas-background-workspace-token',
        label: `${target.label}缺少 ${marker},无法确认画布底色令牌`,
        text: marker,
      })
      continue
    }
    const line = lineOfIndex(source, found.start)
    const text = found.tag.replace(/\s+/g, ' ').trim().slice(0, 200)
    const classMatch = found.tag.match(/\bclassName="([^"]*)"/)
    if (!classMatch) {
      hits.push({
        line,
        id: 'canvas-background-workspace-token',
        label: `${target.label}必须用静态 className 声明唯一底色 ${WORKSPACE_BACKGROUND_CLASS}(工作区底卡同源 token)`,
        text,
      })
      continue
    }
    const bgClasses = [
      ...new Set(
        classMatch[1]
          .split(/\s+/)
          .map((token) =>
            token
              .replace(/^!/, '')
              .split(':')
              .pop()
              ?.replace(/!$/, ''),
          )
          .filter((token) => token && token.startsWith('bg-')),
      ),
    ]
    if (bgClasses.length !== 1 || bgClasses[0] !== WORKSPACE_BACKGROUND_CLASS) {
      hits.push({
        line,
        id: 'canvas-background-workspace-token',
        label: `${target.label}底色必须唯一使用 ${WORKSPACE_BACKGROUND_CLASS}(与工作区底卡同 token),当前为 ${bgClasses.length ? bgClasses.join(', ') : '未设置'}`,
        text,
      })
    }
    if (/\b(?:background|backgroundColor|backgroundImage)\s*:/.test(found.tag)) {
      hits.push({
        line,
        id: 'canvas-background-workspace-token',
        label: `${target.label}禁止用内联样式覆盖底色,统一由 ${WORKSPACE_BACKGROUND_CLASS} 语义令牌控制`,
        text,
      })
    }
  }
  return hits
}

/**
 * 右下角画布概览图契约: 工作台只渲染 CanvasMinimap; 概览图必须复用 MiniMap,
 * 默认隐藏并保留淡色触发点、悬浮小窗、悬停热区与延迟收起, 防止回退成常驻灰色卡片或裸 MiniMap。
 * @param {string} content 源码全文
 * @param {string} file 仓库相对路径
 * @returns {{line:number,id:string,label:string,text:string}[]}
 */
export function findCanvasMinimapContractViolations(content, file = WEB_MINIMAP) {
  const source = String(content ?? '')
  const hits = []
  const markerHit = (token, id, label) => {
    const index = source.indexOf(token)
    if (index >= 0) return
    hits.push({ line: 1, id, label, text: token })
  }
  if (file === WORKBENCH_FILE) {
    const directMiniMapIndex = source.indexOf('<MiniMap')
    if (directMiniMapIndex >= 0) {
      hits.push({
        line: lineOfIndex(source, directMiniMapIndex),
        id: 'canvas-minimap-single-owner',
        label: '无限画布工作台禁止直接渲染裸 MiniMap,概览图统一由 CanvasMinimap 承载',
        text: '<MiniMap',
      })
      return hits
    }
    markerHit(
      '<CanvasMinimap',
      'canvas-minimap-single-owner',
      '无限画布工作台必须渲染 CanvasMinimap(保留右下角悬浮概览图入口)',
    )
    return hits
  }
  if (file !== WEB_MINIMAP) return hits
  markerHit(
    '<MiniMap',
    'canvas-minimap-reuse',
    '概览图必须复用 React Flow MiniMap 渲染缩略映射,禁止另写第二套缩略实现',
  )
  markerHit(
    'nodeComponent={CanvasMinimapMarker}',
    'canvas-minimap-marker',
    '概览图缩略节点必须经 CanvasMinimapMarker 收缩成细小圆点,禁止铺满节点形成密集灰块',
  )
  markerHit(
    'data-testid="canvas-minimap"',
    'canvas-minimap-root',
    '概览图缺少根容器 data-testid="canvas-minimap"',
  )
  if (
    !source.includes('data-testid="canvas-minimap-trigger"') ||
    !source.includes('data-testid="canvas-minimap-panel"')
  ) {
    hits.push({
      line: 1,
      id: 'canvas-minimap-trigger-panel',
      label:
        '概览图必须同时保留右下角淡色触发点(canvas-minimap-trigger)与悬浮小窗(canvas-minimap-panel)',
      text: 'canvas-minimap-trigger / canvas-minimap-panel',
    })
  }
  if (!source.includes('data-minimap-state') || !source.includes('aria-expanded=')) {
    hits.push({
      line: 1,
      id: 'canvas-minimap-state',
      label: '概览图必须暴露 data-minimap-state 与 aria-expanded 供默认隐藏/淡入状态验收',
      text: 'data-minimap-state / aria-expanded',
    })
  }
  if (
    !/(?:onPointerEnter|onMouseEnter)/.test(source) ||
    !/(?:onPointerLeave|onMouseLeave|pointermove)/.test(source)
  ) {
    hits.push({
      line: 1,
      id: 'canvas-minimap-hover-control',
      label: '概览图必须支持鼠标靠近淡入/移开收起的悬停控制,不得回退成常驻展开卡片',
      text: 'onPointerEnter / onPointerLeave / pointermove',
    })
  }
  if (!/setTimeout\s*\(/.test(source)) {
    hits.push({
      line: 1,
      id: 'canvas-minimap-close-delay',
      label: '概览图移开后必须带短暂延迟再收起,避免鼠标掠过边缘时闪烁',
      text: 'setTimeout(',
    })
  }
  const legacyControl = source.match(/data-testid="canvas-minimap-(?:collapse|expand)"/)
  if (legacyControl) {
    hits.push({
      line: lineOfIndex(source, legacyControl.index ?? 0),
      id: 'canvas-minimap-legacy-controls',
      label: '旧版常驻最小化/展开控件(canvas-minimap-collapse/expand)不得回潮,收起与固定只走淡色触发点',
      text: legacyControl[0],
    })
  }
  return hits
}

function checkContent(content, file) {
  const hits = []
  const lines = String(content).split(/\r?\n/)
  lines.forEach((line, index) => {
    for (const v of findViolationsInLine(line, file)) {
      hits.push({ file, line: index + 1, ...v, text: line.trim().slice(0, 200) })
    }
  })
  if (file === WORKBENCH_FILE) {
    hits.push(...findCanvasBackgroundViolations(content, file))
  }
  if (file === WORKBENCH_FILE || file === WEB_MINIMAP) {
    hits.push(...findCanvasMinimapContractViolations(content, file))
  }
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
    [
      `${WEB_CANVAS_DIR}/canvas-view-dock.tsx`,
      '<div className="rounded-lg bg-card/90 backdrop-blur-md" />',
      ['canvas-backdrop-glass'],
    ],
    [
      `${WEB_CANVAS_DIR}/canvas-minimap.tsx`,
      "<div style={{ backdropFilter: 'blur(12px)' }} />",
      ['canvas-backdrop-glass'],
    ],
    [`${WEB_CANVAS_DIR}/canvas-view-dock.tsx`, '// backdrop-blur 说明注释不算违规', []],
    [`${WEB_CANVAS_DIR}/canvas-view-dock.tsx`, '<div className="rounded-lg bg-card shadow-elevation-md" />', []],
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
    [WEB_MINIMAP, "<MiniMap nodeColor={() => 'var(--color-foreground)'} />", ['minimap-foreground-fill']],
    [WEB_MINIMAP, "<MiniMap nodeColor={() => 'var(--color-primary)'} />", ['minimap-foreground-fill']],
    [WEB_MINIMAP, "<MiniMap nodeColor={() => 'var(--color-line-container-strong)'} />", []],
    [WEB_MINIMAP, '<MiniMap maskColor="rgba(127,127,127,0.14)" />', []],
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

  const backgroundSnippet = ({
    root = WORKSPACE_BACKGROUND_CLASS,
    surface = WORKSPACE_BACKGROUND_CLASS,
    rootStyle = '',
    surfaceStyle = '',
  } = {}) => `
    <div
      ref={workbenchRef}
      className="flex h-full min-h-0 flex-col gap-2 ${root} p-2"
      data-testid="ai-panel-infinite-canvas"
      ${rootStyle}
    >
      <div
        ref={containerRef}
        data-testid="infinite-canvas"
        ${surfaceStyle}
        className="relative min-h-0 flex-1 overflow-hidden rounded-lg border border-line-container ${surface} shadow-elevation-sm"
      >
  `
  const backgroundCases = [
    [WORKBENCH_FILE, backgroundSnippet(), []],
    [
      WORKBENCH_FILE,
      backgroundSnippet({ root: 'bg-muted-soft/40' }),
      ['canvas-background-workspace-token'],
    ],
    [
      WORKBENCH_FILE,
      backgroundSnippet({ surface: 'bg-card' }),
      ['canvas-background-workspace-token'],
    ],
    [
      WORKBENCH_FILE,
      backgroundSnippet({ surface: 'bg-background' }),
      ['canvas-background-workspace-token'],
    ],
    [
      WORKBENCH_FILE,
      backgroundSnippet({ surface: 'bg-master-canvas' }),
      ['canvas-background-workspace-token'],
    ],
    [
      WORKBENCH_FILE,
      backgroundSnippet({ root: 'bg-shell-panel/50' }),
      ['canvas-background-workspace-token'],
    ],
    [
      WORKBENCH_FILE,
      backgroundSnippet({ rootStyle: "style={{ backgroundColor: 'var(--color-card)' }}" }),
      ['canvas-background-workspace-token'],
    ],
    [
      WORKBENCH_FILE,
      '<div data-testid="ai-panel-infinite-canvas" /><div data-testid="infinite-canvas" />',
      ['canvas-background-workspace-token', 'canvas-background-workspace-token'],
    ],
    [toolbar, backgroundSnippet(), []],
  ]
  let backgroundFailed = 0
  for (const [file, source, expected] of backgroundCases) {
    const actual = findCanvasBackgroundViolations(source, file).map((v) => v.id)
    const ok = JSON.stringify(actual) === JSON.stringify(expected)
    if (!ok) {
      backgroundFailed += 1
      console.error(
        `FAIL 背景约束 ${file}\n  期望 ${JSON.stringify(expected)} 实际 ${JSON.stringify(actual)}`,
      )
    }
  }
  if (backgroundFailed) {
    console.error(
      `canvas-visual-language self-test 背景约束失败 ${backgroundFailed}/${backgroundCases.length}`,
    )
    return 1
  }
  const minimapSnippet = `<Panel data-testid="canvas-minimap-wrapper">
    <div data-testid="canvas-minimap" data-minimap-state="hidden" onPointerEnter={enter} onPointerLeave={leave}>
      <div data-testid="canvas-minimap-panel"><MiniMap nodeComponent={CanvasMinimapMarker} /></div>
      <button data-testid="canvas-minimap-trigger" aria-expanded={open} />
      {const timer = setTimeout(() => close(), 150)}
    </div>
  </Panel>`
  const minimapCases = [
    [WEB_MINIMAP, minimapSnippet, []],
    [
      WEB_MINIMAP,
      minimapSnippet.replace('data-testid="canvas-minimap-trigger"', ''),
      ['canvas-minimap-trigger-panel'],
    ],
    [
      WEB_MINIMAP,
      minimapSnippet.replace('data-minimap-state="hidden"', ''),
      ['canvas-minimap-state'],
    ],
    [
      WEB_MINIMAP,
      minimapSnippet.replace('onPointerEnter={enter} onPointerLeave={leave}', ''),
      ['canvas-minimap-hover-control'],
    ],
    [
      WEB_MINIMAP,
      minimapSnippet.replace('setTimeout(() => close(), 150)', 'close()'),
      ['canvas-minimap-close-delay'],
    ],
    [
      WEB_MINIMAP,
      minimapSnippet.replace(
        '<div data-testid="canvas-minimap-panel"><MiniMap nodeComponent={CanvasMinimapMarker} /></div>',
        '<div data-testid="canvas-minimap-panel"><MiniMap nodeComponent={CanvasMinimapMarker} /><button data-testid="canvas-minimap-collapse" /></div>',
      ),
      ['canvas-minimap-legacy-controls'],
    ],
    [
      WEB_MINIMAP,
      minimapSnippet.replace(
        '<div data-testid="canvas-minimap-panel"><MiniMap nodeComponent={CanvasMinimapMarker} /></div>',
        '<div data-testid="canvas-minimap-panel"><MiniMap nodeComponent={CanvasMinimapMarker} /><button data-testid="canvas-minimap-expand" /></div>',
      ),
      ['canvas-minimap-legacy-controls'],
    ],
    [
      WEB_MINIMAP,
      minimapSnippet.replace('<MiniMap nodeComponent={CanvasMinimapMarker} />', '<div />'),
      ['canvas-minimap-reuse', 'canvas-minimap-marker'],
    ],
    [
      WEB_MINIMAP,
      minimapSnippet.replace('<MiniMap nodeComponent={CanvasMinimapMarker} />', '<MiniMap />'),
      ['canvas-minimap-marker'],
    ],
    [WORKBENCH_FILE, '<CanvasMinimap />', []],
    [WORKBENCH_FILE, '<MiniMap nodeComponent={CanvasMinimapMarker} />', ['canvas-minimap-single-owner']],
    [WORKBENCH_FILE, '<MiniMap />', ['canvas-minimap-single-owner']],
    [WORKBENCH_FILE, '<div />', ['canvas-minimap-single-owner']],
    [toolbar, minimapSnippet, []],
  ]
  let minimapFailed = 0
  for (const [file, source, expected] of minimapCases) {
    const actual = findCanvasMinimapContractViolations(source, file).map((v) => v.id)
    const ok = JSON.stringify(actual) === JSON.stringify(expected)
    if (!ok) {
      minimapFailed += 1
      console.error(
        `FAIL 概览图契约 ${file}\n  期望 ${JSON.stringify(expected)} 实际 ${JSON.stringify(actual)}`,
      )
    }
  }
  if (minimapFailed) {
    console.error(
      `canvas-visual-language self-test 概览图约束失败 ${minimapFailed}/${minimapCases.length}`,
    )
    return 1
  }
  const total = cases.length + backgroundCases.length + minimapCases.length
  console.log(`canvas-visual-language self-test 通过 ${total}/${total}`)
  return 0
}

function readFileFromIndex(root, file) {
  return execFileSync('git', ['show', `:${file}`], {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: root,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 8 * 1024 * 1024,
  })
}

const EMPTY_TREE_SHA = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'

function runGit(args, root, env) {
  return execFileSync('git', args, {
    cwd: root,
    env,
    encoding: 'utf8',
    maxBuffer: 128 * 1024 * 1024,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function parseAddedLines(diff) {
  const out = []
  let line = 0
  for (const raw of String(diff).split(/\r?\n/)) {
    const header = raw.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/)
    if (header) {
      line = Number(header[1])
      continue
    }
    if (raw.startsWith('+++') || raw.startsWith('---')) continue
    if (raw.startsWith('+')) {
      out.push({ line, content: raw.slice(1) })
      line += 1
    } else if (raw.startsWith(' ')) {
      line += 1
    }
  }
  return out
}

/**
 * 区间审计(供推送中继 pre-receive 与旁路入库器直接 import):
 * 审 base..target 之间画布范围内新增/改动行是否违反视觉语言。
 * 返回 {ok, violations, scanned, error}; git 取不到时 error 非空 ⇒ 调用方按未判定拦截。
 */
export function checkCanvasRange({
  root = DEFAULT_ROOT,
  base,
  target,
  only = null,
  env = process.env,
} = {}) {
  const violations = []
  if (!base || !target) {
    return { ok: false, violations, scanned: 0, error: '缺少 base/target 修订' }
  }
  const onlySet = Array.isArray(only)
    ? new Set(only.map((p) => String(p).replace(/\\/g, '/')))
    : typeof only === 'string' && only.trim()
      ? new Set(
          only
            .split(';')
            .map((p) => p.trim().replace(/\\/g, '/'))
            .filter(Boolean),
        )
      : null
  try {
    let changed = []
    if (base === EMPTY_TREE_SHA) {
      const raw = runGit(['ls-tree', '-r', '--name-only', target], root, env)
      changed = raw
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter((f) => f && isScopedFile(f) && (!onlySet || onlySet.has(f)))
      if (!changed.length) return { ok: true, violations, scanned: 0, error: null }
      for (const file of changed) {
        const text = runGit(['show', `${target}:${file}`], root, env)
        for (const hit of checkContent(text, file)) {
          violations.push({
            file,
            line: hit.line,
            rule: hit.id,
            label: hit.label,
            code: hit.text,
          })
        }
      }
      return { ok: violations.length === 0, violations, scanned: changed.length, error: null }
    }
    const raw = runGit(
      ['diff', '--name-only', '--diff-filter=ACMR', '--no-renames', base, target, '--'],
      root,
      env,
    )
    changed = raw
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((f) => f && isScopedFile(f) && (!onlySet || onlySet.has(f)))
    if (!changed.length) return { ok: true, violations, scanned: 0, error: null }
    for (const file of changed) {
      const diff = runGit(
        ['diff', '--unified=0', '--no-color', '--no-renames', base, target, '--', file],
        root,
        env,
      )
      for (const { line, content } of parseAddedLines(diff)) {
        for (const v of findViolationsInLine(content, file)) {
          violations.push({
            file,
            line,
            rule: v.id,
            label: v.label,
            code: content.trim().slice(0, 180),
          })
        }
      }
      if (file === WORKBENCH_FILE) {
        const text = runGit(['show', `${target}:${file}`], root, env)
        for (const hit of findCanvasBackgroundViolations(text, file)) {
          violations.push({
            file,
            line: hit.line,
            rule: hit.id,
            label: hit.label,
            code: hit.text,
          })
        }
      }
      if (file === WORKBENCH_FILE || file === WEB_MINIMAP) {
        const text = runGit(['show', `${target}:${file}`], root, env)
        for (const hit of findCanvasMinimapContractViolations(text, file)) {
          violations.push({
            file,
            line: hit.line,
            rule: hit.id,
            label: hit.label,
            code: hit.text,
          })
        }
      }
    }
    return { ok: violations.length === 0, violations, scanned: changed.length, error: null }
  } catch (e) {
    const detail = String(e?.stderr || e?.message || e).trim().slice(0, 500)
    return { ok: false, violations, scanned: 0, error: detail || 'git 区间审计失败' }
  }
}

function main(argv) {
  if (argv.includes('--self-test')) return runSelfTest()
  const argValue = (name) => {
    const eq = argv.find((arg) => arg.startsWith(`${name}=`))
    if (eq) return eq.slice(name.length + 1)
    const idx = argv.indexOf(name)
    return idx >= 0 ? argv[idx + 1] ?? null : null
  }
  const rootArg = argv.find((arg) => arg.startsWith('--root='))
  const root = resolve(
    argValue('--root') || (rootArg ? rootArg.slice('--root='.length) : null) || process.cwd() || DEFAULT_ROOT,
  )

  // 旁路入库器 (object-space-land.mjs) 的造树预检：按 tree/base 区间审新增行。
  const rev = argValue('--rev')
  if (rev) {
    const base = argValue('--base') || EMPTY_TREE_SHA
    const only = argValue('--only')
    const result = checkCanvasRange({ root, base, target: rev, only })
    if (result.error) {
      console.error(`canvas-visual-language 未判定: ${result.error}`)
      return 2
    }
    if (result.violations.length) {
      console.error(`❌ 无限画布视觉语言违规 ${result.violations.length} 处:`)
      for (const hit of result.violations) {
        console.error(`  ${hit.file}:${hit.line} [${hit.rule}] ${hit.label}`)
        console.error(`     ${hit.code}`)
      }
      console.error(
        '规范: docs/UI_GUIDELINES.md §14.1; foreground/primary 只用于正文/图标/交互态,所有画布组件一律使用全局语义 token 或全局 CSS 变量;无限画布工作台与画布视口底色必须唯一使用工作区底卡同源 token bg-shell-panel;概览图必须复用 CanvasMinimap/MiniMap 并保留最小化与展开控件,缩略节点禁止 foreground/primary 填充。',
      )
      return 1
    }
    return 0
  }

  const staged = argv.includes('--staged') || !argv.includes('--all')
  let files = []
  let getContent
  try {
    if (staged) {
      const changed = execFileSync(
        'git',
        ['diff', '--cached', '--name-only', '--diff-filter=ACMR'],
        {
          stdio: ['ignore', 'pipe', 'pipe'],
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
      '规范: docs/UI_GUIDELINES.md §14.1; foreground/primary 只用于正文/图标/交互态,所有画布组件一律使用全局语义 token 或全局 CSS 变量;无限画布工作台与画布视口底色必须唯一使用工作区底卡同源 token bg-shell-panel;概览图必须复用 CanvasMinimap/MiniMap 并保留最小化与展开控件,缩略节点禁止 foreground/primary 填充。',
    )
    return 1
  }
  return 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

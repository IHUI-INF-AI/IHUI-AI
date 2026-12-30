#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门:服务端渲染页 / 独立静态 HTML 页控件单源(零基线硬锁,新增即红)
 *
 * 立因:
 *   分享页、制品/分享外壳、导出页、报告、gen-ui 静态预览与 oneclick/下载页不走 React,
 *   但同样面向用户;原生 button/input/textarea/select 的字体继承、可点击指针、禁用态与
 *   键盘焦点环曾被各页面各写一份,长期漂移。统一收敛到
 *   packages/shared/src/design/static-html-controls.ts 一份基座:
 *   - TS 字符串页导入并调用 staticHtmlControlsStyleTag() 注入;
 *   - 独立 .html 文件由 scripts/sync-static-html-controls.mjs 同步同一份基座块并由本门校验零漂移。
 *
 * 判据(零基线,全部必须为 0):
 *   S1 TS 静态 HTML 生成页含原生控件,却未注入共享控件基座
 *   S2 静态 HTML 页未同步共享控件基座 / 块在页面样式之后 / 内容漂移
 *   S3 共享控件基座源缺少 button/input/textarea/select 字体、指针、禁用态或聚焦环规则
 *   S4 制品 HTML 包装器/运行时注入器未接入共享控件基座(包裹任意 HTML 或动态创建控件,不含字面标签)
 *
 * 三通道:pre-commit、guardian 全量档、推送中继接收端复用本脚本导出的判据。
 *
 * 用法:
 *   node scripts/check-static-html-controls-single-source.mjs                  判 HEAD 面
 *   node scripts/check-static-html-controls-single-source.mjs --staged         判索引面
 *   node scripts/check-static-html-controls-single-source.mjs --worktree       判工作区(人工)
 *   node scripts/check-static-html-controls-single-source.mjs --report         只报数
 *   node scripts/check-static-html-controls-single-source.mjs --self-test      判据自检
 */
import { faceFromArgvOf } from './lib/scan-utils.mjs'
import { Undetermined, listFaceFiles, readBatchFiles } from './lib/face-reader.mjs'
import { faceSpecOf } from './lib/face-rel-paths.mjs'
import { repoRoot } from './lib/repo-root.mjs'
import {
  STATIC_CONTROLS_SOURCE_REL,
  normalizeControlsCss,
  readStaticControlsBlock,
  renderStaticControlsBlock,
} from './lib/static-html-controls-source.mjs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const RULES = [
  {
    id: 'S1',
    label: 'TS 静态 HTML 生成页含原生控件但未注入共享控件基座',
    fix: '从 @ihui/shared/design/static-html-controls 导入并调用 staticHtmlControlsStyleTag() 注入',
  },
  {
    id: 'S2',
    label: '静态 HTML 页未同步共享控件基座 / 位置晚于页面样式 / 内容漂移',
    fix: '运行 node scripts/sync-static-html-controls.mjs,并确保基座块位于页面第一个 <style> 之前',
  },
  {
    id: 'S3',
    label: '共享控件基座源缺少 button/input/textarea/select 字体、指针、禁用态或聚焦环规则',
    fix: '恢复 packages/shared/src/design/static-html-controls.ts 中 STATIC_HTML_CONTROLS_CSS 基座规则',
  },
  {
    id: 'S4',
    label: '制品 HTML 包装器/运行时注入器/扩展内容脚本未接入共享控件基座',
    fix: '调用 @ihui/shared/design/static-html-controls 的 ensureStaticHtmlControlsStyleTag()、staticHtmlControlsStyleTag() 或扩展场景的 staticHtmlControlsScopedCss() 注入共享基座',
  },
  {
    id: 'S5',
    label: '桌面内嵌浏览器注入脚本动态创建控件,但样式缺少共享基座语义(可点击指针/禁用态/键盘聚焦环)',
    fix: '为注入脚本动态创建的每个原生控件类补齐 cursor:pointer、:disabled cursor:not-allowed 与 :focus-visible outline 聚焦环',
  },
]

/**
 * 会包裹任意 HTML 或动态创建控件的制品 HTML 包装器/注入器(无字面 <button> 等标签,
 * S1 查不到,必须逐个明确接入共享控件基座;新增包装器需登记到本表)。
 */
export const STATIC_TS_HTML_WRAPPERS = {
  'apps/api/src/services/relay-magpie-artifacts.ts': 'HTML 片段包成完整文档(htmlFragment)',
  'apps/api/src/services/relay-magpie-artifacts-runtime.ts':
    '向任意制品 HTML 注入运行时脚本,包装页和脚本动态创建的控件都在这里放行产物',
  'apps/api/src/services/relay-magpie-artifacts-jsx.ts': '独立 React 制品外壳(wrapStandaloneReactArtifact)',
  'apps/api/src/services/relay-magpie-artifacts-og.ts': '制品分享页 Open Graph 元数据注入(injectArtifactOg)',
  'apps/api/src/services/relay-magpie-artifacts-pwa.ts':
    'PWA 离线兜底页与元数据注入(artifactAppWorkerJs / injectArtifactPwaHead)',
  'apps/api/src/services/relay-magpie-artifacts-share-live.ts':
    '分享页悬浮评论面板注入(injectShareCommentsWidget,动态创建按钮和文本框)',
  'apps/api/src/services/relay-magpie-artifacts-shell.ts': '制品查看器外壳页(动态创建整套按钮/输入控件)',
  'apps/api/src/services/relay-magpie-artifacts-share-shell.ts':
    '分享页查看器外壳注入(动态创建按钮/输入控件)',
  'apps/extension/entrypoints/content/content-toolbar.tsx':
    '扩展 content script 向第三方页面注入工具栏与查词弹层(动态创建按钮/样式表,必须使用共享基座加作用域)',
}

/**
 * 桌面端 Rust 注入脚本(不是 HTML/TS 文件)动态创建原生控件并自带注入样式表;
 * 无法通过 HTML 文档注入 CSS,必须为每个动态控件类保留与共享基座一致的指针/禁用态/焦点环。
 */
export const STATIC_NATIVE_RUNTIME_CONTROL_FILES = {
  'apps/desktop/src-tauri/src/embedded_browser_dock.rs':
    '内嵌浏览器阅读模式注入脚本(动态创建 .rd-close/.rd-font 按钮)',
}

/** 明确的内容数据/生成页豁免(有原因、只按整文件生效;其余文件新增裸控件即红)。 */
export const STATIC_TS_FRAGMENT_COVERED_BY = {
  // 报告正文片段(工具条里的筛选 input/button)由文档组装器在 <head> 注入共享基座
  'packages/shared/src/reports/report-views.ts':
    'packages/shared/src/reports/agent-trace-report.ts',
  // 扩展查词弹层动态创建按钮,样式表与共享基座由 content-toolbar.tsx 的 ensureContentStyles 注入
  'apps/extension/entrypoints/content.ts':
    'apps/extension/entrypoints/content/content-toolbar.tsx',
}

const STATIC_TS_COVERING_DOCUMENTS = new Set(Object.values(STATIC_TS_FRAGMENT_COVERED_BY))

/** 片段靠覆盖文档注入样式时,片段自身必须真实调用覆盖文档导出的注入入口。 */
export const STATIC_TS_FRAGMENT_REQUIRED_CALLS = {
  'apps/extension/entrypoints/content.ts': 'ensureContentStyles',
}

function callsRequiredToken(body, token) {
  return new RegExp(`\\b${token}\\s*\\(`).test(body)
}

export const STATIC_TS_EXEMPTIONS = {
  'apps/api/src/services/gen-app-planner.ts':
    '生成页独立样式(源码注释声明无设计令牌上下文),属于 AI 生成应用内容而非产品壳控件',
  'packages/shared/src/design/design-templates.ts':
    '设计画布模板内容样例(iframe 沙盒独立色板),非产品壳控件',
  'packages/shared/src/data/blog/index.ts': '博客文章正文(内容数据,含 HTML 示例)',
}

export const STATIC_HTML_SCAN_PATHS = [
  'apps/api/src',
  'packages/shared/src',
  'apps/web/src/gen-ui/preview',
  'apps/web/public',
  'apps/extension/entrypoints',
  'apps/miniapp-taro/src',
  'apps/desktop/src-tauri/offline',
  'apps/desktop/src-tauri/src',
  'deploy/oneclick',
]

const SCAN_PATHS = STATIC_HTML_SCAN_PATHS

const TS_SCAN_RE =
  /^(?:apps\/api\/src|packages\/shared\/src|apps\/web\/src\/gen-ui\/preview)\/.+\.(?:ts|mts|mjs)$/
const DYNAMIC_RUNTIME_SCAN_RE =
  /^(?:apps\/api\/src|packages\/shared\/src|apps\/web\/src\/gen-ui\/preview|apps\/extension\/entrypoints)\/.+\.(?:ts|tsx|mts|js|jsx|mjs|cjs)$/
const DYNAMIC_CONTROL_CREATE_RE =
  /createElement\(\s*['"](?:button|input|textarea|select)['"]\s*\)/
const HTML_SCAN_RE =
  /^(?:apps\/api\/src\/.+\.(?:html|htm)|apps\/web\/public\/.+\.(?:html|htm)|apps\/web\/public\/sw\.js|apps\/desktop\/src-tauri\/offline\/index\.html|deploy\/oneclick\/.+\.(?:html|htm)|apps\/extension\/entrypoints\/.+\.(?:html|htm)|apps\/miniapp-taro\/src\/.+\.(?:html|htm))$/
const TEST_PATH_RE = /\/(?:__tests__|tests?)\/|\.(?:test|spec)\./
const NATIVE_RUST_RUNTIME_SCAN_RE = /^apps\/desktop\/src-tauri\/src\/.+\.rs$/
const DYNAMIC_NATIVE_CREATE_RE = /createElement\(\s*['"](?:button|input|textarea|select)['"]\s*\)/

export function isScannedStaticTs(file) {
  const f = String(file).replace(/\\/g, '/')
  return TS_SCAN_RE.test(f) && !TEST_PATH_RE.test(f) && !f.endsWith('.d.ts')
}

export function isScannedStaticHtml(file) {
  const f = String(file).replace(/\\/g, '/')
  return HTML_SCAN_RE.test(f) && !TEST_PATH_RE.test(f)
}

export function isDynamicRuntimeScanFile(file) {
  const f = String(file).replace(/\\/g, '/')
  return DYNAMIC_RUNTIME_SCAN_RE.test(f) && !TEST_PATH_RE.test(f) && !f.endsWith('.d.ts')
}

export function isStaticHtmlWrapperFile(file) {
  return String(file).replace(/\\/g, '/') in STATIC_TS_HTML_WRAPPERS
}

export function isNativeRuntimeControlFile(file) {
  const f = String(file).replace(/\\/g, '/')
  return f in STATIC_NATIVE_RUNTIME_CONTROL_FILES || NATIVE_RUST_RUNTIME_SCAN_RE.test(f)
}

/** S5:桌面 Rust 注入脚本动态创建的每个原生控件类必须有自己的指针/禁用态/焦点环样式。 */
export function validateNativeRuntimeControl(file, text) {
  const f = String(file).replace(/\\/g, '/')
  if (!NATIVE_RUST_RUNTIME_SCAN_RE.test(f)) return []
  const body = stripJsComments(text)
  const dynamicNativeCreate = DYNAMIC_NATIVE_CREATE_RE.test(body)
  const registered = f in STATIC_NATIVE_RUNTIME_CONTROL_FILES
  if (!registered) return dynamicNativeCreate ? [{ id: 'S5' }] : []
  const classes = new Set()
  for (const match of body.matchAll(
    /createElement\(\s*['"](?:button|input|textarea|select)['"]\s*\)([\s\S]{0,240})/g,
  )) {
    const cls = /\.className\s*=\s*'([^']+)'/.exec(match[1])?.[1]
    if (cls && /^[A-Za-z][\w-]*$/.test(cls)) classes.add(cls)
  }
  const issues = []
  if (dynamicNativeCreate && classes.size === 0) issues.push({ id: 'S5' })
  for (const cls of classes) {
    const esc = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const pointer = new RegExp(`\\.${esc}[^{}]*\\{[^}]*cursor\\s*:\\s*pointer`).test(body)
    const disabled = new RegExp(
      `\\.${esc}:disabled[^{}]*\\{[^}]*cursor\\s*:\\s*not-allowed`,
    ).test(body)
    const focus = new RegExp(`\\.${esc}:focus-visible[^{}]*\\{[^}]*outline\\s*:`).test(body)
    if (!pointer || !disabled || !focus) issues.push({ id: 'S5' })
  }
  return issues
}

function stripJsComments(text) {
  return String(text)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1')
}

function stripHtmlComments(text) {
  return String(text).replace(/<!--[\s\S]*?-->/g, '')
}

function hasRawControlTag(html) {
  // TS 生成器里的 <Button>/<Input> 是共享 React 组件,不算原生 HTML 标签;原生标签按小写匹配。
  return /<(?:button|input|textarea|select)\b/.test(html)
}

function hasRawControlTagInsensitive(html) {
  return /<(?:button|input|textarea|select)\b/i.test(html)
}

/** 同步脚本与守门共用:去掉 HTML 注释后是否含原生控件标签。 */
export function containsRawStaticControl(html) {
  return hasRawControlTagInsensitive(stripHtmlComments(html))
}

/** 检查文本是否接入了共享基座注入器(直接生成标签或幂等 ensure 包装均可)。 */
function usesInjectedStyle(body) {
  return (
    body.includes('static-html-controls') &&
    /\b(?:staticHtmlControlsStyleTag|ensureStaticHtmlControlsStyleTag|staticHtmlControlsScopedCss)\s*\(/.test(
      body,
    )
  )
}

/** S4:制品 HTML 包装器/运行时注入器必须接入共享基座注入器。 */
export function validateStaticHtmlWrapper(file, text) {
  const f = String(file).replace(/\\/g, '/')
  if (f in STATIC_TS_FRAGMENT_COVERED_BY) return []
  const body = stripJsComments(text)
  const registered = f in STATIC_TS_HTML_WRAPPERS
  const dynamicCreates = isDynamicRuntimeScanFile(f) && DYNAMIC_CONTROL_CREATE_RE.test(body)
  if (!registered && !dynamicCreates) return []
  if (usesInjectedStyle(body)) return []
  return [{ id: 'S4' }]
}

/** S1:TS 静态 HTML 生成页(或承载片段基座的文档组装器)必须导入并调用共享注入函数。 */
export function validateStaticGenerator(file, text) {
  const f = String(file).replace(/\\/g, '/')
  if (!isScannedStaticTs(f)) return []
  if (f in STATIC_TS_EXEMPTIONS) return []
  const body = stripJsComments(text)
  const isCoveringDocument = STATIC_TS_COVERING_DOCUMENTS.has(f)
  if (!hasRawControlTag(body) && !isCoveringDocument) return []
  if (usesInjectedStyle(body)) return []
  // 片段文件本身不拼整页,基座注入位置由覆盖它的文档组装器负责(见 tally 的同轪校验)。
  if (f in STATIC_TS_FRAGMENT_COVERED_BY) return []
  return [{ id: 'S1' }]
}

/** S2:静态 HTML 页含原生控件时必须带唯一且位于页面样式之前的同步基座块。 */
export function validateStaticHtml(file, text, source) {
  const f = String(file).replace(/\\/g, '/')
  if (!isScannedStaticHtml(f)) return []
  const dynamicInline = DYNAMIC_CONTROL_CREATE_RE.test(stripJsComments(text))
  if (!containsRawStaticControl(text) && !dynamicInline) return []
  const block = readStaticControlsBlock(text)
  if (!block || block.duplicate || !block.css) return [{ id: 'S2' }]
  if (block.version !== source.version) return [{ id: 'S2' }]
  if (normalizeControlsCss(block.css) !== normalizeControlsCss(source.css)) {
    return [{ id: 'S2' }]
  }
  const before = text.slice(0, block.start)
  if (/<style\b/i.test(before)) return [{ id: 'S2' }]
  return []
}

/** S3:共享基座源自身必须保留四类控件共用基座规则。 */
export function validateStaticControlsSource(source) {
  const css = normalizeControlsCss(source.css)
  const required = [
    'button,input,textarea,select{font:inherit}',
    'button{cursor:pointer}',
    'button:disabled,input:disabled,textarea:disabled,select:disabled{cursor:not-allowed}',
    'button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{outline:',
  ]
  return required.every((frag) => css.includes(frag)) ? [] : [{ id: 'S3' }]
}

export function countStaticControls(file, text, source) {
  const out = { S1: 0, S2: 0, S3: 0, S4: 0, S5: 0 }
  for (const issue of validateStaticGenerator(file, text)) out[issue.id] = 1
  for (const issue of validateStaticHtml(file, text, source)) out[issue.id] = 1
  for (const issue of validateStaticHtmlWrapper(file, text)) out[issue.id] = 1
  for (const issue of validateNativeRuntimeControl(file, text)) out[issue.id] = 1
  return out
}

function loadFaceTexts(root, face) {
  const all = listFaceFiles(root, face, { paths: SCAN_PATHS })
  const matched = new Set(
    all.filter(
      (p) =>
        isScannedStaticTs(p) ||
        isScannedStaticHtml(p) ||
        isDynamicRuntimeScanFile(p) ||
        isNativeRuntimeControlFile(p),
    ),
  )
  for (const wrapperFile of Object.keys(STATIC_TS_HTML_WRAPPERS)) {
    matched.add(wrapperFile)
  }
  for (const nativeFile of Object.keys(STATIC_NATIVE_RUNTIME_CONTROL_FILES)) {
    matched.add(nativeFile)
  }
  const matchedList = [...matched]
  if (matchedList.length === 0) {
    throw new Undetermined(`面=${face} 在服务端/静态 HTML 扫描面下枚举不到任何文件`)
  }
  const rels = [...new Set([...matchedList, STATIC_CONTROLS_SOURCE_REL])]
  const map = readBatchFiles(root, face, rels, (rel) => faceSpecOf(face, rel))
  const texts = {}
  let missing = 0
  for (const rel of rels) {
    const text = map.get(rel)
    if (text == null) {
      if (rel === STATIC_CONTROLS_SOURCE_REL) {
        throw new Undetermined(`面=${face} 下读不到唯一真相源 ${STATIC_CONTROLS_SOURCE_REL}`)
      }
      if (face === 'worktree') {
        missing += 1
        continue
      }
      throw new Undetermined(`面=${face} 下读不到 ${rel}`)
    }
    texts[rel] = text
  }
  if (missing > 0) {
    console.error(`⚠️  面 ${face}:${missing} 个文件取不到正文,按缺省不计入(不当作 0 违规)`)
  }
  return texts
}

function loadSourceFromTexts(texts) {
  const raw = texts[STATIC_CONTROLS_SOURCE_REL]
  const version = /export const STATIC_HTML_CONTROLS_VERSION = '([^']+)'/.exec(raw)?.[1]
  const css = /export const STATIC_HTML_CONTROLS_CSS = `([\s\S]*?)`/.exec(raw)?.[1]
  if (!version || !css) {
    throw new Undetermined('无法从共享控件基座源解析版本与 CSS')
  }
  return { version, css: css.replace(/\r\n/g, '\n') }
}

function tally(texts, source) {
  const totals = Object.fromEntries(RULES.map((r) => [r.id, 0]))
  const files = Object.fromEntries(RULES.map((r) => [r.id, {}]))
  let hitFiles = 0
  for (const [file, text] of Object.entries(texts)) {
    if (file === STATIC_CONTROLS_SOURCE_REL) continue
    const c = countStaticControls(file, text, source)
    let any = false
    for (const r of RULES) {
      if (c[r.id] > 0) {
        files[r.id][file] = c[r.id]
        totals[r.id] += c[r.id]
        any = true
      }
    }
    if (any) hitFiles += 1
  }
  // 片段基座的覆盖文档必须真实存在且在 <head> 接入注入器;否则按 S1 记在片段上。
  for (const [frag, doc] of Object.entries(STATIC_TS_FRAGMENT_COVERED_BY)) {
    if (texts[frag] == null) continue
    const docText = texts[doc]
    const requiredCall = STATIC_TS_FRAGMENT_REQUIRED_CALLS[frag]
    const fragmentCallsInjector =
      !requiredCall || callsRequiredToken(stripJsComments(texts[frag]), requiredCall)
    if (docText == null || !usesInjectedStyle(stripJsComments(docText)) || !fragmentCallsInjector) {
      if (!files.S1[frag]) totals.S1 += 1
      files.S1[frag] = (files.S1[frag] || 0) + 1
      hitFiles += files.S1[frag] === 1 ? 1 : 0
    }
  }
  const sourceIssues = validateStaticControlsSource(source)
  if (sourceIssues.length > 0) {
    files.S3[STATIC_CONTROLS_SOURCE_REL] = 1
    totals.S3 += 1
    hitFiles += 1
  }
  return { totals, files, hitFiles }
}

function selfTest() {
  const fixture = {
    version: 'v1',
    css: 'button,input,textarea,select{font:inherit}\nbutton{cursor:pointer}\nbutton:disabled,input:disabled,textarea:disabled,select:disabled{cursor:not-allowed}\nbutton:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{outline:2px solid currentColor;outline-offset:2px}',
  }
  const block = renderStaticControlsBlock(fixture)
  const cases = [
    {
      name: 'TS 生成页含原生控件且已注入 → 通过',
      got: validateStaticGenerator(
        'apps/api/src/routes/landing.ts',
        "import { staticHtmlControlsStyleTag } from '@ihui/shared/design/static-html-controls'\nconst x = `<head>${staticHtmlControlsStyleTag()}</head><button>ok</button>`",
      ).length,
      want: 0,
    },
    {
      name: 'TS 生成页含原生控件未注入 → S1',
      got: validateStaticGenerator(
        'apps/api/src/routes/landing.ts',
        'const x = `<button>ok</button>`',
      )[0]?.id,
      want: 'S1',
    },
    {
      name: 'TS 注释中的控件标签不算',
      got: validateStaticGenerator('apps/api/src/routes/landing.ts', '// <input />\nconst x = 1')
        .length,
      want: 0,
    },
    {
      name: 'TS 内容数据豁免文件不拦',
      got: validateStaticGenerator(
        'apps/api/src/services/gen-app-planner.ts',
        'const x = `<button>ok</button>`',
      ).length,
      want: 0,
    },
    {
      name: '报告文档组装器接入共享基座 → 通过',
      got: validateStaticGenerator(
        'packages/shared/src/reports/agent-trace-report.ts',
        "import { staticHtmlControlsStyleTag } from '../design/static-html-controls'\nconst x = ['<head>', staticHtmlControlsStyleTag()]",
      ).length,
      want: 0,
    },
    {
      name: '报告文档组装器漏注入 → S1',
      got: validateStaticGenerator(
        'packages/shared/src/reports/agent-trace-report.ts',
        "const x = '<head>'",
      )[0]?.id,
      want: 'S1',
    },
    {
      name: '报告正文片段由组装器统一覆盖 → 片段本身不误报',
      got: validateStaticGenerator(
        'packages/shared/src/reports/report-views.ts',
        "const x = '<button>ok</button>'",
      ).length,
      want: 0,
    },
    {
      name: '静态 HTML 含控件且块在样式之前 → 通过',
      got: validateStaticHtml(
        'deploy/oneclick/start.html',
        `<head>${block}<style>.x{}</style></head><button>ok</button>`,
        fixture,
      ).length,
      want: 0,
    },
    {
      name: '静态 HTML 无静态标签但内联脚本动态创建按钮且无基座 → S2',
      got: validateStaticHtml(
        'deploy/oneclick/start.html',
        "<script>document.createElement('button')</script>",
        fixture,
      )[0]?.id,
      want: 'S2',
    },
    {
      name: '静态 HTML 内联动态控件已带基座 → 通过',
      got: validateStaticHtml(
        'deploy/oneclick/start.html',
        `<head>${block}</head><script>document.createElement('button')</script>`,
        fixture,
      ).length,
      want: 0,
    },
    {
      name: '静态 HTML 含控件但无基座块 → S2',
      got: validateStaticHtml(
        'deploy/oneclick/start.html',
        '<head><style>.x{}</style></head><button>ok</button>',
        fixture,
      )[0]?.id,
      want: 'S2',
    },
    {
      name: '静态 HTML 基座块内容漂移 → S2',
      got: validateStaticHtml(
        'deploy/oneclick/start.html',
        `<head>${block.replace('button{cursor:pointer}', 'button{cursor:default}')}<style>.x{}</style></head><button>ok</button>`,
        fixture,
      )[0]?.id,
      want: 'S2',
    },
    {
      name: '静态 HTML 基座块位于页面样式之后 → S2',
      got: validateStaticHtml(
        'deploy/oneclick/start.html',
        `<head><style>.x{}</style>${block}</head><button>ok</button>`,
        fixture,
      )[0]?.id,
      want: 'S2',
    },
    {
      name: '静态 HTML 重复基座块 → S2',
      got: validateStaticHtml(
        'deploy/oneclick/start.html',
        `<head>${block}${block}</head><button>ok</button>`,
        fixture,
      )[0]?.id,
      want: 'S2',
    },
    {
      name: 'apps/web/public/offline 下的静态页纳入扫描且缺基座 → S2',
      got: validateStaticHtml(
        'apps/web/public/offline/index.html',
        '<head><style>.x{}</style></head><button>重试</button>',
        fixture,
      )[0]?.id,
      want: 'S2',
    },
    {
      name: '扩展入口 HTML 纳入扫描且同步基座后通过',
      got: validateStaticHtml(
        'apps/extension/entrypoints/popup/index.html',
        `<head>${block}</head><button>ok</button>`,
        fixture,
      ).length,
      want: 0,
    },
    {
      name: '静态 HTML 无控件不要求基座',
      got: validateStaticHtml('deploy/oneclick/start.html', '<div>no controls</div>', fixture)
        .length,
      want: 0,
    },
    {
      name: '基座源缺聚焦环 → S3',
      got: validateStaticControlsSource({
        version: 'v1',
        css: fixture.css.replace(/button:focus-visible[\s\S]*$/, ''),
      })[0]?.id,
      want: 'S3',
    },
    {
      name: '基座源完整 → 通过',
      got: validateStaticControlsSource(fixture).length,
      want: 0,
    },
    {
      name: '制品 HTML 包装器未接入共享基座 → S4',
      got: validateStaticHtmlWrapper(
        'apps/api/src/services/relay-magpie-artifacts-runtime.ts',
        'export function injectArtifactRuntime(html){return `<head>${html}</head>`}',
      )[0]?.id,
      want: 'S4',
    },
    {
      name: '制品 HTML 包装器调用 ensure 注入共享基座 → 通过',
      got: validateStaticHtmlWrapper(
        'apps/api/src/services/relay-magpie-artifacts-runtime.ts',
        "import { ensureStaticHtmlControlsStyleTag } from '@ihui/shared/design/static-html-controls'\nexport function f(h){return ensureStaticHtmlControlsStyleTag(h)}",
      ).length,
      want: 0,
    },
    {
      name: '独立 React 制品外壳调用 static 标签注入共享基座 → 通过',
      got: validateStaticHtmlWrapper(
        'apps/api/src/services/relay-magpie-artifacts-jsx.ts',
        "import { staticHtmlControlsStyleTag } from '@ihui/shared/design/static-html-controls'\nconst x = `<head>${staticHtmlControlsStyleTag()}</head>`",
      ).length,
      want: 0,
    },
    {
      name: '扩展内容脚本用作用域共享基座 → 通过',
      got: validateStaticHtmlWrapper(
        'apps/extension/entrypoints/content/content-toolbar.tsx',
        "import { staticHtmlControlsScopedCss } from '@ihui/shared/design/static-html-controls'\nconst css = staticHtmlControlsScopedCss('#toolbar, .popup')",
      ).length,
      want: 0,
    },
    {
      name: '扩展内容脚本手写按钮基座未接共享源 → S4',
      got: validateStaticHtmlWrapper(
        'apps/extension/entrypoints/content/content-toolbar.tsx',
        'const css = `#toolbar button{cursor:pointer}`',
      )[0]?.id,
      want: 'S4',
    },
    {
      name: '动态创建原生控件但未接入共享基座 → S4',
      got: validateStaticHtmlWrapper(
        'apps/api/src/services/new-dynamic-panel.ts',
        "const b = document.createElement('button'); b.textContent = 'ok'",
      )[0]?.id,
      want: 'S4',
    },
    {
      name: '动态创建原生控件且已接入共享基座 → 通过',
      got: validateStaticHtmlWrapper(
        'apps/api/src/services/new-dynamic-panel.ts',
        "import { ensureStaticHtmlControlsStyleTag } from '@ihui/shared/design/static-html-controls'\nconst b = document.createElement('button'); const h = ensureStaticHtmlControlsStyleTag('<head></head>')",
      ).length,
      want: 0,
    },
    {
      name: 'Rust 注入脚本动态按钮有指针/禁用态/聚焦环 → 通过',
      got: validateNativeRuntimeControl(
        'apps/desktop/src-tauri/src/embedded_browser_dock.rs',
        "var b=document.createElement('button'); b.className='rd-close'; '#x .rd-close{border:1px solid;cursor:pointer;}#x .rd-close:disabled{opacity:.4;cursor:not-allowed;}#x .rd-close:focus-visible{outline:2px solid currentColor;}'",
      ).length,
      want: 0,
    },
    {
      name: 'Rust 注入脚本动态按钮缺聚焦环 → S5',
      got: validateNativeRuntimeControl(
        'apps/desktop/src-tauri/src/embedded_browser_dock.rs',
        "var b=document.createElement('button'); b.className='rd-close'; '#x .rd-close{cursor:pointer;}#x .rd-close:disabled{cursor:not-allowed;}'",
      )[0]?.id,
      want: 'S5',
    },
    {
      name: '新增未登记的 Rust 动态控件脚本 → S5',
      got: validateNativeRuntimeControl(
        'apps/desktop/src-tauri/src/new_overlay.rs',
        "var b=document.createElement('input'); document.body.appendChild(b);",
      )[0]?.id,
      want: 'S5',
    },
    {
      name: 'Rust 普通脚本不动态创建原生控件 → 通过',
      got: validateNativeRuntimeControl(
        'apps/desktop/src-tauri/src/plain.rs',
        "var d=document.createElement('div'); document.body.appendChild(d);",
      ).length,
      want: 0,
    },
    {
      name: '扩展片段调用覆盖文档注入入口 → 通过',
      got: callsRequiredToken('ensureContentStyles(doc, root)', 'ensureContentStyles'),
      want: true,
    },
    {
      name: '扩展片段删除覆盖文档注入入口 → 不通过',
      got: callsRequiredToken('const doc = buildToolbar()', 'ensureContentStyles'),
      want: false,
    },
    {
      name: '普通服务文件不在包装器清单中不误报 → 通过',
      got: validateStaticHtmlWrapper(
        'apps/api/src/services/other-service.ts',
        'export const x = "<head></head>"',
      ).length,
      want: 0,
    },
  ]
  let pass = 0
  for (const c of cases) {
    if (c.got === c.want) pass += 1
    else
      console.error(
        `  ✗ 自检失败:${c.name} 期望 ${JSON.stringify(c.want)} 实得 ${JSON.stringify(c.got)}`,
      )
  }
  console.log(`自检:${pass}/${cases.length} 例通过`)
  return pass === cases.length
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) process.exit(selfTest() ? 0 : 1)
  const { face, error } = faceFromArgvOf(argv, { def: 'head' })
  if (error) {
    console.error(`[UNDETERMINED] ${error}`)
    process.exit(2)
  }
  const root = repoRoot()
  let texts
  try {
    texts = loadFaceTexts(root, face)
  } catch (e) {
    if (e instanceof Undetermined) {
      console.error(`[UNDETERMINED] 未判定:${e.message}`)
      process.exit(2)
    }
    throw e
  }
  const source = loadSourceFromTexts(texts)
  const current = tally(texts, source)
  const scanned = Object.keys(texts).length
  const summary = RULES.map((r) => `${r.id} ${current.totals[r.id]}`).join(' / ')
  console.log(
    `[static-html-controls] 面=${face} 扫描 ${scanned} 文件 ${summary};命中文件 ${current.hitFiles} 个`,
  )
  if (argv.includes('--report')) process.exit(0)
  const dirty = RULES.filter((r) => current.totals[r.id] > 0)
  if (dirty.length === 0) {
    console.log('✅ 服务端/静态 HTML 控件单源通过(共享基座唯一、零例外)')
    process.exit(0)
  }
  for (const r of dirty) {
    const files = Object.keys(current.files[r.id] ?? {})
    console.error(`❌ ${r.id} ${r.label}: ${files.join(', ')}`)
    console.error(`   ${r.fix}`)
  }
  process.exit(1)
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

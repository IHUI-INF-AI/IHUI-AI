#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * 浏览器原生 title tooltip 守门 — 防止新增 HTML title 属性用于 hover 提示。
 *
 * 依据 AGENTS.md 第 4 节"前端 UI 约束"(强制):所有 hover 提示必须用项目统一
 * Tooltip 组件(`@/components/feedback` 或 `@ihui/ui` 的 Tooltip,基于 Radix,
 * 样式 bg-popover 灰底 + border + Arrow + fade/zoom 动画),禁止用浏览器原生
 * HTML title 属性(浏览器默认样式:无 border、无动画、字体/颜色与项目不一致、
 * 延迟 1s+ 才显示)。
 *
 * 违规模式:HTML 元素或会把 title 透传到 DOM 的封装组件上的 title= prop 用于 hover 提示
 *   - <button title="..."> / <Button title="..."> / <button asChild title="...">
 *   - <td title="..."> / <div title="..."> / <span title="..."> / <p title="..."> / <a title="...">
 *   - <img title="..."> / <svg title="...">
 *   - 会把 title 透传成浏览器原生提示的封装:TapTarget / Button(含 asChild) / MasterButton /
 *     CloseButton / Badge / Link(next/link) / QRCodeSVG(SVG <title>) / Input / Textarea /
 *     NativeSelect / SelectableChip / DropdownMenuItem(均把 title 透传到原生 DOM)
 *
 * 豁免(不视为违规):
 *   1. component 自己的 prop(非 HTML title):<Modal title=...> / <Alert title=...> /
 *      <StatCard title=...> / <ToolHeader title=...> / <Section title=...> /
 *      <ResultGroup title=...> / <Empty title=...> / <Card title=...> / <Accordion title=...> /
 *      <Drawer title=...> / <ConfirmDialog title=...> / <Toast title=...> 等
 *   2. iframe title=...:a11y 必需(WCAG)
 *   3. <html title=...> / <head title=...> / <Document title=...>:SEO 元数据
 *   4. 装饰元素 alt + title 共存(img alt 已有 fallback,title 重复无意义但不算违规)
 *
 * 注意:<Button asChild title> 同样会把 title 落到内层 DOM 生成浏览器原生提示,不再豁免。
 *
 * 用法:
 *   node scripts/check-native-title-tooltip.mjs --staged   (pre-commit, 新增违规则 exit 1)
 *   node scripts/check-native-title-tooltip.mjs             (全量扫描, 有违规 exit 1)
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isExcludedDirName } from './lib/exclude-dirs.mjs'
import { gitRaw, stagedAddedLines } from './lib/face-reader.mjs'

const ROOT = process.cwd()
const isStaged = process.argv.includes('--staged')

/**
 * 并发会话会在扫描期间自建自删临时文件/构建临时目录(dist.__building__ 等),
 * 枚举后文件消失(ENOENT)不应让整次扫描崩溃:读不到就当本轮不存在,其余文件照扫。
 */
function readScannedFile(file) {
  if (isStaged) {
    // 取材纪律:--staged 必须判索引 blob,不读工作区(工作区可能已被他人改动)
    const rel = relative(ROOT, file).replace(/\\/g, '/')
    return gitRaw(['show', `:${rel}`], ROOT)
  }
  try {
    return readFileSync(file, 'utf8')
  } catch (error) {
    if (error && error.code === 'ENOENT') return null
    throw error
  }
}

const C = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  reset: '\x1b[0m',
}

const EXCLUDE_DIRS = new Set([
  'node_modules',
  '.git',
  '.next',
  '.turbo',
  'dist',
  'build',
  '.worktrees',
  '.venv',
  'tests',
  '__tests__',
  '.ihui-agent',
  '.output',
  '.wxt',
  'coverage',
  'out',
  'target', // Rust/Cargo 构建输出(rustdoc 生成的 JS 含 HTML 模板字符串,非 JSX,gitignored)
  'public', // Next.js 静态资源目录(内含 monaco editor minified JS,含 'title=' 字面量但非 JSX)
  'playwright-report',
  'test-results', // Playwright 产物(编译后 React bundle 含 title= 字面量误报,gitignored,2026-09-02 立)
])

const SCAN_EXTS = ['.ts', '.tsx', '.js', '.jsx', '.html']

/** 只有可承载 JSX 的文件才跑 JSX 标签扫描；.ts 服务端文件里的正则/字符串字面量 title= 不是原生 title 属性 */
const JSX_SCAN_EXTS = new Set(['.tsx', '.jsx', '.js', '.html'])

/** Component prop 形式的 title 豁免清单(这些 component 自己的 prop,不是 HTML title 属性) */
const COMPONENT_TITLE_EXEMPT = new Set([
  'Modal',
  'Alert',
  'StatCard',
  'StatChart',
  'ToolHeader',
  'Section',
  'ResultGroup',
  'Empty',
  'Card',
  'Accordion',
  'AccordionItem',
  'Drawer',
  'ConfirmDialog',
  'Toast',
  'Dialog',
  'DialogContent',
  'DialogHeader',
  'DialogTitle',
  'DialogDescription',
  'Popover',
  'Dropdown',
  'Tabs',
  'TabsList',
  'TabsTrigger',
  'TabsContent',
  'FeatureCenterHeader',
  'ToolCard',
  'Stat',
  'Chart',
  'Skeleton',
  'Tooltip',
  'TooltipContent',
  // iframe/embed 包装组件:title prop 透传给底层 iframe (WCAG a11y 必需)
  // 这些组件的 title prop 最终落到 iframe.title,等价于 <iframe title> 豁免
  'GrafanaFrame',
  'AiSkillEditor',
  'DesignPreview',
  'LiveEmbed',
  'SkillCard',
  'OfficeViewer',
  'WebviewFrame',
  'AiSkillViewer',
  'EmbedFrame',
  'PreviewFrame',
  'IframeWrapper',
])

/** HTML 原生元素 + 会把 title 透传到 DOM 的项目组件,凡是 title= 都视为违规 */
const HTML_ELEMENTS_WITH_TITLE =
  /^(button|Button|TapTarget|MasterButton|CloseButton|Badge|Link|QRCodeSVG|Input|Textarea|NativeSelect|SelectableChip|DropdownMenuItem|CardTitle|CardDescription|CardHeader|CardContent|CardFooter|TableCell|TableRow|TableHead|TableHeader|TableBody|td|div|span|p|a|img|svg|label|input|textarea|select|option|li|h[1-6]|form|fieldset|legend|table|thead|tbody|tfoot|tr|th|caption|dl|dt|dd|nav|header|footer|main|section|article|aside|figure|figcaption|video|audio|source|track|canvas|iframe|embed|object|param|map|area|details|summary|dialog|progress|meter|time|mark|abbr|address|cite|blockquote|q|pre|code|kbd|samp|var|wbr|bdi|bdo|dfn|ruby|rt|rp|b|strong|i|em|u|s|strike|del|ins|sub|sup|small|big|font|basefont|center|tt|marquee|blink|nobr|spacer|multicol|layer|ilayer|nolayer|bgsound)$/

/**
 * 违规判定 — 返回 true 表示该行违规(应使用 Tooltip 替代)。
 *
 * @param line  当前行内容
 * @param inJsxTag  当前正在跟踪的未关闭 JSX tag(由调用方维护),如 { tagName }
 *                  undefined 表示当前不在任何未关闭 tag 内
 */
function isViolation(line, inJsxTag, ctx = {}) {
  const trimmed = line.trim()

  // 豁免 0: 注释行
  if (/^\s*(\/\/|\/\*|\*)/.test(trimmed)) return false

  // 豁免 1: iframe title=...(a11y 必需,WCAG)
  if (/<iframe\b[^>]*(?<![\w$&?.-])title=/.test(trimmed)) return false

  // 豁免 2: <Document title=...> / <html title=...> / <head title=...>(SEO 元数据)
  if (/<(?:Document|html|head|title)\b[^>]*(?<![\w$&?.-])title=/.test(trimmed)) return false

  // 特例:名为 Card 的本地 UI 壳(title 是可见面板标题,不是 DOM 属性)允许;
  // 但从 @ihui/ui-react 导入的 Card 会把 title 透传到 div 变成原生提示,必须拦。
  // 注意顺序要早于下方 COMPONENT_TITLE_EXEMPT(豁免表里仍有 Card 供本地同名壳用)。
  if (ctx.importsUiCard) {
    if (/<Card\b[^>]*(?<![\w$&?.-])title=/.test(trimmed)) return true
    if (inJsxTag && inJsxTag.tagName === 'Card' && /(?<![\w$&?.-])title=/.test(trimmed)) return true
  }

  // 豁免 3: component 自己的 prop(<Modal title=...> 等,即使跨多行)
  if (inJsxTag && COMPONENT_TITLE_EXEMPT.has(inJsxTag.tagName)) return false

  // 违规 1: <Button title=...>(含 asChild,单行)
  if (/<Button\b[^>]*(?<![\w$&?.-])title=/.test(trimmed)) {
    return true
  }

  // 违规 2: <button title=...>(单行)
  if (/<button\b[^>]*(?<![\w$&?.-])title=/.test(trimmed)) return true

  // 违规 3: 单行 <TagName ... title=...>(HTML 原生元素)
  const m = trimmed.match(/<([a-zA-Z][a-zA-Z0-9]*)\b[^>]*(?<![\w$&?.-])title=/)
  if (m) {
    const tag = m[1]
    if (HTML_ELEMENTS_WITH_TITLE.test(tag)) return true
  }

  // 违规 4: 多行 JSX — title= 单独一行,前面有未关闭的 <Button or <html tag
  // 例:
  //   <Button                       (line N, 开启未关闭 tag)
  //     type="button"               (line N+1)
  //     title={t('deleteGroup')}    (line N+2, 本行检测到 title=)
  //   >                             (line N+3, tag 关闭)
  if (inJsxTag) {
    // 多行 <iframe title=...>(a11y 必需,WCAG) — 等价于单行豁免 2
    if (inJsxTag.tagName === 'iframe' && /(?<![\w$&?.-])title=/.test(trimmed)) return false
    if (
      /(?<![\w$&?.-])title=/.test(trimmed) &&
      (inJsxTag.tagName === 'Button' || HTML_ELEMENTS_WITH_TITLE.test(inJsxTag.tagName))
    ) {
      return true
    }
  }

  return false
}

/**
 * 扫描单文件,返回违规列表。
 *
 * 多行 JSX 支持(2026-08-07 增强):维护"未关闭 JSX tag"状态机,
 * 当某行含 title= 但自身无 <TagName 时,检查是否在某个未关闭 tag 内。
 *
 * 关键陷阱(2026-08-07 修):关闭判定不能简单看 trimmed.includes('>'),
 * 因为箭头函数 onClick={() => ...} 也有 `>`,会被误判为 tag 关闭。
 * 正确做法:仅当整行 trimmed 是 `>` 或 `/>`(纯关闭标记)时才清空 inJsxTag。
 *
 * @returns Array<{line: number, col: number, snippet: string}>
 */
function scanFile(src) {
  const lines = src.split('\n')
  const findings = []
  // 状态:最近一个未关闭的 JSX tag(同时只能跟踪 1 个,简化复杂度)
  let inJsxTag = null
  const importsUiCard = /import\s*\{[^}]*\bCard\b[^}]*\}\s*from\s*['"]@ihui\/ui-react['"]/.test(src)

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx]
    const lineNumber = idx + 1
    const trimmed = line.trim()

    // 1. 检测违规(利用当前 inJsxTag 状态)
    if (isViolation(line, inJsxTag, { importsUiCard })) {
      const m = line.match(/(?<![\w$&?.-])title=/)
      findings.push({
        line: lineNumber,
        col: m ? m.index + 1 : 0,
        snippet: trimmed.slice(0, 140),
      })
    }

    // 2. 更新 inJsxTag 状态
    // 2a. 检测"开启新 tag 但未在同一行关闭"
    //   - 模式 A:单行 <TagName ... > (tag 完整,无未关闭)
    //   - 模式 B:多行 <TagName ... \n  (tag 跨行,设置 inJsxTag)
    // 2026-08-12 修复:小写 HTML 元素(<button/<div/<span/<p 等)跨行 title= 也需跟踪
    //   原版仅匹配大写组件,导致 <button\n  ...\n  title=...> 多行模式漏检,
    //   用户 hover 时仍显示浏览器原生 tooltip,触发"彻底禁用自带样式"用户规则。
    const hasOpening = /<([a-zA-Z][a-zA-Z0-9]*)\b/.exec(trimmed) // 大写组件 + 小写 HTML 元素
    if (hasOpening) {
      // 找该行最后一个 > 位置
      const lastGt = trimmed.lastIndexOf('>')
      const firstLt = trimmed.indexOf('<')
      if (lastGt === -1 || lastGt < firstLt) {
        // tag 未在本行关闭(只有开 tag,没有 >)
        inJsxTag = {
          tagName: hasOpening[1],
          hasAsChild: /\basChild\b/.test(trimmed),
          startLine: lineNumber,
        }
      } else {
        // tag 完整关闭
        inJsxTag = null
      }
    } else if (inJsxTag && /^\s*\/?>\s*$/.test(line)) {
      // 2b. 之前有未关闭 tag,本行是纯关闭标记 `>` 或 `/>`
      // 严格匹配:整行只有 `>`(避免箭头函数 `=>` 误判)
      inJsxTag = null
    }
  }
  return findings
}

/**
 * 动态 DOM 原生 title 扫描 — 补 JSX 静态扫描盲区:
 *  - `document.createElement(...).title = ...` / `marker.title = ...`
 *  - `el.setAttribute('title', ...)`
 * 编译后不会留下 JSX title= 字面量,但浏览器仍会生成原生悬浮提示,必须用统一 Tooltip 替代。
 */
const HTML_STRING_NATIVE_TITLE_RE = /<([a-zA-Z][a-zA-Z0-9-]*)\b([^<>]*?)(?<![\w$&?.-])title\s*=/g

/**
 * .ts 服务端/生成器文件里的独立 HTML 字符串扫描。
 * 这些文件不走 JSX 扫描(避免正则字面量误报),但字符串里写出的
 * 形如 <button title="..."> 的 HTML 仍会在独立页/注入脚本里弹出浏览器原生提示。
 * 豁免 iframe/html/head/title;跳过注释、正则字面量(如 /<span ... title="..."\\.exec(chunk))。
 */
function scanHtmlStringTitle(src) {
  const findings = []
  const lines = src.split('\n')
  const re = new RegExp(HTML_STRING_NATIVE_TITLE_RE.source, 'g')
  let m
  while ((m = re.exec(src)) !== null) {
    const tag = m[1]
    if (/^(iframe|html|head|title|Document|outline|opml|rss|channel)$/i.test(tag)) continue
    if (!/^[a-z][a-z0-9-]*$/.test(tag)) continue
    const before = src.slice(0, m.index)
    const line = (before.match(/\n/g) || []).length + 1
    const lineText = lines[line - 1] || ''
    const col = m.index - before.lastIndexOf('\n')
    const trimmed = lineText.trim()
    if (/^(\/\/|\/\*|\*)/.test(trimmed)) continue
    if (before.lastIndexOf('/*') > before.lastIndexOf('*/')) continue
    const prefix = lineText.slice(0, col - 1)
    if (/=\s*\/[^/\n]*$/.test(prefix)) continue
    if (/\bnew\s+RegExp\s*\(/.test(lineText)) continue
    findings.push({ line, col, snippet: trimmed.slice(0, 140) })
  }
  return findings
}

/**
 * 动态 DOM 原生 title 扫描 — 补 JSX 静态扫描盲区:
 *  - document.createElement(...).title = ... / marker.title = ...
 *  - el.setAttribute('title', ...)
 *  - 多变量声明 / el()/makeEl() 等 DOM 帮助函数 / 对象属性持有的 DOM(tts.soundBtn.title=)
 * 编译后不会留下 JSX title= 字面量,但浏览器仍会生成原生悬浮提示,必须用统一 Tooltip 替代。
 */
function scanDynamicDomTitle(src) {
  const lines = src.split('\n')
  const domVars = new Set()
  const findings = []
  const createsIframeRe = /document\s*\.\s*createElement(?:NS)?\s*\(\s*['"`]iframe['"`]/
  const createsDomRe = /(?:\bdocument\s*\.\s*(?:createElement|createElementNS|getElementById|getElementsBy\w+)|querySelector(?:All)?\s*\(|\b(?:makeEl|makeElement|createEl|createDomElement|el)\s*\()/
  function registerDomRef(name, rhs) {
    if (!name || !rhs) return
    if (createsIframeRe.test(rhs)) return
    if (createsDomRe.test(rhs)) domVars.add(name.replace(/\s+/g, ''))
  }
  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx]
    const trimmed = line.trim()
    if (/^\s*(\/\/|\/\*|\*)/.test(trimmed)) continue
    const decl = /(?:const|let|var)\s+(.+)$/.exec(trimmed)
    if (decl) {
      // 支持多变量声明: var a=document.getElementById(...), b=...
      for (const part of decl[1].split(',')) {
        const m = /^\s*([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*=\s*([\s\S]+)$/.exec(part)
        if (m) registerDomRef(m[1], m[2])
      }
    } else {
      const assign = /^\s*([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*=(?!=)\s*([\s\S]+)$/.exec(trimmed)
      if (assign) registerDomRef(assign[1], assign[2])
    }
    let violation = false
    if (/\.setAttribute(?:NS)?\s*\([^)]*['"`]title['"`]/.test(line)) violation = true
    if (
      !violation &&
      /(?:document\s*\.\s*(?:createElement|createElementNS|querySelector(?:All)?|getElementById|getElementsBy\w+)\s*\([^)]*\)(?:\s*\[[^\]]*\])?)\s*\.\s*title\s*=(?!=)/.test(
        line,
      )
    ) {
      // iframe.title 是 WCAG 要求的无障碍名称(等价 <iframe title>),不是 hover 原生提示
      if (!/createElement(?:NS)?\s*\(\s*['"`]iframe['"`]/.test(line)) violation = true
    }
    if (!violation) {
      const m = /([A-Za-z_$][\w$]*(?:\s*\??\.\s*[A-Za-z_$][\w$]*)*)\s*\.\s*title\s*=(?!=)/.exec(
        line,
      )
      if (m) {
        const receiver = m[1].replace(/\s+/g, '')
        const parts = receiver.split('.')
        // document.title 是窗口标题元数据,不是元素悬浮提示,放行。
        const isDocumentTitle = receiver === 'document' || parts[parts.length - 1] === 'document'
        const isDomReceiver =
          domVars.has(receiver) ||
          parts.some((part) => domVars.has(part)) ||
          parts.some((_, i) => domVars.has(parts.slice(i).join('.')))
        if (!isDocumentTitle && isDomReceiver) violation = true
      }
    }
    if (violation) {
      const marker = line.match(/title|setAttribute/)
      findings.push({
        line: idx + 1,
        col: marker ? marker.index + 1 : 0,
        snippet: trimmed.slice(0, 140),
      })
    }
  }
  return findings
}

/**
 * DOMPurify 净化输出策略扫描 — HTML 属性 title 与 SVG `<title>` 都会触发浏览器默认悬停提示。
 * 所有 sanitize 调用必须在参数里显式 FORBID_ATTR/FORBID_TAGS 禁用 title,避免富文本或 SVG 绕过统一 Tooltip。
 */
function scanSanitizerNativeTitle(src) {
  const findings = []
  const callRe = /\bDOMPurify\s*\.\s*sanitize\s*\(/g
  let m
  while ((m = callRe.exec(src)) !== null) {
    const start = m.index
    let i = start + m[0].length
    let depth = 1
    let quote = null
    for (; i < src.length && depth > 0; i++) {
      const ch = src[i]
      if (quote) {
        if (ch === '\\') i++
        else if (ch === quote) quote = null
        continue
      }
      if (ch === "'" || ch === '"' || ch === '`') quote = ch
      else if (ch === '(') depth++
      else if (ch === ')') depth--
    }
    const call = src.slice(start, i)
    if (!/FORBID_(?:ATTR|TAGS)\s*:\s*\[[^\]]*['"`]title['"`]/.test(call)) {
      const line = (src.slice(0, start).match(/\n/g) || []).length + 1
      const lineText = src.split('\n')[line - 1] ?? ''
      findings.push({
        line,
        col: start - src.lastIndexOf('\n', start),
        snippet: lineText.trim().slice(0, 140),
      })
    }
  }
  return findings
}

export function isNativeTitleCandidate(file) {
  const ext = extname(file)
  if (!SCAN_EXTS.includes(ext)) return false
  return !file
    .split('/')
    .some(
      (seg) =>
        EXCLUDE_DIRS.has(seg) ||
        seg.startsWith('dist-') ||
        seg.startsWith('dist.') ||
        isExcludedDirName(seg),
    )
}

export function scanNativeTitleSource(src, file) {
  return [
    ...(JSX_SCAN_EXTS.has(extname(file)) ? scanFile(src) : []),
    ...(extname(file) === '.ts' ? scanHtmlStringTitle(src) : []),
    ...scanDynamicDomTitle(src),
    ...scanSanitizerNativeTitle(src),
  ]
}

if (process.argv.includes('--self-test')) {
  const cases = [
    ["const el = document.createElement('button')\nel.title = 'x'\n", 1, 'element .title 赋值'],
    ["const marker = makeEl(doc, 'span', '')\nmarker.title = 'x'\n", 1, 'makeEl 变量 .title'],
    ["el.setAttribute('title', value)\n", 1, 'setAttribute title'],
    ['pip.document.title = labels.title\n', 0, 'document.title 元数据'],
    ["const meta = {}\nmeta.title = 'foo'\n", 0, '普通对象 title 字段'],
    [
      "const pageTitle = document.createElement('span')\npageTitle.textContent = 'x'\n",
      0,
      '只读 DOM 引用不误报',
    ],
    [
      "var a=document.getElementById('a'), b=el('button')\nb.title = 'x'\n",
      1,
      '多变量/el 帮助函数 DOM .title',
    ],
    [
      "var tts={}\ntts.soundBtn=el('button')\ntts.soundBtn.title='x'\n",
      1,
      '对象属性持有的 DOM .title',
    ],
  ]
  let failed = 0
  for (const [src, expected, label] of cases) {
    const got = scanDynamicDomTitle(src).length
    if (got !== expected) {
      failed += 1
      console.error(`SELFTEST FAIL ${label}: expected ${expected}, got ${got}`)
    }
  }
  const sanitizerCases = [
    ["DOMPurify.sanitize(html, { FORBID_ATTR: ['title'] })\n", 0, 'HTML 净化禁用 title 属性'],
    [
      "DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true }, FORBID_TAGS: ['title'] })\n",
      0,
      'SVG 净化禁用 title 标签',
    ],
    ['DOMPurify.sanitize(html)\n', 1, '未禁用 title 的净化调用'],
    [
      "DOMPurify.sanitize(html, { ALLOWED_ATTR: ['href', 'title'] })\n",
      1,
      '白名单放行 title 仍算违规',
    ],
  ]
  const htmlStringCases = [
    ["const html = `<button type=\"button\" title=\"x\">x</button>`\n", 1, 'TS HTML 字符串原生 title'],
    ["const html = `<iframe title=\"x\"></iframe>`\n", 0, 'TS HTML 字符串 iframe title 豁免'],
    ["const title = /<span title=\"([^\"]+)\">/.exec(s)\n", 0, 'TS 正则字面量 title= 不误报'],
    ["const html = `<div\n  class=\"x\"\n  title=\"x\">x</div>`\n", 1, 'TS 多行 HTML 字符串原生 title'],
    ["const opml = `<outline text=\"A\" title=\"A\" xmlUrl=\"https://x\"></outline>`\n", 0, 'OPML outline title 不误报'],
  ]
  for (const [src, expected, label] of htmlStringCases) {
    const got = scanHtmlStringTitle(src).length
    if (got !== expected) {
      failed += 1
      console.error(`SELFTEST FAIL ${label}: expected ${expected}, got ${got}`)
    }
  }
  for (const [src, expected, label] of sanitizerCases) {
    const got = scanSanitizerNativeTitle(src).length
    if (got !== expected) {
      failed += 1
      console.error(`SELFTEST FAIL ${label}: expected ${expected}, got ${got}`)
    }
  }
  if (failed > 0) process.exit(1)
  const total = cases.length + htmlStringCases.length + sanitizerCases.length
  console.log(`SELFTEST OK (${total}/${total})`)
  process.exit(0)
}

function collectFiles(dir, result = []) {
  if (!existsSync(dir)) return result
  // EPERM/EBUSY 兜底(2026-12-07):scan-profiles / .pytest_cache 被运行中进程锁住时
  // 旧实现 readdirSync 抛错让整门崩(既非红也非绿)。这些目录不是源码,读不到即跳过。
  let entries
  try {
    entries = readdirSync(dir)
  } catch {
    return result
  }
  for (const entry of entries) {
    // Taro/支付宝/抖音等构建产物目录(dist-alipay/dist-tt/dist.__building__ 等)非源码,不参与源码守门
    if (
      EXCLUDE_DIRS.has(entry) ||
      entry.startsWith('dist-') ||
      entry.startsWith('dist.') ||
      isExcludedDirName(entry)
    )
      continue
    const full = join(dir, entry)
    let st
    try {
      st = statSync(full)
    } catch {
      continue
    }
    if (st.isDirectory()) {
      collectFiles(full, result)
    } else if (SCAN_EXTS.some((e) => entry.endsWith(e))) {
      result.push(full)
    }
  }
  return result
}

function getStagedFiles() {
  try {
    // 2026-10-26 G-54:git 派生收口到 face-reader(绝对路径二进制 + safe.directory + stdio/windowsHide 统一)。
    const output = gitRaw(['diff', '--cached', '--name-only', '--diff-filter=ACM'], ROOT)
    return output
      .split('\n')
      .filter(Boolean)
      .filter((f) => SCAN_EXTS.some((e) => f.endsWith(e)))
      .filter((f) => !EXCLUDE_DIRS.has(f.split('/')[0]) && f.split('/')[0] !== '.rollback')
      .map((f) => join(ROOT, f))
  } catch {
    return []
  }
}

const isDirectRun = Boolean(process.argv[1]) && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()

if (isDirectRun) {
console.log(`${C.cyan}${C.bold}[原生 title tooltip 守门] 扫描 HTML title= 违规...${C.reset}`)
console.log(
  `${C.dim}规则: hover 提示必须用项目 <Tooltip>(@/components/feedback), 禁用原生 HTML title 属性与动态 DOM .title=/setAttribute('title')${C.reset}`,
)
console.log(
  `${C.dim}豁免: <Modal/Alert/StatCard/...> 等 component 自带 title prop / <iframe title>(a11y) / 本地语义 Card;Button asChild / TapTarget / MasterButton / CloseButton / Badge / Link / QRCodeSVG / CardTitle / TableCell / @ihui/ui-react Card 的 title 不再豁免${C.reset}`,
)
console.log(
  `${C.dim}模式: ${isStaged ? 'staged (新增违规阻塞 commit)' : '全量 (违规阻塞, 存量已清零)'}${C.reset}`,
)
console.log('')

// ============================================================
// 文件收集(供 title 检测 + Tooltip+disabled 检测共用)
// ============================================================
let files = []
let addedLinesMap = new Map()

if (isStaged) {
  addedLinesMap = stagedAddedLines(ROOT)
  files = getStagedFiles().filter((f) => addedLinesMap.has(f))
  if (files.length === 0) {
    console.log(`${C.green}✅ 暂存区无 .ts/.tsx/.js/.jsx 变更,跳过${C.reset}`)
    process.exit(0)
  }
} else {
  for (const sub of ['apps', 'packages']) {
    files = files.concat(collectFiles(join(ROOT, sub)))
  }
}

// ============================================================
// 新增:Tooltip + disabled Button 检测
// 根因:Radix UI TooltipTrigger 对 disabled 元素不触发 pointer 事件,
// 必须用 <span className="inline-flex"> 包裹 disabled Button。
// ============================================================
console.log(
  `${C.cyan}${C.bold}[Tooltip + disabled 检测] 扫描 Tooltip 直接包裹 disabled Button...${C.reset}`,
)
console.log(
  `${C.dim}规则: <Tooltip> 内 <Button disabled> 必须用 <span className="inline-flex"> 包裹${C.reset}`,
)
console.log('')

/**
 * 扫描文件中 Tooltip 直接包裹 disabled Button 的模式。
 * 使用正则查找 <Tooltip...>...</Tooltip> 块,检查其中是否含 disabled= 且无 span 包裹。
 */
function checkDisabledTooltip(src) {
  const findings = []
  const tooltipRe = /<Tooltip\b[\s\S]*?<\/Tooltip>/g
  let match
  while ((match = tooltipRe.exec(src)) !== null) {
    const block = match[0]
    // 跳过不含 disabled 的 Tooltip 块
    if (!block.includes('disabled=')) continue
    // 跳过不含 Button 的 Tooltip 块
    if (!block.includes('Button')) continue
    // 检查是否已有 span 包裹
    if (/<span[^>]*>[\s\S]*?disabled=/.test(block)) continue

    // 未包裹 — 计算行号
    const before = src.slice(0, match.index)
    const line = (before.match(/\n/g) || []).length + 1
    const disabledMatch = block.match(/disabled=\{([^}]+)\}/)
    const disabledVal = disabledMatch ? disabledMatch[1].slice(0, 60) : '?'
    const contentMatch = block.match(/content=\{([^}]+)\}/)
    const tooltipContent = contentMatch ? contentMatch[1].slice(0, 40) : '?'

    findings.push({
      line,
      snippet: `Tooltip content="${tooltipContent}" wraps disabled Button (disabled=${disabledVal})`,
    })
  }
  return findings
}

let dtViolations = 0
const dtFileReports = []

for (const file of files) {
  const src = readScannedFile(file)
  if (src === null) continue
  if (!src.includes('Tooltip') || !src.includes('disabled=')) continue
  const findings = checkDisabledTooltip(src)
  // staged 模式只保留 added 行
  const dtFindings = isStaged
    ? findings.filter((f) => {
        const allowed = addedLinesMap.get(file)
        return allowed && allowed.has(f.line)
      })
    : findings

  if (dtFindings.length > 0) {
    dtViolations += dtFindings.length
    dtFileReports.push({ file: relative(ROOT, file), findings: dtFindings })
  }
}

if (dtViolations > 0) {
  console.log(
    `${C.red}${C.bold}❌ 发现 ${dtViolations} 处 Tooltip + disabled Button 违规:${C.reset}`,
  )
  console.log('')
  for (const { file, findings } of dtFileReports) {
    console.log(`${C.red}${file}${C.reset}`)
    for (const f of findings) {
      console.log(`  ${C.dim}行 ${f.line}${C.reset} ${C.red}[disabled]${C.reset} ${f.snippet}`)
    }
    console.log('')
  }
  console.log(`${C.dim}修复方法:${C.reset}`)
  console.log(`  <Tooltip content={...}>`)
  console.log(`    <span className="inline-flex">`)
  console.log(`      <Button disabled={...}>...</Button>`)
  console.log(`    </span>`)
  console.log(`  </Tooltip>`)
  console.log('')
  console.log(`${C.dim}根因: Radix UI TooltipTrigger 对 disabled 元素不触发 pointer 事件,`)
  console.log(`${C.dim}必须用 <span> 包裹使 TooltipTrigger 挂在 span 上(非 disabled)。${C.reset}`)
  console.log('')
}

console.log(`${C.bold}Tooltip + disabled 检测结果:${C.reset}`)
console.log(`  扫描文件: ${files.length} 个`)
console.log(`  违规数:   ${dtViolations} 处`)
console.log('')

// ============================================================
// 原有 title 检测逻辑
// ============================================================
let totalViolations = 0
const fileReports = []

for (const file of files) {
  const src = readScannedFile(file)
  if (src === null) continue
  // 2026-08-07:改为文件级扫描,支持多行 JSX title= 检测
  const allFindings = [
    ...(JSX_SCAN_EXTS.has(extname(file)) ? scanFile(src) : []),
    ...(extname(file) === '.ts' ? scanHtmlStringTitle(src) : []),
    ...scanDynamicDomTitle(src),
    ...scanSanitizerNativeTitle(src),
  ]
  // staged 模式只保留 added 行;全量模式保留全部
  const findings = isStaged
    ? allFindings.filter((f) => {
        const allowed = addedLinesMap.get(file)
        return allowed && allowed.has(f.line)
      })
    : allFindings

  if (findings.length > 0) {
    totalViolations += findings.length
    fileReports.push({ file: relative(ROOT, file), findings })
  }
}

console.log(`${C.bold}扫描结果:${C.reset}`)
console.log(`  扫描文件: ${files.length} 个`)
console.log(`  违规数:   ${totalViolations} 处`)
console.log('')

if (totalViolations > 0) {
  console.log(`${C.red}${C.bold}❌ 发现 ${totalViolations} 处原生 title 违规:${C.reset}`)
  console.log('')
  for (const { file, findings } of fileReports) {
    console.log(`${C.red}${file}${C.reset}`)
    for (const f of findings) {
      console.log(
        `  ${C.dim}行 ${f.line}:${f.col}${C.reset} ${C.red}[title]${C.reset} ${f.snippet}`,
      )
    }
    console.log('')
  }
  console.log(`${C.dim}修复方法:${C.reset}`)
  console.log(`  1. <Button title="编辑"> → <Tooltip content="编辑"><Button>...</Button></Tooltip>`)
  console.log(
    `  2. <td className="truncate" title={value}>{value}</td> → <td><TruncatedText value={value} /></td>`,
  )
  console.log(
    `  3. <div title={value}>...</div> → <Tooltip content={value}><div>...</div></Tooltip>`,
  )
  console.log(`  4. component prop(如 <Modal title=...>) 不算违规,无需修改`)
  console.log('')
}

const anyViolation = totalViolations > 0 || dtViolations > 0

if (anyViolation) {
  console.log(
    `${C.red}${C.bold}❌ 守门失败 — ${isStaged ? '提交已阻止' : '原生 title 违规未清零'}${C.reset}`,
  )
  process.exit(1)
} else {
  console.log(`${C.green}${C.bold}✅ 所有守门检查通过${C.reset}`)
  process.exit(0)
}
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

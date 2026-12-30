// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 把“真实工作区外壳源文件”组装成桌面离线页。
//
// 输入：
//   src-tauri/offline/source/shell-compact.html  真实 1024×567 页面 DOM（AI 面板已最小化为真实 FAB）
//   src-tauri/offline/source/shell-wide.html     真实 1440×900 页面 DOM（真实 480px 停靠 AI 面板）
//   src-tauri/offline/source/shell.css           同一时刻主站实际加载的全部 CSS
//
// 输出：
//   src-tauri/offline/index.html                 唯一被 Rust include_str! 编进 exe 的离线页
//
// 关键约束：本文件**不拼侧栏、不拼顶栏、不拼工作区卡**。壳只在 source 里，来自真实页面；
// 这里只做四件事：换主区插槽、换 AI 面板内容、内联 CSS/字体/品牌图、处理离线链接。
//
// 用法：node apps/desktop/scripts/build-offline-page.mjs

import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { stripGlassFromHtml } from './lib/strip-glass-css.mjs'
import {
  readStaticControlsSource,
  renderStaticControlsBlock,
} from '../../../scripts/lib/static-html-controls-source.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const WEB = path.join(ROOT, 'apps', 'web')
const SOURCE = path.join(ROOT, 'apps', 'desktop', 'src-tauri', 'offline', 'source')
const OUT = path.join(ROOT, 'apps', 'desktop', 'src-tauri', 'offline', 'index.html')

const MARK_MAIN = '<!--IHUI_OFFLINE_MAIN-->'
const MARK_AI = '<!--IHUI_OFFLINE_AI-->'

const read = (file) => readFileSync(file, 'utf8')
const dataUri = (file, mime) => `data:${mime};base64,${readFileSync(file).toString('base64')}`

const icons = JSON.parse(read(path.join(SOURCE, 'lucide-icons.json')))

function renderIcons(html) {
  return html.replace(/\{\{ICON:([A-Za-z0-9]+):([^}]+)\}\}/g, (all, name, cls) => {
    const svg = icons[name]
    if (!svg) throw new Error(`离线页引用了不存在的图标：${name}`)
    return svg.replace('class="lucide ', `class="${cls} lucide `).replace(' ICON"', '"')
  })
}

const logoLight = dataUri(path.join(WEB, 'public', 'images', 'logo.svg'), 'image/svg+xml')
const logoDark = dataUri(path.join(WEB, 'public', 'images', 'logo-dark.svg'), 'image/svg+xml')
const logoPng = dataUri(path.join(WEB, 'public', 'images', 'logo.png'), 'image/png')
// 品牌图唯一来源 = 官方方形 Logo(logo.png:黑底蝴蝶 + IHUI INF)。
// 2026-11-30 根治:离线页 AI 面板头图/空态头像曾读 logo-icon.svg(绿底“智”字占位图),
// 每次重建都会把占位图重新编进 exe,造成“智”图标反复出现。此处起禁止再引用任何“智”字占位图。
const logoIcon = logoPng

const font400 = dataUri(
  path.join(WEB, 'public', 'fonts', 'HarmonyOS_SansSC_home-subset-v1-400.woff2'),
  'font/woff2',
)
const font500 = dataUri(
  path.join(WEB, 'public', 'fonts', 'HarmonyOS_SansSC_home-subset-v1-500.woff2'),
  'font/woff2',
)
const font700 = dataUri(
  path.join(WEB, 'public', 'fonts', 'HarmonyOS_SansSC_home-subset-v1-700.woff2'),
  'font/woff2',
)

function inlineImages(html) {
  return html
    .replace(/src="\/images\/logo\.svg(?:\?[^"]*)?"/g, `src="${logoLight}"`)
    .replace(/src="\/images\/logo-dark\.svg(?:\?[^"]*)?"/g, `src="${logoDark}"`)
    .replace(/src="\/images\/logo\.png(?:\?[^"]*)?"/g, `src="${logoPng}"`)
    .replace(/src="\/images\/logo-36\.png(?:\?[^"]*)?"/g, `src="${logoPng}"`)
    .replace(/src="\/images\/logo-icon\.svg(?:\?[^"]*)?"/g, `src="${logoIcon}"`)
}

function neutralizeLinks(html) {
  return html.replace(/href="(\/[^"]*)"/g, (all, href) => {
    // 只保留“重新连接”入口；其余站内导航在离线协议下没有对应页面，改为不跳转。
    if (href.startsWith('/retry?theme=')) return all
    return 'href="#"'
  })
}

function stripExternalFonts(css) {
  return css.replace(/@font-face\s*\{[^}]*\}/g, '')
}

const fontFaces = `
@font-face{font-family:'HarmonyOS Sans SC';font-style:normal;font-weight:400;font-display:swap;src:url('${font400}') format('woff2')}
@font-face{font-family:'HarmonyOS Sans SC';font-style:normal;font-weight:500;font-display:swap;src:url('${font500}') format('woff2')}
@font-face{font-family:'HarmonyOS Sans SC';font-style:normal;font-weight:600 700;font-display:swap;src:url('${font700}') format('woff2')}
`

const CUSTOM_CSS = `
${fontFaces}
:root {
  --sidebar-width: 160px;
  --sidebar-collapsed-width: 60px;
}
html, body { height: 100%; }
body { margin: 0; overflow: hidden; }
button, a { -webkit-tap-highlight-color: transparent; }

/* 两套真实快照按界面真实可用宽度切换：
   1024–1279 用 1440 真壳并保留真实 AI 面板（视口面板收窄到 272，面板靠右，
   工作区仍有 586px），>=1280 恢复 1440 原生的 480px 停靠 AI 面板；
   <1024 才退回 1024 紧凑快照（应用最小宽度为 1024，正常到不了这一档）。 */
#offline-shell-wide { display: none; }
@media (min-width: 1024px) {
  #offline-shell-compact { display: none !important; }
  #offline-shell-wide { display: flex !important; }
}
@media (min-width: 1024px) and (max-width: 1279.98px) {
  #offline-shell-wide [data-testid="ai-panel-root"] {
    display: block !important;
    width: 272px !important;
    margin-right: 6px;
  }
  #offline-shell-wide [data-testid="ai-panel-root"] header .status-chip { display: none; }
  #offline-shell-wide [data-testid="ai-panel-root"] header { padding-left: 12px; padding-right: 12px; }
  #offline-shell-wide [data-testid="ai-panel-root"] h2 { font-size: 16px; line-height: 1.35; }
  #offline-shell-wide [data-testid="ai-panel-root"] .flex.min-h-0.flex-1 { padding-left: 12px; padding-right: 12px; }
  #offline-shell-wide .page-grid { grid-template-columns: minmax(0, 1fr); }
  #offline-shell-wide .assure-card { justify-content: flex-start; gap: 8px; padding: 12px; }
  #offline-shell-wide .assure-title { font-size: 11px; }
  #offline-shell-wide .assure-list { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  #offline-shell-wide .assure-list > div { gap: 8px; }
  #offline-shell-wide .assure-list > div > div.min-w-0 > .mt-1 { display: none; }
  #offline-shell-wide .assure-list .text-body { font-size: 12px; line-height: 1.35; }
}

/* 状态内容排版：沿用页面自己的间距节奏，不另造视觉语言。 */
.page-scroll { scrollbar-width: thin; }
.page-root { display: flex; min-height: 100%; flex-direction: column; gap: 16px; padding: 16px; }
.page-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; flex: 1 0 auto; min-height: 0; }
@media (min-width: 760px) {
  .page-grid { grid-template-columns: minmax(0, 1fr) 272px; }
}
.status-card { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; padding: 24px; min-height: 0; text-align: center; }
.status-top { display: flex; flex-direction: column; align-items: center; gap: 12px; }
.status-emblem { display: flex; height: 52px; width: 52px; align-items: center; justify-content: center; border-radius: 12px; border: 1px solid var(--status-border); background: var(--status-bg); color: var(--status-color); }
.status-context { display: flex; align-items: center; gap: 6px; font-size: 12px; line-height: 1; color: var(--color-muted-foreground); }
.status-context b { font-weight: 500; color: var(--color-foreground); }
.status-heading { font-size: 24px; line-height: 1.25; font-weight: 650; letter-spacing: -0.02em; }
.status-detail { max-width: 34em; font-size: 14px; line-height: 1.7; color: var(--color-muted-foreground); }
.status-actions { display: flex; align-items: center; justify-content: center; gap: 10px; flex-wrap: wrap; margin-top: 4px; }
.retry-btn { display: inline-flex; height: 36px; align-items: center; gap: 8px; border-radius: 6px; background: var(--color-cta); padding: 0 16px; font-size: 14px; font-weight: 500; line-height: 1; color: var(--color-cta-foreground); box-shadow: var(--shadow-elevation-sm); transition: background-color .15s ease; }
.retry-btn:hover { background: color-mix(in srgb, var(--color-cta) 90%, transparent); }
.retry-note { display: flex; align-items: center; gap: 7px; font-size: 12px; line-height: 1.5; color: var(--color-muted-foreground); }

.assure-card { display: flex; min-height: 0; flex-direction: column; justify-content: center; gap: 18px; padding: 20px; }
.assure-title { font-size: 12px; font-weight: 600; letter-spacing: .08em; color: var(--color-muted-foreground); }
.assure-list { display: flex; flex-direction: column; gap: 18px; }

.status-chip { border-color: var(--status-border); background: var(--status-bg); color: var(--status-color); }
.status-dot { width: 6px; height: 6px; border-radius: 999px; background: currentColor; box-shadow: 0 0 0 2px color-mix(in srgb, currentColor 16%, transparent); }

body { --status-color: var(--color-info); --status-bg: color-mix(in srgb, var(--color-info) 12%, transparent); --status-border: color-mix(in srgb, var(--color-info) 34%, transparent); }
body.tone-warn { --status-color: var(--color-warning); --status-bg: color-mix(in srgb, var(--color-warning) 12%, transparent); --status-border: color-mix(in srgb, var(--color-warning) 34%, transparent); }
body.tone-ok { --status-color: var(--color-success); --status-bg: color-mix(in srgb, var(--color-success) 12%, transparent); --status-border: color-mix(in srgb, var(--color-success) 34%, transparent); }
body.tone-info { --status-color: var(--color-info); --status-bg: color-mix(in srgb, var(--color-info) 12%, transparent); --status-border: color-mix(in srgb, var(--color-info) 34%, transparent); }
`

function shellWithStatus(sourceFile, { wide = false } = {}) {
  let html = read(sourceFile)
  const status = read(path.join(SOURCE, 'status-content.html')).replace(
    'id="offline-heading"',
    wide ? 'id="offline-heading-wide"' : 'id="offline-heading"',
  )
  html = html.replace(MARK_MAIN, status)
  if (wide) {
    const ai = read(path.join(SOURCE, 'ai-panel-content.html')).replaceAll(
      '{{LOGO_ICON}}',
      logoIcon,
    )
    html = html.replace(MARK_AI, ai)
  }
  html = renderIcons(html)
  html = inlineImages(html)
  html = neutralizeLinks(html)
  return html
}

function tagShellRoot(html, id) {
  // 快照文件可能带仓库统一的版权/溯源头注释,线上改版也可能在 class 前加任意属性
  // (如 data-global-shell=""),不能按固定前缀字符串查找;改为匹配首个 class 含
  // flex h-dvh 的 div 起始标签,只插入 id 并保留其余 DOM/属性原样。
  const root = /<div\b(?=[^>]*\bclass="[^"]*\bflex h-dvh\b)[^>]*>/.exec(html)
  if (!root) throw new Error(`真实壳缺少工作区根节点：${id}`)
  const opening = root[0].replace(/^<div\b/, `<div id="${id}"`)
  return html.slice(0, root.index) + opening + html.slice(root.index + root[0].length)
}

const compact = tagShellRoot(
  shellWithStatus(path.join(SOURCE, 'shell-compact.html'), { wide: false }),
  'offline-shell-compact',
)
const wide = tagShellRoot(
  shellWithStatus(path.join(SOURCE, 'shell-wide.html'), { wide: true }),
  'offline-shell-wide',
)

const css = stripExternalFonts(read(path.join(SOURCE, 'shell.css')))

const meta = JSON.parse(read(path.join(SOURCE, 'meta.json')))
const buildStamp = `<!-- offline-shell source=${meta.sourceUrl} captured=${meta.capturedAt} css=${meta.cssUrls.length} -->`
const controlsBlock = renderStaticControlsBlock(readStaticControlsSource(ROOT))

const html = `<!doctype html>
<html lang="zh-CN" class="{{OFFLINE_THEME}}">
<head>
${controlsBlock}
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta http-equiv="refresh" content="15" />
<title>智汇AI — 服务状态</title>
<style>${css.replace(/<\/style/gi, '<\\/style')}</style>
<style>${CUSTOM_CSS}</style>
</head>
<body class="font-sans antialiased tone-{{OFFLINE_STATE_TONE}}">
${buildStamp}
${compact}
${wide}
</body>
</html>
`

// 品牌回归闸门(2026-11-30 根治):离线页不得出现任何 <text> 纯文字 SVG 图标
// (旧 logo-icon.svg / favicon.svg / icon.svg / ai-world ihui-ai.svg 同款都是“智”字标),
// 且官方方形 Logo 必须真实注入头图与空态头像两处。项目统一品牌图只认 logo.png。
const textGlyphMark = /<text[\s>]/i
if (textGlyphMark.test(html)) {
  throw new Error('离线页仍在渲染纯文字 SVG 图标 —— 品牌图只能来自 apps/web/public/images/logo.png')
}
const officialLogoUses = html.split(`src="${logoPng}"`).length - 1
if (officialLogoUses < 2) {
  throw new Error(`离线页官方 Logo 注入数量异常:${officialLogoUses}(预期 ≥2)`)
}

for (const marker of [
  '{{OFFLINE_THEME}}',
  '{{OFFLINE_STATE_TONE}}',
  '{{OFFLINE_REASON_LABEL}}',
  '{{OFFLINE_HEADING}}',
  '{{OFFLINE_DETAIL}}',
  '{{OFFLINE_RETRY_NOTE}}',
]) {
  const count = html.split(marker).length - 1
  if (!count) throw new Error(`Rust 占位符缺失：${marker}`)
  console.log(`[offline-page] ${marker} ${count}`)
}

for (const forbidden of [
  '<!--IHUI_OFFLINE_MAIN-->',
  '<!--IHUI_OFFLINE_AI-->',
  '{{ICON:',
  '{{LOGO_ICON}}',
]) {
  if (html.includes(forbidden)) throw new Error(`离线页仍有未替换标记：${forbidden}`)
}
if (html.includes('src="/images/')) throw new Error('离线页仍引用未内联品牌图')
if (html.includes('url(/') || html.includes('url(../')) throw new Error('离线页 CSS 仍引用外部资源')
if (!html.includes('id="offline-shell-compact"') || !html.includes('id="offline-shell-wide"')) {
  throw new Error('离线页缺少真实快照双壳根节点')
}

// 最后一刀去玻璃化:离线页由 source 快照拼装,而 `include_str!` 会把这坨 HTML
// 原样编进 exe。本项目 2026-12-15 起彻底不用液态玻璃,任何 backdrop-filter /
// --tw-backdrop-* / --color-glass-* 都不许随安装包出厂。
const clean = stripGlassFromHtml(html)
writeFileSync(OUT, clean, 'utf8')
console.log(`[offline-page] written ${OUT} ${clean.length}B`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 服务端/静态 HTML 控件单源族的共用取材与校验基座。
 * 唯一真相源 = packages/shared/src/design/static-html-controls.ts;此处只解析该文件,
 * 不复制 CSS 字面量;同步脚本与守门共用同一份解析/比对实现。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const STATIC_CONTROLS_SOURCE_REL =
  'packages/shared/src/design/static-html-controls.ts'
export const STATIC_CONTROLS_START_MARKER =
  '<!-- ihui-static-controls:start (generated from packages/shared/src/design/static-html-controls.ts) -->'
export const STATIC_CONTROLS_END_MARKER = '<!-- ihui-static-controls:end -->'

/** 独立静态 HTML 文件(非 React/壳页面)必须持有同步后的共享控件基座块。 */
export const STATIC_HTML_TARGETS = [
  'apps/api/src/services/relay-magpie-artifacts-types/templates/3d.html',
  'apps/api/src/services/relay-magpie-artifacts-types/templates/data.html',
  'apps/api/src/services/relay-magpie-artifacts-types/templates/design.html',
  'apps/api/src/services/relay-magpie-artifacts-types/templates/docs.html',
  'apps/api/src/services/relay-magpie-artifacts-types/templates/motion.html',
  'apps/api/src/services/relay-magpie-artifacts-types/templates/sheets.html',
  'apps/api/src/services/relay-magpie-artifacts-types/templates/slides.html',
  'apps/api/src/services/relay-magpie-artifacts-types/templates/whiteboard.html',
  'apps/web/public/downloads/fast.html',
  'apps/web/public/verify-code.htm',
  // Service Worker 离线兜底页的 HTML 模板(含重新加载按钮)
  'apps/web/public/sw.js',
  // 桌面端断网/服务不可用时的内置离线兜底页
  'apps/desktop/src-tauri/offline/index.html',
  'deploy/oneclick/start.html',
]

const VERSION_RE = /export const STATIC_HTML_CONTROLS_VERSION = '([^']+)'/
const CSS_RE = /export const STATIC_HTML_CONTROLS_CSS = `([\s\S]*?)`/

export function extractStaticControlsSource(sourceText) {
  const version = VERSION_RE.exec(sourceText)?.[1]
  const css = CSS_RE.exec(sourceText)?.[1]
  if (!version || !css) {
    throw new Error(
      `无法从 ${STATIC_CONTROLS_SOURCE_REL} 解析 STATIC_HTML_CONTROLS_VERSION / STATIC_HTML_CONTROLS_CSS`,
    )
  }
  return { version, css: css.replace(/\r\n/g, '\n') }
}

export function readStaticControlsSource(root) {
  const abs = resolve(root, STATIC_CONTROLS_SOURCE_REL)
  return extractStaticControlsSource(readFileSync(abs, 'utf8').replace(/\r\n/g, '\n'))
}

export function normalizeControlsCss(css) {
  return String(css)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, '')
}

export function renderStaticControlsBlock({ version, css }) {
  return [
    STATIC_CONTROLS_START_MARKER,
    `<style data-ihui-static-controls="${version}">`,
    css,
    '</style>',
    STATIC_CONTROLS_END_MARKER,
  ].join('\n')
}

export function escapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** 返回块内 style 的版本与 CSS;无块或不完整返回 null。 */
export function readStaticControlsBlock(html) {
  const start = html.indexOf(STATIC_CONTROLS_START_MARKER)
  const end = html.indexOf(STATIC_CONTROLS_END_MARKER)
  if (start < 0 || end < 0 || end < start) return null
  if (html.indexOf(STATIC_CONTROLS_START_MARKER, start + 1) >= 0) return { duplicate: true }
  const inner = html.slice(start + STATIC_CONTROLS_START_MARKER.length, end)
  const style = /<style\b([^>]*)>([\s\S]*?)<\/style>/i.exec(inner)
  if (!style) return null
  const version = /data-ihui-static-controls=["']([^"']+)["']/i.exec(style[1])?.[1]
  return {
    start,
    end: end + STATIC_CONTROLS_END_MARKER.length,
    version,
    css: style[2],
  }
}
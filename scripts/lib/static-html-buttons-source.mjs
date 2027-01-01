// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/** 静态 HTML 共享按钮样式块解析/渲染；唯一真相源 = packages/shared/src/design/static-html-buttons.ts。 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const STATIC_BUTTONS_SOURCE_REL = 'packages/shared/src/design/static-html-buttons.ts'
export const STATIC_BUTTONS_START_MARKER =
  '<!-- ihui-static-buttons:start (generated from packages/shared/src/design/static-html-buttons.ts) -->'
export const STATIC_BUTTONS_END_MARKER = '<!-- ihui-static-buttons:end -->'

const VERSION_RE = /export const STATIC_HTML_BUTTONS_VERSION = '([^']+)'/
const CSS_RE = /export const STATIC_HTML_BUTTONS_CSS = `([\s\S]*?)`/

export function extractStaticButtonsSource(sourceText) {
  const version = VERSION_RE.exec(sourceText)?.[1]
  const css = CSS_RE.exec(sourceText)?.[1]
  if (!version || !css) {
    throw new Error(
      `无法从 ${STATIC_BUTTONS_SOURCE_REL} 解析 STATIC_HTML_BUTTONS_VERSION / STATIC_HTML_BUTTONS_CSS`,
    )
  }
  return { version, css: css.replace(/\r\n/g, '\n') }
}

export function readStaticButtonsSource(root) {
  const abs = resolve(root, STATIC_BUTTONS_SOURCE_REL)
  return extractStaticButtonsSource(readFileSync(abs, 'utf8').replace(/\r\n/g, '\n'))
}

export function renderStaticButtonsBlock({ version, css }) {
  return [
    STATIC_BUTTONS_START_MARKER,
    `<style data-ihui-static-buttons="${version}">`,
    css,
    '</style>',
    STATIC_BUTTONS_END_MARKER,
  ].join('\n')
}

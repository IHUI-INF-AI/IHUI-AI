// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。


/**
 * 静态 HTML / 服务端渲染页的按钮几何与尺寸档唯一真相源。
 *
 * 与 static-html-controls.ts 的职责拆开：
 * - static-html-controls 只负责原生控件重置（字体继承、指针、禁用态、焦点环）；
 * - 本文件负责静态页里按钮类控件的统一几何档（高度 / 水平内边距 / 圆角 / 字号 / 行高），
 *   颜色与主题仍由各页面自身的 CSS 变量或页面样式决定，避免跨深浅色页面强绑同一套配色。
 *
 * 用法：服务端渲染页或生成静态 HTML 的 TS 模块在 <head> 里调用
 * staticHtmlButtonsStyleTag() 注入一次；按钮同时保留页面自己的颜色类。
 */

export const STATIC_HTML_BUTTONS_VERSION = 'v3'
export const STATIC_HTML_BUTTONS_ATTR = 'data-ihui-static-buttons'

export const STATIC_HTML_BUTTONS_CSS = `.ihui-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:36px;padding:0 16px;border-radius:var(--radius-md,6px);font:inherit;font-size:14px;line-height:1;cursor:pointer;text-decoration:none;box-sizing:border-box;white-space:nowrap;vertical-align:middle}
.ihui-btn-lg{height:40px;padding:0 32px;gap:8px;font-size:14px}
.ihui-btn-sm{height:32px;padding:0 12px;gap:6px;font-size:12px}
.ihui-btn-xs{height:28px;padding:0 10px;gap:6px;font-size:12px}`

/**
 * 生成带作用域的共享静态按钮 CSS。扩展 content script 注入第三方页面时不能使用全局类名，
 * 传入容器选择器（可逗号分隔多个）后逐选择器加上作用域前缀，避免污染宿主页面。
 */
export function staticHtmlButtonsScopedCss(scopeSelector: string): string {
  const scopes = String(scopeSelector)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (scopes.length === 0) return STATIC_HTML_BUTTONS_CSS
  return STATIC_HTML_BUTTONS_CSS.split('\n')
    .map((line) => {
      const match = /^([^{}]+)\{([\s\S]*)\}$/.exec(line.trim())
      if (!match) return line
      const selectors = (match[1] ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      const scoped = scopes
        .flatMap((scope) => selectors.map((selector) => `${scope} ${selector}`))
        .join(',')
      return `${scoped}{${match[2]}}`
    })
    .join('\n')
}

/** 生成静态按钮几何档的 <style> 标签；CSP 页面可传入 nonce。 */
export function staticHtmlButtonsStyleTag(nonce?: string): string {
  const safeNonce = nonce ? nonce.replace(/[^A-Za-z0-9+/=_-]/g, '') : ''
  const nonceAttr = safeNonce ? ` nonce="${safeNonce}"` : ''
  return `<style ${STATIC_HTML_BUTTONS_ATTR}="${STATIC_HTML_BUTTONS_VERSION}"${nonceAttr}>${STATIC_HTML_BUTTONS_CSS}</style>`
}

/** 判断页面是否已带共享静态按钮样式标签。 */
export function hasStaticHtmlButtonsStyleTag(html: string): boolean {
  return html.includes(`${STATIC_HTML_BUTTONS_ATTR}=`)
}

/** 缺则把共享静态按钮样式标签注入 </head> 前（无 head 则前置），已有则原样返回。 */
export function ensureStaticHtmlButtonsStyleTag(html: string, nonce?: string): string {
  if (hasStaticHtmlButtonsStyleTag(html)) return html
  const tag = staticHtmlButtonsStyleTag(nonce)
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${tag}</head>`) : `${tag}${html}`
}


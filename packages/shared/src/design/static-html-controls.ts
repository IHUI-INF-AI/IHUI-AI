// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 服务端渲染页 / 独立静态 HTML 页的原生按钮与表单控件基座唯一真相源。
 *
 * 这些页面不走 React 组件库,但同样是用户可见端(分享页、制品/分享外壳、报告、导出页、
 * 设计/gen-ui 静态预览与独立下载页)。这里只收敛所有原生 button / input / textarea / select
 * 共用的字体继承、可点击指针、禁用态与键盘焦点环;各页面自身的配色、尺寸、圆角仍由自身
 * 样式覆盖。静态 .html 文件由 scripts/sync-static-html-controls.mjs 写入同一份基座并由守门
 * check-static-html-controls-single-source.mjs 校验零漂移;TS 字符串页直接调用
 * staticHtmlControlsStyleTag() 注入,不得再各自手写 focus/disabled 基座。
 */
export const STATIC_HTML_CONTROLS_VERSION = 'v1'
export const STATIC_HTML_CONTROLS_ATTR = 'data-ihui-static-controls'

export const STATIC_HTML_CONTROLS_CSS = `button,input,textarea,select{font:inherit}
button{cursor:pointer}
button:disabled,input:disabled,textarea:disabled,select:disabled{cursor:not-allowed}
button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{outline:2px solid currentColor;outline-offset:2px}`

/**
 * 生成带作用域的共享控件基座 CSS。扩展 content script 注入第三方页面时不能使用全局裸标签
 * 选择器(会污染宿主页面),传入容器选择器(可逗号分隔多个)后逐选择器加上作用域前缀,
 * 既保持同一份基座规则,又不影响宿主页面其它控件。
 */
export function staticHtmlControlsScopedCss(scopeSelector: string): string {
  const scopes = String(scopeSelector)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (scopes.length === 0) return STATIC_HTML_CONTROLS_CSS
  return STATIC_HTML_CONTROLS_CSS.split('\n')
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

/**
 * 生成共享控件基座的 <style> 标签。需要 CSP nonce 的页面(如制品查看器外壳)传入 nonce,
 * 其余页面无需传参。
 */
export function staticHtmlControlsStyleTag(nonce?: string): string {
  const safeNonce = nonce ? nonce.replace(/[^A-Za-z0-9+/=_-]/g, '') : ''
  const nonceAttr = safeNonce ? ` nonce="${safeNonce}"` : ''
  return `<style data-ihui-static-controls="${STATIC_HTML_CONTROLS_VERSION}"${nonceAttr}>${STATIC_HTML_CONTROLS_CSS}</style>`
}

/** HTML 是否已经带有共享控件基座标签(防止包装器重复注入)。 */
export function hasStaticHtmlControlsStyleTag(html: string): boolean {
  return html.includes(`${STATIC_HTML_CONTROLS_ATTR}=`)
}

/**
 * 幂等确保 HTML 文档/片段带共享控件基座,并放在 <head> 最前面(早于页面自有样式)。
 * 供服务端把任意 HTML 包成文档或向 <head> 注入内容的包装器复用,避免动态控件绕过基座。
 */
export function ensureStaticHtmlControlsStyleTag(html: string, nonce?: string): string {
  if (hasStaticHtmlControlsStyleTag(html)) return html
  const tag = staticHtmlControlsStyleTag(nonce)
  if (/<head\b[^>]*>/i.test(html)) {
    return html.replace(/<head\b[^>]*>/i, (m) => `${m}${tag}`)
  }
  if (/<html\b[^>]*>/i.test(html)) {
    return html.replace(/<html\b[^>]*>/i, (m) => `${m}<head>${tag}</head>`)
  }
  const doctype = /<!doctype[^>]*>/i.exec(html)
  if (doctype) {
    const index = doctype.index + doctype[0].length
    return `${html.slice(0, index)}<head>${tag}</head>${html.slice(index)}`
  }
  return `${tag}${html}`
}

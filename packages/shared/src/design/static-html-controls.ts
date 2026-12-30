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

export const STATIC_HTML_CONTROLS_CSS = `button,input,textarea,select{font:inherit}
button{cursor:pointer}
button:disabled,input:disabled,textarea:disabled,select:disabled{cursor:not-allowed}
button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{outline:2px solid currentColor;outline-offset:2px}`

/**
 * 生成共享控件基座的 <style> 标签。需要 CSP nonce 的页面(如制品查看器外壳)传入 nonce,
 * 其余页面无需传参。
 */
export function staticHtmlControlsStyleTag(nonce?: string): string {
  const safeNonce = nonce ? nonce.replace(/[^A-Za-z0-9+/=_-]/g, '') : ''
  const nonceAttr = safeNonce ? ` nonce="${safeNonce}"` : ''
  return `<style data-ihui-static-controls="${STATIC_HTML_CONTROLS_VERSION}"${nonceAttr}>${STATIC_HTML_CONTROLS_CSS}</style>`
}

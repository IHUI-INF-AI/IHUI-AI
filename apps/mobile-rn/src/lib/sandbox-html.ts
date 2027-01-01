// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// @font-doc — 沙盒 HTML 是独立离线文档面（CSP 仅 font-src data:），内嵌项目 HarmonyOS Sans SC gb2312 woff2 三字重并保留同栈

import { rnLightTokens } from '@ihui/design-tokens'
import { sandboxFontFacesCss } from './sandbox-fonts'

/** 给 AI 技能返回的 HTML 加 CSP 与基础排版样式:禁脚本/禁外网,只允许内联样式与内嵌图片 */
function wrapSandboxHtml(input: string): string {
  const csp =
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; font-src data:;">'
  const baseStyle = `<style>${sandboxFontFacesCss()}html,body{margin:0;padding:16px;background:${rnLightTokens.surface.card};color:${rnLightTokens.text.primary};font-family:'HarmonyOS Sans SC UI','HarmonyOS Sans SC','PingFang SC','Microsoft YaHei',sans-serif;line-height:1.65;word-break:break-word}img{max-width:100%;height:auto}pre{white-space:pre-wrap;overflow-wrap:anywhere}table{border-collapse:collapse;max-width:100%}td,th{border:1px solid ${rnLightTokens.line.container};padding:6px 8px}</style>`
  const headInjection = csp + baseStyle
  if (/<head[^>]*>/i.test(input)) {
    return input.replace(/<head[^>]*>/i, (m) => m + headInjection)
  }
  if (/<html[^>]*>/i.test(input)) {
    return input.replace(/<html[^>]*>/i, (m) => `${m}<head>${headInjection}</head>`)
  }
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${headInjection}</head><body>${input}</body></html>`
}

export { wrapSandboxHtml }

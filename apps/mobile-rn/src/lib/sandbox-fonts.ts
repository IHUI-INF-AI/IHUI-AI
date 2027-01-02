// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 沙盒 HTML 内嵌字体单一口：把项目 API 同源的 4 个完整官方 HarmonyOS Sans SC woff2
// 以 data: URI 装进 @font-face，供 CSP font-src data: 的离线文档预览使用。
import { SANDBOX_FONT_LIGHT_WOFF2_BASE64 } from './sandbox-fonts/light.generated'
import { SANDBOX_FONT_REGULAR_WOFF2_BASE64 } from './sandbox-fonts/regular.generated'
import { SANDBOX_FONT_MEDIUM_WOFF2_BASE64 } from './sandbox-fonts/medium.generated'
import { SANDBOX_FONT_BOLD_WOFF2_BASE64 } from './sandbox-fonts/bold.generated'

const FONT_FAMILY = 'HarmonyOS Sans SC'
const FACES: ReadonlyArray<readonly [string, string]> = [
  ['300', SANDBOX_FONT_LIGHT_WOFF2_BASE64],
  ['400', SANDBOX_FONT_REGULAR_WOFF2_BASE64],
  ['500', SANDBOX_FONT_MEDIUM_WOFF2_BASE64],
  ['600 800', SANDBOX_FONT_BOLD_WOFF2_BASE64],
]

let cachedCss: string | null = null

/** 生成 4 个 @font-face 的 data URI CSS（与 Web 静态页共用同一套完整字库/字重）。 */
function sandboxFontFacesCss(): string {
  if (cachedCss !== null) return cachedCss
  cachedCss = FACES.map(
    ([weight, b64]) =>
      `@font-face{font-family:'${FONT_FAMILY}';src:url('data:font/woff2;base64,${b64}') format('woff2');font-weight:${weight};font-style:normal;font-display:swap}`,
  ).join('')
  return cachedCss
}

export { sandboxFontFacesCss }

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 静态 HTML / 服务端直出页面的项目统一字体单一真相源。
 * 与 Web 全站一致：HarmonyOS Sans SC 四档完整官方字库（Light 300 / Regular 400 / Medium 500 / Bold 600 800）。
 * 页面在哪个源下运行，就从该源的 /fonts/* 取字体（API 服务自己也挂了 /fonts/*）。
 */
export const IHUI_STATIC_FONT_STACK =
  "'HarmonyOS Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif"

/**
 * 导出 / 离线 HTML 使用的公网字体源。
 * 必须走 API 域名 /fonts（响应带 Access-Control-Allow-Origin: * 与 CORP cross-origin），
 * 本地 file:// 打开导出页时才能成功加载；主站 www 的缓存命中响应不保证带 CORS 头。
 */
export const IHUI_OFFLINE_FONT_BASE_URL = 'https://api.aizhs.top/fonts'

export const IHUI_STATIC_FONT_FACES = [
  { file: 'HarmonyOS_SansSC_Light.woff2', weight: '300' },
  { file: 'HarmonyOS_SansSC_Regular.gb2312-l12.woff2', weight: '400' },
  { file: 'HarmonyOS_SansSC_Medium.gb2312-l1.woff2', weight: '500' },
  { file: 'HarmonyOS_SansSC_Bold.gb2312-l1.woff2', weight: '600 800' },
] as const

export function ihuiStaticFontFaceCss(baseUrl = '/fonts'): string {
  const base = String(baseUrl || '/fonts').replace(/\/+$/, '')
  return IHUI_STATIC_FONT_FACES.map(
    (face) =>
      `@font-face{font-family:'HarmonyOS Sans SC';src:url('${base}/${face.file}') format('woff2');font-weight:${face.weight};font-style:normal;font-display:swap}`,
  ).join('')
}

// 独立 HTML / 插件视图 / 制品页常自带 body、标题、按钮的字体声明；统一字体必须用 !important
// 压过页面自带规则，否则注入在 head 顶部会被后面的页面 CSS 反超。代码块与图标字体保留原样；
// kbd 快捷键徽标属于界面文字（Tailwind preflight 会默认给成等宽），随页面正文统一为项目字体。
const IHUI_STATIC_FONT_TEXT_SELECTOR =
  'body :not(pre, pre *, code, code *, samp, samp *, tt, tt *, i[class], [class*="icon"], [class*="Icon"], .fa, .fas, .far, .fab, .material-icons, .material-symbols-outlined, script, style)'

export function ihuiStaticFontOverrideCss(): string {
  return (
    `html,body{font-family:${IHUI_STATIC_FONT_STACK} !important}` +
    `${IHUI_STATIC_FONT_TEXT_SELECTOR}{font-family:${IHUI_STATIC_FONT_STACK} !important}` +
    `svg text{font-family:${IHUI_STATIC_FONT_STACK} !important}`
  )
}

export function ihuiStaticFontsStyleTag(nonce?: string, baseUrl = '/fonts'): string {
  const safeNonce = nonce ? nonce.replace(/[^A-Za-z0-9+/=_-]/g, '') : ''
  const nonceAttr = safeNonce ? ` nonce="${safeNonce}"` : ''
  return `<style data-ihui-fonts="v1"${nonceAttr}>${ihuiStaticFontFaceCss(baseUrl)}${ihuiStaticFontOverrideCss()}</style>`
}

const FONT_STYLE_ATTR = 'data-ihui-fonts="v1"'

/**
 * Canvas 导出/海报绘制前显式加载所需字重：只等 document.fonts.ready 不会加载页面尚未用到的字重，
 * 容易静默落系统字体。加载不到项目字面时显式抛错，禁止无声回退。
 */
export async function loadIhuiProjectFonts(
  text: string,
  weights: readonly string[] = ['400', '500', '600', '700'],
): Promise<void> {
  if (typeof document === 'undefined') return
  const fontSet = document.fonts
  if (!fontSet?.load || !fontSet.ready) return
  const sample = (text || 'IHUI AI 智汇AI').trim().slice(0, 16000) || 'IHUI AI 智汇AI'
  const loaded = await Promise.all(
    weights.map((weight) => fontSet.load(`${weight} 16px ${IHUI_STATIC_FONT_STACK}`, sample)),
  )
  await fontSet.ready
  if (loaded.some((faces) => !faces || faces.length === 0)) {
    throw new Error('项目字体未就绪，已中止导出以避免回退系统字体')
  }
}

export function hasIhuiStaticFontsStyleTag(html: string): boolean {
  return html.includes(FONT_STYLE_ATTR)
}

/** 幂等把统一字体样式放到 <head> 最前面；!important 覆盖页面自带文字字体，代码/图标字体除外。 */
export function ensureIhuiStaticFontsStyleTag(html: string, nonce?: string, baseUrl = '/fonts'): string {
  if (hasIhuiStaticFontsStyleTag(html)) return html
  const tag = ihuiStaticFontsStyleTag(nonce, baseUrl)
  if (/<head\b[^>]*>/i.test(html)) return html.replace(/<head\b[^>]*>/i, (m) => `${m}${tag}`)
  if (/<html\b[^>]*>/i.test(html)) return html.replace(/<html\b[^>]*>/i, (m) => `${m}<head>${tag}</head>`)
  const doctype = /<!doctype[^>]*>/i.exec(html)
  if (doctype) {
    const index = doctype.index + doctype[0].length
    return `${html.slice(0, index)}<head>${tag}</head>${html.slice(index)}`
  }
  return `${tag}${html}`
}

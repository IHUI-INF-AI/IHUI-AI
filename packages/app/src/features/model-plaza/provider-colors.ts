// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 厂商品牌色单一真相源(2026-11-26)。
 *
 * 由 4cdb925c「ModelPlaza 品牌色对接 provider-colors 单一源」引入引用,
 * 但该实现文件当时漏提交 ⇒ origin/main 的 ModelPlazaScreen.tsx:28 悬空 import,
 * TS2307 编译红。本文件补回该单一源,色值取该提交前工作区 PROVIDER_ICONS 的
 * 6 个权威值;外部品牌资产、不随主题变换,不写进 rn-tokens(主题 token 走派生层)。
 *
 * 缺省由调用方回退 baseTokens.gray['400'],这里只登记可确认的厂商 id。
 */
import { rnCssLight } from '@ihui/design-tokens'

export const PROVIDER_BRAND_COLORS: Readonly<Record<string, string>> = Object.freeze({
  openai: '#10A37F',
  anthropic: '#D97757',
  google: '#4285F4',
  cloudflare: '#F38020',
  stepfun: '#E94560',
  nvidia: '#76B900',
})

/** 厂商品牌色块上的首字母固定用白色，不随明暗主题翻转。 */
export const PROVIDER_ICON_FOREGROUND = rnCssLight.white98

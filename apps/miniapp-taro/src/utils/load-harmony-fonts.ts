// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 原生小程序字体统一(2027-01-01 立):把项目 HarmonyOS Sans SC 字库通过
 * Taro.loadFontFace(wx.loadFontFace) 注册进 WebView 渲染层,让原生端不再回退系统字体。
 *
 * 为什么用 https://www.aizhs.top 而不是 aizhs.top / 本地文件:
 * - 2026-07-27 旧实现用 https://aizhs.top/fonts/ 遇 TLS 失败 + 渲染层 ERR_CACHE_MISS,
 *   2027-01-01 实测改走已配好证书与 access-control-allow-origin:* 的 www 域名;
 * - 微信小程序不支持本地 @font-face,wx.loadFontFace 支持 https / Data URL;
 * - 全量 TTF 4MB+ 不能塞包,走项目已发布的三档 gb2312 woff2(Regular/Medium/Bold);
 * - 2027-01-02 实测 www 上 Regular 旧缓存命中的响应缺少 access-control-allow-origin
 *   (Medium/Bold 正常),统一带字库版本 query 换缓存键,保证三档跨域响应都带 CORS 头。
 * 失败静默:字体只是视觉统一,任何加载失败都不能影响小程序启动与功能。
 */
import Taro from '@tarojs/taro'

export const HARMONY_FONT_FAMILY = 'HarmonyOS Sans SC'
const HARMONY_FONT_CACHE_TAG = '?v=20270102'
export const HARMONY_FONT_SOURCES = [
  {
    weight: '400',
    url: `https://www.aizhs.top/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2${HARMONY_FONT_CACHE_TAG}`,
  },
  {
    weight: '500',
    url: `https://www.aizhs.top/fonts/HarmonyOS_SansSC_Medium.gb2312-l1.woff2${HARMONY_FONT_CACHE_TAG}`,
  },
  {
    weight: '700',
    url: `https://www.aizhs.top/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2${HARMONY_FONT_CACHE_TAG}`,
  },
] as const

/** 仅在微信小程序(weapp)注册全局字面;H5 已由 index.html 的 @font-face 提供。 */
export function loadHarmonyFonts(): void {
  if (process.env.TARO_ENV !== 'weapp') return
  if (typeof Taro.loadFontFace !== 'function') return
  for (const font of HARMONY_FONT_SOURCES) {
    try {
      void Taro.loadFontFace({
        global: true,
        family: HARMONY_FONT_FAMILY,
        source: `url("${font.url}")`,
        desc: { weight: font.weight, style: 'normal' },
        fail: () => undefined,
      }).catch(() => undefined)
    } catch {
      // 静默降级:旧基础库不支持或网络失败时保持系统字体栈。
    }
  }
}

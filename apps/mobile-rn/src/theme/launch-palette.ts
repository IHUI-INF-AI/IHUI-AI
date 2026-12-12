// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 启动屏插画调色板(品牌面,不是页面面)。
 *
 * 为什么单独成文件而不是写在 LaunchScreen.tsx 里:
 *   ① R7 口径「颜色只有一个源头」—— 启动屏这 20 个色值原先散在组件内,等于在端内另开
 *      一条色源;集中到 theme/ 下与 glass-bar-surface.ts(玻璃材质色集中处)同一性质,
 *      由 rn-ui-single-source 守门的 R7 白名单放行,消费方只需 import。
 *   ② 这组色**刻意不进 design-tokens**:启动屏是品牌插画,画布色必须与原生启动图逐值相同
 *      (app.json splash.backgroundColor、plugins/withSplash.cjs 的 SPLASH_COLOR /
 *      SPLASH_COLOR_DARK、scripts/regen-app-icons.py 的 SPLASH_BG)。若取 tokens.surface.bg,
 *      水墨皮肤会把它重映射成宣纸色,原生图撤下接 JS 首帧就闪一条色差。
 *   ③ 极光层(violet / ice)与晕影(vignette)是插画材质色,没有对应语义档 —— 硬塞进
 *      tokens 会让"语义档"里混入一次性插画色,下一个人不敢删。
 *
 * 亮暗两套(逐值绑定原生启动图与插画稿):
 *   - canvas:亮 #F5F5F5 / 暗 #0A0A0C
 *   - wordmark / tagline / rule / track / caption:字标与度量线,亮档取墨、暗档取纸
 *   - bar:不定量加载条滑块(品牌紫)
 *   - violet / ice:两层径向渐变(极光)
 *   - vignette:边缘晕影(亮档白、暗档黑)
 *   - halo:呼吸光晕(品牌紫)
 */

/** 亮档画布:与原生开屏图/窗口底色逐值相同(app.json splash.backgroundColor、
 * withSplash.cjs SPLASH_COLOR、regen-app-icons.py 的 SPLASH_BG.light)。 */
const LIGHT_CANVAS = '#F5F5F5'
/** 暗档画布:与 plugins/withSplash.cjs 的 SPLASH_COLOR_DARK、app.json splash.dark 同值 */
const DARK_CANVAS = '#0A0A0C'

export type LaunchPalette = {
  canvas: string
  wordmark: string
  tagline: string
  rule: string
  track: string
  bar: string
  caption: string
  violet: string
  violetOpacity: number
  ice: string
  iceOpacity: number
  vignette: string
  vignetteOpacity: number
  halo: string
  haloOpacity: number
  /** 版面细线:轨道、角标、分区线;亮档取墨、暗档取纸,都比 rule 更轻 */
  orbit: string
  /** 强调点:轨道节点、eyebrow 前的小圆点 */
  accent: string
  /** 背景超大字的水印色,只给 opacity 用 */
  ghost: string
  ghostOpacity: number
  /** 亮档飘带后的墨色台面:把糖果色飘带压回品牌最有力的黑底形态 */
  markPlate: string
  markPlateOpacity: number
  markPlateBorder: string
}

export function paletteFor(dark: boolean): LaunchPalette {
  if (dark) {
    return {
      canvas: DARK_CANVAS,
      wordmark: '#F7F4FF',
      tagline: 'rgba(247,244,255,0.46)',
      rule: 'rgba(247,244,255,0.16)',
      track: 'rgba(247,244,255,0.10)',
      bar: '#C9B8F2',
      caption: 'rgba(247,244,255,0.28)',
      violet: '#8F7BE0',
      violetOpacity: 0.42,
      ice: '#5EA6C8',
      iceOpacity: 0.3,
      vignette: '#000000',
      vignetteOpacity: 0.5,
      halo: '#C9B8F2',
      haloOpacity: 0.28,
      orbit: 'rgba(247,244,255,0.15)',
      accent: '#C9B8F2',
      ghost: '#F7F4FF',
      ghostOpacity: 0.045,
      markPlate: '#08080B',
      markPlateOpacity: 0,
      markPlateBorder: 'transparent',
    }
  }
  return {
    canvas: LIGHT_CANVAS,
    wordmark: '#0B0B0F',
    tagline: 'rgba(11,11,15,0.5)',
    rule: 'rgba(11,11,15,0.14)',
    track: 'rgba(11,11,15,0.1)',
    bar: '#5B4BC4',
    caption: 'rgba(11,11,15,0.36)',
    violet: '#B9A4F0',
    violetOpacity: 0.66,
    ice: '#8FD3EA',
    iceOpacity: 0.52,
    vignette: '#FFFFFF',
    vignetteOpacity: 0.36,
    halo: '#6C5CE7',
    haloOpacity: 0.18,
    orbit: 'rgba(11,11,15,0.16)',
    accent: '#5B4BC4',
    ghost: '#0B0B0F',
    ghostOpacity: 0.035,
    markPlate: '#08080B',
    markPlateOpacity: 1,
    markPlateBorder: 'rgba(255,255,255,0.16)',
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

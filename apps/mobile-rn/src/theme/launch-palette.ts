// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 启动屏插画调色板(品牌面,不是页面面)。
 *
 * 为什么单独成文件而不是写在 LaunchScreen.tsx 里:
 *   ① R7 口径「颜色只有一个源头」—— 启动屏色值集中到 theme/ 下,与 glass-bar-surface.ts
 *      同一性质,由 rn-ui-single-source 守门的 R7 白名单放行,消费方只需 import。
 *   ② 这组色**刻意不进 design-tokens**:启动屏画布色必须与原生启动图逐值相同
 *      (app.json splash.backgroundColor、plugins/withSplash.cjs 的 SPLASH_COLOR /
 *      SPLASH_COLOR_DARK、scripts/regen-app-icons.py 的 SPLASH_BG)。若取 tokens.surface.bg,
 *      水墨皮肤会把它重映射成宣纸色,原生图撤下接 JS 首帧就闪一条色差。
 *   ③ 极光层(violet / ice)、光晕(halo)、品牌卡(markPlate)是插画材质色,没有对应语义档。
 *
 * 四版「品牌卡」只保留这些色:
 *   - canvas:亮 #F5F5F5 / 暗 #0A0A0C(与原生图逐值同色)
 *   - wordmark / tagline / caption:页脚与元信息,亮档取墨、暗档取纸
 *   - track / bar:细进度线
 *   - violet / ice:一条 135° 线性渐变(左上淡紫、右下冰蓝)
 *   - halo:品牌卡背后的呼吸光晕
 *   - markPlate / markPlateBorder:品牌卡底色与细描边(亮档近黑、暗档比页底亮一阶)
 *   - cardText / cardMuted:卡片内的白字与次级白字
 *   - rule:右侧竖排元信息的细竖线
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
  caption: string
  rule: string
  track: string
  bar: string
  violet: string
  violetOpacity: number
  ice: string
  iceOpacity: number
  halo: string
  haloOpacity: number
  /** 右栏黑底:亮档近黑,暗档比页底亮一阶 */
  field: string
  /** 黑栏边缘的一条品牌紫细线 */
  seam: string
  /** 黑栏内的主字与次级字:两档都取纸白 */
  fieldText: string
  fieldMuted: string
  /** 兼容旧字段:与 field 同值,后续版本可删 */
  markPlate: string
  markPlateBorder: string
  cardText: string
  cardMuted: string
}

export function paletteFor(dark: boolean): LaunchPalette {
  if (dark) {
    return {
      canvas: DARK_CANVAS,
      wordmark: '#F7F4FF',
      tagline: 'rgba(247,244,255,0.44)',
      caption: 'rgba(247,244,255,0.30)',
      rule: 'rgba(247,244,255,0.12)',
      track: 'rgba(247,244,255,0.12)',
      bar: '#C9B8F2',
      violet: '#8F7BE0',
      violetOpacity: 0.22,
      ice: '#5EA6C8',
      iceOpacity: 0.12,
      halo: '#C9B8F2',
      haloOpacity: 0.3,
      field: '#141419',
      seam: '#6A58C8',
      fieldText: '#F7F4FF',
      fieldMuted: 'rgba(247,244,255,0.42)',
      markPlate: '#141419',
      markPlateBorder: 'rgba(255,255,255,0.10)',
      cardText: '#F7F4FF',
      cardMuted: 'rgba(247,244,255,0.40)',
    }
  }
  return {
    canvas: LIGHT_CANVAS,
    wordmark: '#0B0B0F',
    tagline: 'rgba(11,11,15,0.46)',
    caption: 'rgba(11,11,15,0.34)',
    rule: 'rgba(11,11,15,0.12)',
    track: 'rgba(11,11,15,0.10)',
    bar: '#5B4BC4',
    violet: '#B9A4F0',
    violetOpacity: 0.16,
    ice: '#8FD3EA',
    iceOpacity: 0.1,
    halo: '#6C5CE7',
    haloOpacity: 0.2,
    field: '#08080B',
    seam: '#5B4BC4',
    fieldText: '#F7F4FF',
    fieldMuted: 'rgba(247,244,255,0.42)',
    markPlate: '#08080B',
    markPlateBorder: 'rgba(255,255,255,0.14)',
    cardText: '#F7F4FF',
    cardMuted: 'rgba(247,244,255,0.44)',
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

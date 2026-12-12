// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 启动屏调色板(品牌面,不是页面面)。
 *
 * 为什么单独成文件而不是写在 LaunchScreen.tsx 里:
 *   ① R7 口径「颜色只有一个源头」—— 启动屏色值集中到 theme/ 下,与 glass-bar-surface.ts
 *      同一性质,由 rn-ui-single-source 守门的 R7 白名单放行,消费方只需 import。
 *   ② 这组色**刻意不进 design-tokens**:启动屏画布色必须与原生启动图逐值相同
 *      (app.json splash.backgroundColor、plugins/withSplash.cjs 的 SPLASH_COLOR /
 *      SPLASH_COLOR_DARK、scripts/regen-app-icons.py 的 SPLASH_BG)。若取 tokens.surface.bg,
 *      水墨皮肤会把它重映射成宣纸色,原生图撤下接 JS 首帧就闪一条色差。
 *
 * 九版「折页」只保留这些色:
 *   - canvas:整页画布,亮 #F5F5F5 / 暗 #0A0A0C(与原生图逐值同色)
 *   - paperTop / paperBottom:纸面自上而下的极轻冷暖过渡,给平面一点空气
 *   - wordmark / tagline:字标与主张
 *   - field:右下折面(亮档近黑;暗档石墨灰,比页底亮一阶)
 *   - foldBack:折面贴着折痕的一条背纸,做出纸的厚度
 *   - foldShadow:折痕投在纸面上的软影,只做三层低透明度
 *   - seam:品牌紫,仅作不支持渐变时的兜底折痕
 */

/** 亮档画布:与原生开屏图/窗口底色逐值相同(app.json splash.backgroundColor、
 * withSplash.cjs SPLASH_COLOR、regen-app-icons.py 的 SPLASH_BG.light)。 */
const LIGHT_CANVAS = '#F5F5F5'
/** 暗档画布:与 plugins/withSplash.cjs 的 SPLASH_COLOR_DARK、app.json splash.dark 同值 */
const DARK_CANVAS = '#0A0A0C'

/** 品牌飘带渐变:青 → 薰衣草 → 粉。LaunchMark 与启动屏折痕共用同一组色(品牌图形色,不进 design-tokens)。 */
export const RIBBON_GRADIENT = ['#BCE2EC', '#DFD2F1', '#E7DBF9'] as const

export type LaunchPalette = {
  canvas: string
  paperTop: string
  paperBottom: string
  wordmark: string
  tagline: string
  /** 右下折面:亮档近黑,暗档石墨灰 */
  field: string
  /** 折面靠折痕一侧的受光色,只差一阶 */
  fieldEdge: string
  /** 折痕内侧的背纸 */
  foldBack: string
  /** 折痕投在纸面上的软影 */
  foldShadow: string
  /** 品牌紫,仅作渐变折痕的兜底 */
  seam: string
}

export function paletteFor(dark: boolean): LaunchPalette {
  if (dark) {
    return {
      canvas: DARK_CANVAS,
      paperTop: '#0C0C0F',
      paperBottom: '#08080A',
      wordmark: '#F7F4FF',
      tagline: 'rgba(247,244,255,0.68)',
      field: '#17171B',
      fieldEdge: '#1F1C27',
      foldBack: '#232329',
      foldShadow: '#000000',
      seam: '#6A58C8',
    }
  }
  return {
    canvas: LIGHT_CANVAS,
    paperTop: '#F7F7F8',
    paperBottom: '#EFEFF2',
    wordmark: '#0B0B0F',
    tagline: 'rgba(11,11,15,0.68)',
    field: '#08080B',
    fieldEdge: '#14121C',
    foldBack: '#1C1C21',
    foldShadow: '#0B0B0F',
    seam: '#5B4BC4',
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 启动屏调色板(品牌面,不是页面面)。
 *
 * 十三版「克劳德式极简」只保留 8 个值:
 *   - canvas / paperTop: 必须与原生开屏图逐值相同,否则原生图撤下接 JS 首帧会闪色差
 *   - paperBottom: 只做一层极轻的纸面过渡,不承担结构
 *   - mark / wordmark: 亮档墨色、暗档暖白,飘带与字标同色
 *   - tagline / rule: 小字与底部发丝线
 *   - accent: 字标右侧那一颗 4dp 小方点,全屏唯一的彩色
 *
 * 这组色刻意不进 design-tokens:启动屏画布色必须与原生开屏图逐值相同
 * (app.json splash.backgroundColor、plugins/withSplash.cjs 的 SPLASH_COLOR /
 * SPLASH_COLOR_DARK、scripts/regen-app-icons.py 的 SPLASH_BG)。
 */

/** 亮档画布:与原生开屏图/窗口底色逐值相同。 */
const LIGHT_CANVAS = '#F5F5F5'
/** 暗档画布:与 plugins/withSplash.cjs 的 SPLASH_COLOR_DARK、app.json splash.dark 同值。 */
const DARK_CANVAS = '#0A0A0C'

/** 品牌飘带渐变:青 → 薰衣草 → 粉。仅在 LaunchMark 不传 color 时作为兜底。 */
export const RIBBON_GRADIENT = ['#BCE2EC', '#DFD2F1', '#E7DBF9'] as const

export type LaunchPalette = {
  canvas: string
  paperTop: string
  paperBottom: string
  mark: string
  wordmark: string
  tagline: string
  rule: string
  accent: string
}

export function paletteFor(dark: boolean): LaunchPalette {
  if (dark) {
    return {
      canvas: DARK_CANVAS,
      paperTop: '#0A0A0C',
      paperBottom: '#111114',
      mark: '#F2EEE7',
      wordmark: '#F2EEE7',
      tagline: '#8C877F',
      rule: 'rgba(242,238,231,0.18)',
      accent: '#A99BFF',
    }
  }
  return {
    canvas: LIGHT_CANVAS,
    paperTop: '#F5F5F5',
    paperBottom: '#EFECE5',
    mark: '#161616',
    wordmark: '#161616',
    tagline: '#6F6A62',
    rule: 'rgba(22,22,22,0.16)',
    accent: '#8B7CFF',
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

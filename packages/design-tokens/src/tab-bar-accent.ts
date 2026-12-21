// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌‌​‌‍‍​‌​​​​‌‍‍‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍‌​‌​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * TabBar 选中态三色「无外圈轻立体」图标色阶唯一真相源。
 *
 * 2026-12-19 李总定稿「天蓝 / 浅紫 / 牙黄」「重点在图标上，做出 3D 感」，
 * 同日改为无外圈描边方案；RN 端 TabBar 只读取本表，不再在端内手写十六进制。
 *
 * 取值原则：
 *   - 底托统一用中性灰(surface.muted / surface.card，跟随主题)，不染彩色；
 *   - 选中图标用实心同色渐变填充，底部垫深一档厚度边，内部用更细浅色雕线勾回 lucide 细节；
 *   - 暗色档单独一套深色釉面填充 + 稍深底缘，避免在深底发闷。
 */
export type TabBarAccentTone = 'sky' | 'lavender' | 'butter'

export interface TabBarAccentPaletteEntry {
  /** 实心釉面填充的 SVG 渐变顶部（受光面） */
  fillFrom: string
  /** 填充渐变中段过渡色 */
  fillMid: string
  /** 填充渐变底部（背光面） */
  fillTo: string
  /** 底部厚度边的深色（低透明度使用，只露底缘） */
  edge: string
  /** 底部厚度边透明度 */
  edgeOpacity: number
  /** 内部浅色雕线的同色系极浅色 */
  highlight: string
  /** 内部浅色雕线透明度 */
  highlightOpacity: number
}

export const TAB_BAR_ACCENT_COLORS: Record<'light' | 'dark', Record<TabBarAccentTone, TabBarAccentPaletteEntry>> = {
  light: {
    sky: {
      fillFrom: '#D2F7FF',
      fillMid: '#4FD2FF',
      fillTo: '#1196FF',
      edge: '#085FCC',
      edgeOpacity: 0.68,
      highlight: '#F4FCFF',
      highlightOpacity: 0.55,
    },
    lavender: {
      fillFrom: '#EFE4FF',
      fillMid: '#AE87FF',
      fillTo: '#7450FF',
      edge: '#482BC4',
      edgeOpacity: 0.68,
      highlight: '#FCF8FF',
      highlightOpacity: 0.55,
    },
    butter: {
      fillFrom: '#FBEDAA',
      fillMid: '#E2CA75',
      fillTo: '#C9A63F',
      edge: '#917526',
      edgeOpacity: 0.68,
      highlight: '#FFF9DF',
      highlightOpacity: 0.42,
    },
  },
  dark: {
    sky: {
      fillFrom: '#B9EEFF',
      fillMid: '#57D0FF',
      fillTo: '#1E96F0',
      edge: '#0B4C82',
      edgeOpacity: 0.75,
      highlight: '#F2FCFF',
      highlightOpacity: 0.52,
    },
    lavender: {
      fillFrom: '#E4D5FF',
      fillMid: '#AE8CFF',
      fillTo: '#7757F0',
      edge: '#3A2390',
      edgeOpacity: 0.75,
      highlight: '#FBF8FF',
      highlightOpacity: 0.52,
    },
    butter: {
      fillFrom: '#AC954B',
      fillMid: '#8E7835',
      fillTo: '#6F5A1E',
      edge: '#2A2107',
      edgeOpacity: 0.72,
      highlight: '#FFF2CA',
      highlightOpacity: 0.34,
    },
  },
}

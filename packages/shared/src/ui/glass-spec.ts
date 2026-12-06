// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 顶/底标签栏玻璃材质唯一源(RN / 小程序 / 共享 TabBar 共用)。
 *
 * 2026-12-04 用户定案:全项目取消玻璃态,只保留 RN 端与小程序的
 * 顶部标签栏、底部菜单栏玻璃。内容面、卡片、弹层、AI 面板、Switch
 * 一律实底,不得再引用本文件;控件玻璃材质已删除。
 *
 * 2026-12-06 用户追加**唯一例外**:网络连通性提示浮层(三端同一形态)与顶部标签栏
 * 同一套液态玻璃 —— RN 直接用 `theme/glass-bar-surface` 的 `GLASS_BAR_SURFACE`,
 * 小程序用 `constants/glass-bar-surface` 的 `glassChipSurface`,Web 取
 * `--color-glass-bg` + 24px 背景模糊。它是**状态提示**而非内容弹层;
 * 此例外不覆盖其他 toast / dialog / drawer / 卡片,别处仍按 12-04 的实底规矩办。
 */

/** 唯一允许的玻璃模糊档位:bar(顶/底标签栏)。 */
export const GLASS_BLUR_PX = {
  bar: 32,
} as const

export type GlassTier = keyof typeof GLASS_BLUR_PX

/** 原生端 expo-blur 的 intensity(0-100,与 px 半径不同量纲);仅标签栏使用。 */
export const GLASS_BAR_BLUR_INTENSITY = {
  light: 80,
  dark: 74,
} as const

/** 给 CSS `backdrop-filter` / `-webkit-backdrop-filter` 用的完整值。 */
export function glassBlurFilter(tier: GlassTier): string {
  return `blur(${GLASS_BLUR_PX[tier]}px)`
}

/** React / 小程序内联 style 的成对写法;只供顶/底标签栏。 */
export function glassBlurStyle(tier: GlassTier): {
  backdropFilter: string
  WebkitBackdropFilter: string
} {
  const value = glassBlurFilter(tier)
  return { backdropFilter: value, WebkitBackdropFilter: value }
}

/**
 * 顶/底标签栏玻璃面 token 归口说明:
 * 背景取 `--color-glass-bg`,描边取 `--color-stroke-default`,圆角取 `radius.xl`,
 * 投影取 `elevation.lg`,模糊取 {@link GLASS_BLUR_PX.bar};具体值仍在 design-tokens。
 */

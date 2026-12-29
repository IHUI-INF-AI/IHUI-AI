// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 图标按钮尺寸档表 — 全项目图标按钮尺寸的唯一真相源(2026-12-30 四档定稿)。
 *
 * 四档(容器 / 图标):xs 28/16、sm 32/16、lg 36/16、xl 40/20;圆角统一 rounded-md。
 * Button 的 icon-xs/icon/icon-lg/icon-xl、IconButton、CloseButton 逐档引用本表,
 * 不再另写尺寸,也不再保留 3xs/2xs 等旧档或兼容常量。
 */

export const ICON_BUTTON_SIZES = {
  xs: { box: 'h-7 w-7', icon: 'h-4 w-4', svg: '' },
  sm: { box: 'h-8 w-8', icon: 'h-4 w-4', svg: '' },
  lg: { box: 'h-9 w-9', icon: 'h-4 w-4', svg: '' },
  xl: { box: 'h-10 w-10', icon: 'h-5 w-5', svg: '[&_svg]:size-5' },
} as const

/** 档名(四档) */
export type IconButtonTierName = keyof typeof ICON_BUTTON_SIZES

/** 图标按钮基础类名(尺寸之外共享的视觉) */
export const ICON_BUTTON_BASE_CLASS =
  'inline-flex shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus disabled:pointer-events-none disabled:opacity-50'

/** 主行动图标按钮(发送/停止/Steer)基础类名 — 尺寸同源 sm 档(32×32),方形 CTA 档 */
export const ICON_BUTTON_ACTION_BASE_CLASS = `inline-flex ${ICON_BUTTON_SIZES.sm.box} items-center justify-center rounded-md transition-colors`

/** 主行动图标按钮禁用态(空输入等不可发送时置灰) */
export const ICON_BUTTON_ACTION_DISABLED_CLASS =
  'cursor-not-allowed bg-muted text-muted-foreground/50'

/** 完整容器类名(基础 + 尺寸档,默认 sm 32×32;直接接收四档名 xs/sm/lg/xl) */
export function iconButtonClasses(size: IconButtonTierName = 'sm'): string {
  return `${ICON_BUTTON_BASE_CLASS} ${ICON_BUTTON_SIZES[size].box}`
}

/** 图标类名(随尺寸档,默认 sm) */
export function iconButtonIconClasses(size: IconButtonTierName = 'sm'): string {
  return ICON_BUTTON_SIZES[size].icon
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

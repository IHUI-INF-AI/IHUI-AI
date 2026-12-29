// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 图标按钮尺寸档表 — 全项目图标按钮尺寸的**唯一真相源**。
 *
 * 2026-12-13 重构成「一份表、两个组件共用」:
 *   此前 <IconButton>(本文件) 与 <Button size="icon-*">(button.tsx 的 cva size 表)
 *   **各写一份**档位 —— 24/32/40 两处重复声明、28/36 只在 Button 那侧有。
 *   两份平行表的直接后果是「同一高度只有一种组件能给」,以及新增档必然漂移。
 *   现在五档只在这里定义一次,Button 的 icon-* 逐档引用本表的 box/svg 字段。
 *
 * 2026-12-30 高度收编为四档 28/32/36/40(容器px):3xs 旧档并入 28(保留旧名作同高兼容别名):
 *   3xs  28 / 16 (57%)   行内密集工具条、表格行、嵌套项(原 24 并入 28)
 *   2xs  28 / 16 (57%)   与 Button 的 xs 同高,工具栏次级动作
 *   sm   32 / 16 (50%)   默认档 —— 工具栏、对话框关闭
 *   lg   36 / 16 (44%)   与同排 default 高按钮齐平(运行时"硬停"类)
 *   xl   40 / 20 (50%)   浮在图片上的翻页钮(32 太小按不准、48 会盖画面)
 *
 * 字段说明:
 *   box  = 容器类名
 *   icon = 图标类名,**直接给子元素**(IconButton 的 cloneElement 用)
 *   svg  = 图标类名,**父级选择器形态**(Button 的 [&_svg]:size-* 用);
 *          空串 = 继承 Button 基座的 [&_svg]:size-4(即 16px)
 *
 * 消费方式:
 *   - React: import { IconButton } from '@ihui/ui-react'  → <IconButton size="compact" />
 *   - React: import { Button } from '@ihui/ui-react'      → <Button size="icon-3xs" />
 *   - 仅要类名: import { ICON_BUTTON_SIZES } from '@ihui/design-tokens'
 */

export const ICON_BUTTON_SIZES = {
  '3xs': { box: 'h-7 w-7', icon: 'h-4 w-4', svg: '' },
  '2xs': { box: 'h-7 w-7', icon: 'h-4 w-4', svg: '' },
  sm: { box: 'h-8 w-8', icon: 'h-4 w-4', svg: '' },
  lg: { box: 'h-9 w-9', icon: 'h-4 w-4', svg: '' },
  xl: { box: 'h-10 w-10', icon: 'h-5 w-5', svg: '[&_svg]:size-5' },
} as const

/** 档名(五档) */
export type IconButtonTierName = keyof typeof ICON_BUTTON_SIZES

/**
 * IconButton 组件对外的 size 三档 —— 与上表五档的别名映射。
 * 保留 default/compact/large 三个名字是为了不破坏 81 处既有调用;
 * 名字只是别名,值与上表同源(compact→3xs / default→sm / large→xl)。
 */
export const ICON_BUTTON_SIZE_ALIAS = {
  default: 'sm',
  compact: '3xs',
  large: 'xl',
} as const

/** IconButton 组件接受的 size 档 */
export type IconButtonSize = keyof typeof ICON_BUTTON_SIZE_ALIAS

/** 图标按钮容器类名(default 档,32×32) — 向后兼容别名 */
export const ICON_BUTTON_SIZE = ICON_BUTTON_SIZES.sm.box

/** 图标按钮内图标类名(default 档,16×16) — 向后兼容别名 */
export const ICON_BUTTON_ICON_SIZE = ICON_BUTTON_SIZES.sm.icon

/** 图标按钮基础类名(尺寸之外共享的视觉) */
export const ICON_BUTTON_BASE_CLASS =
  'inline-flex shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus disabled:pointer-events-none disabled:opacity-50'

/** 主行动图标按钮(发送/停止/Steer)基础类名 — 尺寸同源 ICON_BUTTON_SIZE,方形 CTA 档 */
export const ICON_BUTTON_ACTION_BASE_CLASS = `inline-flex ${ICON_BUTTON_SIZE} items-center justify-center rounded-md transition-colors`

/** 主行动图标按钮禁用态(空输入等不可发送时置灰) */
export const ICON_BUTTON_ACTION_DISABLED_CLASS =
  'cursor-not-allowed bg-muted text-muted-foreground/50'

/** 完整容器类名(基础 + 尺寸档,默认 default 32×32) */
export function iconButtonClasses(size: IconButtonSize = 'default'): string {
  return `${ICON_BUTTON_BASE_CLASS} ${ICON_BUTTON_SIZES[ICON_BUTTON_SIZE_ALIAS[size]].box}`
}

/** 图标类名(随尺寸档,默认 default) */
export function iconButtonIconClasses(size: IconButtonSize = 'default'): string {
  return ICON_BUTTON_SIZES[ICON_BUTTON_SIZE_ALIAS[size]].icon
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

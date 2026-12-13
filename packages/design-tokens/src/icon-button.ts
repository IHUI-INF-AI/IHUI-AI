// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 图标按钮统一样式 token — 全项目图标按钮尺寸/交互单一真相源
 *
 * 2026-09-17 定稿(用户指令):全项目图标按钮以 **32×32 为默认档**,
 * 收敛掉历史上 sm/md 多档并存(28/32 两档曾导致关闭按钮与图标按钮不一致)。
 *
 * 2026-12-11 修订(用户授权「按最优建议执行」):承认 **两档制**——
 * 现实里表格行/侧栏嵌套项/密集工具条有 24px 图标按钮 56 处、20px 20 处、16px 12 处,
 * 一刀切改成 32px 会把紧凑容器整体撑宽(坏影响)。故:
 *   - default 32×32:默认档,用于工具栏/对话框关闭/主界面
 *   - compact 24×24:行内紧凑档,只用于表格行、嵌套项、密集列表
 * 20px/16px 不在档内,须收编到 compact 或 default,不得新起第三档。
 *
 * 规范:
 * - default 容器 h-8 w-8,图标 h-4 w-4;compact 容器 h-6 w-6,图标 h-3.5 w-3.5
 * - 默认态无背景(纯图标 + muted-foreground),hover/active 用 bg-accent 高亮
 * - CloseButton 与 Button 组件 icon 档全部同源本文件
 *
 * 消费方式:
 * - React:import { IconButton } from '@ihui/ui-react',<IconButton size="compact" />
 * - 仅要类名:import { ICON_BUTTON_SIZES, ICON_BUTTON_SIZE, ICON_BUTTON_ICON_SIZE } from '@ihui/design-tokens'
 *
 * 主行动档(2026-10-08 用户指令):发送/停止/Steer 等 CTA 图标按钮收编本文件,
 * 尺寸同源 default 档;差异仅保留 rounded-md 方形(2026-09-30 用户规则:禁止圆形发送按钮)与状态配色块(消费点给)。
 */

/** 图标按钮尺寸档表:default 32×32(默认)、compact 24×24(行内紧凑)、large 40×40(浮层翻页) */
export const ICON_BUTTON_SIZES = {
  default: { box: 'h-8 w-8', icon: 'h-4 w-4' },
  compact: { box: 'h-6 w-6', icon: 'h-3.5 w-3.5' },
  // 2026-12-13 立档后又同日删除:28×28 曾为 work-panel 的 ToolbarButton 而立(它靠
  // `h-7 w-7` 在调用点硬覆盖,§4 禁止)。同日 ToolbarButton 整体迁到 <Button> 的
  // icon-muted 变体 + icon-2xs 档(28px,与 xs 同高同图标 16px),本档因此 0 消费 ——
  // 按 §4「新增角色必须同笔有消费方」的反面删除,不留孤儿档。
  // 28px 需求现在只有一个家:@ihui/ui-react 的 Button `size="icon-2xs"`。
  // 2026-12-13 立档:40×40。此前 40px 的图标钮只能靠 className="h-10 w-10"
  // 在调用点硬覆盖(AGENTS §4 明令禁止 className 覆盖高度)。web 端实测有两处
  // 真实需求:分享页图片浮层的左右翻页钮 —— 压在照片上,32 太小按不准、
  // 48 会盖住画面,40 是这类「浮在图片上的翻页」的常用档。
  large: { box: 'h-10 w-10', icon: 'h-5 w-5' },
} as const

/** 图标按钮尺寸档名 */
export type IconButtonSize = keyof typeof ICON_BUTTON_SIZES

/** 图标按钮容器类名(default 档,32×32) — 向后兼容别名 */
export const ICON_BUTTON_SIZE = ICON_BUTTON_SIZES.default.box

/** 图标按钮内图标类名(default 档,16×16) — 向后兼容别名 */
export const ICON_BUTTON_ICON_SIZE = ICON_BUTTON_SIZES.default.icon

/** 图标按钮基础类名(尺寸之外共享的视觉) */
export const ICON_BUTTON_BASE_CLASS =
  'inline-flex shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus disabled:pointer-events-none disabled:opacity-50'

/** 主行动图标按钮(发送/停止/Steer)基础类名 — 尺寸同源 ICON_BUTTON_SIZE,方形 CTA 档 */
export const ICON_BUTTON_ACTION_BASE_CLASS = `inline-flex ${ICON_BUTTON_SIZE} items-center justify-center rounded-md transition-colors`

/** 主行动图标按钮禁用态(空输入等不可发送时置灰) */
export const ICON_BUTTON_ACTION_DISABLED_CLASS =
  'cursor-not-allowed bg-muted text-muted-foreground/50'

/** 完整容器类名(基础 + 尺寸档,默认 default 32×32) */
export function iconButtonClasses(size: IconButtonSize = 'default'): string {
  return `${ICON_BUTTON_BASE_CLASS} ${ICON_BUTTON_SIZES[size].box}`
}

/** 图标类名(随尺寸档,默认 default) */
export function iconButtonIconClasses(size: IconButtonSize = 'default'): string {
  return ICON_BUTTON_SIZES[size].icon
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

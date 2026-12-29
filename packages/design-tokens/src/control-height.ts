// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 控件高度档位唯一真相源(按钮 / 输入框 / chip / 分页器)。
 *
 * 立因:按钮高度此前在共享屏、RN 壳、确认弹层各写一个数(50/48/46/42/40/38/34/32…),
 * 同一枚「主按钮」在不同屏相差 6px;提现页的 50 与项目无障碍档 44 也对不上。
 *
 * 取值:4px 网格,只保留 5 档;数值全部落在既有几何档上:
 *  - mini 24   —— 分页器/极小 chip(触控场景不单独使用)
 *  - compact 32 —— 小 chip / 工具行按钮(= GEOMETRY_PX.controlBox)
 *  - regular 36 —— 常规 chip / 行内按钮(= GEOMETRY_PX.tapBox)
 *  - medium 40 —— 桌面表单/工具条中档
 *  - touch 44  —— 主按钮、输入框、确认按钮(= GEOMETRY_PX.touchTarget,无障碍最小边)
 *
 * 消费:RN / 共享包 `rnControlHeight.touch`;小程序 rpx 场景 `taroControlHeight.touch`。
 * 禁止在端内再写 `height: 50` 这类第二份真相。
 */
import { GEOMETRY_PX, TARO_RPX_PER_PX } from './geometry.js'

export const CONTROL_HEIGHT = {
  mini: 24,
  compact: GEOMETRY_PX.controlBox,
  regular: GEOMETRY_PX.tapBox,
  medium: 40,
  touch: GEOMETRY_PX.touchTarget,
} as const

export type ControlHeightStep = keyof typeof CONTROL_HEIGHT

/**
 * 按钮高度四档唯一真相源(2026-12-30 全项目按钮高度整合):
 * xs 28 / sm 32 / default 36 / lg 40。全端 Button/IconButton 的物理高度只允许这四档,
 * 旧档名(mini/2xs/regular/md/touch/xl/2xl/3xl 等)仅作为映射到同高四档的兼容别名。
 * 与 CONTROL_HEIGHT(输入框/chip 控件)分开,不动输入框与 44px 触控令牌。
 */
export const BUTTON_HEIGHT = { xs: 28, sm: 32, default: 36, lg: 40 } as const

/** 按钮四档水平内边距(px)唯一源,与 Web Button size 类 px-2.5/px-3/px-4/px-8 一一对应。 */
export const BUTTON_PADDING_X = { xs: 10, sm: 12, default: 16, lg: 32 } as const

/** 按钮四档图标与文字间距(px)唯一源,与 Web gap-1.5/gap-2 一一对应。 */
export const BUTTON_GAP = { xs: 6, sm: 6, default: 8, lg: 8 } as const

export type ButtonHeightStep = keyof typeof BUTTON_HEIGHT

/** RN / 共享包侧消费入口:StyleSheet 里写 `height: rnControlHeight.touch` */
export const rnControlHeight = CONTROL_HEIGHT

/** 小程序侧消费入口:`height: rpx(taroControlHeight.touch)` */
export const taroControlHeight = Object.fromEntries(
  Object.entries(CONTROL_HEIGHT).map(([step, px]) => [step, px * TARO_RPX_PER_PX]),
) as Record<ControlHeightStep, number>
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

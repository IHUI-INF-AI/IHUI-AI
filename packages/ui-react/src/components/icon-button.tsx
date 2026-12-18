// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * IconButton — 全项目统一图标按钮的**组件形态**之一
 *
 * 2026-12-13 起,尺寸不再由本组件独有:@ihui/design-tokens 的 ICON_BUTTON_SIZES
 * 是全项目**唯一**的图标按钮尺寸表,<Button size="icon-*"> 与本组件都引用它。
 * 本组件的 default/compact/large 只是 32/24/40 三个别名(映射见 ICON_BUTTON_SIZE_ALIAS)。
 *
 * 历史:
 * 2026-09-17 用户指令:图标按钮以 32×32 为默认档,本组件不开放任意尺寸。
 * 2026-12-11 用户授权:承认两档制 —— default 32×32 / compact 24×24,
 * compact 只用于表格行、嵌套项、密集列表;20px/16px 须收编到这两档,不得新起第三档。
 * 2026-12-13 增 large 40×40(浮在图片上的翻页钮)。
 * 2026-12-13 收编为 <Button size="icon-*" variant="icon-muted"> 的薄壳 —— 不再自画一套外观,
 * 焦点环 / 禁用透明度 / 图标尺寸全部由 Button 基座承担;全项目图标按钮只剩一份实现。
 *
 * 何时仍用本组件而非直接写 Button:调用方需要「同一处代码里换尺寸档」或
 * 需要 cloneElement 把自定义类写进子图标(Button 的 [&_svg]:size-* 父级选择器会压过子元素覆盖)。
 */
import * as React from 'react'
import {
  iconButtonClasses,
  ICON_BUTTON_SIZE_ALIAS,
  type IconButtonSize,
} from '@ihui/design-tokens'
import { cn } from '../lib/utils'
import { Button } from './button'

/**
 * 旧三档 → Button 的 icon-* 档:由 ICON_BUTTON_SIZE_ALIAS 单源派生(不再本地抄一份映射表)。
 * default → sm(32) / compact → 3xs(24) / large → xl(40)。
 */
const buttonSizeOf = (size: IconButtonSize) =>
  `icon-${ICON_BUTTON_SIZE_ALIAS[size]}` as 'icon-sm' | 'icon-3xs' | 'icon-xl'

export type IconButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  /** 尺寸档:default 32×32(默认) / compact 24×24(行内紧凑) / large 40×40(浮层翻页) */
  size?: IconButtonSize
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, children, type = 'button', size = 'default', ...props }, ref) => (
    <Button
      ref={ref}
      type={type}
      variant="icon-muted"
      size={buttonSizeOf(size)}
      className={cn(iconButtonClasses(size), className)}
      {...props}
    >
      {children}
    </Button>
  ),
)
IconButton.displayName = 'IconButton'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

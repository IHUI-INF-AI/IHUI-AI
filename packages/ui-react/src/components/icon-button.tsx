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
 *
 * 与 <Button size="icon-*"> 的差别只剩「图标尺寸怎么落到子元素上」:
 *   本组件用 cloneElement 把 icon 类直接写进子元素(可被调用方自定义覆盖);
 *   Button 用 [&_svg]:size-* 父级选择器(会压过子元素自定义,这是二者机制上的真实差异)。
 * 尺寸之外的自定义类(定位/状态高亮等)走 className 合并。
 */
import * as React from 'react'
import { iconButtonClasses, iconButtonIconClasses, type IconButtonSize } from '@ihui/design-tokens'
import { cn } from '../lib/utils'

export type IconButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  /** 尺寸档:default 32×32(默认) / compact 24×24(行内紧凑) / large 40×40(浮层翻页) */
  size?: IconButtonSize
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, children, type = 'button', size = 'default', ...props }, ref) => (
    <button ref={ref} type={type} className={cn(iconButtonClasses(size), className)} {...props}>
      {React.Children.map(children, (child) => {
        if (React.isValidElement<{ className?: string }>(child)) {
          const cls = child.props.className
          return React.cloneElement(child as React.ReactElement<{ className?: string }>, {
            className: cn(iconButtonIconClasses(size), cls),
          })
        }
        return child
      }) ?? null}
    </button>
  ),
)
IconButton.displayName = 'IconButton'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

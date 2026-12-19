// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { cn } from '../lib/utils'
import {
  INPUT_BORDER_WIDTH_PX,
  INPUT_HEIGHT_PX,
  INPUT_PADDING_X_PX,
  INPUT_RADIUS_TIER,
  INPUT_TEXT_TIER,
} from '@ihui/shared/ui/input-spec'
import { fieldFocusRingClass, useInInputShell } from './input'

/**
 * 原生下拉选择基座(2026-12-15 补):与 Input/Textarea 同源几何的薄壳。
 *
 * 定位(三层 select 出口,按交互复杂度选,不是第二套业务组件):
 *  - `NativeSelect`(本件):原生 `<select>` 的样式基座。**完整保留原生协议** ——
 *    `value/defaultValue`、`onChange(e.target.value)`、`<option>/<optgroup>` children、
 *    `ref`、`required`、表单校验与自动填充全部按浏览器原生行为工作;适合后台大量
 *    简单枚举筛选/表单字段,迁移时零受控协议改写。
 *  - `@/components/form` 的 `Select`:需要 label/错误文案/字数辅助、搜索、多选、
 *    异步 options 数据驱动的复合字段。
 *  - `@ihui/ui-react` 的 Radix `Select/SelectTrigger/SelectContent/...` 家族:
 *    需要自定义弹层、图标、分组与同页 Radix 表单交互时使用(回调是 onValueChange,
 *    与原生 onChange 不同,不能机械互换)。
 *
 * 与 Input 的机制差异(逐条登记):
 *  - 不做 `appearance-none`、不内置自定义箭头背景:存量调用方 className 常自带箭头
 *    背景图,强制自定义箭头会与旧背景叠加成双箭头;保留浏览器原生箭头可做到零视觉
 *    回归。后续若要统一自定义箭头,只改本件一处(并同步清洗调用方旧背景类)。
 *  - 不写 `file:*` 通道(那是文件选择按钮的伪元素)。
 *  - 固定高 h-9 只适用于单选;`multiple` / 带 `size` 的列表框不应使用本固定高,
 *    这类场景继续用原生标签并在门内显式豁免或单独适配。
 *  - 其余四档(圆角 md / 横距 12 / 字号 sm / 边框宽 1)、描边色、透明底、投影、
 *    focus 环、disabled 通道与 Input/Textarea 完全一致;调用方 className 经 cn 覆盖。
 */
const HEIGHT_CLASS: Record<number, string> = { 36: 'h-9' }
const RADIUS_CLASS: Record<typeof INPUT_RADIUS_TIER, string> = { md: 'rounded-md' }
const PADDING_X_CLASS: Record<number, string> = { 12: 'px-3' }
const TEXT_CLASS: Record<typeof INPUT_TEXT_TIER, string> = { sm: 'text-sm' }
const BORDER_WIDTH_CLASS: Record<number, string> = { 1: 'border border-line-container' }

const NativeSelect = React.forwardRef<HTMLSelectElement, React.ComponentProps<'select'>>(
  ({ className, children, ...props }, ref) => {
    const inShell = useInInputShell()
    return (
      <select
        ref={ref}
        className={cn(
          'flex w-full cursor-pointer bg-transparent py-1 transition-colors disabled:cursor-not-allowed disabled:opacity-50',
          HEIGHT_CLASS[INPUT_HEIGHT_PX],
          PADDING_X_CLASS[INPUT_PADDING_X_PX],
          TEXT_CLASS[INPUT_TEXT_TIER],
          inShell
            ? 'rounded-none border-0 shadow-none outline-none focus-visible:outline-none'
            : cn(
                RADIUS_CLASS[INPUT_RADIUS_TIER],
                BORDER_WIDTH_CLASS[INPUT_BORDER_WIDTH_PX],
                'shadow-elevation-sm border-line-container',
                fieldFocusRingClass(className),
              ),
          className,
        )}
        {...props}
      >
        {children}
      </select>
    )
  },
)
NativeSelect.displayName = 'NativeSelect'

export { NativeSelect }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

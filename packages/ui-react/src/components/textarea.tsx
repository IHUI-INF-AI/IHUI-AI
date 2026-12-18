// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { cn } from '../lib/utils'
import {
  INPUT_BORDER_WIDTH_PX,
  INPUT_PADDING_X_PX,
  INPUT_RADIUS_TIER,
  INPUT_TEXT_TIER,
} from '@ihui/shared/ui/input-spec'
import { useInInputShell } from './input'

/**
 * 多行输入框(2026-12-15 补):与 input.tsx 同源的几何薄壳。
 *
 * 立因:ui-react 基座长期只有单行 Input,没有 Textarea,apps/web 下因此散出
 * 242 个文件的裸 `<textarea>`,内距/描边色/阴影/focus 写法各抄各的。本件补齐后,
 * 后台表单的多行字段与同表单 Input/Select 走同一套类名与 input-spec 档位。
 *
 * 与单行 Input 的差异(机制差异,非取值分叉,逐条登记):
 *  - 不消费 INPUT_HEIGHT_PX:多行框高度由 rows / 内容 / 调用方 className 决定,
 *    固定 36 高会直接裁切内容;纵向内边距用 py-2(单行是 py-1 + 固定高居中补偿)。
 *  - 其余四档(圆角 md / 横距 12 / 字号 sm / 边框宽 1)与描边色 border-stroke-default、
 *    bg-transparent、shadow-elevation-sm、focus 环、disabled/placeholder 通道完全一致。
 *  - 类名字面量必须留在本文件(Tailwind 不扫 spec),调用方 className 经 cn 覆盖。
 */
const RADIUS_CLASS: Record<typeof INPUT_RADIUS_TIER, string> = { md: 'rounded-md' }
const PADDING_X_CLASS: Record<number, string> = { 12: 'px-3' }
const TEXT_CLASS: Record<typeof INPUT_TEXT_TIER, string> = { sm: 'text-sm' }
const BORDER_WIDTH_CLASS: Record<number, string> = { 1: 'border border-stroke-default' }

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<'textarea'>>(
  ({ className, ...props }, ref) => {
    const inShell = useInInputShell()
    return (
      <textarea
        ref={ref}
        className={cn(
          'flex w-full bg-transparent py-2 transition-colors placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50',
          PADDING_X_CLASS[INPUT_PADDING_X_PX],
          TEXT_CLASS[INPUT_TEXT_TIER],
          inShell
            ? 'rounded-none border-0 shadow-none outline-none focus-visible:outline-none'
            : cn(
                RADIUS_CLASS[INPUT_RADIUS_TIER],
                BORDER_WIDTH_CLASS[INPUT_BORDER_WIDTH_PX],
                'border-stroke-default shadow-elevation-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus',
              ),
          className,
        )}
        {...props}
      />
    )
  },
)
Textarea.displayName = 'Textarea'

export { Textarea }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

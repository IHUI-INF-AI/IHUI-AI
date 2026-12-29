// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import * as CheckboxPrimitive from '@radix-ui/react-checkbox'
import { Check } from 'lucide-react'
import {
  CHECKBOX_BORDER_WIDTH_PX,
  CHECKBOX_BOX_PX,
  CHECKBOX_MARK_PX,
  CHECKBOX_RADIUS_TIER,
} from '@ihui/shared/ui/checkbox-spec'
import { cn } from '../lib/utils'

const BOX_SIZE_CLASS: Record<number, string> = { 16: 'h-4 w-4' }
const MARK_SIZE_CLASS: Record<number, string> = { 12: 'h-3 w-3' }
const RADIUS_CLASS: Record<typeof CHECKBOX_RADIUS_TIER, string> = { md: 'rounded-md' }
const BORDER_CLASS: Record<number, string> = { 1: 'border' }

type CheckboxProps = React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root> & {
  /** 所在表单内按 Enter 时提交表单（登录协议/记住密码勾选框语义；Space 仍切换） */
  submitFormOnEnter?: boolean
}

const Checkbox = React.forwardRef<React.ElementRef<typeof CheckboxPrimitive.Root>, CheckboxProps>(
  ({ className, onKeyDown, submitFormOnEnter, ...props }, ref) => (
    <CheckboxPrimitive.Root
      ref={ref}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (event.defaultPrevented || !submitFormOnEnter || event.key !== 'Enter') return
        event.preventDefault()
        const form = event.currentTarget.closest('form')
        if (form instanceof HTMLFormElement) form.requestSubmit()
      }}
      className={cn(
        // 2026-08-13 立:与共享 AgreementCheckbox 视觉统一(全局 Checkbox 默认规范)
        // - 尺寸 h-4 w-4(16x16),内勾 h-3 w-3 strokeWidth=3
        // - 未选 border-line-container + bg-background,选中 border-line-selected + bg-primary
        // - hover 描边加深至 foreground/60
        // - 移除 shadow(项目 UI 规范禁止冗余阴影),focus-visible:outline-2 与项目其它控件一致
        // 2026-08-13 修订:勾选态改为 border-transparent
        // 根因:Radix Checkbox 渲染为 <button>,即使 border-line-selected 与 bg-primary 同色,
        // <button> 原生 border 仍会产生 1px 描边感。改为 transparent 后,
        // 完全靠 bg-primary 填充提供视觉边界,勾选态无残留描边。
        'peer shrink-0 border-line-container bg-background text-current transition-colors focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-transparent data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground hover:border-line-container-strong',
        BOX_SIZE_CLASS[CHECKBOX_BOX_PX],
        RADIUS_CLASS[CHECKBOX_RADIUS_TIER],
        BORDER_CLASS[CHECKBOX_BORDER_WIDTH_PX],
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="flex items-center justify-center text-current">
        <Check className={MARK_SIZE_CLASS[CHECKBOX_MARK_PX]} strokeWidth={3} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  ),
)
Checkbox.displayName = CheckboxPrimitive.Root.displayName

export { Checkbox }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

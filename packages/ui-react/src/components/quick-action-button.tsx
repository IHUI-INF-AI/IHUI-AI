// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import type { LucideIcon } from 'lucide-react'

import { SHARED_QUICK_ACTION_BORDER_CLASS } from '@ihui/design-tokens'
import { cn } from '../lib/utils'
import { Button } from './button'
import { Loading } from './loading'

export interface QuickActionButtonProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'className'
> {
  /** 可选的前置图标；统一使用 14px 弱化字色，调用方不得自行改图标尺寸/颜色。 */
  icon?: LucideIcon
  /** 加载态；锁定按钮并展示统一 spinner。 */
  busy?: boolean
  /** 长文案单行截断（例如模型生成的动态追问建议）；截断上限仍由组件内部固定，不开放 className。 */
  truncate?: boolean
}

/**
 * 全项目 Web 端快捷动作按钮唯一实现。
 *
 * 样式基准固定为「帮我批改这份作业」按钮（2026-12-27 李总定调）：
 * 圆角控件档 + 弱描边 + 透明/背景底 + 14px 图标 + 单行标签，悬停轻量底色，
 * 不做上浮位移。所有快捷按钮一律走本组件，禁止在业务侧再手拼第二套样式。
 * 不开放 className 覆写，避免不同入口的样式漂移。
 */
export function QuickActionButton({
  icon: Icon,
  busy = false,
  disabled = false,
  truncate = false,
  children,
  ...props
}: QuickActionButtonProps) {
  const isDisabled = Boolean(disabled || busy)
  // 即使调用方从 JS 侧塞入 className 也不允许覆盖统一外观(类型层已 Omit)。
  const { className: _ignoredClassName, ...buttonProps } = props as QuickActionButtonProps & {
    className?: string
  }

  return (
    <Button size="auto"
      variant="bare"
      disabled={isDisabled}
      {...buttonProps}
      type="button"
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 rounded-md bg-background px-3 py-1.5 text-left text-label font-medium text-foreground/80 transition-all',
        SHARED_QUICK_ACTION_BORDER_CLASS,
        isDisabled ? 'cursor-not-allowed opacity-50' : 'hover:bg-accent hover:text-foreground',
        'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
      )}
    >
      {busy ? (
        <Loading iconOnly size="md" className="h-3.5 w-3.5 text-muted-foreground" />
      ) : Icon ? (
        <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
      ) : null}
      <span className={truncate ? 'min-w-0 max-w-64 truncate' : 'min-w-0 break-words'}>
        {children}
      </span>
    </Button>
  )
}

QuickActionButton.displayName = 'QuickActionButton'

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


'use client'

import * as React from 'react'
import { CheckCircle, XCircle, AlertTriangle, Info } from 'lucide-react'
import { CloseButton } from './close-button'
import { cn } from '../lib/utils'

/**
 * Alert —— 全端统一提示条(2026-12-27 收敛)。
 *
 * 此前 Web 端 `feedback/Alert` 与登录表单里的 `LoginErrorAlert` 各自维护一套
 * 警示条布局与危险色样式；现统一由本组件承载，Web 原导出保留为注入 i18n 关闭文案的薄壳。
 */
export type AlertVariant = 'info' | 'success' | 'warning' | 'danger'

export interface AlertProps {
  variant?: AlertVariant
  title?: string
  description?: React.ReactNode
  closable?: boolean
  onClose?: () => void
  action?: React.ReactNode
  className?: string
  /** 关闭按钮无障碍文案（由调用方注入 i18n；默认“关闭”） */
  closeLabel?: string
  role?: React.AriaRole
}

const variantMap: Record<
  AlertVariant,
  { icon: React.ComponentType<{ className?: string }>; class: string }
> = {
  info: { icon: Info, class: 'border-line-selected bg-muted-soft text-primary' },
  success: {
    icon: CheckCircle,
    class: 'bg-success-tint text-emerald-600 dark:text-emerald-500',
  },
  warning: {
    icon: AlertTriangle,
    class: 'bg-warning-tint text-amber-600 dark:text-amber-500',
  },
  danger: {
    icon: XCircle,
    class: 'bg-danger-tint text-red-600 dark:text-red-500',
  },
}

export function Alert({
  variant = 'info',
  title,
  description,
  closable = false,
  onClose,
  action,
  className,
  closeLabel = '关闭',
  role = 'alert',
}: AlertProps) {
  const { icon: Icon, class: variantClass } = variantMap[variant]
  const [visible, setVisible] = React.useState(true)

  if (!visible) return null

  const handleClose = () => {
    setVisible(false)
    onClose?.()
  }

  return (
    <div role={role} className={cn('flex items-start gap-3 rounded-lg p-3', variantClass, className)}>
      <Icon className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="flex-1 min-w-0">
        {title && <p className="font-medium">{title}</p>}
        {description && (
          <p className={cn('text-body', title && 'mt-0.5 opacity-90')}>{description}</p>
        )}
        {action && <div className="mt-2">{action}</div>}
      </div>
      {closable && (
        <CloseButton aria-label={closeLabel} onClick={handleClose} className="shrink-0" />
      )}
    </div>
  )
}

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管工作区统一提示条（2026-12-18）。
 *
 * 原来错误/成功提示散在各面板里各写一套圆角、描边、内外边距，字号和间距都略有出入。
 * 收敛成这一枚组件：错误走红、提醒走金、成功走绿、中性走灰，统一 1px 淡描边 + 14px 内距，
 * 有动作就放在右侧对齐，不再每个面板自己拼一套。
 */
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

import { TapTarget } from '@ihui/ui-react'

export type MasterInlineNoticeTone = 'error' | 'warning' | 'success' | 'info'

const TONE_CLASS: Record<MasterInlineNoticeTone, string> = {
  error: 'border-stroke-danger-soft bg-master-red-soft text-master-red',
  warning: 'border-stroke-warning-soft bg-master-gold-soft text-master-gold',
  success: 'border-stroke-success-soft bg-master-green-soft text-master-ink',
  info: 'border-stroke-info-soft bg-master-soft-2 text-master-ink-muted',
}

export interface MasterInlineNoticeProps {
  tone?: MasterInlineNoticeTone
  children: ReactNode
  /** 右侧动作区（如「重试」「重新读取」），自带按钮样式即可。 */
  action?: ReactNode
  onDismiss?: () => void
  dismissLabel?: string
  testId?: string
  className?: string
}

export function MasterInlineNotice({
  tone = 'info',
  children,
  action,
  onDismiss,
  dismissLabel = '关闭提示',
  testId,
  className = '',
}: MasterInlineNoticeProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      data-testid={testId}
      className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3.5 py-2.5 text-size-label leading-5 ${TONE_CLASS[tone]} ${className}`}
    >
      <div className="min-w-0 flex-1 break-words">{children}</div>
      {action ? <div className="flex shrink-0 items-center gap-1">{action}</div> : null}
      {onDismiss ? (
        <TapTarget
          type="button"
          aria-label={dismissLabel}
          onClick={onDismiss}
          className="-mr-1 shrink-0 rounded-md p-1 opacity-70 transition hover:bg-master-soft-2 hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </TapTarget>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

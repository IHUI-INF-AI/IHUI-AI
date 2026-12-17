// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管对话的页面上下文胶囊（2026-12-16）。
 *
 * 回答两个问题：这次说话总管看不看当前页？它看到的是哪一页、有没有提示？
 * 默认带上，点 × 只撤下这一页；胶囊留在原位显示「这次不带页面」，随时可恢复。
 *
 * 不自动发送、不改用户输入：只影响请求体里的 `page_context` 一段。
 */

import { Eye, EyeOff, RotateCcw, X } from 'lucide-react'

import { Tooltip, TooltipProvider } from '@/components/feedback'
import type { MasterChatPageContext } from './master-chat-panel-types'
import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'

export interface MasterContextCapsuleProps {
  context: MasterChatPageContext
  /** 用户已撤下这一页的上下文；发送时不再带 page_context。 */
  off: boolean
  onDismiss: () => void
  onRestore: () => void
  className?: string
}

export function MasterContextCapsule({
  context,
  off,
  onDismiss,
  onRestore,
  className,
}: MasterContextCapsuleProps) {
  const alert = context.alert?.trim() ?? ''

  return (
    <div
      className={cn('px-4 pb-1.5', className)}
      data-testid="master-context-capsule"
      data-page={context.pathname}
      data-off={off ? 'true' : 'false'}
    >
      <div
        className={cn(
          'rounded-lg border border-stroke-default px-2.5 py-1.5 transition-colors',
          off
            ? 'border-stroke-default bg-master-soft-2/40'
            : 'border-stroke-subtle bg-master-canvas',
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1.5 text-size-caption leading-none text-master-ink-muted">
            {off ? (
              <EyeOff className="h-3 w-3 shrink-0 text-master-ink-faint" aria-hidden />
            ) : (
              <Eye className="h-3 w-3 shrink-0 text-master-gold" aria-hidden />
            )}
            <span className="shrink-0 pt-px">{off ? '这次不带页面' : '正在看'}</span>
            {off ? null : (
              <TooltipProvider>
                <Tooltip content={context.heading ?? context.pageName}>
                  <span className="truncate pt-px font-medium text-master-ink">
                    {context.pageName}
                  </span>
                </Tooltip>
              </TooltipProvider>
            )}
            {!off && alert ? (
              <TooltipProvider>
                <Tooltip content={alert}>
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-md bg-master-red"
                    aria-label={`这一页有可见提示：${alert}`}
                  />
                </Tooltip>
              </TooltipProvider>
            ) : null}
          </span>
          {off ? (
            <Button
              type="button"
              variant="ghost"
              size="2xs"
              onClick={onRestore}
              aria-label={`重新带上「${context.pageName}」的页面上下文`}
              className="shrink-0 gap-1 px-1.5 text-size-badge"
            >
              <RotateCcw className="h-3 w-3" aria-hidden />
              恢复
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="icon-3xs"
              onClick={onDismiss}
              aria-label={`这次不带「${context.pageName}」的页面上下文`}
              className="shrink-0 [&_svg]:size-3"
            >
              <X aria-hidden />
            </Button>
          )}
        </div>
        {!off && alert ? (
          <p className="mt-1 line-clamp-1 pl-[18px] text-size-badge leading-4 text-master-red">
            {alert}
          </p>
        ) : null}
      </div>
    </div>
  )
}

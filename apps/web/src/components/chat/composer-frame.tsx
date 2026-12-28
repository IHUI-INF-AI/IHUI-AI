'use client'

/**
 * 对话输入框的唯一外壳 / 工具栏 / 发送停止按钮单一真相源。
 *
 * 主对话 `MessageInput`、总管 `WebMasterComposer` 及后续所有同类 AI 输入框必须复用本文件：
 *  - 外壳只此一份 `.ai-input-shell` 结构 + `LaserHaloRing` 全框光带；
 *  - 工具栏只此一份 `.ai-input-toolbar` 结构；
 *  - 发送/停止按钮只此一份 24×24 紧凑档、反色 hover、`LaserHaloRing` 贴停止键。
 * 禁止在业务组件里手写第二套外壳/按钮样式；回归锁见 `__tests__/composer-single-source.test.ts`。
 */
import * as React from 'react'
import { Send, Square } from 'lucide-react'
import { ICON_BUTTON_ACTION_DISABLED_CLASS } from '@ihui/design-tokens'
import { MASTER_COMPOSER_STREAM_SLOTS } from '@ihui/shared/ui/master-composer-spec'
import { Button } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { LaserHaloRing } from './laser-halo-ring'

interface ComposerShellProps extends React.HTMLAttributes<HTMLDivElement> {
  isStreaming: boolean
  /** 由宿主决定的交互态类，如 `ai-input-shell--drag`；基础外壳类只在本件维护 */
  stateClassName?: string
  innerRef?: React.Ref<HTMLDivElement>
}

export function ComposerShell({
  isStreaming,
  stateClassName,
  innerRef,
  children,
  className,
  ...rest
}: ComposerShellProps) {
  return (
    <div
      ref={innerRef}
      {...rest}
      data-no-hover-lift="true"
      className={cn(
        'ai-input-shell flex flex-col relative rounded-xl border border-line-container bg-card transition-[border-color,box-shadow] duration-200',
        stateClassName,
        className,
      )}
    >
      {children}
      {/* 任务进行中：整个输入框外沿复用同一套 LaserHaloRing（与停止键/下翻键同组件同画法）。 */}
      <LaserHaloRing active={isStreaming} />
    </div>
  )
}

interface ComposerToolbarProps extends React.HTMLAttributes<HTMLDivElement> {
  forceToolbarText?: boolean
}

export function ComposerToolbar({
  forceToolbarText,
  children,
  className,
  ...rest
}: ComposerToolbarProps) {
  return (
    <div
      {...rest}
      className={cn(
        'ai-input-toolbar flex min-w-0 flex-wrap items-center gap-1 overflow-visible px-2 pb-2 pt-1',
        forceToolbarText && 'ai-input-toolbar--force-text',
        className,
      )}
    >
      {children}
    </div>
  )
}

interface ComposerSendStopActionsProps {
  isStreaming: boolean
  canSend: boolean
  onSend: () => void
  onStop: () => void
  sendLabel: string
  stopLabel: string
  sendTestId?: string
  stopTestId?: string
  /** 停止键 data-stream-slot，缺省用共享视觉槽位 */
  streamSlot?: string
  className?: string
}

export function ComposerSendStopActions({
  isStreaming,
  canSend,
  onSend,
  onStop,
  sendLabel,
  stopLabel,
  sendTestId = 'send-button',
  stopTestId = 'stop-button',
  streamSlot = MASTER_COMPOSER_STREAM_SLOTS[0],
  className,
}: ComposerSendStopActionsProps) {
  return (
    <div className={cn('ai-input-toolbar-send flex shrink-0 items-center gap-1', className)}>
      {/* 流式态主操作位永远只保留一枚停止钮；空闲态只渲染发送钮。 */}
      {isStreaming ? (
        <Tooltip content={stopLabel}>
          <Button
            variant="bare"
            size="icon-3xs"
            type="button"
            onClick={onStop}
            className="relative bg-cta text-cta-foreground hover:bg-cta/90"
            aria-label={stopLabel}
            data-stream-slot={streamSlot}
            data-testid={stopTestId}
          >
            <Square fill="currentColor" />
            <LaserHaloRing active />
          </Button>
        </Tooltip>
      ) : (
        <Tooltip content={sendLabel}>
          <span className="inline-flex">
            <Button
              variant="bare"
              size="icon-3xs"
              type="button"
              onClick={onSend}
              disabled={!canSend}
              data-send-ready={canSend ? 'true' : 'false'}
              className={cn(
                'ihui-send-action',
                canSend
                  ? 'bg-cta text-cta-foreground hover:bg-cta/90'
                  : ICON_BUTTON_ACTION_DISABLED_CLASS,
              )}
              aria-label={sendLabel}
              data-testid={sendTestId}
            >
              <Send />
            </Button>
          </span>
        </Tooltip>
      )}
    </div>
  )
}
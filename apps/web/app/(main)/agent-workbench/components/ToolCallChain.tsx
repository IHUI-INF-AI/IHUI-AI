// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Wrench, ChevronRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { cn } from '@ihui/ui-react'
import type { ToolCallEvent } from '@/hooks/use-agent-runtime'

interface Props {
  toolCalls: ToolCallEvent[]
  running?: boolean
}

const STATUS_CONFIG: Record<
  ToolCallEvent['status'],
  { icon: React.ComponentType<{ className?: string }>; color: string }
> = {
  // pending/success/error 是 1:1 通用语义(loading/success/error),从真相源取。
  pending: { icon: semanticIconComponent('loading'), color: 'text-sky-600 dark:text-sky-400' },
  success: {
    icon: semanticIconComponent('success'),
    color: 'text-emerald-600 dark:text-emerald-500',
  },
  error: { icon: semanticIconComponent('error'), color: 'text-destructive' },
}

/** status → i18n label key(组件内调 t() 翻译,避免顶层 const 持有硬编码文案) */
function statusLabelKey(status: ToolCallEvent['status']): string {
  switch (status) {
    case 'pending':
      return 'statusPending'
    case 'success':
      return 'statusSuccess'
    case 'error':
      return 'statusError'
  }
}

function truncate(s: string, len = 60): string {
  return s.length <= len ? s : `${s.slice(0, len)}...`
}

function ToolCallItem({ call, isLast }: { call: ToolCallEvent; isLast: boolean }) {
  const t = useTranslations('agentWorkbench.toolCallChain')
  const [expanded, setExpanded] = React.useState(false)
  const cfg = STATUS_CONFIG[call.status]
  const Icon = cfg.icon
  const argsStr = React.useMemo(() => JSON.stringify(call.args), [call.args])
  const resultStr = React.useMemo(
    () => (call.result === undefined ? '' : JSON.stringify(call.result)),
    [call.result],
  )
  return (
    <div className="relative pl-4">
      {!isLast && <span className="absolute left-[3px] top-3 bottom-0 w-px bg-stroke-default" />}
      <span
        className={cn(
          'absolute left-0 top-3 h-1.5 w-1.5 rounded-md',
          call.status === 'pending' && 'animate-pulse',
          cfg.color,
          'bg-current',
        )}
      />
      <div className="rounded-md border border-stroke-default bg-background p-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex w-full items-center gap-2 text-left"
        >
          <Icon
            className={cn(
              'h-3.5 w-3.5 shrink-0',
              cfg.color,
              call.status === 'pending' && 'animate-spin',
            )}
          />
          <span className="font-mono text-label font-medium">{call.tool}</span>
          <span className={cn('text-size-badge', cfg.color)}>{t(statusLabelKey(call.status))}</span>
          {call.retryCount !== undefined && call.retryCount > 0 && (
            <span className="shrink-0 rounded-md border border-stroke-subtle bg-amber-500/10 px-1 py-0.5 text-size-badge text-amber-600">
              重试{call.retryCount}次
            </span>
          )}
          {call.status === 'error' && call.errorType && (
            <span
              className={cn(
                'shrink-0 rounded-md border border-stroke-subtle px-1 py-0.5 text-size-badge',
                (call.errorType === 'timeout' || call.errorType === 'http_4xx') &&
                  'bg-amber-500/10 text-amber-600',
                (call.errorType === 'connection' || call.errorType === 'http_5xx') &&
                  'bg-red-500/10 text-red-600',
                call.errorType === 'cancelled' && 'bg-muted/40 text-muted-foreground',
                !['timeout', 'http_4xx', 'connection', 'http_5xx', 'cancelled'].includes(
                  call.errorType,
                ) && 'bg-muted/40 text-muted-foreground',
              )}
            >
              {call.errorType}
            </span>
          )}
          <ChevronRight
            className={cn(
              'ml-auto h-3 w-3 text-muted-foreground transition-transform',
              expanded && 'rotate-90',
            )}
          />
        </button>
        <div className="mt-1 truncate font-mono text-size-caption text-muted-foreground">
          {truncate(argsStr)}
        </div>
        {expanded && (
          <div className="mt-2 space-y-1 rounded-md bg-muted/50 p-2 font-mono text-size-caption">
            <div>
              <span className="text-muted-foreground">args:</span> {argsStr}
            </div>
            {resultStr && (
              <div>
                <span className="text-muted-foreground">result:</span> {resultStr}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export function ToolCallChain({ toolCalls, running }: Props) {
  const t = useTranslations('agentWorkbench.toolCallChain')
  return (
    <div className="flex h-full flex-col rounded-lg border border-stroke-default bg-card">
      <div className="flex items-center gap-2 px-3 py-2 text-body">
        <Wrench className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="font-medium">{t('title')}</span>
        <span className="text-label text-muted-foreground">{toolCalls.length}</span>
      </div>
      <div className="flex-1 overflow-auto px-3 py-2">
        {toolCalls.length === 0 ? (
          <div className="py-8 text-center text-label text-muted-foreground">
            {running ? t('waiting') : t('empty')}
          </div>
        ) : (
          <div className="space-y-2">
            {toolCalls.map((c, i) => (
              <ToolCallItem key={c.id} call={c} isLast={i === toolCalls.length - 1} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

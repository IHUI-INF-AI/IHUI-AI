// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import {
  CodeBlock,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  LogViewer,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'

export interface CollapsibleOutputProps {
  title: React.ReactNode
  status?: 'running' | 'success' | 'error' | 'idle'
  lines?: string[]
  content?: string
  language?: string
  maxCollapsedLines?: number
  defaultOpen?: boolean
  duration?: number
  error?: string
  className?: string
}

type StatusKey = NonNullable<CollapsibleOutputProps['status']>

const STATUS_CONFIG: Record<
  StatusKey,
  { icon: React.ComponentType<{ className?: string }>; className: string }
> = {
  // idle 域专属保留 ChevronRight;running/success/error 是 1:1 通用语义走真相源。
  running: { icon: semanticIconComponent('loading'), className: 'animate-spin text-primary' },
  success: { icon: semanticIconComponent('success'), className: 'text-emerald-500' },
  error: { icon: semanticIconComponent('error'), className: 'text-red-500' },
  idle: { icon: ChevronRight, className: 'text-muted-foreground' },
}

/**
 * CollapsibleOutput - 泛化折叠输出组件
 * 用于进程/命令输出场景:标题栏(状态图标 + 标题 + 耗时 + 折叠箭头)+ 展开体
 * (lines 用 LogViewer、content 用 CodeBlock、error 用红色 pre)。
 * 复用 packages/ui 的 Collapsible / LogViewer / CodeBlock。
 */
export function CollapsibleOutput({
  title,
  status = 'idle',
  lines,
  content,
  language,
  maxCollapsedLines = 8,
  defaultOpen = false,
  duration,
  error,
  className,
}: CollapsibleOutputProps) {
  const [open, setOpen] = React.useState(defaultOpen)
  const { icon: StatusIcon, className: statusClassName } = STATUS_CONFIG[status]
  const isRunning = status === 'running'
  const hasLines = !!lines && lines.length > 0
  const hasContent = content !== undefined
  const hasBody = hasLines || hasContent || !!error

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={cn('rounded-lg border border-stroke-default bg-card', className)}
    >
      <CollapsibleTrigger className="flex w-full items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-accent/50">
        <StatusIcon className={cn('h-4 w-4 shrink-0', statusClassName)} />
        <span className="flex-1 truncate text-body font-medium">{title}</span>
        {duration !== undefined && (
          <span className="shrink-0 text-label tabular-nums text-muted-foreground">
            {duration}ms
          </span>
        )}
        {hasBody && (
          <ChevronDown
            className={cn(
              'h-4 w-4 shrink-0 text-muted-foreground transition-transform',
              open && 'rotate-180',
            )}
          />
        )}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="space-y-2 px-3 pb-3">
          {error && (
            <pre className="overflow-x-auto rounded-md bg-red-500/10 p-2 font-mono text-label text-red-500">
              {error}
            </pre>
          )}
          {hasLines && (
            <LogViewer
              lines={lines}
              maxCollapsedLines={maxCollapsedLines}
              isStreaming={isRunning && open}
            />
          )}
          {hasContent && (
            <CodeBlock code={content ?? ''} language={language} isStreaming={isRunning} />
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

export default CollapsibleOutput
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

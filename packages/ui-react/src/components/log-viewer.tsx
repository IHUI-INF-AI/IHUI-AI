// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { ChevronDown, Terminal } from 'lucide-react'
import { semanticIconComponent } from '../lib/generated/semantic-icons'
import { cn } from '../lib/utils'
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from './collapsible'

export interface LogViewerProps {
  lines: string[]
  maxCollapsedLines?: number
  autoScroll?: boolean
  isStreaming?: boolean
  title?: React.ReactNode
  status?: 'running' | 'success' | 'error' | 'idle'
  emptyText?: string
  className?: string
}

type StatusKey = NonNullable<LogViewerProps['status']>

const STATUS_CONFIG: Record<
  StatusKey,
  { icon: React.ComponentType<{ className?: string }>; className: string }
> = {
  // running/success/error 是 1:1 通用语义,从全端真相源取;idle 是域专属态保留 Terminal。
  running: { icon: semanticIconComponent('loading'), className: 'animate-spin text-primary' },
  success: { icon: semanticIconComponent('success'), className: 'text-emerald-500' },
  error: { icon: semanticIconComponent('error'), className: 'text-red-500' },
  idle: { icon: Terminal, className: 'text-muted-foreground' },
}

export function LogViewer({
  lines,
  maxCollapsedLines = 8,
  autoScroll = true,
  isStreaming = false,
  title,
  status = 'idle',
  emptyText = '暂无输出',
  className,
}: LogViewerProps) {
  const [open, setOpen] = React.useState(false)
  const scrollRef = React.useRef<HTMLDivElement>(null)

  // autoScroll:流式追加时滚到底部(仅展开态生效)
  React.useEffect(() => {
    if (!autoScroll || !isStreaming || !open) return
    const el = scrollRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [lines.length, autoScroll, isStreaming, open])

  const total = lines.length
  const isEmpty = total === 0
  const showToggle = total > maxCollapsedLines
  // 折叠时显示最后 N 行(日志尾部,最近活动);展开时全部
  const visibleLines = showToggle && !open ? lines.slice(-maxCollapsedLines) : lines

  const { icon: StatusIcon, className: statusClassName } = STATUS_CONFIG[status]

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={cn('rounded-lg border bg-card', className)}
    >
      {/* 行数不够折叠阈值时,展开/折叠两种状态的可视内容完全相同(showToggle=false 时
          visibleLines 两态同值),但原实现仍把它渲染成能点、有 hover、aria-expanded 会翻转的
          按钮 ⇒ 用户点了"一个字都不变",判定这控件坏了。此时置为不可交互。 */}
      <CollapsibleTrigger
        disabled={!showToggle}
        className={cn('gap-2 px-3 py-2 transition-colors', showToggle && 'hover:bg-accent/50')}
      >
        <StatusIcon className={cn('h-4 w-4 shrink-0', statusClassName)} />
        {title !== undefined && (
          <span className="flex-1 truncate text-sm font-medium">{title}</span>
        )}
        <span className="ml-auto shrink-0 text-xs tabular-nums text-muted-foreground">
          {total} 行
        </span>
        {showToggle && (
          <ChevronDown
            className={cn(
              'h-4 w-4 shrink-0 text-muted-foreground transition-transform',
              open && 'rotate-180',
            )}
          />
        )}
      </CollapsibleTrigger>
      <CollapsibleContent forceMount>
        <div ref={scrollRef} className="max-h-80 overflow-auto px-3 py-2">
          {isEmpty ? (
            <div className="py-4 text-center text-xs text-muted-foreground">{emptyText}</div>
          ) : (
            <pre className="m-0 font-mono text-xs">
              {visibleLines.map((line, i) => (
                <div key={i} className="whitespace-pre-wrap break-words">
                  {line}
                </div>
              ))}
              {isStreaming && (
                <span
                  className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-primary align-middle"
                  aria-hidden
                />
              )}
            </pre>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

LogViewer.displayName = 'LogViewer'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

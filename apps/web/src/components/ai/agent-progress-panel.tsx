// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Circle, ChevronDown } from 'lucide-react'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'

import { formatMs } from '@/lib/format'
import { cn } from '@/lib/utils'

interface ProgressStep {
  id: string
  title: string
  status: 'pending' | 'running' | 'done' | 'error'
  detail?: string
  duration?: number
}

interface AgentProgressPanelProps {
  steps: ProgressStep[]
}

const STEP_META: Record<
  ProgressStep['status'],
  { icon: React.ComponentType<{ className?: string }>; cls: string; ring: string }
> = {
  // pending 此处用空心 Circle 是进度步专属视觉;running/done/error 是 1:1 通用语义走真相源。
  pending: { icon: Circle, cls: 'text-muted-foreground', ring: 'border-stroke-default' },
  running: {
    icon: semanticIconComponent('loading'),
    cls: 'text-primary',
    ring: 'border-stroke-selected',
  },
  done: {
    icon: semanticIconComponent('success'),
    cls: 'text-emerald-500',
    ring: 'border-stroke-success',
  },
  error: {
    icon: semanticIconComponent('error'),
    cls: 'text-destructive',
    ring: 'border-stroke-danger',
  },
}

/* 时长格式化统一走 @/lib/format 的 formatMs(2026-12-15 收口,本文件不再自带副本)。 */

export function AgentProgressPanel({ steps }: AgentProgressPanelProps) {
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set())

  const toggle = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  if (steps.length === 0) {
    return (
      <div className="rounded-xl border border-stroke-default bg-card p-3">
        <p className="py-6 text-center text-body text-muted-foreground">
          暂无执行进度,运行 Agent 后在此查看
        </p>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-stroke-default bg-card p-3">
      <ol className="relative space-y-1">
        {steps.map((step, idx) => {
          const meta = STEP_META[step.status]
          const Icon = meta.icon
          const isLast = idx === steps.length - 1
          const isOpen = expanded.has(step.id)
          const hasDetail = Boolean(step.detail)
          return (
            <li key={step.id} className="relative flex gap-3 pb-4 last:pb-0">
              {!isLast && (
                <span
                  className={cn(
                    'absolute left-[11px] top-7 h-[calc(100%-1.5rem)] w-px',
                    step.status === 'done' ? 'bg-emerald-500/40' : 'bg-stroke-default',
                  )}
                />
              )}
              <span
                className={cn(
                  'z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 bg-card',
                  meta.ring,
                )}
              >
                <Icon
                  className={cn('h-3 w-3', meta.cls, step.status === 'running' && 'animate-spin')}
                />
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => hasDetail && toggle(step.id)}
                    className={cn(
                      'flex min-w-0 items-center gap-1 text-left text-body font-medium',
                      hasDetail && 'cursor-pointer hover:text-primary',
                    )}
                  >
                    <span className="break-words">{step.title}</span>
                    {hasDetail && (
                      <ChevronDown
                        className={cn(
                          'h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform',
                          isOpen && 'rotate-180',
                        )}
                      />
                    )}
                  </button>
                  {step.duration !== undefined && (
                    <span className="shrink-0 text-label text-muted-foreground">
                      {formatMs(step.duration)}
                    </span>
                  )}
                </div>
                {hasDetail && isOpen && (
                  <p className="mt-1 whitespace-pre-wrap rounded-md bg-muted/40 px-2.5 py-1.5 text-label text-muted-foreground">
                    {step.detail}
                  </p>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export default AgentProgressPanel
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

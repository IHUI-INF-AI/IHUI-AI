// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback } from 'react'
import { useTranslations } from 'next-intl'
import {
  type LucideIcon,
  Terminal,
  Brain,
  GitFork,
  Clock,
  Repeat,
  Layers,
  Wrench,
} from 'lucide-react'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { cn } from '@/lib/utils'
import type { StepType } from './types'

const PALETTE_ITEMS: { type: StepType; icon: LucideIcon; desc: string }[] = [
  { type: 'echo', icon: Terminal, desc: '返回固定内容,用于测试' },
  { type: 'skill', icon: semanticIconComponent('skill'), desc: '调用 AI 技能处理文本' },
  { type: 'llm', icon: Brain, desc: '直接调用 LLM 模型' },
  { type: 'condition', icon: GitFork, desc: '基于条件分支执行' },
  { type: 'delay', icon: Clock, desc: '等待指定时长' },
  { type: 'loop', icon: Repeat, desc: '重复执行 N 次' },
  { type: 'parallel', icon: Layers, desc: '同时执行多个步骤' },
  { type: 'tool', icon: Wrench, desc: '调用 MCP 工具' },
]

const ITEM_COLORS: Record<StepType, string> = {
  echo: 'border-stroke-strong dark:border-stroke-strong text-slate-600 dark:text-slate-300',
  skill: 'border-stroke-brand-ai dark:border-stroke-brand-ai text-violet-600 dark:text-violet-300',
  llm: 'border-stroke-success dark:border-stroke-success text-emerald-600 dark:text-emerald-300',
  condition: 'border-stroke-warning dark:border-stroke-warning text-amber-600 dark:text-amber-300',
  delay: 'border-stroke-strong dark:border-stroke-strong text-slate-600 dark:text-slate-300',
  loop: 'border-stroke-info dark:border-stroke-info text-blue-600 dark:text-blue-300',
  parallel:
    'border-stroke-brand-ai dark:border-stroke-brand-ai text-violet-600 dark:text-violet-300',
  tool: 'border-stroke-warning dark:border-stroke-warning text-amber-600 dark:text-amber-300',
  trigger: 'border-stroke-info dark:border-stroke-info text-blue-600 dark:text-blue-300',
}

interface Props {
  onDragStart: (type: StepType) => void
}

export function NodePalette({ onDragStart }: Props) {
  const t = useTranslations('workflows')

  const handleDragStart = useCallback(
    (e: React.DragEvent, type: StepType) => {
      e.dataTransfer.setData('application/reactflow', type)
      e.dataTransfer.effectAllowed = 'move'
      onDragStart(type)
    },
    [onDragStart],
  )

  return (
    <div className="w-56 shrink-0 bg-card">
      <div className="bg-muted/40 px-3 py-2 text-label font-semibold uppercase text-muted-foreground">
        {t('editor.palette')}
      </div>
      <div className="space-y-1 p-2">
        {PALETTE_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <div
              key={item.type}
              draggable
              onDragStart={(e) => handleDragStart(e, item.type)}
              className={cn(
                'flex cursor-grab items-center gap-2 rounded-md border border-stroke-default px-2.5 py-2 text-label transition-colors hover:bg-accent active:cursor-grabbing',
                ITEM_COLORS[item.type],
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="font-medium">
                  {t(`editor.types.${item.type}`, { defaultValue: item.type })}
                </div>
                <div className="truncate text-size-badge text-muted-foreground">{item.desc}</div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

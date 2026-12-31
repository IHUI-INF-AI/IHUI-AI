// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { User } from 'lucide-react'

import { Checkbox } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'

interface TaskItem {
  id: string
  title: string
  status: 'todo' | 'in-progress' | 'done' | 'blocked'
  assignee?: string
  priority?: 'low' | 'medium' | 'high'
}

interface TaskListPanelProps {
  tasks: TaskItem[]
  onToggle?: (id: string) => void
}

const STATUS_CLS: Record<TaskItem['status'], string> = {
  todo: 'text-muted-foreground',
  'in-progress': 'text-primary',
  done: 'text-emerald-500',
  blocked: 'text-destructive',
}

const PRIORITY_CLS: Record<NonNullable<TaskItem['priority']>, string> = {
  low: 'bg-muted text-muted-foreground',
  medium: 'bg-warning-tint text-amber-600 dark:text-amber-500',
  high: 'bg-destructive-soft text-destructive',
}

const PRIORITY_LABEL_KEY: Record<NonNullable<TaskItem['priority']>, string> = {
  low: 'priorityLow',
  medium: 'priorityMedium',
  high: 'priorityHigh',
}

const STATUS_LABEL_KEY: Record<TaskItem['status'], string> = {
  todo: 'statusTodo',
  'in-progress': 'statusInProgress',
  done: 'statusDone',
  blocked: 'statusBlocked',
}

export function TaskListPanel({ tasks, onToggle }: TaskListPanelProps) {
  const t = useTranslations('aiChat.taskList')
  return (
    <div className="rounded-xl bg-card">
      <div className="rounded-t-xl bg-muted-soft px-4 py-2.5">
        <h3 className="section-title-sm">{t('title')}</h3>
      </div>
      <ul className="space-y-1">
        {tasks.length === 0 ? (
          <p className="py-8 text-center text-body text-muted-foreground">{t('empty')}</p>
        ) : (
          tasks.map((task) => {
            const isDone = task.status === 'done'
            return (
              <li key={task.id} className="flex items-center gap-3 px-4 py-2.5">
                <Checkbox
                  checked={isDone}
                  onCheckedChange={() => onToggle?.(task.id)}
                  disabled={task.status === 'blocked'}
                />
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      'break-words text-body',
                      isDone && 'text-muted-foreground line-through',
                    )}
                  >
                    {task.title}
                  </p>
                  <div className="mt-0.5 flex items-center gap-2 text-label">
                    <span className={cn('font-medium', STATUS_CLS[task.status])}>
                      {t(STATUS_LABEL_KEY[task.status] as Parameters<typeof t>[0])}
                    </span>
                    {task.assignee && (
                      <span className="flex items-center gap-0.5 text-muted-foreground">
                        <User className="h-3 w-3" />
                        {task.assignee}
                      </span>
                    )}
                  </div>
                </div>
                {task.priority && (
                  <span
                    className={cn(
                      'shrink-0 rounded px-1.5 py-0.5 text-label font-medium',
                      PRIORITY_CLS[task.priority],
                    )}
                  >
                    {t(PRIORITY_LABEL_KEY[task.priority] as Parameters<typeof t>[0])}
                  </span>
                )}
              </li>
            )
          })
        )}
      </ul>
    </div>
  )
}

export default TaskListPanel
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

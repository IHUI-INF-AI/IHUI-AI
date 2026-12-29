// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 任务卡片(从 history/page.tsx 抽出)
 *
 * 单个发布任务卡,可折叠。展开详情与操作按需分包。
 *
 * AGENTS.md §4:rounded-md(禁 rounded-full)/ 无分割线 / 无渐变遮罩
 */

import { ChevronDown, ChevronUp } from '@/components/icons/lucide-safe'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'

import { Button, Badge, Card, CardContent } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatScheduledDistance } from './schedule-helpers'
import { createDateFormatter } from '@/lib/date-format'
import { STATUS_LABEL, STATUS_STYLE, type TaskCardTask } from './task-card-shared'

const TaskCardDetails = dynamic(() => import('./TaskCardDetails').then((m) => m.TaskCardDetails), {
  loading: () => <div className="mt-3 h-9 animate-pulse rounded-md bg-muted/40" />,
})

interface TaskCardProps {
  readonly task: TaskCardTask
  readonly expanded: boolean
  readonly onToggle: (id: number) => void
  /** 取消/重试等操作成功后回调(父级用它刷新列表) */
  readonly onChanged?: () => void
}

const TIME_FMT = createDateFormatter('zh-CN', 'monthDayTime24', { timeZone: 'Asia/Shanghai' })

export function TaskCard({ task, expanded, onToggle, onChanged }: TaskCardProps) {
  const t = useTranslations('publish')
  const statusKey = task.status in STATUS_STYLE ? task.status : 'pending'

  return (
    <Card>
      <CardContent className="min-[640px]:p-3 p-3">
        <Button
          variant="bare"
          size="auto"
          type="button"
          onClick={() => onToggle(task.id)}
          className="flex w-full items-center gap-3 text-left"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate text-body font-medium">{task.title}</span>
              <Badge
                variant="outline"
                className={cn(
                  'h-auto border-transparent hover:bg-transparent',
                  cn(
                    'shrink-0 rounded-md px-2 py-0.5 text-label font-medium',
                    STATUS_STYLE[statusKey],
                  ),
                )}
              >
                {STATUS_LABEL[task.status] ?? task.status}
              </Badge>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-label text-muted-foreground">
              <span>
                {t('history.time')}:{' '}
                {task.createdAt ? TIME_FMT.format(new Date(task.createdAt)) : '-'}
              </span>
              {typeof task.platformCount === 'number' && <span>平台数: {task.platformCount}</span>}
              {task.scheduledAt && (
                <span>
                  {t('history.scheduledAt')}: {TIME_FMT.format(new Date(task.scheduledAt))}
                  {task.status === 'scheduled' && (
                    <span className="ml-1 text-amber-700 dark:text-amber-400">
                      {formatScheduledDistance(task.scheduledAt)}
                    </span>
                  )}
                </span>
              )}
              {task.format && <span className="font-mono">{task.format}</span>}
            </div>
          </div>
          {expanded ? (
            <ChevronUp className="h-4 w-4 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" />
          )}
        </Button>
        {expanded && <TaskCardDetails task={task} onChanged={onChanged} />}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

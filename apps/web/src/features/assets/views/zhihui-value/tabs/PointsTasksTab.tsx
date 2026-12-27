// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Check, Gift, RotateCw } from 'lucide-react'

import { POINTS_TASK_TYPES } from '@ihui/types'
import { apiOrThrow } from '@/lib/api'
import { Loading, Button, Card, CardContent } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatZhihuiSigned } from '../format'

type TaskType = (typeof POINTS_TASK_TYPES)[number]

interface TaskItem {
  id: string
  title: string
  description: string
  type: TaskType
  reward: number
  progress: number
  target: number
  completed: boolean
  claimed: boolean
  actionUrl: string | null
}

const TABS: TaskType[] = [...POINTS_TASK_TYPES]

/** 标签文案键按字面量登记:模板拼接键(t(`tab.${key}`))过不了门 2i,且拼错时界面会直接回显键名。 */
const TAB_LABEL_KEY: Record<TaskType, 'tab.daily' | 'tab.weekly' | 'tab.newbie'> = {
  daily: 'tab.daily',
  weekly: 'tab.weekly',
  newbie: 'tab.newbie',
}

/** 积分中心「任务」标签：每日/每周/新手任务与领取。 */
export function PointsTasksTab({ active }: { active: boolean }) {
  const t = useTranslations('points.tasks')
  const qc = useQueryClient()
  const [tab, setTab] = React.useState<TaskType>('daily')

  const tasksQ = useQuery({
    queryKey: ['points', 'tasks', tab],
    queryFn: () =>
      apiOrThrow<{ list: TaskItem[] }>(`/api/zhihui-value/tasks?type=${tab}`).then(
        (d) => d.list ?? [],
      ),
    enabled: active,
  })

  const claimQ = useMutation({
    mutationFn: (code: string) =>
      apiOrThrow<{ reward: number }>(`/api/zhihui-value/tasks/${code}/claim`, { method: 'POST' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['points', 'tasks'] })
      void qc.invalidateQueries({ queryKey: ['zhihui-value'] })
    },
  })

  return (
    <div className="space-y-4">
      <p className="text-body text-muted-foreground">{t('subtitle')}</p>

      <div className="flex gap-2">
        {TABS.map((key) => (
          <Button
            key={key}
            type="button"
            size="sm"
            variant={tab === key ? 'default' : 'secondary'}
            onClick={() => setTab(key)}
            className="shrink-0 whitespace-nowrap"
          >
            {t(TAB_LABEL_KEY[key])}
          </Button>
        ))}
      </div>

      {tasksQ.isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5 shrink-0" />
          <span>{t('loading')}</span>
        </div>
      ) : tasksQ.isError ? (
        <div className="rounded-lg bg-card p-3 text-center">
          <p className="mb-3 text-body text-muted-foreground">{t('loadFailed')}</p>
          <Button variant="outline" size="sm" onClick={() => void tasksQ.refetch()}>
            <RotateCw className="mr-2 h-4 w-4" />
            {t('retry')}
          </Button>
        </div>
      ) : (tasksQ.data ?? []).length === 0 ? (
        <Card>
          <CardContent className="flex items-center justify-center py-12 text-body text-muted-foreground">
            {t('empty')}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {(tasksQ.data ?? []).map((task) => {
            const pct =
              task.target > 0 ? Math.min(100, Math.round((task.progress / task.target) * 100)) : 0
            return (
              <Card key={task.id}>
                <CardContent className="min-[640px]:p-3 p-3">
                  <div className="mb-1 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-body font-medium">{task.title}</h3>
                      <p className="mt-0.5 text-label text-muted-foreground">{task.description}</p>
                    </div>
                    <span className="shrink-0 rounded-md bg-secondary px-2 py-1 text-label font-medium text-secondary-foreground">
                      {formatZhihuiSigned(task.reward)}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-xs bg-secondary">
                      <div
                        className={cn(
                          'h-full rounded-md transition-all',
                          task.completed ? 'bg-green-600' : 'bg-primary',
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="shrink-0 text-label text-muted-foreground">
                      {task.progress}/{task.target}
                    </span>
                  </div>

                  <div className="mt-3 flex justify-end">
                    {task.claimed ? (
                      <span className="inline-flex items-center gap-1 text-body text-muted-foreground">
                        <Check className="h-4 w-4" />
                        {t('claimed')}
                      </span>
                    ) : task.completed ? (
                      <Button
                        size="sm"
                        disabled={claimQ.isPending && claimQ.variables === task.id}
                        onClick={() => claimQ.mutate(task.id)}
                      >
                        {claimQ.isPending && claimQ.variables === task.id ? (
                          <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
                        ) : (
                          <Gift className="mr-2 h-4 w-4" />
                        )}
                        {t('claim')}
                      </Button>
                    ) : (
                      <span className="text-body text-muted-foreground">{t('notCompleted')}</span>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

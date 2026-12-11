// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Check, Gift, Loader2, RotateCw } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Button, Card, CardContent, TapTarget } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { BackButton, AuthGatePrompt } from '@/components/common'

type TaskType = 'daily' | 'weekly' | 'newbie'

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

const TABS: TaskType[] = ['daily', 'weekly', 'newbie']

export default function PointsTasksPage() {
  const t = useTranslations('points.tasks')
  const qc = useQueryClient()
  const [tab, setTab] = React.useState<TaskType>('daily')
  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const tasksQ = useQuery({
    queryKey: ['points', 'tasks', tab],
    queryFn: () =>
      apiOrThrow<{ list: TaskItem[] }>(`/points/tasks?type=${tab}`).then((d) => d.list ?? []),
    enabled: allow,
  })

  const claimQ = useMutation({
    mutationFn: (code: string) =>
      apiOrThrow<{ reward: number }>(`/points/tasks/${code}/claim`, { method: 'POST' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['points', 'tasks'] })
      void qc.invalidateQueries({ queryKey: ['points'] })
    },
  })

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-4">
      <div className="mb-4 flex items-center justify-between">
        <BackButton fallbackHref="/points" />
        <h1 className="text-lg font-medium">{t('title')}</h1>
        <div className="w-10" />
      </div>
      <p className="mb-4 text-body text-muted-foreground">{t('subtitle')}</p>

      {/* 2026-09-30 登录态门 */}
      {allow ? (
        <>
          <div className="mb-4 flex gap-2">
            {TABS.map((key) => (
              <TapTarget
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-body transition-colors',
                  tab === key
                    ? 'bg-cta text-cta-foreground'
                    : 'bg-secondary text-secondary-foreground hover:bg-secondary/70',
                )}
              >
                {t(`tab.${key}`)}
              </TapTarget>
            ))}
          </div>

          {tasksQ.isLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 shrink-0 animate-spin" />
              <span>{t('loading')}</span>
            </div>
          ) : tasksQ.isError ? (
            <div className="rounded-lg border border-border bg-card p-3 text-center">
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
                  task.target > 0
                    ? Math.min(100, Math.round((task.progress / task.target) * 100))
                    : 0
                return (
                  <Card key={task.id}>
                    <CardContent className="min-[640px]:p-3 p-3">
                      <div className="mb-1 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate text-body font-medium">{task.title}</h3>
                          <p className="mt-0.5 text-label text-muted-foreground">
                            {task.description}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-md bg-secondary px-2 py-1 text-label font-medium text-secondary-foreground">
                          +{task.reward}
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
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                              <Gift className="mr-2 h-4 w-4" />
                            )}
                            {t('claim')}
                          </Button>
                        ) : (
                          <span className="text-body text-muted-foreground">
                            {t('notCompleted')}
                          </span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      ) : (
        <AuthGatePrompt message="请先登录后查看积分任务" />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

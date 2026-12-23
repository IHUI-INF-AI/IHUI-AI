// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 项目详情 · AI 工作区面板。
 *
 * 此前这里用 AI_MOCK 展示写死的代码 diff（src/auth.ts）、任务（Alice / review 认证模块）、
 * 例行程序（每日构建）和文件夹，与当前项目毫无关系，用户会误以为是真实项目数据。
 * 现改为接入已有真实接口：
 *   - 任务：GET /api/workspace/agent/tasks（当前用户运行中的任务）
 *   - 例行程序：GET/PATCH/POST /api/workspace/routines（查看/启停/立即运行）
 * 没有真实数据源的 diff 与文件夹演示页签已移除，不再用样例冒充项目内容。
 */

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { Button, Tabs, TabsContent, TabsList, TabsTrigger } from '@ihui/ui-react'
import { TaskListPanel } from '@/components/ai/task-list-panel'
import { RoutinesPanel } from '@/components/ai/routines-panel'
import { toast } from '@/components/common'
import { fetchApi } from '@/lib/api'

interface AgentTaskDto {
  taskId: string
  goal?: string
  status?: 'running' | 'completed' | 'failed' | 'canceled'
  model?: string
}

interface RoutineDto {
  id: string
  name: string
  cronExpression: string
  enabled: boolean
  lastRun?: number | null
}

type TaskItem = React.ComponentProps<typeof TaskListPanel>['tasks'][number]
type RoutineItem = React.ComponentProps<typeof RoutinesPanel>['routines'][number]

const TASK_STATUS: Record<string, TaskItem['status']> = {
  running: 'in-progress',
  completed: 'done',
  failed: 'blocked',
  canceled: 'blocked',
}

function formatLastRun(lastRun: number | null | undefined): string | undefined {
  if (!lastRun || !Number.isFinite(lastRun)) return undefined
  const date = new Date(lastRun * 1000)
  if (Number.isNaN(date.getTime())) return undefined
  return new Intl.DateTimeFormat(undefined, {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

async function loadTasks(): Promise<TaskItem[]> {
  const res = await fetchApi<{ tasks?: Record<string, AgentTaskDto> }>('/api/workspace/agent/tasks')
  if (!res.success) throw new Error(res.error || 'loadFailed')
  return Object.values(res.data?.tasks ?? {}).map((task) => ({
    id: task.taskId,
    title: task.goal?.trim() || task.taskId,
    status: TASK_STATUS[task.status ?? ''] ?? 'in-progress',
    assignee: task.model,
  }))
}

async function loadRoutines(): Promise<RoutineItem[]> {
  const res = await fetchApi<{ routines?: RoutineDto[] }>('/api/workspace/routines')
  if (!res.success) throw new Error(res.error || 'loadFailed')
  return (res.data?.routines ?? []).map((routine) => ({
    id: routine.id,
    name: routine.name,
    schedule: routine.cronExpression,
    enabled: routine.enabled,
    lastRun: formatLastRun(routine.lastRun),
  }))
}

export function AIWorkspaceTabs() {
  const t = useTranslations('workspace.tabs')
  const tc = useTranslations('common')
  const queryClient = useQueryClient()

  const tasksQuery = useQuery({
    queryKey: ['workspace', 'agent-tasks'],
    queryFn: loadTasks,
    refetchInterval: 15_000,
  })

  const routinesQuery = useQuery({
    queryKey: ['workspace', 'routines'],
    queryFn: loadRoutines,
  })

  const toggleRoutine = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      const res = await fetchApi(`/api/workspace/routines/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
      })
      if (!res.success) throw new Error(res.error || 'loadFailed')
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['workspace', 'routines'] }),
    onError: () => toast.error(tc('loadFailed')),
  })

  const runRoutine = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetchApi(`/api/workspace/routines/${id}/trigger`, { method: 'POST' })
      if (!res.success) throw new Error(res.error || 'loadFailed')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', 'agent-tasks'] })
    },
    onError: () => toast.error(tc('loadFailed')),
  })

  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold">{t('title')}</h2>
      <Tabs defaultValue="tasks">
        <TabsList>
          <TabsTrigger value="tasks">{t('tasks')}</TabsTrigger>
          <TabsTrigger value="routines">{t('routines')}</TabsTrigger>
        </TabsList>

        <TabsContent value="tasks" className="mt-3 space-y-3">
          {tasksQuery.isLoading ? (
            <p className="rounded-xl bg-card px-4 py-8 text-center text-body text-muted-foreground">
              {tc('loading')}
            </p>
          ) : tasksQuery.isError ? (
            <div className="flex flex-col items-center gap-2 rounded-xl bg-card px-4 py-8 text-center">
              <p className="text-body text-muted-foreground">{tc('loadFailed')}</p>
              <Button variant="outline" size="sm" onClick={() => void tasksQuery.refetch()}>
                {tc('retry')}
              </Button>
            </div>
          ) : (
            <TaskListPanel tasks={tasksQuery.data ?? []} />
          )}
        </TabsContent>

        <TabsContent value="routines" className="mt-3 space-y-3">
          {routinesQuery.isLoading ? (
            <p className="rounded-xl bg-card px-4 py-8 text-center text-body text-muted-foreground">
              {tc('loading')}
            </p>
          ) : routinesQuery.isError ? (
            <div className="flex flex-col items-center gap-2 rounded-xl bg-card px-4 py-8 text-center">
              <p className="text-body text-muted-foreground">{tc('loadFailed')}</p>
              <Button variant="outline" size="sm" onClick={() => void routinesQuery.refetch()}>
                {tc('retry')}
              </Button>
            </div>
          ) : (
            <RoutinesPanel
              routines={routinesQuery.data ?? []}
              onToggle={(id) => {
                const current = routinesQuery.data?.find((routine) => routine.id === id)
                if (!current) return
                toggleRoutine.mutate({ id, enabled: !current.enabled })
              }}
              onRun={(id) => runRoutine.mutate(id)}
            />
          )}
        </TabsContent>
      </Tabs>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

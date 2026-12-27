// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 发布日历页 — 拉取任务 + 组合 PublishCalendar 组件。
 * 拖拽改期调真实 reschedule API(2026-08-17 修复,原为纯 toast 假改期)。
 *
 * AGENTS.md §4:< 200 行 / rounded-md / 无分割线
 */

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { Loading } from '@ihui/ui-react'
import { apiOrThrow } from '@/lib/api'
import { useToast } from '@/hooks/use-toast'
import { PublishCalendar, type ScheduledTask } from '@/components/publish/PublishCalendar'
import { reschedulePublishTask } from '@ihui/api-client'
import { PageShell } from '@/components/common'
import { createDateFormatter } from '@/lib/date-format'

interface Task {
  id: number
  taskId?: string
  title: string
  status: string
  scheduledAt?: string | null
  createdAt?: string
  targets?: ReadonlyArray<{ platform: string; accountId?: number }>
}

export default function CalendarPage() {
  const t = useTranslations('publish')
  const toast = useToast()
  const router = useRouter()
  const [tasks, setTasks] = React.useState<ScheduledTask[]>([])
  const [loading, setLoading] = React.useState(true)
  const [reschedulingId, setReschedulingId] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiOrThrow<{ items?: Task[]; list?: Task[] } | Task[]>(
        '/api/publish/tasks?limit=200',
      )
      const list = Array.isArray(res) ? res : (res.items ?? res.list ?? [])
      setTasks(
        list.map((task) => ({
          // 2026-08-17 修复:改期接口需要字符串 task_id(pub-xxx),原用数字 id
          id: task.taskId ?? String(task.id),
          title: task.title,
          scheduledAt: task.scheduledAt ?? task.createdAt ?? new Date().toISOString(),
          status: (task.status === 'success'
            ? 'published'
            : task.status === 'failed'
              ? 'failed'
              : task.status === 'scheduled'
                ? 'scheduled'
                : 'draft') as ScheduledTask['status'],
          platform: task.targets?.[0]?.platform,
        })),
      )
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    } finally {
      setLoading(false)
    }
  }, [toast])

  React.useEffect(() => {
    void load()
  }, [load])

  async function handleReschedule(taskId: string, newDate: Date) {
    if (reschedulingId) return
    setReschedulingId(taskId)
    try {
      const iso = newDate.toISOString()
      const r = await reschedulePublishTask(taskId, iso)
      if (r.success && r.data?.ok) {
        toast.success(
          t('calendar.rescheduled', {
            date: createDateFormatter('zh-CN', 'yearMonthDay').format(newDate),
          }),
        )
        void load()
      } else {
        toast.error(r.error || t('calendar.rescheduleFailed'))
      }
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    } finally {
      setReschedulingId(null)
    }
  }

  function handleCreateTask(date: Date) {
    const dateStr = date.toISOString().slice(0, 16)
    router.push(`/publish/new?scheduled=${encodeURIComponent(dateStr)}`)
  }

  return (
    <PageShell className="space-y-3">
      <div>
        <h2 className="text-base font-semibold">{t('calendar.title')}</h2>
        <p className="text-label text-muted-foreground">{t('calendar.subtitle')}</p>
      </div>
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
        </div>
      ) : (
        <PublishCalendar
          tasks={tasks}
          onReschedule={handleReschedule}
          onCreateTask={handleCreateTask}
        />
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

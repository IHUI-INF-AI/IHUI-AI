// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import {
  PatrolScreen,
  type PatrolConfirmOptions,
  type PatrolFormValues,
  type PatrolRunView,
  type PatrolTaskView,
} from '@ihui/rn-app/pilot'
import {
  createPatrolTask,
  deletePatrolTask,
  listPatrolRuns,
  listPatrolTasks,
  runPatrolTaskNow,
  updatePatrolTask,
  type PatrolTask,
} from '@ihui/api-client'
import { ConfirmDialog } from '@/components/feedback'
import { useTheme } from '@/hooks/use-theme'

function toView(task: PatrolTask): PatrolTaskView {
  return {
    id: task.id,
    name: task.name,
    patrolType: task.patrolType,
    target: task.target,
    prompt: task.prompt,
    rrule: task.rrule,
    status: task.status,
    nextRunAt: task.nextRunAt,
    lastResult: task.lastResult
      ? {
          status: task.lastResult.status,
          summary: task.lastResult.summary,
          conversationId: task.lastResult.conversationId ?? null,
        }
      : null,
  }
}

/**
 * 主动巡逻：共享屏 PatrolScreen 的 Web 承载器。
 * 2026-12-07 收编：原 356 行 Web 版（列表 + 两个弹层 + 删除确认）改为共享屏，
 * 内联表单/历史展开/动作触发由屏渲染；本文件只做 API 编排、toast 与
 * 异步确认桥（ConfirmDialog 受控包一层 Promise）。
 */
export default function PatrolPage() {
  const t = useTranslations('patrol')
  const router = useRouter()
  const { resolvedTheme } = useTheme()

  const [tasks, setTasks] = React.useState<PatrolTaskView[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [confirmState, setConfirmState] = React.useState<{
    options: PatrolConfirmOptions
    resolve: (ok: boolean) => void
  } | null>(null)

  const load = React.useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await listPatrolTasks({ limit: 100 })
      setTasks(res.items.map(toView))
    } catch (e) {
      setError(e instanceof Error ? e.message : t('toast.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [t])

  React.useEffect(() => {
    void load()
  }, [load])

  const askConfirm = (options: PatrolConfirmOptions): Promise<boolean> =>
    new Promise((resolve) => setConfirmState({ options, resolve }))

  return (
    <>
      <PatrolScreen
        t={t}
        tasks={tasks}
        loading={loading}
        error={error}
        onRefresh={load}
        onSave={async (values: PatrolFormValues, id?: string) => {
          try {
            if (id) {
              await updatePatrolTask(id, {
                name: values.name,
                patrolType: values.patrolType,
                target: values.target || null,
                prompt: values.prompt || null,
                rrule: values.rrule,
              })
              toast.success(t('toast.updated'))
            } else {
              await createPatrolTask({
                name: values.name,
                patrolType: values.patrolType,
                target: values.target || undefined,
                prompt: values.prompt || undefined,
                rrule: values.rrule,
              })
              toast.success(t('toast.created'))
            }
            await load()
          } catch (e) {
            toast.error(t('toast.saveFailed'), { description: e instanceof Error ? e.message : undefined })
            throw e
          }
        }}
        onRunNow={async (id) => {
          try {
            const res = await runPatrolTaskNow(id)
            if (res.status === 'issue' && res.conversationId) {
              toast.success(t('toast.runDone'), { description: t('toast.runIssueFound') })
            } else {
              toast.success(t('toast.runDone'), { description: res.summary.slice(0, 120) })
            }
            await load()
          } catch (e) {
            toast.error(t('toast.runFailed'), { description: e instanceof Error ? e.message : undefined })
            throw e
          }
        }}
        onToggleStatus={async (id, next) => {
          try {
            await updatePatrolTask(id, { status: next })
            toast.success(next === 'active' ? t('toast.resumed') : t('toast.paused'))
            await load()
          } catch (e) {
            toast.error(t('toast.updateFailed'), { description: e instanceof Error ? e.message : undefined })
            throw e
          }
        }}
        onDelete={async (id) => {
          try {
            await deletePatrolTask(id)
            toast.success(t('toast.deleted'))
            await load()
          } catch (e) {
            toast.error(t('toast.deleteFailed'), { description: e instanceof Error ? e.message : undefined })
            throw e
          }
        }}
        onLoadRuns={async (id): Promise<PatrolRunView[]> => {
          const res = await listPatrolRuns(id)
          return res.items.map((r) => ({
            id: r.id,
            status: r.status,
            summary: r.summary,
            conversationId: r.conversationId,
            createdAt: r.createdAt,
          }))
        }}
        onOpenConversation={(conversationId) =>
          router.push(`/chat?conversationId=${encodeURIComponent(conversationId)}`)
        }
        onConfirm={askConfirm}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      />
      <ConfirmDialog
        open={!!confirmState}
        title={confirmState?.options.title ?? ''}
        content={confirmState?.options.message}
        variant={confirmState?.options.destructive ? 'danger' : 'default'}
        onConfirm={() => {
          confirmState?.resolve(true)
          setConfirmState(null)
        }}
        onCancel={() => {
          confirmState?.resolve(false)
          setConfirmState(null)
        }}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import { formatIntlDate } from '@/lib/format'
import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt, Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { Workflow } from 'lucide-react'
import { Loading } from '@ihui/ui-react'

import { InstanceHeader } from './InstanceHeader'
import { InstanceTasks } from './InstanceTasks'
import { InstanceLogs } from './InstanceLogs'
import {
  getWorkflowInstance,
  getWorkflowInstanceLogs,
  getWorkflowInstanceTasks,
} from '@ihui/api-client'
import type { LogLevel } from './types'

export default function InstanceDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const t = useTranslations('workflows')
  const tc = useTranslations('common')
  // 2026-10-15 登录态门(与 settings/notifications 同型):/api/workflows/instances/* = 当前用户的实例,
  // 未就绪/未登录不发注定 401 的请求,改显登录引导
  const { ready, allow } = useAuthGate()
  const locale = useLocale()
  const [logLevel, setLogLevel] = React.useState<'all' | LogLevel>('all')

  const instQ = useQuery({
    queryKey: ['wf', 'instance', id],
    queryFn: async () => {
      const r = await getWorkflowInstance(id)
      if (!r.success) throw new Error(r.error)
      return r.data.instance
    },
    enabled: allow,
  })
  const tasksQ = useQuery({
    queryKey: ['wf', 'instance', id, 'tasks'],
    queryFn: async () => {
      const r = await getWorkflowInstanceTasks(id)
      if (!r.success) throw new Error(r.error)
      return r.data.list ?? []
    },
    enabled: allow,
  })
  const logsQ = useQuery({
    queryKey: ['wf', 'instance', id, 'logs'],
    queryFn: async () => {
      const r = await getWorkflowInstanceLogs(id)
      if (!r.success) throw new Error(r.error)
      return r.data.list ?? []
    },
    enabled: allow,
  })

  const fmt = (v?: string) =>
    formatIntlDate(v, locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })

  // 登录态门:未确认登录态前先显示校验中，确认未登录再给登录引导
  if (!ready)
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('checkingAuth')}
      </div>
    )

  if (!allow)
    return (
      <div className="space-y-4 px-4 py-4">
        <AuthGatePrompt message={t('needLogin')} />
      </div>
    )

  if (instQ.isLoading)
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  if (instQ.error || !instQ.data)
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
        {instQ.error ? (
          <ErrorState
            message={toFriendlyOr(instQ.error, tc('loadFailed'))}
            onRetry={() => void instQ.refetch()}
            retryLabel={tc('retry')}
          />
        ) : (
          <Empty icon={Workflow} title={t('instanceDetail.notFound')} />
        )}
      </div>
    )

  const inst = instQ.data
  const tasks = tasksQ.data ?? []
  const logs = (logsQ.data ?? []).filter((l) => logLevel === 'all' || l.level === logLevel)

  return (
    <div className="space-y-4 px-4 py-4">
      <InstanceHeader
        inst={inst}
        fmt={fmt}
        onBack={() => router.push(inst.workflowId ? `/workflows/${inst.workflowId}` : '/workflows')}
      />
      <InstanceTasks
        tasks={tasks}
        isLoading={tasksQ.isLoading}
        error={(tasksQ.error as Error | null)?.message ?? null}
        onRetry={() => void tasksQ.refetch()}
      />
      <InstanceLogs
        logs={logs}
        isLoading={logsQ.isLoading}
        logLevel={logLevel}
        setLogLevel={setLogLevel}
        fmt={fmt}
        error={(logsQ.error as Error | null)?.message ?? null}
        onRetry={() => void logsQ.refetch()}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

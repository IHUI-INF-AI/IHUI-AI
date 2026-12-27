// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import {
  buildWorkflowIntervalTriggerConfig,
  parseWorkflowScheduleInterval,
} from '@ihui/shared/utils/workflow-schedule-input'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Workflow } from 'lucide-react'
import { Loading } from '@ihui/ui-react'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { WorkflowCardList } from './WorkflowCardList'
import { createWorkflow, listWorkflows } from '@ihui/api-client'
import { EMPTY_FORM } from './helpers'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

/** 创建弹窗内含 @xyflow/react 流程图编辑器:只在用户点击「新建工作流」时按需加载。 */
const WorkflowCreateDialog = dynamic(
  () => import('./WorkflowCreateDialog').then((m) => m.WorkflowCreateDialog),
  { loading: () => null },
)

export default function WorkflowsPageClient() {
  const t = useTranslations('workflows')
  const tc = useTranslations('common')
  // 工作流属于当前用户的私有数据：未确认登录态前不请求，也不展示可创建入口
  const { ready, allow } = useAuthGate()
  const router = useRouter()
  const qc = useQueryClient()

  const wfsQ = useQuery({
    queryKey: ['workflows'],
    queryFn: async () => {
      const r = await listWorkflows()
      if (!r.success) throw new Error(r.error)
      return r.data.list ?? []
    },
    enabled: allow,
  })

  const [createOpen, setCreateOpen] = React.useState(false)
  const [form, setForm] = React.useState(EMPTY_FORM)
  const [formErr, setFormErr] = React.useState<string | null>(null)

  const createMut = useMutation({
    mutationFn: async (payload: {
      stepsToSubmit: string
      triggerConfig?: Record<string, unknown>
    }) => {
      let steps: unknown[]
      try {
        steps = JSON.parse(payload.stepsToSubmit) as unknown[]
      } catch {
        throw new Error(t('create.invalidSteps'))
      }
      const r = await createWorkflow({
        name: form.name,
        description: form.description,
        triggerType: form.triggerType,
        ...(payload.triggerConfig ? { triggerConfig: payload.triggerConfig } : {}),
        steps,
      })
      return unwrapApiResult(r)
    },
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ['workflows'] })
      setCreateOpen(false)
      setForm(EMPTY_FORM)
      setFormErr(null)
      const created = d as { workflow?: { id?: string } }
      const wfId = created?.workflow?.id
      if (wfId) router.push(`/workflows/${wfId}`)
    },
    onError: (e: Error) => setFormErr(toUserFriendlyMessage(e)),
  })

  const handleCreate = (e: React.FormEvent, steps: string) => {
    e.preventDefault()
    setFormErr(null)
    if (!form.name.trim()) {
      setFormErr(t('create.nameRequired'))
      return
    }
    let triggerConfig: Record<string, unknown> | undefined
    if (form.triggerType === 'schedule') {
      const interval = parseWorkflowScheduleInterval(form.scheduleInterval)
      if (!interval.ok) {
        setFormErr(t('create.scheduleIntervalInvalid'))
        return
      }
      triggerConfig = buildWorkflowIntervalTriggerConfig(null, interval.minutes)
    }
    createMut.mutate({ stepsToSubmit: steps, triggerConfig })
  }

  const handleOpenChange = (o: boolean) => {
    if (!o && createMut.isPending) return
    setCreateOpen(o)
    if (!o) {
      setForm(EMPTY_FORM)
      setFormErr(null)
    }
  }

  return (
    <PageShell className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="flex items-center gap-2 page-title">
            <Workflow className="h-6 w-6 text-primary" />
            {t('title')}
          </h1>
          <p className="page-subtitle">{t('subtitle')}</p>
          <Link
            href="/automations"
            className="mt-1 inline-block text-label text-muted-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline"
          >
            {t('relatedAutomation')}
          </Link>
        </div>
        {allow && createOpen ? (
          <WorkflowCreateDialog
            open={createOpen}
            onOpenChange={handleOpenChange}
            form={form}
            setForm={setForm}
            formErr={formErr}
            createPending={createMut.isPending}
            onSubmit={handleCreate}
            onCancel={() => setCreateOpen(false)}
          />
        ) : null}
      </div>
      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('checkingAuth')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('needLogin')} />
      ) : wfsQ.error ? (
        <ErrorState
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(wfsQ.error)}
          onRetry={() => void wfsQ.refetch()}
          retryLabel={tc('retry')}
        />
      ) : (
        <WorkflowCardList
          wfs={wfsQ.data ?? []}
          isLoading={wfsQ.isLoading}
          onItemClick={(id) => router.push(`/workflows/${id}`)}
          onCreate={() => setCreateOpen(true)}
        />
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

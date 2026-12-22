// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Workflow } from 'lucide-react'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { WorkflowCardList } from './WorkflowCardList'
import { createWorkflow, listWorkflows } from '@ihui/api-client'
import { EMPTY_FORM } from './helpers'
import { PageShell } from '@/components/common'

/** 创建弹窗内含 @xyflow/react 流程图编辑器:只在用户点击「新建工作流」时按需加载。 */
const WorkflowCreateDialog = dynamic(
  () => import('./WorkflowCreateDialog').then((m) => m.WorkflowCreateDialog),
  { loading: () => null },
)

export default function WorkflowsPageClient() {
  const t = useTranslations('workflows')
  // 2026-10-15 登录态门(与 settings/notifications 同型):/api/workflows = 当前用户的工作流,
  // 未就绪/未登录不发注定 401 的查询(失败仅落空态,不加渲染门)
  const { allow } = useAuthGate()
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
    mutationFn: async (stepsToSubmit: string) => {
      let steps: unknown[]
      try {
        steps = JSON.parse(stepsToSubmit) as unknown[]
      } catch {
        throw new Error(t('create.invalidSteps'))
      }
      const r = await createWorkflow({
        name: form.name,
        description: form.description,
        triggerType: form.triggerType,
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
    onError: (e: Error) => setFormErr(e.message),
  })

  const handleCreate = (e: React.FormEvent, steps: string) => {
    e.preventDefault()
    setFormErr(null)
    if (!form.name.trim()) {
      setFormErr(t('create.nameRequired'))
      return
    }
    createMut.mutate(steps)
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
        {createOpen ? (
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
      <WorkflowCardList
        wfs={wfsQ.data ?? []}
        isLoading={wfsQ.isLoading}
        onItemClick={(id) => router.push(`/workflows/${id}`)}
        onCreate={() => setCreateOpen(true)}
      />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

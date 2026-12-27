// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeCloseFormHandler, makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Workflow, Plus } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { WorkflowsTable } from './WorkflowsTable'
import { WorkflowDialog } from './WorkflowDialog'
import { WorkflowViewDialog, WorkflowDeleteDialog } from './WorkflowDialogs'
import { createWorkflow, deleteWorkflow, updateWorkflow } from '@ihui/api-client'
import { fetchWorkflows, EMPTY_FORM, stepsToText, textToSteps } from './helpers'
import type { WorkflowItem, WorkflowForm } from './types'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

export default function AdminWorkflowsPage() {
  const t = useTranslations('admin.workflows')
  const qc = useQueryClient()
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<WorkflowItem | null>(null)
  const [form, setForm] = React.useState<WorkflowForm>(EMPTY_FORM)
  const [err, setErr] = React.useState<string | null>(null)
  const [delId, setDelId] = React.useState<string | null>(null)
  const [viewItem, setViewItem] = React.useState<WorkflowItem | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'workflows'],
    queryFn: fetchWorkflows,
  })

  const workflows = data ?? []
  const total = workflows.length

  const saveMut = useMutation({
    mutationFn: async () => {
      const steps = textToSteps(form.stepsText)
      const body = {
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        triggerType: form.triggerType,
        steps,
      }
      const r = editing ? await updateWorkflow(editing.id, body) : await createWorkflow(body)
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'workflows'] })
      close()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const delMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await deleteWorkflow(id)
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'workflows'] })
      setDelId(null)
    },
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY_FORM, setErr, setOpen })
  function openEdit(w: WorkflowItem) {
    openEditFormDialog({
      item: w,
      toForm: (w) => ({
        name: w.name,
        description: w.description ?? '',
        triggerType: w.triggerType,
        stepsText: stepsToText(w.steps),
      }),
      setEditing,
      setForm,
      setErr,
      setOpen,
    })
  }
  const close = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing, setErr })
  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!form.name.trim()) {
      setErr(t('nameRequired'))
      return
    }
    const stepCount = form.stepsText.split('\n').filter((s) => s.trim()).length
    if (stepCount === 0) {
      setErr(t('stepsRequired'))
      return
    }
    saveMut.mutate()
  }

  return (
    <AdminPageContainer>
      <div className="flex items-start justify-between">
        <AdminPageHeading icon={Workflow} title={t('title')} subtitle={t('subtitle')} />
        <Button onClick={openCreate} size="sm">
          <Plus className="mr-1.5 h-4 w-4" />
          {t('create')}
        </Button>
      </div>

      <WorkflowsTable
        list={workflows}
        isLoading={isLoading}
        error={error as Error | null}
        onView={setViewItem}
        onEdit={openEdit}
        onDelete={setDelId}
      />

      <div className="text-body text-muted-foreground">{t('total', { total })}</div>

      <WorkflowDialog
        open={open}
        editing={editing}
        form={form}
        err={err}
        isPending={saveMut.isPending}
        onFormChange={setForm}
        onClose={close}
        onSubmit={submit}
      />

      <WorkflowViewDialog item={viewItem} onClose={() => setViewItem(null)} />

      <WorkflowDeleteDialog
        delId={delId}
        isPending={delMut.isPending}
        onClose={() => setDelId(null)}
        onConfirm={() => {
          if (delId) delMut.mutate(delId)
        }}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

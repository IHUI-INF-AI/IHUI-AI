// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import {
  makeCloseFormHandler,
  createRequiredFormSubmit,
  openEditFormDialog,
  openFormDialog,
} from '@/lib/form-dialog'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { School, Plus } from 'lucide-react'

import { Button } from '@ihui/ui-react'

import { EduSettingsFilter } from './EduSettingsFilter'
import { EduSettingsTable } from './EduSettingsTable'
import { EduSettingsDialog } from './EduSettingsDialog'
import { normList, parseJson, EMPTY_FORM, eduSettingToForm } from './helpers'
import { apiOrThrow } from '@/lib/api'
import type { EduSetting, EduSettingForm } from './types'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { useConfirm } from '@/hooks/use-confirm'

export default function AdminEduSettingsPage() {
  const t = useTranslations('admin.eduSettings')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const qc = useQueryClient()
  const [group, setGroup] = React.useState<'all' | string>('all')
  const [groupInput, setGroupInput] = React.useState('')
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<EduSetting | null>(null)
  const [form, setForm] = React.useState<EduSettingForm>(EMPTY_FORM)
  const [err, setErr] = React.useState<string | null>(null)

  const { data: list = [], isLoading } = useQuery({
    queryKey: ['admin', 'edu-settings'],
    queryFn: async () => {
      const all: EduSetting[] = []
      for (let page = 1; page <= 50; page++) {
        const d = await apiOrThrow<{ list?: unknown; total?: number }>(
          `/api/admin/edu-settings?page=${page}&pageSize=100`,
        )
        const rows = normList(d)
        all.push(...rows)
        if (rows.length < 100 || (d.total && all.length >= d.total)) break
      }
      return all
    },
  })
  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        group: form.group,
        key: form.key,
        value: form.value || undefined,
        type: form.type,
        credentials: parseJson(form.credentialsJson),
        isPublic: form.isPublic,
        sort: form.sort,
        status: form.status,
        description: form.description || undefined,
      }
      return editing
        ? apiOrThrow(`/api/admin/edu-settings/${editing.id}`, {
            method: 'PATCH',
            body: JSON.stringify(body),
          })
        : apiOrThrow('/api/admin/edu-settings', { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'edu-settings'] })
      close()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const delMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`/api/admin/edu-settings/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'edu-settings'] }),
  })

  const groups = React.useMemo(() => {
    const set = new Set<string>()
    list.forEach((c) => set.add(c.group))
    return Array.from(set)
  }, [list])

  function openCreate() {
    openFormDialog({
      setEditing,
      setForm,
      form: { ...EMPTY_FORM, group: group === 'all' ? 'site' : group },
      setErr,
      setOpen,
    })
  }
  function openEdit(c: EduSetting) {
    openEditFormDialog({
      item: c,
      toForm: eduSettingToForm,
      setEditing,
      setForm,
      setErr,
      setOpen,
    })
  }
  const close = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing, setErr })
  const submit = createRequiredFormSubmit({
    setErr,
    requiredValue: form.key,
    requiredMessage: t('keyRequired'),
    onSubmit: () => saveMut.mutate(),
  })
  async function handleDelete(c: EduSetting) {
    if (!(await confirm({ title: t('deleteConfirm'), variant: 'destructive' }))) return
    delMut.mutate(c.id)
  }
  function handleAddGroup() {
    if (groupInput.trim()) {
      setGroup(groupInput.trim())
      setGroupInput('')
    }
  }

  const filtered = group === 'all' ? list : list.filter((c) => c.group === group)

  return (
    <AdminPageContainer>
      <div className="flex items-start justify-between">
        <AdminPageHeading icon={School} title={t('title')} subtitle={t('subtitle')} />
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          {t('create')}
        </Button>
      </div>

      <EduSettingsFilter
        group={group}
        groups={groups}
        groupInput={groupInput}
        setGroup={setGroup}
        setGroupInput={setGroupInput}
        onAddGroup={handleAddGroup}
      />

      <EduSettingsTable
        list={filtered}
        isLoading={isLoading}
        onEdit={openEdit}
        onDelete={handleDelete}
        deletePending={delMut.isPending}
      />

      <EduSettingsDialog
        open={open}
        editing={editing}
        form={form}
        setForm={setForm}
        err={err}
        savePending={saveMut.isPending}
        onSubmit={submit}
        onClose={close}
      />
      <ConfirmDialogRenderer />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

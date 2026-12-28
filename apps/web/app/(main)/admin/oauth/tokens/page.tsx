// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeOpenEditFormHandler, makeCloseFormHandler, makeOpenFormHandler } from '@/lib/form-dialog'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Plus, Download, Key } from 'lucide-react'
import { exportAllFromApi, stripPagingParams } from '@/lib/export-utils'
import { HasPermi } from '@/components/auth/HasPermi'
import { Button } from '@ihui/ui-react'

import { OauthTokenFilter } from './OauthTokenFilter'
import { OauthTokenTable } from './OauthTokenTable'
import { OauthTokenDialog } from './OauthTokenDialog'
import { apiOrThrow } from '@/lib/api'
import {
  RESOURCE,
  PERM,
  PAGE_SIZE,
  EMPTY_FORM,
  exportCols,
  SEARCH_FIELDS,
  FIELDS,
  DATE_FIELDS,
  itemToForm,
  emptySearch,
} from './helpers'
import type { FormState, Item } from './types'
import { ListPager, AdminPageContainer, AdminPageTitle } from '@/components/common'
import { finishMutationSave, finishMutationDelete } from '@/lib/mutation-feedback'

export default function AuthTokensPage() {
  const t = useTranslations('admin.oauthTokens')
  const qc = useQueryClient()
  const [search, setSearch] = React.useState<FormState>(emptySearch())
  const [page, setPage] = React.useState(1)
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Item | null>(null)
  const [form, setForm] = React.useState<FormState>(EMPTY_FORM)
  const [delId, setDelId] = React.useState<string | null>(null)

  const params = React.useMemo(() => {
    const p: Record<string, string> = { pageNum: String(page), pageSize: String(PAGE_SIZE) }
    for (const f of SEARCH_FIELDS) {
      const v = search[f.key]?.trim()
      if (v) p[f.key] = v
    }
    return p
  }, [search, page])

  const { data, isLoading } = useQuery({
    queryKey: ['admin', PERM, params],
    queryFn: () =>
      apiOrThrow<{ list: Item[]; total: number }>(`${RESOURCE}?${new URLSearchParams(params)}`),
  })
  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const saveMut = useMutation({
    mutationFn: () =>
      editing
        ? apiOrThrow(`${RESOURCE}/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) })
        : apiOrThrow(RESOURCE, { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: () =>
      finishMutationSave({
        invalidate: () => qc.invalidateQueries({ queryKey: ['admin', PERM] }),
        close,
        edited: Boolean(editing),
        toast,
        updatedText: t('updatedSuccess'),
        createdText: t('createdSuccess'),
      }),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const delMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`${RESOURCE}/${id}`, { method: 'DELETE' }),
    onSuccess: () =>
      finishMutationDelete({
        invalidate: () => qc.invalidateQueries({ queryKey: ['admin', PERM] }),
        clearSelection: () => setDelId(null),
        toast,
      }),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY_FORM, setOpen })
  const openEdit = makeOpenEditFormHandler({ toForm: itemToForm, setEditing, setForm, setOpen })
  const close = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing })
  function submit(e: React.FormEvent) {
    e.preventDefault()
    for (const f of FIELDS)
      if (f.required && !form[f.key]?.trim()) {
        toast.error(t('requiredField', { field: t(f.label) }))
        return
      }
    for (const d of DATE_FIELDS)
      if (d.required && !form[d.key]?.trim()) {
        toast.error(t('requiredField', { field: t(d.label) }))
        return
      }
    saveMut.mutate()
  }
  function handleReset() {
    setSearch(emptySearch())
    setPage(1)
  }
  async function handleExport() {
    const ok = await exportAllFromApi(
      RESOURCE,
      t('exportFilename'),
      exportCols((k) => t(k)),
      undefined,
      { pageParam: 'pageNum', params: stripPagingParams(params) },
    )
    if (!ok) toast.error(t('exportFailed'))
  }

  return (
    <AdminPageContainer>
      <div className="flex items-center justify-between">
        <AdminPageTitle className="flex items-center gap-2">
          <Key className="h-6 w-6 text-primary" />
          {t('title')}
        </AdminPageTitle>
        <div className="flex gap-2">
          <HasPermi code={`${PERM}:export`}>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-4 w-4" />
              {t('export')}
            </Button>
          </HasPermi>
          <HasPermi code={`${PERM}:add`}>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              {t('add')}
            </Button>
          </HasPermi>
        </div>
      </div>

      <OauthTokenFilter
        search={search}
        setSearch={setSearch}
        onSearch={() => setPage(1)}
        onReset={handleReset}
      />

      <OauthTokenTable
        list={list}
        isLoading={isLoading}
        onEdit={openEdit}
        onDelete={(id) => setDelId(id)}
      />

      {total > 0 && (
        <ListPager
          summary={t('summary', { total, page, totalPages })}
          page={page}
          totalPages={totalPages}
          prevLabel={t('prev')}
          nextLabel={t('next')}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => p + 1)}
        />
      )}

      <OauthTokenDialog
        open={open}
        editing={editing}
        form={form}
        setForm={setForm}
        savePending={saveMut.isPending}
        onSubmit={submit}
        onClose={close}
        delId={delId}
        delPending={delMut.isPending}
        onConfirmDelete={() => delId && delMut.mutate(delId)}
        onCancelDelete={() => setDelId(null)}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
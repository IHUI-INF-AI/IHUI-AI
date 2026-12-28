// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { openEditFormDialog, openFormDialog } from '@/lib/form-dialog'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { Briefcase, Plus, Download } from 'lucide-react'

import { exportAllFromApi } from '@/lib/export-utils'
import { HasPermi } from '@/components/auth/HasPermi'
import { useBatchMutation } from '@/hooks/use-batch-mutation'
import { useConfirm } from '@/hooks/use-confirm'
import { Button } from '@ihui/ui-react'
import { PostFilter } from './PostFilter'
import { PostTable } from './PostTable'
import { PostDialog } from './PostDialog'
import { apiOrThrow } from '@/lib/api'
import { RESOURCE, PAGE_SIZE, EMPTY, buildPostExportColumns } from './helpers'
import type { Post, ListResp, PostForm, PostSearch } from './types'
import { ListPager, AdminPageContainer, AdminPageTitle } from '@/components/common'

type TFn = (key: string, values?: Record<string, string | number>) => string
const EMPTY_SEARCH: PostSearch = { postCode: '', postName: '', status: '' }

export default function PostPage() {
  const t = useTranslations('admin.postPage') as unknown as TFn
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [search, setSearch] = React.useState<PostSearch>(EMPTY_SEARCH)
  const [applied, setApplied] = React.useState<PostSearch>(EMPTY_SEARCH)
  const [page, setPage] = React.useState(1)
  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Post | null>(null)
  const [form, setForm] = React.useState<PostForm>(EMPTY)
  const [err, setErr] = React.useState<string | null>(null)

  const params = React.useMemo(() => {
    const qs = new URLSearchParams()
    qs.set('page', String(page))
    qs.set('pageSize', String(PAGE_SIZE))
    if (applied.postCode) qs.set('postCode', applied.postCode)
    if (applied.postName) qs.set('postName', applied.postName)
    if (applied.status) qs.set('status', applied.status)
    return qs.toString()
  }, [page, applied])

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'posts', params],
    queryFn: () => apiOrThrow<ListResp>(`${RESOURCE}?${params}`),
  })
  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const saveMut = useMutation({
    mutationFn: () =>
      editing
        ? apiOrThrow(`${RESOURCE}/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) })
        : apiOrThrow(RESOURCE, { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'posts'] })
      setOpen(false)
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const delMut = useBatchMutation({
    endpoint: RESOURCE,
    method: 'DELETE',
    queryKey: ['admin', 'posts'],
    ids: [...selected],
    successMessage: t('deleteSuccess'),
    onSuccess: () => setSelected(new Set()),
  })

  const handleSearch = () => {
    setPage(1)
    setApplied(search)
  }
  const handleReset = () => {
    setSearch(EMPTY_SEARCH)
    setApplied(EMPTY_SEARCH)
    setPage(1)
  }
  const openCreate = () => {
    openFormDialog({
      setEditing,
      setForm,
      form: EMPTY,
      setErr,
      setOpen,
    })
  }
  const openEdit = (p: Post) => {
    openEditFormDialog({
      item: p,
      toForm: (p) => ({
        postCode: p.postCode,
        postName: p.postName,
        postSort: p.postSort,
        status: p.status,
        remark: p.remark ?? '',
      }),
      setEditing,
      setForm,
      setErr,
      setOpen,
    })
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setErr(null)
    if (!form.postCode.trim() || !form.postName.trim()) {
      setErr(t('requiredError'))
      return
    }
    saveMut.mutate()
  }
  const handleExport = () =>
    exportAllFromApi(RESOURCE, 'posts', buildPostExportColumns((k) => t(k)), undefined, {
      params: {
        postCode: applied.postCode,
        postName: applied.postName,
        status: applied.status,
      },
    }).then((ok) => (ok ? toast.success(t('exportSuccess')) : toast.error(t('exportFail'))))

  return (
    <AdminPageContainer>
      <div className="flex items-start justify-between">
        <AdminPageTitle className="flex items-center gap-2">
          <Briefcase className="h-6 w-6 text-primary" />
          {t('pageTitle')}
        </AdminPageTitle>
        <HasPermi code="system:post:add">
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            {t('add')}
          </Button>
        </HasPermi>
      </div>

      <PostFilter
        search={search}
        onSearchChange={setSearch}
        onSearch={handleSearch}
        onReset={handleReset}
      />

      <div className="flex items-center gap-2">
        <HasPermi code="system:post:remove">
          <RowDeleteButton
            size="sm"
            variant="outline"
            disabled={selected.size === 0 || delMut.isPending}
            onClick={() => {
              void confirm({
                title: t('confirmDeleteSelected', { count: selected.size }),
                variant: 'destructive',
              }).then((ok) => {
                if (ok) delMut.mutate()
              })
            }}
            tone="default"
            iconClassName="h-4 w-4"
          >
            {t('delete')}
          </RowDeleteButton>
        </HasPermi>
        <HasPermi code="system:post:export">
          <Button size="sm" variant="outline" onClick={handleExport}>
            <Download className="h-4 w-4" />
            {t('export')}
          </Button>
        </HasPermi>
      </div>

      <PostTable
        list={list}
        isLoading={isLoading}
        selected={selected}
        onSelectionChange={(ids) => setSelected(new Set(ids))}
        onEdit={openEdit}
        onDelete={(id) => delMut.mutate([id])}
      />

      {total > 0 && (
        <ListPager
          summary={t('summary', { total, page, totalPages })}
          page={page}
          totalPages={totalPages}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => p + 1)}
        />
      )}

      <PostDialog
        open={open}
        editing={!!editing}
        form={form}
        err={err}
        isPending={saveMut.isPending}
        onFormChange={setForm}
        onClose={() => { setOpen(false); setErr(null) }}
        onSubmit={submit}
      />

      <ConfirmDialogRenderer />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
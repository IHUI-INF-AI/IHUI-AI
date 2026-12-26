// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { makeCloseFormHandler, openEditFormDialog, openFormDialog } from '@/lib/form-dialog'
import { toast } from '@/components/common/Toaster'

import { exportAllFromApi, exportToExcel, stripPagingParams } from '@/lib/export-utils'
import { PAGE_SIZE, type VipCrudConfig } from './helpers'
import { apiOrThrow } from '@/lib/api'
import type { Item, FormState } from './types'

type TFn = (key: string, values?: Record<string, string | number>) => string

export function useVipCrud(config: VipCrudConfig) {
  const t = useTranslations('admin.membersLevels') as unknown as TFn
  const qc = useQueryClient()

  const [search, setSearch] = React.useState<FormState>(
    Object.fromEntries(config.searchFields.map((f) => [f.key, ''])),
  )
  const [page, setPage] = React.useState(1)
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Item | null>(null)
  const [form, setForm] = React.useState<FormState>(config.empty)
  const [delId, setDelId] = React.useState<string | null>(null)

  const params = React.useMemo(() => {
    const p: Record<string, string> = { pageNum: String(page), pageSize: String(PAGE_SIZE) }
    for (const f of config.searchFields) {
      const v = search[f.key]?.trim()
      if (v) p[f.key] = v
    }
    return p
  }, [search, page, config.searchFields])

  const { data, isLoading } = useQuery({
    queryKey: ['admin', config.perm, params],
    queryFn: () =>
      apiOrThrow<{ list: Item[]; total: number }>(
        `${config.resource}?${new URLSearchParams(params)}`,
      ),
    enabled: config.enabled,
  })

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const saveMut = useMutation({
    mutationFn: () =>
      editing
        ? apiOrThrow(`${config.resource}/${editing.id}`, {
            method: 'PUT',
            body: JSON.stringify(form),
          })
        : apiOrThrow(config.resource, { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', config.perm] })
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      closeDialog()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const delMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`${config.resource}/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', config.perm] })
      toast.success(t('deleteSuccess'))
      setDelId(null)
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function openCreate() {
    openFormDialog({
      setEditing,
      setForm,
      form: config.empty,
      setOpen,
    })
  }
  function openEdit(item: Item) {
    openEditFormDialog({
      item,
      toForm: (target) => {
        const next: FormState = { ...config.empty }
        for (const k of config.allKeys) next[k] = String(target[k] ?? '')
        return next
      },
      setEditing,
      setForm,
      setOpen,
    })
  }
  const closeDialog = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing })
  function submit(e: React.FormEvent) {
    e.preventDefault()
    for (const f of config.fields)
      if (f.required && !form[f.key]?.trim()) {
        toast.error(t('requiredField', { label: f.label }))
        return
      }
    saveMut.mutate()
  }
  function handleReset() {
    setSearch(Object.fromEntries(config.searchFields.map((f) => [f.key, ''])))
    setPage(1)
  }
  async function handleExport() {
    if (config.exportMode === 'api') {
      const ok = await exportAllFromApi(
        config.resource,
        config.exportName,
        config.exportColumns,
        undefined,
        { pageParam: 'pageNum', params: stripPagingParams(params) },
      )
      if (!ok) toast.error(t('exportFailed'))
    } else {
      exportToExcel(
        config.exportName,
        config.exportColumns,
        list as unknown as Record<string, unknown>[],
      )
    }
  }

  return {
    search,
    setSearch,
    page,
    setPage,
    open,
    editing,
    form,
    setForm,
    delId,
    setDelId,
    list,
    total,
    totalPages,
    isLoading,
    saveMut,
    delMut,
    openCreate,
    openEdit,
    closeDialog,
    submit,
    handleReset,
    handleExport,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
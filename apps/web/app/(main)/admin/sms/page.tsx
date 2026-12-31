// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { makeCloseFormHandler, makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import { toast } from '@/components/common/Toaster'
import { MessageSquare, Plus, Search, Send } from 'lucide-react'

import {
  Badge,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { Textarea } from '@/components/form'
import { AdminPageContainer } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import { ConfirmDialog, Modal } from '@/components/feedback'
import { PageHeader } from '@/components/layout/PageHeader'
import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'

import { EMPTY_FORM, PAGE_SIZE, RESOURCE, fetchTemplates, fmtDate } from './helpers'
import type { SmsForm, SmsTemplate } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

export default function SmsTemplatesPage() {
  const t = useTranslations('admin.smsTemplatesPage')
  const qc = useQueryClient()
  const [keyword, setKeyword] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<SmsTemplate | null>(null)
  const [form, setForm] = React.useState<SmsForm>(EMPTY_FORM)
  const [deleteTarget, setDeleteTarget] = React.useState<SmsTemplate | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'sms-templates', page, search],
    queryFn: () => fetchTemplates(page, search),
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'sms-templates'] })

  const saveMut = useMutation({
    mutationFn: () => {
      const title = form.title.trim()
      const content = form.content.trim()
      if (!title || !content) throw new Error(t('titleRequired'))
      if (editing) {
        return apiOrThrow(`${RESOURCE}/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify({ title, content, status: Number(form.status) }),
        })
      }
      const code = form.code.trim()
      if (!code) throw new Error(t('codeRequired'))
      return apiOrThrow(RESOURCE, {
        method: 'POST',
        body: JSON.stringify({ code, title, content, status: Number(form.status) }),
      })
    },
    onSuccess: () => {
      toast.success(editing ? t('updated') : t('created'))
      setOpen(false)
      setEditing(null)
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`${RESOURCE}/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleted'))
      setDeleteTarget(null)
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY_FORM, setOpen })

  const openEdit = (row: SmsTemplate) => {
    openEditFormDialog({
      item: row,
      toForm: (row) => ({
        code: row.code,
        title: row.title,
        content: row.content,
        status: String(row.status),
      }),
      setEditing,
      setForm,
      setOpen,
    })
  }

  const close = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing })

  const rows = data?.list ?? []
  const total = data?.total ?? 0

  const columns: Column<SmsTemplate>[] = [
    {
      key: 'code',
      title: t('colCode'),
      render: (row) => (
        <span className="font-[weight:inherit] font-mono text-label">{row.code || '-'}</span>
      ),
    },
    {
      key: 'title',
      title: t('colTitleContent'),
      render: (row) => (
        <div className="min-w-0">
          <div className="font-medium">{row.title || '-'}</div>
          <div className="font-[weight:inherit] max-w-[420px] truncate text-label text-muted-foreground">
            {row.content || '-'}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (row) => (
        <Badge
          className={cn(
            'border-0',
            row.status === 1
              ? 'bg-emerald-500/10 text-emerald-600'
              : 'bg-muted text-muted-foreground',
          )}
        >
          {row.status === 1 ? t('statusEnabled') : t('statusDisabled')}
        </Badge>
      ),
    },
    { key: 'updatedAt', title: t('colUpdatedAt'), render: (row) => fmtDate(row.updatedAt) },
    {
      key: 'actions',
      title: t('colActions'),
      render: (row) => (
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={() => openEdit(row)}>
            {t('edit')}
          </Button>
          <RowDeleteButton onClick={() => setDeleteTarget(row)} iconClassName="h-3.5 w-3.5">
            {t('delete')}
          </RowDeleteButton>
        </div>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <PageHeader
        title={t('pageTitle')}
        subtitle={t('pageSubtitle')}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            setPage(1)
            setSearch(keyword.trim())
          }}
        >
          <SearchInput
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={t('searchPlaceholder')}
            wrapperClassName="w-full max-w-xs"
            aria-label={t('searchPlaceholder')}
          />
          <Button type="submit" size="sm" variant="outline">
            <Search className="h-3.5 w-3.5" />
            {t('search')}
          </Button>
          {search && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setKeyword('')
                setSearch('')
                setPage(1)
              }}
            >
              {t('reset')}
            </Button>
          )}
        </form>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/sms/operations">
              <Send className="h-4 w-4" />
              {t('operations')}
            </Link>
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            {t('create')}
          </Button>
        </div>
      </div>

      {error && (
        <div className="font-[weight:inherit] rounded-md bg-destructive-soft px-3 py-2 text-body text-destructive">
          {toUserFriendlyMessage(error)}
        </div>
      )}

      <DataTable
        columns={columns}
        data={rows}
        rowKey={(row) => row.id}
        loading={isLoading}
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
        emptyState={
          <div className="font-[weight:inherit] py-6 text-center text-body text-muted-foreground">
            <MessageSquare className="empty-state-icon" />
            {search ? t('emptySearch') : t('emptyNoData')}
          </div>
        }
      />

      <Modal
        open={open}
        onClose={close}
        title={editing ? t('editTitle') : t('createTitle')}
        size="lg"
        footer={
          <>
            <Button variant="tertiary" size="sm" onClick={close} disabled={saveMut.isPending}>
              {t('cancel')}
            </Button>
            <Button size="sm" onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
              {saveMut.isPending ? t('saving') : t('save')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="sms-code" className="text-body font-medium">
              {t('codeLabel')}
            </label>
            <Input
              id="sms-code"
              value={form.code}
              onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value }))}
              placeholder={t('codePlaceholder')}
              disabled={!!editing}
            />
            {editing && (
              <p className="font-[weight:inherit] text-label text-muted-foreground">
                {t('codeReadonlyHint')}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <label htmlFor="sms-title" className="text-body font-medium">
              {t('titleLabel')}
            </label>
            <Input
              id="sms-title"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder={t('titlePlaceholder')}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="sms-content" className="text-body font-medium">
              {t('contentLabel')}
            </label>
            <Textarea
              id="sms-content"
              value={form.content}
              onChange={(e) => setForm((prev) => ({ ...prev, content: e.target.value }))}
              placeholder={t('contentPlaceholder', { var: '{var}', code: '{code}' })}
              rows={5}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="sms-status" className="text-body font-medium">
              {t('colStatus')}
            </label>
            <Select
              value={form.status}
              onValueChange={(value) => setForm((prev) => ({ ...prev, status: value }))}
            >
              <SelectTrigger id="sms-status" className="font-[weight:inherit] h-8 w-40 text-label">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">{t('statusEnabled')}</SelectItem>
                <SelectItem value="0">{t('statusDisabled')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={t('deleteTitle')}
        content={t('deleteConfirm', { title: deleteTarget?.title ?? '' })}
        confirmText={t('confirmDelete')}
        variant="danger"
        loading={deleteMut.isPending}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
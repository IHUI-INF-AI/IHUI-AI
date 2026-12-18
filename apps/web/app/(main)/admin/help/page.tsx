// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { HelpFilter } from './HelpFilter'
import { HelpTable } from './HelpTable'
import { HelpDialog } from './HelpDialog'
import { fetchList, EMPTY_FORM, articleToForm } from './helpers'
import { apiOrThrow } from '@/lib/api'
import { slugify } from '@/lib/content'
import type { HelpArticle, HelpForm } from './types'
import { AdminPageContainer } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useConfirm } from '@/hooks/use-confirm'

export default function AdminHelpPage() {
  const t = useTranslations('admin.help')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const qc = useQueryClient()
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<HelpArticle | null>(null)

  const { data: list = [], isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'help'],
    queryFn: fetchList,
  })

  const saveMut = useMutation({
    mutationFn: (input: HelpForm) => {
      const body = {
        title: input.title,
        slug: input.slug || slugify(input.title),
        category: input.category,
        content: input.content,
        isPublished: input.isPublished,
      }
      return editing
        ? apiOrThrow(`/api/admin/help/articles/${editing.id}`, {
            method: 'PATCH',
            body: JSON.stringify(body),
          })
        : apiOrThrow('/api/admin/help/articles', { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'help'] })
      close()
    },
  })
  const delMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`/api/admin/help/articles/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'help'] }),
  })

  function openCreate() {
    setEditing(null)
    setOpen(true)
  }
  function openEdit(h: HelpArticle) {
    setEditing(h)
    setOpen(true)
  }
  function close() {
    if (saveMut.isPending) return
    setOpen(false)
    setEditing(null)
  }
  function onValid(values: HelpForm) {
    saveMut.mutate(values)
  }
  function handleDelete(h: HelpArticle) {
    void confirm({ title: t('deleteConfirm'), variant: 'destructive' }).then((ok) => {
      if (ok) delMut.mutate(h.id)
    })
  }

  return (
    <AdminPageContainer>
      <HelpFilter onCreate={openCreate} />

      {error ? (
        <ErrorState
          message="帮助文章加载失败"
          hint={(error as Error).message}
          onRetry={() => void refetch()}
        />
      ) : (
        <HelpTable
          list={list}
          isLoading={isLoading}
          deletePending={delMut.isPending}
          onEdit={openEdit}
          onDelete={handleDelete}
        />
      )}

      <HelpDialog
        open={open}
        editing={editing}
        defaultValues={editing ? articleToForm(editing) : EMPTY_FORM}
        savePending={saveMut.isPending}
        onValid={onValid}
        onClose={close}
      />

      <ConfirmDialogRenderer />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

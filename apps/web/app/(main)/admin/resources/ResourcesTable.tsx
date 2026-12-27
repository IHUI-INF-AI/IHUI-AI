// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { EyeOff } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { confirmDeleteAction } from '@/components/feedback'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'
import { Edit, FileText, Upload } from 'lucide-react'
import { Badge, Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { DataTable, type Column } from '@/components/data'
import { type Resource, api } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

export function ResourcesTable({
  resources,
  isLoading,
  error,
  page,
  pageSize,
  total,
  onPageChange,
  onEdit,
}: {
  resources: Resource[]
  isLoading: boolean
  error: unknown
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  onEdit: (res: Resource) => void
}) {
  const t = useTranslations('admin.resources')
  const qc = useQueryClient()

  const deleteMut = useMutation({
    mutationFn: (id: string) => api(`/api/admin/resources/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'resources'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const publishMut = useMutation({
    mutationFn: (args: { id: string; isPublished: boolean }) =>
      api<{ resource: Resource }>(`/api/admin/resources/${args.id}/publish`, {
        method: 'PUT',
        body: JSON.stringify({ isPublished: args.isPublished }),
      }),
    onSuccess: (_data, vars) => {
      toast.success(vars.isPublished ? t('publishSuccess') : t('unpublishSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'resources'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function handleDelete(res: Resource) {
    confirmDeleteAction(t('deleteConfirm'), () => deleteMut.mutate(res.id))
  }

  function togglePublish(res: Resource) {
    publishMut.mutate({ id: res.id, isPublished: !res.isPublished })
  }

  const columns: Column<Resource>[] = [
    {
      key: 'title',
      title: t('colTitle'),
      render: (res) => (
        <div>
          <div className="font-medium">{res.title}</div>
          {res.intro ? (
            <div className="max-w-xs break-words text-label text-muted-foreground">{res.intro}</div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'categoryName',
      title: t('colCategory'),
      render: (res) => res.categoryName ?? <span className="text-muted-foreground">—</span>,
    },
    {
      key: 'fileType',
      title: t('colFile'),
      render: (res) =>
        res.fileType ? (
          <span className="text-label text-muted-foreground">{res.fileType}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'isPublished',
      title: t('colStatus'),
      render: (res) => {
        const published = res.isPublished
        return (
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                published
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                  : 'bg-muted text-muted-foreground',
              ),
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                published ? 'bg-emerald-500' : 'bg-muted-foreground',
              )}
            />
            {published ? t('published') : t('unpublished')}
          </Badge>
        )
      },
    },
    { key: 'sort', title: t('colSort'), render: (res) => res.sort },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (res) => {
        const published = res.isPublished
        return (
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={published ? t('unpublish') : t('publish')}>
              <span className="inline-flex">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => togglePublish(res)}
                  disabled={publishMut.isPending}
                >
                  {published ? <EyeOff className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
                </Button>
              </span>
            </Tooltip>
            <Tooltip content={t('edit')}>
              <Button variant="ghost" size="icon-sm" onClick={() => onEdit(res)}>
                <Edit className="h-4 w-4" />
              </Button>
            </Tooltip>
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <RowDeleteButton onClick={() => handleDelete(res)} disabled={deleteMut.isPending} />
              </span>
            </Tooltip>
          </div>
        )
      },
    },
  ]

  return (
    <DataTable
      columns={columns}
      data={error ? [] : resources}
      rowKey={(res) => res.id}
      loading={isLoading}
      emptyState={
        error ? (
          <div className="text-destructive">{toUserFriendlyMessage(error)}</div>
        ) : (
          <div className="py-3">
            <FileText className="empty-state-icon" />
            {t('noData')}
          </div>
        )
      }
      pagination={{ page, pageSize, total }}
      onPageChange={onPageChange}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

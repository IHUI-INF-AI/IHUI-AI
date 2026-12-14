// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { confirmDialog } from '@/components/feedback'
import { toast } from 'sonner'
import { useTranslations } from 'next-intl'
import { Edit, Trash2, Radio } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { type Channel, api } from './types'

export function ChannelsTable({
  channels,
  isLoading,
  error,
  onEdit,
}: {
  channels: Channel[]
  isLoading: boolean
  error: unknown
  onEdit: (ch: Channel) => void
}) {
  const t = useTranslations('admin.live')
  const qc = useQueryClient()

  const deleteMut = useMutation({
    mutationFn: (id: string) => api(`/api/admin/live/channels/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'live', 'channels'] })
      qc.invalidateQueries({ queryKey: ['live', 'statistics'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  function handleDelete(ch: Channel) {
    void confirmDialog({ title: t('deleteConfirm') }).then((ok) => {
      if (ok) deleteMut.mutate(ch.id)
    })
  }

  const columns: Column<(typeof channels)[number]>[] = [
    {
      key: 'c1',
      title: t('colTitle'),
      render: (ch) => (
        <>
          <div className="font-medium">{ch.title}</div>
          {ch.intro ? (
            <div className="max-w-xs break-words text-label text-muted-foreground">{ch.intro}</div>
          ) : null}
        </>
      ),
    },
    {
      key: 'c2',
      title: t('colCategory'),
      render: (ch) => <>{ch.categoryName ?? <span className="text-muted-foreground">—</span>}</>,
    },
    {
      key: 'c3',
      title: t('colLecturer'),
      render: (ch) => <>{ch.lecturerName ?? <span className="text-muted-foreground">—</span>}</>,
    },
    {
      key: 'c4',
      title: t('colStatus'),
      render: (ch) => {
        const published = ch.isPublished
        const live = ch.isLive
        return (
          <>
            <div className="flex flex-col gap-1">
              {live ? (
                <span className="inline-flex w-fit items-center gap-1 rounded-md bg-rose-500/10 px-2 py-0.5 text-label font-medium text-rose-600 dark:text-rose-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                  {t('liveNow')}
                </span>
              ) : null}
              <span
                className={cn(
                  'inline-flex w-fit items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                  published
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                    : 'bg-muted text-muted-foreground',
                )}
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    published ? 'bg-emerald-500' : 'bg-muted-foreground',
                  )}
                />
                {published ? t('published') : t('unpublished')}
              </span>
            </div>
          </>
        )
      },
    },
    {
      key: 'c5',
      title: t('colSort'),
      render: (ch) => <>{ch.sort}</>,
    },
    {
      key: 'c6',
      title: t('colActions'),
      align: 'right',
      render: (ch) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={t('edit')}>
              <Button variant="ghost" size="sm" onClick={() => onEdit(ch)}>
                <Edit className="h-4 w-4" />
              </Button>
            </Tooltip>
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(ch)}
                  className="text-destructive hover:text-destructive"
                  disabled={deleteMut.isPending}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </span>
            </Tooltip>
          </div>
        </>
      ),
    },
  ]

  return (
    <DataTable<(typeof channels)[number]>
      columns={columns}
      data={channels}
      rowKey={(ch, index) => String(ch.id ?? index)}
      loading={isLoading}
      errorState={error ? <>{(error as Error).message}</> : undefined}
      emptyState={
        <>
          <Radio className="empty-state-icon" />
          {t('noData')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

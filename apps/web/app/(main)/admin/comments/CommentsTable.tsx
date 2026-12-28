// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { MessageSquare, X } from 'lucide-react'
import {
  Loading,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { Tooltip, confirmDialog } from '@/components/feedback'
import { DataTable, type Column } from '@/components/data'
import { fetchCommentDetail, deleteComment, formatTime, initials } from './helpers'
import type { CommentItem } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  list: CommentItem[]
  isLoading: boolean
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  onOpenDetail: (id: string) => void
  onDelete: (item: CommentItem) => void
  deletePending: boolean
}

export function CommentsTable({
  list,
  isLoading,
  page,
  pageSize,
  total,
  onPageChange,
  onOpenDetail,
  onDelete,
  deletePending,
}: Props) {
  const t = useTranslations('admin.comments')

  const columns: Column<CommentItem>[] = [
    {
      key: 'content',
      title: t('colContent'),
      render: (item) =>
        item.isDeleted ? (
          <span className="italic text-muted-foreground">{t('deletedContent')}</span>
        ) : (
          <span className="block max-w-xs truncate">{item.content}</span>
        ),
    },
    {
      key: 'resourceType',
      title: t('colTopicType'),
      render: (item) => (
        <code className="rounded bg-muted px-1.5 py-0.5 text-label">{item.resourceType}</code>
      ),
    },
    {
      key: 'user',
      title: t('colUser'),
      render: (item) => {
        const name = item.userNickname ?? '-'
        return (
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-muted text-label font-medium">
              {initials(name)}
            </span>
            <span className="text-body">{name}</span>
          </div>
        )
      },
    },
    {
      key: 'resourceId',
      title: t('colResourceId'),
      render: (item) => (
        <span className="block max-w-[120px] truncate text-label text-muted-foreground">
          {item.resourceId}
        </span>
      ),
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (item) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn(
              'inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-label font-medium',
              item.isDeleted
                ? 'bg-red-500/10 text-red-600 dark:text-red-400'
                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
            ),
          )}
        >
          {item.isDeleted ? t('statusDeleted') : t('statusNormal')}
        </Badge>
      ),
    },
    {
      key: 'createdAt',
      title: t('colTime'),
      render: (item) => (
        <span className="text-label text-muted-foreground">{formatTime(item.createdAt)}</span>
      ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (item) => (
        <div className="flex items-center justify-end gap-1">
          <Tooltip content={t('viewDetail')}>
            <Button variant="ghost" size="icon-sm" onClick={() => onOpenDetail(item.id)}>
              <Eye className="h-4 w-4" />
            </Button>
          </Tooltip>
          <Tooltip content={t('delete')}>
            <span className="inline-flex">
              <RowDeleteButton
                onClick={() => onDelete(item)}
                disabled={deletePending || item.isDeleted}
              />
            </span>
          </Tooltip>
        </div>
      ),
    },
  ]

  return (
    <DataTable
      columns={columns}
      data={list}
      rowKey={(item) => item.id}
      loading={isLoading}
      emptyState={
        <div className="py-3">
          <MessageSquare className="empty-state-icon" />
          {t('noData')}
        </div>
      }
      pagination={{ page, pageSize, total }}
      onPageChange={onPageChange}
    />
  )
}

interface DrawerProps {
  open: boolean
  commentId: string | null
  onClose: () => void
}

export function CommentDrawer({ open, commentId, onClose }: DrawerProps) {
  const t = useTranslations('admin.comments')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'comment-detail', commentId],
    queryFn: () => fetchCommentDetail(commentId!),
    enabled: !!commentId && open,
    retry: false,
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteComment(id),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'comments'] })
      onClose()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const comment = data?.comment
  const replies = data?.replies ?? []
  return (
    <Dialog open={open} onOpenChange={(o: boolean) => (o ? null : onClose())}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            {t('detailTitle')}
          </DialogTitle>
          <DialogDescription>{t('detailDesc')}</DialogDescription>
        </DialogHeader>
        {isLoading || !comment ? (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            {t('loading')}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-md bg-muted/30 p-3">
              <div className="mb-2 flex items-center justify-between text-label text-muted-foreground">
                <span>
                  <code className="rounded bg-muted px-1.5 py-0.5">{comment.resourceType}</code>
                  <span className="ml-2">resourceId: {comment.resourceId}</span>
                </span>
                <span>{formatTime(comment.createdAt)}</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-body font-medium">
                  {initials(comment.userNickname)}
                </span>
                <div className="flex-1">
                  <div className="text-body font-medium">{comment.userNickname ?? '-'}</div>
                  <div className="mt-1 text-body">
                    {comment.isDeleted ? (
                      <span className="italic text-muted-foreground">{t('deletedContent')}</span>
                    ) : (
                      comment.content
                    )}
                  </div>
                </div>
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h4 className="text-body font-medium">{t('repliesTitle')}</h4>
                <span className="text-label text-muted-foreground">
                  {t('repliesCount', { count: replies.length })}
                </span>
              </div>
              {replies.length === 0 ? (
                <div className="rounded-md py-6 text-center text-label text-muted-foreground">
                  {t('noReplies')}
                </div>
              ) : (
                <div className="max-h-64 space-y-2 overflow-auto">
                  {replies.map((r) => (
                    <div key={r.id} className="rounded-lg bg-card p-2 text-body">
                      <div className="mb-1 flex items-center justify-between text-label text-muted-foreground">
                        <span>{r.userNickname ?? '-'}</span>
                        <span>{formatTime(r.createdAt)}</span>
                      </div>
                      {r.isDeleted ? (
                        <span className="italic text-muted-foreground">{t('deletedContent')}</span>
                      ) : (
                        r.content
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="mt-3 flex items-center justify-between pt-3">
              <Button variant="tertiary" size="sm" onClick={onClose}>
                <X className="h-4 w-4" />
                {t('close')}
              </Button>
              {!comment.isDeleted && (
                <RowDeleteButton
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    void confirmDialog({
                      title: tc('delete'),
                      content: tc('confirmIrreversibleDesc'),
                      confirmText: tc('delete'),
                      variant: 'danger',
                    }).then((ok) => {
                      if (ok) deleteMut.mutate(comment.id)
                    })
                  }}
                  disabled={deleteMut.isPending}
                  tone="default"
                  iconClassName="h-4 w-4"
                >
                  {t('delete')}
                </RowDeleteButton>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

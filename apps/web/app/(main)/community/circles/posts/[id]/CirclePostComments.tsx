// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Loader2, MessageSquare, Send, Trash2 } from 'lucide-react'
import { Button, Card, CardContent, Textarea } from '@ihui/ui-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { formatCommunityDate } from '../../../_shared/format'
import { CommunityPager } from '../../../_shared/ui'
import type { CommunityComment } from '../../../_shared/types'

export function CirclePostCommentsPanel({
  comments,
  commentsLoading,
  commentsError,
  page,
  totalPages,
  onPageChange,
  onRetry,
  userId,
  deletePending,
  onDelete,
}: {
  comments: CommunityComment[]
  commentsLoading: boolean
  commentsError: unknown
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  onRetry: () => void
  userId?: string
  deletePending: boolean
  onDelete: (commentId: string) => void
}) {
  const t = useTranslations('circlePostDetail')
  const tc = useTranslations('common')
  const locale = useLocale()
  return (
    <div className="space-y-3">
      <h2 className="section-title">{t('comments')}</h2>
      {commentsLoading ? (
        <div className="empty-state-center">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          {tc('loading')}
        </div>
      ) : commentsError ? (
        <ErrorState
          dense
          message={toUserFriendlyMessage(commentsError)}
          onRetry={onRetry}
          retryLabel={tc('retry')}
        />
      ) : comments.length === 0 ? (
        <Empty icon={MessageSquare} title={t('commentsEmpty')} />
      ) : (
        <>
          <div className="space-y-2">
            {comments.map((c: CommunityComment) => {
              const mine = !!userId && c.userId === userId
              return (
                <Card key={c.id}>
                  <CardContent className="p-3 min-[640px]:p-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-label font-medium">{c.nickname || t('anonymous')}</span>
                      {mine ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onDelete(c.id)}
                          disabled={deletePending}
                        >
                          <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                          {t('deleteComment')}
                        </Button>
                      ) : null}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-body">{c.content}</p>
                    <p className="mt-1.5 text-label text-muted-foreground">
                      {formatCommunityDate(c.createdAt, locale)}
                    </p>
                  </CardContent>
                </Card>
              )
            })}
          </div>
          <CommunityPager
            page={page}
            totalPages={totalPages}
            onPageChange={onPageChange}
            labels={{
              prev: tc('prevPage'),
              next: tc('nextPage'),
              info: tc('pageOf', { page, total: totalPages }),
            }}
          />
        </>
      )}
    </div>
  )
}

export function CirclePostCommentForm({
  comment,
  onChange,
  onSubmit,
  formError,
  isPending,
}: {
  comment: string
  onChange: (value: string) => void
  onSubmit: (e: React.FormEvent) => void
  formError: string | null
  isPending: boolean
}) {
  const t = useTranslations('circlePostDetail')
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {formError ? <div className="form-error">{formError}</div> : null}
      <Textarea
        value={comment}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        placeholder={t('commentPlaceholder')}
        className="flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
      />
      <Button type="submit" disabled={isPending}>
        {isPending ? (
          <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Send className="mr-1.5 h-4 w-4" aria-hidden="true" />
        )}
        {t('submitComment')}
      </Button>
    </form>
  )
}

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useLocale, useTranslations } from 'next-intl'
import { CheckCircle2, Loader2, MessageSquare, Trash2 } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { formatCommunityDate } from '../../_shared/format'
import { CommunityPager } from '../../_shared/ui'
import type { CommunityAnswer } from '../../_shared/types'

export function AskAnswersPanel({
  answers,
  totalAnswers,
  answersLoading,
  answersError,
  page,
  totalPages,
  onPageChange,
  onRetry,
  isOwner,
  askResolved,
  userId,
  onAccept,
  onDelete,
  acceptPending,
  acceptVariables,
  removePending,
}: {
  answers: CommunityAnswer[]
  totalAnswers: number
  answersLoading: boolean
  answersError: unknown
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  onRetry: () => void
  isOwner: boolean
  askResolved: boolean
  userId?: string
  onAccept: (answerId: string) => void
  onDelete: (answerId: string) => void
  acceptPending: boolean
  acceptVariables?: string
  removePending: boolean
}) {
  const t = useTranslations('askDetail')
  const tc = useTranslations('common')
  const locale = useLocale()
  return (
    <div className="space-y-3">
      <h2 className="section-title">{t('answersTotal', { count: totalAnswers })}</h2>
      {answersLoading ? (
        <div className="empty-state-center">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          {tc('loading')}
        </div>
      ) : answersError ? (
        <ErrorState
          dense
          message={toUserFriendlyMessage(answersError)}
          onRetry={onRetry}
          retryLabel={tc('retry')}
        />
      ) : answers.length === 0 ? (
        <Empty icon={MessageSquare} title={t('empty')} />
      ) : (
        <>
          <div className="space-y-2">
            {answers.map((a: CommunityAnswer) => {
              const canAccept = isOwner && !a.isAccepted && !askResolved
              const isMine = !!userId && a.userId === userId
              return (
                <Card key={a.id}>
                  <CardContent className="p-3 min-[640px]:p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {a.isAccepted ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-label font-medium text-emerald-600">
                          <CheckCircle2 className="h-3 w-3" />
                          {t('accepted')}
                        </span>
                      ) : (
                        <span />
                      )}
                      <div className="flex items-center gap-2">
                        {canAccept ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onAccept(a.id)}
                            disabled={acceptPending}
                          >
                            {acceptPending && acceptVariables === a.id ? (
                              <Loader2
                                className="mr-1 h-3.5 w-3.5 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <CheckCircle2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {t('accept')}
                          </Button>
                        ) : null}
                        {isMine ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onDelete(a.id)}
                            disabled={removePending}
                          >
                            <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                            {t('deleteAnswer')}
                          </Button>
                        ) : null}
                      </div>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-body">{a.content}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-label text-muted-foreground">
                      {a.authorName && <span>{a.authorName}</span>}
                      <span>{formatCommunityDate(a.createdAt, locale)}</span>
                    </div>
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

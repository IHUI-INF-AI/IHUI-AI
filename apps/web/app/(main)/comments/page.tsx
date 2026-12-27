// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { MessageSquare, FileText, Newspaper, BookOpen } from 'lucide-react'
import { Loading } from '@ihui/ui-react'
import { apiOrThrow } from '@/lib/api'
import { ConfirmDialog } from '@/components/feedback'
import { CommentItem } from '@/components/business'
import { useAuthStore } from '@/stores/auth'
import { AuthGatePrompt, ListPager, PageShell, Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { formatLocaleDate } from '@/lib/format'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface MyComment {
  id: string
  content: string
  targetId: string
  targetType: string
  targetTitle?: string | null
  createdAt: string
}
interface CommentsData {
  list: MyComment[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 20

const TARGET_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  article: Newspaper,
  news: Newspaper,
  resource: BookOpen,
  lesson: BookOpen,
  ask: FileText,
}

function targetHref(comment: MyComment): string {
  switch (comment.targetType) {
    case 'article':
      return `/news/articles/${comment.targetId}`
    case 'news':
      return `/news/${comment.targetId}`
    case 'resource':
      return `/resources/${comment.targetId}`
    case 'lesson':
      return `/learn/${comment.targetId}`
    case 'ask':
      return `/community/asks/${comment.targetId}`
    default:
      return '#'
  }
}

export default function MyCommentsPage() {
  const t = useTranslations('comments')
  const tc = useTranslations('student')
  const tCommon = useTranslations('common')
  const locale = useLocale()
  const router = useRouter()
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const [page, setPage] = React.useState(1)
  const [deleteTarget, setDeleteTarget] = React.useState<MyComment | null>(null)

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['comments', 'mine', page],
    queryFn: () =>
      apiOrThrow<CommentsData>(`/api/comments/mine?page=${page}&pageSize=${PAGE_SIZE}`),
    enabled: allow,
  })

  const delMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`/api/comments/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['comments'] }),
  })

  const handleDeleteConfirm = () => {
    if (!deleteTarget) return
    delMut.mutate(deleteTarget.id)
    setDeleteTarget(null)
  }

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const userName = user?.nickname ?? 'U'

  return (
    <PageShell className="mx-auto w-full max-w-4xl space-y-4">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-heading">
          <MessageSquare className="h-7 w-7 text-primary" />
          {t('myCommentsTitle')}
        </h1>
        <p className="text-label text-muted-foreground">{t('myCommentsSubtitle')}</p>
      </header>

      {!allow ? (
        <AuthGatePrompt message={tCommon('loginRequired')} />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {tc('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={toUserFriendlyMessage(error) || tCommon('loadFailed')}
          onRetry={() => void refetch()}
          retryLabel={tCommon('retry')}
        />
      ) : list.length === 0 ? (
        <Empty icon={MessageSquare} title={t('empty')} />
      ) : (
        <>
          <div className="space-y-3">
            {list.map((comment) => {
              const Icon = TARGET_ICONS[comment.targetType] ?? FileText
              return (
                <div key={comment.id} className="rounded-lg p-3 transition-colors hover:bg-accent">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <Link href={targetHref(comment)} className="flex min-w-0 items-center gap-2">
                      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span className="text-body font-medium hover:text-primary">
                        {comment.targetTitle ?? comment.targetType}
                      </span>
                    </Link>
                    <RowDeleteButton
                      disabled={delMut.isPending}
                      onClick={() => setDeleteTarget(comment)}
                      className="shrink-0"
                    >
                      {t('delete')}
                    </RowDeleteButton>
                  </div>
                  <CommentItem
                    avatar={user?.avatar}
                    name={userName}
                    content={comment.content}
                    time={formatLocaleDate(comment.createdAt, { locale })}
                    onReply={() => router.push(targetHref(comment))}
                  />
                </div>
              )
            })}
          </div>

          {totalPages > 1 && (
            <ListPager
              summary={tc('page', { page, total: totalPages })}
              page={page}
              totalPages={totalPages}
              prevLabel={tc('prev')}
              nextLabel={tc('next')}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => p + 1)}
            />
          )}
        </>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        variant="danger"
        title={t('delete')}
        content={t('deleteConfirm')}
        confirmText={t('delete')}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
        loading={delMut.isPending}
      />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from '@/components/icons/lucide-safe'
import { toFriendlyOr } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { confirmDialog } from '@/components/feedback'
import Link from 'next/link'
import Image from 'next/image'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Newspaper, Edit } from 'lucide-react'

import { deleteArticle, listMyArticles } from '@ihui/api-client'
import { Loading, Badge, Button, Card, CardContent } from '@ihui/ui-react'
import { formatDateOnly as fmtDate } from '@/lib/date-utils'
import { AuthGatePrompt, ListPager, PageShell, Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { cn } from '@/lib/utils'

interface MyArticle {
  id: string
  title: string
  summary?: string | null
  coverImage?: string | null
  viewCount: number
  status: number
  publishedAt?: string | null
  createdAt: string
}

interface ArticlesData {
  list: MyArticle[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 20

const STATUS_STYLE: Record<number, string> = {
  0: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  1: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  2: 'bg-muted text-muted-foreground',
  3: 'bg-red-500/10 text-red-600 dark:text-red-400',
}

export default function MyArticlesPage() {
  const t = useTranslations('student')
  const tc = useTranslations('common')
  const ta = useTranslations('myArticles')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['student', 'my-articles', page],
    queryFn: async () => {
      const r = await listMyArticles<ArticlesData>({ page, pageSize: PAGE_SIZE })
      return unwrapApiResult(r)
    },
    enabled: allow,
  })

  const delMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await deleteArticle(id)
      return unwrapApiResult(r)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student', 'my-articles'] }),
  })

  function handleDelete(article: MyArticle) {
    void confirmDialog({ title: ta('deleteConfirm') }).then((ok) => {
      if (ok) delMut.mutate(article.id)
    })
  }

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-4">
      <header className="flex items-start justify-between">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 page-heading">
            <Newspaper className="h-7 w-7 text-primary" />
            {ta('title')}
          </h1>
          <p className="text-label text-muted-foreground">{ta('subtitle')}</p>
        </div>
        <Button size="sm" asChild>
          <Link href="/news/articles/edit">
            <Edit className="h-4 w-4" />
            {ta('create')}
          </Link>
        </Button>
      </header>

      {!allow ? (
        <AuthGatePrompt message={tc('loginRequired')} />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={toFriendlyOr(error, tc('loadFailed'))}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : list.length === 0 ? (
        <Empty
          icon={Newspaper}
          title={t('empty')}
          action={
            <Button size="sm" asChild>
              <Link href="/news/articles/edit">
                <Edit className="h-4 w-4" />
                {ta('create')}
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className="space-y-3">
            {list.map((article) => {
              const statusKey =
                article.status === 1
                  ? 'statusPublished'
                  : article.status === 2
                    ? 'statusOffline'
                    : article.status === 3
                      ? 'statusRejected'
                      : 'statusDraft'
              return (
                <Card key={article.id} className="transition-colors hover:bg-accent">
                  <CardContent className="min-[640px]:p-3 flex gap-4 p-3">
                    <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-md bg-muted">
                      {article.coverImage ? (
                        <Image
                          fill
                          src={article.coverImage}
                          alt={article.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center">
                          <Newspaper className="h-6 w-6 text-muted-foreground/40" />
                        </div>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <Link href={`/news/articles/${article.id}`} className="min-w-0 flex-1">
                          <h3 className="font-medium hover:text-primary">{article.title}</h3>
                        </Link>
                        <div className="flex shrink-0 gap-1">
                          <Button size="sm" variant="ghost" asChild>
                            <Link href={`/news/articles/edit?id=${article.id}`}>
                              <Edit className="h-4 w-4" />
                              {ta('edit')}
                            </Link>
                          </Button>
                          <RowDeleteButton
                            disabled={delMut.isPending}
                            onClick={() => handleDelete(article)}
                          >
                            {ta('delete')}
                          </RowDeleteButton>
                        </div>
                      </div>
                      {article.summary && <p className="page-subtitle">{article.summary}</p>}
                      <div className="mt-auto flex flex-wrap items-center gap-3 pt-2 text-label text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Eye className="h-3.5 w-3.5" />
                          {article.viewCount}
                        </span>
                        <span>{fmtDate(article.publishedAt ?? article.createdAt)}</span>
                        <Badge
                          variant="outline"
                          className={cn(
                            'h-auto border-transparent hover:bg-transparent',
                            `inline-flex rounded-md px-2 py-0.5 text-label font-medium ${
                              STATUS_STYLE[article.status] ?? STATUS_STYLE[0]
                            }`,
                          )}
                        >
                          {ta(statusKey)}
                        </Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          {totalPages > 1 && (
            <ListPager
              summary={t('page', { page, total: totalPages })}
              page={page}
              totalPages={totalPages}
              prevLabel={t('prev')}
              nextLabel={t('next')}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => p + 1)}
            />
          )}
        </>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { HelpCircle, MessageSquare, Plus } from 'lucide-react'

import { deleteAsk, getMyAsks } from '@ihui/api-client'
import { Loading, Badge, Button, Card, CardContent } from '@ihui/ui-react'
import { formatDateOnly as fmtDate } from '@/lib/date-utils'
import { AuthGatePrompt, ListPager, PageShell, Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { cn } from '@/lib/utils'

interface MyAsk {
  id: string
  title: string
  content?: string | null
  viewCount: number
  answerCount: number
  status: number
  createdAt: string
}

interface AsksData {
  list: MyAsk[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 20

const STATUS_STYLE: Record<number, string> = {
  0: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  1: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  2: 'bg-muted text-muted-foreground',
}

export default function MyAsksPage() {
  const t = useTranslations('student')
  const tc = useTranslations('common')
  const ta = useTranslations('myAsks')
  const tasks = useTranslations('asks')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['student', 'my-asks', page],
    queryFn: async (): Promise<AsksData> => {
      const r = await getMyAsks({ page, pageSize: PAGE_SIZE })
      if (!r.success) throw new Error(r.error)
      return r.data as unknown as AsksData
    },
    enabled: allow,
  })

  const delMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await deleteAsk(id)
      return unwrapApiResult(r)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student', 'my-asks'] }),
  })

  function handleDelete(ask: MyAsk) {
    void confirmDialog({ title: ta('deleteConfirm') }).then((ok) => {
      if (ok) delMut.mutate(ask.id)
    })
  }

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 page-heading">
            <HelpCircle className="h-7 w-7 text-primary" />
            {ta('title')}
          </h1>
          <p className="text-label text-muted-foreground">{ta('subtitle')}</p>
        </div>
        <Button size="sm" asChild>
          <Link href="/community/asks/edit">
            <Plus className="h-4 w-4" />
            {tasks('askQuestion')}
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
          icon={HelpCircle}
          title={t('empty')}
          action={
            <Button size="sm" asChild>
              <Link href="/community/asks/edit">
                <Plus className="h-4 w-4" />
                {tasks('askQuestion')}
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className="space-y-3">
            {list.map((ask) => {
              const statusKey =
                ask.status === 1
                  ? 'statusResolved'
                  : ask.status === 2
                    ? 'statusClosed'
                    : 'statusPending'
              return (
                <Card key={ask.id} className="transition-colors hover:bg-accent">
                  <CardContent className="min-[640px]:p-3 space-y-3 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <Link href={`/community/asks/${ask.id}`} className="min-w-0 flex-1">
                        <h3 className="font-medium hover:text-primary">{ask.title}</h3>
                      </Link>
                      <RowDeleteButton
                        disabled={delMut.isPending}
                        onClick={() => handleDelete(ask)}
                        className="shrink-0"
                      >
                        {ta('delete')}
                      </RowDeleteButton>
                    </div>
                    {ask.content && (
                      <p className="text-body text-muted-foreground">{ask.content}</p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-label text-muted-foreground">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1">
                          <Eye className="h-3.5 w-3.5" />
                          {ask.viewCount}
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageSquare className="h-3.5 w-3.5" />
                          {ask.answerCount}
                        </span>
                        <span>{fmtDate(ask.createdAt)}</span>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          'h-auto border-transparent hover:bg-transparent',
                          `inline-flex rounded-md px-2 py-0.5 text-label font-medium ${
                            STATUS_STYLE[ask.status] ?? STATUS_STYLE[0]
                          }`,
                        )}
                      >
                        {ta(statusKey)}
                      </Badge>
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

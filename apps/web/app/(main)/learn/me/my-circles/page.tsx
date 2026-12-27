// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { confirmDialog } from '@/components/feedback'
import Link from 'next/link'
import Image from 'next/image'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Users } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardContent } from '@ihui/ui-react'
import { formatDateOnly as fmtDate } from '@/lib/date-utils'
import { AuthGatePrompt, ListPager, PageShell, Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface MyCircle {
  id: string
  name: string
  description?: string | null
  coverImage?: string | null
  memberCount: number
  postCount: number
  viewCount: number
  role?: string | null
  createdAt: string
}

interface CirclesData {
  list: MyCircle[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 20

export default function MyCirclesPage() {
  const t = useTranslations('student')
  const tCommon = useTranslations('common')
  const tc = useTranslations('myCircles')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['student', 'my-circles', page],
    queryFn: () => apiOrThrow<CirclesData>(`/api/circles/mine?page=${page}&pageSize=${PAGE_SIZE}`),
    enabled: allow,
  })

  const delMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`/api/circles/${id}/leave`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student', 'my-circles'] }),
  })

  function handleLeave(circle: MyCircle) {
    void confirmDialog({ title: tc('leaveConfirm') }).then((ok) => {
      if (ok) delMut.mutate(circle.id)
    })
  }

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-4">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-heading">
          <Users className="h-7 w-7 text-primary" />
          {tc('title')}
        </h1>
        <p className="text-label text-muted-foreground">{tc('subtitle')}</p>
      </header>

      {!allow ? (
        <AuthGatePrompt message={tCommon('loginRequired')} />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={toUserFriendlyMessage(error) || tCommon('loadFailed')}
          onRetry={() => void refetch()}
          retryLabel={tCommon('retry')}
        />
      ) : list.length === 0 ? (
        <Empty icon={Users} title={t('empty')} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
            {list.map((circle) => (
              <Card key={circle.id} className="overflow-hidden transition-colors hover:bg-accent">
                <Link href={`/community/circles/${circle.id}`}>
                  <div className="relative aspect-video w-full overflow-hidden bg-muted">
                    {circle.coverImage ? (
                      <Image
                        fill
                        src={circle.coverImage}
                        alt={circle.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <Users className="h-8 w-8 text-muted-foreground/40" />
                      </div>
                    )}
                  </div>
                </Link>
                <CardContent className="min-[640px]:p-3 space-y-3 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/community/circles/${circle.id}`} className="min-w-0 flex-1">
                      <h3 className="font-medium hover:text-primary">{circle.name}</h3>
                    </Link>
                    <RowDeleteButton
                      disabled={delMut.isPending}
                      onClick={() => handleLeave(circle)}
                      className="shrink-0"
                    >
                      {tc('leave')}
                    </RowDeleteButton>
                  </div>
                  {circle.description && (
                    <p className="text-body text-muted-foreground">{circle.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-3 text-label text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {circle.memberCount}
                    </span>
                    <span className="flex items-center gap-1">
                      <Eye className="h-3.5 w-3.5" />
                      {circle.viewCount}
                    </span>
                    <span>{fmtDate(circle.createdAt)}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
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
